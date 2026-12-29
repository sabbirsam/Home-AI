/** Made by tools/kit.mjs from Speakle. Change it there, not here. */

// app/core/connect.ts
import { spawn as spawn2 } from "node:child_process";
import { createHash as createHash2, randomUUID } from "node:crypto";
import fs from "node:fs";
import os2 from "node:os";
import path2 from "node:path";

// app/core/claude.ts
import { execFile, spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";

// app/core/describe.ts
var visible = (t) => t.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu, (c) => c === "\r" ? "" : `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}]`);

// app/core/claude.ts
function cleanEnv() {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDE|ELECTRON_|NODE_OPTIONS$|AWS_BEARER)/i.test(k)) delete env[k];
  return env;
}
function killTree(p) {
  if (!p?.pid || p.exitCode !== null) return;
  spawn(path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "taskkill.exe"), ["/pid", String(p.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
}
var texts = path.join(os.tmpdir(), "speakle-start");

// app/core/oauth.ts
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import http from "node:http";

// app/core/homeserver.ts
var PRIVATE = /^(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}$/;
var homeNumber = (host) => PRIVATE.test(host);
var KEEP = 5 * 6e4;

// app/core/port.ts
var REFUSED = /* @__PURE__ */ new Set([1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6e3, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);
async function listenHere(s) {
  for (; ; ) {
    await new Promise((ok, no) => {
      s.once("error", no);
      s.listen(0, "127.0.0.1", () => {
        s.off("error", no);
        ok();
      });
    });
    const { port } = s.address();
    if (!REFUSED.has(port)) return port;
    await new Promise((ok) => s.close(ok));
  }
}

// app/core/oauth.ts
var SignInAgain = class extends Error {
};
var HERE = /* @__PURE__ */ new Set(["localhost", "127.0.0.1", "[::1]"]);
var near = (u) => /^(localhost\.?$|.*\.localhost\.?$|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[)/i.test(u.hostname);
function webAddress(raw, from, home = false) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("The web address is not valid.");
  }
  if (u.protocol !== "https:" && !(u.protocol === "http:" && (HERE.has(u.hostname) || home && homeNumber(u.hostname)))) throw new Error("Only https addresses are allowed. http works only for this PC.");
  if (u.username || u.password) throw new Error("The web address must not contain a name or password.");
  if (from && near(u) && !near(from)) throw new Error("The server pointed to an address inside your own network, so I stopped.");
  u.hash = "";
  return u;
}
async function request(u, init, hops = 3) {
  const r = await fetch(u, { ...init, redirect: "manual" });
  if (r.status < 300 || r.status > 399) return r;
  void r.body?.cancel().catch(() => {
  });
  let to = null;
  try {
    to = new URL(r.headers.get("location") ?? "", u);
  } catch {
  }
  if (!to || to.origin !== u.origin) throw new Error("The server tried to send me to another address, so I stopped.");
  if (!hops || init.method === "POST" && r.status !== 307 && r.status !== 308) throw new Error("The server keeps sending me to another page. Check the address.");
  return request(to, init, hops - 1);
}
async function bodyText(r, max = 8e6) {
  const parts = [];
  let size = 0;
  if (r.body) for await (const p of r.body) {
    size += p.length;
    if (size > max) throw new Error("The answer of the server is too large.");
    parts.push(p);
  }
  return Buffer.concat(parts).toString("utf8");
}
var json = (t) => {
  try {
    const j = JSON.parse(t);
    return j && typeof j === "object" && !Array.isArray(j) ? j : null;
  } catch {
    return null;
  }
};
var text = (v) => typeof v === "string" ? v : "";
var list = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
var short = (t) => visible(t).replace(/\s+/g, " ").trim().slice(0, 200);
var plain = (v) => {
  const t = text(v);
  if (t && !/^[\x21-\x7e]{1,20000}$/.test(t)) throw new Error("The server sent a token I cannot use.");
  return t;
};
async function look(u, signal) {
  const r = await request(u, { headers: { accept: "application/json" }, signal });
  if (!r.ok) {
    void r.body?.cancel().catch(() => {
    });
    return null;
  }
  return json(await bodyText(r, 1e6));
}
var wellKnown = (at, name, suffix = true) => new URL(`/.well-known/${name}${suffix && at.pathname !== "/" ? at.pathname.replace(/\/$/, "") : ""}`, at.origin);
var param = (header2, name) => {
  const m = new RegExp(`(?:^|[\\s,])${name}\\s*=\\s*(?:"([^"]*)"|([^\\s,]+))`, "i").exec(header2);
  return m ? m[1] ?? m[2] : "";
};
var covers = (resource, url) => {
  const p = resource.pathname.replace(/\/$/, "");
  return resource.origin === url.origin && (url.pathname === p || url.pathname.startsWith(p + "/"));
};
async function discover(url, signal) {
  const first = await request(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, signal, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "home-ai", version: "1" } } }) });
  void first.body?.cancel().catch(() => {
  });
  const www = first.headers.get("www-authenticate") ?? "";
  const hint = param(www, "resource_metadata");
  let about = null;
  for (const u of hint ? [webAddress(hint, url)] : [wellKnown(url, "oauth-protected-resource"), wellKnown(url, "oauth-protected-resource", false)]) if (about = await look(u, signal)) break;
  let resource = url.href;
  let issuer = url.origin;
  if (about) {
    let r;
    try {
      r = new URL(text(about.resource));
    } catch {
      throw new Error("The sign-in information of this server is not complete.");
    }
    if (!covers(r, url)) throw new Error("The sign-in information belongs to a different server, so I stopped.");
    resource = text(about.resource);
    issuer = list(about.authorization_servers)[0] ?? "";
    if (!issuer) throw new Error("This server does not say where to sign in.");
  } else if (hint) throw new Error("The sign-in information of this server could not be read.");
  const at = webAddress(issuer, url);
  const places = [wellKnown(at, "oauth-authorization-server"), wellKnown(at, "openid-configuration")];
  if (at.pathname !== "/") places.push(new URL(at.pathname.replace(/\/$/, "") + "/.well-known/openid-configuration", at.origin));
  let meta = null;
  for (const u of places) if (meta = await look(u, signal)) break;
  if (!meta) throw new Error(about ? "The sign-in service of this server could not be read." : "This server does not offer a sign-in. It may want a key as a header instead.");
  const same = (x) => x.replace(/\/$/, "");
  if (same(text(meta.issuer)) !== same(issuer)) throw new Error("The sign-in service gave a different name than expected, so I stopped.");
  if (!list(meta.code_challenge_methods_supported).includes("S256")) throw new Error("The sign-in service does not support the safe way to sign in (PKCE), so I stopped.");
  const wanted = (param(www, "scope") || list(about?.scopes_supported).join(" ")).split(/\s+/).filter(Boolean);
  if (wanted.length && list(meta.scopes_supported).includes("offline_access") && !wanted.includes("offline_access")) wanted.push("offline_access");
  return { resource, scope: wanted.join(" "), issuer: text(meta.issuer), meta };
}
var page = (title2, line) => `<!doctype html><meta charset="utf-8"><title>${title2}</title><body style="font:18px 'Segoe UI',sans-serif;margin:18vh auto;max-width:26rem;padding:0 20px"><h1 style="font-weight:400">${title2}</h1><p>${line}</p>`;
async function callback(state, port = 0) {
  let good;
  const answer = new Promise((ok) => {
    good = ok;
  });
  const server = http.createServer((q, r) => {
    const u = new URL(q.url ?? "/", "http://127.0.0.1");
    const given = Buffer.from(u.searchParams.get("state") ?? "");
    const right = Buffer.from(state);
    const ok = q.method === "GET" && u.pathname === "/callback" && given.length === right.length && timingSafeEqual(given, right);
    r.writeHead(ok ? 200 : 400, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", connection: "close" });
    r.end(ok ? page(u.searchParams.has("code") ? "Thank you" : "Not signed in", "You can close this page and go back to the app.") : page("Not found", "This page is not part of a sign-in."), () => {
      if (ok) good(u.searchParams);
    });
  });
  if (port) await new Promise((ok, no) => {
    server.once("error", () => no(new Error(`Another program uses port ${port}, which this sign-in needs.`)));
    server.listen(port, "127.0.0.1", () => ok());
  });
  else await listenHere(server);
  return { answer, redirect: port ? `http://localhost:${port}/callback` : `http://127.0.0.1:${server.address().port}/callback`, close: () => {
    server.close();
    server.closeIdleConnections();
    setTimeout(() => server.closeAllConnections(), 500).unref();
  } };
}
async function form(to, from, fields, who, signal) {
  const headers = { "content-type": "application/x-www-form-urlencoded", accept: "application/json" };
  const body = new URLSearchParams(fields);
  const enc = (t) => new URLSearchParams([["", t]]).toString().slice(1);
  if (who.how === "client_secret_basic") headers.authorization = "Basic " + Buffer.from(`${enc(who.client)}:${enc(who.secret ?? "")}`).toString("base64");
  else {
    body.set("client_id", who.client);
    if (who.how === "client_secret_post") body.set("client_secret", who.secret ?? "");
  }
  const r = await request(webAddress(to, from), { method: "POST", headers, body: body.toString(), signal }, 0);
  const j = json(await bodyText(r, 1e6)) ?? {};
  if (r.ok && !j.error) return j;
  const code = text(j.error);
  if (code === "invalid_grant" || code === "invalid_client") throw new SignInAgain("The sign-in has ended. Sign in again.");
  throw new Error(`The sign-in service refused${code ? `: ${short(code)}` : ` (error ${r.status})`}.`);
}
function tokens(j) {
  const access = plain(j.access_token);
  if (!access || text(j.token_type).toLowerCase() !== "bearer") throw new Error("The sign-in service did not send a token I can use.");
  const s = Number(j.expires_in);
  return { access, refresh: plain(j.refresh_token) || void 0, until: s > 0 ? Date.now() + s * 1e3 : void 0 };
}
async function signIn(o) {
  const url = webAddress(o.url);
  const signal = AbortSignal.any([AbortSignal.timeout(o.limit ?? 5 * 6e4), ...o.signal ? [o.signal] : []]);
  let door;
  try {
    const { resource, scope: asked, issuer, meta } = await discover(url, signal), scope = o.own?.scope || asked;
    const authorize = webAddress(text(meta.authorization_endpoint), url);
    const token = webAddress(text(meta.token_endpoint), url).href;
    if (!o.own && !meta.registration_endpoint) throw new Error("This server does not let new apps register themselves. Make your own app on its website and give its client ID, or use a key as a header.");
    const state = randomBytes(32).toString("base64url");
    door = await callback(state, o.own?.port);
    const can = list(meta.token_endpoint_auth_methods_supported);
    const wish = !can.length || can.includes("none") ? "none" : can.includes("client_secret_basic") ? "client_secret_basic" : "client_secret_post";
    const { redirect } = door;
    const register = async () => {
      const reg = await request(webAddress(text(meta.registration_endpoint), url), { method: "POST", signal, headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ client_name: "Home AI", redirect_uris: [redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: wish, application_type: "native", ...scope ? { scope } : {} }) }, 0);
      const app = json(await bodyText(reg, 1e6)) ?? {};
      const client2 = text(app.client_id);
      if (!reg.ok || !client2) throw new Error(`The server did not accept this app${text(app.error) ? `: ${short(text(app.error_description) || app.error)}` : ` (error ${reg.status})`}.`);
      const secret2 = text(app.client_secret) || void 0;
      const how2 = !secret2 ? "none" : ["none", "client_secret_basic", "client_secret_post"].includes(app.token_endpoint_auth_method) ? app.token_endpoint_auth_method : wish === "none" ? "client_secret_basic" : wish;
      return { client: client2, secret: secret2, how: how2 };
    };
    const { client, secret, how } = o.own ? { client: o.own.id, secret: o.own.secret || void 0, how: !o.own.secret ? "none" : can.length && !can.includes("client_secret_post") && can.includes("client_secret_basic") ? "client_secret_basic" : "client_secret_post" } : await register();
    const verifier = randomBytes(48).toString("base64url");
    const ask = { response_type: "code", client_id: client, redirect_uri: door.redirect, state, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", resource, ...scope ? { scope } : {}, ...scope.split(" ").includes("offline_access") ? { prompt: "consent" } : {} };
    if (authorize.hostname === "accounts.google.com") Object.assign(ask, { access_type: "offline", prompt: "consent" });
    for (const [k, v] of Object.entries(ask)) authorize.searchParams.set(k, v);
    await o.openLink(authorize.href);
    const back = await Promise.race([door.answer, new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason), { once: true }))]);
    const iss = back.get("iss");
    if (iss ? iss !== issuer : meta.authorization_response_iss_parameter_supported === true) throw new Error("The answer came from a different sign-in service, so I stopped.");
    if (back.get("error")) throw new Error(back.get("error") === "access_denied" ? "The sign-in was refused in the browser." : `The sign-in did not work: ${short(back.get("error_description") || back.get("error"))}.`);
    const code = back.get("code");
    if (!code) throw new Error("The browser came back without an answer.");
    const got = tokens(await form(token, url, { grant_type: "authorization_code", code, redirect_uri: door.redirect, code_verifier: verifier, resource }, { client, secret, how }, signal));
    const revoke = text(meta.revocation_endpoint) || void 0;
    return JSON.stringify({ url: url.href, resource, issuer, token, revoke, client, secret, how, ...got });
  } catch (e) {
    if (o.signal?.aborted) throw new Error("The sign-in was stopped.");
    if (signal.aborted) throw new Error("The sign-in was not finished in time.");
    throw e;
  } finally {
    door?.close();
  }
}
var open = (saved) => {
  const s = json(saved);
  if (!s?.access || !s.url) throw new SignInAgain("Sign in again.");
  return s;
};
var bearer = (saved, url) => {
  const s = open(saved);
  return s.url === webAddress(url).href ? "Bearer " + s.access : "";
};
var isOld = (saved) => {
  const s = open(saved);
  return !!s.until && s.until < Date.now() + 12e4;
};
async function refresh(saved, signal = AbortSignal.timeout(2e4)) {
  const s = open(saved);
  if (!s.refresh) throw new SignInAgain("The sign-in has ended. Sign in again.");
  const got = tokens(await form(s.token, webAddress(s.url), { grant_type: "refresh_token", refresh_token: s.refresh, resource: s.resource }, s, signal));
  return JSON.stringify({ ...s, ...got, refresh: got.refresh ?? s.refresh });
}
async function signOut(saved, signal = AbortSignal.timeout(8e3)) {
  try {
    const s = open(saved);
    if (!s.revoke) return false;
    for (const [token, kind] of [[s.refresh, "refresh_token"], [s.access, "access_token"]]) if (token) await form(s.revoke, webAddress(s.url), { token, token_type_hint: kind }, s, signal);
    return true;
  } catch {
    return false;
  }
}

