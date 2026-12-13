"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { Text } from "@/components/ui/Text";
import type { ProjectionMode } from "@/components/GlobeMap";
import type { ThemeMode } from "@/components/layout/MapToolbar";
import {
  VOLCANO_STATUS_META,
  type DataSourceMode,
  type LeftMenuId,
  type LiveCapFeedPayload,
  type SelectedVolcano,
  type UserLocation,
} from "@/components/types";
import type { VolcanoRecord } from "@/lib/volcano-geometry";

export type ActiveTopPopover = "search" | "notif" | "controls" | null;

interface TopBarProps {
  theme: ThemeMode;
  isLiteMode: boolean;
  projection: ProjectionMode;
  activeLeftMenu: LeftMenuId | null;
  isNewsOpen: boolean;
  activePopover?: ActiveTopPopover;
  dataSource: DataSourceMode;
  lastSyncedAt: string;
  userLocation: UserLocation | null;
  volcanoes: VolcanoRecord[];
  capFeed: LiveCapFeedPayload | null;
  onSelectLeftMenu: (id: LeftMenuId) => void;
  onToggleNews: () => void;
  onChangeActivePopover?: (next: ActiveTopPopover) => void;
  onSetTheme: (theme: ThemeMode) => void;
  onChangeProjection: (mode: ProjectionMode) => void;
  onSelectSearchVolcano: (volcano: SelectedVolcano) => void;
  onSelectSearchLocation: (coords: UserLocation) => void;
  onLocateMe: () => void;
}

type TopCenterTab = {
  id: "monitoring" | "layers" | "simulation" | "news";
  label: string;
  title: string;
  icon: ReactNode;
};

type SearchItem =
  | {
      kind: "volcano";
      id: string;
      title: string;
      subtitle: string;
      volcano: SelectedVolcano;
    }
  | {
      kind: "location";
      id: string;
      title: string;
      subtitle: string;
      coords: UserLocation;
    }
  | {
      kind: "news";
      id: string;
      title: string;
      subtitle: string;
    };

const STATIC_SEARCH_ITEMS: SearchItem[] = [
  {
    kind: "location",
    id: "loc-bdg",
    title: "Bandung, Jawa Barat",
    subtitle: "Evaluasi zona aman & jarak gunung api sekitar",
    coords: { lat: -6.9175, lng: 107.6191 },
  },
  {
    kind: "location",
    id: "loc-yk",
    title: "Yogyakarta, DIY",
    subtitle: "Evaluasi zona aman sekitar lereng Merapi",
    coords: { lat: -7.7956, lng: 110.3695 },
  },
  {
    kind: "location",
    id: "loc-dps",
    title: "Denpasar, Bali",
    subtitle: "Evaluasi zona aman sekitar Agung & Batur",
    coords: { lat: -8.6705, lng: 115.2126 },
  },
  {
    kind: "news",
    id: "news-hoax",
    title: "Klarifikasi Hoaks & Laporan Khusus PVMBG",
    subtitle: "Buka panel berita dan verifikasi disinformasi resmi",
  },
];

