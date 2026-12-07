// Provider keys typed into the settings screen. On a normal machine they live in
// .data/keys.json, outside the vault, with owner-only permissions, and stay on
// this machine. A serverless deploy has no writable disk, so there the key is
// sealed into the session cookie instead — still server-side, still never written
// into the notes. An environment variable always works too; a pasted key wins.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { providerById } from "./providers.mjs";
import { statelessSessions } from "./session.mjs";

const FILE = join(process.cwd(), ".data", "keys.json");
// A browser cookie has to stay under 4 KB, and the session rides in it too.
const SESSION_BUDGET = 2600;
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
      "Shelf could not write .data/keys.json. Check that the folder is writable, or set the key as an environment variable such as OPENAI_API_KEY instead."
    );
    error.status = 500;
    error.code = "key_file_unwritable";
    error.cause = cause;
    throw error;
  }
}

const mask = (key) => (key ? `••••${String(key).slice(-4)}` : "");

const fromSession = (session, providerId) => {
  const value = session?.keys?.[providerId];
  return typeof value === "string" && value.trim() ? value.trim() : "";
};

export function keyFor(providerId, session = null) {
  const provider = providerById(providerId);
  if (!provider) return { key: "", source: "" };
  const sessionKey = fromSession(session, providerId);
  if (sessionKey) return { key: sessionKey, source: "session" };
  const stored = readAll()[providerId];
  if (typeof stored === "string" && stored.trim()) return { key: stored.trim(), source: "file" };
  const fromEnv = String(process.env[provider.keyEnv] ?? "").trim();
  if (fromEnv) return { key: fromEnv, source: "env" };
  return { key: "", source: "" };
}

export function keyStatus(providerId, session = null) {
  const { key, source } = keyFor(providerId, session);
  return { configured: Boolean(key), source, hint: mask(key) };
}

export function saveKey(providerId, key, session = null) {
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
  if (statelessSessions && session) {
    const keys = { ...(session.keys ?? {}), [providerId]: clean };
    if (JSON.stringify({ ...session, keys }).length > SESSION_BUDGET) {
      const error = new Error(
        "This browser's session is full. Remove a key you no longer use, then save this one."
      );
      error.status = 400;
      error.code = "session_full";
      throw error;
    }
    session.keys = keys;
    return keyStatus(providerId, session);
  }
  readAll()[providerId] = clean;
  persist();
  return keyStatus(providerId, session);
}

export function removeKey(providerId, session = null) {
  if (session?.keys && providerId in session.keys) {
    delete session.keys[providerId];
    if (!Object.keys(session.keys).length) delete session.keys;
    return keyStatus(providerId, session);
  }
  const all = readAll();
  if (providerId in all) {
    delete all[providerId];
    persist();
  }
  return keyStatus(providerId, session);
}
