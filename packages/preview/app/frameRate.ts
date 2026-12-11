/** Share of the expected rate below which playback counts as dropping frames. */
const TOLERANCE = 0.9;

/**
 * Updates per second the preview should draw. Slow playback needs fewer; fast
 * playback skips frames by design, so it never needs more than the video's fps.
 */
export function expectedFps({ fps, rate }: { fps: number; rate: number }) {
  return fps * Math.min(1, Math.abs(rate));
}

export function isBelowExpected({
  measured,
  expected,
}: {
  measured: number;
  expected: number;
}) {
  return measured < expected * TOLERANCE;
}