const TOP_CENTER_TABS: TopCenterTab[] = [
  {
    id: "monitoring",
    label: "Pantau",
    title: "Monitoring MAGMA",
    icon: (
      <svg
        className="h-3.5 w-3.5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },
  {
    id: "layers",
    label: "Layer",
    title: "Peta Paparan Bahaya",
    icon: (
      <svg
        className="h-3.5 w-3.5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 17 12 22 22 17" />
        <polyline points="2 12 12 17 22 12" />
      </svg>
    ),
  },
  {
    id: "simulation",
    label: "Simulasi",
    title: "Simulasi Geohazard & Lokasi",
    icon: (
      <svg
        className="h-3.5 w-3.5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <line x1="12" x2="12" y1="2" y2="6" />
        <line x1="12" x2="12" y1="18" y2="22" />
        <line x1="2" x2="6" y1="12" y2="12" />
        <line x1="18" x2="22" y1="12" y2="12" />
      </svg>
    ),
  },
  {
    id: "news",
    label: "Berita",
    title: "Berita & Anti-Hoaks PVMBG",
    icon: (
      <svg
        className="h-3.5 w-3.5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
        <path d="M18 14h-8" />
        <path d="M15 18h-5" />
        <path d="M10 6h8v4h-8V6Z" />
      </svg>
    ),
  },
];

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function TopBar({
  theme,
  isLiteMode,
  projection,
  activeLeftMenu,
  isNewsOpen,
  activePopover: controlledPopover,
  dataSource,
  lastSyncedAt,
  userLocation,
  volcanoes,
  capFeed,
  onSelectLeftMenu,
  onToggleNews,
  onChangeActivePopover,
  onSetTheme,
  onChangeProjection,
  onSelectSearchVolcano,
  onSelectSearchLocation,
  onLocateMe,
}: TopBarProps) {
  const [internalPopover, setInternalPopover] = useState<ActiveTopPopover>(null);
  const activePopover =
    controlledPopover !== undefined ? controlledPopover : internalPopover;
  const setActivePopover = useCallback(
    (
      updater:
        | ActiveTopPopover
        | ((prev: ActiveTopPopover) => ActiveTopPopover),
    ) => {
      const next =
        typeof updater === "function" ? updater(activePopover) : updater;
      if (onChangeActivePopover) {
        onChangeActivePopover(next);
      } else {
        setInternalPopover(next);
      }
    },
    [activePopover, onChangeActivePopover],
  );
  const [searchQuery, setSearchQuery] = useState("");

  const actionGroupRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActivePopover("search");
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && activePopover) {
        setActivePopover(null);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePopover, setActivePopover]);

  useEffect(() => {
    if (!activePopover) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTriggers = actionGroupRef.current?.contains(target);
      const inPopover = popoverRef.current?.contains(target);
      if (!inTriggers && !inPopover) {
        setActivePopover(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [activePopover, setActivePopover]);

  const searchIndex = useMemo<SearchItem[]>(() => {
    const volcanoItems: SearchItem[] = volcanoes.map((v) => {
      const meta = VOLCANO_STATUS_META[v.status] ?? VOLCANO_STATUS_META[1];
      return {
        kind: "volcano",
        id: `v-${v.code}`,
        title: `G. ${v.name}`,
        subtitle: `${v.province} • ${meta.label} • R ${v.radiusKm} km`,
        volcano: {
          code: v.code,
          name: v.name,
          status: v.status,
          lat: v.lat,
          lng: v.lng,
          radiusKm: v.radiusKm,
          province: v.province,
          elevation: v.elevation,
        },
      };
    });
    return [...volcanoItems, ...STATIC_SEARCH_ITEMS];
  }, [volcanoes]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return [...searchIndex.slice(0, 5), ...STATIC_SEARCH_ITEMS.slice(0, 2)];
    }
    return searchIndex
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          (item.kind === "volcano" &&
            (item.volcano.code || "").toLowerCase().includes(q)),
      )
      .slice(0, 10);
  }, [searchIndex, searchQuery]);

  const nearbyAlerts = useMemo(() => {
    if (!userLocation || volcanoes.length === 0) return [];
    return volcanoes
      .map((v) => ({
        volcano: v,
        distanceKm: haversineKm(userLocation.lat, userLocation.lng, v.lat, v.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 2);
  }, [userLocation, volcanoes]);

  const handlePickSearchItem = (item: SearchItem) => {
    setActivePopover(null);
    setSearchQuery("");
    searchInputRef.current?.blur();

    if (item.kind === "volcano") {
      onSelectSearchVolcano(item.volcano);
    } else if (item.kind === "location") {
      onSelectSearchLocation(item.coords);
    } else {
      if (!isNewsOpen) onToggleNews();
    }
  };

  const capEntries = capFeed?.entries ?? [];

  return (
    <div className="pointer-events-none relative z-30 w-full">
      <LiquidGlassPreset
        className="pointer-events-auto"
        contentClassName="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3.5 py-2"
      >
        {/* Kiri: Nama Brand, Badge LITE / SAMPEL, & Status Sync */}
        <div className="flex min-w-0 items-center justify-self-start">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Text variant="brand" as="p" className="truncate">
                GeoGuard
              </Text>
              {isLiteMode && (
                <span title="Mode Ringan (Akselerasi GPU browser nonaktif)">
                  <Text
                    variant="brand"
                    tone="warning"
                    className="text-[10px] font-semibold"
                  >
                    LITE
                  </Text>
                </span>
              )}
              {dataSource === "simulation" && (
                <span
                  title="Peta sedang menggunakan data sampel simulasi lengkap"
                  className="rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-violet-700 dark:text-violet-300"
                >
                  SAMPEL
                </span>
              )}
            </div>
            <Text variant="mono" tone="muted" className="block truncate text-[10px]">
              {dataSource === "simulation"
                ? "Mode Sampel Simulasi"
                : lastSyncedAt
                  ? `Sync: ${lastSyncedAt}`
                  : "Sync: Memuat..."}
            </Text>
          </div>
        </div>

        {/* Tengah: Navigasi Utama */}
        <nav
          aria-label="Navigasi Utama"
          className="flex items-center gap-1 justify-self-center rounded-full border border-slate-900/10 bg-slate-900/5 p-1 dark:border-white/15 dark:bg-black/30"
        >
          {TOP_CENTER_TABS.map((item) => {
            const isActive =
              item.id === "news" ? isNewsOpen : activeLeftMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  item.id === "news"
                    ? onToggleNews()
                    : onSelectLeftMenu(item.id)
                }
                title={item.title}
                aria-pressed={isActive}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition md:px-3.5 ${
                  isActive
                    ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                    : "text-slate-700 hover:bg-slate-900/10 hover:text-slate-950 dark:text-zinc-200 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                {item.icon}
                <span className="hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Kanan: Search -> Notification -> Pengaturan */}
        <div
          ref={actionGroupRef}
          className="flex items-center gap-1.5 justify-self-end sm:gap-2"
        >
          <div
            className={`flex h-8 items-center gap-1.5 rounded-full border px-2.5 transition-all duration-200 ${
              activePopover === "search"
                ? "w-36 border-sky-500/60 bg-white/90 shadow-[0_0_0_3px_rgba(14,165,233,0.18)] dark:border-sky-400/60 dark:bg-zinc-900/90 sm:w-52 lg:w-64"
                : "w-24 border-slate-900/12 bg-slate-900/[0.06] hover:bg-slate-900/[0.09] dark:border-white/15 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] sm:w-44 lg:w-56"
            }`}
          >
            <svg
              className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-zinc-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>

            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setActivePopover("search")}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari lokasi..."
              aria-label="Cari lokasi, gunung api, atau informasi"
              className="w-full min-w-0 bg-transparent text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
            />

            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Hapus pencarian"
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-900/15 text-[9px] text-slate-700 hover:bg-slate-900/25 dark:bg-white/20 dark:text-zinc-200 dark:hover:bg-white/30"
              >
                ✕
              </button>
            ) : (
              <kbd className="hidden shrink-0 rounded border border-slate-900/15 bg-white/60 px-1 py-0.5 font-sans text-[10px] font-medium leading-none text-slate-500 dark:border-white/15 dark:bg-white/10 dark:text-zinc-400 lg:inline-block">
                ⌘K
              </kbd>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setActivePopover((prev) => (prev === "notif" ? null : "notif"))
            }
            aria-expanded={activePopover === "notif"}
            aria-label="Notifikasi"
            title="Notifikasi & CAP Alerts"
            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
              activePopover === "notif"
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                : "border-slate-900/15 bg-slate-900/5 text-slate-700 hover:bg-slate-900/10 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20"
            }`}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {capEntries.length > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setActivePopover((prev) =>
                prev === "controls" ? null : "controls",
              )
            }
            aria-expanded={activePopover === "controls"}
            aria-label="Pengaturan"
            title="Pengaturan Tampilan"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
              activePopover === "controls"
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                : "border-slate-900/15 bg-slate-900/5 text-slate-700 hover:bg-slate-900/10 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20"
            }`}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4.5" width="18" height="6" rx="3" />
              <circle cx="8" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
              <rect x="3" y="13.5" width="18" height="6" rx="3" />
              <circle
                cx="16"
                cy="16.5"
                r="1.5"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </button>
        </div>
      </LiquidGlassPreset>

      {/* Container Popover */}
      {activePopover && (
        <div
          ref={popoverRef}
          className="pointer-events-auto absolute right-0 top-[calc(100%+0.5rem)] z-50"
        >
          {activePopover === "search" && (
            <LiquidGlassPreset
              radius={18}
              className="w-72 sm:w-80"
              contentClassName="p-2"
            >
              <div className="mb-1.5 flex items-center justify-between px-2 pt-1">
                <Text variant="sectionLabel">
                  {searchQuery.trim()
                    ? `Hasil (${searchResults.length})`
                    : `Pencarian Cepat (${volcanoes.length} Gunung)`}
                </Text>
                <Text variant="mono" tone="muted" className="text-[10px]">
                  ESC
                </Text>
              </div>

              <div className="no-scrollbar max-h-72 space-y-0.5 overflow-y-auto">
                {searchResults.map((item) => {
                  const statusDot =
                    item.kind === "volcano"
                      ? (
                          VOLCANO_STATUS_META[item.volcano.status] ??
                          VOLCANO_STATUS_META[1]
                        ).dotClass
                      : item.kind === "location"
                        ? "bg-sky-500"
                        : "bg-red-500";

                  const badgeText =
                    item.kind === "volcano"
                      ? item.volcano.code || "Gunung"
                      : item.kind === "location"
                        ? "Lokasi"
                        : "Berita";

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePickSearchItem(item)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-900/8 dark:hover:bg-white/10"
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${statusDot}`}
                      />
                      <div className="min-w-0 flex-1">
                        <Text
                          variant="body"
                          tone="primary"
                          className="truncate font-medium"
                        >
                          {item.title}
                        </Text>
                        <Text
                          as="p"
                          variant="caption"
                          tone="muted"
                          className="truncate"
                        >
                          {item.subtitle}
                        </Text>
                      </div>
                      <span className="shrink-0 rounded-md border border-slate-900/10 bg-slate-900/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400">
                        {badgeText}
                      </span>
                    </button>
                  );
                })}

                {searchResults.length === 0 && (
                  <div className="rounded-xl px-3 py-5 text-center">
                    <Text variant="caption" tone="muted">
                      Tidak ditemukan hasil untuk &ldquo;{searchQuery}&rdquo;.
                    </Text>
                  </div>
                )}
              </div>
            </LiquidGlassPreset>
          )}

          {activePopover === "notif" && (
            <LiquidGlassPreset
              radius={20}
              className="w-[min(92vw,340px)]"
              contentClassName="p-3.5"
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-slate-900/10 pb-2.5 dark:border-white/10">
                <div>
                  <Text variant="panelTitle" as="span" className="text-xs">
                    Peringatan Dini &amp; CAP Feed
                  </Text>
                  {capFeed?.syncedAtWib && (
                    <Text as="p" variant="mono" tone="muted" className="text-[10px]">
                      Update: {capFeed.syncedAtWib}
                    </Text>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  aria-label="Tutup Notifikasi"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-xs text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="no-scrollbar max-h-[60dvh] space-y-3 overflow-y-auto pr-0.5">
                {/* 1. Lokasi Pengguna */}
                {userLocation ? (
                  <div className="space-y-1.5">
                    <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-2.5">
                      <Text variant="body" tone="accent" className="font-medium">
                        Lokasi Terdeteksi
                      </Text>
                      <Text
                        variant="mono"
                        tone="secondary"
                        as="p"
                        className="mt-0.5"
                      >
                        Lat: {userLocation.lat.toFixed(4)} • Lng:{" "}
                        {userLocation.lng.toFixed(4)}
                      </Text>
                    </div>

                    {nearbyAlerts.map(({ volcano: v, distanceKm }) => {
                      const meta =
                        VOLCANO_STATUS_META[v.status] ?? VOLCANO_STATUS_META[1];
                      const inside = distanceKm <= v.radiusKm;
                      return (
                        <button
                          key={v.code}
                          type="button"
                          onClick={() => {
                            setActivePopover(null);
                            onSelectSearchVolcano({
                              code: v.code,
                              name: v.name,
                              status: v.status,
                              lat: v.lat,
                              lng: v.lng,
                              radiusKm: v.radiusKm,
                              province: v.province,
                              elevation: v.elevation,
                            });
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 text-left transition hover:bg-slate-900/[0.08] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
                              />
                              <Text
                                variant="body"
                                tone="primary"
                                className="truncate text-xs font-semibold"
                              >
                                G. {v.name}
                              </Text>
                            </div>
                            <Text as="p" variant="caption" tone="muted">
                              {meta.shortLabel} •{" "}
                              {inside
                                ? "Dalam radius bahaya"
                                : `Radius ${v.radiusKm} km`}
                            </Text>
                          </div>
                          <Text
                            variant="mono"
                            tone={inside ? "warning" : "secondary"}
                            className="shrink-0 font-semibold"
                          >
                            {distanceKm.toFixed(1)} km
                          </Text>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.03] p-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                    <Text variant="caption" tone="secondary" as="p">
                      Aktifkan GPS untuk memantau jarak bahaya di sekitar Anda.
                    </Text>
                    <button
                      type="button"
                      onClick={onLocateMe}
                      className="w-full rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      Aktifkan Lokasi Saya
                    </button>
                  </div>
                )}

                {/* 2. CAP Feed Terbaru (VEN & VONA) */}
                <div className="space-y-1.5">
                  <Text variant="sectionLabel">
                    Alert CAP Terbaru ({capEntries.length})
                  </Text>
                  {capEntries.length > 0 ? (
                    capEntries.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="space-y-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              entry.kind === "vona"
                                ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                                : "bg-red-500/20 text-red-700 dark:text-red-300"
                            }`}
                          >
                            {entry.kind === "vona" ? "VONA" : "VEN"}
                          </span>
                          <Text variant="mono" tone="muted" className="text-[10px]">
                            {entry.updated.slice(0, 16).replace("T", " ")}
                          </Text>
                        </div>
                        <Text
                          as="p"
                          variant="body"
                          tone="primary"
                          className="text-xs font-semibold leading-snug"
                        >
                          {entry.title}
                        </Text>
                        {entry.summary && (
                          <Text
                            as="p"
                            variant="caption"
                            tone="secondary"
                            className="line-clamp-2 leading-relaxed"
                          >
                            {entry.summary}
                          </Text>
                        )}
                      </div>
                    ))
                  ) : (
                    <Text as="p" variant="caption" tone="muted">
                      Memuat feed CAP (VEN/VONA) resmi MAGMA...
                    </Text>
                  )}
                </div>

                {/* Atribusi & Disclaimer Wajib */}
                <Text as="p" variant="caption" tone="muted" className="border-t border-slate-900/10 pt-2 text-[10px] dark:border-white/10">
                  Sumber: <strong>MAGMA Indonesia, PVMBG</strong>. Bukan kanal
                  peringatan resmi PVMBG / Badan Geologi.
                </Text>
              </div>
            </LiquidGlassPreset>
          )}

          {activePopover === "controls" && (
            <LiquidGlassPreset
              radius={20}
              className="w-72"
              contentClassName="p-3.5"
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-900/10 pb-2.5 dark:border-white/10">
                <Text variant="panelTitle" as="span" className="text-xs">
                  Pengaturan
                </Text>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  aria-label="Tutup Pengaturan"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-xs text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <Text variant="sectionLabel">Tema Tampilan</Text>
                  <div
                    role="group"
                    aria-label="Pilih Tema Tampilan"
                    className="grid grid-cols-2 gap-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-1 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <button
                      type="button"
                      aria-pressed={theme === "dark"}
                      onClick={() => onSetTheme("dark")}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                        theme === "dark"
                          ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                          : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
                      }`}
                    >
                      Dark
                    </button>

                    <button
                      type="button"
                      aria-pressed={theme === "light"}
                      onClick={() => onSetTheme("light")}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                        theme === "light"
                          ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                          : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
                      }`}
                    >
                      Light
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Text variant="sectionLabel">Mode Proyeksi Peta</Text>
                  <div
                    role="group"
                    aria-label="Pilih Mode Proyeksi Peta"
                    className="grid grid-cols-2 gap-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-1 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <button
                      type="button"
                      disabled={isLiteMode}
                      aria-pressed={projection === "globe"}
                      onClick={() => onChangeProjection("globe")}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                        isLiteMode
                          ? "cursor-not-allowed text-slate-400 opacity-45 dark:text-zinc-500"
                          : projection === "globe"
                            ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                            : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
                      }`}
                    >
                      3D Globe
                    </button>

                    <button
                      type="button"
                      aria-pressed={projection === "mercator"}
                      onClick={() => onChangeProjection("mercator")}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                        projection === "mercator"
                          ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                          : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
                      }`}
                    >
                      2D Peta
                    </button>
                  </div>

                  {isLiteMode && (
                    <Text as="p" variant="caption" tone="warning">
                      Mode 3D nonaktif otomatis saat akselerasi GPU mati.
                    </Text>
                  )}
                </div>
              </div>
            </LiquidGlassPreset>
          )}
        </div>
      )}
    </div>
  );
}