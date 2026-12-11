// Shared helpers for the media scripts. No dependencies; Node 22+.
import fs from "node:fs";
import path from "node:path";

/** Load `.env` from the current folder without overriding existing variables. */
export function loadEnv() {
  if (fs.existsSync(".env")) process.loadEnvFile(".env");
}

export function fail(message) {
  console.error(message);
  process.exit(1);
}

export function requireKey(name) {
  const value = process.env[name];
  if (!value) fail(`${name} is not set. Add it to .env in this folder.`);
  return value;
}

/** POST JSON and return the response, failing with the provider's message. */
export async function post({ url, headers, body }) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!res.ok) fail(`${res.status} ${res.statusText}: ${await res.text()}`);
  return res;
}

export function save(file, data) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, data);
  console.log(`Wrote ${file}`);
}
