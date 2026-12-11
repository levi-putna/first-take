import { describe, expect, it } from "vitest";
import { expectedFps, isBelowExpected } from "./frameRate";

describe("preview frame rate", () => {
  it("expects fewer frames only when playing slower than normal", () => {
    expect(expectedFps({ fps: 30, rate: 0.5 })).toBe(15);
    expect(expectedFps({ fps: 30, rate: -2 })).toBe(30);
  });

  it("allows timer jitter before calling it slow", () => {
    expect(isBelowExpected({ measured: 28, expected: 30 })).toBe(false);
    expect(isBelowExpected({ measured: 22, expected: 30 })).toBe(true);
  });
});
