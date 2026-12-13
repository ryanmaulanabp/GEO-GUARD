"use client";

import { memo, useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  AUTO_ROTATE_MAX_ZOOM,
  INDONESIA_CENTER,
  INDONESIA_DEFAULT_ZOOM_DESKTOP,
  INDONESIA_DEFAULT_ZOOM_MOBILE,
  INDONESIA_ISLANDS_GEOJSON,
  INDONESIA_MAX_ZOOM,
  WORLD_OUTSIDE_INDONESIA_MASK_GEOJSON,
} from "@/lib/indonesia-bounds";
import {
  EMPTY_FEATURE_COLLECTION,
  getZoomForRadiusKm,
  resolveVolcano,
  volcanoesToGeoJSON,
  type VolcanoRecord,
} from "@/lib/volcano-geometry";
import {
  buildColoredVarRadiusGeoJSON,
  buildLiveHazardZonesGeoJSON,
  buildSelectedHazardZonePayload,
  buildSimulationNonTsunamiZonesGeoJSON,
  buildTsunamiAffectedAreaGeoJSON,
} from "@/lib/hazard-geometry";
import {
  getEarthquakeIconPath,
  getLandslideIconPath,
  getTsunamiIconPath,
  getUserLocationIconPath,
  getVolcanoIconPath,
  getZoneStatusIconPath,
} from "@/lib/hazard-icons";
import {
  getSimulationHazardIconPath,
  isWithinIndonesiaBounds,
  type SimulationHazardEvent,
} from "@/lib/simulation-data";
import type {
  LiveEarthquakeItem,
  LiveGroundMovementItem,
} from "@/lib/magma-types";
import type { ThemeMode } from "@/components/layout/MapToolbar";
import {
  DEFAULT_HAZARD_LAYERS,
  VOLCANO_STATUS_META,
  type HazardLayerConfig,
  type SelectedHazard,
  type SelectedVolcano,
  type UserLocation,
  type WmsHazardLayerId,
} from "@/components/types";

export type ProjectionMode = "globe" | "mercator";
export type BasemapProvider = "eox-sentinel" | "osm";

export interface GlobeMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetIndonesia: () => void;
  locateMe: () => void;
  setProjection: (mode: ProjectionMode) => void;
}

interface GlobeMapProps {
  basemap?: BasemapProvider;
  theme?: ThemeMode;
  volcanoes?: VolcanoRecord[];
  earthquakes?: LiveEarthquakeItem[];
  groundMovements?: LiveGroundMovementItem[];
  selectedHazard?: SelectedHazard | null;
  hazardLayers?: HazardLayerConfig;
  isPickLocationMode?: boolean;
  simulatedLocation?: UserLocation | null;
  simulatedZone?: "safe" | "advisory" | "hazard";
  simulationHazards?: SimulationHazardEvent[];
  onPickLocation?: (coords: UserLocation) => void;
  onSelectVolcano?: (volcano: SelectedVolcano) => void;
  onSelectEarthquake?: (earthquake: LiveEarthquakeItem) => void;
  onSelectGroundMovement?: (groundMovement: LiveGroundMovementItem) => void;
  onUserLocationChange?: (coords: UserLocation) => void;
  onLocateStatusChange?: (locating: boolean) => void;
  onInteractionChange?: (active: boolean) => void;
  onReady?: (handle: GlobeMapHandle) => void;
}

const WMS_LAYER_IDS: WmsHazardLayerId[] = [
  "krb-volcano",
  "landslide",
  "quake-tsunami",
];

let workerConfigured = false;
function ensureMapLibreWorker() {
  if (workerConfigured || typeof window === "undefined") return;
  if (typeof maplibregl.setWorkerUrl === "function") {
    maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  }
  workerConfigured = true;
}

const BASEMAP_TILES: Record<
  BasemapProvider,
  { tiles: string[]; maxzoom: number }
> = {
  "eox-sentinel": {
    tiles: [
      "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg",
    ],
    maxzoom: 13,
  },
  osm: {
    tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
    maxzoom: 16,
  },
};

const STATUS_COLOR_EXPR: maplibregl.ExpressionSpecification = [
  "match",
  ["get", "status"],
  4,
  "#ef4444",
  3,
  "#f97316",
  2,
  "#facc15",
  "#10b981",
];

const PIN_SIZE_DEFAULT = 30;
const PIN_SIZE_SELECTED = 36;

function getVolcanoPinSize(_status: number, isSelected: boolean): number {
  return isSelected ? PIN_SIZE_SELECTED : PIN_SIZE_DEFAULT;
}

function buildWmsTileUrl(layerName: string): string {
  return `/api/magma/wms?service=WMS&request=GetMap&layers=${encodeURIComponent(layerName)}&styles=&format=image/png&transparent=true&version=1.1.1&tiled=true&width=256&height=256&srs=EPSG:3857&bbox={bbox-epsg-3857}`;
}

function buildGlobeStyle(
  basemap: BasemapProvider,
): maplibregl.StyleSpecification {
  const selected = BASEMAP_TILES[basemap];
  const sources: maplibregl.StyleSpecification["sources"] = {
    basemap: {
      type: "raster",
      tiles: selected.tiles,
      tileSize: 256,
      maxzoom: selected.maxzoom,
    },
  };

  const layers: maplibregl.StyleSpecification["layers"] = [
    {
      id: "basemap-layer",
      type: "raster",
      source: "basemap",
      paint: { "raster-fade-duration": 0 },
    },
  ];

  if (basemap === "eox-sentinel") {
    sources.roads = {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 15,
    };
    sources.labels = {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 12,
    };

    layers.push(
      {
        id: "roads-layer",
        type: "raster",
        source: "roads",
        minzoom: 8,
        paint: { "raster-opacity": 0.75, "raster-fade-duration": 0 },
      },
      {
        id: "labels-layer",
        type: "raster",
        source: "labels",
        minzoom: 2.5,
        paint: { "raster-opacity": 0.9, "raster-fade-duration": 0 },
      },
    );
  }

  return { version: 8, sources, layers };
}

function getMaskOpacityExpression(
  isDark: boolean,
): maplibregl.ExpressionSpecification {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    1.5,
    isDark ? 0.46 : 0.22,
    4.2,
    isDark ? 0.66 : 0.35,
    7.0,
    isDark ? 0.72 : 0.42,
  ];
}

function applyGlobeTheme(map: maplibregl.Map, theme: ThemeMode) {
  const isDark = theme === "dark";

  const mapWithSky = map as unknown as {
    setSky?: (sky: Record<string, unknown>) => void;
  };
  mapWithSky.setSky?.({
    "sky-color": isDark ? "rgba(4, 10, 24, 0)" : "rgba(224, 242, 254, 0)",
    "horizon-color": isDark ? "#60a5fa" : "#38bdf8",
    "sky-horizon-blend": isDark ? 0.35 : 0.42,
    "atmosphere-blend": [
      "interpolate",
      ["linear"],
      ["zoom"],
      0,
      isDark ? 0.88 : 0.72,
      4.5,
      isDark ? 0.68 : 0.5,
      6.5,
      0.0,
    ],
  });

  if (map.getLayer("basemap-layer")) {
    map.setPaintProperty("basemap-layer", "raster-brightness-min", isDark ? 0 : 0.08);
    map.setPaintProperty("basemap-layer", "raster-saturation", isDark ? 0.06 : 0.16);
    map.setPaintProperty("basemap-layer", "raster-contrast", isDark ? 0.02 : 0.04);
  }

  if (map.getLayer("spotlight-mask-fill")) {
    map.setPaintProperty("spotlight-mask-fill", "fill-color", isDark ? "#020617" : "#0f294a");
    map.setPaintProperty("spotlight-mask-fill", "fill-opacity", getMaskOpacityExpression(isDark));
  }

  if (map.getLayer("indonesia-coast-glow")) {
    map.setPaintProperty("indonesia-coast-glow", "line-color", isDark ? "#38bdf8" : "#7dd3fc");
    map.setPaintProperty("indonesia-coast-glow", "line-opacity", isDark ? 0.5 : 0.42);
  }

  if (map.getLayer("indonesia-coast-line")) {
    map.setPaintProperty("indonesia-coast-line", "line-color", isDark ? "#bae6fd" : "#e0f2fe");
    map.setPaintProperty("indonesia-coast-line", "line-opacity", isDark ? 0.58 : 0.65);
  }

  if (map.getLayer("eruption-zone-primary-fill")) {
    map.setPaintProperty("eruption-zone-primary-fill", "fill-opacity", isDark ? 0.28 : 0.22);
  }
  if (map.getLayer("eruption-zone-primary-glow")) {
    map.setPaintProperty("eruption-zone-primary-glow", "line-opacity", isDark ? 0.72 : 0.48);
  }
  if (map.getLayer("eruption-zone-core-fill")) {
    map.setPaintProperty("eruption-zone-core-fill", "fill-opacity", isDark ? 0.36 : 0.28);
  }
}

