import { useId, useLayoutEffect, useRef, useState } from "react";
import { FolderOpen } from "lucide-react";
import { AssetPickerDialog } from "./AssetPickerDialog";
import { fieldKind, type FieldKind } from "./mediaKind";
import { propLabel } from "./propLabel";

/**
 * Storybook-style controls inferred from a JSON-friendly props object.
 * Text and numbers commit on blur / Enter so typing does not restart every keystroke.
 */
export function PropFields({
  values,
  onChange,
}: {
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const entries = Object.entries(values);

  if (entries.length === 0) {
    return <p className="sb-hint">This component has no default props.</p>;
  }

  return (
    <div>
      {entries.map(([name, value]) => (
        <PropControl
          key={name}
          name={name}
          value={value}
          onChange={(nextValue) => onChange({ ...values, [name]: nextValue })}
        />
      ))}
    </div>
  );
}

/**
 * One typed control for a single prop.
 */
function PropControl({
  name,
  value,
  onChange,
}: {
  name: string;
  value: unknown;
  onChange: (next: unknown) => void;
}) {
  const id = useId();

  if (typeof value === "boolean") {
    return (
      <div className="sb-field-row">
        <label htmlFor={id} title={name}>
          {propLabel({ name })}
        </label>
        <button
          id={id}
          type="button"
          className="sb-toggle"
          aria-pressed={value}
          aria-label={name}
          onClick={() => onChange(!value)}
        >
          <span />
        </button>
      </div>
    );
  }

  if (typeof value === "number") {
    return (
      <div className="sb-field">
        <label htmlFor={id} title={name}>
          {propLabel({ name })}
        </label>
        <input
          key={value}
          id={id}
          className="sb-input"
          type="number"
          defaultValue={value}
          onBlur={(event) => {
            const next = Number(event.target.value);
            if (!Number.isNaN(next) && next !== value) onChange(next);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") (event.target as HTMLInputElement).blur();
          }}
        />
      </div>
    );
  }

  if (typeof value === "string") {
    const media = fieldKind({ name, value });
    if (media) {
      return (
        <AssetField
          id={id}
          name={name}
          kind={media}
          value={value}
          onChange={onChange}
        />
      );
    }
    const isColour = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(
      value,
    );
    return (
      <div className="sb-field">
        <label htmlFor={id} title={name}>
          {propLabel({ name })}
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          {isColour ? (
            <input
              aria-label={`${name} colour`}
              type="color"
              value={value.length === 4 ? expandShortHex(value) : value.slice(0, 7)}
              onChange={(event) => onChange(event.target.value)}
              style={{ width: 36, height: 32, padding: 0, border: 0, background: "transparent" }}
            />
          ) : null}
          <TextValue key={value} id={id} value={value} onChange={onChange} />
        </div>
      </div>
    );
  }

  return (
    <div className="sb-field">
      <label htmlFor={id} title={name}>
        {propLabel({ name })} (JSON)
      </label>
      <textarea
        key={JSON.stringify(value)}
        id={id}
        className="sb-textarea"
        defaultValue={JSON.stringify(value, null, 2)}
        onBlur={(event) => {
          try {
            const next = JSON.parse(event.target.value) as unknown;
            if (JSON.stringify(next) !== JSON.stringify(value)) onChange(next);
          } catch {
            // Keep the previous value if the JSON is still incomplete.
          }
        }}
      />
    </div>
  );
}

/**
 * A media path: type it, or browse for a file.
 */
function AssetField({
  id,
  name,
  kind,
  value,
  onChange,
}: {
  id: string;
  name: string;
  kind: FieldKind;
  value: string;
  onChange: (next: string) => void;
}) {
  const [browsing, setBrowsing] = useState(false);
  const label = propLabel({ name });

  return (
    <>
      <div className="sb-field">
        <label htmlFor={id} title={name}>
          {label}
        </label>
        <div className="sb-asset-field">
          <TextValue key={value} id={id} value={value} onChange={onChange} />
          <button
            type="button"
            className="sb-asset-browse"
            aria-label={`Browse files for ${label}`}
            title="Browse files"
            aria-haspopup="dialog"
            onClick={() => setBrowsing(true)}
          >
            <FolderOpen size={14} aria-hidden />
          </button>
        </div>
      </div>
      {browsing ? (
        <AssetPickerDialog
          label={label}
          kind={kind}
          value={value}
          onPick={onChange}
          onClose={() => setBrowsing(false)}
        />
      ) : null}
    </>
  );
}

/**
 * Text that wraps and grows to show all of itself. Enter commits;
 * Shift+Enter adds a line.
 */
function TextValue({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  /** Match the height to the content. */
  function fit() {
    const node = ref.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight + 2}px`;
  }

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    // Refit when the sidebar is resized and lines rewrap.
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    fit();
    return () => observer.disconnect();
  }, []);

  return (
    <textarea
      ref={ref}
      id={id}
      className="sb-input sb-text-value"
      rows={1}
      defaultValue={value}
      onInput={fit}
      onBlur={(event) => {
        if (event.target.value !== value) onChange(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.shiftKey) return;
        event.preventDefault();
        (event.target as HTMLTextAreaElement).blur();
      }}
    />
  );
}

/**
 * Expand #rgb to #rrggbb for native colour inputs.
 */
function expandShortHex(value: string): string {
  const h = value.slice(1);
  return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
}
