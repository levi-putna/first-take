import { describe, expect, it } from "vitest";
import { fileOrder, isSoundOnlySource, screenOrder } from "./trackOrder";

const fileIds = ["background", "graphics", "music"];
const soundIds = new Set(["music"]);

describe("isSoundOnlySource", () => {
  it("ignores generics but not visible markup", () => {
    expect(
      isSoundOnlySource({
        source: "const a = useRef<number>(0); return <Audio src={s} />;",
      }),
    ).toBe(true);
    expect(
      isSoundOnlySource({ source: "<AbsoluteFill><Audio /></AbsoluteFill>" }),
    ).toBe(true);
    expect(
      isSoundOnlySource({
        source: '<AbsoluteFill style={{ background: "red" }}><Audio />',
      }),
    ).toBe(false);
    expect(isSoundOnlySource({ source: "<div><Audio /></div>" })).toBe(false);
  });
});

describe("track order", () => {
  it("puts the front layer on top and sound at the bottom", () => {
    expect(screenOrder({ fileIds, soundIds })).toEqual([
      "graphics",
      "background",
      "music",
    ]);
  });

  it("lets sound tracks swap with each other", () => {
    expect(
      fileOrder({
        fileIds: ["graphics", "music", "voice"],
        soundIds: new Set(["music", "voice"]),
        screenIds: ["graphics", "voice", "music"],
      }),
    ).toEqual(["graphics", "voice", "music"]);
  });

  it("rearranges layers without moving sound in the file", () => {
    expect(
      fileOrder({
        fileIds,
        soundIds,
        screenIds: ["background", "graphics", "music"],
      }),
    ).toEqual(["graphics", "background", "music"]);
  });
});
