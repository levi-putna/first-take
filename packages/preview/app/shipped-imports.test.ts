import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Vitest runs from the repo root.
const appDir = path.resolve(process.cwd(), "packages/preview/app");

describe("studio sources", () => {
  it("only import files that ship with the package", () => {
    // Only app/ is published, so a relative import that leaves it breaks installs.
    const offenders = fs
      .readdirSync(appDir)
      .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
      .filter((name) =>
        /from\s+["']\.\.\//.test(
          fs.readFileSync(path.join(appDir, name), "utf8"),
        ),
      );
    expect(offenders).toEqual([]);
  });
});
