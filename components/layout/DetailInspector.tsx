"use client";

import { useEffect, useMemo, useState } from "react";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { Text } from "@/components/ui/Text";
import {
  VOLCANO_STATUS_META,
  type SelectedHazard,
  type SelectedVolcano,
} from "@/components/types";
import { resolveVolcano } from "@/lib/volcano-geometry";
import { sanitizeMagmaHtml } from "@/lib/sanitize-html";
import type {
  LiveEarthquakeItem,
  LiveVolcanoItem,
  MagmaGroundMovementDetailResponse,
  MagmaHelicorderItem,
  MagmaVenItem,
  MagmaVisualItem,
  MagmaVonaItem,
  NormalizedVarReport,
} from "@/lib/magma-types";

interface DetailInspectorProps {
  selectedHazard: SelectedHazard | null;
  liveVolcano: LiveVolcanoItem | null;
  volcanoes: LiveVolcanoItem[];
  isOpen: boolean;
  onAskAssistantVolcano?: (volcano: SelectedVolcano) => void;
  onAskAssistantPrompt?: (prompt: string) => void;
  onClose: () => void;
}

interface VarHistoryReport extends NormalizedVarReport {
  status: number;
  radiusKm: number;
}

interface VolcanoHazardsPayload {
  ven: MagmaVenItem[];
  vona: MagmaVonaItem[];
  visual: MagmaVisualItem[];
  helicorder: MagmaHelicorderItem[];
}

type VolcanoTab = "var" | "ven-vona" | "visual" | "seismic";

function getVonaBadgeClass(code: string): string {
  const c = code.toUpperCase();
  if (c === "RED")
    return "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300";
  if (c === "ORANGE")
    return "border-orange-500/40 bg-orange-500/15 text-orange-700 dark:text-orange-300";
  if (c === "YELLOW")
    return "border-yellow-500/40 bg-yellow-500/15 text-yellow-800 dark:text-yellow-300";
  return "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
}

