#!/usr/bin/env node
// Generate one image with the OpenAI Image API.
//   --prompt "…" --out image.png [--size 1536x1024] [--quality medium] [--model id]
import path from "node:path";
import { parseArgs } from "node:util";
import { fail, loadEnv, post, requireKey, save } from "./lib.mjs";

const { values } = parseArgs({
  options: {
    prompt: { type: "string" },
    out: { type: "string" },
    size: { type: "string", default: "1536x1024" },
    quality: { type: "string", default: "medium" },
    model: { type: "string" },
  },
});
if (!values.prompt || !values.out) fail("Usage: openai-image.mjs --prompt <text> --out <file.png>");

const format = { ".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".webp": "webp" }[
  path.extname(values.out).toLowerCase()
];
if (!format) fail("--out must end in .png, .jpg or .webp");

loadEnv();
const res = await post({
  url: "https://api.openai.com/v1/images/generations",
  headers: { authorization: `Bearer ${requireKey("OPENAI_API_KEY")}` },
  body: {
    model: values.model ?? process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-2.5-flare",
    prompt: values.prompt,
    size: values.size,
    quality: values.quality,
    output_format: format,
  },
});
const { data } = await res.json();
save(values.out, Buffer.from(data[0].b64_json, "base64"));
