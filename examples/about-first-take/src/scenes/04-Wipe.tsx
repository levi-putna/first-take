import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useSequenceDuration,
  useVideoConfig,
} from "first-take";

/**
 * Convert a millisecond hold into whole frames, leaving room to close and open.
 */
function pauseFramesFromMs({
  pauseMs,
  fps,
  durationInFrames,
}: {
  pauseMs: number;
  fps: number;
  durationInFrames: number;
}): number {
  const requested = Math.max(0, Math.round((pauseMs / 1000) * fps));
  const maxPause = Math.max(0, durationInFrames - 2);
  return Math.min(requested, maxPause);
}

/**
 * Circular hole radius for a close → hold → open iris.
 */
function holeRadiusAtFrame({
  frame,
  coverRadius,
  durationInFrames,
  pauseFrames,
}: {
  frame: number;
  coverRadius: number;
  durationInFrames: number;
  pauseFrames: number;
}): number {
  const lastFrame = durationInFrames - 1;
  const motionFrames = durationInFrames - pauseFrames;
  const closeFrames = Math.floor(motionFrames / 2);
  const closeEnd = closeFrames - 1;
  const openStart = closeFrames + pauseFrames;

  if (frame <= closeEnd) {
    return interpolate(frame, [0, closeEnd], [coverRadius, 0], {
      extrapolateRight: "clamp",
    });
  }

  if (frame < openStart) {
    return 0;
  }

  return interpolate(frame, [openStart, lastFrame], [0, coverRadius], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

/**
 * Iris wipe overlay for the launch beat. Same pattern as circle-wipe.
 * Start and end are fully open so the track can overlap cleanly.
 */
export default function RepoWipe({
  pauseMs = 200,
}: {
  pauseMs?: number;
}) {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const durationInFrames = useSequenceDuration() ?? 90;
  const cx = width * 0.68;
  const cy = height * 0.48;
  const coverRadius = Math.hypot(width, height) * 0.75;
  const pauseFrames = pauseFramesFromMs({
    pauseMs,
    fps,
    durationInFrames,
  });
  const holeRadius = holeRadiusAtFrame({
    frame,
    coverRadius,
    durationInFrames,
    pauseFrames,
  });

  const maskId = `repo-circle-wipe-mask-${Math.round(frame)}`;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ display: "block" }}
        aria-hidden
      >
        <defs>
          <mask id={maskId}>
            <rect width={width} height={height} fill="white" />
            <circle cx={cx} cy={cy} r={holeRadius} fill="black" />
          </mask>
        </defs>
        <rect
          width={width}
          height={height}
          fill="#1A0612"
          mask={`url(#${maskId})`}
        />
      </svg>
    </AbsoluteFill>
  );
}
