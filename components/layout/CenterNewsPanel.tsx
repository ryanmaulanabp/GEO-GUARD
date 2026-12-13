"use client";

import { useEffect } from "react";
import { Newspaper, X } from "lucide-react";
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
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="pointer-events-none flex h-full min-h-0 w-full flex-1 items-end justify-center md:items-stretch">
      <LiquidGlassPreset
        radius={20}
        className="pointer-events-auto max-h-[64dvh] w-full max-w-4xl md:h-full md:max-h-full"
        contentClassName="flex h-full max-h-[64dvh] flex-col md:max-h-full"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-900/10 px-5 py-3.5 dark:border-white/[0.08]">
          <div className="flex min-w-0 items-center gap-2.5 pr-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-900/10 bg-slate-900/[0.04] text-slate-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200">
              <Newspaper className="h-3.5 w-3.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <Text variant="panelTitle" className="truncate">
                Berita &amp; Klarifikasi Anti-Hoaks PVMBG
              </Text>
              <Text as="p" variant="caption" className="truncate">
                Laporan khusus resmi, peta KRB, dan verifikasi disinformasi
                kebencanaan geologi
              </Text>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Berita"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-900/10 bg-slate-900/[0.04] text-slate-600 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden p-4 md:p-5">
          <NewsPanel />
        </div>
      </LiquidGlassPreset>
    </div>
  );
}
