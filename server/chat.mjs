// Chat with the library: retrieve the saved links that actually answer the
// question, then let a free model answer from those sources only.

import { completeChat } from "./ai.mjs";
import { conceptsOf } from "./knowledge.mjs";
import { oneLine } from "./markdown.mjs";

const STOPWORDS = new Set(
  "the a an and or but if then than that this these those for with without into about over under from to of in on at by as is are was were be been being do does did not no so such it its we you your my me our their they them he she his her can could should would may might will just also very more most much many only own same other some any what which who whom when where why how there here all each few both get got make made".split(
    " "
  )
);

const stem = (word) => {
  if (word.length <= 4) return word;
  return word.replace(/(ies|ing|ed|es|s)$/, "");
};

export function tokenize(text) {
  const words = String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.\-\s]/g, " ")
    .split(/\s+/);
  const out = new Set();
  for (const raw of words) {
    const word = raw.replace(/^[.\-]+|[.\-]+$/g, "");
    if (word.length < 3 || STOPWORDS.has(word)) continue;
    out.add(stem(word));
  }
  return [...out];
}

const FIELD_WEIGHTS = {
  title: 4,
  concepts: 3,
  tags: 2.2,
  summary: 1.6,
  keyPoints: 1.4,
  insights: 1.3,
  whereUseful: 1.2,
  connections: 0.9,
  note: 1.1,
  domain: 0.7,
};

const daysBetween = (value, now) => {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? (now - time) / 86_400_000 : 999;
};

export function rankItems(items, question, limit = 7) {
  const terms = tokenize(question);
  const phrase = String(question ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  const now = Date.now();

  const scored = items.map((item) => {
    const concepts = conceptsOf(item);
    const fields = {
      title: [item.title],
      concepts: concepts.map((concept) => `${concept.label} ${concept.id}`),
      tags: item.tags ?? [],
      summary: [item.summary],
      keyPoints: item.keyPoints ?? [],
      insights: item.insights ?? [],
      whereUseful: item.whereUseful ?? [],
      connections: (item.connections ?? []).map((entry) => `${entry.title} ${entry.why}`),
      note: [item.note],
      domain: [item.domain],
    };

    let score = 0;
    for (const [field, values] of Object.entries(fields)) {
      const tokens = new Set(tokenize(values.filter(Boolean).join(" ")));
      for (const term of terms) if (tokens.has(term)) score += FIELD_WEIGHTS[field] ?? 1;
    }
    if (phrase.length > 8 && String(item.title).toLowerCase().includes(phrase)) score += 3;
    if (score > 0 && daysBetween(item.saved, now) < 120) score += 0.4;
    return { item, score, concepts };
  });

  scored.sort(
    (a, b) => b.score - a.score || String(b.item.saved).localeCompare(String(a.item.saved))
  );
  const relevant = scored.filter((entry) => entry.score > 0);
  if (!relevant.length) {
    return items.slice(0, limit).map((item) => ({ item, score: 0, concepts: conceptsOf(item) }));
  }
  return relevant.slice(0, limit);
}

const SYSTEM = [
  "You are Shelf's librarian. You answer questions using only the numbered sources supplied — links the reader saved themselves.",
  "Cite the source number inline like [1] after each claim. Use at most three citations per paragraph.",
  "If the sources do not cover the question, say exactly what is missing and name one specific thing worth saving to fill the gap. Never invent a source.",
  "Open with the direct answer, then the evidence. 120–220 words, plain paragraphs, no headings, no bullet lists unless comparing three or more items.",
  "Where sources disagree, say so. Where one source is older than another, mention the dates if it matters.",
].join("\n");

const sourceLine = (entry, index) => {
  const item = entry.item;
  return [
    `[${index + 1}] ${item.title} — ${item.url}`,
    `Saved ${String(item.saved).slice(0, 10)} · ${item.source}${
      entry.concepts.length ? ` · concepts: ${entry.concepts.map((concept) => concept.label).join(", ")}` : ""
    }`,
    item.summary ? `Summary: ${item.summary}` : "",
    item.keyPoints?.length ? `Key points: ${item.keyPoints.join(" | ")}` : "",
    item.insights?.length ? `Insights: ${item.insights.join(" | ")}` : "",
    item.whereUseful?.length ? `Where this is useful: ${item.whereUseful.join(" | ")}` : "",
    item.note ? `Reader's own note: ${oneLine(item.note, 500)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
};

export async function askLibrary({ question, items = [], history = [], preferred = "", ai = null }) {
  const clean = String(question ?? "").trim();
  if (!clean) {
    const error = new Error("Ask a question first.");
    error.status = 400;
    throw error;
  }

  if (!items.length) {
    return {
      answer:
        "Your shelf is empty, so there is nothing to answer from yet. Save a link first — the chat reads your own notes, not the open web.",
      sources: [],
      concepts: [],
      model: "",
    };
  }

  const ranked = rankItems(items, clean, 7);
  const sources = ranked.map((entry, index) => ({
    n: index + 1,
    id: entry.item.id,
    title: entry.item.title,
    url: entry.item.url,
    saved: String(entry.item.saved).slice(0, 10),
    source: entry.item.source,
    relevance: Number(entry.score.toFixed(2)),
    concepts: entry.concepts.map((concept) => concept.label),
  }));

  const messages = [
    { role: "system", content: SYSTEM },
    ...history
      .filter((message) => message && message.role && message.content)
      .slice(-6)
      .map((message) => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: String(message.content).slice(0, 1500),
      })),
    {
      role: "user",
      content: `Sources:\n\n${ranked
        .map((entry, index) => sourceLine(entry, index))
        .join("\n\n")}\n\nQuestion: ${clean}`,
    },
  ];

  const { content, model } = await completeChat({
    messages,
    maxTokens: 1200,
    temperature: 0.3,
    preferred,
    attempts: 5,
    ai,
  });

  return {
    answer: content.trim(),
    sources,
    concepts: [
      ...new Set(ranked.flatMap((entry) => entry.concepts.map((concept) => concept.label))),
    ].slice(0, 6),
    model,
  };
}
