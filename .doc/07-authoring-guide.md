# Authoring guide

Practical how-to for writing videos. Normative contracts:

- Clip / video file: [06-video-json-schema.md](./06-video-json-schema.md)
- Component requirements: [10-component-requirements.md](./10-component-requirements.md)

A **track** holds **clips**. A clip is a **component** or a **scene**. A **scene** is a nested timeline (tracks of clips) you can step into. Double-click a scene to edit its tracks; double-click a component to isolate it.

## Frame-driven motion

Every animated value must come from `useCurrentFrame()` (or a pure function of it). Remotion-style rules apply — see [01-core-concepts.md](./01-core-concepts.md) and the full checklist in [10-component-requirements.md](./10-component-requirements.md).

```tsx
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "first-take";

export default function TitleCard({ headline }: { headline: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, 0.5 * fps], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ opacity }}>{headline}</div>
    </AbsoluteFill>
  );
}
```

## Do not

- CSS `transition` / `animation` / Tailwind `animate-*`
- `setTimeout` / `requestAnimationFrame` for motion that must survive render
- Wall-clock spring libraries

## Project layout

```
my-video/
  video.json
  src/
    scenes/          # component modules referenced by tracks[].clips[].component
    components/
  assets/
    audio/
```

Scaffold that layout with:

```bash
pnpm first-take create my-video
```

Register leaves under `tracks[].clips` with `type: "component"`. Nest a timeline
with `type: "scene"` and nested `tracks` — no extra `.tsx` for the scene itself.

## CLI

```bash
pnpm first-take create my-video
pnpm first-take validate my-video/video.json
pnpm first-take still my-video/video.json --frame=0 --out=out/still.png
pnpm first-take render my-video/video.json --format=16x9
pnpm first-take preview my-video/video.json
```

By default, render/still print progress and errors only. Pass `--verbose` (global) for FFmpeg output and detailed phase logs. `--silent` / `--no-audio` mute audio in the encode — they do not quiet logging.

## Step-in vs isolate

- **Scene** (blue nest colour on the parent timeline): double-click to **step into** its nested tracks. Edit inner clips; Back / Escape steps out.
- **Component**: double-click to **isolate** that leaf on a local clock. Other tracks unmount (including their audio). Back restores the focused timeline.

Details edits props as a live override when that clip is in focus; committed changes auto-save to `video.json`. With nothing in focus, details shows the video. Studio layout: [README.md § Preview](../README.md#preview). Starting the preview, switching videos and working alongside it: [12-previewing-a-video.md](./12-previewing-a-video.md). Teaching cut: [`examples/nested-scene`](../examples/nested-scene/README.md).

## Sequences

Wrap timed sections in `<Sequence from={n} durationInFrames={d}>`. Inside, `useCurrentFrame()` is relative to that start — keep components reusable. Nested scene clips also reset local time for everything inside the nest.
