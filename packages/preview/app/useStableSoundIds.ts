import { useMemo, useRef } from "react";
import { isSoundOnlySource } from "./trackOrder";

type Lane = { trackId: string; clips: { component?: string }[] };

/**
 * Which tracks sit with the sound tracks. Once a track has been judged it
 * stays where it is, so dragging clips about never makes tracks jump: a
 * sound track emptied of its clips, or given a picture clip, keeps its row.
 * The memory is dropped when another video is opened.
 */
export function useStableSoundIds({
  lanes,
  sources,
  resetKey,
}: {
  lanes: Lane[];
  sources: Record<string, string>;
  resetKey: string;
}): Set<string> {
  const memory = useRef({ key: resetKey, judged: new Map<string, boolean>() });
  return useMemo(() => {
    if (memory.current.key !== resetKey) {
      memory.current = { key: resetKey, judged: new Map() };
    }
    const { judged } = memory.current;
    const present = new Set(lanes.map((lane) => lane.trackId));
    for (const id of [...judged.keys()]) if (!present.has(id)) judged.delete(id);

    const sound = new Set<string>();
    for (const lane of lanes) {
      const soundOnly =
        lane.clips.length > 0 &&
        lane.clips.every((clip) =>
          isSoundOnlySource({ source: sources[clip.component ?? ""] ?? "" }),
        );
      // Wait until every component's source has loaded before settling.
      const loaded =
        lane.clips.length > 0 &&
        lane.clips.every((clip) => sources[clip.component ?? ""] !== undefined);
      if (loaded && !judged.has(lane.trackId)) {
        judged.set(lane.trackId, soundOnly);
      }
      if (judged.get(lane.trackId) ?? soundOnly) sound.add(lane.trackId);
    }
    return sound;
  }, [lanes, sources, resetKey]);
}
