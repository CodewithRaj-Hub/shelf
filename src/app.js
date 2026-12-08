import { SOURCE_CODES, SOURCE_COLORS, TOPIC_LABELS } from "./data.js";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const esc = (value) =>
  String(value).replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });

const iconPaths = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4 4",
  plus: "M12 5v14M5 12h14",
  home: "M4 10.5 12 4l8 6.5V20H4z",
  inbox: "M4 5h16l-2 8H6L4 5Zm0 8v6h16v-6",
  graph: "M6 6a2 2 0 1 1 0-.1M18 6a2 2 0 1 1 0-.1M12 18a2 2 0 1 1 0-.1M7.5 7.5l3.5 8m5-8-3.5 8M8 6h8",
  folder: "M3 6h6l2 2h10v10H3z",
  file: "M6 3h8l4 4v14H6zM14 3v5h5",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  close: "M6 6l12 12M18 6 6 18",
  arrow: "M5 12h14M13 6l6 6-6 6",
  check: "M4 13l5 5L20 7",
  spark: "M12 3v6M12 15v6M3 12h6M15 12h6M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3",
  link: "M10 13a4 4 0 0 0 5.7 0l2.3-2.3A4 4 0 0 0 12.3 5L11 6.3M14 11a4 4 0 0 0-5.7 0L6 13.3A4 4 0 0 0 11.7 19l1.3-1.3",
  exit: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  refresh: "M4 12a8 8 0 1 0 3-6.2M4 4v4h4",
  cloud: "M7 17h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 10a3.5 3.5 0 0 0 1 7Z",
  key: "M14 10a4 4 0 1 1-3.6 5.7L4 22v-4h4v-2h2l3.4-3.4",
  settings: "M4 7h16M4 12h16M4 17h16M8 4v6M16 9v6M10 14v6",
  sync: "M4 11a8 8 0 0 1 13.7-5.6L20 8M20 4v4h-4M20 13a8 8 0 0 1-13.7 5.6L4 16M4 20v-4h4",
  shield: "M12 3l7 3v6c0 4.2-2.8 7.5-7 9-4.2-1.5-7-4.8-7-9V6l7-3Z",
  chevron: "M9 6l6 6-6 6",
  palette: "M12 3a9 9 0 1 0 0 18h1.6a2.3 2.3 0 0 0 1.6-4l-.5-.6a2.3 2.3 0 0 1 1.7-3.9H19a2 2 0 0 0 2-2 9 9 0 0 0-9-9Z",
  menu: "M4 7h16M4 12h16M4 17h16"
};

function logoHTML(size = 26) {
  return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Shelf">
    <rect x="7" y="11" width="44" height="24" rx="8" fill="#7b5dff"/>
    <rect x="20" y="37" width="44" height="24" rx="8" fill="#7b5dff"/>
    <rect x="4" y="7" width="44" height="24" rx="8" fill="#ffd5ab" stroke="#27272d" stroke-width="3"/>
    <rect x="17" y="33" width="44" height="24" rx="8" fill="#ffd5ab" stroke="#27272d" stroke-width="3"/>
    <rect x="9.5" y="13" width="5.5" height="14" rx="1.4" fill="#2cc6f0"/>
    <rect x="17.5" y="16" width="5" height="11" rx="1.4" fill="#ffc333"/>
    <rect x="25" y="11.5" width="5.5" height="15.5" rx="1.4" fill="#17b978"/>
    <rect x="22" y="39" width="5.5" height="14" rx="1.4" fill="#7b5dff"/>
    <rect x="30" y="42" width="5" height="11" rx="1.4" fill="#ffc333"/>
    <rect x="37.5" y="37.5" width="5.5" height="15.5" rx="1.4" fill="#e63a36"/>
    <path d="M55 3.5l1.6 4.4 4.4 1.6-4.4 1.6L55 15.5l-1.6-4.4L49 9.5l4.4-1.6z" fill="#ffc333" stroke="#27272d" stroke-width="1.4" stroke-linejoin="round"/>
  </svg>`;
}

function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[name] ?? ""}"/></svg>`;
}

function labelHTML(index, text, extra = "") {
  const num = index ? `<span>${index}</span>` : "";
  return `<span class="label ${extra}">${num}${text}</span>`;
}

function monogramHTML(source) {
  return `<span class="monogram" style="background:${SOURCE_COLORS[source] ?? "#e4ddd0"}">${
    SOURCE_CODES[source] ?? "AR"
  }</span>`;
}

function shelfChipHTML(shelf) {
  return `<span class="shelf-chip" style="background:${shelf.color}">${esc(shelf.name)}</span>`;
}

const slug = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const byId = (items, id) => items.find((entry) => entry.id === id);

/* ------------------------------------------------------------------ */
/* state                                                               */
/* ------------------------------------------------------------------ */

const authParams = new URLSearchParams(window.location.search);

const state = {
  booted: false,
  user: null,
  opening: false,
  mode: "",
  storage: { mode: "", label: "" },
  configured: { google: false, ai: false },
  deploy: { serverless: false, localFolder: true },
  redirectUri: "",
  authError: authParams.get("auth")
    ? authParams.get("auth") === "denied"
      ? "Google sign-in was cancelled."
      : authParams.get("message") || "Google sign-in failed."
    : "",
  loadError: "",
  shelves: [],
  items: [],
  tree: [],
  ai: { provider: "openrouter", model: "", label: "OpenRouter", ready: false, providers: [] },
  bootStep: 0,
  bootSlow: false,
  view: { kind: "home" },
  panel: null,
  searchOpen: false,
  query: "",
  toast: null,
  shelfFilter: "All",
  quoteIndex: 0,
  theme: "paper",
  menuOpen: false,
  notes: {},
  vault: { file: "", content: "", loading: false },
  graph: { showShelves: true, showConcepts: true, showLinks: true, selected: null },
  capture: { step: 0, url: "", result: null, shelfId: "", busy: false, error: "" },
  pendingItem: null,
  refreshing: null,
  knowledge: null,
  knowledgeBusy: false,
  activity: {},
  chat: { messages: [], busy: false, error: "", draft: "" },
  review: { period: "week", offset: 0, data: null, busy: false, narrative: "", error: "", saving: false },
  wiki: { busy: false },
  sync: { pending: false, root: "", busy: false, autoTried: false },
  settings: { error: "", note: "", saved: "", drafts: {} },
  // provider id → { loading, live, models } for the model dropdowns
  modelLists: {},
  noteState: {},
};

const viewTitles = {
  home: "Library",
  inbox: "Inbox",
  graph: "Graph",
  knowledge: "Concepts",
  chat: "Ask the shelf",
  review: "Review",
  vault: "Files",
  settings: "Settings",
  themes: "Themes",
};

if (state.authError) history.replaceState(null, "", window.location.pathname);

const app = document.getElementById("app");
const overlayRoot = document.getElementById("overlay-root");
const toastRoot = document.getElementById("toast-root");

/* ------------------------------------------------------------------ */
/* themes                                                              */
/* ------------------------------------------------------------------ */

const THEMES = [
  {
    id: "paper",
    name: "First Edition",
    tone: "Light",
    blurb: "Ink on warm paper with a cobalt accent. The original binding.",
    swatches: ["#eee9df", "#f8f5ee", "#2b2a27", "#3554f5", "#fadd7c"],
    chrome: "#eee9df",
  },
  {
    id: "coral",
    name: "Coral Parchment",
    tone: "Light",
    blurb: "Cream canvas, terracotta coral, warm near-black ink.",
    swatches: ["#faf9f5", "#efe9de", "#141413", "#cc785c", "#e8a55a"],
    chrome: "#faf9f5",
  },
  {
    id: "iris",
    name: "Midnight Iris",
    tone: "Dark",
    blurb: "Near-black canvas with a single lavender-blue accent.",
    swatches: ["#010102", "#0f1011", "#f7f8f8", "#5e6ad2", "#8a8f98"],
    chrome: "#010102",
  },
  {
    id: "ledger",
    name: "Lavender Ledger",
    tone: "Light",
    blurb: "Cool white pages, indigo ink, lilac bands.",
    swatches: ["#fbfcfd", "#edecfb", "#28253b", "#5266eb", "#9cb4e8"],
    chrome: "#fbfcfd",
  },
  {
    id: "nocturne",
    name: "Violet Nocturne",
    tone: "Dark",
    blurb: "Indigo night with pale violet and a deep-teal edge.",
    swatches: ["#1b1938", "#232045", "#f4f2ff", "#c9b4fa", "#0e3030"],
    chrome: "#1b1938",
  },
  {
    id: "fern",
    name: "Fern & Foolscap",
    tone: "Light",
    blurb: "Herbarium paper, forest ink, mossy greens.",
    swatches: ["#f2f0e6", "#faf8f0", "#1f2a22", "#2f6b4f", "#a8cf6a"],
    chrome: "#f2f0e6",
  },
  {
    id: "scarlet",
    name: "Scarlet Asphalt",
    tone: "Dark",
    blurb: "Charcoal metal with a racing-red accent.",
    swatches: ["#121212", "#1d1d1f", "#f5f3ef", "#e03131", "#ffc93c"],
    chrome: "#121212",
  },
  {
    id: "confetti",
    name: "Confetti Press",
    tone: "Light",
    blurb: "Shelf cream, violet type, coral and cyan sparks.",
    swatches: ["#fdf3dd", "#fffaf0", "#23202a", "#6f52e0", "#fc6c7c"],
    chrome: "#fdf3dd",
  },
  {
    id: "citrus",
    name: "Citrus Zest",
    tone: "Light",
    blurb: "Leaf canvas, lime spark, deep forest ink.",
    swatches: ["#f4f7ea", "#ffffff", "#15210f", "#3f8a20", "#b6e34a"],
    chrome: "#f4f7ea",
  },
  {
    id: "tide",
    name: "Deep Tide",
    tone: "Dark",
    blurb: "Abyssal teal, bright aqua, quiet marine calm.",
    swatches: ["#05181c", "#0a2429", "#e9fbf7", "#2dd4bf", "#22d3ee"],
    chrome: "#05181c",
  },
  {
    id: "cherry",
    name: "Cherry Soda",
    tone: "Light",
    blurb: "Blush paper, cherry accent, dark plum type.",
    swatches: ["#fff1f4", "#ffffff", "#2a1018", "#d81b53", "#f27ba6"],
    chrome: "#fff1f4",
  },
  {
    id: "solar",
    name: "Solar Flare",
    tone: "Light",
    blurb: "Apricot wash, burnt orange, espresso ink.",
    swatches: ["#fdf4e9", "#fffdf9", "#231407", "#c2410c", "#efb63c"],
    chrome: "#fdf4e9",
  },
  {
    id: "mocha",
    name: "Mocha Nocturne",
    tone: "Dark",
    blurb: "Espresso canvas, caramel glow, cream type.",
    swatches: ["#17110d", "#221a14", "#f7efe5", "#e0a458", "#8b7764"],
    chrome: "#17110d",
  },
  {
    id: "blueprint",
    name: "Blueprint",
    tone: "Light",
    blurb: "Drafting-paper blue, navy ink, electric accent.",
    swatches: ["#eef3fb", "#ffffff", "#0b2038", "#1b5cff", "#37b6cf"],
    chrome: "#eef3fb",
  },
  {
    id: "voltage",
    name: "Voltage",
    tone: "Dark",
    blurb: "Graphite black with an electric-lime spark.",
    swatches: ["#0a0b0a", "#141614", "#f2f6ee", "#c8f751", "#96a291"],
    chrome: "#0a0b0a",
  },
];

const THEME_KEY = "shelf.theme";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function themeById(id) {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

function storedTheme() {
  try {
    return localStorage.getItem(THEME_KEY) ?? THEMES[0].id;
  } catch {
    return THEMES[0].id;
  }
}

function setTheme(id, { save = false } = {}) {
  const theme = themeById(id);
  state.theme = theme.id;
  document.documentElement.dataset.theme = theme.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.chrome);
  if (!save) return;
  try {
    localStorage.setItem(THEME_KEY, theme.id);
  } catch {
    /* private mode: the theme still applies for this visit */
  }
}

setTheme(storedTheme());

function applyTheme(id) {
  const commit = () => {
    setTheme(id, { save: true });
    render();
  };
  // A view transition cross-fades the old palette into the new one; browsers
  // without it (or with reduced motion, or a hidden tab) just swap instantly.
  let crossFade = false;
  if (typeof document.startViewTransition === "function" && !reduceMotion.matches && !document.hidden) {
    try {
      const transition = document.startViewTransition(commit);
      transition?.finished?.catch(() => {});
      crossFade = true;
    } catch {
      crossFade = false;
    }
  }
  if (!crossFade) commit();
  // The profile copy is what survives a sign-out and a new browser; the local
  // copy above only paints the next reload before the server answers.
  api("/api/preferences", {
    method: "POST",
    body: JSON.stringify({ theme: themeById(id).id }),
  }).catch(() => {});
  showToast(`${themeById(id).name} applied.`);
}

let captureTimers = [];
let toastTimer = 0;
const noteTimers = {};

/* ------------------------------------------------------------------ */
/* api                                                                 */
/* ------------------------------------------------------------------ */

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...options,
  });
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = { message: text };
  }
  if (!response.ok) {
    const error = new Error(payload?.message || payload?.error || response.statusText);
    error.status = response.status;
    error.code = payload?.error;
    throw error;
  }
  return payload;
}

function applyBootstrap(data) {
  state.user = data.user;
  state.mode = data.mode ?? "drive";
  state.storage = data.storage ?? { mode: data.mode ?? "drive", label: "Google Drive / BookShelf" };
  state.shelves = data.shelves ?? [];
  state.items = data.items ?? [];
  state.tree = data.tree ?? [];
  state.ai = data.ai ?? state.ai;
  // The reader's stored palette outranks this browser's copy: a fresh browser
  // or a new sign-in should not land on the default theme.
  const storedThemeId = data.preferences?.theme;
  if (storedThemeId && storedThemeId !== state.theme) setTheme(storedThemeId, { save: true });
  state.configured.ai = data.configured?.ai ?? state.ai?.ready ?? false;
  state.configured.google = data.configured?.google ?? state.configured.google;
  state.deploy = data.deploy ?? state.deploy;
  state.sync = data.sync
    ? { ...state.sync, pending: true, root: data.sync.root ?? "" }
    : { ...state.sync, pending: false, root: "" };
  state.knowledge = data.knowledge ?? state.knowledge;
  state.activity = data.activity ?? {};
  state.notes = {};
  for (const item of state.items) state.notes[item.id] = item.note ?? "";
}

let bootClock = 0;
const bootSteps = ["Checking your session", "Reading your shelf", "Building the knowledge graph"];

function startBootClock() {
  if (state.bootStep === 0) state.bootStartedAt = Date.now();
  window.clearInterval(bootClock);
  bootClock = window.setInterval(() => {
    const seconds = Math.round((Date.now() - (state.bootStartedAt ?? Date.now())) / 1000);
    const clock = document.querySelector("[data-boot-clock]");
    if (clock) clock.textContent = `${seconds}s`;
    if (seconds >= 8 && !state.bootSlow) {
      state.bootSlow = true;
      const hint = document.querySelector("[data-boot-hint]");
      if (hint) hint.hidden = false;
    }
  }, 400);
}

function stopBootClock() {
  window.clearInterval(bootClock);
  state.bootStartedAt = 0;
}

// Renders a screen immediately, then fills it in step by step, so a slow Drive
// read shows a labelled progress list instead of a blank page.
async function boot() {
  state.booted = false;
  state.bootStep = 0;
  state.bootSlow = false;
  state.loadError = "";
  render();
  startBootClock();

  const [configResult, meResult] = await Promise.allSettled([
    api("/api/config"),
    api("/api/me"),
  ]);
  if (configResult.status === "fulfilled") {
    const config = configResult.value ?? {};
    state.configured = { ...state.configured, ...(config.configured ?? {}) };
    state.deploy = config.deploy ?? state.deploy;
    state.redirectUri = config.redirectUri ?? "";
  }
  if (meResult.status === "rejected") state.loadError = meResult.reason?.message ?? "";
  const me = meResult.status === "fulfilled" ? meResult.value : null;

  if (me?.user) {
    state.bootStep = 1;
    render();
    try {
      applyBootstrap(await api("/api/bootstrap"));
      state.bootStep = 2;
      render();
    } catch (error) {
      state.loadError = error.message;
    }
  }

  state.bootStep = bootSteps.length;
  state.booted = true;
  stopBootClock();
  render();

  const params = new URLSearchParams(window.location.search);
  if (params.get("synced") === "1") {
    history.replaceState(null, "", window.location.pathname);
    if (state.sync.pending && !state.sync.autoTried) {
      state.sync.autoTried = true;
      window.setTimeout(runSync, 350);
    }
  }
}

function storageShortLabel() {
  const label = state.storage?.label ?? "BookShelf";
  const parts = label.split(/[\\/]/).filter(Boolean);
  return parts.length ? `${parts[parts.length - 1]}/` : "BookShelf/";
}

async function openLocalFolder(path) {
  state.authError = "";
  state.opening = true;
  render();
  try {
    await api("/api/local/start", {
      method: "POST",
      body: JSON.stringify({ path }),
    });
    await boot();
  } catch (error) {
    state.opening = false;
    state.authError = error.message;
    render();
  }
}

const shelfById = (id) => state.shelves.find((shelf) => shelf.id === id);
const shelfOfItem = (item) => (item.shelves.length ? shelfById(item.shelves[0]) : null);
const backlinkCount = (item) =>
  state.items.filter(
    (other) => other.id !== item.id && other.topics.some((topic) => item.topics.includes(topic))
  ).length;

