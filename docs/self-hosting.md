# Shelf

> Short setup guide: the **[README](../README.md)**. This page is the long version —
> knowledge-layer internals, the API table, troubleshooting, Google verification and
> Vercel deployment.

A local bookmark shelf that reads what you saved. Paste any link (LinkedIn,
GitHub, an article) and the app fetches it, writes a real note — what it is, key
points, why it matters and where it will be useful — files it on a shelf and
links it into a knowledge layer.

The point is that bookmarks die. You save something because it matters today and
never open it again. Shelf keeps the reason you saved it, connects it to older
saves, answers questions from your own notes, and brings the forgotten links back
in a weekly and monthly review.

Everything is stored as an **OKF v0.3** (Open Knowledge Format) bundle: Markdown
notes with YAML frontmatter whose only required field is `type`. Any OKF-aware
tool or agent can read the folder without conversion.

- **Knowledge layer** — every note carries concepts. Concepts that keep appearing
together become themes; bridges, thin topics, dormant threads and never-reopened
links are reported in plain language.
- **Chat** — ask about your own shelf. Answers are grounded in your notes and cite
the link behind each claim.
- **Weekly / monthly wrapups** — what you saved, what connects to older notes,
what has been sitting unopened, and what to do next.

Two storage modes:

- **Local BookShelf** — point the app at a folder on this computer. No account, no
  upload; the landing page opens straight into it.
- **Google Drive** — sign in with Google, notes live in `BookShelf/` in your Drive,
  so they follow you to any machine. A local shelf can be copied into Drive later
  at any time (Settings → Google Drive sync).

Models are bring-your-own-key: OpenRouter, OpenAI, Anthropic or xAI. Pick a
provider, paste a key, choose any model the provider offers, and switch whenever
you like — all from Settings → Models.

Markdown files are the source of truth. Each item is one OKF concept document: a
`.md` file whose frontmatter has `type: Link`, a one-line `description`, a
`resource` URI, `tags`, a `timestamp`, plus `concepts` and `saved`. The body holds
`## What it is`, `## Key points`, `## Why it matters`, `## Where this will be useful`,
`## Concepts` (bundle-absolute links to `/Knowledge/<concept>.md`), `## Connections`
and `## My note`.

---

## 1. Prerequisites

- **Node.js 18 or newer** (uses global `fetch` and `node:test`). Check with `node --version`.
- No `npm install` is needed — the app has zero dependencies.

## 2. Configure `.env`

Copy the template and fill it in:

```bash
cp .env.example .env
```

### Google sign-in + Drive (optional, needed for Drive mode)

