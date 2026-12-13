"use client";

import { memo, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  INDONESIA_CENTER,
  LEAFLET_INDONESIA_RINGS_LATLNGS,
  LEAFLET_WORLD_MASK_LATLNGS,
} from "@/lib/indonesia-bounds";
import {
  destinationPoint,
  getStatusHex,
  getZoomForRadiusKm,
  resolveVolcano,
  type VolcanoRecord,
} from "@/lib/volcano-geometry";
import {
  buildColoredVarRadiusGeoJSON,
  buildLiveHazardZonesGeoJSON,
  buildSelectedHazardZonePayload,
  buildTsunamiAffectedAreaGeoJSON,
  getSimulationHazardRiskColors,
} from "@/lib/hazard-geometry";
import {
  getEarthquakeIconPath,
  getIconFormat,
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
import type { GlobeMapHandle } from "@/components/GlobeMap";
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

export interface Map2DLeafletProps {
  theme: ThemeMode;
  isLiteMode: boolean;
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
  onReady?: (handle: GlobeMapHandle) => void;
}

const WMS_LAYER_IDS: WmsHazardLayerId[] = [
  "krb-volcano",
  "landslide",
  "quake-tsunami",
];

const INDONESIA_DEFAULT_ZOOM_2D = 5;
const INDONESIA_LOCKED_BOUNDS = L.latLngBounds([-13.5, 92.0], [8.5, 144.0]);

const PIN_SIZE_DEFAULT = 30;
const PIN_SIZE_SELECTED = 36;

function getSpotlightStyles(theme: ThemeMode, isLiteMode: boolean) {
  const isDark = theme === "dark";
  return {
    mask: {
      fillColor: isDark ? "#020617" : "#0f294a",
      fillOpacity: isDark ? 0.66 : isLiteMode ? 0.28 : 0.34,
    },
    coast: {
      color: isDark ? "#7dd3fc" : "#e0f2fe",
      opacity: isDark ? 0.55 : 0.65,
    },
  };
}

function getVolcanoPinSize(_status: number, isSelected: boolean): number {
  return isSelected ? PIN_SIZE_SELECTED : PIN_SIZE_DEFAULT;
}

function escapeAttr(value: string): string {
  return value.replace(/"/g, "&quot;");
}

function createVolcanoAssetDivIcon(
  volcano: VolcanoRecord,
  isLiteMode: boolean,
  isSelected: boolean,
): L.DivIcon {
  const format = getIconFormat(isLiteMode);
  const size = getVolcanoPinSize(volcano.status, isSelected);
  const src = getVolcanoIconPath(volcano.status, format, Boolean(volcano.hasVona));

  return L.divIcon({
    className: "gg-asset-pin-wrap",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [0, -(size / 2)],
    html: `<img src="${src}" alt="G. ${escapeAttr(volcano.name)}" draggable="false" decoding="async" class="gg-asset-pin ${isSelected ? "is-selected" : ""}" />`,
  });
}

function createEarthquakeDivIcon(
  eq: LiveEarthquakeItem,
  isLiteMode: boolean,
): L.DivIcon {
  const format = getIconFormat(isLiteMode);
  const src = eq.tsunamiPotential
    ? getTsunamiIconPath("warning", format)
    : getEarthquakeIconPath(eq.magnitude, format);

  return L.divIcon({
    className: "gg-asset-pin-wrap",
    iconSize: [PIN_SIZE_DEFAULT, PIN_SIZE_DEFAULT],
    iconAnchor: [PIN_SIZE_DEFAULT / 2, PIN_SIZE_DEFAULT / 2],
    tooltipAnchor: [0, -(PIN_SIZE_DEFAULT / 2)],
    html: `<img src="${src}" alt="Gempa M ${eq.magnitude.toFixed(1)}" draggable="false" decoding="async" class="gg-asset-pin" />`,
  });
}

function createGroundMovementDivIcon(
  gm: LiveGroundMovementItem,
  isLiteMode: boolean,
): L.DivIcon {
  const src = getLandslideIconPath("event", getIconFormat(isLiteMode));
  return L.divIcon({
    className: "gg-asset-pin-wrap",
    iconSize: [PIN_SIZE_DEFAULT, PIN_SIZE_DEFAULT],
    iconAnchor: [PIN_SIZE_DEFAULT / 2, PIN_SIZE_DEFAULT / 2],
    tooltipAnchor: [0, -(PIN_SIZE_DEFAULT / 2)],
    html: `<img src="${src}" alt="${escapeAttr(gm.title)}" draggable="false" decoding="async" class="gg-asset-pin" />`,
  });
}

function createSimulationHazardDivIcon(
  hazard: SimulationHazardEvent,
  isLiteMode: boolean,
): L.DivIcon {
  const src = getSimulationHazardIconPath(hazard, getIconFormat(isLiteMode));
  return L.divIcon({
    className: "gg-asset-pin-wrap",
    iconSize: [PIN_SIZE_DEFAULT, PIN_SIZE_DEFAULT],
    iconAnchor: [PIN_SIZE_DEFAULT / 2, PIN_SIZE_DEFAULT / 2],
    tooltipAnchor: [0, -(PIN_SIZE_DEFAULT / 2)],
    html: `<img src="${src}" alt="${escapeAttr(hazard.title)}" draggable="false" decoding="async" class="gg-asset-pin" />`,
  });
}

function createSimulatedLocationDivIcon(
  zone: "safe" | "advisory" | "hazard",
  isLiteMode: boolean,
): L.DivIcon {
  const src = getZoneStatusIconPath(zone, getIconFormat(isLiteMode));
  return L.divIcon({
    className: "gg-asset-pin-wrap is-passive",
    iconSize: [PIN_SIZE_SELECTED, PIN_SIZE_SELECTED],
    iconAnchor: [PIN_SIZE_SELECTED / 2, PIN_SIZE_SELECTED / 2],
    tooltipAnchor: [0, -(PIN_SIZE_SELECTED / 2)],
    html: `<img src="${src}" alt="Titik Simulasi" draggable="false" decoding="async" class="gg-asset-pin is-selected" />`,
  });
}

function createUserLocationDivIcon(isLiteMode: boolean): L.DivIcon {
  const src = getUserLocationIconPath(getIconFormat(isLiteMode));
  return L.divIcon({
    className: "gg-asset-pin-wrap is-passive",
    iconSize: [PIN_SIZE_DEFAULT, PIN_SIZE_DEFAULT],
    iconAnchor: [PIN_SIZE_DEFAULT / 2, PIN_SIZE_DEFAULT / 2],
    html: `<img src="${src}" alt="Lokasi Anda" draggable="false" decoding="async" class="gg-asset-pin" />`,
  });
}

function applySatellitePaneTheme(
  pane: HTMLElement | null,
  theme: ThemeMode,
  isLiteMode: boolean,
) {
  if (!pane) return;
  if (isLiteMode || theme === "dark") {
    pane.style.filter = "";
    pane.style.opacity = "1";
    return;
  }
  pane.style.filter = "brightness(1.18) saturate(1.16) contrast(1.04)";
  pane.style.opacity = "1";
}

function Map2DLeaflet({
  theme,
  isLiteMode,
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
  onReady,
}: Map2DLeafletProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const defaultRendererRef = useRef<L.Renderer | null>(null);
  const satellitePaneRef = useRef<HTMLElement | null>(null);
  const hazardPaneRef = useRef<HTMLElement | null>(null);
  const hazardRendererRef = useRef<L.Renderer | null>(null);
  const varRadiusGroupRef = useRef<L.LayerGroup | null>(null);
  const tsunamiAreaGroupRef = useRef<L.LayerGroup | null>(null);
  const liveHazardZonesGroupRef = useRef<L.LayerGroup | null>(null);
  const liveEqGroupRef = useRef<L.LayerGroup | null>(null);
  const liveGmGroupRef = useRef<L.LayerGroup | null>(null);
  const simHazardGroupRef = useRef<L.LayerGroup | null>(null);
  const simLocationMarkerRef = useRef<L.Marker | null>(null);
  const varGeoRef = useRef<L.GeoJSON | null>(null);
  const varRingsRef = useRef<Array<{ ring: L.CircleMarker; hex: string }>>([]);
  const maskPolygonRef = useRef<L.Polygon | null>(null);
  const coastLayerRef = useRef<L.Polyline | null>(null);
  const eruptionGroupRef = useRef<L.LayerGroup | null>(null);
  const eruptionRendererRef = useRef<L.Renderer | null>(null);
  const volcanoLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const volcanoMarkersRef = useRef(
    new Map<string, { marker: L.Marker; data: VolcanoRecord }>(),
  );
  const wmsLayersMapRef = useRef(
    new Map<WmsHazardLayerId, { layerName: string; layer: L.TileLayer.WMS }>(),
  );
  const userMarkerRef = useRef<L.Marker | null>(null);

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

  const onSelectRef = useRef(onSelectVolcano);
  const onSelectEqRef = useRef(onSelectEarthquake);
  const onSelectGmRef = useRef(onSelectGroundMovement);
  const onPickLocationRef = useRef(onPickLocation);
  const onUserLocationChangeRef = useRef(onUserLocationChange);
  const onLocateStatusChangeRef = useRef(onLocateStatusChange);

  useEffect(() => {
    onSelectRef.current = onSelectVolcano;
  }, [onSelectVolcano]);

  useEffect(() => {
    onSelectEqRef.current = onSelectEarthquake;
  }, [onSelectEarthquake]);

  useEffect(() => {
    onSelectGmRef.current = onSelectGroundMovement;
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
    isPickLocationModeRef.current = isPickLocationMode;
    const map = mapRef.current;
    if (!map) return;
    map.getContainer().style.cursor = isPickLocationMode ? "crosshair" : "";
  }, [isPickLocationMode]);

  const [statusToast, setStatusToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const enforceLiteCanvasZOrder = (map: L.Map) => {
    if (!isLiteMode) return;
    if (maskPolygonRef.current && map.hasLayer(maskPolygonRef.current)) {
      maskPolygonRef.current.bringToBack();
    }
    eruptionGroupRef.current?.eachLayer((layer) => {
      if ("bringToFront" in layer && typeof layer.bringToFront === "function") {
        (layer as L.Path).bringToFront();
      }
    });
  };

  const getEffectiveVarAlpha = () =>
    isLiteMode
      ? Math.max(0.15, Math.min(1, hazardLayersRef.current.opacity / 100))
      : 1;

  const applyVarStyles = (alpha: number) => {
    const showMacroRing =
      (mapRef.current?.getZoom() ?? INDONESIA_DEFAULT_ZOOM_2D) < 10;

    varGeoRef.current?.setStyle((feature) => {
      const hex =
        (feature?.properties as { hex?: string } | undefined)?.hex || "#10b981";
      return {
        color: hex,
        weight: 2.3,
        dashArray: isLiteMode ? undefined : "5 3",
        opacity: 0.96 * alpha,
        fillColor: hex,
        fillOpacity: 0.24 * alpha,
      };
    });

    varRingsRef.current.forEach(({ ring, hex }) => {
      ring.setStyle({
        color: hex,
        weight: 2.2,
        fillColor: hex,
        opacity: showMacroRing ? 0.92 * alpha : 0,
        fillOpacity: showMacroRing ? 0.22 * alpha : 0,
      });
    });
  };

  const syncTsunamiAndLiveZones2D = (map: L.Map, config: HazardLayerConfig) => {
    const tsuGroup = tsunamiAreaGroupRef.current;
    const liveGroup = liveHazardZonesGroupRef.current;
    const renderer = hazardRendererRef.current;
    if (!tsuGroup || !liveGroup || !renderer) return;

    const alpha = isLiteMode
      ? Math.max(0.15, Math.min(1, config.opacity / 100))
      : 1;
    const targetPane = isLiteMode ? "overlayPane" : "hazardPane";

    // 1. Layer Area Terdampak Tsunami (multi-cincin, 100% sesuai ikon/API)
    tsuGroup.clearLayers();
    const tsunamiGeo = buildTsunamiAffectedAreaGeoJSON(
      earthquakesRef.current,
      simulationHazardsRef.current,
    );

    if (tsunamiGeo.features.length > 0) {
      L.geoJSON(tsunamiGeo, {
        pane: targetPane,
        renderer,
        interactive: false,
        style: (feature) => {
          const props = feature?.properties as
            | { hex?: string; strokeHex?: string; band?: string }
            | undefined;
          const hex = props?.hex || "#0284c7";
          const strokeHex = props?.strokeHex || hex;
          const fillAlpha =
            props?.band === "core"
              ? 0.34
              : props?.band === "active"
                ? 0.24
                : 0.13;
          return {
            color: strokeHex,
            weight: props?.band === "active" ? 2.4 : props?.band === "core" ? 1.3 : 1.6,
            dashArray:
              isLiteMode || props?.band === "core" ? undefined : "5 3",
            opacity: 0.92 * alpha,
            fillColor: hex,
            fillOpacity: fillAlpha * alpha,
          };
        },
      } as L.GeoJSONOptions).addTo(tsuGroup);
    }

    // 2. Layer Radius Dampak Gempa & Gerakan Tanah Live (1-ke-1 dengan ikon)
    liveGroup.clearLayers();
    const includeEarthquakes = Boolean(
      config.enabled["var-radius"] || config.enabled["quake-tsunami"],
    );
    const includeLandslides = Boolean(
      config.enabled["var-radius"] || config.enabled.landslide,
    );

    if (includeEarthquakes || includeLandslides) {
      const liveGeo = buildLiveHazardZonesGeoJSON(
        earthquakesRef.current,
        groundMovementsRef.current,
        { includeEarthquakes, includeLandslides },
      );
      if (liveGeo.features.length > 0) {
        L.geoJSON(liveGeo, {
          pane: targetPane,
          renderer,
          interactive: false,
          style: (feature) => {
            const props = feature?.properties as
              | { hex?: string; strokeHex?: string }
              | undefined;
            const hex = props?.hex || "#38bdf8";
            return {
              color: props?.strokeHex || hex,
              weight: 1.8,
              dashArray: isLiteMode ? undefined : "4 3",
              opacity: 0.9 * alpha,
              fillColor: hex,
              fillOpacity: 0.2 * alpha,
            };
          },
        } as L.GeoJSONOptions).addTo(liveGroup);
      }
    }

    enforceLiteCanvasZOrder(map);
  };

  const syncHazardLayers2D = (map: L.Map, config: HazardLayerConfig) => {
    const varGroup = varRadiusGroupRef.current;
    if (!varGroup) return;

    const alpha = Math.max(0.15, Math.min(1, config.opacity / 100));

    if (isLiteMode) {
      applyVarStyles(alpha);
    } else {
      if (hazardPaneRef.current) {
        hazardPaneRef.current.style.opacity = String(alpha);
      }
      applyVarStyles(1);
    }

    const shouldShowVar = Boolean(config.enabled["var-radius"]);
    const isShown = map.hasLayer(varGroup);
    if (shouldShowVar && !isShown) {
      varGroup.addTo(map);
    } else if (!shouldShowVar && isShown) {
      map.removeLayer(varGroup);
    }

    syncTsunamiAndLiveZones2D(map, config);

    // Sinkronisasi WMS GeoServer PVMBG
    const wmsPane = isLiteMode ? "tilePane" : "hazardPane";
    for (const wmsId of WMS_LAYER_IDS) {
      const layerName = (config.wmsLayers?.[wmsId] || "").trim();
      const shouldShow = Boolean(config.enabled[wmsId] && layerName);
      const existing = wmsLayersMapRef.current.get(wmsId);

      if (!shouldShow) {
        if (existing) {
          map.removeLayer(existing.layer);
          wmsLayersMapRef.current.delete(wmsId);
        }
        continue;
      }

      if (!existing || existing.layerName !== layerName) {
        if (existing) {
          map.removeLayer(existing.layer);
        }
        const wmsLayer = L.tileLayer.wms("/api/magma/wms", {
          layers: layerName,
          styles: "",
          format: "image/png",
          transparent: true,
          version: "1.1.1",
          tiled: true,
          opacity: isLiteMode ? alpha : 1,
          pane: wmsPane,
          zIndex: 10,
        } as L.WMSOptions & { tiled?: boolean });
        wmsLayer.addTo(map);
        wmsLayersMapRef.current.set(wmsId, { layerName, layer: wmsLayer });
      } else {
        existing.layer.setOpacity(isLiteMode ? alpha : 1);
      }
    }

    enforceLiteCanvasZOrder(map);
  };

  const syncLiveEarthquakes2D = (map: L.Map, list: LiveEarthquakeItem[]) => {
    const group = liveEqGroupRef.current;
    if (!group) return;
    group.clearLayers();

    list.forEach((eq) => {
      if (!isWithinIndonesiaBounds(eq.lat, eq.lng)) return;

      const marker = L.marker([eq.lat, eq.lng], {
        icon: createEarthquakeDivIcon(eq, isLiteMode),
        zIndexOffset: eq.tsunamiPotential ? 320 : 220,
      }).addTo(group);

      marker.bindTooltip(
        `Gempa M ${eq.magnitude.toFixed(1)} • ${eq.location}${eq.tsunamiPotential ? " (POTENSI TSUNAMI)" : ""}`,
        { direction: "top", offset: [0, -4] },
      );

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: eq.lat, lng: eq.lng });
          return;
        }
        onSelectEqRef.current?.(eq);
      });
    });

    syncTsunamiAndLiveZones2D(map, hazardLayersRef.current);
  };

  const syncLiveGroundMovements2D = (
    map: L.Map,
    list: LiveGroundMovementItem[],
  ) => {
    const group = liveGmGroupRef.current;
    if (!group) return;
    group.clearLayers();

    list.forEach((gm) => {
      if (
        gm.lat === null ||
        gm.lng === null ||
        !isWithinIndonesiaBounds(gm.lat, gm.lng)
      ) {
        return;
      }

      const marker = L.marker([gm.lat, gm.lng], {
        icon: createGroundMovementDivIcon(gm, isLiteMode),
        zIndexOffset: 180,
      }).addTo(group);

      marker.bindTooltip(`Gerakan Tanah: ${gm.title}`, {
        direction: "top",
        offset: [0, -4],
      });

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: gm.lat!, lng: gm.lng! });
          return;
        }
        onSelectGmRef.current?.(gm);
      });
    });

    syncTsunamiAndLiveZones2D(map, hazardLayersRef.current);
  };

  const syncSimulationHazards2D = (
    map: L.Map,
    list: SimulationHazardEvent[],
  ) => {
    const group = simHazardGroupRef.current;
    const renderer = hazardRendererRef.current;
    if (!group || !renderer) return;

    group.clearLayers();
    const targetPane = isLiteMode ? "overlayPane" : "hazardPane";

    list.forEach((h) => {
      if (!isWithinIndonesiaBounds(h.lat, h.lng)) return;

      if (h.category !== "tsunami") {
        const colors = getSimulationHazardRiskColors(h);
        L.circle([h.lat, h.lng], {
          pane: targetPane,
          renderer,
          radius: h.impactRadiusKm * 1000,
          color: colors.strokeHex,
          weight: 1.8,
          dashArray: isLiteMode ? undefined : "5 3",
          opacity: 0.9,
          fillColor: colors.hex,
          fillOpacity: 0.2,
          interactive: false,
        }).addTo(group);
      }

      const marker = L.marker([h.lat, h.lng], {
        icon: createSimulationHazardDivIcon(h, isLiteMode),
        zIndexOffset: h.category === "tsunami" ? 280 : 200,
      }).addTo(group);

      marker.bindTooltip(
        `${h.title} • ${h.severityLabel} (Radius ${h.impactRadiusKm} km)`,
        { direction: "top", offset: [0, -4] },
      );

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: h.lat, lng: h.lng });
        }
      });
    });

    syncTsunamiAndLiveZones2D(map, hazardLayersRef.current);
  };

  const syncSimulatedLocation2D = (
    map: L.Map,
    coords: UserLocation | null,
    zone: "safe" | "advisory" | "hazard",
  ) => {
    if (!coords) {
      if (simLocationMarkerRef.current) {
        map.removeLayer(simLocationMarkerRef.current);
        simLocationMarkerRef.current = null;
      }
      return;
    }

    const icon = createSimulatedLocationDivIcon(zone, isLiteMode);
    if (simLocationMarkerRef.current) {
      simLocationMarkerRef.current.setLatLng([coords.lat, coords.lng]);
      simLocationMarkerRef.current.setIcon(icon);
    } else {
      simLocationMarkerRef.current = L.marker([coords.lat, coords.lng], {
        icon,
        interactive: false,
        zIndexOffset: 450,
      }).addTo(map);
    }
  };

  const syncVolcanoMarkers2D = (map: L.Map, list: VolcanoRecord[]) => {
    const markerGroup = volcanoLayerGroupRef.current;
    const varGroup = varRadiusGroupRef.current;
    const hazardRenderer = hazardRendererRef.current;
    if (!markerGroup || !varGroup || !hazardRenderer) return;

    const validList = list.filter((v) => isWithinIndonesiaBounds(v.lat, v.lng));

    markerGroup.clearLayers();
    volcanoMarkersRef.current.clear();

    const selectedVolCode =
      selectedHazardRef.current?.kind === "volcano"
        ? (resolveVolcano(selectedHazardRef.current.data, validList)?.code ??
          null)
        : null;

    validList.forEach((v) => {
      const meta = VOLCANO_STATUS_META[v.status] ?? VOLCANO_STATUS_META[1];
      const isSelected = v.code === selectedVolCode;

      const marker = L.marker([v.lat, v.lng], {
        icon: createVolcanoAssetDivIcon(v, isLiteMode, isSelected),
        zIndexOffset: isSelected ? 400 : v.status * 20,
      }).addTo(markerGroup);

      marker.bindTooltip(
        `G. ${v.name} • ${meta.shortLabel} (Radius ${v.radiusKm} km)`,
        { direction: "top", offset: [0, -4] },
      );

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (isPickLocationModeRef.current) {
          onPickLocationRef.current?.({ lat: v.lat, lng: v.lng });
          return;
        }
        onSelectRef.current?.({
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

      volcanoMarkersRef.current.set(v.code, { marker, data: v });
    });

    varGroup.clearLayers();
    const hazardPaneName = isLiteMode ? "overlayPane" : "hazardPane";

    const nextVarGeo = L.geoJSON(buildColoredVarRadiusGeoJSON(validList), {
      pane: hazardPaneName,
      renderer: hazardRenderer,
      interactive: false,
    } as L.GeoJSONOptions).addTo(varGroup);

    const nextVarRings = validList.map((v) => {
      const hex = getStatusHex(v.status);
      const ring = L.circleMarker([v.lat, v.lng], {
        pane: hazardPaneName,
        renderer: hazardRenderer,
        radius: Math.max(22, Math.min(42, 19 + v.radiusKm * 2.2)),
        color: hex,
        weight: 2.2,
        dashArray: isLiteMode ? undefined : "4 3",
        opacity: 0.92,
        fillColor: hex,
        fillOpacity: 0.22,
        interactive: false,
      }).addTo(varGroup);
      return { ring, hex };
    });

    varGeoRef.current = nextVarGeo;
    varRingsRef.current = nextVarRings;

    applyVarStyles(getEffectiveVarAlpha());
    syncHazardLayers2D(map, hazardLayersRef.current);
  };

  /** 3 cincin konsentris + ruler + callout pill berwarna sesuai risiko objek terpilih */
  const syncSelectedHazardRadius2D = (
    hazard: SelectedHazard | null,
    currentTheme: ThemeMode,
  ) => {
    const map = mapRef.current;
    const group = eruptionGroupRef.current;
    const renderer = eruptionRendererRef.current;
    if (!map || !group || !renderer) return;

    group.clearLayers();

    const selectedVolCode =
      hazard?.kind === "volcano"
        ? (resolveVolcano(hazard.data, volcanoesRef.current)?.code ?? null)
        : null;

    volcanoMarkersRef.current.forEach(({ marker, data }, code) => {
      const isSelected = code === selectedVolCode;
      marker.setIcon(createVolcanoAssetDivIcon(data, isLiteMode, isSelected));
      marker.setZIndexOffset(isSelected ? 400 : data.status * 20);
    });

    const payload = buildSelectedHazardZonePayload(
      hazard,
      volcanoesRef.current,
      1,
    );

    if (!payload) {
      enforceLiteCanvasZOrder(map);
      return;
    }

    const isDark = currentTheme === "dark";
    const color = payload.hex;
    const strokeColor = payload.strokeHex;
    const center: [number, number] = [payload.lat, payload.lng];
    const targetPane = isLiteMode ? "overlayPane" : "eruptionPane";

    L.circle(center, {
      pane: targetPane,
      renderer,
      radius: payload.radiusKm * 1450,
      color,
      weight: 1.4,
      dashArray: isLiteMode ? undefined : "3 5",
      opacity: isDark ? 0.58 : 0.62,
      fillColor: color,
      fillOpacity: isDark ? 0.14 : 0.11,
      interactive: false,
    }).addTo(group);

    L.circle(center, {
      pane: targetPane,
      renderer,
      radius: payload.radiusKm * 1000,
      color: strokeColor,
      weight: 2.6,
      dashArray: isLiteMode ? undefined : "7 5",
      opacity: 0.98,
      fillColor: color,
      fillOpacity: isDark ? 0.28 : 0.22,
      interactive: false,
    }).addTo(group);

    L.circle(center, {
      pane: targetPane,
      renderer,
      radius: payload.radiusKm * 450,
      color: "#ffffff",
      weight: 1.2,
      opacity: isDark ? 0.55 : 0.65,
      fillColor: color,
      fillOpacity: isDark ? 0.36 : 0.28,
      interactive: false,
    }).addTo(group);

    const [edgeLng, edgeLat] = destinationPoint(
      payload.lng,
      payload.lat,
      payload.radiusKm,
      90,
    );

    L.polyline([center, [edgeLat, edgeLng]], {
      pane: targetPane,
      renderer,
      color: "#ffffff",
      weight: 1.6,
      dashArray: isLiteMode ? undefined : "4 4",
      opacity: 0.9,
      interactive: false,
    }).addTo(group);

    const calloutIcon = L.divIcon({
      className: "gg-radius-callout-icon",
      iconSize: [0, 0],
      iconAnchor: [-10, 13],
      html: `
        <div class="gg-radius-pill">
          <span class="gg-radius-pill-dot" style="background:${color}"></span>
          <span>${payload.pillText}</span>
        </div>
      `,
    });

    L.marker([edgeLat, edgeLng], {
      icon: calloutIcon,
      interactive: false,
      keyboard: false,
      zIndexOffset: 500,
    }).addTo(group);

    enforceLiteCanvasZOrder(map);
  };

  useEffect(() => {
    themeRef.current = theme;
    if (!mapRef.current) return;

    applySatellitePaneTheme(satellitePaneRef.current, theme, isLiteMode);
    const styles = getSpotlightStyles(theme, isLiteMode);
    maskPolygonRef.current?.setStyle(styles.mask);
    coastLayerRef.current?.setStyle(styles.coast);

    if (selectedHazardRef.current) {
      syncSelectedHazardRadius2D(selectedHazardRef.current, theme);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, isLiteMode]);

  useEffect(() => {
    hazardLayersRef.current = hazardLayers;
    const map = mapRef.current;
    if (!map) return;
    syncHazardLayers2D(map, hazardLayers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hazardLayers, isLiteMode]);

  useEffect(() => {
    volcanoesRef.current = volcanoes;
    const map = mapRef.current;
    if (!map) return;
    syncVolcanoMarkers2D(map, volcanoes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volcanoes, isLiteMode]);

  useEffect(() => {
    earthquakesRef.current = earthquakes;
    const map = mapRef.current;
    if (!map) return;
    syncLiveEarthquakes2D(map, earthquakes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earthquakes, isLiteMode]);

  useEffect(() => {
    groundMovementsRef.current = groundMovements;
    const map = mapRef.current;
    if (!map) return;
    syncLiveGroundMovements2D(map, groundMovements);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groundMovements, isLiteMode]);

  useEffect(() => {
    simulationHazardsRef.current = simulationHazards;
    const map = mapRef.current;
    if (!map) return;
    syncSimulationHazards2D(map, simulationHazards);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulationHazards, isLiteMode]);

  useEffect(() => {
    simulatedLocationRef.current = simulatedLocation;
    simulatedZoneRef.current = simulatedZone;
    const map = mapRef.current;
    if (!map) return;

    syncSimulatedLocation2D(map, simulatedLocation, simulatedZone);

    const nextKey = simulatedLocation
      ? `${simulatedLocation.lat.toFixed(4)},${simulatedLocation.lng.toFixed(4)}`
      : null;
    const isNewCoords = nextKey !== null && nextKey !== lastSimCoordKeyRef.current;
    lastSimCoordKeyRef.current = nextKey;

    if (simulatedLocation && isNewCoords) {
      const targetZoom = Math.max(map.getZoom(), 8);
      if (isLiteMode) {
        map.setView([simulatedLocation.lat, simulatedLocation.lng], targetZoom, {
          animate: false,
        });
      } else {
        map.flyTo([simulatedLocation.lat, simulatedLocation.lng], targetZoom, {
          animate: true,
          duration: 1.1,
          easeLinearity: 0.25,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulatedLocation, simulatedZone, isLiteMode]);

  useEffect(() => {
    selectedHazardRef.current = selectedHazard;
    const map = mapRef.current;
    if (!map) return;

    syncSelectedHazardRadius2D(selectedHazard, themeRef.current);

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

    if (!isNewSelection || !payload) return;

    const rawZoom =
      selectedHazard?.kind === "volcano"
        ? getZoomForRadiusKm(payload.radiusKm, false)
        : selectedHazard?.kind === "earthquake"
          ? payload.radiusKm >= 120
            ? 6
            : 7
          : 10;

    const targetZoom = Math.min(isLiteMode ? 14 : 16, rawZoom);
    if (isLiteMode) {
      map.setView([payload.lat, payload.lng], targetZoom, { animate: false });
    } else {
      map.flyTo([payload.lat, payload.lng], targetZoom, {
        animate: true,
        duration: 1.2,
        easeLinearity: 0.25,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHazard, volcanoes, isLiteMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const defaultRenderer: L.Renderer = isLiteMode
      ? L.canvas({ padding: 0 })
      : L.svg({ padding: 0 });
    defaultRendererRef.current = defaultRenderer;

    const map = L.map(container, {
      center: [INDONESIA_CENTER[1], INDONESIA_CENTER[0]],
      zoom: INDONESIA_DEFAULT_ZOOM_2D,
      minZoom: INDONESIA_DEFAULT_ZOOM_2D,
      maxZoom: isLiteMode ? 14 : 16,
      dragging: false,
      maxBounds: INDONESIA_LOCKED_BOUNDS,
      maxBoundsViscosity: 1.0,
      worldCopyJump: false,
      zoomControl: false,
      attributionControl: false,
      renderer: defaultRenderer,
      preferCanvas: isLiteMode,
      zoomAnimation: !isLiteMode,
      fadeAnimation: !isLiteMode,
      markerZoomAnimation: !isLiteMode,
      inertia: !isLiteMode,
      wheelDebounceTime: isLiteMode ? 180 : 40,
      wheelPxPerZoomLevel: isLiteMode ? 140 : 60,
    });

    mapRef.current = map;

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!isPickLocationModeRef.current) return;
      const { lat, lng } = e.latlng;
      if (!isWithinIndonesiaBounds(lat, lng)) {
        showToast("Titik di luar batas simulasi wilayah Indonesia.");
        return;
      }
      onPickLocationRef.current?.({ lat, lng });
    });

    const syncPanLock = () => {
      if (map.getZoom() <= INDONESIA_DEFAULT_ZOOM_2D) {
        map.dragging.disable();
        const c = map.getCenter();
        if (
          Math.abs(c.lat - INDONESIA_CENTER[1]) > 0.05 ||
          Math.abs(c.lng - INDONESIA_CENTER[0]) > 0.05
        ) {
          map.setView(
            [INDONESIA_CENTER[1], INDONESIA_CENTER[0]],
            INDONESIA_DEFAULT_ZOOM_2D,
            { animate: !isLiteMode },
          );
        }
      } else {
        map.dragging.enable();
      }
    };

    map.on("zoomend", () => {
      syncPanLock();
      applyVarStyles(getEffectiveVarAlpha());
    });

    const satellitePane = map.createPane("satellitePane");
    satellitePane.style.zIndex = "200";
    satellitePane.style.pointerEvents = "none";
    satellitePaneRef.current = satellitePane;
    applySatellitePaneTheme(satellitePane, themeRef.current, isLiteMode);

    const labelsPane = map.createPane("labelsPane");
    labelsPane.style.zIndex = "250";
    labelsPane.style.pointerEvents = "none";

    const tileOpts: L.TileLayerOptions = {
      maxZoom: isLiteMode ? 14 : 16,
      updateWhenIdle: true,
      updateWhenZooming: false,
      keepBuffer: isLiteMode ? 0 : 2,
    };

    L.tileLayer(
      "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg",
      { ...tileOpts, pane: "satellitePane", maxNativeZoom: 13 },
    ).addTo(map);

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      {
        ...tileOpts,
        pane: "labelsPane",
        maxNativeZoom: 12,
        opacity: 0.9,
        keepBuffer: isLiteMode ? 0 : 1,
      },
    ).addTo(map);

    let spotlightPaneName = "overlayPane";
    let spotlightRenderer: L.Renderer = defaultRenderer;

    if (!isLiteMode) {
      const spotlightPane = map.createPane("spotlightPane");
      spotlightPane.style.zIndex = "350";
      spotlightPane.style.pointerEvents = "none";
      spotlightPaneName = "spotlightPane";
      spotlightRenderer = L.svg({ pane: "spotlightPane", padding: 0 });
    }

    const smoothFactor = isLiteMode ? 4.0 : 1.0;
    const styles = getSpotlightStyles(themeRef.current, isLiteMode);

    maskPolygonRef.current = L.polygon(LEAFLET_WORLD_MASK_LATLNGS, {
      pane: spotlightPaneName,
      renderer: spotlightRenderer,
      stroke: false,
      fillColor: styles.mask.fillColor,
      fillOpacity: styles.mask.fillOpacity,
      smoothFactor,
      interactive: false,
    }).addTo(map);

    coastLayerRef.current = L.polyline(LEAFLET_INDONESIA_RINGS_LATLNGS, {
      pane: spotlightPaneName,
      renderer: spotlightRenderer,
      color: styles.coast.color,
      weight: 1.0,
      opacity: styles.coast.opacity,
      smoothFactor,
      interactive: false,
    }).addTo(map);

    if (isLiteMode) {
      hazardRendererRef.current = defaultRenderer;
    } else {
      const hazardPane = map.createPane("hazardPane");
      hazardPane.style.zIndex = "365";
      hazardPane.style.pointerEvents = "none";
      hazardPaneRef.current = hazardPane;
      hazardRendererRef.current = L.svg({ pane: "hazardPane", padding: 0.1 });
    }

    tsunamiAreaGroupRef.current = L.layerGroup().addTo(map);
    liveHazardZonesGroupRef.current = L.layerGroup().addTo(map);
    varRadiusGroupRef.current = L.layerGroup();
    liveEqGroupRef.current = L.layerGroup().addTo(map);
    liveGmGroupRef.current = L.layerGroup().addTo(map);
    simHazardGroupRef.current = L.layerGroup().addTo(map);

    if (isLiteMode) {
      eruptionRendererRef.current = defaultRenderer;
    } else {
      const eruptionPane = map.createPane("eruptionPane");
      eruptionPane.style.zIndex = "380";
      eruptionPane.style.pointerEvents = "none";
      eruptionRendererRef.current = L.svg({ pane: "eruptionPane", padding: 0.2 });
    }
    eruptionGroupRef.current = L.layerGroup().addTo(map);

    volcanoLayerGroupRef.current = L.layerGroup().addTo(map);
    syncVolcanoMarkers2D(map, volcanoesRef.current);
    syncLiveEarthquakes2D(map, earthquakesRef.current);
    syncLiveGroundMovements2D(map, groundMovementsRef.current);
    syncSimulationHazards2D(map, simulationHazardsRef.current);
    syncSimulatedLocation2D(
      map,
      simulatedLocationRef.current,
      simulatedZoneRef.current,
    );

    if (selectedHazardRef.current) {
      const payload = buildSelectedHazardZonePayload(
        selectedHazardRef.current,
        volcanoesRef.current,
        1,
      );
      if (payload) {
        syncSelectedHazardRadius2D(selectedHazardRef.current, themeRef.current);
        const targetZoom = Math.min(
          isLiteMode ? 14 : 16,
          getZoomForRadiusKm(payload.radiusKm, false),
        );
        map.setView([payload.lat, payload.lng], targetZoom, { animate: false });
        syncPanLock();
        applyVarStyles(getEffectiveVarAlpha());
      }
    }

    if (isPickLocationModeRef.current) {
      map.getContainer().style.cursor = "crosshair";
    }

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const ro = new ResizeObserver(() => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        map.invalidateSize({ animate: false });
      }, 100);
    });
    ro.observe(container);

    const locateMe = () => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        showToast("Browser tidak mendukung fitur lokasi (Geolocation).");
        return;
      }

      onLocateStatusChangeRef.current?.(true);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          onLocateStatusChangeRef.current?.(false);
          const { latitude, longitude } = pos.coords;
          onUserLocationChangeRef.current?.({ lat: latitude, lng: longitude });

          if (userMarkerRef.current) {
            userMarkerRef.current.setLatLng([latitude, longitude]);
            userMarkerRef.current.setIcon(createUserLocationDivIcon(isLiteMode));
          } else {
            userMarkerRef.current = L.marker([latitude, longitude], {
              icon: createUserLocationDivIcon(isLiteMode),
              interactive: false,
              zIndexOffset: 350,
            }).addTo(map);
          }

          enforceLiteCanvasZOrder(map);

          if (isLiteMode) {
            map.setView([latitude, longitude], 7, { animate: false });
          } else {
            map.flyTo([latitude, longitude], 7, {
              animate: true,
              duration: 1.8,
              easeLinearity: 0.25,
            });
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
      map.setView(
        [INDONESIA_CENTER[1], INDONESIA_CENTER[0]],
        INDONESIA_DEFAULT_ZOOM_2D,
        { animate: !isLiteMode },
      );
    };

    onReady?.({
      zoomIn: () => map.zoomIn(1, { animate: !isLiteMode }),
      zoomOut: () => map.zoomOut(1, { animate: !isLiteMode }),
      resetIndonesia,
      locateMe,
      setProjection: () => {},
    });

    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      ro.disconnect();
      wmsLayersMapRef.current.clear();
      map.remove();
      mapRef.current = null;
      defaultRendererRef.current = null;
      satellitePaneRef.current = null;
      hazardPaneRef.current = null;
      hazardRendererRef.current = null;
      tsunamiAreaGroupRef.current = null;
      liveHazardZonesGroupRef.current = null;
      varRadiusGroupRef.current = null;
      liveEqGroupRef.current = null;
      liveGmGroupRef.current = null;
      simHazardGroupRef.current = null;
      simLocationMarkerRef.current = null;
      varGeoRef.current = null;
      varRingsRef.current = [];
      maskPolygonRef.current = null;
      coastLayerRef.current = null;
      eruptionGroupRef.current = null;
      eruptionRendererRef.current = null;
      volcanoLayerGroupRef.current = null;
      volcanoMarkersRef.current.clear();
      userMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLiteMode]);

  useEffect(() => {
    if (isLiteMode) return;
    document.documentElement.style.setProperty("--lg-light-tint", "0.72");
  }, [isLiteMode]);

  return (
    <div
      className={`absolute inset-0 z-0 ${
        isLiteMode ? "[contain:strict]" : "transition-colors duration-300"
      } ${theme === "dark" ? "bg-[#040a18]" : "bg-[#dbeafe]"}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {statusToast && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-[500] -translate-x-1/2 px-4">
          <div className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs text-slate-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
            {statusToast}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(Map2DLeaflet);