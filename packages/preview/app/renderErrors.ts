import { useSyncExternalStore } from "react";

export type RenderProblem = { name: string; message: string };

type Entry = RenderProblem & { id: number };

const active = new Map<number, Entry>();
/** Removals wait a moment: a retry that fails again should not flash the list. */
const pendingClear = new Map<number, ReturnType<typeof setTimeout>>();
const CLEAR_DELAY_MS = 400;
const listeners = new Set<() => void>();
let snapshot: RenderProblem[] = [];
let nextId = 0;

/** A number for one error boundary, so two with the same name stay apart. */
export function newRenderErrorId(): number {
  return ++nextId;
}

function publish() {
  const seen = new Set<string>();
  const next: RenderProblem[] = [];
  for (const { name, message } of active.values()) {
    const key = `${name}\n${message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    next.push({ name, message });
  }
  snapshot = next;
  for (const listener of listeners) listener();
}

/**
 * A component threw while drawing. The studio lists it above the preview, where
 * it can be read and copied; the stage itself is scaled too small for that.
 */
export function reportRenderError({
  id,
  name,
  message,
}: {
  id: number;
  name: string;
  message: string;
}) {
  const waiting = pendingClear.get(id);
  if (waiting) {
    clearTimeout(waiting);
    pendingClear.delete(id);
  }
  const current = active.get(id);
  if (current?.name === name && current.message === message) return;
  active.set(id, { id, name, message });
  publish();
}

export function clearRenderError({ id }: { id: number }) {
  if (!active.has(id) || pendingClear.has(id)) return;
  pendingClear.set(
    id,
    setTimeout(() => {
      pendingClear.delete(id);
      if (active.delete(id)) publish();
    }, CLEAR_DELAY_MS),
  );
}

/**
 * Components that cannot draw right now.
 */
export function useRenderErrors(): RenderProblem[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => snapshot,
  );
}
