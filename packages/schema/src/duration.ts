import {
  isComponentClip,
  isSceneClip,
  type Clip,
  type ComponentClip,
  type SceneClip,
  type Track,
  type VideoManifest,
} from "./manifest.js";

/**
 * Length of a single track in frames (gaps + clip durations).
 */
export function trackDurationInFrames({ track }: { track: Track }): number {
  let cursor = 0;
  for (const clip of track.clips) {
    cursor += clip.gapBeforeFrames ?? 0;
    cursor += clip.durationInFrames;
  }
  return cursor;
}

/**
 * Intrinsic length of a nested scene: longest inner track.
 */
export function sceneIntrinsicDurationInFrames({
  scene,
}: {
  scene: SceneClip;
}): number {
  return Math.max(
    0,
    ...scene.tracks.map((track) => trackDurationInFrames({ track })),
  );
}

/**
 * Full composition length: the longest root track.
 */
export function totalDurationInFrames(manifest: VideoManifest): number {
  return Math.max(
    0,
    ...manifest.tracks.map((track) => trackDurationInFrames({ track })),
  );
}

/**
 * Alias of total duration (kept for callers that previously meant "content frames").
 */
export function contentDurationInFrames(manifest: VideoManifest): number {
  return totalDurationInFrames(manifest);
}

export type ClipPlacement = {
  trackId: string;
  clip: Clip;
  /** @deprecated Use clip. Alias kept for call-site migration. */
  scene: Clip;
  /** Composition (or parent-local) frame where this clip begins. */
  from: number;
  durationInFrames: number;
  /** Ancestor scene clips from root down to the parent of this clip. */
  ancestors: SceneClip[];
};

/**
 * Absolute start of each clip on every track at one timeline depth.
 */
export function trackClipPlacements({
  tracks,
  ancestors = [],
}: {
  tracks: Track[];
  ancestors?: SceneClip[];
}): ClipPlacement[] {
  const placements: ClipPlacement[] = [];
  for (const track of tracks) {
    let cursor = 0;
    for (const clip of track.clips) {
      cursor += clip.gapBeforeFrames ?? 0;
      placements.push({
        trackId: track.id,
        clip,
        scene: clip,
        from: cursor,
        durationInFrames: clip.durationInFrames,
        ancestors,
      });
      cursor += clip.durationInFrames;
    }
  }
  return placements;
}

/**
 * Absolute start of each root-level clip on every track.
 */
export function clipPlacements(manifest: VideoManifest): ClipPlacement[] {
  return trackClipPlacements({ tracks: manifest.tracks });
}

/**
 * @deprecated Use clipPlacements. Alias kept for call-site migration.
 */
export function scenePlacements(manifest: VideoManifest): ClipPlacement[] {
  return clipPlacements(manifest);
}

/**
 * Every clip in the tree with composition-absolute start frames.
 */
export function allClipPlacements({
  tracks,
  parentFrom = 0,
  ancestors = [],
}: {
  tracks: Track[];
  parentFrom?: number;
  ancestors?: SceneClip[];
}): ClipPlacement[] {
  const placements: ClipPlacement[] = [];
  for (const track of tracks) {
    let cursor = 0;
    for (const clip of track.clips) {
      cursor += clip.gapBeforeFrames ?? 0;
      const absoluteFrom = parentFrom + cursor;
      placements.push({
        trackId: track.id,
        clip,
        scene: clip,
        from: absoluteFrom,
        durationInFrames: clip.durationInFrames,
        ancestors,
      });
      if (isSceneClip(clip)) {
        placements.push(
          ...allClipPlacements({
            tracks: clip.tracks,
            parentFrom: absoluteFrom,
            ancestors: [...ancestors, clip],
          }),
        );
      }
      cursor += clip.durationInFrames;
    }
  }
  return placements;
}

/**
 * All clip placements across the full nested timeline.
 */
export function allClipPlacementsFromManifest(
  manifest: VideoManifest,
): ClipPlacement[] {
  return allClipPlacements({ tracks: manifest.tracks });
}

/**
 * Unique composition frames where any root clip begins (for capture sampling).
 */
