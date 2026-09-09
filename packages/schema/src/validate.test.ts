import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertAssetsExist,
  collectComponentPaths,
  parseVideoManifest,
  resolveAssetPath,
  resolveComponentPath,
  sceneStartFrames,
  validateVideoFile,
} from "./index.js";

const base = {
  schemaVersion: 4 as const,
  slug: "test",
  title: "Test",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1920, height: 1080 }],
  tracks: [
    {
      id: "main",
      clips: [
        {
          id: "01",
          title: "Hook",
          type: "component" as const,
          component: "scenes/01.tsx",
          durationInFrames: 90,
        },
        {
          id: "02",
          title: "Fix",
          type: "component" as const,
          component: "scenes/02.tsx",
          durationInFrames: 120,
        },
      ],
    },
  ],
};

describe("sceneStartFrames", () => {
  it("lists clip start frames on a single track", () => {
    const manifest = parseVideoManifest(base);
    expect(sceneStartFrames(manifest)).toEqual([0, 90]);
  });
});

describe("asset helpers", () => {
  it("resolves assets relative to manifest + assetsRoot", () => {
    const abs = resolveAssetPath({
      manifestPath: "/proj/video.json",
      assetsRoot: ".",
      relativePath: "assets/audio/a.mp3",
    });
    expect(abs).toBe(path.resolve("/proj/assets/audio/a.mp3"));
  });

  it("resolves component paths relative to the manifest", () => {
    expect(
      resolveComponentPath({
        manifestPath: "/proj/video.json",
        componentPath: "src/scenes/A.tsx",
      }),
    ).toBe(path.resolve("/proj/src/scenes/A.tsx"));
  });

  it("collects unique component paths across tracks and nests", () => {
    const manifest = parseVideoManifest({
      ...base,
      tracks: [
        ...base.tracks,
        {
          id: "bed",
          clips: [
            {
              id: "bed",
              title: "Bed",
              type: "component" as const,
              component: "src/scenes/Bed.tsx",
              durationInFrames: 90,
            },
          ],
        },
        {
          id: "nest-lane",
          clips: [
            {
              id: "welcome",
              title: "Welcome",
              type: "scene" as const,
              durationInFrames: 30,
              tracks: [
                {
                  id: "inner",
                  clips: [
                    {
                      id: "logo",
                      title: "Logo",
                      type: "component" as const,
                      component: "src/scenes/Logo.tsx",
                      durationInFrames: 30,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(collectComponentPaths(manifest).sort()).toEqual(
      [
        "scenes/01.tsx",
        "scenes/02.tsx",
        "src/scenes/Bed.tsx",
        "src/scenes/Logo.tsx",
      ].sort(),
    );
  });

  it("reports missing audio assets from resolved props", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-assets-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(manifestPath, "{}");
    const manifest = parseVideoManifest({
      ...base,
      tracks: [
        {
          id: "main",
          clips: [
            {
              ...base.tracks[0].clips[0],
              props: { bed: "missing-bed.mp3" },
            },
          ],
        },
      ],
    });
    const errors = assertAssetsExist({ manifest, manifestPath });
    expect(errors.some((e) => e.includes("missing-bed.mp3"))).toBe(true);
  });
});

describe("validateVideoFile", () => {
  it("accepts a valid on-disk manifest without audio", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-valid-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(manifestPath, JSON.stringify(base));
    const result = validateVideoFile({
      manifestPath,
      checkAssets: false,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.manifest.slug).toBe("test");
  });

  it("rejects missing files", () => {
    const result = validateVideoFile({
      manifestPath: path.join(os.tmpdir(), "does-not-exist-video.json"),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toMatch(/not found/i);
  });

  it("rejects invalid JSON", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-badjson-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(manifestPath, "{not json");
    const result = validateVideoFile({ manifestPath });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toMatch(/Invalid JSON/);
  });

  it("rejects schema errors", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-schema-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({ schemaVersion: 4, slug: "x" }),
    );
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    expect(result.ok).toBe(false);
  });

  it("rejects schemaVersion 3 manifests", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-v3-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        ...base,
        schemaVersion: 3,
        tracks: [
          {
            id: "main",
            scenes: [
              {
                id: "01",
                title: "Hook",
                visualType: "component",
                component: "scenes/01.tsx",
                durationInFrames: 90,
              },
            ],
          },
        ],
      }),
    );
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("schemaVersion 3"))).toBe(
        true,
      );
    }
  });

  it("rejects schemaVersion 2 manifests", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-v2-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({ ...base, schemaVersion: 2 }),
    );
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("schemaVersion 2"))).toBe(
        true,
      );
    }
  });

  it("rejects transitionIn on clips", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-trans-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        ...base,
        tracks: [
          {
            id: "main",
            clips: [
              {
                ...base.tracks[0].clips[0],
                transitionIn: { type: "fade", durationInFrames: 10 },
              },
            ],
          },
        ],
      }),
    );
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("transitionIn"))).toBe(true);
    }
  });

  it("accepts empty tracks when another track has clips", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-empty-track-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        ...base,
        tracks: [
          base.tracks[0],
          {
            id: "overlay",
            title: "Overlay",
            description: "Lower thirds and badges",
            clips: [],
          },
        ],
      }),
    );
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    expect(result.ok).toBe(true);
  });

  it("rejects manifests where every track is empty", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-all-empty-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        ...base,
        tracks: [{ id: "empty", title: "Empty", clips: [] }],
      }),
    );
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("At least one track"))).toBe(
        true,
      );
    }
  });

  it("accepts nested scene clips", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-nest-"));
    const manifestPath = path.join(dir, "video.json");
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        ...base,
        tracks: [
          {
            id: "visual",
            clips: [
              {
                id: "welcome",
                title: "Welcome",
                type: "scene",
                durationInFrames: 60,
                tracks: [
                  {
                    id: "bg",
                    clips: [
                      {
                        id: "field",
                        title: "Field",
                        type: "component",
                        component: "bg.tsx",
                        durationInFrames: 60,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    const result = validateVideoFile({ manifestPath, checkAssets: false });
    expect(result.ok).toBe(true);
  });
});
