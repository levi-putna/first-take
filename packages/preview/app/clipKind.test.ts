import { describe, expect, it } from "vitest";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { clipKind, singleClipManifest } from "./clipKind";

describe("clipKind", () => {
  it("reads the media tags in a component", () => {
    const type = "component";
    expect(clipKind({ type, source: '<Video src="a" />', hasAudio: true })).toBe(
      "video",
    );
    expect(clipKind({ type, source: "<Img\n src={a}/>", hasAudio: false })).toBe(
      "image",
    );
    expect(clipKind({ type, source: "<VideoCard />", hasAudio: false })).toBe(
      "component",
    );
    expect(clipKind({ type, hasAudio: true })).toBe("audio");
    expect(clipKind({ type: "scene", hasAudio: true })).toBe("scene");
  });
});

describe("singleClipManifest", () => {
  it("starts at zero with ids that cannot collide with real clips", () => {
    const result = singleClipManifest({
      manifest: { tracks: [] } as unknown as VideoManifest,
      clip: {
        id: "nest",
        title: "Nest",
        type: "scene",
        durationInFrames: 10,
        gapBeforeFrames: 50,
        tracks: [
          {
            id: "t",
            clips: [
              {
                id: "leaf",
                title: "Leaf",
                type: "component",
                component: "A.tsx",
                durationInFrames: 10,
                gapBeforeFrames: 0,
              },
            ],
          },
        ],
      },
    });
    const [clip] = result.tracks[0].clips;
    expect(clip.gapBeforeFrames).toBe(0);
    expect(JSON.stringify(clip)).toContain('"hover:leaf"');
  });
});
