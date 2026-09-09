import { describe, expect, it } from "vitest";
import {
  effectiveVideoEndAtSeconds,
  videoClipDurationInFrames,
} from "./Video.js";

describe("videoClipDurationInFrames", () => {
  it("uses explicit endAt trim window", () => {
    expect(
      videoClipDurationInFrames({
        startFromSeconds: 10,
        endAtSeconds: 30,
        fps: 30,
      }),
    ).toBe(600);
  });

  it("uses sequence duration when endAt is omitted", () => {
    expect(
      videoClipDurationInFrames({
        startFromSeconds: 0,
        fps: 30,
        sequenceDurationInFrames: 857,
      }),
    ).toBe(857);
  });

  it("requires endAt or sequence duration", () => {
    expect(() =>
      videoClipDurationInFrames({
        startFromSeconds: 0,
        fps: 30,
      }),
    ).toThrow(/endAtSeconds or sequenceDurationInFrames/);
  });
});

describe("effectiveVideoEndAtSeconds", () => {
  it("returns explicit endAt when provided", () => {
    expect(
      effectiveVideoEndAtSeconds({
        startFromSeconds: 0,
        endAtSeconds: 8,
        clipDurationInFrames: 240,
        fps: 30,
      }),
    ).toBe(8);
  });

  it("derives media end from sequence duration when endAt is omitted", () => {
    expect(
      effectiveVideoEndAtSeconds({
        startFromSeconds: 0,
        clipDurationInFrames: 857,
        fps: 30,
      }),
    ).toBeCloseTo(28.566666, 4);
  });
});
