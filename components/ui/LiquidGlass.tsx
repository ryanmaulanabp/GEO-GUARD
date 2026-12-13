"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

// ============================================================
// TYPES
// ============================================================

export type LiquidGlassTheme = "dark" | "light";
type GlassMode = "pending" | "simple" | "opaque" | "lite";

export type LiquidGlassProps = HTMLAttributes<HTMLDivElement> & {
  contentClassName?: string;
  /** Opsional. Jika tidak diisi, otomatis mengikuti class `.dark` pada <html>. */
  theme?: LiquidGlassTheme;
  /** Kelengkungan sudut (border-radius) dalam px. Default 999 (pill). */
  radius?: number;
  /** Lebar area tepi yang membelokkan cahaya, dalam px. */
  bevelDepth?: number;
  /** Kekuatan refraksi/pembelokan cahaya, dalam px. */
  scale?: number;
  /** Sebaran chromatic aberration (RGB split), dalam px. 0 = paling ringan. */
  aberration?: number;
  /** Blur tambahan setelah refraksi, dalam px. */
  frost?: number;
  /** Opasitas tint dasar 0–1. Otomatis menyesuaikan tema jika dikosongkan. */
  tint?: number;
  /** Pengali resolusi displacement map (0.25–1). Default 0.5 agar ringan di CPU. */
  mapDpr?: number;
};

export type LiquidGlassPresetProps = Omit<
  LiquidGlassProps,
  "radius" | "scale" | "aberration" | "bevelDepth" | "frost" | "tint"
> & {
  /** Kelengkungan sudut dalam px. Default 24 (panel). Pakai 999 untuk kapsul/pill. */
  radius?: number;
  scale?: number;
  aberration?: number;
  bevelDepth?: number;
  frost?: number;
  tint?: number;
};

// ============================================================
// DISPLACEMENT MAP CACHE (BOUNDED LRU)
// ============================================================

const MAX_CACHE_ENTRIES = 32;
const displacementCache = new Map<string, Promise<string>>();

function getCachedDisplacementUrl(opts: DisplacementOptions): Promise<string> {
  const key = `${opts.width}x${opts.height}|r${opts.radius}|b${opts.bevelDepth}|d${opts.dpr ?? 0.5}`;
  const existing = displacementCache.get(key);

  if (existing) {
    displacementCache.delete(key);
    displacementCache.set(key, existing);
    return existing;
  }

  const promise = generateDisplacementBlobUrl(opts).catch((err) => {
    displacementCache.delete(key);
    throw err;
  });

  displacementCache.set(key, promise);

  if (displacementCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = displacementCache.keys().next().value;
    if (oldestKey) {
      const oldestPromise = displacementCache.get(oldestKey);
      displacementCache.delete(oldestKey);
      oldestPromise?.then((url) => URL.revokeObjectURL(url)).catch(() => {});
    }
  }

  return promise;
}

// ============================================================
// INITIAL STATE HELPERS (SINKRON AGAR LITE MODE 0 OVERHEAD)
// ============================================================

function getInitialGlassMode(): GlassMode {
  if (typeof window === "undefined") return "lite";
  if (document.documentElement.dataset.perfMode === "lite") return "lite";
  if (prefersReducedTransparency()) return "opaque";
  if (isSafariLike() || !supportsUrlBackdropFilter()) return "simple";
  return "pending";
}

