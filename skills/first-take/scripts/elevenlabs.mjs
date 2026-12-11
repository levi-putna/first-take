#!/usr/bin/env node
// ElevenLabs narration (with word timings), music and sound effects.
//   voices
//   speech --text "…" | --text-file f.txt  --out a.mp3 [--voice id] [--model id]
//   music  --prompt "…" --seconds 40 --out a.mp3 [--model id]
//   sfx    --prompt "…" [--seconds 1] --out a.mp3
import fs from "node:fs";
import { parseArgs } from "node:util";
import { fail, loadEnv, post, requireKey, save } from "./lib.mjs";

const API = "https://api.elevenlabs.io";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    text: { type: "string" },
    "text-file": { type: "string" },
    prompt: { type: "string" },
    seconds: { type: "string" },
    voice: { type: "string" },
    model: { type: "string" },
    out: { type: "string" },
  },
});
const command = positionals[0];
if (!["voices", "speech", "music", "sfx"].includes(command)) {
  fail("Usage: elevenlabs.mjs <voices|speech|music|sfx> [options]");
}

loadEnv();
const headers = { "xi-api-key": requireKey("ELEVENLABS_API_KEY") };

const need = (name) => values[name] ?? fail(`--${name} is required`);

/** Group per-character alignment into words, ignoring <break/> style tags. */
function toWords(alignment) {
  const words = [];
  let word = null;
  let inTag = false;
  alignment.characters.forEach((char, i) => {
    if (char === "<") inTag = true;
    if (inTag || /\s/.test(char)) {
      if (char === ">") inTag = false;
      word = null;
      return;
    }
    if (!word) {
      word = { text: "", start: alignment.character_start_times_seconds[i] };
      words.push(word);
    }
    word.text += char;
    word.end = alignment.character_end_times_seconds[i];
  });
  return words;
}

if (command === "voices") {
  const res = await fetch(`${API}/v2/voices?page_size=50`, { headers });
  if (!res.ok) fail(`${res.status} ${res.statusText}: ${await res.text()}`);
  const { voices } = await res.json();
  for (const v of voices) console.log(`${v.voice_id}  ${v.name}`);
} else if (command === "speech") {
  const out = need("out");
  const text = values["text-file"]
    ? fs.readFileSync(values["text-file"], "utf8").trim()
    : need("text");
  const voice =
    values.voice ?? process.env.ELEVENLABS_VOICE_ID ??
    fail("Pass --voice or set ELEVENLABS_VOICE_ID (list them with `voices`).");
  const res = await post({
    url: `${API}/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps`,
    headers,
    body: {
      text,
      model_id: values.model ?? process.env.ELEVENLABS_MODEL_ID ?? "eleven_multilingual_v2",
    },
  });
  const { audio_base64, alignment } = await res.json();
  save(out, Buffer.from(audio_base64, "base64"));
  save(out.replace(/\.\w+$/, "") + ".words.json", JSON.stringify(toWords(alignment), null, 2));
} else if (command === "music") {
  const out = need("out");
  const model = values.model ?? process.env.ELEVENLABS_MUSIC_MODEL_ID;
  const res = await post({
    url: `${API}/v1/music`,
    headers,
    body: {
      prompt: need("prompt"),
      music_length_ms: Math.round(Number(need("seconds")) * 1000),
      force_instrumental: true,
      ...(model && { model_id: model }),
    },
  });
  save(out, Buffer.from(await res.arrayBuffer()));
} else {
  const out = need("out");
  const res = await post({
    url: `${API}/v1/sound-generation`,
    headers,
    body: {
      text: need("prompt"),
      ...(values.seconds && { duration_seconds: Number(values.seconds) }),
    },
  });
  save(out, Buffer.from(await res.arrayBuffer()));
}
