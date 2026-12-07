import { test } from "node:test";
import assert from "node:assert/strict";
import { PROVIDERS, defaultModel, isFreeModelId, providerById } from "../server/providers.mjs";
import { aiState, assertModelAllowed, selectionOf } from "../server/ai-settings.mjs";
import { openSession, sealSession } from "../server/session.mjs";

test("provider registry covers the four BYOK providers", () => {
  assert.deepEqual(
    PROVIDERS.map((provider) => provider.id),
    ["openrouter", "openai", "anthropic", "xai"]
  );
  assert.equal(providerById("anthropic").kind, "anthropic");
  assert.ok(isFreeModelId(defaultModel("openrouter")));
  assert.equal(isFreeModelId("gpt-4.1-mini"), false);
});

test("a session without a model choice falls back to the provider default", () => {
  assert.deepEqual(selectionOf({}), {
    provider: "openrouter",
    model: defaultModel("openrouter"),
  });
  assert.equal(
    selectionOf({ provider: "openai", models: { openai: "o4-mini" } }).model,
    "o4-mini"
  );
  assert.equal(selectionOf({ provider: "nope" }).provider, "openrouter");
});

test("free-only OpenRouter refuses paid models, BYOK may use them", () => {
  assert.throws(
    () => assertModelAllowed("openrouter", "openai/gpt-4o-mini", { freeOnly: true }),
    /ending in :free/
  );
  assert.equal(
    assertModelAllowed("openrouter", "openai/gpt-4o-mini", { freeOnly: false }),
    "openai/gpt-4o-mini"
  );
});

test("sealed sessions round-trip and reject tampering", () => {
  const sealed = sealSession({ user: { name: "Reader" }, provider: "xai" });
  assert.equal(openSession(sealed).provider, "xai");
  assert.equal(openSession(`${sealed.slice(0, -2)}xx`), null);
  assert.equal(openSession("not-a-session"), null);
  assert.equal(openSession(""), null);
});

test("aiState reports status without exposing a key", () => {
  const state = aiState({});
  assert.equal(state.providers.length, 4);
  for (const provider of state.providers) {
    assert.equal("key" in provider, false);
    assert.equal(typeof provider.hint, "string");
    assert.equal(typeof provider.configured, "boolean");
  }
});
