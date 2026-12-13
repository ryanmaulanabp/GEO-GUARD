"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GlobeCanvas from "@/components/GlobeCanvas";
import type { GlobeMapHandle, ProjectionMode } from "@/components/GlobeMap";
import TopBar, { type ActiveTopPopover } from "@/components/layout/TopBar";
import SidePanel from "@/components/layout/SidePanel";
import DetailInspector from "@/components/layout/DetailInspector";
import CenterNewsPanel from "@/components/layout/CenterNewsPanel";
import SafeZonePopover from "@/components/layout/SafeZonePopover";
import MapToolbar, { type ThemeMode } from "@/components/layout/MapToolbar";
import MascotButton, { type MascotWhisperHint } from "@/components/layout/Mascot";
import type { SigaMood } from "@/components/ui/GeoMascot";
import { Text } from "@/components/ui/Text";
import {
  DEFAULT_HAZARD_LAYERS,
  type ChatMessage,
  type DataSourceMode,
  type HazardLayerConfig,
  type HazardLayerId,
  type LeftMenuId,
  type LiveCapFeedPayload,
  type LiveDashboardPayload,
  type RightPanelMode,
  type SelectedHazard,
  type SelectedVolcano,
  type UserLocation,
  type WmsHazardLayerId,
} from "@/components/types";
import {
  detectGraphicsCapability,
  type GraphicsCapability,
} from "@/lib/graphics-capability";
import { getIconFormat } from "@/lib/hazard-icons";
import {
  SIMULATION_HAZARDS,
  SIMULATION_VOLCANOES,
  evaluateSimulationLocation,
  haversineKm,
} from "@/lib/simulation-data";
import type { VolcanoRecord } from "@/lib/volcano-geometry";
import {
  formatWibTime,
  type LiveEarthquakeItem,
  type LiveEarthquakesPayload,
  type LiveGroundMovementItem,
  type LiveGroundMovementsPayload,
  type LiveHighlightsPayload,
  type LiveVolcanoItem,
  type LiveVolcanoesPayload,
  type VolcanoStatusSummary,
} from "@/lib/magma-types";

const AssistantDrawer = dynamic(
  () => import("@/components/layout/AssistantDrawer"),
  {
    ssr: false,
    loading: () => (
      <div className="pointer-events-auto flex h-full max-h-[60dvh] w-full items-center justify-center rounded-3xl border border-slate-900/10 bg-white/80 px-4 text-xs text-slate-600 dark:border-white/15 dark:bg-zinc-900/90 dark:text-zinc-300 md:max-h-full md:w-[368px]">
        Memuat AI Assistant...
      </div>
    ),
  },
);

const THEME_STORAGE_KEY = "geoguard-theme";
const PROJECTION_STORAGE_KEY = "geoguard-projection";
const CHAT_STORAGE_KEY = "geoguard-assistant-chat";
const MAX_STORED_MESSAGES = 80;

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "Halo! Saya dapat membantu merangkum status gunung api, gempa bumi, gerakan tanah, evaluasi zona aman, serta klarifikasi resmi PVMBG. Apa yang ingin Anda ketahui?",
  },
];

function safeGetStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Abaikan jika browser memblokir akses localStorage
  }
}

function loadStoredChatMessages(): ChatMessage[] {
  const raw = safeGetStorage(CHAT_STORAGE_KEY);
  if (!raw) return INITIAL_MESSAGES;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_MESSAGES;
    const valid: ChatMessage[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const candidate = item as Record<string, unknown>;
      if (
        typeof candidate.id !== "string" ||
        (candidate.role !== "user" && candidate.role !== "assistant") ||
        typeof candidate.content !== "string" ||
        candidate.content.trim().length === 0
      ) {
        continue;
      }

      const msg: ChatMessage = {
        id: candidate.id,
        role: candidate.role,
        content: candidate.content,
      };
      if (
        typeof candidate.createdAt === "number" &&
        Number.isFinite(candidate.createdAt)
      ) {
        msg.createdAt = candidate.createdAt;
      }
      if (
        typeof candidate.thinkingMs === "number" &&
        Number.isFinite(candidate.thinkingMs)
      ) {
        msg.thinkingMs = candidate.thinkingMs;
      }
      valid.push(msg);
    }

    return valid.length > 0
      ? valid.slice(-MAX_STORED_MESSAGES)
      : INITIAL_MESSAGES;
  } catch {
    return INITIAL_MESSAGES;
  }
}

function saveStoredChatMessages(messages: ChatMessage[]): void {
  safeSetStorage(
    CHAT_STORAGE_KEY,
    JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)),
  );
}

function isCompactViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth < 1280;
}

export default function AppShell() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [capability, setCapability] = useState<GraphicsCapability | null>(null);
  const [dismissedLiteNotice, setDismissedLiteNotice] = useState(false);
  const [isMapInteracting, setIsMapInteracting] = useState(false);

  // State 3 Zona + Evaluasi Zona Aman + Hazard Layers
  const [leftMenu, setLeftMenu] = useState<LeftMenuId | null>(null);
  const [rightPanel, setRightPanel] = useState<RightPanelMode>(null);
  const [isNewsOpen, setIsNewsOpen] = useState(false);
  const [isSafeZoneOpen, setIsSafeZoneOpen] = useState(false);
  const [activeTopPopover, setActiveTopPopover] =
    useState<ActiveTopPopover>(null);
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const [hazardLayers, setHazardLayers] = useState<HazardLayerConfig>(
    DEFAULT_HAZARD_LAYERS,
  );

  // State Simulasi Geohazard (Real API vs Sampel Lengkap + Pick Location)
  const [dataSource, setDataSource] = useState<DataSourceMode>("live");
  const [isPickLocationMode, setIsPickLocationMode] = useState(false);
  const [simulatedLocation, setSimulatedLocation] =
    useState<UserLocation | null>(null);

  // State Data Live MAGMA v2 Multi-Bencana
  const [volcanoes, setVolcanoes] = useState<LiveVolcanoItem[]>([]);
  const [volcanoSummary, setVolcanoSummary] = useState<VolcanoStatusSummary>({
    level1: 0,
    level2: 0,
    level3: 0,
    level4: 0,
  });
  const [highlights, setHighlights] = useState<LiveHighlightsPayload | null>(
    null,
  );
  const [dashboard, setDashboard] = useState<LiveDashboardPayload | null>(null);
  const [earthquakes, setEarthquakes] = useState<LiveEarthquakeItem[]>([]);
  const [groundMovements, setGroundMovements] = useState<
    LiveGroundMovementItem[]
  >([]);
  const [capFeed, setCapFeed] = useState<LiveCapFeedPayload | null>(null);

  const [isLoadingVolcanoes, setIsLoadingVolcanoes] = useState(true);
  const [isLoadingMultiHazard, setIsLoadingMultiHazard] = useState(true);
  const [volcanoError, setVolcanoError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");

  // State Detail Multi-Bencana & AI Assistant
  const [selectedHazard, setSelectedHazard] = useState<SelectedHazard | null>(
    null,
  );
  const [chatMessages, setChatMessages] =
    useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [thinkingStartedAt, setThinkingStartedAt] = useState<number | null>(
    null,
  );

  const chatMessagesRef = useRef<ChatMessage[]>(INITIAL_MESSAGES);

  const [projection, setProjection] = useState<ProjectionMode>("globe");
  const [isLocating, setIsLocating] = useState(false);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);

  const mapHandleRef = useRef<GlobeMapHandle | null>(null);

  useEffect(() => {
    const cap = detectGraphicsCapability();
    document.documentElement.dataset.perfMode = cap.perfMode;

    const savedTheme = safeGetStorage(THEME_STORAGE_KEY);
    const initialTheme: ThemeMode =
      savedTheme === "light" || savedTheme === "dark" ? savedTheme : "dark";
    document.documentElement.classList.toggle("dark", initialTheme === "dark");
    setTheme(initialTheme);

    if (cap.perfMode === "lite") {
      setProjection("mercator");
    } else {
      const savedProjection = safeGetStorage(PROJECTION_STORAGE_KEY);
      if (savedProjection === "globe" || savedProjection === "mercator") {
        setProjection(savedProjection);
      }
    }

    setCapability(cap);
  }, []);

  useEffect(() => {
    const restored = loadStoredChatMessages();
    chatMessagesRef.current = restored;
    setChatMessages(restored);
  }, []);

  useEffect(() => {
    if (!isPickLocationMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsPickLocationMode(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPickLocationMode]);

  const fetchLiveMagmaData = useCallback(async (signal?: AbortSignal) => {
    setIsLoadingVolcanoes(true);
    setIsLoadingMultiHazard(true);
    setVolcanoError(null);

    try {
      const [volRes, hiRes, eqRes, gmRes, dashRes, capRes] =
        await Promise.allSettled([
          fetch("/api/magma/volcanoes", { signal }),
          fetch("/api/magma/highlights", { signal }),
          fetch("/api/magma/earthquakes?page=1", { signal }),
          fetch("/api/magma/ground-movement?page=1", { signal }),
          fetch("/api/magma/dashboard?period=1", { signal }),
          fetch("/api/magma/cap", { signal }),
        ]);

      if (signal?.aborted) return;

      let resolvedSyncedAt: string | null = null;

      if (volRes.status === "fulfilled") {
        const volJson = await volRes.value.json();
        if (!volRes.value.ok) {
          setVolcanoError(volJson?.error || "Gagal sinkronisasi data MAGMA");
        } else {
          const payload = volJson as LiveVolcanoesPayload;
          setVolcanoes(payload.volcanoes ?? []);
          setVolcanoSummary(payload.summary);
          resolvedSyncedAt = payload.syncedAtWib || resolvedSyncedAt;
        }
      } else {
        setVolcanoError("Gagal menghubungi server MAGMA.");
      }

      if (hiRes.status === "fulfilled" && hiRes.value.ok) {
        const hiJson = (await hiRes.value.json()) as LiveHighlightsPayload;
        setHighlights(hiJson);
        resolvedSyncedAt = resolvedSyncedAt || hiJson.syncedAtWib || null;
      }

      if (eqRes.status === "fulfilled" && eqRes.value.ok) {
        const eqJson = (await eqRes.value.json()) as LiveEarthquakesPayload;
        setEarthquakes(eqJson.data ?? []);
        resolvedSyncedAt = resolvedSyncedAt || eqJson.syncedAtWib || null;
      }

      if (gmRes.status === "fulfilled" && gmRes.value.ok) {
        const gmJson = (await gmRes.value.json()) as LiveGroundMovementsPayload;
        setGroundMovements(gmJson.data ?? []);
        resolvedSyncedAt = resolvedSyncedAt || gmJson.syncedAtWib || null;
      }

      if (dashRes.status === "fulfilled" && dashRes.value.ok) {
        const dashJson = (await dashRes.value.json()) as LiveDashboardPayload;
        setDashboard(dashJson);
        resolvedSyncedAt = resolvedSyncedAt || dashJson.syncedAtWib || null;
      }

      if (capRes.status === "fulfilled" && capRes.value.ok) {
        const capJson = (await capRes.value.json()) as LiveCapFeedPayload;
        setCapFeed(capJson);
        resolvedSyncedAt = resolvedSyncedAt || capJson.syncedAtWib || null;
      }

      setLastSyncedAt(resolvedSyncedAt || formatWibTime(new Date()));
    } catch (err) {
      if (signal?.aborted) return;
      setVolcanoError(
        err instanceof Error ? err.message : "Gagal memuat data live MAGMA",
      );
    } finally {
      if (!signal?.aborted) {
        setLastSyncedAt((prev) => prev || formatWibTime(new Date()));
        setIsLoadingVolcanoes(false);
        setIsLoadingMultiHazard(false);
      }
    }
  }, []);

  // Sinkronisasi penuh setiap 5 menit
  useEffect(() => {
    const controller = new AbortController();
    fetchLiveMagmaData(controller.signal);

    const interval = setInterval(() => {
      fetchLiveMagmaData();
    }, 5 * 60 * 1000);

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [fetchLiveMagmaData]);

  // Polling aman CAP Feed setiap 60 detik (cache server 45 detik)
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/magma/cap");
        if (res.ok) {
          setCapFeed((await res.json()) as LiveCapFeedPayload);
        }
      } catch {
        // Abaikan error sementara saat polling background
      }
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  const isLiteMode = capability?.perfMode === "lite";

  // Dataset aktif sesuai pilihan sumber data (Real API vs Sampel Lengkap)
  const activeVolcanoes: VolcanoRecord[] = useMemo(
    () => (dataSource === "simulation" ? SIMULATION_VOLCANOES : volcanoes),
    [dataSource, volcanoes],
  );

  const activeLiveEarthquakes = useMemo(
    () => (dataSource === "live" ? earthquakes : []),
    [dataSource, earthquakes],
  );

  const activeLiveGroundMovements = useMemo(
    () => (dataSource === "live" ? groundMovements : []),
    [dataSource, groundMovements],
  );

  const activeSimulationHazards = useMemo(
    () => (dataSource === "simulation" ? SIMULATION_HAZARDS : []),
    [dataSource],
  );

  const simulationEvaluation = useMemo(
    () =>
      evaluateSimulationLocation(
        simulatedLocation,
        activeVolcanoes,
        activeSimulationHazards,
        dataSource,
        getIconFormat(Boolean(isLiteMode)),
      ),
    [
      simulatedLocation,
      activeVolcanoes,
      activeSimulationHazards,
      dataSource,
      isLiteMode,
    ],
  );

  const selectedVolcano: SelectedVolcano | null =
    selectedHazard?.kind === "volcano" ? selectedHazard.data : null;

  const mascotMood: SigaMood = useMemo(() => {
    if (isAiLoading) return "thinking";
    if (
      dataSource === "simulation" &&
      (simulationEvaluation?.zone === "hazard" ||
        simulationEvaluation?.zone === "advisory")
    ) {
      return "alert";
    }
    if (activeVolcanoes.some((v) => v.status >= 3)) return "alert";
    return "standby";
  }, [isAiLoading, dataSource, simulationEvaluation, activeVolcanoes]);

  const mascotHint: MascotWhisperHint = useMemo(() => {
    const refPoint =
      (dataSource === "simulation" ? simulatedLocation : null) ?? userLocation;

    if (refPoint && activeVolcanoes.length > 0) {
      const elevated = activeVolcanoes
        .filter((v) => v.status >= 2)
        .map((v) => ({
          volcano: v,
          distanceKm: haversineKm(refPoint.lat, refPoint.lng, v.lat, v.lng),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm)[0];

      if (elevated) {
        const lvl =
          elevated.volcano.status === 4
            ? "Level IV (Awas)"
            : elevated.volcano.status === 3
              ? "Level III (Siaga)"
              : "Level II (Waspada)";
        return {
          badge: lvl,
          dotClass:
            elevated.volcano.status >= 3 ? "bg-amber-500" : "bg-yellow-500",
          message: `G. ${elevated.volcano.name} berjarak ~${Math.round(elevated.distanceKm)} km dari lokasi ${dataSource === "simulation" && simulatedLocation ? "simulasi" : "Anda"}. Klik maskot untuk tanya statusnya.`,
        };
      }
    }

    return {
      badge: "Siap Membantu",
      dotClass: "bg-emerald-500",
      message:
        "Tanyakan status gunung api PVMBG, zona aman, atau cek klarifikasi hoaks terbaru.",
    };
  }, [dataSource, simulatedLocation, userLocation, activeVolcanoes]);

  const handleLocateMe = useCallback(() => {
    mapHandleRef.current?.locateMe();
  }, []);

  const handleToggleHazardLayer = useCallback((id: HazardLayerId) => {
    setHazardLayers((prev) => ({
      ...prev,
      enabled: {
        ...prev.enabled,
        [id]: !prev.enabled[id],
      },
    }));
  }, []);

  const handleChangeHazardOpacity = useCallback((opacity: number) => {
    setHazardLayers((prev) => ({ ...prev, opacity }));
  }, []);

  const handleSetAllHazardLayers = useCallback((enabled: boolean) => {
    setHazardLayers((prev) => ({
      ...prev,
      enabled: {
        "krb-volcano": enabled,
        landslide: enabled,
        "quake-tsunami": enabled,
        "var-radius": enabled,
      },
    }));
  }, []);

  const handleChangeWmsLayerName = useCallback(
    (id: WmsHazardLayerId, layerName: string) => {
      setHazardLayers((prev) => ({
        ...prev,
        wmsLayers: {
          ...prev.wmsLayers,
          [id]: layerName,
        },
      }));
    },
    [],
  );

  const handleChangeTopPopover = useCallback(
    (next: ActiveTopPopover) => {
      setActiveTopPopover(next);
      if (next) {
        setRightPanel(null);
        setIsNewsOpen(false);
        setIsSafeZoneOpen(false);
        setIsLegendOpen(false);
        if (isLiteMode || isCompactViewport()) {
          setLeftMenu(null);
          setIsPickLocationMode(false);
        }
      }
    },
    [isLiteMode],
  );

  const handleChangeLegendOpen = useCallback(
    (open: boolean) => {
      setIsLegendOpen(open);
      if (open) {
        setActiveTopPopover(null);
        setIsNewsOpen(false);
        setIsSafeZoneOpen(false);
        setLeftMenu(null);
        setIsPickLocationMode(false);
        if (isLiteMode || isCompactViewport()) {
          setRightPanel(null);
        }
      }
    },
    [isLiteMode],
  );

  const handleToggleLeftMenu = useCallback(
    (id: LeftMenuId) => {
      setActiveTopPopover(null);
      setIsNewsOpen(false);
      setIsSafeZoneOpen(false);
      setIsLegendOpen(false);
      setLeftMenu((prev) => {
        const next = prev === id ? null : id;
        if (next !== "simulation") {
          setIsPickLocationMode(false);
        }
        if (next && (isLiteMode || isCompactViewport())) {
          setRightPanel(null);
        }
        return next;
      });
    },
    [isLiteMode],
  );

  const handleToggleNews = useCallback(() => {
    setActiveTopPopover(null);
    setIsLegendOpen(false);
    setIsPickLocationMode(false);
    setIsNewsOpen((prev) => {
      const next = !prev;
      if (next) {
        setLeftMenu(null);
        setRightPanel(null);
        setIsSafeZoneOpen(false);
      }
      return next;
    });
  }, []);

  const handleOpenSafeZone = useCallback(() => {
    setActiveTopPopover(null);
    setIsLegendOpen(false);
    setIsNewsOpen(false);
    setIsPickLocationMode(false);
    setIsSafeZoneOpen(true);
    setLeftMenu(null);
    setRightPanel(null);
    mapHandleRef.current?.locateMe();
  }, []);

  const handleToggleAssistant = useCallback(() => {
    setActiveTopPopover(null);
    setIsLegendOpen(false);
    setIsNewsOpen(false);
    setIsSafeZoneOpen(false);
    setIsPickLocationMode(false);
    setRightPanel((prev) => {
      const next: RightPanelMode = prev === "assistant" ? null : "assistant";
      if (next && (isLiteMode || isCompactViewport())) {
        setLeftMenu(null);
      }
      return next;
    });
  }, [isLiteMode]);

  const handleClearChat = useCallback(() => {
    if (isAiLoading) return;
    chatMessagesRef.current = INITIAL_MESSAGES;
    setChatMessages(INITIAL_MESSAGES);
    try {
      window.localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // Abaikan
    }
  }, [isAiLoading]);

  const handleSendChatMessage = useCallback(
    async (text: string, overrideVolcano?: SelectedVolcano | null) => {
      const clean = text.trim();
      if (!clean || isAiLoading) return;

      if (clean.toLowerCase() === "/clear") {
        handleClearChat();
        return;
      }

      const startedAt = Date.now();
      const userMessage: ChatMessage = {
        id: `u-${startedAt}`,
        role: "user",
        content: clean,
        createdAt: startedAt,
      };

      const nextMessages = [...chatMessagesRef.current, userMessage].slice(
        -MAX_STORED_MESSAGES,
      );
      chatMessagesRef.current = nextMessages;
      saveStoredChatMessages(nextMessages);
      setChatMessages(nextMessages);
      setIsAiLoading(true);
      setThinkingStartedAt(startedAt);

      const activeContext =
        overrideVolcano !== undefined ? overrideVolcano : selectedVolcano;

      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextMessages.map(({ role, content }) => ({
              role,
              content,
            })),
            contextVolcano: activeContext
              ? {
                  code: activeContext.code,
                  name: activeContext.name,
                  status: activeContext.status,
                }
              : null,
            userLocation: simulatedLocation ?? userLocation,
          }),
        });

        const data = (await res.json()) as { reply?: string; error?: string };
        if (!res.ok || !data.reply) {
          throw new Error(data.error || "Gagal mendapatkan jawaban dari AI.");
        }

        const finishedAt = Date.now();
        const replyMessage: ChatMessage = {
          id: `a-${finishedAt}`,
          role: "assistant",
          content: data.reply,
          createdAt: finishedAt,
          thinkingMs: Math.max(100, finishedAt - startedAt),
        };
        const withReply = [...chatMessagesRef.current, replyMessage].slice(
          -MAX_STORED_MESSAGES,
        );
        chatMessagesRef.current = withReply;
        saveStoredChatMessages(withReply);
        setChatMessages(withReply);
      } catch (err) {
        const finishedAt = Date.now();
        const errMsg =
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat menghubungi layanan AI.";
        const errMessage: ChatMessage = {
          id: `err-${finishedAt}`,
          role: "assistant",
          content: `Maaf, saya belum bisa memproses pertanyaan tersebut.\n${errMsg}`,
          createdAt: finishedAt,
          thinkingMs: Math.max(100, finishedAt - startedAt),
        };
        const withErr = [...chatMessagesRef.current, errMessage].slice(
          -MAX_STORED_MESSAGES,
        );
        chatMessagesRef.current = withErr;
        saveStoredChatMessages(withErr);
        setChatMessages(withErr);
      } finally {
        setIsAiLoading(false);
        setThinkingStartedAt(null);
      }
    },
    [
      isAiLoading,
      selectedVolcano,
      simulatedLocation,
      userLocation,
      handleClearChat,
    ],
  );

  const handleAskAboutVolcano = useCallback(
    (volcano: SelectedVolcano) => {
      setSelectedHazard({ kind: "volcano", data: volcano });
      setActiveTopPopover(null);
      setIsLegendOpen(false);
      setIsNewsOpen(false);
      setIsSafeZoneOpen(false);
      setIsPickLocationMode(false);
      setRightPanel("assistant");
      if (isLiteMode || isCompactViewport()) {
        setLeftMenu(null);
      }
      void handleSendChatMessage(
        `Ringkaskan status terkini dan rekomendasi resmi untuk G. ${volcano.name}.`,
        volcano,
      );
    },
    [handleSendChatMessage, isLiteMode],
  );

  const handleAskAssistantPrompt = useCallback(
    (promptText: string) => {
      setActiveTopPopover(null);
      setIsLegendOpen(false);
      setIsNewsOpen(false);
      setIsSafeZoneOpen(false);
      setIsPickLocationMode(false);
      setRightPanel("assistant");
      if (isLiteMode || isCompactViewport()) {
        setLeftMenu(null);
      }
      void handleSendChatMessage(promptText);
    },
    [handleSendChatMessage, isLiteMode],
  );

  const handlePickSimulatedLocation = useCallback((coords: UserLocation) => {
    setSimulatedLocation(coords);
    setIsPickLocationMode(false);
  }, []);

  const handleClearSimulatedLocation = useCallback(() => {
    setSimulatedLocation(null);
    setIsPickLocationMode(false);
  }, []);

  const handleAskAssistantSimulation = useCallback(() => {
    if (!simulatedLocation || !simulationEvaluation) return;
    const threats = simulationEvaluation.exposures
      .slice(0, 3)
      .map(
        (item) =>
          `${item.title} (${item.severityLabel}, jarak ${item.distanceKm.toFixed(1)} km)`,
      )
      .join("; ");

    const promptText = `Saya sedang mensimulasikan berada di koordinat ${simulatedLocation.lat.toFixed(3)}, ${simulatedLocation.lng.toFixed(3)} (${simulationEvaluation.zoneLabel} — ${simulationEvaluation.headline}) menggunakan ${dataSource === "simulation" ? "dataset simulasi lengkap" : "data live MAGMA"}. Ancaman terdekat: ${threats || "tidak ada ancaman langsung"}. Jelaskan gambaran risiko dan langkah mitigasi evakuasi yang harus dilakukan.`;

    handleAskAssistantPrompt(promptText);
  }, [
    simulatedLocation,
    simulationEvaluation,
    dataSource,
    handleAskAssistantPrompt,
  ]);

  const handleSetTheme = useCallback((nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    safeSetStorage(THEME_STORAGE_KEY, nextTheme);
  }, []);

  const handleMapReady = useCallback((handle: GlobeMapHandle) => {
    mapHandleRef.current = handle;
  }, []);

  const openInspectorFor = useCallback(
    (hazard: SelectedHazard) => {
      setSelectedHazard(hazard);
      setActiveTopPopover(null);
      setIsLegendOpen(false);
      setIsNewsOpen(false);
      setIsSafeZoneOpen(false);
      setRightPanel("inspector");
      if (isLiteMode || isCompactViewport()) {
        setLeftMenu(null);
      }
    },
    [isLiteMode],
  );

  const handleSelectVolcano = useCallback(
    (volcano: SelectedVolcano) => {
      openInspectorFor({ kind: "volcano", data: volcano });
    },
    [openInspectorFor],
  );

  const handleSelectEarthquake = useCallback(
    (earthquake: LiveEarthquakeItem) => {
      openInspectorFor({ kind: "earthquake", data: earthquake });
    },
    [openInspectorFor],
  );

  const handleSelectGroundMovement = useCallback(
    (groundMovement: LiveGroundMovementItem) => {
      openInspectorFor({ kind: "ground-movement", data: groundMovement });
    },
    [openInspectorFor],
  );

  const handleUserLocationChange = useCallback((coords: UserLocation) => {
    setUserLocation(coords);
  }, []);

  const handleSelectSearchLocation = useCallback(
    (coords: UserLocation) => {
      setUserLocation(coords);
      setActiveTopPopover(null);
      setIsLegendOpen(false);
      setIsNewsOpen(false);
      setIsSafeZoneOpen(true);
      setLeftMenu(null);
      setRightPanel(null);
    },
    [],
  );

  if (!capability) {
    return (
      <main className="flex h-dvh w-screen items-center justify-center bg-slate-100 dark:bg-zinc-950">
        <Text variant="caption">Menyiapkan GeoGuard...</Text>
      </main>
    );
  }

  const activeProjection: ProjectionMode = isLiteMode ? "mercator" : projection;

  const handleChangeProjection = (mode: ProjectionMode) => {
    if (isLiteMode && mode === "globe") return;
    setProjection(mode);
    safeSetStorage(PROJECTION_STORAGE_KEY, mode);
  };

  const activeLiveVolcano =
    dataSource === "live" && selectedVolcano
      ? (volcanoes.find(
          (v) =>
            selectedVolcano.code &&
            v.code.toUpperCase() === selectedVolcano.code.toUpperCase(),
        ) ?? null)
      : null;

  return (
    <main className="relative h-dvh w-screen overflow-hidden">
      {/* Peta Full-Bleed 100% Layar */}
      <GlobeCanvas
        perfMode={capability.perfMode}
        webglSupported={capability.webglSupported}
        projection={activeProjection}
        theme={theme}
        volcanoes={activeVolcanoes}
        earthquakes={activeLiveEarthquakes}
        groundMovements={activeLiveGroundMovements}
        selectedHazard={rightPanel ? selectedHazard : null}
        hazardLayers={hazardLayers}
        isPickLocationMode={isPickLocationMode}
        simulatedLocation={simulatedLocation}
        simulatedZone={simulationEvaluation?.zone ?? "safe"}
        simulationHazards={activeSimulationHazards}
        onPickLocation={handlePickSimulatedLocation}
        onSelectVolcano={handleSelectVolcano}
        onSelectEarthquake={handleSelectEarthquake}
        onSelectGroundMovement={handleSelectGroundMovement}
        onUserLocationChange={handleUserLocationChange}
        onLocateStatusChange={setIsLocating}
        onInteractionChange={setIsMapInteracting}
        onReady={handleMapReady}
      />

      {/* Lapisan HUD Melayang */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between p-3 md:p-4">
        <div className="space-y-2">
          <TopBar
            theme={theme}
            isLiteMode={isLiteMode}
            projection={activeProjection}
            activeLeftMenu={leftMenu}
            isNewsOpen={isNewsOpen}
            activePopover={activeTopPopover}
            dataSource={dataSource}
            lastSyncedAt={lastSyncedAt}
            userLocation={userLocation}
            volcanoes={activeVolcanoes}
            capFeed={capFeed}
            onSelectLeftMenu={handleToggleLeftMenu}
            onToggleNews={handleToggleNews}
            onChangeActivePopover={handleChangeTopPopover}
            onSetTheme={handleSetTheme}
            onChangeProjection={handleChangeProjection}
            onSelectSearchVolcano={handleSelectVolcano}
            onSelectSearchLocation={handleSelectSearchLocation}
            onLocateMe={handleLocateMe}
          />

          {isPickLocationMode && (
            <div className="pointer-events-auto mx-auto flex w-fit max-w-full items-center gap-3 rounded-full border border-sky-500/45 bg-sky-50/95 px-3.5 py-1.5 text-[11px] text-sky-950 shadow-md dark:border-sky-400/40 dark:bg-zinc-900/95 dark:text-sky-200">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-sky-500" />
              <span className="truncate">
                <strong>Pilih Lokasi Simulasi:</strong> Klik titik mana saja di
                wilayah Indonesia pada peta.
              </span>
              <button
                type="button"
                onClick={() => setIsPickLocationMode(false)}
                className="shrink-0 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold hover:bg-sky-500/25"
              >
                Batal
              </button>
            </div>
          )}

          {isLiteMode && !dismissedLiteNotice && (
            <div className="pointer-events-auto mx-auto flex w-fit max-w-full items-center gap-3 rounded-full border border-amber-500/40 bg-amber-50/95 px-3.5 py-1 text-[11px] text-amber-950 dark:border-amber-400/30 dark:bg-zinc-900/95 dark:text-amber-200">
              <span className="truncate">
                <strong>Mode Ringan aktif:</strong> Akselerasi GPU nonaktif,
                peta berjalan dalam mode 2D tanpa efek kaca.
              </span>
              <button
                type="button"
                onClick={() => setDismissedLiteNotice(true)}
                aria-label="Tutup pemberitahuan"
                className="shrink-0 font-semibold hover:opacity-75"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        {/* Tengah: Berita Tengah ATAU Zona Kiri + Zona Kanan */}
        <div className="my-2.5 flex min-h-0 flex-1 items-end gap-3 md:items-stretch">
          {isNewsOpen ? (
            <CenterNewsPanel
              isOpen={isNewsOpen}
              onClose={() => setIsNewsOpen(false)}
            />
          ) : (
            <>
              {leftMenu && (
                <div className="flex min-h-0 w-full items-end md:w-auto md:items-stretch">
                  <SidePanel
                    activeMenu={leftMenu}
                    hazardLayers={hazardLayers}
                    volcanoes={volcanoes}
                    volcanoSummary={volcanoSummary}
                    highlights={highlights}
                    dashboard={dashboard}
                    earthquakes={earthquakes}
                    groundMovements={groundMovements}
                    isLoadingVolcanoes={isLoadingVolcanoes}
                    isLoadingMultiHazard={isLoadingMultiHazard}
                    volcanoError={volcanoError}
                    dataSource={dataSource}
                    isLiteMode={isLiteMode}
                    isPickLocationMode={isPickLocationMode}
                    simulatedLocation={simulatedLocation}
                    simulationEvaluation={simulationEvaluation}
                    onRefreshVolcanoes={() => fetchLiveMagmaData()}
                    onToggleHazardLayer={handleToggleHazardLayer}
                    onChangeHazardOpacity={handleChangeHazardOpacity}
                    onSetAllHazardLayers={handleSetAllHazardLayers}
                    onChangeWmsLayerName={handleChangeWmsLayerName}
                    onChangeDataSource={setDataSource}
                    onTogglePickLocation={() =>
                      setIsPickLocationMode((prev) => !prev)
                    }
                    onSelectSimulatedLocation={handlePickSimulatedLocation}
                    onClearSimulatedLocation={handleClearSimulatedLocation}
                    onAskAssistantSimulation={handleAskAssistantSimulation}
                    onSelectVolcano={handleSelectVolcano}
                    onSelectEarthquake={handleSelectEarthquake}
                    onSelectGroundMovement={handleSelectGroundMovement}
                    onClose={() => {
                      setLeftMenu(null);
                      setIsPickLocationMode(false);
                    }}
                  />
                </div>
              )}

              {rightPanel && (
                <div className="ml-auto flex min-h-0 w-full items-end justify-end md:w-auto md:items-stretch">
                  {rightPanel === "inspector" ? (
                    <DetailInspector
                      selectedHazard={selectedHazard}
                      liveVolcano={activeLiveVolcano}
                      volcanoes={volcanoes}
                      isOpen
                      onAskAssistantVolcano={handleAskAboutVolcano}
                      onAskAssistantPrompt={handleAskAssistantPrompt}
                      onClose={() => setRightPanel(null)}
                    />
                  ) : (
                    <AssistantDrawer
                      isOpen
                      messages={chatMessages}
                      contextVolcano={selectedVolcano}
                      isLoading={isAiLoading}
                      thinkingStartedAt={thinkingStartedAt}
                      theme={theme}
                      use3DMascot={
                        !isLiteMode && Boolean(capability?.webglSupported)
                      }
                      onSendMessage={handleSendChatMessage}
                      onClearChat={handleClearChat}
                      onClose={() => setRightPanel(null)}
                    />
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Bawah: Kiri (MapToolbar), Tengah (Cek Zona Aman), Kanan (Maskot) */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div className="flex justify-start">
            <MapToolbar
              isLocating={isLocating}
              isLiteMode={isLiteMode}
              hazardLayers={hazardLayers}
              isLegendOpen={isLegendOpen}
              onChangeLegendOpen={handleChangeLegendOpen}
              onZoomIn={() => mapHandleRef.current?.zoomIn()}
              onZoomOut={() => mapHandleRef.current?.zoomOut()}
              onLocateMe={handleLocateMe}
            />
          </div>

          <div className="flex justify-center">
            <SafeZonePopover
              isOpen={isSafeZoneOpen}
              userLocation={userLocation}
              volcanoes={activeVolcanoes}
              isLocating={isLocating}
              isLiteMode={isLiteMode}
              onOpen={handleOpenSafeZone}
              onClose={() => setIsSafeZoneOpen(false)}
              onRetryLocate={handleLocateMe}
            />
          </div>

          <div className="flex justify-end">
            <MascotButton
              isOpen={rightPanel === "assistant"}
              isRightPanelOpen={rightPanel !== null}
              isCenterPanelOpen={isNewsOpen}
              isSafeZoneOpen={isSafeZoneOpen}
              isAiLoading={isAiLoading}
              mood={mascotMood}
              theme={theme}
              use3DMascot={!isLiteMode && Boolean(capability?.webglSupported)}
              pause3DMascot={isMapInteracting}
              hint={mascotHint}
              onClick={handleToggleAssistant}
            />
          </div>
        </div>
      </div>
    </main>
  );
}