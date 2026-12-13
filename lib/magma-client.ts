import "server-only";
import dns from "dns";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import type { MagmaLoginResponse } from "@/lib/magma-types";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Abaikan pada runtime tanpa dukungan setDefaultResultOrder
}

const DEFAULT_BASE_URL = "https://vsi.esdm.go.id/data";
const TOKEN_CACHE_FILE = path.join(os.tmpdir(), "geoguard-magma-token.json");
const DATA_CACHE_FILE = path.join(os.tmpdir(), "geoguard-v3-magma-cache.json");
const REQUEST_TIMEOUT_MS = 12_000;
const STALE_TTL_MS = 24 * 60 * 60 * 1000;

interface StoredToken {
  token: string;
  expiresAtMs: number;
  source: "env" | "login";
}

interface CacheEntry {
  data: unknown;
  expiresAtMs: number;
  staleUntilMs: number;
}

interface MagmaGlobalStore {
  tokenState: StoredToken | null;
  loginPromise: Promise<string> | null;
  loginBlockedUntilMs: number;
  responseCache: Map<string, CacheEntry>;
  inFlight: Map<string, Promise<unknown>>;
  diskHydrated: boolean;
  diskSaveTimer: ReturnType<typeof setTimeout> | null;
}

const globalForMagma = globalThis as typeof globalThis & {
  __geoguardMagmaStore?: MagmaGlobalStore;
};

const store: MagmaGlobalStore =
  globalForMagma.__geoguardMagmaStore ??
  (globalForMagma.__geoguardMagmaStore = {
    tokenState: null,
    loginPromise: null,
    loginBlockedUntilMs: 0,
    responseCache: new Map<string, CacheEntry>(),
    inFlight: new Map<string, Promise<unknown>>(),
    diskHydrated: false,
    diskSaveTimer: null,
  });

export class MagmaApiError extends Error {
  status: number;
  retryAfterSec?: number;

