# Agent guide: generate a First Take video

Read this before scaffolding a video, writing scene components, or editing `video.json`.

This file is for **agents**. Humans can follow it too. Normative specs live under [`.doc/`](.doc/); this page is the operational playbook.

**Do not import Remotion.** Use `first-take`, `first-take/media`, and `first-take/transitions` only.

---

## Mental model

```
pixels = f(localFrame, props, videoConfig)
```

A video is not a screen recording of React. The renderer evaluates the tree at integer frames, possibly **out of order and in parallel**. Same inputs must always produce the same pixels.

A **track** holds **clips**. A clip is a **component** or a **scene**. A **scene** is a nested timeline (tracks of clips) you can step into. Double-click a scene to edit its tracks; double-click a component to isolate it.

| Layer | Owns | Lives in |
|-------|------|----------|
| **Video** | Order, timing, formats, tracks, which modules to load | `video.json` |
| **Track** | One stacked lane | `tracks[]` |
| **Clip** | Duration, gap, props; `type` | `tracks[].clips[]` |
| **Component** | Frame-driven pixels (and optional `<Audio>`) from props | Default-exported `.tsx` (`type: "component"`) |
| **Scene** | Nested timeline you step into | JSON nest (`type: "scene"` + `tracks`) |

Components must not hardcode global clip order, sibling clips, or composition length. Continuity comes from **shared components + props**, not from re-describing the same UI in every clip. `src/scenes/*.tsx` is for **component** modules; scenes are JSON only.

---

## Workflow

Pick a working directory first.

| Context | CLI | Where `create` writes |
|---------|-----|------------------------|
| This monorepo | `pnpm first-take` | `examples/<slug>/` (then `pnpm install` to link the workspace) |
| A consumer project | `npx first-take` | `./<slug>/` |

Then:

1. **Scaffold** (or copy the closest example under [`examples/`](./examples/README.md)).
2. **Write shared chrome** (`src/components/`) before clip-specific motion.
3. **Write component modules** (`src/scenes/*.tsx`): default export, JSON-friendly props, `AbsoluteFill` root.
4. **Register** each leaf in `video.json` (`tracks[].clips`, `type: "component"`, component path relative to the JSON file, `props`, `durationInFrames`). Use `type: "scene"` when you need a nest (see [`examples/nested-scene`](./examples/nested-scene/README.md)).
5. **Step in / isolate** in preview: double-click a scene to edit its tracks; double-click a component to isolate it. Details shows the in-focus clip, or the video when nothing is in focus.
6. **Validate**, capture **stills** at start / mid / end, then **preview**, then **render**.

```bash
# monorepo
pnpm first-take create my-video --title "My Video"
pnpm install
pnpm first-take validate examples/my-video/video.json
pnpm first-take still examples/my-video/video.json --frame=0 --out=out/still.png
pnpm first-take preview examples/my-video/video.json
pnpm first-take render examples/my-video/video.json --format=16x9
```

```bash
# consumer project
npx first-take create my-video --title "My Video"
cd my-video && pnpm install
npx first-take validate video.json
npx first-take still video.json --frame=0 --out=out/still.png
npx first-take preview video.json
npx first-take render video.json --format=16x9
```

`--with-audio` on `create` adds a second **bed** track: a transparent **component** clip with `<Audio loop />` whose duration matches the visual track, pointing at `assets/audio/bed-loop.mp3`. `--force` overwrites a non-empty folder.

---

## Previewing a video

The preview is a long-running local server that the person looks at while you edit. Full guide: [`.doc/12-previewing-a-video.md`](./.doc/12-previewing-a-video.md). The rules that matter:

