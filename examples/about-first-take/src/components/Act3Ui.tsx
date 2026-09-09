import type { CSSProperties, ReactNode } from "react";
import { spring } from "first-take";
import { theme } from "./theme";

/**
 * Apple-like glass without backdrop-filter, so stills stay reliable.
 */
export const glassFill = "rgba(42, 12, 30, 0.94)";
export const glassBorder = "1px solid rgba(255,255,255,0.2)";
export const glassShadow =
  "0 1px 0 rgba(255,255,255,0.18) inset, 0 28px 64px rgba(0,0,0,0.42)";

/**
 * Snappy chip / toggle enter. Overshoots, then settles.
 */
export const springSnappy = {
  damping: 11,
  stiffness: 190,
  mass: 0.5,
} as const;

/**
 * Panel / widget enter. Heavier, still a little bounce.
 */
export const springCard = {
  damping: 13,
  stiffness: 130,
  mass: 0.72,
} as const;

/**
 * Frame-driven enter with a delay, used for stagger.
 */
export function enterAt({
  frame,
  fps,
  delay = 0,
  config = springCard,
}: {
  frame: number;
  fps: number;
  delay?: number;
  config?: {
    damping: number;
    stiffness: number;
    mass: number;
  };
}) {
  return spring({
    frame: frame - delay,
    fps,
    config,
  });
}

/**
 * Shared glass surface used by Act 3 UI chrome.
 */
export function GlassSurface({
  children,
  radius = 22,
  padding = 20,
  style,
}: {
  children: ReactNode;
  radius?: number;
  padding?: number | string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        backgroundColor: glassFill,
        border: glassBorder,
        boxShadow: glassShadow,
        borderRadius: radius,
        padding,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Squircle app icon, Apple size language scaled for video.
 */
export function AppMark({
  size,
  draw = 1,
}: {
  size: number;
  draw?: number;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: `linear-gradient(160deg, ${theme.magenta} 0%, ${theme.magentaHover} 70%, ${theme.plumMid} 140%)`,
        boxShadow: "0 8px 20px rgba(255,0,115,0.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 100 100">
        <path
          d="M16 64 C 22 26, 78 20, 86 60"
          fill="none"
          stroke={theme.white}
          strokeWidth="9"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - draw}
        />
        <circle
          cx="80"
          cy="70"
          r="8"
          fill={theme.white}
          opacity={draw > 0.7 ? 1 : 0}
        />
      </svg>
    </div>
  );
}

/**
 * Small uppercase eyebrow used on widgets and HUDs.
 */
export function Eyebrow({
  children,
  colour = theme.magentaSoft,
}: {
  children: ReactNode;
  colour?: string;
}) {
  return (
    <div
      style={{
        color: colour,
        fontFamily: theme.fontBody,
        fontWeight: 600,
        fontSize: 12,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
      }}
    >
      {children}
    </div>
  );
}
