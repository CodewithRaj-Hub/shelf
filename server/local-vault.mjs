import { access, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";
import {
  buildItemMarkdown,
  buildShelfMarkdown,
  mergeItem,
  parseFrontmatter,
  parseItemMarkdown,
  parseShelfMarkdown,
} from "./markdown.mjs";
import { mergeLog } from "./okf.mjs";

const DEFAULT_SHELVES = [
  {
    name: "AI Engineering",
    color: "#c9bcf5",
    note: "Retrieval, evals, agents and the unglamorous parts of shipping models.",
  },
  {
    name: "Design Systems",
    color: "#faaccf",
    note: "Tokens, component APIs and how design ops survives a reorg.",
  },
  {
    name: "Reading List",
    color: "#8be4b6",
    note: "Long reads that did not fit a shelf yet. They will.",
  },
  {
    name: "Career",
    color: "#fadd7c",
    note: "Promotions, staff-level scope, and writing that gets read.",
  },
  {
    name: "Product",
    color: "#8196f5",
    note: "Positioning, pricing, and the difference between a feature and a bet.",
  },
];

const cache = new Map();
const CACHE_MS = 5000;

const SHELF_COLORS = ["#c9bcf5", "#fadd7c", "#faaccf", "#8196f5", "#8be4b6", "#f7b267"];

const exists = async (path) => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};

