import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Transform, type Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { mediaKind, type MediaKind } from "../app/mediaKind.js";

/** One media file under the assets root. `path` is what a prop stores. */
export type AssetFile = { path: string; kind: MediaKind; size: number };

const SKIP_DIRS = new Set(["node_modules", "out", "dist"]);
const MAX_DEPTH = 6;
const MAX_FILES = 2000;
const IMPORT_DIRS: Record<MediaKind, string> = {
  audio: "assets/audio",
  video: "assets/video",
  image: "assets/img",
};

/**
 * Media files a video can use, as paths relative to its assets root.
 */
export function listAssets({ assetsRoot }: { assetsRoot: string }): AssetFile[] {
  const found: AssetFile[] = [];
  const visit = (relative: string, depth: number) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(path.join(assetsRoot, relative), {
        withFileTypes: true,
      });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (found.length >= MAX_FILES) return;
      if (entry.name.startsWith(".")) continue;
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (depth < MAX_DEPTH && !SKIP_DIRS.has(entry.name)) {
          visit(child, depth + 1);
        }
        continue;
      }
      const kind = mediaKind({ path: entry.name });
      if (!kind) continue;
      try {
        // stat follows a linked file; a linked folder is not walked.
        const stat = fs.statSync(path.join(assetsRoot, child));
        if (stat.isFile()) found.push({ path: child, kind, size: stat.size });
      } catch {
        // A broken link is not something to offer.
      }
    }
  };
  visit("", 0);
  return found.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * A file name that is safe to write and to put in a URL, or null when it is
 * not a media file.
 */
export function safeAssetName({ fileName }: { fileName: string }): string | null {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[\u0000-\u001f<>:"|?*#%]+/g, "-")
    .replace(/^\.+/, "")
    .trim();
  if (!mediaKind({ path: cleaned })) return null;
  if (path.parse(cleaned).name === "") return null;
  return cleaned;
}

/** SHA-256 of a file on disk. */
async function hashFile({ filePath }: { filePath: string }): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

/**
 * Copy an uploaded file into the assets root. An existing file is never
 * overwritten: the same content is reused, different content gets a number.
 */
export async function importAsset({
  assetsRoot,
  fileName,
  source,
}: {
  assetsRoot: string;
  fileName: string;
  source: Readable;
}): Promise<{ ok: true; path: string } | { ok: false; errors: string[] }> {
  const name = safeAssetName({ fileName });
  if (!name) {
    return { ok: false, errors: ["Choose an audio, video or image file"] };
  }
  const folder = IMPORT_DIRS[mediaKind({ path: name })!];
  const directory = path.join(assetsRoot, folder);
  fs.mkdirSync(directory, { recursive: true });

  const temporary = path.join(directory, `.import-${randomUUID()}`);
  const hash = createHash("sha256");
  let size = 0;
  try {
    await pipeline(
      source,
      new Transform({
        transform(chunk: Buffer, _encoding, done) {
          hash.update(chunk);
          size += chunk.length;
          done(null, chunk);
        },
      }),
      fs.createWriteStream(temporary),
    );
    if (size === 0) return { ok: false, errors: ["That file is empty"] };
    const digest = hash.digest("hex");
    const { name: stem, ext } = path.parse(name);

    for (let copy = 1; ; copy += 1) {
      const candidate = copy === 1 ? name : `${stem}-${copy}${ext}`;
      const target = path.join(directory, candidate);
      try {
        fs.copyFileSync(temporary, target, fs.constants.COPYFILE_EXCL);
        return { ok: true, path: `${folder}/${candidate}` };
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
      }
      const stat = fs.statSync(target);
      if (
        stat.isFile() &&
        stat.size === size &&
        (await hashFile({ filePath: target })) === digest
      ) {
        return { ok: true, path: `${folder}/${candidate}` };
      }
    }
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}
