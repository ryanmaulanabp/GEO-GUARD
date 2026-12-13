import {
  VOLCANO_STATUS_META,
  type SelectedVolcano,
} from "@/components/types";

export interface VolcanoRecord {
  code: string;
  name: string;
  status: number;
  lat: number;
  lng: number;
  radiusKm: number;
  province: string;
  elevation: number;
  hasVona?: boolean;
}

export const EMPTY_FEATURE_COLLECTION: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

const EARTH_RADIUS_KM = 6371.0088;

export function getStatusHex(status: number): string {
  return (VOLCANO_STATUS_META[status] ?? VOLCANO_STATUS_META[1]).hex;
}

export function getDefaultRadiusKm(status: number): number {
  if (status >= 4) return 8;
  if (status === 3) return 4;
  if (status === 2) return 2;
  return 1;
}

export function volcanoesToGeoJSON(
  list: VolcanoRecord[],
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: list.map((v) => ({
      type: "Feature",
      properties: {
        code: v.code,
        name: v.name,
        status: v.status,
        radiusKm: v.radiusKm,
        province: v.province,
        elevation: v.elevation,
        hasVona: Boolean(v.hasVona),
      },
      geometry: {
        type: "Point",
        coordinates: [v.lng, v.lat],
      },
    })),
  };
}

export function buildVarRadiusGeoJSON(
  list: VolcanoRecord[],
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: list.map((v) => ({
      type: "Feature",
      properties: {
        code: v.code,
        name: v.name,
        status: v.status,
        radiusKm: v.radiusKm,
      },
      geometry: {
        type: "Polygon",
        coordinates: [createGeodesicCircleRing(v.lng, v.lat, v.radiusKm, 40)],
      },
    })),
  };
}

/** Melengkapi koordinat & radiusKm murni dari katalog live MAGMA */
export function resolveVolcano(
  volcano: SelectedVolcano | null,
  catalog: VolcanoRecord[] = [],
): VolcanoRecord | null {
  if (!volcano) return null;

  const matched = catalog.find(
    (item) =>
      (volcano.code &&
        item.code.toUpperCase() === volcano.code.toUpperCase()) ||
      item.name.toLowerCase() === volcano.name.toLowerCase(),
  );

  const lat = volcano.lat ?? matched?.lat;
  const lng = volcano.lng ?? matched?.lng;
  if (lat === undefined || lng === undefined) return null;

  return {
    code:
      volcano.code ?? matched?.code ?? volcano.name.slice(0, 3).toUpperCase(),
    name: volcano.name,
    status: volcano.status,
    lat,
    lng,
    radiusKm:
      volcano.radiusKm ??
      matched?.radiusKm ??
      getDefaultRadiusKm(volcano.status),
    province: volcano.province ?? matched?.province ?? "Indonesia",
    elevation: volcano.elevation ?? matched?.elevation ?? 0,
    hasVona: matched?.hasVona,
  };
}

/** Menghitung titik koordinat tujuan [lng, lat] pada jarak km dan arah bearing (derajat) */
export function destinationPoint(
  lng: number,
  lat: number,
  distanceKm: number,
  bearingDeg: number,
): [number, number] {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const angularDist = distanceKm / EARTH_RADIUS_KM;
  const bearing = bearingDeg * rad;
  const lat1 = lat * rad;
  const lng1 = lng * rad;

  const sinLat2 =
    Math.sin(lat1) * Math.cos(angularDist) +
    Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearing);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));

  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDist) * Math.cos(lat1),
      Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2),
    );

  return [lng2 * deg, lat2 * deg];
}

/** Membuat ring poligon lingkaran geodesik akurat di permukaan bola bumi */
export function createGeodesicCircleRing(
  lng: number,
  lat: number,
  radiusKm: number,
  steps = 72,
): [number, number][] {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const bearing = (i / steps) * 360;
    coords.push(destinationPoint(lng, lat, radiusKm, bearing));
  }
  return coords;
}

/** Membangun 3 zona radius erupsi + garis pengukur dari puncak ke tepi timur */
export function buildEruptionRadiusGeoJSON(
  volcano: VolcanoRecord,
  scaleFactor = 1,
): {
  zones: GeoJSON.FeatureCollection;
  ruler: GeoJSON.FeatureCollection;
  edgeCoord: [number, number];
} {
  const s = Math.max(0.05, scaleFactor);
  const primaryKm = volcano.radiusKm * s;
  const outerKm = volcano.radiusKm * 1.45 * s;
  const coreKm = volcano.radiusKm * 0.45 * s;

  const edgeCoord = destinationPoint(volcano.lng, volcano.lat, primaryKm, 90);

  const zones: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { zone: "outer", status: volcano.status },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(volcano.lng, volcano.lat, outerKm, 72),
          ],
        },
      },
      {
        type: "Feature",
        properties: { zone: "primary", status: volcano.status },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(volcano.lng, volcano.lat, primaryKm, 72),
          ],
        },
      },
      {
        type: "Feature",
        properties: { zone: "core", status: volcano.status },
        geometry: {
          type: "Polygon",
          coordinates: [
            createGeodesicCircleRing(volcano.lng, volcano.lat, coreKm, 48),
          ],
        },
      },
    ],
  };

  const ruler: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { status: volcano.status },
        geometry: {
          type: "LineString",
          coordinates: [[volcano.lng, volcano.lat], edgeCoord],
        },
      },
    ],
  };

  return { zones, ruler, edgeCoord };
}

/** Menentukan level zoom ideal agar lingkaran radius terbingkai proporsional */
export function getZoomForRadiusKm(radiusKm: number, is3D: boolean): number {
  const base =
    radiusKm >= 12
      ? 9.4
      : radiusKm >= 6
        ? 10.2
        : radiusKm >= 3.5
          ? 11.0
          : radiusKm >= 2.5
            ? 11.4
            : 12.2;
  return is3D ? base : Math.round(base);
}