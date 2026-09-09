import { describe, expect, it } from "vitest";
import {
  allClipPlacementsFromManifest,
  allClipStartFrames,
  contentDurationInFrames,
  mergeClipProps,
  parseVideoManifest,
  sceneIntrinsicDurationInFrames,
  scenePlacements,
  totalDurationInFrames,
  trackDurationInFrames,
  validateSceneDurations,
  validateUniqueClipIds,
} from "./index.js";

const base = {
  schemaVersion: 4 as const,
  slug: "test",
  title: "Test",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1920, height: 1080 }],
  tracks: [
    {
      id: "main",
      clips: [
        {
          id: "01",
          title: "Hook",
          type: "component" as const,
          component: "scenes/01.tsx",
          durationInFrames: 90,
        },
        {
          id: "02",
          title: "Fix",
          type: "component" as const,
          component: "scenes/02.tsx",
          durationInFrames: 120,
        },
      ],
    },
  ],
};

describe("duration helpers", () => {
  it("computes track duration as sum of gaps and clips (90+120=210)", () => {
    const manifest = parseVideoManifest(base);
    expect(trackDurationInFrames({ track: manifest.tracks[0] })).toBe(210);
    expect(contentDurationInFrames(manifest)).toBe(210);
    expect(totalDurationInFrames(manifest)).toBe(210);
  });

  it("uses the longest track as composition duration", () => {
    const manifest = parseVideoManifest({
      ...base,
      tracks: [
        {
          id: "visual",
          clips: [
            {
              id: "a",
              title: "A",
              type: "component" as const,
              component: "a.tsx",
              durationInFrames: 60,
            },
          ],
        },
        {
          id: "bed",
          clips: [
            {
              id: "bed",
              title: "Bed",
              type: "component" as const,
              component: "bed.tsx",
              durationInFrames: 180,
            },
          ],
        },
      ],
    });
    expect(totalDurationInFrames(manifest)).toBe(180);
  });

  it("includes gapBeforeFrames in track length", () => {
    const manifest = parseVideoManifest({
      ...base,
      tracks: [
        {
          id: "overlay",
          clips: [
            {
              id: "a",
              title: "A",
              type: "component" as const,
              component: "a.tsx",
              durationInFrames: 30,
              gapBeforeFrames: 20,
            },
            {
              id: "b",
              title: "B",
              type: "component" as const,
              component: "b.tsx",
              durationInFrames: 40,
              gapBeforeFrames: 15,
            },
          ],
        },
      ],
    });
    expect(totalDurationInFrames(manifest)).toBe(105);
    const placements = scenePlacements(manifest);
    expect(placements[0].from).toBe(20);
    expect(placements[1].from).toBe(65);
  });

  it("rejects duplicate clip ids across tracks and nests", () => {
    const manifest = parseVideoManifest({
      ...base,
      tracks: [
        {
          id: "a",
          clips: [base.tracks[0].clips[0]],
        },
        {
          id: "b",
          clips: [{ ...base.tracks[0].clips[0], title: "Copy" }],
        },
      ],
    });
    expect(validateUniqueClipIds(manifest).length).toBeGreaterThan(0);
  });

  it("computes nested scene intrinsic duration and validates trim", () => {
    const manifest = parseVideoManifest({
      ...base,
      tracks: [
        {
          id: "visual",
          clips: [
            {
              id: "welcome",
              title: "Welcome",
              type: "scene" as const,
              durationInFrames: 90,
              props: { label: "First Take" },
              tracks: [
                {
                  id: "bg",
                  clips: [
                    {
                      id: "field",
                      title: "Field",
                      type: "component" as const,
                      component: "bg.tsx",
                      durationInFrames: 90,
                    },
                  ],
                },
                {
                  id: "sfx",
                  clips: [
                    {
                      id: "hit",
                      title: "Hit",
                      type: "component" as const,
                      component: "sfx.tsx",
                      durationInFrames: 20,
                      gapBeforeFrames: 30,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    const welcome = manifest.tracks[0].clips[0];
    expect(welcome.type).toBe("scene");
    if (welcome.type !== "scene") return;
    expect(sceneIntrinsicDurationInFrames({ scene: welcome })).toBe(90);
    expect(validateSceneDurations(manifest)).toEqual([]);

    const tooLong = parseVideoManifest({
      ...base,
      tracks: [
        {
          id: "visual",
          clips: [
            {
              ...welcome,
              durationInFrames: 120,
            },
          ],
        },
      ],
    });
    expect(validateSceneDurations(tooLong).length).toBeGreaterThan(0);
  });

  it("merges ancestor props with clip wins", () => {
    expect(
      mergeClipProps({
        ancestors: [{ props: { label: "Outer", volumePercent: 70 } }],
        clip: { props: { volumePercent: 40, src: "a.wav" } },
        override: { label: "Live" },
      }),
    ).toEqual({
      label: "Live",
      volumePercent: 40,
      src: "a.wav",
    });
  });

  it("computes composition-absolute starts for nested component clips", () => {
    const manifest = parseVideoManifest({
      ...base,
      tracks: [
        {
          id: "visual",
          clips: [
            {
              id: "welcome",
              title: "Welcome",
              type: "scene" as const,
              durationInFrames: 90,
              tracks: [
                {
                  id: "sfx",
                  clips: [
                    {
                      id: "hit-a",
                      title: "Hit A",
                      type: "component" as const,
                      component: "hit.tsx",
                      durationInFrames: 15,
                      gapBeforeFrames: 15,
                    },
                    {
                      id: "hit-b",
                      title: "Hit B",
                      type: "component" as const,
                      component: "hit.tsx",
                      durationInFrames: 15,
                      gapBeforeFrames: 15,
                    },
                  ],
                },
              ],
            },
            {
              id: "hold",
              title: "Hold",
              type: "component" as const,
              component: "hold.tsx",
              durationInFrames: 60,
            },
          ],
        },
      ],
    });

    const nested = allClipPlacementsFromManifest(manifest).filter(
      (placement) => placement.clip.id === "hit-b",
    );
    expect(nested).toHaveLength(1);
    expect(nested[0].from).toBe(45);

    expect(allClipStartFrames(manifest)).toEqual([15, 45, 90]);
  });
});
