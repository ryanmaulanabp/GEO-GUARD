import {
  VOLCANO_STATUS_META,
  type SelectedHazard,
} from "@/components/types";
import type {
  LiveEarthquakeItem,
  LiveGroundMovementItem,
} from "@/lib/magma-types";
import {
  isWithinIndonesiaBounds,
  type SimulationHazardEvent,
} from "@/lib/simulation-data";
import {
  createGeodesicCircleRing,
  destinationPoint,
  getStatusHex,
  resolveVolcano,
  type VolcanoRecord,
} from "@/lib/volcano-geometry";

export interface RiskVisualStyle {
  hex: string;
  strokeHex: string;
  label: string;
  radiusKm: number;
}

/** 1. Warna & radius risiko Gunung Api (Level I–IV) */
export function getVolcanoRiskStyle(
  status: number,
  radiusKm: number,
): RiskVisualStyle {
  const meta = VOLCANO_STATUS_META[status] ?? VOLCANO_STATUS_META[1];
  return {
    hex: meta.hex,
    strokeHex: meta.hex,
    label: meta.shortLabel,
    radiusKm: Math.max(0.5, radiusKm),
  };
}

/** 2. Warna & estimasi radius guncangan Gempa Bumi berdasarkan Magnitudo */
export function getEarthquakeRiskStyle(
  magnitude: number,
  tsunamiPotential = false,
): RiskVisualStyle {
  if (tsunamiPotential) {
    return {
      hex: "#0284c7",
      strokeHex: "#38bdf8",
      label: `M ${magnitude.toFixed(1)} • Potensi Tsunami`,
      radiusKm: magnitude >= 7.5 ? 220 : magnitude >= 7 ? 175 : 120,
    };
  }
  if (magnitude >= 7) {
    return {
      hex: "#ef4444",
      strokeHex: "#fca5a5",
      label: `M ${magnitude.toFixed(1)} • Major`,
      radiusKm: 175,
    };
  }
  if (magnitude >= 6) {
    return {
      hex: "#f97316",
      strokeHex: "#fdba74",
      label: `M ${magnitude.toFixed(1)} • Strong`,
      radiusKm: 110,
    };
  }
  if (magnitude >= 5) {
    return {
      hex: "#facc15",
      strokeHex: "#fef08a",
      label: `M ${magnitude.toFixed(1)} • Moderate`,
      radiusKm: 55,
    };
  }
  return {
    hex: "#38bdf8",
    strokeHex: "#bae6fd",
    label: `M ${magnitude.toFixed(1)} • Minor`,
    radiusKm: 25,
  };
}

/** 3. Warna & estimasi radius Gerakan Tanah berdasarkan tingkat kerentanan / kejadian */
export function getLandslideRiskStyle(
  vulnerability?: string | null,
): RiskVisualStyle {
  const v = (vulnerability || "").toLowerCase();
  if (v.includes("rendah") || v === "low") {
    return {
      hex: "#10b981",
      strokeHex: "#6ee7b7",
      label: "Kerentanan Rendah",
      radiusKm: 3,
    };
  }
  if (v.includes("menengah") || v.includes("sedang") || v === "medium") {
    return {
      hex: "#facc15",
      strokeHex: "#fef08a",
      label: "Kerentanan Menengah",
      radiusKm: 5,
    };
  }
  if (v.includes("tinggi") || v === "high") {
    return {
      hex: "#f97316",
      strokeHex: "#fdba74",
      label: "Kerentanan Tinggi",
      radiusKm: 7,
    };
  }
  return {
    hex: "#ef4444",
    strokeHex: "#fca5a5",
    label: "Kejadian Aktif",
    radiusKm: 6,
  };
}

/** 4. Warna Tsunami persis mengikuti warna ikon (warning=biru, advisory=kuning/amber, none=teal) */
export function getTsunamiRiskStyle(
  level: "none" | "advisory" | "warning" = "warning",
): RiskVisualStyle {
  if (level === "none") {
    return {
      hex: "#14b8a6",
      strokeHex: "#5eead4",
      label: "Tsunami Aman",
      radiusKm: 20,
    };
  }
  if (level === "advisory") {
    return {
      hex: "#f59e0b",
      strokeHex: "#fde68a",
      label: "Waspada Tsunami",
      radiusKm: 35,
    };
  }
  return {
    hex: "#0284c7",
    strokeHex: "#38bdf8",
    label: "Peringatan Tsunami",
    radiusKm: 65,
  };
}

