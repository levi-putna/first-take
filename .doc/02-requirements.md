# Product requirements

First Take is a general-purpose, frame-deterministic React video engine. Requirements below adapt Remotion's proven ideas: pure React components, track + JSON assembly, CLI build, and in-scene audio.

A **track** holds **clips**. A clip is a **component** or a **scene**. A **scene** is a nested timeline (tracks of clips) you can step into. Double-click a scene to edit its tracks; double-click a component to isolate it.

## 1. Goals

| ID | Goal |
|----|------|
| G1 | Author videos as React UI, not as generative black-box clips (real footage allowed inside components). |
| G2 | Guarantee frame-accurate, deterministic output so the same artefacts always produce the same file. |
| G3 | Let authors step into a scene nest or isolate a component (double-click on the timeline) with live prop overrides. |
| G4 | Assemble a full video from a declarative JSON definition plus component and media artefacts. |
| G5 | Provide a CLI that builds video(s) from those artefacts for local and CI use. |
| G6 | Align timing and audio with in-scene `<Audio>` (Sequence-relative clips; looping beds as full-length component clips). |

## 2. Non-goals

| ID | Non-goal |
|----|----------|
| NG1 | Depend on or re-export any Remotion package. |
| NG2 | Replace the full explainer *production pipeline* (brief, script, ElevenLabs, critic gates) - First Take is the **render/runtime** those artefacts feed. |
| NG3 | Primary support for live-action NLE-style editing. |
| NG4 | Wall-clock CSS animation as a supported motion path. |

## 3. Personas and jobs

- **Component author** - builds reusable motion graphics; needs isolation preview and prop knobs.
- **Scene author / agent** - wires component clips (and optional scene nests) timed to narration.
- **Pipeline / CI** - runs the CLI to produce `final.mp4` (and multi-format variants) without a GUI.
- **Explainer skill** - produces `scenes.json`-like manifests, narration, and assets that First Take consumes.

## 4. Functional requirements

### 4.1 Components

| ID | Requirement |
|----|-------------|
| F-C1 | Components are standard React function components with typed props. |
| F-C2 | Components drive all motion from the engine's current-frame API (local to their sequence). |
| F-C3 | A component clip can be isolated in preview; changing details props is a live override that auto-saves to `video.json`. |
| F-C4 | Shared / kit components are importable by many modules without forking. |
| F-C5 | Components read `width` / `height` / `fps` from video config for multi-format layout. |

### 4.2 Clips, scenes, and nests

| ID | Requirement |
|----|-------------|
| F-S1 | A **component** clip references a React module and supplies props / data for that beat. |
| F-S2 | A clip declares `durationInFrames` (for narrated component clips, derived from audio alignment upstream). |
| F-S3 | Fades and wipes are authored in component modules (frame-driven opacity or masks). |
| F-S4 | Clip `type` values: `component` (leaf module) and `scene` (nested `tracks[]`). Real / generated footage stays inside components via `<Video />`, not as separate clip types. |
| F-S5 | Clips may include empty narration (wordless beats) with author-defined duration. |
| F-S6 | A **scene** clip is a nested timeline; clip ids are unique across the whole tree; ancestor scene props cascade into nested component clips (leaf wins). |

### 4.3 Video definition (JSON)

| ID | Requirement |
|----|-------------|
| F-V1 | One JSON file defines a single video (`schemaVersion` 4: slug, title, fps, formats, `tracks[].clips`). |
| F-V2 | Formats are an array of `{ id, aspectRatio, width, height }`; one render pass per format from the same timeline. |
| F-V3 | Audio is in-scene (`<Audio>` / unmuted `<Video>`); file paths typically live in props. |
| F-V4 | Total `durationInFrames` is the longest root track (gaps + clip durations). |
| F-V5 | The schema is versioned (`schemaVersion`) so the CLI can reject or migrate old manifests. |
| F-V6 | Asset paths in the JSON resolve relative to a known project root / public dir. |

Example shape (illustrative):

```json
{
  "schemaVersion": 4,
  "slug": "example-feature",
  "title": "Example feature",
  "fps": 30,
  "formats": [
    { "id": "16x9", "aspectRatio": "16:9", "width": 1920, "height": 1080 }
  ],
  "tracks": [
    {
      "id": "visual",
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
    },
    {
      "id": "visual-b",
      "clips": [
        {
          "id": "02",
          "title": "Fix",
          "type": "component",
          "component": "src/scenes/02-Fix.tsx",
          "props": {},
          "durationInFrames": 120,
          "gapBeforeFrames": 75
        }
      ]
    }
  ]
}
```

### 4.4 Timeline and transitions

