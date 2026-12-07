// Notes are OKF (Open Knowledge Format v0.3) concept documents: YAML
// frontmatter with a `type`, a one-line `description`, a `resource` URI and a
// `timestamp`, plus a free-form CommonMark body. Concept IDs are the file path
// without `.md`, so every note links to its concept pages with bundle-absolute
// links (`/Knowledge/<id>.md`).

export function yamlValue(value) {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => JSON.stringify(String(entry))).join(", ")}]`;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return JSON.stringify(String(value ?? ""));
}

export const oneLine = (text, limit = 200) => {
  const flat = String(text ?? "").replace(/\s+/g, " ").trim();
  if (flat.length <= limit) return flat;
  const cut = flat.slice(0, limit);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return stop > 60 ? cut.slice(0, stop + 1) : `${cut.trimEnd()}…`;
};

export const humanize = (value) =>
  String(value ?? "")
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => (word.length <= 3 ? word.toUpperCase() : `${word[0].toUpperCase()}${word.slice(1)}`))
    .join(" ");

export const conceptLink = (id) => `/Knowledge/${encodeURIComponent(id)}.md`;

const asArray = (value) => (Array.isArray(value) ? value.map((entry) => String(entry)) : []);

const bulletSection = (heading, lines) =>
  lines.length ? `\n## ${heading}\n${lines.map((line) => `- ${line}`).join("\n")}\n` : "";

export function buildItemMarkdown(item) {
  const concepts = (Array.isArray(item.concepts) ? item.concepts : []).filter(
    (concept) => concept && (concept.id || concept.label)
  );
  const description = item.description || oneLine(item.summary, 200);

  const frontmatter = [
    "type: Link",
    `title: ${yamlValue(item.title)}`,
    `description: ${yamlValue(description)}`,
    `resource: ${yamlValue(item.url)}`,
    `tags: ${yamlValue(item.tags ?? [])}`,
    `timestamp: ${yamlValue(item.saved)}`,
    `source: ${yamlValue(item.source)}`,
    `domain: ${yamlValue(item.domain)}`,
    `saved: ${yamlValue(item.saved)}`,
    `topics: ${yamlValue(item.topics ?? [])}`,
    `concepts: ${yamlValue(concepts.map((concept) => concept.id))}`,
    item.suggestedShelf ? `suggested: ${yamlValue(item.suggestedShelf)}` : null,
    item.suggestedConfidence ? `confidence: ${Number(item.suggestedConfidence) || 0}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const conceptLines = concepts.map(
    (concept) => `[${concept.label ?? humanize(concept.id)}](${conceptLink(concept.id)})`
  );
  const connectionLines = (Array.isArray(item.connections) ? item.connections : [])
    .filter((entry) => entry && (entry.title || typeof entry === "string"))
    .map((entry) =>
      typeof entry === "string" ? entry : `**${entry.title}** — ${entry.why ?? entry.note ?? ""}`
    );

  const body = [
    `# ${item.title}`,
    "\n## What it is",
    item.summary ?? "",
    bulletSection("Key points", asArray(item.keyPoints)),
    bulletSection("Why it matters", asArray(item.insights)),
    bulletSection("Where this will be useful", asArray(item.whereUseful)),
    conceptLines.length ? `\n## Concepts\n${conceptLines.map((line) => `- ${line}`).join("\n")}\n` : "",
    connectionLines.length
      ? `\n## Connections\n${connectionLines.map((line) => `- ${line}`).join("\n")}\n`
      : "",
    "\n## My note\n",
    item.note ?? "",
    "",
  ].join("\n");

  return `---
${frontmatter}
---

${body}`.replace(/\n{3,}/g, "\n\n");
}

export function buildShelfMarkdown(shelf) {
  const description = shelf.description || oneLine(shelf.note ?? "", 160) || `${shelf.name} shelf`;
  return `---
type: Shelf
title: ${yamlValue(shelf.name)}
description: ${yamlValue(description)}
tags: ["shelf"]
timestamp: ${yamlValue(shelf.created || new Date().toISOString().slice(0, 10))}
name: ${yamlValue(shelf.name)}
color: ${yamlValue(shelf.color)}
created: ${yamlValue(shelf.created)}
note: ${yamlValue(shelf.note ?? "")}
---

# ${shelf.name}

${shelf.note ?? ""}
`;
}

