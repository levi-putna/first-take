import {
  isSceneClip,
  type Clip,
  type VideoManifest,
} from "@levi-putna/storyboard-schema";
import { formatTimecode } from "./timecode";

export type ClipRef = {
  id: string;
  title: string;
  type: "component" | "scene";
  /** Component file, relative to video.json. */
  component?: string;
  track: string;
  /** Titles of the scenes this clip sits inside, outermost first. */
  inside: string[];
  startFrame: number;
  endFrame: number;
  start: string;
  end: string;
};

export type AgentContext = {
  /** False once the editor tab has been closed. */
  editorOpen: true;
  updatedAt: string;
  video: {
    file: string;
    title: string;
    fps: number;
    format: { id: string; width: number; height: number } | null;
  };
  playhead: { frame: number; time: string; inside: string[] };
  selected: Array<ClipRef & { props: Record<string, unknown> }>;
  /** Clips playing at the playhead, front layer first. */
  atPlayhead: ClipRef[];
};

export type IndexedClip = ClipRef & {
  clip: Clip;
  /** Ids of the scenes this clip sits inside, outermost first. */
  parentIds: string[];
};

/**
 * Every clip with its place in the whole video, not just in its own scene.
 */
export function indexClips({
  manifest,
}: {
  manifest: VideoManifest;
}): IndexedClip[] {
  const fps = manifest.fps;
  const found: IndexedClip[] = [];
  const walk = (
    tracks: VideoManifest["tracks"],
    offset: number,
    inside: string[],
    parentIds: string[],
  ) => {
    for (const track of tracks) {
      let cursor = 0;
      for (const clip of track.clips) {
        cursor += clip.gapBeforeFrames ?? 0;
        const startFrame = offset + cursor;
        const endFrame = startFrame + clip.durationInFrames;
        found.push({
          id: clip.id,
          title: clip.title,
          type: clip.type,
          ...(isSceneClip(clip) ? {} : { component: clip.component }),
          track: track.title ?? track.id,
          inside,
          startFrame,
          endFrame,
          start: formatTimecode({ frame: startFrame, fps }),
          end: formatTimecode({ frame: endFrame, fps }),
          clip,
          parentIds,
        });
        if (isSceneClip(clip)) {
          walk(clip.tracks, startFrame, [...inside, clip.title], [
            ...parentIds,
            clip.id,
          ]);
        }
        cursor += clip.durationInFrames;
      }
    }
  };
  walk(manifest.tracks, 0, [], []);
  return found;
}

/**
 * What the person is looking at, in terms an agent can act on.
 */
export function buildAgentContext({
  manifest,
  file,
  formatId,
  selection,
  focusStack,
  frame,
  now = new Date(),
}: {
  manifest: VideoManifest;
  file: string;
  formatId: string;
  selection: string[];
  /** Ids of the scenes stepped into, outermost first. */
  focusStack: string[];
  /** Playhead, counted from the start of the scene being edited. */
  frame: number;
  now?: Date;
}): AgentContext {
  const index = indexClips({ manifest });
  const byId = new Map(index.map((entry) => [entry.id, entry]));
  const focus = focusStack.length
    ? byId.get(focusStack[focusStack.length - 1]!)
    : undefined;
  const absolute = (focus?.startFrame ?? 0) + frame;
  const format = manifest.formats.find((entry) => entry.id === formatId);
  const strip = ({
    clip: _clip,
    parentIds: _parents,
    ...ref
  }: IndexedClip): ClipRef => ref;

  return {
    editorOpen: true,
    updatedAt: now.toISOString(),
    video: {
      file,
      title: manifest.title,
      fps: manifest.fps,
      format: format
        ? { id: format.id, width: format.width, height: format.height }
        : null,
    },
    playhead: {
      frame: absolute,
      time: formatTimecode({ frame: absolute, fps: manifest.fps }),
      inside: focus ? [...focus.inside, focus.title] : [],
    },
    selected: selection.flatMap((id) => {
      const entry = byId.get(id);
      if (!entry) return [];
      return [{ ...strip(entry), props: entry.clip.props ?? {} }];
    }),
    // Later tracks paint on top in the file; show the front layer first.
    atPlayhead: index
      .filter(
        (entry) =>
          entry.type === "component" &&
          entry.startFrame <= absolute &&
          absolute < entry.endFrame,
      )
      .map(strip),
  };
}

const MAX_PROPS_CHARS = 1500;

/**
 * The same context as text to paste into a chat with an agent.
 */
export function formatForAgent({ context }: { context: AgentContext }): string {
  const { video, playhead, selected, atPlayhead } = context;
  const where = (clip: ClipRef) =>
    `${clip.start}–${clip.end} (frames ${clip.startFrame}–${clip.endFrame}) on track "${clip.track}"` +
    (clip.inside.length ? ` inside ${clip.inside.map((t) => `"${t}"`).join(" > ")}` : "");
  const lines = [
    `First Take: ${video.file} (“${video.title}”, ${video.fps} fps${
      video.format ? `, ${video.format.id} ${video.format.width}×${video.format.height}` : ""
    })`,
    `Playhead: ${playhead.time} (frame ${playhead.frame})${
      playhead.inside.length
        ? ` inside ${playhead.inside.map((t) => `"${t}"`).join(" > ")}`
        : ""
    }`,
  ];
  if (selected.length === 0) lines.push("Selected: nothing");
  for (const clip of selected) {
    lines.push(
      `Selected ${clip.type}: “${clip.title}” (id ${clip.id})${
        clip.component ? `, file ${clip.component}` : ""
      }`,
      `  ${where(clip)}`,
    );
    const props = JSON.stringify(clip.props, null, 2);
    if (props !== "{}") {
      lines.push(
        `  props: ${
          props.length > MAX_PROPS_CHARS
            ? `${props.slice(0, MAX_PROPS_CHARS)}… (cut short)`
            : props
        }`,
      );
    }
  }
  const others = atPlayhead.filter(
    (clip) => !selected.some((chosen) => chosen.id === clip.id),
  );
  if (others.length > 0) {
    lines.push("Also playing at the playhead:");
    for (const clip of others) {
      lines.push(`  “${clip.title}” (id ${clip.id}), file ${clip.component}`);
    }
  }
  return lines.join("\n");
}
