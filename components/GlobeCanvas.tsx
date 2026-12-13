"use client";

import dynamic from "next/dynamic";
import type {
  BasemapProvider,
  GlobeMapHandle,
  ProjectionMode,
} from "@/components/GlobeMap";
import type { PerfMode } from "@/lib/graphics-capability";
import type { ThemeMode } from "@/components/layout/MapToolbar";
import type {
  HazardLayerConfig,
  SelectedHazard,
  SelectedVolcano,
  UserLocation,
} from "@/components/types";
import type { VolcanoRecord } from "@/lib/volcano-geometry";
import type { SimulationHazardEvent } from "@/lib/simulation-data";
import type {
  LiveEarthquakeItem,
  LiveGroundMovementItem,
} from "@/lib/magma-types";

export interface GlobeCanvasProps {
  perfMode: PerfMode;
  webglSupported: boolean;
  projection: ProjectionMode;
  basemap?: BasemapProvider;
  theme: ThemeMode;
  volcanoes: VolcanoRecord[];
  earthquakes: LiveEarthquakeItem[];
  groundMovements: LiveGroundMovementItem[];
  selectedHazard: SelectedHazard | null;
  hazardLayers: HazardLayerConfig;
  isPickLocationMode?: boolean;
  simulatedLocation?: UserLocation | null;
  simulatedZone?: "safe" | "advisory" | "hazard";
  simulationHazards?: SimulationHazardEvent[];
  onPickLocation?: (coords: UserLocation) => void;
  onSelectVolcano: (volcano: SelectedVolcano) => void;
  onSelectEarthquake: (earthquake: LiveEarthquakeItem) => void;
  onSelectGroundMovement: (groundMovement: LiveGroundMovementItem) => void;
  onUserLocationChange: (coords: UserLocation) => void;
  onLocateStatusChange: (locating: boolean) => void;
  onInteractionChange?: (active: boolean) => void;
  onReady: (handle: GlobeMapHandle) => void;
}

type GlobeMapDynamicProps = Omit<
  GlobeCanvasProps,
  "perfMode" | "webglSupported" | "projection"
>;

type Map2DLeafletDynamicProps = Omit<
  GlobeCanvasProps,
  "perfMode" | "webglSupported" | "projection" | "basemap" | "onInteractionChange"
> & {
  isLiteMode: boolean;
};

const GlobeMap = dynamic<GlobeMapDynamicProps>(
  () => import("@/components/GlobeMap"),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-0 flex items-center justify-center bg-slate-200 dark:bg-[#020612]">
        <div className="rounded-full border border-slate-900/10 bg-white/80 px-4 py-2 text-xs text-slate-600 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-400">
          Memuat 3D Globe...
        </div>
      </div>
    ),
  },
);

const Map2DLeaflet = dynamic<Map2DLeafletDynamicProps>(
  () => import("@/components/Map2DLeaflet"),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-0 flex items-center justify-center bg-slate-200 dark:bg-zinc-950">
        <div className="rounded-full border border-slate-900/10 bg-white/80 px-4 py-2 text-xs text-slate-600 dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-400">
          Memuat Peta 2D...
        </div>
      </div>
    ),
  },
);

export default function GlobeCanvas({
  perfMode,
  webglSupported,
  projection,
  basemap = "eox-sentinel",
  theme,
  volcanoes,
  earthquakes,
  groundMovements,
  selectedHazard,
  hazardLayers,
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
}: GlobeCanvasProps) {
  const use2DLeaflet =
    perfMode === "lite" || !webglSupported || projection === "mercator";

  if (use2DLeaflet) {
    return (
      <Map2DLeaflet
        theme={theme}
        isLiteMode={perfMode === "lite"}
        volcanoes={volcanoes}
        earthquakes={earthquakes}
        groundMovements={groundMovements}
        selectedHazard={selectedHazard}
        hazardLayers={hazardLayers}
        isPickLocationMode={isPickLocationMode}
        simulatedLocation={simulatedLocation}
        simulatedZone={simulatedZone}
        simulationHazards={simulationHazards}
        onPickLocation={onPickLocation}
        onSelectVolcano={onSelectVolcano}
        onSelectEarthquake={onSelectEarthquake}
        onSelectGroundMovement={onSelectGroundMovement}
        onUserLocationChange={onUserLocationChange}
        onLocateStatusChange={onLocateStatusChange}
        onReady={onReady}
      />
    );
  }

  return (
    <GlobeMap
      basemap={basemap}
      theme={theme}
      volcanoes={volcanoes}
      earthquakes={earthquakes}
      groundMovements={groundMovements}
      selectedHazard={selectedHazard}
      hazardLayers={hazardLayers}
      isPickLocationMode={isPickLocationMode}
      simulatedLocation={simulatedLocation}
      simulatedZone={simulatedZone}
      simulationHazards={simulationHazards}
      onPickLocation={onPickLocation}
      onSelectVolcano={onSelectVolcano}
      onSelectEarthquake={onSelectEarthquake}
      onSelectGroundMovement={onSelectGroundMovement}
      onUserLocationChange={onUserLocationChange}
      onLocateStatusChange={onLocateStatusChange}
      onInteractionChange={onInteractionChange}
      onReady={onReady}
    />
  );
}