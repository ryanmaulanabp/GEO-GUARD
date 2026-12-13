"use client";

import { useEffect, useMemo, useState } from "react";
import { Text } from "@/components/ui/Text";
import { VOLCANO_STATUS_META, type UserLocation } from "@/components/types";
import type { VolcanoRecord } from "@/lib/volcano-geometry";
import type { MagmaMyLocationData } from "@/lib/magma-types";
import {
  getIconFormat,
  getLandslideIconPath,
  getTsunamiIconPath,
  getZoneStatusIconPath,
} from "@/lib/hazard-icons";
import { isWithinIndonesiaBounds } from "@/lib/simulation-data";

interface SafeZonePanelProps {
  userLocation: UserLocation | null;
  volcanoes: VolcanoRecord[];
  isLocating: boolean;
  isLiteMode?: boolean;
  onRetryLocate: () => void;
}

interface MyLocationApiResult {
  syncedAtWib: string;
  data: MagmaMyLocationData;
}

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

function mapLandslideIconSeverity(
  unsur?: string | null,
): "low" | "medium" | "high" {
  const u = (unsur || "").toLowerCase();
  if (u.includes("tinggi")) return "high";
  if (u.includes("menengah") || u.includes("sedang")) return "medium";
  return "low";
}

export default function SafeZonePanel({
  userLocation,
  volcanoes,
  isLocating,
  isLiteMode = false,
  onRetryLocate,
}: SafeZonePanelProps) {
  const [lookup, setLookup] = useState<MyLocationApiResult | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const iconFormat = getIconFormat(isLiteMode);

  useEffect(() => {
    if (!userLocation) {
      setLookup(null);
      setLookupError(null);
      return;
    }

    if (!isWithinIndonesiaBounds(userLocation.lat, userLocation.lng)) {
      setLookup(null);
      setLookupError(
        "Koordinat berada di luar cakupan wilayah evaluasi MAGMA Indonesia.",
      );
      return;
    }

    const controller = new AbortController();
    setLookupLoading(true);
    setLookupError(null);

    fetch(
      `/api/magma/my-location?lat=${encodeURIComponent(userLocation.lat.toFixed(4))}&lng=${encodeURIComponent(userLocation.lng.toFixed(4))}`,
      { signal: controller.signal },
    )
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || "Gagal mengevaluasi titik lokasi.");
        }
        return json as MyLocationApiResult;
      })
      .then((res) => setLookup(res))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLookupError(
          err instanceof Error ? err.message : "Gagal memuat profil risiko.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLookupLoading(false);
      });

    return () => controller.abort();
  }, [userLocation]);

  const nearest = useMemo(() => {
    if (!userLocation || volcanoes.length === 0) return null;
    let best = volcanoes[0];
    let bestDist = Infinity;

    for (const v of volcanoes) {
      const d = haversineKm(userLocation.lat, userLocation.lng, v.lat, v.lng);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }

    const inDangerRadius = bestDist <= best.radiusKm;
    return {
      volcano: best,
      distanceKm: bestDist,
      inDangerRadius,
      statusMeta: VOLCANO_STATUS_META[best.status] ?? VOLCANO_STATUS_META[1],
    };
  }, [userLocation, volcanoes]);

  const geo = lookup?.data ?? null;

  const overallZone: "safe" | "advisory" | "hazard" = useMemo(() => {
    if (
      nearest?.inDangerRadius ||
      (geo?.volcano && geo.volcano.indga >= 2) ||
      (geo?.ground_movement?.unsur || "").toLowerCase().includes("tinggi") ||
      (geo?.tsunami?.unsur || "").toLowerCase().includes("tinggi")
    ) {
      return "hazard";
    }
    if (
      geo?.volcano ||
      geo?.volcano_advisory ||
      geo?.tsunami ||
      (geo?.ground_movement?.unsur || "").toLowerCase().includes("menengah") ||
      (geo?.earthquake?.kelas || "").toLowerCase().includes("tinggi")
    ) {
      return "advisory";
    }
    return "safe";
  }, [geo, nearest]);

  const zoneBadgeMeta =
    overallZone === "hazard"
      ? {
          label: "Zona Rawan Bencana (Waspada Tinggi)",
          cls: "border-red-500/35 bg-red-500/15 text-red-700 dark:text-red-300",
        }
      : overallZone === "advisory"
        ? {
            label: "Zona Perhatian / Penyangga",
            cls: "border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-amber-300",
          }
        : {
            label: "Relatif Aman — Di Luar KRB Utama",
            cls: "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
          };

  return (
    <div className="space-y-3">
      {/* 1. Ringkasan Posisi & Jarak Gunung Api Terdekat */}
      <div className="rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
        <div className="flex items-center justify-between gap-2">
          <Text variant="sectionLabel">Status Paparan Lokasi</Text>
          {userLocation && (
            <Text variant="mono" tone="muted" className="text-[10px]">
              {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
            </Text>
          )}
        </div>

        {isLocating ? (
          <div className="mt-2 flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" />
            <Text variant="body" tone="secondary">
              Mendeteksi lokasi Anda secara otomatis...
            </Text>
          </div>
        ) : userLocation ? (
          <div className="mt-2 space-y-2">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getZoneStatusIconPath(overallZone, iconFormat)}
                alt={zoneBadgeMeta.label}
                className="h-7 w-7 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${zoneBadgeMeta.cls}`}
                >
                  {zoneBadgeMeta.label}
                </span>
                {geo && (geo.kab_kota || geo.provinsi) && (
                  <Text as="p" variant="caption" tone="primary" className="mt-0.5 truncate font-medium">
                    {[geo.kab_kota, geo.provinsi].filter(Boolean).join(", ")}
                  </Text>
                )}
              </div>
            </div>

            {nearest && (
              <div className="rounded-lg border border-slate-900/10 bg-white/50 px-2.5 py-2 dark:border-white/10 dark:bg-black/20">
                <div className="flex items-center justify-between gap-2">
                  <Text variant="caption" tone="secondary">
                    Gunung terdekat:{" "}
                    <strong className="text-slate-950 dark:text-white">
                      G. {nearest.volcano.name}
                    </strong>
                  </Text>
                  <Text variant="mono" tone="primary" className="font-semibold">
                    {nearest.distanceKm.toFixed(1)} km
                  </Text>
                </div>
                <Text as="p" variant="caption" tone="muted" className="mt-0.5">
                  {nearest.statusMeta.label} • Radius VAR{" "}
                  {nearest.volcano.radiusKm} km (
                  {nearest.inDangerRadius
                    ? "di dalam radius rekomendasi"
                    : "di luar radius rekomendasi"}
                  )
                </Text>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-2 flex items-center justify-between gap-2">
            <Text variant="caption" tone="secondary">
              Lokasi belum terdeteksi. Izinkan GPS browser Anda.
            </Text>
            <button
              type="button"
              onClick={onRetryLocate}
              className="shrink-0 rounded-lg border border-slate-900/15 bg-slate-900/5 px-2.5 py-1 text-[11px] font-medium text-slate-800 transition hover:bg-slate-900/10 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20"
            >
              Coba Lagi
            </button>
          </div>
        )}
      </div>

      {/* 2. Profil Risiko 4 Dimensi Resmi PVMBG (Point-in-Polygon) */}
      {userLocation && (
        <div className="space-y-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] p-3 dark:border-white/10 dark:bg-white/[0.04]">
          <div className="flex items-center justify-between gap-2">
            <Text variant="sectionLabel">Profil Risiko 4 Dimensi PVMBG</Text>
            {lookup?.syncedAtWib && (
              <Text variant="mono" tone="muted" className="text-[10px]">
                {lookup.syncedAtWib}
              </Text>
            )}
          </div>

          {lookupLoading ? (
            <Text as="p" variant="caption" tone="muted">
              Mencocokkan koordinat dengan peta zonasi KRB PVMBG...
            </Text>
          ) : lookupError ? (
            <Text as="p" variant="caption" tone="warning">
              {lookupError}
            </Text>
          ) : geo ? (
            <div className="space-y-2">
              {/* 1. KRB Gunung Api */}
              <div className="rounded-lg border border-slate-900/10 bg-white/50 p-2.5 dark:border-white/10 dark:bg-black/20">
                <div className="flex items-center justify-between gap-2">
                  <Text variant="caption" tone="primary" className="font-semibold">
                    1. KRB Gunung Api
                  </Text>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      geo.volcano
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {geo.volcano
                      ? `KRB ${geo.volcano.indga} (${geo.volcano.namobj})`
                      : "Di Luar KRB"}
                  </span>
                </div>
                {geo.volcano?.remark && (
                  <Text as="p" variant="caption" tone="secondary" className="mt-1 leading-relaxed">
                    {geo.volcano.remark}
                  </Text>
                )}
              </div>

              {/* Peringatan Khusus volcano_advisory (Provisional — BUKAN KRB Resmi) */}
              {geo.volcano_advisory && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Text variant="caption" tone="warning" className="font-semibold">
                      Info Pemodelan / Provisional (Bukan KRB Resmi)
                    </Text>
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-800 dark:text-amber-200">
                      {geo.volcano_advisory.namobj}
                    </span>
                  </div>
                  <Text as="p" variant="caption" tone="secondary" className="mt-1 leading-relaxed">
                    {geo.volcano_advisory.remark}
                  </Text>
                </div>
              )}

              {/* 2. Zona Kerentanan Gerakan Tanah */}
              <div className="rounded-lg border border-slate-900/10 bg-white/50 p-2.5 dark:border-white/10 dark:bg-black/20">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {geo.ground_movement && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={getLandslideIconPath(
                          mapLandslideIconSeverity(geo.ground_movement.unsur),
                          iconFormat,
                        )}
                        alt="Gerakan Tanah"
                        className="h-4 w-4 shrink-0 object-contain"
                      />
                    )}
                    <Text variant="caption" tone="primary" className="font-semibold">
                      2. Gerakan Tanah (Longsor)
                    </Text>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      geo.ground_movement
                        ? "bg-purple-500/15 text-purple-700 dark:text-purple-300"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {geo.ground_movement?.unsur || "Tidak Terpetakan"}
                  </span>
                </div>
                {geo.ground_movement?.keterangan && (
                  <Text as="p" variant="caption" tone="secondary" className="mt-1 leading-relaxed">
                    {geo.ground_movement.keterangan}
                  </Text>
                )}
              </div>

              {/* 3. KRB Gempa Bumi */}
              <div className="rounded-lg border border-slate-900/10 bg-white/50 p-2.5 dark:border-white/10 dark:bg-black/20">
                <div className="flex items-center justify-between gap-2">
                  <Text variant="caption" tone="primary" className="font-semibold">
                    3. KRB Gempa Bumi
                  </Text>
                  <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                    {geo.earthquake ? "Terpetakan" : "Di Luar Zona"}
                  </span>
                </div>
                {geo.earthquake ? (
                  <>
                    <Text as="p" variant="caption" tone="primary" className="mt-1 font-medium">
                      {geo.earthquake.kelas}
                    </Text>
                    <Text as="p" variant="caption" tone="secondary" className="mt-0.5 leading-relaxed">
                      {geo.earthquake.namobj}
                    </Text>
                  </>
                ) : (
                  <Text as="p" variant="caption" tone="muted" className="mt-1">
                    Titik berada di luar poligon KRB Gempa Bumi yang terpetakan.
                  </Text>
                )}
              </div>

              {/* 4. KRB Tsunami */}
              <div className="rounded-lg border border-slate-900/10 bg-white/50 p-2.5 dark:border-white/10 dark:bg-black/20">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {geo.tsunami && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={getTsunamiIconPath("warning", iconFormat)}
                        alt="Tsunami"
                        className="h-4 w-4 shrink-0 object-contain"
                      />
                    )}
                    <Text variant="caption" tone="primary" className="font-semibold">
                      4. KRB Tsunami
                    </Text>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      geo.tsunami
                        ? "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {geo.tsunami?.unsur || "Di Luar Zona Pesisir"}
                  </span>
                </div>
                {geo.tsunami && (
                  <Text as="p" variant="caption" tone="secondary" className="mt-1">
                    {[
                      geo.tsunami.wilayah,
                      geo.tsunami.tahun ? `Peta ${geo.tsunami.tahun}` : null,
                    ]
                      .filter(Boolean)
                      .join(" • ") || "Area pesisir rawan tsunami PVMBG."}
                  </Text>
                )}
              </div>
            </div>
          ) : null}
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