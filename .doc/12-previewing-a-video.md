# Previewing a video

`first-take preview` opens a local studio in the browser. It plays the same React scenes and `video.json` timeline as render, so the stage matches the MP4. It is how a person reviews your work, tweaks props, drags clips around, and leaves notes for you.

This page is written for an agent that has to start the preview, keep it running while it edits, and move it to another video without breaking the person's session. People can use it too.

![First Take preview studio with the track-overlay example: stage, details view and a multi-lane timeline](../img/preview-studio.png)

## The short version

| You want to | Do this |
|-------------|---------|
| Show a video to the person | Check whether a preview is already running. If not, start one. |
| Change the video's content | Edit `video.json` or the scene files. **Do not restart.** The studio picks the change up by itself. |
| Show a different video | Ask the running preview to open it (`POST /__storyboard/open`). **Do not start a second preview.** |
| Know what the person has selected | Read `.first-take/context.json`. |
| See a frame yourself | Use `first-take still`. The preview is for the person, not for you. |

## How it works

`preview` starts a local server (Vite) and keeps running until it is stopped. It never exits on its own, so run it in the background.

- The open video is held in memory by that server. Each server shows **one video at a time**, and every browser tab on it shows the same video.
- The server watches the files on disk. A saved change to `video.json`, a scene component or an asset reaches the open tab within about a second, with no page reload.
- The studio writes its own changes (prop edits, dragged clips, undo and redo) back to `video.json` as the person works. Auto-save is on by default.

## Start a preview

Check the video first. `preview` refuses to start on a manifest that does not validate, and prints the errors.

```bash
npx first-take validate my-video/video.json
```

