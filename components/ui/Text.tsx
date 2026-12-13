import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const TEXT_PRESET = {
  brand: "font-sans text-sm font-semibold tracking-tight leading-5",
  panelTitle: "font-sans text-sm font-semibold tracking-tight leading-5",
  sectionLabel:
    "font-sans text-[11px] font-semibold uppercase tracking-wider leading-4",
  body: "font-sans text-xs font-normal leading-relaxed",
  caption: "font-sans text-[11px] font-normal leading-4",
  mono: "font-mono text-[11px] font-medium tabular-nums leading-4",
  stat: "font-sans text-[22px] font-bold tracking-tight tabular-nums leading-none",
} as const;

export const TEXT_TONE = {
  primary: "text-slate-950 dark:text-white",
  secondary: "text-slate-700 dark:text-zinc-200",
  muted: "text-slate-600 dark:text-zinc-400",
  accent: "text-sky-700 dark:text-sky-300",
  danger: "text-red-700 dark:text-red-400",
  warning: "text-amber-700 dark:text-amber-300",
  success: "text-emerald-700 dark:text-emerald-400",
} as const;

export type TextVariant = keyof typeof TEXT_PRESET;
export type TextTone = keyof typeof TEXT_TONE;

type TextElement =
  | "span"
  | "p"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "strong"
  | "label"
  | "div";

const DEFAULT_TONE: Record<TextVariant, TextTone> = {
  brand: "primary",
  panelTitle: "primary",
  sectionLabel: "muted",
  body: "secondary",
  caption: "muted",
  mono: "secondary",
  stat: "primary",
};

const DEFAULT_TAG: Record<TextVariant, TextElement> = {
  brand: "span",
  panelTitle: "h2",
  sectionLabel: "p",
  body: "p",
  caption: "span",
  mono: "span",
  stat: "p",
};

interface TextProps extends HTMLAttributes<HTMLElement> {
  variant?: TextVariant;
  tone?: TextTone;
  as?: TextElement;
  children: ReactNode;
}

export function Text({
  variant = "body",
  tone,
  as,
  className,
  children,
  ...rest
}: TextProps) {
  const Component = as ?? DEFAULT_TAG[variant];
  const resolvedTone = tone ?? DEFAULT_TONE[variant];

  return (
    <Component
      className={cn(TEXT_PRESET[variant], TEXT_TONE[resolvedTone], className)}
      {...rest}
    >
      {children}
    </Component>
  );
}