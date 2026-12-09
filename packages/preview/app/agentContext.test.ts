import { describe, expect, it } from "vitest";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import { buildAgentContext, formatForAgent, indexClips } from "./agentContext";

const manifest = {
  schemaVersion: 4,
  slug: "demo",
  title: "Demo",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1920, height: 1080 }],
  tracks: [
    {
      id: "main",
      title: "Main",
      clips: [
        {
          id: "intro",
          title: "Intro",
          type: "scene",
          durationInFrames: 120,
          gapBeforeFrames: 30,
          tracks: [
            {
              id: "inner",
              clips: [
                {
                  id: "title",
                  title: "Title",
                  type: "component",
                  component: "src/Title.tsx",
                  props: { headline: "Hello" },
                  durationInFrames: 60,
                  gapBeforeFrames: 10,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
} as unknown as VideoManifest;

describe("agent context", () => {
  it("places nested clips in the whole video", () => {
    const title = indexClips({ manifest }).find((c) => c.id === "title")!;
    expect(title.startFrame).toBe(40);
    expect(title.endFrame).toBe(100);
    expect(title.inside).toEqual(["Intro"]);
    expect(title.track).toBe("inner");
  });

  it("reports the selection and what plays at the playhead", () => {
    const context = buildAgentContext({
      manifest,
      file: "video.json",
      formatId: "16x9",
      selection: ["title", "gone"],
      focusStack: [],
      frame: 45,
    });
    expect(context.selected).toHaveLength(1);
    expect(context.selected[0]).toMatchObject({
      id: "title",
      component: "src/Title.tsx",
      props: { headline: "Hello" },
    });
    expect(context.playhead).toMatchObject({ frame: 45, time: "00:01:15" });
    expect(context.atPlayhead.map((c) => c.id)).toEqual(["title"]);
    expect(context.video.format).toEqual({ id: "16x9", width: 1920, height: 1080 });
  });

  it("counts the playhead from the start of the scene being edited", () => {
    const context = buildAgentContext({
      manifest,
      file: "video.json",
      formatId: "16x9",
      selection: [],
      focusStack: ["intro"],
      frame: 15,
    });
    // The scene starts at frame 30, so this is frame 45 of the video.
    expect(context.playhead.frame).toBe(45);
    expect(context.playhead.inside).toEqual(["Intro"]);
  });

  it("writes text an agent can use", () => {
    const text = formatForAgent({
      context: buildAgentContext({
        manifest,
        file: "video.json",
        formatId: "16x9",
        selection: ["title"],
        focusStack: [],
        frame: 45,
      }),
    });
    expect(text).toContain("“Title” (id title), file src/Title.tsx");
    expect(text).toContain("inside \"Intro\"");
    expect(text).toContain("Hello");
  });
});
