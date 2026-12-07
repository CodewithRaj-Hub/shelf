// Very small local usage log: whether a saved link was ever reopened. This is
// what makes "you never come back to what you save" measurable instead of a
// guess. Kept outside the vault so the Markdown stays clean.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const FILE = join(process.cwd(), ".data", "activity.json");
let cache = null;

export function loadActivity() {
  if (cache) return cache;
  cache = {};
  try {
    if (existsSync(FILE)) {
      const parsed = JSON.parse(readFileSync(FILE, "utf8"));
      if (parsed && typeof parsed === "object") cache = parsed;
    }
  } catch {
    cache = {};
  }
  return cache;
}

function persist() {
  try {
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, JSON.stringify(cache, null, 2), { mode: 0o600 });
  } catch {
    /* usage tracking is best effort */
  }
}

export function recordOpen(id, at = new Date().toISOString()) {
  if (!id) return null;
  const activity = loadActivity();
  const entry = activity[id] ?? { opens: 0, firstOpened: at, lastOpened: at };
  entry.opens += 1;
  entry.lastOpened = at;
  activity[id] = entry;
  persist();
  return entry;
}
