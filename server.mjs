import { createServer } from "node:http";
import { constants } from "node:fs";
import { access, mkdir, readFile, stat } from "node:fs/promises";
import { extname, isAbsolute, join, normalize, resolve } from "node:path";
import { config, googleConfigured, openrouterConfigured } from "./server/env.mjs";
import {
  createSession,
  destroySession,
  getSession,
  parseCookies,
  persistSessions,
  sessionCookie,
  statelessSessions,
} from "./server/session.mjs";
import { completeAuthorization, createAuthorization } from "./server/google.mjs";
import * as driveVault from "./server/vault.mjs";
import * as localVault from "./server/local-vault.mjs";
import { analyzeLink } from "./server/ai.mjs";
import {
  aiFor,
  aiState,
  assertModelAllowed,
  selectionOf,
} from "./server/ai-settings.mjs";
import { PROVIDERS, providerById } from "./server/providers.mjs";
import { keyFor, keyStatus, removeKey, saveKey } from "./server/keyring.mjs";
import { syncLocalToDrive } from "./server/sync.mjs";
import { loadActivity, recordOpen } from "./server/activity.mjs";
import { buildKnowledge } from "./server/knowledge.mjs";
import { privacyHTML, termsHTML } from "./server/legal.mjs";
import { readProfileVault, writeKeyVault, writeProfileVault } from "./server/keyvault.mjs";
import {
  hydratePreferences,
  preferencesFor,
  rememberPreferences,
} from "./server/preferences.mjs";
import { forgetModels, listModels } from "./server/model-list.mjs";
import { askLibrary } from "./server/chat.mjs";
import { buildWrapup, writeBrief } from "./server/wrapup.mjs";
import { buildBundle, buildWrapupMarkdown } from "./server/okf.mjs";
import { oneLine } from "./server/markdown.mjs";

const root = process.cwd();
const port = config.port;
const secureCookies = config.google.redirectUri.startsWith("https://");
const vaultFor = (session) => (session.mode === "local" ? localVault : driveVault);
const knowledgeFor = (vault) =>
  buildKnowledge({ items: vault.items, shelves: vault.shelves, activity: loadActivity() });
const serverless = Boolean(process.env.VERCEL);
const anyAiKey = (session = null) =>
  PROVIDERS.some((provider) => keyStatus(provider.id, session).configured);

function requireAi(session) {
  const ai = aiFor(session);
  if (!ai) {
    const error = new Error(
      "No AI key yet. Open Settings → Models and paste an OpenRouter, OpenAI, Anthropic or xAI key — or set one in .env and restart."
    );
    error.status = 501;
    error.code = "no_ai_key";
    throw error;
  }
  return ai;
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

function sendJson(response, status, payload, headers = {}) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...headers,
  });
  response.end(JSON.stringify(payload));
}

function redirect(response, location, headers = {}) {
  response.writeHead(302, { location, "cache-control": "no-store", ...headers });
  response.end();
}

function explainNetworkFailure(message) {
  const text = String(message);
  if (/EPROXY|company proxy/i.test(text)) return text.slice(0, 220);
  return /fetch failed|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|ENETUNREACH/i.test(text)
    ? "The server could not reach the internet. If your browser can, this network needs a proxy: set SHELF_PROXY in .env, and run `node server/net.mjs` to see what was detected."
    : text.slice(0, 180);
}

async function readJson(request) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 1_000_000) {
      const error = new Error("That payload is too large.");
      error.status = 413;
      throw error;
    }
  }
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error("Invalid JSON body.");
    error.status = 400;
    throw error;
  }
}

function requireSession(request) {
  const cookies = parseCookies(request.headers.cookie ?? "");
  const id = cookies.shelf_session ?? "";
  const session = getSession(id);
  if (!session) {
    const error = new Error("Sign in with Google to open your shelf.");
    error.status = 401;
    error.code = "unauthenticated";
    throw error;
  }
  return { id, session };
}

function assertSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return;
  const allowed = new Set([`http://${request.headers.host}`, `https://${request.headers.host}`]);
  if (!allowed.has(origin)) {
    const error = new Error("Cross-origin request blocked.");
    error.status = 403;
    throw error;
  }
}

