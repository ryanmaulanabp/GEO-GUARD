"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { Text } from "@/components/ui/Text";
import {
  DEFAULT_HAZARD_LAYERS,
  VOLCANO_STATUS_META,
  type HazardLayerConfig,
} from "@/components/types";
import {
  getIconFormat,
  getUserLocationIconPath,
  getVolcanoIconPath,
} from "@/lib/hazard-icons";

export type ThemeMode = "dark" | "light";

interface MapToolbarProps {
  isLocating: boolean;
  isLiteMode?: boolean;
  hazardLayers?: HazardLayerConfig;
  isLegendOpen?: boolean;
  onChangeLegendOpen?: (open: boolean) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateMe: () => void;
}

const VOLCANO_LEVEL_LEGEND = [
  {
    level: 4,
    desc: "Erupsi sedang berlangsung atau mengancam permukiman",
  },
  {
    level: 3,
    desc: "Peningkatan aktivitas intensif, berpotensi erupsi",
  },
  {
    level: 2,
    desc: "Aktivitas seismik/visual di atas kondisi normal",
  },
  {
    level: 1,
    desc: "Aktivitas dasar stabil, tidak ada gejala peningkatan",
  },
] as const;

export default function MapToolbar({
  isLocating,
  isLiteMode = false,
  hazardLayers = DEFAULT_HAZARD_LAYERS,
  isLegendOpen: controlledLegendOpen,
  onChangeLegendOpen,
  onZoomIn,
  onZoomOut,
  onLocateMe,
}: MapToolbarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [internalLegendOpen, setInternalLegendOpen] = useState(false);
  const isLegendOpen =
    controlledLegendOpen !== undefined
      ? controlledLegendOpen
      : internalLegendOpen;
  const setIsLegendOpen = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next =
        typeof updater === "function" ? updater(isLegendOpen) : updater;
      if (onChangeLegendOpen) {
        onChangeLegendOpen(next);
      } else {
        setInternalLegendOpen(next);
      }
    },
    [isLegendOpen, onChangeLegendOpen],
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const iconFormat = getIconFormat(isLiteMode);

  // Tutup popover legenda & toolbar saat menekan Escape
  useEffect(() => {
    if (!isExpanded && !isLegendOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isLegendOpen) {
          setIsLegendOpen(false);
        } else {
          setIsExpanded(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded, isLegendOpen, setIsLegendOpen]);

  // Tutup popover legenda saat klik di luar area toolbar/popover
  useEffect(() => {
    if (!isLegendOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsLegendOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isLegendOpen, setIsLegendOpen]);

  const handleToggleExpand = () => {
    if (isExpanded) setIsLegendOpen(false);
    setIsExpanded((prev) => !prev);
  };

  return (
    <div
      ref={rootRef}
      className="pointer-events-none relative flex h-11 items-center"
    >
      {/* Popover Legenda Peta (di luar LiquidGlassPreset agar tidak terpotong overflow-hidden) */}
      {isLegendOpen && (
        <div className="pointer-events-auto absolute bottom-[calc(100%+0.75rem)] left-0 z-40 w-[min(92vw,344px)]">
          <LiquidGlassPreset
            radius={22}
            className="w-full"
            contentClassName="flex max-h-[62dvh] flex-col"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-900/10 px-4 py-2.5 dark:border-white/10">
              <div className="min-w-0 pr-2">
                <Text variant="panelTitle" className="truncate text-sm">
                  Legenda Simbol &amp; Warna
                </Text>
                <Text as="p" variant="caption" className="mt-0.5 truncate">
                  Panduan membaca status aktivitas &amp; zona bahaya
                </Text>
              </div>
              <button
                type="button"
                onClick={() => setIsLegendOpen(false)}
                aria-label="Tutup Legenda"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-xs text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="no-scrollbar min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3.5">
              {/* 1. Tingkat Aktivitas Gunung Api (Asset Custom GIF/SVG) */}
              <div className="space-y-2">
                <Text variant="sectionLabel">
                  Tingkat Aktivitas Gunung Api
                </Text>
                <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 dark:border-white/10 dark:bg-white/[0.04]">
                  {VOLCANO_LEVEL_LEGEND.map(({ level, desc }) => {
                    const meta = VOLCANO_STATUS_META[level];
                    return (
                      <div key={level} className="flex items-start gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getVolcanoIconPath(level, iconFormat, false)}
                          alt={meta.label}
                          className="mt-0.5 h-6 w-6 shrink-0 object-contain"
                        />
                        <div className="min-w-0">
                          <Text
                            as="p"
                            variant="body"
                            tone="primary"
                            className="text-xs font-semibold leading-tight"
                          >
                            {meta.label}
                          </Text>
                          <Text as="p" variant="caption" tone="muted">
                            {desc}
                          </Text>
                        </div>
                      </div>
                    );
                  })}

                  <div className="h-px bg-slate-900/10 dark:bg-white/10" />

                  <div className="flex items-start gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getVolcanoIconPath(3, iconFormat, true)}
                      alt="Erupsi / VONA Aktif"
                      className="mt-0.5 h-6 w-6 shrink-0 object-contain"
                    />
                    <div className="min-w-0">
                      <Text
                        as="p"
                        variant="body"
                        tone="primary"
                        className="text-xs font-semibold leading-tight"
                      >
                        Erupsi / VONA Aktif
                      </Text>
                      <Text as="p" variant="caption" tone="muted">
                        Terdapat laporan abu vulkanik penerbangan (VONA) aktif
                      </Text>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Layer Zona Bahaya (Area Transparan & Garis) */}
              <div className="space-y-2">
                <Text variant="sectionLabel">
                  Layer Zona Bahaya (Area &amp; Garis)
                </Text>
                <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 dark:border-white/10 dark:bg-white/[0.04]">
                  {/* KRB Gunung Api */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Text
                        variant="body"
                        tone="primary"
                        className="text-xs font-semibold"
                      >
                        KRB Gunung Api
                      </Text>
                      {hazardLayers.enabled["krb-volcano"] && (
                        <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600 dark:text-rose-300">
                          Aktif
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300">
                        <span className="h-2.5 w-3.5 rounded-[3px] border border-rose-300/80 bg-rose-700/75" />
                        KRB III
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300">
                        <span className="h-2.5 w-3.5 rounded-[3px] border border-rose-200/80 bg-rose-500/60" />
                        KRB II
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300">
                        <span className="h-2.5 w-3.5 rounded-[3px] border border-rose-100/80 bg-rose-300/50" />
                        KRB I
                      </span>
                    </div>
                  </div>

                  <div className="h-px bg-slate-900/10 dark:bg-white/10" />

                  {/* Kerentanan Gerakan Tanah */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Text
                        variant="body"
                        tone="primary"
                        className="text-xs font-semibold"
                      >
                        Kerentanan Gerakan Tanah
                      </Text>
                      {hazardLayers.enabled.landslide && (
                        <span className="rounded-full bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-purple-700 dark:text-purple-300">
                          Aktif
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300">
                        <span className="h-2.5 w-3.5 rounded-[3px] border border-purple-300/80 bg-purple-600/70" />
                        Tinggi
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300">
                        <span className="h-2.5 w-3.5 rounded-[3px] border border-purple-200/80 bg-purple-400/55" />
                        Menengah
                      </span>
                    </div>
                  </div>

                  <div className="h-px bg-slate-900/10 dark:bg-white/10" />

                  {/* KRB Gempa & Tsunami */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Text
                        variant="body"
                        tone="primary"
                        className="text-xs font-semibold"
                      >
                        KRB Gempa Bumi &amp; Tsunami
                      </Text>
                      {hazardLayers.enabled["quake-tsunami"] && (
                        <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-sky-700 dark:text-sky-300">
                          Aktif
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300">
                        <span className="h-2.5 w-3.5 rounded-[3px] border border-sky-400/75 bg-sky-600/45" />
                        Zona Guncangan
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-zinc-300">
                        <span className="h-0.5 w-4 rounded-full bg-cyan-300" />
                        Pesisir Tsunami
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Penanda & Batas Radius */}
              <div className="space-y-2">
                <Text variant="sectionLabel">Penanda &amp; Batas Radius</Text>
                <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="mx-1 h-4 w-4 shrink-0 rounded-full border-[1.5px] border-dashed border-rose-400 bg-rose-400/15" />
                      <Text variant="caption" tone="secondary">
                        Radius Larangan Aktivitas (VAR)
                      </Text>
                    </div>
                    {hazardLayers.enabled["var-radius"] && (
                      <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600 dark:text-rose-300">
                        Aktif
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getUserLocationIconPath(iconFormat)}
                      alt="Lokasi Anda (GPS)"
                      className="h-6 w-6 shrink-0 object-contain"
                    />
                    <Text variant="caption" tone="secondary">
                      Lokasi Anda (GPS)
                    </Text>
                  </div>
                </div>
              </div>
            </div>
          </LiquidGlassPreset>
        </div>
      )}

      {/* Tombol Tunggal (>) untuk Membuka / Melipat Toolbar Peta */}
      <button
        type="button"
        onClick={handleToggleExpand}
        aria-expanded={isExpanded}
        aria-label={
          isExpanded ? "Sembunyikan toolbar peta" : "Tampilkan toolbar peta"
        }
        title={isExpanded ? "Tutup Toolbar Peta" : "Toolbar Peta"}
        className="pointer-events-auto group focus:outline-none"
      >
        <LiquidGlassPreset
          radius={999}
          className="transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
          contentClassName="flex h-11 w-11 items-center justify-center text-slate-700 dark:text-zinc-200"
        >
          <svg
            className={`h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isExpanded ? "rotate-180" : "rotate-0"
            }`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </LiquidGlassPreset>
      </button>

      {/* Bar Toolbar Peta: Legenda | Locate Me, +, - */}
      <div
        aria-hidden={!isExpanded}
        className={`absolute left-[calc(100%+0.5rem)] top-1/2 -translate-y-1/2 origin-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isExpanded
            ? "pointer-events-auto visible translate-x-0 scale-100 opacity-100"
            : "pointer-events-none invisible -translate-x-3 scale-95 opacity-0"
        }`}
      >
        <LiquidGlassPreset
          radius={999}
          contentClassName="flex h-11 flex-row items-center gap-0.5 px-1.5"
        >
          {/* 1. Button Legenda */}
          <button
            type="button"
            onClick={() => setIsLegendOpen((prev) => !prev)}
            tabIndex={isExpanded ? 0 : -1}
            aria-expanded={isLegendOpen}
            title="Legenda Simbol & Warna"
            aria-label="Legenda Peta"
            className={`flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition ${
              isLegendOpen
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                : "text-slate-700 hover:bg-slate-900/10 hover:text-slate-950 dark:text-zinc-200 dark:hover:bg-white/10 dark:hover:text-white"
            }`}
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="5" cy="7" r="1.6" fill="currentColor" stroke="none" />
              <line x1="10" x2="20" y1="7" y2="7" />
              <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
              <line x1="10" x2="20" y1="12" y2="12" />
              <circle cx="5" cy="17" r="1.6" fill="currentColor" stroke="none" />
              <line x1="10" x2="20" y1="17" y2="17" />
            </svg>
            <span className="hidden sm:inline">Legenda</span>
          </button>

          {/* Pemisah Vertikal: Legenda | Locate Me, +, - */}
          <div className="mx-1 h-5 w-px bg-slate-900/15 dark:bg-white/15" />

          {/* 2. Locate Me */}
          <button
            type="button"
            onClick={onLocateMe}
            disabled={isLocating}
            tabIndex={isExpanded ? 0 : -1}
            title="Lokasi Saya (Locate Me)"
            aria-label="Locate Me"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
              isLocating
                ? "animate-pulse text-sky-600 dark:text-sky-400"
                : "text-slate-700 hover:bg-slate-900/10 hover:text-slate-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
            }`}
          >
            <svg
              className="h-[18px] w-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="2" x2="5" y1="12" y2="12" />
              <line x1="19" x2="22" y1="12" y2="12" />
              <line x1="12" x2="12" y1="2" y2="5" />
              <line x1="12" x2="12" y1="19" y2="22" />
              <circle cx="12" cy="12" r="7" />
              <circle cx="12" cy="12" r="2.2" />
            </svg>
          </button>

          {/* 3. Zoom In (+) */}
          <button
            type="button"
            onClick={onZoomIn}
            tabIndex={isExpanded ? 0 : -1}
            title="Perbesar (Zoom In)"
            aria-label="Zoom In"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" x2="12" y1="5" y2="19" />
              <line x1="5" x2="19" y1="12" y2="12" />
            </svg>
          </button>

          {/* 4. Zoom Out (-) */}
          <button
            type="button"
            onClick={onZoomOut}
            tabIndex={isExpanded ? 0 : -1}
            title="Perkecil (Zoom Out)"
            aria-label="Zoom Out"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="5" x2="19" y1="12" y2="12" />
            </svg>
          </button>
        </LiquidGlassPreset>
      </div>
    </div>
  );
}