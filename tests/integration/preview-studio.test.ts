/**
 * The running preview studio: real server, real browser, throwaway project.
 * Needs `pnpm build` first.
 */
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { REPO_ROOT } from "../helpers/index.js";

const { chromium } = createRequire(
  path.join(REPO_ROOT, "packages/renderer/package.json"),
)("playwright") as typeof import("../../packages/renderer/node_modules/playwright");

type Page = Awaited<
  ReturnType<Awaited<ReturnType<typeof chromium.launch>>["newPage"]>
>;

const component = (label: string) =>
  `export default function Card({ text = "" }: { text?: string }) {
  return <div id="card">${label}:{text}</div>;
}
`;

let root: string;
let manifestFile: string;
let server: ChildProcess;
let url: string;
let browser: Awaited<ReturnType<typeof chromium.launch>>;
let page: Page;

/**
 * A video with one component clip and one nested scene.
 */
function video({ slug, title = "Demo", componentPath = "Card.tsx" }: {
  slug: string;
  title?: string;
  componentPath?: string;
}) {
  return {
    schemaVersion: 4,
    slug,
    title,
    fps: 30,
    formats: [{ id: "16x9", aspectRatio: "16:9", width: 640, height: 360 }],
    tracks: [
      {
        id: "main",
        clips: [
          {
            id: "card",
            title: "Card clip",
            type: "component",
            component: componentPath,
            props: { text: "hello" },
            durationInFrames: 60,
          },
          {
            id: "nest",
            title: "Nest",
            type: "scene",
            props: { text: "from-scene" },
            durationInFrames: 60,
            tracks: [
              {
                id: "inner",
                clips: [
                  {
                    id: "inner-card",
                    title: "Inner",
                    type: "component",
                    component: "Card.tsx",
                    durationInFrames: 60,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

/** Save the way many editors and agents do: write aside, then rename over. */
function replaceFile(file: string, contents: string) {
  fs.writeFileSync(`${file}.swap`, contents);
  fs.renameSync(`${file}.swap`, file);
}

const writeVideo = (next: object) =>
  replaceFile(manifestFile, JSON.stringify(next, null, 2));
const readVideo = () => JSON.parse(fs.readFileSync(manifestFile, "utf8"));
const stage = () => page.locator(".sb-frame");
const clip = (title: string) =>
  page.locator(".sb-clip", { hasText: title }).first();
const propField = () => page.locator(".sb-details-props .sb-text-value").first();

/** Wait until a check passes. */
const until = (check: () => unknown) =>
  expect.poll(check, { timeout: 10_000, interval: 100 });

/**
 * Start `first-take preview` for a manifest and return its URL.
 */
/** Editing pauses for a moment after the file changes from outside. */
async function settled() {
  await until(() => page.getByText("Editing is paused").count()).toBe(0);
}

async function startServer(file: string, port: number) {
  const child = spawn(
    "node",
    [
      path.join(REPO_ROOT, "packages/cli/dist/cli.js"),
      "preview",
      file,
      "--port",
      String(port),
      "--no-open",
    ],
    { cwd: root },
  );
  const address = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no server")), 60_000);
    child.stdout.on("data", (chunk) => {
      const match = String(chunk).match(/preview: (\S+)/);
      if (!match) return;
      clearTimeout(timer);
      resolve(match[1]);
    });
  });
  return { child, address };
}

/** POST with headers a browser would not let a page forge. */
function post(headers: Record<string, string>) {
  return new Promise<number>((resolve, reject) => {
    const request = http.request(
      {
        host: "127.0.0.1",
        port: new URL(url).port,
        path: "/__storyboard/add-format",
        method: "POST",
        headers,
      },
      (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      },
    );
    request.on("error", reject);
    request.end(
      JSON.stringify({ id: "x", aspectRatio: "1:1", width: 10, height: 10 }),
    );
  });
}

beforeAll(async () => {
  root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "first-take-studio-")),
  );
  for (const slug of ["first", "second"]) {
    const dir = path.join(root, slug);
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "Card.tsx"), component(slug));
    fs.writeFileSync(
      path.join(dir, "video.json"),
      JSON.stringify(video({ slug, title: slug }), null, 2),
    );
  }
  manifestFile = path.join(root, "first/video.json");
  const started = await startServer(manifestFile, 4411);
  server = started.child;
  url = started.address;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url);
  await stage().getByText("first:hello").waitFor();
  // Lost if anything forces a full page reload.
  await page.evaluate(() => Object.assign(window, { stillHere: true }));
});

afterAll(async () => {
  await browser?.close();
  server?.kill();
  if (root) fs.rmSync(root, { recursive: true, force: true });
});

const notReloaded = () => page.evaluate(() => "stillHere" in window);

describe("preview studio", () => {
  it("keeps following video.json through repeated replace-style saves", async () => {
    for (const title of ["one", "two", "three"]) {
      writeVideo(video({ slug: "first", title }));
      await until(() => page.title()).toBe(`First Take — ${title}`);
    }
    expect(await notReloaded()).toBe(true);
  });

  it("picks up a component created after video.json names it", async () => {
    writeVideo(video({ slug: "first", componentPath: "Late.tsx" }));
    await until(() => stage().innerText()).toContain("Component file not found");
    fs.writeFileSync(path.join(root, "first/Late.tsx"), component("late"));
    await until(() => stage().innerText()).toContain("late:hello");
    writeVideo(video({ slug: "first" }));
    await until(() => stage().innerText()).toContain("first:hello");
  });

  it("contains a component that throws, then recovers", async () => {
    const file = path.join(root, "first/Card.tsx");
    fs.writeFileSync(
      file,
      'export default function Card(): null { throw new Error("boom"); }\n',
    );
    await until(() => stage().innerText()).toContain("boom");
    expect(await clip("Card clip").isVisible()).toBe(true);
    fs.writeFileSync(file, component("first"));
    await until(() => stage().innerText()).toContain("first:hello");
    expect(await notReloaded()).toBe(true);
  });

  it("survives a component with a syntax error, even across a reload", async () => {
    const file = path.join(root, "first/Card.tsx");
    fs.writeFileSync(file, "export default function Card( {\n");
    await page.waitForTimeout(1500);
    const other = await browser.newPage();
    try {
      await other.goto(url);
      await other.locator(".sb-clip").first().waitFor();
      await other.locator(".sb-clip-error").first().waitFor();
    } finally {
      await other.close();
    }
    expect(await clip("Card clip").isVisible()).toBe(true);
    fs.writeFileSync(file, component("first"));
    await until(() => stage().innerText()).toContain("first:hello");
    await until(() => page.locator("vite-error-overlay").count()).toBe(0);
  });

  it("explains an invalid video.json and clears when fixed", async () => {
    replaceFile(manifestFile, "{ broken");
    await until(() => page.locator('.sb-notice[role="alert"]').innerText()).toContain(
      "video.json has errors",
    );
    expect(await stage().innerText()).toContain("first:hello");
    writeVideo(video({ slug: "first" }));
    await until(() => page.locator('.sb-notice[role="alert"]').count()).toBe(0);
  });

  it("saves a prop edit and shows the old value again after undo", async () => {
    await clip("Card clip").click();
    await propField().fill("edited");
    await propField().press("Enter");
    await until(() => readVideo().tracks[0].clips[0].props.text).toBe("edited");
    await page.getByRole("button", { name: "Undo" }).click();
    await until(() => readVideo().tracks[0].clips[0].props.text).toBe("hello");
    await until(() => propField().inputValue()).toBe("hello");
  });

  it("keeps selection and playhead when an outside edit arrives", async () => {
    await page.keyboard.press("Space");
    await page.waitForTimeout(400);
    await page.keyboard.press("Space");
    const timecode = () => page.getByText(/^f\d+$/).innerText();
    const before = await timecode();
    writeVideo(video({ slug: "first", title: "outside" }));
    await until(() => page.title()).toBe("First Take — outside");
    await settled();
    expect(await timecode()).toBe(before);
    expect(await propField().inputValue()).toBe("hello");
  });

  it("asks before overwriting outside changes, either way", async () => {
    await settled();
    await page.getByRole("button", { name: "Auto" }).click();
    await clip("Card clip").click();
    await propField().fill("mine");
    await propField().press("Enter");
    writeVideo(video({ slug: "first", title: "theirs" }));
    await until(() => page.locator('.sb-notice[role="alert"]').innerText()).toContain(
      "changed on disk",
    );
    expect(readVideo().tracks[0].clips[0].props.text).toBe("hello");

    await page.getByRole("button", { name: "Keep my edits" }).click();
    await until(() => readVideo().tracks[0].clips[0].props.text).toBe("mine");
    // Only props were edited here, so the outside title survives.
    expect(readVideo().title).toBe("theirs");
    await until(() => page.locator('.sb-notice[role="alert"]').count()).toBe(0);
    // Taking the outside title in is itself an outside change; wait it out.
    await until(() => page.title()).toBe("First Take — theirs");
    await settled();

    await propField().fill("discard-me");
    await propField().press("Enter");
    writeVideo(video({ slug: "first", title: "theirs-again" }));
    await page.getByRole("button", { name: "Load file version" }).click();
    await until(() => propField().inputValue()).toBe("hello");
    await until(() => page.title()).toBe("First Take — theirs-again");
    await settled();
  });

  it("shows unsaved scene props inside the scene", async () => {
    await clip("Nest").click();
    await propField().fill("unsaved-scene");
    await propField().press("Enter");
    await clip("Nest").dblclick();
    await until(() => stage().innerText()).toContain("first:unsaved-scene");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Auto" }).click();
    await until(() => readVideo().tracks[0].clips[1].props.text).toBe(
      "unsaved-scene",
    );
  });

  it("shows and edits the scene you have stepped into", async () => {
    writeVideo(video({ slug: "first", title: "scene-inspector" }));
    await until(() => page.title()).toBe("First Take — scene-inspector");
    await settled();
    await page.keyboard.press("Escape");
    await clip("Nest").dblclick();
    await until(() => page.locator(".sb-details-kind").innerText()).toMatch(
      /scene/i,
    );
    const duration = page.getByRole("textbox", { name: "Duration" });
    // A scene cannot outlast its contents, so longer values are capped.
    await duration.fill("3");
    await duration.press("Enter");
    await until(() => duration.inputValue()).toMatch(/^2/);
    await duration.fill("1");
    await duration.press("Enter");
    await until(() => readVideo().tracks[0].clips[1].durationInFrames).toBe(30);
    await page.keyboard.press("Escape");
  });

  it("stacks the front layer on top and sound at the bottom", async () => {
    fs.writeFileSync(
      path.join(root, "first/Sound.tsx"),
      `import { Audio } from "first-take/media";
export default function Sound() {
  return <Audio src="none.mp3" />;
}
`,
    );
    const next = video({ slug: "first", title: "stack" });
    const one = (id: string, component: string) => ({
      id,
      title: id,
      clips: [
        {
          id: `${id}-clip`,
          title: `${id} clip`,
          type: "component",
          component,
          durationInFrames: 60,
        },
      ],
    });
    writeVideo({
      ...next,
      tracks: [
        one("back", "Card.tsx"),
        one("sound", "Sound.tsx"),
        one("front", "Card.tsx"),
      ],
    });
    const labels = () => page.locator(".sb-timeline-label").allInnerTexts();
    await until(labels).toEqual(["front", "back", "sound"]);

    await page.locator(".sb-timeline-label", { hasText: "front" }).click();
    await page.getByRole("button", { name: /Move front down/ }).click();
    await until(() =>
      readVideo().tracks.map((track: { id: string }) => track.id),
    ).toEqual(["front", "sound", "back"]);
    await until(labels).toEqual(["back", "front", "sound"]);
    // Sound tracks can be moved by hand like any other.
    expect(await page.getByRole("button", { name: "Reorder sound" }).count()).toBe(1);
  });

  it("previews a clip on hover, zooms and loops", async () => {
    await page.keyboard.press("Escape");
    await clip("back clip").hover({ position: { x: 20, y: 10 } });
    await until(() => page.locator(".sb-hover-preview").innerText()).toContain(
      "back clip",
    );
    await page.mouse.move(0, 0);
    await until(() => page.locator(".sb-hover-preview").count()).toBe(0);

    await page.getByRole("combobox", { name: "Preview zoom" }).selectOption("50");
    await until(async () => (await stage().boundingBox())?.width).toBe(320);
    await page.getByRole("combobox", { name: "Preview zoom" }).selectOption("fit");

    const frame = async () =>
      Number((await page.getByText(/^f\d+$/).innerText()).slice(1));
    await page.getByRole("button", { name: "Loop playback" }).click();
    await page.getByRole("button", { name: "Go to start" }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    // Longer than the two-second video: still playing, back near the start.
    await page.waitForTimeout(2500);
    expect(await frame()).toBeLessThan(45);
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("button", { name: "Loop playback" }).click();
  });

  it("refuses writes from other sites and unknown hosts", async () => {
    const json = { "Content-Type": "application/json" };
    expect(await post({ ...json, Origin: "https://evil.example" })).toBe(403);
    expect(await post({ ...json, Host: "evil.example" })).toBe(403);
    expect(await post({ "Content-Type": "text/plain" })).toBe(403);
    expect(readVideo().formats).toHaveLength(1);
  });

  it("adds a named aspect ratio without changing the file format", async () => {
    await page.getByRole("button", { name: "Aspect ratio" }).click();
    await page.getByRole("button", { name: "Add aspect ratio…" }).click();
    const dialog = page.getByRole("dialog", { name: "Add aspect ratio" });
    // Choosing between shapes, or typing a bad size, never resizes it.
    const size = JSON.stringify(await dialog.boundingBox());
    for (const choice of await dialog.getByRole("radio").all()) {
      if (await choice.isDisabled()) continue;
      await choice.click();
      expect(JSON.stringify(await dialog.boundingBox())).toBe(size);
    }
    await dialog.getByRole("spinbutton", { name: "Width" }).fill("3");
    expect(JSON.stringify(await dialog.boundingBox())).toBe(size);

    await dialog.getByRole("radio", { name: /Mobile · 9:16/ }).click();
    await dialog.getByRole("button", { name: "Add Mobile 9:16" }).click();
    await until(() => readVideo().formats[1]).toEqual({
      id: "9x16",
      aspectRatio: "9:16",
      width: 1080,
      height: 1920,
    });
    await until(() =>
      page.getByRole("button", { name: "Aspect ratio" }).innerText(),
    ).toContain("Mobile · 9:16");
    expect(await page.locator("dialog").count()).toBe(0);

    // Escape closes the dialog, and an added shape cannot be added twice.
    await page.getByRole("button", { name: "Aspect ratio" }).click();
    await page.getByRole("button", { name: "Add aspect ratio…" }).click();
    expect(
      await dialog.getByRole("radio", { name: /Mobile · 9:16/ }).isDisabled(),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await until(() => page.locator("dialog").count()).toBe(0);
  });

  it("tunes the timeline from the keyboard, several clips at a time", async () => {
    const one = (id: string, gapBeforeFrames = 0) => ({
      id,
      title: id.toUpperCase(),
      type: "component",
      component: "Card.tsx",
      durationInFrames: 60,
      ...(gapBeforeFrames ? { gapBeforeFrames } : {}),
    });
    const three = {
      ...video({ slug: "first", title: "tuning" }),
      tracks: [{ id: "main", clips: [one("aa"), one("bb"), one("cc")] }],
    };
    writeVideo(three);
    await until(() => page.title()).toBe("First Take — tuning");
    await settled();
    const ids = () =>
      readVideo().tracks[0].clips.map((c: { id: string }) => c.id);
    const gaps = () =>
      readVideo().tracks[0].clips.map(
        (c: { gapBeforeFrames?: number }) => c.gapBeforeFrames ?? 0,
      );
    const frame = () =>
      page.locator(".sb-transport-center .sb-mono").nth(1).innerText();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Home");
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("ArrowRight");
    await until(frame).toBe("f11");
    await page.keyboard.press("ArrowDown");
    await until(frame).toBe("f60");

    // Delete leaves a gap; Shift+Delete closes it.
    await clip("BB").click();
    await page.keyboard.press("Delete");
    await until(ids).toEqual(["aa", "cc"]);
    await until(gaps).toEqual([0, 60]);
    await page.keyboard.press("ControlOrMeta+z");
    await until(ids).toEqual(["aa", "bb", "cc"]);
    await clip("BB").click();
    await page.keyboard.press("Shift+Delete");
    await until(ids).toEqual(["aa", "cc"]);
    await until(gaps).toEqual([0, 0]);
    await page.keyboard.press("ControlOrMeta+z");
    await until(ids).toEqual(["aa", "bb", "cc"]);

    // Drag two selected clips together.
    await page.keyboard.press("Shift+Z");
    await until(async () => {
      const last = await clip("CC").boundingBox();
      return last!.x + last!.width;
    }).toBeLessThanOrEqual(1440);
    await clip("BB").click();
    await clip("CC").click({ modifiers: ["Shift"] });
    await page.getByText("2 clips selected").waitFor();
    const box = (await clip("BB").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width, box.y + box.height / 2, {
      steps: 8,
    });
    await page.mouse.up();
    await until(() => gaps()[1]).toBeGreaterThan(0);
    expect(gaps()[2]).toBe(0);

    // X loops the selection; Alt+X clears it.
    await page.keyboard.press("x");
    await page.getByRole("button", { name: "Clear loop range" }).waitFor();
    await page.keyboard.press("Alt+x");
    await until(() =>
      page.getByRole("button", { name: "Clear loop range" }).count(),
    ).toBe(0);

    // L plays forward, J backwards, K stops.
    const number = async () => Number((await frame()).slice(1));
    await page.keyboard.press("Home");
    await page.keyboard.press("l");
    await until(number).toBeGreaterThan(15);
    await page.keyboard.press("k");
    const stopped = await number();
    await page.keyboard.press("j");
    await until(number).toBeLessThan(stopped);
    await page.keyboard.press("k");

    // With ripple on, stretching a clip pushes the ones after it along.
    writeVideo({ ...three, title: "ripple" });
    await until(() => page.title()).toBe("First Take — ripple");
    await settled();
    await page.keyboard.press("Escape");
    await page.keyboard.press("r");
    const edge = (await clip("AA").boundingBox())!;
    const y = edge.y + edge.height / 2;
    await page.mouse.move(edge.x + edge.width - 4, y);
    await page.mouse.down();
    await page.mouse.move(edge.x + edge.width * 1.5, y, { steps: 8 });
    await page.mouse.up();
    await until(
      () => readVideo().tracks[0].clips[0].durationInFrames,
    ).toBeGreaterThan(60);
    expect(gaps()).toEqual([0, 0, 0]);
    await page.keyboard.press("r");

    await page.keyboard.press("?");
    await page.getByRole("dialog", { name: "Keyboard shortcuts" }).waitFor();
    await page.keyboard.press("Escape");
    await until(() => page.locator("dialog").count()).toBe(0);
  });

  it("adds a clip from a component the video does not use yet", async () => {
    fs.mkdirSync(path.join(root, "first/src"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "first/src/LowerThird.tsx"),
      "export default function LowerThird() { return <div>lower-third-here</div>; }\n",
    );
    await page.keyboard.press("Escape");
    await page.keyboard.press("End");
    await page.getByRole("button", { name: "Add clip" }).click();
    const dialog = page.getByRole("dialog", { name: "Add clip" });
    await dialog.getByRole("option", { name: /Lower third/ }).click();
    await dialog.getByRole("button", { name: "Add clip" }).click();
    await until(() =>
      readVideo().tracks[0].clips.at(-1).component,
    ).toBe("src/LowerThird.tsx");
    await stage().getByText("lower-third-here").waitFor();
    writeVideo(video({ slug: "first", title: "tuning-done" }));
    await until(() => page.title()).toBe("First Take — tuning-done");
    await settled();
  });

  it("explains a drag while it happens", async () => {
    const one = (id: string, gapBeforeFrames = 0) => ({
      id,
      title: id.toUpperCase(),
      type: "component",
      component: "Card.tsx",
      durationInFrames: 60,
      gapBeforeFrames,
    });
    writeVideo({
      ...video({ slug: "first", title: "drag" }),
      tracks: [{ id: "main", clips: [one("aa"), one("bb", 60)] }],
    });
    await until(() => page.title()).toBe("First Take — drag");
    await settled();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Shift+Z");
    // The playhead is a snap target too, so keep it out of the way.
    await page.keyboard.press("Home");
    const readout = page.locator(".sb-drag-readout");
    const box = (await clip("AA").boundingBox())!;
    const perFrame = box.width / 60;
    const y = box.y + box.height / 2;

    // Stretching into the next clip stops there and says why.
    await page.mouse.move(box.x + box.width - 4, y);
    await page.mouse.down();
    await page.mouse.move(box.x + perFrame * 150, y, { steps: 8 });
    await until(() => readout.innerText()).toContain("Stops at “BB”");
    expect(await readout.innerText()).toContain("Length 00:04:00");
    await page.mouse.up();
    await until(
      () => readVideo().tracks[0].clips[0].durationInFrames,
    ).toBe(120);
    await page.keyboard.press("ControlOrMeta+z");
    await until(
      () => readVideo().tracks[0].clips[0].durationInFrames,
    ).toBe(60);

    // Moving close to BB snaps to it and draws the guide.
    const start = box.x + box.width / 2;
    await page.mouse.move(start, y);
    await page.mouse.down();
    await page.mouse.move(start + perFrame * 59, y, { steps: 8 });
    await page.locator(".sb-snap-guide").waitFor();
    // The drop spot is outlined even when nothing is in the way.
    await page.locator(".sb-ghost").waitFor();
    expect(await readout.innerText()).toContain("Starts 00:02:00");
    // Further on it would overlap, so an outline shows where it will land.
    await page.mouse.move(start + perFrame * 90, y, { steps: 4 });
    await page.locator(".sb-ghost").waitFor();
    expect(await readout.innerText()).toContain("Overlaps “BB”");
    await page.mouse.up();
    await until(() => readout.count()).toBe(0);
    // Dropped where the outline was, and saved before the next outside edit.
    await until(() => readVideo().tracks[0].clips[0].gapBeforeFrames).toBe(60);
    writeVideo(video({ slug: "first", title: "drag-done" }));
    await until(() => page.title()).toBe("First Take — drag-done");
    await settled();
  });

  it("tells your agent where you are, and keeps review notes", async () => {
    writeVideo(video({ slug: "first", title: "handoff" }));
    await until(() => page.title()).toBe("First Take — handoff");
    await settled();
    await page.keyboard.press("Escape");
    await clip("Card clip").click();

    const contextFile = path.join(root, ".first-take/context.json");
    const readContext = () => JSON.parse(fs.readFileSync(contextFile, "utf8"));
    await until(() => readContext().selected?.[0]?.id).toBe("card");
    expect(readContext()).toMatchObject({
      editorOpen: true,
      video: { file: "first/video.json" },
      selected: [{ component: "Card.tsx", props: { text: "hello" } }],
    });
    expect(
      fs.readFileSync(path.join(root, ".first-take/.gitignore"), "utf8"),
    ).toBe("*\n");

    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    const copyButton = page.getByRole("button", { name: "Copy for agent" });
    await copyButton.click();
    await until(() => copyButton.getAttribute("title")).toBe("Copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      "“Card clip” (id card), file Card.tsx",
    );

    const notesFile = path.join(root, "first/video.notes.json");
    await page.getByRole("button", { name: "Review notes" }).click();
    await page.getByPlaceholder("What should change?").fill("Make the card bigger");
    await page.getByRole("button", { name: "Add note" }).click();
    const readNotes = () => JSON.parse(fs.readFileSync(notesFile, "utf8")).notes;
    await until(() => readNotes()[0]?.clipId).toBe("card");
    expect(readNotes()[0]).toMatchObject({ text: "Make the card bigger", status: "open" });

    // An agent can tick a note off in the file; the panel follows.
    fs.writeFileSync(
      notesFile,
      JSON.stringify({ version: 1, notes: [{ ...readNotes()[0], status: "done" }] }),
    );
    await until(() => page.locator(".sb-notes-list li.is-done").count()).toBe(1);
    await page.getByRole("button", { name: "Delete note" }).click();
    await until(() => fs.existsSync(notesFile)).toBe(false);
    await page.getByRole("button", { name: "Review notes" }).click();
  });

  it("pauses editing while the file changes, then offers to revert", async () => {
    writeVideo(video({ slug: "first", title: "pause" }));
    await until(() => page.title()).toBe("First Take — pause");
    await settled();
    await page.keyboard.press("Escape");
    await clip("Card clip").click();

    const changed = video({ slug: "first", title: "pause" });
    (changed.tracks[0].clips[0].props as { text: string }).text = "agent-edit";
    writeVideo(changed);
    await page.getByText("Editing is paused").waitFor();
    // Edits are refused while paused.
    await page.keyboard.press("Delete");
    expect(await page.locator(".sb-clip", { hasText: "Card clip" }).count()).toBe(1);

    await page.getByRole("button", { name: "Resume editing" }).click();
    await page.getByText("Updated outside the editor: 1 clip changed.").waitFor();
    expect(await page.locator(".sb-clip-wrap.is-changed").count()).toBeGreaterThan(0);
    await until(() => propField().inputValue()).toBe("agent-edit");

    await page.getByRole("button", { name: "Revert these changes" }).click();
    await until(() => propField().inputValue()).toBe("hello");
    // Undo the revert, so nothing unsaved is left to clash with the next test.
    await page.keyboard.press("ControlOrMeta+z");
    await until(() => propField().inputValue()).toBe("agent-edit");
    writeVideo(video({ slug: "first", title: "pause-done" }));
    await until(() => page.title()).toBe("First Take — pause-done");
    await settled();
  });

  it("explains a component that cannot draw, with a copy button", async () => {
    fs.writeFileSync(
      path.join(root, "first/Broken.tsx"),
      `export default function Broken(): never { throw new Error("boom"); }\n`,
    );
    const next = video({ slug: "first", title: "broken" });
    next.tracks[0].clips[0].component = "Broken.tsx";
    writeVideo(next);
    await until(() => page.title()).toBe("First Take — broken");
    await page.locator(".sb-notice", { hasText: "Broken.tsx" }).waitFor();
    expect(await page.locator(".sb-notice", { hasText: "boom" }).count()).toBe(1);
    await page.locator(".sb-notice", { hasText: "Broken.tsx" })
      .getByRole("button", { name: "Copy for agent" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("boom");
    writeVideo(video({ slug: "first", title: "fixed" }));
    await until(() => page.title()).toBe("First Take — fixed");
    await settled();
  });

  it("shows a still on picture clips, which can be turned off", async () => {
    const stills = page.locator(".sb-clip-thumb");
    await until(() => stills.first().innerText()).toContain("first:");
    const toggle = page.getByRole("button", { name: "Clip thumbnails" });
    await toggle.click();
    await until(() => stills.count()).toBe(0);
    await toggle.click();
    await until(() => stills.count()).toBeGreaterThan(0);
  });

  it("keeps two servers separate", async () => {
    const other = await startServer(path.join(root, "second/video.json"), 4412);
    const second = await browser.newPage();
    try {
      await second.goto(other.address);
      await until(() => second.locator(".sb-frame").innerText()).toContain(
        "second:hello",
      );
      expect(await stage().innerText()).toContain("first:");
    } finally {
      await second.close();
      other.child.kill();
    }
  });

  it("switches to another video", async () => {
    await page.getByRole("button", { name: "Switch video" }).click();
    await page.getByRole("option", { name: /second/ }).click();
    await until(() => stage().innerText()).toContain("second:hello");
  });

  it("creates a new video from its title and opens it", async () => {
    await page.getByRole("button", { name: "Switch video" }).click();
    await page.getByRole("button", { name: "New video…" }).click();
    // Typing straight away must land in the title field.
    await until(() => page.evaluate(() => document.activeElement?.id)).toBe("sb-new-video-name");
    await page.keyboard.type("Third Take");
    // The studio reloads onto the new video; wait so later tests get a settled page.
    await Promise.all([
      page.waitForEvent("load"),
      page.getByRole("button", { name: "Create video" }).click(),
    ]);
    await until(() => page.getByRole("button", { name: "Switch video" }).innerText()).toContain(
      "Third Take",
    );
    await until(() => stage().innerText()).toContain("Replace this headline.");
  });

  it("says when the server has stopped", async () => {
    server.kill();
    await until(() => page.locator('.sb-notice[role="alert"]').innerText()).toContain(
      "server has stopped",
    );
  });
});
