import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildProjectModule,
  loadProjectState,
  projectSignature,
  readRevision,
  writeFileAtomic,
  listComponentFiles,
} from "./project-state.js";
import { saveFromStudio } from "./preview-api.js";
import { isLocalHost, writeRefusal } from "./request-guard.js";

const manifest = {
  schemaVersion: 4 as const,
  slug: "demo",
  title: "Demo",
  fps: 30,
  formats: [{ id: "16x9", aspectRatio: "16:9", width: 1920, height: 1080 }],
  assetsRoot: ".",
  tracks: [
    {
      id: "main",
      clips: [
        {
          id: "one",
          title: "One",
          type: "component" as const,
          component: "One.tsx",
          durationInFrames: 30,
          gapBeforeFrames: 0,
        },
      ],
    },
  ],
};

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "first-take-state-"));
  file = path.join(dir, "video.json");
  fs.writeFileSync(file, JSON.stringify(manifest));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("project state", () => {
  it("keeps the last good manifest while the file is invalid", () => {
    fs.writeFileSync(file, "{ broken");
    const state = loadProjectState({ manifestPath: file, fallback: manifest });
    expect(state.manifest.title).toBe("Demo");
    expect(state.errors.length).toBeGreaterThan(0);
  });

  it("notices a component file appearing", () => {
    const state = loadProjectState({ manifestPath: file, fallback: manifest });
    const before = projectSignature({ state });
    expect(buildProjectModule({ state })).toContain("Component file not found");

    fs.writeFileSync(path.join(dir, "One.tsx"), "export default () => null;");
    expect(projectSignature({ state })).not.toBe(before);
    expect(buildProjectModule({ state })).toContain("import(");
  });

  it("replaces files without leaving temporary files behind", () => {
    writeFileAtomic({ filePath: file, contents: "next" });
    expect(fs.readFileSync(file, "utf8")).toBe("next");
    expect(fs.readdirSync(dir)).toEqual(["video.json"]);
  });
});

describe("saveFromStudio", () => {
  it("refuses to overwrite a file that changed since the studio read it", () => {
    const baseRevision = readRevision({ filePath: file });
    const agentEdit = JSON.stringify({ ...manifest, title: "Agent" });
    fs.writeFileSync(file, agentEdit);

    const result = saveFromStudio({
      manifestPath: file,
      overrides: { one: { label: "mine" } },
      baseRevision,
    });

    expect(result).toMatchObject({ ok: false, conflict: true });
    expect(fs.readFileSync(file, "utf8")).toBe(agentEdit);
  });

  it("saves against the current file and returns its new revision", () => {
    const result = saveFromStudio({
      manifestPath: file,
      overrides: { one: { label: "mine" } },
      baseRevision: readRevision({ filePath: file }),
    });
    expect(result).toEqual({
      ok: true,
      revision: readRevision({ filePath: file }),
    });
  });
});

describe("request guard", () => {
  it("only answers to local host names", () => {
    expect(isLocalHost({ host: "127.0.0.1:3333" })).toBe(true);
    expect(isLocalHost({ host: "localhost:3333" })).toBe(true);
    expect(isLocalHost({ host: "[::1]:3333" })).toBe(true);
    expect(isLocalHost({ host: "evil.example" })).toBe(false);
    expect(isLocalHost({ host: undefined })).toBe(false);
  });

  it("refuses writes from other sites or without a JSON body", () => {
    const host = "127.0.0.1:3333";
    const json = "application/json";
    expect(
      writeRefusal({
        headers: { host, origin: `http://${host}`, "content-type": json },
      }),
    ).toBeNull();
    expect(
      writeRefusal({
        headers: { host, origin: "https://evil.example", "content-type": json },
      }),
    ).not.toBeNull();
    expect(
      writeRefusal({ headers: { host, "content-type": "text/plain" } }),
    ).not.toBeNull();
    // The file import route takes bytes, still only from the studio itself.
    const bytes = "application/octet-stream";
    expect(
      writeRefusal({
        headers: { host, "content-type": bytes },
        contentType: bytes,
      }),
    ).toBeNull();
    expect(
      writeRefusal({
        headers: { host, origin: "https://evil.example", "content-type": bytes },
        contentType: bytes,
      }),
    ).not.toBeNull();
    expect(writeRefusal({ headers: { host, "content-type": bytes } })).not.toBeNull();
  });
});

describe("listComponentFiles", () => {
  it("offers components under src that the video does not use yet", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ft-components-"));
    try {
      fs.mkdirSync(path.join(dir, "src/scenes"), { recursive: true });
      fs.writeFileSync(
        path.join(dir, "src/scenes/New.tsx"),
        "export default function New() { return null; }",
      );
      fs.writeFileSync(
        path.join(dir, "src/scenes/helpers.tsx"),
        "export const colour = 1;",
      );
      const state = {
        manifestPath: path.join(dir, "video.json"),
        manifest: { tracks: [] } as never,
        revision: "x",
        errors: [],
      };
      expect(listComponentFiles({ state })).toEqual(["src/scenes/New.tsx"]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
