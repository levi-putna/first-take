import { describe, expect, it } from "vitest";
import {
  ROOT_FOCUS_PATH_KEY,
  focusPathKey,
  recallPixelsPerFrame,
  rememberPixelsPerFrame,
  timelineZoomMemoryKey,
} from "./focusPath.js";

describe("focusPathKey", () => {
  it("uses the root sentinel for an empty stack", () => {
    expect(focusPathKey({ focusStack: [] })).toBe(ROOT_FOCUS_PATH_KEY);
    expect(ROOT_FOCUS_PATH_KEY).toBe("root");
  });

  it("joins nested clip ids with encoding", () => {
    expect(focusPathKey({ focusStack: ["welcome"] })).toBe("welcome");
    expect(focusPathKey({ focusStack: ["outer", "inner"] })).toBe(
      "outer/inner",
    );
    expect(focusPathKey({ focusStack: ["a/b"] })).toBe("a%2Fb");
  });
});

describe("timelineZoomMemoryKey", () => {
  it("matches the focus path when not isolating", () => {
    expect(
      timelineZoomMemoryKey({ focusStack: [], isolatedSceneId: null }),
    ).toBe("root");
    expect(
      timelineZoomMemoryKey({ focusStack: ["welcome"] }),
    ).toBe("welcome");
  });

  it("namespaces isolate under the current focus path", () => {
    expect(
      timelineZoomMemoryKey({
        focusStack: ["welcome"],
        isolatedSceneId: "lockup",
      }),
    ).toBe("welcome::isolate:lockup");
    expect(
      timelineZoomMemoryKey({
        focusStack: [],
        isolatedSceneId: "hook",
      }),
    ).toBe("root::isolate:hook");
  });
});

describe("rememberPixelsPerFrame / recallPixelsPerFrame", () => {
  it("round-trips zoom per memory key", () => {
    const memory = rememberPixelsPerFrame({
      memory: {},
      memoryKey: "welcome",
      pixelsPerFrame: 4.5,
    });
    expect(
      recallPixelsPerFrame({ memory, memoryKey: "welcome" }),
    ).toBe(4.5);
    expect(
      recallPixelsPerFrame({ memory, memoryKey: "root" }),
    ).toBeUndefined();
  });
});
