# Narration, music, sound and images

## Choose a source

Stop at the first one that works.

1. **Your own tools.** A built-in image, speech, music or video tool.
2. **A connected MCP server or plugin.** Search your tool list, including
   deferred or unloaded tools, for image, speech, voice, music, audio and video.
   A server that needs signing in counts: tell the person to authorise it.
3. **A provider key the project already has.** Check for the variable name in
   the environment or `.env` without printing its value, for example
   `grep -c '^ELEVENLABS_API_KEY=' .env`. Then use the bundled script.
4. **Ask.** Say what you need and offer the options below, including the free
   ones. Do not sign up for anything on the person's behalf.

| Need | Provider options | Free fallback |
|------|------------------|---------------|
| Narration | ElevenLabs | The person's own recording; macOS `say` as a scratch track; on-screen captions only |
| Music, sound effects | ElevenLabs | A file the person supplies, or none |
| Images | OpenAI, Vercel AI Gateway, Google | Draw it in React/SVG/CSS (often the better choice for diagrams and UI); person's files |
| Video clips | Vercel AI Gateway, or a video MCP | Animate in React; person's footage |

Generate only what cannot be drawn in code. Never generate text, UI or logos as
images: render those in components.

**Before the first paid call**, say what you will generate, with which provider,
and roughly how much (characters, seconds, image count). Generate once, save
under `assets/`, and reuse the file. Check the licence terms for the person's
plan if the video is commercial.

## Keys

Put keys in a git-ignored `.env` at the workspace root. Ask the person to add
them; do not ask them to paste a key into chat. The scripts read `.env` from the
folder you run them in. Never put a key in `video.json`, props or a component.

```
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
OPENAI_API_KEY=
```

## ElevenLabs

Script: [`../scripts/elevenlabs.mjs`](../scripts/elevenlabs.mjs). Run it from the
workspace root; `<skill>` is this skill's folder.

```bash
node <skill>/scripts/elevenlabs.mjs voices
node <skill>/scripts/elevenlabs.mjs speech --text-file my-video/narration.txt --out my-video/assets/audio/narration.mp3
node <skill>/scripts/elevenlabs.mjs music --prompt "calm modern underscore" --seconds 40 --out my-video/assets/audio/bed-loop.mp3
node <skill>/scripts/elevenlabs.mjs sfx --prompt "soft interface click" --seconds 1 --out my-video/assets/audio/click.mp3
```

`speech` also writes `narration.words.json`: every word with `start` and `end`
in seconds. Optional flags: `--voice <id>`, `--model <id>`.

ElevenLabs also has a hosted MCP server at `https://api.elevenlabs.io/v1/mcp`
(sign-in, no API key). The older local `elevenlabs-mcp` package is deprecated.
Music needs a plan that includes it.

## OpenAI images

Script: [`../scripts/openai-image.mjs`](../scripts/openai-image.mjs).

```bash
node <skill>/scripts/openai-image.mjs --prompt "soft dark gradient, calm centre, no text" \
  --size 1536x1024 --out my-video/assets/images/background.png
```

Sizes: `1536x1024` landscape, `1024x1536` portrait, `1024x1024` square. Other
options: `--quality low|medium|high`, `--model <id>`. Model names change often;
if the default is rejected, check
<https://developers.openai.com/api/docs/guides/image-generation>.

Do not use OpenAI for narration: its `/v1/audio/speech` models shut down on
6 January 2027.

## Other providers

For Vercel AI Gateway or Google, read the provider's current documentation
before writing code, because model names and SDK calls change often. Save output
under `assets/` the same way.

## Fit audio to picture

Narration sets the length of the picture, not the other way round.

1. Write one script for the whole video and generate **one** narration file.
2. For each beat, take the first word's `start` and the last word's `end` from
   the words file:

   ```
   durationInFrames = round((end - start) * fps) + 4
   ```

   Account for pauses between beats: the next clip should begin when its first
   word does (`round(nextStart * fps)`).
3. Play narration from one component on its own audio track whose
   `durationInFrames` is the whole video. Delay it with `startFromFrame` if there
   is an intro.
4. Put music on that component too, looped and quiet (volume about `0.1` under
   speech). `volume` takes a number or `(localFrame) => number`.

No word timings (an MCP tool or `say` returned only audio)? Generate one file per
beat, measure each, and size the clips from that:

```bash
node <skill>/scripts/duration.mjs my-video/assets/audio/beat-01.mp3 --fps 30
```

macOS scratch narration:

```bash
say -o my-video/assets/audio/beat-01.m4a --data-format=aac "Your line here"
```

If the script changes, regenerate and recalculate every later clip.
