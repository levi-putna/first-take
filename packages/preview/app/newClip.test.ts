import { describe, expect, it } from "vitest";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { clipForComponent, componentName } from "./newClip";

const manifest = {
  fps: 30,
  tracks: [
    {
      id: "v",
      clips: [
        {
          id: "title-card",
          title: "Intro",
          type: "component",
          component: "src/TitleCard.tsx",
          durationInFrames: 45,
          gapBeforeFrames: 0,
          props: { headline: "Hi" },
        },
      ],
    },
  ],
} as unknown as VideoManifest;

describe("new clips", () => {
  it("names a clip after its file", () => {
    expect(componentName({ path: "src/scenes/02-TitleCard.tsx" })).toBe(
      "Title card",
    );
  });

  it("copies length and props from an existing use, with a new id", () => {
    const { clip, uses } = clipForComponent({
      manifest,
      path: "src/TitleCard.tsx",
    });
    expect(uses).toBe(1);
    expect(clip).toMatchObject({
      id: "title-card-2",
      durationInFrames: 45,
      props: { headline: "Hi" },
    });
  });

  it("starts an unused component at three seconds", () => {
    const { clip } = clipForComponent({ manifest, path: "src/Other.tsx" });
    expect(clip.durationInFrames).toBe(90);
    expect(clip.props).toBeUndefined();
  });
});
