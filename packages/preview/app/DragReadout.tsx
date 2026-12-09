import { createPortal } from "react-dom";

export type DragFeedback = {
  /** Pointer X and the top of the affected track, in viewport pixels. */
  x: number;
  y: number;
  title: string;
  detail: string;
  reason: string | null;
  /** Frame to draw the snap guide at. */
  guide: number | null;
  /** Where the clip will really land, when that differs from the pointer. */
  ghost: { trackId: string; start: number; duration: number } | null;
};

const WIDTH = 240;

/**
 * Times for the clip being dragged, shown just above its track.
 */
export function DragReadout({ feedback }: { feedback: DragFeedback }) {
  const left = Math.min(
    Math.max(8, feedback.x - WIDTH / 2),
    window.innerWidth - WIDTH - 8,
  );
  return createPortal(
    <div
      className="sb-drag-readout"
      role="status"
      style={{
        left,
        bottom: window.innerHeight - feedback.y + 8,
        width: WIDTH,
      }}
    >
      <strong className="sb-mono">{feedback.title}</strong>
      <span className="sb-mono">{feedback.detail}</span>
      {feedback.reason ? <em>{feedback.reason}</em> : null}
    </div>,
    document.body,
  );
}
