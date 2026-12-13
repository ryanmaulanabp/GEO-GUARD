"use client";

import { X } from "lucide-react";
import { LiquidGlassPreset } from "@/components/ui/LiquidGlass";
import { SigaMascot, type SigaMood } from "@/components/ui/GeoMascot";
import { Text } from "@/components/ui/Text";
import AssistantPanel from "@/components/panels/AssistantPanel";
import type {
  ChatMessage,
  SelectedVolcano,
  ThemeMode,
} from "@/components/types";

interface AssistantDrawerProps {
  isOpen: boolean;
  messages: ChatMessage[];
  contextVolcano: SelectedVolcano | null;
  isLoading?: boolean;
  thinkingStartedAt?: number | null;
  theme?: ThemeMode;
  use3DMascot?: boolean;
  onSendMessage: (text: string) => void;
  onClearChat?: () => void;
  onClose: () => void;
}

export default function AssistantDrawer({
  isOpen,
  messages,
  contextVolcano,
  isLoading = false,
  thinkingStartedAt = null,
  theme: _theme = "dark",
  use3DMascot: _use3DMascot = false,
  onSendMessage,
  onClearChat,
  onClose,
}: AssistantDrawerProps) {
  void _theme;
  void _use3DMascot;

  if (!isOpen) return null;

  const canClear = Boolean(onClearChat) && messages.length > 1;
  const mascotMood: SigaMood = isLoading ? "thinking" : "speaking";

  return (
    <LiquidGlassPreset
      className="pointer-events-auto max-h-[60dvh] w-full md:h-full md:max-h-full md:w-[368px]"
      contentClassName="flex h-full max-h-[60dvh] flex-col md:max-h-full"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-900/10 px-4 py-3 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-2.5 pr-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-900/10 bg-slate-900/5 dark:border-white/10 dark:bg-white/5">
            <SigaMascot mood={mascotMood} size={28} />
          </div>
          <div className="min-w-0">
            <Text className="truncate" variant="panelTitle">
              SIGA — AI Disaster Assistant
            </Text>
            <Text as="p" className="mt-0.5 truncate" variant="caption">
              {contextVolcano
                ? `Konteks aktif: G. ${contextVolcano.name}`
                : "Panduan mitigasi berbasis rekomendasi resmi MAGMA"}
            </Text>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {canClear && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onClearChat}
              title="Hapus riwayat percakapan"
              aria-label="Hapus riwayat percakapan"
              className="flex h-7 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 px-2.5 text-[10px] font-medium text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/15 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/15 dark:hover:text-white"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Asisten AI"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-slate-900/5 text-slate-700 transition hover:bg-slate-900/10 hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden p-3.5">
        <AssistantPanel
          messages={messages}
          contextVolcano={contextVolcano}
          isLoading={isLoading}
          thinkingStartedAt={thinkingStartedAt}
          onSendMessage={onSendMessage}
        />
      </div>
    </LiquidGlassPreset>
  );
}
