import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  contextFilePath,
  notesFilePath,
  parseNotes,
  readNotes,
  writeAgentContext,
  writeNotes,
} from "./agent-files.js";

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "ft-agent-"));
}

describe("agent context file", () => {
  it("writes the context and keeps the folder out of git", () => {
    const root = tmp();
    expect(writeAgentContext({ root, context: { playhead: 3 } }).ok).toBe(true);
    expect(JSON.parse(fs.readFileSync(contextFilePath({ root }), "utf8"))).toEqual({
      playhead: 3,
    });
    expect(fs.readFileSync(path.join(root, ".first-take", ".gitignore"), "utf8")).toBe("*\n");
  });

  it("refuses things that are not an object, or are huge", () => {
    const root = tmp();
    expect(writeAgentContext({ root, context: [1] }).ok).toBe(false);
    expect(writeAgentContext({ root, context: "x" }).ok).toBe(false);
    expect(
      writeAgentContext({ root, context: { big: "x".repeat(300_000) } }).ok,
    ).toBe(false);
  });
});

describe("review notes file", () => {
  it("sits beside the video and round-trips", () => {
    const dir = tmp();
    const manifestPath = path.join(dir, "video.json");
    expect(notesFilePath({ manifestPath })).toBe(path.join(dir, "video.notes.json"));
    expect(readNotes({ manifestPath })).toEqual([]);
    const note = {
      id: "n1",
      text: "Make this bigger",
      clipId: "title",
      frame: 12.4,
      status: "open",
      createdAt: "2026-12-09T00:00:00.000Z",
    };
    const saved = writeNotes({ manifestPath, notes: [note] });
    expect(saved.ok && saved.notes[0]?.frame).toBe(12);
    expect(readNotes({ manifestPath })).toHaveLength(1);
  });

  it("removes the file when the last note goes", () => {
    const dir = tmp();
    const manifestPath = path.join(dir, "video.json");
    writeNotes({
      manifestPath,
      notes: [{ id: "a", text: "x", status: "open", createdAt: "" }],
    });
    writeNotes({ manifestPath, notes: [] });
    expect(fs.existsSync(notesFilePath({ manifestPath }))).toBe(false);
  });

  it("skips malformed entries instead of failing", () => {
    expect(
      parseNotes({
        raw: { notes: [{ id: 1 }, null, { id: "ok", text: "t", status: "bogus" }] },
      }),
    ).toEqual([
      { id: "ok", text: "t", status: "open", createdAt: new Date(0).toISOString() },
    ]);
  });
});
