import { existsSync, readFileSync } from "node:fs";

function loadEnv(file = ".env") {
  if (!existsSync(file)) return;
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const equals = line.indexOf("=");
    if (equals < 0) continue;
    const key = line.slice(0, equals).trim();
    let value = line.slice(equals + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

export const config = {
  port: Number.parseInt(process.env.PORT ?? "", 10) || 5180,
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    redirectUri: process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:5180/auth/google/callback",
  },
  openrouter: {
    key: process.env.OPENROUTER_API_KEY ?? "",
    base: process.env.OPENROUTER_BASE ?? "https://openrouter.ai/api/v1",
    model: process.env.OPENROUTER_MODEL ?? "",
  },
  // drive.appdata is the hidden per-app folder used to keep the encrypted key
  // backup; it is non-sensitive, so it adds a consent line but no Google review.
  scopes:
    "openid email profile https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata",
  driveScope: "https://www.googleapis.com/auth/drive.file",
};

export const googleConfigured = () =>
  Boolean(config.google.clientId && config.google.clientSecret);

export const openrouterConfigured = () => Boolean(config.openrouter.key);
