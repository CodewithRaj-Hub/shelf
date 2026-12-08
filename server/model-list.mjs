// The model dropdown in Settings should show what the provider actually offers
// today, not a list baked into a release. Each provider exposes a model list at
// its own endpoint; this module asks for it with the key the user is using,
// shapes the answer into {id, label} pairs, and caches it for ten minutes.
//
// Anything that goes wrong (no key, 401, offline, an empty answer) falls back to
// the suggested ids in providers.mjs, so the screen always has something to show
// and a model can still be typed by hand.

import { keyFor } from "./keyring.mjs";
import { networkFetch } from "./net.mjs";
import { providerById } from "./providers.mjs";

const TTL = 10 * 60 * 1000;
const cache = new Map();

const isFreeId = (id) => String(id ?? "").endsWith(":free");

// OpenAI's /models returns embeddings, audio, image and moderation models too.
// Only chat-style ids can be used by the capture and chat calls.
const OPENAI_CHAT = /^(gpt-|o\d|chatgpt-)/;
const OPENAI_OTHER = /(audio|realtime|transcribe|tts|embedding|moderation|image|dall-e|search|whisper|davinci|babbage|codex)/;

export function shapeModels(providerId, payload) {
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  if (providerId === "openai") {
    return rows
      .filter((row) => OPENAI_CHAT.test(row.id ?? "") && !OPENAI_OTHER.test(row.id ?? ""))
      .map((row) => ({ id: row.id, label: row.id }));
  }
  if (providerId === "anthropic") {
    return rows.map((row) => ({ id: row.id, label: row.display_name ?? row.id }));
  }
  if (providerId === "openrouter") {
    return rows.map((row) => ({
      id: row.id,
      label: `${row.name ?? row.id}${isFreeId(row.id) ? " · free" : ""}`,
    }));
  }
  return rows.map((row) => ({ id: row.id, label: row.display_name ?? row.id }));
}

function requestFor(provider, key) {
  // Anthropic keeps chat under /v1/messages but its model list is a separate,
  // versioned endpoint with its own header instead of a bearer token.
  const url =
    provider.id === "anthropic" ? `${provider.base}/v1/models?limit=100` : `${provider.base}/models`;
  const headers =
    provider.id === "anthropic"
      ? { "x-api-key": key, "anthropic-version": "2023-06-01" }
      : { authorization: `Bearer ${key}` };
  return networkFetch(url, { headers, signal: AbortSignal.timeout(12_000) });
}

const dedupe = (models) => [
  ...new Map(models.filter((model) => model?.id).map((model) => [model.id, model])).values(),
];

export async function listModels(providerId, session) {
  const provider = providerById(providerId);
  if (!provider) {
    const error = new Error("Unknown provider.");
    error.status = 400;
    throw error;
  }
  const { key, source } = keyFor(provider.id, session);
  if (!key) return { models: provider.models, live: false, reason: "no_key" };

  // A server-wide OpenRouter key may only use :free models, so the dropdown must
  // not advertise the paid ones it will reject.
  const freeOnly = provider.id === "openrouter" && source === "env";
  const cacheKey = `${provider.id}:${source}:${freeOnly ? "free" : "all"}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL) return { models: hit.models, live: true };

  try {
    const response = await requestFor(provider, key);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    let models = dedupe(shapeModels(provider.id, payload));
    if (freeOnly) models = models.filter((model) => isFreeId(model.id));
    if (!models.length) throw new Error("empty model list");
    models.sort((a, b) => a.label.localeCompare(b.label));
    cache.set(cacheKey, { at: Date.now(), models });
    return { models, live: true, count: models.length };
  } catch {
    return { models: provider.models, live: false, reason: "unavailable" };
  }
}

export function forgetModels(providerId) {
  for (const key of [...cache.keys()]) {
    if (key.startsWith(`${providerId}:`)) cache.delete(key);
  }
}
