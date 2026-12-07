// Writes the vault back out as an OKF v0.3 bundle: typed concept documents,
// index.md files for progressive disclosure and a log.md of changes.

import { buildItemMarkdown, buildShelfMarkdown, humanize, oneLine, yamlValue } from "./markdown.mjs";

export const OKF_VERSION = "0.3";

const encodePath = (path) => path.split("/").map((part) => encodeURIComponent(part)).join("/");
export const bundleLink = (path) => `/${encodePath(path)}`;
export const conceptPath = (id) => `Knowledge/${id}.md`;
const conceptLink = (id) => bundleLink(conceptPath(id));

const frontmatter = (fields) => {
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${key}: ${yamlValue(value)}`);
  return `---\n${lines.join("\n")}\n---`;
};

const entry = (text, target, description = "") =>
  `* [${text}](${target})${description ? ` — ${description}` : ""}`;

export function buildRootIndex({ vault, knowledge, wrapups = [], generatedAt = new Date().toISOString() }) {
  const shelfLines = vault.shelves.map((shelf) => {
    const count = vault.items.filter((item) => item.shelves.includes(shelf.id)).length;
    return entry(
      shelf.name,
      bundleLink(`${shelf.id}/_shelf.md`),
      `${count} link${count === 1 ? "" : "s"}${shelf.note ? ` · ${oneLine(shelf.note, 110)}` : ""}`
    );
  });

  const conceptLines = knowledge.concepts
    .slice(0, 200)
    .map((concept) => entry(concept.label, conceptLink(concept.id), concept.description));

  const inboxCount = vault.items.filter((item) => !item.shelves.length).length;

  const wrapupLines = wrapups.map((wrapup) =>
    entry(wrapup.label, bundleLink(`Wrapups/${wrapup.id}.md`), wrapup.summary)
  );

  return `${frontmatter({
    okf_version: OKF_VERSION,
    type: "Knowledge Bundle",
    title: "Shelf — saved links and what they add up to",
    description:
      "Every saved link as a typed concept, linked to the concepts it covers. Read index.md here, then follow /Knowledge pages for themes.",
    license: "CC-BY-4.0",
    timestamp: generatedAt,
  })}

# Shelf

Saved links, the concepts they cover and the reviews that bring them back.

## Shelves
${shelfLines.join("\n") || "* No shelves yet."}

## Knowledge
${conceptLines.join("\n") || "* No concepts yet — save a link and rebuild the wiki."}

## Inbox
${inboxCount ? `* ${inboxCount} unfiled link${inboxCount === 1 ? "" : "s"} waiting for a shelf.` : "* Nothing waiting."}
${wrapupLines.length ? `\n## Reviews\n${wrapupLines.join("\n")}\n` : ""}`;
}

export function buildKnowledgeIndex(knowledge) {
  const groups = knowledge.clusters.map((cluster) => {
    const lines = cluster.concepts
      .map((id) => knowledge.concepts.find((concept) => concept.id === id))
      .filter(Boolean)
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .map((concept) => entry(concept.label, conceptLink(concept.id), concept.description));
    return `# ${cluster.label}\n${lines.join("\n")}`;
  });

  return `# Knowledge

Themes found in the links you saved. Each concept page lists the links that
cover it and the concepts it travels with.

${groups.join("\n\n") || "* No concepts yet."}
`;
}

export function buildConceptMarkdown({ concept, itemsById, generatedAt = new Date().toISOString() }) {
  const links = concept.itemIds
    .map((id) => itemsById.get(id))
    .filter(Boolean)
    .sort((a, b) => String(b.saved).localeCompare(String(a.saved)));

  const linkLines = links.map((item) =>
    entry(
      item.title,
      bundleLink(item.file),
      `saved ${String(item.saved).slice(0, 10)} · ${item.source}${item.description ? ` · ${oneLine(item.description, 110)}` : ""}`
    )
  );

  const relatedLines = concept.related.map((neighbour) =>
    entry(
      neighbour.label,
      conceptLink(neighbour.id),
      `shares ${neighbour.count} link${neighbour.count === 1 ? "" : "s"}`
    )
  );

  return `${frontmatter({
    type: "Concept",
    title: concept.label,
    description: concept.description,
    tags: ["concept", concept.id],
    timestamp: concept.lastSeen || generatedAt,
    link_count: concept.count,
    cluster: concept.clusterLabel,
  })}

# ${concept.label}

${concept.description}

## Links
${linkLines.join("\n") || "* No links yet."}

## Related concepts
${relatedLines.join("\n") || `* Nothing else has been saved under this concept yet.`}

## Working notes
- First saved ${String(concept.firstSeen).slice(0, 10)}, newest ${String(concept.lastSeen).slice(0, 10)}.
- ${concept.count === 1 ? "Only one source so far: treat this as a lead, not a topic." : `${concept.count} sources, across ${concept.shelves.length || 1} shelf${concept.shelves.length === 1 ? "" : "s"}.`}
${concept.unread ? `- ${concept.unread} of these link${concept.unread === 1 ? " has" : "s have"} never been reopened.\n` : ""}`;
}

export function buildWrapupsIndex(wrapups) {
  const lines = wrapups.map((wrapup) =>
    entry(wrapup.label, bundleLink(`Wrapups/${wrapup.id}.md`), wrapup.summary)
  );
  return `# Reviews

Weekly and monthly wrapups: what you saved, what connects and what to revisit.

${lines.join("\n") || "* No reviews written yet."}
`;
}

