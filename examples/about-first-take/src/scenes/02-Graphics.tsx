import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import {
  AppMark,
  Eyebrow,
  GlassSurface,
  enterAt,
  springCard,
  springSnappy,
} from "../components/Act3Ui";
import { theme } from "../components/theme";

const KIT = [
  { label: "Mark", delay: 10 },
  { label: "Line", delay: 13 },
  { label: "Glow", delay: 16 },
  { label: "Type", delay: 19 },
] as const;

/**
 * Act 3: a complete brand-kit widget, not loose shards.
 * Lands left of the TitleCard and stays as product chrome.
 */
export default function GraphicsShot() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const card = enterAt({ frame, fps, config: springCard });
  const markDraw = interpolate(frame, [4, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const inner = interpolate(frame, [8, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const widgetWidth = Math.min(width * 0.26, 400);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Brand-kit widget */}
      <div
        style={{
          position: "absolute",
          left: width * 0.055,
          top: height * 0.16,
          width: widgetWidth,
          opacity: Math.min(1, card),
          transform: `translate3d(${(1 - card) * -48}px, ${(1 - card) * 18}px, 0) scale(${0.88 + card * 0.12})`,
        }}
      >
        <GlassSurface padding={22}>
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginBottom: 18,
              opacity: inner,
            }}
          >
            <AppMark size={44} draw={markDraw} />
            <div>
              <Eyebrow>Graphics</Eyebrow>
              <div
                style={{
                  color: theme.white,
                  fontFamily: theme.fontDisplay,
                  fontWeight: 700,
                  fontSize: Math.max(22, width * 0.02),
                  letterSpacing: "-0.03em",
                  lineHeight: 1.15,
                }}
              >
                Brand kit
              </div>
            </div>
          </div>

          {/* Drawn mark preview */}
          <div
            style={{
              height: 92,
              borderRadius: 16,
              background:
                "linear-gradient(180deg, rgba(255,0,115,0.16) 0%, rgba(255,255,255,0.04) 100%)",
              border: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <svg width={140} height={72} viewBox="0 0 140 72">
              <path
                d="M12 50 C 28 12, 112 8, 128 46"
                fill="none"
                stroke={theme.magenta}
                strokeWidth="7"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - markDraw}
              />
              <circle
                cx="124"
                cy="52"
                r="7"
                fill={theme.magenta}
                opacity={markDraw}
              />
            </svg>
          </div>

          {/* Kit tiles */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
            }}
          >
            {KIT.map((item) => {
              const local = enterAt({
                frame,
                fps,
                delay: item.delay,
                config: springSnappy,
              });
              return (
                <div
                  key={item.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 12,
                    backgroundColor: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: theme.white,
                    fontFamily: theme.fontBody,
                    fontWeight: 600,
                    fontSize: Math.max(13, width * 0.012),
                    opacity: local,
                    transform: `translateY(${(1 - local) * 12}px)`,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      backgroundColor: theme.magenta,
                      opacity: 0.85,
                    }}
                  />
                  {item.label}
                </div>
              );
            })}
          </div>
        </GlassSurface>
      </div>

      {/* Accent underline under the TitleCard */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: height * 0.7,
          width:
            width *
            0.26 *
            interpolate(frame, [8, 26], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.out(Easing.cubic),
            }),
          height: 5,
          marginLeft:
            -(width *
              0.13 *
              interpolate(frame, [8, 26], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.out(Easing.cubic),
              })),
          backgroundColor: theme.magenta,
          borderRadius: 3,
          boxShadow: `0 0 22px ${theme.magenta}`,
        }}
      />
    </AbsoluteFill>
  );
}
