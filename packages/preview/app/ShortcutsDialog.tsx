import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { SHORTCUT_HELP } from "./shortcuts";

/**
 * The keyboard shortcuts, grouped by what they do.
 */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="sb-dialog"
      aria-labelledby="sb-shortcuts-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="sb-dialog-panel">
        <header className="sb-dialog-header">
          <div>
            <h2 id="sb-shortcuts-title">Keyboard shortcuts</h2>
            <p>Use Ctrl in place of ⌘ on Windows and Linux.</p>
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
        <div className="sb-shortcuts">
          {SHORTCUT_HELP.map((group) => (
            <section key={group.title}>
              <h3>{group.title}</h3>
              <dl>
                {group.keys.map(([keys, action]) => (
                  <div key={keys}>
                    <dt>
                      <kbd>{keys}</kbd>
                    </dt>
                    <dd>{action}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}
