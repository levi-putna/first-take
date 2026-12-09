import { nearestValidStart, snapFrame } from "./timelineEdit";
import { formatTimecode } from "./timecode";

/** How close, on screen, an edge has to be before it snaps. */
export const SNAP_PIXELS = 8;

export type NamedClip = {
  sceneId: string;
  title: string;
  from: number;
  durationInFrames: number;
};

/**
 * Snap distance in frames for the current zoom.
 */
export function snapThreshold({ pixelsPerFrame }: { pixelsPerFrame: number }) {
  return Math.max(1, Math.round(SNAP_PIXELS / Math.max(0.0001, pixelsPerFrame)));
}

/**
 * Snap whichever end of a moving clip is nearest a target. `line` is the frame
 * to draw the guide at, or null when nothing snapped.
 */
export function snapEdges({
  start,
  duration,
  targets,
  threshold,
}: {
  start: number;
  duration: number;
  targets: number[];
  threshold: number;
}): { start: number; line: number | null } {
  let best: { start: number; line: number; distance: number } | null = null;
  for (const offset of [0, duration]) {
    const edge = start + offset;
    const snapped = snapFrame({ frame: edge, targets, threshold });
    const distance = Math.abs(snapped - edge);
    const onTarget = targets.includes(snapped);
    if (!onTarget || snapped - offset < 0) continue;
    if (!best || distance < best.distance) {
      best = { start: snapped - offset, line: snapped, distance };
    }
  }
  return best ? { start: best.start, line: best.line } : { start, line: null };
}

/**
 * Where a moved clip will really end up, and why if that is not where it is.
 */
export function moveOutcome({
  sceneId,
  start,
  duration,
  others,
  origin,
}: {
  /** Where the clip started, when it is still over its own track. */
  origin?: number;
  sceneId: string;
  start: number;
  duration: number;
  /** Clips already on the track being dropped on. */
  others: NamedClip[];
}): { landing: number; reason: string | null } {
  const landing = nearestValidStart({
    clips: others.map((clip) => ({ ...clip, scene: undefined as never })),
    sceneId,
    desiredFrom: start,
    durationInFrames: duration,
  });
  if (landing === start) return { landing, reason: null };
  const hit = others.find(
    (clip) =>
      clip.sceneId !== sceneId &&
      start < clip.from + clip.durationInFrames &&
      start + duration > clip.from,
  );
  const result =
    landing === origin
      ? "It will stay where it is."
      : "It will land at the outline.";
  return {
    landing,
    reason: hit ? `Overlaps “${hit.title}”. ${result}` : result,
  };
}

/**
 * The length a trim will really give, and why if it was held back.
 */
export function trimOutcome({
  start,
  requested,
  next,
  contentLength,
  ripple,
}: {
  start: number;
  requested: number;
  /** The following clip on the same track. */
  next?: NamedClip;
  /** For a scene, the length of what is inside it. */
  contentLength?: number;
  ripple: boolean;
}): { duration: number; reason: string | null } {
  let duration = Math.max(1, requested);
  let reason: string | null = null;
  if (next && !ripple && duration > next.from - start) {
    duration = next.from - start;
    reason = `Stops at “${next.title}”. Turn on ripple (R) to push it along.`;
  }
  if (contentLength != null && duration > contentLength) {
    duration = contentLength;
    reason = "A scene ends with its last clip. Lengthen a clip inside it first.";
  }
  return { duration, reason };
}

/**
 * A signed length such as "+00:01:15".
 */
export function signedTimecode({
  frames,
  fps,
}: {
  frames: number;
  fps: number;
}): string {
  const sign = frames < 0 ? "−" : "+";
  return `${sign}${formatTimecode({ frame: Math.abs(frames), fps })}`;
}
