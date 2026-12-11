import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Check,
  FileAudio,
  FileImage,
  FileVideo,
  Search,
  Upload,
  X,
} from "lucide-react";
import {
  acceptFor,
  mediaKind,
  type FieldKind,
  type MediaKind,
} from "./mediaKind";
import { matchesQuery, stepIndex } from "./projectFilter";

type Asset = { path: string; kind: MediaKind; size: number };

const ICONS = { audio: FileAudio, video: FileVideo, image: FileImage };

/**
 * Choose a media file for a prop: one already in the video's assets, or one
 * from the computer, which is copied in so the project stays self-contained.
 */
export function AssetPickerDialog({
  label,
  kind,
  value,
  onPick,
  onClose,
}: {
  /** The prop being filled. */
  label: string;
  kind: FieldKind;
  value: string;
  onPick: (path: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<AbortController | null>(null);
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [query, setQuery] = useState("");
  /** Null until the user moves: the current file is highlighted. */
  const [movedTo, setActiveIndex] = useState<number | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const listId = useId();

  const matches = (assets ?? []).filter(
    (asset) =>
      (kind === "any" || asset.kind === kind) &&
      matchesQuery({ text: asset.path, query }),
  );
  const current = value.replace(/^\//, "");
  const activeIndex =
    movedTo ?? Math.max(matches.findIndex((asset) => asset.path === current), 0);
  const optionId = (index: number) => `${listId}-option-${index}`;

  useEffect(() => {
    ref.current?.showModal();
    // showModal focuses the first control (Close), so move to the filter.
    filterRef.current?.focus();
    fetch("/__storyboard/assets")
      .then(async (response) => {
        const body = (await response.json()) as { assets?: Asset[] };
        if (!body.assets) throw new Error("unavailable");
        setAssets(body.assets);
      })
      .catch(() => {
        setAssets([]);
        setError("Could not list the video's files.");
      });
    // An import still running when the dialog goes must not change the prop.
    return () => uploadRef.current?.abort();
  }, []);

  useEffect(() => {
    listRef.current
      ?.querySelector(".is-active")
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, assets, query]);

  /** Closing through the element returns focus to the browse button. */
  const close = () => ref.current?.close();

  const pick = ({ path }: { path: string }) => {
    if (path !== current) onPick(path);
    close();
  };

  /** Copy a file from the computer into the video, then use it. */
  const importFile = async ({ file }: { file: File }) => {
    if (importing) return;
    const chosen = mediaKind({ path: file.name });
    if (!chosen || (kind !== "any" && chosen !== kind)) {
      const wanted = {
        audio: "an audio",
        video: "a video",
        image: "an image",
        any: "a media",
      }[kind];
      setError(`${file.name} is not ${wanted} file.`);
      return;
    }
    setError(null);
    setImporting(file.name);
    const controller = new AbortController();
    uploadRef.current = controller;
    try {
      const response = await fetch(
        `/__storyboard/import-asset?name=${encodeURIComponent(file.name)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: file,
          signal: controller.signal,
        },
      );
      const body = (await response.json()) as {
        ok?: boolean;
        path?: string;
        errors?: string[];
      };
      if (!body.ok || !body.path) {
        throw new Error(body.errors?.join("; ") || "Could not import that file");
      }
      pick({ path: body.path });
    } catch (err) {
      if (controller.signal.aborted) return;
      setImporting(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const onFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        stepIndex({
          index: activeIndex,
          step: event.key === "ArrowDown" ? 1 : -1,
          count: matches.length,
        }),
      );
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const asset = matches[activeIndex];
      if (asset && !importing) pick(asset);
    }
  };

  return (
    <dialog
      ref={ref}
      className={`sb-dialog sb-asset-dialog${dropping ? " is-dropping" : ""}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(event) => {
        if (!ref.current?.contains(event.relatedTarget as Node)) {
          setDropping(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDropping(false);
        const file = event.dataTransfer.files[0];
        if (file) void importFile({ file });
      }}
    >
      <div className="sb-dialog-panel">
        <header className="sb-dialog-header">
          <h2 id={titleId}>Choose a file for {label}</h2>
          <button
            type="button"
            className="sb-icon-btn"
            aria-label="Close"
            onClick={close}
          >
            <X size={16} aria-hidden />
          </button>
        </header>

        <div className="sb-picker-filter">
          <Search size={14} strokeWidth={2} aria-hidden />
          <input
            ref={filterRef}
            type="text"
            role="combobox"
            aria-label="Filter files"
            aria-expanded
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              matches[activeIndex] ? optionId(activeIndex) : undefined
            }
            autoComplete="off"
            spellCheck={false}
            placeholder="Find a file in this video…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onFilterKeyDown}
          />
        </div>

        <div
          ref={listRef}
          id={listId}
          className="sb-picker-list"
          role="listbox"
          aria-label="Files"
          onMouseDown={(event) => event.preventDefault()}
        >
          {matches.map((asset, index) => {
            const Icon = ICONS[asset.kind];
            const slash = asset.path.lastIndexOf("/");
            return (
              <button
                key={asset.path}
                id={optionId(index)}
                type="button"
                tabIndex={-1}
                className={
                  index === activeIndex
                    ? "sb-menu-item is-active"
                    : "sb-menu-item"
                }
                role="option"
                aria-selected={index === activeIndex}
                disabled={importing != null}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => pick(asset)}
              >
                <Icon size={16} aria-hidden />
                <span style={{ flex: 1 }}>
                  {asset.path.slice(slash + 1)}
                  <small>
                    {slash > 0 ? `${asset.path.slice(0, slash)} · ` : ""}
                    {formatSize({ bytes: asset.size })}
                  </small>
                </span>
                {asset.path === current ? (
                  <Check size={16} role="img" aria-label="In use" />
                ) : null}
              </button>
            );
          })}
          {assets && matches.length === 0 ? (
            <p className="sb-picker-empty" role="status">
              No matching files
            </p>
          ) : null}
        </div>

        {error ? (
          <p className="sb-error" role="alert">
            {error}
          </p>
        ) : null}

        <footer className="sb-dialog-footer">
          <span role="status">
            {importing
              ? `Importing ${importing}…`
              : "Or drop a file here. It is copied into the video."}
          </span>
          <button
            type="button"
            className="sb-asset-import"
            disabled={importing != null}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} aria-hidden />
            Import from computer…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={acceptFor({ kind })}
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importFile({ file });
            }}
          />
        </footer>
      </div>
    </dialog>
  );
}

/** File size in the largest sensible unit. */
function formatSize({ bytes }: { bytes: number }): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