function createRadiusCalloutElement(hex: string, pillText: string): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.className = "gg-radius-pill";
  wrapper.style.marginLeft = "10px";

  const dot = document.createElement("span");
  dot.className = "gg-radius-pill-dot";
  dot.style.backgroundColor = hex;

  const text = document.createElement("span");
  text.textContent = pillText;

  wrapper.appendChild(dot);
  wrapper.appendChild(text);
  return wrapper;
}

const LOCATE_ISLAND_ZOOM = 6.2;
const LOCATE_PULLBACK_ZOOM = 3.5;

const LIGHTING_FULL_ZOOM = 3.2;
const LIGHTING_FADE_END_ZOOM = 5.2;

const LIGHT_TINT_FAR = 0.22;
const LIGHT_TINT_NEAR = 0.72;
const LIGHT_TINT_START_ZOOM = 2.9;
const LIGHT_TINT_END_ZOOM = 4.2;

const DARK_GALAXY_BACKDROP = [
  "radial-gradient(ellipse 48% 60% at 10% 34%, rgba(37, 99, 235, 0.60) 0%, rgba(29, 78, 216, 0.26) 45%, transparent 74%)",
  "radial-gradient(ellipse 42% 38% at 24% 88%, rgba(249, 115, 22, 0.46) 0%, rgba(234, 88, 12, 0.18) 45%, transparent 72%)",
  "radial-gradient(ellipse 44% 46% at 86% 16%, rgba(34, 211, 238, 0.36) 0%, rgba(59, 130, 246, 0.18) 46%, transparent 74%)",
  "radial-gradient(ellipse 44% 48% at 88% 82%, rgba(99, 102, 241, 0.42) 0%, rgba(244, 114, 182, 0.15) 42%, transparent 72%)",
  "radial-gradient(circle at 50% 48%, #09132b 0%, #040814 58%, #02040a 100%)",
].join(", ");

const LIGHT_GALAXY_BACKDROP = [
  "radial-gradient(ellipse 46% 52% at 14% 18%, rgba(254, 215, 170, 0.68) 0%, rgba(253, 186, 116, 0.26) 42%, transparent 72%)",
  "radial-gradient(ellipse 48% 54% at 12% 84%, rgba(96, 165, 250, 0.56) 0%, rgba(129, 140, 248, 0.26) 48%, transparent 74%)",
  "radial-gradient(ellipse 46% 48% at 88% 18%, rgba(103, 232, 249, 0.52) 0%, rgba(147, 197, 253, 0.24) 48%, transparent 74%)",
  "radial-gradient(ellipse 44% 46% at 86% 86%, rgba(196, 181, 253, 0.52) 0%, rgba(251, 146, 60, 0.20) 46%, transparent 74%)",
  "radial-gradient(circle at 50% 46%, #f8fbff 0%, #e0f2fe 54%, #bfdbfe 100%)",
].join(", ");

const STARFIELD_IMAGE = [
  "radial-gradient(1.2px 1.2px at 18% 24%, rgba(255,255,255,0.65) 50%, transparent 100%)",
  "radial-gradient(1px 1px at 74% 14%, rgba(186,230,253,0.55) 50%, transparent 100%)",
  "radial-gradient(1.4px 1.4px at 86% 68%, rgba(254,215,170,0.55) 50%, transparent 100%)",
  "radial-gradient(1px 1px at 34% 78%, rgba(255,255,255,0.45) 50%, transparent 100%)",
  "radial-gradient(1.1px 1.1px at 56% 42%, rgba(224,242,254,0.4) 50%, transparent 100%)",
].join(", ");

const DARK_SUNLIGHT_GRADIENT = [
  "radial-gradient(circle at 26% 22%, rgba(255, 249, 230, 0.22) 0%, rgba(186, 230, 253, 0.12) 18%, transparent 44%)",
  "radial-gradient(ellipse 34% 42% at 65% 76%, rgba(2, 6, 23, 0.90) 0%, rgba(2, 6, 23, 0.72) 40%, rgba(2, 6, 23, 0.28) 68%, transparent 90%)",
  "radial-gradient(circle at 24% 20%, transparent 38%, rgba(2, 6, 23, 0.22) 52%, rgba(2, 6, 23, 0.60) 70%, rgba(2, 6, 23, 0.80) 100%)",
].join(", ");

const LIGHT_SUNLIGHT_GRADIENT = [
  "radial-gradient(circle at 22% 18%, rgba(255, 252, 240, 0.36) 0%, rgba(255, 255, 255, 0.12) 22%, transparent 46%)",
  "radial-gradient(circle at 28% 26%, transparent 42%, rgba(15, 36, 74, 0.08) 60%, rgba(15, 23, 42, 0.18) 80%, rgba(15, 23, 42, 0.24) 100%)",
].join(", ");

function getInitialZoom() {
  if (typeof window === "undefined") return INDONESIA_DEFAULT_ZOOM_DESKTOP;
  return window.innerWidth < 768
    ? INDONESIA_DEFAULT_ZOOM_MOBILE
    : INDONESIA_DEFAULT_ZOOM_DESKTOP;
}

function normalizeLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

function getLightingOpacity(zoom: number): number {
  if (zoom <= LIGHTING_FULL_ZOOM) return 1;
  if (zoom >= LIGHTING_FADE_END_ZOOM) return 0;
  return (LIGHTING_FADE_END_ZOOM - zoom) / (LIGHTING_FADE_END_ZOOM - LIGHTING_FULL_ZOOM);
}

function getLightGlassTint(zoom: number): number {
  if (zoom <= LIGHT_TINT_START_ZOOM) return LIGHT_TINT_FAR;
  if (zoom >= LIGHT_TINT_END_ZOOM) return LIGHT_TINT_NEAR;
  const t = (zoom - LIGHT_TINT_START_ZOOM) / (LIGHT_TINT_END_ZOOM - LIGHT_TINT_START_ZOOM);
  return LIGHT_TINT_FAR + (LIGHT_TINT_NEAR - LIGHT_TINT_FAR) * t;
}

