"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  FileText,
  Newspaper,
  RefreshCw,
  Search,
} from "lucide-react";
import { Text } from "@/components/ui/Text";
import type {
  LivePressReleaseItem,
  MagmaPressReleaseDetailResponse,
} from "@/lib/magma-types";

type PressReleaseDetail = MagmaPressReleaseDetailResponse["data"];

function formatPressDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function formatNewsError(err: string): string {
  if (/fetch failed|failed to fetch|network/i.test(err)) {
    return "Arsip berita resmi PVMBG sedang tidak dapat dijangkau.";
  }
  return err;
}

/**
 * Membersihkan HTML press release dari PVMBG sebelum dirender:
 * hanya mempertahankan tag teks dasar yang aman & menghapus script/event/inline style.
 */
function sanitizePressHtml(rawHtml: string): string {
  if (typeof window === "undefined") return "";
  const allowedTags = new Set([
    "P",
    "BR",
    "STRONG",
    "B",
    "EM",
    "I",
    "UL",
    "OL",
    "LI",
    "A",
    "H3",
    "H4",
  ]);

  const doc = new DOMParser().parseFromString(rawHtml, "text/html");

  const walk = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === "SCRIPT" || tag === "STYLE" || tag === "IFRAME") {
      return null;
    }

    const fragment = document.createDocumentFragment();
    const target: Node = allowedTags.has(tag)
      ? document.createElement(tag.toLowerCase())
      : fragment;

    if (target instanceof HTMLAnchorElement) {
      const href = el.getAttribute("href") || "";
      if (/^https?:\/\//i.test(href)) {
        target.href = href;
        target.target = "_blank";
        target.rel = "noopener noreferrer";
        target.className = "text-sky-600 underline dark:text-sky-400";
      }
    }

    el.childNodes.forEach((child) => {
      const cleaned = walk(child);
      if (cleaned) target.appendChild(cleaned);
    });

    return target;
  };

  const container = document.createElement("div");
  doc.body.childNodes.forEach((child) => {
    const cleaned = walk(child);
    if (cleaned) container.appendChild(cleaned);
  });

  return container.innerHTML;
}

