"use client";

import dynamic from "next/dynamic";
import { memo, useState } from "react";
import { X } from "lucide-react";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { SigaMascot, type SigaMood } from "@/components/ui/GeoMascot";
import { useSigaChoreography } from "@/lib/mascot-coreography";
import type { ThemeMode } from "@/components/types";

const SigaMascot3D = dynamic(
  () => import("@/components/ui/Mascot3D").then((m) => m.SigaMascot3D),
  { ssr: false },
);

export interface MascotWhisperHint {
  badge: string;
  dotClass: string;
  message: string;
}

interface MascotButtonProps {
  isOpen: boolean;
  isRightPanelOpen?: boolean;
  isCenterPanelOpen?: boolean;
  isSafeZoneOpen?: boolean;
  isAiLoading?: boolean;
  mood?: SigaMood;
  theme?: ThemeMode;
  use3DMascot?: boolean;
  pause3DMascot?: boolean;
  hint?: MascotWhisperHint | null;
  onClick: () => void;
}

const STAGE_WIDTH = 126;
const STAGE_HEIGHT = 138;

function MascotButton({
  isOpen,
  isRightPanelOpen = false,
  isCenterPanelOpen = false,
  isSafeZoneOpen = false,
  isAiLoading = false,
  mood = "standby",
  theme = "dark",
  use3DMascot = false,
  pause3DMascot = false,
  hint = null,
  onClick,
}: MascotButtonProps) {
  const [bubbleDismissed, setBubbleDismissed] = useState(false);

  const choreo = useSigaChoreography({
    baseMood: mood,
    isOffline: mood === "offline",
    isLoading: isAiLoading,
    active: true,
  });

  // Saat panel kanan (Detail/Assistant), panel tengah, atau SafeZone terbuka, ciutkan bubble agar ruang tetap bersih
  const compactMode = isOpen || isRightPanelOpen || isCenterPanelOpen;
  const showBubble =
    !compactMode &&
    !isCenterPanelOpen &&
    !isSafeZoneOpen &&
    !bubbleDismissed &&
    Boolean(hint);

  const handleMascotClick = () => {
    choreo.triggerRandomReaction();
    onClick();
  };

  return (
    <div className="pointer-events-none relative flex h-11 items-end justify-end">
      {/* Gelembung sapaan edukatif mengambang di atas kepala SIGA */}
      {showBubble && hint && (
        <div className="pointer-events-auto absolute bottom-[calc(100%+6.25rem)] right-1 z-30 hidden w-[268px] origin-bottom-right md:block">
          <div className="relative">
            <LiquidGlassPreset
              radius={18}
              className="w-full"
              contentClassName="p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${hint.dotClass}`}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-semibold tracking-tight text-slate-900 dark:text-white">
                    SIGA
                  </span>
                  <span className="truncate font-mono text-[10.5px] tabular-nums text-slate-600 dark:text-zinc-300">
                    • {hint.badge}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBubbleDismissed(true);
                  }}
                  aria-label="Sembunyikan gelembung SIGA"
                  title="Sembunyikan"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900/10 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-3 w-3" strokeWidth={1.75} />
                </button>
              </div>

              <button
                type="button"
                onClick={handleMascotClick}
                className="mt-1.5 block w-full text-left text-[11.5px] leading-relaxed text-slate-700 transition hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white"
              >
                {hint.message}
              </button>
            </LiquidGlassPreset>

            <svg
              width="16"
              height="9"
              viewBox="0 0 16 9"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[8px] right-12"
            >
              <path
                d="M1 0L8 8L15 0H1Z"
                className="fill-white/75 dark:fill-zinc-900/80"
              />
            </svg>
          </div>
        </div>
      )}

      {/* Maskot Droid 3D SIGA proporsional (diperkecil seragam via CSS scale agar tidak gepeng saat chatbot terbuka) */}
      <button
        type="button"
        onClick={handleMascotClick}
        aria-pressed={isOpen}
        aria-label={
          isOpen ? "Tutup Asisten AI SIGA" : "Tanya Maskot SIGA AI"
        }
        title={
          isOpen
            ? "Klik maskot untuk menutup panel AI SIGA"
            : "Klik maskot SIGA untuk bertanya kebencanaan & status gunung api"
        }
        className={`pointer-events-auto group relative shrink-0 cursor-pointer overflow-visible rounded-2xl bg-transparent transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.05] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
          compactMode
            ? "h-[50px] w-[46px] md:h-[58px] md:w-[53px]"
            : "h-[96px] w-[88px] sm:h-[116px] sm:w-[106px] md:h-[138px] md:w-[126px]"
        }`}
      >
        <span
          aria-hidden="true"
          style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT }}
          className={`pointer-events-none absolute bottom-0 right-0 flex origin-bottom-right items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            compactMode
              ? "scale-[0.365] md:scale-[0.42]"
              : "scale-[0.7] sm:scale-[0.84] md:scale-100"
          }`}
        >
          {use3DMascot ? (
            <SigaMascot3D
              mood={choreo.mood}
              gesture={choreo.gesture}
              gestureNonce={choreo.gestureNonce}
              theme={theme}
              paused={pause3DMascot || isCenterPanelOpen}
              width={STAGE_WIDTH}
              height={STAGE_HEIGHT}
              cameraZ={5.45}
              className="drop-shadow-[0_12px_26px_rgba(0,0,0,0.42)] dark:drop-shadow-[0_12px_26px_rgba(0,0,0,0.52)]"
            />
          ) : (
            <SigaMascot
              mood={choreo.mood}
              size={104}
              className="drop-shadow-[0_10px_22px_rgba(0,0,0,0.35)]"
            />
          )}
        </span>
      </button>
    </div>
  );
}

export default memo(MascotButton);