| ID | Requirement |
|----|-------------|
| F-T1 | Clips play in track order; later tracks paint on top. |
| F-T2 | Blends use overlapping tracks; motion (fade, wipe) lives in component modules. |
| F-T3 | Same-lane clip overlap is forbidden; gaps separate clips on one track. |
| F-T4 | A continuous background is a full-length component clip on a lower track (see [`examples/track-overlay`](../examples/track-overlay/README.md)). |

### 4.5 Audio

| ID | Requirement |
|----|-------------|
| F-A1 | Support multiple simultaneous audio layers with frame-based volume envelopes. |
| F-A2 | Narration is an `<Audio>` clip, typically delayed with `startFromFrame` on a spanning mix **component** clip. |
| F-A3 | Jingle plays from the opening visual component and fades out as narration starts. |
| F-A4 | Soft bed can loop for a full-length component clip/track and duck under VO. |
| F-A5 | Clip-native audio for video footage can be muted by flag (default mute under narration). |
| F-A6 | Encode muxes all layers into the final file. |

### 4.6 Preview and tooling

| ID | Requirement |
|----|-------------|
| F-P1 | Dev preview: scrub frames, play, jump to clip boundaries. |
| F-P2 | Double-click a **scene** to step into its nested tracks (nest colour on the parent timeline); double-click a **component** to isolate it on a local clock. Details shows the in-focus clip (or the video when nothing is in focus) and edits props as a live override; drag clips to reposition or trim; manage tracks (add on the timeline; title, description, and render order in details); undo/redo timeline and prop edits; committed edits auto-save to `video.json` (on by default; toggle in details). |
| F-P3 | Still capture: export PNG of a given composition frame (for QA stills). |
| F-P4 | Clear errors when a component uses non-deterministic patterns (lint / docs; automated detection where practical). |

### 4.7 CLI

| ID | Requirement |
|----|-------------|
| F-CLI1 | `storyboard render <video.json>` produces MP4 (or path override). |
| F-CLI2 | `storyboard still <video.json> --frame=N --out=…` captures a still. |
| F-CLI3 | `storyboard preview` / studio entry for interactive authoring. |
| F-CLI4 | `storyboard validate <video.json>` checks schema, asset existence, and duration math. |
| F-CLI5 | Multi-format: render all formats or `--format=16x9`. |
| F-CLI6 | Exit non-zero on missing assets, schema errors, or render failure. |
| F-CLI7 | Concurrency / quality flags for render performance. |

### 4.8 Rendering guarantees

| ID | Requirement |
|----|-------------|
| F-R1 | Frame N always yields the same pixels for the same inputs (bit-identical or visually identical within codec tolerance). |
| F-R2 | Parallel frame rendering must not change output vs sequential. |
| F-R3 | Capture waits for registered async readiness (fonts, images, delay handles). |
| F-R4 | Output supports at least H.264 MP4 at 1080p; 4K is optional but not blocked by design. |

### 4.9 Explainer skill compatibility

| ID | Requirement |
|----|-------------|
| F-E1 | Consume a scenes manifest conceptually equivalent to the skill's `scenes.json` (field mapping documented). |
| F-E2 | Honour narration-derived `durationInFrames` when mapping from the explainer skill. |
| F-E3 | Opening bumper is a visual component clip (or scene nest); mix uses in-scene `<Audio>` (not `seriesAudio`). |
| F-E4 | One continuous narration file spanning content clips (not one file per beat). |
| F-E5 | Multi-format registration from the same composition component / timeline. |

## 5. Quality attributes

| Attribute | Expectation |
|-----------|-------------|
| Correctness | Deterministic frames; audio sync within one frame of intended start. |
| Performance | Concurrent frame capture; usable local render for ~1–5 minute 1080p videos. |
| Authoring UX | Hot reload in preview; fast stills for gate-style QA. |
| Extensibility | New transitions, nest patterns, and audio layers without schema breakage (version bumps). |
| Portability | macOS and Linux CI; Chrome/Chromium + FFmpeg as system deps. |

## 6. Success criteria (MVP)

1. A hand-authored React component clip list + JSON renders to MP4 via CLI.
2. Scrubbing frame 0 and frame mid-fade in stills shows expected opacity (frame-driven motion proven).
3. Narration + 4s jingle lead-in + ducked bed mix matches the skill's Gate 7 model.
4. Two formats (16:9 and 9:16) from one JSON produce two correctly sized files with identical duration.
5. Isolating a component or stepping into a scene nest can re-run it with different props without hand-editing the JSON (studio auto-save).

## 7. Out of scope for MVP (track for later)

- Full Remotion Studio parity (complex timeline UI)
- Lambda / cloud distributed render
- Built-in ElevenLabs synthesis (stays in the skill / callers)
- Captions pipeline (schema hooks OK; rendering can follow)
- Rich transition library beyond fade
- Client-side-only web renderer
