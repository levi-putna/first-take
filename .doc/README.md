# First Take documentation

First Take is a **video generation engine** for explainer videos. Videos are authored as pure React components, placed as clips on tracks, and assembled from a JSON video definition. A CLI renders those artefacts into a finished MP4.

A **track** holds **clips**. A clip is a **component** or a **scene**. A **scene** is a nested timeline (tracks of clips) you can step into. Double-click a scene to edit its tracks; double-click a component to isolate it.

It is **inspired by** [Remotion](https://github.com/remotion-dev/remotion) (frame-driven React video), but is a **separate codebase**. No Remotion packages are imported. Patterns, timing ideas, and rendering approaches are studied from Remotion and reimplemented for this project.

## Document index

| Doc | Purpose |
|-----|---------|
| [01-core-concepts.md](./01-core-concepts.md) | Frame model, determinism, Video → Track → Clip → Component \| Scene |
| [02-requirements.md](./02-requirements.md) | Product and functional requirements for First Take |
| [03-technical-requirements.md](./03-technical-requirements.md) | Architecture, stack, dependencies, CLI, project layout |
| [04-timing-and-audio.md](./04-timing-and-audio.md) | How video lines up with narration and in-scene audio |
| [05-remotion-research.md](./05-remotion-research.md) | Research notes from Remotion docs and architecture |
| [06-video-json-schema.md](./06-video-json-schema.md) | Normative `video.json` specification (`schemaVersion` 4) |
| [07-authoring-guide.md](./07-authoring-guide.md) | How to write frame-driven components and use the CLI |
| [08-testing-strategy.md](./08-testing-strategy.md) | Test pyramid, fixtures, golden stills, accuracy contract |
| [09-video-clips.md](./09-video-clips.md) | Real footage via `<Video />` (trim, PIP, overlays) |
| [10-component-requirements.md](./10-component-requirements.md) | Normative requirements for component modules |
| [11-single-package-publish.md](./11-single-package-publish.md) | One public npm package (`first-take`); git still has seven folders |
| [12-previewing-a-video.md](./12-previewing-a-video.md) | Start the preview, tell if one is already running, switch videos, keep working while it is open |

Playable example catalogue: [`examples/README.md`](../examples/README.md). Studio UI: [README.md § Preview](../README.md#preview).

> Note: `.skills/video-generate-explainer` still mentions Remotion APIs in places. First Take is the engine those artefacts should target; field mapping is in [04-timing-and-audio.md](./04-timing-and-audio.md).

## Design intent (short)

1. **Pure React components** are the leaf visual unit — isolatable and testable with different props; changing props re-runs the animation from frame 0.
2. **Clips** on **tracks** wire those components (or nested **scenes**) with duration, gap, and props. A scene is JSON: a nested timeline you step into.
3. A **JSON video file** (`schemaVersion` 4) defines tracks, clips, formats, and which modules to load. Beds and mix live as component clips with `<Audio>`.
4. A **CLI** builds the video from components, assets, and that JSON definition.
5. Timing must align with the [video-generate-explainer](../.skills/video-generate-explainer/SKILL.md) skill: audio-first narration, frame durations derived from speech alignment, optional series jingle lead-in and soft bed.

## Non-goals (for this engine)

- Live-action / documentary editing as the primary path
- Importing or wrapping Remotion as a dependency
- Wall-clock CSS / Tailwind animation as the motion system
