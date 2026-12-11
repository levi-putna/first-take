# Changelog

All notable changes to this project are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [first-take 0.5.3] - 2026-12-11

### Added

- A frame rate readout under the preview. While playing it shows the frames
  drawn per second against the rate the video needs. It turns red, with a short
  pulse, when the preview is dropping frames.

## [first-take 0.5.2] - 2026-12-11

### Added

- **New video…** in the preview studio's video menu. Give it a title and the
  studio creates the starter project that `first-take create` makes, in a new
  folder next to the open video, then switches to it. It never writes into an
  existing folder.
- An optional `group` in `video.json`. Videos that share one are listed under
  that heading in the preview studio's video menu, after the ungrouped videos.
- An installable agent skill in `skills/first-take/`: project layout, creating
  videos, running the preview, and adding narration, music, sound effects and
  images, with scripts for ElevenLabs and OpenAI images.
- Setup steps for AI assistants in the README, and an `AGENTS.md` that points
  to them.

### Fixed

- Text in new videos from `first-take create` is centred. The template padded a
  full-frame `AbsoluteFill` without `boxSizing: "border-box"`, which pushed the
  content down and to the right.

## [first-take 0.5.1] - 2026-12-11

### Added

- A filter field in the preview studio's video switcher. It has focus when the
  list opens, narrows the list as you type, and works with the arrow keys,
  Enter and Escape.
- A Browse button beside media path settings such as `src`. Pick a file already
  in the video, or import one from your computer by choosing or dropping it. It
  is copied into `assets/` without overwriting anything.

## [first-take 0.5.0] - 2026-12-09

### Added

- A guide to previewing a video, for agents and people: starting the preview,
  telling whether one is already running, switching a running preview to another
  video, and what to do (and not do) while it is open. See
  `.doc/12-previewing-a-video.md`; `AGENT-README.md` has the short version.

### Changed

- New screenshot of the preview studio in the README, showing the current layout.

## [first-take 0.4.0] - 2026-12-09

### Added

- Preview studio: zoom, safe-area guides and full screen for the preview; loop
  playback; timeline zoom buttons; a picture of any clip on hover.
- Clips show their kind (scene, component, video, image, sound) by icon and colour.
- Named aspect ratios (Landscape, Mobile, Portrait, Square and more) with the
  platforms that use them; new presets for 3:4, 2:3 and 1.91:1.
- Dragging a clip shows its time and change, a snap guide, and why a move or
  trim is limited. Snapping now works across tracks, on both ends and on trims.
- Thumbnails on picture clips, with a button to turn them off. Clips with picture
  and sound show the waveform over the picture, including sound inside scenes.
- Working with an agent: the preview writes the selected clips and playhead to
  `.first-take/context.json`; "Copy for agent" copies the same as text; errors
  on screen have a copy button; review notes are saved beside the video as
  `video.notes.json`.
- When `video.json` changes from outside, editing pauses until it settles, the
  changed clips are outlined, and "Revert these changes" restores the earlier
  version. Reloaded component code is outlined too.
- Sound tracks have a drag handle and the same height as other tracks. Tracks no
  longer jump between groups while you drag clips about.
- Keyboard shortcuts following common video editors, listed with `?`.
- Select several clips to move, duplicate or delete them together.
- Ripple editing and ripple delete.
- Loop a marked range or the selected clips; J, K and L playback.
- "Add clip" places a component from the project on a track.
- "Add aspect ratio" dialog with shapes drawn to scale, guidance for each, a
  custom size and the command to export it.

### Changed

- "Format" is now called "Aspect ratio" in the studio.
- Timeline shows the front layer on top and sound-only tracks at the bottom
  (`video.json` is unchanged), and opens tall enough to show your tracks.
- Inspector shows the scene you are inside, wraps long text and spells out
  setting names.

- Preview studio receives outside edits without reloading the page, keeping the
  playhead and selection.
- Preview server answers only to local host names and accepts writes only from
  the studio.

### Fixed

- Editing inside a nested scene no longer saves a `video.json` that fails to load
  when the scene's contents become shorter than the scene.
- Live reload no longer stops after an editor saves `video.json` by replacing it,
  and picks up components created after the manifest names them.
- A save never silently overwrites newer changes on disk; you choose which to keep.
- A broken or missing component, an invalid `video.json` and a stopped server are
  reported in the studio instead of blanking it.
- Installed packages could not load the studio (it imported an unpublished file).
- Prop fields after undo, scene props inside a scene, and `preview --no-open`.

## [first-take 0.3.0] - 2026-09-09

### Added

- Preview studio auto-saves timeline and prop edits to `video.json` after each
  committed change (on by default; toggle Auto in the details header). ⌘S /
  Ctrl+S still flushes immediately.
- Nested scenes (`type: "scene"`) with step-in editing, prop cascade, and nest
  colour on the timeline. Teaching cut: `examples/nested-scene`.
