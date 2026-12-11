import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { HookClipDemo } from "../components/HookClipDemo";
import { theme } from "../components/theme";

/**
 * Opening hook: a clip versus a project you can actually edit.
 * When `showPromptDemo` is on, the title stays and a generate-then-clip
 * beat plays on the right.
 */
export default function HookScene({
  eyebrow = "The other half of the job",
  headline = "Most AI video tools give you a clip.",
  support = "First Take gives you a project you can edit.",
  showPromptDemo = false,
  prompt = "A boy standing out in the grass. He reaches up and plucks the moon out of the sky",
  clipSrc = "assets/clips/bad hands.mp4",
  badgeLeft = 70,
  badgeTop = 22,
}: {
  eyebrow?: string;
  headline?: string;
  support?: string;
  showPromptDemo?: boolean;
  prompt?: string;
  clipSrc?: string;
  /** Badge left edge as a percent of composition width. */
  badgeLeft?: number;
  /** Badge top edge as a percent of composition height. */
  badgeTop?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const kickerOpacity = interpolate(frame, [0, 0.35 * fps], [0, 1], {
    extrapolateRight: "clamp",
  });
  const headlineOpacity = interpolate(frame, [0.15 * fps, 0.55 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const headlineY = interpolate(frame, [0.15 * fps, 0.55 * fps], [24, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const supportFrom = showPromptDemo ? 10 * fps : 0.7 * fps;
  const supportOpacity = interpolate(
    frame,
    [supportFrom, supportFrom + 0.4 * fps],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.plum,
        justifyContent: showPromptDemo ? "flex-start" : "center",
        padding: width * 0.08,
        boxSizing: "border-box",
      }}
    >
      {/* Title lockup */}
      <div
        style={{
          position: showPromptDemo ? "relative" : undefined,
          maxWidth: showPromptDemo ? width * 0.38 : undefined,
          paddingTop: showPromptDemo ? height * 0.04 : 0,
        }}
      >
        {/* Eyebrow */}
        <div
          style={{
            opacity: kickerOpacity,
            color: theme.magenta,
            fontFamily: theme.fontBody,
            fontWeight: 600,
            fontSize: Math.max(12, width * 0.012),
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            marginBottom: height * 0.03,
          }}
        >
          {eyebrow}
        </div>

        {/* Headline */}
        <div
          style={{
            opacity: headlineOpacity,
            transform: `translateY(${headlineY}px)`,
            color: theme.white,
            fontFamily: theme.fontDisplay,
            fontWeight: 700,
            fontSize: Math.max(
              32,
              width * (showPromptDemo ? 0.036 : 0.048),
            ),
            lineHeight: 1.15,
            maxWidth: showPromptDemo ? "9.5em" : "16em",
            letterSpacing: "-0.02em",
          }}
        >
          {headline}
        </div>

        {/* Support line */}
        <div
          style={{
            opacity: supportOpacity,
            marginTop: height * 0.04,
            color: theme.magentaSoft,
            fontFamily: theme.fontBody,
            fontSize: Math.max(18, width * 0.02),
            lineHeight: 1.4,
            maxWidth: "22em",
          }}
        >
          {support}
        </div>
      </div>

      {/* Prompt, generation, player, badge */}
      {showPromptDemo ? (
        <AbsoluteFill>
          <HookClipDemo
            prompt={prompt}
            clipSrc={clipSrc}
            badgeLeft={badgeLeft}
            badgeTop={badgeTop}
          />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
}
