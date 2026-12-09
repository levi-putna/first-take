/**
 * Problems that affect whether what is on screen matches the files.
 */
export function StudioNotices({
  errors,
  connected,
  conflict,
  onLoadDisk,
  onKeepMine,
}: {
  errors: string[];
  connected: boolean;
  conflict: boolean;
  onLoadDisk: () => void;
  onKeepMine: () => void;
}) {
  if (connected && !conflict && errors.length === 0) return null;

  return (
    <div className="sb-notices" aria-live="polite">
      {!connected ? (
        <div className="sb-notice" role="alert">
          <p>The preview server has stopped. Restart it to keep working.</p>
        </div>
      ) : null}

      {errors.length > 0 ? (
        <div className="sb-notice" role="alert">
          <p>
            video.json has errors. Showing the last good version; saving is
            paused.
          </p>
          <p className="sb-notice-detail">{errors.join("\n")}</p>
        </div>
      ) : conflict ? (
        <div className="sb-notice" role="alert">
          <p>video.json changed on disk while you had unsaved edits.</p>
          <div className="sb-notice-actions">
            <button type="button" className="sb-save-btn" onClick={onLoadDisk}>
              Load file version
            </button>
            <button type="button" className="sb-save-btn" onClick={onKeepMine}>
              Keep my edits
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
