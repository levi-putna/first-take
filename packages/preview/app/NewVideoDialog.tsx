import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";

/**
 * Name a new video. The server scaffolds a starter project and opens it.
 */
export function NewVideoDialog({
  folder,
  onClose,
}: {
  /** Where the video's folder goes, relative to the workspace ("" = its root). */
  folder: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
    // Focus after opening; autoFocus runs while the dialog is still hidden.
    titleRef.current?.focus();
  }, []);

  /** Create the video, then reload onto it. */
  async function create() {
    if (!title.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/__storyboard/create-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        errors?: string[];
      };
      if (!response.ok || !payload.ok) {
        throw new Error(
          payload.errors?.join("; ") || "Could not create the video",
        );
      }
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="sb-dialog is-compact"
      aria-labelledby="sb-new-video-title"
      onClose={onClose}
      // Keys typed here must not reach the editor's shortcuts.
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === ref.current) onClose();
      }}
    >
      <form
        className="sb-dialog-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <header className="sb-dialog-header">
          <div>
            <h2 id="sb-new-video-title">New video</h2>
            <p>A starter video in landscape and mobile.</p>
          </div>
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={16} aria-hidden />
          </button>
        </header>

        <div className="sb-new-video">
          <label htmlFor="sb-new-video-name">Title</label>
          <input
            id="sb-new-video-name"
            className="sb-input"
            ref={titleRef}
            autoComplete="off"
            maxLength={120}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setError(null);
            }}
          />
          <p>
            Saved in a new folder{" "}
            {folder ? `inside ${folder}/` : "in your workspace"}.
          </p>
        </div>

        <footer className="sb-dialog-footer">
          {error ? (
            <p className="sb-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="button" className="sb-dialog-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="sb-save-btn"
            disabled={!title.trim() || busy}
          >
            <Check size={14} aria-hidden />
            Create video
          </button>
        </footer>
      </form>
    </dialog>
  );
}
