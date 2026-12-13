import type {
  CapFeedEntry,
  LiveEarthquakeItem,
  LiveGroundMovementItem,
  MagmaDashboardRektek,
  MagmaDashboardStatistics,
  MagmaVenItem,
  MagmaVonaItem,
} from "@/lib/magma-types";

export type ThemeMode = "dark" | "light";

export type DataSourceMode = "live" | "simulation";

export type LeftMenuId = "monitoring" | "layers" | "simulation";

export type MenuId = LeftMenuId | "safe-zone" | "news" | "assistant";

export type RightPanelMode = "inspector" | "assistant" | null;

export type WmsHazardLayerId = "krb-volcano" | "landslide" | "quake-tsunami";

export type HazardLayerId = WmsHazardLayerId | "var-radius";

export interface HazardLayerConfig {
  enabled: Record<HazardLayerId, boolean>;
  /** 15 - 100 (persen) */
  opacity: number;
  /** Nama layer GeoServer PVMBG (mis. stakeholder_pvmbg:Jabar_Zonasi) */
  wmsLayers: Record<WmsHazardLayerId, string>;
}

export const DEFAULT_HAZARD_LAYERS: HazardLayerConfig = {
  enabled: {
    "krb-volcano": false,
    landslide: false,
    "quake-tsunami": false,
    "var-radius": false,
  },
  opacity: 75,
  wmsLayers: {
    "krb-volcano": process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_VOLCANO || "",
    landslide: process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_LANDSLIDE || "",
    "quake-tsunami": process.env.NEXT_PUBLIC_MAGMA_WMS_LAYER_QUAKE || "",
  },
};

export interface MenuItem {
  id: MenuId;
  label: string;
  shortLabel: string;
  description: string;
  badge?: string;
}

export interface SelectedVolcano {
  code?: string;
  name: string;
  status: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  province?: string;
  elevation?: number;
}

export type SelectedHazard =
  | { kind: "volcano"; data: SelectedVolcano }
  | { kind: "earthquake"; data: LiveEarthquakeItem }
  | { kind: "ground-movement"; data: LiveGroundMovementItem };

export interface LiveDashboardPayload {
  syncedAt: string;
  syncedAtWib: string;
  periodDays: number;
  statistics: MagmaDashboardStatistics | null;
  rektek: MagmaDashboardRektek | null;
  latestVen: MagmaVenItem | null;
  latestVona: MagmaVonaItem | null;
}

export interface LiveCapFeedPayload {
  syncedAt: string;
  syncedAtWib: string;
  feedUpdated: string;
  entries: CapFeedEntry[];
  attribution: string;
  disclaimer: string;
}

export interface UserLocation {
  lat: number;
  lng: number;
}

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  /** Epoch ms waktu pesan dikirim / diterima */
  createdAt?: number;
  /** Total durasi thinking AI dalam milidetik */
  thinkingMs?: number;
}

export const VOLCANO_STATUS_META: Record<
  number,
  {
    label: string;
    shortLabel: string;
    hex: string;
    dotClass: string;
    badgeClass: string;
  }
> = {
  1: {
    label: "Level I (Normal)",
    shortLabel: "Normal",
    hex: "#10b981",
    dotClass: "bg-emerald-500",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  2: {
    label: "Level II (Waspada)",
    shortLabel: "Waspada",
    hex: "#facc15",
    dotClass: "bg-yellow-400",
    badgeClass:
      "border-yellow-500/30 bg-yellow-500/15 text-yellow-700 dark:text-yellow-300",
  },
  3: {
    label: "Level III (Siaga)",
    shortLabel: "Siaga",
    hex: "#f97316",
    dotClass: "bg-orange-500",
    badgeClass:
      "border-orange-500/30 bg-orange-500/15 text-orange-700 dark:text-orange-300",
  },
  4: {
    label: "Level IV (Awas)",
    shortLabel: "Awas",
    hex: "#ef4444",
    dotClass: "bg-red-600",
    badgeClass:
      "border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-300",
  },
};

export const MENU_ITEMS: MenuItem[] = [
  {
    id: "monitoring",
    label: "Monitoring MAGMA",
    shortLabel: "MON",
    description: "Status gunung api, gempa bumi & gerakan tanah",
  },
  {
    id: "layers",
    label: "Peta Paparan Bahaya",
    shortLabel: "MAP",
    description: "Overlay layer GeoServer WMS & radius KRB",
  },
  {
    id: "simulation",
    label: "Simulasi Geohazard",
    shortLabel: "SIM",
    description: "Pilih titik di peta & simulasikan paparan multi-bencana",
  },
  {
    id: "safe-zone",
    label: "Evaluasi Zona Aman",
    shortLabel: "SAFE",
    description: "Cek titik lokasi & profil risiko 4 dimensi PVMBG",
  },
  {
    id: "news",
    label: "Berita & Anti-Hoaks",
    shortLabel: "NEWS",
    description: "Laporan khusus & klarifikasi resmi PVMBG",
  },
  {
    id: "assistant",
    label: "AI Disaster Assistant",
    shortLabel: "AI",
    description: "Panduan mitigasi berbasis rekomendasi resmi MAGMA",
  },
];