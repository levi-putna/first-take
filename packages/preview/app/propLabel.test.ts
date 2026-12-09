import { describe, expect, it } from "vitest";
import { propLabel } from "./propLabel";

describe("propLabel", () => {
  it("spells prop names as words", () => {
    expect(propLabel({ name: "headlineText" })).toBe("Headline text");
    expect(propLabel({ name: "accent_colour" })).toBe("Accent colour");
  });
});
