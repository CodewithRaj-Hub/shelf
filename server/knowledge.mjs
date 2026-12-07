// The knowledge layer: turns saved links into a weighted graph of concepts and
// links, then reads that graph back as statistics and plain-language insights.
// Everything here is deterministic so the same library always produces the same
// graph, clusters and insights.

import { humanize, oneLine } from "./markdown.mjs";

const SOURCE_COLORS = {
  arXiv: "#fa9387",
  GitHub: "#c9f07a",
  LinkedIn: "#7cdbe4",
  Article: "#fadd7c",
  YouTube: "#fab775",
};

const CLUSTER_COLORS = [
  "#c9bcf5",
  "#8be4b6",
  "#fadd7c",
  "#faaccf",
  "#8196f5",
  "#fab775",
  "#7cdbe4",
  "#e788f5",
];

const DAY = 24 * 60 * 60 * 1000;

export const conceptId = (value) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const dedupeConcepts = (list) => {
  const seen = new Set();
  const out = [];
  for (const concept of list) {
    if (!concept.id || seen.has(concept.id)) continue;
    seen.add(concept.id);
    out.push(concept);
  }
  return out;
};

// Items carry `concepts` from the model; older notes only have `topics`.
export function conceptsOf(item) {
  const raw = Array.isArray(item.concepts) ? item.concepts : [];
  const mapped = dedupeConcepts(
    raw
      .map((entry) => {
        if (typeof entry === "string") return { id: conceptId(entry), label: humanize(entry) };
        const label = String(entry?.label ?? entry?.id ?? "").trim();
        return { id: conceptId(entry?.id || label), label: label || humanize(entry?.id) };
      })
      .filter((entry) => entry.id)
  );
  if (mapped.length) return mapped;
  return dedupeConcepts(
    (Array.isArray(item.topics) ? item.topics : [])
      .map((topic) => ({ id: conceptId(topic), label: humanize(topic) }))
      .filter((entry) => entry.id)
  );
}

const dateOf = (value) => {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : 0;
};

const daysAgo = (value, now) => Math.max(0, Math.round((now - dateOf(value)) / DAY));

