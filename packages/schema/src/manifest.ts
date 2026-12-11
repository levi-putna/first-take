import { z } from "zod";

/**
 * Aspect-ratio format used for a single render pass.
 */
export const formatSchema = z.object({
  id: z.string().min(1),
  aspectRatio: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

/**
 * Leaf clip: one React component module with timing and props.
 */
export const componentClipSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  type: z.literal("component"),
  component: z.string().min(1),
  props: z.record(z.unknown()).optional(),
  durationInFrames: z.number().int().positive(),
  /** Empty frames on this track before the clip starts. */
  gapBeforeFrames: z.number().int().nonnegative().default(0),
});

export type ComponentClip = z.infer<typeof componentClipSchema>;

export type SceneClip = {
  id: string;
  title: string;
  type: "scene";
  props?: Record<string, unknown>;
  durationInFrames: number;
  gapBeforeFrames: number;
  tracks: Track[];
};

export type Clip = ComponentClip | SceneClip;

export type Track = {
  id: string;
  title?: string;
  description?: string;
  clips: Clip[];
};

const clipBaseObject = {
  id: z.string().min(1),
  title: z.string().min(1),
  props: z.record(z.unknown()).optional(),
  durationInFrames: z.number().int().positive(),
  gapBeforeFrames: z.number().int().nonnegative().default(0),
};

/**
 * Nested scene clip: a timeline of tracks you can step into.
 */
export const sceneClipSchema: z.ZodType<SceneClip, z.ZodTypeDef, unknown> =
  z.lazy(() =>
    z.object({
      ...clipBaseObject,
      type: z.literal("scene"),
      tracks: z.array(trackSchema),
    }),
  ) as z.ZodType<SceneClip, z.ZodTypeDef, unknown>;

/**
 * Anything on a track: a component leaf or a nested scene.
 */
export const clipSchema: z.ZodType<Clip, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.union([componentClipSchema, sceneClipSchema]),
) as z.ZodType<Clip, z.ZodTypeDef, unknown>;

/**
 * One stacked timeline lane. Track 0 paints on the bottom.
 */
export const trackSchema: z.ZodType<Track, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    title: z.string().min(1).optional(),
    /** Optional preview note for the lane (details view, when the track is in focus). */
    description: z.string().min(1).optional(),
    clips: z.array(clipSchema),
  }),
) as z.ZodType<Track, z.ZodTypeDef, unknown>;

/**
 * Root video.json manifest (schemaVersion 4).
 */
export const videoManifestSchema = z.object({
  schemaVersion: z.literal(4),
  slug: z.string().min(1),
  title: z.string().min(1),
  /** Heading the video is listed under in the studio. Blank or absent: no heading. */
  group: z.string().optional(),
  fps: z.number().positive().default(30),
  formats: z.array(formatSchema).min(1),
  assetsRoot: z.string().default("."),
  tracks: z.array(trackSchema).min(1),
});

export type Format = z.infer<typeof formatSchema>;
export type VideoManifest = z.infer<typeof videoManifestSchema>;

/**
 * True when the clip is a leaf component.
 */
export function isComponentClip(clip: Clip): clip is ComponentClip {
  return clip.type === "component";
}

/**
 * True when the clip is a nested scene timeline.
 */
export function isSceneClip(clip: Clip): clip is SceneClip {
  return clip.type === "scene";
}

/**
 * @deprecated Use ComponentClip. Kept as an alias during the v4 rename.
 */
export type Scene = ComponentClip;

/**
 * @deprecated Use clipSchema / componentClipSchema. Kept as an alias during the v4 rename.
 */
export const sceneSchema = componentClipSchema;
