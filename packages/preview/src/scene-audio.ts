import fs from "node:fs";
import {
  mergeClipProps,
  resolveComponentPath,
  walkClips,
  type VideoManifest,
} from "@levi-putna/storyboard-schema";
import {
  clipsFromComponentSource,
  clipsFromSceneProps,
  mergeSceneAudioClips,
  type SceneAudioClip,
} from "../app/sceneAudioParse.js";

export type { SceneAudioClip } from "../app/sceneAudioParse.js";
export {
  clipsFromComponentSource,
  clipsFromSceneProps,
  collectAudioPathsFromValue,
  mergeSceneAudioClips,
  normaliseAssetSrc,
} from "../app/sceneAudioParse.js";

/**
 * Per-clip audio sources from resolved props plus the component source.
 */
export function listSceneAudioSources({
  manifest,
  manifestPath,
}: {
  manifest: VideoManifest;
  manifestPath: string;
}): Record<string, SceneAudioClip[]> {
  const scenes: Record<string, SceneAudioClip[]> = {};
  walkClips({
    tracks: manifest.tracks,
    visit: ({ clip, ancestors }) => {
      if (clip.type !== "component") return;
      const resolved = mergeClipProps({ ancestors, clip });
      const clips: SceneAudioClip[] = [
        ...clipsFromSceneProps({ props: resolved }),
      ];
      const componentPath = resolveComponentPath({
        manifestPath,
        componentPath: clip.component,
      });
      if (fs.existsSync(componentPath)) {
        const source = fs.readFileSync(componentPath, "utf8");
        clips.push(
          ...clipsFromComponentSource({
            source,
            props: resolved,
          }),
        );
      }
      scenes[clip.id] = mergeSceneAudioClips({ clips });
    },
  });
  return scenes;
}
