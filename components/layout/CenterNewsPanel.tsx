"use client";

import { useEffect, useState } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { Text } from "@/components/ui/Text";
import NewsPanel from "@/components/panels/NewsPanel";

interface CenterNewsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CenterNewsPanel({
  isOpen,
  onClose,
}: CenterNewsPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleClose = () => {
    setIsExpanded(false);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isExpanded) {
          setIsExpanded(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isExpanded, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={
        isExpanded
          ? "pointer-events-none fixed inset-2 z-50 flex items-stretch justify-center md:inset-4"
          : "pointer-events-none flex h-full min-h-0 w-full flex-1 items-end justify-center md:items-stretch"
      }
    >
      <LiquidGlassPreset
        radius={24}
        className={
          isExpanded
            ? "pointer-events-auto h-full max-h-full w-full"
            : "pointer-events-auto h-full max-h-full w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1440px]"
        }
        contentClassName="flex h-full max-h-full flex-col"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="min-w-0 pr-3">
            <Text variant="panelTitle" className="truncate">
              Berita &amp; Klarifikasi Anti-Hoaks PVMBG
            </Text>
            <Text as="p" variant="caption" className="mt-0.5 truncate">
              Laporan khusus resmi, peta KRB, dan verifikasi disinformasi
              kebencanaan geologi
            </Text>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-pressed={isExpanded}
              aria-label={
                isExpanded ? "Perkecil panel berita" : "Perbesar panel berita"
              }
              title={
                isExpanded
                  ? "Perkecil ke ukuran normal (Esc)"
                  : "Perbesar ke layar penuh"
              }
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
            >
              {isExpanded ? (
                <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup Berita"
              title="Tutup Berita"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden p-4 md:p-5">
          <NewsPanel isExpanded={isExpanded} />
        </div>
      </LiquidGlassPreset>
    </div>
  );
}