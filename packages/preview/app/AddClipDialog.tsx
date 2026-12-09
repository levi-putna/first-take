import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import type { Clip, VideoManifest } from "@levi-putna/storyboard-schema";
import { clipForComponent, componentName } from "./newClip";
import { insertClip } from "./timelineEdit";
import { formatTimecode } from "./timecode";

/**
 * Pick one of the project's components and place it on a track at the playhead.
 */
export function AddClipDialog({
  manifest,
  focused,
  tracks,
  defaultTrackId,
  playhead,
  renderPicture,
  savesAutomatically,
  onAdd,
  onClose,
}: {
  /** The whole video, for ids and how components are already used. */
  manifest: VideoManifest;
  /** The timeline being edited (the video, or an open scene). */
  focused: VideoManifest;
  /** Tracks as listed on the timeline. */
  tracks: { id: string; title: string }[];
  defaultTrackId: string;
  playhead: number;
  /** Picture of a clip, or null when its component is not loaded yet. */
  renderPicture: (clip: Clip) => ReactNode;
  savesAutomatically: boolean;
  onAdd: (args: { trackId: string; clip: Clip }) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [paths, setPaths] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  /** Set once the user picks a track; until then one is chosen for them. */
  const [pickedTrackId, setTrackId] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
    fetch("/__storyboard/components")
      .then(async (response) => {
        const body = (await response.json()) as { components?: string[] };
        if (!body.components) throw new Error("unavailable");
        setPaths(body.components);
      })
      .catch(() => setError("Could not list the project's components."));
  }, []);

  const shown = (paths ?? []).filter((path) =>
    `${componentName({ path })} ${path}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const path = choice && shown.includes(choice) ? choice : shown[0];
  const draft = path ? clipForComponent({ manifest, path }) : null;
  /** Where the clip would start on a track. */
  const startOn = (id: string) =>
    insertClip({
      manifest: focused,
      trackId: id,
      clip: draft!.clip,
      startFrame: playhead,
    }).startFrame;
  const fits = (id: string) => draft != null && startOn(id) === playhead;
  const trackId =
    pickedTrackId ??
    (fits(defaultTrackId)
      ? defaultTrackId
      : (tracks.find((track) => fits(track.id))?.id ?? defaultTrackId));
  const placed = draft ? startOn(trackId) : null;
  const picture = draft ? renderPicture(draft.clip) : null;
  const time = (frame: number) =>
    formatTimecode({ frame, fps: manifest.fps });

  /** Place the chosen component and close. */
  function add() {
    if (!draft) return;
    onAdd({ trackId, clip: draft.clip });
    onClose();
  }

  return (
    <dialog
      ref={ref}
      className="sb-dialog"
      aria-labelledby="sb-add-clip-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <form
        className="sb-dialog-panel"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <header className="sb-dialog-header">
          <div>
            <h2 id="sb-add-clip-title">Add clip</h2>
            <p>Reuse a component from this project.</p>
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
          <div className="sb-add-clip-list">
            <input
              className="sb-input"
              type="search"
              aria-label="Search components"
              placeholder="Search components"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <ul role="listbox" aria-label="Components">
              {shown.map((entry) => {
                const { uses } = clipForComponent({ manifest, path: entry });
                return (
                  <li key={entry} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={entry === path}
                      onClick={() => setChoice(entry)}
                    >
                      <strong>{componentName({ path: entry })}</strong>
                      <small>
                        {entry} · {uses ? `used ${uses}×` : "not used yet"}
                      </small>
                    </button>
                  </li>
                );
              })}
            </ul>
            {paths && shown.length === 0 ? (
              <p>
                No components found. Ask your agent to create one under src/.
              </p>
            ) : null}
            {error ? <p className="sb-error">{error}</p> : null}
          </div>

          <aside className="sb-ratio-detail" aria-live="polite">
            {draft && placed != null ? (
              <>
                <div className="sb-add-clip-picture">
                  {picture ?? <p>A picture appears once it is on the timeline.</p>}
                </div>
                <h3>{draft.clip.title}</h3>
                <label className="sb-add-clip-track">
                  Track
                  <select
                    className="sb-input"
                    value={trackId}
                    onChange={(event) => setTrackId(event.target.value)}
                  >
                    {tracks.map((track) => (
                      <option key={track.id} value={track.id}>
                        {track.title}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  Starts at {time(placed)} and runs{" "}
                  {time(draft.clip.durationInFrames)}.
                  {placed !== playhead
                    ? " There is not room for it at the playhead on this track, so it goes in the nearest free space."
                    : ""}
                </p>
                <p>
                  {draft.uses
                    ? "Length and settings are copied from where it is already used."
                    : "It starts with the component's own defaults."}
                  {!draft.uses && !savesAutomatically
                    ? " Save to see it in the preview."
                    : ""}
                </p>
              </>
            ) : null}
          </aside>
        </div>

        <footer className="sb-dialog-footer">
          <button type="button" className="sb-dialog-cancel" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="sb-save-btn" disabled={!draft}>
            <Check size={14} aria-hidden />
            Add clip
          </button>
        </footer>
      </form>
    </dialog>
  );
}
