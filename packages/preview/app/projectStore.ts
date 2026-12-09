import { useSyncExternalStore, type ComponentType } from "react";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import * as initial from "virtual:first-take/project";

/** The open video as delivered by the preview server. */
export type Project = {
  manifest: VideoManifest;
  manifestPath: string;
  revision: string;
  errors: string[];
  components: Record<string, ComponentType<Record<string, unknown>>>;
  componentErrors: Record<string, string>;
};

let project: Project = { ...initial };
let connected = true;
const listeners = new Set<() => void>();

/**
 * Tell subscribers that the project or connection changed.
 */
function emit() {
  for (const listener of listeners) listener();
}

/**
 * Subscribe to project and connection changes.
 */
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (import.meta.hot) {
  // Accepting the update here keeps the page (and unsaved work) alive.
  import.meta.hot.accept("virtual:first-take/project", (next) => {
    if (!next) return;
    project = { ...(next as unknown as Project) };
    emit();
  });
  import.meta.hot.on("vite:ws:disconnect", () => {
    connected = false;
    emit();
  });
  import.meta.hot.on("vite:ws:connect", () => {
    connected = true;
    emit();
  });
}

/**
 * The open video, updated when files change on disk.
 */
export function useProject(): Project {
  return useSyncExternalStore(subscribe, () => project);
}

/**
 * False once the preview server has gone away.
 */
export function useServerConnected(): boolean {
  return useSyncExternalStore(subscribe, () => connected);
}
