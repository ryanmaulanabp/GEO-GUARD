"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Text } from "@/components/ui/Text";
import type { ChatMessage, SelectedVolcano } from "@/components/types";

interface AssistantPanelProps {
  messages: ChatMessage[];
  contextVolcano?: SelectedVolcano | null;
  isLoading?: boolean;
  thinkingStartedAt?: number | null;
  onSendMessage: (text: string) => void;
}

const INITIAL_VISIBLE_COUNT = 12;
const LOAD_MORE_STEP = 12;

const DEFAULT_PROMPTS = [
  "Status gunung Siaga saat ini?",
  "Langkah saat hujan abu",
  "Cek klarifikasi hoaks terbaru",
];

function formatChatTime(timestamp?: number): string | null {
  if (!timestamp || !Number.isFinite(timestamp)) return null;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date(timestamp))
    .replace(".", ":");
}

function formatThinkingDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  if (safeMs < 60_000) {
    return `${(safeMs / 1000).toFixed(1)}s`;
  }
  const mins = Math.floor(safeMs / 60_000);
  const secs = Math.floor((safeMs % 60_000) / 1000)
    .toString()
    .padStart(2, "0");
  return `${mins}m ${secs}s`;
}

export default function AssistantPanel({
  messages,
  contextVolcano,
  isLoading = false,
  thinkingStartedAt = null,
  onSendMessage,
}: AssistantPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [observerReady, setObserverReady] = useState(false);
  const [elapsedThinkingMs, setElapsedThinkingMs] = useState(0);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const prevScrollHeightRef = useRef<number | null>(null);
  const lastLoadAtRef = useRef<number>(0);
  const prevLastMsgIdRef = useRef<string | null>(
    messages[messages.length - 1]?.id ?? null,
  );

  const startIndex = Math.max(0, messages.length - visibleCount);
  const visibleMessages = messages.slice(startIndex);
  const hiddenCount = startIndex;

  // Timer thinking real-time (100ms di mode normal, 500ms di Lite Mode agar hemat CPU)
  useEffect(() => {
    if (!isLoading || !thinkingStartedAt) {
      setElapsedThinkingMs(0);
      return;
    }

    const updateElapsed = () => {
      setElapsedThinkingMs(Math.max(0, Date.now() - thinkingStartedAt));
    };

    updateElapsed();
    const isLite = document.documentElement.dataset.perfMode === "lite";
    const intervalId = window.setInterval(updateElapsed, isLite ? 500 : 100);

    return () => window.clearInterval(intervalId);
  }, [isLoading, thinkingStartedAt]);

  // Reset jumlah pesan tampil jika riwayat baru saja dihapus
  useEffect(() => {
    if (messages.length <= INITIAL_VISIBLE_COUNT) {
      setVisibleCount(INITIAL_VISIBLE_COUNT);
    }
  }, [messages.length]);

  // Lompat langsung ke pesan paling bawah saat panel pertama kali dibuka, lalu aktifkan observer
  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    const rafId = requestAnimationFrame(() => {
      setObserverReady(true);
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Pertahankan posisi scroll saat pesan lama selesai dimuat di bagian atas
  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (el && prevScrollHeightRef.current !== null) {
      const diff = el.scrollHeight - prevScrollHeightRef.current;
      if (diff > 0) {
        el.scrollTop += diff;
      }
      prevScrollHeightRef.current = null;
    }
  }, [visibleCount]);

  const loadOlderMessages = useCallback(() => {
    if (hiddenCount <= 0) return;
    const now = Date.now();
    if (now - lastLoadAtRef.current < 150) return;
    lastLoadAtRef.current = now;

    if (scrollContainerRef.current) {
      prevScrollHeightRef.current = scrollContainerRef.current.scrollHeight;
    }
    setVisibleCount((prev) => Math.min(messages.length, prev + LOAD_MORE_STEP));
  }, [hiddenCount, messages.length]);

  // Lazy load otomatis ketika pengguna scroll mendekati bagian atas riwayat
  useEffect(() => {
    if (!observerReady || hiddenCount <= 0) return;
    const root = scrollContainerRef.current;
    const sentinel = topSentinelRef.current;
    if (!root || !sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadOlderMessages();
        }
      },
      {
        root,
        rootMargin: "32px 0px 0px 0px",
        threshold: 0.1,
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [observerReady, hiddenCount, loadOlderMessages]);

  // Auto-scroll ke bawah hanya jika ada pesan baru di akhir atau AI mulai memproses
  const lastMsgId = messages[messages.length - 1]?.id ?? null;
  useEffect(() => {
    const isNewTail = lastMsgId !== prevLastMsgIdRef.current;
    prevLastMsgIdRef.current = lastMsgId;

    if (isNewTail || isLoading) {
      const isLite = document.documentElement.dataset.perfMode === "lite";
      endRef.current?.scrollIntoView({ behavior: isLite ? "auto" : "smooth" });
    }
  }, [lastMsgId, isLoading]);

  const quickPrompts = contextVolcano
    ? [
        `Status & rekomendasi G. ${contextVolcano.name}?`,
        "Langkah saat hujan abu",
        "Cek klarifikasi hoaks terbaru",
      ]
    : DEFAULT_PROMPTS;

  const handleSubmit = (text: string) => {
    const clean = text.trim();
    if (!clean || isLoading) return;
    onSendMessage(clean);
    setPrompt("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-3">
      {/* Catatan Batasan */}
      <div className="shrink-0 rounded-xl border border-slate-900/10 bg-slate-900/[0.04] px-3 py-2 dark:border-white/10 dark:bg-white/[0.04]">
        <Text as="p" variant="caption">
          Ringkasan berbasis laporan resmi PVMBG. Asisten tidak memprediksi
          erupsi atau mengubah status kebencanaan.
        </Text>
      </div>

      {/* Area Percakapan dengan Lazy Load ke Atas */}
      <div
        ref={scrollContainerRef}
        className="no-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto px-0.5"
      >
        {hiddenCount > 0 && (
          <div ref={topSentinelRef} className="flex justify-center py-1">
            <button
              type="button"
              onClick={loadOlderMessages}
              className="rounded-full border border-slate-900/15 bg-slate-900/[0.05] px-3 py-1 text-[10px] font-medium text-slate-600 transition hover:bg-slate-900/10 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/12"
            >
              Muat pesan sebelumnya ({hiddenCount} tersisa)
            </button>
          </div>
        )}

        {visibleMessages.map((msg) => {
          const isUser = msg.role === "user";
          const sentTime = formatChatTime(msg.createdAt);
          const thinkingLabel =
            !isUser &&
            typeof msg.thinkingMs === "number" &&
            Number.isFinite(msg.thinkingMs)
              ? `Thinking ${formatThinkingDuration(msg.thinkingMs)}`
              : null;

          return (
            <div
              key={msg.id}
              className={`flex flex-col gap-1 ${
                isUser ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[85%] px-3.5 py-2.5 ${
                  isUser
                    ? "rounded-2xl rounded-tr-xs bg-slate-900 text-white dark:bg-white dark:text-zinc-950"
                    : "rounded-2xl rounded-tl-xs border border-slate-900/10 bg-slate-900/[0.06] dark:border-white/12 dark:bg-white/[0.08]"
                }`}
              >
                {isUser ? (
                  <p className="whitespace-pre-line text-xs leading-relaxed">
                    {msg.content}
                  </p>
                ) : (
                  <Text
                    tone="primary"
                    variant="body"
                    className="whitespace-pre-line leading-relaxed"
                  >
                    {msg.content}
                  </Text>
                )}
              </div>

              {(sentTime || thinkingLabel) && (
                <div
                  className={`flex items-center gap-1.5 px-1 font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400 ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {thinkingLabel && (
                    <span className="text-sky-600 dark:text-sky-400">
                      {thinkingLabel}
                    </span>
                  )}
                  {thinkingLabel && sentTime && (
                    <span aria-hidden="true">•</span>
                  )}
                  {sentTime && <span>{sentTime}</span>}
                </div>
              )}
            </div>
          );
        })}

        {/* Indikator Thinking Real-Time saat AI memproses */}
        {isLoading && (
          <div className="flex flex-col items-start gap-1">
            <div className="rounded-2xl rounded-tl-xs border border-slate-900/10 bg-slate-900/[0.06] px-3.5 py-2.5 dark:border-white/12 dark:bg-white/[0.08]">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500" />
                <Text variant="caption" tone="muted">
                  Merangkum data resmi MAGMA...
                </Text>
                <span className="font-mono text-[10px] font-medium tabular-nums text-sky-600 dark:text-sky-400">
                  {formatThinkingDuration(elapsedThinkingMs)}
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Prompt Cepat + Input */}
      <div className="shrink-0 space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isLoading}
              onClick={() => handleSubmit(q)}
              className="rounded-full border border-slate-900/15 bg-slate-900/[0.04] px-2.5 py-1 text-[11px] text-slate-800 transition hover:bg-slate-900/10 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/15"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(prompt);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={prompt}
            disabled={isLoading}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Tanya mitigasi atau ketik /clear..."
            className="h-9 flex-1 rounded-xl border border-slate-900/15 bg-white/80 px-3 text-xs text-slate-950 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none disabled:opacity-60 dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={isLoading || !prompt.trim()}
            className="flex h-9 shrink-0 items-center rounded-xl bg-slate-900 px-3.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {isLoading ? "..." : "Kirim"}
          </button>
        </form>
      </div>
    </div>
  );
}