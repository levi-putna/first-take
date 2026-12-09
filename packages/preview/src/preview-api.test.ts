import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { VideoManifest } from "@levi-putna/storyboard-schema";
import {
  removeFormatFromManifestFile,
  saveScenePropsToManifestFile,
  saveStudioChangesToManifestFile,
} from "./preview-api.js";

const minimalManifest = {
  schemaVersion: 4 as const,
  slug: "solo",
  title: "Solo Video",
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 640, height: 360 }],
  tracks: [
    {
      id: "main",
      title: "Main",
      clips: [
        {
          id: "01",
          title: "Hold",
          type: "component" as const,
          component: "src/A.tsx",
          durationInFrames: 10,
          props: { headline: "Original" },
        },
        {
          id: "02",
          title: "Next",
          type: "component" as const,
          component: "src/B.tsx",
          durationInFrames: 12,
          props: { headline: "Keep me" },
        },
      ],
    },
  ],
};

/**
 * Write a compact video.json and return its path.
 */
function writeManifest({
  dir,
  manifest,
}: {
  dir: string;
  manifest?: unknown;
}): string {
  fs.mkdirSync(dir, { recursive: true });
  const manifestPath = path.join(dir, "video.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest ?? minimalManifest));
  return manifestPath;
}

describe("saveScenePropsToManifestFile", () => {
  it("writes props onto the matching scene and leaves others unchanged", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-props-"));
    const manifestPath = writeManifest({ dir });

    const result = saveScenePropsToManifestFile({
      manifestPath,
      overrides: { "01": { headline: "Updated" } },
    });

    expect(result).toEqual({ ok: true });
    const saved = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      tracks: Array<{
        clips: Array<{ id: string; props?: { headline?: string } }>;
      }>;
    };
    expect(saved.tracks[0]?.clips[0]?.props).toEqual({ headline: "Updated" });
    expect(saved.tracks[0]?.clips[1]?.props).toEqual({ headline: "Keep me" });
  });

  it("does not inject Zod defaults that were omitted from the file", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-defaults-"));
    const manifestPath = writeManifest({ dir });

    saveScenePropsToManifestFile({
      manifestPath,
      overrides: { "01": { headline: "Updated" } },
    });

    const raw = fs.readFileSync(manifestPath, "utf8");
    const saved = JSON.parse(raw) as Record<string, unknown>;
    expect(saved).not.toHaveProperty("fps");
    expect(saved).not.toHaveProperty("assetsRoot");
    const scene = (
      saved.tracks as Array<{ clips: Array<Record<string, unknown>> }>
    )[0]?.clips[0];
    expect(scene).not.toHaveProperty("gapBeforeFrames");
    expect(scene).not.toHaveProperty("visualType");
  });

  it("rejects an unknown scene id and leaves the file untouched", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-unknown-"));
    const manifestPath = writeManifest({ dir });
    const before = fs.readFileSync(manifestPath, "utf8");

    const result = saveScenePropsToManifestFile({
      manifestPath,
      overrides: { missing: { headline: "Nope" } },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toMatch(/Unknown scene id "missing"/);
    }
    expect(fs.readFileSync(manifestPath, "utf8")).toBe(before);
  });

  it("rejects an empty overrides object", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-empty-"));
    const manifestPath = writeManifest({ dir });

    const result = saveScenePropsToManifestFile({
      manifestPath,
      overrides: {},
    });

    expect(result).toEqual({
      ok: false,
      errors: ["No prop changes to save"],
    });
  });

  it("rejects non-object props", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-shape-"));
    const manifestPath = writeManifest({ dir });

    const result = saveScenePropsToManifestFile({
      manifestPath,
      overrides: { "01": "headline" },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toMatch(/must be a JSON object/);
    }
  });
});

