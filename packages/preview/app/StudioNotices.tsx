import { Copy } from "lucide-react";
import { useState } from "react";

/**
 * Copy text to the clipboard, showing "Copied" for a moment.
 */
export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async ({ key, text }: { key: string; text: string }) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setCopied(key);
    window.setTimeout(() => setCopied((now) => (now === key ? null : now)), 1500);
  };
  return { copied, copy };
}

export type AgentNotice = {
  /** The file is being changed from outside; editing is paused. */
  busy: boolean;
  /** What the last outside change did, or null once dismissed. */
  summary: string | null;
  canRevert: boolean;
};

/**
 * Problems that affect whether what is on screen matches the files, and what
 * happened when something outside the studio changed the video.
 */
export function StudioNotices({
  file,
  errors,
  problems,
  connected,
  conflict,
  agent,
  onLoadDisk,
  onKeepMine,
  onResume,
  onRevert,
  onDismissChange,
}: {
  file: string;
  errors: string[];
  /** Components that cannot draw, with the reason. */
  problems: Array<{ name: string; message: string }>;
  connected: boolean;
  conflict: boolean;
  agent: AgentNotice;
  onLoadDisk: () => void;
  onKeepMine: () => void;
  onResume: () => void;
  onRevert: () => void;
  onDismissChange: () => void;
}) {
  const { copied, copy } = useCopy();
  if (
    connected &&
    !conflict &&
    errors.length === 0 &&
    problems.length === 0 &&
    !agent.busy &&
    !agent.summary
  ) {
    return null;
  }

  const copyButton = ({ key, text }: { key: string; text: string }) => (
    <button
      type="button"
      className="sb-save-btn"
      onClick={() => void copy({ key, text })}
    >
      <Copy size={12} aria-hidden /> {copied === key ? "Copied" : "Copy for agent"}
    </button>
  );

  return (
    <div className="sb-notices" aria-live="polite">
      {!connected ? (
        <div className="sb-notice" role="alert">
          <p>The preview server has stopped. Restart it to keep working.</p>
        </div>
      ) : null}

      {agent.busy ? (
        <div className="sb-notice is-info" role="status">
          <p>
            {file} is changing outside the editor. Editing is paused until it
            settles; the preview keeps updating.
          </p>
          <div className="sb-notice-actions">
            <button type="button" className="sb-save-btn" onClick={onResume}>
              Resume editing
            </button>
          </div>
        </div>
      ) : agent.summary ? (
        <div className="sb-notice is-info" role="status">
          <p>Updated outside the editor: {agent.summary}.</p>
          <div className="sb-notice-actions">
            {agent.canRevert ? (
              <button type="button" className="sb-save-btn" onClick={onRevert}>
                Revert these changes
              </button>
            ) : null}
            <button
              type="button"
              className="sb-save-btn"
              onClick={onDismissChange}
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {errors.length > 0 ? (
        <div className="sb-notice" role="alert">
          <p>
            {file} has errors. Showing the last good version; saving is paused.
          </p>
          <p className="sb-notice-detail">{errors.join("\n")}</p>
          <div className="sb-notice-actions">
            {copyButton({
              key: "errors",
              text: `${file} is invalid. Fix it so \`first-take validate ${file}\` passes:\n${errors.join("\n")}`,
            })}
          </div>
        </div>
      ) : conflict ? (
        <div className="sb-notice" role="alert">
          <p>{file} changed on disk while you had unsaved edits.</p>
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

      {problems.map((problem) => (
        <div className="sb-notice" role="alert" key={problem.name}>
          <p>
            <strong>{problem.name}</strong> cannot be drawn.
          </p>
          <p className="sb-notice-detail">{problem.message}</p>
          <div className="sb-notice-actions">
            {copyButton({
              key: `problem:${problem.name}`,
              text: `The component ${problem.name} (used by ${file}) fails to render in the First Take preview:\n${problem.message}\nPlease fix it.`,
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