function getInitialTheme(theme?: LiquidGlassTheme): LiquidGlassTheme {
  if (theme) return theme;
  if (typeof document === "undefined") return "dark";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

// ============================================================
// CORE LIQUID GLASS
// ============================================================

/**
 * Liquid glass surface.
 *
 * - Full Mode (Chromium + GPU aktif): refraksi berbasis hukum Snell via SVG filter.
 * - Full Mode (Safari/Firefox): fallback frosted glass ringan.
 * - Lite Mode (`data-perf-mode="lite"` di <html>): panel solid 100% tanpa SVG,
 *   tanpa Canvas, tanpa backdrop-filter, dan tanpa box-shadow agar ringan di CPU.
 */
export function LiquidGlass({
  children,
  className,
  contentClassName,
  theme,
  radius = 999,
  bevelDepth = 14,
  scale = 48,
  aberration = 4,
  frost = 0.4,
  tint,
  mapDpr = 0.5,
  style,
  ...rest
}: LiquidGlassProps) {
  const reactId = useId().replace(/:/g, "");
  const rootRef = useRef<HTMLDivElement>(null);

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [filter, setFilter] = useState<{
    id: string;
    svg: string;
  } | null>(null);

  const [mode, setMode] = useState<GlassMode>(getInitialGlassMode);
  const [resolvedTheme, setResolvedTheme] = useState<LiquidGlassTheme>(() =>
    getInitialTheme(theme),
  );

  // Sinkronisasi tema (`.dark`) & mode performa (`data-perf-mode`) dari <html>
  useEffect(() => {
    const htmlEl = document.documentElement;

    const evaluate = () => {
      if (theme) {
        setResolvedTheme(theme);
      } else {
        setResolvedTheme(htmlEl.classList.contains("dark") ? "dark" : "light");
      }

      const isLite = htmlEl.dataset.perfMode === "lite";
      if (isLite) {
        setMode("lite");
        setFilter(null);
      } else if (prefersReducedTransparency()) {
        setMode("opaque");
        setFilter(null);
      } else if (isSafariLike() || !supportsUrlBackdropFilter()) {
        setMode("simple");
        setFilter(null);
      } else {
        setMode("pending");
      }
    };

    evaluate();

    const observer = new MutationObserver(evaluate);
    observer.observe(htmlEl, {
      attributes: true,
      attributeFilter: ["class", "data-perf-mode"],
    });

    return () => observer.disconnect();
  }, [theme]);

  // Hanya jalankan ResizeObserver saat mode refraksi penuh aktif ("pending")
  useEffect(() => {
    const el = rootRef.current;
    if (!el || mode !== "pending") return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let initialized = false;

    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;

      const box = entry.borderBoxSize?.[0];
      const width = box?.inlineSize ?? entry.contentRect.width;
      const height = box?.blockSize ?? entry.contentRect.height;

      const nextW = Math.max(1, Math.round(width));
      const nextH = Math.max(1, Math.round(height));

      const applySize = () => {
        setSize((prev) =>
          prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH },
        );
      };

      // Pengukuran pertama instan; resize berikutnya di-debounce 120ms.
      if (!initialized) {
        initialized = true;
        applySize();
        return;
      }

      if (timer) clearTimeout(timer);
      timer = setTimeout(applySize, 120);
    });

    ro.observe(el);

    return () => {
      if (timer) clearTimeout(timer);
      ro.disconnect();
    };
  }, [mode]);

  // Hanya buat / ambil displacement map saat mode === "pending"
  useEffect(() => {
    if (mode !== "pending" || size.w <= 1 || size.h <= 1) {
      return;
    }

    let cancelled = false;

    (async () => {
      const clampedRadius = Math.min(radius, size.w / 2, size.h / 2);
      const clampedBevel = Math.min(bevelDepth, Math.min(size.w, size.h) / 2);

      const mapUrl = await getCachedDisplacementUrl({
        width: size.w,
        height: size.h,
        radius: clampedRadius,
        bevelDepth: clampedBevel,
        dpr: mapDpr,
      });

      if (cancelled) return;

      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = mapUrl;
      });

      if (cancelled) return;

      const paramKey = `${scale}-${aberration}-${frost}`.replace(/\./g, "_");
      const id = `lg-${reactId}-${size.w}x${size.h}-${paramKey}`;

      setFilter({
        id,
        svg: buildFilterSvg({
          id,
          mapUrl,
          width: size.w,
          height: size.h,
          scale,
          aberration,
          frost,
        }),
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [
    mode,
    size.w,
    size.h,
    radius,
    bevelDepth,
    scale,
    aberration,
    frost,
    mapDpr,
    reactId,
  ]);

  const isLight = resolvedTheme === "light";

  // === MODE RINGAN / OPAQUE (0 SVG, 0 CANVAS, 0 BLUR, 0 SHADOW, 100% SOLID) ===
  if (mode === "lite" || mode === "opaque") {
    return (
      <div
        ref={rootRef}
        data-refract="false"
        data-glass-theme={resolvedTheme}
        data-perf-mode={mode}
        className={cn(
          "relative overflow-hidden",
          isLight ? "bg-white text-slate-900" : "bg-zinc-950 text-zinc-100",
          className,
        )}
        style={{
          borderRadius: Math.min(radius, 16),
          border: isLight ? "1px solid #cbd5e1" : "1px solid #27272a",
          ...style,
        }}
        {...rest}
      >
        {contentClassName ? (
          <div className={contentClassName}>{children}</div>
        ) : (
          children
        )}
      </div>
    );
  }

  // === MODE FULL (LIQUID GLASS / FROSTED FALLBACK SAFARI & FIREFOX) ===
  const darkTint = tint ?? 0.08;
  const resolvedBackgroundColor = isLight
    ? tint !== undefined
      ? `rgb(255 255 255 / ${tint})`
      : "rgb(255 255 255 / var(--lg-light-tint, 0.22))"
    : `rgb(10 14 24 / ${Math.min(0.45, darkTint + 0.22)})`;

  const backdrop =
    mode === "simple"
      ? isLight
        ? "blur(18px) saturate(1.6) brightness(1.06)"
        : "blur(18px) saturate(1.4)"
      : filter
        ? isLight
          ? `url(#${filter.id}) blur(0.6px) saturate(1.7) contrast(1.04) brightness(1.08)`
          : `url(#${filter.id}) blur(0.5px) saturate(1.85) brightness(1.02)`
        : isLight
          ? "blur(12px) saturate(1.6) brightness(1.06)"
          : "blur(10px) saturate(1.6) brightness(1.04)";

  // Pantulan tepi (specular rim) & kedalaman fisik kaca per tema
  const glassShadow = isLight
  ? [
      "inset 0 0 0 0.5px rgba(255, 255, 255, 0.55)",
      "0 12px 32px -6px rgba(15, 23, 42, 0.14)",
      "0 2px 8px -2px rgba(15, 23, 42, 0.06)",
    ].join(", ")
  : [
      "inset 0 0 0 0.5px rgba(255, 255, 255, 0.10)",
      "0 16px 40px -8px rgba(0, 0, 0, 0.55)",
    ].join(", ");

  // Kilau diagonal tipis agar permukaan terasa melengkung seperti kaca kristal
  const glassSheen = isLight
    ? "linear-gradient(135deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.10) 42%, rgba(255,255,255,0.02) 65%, rgba(255,255,255,0.30) 100%)"
    : "linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.02) 45%, rgba(0,0,0,0.22) 100%)";

  return (
    <div
      ref={rootRef}
      data-refract={mode === "pending" && filter ? "true" : "false"}
      data-glass-theme={resolvedTheme}
      data-perf-mode="full"
      className={cn("relative overflow-hidden", className)}
      style={{
        borderRadius: radius,
        contain: "layout paint",
        backgroundColor: resolvedBackgroundColor,
        backgroundImage: glassSheen,
        boxShadow: glassShadow,
        border: isLight
          ? "1px solid rgba(255, 255, 255, 0.72)"
          : "1px solid rgba(255, 255, 255, 0.16)",
        backdropFilter: backdrop,
        WebkitBackdropFilter: backdrop,
        ...style,
      }}
      {...rest}
    >
      {filter ? (
        <span
          key={filter.id}
          aria-hidden
          className="pointer-events-none absolute size-0 overflow-hidden"
          dangerouslySetInnerHTML={{ __html: filter.svg }}
        />
      ) : null}

      {contentClassName ? (
        <div className={contentClassName}>{children}</div>
      ) : (
        children
      )}
    </div>
  );
}

// ============================================================
// LIQUID GLASS PRESET (SINGLE SOURCE OF TRUTH)
// ============================================================

/**
 * Komponen Liquid Glass siap pakai dengan konfigurasi terpusat.
 *
 * Ubah angka default di sini untuk mengubah tampilan kaca di seluruh aplikasi:
 * - radius      : 24 (isi 999 jika ingin bentuk kapsul/pill)
 * - scale       : 120
 * - aberration  : 0
 * - bevelDepth  : 30
 * - frost       : 2
 * - tint        : auto (0.08 dark / 0.22 light)
 * - theme       : auto (mengikuti class `.dark` di <html>)
 */
export function LiquidGlassPreset({
  radius = 24,
  scale = 120,
  aberration = 0,
  bevelDepth = 30,
  frost = 2,
  tint,
  ...props
}: LiquidGlassPresetProps) {
  return (
    <LiquidGlass
      {...props}
      radius={radius}
      scale={scale}
      aberration={aberration}
      bevelDepth={bevelDepth}
      frost={frost}
      tint={tint}
    />
  );
}

// ============================================================
// BROWSER SUPPORT
// ============================================================

function supportsUrlBackdropFilter() {
  if (typeof CSS === "undefined" || !CSS.supports) return false;
  return (
    CSS.supports("backdrop-filter", "url(#x)") ||
    CSS.supports("-webkit-backdrop-filter", "url(#x)")
  );
}

function prefersReducedTransparency() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
}

function isSafariLike() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua);
}

