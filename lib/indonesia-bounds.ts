import indonesiaGeo from "@/lib/indonesia-geo.json";

export const INDONESIA_CENTER: [number, number] = [117.5, -2.2];
export const INDONESIA_DEFAULT_ZOOM_DESKTOP = 2.75;
export const INDONESIA_DEFAULT_ZOOM_MOBILE = 2.0;

/** Batas zoom maksimum di peta */
export const INDONESIA_MAX_ZOOM = 15;
/** Batas zoom di mana auto-rotate globe otomatis berhenti */
export const AUTO_ROTATE_MAX_ZOOM = 3.8;

/** Menghitung luas bertanda (positif = CCW, negatif = CW) untuk memastikan lubang valid */
function signedRingArea(ring: [number, number][]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/**
 * Outer ring seluruh dunia (CCW) yang disubdivisi tiap 15° agar triangulasi
 * pada proyeksi 3D Globe MapLibre mulus tanpa artefak di kutub/antimeridian.
 */
function buildSubdividedWorldRingCCW(): [number, number][] {
  const ring: [number, number][] = [];
  const step = 15;
  const minLng = -180;
  const maxLng = 180;
  const minLat = -85.05113;
  const maxLat = 85.05113;

  for (let lng = minLng; lng < maxLng; lng += step) {
    ring.push([lng, minLat]);
  }
  for (let lat = minLat; lat < maxLat; lat += step) {
    ring.push([maxLng, Number(lat.toFixed(6))]);
  }
  for (let lng = maxLng; lng > minLng; lng -= step) {
    ring.push([lng, maxLat]);
  }
  for (let lat = maxLat; lat > minLat; lat -= step) {
    ring.push([minLng, Number(lat.toFixed(6))]);
  }
  ring.push([minLng, minLat]);

  return ring;
}

const rawGeometry = indonesiaGeo.geometry as {
  type: "Polygon" | "MultiPolygon";
  coordinates: number[][][] | number[][][][];
};

const rawPolygons: [number, number][][][] =
  rawGeometry.type === "Polygon"
    ? [rawGeometry.coordinates as [number, number][][]]
    : (rawGeometry.coordinates as [number, number][][][]);

/** Ring terluar tiap pulau Indonesia dalam urutan CW (sebagai lubang pada poligon dunia) */
const INDONESIA_HOLE_RINGS_CW: [number, number][][] = rawPolygons.map((poly) => {
  const outer = poly[0];
  return signedRingArea(outer) > 0 ? [...outer].reverse() : outer;
});

const WORLD_RING_CCW = buildSubdividedWorldRingCCW();

/** GeoJSON seluruh pulau Indonesia (untuk garis sorot pantai / glow halus) */
export const INDONESIA_ISLANDS_GEOJSON: GeoJSON.Feature =
  indonesiaGeo as unknown as GeoJSON.Feature;

/** GeoJSON inverted mask: seluruh dunia diredupkan, kecuali daratan pulau-pulau Indonesia */
export const WORLD_OUTSIDE_INDONESIA_MASK_GEOJSON: GeoJSON.Feature<GeoJSON.Polygon> =
  {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [WORLD_RING_CCW, ...INDONESIA_HOLE_RINGS_CW],
    },
  };

/** Ring pulau-pulau Indonesia dalam format [lat, lng] untuk Leaflet 2D */
export const LEAFLET_INDONESIA_RINGS_LATLNGS: [number, number][][] =
  INDONESIA_HOLE_RINGS_CW.map((ring) =>
    ring.map(([lng, lat]) => [lat, lng] as [number, number]),
  );

/**
 * Inverted mask untuk Leaflet 2D:
 * Outer ring diperluas ke -360..540 agar area luar tidak pernah terpotong saat digeser jauh.
 */
export const LEAFLET_WORLD_MASK_LATLNGS: [number, number][][] = [
  [
    [-85, -360],
    [-85, 540],
    [85, 540],
    [85, -360],
  ],
  ...LEAFLET_INDONESIA_RINGS_LATLNGS,
];