# Video file specification (`video.json`)

Normative specification for the First Take **video definition file** — the JSON
manifest that drives validation, preview, still capture, and MP4 render.

Validated by `first-take/schema` (`videoManifestSchema`). Current
`schemaVersion` is **`4`**.

A **track** holds **clips**. A clip is a **component** or a **scene**. A **scene** is a nested timeline (tracks of clips) you can step into. Double-click a scene to edit its tracks; double-click a component to isolate it.

`src/scenes/*.tsx` (and other module paths) remain folders for **component** modules. A scene is JSON (`type: "scene"` with nested `tracks`).

Companion docs:

| Doc | Role |
|-----|------|
| This file | Normative field and validation contract |
| [04-timing-and-audio.md](./04-timing-and-audio.md) | In-scene Audio, Sequence clipping, nested local time |
| [07-authoring-guide.md](./07-authoring-guide.md) | Practical CLI / project layout |
| [10-component-requirements.md](./10-component-requirements.md) | Requirements for React modules referenced by this file |
| [09-video-clips.md](./09-video-clips.md) | Embedding real footage *inside* components |

---

## 1. Purpose and layer model

```
video.json  →  tracks[] of clips + formats
     │
     ├─ clip type "component" → resolves a React module
     ├─ clip type "scene" → nested tracks[] of clips (step-in)
     ├─ scans resolved clip props for audio file paths (best-effort)
     └─ composition duration = max(root track lengths)
```

| Layer | Owned by | Responsibility |
|-------|----------|----------------|
| **Video** | `video.json` | Root tracks, formats, fps, which modules to load |
| **Track** | One entry in `tracks[]` | One stacked lane. Index 0 paints on the bottom |
| **Clip** | One entry in `track.clips[]` | Timing (`durationInFrames`, `gapBeforeFrames`), optional props |
| **Component** | Clip with `type: "component"` | Leaf: default-exported `.tsx` → frame-driven pixels / `<Audio>` |
| **Scene** | Clip with `type: "scene"` | Nested timeline: its own `tracks[]` of clips; step into in preview |

The JSON file is the single source of timeline truth. Components must not
hardcode global clip order or composition length.

---

## 2. File identity

| Property | Value |
|----------|--------|
| Typical filename | `video.json` (any path accepted by the CLI) |
| Encoding | UTF-8 JSON object |
| Schema | `schemaVersion: 4` |
| Validate | `pnpm first-take validate <path-to-video.json>` |

Invalid JSON, schema failures, duplicate clip ids across the tree, legacy
`tracks[].scenes` / `visualType`, unsupported clip `type`, scene duration
exceeding intrinsic nest length, or missing referenced audio files cause
validation to fail.

---

## 3. Root object

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `schemaVersion` | `4` (literal) | yes | — | Breaking bump from v3 (`scenes` → `clips`, `visualType` → `type`) |
| `slug` | non-empty string | yes | — | Output filename stem |
| `title` | non-empty string | yes | — | Human-readable title |
| `group` | string | no | — | Heading the video is listed under in the preview studio's video menu. Blank or absent lists it with no heading. Organisation only; it does not affect rendering |
| `fps` | positive number | no | `30` | Frames per second for the whole composition |
| `formats` | `Format[]` | yes (≥1) | — | One render pass per format unless the CLI selects one |
| `assetsRoot` | string | no | `"."` | Base directory for audio paths found in resolved clip props |
| `tracks` | `Track[]` | yes (≥1) | — | Stacked lanes; at least one track must contain a clip |

There is no root `scenes[]`, `leadIn`, or `seriesAudio`. A one-track video is
still a valid video. Opening bumpers are ordinary component clips (or a scene
nest) on a visual track.

### 3.1 Format

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | non-empty string | yes | Stable id used in CLI `--format` and output names (e.g. `16x9`) |
| `aspectRatio` | non-empty string | yes | Descriptive label (e.g. `16:9`); not used for math |
| `width` | positive integer | yes | Render width in pixels |
| `height` | positive integer | yes | Render height in pixels |

All formats share the same timeline, fps, tracks, and audio. Only layout that
reads `useVideoConfig().width` / `.height` should differ per format.

