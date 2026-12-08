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

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { deleteAppData, readAppData, writeAppData } from "./google.mjs";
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

export function sealVault(keys, owner = "shelf-reader") {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey("shelf-keyvault"), iv, {
    authTagLength: 16,
  });
  cipher.setAAD(associated(owner));
  const payload = JSON.stringify({ v: 1, keys: onlyStrings(keys), savedAt: Date.now() });
  const body = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${body.toString("base64url")}`;
}

export function openVault(text, owner = "shelf-reader") {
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
    if (parsed?.v !== 1) return null;
    return onlyStrings(parsed.keys);
  } catch {
    // Wrong secret, wrong owner, interrupted write: treat it as "no backup".
    return null;
  }
}

export const canBackUp = (session) => Boolean(session?.tokens?.access_token);

export async function readKeyVault(session) {
  if (!canBackUp(session)) return {};
  try {
    const text = await readAppData(session, FILE);
    if (!text) return {};
    return openVault(text, ownerOf(session)) ?? {};
  } catch {
    // No drive.appdata grant yet, Drive down, quota: carry on without it.
    return {};
  }
}

export async function writeKeyVault(session, keys) {
  if (!canBackUp(session)) return false;
  try {
    if (!Object.keys(onlyStrings(keys)).length) {
      await deleteAppData(session, FILE);
      return true;
    }
    await writeAppData(session, FILE, sealVault(keys, ownerOf(session)));
    return true;
  } catch {
    return false;
  }
}