export function clipStartFrames(manifest: VideoManifest): number[] {
  return [
    ...new Set(clipPlacements(manifest).map((placement) => placement.from)),
  ].sort((a, b) => a - b);
}

/**
 * Unique composition frames where any component clip begins (including nested scenes).
 */
export function allClipStartFrames(manifest: VideoManifest): number[] {
  return [
    ...new Set(
      allClipPlacementsFromManifest(manifest)
        .filter((placement) => isComponentClip(placement.clip))
        .map((placement) => placement.from),
    ),
  ].sort((a, b) => a - b);
}

/**
 * @deprecated Use clipStartFrames.
 */
export function sceneStartFrames(manifest: VideoManifest): number[] {
  return clipStartFrames(manifest);
}

/**
 * Walk every clip in the tree depth-first (track then clip order).
 */
export function walkClips({
  tracks,
  ancestors = [],
  visit,
}: {
  tracks: Track[];
  ancestors?: SceneClip[];
  visit: (args: {
    clip: Clip;
    trackId: string;
    ancestors: SceneClip[];
  }) => void;
}): void {
  for (const track of tracks) {
    for (const clip of track.clips) {
      visit({ clip, trackId: track.id, ancestors });
      if (isSceneClip(clip)) {
        walkClips({
          tracks: clip.tracks,
          ancestors: [...ancestors, clip],
          visit,
        });
      }
    }
  }
}

/**
 * All clips across root tracks (non-recursive). Prefer listAllClips for trees.
 */
export function listClips(manifest: VideoManifest): Clip[] {
  return manifest.tracks.flatMap((track) => track.clips);
}

/**
 * Every clip in the tree, including nested scene contents.
 */
export function listAllClips(manifest: VideoManifest): Clip[] {
  const clips: Clip[] = [];
  walkClips({
    tracks: manifest.tracks,
    visit: ({ clip }) => {
      clips.push(clip);
    },
  });
  return clips;
}

/**
 * Every component leaf in the tree.
 */
export function listComponentClips(manifest: VideoManifest): ComponentClip[] {
  return listAllClips(manifest).filter(isComponentClip);
}

/**
 * @deprecated Use listClips / listComponentClips.
 */
export function listScenes(manifest: VideoManifest): ComponentClip[] {
  return listComponentClips(manifest);
}

export type ScenePlacement = ClipPlacement;

/**
 * Clip ids must be unique across the whole tree.
 */
export function validateUniqueClipIds(manifest: VideoManifest): string[] {
  const seen = new Map<string, string>();
  const errors: string[] = [];
  walkClips({
    tracks: manifest.tracks,
    visit: ({ clip, trackId }) => {
      const previous = seen.get(clip.id);
      if (previous) {
        errors.push(
          `Clip id "${clip.id}" is duplicated on tracks "${previous}" and "${trackId}"`,
        );
      } else {
        seen.set(clip.id, trackId);
      }
    },
  });
  return errors;
}

/**
 * @deprecated Use validateUniqueClipIds.
 */
export function validateUniqueSceneIds(manifest: VideoManifest): string[] {
  return validateUniqueClipIds(manifest);
}

/**
 * Scene instance duration must not exceed intrinsic inner length.
 */
export function validateSceneDurations(manifest: VideoManifest): string[] {
  const errors: string[] = [];
  walkClips({
    tracks: manifest.tracks,
    visit: ({ clip }) => {
      if (!isSceneClip(clip)) return;
      const intrinsic = sceneIntrinsicDurationInFrames({ scene: clip });
      if (clip.durationInFrames > intrinsic) {
        errors.push(
          `Scene "${clip.id}" durationInFrames ${clip.durationInFrames} exceeds intrinsic length ${intrinsic}`,
        );
      }
    },
  });
  return errors;
}

/**
 * Shallow-merge ancestor scene props onto a component clip (clip wins).
 */
export function mergeClipProps({
  ancestors,
  clip,
  override,
}: {
  ancestors: Array<{ props?: Record<string, unknown> }>;
  clip: { props?: Record<string, unknown> };
  override?: Record<string, unknown>;
}): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const ancestor of ancestors) {
    Object.assign(merged, ancestor.props ?? {});
  }
  Object.assign(merged, clip.props ?? {});
  if (override) Object.assign(merged, override);
  return merged;
}
