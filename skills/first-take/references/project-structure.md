# Project structure, new videos and components

## Layout

A workspace holds one folder per video. Start the preview from the workspace
root so you can switch between them. To file related videos under a heading in
that list, set the same optional `"group"` string in each `video.json`.

```
workspace/
  .env                     # provider keys (git-ignored)
  my-video/
    video.json             # timeline: the source of truth
    package.json
    src/
      scenes/              # default-export components that video.json points at
      components/          # shared pieces imported by scenes
    assets/
      audio/               # narration, music, sound effects
      images/
      clips/               # real footage
```

## New video

```bash
npx first-take create my-video --title "My Video"
cd my-video && npm install      # or pnpm install
npx first-take validate video.json
```

- The slug starts with a letter or number; letters, numbers, `-` and `_` only.
- If an `examples/` folder exists the video goes in `examples/<slug>/`. Use
  `--dir` to choose.
- The scaffold has 16:9 and 9:16 formats and two placeholder clips. Replace the
  placeholders, and remove a format the person does not want.
- `--with-audio` adds a looping bed track expecting
  `assets/audio/bed-loop.mp3`; use `validate --no-assets` until it exists.
- `--force` overwrites a non-empty folder. Do not use it unless asked.
- `create` writes no `.gitignore`. Make sure `.env`, `node_modules/` and `out/`
  are ignored.

## Model

A **track** is one stacked lane. It holds **clips**. A clip is either a
**component** (a React module) or a **scene** (a nested timeline of tracks,
JSON only). Later tracks draw over earlier ones.

```json
{
  "schemaVersion": 4,
  "slug": "my-video",
  "title": "My Video",
  "fps": 30,
  "formats": [{ "id": "16x9", "aspectRatio": "16:9", "width": 1920, "height": 1080 }],
  "assetsRoot": ".",
  "tracks": [
    {
      "id": "main",
      "clips": [
        {
          "id": "hook",
          "title": "Hook",
          "type": "component",
          "component": "src/scenes/01-Hook.tsx",
          "props": { "headline": "You hit Tab. Nothing highlights." },
          "durationInFrames": 90
        }
      ]
    }
  ]
}
```

| Field | Rule |
|-------|------|
| `id` | Unique across the whole tree |
| `component` | Relative to `video.json` |
| `props` | Any JSON; ancestor scene props cascade down and the leaf wins |
| `durationInFrames` | Required. `seconds × fps` |
| `gapBeforeFrames` | Empty time before the clip on its track (default 0) |

Video length is the longest track. Save `video.json` in one write (temporary
file, then rename) so an open preview never reads half a file.

## Component

```tsx
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "first-take";

/** Headline fades and rises into place. */
export default function HookScene({ headline = "Fallback headline" }: { headline?: string }) {
  const frame = useCurrentFrame(); // local to this clip
  const { fps, width } = useVideoConfig();
  const opacity = interpolate(frame, [0, 0.5 * fps], [0, 1], { extrapolateRight: "clamp" });
  const y = interpolate(frame, [0, 0.5 * fps], [24, 0], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0e1524", alignItems: "center", justifyContent: "center", padding: width * 0.08, boxSizing: "border-box" }}>
      <div style={{ opacity, transform: `translateY(${y}px)`, color: "#f2f5fb", fontSize: width * 0.045, textAlign: "center" }}>
        {headline}
      </div>
    </AbsoluteFill>
  );
}
```

Also available: `Sequence` (a timed section with its own local frame), `Series`,
`useAbsoluteFrame`, and `spring({ frame, fps, from, to })`.

`AbsoluteFill` is already 100% wide and tall, so any padding on it needs
`boxSizing: "border-box"` or the content is pushed off centre.

A component should not know about the clips around it. Continuity comes from
shared components and props.

## Media in components

```tsx
import { Audio, Img, Video, staticFile } from "first-take/media";

<Img src={staticFile("assets/images/hero.png")} />
<Video src={staticFile("assets/clips/broll.mp4")} startFrom={10} endAt={30} muted objectFit="cover" />
<Audio src={staticFile("assets/audio/narration.mp3")} startFromFrame={120} />
```

Asset paths resolve from `video.json`'s folder plus `assetsRoot`.
`startFrom`/`endAt` are seconds in the source file; `startFromFrame` is frames
from the start of the clip. `validate` checks that audio files exist but not
images or footage, so confirm those with `still`.

## More

Full schema, authoring guide and working examples:
<https://github.com/levi-putna/first-take> (`.doc/` and `examples/`).