export function buildWrapupMarkdown(wrapup) {
  const list = (lines, empty) => (lines.length ? lines.join("\n") : `* ${empty}`);

  const saved = wrapup.saved.map((item) => entry(item.title, bundleLink(item.file), item.description));
  const connections = wrapup.connections.map(
    (entryPoint) =>
      `* **${entryPoint.newer.title}** ↔ **${entryPoint.older.title}** — both cover ${entryPoint.concepts
        .map((concept) => concept.label)
        .join(", ")}. [New link](${bundleLink(entryPoint.newer.file)}) · [Older link](${bundleLink(
        entryPoint.older.file
      )})`
  );
  const revisit = wrapup.revisit.map((entryPoint) =>
    entry(entryPoint.item.title, bundleLink(entryPoint.item.file), entryPoint.reason)
  );
  const emerging = wrapup.emerging.map(
    (concept) =>
      `* ${concept.label} — ${concept.periodCount} new, ${concept.count} total${
        concept.delta ? ` (${concept.delta > 0 ? "+" : ""}${concept.delta})` : ""
      }`
  );
  const actions = wrapup.actions.map((action) => `* **${action.title}** — ${action.detail}`);

  return `${frontmatter({
    type: "Review",
    title: wrapup.label,
    description: wrapup.summary,
    tags: ["review", wrapup.period],
    timestamp: wrapup.generatedAt,
    period: wrapup.period,
    from: wrapup.from,
    to: wrapup.to,
    saved_links: wrapup.stats.saved,
    revisited: wrapup.stats.revisited,
  })}

# ${wrapup.label}

${wrapup.narrative || wrapup.summary}

## At a glance
${
  [
    `${wrapup.stats.saved} new link${wrapup.stats.saved === 1 ? "" : "s"} saved this ${wrapup.period}`,
    `${wrapup.stats.revisited} reopened, ${wrapup.stats.unread} still unopened`,
    `${wrapup.stats.concepts} concepts, ${wrapup.stats.clusters} themes`,
  ]
    .map((line) => `- ${line}`)
    .join("\n")
}

## What you saved
${list(saved, "Nothing saved in this period.")}

## Connections you may have missed
${list(connections, "No new cross-links found this period.")}

## Worth a second look
${list(revisit, "Everything saved here has been reopened.")}

## Emerging concepts
${list(emerging, "No concept gained more than one link.")}

## Suggested next steps
${list(actions, "Save something new and the next review will have a thread to pull.")}
`;
}

export function buildBundle({ vault, knowledge, wrapups = [], generatedAt = new Date().toISOString() }) {
  const itemsById = new Map(vault.items.map((item) => [item.id, item]));
  const files = [
    { path: "index.md", content: buildRootIndex({ vault, knowledge, wrapups, generatedAt }) },
    { path: "log.md", content: "" },
    { path: "Knowledge/index.md", content: buildKnowledgeIndex(knowledge) },
  ];

  // Older notes predate typed frontmatter. Rewriting them from what was parsed
  // makes the whole folder conformant without touching anything else.
  for (const shelf of vault.shelves) {
    if (shelf.type) continue;
    files.push({
      path: `${shelf.id}/_shelf.md`,
      content: buildShelfMarkdown({
        name: shelf.name,
        color: shelf.color,
        created: String(shelf.created ?? "").replace(/^created /, "") || generatedAt.slice(0, 10),
        note: shelf.note ?? "",
      }),
    });
  }
  for (const item of vault.items) {
    if (item.type || !item.file) continue;
    const concepts = (item.concepts ?? []).length
      ? item.concepts
      : (item.topics ?? []).map((topic) => ({ id: topic, label: humanize(topic) }));
    files.push({ path: item.file, content: buildItemMarkdown({ ...item, concepts }) });
  }

  for (const concept of knowledge.concepts) {
    files.push({
      path: conceptPath(concept.id),
      content: buildConceptMarkdown({ concept, itemsById, generatedAt }),
    });
  }

  if (wrapups.length) {
    files.push({ path: "Wrapups/index.md", content: buildWrapupsIndex(wrapups) });
  }

  const logEntry = `- **Wiki rebuilt** — ${knowledge.concepts.length} concept page${
    knowledge.concepts.length === 1 ? "" : "s"
  }, ${vault.items.length} link${vault.items.length === 1 ? "" : "s"}, ${knowledge.edges.length} relationships.`;

  return { files, logEntry };
}

export function mergeLog(existing, entryText, date = new Date().toISOString().slice(0, 10)) {
  const header = "# Change log";
  const body = String(existing ?? "").trim();
  const lines = body ? body.split(/\r?\n/) : [];
  if (!lines.some((line) => /^#\s+Change log/i.test(line))) {
    lines.unshift(header, "");
  }

  const heading = `## ${date}`;
  const headingIndex = lines.findIndex((line) => line.trim() === heading);
  if (headingIndex >= 0) {
    lines.splice(headingIndex + 1, 0, entryText);
  } else if (lines[0].startsWith("#")) {
    const insertAt = lines[1] === "" ? 2 : 1;
    lines.splice(insertAt, 0, heading, entryText, "");
  } else {
    lines.unshift(heading, entryText, "");
  }

  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

export const humanizeConcept = humanize;