/* ------------------------------------------------------------------ */
/* graph layout                                                        */
/* ------------------------------------------------------------------ */

const GRAPH_W = 1000;
const GRAPH_H = 620;
const MAX_GRAPH_LINKS = 200;

function layoutGraph(nodes, edges) {
  const clusters = [...new Set(nodes.map((node) => node.cluster ?? "none"))].sort();
  const points = nodes.map((node, index) => {
    const clusterIndex = Math.max(0, clusters.indexOf(node.cluster ?? "none"));
    const angle =
      (clusterIndex / Math.max(clusters.length, 1)) * Math.PI * 2 + ((index % 5) - 2) * 0.09;
    const radius = node.kind === "shelf" ? 80 : 190;
    return {
      ...node,
      x: GRAPH_W / 2 + Math.cos(angle) * radius + (((index * 53) % 36) - 18),
      y: GRAPH_H / 2 + Math.sin(angle) * radius + (((index * 31) % 36) - 18),
    };
  });
  const map = new Map(points.map((point) => [point.id, point]));

  for (let iter = 0; iter < 260; iter += 1) {
    for (let a = 0; a < points.length; a += 1) {
      for (let b = a + 1; b < points.length; b += 1) {
        const p = points[a];
        const q = points[b];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const dist = Math.max(Math.hypot(dx, dy), 1);
        const room = 24 + p.r + q.r;
        if (dist > room * 2.4) continue;
        const force = ((room * room) / (dist * dist)) * 0.5;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        p.x -= fx;
        p.y -= fy;
        q.x += fx;
        q.y += fy;
      }
    }

    for (const edge of edges) {
      const p = map.get(edge.source);
      const q = map.get(edge.target);
      if (!p || !q) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const dist = Math.max(Math.hypot(dx, dy), 1);
      const rest = 66 + p.r + q.r + (edge.kind === "relates" ? 34 : 0);
      const pull = (dist - rest) * (edge.kind === "co-occurs" ? 0.016 : 0.012);
      p.x += (dx / dist) * pull;
      p.y += (dy / dist) * pull;
      q.x -= (dx / dist) * pull;
      q.y -= (dy / dist) * pull;
    }

    for (const point of points) {
      point.x += (GRAPH_W / 2 - point.x) * 0.004;
      point.y += (GRAPH_H / 2 - point.y) * 0.004;
      point.x = Math.max(50, Math.min(GRAPH_W - 50, point.x));
      point.y = Math.max(40, Math.min(GRAPH_H - 40, point.y));
    }
  }

  return points;
}

function buildGraph() {
  const knowledge = state.knowledge;
  const config = state.graph;
  if (!knowledge) return { nodes: [], edges: [], truncated: false, total: 0 };

  const linkNodes = knowledge.nodes.filter((node) => node.kind === "link");
  const shownLinks = config.showLinks ? linkNodes.slice(0, MAX_GRAPH_LINKS) : [];
  const shownLinkIds = new Set(shownLinks.map((node) => node.id));

  const nodes = knowledge.nodes.filter((node) => {
    if (node.kind === "concept") return config.showConcepts;
    if (node.kind === "shelf") return config.showShelves;
    return config.showLinks && shownLinkIds.has(node.id);
  });
  const visible = new Set(nodes.map((node) => node.id));

  const edges = knowledge.edges.filter((edge) => {
    if (!visible.has(edge.source) || !visible.has(edge.target)) return false;
    if (edge.kind === "co-occurs") return config.showConcepts;
    if (edge.kind === "relates") return config.showLinks;
    return true;
  });

  return {
    nodes: layoutGraph(nodes, edges),
    edges,
    truncated: linkNodes.length > shownLinks.length,
    total: linkNodes.length,
  };
}

/* ------------------------------------------------------------------ */
/* auth screens                                                        */
/* ------------------------------------------------------------------ */

function configWarningsHTML() {
  if (state.configured.google) return "";
  return `<div class="config-warn landing-warn">
    <span class="label">${icon("shield", 12)} Google sync is optional</span>
    <ul><li>The local folder works without an account. To sync it with Drive, add <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to <code>.env</code> and register this redirect URI in <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud → Credentials</a>: <code>${esc(
      state.redirectUri || "http://localhost:5180/auth/google/callback"
    )}</code></li></ul>
  </div>`;
}

function signInHTML() {
  const local = state.deploy.localFolder;
  return `<div class="landing">
    <header class="landing-nav">
      <span class="landing-brand">${logoHTML(30)}<span class="landing-word">Shelf</span></span>
      <span class="landing-flag mono">LOCAL-FIRST · OKF v0.3</span>
      <a class="landing-link" href="#how">How it works</a>
    </header>

    <main class="landing-hero">
      <div class="landing-copy">
        <span class="label">${icon("spark", 12)} A shelf that reads back to you</span>
        <h1>Never lose<br />the reason<br /><em>you saved it.</em></h1>
        <p class="landing-lede">Paste any link — an article, a repo, a post — and Shelf writes the note you would have written: the gist, the key points, where it will be useful. The notes live as plain Markdown on your disk and link to each other, so your shelf gets sharper every time you save.</p>
        <div class="landing-points">
          <span>${icon("check", 14)}No account needed</span>
          <span>${icon("check", 14)}Plain Markdown on your disk</span>
          <span>${icon("check", 14)}Your own model key</span>
        </div>

        ${
          local
            ? `<form class="landing-open" data-local-form>
                <div class="url-field">${icon("folder", 16)}<input class="url-input" name="path" value="BookShelf" spellcheck="false" placeholder="C:\\Users\\you\\Documents\\BookShelf" /></div>
                <button class="btn primary" type="submit" ${state.opening ? "disabled" : ""}>${state.opening ? `<span class="spinner"></span>Opening…` : `Open local folder ${icon("arrow", 15)}`}</button>
              </form>
              <p class="landing-fine mono">Markdown stays on this machine. Nothing is uploaded.</p>
              ${state.configured.google ? `<div class="landing-or"><span>or keep it in Drive</span></div>` : ""}`
            : `<p class="landing-fine mono">This deployment has no local disk. Use Google Drive below.</p>`
        }

        ${
          state.configured.google
            ? `<a class="landing-google" href="/auth/google">
          <span class="landing-google-icon">${icon("cloud", 17)}</span>
          <span class="landing-google-copy"><strong>Continue with Google</strong><span>Keep the same shelf on every device</span></span>
          ${icon("chevron", 16)}
        </a>`
            : ""
        }
        ${state.authError ? `<p class="auth-error">${esc(state.authError)}</p>` : ""}
      </div>

      <div class="landing-visual" aria-hidden="true">
        <div class="demo-glow"></div>
        <article class="demo-note">
          <div class="demo-note-top"><span class="demo-dot"></span><span class="mono">GitHub · saved just now</span><span class="demo-ai">${icon("spark", 11)}read</span></div>
          <h2>Retrieval that fits in a notes app</h2>
          <p class="demo-summary">A practical walkthrough of lexical retrieval over your own Markdown, with the numbers behind why it beats embeddings below ten thousand notes.</p>
          <div class="demo-block"><span class="label">Key points</span>
            <span class="demo-line"><i></i>BM25 matched embeddings on 8 of 10 test queries</span>
            <span class="demo-line"><i></i>Index rebuilds in 40 ms for 6k notes</span>
            <span class="demo-line"><i></i>Hybrid reranking only paid off past 20k notes</span>
          </div>
          <div class="demo-chips"><span>retrieval</span><span>search</span><span>notes</span></div>
        </article>
        <div class="demo-side">
          <div class="demo-mini demo-useful">
            <span class="label">${icon("arrow", 11)} Where this is useful</span>
            <p>Choosing the search layer for your own notes app.</p>
          </div>
          <div class="demo-mini demo-link">
            <span class="label">${icon("link", 11)} Connects to</span>
            <p>“Semantic search is not a feature” — 2 shared concepts</p>
          </div>
          <div class="demo-graph">
            <svg viewBox="0 0 220 120">
              <line x1="40" y1="34" x2="108" y2="60" /><line x1="108" y1="60" x2="176" y2="30" /><line x1="108" y1="60" x2="150" y2="98" /><line x1="108" y1="60" x2="52" y2="92" />
              <circle cx="40" cy="34" r="7" fill="#c9f07a" /><circle cx="176" cy="30" r="6" fill="#c9bcf5" /><circle cx="52" cy="92" r="5" fill="#fadd7c" /><circle cx="150" cy="98" r="6" fill="#8be4b6" />
              <circle cx="108" cy="60" r="13" fill="#fa9387" />
            </svg>
            <span class="mono">11 nodes · 11 edges</span>
          </div>
        </div>
      </div>
    </main>

    <section class="landing-flow" id="how">
      <header class="flow-head">
        <span class="flow-kicker mono">How it works</span>
        <h2>A link goes in.<br />A note you can <em>think with</em> comes out.</h2>
        <p>Five steps, all with your own model key: Shelf fetches the page, the model writes the note, and the note lands on your disk as a file you own.</p>
      </header>

      <ol class="flow-track">
        <li class="flow-node">
          <span class="flow-icon">${icon("link", 15)}</span>
          <span class="flow-step mono">01</span>
          <h3>You paste a link</h3>
          <p>An article, a repo, a paper, a post — anything with a URL.</p>
          <div class="flow-art">
            <span class="flow-file">https://…/retrieval-fits</span>
          </div>
        </li>
        <li class="flow-node">
          <span class="flow-icon">${icon("refresh", 15)}</span>
          <span class="flow-step mono">02</span>
          <h3>Shelf reads the page</h3>
          <p>Fetches it, strips menus and boilerplate, keeps the prose.</p>
          <div class="flow-art">
            <span class="flow-chip">nav removed</span>
            <span class="flow-chip">3,140 words</span>
          </div>
        </li>
        <li class="flow-node">
          <span class="flow-icon">${icon("spark", 15)}</span>
          <span class="flow-step mono">03</span>
          <h3>Your model writes the note</h3>
          <p>Gist, five to seven specifics, why it matters, where it helps.</p>
          <div class="flow-art">
            <span class="flow-art-line"><i></i>BM25 beat embeddings 8 of 10</span>
            <span class="flow-art-line"><i></i>Index rebuilds in 40 ms</span>
          </div>
        </li>
        <li class="flow-node">
          <span class="flow-icon">${icon("folder", 15)}</span>
          <span class="flow-step mono">04</span>
          <h3>It lands as a file</h3>
          <p>Markdown with frontmatter, in your folder, open in any editor.</p>
          <div class="flow-art">
            <span class="flow-file">notes/retrieval-fits.md<br />topics: [retrieval, search]</span>
          </div>
        </li>
        <li class="flow-node">
          <span class="flow-icon">${icon("graph", 15)}</span>
          <span class="flow-step mono">05</span>
          <h3>Notes connect — and answer</h3>
          <p>Shared concepts link them; ask the shelf and answers come with citations.</p>
          <div class="flow-art">
            <span class="flow-chip">11 nodes</span>
            <span class="flow-chip">cited answers</span>
          </div>
        </li>
      </ol>

      <div class="flow-loop">
        <span class="flow-loop-arrow mono">↺</span>
        <p><strong>Then it loops.</strong> Each new note links to the ones it shares concepts with, and the weekly wrapup brings back what you saved and never reopened — so the shelf answers better the longer you use it.</p>
      </div>
    </section>

    <footer class="landing-foot">
      <span class="mono">Files you can read in any editor · Drive sync is optional</span>
      <a class="landing-link" href="/privacy">Privacy</a>
      <a class="landing-link" href="/terms">Terms</a>
      <details class="landing-help">
        <summary>Why does Google say “unverified app”?</summary>
        <p>That screen appears while the OAuth consent screen is in Testing. Publish it under Google Cloud → Google Auth Platform → Audience → Publish app and the warning goes away: Shelf only asks for openid, email, profile and drive.file, so no scope review is needed. Only the app name and logo on the consent screen require a light brand verification.</p>
      </details>
      ${configWarningsHTML()}
    </footer>
  </div>`;
}

function errorScreenHTML() {
  return `<div class="auth-shell">
    <div class="auth-card">
      <div class="auth-brand">${logoHTML(30)}<span class="brand-word">SHELF</span></div>
      <h1>Could not open your shelf.</h1>
      <p class="auth-sub">${esc(state.loadError)}</p>
      <div class="auth-actions">
        <button class="btn primary" data-action="reload">${icon("refresh", 16)}Try again</button>
        <button class="btn ghost" data-action="logout">Sign out</button>
      </div>
    </div>
  </div>`;
}

function bootHTML() {
  return `<div class="auth-shell boot-shell"><div class="auth-card boot">
    <div class="auth-brand">${logoHTML(34)}<span class="brand-word">SHELF</span><span class="mono muted boot-clock" data-boot-clock>0s</span></div>
    <h2 class="boot-title">Opening your shelf</h2>
    <ol class="boot-steps">
      ${bootSteps
        .map((text, index) => {
          const stateName = state.bootStep > index ? "done" : state.bootStep === index ? "running" : "";
          return `<li class="boot-step ${stateName}"><span class="step-mark">${
            state.bootStep > index ? icon("check", 11) : `<span class="step-dot"></span>`
          }</span><span>${esc(text)}</span>${stateName === "running" ? `<span class="spinner sm"></span>` : ""}</li>`;
        })
        .join("")}
    </ol>
    <div class="boot-bar"><span style="width:${(state.bootStep / bootSteps.length) * 100}%"></span></div>
    <p class="boot-hint" data-boot-hint ${state.bootSlow ? "" : "hidden"}>Still going. A large Drive folder or a slow network can take a little longer — the screen will fill in as soon as it is ready.</p>
  </div></div>`;
}

/* ------------------------------------------------------------------ */
/* shell                                                               */
/* ------------------------------------------------------------------ */

function sidebarHTML() {
  const total = state.items.length;
  const unsorted = state.items.filter((item) => item.shelves.length === 0).length;
  const topicCount = new Set(state.items.flatMap((item) => item.topics)).size;
  const view = state.view;
  const on = (kind, id) =>
    view.kind === kind && (kind !== "shelf" || view.id === id) ? " on" : "";

  return `<aside class="sidebar${state.menuOpen ? " open" : ""}" id="shelf-nav">
    <div class="brand">${logoHTML(28)}<span class="brand-word">SHELF</span><button class="icon-btn drawer-close" data-action="menu-close" aria-label="Close menu">${icon("close", 16)}</button></div>
    <nav class="nav">
      ${labelHTML("01", "Library", "nav-label")}
      <button class="nav-item${on("home")}" data-action="nav" data-nav="home">${icon("home", 17)}Home<span class="count">${total}</span></button>
      <button class="nav-item${on("inbox")}" data-action="nav" data-nav="inbox">${icon("inbox", 17)}Inbox${unsorted ? `<span class="count hot">${unsorted}</span>` : ""}</button>
      <button class="nav-item${on("graph")}" data-action="nav" data-nav="graph">${icon("graph", 17)}Graph<span class="count">${topicCount}</span></button>
      ${labelHTML("02", "Knowledge", "nav-label")}
      <button class="nav-item${on("knowledge")}" data-action="nav" data-nav="knowledge">${icon("spark", 17)}Concepts<span class="count">${topicCount}</span></button>
      <button class="nav-item${on("chat")}" data-action="nav" data-nav="chat">${icon("link", 17)}Ask the shelf</button>
      <button class="nav-item${on("review")}" data-action="nav" data-nav="review">${icon("check", 17)}Review<span class="count">${state.knowledge?.stats?.unread ?? 0}</span></button>
      ${labelHTML("03", "Setup", "nav-label")}
      <button class="nav-item${on("settings")}" data-action="nav" data-nav="settings">${icon("settings", 17)}Models &amp; sync${state.ai?.ready ? "" : `<span class="count hot">!</span>`}</button>
      <button class="nav-item${on("themes")}" data-action="nav" data-nav="themes">${icon("palette", 17)}Themes</button>
      ${labelHTML("04", "Shelves", "nav-label")}
      <div class="shelf-list">
        ${state.shelves
          .map(
            (shelf) =>
              `<button class="nav-item shelf-nav${on("shelf", shelf.id)}" data-action="nav" data-nav="shelf" data-id="${shelf.id}"><span class="spine-dot" style="background:${shelf.color}"></span>${esc(shelf.name)}</button>`
          )
          .join("")}
        <button class="nav-item shelf-new" data-action="shelf-new">${icon("plus", 15)}New shelf</button>
      </div>
    </nav>
    <div class="sidebar-foot">
      <div class="drawer-actions">${aiControlHTML()}<button class="btn ghost sm" data-action="logout">${icon("exit", 14)}Sign out</button></div>
      <div class="vault-card">
        ${labelHTML("05", "Vault")}
        <div class="vault-path" title="${esc(state.storage?.label ?? "")}">${state.mode === "local" ? icon("folder", 15) : icon("cloud", 15)}<span>${esc(storageShortLabel())}</span></div>
        <button class="link-btn" data-action="nav" data-nav="vault">Browse files ${icon("arrow", 14)}</button>
        ${
          state.mode === "local" && !state.deploy.serverless && state.configured.google
            ? `<a class="link-btn sync-link" href="/auth/google?sync=1">${icon("cloud", 14)}Sync to Google</a>`
            : state.sync.pending
              ? `<button class="link-btn sync-link" data-action="sync-run">${icon("sync", 14)}Copy to Drive</button>`
              : ""
        }
      </div>
      <p class="local-note"><span class="dot"></span>${state.mode === "local" ? "Local folder. Notes are Markdown on this machine." : "Drive-backed. Notes are Markdown you own."}</p>
    </div>
  </aside>`;
}

