import test from "node:test";
import assert from "node:assert/strict";
import {
  buildItemMarkdown,
  ensureOkfFrontmatter,
  mergeItem,
  parseFrontmatter,
  parseItemMarkdown,
} from "../server/markdown.mjs";
import { buildKnowledge } from "../server/knowledge.mjs";
import { buildWrapup, periodBounds } from "../server/wrapup.mjs";
import { buildBundle, buildWrapupMarkdown, mergeLog } from "../server/okf.mjs";
import { rankItems } from "../server/chat.mjs";

const shelves = [
  { id: "Shelves/AI Engineering", name: "AI Engineering", color: "#c9bcf5", type: "Shelf", note: "Retrieval." },
  { id: "Shelves/Career", name: "Career", color: "#fadd7c", type: "", note: "Scope." },
];

const items = [
  {
    id: "Shelves/AI Engineering/rag.md",
    file: "Shelves/AI Engineering/rag.md",
    title: "RAG at scale",
    url: "https://example.com/rag",
    source: "Article",
    domain: "example.com",
    saved: "2026-12-05T10:00:00.000Z",
    type: "",
    concepts: [
      { id: "rag", label: "RAG" },
      { id: "evals", label: "Evals" },
    ],
    topics: ["rag", "evals"],
    tags: ["retrieval"],
    summary: "Retrieval quality dominates answer quality. The post walks through chunking and reranking.",
    keyPoints: ["Chunk size matters less than overlap", "Rerank before generating"],
    insights: ["Eval retrieval separately from generation"],
    whereUseful: ["Designing a search-backed assistant"],
    connections: [],
    note: "",
    shelves: ["Shelves/AI Engineering"],
  },
  {
    id: "Shelves/Career/evals-career.md",
    file: "Shelves/Career/evals-career.md",
    title: "Eval driven development",
    url: "https://example.com/evals",
    source: "GitHub",
    domain: "github.com",
    saved: "2026-11-01T10:00:00.000Z",
    type: "Link",
    concepts: [{ id: "evals", label: "Evals" }],
    topics: ["evals"],
    tags: [],
    summary: "Ship only what you can measure. Evals as a career lever.",
    keyPoints: [],
    insights: [],
    whereUseful: [],
    connections: [],
    note: "Ask about this in the next 1:1.",
    shelves: ["Shelves/Career"],
  },
  {
    id: "Inbox/agents.md",
    file: "Inbox/agents.md",
    title: "Agent loops in production",
    url: "https://example.com/agents",
    source: "Article",
    domain: "example.com",
    saved: "2026-10-10T10:00:00.000Z",
    type: "Link",
    concepts: [
      { id: "agents", label: "Agents" },
      { id: "rag", label: "RAG" },
    ],
    topics: ["agents", "rag"],
    tags: [],
    summary: "Agent loops fail on state, not on models.",
    keyPoints: [],
    insights: [],
    whereUseful: [],
    connections: [],
    note: "",
    shelves: [],
  },
];

test("notes carry OKF frontmatter with a type and a description", () => {
  const markdown = buildItemMarkdown(items[0]);
  const { data } = parseFrontmatter(markdown);
  assert.equal(data.type, "Link");
  assert.equal(data.resource, "https://example.com/rag");
  assert.equal(data.timestamp, "2026-12-05T10:00:00.000Z");
  assert.match(data.description, /Retrieval quality/);
  assert.deepEqual(data.concepts, ["rag", "evals"]);
});

test("rich sections survive a build/parse round trip", () => {
  const parsed = parseItemMarkdown(buildItemMarkdown(items[0]), { id: items[0].id });
  assert.deepEqual(parsed.concepts, [
    { id: "rag", label: "RAG" },
    { id: "evals", label: "Evals" },
  ]);
  assert.equal(parsed.insights[0], "Eval retrieval separately from generation");
  assert.equal(parsed.whereUseful[0], "Designing a search-backed assistant");
  assert.equal(parsed.keyPoints.length, 2);
});

test("legacy notes can be given a type without touching their body", () => {
  const old = "---\ntitle: Old note\n---\n\n## Summary\nStill here.\n";
  const typed = ensureOkfFrontmatter(old, { type: "Link", description: "Legacy." });
  const { data, body } = parseFrontmatter(typed);
  assert.equal(data.type, "Link");
  assert.equal(data.title, "Old note");
  assert.match(body, /Still here/);
  assert.equal(ensureOkfFrontmatter(typed, { type: "Link" }), typed);
});