// app/core/connect.ts
var words = (s) => [...s.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
var VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
var LIMIT = 2e4;
var MAX = 8e6;
var isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var show = (v, max = 200) => {
  const t = visible(String(v ?? "")).trim();
  return t.length > max ? `${t.slice(0, max)}… (${t.length - max} more characters)` : t;
};
function safeId(name, taken = []) {
  const used = new Set([...taken].map((t) => t.toLowerCase()));
  let base = name.normalize("NFKD").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/[-_]{2,}/g, "-").replace(/^[-_]+|[-_]+$/g, "").slice(0, 40).replace(/[-_]+$/, "") || "connection";
  if (base.toLowerCase() === "desk") base = "desk-1";
  if (/^claude_ai_/i.test(base)) base = "own-" + base;
  let id = base;
  for (let n = 2; used.has(id.toLowerCase()); n++) id = `${base}-${n}`;
  return id;
}
function programOf(where) {
  if (where.includes("${")) throw new Error("The command must not contain ${…}. Write the value itself, or add a variable below.");
  if (/[\0\r\n]/.test(where)) throw new Error("The command must be one line.");
  const [command, ...args] = words(where);
  if (!command) throw new Error("No command is set.");
  if (process.platform !== "win32" || /\.exe$/i.test(command)) return { command, args };
  if ([command, ...args].some((a) => /[&|<>^%"]/.test(a))) throw new Error("The command contains one of & | < > ^ % and Windows could read it as a second command. Use the full path of an .exe, or leave the sign out.");
  return { command: "cmd", args: ["/c", command, ...args] };
}
var HEADER_TAKEN = /^(host|connection|content-(type|length)|transfer-encoding|accept|cookie2?|mcp-.*)$/i;
function badSecret(kind, name, value) {
  if (kind === "web") {
    if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,100}$/.test(name)) return "That is not a valid header name.";
    if (HEADER_TAKEN.test(name)) return "That header is set by the app itself.";
    if (!/^[\x20-\x7e]*$/.test(value)) return "The value of a header can only have plain letters, digits and signs.";
  } else if (!/^[A-Za-z_][A-Za-z0-9_.-]{0,99}$/.test(name)) return "That is not a valid variable name.";
  if (name === "__proto__") return "That name cannot be used.";
  if (/[\0\r\n]/.test(value)) return "The value must be one line.";
  return value.length > 2e4 ? "The value is too long." : "";
}
var NeedsSignIn = class extends Error {
};
var reply = (m) => ({ jsonrpc: "2.0", id: m.id, ...m.method === "ping" ? { result: {} } : { error: { code: -32601, message: "Not supported" } } });
var stopped = (signal) => new Promise((_, no) => {
  const go = () => no(signal.reason ?? new Error("Stopped."));
  if (signal.aborted) go();
  else signal.addEventListener("abort", go, { once: true });
});
function programWire(where, secrets, signal, cwd) {
  const { command, args } = programOf(where);
  const env = cleanEnv();
  for (const [k, v] of Object.entries(secrets)) {
    for (const old of Object.keys(env)) if (old.toLowerCase() === k.toLowerCase()) delete env[old];
    env[k] = v;
  }
  const p = spawn2(command === "cmd" ? path2.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "cmd.exe") : command, args, { cwd, env, windowsHide: true });
  const waiting = /* @__PURE__ */ new Map();
  let rest = "";
  let err = "";
  let n = 0;
  let fail;
  const broken = new Promise((_, no) => {
    fail = no;
  });
  broken.catch(() => {
  });
  const over = new Promise((ok) => {
    p.once("exit", () => ok());
    p.once("error", () => ok());
  });
  p.once("error", (e) => fail(new Error(e.code === "ENOENT" ? "The program was not found on this PC." : `The program could not start (${e.code ?? "unknown"}).`)));
  p.once("close", (code) => fail(new Error(`The program closed${code ? ` with error ${code}` : ""}.${err.trim() ? ` It said: ${show(err.trim().split(/\r?\n/).slice(-3).join(" "), 300)}` : ""}`)));
  p.stdin.on("error", () => {
  });
  p.stderr.setEncoding("utf8").on("data", (d) => {
    err = (err + d).slice(-2e3);
  });
  p.stdout.setEncoding("utf8").on("data", (d) => {
    const lines = (rest + d).split("\n");
    rest = lines.pop();
    if (rest.length > MAX) {
      fail(new Error("The answer of the program is too large."));
      rest = "";
      killTree(p);
      return;
    }
    for (const l of lines) {
      let m;
      try {
        m = JSON.parse(l);
      } catch {
        continue;
      }
      if (!isObj(m)) continue;
      if (typeof m.method === "string") {
        if (m.id !== void 0) write(reply(m));
      } else {
        waiting.get(m.id)?.(m);
        waiting.delete(m.id);
      }
    }
  });
  const write = (m) => {
    if (p.stdin.writable) p.stdin.write(JSON.stringify(m) + "\n");
  };
  return {
    version: "",
    ask(method, params) {
      const id = ++n;
      const answer = new Promise((ok) => waiting.set(id, ok));
      write({ jsonrpc: "2.0", id, method, params });
      return Promise.race([answer, broken, stopped(signal)]);
    },
    async tell(method) {
      write({ jsonrpc: "2.0", method });
    },
    async close() {
      killTree(p);
      await Promise.race([over, new Promise((ok) => setTimeout(ok, 3e3))]);
    }
  };
}
async function* events(r) {
  const text2 = new TextDecoder();
  let rest = "";
  let size = 0;
  for await (const part of r.body) {
    if ((size += part.length) > MAX) throw new Error("The answer of the server is too large.");
    rest = rest + text2.decode(part, { stream: true });
    const keep = rest.endsWith("\r") ? "\r" : "";
    const blocks = (keep ? rest.slice(0, -1) : rest).replace(/\r\n?/g, "\n").split("\n\n");
    rest = blocks.pop() + keep;
    for (const b of blocks) {
      const data = b.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
      let m;
      try {
        m = JSON.parse(data);
      } catch {
        continue;
      }
      for (const x of Array.isArray(m) ? m : [m]) if (isObj(x)) yield x;
    }
  }
}
function webWire(where, secrets, signal, home = false) {
  if (where.includes("${")) throw new Error("The address must not contain ${…}.");
  const url = webAddress(where, void 0, home);
  let session = "";
  let n = 0;
  const headers = () => {
    const h = new Headers(secrets);
    h.set("content-type", "application/json");
    h.set("accept", "application/json, text/event-stream");
    if (session) h.set("mcp-session-id", session);
    if (wire.version) h.set("mcp-protocol-version", wire.version);
    return h;
  };
  const post = (m) => request(url, { method: "POST", headers: headers(), body: JSON.stringify(m), signal });
  const drop = (r) => {
    void r.body?.cancel().catch(() => {
    });
  };
  const wire = {
    version: "",
    async ask(method, params) {
      const id = ++n;
      const r = await post({ jsonrpc: "2.0", id, method, params });
      if (r.status === 401 || r.status === 403 && /insufficient_scope/i.test(r.headers.get("www-authenticate") ?? "")) {
        drop(r);
        throw new NeedsSignIn();
      }
      const s = r.headers.get("mcp-session-id");
      if (s && /^[\x21-\x7e]{1,1000}$/.test(s)) session = s;
      if (r.ok && /^text\/event-stream/i.test(r.headers.get("content-type") ?? "")) {
        for await (const m2 of events(r)) {
          if (typeof m2.method === "string") {
            if (m2.id !== void 0) await post(reply(m2)).then(drop);
          } else if (m2.id === id) return m2;
        }
        throw new Error("The server ended without an answer.");
      }
      let m;
      try {
        m = JSON.parse(await bodyText(r));
      } catch (e) {
        if (e instanceof Error && /too large/.test(e.message)) throw e;
        if (signal.aborted) throw e;
      }
      if (isObj(m) && (isObj(m.result) || isObj(m.error)) && (r.ok || isObj(m.error))) return m;
      if (r.status === 403) throw new Error("The server refused. Check the headers or the sign-in.");
      throw new Error(r.status === 404 || r.status === 405 || r.ok ? "There is no MCP server at this address. Check the address; the older SSE kind is not supported." : `The server answered with error ${r.status}.`);
    },
    async tell(method) {
      drop(await post({ jsonrpc: "2.0", method }));
    },
    async close() {
      if (session) await request(url, { method: "DELETE", headers: headers(), signal: AbortSignal.timeout(2e3) }).then(drop, () => {
      });
    }
  };
  return wire;
}
var steady = (v) => Array.isArray(v) ? `[${v.map(steady).join(",")}]` : isObj(v) ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${steady(v[k])}`).join(",")}}` : JSON.stringify(v) ?? "null";
var sha = (t) => createHash2("sha256").update(t).digest("hex");
async function talk(w, each) {
  let hello = {};
  for (const v2 of VERSIONS) {
    hello = await w.ask("initialize", { protocolVersion: v2, capabilities: {}, clientInfo: { name: "home-ai", version: "1" } });
    if (hello.result) break;
  }
  if (!isObj(hello.result)) throw new Error(`The server refused to start: ${show(hello.error?.message) || "no reason given"}`);
  const v = hello.result.protocolVersion;
  if (!VERSIONS.includes(v)) throw new Error(`The server speaks a version I do not know (${show(v, 40)}).`);
  w.version = v;
  await w.tell("notifications/initialized");
  const found = /* @__PURE__ */ new Map();
  const seen = /* @__PURE__ */ new Set();
  let cursor;
  if (hello.result.capabilities?.tools) do {
    const a = await w.ask("tools/list", cursor === void 0 ? {} : { cursor });
    if (!isObj(a.result) || !Array.isArray(a.result.tools)) throw new Error(`The server did not list its tools: ${show(a.error?.message) || "no reason given"}`);
    for (const t of a.result.tools) {
      if (!isObj(t) || typeof t.name !== "string" || !t.name) continue;
      const name = t.name.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 128);
      if (name === "__proto__") continue;
      const description = typeof t.description === "string" ? t.description : "";
      const print = sha(JSON.stringify([t.name, description, steady(t.inputSchema ?? {})]));
      const twin = found.get(name);
      each?.(t, name);
      found.set(name, twin ? { name, description: `${twin.description}
${show(description, 1e3)}`, print: sha(twin.print + print) } : { name, description: show(description, 1e3), print });
    }
    if (found.size > 2e3) throw new Error("The server lists too many tools.");
    const next = a.result.nextCursor;
    cursor = typeof next === "string" && next && !seen.has(next) && seen.size < 100 ? next : void 0;
    if (cursor !== void 0) seen.add(cursor);
  } while (cursor !== void 0);
  return { server: show(hello.result.serverInfo?.title || hello.result.serverInfo?.name, 60), tools: [...found.values()] };
}
var NET = { ENOTFOUND: "That address does not exist, or this PC is offline.", ECONNREFUSED: "Nothing answers at this address.", ECONNRESET: "The server closed the line.", CERT_HAS_EXPIRED: "The certificate of the server has expired.", DEPTH_ZERO_SELF_SIGNED_CERT: "The certificate of the server cannot be trusted." };
function plainError(e) {
  const code = e?.cause?.code ?? e?.code;
  if (NET[code]) return NET[code];
  if (e instanceof TypeError && /fetch failed/.test(e.message)) return "The server could not be reached.";
  return e instanceof Error ? e.message : String(e);
}
function without(secrets) {
  const all = Object.values(secrets).flatMap((v) => [v, v.replace(/^(Bearer|Basic|Token) /i, "")]).filter((v) => v.length > 3).sort((a, b) => b.length - a.length);
  return (t) => all.reduce((x, v) => x.replaceAll(v, "[hidden]"), t);
}
async function probe(conn, secrets = {}, signal, o = {}) {
  const limit = o.limit ?? LIMIT;
  const both = AbortSignal.any([AbortSignal.timeout(limit), ...signal ? [signal] : []]);
  const hide = without(secrets);
  const no = (text2, needsSignIn = false) => ({ ok: false, text: hide(text2), tools: [], needsSignIn });
  let w;
  try {
    for (const [k, v] of Object.entries(secrets)) {
      const bad2 = badSecret(conn.kind, k, v);
      if (bad2) return no(`${k}: ${bad2}`);
    }
    if (conn.kind === "builtin") return no("This one is built in.");
    if (signal?.aborted) return no("The test was stopped.");
    w = conn.kind === "web" ? webWire(conn.where, secrets, both, !!conn.server) : programWire(conn.where, secrets, both, o.cwd && fs.existsSync(o.cwd) ? o.cwd : os2.homedir());
    const { server, tools } = await talk(w);
    const n = tools.length;
    return { ok: true, needsSignIn: false, text: hide(`${server ? server + " answered" : "It answered"}. ${n ? `${n} tool${n === 1 ? "" : "s"}.` : "It has no tools."}`), tools: tools.map((t) => ({ ...t, description: hide(t.description) })) };
  } catch (e) {
    if (e instanceof NeedsSignIn) return no("This server wants you to sign in.", true);
    if (signal?.aborted) return no("The test was stopped.");
    if (both.aborted) return no(`No answer in ${Math.round(limit / 1e3)} seconds.${conn.kind === "local" ? " If it was still being downloaded, try again." : ""}`);
    return no(plainError(e));
  } finally {
    await w?.close().catch(() => {
    });
  }
}
function news(old, found) {
  const had = (o, k) => !!o && Object.hasOwn(o, k);
  const now = new Set(found.map((t) => t.name));
  const fresh = found.filter((t) => !had(old.prints, t.name)).map((t) => t.name);
  const changed = found.filter((t) => had(old.prints, t.name) && old.prints[t.name] !== t.print).map((t) => t.name);
  const gone = Object.keys(old.tools).filter((t) => !now.has(t));
  const again = /* @__PURE__ */ new Set([...fresh, ...changed]);
  const tools = {};
  for (const t of found) {
    const was = had(old.tools, t.name) ? old.tools[t.name] : "ask";
    tools[t.name] = was === "off" ? "off" : again.has(t.name) ? "ask" : was;
  }
  for (const t of gone) if (old.tools[t] === "off") tools[t] = "off";
  return { fresh, changed, gone, tools, prints: Object.fromEntries(found.map((t) => [t.name, t.print])) };
}
function relaxed(t) {
  const clean3 = t.replace(/^\ufeff/, "");
  const noComments = clean3.replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) => m[0] === '"' ? m : " ");
  return noComments.replace(/"(?:[^"\\]|\\.)*"|,(?=\s*[}\]])/g, (m) => m[0] === '"' ? m : "");
}
function readConfig(text2, taken = []) {
  if (text2.length > 2e7) throw new Error("That file is too large.");
  let j;
  try {
    j = JSON.parse(text2.replace(/^\ufeff/, ""));
  } catch {
    try {
      j = JSON.parse(relaxed(text2));
    } catch {
      throw new Error("That is not a settings file I can read (JSON).");
    }
  }
  if (!isObj(j)) throw new Error("That is not a settings file I can read.");
  const groups = [j.mcpServers, j.servers, j.mcp?.servers, j.mcp?.mcpServers, ...isObj(j.projects) ? Object.values(j.projects).map((p) => isObj(p) ? p.mcpServers : null) : []].filter(isObj);
  if (!groups.length) throw new Error("There are no connections in it. I look for “mcpServers” or “servers”.");
  const items = [];
  const notes = [];
  const ids = new Set(taken);
  const twins = /* @__PURE__ */ new Set();
  for (const [raw, s] of groups.flatMap((g) => Object.entries(g))) {
    const name = show(raw, 60).replace(/\s+/g, " ") || "Connection";
    const skip = (why) => {
      notes.push(`${name} was left out: ${why}`);
    };
    if (!isObj(s)) {
      skip("it is not a connection.");
      continue;
    }
    const address2 = [s.url, s.serverUrl, s.httpUrl].find((x) => typeof x === "string");
    const web = !s.command && address2 !== void 0;
    let where;
    if (s.type === "sse") {
      skip("it uses the older SSE kind, which is not supported.");
      continue;
    }
    if (s.type !== void 0 && !["stdio", "http", "streamable-http", "streamableHttp"].includes(s.type)) {
      skip(`I do not know the kind “${show(s.type, 30)}”.`);
      continue;
    }
    if (web) {
      where = address2.trim();
      try {
        if (where.includes("${")) throw new Error("its address has a part that must be filled in.");
        where = webAddress(where).href;
      } catch (e) {
        skip(e.message);
        continue;
      }
      if (/[?&][^=&]*(key|token|secret|auth)[^=&]*=/i.test(where)) notes.push(`${name}: its address seems to contain a key. It will be visible.`);
    } else {
      const parts = [s.command, ...Array.isArray(s.args) ? s.args : []];
      if (typeof s.command !== "string" || !s.command.trim()) {
        skip("it has no command and no address.");
        continue;
      }
      if (s.args !== void 0 && !Array.isArray(s.args) || parts.some((p) => typeof p !== "string" && typeof p !== "number")) {
        skip("its command is not written in a way I know.");
        continue;
      }
      if (parts.some((p) => String(p).includes('"'))) {
        skip("its command has quotation marks inside, which I cannot keep exactly.");
        continue;
      }
      where = parts.map((p) => /^\S+$/.test(String(p)) ? String(p) : `"${p}"`).join(" ");
      try {
        programOf(where);
      } catch (e) {
        skip(e.message);
        continue;
      }
      if (/(key|token|secret|password)["\s=:]+\S{8,}/i.test(where)) notes.push(`${name}: its command seems to contain a key. It will be visible.`);
    }
    if (twins.has(`${name}
${where}`)) continue;
    twins.add(`${name}
${where}`);
    const names = [];
    const secrets = {};
    const given = web ? s.headers : s.env;
    if (given !== void 0 && !isObj(given)) notes.push(`${name}: its ${web ? "headers" : "variables"} could not be read.`);
    for (const [k, v] of Object.entries(isObj(given) ? given : {})) {
      const value = ["string", "number", "boolean"].includes(typeof v) ? String(v) : null;
      const bad2 = value === null ? "its value is not text." : badSecret(web ? "web" : "local", k, value);
      if (bad2) {
        notes.push(`${name}: ${show(k, 60)} was left out. ${bad2}`);
        continue;
      }
      names.push(k);
      if (value.includes("${")) notes.push(`${name}: fill in ${k} yourself. The file only has a placeholder.`);
      else secrets[k] = value;
    }
    const odd = Object.keys(s).filter((k) => !["type", "command", "args", "env", "url", "serverUrl", "httpUrl", "headers", "disabled", "enabled", "name", "description"].includes(k));
    if (odd.length) notes.push(`${name}: not used: ${show(odd.join(", "), 120)}.`);
    const id = safeId(raw, ids);
    ids.add(id);
    items.push({ conn: { id, name, kind: web ? "web" : "local", where, on: false, tools: {}, names }, secrets });
    if (items.length >= 100) {
      notes.push("Only the first 100 were read.");
      break;
    }
  }
  return { items, notes };
}
function findConfigs(home = os2.homedir(), roaming = process.env.APPDATA ?? path2.join(home, "AppData", "Roaming"), local = process.env.LOCALAPPDATA ?? path2.join(home, "AppData", "Local")) {
  return [
    ["Claude Desktop", path2.join(roaming, "Claude", "claude_desktop_config.json")],
    ["Claude Desktop (Store)", path2.join(local, "Packages", "Claude_pzs8sxrjxfjjc", "LocalCache", "Roaming", "Claude", "claude_desktop_config.json")],
    ["Claude Code", path2.join(home, ".claude.json")],
    ["VS Code", path2.join(roaming, "Code", "User", "mcp.json")],
    ["VS Code settings", path2.join(roaming, "Code", "User", "settings.json")],
    ["Cursor", path2.join(home, ".cursor", "mcp.json")],
    ["Windsurf", path2.join(home, ".codeium", "windsurf", "mcp_config.json")]
  ].filter(([, p]) => fs.existsSync(p)).map(([name, p]) => ({ name, path: p }));
}
var secretId = (id) => "conn:" + id;
var Connections = class {
  constructor(o) {
    this.o = o;
  }
  o;
  open = /* @__PURE__ */ new Set();
  // files the user may import: the usual places and the ones they picked
  read_ = null;
  busy = /* @__PURE__ */ new Map();
  renewing = /* @__PURE__ */ new Map();
  find(id) {
    const c = this.o.list().find((x) => x.id === id && x.kind !== "builtin" && !x.via);
    if (!c) throw new Error("That connection does not exist.");
    return c;
  }
  /** Reads the list again, because it may have changed while we waited. */
  change(id, fn) {
    const list2 = this.o.list();
    const c = list2.find((x) => x.id === id);
    if (c) {
      fn(c);
      this.o.save(list2);
    }
  }
  owner(c) {
    return c.kind === "web" ? webAddress(c.where, void 0, !!c.server).origin : "local";
  }
  /** Headers belong to one server. When the address moves to another one, they are not sent there. */
  box(c) {
    const owner = this.owner(c);
    try {
      const b = JSON.parse(this.o.vault.take(secretId(c.id)) ?? "");
      if (b.for === owner) return b;
    } catch {
    }
    return { for: owner, values: {} };
  }
  keep(id, b) {
    this.o.vault.put(secretId(id), JSON.stringify(b).replace(/[\s\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")));
  }
  values(c) {
    const b = this.box(c);
    if (c.app === "videoscrive") return { ...b.values, ELECTRON_RUN_AS_NODE: "1" };
    const token = c.kind === "web" && b.auth ? bearer(b.auth, c.where) : "";
    if (!token) return b.values;
    return { ...Object.fromEntries(Object.entries(b.values).filter(([k]) => k.toLowerCase() !== "authorization")), Authorization: token };
  }
  begin(key) {
    this.busy.get(key)?.abort();
    const a = new AbortController();
    this.busy.set(key, a);
    return a;
  }
  end(key, a) {
    if (this.busy.get(key) === a) this.busy.delete(key);
  }
  /** connProbe(id) -> { ok, text, ms, needsSignIn, fresh, changed, gone }. Saves the result, new tools and their fingerprints on the connection. */
  async probe(id) {
    const key = "probe:" + id;
    const a = this.begin(key);
    const t = Date.now();
    try {
      await this.renew(id);
      const c = this.find(id);
      const values = this.values(c);
      if (c.server) await this.o.prove?.(c).catch((e) => {
        throw new Error(e.message);
      });
      const r = await probe(c, values, a.signal, { cwd: this.o.cwd?.() });
      const ms = Date.now() - t;
      const empty = (c.names ?? []).filter((n) => !Object.keys(values).some((k) => k.toLowerCase() === n.toLowerCase()));
      const text2 = r.text + (empty.length ? ` No value is saved for ${empty.join(", ")}.` : "");
      const d = { fresh: [], changed: [], gone: [] };
      if (!a.signal.aborted) this.change(id, (now) => {
        if (now.where !== c.where || now.kind !== c.kind) return;
        now.tested = { at: Date.now(), ok: r.ok, text: text2, ms, needsSignIn: r.needsSignIn };
        if (!r.ok) return;
        const n = news(now, r.tools);
        Object.assign(d, { fresh: n.fresh, changed: n.changed, gone: n.gone });
        const about = new Map(r.tools.map((x) => [x.name, x.description]));
        const waiting = new Map((now.news ?? []).filter((x) => about.has(x.name)).map((x) => [x.name, x]));
        for (const name of n.fresh) waiting.set(name, { name, how: "new", description: about.get(name) });
        for (const name of n.changed) waiting.set(name, { name, how: waiting.get(name)?.how ?? "changed", description: about.get(name) });
        now.tools = n.tools;
        now.prints = n.prints;
        now.news = [...waiting.values()];
      });
      return { ok: r.ok, text: text2, ms, needsSignIn: r.needsSignIn, ...d };
    } finally {
      this.end(key, a);
    }
  }
  /** connSecret(id, name, value) -> { names }. value null removes it. The value never comes back. */
  secret(id, name, value) {
    const c = this.find(id);
    name = name.trim();
    const bad2 = badSecret(c.kind, name, value ?? "");
    if (bad2) throw new Error(bad2);
    if (value === "") throw new Error("The value is empty.");
    const b = this.box(c);
    const other = (x) => x.toLowerCase() !== name.toLowerCase();
    b.values = Object.fromEntries(Object.entries(b.values).filter(([k]) => other(k)));
    if (value !== null) b.values[name] = value;
    this.keep(id, b);
    const names = [...(c.names ?? []).filter(other), ...value === null ? [] : [name]];
    this.change(id, (x) => {
      x.names = names;
    });
    return { names };
  }
  /** connSignIn(id) -> { ok, text }. Opens the user's browser and waits. */
  async signIn(id) {
    const c = this.find(id);
    if (c.kind !== "web") throw new Error("Only web connections have a sign-in.");
    const key = "sign:" + id;
    const a = this.begin(key);
    try {
      const auth = await signIn({ url: c.where, own: this.box(c).own, openLink: (u) => this.o.openLink(u), signal: a.signal });
      if (a.signal.aborted || this.find(id).where !== c.where) return { ok: false, text: "The sign-in was stopped." };
      this.keep(id, { ...this.box(c), auth });
      this.change(id, (x) => {
        x.signedIn = true;
        if (x.tested) x.tested.needsSignIn = false;
      });
      return { ok: true, text: "Signed in." };
    } catch (e) {
      return { ok: false, text: show(plainError(e), 400) };
    } finally {
      this.end(key, a);
    }
  }
  /** The app he registered himself at Slack or Google. null takes it out. */
  ownApp(id, own) {
    const c = this.find(id);
    if (c.kind !== "web") throw new Error("Only web connections have a sign-in.");
    const { own: _, ...b } = this.box(c);
    this.keep(id, own ? { ...b, own } : b);
  }
  /** connSignOut(id) -> { ok, text }. Also stops a sign-in that is still open. */
  async signOut(id) {
    this.busy.get("sign:" + id)?.abort();
    const c = this.find(id);
    const { auth, ...rest } = this.box(c);
    this.keep(id, rest);
    this.change(id, (x) => {
      x.signedIn = false;
    });
    if (!auth) return { ok: true, text: "Not signed in." };
    return { ok: true, text: await signOut(auth) ? "Signed out." : "Signed out on this PC. You can also remove the app on the website of the server." };
  }
  /** connConfigs() -> [{ name, path }]. Looks only whether the files exist. */
  configs() {
    const all = (this.o.places ?? findConfigs)();
    all.forEach((x) => this.open.add(x.path));
    return all;
  }
  /** For connPick: the path chosen in the file window of Windows. Returns it, and lets read() open it. */
  allow(file) {
    this.open.add(file);
    return file;
  }
  /** connRead(textOrPath) -> { id, items: [{ name, kind, where, names }], notes }. Values stay here. */
  read(textOrPath) {
    let text2 = textOrPath;
    if (this.open.has(textOrPath)) {
      try {
        if (fs.statSync(textOrPath).size > 2e7) throw new Error("large");
        text2 = fs.readFileSync(textOrPath, "utf8");
      } catch {
        throw new Error("That file could not be read.");
      }
    }
    const { items, notes } = readConfig(text2);
    this.read_ = { id: randomUUID(), items };
    return { id: this.read_.id, notes, items: items.map(({ conn: { name, kind, where, names } }) => ({ name, kind, where: visible(where), names })) };
  }
  /** connAdd(id, [positions]) -> { added: [ids] }. Adds the chosen ones of the last read, switched off. */
  add(id, picks) {
    const r = this.read_;
    if (!r || r.id !== id) throw new Error("Read the file again.");
    const chosen = r.items.filter((_, i) => picks.includes(i));
    const list2 = this.o.list();
    const added = [];
    for (const { conn, secrets } of chosen) {
      const c = { ...conn, id: safeId(conn.id, list2.map((x) => x.id)), on: false };
      this.keep(c.id, { for: this.owner(c), values: secrets });
      list2.push(c);
      added.push(c.id);
    }
    this.read_ = null;
    if (added.length) this.o.save(list2);
    return { added };
  }
  /** What Claude Code is given. Values go through its environment as ${NAME}, so they are never in its arguments. Null when it cannot be used. */
  forClaude(c) {
    if (c.via) return /^claude_ai_/.test(c.id) && c.where.startsWith("https://") ? { entry: { type: "claude.ai", url: c.where }, env: {} } : null;
    try {
      const env = {};
      const put = Object.fromEntries(Object.entries(this.values(c)).map(([k, v]) => {
        const n = "SPEAKLE_C" + sha(`${c.id}
${k}`).slice(0, 20).toUpperCase();
        env[n] = v;
        return [k, `\${${n}}`];
      }));
      if (c.kind === "web") {
        if (c.where.includes("${") || c.server && this.o.proved?.(c) === false) return null;
        return { entry: { type: "http", url: webAddress(c.where, void 0, !!c.server).href, headers: put }, env };
      }
      return c.kind === "local" ? { entry: { ...programOf(c.where), env: put }, env } : null;
    } catch {
      return null;
    }
  }
  /** An open line to one connection, for an AI that has no MCP client of its own. The caller asks the gate before each call. */
  async line(id, signal) {
    await this.renew(id);
    const c = this.find(id), values = this.values(c), hide = without(values);
    if (c.server) await this.o.prove?.(c);
    for (const [k, v] of Object.entries(values)) {
      const bad2 = badSecret(c.kind, k, v);
      if (bad2) throw new Error(`${k}: ${bad2}`);
    }
    const cwd = this.o.cwd?.(), w = c.kind === "web" ? webWire(c.where, values, signal, !!c.server) : programWire(c.where, values, signal, cwd && fs.existsSync(cwd) ? cwd : os2.homedir());
    try {
      const raws = [];
      const { tools } = await talk(w, (raw, name) => raws.push({ raw, name }));
      return { ask: (m, p) => w.ask(m, p), close: () => w.close(), hide, tools: raws.map(({ raw, name }) => ({ name, raw: String(raw.name), reads: raw.annotations?.readOnlyHint === true, schema: isObj(raw.inputSchema) ? raw.inputSchema : {}, description: hide(show(raw.description, 1e3)), print: tools.find((t) => t.name === name).print })) };
    } catch (e) {
      await w.close().catch(() => {
      });
      throw new Error(e instanceof NeedsSignIn ? "it wants you to sign in again." : hide(plainError(e)));
    }
  }
  /** Gets fresh tokens for the web connections that are on. Never opens a browser. */
  async refresh() {
    await Promise.all(this.o.list().filter((c) => c.on && c.kind === "web" && c.signedIn).map((c) => this.renew(c.id)));
  }
  /** One at a time per connection, because a refresh token often works only once. */
  renew(id) {
    const going = this.renewing.get(id);
    if (going) return going;
    const job = (async () => {
      const c = this.find(id);
      if (c.kind !== "web") return;
      let auth;
      try {
        auth = this.box(c).auth;
        if (!auth || !bearer(auth, c.where) || !isOld(auth)) return;
        const fresh = await refresh(auth);
        const b = this.box(this.find(id));
        if (b.auth === auth) this.keep(id, { ...b, auth: fresh });
      } catch (e) {
        if (e instanceof SignInAgain && this.box(c).auth === auth) this.change(id, (x) => {
          x.signedIn = false;
        });
      }
    })().finally(() => this.renewing.delete(id));
    this.renewing.set(id, job);
    return job;
  }
  /** For the one Stop: ends tests and sign-ins that are running. */
  stop() {
    for (const a of this.busy.values()) a.abort();
  }
};

// app/core/mcpadd.ts
var URLS = /https?:\/\/[^\s"'`<>()[\]{}|\\]+/gi;
var AUTH = /\bAuthorization\b["'`*]*\s*[:=]\s*["'`]*\s*((?:Basic|Bearer|Token)\s+[A-Za-z0-9._~+/=-]{6,})/i;
var HEAD = /(?:--header|-H)\s+(["'])([A-Za-z][\w-]{1,60})\s*:\s*([^"'\r\n]{1,8000})\1/g;
var XHEAD = /(?:^|[\s"'`*-])((?:X-[\w-]{2,50}|api-key))["'`*]*\s*[:=]\s*["'`]*([^\s"'`,<>]{6,})/gim;
var FAKE = /your[_ -]|<[^>]*>|\.\.\.|…|\bxxx|example|placeholder|\$\{/i;
var clean = (u) => u.replace(/[.,;:!?*]+$/, "");
function address(text2) {
  const all = [...new Set([...text2.matchAll(URLS)].map((m) => clean(m[0])))], ends = all.filter((u) => /\/(?:mcp|sse|rpc)\/?(?:\?|$)/i.test(u)), named = /\b(?:url|endpoint|address|connector|server)\b["'`* ]*[:=]\s*["'`]*(https?:\/\/[^\s"'`<>]+)/i.exec(text2)?.[1];
  return ends[0] ?? (named ? clean(named) : "") ?? "" ? ends[0] ?? clean(named) : all.filter((u) => /mcp/i.test(u))[0] ?? (all.length === 1 ? all[0] : "");
}
var title = (raw) => visible(raw).replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40).replace(new RegExp("^\\p{Ll}", "u"), (c) => c.toUpperCase());
function nameOf(url) {
  try {
    const u = new URL(url), p = u.pathname.split("/").filter((x) => x && !/^(?:wp-json|api|mcp|sse|rpc|v\d+|server|index\.php)$/i.test(x)).at(-1)?.replace(/[-_]?mcp$/i, "");
    return title(p || u.hostname.replace(/^(?:www|mcp|api)\./, "").split(".")[0]);
  } catch {
    return "";
  }
}
function readSetup(raw) {
  const text2 = raw.replace(/\r\n?/g, "\n").slice(0, 6e4), out = { url: "", name: "", headers: {}, notes: [] };
  for (const m of [text2, ...[...text2.matchAll(/```[a-z]*\n([\s\S]*?)```/gi)].map((x) => x[1]), text2.slice(text2.indexOf("{"), text2.lastIndexOf("}") + 1)]) {
    if (!/"(?:mcpServers|servers)"/.test(m)) continue;
    try {
      const x = readConfig(m).items.find((y) => y.conn.kind === "web");
      if (x) {
        out.url = x.conn.where;
        out.name = title(x.conn.name);
        out.headers = Object.fromEntries(Object.entries(x.secrets).filter(([, v]) => !FAKE.test(v)));
        break;
      }
    } catch {
    }
  }
  out.url ||= address(text2);
  const line = /\bmcp\s+add\s+([^\n]+(?:\\\n[^\n]+)*)/i.exec(text2)?.[1].split(/\s+/).filter((w, i, l) => w && w !== "\\" && !w.startsWith("-") && !/^(?:--transport|-t|--scope|-s|--header|-H)$/.test(l[i - 1] ?? "")).find((w) => /^["']?[\w.-]{2,40}["']?$/.test(w));
  out.name ||= title((/^[\s*-]*(?:\*\*)?(?:server )?name(?:\*\*)?\s*[:=]\s*[`"'*]*([\w][\w .-]{1,39})/im.exec(text2)?.[1] ?? line ?? "").replace(/["']/g, "")) || nameOf(out.url);
  const put = (k, v) => {
    const n = v.trim();
    if (FAKE.test(n) || Object.keys(out.headers).some((h) => h.toLowerCase() === k.toLowerCase())) return;
    out.headers[k] = n;
  };
  for (const m of text2.matchAll(HEAD)) if (!/^(?:content-type|accept)$/i.test(m[2])) put(m[2], m[3]);
  const auth = AUTH.exec(text2);
  if (auth) put("Authorization", auth[1].replace(/\s+/, " "));
  for (const m of text2.matchAll(XHEAD)) put(m[1], m[2]);
  if (!Object.keys(out.headers).some((k) => k.toLowerCase() === "authorization")) {
    const only = /^\s*((?:Basic|Bearer)\s+[A-Za-z0-9._~+/=-]{6,})\s*$/im.exec(text2)?.[1], user = /\buser(?:name)?\b["'`* ]*[:=]\s*["'`]*([^\s"'`]+)/i.exec(text2)?.[1], pass = /\b(?:application |app )?password\b["'`* ]*[:=]\s*["'`]*((?:[A-Za-z0-9]{4} ){5}[A-Za-z0-9]{4}|[^\s"'`]{8,})/i.exec(text2)?.[1], token = /\b(?:access |api )?(?:token|key)\b["'`* ]*[:=]\s*["'`]*([A-Za-z0-9._~+/=-]{16,})/i.exec(text2)?.[1];
    if (only) put("Authorization", only.trim().replace(/\s+/, " "));
    else if (user && pass && !FAKE.test(user) && !FAKE.test(pass)) put("Authorization", "Basic " + Buffer.from(`${user}:${pass}`).toString("base64"));
    else if (token) put("Authorization", `Bearer ${token}`);
  }
  if (/\bsse\b/i.test(text2) && /\/sse\/?$/i.test(out.url)) out.notes.push("This address looks like the older SSE kind, which is not supported. Ask for the “Streamable HTTP” address.");
  return out;
}

// app/brains/lines.ts
var START = 2e4;
var OLD = 10 * 6e4;
var IDLE = 5 * 6e4;
var keyOf = (c) => JSON.stringify([c.kind, c.where, c.names]);
var reachable = (c) => c.on && c.kind !== "builtin" && !c.via;
var Lines = class {
  constructor(d) {
    this.d = d;
  }
  d;
  kept = /* @__PURE__ */ new Map();
  idle;
  drop(id) {
    const k = this.kept.get(id);
    if (!k) return;
    this.kept.delete(id);
    k.end.abort(new Error("It was stopped."));
    void k.ready.then((o) => o.close(), () => {
    }).catch(() => {
    });
  }
  /** Opens what is missing. It does not wait for it. */
  start() {
    clearTimeout(this.idle);
    const want = this.d.list().filter(reachable);
    for (const [id, k] of this.kept) {
      const c = want.find((x) => x.id === id);
      if (!c || keyOf(c) !== k.key || k.why || k.web && Date.now() - k.at > OLD) this.drop(id);
    }
    for (const c of want) {
      if (this.kept.has(c.id)) continue;
      const end = new AbortController(), k = { key: keyOf(c), at: Date.now(), web: c.kind === "web", end, ready: null };
      const late = setTimeout(() => end.abort(new Error("It did not answer in time.")), START);
      k.ready = this.d.open(c.id, end.signal).then((o) => {
        k.open = o;
        this.d.found(o.tools.map((t) => `mcp__${c.id}__${t.name}`));
        return o;
      });
      k.ready.catch((e) => {
        k.why = e instanceof Error ? e.message : String(e);
      }).finally(() => clearTimeout(late));
      this.kept.set(c.id, k);
    }
  }
  /** Waits until all are open or have failed, but not longer than this. */
  async wait(ms) {
    let t;
    await Promise.race([Promise.allSettled([...this.kept.values()].map((k) => k.ready)), new Promise((ok) => {
      t = setTimeout(ok, ms);
    })]);
    clearTimeout(t);
  }
  /** What can be used now. A tool that is off, or that is no longer the one he decided about, is left out. */
  tools() {
    return this.d.list().filter(reachable).flatMap((conn) => {
      const all = this.kept.get(conn.id)?.open?.tools ?? [];
      return all.filter((t) => all.filter((x) => x.name === t.name).length === 1 && conn.tools[t.name] !== "off" && !(conn.prints && Object.hasOwn(conn.prints, t.name) && conn.prints[t.name] !== t.print)).map((tool) => ({ conn, tool }));
    });
  }
  /** What he should know about those that are not there. */
  missing() {
    return this.d.list().filter(reachable).flatMap((c) => {
      const k = this.kept.get(c.id);
      return k?.open ? [] : [`${c.name}: ${k?.why ?? "still starting"}`];
    });
  }
  async call(id, raw, input, signal, ms = 5 * 6e4) {
    const k = this.kept.get(id);
    if (!k?.open) throw new Error("That connection is not open.");
    const o = k.open;
    const both = AbortSignal.any([signal, AbortSignal.timeout(ms)]);
    let stop;
    const over = new Promise((_, no) => {
      stop = () => no(new Error(signal.aborted ? "It was stopped." : "It took too long."));
      both.addEventListener("abort", stop, { once: true });
    });
    try {
      const a = await Promise.race([o.ask("tools/call", { name: raw, arguments: input }), over]);
      if (a.error) return { text: o.hide(String(a.error.message ?? "It failed.")), bad: true };
      const r = a.result ?? {}, list2 = Array.isArray(r.content) ? r.content : [];
      const text2 = list2.map((c) => c.type === "text" ? String(c.text ?? "") : c.type === "resource" ? String(c.resource?.text ?? c.resource?.uri ?? "") : c.type === "resource_link" ? String(c.uri ?? "") : "").filter(Boolean).join("\n") || (r.structuredContent ? JSON.stringify(r.structuredContent) : "");
      const p = list2.find((c) => c.type === "image" && typeof c.data === "string" && /^image\/(png|jpeg|webp|gif)$/.test(c.mimeType) && c.data.length < 6e6);
      return { text: o.hide(text2), bad: r.isError === true, ...p ? { pic: { data: p.data, mime: p.mimeType } } : {} };
    } catch (e) {
      this.drop(id);
      throw e;
    } finally {
      both.removeEventListener("abort", stop);
    }
  }
  /** After a turn: they stay open for a while, because the next request often needs them again. */
  rest() {
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.stop(), IDLE);
    this.idle.unref();
  }
  /** Ends the programs and all that they do. */
  stop() {
    clearTimeout(this.idle);
    for (const id of [...this.kept.keys()]) this.drop(id);
  }
};

// app/core/office.ts
import fs2 from "node:fs";
import { inflateRawSync } from "node:zlib";
var MOST = 40 * 1024 * 1024;
var TEXT = 3e6;
function unzipped(b, want) {
  const out = /* @__PURE__ */ new Map();
  let end = -1, room = MOST;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65600); i--) if (b.readUInt32LE(i) === 101010256) {
    end = i;
    break;
  }
  if (end < 0) return out;
  for (let n = b.readUInt16LE(end + 10), at = b.readUInt32LE(end + 16); n > 0 && at + 46 <= b.length && b.readUInt32LE(at) === 33639248; n--) {
    const how = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), len = b.readUInt16LE(at + 28), name = b.toString("utf8", at + 46, at + 46 + len), from = b.readUInt32LE(at + 42);
    at += 46 + len + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
    if (!want.test(name) || room <= 0 || from + 30 > b.length) continue;
    const start = from + 30 + b.readUInt16LE(from + 26) + b.readUInt16LE(from + 28), raw = b.subarray(start, start + size);
    const t = how === 0 ? raw : how === 8 ? inflateRawSync(raw, { maxOutputLength: room }) : null;
    if (t) {
      room -= t.length;
      out.set(name, t.toString("utf8"));
    }
  }
  return out;
}
var plain2 = (x) => x.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([0-9a-f]+);/gi, (_m, h, n) => {
  const c = parseInt(n, h ? 16 : 10);
  return c > 0 && c < 1114112 ? String.fromCodePoint(c) : "";
}).replace(/&amp;/g, "&");
var nr = (n) => Number(/(\d+)\.xml$/.exec(n)?.[1] ?? 0);
function officeText(file) {
  try {
    if (fs2.statSync(file).size > 100 * 1024 * 1024) return "";
    const b = fs2.readFileSync(file);
    let t = "";
    if (/\.docx$/i.test(file)) t = [...unzipped(b, /^word\/document\.xml$/).values()].map((x) => plain2(x.replace(/<w:tab\b[^>]*>/g, "	").replace(/<w:br\b[^>]*>|<\/w:p>/g, "\n"))).join("\n");
    else if (/\.pptx$/i.test(file)) t = [...unzipped(b, /^ppt\/slides\/slide\d+\.xml$/)].sort((x, y) => nr(x[0]) - nr(y[0])).map(([n, x]) => `Slide ${nr(n)}
${plain2(x.replace(/<\/a:p>/g, "\n"))}`).join("\n");
    else {
      const all = unzipped(b, /^xl\/(?:sharedStrings|worksheets\/sheet\d+)\.xml$/), words2 = [...(all.get("xl/sharedStrings.xml") ?? "").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => plain2(m[1]));
      t = [...all].filter(([n]) => n.includes("sheets/")).sort((x, y) => nr(x[0]) - nr(y[0])).map(([n, x]) => `Sheet ${nr(n)}
` + [...x.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((r) => [...r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
        const v = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? "")?.[1];
        return /\bt="s"/.test(c[1]) ? words2[Number(v)] ?? "" : plain2(v ?? c[2] ?? "");
      }).join("	")).join("\n")).join("\n\n");
    }
    return t.replace(/\n{3,}/g, "\n\n").trim().slice(0, TEXT);
  } catch {
    return "";
  }
}

// app/learn/pdf.ts
import zlib from "node:zlib";
var Ref = class {
  constructor(n) {
    this.n = n;
  }
  n;
};
var Name = class {
  constructor(v) {
    this.v = v;
  }
  v;
};
var Op = class {
  constructor(v) {
    this.v = v;
  }
  v;
};
var SPACE = /[\0\t\n\f\r ]/;
var END = /[\0\t\n\f\r ()<>[\]{}/%]/;
var Reader = class {
  constructor(s, i = 0) {
    this.s = s;
    this.i = i;
  }
  s;
  i;
  skip() {
    for (; ; ) {
      while (this.i < this.s.length && SPACE.test(this.s[this.i])) this.i++;
      if (this.s[this.i] !== "%") return;
      while (this.i < this.s.length && !/[\r\n]/.test(this.s[this.i])) this.i++;
    }
  }
  next(refs = true, deep = 0) {
    this.skip();
    const s = this.s, c = s[this.i];
    if (c === void 0) return void 0;
    if (deep > 60) throw new Error("too deep");
    if (c === "/") {
      const a2 = ++this.i;
      while (this.i < s.length && !END.test(s[this.i])) this.i++;
      return new Name(s.slice(a2, this.i).replace(/#([\da-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
    }
    if (c === "(") return this.text();
    if (c === "<" && s[this.i + 1] === "<") {
      this.i += 2;
      const d = /* @__PURE__ */ new Map();
      for (; ; ) {
        this.skip();
        if (this.i >= s.length) return d;
        if (s.startsWith(">>", this.i)) {
          this.i += 2;
          return d;
        }
        const k = this.next(refs, deep + 1);
        if (!(k instanceof Name)) {
          if (k === void 0) return d;
          continue;
        }
        d.set(k.v, this.next(refs, deep + 1));
      }
    }
    if (c === "<") {
      const e = s.indexOf(">", this.i);
      const h = s.slice(this.i + 1, e < 0 ? s.length : e).replace(/[^\da-f]/gi, "");
      this.i = e < 0 ? s.length : e + 1;
      return Buffer.from(h.length % 2 ? h + "0" : h, "hex").toString("latin1");
    }
    if (c === "[") {
      this.i++;
      const l = [];
      for (; ; ) {
        this.skip();
        if (this.i >= s.length) return l;
        if (s[this.i] === "]") {
          this.i++;
          return l;
        }
        l.push(this.next(refs, deep + 1));
      }
    }
    if (/[\])>{}]/.test(c)) {
      this.i++;
      return new Op(c);
    }
    const a = this.i;
    while (this.i < s.length && !END.test(s[this.i])) this.i++;
    const w = s.slice(a, this.i);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      if (refs && /^\d+$/.test(w)) {
        const m = /^[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R(?![\w])/.exec(s.slice(this.i, this.i + 24));
        if (m) {
          this.i += m[0].length;
          return new Ref(+w);
        }
      }
      return +w;
    }
    return w === "true" ? true : w === "false" ? false : w === "null" ? null : new Op(w);
  }
  text() {
    const s = this.s, out = [];
    let depth = 1;
    for (this.i++; this.i < s.length; this.i++) {
      const c = s[this.i];
      if (c === "\\") {
        const n = s[++this.i], o = /^[0-7]{1,3}/.exec(s.slice(this.i, this.i + 3));
        if (o) {
          out.push(String.fromCharCode(parseInt(o[0], 8) & 255));
          this.i += o[0].length - 1;
        } else if (n === "\r") {
          if (s[this.i + 1] === "\n") this.i++;
        } else if (n !== "\n") out.push({ n: "\n", r: "\r", t: "	", b: "\b", f: "\f" }[n] ?? n ?? "");
      } else if (c === "(") {
        depth++;
        out.push(c);
      } else if (c === ")") {
        if (!--depth) {
          this.i++;
          break;
        }
        out.push(c);
      } else out.push(c);
    }
    return out.join("");
  }
};
var GLYPH = { space: " ", ff: "ff", fi: "fi", fl: "fl", ffi: "ffi", ffl: "ffl", dotlessi: "ı", exclam: "!", quotedbl: '"', numbersign: "#", dollar: "$", percent: "%", ampersand: "&", quotesingle: "'", quoteright: "’", quoteleft: "‘", quotedblleft: "“", quotedblright: "”", parenleft: "(", parenright: ")", asterisk: "*", plus: "+", comma: ",", hyphen: "-", period: ".", slash: "/", colon: ":", semicolon: ";", less: "<", equal: "=", greater: ">", question: "?", at: "@", bracketleft: "[", backslash: "\\", bracketright: "]", underscore: "_", braceleft: "{", bar: "|", braceright: "}", asciitilde: "~", endash: "–", emdash: "—", bullet: "•", minus: "−", multiply: "×", degree: "°", copyright: "©", registered: "®", section: "§", dagger: "†", daggerdbl: "‡", ellipsis: "…", periodcentered: "·", germandbls: "ß", ae: "æ", oe: "œ", oslash: "ø", zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", lambda: "λ", mu: "μ", pi: "π", sigma: "σ", theta: "θ", Delta: "Δ", Sigma: "Σ", Omega: "Ω", infinity: "∞", lessequal: "≤", greaterequal: "≥", arrowright: "→" };
var ACCENT = { grave: "̀", acute: "́", circumflex: "̂", tilde: "̃", dieresis: "̈", ring: "̊", cedilla: "̧", caron: "̌" };
function glyph(n) {
  if (n in GLYPH) return GLYPH[n];
  if (/^[A-Za-z]$/.test(n)) return n;
  const u = /^(?:uni|u)([\dA-F]{4,6})/.exec(n), a = /^([A-Za-z])(grave|acute|circumflex|tilde|dieresis|ring|cedilla|caron)$/.exec(n);
  if (u && parseInt(u[1], 16) < 1114112) return String.fromCodePoint(parseInt(u[1], 16));
  return a ? (a[1] + ACCENT[a[2]]).normalize("NFC") : "";
}
var latin = new TextDecoder("windows-1252");
var Pdf = class {
  constructor(file) {
    this.file = file;
    const s = file.toString("latin1");
    for (const m of s.matchAll(/(?<!\d)(\d{1,8})[\0\t\n\f\r ]+\d{1,5}[\0\t\n\f\r ]+obj(?![a-z])/g)) {
      const r = new Reader(s, m.index + m[0].length), n = +m[1];
      let v;
      try {
        v = r.next();
      } catch {
        continue;
      }
      this.streams.delete(n);
      if (v instanceof Map) {
        const e = /^[\0\t\n\f\r ]*stream(\r\n|\n|\r)/.exec(s.slice(r.i, r.i + 40));
        if (e) this.streams.set(n, { dict: v, from: r.i + e[0].length, raw: null });
      }
      this.at.set(n, v);
    }
    if (/\/Encrypt[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R/.test(s)) throw new Error("This PDF is locked, so I cannot read it.");
    for (const [n, st] of [...this.streams]) {
      if (this.name(st.dict.get("Type")) !== "ObjStm") continue;
      try {
        const t = this.data(n).toString("latin1"), r = new Reader(t), first = +this.get(st.dict.get("First")), count = Math.min(+this.get(st.dict.get("N")), 1e5), where = [];
        for (let i = 0; i < count; i++) where.push([r.next(false), r.next(false)]);
        for (const [id, o] of where) if (typeof id === "number" && !this.at.has(id)) this.at.set(id, new Reader(t, first + o).next());
      } catch {
      }
    }
  }
  file;
  at = /* @__PURE__ */ new Map();
  streams = /* @__PURE__ */ new Map();
  fonts = /* @__PURE__ */ new Map();
  spent = 0;
  get(v) {
    for (let i = 0; v instanceof Ref && i < 20; i++) v = this.at.get(v.n);
    return v;
  }
  name(v) {
    const x = this.get(v);
    return x instanceof Name ? x.v : "";
  }
  dict(v) {
    const x = this.get(v);
    return x instanceof Map ? x : /* @__PURE__ */ new Map();
  }
  data(n) {
    const st = this.streams.get(n);
    if (!st) return Buffer.alloc(0);
    if (st.raw) return st.raw;
    const len = this.get(st.dict.get("Length"));
    let end = st.from + (typeof len === "number" ? len : -1);
    if (!(end >= st.from) || !/^[\0\t\n\f\r ]*endstream/.test(this.file.toString("latin1", end, end + 20))) end = this.file.indexOf("endstream", st.from);
    let b = this.file.subarray(st.from, end < 0 ? void 0 : end);
    const how = [this.get(st.dict.get("Filter")) ?? []].flat().map((f) => this.name(f));
    for (const [i, f] of how.entries()) {
      if (f === "FlateDecode" || f === "Fl") b = this.inflate(b);
      else if (f === "ASCIIHexDecode") b = Buffer.from(b.toString("latin1").replace(/>[^]*/, "").replace(/[^\da-f]/gi, ""), "hex");
      else if (f === "ASCII85Decode" || f === "A85") b = a85(b.toString("latin1"));
      else throw new Error("not text");
      const p = this.dict([this.get(st.dict.get("DecodeParms")) ?? []].flat()[i]);
      if (+(p.get("Predictor") ?? 1) >= 10) b = unpredict(b, +(p.get("Columns") ?? 1) * +(p.get("Colors") ?? 1));
    }
    return st.raw = b;
  }
  inflate(b) {
    const left = 15e7 - this.spent;
    if (left <= 0) throw new Error("This PDF unpacks to too much, so I stopped.");
    const r = zlib.inflateSync(b, { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: left });
    this.spent += r.length;
    return r;
  }
  pages() {
    const out = [], seen = /* @__PURE__ */ new Set();
    const walk = (v, res, deep) => {
      const d = this.dict(v);
      if (seen.has(d) || deep > 50 || out.length > 5e3) return;
      seen.add(d);
      const own = d.get("Resources") ?? res, kids = this.get(d.get("Kids"));
      if (Array.isArray(kids)) for (const k of kids) walk(k, own, deep + 1);
      else if (d.size) out.push(new Map([...d, ["Resources", own]]));
    };
    for (const v of [...this.at.values()].reverse()) if (v instanceof Map && this.name(v.get("Type")) === "Catalog") {
      walk(v.get("Pages"), null, 0);
      if (out.length) return out;
    }
    for (const v of this.at.values()) if (v instanceof Map && this.name(v.get("Type")) === "Page") out.push(v);
    return out;
  }
  font(v) {
    const d = this.dict(v), known = this.fonts.get(d);
    if (known) return known;
    const two = this.name(d.get("Subtype")) === "Type0", f = { bytes: two ? 2 : 1, map: null, codes: null, blind: false };
    const u = d.get("ToUnicode");
    if (u instanceof Ref) try {
      const m = cmap(this.data(u.n).toString("latin1"));
      if (m.map.size) {
        f.map = m.map;
        f.bytes = m.bytes || f.bytes;
      }
    } catch {
    }
    if (!two) {
      f.codes = Array.from({ length: 256 }, (_, i) => i < 32 ? "" : latin.decode(Uint8Array.of(i)));
      const e = this.get(d.get("Encoding")), diff = e instanceof Map ? this.get(e.get("Differences")) : null;
      let at = 0;
      if (Array.isArray(diff)) for (const x of diff) {
        if (typeof x === "number") at = x;
        else if (x instanceof Name && at < 256) f.codes[at++] = glyph(x.v);
      }
    }
    f.blind = two && !f.map;
    this.fonts.set(d, f);
    return f;
  }
  text(page2) {
    const c = page2.get("Contents"), list2 = [c instanceof Ref && Array.isArray(this.get(c)) ? this.get(c) : c].flat().filter((x) => x instanceof Ref);
    const out = [];
    let blind = 0;
    const run = (code2, res, deep) => {
      const r = new Reader(code2), fonts = this.dict(res.get("Font")), forms = this.dict(res.get("XObject"));
      let args = [], font = null, size = 1, y = 0, x = 0, lead = 0, lastY = null, scale = 1;
      const put = (s) => {
        if (!font) return;
        let t = "";
        for (let i = 0; i + font.bytes <= s.length; i += font.bytes) {
          const n = font.bytes === 2 ? s.charCodeAt(i) * 256 + s.charCodeAt(i + 1) : s.charCodeAt(i);
          if (font.blind) blind++;
          else t += font.map?.get(n) ?? font.codes?.[n] ?? "";
        }
        if (!t) return;
        if (lastY !== null && Math.abs(y - lastY) > Math.abs(size * scale) * 0.35) out.push(Math.abs(y - lastY) > Math.abs(size * scale) * 1.9 ? "\n\n" : "\n");
        lastY = y;
        out.push(t);
      };
      const gap = () => {
        if (out.length && !/\s$/.test(out[out.length - 1])) out.push(" ");
      };
      for (; ; ) {
        const v = r.next(false);
        if (v === void 0) return;
        if (!(v instanceof Op)) {
          if (args.length < 40) args.push(v);
          continue;
        }
        const n = (i) => typeof args[i] === "number" ? args[i] : 0;
        switch (v.v) {
          case "BT":
            x = y = 0;
            scale = 1;
            gap();
            break;
          case "Tf":
            font = args[0] instanceof Name && fonts.has(args[0].v) ? this.font(fonts.get(args[0].v)) : null;
            size = n(1) || 1;
            break;
          case "TL":
            lead = n(0);
            break;
          case "TD":
            lead = -n(1);
          // falls through
          case "Td":
            x += n(0) * scale;
            y += n(1) * scale;
            if (n(0)) gap();
            break;
          case "Tm":
            scale = Math.hypot(n(2), n(3)) || 1;
            if (n(4) !== x) gap();
            x = n(4);
            y = n(5);
            break;
          case "T*":
            y -= (lead || size) * scale;
            break;
          case "'":
          case '"':
            y -= (lead || size) * scale;
            if (typeof args.at(-1) === "string") put(args.at(-1));
            break;
          case "Tj":
            if (typeof args[0] === "string") put(args[0]);
            break;
          case "TJ":
            if (Array.isArray(args[0])) for (const p of args[0]) {
              if (typeof p === "string") put(p);
              else if (typeof p === "number" && p < -180) gap();
            }
            break;
          case "Do": {
            const f = args[0] instanceof Name ? forms.get(args[0].v) : null, d = this.dict(f);
            if (f instanceof Ref && deep < 5 && this.name(d.get("Subtype")) === "Form") try {
              out.push("\n");
              run(this.data(f.n).toString("latin1"), d.has("Resources") ? this.dict(d.get("Resources")) : res, deep + 1);
            } catch {
            }
            break;
          }
          case "BI": {
            const e = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g;
            e.lastIndex = r.i;
            r.i = e.exec(code2) ? e.lastIndex : code2.length;
            break;
          }
        }
        args = [];
      }
    };
    const code = [];
    for (const p of list2) try {
      code.push(this.data(p.n).toString("latin1"));
    } catch (e) {
      if (/too much/.test(String(e))) throw e;
    }
    try {
      run(code.join("\n"), this.dict(page2.get("Resources")), 0);
    } catch {
    }
    return { text: out.join("").normalize("NFC").replace(/[ \t]+/g, " ").replace(new RegExp("(\\p{Ll})-\\n(\\p{Ll})", "gu"), "$1$2").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim(), blind };
  }
};
function cmap(s) {
  const map = /* @__PURE__ */ new Map(), r = new Reader(s);
  const num = (b) => [...b].reduce((a, c) => a * 256 + c.charCodeAt(0), 0), uni = (b) => b.length < 2 ? b : Buffer.from(b, "latin1").swap16().toString("utf16le");
  let bytes = 0, held = [];
  for (let v = r.next(false); v !== void 0 && map.size < 7e4; v = r.next(false)) {
    if (!(v instanceof Op)) {
      held.push(v);
      continue;
    }
    if (v.v === "endcodespacerange" && typeof held[0] === "string") bytes = Math.min(2, held[0].length);
    if (v.v === "endbfchar") {
      for (let i = 0; i + 1 < held.length; i += 2) if (typeof held[i + 1] === "string") map.set(num(held[i]), uni(held[i + 1]));
    }
    if (v.v === "endbfrange") for (let i = 0; i + 2 < held.length; i += 3) {
      const a = num(held[i]), b = Math.min(num(held[i + 1]), a + 65535), to = held[i + 2];
      for (let k = a; k <= b; k++) {
        if (Array.isArray(to)) {
          if (typeof to[k - a] === "string") map.set(k, uni(to[k - a]));
        } else if (typeof to === "string") {
          const t = uni(to);
          map.set(k, t.slice(0, -1) + String.fromCharCode(t.charCodeAt(t.length - 1) + k - a));
        }
      }
    }
    held = [];
  }
  return { bytes, map };
}
function a85(s) {
  const out = [];
  let g = [];
  const flush = (n) => {
    let v = 0;
    for (let i = 0; i < 5; i++) v = v * 85 + (g[i] ?? 84);
    for (let i = 0; i < n; i++) out.push(Math.floor(v / 256 ** (3 - i)) & 255);
    g = [];
  };
  for (const c of s) {
    if (c === "~") break;
    if (c === "z" && !g.length) {
      out.push(0, 0, 0, 0);
      continue;
    }
    const n = c.charCodeAt(0) - 33;
    if (n < 0 || n > 84) continue;
    g.push(n);
    if (g.length === 5) flush(4);
  }
  if (g.length > 1) flush(g.length - 1);
  return Buffer.from(out);
}
function unpredict(b, w) {
  const rows = Math.floor(b.length / (w + 1)), o = Buffer.alloc(rows * w);
  for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) {
    const t = b[y * (w + 1)], v = b[y * (w + 1) + 1 + x], l = x ? o[y * w + x - 1] : 0, u = y ? o[(y - 1) * w + x] : 0, c = x && y ? o[(y - 1) * w + x - 1] : 0, p = l + u - c;
    o[y * w + x] = v + (t === 1 ? l : t === 2 ? u : t === 3 ? l + u >> 1 : t === 4 ? Math.abs(p - l) <= Math.abs(p - u) && Math.abs(p - l) <= Math.abs(p - c) ? l : Math.abs(p - u) <= Math.abs(p - c) ? u : c : 0);
  }
  return o;
}
async function readPdf(file, from = 1, to = from + 19, max = 6e4) {
  if (file.subarray(0, 1024).indexOf("%PDF-") < 0) throw new Error("This is not a PDF.");
  const pdf = new Pdf(file), pages = pdf.pages(), until = Date.now() + 2e4;
  if (!pages.length) throw new Error("This PDF is damaged or of a kind I cannot read.");
  if (from < 1 || from > pages.length) throw new Error(`This PDF has ${pages.length} pages.`);
  const out = [];
  let last = Math.min(to, pages.length, from + 49), size = 0, empty = 0, blind = 0, letters = 0;
  for (let i = from; i <= last; i++) {
    await new Promise((r) => setImmediate(r));
    const p = pdf.text(pages[i - 1]);
    if (!p.text) empty++;
    blind += p.blind;
    letters += p.text.length;
    size += p.text.length;
    out.push(`[Page ${i}]
${p.text || "(no readable text)"}`);
    if (size > max || Date.now() > until) last = i;
  }
  const n = last - from + 1;
  const note = empty === n ? "No text was found. It is probably scanned pictures or uses letters I cannot decode." : [empty ? `${empty} of ${n} pages have no readable text.` : "", blind > letters * 0.05 ? "Some letters could not be decoded, so words may be missing." : ""].filter(Boolean).join(" ");
  return { pages: pages.length, from, to: last, text: out.join("\n\n"), note };
}

// app/learn/html.ts
var SKIP = /* @__PURE__ */ new Set(["script", "style", "noscript", "svg", "template", "iframe", "nav", "footer", "form", "button", "select", "canvas", "object"]);
var RAW = /* @__PURE__ */ new Set(["script", "style", "noscript", "iframe", "template"]);
var VOID = /* @__PURE__ */ new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
var LINE = /* @__PURE__ */ new Set(["p", "div", "section", "article", "header", "main", "aside", "li", "ul", "ol", "tr", "table", "h1", "h2", "h3", "h4", "h5", "h6", "br", "hr", "blockquote", "pre", "dt", "dd", "figcaption", "title"]);
var NAMES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", copy: "©", reg: "®", trade: "™", middot: "·", bull: "•", laquo: "«", raquo: "»", times: "×", eacute: "é" };
var entities = (s) => s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,8}));/gi, (all, d, h, n) => {
  if (n) return NAMES[n] ?? NAMES[n.toLowerCase()] ?? all;
  const c = d ? +d : parseInt(h, 16);
  return c > 0 && c < 1114112 && !(c >= 55296 && c < 57344) ? String.fromCodePoint(c) : "";
});
function attrs(s) {
  const o = {};
  for (const m of s.matchAll(/([\w:-]{1,40})(?:\s{0,9}=\s{0,9}(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) o[m[1].toLowerCase()] ??= entities(m[2] ?? m[3] ?? m[4] ?? "");
  return o;
}
var hidden = (a) => "hidden" in a || a["aria-hidden"] === "true" || /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?![.\d])|opacity\s*:\s*0(?![.\d])/i.test(a.style ?? "");
function shorten(t) {
  const out = [];
  let run = [];
  const end = () => {
    if (run.length > 30) out.push(...run.slice(0, 8), `- (${run.length - 8} more short lines left out)`);
    else out.push(...run);
    run = [];
  };
  for (const l of t.split("\n")) if (/^- .{0,35}$/.test(l)) run.push(l);
  else {
    end();
    out.push(l);
  }
  end();
  return out.join("\n");
}
function readHtml(html, base) {
  const page2 = { title: "", about: "", text: "", links: [], tracks: [], lang: "" };
  const out = [];
  const low = html.toLowerCase();
  let skip = "";
  let depth = 0;
  let link = null;
  let titleAt = -1;
  const full = (u) => {
    try {
      const x = new URL(u, base);
      return /^https?:$/.test(x.protocol) ? x.href : "";
    } catch {
      return "";
    }
  };
  const put = (t) => {
    if (!skip && t) out.push(entities(t.replace(/\s+/g, " ")));
  };
  for (let i = 0; i < html.length; ) {
    const lt = html.indexOf("<", i);
    if (lt < 0) {
      put(html.slice(i));
      break;
    }
    if (lt > i) put(html.slice(i, lt));
    if (html.startsWith("<!--", lt)) {
      const e2 = html.indexOf("-->", lt + 4);
      if (e2 < 0) break;
      i = e2 + 3;
      continue;
    }
    const m = /^<(\/?)([a-z][\w-]{0,30})/i.exec(html.slice(lt, lt + 34));
    if (!m) {
      if (/^<[!?]/.test(html.slice(lt, lt + 2))) {
        const e2 = html.indexOf(">", lt);
        if (e2 < 0) break;
        i = e2 + 1;
      } else {
        put("<");
        i = lt + 1;
      }
      continue;
    }
    let e = lt + m[0].length;
    for (let q = ""; e < html.length; e++) {
      const c = html[e];
      if (q) {
        if (c === q) q = "";
      } else if (c === '"' || c === "'") q = c;
      else if (c === ">") break;
    }
    const name = m[2].toLowerCase(), close = !!m[1], raw = html.slice(lt + m[0].length, Math.min(e, lt + 8e3));
    i = e + 1;
    if (skip) {
      if (name === skip) {
        depth += close ? -1 : VOID.has(name) || raw.endsWith("/") ? 0 : 1;
        if (depth <= 0) skip = "";
      }
      continue;
    }
    const a = close ? {} : attrs(raw);
    if (!close && RAW.has(name)) {
      const end = low.indexOf("</" + name, i);
      if (end < 0) break;
      const g = html.indexOf(">", end);
      i = g < 0 ? html.length : g + 1;
      continue;
    }
    if (name === "html" && a.lang) page2.lang = a.lang;
    if (name === "meta" && /^(description|og:description)$/i.test(a.name ?? a.property ?? "") && !page2.about) page2.about = (a.content ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
    if (name === "track" && a.src) {
      const u = full(a.src);
      if (u) page2.tracks.push({ url: u, lang: a.srclang ?? "", kind: a.kind ?? "subtitles" });
    }
    if (!close && !VOID.has(name) && !raw.endsWith("/") && (SKIP.has(name) || hidden(a))) {
      skip = name;
      depth = 1;
      continue;
    }
    if (LINE.has(name)) out.push("\n");
    if (name === "li" && !close) out.push("- ");
    if (/^h[1-6]$/.test(name) && !close) out.push("#".repeat(+name[1]) + " ");
    if (name === "td" || name === "th") out.push(" | ");
    if (name === "title") {
      if (!close) titleAt = out.length;
      else if (titleAt >= 0) {
        page2.title ||= out.splice(titleAt).join("").trim().slice(0, 300);
        titleAt = -1;
      }
    }
    if (name === "a") {
      if (link) {
        const t = out.slice(link.at).join("").replace(/\s+/g, " ").trim();
        if (t && page2.links.length < 60) page2.links.push({ text: t.slice(0, 100), url: link.url });
        link = null;
      }
      if (!close && a.href) {
        const u = full(a.href);
        if (u && !u.startsWith(base + "#")) link = { at: out.length, url: u };
      }
    }
  }
  page2.text = shorten(out.join("").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n(?:- ?|#+ ?)?(?=\n)/g, "\n").replace(/\n[| ]+(?=\n)/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/\n{1,2}(?=- )/g, "\n").trim());
  return page2;
}

// app/learn/net.ts
import dns from "node:dns";
import https from "node:https";
import net from "node:net";
import zlib2 from "node:zlib";
var bad = new net.BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]]) bad.addSubnet(a, n, "ipv4");
var world6 = new net.BlockList();
world6.addSubnet("2000::", 3, "ipv6");
for (const [a, n] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]]) bad.addSubnet(a, n, "ipv6");
var isPublic = (ip) => {
  const f = net.isIP(ip);
  return f === 4 ? !bad.check(ip, "ipv4") : f === 6 ? world6.check(ip, "ipv6") && !bad.check(ip, "ipv6") : false;
};
var lookup = (host) => dns.promises.lookup(host, { all: true });
function checkUrl(raw, base) {
  let u;
  try {
    u = new URL(raw, base);
  } catch {
    throw new Error("The web address is not valid.");
  }
  if (u.protocol !== "https:") throw new Error("Only safe https addresses can be read.");
  if (u.username || u.password) throw new Error("The address carries a name or password, so I did not open it.");
  if (u.port) throw new Error("Only the normal web port can be read.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) ? !isPublic(host) : !host.includes(".") || /\.(local|localhost|internal|lan|home|arpa|test|invalid)\.?$/i.test(host)) throw new Error("That address is inside this PC or the home network, so I did not open it.");
  return u;
}
var Net = class {
  constructor(resolve = lookup, request2 = https.request) {
    this.resolve = resolve;
    this.request = request2;
  }
  resolve;
  request;
  async get(raw, o = {}) {
    const time = AbortSignal.timeout(o.ms ?? 2e4);
    const signal = o.signal ? AbortSignal.any([time, o.signal]) : time;
    let u = checkUrl(raw);
    try {
      for (let hop = 0; hop < 6; hop++) {
        const r = await this.once(u, o, signal);
        const to = r.headers.location;
        if (r.status < 300 || r.status > 399 || !to) {
          if (r.status >= 400 && !o.any) throw new Error(`${u.hostname} answered ${r.status}.`);
          return r;
        }
        u = checkUrl(to, u.href);
      }
      throw new Error("The page sends me around in circles.");
    } catch (e) {
      if (time.aborted) throw new Error(`${u.hostname} took too long to answer.`);
      throw e;
    }
  }
  async once(u, o, signal) {
    signal.throwIfAborted();
    const host = u.hostname.replace(/^\[|\]$/g, "");
    const all = net.isIP(host) ? [{ address: host, family: net.isIP(host) }] : await this.resolve(host).catch(() => {
      throw new Error(`${host} was not found.`);
    });
    if (!all.length || all.some((a) => !isPublic(a.address))) throw new Error("That address leads into this PC or the home network, so I did not open it.");
    signal.throwIfAborted();
    const max = o.max ?? 3e6;
    return new Promise((ok, no) => {
      const q = this.request({
        host,
        servername: net.isIP(host) ? void 0 : host,
        port: 443,
        path: u.pathname + u.search,
        method: "GET",
        signal,
        agent: false,
        headers: { host: u.host, "user-agent": "Mozilla/5.0 (compatible; HomeAI/1.0)", accept: "text/html,application/json,application/pdf,text/*;q=0.9,*/*;q=0.5", "accept-language": "en", "accept-encoding": "gzip, br", ...o.headers },
        lookup: (_h, opt, back) => opt?.all ? back(null, all) : back(null, all[0].address, all[0].family)
      }, (r) => {
        const got = (body, cut) => ({ url: u.href, type: String(r.headers["content-type"] ?? "").toLowerCase(), body, cut, status: r.statusCode ?? 0, headers: r.headers });
        if (r.headers.location && (r.statusCode ?? 0) >= 300 && (r.statusCode ?? 0) < 400) {
          r.destroy();
          return ok(got(Buffer.alloc(0), false));
        }
        const how = r.headers["content-encoding"];
        const from = how === "gzip" ? r.pipe(zlib2.createGunzip()) : how === "br" ? r.pipe(zlib2.createBrotliDecompress()) : r;
        const parts = [];
        let size = 0, over = false;
        const end = (f) => {
          if (over) return;
          over = true;
          f();
          r.destroy();
          if (from !== r) from.destroy();
        };
        from.on("data", (d) => {
          if (over) return;
          size += d.length;
          if (size > max) return end(() => o.cut ? ok(got(Buffer.concat([...parts, d]).subarray(0, max), true)) : no(new Error(`It is larger than ${Math.round(max / 1e6)} MB, so I stopped.`)));
          parts.push(d);
        });
        from.on("end", () => end(() => ok(got(Buffer.concat(parts), false))));
        for (const s of /* @__PURE__ */ new Set([r, from])) s.on("error", (e) => end(() => no(e)));
        r.on("aborted", () => end(() => no(new Error("The connection was cut."))));
      });
      q.on("error", no);
      q.end();
    });
  }
};
function textOf(g) {
  const said = /charset=["']?([\w-]+)/i.exec(g.type)?.[1] ?? /<meta[^>]{0,200}charset=["']?([\w-]+)/i.exec(g.body.subarray(0, 2048).toString("latin1"))?.[1] ?? "utf-8";
  try {
    return new TextDecoder(said).decode(g.body);
  } catch {
    return new TextDecoder().decode(g.body);
  }
}

// app/learn/skills.ts
function header(text2) {
  const m = /^\ufeff?---\r?\n([^]*?)\r?\n---/.exec(text2);
  const o = {};
  let key = "";
  for (const l of m?.[1].split(/\r?\n/) ?? []) {
    const k = /^([\w-]+):\s*(.*)$/.exec(l);
    if (k) {
      key = k[1].toLowerCase();
      o[key] = /^[>|][+-]?$/.test(k[2]) ? "" : k[2].replace(/^(["'])(.*)\1$/, "$2");
    } else if (key && /^\s+\S/.test(l)) o[key] = `${o[key]} ${l.trim()}`.trim();
  }
  return o;
}

// app/links/rule.ts
var set = (s) => new Set(s.split(" "));
var HARD = set("delete remove destroy destroyer destructive purge erase wipe truncate uninstall terminate pay purchase buy checkout refund charge withdraw donate overwrite");
var HEAVY = set("order orders transfer payment payments invoice dns nameserver nameservers zone zonefile billing subscription subscriptions subscribe renew renewal reset restore replace deploy deployment redeploy rollback cancel clear empty drop format kill revoke reinstall recreate rebuild suspend shutdown shell ssh terminal publish unpublish");
var LOOKS = set("get list search read find fetch show view status count describe lookup check inspect info help query");
var CHANGES = set("create update set add edit write change modify save move copy rename start stop open close enable disable upload import export apply assign archive schedule convert build generate make insert sync register run execute send post put patch submit invite grant approve merge push install activate deactivate attach detach link unlink connect disconnect issue sign");
var OVER = set("write upload put save import replace restore move rename start");
var PLACE = set("file files website websites site sites database databases");
var ANY = set("execute exec run call invoke request batch multi dispatch perform api graphql sql query mutate command proxy");
var ORDER = /^(operations?|actions?|methods?|tools?|tool_?names?|commands?|cmd|endpoints?|routes?|paths?|op|verb|do|function|call)$/i;
var CHOICE = /^(operations?|actions?|methods?|op|verb|do)$/i;
var wordsIn = (name) => name.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").toLowerCase().split(/[^a-z]+/).filter(Boolean);
var RANK = { look: 0, change: 1, click: 2 };
var worst = (l) => l.reduce((a, b) => RANK[a] >= RANK[b] ? a : b, "look");
function ofName(name) {
  const l = wordsIn(name), has = (s) => l.some((x) => s.has(x));
  if (has(HARD) || /delet|remov|destro|purg|uninstal/i.test(name)) return "click";
  const looks = has(LOOKS), changes = l.some((x) => CHANGES.has(x) && !ANY.has(x));
  if (looks && !changes) return "look";
  if (has(HEAVY)) return "click";
  if (has(OVER) && has(PLACE)) return "click";
  if (l.includes("register") && l.some((x) => /^domains?$/.test(x))) return "click";
  return "change";
}
function orders(v, keys, deep = 0) {
  if (!v || typeof v !== "object") return [];
  if (deep > 12) return ["too deep to look at"];
  if (Array.isArray(v)) return v.flatMap((x) => orders(x, keys, deep + 1));
  const e = Object.entries(v), own = e.flatMap(([k, x]) => keys.test(k) ? typeof x === "string" ? [x] : Array.isArray(x) ? x.filter((y) => typeof y === "string") : [] : []);
  return [...own.length ? [own.join(" ").slice(0, 4e3)] : [], ...e.flatMap(([, x]) => orders(x, keys, deep + 1))];
}
var strings = (v, deep = 0) => typeof v === "string" ? [v] : v && typeof v === "object" && deep < 12 ? Object.values(v).flatMap((x) => strings(x, deep + 1)) : [];
function risk(tool, input = {}) {
  const l = wordsIn(tool), any = l.some((x) => ANY.has(x)), inside = orders(input, any ? ORDER : CHOICE);
  const self = any && l.every((x) => ANY.has(x)) ? "change" : ofName(tool);
  const found = inside.map(ofName);
  if (any && /sql|graphql|mutate|database|query/i.test(tool)) for (const t of strings(input)) {
    if (/\b(drop|delete|truncate)\b/i.test(t)) found.push("click");
    else if (/\b(insert|update|alter|create|grant|replace|mutation)\b/i.test(t)) found.push("change");
  }
  if (any && !inside.length && !l.some((x) => LOOKS.has(x))) found.push("change");
  return worst([self, ...found]);
}

// app/voice/text.ts
function langOf(text2, other = "en") {
  const n = (r) => (text2.match(r) ?? []).length;
  const bn = n(/[\u0980-\u09ff]/g), hi = n(/[\u0900-\u0963\u0966-\u097f]/g), en = n(/[a-z]/gi);
  if (!bn && !hi && !en) return other;
  return bn >= hi && bn > 0 && bn * 2 >= en ? "bn" : hi > 0 && hi * 2 >= en ? "hi" : "en";
}
var clean2 = (t) => t.replace(/```[\s\S]*?```/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, " ").replace(/^[#>\-*\s]+/gm, "").replace(/[*_`~|]/g, "").replace(new RegExp("\\p{Extended_Pictographic}|\\ufe0f", "gu"), "").replace(/\s+/g, " ").trim();
var EASY = { bn: [26, 32, 90], hi: [40, 80, 180] };
var BREATH = /[,;:](?= )|(?<=\S) ?[–—](?= )|(?= (?:কিন্তু|তবে|কারণ|তাই(?! না)|তাহলে|যাতে|যদিও|তারপর|নইলে|নাহলে|সুতরাং|অথচ|लेकिन|मगर|परंतु|किंतु|क्योंकि|इसलिए|ताकि|वरना|हालांकि|हालाँकि|बल्कि|जबकि) )/gu;
var whole = (t, least) => {
  const w = t.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  return w.length > 1 && w.join("").length >= least;
};
function breath(t, easy, max) {
  let at = 0;
  for (const m of t.matchAll(BREATH)) {
    const end = m.index + m[0].length;
    if (end > max || at && end > easy) break;
    if (whole(t.slice(0, end), 5) && whole(t.slice(end), 8)) at = end;
  }
  return at;
}
function pieces(text2, first = 60, rest = 180) {
  const out = [], easy = EASY[langOf(text2)];
  for (const s of clean2(text2).replace(/।(?=[\p{L}\p{N}])/gu, "। ").match(/(?:[^.!?।]|[.!?।]+(?=[^\s.!?।]))+(?:[.!?।]+(?=\s|$)|$)/g) ?? []) {
    let left = s.trim();
    while (left) {
      const max = out.length ? rest : first, soft = easy?.[Math.min(out.length, 2)] ?? max;
      const early = left.length > soft ? breath(left, soft, max) : 0;
      if (left.length <= max && !early) {
        out.push(left);
        break;
      }
      const cut = Math.max(...[", ", "; ", ": ", " – ", " — "].map((c) => left.lastIndexOf(c, max)));
      const at = early || (cut > 14 ? cut + 1 : left.lastIndexOf(" ", max) > 0 ? left.lastIndexOf(" ", max) : max);
      out.push(left.slice(0, at).trim());
      left = left.slice(at).trim();
    }
  }
  return out.filter((x) => /[\p{L}\p{N}]/u.test(x));
}
export {
  Connections,
  Lines,
  Net,
  checkUrl,
  entities,
  header,
  officeText,
  pieces,
  readConfig,
  readHtml,
  readPdf,
  readSetup,
  risk,
  safeId,
  textOf,
  unzipped
};
