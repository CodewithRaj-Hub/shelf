// Preferences that belong to the reader, not to one browser visit: the colour
// theme and the chosen provider/model. A session is a login on one browser, so
// keeping this in the session alone means every sign-in comes back default.
//
// Two stores, both keyed by the reader:
//   · local installs  → .data/preferences.json (gitignored, mode 0600)
//   · Google sign-in  → the encrypted Drive app-data blob, next to the keys
//
// Serverless deploys have no writable disk, so there the record also rides in
// the sealed session cookie; that covers a reload, and the Drive copy covers a
// new browser.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { providerById } from "./providers.mjs";

const STATELESS = Boolean(process.env.VERCEL) || process.env.SHELF_STATELESS === "1";
const directory = ".data";
const file = `${directory}/preferences.json`;

// Theme ids are slugs ("paper", "deep-tide"). Anything else is a client typo and
// is dropped rather than stored, so a bad value can never wedge the picker.
const THEME_ID = /^[a-z][a-z0-9-]{0,23}$/;

let cache = null;

function load() {
  if (cache) return cache;
  cache = {};
  try {
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, "utf8"));
      if (parsed && typeof parsed === "object") cache = parsed;
    }
  } catch {
    /* a corrupt preferences file just means defaults */
  }
  return cache;
}

function flush() {
  if (STATELESS) return;
  try {
    mkdirSync(directory, { recursive: true });
    writeFileSync(file, JSON.stringify(load()), { mode: 0o600 });
  } catch {
    /* best effort: the session copy still carries the choice */
  }
}

// One reader, one key. A local folder has no account, so it keeps a single
// record; a Google reader is keyed by email, which is stable across sign-ins.
export function preferencesKey(session) {
  if (!session) return "";
  if (session.mode === "local") return "local";
  const email = String(session.user?.email ?? "").trim().toLowerCase();
  return email || String(session.user?.name ?? "").trim().toLowerCase();
}

export function sanitizePreferences(value) {
  const clean = {};
  if (!value || typeof value !== "object") return clean;

  const theme = String(value.theme ?? "").trim();
  if (THEME_ID.test(theme)) clean.theme = theme;

  const provider = providerById(String(value.provider ?? "").trim());
  if (provider) clean.provider = provider.id;

  const models = {};
  if (value.models && typeof value.models === "object") {
    for (const [id, model] of Object.entries(value.models)) {
      if (!providerById(id)) continue;
      const text = String(model ?? "").trim();
      if (text && text.length <= 160) models[id] = text;
    }
  }
  if (Object.keys(models).length) clean.models = models;

  return clean;
}

export function preferencesFor(session) {
  const key = preferencesKey(session);
  if (!key) return {};
  const source = STATELESS ? session?.preferences : load()[key];
  return sanitizePreferences(source);
}

// Copy a stored record onto a fresh session. Stored values win over whatever the
// previous session carried, because they are the ones that survived a logout.
export function hydratePreferences(session, stored = preferencesFor(session)) {
  const preferences = sanitizePreferences(stored);
  if (preferences.theme) session.theme = preferences.theme;
  if (preferences.provider) session.provider = preferences.provider;
  if (preferences.models) session.models = { ...(session.models ?? {}), ...preferences.models };
  session.preferences = preferences;
  return preferences;
}

export function rememberPreferences(session, patch = {}) {
  const key = preferencesKey(session);
  if (!key) return {};
  const current = preferencesFor(session);
  const next = sanitizePreferences({
    ...current,
    ...patch,
    models: { ...(current.models ?? {}), ...(patch.models ?? {}) },
  });
  session.preferences = next;
  if (!STATELESS) {
    load()[key] = next;
    flush();
  }
  return next;
}

export function clearPreferencesCache() {
  cache = null;
}
