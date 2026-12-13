"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronRight,
  MapPin,
  RefreshCw,
  Search,
} from "lucide-react";
import { Text } from "@/components/ui/Text";
import {
  VOLCANO_STATUS_META,
  type LiveDashboardPayload,
  type SelectedVolcano,
} from "@/components/types";
import type {
  LiveEarthquakeItem,
  LiveGroundMovementItem,
  LiveHighlightsPayload,
  LiveVolcanoItem,
  MagmaAreaItem,
  VolcanoStatusSummary,
} from "@/lib/magma-types";

interface MonitoringPanelProps {
  volcanoes: LiveVolcanoItem[];
  summary: VolcanoStatusSummary;
  highlights: LiveHighlightsPayload | null;
  dashboard: LiveDashboardPayload | null;
  earthquakes: LiveEarthquakeItem[];
  groundMovements: LiveGroundMovementItem[];
  isLoading: boolean;
  isLoadingMultiHazard?: boolean;
  error: string | null;
  onRefresh?: () => void;
  onSelectVolcano?: (volcano: SelectedVolcano) => void;
  onSelectEarthquake?: (earthquake: LiveEarthquakeItem) => void;
  onSelectGroundMovement?: (groundMovement: LiveGroundMovementItem) => void;
}

type DomainTab = "volcano" | "earthquake" | "landslide";
type LevelFilter = "all" | 4 | 3 | 2 | 1;

function formatErrorLabel(err: string): string {
  if (/fetch failed|failed to fetch|network/i.test(err)) {
    return "Server MAGMA PVMBG sedang tidak terjangkau. Coba muat ulang atau beralih ke Simulasi → Sampel Lengkap.";
  }
  return err;
}