async function handleApi(request, response, url) {
  const pathname = url.pathname;

  if (pathname === "/api/config" && request.method === "GET") {
    const cookies = parseCookies(request.headers.cookie ?? "");
    const current = getSession(cookies.shelf_session ?? "");
    return sendJson(response, 200, {
      configured: { google: googleConfigured(), ai: anyAiKey(current) },
      providers: PROVIDERS.map((provider) => ({
        id: provider.id,
        label: provider.label,
        keyEnv: provider.keyEnv,
        keysUrl: provider.keysUrl,
      })),
      redirectUri: config.google.redirectUri,
      deploy: { serverless, localFolder: !serverless },
    });
  }

  if (pathname === "/auth/google" && request.method === "GET") {
    // Local folders need no account, so an install without a Google client must
    // send the reader back to the landing page with an explanation, not JSON.
    if (!googleConfigured()) {
      const message =
        "Google Drive sync is not set up on this server. Local folders work without an account — add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env to turn Drive on.";
      return redirect(response, `/?auth=error&message=${encodeURIComponent(message)}`);
    }
    const cookies = parseCookies(request.headers.cookie ?? "");
    const current = getSession(cookies.shelf_session ?? "");
    // Signing in from a local shelf with ?sync=1 remembers the folder, so the
    // callback can open Drive and the app can upload the notes afterwards.
    if (url.searchParams.get("sync") === "1" && current?.mode === "local" && current.local?.root) {
      current.syncPending = current.local.root;
      persistSessions();
    }
    const { url: authUrl } = createAuthorization();
    return redirect(response, authUrl);
  }

  if (pathname === "/auth/google/callback" && request.method === "GET") {
    const error = url.searchParams.get("error");
    if (error) {
      return redirect(response, `/?auth=denied&message=${encodeURIComponent(error)}`);
    }
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (!code || !state) {
      const problem = new Error("Google did not return a code.");
      problem.status = 400;
      throw problem;
    }
    let profile;
    try {
      profile = await completeAuthorization(code, state);
    } catch (failure) {
      return redirect(
        response,
        `/?auth=error&message=${encodeURIComponent(explainNetworkFailure(failure.message))}`
      );
    }
    const cookies = parseCookies(request.headers.cookie ?? "");
    const previous = getSession(cookies.shelf_session ?? "");
    const pendingRoot = previous?.syncPending ?? "";
    // Keys pasted before signing in ride in the sealed session on a serverless
    // deploy, and the encrypted copy in Drive brings them back on a new browser.
    // The browser's own copy wins because it is the most recent.
    const vaulted = await readProfileVault(profile);
    const keys = { ...vaulted.keys, ...(previous?.keys ?? {}) };
    const session = {
      ...profile,
      mode: "google",
      provider: previous?.provider,
      models: previous?.models,
      keys: Object.keys(keys).length ? keys : undefined,
      keyBackup: Object.keys(vaulted.keys).length > 0,
      syncPending: pendingRoot,
    };
    // The theme and the model choice survive a sign-out: the Drive copy wins
    // because it is the record that outlived the last session.
    const carried = {
      theme: previous?.theme,
      provider: previous?.provider,
      models: previous?.models,
      ...vaulted.preferences,
    };
    hydratePreferences(session, carried);
    rememberPreferences(session, session.preferences);
    const sessionId = createSession(session);
    return redirect(response, pendingRoot ? "/?synced=1" : "/", {
      "set-cookie": sessionCookie(sessionId, secureCookies),
    });
  }

  if (pathname === "/api/me" && request.method === "GET") {
    const cookies = parseCookies(request.headers.cookie ?? "");
    const session = getSession(cookies.shelf_session ?? "");
    return sendJson(response, 200, {
      user: session?.user ?? null,
      mode: session?.mode ?? null,
    });
  }

  if (pathname === "/api/local/start" && request.method === "POST") {
    assertSameOrigin(request);
    if (serverless) {
      const error = new Error(
        "This deployment has no writable disk, so a local folder cannot be opened here. Sign in with Google for Drive storage, or run Shelf on your own machine for local-first mode."
      );
      error.status = 501;
      error.code = "local_folder_unavailable";
      throw error;
    }
    const body = await readJson(request);
    const raw = String(body.path ?? "").trim() || "BookShelf";
    const localRoot = resolve(isAbsolute(raw) ? raw : join(process.cwd(), raw));

    try {
      await mkdir(localRoot, { recursive: true });
      const info = await stat(localRoot);
      if (!info.isDirectory()) throw new Error("That path is a file, not a folder.");
      await access(localRoot, constants.W_OK);
    } catch (failure) {
      const error = new Error(`Could not open that folder: ${failure.message}`);
      error.status = 400;
      error.code = "local_folder_failed";
      throw error;
    }

    const cookies = parseCookies(request.headers.cookie ?? "");
    const previous = getSession(cookies.shelf_session ?? "");
    destroySession(cookies.shelf_session ?? "");

    const profile = {
      mode: "local",
      user: { name: "Local reader", email: "", picture: "" },
      local: { root: localRoot },
      provider: previous?.provider,
      models: previous?.models,
      keys: previous?.keys,
      createdAt: Date.now(),
      model: "",
    };
    // A folder reopened tomorrow should still be the palette and model you left
    // it in. The session you just had is the most recent word on that.
    const carried = preferencesFor({ mode: "local" });
    if (previous?.theme) carried.theme = previous.theme;
    if (previous?.provider) carried.provider = previous.provider;
    if (previous?.models) carried.models = previous.models;
    hydratePreferences(profile, carried);
    rememberPreferences(profile, profile.preferences);

    localVault.invalidateVault();
    const vault = await localVault.loadVault(profile, { fresh: true });
    const sessionId = createSession(profile);

    return sendJson(
      response,
      200,
      {
        ok: true,
        root: localRoot,
        shelves: vault.shelves,
        items: vault.items,
        tree: vault.tree,
      },
      { "set-cookie": sessionCookie(sessionId, secureCookies) }
    );
  }

  if (pathname === "/api/logout" && request.method === "POST") {
    assertSameOrigin(request);
    const cookies = parseCookies(request.headers.cookie ?? "");
    destroySession(cookies.shelf_session ?? "");
    return sendJson(
      response,
      200,
      { ok: true },
      {
        "set-cookie": "shelf_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
      }
    );
  }

  if (pathname === "/api/shelves" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    const result = await vaultFor(session).createShelf(session, {
      name: body.name,
      note: body.note,
    });
    return sendJson(response, 200, result);
  }

  if (pathname === "/api/shelves/delete" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    if (!body.id) {
      const error = new Error("Which shelf?");
      error.status = 400;
      throw error;
    }
    const result = await vaultFor(session).deleteShelf(session, String(body.id));
    return sendJson(response, 200, result);
  }

  if (pathname === "/api/bootstrap" && request.method === "GET") {
    const { session } = requireSession(request);
    const vault = await vaultFor(session).loadVault(session);
    const mode = session.mode ?? "google";
    // No network calls here: the first screen must not wait on a provider. The
    // model list is local, and provider requests happen only when you act.
    return sendJson(response, 200, {
      user: session.user,
      shelves: vault.shelves,
      items: vault.items,
      tree: vault.tree,
      mode,
      storage: {
        mode,
        label: mode === "local" ? session.local.root : "Google Drive / BookShelf",
      },
      knowledge: knowledgeFor(vault),
      activity: loadActivity(),
      okfVersion: "0.3",
      ai: aiState(session),
      // The profile copy is the source of truth: another browser may have
      // changed the palette since this session was opened.
      preferences: { theme: preferencesFor(session).theme ?? session.theme ?? "" },
      sync: session.syncPending ? { pending: true, root: session.syncPending } : null,
      configured: { google: googleConfigured(), ai: anyAiKey(session) },
    });
  }

  if (pathname === "/api/providers" && request.method === "GET") {
    const { session } = requireSession(request);
    return sendJson(response, 200, { ai: aiState(session) });
  }

  // The live model list for one provider, so the settings dropdown offers what
  // the provider actually serves today. Falls back to the suggested ids.
  if (pathname === "/api/providers/models" && request.method === "GET") {
    const { session } = requireSession(request);
    const provider = providerById(String(url.searchParams.get("provider") ?? ""));
    if (!provider) {
      const error = new Error("Unknown provider.");
      error.status = 400;
      throw error;
    }
    const result = await listModels(provider.id, session);
    return sendJson(response, 200, { provider: provider.id, ...result });
  }

  if (pathname === "/api/providers/key" && request.method === "POST") {
    assertSameOrigin(request);
    const { id, session } = requireSession(request);
    const body = await readJson(request);
    const provider = providerById(String(body.provider ?? ""));
    if (!provider) {
      const error = new Error("Unknown provider.");
      error.status = 400;
      throw error;
    }
    if (body.clear) removeKey(provider.id, session);
    else saveKey(provider.id, body.key, session);
    // On a serverless deploy the pasted keys only live in this browser's sealed
    // session, so mirror them into the hidden Drive app data folder, encrypted.
    // A local install keeps them in .data/keys.json and skips this. A failed
    // backup never fails the save: the key already works from the cookie.
    if (statelessSessions) session.keyBackup = await writeKeyVault(session, session.keys ?? {});
    // A new or removed key can open up (or close) part of the model list.
    forgetModels(provider.id);
    return sendJson(
      response,
      200,
      { ok: true, ai: aiState(session) },
      { "set-cookie": sessionCookie(id, secureCookies, session) }
    );
  }

  if (pathname === "/api/providers/select" && request.method === "POST") {
    assertSameOrigin(request);
    const { id, session } = requireSession(request);
    const body = await readJson(request);
    const provider = providerById(String(body.provider ?? ""));
    if (!provider) {
      const error = new Error("Unknown provider.");
      error.status = 400;
      throw error;
    }
    const { key, source } = keyFor(provider.id, session);
    if (!key) {
      const error = new Error(`Add a ${provider.label} key first, then pick a model.`);
      error.status = 400;
      throw error;
    }
    const model = assertModelAllowed(provider.id, body.model, {
      freeOnly: provider.id === "openrouter" && source === "env",
    });
    session.provider = provider.id;
    session.models = { ...(session.models ?? {}), [provider.id]: model };
    rememberPreferences(session, { provider: provider.id, models: session.models });
    persistSessions();
    void writeProfileVault(session, {
      keys: session.keys ?? {},
      preferences: session.preferences ?? {},
    });
    return sendJson(
      response,
      200,
      { ok: true, ai: aiState(session) },
      { "set-cookie": sessionCookie(id, secureCookies, session) }
    );
  }

  // The theme belongs to the reader, not to one browser session, so it is kept
  // with the profile: sign out, sign in on another machine, same palette.
  if (pathname === "/api/preferences" && request.method === "POST") {
    assertSameOrigin(request);
    const { id, session } = requireSession(request);
    const body = await readJson(request);
    const patch = {};
    if (body.theme !== undefined) {
      const theme = String(body.theme ?? "").trim();
      if (!/^[a-z][a-z0-9-]{0,23}$/.test(theme)) {
        const error = new Error("Unknown theme.");
        error.status = 400;
        throw error;
      }
      patch.theme = theme;
      session.theme = theme;
    }
    rememberPreferences(session, patch);
    persistSessions();
    void writeProfileVault(session, {
      keys: session.keys ?? {},
      preferences: session.preferences ?? {},
    });
    return sendJson(
      response,
      200,
      { ok: true, preferences: session.preferences ?? {} },
      { "set-cookie": sessionCookie(id, secureCookies, session) }
    );
  }

  if (pathname === "/api/sync" && request.method === "POST") {
    assertSameOrigin(request);
    const { id, session } = requireSession(request);
    if (session.mode !== "google" || !session.tokens) {
      const error = new Error("Sign in with Google first, then sync the local folder.");
      error.status = 401;
      error.code = "reauth_required";
      throw error;
    }
    const result = await syncLocalToDrive(session, session.syncPending);
    session.syncPending = null;
    persistSessions();
    return sendJson(
      response,
      200,
      { ok: true, ...result },
      { "set-cookie": sessionCookie(id, secureCookies, session) }
    );
  }

  if (pathname === "/api/capture" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    if (!body.url) {
      const error = new Error("Paste a link first.");
      error.status = 400;
      throw error;
    }
    const ai = requireAi(session);
    const vault = await vaultFor(session).loadVault(session);
    const candidate = await analyzeLink({
      url: body.url,
      text: typeof body.text === "string" ? body.text : "",
      shelves: vault.shelves,
      ai,
      library: vault.items.slice(0, 40).map((item) => ({
        title: item.title,
        domain: item.domain,
        concepts: (item.concepts ?? []).length
          ? item.concepts
          : (item.topics ?? []).map((topic) => ({ id: topic, label: topic })),
      })),
    });
    return sendJson(response, 200, { candidate });
  }

  if (pathname === "/api/items" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    if (!body.candidate?.title || !body.candidate?.url) {
      const error = new Error("That link is missing a title or URL.");
      error.status = 400;
      throw error;
    }
    const item = await vaultFor(session).createItem(session, body.candidate, body.shelfId || "");
    return sendJson(response, 200, { item });
  }

  if (pathname === "/api/items/refresh" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    if (!body.id) {
      const error = new Error("Which link should be re-read?");
      error.status = 400;
      throw error;
    }
    const adapter = vaultFor(session);
    const vault = await adapter.loadVault(session);
    const item = vault.items.find((entry) => entry.id === body.id);
    if (!item?.url) {
      const error = new Error("That note has no URL to re-read.");
      error.status = 404;
      throw error;
    }
    const candidate = await analyzeLink({
      url: item.url,
      shelves: vault.shelves,
      ai: requireAi(session),
      library: vault.items
        .filter((entry) => entry.id !== item.id)
        .slice(0, 40)
        .map((entry) => ({
          title: entry.title,
          domain: entry.domain,
          concepts: (entry.concepts ?? []).length
            ? entry.concepts
            : (entry.topics ?? []).map((topic) => ({ id: topic, label: topic })),
        })),
    });
    await adapter.updateItem(session, body.id, candidate);
    const fresh = await adapter.loadVault(session, { fresh: true });
    return sendJson(response, 200, {
      item: fresh.items.find((entry) => entry.id === body.id) ?? item,
      knowledge: knowledgeFor(fresh),
    });
  }

  if (pathname === "/api/items/move" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    if (!body.id || !body.shelfId) {
      const error = new Error("A link and a shelf are required.");
      error.status = 400;
      throw error;
    }
    const result = await vaultFor(session).moveItemToShelf(session, body.id, body.shelfId);
    return sendJson(response, 200, result);
  }

  if (pathname === "/api/items/note" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    if (!body.id) {
      const error = new Error("A link is required.");
      error.status = 400;
      throw error;
    }
    const note = String(body.note ?? "").slice(0, 5000);
    const result = await vaultFor(session).saveItemNote(session, body.id, note);
    return sendJson(response, 200, result);
  }

  if (pathname === "/api/vault/file" && request.method === "GET") {
    const { session } = requireSession(request);
    const id = url.searchParams.get("id");
    if (!id) {
      const error = new Error("Which file?");
      error.status = 400;
      throw error;
    }
    const content = await vaultFor(session).readFile(session, id);
    return sendJson(response, 200, { id, content });
  }

  if (pathname === "/api/vault/reload" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const adapter = vaultFor(session);
    adapter.invalidateVault();
    const vault = await adapter.loadVault(session, { fresh: true });
    return sendJson(response, 200, { shelves: vault.shelves, items: vault.items, tree: vault.tree });
  }

  if (pathname === "/api/items/open" && request.method === "POST") {
    assertSameOrigin(request);
    requireSession(request);
    const body = await readJson(request);
    const entry = recordOpen(String(body.id ?? ""));
    return sendJson(response, 200, { ok: true, activity: entry });
  }

  if (pathname === "/api/knowledge" && request.method === "GET") {
    const { session } = requireSession(request);
    const vault = await vaultFor(session).loadVault(session);
    return sendJson(response, 200, {
      knowledge: knowledgeFor(vault),
      activity: loadActivity(),
    });
  }

  if (pathname === "/api/knowledge/rebuild" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const adapter = vaultFor(session);
    const vault = await adapter.loadVault(session, { fresh: true });
    const knowledge = knowledgeFor(vault);
    let wrapups = [];
    try {
      wrapups = await adapter.listWrapups(session);
    } catch {
      wrapups = [];
    }
    const { files, logEntry } = buildBundle({ vault, knowledge, wrapups });
    const result = await adapter.writeBundle(session, files, logEntry);
    return sendJson(response, 200, {
      written: result.written,
      concepts: knowledge.concepts.length,
      knowledge,
    });
  }

  if (pathname === "/api/chat" && request.method === "POST") {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    const vault = await vaultFor(session).loadVault(session);
    const answer = await askLibrary({
      question: body.question,
      items: vault.items,
      history: Array.isArray(body.history) ? body.history : [],
      preferred: selectionOf(session).model,
      ai: requireAi(session),
    });
    return sendJson(response, 200, answer);
  }

  if (pathname === "/api/wrapups" && request.method === "GET") {
    const { session } = requireSession(request);
    const vault = await vaultFor(session).loadVault(session);
    const period = url.searchParams.get("period") === "month" ? "month" : "week";
    const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10) || 0;
    const wrapup = buildWrapup({
      items: vault.items,
      period,
      offset,
      activity: loadActivity(),
      knowledge: knowledgeFor(vault),
    });
    return sendJson(response, 200, { wrapup });
  }

  if (
    (pathname === "/api/wrapups/brief" || pathname === "/api/wrapups/save") &&
    request.method === "POST"
  ) {
    assertSameOrigin(request);
    const { session } = requireSession(request);
    const body = await readJson(request);
    const adapter = vaultFor(session);
    const vault = await adapter.loadVault(session);
    const period = body.period === "month" ? "month" : "week";
    const offset = Number.parseInt(String(body.offset ?? 0), 10) || 0;
    const wrapup = buildWrapup({
      items: vault.items,
      period,
      offset,
      activity: loadActivity(),
      knowledge: knowledgeFor(vault),
    });

    if (pathname === "/api/wrapups/brief") {
      const narrative = await writeBrief({
        wrapup,
        preferred: selectionOf(session).model,
        ai: requireAi(session),
      });
      return sendJson(response, 200, { narrative });
    }

    if (typeof body.narrative === "string" && body.narrative.trim()) {
      wrapup.narrative = body.narrative.trim().slice(0, 3000);
      wrapup.summary = oneLine(wrapup.narrative, 200);
    }
    const file = { path: `Wrapups/${wrapup.id}.md`, content: buildWrapupMarkdown(wrapup) };
    const result = await adapter.writeBundle(session, [file], "");
    return sendJson(response, 200, {
      ok: true,
      id: wrapup.id,
      path: file.path,
      written: result.written,
    });
  }

  const notFound = new Error("Unknown endpoint.");
  notFound.status = 404;
  throw notFound;
}

