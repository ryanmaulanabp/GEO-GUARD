"use client";

import { useEffect, useState } from "react";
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
  swatchClass: string;
  legend: { label: string; colorClass: string }[];
}[] = [
  {
    id: "krb-volcano",
    isWms: true,
    label: "KRB Gunung Api (WMS)",
    desc: "Zona Kawasan Rawan Bencana I, II, dan III GeoServer PVMBG",
    swatchClass: "rounded-sm bg-rose-500",
    legend: [
      { label: "KRB III", colorClass: "bg-rose-700" },
      { label: "KRB II", colorClass: "bg-rose-500" },
      { label: "KRB I", colorClass: "bg-rose-300" },
    ],
  },
  {
    id: "landslide",
    isWms: true,
    label: "Kerentanan Gerakan Tanah (WMS)",
    desc: "Zona kejadian longsor & overlay potensi gerakan tanah PVMBG",
    swatchClass: "rounded-sm bg-purple-500",
    legend: [
      { label: "Tinggi / Aktif", colorClass: "bg-orange-500" },
      { label: "Menengah", colorClass: "bg-yellow-400" },
      { label: "Rendah", colorClass: "bg-emerald-500" },
    ],
  },
  {
    id: "quake-tsunami",
    isWms: true,
    label: "Gempa Bumi & Tsunami (Live API + WMS)",
    desc: "Radius dampak gempa & area tsunami aktif hanya saat terdeteksi API MAGMA",
    swatchClass: "rounded-sm bg-cyan-500",
    legend: [
      { label: "Tsunami Aktif", colorClass: "bg-cyan-500" },
      { label: "Gempa M ≥ 6.0", colorClass: "bg-orange-500" },
      { label: "Gempa M 5.0–5.9", colorClass: "bg-yellow-400" },
      { label: "Gempa M < 5.0", colorClass: "bg-sky-400" },
    ],
  },
  {
    id: "var-radius",
    isWms: false,
    label: "Radius Bahaya Sesuai Risiko",
    desc: "Warna otomatis mengikuti level risiko Gunung Api, Gempa, & Longsor",
    swatchClass:
      "rounded-full border-[1.5px] border-dashed border-amber-400 bg-emerald-400/25",
    legend: [
      { label: "Normal / Rendah", colorClass: "bg-emerald-500" },
      { label: "Waspada / Sedang", colorClass: "bg-yellow-400" },
      { label: "Siaga / Tinggi", colorClass: "bg-orange-500" },
      { label: "Awas / Kritis", colorClass: "bg-red-500" },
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

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Text variant="sectionLabel">Overlay GeoServer WMS &amp; Radius</Text>

          <button
            type="button"
            onClick={() => onSetAllLayers(!allEnabled)}
            className="text-[11px] font-medium text-sky-600 transition hover:text-sky-500 dark:text-sky-400 dark:hover:text-sky-300"
          >
            {allEnabled ? "Matikan Semua" : "Aktifkan Semua"}
          </button>
        </div>

        {workspaces.length > 0 && (
          <div className="rounded-xl border border-slate-900/10 bg-slate-900/[0.03] px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
            <Text as="p" variant="caption" tone="muted" className="text-[10px]">
              Workspace WMS aktif:{" "}
              <span className="font-mono text-slate-800 dark:text-zinc-200">
                {workspaces.join(", ")}
              </span>
            </Text>
          </div>
        )}

        {wmsMetaError && (
          <Text as="p" variant="caption" tone="warning">
            {wmsMetaError}
          </Text>
        )}

        {HAZARD_LAYERS.map((layer) => {
          const active = Boolean(config.enabled[layer.id]);
          const wmsId = layer.isWms ? (layer.id as WmsHazardLayerId) : null;
          const layerName = wmsId ? config.wmsLayers[wmsId] : "";

          return (
            <div
              key={layer.id}
              className={`rounded-xl border p-3 transition ${
                active
                  ? "border-sky-500/35 bg-sky-500/[0.08] dark:border-sky-400/30 dark:bg-sky-500/[0.1]"
                  : "border-slate-900/10 bg-slate-900/[0.04] dark:border-white/10 dark:bg-white/[0.04]"
              }`}
            >
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onToggleLayer(layer.id)}
                className="flex w-full items-start justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 shrink-0 ${layer.swatchClass}`} />
                    <Text
                      as="span"
                      className="font-medium"
                      tone="primary"
                      variant="body"
                    >
                      {layer.label}
                    </Text>
                  </div>
                  <Text as="p" className="mt-1 pl-4" variant="caption">
                    {layer.desc}
                  </Text>

                  {active && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 pl-4">
                      {layer.legend.map((item) => (
                        <span
                          key={item.label}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-900/10 bg-white/60 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:border-white/10 dark:bg-black/30 dark:text-zinc-200"
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${item.colorClass}`}
                          />
                          {item.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <span
                  className={`relative mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                    active
                      ? "border-sky-500 bg-sky-500"
                      : "border-slate-400/50 bg-slate-300 dark:border-white/20 dark:bg-white/10"
                  }`}
                >
                  <span
                    className={`h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                      active ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>

              {wmsId && active && (
                <div className="mt-2.5 space-y-1.5 border-t border-slate-900/10 pt-2.5 pl-4 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <Text variant="caption" tone="muted" className="text-[10px]">
                      Nama Layer GeoServer:
                    </Text>
                    {!layerName && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeWmsLayerName(wmsId, SAMPLE_WMS_LAYER)
                        }
                        className="text-[10px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
                      >
                        Pakai contoh Jabar_Zonasi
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
                    className="h-8 w-full rounded-lg border border-slate-900/15 bg-white/80 px-2.5 font-mono text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-white/15 dark:bg-black/30 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Opasitas Overlay */}
      <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
        <div className="flex items-center justify-between">
          <Text className="font-medium" tone="secondary" variant="caption">
            Transparansi Layer Bahaya
          </Text>
          <Text tone="primary" variant="mono">
            {config.opacity}%
          </Text>
        </div>
        <input
          type="range"
          min={15}
          max={100}
          value={config.opacity}
          onChange={(e) => onChangeOpacity(Number(e.target.value))}
          className="w-full accent-sky-500"
        />
      </div>

      <Text as="p" variant="caption" tone="muted" className="text-[10px]">
        Sumber: <strong>MAGMA Indonesia, PVMBG</strong>. Area terdampak tsunami
        pada Mode Live hanya ditampilkan bila terdapat kejadian berstatus
        berpotensi tsunami pada API resmi.
      </Text>
    </div>
  );
}