/** 5. Warna radius untuk setiap event simulasi — dijamin 100% cocok dengan warna ikonnya */
export function getSimulationHazardRiskColors(hazard: SimulationHazardEvent): {
  hex: string;
  strokeHex: string;
} {
  switch (hazard.category) {
    case "earthquake": {
      const s = getEarthquakeRiskStyle(hazard.magnitude ?? 5, false);
      return { hex: s.hex, strokeHex: s.strokeHex };
    }
    case "tsunami": {
      const s = getTsunamiRiskStyle(hazard.tsunamiLevel ?? "warning");
      return { hex: s.hex, strokeHex: s.strokeHex };
    }
    case "landslide": {
      const s = getLandslideRiskStyle(hazard.landslideLevel ?? "event");
      return { hex: s.hex, strokeHex: s.strokeHex };
    }
    case "vona": {
      const c = hazard.vonaColor ?? "orange";
      if (c === "red") return { hex: "#ef4444", strokeHex: "#fca5a5" };
      if (c === "yellow") return { hex: "#facc15", strokeHex: "#fef08a" };
      if (c === "green") return { hex: "#10b981", strokeHex: "#6ee7b7" };
      return { hex: "#f97316", strokeHex: "#fdba74" };
    }
  }
}

/** GeoJSON radius VAR seluruh gunung api yang memiliki ikon valid di wilayah Indonesia */
export function buildColoredVarRadiusGeoJSON(
  list: VolcanoRecord[],
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: list
      .filter((v) => isWithinIndonesiaBounds(v.lat, v.lng))
      .map((v) => {
        const hex = getStatusHex(v.status);
        return {
          type: "Feature",
          properties: {
            code: v.code,
            name: v.name,
            status: v.status,
            radiusKm: v.radiusKm,
            hex,
          },
          geometry: {
            type: "Polygon",
            coordinates: [createGeodesicCircleRing(v.lng, v.lat, v.radiusKm, 40)],
          },
        };
      }),
  };
}

/** GeoJSON radius dampak Gempa Bumi & Gerakan Tanah live — 100% mengikuti ikon yang tampil */
export function buildLiveHazardZonesGeoJSON(
  earthquakes: LiveEarthquakeItem[],
  groundMovements: LiveGroundMovementItem[],
  options: { includeEarthquakes?: boolean; includeLandslides?: boolean } = {},
): GeoJSON.FeatureCollection {
  const { includeEarthquakes = true, includeLandslides = true } = options;
  const features: GeoJSON.Feature[] = [];

  if (includeEarthquakes) {
    for (const eq of earthquakes) {
      if (!isWithinIndonesiaBounds(eq.lat, eq.lng)) continue;
      if (eq.tsunamiPotential) continue; // Ditangani oleh layer tsunami-affected-zones

      const style = getEarthquakeRiskStyle(eq.magnitude, false);
      features.push({
        type: "Feature",
        properties: {
          id: `eq-${eq.id}`,
          kind: "earthquake",
          hex: style.hex,
          strokeHex: style.strokeHex,
          radiusKm: style.radiusKm,
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(eq.lng, eq.lat, style.radiusKm, 48),
          ],
        },
      });
    }
  }

  if (includeLandslides) {
    for (const gm of groundMovements) {
      if (
        gm.lat === null ||
        gm.lng === null ||
        !isWithinIndonesiaBounds(gm.lat, gm.lng)
      ) {
        continue;
      }
      const style = getLandslideRiskStyle(gm.vulnerability);
      features.push({
        type: "Feature",
        properties: {
          id: `gm-${gm.id}`,
          kind: "ground-movement",
          hex: style.hex,
          strokeHex: style.strokeHex,
          radiusKm: style.radiusKm,
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(gm.lng, gm.lat, style.radiusKm, 36),
          ],
        },
      });
    }
  }

  return { type: "FeatureCollection", features };
}

