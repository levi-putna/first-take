import type { ComponentType } from "react";
import { AbsoluteFill } from "@levi-putna/storyboard-core";
import type {
  SceneClip,
  VideoManifest,
} from "@levi-putna/storyboard-schema";
import { TransitionSeries, type ComponentMap } from "./TransitionSeries.js";

/**
 * Assemble a full video from a validated manifest and component map.
 * Tracks are stacked: index 0 paints on the bottom.
 */
export function CompositionFromManifest({
  manifest,
  components,
  scenePropOverrides,
  ancestors = [],
}: {
  manifest: VideoManifest;
  components: ComponentMap;
  /** Live preview overrides keyed by clip id. */
  scenePropOverrides?: Record<string, Record<string, unknown>>;
  /** Ancestor scene clips when rendering a focused nest (prop cascade). */
  ancestors?: SceneClip[];
}) {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {manifest.tracks.map((track) => {
        const clips = track.clips.map((clip) => {
          const override = scenePropOverrides?.[clip.id];
          if (!override) return clip;
          return { ...clip, props: { ...clip.props, ...override } };
        });
        return (
          <TransitionSeries
            key={track.id}
            clips={clips}
            components={components}
            ancestors={ancestors}
            propOverrides={scenePropOverrides}
          />
        );
      })}
    </AbsoluteFill>
  );
}

export type { ComponentType };
