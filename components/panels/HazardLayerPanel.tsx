"use client";

import { useEffect, useId, useState, type CSSProperties } from "react";
import { Flame, Mountain, Radar, Waves } from "lucide-react";
import { Text } from "@/components/ui/Text";
import type {
  HazardLayerConfig,
  HazardLayerId,
  WmsHazardLayerId,
} from "@/components/types";

interface HazardLayerPanelProps {
  config: HazardLayerConfig;
  onToggleLayer: (id: HazardLayerId) => void;
  onChangeOpacity: (opacity: number) => void;
  onSetAllLayers: (enabled: boolean) => void;
  onChangeWmsLayerName: (id: WmsHazardLayerId, layerName: string) => void;
}

const SAMPLE_WMS_LAYER = "stakeholder_pvmbg:Jabar_Zonasi";

const HAZARD_LAYERS: {
  id: HazardLayerId;
  isWms: boolean;
  label: string;
  desc: string;
  accentDot: string;
  Icon: typeof Flame;
  legend: { label: string; colorClass: string }[];
}[] = [
  {
    id: "krb-volcano",
    isWms: true,
    label: "KRB Gunung Api (WMS)",
    desc: "Zona Kawasan Rawan Bencana I, II, dan III GeoServer PVMBG",
    accentDot: "bg-rose-500",
    Icon: Flame,
    legend: [
      { label: "KRB III", colorClass: "bg-rose-600" },
      { label: "KRB II", colorClass: "bg-rose-500" },
      { label: "KRB I", colorClass: "bg-rose-300" },
    ],
  },
  {
    id: "landslide",
    isWms: true,
    label: "Kerentanan Gerakan Tanah (WMS)",
    desc: "Zona kejadian longsor & overlay potensi gerakan tanah PVMBG",
    accentDot: "bg-purple-500",
    Icon: Mountain,
    legend: [
      { label: "Tinggi", colorClass: "bg-orange-500" },
      { label: "Menengah", colorClass: "bg-amber-400" },
      { label: "Rendah", colorClass: "bg-emerald-500" },
    ],
  },
  {
    id: "quake-tsunami",
    isWms: true,
    label: "Gempa Bumi & Tsunami (Live + WMS)",
    desc: "Radius dampak gempa & area tsunami aktif saat terdeteksi API MAGMA",
    accentDot: "bg-cyan-500",
    Icon: Waves,
    legend: [
      { label: "Tsunami", colorClass: "bg-cyan-500" },
      { label: "M ≥ 6.0", colorClass: "bg-orange-500" },
      { label: "M 5.0–5.9", colorClass: "bg-amber-400" },
      { label: "M < 5.0", colorClass: "bg-sky-400" },
    ],
  },
  {
    id: "var-radius",
    isWms: false,
    label: "Radius Bahaya Sesuai Risiko",
    desc: "Warna otomatis mengikuti level risiko Gunung Api, Gempa, & Longsor",
    accentDot: "bg-emerald-500",
    Icon: Radar,
    legend: [
      { label: "Normal", colorClass: "bg-emerald-500" },
      { label: "Waspada", colorClass: "bg-amber-400" },
      { label: "Siaga", colorClass: "bg-orange-500" },
      { label: "Awas", colorClass: "bg-red-500" },
    ],
  },
];

