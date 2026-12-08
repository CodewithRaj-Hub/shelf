import test from "node:test";
import assert from "node:assert/strict";
import { preferencesKey, sanitizePreferences } from "../server/preferences.mjs";

test("a theme or provider that is not a plain slug is dropped, not stored", () => {
  assert.deepEqual(
    sanitizePreferences({
      theme: "<script>",
      provider: "OpenAI; rm -rf",
      models: { openai: "gpt-4.1" },
    }),
    { models: { openai: "gpt-4.1" } }
  );
});

test("a model choice survives, trimmed and bounded", () => {
  assert.deepEqual(
    sanitizePreferences({
      theme: "deep-tide",
      provider: "openrouter",
      models: { openrouter: "  google/gemma-4-26b-a4b-it:free  ", xai: "" },
    }),
    {
      theme: "deep-tide",
      provider: "openrouter",
      models: { openrouter: "google/gemma-4-26b-a4b-it:free" },
    }
  );
});

test("junk shapes do not throw", () => {
  assert.deepEqual(sanitizePreferences(null), {});
  assert.deepEqual(sanitizePreferences("tide"), {});
  assert.deepEqual(sanitizePreferences({ models: [] }), {});
});

test("preferences are keyed per reader: one folder, or one email", () => {
  assert.equal(preferencesKey({ mode: "local", user: { email: "" } }), "local");
  assert.equal(
    preferencesKey({ mode: "google", user: { email: "Raj.Karup93@Gmail.com" } }),
    "raj.karup93@gmail.com"
  );
  assert.equal(preferencesKey(null), "");
});
