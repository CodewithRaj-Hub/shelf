# Shelf

Save a link, get a note you own.

Shelf reads what you saved — the article, the repo, the paper, the video — and
writes a real Markdown note about it: what it is, the key points, why it matters,
and where it will be useful. Notes are filed on shelves and linked into a
knowledge layer, so the reason you saved something survives longer than the tab.

Everything is stored as an **OKF v0.3** (Open Knowledge Format) bundle: Markdown
files with YAML frontmatter. No database, no export step, no lock-in — any editor
or AI agent can read the folder as it sits on disk.

- **Local-first** — point it at a folder on your machine; nothing is uploaded.
- **Or Google Drive** — notes live in `BookShelf/` in your Drive and follow you.
- **Bring your own model key** — OpenRouter, OpenAI, Anthropic or xAI, your choice.
- **Zero dependencies** — `git clone`, `npm start`, done. No `npm install`.

New to the project? **[How Shelf works, and what OKF is →](https://codewithraj-hub.github.io/shelf/)**
is a static walkthrough of the design decisions you can borrow.

---

## 1. What you need

| Requirement | Notes |
| --- | --- |
| **Node.js 18 or newer** | Check with `node --version`. Uses global `fetch` and `node:test`. |
| **A model API key** | One key from any one provider. Required for summaries, chat and reviews. See [§4](#4-keys-you-need-and-where-to-get-them). |
| **Google Cloud OAuth client** | Optional — only if you want Google Drive mode. Skipped for local folders. |

There is nothing to install. The project has no `dependencies` in `package.json`.

## 2. Quick start

```bash
git clone https://github.com/CodewithRaj-Hub/shelf.git
cd shelf
cp .env.example .env      # then add your model key (see §4)
npm start                 # or: node server.mjs
```

Open **http://localhost:5180** — use `localhost`, not `127.0.0.1`, because the
session cookie and the Google redirect URI are bound to that exact origin.

On Windows you can double-click **`start.bat`** instead. It runs the checks
first (Node version, project files, `.env`, whether the port is free), starts the
server, then opens the browser when it answers. `start.bat --check` runs the checks
only, and `start.bat 5200` starts on another port.

Stop the server with `Ctrl+C`.

## 3. First run

1. Type a folder name (for example `BookShelf`) next to **Local BookShelf** and
   open it. The folder is created and seeded with five shelves.
2. Paste a link into the capture box, accept or change the suggested shelf, save.
3. A Markdown file appears in that folder, written by the model.
4. **Concepts** shows the knowledge layer; **Ask the shelf** answers questions
   from your own notes with citations; **Review** gives you the weekly wrapup.

Google Drive works the same way, after you add the Google keys in §4 and sign in.
A local shelf can be copied into Drive later from **Settings → Google Drive sync**.

## 4. Keys you need, and where to get them

### Required: one model key

Shelf needs exactly **one** of these to read links, answer questions and write
reviews. They are interchangeable — pick whichever you already have.

| Provider | Environment variable | Create the key at |
| --- | --- | --- |
| **OpenRouter** (recommended, has free models) | `OPENROUTER_API_KEY` | <https://openrouter.ai/keys> |
| OpenAI | `OPENAI_API_KEY` | <https://platform.openai.com/api-keys> |
| Anthropic | `ANTHROPIC_API_KEY` | <https://console.anthropic.com/settings/keys> |
| xAI (Grok) | `XAI_API_KEY` | <https://console.x.ai> |

Put it in `.env`:

```env
OPENROUTER_API_KEY=sk-or-v1-...
# Optional. Leave blank to use the first free model the app finds.
OPENROUTER_MODEL=
```

A server-wide `OPENROUTER_API_KEY` is restricted to models whose id ends in
`:free`. Paste your own key in **Settings → Models** instead and any model the
provider offers is allowed — that key is stored in `.data/keys.json` (gitignored)
and overrides the environment variable.

> Keys are never written into your notes, and they never reach the browser.

### Optional: Google sign-in + Drive

Needed only for Drive mode. Entirely skippable if you use a local folder.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create (or
   pick) a project.
2. **APIs & Services → Library** → enable **Google Drive API**.
3. **Google Auth Platform → Branding** — set an app name and contact email.
4. **Audience** — choose **External**, then under **Test users** add the exact
   Google account you will sign in with. (Any Google account works as a test
   user, up to 100. While the app is in Testing, sign-in expires every 7 days —
   that is Google's rule, not Shelf's. This matters for Drive sync.)
5. **Data Access** → add the scope `https://www.googleapis.com/auth/drive.file`.
6. **Clients → Create client → Web application**, then add this redirect URI
   *exactly*:

   ```
   http://localhost:5180/auth/google/callback
   ```

7. Copy the Client ID and Client secret into `.env`:

```env
GOOGLE_CLIENT_ID=....apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
GOOGLE_REDIRECT_URI=http://localhost:5180/auth/google/callback
```

`drive.file` is least-privilege: Shelf can only see the `BookShelf` folder and the
files it created, never the rest of your Drive.

Common sign-in errors (`redirect_uri_mismatch`, `403 access_denied`) are in the
[troubleshooting table](docs/self-hosting.md#7-troubleshooting).

### Optional: everything else

```env
PORT=5180          # change if the port is taken (and add the new redirect URI)
SESSION_SECRET=    # long random string; required for serverless deploys only
SHELF_PROXY=       # leave blank to auto-detect from Windows proxy (PAC) settings
```

`.env` is gitignored. On a hosted deploy, set the same names as environment
variables instead.

## 5. Where your notes live

```
BookShelf/
  index.md                 OKF root index
  log.md                   change history
  Knowledge/index.md       themes, then one page per concept
  Knowledge/retrieval.md   type: Concept
  Wrapups/2026-W49.md      type: Review
  Shelves/<Shelf>/_shelf.md
  Shelves/<Shelf>/2026-12-07-....md    type: Link
  Inbox/
```

Each saved link is one `.md` file: frontmatter (`type: Link`, `description`,
`resource`, `tags`, `timestamp`, `concepts`) and a body with fixed sections —
`What it is`, `Key points`, `Why it matters`, `Where this will be useful`,
`Concepts`, `Connections`, `My note`. Concepts link with bundle-absolute paths
(`/Knowledge/retrieval.md`), so the folder stays valid wherever you move it.

`.data/sessions.json` (tokens) and `.data/activity.json` (which links you reopened)
stay on your machine and are gitignored.

## 6. Checks

```bash
npm test        # OKF/Markdown, knowledge layer, wrapups, retrieval, URL safety
```

## 7. Where to go next

- **[docs/self-hosting.md](docs/self-hosting.md)** — full setup detail, the
  knowledge layer explained, API table, troubleshooting, Google verification and
  Vercel deployment.
- **[Static walkthrough](https://codewithraj-hub.github.io/shelf/)** — the design
  decisions, core concepts and an OKF primer. Source in [`docs/`](docs/index.html);
  publish it with GitHub Pages by pointing Pages at `main` → `/docs`.

## License

[MIT](LICENSE) © 2026 Rajkumar Karuppaiya <raj.karup93@gmail.com>. The notes the app
writes into your own bundle are yours — the OKF files carry `license: CC-BY-4.0` so a
shared bundle stays openly readable.
