import { Copy, Repeat, Trash2 } from "lucide-react";

/**
 * Shown in place of the details panel while several clips are selected.
 */
export function MultiSelectionPanel({
  count,
  onLoop,
  onDuplicate,
  onDelete,
  onRippleDelete,
  saveError,
}: {
  saveError: string | null;
  count: number;
  onLoop: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRippleDelete: () => void;
}) {
  return (
    <aside className="sb-multi" aria-label="Selection">
      <h2>{count} clips selected</h2>
      {saveError ? <p className="sb-error">{saveError}</p> : null}
      <p>
        Drag any of them to move them together. Each stays on its own track.
      </p>
      <button type="button" onClick={onLoop}>
        <Repeat size={14} aria-hidden />
        Loop these
      </button>
      <button type="button" onClick={onDuplicate}>
        <Copy size={14} aria-hidden />
        Duplicate
      </button>
      <button type="button" onClick={onDelete}>
        <Trash2 size={14} aria-hidden />
        Delete, leave gaps
      </button>
      <button type="button" onClick={onRippleDelete}>
        <Trash2 size={14} aria-hidden />
        Delete and close gaps
      </button>
    </aside>
  );
}
