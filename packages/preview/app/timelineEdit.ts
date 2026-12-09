import {
  isSceneClip,
  listAllClips,
  listClips,
  sceneIntrinsicDurationInFrames,
  scenePlacements,
  type Clip,
  type SceneClip,
  type Track,
  type VideoManifest,
} from "@levi-putna/storyboard-schema";

export type PlacedClip = {
  sceneId: string;
  scene: Clip;
  from: number;
  durationInFrames: number;
};

const DEFAULT_SNAP_THRESHOLD = 6;

/**
 * Placements for a single track in array order.
 */
export function trackPlacements({ track }: { track: Track }): PlacedClip[] {
  const clips: PlacedClip[] = [];
  let cursor = 0;
  for (const scene of track.clips) {
    cursor += scene.gapBeforeFrames ?? 0;
    clips.push({
      sceneId: scene.id,
      scene,
      from: cursor,
      durationInFrames: scene.durationInFrames,
    });
    cursor += scene.durationInFrames;
  }
  return clips;
}

/**
 * Tracks visible at the current focus depth (root or inside a nested scene).
 */
export function tracksAtFocus({
  manifest,
  focusStack = [],
}: {
  manifest: VideoManifest;
  focusStack?: string[];
}): Track[] {
  let tracks = manifest.tracks;
  for (const sceneId of focusStack) {
    let found: SceneClip | null = null;
    for (const track of tracks) {
      const clip = track.clips.find((entry) => entry.id === sceneId);
      if (clip && isSceneClip(clip)) {
        found = clip;
        break;
      }
    }
    if (!found) {
      throw new Error(`Unknown scene "${sceneId}" in focus stack`);
    }
    tracks = found.tracks;
  }
  return tracks;
}

/**
 * The part of a focus path that still exists, so undo or an outside edit that
 * removes a scene steps out of it instead of failing.
 */
export function validFocusStack({
  manifest,
  focusStack,
}: {
  manifest: VideoManifest;
  focusStack: string[];
}): string[] {
  let tracks = manifest.tracks;
  const valid: string[] = [];
  for (const sceneId of focusStack) {
    const clip = tracks
      .flatMap((track) => track.clips)
      .find((entry) => entry.id === sceneId);
    if (!clip || !isSceneClip(clip)) break;
    valid.push(sceneId);
    tracks = clip.tracks;
  }
  return valid.length === focusStack.length ? focusStack : valid;
}

/**
 * Replace tracks at the current focus depth.
 */
export function replaceTracksAtFocus({
  manifest,
  focusStack = [],
  tracks,
}: {
  manifest: VideoManifest;
  focusStack?: string[];
  tracks: Track[];
}): VideoManifest {
  if (focusStack.length === 0) {
    return { ...manifest, tracks };
  }

  const [head, ...rest] = focusStack;

  const nextRoot = manifest.tracks.map((track) => ({
    ...track,
    clips: track.clips.map((clip) => {
      if (clip.id !== head || !isSceneClip(clip)) return clip;
      if (rest.length === 0) {
        return { ...clip, tracks };
      }
      const nested = replaceTracksAtFocus({
        manifest: {
          ...manifest,
          tracks: clip.tracks,
        },
        focusStack: rest,
        tracks,
      });
      return { ...clip, tracks: nested.tracks };
    }),
  }));

  return { ...manifest, tracks: nextRoot };
}

/**
 * Apply an edit against the focused timeline, then write tracks back.
 */
export function withFocusedTracks({
  manifest,
  focusStack = [],
  edit,
  ripple = false,
}: {
  manifest: VideoManifest;
  focusStack?: string[];
  edit: (focused: VideoManifest) => VideoManifest;
  /** Let later clips move up when an open scene gets shorter. */
  ripple?: boolean;
}): VideoManifest {
  const focused: VideoManifest = {
    ...manifest,
    tracks: tracksAtFocus({ manifest, focusStack }),
  };
  const next = edit(focused);
  let result = replaceTracksAtFocus({
    manifest,
    focusStack,
    tracks: next.tracks,
  });
  // A scene cannot run longer than what is inside it, or video.json is invalid.
  for (let depth = focusStack.length; depth > 0; depth -= 1) {
    result = fitSceneDuration({
      manifest: result,
      focusStack: focusStack.slice(0, depth),
      ripple,
    });
  }
  return result;
}

/**
 * Shorten the scene at the end of a focus path to its contents if needed.
 */