// ============================================================
// DISPLACEMENT MAP
// R = horizontal bend
// G = vertical bend
// B = neutral (unused by feDisplacementMap)
// A = shape mask
// ============================================================

type DisplacementOptions = {
  width: number;
  height: number;
  radius: number;
  bevelDepth: number;
  gain?: number;
  dpr?: number;
};

/** Signed distance to a rounded box centred at the origin. */
function sdRoundedBox(
  px: number,
  py: number,
  halfW: number,
  halfH: number,
  r: number,
) {
  const qx = Math.abs(px) - halfW + r;
  const qy = Math.abs(py) - halfH + r;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return inside + outside - r;
}

/** Squircle-dome slope → Snell's-law bend. */
function bendFromDepth(x: number) {
  const u = 1 - Math.min(1, Math.max(0, x));
  const denom = (1 - u ** 4) ** 0.75;
  if (denom < 1e-6) return 0;
  const thetaI = Math.atan(Math.min(u ** 3 / denom, 8));
  const sinT = Math.sin(thetaI) / 1.5;
  if (sinT >= 1) return Math.sin(thetaI);
  return Math.sin(thetaI - Math.asin(sinT));
}

/** φ(d) = ∫ bend along the distance from the rim. */
function buildPhiTable(bevelPx: number) {
  const n = Math.max(1, Math.ceil(bevelPx));
  const phi = new Float32Array(n + 1);
  for (let d = 1; d <= n; d++) {
    phi[d] = phi[d - 1] + bendFromDepth(d / n);
  }
  return phi;
}

