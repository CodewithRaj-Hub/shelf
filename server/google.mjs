import { randomBytes, createHash } from "node:crypto";
import { config, googleConfigured } from "./env.mjs";
import { openSession, persistSessions, sealSession } from "./session.mjs";
import { networkFetch } from "./net.mjs";

const AUTH_URL = process.env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token";
const USERINFO_URL = process.env.GOOGLE_USERINFO_URL ?? "https://openidconnect.googleapis.com/v1/userinfo";
export const DRIVE_API = process.env.GOOGLE_DRIVE_API ?? "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD = process.env.GOOGLE_DRIVE_UPLOAD ?? "https://www.googleapis.com/upload/drive/v3";

export const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER_MIME = "application/vnd.google-apps.folder";

const pending = new Map();

export function createAuthorization() {
  if (!googleConfigured()) {
    const error = new Error("Google sign-in is not configured on this server.");
    error.status = 501;
    error.code = "google_not_configured";
    throw error;
  }
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  // The state carries its own sealed copy of the PKCE verifier, so the callback
  // works even when it lands on a different serverless instance. The in-memory
  // map is only a local cache.
  const createdAt = Date.now();
  const state = sealSession({ verifier, createdAt });
  pending.set(state, { verifier, createdAt });

  for (const [key, value] of pending) {
    if (Date.now() - value.createdAt > 10 * 60 * 1000) pending.delete(key);
  }

  const url = new URL(AUTH_URL);
  url.searchParams.set("client_id", config.google.clientId);
  url.searchParams.set("redirect_uri", config.google.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", config.scopes);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");

  return { url: url.toString(), state };
}

export async function completeAuthorization(code, state) {
  const entry = pending.get(state) ?? openSession(state);
  pending.delete(state);
  if (!entry?.verifier) {
    const error = new Error("This sign-in link expired. Start again.");
    error.status = 400;
    error.code = "bad_state";
    throw error;
  }
  if (entry.createdAt && Date.now() - entry.createdAt > 10 * 60 * 1000) {
    const error = new Error("This sign-in link expired. Start again.");
    error.status = 400;
    error.code = "bad_state";
    throw error;
  }

  const body = new URLSearchParams({
    code,
    client_id: config.google.clientId,
    client_secret: config.google.clientSecret,
    redirect_uri: config.google.redirectUri,
    grant_type: "authorization_code",
    code_verifier: entry.verifier,
  });

  const response = await networkFetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`Google rejected the sign-in (${response.status}). ${detail.slice(0, 200)}`);
    error.status = 502;
    error.code = "token_exchange_failed";
    throw error;
  }
  const tokens = await response.json();

  const profileResponse = await networkFetch(USERINFO_URL, {
    headers: { authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileResponse.ok) {
    const error = new Error("Could not read your Google profile.");
    error.status = 502;
    error.code = "profile_failed";
    throw error;
  }
  const profile = await profileResponse.json();

  return {
    user: {
      name: profile.name ?? profile.email ?? "Reader",
      email: profile.email ?? "",
      picture: profile.picture ?? "",
    },
    tokens: {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token ?? "",
      expiry: Date.now() + (Number(tokens.expires_in) || 3600) * 1000,
    },
    createdAt: Date.now(),
    model: "",
  };
}

async function refreshAccessToken(session) {
  if (!session.tokens.refresh_token) {
    const error = new Error("Your Google session expired. Sign in again.");
    error.status = 401;
    error.code = "reauth_required";
    throw error;
  }
  const body = new URLSearchParams({
    client_id: config.google.clientId,
    client_secret: config.google.clientSecret,
    refresh_token: session.tokens.refresh_token,
    grant_type: "refresh_token",
  });
  const response = await networkFetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    const error = new Error("Your Google session expired. Sign in again.");
    error.status = 401;
    error.code = "reauth_required";
    throw error;
  }
  const tokens = await response.json();
  session.tokens.access_token = tokens.access_token;
  session.tokens.expiry = Date.now() + (Number(tokens.expires_in) || 3600) * 1000;
  persistSessions();
}

async function accessToken(session) {
  if (!session.tokens?.access_token || session.tokens.expiry < Date.now() + 60_000) {
    await refreshAccessToken(session);
  }
  return session.tokens.access_token;
}

async function callDrive(session, path, init = {}) {
  const run = async (token) => {
    const headers = { ...(init.headers ?? {}), authorization: `Bearer ${token}` };
    return networkFetch(path.startsWith("http") ? path : `${DRIVE_API}${path}`, { ...init, headers });
  };

  let response = await run(await accessToken(session));
  if (response.status === 401) {
    session.tokens.expiry = 0;
    response = await run(await accessToken(session));
  }
  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`Drive request failed (${response.status}). ${detail.slice(0, 300)}`);
    error.status = response.status === 404 ? 404 : 502;
    error.code = "drive_failed";
    throw error;
  }
  return response;
}

const escapeQuery = (value) => value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