  constructor(message: string, status: number, retryAfterSec?: number) {
    super(message);
    this.name = "MagmaApiError";
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

function getBaseUrl(): string {
  return (process.env.MAGMA_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function parseExpiryToMs(expiredAt: string): number {
  const datePart = expiredAt.trim().split(" ")[0];
  const parsed = Date.parse(`${datePart}T00:00:00Z`);
  if (!Number.isFinite(parsed)) {
    return Date.now() + 12 * 60 * 60 * 1000;
  }
  return parsed + 24 * 60 * 60 * 1000 - 5 * 60 * 1000;
}

async function hydrateResponseCacheFromDisk(): Promise<void> {
  if (store.diskHydrated) return;
  store.diskHydrated = true;
  try {
    const raw = await fs.readFile(DATA_CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const now = Date.now();
    for (const [k, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry.staleUntilMs === "number" &&
        entry.staleUntilMs > now &&
        !store.responseCache.has(k)
      ) {
        store.responseCache.set(k, entry);
      }
    }
  } catch {
    // Cache disk belum ada atau tidak dapat dibaca
  }
}

function schedulePersistResponseCache(): void {
  if (store.diskSaveTimer) return;
  store.diskSaveTimer = setTimeout(async () => {
    store.diskSaveTimer = null;
    try {
      const now = Date.now();
      const serializable: Record<string, CacheEntry> = {};
      for (const [k, entry] of store.responseCache.entries()) {
        if (entry.staleUntilMs > now) {
          serializable[k] = entry;
        }
      }
      await fs.writeFile(DATA_CACHE_FILE, JSON.stringify(serializable));
    } catch {
      // Abaikan jika filesystem tidak writable
    }
  }, 600);
}

async function readTokenFromDisk(): Promise<{
  tokenState: StoredToken | null;
  loginBlockedUntilMs: number;
}> {
  try {
    const raw = await fs.readFile(TOKEN_CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw) as {
      token?: string;
      expiresAtMs?: number;
      loginBlockedUntilMs?: number;
    };

    const blockedUntil =
      typeof parsed.loginBlockedUntilMs === "number"
        ? parsed.loginBlockedUntilMs
        : 0;

    if (
      parsed.token &&
      typeof parsed.expiresAtMs === "number" &&
      parsed.expiresAtMs > Date.now()
    ) {
      return {
        tokenState: {
          token: parsed.token,
          expiresAtMs: parsed.expiresAtMs,
          source: "login",
        },
        loginBlockedUntilMs: blockedUntil,
      };
    }

    return { tokenState: null, loginBlockedUntilMs: blockedUntil };
  } catch {
    return { tokenState: null, loginBlockedUntilMs: 0 };
  }
}

async function writeTokenToDisk(
  tokenState: StoredToken | null,
  loginBlockedUntilMs: number,
): Promise<void> {
  try {
    await fs.writeFile(
      TOKEN_CACHE_FILE,
      JSON.stringify(
        {
          token: tokenState?.token ?? null,
          expiresAtMs: tokenState?.expiresAtMs ?? 0,
          loginBlockedUntilMs,
          updatedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  } catch {
    // Abaikan jika filesystem tidak writable
  }
}

function isRetryableNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  const cause = (err as Error & { cause?: { code?: string } }).cause;
  const code = cause?.code ?? "";
  return (
    code === "EAI_AGAIN" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    code === "ECONNRESET" ||
    msg.includes("fetch failed")
  );
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const delays = [0, 350];
  let lastErr: unknown = null;

  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt] > 0) {
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.status >= 502 && res.status <= 504 && attempt < delays.length - 1) {
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (!isRetryableNetworkError(err) || attempt === delays.length - 1) {
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("fetch failed");
}

async function loginStakeholder(): Promise<string> {
  const appId = process.env.MAGMA_APP_ID?.trim();
  const secretKey = process.env.MAGMA_SECRET_KEY?.trim();

  if (!appId || !secretKey) {
    throw new MagmaApiError(
      "MAGMA_APP_ID dan MAGMA_SECRET_KEY belum diisi di .env.local (atau isi MAGMA_API_TOKEN secara langsung).",
      500,
    );
  }

  if (store.loginBlockedUntilMs > Date.now()) {
    const waitSec = Math.ceil((store.loginBlockedUntilMs - Date.now()) / 1000);
    throw new MagmaApiError(
      `Login MAGMA dibatasi sementara (429). Coba lagi dalam ${waitSec} detik atau isi MAGMA_API_TOKEN di .env.local.`,
      429,
      waitSec,
    );
  }

  const loginUrl = new URL(`${getBaseUrl()}/api/login/stakeholder`);
  loginUrl.searchParams.set("app_id", appId);
  loginUrl.searchParams.set("secret_key", secretKey);

  const res = await fetchWithTimeout(loginUrl.toString(), {
    method: "POST",
    headers: { Accept: "application/json" },
  });

  if (res.status === 429) {
    const retryAfter = Number.parseInt(
      res.headers.get("retry-after") || "3600",
      10,
    );
    const waitSec =
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 3600;
    store.loginBlockedUntilMs = Date.now() + waitSec * 1000;
    await writeTokenToDisk(store.tokenState, store.loginBlockedUntilMs);

    throw new MagmaApiError(
      `Batas login MAGMA tercapai (1x/jam). Tunggu ${waitSec} detik atau simpan token aktif ke MAGMA_API_TOKEN di .env.local.`,
      429,
      waitSec,
    );
  }

  if (!res.ok) {
    let msg = `Login MAGMA gagal (${res.status})`;
    try {
      const errBody = (await res.json()) as { message?: string };
      if (errBody?.message) msg = errBody.message;
    } catch {
      // Abaikan error parse body
    }
    throw new MagmaApiError(msg, res.status);
  }

  const data = (await res.json()) as MagmaLoginResponse;
  if (!data?.token) {
    throw new MagmaApiError("Respons login MAGMA tidak berisi token.", 502);
  }

  const nextState: StoredToken = {
    token: data.token,
    expiresAtMs: parseExpiryToMs(data.expired_at),
    source: "login",
  };

  store.tokenState = nextState;
  store.loginBlockedUntilMs = 0;
  await writeTokenToDisk(nextState, 0);

  return data.token;
}

export async function getMagmaToken(forceRefresh = false): Promise<string> {
  if (
    !forceRefresh &&
    store.tokenState &&
    store.tokenState.expiresAtMs > Date.now()
  ) {
    return store.tokenState.token;
  }

  const envToken = process.env.MAGMA_API_TOKEN?.trim();
  if (!forceRefresh && envToken) {
    store.tokenState = {
      token: envToken,
      expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
      source: "env",
    };
    return envToken;
  }

  if (!forceRefresh) {
    const disk = await readTokenFromDisk();
    if (disk.loginBlockedUntilMs > store.loginBlockedUntilMs) {
      store.loginBlockedUntilMs = disk.loginBlockedUntilMs;
    }
    if (disk.tokenState) {
      store.tokenState = disk.tokenState;
      return disk.tokenState.token;
    }
  }

  if (!store.loginPromise) {
    store.loginPromise = loginStakeholder().finally(() => {
      store.loginPromise = null;
    });
  }

  return store.loginPromise;
}

export interface MagmaFetchOptions {
  cacheTtlSec?: number;
  query?: Record<string, string | number | undefined | null>;
}

function saveCacheEntry(cacheKey: string, data: unknown, ttlSec: number): void {
  const now = Date.now();
  if (store.responseCache.size > 200) {
    const firstKey = store.responseCache.keys().next().value;
    if (firstKey) store.responseCache.delete(firstKey);
  }
  store.responseCache.set(cacheKey, {
    data,
    expiresAtMs: now + ttlSec * 1000,
    staleUntilMs: now + Math.max(ttlSec * 1000 * 6, STALE_TTL_MS),
  });
  schedulePersistResponseCache();
}

export async function magmaFetch<T>(
  apiPath: string,
  options: MagmaFetchOptions = {},
): Promise<T> {
  await hydrateResponseCacheFromDisk();
  const { cacheTtlSec = 180, query } = options;

  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const url = new URL(`${getBaseUrl()}${normalizedPath}`);

  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        url.searchParams.set(k, String(v).trim());
      }
    }
  }

  const cacheKey = url.toString();
  const now = Date.now();
  const cached = store.responseCache.get(cacheKey);

  if (cacheTtlSec > 0 && cached && cached.expiresAtMs > now) {
    return cached.data as T;
  }

  const pending = store.inFlight.get(cacheKey);
  if (pending) return pending as Promise<T>;

  const task = (async (): Promise<T> => {
    try {
      const execute = async (token: string) =>
        fetchWithTimeout(cacheKey, {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

      let token = await getMagmaToken(false);
      let res = await execute(token);

      if (
        res.status === 401 &&
        process.env.MAGMA_APP_ID &&
        process.env.MAGMA_SECRET_KEY
      ) {
        store.tokenState = null;
        token = await getMagmaToken(true);
        res = await execute(token);
      }

      if (!res.ok) {
        let msg = `MAGMA API error (${res.status}) pada ${normalizedPath}`;
        try {
          const errBody = (await res.json()) as { message?: string };
          if (errBody?.message) msg = errBody.message;
        } catch {
          // Abaikan jika bukan JSON
        }
        throw new MagmaApiError(msg, res.status);
      }

      const data = (await res.json()) as T;
      if (cacheTtlSec > 0) {
        saveCacheEntry(cacheKey, data, cacheTtlSec);
      }
      return data;
    } catch (err) {
      if (cached && cached.staleUntilMs > Date.now()) {
        return cached.data as T;
      }
      throw err;
    } finally {
      store.inFlight.delete(cacheKey);
    }
  })();

  store.inFlight.set(cacheKey, task);
  return task;
}

export async function magmaPublicFetch<T>(
  apiPath: string,
  options: MagmaFetchOptions = {},
): Promise<T> {
  await hydrateResponseCacheFromDisk();
  const { cacheTtlSec = 60, query } = options;

  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const url = new URL(`${getBaseUrl()}${normalizedPath}`);

  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        url.searchParams.set(k, String(v).trim());
      }
    }
  }

  const cacheKey = `public:json:${url.toString()}`;
  const now = Date.now();
  const cached = store.responseCache.get(cacheKey);

  if (cacheTtlSec > 0 && cached && cached.expiresAtMs > now) {
    return cached.data as T;
  }

  const pending = store.inFlight.get(cacheKey);
  if (pending) return pending as Promise<T>;

  const task = (async (): Promise<T> => {
    try {
      const res = await fetchWithTimeout(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        let msg = `MAGMA Public API error (${res.status}) pada ${normalizedPath}`;
        try {
          const errBody = (await res.json()) as { message?: string };
          if (errBody?.message) msg = errBody.message;
        } catch {
          // Abaikan jika bukan JSON
        }
        throw new MagmaApiError(msg, res.status);
      }

      const data = (await res.json()) as T;
      if (cacheTtlSec > 0) {
        saveCacheEntry(cacheKey, data, cacheTtlSec);
      }
      return data;
    } catch (err) {
      if (cached && cached.staleUntilMs > Date.now()) {
        return cached.data as T;
      }
      throw err;
    } finally {
      store.inFlight.delete(cacheKey);
    }
  })();

  store.inFlight.set(cacheKey, task);
  return task;
}

export async function magmaPublicRawFetch(
  apiPath: string,
  query?: Record<string, string | number | undefined | null>,
  accept = "*/*",
): Promise<{
  status: number;
  contentType: string;
  buffer: ArrayBuffer;
}> {
  const normalizedPath = apiPath.startsWith("/") ? apiPath : `/${apiPath}`;
  const url = new URL(`${getBaseUrl()}${normalizedPath}`);

  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        url.searchParams.set(k, String(v).trim());
      }
    }
  }

  const res = await fetchWithTimeout(url.toString(), {
    method: "GET",
    headers: { Accept: accept },
  });

  const contentType =
    res.headers.get("content-type") || "application/octet-stream";
  const buffer = await res.arrayBuffer();

  return { status: res.status, contentType, buffer };
}