function fitSceneDuration({
  manifest,
  focusStack,
  ripple,
}: {
  manifest: VideoManifest;
  focusStack: string[];
  ripple: boolean;
}): VideoManifest {
  const parentStack = focusStack.slice(0, -1);
  const sceneId = focusStack[focusStack.length - 1];
  const tracks = tracksAtFocus({ manifest, focusStack: parentStack }).map(
    (track) => {
      const index = track.clips.findIndex((clip) => clip.id === sceneId);
      const scene = track.clips[index];
      if (!scene || !isSceneClip(scene)) return track;
      const intrinsic = sceneIntrinsicDurationInFrames({ scene });
      const removed = scene.durationInFrames - Math.max(1, intrinsic);
      if (removed <= 0) return track;
      const clips = track.clips.map((clip, position) => {
        if (position === index) {
          return { ...clip, durationInFrames: scene.durationInFrames - removed };
        }
        if (position === index + 1 && !ripple) {
          return {
            ...clip,
            gapBeforeFrames: (clip.gapBeforeFrames ?? 0) + removed,
          };
        }
        return clip;
      });
      return { ...track, clips };
    },
  );
  return replaceTracksAtFocus({ manifest, focusStack: parentStack, tracks });
}

/**
 * Locate a clip within the focused (or root) tracks.
 */
export function findSceneLocation({
  manifest,
  sceneId,
  focusStack = [],
}: {
  manifest: VideoManifest;
  sceneId: string;
  focusStack?: string[];
}): { trackIndex: number; sceneIndex: number; track: Track; scene: Clip } | null {
  const tracks = tracksAtFocus({ manifest, focusStack });
  for (let trackIndex = 0; trackIndex < tracks.length; trackIndex++) {
    const track = tracks[trackIndex];
    const sceneIndex = track.clips.findIndex((scene) => scene.id === sceneId);
    if (sceneIndex >= 0) {
      return {
        trackIndex,
        sceneIndex,
        track,
        scene: track.clips[sceneIndex],
      };
    }
  }
  return null;
}

/**
 * Find a clip anywhere in the tree by id.
 */
export function findClipById({
  manifest,
  clipId,
}: {
  manifest: VideoManifest;
  clipId: string;
}): Clip | null {
  const walk = (tracks: Track[]): Clip | null => {
    for (const track of tracks) {
      for (const clip of track.clips) {
        if (clip.id === clipId) return clip;
        if (isSceneClip(clip)) {
          const nested = walk(clip.tracks);
          if (nested) return nested;
        }
      }
    }
    return null;
  };
  return walk(manifest.tracks);
}

export type SnapClip = {
  sceneId: string;
  from: number;
  durationInFrames: number;
};

/**
 * Snap a frame to the nearest target within a threshold.
 */
