#!/usr/bin/env node
/**
 * One-shot ElevenLabs line for the splash: "Welcome to First Take."
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const project = path.join(root, "examples/about-first-take");
const fps = 30;
const text = "Welcome to First Take.";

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

const env = { ...loadEnv({ filePath: path.join(root, ".env") }), ...process.env };
const apiKey = env.ELEVENLABS_API_KEY;
const voiceId = env.ELEVENLABS_VOICE_ID ?? "MiueK1FXuZTCItgbQwPu";
const modelId = env.ELEVENLABS_MODEL_ID ?? "eleven_multilingual_v2";

if (!apiKey) {
  console.error("ELEVENLABS_API_KEY is missing");
  process.exit(1);
}

const audioDir = path.join(project, "assets/audio");
const metaDir = path.join(project, "audio");
fs.mkdirSync(audioDir, { recursive: true });
fs.mkdirSync(metaDir, { recursive: true });

const mp3Path = path.join(audioDir, "welcome.mp3");
const alignmentPath = path.join(metaDir, "welcome-alignment.json");
const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`;

console.log(`Synthesising welcome line with ${modelId}…`);

const response = await fetch(url, {
  method: "POST",
  headers: {
    "xi-api-key": apiKey,
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  body: JSON.stringify({
    text,
    model_id: modelId,
    voice_settings: {
      stability: 0.28,
      similarity_boost: 0.78,
      style: 0.72,
      use_speaker_boost: true,
    },
  }),
});

if (!response.ok) {
  const body = await response.text();
  console.error(`ElevenLabs ${response.status}: ${body.slice(0, 800)}`);
  process.exit(1);
}

const payload = await response.json();
if (!payload.audio_base64 || !payload.alignment) {
  console.error("Response missing audio_base64 or alignment");
  process.exit(1);
}

fs.writeFileSync(mp3Path, Buffer.from(payload.audio_base64, "base64"));
fs.writeFileSync(
  alignmentPath,
  `${JSON.stringify(payload.alignment, null, 2)}\n`,
);

const ends = payload.alignment.character_end_times_seconds;
const voSeconds = ends[ends.length - 1] ?? 0;
const durationInFrames = Math.round(voSeconds * fps) + 6;

console.log(`Wrote ${mp3Path}`);
console.log(
  `Welcome VO ${voSeconds.toFixed(2)}s | ${durationInFrames} frames at ${fps}fps`,
);
