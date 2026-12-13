"use client";

import { useEffect, useState } from "react";
import { Text } from "@/components/ui/Text";
import type { DataSourceMode, UserLocation } from "@/components/types";
import { getIconFormat, getZoneStatusIconPath } from "@/lib/hazard-icons";
import {
  INDONESIA_SIM_BOUNDS,
  SIMULATION_HAZARDS,
  SIMULATION_PRESETS,
  SIMULATION_VOLCANOES,
  isWithinIndonesiaBounds,
  type SimulationEvaluation,
} from "@/lib/simulation-data";

interface SimulationPanelProps {
  dataSource: DataSourceMode;
  isLiteMode: boolean;
  isPickLocationMode: boolean;
  simulatedLocation: UserLocation | null;
  evaluation: SimulationEvaluation | null;
  liveVolcanoCount: number;
  onChangeDataSource: (mode: DataSourceMode) => void;
  onTogglePickLocation: () => void;
  onSelectLocation: (coords: UserLocation) => void;
  onClearLocation: () => void;
  onAskAssistantSimulation: () => void;
}

export default function SimulationPanel({
  dataSource,
  isLiteMode,
  isPickLocationMode,
  simulatedLocation,
  evaluation,
  liveVolcanoCount,
  onChangeDataSource,
  onTogglePickLocation,
  onSelectLocation,
  onClearLocation,
  onAskAssistantSimulation,
}: SimulationPanelProps) {
  const [latInput, setLatInput] = useState(
    simulatedLocation ? simulatedLocation.lat.toFixed(4) : "",
  );
  const [lngInput, setLngInput] = useState(
    simulatedLocation ? simulatedLocation.lng.toFixed(4) : "",
  );
  const [coordError, setCoordError] = useState<string | null>(null);

  useEffect(() => {
    if (simulatedLocation) {
      setLatInput(simulatedLocation.lat.toFixed(4));
      setLngInput(simulatedLocation.lng.toFixed(4));
      setCoordError(null);
    }
  }, [simulatedLocation]);

  const iconFormat = getIconFormat(isLiteMode);

  const handleApplyCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number.parseFloat(latInput.replace(",", "."));
    const lng = Number.parseFloat(lngInput.replace(",", "."));

    if (!isWithinIndonesiaBounds(lat, lng)) {
      setCoordError(
        `Koordinat di luar batas Indonesia (Lat ${INDONESIA_SIM_BOUNDS.minLat} s.d. ${INDONESIA_SIM_BOUNDS.maxLat}, Lng ${INDONESIA_SIM_BOUNDS.minLng} s.d. ${INDONESIA_SIM_BOUNDS.maxLng}).`,
      );
      return;
    }

    setCoordError(null);
    onSelectLocation({ lat, lng });
  };

  const zoneToneClass =
    evaluation?.zone === "hazard"
      ? "border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-300"
      : evaluation?.zone === "advisory"
        ? "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300"
        : "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";

  return (
    <div className="space-y-3.5">
      {/* 1. Pemilih Sumber Data: Real API vs Sampel Simulasi Lengkap */}
      <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
        <div className="flex items-center justify-between gap-2">
          <Text variant="sectionLabel">Sumber Data Geohazard</Text>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              dataSource === "simulation"
                ? "bg-violet-500/15 text-violet-700 dark:text-violet-300"
                : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {dataSource === "simulation" ? "Mode Sampel" : "Live MAGMA"}
          </span>
        </div>

        <div
          role="group"
          aria-label="Pilih sumber data simulasi"
          className="grid grid-cols-2 gap-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.05] p-1 dark:border-white/10 dark:bg-black/25"
        >
          <button
            type="button"
            aria-pressed={dataSource === "live"}
            onClick={() => onChangeDataSource("live")}
            className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
              dataSource === "live"
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
            }`}
          >
            Data Real API
          </button>
          <button
            type="button"
            aria-pressed={dataSource === "simulation"}
            onClick={() => onChangeDataSource("simulation")}
            className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
              dataSource === "simulation"
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                : "text-slate-700 hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
            }`}
          >
            Sampel Lengkap
          </button>
        </div>

        <Text as="p" variant="caption" tone="muted">
          {dataSource === "simulation"
            ? `Aktif: ${SIMULATION_VOLCANOES.length} gunung api (Lv I–IV + Erupsi) & ${SIMULATION_HAZARDS.length} kejadian Gempa, Tsunami, Longsor, dan VONA.`
            : `Aktif: ${liveVolcanoCount} gunung api real-time dari MAGMA Open API v2.`}
        </Text>
      </div>

      {/* 2. Pick Location di Peta + Input Koordinat Manual */}
      <div className="space-y-2.5 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
        <div className="flex items-center justify-between gap-2">
          <Text variant="sectionLabel">Titik Lokasi Simulasi</Text>
          {simulatedLocation && (
            <button
              type="button"
              onClick={onClearLocation}
              className="text-[10px] font-medium text-slate-600 transition hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Reset Titik
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePickLocation}
          aria-pressed={isPickLocationMode}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            isPickLocationMode
              ? "border-sky-500 bg-sky-500 text-white shadow-sm"
              : "border-slate-900/15 bg-slate-900 text-white hover:bg-slate-800 dark:border-white/15 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          }`}
        >
          <svg
            className="h-3.5 w-3.5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <line x1="12" x2="12" y1="2" y2="6" />
            <line x1="12" x2="12" y1="18" y2="22" />
            <line x1="2" x2="6" y1="12" y2="12" />
            <line x1="18" x2="22" y1="12" y2="12" />
          </svg>
          {isPickLocationMode
            ? "Klik Wilayah Indonesia di Peta... (Batal)"
            : "Pilih Lokasi di Peta"}
        </button>

        <form onSubmit={handleApplyCoords} className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
          <input
            type="text"
            inputMode="decimal"
            value={latInput}
            onChange={(e) => setLatInput(e.target.value)}
            placeholder="Lat (-7.588)"
            aria-label="Latitude simulasi"
            className="h-8 min-w-0 rounded-lg border border-slate-900/15 bg-white/80 px-2 font-mono text-[11px] text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-500"
          />
          <input
            type="text"
            inputMode="decimal"
            value={lngInput}
            onChange={(e) => setLngInput(e.target.value)}
            placeholder="Lng (110.422)"
            aria-label="Longitude simulasi"
            className="h-8 min-w-0 rounded-lg border border-slate-900/15 bg-white/80 px-2 font-mono text-[11px] text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-500"
          />
          <button
            type="submit"
            className="h-8 shrink-0 rounded-lg border border-slate-900/15 bg-slate-900/8 px-2.5 text-[11px] font-medium text-slate-800 transition hover:bg-slate-900/15 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20"
          >
            Set
          </button>
        </form>

        {coordError && (
          <Text as="p" variant="caption" tone="warning">
            {coordError}
          </Text>
        )}

        {/* Preset Skenario Cepat */}
        <div className="space-y-1.5 pt-0.5">
          <Text variant="caption" tone="muted" className="text-[10px]">
            Skenario Cepat (Dalam Batas Indonesia):
          </Text>
          <div className="flex flex-wrap gap-1.5">
            {SIMULATION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectLocation(preset.coords)}
                title={`${preset.region} — ${preset.hint}`}
                className="rounded-full border border-slate-900/12 bg-slate-900/[0.04] px-2.5 py-1 text-[10px] font-medium text-slate-800 transition hover:bg-slate-900/10 dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/15"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Hasil Gambaran Simulasi di Titik Terpilih */}
      {evaluation && simulatedLocation ? (
        <div className="space-y-3">
          {/* Status Zona + Gambaran Kondisi */}
          <div className={`rounded-xl border p-3 ${zoneToneClass}`}>
            <div className="flex items-start gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getZoneStatusIconPath(evaluation.zone, iconFormat)}
                alt={evaluation.zoneLabel}
                className="mt-0.5 h-8 w-8 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    {evaluation.zoneLabel}
                  </span>
                  <span className="font-mono text-[10px] opacity-80">
                    {simulatedLocation.lat.toFixed(3)},{" "}
                    {simulatedLocation.lng.toFixed(3)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-semibold leading-snug">
                  {evaluation.headline}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed opacity-90">
                  {evaluation.situationPicture}
                </p>
              </div>
            </div>
          </div>

          {/* Daftar Ancaman Terdekat / Terdampak */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Text variant="sectionLabel">
                Paparan Geohazard ({evaluation.exposures.length})
              </Text>
              <Text variant="mono" tone="muted" className="text-[10px]">
                {evaluation.activeThreatCount} aktif di sekitar
              </Text>
            </div>

            <div className="space-y-1.5">
              {evaluation.exposures.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-2.5 dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <div className="flex items-start gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.iconPath}
                      alt={item.title}
                      className="mt-0.5 h-7 w-7 shrink-0 object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <Text
                          variant="body"
                          tone="primary"
                          className="truncate text-xs font-semibold"
                        >
                          {item.title}
                        </Text>
                        <Text
                          variant="mono"
                          tone="primary"
                          className="shrink-0 text-[10px] font-semibold"
                        >
                          {item.distanceKm.toFixed(1)} km
                        </Text>
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold text-white"
                          style={{ backgroundColor: item.hex }}
                        >
                          {item.severityLabel}
                        </span>
                        <span className="text-[10px] font-medium text-slate-600 dark:text-zinc-400">
                          {item.relation === "inside"
                            ? `Dalam radius (${item.thresholdKm} km)`
                            : item.relation === "buffer"
                              ? `Dekat zona (${item.thresholdKm} km)`
                              : `Di luar radius (${item.thresholdKm} km)`}
                        </span>
                      </div>

                      <Text
                        as="p"
                        variant="caption"
                        tone="secondary"
                        className="mt-1 leading-relaxed"
                      >
                        {item.summary}
                      </Text>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Langkah Mitigasi Prioritas */}
          <div className="space-y-1.5 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
            <Text variant="sectionLabel">Langkah Mitigasi Prioritas</Text>
            <ul className="space-y-1.5 pl-3.5 text-[11px] leading-relaxed text-slate-700 list-disc dark:text-zinc-300">
              {evaluation.mitigationSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>

          {/* CTA Tanya AI */}
          <button
            type="button"
            onClick={onAskAssistantSimulation}
            className="w-full rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Tanya AI Panduan Skenario Ini
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-900/15 bg-slate-900/[0.02] p-4 text-center dark:border-white/15 dark:bg-white/[0.02]">
          <Text as="p" variant="body" tone="secondary" className="font-medium">
            Belum ada titik simulasi dipilih
          </Text>
          <Text as="p" variant="caption" tone="muted" className="mt-1">
            Tekan &ldquo;Pilih Lokasi di Peta&rdquo; atau pilih salah satu
            skenario cepat di atas untuk melihat gambaran paparan geohazard.
          </Text>
        </div>
      )}
    </div>
  );
}