1. **Check for a running preview before you start one.** A second `first-take preview` does not replace the first. It starts a separate server on the next free port, and the person ends up with two tabs. Probe the ports: `curl -fs http://localhost:3333/__storyboard/projects` (then 3334, 3335, …) answers with JSON only if a preview is there, and the row with `"current": true` is the video it shows.
2. **Start it from the workspace root**, in the background, and read the URL it prints (`First Take preview: http://127.0.0.1:3333/`). The default port is 3333 but it moves to the next free port, so the printed URL is the truth. Tell the person the URL. Use `--no-open` unless you are starting it for a person with no tab open.
3. **Do not restart it to show a change.** Edits to `video.json`, scene components and assets reach the open tab by themselves, within about a second.
4. **Switch videos on the running preview** instead of starting another:

   ```bash
   curl -s -X POST http://localhost:3333/__storyboard/open \
     -H 'content-type: application/json' \
     -d '{"manifestPath":"/absolute/path/to/other-video/video.json"}'
   ```

   `{"ok":true}` means the open tab follows. It can only open videos it can see: next to the open one, directly under the folder it was started from, or under that folder's `examples/`. Anything else answers `That video is not in the current workspace`. An invalid `video.json` is refused and the preview stays where it was.
5. **Check your own work with `validate` and `still`**, not the preview. The preview is for the person.

## Working alongside the preview

When the person has `first-take preview` open, the studio tells you where they are:

| File | What it holds |
|------|---------------|
| `.first-take/context.json` | The selected clips (id, title, component file, track, start and end as time and frames, props) and the playhead, plus what plays at the playhead. Written within about half a second of any change. **Ignore it if `editorOpen` is `false` or `updatedAt` is old.** Never edit or commit it; the folder ignores itself. |
| `<video>.notes.json` (beside `video.json`) | Review notes the person left: `text`, optional `clipId` and `frame`, and `status` (`open` or `done`). Work through the open ones, then set `"status": "done"` (keep the rest of the file as it is). |

So "fix this title" or "make the second one longer" means the clip in `selected`, and "here" means the playhead. Edit `video.json` and component files as usual: the preview reloads by itself, pauses the person's editing while your changes land, outlines what you changed, and offers them a one-click revert. Save `video.json` in one write (write a temporary file and rename it) so the preview never reads half a file.

---

## Project layout

```
my-video/
  video.json                 # timeline source of truth (tracks[].clips)
  package.json
  src/
    scenes/                  # default-export component modules referenced by video.json
    components/              # shared chrome
  assets/
    audio/                   # files passed as props to <Audio />
    clips/                   # real footage for <Video />
```

Component paths in `video.json` resolve relative to the JSON file, **not** `assetsRoot`. Audio paths resolve as `dirname(video.json) / assetsRoot / path`.

---

## Building a component

### Contract

| Requirement | Detail |
|-------------|--------|
| Default export | The path in `video.json` must default-export a React function component |
| Props | JSON-serialisable only (strings, numbers, booleans, plain objects/arrays). Provide defaults |
| Root | Wrap in `AbsoluteFill` so the component fills `width × height` |
| Motion | Every animated value comes from `useCurrentFrame()` or a pure function of it |
| Layout | Size from `useVideoConfig().width` / `.height`. Do not hardcode 1920×1080 |
| JSDoc | Short block on the component |

### Forbidden for motion that must survive render

- CSS `transition` / `animation` / `@keyframes` / Tailwind `animate-*`
- `setTimeout` / `setInterval` / `requestAnimationFrame` / `Date.now()` for motion
- Wall-clock springs (`react-spring` and similar)
- Uncontrolled `Math.random()` (seed from frame if randomness is required)
- `import` from `remotion` or `@remotion/*`

Static CSS (solid colours, static shadows, static gradients) is fine.

### Template

```tsx
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "first-take";

/**
 * Opening hook: headline fades and rises into place.
 */
export default function HookScene({
  headline = "Fallback headline",
}: {
  headline?: string;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  // Author durations in seconds × fps so timing stays portable.
  const opacity = interpolate(frame, [0, 0.5 * fps], [0, 1], {
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [0, 0.5 * fps], [24, 0], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0e1524",
        alignItems: "center",
        justifyContent: "center",
        padding: width * 0.08,
        boxSizing: "border-box",
      }}
    >
      {/* Headline */}
      <div
        style={{
          opacity,
          transform: `translateY(${y}px)`,
          color: "#f2f5fb",
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: Math.max(36, width * 0.045),
          textAlign: "center",
          lineHeight: 1.25,
        }}
      >
        {headline}
      </div>
    </AbsoluteFill>
  );
}
```

