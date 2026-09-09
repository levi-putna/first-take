import type { ComponentType } from "react";
import {
  AbsoluteFill,
  SceneProvider,
  Sequence,
} from "@levi-putna/storyboard-core";
import {
  isComponentClip,
  isSceneClip,
  mergeClipProps,
  type Clip,
  type SceneClip,
} from "@levi-putna/storyboard-schema";

export type ComponentMap = Record<string, ComponentType<Record<string, unknown>>>;

type Placement = {
  clip: Clip;
  /** Local-from within the TransitionSeries (starts at 0). */
  from: number;
  durationInFrames: number;
};

/**
 * Compute sequence placements with gaps between clips.
 */
export function computeClipPlacements(clips: Clip[]): Placement[] {
  const placements: Placement[] = [];
  let cursor = 0;
  for (const clip of clips) {
    cursor += clip.gapBeforeFrames ?? 0;
    placements.push({
      clip,
      from: cursor,
      durationInFrames: clip.durationInFrames,
    });
    cursor += clip.durationInFrames;
  }
  return placements;
}

/**
 * @deprecated Use computeClipPlacements.
 */
export function computeScenePlacements(clips: Clip[]): Placement[] {
  return computeClipPlacements(clips);
}

/**
 * Render nested scene tracks inside a Sequence of the instance duration.
 */
function NestedSceneComposition({
  scene,
  components,
  ancestors,
  propOverrides,
}: {
  scene: SceneClip;
  components: ComponentMap;
  ancestors: SceneClip[];
  propOverrides?: Record<string, Record<string, unknown>>;
}) {
  const nextAncestors = [...ancestors, scene];
  return (
    <AbsoluteFill>
      {scene.tracks.map((track) => (
        <TransitionSeries
          key={track.id}
          clips={track.clips}
          components={components}
          ancestors={nextAncestors}
          propOverrides={propOverrides}
        />
      ))}
    </AbsoluteFill>
  );
}

/**
 * Play clips in order on one track. Fades and wipes belong in the components.
 */
export function TransitionSeries({
  clips,
  components,
  ancestors = [],
  propOverrides,
  /** @deprecated Use clips. */
  scenes,
}: {
  clips?: Clip[];
  components: ComponentMap;
  ancestors?: SceneClip[];
  propOverrides?: Record<string, Record<string, unknown>>;
  scenes?: Clip[];
}) {
  const list = clips ?? scenes ?? [];
  const placements = computeClipPlacements(list);

  return (
    <AbsoluteFill>
      {placements.map((placement) => {
        const { clip } = placement;
        const override = propOverrides?.[clip.id];

        if (isSceneClip(clip)) {
          return (
            <Sequence
              key={clip.id}
              from={placement.from}
              durationInFrames={placement.durationInFrames}
              name={clip.title}
            >
              <SceneProvider sceneId={clip.id}>
                <NestedSceneComposition
                  scene={
                    override ? { ...clip, props: { ...clip.props, ...override } } : clip
                  }
                  components={components}
                  ancestors={ancestors}
                  propOverrides={propOverrides}
                />
              </SceneProvider>
            </Sequence>
          );
        }

        if (!isComponentClip(clip)) {
          return null;
        }

        const Comp = components[clip.component];
        if (!Comp) {
          throw new Error(
            `Missing component for path "${clip.component}" (clip ${clip.id})`,
          );
        }

        const mergedProps = mergeClipProps({
          ancestors,
          clip,
          override,
        });

        return (
          <Sequence
            key={clip.id}
            from={placement.from}
            durationInFrames={placement.durationInFrames}
            name={clip.title}
          >
            <SceneProvider sceneId={clip.id}>
              <AbsoluteFill>
                <Comp {...mergedProps} />
              </AbsoluteFill>
            </SceneProvider>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
