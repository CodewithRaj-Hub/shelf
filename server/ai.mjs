import { lookup } from "node:dns/promises";
import { config, openrouterConfigured } from "./env.mjs";
import { humanize, oneLine } from "./markdown.mjs";
import { isProxyActive, networkFetch } from "./net.mjs";
import { defaultModel, isFreeModelId, sleep } from "./providers.mjs";

const PREFERRED_FREE_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemini-2.0-flash-exp:free",
  "deepseek/deepseek-chat-v3-0324:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "mistralai/mistral-small-3.2-24b-instruct:free",
  "microsoft/phi-4-reasoning:free",
];

const blockedHosts = new Set([
  "localhost",
  "localhost.localdomain",
  "0.0.0.0",
  "127.0.0.1",
  "::1",
  "[::1]",
  "metadata.google.internal",
  "169.254.169.254",
]);

export function assertSafeUrl(value) {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    const error = new Error("That does not look like a URL.");
    error.status = 400;
    throw error;
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    const error = new Error("Only http and https links can be saved.");
    error.status = 400;
    throw error;
  }
  const host = url.hostname.toLowerCase();
  if (blockedHosts.has(host) || host.endsWith(".localhost") || host.endsWith(".local")) {
    const error = new Error("Local and private addresses are not allowed.");
    error.status = 400;
    throw error;
  }
  if (isPrivateAddress(host)) {
    const error = new Error("Local and private addresses are not allowed.");
    error.status = 400;
    throw error;
  }
  return url.toString();
}

export function isPrivateAddress(address) {
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (address.includes(":")) {
    const value = address.replace(/^\[|\]$/g, "").toLowerCase();
    if (value === "::1" || value === "::") return true;
    if (value.startsWith("fe80") || value.startsWith("fc") || value.startsWith("fd")) return true;
    if (value.startsWith("::ffff:")) return isPrivateAddress(value.replace("::ffff:", ""));
  }
  return false;
}

async function assertResolvable(value) {
  const url = new URL(value);
  let records;
  try {
    records = await lookup(url.hostname, { all: true });
  } catch (cause) {
    // Behind a company proxy the name is resolved by the proxy, not by us.
    if (await isProxyActive()) return;
    const error = new Error(`Could not resolve ${url.hostname}.`);
    error.status = 400;
    error.cause = cause;
    throw error;
  }
  if (!records.length || records.some((record) => isPrivateAddress(record.address))) {
    const error = new Error("Local and private addresses are not allowed.");
    error.status = 400;
    throw error;
  }
}

const decodeEntities = (value) =>
  value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

export function extractPage(html) {
  const meta = (pattern) => {
    const match = pattern.exec(html);
    return match ? decodeEntities(match[1].trim()) : "";
  };

  const title =
    meta(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i) ||
    meta(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["']/i) ||
    meta(/<title[^>]*>([\s\S]*?)<\/title>/i);

  const description =
    meta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) ||
    meta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);

  const siteName = meta(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']*)["']/i);

  const jsonLd = (() => {
    const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
    for (const block of blocks) {
      try {
        const parsed = JSON.parse(block[1]);
        const first = Array.isArray(parsed) ? parsed[0] : parsed;
        if (first && (first.headline || first.description)) {
          return {
            headline: String(first.headline ?? "").trim(),
            description: String(first.description ?? "").trim(),
          };
        }
      } catch {
        /* ignore malformed structured data */
      }
    }
    return null;
  })();

  const text = decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<\/(p|div|li|h[1-6]|section|article|br)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim()
    .slice(0, 24_000);

  return {
    title: title || jsonLd?.headline || "",
    description: description || jsonLd?.description || "",
    siteName,
    text,
    thin: text.length < 200,
  };
}

async function fetchPage(target) {
  let current = target;
  for (let hop = 0; hop < 4; hop += 1) {
    await assertResolvable(current);
    let response;
    try {
      response = await networkFetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
        headers: {
          "user-agent": "Shelf/0.3 (+local bookmark shelf)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "en",
        },
      });
    } catch (cause) {
      const error = new Error(cause.message || "Could not fetch that page.");
      error.status = 502;
      error.cause = cause;
      throw error;
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) break;
      current = new URL(location, current).toString();
      continue;
    }

    if (!response.ok) {
      const error = new Error(`That page answered ${response.status}.`);
      error.status = 502;
      throw error;
    }

    const declared = Number(response.headers.get("content-length") ?? 0);
    if (declared > 3_000_000) {
      const error = new Error("That page is too large to analyse.");
      error.status = 413;
      throw error;
    }
    const html = await response.text();
    return { html: html.slice(0, 400_000), finalUrl: current };
  }
  const error = new Error("Too many redirects.");
  error.status = 502;
  throw error;
}

