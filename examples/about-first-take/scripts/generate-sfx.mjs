#!/usr/bin/env node
/**
 * Generate short UI SFX for the What-it-is nest via ElevenLabs sound-generation.
 * Writes mp3 files under assets/audio/sfx/ and prints measured durations.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const project = path.join(root, "examples/about-first-take");
const outDir = path.join(project, "assets/audio/sfx");

const effects = [
  {
    file: "keyboard-type.mp3",
    duration_seconds: 4.0,
    prompt_influence: 0.75,
    text: "Soft quiet mechanical keyboard typing, gentle key clicks, no music, no voice, short UI sound design for a coding demo",
  },
  {
    file: "generate-stream.mp3",
    duration_seconds: 2.0,
    prompt_influence: 0.7,
    text: "Soft digital data stream whoosh, gentle synthesised code generation texture, quiet, modern UI, no music, no voice",
  },
  {
    file: "ui-click.mp3",
    duration_seconds: 0.5,
    prompt_influence: 0.85,
    text: "Single soft UI mouse click, crisp short tap, clean product interface, no music, no voice",
  },
  {
    file: "takeover-whoosh.mp3",
    duration_seconds: 1.2,
    prompt_influence: 0.7,
    text: "Heavy cinematic UI whoosh for a camera smash zoom into a screen, airy and powerful, no trailer brass, no music, no voice",
  },
  {
    file: "takeover-hit.mp3",
    duration_seconds: 0.55,
    prompt_influence: 0.8,
    text: "Soft impact hit when a UI card lands, short punchy settle, modern motion design, no music, no voice",
  },
  {
    file: "graphic-draw.mp3",
    duration_seconds: 0.8,
    prompt_influence: 0.75,
    text: "Bright graphic draw sparkle as brand shapes appear, short UI flourish, clean, no music, no voice",
  },
  {
    file: "overlay-glass.mp3",
    duration_seconds: 0.7,
    prompt_influence: 0.75,
    text: "Frosted glass panel sliding into place, soft glassy UI sound, modern iOS style, no music, no voice",
  },
  {
    file: "spring-whoosh.mp3",
    duration_seconds: 0.7,
    prompt_influence: 0.75,
    text: "Springy whoosh as UI elements spring into 3D motion, playful short, no music, no voice",
  },
  {
    file: "cut-snap.mp3",
    duration_seconds: 0.5,
    prompt_influence: 0.85,
    text: "Hard film cut snap, short camera whip, crisp edit transition, no music, no voice",
  },
  {
    file: "timing-tick.mp3",
    duration_seconds: 0.6,
    prompt_influence: 0.8,
    text: "Digital timecode tick snap, precise clock-like UI, short, no music, no voice",
  },
  {
    file: "pass-whoosh.mp3",
    duration_seconds: 1.2,
    prompt_influence: 0.7,
    text: "Dramatic camera fly-through whoosh for a final motion graphics climax, smooth and powerful, no trailer brass, no music, no voice",
  },
  {
    file: "export-complete.mp3",
    duration_seconds: 0.75,
    prompt_influence: 0.8,
    text: "Soft satisfying UI confirmation chime when a video export finishes, clean modern product sound, short, no music, no voice",
  },
];

/**
 * Load KEY=value pairs from the repo .env without printing secrets.
 */
function loadEnv({ filePath }) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  for (const line of fs.readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    const hash = value.indexOf(" #");
    if (hash !== -1) value = value.slice(0, hash).trim();
    value = value.replace(/^["']|["']$/g, "");
    env[key] = value;
  }
  return env;
}

/**
 * Probe audio duration in seconds via ffprobe.
 */
function probeDuration({ filePath }) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" },
  );
  return Number.parseFloat(out.trim());
}

async function main() {
  const dotenv = loadEnv({ filePath: path.join(root, ".env") });
  const apiKey = process.env.ELEVENLABS_API_KEY || dotenv.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not set");
  }

  fs.mkdirSync(outDir, { recursive: true });
  const results = [];

  for (const effect of effects) {
    const target = path.join(outDir, effect.file);
    if (process.env.SFX_ONLY && effect.file !== process.env.SFX_ONLY) {
      continue;
    }
    if (process.env.SFX_SKIP_EXISTING === "1" && fs.existsSync(target)) {
      const duration = probeDuration({ filePath: target });
      const frames = Math.ceil(duration * 30);
      results.push({ file: effect.file, duration, frames });
      console.log(`Skip ${effect.file} (${duration.toFixed(3)}s → ${frames}f)`);
      continue;
    }
    process.stdout.write(`Generating ${effect.file}… `);
    const response = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: effect.text,
        duration_seconds: effect.duration_seconds,
        prompt_influence: effect.prompt_influence,
        model_id: "eleven_text_to_sound_v2",
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`${effect.file} failed (${response.status}): ${body}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(target, buffer);
    const duration = probeDuration({ filePath: target });
    const frames = Math.ceil(duration * 30);
    results.push({ file: effect.file, duration, frames });
    console.log(`${duration.toFixed(3)}s → ${frames}f`);
  }

  const manifestPath = path.join(outDir, "what-it-is-sfx.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(results, null, 2)}\n`);
  console.log(`Wrote ${manifestPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