### 3.2 Track

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | non-empty string | yes | Stable lane id |
| `title` | non-empty string | no | Preview label (falls back to `id`) |
| `description` | non-empty string | no | Optional preview note (details view, when the track is in focus) |
| `clips` | `Clip[]` | yes | Clips on this lane, in order (may be empty) |

Track 0 is the bottom paint layer. Later tracks paint on top. Empty time on a
track (gaps) mounts no `Sequence`.

The same track shape is used at the root and inside a scene nest.

---

## 4. Clip object

Each item in `track.clips[]` is a **clip**. Discriminate on `type`.

### 4.1 Shared fields

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `id` | non-empty string | yes | — | Unique **across the whole tree** (every nest depth) |
| `title` | non-empty string | yes | — | Human label |
| `type` | `"component"` \| `"scene"` | yes | — | Leaf module vs nested timeline |
| `props` | object | no | — | Merged into leaves (see §4.5); component clips also spread onto the React module |
| `durationInFrames` | positive integer | yes | — | Local length of this clip on its parent track |
| `gapBeforeFrames` | integer ≥ 0 | no | `0` | Empty frames on this track before the clip |

Fades, wipes, and other blends are **not** schema fields. Use overlapping tracks and frame-driven motion inside component modules. See [`fade-overlap`](../examples/fade-overlap/README.md) and [`circle-wipe`](../examples/circle-wipe/README.md).

### 4.2 Component clip (`type: "component"`)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `component` | non-empty string | yes | Module path relative to the JSON file |

```
resolve(dirname(video.json), clip.component)
```

`assetsRoot` does **not** apply to component paths.

The module **must** default-export a React component. See
[10-component-requirements.md](./10-component-requirements.md).

Real footage is embedded **inside** a component via `first-take/media` `<Video />`,
not via a reserved clip type. See [09-video-clips.md](./09-video-clips.md).

### 4.3 Scene clip (`type: "scene"`)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `tracks` | `Track[]` | yes | Nested timeline (same track/clip rules as the root) |

A scene has **no** `component` field. Its picture and audio come from the
component clips inside its nested tracks.

In preview, scene clips use the nest colour (blue). Double-click a scene to
**step into** its tracks; double-click a component to **isolate** it.

Scene `durationInFrames` must not exceed the intrinsic length of its nested
tracks (`max` of nested track lengths). Validation rejects an oversize scene.

### 4.4 Props

`props` is an arbitrary JSON object. First Take does not validate prop shapes.
Prefer serialisable values. Audio file paths in **resolved** props (strings
ending `.mp3` / `.wav` / `.m4a` / `.aac`) are scanned by `validate` and must
exist under `assetsRoot` unless `--no-assets`.

### 4.5 Prop cascade

When rendering a component clip inside one or more ancestor scenes, props are
shallow-merged **outer → inner**, then the leaf clip’s own props, then any live
preview override. **The leaf wins** on key conflicts.

```
resolved = { ...sceneA.props, ...sceneB.props, ...componentClip.props, ...override }
```

Use this so a nest can set shared knobs (`label`, `volumePercent`) once while
inner clips override only what they need.

---

## 5. Duration math

Composition length is the **longest root track**, not the sum of every clip.

Per track (root or nested):

```
cursor = 0
for each clip:
  cursor += gapBeforeFrames
  clip starts at cursor
  cursor += durationInFrames
trackLength = cursor
```

At the root: `totalFrames = max(root trackLengths)`.

Inside a scene, the same math defines the nest’s intrinsic length. Nested
component clips see **local time** relative to the enclosing scene sequence
(frame 0 at the start of that nest), not the composition clock.

Implemented in `first-take/schema` as `trackDurationInFrames`,
`totalDurationInFrames`, `clipPlacements`, and related helpers.

A looping bed that should last the whole video is a **component** clip whose
`durationInFrames` equals that video. Tracks do not auto-stretch.

---

## 6. Minimal, nested, and stacked examples

### Minimal (silent, one track)