const shortModel = (id) =>
  String(id ?? "")
    .replace(/:free$/, "")
    .replace(/^[a-z0-9-]+\//i, "");

function aiControlHTML() {
  const ai = state.ai ?? {};
  const ready = Boolean(ai.ready);
  return `<button class="ai-pill${ready ? "" : " warn"}" data-action="nav" data-nav="settings" title="${esc(
    ready ? `${ai.label} · ${ai.model}` : "No provider key yet — open Settings"
  )}">
    <span class="ai-dot"></span><span class="ai-pill-text">${esc(ready ? shortModel(ai.model) : "Add a model key")}</span>${icon("chevron", 12)}
  </button>`;
}

function userHTML() {
  if (!state.user) return "";
  const initials = state.user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return `<span class="user-chip">
    ${state.user.picture ? `<img class="avatar" src="${esc(state.user.picture)}" alt="" />` : `<span class="avatar initials">${esc(initials)}</span>`}
    <span class="user-name">${esc(state.user.name)}</span>
  </span>`;
}

function headerHTML() {
  return `<header class="header">
    <button class="icon-btn menu-btn" data-action="menu-toggle" aria-label="Open menu" aria-controls="shelf-nav" aria-expanded="${state.menuOpen}">${icon("menu", 18)}</button>
    <button class="search-trigger" data-action="search-open">${icon("search", 16)}<span>Search shelves, links and topics</span><kbd>⌘K</kbd></button>
    <div class="header-right">
      ${aiControlHTML()}
      ${userHTML()}
      <button class="icon-btn" data-action="logout" title="Sign out" aria-label="Sign out">${icon("exit", 16)}</button>
      <button class="btn primary sm capture-btn" data-action="capture-open" aria-label="Paste a link">${icon("plus", 15)}<span class="capture-label">Paste a link</span></button>
    </div>
  </header>`;
}

/* ------------------------------------------------------------------ */
/* library                                                             */
/* ------------------------------------------------------------------ */

const QUOTES = [
  { text: "A reader lives a thousand lives before he dies. The man who never reads lives only one.", who: "George R.R. Martin" },
  { text: "I cannot live without books.", who: "Thomas Jefferson" },
  { text: "The more that you read, the more things you will know. The more that you learn, the more places you'll go.", who: "Dr. Seuss" },
  { text: "Live as if you were to die tomorrow. Learn as if you were to live forever.", who: "Mahatma Gandhi" },
  { text: "An investment in knowledge pays the best interest.", who: "Benjamin Franklin" },
  { text: "There is no friend as loyal as a book.", who: "Ernest Hemingway" },
  { text: "Education is the most powerful weapon which you can use to change the world.", who: "Nelson Mandela" },
  { text: "Learning never exhausts the mind.", who: "Leonardo da Vinci" }
];

function currentQuote() {
  const day = Math.floor(Date.now() / 86400000);
  return QUOTES[(((day + state.quoteIndex) % QUOTES.length) + QUOTES.length) % QUOTES.length];
}

function homeHTML() {
  const items = state.items;
  const quote = currentQuote();
  const unsorted = items.filter((item) => item.shelves.length === 0).length;
  const topicCount = new Set(items.flatMap((item) => item.topics)).size;
  const recent = items.slice(0, 5);

  return `<div class="page">
    <section class="hero">
      <div class="hero-copy">
        ${labelHTML("00", "Book shelf")}
        <h1>Paste a link.<br />Get a note<br />worth keeping.</h1>
        <p class="hero-sub">A LinkedIn post, a repo, an article — drop the link and Shelf reads it, writes the note you would have written yourself, files it on a shelf and links it into your knowledge graph. ${state.mode === "local" ? "It all stays in a folder on this machine." : "It all stays in a BookShelf folder you own in Drive."}</p>
        <div class="hero-actions">
          <button class="btn primary" data-action="capture-open">${icon("plus", 16)}Paste a link</button>
          <button class="btn ghost" data-action="nav" data-nav="graph">See the graph ${icon("arrow", 15)}</button>
        </div>
      </div>
      <figure class="quote-card">
        <span class="quote-glyph" aria-hidden="true">“</span>
        <blockquote class="quote-text">${esc(quote.text)}</blockquote>
        <figcaption class="quote-who">${esc(quote.who)}</figcaption>
        <div class="quote-foot">
          <span class="quote-tag">Reading fuel</span>
          <button class="quote-next" type="button" data-action="quote-next">${icon("refresh", 12)}Another</button>
        </div>
      </figure>
    </section>

    <div class="stats">
      <div class="stat"><span class="stat-num">${items.length}</span><span class="stat-label">links saved</span><span class="stat-note">${state.mode === "local" ? "Markdown on this disk" : "Markdown in Drive"}</span></div>
      <div class="stat"><span class="stat-num">${state.shelves.length}</span><span class="stat-label">shelves</span><span class="stat-note">each one a folder</span></div>
      <div class="stat"><span class="stat-num">${topicCount}</span><span class="stat-label">topics</span><span class="stat-note">graph hubs</span></div>
      <button class="stat stat-btn" data-action="nav" data-nav="inbox"><span class="stat-num">${unsorted}</span><span class="stat-label">in inbox</span><span class="stat-note">waiting for a shelf →</span></button>
    </div>

    <button class="review-teaser" data-action="nav" data-nav="review">
      <span class="review-teaser-main">
        <span class="label">${icon("spark", 12)} This ${weekSnapshot().saved ? "week" : "month"}</span>
        <span class="review-teaser-title">${weekSnapshot().saved} saved this week · ${weekSnapshot().neverOpen} never reopened</span>
        <span class="review-teaser-sub">The wrapup brings back the links you forgot, with the reason they mattered.</span>
      </span>
      <span class="btn ghost sm">Open the wrapup ${icon("arrow", 14)}</span>
    </button>

    <section class="block">
      <div class="section-head">
        ${labelHTML("01", "Your shelves")}
        <span class="section-meta">${state.shelves.length} shelves · ${items.length} links</span>
      </div>
      <div class="shelf-grid">
        ${state.shelves
          .map((shelf) => {
            const shelfItems = items.filter((item) => item.shelves.includes(shelf.id));
            return `<button class="shelf-card" data-action="nav" data-nav="shelf" data-id="${shelf.id}">
              <span class="shelf-spine" style="background:${shelf.color}"></span>
              <span class="shelf-body">
                <span class="shelf-top"><span class="shelf-name">${esc(shelf.name)}</span><span class="shelf-count">${shelfItems.length}</span></span>
                <span class="shelf-note">${esc(shelf.note || "No description yet.")}</span>
                <span class="shelf-foot">
                  ${shelfItems
                    .slice(0, 3)
                    .map(() => `<span class="mini-dot" style="background:${shelf.color}"></span>`)
                    .join("")}
                  <span class="shelf-created">${esc(shelf.created ?? "")}</span>
                </span>
              </span>
            </button>`;
          })
          .join("")}
      </div>
    </section>

    <section class="block">
      <div class="section-head">
        ${labelHTML("02", "Recently saved")}
        <span class="section-meta">newest first</span>
      </div>
      ${
        recent.length
          ? `<div class="list">
              ${recent
                .map((item) => {
                  const shelf = shelfOfItem(item);
                  return `<button class="item-row" data-action="open-item" data-id="${item.id}">
                    ${monogramHTML(item.source)}
                    <span class="row-main">
                      <span class="row-title">${esc(item.title)}</span>
                      <span class="row-summary">${esc(item.summary)}</span>
                    </span>
                    <span class="row-meta">
                      <span class="mono muted">${esc(item.source)} · ${esc(item.saved)}</span>
                      ${shelf ? shelfChipHTML(shelf) : `<span class="shelf-chip empty">Inbox</span>`}
                    </span>
                  </button>`;
                })
                .join("")}
            </div>`
          : `<div class="empty"><p>Nothing saved yet.</p><span>Paste your first link and Shelf will read it, summarise it and suggest a shelf.</span></div>`
      }
    </section>
  </div>`;
}

function shelfPageHTML() {
  const view = state.view;
  const shelf = state.shelves.find((entry) => entry.id === view.id) ?? state.shelves[0];
  if (!shelf) {
    return `<div class="page"><div class="empty"><p>No shelves yet.</p><span>They appear after your first signed-in visit.</span></div></div>`;
  }
  const shelfItems = state.items.filter((item) => item.shelves.includes(shelf.id));
  const sources = ["All", "Article", "GitHub", "LinkedIn", "arXiv", "YouTube"].filter(
    (source) => source === "All" || shelfItems.some((item) => item.source === source)
  );
  const filter = sources.includes(state.shelfFilter) ? state.shelfFilter : "All";
  const shown = filter === "All" ? shelfItems : shelfItems.filter((item) => item.source === filter);

  return `<div class="page">
    <div class="crumbs">
      <button class="crumb-link" data-action="nav" data-nav="home">Library</button>
      <span>/</span><span>${esc(shelf.name)}</span>
    </div>

    <section class="shelf-hero" style="--shelf:${shelf.color}">
      <span class="shelf-hero-spine"></span>
      <div class="shelf-hero-body">
        ${labelHTML("01", "Shelf")}
        <h1 class="shelf-title">${esc(shelf.name)}</h1>
        <p class="shelf-desc">${esc(shelf.note || "No description yet.")}</p>
        <div class="shelf-hero-foot">
          <span class="badge">${shelfItems.length} links</span>
          ${shelf.created ? `<span class="badge">${esc(shelf.created)}</span>` : ""}
          <span class="mono muted">BookShelf/Shelves/${esc(shelf.folderName ?? shelf.name)}/</span>
          <button class="btn ghost sm shelf-delete" data-action="shelf-delete" data-id="${shelf.id}">${icon("close", 13)}Delete shelf</button>
        </div>
      </div>
    </section>

    <div class="section-head">
      <div class="chips">
        ${sources
          .map(
            (source) =>
              `<button class="chip${filter === source ? " on" : ""}" data-action="filter" data-source="${source}">${source}${
                source !== "All"
                  ? `<span class="chip-count">${shelfItems.filter((item) => item.source === source).length}</span>`
                  : ""
              }</button>`
          )
          .join("")}
      </div>
      <span class="section-meta">summarised by free models</span>
    </div>

    ${
      shown.length === 0
        ? `<div class="empty"><p>Nothing here yet.</p><span>Paste a link and Shelf will suggest this shelf if it fits.</span></div>`
        : `<div class="flip-grid">
            ${shown
              .map(
                (item) => `<button class="flip-card" data-action="flip-open" data-id="${item.id}" aria-label="Open ${esc(item.title)}">
                  <span class="fc-top">
                    ${monogramHTML(item.source)}
                    <span class="mono muted">${esc(item.source)}</span>
                    <span class="fc-ext">${icon("external", 13)}</span>
                  </span>
                  <span class="fc-title">${esc(item.title)}</span>
                  <span class="fc-sum">${esc(item.summary || "No summary yet.")}</span>
                  <span class="fc-foot">
                    <span class="mini-tags">${item.tags
                      .slice(0, 2)
                      .map((tag) => `<span class="mini-tag">${esc(tag)}</span>`)
                      .join("")}${
                        item.tags.length > 2
                          ? `<span class="mini-tag more">+${item.tags.length - 2}</span>`
                          : ""
                      }</span>
                  </span>
                </button>`
              )
              .join("")}
          </div>`
    }
  </div>`;
}

function fileSelectHTML(item, suggestedId = "") {
  const targets = state.shelves.filter((shelf) => !item.shelves.includes(shelf.id));
  const ordered = [
    ...targets.filter((shelf) => shelf.id === suggestedId),
    ...targets.filter((shelf) => shelf.id !== suggestedId),
  ];
  const moving = isBusy(`move:${item.id}`);
  return `<select class="shelf-select file-select${moving ? " busy" : ""}" data-file-item data-id="${item.id}" aria-label="Move to a shelf" ${moving ? "disabled" : ""}>
    <option value="" selected>${moving ? "Filing…" : "Move to shelf…"}</option>
    ${ordered
      .map(
        (shelf) =>
          `<option value="${shelf.id}">${esc(shelf.name)}${shelf.id === suggestedId ? " · suggested" : ""}</option>`
      )
      .join("")}
    <option value="__new">+ New shelf…</option>
  </select>`;
}

function inboxHTML() {
  const unsorted = state.items.filter((item) => item.shelves.length === 0);

  return `<div class="page">
    <div class="page-head">
      <div>
        ${labelHTML("01", "Inbox")}
        <h1 class="page-title">Not filed yet.</h1>
        <p class="page-sub">Shelf already read these. Accept the suggestion, or open one and pick a shelf yourself.</p>
      </div>
      <button class="btn primary" data-action="capture-open">${icon("plus", 16)}Paste a link</button>
    </div>

    ${
      unsorted.length === 0
        ? `<div class="empty"><p>Inbox zero.</p><span>Every saved link has a shelf.</span></div>`
        : `<div class="inbox-list">
            ${unsorted
              .map((item) => {
                const suggestion = item.suggestedShelf
                  ? { shelfId: item.suggestedShelf, confidence: item.suggestedConfidence }
                  : null;
                const shelf = suggestion ? shelfById(suggestion.shelfId) : null;
                return `<div class="inbox-row">
                  ${monogramHTML(item.source)}
                  <div class="row-main">
                    <button class="row-title-btn" data-action="open-item" data-id="${item.id}">${esc(item.title)}</button>
                    <span class="row-summary">${esc(item.summary)}</span>
                    <span class="mini-tags">${item.topics
                      .slice(0, 3)
                      .map((topic) => `<span class="mini-tag">${esc(TOPIC_LABELS[topic] ?? topic)}</span>`)
                      .join("")}</span>
                  </div>
                  <div class="inbox-action">
                    ${isBusy(`move:${item.id}`) ? `<span class="row-busy"><span class="spinner sm"></span>Filing…</span>` : ""}
                    <span class="suggest-line">${icon("spark", 13)}${
                      shelf
                        ? `suggested shelf${suggestion.confidence ? ` · ${suggestion.confidence}%` : ""}`
                        : "no suggestion yet"
                    }</span>
                    ${fileSelectHTML(item, shelf ? shelf.id : "")}
                  </div>
                </div>`;
              })
              .join("")}
          </div>`
    }
  </div>`;
}

/* ------------------------------------------------------------------ */
/* graph page                                                          */
/* ------------------------------------------------------------------ */

function graphPageHTML() {
  const { nodes, edges, truncated, total } = buildGraph();
  const map = new Map(nodes.map((node) => [node.id, node]));
  const config = state.graph;

  return `<div class="page">
    <div class="page-head">
      <div>
        ${labelHTML("01", "Graph")}
        <h1 class="page-title">Your links, connected.</h1>
        <p class="page-sub">Concepts that keep appearing together, the links that carry them, and the bridges between themes — read from the Markdown in your shelf.</p>
      </div>
      <span class="badge">${icon("graph", 14)}${nodes.length} nodes · ${edges.length} edges</span>
    </div>

    ${
      state.items.length === 0
        ? `<div class="empty"><p>The graph is empty.</p><span>Save a link and the concepts it covers become hubs here.</span></div>`
        : `<section class="graph-card">
            <div class="graph-tools">
              <button class="chip${config.showConcepts ? " on" : ""}" data-action="graph-toggle" data-key="showConcepts">Concepts</button>
              <button class="chip${config.showLinks ? " on" : ""}" data-action="graph-toggle" data-key="showLinks">Links</button>
              <button class="chip${config.showShelves ? " on" : ""}" data-action="graph-toggle" data-key="showShelves">Shelves</button>
              <span class="graph-hint">hover to trace · click a concept for its page${truncated ? ` · showing ${nodes.filter((node) => node.kind === "link").length} of ${total} links` : ""}</span>
            </div>

            <svg class="graph-svg" viewBox="0 0 ${GRAPH_W} ${GRAPH_H}">
              <g>
                ${edges
                  .map((edge) => {
                    const from = map.get(edge.source);
                    const to = map.get(edge.target);
                    if (!from || !to) return "";
                    return `<line class="graph-edge" data-source="${edge.source}" data-target="${edge.target}" x1="${from.x.toFixed(1)}" y1="${from.y.toFixed(1)}" x2="${to.x.toFixed(1)}" y2="${to.y.toFixed(1)}" stroke="#2b2a27" stroke-opacity="0.16" stroke-width="1.2" />`;
                  })
                  .join("")}
              </g>
              <g>
                ${nodes
                  .map((node) => {
                    const label =
                      node.kind === "link" && node.label.length > 34
                        ? `${node.label.slice(0, 34)}…`
                        : node.label;
                    const text =
                      node.kind === "concept"
                        ? `<text y="${node.r + 15}" text-anchor="middle" class="graph-label strong">${esc(label)}</text>`
                        : node.kind === "shelf"
                          ? `<text y="${node.r + 14}" text-anchor="middle" class="graph-label shelf">${esc(label)}</text>`
                          : `<text y="${node.r + 12}" text-anchor="middle" class="graph-label item">${esc(label)}</text>`;
                    return `<g class="gnode g-${node.kind}${node.id === config.selected ? " focus" : ""}" data-node="${esc(node.id)}" data-kind="${node.kind}" transform="translate(${node.x.toFixed(1)} ${node.y.toFixed(1)})">
                      <title>${esc(node.label)}${node.sublabel ? ` — ${esc(node.sublabel)}` : ""}</title>
                      <circle r="${node.r}" fill="${node.color}" stroke="#2b2a27" stroke-width="${node.kind === "concept" ? 2.2 : 1.7}" />
                      ${text}
                    </g>`;
                  })
                  .join("")}
              </g>
            </svg>

            <div class="graph-legend">
              ${(state.knowledge?.clusters ?? []).map((cluster) => `<button class="legend-item" data-action="concept-open" data-id="${esc(cluster.concepts[0] ?? "")}"><i style="background:${cluster.color}"></i>${esc(cluster.label)}</button>`).join("")}
              <span class="legend-item"><i class="item-dot"></i>link</span>
              <span class="legend-item"><i class="ring-dot"></i>shelf</span>
            </div>
          </section>`
    }
  </div>`;
}

/* ------------------------------------------------------------------ */
/* knowledge layer                                                     */
/* ------------------------------------------------------------------ */

function weekSnapshot() {
  const weekAgo = Date.now() - 7 * 86400000;
  let saved = 0;
  let neverOpen = 0;
  for (const item of state.items) {
    const time = Date.parse(String(item.saved ?? ""));
    if (Number.isFinite(time) && time >= weekAgo) saved += 1;
    if (!state.activity[item.id]?.opens) neverOpen += 1;
  }
  return { saved, neverOpen };
}

function conceptsOfItem(item) {
  if (Array.isArray(item.concepts) && item.concepts.length) return item.concepts;
  return (item.topics ?? []).map((topic) => ({ id: topic, label: TOPIC_LABELS[topic] ?? topic }));
}

const conceptById = (id) => state.knowledge?.concepts.find((concept) => concept.id === id) ?? null;

function relatedItemsOf(itemId) {
  const knowledge = state.knowledge;
  if (!knowledge) return [];
  const node = `link:${itemId}`;
  const ids = knowledge.edges
    .filter((edge) => edge.kind === "relates" && (edge.source === node || edge.target === node))
    .map((edge) => (edge.source === node ? edge.target : edge.source))
    .map((id) => id.replace(/^link:/, ""));
  return ids.map((id) => byId(state.items, id)).filter(Boolean).slice(0, 4);
}

function conceptCardHTML(concept) {
  return `<button class="concept-card" data-action="concept-open" data-id="${esc(concept.id)}">
    <span class="concept-top"><span class="concept-dot" style="background:${concept.color}"></span><span class="concept-count mono">${concept.count} link${concept.count === 1 ? "" : "s"}</span></span>
    <span class="concept-name">${esc(concept.label)}</span>
    <span class="concept-desc">${esc(concept.description)}</span>
    <span class="concept-foot">${concept.bridges ? `<span class="bridge-tag">bridge</span>` : ""}${concept.related
      .slice(0, 2)
      .map((entry) => `<span class="mini-tag">${esc(entry.label)}</span>`)
      .join("")}</span>
  </button>`;
}

function insightHTML(insight) {
  return `<div class="insight">
    <span class="insight-kind mono">${esc(insight.kind)}</span>
    <strong class="insight-headline">${esc(insight.headline)}</strong>
    <p class="insight-detail">${esc(insight.detail)}</p>
  </div>`;
}

function knowledgePageHTML() {
  const knowledge = state.knowledge;
  if (!knowledge || !state.items.length) {
    return `<div class="page">
      <div class="page-head"><div>${labelHTML("01", "Knowledge layer")}<h1 class="page-title">What your links add up to.</h1><p class="page-sub">Save a link and the concepts it covers become the spine of this layer.</p></div></div>
      <div class="empty"><p>No concepts yet.</p><span>Save a link — the summary is written into typed concepts, and this page fills in.</span></div>
    </div>`;
  }

  const stats = knowledge.stats;
  return `<div class="page">
    <div class="page-head">
      <div>
        ${labelHTML("01", "Knowledge layer")}
        <h1 class="page-title">What your links add up to.</h1>
        <p class="page-sub">Every note carries concepts, and concepts that travel together become themes. The chat and the reviews both read from this layer — and it is written back to disk as an OKF v0.3 bundle.</p>
      </div>
      <div class="head-actions">
        <span class="badge">${icon("spark", 14)}OKF v0.3</span>
        <button class="btn ghost sm" data-action="wiki-rebuild" ${isBusy("wiki") ? "disabled" : ""}>${isBusy("wiki") ? `<span class="spinner sm"></span>Writing…` : "Rebuild wiki"}</button>
      </div>
    </div>

    <div class="stats">
      <div class="stat"><span class="stat-num">${stats.concepts}</span><span class="stat-label">concepts</span><span class="stat-note">${stats.edges} relationships</span></div>
      <div class="stat"><span class="stat-num">${stats.clusters}</span><span class="stat-label">themes</span><span class="stat-note">clusters in the graph</span></div>
      <div class="stat"><span class="stat-num">${stats.links}</span><span class="stat-label">links</span><span class="stat-note">each a concept page</span></div>
      <button class="stat stat-btn" data-action="nav" data-nav="review"><span class="stat-num">${stats.unread}</span><span class="stat-label">never reopened</span><span class="stat-note">the wrapup picks these →</span></button>
    </div>

    <section class="block">
      <div class="section-head">${labelHTML("02", "What the graph knows")}<span class="section-meta">${knowledge.insights.length} observations</span></div>
      <div class="insight-grid">${knowledge.insights.map(insightHTML).join("")}</div>
    </section>

    <section class="block">
      <div class="section-head">${labelHTML("03", "Themes")}<span class="section-meta">click a concept to see the links behind it</span></div>
      ${knowledge.clusters
        .map(
          (cluster) => `<div class="cluster-block">
            <div class="cluster-head">
              <span class="concept-dot" style="background:${cluster.color}"></span>
              <h3 class="cluster-title">${esc(cluster.label)}</h3>
              <span class="mono muted">${cluster.conceptCount} concept${cluster.conceptCount === 1 ? "" : "s"} · ${cluster.linkCount} link${cluster.linkCount === 1 ? "" : "s"}</span>
            </div>
            <div class="concept-grid">${cluster.concepts
              .map((id) => conceptById(id))
              .filter(Boolean)
              .map(conceptCardHTML)
              .join("")}</div>
          </div>`
        )
        .join("")}
    </section>
  </div>`;
}

function conceptPanelHTML(concept) {
  const items = concept.itemIds.map((id) => byId(state.items, id)).filter(Boolean);
  const related = concept.related.map((entry) => conceptById(entry.id)).filter(Boolean);
  return `<div class="panel-inner">
    <div class="panel-head">
      <span class="label">Concept</span>
      <button class="icon-btn" data-action="close-panel" aria-label="Close panel">${icon("close", 16)}</button>
    </div>
    <div class="panel-body">
      <div class="panel-source">
        <span class="concept-dot lg" style="background:${concept.color}"></span>
        <span class="mono muted">${esc(concept.clusterLabel)} · first saved ${esc(String(concept.firstSeen).slice(0, 10))}</span>
      </div>
      <h2 class="panel-title">${esc(concept.label)}</h2>
      <p class="ai-summary">${esc(concept.description || "No description yet.")}</p>
      <div class="panel-actions">
        <button class="btn primary sm" data-action="chat-ask" data-question="What have I saved about ${esc(concept.label)}, and how does it connect to the rest?">${icon("link", 14)}Ask about this</button>
      </div>
      ${concept.bridges ? `<p class="thin-note">This concept sits between themes. It is the cheapest place to write the note that ties them together.</p>` : ""}
      <section class="panel-section">
        <span class="label">Links covering this</span>
        <div class="concept-links">
          ${items
            .map(
              (item) => `<button class="concept-link" data-action="open-item" data-id="${esc(item.id)}">
                <span class="concept-link-title">${esc(item.title)}</span>
                <span class="mono muted">${esc(String(item.saved).slice(0, 10))} · ${esc(item.source)}</span>
              </button>`
            )
            .join("") || `<p class="muted">No links yet.</p>`}
        </div>
      </section>
      ${
        related.length
          ? `<section class="panel-section"><span class="label">Travels with</span><div class="chip-row">${related
              .map((entry) => `<button class="topic-chip" data-action="concept-open" data-id="${esc(entry.id)}">${esc(entry.label)}<span class="chip-count">${entry.count}</span></button>`)
              .join("")}</div></section>`
          : ""
      }
      <div class="file-path"><span class="label">Concept page</span><code>Knowledge/${esc(concept.id)}.md</code></div>
      <p class="panel-foot">Written when you rebuild the wiki, with a frontmatter type of Concept.</p>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* chat                                                                */
/* ------------------------------------------------------------------ */

function chatMessageHTML(message) {
  if (message.role === "user") {
    return `<div class="chat-msg user"><div class="chat-bubble">${esc(message.content)}</div></div>`;
  }
  const paragraphs = String(message.content ?? "")
    .split(/\n{2,}/)
    .map((paragraph) =>
      `<p>${esc(paragraph)
        .replace(/\[(\d)\]/g, `<sup class="cite">[$1]</sup>`)
        .replace(/`([^`]+)`/g, "<code>$1</code>")}</p>`
    )
    .join("");
  return `<div class="chat-msg assistant">
    <div class="chat-avatar">s</div>
    <div class="chat-body">
      <div class="chat-bubble">${paragraphs}</div>
      ${
        message.sources?.length
          ? `<div class="chat-sources"><span class="label">Grounded in</span>${message.sources
              .map(
                (source) => `<button class="chat-source" data-action="open-item" data-id="${esc(source.id)}">
                  <span class="mono">[${source.n}]</span>
                  <span class="chat-source-title">${esc(source.title)}</span>
                  <span class="mono muted">${esc(source.saved)}</span>
                </button>`
              )
              .join("")}</div>`
          : ""
      }
      ${
        message.concepts?.length
          ? `<div class="chip-row">${message.concepts.map((concept) => `<span class="mini-tag">${esc(concept)}</span>`).join("")}</div>`
          : ""
      }
    </div>
  </div>`;
}

