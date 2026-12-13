"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  SigaMascot,
  type SigaGesture,
  type SigaMood,
} from "@/components/ui/GeoMascot";
import { createSigaDroidRig, MOOD_HEX } from "@/components/ui/Mascot3dCore";

const IDLE_FRAME_INTERVAL_MS = 45;
const POINTER_ACTIVE_WINDOW_MS = 1400;

export function SigaMascot3D({
  mood = "standby",
  gesture = "idle",
  gestureNonce = 0,
  theme = "dark",
  paused = false,
  width = 132,
  height = 144,
  cameraZ = 5.45,
  className = "",
  onReady,
}: {
  mood?: SigaMood;
  gesture?: SigaGesture;
  gestureNonce?: number;
  theme?: "light" | "dark";
  paused?: boolean;
  width?: number;
  height?: number;
  cameraZ?: number;
  className?: string;
  onReady?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const moodRef = useRef<SigaMood>(mood);
  const gestureRef = useRef<SigaGesture>(gesture);
  const onReadyRef = useRef(onReady);
  const themeRef = useRef<"light" | "dark">(theme);
  const pausedRef = useRef<boolean>(paused);
  const resumeFnRef = useRef<(() => void) | null>(null);
  const lastActiveMsRef = useRef<number>(0);

  useEffect(() => {
    moodRef.current = mood;
    gestureRef.current = gesture;
    onReadyRef.current = onReady;
    themeRef.current = theme;
    lastActiveMsRef.current = performance.now();
  }, [mood, gesture, onReady, theme]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) {
      lastActiveMsRef.current = performance.now();
      resumeFnRef.current?.();
    }
  }, [paused]);

  const gestureStartMsRef = useRef<number>(0);
  useEffect(() => {
    gestureStartMsRef.current = performance.now();
    lastActiveMsRef.current = performance.now();
  }, [gesture, gestureNonce]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      const nativeDpr = window.devicePixelRatio || 1;
      renderer = new THREE.WebGLRenderer({
        antialias: nativeDpr < 1.5,
        alpha: true,
        preserveDrawingBuffer: false,
        powerPreference: "low-power",
      });
    } catch {
      queueMicrotask(() => {
        setWebglFailed(true);
        onReadyRef.current?.();
      });
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.backgroundColor = "transparent";
    canvas.style.pointerEvents = "none";

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    const scene = new THREE.Scene();
    scene.background = null;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 0.08, cameraZ);

    // 3 lampu efisien (Hemisphere + Key + Rim) menggantikan 6 lampu termasuk PointLight
    const isLightInit = themeRef.current === "light";
    const hemiLight = new THREE.HemisphereLight(
      0xf0f9ff,
      isLightInit ? 0xcbd5e1 : 0x334155,
      isLightInit ? 2.15 : 2.35,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      0xffffff,
      isLightInit ? 2.45 : 2.95,
    );
    keyLight.position.set(2.4, 3.8, 5.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      MOOD_HEX[moodRef.current],
      isLightInit ? 1.65 : 2.6,
    );
    rimLight.position.set(-2.4, 2.2, -2.5);
    scene.add(rimLight);

    const rig = createSigaDroidRig(
      moodRef.current,
      themeRef.current,
      reducedMotion,
    );
    scene.add(rig.root);

    const targetRot = { x: 0, y: 0 };
    const currentRot = { x: 0, y: 0 };
    const centerCache = {
      cx: width / 2,
      cy: height / 2,
      vw: Math.max(window.innerWidth * 0.45, 260),
      vh: Math.max(window.innerHeight * 0.45, 220),
    };

    const refreshBounds = () => {
      const rect = container.getBoundingClientRect();
      centerCache.cx = rect.left + rect.width / 2;
      centerCache.cy = rect.top + rect.height / 2;
      centerCache.vw = Math.max(window.innerWidth * 0.45, 260);
      centerCache.vh = Math.max(window.innerHeight * 0.45, 220);
    };
    refreshBounds();

    const boundsRo = new ResizeObserver(refreshBounds);
    boundsRo.observe(container);
    window.addEventListener("resize", refreshBounds, { passive: true });

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion || pausedRef.current || document.hidden) return;
      const dx = (e.clientX - centerCache.cx) / centerCache.vw;
      const dy = (e.clientY - centerCache.cy) / centerCache.vh;
      targetRot.y = Math.max(-1, Math.min(1, dx)) * 0.4;
      targetRot.x = Math.max(-1, Math.min(1, dy)) * 0.25;
      lastActiveMsRef.current = performance.now();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let rafId = 0;
    const startMs = performance.now();
    lastActiveMsRef.current = startMs;
    let lastRenderMs = 0;
    let lastMood = moodRef.current;
    let lastTheme = themeRef.current;

    const renderFrame = (nowMs: number) => {
      lastRenderMs = nowMs;
      const t = (nowMs - startMs) * 0.001;
      const activeMood = moodRef.current;
      const activeGesture = gestureRef.current;
      const gt = Math.max(0, (nowMs - gestureStartMsRef.current) * 0.001);
      const activeTheme = themeRef.current;

      if (activeTheme !== lastTheme) {
        lastTheme = activeTheme;
        const isLight = activeTheme === "light";
        rig.applyTheme(activeTheme);
        hemiLight.groundColor.setHex(isLight ? 0xcbd5e1 : 0x334155);
        hemiLight.intensity = isLight ? 2.15 : 2.35;
        keyLight.intensity = isLight ? 2.45 : 2.95;
        rimLight.intensity = isLight ? 1.65 : 2.6;
      }

      if (activeMood !== lastMood) {
        lastMood = activeMood;
        rimLight.color.set(MOOD_HEX[activeMood]);
      }

      rig.update({
        t,
        gt,
        nowMs,
        mood: activeMood,
        gesture: activeGesture,
        targetRot,
        currentRot,
        reducedMotion,
      });

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (reducedMotion || document.hidden || pausedRef.current) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
    };

    const animate = (nowMs: number) => {
      rafId = 0;
      if (pausedRef.current || document.hidden || reducedMotion) return;

      const activeMood = moodRef.current;
      const isQuietIdle =
        gestureRef.current === "idle" &&
        (activeMood === "standby" ||
          activeMood === "alert" ||
          activeMood === "safe" ||
          activeMood === "offline") &&
        nowMs - lastActiveMsRef.current > POINTER_ACTIVE_WINDOW_MS;

      if (!isQuietIdle || nowMs - lastRenderMs >= IDLE_FRAME_INTERVAL_MS) {
        renderFrame(nowMs);
      }

      scheduleNext();
    };

    const ensureRunning = () => {
      if (rafId || reducedMotion || document.hidden || pausedRef.current) return;
      rafId = requestAnimationFrame(animate);
    };

    resumeFnRef.current = ensureRunning;

    const onVisibilityChange = () => {
      if (document.hidden || pausedRef.current) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        lastActiveMsRef.current = performance.now();
        ensureRunning();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    renderer.clear();
    renderFrame(performance.now());
    container.innerHTML = "";
    container.appendChild(canvas);
    onReadyRef.current?.();

    ensureRunning();

    return () => {
      resumeFnRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      boundsRo.disconnect();
      window.removeEventListener("resize", refreshBounds);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      if (container) container.innerHTML = "";
      rig.dispose();
      renderer.dispose();
    };
  }, [cameraZ, height, width]);

  if (webglFailed) {
    return (
      <div
        style={{ width, height }}
        className={`flex items-center justify-center ${className}`}
      >
        <SigaMascot mood={mood} size={Math.min(width, height) * 0.78} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ width, height, minWidth: width, minHeight: height }}
      className={`pointer-events-none shrink-0 select-none ${className}`}
      aria-hidden="true"
    />
  );
}
