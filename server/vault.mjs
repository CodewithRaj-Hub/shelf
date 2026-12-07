import {
  FOLDER_MIME,
  createFolder,
  createMarkdown,
  deleteFile,
  downloadText,
  ensureFolder,
  findFolder,
  getFile,
  listChildren,
  moveFile,
  updateText,
} from "./google.mjs";
import {
  buildItemMarkdown,
  buildShelfMarkdown,
  mergeItem,
  parseFrontmatter,
  parseItemMarkdown,
  parseShelfMarkdown,
} from "./markdown.mjs";
import { mergeLog } from "./okf.mjs";

const ROOT_NAME = "BookShelf";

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

const cache = { key: "", at: 0, data: null };

const SHELF_COLORS = ["#c9bcf5", "#fadd7c", "#faaccf", "#8196f5", "#8be4b6", "#f7b267"];

export function invalidateVault() {
  cache.key = "";
  cache.at = 0;
  cache.data = null;
}

const isFolder = (file) => file.mimeType === FOLDER_MIME;
const today = () => new Date().toISOString().slice(0, 10);
const slug = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70) || "untitled";
const folderNameFor = (name) => name.replace(/[\\/:*?"<>|]/g, "-");

export async function loadVault(session, { fresh = false } = {}) {
  const key = session.user?.email ?? session.id ?? "anonymous";
  if (!fresh && cache.key === key && Date.now() - cache.at < 15_000) return cache.data;

  const data = await readVault(session);
  cache.key = key;
  cache.at = Date.now();
  cache.data = data;
  return data;
}

async function readVault(session) {
  let root = await findFolder(session, ROOT_NAME, "root");
  if (!root) root = await createFolder(session, ROOT_NAME, "root");

  const shelvesFolder = await ensureFolder(session, "Shelves", root.id);
  const inboxFolder = await ensureFolder(session, "Inbox", root.id);

  let shelfFolders = await listChildren(session, shelvesFolder.id, { foldersOnly: true });
  if (!shelfFolders.length) {
    for (const shelf of DEFAULT_SHELVES) {
      const folder = await createFolder(session, folderNameFor(shelf.name), shelvesFolder.id);
      await createMarkdown(
        session,
        folder.id,
        "_shelf.md",
        buildShelfMarkdown({ ...shelf, created: today() })
      );
      shelfFolders.push({ id: folder.id, name: folderNameFor(shelf.name), mimeType: FOLDER_MIME });
    }
  }

  const shelves = [];
  const items = [];
  const tree = [
    { type: "dir", depth: 0, name: "BookShelf", path: "BookShelf", fileId: root.id },
    { type: "dir", depth: 1, name: "Shelves", path: "BookShelf/Shelves", fileId: shelvesFolder.id },
  ];

  for (const folder of shelfFolders) {
    const children = await listChildren(session, folder.id);
    const metaFile = children.find((file) => !isFolder(file) && file.name === "_shelf.md");
    const meta = metaFile
      ? parseShelfMarkdown(await downloadText(session, metaFile.id), folder.name)
      : { name: folder.name, color: "#fadd7c", created: "", note: "" };

    const shelf = {
      id: folder.id,
      folderId: folder.id,
      folderName: folder.name,
      name: meta.name,
      color: meta.color,
      note: meta.note,
      type: meta.type ?? "",
      created: meta.created ? `created ${meta.created}` : "",
    };
    shelves.push(shelf);

    const path = `BookShelf/Shelves/${folder.name}`;
    tree.push({ type: "dir", depth: 2, name: folder.name, path, fileId: folder.id });
    if (metaFile) {
      tree.push({ type: "file", depth: 3, name: "_shelf.md", path: `${path}/_shelf.md`, fileId: metaFile.id });
    }

    const files = children.filter(
      (file) => !isFolder(file) && file.name.endsWith(".md") && file.name !== "_shelf.md"
    );
    for (const file of files) {
      const parsed = parseItemMarkdown(await downloadText(session, file.id), {
        id: file.id,
        folderId: folder.id,
        file: `Shelves/${folder.name}/${file.name}`,
        savedFallback: file.modifiedTime,
      });
      items.push({ ...parsed, shelves: [folder.id] });
      tree.push({
        type: "file",
        depth: 3,
        name: file.name,
        path: `${path}/${file.name}`,
        fileId: file.id,
      });
    }
  }

  tree.push({
    type: "dir",
    depth: 1,
    name: "Inbox",
    path: "BookShelf/Inbox",
    fileId: inboxFolder.id,
  });

  const inboxFiles = (await listChildren(session, inboxFolder.id)).filter(
    (file) => !isFolder(file) && file.name.endsWith(".md")
  );
  for (const file of inboxFiles) {
    const parsed = parseItemMarkdown(await downloadText(session, file.id), {
      id: file.id,
      folderId: inboxFolder.id,
      file: `Inbox/${file.name}`,
      savedFallback: file.modifiedTime,
    });
    items.push({ ...parsed, shelves: [] });
    tree.push({
      type: "file",
      depth: 2,
      name: file.name,
      path: `BookShelf/Inbox/${file.name}`,
      fileId: file.id,
    });
  }

  items.sort((a, b) => String(b.saved).localeCompare(String(a.saved)));

  return {
    rootId: root.id,
    shelvesFolderId: shelvesFolder.id,
    inboxId: inboxFolder.id,
    shelves,
    items,
    tree,
  };
}

async function uniqueFileName(session, folderId, base) {
  const existing = new Set((await listChildren(session, folderId)).map((file) => file.name));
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
  const folderId = shelf ? shelf.folderId : vault.inboxId;

  const saved = new Date().toISOString();
  const name = await uniqueFileName(
    session,
    folderId,
    `${saved.slice(0, 10)}-${slug(candidate.title)}`
  );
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

  const created = await createMarkdown(session, folderId, name, buildItemMarkdown(item));
  invalidateVault();

  return {
    ...item,
    id: created.id,
    folderId,
    shelves: shelf ? [shelf.id] : [],
    file: shelf ? `Shelves/${shelf.folderName}/${name}` : `Inbox/${name}`,
  };
}

export async function moveItemToShelf(session, fileId, shelfId) {
  const vault = await loadVault(session, { fresh: true });
  const shelf = vault.shelves.find((entry) => entry.id === shelfId);
  if (!shelf) {
    const error = new Error("That shelf does not exist.");
    error.status = 404;
    throw error;
  }
  const file = await getFile(session, fileId);
  await moveFile(session, fileId, shelf.folderId, (file.parents ?? []).join(","));
  invalidateVault();
  return { ok: true, shelfId: shelf.id };
}

export async function updateItem(session, fileId, candidate) {
  const parsed = parseItemMarkdown(await downloadText(session, fileId), { id: fileId });
  const merged = mergeItem(parsed, candidate);
  await updateText(session, fileId, buildItemMarkdown(merged));
  invalidateVault();
  return merged;
}

export async function saveItemNote(session, fileId, note) {
  const content = await downloadText(session, fileId);
  const parsed = parseItemMarkdown(content, { id: fileId });
  const rebuilt = buildItemMarkdown({ ...parsed, note });
  await updateText(session, fileId, rebuilt);
  invalidateVault();
  return { ok: true, note };
}

export async function readFile(session, fileId) {
  return downloadText(session, fileId);
}

export async function createShelf(session, { name, note = "" } = {}) {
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
  const vault = await loadVault(session, { fresh: true });
  if (vault.shelves.some((shelf) => shelf.folderName === folderName)) {
    const error = new Error("A shelf with that name already exists.");
    error.status = 409;
    throw error;
  }

  const shelf = {
    name: clean,
    color: SHELF_COLORS[vault.shelves.length % SHELF_COLORS.length],
    note: String(note ?? "").trim().slice(0, 160),
    created: today(),
  };

  const folder = await createFolder(session, folderName, vault.shelvesFolderId);
  await createMarkdown(session, folder.id, "_shelf.md", buildShelfMarkdown(shelf));
  invalidateVault();

  return {
    ok: true,
    shelf: {
      ...shelf,
      id: folder.id,
      folderId: folder.id,
      folderName,
      created: `created ${shelf.created}`,
    },
  };
}

export async function writeBundle(session, files, logEntry) {
  let root = await findFolder(session, ROOT_NAME, "root");
  if (!root) root = await createFolder(session, ROOT_NAME, "root");

  const folderCache = new Map([["", root.id]]);
  const folderFor = async (path) => {
    if (folderCache.has(path)) return folderCache.get(path);
    const parts = path.split("/").filter(Boolean);
    let parentId = root.id;
    let walked = "";
    for (const part of parts) {
      walked = walked ? `${walked}/${part}` : part;
      if (!folderCache.has(walked)) {
        const folder = await ensureFolder(session, part, parentId);
        folderCache.set(walked, folder.id);
      }
      parentId = folderCache.get(walked);
    }
    return parentId;
  };

  let written = 0;
  for (const file of files) {
    const parts = file.path.split("/");
    const name = parts.pop();
    const parentId = await folderFor(parts.join("/"));
    const children = await listChildren(session, parentId);
    const existing = children.find((child) => !isFolder(child) && child.name === name);
    const content =
      file.path === "log.md"
        ? mergeLog(existing ? await downloadText(session, existing.id) : "", logEntry)
        : file.content;

    if (existing) await updateText(session, existing.id, content);
    else await createMarkdown(session, parentId, name, content);
    written += 1;
  }

  invalidateVault();
  return { written };
}

export async function listWrapups(session) {
  let root = await findFolder(session, ROOT_NAME, "root");
  if (!root) return [];
  const folder = await findFolder(session, "Wrapups", root.id);
  if (!folder) return [];

  const children = (await listChildren(session, folder.id)).filter(
    (child) => !isFolder(child) && child.name.endsWith(".md") && child.name !== "index.md"
  );
  const wrapups = [];
  for (const child of children) {
    try {
      const { data } = parseFrontmatter(await downloadText(session, child.id));
      if (String(data.type ?? "").toLowerCase() !== "review") continue;
      wrapups.push({
        id: child.name.replace(/\.md$/i, ""),
        label: String(data.title ?? child.name.replace(/\.md$/i, "")),
        summary: String(data.description ?? ""),
      });
    } catch {
      /* skip unreadable review files */
    }
  }
  return wrapups.sort((a, b) => b.id.localeCompare(a.id));
}

export async function deleteShelf(session, shelfId) {
  const vault = await loadVault(session, { fresh: true });
  const shelf = vault.shelves.find((entry) => entry.id === shelfId);
  if (!shelf) {
    const error = new Error("That shelf does not exist.");
    error.status = 404;
    throw error;
  }

  const children = await listChildren(session, shelf.folderId);
  let moved = 0;
  for (const child of children) {
    if (isFolder(child) || !child.name.endsWith(".md") || child.name === "_shelf.md") continue;
    await moveFile(session, child.id, vault.inboxId, shelf.folderId);
    moved += 1;
  }

  const meta = children.find((child) => !isFolder(child) && child.name === "_shelf.md");
  if (meta) await deleteFile(session, meta.id);
  await deleteFile(session, shelf.folderId);
  invalidateVault();
  return { ok: true, moved };
}
