// Turns a session's model choice plus the keyring into the small object the AI
// layer needs, and into the public shape the settings screen renders. Key values
// never leave the server: only a masked hint and where the key came from.

import { keyFor, keyStatus } from "./keyring.mjs";
import {
  DEFAULT_PROVIDER,
  PROVIDERS,
  defaultModel,
  isFreeModelId,
  providerById,
} from "./providers.mjs";

// Stored choice first. If that provider has no key but another does, use the one
// that can actually answer — otherwise a single OPENAI_API_KEY would still leave
// the app asking for an OpenRouter key.
function activeProvider(session) {
  const wanted = providerById(session?.provider)?.id ?? DEFAULT_PROVIDER;
  if (keyFor(wanted, session).key) return wanted;
  const fallback = PROVIDERS.find((provider) => keyFor(provider.id, session).key);
  return fallback?.id ?? wanted;
}

export function selectionOf(session) {
  const provider = activeProvider(session);
  const chosen = String(session?.models?.[provider] ?? "").trim();
  return { provider, model: chosen || defaultModel(provider) };
}

export function aiFor(session) {
  const { provider, model } = selectionOf(session);
  const entry = providerById(provider);
  const { key, source } = keyFor(provider, session);
  if (!key) return null;
  return {
    provider,
    label: entry.label,
    kind: entry.kind,
    base: entry.base,
    model,
    key,
    source,
    // Only a server-wide OpenRouter key is held to free models. A key the user
    // pasted themselves pays for its own calls, so any model is allowed.
    freeOnly: provider === "openrouter" && source === "env",
  };
}

export function aiState(session) {
  const active = selectionOf(session);
  const activeProviderId = active.provider;
  const providers = PROVIDERS.map((provider) => {
    const status = keyStatus(provider.id, session);
    return {
      id: provider.id,
      label: provider.label,
      blurb: provider.blurb,
      keyEnv: provider.keyEnv,
      keysUrl: provider.keysUrl,
      models: provider.models,
      configured: status.configured,
      source: status.source,
      hint: status.hint,
      active: provider.id === activeProviderId,
      model: session?.models?.[provider.id] ?? "",
      // A server-wide OpenRouter key may only use :free models, so the settings
      // screen must not offer the paid ones as if they were selectable.
      freeOnly: provider.id === "openrouter" && status.source === "env",
    };
  });
  const current = providers.find((provider) => provider.id === activeProviderId);
  return {
    provider: active.provider,
    model: active.model,
    label: current?.label ?? "",
    ready: Boolean(current?.configured),
    freeOnly: active.provider === "openrouter" && current?.source === "env",
    // true when the encrypted copy in the Drive app data folder is in step with
    // this browser's keys; null when the question does not apply (local install,
    // server-held keys, not signed in).
    backup: session?.keyBackup ?? null,
    providers,
  };
}

export function assertModelAllowed(providerId, modelId, { freeOnly }) {
  const id = String(modelId ?? "").trim();
  if (!id) {
    const error = new Error("Pick a model id first.");
    error.status = 400;
    throw error;
  }
  if (freeOnly && !isFreeModelId(id)) {
    const error = new Error(
      "The server-wide OpenRouter key only allows models ending in :free. Paste your own OpenRouter key in Settings to use paid models."
    );
    error.status = 400;
    error.code = "free_only";
    throw error;
  }
  const provider = providerById(providerId);
  if (!provider) {
    const error = new Error("Unknown provider.");
    error.status = 400;
    throw error;
  }
  return id;
}
