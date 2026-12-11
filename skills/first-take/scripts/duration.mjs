#!/usr/bin/env node
// Print an audio or video file's length in seconds and frames.
//   duration.mjs <file> [--fps 30]
// Uses ffprobe from STORYBOARD_FFPROBE or PATH, or macOS afinfo.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { fail } from "./lib.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { fps: { type: "string", default: "30" } },
});
const file = positionals[0];
if (!file) fail("Usage: duration.mjs <file> [--fps 30]");

const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", stdio: "pipe" });

const probes = [
  () =>
    Number(
      run(process.env.STORYBOARD_FFPROBE ?? "ffprobe", [
        "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file,
      ]),
    ),
  () => Number(run("afinfo", [file]).match(/estimated duration: ([\d.]+)/)?.[1]),
];

for (const probe of probes) {
  try {
    const seconds = probe();
    if (seconds > 0) {
      console.log(JSON.stringify({ seconds, frames: Math.round(seconds * Number(values.fps)) }));
      process.exit(0);
    }
  } catch {
    // Try the next tool.
  }
}
fail(`Could not read the length of ${file}. Install ffmpeg or set STORYBOARD_FFPROBE.`);
