import { Frame, Maximize } from "lucide-react";
import type { ReactNode } from "react";

/** "fit" scales to the space available; numbers are a fixed percentage. */
export type PreviewZoom = "fit" | 25 | 50 | 100 | 200;

const ZOOMS: PreviewZoom[] = ["fit", 25, 50, 100, 200];

/**
 * Review controls under the preview: zoom, safe-area guides, full screen.
 */
export function PreviewToolbar({
  zoom,
  scale,
  onZoomChange,
  guides,
  onGuidesChange,
  onFullscreen,
  children,
}: {
  zoom: PreviewZoom;
  /** Scale actually in use, shown while fitting. */
  scale: number;
  onZoomChange: (next: PreviewZoom) => void;
  guides: boolean;
  onGuidesChange: (next: boolean) => void;
  onFullscreen: () => void;
  /** Status shown at the left of the bar. */
  children?: ReactNode;
}) {
  return (
    <div className="sb-preview-toolbar">
      {children}
      <select
        className="sb-preview-zoom"
        aria-label="Preview zoom"
        value={String(zoom)}
        onChange={(event) => {
          const value = event.target.value;
          onZoomChange(
            value === "fit" ? "fit" : (Number(value) as PreviewZoom),
          );
          // Hand the keyboard back so Space plays again.
          event.target.blur();
        }}
      >
        {ZOOMS.map((value) => (
          <option key={value} value={String(value)}>
            {value === "fit"
              ? `Fit (${Math.round(scale * 100)}%)`
              : `${value}%`}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="sb-icon-btn"
        aria-label="Safe area guides"
        aria-pressed={guides}
        title="Safe area guides (90% action, 80% title)"
        onClick={() => onGuidesChange(!guides)}
      >
        <Frame size={16} aria-hidden />
      </button>
      <button
        type="button"
        className="sb-icon-btn"
        aria-label="Full screen preview"
        title="Full screen (Esc to leave)"
        onClick={onFullscreen}
      >
        <Maximize size={16} aria-hidden />
      </button>
    </div>
  );
}

/**
 * Action-safe and title-safe outlines drawn over the composition.
 */
export function SafeAreaGuides({ scale }: { scale: number }) {
  const border = `${1 / Math.max(0.01, scale)}px dashed rgb(255 255 255 / 70%)`;
  return (
    <div className="sb-safe-areas" aria-hidden>
      <div style={{ inset: "5%", border }} />
      <div style={{ inset: "10%", border }} />
    </div>
  );
}
