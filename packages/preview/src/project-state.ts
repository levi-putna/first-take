import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  collectComponentPaths,
  resolveComponentPath,
  validateVideoFile,
  type VideoManifest,
} from "@levi-putna/storyboard-schema";

/** Module id the studio imports to get the open video. */
export const PROJECT_MODULE_ID = "virtual:first-take/project";

/** The open video as the studio sees it. */
export type ProjectState = {
  manifestPath: string;
  /** Last version of video.json that passed validation. */
  manifest: VideoManifest;
  /** Hash of the file on disk, used to refuse saves over newer content. */
  revision: string;
  /** Why the file on disk is not being shown. Empty when it is valid. */
  errors: string[];
};

/**
 * Hash of a file's contents, or "missing" when it cannot be read.
 */
export function readRevision({ filePath }: { filePath: string }): string {
  try {
    return createHash("sha1").update(fs.readFileSync(filePath)).digest("hex");
  } catch {
    return "missing";
  }
}

/**
 * Replace a file in one step so readers never see a half-written video.json.
 */
export function writeFileAtomic({
  filePath,
  contents,
}: {
  filePath: string;
  contents: string;
}): void {
  // Write through symlinks rather than replacing the link itself.
  const target = fs.existsSync(filePath) ? fs.realpathSync(filePath) : filePath;
  const temporary = `${target}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temporary, contents, "utf8");
    if (fs.existsSync(target)) {
      fs.chmodSync(temporary, fs.statSync(target).mode);
    }
    fs.renameSync(temporary, target);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

/**
 * Read video.json, keeping the previous good manifest when the file is invalid.
 */
export function loadProjectState({
  manifestPath,
  fallback,
}: {
  manifestPath: string;
  fallback: VideoManifest;
}): ProjectState {
  const revision = readRevision({ filePath: manifestPath });
  try {
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    if (result.ok) {
      return { manifestPath, manifest: result.manifest, revision, errors: [] };
    }
    return { manifestPath, manifest: fallback, revision, errors: result.errors };
  } catch (err) {
    return {
      manifestPath,
      manifest: fallback,
      revision,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }
}

/**
 * Component files referenced by the open video, as absolute paths.
 */
export function componentFiles({
  state,
}: {
  state: ProjectState;
}): { relative: string; absolute: string }[] {
  return collectComponentPaths(state.manifest).map((relative) => ({
    relative,
    absolute: path.resolve(
      resolveComponentPath({
        manifestPath: state.manifestPath,
        componentPath: relative,
      }),
    ),
  }));
}

/**
 * Changes when video.json changes or a referenced component appears or vanishes.
 */
export function projectSignature({ state }: { state: ProjectState }): string {
  const present = componentFiles({ state })
    .map((file) => (fs.existsSync(file.absolute) ? "1" : "0"))
    .join("");
  return `${readRevision({ filePath: state.manifestPath })}:${present}`;
}

/**
 * Source for the virtual project module.
 *
 * Each component is imported on its own so one broken or missing file cannot
 * stop the studio from loading.
 */
export function buildProjectModule({ state }: { state: ProjectState }): string {
  const entries = componentFiles({ state }).map(({ relative, absolute }) => {
    const name = JSON.stringify(relative);
    if (!fs.existsSync(absolute)) {
      const message = JSON.stringify(`Component file not found: ${relative}`);
      return `  Promise.resolve([${name}, null, ${message}])`;
    }
    return `  import(${JSON.stringify(absolute)}).then(
    (module) => [${name}, module.default ?? null, module.default ? null : "No default export"],
    (error) => [${name}, null, String(error?.message ?? error)],
  )`;
  });

  return `const loaded = await Promise.all([
${entries.join(",\n")}
]);

export const manifest = ${JSON.stringify(state.manifest)};
export const manifestPath = ${JSON.stringify(state.manifestPath)};
export const revision = ${JSON.stringify(state.revision)};
export const errors = ${JSON.stringify(state.errors)};
export const components = Object.fromEntries(
  loaded.filter(([, component]) => component).map(([name, component]) => [name, component]),
);
export const componentErrors = Object.fromEntries(
  loaded.filter(([, , error]) => error).map(([name, , error]) => [name, error]),
);
`;
}

/**
 * Source text of the video's components, which the studio reads to tell video,
 * image and sound clips apart.
 */
export function readComponentSources({
  state,
}: {
  state: ProjectState;
}): Record<string, string> {
  const sources: Record<string, string> = {};
  for (const { relative, absolute } of componentFiles({ state })) {
    if (fs.existsSync(absolute)) {
      sources[relative] = fs.readFileSync(absolute, "utf8");
    }
  }
  return sources;
}

const COMPONENT_FILE = /\.(tsx|jsx)$/;
const SKIPPED_FOLDERS = new Set(["node_modules", "dist", "out", "renders"]);
const MAX_COMPONENT_FILES = 400;

/**
 * Component files the video can use: those it already names, plus any file with
 * a default export under `src/` or beside a named one.
 */
export function listComponentFiles({
  state,
}: {
  state: ProjectState;
}): string[] {
  const root = path.dirname(path.resolve(state.manifestPath));
  const named = componentFiles({ state });
  const found = new Set(
    named.filter((f) => fs.existsSync(f.absolute)).map((f) => f.relative),
  );
  const known = new Set(named.map((file) => file.absolute));

  /** Collect component files below a folder, a few levels deep. */
  const visit = (folder: string, depth: number) => {
    if (depth > 4 || !fs.existsSync(folder)) return;
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (found.size >= MAX_COMPONENT_FILES) return;
      const absolute = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith(".") || SKIPPED_FOLDERS.has(entry.name)) {
          continue;
        }
        visit(absolute, depth + 1);
        continue;
      }
      if (!COMPONENT_FILE.test(entry.name) || /\.(test|spec)\./.test(entry.name)) {
        continue;
      }
      if (known.has(absolute)) continue;
      const source = fs.readFileSync(absolute, "utf8");
      if (!/export\s+default\b|\bas\s+default\b/.test(source)) continue;
      found.add(path.relative(root, absolute).split(path.sep).join("/"));
    }
  };

  visit(path.join(root, "src"), 0);
  for (const { absolute } of named) {
    const folder = path.dirname(absolute);
    if (folder !== root) visit(folder, 4);
  }
  return [...found].sort();
}
