import test from "node:test";
import assert from "node:assert/strict";
import { assertSafeUrl, extractPage, isFreeModel, pickModel } from "../server/ai.mjs";

test("only models with a :free id and zero pricing are accepted", () => {
  assert.equal(
    isFreeModel({ id: "meta-llama/llama-3.3-70b-instruct:free", pricing: { prompt: "0", completion: "0" } }),
    true
  );
  assert.equal(
    isFreeModel({ id: "openai/gpt-4o", pricing: { prompt: "0.000005", completion: "0.000015" } }),
    false
  );
  assert.equal(
    isFreeModel({ id: "paid/thing:free", pricing: { prompt: "0.1", completion: "0.1" } }),
    false
  );
  assert.equal(isFreeModel({ id: "x:free", pricing: {} }), true);
});

test("model picking prefers the curated free list and ignores unavailable ids", () => {
  const models = [
    { id: "some/other:free", name: "Other" },
    { id: "google/gemini-2.0-flash-exp:free", name: "Gemini" },
    { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama" },
  ];
  assert.equal(pickModel(models, "not/installed:free"), "meta-llama/llama-3.3-70b-instruct:free");
  assert.equal(pickModel(models, "some/other:free"), "some/other:free");
  assert.equal(pickModel([], ""), "");
});

test("the URL guard rejects local and non-http targets", () => {
  assert.throws(() => assertSafeUrl("file:///etc/passwd"));
  assert.throws(() => assertSafeUrl("http://127.0.0.1:8080/admin"));
  assert.throws(() => assertSafeUrl("http://localhost:3000"));
  assert.throws(() => assertSafeUrl("http://192.168.1.4/"));
  assert.throws(() => assertSafeUrl("not a url"));
  assert.equal(assertSafeUrl("https://example.com/a?b=1"), "https://example.com/a?b=1");
});

test("page extraction pulls metadata and readable text", () => {
  const html = `<html><head>
    <title>Fallback title</title>
    <meta property="og:title" content="Real &amp; title" />
    <meta property="og:description" content="A short description" />
    <meta property="og:site_name" content="Example" />
    <script>var hidden = "do not read";</script>
    <style>.x{color:red}</style>
  </head><body><h1>Heading</h1><p>First paragraph.</p><p>Second paragraph.</p></body></html>`;

  const page = extractPage(html);
  assert.equal(page.title, "Real & title");
  assert.equal(page.description, "A short description");
  assert.equal(page.siteName, "Example");
  assert.match(page.text, /First paragraph/);
  assert.doesNotMatch(page.text, /do not read/);
  assert.equal(page.thin, true);
});
