import { describe, expect, it } from "vitest";
import type { Clip, VideoManifest } from "@levi-putna/storyboard-schema";
import {
  insertClip,
  moveClipsBy,
  removeClips,
  trackPlacements,
  trimSceneEnd,
  withFocusedTracks,
} from "./timelineEdit";

const clip = (id: string, durationInFrames: number, gap = 0): Clip => ({
  id,
  title: id,
  type: "component",
  component: "a.tsx",
  durationInFrames,
  gapBeforeFrames: gap,
});

const video = (...clips: Clip[]): VideoManifest => ({
  schemaVersion: 4,
  slug: "t",
  title: "T",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1920, height: 1080 }],
  assetsRoot: ".",
  tracks: [{ id: "v", clips }],
});

/** "id@start+length" for each clip on the first track. */
const layout = (manifest: VideoManifest) =>
  trackPlacements({ track: manifest.tracks[0]! }).map(
    (c) => `${c.sceneId}@${c.from}+${c.durationInFrames}`,
  );

const three = video(clip("a", 10), clip("b", 20, 5), clip("c", 10));

describe("ripple", () => {
  it("closes up when deleting, or leaves the hole", () => {
    expect(
      layout(removeClips({ manifest: three, sceneIds: ["b"], ripple: true })),
    ).toEqual(["a@0+10", "c@15+10"]);
    expect(layout(removeClips({ manifest: three, sceneIds: ["b"] }))).toEqual([
      "a@0+10",
      "c@35+10",
    ]);
  });

  it("pushes later clips when lengthening", () => {
    const longer = trimSceneEnd({
      manifest: three,
      sceneId: "a",
      durationInFrames: 40,
      ripple: true,
    });
    expect(layout(longer)).toEqual(["a@0+40", "b@45+20", "c@65+10"]);
  });

  it("refuses to delete every clip", () => {
    expect(() =>
      removeClips({ manifest: three, sceneIds: ["a", "b", "c"] }),
    ).toThrow(/last clip/);
  });
});

describe("moving several clips", () => {
  it("keeps their spacing", () => {
    const moved = moveClipsBy({
      manifest: three,
      sceneIds: ["b", "c"],
      delta: 7,
    });
    expect(layout(moved)).toEqual(["a@0+10", "b@22+20", "c@42+10"]);
  });

  it("stops against a clip that is staying put", () => {
    const moved = moveClipsBy({
      manifest: three,
      sceneIds: ["b", "c"],
      delta: -100,
    });
    expect(layout(moved)).toEqual(["a@0+10", "b@10+20", "c@30+10"]);
  });

  it("jumps past a clip when there is room beyond it", () => {
    const moved = moveClipsBy({ manifest: three, sceneIds: ["a"], delta: 50 });
    expect(layout(moved)).toEqual(["b@15+20", "c@35+10", "a@50+10"]);
  });
});

describe("insertClip", () => {
  it("uses the nearest free space", () => {
    const result = insertClip({
      manifest: three,
      trackId: "v",
      clip: clip("n", 5),
      startFrame: 20,
    });
    expect(result.startFrame).toBe(10);
  });
});

describe("editing inside a scene", () => {
  const nested = video(
    {
      id: "s",
      title: "S",
      type: "scene",
      durationInFrames: 30,
      gapBeforeFrames: 0,
      tracks: [{ id: "i", clips: [clip("x", 10), clip("y", 20)] }],
    },
    clip("after", 10),
  );
  const shorten = (ripple: boolean) =>
    withFocusedTracks({
      manifest: nested,
      focusStack: ["s"],
      ripple,
      edit: (focused) => removeClips({ manifest: focused, sceneIds: ["y"] }),
    });

  it("shortens the scene to fit, so video.json stays valid", () => {
    expect(layout(shorten(false))).toEqual(["s@0+10", "after@30+10"]);
    expect(layout(shorten(true))).toEqual(["s@0+10", "after@10+10"]);
  });
});
