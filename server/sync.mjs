// Copy a local BookShelf folder into Google Drive. Read-only on the local side:
// the folder stays exactly as it is, the Markdown is uploaded through the same
// bundle writer the wiki rebuild uses, so Drive ends up with identical files.

import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import * as driveVault from "./vault.mjs";

const SKIP = new Set([".git", ".data", ".obsidian", "node_modules", ".cloud-attachments"]);
const MAX_FILES = 1500;

async function walk(root, directory, files) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (files.length >= MAX_FILES) return;
    if (entry.name.startsWith(".") && entry.name !== ".shelf") continue;
    if (SKIP.has(entry.name)) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(root, full, files);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const path = relative(root, full).split(sep).join("/");
    const content = await readFile(full, "utf8");
    files.push({ path, content });
  }
}

export async function collectMarkdown(root) {
  const files = [];
  await walk(root, root, files);
  return files;
}

export async function syncLocalToDrive(session, root) {
  if (!root) {
    const error = new Error("No local folder is waiting to sync.");
    error.status = 400;
    throw error;
  }
  let files;
  try {
    files = await collectMarkdown(root);
  } catch (cause) {
    const error = new Error(`Could not read ${root}. Is the folder still there?`);
    error.status = 400;
    error.cause = cause;
    throw error;
  }
  if (!files.length) {
    return { written: 0, files: 0, root, empty: true };
  }
  const result = await driveVault.writeBundle(session, files, "Synced from the local shelf");
  driveVault.invalidateVault();
  return { written: result.written, files: files.length, root };
}