- Timeline clips snap to the playhead while dragging.

### Fixed

- Render export now samples audio and video at **every nested component clip start**, so SFX inside scene nests (with `gapBeforeFrames`) are included in the mux.
- `<Video>` without `endAt` now plays for the full enclosing sequence instead of silently capping at 5 seconds (frame extraction, on-screen playback, and muxed clip audio).
- Frame capture re-arms `delayRender` when offthread stills or HTML5 video seeks change, and flushes React before waiting, so screenshots include decoded media.

### Changed

- Breaking: `video.json` is `schemaVersion` 4. `tracks[].scenes` is now
  `tracks[].clips`. Replace `visualType` with `type` (`"component"` or
  `"scene"`). Schema v3 manifests (and `visualType` / `tracks[].scenes`) are
  rejected — bump and rename fields.

## [first-take 0.2.0] - 2026-08-28

### Changed

- Breaking: one public npm package. Install `first-take` and import scenes from `first-take`, `first-take/media`, `first-take/schema`, and `first-take/transitions`. The CLI, renderer, and preview studio ship in the same tarball.
- `@levi-putna/storyboard`, `@levi-putna/storyboard-schema`, `@levi-putna/storyboard-core`, `@levi-putna/storyboard-media`, `@levi-putna/storyboard-transitions`, `@levi-putna/storyboard-renderer`, and `@levi-putna/storyboard-preview` are deprecated; use `first-take`. Git still keeps those folders as private workspaces.

## [first-take 0.1.0] - 2026-08-28

### Added

- Public unscoped CLI package [`first-take`](https://www.npmjs.com/package/first-take) so consumers can run `npx first-take`, `npx first-take preview video.json`, and `npx first-take render video.json --format=16x9`. The npm listing ships the project README with links back to the [GitHub repository](https://github.com/levi-putna/first-take) for schema, authoring, and examples. Engine libraries remain `@levi-putna/storyboard-*` at 0.3.0.

### Changed

- Preview studio wordmark, document title, and console URL log use **First Take**. In-repo CLI docs and scaffold follow-ups use `pnpm first-take` (consumers still run `npx first-take`).

## [0.3.0] - 2026-08-27

### Added

- `three-robot` example: an 11-second frame-seeked Three.js walk (RobotExpressive), with a camera pull-out in the second half.
- Headless Chromium launches with `--use-gl=angle` so WebGL compositions can capture.
- Preview serves `.glb` / `.gltf` with the glTF MIME types.
- Preview studio: **Save to video.json** writes live prop inspector overrides
  back to the open manifest (⌘S / Ctrl+S).
- Preview studio: undo and redo for unsaved timeline and prop edits (timeline
  header buttons; ⌘Z / ⌘⇧Z / Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y).
- Preview studio: drag clips to reposition or trim, move between tracks, and
  manage track title, description, and render order; timeline edits save to
  `video.json`.
- Preview studio: delete a format from the toolbar (at least one format must remain).
- Track `description` field and empty `scenes` arrays (at least one track must
  still contain a scene).
- `many-tracks` example: thirty stacked lanes for timeline scroll and multi-lane UI testing.
- `circle-wipe` iris can hold fully closed for `pauseMs` before opening.
- `@levi-putna/storyboard` now publishes the project README on npm.

### Changed

- Breaking: `video.json` is `schemaVersion` 3. Scene `transitionIn` is gone —
  use overlapping tracks and in-scene motion for fades and wipes.
- Preview timeline ruler uses scale-aware decimal precision (up to three
  places, e.g. `0.025`) so zoomed-in ticks stay unique instead of collapsing
  to the same hundredths label. Zoom-in now reaches a 0.25s window so
  millisecond-scale times can appear when the tick spacing allows.

## [0.2.0] - 2026-08-26

### Added

- Stacked `tracks[]` in `video.json` (`schemaVersion` 2), `gapBeforeFrames`,
  multi-lane preview, in-scene `<Audio>` (including audible studio playback),
  and the `track-overlay` example.
- `timeline-alignment` example (5-minute playhead / clip-alignment fixture).
- Bundled ffmpeg and ffprobe with the renderer. Override with `--ffmpeg-path` /
  `--ffprobe-path`, or `STORYBOARD_FFMPEG` / `STORYBOARD_FFPROBE`.
- Preview studio: format switcher, project explorer, double-click clip
  isolation, timeline zoom / focus bar, and committed example previews.
- Agent-oriented README and [`AGENT-README.md`](./AGENT-README.md) playbook.

### Changed

- Breaking: root `scenes[]`, `leadIn`, and `seriesAudio` are gone. Put bumpers
  on a visual track and mix with `<Audio>` inside scenes. Isolation is
  double-click on the timeline, not a Playground tab / `playground.ts`.

## [0.1.0] - 2026-08-26

### Added

- Public npm packages under `@levi-putna/storyboard*` so the CLI can be run
  with `npx @levi-putna/storyboard`.
