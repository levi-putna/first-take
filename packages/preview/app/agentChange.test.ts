import { describe, expect, it } from "vitest";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { changedClips, clipsWithNewCode, describeChange } from "./agentChange";

function video(clips: Array<Record<string, unknown>>, inner = 40) {
  return {
    schemaVersion: 4,
    slug: "d",
    title: "D",
    fps: 30,
    formats: [],
    tracks: [
      {
        id: "main",
        clips: [
          {
            id: "scene",
            title: "Scene",
            type: "scene",
            durationInFrames: 200,
            gapBeforeFrames: 0,
            tracks: [{ id: "in", clips: [{ id: "deep", title: "Deep", type: "component", component: "a.tsx", props: { n: inner }, durationInFrames: 50, gapBeforeFrames: 0 }] }],
          },
          ...clips,
        ],
      },
    ],
  } as unknown as VideoManifest;
}
const clip = (id: string, extra: Record<string, unknown> = {}) => ({
  id, title: id, type: "component", component: "b.tsx", durationInFrames: 30, gapBeforeFrames: 0, ...extra,
});

describe("changedClips", () => {
  it("finds nothing when nothing changed", () => {
    expect(changedClips({ before: video([clip("x")]), after: video([clip("x")]) }).ids).toEqual([]);
  });

  it("marks changed, added and removed clips", () => {
    const summary = changedClips({
      before: video([clip("x"), clip("y")]),
      after: video([clip("x", { durationInFrames: 60 }), clip("z")]),
    });
    expect(summary).toMatchObject({ changed: 1, added: 1, removed: 1 });
    expect(summary.ids.sort()).toEqual(["x", "z"]);
  });

  it("marks the scenes that hold a changed clip", () => {
    const summary = changedClips({ before: video([], 40), after: video([], 41) });
    expect(summary.ids.sort()).toEqual(["deep", "scene"]);
  });

  it("counts a clip pushed along by an earlier one", () => {
    const summary = changedClips({
      before: video([clip("x")]),
      after: video([clip("x", { gapBeforeFrames: 10 })]),
    });
    expect(summary.ids).toEqual(["x"]);
  });
});

describe("clipsWithNewCode", () => {
  it("finds clips whose component was reloaded", () => {
    const a = () => null;
    expect(
      clipsWithNewCode({
        before: { "a.tsx": a, "b.tsx": a },
        after: { "a.tsx": () => null, "b.tsx": a },
        manifest: video([clip("x")]),
      }),
    ).toEqual({ ids: ["deep", "scene"], clips: 1 });
  });
});

describe("describeChange", () => {
  it("says it in a line", () => {
    expect(
      describeChange({ summary: { ids: [], changed: 2, added: 1, removed: 0 }, codeClips: 1 }),
    ).toBe("2 clips changed, 1 added, code changed in 1 clip");
  });
});
