import { describe, expect, it } from "vitest";
import { parseVideoManifest, scenePlacements } from "@levi-putna/storyboard-schema";
import {
  addTrack,
  applyScenePropOverrides,
  canPlaceClip,
  diffScenePropOverrides,
  moveIndex,
  moveScene,
  reorderTracks,
  scenesFromStartFrames,
  snapFrame,
  snapStartFrame,
  studioManifestEqual,
  targetIndexFromDelta,
  timelineStructureEqual,
  trackPlacements,
  trimSceneEnd,
  updateScene,
  updateTrack,
} from "./timelineEdit.js";

const overlayManifest = parseVideoManifest({
  schemaVersion: 3,
  slug: "track-overlay",
  title: "Track Overlay",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1280, height: 720 }],
  tracks: [
    {
      id: "background",
      title: "Background",
      scenes: [
        {
          id: "bg",
          title: "Background",
          visualType: "component",
          component: "bg.tsx",
          durationInFrames: 240,
        },
      ],
    },
    {
      id: "overlay",
      title: "Overlay",
      scenes: [
        {
          id: "title-a",
          title: "Lower third A",
          visualType: "component",
          component: "a.tsx",
          durationInFrames: 60,
          gapBeforeFrames: 20,
        },
        {
          id: "title-b",
          title: "Lower third B",
          visualType: "component",
          component: "b.tsx",
          durationInFrames: 80,
          gapBeforeFrames: 40,
        },
      ],
    },
  ],
});

