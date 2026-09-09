import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Trash2 } from "lucide-react";

const MENU_MARGIN = 8;

/**
 * Right-click menu for a timeline clip: duplicate or delete.
 */
export function ClipContextMenu({
  x,
  y,
  canDelete,
  onDuplicate,
  onDelete,
  onClose,
}: {
  x: number;
  y: number;
  canDelete: boolean;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [position, setPosition] = useState({ left: x, top: y });

  /**
   * Keep the menu on-screen when it would overflow the viewport.
   */
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const rect = menu.getBoundingClientRect();
    let left = x;
    let top = y;
    if (left + rect.width > window.innerWidth - MENU_MARGIN) {
      left = Math.max(MENU_MARGIN, window.innerWidth - rect.width - MENU_MARGIN);
    }
    if (top + rect.height > window.innerHeight - MENU_MARGIN) {
      top = Math.max(MENU_MARGIN, y - rect.height);
    }
    setPosition({ left, top });
  }, [x, y]);

  useEffect(() => {
    const menu = menuRef.current;
    menu?.querySelector("button")?.focus();

    /**
     * Left-click outside the menu dismisses it.
     */
    function handlePointer(event: MouseEvent) {
      if (event.button !== 0) return;
      if (menuRef.current?.contains(event.target as Node)) return;
      onCloseRef.current();
    }

    /**
     * Escape closes the menu without applying an action.
     * Capture so the studio-wide Escape handler does not also clear selection.
     */
    function handleKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onCloseRef.current();
    }

    /**
     * Scrolling the timeline (or the page) should dismiss the menu.
     */
    function handleScroll() {
      onCloseRef.current();
    }

    window.addEventListener("mousedown", handlePointer);
    window.addEventListener("keydown", handleKey, true);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("mousedown", handlePointer);
      window.removeEventListener("keydown", handleKey, true);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

  return createPortal(
    <div
      ref={menuRef}
      className="sb-menu sb-context-menu"
      role="menu"
      aria-label="Clip actions"
      style={{ left: position.left, top: position.top }}
      onContextMenu={(event) => {
        event.preventDefault();
      }}
    >
      {/* Duplicate keeps the original in place and inserts a copy after it */}
      <button
        type="button"
        className="sb-menu-item"
        role="menuitem"
        onClick={onDuplicate}
      >
        <Copy size={16} aria-hidden />
        Duplicate
      </button>
      <div className="sb-menu-sep" />
      {/* Delete is disabled when this is the last clip on the timeline */}
      <button
        type="button"
        className="sb-menu-item is-danger"
        role="menuitem"
        disabled={!canDelete}
        title={canDelete ? "Delete clip" : "Cannot delete the last clip"}
        onClick={onDelete}
      >
        <Trash2 size={16} aria-hidden />
        Delete
      </button>
    </div>,
    document.body,
  );
}
