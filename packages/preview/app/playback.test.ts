import { describe, expect, it } from "vitest";
import { advanceFrame, markRange, nextCut, playBounds } from "./loopRange";
import { shortcutFor } from "./shortcuts";

const press = (code: string, extra: Partial<KeyboardEvent> = {}) =>
  shortcutFor({
    code,
    key: "",
    shiftKey: false,
    altKey: false,
    metaKey: false,
    ctrlKey: false,
    ...extra,
  });

describe("loop range", () => {
  it("replaces a range when the edges cross", () => {
    expect(markRange({ range: { in: 50 }, edge: "out", frame: 10 })).toEqual({
      out: 10,
    });
  });

  it("only limits playback while looping", () => {
    const range = { in: 10, out: 19 };
    expect(playBounds({ range, duration: 100, loop: false })).toEqual({
      start: 0,
      end: 99,
    });
    expect(playBounds({ range, duration: 100, loop: true })).toEqual({
      start: 10,
      end: 19,
    });
  });

  it("wraps in both directions, or stops at the edge", () => {
    const bounds = { start: 10, end: 19 };
    expect(
      advanceFrame({ frame: 19, steps: 1, loop: true, ...bounds }).frame,
    ).toBe(10);
    expect(
      advanceFrame({ frame: 10, steps: -1, loop: true, ...bounds }).frame,
    ).toBe(19);
    expect(
      advanceFrame({ frame: 18, steps: 4, loop: false, ...bounds }),
    ).toEqual({ frame: 19, stop: true });
  });

  it("finds the next and previous cut", () => {
    const clips = [{ startFrame: 10, durationInFrames: 20 }];
    expect(nextCut({ clips, frame: 10, direction: 1, last: 99 })).toBe(30);
    expect(nextCut({ clips, frame: 10, direction: -1, last: 99 })).toBe(0);
  });
});

describe("shortcuts", () => {
  it("maps common editor keys", () => {
    expect(press("ArrowLeft", { shiftKey: true })).toEqual({
      type: "step",
      frames: -10,
    });
    expect(press("Backspace", { shiftKey: true })).toEqual({
      type: "delete",
      ripple: true,
    });
    expect(press("KeyD", { metaKey: true })).toEqual({ type: "duplicate" });
  });

  it("leaves browser shortcuts alone", () => {
    expect(press("KeyR", { metaKey: true })).toBeNull();
    expect(press("KeyL", { ctrlKey: true })).toBeNull();
  });
});
