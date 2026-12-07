// The providers Shelf can talk to with the user's own key. Each provider has a
// transport ("openai" chat completions or "anthropic" messages), a key variable
// and a short list of suggested model ids. Suggested ids are only suggestions:
// the settings screen accepts any id the provider knows, so a new model does not
// need a release of this app.

export const PROVIDERS = [
  {
    id: "openrouter",
    label: "OpenRouter",
    kind: "openai",
    base: "https://openrouter.ai/api/v1",
    keyEnv: "OPENROUTER_API_KEY",
    keysUrl: "https://openrouter.ai/keys",
    blurb:
      "One key for most models. The free tier shares a small quota, which is why so many free calls fail.",
    models: [
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B · free" },
      { id: "deepseek/deepseek-chat-v3-0324:free", label: "DeepSeek V3 · free" },
      { id: "qwen/qwen-2.5-72b-instruct:free", label: "Qwen 2.5 72B · free" },
      { id: "openai/gpt-4o-mini", label: "GPT-4o mini · paid" },
      { id: "anthropic/claude-sonnet-4.5", label: "Claude Sonnet 4.5 · paid" },
    ],
  },
  {
    id: "openai",
    label: "OpenAI",
    kind: "openai",
    base: "https://api.openai.com/v1",
    keyEnv: "OPENAI_API_KEY",
    keysUrl: "https://platform.openai.com/api-keys",
    blurb: "Your own OpenAI key. Paid per token on your account, and much steadier than free tiers.",
    models: [
      { id: "gpt-4.1-mini", label: "GPT-4.1 mini" },
      { id: "gpt-4.1", label: "GPT-4.1" },
      { id: "gpt-4o-mini", label: "GPT-4o mini" },
      { id: "o4-mini", label: "o4-mini" },
    ],
  },
  {
    id: "anthropic",
    label: "Anthropic",
    kind: "anthropic",
    base: "https://api.anthropic.com",
    keyEnv: "ANTHROPIC_API_KEY",
    keysUrl: "https://console.anthropic.com/settings/keys",
    blurb: "Claude models. Long summaries and careful reading are what these are good at.",
    models: [
      { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
      { id: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
      { id: "claude-opus-4-1", label: "Claude Opus 4.1" },
      { id: "claude-3-5-sonnet-latest", label: "Claude 3.5 Sonnet" },
    ],
  },
  {
    id: "xai",
    label: "xAI",
    kind: "openai",
    base: "https://api.x.ai/v1",
    keyEnv: "XAI_API_KEY",
    keysUrl: "https://console.x.ai",
    blurb: "Grok models through the OpenAI-compatible xAI API.",
    models: [
      { id: "grok-4", label: "Grok 4" },
      { id: "grok-3", label: "Grok 3" },
      { id: "grok-3-mini", label: "Grok 3 mini" },
    ],
  },
];

export const DEFAULT_PROVIDER = "openrouter";

export const providerById = (id) =>
  PROVIDERS.find((provider) => provider.id === id) ?? null;

export const defaultModel = (providerId) => {
  const provider = providerById(providerId) ?? PROVIDERS[0];
  return provider.models[0]?.id ?? "";
};

export const isFreeModelId = (id) => String(id ?? "").endsWith(":free");

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
