import test from "node:test";
import assert from "node:assert/strict";
import {
  buildItemMarkdown,
  parseItemMarkdown,
  buildShelfMarkdown,
  parseShelfMarkdown,
} from "../server/markdown.mjs";

test("item markdown survives a build/parse round trip", () => {
  const markdown = buildItemMarkdown({
    title: 'Why "we" killed it: the design system',
    url: "https://example.com/article?id=1&x=2",
    source: "Article",
    domain: "example.com",
    saved: "2026-12-07T10:00:00.000Z",
    topics: ["design-tokens", "design-ops"],
    tags: ["tokens", "process"],
    summary: "First sentence.\nSecond sentence.",
    keyPoints: ["One point", "Two point", "Three point"],
    note: "Remember this for Q1.\nAsk Priya.",
  });

  const parsed = parseItemMarkdown(markdown, { id: "file-1", file: "Shelves/X/a.md" });

  assert.equal(parsed.title, 'Why "we" killed it: the design system');
  assert.equal(parsed.url, "https://example.com/article?id=1&x=2");
  assert.deepEqual(parsed.topics, ["design-tokens", "design-ops"]);
  assert.deepEqual(parsed.tags, ["tokens", "process"]);
  assert.equal(parsed.summary, "First sentence.\nSecond sentence.");
  assert.deepEqual(parsed.keyPoints, ["One point", "Two point", "Three point"]);
  assert.equal(parsed.note, "Remember this for Q1.\nAsk Priya.");
  assert.equal(parsed.id, "file-1");
});

test("empty note and missing optional fields are tolerated", () => {
  const parsed = parseItemMarkdown("---\ntitle: Bare\n---\n\n## Summary\nHi\n\n## Note\n", { id: "f" });
  assert.equal(parsed.title, "Bare");
  assert.equal(parsed.note, "");
  assert.deepEqual(parsed.keyPoints, []);
  assert.equal(parsed.source, "Article");
});

test("shelf metadata round trips", () => {
  const parsed = parseShelfMarkdown(
    buildShelfMarkdown({
      name: "Design Systems",
      color: "#faaccf",
      created: "2026-12-07",
      note: "Tokens and component APIs.",
    }),
    "Design-Systems"
  );
  assert.equal(parsed.name, "Design Systems");
  assert.equal(parsed.color, "#faaccf");
  assert.equal(parsed.created, "2026-12-07");
  assert.equal(parsed.note, "Tokens and component APIs.");
});
