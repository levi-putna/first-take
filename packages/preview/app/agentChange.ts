import { isSceneClip, type VideoManifest } from "@levi-putna/storyboard-schema";
import { indexClips } from "./agentContext";

export type ChangeSummary = {
  /** Clips to highlight: those that changed, and the scenes holding them. */
  ids: string[];
  changed: number;
  added: number;
  removed: number;
};

/**
 * What an outside edit did to the clips: changed, added or removed. A clip
 * counts as changed when its own fields, track or place in time differ.
 */
export function changedClips({
  before,
  after,
}: {
  before: VideoManifest;
  after: VideoManifest;
}): ChangeSummary {
  const signature = (manifest: VideoManifest) => {
    const map = new Map<string, { sig: string; parents: string[] }>();
    for (const entry of indexClips({ manifest })) {
      const own = isSceneClip(entry.clip)
        ? { ...entry.clip, tracks: undefined }
        : entry.clip;
      map.set(entry.id, {
        sig: JSON.stringify([entry.track, entry.startFrame, own]),
        parents: entry.parentIds,
      });
    }
    return map;
  };
  const was = signature(before);
  const now = signature(after);
  const ids = new Set<string>();
  let changed = 0;
  let added = 0;
  for (const [id, entry] of now) {
    const previous = was.get(id);
    if (previous && previous.sig === entry.sig) continue;
    if (previous) changed += 1;
    else added += 1;
    ids.add(id);
    for (const parent of entry.parents) ids.add(parent);
  }
  let removed = 0;
  for (const id of was.keys()) if (!now.has(id)) removed += 1;
  return { ids: [...ids], changed, added, removed };
}

/**
 * Clips whose component code was reloaded: the module is a new function.
 */
export function clipsWithNewCode({
  before,
  after,
  manifest,
}: {
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  manifest: VideoManifest;
}): { ids: string[]; clips: number } {
  const reloaded = new Set(
    Object.keys(after).filter(
      (name) => name in before && before[name] !== after[name],
    ),
  );
  if (reloaded.size === 0) return { ids: [], clips: 0 };
  const ids = new Set<string>();
  let clips = 0;
  for (const entry of indexClips({ manifest })) {
    if (entry.component && reloaded.has(entry.component)) {
      ids.add(entry.id);
      clips += 1;
      for (const parent of entry.parentIds) ids.add(parent);
    }
  }
  return { ids: [...ids], clips };
}

/**
 * One line for the notice under the header.
 */
export function describeChange({
  summary,
  codeClips,
}: {
  summary: ChangeSummary | null;
  codeClips: number;
}): string {
  const parts: string[] = [];
  if (summary) {
    if (summary.changed) {
      parts.push(`${summary.changed} clip${summary.changed === 1 ? "" : "s"} changed`);
    }
    if (summary.added) parts.push(`${summary.added} added`);
    if (summary.removed) parts.push(`${summary.removed} removed`);
  }
  if (codeClips) {
    parts.push(`code changed in ${codeClips} clip${codeClips === 1 ? "" : "s"}`);
  }
  return parts.length ? parts.join(", ") : "Updated outside the editor";
}
