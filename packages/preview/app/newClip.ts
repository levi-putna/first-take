import {
  isComponentClip,
  listAllClips,
  type ComponentClip,
  type VideoManifest,
} from "@levi-putna/storyboard-schema";
import { createUniqueClipId } from "./timelineEdit";

const DEFAULT_SECONDS = 3;

/**
 * A readable name for a component file: "src/scenes/02-TitleCard.tsx" is
 * "Title card".
 */
export function componentName({ path }: { path: string }): string {
  const file = path.split("/").pop() ?? path;
  const words = file
    .replace(/\.(tsx|jsx)$/, "")
    .replace(/^\d+[-_ ]*/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .trim()
    .toLowerCase();
  return words ? words[0]!.toUpperCase() + words.slice(1) : file;
}

/**
 * A new clip for a component. If the video already uses it, its shortest use
 * supplies the length and props, so the new clip looks right straight away.
 */
export function clipForComponent({
  manifest,
  path,
}: {
  manifest: VideoManifest;
  path: string;
}): { clip: ComponentClip; uses: number } {
  const all = listAllClips(manifest);
  const same = all.filter(
    (clip): clip is ComponentClip =>
      isComponentClip(clip) && clip.component === path,
  );
  const template = [...same].sort(
    (a, b) => a.durationInFrames - b.durationInFrames,
  )[0];
  const title = componentName({ path });
  const clip: ComponentClip = {
    id: createUniqueClipId({
      usedIds: new Set(all.map((entry) => entry.id)),
      base: title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "clip",
    }),
    title,
    type: "component",
    component: path,
    durationInFrames:
      template?.durationInFrames ??
      Math.round(manifest.fps * DEFAULT_SECONDS),
    gapBeforeFrames: 0,
    ...(template?.props ? { props: structuredClone(template.props) } : {}),
  };
  return { clip, uses: same.length };
}
