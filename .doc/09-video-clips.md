# Real video clips (v1)

First Take embeds real footage with a Remotion-style **offthread** path so every composition frame is deterministic.

## How Remotion does it

- Preview: HTML `<video>` seeked to the timeline time (convenient, not always frame-exact).
- Render: **`OffthreadVideo`** asks FFmpeg (outside the browser) for the exact source frame and shows it as an `<img>`. That avoids Chromium seek drift during concurrent screenshot capture.
- Trim props (`startFrom` / `endAt`, now `trimBefore` / `trimAfter`) select a window in the *source* file; composition duration is authored separately.

## How First Take mirrors that

1. `<Video src startFrom endAt />` registers the clip and computes media time from `useCurrentFrame()`.
2. **`endAt` is optional.** When omitted, the clip plays for the full enclosing `Sequence` (the component clip's `durationInFrames` in `video.json`), matching how `<Audio>` defaults to sequence length. Use explicit `endAt` only when you need a shorter trim window inside the source file.
3. During `renderMedia`, Playwright mounts the composition at **every component clip start** (including nested scenes with `gapBeforeFrames`), collects video/audio descriptors, then **pre-extracts** a JPEG sequence for the trim window at composition `fps` (`packages/renderer/src/video-frames.ts`).
4. The page receives `__STORYBOARD_VIDEO_FRAMES__`; `<Video>` switches to `<img>` stills for capture. `delayRender` blocks each screenshot until the still is decoded.
5. Source audio is muxed via the existing Audio registry with `mediaStartSeconds` / `mediaEndSeconds` → FFmpeg `atrim`.

Positioning is plain CSS: full-bleed `AbsoluteFill`, or a sized/positioned wrapper for PIP.

## Examples

| Project | Demonstrates |
|---------|----------------|
| [`clip-trim-fullscreen`](../examples/clip-trim-fullscreen/README.md) | Full-screen clip, `startFrom={10}` `endAt={30}` (20s) |
| [`clip-pip-presenter`](../examples/clip-pip-presenter/README.md) | Presenter PIP bottom-left + animated graphics |
| [`clip-overlay-shapes`](../examples/clip-overlay-shapes/README.md) | Full-screen clip with shapes animated on top |
| [`clip-zoom-presenter`](../examples/clip-zoom-presenter/README.md) | Ken Burns zoom in, hold, then zoom out |
| [`clip-hard-cut`](../examples/clip-hard-cut/README.md) | Two clips back-to-back, no fade |
| [`clip-sound-move`](../examples/clip-sound-move/README.md) | Sound-on clip that drifts around the frame |

Assets live under each example's `assets/clips/`. Playable previews: [`examples/README.md`](../examples/README.md).
