"use client";

import { useEffect } from "react";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { Text } from "@/components/ui/Text";
import SafeZonePanel from "@/components/panels/SafeZonePanel";
import type { UserLocation } from "@/components/types";
import type { VolcanoRecord } from "@/lib/volcano-geometry";

interface SafeZonePopoverProps {
  isOpen: boolean;
  userLocation: UserLocation | null;
  volcanoes: VolcanoRecord[];
  isLocating: boolean;
  isLiteMode?: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRetryLocate: () => void;
}

export default function SafeZonePopover({
  isOpen,
  userLocation,
  volcanoes,
  isLocating,
  isLiteMode = false,
  onOpen,
  onClose,
  onRetryLocate,
}: SafeZonePopoverProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <div className="pointer-events-none relative flex h-11 w-full items-end justify-center md:w-[390px]">
      <div
        aria-hidden={!isOpen}
        className={`absolute bottom-14 left-1/2 z-30 w-[min(92vw,390px)] -translate-x-1/2 origin-bottom transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:inset-x-0 md:bottom-0 md:left-auto md:w-full md:translate-x-0 ${
          isOpen
            ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
            : "pointer-events-none invisible translate-y-4 scale-95 opacity-0"
        }`}
      >
        <LiquidGlassPreset
          radius={22}
          className="w-full"
          contentClassName="flex flex-col"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-slate-900/10 px-4 py-2.5 dark:border-white/10">
            <Text variant="panelTitle" className="truncate text-sm">
              Evaluasi Zona Aman
            </Text>
            <button
              type="button"
              onClick={onClose}
              tabIndex={isOpen ? 0 : -1}
              aria-label="Tutup Evaluasi Zona Aman"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-xs text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
            >
              ✕
            </button>
          </div>

          <div className="no-scrollbar max-h-[52dvh] overflow-y-auto p-3.5">
            <SafeZonePanel
              userLocation={userLocation}
              volcanoes={volcanoes}
              isLocating={isLocating}
              isLiteMode={isLiteMode}
              onRetryLocate={onRetryLocate}
            />
          </div>
        </LiquidGlassPreset>
      </div>

      <button
        type="button"
        onClick={onOpen}
        tabIndex={isOpen ? -1 : 0}
        aria-hidden={isOpen}
        aria-label="Cek Zona Aman"
        className={`group w-full origin-bottom transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none ${
          isOpen
            ? "pointer-events-none invisible translate-y-2 scale-95 opacity-0"
            : "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
        }`}
      >
        <LiquidGlassPreset
          radius={999}
          className="w-full ring-1 ring-sky-500/45 transition-transform duration-200 group-hover:scale-[1.02] group-active:scale-[0.98] dark:ring-sky-400/45"
          contentClassName="flex h-11 w-full items-center justify-center px-6"
        >
          <span className="whitespace-nowrap text-xs font-semibold tracking-wide text-slate-950 dark:text-white">
            Cek Zona Aman
          </span>
        </LiquidGlassPreset>
      </button>
    </div>
  );
}