/** GeoJSON radius untuk hazard simulasi non-tsunami (Gempa, Longsor, VONA) — warna sesuai ikon */
export function buildSimulationNonTsunamiZonesGeoJSON(
  list: SimulationHazardEvent[],
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: list
      .filter(
        (h) => h.category !== "tsunami" && isWithinIndonesiaBounds(h.lat, h.lng),
      )
      .map((h) => {
        const colors = getSimulationHazardRiskColors(h);
        return {
          type: "Feature",
          properties: {
            id: h.id,
            category: h.category,
            hex: colors.hex,
            strokeHex: colors.strokeHex,
            severityLevel: h.severityLevel,
          },
          geometry: {
            type: "Polygon",
            coordinates: [
              createGeodesicCircleRing(h.lng, h.lat, h.impactRadiusKm, 48),
            ],
          },
        };
      }),
  };
}

/**
 * Layer Area Terdampak Tsunami (multi-cincin):
 * - Mode Live: muncul otomatis jika ada gempa dari API dengan `tsunamiPotential === true`.
 * - Mode Simulasi: muncul di setiap ikon tsunami (`category === "tsunami"`) dengan warna sesuai level ikonnya.
 */
export function buildTsunamiAffectedAreaGeoJSON(
  earthquakes: LiveEarthquakeItem[],
  simulationHazards: SimulationHazardEvent[],
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];

  // 1. Kejadian live dari API MAGMA dengan status berpotensi_tsunami === true
  for (const eq of earthquakes) {
    if (!eq.tsunamiPotential || !isWithinIndonesiaBounds(eq.lat, eq.lng)) {
      continue;
    }

    const baseKm = eq.magnitude >= 7.5 ? 180 : eq.magnitude >= 7 ? 135 : 85;
    const style = getTsunamiRiskStyle("warning");

    features.push(
      {
        type: "Feature",
        properties: {
          id: `tsu-live-outer-${eq.id}`,
          name: `Zona Rambatan Tsunami (${eq.location})`,
          band: "outer",
          hex: "#06b6d4",
          strokeHex: "#7dd3fc",
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(eq.lng, eq.lat, baseKm * 1.45, 64),
          ],
        },
      },
      {
        type: "Feature",
        properties: {
          id: `tsu-live-active-${eq.id}`,
          name: `Area Terdampak Utama Tsunami (${eq.location})`,
          band: "active",
          hex: style.hex,
          strokeHex: style.strokeHex,
        },
        geometry: {
          type: "Polygon",
          coordinates: [createGeodesicCircleRing(eq.lng, eq.lat, baseKm, 64)],
        },
      },
      {
        type: "Feature",
        properties: {
          id: `tsu-live-core-${eq.id}`,
          name: `Zona Kritis Tsunami (${eq.location})`,
          band: "core",
          hex: "#0369a1",
          strokeHex: "#e0f2fe",
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(eq.lng, eq.lat, baseKm * 0.45, 48),
          ],
        },
      },
    );
  }

  // 2. Kejadian tsunami pada Mode Simulasi (Sampel Lengkap) — warna sesuai ikon (Warning=Biru, Advisory=Kuning)
  for (const h of simulationHazards) {
    if (h.category !== "tsunami" || !isWithinIndonesiaBounds(h.lat, h.lng)) {
      continue;
    }
    const style = getTsunamiRiskStyle(h.tsunamiLevel ?? "warning");

    features.push(
      {
        type: "Feature",
        properties: {
          id: `tsu-sim-outer-${h.id}`,
          name: `${h.title} (Zona Rambatan)`,
          band: "outer",
          hex: style.hex,
          strokeHex: style.strokeHex,
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(h.lng, h.lat, h.impactRadiusKm * 1.45, 56),
          ],
        },
      },
      {
        type: "Feature",
        properties: {
          id: `tsu-sim-active-${h.id}`,
          name: `${h.title} (Area Terdampak)`,
          band: "active",
          hex: style.hex,
          strokeHex: style.strokeHex,
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(h.lng, h.lat, h.impactRadiusKm, 56),
          ],
        },
      },
      {
        type: "Feature",
        properties: {
          id: `tsu-sim-core-${h.id}`,
          name: `${h.title} (Zona Inti)`,
          band: "core",
          hex: style.hex,
          strokeHex: "#ffffff",
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(h.lng, h.lat, h.impactRadiusKm * 0.45, 44),
          ],
        },
      },
    );
  }

  return { type: "FeatureCollection", features };
}

