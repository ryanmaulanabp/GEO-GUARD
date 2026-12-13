"use client";

import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// ============================================================
// TYPES
// ============================================================

export type LiquidGlassTheme = "dark" | "light";

export type LiquidGlassProps = HTMLAttributes<HTMLDivElement> & {
  contentClassName?: string;
  /** Opsional. Jika tidak diisi, otomatis mengikuti class `.dark` pada <html> via CSS. */
  theme?: LiquidGlassTheme;
  /** Kelengkungan sudut (border-radius) dalam px. Default 999 (pill). */
  radius?: number;
  /** Dipertahankan untuk kompatibilitas API preset (tidak lagi memicu SVG refraction). */
  bevelDepth?: number;
  /** Dipertahankan untuk kompatibilitas API preset. */
  scale?: number;
  /** Dipertahankan untuk kompatibilitas API preset. */
  aberration?: number;
  /** Dipertahankan untuk kompatibilitas API preset. */
  frost?: number;
  /** Opasitas tint dasar 0-1. Otomatis mengikuti token tema jika dikosongkan. */
  tint?: number;
  /** Dipertahankan untuk kompatibilitas API preset. */
  mapDpr?: number;
};

export type LiquidGlassPresetProps = Omit<
  LiquidGlassProps,
  "radius" | "scale" | "aberration" | "bevelDepth" | "frost" | "tint"
> & {
  /** Kelengkungan sudut dalam px. Default 24 (panel). Pakai 999 untuk kapsul/pill. */
  radius?: number;
  scale?: number;
  aberration?: number;
  bevelDepth?: number;
  frost?: number;
  tint?: number;
};

// ============================================================
// CORE NATIVE GPU GLASS (ZERO SVG DISPLACEMENT READBACK)
// ============================================================

/**
 * Permukaan kaca native GPU-composited:
 * - Zero SVG `<feDisplacementMap>` & zero Blob PNG readback per frame.
 * - Theme (`.dark`), Performance Mode (`data-perf-mode="lite"`), dan
 *   `prefers-reduced-transparency` ditangani via CSS di `globals.css`.
 */
export function LiquidGlass({
  children,
  className,
  contentClassName,
  theme,
  radius = 999,
  bevelDepth: _bevelDepth,
  scale: _scale,
  aberration: _aberration,
  frost: _frost,
  tint,
  mapDpr: _mapDpr,
  style,
  ...rest
}: LiquidGlassProps) {
  void _bevelDepth;
  void _scale;
  void _aberration;
  void _frost;
  void _mapDpr;

  const explicitBg =
    tint !== undefined
      ? theme === "light"
        ? `rgb(255 255 255 / ${tint})`
        : theme === "dark"
          ? `rgb(10 14 24 / ${Math.min(0.55, tint + 0.22)})`
          : undefined
      : undefined;

  return (
    <div
      data-refract="false"
      data-glass-theme={theme}
      className={cn("gg-glass-surface relative overflow-hidden", className)}
      style={{
        ["--gg-glass-radius" as string]: `${radius}px`,
        ...(explicitBg ? { backgroundColor: explicitBg } : null),
        ...style,
      }}
      {...rest}
    >
      {contentClassName ? (
        <div className={contentClassName}>{children}</div>
      ) : (
        children
      )}
    </div>
  );
}

// ============================================================
// LIQUID GLASS PRESET (SINGLE SOURCE OF TRUTH)
// ============================================================

export function LiquidGlassPreset({
  radius = 24,
  scale = 120,
  aberration = 0,
  bevelDepth = 30,
  frost = 2,
  tint,
  ...props
}: LiquidGlassPresetProps) {
  return (
    <LiquidGlass
      {...props}
      radius={radius}
      scale={scale}
      aberration={aberration}
      bevelDepth={bevelDepth}
      frost={frost}
      tint={tint}
    />
  );
}
