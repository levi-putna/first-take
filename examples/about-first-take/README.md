# About First Take

Product about video: a code-based editor for coding agents, then the preview studio. ElevenLabs narration over component scenes, plus a short live-editing beat on three real-footage tracks.

Planning: [brief.md](./brief.md). VO: [script.md](./script.md).

## Tracks

| Track | What it is |
|-------|------------|
| Background | Brand field under the rest of the cut (starts after Welcome) |
| Graphics | **Welcome** nest, **What it is** nest, **The project** nest, **In the repo** nest, then component scenes (studio beat is a gap), closing **Try First Take** nest |
| Screen | Placeholder (then your) preview-studio capture |
| Presenter | Placeholder (then your) talking-head PIP |
| Mouse and keyboard | Placeholder (then your) cursor / key overlay |
| Music | Looping bed |
| Narration | Welcome line, then body VO (`assets/audio/narration.mp3`) |

### Welcome nest (double-click to step in)

Logo lockup and its hits move as one parent clip (`type: "scene"`, 209f).

| Inner track | What it is |
|-------------|------------|
| Background | Brand field for the splash only |
| Logo | Animated lockup (`00-SplashLogo.tsx`) |
| SFX | Card-flip hits (play / pause / empty) |
| Woosh | Click + woosh hits timed to the mark |

### What it is nest (double-click to step in)

Prompt → generate → tweak a `TitleCard.tsx` scene, smash from code into a simple card, then an Act 3 show-off reel (`type: "scene"`, 625f). Parent props cascade (`headline`, `support`, `prompt`, `smashScale`, …).

| Inner track | What it is |
|-------------|------------|
| Background | Brand field |
| Editor | Cursor-style IDE + right-side agent (`02-IdeEditor.tsx`) |
| Takeover | Code smash (`02-Takeover.tsx`) |
| Preview | Continuous TitleCard (`02-TitlePreview.tsx`) |
| Graphics / Overlays / Animate / Cut / Timing / Pass | Act 3 Apple-style UI shots |
| SFX / SFX overlap | ElevenLabs hits timed to nest frames |

Regenerate SFX with `node examples/about-first-take/scripts/generate-sfx.mjs`. Measured lengths live in `assets/audio/sfx/what-it-is-sfx.json`. Picture map: [audio/what-it-is-timings.json](./audio/what-it-is-timings.json).

### The project nest (double-click to step in)

The video is a code project: React scenes, JSON timeline, media in source, then read → edit → preview → export (`type: "scene"`, 753f). Parent props cascade (`headline`, `support`, `supportEdited`, …).

| Inner track | What it is |
|-------------|------------|
| Background | Brand field |
| Editor | Cursor-style IDE with tab / explorer switches (`03-IdeProject.tsx`) |
| Preview | Reconstructed First Take stage (`03-PreviewStudio.tsx`) |
| Export | MP4 render lockup (`03-Export.tsx`) |
| SFX | Tab clicks, typing, smash, export hits |

Picture map: [audio/the-project-timings.json](./audio/the-project-timings.json).

### In the repo nest (double-click to step in)

Product monorepo + nested mini-video + circle wipe + format morph (`type: "scene"`, 783f). Shows engine abilities this cut has not used elsewhere: a scene inside a scene, an overlapping iris wipe, and a playing layout that reflows 16:9 → stacked 9:16 → 1:1. Parent props cascade (`headline`, `support`, `featureLabel`, `morphStartFrame`, …).

| Inner track | What it is |
|-------------|------------|
| Background | Brand field |
| Repo | Product monorepo IDE (`04-RepoTree.tsx`) |
| Mini | Nested scene: playing checkout explainer (`04-MiniLockup.tsx`) |
| Wipe | Circle iris on the launch beat (`04-Wipe.tsx`) |
| Commit | Glass commit toast (`04-Commit.tsx`) |
| Morph | Viewport morph + format switcher (`04-FormatMorph.tsx`) |
| SFX / SFX overlap | Folder, wipe, UI, commit, format clicks |

Picture map: [audio/in-the-repo-timings.json](./audio/in-the-repo-timings.json).

Other graphics beats are `type: "component"`. Working length is **5619 frames at 30fps (~187.3s)**. Clip durations come from ElevenLabs alignment.

## Replace the live clips

Overwrite these files, or change the `src` props on `screen-clip`, `presenter-clip`, and `cursor-clip` in `video.json`:

| File | Track |
|------|--------|
| `assets/clips/presenter.mp4` | Talking head |
| `assets/clips/screen.mp4` | Preview studio |
| `assets/clips/cursor-keys.mp4` | Mouse and keyboard (record on black) |

See the recording table in [brief.md](./brief.md). Clip audio is muted under the VO.

## Commands

From the monorepo root:

```bash
pnpm first-take validate examples/about-first-take/video.json
pnpm first-take preview examples/about-first-take/video.json
pnpm first-take still examples/about-first-take/video.json --frame=0 --out=out/still.png
pnpm first-take render examples/about-first-take/video.json --format=16x9
```
