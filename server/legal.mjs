// The privacy policy and terms pages. An External OAuth app cannot be published
// without a home page, a privacy policy and (recommended) terms, so these are
// served as plain HTML by the same handler that runs locally and on Vercel.

const CONTACT = "Karuppaiya.Rajkumar@in.bosch.com";
const UPDATED = "7 December 2026";

const STYLES = `
  :root {
    --paper: #eee9df;
    --surface: #f8f5ee;
    --ink: #2b2a27;
    --ink-2: #4a463f;
    --ink-3: #6b665c;
    --line: var(--line-mid, rgba(43, 42, 39, 0.32));
    --yellow: #fadd7c;
    --mono: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 20px 64px;
    background-color: var(--paper);
    background-image: radial-gradient(color-mix(in srgb, var(--ink) 9%, transparent) 1px, transparent 1px);
    background-size: 26px 26px;
    color: var(--ink);
    font-family: "Inter", "Helvetica Neue", Arial, system-ui, sans-serif;
    font-size: 14px;
    line-height: 1.62;
    -webkit-font-smoothing: antialiased;
  }
  .doc { max-width: 720px; margin: 0 auto; }
  header.bar {
    display: flex;
    align-items: center;
    gap: 14px;
    padding-bottom: 14px;
    margin-bottom: 26px;
    border-bottom: 2px solid var(--ink);
  }
  .brand {
    font-weight: 900;
    letter-spacing: 0.16em;
    font-size: 15px;
  }
  .stamp {
    margin-left: auto;
    padding: 3px 9px;
    border: 1.4px solid var(--line);
    border-radius: 999px;
    font-family: var(--mono);
    font-size: 9.5px;
    letter-spacing: 0.1em;
    color: var(--ink-3);
    text-transform: uppercase;
  }
  a { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
  a:hover { color: var(--accent, #3554f5); }
  h1 {
    margin: 0 0 6px;
    font-size: clamp(28px, 4.4vw, 42px);
    font-weight: 900;
    letter-spacing: -0.035em;
    line-height: 1.04;
  }
  h1 em {
    font-style: normal;
    background: linear-gradient(transparent 64%, var(--yellow) 64%);
  }
  .meta {
    margin: 0 0 26px;
    font-family: var(--mono);
    font-size: 10.5px;
    letter-spacing: 0.06em;
    color: var(--ink-3);
    text-transform: uppercase;
  }
  h2 {
    margin: 30px 0 8px;
    font-size: 15px;
    font-weight: 900;
    letter-spacing: -0.01em;
    display: flex;
    gap: 9px;
    align-items: baseline;
  }
  h2 .n {
    font-family: var(--mono);
    font-size: 10px;
    color: var(--ink-3);
    letter-spacing: 0.12em;
  }
  p { margin: 0 0 10px; color: var(--ink-2); }
  ul { margin: 0 0 12px; padding-left: 18px; color: var(--ink-2); }
  li { margin-bottom: 5px; }
  code {
    font-family: var(--mono);
    font-size: 11.5px;
    padding: 1px 5px;
    border: 1.2px solid var(--line);
    border-radius: 4px;
    background: var(--surface);
  }
  .card {
    margin: 22px 0;
    padding: 14px 16px;
    background: var(--surface);
    border: 2px solid var(--ink);
    border-radius: 9px;
    box-shadow: 2px 2px 0 #3a3833;
  }
  .card p:last-child { margin-bottom: 0; }
  footer {
    margin-top: 40px;
    padding-top: 14px;
    border-top: 1.5px dashed var(--line);
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    font-family: var(--mono);
    font-size: 10.5px;
    color: var(--ink-3);
  }
  footer a { color: var(--ink-3); }
  @media (max-width: 540px) {
    body { padding: 18px 14px 48px; }
    header.bar { flex-wrap: wrap; }
    footer { flex-direction: column; }
  }
`;

