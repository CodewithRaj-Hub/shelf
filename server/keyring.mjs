// Provider keys typed into the settings screen. They live in .data/keys.json,
// outside the vault, with owner-only permissions, and stay on this machine.
// A key in the environment always remains readable; the file only overrides it.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { providerById } from "./providers.mjs";

const FILE = join(process.cwd(), ".data", "keys.json");
let cache = null;

function readAll() {
  if (cache) return cache;
  cache = {};
  try {
    if (existsSync(FILE)) {
      const parsed = JSON.parse(readFileSync(FILE, "utf8"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) cache = parsed;
    }
  } catch {
    cache = {};
  }
  return cache;
}

function persist() {
  const plain = JSON.stringify(readAll(), null, 2);
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    const temporary = `${FILE}.${process.pid}.tmp`;
    writeFileSync(temporary, plain, { mode: 0o600 });
    renameSync(temporary, FILE);
  } catch (cause) {
    const error = new Error(
      "This server cannot write to disk, so the key was not saved. Set it as an environment variable instead (for example OPENAI_API_KEY) and redeploy."
    );
    error.status = 409;
    error.code = "read_only_fs";
    error.cause = cause;
    throw error;
  }
}

const mask = (key) => (key ? `••••${String(key).slice(-4)}` : "");

export function keyFor(providerId) {
  const provider = providerById(providerId);
  if (!provider) return { key: "", source: "" };
  const stored = readAll()[providerId];
  if (typeof stored === "string" && stored.trim()) return { key: stored.trim(), source: "file" };
  const fromEnv = String(process.env[provider.keyEnv] ?? "").trim();
  if (fromEnv) return { key: fromEnv, source: "env" };
  return { key: "", source: "" };
}

export function keyStatus(providerId) {
  const { key, source } = keyFor(providerId);
  return { configured: Boolean(key), source, hint: mask(key) };
}

export function saveKey(providerId, key) {
  const provider = providerById(providerId);
  if (!provider) {
    const error = new Error("Unknown provider.");
    error.status = 400;
    throw error;
  }
  const clean = String(key ?? "").trim();
  if (clean.length < 8) {
    const error = new Error("That key looks too short. Paste the whole key.");
    error.status = 400;
    throw error;
  }
  readAll()[providerId] = clean;
  persist();
  return keyStatus(providerId);
}

export function removeKey(providerId) {
  const all = readAll();
  if (providerId in all) {
    delete all[providerId];
    persist();
  }
  return keyStatus(providerId);
}