export function snapFrame({
  frame,
  targets,
  threshold = DEFAULT_SNAP_THRESHOLD,
}: {
  frame: number;
  targets: number[];
  threshold?: number;
}): number {
  let best = frame;
  let bestDistance = threshold + 1;
  for (const target of targets) {
    const distance = Math.abs(target - frame);
    if (distance <= threshold && distance < bestDistance) {
      best = target;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Collect snap targets from placed clips (edges, playhead, frame zero).
 */
export function snapTargetsFromClips({
  clips,
  excludeSceneId,
  playheadFrame,
}: {
  clips: SnapClip[];
  excludeSceneId?: string;
  playheadFrame?: number;
}): number[] {
  const targets = new Set<number>([0]);
  if (playheadFrame != null) targets.add(Math.max(0, playheadFrame));
  for (const clip of clips) {
    if (clip.sceneId === excludeSceneId) continue;
    targets.add(clip.from);
    targets.add(clip.from + clip.durationInFrames);
  }
  return [...targets];
}

/**
 * Collect snap targets for a track (edges, playhead, frame zero).
 */
export function snapTargetsForTrack({
  track,
  excludeSceneId,
  playheadFrame,
}: {
  track: Track;
  excludeSceneId?: string;
  playheadFrame?: number;
}): number[] {
  return snapTargetsFromClips({
    clips: trackPlacements({ track }),
    excludeSceneId,
    playheadFrame,
  });
}

/**
 * Snap a proposed start frame to nearby clip edges, the playhead, and frame zero.
 */
export function snapStartFrame({
  frame,
  clips,
  excludeSceneId,
  playheadFrame,
  snap = true,
}: {
  frame: number;
  clips: SnapClip[];
  excludeSceneId?: string;
  playheadFrame?: number;
  snap?: boolean;
}): number {
  const rounded = Math.max(0, Math.round(frame));
  if (!snap) return rounded;
  return snapFrame({
    frame: rounded,
    targets: snapTargetsFromClips({
      clips,
      excludeSceneId,
      playheadFrame,
    }),
  });
}

/**
 * Whether two intervals overlap on a lane.
 */
export function intervalsOverlap({
  aStart,
  aEnd,
  bStart,
  bEnd,
}: {
  aStart: number;
  aEnd: number;
  bStart: number;
  bEnd: number;
}): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * True when a candidate clip can sit at `from` without overlapping another clip.
 */
export function canPlaceClip({
  clips,
  sceneId,
  from,
  durationInFrames,
}: {
  clips: PlacedClip[];
  sceneId: string;
  from: number;
  durationInFrames: number;
  scene?: Clip;
}): boolean {
  const candidateEnd = from + durationInFrames;
  for (const clip of clips) {
    if (clip.sceneId === sceneId) continue;
    if (
      intervalsOverlap({
        aStart: from,
        aEnd: candidateEnd,
        bStart: clip.from,
        bEnd: clip.from + clip.durationInFrames,
      })
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Find the nearest legal start frame on a track.
 */
export function nearestValidStart({
  clips,
  sceneId,
  desiredFrom,
  durationInFrames,
}: {
  clips: PlacedClip[];
  sceneId: string;
  desiredFrom: number;
  durationInFrames: number;
  scene?: Clip;
}): number {
  const start = Math.max(0, Math.round(desiredFrom));
  if (
    canPlaceClip({
      clips,
      sceneId,
      from: start,
      durationInFrames,
    })
  ) {
    return start;
  }

  const others = clips
    .filter((clip) => clip.sceneId !== sceneId)
    .sort((a, b) => a.from - b.from);
  const candidates = new Set<number>([0, start]);

  for (const clip of others) {
    const end = clip.from + clip.durationInFrames;
    candidates.add(end);
    candidates.add(Math.max(0, clip.from - durationInFrames));
  }

  let best = start;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    if (
      !canPlaceClip({
        clips,
        sceneId,
        from: candidate,
        durationInFrames,
      })
    ) {
      continue;
    }
    const distance = Math.abs(candidate - start);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Rebuild scene gaps from sorted absolute start frames.
 */
export function scenesFromStartFrames({
  placements,
}: {
  placements: { scene: Clip; from: number }[];
}): Clip[] {
  const sorted = [...placements].sort((a, b) => {
    if (a.from !== b.from) return a.from - b.from;
    return a.scene.id.localeCompare(b.scene.id);
  });

  return sorted.map((entry, index) => {
    const { scene, from } = entry;
    if (index === 0) {
      return {
        ...scene,
        gapBeforeFrames: Math.max(0, from),
      };
    }

    const prev = sorted[index - 1];
    const prevEnd = prev.from + prev.scene.durationInFrames;
    const leadGap = from - prevEnd;

    if (leadGap < 0) {
      throw new Error(
        `Scene "${scene.id}" overlaps "${prev.scene.id}" on the same track`,
      );
    }

    return {
      ...scene,
      gapBeforeFrames: leadGap,
    };
  });
}

/**
 * Rebuild a track's scenes from target start frames.
 */
export function rebuildTrack({
  track,
  targets,
}: {
  track: Track;
  targets: { sceneId: string; from: number }[];
}): Track {
  const byId = new Map(track.clips.map((scene) => [scene.id, scene]));
  const placements = targets.map((target) => {
    const scene = byId.get(target.sceneId);
    if (!scene) {
      throw new Error(`Unknown scene "${target.sceneId}" on track "${track.id}"`);
    }
    return { scene, from: target.from };
  });
  return {
    ...track,
    clips: scenesFromStartFrames({ placements }),
  };
}

/**
 * Move a scene to a new start frame, optionally on another track.
 * When snap is on, the start is magnetised to clip edges, the playhead, and frame zero.
 */
export function moveScene({
  manifest,
  sceneId,
  targetTrackId,
  startFrame,
  playheadFrame,
  snap = true,
}: {
  manifest: VideoManifest;
  sceneId: string;
  targetTrackId: string;
  startFrame: number;
  playheadFrame?: number;
  snap?: boolean;
}): VideoManifest {
  const location = findSceneLocation({ manifest, sceneId });
  if (!location) {
    throw new Error(`Unknown scene "${sceneId}"`);
  }

  const targetTrackIndex = manifest.tracks.findIndex(
    (track) => track.id === targetTrackId,
  );
  if (targetTrackIndex < 0) {
    throw new Error(`Unknown track "${targetTrackId}"`);
  }

  const scene = { ...location.scene };
  const sourceTrack = manifest.tracks[location.trackIndex];
  const remainingPlacements = trackPlacements({ track: sourceTrack }).filter(
    (clip) => clip.sceneId !== sceneId,
  );
  const sourceRebuilt = rebuildTrack({
    track: {
      ...sourceTrack,
      clips: remainingPlacements.map((clip) => clip.scene),
    },
    targets: remainingPlacements.map((clip) => ({
      sceneId: clip.sceneId,
      from: clip.from,
    })),
  });

  const targetTrack =
    location.track.id === targetTrackId
      ? sourceRebuilt
      : manifest.tracks[targetTrackIndex];

  const snapped = snapStartFrame({
    frame: startFrame,
    clips: trackPlacements({ track: targetTrack }),
    excludeSceneId: sceneId,
    playheadFrame,
    snap,
  });

  const existing = trackPlacements({ track: targetTrack });
  const validFrom = nearestValidStart({
    clips: existing,
    sceneId,
    desiredFrom: snapped,
    durationInFrames: scene.durationInFrames,
  });

  const targets = [
    ...existing.map((clip) => ({
      sceneId: clip.sceneId,
      from: clip.from,
    })),
    { sceneId, from: validFrom },
  ];

  const targetRebuilt = rebuildTrack({
    track: {
      ...targetTrack,
      clips: targetTrack.clips.some((entry) => entry.id === sceneId)
        ? targetTrack.clips
        : [...targetTrack.clips, scene],
    },
    targets,
  });

  const tracks = manifest.tracks.map((track, index) => {
    if (index === location.trackIndex && location.track.id !== targetTrackId) {
      return sourceRebuilt;
    }
    if (index === targetTrackIndex) {
      return targetRebuilt;
    }
    if (
      index === location.trackIndex &&
      location.track.id === targetTrackId
    ) {
      return targetRebuilt;
    }
    return track;
  });

  return { ...manifest, tracks };
}

/**
 * Trim a scene by changing its duration in frames.
 * Later clips keep their absolute composition start; gaps are updated instead of rippling.
 */
export function trimSceneEnd({
  manifest,
  sceneId,
  durationInFrames,
  ripple = false,
}: {
  manifest: VideoManifest;
  sceneId: string;
  durationInFrames: number;
  /** Push or pull later clips on the track instead of stopping at them. */
  ripple?: boolean;
}): VideoManifest {
  const location = findSceneLocation({ manifest, sceneId });
  if (!location) {
    throw new Error(`Unknown scene "${sceneId}"`);
  }

  const requestedDuration = Math.max(1, Math.round(durationInFrames));
  const track = location.track;
  const clips = trackPlacements({ track });
  const clip = clips.find((entry) => entry.sceneId === sceneId);
  if (!clip) {
    throw new Error(`Scene "${sceneId}" is not on track "${track.id}"`);
  }

  const sorted = [...clips].sort((a, b) => a.from - b.from);
  const index = sorted.findIndex((entry) => entry.sceneId === sceneId);
  const next = sorted[index + 1];
  let maxDuration = requestedDuration;

  if (next && !ripple) {
    maxDuration = Math.min(maxDuration, next.from - clip.from);
  }
  if (isSceneClip(location.scene)) {
    maxDuration = Math.min(
      maxDuration,
      sceneIntrinsicDurationInFrames({ scene: location.scene }),
    );
  }

  const duration = Math.max(1, Math.min(requestedDuration, maxDuration));

  const updatedClips = track.clips.map((scene) =>
    scene.id === sceneId ? { ...scene, durationInFrames: duration } : scene,
  );

  // Gaps are relative, so leaving them alone is what moves later clips.
  const rebuiltTrack = ripple
    ? { ...track, clips: updatedClips }
    : rebuildTrack({
        track: { ...track, clips: updatedClips },
        targets: clips.map((placement) => ({
          sceneId: placement.sceneId,
          from: placement.from,
        })),
      });

  const tracks = manifest.tracks.map((entry, trackIndex) =>
    trackIndex === location.trackIndex ? rebuiltTrack : entry,
  );

  return { ...manifest, tracks };
}

/**
 * Every clip id in a clip tree, including nested scene contents.
 */
export function clipTreeIds({ clip }: { clip: Clip }): string[] {
  const ids = [clip.id];
  if (isSceneClip(clip)) {
    for (const track of clip.tracks) {
      for (const child of track.clips) {
        ids.push(...clipTreeIds({ clip: child }));
      }
    }
  }
  return ids;
}

/**
 * Allocate a unique clip id that is not in `usedIds`.
 */
export function createUniqueClipId({
  usedIds,
  base,
}: {
  usedIds: Set<string>;
  base: string;
}): string {
  if (!usedIds.has(base)) return base;
  let index = 2;
  while (usedIds.has(`${base}-${index}`)) {
    index += 1;
  }
  return `${base}-${index}`;
}

/**
 * Deep-clone a clip, reminting ids so they stay unique across the tree.
 */
export function cloneClipWithNewIds({
  clip,
  usedIds,
}: {
  clip: Clip;
  usedIds: Set<string>;
}): { clip: Clip; idMap: Record<string, string> } {
  const idMap: Record<string, string> = {};
  const nextId = createUniqueClipId({ usedIds, base: clip.id });
  usedIds.add(nextId);
  idMap[clip.id] = nextId;

  if (isSceneClip(clip)) {
    const tracks = clip.tracks.map((track) => ({
      ...track,
      clips: track.clips.map((child) => {
        const nested = cloneClipWithNewIds({ clip: child, usedIds });
        Object.assign(idMap, nested.idMap);
        return nested.clip;
      }),
    }));
    return {
      clip: {
        ...clip,
        id: nextId,
        props: clip.props ? structuredClone(clip.props) : clip.props,
        tracks,
      },
      idMap,
    };
  }

  return {
    clip: {
      ...clip,
      id: nextId,
      props: clip.props ? structuredClone(clip.props) : clip.props,
    },
    idMap,
  };
}

/**
 * Remove clips. Later clips stay where they are, or with `ripple` move up by
 * the length removed. Refuses to empty the focused timeline.
 */
export function removeClips({
  manifest,
  sceneIds,
  ripple = false,
}: {
  manifest: VideoManifest;
  sceneIds: string[];
  ripple?: boolean;
}): VideoManifest {
  const ids = new Set(sceneIds);
  for (const sceneId of ids) {
    if (!findSceneLocation({ manifest, sceneId })) {
      throw new Error(`Unknown scene "${sceneId}"`);
    }
  }
  if (listClips(manifest).length <= ids.size) {
    throw new Error("Cannot delete the last clip");
  }

  const tracks = manifest.tracks.map((track) => {
    if (!track.clips.some((clip) => ids.has(clip.id))) return track;
    let carried = 0;
    const clips: Clip[] = [];
    for (const clip of track.clips) {
      const gap = clip.gapBeforeFrames ?? 0;
      if (ids.has(clip.id)) {
        carried += ripple ? gap : gap + clip.durationInFrames;
        continue;
      }
      clips.push({ ...clip, gapBeforeFrames: gap + carried });
      carried = 0;
    }
    return { ...track, clips };
  });

  return { ...manifest, tracks };
}

/**
 * Remove one clip without rippling later start frames.
 */
export function deleteScene({
  manifest,
  sceneId,
}: {
  manifest: VideoManifest;
  sceneId: string;
}): VideoManifest {
  return removeClips({ manifest, sceneIds: [sceneId] });
}

/**
 * The shift closest to `delta` that moves a group of clips together without
 * overlapping the clips left behind or starting before frame zero.
 */
export function groupMoveDelta({
  lanes,
  sceneIds,
  delta,
}: {
  lanes: SnapClip[][];
  sceneIds: Iterable<string>;
  delta: number;
}): number {
  const ids = new Set(sceneIds);
  let earliest = Number.POSITIVE_INFINITY;
  /** Shifts strictly inside one of these ranges would overlap something. */
  const blocked: [number, number][] = [];
  for (const lane of lanes) {
    const still = lane.filter((clip) => !ids.has(clip.sceneId));
    for (const clip of lane) {
      if (!ids.has(clip.sceneId)) continue;
      earliest = Math.min(earliest, clip.from);
      for (const other of still) {
        blocked.push([
          other.from - (clip.from + clip.durationInFrames),
          other.from + other.durationInFrames - clip.from,
        ]);
      }
    }
  }
  if (!Number.isFinite(earliest)) return 0;

  const minimum = earliest === 0 ? 0 : -earliest;
  const wanted = Math.max(minimum, Math.round(delta));
  const free = (value: number) =>
    value >= minimum &&
    blocked.every(([low, high]) => value <= low || value >= high);
  const candidates = [wanted, 0, ...blocked.flat()].filter(free);
  return candidates.reduce((best, value) =>
    Math.abs(value - wanted) < Math.abs(best - wanted) ? value : best,
  );
}

/**
 * Move several clips by the same amount, each staying on its own track.
 */
export function moveClipsBy({
  manifest,
  sceneIds,
  delta,
}: {
  manifest: VideoManifest;
  sceneIds: string[];
  delta: number;
}): VideoManifest {
  const ids = new Set(sceneIds);
  const shift = groupMoveDelta({
    lanes: manifest.tracks.map((track) => trackPlacements({ track })),
    sceneIds: ids,
    delta,
  });
  if (shift === 0) return manifest;
  return {
    ...manifest,
    tracks: manifest.tracks.map((track) => {
      if (!track.clips.some((clip) => ids.has(clip.id))) return track;
      return rebuildTrack({
        track,
        targets: trackPlacements({ track }).map((clip) => ({
          sceneId: clip.sceneId,
          from: ids.has(clip.sceneId) ? clip.from + shift : clip.from,
        })),
      });
    }),
  };
}

/**
 * Put a new clip on a track at, or as near as there is room to, a frame.
 */
export function insertClip({
  manifest,
  trackId,
  clip,
  startFrame,
}: {
  manifest: VideoManifest;
  trackId: string;
  clip: Clip;
  startFrame: number;
}): { manifest: VideoManifest; startFrame: number } {
  const track = manifest.tracks.find((entry) => entry.id === trackId);
  if (!track) throw new Error(`Unknown track "${trackId}"`);
  const existing = trackPlacements({ track });
  const from = nearestValidStart({
    clips: existing,
    sceneId: clip.id,
    desiredFrom: startFrame,
    durationInFrames: clip.durationInFrames,
  });
  const rebuilt = rebuildTrack({
    track: { ...track, clips: [...track.clips, clip] },
    targets: [
      ...existing.map((entry) => ({ sceneId: entry.sceneId, from: entry.from })),
      { sceneId: clip.id, from },
    ],
  });
  return {
    manifest: {
      ...manifest,
      tracks: manifest.tracks.map((entry) =>
        entry.id === trackId ? rebuilt : entry,
      ),
    },
    startFrame: from,
  };
}

/**
 * Duplicate a clip on the same track, placed after the original.
 * Nested scene contents get new ids so uniqueness holds across the tree.
 */
export function duplicateScene({
  manifest,
  sceneId,
  reservedIds = [],
}: {
  manifest: VideoManifest;
  sceneId: string;
  reservedIds?: Iterable<string>;
}): {
  manifest: VideoManifest;
  clipId: string;
  idMap: Record<string, string>;
} {
  const location = findSceneLocation({ manifest, sceneId });
  if (!location) {
    throw new Error(`Unknown scene "${sceneId}"`);
  }

  const usedIds = new Set([
    ...listAllClips(manifest).map((clip) => clip.id),
    ...reservedIds,
  ]);
  const cloned = cloneClipWithNewIds({
    clip: location.scene,
    usedIds,
  });

  const existing = trackPlacements({ track: location.track });
  const original = existing.find((clip) => clip.sceneId === sceneId);
  if (!original) {
    throw new Error(`Scene "${sceneId}" is not on track "${location.track.id}"`);
  }

  const validFrom = nearestValidStart({
    clips: existing,
    sceneId: cloned.clip.id,
    desiredFrom: original.from + original.durationInFrames,
    durationInFrames: cloned.clip.durationInFrames,
  });

  const rebuilt = rebuildTrack({
    track: {
      ...location.track,
      clips: [...location.track.clips, cloned.clip],
    },
    targets: [
      ...existing.map((clip) => ({
        sceneId: clip.sceneId,
        from: clip.from,
      })),
      { sceneId: cloned.clip.id, from: validFrom },
    ],
  });

  return {
    manifest: {
      ...manifest,
      tracks: manifest.tracks.map((track, index) =>
        index === location.trackIndex ? rebuilt : track,
      ),
    },
    clipId: cloned.clip.id,
    idMap: cloned.idMap,
  };
}

/**
 * Allocate a unique track id.
 */
export function createUniqueTrackId({
  manifest,
  base = "track",
}: {
  manifest: VideoManifest;
  base?: string;
}): string {
  const existing = new Set(manifest.tracks.map((track) => track.id));
  if (!existing.has(base)) return base;
  let index = 2;
  while (existing.has(`${base}-${index}`)) {
    index += 1;
  }
  return `${base}-${index}`;
}

/**
 * Append an empty track to the manifest.
 */
export function addTrack({
  manifest,
  id,
  title,
  description,
}: {
  manifest: VideoManifest;
  id?: string;
  title?: string;
  description?: string;
}): VideoManifest {
  const trackId = id ?? createUniqueTrackId({ manifest });
  if (manifest.tracks.some((track) => track.id === trackId)) {
    throw new Error(`Track id "${trackId}" already exists`);
  }
  return {
    ...manifest,
    tracks: [
      ...manifest.tracks,
      {
        id: trackId,
        title: title ?? trackId,
        ...(description ? { description } : {}),
        clips: [],
      },
    ],
  };
}

/**
 * Update track metadata.
 */
export function updateTrack({
  manifest,
  trackId,
  title,
  description,
}: {
  manifest: VideoManifest;
  trackId: string;
  title?: string;
  description?: string | null;
}): VideoManifest {
  return {
    ...manifest,
    tracks: manifest.tracks.map((track) => {
      if (track.id !== trackId) return track;
      const next = { ...track };
      if (title != null) next.title = title;
      if (description === null) {
        delete next.description;
      } else if (description != null) {
        next.description = description;
      }
      return next;
    }),
  };
}

/**
 * Update scene metadata (title) on the matching clip.
 */
export function updateScene({
  manifest,
  sceneId,
  title,
}: {
  manifest: VideoManifest;
  sceneId: string;
  title?: string;
}): VideoManifest {
  const mapClips = (clips: Clip[]): Clip[] =>
    clips.map((clip) => {
      let next = clip;
      if (clip.id === sceneId) {
        next = { ...clip };
        if (title != null) next.title = title;
      }
      if (isSceneClip(next)) {
        return { ...next, tracks: mapTracks(next.tracks) };
      }
      return next;
    });

  const mapTracks = (tracks: Track[]): Track[] =>
    tracks.map((track) => ({
      ...track,
      clips: mapClips(track.clips),
    }));

  return {
    ...manifest,
    tracks: mapTracks(manifest.tracks),
  };
}

/**
 * Move an item from one index to another, returning a new array.
 */
export function moveIndex<T>({
  items,
  fromIndex,
  toIndex,
}: {
  items: T[];
  fromIndex: number;
  toIndex: number;
}): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items;
  }
  const next = [...items];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

/**
 * Target index for an equal-height list drag, based on pointer travel.
 */
export function targetIndexFromDelta({
  fromIndex,
  deltaY,
  itemHeight,
  count,
}: {
  fromIndex: number;
  deltaY: number;
  itemHeight: number;
  count: number;
}): number {
  if (count <= 0 || itemHeight <= 0) return 0;
  const steps = Math.round(deltaY / itemHeight);
  return Math.max(0, Math.min(count - 1, fromIndex + steps));
}

/**
 * Reorder tracks (render / paint order).
 */
export function reorderTracks({
  manifest,
  trackIds,
}: {
  manifest: VideoManifest;
  trackIds: string[];
}): VideoManifest {
  if (trackIds.length !== manifest.tracks.length) {
    throw new Error("trackIds must include every track exactly once");
  }
  const byId = new Map(manifest.tracks.map((track) => [track.id, track]));
  const next = trackIds.map((id) => {
    const track = byId.get(id);
    if (!track) throw new Error(`Unknown track "${id}"`);
    return track;
  });
  if (next.length !== manifest.tracks.length) {
    throw new Error("trackIds must include every track exactly once");
  }
  return { ...manifest, tracks: next };
}

/**
 * Copy live prop overrides onto the matching clips in a working manifest (recursive).
 */
export function applyScenePropOverrides({
  manifest,
  overrides,
}: {
  manifest: VideoManifest;
  overrides: Record<string, Record<string, unknown>>;
}): VideoManifest {
  const ids = Object.keys(overrides);
  if (ids.length === 0) return manifest;

  const mapClips = (clips: Clip[]): Clip[] =>
    clips.map((clip) => {
      const props = overrides[clip.id];
      const withProps = props ? { ...clip, props } : clip;
      if (isSceneClip(withProps)) {
        return { ...withProps, tracks: mapTracks(withProps.tracks) };
      }
      return withProps;
    });

  const mapTracks = (tracks: Track[]): Track[] =>
    tracks.map((track) => ({
      ...track,
      clips: mapClips(track.clips),
    }));

  return {
    ...manifest,
    tracks: mapTracks(manifest.tracks),
  };
}

/**
 * Clip props that differ between two manifests, keyed by clip id.
 */
export function diffScenePropOverrides({
  from,
  to,
}: {
  from: VideoManifest;
  to: VideoManifest;
}): Record<string, Record<string, unknown>> {
  const overrides: Record<string, Record<string, unknown>> = {};
  const fromById = new Map<string, Clip>();

  const index = (tracks: Track[]) => {
    for (const track of tracks) {
      for (const clip of track.clips) {
        fromById.set(clip.id, clip);
        if (isSceneClip(clip)) index(clip.tracks);
      }
    }
  };
  index(from.tracks);

  const walk = (tracks: Track[]) => {
    for (const track of tracks) {
      for (const clip of track.clips) {
        const previous = fromById.get(clip.id);
        if (
          JSON.stringify(previous?.props ?? {}) !==
          JSON.stringify(clip.props ?? {})
        ) {
          overrides[clip.id] = {
            ...((clip.props ?? {}) as Record<string, unknown>),
          };
        }
        if (isSceneClip(clip)) walk(clip.tracks);
      }
    }
  };
  walk(to.tracks);
  return overrides;
}

/**
 * Compare clip prop bags (and nested scene props) for studio dirty-state.
 */
function clipPropsEqual({ left, right }: { left: Clip; right: Clip }): boolean {
  if (
    JSON.stringify(left.props ?? {}) !== JSON.stringify(right.props ?? {})
  ) {
    return false;
  }
  if (isSceneClip(left) && isSceneClip(right)) {
    return tracksPropsEqual({ left: left.tracks, right: right.tracks });
  }
  return true;
}

/**
 * Compare props on every clip in two track lists (recursive).
 */
function tracksPropsEqual({
  left,
  right,
}: {
  left: Track[];
  right: Track[];
}): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    const leftClips = left[i].clips;
    const rightClips = right[i].clips;
    if (leftClips.length !== rightClips.length) return false;
    for (let j = 0; j < leftClips.length; j++) {
      if (!clipPropsEqual({ left: leftClips[j], right: rightClips[j] })) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Compare track structure including nested scene tracks (ignoring props).
 */
function tracksStructureEqual({
  left,
  right,
}: {
  left: Track[];
  right: Track[];
}): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    const a = left[i];
    const b = right[i];
    if (a.id !== b.id) return false;
    if ((a.title ?? "") !== (b.title ?? "")) return false;
    if ((a.description ?? "") !== (b.description ?? "")) return false;
    if (a.clips.length !== b.clips.length) return false;
    for (let j = 0; j < a.clips.length; j++) {
      const sa = a.clips[j];
      const sb = b.clips[j];
      if (sa.id !== sb.id) return false;
      if (sa.type !== sb.type) return false;
      if (sa.title !== sb.title) return false;
      if (sa.durationInFrames !== sb.durationInFrames) return false;
      if ((sa.gapBeforeFrames ?? 0) !== (sb.gapBeforeFrames ?? 0)) return false;
      if (isSceneClip(sa) && isSceneClip(sb)) {
        if (!tracksStructureEqual({ left: sa.tracks, right: sb.tracks })) {
          return false;
        }
      } else if (isSceneClip(sa) !== isSceneClip(sb)) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Compare two manifests for studio dirty-state (structure, titles, and scene props).
 */
export function studioManifestEqual({
  left,
  right,
}: {
  left: VideoManifest;
  right: VideoManifest;
}): boolean {
  if (left.slug !== right.slug) return false;
  if (left.fps !== right.fps) return false;
  if (left.title !== right.title) return false;
  if (!timelineStructureEqual({ left, right })) return false;
  return tracksPropsEqual({ left: left.tracks, right: right.tracks });
}

/**
 * Compare two manifests for structural timeline equality (ignoring props).
 * Includes nested scene tracks so step-in edits are not treated as no-ops.
 */
export function timelineStructureEqual({
  left,
  right,
}: {
  left: VideoManifest;
  right: VideoManifest;
}): boolean {
  if (!tracksStructureEqual({ left: left.tracks, right: right.tracks })) {
    return false;
  }
  const leftPlacements = scenePlacements(left);
  const rightPlacements = scenePlacements(right);
  if (leftPlacements.length !== rightPlacements.length) return false;
  for (let i = 0; i < leftPlacements.length; i++) {
    if (leftPlacements[i].from !== rightPlacements[i].from) return false;
    if (leftPlacements[i].trackId !== rightPlacements[i].trackId) return false;
  }
  return true;
}
