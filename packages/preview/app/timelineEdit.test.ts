import { describe, expect, it } from "vitest";
import { parseVideoManifest, scenePlacements } from "@levi-putna/storyboard-schema";
import {
  addTrack,
  applyScenePropOverrides,
  canPlaceClip,
  clipTreeIds,
  deleteScene,
  diffScenePropOverrides,
  duplicateScene,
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
  withFocusedTracks,
} from "./timelineEdit.js";

const overlayManifest = parseVideoManifest({
  schemaVersion: 4,
  slug: "track-overlay",
  title: "Track Overlay",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1280, height: 720 }],
  tracks: [
    {
      id: "background",
      title: "Background",
      clips: [
        {
          id: "bg",
          title: "Background",
          type: "component",
          component: "bg.tsx",
          durationInFrames: 240,
        },
      ],
    },
    {
      id: "overlay",
      title: "Overlay",
      clips: [
        {
          id: "title-a",
          title: "Lower third A",
          type: "component",
          component: "a.tsx",
          durationInFrames: 60,
          gapBeforeFrames: 20,
        },
        {
          id: "title-b",
          title: "Lower third B",
          type: "component",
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
        { scene: overlayManifest.tracks[1].clips[0], from: 20 },
        { scene: overlayManifest.tracks[1].clips[1], from: 120 },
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
            scene: overlayManifest.tracks[1].clips[0],
            from: 0,
          },
          {
            scene: overlayManifest.tracks[1].clips[1],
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
    const scene = trimmed.tracks[1].clips.find((entry) => entry.id === "title-a");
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
      trimmed.tracks[1].clips.find((entry) => entry.id === "title-b")
        ?.gapBeforeFrames,
    ).toBe(60);
  });

  it("clamps trim to the next clip start on the same track", () => {
    const manifest = parseVideoManifest({
      schemaVersion: 4,
      slug: "abut",
      title: "Abut",
      fps: 30,
      formats: [{ id: "16x9", aspectRatio: "16:9", width: 640, height: 360 }],
      tracks: [
        {
          id: "main",
          clips: [
            {
              id: "01",
              title: "One",
              type: "component",
              component: "one.tsx",
              durationInFrames: 30,
            },
            {
              id: "02",
              title: "Two",
              type: "component",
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
    expect(trimmed.tracks[0].clips[0].durationInFrames).toBe(25);
    expect(scenePlacements(trimmed)[1].from).toBe(30);
  });

  it("detects nested scene clip duration changes as structural edits", () => {
    const nested = parseVideoManifest({
      schemaVersion: 4,
      slug: "nested-trim",
      title: "Nested trim",
      fps: 30,
      formats: [{ id: "16x9", aspectRatio: "16:9", width: 640, height: 360 }],
      tracks: [
        {
          id: "main",
          title: "Main",
          clips: [
            {
              id: "welcome",
              title: "Welcome",
              type: "scene",
              durationInFrames: 90,
              tracks: [
                {
                  id: "inner",
                  title: "Inner",
                  clips: [
                    {
                      id: "logo",
                      title: "Logo",
                      type: "component",
                      component: "logo.tsx",
                      durationInFrames: 90,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    const trimmed = withFocusedTracks({
      manifest: nested,
      focusStack: ["welcome"],
      edit: (focused) =>
        trimSceneEnd({
          manifest: focused,
          sceneId: "logo",
          durationInFrames: 45,
        }),
    });
    expect(
      timelineStructureEqual({ left: nested, right: trimmed }),
    ).toBe(false);
    expect(studioManifestEqual({ left: nested, right: trimmed })).toBe(false);
    const logo = trimmed.tracks[0].clips[0];
    expect(logo.type).toBe("scene");
    if (logo.type === "scene") {
      expect(logo.tracks[0].clips[0].durationInFrames).toBe(45);
    }
  });

  it("adds and updates tracks", () => {
    const withTrack = addTrack({
      manifest: overlayManifest,
      title: "Badge",
      description: "Corner overlays",
    });
    expect(withTrack.tracks).toHaveLength(3);
    expect(withTrack.tracks[2].clips).toEqual([]);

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
    const scene = renamed.tracks[1].clips.find((entry) => entry.id === "title-a");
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
    const scene = next.tracks[1].clips.find((entry) => entry.id === "title-a");
    expect(scene?.props).toEqual({ headline: "Updated" });
    expect(overlayManifest.tracks[1].clips[0]?.props).toBeUndefined();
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

  it("deletes a clip without rippling later start frames", () => {
    const deleted = deleteScene({
      manifest: overlayManifest,
      sceneId: "title-a",
    });
    const overlay = scenePlacements(deleted).filter(
      (placement) => placement.trackId === "overlay",
    );
    expect(overlay.map((placement) => placement.scene.id)).toEqual(["title-b"]);
    expect(overlay[0]?.from).toBe(120);
  });

  it("refuses to delete the last remaining clip", () => {
    const withoutTitles = deleteScene({
      manifest: deleteScene({
        manifest: overlayManifest,
        sceneId: "title-a",
      }),
      sceneId: "title-b",
    });
    expect(() =>
      deleteScene({
        manifest: withoutTitles,
        sceneId: "bg",
      }),
    ).toThrow(/last clip/);
  });

  it("duplicates a clip after the original without moving neighbours", () => {
    const result = duplicateScene({
      manifest: overlayManifest,
      sceneId: "title-b",
    });
    expect(result.clipId).toBe("title-b-2");
    const overlay = scenePlacements(result.manifest).filter(
      (placement) => placement.trackId === "overlay",
    );
    const original = overlay.find((placement) => placement.scene.id === "title-b");
    const copy = overlay.find((placement) => placement.scene.id === "title-b-2");
    const titleA = overlay.find((placement) => placement.scene.id === "title-a");
    expect(titleA?.from).toBe(20);
    expect(original?.from).toBe(120);
    expect(copy?.from).toBe(200);
    expect(copy?.scene.title).toBe("Lower third B");
  });

  it("skips a tight gap when the copy would overlap the next clip", () => {
    const result = duplicateScene({
      manifest: overlayManifest,
      sceneId: "title-a",
    });
    const overlay = scenePlacements(result.manifest).filter(
      (placement) => placement.trackId === "overlay",
    );
    expect(
      overlay.find((placement) => placement.scene.id === "title-b")?.from,
    ).toBe(120);
    expect(
      overlay.find((placement) => placement.scene.id === "title-a-2")?.from,
    ).toBe(200);
  });

  it("remints nested clip ids when duplicating a scene", () => {
    const nested = parseVideoManifest({
      schemaVersion: 4,
      slug: "nested",
      title: "Nested",
      fps: 30,
      formats: [{ id: "16x9", aspectRatio: "16:9", width: 1280, height: 720 }],
      tracks: [
        {
          id: "visual",
          title: "Visual",
          clips: [
            {
              id: "welcome",
              title: "Welcome",
              type: "scene",
              durationInFrames: 90,
              tracks: [
                {
                  id: "bg",
                  title: "Background",
                  clips: [
                    {
                      id: "field",
                      title: "Field",
                      type: "component",
                      component: "field.tsx",
                      durationInFrames: 90,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    const result = duplicateScene({
      manifest: nested,
      sceneId: "welcome",
    });
    expect(result.clipId).toBe("welcome-2");
    expect(result.idMap).toEqual({
      welcome: "welcome-2",
      field: "field-2",
    });
    expect(clipTreeIds({ clip: result.manifest.tracks[0].clips[1] })).toEqual([
      "welcome-2",
      "field-2",
    ]);
  });

  it("honours reserved ids from the rest of the tree", () => {
    const result = duplicateScene({
      manifest: overlayManifest,
      sceneId: "title-a",
      reservedIds: ["title-a-2"],
    });
    expect(result.clipId).toBe("title-a-3");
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