Copy motion patterns from [`examples/motion-lab`](./examples/motion-lab/README.md) (typewriter, float, pulse, slide, stagger, spring, progress, rotate). Copy a full explainer from [`examples/hello-explainer`](./examples/hello-explainer/README.md).

### Motion APIs (`first-take`)

| API | Use |
|-----|-----|
| `useCurrentFrame()` | Local frame (0 at clip / sequence / nest start) |
| `useAbsoluteFrame()` | Composition-global frame when needed |
| `useVideoConfig()` | `fps`, `width`, `height`, `durationInFrames`, `id` |
| `interpolate(input, inputRange, outputRange, options)` | Map frame → number. Always pass `extrapolateRight: "clamp"` unless you intend overshoot |
| `spring({ frame, fps, from, to, durationInFrames, config })` | Frame-driven spring. Not wall-clock |
| `Easing` | `linear`, `quad`, `cubic`, `in` / `out` / `inOut`, `bezier(x1,y1,x2,y2)` for `interpolate` |
| `AbsoluteFill` | Full-bleed layer |
| `Sequence` | Nested timed section; `useCurrentFrame()` is **local** to `from` |
| `Series` | Sequential children |

Multi-beat motion inside one component clip:

```tsx
<Sequence from={0} durationInFrames={Math.round(0.5 * fps)}>
  <IntroBit />
</Sequence>
<Sequence from={Math.round(0.5 * fps)} durationInFrames={rest}>
  <MainBit />
</Sequence>
```

Cross-track blends (fades, wipes) use **overlapping tracks** and **in-component** opacity or masks via `useCurrentFrame()` / `interpolate`. Same-lane overlap is not allowed. See [`fade-overlap`](./examples/fade-overlap/README.md) and [`circle-wipe`](./examples/circle-wipe/README.md).

### Media (`first-take/media`)

Prefer these over raw `<img>` / `<video>` / `<audio>` so capture waits for readiness.

| API | Use |
|-----|-----|
| `staticFile("assets/…")` | Resolve a path under the project (no leading slash needed) |
| `Img` | Images; blocks capture until loaded |
| `Audio` | Clip-local SFX / beds. `volume` may be a number or `(localFrame) => number` |
| `Video` | Real footage. `startFrom` / `endAt` are **seconds in the source file**. Composition duration is still `durationInFrames` in JSON |

Clip `type` in `video.json` is `"component"` or `"scene"`. Real footage is **inside** a component via `<Video />`, never a reserved footage clip type.

Mute clip audio under series narration unless the beat is meant to be heard.

```tsx
import { staticFile, Video } from "first-take/media";

<Video
  src={staticFile("assets/clips/broll.mp4")}
  startFrom={10}
  endAt={30}
  muted
  objectFit="cover"
/>
```

Clip examples: [`clip-trim-fullscreen`](./examples/clip-trim-fullscreen/README.md), [`clip-pip-presenter`](./examples/clip-pip-presenter/README.md), [`clip-overlay-shapes`](./examples/clip-overlay-shapes/README.md), [`clip-zoom-presenter`](./examples/clip-zoom-presenter/README.md), [`clip-hard-cut`](./examples/clip-hard-cut/README.md), [`clip-sound-move`](./examples/clip-sound-move/README.md).

### Step-in vs isolate

