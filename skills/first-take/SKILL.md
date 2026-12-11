---
name: first-take
version: 1.0.0
author: Levi Putna
repo: https://github.com/levi-putna/first-take
description: >-
  Make and edit videos with the First Take library (npm `first-take`): React
  scene components plus a `video.json` timeline. Use when asked to create a new
  video, add or change scenes, run or switch the preview studio, render an MP4,
  or add narration, music, sound effects, images or footage to a First Take
  project. Also use when a folder contains a `video.json` with `schemaVersion`.
---

# First Take

First Take is a video toolchain, not a generator. You write React components and
a JSON timeline; the CLI validates, previews and renders them. **Do not import
Remotion.** Import only from `first-take`, `first-take/media`,
`first-take/schema` and `first-take/transitions`.

Needs Node.js 22+. FFmpeg ships with the package.

## Read what the task needs

| Task | Read |
|------|------|
| Create a video, edit the timeline, write a component | [references/project-structure.md](references/project-structure.md) |
| Show the video, switch videos, read the person's selection or notes | [references/preview.md](references/preview.md) |
| Narration, music, sound effects, images, footage | [references/media.md](references/media.md) |

## CLI

In a normal project use `npx first-take`. Inside the First Take repository itself
use `pnpm first-take`.

```bash
npx first-take create my-video --title "My Video"   # scaffold ./my-video (examples/my-video if examples/ exists)
npx first-take validate my-video/video.json         # after every JSON or asset change
npx first-take still my-video/video.json --frame=0 --out=out/still.png
npx first-take preview my-video/video.json          # long-running; see references/preview.md
npx first-take render my-video/video.json --format=16x9
```

`still` and `render` need Playwright's Chromium. If they report "Executable
doesn't exist", run `npx playwright install chromium` from the video folder
(it downloads a browser, so tell the person).

Run `npx first-take <command> --help` for flags. If the help and this skill
disagree, the installed version wins.

## Workflow

1. **Understand the brief:** audience, length, formats (16:9, 9:16, 1:1), and
   whether it needs narration or generated media. Ask only for what you cannot
   infer.
2. **Find or create the video folder.** Look for an existing `video.json` before
   scaffolding.
3. **Plan the beats**, then settle audio first if there is narration: speech
   timing decides clip length.
4. **Write shared pieces** in `src/components/`, then one component per beat in
   `src/scenes/`, and register each in `video.json`.
5. **Check your own work:** `validate`, then `still` at the start, middle and end
   of each clip, and look at the images. `validate` does not run components.
6. **Show the person** with `preview`. Render only when asked or when the work is
   approved.

## Rules that break renders

- Motion comes only from `useCurrentFrame()` with `interpolate`, `spring` or
  `Easing`. No CSS `transition`/`animation`, `animate-*`, timers,
  `requestAnimationFrame`, `Date.now()` or unseeded `Math.random()`.
- Component modules have a default export, JSON-serialisable props with
  defaults, and an `AbsoluteFill` root.
- Size from `useVideoConfig()`, never hardcoded 1920×1080.
- Clips on the same track cannot overlap. Use a second track for blends.
- Media goes through `Img`, `Audio`, `Video` and `staticFile` from
  `first-take/media`, so capture waits for it to load.

## Generated media

Use what you already have before asking for anything new: your own built-in
tools, then connected MCP servers, then the bundled provider scripts, then a
no-key fallback. [references/media.md](references/media.md) has the order. **Tell
the person before any call that costs money**, and never print or commit an API
key.
