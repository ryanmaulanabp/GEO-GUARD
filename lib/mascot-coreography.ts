"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SigaGesture, SigaMood } from "@/components/ui/GeoMascot";

const INTERACT_EXPRESSIONS: SigaMood[] = [
  "wink",
  "curious",
  "excited",
  "speaking",
  "thinking",
  "safe",
];
const IDLE_EXPRESSIONS: SigaMood[] = ["wink", "curious", "excited", "standby"];
const ALL_GESTURES: SigaGesture[] = [
  "hop",
  "tilt",
  "wave",
  "nod",
  "spin",
  "peek",
];
const IDLE_GESTURES: SigaGesture[] = ["tilt", "hop", "wave", "peek"];

function pickDifferent<T>(pool: T[], current: T): T {
  const candidates = pool.filter((item) => item !== current);
  const src = candidates.length > 0 ? candidates : pool;
  return src[Math.floor(Math.random() * src.length)];
}

/**
 * Shared choreography hook for SIGA 3D mascot expressions and idle/interactive gestures.
 */
export function useSigaChoreography({
  baseMood,
  isOffline,
  isLoading = false,
  active = true,
}: {
  baseMood: SigaMood;
  isOffline: boolean;
  isLoading?: boolean;
  active?: boolean;
}) {
  const [overrideMood, setOverrideMood] = useState<SigaMood | null>(null);
  const [gesture, setGesture] = useState<SigaGesture>("idle");
  const [gestureNonce, setGestureNonce] = useState(0);

  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevLoadingRef = useRef(isLoading);
  const lastMoodRef = useRef<SigaMood>(baseMood);
  const lastGestureRef = useRef<SigaGesture>("idle");

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  const triggerReaction = useCallback(
    (mood: SigaMood, nextGesture: SigaGesture, durationMs = 2600) => {
      clearResetTimer();
      lastMoodRef.current = mood;
      lastGestureRef.current = nextGesture;
      setOverrideMood(mood);
      setGesture(nextGesture);
      setGestureNonce((n) => n + 1);

      if (durationMs > 0) {
        resetTimerRef.current = setTimeout(() => {
          setOverrideMood(null);
          setGesture("idle");
        }, durationMs);
      }
    },
    [clearResetTimer],
  );

  const triggerRandomReaction = useCallback(
    (pool: SigaMood[] = INTERACT_EXPRESSIONS, durationMs = 2400) => {
      const nextMood = pickDifferent(pool, lastMoodRef.current);
      const nextGesture = pickDifferent(ALL_GESTURES, lastGestureRef.current);
      triggerReaction(nextMood, nextGesture, durationMs);
    },
    [triggerReaction],
  );

  useEffect(() => {
    if (!active) return;

    const wasLoading = prevLoadingRef.current;
    prevLoadingRef.current = isLoading;

    if (isLoading && !wasLoading) {
      queueMicrotask(() => triggerReaction("scanning", "nod", 3600));
    } else if (!isLoading && wasLoading) {
      queueMicrotask(() => {
        const nextMood = pickDifferent(
          ["speaking", "excited", "wink", "safe"] as SigaMood[],
          lastMoodRef.current,
        );
        const nextGesture = pickDifferent(ALL_GESTURES, lastGestureRef.current);
        triggerReaction(nextMood, nextGesture, 3000);
      });
    }
  }, [active, isLoading, triggerReaction]);

  useEffect(() => {
    if (!active || isOffline || isLoading) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = () => {
      const delay = 5500 + Math.floor(Math.random() * 3000);
      timer = setTimeout(() => {
        if (cancelled) return;
        const nextMood = pickDifferent(IDLE_EXPRESSIONS, lastMoodRef.current);
        const nextGesture = pickDifferent(IDLE_GESTURES, lastGestureRef.current);
        triggerReaction(nextMood, nextGesture, 2400);
        scheduleNext();
      }, delay);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [active, isOffline, isLoading, triggerReaction]);

  useEffect(() => {
    return () => clearResetTimer();
  }, [clearResetTimer]);

  const effectiveMood: SigaMood = isOffline
    ? "offline"
    : overrideMood ?? baseMood;

  return {
    mood: effectiveMood,
    gesture,
    gestureNonce,
    triggerRandomReaction,
  };
}