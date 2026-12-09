import { describe, expect, it } from "vitest";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { classifyExternalChange } from "./externalChange";
import { validFocusStack } from "./timelineEdit";

const base: VideoManifest = {
  schemaVersion: 4,
  slug: "demo",
  title: "Demo",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1920, height: 1080 }],
  assetsRoot: ".",
  tracks: [
    {
      id: "main",
      clips: [
        {
          id: "scene",
          title: "Scene",
          type: "scene",
          durationInFrames: 30,
          gapBeforeFrames: 0,
          tracks: [],
        },
      ],
    },
  ],
};

const mine = { ...base, title: "Mine" };
const theirs = { ...base, title: "Theirs" };

describe("classifyExternalChange", () => {
  it("takes the file when there is nothing unsaved", () => {
    expect(
      classifyExternalChange({ saved: base, working: base, disk: theirs }),
    ).toBe("reload");
  });

  it("asks when both sides changed", () => {
    expect(
      classifyExternalChange({ saved: base, working: mine, disk: theirs }),
    ).toBe("conflict");
  });

  it("keeps unsaved edits when only formats changed", () => {
    const disk = {
      ...base,
      formats: [
        ...base.formats,
        { id: "1x1", aspectRatio: "1:1", width: 1080, height: 1080 },
      ],
    };
    expect(
      classifyExternalChange({ saved: base, working: mine, disk }),
    ).toBe("unrelated");
  });

  it("recognises a file that already matches the screen", () => {
    expect(
      classifyExternalChange({ saved: base, working: mine, disk: mine }),
    ).toBe("matches");
  });
});

describe("validFocusStack", () => {
  it("drops scenes that no longer exist", () => {
    expect(
      validFocusStack({ manifest: base, focusStack: ["scene", "gone"] }),
    ).toEqual(["scene"]);
    expect(validFocusStack({ manifest: base, focusStack: ["gone"] })).toEqual(
      [],
    );
  });
});
