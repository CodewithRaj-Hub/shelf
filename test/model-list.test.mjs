import test from "node:test";
import assert from "node:assert/strict";
import { shapeModels } from "../server/model-list.mjs";

test("openai keeps chat models and drops embeddings, audio and images", () => {
  const shaped = shapeModels("openai", {
    data: [
      { id: "gpt-4.1-mini" },
      { id: "o4-mini" },
      { id: "text-embedding-3-large" },
      { id: "whisper-1" },
      { id: "gpt-4o-audio-preview" },
      { id: "dall-e-3" },
      { id: "gpt-3.5-turbo-instruct" },
      { id: "tts-1" },
      { id: "omni-moderation-latest" },
    ],
  });
  assert.deepEqual(
    shaped.map((model) => model.id),
    ["gpt-4.1-mini", "o4-mini", "gpt-3.5-turbo-instruct"]
  );
});

test("anthropic uses the display name as the label", () => {
  const shaped = shapeModels("anthropic", {
    data: [
      { id: "claude-sonnet-4-5", display_name: "Claude Sonnet 4.5" },
      { id: "claude-haiku-4-5", display_name: "Claude Haiku 4.5" },
    ],
  });
  assert.deepEqual(shaped, [
    { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
    { id: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
  ]);
});

test("openrouter keeps its names and marks free ids", () => {
  const shaped = shapeModels("openrouter", {
    data: [
      { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Meta: Llama 3.3 70B" },
      { id: "openai/gpt-4o-mini", name: "OpenAI: GPT-4o mini" },
    ],
  });
  assert.deepEqual(shaped, [
    { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Meta: Llama 3.3 70B · free" },
    { id: "openai/gpt-4o-mini", label: "OpenAI: GPT-4o mini" },
  ]);
});

test("xai and empty payloads do not throw", () => {
  assert.deepEqual(shapeModels("xai", { data: [{ id: "grok-4" }] }), [{ id: "grok-4", label: "grok-4" }]);
  assert.deepEqual(shapeModels("openai", {}), []);
  assert.deepEqual(shapeModels("anthropic", { data: null }), []);
});
