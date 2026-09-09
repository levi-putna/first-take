import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { Bell } from "lucide-react";
import {
  AppMark,
  GlassSurface,
  enterAt,
  springCard,
  springSnappy,
} from "../components/Act3Ui";
import { theme } from "../components/theme";

/**
 * Act 3: a complete iOS notification and a Live Activity pill.
 */
export default function OverlaysShot() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const banner = enterAt({ frame, fps, config: springCard });
  const actions = enterAt({
    frame,
    fps,
    delay: 8,
    config: springSnappy,
  });
  const live = enterAt({
    frame,
    fps,
    delay: 10,
    config: springSnappy,
  });
  const pulse = 0.7 + (Math.sin(frame * 0.28) * 0.5 + 0.5) * 0.3;
  const bannerWidth = Math.min(width * 0.34, 500);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Notification banner */}
      <div
        style={{
          position: "absolute",
          right: width * 0.05,
          top: height * 0.1,
          width: bannerWidth,
          opacity: Math.min(1, banner),
          transform: `translate3d(0, ${(1 - banner) * -56}px, 0) scale(${0.94 + banner * 0.06})`,
        }}
      >
        <GlassSurface padding={0} radius={24}>
          {/* Grabber */}
          <div
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: "rgba(255,255,255,0.22)",
              margin: "10px auto 0",
            }}
          />

          {/* Identity row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 18px 8px",
            }}
          >
            <AppMark size={28} draw={1} />
            <div
              style={{
                color: "rgba(255,255,255,0.62)",
                fontFamily: theme.fontBody,
                fontWeight: 600,
                fontSize: Math.max(12, width * 0.011),
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                flex: 1,
              }}
            >
              First Take
            </div>
            <div
              style={{
                color: "rgba(255,255,255,0.4)",
                fontFamily: theme.fontBody,
                fontSize: Math.max(12, width * 0.011),
              }}
            >
              now
            </div>
          </div>

          {/* Copy */}
          <div style={{ padding: "0 18px 14px" }}>
            <div
              style={{
                color: theme.white,
                fontFamily: theme.fontDisplay,
                fontWeight: 700,
                fontSize: Math.max(22, width * 0.02),
                letterSpacing: "-0.03em",
                marginBottom: 6,
              }}
            >
              Scene ready
            </div>
            <div
              style={{
                color: "rgba(255,255,255,0.68)",
                fontFamily: theme.fontBody,
                fontSize: Math.max(15, width * 0.014),
                lineHeight: 1.4,
              }}
            >
              Title card is live on the timeline.
            </div>
          </div>

          {/* Actions */}
          <div
            style={{
              display: "flex",
              borderTop: "1px solid rgba(255,255,255,0.1)",
              opacity: actions,
            }}
          >
            <ActionCell label="Dismiss" muted />
            <ActionCell label="Open preview" />
          </div>
        </GlassSurface>
      </div>

      {/* Live Activity pill */}
      <div
        style={{
          position: "absolute",
          left: width * 0.07,
          top: height * 0.64,
          opacity: Math.min(1, live),
          transform: `translateY(${(1 - live) * 28}px) scale(${0.7 + live * 0.3})`,
        }}
      >
        <GlassSurface
          radius={999}
          padding="12px 18px"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              backgroundColor: theme.magenta,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Bell size={16} color={theme.white} strokeWidth={2.4} />
          </div>
          <div>
            <div
              style={{
                color: theme.white,
                fontFamily: theme.fontBody,
                fontWeight: 700,
                fontSize: Math.max(15, width * 0.014),
              }}
            >
              Overlay
            </div>
            <div
              style={{
                color: "rgba(255,255,255,0.5)",
                fontFamily: theme.fontBody,
                fontSize: Math.max(12, width * 0.011),
              }}
            >
              Live on preview
            </div>
          </div>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: theme.magenta,
              opacity: pulse,
              boxShadow: `0 0 10px ${theme.magenta}`,
              marginLeft: 8,
            }}
          />
        </GlassSurface>
      </div>
    </AbsoluteFill>
  );
}

/**
 * Notification footer button.
 */
function ActionCell({
  label,
  muted = false,
}: {
  label: string;
  muted?: boolean;
}) {
  return (
    <div
      style={{
        flex: 1,
        textAlign: "center",
        padding: "13px 8px",
        color: muted ? "rgba(255,255,255,0.5)" : theme.magenta,
        fontFamily: theme.fontBody,
        fontWeight: 600,
        fontSize: 15,
        borderLeft: muted
          ? undefined
          : "1px solid rgba(255,255,255,0.1)",
      }}
    >
      {label}
    </div>
  );
}