function samplePhi(phi: Float32Array, depth: number) {
  const max = phi.length - 1;
  if (depth <= 0) return phi[0];
  if (depth >= max) return phi[max];
  const i = Math.floor(depth);
  const f = depth - i;
  return phi[i] * (1 - f) + phi[i + 1] * f;
}

function computeDisplacementData(opts: DisplacementOptions) {
  const dpr = opts.dpr ?? 0.5;
  const gain = opts.gain ?? 1.35;

  const W = Math.max(1, Math.round(opts.width * dpr));
  const H = Math.max(1, Math.round(opts.height * dpr));

  const halfW = W / 2;
  const halfH = H / 2;

  const r = Math.min(opts.radius * dpr, halfW, halfH);
  const bevel = Math.max(1, opts.bevelDepth * dpr);

  const phi = buildPhiTable(bevel);
  const total = W * H;

  const dist = new Float32Array(total);
  const field = new Float32Array(total);

  for (let y = 0; y < H; y++) {
    const py = y - halfH + 0.5;
    const row = y * W;

    for (let x = 0; x < W; x++) {
      const idx = row + x;
      const d = sdRoundedBox(x - halfW + 0.5, py, halfW, halfH, r);
      dist[idx] = d;
      field[idx] = d > 0 ? 0 : samplePhi(phi, Math.min(bevel, -d));
    }
  }

  const data = new Uint8ClampedArray(total * 4);
  const flatThreshold = -(bevel + 1);

  for (let y = 0; y < H; y++) {
    const row = y * W;
    const y0 = y > 0 ? y - 1 : 0;
    const y1 = y < H - 1 ? y + 1 : H - 1;
    const ySpan = y1 - y0 || 1;

    for (let x = 0; x < W; x++) {
      const idx = row + x;
      const i = idx << 2;
      const d = dist[idx];

      // Di luar batas rounded box
      if (d > 0) {
        data[i] = 128;
        data[i + 1] = 128;
        data[i + 2] = 128;
        data[i + 3] = 0;
        continue;
      }

      // Bagian tengah datar (tanpa refraksi) — lewati perhitungan gradien
      if (d < flatThreshold) {
        data[i] = 128;
        data[i + 1] = 128;
        data[i + 2] = 128;
        data[i + 3] = 255;
        continue;
      }

      const x0 = x > 0 ? x - 1 : 0;
      const x1 = x < W - 1 ? x + 1 : W - 1;

      const dPhiX = (field[row + x1] - field[row + x0]) / (x1 - x0 || 1);
      const dPhiY = (field[y1 * W + x] - field[y0 * W + x]) / ySpan;

      const dx = Math.max(-1, Math.min(1, dPhiX * gain));
      const dy = Math.max(-1, Math.min(1, dPhiY * gain));

      data[i] = 128 + dx * 127;
      data[i + 1] = 128 + dy * 127;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }

  return { data, width: W, height: H };
}

/** PNG blob URL for feImage. */
async function generateDisplacementBlobUrl(opts: DisplacementOptions) {
  const { data, width, height } = computeDisplacementData(opts);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2d context unavailable");
  }

  ctx.putImageData(new ImageData(data, width, height), 0, 0);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );

  if (!blob) {
    throw new Error("Failed to encode displacement map");
  }

  return URL.createObjectURL(blob);
}

