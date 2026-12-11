import { describe, expect, it } from "vitest";
import { acceptFor, fieldKind, mediaKind } from "./mediaKind";

describe("mediaKind", () => {
  it("reads the extension, ignoring case", () => {
    expect(mediaKind({ path: "assets/clips/bad hands.MP4" })).toBe("video");
    expect(mediaKind({ path: "notes.txt" })).toBeNull();
  });
});

describe("fieldKind", () => {
  it("goes by the value when it names a media file", () => {
    expect(fieldKind({ name: "bed", value: "a/base.mp3" })).toBe("audio");
  });

  it("goes by the name for an empty src prop", () => {
    expect(fieldKind({ name: "src", value: "" })).toBe("any");
    expect(fieldKind({ name: "clipSrc", value: "" })).toBe("video");
  });

  it("leaves ordinary text alone", () => {
    expect(fieldKind({ name: "headline", value: "Hello." })).toBeNull();
  });
});

describe("acceptFor", () => {
  it("lists the extensions of one kind", () => {
    expect(acceptFor({ kind: "video" })).toBe(".mp4,.webm,.mov");
  });
});
