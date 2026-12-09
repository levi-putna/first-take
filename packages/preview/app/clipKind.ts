import type { Clip, VideoManifest } from "@levi-putna/storyboard-schema";
import { isSoundOnlySource } from "./trackOrder";

/** What a timeline clip mostly shows, used for its icon and colour. */
export type ClipKind = "scene" | "video" | "audio" | "image" | "component";

export const CLIP_KIND_LABELS: Record<ClipKind, string> = {
  scene: "Scene",
  video: "Video",
  audio: "Audio",
  image: "Image",
  component: "Component",
};

/**
 * Guess a clip's kind from the media tags in its component source.
 */
export function clipKind({
  type,
  source = "",
  hasAudio,
}: {
  type: "component" | "scene";
  source?: string;
  hasAudio: boolean;
}): ClipKind {
  if (type === "scene") return "scene";
  if (/<(Video|OffthreadVideo|video)[\s/>]/.test(source)) return "video";
  // A component with sound and a picture is still a picture clip.
  if (hasAudio && (!source || isSoundOnlySource({ source }))) return "audio";
  if (/<(Img|img)[\s/>]/.test(source)) return "image";
  return "component";
}

/**
 * Give a clip (and everything nested in it) throwaway ids, so audio it
 * registers while being previewed is not mistaken for the real clip.
 */
function withPreviewIds(clip: Clip): Clip {
  const id = `hover:${clip.id}`;
  if (clip.type !== "scene") return { ...clip, id };
  return {
    ...clip,
    id,
    tracks: clip.tracks.map((track) => ({
      ...track,
      clips: track.clips.map(withPreviewIds),
    })),
  };
}

/**
 * A one-clip video starting at frame 0, for previewing that clip alone.
 */
export function singleClipManifest({
  manifest,
  clip,
}: {
  manifest: VideoManifest;
  clip: Clip;
}): VideoManifest {
  return {
    ...manifest,
    tracks: [
      {
        id: "hover",
        clips: [{ ...withPreviewIds(clip), gapBeforeFrames: 0 }],
      },
    ],
  };
}