export default function DetailInspector({
  selectedHazard,
  liveVolcano,
  volcanoes,
  isOpen,
  onAskAssistantVolcano,
  onAskAssistantPrompt,
  onClose,
}: DetailInspectorProps) {
  // State Gunung Api
  const [volcanoTab, setVolcanoTab] = useState<VolcanoTab>("var");
  const [fallbackReport, setFallbackReport] =
    useState<VarHistoryReport | null>(null);
  const [recentReports, setRecentReports] = useState<VarHistoryReport[]>([]);
  const [loadingVar, setLoadingVar] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const [volcanoHazards, setVolcanoHazards] =
    useState<VolcanoHazardsPayload | null>(null);
  const [loadingHazards, setLoadingHazards] = useState(false);
  const [fullHelicorderUrls, setFullHelicorderUrls] = useState<
    Record<string, string>
  >({});
  const [loadingScnl, setLoadingScnl] = useState<string | null>(null);

  // State Gempa Bumi
  const [eqDetail, setEqDetail] = useState<LiveEarthquakeItem | null>(null);
  const [loadingEq, setLoadingEq] = useState(false);

  // State Gerakan Tanah
  const [gmDetail, setGmDetail] = useState<
    MagmaGroundMovementDetailResponse["data"] | null
  >(null);
  const [loadingGm, setLoadingGm] = useState(false);

  const volcano =
    selectedHazard?.kind === "volcano" ? selectedHazard.data : null;
  const resolved = resolveVolcano(volcano, volcanoes);
  const volcanoCode = liveVolcano?.code ?? resolved?.code ?? null;

  useEffect(() => {
    setPhotoFailed(false);
    setVolcanoTab("var");
    setFullHelicorderUrls({});
  }, [selectedHazard]);

  // 1. Fetch VAR riwayat & VEN/VONA/Visual/Helicorder saat Gunung Api dipilih
  useEffect(() => {
    if (!isOpen || selectedHazard?.kind !== "volcano" || !volcanoCode) {
      setFallbackReport(null);
      setRecentReports([]);
      setVolcanoHazards(null);
      return;
    }

    const controller = new AbortController();
    setLoadingVar(true);
    setLoadingHazards(true);

    fetch(`/api/magma/volcanoes/${encodeURIComponent(volcanoCode)}?page=1`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reports?: VarHistoryReport[] } | null) => {
        const list = data?.reports ?? [];
        setRecentReports(list.slice(0, 5));
        setFallbackReport(list[0] ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingVar(false);
      });

    fetch(
      `/api/magma/volcanoes/${encodeURIComponent(volcanoCode)}/hazards`,
      { signal: controller.signal },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: VolcanoHazardsPayload | null) => {
        if (data) setVolcanoHazards(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingHazards(false);
      });

    return () => controller.abort();
  }, [isOpen, selectedHazard?.kind, volcanoCode]);

  // 2. Fetch Detail Gempa Bumi
  useEffect(() => {
    if (!isOpen || selectedHazard?.kind !== "earthquake") {
      setEqDetail(null);
      return;
    }
    const baseEq = selectedHazard.data;
    setEqDetail(baseEq);

    const controller = new AbortController();
    setLoadingEq(true);

    fetch(`/api/magma/earthquakes/${encodeURIComponent(baseEq.id)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LiveEarthquakeItem | null) => {
        if (data) setEqDetail(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingEq(false);
      });

    return () => controller.abort();
  }, [isOpen, selectedHazard]);

  // 3. Fetch Detail Gerakan Tanah
  useEffect(() => {
    if (!isOpen || selectedHazard?.kind !== "ground-movement") {
      setGmDetail(null);
      return;
    }
    const baseGm = selectedHazard.data;
    const controller = new AbortController();
    setLoadingGm(true);
    setGmDetail(null);

    fetch(`/api/magma/ground-movement/${encodeURIComponent(baseGm.id)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MagmaGroundMovementDetailResponse["data"] | null) => {
        if (data) setGmDetail(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingGm(false);
      });

    return () => controller.abort();
  }, [isOpen, selectedHazard]);

  const handleLoadFullHelicorder = async (scnl: string) => {
    if (!volcanoCode || loadingScnl) return;
    setLoadingScnl(scnl);
    try {
      const res = await fetch(
        `/api/magma/volcanoes/${encodeURIComponent(volcanoCode)}/hazards?helicorder_scnl=${encodeURIComponent(scnl)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as MagmaHelicorderItem;
        if (data.preview?.url) {
          setFullHelicorderUrls((prev) => ({ ...prev, [scnl]: data.preview.url }));
        }
      }
    } finally {
      setLoadingScnl(null);
    }
  };

  const eqDescHtml = useMemo(
    () => sanitizeMagmaHtml(eqDetail?.descriptionHtml),
    [eqDetail?.descriptionHtml],
  );
  const eqRecHtml = useMemo(
    () => sanitizeMagmaHtml(eqDetail?.recommendationHtml),
    [eqDetail?.recommendationHtml],
  );
  const gmDescHtml = useMemo(
    () => sanitizeMagmaHtml(gmDetail?.laporan?.deskripsi),
    [gmDetail?.laporan?.deskripsi],
  );
  const gmRecHtml = useMemo(() => {
    if (!gmDetail?.rekomendasi || gmDetail.rekomendasi.length === 0) return "";
    return sanitizeMagmaHtml(gmDetail.rekomendasi.join("<br />"));
  }, [gmDetail?.rekomendasi]);

  if (!isOpen || !selectedHazard) return null;

  const statusMeta = volcano
    ? VOLCANO_STATUS_META[volcano.status] ?? VOLCANO_STATUS_META[1]
    : null;
  const activeVar = liveVolcano?.latestVar ?? fallbackReport;
  const photoUrl = activeVar?.photoUrl ?? null;

  const headerTitle =
    selectedHazard.kind === "volcano"
      ? `G. ${selectedHazard.data.name}`
      : selectedHazard.kind === "earthquake"
        ? `Gempa M ${selectedHazard.data.magnitude.toFixed(1)}`
        : "Tanggapan Gerakan Tanah";

  const headerSub =
    selectedHazard.kind === "volcano"
      ? resolved
        ? `${resolved.code} • ${resolved.province}${resolved.elevation > 0 ? ` • ${Math.round(resolved.elevation)} mdpl` : ""}`
        : `${selectedHazard.data.code || "MAGMA"} • ${selectedHazard.data.province || "Indonesia"}`
      : `${selectedHazard.data.localDatetime} ${selectedHazard.data.timeZone}`;

  return (
    <LiquidGlassPreset
      className="pointer-events-auto max-h-[60dvh] w-full md:h-full md:max-h-full md:w-[376px]"
      contentClassName="flex h-full max-h-[60dvh] flex-col md:max-h-full"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-900/10 px-4 py-3 dark:border-white/10">
        <div className="min-w-0 pr-2">
          <Text variant="panelTitle" as="h3" className="truncate">
            {headerTitle}
          </Text>
          <Text variant="mono" tone="muted" as="p" className="mt-0.5 truncate">
            {headerSub}
          </Text>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Detail"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-xs text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
        >
          ✕
        </button>
      </div>

      {/* Konten Scrollable */}
      <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
        {/* === MODE 1: GUNUNG API === */}
        {selectedHazard.kind === "volcano" && (
          <>
            {/* Status Resmi */}
            <div className="rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="flex items-center justify-between gap-2">
                <Text variant="sectionLabel">Status Resmi MAGMA</Text>
                {liveVolcano?.statusSince && (
                  <Text variant="mono" tone="muted" className="text-[10px]">
                    Sejak {liveVolcano.statusSince}
                  </Text>
                )}
              </div>

              {statusMeta && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
                    {statusMeta.label}
                  </span>
                  {resolved && (
                    <span className="inline-flex items-center rounded-full border border-slate-900/15 bg-slate-900/5 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                      Radius {resolved.radiusKm} km
                    </span>
                  )}
                  {liveVolcano?.hasVona && (
                    <span className="inline-flex items-center rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      VONA Aktif
                    </span>
                  )}
                </div>
              )}

              {resolved && (
                <Text variant="mono" tone="muted" as="p" className="mt-2">
                  {resolved.lat.toFixed(4)}, {resolved.lng.toFixed(4)}
                  {liveVolcano?.regency && liveVolcano.regency !== "-"
                    ? ` • ${liveVolcano.regency}`
                    : ""}
                </Text>
              )}
            </div>

            {/* Sub-tab Gunung Api: VAR | VEN/VONA | CCTV | Seismik */}
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-1 dark:border-white/10 dark:bg-white/[0.04]">
              {(
                [
                  { id: "var", label: "VAR" },
                  {
                    id: "ven-vona",
                    label: `VEN/VONA`,
                  },
                  {
                    id: "visual",
                    label: `CCTV (${volcanoHazards?.visual.length ?? 0})`,
                  },
                  {
                    id: "seismic",
                    label: `Seismik`,
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setVolcanoTab(t.id)}
                  className={`rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition ${
                    volcanoTab === t.id
                      ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                      : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Sub-tab A: VAR */}
            {volcanoTab === "var" && (
              <>
                <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="flex items-center justify-between gap-2">
                    <Text variant="sectionLabel">Pengamatan Visual (VAR)</Text>
                    {activeVar?.date && (
                      <Text variant="mono" tone="muted" className="text-[10px]">
                        {activeVar.date}
                      </Text>
                    )}
                  </div>

                  {photoUrl && !photoFailed ? (
                    <div className="overflow-hidden rounded-lg border border-slate-900/10 bg-black/20 dark:border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl}
                        alt={`Pengamatan visual G. ${volcano?.name ?? ""}`}
                        loading="lazy"
                        onError={() => setPhotoFailed(true)}
                        className="h-40 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-slate-900/15 bg-slate-900/[0.03] px-3 text-center dark:border-white/15 dark:bg-white/[0.03]">
                      <Text variant="caption" tone="muted">
                        {loadingVar
                          ? "Memuat foto pengamatan VAR..."
                          : "Foto pengamatan visual tidak tersedia."}
                      </Text>
                    </div>
                  )}

                  {activeVar?.visual && (
                    <Text as="p" variant="caption" tone="secondary" className="leading-relaxed">
                      {activeVar.visual}
                    </Text>
                  )}
                  {activeVar?.climatology && (
                    <Text as="p" variant="caption" tone="muted" className="leading-relaxed">
                      {activeVar.climatology}
                    </Text>
                  )}
                </div>

                {activeVar && activeVar.seismicity.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                    <Text variant="sectionLabel">Aktivitas Kegempaan</Text>
                    <ul className="space-y-1">
                      {activeVar.seismicity.map((line, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-500" />
                          <Text variant="caption" tone="secondary" className="leading-relaxed">
                            {line}
                          </Text>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <Text variant="sectionLabel">Rekomendasi Teknis Resmi PVMBG</Text>
                  {activeVar?.recommendation ? (
                    <Text
                      as="p"
                      variant="caption"
                      tone="secondary"
                      className="whitespace-pre-line leading-relaxed"
                    >
                      {activeVar.recommendation}
                    </Text>
                  ) : (
                    <Text as="p" variant="caption" tone="muted">
                      {loadingVar
                        ? "Mengambil rekomendasi resmi PVMBG..."
                        : "Rekomendasi teknis belum tersedia."}
                    </Text>
                  )}

                  {activeVar && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/10 pt-2 dark:border-white/10">
                      <Text variant="mono" tone="muted" className="truncate text-[10px]">
                        Pelapor: {activeVar.reporter || "Pos Pengamatan PVMBG"}
                      </Text>
                      {activeVar.shareUrl && (
                        <a
                          href={activeVar.shareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
                        >
                          Buka di MAGMA ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {recentReports.length > 1 && (
                  <div className="space-y-1.5 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                    <Text variant="sectionLabel">Riwayat VAR Terbaru</Text>
                    <div className="space-y-1">
                      {recentReports.slice(0, 4).map((rep) => (
                        <div
                          key={rep.noticeNumber}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-900/8 bg-white/45 px-2.5 py-1.5 dark:border-white/8 dark:bg-white/[0.03]"
                        >
                          <Text variant="mono" tone="secondary" className="text-[10px]">
                            {rep.date} • #{rep.noticeNumber}
                          </Text>
                          <Text variant="mono" tone="muted" className="text-[10px]">
                            Lv {rep.status}
                          </Text>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Sub-tab B: VEN & VONA */}
            {volcanoTab === "ven-vona" && (
              <div className="space-y-3">
                {loadingHazards ? (
                  <Text variant="caption" tone="muted">
                    Memuat data letusan (VEN) &amp; penerbangan (VONA)...
                  </Text>
                ) : (
                  <>
                    {/* VONA */}
                    <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <Text variant="sectionLabel">
                        Peringatan Penerbangan (VONA) ({volcanoHazards?.vona.length ?? 0})
                      </Text>
                      {volcanoHazards && volcanoHazards.vona.length > 0 ? (
                        volcanoHazards.vona.slice(0, 4).map((vona) => (
                          <div
                            key={vona.uuid}
                            className="space-y-1 rounded-lg border border-slate-900/10 bg-white/50 p-2.5 dark:border-white/10 dark:bg-black/20"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getVonaBadgeClass(vona.cu_code)}`}
                              >
                                VONA {vona.cu_code}
                              </span>
                              <Text variant="mono" tone="muted" className="text-[10px]">
                                {vona.issued}
                              </Text>
                            </div>
                            <Text as="p" variant="caption" tone="secondary" className="leading-relaxed">
                              {vona.description || vona.vas}
                            </Text>
                            {vona.vch_asl > 0 && (
                              <Text as="p" variant="mono" tone="muted" className="text-[10px]">
                                Tinggi kolom abu: ±{vona.vch_asl} m dpl {vona.vch_other ? `• ${vona.vch_other}` : ""}
                              </Text>
                            )}
                          </div>
                        ))
                      ) : (
                        <Text as="p" variant="caption" tone="muted">
                          Belum ada laporan VONA terbaru untuk gunung ini.
                        </Text>
                      )}
                    </div>

                    {/* VEN */}
                    <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <Text variant="sectionLabel">
                        Kejadian Letusan (VEN) ({volcanoHazards?.ven.length ?? 0})
                      </Text>
                      {volcanoHazards && volcanoHazards.ven.length > 0 ? (
                        volcanoHazards.ven.slice(0, 4).map((ven) => (
                          <div
                            key={ven.id}
                            className="space-y-1.5 rounded-lg border border-slate-900/10 bg-white/50 p-2.5 dark:border-white/10 dark:bg-black/20"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Text variant="mono" tone="primary" className="text-[10px] font-semibold">
                                {ven.local_datetime} {ven.time_zone}
                              </Text>
                              <Text variant="caption" tone="muted" className="text-[10px]">
                                {ven.tingkat_aktivitas}
                              </Text>
                            </div>
                            {ven.foto && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={ven.foto}
                                alt={`Letusan G. ${ven.nama_gunung_api}`}
                                loading="lazy"
                                className="h-32 w-full rounded-md object-cover"
                              />
                            )}
                            <Text as="p" variant="caption" tone="secondary" className="leading-relaxed">
                              {ven.deskripsi?.visual || ven.deskripsi?.instrumental}
                            </Text>
                          </div>
                        ))
                      ) : (
                        <Text as="p" variant="caption" tone="muted">
                          Belum ada laporan kejadian letusan (VEN) terbaru.
                        </Text>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Sub-tab C: Visual CCTV / Thermal */}
            {volcanoTab === "visual" && (
              <div className="space-y-2.5">
                {loadingHazards ? (
                  <Text variant="caption" tone="muted">
                    Memuat kamera pemantauan CCTV/IRCAM...
                  </Text>
                ) : volcanoHazards && volcanoHazards.visual.length > 0 ? (
                  volcanoHazards.visual.map((cam) => (
                    <div
                      key={cam.id}
                      className="space-y-1.5 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Text variant="body" tone="primary" className="text-xs font-semibold">
                          {cam.station} • {cam.sensor}
                        </Text>
                        <Text variant="mono" tone="muted" className="text-[10px]">
                          {cam.captured_at ? cam.captured_at.slice(0, 16).replace("T", " ") : "Waktu tdk tersedia"}
                        </Text>
                      </div>
                      {cam.urls?.[0] && (
                        <a
                          href={cam.urls[0]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block overflow-hidden rounded-lg border border-slate-900/10 bg-black/20 dark:border-white/10"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={cam.urls[0]}
                            alt={`CCTV ${cam.station} G. ${cam.volcano_name}`}
                            loading="lazy"
                            className="h-36 w-full object-cover"
                          />
                        </a>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                    <Text variant="caption" tone="muted">
                      Feed kamera CCTV/Thermal belum tersedia untuk gunung ini.
                    </Text>
                  </div>
                )}
              </div>
            )}

            {/* Sub-tab D: Seismogram Helicorder */}
            {volcanoTab === "seismic" && (
              <div className="space-y-2.5">
                {loadingHazards ? (
                  <Text variant="caption" tone="muted">
                    Memuat daftar stasiun seismik (Helicorder)...
                  </Text>
                ) : volcanoHazards && volcanoHazards.helicorder.length > 0 ? (
                  volcanoHazards.helicorder.map((hc) => {
                    const displayUrl =
                      fullHelicorderUrls[hc.scnl] || hc.preview?.url;
                    const isFull = Boolean(fullHelicorderUrls[hc.scnl]);
                    return (
                      <div
                        key={hc.scnl}
                        className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Text variant="mono" tone="primary" className="text-xs font-semibold">
                            {hc.station} ({hc.channel})
                          </Text>
                          <button
                            type="button"
                            disabled={loadingScnl === hc.scnl}
                            onClick={() => handleLoadFullHelicorder(hc.scnl)}
                            className="text-[10px] font-semibold text-sky-600 hover:underline disabled:opacity-50 dark:text-sky-400"
                          >
                            {loadingScnl === hc.scnl
                              ? "Merender..."
                              : isFull
                                ? "Refresh Full"
                                : "Muat Full-Size"}
                          </button>
                        </div>
                        {displayUrl && (
                          <a
                            href={displayUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block overflow-hidden rounded-lg border border-slate-900/10 bg-white dark:border-white/10"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={displayUrl}
                              alt={`Helicorder ${hc.scnl}`}
                              loading="lazy"
                              className="h-32 w-full object-contain bg-white"
                            />
                          </a>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-900/15 p-4 text-center dark:border-white/15">
                    <Text variant="caption" tone="muted">
                      Rekaman seismogram Helicorder belum tersedia untuk gunung ini.
                    </Text>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* === MODE 2: GEMPA BUMI & TSUNAMI === */}
        {selectedHazard.kind === "earthquake" && eqDetail && (
          <>
            <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <Text variant="sectionLabel">Parameter Gempa Bumi</Text>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-orange-500/40 bg-orange-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-orange-700 dark:text-orange-300">
                  M {eqDetail.magnitude.toFixed(1)}
                </span>
                <span className="rounded-full border border-slate-900/15 bg-slate-900/5 px-2.5 py-0.5 font-mono text-[11px] text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                  Kedalaman {eqDetail.depthKm} km
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    eqDetail.tsunamiPotential
                      ? "border-cyan-500/45 bg-cyan-500/15 text-cyan-800 dark:text-cyan-300"
                      : "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {eqDetail.tsunamiPotential
                    ? "BERPOTENSI TSUNAMI"
                    : "Tidak Berpotensi Tsunami"}
                </span>
              </div>

              <Text as="p" variant="body" tone="primary" className="font-semibold">
                {eqDetail.title}
              </Text>

              <Text as="p" variant="mono" tone="muted" className="text-[10px]">
                Episenter: {eqDetail.lat.toFixed(3)}, {eqDetail.lng.toFixed(3)} •{" "}
                {eqDetail.location}
              </Text>

              {eqDetail.intensityMmi && (
                <Text as="p" variant="caption" tone="secondary">
                  Intensitas Dirasakan: <strong>{eqDetail.intensityMmi}</strong>
                </Text>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <Text variant="sectionLabel">Analisis Geologi PVMBG</Text>
              {loadingEq && !eqDescHtml ? (
                <Text variant="caption" tone="muted">
                  Memuat analisis geologi...
                </Text>
              ) : eqDescHtml ? (
                <div
                  className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-zinc-200 [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
                  dangerouslySetInnerHTML={{ __html: eqDescHtml }}
                />
              ) : (
                <Text variant="caption" tone="muted">
                  Deskripsi analisis belum tersedia.
                </Text>
              )}
            </div>

            {eqRecHtml && (
              <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                <Text variant="sectionLabel">Rekomendasi Resmi PVMBG</Text>
                <div
                  className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-zinc-200 [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
                  dangerouslySetInnerHTML={{ __html: eqRecHtml }}
                />
              </div>
            )}

            {eqDetail.shareUrl && (
              <a
                href={eqDetail.shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-right text-[11px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
              >
                Buka Kajian Resmi di MAGMA ↗
              </a>
            )}
          </>
        )}

        {/* === MODE 3: GERAKAN TANAH === */}
        {selectedHazard.kind === "ground-movement" && (
          <>
            <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <Text variant="sectionLabel">Ringkasan Tanggapan PVMBG</Text>
              <Text as="p" variant="body" tone="primary" className="font-semibold leading-snug">
                {gmDetail?.laporan?.judul || selectedHazard.data.title}
              </Text>
              <Text as="p" variant="caption" tone="muted">
                Pelapor: {gmDetail?.laporan?.pelapor || selectedHazard.data.reporter}
              </Text>
              {selectedHazard.data.lat !== null &&
              selectedHazard.data.lng !== null ? (
                <Text as="p" variant="mono" tone="muted" className="text-[10px]">
                  Koordinat: {selectedHazard.data.lat.toFixed(4)},{" "}
                  {selectedHazard.data.lng.toFixed(4)}
                </Text>
              ) : (
                <Text as="p" variant="caption" tone="muted">
                  Koordinat titik tidak dicantumkan dalam laporan ini.
                </Text>
              )}
            </div>

            {gmDetail?.laporan?.foto_kejadian &&
              gmDetail.laporan.foto_kejadian.length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <Text variant="sectionLabel">Dokumentasi Lapangan</Text>
                  <div className="grid grid-cols-2 gap-2">
                    {gmDetail.laporan.foto_kejadian.slice(0, 4).map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="overflow-hidden rounded-lg border border-slate-900/10 dark:border-white/10"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt="Dokumentasi gerakan tanah"
                          loading="lazy"
                          className="h-24 w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}

            <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <Text variant="sectionLabel">Kajian &amp; Kondisi Wilayah</Text>
              {loadingGm ? (
                <Text variant="caption" tone="muted">
                  Memuat laporan lengkap gerakan tanah...
                </Text>
              ) : gmDescHtml ? (
                <div
                  className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-zinc-200 [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
                  dangerouslySetInnerHTML={{ __html: gmDescHtml }}
                />
              ) : (
                <Text as="p" variant="caption" tone="secondary" className="leading-relaxed">
                  {selectedHazard.data.excerpt || "Detail kajian belum tersedia."}
                </Text>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <Text variant="sectionLabel">Rekomendasi Teknis PVMBG</Text>
              {gmRecHtml ? (
                <div
                  className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-zinc-200"
                  dangerouslySetInnerHTML={{ __html: gmRecHtml }}
                />
              ) : (
                <Text as="p" variant="caption" tone="muted">
                  {loadingGm
                    ? "Memuat rekomendasi..."
                    : selectedHazard.data.recommendationExcerpt ||
                      "Rekomendasi teknis masih dalam tahap evaluasi tim lapangan PVMBG."}
                </Text>
              )}
            </div>

            {(gmDetail?.share?.url || selectedHazard.data.shareUrl) && (
              <a
                href={gmDetail?.share?.url || selectedHazard.data.shareUrl!}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-right text-[11px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
              >
                Buka Laporan Resmi di MAGMA ↗
              </a>
            )}
          </>
        )}

        {/* Atribusi & Disclaimer Wajib */}
        <div className="rounded-xl border border-slate-900/10 bg-slate-900/[0.03] px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
          <Text as="p" variant="caption" tone="muted" className="text-[10px] leading-relaxed">
            Sumber: <strong>MAGMA Indonesia, PVMBG</strong>. Aplikasi ini bukan
            merupakan kanal peringatan resmi PVMBG / Badan Geologi.
          </Text>
        </div>
      </div>

      {/* Footer CTA ke AI Assistant */}
      <div className="shrink-0 border-t border-slate-900/10 p-3 dark:border-white/10">
        {selectedHazard.kind === "volcano" && onAskAssistantVolcano && (
          <button
            type="button"
            onClick={() => onAskAssistantVolcano(selectedHazard.data)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Tanya AI tentang G. {selectedHazard.data.name}
          </button>
        )}

        {selectedHazard.kind === "earthquake" && onAskAssistantPrompt && (
          <button
            type="button"
            onClick={() =>
              onAskAssistantPrompt(
                `Jelaskan ringkasan dan langkah keselamatan untuk gempa bumi M ${selectedHazard.data.magnitude.toFixed(1)} di ${selectedHazard.data.location} (${selectedHazard.data.tsunamiPotential ? "berpotensi tsunami" : "tidak berpotensi tsunami"}).`,
              )
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Tanya AI Mitigasi Gempa Ini
          </button>
        )}

        {selectedHazard.kind === "ground-movement" && onAskAssistantPrompt && (
          <button
            type="button"
            onClick={() =>
              onAskAssistantPrompt(
                `Ringkaskan risiko dan langkah kesiapsiagaan terkait kejadian gerakan tanah: "${selectedHazard.data.title}".`,
              )
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Tanya AI Mitigasi Longsor Ini
          </button>
        )}
      </div>
    </LiquidGlassPreset>
  );
}