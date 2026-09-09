import { AbsoluteFill } from "first-take";
import { theme } from "./theme";

/**
 * Classic arrow pointer used to demonstrate trim, resize, and preview clicks.
 */
export default function EditorPointer({
  x = 0,
  y = 0,
  opacity = 1,
  pressed = false,
}: {
  x?: number;
  y?: number;
  opacity?: number;
  pressed?: boolean;
}) {
  if (opacity <= 0.01) return null;

  const scale = pressed ? 0.92 : 1;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Pointer glyph, hot-spot at the tip */}
      <svg
        width={28}
        height={28}
        viewBox="0 0 28 28"
        style={{
          position: "absolute",
          left: x,
          top: y,
          opacity,
          transform: `scale(${scale})`,
          transformOrigin: "2px 2px",
          filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.45))",
        }}
      >
        <path
          d="M4 2.2 L4 22.4 L9.2 17.2 L13.4 26.1 L16.6 24.9 L12.3 15.8 L20.2 15.2 Z"
          fill={theme.white}
          stroke={theme.plum}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </AbsoluteFill>
  );
}