const staticAllowlist =
  /^\/(src\/[\w.-]+|app\.html|google[A-Za-z0-9_-]*\.html|logo\.svg|favicon\.svg|favicon\.ico|manifest\.webmanifest|icon-192\.png|icon-512\.png|icon-maskable-512\.png|apple-touch-icon\.png)$/;

async function serveStatic(request, response, pathname) {
  if (pathname === "/") {
    // index.html is the static field guide published to GitHub Pages;
    // the app shell lives in app.html so both can share the same root.
    pathname = "/app.html";
  }
  if (!staticAllowlist.test(pathname)) {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("Not found");
    return;
  }
  let path = normalize(join(root, pathname));
  if (!path.startsWith(root)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const info = await stat(path);
    if (info.isDirectory()) path = join(path, "index.html");
    const body = await readFile(path);
    response.writeHead(200, {
      "content-type": types[extname(path)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("Not found");
  }
}

// The same handler runs behind a plain Node server locally and as a Vercel
// function (api/index.js) when deployed.
export async function handler(request, response) {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
      await handleApi(request, response, url);
      return;
    }
    if (url.pathname === "/privacy" || url.pathname === "/terms") {
      response.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      });
      response.end(url.pathname === "/privacy" ? privacyHTML() : termsHTML());
      return;
    }
    await serveStatic(request, response, url.pathname);
  } catch (error) {
    if (response.headersSent) {
      response.end();
      return;
    }
    sendJson(response, error.status ?? 500, {
      error: error.code ?? "server_error",
      message: error.cause?.code
        ? `${error.message ?? "Something went wrong."} (${error.cause.code})`
        : error.message ?? "Something went wrong.",
    });
  }
}

const server = createServer(handler);

if (!serverless) {
  server.listen(port, "127.0.0.1", () => {
    console.log(`Shelf → http://127.0.0.1:${port}`);
    console.log(
      `  Google sign-in: ${googleConfigured() ? "configured" : "missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET"}`
    );
    console.log(
      `  Models: ${anyAiKey() ? "at least one provider key available" : "no key yet — add one in Settings, or set OPENROUTER_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY / XAI_API_KEY"}`
    );
  });
}
