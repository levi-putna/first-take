import fs from "node:fs";
import path from "node:path";
import { writeFileAtomic } from "./project-state.js";

const MAX_CONTEXT_BYTES = 256 * 1024;
const MAX_NOTES = 500;
const MAX_NOTE_TEXT = 4000;

export type ReviewNote = {
  id: string;
  text: string;
  /** Clip the note is about. May no longer exist. */
  clipId?: string;
  /** Frame in the video, when the note is about a moment. */
  frame?: number;
  status: "open" | "done";
  createdAt: string;
};

/**
 * Where the editor writes what you have selected, for a coding agent.
 */
export function contextFilePath({ root }: { root: string }): string {
  return path.join(root, ".first-take", "context.json");
}

/**
 * Review notes sit beside the video: `video.json` -> `video.notes.json`.
 */
export function notesFilePath({ manifestPath }: { manifestPath: string }) {
  const { dir, name } = path.parse(manifestPath);
  return path.join(dir, `${name}.notes.json`);
}

/**
 * Save the editor's current context. The folder ignores itself in git, since
 * the file changes constantly and means nothing to anyone else.
 */
export function writeAgentContext({
  root,
  context,
  manifestPath,
}: {
  root: string;
  context: unknown;
  /** Used to show the video file relative to where the agent works. */
  manifestPath?: string;
}): { ok: true } | { ok: false; errors: string[] } {
  if (typeof context !== "object" || context === null || Array.isArray(context)) {
    return { ok: false, errors: ["context must be an object"] };
  }
  const video = (context as { video?: unknown }).video;
  if (manifestPath && typeof video === "object" && video !== null) {
    (video as { file?: string }).file = path.relative(root, manifestPath);
  }
  const contents = `${JSON.stringify(context, null, 2)}\n`;
  if (Buffer.byteLength(contents) > MAX_CONTEXT_BYTES) {
    return { ok: false, errors: ["context is too large"] };
  }
  const filePath = contextFilePath({ root });
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const ignore = path.join(path.dirname(filePath), ".gitignore");
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, "*\n");
  writeFileAtomic({ filePath, contents });
  return { ok: true };
}

/**
 * Keep only well-formed notes. A hand-edited file should not break the editor.
 */
export function parseNotes({ raw }: { raw: unknown }): ReviewNote[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "object" && raw !== null
      ? (raw as { notes?: unknown }).notes
      : undefined;
  if (!Array.isArray(list)) return [];
  const notes: ReviewNote[] = [];
  for (const item of list.slice(0, MAX_NOTES)) {
    if (typeof item !== "object" || item === null) continue;
    const entry = item as Record<string, unknown>;
    if (typeof entry.id !== "string" || typeof entry.text !== "string") continue;
    notes.push({
      id: entry.id,
      text: entry.text.slice(0, MAX_NOTE_TEXT),
      ...(typeof entry.clipId === "string" ? { clipId: entry.clipId } : {}),
      ...(typeof entry.frame === "number" && Number.isFinite(entry.frame)
        ? { frame: Math.max(0, Math.round(entry.frame)) }
        : {}),
      status: entry.status === "done" ? "done" : "open",
      createdAt:
        typeof entry.createdAt === "string"
          ? entry.createdAt
          : new Date(0).toISOString(),
    });
  }
  return notes;
}

export function readNotes({
  manifestPath,
}: {
  manifestPath: string;
}): ReviewNote[] {
  const filePath = notesFilePath({ manifestPath });
  if (!fs.existsSync(filePath)) return [];
  try {
    return parseNotes({ raw: JSON.parse(fs.readFileSync(filePath, "utf8")) });
  } catch {
    return [];
  }
}

/**
 * Save the notes, or remove the file when none are left.
 */
export function writeNotes({
  manifestPath,
  notes,
}: {
  manifestPath: string;
  notes: unknown;
}): { ok: true; notes: ReviewNote[] } | { ok: false; errors: string[] } {
  if (!Array.isArray(notes)) {
    return { ok: false, errors: ["notes must be a list"] };
  }
  const clean = parseNotes({ raw: notes });
  const filePath = notesFilePath({ manifestPath });
  if (clean.length === 0) {
    fs.rmSync(filePath, { force: true });
    return { ok: true, notes: clean };
  }
  writeFileAtomic({
    filePath,
    contents: `${JSON.stringify({ version: 1, notes: clean }, null, 2)}\n`,
  });
  return { ok: true, notes: clean };
}