export function isFreeModel(model) {
  const id = String(model?.id ?? "");
  if (!id.endsWith(":free")) return false;
  const pricing = model?.pricing ?? {};
  const zero = (value) => value === undefined || Number(value) === 0;
  return zero(pricing.prompt) && zero(pricing.completion);
}

export function pickModel(models, ...preferred) {
  const isUsable = (id) => models.some((model) => model.id === id);
  for (const id of preferred) {
    if (id && isUsable(id)) return id;
  }
  for (const id of PREFERRED_FREE_MODELS) {
    if (isUsable(id)) return id;
  }
  return models[0]?.id ?? "";
}

let modelCache = { at: 0, models: [] };

export async function fetchFreeModels() {
  if (!openrouterConfigured()) {
    const error = new Error("OpenRouter is not configured on this server.");
    error.status = 501;
    error.code = "openrouter_not_configured";
    throw error;
  }
  if (modelCache.at && Date.now() - modelCache.at < 10 * 60 * 1000) return modelCache.models;

  const response = await networkFetch(`${config.openrouter.base}/models`, {
    headers: { authorization: `Bearer ${config.openrouter.key}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const error = new Error(`OpenRouter model list failed (${response.status}).`);
    error.status = 502;
    throw error;
  }
  const payload = await response.json();
  const models = (payload.data ?? [])
    .filter(isFreeModel)
    .map((model) => ({
      id: model.id,
      name: model.name ?? model.id,
      context: model.context_length ?? 0,
    }))
    .sort((a, b) => {
      const rankA = PREFERRED_FREE_MODELS.indexOf(a.id);
      const rankB = PREFERRED_FREE_MODELS.indexOf(b.id);
      if (rankA !== rankB) return (rankA < 0 ? 999 : rankA) - (rankB < 0 ? 999 : rankB);
      return a.name.localeCompare(b.name);
    });

  modelCache = { at: Date.now(), models };
  return models;
}

export async function resolveModel(preferred) {
  const models = await fetchFreeModels();
  const picked = pickModel(models, preferred, config.openrouter.model);
  if (!picked) {
    const error = new Error("No free OpenRouter model is available right now.");
    error.status = 502;
    throw error;
  }
  return picked;
}

// Closes a JSON object that the model ran out of tokens in the middle of, so a
// truncated answer still yields a title and shelf instead of nothing.
function repairJson(text) {
  const stack = [];
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === '"') inString = !inString;
    else if (!inString && (char === "{" || char === "[")) stack.push(char);
    else if (!inString && (char === "}" || char === "]")) stack.pop();
  }
  let repaired = text;
  if (inString) repaired += '"';
  repaired = repaired.replace(/[,\s]+$/, "");
  while (stack.length) repaired += stack.pop() === "{" ? "}" : "]";
  return repaired;
}

function parseJsonLoose(content) {
  const cleaned = String(content)
    .replace(/```json/gi, "```")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  if (start < 0) return null;
  const body = cleaned.slice(start);
  const whole = body.slice(0, body.lastIndexOf("}") + 1);
  for (const attempt of [whole, body, repairJson(body)]) {
    if (!attempt) continue;
    try {
      return JSON.parse(attempt);
    } catch {
      /* try the next, more forgiving shape */
    }
  }
  return null;
}

const slugList = (value, limit) =>
  (Array.isArray(value) ? value : [])
    .map((entry) =>
      String(entry)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    )
    .filter(Boolean)
    .slice(0, limit);

export function detectSource(hostname) {
  const host = hostname.replace(/^www\./, "").toLowerCase();
  if (host === "github.com") return "GitHub";
  if (host === "arxiv.org" || host.endsWith(".arxiv.org")) return "arXiv";
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) return "LinkedIn";
  if (host === "youtube.com" || host === "youtu.be") return "YouTube";
  return "Article";
}

const NO_KEY_MESSAGE =
  "No AI key yet. Open Settings → Models and paste an OpenRouter, OpenAI, Anthropic or xAI key — or set one in .env and restart.";

// Turns a provider's HTTP failure into something the reader can act on, instead
// of a bare status code next to a wall of provider JSON.
function providerError(ai, status, detail) {
  const snippet = String(detail ?? "").replace(/\s+/g, " ").slice(0, 180);
  let message;
  if (status === 401 || status === 403) {
    message = `${ai.label} rejected that API key. Check it in Settings → Models.`;
  } else if (status === 402) {
    message = `${ai.label} says this account has no credit for ${ai.model}. Top up, or pick another model.`;
  } else if (status === 404) {
    message = `${ai.label} does not know the model “${ai.model}”. Pick another model id in Settings → Models.`;
  } else if (status === 429) {
    message = ai.freeOnly
      ? `OpenRouter is rate-limiting free models (429). The free pool is shared and often empty — paste your own key in Settings → Models for steady calls.`
      : `${ai.label} is rate-limiting ${ai.model} (429). Wait a moment, or pick a smaller model.`;
  } else if (status >= 500) {
    message = `${ai.label} had a server error (${status}). Try again in a moment.`;
  } else {
    message = `${ai.label} refused the request (${status}). ${snippet}`;
  }
  const error = new Error(message);
  error.status = 502;
  error.code = `ai_${status}`;
  return error;
}

const textOf = (content) =>
  Array.isArray(content)
    ? content
        .filter((part) => part?.type === "text" || typeof part === "string")
        .map((part) => (typeof part === "string" ? part : part.text))
        .join("\n")
    : String(content ?? "");

// One request to one provider. OpenRouter, OpenAI and xAI speak the same chat
// completions dialect; Anthropic has its own messages endpoint.
async function callProvider({ ai, model, messages, maxTokens, temperature, json }) {
  const timeout = AbortSignal.timeout(75_000);

  if (ai.kind === "anthropic") {
    const system = messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n");
    const body = {
      model,
      max_tokens: maxTokens,
      temperature,
      ...(system
        ? { system: json ? `${system}\n\nReply with one JSON object and nothing else.` : system }
        : {}),
      messages: messages
        .filter((message) => message.role !== "system")
        .map((message) => ({
          role: message.role === "assistant" ? "assistant" : "user",
          content: message.content,
        })),
    };
    const response = await networkFetch(`${ai.base}/v1/messages`, {
      method: "POST",
      signal: timeout,
      headers: {
        "x-api-key": ai.key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw providerError(ai, response.status, await response.text());
    const payload = await response.json();
    if (payload?.error) {
      const error = new Error(`${ai.label}: ${String(payload.error.message ?? payload.error)}`);
      error.status = 502;
      throw error;
    }
    const content = textOf(payload.content).trim();
    if (!content) {
      const error = new Error(`${ai.label} returned an empty answer. Try another model.`);
      error.status = 502;
      throw error;
    }
    return content;
  }

  const reasoning = /^(o[134]|gpt-5)/i.test(model);
  const build = (withJson) => {
    const body = { model, messages, max_tokens: maxTokens };
    if (!reasoning) body.temperature = temperature;
    if (reasoning) {
      delete body.max_tokens;
      body.max_completion_tokens = maxTokens;
    }
    if (withJson) body.response_format = { type: "json_object" };
    return body;
  };

  const headers = { authorization: `Bearer ${ai.key}`, "content-type": "application/json" };
  if (ai.provider === "openrouter") {
    headers["http-referer"] = config.google.redirectUri || "http://localhost:5180";
    headers["x-title"] = "Shelf";
  }
  const endpoint = `${ai.base}/chat/completions`;

  let response = await networkFetch(endpoint, {
    method: "POST",
    signal: timeout,
    headers,
    body: JSON.stringify(build(json)),
  });
  // Not every model supports forced JSON mode; ask again without it rather than
  // failing the whole capture.
  if (!response.ok && json && response.status === 400) {
    await response.text();
    response = await networkFetch(endpoint, {
      method: "POST",
      signal: timeout,
      headers,
      body: JSON.stringify(build(false)),
    });
  }
  if (!response.ok) throw providerError(ai, response.status, await response.text());

  const payload = await response.json();
  if (payload?.error && !payload?.choices?.length) {
    const error = new Error(
      `${ai.label} could not answer: ${String(payload.error.message ?? payload.error).slice(0, 160)}`
    );
    error.status = 502;
    throw error;
  }
  const content = textOf(payload.choices?.[0]?.message?.content).trim();
  if (!content) {
    const error = new Error(`${ai.label} returned an empty answer. Try another model.`);
    error.status = 502;
    throw error;
  }
  return content;
}

// One place for every model call. A BYOK selection is used as-is. Only when the
// key comes from the server environment (OpenRouter, free-only) does the call
// walk across free models, because that pool is shared and rate-limited.
export async function completeChat({
  messages,
  maxTokens = 1600,
  json = false,
  temperature = 0.2,
  preferred = "",
  attempts = 3,
  ai = null,
}) {
  if (!ai?.key) {
    const error = new Error(NO_KEY_MESSAGE);
    error.status = 501;
    error.code = "no_ai_key";
    throw error;
  }

  if (!ai.freeOnly) {
    const model = ai.model || defaultModel(ai.provider);
    let lastFailure = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const content = await callProvider({
          ai,
          model,
          messages,
          maxTokens,
          temperature,
          json,
        });
        return { content, model, parsed: json ? parseJsonLoose(content) : null };
      } catch (error) {
        lastFailure = error;
        const retryable = error.status === 502 && /429|500|502|503/.test(error.code ?? "");
        if (!retryable || attempt === 1) break;
        await sleep(800);
      }
    }
    throw lastFailure ?? Object.assign(new Error("That model did not answer."), { status: 502 });
  }

  let models = [];
  try {
    models = await fetchFreeModels();
  } catch {
    models = [];
  }
  const usable = models.map((model) => model.id).filter((id) => isFreeModelId(id));
  const first = pickModel(models, ai.model, preferred, config.openrouter.model);
  const queue = [first, ...usable.filter((id) => id !== first)].filter(Boolean).slice(0, Math.max(1, attempts));
  if (!queue.length) {
    const error = new Error(
      "No free OpenRouter model is available right now. Paste your own provider key in Settings → Models to stop depending on the free pool."
    );
    error.status = 502;
    throw error;
  }

  let lastFailure = null;
  for (const model of queue) {
    try {
      const content = await callProvider({ ai, model, messages, maxTokens, temperature, json });
      return { content, model, parsed: json ? parseJsonLoose(content) : null };
    } catch (error) {
      lastFailure = error;
      if (error.status !== 502 || !/429|500|502|503/.test(error.code ?? "")) throw error;
    }
  }
  throw lastFailure ?? Object.assign(new Error("No free model answered."), { status: 502 });
}

function parseConcepts(value, fallbackTopics) {
  const raw = Array.isArray(value) ? value : [];
  const seen = new Set();
  const concepts = [];
  for (const entry of raw) {
    const label = String(
      typeof entry === "string" ? entry : entry?.label ?? entry?.id ?? ""
    ).trim();
    const id = String(typeof entry === "object" ? entry?.id ?? entry?.label ?? "" : entry)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    concepts.push({ id, label: label || humanize(id) });
  }
  if (concepts.length) return concepts.slice(0, 6);
  return (Array.isArray(fallbackTopics) ? fallbackTopics : [])
    .map((topic) => {
      const id = String(topic).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      return id ? { id, label: humanize(id) } : null;
    })
    .filter(Boolean)
    .slice(0, 4);
}

export async function analyzeLink({ url, text, shelves, library = [], ai = null }) {
  const safeUrl = assertSafeUrl(url);
  let page = { title: "", description: "", siteName: "", text: "", thin: true };
  let finalUrl = safeUrl;

  if (text && text.trim().length > 80) {
    page = { ...page, text: text.slice(0, 24_000), thin: false };
  } else {
    const fetched = await fetchPage(safeUrl);
    finalUrl = fetched.finalUrl;
    page = extractPage(fetched.html);
  }

  const parsedUrl = new URL(finalUrl);
  const shelfNames = shelves.map((shelf) => shelf.name);
  const libraryLines = library
    .slice(0, 40)
    .map((item) => `- ${item.title} [${item.concepts.map((concept) => concept.label).join(", ")}]`);

  const system = [
    "You write notes for a personal knowledge library. The reader saved this link months ago and will read your note to decide whether it is worth reopening, so write for that moment.",
    "Answer with ONE JSON object, no markdown, no prose outside it.",
    "Schema:",
    JSON.stringify(
      {
        title: "string",
        summary:
          "string, 4-6 sentences: what this page is, who wrote it for, its central argument or method, and what is genuinely new or useful. Substance only.",
        keyPoints: ["string, 5-7 specific claims, numbers, steps or findings, each under 200 chars"],
        insights: [
          "string, 2-4 implications: what a reader who builds or works in this area should take away, or what this changes",
        ],
        whereUseful: [
          "string, 2-3 concrete situations, projects or decisions where this link should be reopened",
        ],
        concepts: ["string, 3-6 lowercase kebab-case ideas covered, e.g. retrieval-augmented-generation"],
        connections: [{ title: "exact title from LIBRARY", why: "string, one clause" }],
        tags: ["string, 3-5 lowercase slugs"],
        topics: ["string, 2-4 lowercase kebab-case"],
        shelf: "one of the shelf names, or Inbox",
        confidence: "number 0-100",
      },
      null,
      0
    ),
    "Ignore navigation, cookie banners, 'skip to content', sign-in prompts and menus. Never invent facts that are not in the content.",
    "If the content is thin (login wall, script-only shell), say so plainly in the summary and leave insights/whereUseful short rather than guessing.",
    "connections: use at most 2 titles from LIBRARY only. If nothing genuinely connects, return an empty list.",
  ].join("\n");

  const user = [
    `URL: ${finalUrl}`,
    `Page title: ${page.title || "(none)"}`,
    `Site: ${page.siteName || parsedUrl.hostname}`,
    `Description: ${page.description || "(none)"}`,
    `Shelves: ${shelfNames.length ? shelfNames.join(", ") : "(none yet)"}`,
    libraryLines.length ? `LIBRARY (already saved):\n${libraryLines.join("\n")}` : "LIBRARY: (empty)",
    "",
    "Content:",
    page.text || "(no readable text)",
  ].join("\n");

  const { parsed, model } = await completeChat({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    maxTokens: 2800,
    json: true,
    temperature: 0.25,
    ai,
  });

  const parsedUrlFinal = new URL(finalUrl);
  const fallbackTitle =
    page.title || page.siteName || parsedUrlFinal.hostname.replace(/^www\./, "") || "Untitled link";
  const summary =
    (typeof parsed?.summary === "string" && parsed.summary.trim()) ||
    page.description ||
    page.text.slice(0, 300) ||
    "No summary could be written for this link yet.";
  const keyPoints = Array.isArray(parsed?.keyPoints)
    ? parsed.keyPoints.map((point) => String(point).trim()).filter(Boolean).slice(0, 7)
    : page.text
      ? page.text
          .split(/(?<=\.)\s+/)
          .slice(0, 4)
          .map((sentence) => sentence.trim().slice(0, 180))
      : [];
  const insights = Array.isArray(parsed?.insights)
    ? parsed.insights.map((point) => String(point).trim()).filter(Boolean).slice(0, 4)
    : [];
  const whereUseful = Array.isArray(parsed?.whereUseful)
    ? parsed.whereUseful.map((point) => String(point).trim()).filter(Boolean).slice(0, 3)
    : [];
  const concepts = parseConcepts(parsed?.concepts, parsed?.topics);

  const libraryTitles = new Map(library.map((item) => [item.title.toLowerCase(), item]));
  const connections = (Array.isArray(parsed?.connections) ? parsed.connections : [])
    .map((entry) => {
      const title = String(entry?.title ?? "").trim();
      const known = libraryTitles.get(title.toLowerCase());
      return title ? { title, why: String(entry?.why ?? "").trim(), known: Boolean(known) } : null;
    })
    .filter(Boolean)
    .slice(0, 2);

  const shelfName = String(parsed?.shelf ?? "").toLowerCase();
  const matched =
    shelves.find((shelf) => shelf.name.toLowerCase() === shelfName) ??
    shelves.find((shelf) => shelfName && shelf.name.toLowerCase().includes(shelfName)) ??
    shelves.find((shelf) => shelfName && shelfName.includes(shelf.name.toLowerCase())) ??
    null;

  const confidence = Math.max(
    0,
    Math.min(100, Math.round(Number(parsed?.confidence) || (matched ? 55 : 0)))
  );

  return {
    title: String(parsed?.title ?? fallbackTitle).trim().slice(0, 200) || fallbackTitle,
    url: finalUrl,
    domain: parsedUrlFinal.hostname.replace(/^www\./, ""),
    source: detectSource(parsedUrlFinal.hostname),
    description: oneLine(summary, 200),
    summary: summary.trim().slice(0, 1600),
    keyPoints,
    insights,
    whereUseful,
    connections,
    concepts,
    tags: slugList(parsed?.tags, 5),
    topics: concepts.map((concept) => concept.id),
    shelfId: matched?.id ?? "",
    shelfName: matched?.name ?? "",
    confidence,
    thin: page.text.length < 200,
    model,
  };
}