function chatSuggestions() {
  const concepts = state.knowledge?.concepts ?? [];
  const suggestions = [];
  if (concepts[0]) suggestions.push(`What have I saved about ${concepts[0].label}?`);
  if (concepts[0] && concepts[1]) suggestions.push(`How do ${concepts[0].label} and ${concepts[1].label} connect?`);
  suggestions.push("Which saved links are worth revisiting first?");
  if (concepts[2]) suggestions.push(`What did I save about ${concepts[2].label}, and why?`);
  return suggestions.slice(0, 4);
}

function chatPageHTML() {
  const chat = state.chat;
  return `<div class="page chat-page">
    <div class="page-head">
      <div>
        ${labelHTML("02", "Shelf chat")}
        <h1 class="page-title">Ask what you already saved.</h1>
        <p class="page-sub">Answers come from your own notes — summaries, key points and your comments — and every claim cites the link behind it. Nothing is answered from the open web.</p>
      </div>
      <button class="badge badge-btn" data-action="nav" data-nav="settings">${icon("spark", 14)}${state.ai?.ready ? esc(shortModel(state.ai.model)) : "no model · add a key"}</button>
    </div>

    <div class="chat-shell">
      <div class="chat-log">
        ${
          chat.messages.length
            ? chat.messages.map(chatMessageHTML).join("")
            : `<div class="chat-empty"><p>Nothing asked yet.</p><span>Pick one of the questions below, or ask about something you are working on right now.</span></div>`
        }
        ${chat.busy ? `<div class="chat-msg assistant"><div class="chat-avatar">s</div><div class="chat-body"><div class="chat-bubble thinking"><span class="dot-pulse"></span>Reading your shelf…</div></div></div>` : ""}
        ${chat.error ? `<div class="error-box"><strong>Could not answer.</strong><span>${esc(chat.error)}</span></div>` : ""}
      </div>

      <form class="chat-form" data-chat-form>
        <input name="question" placeholder="Ask about anything you saved…" autocomplete="off" ${chat.busy ? "disabled" : ""} />
        <button class="btn primary" type="submit" ${chat.busy ? "disabled" : ""}>Ask ${icon("arrow", 15)}</button>
      </form>

      <div class="chat-suggest">
        <span class="label">Try</span>
        ${chatSuggestions().map((question) => `<button class="chip" data-action="chat-ask" data-question="${esc(question)}">${esc(question)}</button>`).join("")}
      </div>
      ${state.ai?.ready ? "" : `<p class="thin-note">Add a provider key in <button class="link-inline" data-action="nav" data-nav="settings">Settings → Models</button> to use the chat — retrieval and citations work without it, the written answer does not.</p>`}
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* review                                                              */
/* ------------------------------------------------------------------ */

function reviewRowHTML(item, reason = "") {
  const concepts = conceptsOfItem(item).slice(0, 3);
  return `<div class="review-row">
    ${monogramHTML(item.source)}
    <div class="review-row-main">
      <button class="row-title-btn" data-action="open-item" data-id="${esc(item.id)}">${esc(item.title)}</button>
      <span class="row-summary">${esc(reason || item.description || item.summary)}</span>
      <span class="mini-tags">${concepts.map((concept) => `<span class="mini-tag">${esc(concept.label)}</span>`).join("")}</span>
    </div>
    <span class="mono muted">${esc(String(item.saved).slice(0, 10))}</span>
  </div>`;
}

function reviewPageHTML() {
  const review = state.review;
  const data = review.data;
  const tabs = ["week", "month"]
    .map(
      (period) =>
        `<button class="chip${review.period === period ? " on" : ""}" data-action="review-period" data-period="${period}">${period === "week" ? "Weekly" : "Monthly"}</button>`
    )
    .join("");

  return `<div class="page review-page">
    <div class="page-head">
      <div>
        ${labelHTML("02", "Review")}
        <h1 class="page-title">What you saved. What it adds up to.</h1>
        <p class="page-sub">A saved link is only useful if it comes back. This is the weekly or monthly pass over your shelf: what is new, what connects to older notes, and what has been sitting unopened.</p>
      </div>
      <div class="chips">${tabs}</div>
    </div>

    ${
      !data
        ? `<div class="empty"><p>${review.error ? "Could not build the review." : "Reading your shelf…"}</p><span>${esc(review.error || "Counting links, connections and things you have not reopened.")}</span></div>`
        : `<div class="review-bar">
            <button class="icon-btn" data-action="review-prev" aria-label="Previous period">${icon("arrow", 14)}</button>
            <span class="review-label">${esc(data.label)}</span>
            <span class="mono muted">${esc(data.from)} → ${esc(data.to)}</span>
            <button class="icon-btn review-next" data-action="review-next" aria-label="Next period" ${review.offset >= 0 ? "disabled" : ""}>${icon("arrow", 14)}</button>
            <button class="btn ghost sm review-save" data-action="review-save" ${review.saving ? "disabled" : ""}>${icon("file", 14)}${review.saving ? "Saving…" : "Save to Wiki"}</button>
          </div>

          <div class="stats">
            <div class="stat"><span class="stat-num">${data.stats.saved}</span><span class="stat-label">saved</span><span class="stat-note">this ${data.period}</span></div>
            <div class="stat"><span class="stat-num">${data.stats.reopened}</span><span class="stat-label">reopened</span><span class="stat-note">from your shelf</span></div>
            <div class="stat"><span class="stat-num">${data.stats.unread}</span><span class="stat-label">never reopened</span><span class="stat-note">across the library</span></div>
            <div class="stat"><span class="stat-num">${data.stats.concepts}</span><span class="stat-label">concepts</span><span class="stat-note">${data.stats.clusters} themes</span></div>
          </div>

          <section class="review-narrative">
            <div class="section-head">${labelHTML("03", "The brief")}<span class="section-meta">${review.narrative ? "written by a free model" : "a plain reading of your graph"}</span></div>
            <p class="review-prose">${esc(review.narrative || data.narrative)}</p>
            <div class="panel-actions">
              <button class="btn ghost sm" data-action="review-brief" ${review.busy ? "disabled" : ""}>${review.busy ? "Writing…" : `${icon("spark", 13)}Write the AI brief`}</button>
              ${review.narrative ? `<button class="btn ghost sm" data-action="review-reset">Use the plain version</button>` : ""}
            </div>
            ${review.error ? `<p class="auth-error">${esc(review.error)}</p>` : ""}
          </section>

          <section class="block">
            <div class="section-head">${labelHTML("04", "What you saved")}<span class="section-meta">${data.saved.length} link${data.saved.length === 1 ? "" : "s"}</span></div>
            ${data.saved.length ? `<div class="review-list">${data.saved.map((item) => reviewRowHTML(item)).join("")}</div>` : `<div class="empty small"><p>Nothing saved in this period.</p><span>Older links worth reopening are still below.</span></div>`}
          </section>

          <section class="block">
            <div class="section-head">${labelHTML("05", "Connections you may have missed")}<span class="section-meta">new × old</span></div>
            ${
              data.connections.length
                ? `<div class="review-list">${data.connections
                    .map(
                      (entry) => `<div class="review-connection">
                        <div class="review-pair">
                          <button class="row-title-btn" data-action="open-item" data-id="${esc(entry.newer.id)}">${esc(entry.newer.title)}</button>
                          <span class="pair-link">↔</span>
                          <button class="row-title-btn" data-action="open-item" data-id="${esc(entry.older.id)}">${esc(entry.older.title)}</button>
                        </div>
                        <span class="row-summary">Both cover ${entry.concepts.map((concept) => esc(concept.label)).join(", ")}. The older one is from ${esc(String(entry.older.saved).slice(0, 10))}.</span>
                      </div>`
                    )
                    .join("")}</div>`
                : `<div class="empty small"><p>No new cross-links this period.</p><span>Save a second source on a concept you already have and this section fills in.</span></div>`
            }
          </section>

          <section class="block">
            <div class="section-head">${labelHTML("06", "Worth a second look")}<span class="section-meta">ranked by overlap with this ${data.period}</span></div>
            ${data.revisit.length ? `<div class="review-list">${data.revisit.map((entry) => reviewRowHTML(entry.item, entry.reason)).join("")}</div>` : `<div class="empty small"><p>Nothing is stuck.</p><span>Every older link here has been reopened.</span></div>`}
          </section>

          <section class="block">
            <div class="section-head">${labelHTML("07", "Emerging concepts")}<span class="section-meta">moving this ${data.period}</span></div>
            ${data.emerging.length ? `<div class="emerging-row">${data.emerging
              .map(
                (concept) => `<button class="emerging-chip" data-action="concept-open" data-id="${esc(concept.id)}">
                  <span class="emerging-name">${esc(concept.label)}</span>
                  <span class="mono muted">${concept.periodCount} new · ${concept.count} total</span>
                </button>`
              )
              .join("")}</div>` : `<p class="muted small-copy">No concept gained more than one link.</p>`}
          </section>

          <section class="block">
            <div class="section-head">${labelHTML("08", "Next steps")}<span class="section-meta">${data.actions.length} suggestions</span></div>
            <div class="action-list">${data.actions
              .map((action) => `<div class="review-action"><strong>${esc(action.title)}</strong><span>${esc(action.detail)}</span></div>`)
              .join("")}</div>
          </section>`
    }
  </div>`;
}

/* ------------------------------------------------------------------ */
/* vault page                                                          */
/* ------------------------------------------------------------------ */

// The dropdown asks the server for the provider's live model list once per page
// view; until it answers (or if it cannot) the suggested ids are used.
function ensureModelLists() {
  if (state.view.kind !== "settings") return;
  for (const provider of state.ai.providers ?? []) {
    if (!provider.configured || state.modelLists[provider.id]) continue;
    state.modelLists[provider.id] = { loading: true, models: [] };
    api(`/api/providers/models?provider=${encodeURIComponent(provider.id)}`)
      .then((data) => {
        state.modelLists[provider.id] = {
          models: Array.isArray(data?.models) ? data.models : [],
          live: Boolean(data?.live),
        };
      })
      .catch(() => {
        state.modelLists[provider.id] = { models: [], live: false };
      })
      .finally(() => {
        if (state.view.kind === "settings") render();
      });
  }
}

function providerCardHTML(provider) {
  const keyBusy = isBusy(`key:${provider.id}`);
  const modelBusy = isBusy(`model:${provider.id}`);
  const draft = state.settings.drafts[provider.id] ?? "";
  const list = state.modelLists[provider.id];
  const choices = list?.models?.length ? list.models : provider.models;
  // A saved id can point at a model the provider has since retired. Once the
  // live list is in, preselect the first real one instead of a dead id.
  const missing = Boolean(list?.live && provider.model && !choices.some((model) => model.id === provider.model));
  const inputModel = missing ? choices[0]?.id ?? "" : provider.model || choices[0]?.id || "";
  return `<article class="provider-card${provider.configured ? " ready" : ""}${provider.active ? " active" : ""}">
    <div class="provider-head">
      <strong>${esc(provider.label)}</strong>
      ${provider.configured ? `<span class="pill ok">${provider.source === "env" ? "server key" : provider.source === "session" ? "browser key" : "your key"}</span>` : `<span class="pill">no key</span>`}
    </div>
    <p class="provider-blurb">${esc(provider.blurb)}</p>
    <form class="provider-key" data-provider-key data-provider="${esc(provider.id)}">
      <input type="password" name="key" autocomplete="off" spellcheck="false" placeholder="${provider.configured ? esc(provider.hint) : "Paste your key"}" value="${esc(draft)}" ${keyBusy ? "disabled" : ""} aria-label="${esc(provider.label)} API key" />
      <button class="btn ghost sm" type="submit" ${keyBusy ? "disabled" : ""}>${keyBusy ? `<span class="spinner sm"></span>Saving…` : "Save key"}</button>
    </form>
    <p class="provider-hint mono">${provider.configured ? `${esc(provider.hint)} · ${provider.source === "env" ? `from ${esc(provider.keyEnv)}` : provider.source === "session" ? (state.ai?.backup ? "kept in this browser · backed up to your Drive" : "kept in this browser") : "saved on this machine"}` : `or set ${esc(provider.keyEnv)}`}</p>
    ${
      provider.configured
        ? `<form class="provider-model" data-provider-model data-provider="${esc(provider.id)}">
            <input name="model" list="models-${esc(provider.id)}" value="${esc(inputModel)}" spellcheck="false" aria-label="${esc(provider.label)} model id" />
            <datalist id="models-${esc(provider.id)}">${choices
              .map(
                (model) =>
                  `<option value="${esc(model.id)}"${provider.freeOnly && !model.id.endsWith(":free") ? " disabled" : ""}>${esc(model.label)}${provider.freeOnly && !model.id.endsWith(":free") ? " · needs your own key" : ""}</option>`
              )
              .join("")}</datalist>
            <button class="btn ${provider.active ? "ghost" : "primary"} sm" type="submit" ${modelBusy ? "disabled" : ""}>${modelBusy ? `<span class="spinner sm"></span>Using…` : provider.active ? "Use" : "Use provider"}</button>
          </form>
          ${list?.loading ? `<p class="provider-hint mono">Loading the ${esc(provider.label)} model list…</p>` : ""}
          ${list && !list.loading && !list.live ? `<p class="provider-hint mono">Could not load the live list — these are suggested ids; type any ${esc(provider.label)} model id.</p>` : ""}
          ${missing ? `<p class="provider-hint mono">${esc(provider.model)} is no longer offered — pick one below.</p>` : ""}
          ${provider.freeOnly ? `<p class="provider-hint mono">The server key covers :free models only — paste your own OpenRouter key to use paid ones.</p>` : ""}`
        : ""
    }
    <div class="provider-foot">
      <a href="${esc(provider.keysUrl)}" target="_blank" rel="noreferrer">Get a ${esc(provider.label)} key ${icon("external", 12)}</a>
      ${provider.source === "file" || provider.source === "session" ? `<button class="link-btn" data-action="provider-clear" data-provider="${esc(provider.id)}">Remove key</button>` : ""}
    </div>
  </article>`;
}

function syncCardHTML() {
  // No Google client on this server: there is nothing to sign in to or sync.
  if (state.deploy.serverless || !state.configured.google) return "";
  const local = state.mode === "local";
  return `<section class="block">
    <div class="section-head">${labelHTML("02", "Google Drive sync")}<span class="section-meta">${local ? "copy this folder into Drive" : "Drive is the active storage"}</span></div>
    <div class="sync-card">
      <div class="sync-copy">
        <strong>${local ? "Keep the local folder — and a copy in Drive." : "This shelf lives in your Google Drive."}</strong>
        <p>${local ? "Signing in with Google copies every Markdown file — shelves, notes, Knowledge pages and Wrapups — into the BookShelf folder in your Drive. The local folder is left exactly as it is." : "Any device where you sign in opens the same BookShelf folder. To move a local shelf into Drive, open it in local mode and use Sync to Google."}</p>
        ${state.sync.pending ? `<p class="mono muted">Waiting to copy: ${esc(state.sync.root)}</p>` : ""}
      </div>
      ${local ? `<a class="btn primary sm" href="/auth/google?sync=1">${icon("cloud", 14)}Sign in &amp; sync</a>` : state.sync.pending ? `<button class="btn primary sm" data-action="sync-run" ${isBusy("sync") ? "disabled" : ""}>${isBusy("sync") ? `<span class="spinner sm"></span>Copying…` : `${icon("sync", 14)}Copy to Drive`}</button>` : `<span class="pill ok">Connected</span>`}
    </div>
  </section>`;
}

function deployCardHTML() {
  const serverless = state.deploy.serverless;
  return `<section class="block">
    <div class="section-head">${labelHTML("03", "Deployment")}<span class="section-meta">${serverless ? "running serverless" : "running on this machine"}</span></div>
    <div class="sync-card">
      <div class="sync-copy">
        <strong>${serverless ? "Vercel deployment" : "Local machine"}</strong>
        <p>${serverless ? "No writable disk here, so a key pasted above is sealed into this browser's session cookie for 30 days, and all four providers work that way. Prefer one key for every visitor? Set OPENAI_API_KEY, ANTHROPIC_API_KEY, XAI_API_KEY or OPENROUTER_API_KEY in Vercel → Settings → Environment Variables. Drive sync still needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI and SESSION_SECRET." : "Keys typed here are saved to .data/keys.json on this machine, never into your notes folder. For GitHub → Vercel, copy the same values into the project's Environment Variables; the README lists which ones."}</p>
      </div>
      <span class="pill">${serverless ? "env vars" : ".data/keys.json"}</span>
    </div>
  </section>`;
}

function settingsPageHTML() {
  const ai = state.ai;
  const providers = ai?.providers ?? [];
  return `<div class="page settings-page">
    <div class="page-head">
      <div>
        ${labelHTML("03", "Settings")}
        <h1 class="page-title">Your models. Your keys.</h1>
        <p class="page-sub">Shelf can read with OpenRouter, OpenAI, Anthropic or xAI. Paste a key, pick a model, and switch whenever you like — nothing is locked to one provider. ${state.deploy.serverless ? "A pasted key is sealed into this browser's session cookie, and a server-wide key comes from environment variables. Either way it is never written into your notes." : "Keys stay on the server and are never written into your notes."}</p>
      </div>
      <span class="badge">${icon("key", 14)}${ai?.ready ? `${esc(ai.label)} · ${esc(shortModel(ai.model))}` : "no key yet"}</span>
    </div>

    ${state.settings.note ? `<div class="notice-box">${icon("check", 14)}<span>${esc(state.settings.note)}</span></div>` : ""}
    ${state.settings.error ? `<div class="error-box"><strong>That did not work.</strong><span>${esc(state.settings.error)}</span></div>` : ""}

    <section class="block">
      <div class="section-head">${labelHTML("01", "Providers")}<span class="section-meta">${providers.filter((provider) => provider.configured).length} of ${providers.length} ready</span></div>
      <div class="provider-grid">${providers.map(providerCardHTML).join("")}</div>
      <p class="thin-note">Free OpenRouter models come from a shared pool and often answer with 429. A paid key — any provider — makes every capture, chat answer and wrapup reliable.</p>
    </section>

    ${syncCardHTML()}
    ${deployCardHTML()}
  </div>`;
}

function themeCardHTML(theme) {
  const active = theme.id === state.theme;
  return `<button class="theme-card${active ? " on" : ""}" data-action="theme-set" data-theme="${theme.id}" aria-pressed="${active}">
    <span class="theme-swatches" aria-hidden="true">${theme.swatches.map((color) => `<i style="background:${color}"></i>`).join("")}</span>
    <span class="theme-name">${esc(theme.name)}</span>
    <span class="theme-blurb">${esc(theme.blurb)}</span>
    <span class="theme-foot"><span class="theme-tone">${theme.tone}</span><span class="theme-pick">${active ? "in use" : "use theme"}</span></span>
  </button>`;
}

function themesPageHTML() {
  const theme = themeById(state.theme);
  return `<div class="page settings-page">
    <div class="page-head">
      <div>
        ${labelHTML("04", "Themes")}
        <h1 class="page-title">Bind it in your colours.</h1>
        <p class="page-sub">Every screen is painted from one palette — the library, inbox, graph, notes, settings and the sign-in page. Pick a binding and Shelf keeps it in this browser.</p>
      </div>
      <span class="badge">${icon("palette", 14)}${esc(theme.name)}</span>
    </div>

    <section class="block">
      <div class="section-head">${labelHTML("01", "Colour themes")}<span class="section-meta">${THEMES.length} bindings · ${theme.tone.toLowerCase()}</span></div>
      <div class="theme-grid">${THEMES.map(themeCardHTML).join("")}</div>
      <p class="thin-note">Themes change colour only. Notes, shelves and keys are untouched, and the choice is stored on this browser — never written into your Markdown.</p>
    </section>
  </div>`;
}

function vaultTreeHTML() {
  return state.tree
    .map((row) =>
      row.type === "dir"
        ? `<div class="tree-dir" style="padding-left:${12 + row.depth * 16}px">${icon("folder", 14)}${esc(row.name)}/</div>`
        : `<button class="tree-file${state.vault.file === row.fileId ? " on" : ""}" style="padding-left:${12 + row.depth * 16}px" data-action="vault-file" data-id="${row.fileId}">${icon("file", 13)}${esc(row.name)}</button>`
    )
    .join("");
}

function vaultHTML() {
  const local = state.mode === "local";
  const selected = state.tree.find((row) => row.fileId === state.vault.file);
  const path = selected?.path ?? state.storage?.label ?? "BookShelf";
  const content = state.vault.loading
    ? "Loading…"
    : state.vault.content || "Select a file to preview it.";

  return `<div class="page">
    <div class="page-head">
      <div>
        ${labelHTML("01", "Vault")}
        <h1 class="page-title">Everything is a file.</h1>
        <p class="page-sub">${local ? "Shelves are folders on this machine and links are Markdown notes. Open the folder in Explorer whenever you like." : "Shelves are Drive folders, links are Markdown, topics are notes with backlinks. Open the same folder in Drive or Drive for Desktop."}</p>
      </div>
      <span class="path-badge" title="${esc(state.storage?.label ?? "")}">${icon(local ? "folder" : "cloud", 15)}${esc(local ? state.storage?.label ?? "Local folder" : "Google Drive / BookShelf")}</span>
    </div>

    <div class="vault-grid">
      <div class="vault-tree">
        <div class="vault-tree-head">
          <span class="label">Files</span>
          <span class="mono muted">${state.tree.filter((row) => row.type === "file").length} files</span>
        </div>
        ${vaultTreeHTML()}
      </div>

      <div class="vault-preview">
        <div class="vault-preview-head">
          <span class="mono">${esc(path)}</span>
          <span class="badge">${local ? "Local · read only" : "Drive · read only"}</span>
        </div>
        <pre class="note-pre">${esc(content)}</pre>
      </div>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* panels                                                              */
/* ------------------------------------------------------------------ */

function itemPanelHTML(item) {
  const itemShelves = state.shelves.filter((shelf) => item.shelves.includes(shelf.id));

  return `<div class="panel-inner">
    <div class="panel-head">
      <span class="label">Saved link</span>
      <button class="icon-btn" data-action="close-panel" aria-label="Close panel">${icon("close", 16)}</button>
    </div>
    <div class="panel-body">
      <div class="panel-source">
        ${monogramHTML(item.source)}
        <span class="mono muted">${esc(item.domain || "unknown")} · ${esc(String(item.saved).slice(0, 10))}</span>
        <span class="mono muted panel-opens">${state.activity[item.id]?.opens ? `reopened ${state.activity[item.id].opens}×` : "never reopened"}</span>
      </div>

      <h2 class="panel-title">${esc(item.title)}</h2>

      <div class="panel-actions">
        <a class="btn primary sm" href="${esc(item.url)}" target="_blank" rel="noreferrer">${icon("external", 14)}Open original</a>
        <button class="btn ghost sm" data-action="item-refresh" data-id="${esc(item.id)}" ${state.refreshing === item.id ? "disabled" : ""}>${icon("refresh", 14)}${state.refreshing === item.id ? "Reading…" : "Re-read link"}</button>
        <button class="btn ghost sm" data-action="nav" data-nav="vault">${icon("file", 14)}Open note</button>
      </div>

      <div class="chip-row">
        ${
          itemShelves.length
            ? itemShelves.map((shelf) => shelfChipHTML(shelf)).join("")
            : `<span class="shelf-chip empty">Inbox · no shelf yet</span>`
        }
      </div>

      <section class="panel-section">
        <span class="label">File on a shelf</span>
        ${fileSelectHTML(item, item.suggestedShelf ?? "")}
      </section>

      <section class="ai-box">
        <div class="ai-box-head">${icon("spark", 14)}What it's about</div>
        <p class="ai-summary">${esc(item.summary || "No summary yet.")}</p>
        ${
          item.keyPoints?.length
            ? `<div class="note-section"><span class="label">Key points</span><ul class="key-points">${item.keyPoints.map((point) => `<li>${esc(point)}</li>`).join("")}</ul></div>`
            : ""
        }
        ${
          item.insights?.length
            ? `<div class="note-section"><span class="label">Why it matters</span><ul class="key-points insight-points">${item.insights.map((point) => `<li>${esc(point)}</li>`).join("")}</ul></div>`
            : ""
        }
        ${
          item.whereUseful?.length
            ? `<div class="useful-box"><span class="label">${icon("arrow", 12)}Where this will be useful</span><ul>${item.whereUseful.map((point) => `<li>${esc(point)}</li>`).join("")}</ul></div>`
            : ""
        }
      </section>

      <section class="panel-section">
        <span class="label">Concepts</span>
        <div class="chip-row">${conceptsOfItem(item).map((concept) => `<button class="topic-chip" data-action="concept-open" data-id="${esc(concept.id)}">${esc(concept.label)}</button>`).join("") || `<span class="muted small-copy">No concepts extracted yet.</span>`}</div>
      </section>

      ${
        (item.connections ?? []).length
          ? `<section class="panel-section"><span class="label">Connections</span><div class="connection-list">${item.connections
              .map((entry) => {
                const match = state.items.find(
                  (other) => other.title.toLowerCase() === String(entry.title).toLowerCase()
                );
                return `<div class="connection-row">${
                  match
                    ? `<button class="row-title-btn" data-action="open-item" data-id="${esc(match.id)}">${esc(entry.title)}</button>`
                    : `<strong>${esc(entry.title)}</strong>`
                }<span class="row-summary">${esc(entry.why || "")}</span></div>`;
              })
              .join("")}</div></section>`
          : ""
      }

      ${
        item.tags.length
          ? `<section class="panel-section">
              <span class="label">Tags</span>
              <div class="chip-row">${item.tags.map((tag) => `<span class="mini-tag">${esc(tag)}</span>`).join("")}</div>
            </section>`
          : ""
      }

      <section class="panel-section backlinks">
        <span class="label">Related in your library</span>
        ${
          relatedItemsOf(item.id).length
            ? `<div class="concept-links">${relatedItemsOf(item.id)
                .map(
                  (other) => `<button class="concept-link" data-action="open-item" data-id="${esc(other.id)}">
                    <span class="concept-link-title">${esc(other.title)}</span>
                    <span class="mono muted">${esc(String(other.saved).slice(0, 10))} · shares a concept</span>
                  </button>`
                )
                .join("")}</div>`
            : `<p class="backlink-line"><strong>${backlinkCount(item)}</strong> notes share a concept with this one. Save a second source to make the connection explicit.</p>`
        }
      </section>

      <section class="panel-section">
        <span class="label">Your note <span class="note-state" data-note-state="${esc(item.id)}">${state.noteState[item.id] === "saving" ? "Saving…" : state.noteState[item.id] === "saved" ? "Saved" : ""}</span></span>
        <textarea class="note-input" data-note="${item.id}" rows="4" placeholder="Why this matters, what to do with it…">${esc(
          state.notes[item.id] ?? item.note ?? ""
        )}</textarea>
      </section>

      <div class="file-path">
        <span class="label">File</span>
        <code>${esc(item.file)}</code>
      </div>
      <p class="panel-foot">${state.mode === "local" ? "Saved to your local folder as Markdown." : "Saved to Drive as Markdown."}</p>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* flip cards: a grid card flies out and turns over the whole note      */
/* ------------------------------------------------------------------ */

const flipRoot = document.createElement("div");
flipRoot.id = "flip-root";
flipRoot.innerHTML = `<div class="flip-stage" role="dialog" aria-modal="true" aria-label="Saved link details" aria-hidden="true">
  <div class="flip-backdrop" data-flip-close></div>
  <div class="flip-shell">
    <div class="flip-inner">
      <div class="flip-face front"></div>
      <div class="flip-face back"></div>
    </div>
  </div>
  <button class="flip-close" data-flip-close aria-label="Close details"><span class="label">Close</span><span class="x">✕</span></button>
  <div class="flip-hint">
    <span class="hint-desktop"><b>← →</b> browse · <b>click</b> to flip · <b>Esc</b> close</span>
    <span class="hint-touch"><b>swipe</b> to browse · <b>tap</b> to flip</span>
  </div>
</div>`;
document.body.appendChild(flipRoot);

const flipStage = flipRoot.querySelector(".flip-stage");
const flipShell = flipRoot.querySelector(".flip-shell");
const flipInner = flipRoot.querySelector(".flip-inner");
const flipFront = flipRoot.querySelector(".flip-face.front");
const flipBack = flipRoot.querySelector(".flip-face.back");

const flipState = { open: false, id: null, flipped: false, settled: false, busy: false, list: [] };

function flipCardEl(id) {
  return [...document.querySelectorAll(".flip-card")].find((card) => card.dataset.id === id) ?? null;
}

function flipFrontHTML(item) {
  return `
    <div class="fc-top">
      ${monogramHTML(item.source)}
      <span class="mono muted">${esc(item.source)}</span>
      <span class="flip-tip">Details <span>⟳</span></span>
    </div>
    <h3>${esc(item.title)}</h3>
    <p class="flip-sum">${esc(item.summary || "No summary yet.")}</p>
    <div class="flip-divider"></div>
    <div class="mini-tags">${(item.tags ?? [])
      .map((tag) => `<span class="mini-tag">${esc(tag)}</span>`)
      .join("")}</div>
    <p class="flip-touch">Tap to flip · swipe for the next card</p>`;
}

function flipBackHTML(item) {
  const shelf = shelfOfItem(item);
  const shelves = state.shelves.filter((entry) => item.shelves.includes(entry.id));
  const concepts = conceptsOfItem(item);
  const connections = (item.connections ?? []).slice(0, 3);
  const related = relatedItemsOf(item.id).slice(0, 4);
  const keyPoints = item.keyPoints ?? [];
  const insights = item.insights ?? [];
  const tags = item.tags ?? [];
  const savedOn = String(item.saved ?? "").slice(0, 10);

  return `
    <header class="fb-head">
      <div class="fb-eyebrow">
        <b>${esc(item.source)}</b><span>·</span><span>${esc(item.domain || "unknown")}</span>
        ${savedOn ? `<span>·</span><span>saved ${esc(savedOn)}</span>` : ""}
        ${shelf ? `<span>·</span><span>${esc(shelf.name)}</span>` : ""}
      </div>
      <h3>${esc(item.title)}</h3>
      <div class="fb-chips">${
        shelves.length
          ? shelves.map((entry) => shelfChipHTML(entry)).join("")
          : `<span class="shelf-chip empty">Inbox · no shelf yet</span>`
      }</div>
    </header>
    <div class="fb-body">
      <div class="fb-col">
        <section><h4>Summary</h4><p>${esc(item.summary || "No summary yet.")}</p></section>
        ${
          item.whereUseful?.length
            ? `<section class="fb-callout"><h4>Where this will be useful</h4><ul>${item.whereUseful
                .map((point) => `<li>${esc(point)}</li>`)
                .join("")}</ul></section>`
            : ""
        }
        ${
          concepts.length
            ? `<section><h4>Concepts</h4><div class="fb-tags">${concepts
                .map(
                  (concept) =>
                    `<button class="fb-chip" data-action="flip-concept" data-id="${esc(concept.id)}">${esc(concept.label)}</button>`
                )
                .join("")}</div></section>`
            : ""
        }
        ${
          connections.length
            ? `<section><h4>Connections</h4><div class="fb-conns">${connections
                .map((entry) => {
                  const match = state.items.find(
                    (other) => other.title.toLowerCase() === String(entry.title).toLowerCase()
                  );
                  const body = `<span class="t">${esc(entry.title)}</span><span class="s">${esc(entry.why || "")}</span>`;
                  return match
                    ? `<button class="fb-conn" data-action="flip-open" data-id="${esc(match.id)}">${body}</button>`
                    : `<div class="fb-conn">${body}</div>`;
                })
                .join("")}</div></section>`
            : ""
        }
        ${
          tags.length
            ? `<section><h4>Tags</h4><div class="fb-tags">${tags
                .map((tag) => `<span class="fb-chip">${esc(tag)}</span>`)
                .join("")}</div></section>`
            : ""
        }
      </div>
      <div class="fb-col">
        ${
          keyPoints.length
            ? `<section><h4>Key points</h4><ol>${keyPoints
                .map((point) => `<li>${esc(point)}</li>`)
                .join("")}</ol></section>`
            : ""
        }
        ${
          insights.length
            ? `<section><h4>Why it matters</h4><ol>${insights
                .map((point) => `<li>${esc(point)}</li>`)
                .join("")}</ol></section>`
            : ""
        }
        <section><h4>Related in your library</h4>${
          related.length
            ? `<div class="fb-conns">${related
                .map(
                  (other) =>
                    `<button class="fb-conn" data-action="flip-open" data-id="${esc(other.id)}"><span class="t">${esc(
                      other.title
                    )}</span><span class="s">${esc(String(other.saved ?? "").slice(0, 10))} · shares a concept</span></button>`
                )
                .join("")}</div>`
            : `<p><strong>${backlinkCount(item)}</strong> notes share a concept with this one. Save a second source to make the connection explicit.</p>`
        }</section>
        <section>
          <h4>Your note <span class="note-state" data-note-state="${esc(item.id)}">${
            state.noteState[item.id] === "saving"
              ? "Saving…"
              : state.noteState[item.id] === "saved"
                ? "Saved"
                : ""
          }</span></h4>
          <textarea class="note-input fb-note" data-note="${esc(item.id)}" rows="3" placeholder="Why this matters, what to do with it…">${esc(
            state.notes[item.id] ?? item.note ?? ""
          )}</textarea>
        </section>
        <section>
          <h4>File</h4>
          <div class="fb-path">${esc(item.file ?? "")}</div>
          <div class="fb-saved">${state.mode === "local" ? "Saved to your local folder as Markdown." : "Saved to Drive as Markdown."}</div>
        </section>
      </div>
    </div>
    <footer class="fb-foot">
      <button type="button" class="btn ghost sm" data-flip-back>⟲ Flip back</button>
      <button type="button" class="btn ghost sm" data-action="item-refresh" data-id="${esc(item.id)}" ${state.refreshing === item.id ? "disabled" : ""}>${icon("refresh", 13)}${state.refreshing === item.id ? "Reading…" : "Re-read"}</button>
      <a class="btn primary sm" href="${esc(item.url)}" target="_blank" rel="noreferrer">${icon("external", 13)} Open original</a>
    </footer>`;
}

function paintFlip() {
  const item = byId(state.items, flipState.id);
  if (!item) return;
  const shelf = shelfOfItem(item);
  flipStage.style.setProperty("--fc-accent", shelf?.color ?? "var(--accent)");
  flipFront.innerHTML = flipFrontHTML(item);
  flipBack.innerHTML = flipBackHTML(item);
  flipBack.querySelector("[data-flip-back]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    setFlipFlipped(false);
  });
}

function placeFlipShellFrom(rect) {
  const width = flipShell.offsetWidth || 1;
  const height = flipShell.offsetHeight || 1;
  const scale = Math.min(rect.width / width, 1);
  const x = rect.left + rect.width / 2 - (width * scale) / 2;
  const y = rect.top + rect.height / 2 - (height * scale) / 2;
  flipShell.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}

function centreFlipShell() {
  const width = flipShell.offsetWidth || 1;
  const height = flipShell.offsetHeight || 1;
  flipShell.style.transform = `translate(${(window.innerWidth - width) / 2}px, ${
    (window.innerHeight - height) / 2
  }px) scale(1)`;
}

function settleFlip() {
  if (!flipState.open) return;
  flipState.settled = true;
  flipState.busy = false;
  flipStage.classList.add("settled");
}

function openFlip(id, source) {
  const item = byId(state.items, id);
  if (!item) return;
  if (flipState.open) {
    swapFlipTo(id);
    return;
  }

  const cards = [...document.querySelectorAll(".flip-card")];
  flipState.list = cards.map((card) => card.dataset.id).filter(Boolean);
  if (!flipState.list.includes(id)) flipState.list.push(id);
  flipState.id = id;
  flipState.open = true;
  flipState.flipped = false;
  flipState.settled = false;
  flipState.busy = true;

  paintFlip();
  flipInner.classList.remove("flipped");
  flipStage.classList.remove("settled");

  const card = source?.closest?.(".flip-card") ?? flipCardEl(id);
  card?.classList.add("is-source");
  document.body.classList.add("flipping");
  flipStage.classList.add("open");
  flipStage.setAttribute("aria-hidden", "false");

  const rect = card?.getBoundingClientRect();
  if (rect) {
    flipShell.style.transition = "none";
    flipShell.style.opacity = "0.35";
    placeFlipShellFrom(rect);
    void flipShell.offsetWidth; // flush the start state so the flight has a from-value
  }
  flipShell.style.transition = "";
  flipShell.style.opacity = "1";
  centreFlipShell();

  if (reduceMotion.matches) {
    flipInner.classList.add("flipped");
    flipState.flipped = true;
    settleFlip();
    return;
  }

  window.setTimeout(() => {
    if (!flipState.open) return;
    flipInner.classList.add("flipped");
    flipState.flipped = true;
  }, 240);
  window.setTimeout(settleFlip, 240 + 780 + 40);
}

function closeFlip() {
  if (!flipState.open) return;
  const card = flipCardEl(flipState.id);

  flipState.open = false;
  flipState.settled = false;
  flipState.busy = true;
  flipStage.classList.remove("settled");

  if (flipState.flipped) {
    flipInner.classList.remove("flipped");
    flipState.flipped = false;
  }

  flipShell.style.transition = "";
  if (card) {
    placeFlipShellFrom(card.getBoundingClientRect());
    card.classList.remove("is-source");
  }
  flipShell.style.opacity = "0";
  document.body.classList.remove("flipping");

  window.setTimeout(
    () => {
      flipStage.classList.remove("open");
      flipStage.setAttribute("aria-hidden", "true");
      flipState.busy = false;
      flipState.id = null;
      if (card) card.focus({ preventScroll: true });
    },
    reduceMotion.matches ? 0 : 320
  );
}

function setFlipFlipped(next) {
  if (!flipState.open || next === flipState.flipped) return;
  flipState.flipped = next;
  flipInner.classList.toggle("flipped", flipState.flipped);
}

function toggleFlip() {
  if (!flipState.settled) return;
  setFlipFlipped(!flipState.flipped);
}

function swapFlipTo(id) {
  if (!flipState.open || flipState.busy || id === flipState.id) return;
  if (!byId(state.items, id)) return;
  flipState.busy = true;
  flipStage.classList.remove("settled");
  flipInner.classList.remove("flipped");
  flipState.flipped = false;
  flipShell.classList.add("is-swapping");

  const previous = flipCardEl(flipState.id);
  window.setTimeout(() => {
    if (!flipState.open) return;
    previous?.classList.remove("is-source");
    flipState.id = id;
    flipCardEl(id)?.classList.add("is-source");
    paintFlip();
    flipShell.classList.remove("is-swapping");

    window.setTimeout(() => {
      if (!flipState.open) return;
      flipInner.classList.add("flipped");
      flipState.flipped = true;
      window.setTimeout(() => {
        if (!flipState.open) return;
        flipState.busy = false;
        flipStage.classList.add("settled");
      }, 780 + 30);
    }, 70);
  }, 280);
}

function stepFlip(direction) {
  if (!flipState.open || flipState.busy || flipState.list.length < 2) return;
  const index = flipState.list.indexOf(flipState.id);
  if (index < 0) return;
  const next = flipState.list[(index + direction + flipState.list.length) % flipState.list.length];
  swapFlipTo(next);
}

flipRoot.addEventListener("click", (event) => {
  if (event.target.closest("[data-flip-close]")) closeFlip();
});

// One gesture handler for mouse and touch: tap the front flips, a swipe browses.
let flipPointer = null;
flipShell.addEventListener("pointerdown", (event) => {
  if (event.target.closest("a, button, input, textarea, select, label")) {
    flipPointer = null;
    return;
  }
  flipPointer = { x: event.clientX, y: event.clientY };
});
flipShell.addEventListener("pointerup", (event) => {
  if (!flipPointer) return;
  const dx = event.clientX - flipPointer.x;
  const dy = event.clientY - flipPointer.y;
  flipPointer = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    stepFlip(dx < 0 ? 1 : -1);
    return;
  }
  // The back is for reading — flipping back is a button, not a stray tap.
  if (flipState.flipped) return;
  if (Math.abs(dx) < 12 && Math.abs(dy) < 12) toggleFlip();
});
flipShell.addEventListener("pointercancel", () => {
  flipPointer = null;
});

document.addEventListener("keydown", (event) => {
  if (!flipState.open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeFlip();
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    stepFlip(1);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    stepFlip(-1);
  } else if (event.key === " " || event.key === "Enter") {
    if (event.target.closest?.(".flip-shell")) {
      event.preventDefault();
      toggleFlip();
    }
  }
});

window.addEventListener("resize", () => {
  if (!flipState.open) return;
  flipShell.style.transition = "none";
  centreFlipShell();
  void flipShell.offsetWidth;
  flipShell.style.transition = "";
});

const captureSteps = [
  "Fetching page",
  "Extracting content",
  "Summarising with a free model",
  "Suggesting a shelf",
];

function capturePanelHTML() {
  const capture = state.capture;

  return `<div class="panel-inner capture">
    <div class="panel-head">
      <span class="label">Capture</span>
      <button class="icon-btn" data-action="close-panel" aria-label="Close capture">${icon("close", 16)}</button>
    </div>
    <div class="panel-body">
      <form class="capture-form" data-capture-form>
        <span class="label">Paste a link</span>
        <div class="url-field">${icon("link", 15)}<input class="url-input" name="url" type="url" required placeholder="https://…" value="${esc(
          capture.url
        )}" ${capture.busy ? "disabled" : ""} /></div>
        <div class="capture-form-foot">
          <span class="mono muted">LinkedIn · GitHub · arXiv · any article</span>
          <button class="btn primary sm" type="submit" ${capture.busy ? "disabled" : ""}>${capture.busy ? "Reading…" : "Read link"}</button>
        </div>
      </form>

      ${
        capture.busy
          ? `<div class="steps">
              ${captureSteps
                .map((text, index) => {
                  const complete = capture.step > index;
                  const running = capture.step === index;
                  return `<div class="step ${complete ? "done" : running ? "running" : ""}">
                    <span class="step-mark">${complete ? icon("check", 12) : `<span class="step-dot"></span>`}</span>
                    ${esc(text)}
                    ${running ? `<span class="step-bar"></span>` : ""}
                  </div>`;
                })
                .join("")}
            </div>
            <div class="capture-skeleton"><span class="skeleton line lg"></span><span class="skeleton line"></span><span class="skeleton line"></span><span class="skeleton line short"></span></div>`
          : ""
      }

      ${
        capture.error
          ? `<div class="error-box"><strong>Could not read that link.</strong><span>${esc(capture.error)}</span><button class="btn ghost sm" data-action="capture-retry">Try again</button></div>`
          : ""
      }

      ${
        capture.result
          ? `<div class="capture-result">
              <span class="label">Parsed from ${esc(capture.result.domain)}</span>
              <h2 class="panel-title">${esc(capture.result.title)}</h2>
              ${capture.result.thin ? `<p class="thin-note">This page was mostly behind a login wall, so the summary only used its title and metadata.</p>` : ""}
              <p class="ai-summary">${esc(capture.result.summary)}</p>
              ${capture.result.keyPoints?.length ? `<ul class="key-points">${capture.result.keyPoints.map((point) => `<li>${esc(point)}</li>`).join("")}</ul>` : ""}
              ${capture.result.insights?.length ? `<div class="note-section"><span class="label">Why it matters</span><ul class="key-points insight-points">${capture.result.insights.map((point) => `<li>${esc(point)}</li>`).join("")}</ul></div>` : ""}
              ${capture.result.whereUseful?.length ? `<div class="useful-box"><span class="label">Where this will be useful</span><ul>${capture.result.whereUseful.map((point) => `<li>${esc(point)}</li>`).join("")}</ul></div>` : ""}
              ${capture.result.connections?.length ? `<div class="note-section"><span class="label">Connects to</span><ul class="key-points">${capture.result.connections.map((entry) => `<li><strong>${esc(entry.title)}</strong> — ${esc(entry.why || "")}</li>`).join("")}</ul></div>` : ""}
              <div class="chip-row">${(capture.result.concepts ?? []).map((concept) => `<span class="topic-chip">${esc(concept.label)}</span>`).join("")}${capture.result.tags.map((tag) => `<span class="mini-tag">${esc(tag)}</span>`).join("")}</div>
            </div>

            <div class="suggest-block">
              <span class="label">${icon("spark", 12)}Suggested shelf${
                capture.result.confidence ? ` · ${capture.result.confidence}%` : ""
              }</span>
              <select class="shelf-select" data-capture-shelf>
                <option value=""${capture.shelfId === "" ? " selected" : ""}>Inbox — decide later</option>
                ${state.shelves
                  .map(
                    (shelf) =>
                      `<option value="${shelf.id}"${capture.shelfId === shelf.id ? " selected" : ""}>${esc(
                        shelf.name
                      )}</option>`
                  )
                  .join("")}
              </select>
            </div>

            <div class="capture-actions">
              <button class="btn primary" data-action="capture-file" ${capture.busy || isBusy("capture:file") ? "disabled" : ""}>${isBusy("capture:file") ? `<span class="spinner"></span>Saving…` : `File it ${icon("arrow", 15)}`}</button>
              <button class="btn ghost" data-action="close-panel">Discard</button>
            </div>
            <p class="panel-foot">${state.mode === "local" ? "File it writes a Markdown note into your local folder." : "File it writes a Markdown note to your Drive folder."}</p>`
          : ""
      }
    </div>
  </div>`;
}

function panelHTML() {
  if (!state.panel) return "";
  if (state.panel.kind === "capture") return capturePanelHTML();
  if (state.panel.kind === "shelf-new") return newShelfPanelHTML();
  if (state.panel.kind === "concept") {
    const concept = conceptById(state.panel.id);
    return concept ? conceptPanelHTML(concept) : "";
  }
  const item = byId(state.items, state.panel.id);
  return item ? itemPanelHTML(item) : "";
}

function newShelfPanelHTML() {
  const pending = state.pendingItem ? byId(state.items, state.pendingItem) : null;
  return `<div class="panel-inner capture">
    <div class="panel-head">
      <span class="label">New shelf</span>
      <button class="icon-btn" data-action="close-panel" aria-label="Close">${icon("close", 16)}</button>
    </div>
    <div class="panel-body">
      <form class="capture-form" data-shelf-form>
        <span class="label">Shelf name</span>
        <div class="url-field">${icon("folder", 15)}<input name="name" required maxlength="60" placeholder="e.g. System Design" /></div>
        <span class="label">Description (optional)</span>
        <div class="url-field"><input name="note" maxlength="160" placeholder="What belongs on this shelf?" /></div>
        ${
          pending
            ? `<p class="thin-note">"${esc(pending.title)}" moves onto this new shelf as soon as it is created.</p>`
            : ""
        }
        <div class="capture-form-foot">
          <span class="mono muted">Creates a folder with a _shelf.md note</span>
          <button class="btn primary sm" type="submit" ${isBusy("shelf:create") ? "disabled" : ""}>${isBusy("shelf:create") ? `<span class="spinner sm"></span>Creating…` : pending ? "Create & move" : "Create shelf"}</button>
        </div>
      </form>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* search                                                              */
