/** Something a key press asks the editor to do. */
export type Shortcut =
  | { type: "play-toggle" }
  | { type: "shuttle"; direction: -1 | 0 | 1 }
  | { type: "step"; frames: number }
  | { type: "cut"; direction: -1 | 1 }
  | { type: "go"; to: "start" | "end" }
  | { type: "mark"; edge: "in" | "out" | "clip" | "clear" }
  | { type: "delete"; ripple: boolean }
  | { type: "duplicate" }
  | { type: "select-all" }
  | { type: "toggle"; option: "snap" | "ripple" }
  | { type: "zoom"; to: "in" | "out" | "fit" }
  | { type: "help" };

type KeyPress = Pick<
  KeyboardEvent,
  "key" | "code" | "shiftKey" | "altKey" | "metaKey" | "ctrlKey"
>;

/**
 * Which editor action a key press stands for, following common video editors.
 */
export function shortcutFor(event: KeyPress): Shortcut | null {
  const { code, key, shiftKey, altKey } = event;
  if (event.metaKey || event.ctrlKey) {
    if (altKey || shiftKey) return null;
    if (code === "KeyD") return { type: "duplicate" };
    if (code === "KeyA") return { type: "select-all" };
    return null;
  }
  if (altKey) {
    return code === "KeyX" ? { type: "mark", edge: "clear" } : null;
  }
  if (key === "?") return { type: "help" };
  if (key === "+" || key === "=") return { type: "zoom", to: "in" };
  if (key === "-") return { type: "zoom", to: "out" };

  switch (code) {
    case "Space":
      return { type: "play-toggle" };
    case "KeyJ":
      return { type: "shuttle", direction: -1 };
    case "KeyK":
      return { type: "shuttle", direction: 0 };
    case "KeyL":
      return { type: "shuttle", direction: 1 };
    case "ArrowLeft":
      return { type: "step", frames: shiftKey ? -10 : -1 };
    case "ArrowRight":
      return { type: "step", frames: shiftKey ? 10 : 1 };
    case "ArrowUp":
      return { type: "cut", direction: -1 };
    case "ArrowDown":
      return { type: "cut", direction: 1 };
    case "Home":
      return { type: "go", to: "start" };
    case "End":
      return { type: "go", to: "end" };
    case "KeyI":
      return { type: "mark", edge: "in" };
    case "KeyO":
      return { type: "mark", edge: "out" };
    case "KeyX":
      return { type: "mark", edge: "clip" };
    case "Delete":
    case "Backspace":
      return { type: "delete", ripple: shiftKey };
    case "KeyN":
      return { type: "toggle", option: "snap" };
    case "KeyR":
      return { type: "toggle", option: "ripple" };
    case "KeyZ":
      return shiftKey ? { type: "zoom", to: "fit" } : null;
    default:
      return null;
  }
}

/**
 * Whether a key press belongs to a text field, a dialog, a menu, or a control
 * that already handled it.
 */
export function shortcutBlocked(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true;
  const target = event.target as HTMLElement | null;
  return (
    target?.closest?.(
      "input, textarea, select, dialog, [role=menu], [contenteditable=true]",
    ) != null
  );
}

/** The list shown in the shortcuts dialog. */
export const SHORTCUT_HELP: { title: string; keys: [string, string][] }[] = [
  {
    title: "Playback",
    keys: [
      ["Space", "Play or pause"],
      ["J  K  L", "Reverse, stop, forward (press again to speed up)"],
      ["←  →", "One frame (with Shift, ten)"],
      ["↑  ↓", "Previous or next cut"],
      ["Home  End", "Start or end"],
    ],
  },
  {
    title: "Loop range",
    keys: [
      ["I  O", "Set the start or end"],
      ["X", "Loop the selected clips"],
      ["Alt X", "Clear the range"],
    ],
  },
  {
    title: "Editing",
    keys: [
      ["Shift or ⌘ click", "Select several clips"],
      ["⌘ A", "Select all"],
      ["⌘ D", "Duplicate"],
      ["Delete", "Delete, leaving a gap"],
      ["Shift Delete", "Delete and close the gap"],
      ["R", "Ripple editing on or off"],
      ["N", "Snapping on or off"],
      ["⌘ Z  ⌘ S", "Undo, save"],
    ],
  },
  {
    title: "View",
    keys: [
      ["+  −", "Zoom the timeline"],
      ["Shift Z", "Fit the whole video"],
      ["Esc", "Step back"],
      ["?", "This list"],
    ],
  },
];
