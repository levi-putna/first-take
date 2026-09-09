import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";
import { theme } from "../components/theme";
import {
  DEFAULT_HEADLINE,
  DEFAULT_SUPPORT,
  TitleCardFace,
} from "../components/TitleCardShared";

/**
 * Continuous TitleCard under Act 3. Lands simple; later shots tilt it.
 */
export default function TitlePreview({
  headline = DEFAULT_HEADLINE,
  support = DEFAULT_SUPPORT,
  previewInFrame = 338,
  act3StartFrame = 380,
  cameraTiltDeg = 0,
}: {
  headline?: string;
  support?: string;
  previewInFrame?: number;
  act3StartFrame?: number;
  cameraTiltDeg?: number;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  // Local frame 0 is nest previewInFrame. Convert nest beats to local.
  const toLocal = (nestFrame: number) => nestFrame - previewInFrame;
  const act3Local = toLocal(act3StartFrame);
  const animateLocal = toLocal(461);
  const cutLocal = toLocal(503);
  const timingLocal = toLocal(534);
  const passLocal = toLocal(573);

  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.8 },
  });

  const tiltY =
    frame >= animateLocal
      ? interpolate(
          frame,
          [animateLocal, animateLocal + 18, passLocal, passLocal + 28],
          [0, 16, 16, 24],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      : cameraTiltDeg;
  const tiltX =
    frame >= animateLocal
      ? interpolate(
          frame,
          [animateLocal, animateLocal + 22, passLocal, passLocal + 32],
          [0, -10, -10, -14],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      : 0;
  const cutTwist =
    frame >= cutLocal && frame < cutLocal + 10
      ? interpolate(
          frame,
          [cutLocal, cutLocal + 3, cutLocal + 10],
          [0, -4, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      : 0;
  const rotateZ =
    (frame >= passLocal
      ? interpolate(frame, [passLocal, passLocal + 36], [0, -8], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0) + cutTwist;

  const cutScale =
    frame >= cutLocal && frame < cutLocal + 28
      ? interpolate(
          frame,
          [cutLocal, cutLocal + 3, cutLocal + 28],
          [1, 1.62, 1.62],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      : frame >= cutLocal + 28 && frame < passLocal
        ? interpolate(frame, [cutLocal + 28, cutLocal + 32], [1.62, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        : 1;

  const passScale =
    frame >= passLocal
      ? interpolate(frame, [passLocal, passLocal + 36], [1, 1.14], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const preActScale = interpolate(
    frame,
    [0, 12, Math.max(12, act3Local)],
    [0.9, 1, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const graphicsPulse =
    frame >= act3Local && frame < animateLocal
      ? interpolate(
          frame,
          [act3Local, act3Local + 10, act3Local + 22],
          [1, 1.045, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      : 1;

  const scale =
    preActScale *
    graphicsPulse *
    cutScale *
    passScale *
    Math.min(1, 0.85 + enter * 0.15);
  const opacity = Math.min(1, enter * 1.2);

  const timeWarp =
    frame >= timingLocal && frame < passLocal
      ? interpolate(
          frame,
          [timingLocal, timingLocal + 16, timingLocal + 20],
          [1, 0.9, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      : 1;
  const floatY = frame > 14 ? Math.sin((frame - 14) * 0.075) * 7 : 0;

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity,
      }}
    >
      {/* Soft vignette once we are in the card world */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 45%, ${theme.plumMid} 0%, ${theme.plum} 70%)`,
          opacity: interpolate(frame, [0, 10], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />

      <div
        style={{
          transform: `translateY(${floatY}px) scale(${scale * timeWarp})`,
          transformOrigin: "center center",
        }}
      >
        <TitleCardFace
          headline={headline}
          support={support}
          width={width}
          height={height}
          tiltX={tiltX}
          tiltY={tiltY}
          rotateZ={rotateZ}
          opacity={1}
        />
      </div>
    </AbsoluteFill>
  );
}
