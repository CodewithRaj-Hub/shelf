import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

// Serverless deploys have no writable disk and no stable memory between
// requests, so there the session travels in a sealed cookie instead of a
// server-side map. Locally the map (and .data/sessions.json) stays the default.
const STATELESS = Boolean(process.env.VERCEL) || process.env.SHELF_STATELESS === "1";
const directory = ".data";
const file = `${directory}/sessions.json`;

if (!STATELESS && !existsSync(directory)) mkdirSync(directory, { recursive: true });

export const sessions = new Map();
if (!STATELESS) {
  try {
    if (existsSync(file)) {
      for (const [id, value] of Object.entries(JSON.parse(readFileSync(file, "utf8")))) {
        sessions.set(id, value);
      }
    }
  } catch {
    /* a corrupt session file is not fatal */
  }
}

export const statelessSessions = STATELESS;

const secret = () =>
  process.env.SESSION_SECRET ||
  process.env.GOOGLE_CLIENT_SECRET ||
  "shelf-local-development-secret";

// One derivation helper for everything sealed with the server secret, so the
// session cookie and the Drive key backup cannot drift apart.
export const sealingKey = (label = "shelf-session") =>
  createHash("sha256").update(`${label}:${secret()}`).digest();

const secretKey = () => sealingKey("shelf-session");

export function sealSession(data) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `s2.${iv.toString("base64url")}.${tag.toString("base64url")}.${body.toString("base64url")}`;
}

export function openSession(value) {
  const parts = String(value ?? "").split(".");
  if (parts.length !== 4 || parts[0] !== "s2") return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(parts[1], "base64url"));
    decipher.setAuthTag(Buffer.from(parts[2], "base64url"));
    const body = Buffer.concat([
      decipher.update(Buffer.from(parts[3], "base64url")),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(body);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

let saveTimer = 0;

export function persistSessions() {
  if (STATELESS) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const plain = Object.fromEntries(sessions);
      writeFileSync(file, JSON.stringify(plain), { mode: 0o600 });
    } catch {
      /* best effort */
    }
  }, 150);
}

export function createSession(data) {
  if (STATELESS) {
    const value = sealSession(data);
    sessions.set(value, data);
    return value;
  }
  const id = randomBytes(24).toString("hex");
  sessions.set(id, data);
  persistSessions();
  return id;
}

export const getSession = (id) => {
  if (!id) return null;
  const known = sessions.get(id);
  if (known) return known;
  const restored = openSession(id);
  if (restored) sessions.set(id, restored);
  return restored;
};

export function destroySession(id) {
  if (!id) return;
  sessions.delete(id);
  persistSessions();
}

export function parseCookies(header = "") {
  const cookies = {};
  for (const part of header.split(";")) {
    const equals = part.indexOf("=");
    if (equals > 0)
      cookies[part.slice(0, equals).trim()] = decodeURIComponent(part.slice(equals + 1).trim());
  }
  return cookies;
}

// When a route changes a session (model choice, a new key, a finished sync),
// pass the session so a stateless deploy can re-seal the latest copy.
export function sessionCookie(id, secure, session = null) {
  const value = STATELESS && session ? sealSession(session) : id;
  return `shelf_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${
    60 * 60 * 24 * 30
  }${secure ? "; Secure" : ""}`;
}
