import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Check } from "lucide-react";
import {
  Eyebrow,
  GlassSurface,
  enterAt,
  springCard,
  springSnappy,
} from "../components/Act3Ui";
import { theme } from "../components/theme";

const VERBS = [
  "Build scenes",
  "Create graphics",
  "Add overlays",
  "Animate",
  "Cut footage",
  "Adjust timing",
] as const;

/**
 * Act 3 climax: a complete recap card. Rows tick in, then the lockup holds.
 */
export default function PassShot() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const fly = interpolate(frame, [0, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const blur = interpolate(frame, [0, 8, 20], [0, 6, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const card = enterAt({ frame, fps, delay: 4, config: springCard });
  const hold = enterAt({ frame, fps, delay: 26, config: springSnappy });
  const cardWidth = Math.min(width * 0.3, 460);

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        filter: blur > 0 ? `blur(${blur}px)` : undefined,
      }}
    >
      {/* Light streak */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(${118 + fly * 16}deg, transparent 32%, rgba(255,0,115,0.22) 50%, transparent 68%)`,
          opacity: interpolate(fly, [0, 0.35, 1], [0, 0.85, 0.28]),
          transform: `rotate(${-6 + fly * -3}deg) scale(${1 + fly * 0.16})`,
        }}
      />

      {/* Recap card */}
      <div
        style={{
          position: "absolute",
          left: (width - cardWidth) / 2,
          bottom: height * 0.045,
          width: cardWidth,
          opacity: Math.min(1, card),
          transform: `translateY(${(1 - card) * 32}px) rotate(${(1 - card) * -3}deg)`,
        }}
      >
        <GlassSurface padding={20} radius={24}>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <div>
              <Eyebrow>Another pass</Eyebrow>
              <div
                style={{
                  color: theme.white,
                  fontFamily: theme.fontDisplay,
                  fontWeight: 700,
                  fontSize: Math.max(24, width * 0.022),
                  letterSpacing: "-0.03em",
                }}
              >
                All in
              </div>
            </div>
            <div
              style={{
                opacity: hold,
                color: theme.magentaSoft,
                fontFamily: theme.fontMono,
                fontSize: 13,
              }}
            >
              6 / 6
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {VERBS.map((verb, index) => {
              const local = enterAt({
                frame,
                fps,
                delay: 8 + index * 3,
                config: springSnappy,
              });
              return (
                <div
                  key={verb}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "7px 8px",
                    opacity: local,
                    transform: `translateX(${(1 - local) * 16}px)`,
                  }}
                >
                  <div
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      backgroundColor: theme.magenta,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: `scale(${0.4 + local * 0.6})`,
                    }}
                  >
                    <Check size={13} color={theme.white} strokeWidth={3} />
                  </div>
                  <div
                    style={{
                      color: theme.white,
                      fontFamily: theme.fontBody,
                      fontWeight: 600,
                      fontSize: Math.max(15, width * 0.014),
                    }}
                  >
                    {verb}
                  </div>
                </div>
              );
            })}
          </div>
        </GlassSurface>
      </div>
    </AbsoluteFill>
  );
}
