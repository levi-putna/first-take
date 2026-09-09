import { AbsoluteFill, useSequenceDuration } from "first-take";
import { Audio, staticFile } from "first-take/media";

/**
 * Map a 0–100 volume percent into a clamped 0–1 Audio gain.
 */
function gainFromPercent({ percent }: { percent: number }): number {
  return Math.max(0, Math.min(1, percent / 100));
}

/**
 * One-shot or looping SFX clip. Place each hit on the SFX track and drag to time it.
 * Use `loop: true` for beds like keyboard typing that must cover a long visual beat.
 */
export default function SplashSfx({
  src = "assets/audio/sfx/card-flip.wav",
  volumePercent = 70,
  loop = false,
}: {
  src?: string;
  volumePercent?: number;
  /** When true, the source loops for the clip duration (typing beds). */
  loop?: boolean;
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
        loop={loop}
      />
    </AbsoluteFill>
  );
}
