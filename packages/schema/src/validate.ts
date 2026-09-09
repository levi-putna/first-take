import fs from "node:fs";
import { videoManifestSchema, type VideoManifest } from "./manifest.js";
import {
  listClips,
  validateSceneDurations,
  validateUniqueClipIds,
} from "./duration.js";
import { assertAssetsExist, clipHasScenesKey } from "./assets.js";

export type ValidateVideoResult =
  | { ok: true; manifest: VideoManifest }
  | { ok: false; errors: string[] };

/**
 * Detect legacy schema versions and removed fields in raw JSON.
 */
function legacyManifestErrors(raw: unknown): string[] {
  const errors: string[] = [];
  if (typeof raw !== "object" || raw === null) return errors;

  const root = raw as Record<string, unknown>;
  if (root.schemaVersion === 2) {
    errors.push(
      'schemaVersion 2 is no longer supported. Bump to 4, rename tracks[].scenes to tracks[].clips, set type: "component", and remove transitionIn. Use overlapping tracks and in-scene fades instead.',
    );
  }
  if (root.schemaVersion === 3) {
    errors.push(
      'schemaVersion 3 is no longer supported. Bump to 4: rename tracks[].scenes to tracks[].clips, replace visualType with type ("component" or "scene"), and drop visualType.',
    );
  }

  if (clipHasScenesKey(root.tracks)) {
    errors.push(
      'tracks[].scenes was renamed to tracks[].clips in schemaVersion 4. Nested scenes use type: "scene" with their own tracks.',
    );
  }

  const walk = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    const record = value as Record<string, unknown>;
    if ("transitionIn" in record) {
      errors.push(
        `Clip "${String(record.id ?? "?")}" has transitionIn, which was removed in schemaVersion 3. Use overlapping tracks and fade motion inside the component.`,
      );
    }
    if ("visualType" in record) {
      errors.push(
        `Clip "${String(record.id ?? "?")}" has visualType, which was replaced by type in schemaVersion 4 (use "component" or "scene").`,
      );
    }
    for (const item of Object.values(record)) walk(item);
  };
  walk(root.tracks);

  return errors;
}

/**
 * Parse and validate a video.json file (schema, optional assets).
 */
export function validateVideoFile({
  manifestPath,
  checkAssets = true,
}: {
  manifestPath: string;
  checkAssets?: boolean;
}): ValidateVideoResult {
  const errors: string[] = [];

  if (!fs.existsSync(manifestPath)) {
    return { ok: false, errors: [`File not found: ${manifestPath}`] };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (err) {
    return {
      ok: false,
      errors: [`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  errors.push(...legacyManifestErrors(raw));
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const parsed = videoManifestSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    return { ok: false, errors };
  }

  const manifest = parsed.data;
  errors.push(...validateUniqueClipIds(manifest));
  errors.push(...validateSceneDurations(manifest));

  if (!manifest.tracks.some((track) => track.clips.length > 0)) {
    errors.push("At least one track must contain a clip");
  }

  if (checkAssets) {
    errors.push(...assertAssetsExist({ manifest, manifestPath }));
  }

  // Ensure every root clip is a supported type (component or scene).
  for (const clip of listClips(manifest)) {
    if (clip.type !== "component" && clip.type !== "scene") {
      errors.push(`Clip "${(clip as { id: string }).id}" has unsupported type`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, manifest };
}

/**
 * Parse a raw object as a VideoManifest (throws on failure).
 */
export function parseVideoManifest(raw: unknown): VideoManifest {
  return videoManifestSchema.parse(raw);
}