describe("timelineEdit", () => {
  it("round-trips gap math from absolute starts", () => {
    const scenes = scenesFromStartFrames({
      placements: [
        { scene: overlayManifest.tracks[1].scenes[0], from: 20 },
        { scene: overlayManifest.tracks[1].scenes[1], from: 120 },
      ],
    });
    expect(scenes[0].gapBeforeFrames).toBe(20);
    expect(scenes[1].gapBeforeFrames).toBe(40);
  });

  it("rejects same-track overlap when rebuilding gaps", () => {
    expect(() =>
      scenesFromStartFrames({
        placements: [
          {
            scene: overlayManifest.tracks[1].scenes[0],
            from: 0,
          },
          {
            scene: overlayManifest.tracks[1].scenes[1],
            from: 20,
          },
        ],
      }),
    ).toThrow(/overlaps/);
  });

  it("snaps within threshold", () => {
    expect(
      snapFrame({
        frame: 23,
        targets: [0, 20, 60],
        threshold: 5,
      }),
    ).toBe(20);
  });

  it("snaps a move to the playhead when within threshold", () => {
    const moved = moveScene({
      manifest: overlayManifest,
      sceneId: "title-b",
      targetTrackId: "overlay",
      startFrame: 102,
      playheadFrame: 100,
    });
    const titleB = scenePlacements(moved).find(
      (placement) => placement.scene.id === "title-b",
    );
    expect(titleB?.from).toBe(100);
  });

  it("does not snap when snapping is off", () => {
    expect(
      snapStartFrame({
        frame: 102,
        clips: trackPlacements({ track: overlayManifest.tracks[1] }),
        excludeSceneId: "title-b",
        playheadFrame: 100,
        snap: false,
      }),
    ).toBe(102);

    const moved = moveScene({
      manifest: overlayManifest,
      sceneId: "title-b",
      targetTrackId: "overlay",
      startFrame: 102,
      playheadFrame: 100,
      snap: false,
    });
    const titleB = scenePlacements(moved).find(
      (placement) => placement.scene.id === "title-b",
    );
    expect(titleB?.from).toBe(102);
  });

  it("rejects forbidden overlap on a lane", () => {
    const track = overlayManifest.tracks[1];
    const clips = trackPlacements({ track });
    expect(
      canPlaceClip({
        clips,
        sceneId: "probe",
        from: 25,
        durationInFrames: 40,
      }),
    ).toBe(false);
  });

  it("moves a scene later on the same track without rippling neighbours", () => {
    const moved = moveScene({
      manifest: overlayManifest,
      sceneId: "title-a",
      targetTrackId: "overlay",
      startFrame: 85,
    });
    const placements = scenePlacements(moved).filter(
      (placement) => placement.trackId === "overlay",
    );
    const titleA = placements.find((placement) => placement.scene.id === "title-a");
    const titleB = placements.find((placement) => placement.scene.id === "title-b");
    expect(titleA?.from).toBe(60);
    expect(titleB?.from).toBe(120);
  });

  it("moves a scene onto another track", () => {
    const withLane = addTrack({
      manifest: overlayManifest,
      id: "badge",
      title: "Badge",
    });
    const moved = moveScene({
      manifest: withLane,
      sceneId: "title-a",
      targetTrackId: "badge",
      startFrame: 100,
    });
    const placements = scenePlacements(moved);
    expect(
      placements.find((placement) => placement.scene.id === "title-a")?.trackId,
    ).toBe("badge");
    expect(
      placements.find((placement) => placement.scene.id === "title-a")?.from,
    ).toBe(100);
  });

  it("trims a scene end without overlapping the next clip", () => {
    const trimmed = trimSceneEnd({
      manifest: overlayManifest,
      sceneId: "title-a",
      durationInFrames: 40,
    });
    const scene = trimmed.tracks[1].scenes.find((entry) => entry.id === "title-a");
    expect(scene?.durationInFrames).toBe(40);
  });

  it("preserves later clip start frames when trimming an earlier clip", () => {
    const before = scenePlacements(overlayManifest).filter(
      (placement) => placement.trackId === "overlay",
    );
    const trimmed = trimSceneEnd({
      manifest: overlayManifest,
      sceneId: "title-a",
      durationInFrames: 40,
    });
    const after = scenePlacements(trimmed).filter(
      (placement) => placement.trackId === "overlay",
    );
    expect(after.find((placement) => placement.scene.id === "title-a")?.from).toBe(
      before.find((placement) => placement.scene.id === "title-a")?.from,
    );
    expect(after.find((placement) => placement.scene.id === "title-b")?.from).toBe(
      before.find((placement) => placement.scene.id === "title-b")?.from,
    );
    expect(
      trimmed.tracks[1].scenes.find((entry) => entry.id === "title-b")
        ?.gapBeforeFrames,
    ).toBe(60);
  });

  it("clamps trim to the next clip start on the same track", () => {
    const manifest = parseVideoManifest({
      schemaVersion: 3,
      slug: "abut",
      title: "Abut",
      fps: 30,
      formats: [{ id: "16x9", aspectRatio: "16:9", width: 640, height: 360 }],
      tracks: [
        {
          id: "main",
          scenes: [
            {
              id: "01",
              title: "One",
              visualType: "component",
              component: "one.tsx",
              durationInFrames: 30,
            },
            {
              id: "02",
              title: "Two",
              visualType: "component",
              component: "two.tsx",
              durationInFrames: 30,
            },
          ],
        },
      ],
    });
    const trimmed = trimSceneEnd({
      manifest,
      sceneId: "01",
      durationInFrames: 25,
    });
    expect(trimmed.tracks[0].scenes[0].durationInFrames).toBe(25);
    expect(scenePlacements(trimmed)[1].from).toBe(30);
  });

  it("adds and updates tracks", () => {
    const withTrack = addTrack({
      manifest: overlayManifest,
      title: "Badge",
      description: "Corner overlays",
    });
    expect(withTrack.tracks).toHaveLength(3);
    expect(withTrack.tracks[2].scenes).toEqual([]);

    const renamed = updateTrack({
      manifest: withTrack,
      trackId: withTrack.tracks[2].id,
      title: "Corner",
      description: "Top-right badge lane",
    });
    expect(renamed.tracks[2].title).toBe("Corner");
    expect(renamed.tracks[2].description).toBe("Top-right badge lane");
  });

  it("updates a scene title", () => {
    const renamed = updateScene({
      manifest: overlayManifest,
      sceneId: "title-a",
      title: "Lower third intro",
    });
    const scene = renamed.tracks[1].scenes.find((entry) => entry.id === "title-a");
    expect(scene?.title).toBe("Lower third intro");
    expect(
      timelineStructureEqual({ left: overlayManifest, right: renamed }),
    ).toBe(false);
  });

  it("reorders tracks for render order", () => {
    const reordered = reorderTracks({
      manifest: overlayManifest,
      trackIds: ["overlay", "background"],
    });
    expect(reordered.tracks.map((track) => track.id)).toEqual([
      "overlay",
      "background",
    ]);
  });

  it("moves an item between indices", () => {
    expect(
      moveIndex({
        items: ["a", "b", "c"],
        fromIndex: 0,
        toIndex: 2,
      }),
    ).toEqual(["b", "c", "a"]);
    expect(
      moveIndex({
        items: ["a", "b", "c"],
        fromIndex: 2,
        toIndex: 0,
      }),
    ).toEqual(["c", "a", "b"]);
    const same = ["a", "b"];
    expect(
      moveIndex({
        items: same,
        fromIndex: 0,
        toIndex: 0,
      }),
    ).toBe(same);
  });

  it("maps pointer travel to a lane index", () => {
    expect(
      targetIndexFromDelta({
        fromIndex: 1,
        deltaY: 32,
        itemHeight: 32,
        count: 3,
      }),
    ).toBe(2);
    expect(
      targetIndexFromDelta({
        fromIndex: 1,
        deltaY: -20,
        itemHeight: 32,
        count: 3,
      }),
    ).toBe(0);
    expect(
      targetIndexFromDelta({
        fromIndex: 0,
        deltaY: -80,
        itemHeight: 32,
        count: 3,
      }),
    ).toBe(0);
  });

  it("detects structural timeline changes", () => {
    const moved = moveScene({
      manifest: overlayManifest,
      sceneId: "title-a",
      targetTrackId: "overlay",
      startFrame: 85,
    });
    expect(
      timelineStructureEqual({ left: overlayManifest, right: moved }),
    ).toBe(false);
    expect(
      timelineStructureEqual({ left: overlayManifest, right: overlayManifest }),
    ).toBe(true);
  });

  it("copies prop overrides onto the matching scenes", () => {
    const next = applyScenePropOverrides({
      manifest: overlayManifest,
      overrides: { "title-a": { headline: "Updated" } },
    });
    const scene = next.tracks[1].scenes.find((entry) => entry.id === "title-a");
    expect(scene?.props).toEqual({ headline: "Updated" });
    expect(overlayManifest.tracks[1].scenes[0]?.props).toBeUndefined();
  });

  it("treats prop-only edits as a studio dirty change", () => {
    const next = applyScenePropOverrides({
      manifest: overlayManifest,
      overrides: { bg: { colour: "#111" } },
    });
    expect(
      timelineStructureEqual({ left: overlayManifest, right: next }),
    ).toBe(true);
    expect(
      studioManifestEqual({ left: overlayManifest, right: next }),
    ).toBe(false);
    expect(
      studioManifestEqual({ left: overlayManifest, right: overlayManifest }),
    ).toBe(true);
  });

  it("diffs scene props so an undo can be written back", () => {
    const next = applyScenePropOverrides({
      manifest: overlayManifest,
      overrides: { "title-a": { headline: "Updated" } },
    });
    expect(
      diffScenePropOverrides({ from: overlayManifest, to: next }),
    ).toEqual({ "title-a": { headline: "Updated" } });
    expect(
      diffScenePropOverrides({ from: next, to: overlayManifest }),
    ).toEqual({ "title-a": {} });
  });
});
