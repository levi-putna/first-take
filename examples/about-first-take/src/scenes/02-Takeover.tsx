import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { theme } from "../components/theme";
import {
  DEFAULT_HEADLINE,
  DEFAULT_SUPPORT,
  titleCardSource,
} from "../components/TitleCardShared";

/**
 * Smash zoom from the IDE into the TitleCard: tunnel, bloom, match-cut.
 * The door into Act 3, not the destination.
 */
export default function Takeover({
  headline = DEFAULT_HEADLINE,
  support = DEFAULT_SUPPORT,
  smashScale = 2.6,
  bloomPeak = 0.85,
  takeoverDurationFrames = 47,
}: {
  headline?: string;
  support?: string;
  smashScale?: number;
  bloomPeak?: number;
  takeoverDurationFrames?: number;
}) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const source = titleCardSource({ headline, supportLine: support });
  const lines = source.split("\n");

  const zoom = interpolate(frame, [0, 22], [1, smashScale], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const blur = interpolate(frame, [0, 18, 28], [0, 16, 4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const codeOpacity = interpolate(frame, [0, 18, 30], [1, 0.55, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bloom = interpolate(
    frame,
    [14, 20, 28, 36],
    [0, bloomPeak, bloomPeak * 0.55, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const cardIn = interpolate(frame, [22, 36], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const fadeOut = interpolate(
    frame,
    [takeoverDurationFrames - 8, takeoverDurationFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      {/* Flying code tunnel */}
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          opacity: codeOpacity,
          filter: `blur(${blur}px)`,
          transform: `scale(${zoom})`,
          transformOrigin: "center 40%",
          perspective: 900,
        }}
      >
        <div
          style={{
            width: Math.min(width * 0.7, 1100),
            fontFamily: theme.fontMono,
            fontSize: Math.max(18, width * 0.018),
            lineHeight: 1.55,
            color: theme.white,
            whiteSpace: "pre",
          }}
        >
          {lines.map((line, index) => {
            const fly = interpolate(frame, [0, 24], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const z = (index - lines.length / 2) * 40 * fly;
            const y = (index - 3) * 8 * fly;
            const isHeadline = line.includes("<h1>");
            return (
              <div
                key={index}
                style={{
                  transform: `translateZ(${z}px) translateY(${y}px)`,
                  color: isHeadline ? theme.magentaSoft : "rgba(255,255,255,0.85)",
                  opacity: interpolate(fly, [0, 0.7, 1], [1, 1, isHeadline ? 0.3 : 0]),
                }}
              >
                {line || "\u00A0"}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* Magenta / white bloom */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 45%, ${theme.magenta} 0%, ${theme.white} 35%, transparent 70%)`,
          opacity: bloom,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {/* Match-cut headline resolving into the card world */}
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          opacity: cardIn,
        }}
      >
        <div
          style={{
            transform: `scale(${interpolate(cardIn, [0, 1], [1.35, 1])})`,
            color: theme.white,
            fontFamily: theme.fontDisplay,
            fontWeight: 700,
            fontSize: Math.max(48, width * 0.07),
            letterSpacing: "-0.03em",
            textShadow: `0 0 ${40 * bloom}px ${theme.magenta}`,
          }}
        >
          {headline}
        </div>
        <div
          style={{
            position: "absolute",
            bottom: height * 0.28,
            opacity: interpolate(cardIn, [0.4, 1], [0, 1]),
            color: theme.magentaSoft,
            fontFamily: theme.fontBody,
            fontSize: Math.max(18, width * 0.018),
          }}
        >
          {support}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