Then start it **from the workspace root**, the folder that holds your videos or `examples/`. The folder you start from decides which other videos you can switch to later (see [Switch to another video](#switch-to-another-video)).

```bash
npx first-take preview my-video/video.json
```

The command prints one line you need to read:

```
First Take preview: http://127.0.0.1:3333/
```

That URL is the truth. The default port is `3333`, but if it is taken the preview quietly moves to the next free one (`3334`, `3335`, …) and prints `Port 3333 is in use, trying another one...` first. Always use the URL it printed, and tell the person what it is.

| Option | Use |
|--------|-----|
| `--port <n>` | Ask for a different starting port. |
| `--no-open` | Do not open a browser tab. Use this when you are starting it for yourself or inside another tool, and give the person the URL. Leave it off when you start it for a person who has no tab open yet. |

Run it in the background so your shell is not blocked. The exact syntax depends on your tool (a background mode, `&`, or a separate terminal tab). Wait for the `First Take preview:` line before you use the URL.

## Is a preview already running?

Check **before** you start one. A second `preview` does not replace the first: it starts a separate server on the next port, and the person ends up with two tabs showing different copies.

Ask the likely ports. A First Take preview answers with JSON; anything else fails, because of `-f`:

```bash
for port in 3333 3334 3335 3336; do
  curl -fs "http://localhost:$port/__storyboard/projects" > /dev/null \
    && echo "First Take preview on port $port"
done
```

To see which video one is showing, read the row where `"current": true`:

```bash
curl -s http://localhost:3333/__storyboard/projects
```

```json
{
  "projects": [
    { "manifestPath": "/work/about/video.json", "title": "About", "slug": "about", "current": true },
    { "manifestPath": "/work/demo/video.json",  "title": "Demo",  "slug": "demo",  "current": false }
  ]
}
```

You can also tell from the files the studio writes. `.first-take/context.json` (in the folder the preview was started from) has `"editorOpen": true` and a fresh `updatedAt` while a person has the studio open. If `editorOpen` is `false` or `updatedAt` is old, nobody is looking at it.

If nothing answers, start one. If one answers and it is already on the right video, you are done: just edit the files.

## Switch to another video

Ask the running preview to open it. Pass the **absolute** path to the other `video.json`:

```bash
curl -s -X POST http://localhost:3333/__storyboard/open \
  -H 'content-type: application/json' \
  -d '{"manifestPath":"/work/demo/video.json"}'
```

The open browser tab follows within a couple of seconds. There is no need to reload it or restart the server.

| Response | Meaning |
|----------|---------|
| `{"ok":true}` | Switched (or it was already open). |
| `{"ok":false,"errors":["That video is not in the current workspace"]}` | The preview only opens videos it can see: the open video, folders next to it, folders directly under the directory it was started from, and the folders under that directory's `examples/`. Start the preview from the workspace root, or start a separate one for a video elsewhere. |
| `{"ok":false,"errors":[…]}` with schema errors | The other `video.json` does not validate. The preview stays on the video it had. Run `first-take validate` on it. |

You can list what is available with `GET /__storyboard/projects` (shown above). A video you have just scaffolded with `first-take create` appears there once its `video.json` is valid and in one of those places.

Switching changes what is on the person's screen. Say so in your message, and do not switch while they are mid-edit unless they have asked you to.

The person can also switch themselves from the video menu at the top left of the studio.

To group related videos in that menu, give them the same `group` in `video.json`, for example `"group": "Tutorials"`. Videos without one are listed first, then each group under its name, all A to Z. Capitals and extra spaces do not make a separate group. The menu filter also matches group names. Reload the tab to see a change.

The same menu has **New video…**. It asks for a title, creates the starter project that `first-take create` makes (landscape and mobile, no audio) and switches to it. The folder is named from the title and goes next to the open video, or inside the workspace root if the open `video.json` sits there. An existing folder is never written into.

## Keep working while it is open

You do not need to restart the preview to make a change visible. Edit the files and let it reload:

- **`video.json`** and **scene components**: picked up automatically. Write `video.json` in one go (write a temporary file and rename it) so the studio never reads half a file.
- **While your change lands** the studio pauses the person's editing for a moment, outlines the clips you changed, and offers them a one-click **Revert**. If they have unsaved edits that clash with yours, they are asked which to keep.
- **A component that cannot draw** shows a message with a copy button instead of a blank stage. Fix the file and the stage recovers on its own.

You only need to restart when the server has stopped answering, or after you upgrade `first-take` itself. Stop it with Ctrl+C in its terminal, or by process:

```bash
lsof -tiTCP:3333 -sTCP:LISTEN | xargs kill
```

Then start it again from the workspace root.

## Know what the person is looking at

While a person has the studio open it tells you where they are, in two files. When they say "fix this title" or "make this one longer", the clip they mean is in `selected`, and "here" is the playhead.

| File | Holds |
|------|-------|
| `.first-take/context.json` | The selected clips (id, title, component file, track, start and end, props), the playhead, and what plays at the playhead. Written within about half a second of any change. Never edit or commit it; the folder ignores itself. |
| `<video>.notes.json` beside `video.json` | Review notes the person left, each with `text`, an optional `clipId` and `frame`, and a `status` of `open` or `done`. Work through the open ones, then set them to `"done"`. |

The header has two icon buttons for the person: **Notes** opens the review notes, and **Copy for agent** copies a summary of the selection and playhead they can paste into your chat.

## Seeing the result yourself

The studio is built for people. To check your own work, use the closed loop instead and keep the preview for review:

```bash
npx first-take validate my-video/video.json
npx first-take still my-video/video.json --frame=0 --out=out/still.png
```

Capture stills at the start, middle and end before you tell the person to look.

## Troubleshooting

| What you see | Cause and fix |
|--------------|---------------|
| `ERROR schemaVersion: …` or `File not found` when starting | The manifest does not validate or the path is wrong. Run `first-take validate` and fix it. Nothing was started. |
| `Port 3333 is in use, trying another one...` | Another preview (or something else) holds the port. Check for a running preview first. If it is yours, use it. If not, use the URL printed on the next line. |
| `curl` to `/__storyboard/projects` fails | No First Take preview is on that port. Try the next ports, or start one. |
| `That video is not in the current workspace` | Start the preview from the workspace root, or start a new preview for that video. |
| The stage shows an error notice | A component threw while drawing. Copy the message, fix the component, and the stage recovers. |
| The tab shows the old video after a switch | Wait a couple of seconds. If it does not follow, reload the tab once. |
| Your edit did not appear | Check that the file is saved inside the open video's project, and that the server is the one the person has open (see [Is a preview already running?](#is-a-preview-already-running)). |

See also: [Authoring guide](./07-authoring-guide.md), [`AGENT-README.md`](../AGENT-README.md), and the [video.json schema](./06-video-json-schema.md).
