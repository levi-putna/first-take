import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { importAsset, listAssets, safeAssetName } from "./asset-library.js";

/** A temporary assets root holding the given files. */
function makeRoot({ files }: { files: Record<string, string> }): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "first-take-assets-"));
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return root;
}

const upload = (root: string, fileName: string, content: string) =>
  importAsset({
    assetsRoot: root,
    fileName,
    source: Readable.from([Buffer.from(content)]),
  });

describe("listAssets", () => {
  it("lists media only, skipping hidden and output folders", () => {
    const root = makeRoot({
      files: {
        "assets/audio/a.mp3": "a",
        "assets/img/b.PNG": "b",
        "src/A.tsx": "x",
        "out/render.mp4": "x",
        ".hidden/c.mp3": "x",
      },
    });
    expect(listAssets({ assetsRoot: root }).map((file) => file.path)).toEqual([
      "assets/audio/a.mp3",
      "assets/img/b.PNG",
    ]);
  });
});

describe("safeAssetName", () => {
  it("drops folders and characters that break a URL", () => {
    expect(safeAssetName({ fileName: "../../etc/my #1 take.mp4" })).toBe(
      "my -1 take.mp4",
    );
  });

  it("refuses anything that is not media", () => {
    expect(safeAssetName({ fileName: "script.sh" })).toBeNull();
    expect(safeAssetName({ fileName: ".mp3" })).toBeNull();
  });
});

describe("importAsset", () => {
  it("copies into the folder for its kind", async () => {
    const root = makeRoot({ files: {} });
    expect(await upload(root, "song.mp3", "one")).toEqual({
      ok: true,
      path: "assets/audio/song.mp3",
    });
    expect(
      fs.readFileSync(path.join(root, "assets/audio/song.mp3"), "utf8"),
    ).toBe("one");
  });

  it("never overwrites, and reuses an identical file", async () => {
    const root = makeRoot({ files: { "assets/audio/song.mp3": "one" } });
    expect(await upload(root, "song.mp3", "two")).toMatchObject({
      path: "assets/audio/song-2.mp3",
    });
    expect(await upload(root, "song.mp3", "one")).toMatchObject({
      path: "assets/audio/song.mp3",
    });
    expect(fs.readdirSync(path.join(root, "assets/audio")).sort()).toEqual([
      "song-2.mp3",
      "song.mp3",
    ]);
  });

  it("refuses an empty file and leaves nothing behind", async () => {
    const root = makeRoot({ files: {} });
    expect(await upload(root, "song.mp3", "")).toMatchObject({ ok: false });
    expect(fs.readdirSync(path.join(root, "assets/audio"))).toEqual([]);
  });
});
