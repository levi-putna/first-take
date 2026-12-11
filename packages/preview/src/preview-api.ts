import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import {
  formatSchema,
  isSceneClip,
  listAllClips,
  validateUniqueClipIds,
  validateSceneDurations,
  validateVideoFile,
  videoManifestSchema,
  type Clip,
  type VideoManifest,
} from "@levi-putna/storyboard-schema";
import { sameManifestPath, type PreviewProject } from "./discover-projects.js";
import { readNotes, writeAgentContext, writeNotes } from "./agent-files.js";
import { listSceneAudioSources } from "./scene-audio.js";
import { tryServeAsset } from "./serve-assets.js";
import { importAsset, listAssets } from "./asset-library.js";
import {
  loadProjectState,
  readComponentSources,
  listComponentFiles,
  readRevision,
  writeFileAtomic,
} from "./project-state.js";
import { isLocalHost, writeRefusal } from "./request-guard.js";

/**
 * Mutable preview process: the open video, its assets, and neighbour list.
 */
export type PreviewSession = {
  getManifestPath: () => string;
  getAssetsRoot: () => string;
  /** Folder an agent works from; holds `.first-take/context.json`. */
  getContextRoot: () => string;
  listProjects: () => PreviewProject[];
  openProject: (params: { manifestPath: string }) =>
    | { ok: true }
    | { ok: false; errors: string[] };
  /** Where "New video" puts folders, relative to the context root. */
  newVideoFolder: () => string;
  /** Scaffold a starter video; it is not opened until `openProject`. */
  createProject: (params: { title: string }) =>
    | { ok: true; manifestPath: string }
    | { ok: false; errors: string[] };
  /** Push the file to open studios straight after the API writes it. */
  refresh?: () => void;
};

/**
 * Read a JSON request body from a Node IncomingMessage.
 */
async function readJsonBody({
  req,
}: {
  req: IncomingMessage;
}): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) return {};
  return JSON.parse(raw) as unknown;
}

/**
 * Write a JSON HTTP response.
 */
function sendJson({
  res,
  status,
  body,
}: {
  res: ServerResponse;
  status: number;
  body: unknown;
}): void {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(payload);
}

/**
 * Append a format to video.json without rewriting Zod defaults onto disk.
 */
