"use client";

import React, { useId } from "react";

export type SigaMood =
  | "standby"
  | "scanning"
  | "speaking"
  | "alert"
  | "offline"
  | "safe"
  | "wink"
  | "curious"
  | "excited"
  | "thinking";

export type SigaGesture =
  | "idle"
  | "hop"
  | "tilt"
  | "wave"
  | "nod"
  | "spin"
  | "peek";

export function GeoGuardLogo({
  size = 20,
  className = "",
  title = "GeoGuard",
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `gg-logo-grad-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="16"
          y1="3"
          x2="16"
          y2="29"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      <path
        d="M16 3.2L26.5 7V15.1C26.5 21.5 22 26.4 16 28.8C10 26.4 5.5 21.5 5.5 15.1V7L16 3.2Z"
        fill={`url(#${gradId})`}
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />

      <path
        d="M8.4 11.4C10.8 12.7 13.3 13.3 16 13.3C18.7 13.3 21.2 12.7 23.6 11.4"
        stroke="currentColor"
        strokeOpacity="0.42"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M16 5.2C14.1 8.8 14.1 22.8 16 26.4"
        stroke="currentColor"
        strokeOpacity="0.32"
        strokeWidth="1.15"
        strokeLinecap="round"
      />

      <path
        d="M7.6 17.2H11.2L13.3 12.2L15.9 21.4L18.4 14.2L20.3 17.2H24.4"
        stroke="#38bdf8"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <circle cx="13.3" cy="12.2" r="1.4" fill="#38bdf8" />
    </svg>
  );
}

const MOOD_PALETTE: Record<
  SigaMood,
  {
    accent: string;
    ringOpacity: number;
  }
> = {
  standby: { accent: "#38bdf8", ringOpacity: 0.4 },
  scanning: { accent: "#60a5fa", ringOpacity: 0.72 },
  speaking: { accent: "#38bdf8", ringOpacity: 0.65 },
  alert: { accent: "#f59e0b", ringOpacity: 0.65 },
  offline: { accent: "#94a3b8", ringOpacity: 0.25 },
  safe: { accent: "#10b981", ringOpacity: 0.55 },
  wink: { accent: "#38bdf8", ringOpacity: 0.58 },
  curious: { accent: "#60a5fa", ringOpacity: 0.6 },
  excited: { accent: "#22d3ee", ringOpacity: 0.72 },
  thinking: { accent: "#818cf8", ringOpacity: 0.62 },
};

export function SigaMascot({
  mood = "standby",
  size = 28,
  className = "",
  label = "SIGA Asisten Siaga",
}: {
  mood?: SigaMood;
  size?: number;
  className?: string;
  label?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const bodyGrad = `siga-body-${uid}`;
  const visorGrad = `siga-visor-${uid}`;
  const palette = MOOD_PALETTE[mood];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={label}
      data-mood={mood}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient
          id={bodyGrad}
          x1="32"
          y1="11"
          x2="32"
          y2="59"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--card)" stopOpacity="1" />
          <stop offset="100%" stopColor="var(--muted)" stopOpacity="1" />
        </linearGradient>
        <linearGradient
          id={visorGrad}
          x1="32"
          y1="21"
          x2="32"
          y2="41"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#070b14" />
        </linearGradient>
      </defs>

      <path
        d="M32 8.8V13"
        stroke="var(--muted-foreground)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="7.2" r="2.7" fill={palette.accent} />

      <path
        d="M32 12.2L51.5 18.8V32.4C51.5 44.2 43.1 53.3 32 58C20.9 53.3 12.5 44.2 12.5 32.4V18.8L32 12.2Z"
        fill={`url(#${bodyGrad})`}
        stroke="var(--border)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      <path
        d="M32 14.4L49.2 20.2V32.2C49.2 42.6 41.7 50.8 32 55.2C22.3 50.8 14.8 42.6 14.8 32.2V20.2L32 14.4Z"
        stroke={palette.accent}
        strokeOpacity="0.32"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />

      <rect
        x="17.5"
        y="21.8"
        width="29"
        height="18.2"
        rx="7.5"
        fill={`url(#${visorGrad})`}
        stroke={palette.accent}
        strokeOpacity="0.58"
        strokeWidth="1.4"
      />

      {mood === "offline" ? (
        <g>
          <path
            d="M23.5 30.2H28.8"
            stroke={palette.accent}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M35.2 30.2H40.5"
            stroke={palette.accent}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      ) : mood === "thinking" ? (
        <g>
          <rect
            x="24"
            y="27"
            width="4.2"
            height="4.8"
            rx="2.1"
            fill={palette.accent}
          />
          <rect
            x="35.8"
            y="27"
            width="4.2"
            height="4.8"
            rx="2.1"
            fill={palette.accent}
          />
          <circle cx="27.5" cy="35.6" r="1.3" fill={palette.accent} />
          <circle cx="32" cy="35.6" r="1.3" fill={palette.accent} />
          <circle cx="36.5" cy="35.6" r="1.3" fill={palette.accent} />
        </g>
      ) : mood === "safe" ? (
        <g>
          <path
            d="M23.2 30.8C24.4 28.4 27.6 28.4 28.8 30.8"
            stroke={palette.accent}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M35.2 30.8C36.4 28.4 39.6 28.4 40.8 30.8"
            stroke={palette.accent}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M28.5 35.2L31.1 37.2L35.8 33.6"
            stroke={palette.accent}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : (
        <g>
          <rect
            x="24"
            y="27.5"
            width="4.4"
            height="5.8"
            rx="2.2"
            fill={palette.accent}
          />
          <rect
            x="35.6"
            y="27.5"
            width="4.4"
            height="5.8"
            rx="2.2"
            fill={palette.accent}
          />
          <path
            d="M28.5 35.8C30.4 37.3 33.6 37.3 35.5 35.8"
            stroke={palette.accent}
            strokeOpacity="0.75"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      )}

      <path
        d="M25.5 45.2L32 48.2L38.5 45.2"
        stroke={palette.accent}
        strokeOpacity="0.65"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
