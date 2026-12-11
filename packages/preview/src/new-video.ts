import fs from "node:fs";
import path from "node:path";
import { scaffoldVideoProject } from "./create.js";
import { sameManifestPath, SKIP_DIR_NAMES } from "./discover-projects.js";

/**
 * Turn a typed title into a folder name: lower case, hyphenated, ASCII.
 * Returns "" when the title has no letters or numbers to use.
 */
export function slugFromTitle({ title }: { title: string }): string {
  return title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}

/**
 * Folder that holds a new video: beside the open one, or inside the workspace
 * when the open video.json sits at its root.
 */
export function newVideoParentDir({
  manifestPath,
  cwd,
}: {
  manifestPath: string;
  cwd: string;
}): string {
  const projectDir = path.dirname(path.resolve(manifestPath));
  const atRoot = sameManifestPath({ left: projectDir, right: cwd });
  return atRoot ? projectDir : path.dirname(projectDir);
}

/**
 * Scaffold a starter video where the studio can find it. Never overwrites.
 */
export function createNeighbourVideo({
  title,
  manifestPath,
  cwd,
}: {
  title: string;
  manifestPath: string;
  cwd: string;
}): { ok: true; manifestPath: string } | { ok: false; errors: string[] } {
  const name = title.trim();
  if (!name) return { ok: false, errors: ["Enter a title"] };
  const slug = slugFromTitle({ title: name });
  if (!slug) {
    return {
      ok: false,
      errors: ["Use at least one letter (a to z) or number in the title"],
    };
  }
  // The video list ignores these folders, so a video there could not be opened.
  if (SKIP_DIR_NAMES.has(slug)) {
    return { ok: false, errors: [`"${slug}" is a reserved folder name`] };
  }
  const outDir = path.join(newVideoParentDir({ manifestPath, cwd }), slug);
  if (fs.existsSync(outDir)) {
    return {
      ok: false,
      errors: [`A folder called "${slug}" already exists. Try another title.`],
    };
  }
  scaffoldVideoProject({
    slug,
    outDir,
    title: name,
    withAudio: false,
    force: false,
  });
  return { ok: true, manifestPath: path.join(outDir, "video.json") };
}
