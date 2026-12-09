import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Monitor, Plus, Ratio, Smartphone, Square, Trash2 } from "lucide-react";
import type { Format } from "@levi-putna/storyboard-schema";
import { AspectRatioDialog } from "./AspectRatioDialog";
import { describeFormat } from "./formatPresets";

/**
 * Top-right aspect ratio control: switch the preview shape, or add and remove
 * the ratios stored in video.json.
 */
export function FormatSwitcher({
  formats,
  formatId,
  onFormatChange,
  onFormatAdd,
  onFormatRemove,
}: {
  formats: Format[];
  formatId: string;
  onFormatChange: (id: string) => void;
  onFormatAdd: (format: Format) => Promise<void>;
  onFormatRemove: ({ id }: { id: string }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = formats.find((format) => format.id === formatId) ?? formats[0];
  const canDelete = formats.length > 1;

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setError(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setError(null);
      }
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  /** Add a ratio and switch the preview to it. */
  const add = async (format: Format) => {
    await onFormatAdd(format);
    onFormatChange(format.id);
  };

  /**
   * Drop a format from video.json. If the active preview is removed, jump to the first remaining format.
   */
  const remove = async ({ id }: { id: string }) => {
    if (!canDelete || removingId) return;
    setError(null);
    setRemovingId(id);
    try {
      await onFormatRemove({ id });
      if (active.id === id) {
        const remaining = formats.filter((format) => format.id !== id);
        const nextFormat = remaining[0];
        if (nextFormat) onFormatChange(nextFormat.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="sb-format" ref={rootRef}>
      {/* Trigger: name, ratio and pixel size of the current shape */}
      <button
        ref={triggerRef}
        type="button"
        className="sb-format-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Aspect ratio"
        onClick={() => setOpen((value) => !value)}
      >
        <FormatGlyph aspectRatio={active.aspectRatio} />
        {describeFormat({ format: active }).label}
        <span className="sb-mono" style={{ fontSize: 11 }}>
          {active.width}×{active.height}
        </span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden />
      </button>
      {open ? (
        <div className="sb-menu" role="menu">
          {/* Ratios in this video. Delete shows on hover, never for the last one */}
          <h3>Aspect ratios</h3>
          {formats.map((format) => (
            <div key={format.id} className="sb-format-option">
              <button
                type="button"
                className="sb-menu-item"
                role="menuitemradio"
                aria-checked={format.id === active.id}
                onClick={() => {
                  onFormatChange(format.id);
                  setOpen(false);
                }}
              >
                <FormatGlyph aspectRatio={format.aspectRatio} />
                <FormatText format={format} />
                {format.id === active.id ? (
                  <Check className="sb-format-check" size={16} aria-hidden />
                ) : null}
              </button>
              {canDelete ? (
                <button
                  type="button"
                  className="sb-format-delete"
                  aria-label={`Delete ${describeFormat({ format }).label}`}
                  title="Delete aspect ratio"
                  disabled={removingId != null}
                  onClick={() => {
                    void remove({ id: format.id });
                  }}
                >
                  <Trash2 size={14} aria-hidden />
                </button>
              ) : null}
            </div>
          ))}
          <div className="sb-menu-sep" />
          <button
            type="button"
            className="sb-menu-item"
            aria-haspopup="dialog"
            onClick={() => {
              setOpen(false);
              setAdding(true);
            }}
          >
            <Plus size={16} aria-hidden />
            <span>Add aspect ratio…</span>
          </button>
          {error ? <p className="sb-error">{error}</p> : null}
        </div>
      ) : null}
      {adding ? (
        <AspectRatioDialog
          formats={formats}
          onAdd={add}
          onClose={() => {
            setAdding(false);
            triggerRef.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Name and ratio, then where it is used and the pixel size.
 */
function FormatText({ format }: { format: Format }) {
  const { label, usedFor } = describeFormat({ format });
  return (
    <span style={{ flex: 1 }}>
      {label}
      <small>
        {format.width}×{format.height}
      </small>
      {usedFor ? <small>{usedFor}</small> : null}
    </span>
  );
}

/**
 * Compact glyph for landscape / portrait / square formats.
 */
function FormatGlyph({ aspectRatio }: { aspectRatio: string }) {
  if (aspectRatio === "9:16" || aspectRatio.startsWith("9:")) {
    return <Smartphone size={16} aria-hidden />;
  }
  if (aspectRatio === "1:1") return <Square size={16} aria-hidden />;
  if (aspectRatio.includes(":")) {
    const [w, h] = aspectRatio.split(":").map(Number);
    if (h > w) return <Ratio size={16} aria-hidden />;
  }
  return <Monitor size={16} aria-hidden />;
}