In [Google Cloud Console](https://console.cloud.google.com/):

1. **APIs & Services → Library** → search **Google Drive API** → **Enable**.
2. **Google Auth Platform → Branding** — set an app name (e.g. `Shelf`) and contact emails.
3. **Audience** — `External` is fine. Under **Test users**, add the Google account
   you will sign in with.
4. **Data Access → Add or remove scopes** → add `https://www.googleapis.com/auth/drive.file`.
5. **Clients → Create client → Web application**, name it `Shelf web`, and add the
   redirect URI **exactly** as:
   `http://localhost:5180/auth/google/callback`
6. Copy the generated **Client ID** and **Client secret** into `.env`:

```env
GOOGLE_CLIENT_ID=....apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
GOOGLE_REDIRECT_URI=http://localhost:5180/auth/google/callback
```

The `drive.file` scope is least-privilege: the app only sees the `BookShelf`
folder and files it creates, never the rest of your Drive.

> While the consent screen is in **Testing**, Google expires refresh tokens after
> 7 days, so you will need to sign in again each week. Publishing the app (or an
> Internal/Workspace audience) removes that.

### OpenRouter (required for AI summaries)

1. Create a key at [openrouter.ai/keys](https://openrouter.ai/keys).
2. Put it in `.env`:

```env
OPENROUTER_API_KEY=sk-or-...
# Optional. Leave blank to use the first free model the app finds.
OPENROUTER_MODEL=
```

Only free models are accepted: the server refuses any model id that does not end
in `:free` and any model with non-zero pricing. Free models still require a key.

### Other settings

```env
PORT=5180
# Leave blank and the server reads it from the Windows proxy (PAC) settings.
SHELF_PROXY=
```

## 3. Start the app

```bash
npm start
# or: node server.mjs
# or: npm run dev
```

On Windows, **`start.bat`** does the checks first: Node 18+, the project files, `.env`,
and whether the port is free. If Shelf is already running there it just opens it; if
another program holds the port it offers to stop it or pick a new one. Otherwise it
starts the server and opens the browser once the server answers.
`start.bat --check` runs the checks only, `start.bat 5200` uses another port.

You should see a line like `Shelf listening on http://localhost:5180`.

Open **http://localhost:5180** — use `localhost`, not `127.0.0.1`, because the session
cookie and the Google redirect URI are tied to that exact origin.

Stop the server with `Ctrl+C`.

## 4. First use

1. **Sign in with Google** to use Drive mode, or type a folder path (e.g. `BookShelf`)
   next to **Local BookShelf** and open it. A local folder is created and seeded with
   five shelves: AI Engineering, Career, Design Systems, Product, Reading List.
2. Paste a URL into the capture box, pick or accept the suggested shelf, and save.
3. A Markdown file appears under the shelf, with an AI summary and key points.
4. Edit the note in the reader panel; it debounce-saves back to the same file.
5. **Concepts** shows the knowledge layer: themes, bridges and the observations the
graph draws from your notes. **Rebuild wiki** writes the OKF bundle to disk and
normalises older notes to typed frontmatter.
6. **Ask the shelf** answers questions from your own notes, with citations.
7. **Review** gives you the weekly or monthly wrapup, and can save it as an OKF
`type: Review` note under `Wrapups/`.
8. **Vault** lists the real files, **Graph** shows the concept graph, **Search**
filters across titles, summaries, concepts and notes.
9. **Themes** (under Setup) rebinds the whole app in one of eight colour
palettes — cream-and-coral, midnight iris, lavender ledger, violet nocturne,
fern, scarlet asphalt, confetti press, or the original First Edition. The
choice is stored in this browser and repaints every screen.

## 5. Where the files live

- **Drive mode:** `BookShelf/Shelves/<Shelf>/*.md` and `BookShelf/Inbox/`, visible in
  Google Drive. Shelves also get a `_shelf.md` index file.
- **Local mode:** the same layout inside the folder you pointed the app at.
- **Sessions:** `.data/sessions.json` on this machine (gitignored, mode `0600`).
  Tokens never reach the browser.

## 6. The knowledge layer, the wiki and reviews

The library is written back out as an OKF bundle when you press **Rebuild wiki**:

```
BookShelf/
  index.md                 OKF root index — okf_version, title, description, license
  log.md                   change history, one ## YYYY-MM-DD block per day
  Knowledge/
    index.md               theme listing (no frontmatter, per the spec)
    retrieval.md           type: Concept — links, related concepts, working notes
  Wrapups/
    2026-W49.md            type: Review — the saved wrapup
  Shelves/<Shelf>/
    _shelf.md              type: Shelf
    2026-12-07-....md      type: Link
  Inbox/…
```

Notes that predate typed frontmatter are rewritten from what was parsed the first
time you rebuild, so the whole folder becomes conformant; their body sections are
preserved.

How the layer is built (`server/knowledge.mjs`):

- concepts come from the note, falling back to `topics` for older notes;
- concepts that appear in the same link get weighted co-occurrence edges;
- label propagation turns those edges into themes (clusters);
- link-to-link edges appear when two notes cover nearly the same concepts;
- the graph is read back as observations: the dominant theme, a bridge between two
themes, concepts resting on a single link, dormant threads, never-reopened links
and cross-shelf overlaps.

Reopening a link is tracked locally in `.data/activity.json` (never in the notes),
which is what the "never reopened" counts and the review's revisit list are based
on.

### API

| Endpoint | What it does |
| --- | --- |
| `GET /api/knowledge` | graph, themes, observations and usage counts |
| `POST /api/knowledge/rebuild` | writes the OKF bundle and normalises legacy notes |
| `POST /api/chat` | `{ question, history }` → grounded answer + sources |
| `GET /api/wrapups?period=week\|month&offset=0` | review digest for a period |
| `POST /api/wrapups/brief` | AI-written brief for that digest |
| `POST /api/wrapups/save` | writes `Wrapups/<id>.md` as an OKF `type: Review` |
| `POST /api/items/open` | records that a saved link was reopened |
| `GET /api/providers` | configured providers, saved keys (masked) and the active model |
| `POST /api/providers/key` | `{ provider, key }` saves a key, `{ provider, clear: true }` removes it |
| `POST /api/providers/select` | `{ provider, model }` switches the model used for reading |
| `POST /api/sync` | copies the pending local shelf into Google Drive |

## 7. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `redirect_uri_mismatch` | The URI in Google Console must be exactly `http://localhost:5180/auth/google/callback` — no trailing slash, `http`, `localhost`. |
| `403 access_denied` during sign-in | Your account isn't listed under **Audience → Test users**. |
| Sign-in works but Drive calls fail | Google Drive API isn't enabled for the project. |
| `Google sign-in is not configured` (501) | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` missing from `.env`, or the server wasn't restarted after editing it. |
| `fetch failed` after approving the Google prompt | The server process has no route out. Check the proxy row below. |
| Capture fails with `Could not resolve <site>` / `fetch failed`, but the same link opens in your browser | Your network goes out through a company proxy that Node ignores. The server reads `SHELF_PROXY` or your Windows proxy (PAC) settings automatically; verify the detected route with `node server/net.mjs`. If the proxy needs a personal sign-in, run `node server/net.mjs` to see the refusal and ask IT for a proxy account. |
| Capture fails with a model error | No provider key yet, a rejected key, or a free-tier 429. Open Settings → Models and add a key; the error text names the provider and the fix. |
| Keys do not save on Vercel | Serverless has no writable disk, so a pasted key is sealed into the session cookie instead. If that fails, the cookie is full — remove a key you no longer use, or set the provider key as an environment variable. |
| Port already in use | Change `PORT` in `.env`, and register that port as an extra redirect URI (`http://localhost:<port>/auth/google/callback`). |
| Cookie ignored / instantly signed out | You opened `127.0.0.1` instead of `localhost`. |

## 8. Tests

```bash
npm test
```

Runs the Markdown/OKF, knowledge-layer, wrapup, retrieval and URL-safety tests with the built-in Node test runner.

## 9. Files

```
index.html            app shell, title, icon links
logo.svg              Shelf mark, vector cut of the app icon
favicon.ico           tab icon, 16/32/48/192
icon-192.png          app icon (manifest, Android)
icon-512.png          app icon (manifest, splash)
icon-maskable-512.png app icon with maskable safe area
apple-touch-icon.png  iOS home screen icon
manifest.webmanifest  web app manifest (name, colours, icons)
start.bat             Windows launcher: preflight checks, port watch, opens the browser
api/index.js          Vercel entry point (same handler)
vercel.json           Vercel routing + bundled static files
src/app.js            UI and API wiring
src/styles.css        base tokens, layout, components
src/theme.css         landing, settings, progress and motion
src/themes.css        the eight colour themes + theme picker
src/motion.css        view transitions, entrance staggers, hover/press motion
server.mjs            HTTP server, routes, static allowlist
server/env.mjs        .env loader and config
server/session.mjs    cookie sessions
server/google.mjs     OAuth (PKCE) + Drive REST
server/vault.mjs      Drive-backed vault
server/local-vault.mjs filesystem vault
server/net.mjs        outbound HTTP: company proxy detection + tunneling
server/ai.mjs         URL fetch, extraction, provider-agnostic model calls
server/providers.mjs  provider registry (OpenRouter, OpenAI, Anthropic, xAI)
server/keyring.mjs    BYOK keys: .data/keys.json, or the sealed cookie on Vercel
server/legal.mjs      privacy policy and terms pages (/privacy, /terms)
server/keyvault.mjs   encrypted key backup in the Drive app data folder
server/ai-settings.mjs active provider/model per session
server/sync.mjs       local folder -> Google Drive copy
server/markdown.mjs   OKF note build + parse
server/knowledge.mjs  concept graph, themes, observations
server/chat.mjs       retrieval + grounded answers
server/wrapup.mjs     weekly/monthly review digests
server/okf.mjs        OKF bundle writer (index.md, log.md, concept pages)
server/activity.mjs   local reopen tracking
src/app.js            UI: library, concepts, graph, chat, review
src/styles.css        theme
test/                 node:test suites
```
---

## Model providers (BYOK)

Shelf never needs an OpenAI-only setup. Any one of these keys is enough to read,
summarise, chat and write a review brief:

| Provider | Environment variable | Where to create it |
| --- | --- | --- |
| OpenRouter | `OPENROUTER_API_KEY` | <https://openrouter.ai/keys> |
| OpenAI | `OPENAI_API_KEY` | <https://platform.openai.com/api-keys> |
| Anthropic | `ANTHROPIC_API_KEY` | <https://console.anthropic.com/settings/keys> |
| xAI (Grok) | `XAI_API_KEY` | <https://console.x.ai> |

Open **Settings → Models** in the app, paste a key, then type or pick a model id
and press **Use provider**. Switching provider or model takes effect on the next
capture, chat question or brief — no restart.

- A key pasted in the UI is written to `.data/keys.json` (owner-only, outside the
  vault) and overrides the environment variable of the same name. A serverless
  deploy has no writable disk, so there the key is sealed into the session cookie
  instead and labelled **browser key** — encrypted, `HttpOnly`, and tied to that
  browser for the cookie's 30 days. All four providers work that way, and the
  "Remove key" button clears it.
- A key that comes from `.env` is labelled **server key**. A server-wide
  `OPENROUTER_API_KEY` is restricted to models ending in `:free`; a key you paste
  yourself pays for its own calls, so any model is allowed.
- Any model id the provider knows can be typed into the field — new models do not
  need an app update.
- When a call fails, the error names the provider and the fix: rejected key (401),
  no credit (402), unknown model (404), rate limit (429). OpenRouter free models
  share a small pool, which is what produced the stream of 429s.

## Syncing a local shelf to Google Drive

1. Open the local folder as usual (landing page → **Open local folder**).
2. Go to **Settings → Google Drive sync** and press **Sign in & sync** (the
   sidebar has the same link under Vault).
3. Sign in. Shelf copies every `.md` file from the folder — `index.md`, `log.md`,
   the shelves, `Knowledge/` and `Wrapups/` — into `BookShelf/` in your Drive,
   with a progress bar while it works.
4. The app then reopens in Drive mode on the same content. The local folder is
   left exactly as it was, so you can keep using either copy.

If you sign in with Google without pressing sync, nothing is copied — the Drive
folder is simply used from then on. `drive.file` scope means Shelf can only see
files it created itself.

## Publishing the Google OAuth app

The “Google hasn’t verified this app” screen appears because the OAuth consent
screen is **External** and still in **Testing**.

**If this is just for you**, you do not need verification:

1. Google Cloud → **Google Auth Platform → Audience** (or *OAuth consent screen*).
2. Under **Test users**, add the exact Google address you sign in with.
3. On the warning page press **Continue**. That is all.
4. Testing-mode refresh tokens expire after 7 days, so Google may ask you to sign
   in again roughly weekly. Publishing removes that.

**To let anyone sign in without the warning**, publish and verify the app:

1. **Branding**: app name, support email, 120×120 logo, homepage URL, privacy
   policy URL, terms URL, and the authorized domain (your Vercel domain). Verify
   ownership of that domain in Google Search Console first.
2. **Audience → Publish app.** The scope list includes
   `https://www.googleapis.com/auth/drive.file`.
3. Submit the verification request. Google asks for:
   - a justification for `drive.file` — for example “Shelf stores the user's notes
     as Markdown files in a `BookShelf` folder the app creates in Drive”;
   - a demo video of the full flow: landing page → Google sign-in → consent →
     the app showing notes → sync;
   - confirmation that Google user data is not sold, used for ads, or transferred.
4. `drive.file` is a *sensitive* scope, not a *restricted* one, so a CASA security
   assessment is normally not required. Reviews take days to weeks; while one is
   pending the app keeps working for up to 100 users with the warning screen.
5. The redirect URI must use HTTPS and live on the verified domain:
   `https://<your-domain>/auth/google/callback`.

## Deploying to Vercel

Shelf is a Node HTTP server, so Vercel runs it as one function: `api/index.js`
exports the same handler `node server.mjs` uses, and `vercel.json` sends every
path to it. `index.html`, `logo.svg` and `src/` are bundled with the function by
`includeFiles`, so there is no build step.

1. **Push the repository to GitHub.** `.env` and `.data/` are gitignored and must
   stay out of the repo.
2. In Vercel: **Add New → Project → Import** the repository.
   Framework preset **Other**, build command empty, output directory empty, root
   directory the repository root.
3. **Settings → Environment Variables** — add these for Production (and Preview if
   you sign in there):

   | Name | Value |
   | --- | --- |
   | `GOOGLE_CLIENT_ID` | from Google Cloud → Credentials |
   | `GOOGLE_CLIENT_SECRET` | from the same OAuth client |
   | `GOOGLE_REDIRECT_URI` | `https://<project>.vercel.app/auth/google/callback` |
   | `SESSION_SECRET` | a long random string, e.g. `openssl rand -hex 32` |
   | `OPENROUTER_API_KEY` | **or** `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY` |

   `OPENROUTER_MODEL` and `SHELF_PROXY` are optional. Vercel injects environment
   variables as `process.env`; `server/env.mjs` reads them directly, so no `.env`
   file is needed or uploaded.
4. **Google Cloud → Credentials → your OAuth client** — add the deployed callback
   URI exactly. Each Preview deployment has its own domain, so either add that
   preview URI too or test sign-in on the production domain only.
5. **Deploy.** Vercel installs nothing (zero dependencies), bundles the function
   and gives you a URL. Open it and confirm the landing page renders.
6. **What differs on Vercel** (all expected, not bugs):
   - Local-folder mode is disabled — the serverless filesystem is read-only and
     ephemeral. Drive mode is the storage there.
   - Pasting a key in Settings works. With no writable disk the key is sealed into
     the session cookie (AES-GCM, `HttpOnly`, 30 days) and labelled **browser
     key**, so it applies to that browser only. A key in an environment variable
     is labelled **server key** and applies to every visitor.
   - Sessions travel in an encrypted cookie sealed with `SESSION_SECRET` instead
     of `.data/sessions.json`.
   - Reopen counts (`activity.json`) live in memory and can reset between
     function instances; the Markdown notes in Drive are unaffected.
7. **Function duration:** a capture fetches the page and then calls a model. Vercel
   Hobby functions default to a short timeout, so a slow provider can exceed it.
   Raise the function duration in Project → Settings → Functions (up to 60 s with
   Fluid compute) if captures time out; the same request works fine locally.
8. Later deploys: push to the connected branch. Rotate a key by editing the
   environment variable and redeploying. Changing `SESSION_SECRET` signs everyone
   out.