function shell(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="index" />
<title>${title} · Shelf</title>
<script>
  // Follow the theme picked in the app (kept in this browser).
  try {
    var savedTheme = localStorage.getItem("shelf.theme");
    if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  } catch (error) {}
</script>
<style>${STYLES}</style>
<link rel="stylesheet" href="/src/themes.css" />
</head>
<body>
<div class="doc">
  <header class="bar">
    <a class="brand" href="/">SHELF</a>
    <span class="stamp">${title}</span>
  </header>
  ${body}
  <footer>
    <a href="/">Back to Shelf</a>
    <a href="/privacy">Privacy</a>
    <a href="/terms">Terms</a>
    <span>Updated ${UPDATED}</span>
  </footer>
</div>
</body>
</html>`;
}

export function privacyHTML() {
  return shell(
    "Privacy",
    `<h1>Your notes stay <em>yours.</em></h1>
<p class="meta">Privacy policy · ${UPDATED}</p>

<p>Shelf is a bookmark notebook: you save a link, it writes a Markdown note and keeps it in a folder you control. This page explains exactly what Shelf does with your data. It applies to this Shelf instance and to the Google sign-in it offers.</p>

<h2><span class="n">01</span>What Shelf stores</h2>
<ul>
  <li><strong>Your notes.</strong> Plain Markdown files, either in a folder you pick on your own computer or in a <code>BookShelf</code> folder in your Google Drive. Each note holds the link you saved, a summary, key points, tags and links to related notes.</li>
  <li><strong>Your Google account basics.</strong> When you sign in with Google, Shelf receives your name, email address and profile picture URL, and keeps them in an encrypted session cookie so the app can greet you and show your shelf.</li>
  <li><strong>Your model key.</strong> A key you paste in Settings is kept in <code>.data/keys.json</code> on a self-hosted install, or sealed inside the encrypted session cookie on a hosted deployment. On a hosted deployment an encrypted copy is also kept in Shelf's hidden app data folder in your Google Drive (the <code>drive.appdata</code> scope), so a new browser can restore it after you sign in. It is used only to call the model provider you selected.</li>
  <li><strong>A local reopen log.</strong> On a self-hosted install, <code>.data/activity.json</code> counts which notes you reopen so the review screen can suggest forgotten ones. It contains note titles and timestamps, nothing else.</li>
</ul>

<h2><span class="n">02</span>What Google data Shelf can see</h2>
<p>Shelf asks for four scopes: <code>openid</code>, <code>email</code>, <code>profile</code> and <code>https://www.googleapis.com/auth/drive.file</code>.</p>
<p>The <code>drive.file</code> scope is deliberately narrow: Shelf can see and change only the files it creates itself, plus files you explicitly pick for it. It cannot read the rest of your Drive. Shelf uses it to create and update the Markdown notes in your <code>BookShelf</code> folder.</p>
<p>Shelf's use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, including its Limited Use requirements. Google user data is not used for advertising, is not sold, and is not used to train models.</p>

<h2><span class="n">03</span>What leaves your device</h2>
<ul>
  <li><strong>Link capture.</strong> When you save a link, the Shelf server fetches that page and sends the extracted article text to the model provider whose key you supplied (OpenRouter, OpenAI, Anthropic or xAI) so it can write the note. That provider's own terms and privacy policy apply to that request.</li>
  <li><strong>Questions.</strong> When you ask the shelf a question, the handful of note excerpts needed to answer it are sent to the same provider.</li>
  <li><strong>Drive.</strong> If you use Drive mode, notes are written to your Google Drive through Google's API.</li>
</ul>
<p>Nothing else is transmitted. This deployment has no analytics, no advertising, no trackers and no third-party scripts. The key backup in your Drive app data folder is encrypted on the server before it is written, is not visible in the Drive interface, cannot be read by other apps, and is deleted when you remove Shelf's access.</p>

<div class="card">
  <p><strong>What Shelf never does.</strong> It does not sell or share your data, does not run ads, does not read your other Drive files, does not keep a copy of your notes on the operator's servers, and does not use your notes to train anything.</p>
</div>

<h2><span class="n">04</span>Cookies</h2>
<p>One cookie, <code>shelf_session</code>, holds your signed-in state (and on a hosted deployment your pasted model key). It is encrypted, <code>HttpOnly</code>, <code>SameSite=Lax</code>, marked <code>Secure</code> over HTTPS, and expires after 30 days. Signing out deletes it. There are no advertising or analytics cookies.</p>

<h2><span class="n">05</span>Where data lives, and how to delete it</h2>
<ul>
  <li><strong>Local folder mode:</strong> the notes are files on your disk. Delete them like any other file.</li>
  <li><strong>Drive mode:</strong> the notes are files in your Drive. Delete the <code>BookShelf</code> folder, or remove individual notes.</li>
  <li><strong>Google access:</strong> revoke it any time at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a>. Shelf loses access immediately.</li>
  <li><strong>Session and key:</strong> sign out, or clear this site's cookies. On a self-hosted install you can also delete <code>.data/</code>.</li>
</ul>
<p>Notes you delete are gone from the folder or Drive; there is no hidden server-side copy to remove.</p>

<h2><span class="n">06</span>Security</h2>
<p>Sessions travel in an AES-GCM sealed cookie. On a hosted deployment the model key is sealed the same way and never stored on disk; on a self-hosted install the key file is written owner-only. All traffic should be served over HTTPS.</p>

<h2><span class="n">07</span>Children</h2>
<p>Shelf is a tool for adults and is not directed at children under 13. It does not knowingly collect data from them.</p>

<h2><span class="n">08</span>Changes</h2>
<p>If this policy changes, the date at the top changes with it, and the new version is published at this URL.</p>

<h2><span class="n">09</span>Contact</h2>
<p>Questions about this policy or your data: <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>`
  );
}

export function termsHTML() {
  return shell(
    "Terms",
    `<h1>The short, fair <em>version.</em></h1>
<p class="meta">Terms of service · ${UPDATED}</p>

<h2><span class="n">01</span>What Shelf is</h2>
<p>Shelf is a self-hostable bookmark notebook. It saves a link, asks a language model to write a Markdown note about it, and keeps the note in a folder you own — on your disk, or in your Google Drive.</p>

<h2><span class="n">02</span>Your account and your keys</h2>
<p>You sign in with your own Google account and, if you want model features, you supply your own API key from a provider you have an account with. Usage charges from that provider are yours. You are responsible for keeping your key secret and for what is done with your account.</p>

<h2><span class="n">03</span>Your content stays yours</h2>
<p>The links you save and the notes Shelf writes are yours. You give the operator of this instance only the permission needed to run the service: fetch the pages you save, call your model provider, and read and write the notes folder or Drive folder you chose. Nothing else.</p>

<h2><span class="n">04</span>Acceptable use</h2>
<ul>
  <li>Do not use Shelf to break the law, infringe someone's rights, or store material you have no right to store.</li>
  <li>Do not use it to attack, overload or probe systems you do not own — including the pages you ask it to fetch.</li>
  <li>Do not resell access to this instance as if it were your own service.</li>
</ul>

<h2><span class="n">05</span>Model output can be wrong</h2>
<p>Summaries, key points and answers are generated by a language model from the page text. They can be incomplete, out of date or simply mistaken. Treat them as a first draft, not as a source of truth, and check anything that matters against the original link.</p>

<h2><span class="n">06</span>Availability and changes</h2>
<p>This instance is offered as-is, with no uptime promise. Features, model providers and storage behaviour may change. Your notes are plain files, so you can always take them elsewhere.</p>

<h2><span class="n">07</span>No warranty, limited liability</h2>
<p>Shelf is provided without warranty of any kind, to the extent the law allows. The operator is not liable for lost notes, lost profits, provider charges or indirect damages arising from use of the app. Keep your own backups of anything you cannot lose — the files are Markdown, so a copy is cheap.</p>

<h2><span class="n">08</span>Ending it</h2>
<p>You can stop using Shelf at any time by revoking access at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a> and deleting the notes folder. These terms stop applying to you once you do.</p>

<h2><span class="n">09</span>Contact</h2>
<p><a href="mailto:${CONTACT}">${CONTACT}</a></p>`
  );
}