/* ------------------------------------------------------------------ */

function searchResultsHTML() {
  const query = state.query.trim().toLowerCase();
  const itemHits = (
    query
      ? state.items.filter((item) =>
          [
            item.title,
            item.summary,
            item.domain,
            ...item.tags,
            ...item.topics,
            ...conceptsOfItem(item).map((concept) => concept.label),
            ...(item.whereUseful ?? []),
            ...(item.insights ?? []),
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)
        )
      : state.items
  ).slice(0, query ? 6 : 4);
  const shelfHits = (
    query ? state.shelves.filter((shelf) => shelf.name.toLowerCase().includes(query)) : state.shelves
  ).slice(0, query ? 4 : 3);

  if (!itemHits.length && !shelfHits.length) {
    return `<div class="empty small"><p>Nothing matched “${esc(state.query)}”.</p><span>Try a shelf name, a domain, or a tag.</span></div>`;
  }

  const shelfRows = shelfHits
    .map(
      (shelf) => `<button class="search-row" data-action="search-shelf" data-id="${shelf.id}">
        <span class="spine-dot" style="background:${shelf.color}"></span>
        <span class="search-main">${esc(shelf.name)}</span>
        <span class="mono muted">${state.items.filter((item) => item.shelves.includes(shelf.id)).length} links</span>
      </button>`
    )
    .join("");

  const itemRows = itemHits
    .map(
      (item) => `<button class="search-row" data-action="search-item" data-id="${item.id}">
        ${monogramHTML(item.source)}
        <span class="search-main"><strong>${esc(item.title)}</strong><span class="search-sub">${esc(item.summary)}</span></span>
        <span class="mono muted">${esc(item.source)}</span>
      </button>`
    )
    .join("");

  return `${shelfRows ? `<span class="label">Shelves</span>${shelfRows}` : ""}${
    itemRows ? `<span class="label">Links</span>${itemRows}` : ""
  }`;
}