export default function MonitoringPanel({
  volcanoes,
  summary,
  highlights,
  dashboard,
  earthquakes,
  groundMovements,
  isLoading,
  isLoadingMultiHazard = false,
  error,
  onRefresh,
  onSelectVolcano,
  onSelectEarthquake,
  onSelectGroundMovement,
}: MonitoringPanelProps) {
  const [domainTab, setDomainTab] = useState<DomainTab>("volcano");
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("all");

  // Filter Provinsi untuk Gerakan Tanah dari /api/magma/area
  const [provinces, setProvinces] = useState<MagmaAreaItem[]>([]);
  const [selectedProvinceName, setSelectedProvinceName] = useState("");

  useEffect(() => {
    if (domainTab !== "landslide" || provinces.length > 0) return;
    const controller = new AbortController();
    fetch("/api/magma/area", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: MagmaAreaItem[] } | null) => {
        if (json?.data) setProvinces(json.data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [domainTab, provinces.length]);

  const levelMetrics: {
    level: 4 | 3 | 2 | 1;
    short: string;
    label: string;
    dot: string;
    bar: string;
    count: number;
  }[] = [
    {
      level: 4,
      short: "Lv IV",
      label: "Awas",
      dot: "bg-red-500",
      bar: "bg-red-500",
      count: summary.level4,
    },
    {
      level: 3,
      short: "Lv III",
      label: "Siaga",
      dot: "bg-orange-500",
      bar: "bg-orange-500",
      count: summary.level3,
    },
    {
      level: 2,
      short: "Lv II",
      label: "Waspada",
      dot: "bg-amber-400",
      bar: "bg-amber-400",
      count: summary.level2,
    },
    {
      level: 1,
      short: "Lv I",
      label: "Normal",
      dot: "bg-emerald-500",
      bar: "bg-emerald-500",
      count: summary.level1,
    },
  ];

  const filteredVolcanoes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return volcanoes.filter((v) => {
      if (levelFilter !== "all" && v.status !== levelFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.province.toLowerCase().includes(q) ||
        v.regency.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q)
      );
    });
  }, [volcanoes, query, levelFilter]);

  const filteredEarthquakes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return earthquakes;
    return earthquakes.filter(
      (eq) =>
        eq.title.toLowerCase().includes(q) ||
        eq.location.toLowerCase().includes(q) ||
        eq.nearestCity.toLowerCase().includes(q),
    );
  }, [earthquakes, query]);

  const filteredGroundMovements = useMemo(() => {
    const q = query.trim().toLowerCase();
    const prov = selectedProvinceName.trim().toLowerCase();
    return groundMovements.filter((gm) => {
      if (prov && !(gm.province || "").toLowerCase().includes(prov)) {
        return false;
      }
      if (!q) return true;
      return (
        gm.title.toLowerCase().includes(q) ||
        (gm.province || "").toLowerCase().includes(q) ||
        (gm.city || "").toLowerCase().includes(q) ||
        (gm.district || "").toLowerCase().includes(q)
      );
    });
  }, [groundMovements, query, selectedProvinceName]);

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-start justify-between gap-2.5 border-b border-amber-500/30 pb-3">
          <div className="flex min-w-0 items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
              strokeWidth={1.75}
            />
            <Text
              as="p"
              variant="caption"
              tone="warning"
              className="min-w-0 leading-relaxed"
            >
              {formatErrorLabel(error)}
            </Text>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-900/15 bg-slate-900/[0.04] px-2 py-1 text-[10.5px] font-medium text-slate-800 transition hover:bg-slate-900/10 disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/12"
            >
              <RefreshCw
                className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
              Muat Ulang
            </button>
          )}
        </div>
      )}

      {/* Underline Tab Domain Multi-Bencana */}
      <div
        role="tablist"
        aria-label="Kategori Bencana Geologi"
        className="grid grid-cols-3 border-b border-slate-900/10 dark:border-white/[0.08]"
      >
        {(
          [
            { id: "volcano", label: "Gunung", count: volcanoes.length },
            { id: "earthquake", label: "Gempa", count: earthquakes.length },
            { id: "landslide", label: "Longsor", count: groundMovements.length },
          ] as const
        ).map((tab) => {
          const selected = domainTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setDomainTab(tab.id);
                setQuery("");
              }}
              className={`relative flex items-center justify-center gap-1.5 pb-2.5 pt-0.5 text-xs font-medium transition-colors ${
                selected
                  ? "text-slate-950 dark:text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[10px] tabular-nums ${
                  selected
                    ? "text-sky-600 dark:text-sky-400"
                    : "text-slate-400 dark:text-zinc-500"
                }`}
              >
                {tab.count}
              </span>
              {selected && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-sky-600 dark:bg-sky-400"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* === TAB 1: GUNUNG API === */}
      {domainTab === "volcano" && (
        <div className="space-y-4">
          {/* Strip Telemetri Status Gunung Api (Compact 4-Column Hairline) */}
          <div className="grid grid-cols-4 divide-x divide-slate-900/10 rounded-lg border border-slate-900/10 bg-slate-900/[0.025] dark:divide-white/[0.08] dark:border-white/[0.09] dark:bg-white/[0.025]">
            {levelMetrics.map((card) => {
              const active = levelFilter === card.level;
              return (
                <button
                  key={card.level}
                  type="button"
                  onClick={() =>
                    setLevelFilter((prev) =>
                      prev === card.level ? "all" : card.level,
                    )
                  }
                  aria-pressed={active}
                  title={`Filter ${card.short} (${card.label})`}
                  className={`relative flex flex-col items-start px-2.5 py-2 text-left transition ${
                    active
                      ? "bg-slate-900/[0.06] dark:bg-white/[0.08]"
                      : "hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex w-full items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${card.dot}`}
                    />
                    <span className="truncate text-[10px] font-medium text-slate-600 dark:text-zinc-400">
                      {card.label}
                    </span>
                  </div>
                  <span className="mt-1 font-mono text-base font-semibold tabular-nums leading-none text-slate-950 dark:text-white">
                    {isLoading && volcanoes.length === 0 ? "–" : card.count}
                  </span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 bottom-0 h-[2px] ${card.bar}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Baris Telemetri Harian Ringkas */}
          {dashboard?.statistics && (
            <div className="flex items-center justify-between divide-x divide-slate-900/10 border-y border-slate-900/10 py-2 dark:divide-white/[0.08] dark:border-white/[0.08]">
              {(
                [
                  { label: "VAR 24j", val: dashboard.statistics.var },
                  { label: "VEN", val: dashboard.statistics.ven },
                  { label: "VONA", val: dashboard.statistics.vona },
                ] as const
              ).map((s) => (
                <div
                  key={s.label}
                  className="flex flex-1 items-baseline justify-center gap-1.5 px-2"
                >
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                    {s.label}
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {s.val}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Sorotan Geohazard Terkini (Hairline List) */}
          {(dashboard?.latestVen ||
            highlights?.earthquake ||
            highlights?.landslide) && (
            <div className="space-y-1.5">
              <Text variant="sectionLabel">Sorotan Terkini</Text>
              <div className="divide-y divide-slate-900/10 border-y border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
                {dashboard?.latestVen && (
                  <div className="py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Letusan VEN · G. {dashboard.latestVen.nama_gunung_api}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                        {dashboard.latestVen.local_datetime}
                      </span>
                    </div>
                    {dashboard.latestVen.deskripsi?.visual && (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-300">
                        {dashboard.latestVen.deskripsi.visual}
                      </p>
                    )}
                  </div>
                )}

                {highlights?.earthquake && (
                  <button
                    type="button"
                    onClick={() => setDomainTab("earthquake")}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-slate-900 dark:text-zinc-100">
                        {highlights.earthquake.lokasi}
                      </p>
                      <p className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                        Gempa Terbaru · {highlights.earthquake.date}
                      </p>
                    </div>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                      strokeWidth={1.75}
                    />
                  </button>
                )}

                {highlights?.landslide && (
                  <button
                    type="button"
                    onClick={() => setDomainTab("landslide")}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-medium text-slate-900 dark:text-zinc-100">
                        {highlights.landslide.lokasi}
                      </p>
                      <p className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                        Gerakan Tanah · {highlights.landslide.date}
                      </p>
                    </div>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                      strokeWidth={1.75}
                    />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Pencarian & Daftar Gunung Api */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Text variant="sectionLabel">
                Daftar Gunung Api ({filteredVolcanoes.length})
              </Text>
              {levelFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setLevelFilter("all")}
                  className="text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400"
                >
                  Reset filter
                </button>
              )}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama, provinsi, atau kode (mis. MER)..."
                className="h-8 w-full rounded-lg border border-slate-900/12 bg-white/70 pl-8 pr-2.5 text-xs text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-500"
              />
            </div>

            {isLoading && volcanoes.length === 0 ? (
              <div className="py-6 text-center">
                <Text variant="caption">
                  Mengambil data gunung api aktif dari MAGMA...
                </Text>
              </div>
            ) : filteredVolcanoes.length === 0 ? (
              <div className="border-t border-slate-900/10 py-6 text-center dark:border-white/[0.08]">
                <Text variant="caption" tone="muted">
                  {volcanoes.length === 0
                    ? "Belum ada data gunung api live yang termuat."
                    : "Tidak ada gunung api yang sesuai filter."}
                </Text>
              </div>
            ) : (
              <div className="divide-y divide-slate-900/10 border-t border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
                {filteredVolcanoes.map((v) => {
                  const meta =
                    VOLCANO_STATUS_META[v.status] ?? VOLCANO_STATUS_META[1];
                  return (
                    <button
                      key={v.code}
                      type="button"
                      onClick={() =>
                        onSelectVolcano?.({
                          code: v.code,
                          name: v.name,
                          status: v.status,
                          lat: v.lat,
                          lng: v.lng,
                          radiusKm: v.radiusKm,
                          province: v.province,
                          elevation: v.elevation,
                        })
                      }
                      className="group flex w-full items-center justify-between gap-2.5 py-2.5 text-left transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass}`}
                          />
                          <span className="truncate text-xs font-semibold text-slate-950 dark:text-zinc-100">
                            G. {v.name}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                            {v.code}
                          </span>
                          {v.hasVona && (
                            <span className="shrink-0 border border-amber-500/40 px-1 py-px font-mono text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                              VONA
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate pl-3 font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-zinc-400">
                          {v.province} · {Math.round(v.elevation)} mdpl · R{" "}
                          {v.radiusKm} km
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono text-[10.5px] font-semibold tabular-nums text-slate-700 dark:text-zinc-300">
                          Lv {v.status}
                        </span>
                        <ChevronRight
                          className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 dark:text-zinc-500"
                          strokeWidth={1.75}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* === TAB 2: GEMPA BUMI & TSUNAMI === */}
      {domainTab === "earthquake" && (
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari wilayah atau kota terdekat gempa..."
              className="h-8 w-full rounded-lg border border-slate-900/12 bg-white/70 pl-8 pr-2.5 text-xs text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-500"
            />
          </div>

          {isLoadingMultiHazard && earthquakes.length === 0 ? (
            <div className="py-6 text-center">
              <Text variant="caption">Memuat kajian gempa bumi PVMBG...</Text>
            </div>
          ) : filteredEarthquakes.length === 0 ? (
            <div className="border-t border-slate-900/10 py-6 text-center dark:border-white/[0.08]">
              <Text variant="caption" tone="muted">
                Data kajian gempa bumi tidak ditemukan.
              </Text>
            </div>
          ) : (
            <div className="divide-y divide-slate-900/10 border-t border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
              {filteredEarthquakes.map((eq) => {
                const magDot =
                  eq.magnitude >= 7
                    ? "bg-red-500"
                    : eq.magnitude >= 6
                      ? "bg-orange-500"
                      : eq.magnitude >= 5
                        ? "bg-amber-400"
                        : "bg-sky-500";

                return (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => onSelectEarthquake?.(eq)}
                    className="group block w-full space-y-1 py-2.5 text-left transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tabular-nums text-slate-950 dark:text-white">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${magDot}`}
                          />
                          M {eq.magnitude.toFixed(1)}
                        </span>
                        <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                          {eq.depthKm} km
                        </span>
                        {eq.tsunamiPotential && (
                          <span className="border border-cyan-500/40 px-1 py-px font-mono text-[9px] font-semibold text-cyan-700 dark:text-cyan-300">
                            TSUNAMI
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                        {eq.localDatetime.slice(0, 16)} {eq.timeZone}
                      </span>
                    </div>

                    <p className="line-clamp-2 text-xs font-medium text-slate-900 dark:text-zinc-100">
                      {eq.location || eq.title}
                    </p>

                    <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                      {eq.intensityMmi
                        ? `MMI: ${eq.intensityMmi}`
                        : `Kota terdekat: ${eq.nearestCity}`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* === TAB 3: GERAKAN TANAH (LONGSOR) === */}
      {domainTab === "landslide" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul, kabupaten, atau kecamatan..."
                className="h-8 w-full rounded-lg border border-slate-900/12 bg-white/70 pl-8 pr-2.5 text-xs text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-500"
              />
            </div>
            {provinces.length > 0 && (
              <select
                value={selectedProvinceName}
                onChange={(e) => setSelectedProvinceName(e.target.value)}
                aria-label="Filter Provinsi Gerakan Tanah"
                className="h-8 w-full rounded-lg border border-slate-900/12 bg-white/80 px-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-zinc-900/90 dark:text-zinc-100"
              >
                <option value="">Semua Provinsi</option>
                {provinces.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {isLoadingMultiHazard && groundMovements.length === 0 ? (
            <div className="py-6 text-center">
              <Text variant="caption">
                Memuat tanggapan gerakan tanah PVMBG...
              </Text>
            </div>
          ) : filteredGroundMovements.length === 0 ? (
            <div className="border-t border-slate-900/10 py-6 text-center dark:border-white/[0.08]">
              <Text variant="caption" tone="muted">
                Tanggapan gerakan tanah tidak ditemukan.
              </Text>
            </div>
          ) : (
            <div className="divide-y divide-slate-900/10 border-t border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
              {filteredGroundMovements.map((gm) => {
                const region = [gm.district, gm.city, gm.province]
                  .filter(Boolean)
                  .join(", ");
                const hasCoords = gm.lat !== null && gm.lng !== null;

                return (
                  <button
                    key={gm.id}
                    type="button"
                    onClick={() => onSelectGroundMovement?.(gm)}
                    className="block w-full space-y-1 py-2.5 text-left transition hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-slate-600 dark:text-zinc-300">
                        <MapPin className="h-3 w-3 text-purple-500" strokeWidth={1.75} />
                        {hasCoords ? "Koordinat Peta" : "Laporan Wilayah"}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                        {gm.localDatetime.slice(0, 16)} {gm.timeZone}
                      </span>
                    </div>

                    <p className="line-clamp-2 text-xs font-medium text-slate-900 dark:text-zinc-100">
                      {gm.title}
                    </p>

                    {region && (
                      <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                        {region}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Atribusi & Disclaimer */}
      <div className="border-t border-slate-900/10 pt-3 dark:border-white/[0.08]">
        <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-zinc-400">
          Sumber: <strong className="font-semibold text-slate-700 dark:text-zinc-300">MAGMA Indonesia, PVMBG</strong>. Bukan kanal peringatan resmi PVMBG / Badan Geologi.
        </p>
      </div>
    </div>
  );
}