export default function NewsPanel() {
  const [tab, setTab] = useState<"all" | "hoax">("all");
  const [query, setQuery] = useState("");
  const [releases, setReleases] = useState<LivePressReleaseItem[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [detailByRoute, setDetailByRoute] = useState<
    Record<string, PressReleaseDetail>
  >({});
  const [failedDetailRoutes, setFailedDetailRoutes] = useState<
    Record<string, boolean>
  >({});
  const [mobileShowReader, setMobileShowReader] = useState(false);

  const handleRetryList = () => {
    setListLoading(true);
    setListError(null);
    setReloadNonce((n) => n + 1);
  };

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/magma/press-release?page=1&limit=30", {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "Gagal memuat berita PVMBG");
        return json as { data: LivePressReleaseItem[] };
      })
      .then((json) => {
        const list = json.data ?? [];
        setReleases(list);
        setListError(null);
        if (list.length > 0) {
          setSelectedRoute((prev) => prev ?? list[0].route);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setListError(
          err instanceof Error ? err.message : "Gagal memuat berita PVMBG",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setListLoading(false);
      });

    return () => controller.abort();
  }, [reloadNonce]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return releases.filter((item) => {
      if (tab === "hoax" && !item.isHoaxClarification) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.volcano?.name || "").toLowerCase().includes(q) ||
        item.letter_number.toLowerCase().includes(q)
      );
    });
  }, [releases, tab, query]);

  const activeListItem =
    filteredItems.find((item) => item.route === selectedRoute) ??
    filteredItems[0] ??
    null;

  const activeRoute = activeListItem?.route ?? null;
  const activeDetail = activeRoute ? (detailByRoute[activeRoute] ?? null) : null;
  const detailLoading = Boolean(
    activeRoute && !activeDetail && !failedDetailRoutes[activeRoute],
  );

  // Fetch isi lengkap artikel saat item dipilih (dengan cache di state)
  useEffect(() => {
    if (!activeRoute || detailByRoute[activeRoute] || failedDetailRoutes[activeRoute]) {
      return;
    }

    const controller = new AbortController();

    fetch(`/api/magma/press-release/${encodeURIComponent(activeRoute)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal memuat isi laporan.");
        return (await res.json()) as PressReleaseDetail;
      })
      .then((detail) => {
        setDetailByRoute((prev) => ({ ...prev, [activeRoute]: detail }));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFailedDetailRoutes((prev) => ({ ...prev, [activeRoute]: true }));
      });

    return () => controller.abort();
  }, [activeRoute, detailByRoute, failedDetailRoutes]);

  const rawContent = activeDetail?.content ?? "";
  const safeContentHtml = useMemo(() => {
    if (!rawContent) return "";
    return sanitizePressHtml(rawContent);
  }, [rawContent]);

  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-0 md:grid-cols-[310px_1fr] md:divide-x md:divide-slate-900/10 md:dark:divide-white/[0.08]">
      {/* Kolom Kiri: Filter, Pencarian, & Daftar Rilis */}
      <div
        className={`flex min-h-0 flex-col gap-3 md:pr-4 ${
          mobileShowReader ? "hidden md:flex" : "flex"
        }`}
      >
        {/* Underline Tabs */}
        <div
          role="tablist"
          aria-label="Filter Berita PVMBG"
          className="grid shrink-0 grid-cols-2 border-b border-slate-900/10 dark:border-white/[0.08]"
        >
          {(
            [
              { id: "all", label: "Semua Rilis" },
              { id: "hoax", label: "Klarifikasi Hoaks" },
            ] as const
          ).map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(item.id)}
                className={`relative pb-2.5 pt-0.5 text-xs font-medium transition-colors ${
                  selected
                    ? "text-slate-950 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                }`}
              >
                {item.label}
                {selected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-sky-600 dark:bg-sky-400"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="relative shrink-0">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul, gunung, atau nomor surat..."
            className="h-8 w-full rounded-lg border border-slate-900/12 bg-white/75 pl-8 pr-2.5 text-xs text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-500"
          />
        </div>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pr-1">
          {listLoading ? (
            <div className="py-8 text-center">
              <Text variant="caption">
                Memuat laporan khusus resmi PVMBG...
              </Text>
            </div>
          ) : listError ? (
            <div className="space-y-2.5 border-y border-amber-500/30 py-3">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                  strokeWidth={1.75}
                />
                <Text
                  as="p"
                  variant="caption"
                  tone="warning"
                  className="leading-relaxed"
                >
                  {formatNewsError(listError)}
                </Text>
              </div>
              <button
                type="button"
                onClick={handleRetryList}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-900/15 bg-slate-900/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-800 transition hover:bg-slate-900/10 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/12"
              >
                <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
                Muat Ulang
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="border-t border-slate-900/10 py-8 text-center dark:border-white/[0.08]">
              <Text variant="caption" tone="muted">
                Tidak ada rilis yang sesuai.
              </Text>
            </div>
          ) : (
            <div className="divide-y divide-slate-900/10 border-t border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
              {filteredItems.map((item) => {
                const isSelected = activeListItem?.route === item.route;
                const categoryLabel = item.isHoaxClarification
                  ? "Klarifikasi Hoaks"
                  : item.volcano?.name || "Laporan Khusus";

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoute(item.route);
                      setMobileShowReader(true);
                    }}
                    className={`block w-full border-l-2 py-3 pl-2.5 pr-1 text-left transition ${
                      isSelected
                        ? "border-l-sky-500 bg-sky-500/[0.07] dark:bg-sky-400/[0.08]"
                        : "border-l-transparent hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10.5px] font-semibold ${
                          item.isHoaxClarification
                            ? "text-red-600 dark:text-red-400"
                            : "text-sky-600 dark:text-sky-400"
                        }`}
                      >
                        {categoryLabel}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                        {formatPressDate(item.date)}
                      </span>
                    </div>

                    <p className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-slate-950 dark:text-zinc-100">
                      {item.title}
                    </p>

                    <p className="mt-1 truncate font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                      No. {item.letter_number}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Kolom Kanan: Editorial Reader */}
      <div
        className={`flex min-h-0 flex-col md:pl-5 ${
          mobileShowReader ? "flex" : "hidden md:flex"
        }`}
      >
        {activeListItem ? (
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => setMobileShowReader(false)}
              className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-md border border-slate-900/12 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-white/12 dark:text-zinc-200 md:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              Kembali ke Daftar
            </button>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  activeListItem.isHoaxClarification
                    ? "text-red-600 dark:text-red-400"
                    : "text-sky-600 dark:text-sky-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    activeListItem.isHoaxClarification
                      ? "bg-red-500"
                      : "bg-sky-500"
                  }`}
                />
                {activeListItem.isHoaxClarification
                  ? "Klarifikasi Hoaks Resmi"
                  : activeListItem.volcano?.name || "Laporan Khusus PVMBG"}
              </span>
              <span className="text-slate-400 dark:text-zinc-500">·</span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                {formatPressDate(activeListItem.date)} · No.{" "}
                {activeListItem.letter_number}
              </span>
            </div>

            <h3 className="mt-2.5 text-base font-semibold leading-snug tracking-tight text-slate-950 dark:text-white md:text-[17px]">
              {activeDetail?.title ?? activeListItem.title}
            </h3>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 pb-3 dark:border-white/[0.08]">
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                Penulis: {activeDetail?.author ?? activeListItem.author}
              </span>
              <a
                href={activeDetail?.detail_url ?? activeListItem.detail_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400"
              >
                Buka Sumber Resmi PVMBG
                <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
              </a>
            </div>

            {/* Konten Artikel Resmi */}
            <div className="pt-4">
              {detailLoading ? (
                <Text variant="caption" tone="muted">
                  Memuat isi laporan lengkap &amp; lampiran resmi...
                </Text>
              ) : safeContentHtml ? (
                <div
                  className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-zinc-200 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_p]:leading-relaxed [&_strong]:font-semibold [&_strong]:text-slate-950 dark:[&_strong]:text-white [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5"
                  dangerouslySetInnerHTML={{ __html: safeContentHtml }}
                />
              ) : (
                <Text variant="caption" tone="muted">
                  Isi lengkap laporan belum tersedia. Buka tautan sumber resmi
                  di atas untuk melihat dokumen aslinya.
                </Text>
              )}
            </div>

            {/* Tag */}
            {activeDetail?.tags && activeDetail.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-900/10 pt-3 dark:border-white/[0.08]">
                {activeDetail.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono text-[10.5px] text-slate-500 dark:text-zinc-400"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Lampiran Dokumen PDF Resmi */}
            {activeDetail?.documents && activeDetail.documents.length > 0 && (
              <div className="mt-5 space-y-2">
                <Text variant="sectionLabel">Dokumen Resmi (PDF)</Text>
                <div className="divide-y divide-slate-900/10 border-y border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
                  {activeDetail.documents.map((doc) => (
                    <a
                      key={doc.url}
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 py-2 text-xs text-slate-800 transition hover:text-sky-600 dark:text-zinc-200 dark:hover:text-sky-400"
                    >
                      <span className="flex min-w-0 items-center gap-2 font-medium">
                        <FileText
                          className="h-3.5 w-3.5 shrink-0 opacity-60"
                          strokeWidth={1.75}
                        />
                        <span className="truncate">{doc.name}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] text-sky-600 dark:text-sky-400">
                        Unduh
                        <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Lampiran Peta KRB & Foto Pengamatan */}
            {activeDetail &&
              (activeDetail.maps.length > 0 ||
                activeDetail.images.length > 0) && (
                <div className="mt-5 space-y-2">
                  <Text variant="sectionLabel">
                    Lampiran Peta KRB &amp; Dokumentasi
                  </Text>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[...activeDetail.maps, ...activeDetail.images].map(
                      (media) => (
                        <a
                          key={media.url}
                          href={media.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group overflow-hidden rounded-lg border border-slate-900/10 bg-slate-900/[0.03] transition hover:border-sky-500/40 dark:border-white/10 dark:bg-white/[0.03]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={media.url}
                            alt={media.caption || media.name}
                            loading="lazy"
                            className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                          <div className="p-2">
                            <Text
                              as="p"
                              variant="caption"
                              tone="secondary"
                              className="line-clamp-2"
                            >
                              {media.caption || media.name}
                            </Text>
                          </div>
                        </a>
                      ),
                    )}
                  </div>
                </div>
              )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <Newspaper
              className="h-5 w-5 text-slate-400 dark:text-zinc-500"
              strokeWidth={1.5}
            />
            <p className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              {listLoading
                ? "Menyiapkan arsip laporan PVMBG..."
                : listError
                  ? "Tidak ada rilis untuk ditampilkan"
                  : "Pilih salah satu rilis di sebelah kiri"}
            </p>
            <p className="max-w-xs text-[11px] text-slate-500 dark:text-zinc-400">
              {listError
                ? "Gunakan tombol Muat Ulang di sebelah kiri saat koneksi ke server MAGMA PVMBG tersedia."
                : "Laporan khusus gunung api, peta KRB, dan klarifikasi disinformasi resmi akan tampil di sini."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
