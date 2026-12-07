// Weekly and monthly reviews. The point is not a stat dump: it is to put the
// links you forgot back in front of you with the context you had when you saved
// them, and to name the connections between new and old saves.

import { completeChat } from "./ai.mjs";
import { conceptsOf } from "./knowledge.mjs";
import { oneLine } from "./markdown.mjs";

const DAY = 86_400_000;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const isoDay = (date) => date.toISOString().slice(0, 10);
const dayMonth = (date) => `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()].slice(0, 3)}`;
const timeOf = (value) => {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : 0;
};
const daysBetween = (value, now) => Math.max(0, Math.round((now - timeOf(value)) / DAY));

export function isoWeek(date) {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target - yearStart) / DAY + 1) / 7);
}

export function periodBounds(period, offset = 0, now = new Date()) {
  if (period === "month") {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + Number(offset || 0), 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
    return {
      period: "month",
      id: `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`,
      from: isoDay(start),
      to: isoDay(end),
      label: `${MONTHS[start.getUTCMonth()]} ${start.getUTCFullYear()}`,
      shortLabel: `${MONTHS[start.getUTCMonth()].slice(0, 3)} ${start.getUTCFullYear()}`,
      startTime: start.getTime(),
      endTime: end.getTime() + DAY - 1,
    };
  }

  const weekday = now.getUTCDay() || 7;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (weekday - 1) + Number(offset || 0) * 7)
  );
  const sunday = new Date(monday.getTime() + 6 * DAY);
  const week = isoWeek(monday);
  return {
    period: "week",
    id: `${monday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`,
    from: isoDay(monday),
    to: isoDay(sunday),
    label: `Week ${week} · ${dayMonth(monday)} – ${dayMonth(sunday)}`,
    shortLabel: `W${week}`,
    startTime: monday.getTime(),
    endTime: sunday.getTime() + DAY - 1,
  };
}

function conceptIndex(items) {
  const map = new Map();
  for (const item of items) {
    for (const concept of conceptsOf(item)) {
      const record = map.get(concept.id) ?? {
        id: concept.id,
        label: concept.label,
        count: 0,
        items: [],
      };
      record.count += 1;
      record.items.push(item);
      map.set(concept.id, record);
    }
  }
  return map;
}

const listFormat = (values) =>
  values.length <= 1
    ? values.join("")
    : `${values.slice(0, -1).join(", ")} and ${values[values.length - 1]}`;

