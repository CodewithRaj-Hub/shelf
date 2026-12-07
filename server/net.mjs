/**
 * Outbound HTTP for the whole server.
 *
 * Why this exists: on a managed corporate network the machine often cannot
 * resolve or reach public sites directly. Browsers follow a PAC file and go out
 * through a proxy; Node ignores that config, so every `fetch()` fails with
 * ENOTFOUND / timeout even though the browser is fine.
 *
 * `networkFetch` behaves like `fetch()` (status, ok, headers.get, text, json).
 * It reads the proxy from SHELF_PROXY / HTTPS_PROXY when set, otherwise from the
 * Windows proxy auto-config (PAC) file, and falls back to a direct request.
 */
import { execFileSync } from "node:child_process";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import tls from "node:tls";
import vm from "node:vm";

const PAC_TTL = 10 * 60 * 1000;
const PROXY_TIMEOUT = 20_000;
const MAX_BODY = 6_000_000;

let pacCache = { at: 0, url: "", text: "" };
let pacLoading = null;
let lastGoodProxy = "";

const splitProxy = (value) => {
  const match = /^\[?([^\]]+?)\]?:(\d+)$/.exec(String(value).trim());
  if (!match) return ["", 8080];
  return [match[1], Number(match[2])];
};

function envProxy() {
  const raw =
    process.env.SHELF_PROXY ||
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.ALL_PROXY ||
    process.env.all_proxy ||
    "";
  const trimmed = raw.trim().replace(/^[a-z]+:\/\//i, "").replace(/\/.*$/, "");
  if (!trimmed) return "";
  return /:\d+$/.test(trimmed) ? trimmed : `${trimmed}:8080`;
}

function localIpv4() {
  const addresses = Object.values(os.networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === "IPv4" && !entry.internal)
    .map((entry) => entry.address);
  return addresses.find((address) => address.startsWith("10.")) ?? addresses[0] ?? "127.0.0.1";
}

function windowsPacUrl() {
  if (process.platform !== "win32") return "";
  const key = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings";
  const read = (name) => {
    try {
      const output = execFileSync("reg", ["query", key, "/v", name], {
        encoding: "utf8",
        timeout: 4_000,
        windowsHide: true,
      });
      const match = new RegExp(`${name}\\s+REG_SZ\\s+(.+)`, "i").exec(output);
      return match ? match[1].trim() : "";
    } catch {
      return "";
    }
  };
  return read("AutoConfigURL") || (read("ProxyEnable") === "0x1" ? read("ProxyServer") : "");
}

function httpGetText(url, timeout = 6_000) {
  return new Promise((resolve) => {
    let request;
    try {
      request = http.get(url, { timeout }, (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          return resolve("");
        }
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
          if (body.length > 500_000) request.destroy();
        });
        response.on("end", () => resolve(body));
      });
    } catch {
      return resolve("");
    }
    request.on("timeout", () => request.destroy());
    request.on("error", () => resolve(""));
  });
}

async function loadPac() {
  if (envProxy()) return "";
  if (pacCache.text && Date.now() - pacCache.at < PAC_TTL) return pacCache.text;
  if (pacLoading) return pacLoading;
  pacLoading = (async () => {
    const source = windowsPacUrl();
    if (!source) return "";
    const url = /^[a-z]+:\/\//i.test(source) ? source : `http://${source}`;
    const text = await httpGetText(url);
    pacCache = { at: Date.now(), url, text };
    return text;
  })().finally(() => {
    pacLoading = null;
  });
  return pacLoading;
}

const ipToInt = (ip) => ip.split(".").reduce((total, part) => ((total << 8) + Number(part)) >>> 0, 0);

const pacHelpers = {
  myIpAddress: () => localIpv4(),
  isInNet: (host, pattern, mask) => {
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(String(host))) return false;
    const bits = ipToInt(mask);
    return (ipToInt(host) & bits) === (ipToInt(pattern) & bits);
  },
  dnsDomainIs: (host, domain) => String(host).toLowerCase().endsWith(String(domain).toLowerCase()),
  isPlainHostName: (host) => !String(host).includes("."),
  localHostOrDomainIs: (host, full) => host === full || String(full).startsWith(`${host}.`),
  dnsResolve: () => "",
  shExpMatch: (value, pattern) => {
    const source = String(pattern)
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*")
      .replace(/\?/g, ".");
    return new RegExp(`^${source}$`, "i").test(String(value));
  },
  alert: () => {},
};

