import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import type { Format } from "@levi-putna/storyboard-schema";
import {
  ASPECT_RATIO_PRESETS,
  availableFormatPresets,
  customFormat,
} from "./formatPresets";

const CUSTOM = "custom";

/**
 * Pick another output shape for the video: a grid of common ratios, with
 * guidance for the selected one alongside.
 */
export function AspectRatioDialog({
  formats,
  onAdd,
  onClose,
}: {
  formats: Format[];
  onAdd: (format: Format) => Promise<void>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const available = availableFormatPresets({ formats });
  const [choice, setChoice] = useState(available[0]?.id ?? CUSTOM);
  const [width, setWidth] = useState("1920");
  const [height, setHeight] = useState("1920");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const preset = ASPECT_RATIO_PRESETS.find((entry) => entry.id === choice);
  const custom = customFormat({ width: Number(width), height: Number(height) });
  const selected = preset
    ? available.find((entry) => entry.id === preset.id)
    : custom.format;
  const name = preset?.name ?? "Custom";

  /** Write the chosen ratio to video.json. */
  async function add() {
    if (!selected || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onAdd(selected);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="sb-dialog"
      aria-labelledby="sb-ratio-title"
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === ref.current) onClose();
      }}
    >
      <form
        className="sb-dialog-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <header className="sb-dialog-header">
          <div>
            <h2 id="sb-ratio-title">Add aspect ratio</h2>
            <p>The same video in another shape, with the same timeline.</p>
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

        <div className="sb-dialog-body">
          {/* Choices, drawn to shape */}
          <div className="sb-ratio-grid" role="radiogroup" aria-label="Shape">
            {ASPECT_RATIO_PRESETS.map((entry) => {
              const added = !available.some((item) => item.id === entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="radio"
                  aria-checked={choice === entry.id}
                  className="sb-ratio-card"
                  disabled={added}
                  onClick={() => setChoice(entry.id)}
                >
                  <ShapeBox width={entry.width} height={entry.height} />
                  <strong>
                    {entry.name} · {entry.aspectRatio}
                  </strong>
                  <small>{added ? "Already added" : entry.usedFor}</small>
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={choice === CUSTOM}
              className="sb-ratio-card"
              onClick={() => setChoice(CUSTOM)}
            >
              <span className="sb-ratio-shape is-custom" aria-hidden />
              <strong>Custom size</strong>
              <small>Any width and height</small>
            </button>
          </div>

          {/* About the selected shape */}
          <aside className="sb-ratio-detail" aria-live="polite">
            <h3>
              {name}
              {selected ? ` · ${selected.aspectRatio}` : ""}
            </h3>
            {preset ? (
              <>
                <p className="sb-mono">
                  {preset.width}×{preset.height} pixels
                </p>
                <p>{preset.about}</p>
                <h4>Designing for it</h4>
                <p>{preset.tip}</p>
              </>
            ) : (
              <>
                <div className="sb-ratio-size">
                  <label>
                    Width
                    <input
                      className="sb-input"
                      type="number"
                      value={width}
                      onChange={(event) => setWidth(event.target.value)}
                    />
                  </label>
                  <label>
                    Height
                    <input
                      className="sb-input"
                      type="number"
                      value={height}
                      onChange={(event) => setHeight(event.target.value)}
                    />
                  </label>
                </div>
                {custom.format ? (
                  <ShapeBox
                    width={custom.format.width}
                    height={custom.format.height}
                  />
                ) : (
                  <p className="sb-error">{custom.error}</p>
                )}
                <p>
                  Sizes are in pixels and must be even numbers, which MP4 export
                  requires.
                </p>
              </>
            )}
            {selected ? (
              <>
                <h4>After adding</h4>
                <p>
                  Check each scene in the new shape. Components receive the new
                  width and height; ask your agent to adjust any layout that does
                  not fit.
                </p>
                <RenderCommand formatId={selected.id} />
              </>
            ) : null}
          </aside>
        </div>

        <footer className="sb-dialog-footer">
          {error ? <p className="sb-error">{error}</p> : null}
          <button type="button" className="sb-dialog-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="sb-save-btn"
            disabled={!selected || busy}
          >
            <Check size={14} aria-hidden />
            {selected ? `Add ${name} ${selected.aspectRatio}` : "Add"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

/**
 * A rectangle in the proportions of a size.
 */
function ShapeBox({ width, height }: { width: number; height: number }) {
  const scale = 40 / Math.max(width, height);
  return (
    <span
      className="sb-ratio-shape"
      style={{ width: width * scale, height: height * scale }}
      aria-hidden
    />
  );
}

/**
 * Command that exports just this shape, with a copy button.
 */
function RenderCommand({ formatId }: { formatId: string }) {
  const command = `first-take render video.json --format ${formatId}`;
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [command]);

  return (
    <div className="sb-ratio-command">
      <code>{command}</code>
      <button
        type="button"
        className="sb-icon-btn"
        aria-label="Copy render command"
        title={copied ? "Copied" : "Copy"}
        onClick={() => {
          void navigator.clipboard
            ?.writeText(command)
            .then(() => setCopied(true))
            .catch(() => {
              // The command stays selectable if the clipboard is blocked.
            });
        }}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  );
}
