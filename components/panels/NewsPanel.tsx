"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Text } from "@/components/ui/Text";
import type {
  LivePressReleaseItem,
  MagmaPressReleaseDetailResponse,
} from "@/lib/magma-types";

type PressReleaseDetail = MagmaPressReleaseDetailResponse["data"];

interface NewsPanelProps {
  isExpanded?: boolean;
}

function formatPressDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function formatLetterNumber(raw?: string | null): string | null {
  const cleaned = (raw ?? "")
    .replace(/^\s*(nomor|no\.?)\s*:?\s*/i, "")
    .trim();
  if (!cleaned || cleaned === "-") return null;
  return `No. ${cleaned}`;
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
    "U",
    "UL",
    "OL",
    "LI",
    "A",
    "H2",
    "H3",
    "H4",
    "BLOCKQUOTE",
    "SUB",
    "SUP",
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

export default function NewsPanel({ isExpanded = false }: NewsPanelProps) {
  const [tab, setTab] = useState<"all" | "hoax">("all");
  const [query, setQuery] = useState("");
  const [releases, setReleases] = useState<LivePressReleaseItem[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [activeDetail, setActiveDetail] = useState<PressReleaseDetail | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [mobileShowReader, setMobileShowReader] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const detailCacheRef = useRef(new Map<string, PressReleaseDetail>());

  // 1. Fetch daftar Laporan Khusus dari /api/magma/press-release
  useEffect(() => {
    const controller = new AbortController();
    setListLoading(true);
    setListError(null);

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
  }, []);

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

  // 2. Fetch isi lengkap artikel saat item dipilih (dengan cache di memori browser)
  useEffect(() => {
    const route = activeListItem?.route;
    if (!route) {
      setActiveDetail(null);
      return;
    }

    const cached = detailCacheRef.current.get(route);
    if (cached) {
      setActiveDetail(cached);
      setDetailLoading(false);
      return;
    }

    const controller = new AbortController();
    setDetailLoading(true);
    setActiveDetail(null);

    fetch(`/api/magma/press-release/${encodeURIComponent(route)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal memuat isi laporan.");
        return (await res.json()) as PressReleaseDetail;
      })
      .then((detail) => {
        detailCacheRef.current.set(route, detail);
        setActiveDetail(detail);
      })
      .catch(() => {
        // Fallback tampilkan ringkasan metadata jika detail gagal
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });

    return () => controller.abort();
  }, [activeListItem?.route]);

  const safeContentHtml = useMemo(() => {
    if (!activeDetail?.content) return "";
    return sanitizePressHtml(activeDetail.content);
  }, [activeDetail?.content]);

  const activeLetterNumber = formatLetterNumber(
    activeDetail?.letter_number ?? activeListItem?.letter_number,
  );

  const gridColsClass = isSidebarCollapsed
    ? "md:grid-cols-1"
    : isExpanded
      ? "md:grid-cols-[340px_1fr] lg:grid-cols-[400px_1fr] xl:grid-cols-[430px_1fr]"
      : "md:grid-cols-[320px_1fr] lg:grid-cols-[360px_1fr] xl:grid-cols-[390px_1fr]";

  return (
    <div className={`grid h-full min-h-0 grid-cols-1 gap-4 ${gridColsClass}`}>
      {/* Kolom Kiri: Filter, Pencarian, & Daftar Rilis */}
      <div
        className={`flex min-h-0 flex-col gap-3 ${
          mobileShowReader ? "hidden" : "flex"
        } ${isSidebarCollapsed ? "md:hidden" : "md:flex"}`}
      >
        <div className="grid shrink-0 grid-cols-2 gap-1.5 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-1 dark:border-white/10 dark:bg-white/[0.04]">
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`rounded-lg py-1.5 text-xs font-medium transition ${
              tab === "all"
                ? "bg-slate-900 text-white dark:bg-white dark:text-zinc-950"
                : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
            }`}
          >
            Semua Rilis
          </button>
          <button
            type="button"
            onClick={() => setTab("hoax")}
            className={`rounded-lg py-1.5 text-xs font-medium transition ${
              tab === "hoax"
                ? "bg-slate-900 text-white dark:bg-white dark:text-zinc-950"
                : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
            }`}
          >
            Klarifikasi Hoaks
          </button>
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari judul, gunung, atau nomor surat..."
          className="h-9 w-full shrink-0 rounded-xl border border-slate-900/15 bg-white/75 px-3 text-xs text-slate-950 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-400"
        />

        <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {listLoading ? (
            <div className="rounded-xl border border-dashed border-slate-900/15 p-5 text-center dark:border-white/15">
              <Text variant="caption">
                Memuat laporan khusus resmi PVMBG...
              </Text>
            </div>
          ) : listError ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5">
              <Text variant="caption" tone="warning">
                {listError}
              </Text>
            </div>
          ) : (
            filteredItems.map((item) => {
              const isSelected = activeListItem?.route === item.route;
              const badgeLabel = item.isHoaxClarification
                ? "Klarifikasi Hoaks"
                : item.volcano?.name || "Laporan Khusus";
              const formattedLetter = formatLetterNumber(item.letter_number);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedRoute(item.route);
                    setMobileShowReader(true);
                  }}
                  className={`block w-full space-y-1.5 rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? "border-sky-500/45 bg-sky-500/10 dark:border-sky-400/40 dark:bg-sky-500/15"
                      : "border-slate-900/10 bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.isHoaxClarification
                          ? "border border-red-500/35 bg-red-500/15 text-red-700 dark:text-red-300"
                          : "border border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                      }`}
                    >
                      {badgeLabel}
                    </span>
                    <Text tone="muted" variant="mono">
                      {formatPressDate(item.date)}
                    </Text>
                  </div>

                  <Text
                    className="line-clamp-2 font-semibold"
                    tone="primary"
                    variant="body"
                  >
                    {item.title}
                  </Text>

                  {formattedLetter && (
                    <Text
                      as="p"
                      className="truncate text-[10px]"
                      tone="muted"
                      variant="mono"
                    >
                      {formattedLetter}
                    </Text>
                  )}
                </button>
              );
            })
          )}

          {!listLoading && !listError && filteredItems.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
              <Text variant="caption">Tidak ada rilis yang sesuai.</Text>
            </div>
          )}
        </div>
      </div>

      {/* Kolom Kanan: Pembaca Laporan Lengkap */}
      <div
        className={`flex min-h-0 flex-col rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-4 dark:border-white/10 dark:bg-white/[0.03] md:p-5 ${
          mobileShowReader ? "flex" : "hidden md:flex"
        }`}
      >
        {activeListItem ? (
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileShowReader(false)}
                  className="w-fit rounded-full border border-slate-900/15 px-3 py-1 text-xs font-medium text-slate-700 dark:border-white/15 dark:text-zinc-200 md:hidden"
                >
                  ← Kembali ke Daftar
                </button>
                <button
                  type="button"
                  onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                  aria-pressed={isSidebarCollapsed}
                  title={
                    isSidebarCollapsed
                      ? "Tampilkan daftar rilis"
                      : "Sembunyikan daftar rilis untuk mode baca penuh"
                  }
                  className="hidden items-center gap-1.5 rounded-full border border-slate-900/12 bg-slate-900/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-900/[0.09] hover:text-slate-950 dark:border-white/15 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.12] dark:hover:text-white md:inline-flex"
                >
                  {isSidebarCollapsed ? (
                    <>
                      <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Daftar Rilis</span>
                    </>
                  ) : (
                    <>
                      <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Fokus Baca</span>
                    </>
                  )}
                </button>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    activeListItem.isHoaxClarification
                      ? "border border-red-500/35 bg-red-500/15 text-red-700 dark:text-red-300"
                      : "border border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                  }`}
                >
                  {activeListItem.isHoaxClarification
                    ? "Klarifikasi Hoaks Resmi"
                    : activeListItem.volcano?.name || "Laporan Khusus PVMBG"}
                </span>
              </div>

              <Text variant="mono" tone="muted">
                {formatPressDate(activeListItem.date)}
                {activeLetterNumber ? ` • ${activeLetterNumber}` : ""}
              </Text>
            </div>

            <Text
              as="h3"
              variant="panelTitle"
              className={`mt-3 leading-snug ${
                isExpanded ? "text-base md:text-lg" : "text-base"
              }`}
            >
              {activeDetail?.title ?? activeListItem.title}
            </Text>

            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <Text as="p" variant="caption" tone="muted">
                Penulis: {activeDetail?.author ?? activeListItem.author}
              </Text>
              <a
                href={activeDetail?.detail_url ?? activeListItem.detail_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400"
              >
                Buka Sumber Resmi PVMBG ↗
              </a>
            </div>

            {/* Konten Artikel Resmi */}
            <div className="mt-4 border-t border-slate-900/10 pt-4 dark:border-white/10">
              {detailLoading ? (
                <Text variant="caption" tone="muted">
                  Memuat isi laporan lengkap &amp; lampiran resmi...
                </Text>
              ) : safeContentHtml ? (
                <div
                  className={`max-w-4xl space-y-3 text-slate-700 dark:text-zinc-200 [&_blockquote]:border-l-2 [&_blockquote]:border-sky-500/50 [&_blockquote]:pl-3 [&_blockquote]:italic [&_h2]:mt-4 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:text-slate-950 dark:[&_h2]:text-white [&_h3]:mt-4 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-slate-950 dark:[&_h3]:text-white [&_h4]:mt-3 [&_h4]:font-semibold [&_h4]:text-slate-900 dark:[&_h4]:text-zinc-100 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_p]:leading-relaxed [&_strong]:font-semibold [&_strong]:text-slate-950 dark:[&_strong]:text-white [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 ${
                    isExpanded
                      ? "text-[13px] leading-relaxed md:text-sm md:leading-7"
                      : "text-xs leading-relaxed md:text-[13px]"
                  }`}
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
              <div className="mt-5 flex flex-wrap gap-1.5">
                {activeDetail.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-slate-900/10 bg-slate-900/5 px-2.5 py-0.5 text-[11px] text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Lampiran Dokumen PDF Resmi */}
            {activeDetail?.documents && activeDetail.documents.length > 0 && (
              <div className="mt-4 space-y-2">
                <Text variant="sectionLabel">Dokumen Resmi (PDF)</Text>
                <div
                  className={
                    isExpanded || isSidebarCollapsed
                      ? "grid grid-cols-1 gap-2 sm:grid-cols-2"
                      : "space-y-1.5"
                  }
                >
                  {activeDetail.documents.map((doc) => (
                    <a
                      key={doc.url}
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] px-3 py-2 text-xs text-slate-800 transition hover:bg-slate-900/[0.08] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.08]"
                    >
                      <span className="truncate font-medium">{doc.name}</span>
                      <span className="shrink-0 font-mono text-[10px] text-sky-600 dark:text-sky-400">
                        Unduh ↗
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
                <div className="mt-4 space-y-2">
                  <Text variant="sectionLabel">
                    Lampiran Peta KRB &amp; Dokumentasi
                  </Text>
                  <div
                    className={
                      isExpanded || isSidebarCollapsed
                        ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                        : "grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                    }
                  >
                    {[...activeDetail.maps, ...activeDetail.images].map(
                      (media) => (
                        <a
                          key={media.url}
                          href={media.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="overflow-hidden rounded-xl border border-slate-900/10 bg-slate-900/[0.04] transition hover:border-sky-500/40 dark:border-white/10 dark:bg-white/[0.04]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={media.url}
                            alt={media.caption || media.name}
                            loading="lazy"
                            className={`w-full object-cover ${
                              isExpanded ? "h-44" : "h-36"
                            }`}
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
          <div className="flex flex-1 items-center justify-center">
            <Text variant="caption">Pilih salah satu rilis untuk dibaca.</Text>
          </div>
        )}
      </div>
    </div>
  );
}