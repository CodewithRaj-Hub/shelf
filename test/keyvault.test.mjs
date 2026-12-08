import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, randomBytes } from "node:crypto";
import { openProfile, openVault, sealVault } from "../server/keyvault.mjs";
import { sealingKey } from "../server/session.mjs";

const keys = { openai: "sk-test-0123456789", anthropic: "sk-ant-9876543210" };

test("a sealed vault opens to the same keys for the same owner", () => {
  const text = sealVault(keys, "raj@example.com");
  assert.deepEqual(openVault(text, "raj@example.com"), keys);
});

test("the seal is not the plaintext", () => {
  const text = sealVault(keys, "raj@example.com");
  assert.ok(!text.includes("sk-test"));
  assert.match(text, /^v1\./);
});

test("a vault copied to another account does not open", () => {
  const text = sealVault(keys, "raj@example.com");
  assert.equal(openVault(text, "someone@example.com"), null);
});

test("a tampered vault is rejected instead of returning half the keys", () => {
  const text = sealVault(keys, "raj@example.com");
  const parts = text.split(".");
  const body = Buffer.from(parts[3], "base64url");
  body[0] ^= 0x01;
  assert.equal(openVault([parts[0], parts[1], parts[2], body.toString("base64url")].join("."), "raj@example.com"), null);
  assert.equal(openVault(text.slice(0, text.length - 4), "raj@example.com"), null);
});

test("junk and empty input are treated as no backup", () => {
  assert.equal(openVault("", "raj@example.com"), null);
  assert.equal(openVault("{}", "raj@example.com"), null);
  assert.equal(openVault(null, "raj@example.com"), null);
});

test("non-string key values never reach the vault", () => {
  const text = sealVault({ openai: "  sk-ok-1234  ", anthropic: "", xai: 42, openrouter: null }, "raj@example.com");
  assert.deepEqual(openVault(text, "raj@example.com"), { openai: "sk-ok-1234" });
});

test("the same blob carries the reader's theme and model choice", () => {
  const text = sealVault(keys, "raj@example.com", {
    theme: "tide",
    provider: "openai",
    models: { openai: "gpt-4.1", bogus: 42 },
  });
  assert.deepEqual(openProfile(text, "raj@example.com"), {
    keys,
    preferences: { theme: "tide", provider: "openai", models: { openai: "gpt-4.1" } },
  });
});

// Backups written before preferences existed (v1) must still restore keys.
function sealLegacyVault(value, owner) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey("shelf-keyvault"), iv, {
    authTagLength: 16,
  });
  cipher.setAAD(Buffer.from(`shelf-keyvault:${owner}`));
  const body = Buffer.concat([
    cipher.update(JSON.stringify({ v: 1, keys: value, savedAt: 1 }), "utf8"),
    cipher.final(),
  ]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${body.toString("base64url")}`;
}

test("a pre-preferences (v1) backup still opens its keys", () => {
  const text = sealLegacyVault(keys, "raj@example.com");
  assert.deepEqual(openVault(text, "raj@example.com"), keys);
  assert.deepEqual(openProfile(text, "raj@example.com").preferences, {});
});