function pacCandidates(pac, target) {
  const url = new URL(target);
  const found = [];
  const add = (value) => {
    for (const part of String(value ?? "").split(";")) {
      const match = /^\s*(PROXY|HTTPS)\s+([A-Za-z0-9.\-]+:\d+)\s*$/i.exec(part);
      if (match) found.push(match[2]);
    }
  };

  try {
    const sandbox = { ...pacHelpers };
    vm.createContext(sandbox);
    vm.runInContext(pac, sandbox, { timeout: 2_000, filename: "proxy.pac" });
    if (typeof sandbox.FindProxyForURL === "function") {
      add(
        vm.runInContext(
          `FindProxyForURL(${JSON.stringify(url.toString())}, ${JSON.stringify(url.hostname)})`,
          sandbox,
          { timeout: 2_000 }
        )
      );
    }
    add(sandbox.Pri_Proxy);
    add(sandbox.Sec_Proxy);
  } catch {
    /* the PAC may use helpers we cannot emulate: fall back to a static scan */
  }

  for (const match of pac.matchAll(/(?:PROXY|HTTPS)\s+([A-Za-z0-9.\-]+:\d+)/gi)) found.push(match[1]);
  return [...new Set(found.filter(Boolean))];
}

async function candidatesFor(target) {
  const override = envProxy();
  if (override) return [override];
  const pac = await loadPac();
  if (!pac) return [];
  const candidates = pacCandidates(pac, target);
  if (lastGoodProxy && candidates.includes(lastGoodProxy)) {
    return [lastGoodProxy, ...candidates.filter((entry) => entry !== lastGoodProxy)];
  }
  return candidates;
}

export async function isProxyActive() {
  if (envProxy()) return true;
  const pac = await loadPac();
  return Boolean(pac);
}

const networkError = (message, code, cause) =>
  Object.assign(new Error(message), { status: 502, code, cause: cause ?? { code } });

function openTunnel(proxy, url) {
  const [proxyHost, proxyPort] = splitProxy(proxy);
  const targetPort = Number(url.port || (url.protocol === "https:" ? 443 : 80));

  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: proxyHost, port: proxyPort });
    const fail = (error) => {
      socket.destroy();
      reject(error);
    };
    socket.setTimeout(PROXY_TIMEOUT, () =>
      fail(networkError(`The proxy ${proxy} did not answer.`, "ETIMEDOUT"))
    );
    socket.once("error", (error) => fail(networkError(`The proxy ${proxy} is unreachable.`, error.code, error)));
    socket.once("connect", () => {
      socket.setTimeout(0);
      let buffer = "";
      const onData = (chunk) => {
        buffer += chunk.toString("latin1");
        if (!buffer.includes("\r\n\r\n")) return;
        socket.removeListener("data", onData);
        const statusLine = buffer.slice(0, buffer.indexOf("\r\n"));
        const code = Number((/^HTTP\/1\.[01]\s+(\d{3})/.exec(statusLine) ?? [])[1] ?? 0);
        if (code !== 200) {
          const message =
            code === 407
              ? "The company proxy requires a sign-in for this site."
              : `The company proxy refused ${url.hostname} (${code || "no answer"}).`;
          return fail(networkError(message, code === 407 ? "EPROXYAUTH" : `EPROXY${code || 0}`));
        }
        if (url.protocol !== "https:") return resolve(socket);
        const secure = tls.connect({ socket, servername: url.hostname }, () => resolve(secure));
        secure.once("error", (error) => fail(networkError(`The TLS handshake with ${url.hostname} failed.`, error.code, error)));
      };
      socket.on("data", onData);
      socket.write(
        `CONNECT ${url.hostname}:${targetPort} HTTP/1.1\r\n` +
          `Host: ${url.hostname}:${targetPort}\r\n` +
          "Proxy-Connection: keep-alive\r\n\r\n",
        "latin1"
      );
    });
  });
}

class TunnelAgent extends https.Agent {
  constructor(socket) {
    super({ keepAlive: false });
    this.tunnelSocket = socket;
  }
  createConnection(_options, callback) {
    callback(null, this.tunnelSocket);
  }
}

const normalizeHeaders = (headers) => {
  const out = {};
  if (!headers) return out;
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined && value !== null) out[key] = String(value);
  }
  return out;
};

