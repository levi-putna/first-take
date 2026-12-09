/** Transport bar height in pixels. */
export const DOCK_TRANSPORT_HEIGHT = 44;

/** Time ruler height in pixels. */
export const DOCK_RULER_HEIGHT = 28;

/** One timeline lane row height in pixels. */
export const DOCK_LANE_HEIGHT = 32;

/** Visual height of the dock resize separator (1px border). */
export const DOCK_RESIZE_HANDLE_HEIGHT = 1;

/** Focus (overview) bar under the lanes. */
export const DOCK_FOCUS_BAR_HEIGHT = 41;

/** Largest share of the window the timeline takes on its own. */
const DOCK_AUTO_MAX_SHARE = 0.55;

/** Default sidebar width in pixels. */
export const SIDEBAR_DEFAULT_WIDTH = 280;

/** Minimum sidebar width so labels and props stay readable. */
export const SIDEBAR_MIN_WIDTH = 200;

/** Absolute cap on sidebar width. */
export const SIDEBAR_MAX_WIDTH = 480;

/** Minimum stage width so the preview never collapses. */
export const MIN_STAGE_WIDTH = 320;

export const SIDEBAR_WIDTH_STORAGE_KEY = "storyboard-preview-sidebar-width";

/** Default track-name column width in pixels. */
export const LABEL_COLUMN_DEFAULT_WIDTH = 96;

/** Extra column width reserved for the track reorder grip. */
export const LABEL_COLUMN_REORDER_EXTRA = 16;

/** Minimum track-name column so truncated titles stay readable. */
export const LABEL_COLUMN_MIN_WIDTH = 72;

/** Absolute cap so the clip track stays the main surface. */
export const LABEL_COLUMN_MAX_WIDTH = 240;

/** Keyboard step when resizing the track-name column. */
export const LABEL_COLUMN_KEYBOARD_STEP = 8;

/** Minimum remaining width for the clip scrollport. */
export const MIN_TIMELINE_TRACK_WIDTH = 200;

export const LABEL_COLUMN_WIDTH_STORAGE_KEY =
  "storyboard-preview-label-column-width";

export const SNAP_ENABLED_STORAGE_KEY = "storyboard-preview-timeline-snap";

export const RIPPLE_ENABLED_STORAGE_KEY =
  "storyboard-preview-timeline-ripple";

export const THUMBNAILS_ENABLED_STORAGE_KEY =
  "storyboard-preview-timeline-thumbnails";

/** Extra height of a picture track when clips carry a still. */
export const THUMBNAIL_LANE_EXTRA = 12;

export const AUTO_SAVE_ENABLED_STORAGE_KEY =
  "storyboard-preview-auto-save";

/** Top chrome height (header). */
export const SHELL_HEADER_HEIGHT = 56;

/** Minimum stage height so the preview never collapses. */
export const MIN_STAGE_HEIGHT = 200;

/** Absolute cap on dock height. */
export const DOCK_MAX_HEIGHT = 520;

/** Minimum dock height: transport + ruler + one lane + focus bar. */
export const DOCK_MIN_HEIGHT =
  DOCK_TRANSPORT_HEIGHT +
  DOCK_RULER_HEIGHT +
  DOCK_LANE_HEIGHT +
  DOCK_FOCUS_BAR_HEIGHT;

export const DOCK_HEIGHT_STORAGE_KEY = "storyboard-preview-dock-height";

/**
 * Clamp dock height against sensible min/max for the current shell size.
 */
export function clampDockHeight({
  height,
  shellHeight,
}: {
  height: number;
  shellHeight: number;
}): number {
  const maxByViewport =
    shellHeight -
    SHELL_HEADER_HEIGHT -
    MIN_STAGE_HEIGHT -
    DOCK_RESIZE_HANDLE_HEIGHT;
  const max = Math.min(DOCK_MAX_HEIGHT, maxByViewport);
  const safeMax = Math.max(DOCK_MIN_HEIGHT, max);
  return Math.min(Math.max(height, DOCK_MIN_HEIGHT), safeMax);
}

/**
 * Height that shows every track without the preview giving up too much room.
 */
export function fitDockHeight({
  laneCount,
  shellHeight,
  extraHeight = 0,
}: {
  laneCount: number;
  shellHeight: number;
  /** Height beyond the standard rows, for taller tracks. */
  extraHeight?: number;
}): number {
  const wanted =
    DOCK_MIN_HEIGHT +
    DOCK_LANE_HEIGHT * Math.max(0, laneCount - 1) +
    extraHeight;
  return clampDockHeight({
    height: Math.min(wanted, Math.round(shellHeight * DOCK_AUTO_MAX_SHARE)),
    shellHeight,
  });
}

/**
 * Read a persisted dock height from localStorage, if valid.
 */
