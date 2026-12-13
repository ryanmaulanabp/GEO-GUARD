"use client";

import { useState } from "react";
import {
  Crosshair,
  MapPin,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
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
  const simKey = simulatedLocation
    ? `${simulatedLocation.lat.toFixed(4)},${simulatedLocation.lng.toFixed(4)}`
    : "";
  const [coordDraft, setCoordDraft] = useState<{
    key: string;
    lat: string;
    lng: string;
  } | null>(null);
  const [coordError, setCoordError] = useState<string | null>(null);

  const latInput =
    coordDraft && coordDraft.key === simKey
      ? coordDraft.lat
      : simulatedLocation
        ? simulatedLocation.lat.toFixed(4)
        : "";
  const lngInput =
    coordDraft && coordDraft.key === simKey
      ? coordDraft.lng
      : simulatedLocation
        ? simulatedLocation.lng.toFixed(4)
        : "";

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
    setCoordDraft(null);
    onSelectLocation({ lat, lng });
  };

  const zoneAccentClass =
    evaluation?.zone === "hazard"
      ? "border-l-red-500 bg-red-500/[0.06] text-red-700 dark:text-red-300"
      : evaluation?.zone === "advisory"
        ? "border-l-amber-500 bg-amber-500/[0.06] text-amber-800 dark:text-amber-300"
        : "border-l-emerald-500 bg-emerald-500/[0.06] text-emerald-700 dark:text-emerald-300";

  return (
    <div className="space-y-4">
      {/* 1. Sumber Data Geohazard */}
      <section className="space-y-2.5 border-b border-slate-900/10 pb-4 dark:border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <Text variant="sectionLabel">Sumber Data</Text>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium text-slate-600 dark:text-zinc-300">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                dataSource === "simulation" ? "bg-violet-500" : "bg-emerald-500"
              }`}
            />
            {dataSource === "simulation" ? "Mode Sampel" : "Live MAGMA"}
          </span>
        </div>

        <div
          role="group"
          aria-label="Pilih sumber data simulasi"
          className="grid grid-cols-2 gap-1 rounded-lg border border-slate-900/10 bg-slate-900/[0.04] p-0.5 dark:border-white/10 dark:bg-white/[0.04]"
        >
          <button
            type="button"
            aria-pressed={dataSource === "live"}
            onClick={() => onChangeDataSource("live")}
            className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium transition ${
              dataSource === "live"
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                : "text-slate-600 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white"
            }`}
          >
            Data Real API
          </button>
          <button
            type="button"
            aria-pressed={dataSource === "simulation"}
            onClick={() => onChangeDataSource("simulation")}
            className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium transition ${
              dataSource === "simulation"
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                : "text-slate-600 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white"
            }`}
          >
            Sampel Lengkap
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
          {dataSource === "simulation"
            ? `${SIMULATION_VOLCANOES.length} gunung api (Lv I–IV + Erupsi) & ${SIMULATION_HAZARDS.length} kejadian Gempa, Tsunami, Longsor, VONA.`
            : `${liveVolcanoCount} gunung api real-time dari MAGMA Open API v2.`}
        </p>
      </section>

      {/* 2. Titik Lokasi Simulasi */}
      <section className="space-y-3 border-b border-slate-900/10 pb-4 dark:border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <Text variant="sectionLabel">Titik Lokasi Simulasi</Text>
          {simulatedLocation && (
            <button
              type="button"
              onClick={onClearLocation}
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-500 transition hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePickLocation}
          aria-pressed={isPickLocationMode}
          className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
            isPickLocationMode
              ? "bg-sky-600 text-white shadow-sm dark:bg-sky-500"
              : "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          }`}
        >
          <Crosshair className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
          {isPickLocationMode
            ? "Klik Wilayah Indonesia di Peta... (Batal)"
            : "Pilih Lokasi di Peta"}
        </button>

        <form
          onSubmit={handleApplyCoords}
          className="grid grid-cols-[1fr_1fr_auto] gap-1.5"
        >
          <input
            type="text"
            inputMode="decimal"
            value={latInput}
            onChange={(e) => {
              setCoordError(null);
              setCoordDraft({ key: simKey, lat: e.target.value, lng: lngInput });
            }}
            placeholder="Lat (-7.588)"
            aria-label="Latitude simulasi"
            className="h-8 min-w-0 rounded-lg border border-slate-900/12 bg-white/75 px-2.5 font-mono text-[11px] tabular-nums text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-500"
          />
          <input
            type="text"
            inputMode="decimal"
            value={lngInput}
            onChange={(e) => {
              setCoordError(null);
              setCoordDraft({ key: simKey, lat: latInput, lng: e.target.value });
            }}
            placeholder="Lng (110.422)"
            aria-label="Longitude simulasi"
            className="h-8 min-w-0 rounded-lg border border-slate-900/12 bg-white/75 px-2.5 font-mono text-[11px] tabular-nums text-slate-950 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-500"
          />
          <button
            type="submit"
            className="h-8 shrink-0 rounded-lg border border-slate-900/12 bg-slate-900/[0.05] px-3 text-[11px] font-medium text-slate-800 transition hover:bg-slate-900/10 dark:border-white/12 dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/15"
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
        <div className="space-y-1.5">
          <span className="block text-[10.5px] font-medium text-slate-500 dark:text-zinc-400">
            Skenario Cepat (Wilayah Indonesia)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SIMULATION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectLocation(preset.coords)}
                title={`${preset.region} — ${preset.hint}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-900/10 bg-slate-900/[0.03] px-2 py-1 text-[10.5px] font-medium text-slate-700 transition hover:border-slate-900/25 hover:bg-slate-900/[0.07] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/25 dark:hover:bg-white/[0.08]"
              >
                <MapPin className="h-2.5 w-2.5 opacity-60" strokeWidth={1.75} />
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Hasil Gambaran Simulasi di Titik Terpilih */}
      {evaluation && simulatedLocation ? (
        <div className="space-y-4">
          {/* Status Zona dengan Left Accent Bar */}
          <div
            className={`rounded-r-lg border border-l-[3px] border-slate-900/10 py-2.5 pl-3 pr-2.5 dark:border-white/10 ${zoneAccentClass}`}
          >
            <div className="flex items-start gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getZoneStatusIconPath(evaluation.zone, iconFormat)}
                alt={evaluation.zoneLabel}
                className="mt-0.5 h-7 w-7 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    {evaluation.zoneLabel}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums opacity-80">
                    {simulatedLocation.lat.toFixed(3)},{" "}
                    {simulatedLocation.lng.toFixed(3)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-semibold leading-snug text-slate-950 dark:text-white">
                  {evaluation.headline}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-700 dark:text-zinc-300">
                  {evaluation.situationPicture}
                </p>
              </div>
            </div>
          </div>

          {/* Daftar Paparan Terdekat (Hairline List) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Text variant="sectionLabel">
                Paparan Geohazard ({evaluation.exposures.length})
              </Text>
              <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                {evaluation.activeThreatCount} aktif di sekitar
              </span>
            </div>

            <div className="divide-y divide-slate-900/10 border-y border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
              {evaluation.exposures.map((item) => (
                <div key={item.id} className="flex items-start gap-2.5 py-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.iconPath}
                    alt={item.title}
                    className="mt-0.5 h-6 w-6 shrink-0 object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-950 dark:text-zinc-100">
                        {item.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10.5px] font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                        {item.distanceKm.toFixed(1)} km
                      </span>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-600 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-zinc-200">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: item.hex }}
                        />
                        {item.severityLabel}
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {item.relation === "inside"
                          ? `Dalam radius ${item.thresholdKm} km`
                          : item.relation === "buffer"
                            ? `Dekat zona ${item.thresholdKm} km`
                            : `Di luar radius ${item.thresholdKm} km`}
                      </span>
                    </div>

                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-300">
                      {item.summary}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Langkah Mitigasi Prioritas */}
          <div className="space-y-1.5">
            <Text variant="sectionLabel">Langkah Mitigasi Prioritas</Text>
            <ol className="list-decimal space-y-1.5 pl-4 text-[11px] leading-relaxed text-slate-700 dark:text-zinc-300">
              {evaluation.mitigationSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          {/* CTA Tanya SIGA */}
          <button
            type="button"
            onClick={onAskAssistantSimulation}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
            Tanya SIGA Panduan Skenario Ini
          </button>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 py-2 text-slate-600 dark:text-zinc-400">
          <Crosshair
            className="mt-0.5 h-4 w-4 shrink-0 opacity-60"
            strokeWidth={1.6}
          />
          <div>
            <p className="text-xs font-medium text-slate-800 dark:text-zinc-200">
              Belum ada titik simulasi dipilih
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed">
              Tekan &ldquo;Pilih Lokasi di Peta&rdquo; atau pilih skenario
              cepat di atas untuk menyimulasikan paparan multi-bencana.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
