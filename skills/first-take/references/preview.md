# Preview studio

`first-take preview` starts a local server that stays running while you edit. It
is for the person. Check your own work with `still`.

## Check before starting

A second preview does not replace the first; it takes the next port and leaves
the person with two tabs.

```bash
for port in 3333 3334 3335 3336; do
  curl -fs "http://localhost:$port/__storyboard/projects" > /dev/null && echo "preview on $port"
done
```

The row with `"current": true` in that response is the video on screen.

## Start

From the workspace root, in the background (use your tool's background mode or
preview pane, not a blocking command):

```bash
npx first-take validate my-video/video.json
npx first-take preview my-video/video.json --no-open
```

Read the printed line `First Take preview: http://127.0.0.1:3333/` and give the
person that URL: the port moves if 3333 is busy. Leave off `--no-open` if they
have no tab open and want one.

## While it runs

Do not restart it to show a change. Edits to `video.json`, components and assets
reach the open tab within about a second.

Show a different video on the same server, with an absolute path:

```bash
curl -s -X POST http://localhost:3333/__storyboard/open \
  -H 'content-type: application/json' \
  -d '{"manifestPath":"/absolute/path/to/other-video/video.json"}'
```

It can open videos next to the current one, directly under the folder the
preview started from, or under that folder's `examples/`. Tell the person,
because their screen changes.

## What the person is looking at

| File | Holds |
|------|-------|
| `.first-take/context.json` (folder the preview started from) | Selected clips and playhead. "This" means the selection; "here" means the playhead. Ignore it if `editorOpen` is `false` or `updatedAt` is old. Never edit or commit it. |
| `<video>.notes.json` (beside `video.json`) | Review notes: `text`, optional `clipId` and `frame`, `status`. Work through the `open` ones, then set them to `"done"`. |

## Stop

Stop only a preview you started, by ending the background task you started it
with.
