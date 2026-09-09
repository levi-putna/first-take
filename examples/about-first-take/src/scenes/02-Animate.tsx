import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Activity, Move, Orbit, Zap } from "lucide-react";
import {
  Eyebrow,
  GlassSurface,
  enterAt,
  springCard,
  springSnappy,
} from "../components/Act3Ui";
import { theme } from "../components/theme";

const ROWS = [
  { label: "Spring", value: "1.00", Icon: Zap, delay: 0 },
  { label: "Ease", value: "cubic", Icon: Activity, delay: 4 },
  { label: "Stagger", value: "4f", Icon: Move, delay: 8 },
  { label: "Orbit", value: "on", Icon: Orbit, delay: 10 },
] as const;

/**
 * Act 3: a complete motion inspector. Rows fly in with overshoot, then
 * the toggles click on. TitlePreview under this shot supplies the 3D tilt.
 */
export default function AnimateShot() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const panel = enterAt({ frame, fps, config: springCard });
  const panelWidth = Math.min(width * 0.28, 420);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          right: width * 0.05,
          top: height * 0.34,
          width: panelWidth,
          opacity: Math.min(1, panel),
          transform: `translate3d(${(1 - panel) * 40}px, ${(1 - panel) * 24}px, 0) rotate(${(1 - panel) * 4}deg)`,
        }}
      >
        <GlassSurface padding={18}>
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div>
              <Eyebrow>Animate</Eyebrow>
              <div
                style={{
                  color: theme.white,
                  fontFamily: theme.fontDisplay,
                  fontWeight: 700,
                  fontSize: Math.max(22, width * 0.02),
                  letterSpacing: "-0.03em",
                }}
              >
                Motion
              </div>
            </div>
            <div
              style={{
                color: "rgba(255,255,255,0.4)",
                fontFamily: theme.fontMono,
                fontSize: 12,
              }}
            >
              4 props
            </div>
          </div>

          {/* Inspector rows */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {ROWS.map((row) => {
              const local = enterAt({
                frame,
                fps,
                delay: row.delay,
                config: springSnappy,
              });
              const on = interpolate(
                frame,
                [row.delay + 10, row.delay + 16],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              );
              return (
                <div
                  key={row.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 12px",
                    borderRadius: 14,
                    backgroundColor: "rgba(255,255,255,0.05)",
                    opacity: local,
                    transform: `translateX(${(1 - local) * 22}px)`,
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      backgroundColor: "rgba(255,0,115,0.16)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <row.Icon size={14} color={theme.magenta} strokeWidth={2.3} />
                  </div>
                  <div
                    style={{
                      flex: 1,
                      color: theme.white,
                      fontFamily: theme.fontBody,
                      fontWeight: 600,
                      fontSize: Math.max(15, width * 0.014),
                    }}
                  >
                    {row.label}
                  </div>
                  <div
                    style={{
                      color: theme.magentaSoft,
                      fontFamily: theme.fontMono,
                      fontSize: 13,
                      marginRight: 6,
                    }}
                  >
                    {row.value}
                  </div>
                  <Toggle on={on} />
                </div>
              );
            })}
          </div>
        </GlassSurface>
      </div>
    </AbsoluteFill>
  );
}

/**
 * iOS-style switch that fills as the row lands.
 */
function Toggle({ on }: { on: number }) {
  return (
    <div
      style={{
        width: 38,
        height: 22,
        borderRadius: 11,
        backgroundColor:
          on > 0.5 ? theme.magenta : "rgba(255,255,255,0.16)",
        position: "relative",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 2,
          left: 2 + on * 16,
          width: 18,
          height: 18,
          borderRadius: "50%",
          backgroundColor: theme.white,
          boxShadow: "0 2px 6px rgba(0,0,0,0.28)",
        }}
      />
    </div>
  );
}