export interface SelectedHazardZonePayload {
  lat: number;
  lng: number;
  radiusKm: number;
  hex: string;
  strokeHex: string;
  pillText: string;
  zones: GeoJSON.FeatureCollection;
  ruler: GeoJSON.FeatureCollection;
  edgeCoord: [number, number];
}

/**
 * Membangun 3 zona konsentris + garis pengukur + callout pill untuk objek terpilih
 * (Gunung Api, Gempa Bumi/Tsunami, maupun Gerakan Tanah) dengan warna sesuai risikonya.
 */
export function buildSelectedHazardZonePayload(
  selectedHazard: SelectedHazard | null,
  volcanoes: VolcanoRecord[],
  scaleFactor = 1,
): SelectedHazardZonePayload | null {
  if (!selectedHazard) return null;

  let lat: number;
  let lng: number;
  let radiusKm: number;
  let hex: string;
  let strokeHex: string;
  let pillText: string;

  if (selectedHazard.kind === "volcano") {
    const resolved = resolveVolcano(selectedHazard.data, volcanoes);
    if (!resolved || !isWithinIndonesiaBounds(resolved.lat, resolved.lng)) {
      return null;
    }
    const style = getVolcanoRiskStyle(resolved.status, resolved.radiusKm);
    lat = resolved.lat;
    lng = resolved.lng;
    radiusKm = style.radiusKm;
    hex = style.hex;
    strokeHex = style.strokeHex;
    pillText = `Radius ${radiusKm} km • ${style.label}`;
  } else if (selectedHazard.kind === "earthquake") {
    const eq = selectedHazard.data;
    if (!isWithinIndonesiaBounds(eq.lat, eq.lng)) return null;
    const style = getEarthquakeRiskStyle(eq.magnitude, eq.tsunamiPotential);
    lat = eq.lat;
    lng = eq.lng;
    radiusKm = style.radiusKm;
    hex = style.hex;
    strokeHex = style.strokeHex;
    pillText = eq.tsunamiPotential
      ? `Area Tsunami ~${radiusKm} km • M ${eq.magnitude.toFixed(1)}`
      : `Estimasi Dampak ~${radiusKm} km • ${style.label}`;
  } else {
    const gm = selectedHazard.data;
    if (
      gm.lat === null ||
      gm.lng === null ||
      !isWithinIndonesiaBounds(gm.lat, gm.lng)
    ) {
      return null;
    }
    const style = getLandslideRiskStyle(gm.vulnerability);
    lat = gm.lat;
    lng = gm.lng;
    radiusKm = style.radiusKm;
    hex = style.hex;
    strokeHex = style.strokeHex;
    pillText = `Zona Longsor ${radiusKm} km • ${style.label}`;
  }

  const s = Math.max(0.05, scaleFactor);
  const primaryKm = radiusKm * s;
  const outerKm = radiusKm * 1.45 * s;
  const coreKm = radiusKm * 0.45 * s;
  const edgeCoord = destinationPoint(lng, lat, primaryKm, 90);

  const zones: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { zone: "outer", hex, strokeHex },
        geometry: {
          type: "Polygon",
          coordinates: [createGeodesicCircleRing(lng, lat, outerKm, 72)],
        },
      },
      {
        type: "Feature",
        properties: { zone: "primary", hex, strokeHex },
        geometry: {
          type: "Polygon",
          coordinates: [createGeodesicCircleRing(lng, lat, primaryKm, 72)],
        },
      },
      {
        type: "Feature",
        properties: { zone: "core", hex, strokeHex },
        geometry: {
          type: "Polygon",
          coordinates: [createGeodesicCircleRing(lng, lat, coreKm, 48)],
        },
      },
    ],
  };

  const ruler: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { hex },
        geometry: {
          type: "LineString",
          coordinates: [[lng, lat], edgeCoord],
        },
      },
    ],
  };

  return {
    lat,
    lng,
    radiusKm,
    hex,
    strokeHex,
    pillText,
    zones,
    ruler,
    edgeCoord,
  };
}