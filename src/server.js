import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { Accounts, Brake } from './auth.js';
import { api } from './api.js';
import { Chats } from './chats.js';
import { Db } from './db.js';
import { Devices } from './devices.js';
import { Files, Thumbs } from './files.js';
import { Keys } from './keys.js';
import { Ollama } from './ollama.js';
import { Plugins } from './plugins.js';
import { Providers } from './providers.js';
import { fault, Proxy } from './proxy.js';
import { Secrets } from './secrets.js';
import { System } from './system.js';
import { News } from './news.js';
import { Strict } from './strict.js';
import { No, addresses, here, loopback, sha, str } from './util.js';
import { Voice } from './voice.js';

const BIG = 25 * 1024 * 1024, TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
/** What belongs to the AI and what to the drives. The owner can switch one of them off under Settings, and then it is closed here, not only hidden on the page. */
const AI = /^\/api\/((chats|projects|voice|plugins|skills|conns|models|keys|allkeys|usage|usage\.csv|recent|home|providers|offers|picks|own|local|library|pull|byhand|ollama)(\/|$)|account\/model$|status\/(speed|unload)$)/, DRIVES = /^\/api\/(files|access)(\/|$)/;
const read = (req, most) => new Promise((ok, no) => { let n = 0, big = false; const l = []; req.on('data', (c) => { n += c.length; if (n > most) { if (!big) { big = true; l.length = 0; no(new No(413, 'This is too big.')); } } else l.push(c); }); req.on('end', () => ok(Buffer.concat(l))); req.on('error', no); req.on('aborted', () => no(new No(499, 'The app went away.'))); });

