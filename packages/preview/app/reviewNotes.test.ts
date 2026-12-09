import { describe, expect, it } from "vitest";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { formatNotesForAgent } from "./reviewNotes";

const manifest = {
  schemaVersion: 4, slug: "d", title: "D", fps: 30, formats: [],
  tracks: [{ id: "t", clips: [{ id: "title", title: "Title", type: "component", component: "src/T.tsx", durationInFrames: 60, gapBeforeFrames: 0 }] }],
} as unknown as VideoManifest;
const base = { status: "open" as const, createdAt: "" };

describe("formatNotesForAgent", () => {
  it("lists open notes with their clip and time", () => {
    const text = formatNotesForAgent({
      file: "video.json",
      manifest,
      notes: [
        { ...base, id: "a", text: "Bigger", clipId: "title", frame: 45 },
        { ...base, id: "b", text: "Done already", status: "done" },
        { ...base, id: "c", text: "Gone", clipId: "missing" },
      ],
    });
    expect(text).toContain("1. Bigger — “Title” (id title, file src/T.tsx) at 00:01:15 (frame 45)");
    expect(text).toContain("2. Gone — a clip that no longer exists (id missing)");
    expect(text).not.toContain("Done already");
  });

  it("says so when there is nothing to do", () => {
    expect(formatNotesForAgent({ file: "v.json", manifest, notes: [] })).toBe("No open review notes.");
  });
});