function searchHTML() {
  return `<div class="overlay" data-action="search-close">
    <div class="search-dialog" data-action="noop">
      <div class="search-field">
        ${icon("search", 18)}
        <input value="${esc(state.query)}" placeholder="Search links, shelves and topics…" />
        <kbd>Esc</kbd>
      </div>
      <div class="search-body" id="search-results">${searchResultsHTML()}</div>
    </div>
  </div>`;
}

function toastHTML() {
  if (!state.toast) return "";
  const bad = state.toastTone === "error";
  return `<div class="toast${bad ? " error" : ""}">${icon(bad ? "close" : "check", 15)}${esc(state.toast)}</div>`;
}

function progressHTML() {
  if (!actions.size) return "";
  const label = [...actions.values()].pop();
  return `<div class="progress-rail" role="status" aria-live="polite"><span></span><em>${esc(label)}</em></div>`;
}

/* ------------------------------------------------------------------ */
/* render                                                              */
/* ------------------------------------------------------------------ */

function pageHTML() {
  switch (state.view.kind) {
    case "shelf":
      return shelfPageHTML();
    case "inbox":
      return inboxHTML();
    case "graph":
      return graphPageHTML();
    case "knowledge":
      return knowledgePageHTML();
    case "chat":
      return chatPageHTML();
    case "review":
      return reviewPageHTML();
    case "vault":
      return vaultHTML();
    case "settings":
      return settingsPageHTML();
    case "themes":
      return themesPageHTML();
    default:
      return homeHTML();
  }
}