// ============================================================
// SVG FILTER
// ============================================================

type FilterOptions = {
  id: string;
  mapUrl: string;
  width: number;
  height: number;
  scale: number;
  aberration: number;
  frost: number;
};

function buildFilterSvg({
  id,
  mapUrl,
  width,
  height,
  scale,
  aberration,
  frost,
}: FilterOptions) {
  const pad = Math.ceil(scale + aberration + 4);

  const px = (pad / Math.max(1, width)) * 100;
  const py = (pad / Math.max(1, height)) * 100;

  const region = `x="-${px.toFixed(3)}%" y="-${py.toFixed(3)}%" width="${(100 + 2 * px).toFixed(3)}%" height="${(100 + 2 * py).toFixed(3)}%"`;

  const map = `
    <feImage
      href="${mapUrl}"
      xlink:href="${mapUrl}"
      x="0"
      y="0"
      width="${width}"
      height="${height}"
      result="map"
      preserveAspectRatio="none"
    />
  `;

  const displace = (s: number, result: string) =>
    `<feDisplacementMap
      in="SourceGraphic"
      in2="map"
      scale="${s}"
      xChannelSelector="R"
      yChannelSelector="G"
      result="${result}"
    />`;

  const body =
    aberration <= 0
      ? displace(scale, "rgb")
      : `
        ${displace(scale + aberration, "dispR")}
        <feColorMatrix
          in="dispR"
          type="matrix"
          values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
          result="red"
        />
        ${displace(scale, "dispG")}
        <feColorMatrix
          in="dispG"
          type="matrix"
          values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
          result="green"
        />
        ${displace(Math.max(0, scale - aberration), "dispB")}
        <feColorMatrix
          in="dispB"
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
          result="blue"
        />
        <feBlend in="red" in2="green" mode="screen" result="rg"/>
        <feBlend in="rg" in2="blue" mode="screen" result="rgb"/>
      `;

  const blur =
    frost > 0 ? `<feGaussianBlur in="rgb" stdDeviation="${frost}"/>` : "";

  return `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      xmlns:xlink="http://www.w3.org/1999/xlink"
      width="0"
      height="0"
      aria-hidden="true"
      style="position:absolute;width:0;height:0;overflow:hidden"
    >
      <filter
        id="${id}"
        color-interpolation-filters="sRGB"
        ${region}
      >
        ${map}
        ${body}
        ${blur}
      </filter>
    </svg>
  `;
}