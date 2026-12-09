import { useEffect, useRef, useState } from "react";
import { Check, Copy, Crosshair, Trash2 } from "lucide-react";
import { formatTimecode } from "./timecode";
import type { ReviewNote } from "./reviewNotes";

/**
 * Review notes: jot what to change while watching, then hand the list to an
 * agent. Each note remembers the selected clip and the playhead.
 */
export function NotesPanel({
  notes,
  fps,
  clipTitle,
  selectedTitle,
  frameLabel,
  onAdd,
  onStatus,
  onRemove,
  onGoTo,
  onCopy,
  onClose,
}: {
  notes: ReviewNote[];
  fps: number;
  /** Title of a clip, or undefined when it no longer exists. */
  clipTitle: (id: string) => string | undefined;
  selectedTitle: string | null;
  frameLabel: string;
  onAdd: (text: string) => void;
  onStatus: (args: { id: string; status: ReviewNote["status"] }) => void;
  onRemove: (id: string) => void;
  onGoTo: (note: ReviewNote) => void;
  onCopy: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (rootRef.current?.contains(target)) return;
      if (target?.closest("[data-notes-trigger]")) return;
      onClose();
    };
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [onClose]);

  const open = notes.filter((note) => note.status === "open");
  const done = notes.filter((note) => note.status === "done");

  const submit = () => {
    if (!text.trim()) return;
    onAdd(text);
    setText("");
  };

  const row = (note: ReviewNote) => {
    const title = note.clipId ? clipTitle(note.clipId) : undefined;
    return (
      <li key={note.id} className={note.status === "done" ? "is-done" : ""}>
        <button
          type="button"
          className="sb-icon-btn"
          aria-label={note.status === "done" ? "Mark as open" : "Mark as done"}
          onClick={() =>
            onStatus({ id: note.id, status: note.status === "done" ? "open" : "done" })
          }
        >
          <Check size={14} aria-hidden />
        </button>
        <div>
          <p>{note.text}</p>
          <small>
            {note.clipId
              ? title ?? "Clip no longer exists"
              : "Whole video"}
            {note.frame != null
              ? ` · ${formatTimecode({ frame: note.frame, fps })}`
              : ""}
          </small>
        </div>
        {title || note.frame != null ? (
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Go to this note"
            onClick={() => onGoTo(note)}
          >
            <Crosshair size={14} aria-hidden />
          </button>
        ) : null}
        <button
          type="button"
          className="sb-icon-btn"
          aria-label="Delete note"
          onClick={() => onRemove(note.id)}
        >
          <Trash2 size={14} aria-hidden />
        </button>
      </li>
    );
  };

  return (
    <div
      ref={rootRef}
      className="sb-notes-panel"
      role="dialog"
      aria-label="Review notes"
    >
      <header>
        <strong>Review notes</strong>
        <button
          type="button"
          className="sb-save-btn"
          disabled={open.length === 0}
          onClick={onCopy}
        >
          <Copy size={12} aria-hidden /> Copy open notes
        </button>
      </header>
      <label className="sb-notes-add">
        <span>
          New note on {selectedTitle ? `“${selectedTitle}”` : "the video"} at{" "}
          {frameLabel}
        </span>
        <textarea
          className="sb-textarea"
          rows={2}
          value={text}
          placeholder="What should change?"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <button
          type="button"
          className="sb-save-btn"
          disabled={!text.trim()}
          onClick={submit}
        >
          Add note
        </button>
      </label>
      {notes.length === 0 ? (
        <p className="sb-notes-empty">
          Notes are saved beside video.json, so an agent can work through them.
        </p>
      ) : (
        <ul className="sb-notes-list">
          {open.map(row)}
          {done.map(row)}
        </ul>
      )}
    </div>
  );
}
