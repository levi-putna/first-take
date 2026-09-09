import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Check, Film } from "lucide-react";
import { theme } from "../components/theme";

/**
 * Export lockup: components render out into the final MP4.
 */
export default function ExportShot({
  fileName = "about-first-take.mp4",
  exportStartFrame = 0,
  completeFrame = 55,
}: {
  fileName?: string;
  exportStartFrame?: number;
  completeFrame?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 150, mass: 0.65 },
  });
  const progress = interpolate(frame, [4, completeFrame], [0.08, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const done = frame >= completeFrame;
  const fileLand = spring({
    frame: frame - completeFrame,
    fps,
    config: { damping: 11, stiffness: 180, mass: 0.55 },
  });

  const cardWidth = Math.min(width * 0.42, 620);

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: Math.min(1, enter),
      }}
    >
      {/* Soft field */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 60% 50% at 50% 48%, rgba(255,0,115,0.12) 0%, rgba(26,6,18,0) 70%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          width: cardWidth,
          transform: `translateY(${(1 - Math.min(1, enter)) * 24}px) scale(${0.9 + Math.min(1, enter) * 0.1})`,
        }}
      >
        <div
          style={{
            borderRadius: 22,
            backgroundColor: "rgba(42, 12, 30, 0.96)",
            border: "1px solid rgba(255,255,255,0.18)",
            boxShadow:
              "0 1px 0 rgba(255,255,255,0.14) inset, 0 28px 64px rgba(0,0,0,0.45)",
            padding: 28,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 22,
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                background: `linear-gradient(160deg, ${theme.magenta} 0%, ${theme.magentaHover} 100%)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 8px 20px rgba(255,0,115,0.35)",
              }}
            >
              {done ? (
                <Check size={26} color={theme.white} strokeWidth={3} />
              ) : (
                <Film size={24} color={theme.white} strokeWidth={2.2} />
              )}
            </div>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  color: theme.magentaSoft,
                  fontFamily: theme.fontBody,
                  fontWeight: 600,
                  fontSize: 12,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  marginBottom: 4,
                }}
              >
                {done ? "Exported" : "Exporting"}
              </div>
              <div
                style={{
                  color: theme.white,
                  fontFamily: theme.fontDisplay,
                  fontWeight: 700,
                  fontSize: Math.max(24, width * 0.022),
                  letterSpacing: "-0.03em",
                }}
              >
                {fileName}
              </div>
            </div>
            <div
              style={{
                color: theme.white,
                fontFamily: theme.fontMono,
                fontWeight: 700,
                fontSize: Math.max(22, width * 0.02),
              }}
            >
              {Math.round(progress * 100)}%
            </div>
          </div>

          {/* Progress bar */}
          <div
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: "rgba(255,255,255,0.12)",
              overflow: "hidden",
              marginBottom: 18,
            }}
          >
            <div
              style={{
                width: `${progress * 100}%`,
                height: "100%",
                borderRadius: 4,
                backgroundColor: theme.magenta,
                boxShadow: `0 0 16px ${theme.magenta}`,
              }}
            />
          </div>

          {/* Status row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              color: "rgba(255,255,255,0.5)",
              fontFamily: theme.fontMono,
              fontSize: Math.max(12, width * 0.011),
            }}
          >
            <span>React scenes · JSON timeline · media</span>
            <span>{done ? "Ready" : "Rendering…"}</span>
          </div>
        </div>

        {/* File glyph lands when complete */}
        {done ? (
          <div
            style={{
              marginTop: 20,
              display: "flex",
              justifyContent: "center",
              opacity: Math.min(1, fileLand),
              transform: `translateY(${(1 - Math.min(1, fileLand)) * 14}px)`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 18px",
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              <Film size={18} color={theme.magenta} />
              <span
                style={{
                  color: theme.white,
                  fontFamily: theme.fontBody,
                  fontWeight: 600,
                  fontSize: Math.max(15, width * 0.014),
                }}
              >
                Final video · 16:9
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
}
