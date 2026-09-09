/**
 * Nest-path identity for studio UI state (zoom memory, breadcrumbs, etc.).
 *
 * Keys are stable strings:
 * - root video → {@link ROOT_FOCUS_PATH_KEY} (`"root"`)
 * - stepped into scenes → slash-joined encoded clip ids (`"welcome"`, `"outer%2Finner"`)
 * - isolate mode → append `::isolate:<clipId>` via {@link timelineZoomMemoryKey}
 */

/** Focus path key when the timeline shows the root video (empty focus stack). */
export const ROOT_FOCUS_PATH_KEY = "root";

/**
 * Session memory of timeline zoom (pixels per frame), keyed by
 * {@link timelineZoomMemoryKey}.
 */
export type TimelineZoomByFocusPath = Record<string, number>;

/**
 * Stable key for the current nest depth from the focus stack.
 */
export function focusPathKey({
  focusStack,
}: {
  focusStack: string[];
}): string {
  if (focusStack.length === 0) return ROOT_FOCUS_PATH_KEY;
  return focusStack.map((clipId) => encodeURIComponent(clipId)).join("/");
}

/**
 * Zoom-memory slot for the current nest path and optional isolate leaf.
 */
export function timelineZoomMemoryKey({
  focusStack,
  isolatedSceneId = null,
}: {
  focusStack: string[];
  isolatedSceneId?: string | null;
}): string {
  const path = focusPathKey({ focusStack });
  if (!isolatedSceneId) return path;
  return `${path}::isolate:${encodeURIComponent(isolatedSceneId)}`;
}

/**
 * Store pixels-per-frame under a zoom memory key.
 */
export function rememberPixelsPerFrame({
  memory,
  memoryKey,
  pixelsPerFrame,
}: {
  memory: TimelineZoomByFocusPath;
  memoryKey: string;
  pixelsPerFrame: number;
}): TimelineZoomByFocusPath {
  return {
    ...memory,
    [memoryKey]: pixelsPerFrame,
  };
}

/**
 * Recall a remembered pixels-per-frame value, if any.
 */
export function recallPixelsPerFrame({
  memory,
  memoryKey,
}: {
  memory: TimelineZoomByFocusPath;
  memoryKey: string;
}): number | undefined {
  const value = memory[memoryKey];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
