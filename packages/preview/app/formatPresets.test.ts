import { describe, expect, it } from "vitest";
import { formatSchema } from "@levi-putna/storyboard-schema";
import {
  ASPECT_RATIO_PRESETS,
  availableFormatPresets,
  customFormat,
  describeFormat,
} from "./formatPresets";

const uhd = { id: "uhd", aspectRatio: "16:9", width: 3840, height: 2160 };

describe("aspect ratio presets", () => {
  it("names a format by its shape", () => {
    expect(describeFormat({ format: uhd }).label).toBe("Landscape · 16:9");
    expect(
      describeFormat({
        format: { id: "x", aspectRatio: "7:3", width: 700, height: 300 },
      }).label,
    ).toBe("Custom · 7:3");
  });

  it("does not offer a shape the video already has", () => {
    const ids = availableFormatPresets({ formats: [uhd] }).map((f) => f.id);
    expect(ids).not.toContain("16x9");
    expect(ids).toContain("9x16");
  });

  it("offers only fields video.json stores, with encodable sizes", () => {
    for (const format of availableFormatPresets({ formats: [] })) {
      expect(Object.keys(format).sort()).toEqual([
        "aspectRatio",
        "height",
        "id",
        "width",
      ]);
      expect(formatSchema.safeParse(format).success).toBe(true);
    }
    for (const preset of ASPECT_RATIO_PRESETS) {
      expect(preset.width % 2).toBe(0);
      expect(preset.height % 2).toBe(0);
    }
  });
});

describe("customFormat", () => {
  it("rejects sizes MP4 export cannot encode", () => {
    expect(customFormat({ width: 1081, height: 1080 }).format).toBeUndefined();
    expect(customFormat({ width: 0, height: 1080 }).format).toBeUndefined();
    expect(customFormat({ width: 2560, height: 1080 }).format).toEqual({
      id: "2560x1080",
      aspectRatio: "64:27",
      width: 2560,
      height: 1080,
    });
  });
});