function labelPropagation(ids, pairs) {
  const labels = new Map(ids.map((id) => [id, id]));
  const neighbours = new Map(ids.map((id) => [id, []]));
  for (const pair of pairs) {
    neighbours.get(pair.a)?.push({ id: pair.b, weight: pair.count });
    neighbours.get(pair.b)?.push({ id: pair.a, weight: pair.count });
  }

  for (let round = 0; round < 12; round += 1) {
    let changed = false;
    for (const id of [...ids].sort()) {
      const tally = new Map([[labels.get(id), 1]]);
      for (const neighbour of neighbours.get(id)) {
        const label = labels.get(neighbour.id);
        tally.set(label, (tally.get(label) ?? 0) + neighbour.weight);
      }
      let best = labels.get(id);
      let bestScore = -1;
      for (const label of [...tally.keys()].sort()) {
        const score = tally.get(label);
        if (score > bestScore) {
          best = label;
          bestScore = score;
        }
      }
      if (best !== labels.get(id)) {
        labels.set(id, best);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return labels;
}

export function buildKnowledge({ items = [], shelves = [], activity = {}, now = Date.now() } = {}) {
  const shelfById = new Map(shelves.map((shelf) => [shelf.id, shelf]));
  const records = new Map();
  const itemConcepts = new Map();
  const edges = [];
  const edgeSeen = new Set();
  const addEdge = (source, target, kind, weight = 1) => {
    if (!source || !target || source === target) return;
    const key = `${kind}|${source}→${target}`;
    if (edgeSeen.has(key)) return;
    edgeSeen.add(key);
    edges.push({ source, target, kind, weight });
  };

  for (const item of items) {
    const concepts = conceptsOf(item);
    itemConcepts.set(item.id, concepts);
    const shelfNames = (item.shelves ?? [])
      .map((id) => shelfById.get(id)?.name ?? id.split("/").pop())
      .filter(Boolean);
    const savedTime = dateOf(item.saved);

    for (const concept of concepts) {
      let record = records.get(concept.id);
      if (!record) {
        record = {
          id: concept.id,
          label: concept.label,
          itemIds: [],
          shelves: new Set(),
          sources: new Set(),
          firstSeen: item.saved,
          lastSeen: item.saved,
          firstTime: savedTime || now,
          lastTime: savedTime || now,
        };
        records.set(concept.id, record);
      }
      if (!record.itemIds.includes(item.id)) record.itemIds.push(item.id);
      for (const name of shelfNames) record.shelves.add(name);
      if (item.source) record.sources.add(item.source);
      if (savedTime && savedTime < record.firstTime) {
        record.firstTime = savedTime;
        record.firstSeen = item.saved;
      }
      if (savedTime && savedTime > record.lastTime) {
        record.lastTime = savedTime;
        record.lastSeen = item.saved;
      }
      addEdge(`link:${item.id}`, `concept:${concept.id}`, "covers", 1);
    }

    for (const shelfId of item.shelves ?? []) addEdge(`link:${item.id}`, `shelf:${shelfId}`, "files", 1);
  }

  // Concept co-occurrence: two ideas that keep showing up in the same link.
  const pairs = new Map();
  for (const [itemId, concepts] of itemConcepts) {
    for (let a = 0; a < concepts.length; a += 1) {
      for (let b = a + 1; b < concepts.length; b += 1) {
        const [x, y] = [concepts[a].id, concepts[b].id].sort();
        if (x === y) continue;
        const key = `${x}|${y}`;
        const entry = pairs.get(key) ?? { a: x, b: y, count: 0, itemIds: [] };
        entry.count += 1;
        entry.itemIds.push(itemId);
        pairs.set(key, entry);
      }
    }
  }

  const allPairs = [...pairs.values()].sort((a, b) => b.count - a.count || a.a.localeCompare(b.a));
  // Keep a concept's strongest four relationships so the graph stays legible.
  const keptPairs = [];
  const pairBudget = new Map();
  for (const pair of allPairs) {
    const aCount = pairBudget.get(pair.a) ?? 0;
    const bCount = pairBudget.get(pair.b) ?? 0;
    if (aCount >= 4 && bCount >= 4) continue;
    keptPairs.push(pair);
    pairBudget.set(pair.a, aCount + 1);
    pairBudget.set(pair.b, bCount + 1);
  }
  for (const pair of keptPairs) {
    addEdge(`concept:${pair.a}`, `concept:${pair.b}`, "co-occurs", pair.count);
  }

  // Link-to-link: two links that cover nearly the same ground.
  const relatedPairs = [];
  const itemsByConcept = new Map();
  for (const [itemId, concepts] of itemConcepts) {
    for (const concept of concepts) {
      const list = itemsByConcept.get(concept.id) ?? [];
      list.push(itemId);
      itemsByConcept.set(concept.id, list);
    }
  }
  const similarPairs = new Map();
  for (const concept of itemsByConcept.keys()) {
    const ids = itemsByConcept.get(concept);
    for (let a = 0; a < ids.length; a += 1) {
      for (let b = a + 1; b < ids.length; b += 1) {
        const key = [ids[a], ids[b]].sort().join("|");
        similarPairs.set(key, (similarPairs.get(key) ?? 0) + 1);
      }
    }
  }
  for (const [key, shared] of [...similarPairs].sort((a, b) => b[1] - a[1])) {
    const [a, b] = key.split("|");
    const total = new Set([
      ...itemConcepts.get(a).map((concept) => concept.id),
      ...itemConcepts.get(b).map((concept) => concept.id),
    ]).size;
    const jaccard = shared / Math.max(total, 1);
    if (shared >= 2 && jaccard >= 0.5) relatedPairs.push({ a, b, shared, jaccard });
  }
  const perLink = new Map();
  for (const pair of relatedPairs) {
    if ((perLink.get(pair.a) ?? 0) >= 2 && (perLink.get(pair.b) ?? 0) >= 2) continue;
    perLink.set(pair.a, (perLink.get(pair.a) ?? 0) + 1);
    perLink.set(pair.b, (perLink.get(pair.b) ?? 0) + 1);
    addEdge(`link:${pair.a}`, `link:${pair.b}`, "relates", Math.round(pair.jaccard * 10));
  }

  // Clusters from concept co-occurrence.
  const conceptIds = [...records.keys()];
  const labels = labelPropagation(conceptIds, allPairs);
  const groups = new Map();
  for (const id of conceptIds) {
    const label = labels.get(id);
    const list = groups.get(label) ?? [];
    list.push(id);
    groups.set(label, list);
  }
  const clusters = [...groups.entries()]
    .map(([, ids]) => {
      const conceptRecords = ids.map((id) => records.get(id));
      const linkIds = new Set(conceptRecords.flatMap((record) => record.itemIds));
      return {
        ids: ids.sort(),
        linkCount: linkIds.size,
        conceptCount: ids.length,
        weight: conceptRecords.reduce((sum, record) => sum + record.itemIds.length, 0),
      };
    })
    .sort((a, b) => b.linkCount - a.linkCount || b.weight - a.weight)
    .map((cluster, index) => {
      const lead = cluster.ids
        .map((id) => records.get(id))
        .sort((a, b) => b.itemIds.length - a.itemIds.length || a.label.localeCompare(b.label))[0];
      return {
        id: `c${index + 1}`,
        label: lead?.label ?? "Unsorted",
        color: CLUSTER_COLORS[index % CLUSTER_COLORS.length],
        concepts: cluster.ids,
        conceptCount: cluster.conceptCount,
        linkCount: cluster.linkCount,
      };
    });

  const clusterOf = new Map();
  for (const cluster of clusters) for (const id of cluster.concepts) clusterOf.set(id, cluster);

  const neighbours = new Map(conceptIds.map((id) => [id, []]));
  for (const pair of allPairs) {
    neighbours.get(pair.a).push({ id: pair.b, count: pair.count });
    neighbours.get(pair.b).push({ id: pair.a, count: pair.count });
  }

  const concepts = [...records.values()]
    .map((record) => {
      const neighbourClusters = new Set(
        neighbours
          .get(record.id)
          .map((neighbour) => clusterOf.get(neighbour.id)?.id)
          .filter(Boolean)
      );
      const cluster = clusterOf.get(record.id);
      const newest = record.itemIds
        .map((id) => items.find((item) => item.id === id))
        .filter(Boolean)
        .sort((a, b) => dateOf(b.saved) - dateOf(a.saved))[0];
      const ageDays = daysAgo(record.lastSeen, now);
      const unread = record.itemIds.filter((id) => !activity[id]?.opens).length;
      return {
        id: record.id,
        label: record.label,
        count: record.itemIds.length,
        itemIds: record.itemIds,
        shelves: [...record.shelves],
        sources: [...record.sources],
        firstSeen: record.firstSeen,
        lastSeen: record.lastSeen,
        ageDays,
        unread,
        cluster: cluster?.id ?? "c1",
        clusterLabel: cluster?.label ?? "Unsorted",
        color: cluster?.color ?? CLUSTER_COLORS[0],
        bridges: neighbourClusters.size > 1,
        score: Number(
          (record.itemIds.length * 2 + record.sources.size + Math.max(0, 1 - ageDays / 180)).toFixed(2)
        ),
        description: `${record.itemIds.length} saved link${record.itemIds.length === 1 ? "" : "s"}${
          record.shelves.size ? ` · ${[...record.shelves].join(", ")}` : ""
        }.${newest ? ` Newest: “${oneLine(newest.title, 60)}” —` : ""} ${oneLine(newest?.summary ?? "", 150)}`.trim(),
        related: neighbours
          .get(record.id)
          .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
          .slice(0, 5)
          .map((neighbour) => ({
            id: neighbour.id,
            label: records.get(neighbour.id)?.label ?? humanize(neighbour.id),
            count: neighbour.count,
          })),
      };
    })
    .sort((a, b) => b.count - a.count || b.score - a.score || a.label.localeCompare(b.label));

  // Graph nodes and edges.
  const nodes = [];
  for (const shelf of shelves) {
    nodes.push({
      id: `shelf:${shelf.id}`,
      kind: "shelf",
      label: shelf.name,
      sublabel: `${items.filter((item) => item.shelves.includes(shelf.id)).length} links`,
      color: shelf.color,
      r: 13,
      shelfId: shelf.id,
    });
  }
  for (const concept of concepts) {
    nodes.push({
      id: `concept:${concept.id}`,
      kind: "concept",
      label: concept.label,
      sublabel: `${concept.count} link${concept.count === 1 ? "" : "s"}`,
      color: concept.color,
      r: Math.min(30, 11 + Math.sqrt(concept.count) * 8),
      weight: concept.count,
      cluster: concept.cluster,
      conceptId: concept.id,
    });
  }
  for (const item of items) {
    nodes.push({
      id: `link:${item.id}`,
      kind: "link",
      label: item.title,
      sublabel: item.domain,
      color: SOURCE_COLORS[item.source] ?? "#e4ddd0",
      r: 6.5,
      itemId: item.id,
      cluster: clusterOf.get(itemConcepts.get(item.id)?.[0]?.id)?.id,
    });
  }

  const unreadItems = items.filter((item) => !activity[item.id]?.opens);
  const dormantItems = unreadItems.filter((item) => daysAgo(item.saved, now) >= 10);
  const seenShelves = new Set(items.map((item) => item.shelves?.[0]).filter(Boolean));

  const insights = [];
  const biggest = clusters[0];
  if (biggest && biggest.linkCount >= 2) {
    const top = biggest.concepts
      .map((id) => records.get(id))
      .sort((a, b) => b.itemIds.length - a.itemIds.length)
      .slice(0, 3)
      .map((record) => record.label);
    insights.push({
      kind: "cluster",
      headline: `${biggest.label} is where your reading gathers`,
      detail: `${biggest.linkCount} of ${items.length} links cluster around ${top.join(", ")}. ${
        clusters.length > 1
          ? `The other ${clusters.length - 1} theme${clusters.length === 2 ? "" : "s"} are smaller: ${clusters
              .slice(1, 3)
              .map((cluster) => cluster.label)
              .join(", ")}.`
          : "Everything you saved sits in this one theme."
      }`,
    });
  }

  const bridge = concepts
    .filter((concept) => concept.bridges)
    .sort((a, b) => b.count - a.count)[0];
  if (bridge) {
    const otherClusters = [
      ...new Set(
        neighbours
          .get(bridge.id)
          .map((neighbour) => clusterOf.get(neighbour.id))
          .filter((cluster) => cluster && cluster.id !== bridge.cluster)
          .map((cluster) => cluster.label)
      ),
    ];
    if (otherClusters.length) {
      insights.push({
        kind: "bridge",
        headline: `${bridge.label} connects ${bridge.clusterLabel} to ${otherClusters[0]}`,
        detail: `${bridge.count} link${bridge.count === 1 ? "" : "s"} sit on this concept and reach across two themes. It is the cheapest place to write the note that ties them together.`,
      });
    }
  }

  const thin = concepts.filter((concept) => concept.count === 1);
  if (thin.length) {
    insights.push({
      kind: "thin",
      headline: `${thin.length} concept${thin.length === 1 ? "" : "s"} rest${thin.length === 1 ? "s" : ""} on a single link`,
      detail: `${thin
        .slice(0, 4)
        .map((concept) => concept.label)
        .join(", ")}${thin.length > 4 ? " and others" : ""}. One source is a bookmark; a second source makes it a topic.`,
    });
  }

  const stale = concepts.filter((concept) => concept.ageDays >= 60).sort((a, b) => b.ageDays - a.ageDays)[0];
  if (stale) {
    insights.push({
      kind: "dormant",
      headline: `Nothing new on ${stale.label} for ${stale.ageDays} days`,
      detail: `${stale.count} link${stale.count === 1 ? "" : "s"}, newest saved ${new Date(stale.lastSeen).toISOString().slice(0, 10)}. Either that thread closed, or it is ready to be picked back up.`,
    });
  }

  if (dormantItems.length) {
    const oldest = [...dormantItems].sort((a, b) => dateOf(a.saved) - dateOf(b.saved))[0];
    insights.push({
      kind: "unread",
      headline: `${dormantItems.length} saved links have never been reopened`,
      detail: `Oldest is “${oneLine(oldest.title, 70)}”, saved ${daysAgo(oldest.saved, now)} days ago. The weekly review is built to bring these back with the context you had when you saved them.`,
    });
  }

  const crossShelf = items
    .flatMap((item, index) =>
      items.slice(index + 1).map((other) => ({ item, other }))
    )
    .filter(({ item, other }) => item.shelves?.[0] !== other.shelves?.[0])
    .map(({ item, other }) => {
      const shared = itemConcepts
        .get(item.id)
        .filter((concept) => itemConcepts.get(other.id).some((entry) => entry.id === concept.id));
      return { item, other, shared };
    })
    .filter((entry) => entry.shared.length)
    .sort((a, b) => b.shared.length - a.shared.length)[0];
  if (crossShelf) {
    insights.push({
      kind: "cross-shelf",
      headline: `${crossShelf.item.title} and ${crossShelf.other.title} share ${crossShelf.shared[0].label}`,
      detail: `They live on different shelves but cover the same ground. ${
        crossShelf.shared.length > 1
          ? `They overlap on ${crossShelf.shared.length} concepts.`
          : "Worth one note connecting them."
      }`,
    });
  }

  return {
    builtAt: new Date(now).toISOString(),
    nodes,
    edges,
    concepts,
    clusters,
    insights: insights.slice(0, 6),
    stats: {
      links: items.length,
      concepts: concepts.length,
      clusters: clusters.length,
      edges: edges.length,
      shelves: seenShelves.size,
      unread: unreadItems.length,
      dormant: dormantItems.length,
    },
  };
}

// Concept-level retrieval used by the chat and the review, so both cite the same
// page the knowledge graph would show.
export function conceptNamesFor(item) {
  return conceptsOf(item).map((concept) => concept.label);
}
