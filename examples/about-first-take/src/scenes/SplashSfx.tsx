import { AbsoluteFill, useSequenceDuration } from "first-take";
import { Audio, staticFile } from "first-take/media";

/**
 * Map a 0–100 volume percent into a clamped 0–1 Audio gain.
 */
function gainFromPercent({ percent }: { percent: number }): number {
  return Math.max(0, Math.min(1, percent / 100));
}

/**
 * One-shot SFX clip. Place each hit on the SFX track and drag to time it.
 */
export default function SplashSfx({
  src = "assets/audio/sfx/card-flip.wav",
  volumePercent = 70,
}: {
  src?: string;
  volumePercent?: number;
}) {
  const sequenceDuration = useSequenceDuration();
  const gain = gainFromPercent({ percent: volumePercent });

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Plays for this scene’s duration on the timeline */}
      <Audio
        src={staticFile(src)}
        durationInFrames={sequenceDuration}
        volume={gain}
      />
    </AbsoluteFill>
  );
}