/** o: root (the folder of everything), data, port, host, net (for tests), proxy (behind Caddy). */
export async function start(o) {
  const db = new Db(o.data), secrets = new Secrets(o.data), app = { db, secrets, port: o.port, version: '1.3.0', root: path.resolve(import.meta.dirname, '..'), https: !!o.proxy, backups: path.join(o.root, 'backups') };
  app.accounts = new Accounts(db); app.keys = new Keys(db);
  app.ollama = o.ollama ?? new Ollama({ root: o.root, pid: path.join(o.data, 'ollama.pid'), settings: () => db.settings, port: o.ollamaPort, off: o.noOllama });
  app.net = o.net; app.providers = new Providers(db, app.ollama, secrets, o.net); app.proxy = new Proxy({ db, ollama: app.ollama, providers: app.providers, secrets, net: o.net, quiet: o.quiet });
  app.devices = new Devices({ db, ...o.devices });
  app.thumbs = new Thumbs(app.root); app.files = new Files({ db, thumbs: app.thumbs, own: [path.resolve(o.data), path.join(path.resolve(o.root), 'backups')], off: o.proxy ? 'This is not possible on a server on the internet.' : '', ...o.files });
  if (!secrets.has('openrouter')) db.run("UPDATE providers SET state='off' WHERE id='openrouter'");
  const news = (app.news = new News()); db.ring = (what, user) => news.ring(what, user);
  const brake = new Brake(), live = new Map(); // answers that run now, by key
  app.end = (key) => { for (const x of live.get(key) ?? []) x.res.destroy(); };
  app.endAi = () => { for (const [k, s] of live) if (k !== 'news') for (const x of s) x.res.destroy(); for (const j of app.chats.jobs.values()) j.stop(); app.voice.stop(); };
  app.endUser = (id) => { for (const s of live.values()) for (const x of s) if (x.user === id) x.res.destroy(); };
  app.endDevice = (id) => { for (const s of live.values()) for (const x of s) if (x.dev === id) x.res.destroy(); };
  const track = (key, user, res, dev, model = '') => { const s = live.get(key) ?? new Set(), x = { user, res, dev, model, at: Date.now() }; live.set(key, s); s.add(x); if (model) news.ring('now'); return () => { s.delete(x); if (!s.size) live.delete(key); if (model) news.ring('now'); }; };
  app.running = () => [...live].flatMap(([key, s]) => [...s].filter((x) => x.model).map((x) => ({ key, user: x.user, model: x.model, at: x.at })));
  app.strict = new Strict({ db, root: app.root, ollama: () => app.ollama.exe, ...o.strict });
  app.system = new System(app); app.track = track; app.webNet = o.webNet; app.plugins = new Plugins({ db, secrets, root: app.root, net: o.webNet }); app.plugins.ready().catch((e) => app.fail(e)); app.voice = o.voice ?? new Voice(app.root); app.chats = new Chats(app, o.data);
  const routes = api(app), web = path.join(import.meta.dirname, '..', 'web'), files = new Map();
  for (const f of fs.existsSync(web) ? fs.readdirSync(web) : []) if (TYPES[path.extname(f)]) files.set('/' + f, path.join(web, f));
  /** Another site cannot reach us under its own name (DNS rebinding). */
  const known = (h) => { const n = String(h ?? '').replace(/:\d+$/, '').toLowerCase().replace(/^\[|\]$/g, ''), s = db.settings, me = os.hostname().toLowerCase(); let own = ''; try { own = new URL(s.address).hostname; } catch { /* none */ } return ['localhost', '127.0.0.1', '::1', me, me + '.local', me + '.lan', me + '.home', own, ...s.hosts].includes(n) || addresses().some((a) => a.ip === n) || (o.names ?? []).includes(n); };
  const send = (res, status, j, more = {}) => { if (res.headersSent || res.destroyed) return; res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...more }); res.end(JSON.stringify(j)); };

  async function apps(c) { // for apps, with a key
    const { req, res, url, ip } = c, p = url.pathname, mcp = /^\/mcp(?:\/([\w-]{1,60}))?$/.exec(p), style = p.startsWith('/v1/messages') ? 'anthropic' : 'openai';
    try {
      if (db.settings.use === 'drives' && p !== '/v1/status') throw new No(403, 'The AI is switched off on this server. It is used only for the drives.');
      const dev = await app.devices.allow(c, 'ai'); brake.check(`key ${ip}`);
      const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1], given = bearer ?? req.headers['x-api-key']; let k;
      if (!given) throw new No(401, 'A key is needed. Make one on the website of Home AI.');
      try { k = app.keys.find(given); } catch (e) { brake.wrong(`key ${ip}`); throw e; }
      if (req.method === 'GET' && p === '/v1/key') return send(res, 200, { ...app.keys.about(k), graphics: app.ollama.device ? { card: app.ollama.device.card, name: app.ollama.device.name } : null, loaded: await app.ollama.loaded(), ...(app.slow() ? { slow: app.slow() } : {}) });
      app.keys.ready(k); const user = { id: k.user, name: k.uname, role: k.role, limits: k.ulimits };
      if (req.method === 'GET' && p === '/v1/models') {
        const l = await app.providers.list(), mine = l.models.filter((m) => app.providers.may(m, user, k));
        return send(res, 200, { object: 'list', home_ai: { server: db.meta('server'), version: app.version, where: o.where ?? 'home' }, data: mine.map((m) => ({ id: m.id, object: 'model', created: m.created || 0, owned_by: m.provider, name: `${m.id} (${m.from})`, home: m.home, ...(m.window ? { context_length: m.window } : {}), ...(m.tools === null ? {} : { supported_parameters: m.tools ? ['tools'] : [] }), architecture: { input_modalities: m.sees ? ['text', 'image'] : ['text'] }, ...(m.home || m.free ? { pricing: { prompt: '0', completion: '0' } } : {}) })), ...(Object.keys(l.faults).length ? { faults: l.faults } : {}) });
      }
      if (p === '/v1/status' || p === '/v1/status/speed') { // the owner looks at this laptop from another one
        const may = k.role === 'owner' ? k.laptop : ''; if (!may) throw new No(403, 'This key may not see the laptop. Switch that on for this key: Keys, Change, “This laptop”.'); if (req.method === 'GET' && p === '/v1/status') return send(res, 200, { ...(await app.system.now()), log: app.system.log() }); if (req.method !== 'POST') throw new No(405, 'Use GET or POST.');
        if (may !== 'repair') throw new No(403, 'This key may only look. Allow “see and repair” for it to change something.'); let b; try { b = JSON.parse((await read(req, 5000)).toString() || '{}'); } catch { throw new No(400, 'This is not valid JSON.'); } return send(res, 200, p.endsWith('/speed') ? await app.system.test(b?.model, user) : await app.system.repair(b ?? {}, `key ${k.name}`));
      }
      if (mcp || p === '/v1/connectors') { // his connectors for apps, only with a key that may
        if (!k.conns) throw new No(403, 'This key may not use connectors. Switch that on for this key on the website of Home AI.'); if (p === '/v1/connectors') return send(res, 200, { connectors: app.plugins.forUser(user).map((x) => ({ id: x.id, name: x.name, path: `/mcp/${x.id}` })) });
        if (req.method === 'DELETE') return send(res, 200, {}); if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); return void res.end(); } let m; try { m = JSON.parse((await read(req, 4_000_000)).toString()); } catch { throw new No(400, 'This is not valid JSON.'); } if (!m || typeof m !== 'object' || Array.isArray(m)) throw new No(400, 'Send one message at a time.');
        const end = new AbortController(); res.on('close', () => end.abort()); const off = track(k.id, k.user, res, dev.id); try { if (m.method === 'tools/call') app.devices.note(dev, 'ai', `key ${k.name} (${k.uname})`); const out = await app.plugins.serve(user, mcp[1], m, end.signal); if (out) send(res, 200, out); else { res.writeHead(202); res.end(); } } finally { off(); } return;
      }
      if (req.method !== 'POST' || !['/v1/chat/completions', '/v1/messages'].includes(p)) throw new No(404, 'Home AI does not know this address.');
      let body; try { body = JSON.parse((await read(req, BIG)).toString()); } catch (e) { throw e instanceof No ? e : new No(400, 'This is not valid JSON.'); }
      if (!body || typeof body !== 'object' || !Array.isArray(body.messages)) throw new No(400, 'The field “messages” is missing.');
      const { m, done, from } = await app.proxy.enter(app.keys, k, user, app.providers.find(['', 'default'].includes(str(body.model)) ? await app.providers.startFor(user, k) : body.model, user, k), body, style), off = track(k.id, k.user, res, dev.id, m.id); if (from) res.setHeader('x-home-ai-model', encodeURIComponent(m.id));
      try { await app.proxy.run({ req, res, style, body, m, user, key: k.id, k, done: (t) => app.devices.note(dev, 'ai', `key ${k.name} (${k.uname})`, t) }); } finally { off(); done(); }
    } catch (e) { if (!(e instanceof No)) app.fail(e); send(res, e instanceof No ? (e.status === 499 ? 400 : e.status) : 500, fault(style, e), e.wait ? { 'retry-after': String(e.wait) } : {}); }
  }
  async function site(c) { // for the website, signed in
    const { req, res, url } = c; c.token = /(?:^|;\s*)hai=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? ''; c.user = app.accounts.who(c.token); c.session = sha(c.token); c.raw = (most) => read(req, most);
    const raw = req.method === 'PUT';
    try {
      const dev = await app.devices.allow(c, 'site'), r = routes.find((x) => x.how === req.method && x.re.test(url.pathname));
      if (c.user && r && r.where !== '/api/pull' && r.where !== '/api/news' && !r.where.endsWith('/live')) app.devices.note(dev, 'site', c.user.name);
      if (req.method !== 'GET') { const from = req.headers.origin; if (req.headers['x-home-ai'] !== '1' || (from && new URL(from).host !== req.headers.host)) throw new No(403, 'This did not come from the website of Home AI.'); c.body = raw ? {} : JSON.parse((await read(req, /^\/api\/(chats|skills)/.test(url.pathname) ? BIG : 200_000)).toString() || '{}') ?? {}; if (typeof c.body !== 'object') throw new No(400, 'This is not valid.'); }
      if (!r) throw new No(404, 'This page does not exist.');
      if (r.who !== 'all') { if (!c.user) throw new No(401, 'Please sign in.'); }
      const use = db.settings.use; if (use === 'drives' && AI.test(url.pathname)) throw new No(403, 'The AI is switched off on this server. It is used only for the drives.', { code: 'use' }); if (use === 'ai' && DRIVES.test(url.pathname)) throw new No(403, 'The drives are switched off on this server. It is used only for the AI.', { code: 'use' });
      c.at = Object.fromEntries(Object.entries(r.re.exec(url.pathname).groups ?? {}).map(([k, v]) => [k, decodeURIComponent(v)]));
      const out = await r.f(c); if (!res.headersSent) send(res, 200, out);
    } catch (e) { const no = e instanceof No ? e : e instanceof SyntaxError || e instanceof URIError ? new No(400, 'This is not valid.') : null; if (!no) app.fail(e); if (raw && !req.readableEnded) { res.setHeader('connection', 'close'); req.resume(); } send(res, no?.status === 499 ? 400 : no?.status ?? 500, { error: no?.message ?? 'Something went wrong in Home AI.', ...(no?.code === 'device' ? { device: true } : no?.code === 'use' ? { use: db.settings.use } : {}) }); }
  }
  app.fail = (e) => { try { const d = path.join(o.root, 'logs'); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, 'errors.log'); if (fs.existsSync(f) && fs.statSync(f).size > 2e6) fs.renameSync(f, f + '.old'); fs.appendFileSync(f, `${new Date().toISOString()} ${e?.stack ?? e}\n`); } catch { /* no place to write */ } if (o.loud) console.error(e); };

  const server = http.createServer((req, res) => {
    let url; try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end(); }
    let ip = o.devices?.ip?.(req) ?? req.socket.remoteAddress ?? ''; const sent = req.headers['x-forwarded-for']; if (o.proxy && loopback(ip) && sent) ip = String(sent).split(',').pop().trim();
    const c = { req, res, url, ip, local: here(ip) && !sent };
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
    if (url.pathname === '/health') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
    if (!known(req.headers.host)) { res.writeHead(421, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Home AI does not answer under this name. Use its number, or add the name in the settings.'); }
    if (url.pathname === '/hello' && req.method === 'POST') { // proves that this is the server the key belongs to, before the key is sent
      return void (async () => { try { brake.check(`hello ${ip}`); const b = JSON.parse((await read(req, 2000)).toString()), nonce = str(b.nonce, 100), k = nonce.length >= 16 && db.one('SELECT hash FROM keys WHERE id=?', str(b.device, 20)); if (!k) { brake.wrong(`hello ${ip}`); throw new No(404, 'This key is not known here.'); } send(res, 200, { server: db.meta('server'), proof: crypto.createHmac('sha256', k.hash).update(nonce).digest('hex') }); } catch (e) { send(res, e.status ?? 400, { error: e instanceof No ? e.message : 'This is not valid.' }); } })();
    }
    if (url.pathname.startsWith('/v1/') || /^\/mcp(\/|$)/.test(url.pathname)) return void apps(c);
    if (url.pathname.startsWith('/api/')) return void site(c);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    const f = files.get(url.pathname === '/' ? '/index.html' : url.pathname); if (!f) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)], 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; media-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }); fs.createReadStream(f).pipe(res);
  });
  server.requestTimeout = 0; server.headersTimeout = 20_000; server.keepAliveTimeout = 10_000;
  await new Promise((ok, no) => { server.once('error', no); server.listen(o.port, o.host ?? '0.0.0.0', ok); }); app.port = server.address().port;
  const tidy = () => { try { db.tidy(); app.plugins.sweep(); app.files.tidy().catch(app.fail); db.backup(app.backups); } catch (e) { app.fail(e); } }; if (!o.quietly) tidy(); const clock = setInterval(tidy, 6 * 36e5); clock.unref();
  if (!o.quietly) app.strict.begin();
  const begun = app.ollama.start?.(); begun?.catch?.(app.fail);
  app.close = async () => { clearInterval(clock); news.close(); app.strict.close(); app.plugins.close(); app.voice.stop(); app.thumbs.stop(); app.system.close(); for (const j of app.chats.jobs.values()) j.stop(); await app.ollama.stop?.(); server.closeAllConnections(); await new Promise((r) => server.close(r)); db.close(); };
  return app;
}