export default function HazardLayerPanel({
  config,
  onToggleLayer,
  onChangeOpacity,
  onSetAllLayers,
  onChangeWmsLayerName,
}: HazardLayerPanelProps) {
  const sliderId = useId();
  const [workspaces, setWorkspaces] = useState<string[]>([]);
  const [wmsMetaError, setWmsMetaError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/magma/wms/layers", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal memeriksa workspace WMS PVMBG.");
        return (await res.json()) as {
          workspaces?: string[];
          configured?: Partial<Record<WmsHazardLayerId, string | null>>;
        };
      })
      .then((json) => {
        setWorkspaces(json.workspaces ?? []);
        if (json.configured) {
          (["krb-volcano", "landslide", "quake-tsunami"] as WmsHazardLayerId[]).forEach(
            (id) => {
              const serverLayer = json.configured?.[id];
              if (serverLayer && !config.wmsLayers[id]) {
                onChangeWmsLayerName(id, serverLayer);
              }
            },
          );
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setWmsMetaError(err instanceof Error ? err.message : null);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCount = Object.values(config.enabled).filter(Boolean).length;
  const allEnabled = activeCount === HAZARD_LAYERS.length;

  const sliderVars = {
    "--control-value": config.opacity,
    "--attr-min": 15,
    "--attr-max": 100,
  } as CSSProperties;

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Text variant="sectionLabel">Layer Overlay</Text>
          <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
            {activeCount}/{HAZARD_LAYERS.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSetAllLayers(!allEnabled)}
          className="text-[11px] font-medium text-sky-600 transition hover:text-sky-500 dark:text-sky-400 dark:hover:text-sky-300"
        >
          {allEnabled ? "Matikan Semua" : "Aktifkan Semua"}
        </button>
      </div>

      {workspaces.length > 0 && (
        <p className="font-mono text-[10px] text-slate-500 dark:text-zinc-400">
          Workspace WMS:{" "}
          <span className="text-slate-800 dark:text-zinc-200">
            {workspaces.join(", ")}
          </span>
        </p>
      )}

      {wmsMetaError && (
        <Text as="p" variant="caption" tone="warning">
          {wmsMetaError}
        </Text>
      )}

      {/* GIS Layer Stack (Hairline-Divided Rows) */}
      <div className="divide-y divide-slate-900/10 border-y border-slate-900/10 dark:divide-white/[0.08] dark:border-white/[0.08]">
        {HAZARD_LAYERS.map((layer) => {
          const active = Boolean(config.enabled[layer.id]);
          const wmsId = layer.isWms ? (layer.id as WmsHazardLayerId) : null;
          const layerName = wmsId ? config.wmsLayers[wmsId] : "";
          const LayerIcon = layer.Icon;

          return (
            <div
              key={layer.id}
              className={`py-3 transition-colors ${
                active ? "bg-sky-500/[0.04] dark:bg-sky-400/[0.04]" : ""
              }`}
            >
              <button
                type="button"
                role="switch"
                aria-checked={active}
                onClick={() => onToggleLayer(layer.id)}
                className="flex w-full items-start justify-between gap-3 text-left"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                      active
                        ? "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:border-sky-400/40 dark:text-sky-300"
                        : "border-slate-900/10 bg-slate-900/[0.03] text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400"
                    }`}
                  >
                    <LayerIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${layer.accentDot}`}
                      />
                      <span className="text-xs font-medium text-slate-950 dark:text-zinc-100">
                        {layer.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
                      {layer.desc}
                    </p>
                  </div>
                </div>

                {/* Switch Thumb */}
                <span
                  aria-hidden="true"
                  className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                    active
                      ? "border-sky-600 bg-sky-600 dark:border-sky-500 dark:bg-sky-500"
                      : "border-slate-400/50 bg-slate-300/80 dark:border-white/20 dark:bg-white/10"
                  }`}
                >
                  <span
                    className={`h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                      active ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>

              {active && (
                <div className="mt-2.5 space-y-2 pl-8.5">
                  {/* Legenda Warna Inline */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {layer.legend.map((item) => (
                      <span
                        key={item.label}
                        className="inline-flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-zinc-300"
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${item.colorClass}`}
                        />
                        {item.label}
                      </span>
                    ))}
                  </div>

                  {wmsId && (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                          Layer GeoServer
                        </span>
                        {!layerName && (
                          <button
                            type="button"
                            onClick={() =>
                              onChangeWmsLayerName(wmsId, SAMPLE_WMS_LAYER)
                            }
                            className="text-[10px] font-medium text-sky-600 hover:underline dark:text-sky-400"
                          >
                            Pakai Jabar_Zonasi
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={layerName}
                        onChange={(e) =>
                          onChangeWmsLayerName(wmsId, e.target.value)
                        }
                        placeholder="mis. stakeholder_pvmbg:Jabar_Zonasi"
                        className="h-7.5 w-full rounded-md border border-slate-900/12 bg-white/75 px-2 font-mono text-[10.5px] text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/12 dark:bg-black/30 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Kontrol Opasitas Native Range Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={sliderId}
            className="text-[11px] font-medium text-slate-700 dark:text-zinc-300"
          >
            Transparansi Layer Bahaya
          </label>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-950 dark:text-white">
            {config.opacity}%
          </span>
        </div>
        <input
          id={sliderId}
          type="range"
          min={15}
          max={100}
          value={config.opacity}
          aria-valuetext={`${config.opacity}%`}
          onChange={(e) => onChangeOpacity(Number(e.target.value))}
          style={sliderVars}
          className="gg-range-slider"
        />
      </div>

      {/* Footer Atribusi */}
      <div className="border-t border-slate-900/10 pt-3 dark:border-white/[0.08]">
        <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-zinc-400">
          Sumber: <strong className="font-semibold text-slate-700 dark:text-zinc-300">MAGMA Indonesia, PVMBG</strong>. Area tsunami Mode Live hanya tampil bila terdeteksi pada API resmi.
        </p>
      </div>
    </div>
  );
}
