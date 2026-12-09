import { describe, expect, it } from "vitest";
import {
  moveOutcome,
  signedTimecode,
  snapEdges,
  snapThreshold,
  trimOutcome,
} from "./dragFeedback";

const b = { sceneId: "b", title: "B", from: 100, durationInFrames: 50 };

describe("snapping", () => {
  it("snaps by distance on screen, not a fixed number of frames", () => {
    expect(snapThreshold({ pixelsPerFrame: 0.1 })).toBe(80);
    expect(snapThreshold({ pixelsPerFrame: 20 })).toBe(1);
  });

  it("snaps either end of a moving clip and says where", () => {
    const base = { duration: 30, targets: [0, 100], threshold: 5 };
    expect(snapEdges({ ...base, start: 98 })).toEqual({
      start: 100,
      line: 100,
    });
    expect(snapEdges({ ...base, start: 72 })).toEqual({
      start: 70,
      line: 100,
    });
    expect(snapEdges({ ...base, start: 40 })).toEqual({
      start: 40,
      line: null,
    });
  });
});

describe("why an edit is limited", () => {
  it("names the clip a move overlaps and where it will land", () => {
    const outcome = moveOutcome({
      sceneId: "a",
      start: 80,
      duration: 30,
      others: [b],
    });
    expect(outcome.landing).toBe(70);
    expect(outcome.reason).toContain("“B”");
  });

  it("says when the clip will not move after all", () => {
    const outcome = moveOutcome({
      sceneId: "a",
      start: 80,
      duration: 30,
      others: [b],
      origin: 70,
    });
    expect(outcome.reason).toContain("stay where it is");
  });

  it("holds a trim at the next clip unless ripple is on", () => {
    const base = { start: 0, requested: 120, next: b };
    expect(trimOutcome({ ...base, ripple: false }).duration).toBe(100);
    expect(trimOutcome({ ...base, ripple: true })).toEqual({
      duration: 120,
      reason: null,
    });
  });

  it("holds a scene at the length of its contents", () => {
    const outcome = trimOutcome({
      start: 0,
      requested: 90,
      contentLength: 60,
      ripple: true,
    });
    expect(outcome.duration).toBe(60);
    expect(outcome.reason).toContain("scene");
  });

  it("signs a change in length", () => {
    expect(signedTimecode({ frames: -45, fps: 30 })).toBe("−00:01:15");
  });
});
