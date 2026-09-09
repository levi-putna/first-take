import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Pause, SkipBack, SkipForward } from "lucide-react";
import {
  AppMark,
  GlassSurface,
  enterAt,
  springCard,
} from "../components/Act3Ui";
import { theme } from "../components/theme";

/**
 * Act 3: a complete Now Playing bar. Playhead eases, then snaps.
 */
export default function TimingShot() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const enter = enterAt({ frame, fps, config: springCard });
  const progress = interpolate(
    frame,
    [0, 18, 22, 34],
    [0.22, 0.44, 0.8, 0.9],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const seconds = 4 + progress * 4;
  const current = formatClock(seconds);
  const remain = formatClock(Math.max(0, 12 - seconds));
  const snapFlash = interpolate(frame, [18, 20, 24], [0, 0.35, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const playerWidth = Math.min(width * 0.62, 920);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          backgroundColor: theme.white,
          opacity: snapFlash,
          mixBlendMode: "overlay",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: (width - playerWidth) / 2,
          bottom: height * 0.08,
          width: playerWidth,
          opacity: Math.min(1, enter),
          transform: `translateY(${(1 - enter) * 36}px) scale(${0.94 + enter * 0.06})`,
        }}
      >
        <GlassSurface padding="18px 22px" radius={26}>
          {/* Identity */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 16,
            }}
          >
            <AppMark size={48} draw={1} />
            <div style={{ flex: 1 }}>
              <div
                style={{
                  color: theme.white,
                  fontFamily: theme.fontDisplay,
                  fontWeight: 700,
                  fontSize: Math.max(22, width * 0.02),
                  letterSpacing: "-0.03em",
                }}
              >
                Title card
              </div>
              <div
                style={{
                  color: "rgba(255,255,255,0.5)",
                  fontFamily: theme.fontBody,
                  fontSize: Math.max(14, width * 0.013),
                }}
              >
                What it is · adjust timing
              </div>
            </div>
            <div
              style={{
                color: theme.white,
                fontFamily: theme.fontMono,
                fontWeight: 700,
                fontSize: Math.max(28, width * 0.028),
                letterSpacing: "-0.04em",
              }}
            >
              {current}
            </div>
          </div>

          {/* Scrubber */}
          <div
            style={{
              position: "relative",
              height: 6,
              borderRadius: 3,
              backgroundColor: "rgba(255,255,255,0.16)",
              marginBottom: 10,
            }}
          >
            <div
              style={{
                width: `${progress * 100}%`,
                height: "100%",
                borderRadius: 3,
                backgroundColor: theme.magenta,
                boxShadow: `0 0 16px ${theme.magenta}`,
              }}
            />
            <div
              style={{
                position: "absolute",
                top: -6,
                left: `${progress * 100}%`,
                width: 18,
                height: 18,
                marginLeft: -9,
                borderRadius: "50%",
                backgroundColor: theme.white,
                boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
              }}
            />
          </div>

          {/* Transport */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{
                color: "rgba(255,255,255,0.45)",
                fontFamily: theme.fontMono,
                fontSize: 13,
              }}
            >
              {current}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <SkipBack size={18} color="rgba(255,255,255,0.7)" />
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  backgroundColor: theme.white,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Pause size={16} color={theme.plum} fill={theme.plum} />
              </div>
              <SkipForward size={18} color="rgba(255,255,255,0.7)" />
            </div>
            <span
              style={{
                color: "rgba(255,255,255,0.45)",
                fontFamily: theme.fontMono,
                fontSize: 13,
              }}
            >
              -{remain}
            </span>
          </div>
        </GlassSurface>
      </div>
    </AbsoluteFill>
  );
}

/**
 * mm:ss from a seconds value.
 */
function formatClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(whole / 60)).padStart(2, "0");
  const ss = String(whole % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
