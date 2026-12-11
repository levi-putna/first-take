import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateVideoFile } from "@levi-putna/storyboard-schema";
import { isAllowedPreviewProject } from "./discover-projects.js";
import {
  createNeighbourVideo,
  newVideoParentDir,
  slugFromTitle,
} from "./new-video.js";

describe("slugFromTitle", () => {
  it("makes a folder name from a title", () => {
    expect(slugFromTitle({ title: "  Café: What's New?  " })).toBe(
      "cafe-whats-new",
    );
  });

  it("returns nothing when there is nothing to use", () => {
    expect(slugFromTitle({ title: "../.." })).toBe("");
  });
});

describe("createNeighbourVideo", () => {
  const workspace = () => fs.mkdtempSync(path.join(os.tmpdir(), "sb-new-"));

  it("puts the video beside the open one, where the studio can open it", () => {
    const cwd = workspace();
    const current = path.join(cwd, "videos", "intro", "video.json");
    const result = createNeighbourVideo({
      title: "Product Launch",
      manifestPath: current,
      cwd,
    });
    const expected = path.join(cwd, "videos", "product-launch", "video.json");
    expect(result).toEqual({ ok: true, manifestPath: expected });
    expect(
      validateVideoFile({ manifestPath: expected, checkAssets: true }).ok,
    ).toBe(true);
    expect(
      isAllowedPreviewProject({
        candidatePath: expected,
        currentManifestPath: current,
        cwd,
      }),
    ).toBe(true);
  });

  it("stays inside the workspace when the open video is at its root", () => {
    const cwd = workspace();
    expect(
      newVideoParentDir({ manifestPath: path.join(cwd, "video.json"), cwd }),
    ).toBe(cwd);
  });

  it("never writes into an existing folder", () => {
    const cwd = workspace();
    const manifestPath = path.join(cwd, "video.json");
    fs.mkdirSync(path.join(cwd, "taken"));
    const result = createNeighbourVideo({ title: "Taken", manifestPath, cwd });
    expect(result.ok).toBe(false);
    expect(fs.readdirSync(path.join(cwd, "taken"))).toEqual([]);
  });

  it("rejects empty and reserved names", () => {
    const cwd = workspace();
    const manifestPath = path.join(cwd, "video.json");
    for (const title of ["", "  ", "!!!", "out"]) {
      expect(createNeighbourVideo({ title, manifestPath, cwd }).ok).toBe(false);
    }
    expect(fs.readdirSync(cwd)).toEqual([]);
  });
});
