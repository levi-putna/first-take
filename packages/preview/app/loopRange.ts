/** A part of the timeline to repeat. A missing edge means start or end. */
export type LoopRange = { in?: number; out?: number } | null;

/**
 * Set one edge. An edge that would cross the other replaces the range.
 */
export function markRange({
  range,
  edge,
  frame,
}: {
  range: LoopRange;
  edge: "in" | "out";
  frame: number;
}): LoopRange {
  const next = { ...range, [edge]: frame };
  const crossed =
    next.in != null && next.out != null && next.in > next.out;
  return crossed ? { [edge]: frame } : next;
}

/**
 * First and last frame that playback covers (both inclusive).
 */
export function playBounds({
  range,
  duration,
  loop,
}: {
  range: LoopRange;
  duration: number;
  loop: boolean;
}): { start: number; end: number } {
  const last = Math.max(0, duration - 1);
  if (!loop || !range) return { start: 0, end: last };
  const start = Math.min(last, range.in ?? 0);
  return { start, end: Math.max(start, Math.min(last, range.out ?? last)) };
}

/**
 * Where the playhead goes after `steps` frames; negative steps play backwards.
 */
export function advanceFrame({
  frame,
  steps,
  start,
  end,
  loop,
}: {
  frame: number;
  steps: number;
  start: number;
  end: number;
  loop: boolean;
}): { frame: number; stop: boolean } {
  const next = frame + steps;
  if (next >= start && next <= end) return { frame: next, stop: false };
  if (!loop) return { frame: next < start ? start : end, stop: true };
  const length = end - start + 1;
  return {
    frame: start + ((((next - start) % length) + length) % length),
    stop: false,
  };
}

/**
 * The nearest clip edge before or after a frame.
 */
export function nextCut({
  clips,
  frame,
  direction,
  last,
}: {
  clips: { startFrame: number; durationInFrames: number }[];
  frame: number;
  direction: -1 | 1;
  last: number;
}): number {
  const edges = clips
    .flatMap((clip) => [
      clip.startFrame,
      clip.startFrame + clip.durationInFrames,
    ])
    .concat(0, last)
    .map((edge) => Math.min(last, edge))
    .filter((edge) => (direction > 0 ? edge > frame : edge < frame));
  if (edges.length === 0) return frame;
  return direction > 0 ? Math.min(...edges) : Math.max(...edges);
}
