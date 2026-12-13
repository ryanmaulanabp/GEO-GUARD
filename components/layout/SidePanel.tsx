"use client";

import { Activity, Flame, Layers, X } from "lucide-react";
import {
  MENU_ITEMS,
  type DataSourceMode,
  type HazardLayerConfig,
  type HazardLayerId,
  type LeftMenuId,
  type LiveDashboardPayload,
  type SelectedVolcano,
  type UserLocation,
  type WmsHazardLayerId,
} from "@/components/types";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { Text } from "@/components/ui/Text";
import MonitoringPanel from "@/components/panels/MonitoringPanel";
import HazardLayerPanel from "@/components/panels/HazardLayerPanel";
import SimulationPanel from "@/components/panels/SimulationPanel";
import type {
  LiveEarthquakeItem,
  LiveGroundMovementItem,
  LiveHighlightsPayload,
  LiveVolcanoItem,
  VolcanoStatusSummary,
} from "@/lib/magma-types";
import type { SimulationEvaluation } from "@/lib/simulation-data";

interface SidePanelProps {
  activeMenu: LeftMenuId | null;
  hazardLayers: HazardLayerConfig;
  volcanoes: LiveVolcanoItem[];
  volcanoSummary: VolcanoStatusSummary;
  highlights: LiveHighlightsPayload | null;
  dashboard: LiveDashboardPayload | null;
  earthquakes: LiveEarthquakeItem[];
  groundMovements: LiveGroundMovementItem[];
  isLoadingVolcanoes: boolean;
  isLoadingMultiHazard: boolean;
  volcanoError: string | null;
  dataSource: DataSourceMode;
  isLiteMode: boolean;
  isPickLocationMode: boolean;
  simulatedLocation: UserLocation | null;
  simulationEvaluation: SimulationEvaluation | null;
  onRefreshVolcanoes: () => void;
  onToggleHazardLayer: (id: HazardLayerId) => void;
  onChangeHazardOpacity: (opacity: number) => void;
  onSetAllHazardLayers: (enabled: boolean) => void;
  onChangeWmsLayerName: (id: WmsHazardLayerId, layerName: string) => void;
  onChangeDataSource: (mode: DataSourceMode) => void;
  onTogglePickLocation: () => void;
  onSelectSimulatedLocation: (coords: UserLocation) => void;
  onClearSimulatedLocation: () => void;
  onAskAssistantSimulation: () => void;
  onSelectVolcano?: (volcano: SelectedVolcano) => void;
  onSelectEarthquake?: (earthquake: LiveEarthquakeItem) => void;
  onSelectGroundMovement?: (groundMovement: LiveGroundMovementItem) => void;
  onClose: () => void;
}

export default function SidePanel({
  activeMenu,
  hazardLayers,
  volcanoes,
  volcanoSummary,
  highlights,
  dashboard,
  earthquakes,
  groundMovements,
  isLoadingVolcanoes,
  isLoadingMultiHazard,
  volcanoError,
  dataSource,
  isLiteMode,
  isPickLocationMode,
  simulatedLocation,
  simulationEvaluation,
  onRefreshVolcanoes,
  onToggleHazardLayer,
  onChangeHazardOpacity,
  onSetAllHazardLayers,
  onChangeWmsLayerName,
  onChangeDataSource,
  onTogglePickLocation,
  onSelectSimulatedLocation,
  onClearSimulatedLocation,
  onAskAssistantSimulation,
  onSelectVolcano,
  onSelectEarthquake,
  onSelectGroundMovement,
  onClose,
}: SidePanelProps) {
  if (!activeMenu) return null;

  const currentItem = MENU_ITEMS.find((item) => item.id === activeMenu);

  const HeaderIcon =
    activeMenu === "monitoring"
      ? Activity
      : activeMenu === "layers"
        ? Layers
        : Flame;

  const renderPanelContent = () => {
    switch (activeMenu) {
      case "monitoring":
        return (
          <MonitoringPanel
            volcanoes={volcanoes}
            summary={volcanoSummary}
            highlights={highlights}
            dashboard={dashboard}
            earthquakes={earthquakes}
            groundMovements={groundMovements}
            isLoading={isLoadingVolcanoes}
            isLoadingMultiHazard={isLoadingMultiHazard}
            error={volcanoError}
            onRefresh={onRefreshVolcanoes}
            onSelectVolcano={onSelectVolcano}
            onSelectEarthquake={onSelectEarthquake}
            onSelectGroundMovement={onSelectGroundMovement}
          />
        );
      case "layers":
        return (
          <HazardLayerPanel
            config={hazardLayers}
            onToggleLayer={onToggleHazardLayer}
            onChangeOpacity={onChangeHazardOpacity}
            onSetAllLayers={onSetAllHazardLayers}
            onChangeWmsLayerName={onChangeWmsLayerName}
          />
        );
      case "simulation":
        return (
          <SimulationPanel
            dataSource={dataSource}
            isLiteMode={isLiteMode}
            isPickLocationMode={isPickLocationMode}
            simulatedLocation={simulatedLocation}
            evaluation={simulationEvaluation}
            liveVolcanoCount={volcanoes.length}
            onChangeDataSource={onChangeDataSource}
            onTogglePickLocation={onTogglePickLocation}
            onSelectLocation={onSelectSimulatedLocation}
            onClearLocation={onClearSimulatedLocation}
            onAskAssistantSimulation={onAskAssistantSimulation}
          />
        );
    }
  };

  return (
    <LiquidGlassPreset
      className="pointer-events-auto max-h-[60dvh] w-full md:h-full md:max-h-full md:w-[356px]"
      contentClassName="flex h-full max-h-[60dvh] flex-col md:max-h-full"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-900/10 px-4 py-3 dark:border-white/[0.08]">
        <div className="flex min-w-0 items-center gap-2.5 pr-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-900/10 bg-slate-900/[0.04] text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200">
            <HeaderIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <Text className="truncate" variant="panelTitle">
              {currentItem?.label}
            </Text>
            <Text as="p" className="truncate" variant="caption">
              {currentItem?.description}
            </Text>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Panel"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-900/10 bg-slate-900/[0.04] text-slate-600 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
        {renderPanelContent()}
      </div>
    </LiquidGlassPreset>
  );
}