Double-click a **scene** clip to step into its nested tracks (blue nest colour on the parent timeline). Double-click a **component** clip to isolate that leaf with the current props, local frame `0`, duration = clip length. Other tracks unmount in isolate mode, so their audio unmounts too. Back / Escape leave isolate, then pop the nest focus stack. Details edits props as a live preview override when that clip is in focus; committed changes auto-save to `video.json`. Studio layout: [README.md § Preview](./README.md#preview). Teaching cut: [`examples/nested-scene`](./examples/nested-scene/README.md).

---

## Using components from `video.json`

Schema v4. Full field list: [`.doc/06-video-json-schema.md`](.doc/06-video-json-schema.md).

### Minimal silent video

```json
{
  "schemaVersion": 4,
  "slug": "my-video",
  "title": "My Video",
  "fps": 30,
  "formats": [
    { "id": "16x9", "aspectRatio": "16:9", "width": 1920, "height": 1080 }
  ],
  "tracks": [
    {
      "id": "main",
      "clips": [
        {
          "id": "01",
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

### Clip fields agents actually set

| Field | Rule |
|-------|------|
| `id` | Stable string (`"01"`, `"hook"`). Unique **across the whole tree** |
| `type` | `"component"` (leaf module) or `"scene"` (nested `tracks`) |
| `component` | Required when `type` is `"component"`. Path relative to `video.json`. Module must default-export |
| `tracks` | Required when `type` is `"scene"`. Nested timeline of clips |
| `props` | Arbitrary JSON. Cascades from ancestor scenes into leaves (leaf wins). Audio paths here are validated |
| `durationInFrames` | Local length. For narrated clips, derive from speech (below) |
| `gapBeforeFrames` | Empty time on this track before the clip (default 0) |

Blends between clips: place them on **different tracks** so they overlap in time, then fade or wipe inside the component module.

### Duration math

```
per track:
  cursor = 0
  for each clip:
    cursor += gapBeforeFrames
    clip starts at cursor
    cursor += durationInFrames
totalFrames = max(root trackLengths)
```

Seconds ↔ frames: `round(seconds * fps)` and `frame / fps`. Default fps is **30**.

### Narrated explainers (audio-first)

Picture follows speech. Do not invent narrated scene lengths when alignment exists.

1. One continuous narration file for the whole body script (not one file per scene).
2. Walk alignment to set each clip’s `audioStartSeconds` / `audioEndSeconds`.
3. Set duration with a small lead-out so cuts are not clipped:

```
LEAD_OUT_FRAMES ≈ 3–5
durationInFrames = round((audioEndSeconds - audioStartSeconds) * fps) + LEAD_OUT_FRAMES
```

4. Put the VO file on a spanning **audio track** and delay it with `<Audio startFromFrame={leadFrames} />`. Put the jingle on the opening visual **component** clip. Put a looping bed on the same mix component (or a dedicated bed track) with `durationInFrames` equal to the video.

Worked files: [`examples/hello-explainer`](./examples/hello-explainer/README.md), [`examples/audio-mix`](./examples/audio-mix/README.md), [`examples/audio-volume-fade`](./examples/audio-volume-fade/README.md), [`examples/track-overlay`](./examples/track-overlay/README.md), [`examples/nested-scene`](./examples/nested-scene/README.md). Timing model: [`.doc/04-timing-and-audio.md`](.doc/04-timing-and-audio.md).

---

## CLI (what to run, when)

| Command | When |
|---------|------|
| `create <slug>` | New project. `--dir`, `--title`, `--with-audio`, `--force` |
| `validate <video.json>` | After every JSON or asset path change. Catches schema, fade math, missing audio |
| `still <video.json> --frame=N` | Self-audit a scene. Capture start, mid, and end before presenting |
| `preview <video.json>` | Studio: stage, details view, multi-lane timeline. Long-running: start it once, in the background. `--port`, `--no-open`. See [Previewing a video](#previewing-a-video) |
| `render <video.json>` | Encode MP4. `--format=16x9\|all`, `--out`, `--concurrency`, `--keep-frames` |

`--silent` / `--no-audio` mute **encode** audio. They do not quiet logs. `--verbose` prints FFmpeg and phase detail.

Rendered files land in `out/` (for example `out/my-video-16x9.mp4`). Pin a path with `--out=out/hello.mp4`.

Validate does **not** execute components or type-check props. Broken motion only shows up in still / preview / render.

---

## Which example to copy

| Job | Start from |
|-----|------------|
| Full dual-format explainer with in-scene mix | [`examples/hello-explainer`](./examples/hello-explainer/README.md) |
| Stacked overlay tracks + gaps | [`examples/track-overlay`](./examples/track-overlay/README.md) |
| Many stacked lanes (timeline scroll) | [`examples/many-tracks`](./examples/many-tracks/README.md) |
| First Take `TitleCard` kit | [`examples/first-take-kit`](./examples/first-take-kit/README.md) |
| Frame-driven motion catalogue | [`examples/motion-lab`](./examples/motion-lab/README.md) |
| Smallest interpolate + spring | [`examples/motion-basics`](./examples/motion-basics/README.md) |
| Cross-track fade | [`examples/fade-overlap`](./examples/fade-overlap/README.md) |
| Circle iris wipe | [`examples/circle-wipe`](./examples/circle-wipe/README.md) |
| 16:9 + 9:16 | [`examples/multi-format`](./examples/multi-format/README.md) |
| Series jingle / bed / narration as scene Audio | [`examples/audio-mix`](./examples/audio-mix/README.md) |
| Frame-varying `Audio` volume | [`examples/audio-volume-fade`](./examples/audio-volume-fade/README.md) |
| Trimmed full-screen clip | [`examples/clip-trim-fullscreen`](./examples/clip-trim-fullscreen/README.md) |
| Presenter PIP + graphics | [`examples/clip-pip-presenter`](./examples/clip-pip-presenter/README.md) |
| Shapes over footage | [`examples/clip-overlay-shapes`](./examples/clip-overlay-shapes/README.md) |
| Ken Burns zoom | [`examples/clip-zoom-presenter`](./examples/clip-zoom-presenter/README.md) |
| Hard cut between clips | [`examples/clip-hard-cut`](./examples/clip-hard-cut/README.md) |
| Moving clip with sound | [`examples/clip-sound-move`](./examples/clip-sound-move/README.md) |
| Long timeline alignment (5 min colour holds + second counter) | [`examples/timeline-alignment`](./examples/timeline-alignment/README.md) |
| Frame-seeked Three.js / WebGL | [`examples/three-robot`](./examples/three-robot/README.md) |
| Nested scene (step-in + prop cascade) | [`examples/nested-scene`](./examples/nested-scene/README.md) |

Playable previews: [`examples/README.md`](./examples/README.md). Descriptions: [README.md](./README.md#examples).

---

## Agent checklist

Before presenting a scene or render:

- [ ] Default-exported React component; props JSON-friendly with defaults
- [ ] Root fills the frame (`AbsoluteFill` or equivalent)
- [ ] All motion from `useCurrentFrame()` / `interpolate` / `spring` / `Easing`
- [ ] No CSS / Tailwind / rAF / wall-clock animation for motion
- [ ] Multi-format layout uses `width` / `height` from `useVideoConfig()`
- [ ] Media uses `first-take/media` (`staticFile`, `Img`, `Audio`, `Video`)
- [ ] No Remotion imports; no hard-coded clip index or sibling clips
- [ ] `video.json` uses `schemaVersion` 4 and `tracks[].clips`; clip ids unique across the tree; blends use overlapping tracks + in-component motion
- [ ] Narrated durations derived from alignment + lead-out, not guessed
- [ ] `validate` passes; stills captured at start / mid / end look correct
- [ ] Shared chrome lives in `src/components/`, not copy-pasted per clip
- [ ] Scene nests use `type: "scene"` (JSON only); leaves use `type: "component"`

---

## Normative docs

| Doc | When to open it |
|-----|-----------------|
| [`.doc/01-core-concepts.md`](.doc/01-core-concepts.md) | Why frame-driven motion exists |
| [`.doc/06-video-json-schema.md`](.doc/06-video-json-schema.md) | Every `video.json` field |
| [`.doc/07-authoring-guide.md`](.doc/07-authoring-guide.md) | Short human how-to |
| [`.doc/10-component-requirements.md`](.doc/10-component-requirements.md) | Component contract |
| [`.doc/04-timing-and-audio.md`](.doc/04-timing-and-audio.md) | Narration clocks vs composition clocks |
| [`.doc/09-video-clips.md`](.doc/09-video-clips.md) | `<Video />` trim / PIP / overlays |
| [`.claude/skills/video-generate-explainer/SKILL.md`](.claude/skills/video-generate-explainer/SKILL.md) | Gated explainer production pipeline (brief → script → scenes → render) |
