import {
  AbsoluteFill,
  interpolate,
  useVideoConfig,
} from "first-take";
import { Audio, staticFile } from "first-take/media";

/**
 * Map a 0–100 volume percent into a clamped 0–1 Audio gain.
 */
function gainFromPercent({ percent }: { percent: number }): number {
  return Math.max(0, Math.min(1, percent / 100));
}

/**
 * Transparent full-length mix: looping bed plus delayed narration.
 * Bed volume percents are scene props so they can be tweaked in the studio.
 */
export default function Mix({
  bed,
  narration,
  voStartFrame = 239,
  bedVolumePercent = 12,
  bedVolumeUnderVoPercent = 8,
  bedFadeInSeconds = 0.8,
  bedFadeOutSeconds = 1.2,
}: {
  bed?: string;
  narration?: string;
  voStartFrame?: number;
  bedVolumePercent?: number;
  bedVolumeUnderVoPercent?: number;
  bedFadeInSeconds?: number;
  bedFadeOutSeconds?: number;
}) {
  const { fps, durationInFrames } = useVideoConfig();
  const fadeInFrames = Math.max(1, Math.round(bedFadeInSeconds * fps));
  const fadeOutFrames = Math.max(1, Math.round(bedFadeOutSeconds * fps));
  const leadInGain = gainFromPercent({ percent: bedVolumePercent });
  const underVoGain = gainFromPercent({ percent: bedVolumeUnderVoPercent });

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Looping music bed, quieter once narration starts */}
      {bed ? (
        <Audio
          src={staticFile(bed)}
          loop
          volume={(localFrame) => {
            const peak =
              localFrame >= voStartFrame ? underVoGain : leadInGain;
            const fadeIn = interpolate(
              localFrame,
              [0, fadeInFrames],
              [0, peak],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            );
            const held = localFrame < fadeInFrames ? fadeIn : peak;
            return (
              held *
              interpolate(
                localFrame,
                [durationInFrames - fadeOutFrames, durationInFrames],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              )
            );
          }}
        />
      ) : null}
      {/* Voice-over after the splash lockup */}
      {narration ? (
        <Audio src={staticFile(narration)} startFromFrame={voStartFrame} />
      ) : null}
    </AbsoluteFill>
  );
}