test("re-reading a link replaces the note but keeps the reader's own note", () => {
  const parsed = parseItemMarkdown(buildItemMarkdown({ ...items[0], note: "Mine." }), {
    id: items[0].id,
  });
  const merged = mergeItem(parsed, {
    title: "RAG at scale, revisited",
    summary: "A sharper summary.",
    keyPoints: ["One"],
    insights: ["Two"],
    whereUseful: ["Three"],
    connections: [],
    concepts: [{ id: "rag", label: "RAG" }],
    topics: ["rag"],
    tags: ["retrieval"],
  });
  assert.equal(merged.title, "RAG at scale, revisited");
  assert.equal(merged.summary, "A sharper summary.");
  assert.equal(merged.whereUseful[0], "Three");
  assert.equal(merged.note, "Mine.");
});

test("the knowledge layer clusters concepts and explains itself", () => {
  const knowledge = buildKnowledge({ items, shelves, activity: { [items[0].id]: { opens: 2 } } });
  assert.equal(knowledge.stats.links, 3);
  assert.equal(knowledge.stats.concepts, 3);
  assert.ok(knowledge.edges.some((edge) => edge.kind === "covers"));
  assert.ok(knowledge.edges.some((edge) => edge.kind === "co-occurs"));
  assert.ok(knowledge.insights.length >= 2);
  assert.ok(knowledge.insights.every((insight) => insight.headline && insight.detail));
  const rag = knowledge.concepts.find((concept) => concept.id === "rag");
  assert.equal(rag.count, 2);
  assert.ok(rag.itemIds.includes(items[0].id));
  assert.ok(knowledge.clusters.length >= 1);
});

test("wrapups keep the current period and pull back unopened links", () => {
  const now = new Date("2026-12-07T12:00:00.000Z");
  const bounds = periodBounds("week", 0, now);
  assert.equal(bounds.from, "2026-12-07");
  assert.equal(bounds.to, "2026-12-13");
  assert.match(bounds.id, /^2026-W\d{2}$/);

  const knowledge = buildKnowledge({ items, shelves, activity: {} });
  const wrapup = buildWrapup({ items, period: "week", offset: 0, activity: {}, knowledge, now });
  assert.equal(wrapup.stats.saved, 0);
  assert.ok(wrapup.revisit.length >= 1);
  assert.ok(wrapup.revisit[0].reason.length > 10);
  assert.ok(wrapup.actions.length >= 1);

  const earlier = buildWrapup({ items, period: "week", offset: -1, activity: {}, knowledge, now });
  assert.equal(earlier.stats.saved, 1);
  assert.equal(earlier.saved[0].title, "RAG at scale");
});

test("the bundle is OKF-conformant: every concept document has a type", () => {
  const knowledge = buildKnowledge({ items, shelves, activity: {} });
  const wrapup = buildWrapup({
    items,
    period: "week",
    offset: 0,
    activity: {},
    knowledge,
    now: new Date("2026-12-07T12:00:00.000Z"),
  });
  const { files, logEntry } = buildBundle({
    vault: { shelves, items },
    knowledge,
    wrapups: [{ id: wrapup.id, label: wrapup.label, summary: wrapup.summary }],
    generatedAt: "2026-12-07T12:00:00.000Z",
  });

  const root = files.find((file) => file.path === "index.md");
  assert.equal(parseFrontmatter(root.content).data.okf_version, "0.3");

  for (const file of files) {
    if (/index\.md$/.test(file.path) && file.path !== "index.md") {
      assert.doesNotMatch(file.content, /^---/, `${file.path} is an index and takes no frontmatter`);
      continue;
    }
    if (file.path === "log.md") {
      assert.equal(file.content, "", "log.md is filled by the writer's merge");
      continue;
    }
    const { data } = parseFrontmatter(file.content);
    assert.ok(data.type, `${file.path} needs a type`);
  }

  // Legacy notes and shelves get rewritten, typed, with their body intact.
  const legacy = files.find((file) => file.path === items[0].file);
  assert.ok(legacy, "the untyped note is normalized");
  assert.equal(parseFrontmatter(legacy.content).data.type, "Link");

  const wrapupMarkdown = buildWrapupMarkdown(wrapup);
  assert.equal(parseFrontmatter(wrapupMarkdown).data.type, "Review");
  assert.match(wrapupMarkdown, /Worth a second look/);

  assert.match(mergeLog("", logEntry), /## \d{4}-\d{2}-\d{2}/);
});

test("chat retrieval prefers the link that actually covers the question", () => {
  const ranked = rankItems(items, "what did I save about evals?");
  assert.ok(ranked.length >= 2);
  assert.ok(ranked.slice(0, 2).every((entry) => entry.score > 0));
  const agents = rankItems(items, "agent loops state").at(0);
  assert.equal(agents.item.id, "Inbox/agents.md");
});