export function readStoredDockHeight({
  shellHeight,
}: {
  shellHeight: number;
}): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(DOCK_HEIGHT_STORAGE_KEY);
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return null;
  return clampDockHeight({ height: parsed, shellHeight });
}

/**
 * Clamp sidebar width against sensible min/max for the current shell size.
 */
export function clampSidebarWidth({
  width,
  shellWidth,
}: {
  width: number;
  shellWidth: number;
}): number {
  const maxByViewport = shellWidth - MIN_STAGE_WIDTH;
  const max = Math.min(SIDEBAR_MAX_WIDTH, maxByViewport);
  const safeMax = Math.max(SIDEBAR_MIN_WIDTH, max);
  return Math.min(Math.max(width, SIDEBAR_MIN_WIDTH), safeMax);
}

/**
 * Read a persisted sidebar width from localStorage, if valid.
 */
export function readStoredSidebarWidth({
  shellWidth,
}: {
  shellWidth: number;
}): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return null;
  return clampSidebarWidth({ width: parsed, shellWidth });
}

/**
 * Minimum track-name column width, including the reorder grip when shown.
 */
export function labelColumnMinWidth({
  canReorderTracks,
}: {
  canReorderTracks: boolean;
}): number {
  return (
    LABEL_COLUMN_MIN_WIDTH + (canReorderTracks ? LABEL_COLUMN_REORDER_EXTRA : 0)
  );
}

/**
 * Default track-name column width, including the reorder grip when shown.
 */
export function labelColumnDefaultWidth({
  canReorderTracks,
}: {
  canReorderTracks: boolean;
}): number {
  return (
    LABEL_COLUMN_DEFAULT_WIDTH +
    (canReorderTracks ? LABEL_COLUMN_REORDER_EXTRA : 0)
  );
}

/**
 * Clamp the track-name column against logical min/max and remaining clip space.
 */
export function clampLabelColumnWidth({
  width,
  panelWidth,
  canReorderTracks,
}: {
  width: number;
  panelWidth: number;
  canReorderTracks: boolean;
}): number {
  const min = labelColumnMinWidth({ canReorderTracks });
  const maxByPanel =
    panelWidth > 0
      ? panelWidth - MIN_TIMELINE_TRACK_WIDTH
      : LABEL_COLUMN_MAX_WIDTH;
  const max = Math.min(LABEL_COLUMN_MAX_WIDTH, maxByPanel);
  const safeMax = Math.max(min, max);
  return Math.min(Math.max(width, min), safeMax);
}

/**
 * Read a persisted track-name column width from localStorage, if valid.
 */
export function readStoredLabelColumnWidth(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(LABEL_COLUMN_WIDTH_STORAGE_KEY);
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

/**
 * Persist the track-name column width so it survives reloads.
 */
export function persistLabelColumnWidth({ width }: { width: number }): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LABEL_COLUMN_WIDTH_STORAGE_KEY, String(width));
}

/**
 * Read whether timeline snapping is on. Defaults to on.
 */
export function readStoredSnapEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(SNAP_ENABLED_STORAGE_KEY);
  if (raw === "0") return false;
  if (raw === "1") return true;
  return true;
}

/**
 * Persist timeline snapping so it survives reloads.
 */
export function persistSnapEnabled({ enabled }: { enabled: boolean }): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SNAP_ENABLED_STORAGE_KEY, enabled ? "1" : "0");
}

/**
 * Read whether ripple editing is on. Defaults to off.
 */
export function readStoredRippleEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(RIPPLE_ENABLED_STORAGE_KEY) === "1";
}

/**
 * Persist ripple editing so it survives reloads.
 */
export function persistRippleEnabled({ enabled }: { enabled: boolean }): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RIPPLE_ENABLED_STORAGE_KEY, enabled ? "1" : "0");
}

/**
 * Read whether clips show a still. Defaults to on.
 */
export function readStoredThumbnailsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(THUMBNAILS_ENABLED_STORAGE_KEY) !== "0";
}

/**
 * Persist the thumbnail choice so it survives reloads.
 */
export function persistThumbnailsEnabled({
  enabled,
}: {
  enabled: boolean;
}): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    THUMBNAILS_ENABLED_STORAGE_KEY,
    enabled ? "1" : "0",
  );
}

/**
 * Read whether studio auto-save is on. Defaults to on.
 */
export function readStoredAutoSaveEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(AUTO_SAVE_ENABLED_STORAGE_KEY);
  if (raw === "0") return false;
  if (raw === "1") return true;
  return true;
}

/**
 * Persist studio auto-save so it survives reloads.
 */
export function persistAutoSaveEnabled({
  enabled,
}: {
  enabled: boolean;
}): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    AUTO_SAVE_ENABLED_STORAGE_KEY,
    enabled ? "1" : "0",
  );
}
