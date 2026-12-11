import fs from "node:fs";
import path from "node:path";
import { validateVideoFile } from "@levi-putna/storyboard-schema";

export const SKIP_DIR_NAMES = new Set([
  "node_modules",
  ".git",
  "dist",
  "out",
  "coverage",
  ".yarn",
  ".pnpm-store",
  ".next",
]);

export type PreviewProject = {
  manifestPath: string;
  title: string;
  slug: string;
  /** Heading in the video list; "" for a video that is not in a group. */
  group: string;
};

/**
 * Normalise two filesystem paths for equality, following symlinks when possible.
 */
export function sameManifestPath({
  left,
  right,
}: {
  left: string;
  right: string;
}): boolean {
  const resolveReal = (value: string) => {
    const resolved = path.resolve(value);
    try {
      return fs.realpathSync(resolved);
    } catch {
      return resolved;
    }
  };
  return resolveReal(left) === resolveReal(right);
}

/**
 * Read a video.json into a preview-project row, or null when it is missing / invalid.
 */
export function readPreviewProject({
  manifestPath,
  allowInvalid = false,
}: {
  manifestPath: string;
  allowInvalid?: boolean;
}): PreviewProject | null {
  const resolved = path.resolve(manifestPath);
  const result = validateVideoFile({
    manifestPath: resolved,
    checkAssets: false,
  });
  if (result.ok) {
    return {
      manifestPath: resolved,
      title: result.manifest.title,
      slug: result.manifest.slug,
      group: result.manifest.group?.trim().replace(/\s+/g, " ") ?? "",
    };
  }
  if (!allowInvalid || !fs.existsSync(resolved)) return null;
  return {
    manifestPath: resolved,
    title: path.basename(path.dirname(resolved)),
    slug: path.basename(path.dirname(resolved)),
    group: "",
  };
}

/**
 * Collect each child-folder video.json immediately under a parent directory.
 */
function addSiblingProjects({
  parentDir,
  projects,
}: {
  parentDir: string;
  projects: Map<string, PreviewProject>;
}): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(parentDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || SKIP_DIR_NAMES.has(entry.name)) continue;
    addProject({
      manifestPath: path.join(parentDir, entry.name, "video.json"),
      projects,
    });
  }
}

/**
 * Insert a valid manifest into the project map (deduped by resolved path).
 */
function addProject({
  manifestPath,
  projects,
  allowInvalid = false,
}: {
  manifestPath: string;
  projects: Map<string, PreviewProject>;
  allowInvalid?: boolean;
}): void {
  const project = readPreviewProject({ manifestPath, allowInvalid });
  if (!project) return;
  if (projects.has(project.manifestPath)) return;
  projects.set(project.manifestPath, project);
}

/**
 * Find other First Take videos near the open manifest (siblings, cwd, examples/).
 */
export function discoverPreviewProjects({
  manifestPath,
  cwd = process.cwd(),
}: {
  manifestPath: string;
  cwd?: string;
}): PreviewProject[] {
  const projects = new Map<string, PreviewProject>();
  const currentPath = path.resolve(manifestPath);
  const projectDir = path.dirname(currentPath);
  const resolvedCwd = path.resolve(cwd);

  addProject({
    manifestPath: currentPath,
    projects,
    allowInvalid: true,
  });
  addSiblingProjects({
    parentDir: path.dirname(projectDir),
    projects,
  });
  addProject({
    manifestPath: path.join(resolvedCwd, "video.json"),
    projects,
  });
  addSiblingProjects({ parentDir: resolvedCwd, projects });
  const examplesDir = path.join(resolvedCwd, "examples");
  if (fs.existsSync(examplesDir)) {
    addSiblingProjects({ parentDir: examplesDir, projects });
  }

  return sortByGroup({ projects: [...projects.values()] });
}

/**
 * Order the video list: ungrouped first, then groups by name, each A to Z by
 * title. Group names that differ only in capitals are one group, shown with the
 * spelling of its first video.
 */
function sortByGroup({
  projects,
}: {
  projects: PreviewProject[];
}): PreviewProject[] {
  const compare = (left: string, right: string) =>
    left.localeCompare(right, "en-AU");
  const key = (project: PreviewProject) => project.group.toLowerCase();
  // The empty key of an ungrouped video sorts before every name.
  const sorted = [...projects].sort(
    (left, right) =>
      compare(key(left), key(right)) ||
      compare(left.title, right.title) ||
      compare(left.slug, right.slug),
  );
  const names = new Map<string, string>();
  return sorted.map((project) => {
    const name = names.get(key(project)) ?? project.group;
    names.set(key(project), name);
    return { ...project, group: name };
  });
}

/**
 * True when `candidatePath` is the current video or another discovered neighbour.
 */
export function isAllowedPreviewProject({
  candidatePath,
  currentManifestPath,
  cwd = process.cwd(),
}: {
  candidatePath: string;
  currentManifestPath: string;
  cwd?: string;
}): boolean {
  const projects = discoverPreviewProjects({
    manifestPath: currentManifestPath,
    cwd,
  });
  return projects.some((project) =>
    sameManifestPath({ left: project.manifestPath, right: candidatePath }),
  );
}