const today = () => new Date().toISOString().slice(0, 10);
const folderNameFor = (name) => name.replace(/[\\/:*?"<>|]/g, "-");
const slug = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70) || "untitled";

export function invalidateVault() {
  cache.clear();
}

function rootOf(session) {
  const root = session.local?.root;
  if (!root) {
    const error = new Error("No local folder is open.");
    error.status = 400;
    throw error;
  }
  return root;
}

function resolveInside(root, relative) {
  const target = resolve(root, relative);
  const base = resolve(root);
  if (target !== base && !target.startsWith(base + sep)) {
    const error = new Error("That path is outside the open folder.");
    error.status = 400;
    throw error;
  }
  return target;
}

export async function loadVault(session, { fresh = false } = {}) {
  const root = rootOf(session);
  const hit = cache.get(root);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const data = await readVault(root);
  cache.set(root, { at: Date.now(), data });
  return data;
}

async function seedShelves(root) {
  for (const shelf of DEFAULT_SHELVES) {
    const dir = join(root, "Shelves", folderNameFor(shelf.name));
    await mkdir(dir, { recursive: true });
    await writeFile(
      join(dir, "_shelf.md"),
      buildShelfMarkdown({ ...shelf, created: today() }),
      "utf8"
    );
  }
}

async function readVault(root) {
  await mkdir(join(root, "Shelves"), { recursive: true });
  await mkdir(join(root, "Inbox"), { recursive: true });

  const shelvesDir = join(root, "Shelves");
  let folderNames = (await readdir(shelvesDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  if (!folderNames.length) {
    await seedShelves(root);
    folderNames = (await readdir(shelvesDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  }

  const rootName = basename(resolve(root)) || "BookShelf";
  const shelves = [];
  const items = [];
  const tree = [
    { type: "dir", depth: 0, name: rootName, path: rootName, fileId: "" },
    { type: "dir", depth: 1, name: "Shelves", path: `${rootName}/Shelves`, fileId: "" },
  ];

  for (const folderName of folderNames.sort()) {
    const dir = join(shelvesDir, folderName);
    const metaPath = join(dir, "_shelf.md");
    let meta;
    if (await exists(metaPath)) {
      meta = parseShelfMarkdown(await readFile(metaPath, "utf8"), folderName);
    } else {
      meta = DEFAULT_SHELVES.find((shelf) => folderNameFor(shelf.name) === folderName) ?? {
        name: folderName,
        color: "#fadd7c",
        note: "",
        created: today(),
      };
      await writeFile(metaPath, buildShelfMarkdown(meta), "utf8");
    }

    const shelfId = `Shelves/${folderName}`;
    shelves.push({
      id: shelfId,
      folderId: shelfId,
      folderName,
      name: meta.name,
      color: meta.color,
      note: meta.note,
      type: meta.type ?? "",
      created: meta.created ? `created ${meta.created}` : "",
    });

    tree.push({
      type: "dir",
      depth: 2,
      name: folderName,
      path: `${rootName}/${shelfId}`,
      fileId: "",
    });
    tree.push({
      type: "file",
      depth: 3,
      name: "_shelf.md",
      path: `${rootName}/${shelfId}/_shelf.md`,
      fileId: `${shelfId}/_shelf.md`,
    });

    const files = (await readdir(dir, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name !== "_shelf.md")
      .map((entry) => entry.name);

    for (const name of files) {
      const filePath = join(dir, name);
      const info = await stat(filePath);
      const parsed = parseItemMarkdown(await readFile(filePath, "utf8"), {
        id: `${shelfId}/${name}`,
        folderId: shelfId,
        file: `${shelfId}/${name}`,
        savedFallback: info.mtime.toISOString(),
      });
      items.push({ ...parsed, shelves: [shelfId] });
      tree.push({
        type: "file",
        depth: 3,
        name,
        path: `${rootName}/${shelfId}/${name}`,
        fileId: parsed.id,
      });
    }
  }

  tree.push({ type: "dir", depth: 1, name: "Inbox", path: `${rootName}/Inbox`, fileId: "" });

  const inboxDir = join(root, "Inbox");
  const inboxFiles = (await readdir(inboxDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name);

  for (const name of inboxFiles) {
    const filePath = join(inboxDir, name);
    const info = await stat(filePath);
    const parsed = parseItemMarkdown(await readFile(filePath, "utf8"), {
      id: `Inbox/${name}`,
      folderId: "Inbox",
      file: `Inbox/${name}`,
      savedFallback: info.mtime.toISOString(),
    });
    items.push({ ...parsed, shelves: [] });
    tree.push({
      type: "file",
      depth: 2,
      name,
      path: `${rootName}/Inbox/${name}`,
      fileId: parsed.id,
    });
  }

  items.sort((a, b) => String(b.saved).localeCompare(String(a.saved)));

  return {
    rootId: "",
    shelvesFolderId: "Shelves",
    inboxId: "Inbox",
    rootName,
    shelves,
    items,
    tree,
  };
}

async function uniqueName(directory, base) {
  const existing = new Set(await readdir(directory));
  let name = `${base}.md`;
  let index = 2;
  while (existing.has(name)) {
    name = `${base}-${index}.md`;
    index += 1;
  }
  return name;
}

export async function createItem(session, candidate, shelfId) {
  const vault = await loadVault(session, { fresh: true });
  const shelf = shelfId ? vault.shelves.find((entry) => entry.id === shelfId) : null;
  const directory = join(rootOf(session), shelf ? shelf.id : "Inbox");
  await mkdir(directory, { recursive: true });

  const saved = new Date().toISOString();
  const name = await uniqueName(directory, `${saved.slice(0, 10)}-${slug(candidate.title)}`);

  const item = {
    title: candidate.title,
    url: candidate.url,
    source: candidate.source,
    domain: candidate.domain,
    saved,
    description: candidate.description ?? "",
    topics: candidate.topics ?? [],
    tags: candidate.tags ?? [],
    concepts: candidate.concepts ?? [],
    summary: candidate.summary ?? "",
    keyPoints: candidate.keyPoints ?? [],
    insights: candidate.insights ?? [],
    whereUseful: candidate.whereUseful ?? [],
    connections: candidate.connections ?? [],
    note: "",
    suggestedShelf: shelf ? "" : candidate.shelfId ?? "",
    suggestedConfidence: shelf ? 0 : candidate.confidence ?? 0,
  };

  await writeFile(join(directory, name), buildItemMarkdown(item), "utf8");
  invalidateVault();

  const relative = shelf ? `${shelf.id}/${name}` : `Inbox/${name}`;
  return {
    ...item,
    id: relative,
    folderId: shelf ? shelf.id : "Inbox",
    shelves: shelf ? [shelf.id] : [],
    file: relative,
  };
}

export async function moveItemToShelf(session, fileId, shelfId) {
  const root = rootOf(session);
  const vault = await loadVault(session, { fresh: true });
  const shelf = vault.shelves.find((entry) => entry.id === shelfId);
  if (!shelf) {
    const error = new Error("That shelf does not exist.");
    error.status = 404;
    throw error;
  }

  const source = resolveInside(root, fileId);
  const directory = join(root, shelf.id);
  await mkdir(directory, { recursive: true });
  const base = basename(source).replace(/\.md$/i, "");
  const name = await uniqueName(directory, base);
  await rename(source, join(directory, name));
  invalidateVault();

  return { ok: true, shelfId, fileId: `${shelf.id}/${name}` };
}

export async function updateItem(session, fileId, candidate) {
  const path = resolveInside(rootOf(session), fileId);
  const parsed = parseItemMarkdown(await readFile(path, "utf8"), { id: fileId });
  const merged = mergeItem(parsed, candidate);
  await writeFile(path, buildItemMarkdown(merged), "utf8");
  invalidateVault();
  return merged;
}

export async function saveItemNote(session, fileId, note) {
  const path = resolveInside(rootOf(session), fileId);
  const parsed = parseItemMarkdown(await readFile(path, "utf8"), { id: fileId });
  await writeFile(path, buildItemMarkdown({ ...parsed, note }), "utf8");
  invalidateVault();
  return { ok: true, note };
}

export async function readFileContent(session, fileId) {
  return readFile(resolveInside(rootOf(session), fileId), "utf8");
}

export async function createShelf(session, { name, note = "" } = {}) {
  const root = rootOf(session);
  const clean = String(name ?? "").trim().replace(/\s+/g, " ");
  if (!clean) {
    const error = new Error("Give the shelf a name.");
    error.status = 400;
    throw error;
  }
  if (clean.length > 60) {
    const error = new Error("That shelf name is too long (60 characters max).");
    error.status = 400;
    throw error;
  }

  const folderName = folderNameFor(clean).slice(0, 80);
  const dir = resolveInside(root, join("Shelves", folderName));
  if (await exists(dir)) {
    const error = new Error("A shelf with that name already exists.");
    error.status = 409;
    throw error;
  }

  const vault = await loadVault(session);
  const shelf = {
    name: clean,
    color: SHELF_COLORS[vault.shelves.length % SHELF_COLORS.length],
    note: String(note ?? "").trim().slice(0, 160),
    created: today(),
  };

  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "_shelf.md"), buildShelfMarkdown(shelf), "utf8");
  invalidateVault();

  return {
    ok: true,
    shelf: {
      ...shelf,
      id: `Shelves/${folderName}`,
      folderId: `Shelves/${folderName}`,
      folderName,
      created: `created ${shelf.created}`,
    },
  };
}

export async function deleteShelf(session, shelfId) {
  const root = rootOf(session);
  const vault = await loadVault(session, { fresh: true });
  const shelf = vault.shelves.find((entry) => entry.id === shelfId);
  if (!shelf) {
    const error = new Error("That shelf does not exist.");
    error.status = 404;
    throw error;
  }

  const dir = resolveInside(root, shelf.id);
  const inbox = join(root, "Inbox");
  await mkdir(inbox, { recursive: true });

  const files = (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name !== "_shelf.md")
    .map((entry) => entry.name);

  let moved = 0;
  for (const name of files) {
    const target = await uniqueName(inbox, name.replace(/\.md$/i, ""));
    await rename(join(dir, name), join(inbox, target));
    moved += 1;
  }

  await rm(dir, { recursive: true, force: true });
  invalidateVault();
  return { ok: true, moved };
}

export async function writeBundle(session, files, logEntry) {
  const root = rootOf(session);
  let written = 0;
  for (const file of files) {
    const target = resolveInside(root, file.path);
    await mkdir(dirname(target), { recursive: true });
    if (file.path === "log.md") {
      const existing = (await exists(target)) ? await readFile(target, "utf8") : "";
      await writeFile(target, mergeLog(existing, logEntry), "utf8");
    } else {
      await writeFile(target, file.content, "utf8");
    }
    written += 1;
  }
  invalidateVault();
  return { written };
}

export async function listWrapups(session) {
  const dir = join(rootOf(session), "Wrapups");
  if (!(await exists(dir))) return [];
  const names = (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name !== "index.md")
    .map((entry) => entry.name);

  const wrapups = [];
  for (const name of names) {
    try {
      const { data } = parseFrontmatter(await readFile(join(dir, name), "utf8"));
      if (String(data.type ?? "").toLowerCase() !== "review") continue;
      wrapups.push({
        id: name.replace(/\.md$/i, ""),
        label: String(data.title ?? name.replace(/\.md$/i, "")),
        summary: String(data.description ?? ""),
      });
    } catch {
      /* skip unreadable review files */
    }
  }
  return wrapups.sort((a, b) => b.id.localeCompare(a.id));
}

export { readFileContent as readFile };