export async function listChildren(session, parentId, { foldersOnly = false, name = "" } = {}) {
  const clauses = [`'${escapeQuery(parentId)}' in parents`, "trashed = false"];
  if (foldersOnly) clauses.push(`mimeType = '${FOLDER_MIME}'`);
  if (name) clauses.push(`name = '${escapeQuery(name)}'`);

  const params = new URLSearchParams({
    q: clauses.join(" and "),
    fields: "files(id,name,mimeType,modifiedTime,size,parents)",
    pageSize: "1000",
    spaces: "drive",
  });
  const response = await callDrive(session, `/files?${params}`);
  const payload = await response.json();
  return payload.files ?? [];
}

export async function createFolder(session, name, parentId) {
  const response = await callDrive(session, "/files?fields=id,name", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }),
  });
  return response.json();
}

export async function findFolder(session, name, parentId) {
  let folders;
  if (parentId === "root") {
    const params = new URLSearchParams({
      q: `name = '${escapeQuery(name)}' and mimeType = '${FOLDER_MIME}' and trashed = false and 'root' in parents`,
      fields: "files(id,name)",
    });
    const response = await callDrive(session, `/files?${params}`);
    folders = (await response.json()).files ?? [];
  } else {
    folders = await listChildren(session, parentId, { foldersOnly: true, name });
  }
  return folders[0] ?? null;
}

export async function ensureFolder(session, name, parentId) {
  return (await findFolder(session, name, parentId)) ?? createFolder(session, name, parentId);
}

export async function downloadText(session, fileId) {
  const response = await callDrive(session, `/files/${encodeURIComponent(fileId)}?alt=media`);
  return response.text();
}

export async function createMarkdown(session, folderId, name, content) {
  const boundary = `shelf-${randomBytes(8).toString("hex")}`;
  const metadata = JSON.stringify({
    name,
    mimeType: "text/markdown",
    parents: [folderId],
  });
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${boundary}`,
    "Content-Type: text/markdown; charset=UTF-8",
    "",
    content,
    `--${boundary}--`,
    "",
  ].join("\r\n");

  const response = await callDrive(
    session,
    `${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id,name,mimeType,parents`,
    {
      method: "POST",
      headers: { "content-type": `multipart/related; boundary=${boundary}` },
      body,
    }
  );
  return response.json();
}

export async function updateText(session, fileId, content) {
  const response = await callDrive(
    session,
    `${DRIVE_UPLOAD}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name`,
    {
      method: "PATCH",
      headers: { "content-type": "text/markdown; charset=UTF-8" },
      body: content,
    }
  );
  return response.json();
}

export async function getFile(session, fileId) {
  const response = await callDrive(
    session,
    `/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,parents`
  );
  return response.json();
}

export async function moveFile(session, fileId, addParents, removeParents) {
  const params = new URLSearchParams({
    addParents,
    removeParents: removeParents ?? "",
    fields: "id,name,parents",
  });
  const response = await callDrive(session, `/files/${encodeURIComponent(fileId)}?${params}`, {
    method: "PATCH",
  });
  return response.json();
}

export async function deleteFile(session, fileId) {
  await callDrive(session, `/files/${encodeURIComponent(fileId)}`, { method: "DELETE" });
}

// The hidden application data folder (drive.appdata). Nothing here shows up in
// the Drive UI, other apps cannot read it, and it is deleted when the user
// removes Shelf from their account. The encrypted key backup lives here.
export const APP_DATA = "appDataFolder";

export async function findAppData(session, name) {
  const params = new URLSearchParams({
    q: `name = '${escapeQuery(name)}' and trashed = false`,
    fields: "files(id,name,modifiedTime)",
    spaces: "appDataFolder",
  });
  const response = await callDrive(session, `/files?${params}`);
  return ((await response.json()).files ?? [])[0] ?? null;
}

export async function readAppData(session, name) {
  const file = await findAppData(session, name);
  if (!file) return "";
  return downloadText(session, file.id);
}

export async function writeAppData(session, name, content) {
  const file = await findAppData(session, name);
  if (file) {
    await callDrive(
      session,
      `${DRIVE_UPLOAD}/files/${encodeURIComponent(file.id)}?uploadType=media&fields=id,name`,
      {
        method: "PATCH",
        headers: { "content-type": "application/octet-stream" },
        body: content,
      }
    );
    return file.id;
  }
  const boundary = `shelf-${randomBytes(8).toString("hex")}`;
  const metadata = JSON.stringify({
    name,
    mimeType: "application/octet-stream",
    parents: [APP_DATA],
  });
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${boundary}`,
    "Content-Type: application/octet-stream",
    "",
    content,
    `--${boundary}--`,
    "",
  ].join("\r\n");
  const response = await callDrive(
    session,
    `${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id,name,parents`,
    {
      method: "POST",
      headers: { "content-type": `multipart/related; boundary=${boundary}` },
      body,
    }
  );
  return (await response.json()).id;
}

export async function deleteAppData(session, name) {
  const file = await findAppData(session, name);
  if (file) await deleteFile(session, file.id);
}

export { FOLDER_MIME };
