# Timing and audio

How First Take lines up picture with sound. Audio is **in-scene**: components
mount `<Audio>` (and unmuted `<Video>`) whose file paths usually come from
props. There is no root `seriesAudio` mix.

A **track** holds **clips**. A clip is a **component** or a **scene**. Beds and
mix layers are ordinary **component** clips that mount `<Audio>`. Nested scenes
reset local time for everything inside the nest.

## 1. Clocks

| Clock | Zero point | Used for |
|-------|------------|----------|
| **Composition** | Frame 0 of the rendered video | Root track placement, capture, FFmpeg mux start |
| **Sequence / clip** | Frame 0 of the enclosing `Sequence` | `useCurrentFrame()`, `Audio startFromFrame` |
| **Nested scene** | Frame 0 of the scene clip on its parent track | Local clock for every clip inside that nest |

`<Audio startFromFrame>` is **relative to the enclosing Sequence** (usually `0`
inside a component clip). The mux graph records
`compositionStart + startFromFrame`. Default clip length is the remaining
Sequence duration, not the whole composition, so a looping bed in a 90-frame
component lasts 90 frames.

A full-length bed is a **component** clip whose `durationInFrames` equals the
video (see [`examples/audio-mix`](../examples/audio-mix/README.md) and
`create --with-audio`). Tracks do not auto-stretch.

When you **step into** a scene nest in preview, the timeline ruler and
`useCurrentFrame()` for nested leaves are local to that nest. Isolate on a
component leaf likewise remounts only that leaf from local frame 0.

## 2. Units

```
seconds → frames:  round(seconds * fps)
frames → seconds:  frame / fps
```

Use a consistent `fps` (default **30**). Author motion in seconds, then convert.

## 3. Track duration

See [06-video-json-schema.md](./06-video-json-schema.md) §5. Composition length
is `max(root track lengths)`. Overlapping blends use multiple tracks; same-lane
overlap is forbidden. Nested scene duration must not exceed the nest's intrinsic
length.

## 4. Typical explainer mix (as component clips)

Map the old series mix onto component clips:

```
Track visual
  clip lead   [0, leadFrames)     type component; <Audio jingle> fade out as VO starts
  clip hook   …
  clip fix    … on a higher track with in-scene fade

Track audio
  clip mix    [0, total)          type component; <Audio loop bed> + <Audio narration startFromFrame={leadFrames}>
```

Keep narration as **one file**. Delay it with `startFromFrame` on the mix
component; do not chop it into one file per visual beat. Visual `durationInFrames`
for speech still comes from alignment + a small lead-out when you have those
numbers:

```
LEAD_OUT_FRAMES ≈ 3–5
durationInFrames = round((audioEndSeconds - audioStartSeconds) * fps) + LEAD_OUT_FRAMES
```

Those seconds are authoring math only. They are not schema fields.

Worked files: [`examples/hello-explainer`](../examples/hello-explainer/README.md),
[`examples/audio-mix`](../examples/audio-mix/README.md),
[`examples/audio-volume-fade`](../examples/audio-volume-fade/README.md).
Nested local time: [`examples/nested-scene`](../examples/nested-scene/README.md).

## 5. Volume envelopes

Pass `volume` as a number or `(localFrame) => number`. At encode time the
renderer compiles `volumePerFrame` into an FFmpeg volume filter. There is no
separate global track gain. Scene props can cascade volume knobs into nested
SFX components (leaf props win).

Mute clip-native audio under VO unless you have reviewed the mix
(`<Video muted />`).

## 6. Preview vs render

| Surface | Behaviour |
|---------|-----------|
| **Preview** | Hidden HTML `<audio>` (and HTML5 `<video>` when unmuted) follows the transport. Honour `loop`. Resync if drift exceeds ~0.45s. Not sample-accurate. Mute toggle in the dock. Isolate unmounts other tracks, so their audio unmounts too. Step-in keeps the nest's own tracks. |
| **Capture / render** | `StoryboardProvider` defaults `playing: false`, `muted: true`. HTML audio is not mounted. FFmpeg muxes registered clips. |

Play in the studio is the autoplay gesture. Scrubbing seeks; paused preview
stays silent aside from seeking the element.

## 7. Multi-format timing

All formats share fps, duration, tracks, and audio. Only `width` / `height`
change. Never fork timings per aspect ratio.

## 8. Author checklist

- [ ] Audio paths live in props; `<Audio>` / `<Video>` live in the component module
- [ ] Bed length is an explicit `durationInFrames` on that component clip
- [ ] Overlapping blends use multiple tracks; same-lane overlap is forbidden
- [ ] Clip audio muted under VO by default
- [ ] Same timeline for every format
- [ ] Nested SFX use local time inside the scene nest
- [ ] `validate` sees the audio files (or you pass `--no-assets`)
