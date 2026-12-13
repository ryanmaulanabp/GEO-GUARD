"use client";

import { useEffect, useMemo, useState } from "react";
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

  const levelCards: {
    level: 4 | 3 | 2 | 1;
    label: string;
    dot: string;
    count: number;
  }[] = [
    { level: 4, label: "Level IV (Awas)", dot: "bg-red-600", count: summary.level4 },
    { level: 3, label: "Level III (Siaga)", dot: "bg-orange-500", count: summary.level3 },
    { level: 2, label: "Level II (Waspada)", dot: "bg-yellow-400", count: summary.level2 },
    { level: 1, label: "Level I (Normal)", dot: "bg-emerald-500", count: summary.level1 },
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
    <div className="space-y-3.5">
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2">
          <Text as="p" variant="caption" tone="warning" className="min-w-0">
            {error}
          </Text>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="shrink-0 rounded-lg border border-amber-500/40 px-2 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-500/15 dark:text-amber-200"
            >
              Muat Ulang
            </button>
          )}
        </div>
      )}

      {/* Tab Domain Multi-Bencana */}
      <div
        role="tablist"
        aria-label="Kategori Bencana Geologi"
        className="grid grid-cols-3 gap-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-1 dark:border-white/10 dark:bg-white/[0.04]"
      >
        {(
          [
            { id: "volcano", label: `Gunung (${volcanoes.length})` },
            { id: "earthquake", label: `Gempa (${earthquakes.length})` },
            { id: "landslide", label: `Longsor (${groundMovements.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={domainTab === tab.id}
            onClick={() => {
              setDomainTab(tab.id);
              setQuery("");
            }}
            className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
              domainTab === tab.id
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* === TAB 1: GUNUNG API === */}
      {domainTab === "volcano" && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {levelCards.map((card) => {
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
                  className={`rounded-xl border p-2.5 text-left transition ${
                    active
                      ? "border-slate-900 bg-slate-900/10 dark:border-white/50 dark:bg-white/15"
                      : "border-slate-900/10 bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${card.dot}`} />
                    <Text
                      className="truncate font-medium"
                      tone="secondary"
                      variant="caption"
                    >
                      {card.label}
                    </Text>
                  </div>
                  <Text className="mt-2" variant="stat">
                    {isLoading && volcanoes.length === 0 ? "–" : card.count}
                  </Text>
                </button>
              );
            })}
          </div>

          {/* Statistik Harian VAR / VEN / VONA dari /api/magma/dashboard */}
          {dashboard?.statistics && (
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { label: "VAR 24j", val: dashboard.statistics.var },
                  { label: "Letusan VEN", val: dashboard.statistics.ven },
                  { label: "VONA", val: dashboard.statistics.vona },
                ] as const
              ).map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-slate-900/10 bg-slate-900/[0.04] px-2.5 py-2 text-center dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <Text variant="mono" tone="primary" className="text-sm font-bold">
                    {s.val}
                  </Text>
                  <Text as="p" variant="caption" tone="muted" className="mt-0.5 text-[10px]">
                    {s.label}
                  </Text>
                </div>
              ))}
            </div>
          )}

          {/* Highlight Geohazard Terkini */}
          {(dashboard?.latestVen || highlights?.earthquake || highlights?.landslide) && (
            <div className="space-y-2">
              <Text variant="sectionLabel">Sorotan Geohazard Terkini</Text>
              <div className="grid grid-cols-1 gap-2">
                {dashboard?.latestVen && (
                  <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Text className="font-semibold" tone="warning" variant="caption">
                        Letusan Terbaru (VEN)
                      </Text>
                      <Text tone="muted" variant="mono" className="text-[10px]">
                        {dashboard.latestVen.local_datetime} {dashboard.latestVen.time_zone}
                      </Text>
                    </div>
                    <Text className="mt-1 font-semibold" tone="primary" variant="body">
                      G. {dashboard.latestVen.nama_gunung_api} •{" "}
                      {dashboard.latestVen.tingkat_aktivitas}
                    </Text>
                    <Text as="p" className="mt-0.5 line-clamp-2" variant="caption" tone="secondary">
                      {dashboard.latestVen.deskripsi?.visual}
                    </Text>
                  </div>
                )}

                {highlights?.earthquake && (
                  <button
                    type="button"
                    onClick={() => setDomainTab("earthquake")}
                    className="block w-full rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 text-left transition hover:bg-slate-900/[0.08] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Text className="font-semibold" tone="warning" variant="caption">
                        Gempa Bumi Terbaru
                      </Text>
                      <Text tone="accent" variant="mono" className="text-[10px]">
                        Lihat daftar →
                      </Text>
                    </div>
                    <Text className="mt-1 font-medium" tone="primary" variant="body">
                      {highlights.earthquake.lokasi}
                    </Text>
                    <Text as="p" className="mt-0.5" tone="muted" variant="mono">
                      {highlights.earthquake.date} {highlights.earthquake.zone}
                    </Text>
                  </button>
                )}

                {highlights?.landslide && (
                  <button
                    type="button"
                    onClick={() => setDomainTab("landslide")}
                    className="block w-full rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 text-left transition hover:bg-slate-900/[0.08] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Text className="font-semibold" tone="accent" variant="caption">
                        Gerakan Tanah Terbaru
                      </Text>
                      <Text tone="accent" variant="mono" className="text-[10px]">
                        Lihat daftar →
                      </Text>
                    </div>
                    <Text className="mt-1 line-clamp-2 font-medium" tone="primary" variant="body">
                      {highlights.landslide.lokasi}
                    </Text>
                    <Text as="p" className="mt-0.5" tone="muted" variant="mono">
                      {highlights.landslide.date} {highlights.landslide.zone}
                    </Text>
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
                  className="hover:underline"
                >
                  <Text tone="accent" variant="caption">
                    Reset filter
                  </Text>
                </button>
              )}
            </div>

            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, provinsi, atau kode (mis. MER)..."
              className="h-9 w-full rounded-xl border border-slate-900/15 bg-white/75 px-3 text-xs text-slate-950 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-400"
            />

            <div className="space-y-1.5">
              {isLoading && volcanoes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                  <Text variant="caption">
                    Mengambil data gunung api aktif dari MAGMA...
                  </Text>
                </div>
              ) : (
                filteredVolcanoes.map((v) => {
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
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] px-3 py-2.5 text-left transition hover:bg-slate-900/[0.09] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.09]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`} />
                          <Text
                            as="span"
                            className="truncate font-semibold"
                            tone="primary"
                            variant="body"
                          >
                            G. {v.name}
                          </Text>
                          <Text className="shrink-0" tone="muted" variant="mono">
                            {v.code}
                          </Text>
                          {v.hasVona && (
                            <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                              VONA
                            </span>
                          )}
                        </div>
                        <Text as="p" className="mt-0.5 truncate" variant="caption">
                          {v.province} • {Math.round(v.elevation)} mdpl • R {v.radiusKm} km
                        </Text>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                      >
                        Lv {v.status}
                      </span>
                    </button>
                  );
                })
              )}

              {!isLoading && filteredVolcanoes.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                  <Text variant="caption">Gunung api tidak ditemukan.</Text>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* === TAB 2: GEMPA BUMI & TSUNAMI === */}
      {domainTab === "earthquake" && (
        <div className="space-y-2.5">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari wilayah atau kota terdekat gempa..."
            className="h-9 w-full rounded-xl border border-slate-900/15 bg-white/75 px-3 text-xs text-slate-950 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-400"
          />

          <div className="space-y-1.5">
            {isLoadingMultiHazard && earthquakes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                <Text variant="caption">Memuat kajian gempa bumi PVMBG...</Text>
              </div>
            ) : (
              filteredEarthquakes.map((eq) => {
                const magBadge =
                  eq.magnitude >= 7
                    ? "border-red-500/35 bg-red-500/15 text-red-700 dark:text-red-300"
                    : eq.magnitude >= 6
                      ? "border-orange-500/35 bg-orange-500/15 text-orange-700 dark:text-orange-300"
                      : eq.magnitude >= 5
                        ? "border-yellow-500/35 bg-yellow-500/15 text-yellow-800 dark:text-yellow-300"
                        : "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300";

                return (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => onSelectEarthquake?.(eq)}
                    className="block w-full space-y-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 text-left transition hover:bg-slate-900/[0.09] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.09]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${magBadge}`}
                        >
                          M {eq.magnitude.toFixed(1)}
                        </span>
                        <Text variant="mono" tone="muted" className="text-[10px]">
                          Kedalaman {eq.depthKm} km
                        </Text>
                        {eq.tsunamiPotential && (
                          <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[9px] font-bold text-cyan-800 dark:text-cyan-300">
                            POTENSI TSUNAMI
                          </span>
                        )}
                      </div>
                      <Text variant="mono" tone="muted" className="text-[10px]">
                        {eq.localDatetime.slice(0, 16)} {eq.timeZone}
                      </Text>
                    </div>

                    <Text as="p" variant="body" tone="primary" className="line-clamp-2 font-semibold">
                      {eq.location || eq.title}
                    </Text>

                    <Text as="p" variant="caption" tone="muted" className="truncate">
                      {eq.intensityMmi ? `MMI: ${eq.intensityMmi}` : `Kota terdekat: ${eq.nearestCity}`}
                    </Text>
                  </button>
                );
              })
            )}

            {!isLoadingMultiHazard && filteredEarthquakes.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                <Text variant="caption">Data kajian gempa bumi tidak ditemukan.</Text>
              </div>
            )}
          </div>
        </div>
      )}

      {/* === TAB 3: GERAKAN TANAH (LONGSOR) === */}
      {domainTab === "landslide" && (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, kabupaten, atau kecamatan..."
              className="h-9 w-full rounded-xl border border-slate-900/15 bg-white/75 px-3 text-xs text-slate-950 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-400"
            />
            {provinces.length > 0 && (
              <select
                value={selectedProvinceName}
                onChange={(e) => setSelectedProvinceName(e.target.value)}
                aria-label="Filter Provinsi Gerakan Tanah"
                className="h-8 w-full rounded-xl border border-slate-900/15 bg-white/80 px-2.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-zinc-900/80 dark:text-zinc-100"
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

          <div className="space-y-1.5">
            {isLoadingMultiHazard && groundMovements.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                <Text variant="caption">
                  Memuat tanggapan gerakan tanah PVMBG...
                </Text>
              </div>
            ) : (
              filteredGroundMovements.map((gm) => {
                const region = [gm.district, gm.city, gm.province]
                  .filter(Boolean)
                  .join(", ");
                const hasCoords = gm.lat !== null && gm.lng !== null;

                return (
                  <button
                    key={gm.id}
                    type="button"
                    onClick={() => onSelectGroundMovement?.(gm)}
                    className="block w-full space-y-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 text-left transition hover:bg-slate-900/[0.09] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.09]"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="rounded-full border border-purple-500/35 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:text-purple-300">
                        {hasCoords ? "Tampil di Peta" : "Laporan Wilayah"}
                      </span>
                      <Text variant="mono" tone="muted" className="text-[10px]">
                        {gm.localDatetime.slice(0, 16)} {gm.timeZone}
                      </Text>
                    </div>

                    <Text as="p" variant="body" tone="primary" className="line-clamp-2 font-semibold">
                      {gm.title}
                    </Text>

                    {region && (
                      <Text as="p" variant="caption" tone="muted" className="truncate">
                        {region}
                      </Text>
                    )}
                  </button>
                );
              })
            )}

            {!isLoadingMultiHazard && filteredGroundMovements.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                <Text variant="caption">
                  Tanggapan gerakan tanah tidak ditemukan.
                </Text>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Atribusi & Disclaimer Wajib */}
      <div className="rounded-xl border border-slate-900/10 bg-slate-900/[0.03] px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
        <Text as="p" variant="caption" tone="muted" className="text-[10px] leading-relaxed">
          Sumber: <strong>MAGMA Indonesia, PVMBG</strong>. Aplikasi ini bukan
          merupakan kanal peringatan resmi PVMBG / Badan Geologi.
        </Text>
      </div>
    </div>
  );
}