function shellHTML() {
  return `${sidebarHTML()}
  ${state.menuOpen ? '<div class="nav-backdrop" data-action="menu-close"></div>' : ""}
  <div class="main-wrap">
    ${progressHTML()}
    ${headerHTML()}
    <div class="content-wrap">
      <main class="main">${pageHTML()}</main>
      ${state.panel ? `<aside class="panel">${panelHTML()}</aside>` : ""}
    </div>
  </div>`;
}

function render() {
  if (!state.booted) {
    app.innerHTML = bootHTML();
    document.title = "Shelf · opening";
    return;
  }
  if (state.loadError) {
    app.innerHTML = errorScreenHTML();
    document.title = "Shelf · could not open";
    return;
  }
  if (!state.user) {
    app.innerHTML = signInHTML();
    overlayRoot.innerHTML = "";
    document.title = "Shelf — everything you save, understood.";
    return;
  }

  const scrollY = window.scrollY;
  const panelScroll = document.querySelector(".panel-body")?.scrollTop ?? 0;
  app.innerHTML = shellHTML();
  overlayRoot.innerHTML = state.searchOpen ? searchHTML() : "";
  toastRoot.innerHTML = toastHTML();
  wireGraph();
  window.scrollTo({ top: scrollY });

  const shelf = state.view.kind === "shelf" ? shelfById(state.view.id) : null;
  document.title = `Shelf · ${shelf ? shelf.name : viewTitles[state.view.kind] ?? "Library"}`;
  const viewKey = `${state.view.kind}:${state.view.id ?? ""}`;
  if (viewKey !== state.lastViewKey) {
    state.lastViewKey = viewKey;
    const main = document.querySelector(".main");
    if (main && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      main.classList.add("view-enter");
      window.setTimeout(() => main.classList.remove("view-enter"), 720);
      if (state.view.kind === "home") animateStats();
    }
  }
  syncHeaderShadow();
  const panelBody = document.querySelector(".panel-body");
  if (panelBody) panelBody.scrollTop = panelScroll;
  if (state.searchOpen) {
    const input = document.querySelector(".search-field input");
    input?.focus();
    if (input) input.setSelectionRange(input.value.length, input.value.length);
  }
  ensureModelLists();
}

function renderPanel() {
  const panel = document.querySelector(".panel");
  if (!panel) return;
  panel.innerHTML = panelHTML();
}

/* ------------------------------------------------------------------ */
/* interactions                                                        */
/* ------------------------------------------------------------------ */

const actions = new Map();
const isBusy = (key) => actions.has(key);

function beginAction(key, label) {
  actions.set(key, label);
  render();
}

function endAction(key) {
  if (actions.delete(key)) render();
}

function animateStats() {
  if (reduceMotion.matches) return;
  for (const el of document.querySelectorAll(".stat-num")) {
    const target = Number.parseInt(el.textContent.trim(), 10);
    if (!Number.isFinite(target) || target === 0) continue;
    el.textContent = "0";
    const started = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - started) / 620);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = String(target);
    };
    requestAnimationFrame(tick);
    // rAF pauses in a hidden or throttled tab; the number must still land.
    window.setTimeout(() => {
      el.textContent = String(target);
    }, 700);
  }
}

function syncHeaderShadow() {
  document.querySelector(".header")?.classList.toggle("scrolled", window.scrollY > 4);
}

function showToast(message, tone = "ok") {
  state.toast = message;
  state.toastTone = tone;
  toastRoot.innerHTML = toastHTML();
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    state.toast = null;
    toastRoot.innerHTML = "";
  }, tone === "error" ? 6000 : 3600);
}

function openItem(id) {
  state.searchOpen = false;
  state.panel = { kind: "item", id };
  render();
  api("/api/items/open", { method: "POST", body: JSON.stringify({ id }) })
    .then((result) => {
      if (!result?.activity) return;
      state.activity[id] = result.activity;
      if (state.panel?.kind === "item" && state.panel.id === id) renderPanel();
    })
    .catch(() => {
      /* reopening is tracked best effort */
    });
}

function openConcept(id) {
  const concept = conceptById(id);
  if (!concept) {
    showToast("That concept is not in the graph yet.");
    return;
  }
  state.searchOpen = false;
  state.panel = { kind: "concept", id };
  render();
}

async function refreshKnowledge() {
  if (state.knowledgeBusy) return;
  state.knowledgeBusy = true;
  try {
    const data = await api("/api/knowledge");
    state.knowledge = data.knowledge ?? state.knowledge;
    state.activity = data.activity ?? state.activity;
    if (["knowledge", "graph", "home", "review"].includes(state.view.kind)) render();
  } catch (error) {
    if (state.view.kind === "knowledge") showToast(error.message);
  } finally {
    state.knowledgeBusy = false;
  }
}

async function rebuildWiki() {
  if (isBusy("wiki")) return;
  beginAction("wiki", "Writing the OKF bundle to disk…");
  let message = "";
  let tone = "ok";
  try {
    const data = await api("/api/knowledge/rebuild", { method: "POST", body: "{}" });
    state.knowledge = data.knowledge ?? state.knowledge;
    message = `Wiki written · ${data.written} files · ${data.concepts} concept pages`;
  } catch (error) {
    message = error.message;
    tone = "error";
  }
  endAction("wiki");
  showToast(message, tone);
}

async function loadReview() {
  state.review.error = "";
  state.review.narrative = "";
  const { period, offset } = state.review;
  try {
    const data = await api(`/api/wrapups?period=${period}&offset=${offset}`);
    state.review.data = data.wrapup;
  } catch (error) {
    state.review.error = error.message;
    state.review.data = null;
  }
  if (state.view.kind === "review") render();
}

async function writeBrief() {
  if (state.review.busy) return;
  state.review.busy = true;
  state.review.error = "";
  render();
  try {
    const data = await api("/api/wrapups/brief", {
      method: "POST",
      body: JSON.stringify({ period: state.review.period, offset: state.review.offset }),
    });
    state.review.narrative = data.narrative;
    showToast("Brief written from your notes");
  } catch (error) {
    state.review.error = error.message;
  }
  state.review.busy = false;
  if (state.view.kind === "review") render();
}

async function saveReview() {
  if (state.review.saving) return;
  state.review.saving = true;
  render();
  try {
    const data = await api("/api/wrapups/save", {
      method: "POST",
      body: JSON.stringify({
        period: state.review.period,
        offset: state.review.offset,
        narrative: state.review.narrative,
      }),
    });
    showToast(`Saved ${data.path}`);
  } catch (error) {
    showToast(error.message);
  }
  state.review.saving = false;
  if (state.view.kind === "review") render();
}

async function refreshItem(id) {
  if (state.refreshing) return;
  state.refreshing = id;
  beginAction(`refresh:${id}`, "Re-reading the page and rewriting the note…");
  let message = "Re-read the page and rewrote the note";
  let tone = "ok";
  try {
    const data = await api("/api/items/refresh", {
      method: "POST",
      body: JSON.stringify({ id }),
    });
    state.items = state.items.map((item) => (item.id === id ? data.item : item));
    state.notes[id] = data.item.note ?? "";
    state.knowledge = data.knowledge ?? state.knowledge;
  } catch (error) {
    message = error.message;
    tone = "error";
  }
  state.refreshing = null;
  endAction(`refresh:${id}`);
  // The note was rewritten under an open flip card; show the new version.
  if (flipState.open && flipState.id === id) paintFlip();
  showToast(message, tone);
}

async function sendChat(question) {
  const clean = String(question ?? "").trim();
  if (!clean || state.chat.busy) return;
  state.chat.messages.push({ role: "user", content: clean });
  state.chat.busy = true;
  state.chat.error = "";
  if (state.view.kind !== "chat") state.view = { kind: "chat" };
  render();
  try {
    const history = state.chat.messages
      .slice(-8)
      .map((message) => ({ role: message.role, content: message.content }));
    const answer = await api("/api/chat", {
      method: "POST",
      body: JSON.stringify({ question: clean, history }),
    });
    state.chat.messages.push({
      role: "assistant",
      content: answer.answer,
      sources: answer.sources ?? [],
      concepts: answer.concepts ?? [],
    });
  } catch (error) {
    state.chat.error = error.message;
  }
  state.chat.busy = false;
  render();
  document.querySelector(".chat-form input")?.focus();
  const log = document.querySelector(".chat-log");
  if (log) log.scrollTop = log.scrollHeight;
}

async function askQuestion(question) {
  state.panel = null;
  state.searchOpen = false;
  state.view = { kind: "chat" };
  render();
  await sendChat(question);
}

function openCapture() {
  window.clearTimeout(captureTimers);
  state.searchOpen = false;
  state.panel = { kind: "capture" };
  state.capture = { step: 0, url: "", result: null, shelfId: "", busy: false, error: "" };
  render();
  document.querySelector(".url-input")?.focus();
}

function navigate(kind, id) {
  window.clearTimeout(captureTimers);
  state.menuOpen = false;
  state.panel = null;
  state.searchOpen = false;
  state.shelfFilter = "All";
  state.view = kind === "shelf" ? { kind: "shelf", id } : { kind };
  render();
  window.scrollTo({ top: 0 });
  if (kind === "knowledge" || kind === "graph") refreshKnowledge();
  if (kind === "review") loadReview();
  if (kind === "chat") document.querySelector(".chat-form input")?.focus();
}

