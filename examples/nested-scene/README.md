# Nested Scene

A short teaching cut for **schema v4 nested scenes**. On the parent timeline, **Welcome** is one scene clip (blue nest colour). Double-click it to step into its own tracks: background, logo, and three timed SFX hits. Scene props (`label`, `volumePercent`) cascade into the inner components.

Catalogue: [examples/README.md](../README.md).

## Preview

<video src="./preview.mp4" controls playsinline width="720"></video>

[Play preview](./preview.mp4)

## Parent timeline

| Track | Layout |
|-------|--------|
| Visual | Welcome nest (90f / 3s), then Hold (60f / 2s) |

## Inside Welcome (double-click)

| Track | Layout |
|-------|--------|
| Background | Brand field (90f) |
| Logo | Lockup wordmark (90f) — reads `label` from the scene |
| Audio | Hit A / B / C (15f each, gaps) — `src` on the clip, `volumePercent` from the scene |

Composition length is **150 frames** (5 seconds at 30 fps).

## Commands

```bash
pnpm first-take validate examples/nested-scene/video.json
pnpm first-take preview examples/nested-scene/video.json
pnpm first-take render examples/nested-scene/video.json --format=16x9 --silent
```