const serializeBody = (body) => {
  if (body === undefined || body === null) return null;
  if (typeof body === "string") return body;
  if (Buffer.isBuffer(body) || body instanceof Uint8Array) return Buffer.from(body);
  if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) return body.toString();
  return String(body);
};

function toResponse(status, rawHeaders, buffer) {
  const headers = new Map();
  for (let index = 0; index < rawHeaders.length; index += 2) {
    const key = rawHeaders[index].toLowerCase();
    const value = rawHeaders[index + 1];
    headers.set(key, headers.has(key) ? `${headers.get(key)}, ${value}` : value);
  }
  const text = buffer.toString("utf8");
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "",
    headers: {
      get: (name) => headers.get(String(name).toLowerCase()) ?? null,
      has: (name) => headers.has(String(name).toLowerCase()),
    },
    async text() {
      return text;
    },
    async json() {
      return JSON.parse(text);
    },
  };
}

function send(url, proxy, init, body) {
  return new Promise(async (resolve, reject) => {
    let socket;
    try {
      socket = await openTunnel(proxy, url);
    } catch (error) {
      return reject(error);
    }

    const isHttps = url.protocol === "https:";
    const headers = normalizeHeaders(init.headers);
    if (body !== null) headers["content-length"] = String(Buffer.byteLength(body));

    const request = https.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: Number(url.port || (isHttps ? 443 : 80)),
        path: `${url.pathname}${url.search}`,
        method: (init.method || "GET").toUpperCase(),
        headers,
        agent: new TunnelAgent(socket),
        timeout: PROXY_TIMEOUT,
      },
      (response) => {
        const chunks = [];
        let size = 0;
        response.on("data", (chunk) => {
          size += chunk.length;
          if (size > MAX_BODY) {
            response.destroy();
            return reject(networkError("That response is too large.", "ETOOLARGE"));
          }
          chunks.push(chunk);
        });
        response.on("end", () => resolve(toResponse(response.statusCode, response.rawHeaders, Buffer.concat(chunks))));
        response.on("error", (error) => reject(networkError("The response ended early.", error.code, error)));
      }
    );

    request.on("timeout", () => request.destroy(networkError("The request timed out.", "ETIMEDOUT")));
    request.on("error", (error) => {
      socket.destroy();
      reject(error.code ? error : networkError(error.message, error.code ?? "EREQUEST", error));
    });

    if (init.signal) {
      const abort = () => request.destroy(networkError("The request was aborted.", "ABORT_ERR"));
      if (init.signal.aborted) abort();
      else init.signal.addEventListener("abort", abort, { once: true });
    }

    if (body !== null) request.write(body);
    request.end();
  });
}

/** fetch() that goes through the company proxy when the machine needs one. */
export async function networkFetch(input, init = {}) {
  const url = new URL(String(input));
  const candidates = await candidatesFor(url.toString());

  if (!candidates.length) {
    try {
      return await fetch(url, init);
    } catch (error) {
      const code = error?.cause?.code ?? error?.code ?? "";
      throw networkError(
        `Could not reach ${url.hostname}${code ? ` (${code})` : ""}.`,
        code || "ENETWORK",
        error?.cause ?? error
      );
    }
  }

  const body = serializeBody(init.body);
  let firstError = null;
  for (const proxy of candidates.slice(0, 4)) {
    try {
      const response = await send(url, proxy, init, body);
      lastGoodProxy = proxy;
      return response;
    } catch (error) {
      if (error.code === "EPROXYAUTH") throw error;
      firstError = firstError ?? error;
    }
  }
  throw firstError ?? networkError(`Could not reach ${url.hostname}.`, "ENETWORK");
}

export async function proxyStatus() {
  const candidates = await candidatesFor("https://github.com/");
  return { enabled: candidates.length > 0, candidates };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("server/net.mjs")) {
  const status = await proxyStatus();
  console.log("proxy:", status.enabled ? status.candidates.join(", ") : "none (direct)");
  try {
    const response = await networkFetch("https://github.com/HKUDS/Game-Anything", {
      signal: AbortSignal.timeout(20_000),
      headers: { "user-agent": "Shelf/0.2 (+local bookmark shelf)" },
    });
    const html = await response.text();
    const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? "";
    console.log("github:", response.status, title.slice(0, 80));
  } catch (error) {
    console.log("github: FAILED", error.message, error.cause?.code ?? "");
    process.exitCode = 1;
  }
}
