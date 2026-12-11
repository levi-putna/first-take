import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { OutroLogoMark, outroTiming } from "../components/AnimatedLogo";
import { theme } from "../components/theme";
import { typedTextOverDuration } from "../components/typing";

/**
 * Closing CTA: logo flies in (no dot), dot lands and holds ~2s as record,
 * flips to play for ~2s, then back to record. Try First Take + create console.
 */
export default function OutroScene({
  cta = "Try First Take",
  command = "npx first-take create my-video",
  label = "First Take",
}: {
  cta?: string;
  command?: string;
  label?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = outroTiming({ fps });

  const fly = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.75 },
  });
  const flyY = interpolate(fly, [0, 1], [56, 0]);
  const flyScale = interpolate(fly, [0, 1], [0.82, 1]);

  const wordOpacity = interpolate(
    frame,
    [t.wordmarkStart, t.wordmarkEnd],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const ctaOpacity = interpolate(
    frame,
    [t.ctaStart, t.ctaStart + 16],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const ctaY = interpolate(frame, [t.ctaStart, t.ctaStart + 16], [14, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const consoleIn = spring({
    frame: frame - t.consoleStart,
    fps,
    config: { damping: 14, stiffness: 140, mass: 0.65 },
  });
  const typed = typedTextOverDuration({
    text: command,
    frame,
    startFrame: t.typeStart,
    durationFrames: t.typeDuration,
  });
  const caretOn = frame % 16 < 10;

  const markSize = Math.round(Math.min(width, height) * 0.22);
  const consoleWidth = Math.min(width * 0.56, 720);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.plum,
        alignItems: "center",
        justifyContent: "center",
        padding: width * 0.06,
        boxSizing: "border-box",
      }}
    >
      {/* Soft field */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 55% 50% at 50% 40%, rgba(255,0,115,0.14) 0%, rgba(26,6,18,0) 70%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: `translateY(${flyY}px) scale(${flyScale})`,
          opacity: Math.min(1, fly * 1.4),
        }}
      >
        {/* Logo lockup */}
        <OutroLogoMark size={markSize} />
        <div
          style={{
            marginTop: height * 0.028,
            opacity: wordOpacity,
            color: theme.white,
            fontFamily: theme.fontDisplay,
            fontWeight: 700,
            fontSize: Math.min(width, height) * 0.048,
            letterSpacing: "-0.03em",
          }}
        >
          {label}
        </div>

        {/* CTA */}
        <div
          style={{
            marginTop: height * 0.04,
            opacity: ctaOpacity,
            transform: `translateY(${ctaY}px)`,
            backgroundColor: theme.magenta,
            color: theme.white,
            fontFamily: theme.fontBody,
            fontWeight: 700,
            fontSize: Math.max(18, width * 0.02),
            padding: `${height * 0.016}px ${width * 0.028}px`,
            borderRadius: 999,
            boxShadow: "0 12px 32px rgba(255,0,115,0.35)",
            letterSpacing: "-0.01em",
          }}
        >
          {cta}
        </div>

        {/* Create console */}
        <div
          style={{
            marginTop: height * 0.045,
            width: consoleWidth,
            opacity: Math.min(1, Math.max(0, consoleIn)),
            transform: `translateY(${(1 - Math.min(1, Math.max(0, consoleIn))) * 20}px)`,
            backgroundColor: "#12040E",
            border: "1px solid rgba(255,255,255,0.14)",
            borderRadius: 12,
            boxShadow:
              "0 1px 0 rgba(255,255,255,0.08) inset, 0 24px 48px rgba(0,0,0,0.4)",
            overflow: "hidden",
          }}
        >
          {/* Traffic lights */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "10px 14px",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            {["#FF5F57", "#FEBC2E", "#28C840"].map((colour) => (
              <span
                key={colour}
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  backgroundColor: colour,
                }}
              />
            ))}
            <span
              style={{
                marginLeft: 8,
                color: "rgba(255,255,255,0.35)",
                fontFamily: theme.fontMono,
                fontSize: Math.max(11, width * 0.01),
              }}
            >
              terminal
            </span>
          </div>
          {/* Prompt + typed command */}
          <div
            style={{
              padding: "16px 18px 18px",
              fontFamily: theme.fontMono,
              fontSize: Math.max(15, width * 0.015),
              color: theme.white,
              display: "flex",
              alignItems: "center",
              gap: 10,
              minHeight: 52,
            }}
          >
            <span style={{ color: theme.magenta }}>$</span>
            <span>
              {typed}
              {frame >= t.typeStart ? (
                <span
                  style={{
                    display: "inline-block",
                    width: 2,
                    height: "0.95em",
                    marginLeft: 2,
                    backgroundColor: caretOn ? theme.magenta : "transparent",
                    verticalAlign: "text-bottom",
                  }}
                />
              ) : null}
            </span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}
