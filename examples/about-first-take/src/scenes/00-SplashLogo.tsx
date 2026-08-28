import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { AnimatedLogoMark, splashTiming } from "../components/AnimatedLogo";
import { theme } from "../components/theme";

/**
 * Transparent splash lockup: animated mark plus First Take wordmark.
 * Sit this on a track above BrandBackground.
 */
export default function SplashLogo({
  label = "First Take",
}: {
  label?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = splashTiming({ fps });
  const markSize = Math.round(Math.min(width, height) * 0.32);
  const wordmarkOpacity = interpolate(
    frame,
    [t.wordmarkStart, t.wordmarkEnd],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const wordmarkY = interpolate(
    frame,
    [t.wordmarkStart, t.wordmarkEnd],
    [16, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const lockupOpacity = interpolate(
    frame,
    [t.fadeOutStart, t.durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: lockupOpacity,
      }}
    >
      {/* Logo + wordmark */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <AnimatedLogoMark size={markSize} />
        <div
          style={{
            marginTop: height * 0.035,
            opacity: wordmarkOpacity,
            transform: `translateY(${wordmarkY}px)`,
            color: theme.white,
            fontFamily: theme.fontDisplay,
            fontWeight: 700,
            fontSize: Math.min(width, height) * 0.055,
            letterSpacing: "-0.03em",
          }}
        >
          {label}
        </div>
      </div>
    </AbsoluteFill>
  );
}