```json
{
  "schemaVersion": 4,
  "slug": "solid-frames",
  "title": "Solid Frames",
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
          "title": "Colour hold",
          "type": "component",
          "component": "src/scenes/Colour.tsx",
          "props": { "colour": "#112233" },
          "durationInFrames": 30
        }
      ]
    }
  ]
}
```

### Nested scene

See [`examples/nested-scene`](../examples/nested-scene/README.md): a parent
**Welcome** scene clip with nested background / logo / audio tracks, then a
**Hold** component clip.

Sketch:

```json
{
  "schemaVersion": 4,
  "slug": "nested-scene",
  "title": "Nested Scene",
  "fps": 30,
  "formats": [
    { "id": "16x9", "aspectRatio": "16:9", "width": 640, "height": 360 }
  ],
  "tracks": [
    {
      "id": "visual",
      "clips": [
        {
          "id": "welcome",
          "title": "Welcome",
          "type": "scene",
          "durationInFrames": 90,
          "props": { "label": "First Take", "volumePercent": 70 },
          "tracks": [
            {
              "id": "background",
              "clips": [
                {
                  "id": "welcome-field",
                  "title": "Brand field",
                  "type": "component",
                  "component": "src/scenes/Field.tsx",
                  "durationInFrames": 90
                }
              ]
            },
            {
              "id": "logo",
              "clips": [
                {
                  "id": "welcome-lockup",
                  "title": "Lockup",
                  "type": "component",
                  "component": "src/scenes/Lockup.tsx",
                  "durationInFrames": 90
                }
              ]
            }
          ]
        },
        {
          "id": "hold",
          "title": "Hold",
          "type": "component",
          "component": "src/scenes/Hold.tsx",
          "props": { "headline": "Next beat" },
          "durationInFrames": 60
        }
      ]
    }
  ]
}
```

### Stacked overlay

See [`examples/track-overlay`](../examples/track-overlay/README.md)
(`video.json`): opaque background track, gapped
transparent overlays, optional third track for z-order.

### In-scene audio

See [`examples/hello-explainer`](../examples/hello-explainer/README.md) and
[`examples/audio-mix`](../examples/audio-mix/README.md):
visual track plus a spanning mix **component** clip that mounts `<Audio>`.

---

## 7. Validation checklist

`pnpm first-take validate <video.json>` (via `validateVideoFile`) checks:

1. File exists and parses as JSON
2. Legacy rejection: `schemaVersion` 2/3, `tracks[].scenes`, `visualType`, `transitionIn`
3. Zod schema (`videoManifestSchema`, `schemaVersion` 4)
4. Unique clip ids across the whole tree (every nest depth)
5. Scene `durationInFrames` does not exceed nested intrinsic length
6. At least one track contains a clip
7. Audio paths in resolved clip props exist (unless `checkAssets: false`)
8. Every clip `type` is `"component"` or `"scene"`

It does **not** type-check React props or execute components.

---

## 8. Project layout convention

Scaffolded by `pnpm first-take create <slug>`:

```
my-video/
  video.json
  package.json
  src/
    scenes/          # component modules (default exports)
  assets/
    audio/
```

`--with-audio` adds a second bed track and a bed **component** with
`<Audio loop />`. In preview: double-click a **scene** to step in; double-click
a **component** to isolate it.

This layout is conventional, not schema-enforced. Nested scenes live only in
JSON; they are not extra `.tsx` files.

---

## 9. Compatibility

| Change | Guidance |
|--------|----------|
| v1 `scenes` / `leadIn` / `seriesAudio` | Removed. Rewrite as `tracks[]` and in-scene `<Audio>` |
| v2 `transitionIn` | Removed in v3. Use overlapping tracks and in-scene fades/wipes |
| v3 `tracks[].scenes` / `visualType` | **Rejected.** Rename to `tracks[].clips`; use `type: "component"` or `type: "scene"` |
| Add optional root/clip fields | Prefer backward-compatible additions; keep `schemaVersion: 4` until a break |
| Rename/remove fields or change types | Bump `schemaVersion` and update this doc + `first-take/schema` |

Schema source of truth in code: `packages/schema/src/manifest.ts`.