// Adds OKF keys to a note that predates the typed frontmatter, leaving the body
// exactly as it is.
export function ensureOkfFrontmatter(markdown, fields) {
  const source = String(markdown ?? "");
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${key}: ${yamlValue(value)}`);

  if (!match) return `---\n${lines.join("\n")}\n---\n\n${source}`;

  const existing = match[1].split(/\r?\n/);
  const keys = new Set(
    existing.map((line) => line.slice(0, Math.max(0, line.indexOf(":"))).trim()).filter(Boolean)
  );
  const missing = lines.filter((line) => !keys.has(line.slice(0, line.indexOf(":")).trim()));
  if (!missing.length) return source;

  return `---\n${[...existing, ...missing].join("\n")}\n---\n${match[2]}`;
}

export function parseFrontmatter(markdown) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(markdown ?? "");
  if (!match) return { data: {}, body: markdown ?? "" };

  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim();
    const raw = line.slice(colon + 1).trim();
    if (!raw) {
      data[key] = "";
    } else if (raw.startsWith("[") || raw.startsWith('"')) {
      try {
        data[key] = JSON.parse(raw);
      } catch {
        data[key] = raw;
      }
    } else {
      data[key] = raw;
    }
  }

  return { data, body: match[2] };
}

function readSections(body) {
  const sections = {};
  let current = "";
  for (const line of body.split(/\r?\n/)) {
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) {
      current = heading[1].trim().toLowerCase();
      sections[current] = [];
      continue;
    }
    if (current) sections[current].push(line);
  }
  return sections;
}

const bullets = (lines) =>
  (lines ?? [])
    .map((line) => line.replace(/^\s*[-*]\s*/, "").trim())
    .filter(Boolean);

const CONCEPT_LINK = /\[([^\]]+)\]\((?:\/)?Knowledge\/([^)]+?)\.md\)/g;

function parseConceptLinks(lines) {
  const found = [];
  for (const line of lines ?? []) {
    for (const match of line.matchAll(CONCEPT_LINK)) {
      found.push({ id: decodeURIComponent(match[2]), label: match[1] });
    }
  }
  return found;
}

function parseConnections(lines) {
  return bullets(lines).map((line) => {
    const match = /^\*\*(.+?)\*\*\s*(?:[—–-]\s*)?([\s\S]*)$/.exec(line);
    return match ? { title: match[1].trim(), why: match[2].trim() } : { title: line, why: "" };
  });
}

export function parseItemMarkdown(markdown, { id, folderId, file, savedFallback } = {}) {
  const { data, body } = parseFrontmatter(markdown);
  const sections = readSections(body);
  const keyPoints = bullets(sections["key points"]);
  const summary = (sections["what it is"] ?? sections.summary ?? []).join("\n").trim();

  let concepts = parseConceptLinks(sections.concepts);
  if (!concepts.length) {
    concepts = asArray(data.concepts).map((entry) => ({ id: entry, label: humanize(entry) }));
  }

  return {
    id,
    folderId,
    file,
    type: typeof data.type === "string" ? data.type : "",
    title: typeof data.title === "string" && data.title ? data.title : "Untitled",
    url: typeof data.url === "string" ? data.url : typeof data.resource === "string" ? data.resource : "",
    description: typeof data.description === "string" ? data.description : "",
    source: typeof data.source === "string" && data.source ? data.source : "Article",
    domain: typeof data.domain === "string" ? data.domain : "",
    saved:
      typeof data.saved === "string" && data.saved
        ? data.saved
        : typeof data.timestamp === "string" && data.timestamp
          ? data.timestamp
          : savedFallback ?? new Date().toISOString(),
    topics: asArray(data.topics).length
      ? asArray(data.topics)
      : concepts.map((concept) => concept.id),
    tags: asArray(data.tags),
    concepts,
    summary,
    keyPoints,
    insights: bullets(sections["why it matters"]),
    whereUseful: bullets(sections["where this will be useful"]),
    connections: parseConnections(sections.connections),
    note: ((sections["my note"] ?? sections.note) ?? []).join("\n").trim(),
    suggestedShelf: typeof data.suggested === "string" ? data.suggested : "",
    suggestedConfidence: Number(data.confidence) || 0,
  };
}

// Keeps the reader's own note and filing decision when a link is re-read.
export function mergeItem(parsed, candidate) {
  return {
    ...parsed,
    title: candidate.title ?? parsed.title,
    url: candidate.url ?? parsed.url,
    source: candidate.source ?? parsed.source,
    domain: candidate.domain ?? parsed.domain,
    description: candidate.description ?? parsed.description,
    summary: candidate.summary ?? parsed.summary,
    keyPoints: candidate.keyPoints ?? parsed.keyPoints,
    insights: candidate.insights ?? parsed.insights,
    whereUseful: candidate.whereUseful ?? parsed.whereUseful,
    connections: candidate.connections ?? parsed.connections,
    concepts: candidate.concepts ?? parsed.concepts,
    topics: candidate.topics ?? parsed.topics,
    tags: candidate.tags ?? parsed.tags,
    note: parsed.note ?? "",
  };
}

export function parseShelfMarkdown(markdown, folderName) {
  const { data } = parseFrontmatter(markdown);
  return {
    name: typeof data.name === "string" && data.name ? data.name : folderName,
    color: typeof data.color === "string" && data.color ? data.color : "#fadd7c",
    created: typeof data.created === "string" && data.created ? data.created : "",
    note: typeof data.note === "string" ? data.note : "",
    description: typeof data.description === "string" ? data.description : "",
    type: typeof data.type === "string" ? data.type : "",
  };
}
