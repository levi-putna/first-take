import { describe, expect, it } from "vitest";
import { clampTimelineViewport } from "./TimelineFocusBar.js";

describe("clampTimelineViewport", () => {
  it("keeps the window span when panned past the right edge", () => {
    const viewport = clampTimelineViewport({
      startFrame: 500,
      endFrame: 800,
      durationInFrames: 600,
      minVisibleFrames: 30,
    });
    expect(viewport.endFrame - viewport.startFrame).toBe(300);
    expect(viewport).toEqual({ startFrame: 300, endFrame: 600 });
  });

  it("keeps the window span when panned past the left edge", () => {
    const viewport = clampTimelineViewport({
      startFrame: -100,
      endFrame: 200,
      durationInFrames: 600,
      minVisibleFrames: 30,
    });
    expect(viewport.endFrame - viewport.startFrame).toBe(300);
    expect(viewport).toEqual({ startFrame: 0, endFrame: 300 });
  });

  it("does not collapse a resize past the right edge down to the minimum zoom", () => {
    const viewport = clampTimelineViewport({
      startFrame: 400,
      endFrame: 700,
      durationInFrames: 600,
      minVisibleFrames: 30,
    });
    expect(viewport.endFrame - viewport.startFrame).toBe(300);
    expect(viewport.endFrame).toBe(600);
    expect(viewport.startFrame).toBe(300);
  });

  it("still enforces the minimum span when the window is too small", () => {
    const viewport = clampTimelineViewport({
      startFrame: 100,
      endFrame: 110,
      durationInFrames: 600,
      minVisibleFrames: 30,
    });
    expect(viewport).toEqual({ startFrame: 100, endFrame: 130 });
  });

  it("slides a too-small window back from the right edge to the minimum span", () => {
    const viewport = clampTimelineViewport({
      startFrame: 590,
      endFrame: 600,
      durationInFrames: 600,
      minVisibleFrames: 30,
    });
    expect(viewport).toEqual({ startFrame: 570, endFrame: 600 });
  });

  it("fits a window larger than the piece to the full duration", () => {
    const viewport = clampTimelineViewport({
      startFrame: -50,
      endFrame: 800,
      durationInFrames: 600,
      minVisibleFrames: 30,
    });
    expect(viewport).toEqual({ startFrame: 0, endFrame: 600 });
  });

  it("returns whole frames when the duration includes a trailing gutter fraction", () => {
    const viewport = clampTimelineViewport({
      startFrame: 4000,
      endFrame: 5400,
      durationInFrames: 5318.89,
      minVisibleFrames: 30,
    });
    expect(viewport).toEqual({ startFrame: 3919, endFrame: 5319 });
  });
});
