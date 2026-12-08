// An encrypted copy of the keys a user pasted in Settings, kept in the hidden
// Drive app data folder (drive.appdata). It is what makes a browser-scoped key
// survive a new browser or a new deployment without a database: signing in with
// Google restores it into the sealed session.
//
// The blob is AES-256-GCM under the server secret, with the owner's email as
// associated data, so a vault file copied into someone else's Drive (or used in
// another account) does not decrypt. Someone holding the file alone cannot read
// it; the server can, because it has to call the model provider.
//
// Everything here is best effort: a Drive outage must never block sign-in or
// break a key that already works from the session cookie.

// The blob also carries the reader's preferences (theme, chosen model), so a new
// browser gets the same shelf it left behind and not just the same keys.

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { deleteAppData, readAppData, writeAppData } from "./google.mjs";
import { sanitizePreferences } from "./preferences.mjs";
import { sealingKey } from "./session.mjs";

const FILE = "shelf-keyvault.bin";

const ownerOf = (session) =>
  String(session?.user?.email || session?.user?.name || "shelf-reader");

const associated = (owner) => Buffer.from(`shelf-keyvault:${owner}`);

const onlyStrings = (value) => {
  const clean = {};
  if (!value || typeof value !== "object") return clean;
  for (const [id, key] of Object.entries(value)) {
    if (typeof key === "string" && key.trim()) clean[id] = key.trim();
  }
  return clean;
};

export function sealVault(keys, owner = "shelf-reader", preferences = {}) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey("shelf-keyvault"), iv, {
    authTagLength: 16,
  });
  cipher.setAAD(associated(owner));
  const payload = JSON.stringify({
    v: 2,
    keys: onlyStrings(keys),
    preferences: sanitizePreferences(preferences),
    savedAt: Date.now(),
  });
  const body = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${body.toString("base64url")}`;
}

// v1 blobs held keys only; v2 holds keys plus preferences. Both still read.
export function openProfile(text, owner = "shelf-reader") {
  const parts = String(text ?? "")
    .trim()
    .split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      sealingKey("shelf-keyvault"),
      Buffer.from(parts[1], "base64url"),
      { authTagLength: 16 }
    );
    decipher.setAAD(associated(owner));
    decipher.setAuthTag(Buffer.from(parts[2], "base64url"));
    const body = Buffer.concat([
      decipher.update(Buffer.from(parts[3], "base64url")),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(body);
    if (parsed?.v !== 1 && parsed?.v !== 2) return null;
    return {
      keys: onlyStrings(parsed.keys),
      preferences: sanitizePreferences(parsed.preferences),
    };
  } catch {
    // Wrong secret, wrong owner, interrupted write: treat it as "no backup".
    return null;
  }
}

export function openVault(text, owner = "shelf-reader") {
  return openProfile(text, owner)?.keys ?? null;
}

export const canBackUp = (session) => Boolean(session?.tokens?.access_token);

export async function readProfileVault(session) {
  const empty = { keys: {}, preferences: {} };
  if (!canBackUp(session)) return empty;
  try {
    const text = await readAppData(session, FILE);
    if (!text) return empty;
    return openProfile(text, ownerOf(session)) ?? empty;
  } catch {
    // No drive.appdata grant yet, Drive down, quota: carry on without it.
    return empty;
  }
}

export async function readKeyVault(session) {
  return (await readProfileVault(session)).keys;
}

export async function writeProfileVault(session, { keys = {}, preferences = {} } = {}) {
  if (!canBackUp(session)) return false;
  try {
    const hasKeys = Object.keys(onlyStrings(keys)).length > 0;
    const hasPreferences = Object.keys(sanitizePreferences(preferences)).length > 0;
    if (!hasKeys && !hasPreferences) {
      await deleteAppData(session, FILE);
      return true;
    }
    await writeAppData(session, FILE, sealVault(keys, ownerOf(session), preferences));
    return true;
  } catch {
    return false;
  }
}

export async function writeKeyVault(session, keys) {
  return writeProfileVault(session, { keys, preferences: session?.preferences ?? {} });
}