async function runCapture(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) {
    state.capture.error = "Paste a link first.";
    renderPanel();
    return;
  }

  state.capture = { step: 0, url, result: null, shelfId: "", busy: true, error: "" };
  renderPanel();

  window.clearTimeout(captureTimers);
  captureTimers = [500, 1100, 1800].map((ms, index) =>
    window.setTimeout(() => {
      state.capture.step = index + 1;
      if (state.panel?.kind === "capture" && state.capture.busy) renderPanel();
    }, ms)
  );

  try {
    const candidate = (await api("/api/capture", { method: "POST", body: JSON.stringify({ url }) })).candidate;
    state.capture.result = candidate;
    state.capture.shelfId = candidate.shelfId || "";
    state.capture.step = captureSteps.length;
    state.capture.busy = false;
  } catch (error) {
    state.capture.error = error.message;
    state.capture.busy = false;
  }
  window.clearTimeout(captureTimers);
  if (state.panel?.kind === "capture") renderPanel();
}

async function fileCapture() {
  const candidate = state.capture.result;
  if (!candidate || isBusy("capture:file")) return;
  const shelf = state.capture.shelfId ? shelfById(state.capture.shelfId) : null;
  beginAction("capture:file", "Writing the Markdown note…");
  let message = shelf ? `Saved and filed in ${shelf.name}` : "Saved to the inbox";
  let tone = "ok";
  try {
    const { item } = await api("/api/items", {
      method: "POST",
      body: JSON.stringify({ candidate, shelfId: state.capture.shelfId }),
    });
    state.items = [item, ...state.items];
    state.notes[item.id] = item.note ?? "";
    state.panel = null;
    state.view = shelf ? { kind: "shelf", id: shelf.id } : { kind: "inbox" };
    state.shelfFilter = "All";
    refreshTree();
  } catch (error) {
    message = error.message;
    tone = "error";
  }
  endAction("capture:file");
  showToast(message, tone);
}

async function fileItem(itemId, shelfId) {
  const shelf = shelfById(shelfId);
  if (!shelf || isBusy(`move:${itemId}`)) return;
  const panelOpen = state.panel?.kind === "item" && state.panel.id === itemId;
  beginAction(`move:${itemId}`, `Filing in ${shelf.name}…`);
  let message = `Moved to ${shelf.name}`;
  let tone = "ok";
  try {
    await api("/api/items/move", {
      method: "POST",
      body: JSON.stringify({ id: itemId, shelfId }),
    });
    applyBootstrap(await api("/api/bootstrap"));
    if (panelOpen) state.panel = null;
  } catch (error) {
    message = error.message;
    tone = "error";
  }
  endAction(`move:${itemId}`);
  showToast(message, tone);
}

async function refreshTree() {
  try {
    const data = await api("/api/bootstrap");
    state.tree = data.tree ?? [];
  } catch {
    /* the tree refreshes next load */
  }
}

async function createShelf(form) {
  const name = form.querySelector("input[name=name]")?.value.trim() ?? "";
  const note = form.querySelector("input[name=note]")?.value.trim() ?? "";
  if (!name || isBusy("shelf:create")) return;
  const pendingItem = state.pendingItem;
  beginAction("shelf:create", `Creating ${name}…`);
  let message = pendingItem ? `Moved to ${name}` : `Created ${name}`;
  let tone = "ok";
  try {
    const { shelf } = await api("/api/shelves", {
      method: "POST",
      body: JSON.stringify({ name, note }),
    });
    state.pendingItem = null;
    let moveError = "";
    if (pendingItem) {
      try {
        await api("/api/items/move", {
          method: "POST",
          body: JSON.stringify({ id: pendingItem, shelfId: shelf.id }),
        });
      } catch (error) {
        moveError = error.message;
      }
    }
    applyBootstrap(await api("/api/bootstrap"));
    state.panel = null;
    state.view = { kind: "shelf", id: shelf.id };
    if (moveError) {
      message = `${shelf.name} created — link not moved: ${moveError}`;
      tone = "error";
    }
  } catch (error) {
    message = error.message;
    tone = "error";
  }
  endAction("shelf:create");
  showToast(message, tone);
}

async function deleteShelf(id) {
  const shelf = shelfById(id);
  if (!shelf) return;
  const count = state.items.filter((item) => item.shelves.includes(id)).length;
  const message = count
    ? `Delete "${shelf.name}"? Its ${count} link${count === 1 ? "" : "s"} move to the Inbox, and the folder with its _shelf.md is removed.`
    : `Delete "${shelf.name}"? The folder and its _shelf.md are removed.`;
  if (!window.confirm(message)) return;

  const busy = `shelf:delete:${id}`;
  beginAction(busy, `Deleting ${shelf.name}…`);
  let resultMessage = "Shelf deleted";
  let tone = "ok";
  try {
    const result = await api("/api/shelves/delete", {
      method: "POST",
      body: JSON.stringify({ id }),
    });
    applyBootstrap(await api("/api/bootstrap"));
    if (state.view.kind === "shelf" && state.view.id === id) state.view = { kind: "home" };
    resultMessage = result.moved
      ? `Shelf deleted · ${result.moved} link${result.moved === 1 ? "" : "s"} moved to Inbox`
      : "Shelf deleted";
  } catch (error) {
    resultMessage = error.message;
    tone = "error";
  }
  endAction(busy);
  showToast(resultMessage, tone);
}

function saveNote(id, note) {
  state.notes[id] = note;
  const badge = document.querySelector(`[data-note-state="${id}"]`);
  if (badge) badge.textContent = "Typing…";
  window.clearTimeout(noteTimers[id]);
  noteTimers[id] = window.setTimeout(async () => {
    if (badge) badge.textContent = "Saving…";
    state.noteState[id] = "saving";
    try {
      await api("/api/items/note", {
        method: "POST",
        body: JSON.stringify({ id, note }),
      });
      state.noteState[id] = "saved";
      if (badge) badge.textContent = "Saved";
    } catch (error) {
      state.noteState[id] = "";
      if (badge) badge.textContent = "Not saved";
      showToast(`Note not saved: ${error.message}`, "error");
    }
  }, 900);
}

async function openVaultFile(fileId) {
  state.vault.file = fileId;
  state.vault.content = "";
  state.vault.loading = true;
  render();
  try {
    const data = await api(`/api/vault/file?id=${encodeURIComponent(fileId)}`);
    state.vault.content = data.content;
  } catch (error) {
    state.vault.content = `Could not open this file.\n\n${error.message}`;
  }
  state.vault.loading = false;
  render();
}

function providerLabel(id) {
  return state.ai?.providers?.find((provider) => provider.id === id)?.label ?? id;
}

async function saveProviderKey(form) {
  const provider = form.dataset.provider;
  const key = form.querySelector("input[name=key]")?.value.trim() ?? "";
  if (!key || isBusy(`key:${provider}`)) return;
  beginAction(`key:${provider}`, `Saving your ${providerLabel(provider)} key…`);
  state.settings = { ...state.settings, error: "", note: "" };
  let message = `${providerLabel(provider)} key saved. Pick a model below.`;
  let tone = "ok";
  try {
    const data = await api("/api/providers/key", {
      method: "POST",
      body: JSON.stringify({ provider, key }),
    });
    state.ai = data.ai ?? state.ai;
    state.settings.drafts = { ...(state.settings.drafts ?? {}), [provider]: "" };
    delete state.modelLists[provider];
  } catch (error) {
    message = error.message;
    tone = "error";
    state.settings = { ...state.settings, error: error.message };
  }
  endAction(`key:${provider}`);
  if (tone === "ok") state.settings = { ...state.settings, note: message };
  showToast(message, tone);
}

async function clearProviderKey(provider) {
  if (isBusy(`key:${provider}`)) return;
  beginAction(`key:${provider}`, `Removing the ${providerLabel(provider)} key…`);
  try {
    const data = await api("/api/providers/key", {
      method: "POST",
      body: JSON.stringify({ provider, clear: true }),
    });
    state.ai = data.ai ?? state.ai;
    delete state.modelLists[provider];
    state.settings = { ...state.settings, note: `${providerLabel(provider)} key removed.` };
  } catch (error) {
    state.settings = { ...state.settings, error: error.message };
  }
  endAction(`key:${provider}`);
}

async function selectProvider(form) {
  const provider = form.dataset.provider;
  const model = form.querySelector("input[name=model]")?.value.trim() ?? "";
  if (!model || isBusy(`model:${provider}`)) return;
  beginAction(`model:${provider}`, `Switching to ${providerLabel(provider)}…`);
  state.settings = { ...state.settings, error: "", note: "" };
  let message = `Now reading with ${providerLabel(provider)} · ${shortModel(model)}.`;
  let tone = "ok";
  try {
    const data = await api("/api/providers/select", {
      method: "POST",
      body: JSON.stringify({ provider, model }),
    });
    state.ai = data.ai ?? state.ai;
  } catch (error) {
    message = error.message;
    tone = "error";
    state.settings = { ...state.settings, error: error.message };
  }
  endAction(`model:${provider}`);
  if (tone === "ok") state.settings = { ...state.settings, note: message };
  showToast(message, tone);
}

async function runSync() {
  if (isBusy("sync")) return;
  beginAction("sync", "Copying your Markdown to Google Drive…");
  let message = "Nothing to copy yet";
  let tone = "info";
  try {
    const result = await api("/api/sync", { method: "POST", body: "{}" });
    if (result.written) {
      message = `Copied ${result.written} Markdown file${result.written === 1 ? "" : "s"} to Google Drive`;
      tone = "ok";
    }
    actions.delete("sync");
    state.panel = null;
    state.view = { kind: "home" };
    await boot();
  } catch (error) {
    message = error.message;
    tone = "error";
    endAction("sync");
  }
  showToast(message, tone);
}

async function logout() {
  try {
    await api("/api/logout", { method: "POST", body: "{}" });
  } finally {
    window.location.href = "/";
  }
}

function wireGraph() {
  const svg = document.querySelector(".graph-svg");
  if (!svg) return;
  const nodes = Array.from(svg.querySelectorAll(".gnode"));
  const edges = Array.from(svg.querySelectorAll(".graph-edge"));
  const adjacency = new Map();
  for (const edge of edges) {
    const source = edge.dataset.source;
    const target = edge.dataset.target;
    if (!adjacency.has(source)) adjacency.set(source, new Set());
    if (!adjacency.has(target)) adjacency.set(target, new Set());
    adjacency.get(source).add(target);
    adjacency.get(target).add(source);
  }

  const apply = (id) => {
    const active = id ? new Set([id, ...(adjacency.get(id) ?? [])]) : null;
    for (const node of nodes) {
      node.classList.toggle("dim", active ? !active.has(node.dataset.node) : false);
      node.classList.toggle("focus", node.dataset.node === id);
    }
    for (const edge of edges) {
      const lit = id && (edge.dataset.source === id || edge.dataset.target === id);
      edge.classList.toggle("lit", Boolean(lit));
      edge.classList.toggle("faded", Boolean(active) && !lit);
    }
  };

  svg.addEventListener("mouseover", (event) => {
    const node = event.target.closest?.(".gnode");
    if (node) apply(node.dataset.node);
  });
  svg.addEventListener("mouseout", (event) => {
    const node = event.target.closest?.(".gnode");
    if (node) apply(state.graph.selected);
  });

  for (const node of nodes) {
    node.addEventListener("click", (event) => {
      event.stopPropagation();
      const id = node.dataset.node;
      if (node.dataset.kind === "link") {
        openItem(id.replace("link:", ""));
        return;
      }
      if (node.dataset.kind === "concept") {
        openConcept(id.replace("concept:", ""));
        return;
      }
      if (node.dataset.kind === "shelf") {
        navigate("shelf", id.replace("shelf:", ""));
        return;
      }
      state.graph.selected = state.graph.selected === id ? null : id;
      render();
    });
  }

  apply(state.graph.selected);
}

document.addEventListener("click", (event) => {
  const target = event.target.closest?.("[data-action]");
  if (!target) return;
  const action = target.dataset.action;

  switch (action) {
    case "noop":
      return;
    case "nav":
      navigate(target.dataset.nav, target.dataset.id);
      return;
    case "menu-toggle":
      state.menuOpen = !state.menuOpen;
      render();
      return;
    case "menu-close":
      state.menuOpen = false;
      render();
      return;
    case "open-item":
      openItem(target.dataset.id);
      return;
    case "flip-open":
      openFlip(target.dataset.id, target);
      return;
    case "flip-concept":
      closeFlip();
      openConcept(target.dataset.id);
      return;
    case "close-panel":
      window.clearTimeout(captureTimers);
      state.panel = null;
      state.pendingItem = null;
      render();
      return;
    case "capture-open":
      openCapture();
      return;
    case "quote-next":
      state.quoteIndex += 1;
      render();
      return;
    case "shelf-new":
      window.clearTimeout(captureTimers);
      state.searchOpen = false;
      state.pendingItem = null;
      state.panel = { kind: "shelf-new" };
      render();
      document.querySelector("[data-shelf-form] input[name=name]")?.focus();
      return;
    case "shelf-delete":
      deleteShelf(target.dataset.id);
      return;
    case "capture-retry":
      runCapture(state.capture.url);
      return;
    case "capture-file":
      fileCapture();
      return;
    case "file-item":
      fileItem(target.dataset.id, target.dataset.shelf);
      return;
    case "filter":
      state.shelfFilter = target.dataset.source;
      render();
      return;
    case "graph-toggle": {
      const key = target.dataset.key;
      state.graph[key] = !state.graph[key];
      state.graph.selected = null;
      render();
      return;
    }
    case "concept-open":
      openConcept(target.dataset.id);
      return;
    case "wiki-rebuild":
      rebuildWiki();
      return;
    case "chat-ask":
      askQuestion(target.dataset.question ?? "");
      return;
    case "review-period":
      state.review.period = target.dataset.period === "month" ? "month" : "week";
      state.review.offset = 0;
      state.review.data = null;
      render();
      loadReview();
      return;
    case "review-prev":
      state.review.offset -= 1;
      state.review.data = null;
      render();
      loadReview();
      return;
    case "review-next":
      if (state.review.offset < 0) {
        state.review.offset += 1;
        state.review.data = null;
        render();
        loadReview();
      }
      return;
    case "review-brief":
      writeBrief();
      return;
    case "review-reset":
      state.review.narrative = "";
      render();
      return;
    case "review-save":
      saveReview();
      return;
    case "sync-run":
      runSync();
      return;
    case "provider-clear":
      clearProviderKey(target.dataset.provider);
      return;
    case "theme-set": {
      const theme = themeById(target.dataset.theme);
      if (theme.id === state.theme) return;
      applyTheme(theme.id);
      return;
    }
    case "item-refresh":
      refreshItem(target.dataset.id);
      return;
    case "vault-file":
      openVaultFile(target.dataset.id);
      return;
    case "search-open":
      state.query = "";
      state.searchOpen = true;
      render();
      return;
    case "search-close":
      state.searchOpen = false;
      render();
      return;
    case "search-item":
      openItem(target.dataset.id);
      return;
    case "search-shelf":
      navigate("shelf", target.dataset.id);
      return;
    case "logout":
      logout();
      return;
    case "reload":
      window.location.reload();
      return;
    default:
      return;
  }
});

document.addEventListener("submit", (event) => {
  const chatForm = event.target.closest?.("[data-chat-form]");
  if (chatForm) {
    event.preventDefault();
    const input = chatForm.querySelector("input[name=question]");
    const question = input?.value ?? "";
    if (input) input.value = "";
    sendChat(question);
    return;
  }
  const shelfForm = event.target.closest?.("[data-shelf-form]");
  if (shelfForm) {
    event.preventDefault();
    createShelf(shelfForm);
    return;
  }
  const keyForm = event.target.closest?.("[data-provider-key]");
  if (keyForm) {
    event.preventDefault();
    saveProviderKey(keyForm);
    return;
  }
  const modelForm = event.target.closest?.("[data-provider-model]");
  if (modelForm) {
    event.preventDefault();
    selectProvider(modelForm);
    return;
  }
  const localForm = event.target.closest?.("[data-local-form]");
  if (localForm) {
    event.preventDefault();
    const path = localForm.querySelector("input[name=path]")?.value ?? "BookShelf";
    openLocalFolder(path);
    return;
  }
  const form = event.target.closest?.("[data-capture-form]");
  if (!form) return;
  event.preventDefault();
  const input = form.querySelector("input[name=url]");
  runCapture(input?.value ?? "");
});

document.addEventListener("change", (event) => {
  const shelfSelect = event.target.closest?.("[data-capture-shelf]");
  if (shelfSelect) {
    state.capture.shelfId = shelfSelect.value;
    return;
  }
  const fileSelect = event.target.closest?.("[data-file-item]");
  if (fileSelect) {
    const id = fileSelect.dataset.id;
    if (fileSelect.value === "__new") {
      window.clearTimeout(captureTimers);
      state.pendingItem = id;
      state.panel = { kind: "shelf-new" };
      render();
      document.querySelector("[data-shelf-form] input[name=name]")?.focus();
      return;
    }
    if (fileSelect.value) fileItem(id, fileSelect.value);
  }
});

overlayRoot.addEventListener("input", (event) => {
  if (!event.target.matches(".search-field input")) return;
  state.query = event.target.value;
  const results = document.getElementById("search-results");
  if (results) results.innerHTML = searchResultsHTML();
});

document.addEventListener("input", (event) => {
  const note = event.target.closest?.("[data-note]");
  if (note) saveNote(note.dataset.note, note.value);
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    state.query = "";
    state.searchOpen = !state.searchOpen;
    render();
    return;
  }
  if (event.key === "Escape") {
    if (state.menuOpen) {
      state.menuOpen = false;
      render();
    } else if (state.searchOpen) {
      state.searchOpen = false;
      render();
    } else if (state.panel) {
      state.panel = null;
      state.pendingItem = null;
      window.clearTimeout(captureTimers);
      render();
    }
  }
});

window.addEventListener("scroll", syncHeaderShadow, { passive: true });

boot();