export function buildWrapup({ items = [], period = "week", offset = 0, activity = {}, knowledge, now = new Date() } = {}) {
  const bounds = periodBounds(period, offset, now);
  const nowTime = now.getTime();
  const totals = conceptIndex(items);
  const itemConcepts = new Map(items.map((item) => [item.id, conceptsOf(item)]));

  const saved = items
    .filter((item) => {
      const time = timeOf(item.saved);
      return time >= bounds.startTime && time <= bounds.endTime;
    })
    .sort((a, b) => timeOf(b.saved) - timeOf(a.saved));
  const periodIds = new Set(saved.map((item) => item.id));
  const periodConcepts = conceptIndex(saved);

  const emerging = [...periodConcepts.values()]
    .map((record) => {
      const total = totals.get(record.id) ?? record;
      return {
        id: record.id,
        label: record.label,
        periodCount: record.count,
        count: total.count,
        delta: total.count - record.count,
      };
    })
    .filter((record) => record.count >= 2 || record.periodCount >= 2)
    .sort((a, b) => b.periodCount - a.periodCount || b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 5);

  // Connections: a new link and an older one covering the same ground.
  const byConcept = new Map();
  for (const item of items) {
    for (const concept of itemConcepts.get(item.id)) {
      const list = byConcept.get(concept.id) ?? [];
      list.push(item);
      byConcept.set(concept.id, list);
    }
  }

  const pairMap = new Map();
  for (const item of saved) {
    for (const concept of itemConcepts.get(item.id)) {
      for (const other of byConcept.get(concept.id) ?? []) {
        if (periodIds.has(other.id)) continue;
        const key = [item.id, other.id].sort().join("|");
        const entry = pairMap.get(key) ?? { newer: item, older: other, concepts: new Map() };
        entry.concepts.set(concept.id, concept.label);
        pairMap.set(key, entry);
      }
    }
  }

  const connections = [...pairMap.values()]
    .map((entry) => ({ ...entry, concepts: [...entry.concepts.entries()].map(([id, label]) => ({ id, label })) }))
    .sort((a, b) => b.concepts.length - a.concepts.length)
    .slice(0, 4);

  // Revisit: older links that never came back, ranked by how much they connect
  // to what you are reading now.
  let unreadCount = 0;
  for (const item of items) if (!activity[item.id]?.opens) unreadCount += 1;

  const revisit = items
    .filter((item) => !periodIds.has(item.id))
    .map((item) => {
      const age = daysBetween(item.saved, nowTime);
      const entry = activity[item.id];
      const opens = entry?.opens ?? 0;
      const lastOpenedDays = entry?.lastOpened ? daysBetween(entry.lastOpened, nowTime) : null;
      if (age < 14) return null;
      if (opens && lastOpenedDays !== null && lastOpenedDays < 45) return null;
      const shared = itemConcepts.get(item.id).filter((concept) => periodConcepts.has(concept.id));
      const score = (opens ? 0 : 4) + Math.min(4, shared.length * 1.5) + Math.min(3, age / 60);
      return { item, age, opens, shared, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || String(b.item.saved).localeCompare(String(a.item.saved)))
    .slice(0, 5)
    .map((entry) => {
      const bridgeItem = saved.find((item) =>
        itemConcepts.get(item.id).some((concept) => entry.shared.some((own) => own.id === concept.id))
      );
      const reason = bridgeItem
        ? `New ${period === "week" ? "this week" : "this month"}: “${oneLine(bridgeItem.title, 64)}” covers ${entry.shared[0].label} too.`
        : entry.opens
          ? `Last reopened ${entry.opens} time${entry.opens === 1 ? "" : "s"}, saved ${entry.age} days ago.`
          : `Saved ${entry.age} days ago and never reopened.`;
      return {
        itemId: entry.item.id,
        item: entry.item,
        reason,
        concepts: entry.shared.map((concept) => concept.label),
      };
    });

  const inbox = items.filter((item) => !item.shelves?.length);
  const thin = [...periodConcepts.values()]
    .filter((record) => (totals.get(record.id)?.count ?? 0) <= 1)
    .sort((a, b) => b.count - a.count)[0];

  const actions = [];
  if (revisit[0]) {
    actions.push({
      title: `Reopen “${oneLine(revisit[0].item.title, 56)}”`,
      detail: revisit[0].reason,
    });
  }
  if (inbox.length) {
    actions.push({
      title: `File ${inbox.length} inbox link${inbox.length === 1 ? "" : "s"}`,
      detail: `“${oneLine(inbox[0].title, 64)}” is still waiting for a shelf, so the graph cannot place it.`,
    });
  }
  if (thin) {
    actions.push({
      title: `Add a second source on ${thin.label}`,
      detail: "One link is a bookmark; two links start to be knowledge you can build on.",
    });
  }
  if (emerging[0]) {
    actions.push({
      title: `Ask the shelf about ${emerging[0].label}`,
      detail: `“What have I saved on ${emerging[0].label}, and where does it conflict?” — the chat answers from your own notes.`,
    });
  }

  const clusterCount = knowledge?.stats?.clusters ?? 0;
  const conceptLead = emerging.slice(0, 3).map((record) => record.label);

  const narrative = saved.length
    ? `You saved ${saved.length} link${saved.length === 1 ? "" : "s"} ${
        period === "week" ? "this week" : "this month"
      }${conceptLead.length ? `, mostly on ${listFormat(conceptLead)}` : ""}. ${
        connections.length
          ? `${connections.length} of them touch${connections.length === 1 ? "es" : ""} something older you already had — those pairs are the knowledge layer doing its job.`
          : "None of them reach back to older saves yet; a second source on one of these topics would fix that."
      } ${revisit.length ? `${revisit.length} older link${revisit.length === 1 ? "" : "s"} still deserve${revisit.length === 1 ? "s" : ""} a second look — the reasons are below.` : "Every older link has been reopened."}`
    : `Nothing was saved ${period === "week" ? "this week" : "this month"}. The library still holds ${
        items.length
      } link${items.length === 1 ? "" : "s"}, and ${unreadCount} of them have never been reopened. The revisit list below is where to start.`;

  const stats = {
    saved: saved.length,
    reopened: items.filter((item) => {
      const entry = activity[item.id];
      if (!entry?.lastOpened) return false;
      const time = timeOf(entry.lastOpened);
      return time >= bounds.startTime && time <= bounds.endTime;
    }).length,
    unread: unreadCount,
    dormant: revisit.length,
    concepts: totals.size,
    clusters: clusterCount,
    total: items.length,
  };

  return {
    id: bounds.id,
    period,
    label: bounds.label,
    shortLabel: bounds.shortLabel,
    from: bounds.from,
    to: bounds.to,
    generatedAt: new Date(nowTime).toISOString(),
    narrative,
    summary: oneLine(narrative, 200),
    stats,
    saved,
    connections,
    revisit,
    emerging,
    actions: actions.slice(0, 3),
    sources: [...saved, ...revisit.map((entry) => entry.item)].slice(0, 10).map((item) => ({
      id: item.id,
      title: item.title,
      url: item.url,
    })),
  };
}

const BRIEF_SYSTEM = [
  "You write a short, honest review of a personal reading library, addressed to the reader as 'you'.",
  "Two paragraphs, 120–180 words, plain prose. No headings, no bullet lists, no flattery.",
  "Say what they saved and what it adds up to. Name one or two concrete connections between new and older links, using their titles.",
  "Name one or two links worth reopening and give the reason. If they saved nothing, be straight about it and point at what is already waiting.",
  "Use only the facts in the digest. Do not invent links, dates or numbers.",
].join("\n");

export async function writeBrief({ wrapup, preferred = "", ai = null }) {
  const digest = [
    `Period: ${wrapup.label} (${wrapup.from} to ${wrapup.to})`,
    `Library: ${wrapup.stats.total} links, ${wrapup.stats.concepts} concepts${
      wrapup.stats.clusters ? `, ${wrapup.stats.clusters} themes` : ""
    }.`,
    `Saved this period: ${wrapup.stats.saved}. Never reopened: ${wrapup.stats.unread}.`,
    "",
    "New links:",
    wrapup.saved.map((item) => `- ${item.title}: ${oneLine(item.summary, 220)}`).join("\n") ||
      "- (none)",
    "",
    "Connections to older saves:",
    wrapup.connections
      .map(
        (entry) =>
          `- “${entry.newer.title}” and “${entry.older.title}” both cover ${entry.concepts
            .map((concept) => concept.label)
            .join(", ")}.`
      )
      .join("\n") || "- (none)",
    "",
    "Older links worth revisiting:",
    wrapup.revisit.map((entry) => `- ${entry.item.title} — ${entry.reason}`).join("\n") || "- (none)",
    "",
    "Emerging concepts:",
    wrapup.emerging.map((record) => `- ${record.label}: ${record.periodCount} new`).join("\n") || "- (none)",
  ].join("\n");

  const { content } = await completeChat({
    messages: [
      { role: "system", content: BRIEF_SYSTEM },
      { role: "user", content: digest },
    ],
    maxTokens: 800,
    temperature: 0.45,
    preferred,
    ai,
  });
  return content.trim().slice(0, 2400);
}