function getTargetRotationSpeed(center: maplibregl.LngLat, zoom: number): number {
  const lng = normalizeLng(center.lng);
  const inIndonesiaFocus = lng >= 94 && lng <= 142 && center.lat >= -12 && center.lat <= 7;

  if (inIndonesiaFocus && zoom >= AUTO_ROTATE_MAX_ZOOM) return 0;
  if (zoom < 2.2) return 4.5;
  if (zoom < 3.1) return 1.9;
  if (zoom < 3.8) return 0.55;
  if (zoom < 6.5) return Math.max(0.08, 0.55 / Math.pow(2, zoom - 3.8));
  return 0;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface GlobeVolcanoMarkerEntry {
  marker: maplibregl.Marker;
  wrap: HTMLDivElement;
  img: HTMLImageElement;
  data: VolcanoRecord;
}

function GlobeMap({
  basemap = "eox-sentinel",
  theme = "dark",
  volcanoes = [],
  earthquakes = [],
  groundMovements = [],
  selectedHazard = null,
  hazardLayers = DEFAULT_HAZARD_LAYERS,
  isPickLocationMode = false,
  simulatedLocation = null,
  simulatedZone = "safe",
  simulationHazards = [],
  onPickLocation,
  onSelectVolcano,
  onSelectEarthquake,
  onSelectGroundMovement,
  onUserLocationChange,
  onLocateStatusChange,
  onInteractionChange,
  onReady,
}: GlobeMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lightingOverlayRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleReadyRef = useRef(false);
  const volcanoMarkersRef = useRef(new Map<string, GlobeVolcanoMarkerEntry>());
  const earthquakeMarkersRef = useRef<maplibregl.Marker[]>([]);
  const groundMovementMarkersRef = useRef<maplibregl.Marker[]>([]);
  const simHazardMarkersRef = useRef<maplibregl.Marker[]>([]);
  const simLocationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const userLocationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const userCoordsRef = useRef<UserLocation | null>(null);
  const calloutMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hoverPopupRef = useRef<maplibregl.Popup | null>(null);
  const radiusAnimRafRef = useRef<number>(0);
  const appliedWmsLayersRef = useRef(new Map<WmsHazardLayerId, string>());

  const onSelectVolcanoRef = useRef(onSelectVolcano);
  const onSelectEarthquakeRef = useRef(onSelectEarthquake);
  const onSelectGroundMovementRef = useRef(onSelectGroundMovement);
  const onPickLocationRef = useRef(onPickLocation);
  const onUserLocationChangeRef = useRef(onUserLocationChange);
  const onLocateStatusChangeRef = useRef(onLocateStatusChange);
  const onInteractionChangeRef = useRef(onInteractionChange);
  const themeRef = useRef<ThemeMode>(theme);
  const volcanoesRef = useRef<VolcanoRecord[]>(volcanoes);
  const earthquakesRef = useRef<LiveEarthquakeItem[]>(earthquakes);
  const groundMovementsRef = useRef<LiveGroundMovementItem[]>(groundMovements);
  const hazardLayersRef = useRef<HazardLayerConfig>(hazardLayers);
  const isPickLocationModeRef = useRef<boolean>(isPickLocationMode);
  const simulationHazardsRef = useRef<SimulationHazardEvent[]>(simulationHazards);
  const simulatedLocationRef = useRef<UserLocation | null>(simulatedLocation);
  const simulatedZoneRef = useRef<"safe" | "advisory" | "hazard">(simulatedZone);
  const lastSimCoordKeyRef = useRef<string | null>(null);

  const selectedHazardRef = useRef<SelectedHazard | null>(selectedHazard);
  const lastFocusedHazardKeyRef = useRef<string | null>(null);

  const isPointerDownRef = useRef(false);
  const isLocatingFlightRef = useRef(false);
  const isAutoRotatingJumpRef = useRef(false);
  const flightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentSpeedRef = useRef(0);

  const [statusToast, setStatusToast] = useState<string | null>(null);

  useEffect(() => {
    onSelectVolcanoRef.current = onSelectVolcano;
  }, [onSelectVolcano]);

  useEffect(() => {
    onSelectEarthquakeRef.current = onSelectEarthquake;
  }, [onSelectEarthquake]);

  useEffect(() => {
    onSelectGroundMovementRef.current = onSelectGroundMovement;
  }, [onSelectGroundMovement]);

  useEffect(() => {
    onPickLocationRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    onUserLocationChangeRef.current = onUserLocationChange;
  }, [onUserLocationChange]);

  useEffect(() => {
    onLocateStatusChangeRef.current = onLocateStatusChange;
  }, [onLocateStatusChange]);

  useEffect(() => {
    onInteractionChangeRef.current = onInteractionChange;
  }, [onInteractionChange]);

  useEffect(() => {
    isPickLocationModeRef.current = isPickLocationMode;
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = isPickLocationMode ? "crosshair" : "";
  }, [isPickLocationMode]);

  useEffect(() => {
    themeRef.current = theme;
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    applyGlobeTheme(map, theme);
  }, [theme]);

  const syncTsunamiAndLiveZones3D = (map: maplibregl.Map) => {
    if (!styleReadyRef.current) return;
    const cfg = hazardLayersRef.current;
    const alpha = Math.max(0.15, Math.min(1, cfg.opacity / 100));

    const includeEarthquakes = Boolean(
      cfg.enabled["var-radius"] || cfg.enabled["quake-tsunami"],
    );
    const includeLandslides = Boolean(
      cfg.enabled["var-radius"] || cfg.enabled.landslide,
    );

    // 1. Radius Gempa & Longsor Live (otomatis kosong saat Mode Simulasi)
    (
      map.getSource("live-hazard-zones") as maplibregl.GeoJSONSource | undefined
    )?.setData(
      buildLiveHazardZonesGeoJSON(
        earthquakesRef.current,
        groundMovementsRef.current,
        { includeEarthquakes, includeLandslides },
      ),
    );

    const liveZonesVis =
      includeEarthquakes || includeLandslides ? "visible" : "none";

    if (map.getLayer("live-hazard-fill")) {
      map.setLayoutProperty("live-hazard-fill", "visibility", liveZonesVis);
      map.setPaintProperty("live-hazard-fill", "fill-opacity", 0.2 * alpha);
    }
    if (map.getLayer("live-hazard-line")) {
      map.setLayoutProperty("live-hazard-line", "visibility", liveZonesVis);
      map.setPaintProperty("live-hazard-line", "line-opacity", 0.9 * alpha);
    }

    // 2. Area Terdampak Tsunami (Live berpotensi tsunami ATAU Simulasi Tsunami)
    (
      map.getSource("tsunami-affected-zones") as
        | maplibregl.GeoJSONSource
        | undefined
    )?.setData(
      buildTsunamiAffectedAreaGeoJSON(
        earthquakesRef.current,
        simulationHazardsRef.current,
      ),
    );

    if (map.getLayer("tsunami-affected-fill")) {
      map.setPaintProperty("tsunami-affected-fill", "fill-opacity", [
        "match",
        ["get", "band"],
        "core",
        0.34 * alpha,
        "active",
        0.24 * alpha,
        0.13 * alpha,
      ]);
    }
    if (map.getLayer("tsunami-affected-glow")) {
      map.setPaintProperty("tsunami-affected-glow", "line-opacity", 0.55 * alpha);
    }
    if (map.getLayer("tsunami-affected-line")) {
      map.setPaintProperty("tsunami-affected-line", "line-opacity", 0.95 * alpha);
    }

    // 3. Radius Simulasi Non-Tsunami (otomatis kosong saat Mode Live)
    (
      map.getSource("sim-hazard-zones") as maplibregl.GeoJSONSource | undefined
    )?.setData(
      buildSimulationNonTsunamiZonesGeoJSON(simulationHazardsRef.current),
    );

    if (map.getLayer("sim-hazard-fill")) {
      map.setPaintProperty("sim-hazard-fill", "fill-opacity", 0.2 * alpha);
    }
    if (map.getLayer("sim-hazard-line")) {
      map.setPaintProperty("sim-hazard-line", "line-opacity", 0.92 * alpha);
    }
  };

  const applyHazardLayers3D = (map: maplibregl.Map, config: HazardLayerConfig) => {
    if (!styleReadyRef.current) return;
    const alpha = Math.max(0.15, Math.min(1, config.opacity / 100));
    const varVisible = config.enabled["var-radius"] ? "visible" : "none";

    for (const id of [
      "hazard-var-fill",
      "hazard-var-glow",
      "hazard-var-line",
      "hazard-var-macro-ring",
    ]) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, "visibility", varVisible);
      }
    }

    if (map.getLayer("hazard-var-fill")) {
      map.setPaintProperty("hazard-var-fill", "fill-opacity", 0.24 * alpha);
    }
    if (map.getLayer("hazard-var-glow")) {
      map.setPaintProperty("hazard-var-glow", "line-opacity", 0.55 * alpha);
    }
    if (map.getLayer("hazard-var-line")) {
      map.setPaintProperty("hazard-var-line", "line-opacity", 0.96 * alpha);
    }
    if (map.getLayer("hazard-var-macro-ring")) {
      map.setPaintProperty("hazard-var-macro-ring", "circle-stroke-opacity", 0.92 * alpha);
      map.setPaintProperty("hazard-var-macro-ring", "circle-opacity", 0.22 * alpha);
    }

    syncTsunamiAndLiveZones3D(map);

    // Sinkronisasi Layer GeoServer WMS PVMBG
    const beforeLayerId = map.getLayer("tsunami-affected-fill")
      ? "tsunami-affected-fill"
      : undefined;

    for (const wmsId of WMS_LAYER_IDS) {
      const sourceId = `wms-src-${wmsId}`;
      const layerId = `wms-layer-${wmsId}`;
      const layerName = (config.wmsLayers?.[wmsId] || "").trim();
      const shouldShow = Boolean(config.enabled[wmsId] && layerName);

      if (!shouldShow) {
        if (map.getLayer(layerId)) map.removeLayer(layerId);
        if (map.getSource(sourceId)) map.removeSource(sourceId);
        appliedWmsLayersRef.current.delete(wmsId);
        continue;
      }

      const prevName = appliedWmsLayersRef.current.get(wmsId);
      if (prevName !== layerName || !map.getLayer(layerId)) {
        if (map.getLayer(layerId)) map.removeLayer(layerId);
        if (map.getSource(sourceId)) map.removeSource(sourceId);

        map.addSource(sourceId, {
          type: "raster",
          tiles: [buildWmsTileUrl(layerName)],
          tileSize: 256,
        });
        map.addLayer(
          {
            id: layerId,
            type: "raster",
            source: sourceId,
            paint: {
              "raster-opacity": alpha,
              "raster-fade-duration": 0,
            },
          },
          beforeLayerId,
        );
        appliedWmsLayersRef.current.set(wmsId, layerName);
      } else {
        map.setPaintProperty(layerId, "raster-opacity", alpha);
      }
    }
  };

  useEffect(() => {
    hazardLayersRef.current = hazardLayers;
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    applyHazardLayers3D(map, hazardLayers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hazardLayers]);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const flyToPoint = (
    map: maplibregl.Map,
    lng: number,
    lat: number,
    zoom: number,
    pitch = 24,
  ) => {
    if (flightTimerRef.current) {
      clearTimeout(flightTimerRef.current);
      flightTimerRef.current = null;
    }
    isLocatingFlightRef.current = true;
    currentSpeedRef.current = 0;

    map.flyTo({
      center: [lng, lat],
      zoom,
      pitch,
      bearing: 0,
      curve: 1.45,
      duration: 1300,
      easing: easeInOutCubic,
      essential: true,
    });

    flightTimerRef.current = setTimeout(() => {
      isLocatingFlightRef.current = false;
      flightTimerRef.current = null;
    }, 1400);
  };

  const updateVolcanoMarkerSelection = (selectedCode: string | null) => {
    volcanoMarkersRef.current.forEach(({ wrap, img, data }, code) => {
      const isSelected = code === selectedCode;
      const size = getVolcanoPinSize(data.status, isSelected);
      wrap.style.width = `${size}px`;
      wrap.style.height = `${size}px`;
      wrap.style.zIndex = String(isSelected ? 40 : data.status * 5);
      img.classList.toggle("is-selected", isSelected);
    });
  };

  const syncGlobeVolcanoMarkers = (map: maplibregl.Map, list: VolcanoRecord[]) => {
    volcanoMarkersRef.current.forEach(({ marker }) => marker.remove());
    volcanoMarkersRef.current.clear();

    const activeCode =
      selectedHazardRef.current?.kind === "volcano"
        ? (resolveVolcano(selectedHazardRef.current.data, list)?.code ?? null)
        : null;

    list.forEach((v) => {
      if (!isWithinIndonesiaBounds(v.lat, v.lng)) return;

      const isSelected = v.code === activeCode;
      const size = getVolcanoPinSize(v.status, isSelected);
      const meta = VOLCANO_STATUS_META[v.status] ?? VOLCANO_STATUS_META[1];

      const wrap = document.createElement("div");
      wrap.className = "gg-asset-pin-wrap";
      wrap.style.width = `${size}px`;
      wrap.style.height = `${size}px`;
      wrap.style.zIndex = String(isSelected ? 40 : v.status * 5);

      const img = document.createElement("img");
      img.src = getVolcanoIconPath(v.status, "gif", Boolean(v.hasVona));
      img.alt = `G. ${v.name}`;
      img.draggable = false;
      img.decoding = "async";
      img.className = isSelected ? "gg-asset-pin is-selected" : "gg-asset-pin";

      wrap.appendChild(img);

      wrap.addEventListener("mouseenter", () => {
        if (isPickLocationModeRef.current) return;
        hoverPopupRef.current
          ?.setLngLat([v.lng, v.lat])
          .setHTML(
            `<div style="display:flex;align-items:center;gap:6px;font-size:11px;line-height:1.3;">
              <span style="width:7px;height:7px;border-radius:9999px;background:${meta.hex};flex-shrink:0;"></span>
              <div>
                <div style="font-weight:600;">G. ${v.name}</div>
                <div style="opacity:0.75;font-size:10px;">${meta.shortLabel} • Radius ${v.radiusKm} km</div>
              </div>
            </div>`,
          )
          .addTo(map);
      });

      wrap.addEventListener("mouseleave", () => {
        hoverPopupRef.current?.remove();
      });

      wrap.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hoverPopupRef.current?.remove();
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: v.lat, lng: v.lng });
          return;
        }
        onSelectVolcanoRef.current?.({
          code: v.code,
          name: v.name,
          status: v.status,
          radiusKm: v.radiusKm,
          province: v.province,
          elevation: v.elevation,
          lat: v.lat,
          lng: v.lng,
        });
      });

      const marker = new maplibregl.Marker({ element: wrap, anchor: "center" })
        .setLngLat([v.lng, v.lat])
        .addTo(map);

      volcanoMarkersRef.current.set(v.code, { marker, wrap, img, data: v });
    });
  };

  const syncGlobeEarthquakeMarkers = (
    map: maplibregl.Map,
    list: LiveEarthquakeItem[],
  ) => {
    earthquakeMarkersRef.current.forEach((m) => m.remove());
    earthquakeMarkersRef.current = [];

    list.forEach((eq) => {
      if (!isWithinIndonesiaBounds(eq.lat, eq.lng)) return;

      const wrap = document.createElement("div");
      wrap.className = "gg-asset-pin-wrap";
      wrap.style.width = `${PIN_SIZE_DEFAULT}px`;
      wrap.style.height = `${PIN_SIZE_DEFAULT}px`;
      wrap.style.zIndex = eq.tsunamiPotential ? "32" : "24";

      const img = document.createElement("img");
      img.src = eq.tsunamiPotential
        ? getTsunamiIconPath("warning", "gif")
        : getEarthquakeIconPath(eq.magnitude, "gif");
      img.alt = `Gempa M ${eq.magnitude.toFixed(1)}`;
      img.draggable = false;
      img.decoding = "async";
      img.className = "gg-asset-pin";
      wrap.appendChild(img);

      wrap.addEventListener("mouseenter", () => {
        if (isPickLocationModeRef.current) return;
        hoverPopupRef.current
          ?.setLngLat([eq.lng, eq.lat])
          .setHTML(
            `<div style="max-width:220px;font-size:11px;line-height:1.35;">
              <div style="font-weight:600;">Gempa M ${eq.magnitude.toFixed(1)} • Kedalaman ${eq.depthKm} km</div>
              <div style="opacity:0.78;font-size:10px;margin-top:2px;">${eq.location}</div>
              <div style="opacity:0.7;font-size:10px;margin-top:2px;">${eq.localDatetime} ${eq.timeZone}${eq.tsunamiPotential ? " • POTENSI TSUNAMI" : ""}</div>
            </div>`,
          )
          .addTo(map);
      });

      wrap.addEventListener("mouseleave", () => {
        hoverPopupRef.current?.remove();
      });

      wrap.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hoverPopupRef.current?.remove();
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: eq.lat, lng: eq.lng });
          return;
        }
        onSelectEarthquakeRef.current?.(eq);
      });

      const marker = new maplibregl.Marker({ element: wrap, anchor: "center" })
        .setLngLat([eq.lng, eq.lat])
        .addTo(map);

      earthquakeMarkersRef.current.push(marker);
    });
  };

  const syncGlobeGroundMovementMarkers = (
    map: maplibregl.Map,
    list: LiveGroundMovementItem[],
  ) => {
    groundMovementMarkersRef.current.forEach((m) => m.remove());
    groundMovementMarkersRef.current = [];

    list.forEach((gm) => {
      if (
        gm.lat === null ||
        gm.lng === null ||
        !isWithinIndonesiaBounds(gm.lat, gm.lng)
      ) {
        return;
      }

      const wrap = document.createElement("div");
      wrap.className = "gg-asset-pin-wrap";
      wrap.style.width = `${PIN_SIZE_DEFAULT}px`;
      wrap.style.height = `${PIN_SIZE_DEFAULT}px`;
      wrap.style.zIndex = "20";

      const img = document.createElement("img");
      img.src = getLandslideIconPath("event", "gif");
      img.alt = gm.title;
      img.draggable = false;
      img.decoding = "async";
      img.className = "gg-asset-pin";
      wrap.appendChild(img);

      wrap.addEventListener("mouseenter", () => {
        if (isPickLocationModeRef.current) return;
        hoverPopupRef.current
          ?.setLngLat([gm.lng!, gm.lat!])
          .setHTML(
            `<div style="max-width:220px;font-size:11px;line-height:1.35;">
              <div style="font-weight:600;">Gerakan Tanah PVMBG</div>
              <div style="opacity:0.82;font-size:10px;margin-top:2px;">${gm.title}</div>
              <div style="opacity:0.7;font-size:10px;margin-top:2px;">${gm.localDatetime} ${gm.timeZone}</div>
            </div>`,
          )
          .addTo(map);
      });

      wrap.addEventListener("mouseleave", () => {
        hoverPopupRef.current?.remove();
      });

      wrap.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hoverPopupRef.current?.remove();
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: gm.lat!, lng: gm.lng! });
          return;
        }
        onSelectGroundMovementRef.current?.(gm);
      });

      const marker = new maplibregl.Marker({ element: wrap, anchor: "center" })
        .setLngLat([gm.lng, gm.lat])
        .addTo(map);

      groundMovementMarkersRef.current.push(marker);
    });
  };

  const syncGlobeSimulationHazards = (
    map: maplibregl.Map,
    list: SimulationHazardEvent[],
  ) => {
    simHazardMarkersRef.current.forEach((m) => m.remove());
    simHazardMarkersRef.current = [];

    if (styleReadyRef.current) {
      syncTsunamiAndLiveZones3D(map);
    }

    list.forEach((h) => {
      if (!isWithinIndonesiaBounds(h.lat, h.lng)) return;

      const wrap = document.createElement("div");
      wrap.className = "gg-asset-pin-wrap";
      wrap.style.width = `${PIN_SIZE_DEFAULT}px`;
      wrap.style.height = `${PIN_SIZE_DEFAULT}px`;
      wrap.style.zIndex = h.category === "tsunami" ? "28" : "22";

      const img = document.createElement("img");
      img.src = getSimulationHazardIconPath(h, "gif");
      img.alt = h.title;
      img.draggable = false;
      img.decoding = "async";
      img.className = "gg-asset-pin";
      wrap.appendChild(img);

      wrap.addEventListener("mouseenter", () => {
        if (isPickLocationModeRef.current) return;
        hoverPopupRef.current
          ?.setLngLat([h.lng, h.lat])
          .setHTML(
            `<div style="max-width:210px;font-size:11px;line-height:1.35;">
              <div style="display:flex;align-items:center;gap:6px;font-weight:600;">
                <span style="width:7px;height:7px;border-radius:9999px;background:${h.hex};flex-shrink:0;"></span>
                <span>${h.title}</span>
              </div>
              <div style="opacity:0.78;font-size:10px;margin-top:2px;">${h.severityLabel} • Radius ${h.impactRadiusKm} km</div>
              <div style="opacity:0.7;font-size:10px;margin-top:2px;">${h.locationLabel}</div>
            </div>`,
          )
          .addTo(map);
      });

      wrap.addEventListener("mouseleave", () => {
        hoverPopupRef.current?.remove();
      });

      wrap.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hoverPopupRef.current?.remove();
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: h.lat, lng: h.lng });
        }
      });

      const marker = new maplibregl.Marker({ element: wrap, anchor: "center" })
        .setLngLat([h.lng, h.lat])
        .addTo(map);

      simHazardMarkersRef.current.push(marker);
    });
  };

  const syncGlobeSimulatedLocation = (
    map: maplibregl.Map,
    coords: UserLocation | null,
    zone: "safe" | "advisory" | "hazard",
  ) => {
    simLocationMarkerRef.current?.remove();
    simLocationMarkerRef.current = null;

    if (!coords) return;

    const wrap = document.createElement("div");
    wrap.className = "gg-asset-pin-wrap is-passive";
    wrap.style.width = `${PIN_SIZE_SELECTED}px`;
    wrap.style.height = `${PIN_SIZE_SELECTED}px`;
    wrap.style.zIndex = "45";

    const img = document.createElement("img");
    img.src = getZoneStatusIconPath(zone, "gif");
    img.alt = "Titik Lokasi Simulasi";
    img.draggable = false;
    img.decoding = "async";
    img.className = "gg-asset-pin is-selected";
    wrap.appendChild(img);

    simLocationMarkerRef.current = new maplibregl.Marker({
      element: wrap,
      anchor: "center",
    })
      .setLngLat([coords.lng, coords.lat])
      .addTo(map);
  };

  const upsertUserLocationMarker = (map: maplibregl.Map, coords: UserLocation) => {
    userCoordsRef.current = coords;
    if (userLocationMarkerRef.current) {
      userLocationMarkerRef.current.setLngLat([coords.lng, coords.lat]);
      return;
    }

    const wrap = document.createElement("div");
    wrap.className = "gg-asset-pin-wrap is-passive";
    wrap.style.width = `${PIN_SIZE_DEFAULT}px`;
    wrap.style.height = `${PIN_SIZE_DEFAULT}px`;
    wrap.style.zIndex = "35";

    const img = document.createElement("img");
    img.src = getUserLocationIconPath("gif");
    img.alt = "Lokasi Anda";
    img.draggable = false;
    img.decoding = "async";
    img.className = "gg-asset-pin";
    wrap.appendChild(img);

    userLocationMarkerRef.current = new maplibregl.Marker({
      element: wrap,
      anchor: "center",
    })
      .setLngLat([coords.lng, coords.lat])
      .addTo(map);
  };

  useEffect(() => {
    volcanoesRef.current = volcanoes;
    const map = mapRef.current;
    if (!map) return;

    const validVolcanoes = volcanoes.filter((v) =>
      isWithinIndonesiaBounds(v.lat, v.lng),
    );
    syncGlobeVolcanoMarkers(map, validVolcanoes);
    if (!styleReadyRef.current) return;

    (map.getSource("volcanoes") as maplibregl.GeoJSONSource | undefined)?.setData(
      volcanoesToGeoJSON(validVolcanoes),
    );
    (
      map.getSource("hazard-var-src") as maplibregl.GeoJSONSource | undefined
    )?.setData(buildColoredVarRadiusGeoJSON(validVolcanoes));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volcanoes]);

  useEffect(() => {
    earthquakesRef.current = earthquakes;
    const map = mapRef.current;
    if (!map) return;
    syncGlobeEarthquakeMarkers(map, earthquakes);
    syncTsunamiAndLiveZones3D(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earthquakes]);

  useEffect(() => {
    groundMovementsRef.current = groundMovements;
    const map = mapRef.current;
    if (!map) return;
    syncGlobeGroundMovementMarkers(map, groundMovements);
    syncTsunamiAndLiveZones3D(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groundMovements]);

  useEffect(() => {
    simulationHazardsRef.current = simulationHazards;
    const map = mapRef.current;
    if (!map) return;
    syncGlobeSimulationHazards(map, simulationHazards);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulationHazards]);

  useEffect(() => {
    simulatedLocationRef.current = simulatedLocation;
    simulatedZoneRef.current = simulatedZone;
    const map = mapRef.current;
    if (!map) return;

    syncGlobeSimulatedLocation(map, simulatedLocation, simulatedZone);

    const nextKey = simulatedLocation
      ? `${simulatedLocation.lat.toFixed(4)},${simulatedLocation.lng.toFixed(4)}`
      : null;
    const isNewCoords = nextKey !== null && nextKey !== lastSimCoordKeyRef.current;
    lastSimCoordKeyRef.current = nextKey;

    if (simulatedLocation && isNewCoords) {
      flyToPoint(
        map,
        simulatedLocation.lng,
        simulatedLocation.lat,
        Math.max(map.getZoom(), 7.8),
        20,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulatedLocation, simulatedZone]);

  /** Render animasi 3 zona konsentris + ruler + callout untuk Gunung Api / Gempa / Tsunami / Longsor */
  const renderSelectedHazardRadius = (
    map: maplibregl.Map,
    hazard: SelectedHazard | null,
    animateExpand: boolean,
  ) => {
    if (radiusAnimRafRef.current) {
      cancelAnimationFrame(radiusAnimRafRef.current);
      radiusAnimRafRef.current = 0;
    }

    const zonesSource = map.getSource("eruption-zones") as
      | maplibregl.GeoJSONSource
      | undefined;
    const rulerSource = map.getSource("eruption-ruler") as
      | maplibregl.GeoJSONSource
      | undefined;

    const selectedVolCode =
      hazard?.kind === "volcano"
        ? (resolveVolcano(hazard.data, volcanoesRef.current)?.code ?? null)
        : null;
    updateVolcanoMarkerSelection(selectedVolCode);

    calloutMarkerRef.current?.remove();
    calloutMarkerRef.current = null;

    const fullPayload = buildSelectedHazardZonePayload(
      hazard,
      volcanoesRef.current,
      1,
    );

    if (!fullPayload || !zonesSource || !rulerSource) {
      zonesSource?.setData(EMPTY_FEATURE_COLLECTION);
      rulerSource?.setData(EMPTY_FEATURE_COLLECTION);
      return;
    }

    const mountCallout = (edgeCoord: [number, number]) => {
      calloutMarkerRef.current?.remove();
      calloutMarkerRef.current = new maplibregl.Marker({
        element: createRadiusCalloutElement(
          fullPayload.hex,
          fullPayload.pillText,
        ),
        anchor: "left",
      })
        .setLngLat(edgeCoord)
        .addTo(map);
    };

    if (!animateExpand) {
      zonesSource.setData(fullPayload.zones);
      rulerSource.setData(fullPayload.ruler);
      mountCallout(fullPayload.edgeCoord);
      return;
    }

    const startTime = performance.now();
    const durationMs = 450;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const scale = 0.14 + 0.86 * eased;
      const frame = buildSelectedHazardZonePayload(
        hazard,
        volcanoesRef.current,
        scale,
      );
      if (frame) {
        zonesSource.setData(frame.zones);
        rulerSource.setData(frame.ruler);
      }

      if (t < 1) {
        radiusAnimRafRef.current = requestAnimationFrame(step);
      } else {
        radiusAnimRafRef.current = 0;
        mountCallout(fullPayload.edgeCoord);
      }
    };

    radiusAnimRafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    selectedHazardRef.current = selectedHazard;
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;

    const payload = buildSelectedHazardZonePayload(
      selectedHazard,
      volcanoesRef.current,
      1,
    );

    const hazardKey =
      selectedHazard?.kind === "volcano"
        ? `vol:${selectedHazard.data.code || selectedHazard.data.name}`
        : selectedHazard?.kind === "earthquake"
          ? `eq:${selectedHazard.data.id}`
          : selectedHazard?.kind === "ground-movement"
            ? `gm:${selectedHazard.data.id}`
            : null;

    const isNewSelection =
      hazardKey !== null && hazardKey !== lastFocusedHazardKeyRef.current;
    lastFocusedHazardKeyRef.current = hazardKey;

    renderSelectedHazardRadius(
      map,
      selectedHazard,
      isNewSelection && Boolean(payload),
    );

    if (!isNewSelection || !payload) return;

    const targetZoom =
      selectedHazard?.kind === "volcano"
        ? getZoomForRadiusKm(payload.radiusKm, true)
        : selectedHazard?.kind === "earthquake"
          ? payload.radiusKm >= 120
            ? 6.5
            : 7.5
          : 10.2;

    flyToPoint(map, payload.lng, payload.lat, targetZoom, 26);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHazard, volcanoes]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    ensureMapLibreWorker();

    const map = new maplibregl.Map({
      container,
      style: buildGlobeStyle(basemap),
      center: INDONESIA_CENTER,
      zoom: getInitialZoom(),
      bearing: 0,
      pitch: 0,
      minZoom: 1.2,
      maxZoom: INDONESIA_MAX_ZOOM,
      attributionControl: false,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.25),
      fadeDuration: 0,
      maxTileCacheSize: 40,
      cancelPendingTileRequestsWhileZooming: true,
      canvasContextAttributes: {
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      },
    });

    mapRef.current = map;

    hoverPopupRef.current = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 18,
      className: "gg-map-popup",
    });

    let lastTintStr = "";
    const syncZoomVisuals = () => {
      const zoom = map.getZoom();
      const overlay = lightingOverlayRef.current;
      if (overlay) {
        const opacity = getLightingOpacity(zoom);
        overlay.style.opacity = opacity.toFixed(3);
        overlay.style.visibility = opacity <= 0.01 ? "hidden" : "visible";
      }
      if (themeRef.current === "light") {
        const tintStr = getLightGlassTint(zoom).toFixed(2);
        if (tintStr !== lastTintStr) {
          lastTintStr = tintStr;
          document.documentElement.style.setProperty("--lg-light-tint", tintStr);
        }
      }
    };

    syncZoomVisuals();
    map.on("zoom", syncZoomVisuals);

    map.on("click", (e) => {
      if (!isPickLocationModeRef.current) return;
      const { lat, lng } = e.lngLat;
      if (!isWithinIndonesiaBounds(lat, lng)) {
        showToast("Titik di luar batas simulasi wilayah Indonesia.");
        return;
      }
      onPickLocationRef.current?.({ lat, lng });
    });

    const setupGlobeOverlays = () => {
      map.setProjection({ type: "globe" });
      appliedWmsLayersRef.current.clear();

      const validVolcanoes = volcanoesRef.current.filter((v) =>
        isWithinIndonesiaBounds(v.lat, v.lng),
      );

      if (!map.getSource("spotlight-mask")) {
        map.addSource("spotlight-mask", {
          type: "geojson",
          data: WORLD_OUTSIDE_INDONESIA_MASK_GEOJSON,
        });
      }
      if (!map.getLayer("spotlight-mask-fill")) {
        map.addLayer({
          id: "spotlight-mask-fill",
          type: "fill",
          source: "spotlight-mask",
          paint: {
            "fill-color": "#020617",
            "fill-antialias": false,
            "fill-opacity": 0.46,
          },
        });
      }

      if (!map.getSource("indonesia-islands")) {
        map.addSource("indonesia-islands", {
          type: "geojson",
          data: INDONESIA_ISLANDS_GEOJSON,
        });
      }
      if (!map.getLayer("indonesia-coast-glow")) {
        map.addLayer({
          id: "indonesia-coast-glow",
          type: "line",
          source: "indonesia-islands",
          paint: {
            "line-color": "#38bdf8",
            "line-width": ["interpolate", ["linear"], ["zoom"], 2, 2.2, 7, 3.5],
            "line-blur": 3.5,
            "line-opacity": 0.5,
          },
        });
      }
      if (!map.getLayer("indonesia-coast-line")) {
        map.addLayer({
          id: "indonesia-coast-line",
          type: "line",
          source: "indonesia-islands",
          paint: {
            "line-color": "#bae6fd",
            "line-width": 0.9,
            "line-opacity": 0.58,
          },
        });
      }

      // Layer Area Terdampak Tsunami (multi-cincin — 100% sesuai ikon/API)
      if (!map.getSource("tsunami-affected-zones")) {
        map.addSource("tsunami-affected-zones", {
          type: "geojson",
          data: EMPTY_FEATURE_COLLECTION,
        });
      }
      if (!map.getLayer("tsunami-affected-fill")) {
        map.addLayer({
          id: "tsunami-affected-fill",
          type: "fill",
          source: "tsunami-affected-zones",
          paint: {
            "fill-color": ["get", "hex"],
            "fill-opacity": [
              "match",
              ["get", "band"],
              "core",
              0.34,
              "active",
              0.24,
              0.13,
            ],
          },
        });
      }
      if (!map.getLayer("tsunami-affected-glow")) {
        map.addLayer({
          id: "tsunami-affected-glow",
          type: "line",
          source: "tsunami-affected-zones",
          paint: {
            "line-color": ["get", "hex"],
            "line-width": 6,
            "line-blur": 4,
            "line-opacity": 0.5,
          },
        });
      }
      if (!map.getLayer("tsunami-affected-line")) {
        map.addLayer({
          id: "tsunami-affected-line",
          type: "line",
          source: "tsunami-affected-zones",
          paint: {
            "line-color": ["get", "strokeHex"],
            "line-width": 2.0,
            "line-dasharray": [4, 2.5],
            "line-opacity": 0.92,
          },
        });
      }

      // Layer Radius Dampak Gempa & Gerakan Tanah Live (warna sesuai risiko ikon)
      if (!map.getSource("live-hazard-zones")) {
        map.addSource("live-hazard-zones", {
          type: "geojson",
          data: EMPTY_FEATURE_COLLECTION,
        });
      }
      if (!map.getLayer("live-hazard-fill")) {
        map.addLayer({
          id: "live-hazard-fill",
          type: "fill",
          source: "live-hazard-zones",
          layout: { visibility: "none" },
          paint: { "fill-color": ["get", "hex"], "fill-opacity": 0.2 },
        });
      }
      if (!map.getLayer("live-hazard-line")) {
        map.addLayer({
          id: "live-hazard-line",
          type: "line",
          source: "live-hazard-zones",
          layout: { visibility: "none" },
          paint: {
            "line-color": ["get", "strokeHex"],
            "line-width": 1.8,
            "line-dasharray": [4, 2.5],
            "line-opacity": 0.9,
          },
        });
      }

      // Layer Simulasi Non-Tsunami (Gempa, Longsor, VONA — warna sesuai ikon)
      if (!map.getSource("sim-hazard-zones")) {
        map.addSource("sim-hazard-zones", {
          type: "geojson",
          data: buildSimulationNonTsunamiZonesGeoJSON(
            simulationHazardsRef.current,
          ),
        });
      }
      if (!map.getLayer("sim-hazard-fill")) {
        map.addLayer({
          id: "sim-hazard-fill",
          type: "fill",
          source: "sim-hazard-zones",
          paint: { "fill-color": ["get", "hex"], "fill-opacity": 0.2 },
        });
      }
      if (!map.getLayer("sim-hazard-line")) {
        map.addLayer({
          id: "sim-hazard-line",
          type: "line",
          source: "sim-hazard-zones",
          paint: {
            "line-color": ["get", "strokeHex"],
            "line-width": 1.8,
            "line-dasharray": [4, 2.5],
            "line-opacity": 0.92,
          },
        });
      }

      // Layer Estimasi Radius Rekomendasi VAR (warna sesuai level risiko tiap gunung)
      if (!map.getSource("hazard-var-src")) {
        map.addSource("hazard-var-src", {
          type: "geojson",
          data: buildColoredVarRadiusGeoJSON(validVolcanoes),
        });
      }
      if (!map.getLayer("hazard-var-fill")) {
        map.addLayer({
          id: "hazard-var-fill",
          type: "fill",
          source: "hazard-var-src",
          layout: { visibility: "none" },
          paint: { "fill-color": ["get", "hex"], "fill-opacity": 0.24 },
        });
      }
      if (!map.getLayer("hazard-var-glow")) {
        map.addLayer({
          id: "hazard-var-glow",
          type: "line",
          source: "hazard-var-src",
          layout: { visibility: "none" },
          paint: {
            "line-color": ["get", "hex"],
            "line-width": 6,
            "line-blur": 4,
            "line-opacity": 0.55,
          },
        });
      }
      if (!map.getLayer("hazard-var-line")) {
        map.addLayer({
          id: "hazard-var-line",
          type: "line",
          source: "hazard-var-src",
          layout: { visibility: "none" },
          paint: {
            "line-color": ["get", "hex"],
            "line-width": 2.2,
            "line-dasharray": [4, 2.5],
            "line-opacity": 0.96,
          },
        });
      }

      // Layer 3 Cincin Konsentris Objek Terpilih (Gunung / Gempa / Tsunami / Longsor)
      if (!map.getSource("eruption-zones")) {
        map.addSource("eruption-zones", {
          type: "geojson",
          data: EMPTY_FEATURE_COLLECTION,
        });
      }
      if (!map.getSource("eruption-ruler")) {
        map.addSource("eruption-ruler", {
          type: "geojson",
          data: EMPTY_FEATURE_COLLECTION,
        });
      }
      if (!map.getLayer("eruption-zone-outer-fill")) {
        map.addLayer({
          id: "eruption-zone-outer-fill",
          type: "fill",
          source: "eruption-zones",
          filter: ["==", ["get", "zone"], "outer"],
          paint: { "fill-color": ["get", "hex"], "fill-opacity": 0.12 },
        });
      }
      if (!map.getLayer("eruption-zone-outer-line")) {
        map.addLayer({
          id: "eruption-zone-outer-line",
          type: "line",
          source: "eruption-zones",
          filter: ["==", ["get", "zone"], "outer"],
          paint: {
            "line-color": ["get", "hex"],
            "line-width": 1.3,
            "line-dasharray": [2, 3],
            "line-opacity": 0.58,
          },
        });
      }
      if (!map.getLayer("eruption-zone-primary-fill")) {
        map.addLayer({
          id: "eruption-zone-primary-fill",
          type: "fill",
          source: "eruption-zones",
          filter: ["==", ["get", "zone"], "primary"],
          paint: { "fill-color": ["get", "hex"], "fill-opacity": 0.28 },
        });
      }
      if (!map.getLayer("eruption-zone-primary-glow")) {
        map.addLayer({
          id: "eruption-zone-primary-glow",
          type: "line",
          source: "eruption-zones",
          filter: ["==", ["get", "zone"], "primary"],
          paint: {
            "line-color": ["get", "strokeHex"],
            "line-width": 7,
            "line-blur": 6,
            "line-opacity": 0.72,
          },
        });
      }
      if (!map.getLayer("eruption-zone-primary-line")) {
        map.addLayer({
          id: "eruption-zone-primary-line",
          type: "line",
          source: "eruption-zones",
          filter: ["==", ["get", "zone"], "primary"],
          paint: {
            "line-color": ["get", "strokeHex"],
            "line-width": 2.4,
            "line-dasharray": [4, 2.5],
            "line-opacity": 0.98,
          },
        });
      }
      if (!map.getLayer("eruption-zone-core-fill")) {
        map.addLayer({
          id: "eruption-zone-core-fill",
          type: "fill",
          source: "eruption-zones",
          filter: ["==", ["get", "zone"], "core"],
          paint: { "fill-color": ["get", "hex"], "fill-opacity": 0.36 },
        });
      }
      if (!map.getLayer("eruption-zone-core-line")) {
        map.addLayer({
          id: "eruption-zone-core-line",
          type: "line",
          source: "eruption-zones",
          filter: ["==", ["get", "zone"], "core"],
          paint: {
            "line-color": "#ffffff",
            "line-width": 1.1,
            "line-opacity": 0.5,
          },
        });
      }
      if (!map.getLayer("eruption-ruler-line")) {
        map.addLayer({
          id: "eruption-ruler-line",
          type: "line",
          source: "eruption-ruler",
          paint: {
            "line-color": "#ffffff",
            "line-width": 1.5,
            "line-dasharray": [2.5, 2.5],
            "line-opacity": 0.88,
          },
        });
      }

      if (!map.getSource("volcanoes")) {
        map.addSource("volcanoes", {
          type: "geojson",
          data: volcanoesToGeoJSON(validVolcanoes),
        });
      }
      if (!map.getLayer("hazard-var-macro-ring")) {
        map.addLayer({
          id: "hazard-var-macro-ring",
          type: "circle",
          source: "volcanoes",
          maxzoom: 10,
          layout: { visibility: "none" },
          paint: {
            "circle-radius": [
              "interpolate",
              ["linear"],
              ["get", "radiusKm"],
              1,
              22,
              3,
              28,
              7,
              36,
              13,
              44,
            ],
            "circle-color": STATUS_COLOR_EXPR,
            "circle-opacity": 0.22,
            "circle-stroke-width": 2.2,
            "circle-stroke-color": STATUS_COLOR_EXPR,
            "circle-stroke-opacity": 0.92,
          },
        });
      }

      styleReadyRef.current = true;

      applyGlobeTheme(map, themeRef.current);
      applyHazardLayers3D(map, hazardLayersRef.current);
      syncGlobeVolcanoMarkers(map, validVolcanoes);
      syncGlobeEarthquakeMarkers(map, earthquakesRef.current);
      syncGlobeGroundMovementMarkers(map, groundMovementsRef.current);
      syncGlobeSimulationHazards(map, simulationHazardsRef.current);
      syncGlobeSimulatedLocation(
        map,
        simulatedLocationRef.current,
        simulatedZoneRef.current,
      );

      if (userCoordsRef.current) {
        upsertUserLocationMarker(map, userCoordsRef.current);
      }

      if (selectedHazardRef.current) {
        const payload = buildSelectedHazardZonePayload(
          selectedHazardRef.current,
          volcanoesRef.current,
          1,
        );
        if (payload) {
          renderSelectedHazardRadius(map, selectedHazardRef.current, false);
          map.jumpTo({
            center: [payload.lng, payload.lat],
            zoom: getZoomForRadiusKm(payload.radiusKm, true),
            pitch: 26,
            bearing: 0,
          });
          syncZoomVisuals();
        }
      }

      if (isPickLocationModeRef.current) {
        map.getCanvas().style.cursor = "crosshair";
      }
    };

    map.on("style.load", setupGlobeOverlays);

    const cancelLocateFlight = () => {
      if (flightTimerRef.current) {
        clearTimeout(flightTimerRef.current);
        flightTimerRef.current = null;
      }
      isLocatingFlightRef.current = false;
    };

    let interactionActive = false;
    let interactIdleTimer: ReturnType<typeof setTimeout> | null = null;

    const setInteracting = (active: boolean) => {
      if (interactIdleTimer) {
        clearTimeout(interactIdleTimer);
        interactIdleTimer = null;
      }
      if (interactionActive === active) return;
      interactionActive = active;
      if (active) {
        document.documentElement.dataset.mapMoving = "true";
      } else {
        delete document.documentElement.dataset.mapMoving;
      }
      onInteractionChangeRef.current?.(active);
    };

    const scheduleIdle = () => {
      if (interactIdleTimer) {
        clearTimeout(interactIdleTimer);
      }
      interactIdleTimer = setTimeout(() => {
        interactIdleTimer = null;
        if (!isPointerDownRef.current && !map.isMoving()) {
          setInteracting(false);
        }
      }, 120);
    };

    const handlePointerDown = () => {
      cancelLocateFlight();
      isPointerDownRef.current = true;
      currentSpeedRef.current = 0;
      setInteracting(true);
    };

    const handlePointerUp = () => {
      isPointerDownRef.current = false;
      scheduleIdle();
    };

    const handleMoveStart = () => {
      if (isAutoRotatingJumpRef.current) return;
      setInteracting(true);
    };

    const handleMoveEnd = () => {
      if (isAutoRotatingJumpRef.current) return;
      scheduleIdle();
    };

    map.on("mousedown", handlePointerDown);
    map.on("touchstart", handlePointerDown);
    map.on("dragstart", handlePointerDown);
    map.on("movestart", handleMoveStart);
    map.on("moveend", handleMoveEnd);
    map.on("mouseup", handlePointerUp);
    map.on("touchend", handlePointerUp);
    map.on("dragend", handlePointerUp);
    map.on("wheel", cancelLocateFlight);

    window.addEventListener("mouseup", handlePointerUp);
    window.addEventListener("touchend", handlePointerUp);
    window.addEventListener("blur", handlePointerUp);

    let rafId = 0;
    let lastTick = performance.now();
    const mountTime = performance.now();

    const animateGlobe = (now: number) => {
      rafId = requestAnimationFrame(animateGlobe);
      const elapsed = now - lastTick;
      if (elapsed < 16) return;
      lastTick = now;
      if (document.hidden) return;

      const blocked =
        now - mountTime <= 800 ||
        isPointerDownRef.current ||
        isLocatingFlightRef.current ||
        isPickLocationModeRef.current ||
        map.isMoving();

      if (blocked) {
        currentSpeedRef.current = 0;
        return;
      }

      const center = map.getCenter();
      const targetSpeed = getTargetRotationSpeed(center, map.getZoom());
      const dt = Math.min(elapsed / 1000, 0.1);
      currentSpeedRef.current +=
        (targetSpeed - currentSpeedRef.current) * Math.min(1, dt * 3.0);

      if (currentSpeedRef.current < 0.01) {
        currentSpeedRef.current = 0;
        return;
      }

      isAutoRotatingJumpRef.current = true;
      try {
        map.jumpTo({
          center: [
            normalizeLng(center.lng + currentSpeedRef.current * dt),
            center.lat,
          ],
        });
      } finally {
        isAutoRotatingJumpRef.current = false;
      }
    };

    rafId = requestAnimationFrame(animateGlobe);

    const locateMe = () => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        showToast("Browser tidak mendukung fitur lokasi (Geolocation).");
        return;
      }

      cancelLocateFlight();
      onLocateStatusChangeRef.current?.(true);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          onLocateStatusChangeRef.current?.(false);
          const { longitude, latitude } = pos.coords;
          const coords: UserLocation = { lat: latitude, lng: longitude };

          onUserLocationChangeRef.current?.(coords);
          upsertUserLocationMarker(map, coords);

          cancelLocateFlight();
          isLocatingFlightRef.current = true;
          isPointerDownRef.current = false;
          currentSpeedRef.current = 0;

          const flyToIsland = () => {
            map.flyTo({
              center: [longitude, latitude],
              zoom: LOCATE_ISLAND_ZOOM,
              pitch: 0,
              bearing: 0,
              curve: 1.7,
              duration: 2100,
              easing: easeInOutCubic,
              essential: true,
            });
            flightTimerRef.current = setTimeout(() => {
              isLocatingFlightRef.current = false;
              flightTimerRef.current = null;
            }, 2200);
          };

          if (map.getZoom() > 4.2) {
            map.easeTo({
              zoom: LOCATE_PULLBACK_ZOOM,
              pitch: 0,
              bearing: 0,
              duration: 750,
              easing: easeInOutCubic,
              essential: true,
            });
            flightTimerRef.current = setTimeout(flyToIsland, 720);
          } else {
            flyToIsland();
          }
        },
        (err) => {
          onLocateStatusChangeRef.current?.(false);
          showToast(
            err.code === err.PERMISSION_DENIED
              ? "Izin akses lokasi ditolak oleh browser."
              : "Gagal mendapatkan lokasi GPS. Pastikan lokasi aktif.",
          );
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      );
    };

    const resetIndonesia = () => {
      cancelLocateFlight();
      map.flyTo({
        center: INDONESIA_CENTER,
        zoom: getInitialZoom(),
        pitch: 0,
        bearing: 0,
        duration: 1000,
      });
    };

    onReady?.({
      zoomIn: () => {
        cancelLocateFlight();
        map.zoomIn({ duration: 250 });
      },
      zoomOut: () => {
        cancelLocateFlight();
        map.zoomOut({ duration: 250 });
      },
      resetIndonesia,
      locateMe,
      setProjection: () => {},
    });

    return () => {
      styleReadyRef.current = false;
      if (interactIdleTimer) clearTimeout(interactIdleTimer);
      delete document.documentElement.dataset.mapMoving;
      onInteractionChangeRef.current?.(false);
      if (rafId) cancelAnimationFrame(rafId);
      if (radiusAnimRafRef.current) cancelAnimationFrame(radiusAnimRafRef.current);
      cancelLocateFlight();
      volcanoMarkersRef.current.forEach(({ marker }) => marker.remove());
      volcanoMarkersRef.current.clear();
      earthquakeMarkersRef.current.forEach((m) => m.remove());
      earthquakeMarkersRef.current = [];
      groundMovementMarkersRef.current.forEach((m) => m.remove());
      groundMovementMarkersRef.current = [];
      simHazardMarkersRef.current.forEach((m) => m.remove());
      simHazardMarkersRef.current = [];
      simLocationMarkerRef.current?.remove();
      simLocationMarkerRef.current = null;
      userLocationMarkerRef.current?.remove();
      userLocationMarkerRef.current = null;
      calloutMarkerRef.current?.remove();
      hoverPopupRef.current?.remove();
      window.removeEventListener("mouseup", handlePointerUp);
      window.removeEventListener("touchend", handlePointerUp);
      window.removeEventListener("blur", handlePointerUp);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap]);

  return (
    <div
      className="fixed inset-0 z-0 transition-colors duration-500"
      style={{
        backgroundImage:
          theme === "dark" ? DARK_GALAXY_BACKDROP : LIGHT_GALAXY_BACKDROP,
      }}
    >
      {theme === "dark" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage: STARFIELD_IMAGE,
            backgroundSize: "340px 340px",
          }}
        />
      )}

      <div
        ref={containerRef}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      />

      <div
        ref={lightingOverlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] [contain:strict] will-change-[opacity]"
        style={{
          backgroundImage:
            theme === "dark" ? DARK_SUNLIGHT_GRADIENT : LIGHT_SUNLIGHT_GRADIENT,
        }}
      />

      {statusToast && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2 px-4">
          <div className="rounded-full border border-slate-900/15 bg-white/95 px-4 py-2 text-xs text-slate-800 shadow-lg dark:border-white/15 dark:bg-zinc-900/95 dark:text-zinc-100">
            {statusToast}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(GlobeMap);