describe("saveStudioChangesToManifestFile", () => {
  it("writes timeline timing without injecting Zod defaults", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-timeline-"));
    const manifestPath = writeManifest({ dir });

    const result = saveStudioChangesToManifestFile({
      manifestPath,
      timeline: {
        ...minimalManifest,
        fps: 30,
        assetsRoot: ".",
        tracks: [
          {
            id: "main",
            title: "Main",
            clips: [
              {
                id: "01",
                title: "Hold",
                type: "component" as const,
                component: "src/A.tsx",
                durationInFrames: 8,
                gapBeforeFrames: 0,
                props: { headline: "Original" },
              },
              {
                id: "02",
                title: "Next",
                type: "component" as const,
                component: "src/B.tsx",
                durationInFrames: 12,
                gapBeforeFrames: 4,
                props: { headline: "Keep me" },
              },
            ],
          },
        ],
      } as VideoManifest,
    });

    expect(result).toEqual({ ok: true });
    const saved = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      tracks: Array<{
        clips: Array<Record<string, unknown>>;
      }>;
    };
    expect(saved.tracks[0]?.clips[0]?.durationInFrames).toBe(8);
    expect(saved.tracks[0]?.clips[1]?.gapBeforeFrames).toBe(4);
    expect(saved.tracks[0]?.clips[0]).not.toHaveProperty("visualType");
    expect(saved.tracks[0]?.clips[1]).not.toHaveProperty("visualType");
  });

  it("writes a renamed scene title", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-scene-title-"));
    const manifestPath = writeManifest({ dir });

    const result = saveStudioChangesToManifestFile({
      manifestPath,
      timeline: {
        ...minimalManifest,
        fps: 30,
        assetsRoot: ".",
        tracks: [
          {
            id: "main",
            title: "Main",
            clips: [
              {
                ...minimalManifest.tracks[0].clips[0],
                title: "Opening hold",
                type: "component" as const,
                gapBeforeFrames: 0,
              },
              {
                ...minimalManifest.tracks[0].clips[1],
                type: "component" as const,
                gapBeforeFrames: 0,
              },
            ],
          },
        ],
      } as VideoManifest,
    });

    expect(result).toEqual({ ok: true });
    const saved = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      tracks: Array<{
        clips: Array<{ id: string; title?: string }>;
      }>;
    };
    expect(saved.tracks[0]?.clips[0]?.title).toBe("Opening hold");
    expect(saved.tracks[0]?.clips[1]?.title).toBe("Next");
  });

  it("writes a renamed video title", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-video-title-"));
    const manifestPath = writeManifest({ dir });

    const result = saveStudioChangesToManifestFile({
      manifestPath,
      timeline: {
        ...minimalManifest,
        title: "Renamed video",
        fps: 30,
        assetsRoot: ".",
        tracks: minimalManifest.tracks.map((track) => ({
          ...track,
          clips: track.clips.map((scene) => ({
            ...scene,
            type: "component" as const,
            gapBeforeFrames: 0,
          })),
        })),
      } as VideoManifest,
    });

    expect(result).toEqual({ ok: true });
    const saved = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      title?: string;
    };
    expect(saved.title).toBe("Renamed video");
  });

  it("moves a scene between tracks and saves props together", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-save-move-"));
    const manifestPath = writeManifest({
      dir,
      manifest: {
        ...minimalManifest,
        tracks: [
          {
            id: "main",
            title: "Main",
            clips: minimalManifest.tracks[0].clips,
          },
          {
            id: "overlay",
            title: "Overlay",
            clips: [],
          },
        ],
      },
    });

    const result = saveStudioChangesToManifestFile({
      manifestPath,
      timeline: {
        ...minimalManifest,
        fps: 30,
        assetsRoot: ".",
        tracks: [
          {
            id: "main",
            title: "Main",
            clips: [
              {
                ...minimalManifest.tracks[0].clips[1],
                type: "component" as const,
                gapBeforeFrames: 0,
              },
            ],
          },
          {
            id: "overlay",
            title: "Overlay",
            description: "Callouts",
            clips: [
              {
                ...minimalManifest.tracks[0].clips[0],
                type: "component" as const,
                gapBeforeFrames: 0,
              },
            ],
          },
        ],
      } as VideoManifest,
      overrides: { "01": { headline: "Moved" } },
    });

    expect(result).toEqual({ ok: true });
    const saved = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      tracks: Array<{
        id: string;
        description?: string;
        clips: Array<{ id: string; props?: { headline?: string } }>;
      }>;
    };
    expect(saved.tracks[1]?.description).toBe("Callouts");
    expect(saved.tracks[1]?.clips[0]?.id).toBe("01");
    expect(saved.tracks[1]?.clips[0]?.props).toEqual({ headline: "Moved" });
    expect(saved.tracks[0]?.clips.map((scene) => scene.id)).toEqual(["02"]);
  });
});

describe("removeFormatFromManifestFile", () => {
  it("removes the matching format and leaves the rest of the file unchanged", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-remove-format-"));
    const manifestPath = writeManifest({
      dir,
      manifest: {
        ...minimalManifest,
        formats: [
          { id: "16x9", aspectRatio: "16:9", width: 640, height: 360 },
          { id: "9x16", aspectRatio: "9:16", width: 360, height: 640 },
        ],
      },
    });

    const result = removeFormatFromManifestFile({
      manifestPath,
      formatId: "9x16",
    });

    expect(result).toEqual({ ok: true });
    const saved = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      formats: Array<{ id: string }>;
    };
    expect(saved.formats.map((entry) => entry.id)).toEqual(["16x9"]);
  });

  it("rejects deleting the last remaining format", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-remove-last-format-"));
    const manifestPath = writeManifest({ dir });
    const before = fs.readFileSync(manifestPath, "utf8");

    const result = removeFormatFromManifestFile({
      manifestPath,
      formatId: "16x9",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toMatch(/At least one aspect ratio is required/);
    }
    expect(fs.readFileSync(manifestPath, "utf8")).toBe(before);
  });

  it("rejects an unknown format id and leaves the file untouched", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-remove-missing-format-"));
    const manifestPath = writeManifest({
      dir,
      manifest: {
        ...minimalManifest,
        formats: [
          { id: "16x9", aspectRatio: "16:9", width: 640, height: 360 },
          { id: "1x1", aspectRatio: "1:1", width: 360, height: 360 },
        ],
      },
    });
    const before = fs.readFileSync(manifestPath, "utf8");

    const result = removeFormatFromManifestFile({
      manifestPath,
      formatId: "missing",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toMatch(/Format id "missing" was not found/);
    }
    expect(fs.readFileSync(manifestPath, "utf8")).toBe(before);
  });

  it("does not inject Zod defaults that were omitted from the file", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-remove-format-defaults-"));
    const manifestPath = writeManifest({
      dir,
      manifest: {
        ...minimalManifest,
        formats: [
          { id: "16x9", aspectRatio: "16:9", width: 640, height: 360 },
          { id: "9x16", aspectRatio: "9:16", width: 360, height: 640 },
        ],
      },
    });

    removeFormatFromManifestFile({
      manifestPath,
      formatId: "9x16",
    });

    const saved = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<
      string,
      unknown
    >;
    expect(saved).not.toHaveProperty("fps");
    expect(saved).not.toHaveProperty("assetsRoot");
  });
});
