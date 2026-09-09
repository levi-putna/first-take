import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { GitCommitHorizontal } from "lucide-react";
import { Eyebrow, GlassSurface, enterAt, springCard } from "../components/Act3Ui";
import { theme } from "../components/theme";

/**
 * Glass commit toast: video lands in the same commit as the code.
 */
export default function CommitToast({
  message = "Update nest + explainer",
}: {
  message?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const card = enterAt({ frame, fps, config: springCard });
  const check = spring({
    frame: frame - 10,
    fps,
    config: { damping: 12, stiffness: 180, mass: 0.5 },
  });
  const fadeOut = interpolate(frame, [55, 75], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cardWidth = Math.min(width * 0.38, 520);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: width * 0.08,
          bottom: height * 0.12,
          width: cardWidth,
          opacity: Math.min(1, card) * fadeOut,
          transform: `translate3d(0, ${(1 - Math.min(1, card)) * 28}px, 0) scale(${0.92 + Math.min(1, card) * 0.08})`,
        }}
      >
        <GlassSurface padding={20}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: theme.magenta,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transform: `scale(${0.7 + Math.min(1, check) * 0.3})`,
                boxShadow: "0 8px 20px rgba(255,0,115,0.35)",
              }}
            >
              <GitCommitHorizontal size={22} color={theme.white} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Eyebrow>Commit</Eyebrow>
              <div
                style={{
                  color: theme.white,
                  fontFamily: theme.fontDisplay,
                  fontWeight: 700,
                  fontSize: Math.max(18, width * 0.018),
                  letterSpacing: "-0.02em",
                  lineHeight: 1.2,
                  marginTop: 4,
                }}
              >
                {message}
              </div>
              <div
                style={{
                  marginTop: 6,
                  color: theme.magentaSoft,
                  fontFamily: theme.fontMono,
                  fontSize: Math.max(12, width * 0.011),
                  opacity: 0.85,
                }}
              >
                app/Timeline.tsx · video/scenes/NestExplainer.tsx
              </div>
            </div>
          </div>
        </GlassSurface>
      </div>
    </AbsoluteFill>
  );
}