function appendFormatToManifestFile({
  manifestPath,
  format,
}: {
  manifestPath: string;
  format: { id: string; aspectRatio: string; width: number; height: number };
}): { ok: true } | { ok: false; errors: string[] } {
  const parsedFormat = formatSchema.safeParse(format);
  if (!parsedFormat.success) {
    return {
      ok: false,
      errors: parsedFormat.error.issues.map(
        (issue) => `${issue.path.join(".") || "format"}: ${issue.message}`,
      ),
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as unknown;
  } catch (err) {
    return {
      ok: false,
      errors: [`Could not read video.json: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  if (!raw || typeof raw !== "object") {
    return { ok: false, errors: ["video.json must be an object"] };
  }

  const file = raw as { formats?: unknown };
  if (!Array.isArray(file.formats)) {
    return { ok: false, errors: ["video.json is missing a formats array"] };
  }

  const nextFormat = parsedFormat.data;
  const duplicate = file.formats.some(
    (entry) =>
      entry &&
      typeof entry === "object" &&
      "id" in entry &&
      (entry as { id: unknown }).id === nextFormat.id,
  );
  if (duplicate) {
    return { ok: false, errors: [`Format id "${nextFormat.id}" already exists`] };
  }

  const next = {
    ...file,
    formats: [...file.formats, nextFormat],
  };
  const validated = videoManifestSchema.safeParse(next);
  if (!validated.success) {
    return {
      ok: false,
      errors: validated.error.issues.map(
        (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      ),
    };
  }

  writeFileAtomic({
    filePath: manifestPath,
    contents: `${JSON.stringify(next, null, 2)}
`,
  });
  return { ok: true };
}

/**
 * Remove a format from video.json, keeping at least one format on disk.
 */
export function removeFormatFromManifestFile({
  manifestPath,
  formatId,
}: {
  manifestPath: string;
  formatId: string;
}): { ok: true } | { ok: false; errors: string[] } {
  if (!formatId) {
    return { ok: false, errors: ["formatId is required"] };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as unknown;
  } catch (err) {
    return {
      ok: false,
      errors: [`Could not read video.json: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  if (!raw || typeof raw !== "object") {
    return { ok: false, errors: ["video.json must be an object"] };
  }

  const file = raw as { formats?: unknown };
  if (!Array.isArray(file.formats)) {
    return { ok: false, errors: ["video.json is missing a formats array"] };
  }

  if (file.formats.length <= 1) {
    return { ok: false, errors: ["At least one aspect ratio is required"] };
  }

  const nextFormats = file.formats.filter((entry) => {
    if (!entry || typeof entry !== "object" || !("id" in entry)) return true;
    return (entry as { id: unknown }).id !== formatId;
  });

  if (nextFormats.length === file.formats.length) {
    return { ok: false, errors: [`Format id "${formatId}" was not found`] };
  }

  if (nextFormats.length < 1) {
    return { ok: false, errors: ["At least one aspect ratio is required"] };
  }

  const next = {
    ...file,
    formats: nextFormats,
  };
  const validated = videoManifestSchema.safeParse(next);
  if (!validated.success) {
    return {
      ok: false,
      errors: validated.error.issues.map(
        (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      ),
    };
  }

  writeFileAtomic({
    filePath: manifestPath,
    contents: `${JSON.stringify(next, null, 2)}
`,
  });
  return { ok: true };
}

/**
 * Return a non-array object, or null when the value is not that shape.
 */
function asPlainObject({
  value,
}: {
  value: unknown;
}): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/**
 * Clone scene props through JSON so only serialisable values are written.
 */
function cloneJsonProps({
  sceneId,
  props,
}: {
  sceneId: string;
  props: unknown;
}): { ok: true; props: Record<string, unknown> } | { ok: false; error: string } {
  if (!asPlainObject({ value: props })) {
    return {
      ok: false,
      error: `Props for scene "${sceneId}" must be a JSON object`,
    };
  }
  try {
    const cloned = asPlainObject({
      value: JSON.parse(JSON.stringify(props)) as unknown,
    });
    if (!cloned) {
      return {
        ok: false,
        error: `Props for scene "${sceneId}" must be a JSON object`,
      };
    }
    return { ok: true, props: cloned };
  } catch {
    return {
      ok: false,
      error: `Props for scene "${sceneId}" are not JSON-serialisable`,
    };
  }
}

/**
 * Merge a draft clip onto its on-disk object without injecting Zod defaults.
 */
function mergeClipOnDisk({
  fileClip,
  draftClip,
  propOverride,
  clipFiles,
  propOverrides,
}: {
  fileClip: Record<string, unknown>;
  draftClip: Clip;
  propOverride?: Record<string, unknown>;
  clipFiles: Map<string, Record<string, unknown>>;
  propOverrides: Map<string, Record<string, unknown>>;
}): Record<string, unknown> {
  const next: Record<string, unknown> = { ...fileClip };
  next.type = draftClip.type;
  next.durationInFrames = draftClip.durationInFrames;

  if (draftClip.title) {
    next.title = draftClip.title;
  }

  const gap = draftClip.gapBeforeFrames ?? 0;
  if (gap > 0) {
    next.gapBeforeFrames = gap;
  } else if ("gapBeforeFrames" in fileClip) {
    delete next.gapBeforeFrames;
  }

  if (propOverride) {
    next.props = propOverride;
  }

  if (isSceneClip(draftClip)) {
    const fileInnerTracks = indexFileTracks({
      tracks: Array.isArray(fileClip.tracks) ? fileClip.tracks : [],
    });
    next.tracks = draftClip.tracks.map((draftTrack) =>
      mergeTrackOnDisk({
        fileTrack: fileInnerTracks.get(draftTrack.id),
        draftTrack,
        clipFiles,
        propOverrides,
      }),
    );
    delete next.component;
  } else {
    next.component = draftClip.component;
    delete next.tracks;
  }

  return next;
}

/**
 * Index on-disk tracks by id.
 */
function indexFileTracks({
  tracks,
}: {
  tracks: unknown[];
}): Map<string, Record<string, unknown>> {
  const map = new Map<string, Record<string, unknown>>();
  for (const track of tracks) {
    const entry = asPlainObject({ value: track });
    if (!entry || typeof entry.id !== "string") continue;
    map.set(entry.id, entry);
  }
  return map;
}

/**
 * Collect every on-disk clip object by id (recursive).
 */
function indexFileClips({
  tracks,
  into,
}: {
  tracks: unknown[];
  into: Map<string, Record<string, unknown>>;
}): void {
  for (const track of tracks) {
    const entry = asPlainObject({ value: track });
    if (!entry) continue;
    const clips = Array.isArray(entry.clips)
      ? entry.clips
      : Array.isArray(entry.scenes)
        ? entry.scenes
        : [];
    for (const clip of clips) {
      const clipEntry = asPlainObject({ value: clip });
      if (!clipEntry || typeof clipEntry.id !== "string") continue;
      into.set(clipEntry.id, clipEntry);
      if (Array.isArray(clipEntry.tracks)) {
        indexFileClips({ tracks: clipEntry.tracks, into });
      }
    }
  }
}

/**
 * Merge a draft track onto disk, rebuilding clip membership and order.
 */
function mergeTrackOnDisk({
  fileTrack,
  draftTrack,
  clipFiles,
  propOverrides,
}: {
  fileTrack?: Record<string, unknown>;
  draftTrack: VideoManifest["tracks"][number];
  clipFiles: Map<string, Record<string, unknown>>;
  propOverrides: Map<string, Record<string, unknown>>;
}): Record<string, unknown> {
  const next: Record<string, unknown> = fileTrack
    ? { ...fileTrack }
    : { id: draftTrack.id };

  if (draftTrack.title) {
    next.title = draftTrack.title;
  } else if ("title" in next) {
    delete next.title;
  }

  if (draftTrack.description) {
    next.description = draftTrack.description;
  } else if ("description" in next) {
    delete next.description;
  }

  const clips = draftTrack.clips.map((draftClip) => {
    const fileClip = clipFiles.get(draftClip.id);
    if (!fileClip) {
      if (isSceneClip(draftClip)) {
        return {
          id: draftClip.id,
          title: draftClip.title,
          type: "scene",
          durationInFrames: draftClip.durationInFrames,
          ...(draftClip.gapBeforeFrames
            ? { gapBeforeFrames: draftClip.gapBeforeFrames }
            : {}),
          ...(propOverrides.get(draftClip.id) ?? draftClip.props
            ? {
                props:
                  propOverrides.get(draftClip.id) ?? draftClip.props ?? {},
              }
            : {}),
          tracks: draftClip.tracks.map((inner) =>
            mergeTrackOnDisk({
              draftTrack: inner,
              clipFiles,
              propOverrides,
            }),
          ),
        };
      }
      return {
        id: draftClip.id,
        title: draftClip.title,
        type: "component",
        component: draftClip.component,
        durationInFrames: draftClip.durationInFrames,
        ...(draftClip.gapBeforeFrames
          ? { gapBeforeFrames: draftClip.gapBeforeFrames }
          : {}),
        ...(propOverrides.get(draftClip.id) ?? draftClip.props
          ? {
              props: propOverrides.get(draftClip.id) ?? draftClip.props ?? {},
            }
          : {}),
      };
    }
    return mergeClipOnDisk({
      fileClip,
      draftClip,
      propOverride: propOverrides.get(draftClip.id),
      clipFiles,
      propOverrides,
    });
  });

  next.clips = clips;
  delete next.scenes;
  return next;
}

/**
 * Persist timeline structure and optional prop overrides to video.json.
 */
export function saveStudioChangesToManifestFile({
  manifestPath,
  timeline,
  overrides = {},
}: {
  manifestPath: string;
  timeline?: VideoManifest;
  overrides?: Record<string, unknown>;
}): { ok: true } | { ok: false; errors: string[] } {
  const hasOverrides = Object.keys(overrides).length > 0;
  if (!timeline && !hasOverrides) {
    return { ok: false, errors: ["No changes to save"] };
  }

  const propOverrides = new Map<string, Record<string, unknown>>();
  for (const sceneId of Object.keys(overrides)) {
    const cloned = cloneJsonProps({ sceneId, props: overrides[sceneId] });
    if (!cloned.ok) return { ok: false, errors: [cloned.error] };
    propOverrides.set(sceneId, cloned.props);
  }

  if (timeline) {
    const parsed = videoManifestSchema.safeParse(timeline);
    if (!parsed.success) {
      return {
        ok: false,
        errors: parsed.error.issues.map(
          (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
        ),
      };
    }
    const errors = [
      ...validateUniqueClipIds(parsed.data),
      ...validateSceneDurations(parsed.data),
    ];
    if (!parsed.data.tracks.some((track) => track.clips.length > 0)) {
      errors.push("At least one track must contain a clip");
    }
    if (errors.length > 0) {
      return { ok: false, errors };
    }
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as unknown;
  } catch (err) {
    return {
      ok: false,
      errors: [
        `Could not read video.json: ${err instanceof Error ? err.message : String(err)}`,
      ],
    };
  }

  if (!asPlainObject({ value: raw })) {
    return { ok: false, errors: ["video.json must be an object"] };
  }

  const file = raw as { tracks?: unknown };
  if (!Array.isArray(file.tracks)) {
    return { ok: false, errors: ["video.json is missing a tracks array"] };
  }

  const clipFiles = new Map<string, Record<string, unknown>>();
  indexFileClips({ tracks: file.tracks, into: clipFiles });

  if (!timeline) {
    return saveScenePropsToManifestFile({ manifestPath, overrides });
  }

  const fileTracks = new Map<string, Record<string, unknown>>();
  for (const track of file.tracks) {
    const entry = asPlainObject({ value: track });
    if (!entry || typeof entry.id !== "string") continue;
    fileTracks.set(entry.id, entry);
  }

  try {
    const nextTracks = timeline.tracks.map((draftTrack) =>
      mergeTrackOnDisk({
        fileTrack: fileTracks.get(draftTrack.id),
        draftTrack,
        clipFiles,
        propOverrides,
      }),
    );

    for (const sceneId of propOverrides.keys()) {
      if (!listAllClips(timeline).some((clip) => clip.id === sceneId)) {
        return { ok: false, errors: [`Unknown scene id "${sceneId}"`] };
      }
    }

    const next = {
      ...file,
      title: timeline.title,
      tracks: nextTracks,
    };
    const validated = videoManifestSchema.safeParse(next);
    if (!validated.success) {
      return {
        ok: false,
        errors: validated.error.issues.map(
          (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
        ),
      };
    }

    writeFileAtomic({
    filePath: manifestPath,
    contents: `${JSON.stringify(next, null, 2)}
`,
  });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }
}

/**
 * Replace scene props in video.json without rewriting Zod defaults onto disk.
 */
export function saveScenePropsToManifestFile({
  manifestPath,
  overrides,
}: {
  manifestPath: string;
  overrides: Record<string, unknown>;
}): { ok: true } | { ok: false; errors: string[] } {
  const sceneIds = Object.keys(overrides);
  if (sceneIds.length === 0) {
    return { ok: false, errors: ["No prop changes to save"] };
  }

  const nextProps = new Map<string, Record<string, unknown>>();
  for (const sceneId of sceneIds) {
    const cloned = cloneJsonProps({ sceneId, props: overrides[sceneId] });
    if (!cloned.ok) return { ok: false, errors: [cloned.error] };
    nextProps.set(sceneId, cloned.props);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as unknown;
  } catch (err) {
    return {
      ok: false,
      errors: [
        `Could not read video.json: ${err instanceof Error ? err.message : String(err)}`,
      ],
    };
  }

  if (!asPlainObject({ value: raw })) {
    return { ok: false, errors: ["video.json must be an object"] };
  }

  const file = raw as { tracks?: unknown };
  if (!Array.isArray(file.tracks)) {
    return { ok: false, errors: ["video.json is missing a tracks array"] };
  }

  const remaining = new Set(sceneIds);

  const mapTracks = (tracks: unknown[]): unknown[] =>
    tracks.map((track: unknown) => {
      const entry = asPlainObject({ value: track });
      if (!entry) return track;
      const list = Array.isArray(entry.clips)
        ? entry.clips
        : Array.isArray(entry.scenes)
          ? entry.scenes
          : null;
      if (!list) return track;
      const clips = list.map((scene: unknown) => {
        const sceneEntry = asPlainObject({ value: scene });
        if (!sceneEntry || typeof sceneEntry.id !== "string") {
          return scene;
        }
        let nextClip: Record<string, unknown> = sceneEntry;
        const props = nextProps.get(sceneEntry.id);
        if (props) {
          remaining.delete(sceneEntry.id);
          nextClip = { ...sceneEntry, props };
        }
        if (Array.isArray(nextClip.tracks)) {
          nextClip = { ...nextClip, tracks: mapTracks(nextClip.tracks) };
        }
        return nextClip;
      });
      const nextEntry: Record<string, unknown> = { ...entry, clips };
      delete nextEntry.scenes;
      return nextEntry;
    });

  const nextTracks = mapTracks(file.tracks);

  if (remaining.size > 0) {
    return {
      ok: false,
      errors: [...remaining].map((id) => `Unknown scene id "${id}"`),
    };
  }

  const next = {
    ...file,
    tracks: nextTracks,
  };
  const validated = videoManifestSchema.safeParse(next);
  if (!validated.success) {
    return {
      ok: false,
      errors: validated.error.issues.map(
        (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      ),
    };
  }

  writeFileAtomic({
    filePath: manifestPath,
    contents: `${JSON.stringify(next, null, 2)}
`,
  });
  return { ok: true };
}

/**
 * Validate a studio save and refuse it when video.json has moved on since the
 * studio last read it.
 */
export function saveFromStudio({
  manifestPath,
  timeline,
  overrides,
  baseRevision,
  requireTimeline = false,
}: {
  manifestPath: string;
  timeline?: unknown;
  overrides?: unknown;
  baseRevision?: unknown;
  requireTimeline?: boolean;
}):
  | { ok: true; revision: string }
  | { ok: false; errors: string[]; conflict?: boolean } {
  if (
    typeof baseRevision === "string" &&
    baseRevision !== readRevision({ filePath: manifestPath })
  ) {
    return {
      ok: false,
      conflict: true,
      errors: ["video.json changed on disk"],
    };
  }

  let parsedTimeline: VideoManifest | undefined;
  if (timeline || requireTimeline) {
    const parsed = videoManifestSchema.safeParse(timeline);
    if (!parsed.success) {
      return {
        ok: false,
        errors: parsed.error.issues.map(
          (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
        ),
      };
    }
    parsedTimeline = parsed.data;
  }

  const result = saveStudioChangesToManifestFile({
    manifestPath,
    timeline: parsedTimeline,
    overrides: asPlainObject({ value: overrides }) ?? {},
  });
  if (!result.ok) return result;
  return { ok: true, revision: readRevision({ filePath: manifestPath }) };
}

/**
 * Pathname without query string.
 */
function requestPathname({ req }: { req: IncomingMessage }): string {
  const url = req.url ?? "/";
  return url.split("?")[0] ?? "/";
}

/**
 * Vite middleware: studio APIs plus assets from the currently open video.
 */
export function previewApiPlugin({
  session,
}: {
  session: PreviewSession;
}): Plugin {
  return {
    name: "storyboard-preview-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = requestPathname({ req });
        const method = req.method ?? "GET";

        if (!isLocalHost({ host: req.headers.host })) {
          sendJson({
            res,
            status: 403,
            body: { ok: false, errors: ["Open the studio on localhost"] },
          });
          return;
        }
        if (method !== "GET" && pathname.startsWith("/__storyboard/")) {
          const refusal = writeRefusal({
            headers: req.headers,
            // The one route that takes a file rather than JSON.
            contentType:
              pathname === "/__storyboard/import-asset"
                ? "application/octet-stream"
                : "application/json",
          });
          if (refusal) {
            sendJson({ res, status: 403, body: { ok: false, errors: [refusal] } });
            return;
          }
        }

        if (
          method === "GET" &&
          pathname === "/__storyboard/component-sources"
        ) {
          const manifestPath = session.getManifestPath();
          const result = validateVideoFile({
            manifestPath,
            checkAssets: false,
          });
          sendJson({
            res,
            status: result.ok ? 200 : 400,
            body: result.ok
              ? {
                  sources: readComponentSources({
                    state: loadProjectState({
                      manifestPath,
                      fallback: result.manifest,
                    }),
                  }),
                }
              : { ok: false, errors: result.errors },
          });
          return;
        }

        if (method === "GET" && pathname === "/__storyboard/notes") {
          sendJson({
            res,
            status: 200,
            body: {
              ok: true,
              notes: readNotes({ manifestPath: session.getManifestPath() }),
            },
          });
          return;
        }

        if (
          method === "POST" &&
          (pathname === "/__storyboard/notes" ||
            pathname === "/__storyboard/context")
        ) {
          void (async () => {
            try {
              const body = (await readJsonBody({ req })) as {
                notes?: unknown;
                context?: unknown;
              };
              const result =
                pathname === "/__storyboard/notes"
                  ? writeNotes({
                      manifestPath: session.getManifestPath(),
                      notes: body.notes,
                    })
                  : writeAgentContext({
                      root: session.getContextRoot(),
                      manifestPath: session.getManifestPath(),
                      context: body.context,
                    });
              sendJson({ res, status: result.ok ? 200 : 400, body: result });
            } catch (err) {
              sendJson({
                res,
                status: 400,
                body: {
                  ok: false,
                  errors: [err instanceof Error ? err.message : String(err)],
                },
              });
            }
          })();
          return;
        }

        if (method === "GET" && pathname === "/__storyboard/components") {
          const manifestPath = session.getManifestPath();
          const result = validateVideoFile({
            manifestPath,
            checkAssets: false,
          });
          sendJson({
            res,
            status: result.ok ? 200 : 400,
            body: result.ok
              ? {
                  components: listComponentFiles({
                    state: loadProjectState({
                      manifestPath,
                      fallback: result.manifest,
                    }),
                  }),
                }
              : { ok: false, errors: result.errors },
          });
          return;
        }

        if (method === "GET" && pathname === "/__storyboard/scene-audio") {
          const manifestPath = session.getManifestPath();
          const result = validateVideoFile({
            manifestPath,
            checkAssets: false,
          });
          if (!result.ok) {
            sendJson({
              res,
              status: 400,
              body: { ok: false, errors: result.errors },
            });
            return;
          }
          sendJson({
            res,
            status: 200,
            body: {
              scenes: listSceneAudioSources({
                manifest: result.manifest,
                manifestPath,
              }),
            },
          });
          return;
        }

        if (method === "GET" && pathname === "/__storyboard/assets") {
          sendJson({
            res,
            status: 200,
            body: {
              assets: listAssets({ assetsRoot: session.getAssetsRoot() }),
            },
          });
          return;
        }

        if (method === "POST" && pathname === "/__storyboard/import-asset") {
          const query = new URL(req.url ?? "/", "http://localhost").searchParams;
          void (async () => {
            try {
              const result = await importAsset({
                assetsRoot: session.getAssetsRoot(),
                fileName: query.get("name") ?? "",
                source: req,
              });
              sendJson({ res, status: result.ok ? 200 : 400, body: result });
            } catch (err) {
              sendJson({
                res,
                status: 400,
                body: {
                  ok: false,
                  errors: [err instanceof Error ? err.message : String(err)],
                },
              });
            }
          })();
          return;
        }

        if (method === "GET" && pathname === "/__storyboard/projects") {
          const current = session.getManifestPath();
          const projects = session.listProjects().map((project) => ({
            ...project,
            current: sameManifestPath({
              left: project.manifestPath,
              right: current,
            }),
          }));
          sendJson({
            res,
            status: 200,
            body: { projects, newVideoFolder: session.newVideoFolder() },
          });
          return;
        }

        if (method === "POST" && pathname === "/__storyboard/open") {
          void (async () => {
            try {
              const body = (await readJsonBody({ req })) as {
                manifestPath?: unknown;
              };
              if (typeof body.manifestPath !== "string" || !body.manifestPath) {
                sendJson({
                  res,
                  status: 400,
                  body: { ok: false, errors: ["manifestPath is required"] },
                });
                return;
              }
              const result = session.openProject({
                manifestPath: body.manifestPath,
              });
              sendJson({
                res,
                status: result.ok ? 200 : 400,
                body: result,
              });
            } catch (err) {
              sendJson({
                res,
                status: 400,
                body: {
                  ok: false,
                  errors: [err instanceof Error ? err.message : String(err)],
                },
              });
            }
          })();
          return;
        }

        if (method === "POST" && pathname === "/__storyboard/create-video") {
          void (async () => {
            try {
              const body = (await readJsonBody({ req })) as { title?: unknown };
              const created = session.createProject({
                title: typeof body.title === "string" ? body.title : "",
              });
              if (!created.ok) {
                sendJson({ res, status: 400, body: created });
                return;
              }
              const opened = session.openProject({
                manifestPath: created.manifestPath,
              });
              sendJson({ res, status: opened.ok ? 200 : 400, body: opened });
            } catch (err) {
              sendJson({
                res,
                status: 400,
                body: {
                  ok: false,
                  errors: [err instanceof Error ? err.message : String(err)],
                },
              });
            }
          })();
          return;
        }

        if (method === "POST" && pathname === "/__storyboard/add-format") {
          void (async () => {
            try {
              const body = await readJsonBody({ req });
              const result = appendFormatToManifestFile({
                manifestPath: session.getManifestPath(),
                format: body as {
                  id: string;
                  aspectRatio: string;
                  width: number;
                  height: number;
                },
              });
              if (!result.ok) {
                sendJson({ res, status: 400, body: result });
                return;
              }
              session.refresh?.();
              sendJson({ res, status: 200, body: { ok: true } });
            } catch (err) {
              sendJson({
                res,
                status: 400,
                body: {
                  ok: false,
                  errors: [err instanceof Error ? err.message : String(err)],
                },
              });
            }
          })();
          return;
        }

        if (method === "POST" && pathname === "/__storyboard/remove-format") {
          void (async () => {
            try {
              const body = (await readJsonBody({ req })) as { id?: unknown };
              const formatId = typeof body.id === "string" ? body.id : "";
              const result = removeFormatFromManifestFile({
                manifestPath: session.getManifestPath(),
                formatId,
              });
              if (!result.ok) {
                sendJson({ res, status: 400, body: result });
                return;
              }
              session.refresh?.();
              sendJson({ res, status: 200, body: { ok: true } });
            } catch (err) {
              sendJson({
                res,
                status: 400,
                body: {
                  ok: false,
                  errors: [err instanceof Error ? err.message : String(err)],
                },
              });
            }
          })();
          return;
        }

        if (
          method === "POST" &&
          (pathname === "/__storyboard/save-props" ||
            pathname === "/__storyboard/save-timeline")
        ) {
          void (async () => {
            try {
              const body = (await readJsonBody({ req })) as {
                overrides?: unknown;
                timeline?: unknown;
                baseRevision?: unknown;
              };
              const result = saveFromStudio({
                manifestPath: session.getManifestPath(),
                timeline: body.timeline,
                overrides: body.overrides,
                baseRevision: body.baseRevision,
                requireTimeline: pathname === "/__storyboard/save-timeline",
              });
              if (result.ok) session.refresh?.();
              sendJson({
                res,
                status: result.ok ? 200 : result.conflict ? 409 : 400,
                body: result,
              });
            } catch (err) {
              sendJson({
                res,
                status: 400,
                body: {
                  ok: false,
                  errors: [err instanceof Error ? err.message : String(err)],
                },
              });
            }
          })();
          return;
        }

        if (
          tryServeAsset({
            assetsRoot: session.getAssetsRoot(),
            req,
            res,
          })
        ) {
          return;
        }

        next();
      });
    },
  };
}
