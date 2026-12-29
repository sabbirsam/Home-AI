/** Skills, plugins and connectors. A skill is only text: it can never allow anything. A connector is an MCP server, on the web or as a program on this laptop; every user adds own ones for the web, and only the owner a program or one for everybody. */
import fs from 'node:fs';
import path from 'node:path';
import { checkUrl, Connections, header, Lines, Net, readConfig, readSetup, risk, safeId, unzipped } from './kit.js';
import { KNOWN, PORT } from './known.js';
import { No, json, rand, str } from './util.js';
const TEXT = /\.(md|txt|json|csv|ya?ml|html|css|js|mjs|ts|py|php|sh|ps1|xml)$/i;
const TABLES = `
CREATE TABLE IF NOT EXISTS skills(id TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, about TEXT NOT NULL, text TEXT NOT NULL, files TEXT NOT NULL DEFAULT '{}', source TEXT NOT NULL DEFAULT '', shared INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS skilloff(user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, skill TEXT NOT NULL, PRIMARY KEY(user, skill));`;
const skillName = (t) => str(t, 60).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50);

export class Plugins {
  constructor({ db, secrets, root, net }) {
    this.db = db; this.secrets = secrets; this.net = net ?? new Net(); db.d.exec(TABLES); this.found = new Map(); this.box = new Map(); this.moved = new Set();
    this.built = []; const d = path.join(root, 'skills'); for (const n of fs.existsSync(d) ? fs.readdirSync(d) : []) { try { const t = fs.readFileSync(path.join(d, n, 'SKILL.md'), 'utf8'), h = header(t); this.built.push({ id: 'built-' + n, name: h.name, about: h.description, text: t.replace(/^---[\s\S]*?\n---\s*/, ''), files: '{}', source: 'Home AI', shared: 1, built: true }); } catch { /* no skill */ } }
    this.conns = this.make(() => {}); this.lines = new Map(); this.doors = new Map(); this.told = new Map();
  }
  make(openLink) { return new Connections({ list: () => this.list(), save: (l) => this.save(l), openLink, vault: { take: (id) => this.box.get(id) ?? null, put: (id, s) => { this.box.set(id, s); this.secrets.set(this.file(id), s).catch(() => {}); } } }); }
  /** The open lines of one user. */
  line(u) { let l = this.lines.get(u.id); if (!l) this.lines.set(u.id, (l = new Lines({ list: () => { const x = this.db.one('SELECT * FROM users WHERE id=?', u.id); return x ? this.forUser(x).filter((c) => !this.moved.has(c.id)) : []; }, open: (id, s) => this.conns.line(id, s), found() {} }))); return l; }
  drop(id) { for (const l of this.lines.values()) l.drop(id); }
  file(id) { return 'conn-' + id.replace(/^conn:/, ''); }
  list() { return json(this.db.meta('connections') ?? '[]', []); }
  save(l) { this.db.put('connections', JSON.stringify(l)); }
  /** The keys of connectors are opened once at the start. On another laptop they have to be entered again. */
  async ready() { for (const c of this.list()) { const s = await this.secrets.load(this.file(c.id)); if (s === 'moved') this.moved.add(c.id); else if (s) this.box.set('conn:' + c.id, s); } }
  conn(id) { const c = this.list().find((x) => x.id === id); if (!c) throw new No(404, 'This connector does not exist.'); return c; }
  owns(c, u) { return c.user === u.id; }
  mine(c) { const x = this.conn(c.at.id); if (!this.owns(x, c.user)) throw new No(404, 'This connector does not exist.'); return x; }
  change(id, f) { const l = this.list(), c = l.find((x) => x.id === id); if (!c) throw new No(404, 'This connector does not exist.'); f(c); this.save(l); this.drop(id); return c; }
  /** Those a user may use: the own ones, and those the owner shares. */
  forUser(u) { return this.list().filter((c) => c.on && (this.owns(c, u) || c.all)); }
  out(c, own) { const n = Object.keys(c.tools).length; return { id: c.id, name: c.name, kind: c.kind, on: c.on, all: !!c.all, tools: n, moved: this.moved.has(c.id), signIn: !!c.tested?.needsSignIn && !c.signedIn, signed: !!c.signedIn, mine: own, known: KNOWN.find((k) => k.url === c.where)?.id ?? '', ok: c.tested?.ok ?? null, text: c.tested?.text ?? '', ...(own ? { where: c.where, names: c.names ?? [], levels: c.tools, abouts: c.abouts ?? {} } : {}) }; }
  async test(id) {
    const r = await this.conns.probe(id); let abouts = {}; const c = this.conn(id); for (const x of c.news ?? []) abouts[x.name] = x.description;
    this.change(id, (x) => { x.abouts = { ...x.abouts, ...abouts }; x.news = []; if (r.ok) this.moved.delete(id); }); return { ...this.out(this.conn(id), true), text: r.text, ok: r.ok, signIn: r.needsSignIn };
  }
  /** what: an address, a setup text, a settings block or a command. */
  read(what) {
    const t = str(what, 60_000); if (!t) throw new No(400, 'Paste the address, the setup text or the command.');
    if (/"(?:mcpServers|servers)"/.test(t)) { let r; try { r = readConfig(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1), this.list().map((c) => c.id)); } catch (e) { throw new No(400, e.message); } if (!r.items.length) throw new No(400, r.notes[0] ?? 'There is no connector in it.'); return r.items.map(({ conn, secrets }) => ({ name: conn.name, kind: conn.kind, where: conn.where, secrets, names: conn.names })); }
    const s = readSetup(t); if (s.url) return [{ name: s.name, kind: 'web', where: s.url, secrets: s.headers }]; const line = t.replace(/^\s*claude\s+mcp\s+add\s+(\S+)\s+--\s+/i, ''); if (/[\r\n]/.test(line)) throw new No(400, 'No address was found in this text.'); const w = line.split(/\s+/), n = w.find((x, i) => i && !x.startsWith('-') && !/^[a-z]:|^exec$/i.test(x)) ?? w[0]; return [{ name: path.basename(n).replace(/@[\d.]+$|\.\w+$/g, ''), kind: 'local', where: line, secrets: {} }];
  }
  add(user, x, name) { if (user.role !== 'owner') { if (x.kind !== 'web') throw new No(403, 'Only the owner can add a program of the laptop.'); try { checkUrl(x.where); } catch (e) { throw new No(400, e.message); } } const l = this.list(); if (l.filter((c) => c.user === user.id).length >= 40) throw new No(400, 'There are 40 connectors already.'); const id = safeId(name || x.name, l.map((c) => c.id)); l.push({ id, name: str(name, 40) || x.name || id, kind: x.kind, where: x.where, user: user.id, on: true, all: false, tools: {}, names: x.names ?? [] }); this.save(l); try { for (const [k, v] of Object.entries(x.secrets ?? {})) this.conns.secret(id, k, v); } catch (e) { this.save(this.list().filter((c) => c.id !== id)); throw new No(400, e.message); } return id; }
  async remove(id) { const c = this.conn(id); if (c.signedIn) await this.conns.signOut(id).catch(() => {}); this.drop(id); this.save(this.list().filter((x) => x.id !== id)); this.box.delete('conn:' + id); this.secrets.remove(this.file(id)); return c; }
  /** Gives the address of the sign-in page. The answer comes back to this laptop. On a phone it cannot, so there the person copies the address of the last page (back). */
  signIn(id) {
    const x = this.conn(id); this.told.delete(id); return new Promise((ok, no) => {
      const t = setTimeout(() => no(new No(504, 'The server did not answer in time.')), 30_000), c = this.make((u) => { clearTimeout(t); try { this.doors.set(id, new URL(new URL(u).searchParams.get('redirect_uri')).port); } catch { /* no way back by hand */ } ok(u); }); if (json(this.box.get('conn:' + id) ?? '{}', {}).own) { this.signing?.stop(); this.signing = c; } // these all come back to one port
      c.signIn(x.id).then(async (r) => { clearTimeout(t); this.doors.delete(id); if (!r.ok) { this.told.set(id, r); return no(new No(400, r.text)); } this.drop(id); this.told.set(id, await this.test(id).then((y) => ({ ok: y.ok, text: y.text }), (e) => ({ ok: false, text: e.message }))); }, no);
    });
  }
  async back(id, raw) { const port = this.doors.get(id); let u; try { u = new URL(str(raw, 6000)); } catch { throw new No(400, 'Copy the whole address of the page. It begins with http://localhost or http://127.0.0.1.'); } if (!port) throw new No(409, 'This sign-in is over. Begin again.'); if (u.pathname !== '/callback' || !u.searchParams.has('state')) throw new No(400, 'This is not the last page of the sign-in.'); const r = await fetch(`http://127.0.0.1:${port}/callback${u.search}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null); if (!r?.ok) throw new No(400, 'This address does not belong to the sign-in that is open now. Begin again.'); return { ok: true }; }
  /** The tools of the connectors for one chat. Which steps are asked about comes from the name and the orders inside, never from what the connector says of itself alone. */
  async tools(user, off = []) {
    const may = new Set(this.forUser(user).map((c) => c.id).filter((id) => !off.includes(id))); if (!may.size) return { tools: [], missing: [] }; const lines = this.line(user); lines.start(); await lines.wait(12_000);
    const names = new Set(), tools = lines.tools().filter(({ conn }) => may.has(conn.id)).map(({ conn, tool }) => { let name = `${conn.id}_${tool.name}`.replace(/[^\w-]/g, '_').slice(0, 60); for (let n = 2; names.has(name); n++) name = name.slice(0, 57) + '_' + n; names.add(name); const how = (i) => risk(tool.name, i); return { name, title: tool.name, from: conn.name, conn: conn.id, key: `${conn.id}/${tool.name}`, description: `${conn.name}: ${tool.description}`, raw: tool, schema: { type: 'object', ...tool.schema, properties: tool.schema.properties ?? {} }, far: true, changes: (i) => how(i) !== 'look' && !(tool.reads && how(i) === 'change'), sure: (i) => how(i) === 'click', free: conn.tools[tool.name] === 'allow', run: async (i, h) => ({ ...(await lines.call(conn.id, tool.raw, i, h.signal)), outside: true }) }; });
    lines.rest(); return { tools, missing: lines.missing().filter((m) => this.forUser(user).some((c) => may.has(c.id) && m.startsWith(c.name))) };
  }
  /** Home AI as an MCP server for apps with a key, such as Speakle: one address for each connector. The app itself asks before it changes something. */
  async serve(user, id, m, signal) {
    const ok = (result) => ({ jsonrpc: '2.0', id: m.id, result }), bad = (code, message) => ({ jsonrpc: '2.0', id: m.id, error: { code, message } }), c = id && this.forUser(user).find((x) => x.id === id); if (id && !c) throw new No(404, 'This connector does not exist, or it is off.');
    if (m.id === undefined) return null; if (m.method === 'initialize') return ok({ protocolVersion: ['2025-11-25', '2025-06-18', '2025-03-26'].includes(m.params?.protocolVersion) ? m.params.protocolVersion : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: c ? c.name : 'Home AI', version: '1' } }); if (m.method === 'ping') return ok({}); if (!/^tools\/(list|call)$/.test(m.method)) return bad(-32601, 'Not supported');
    const { tools, missing } = await this.tools(user, id ? this.list().map((x) => x.id).filter((x) => x !== id) : []), name = (t) => (id ? t.title : t.name); if (id && !tools.length && missing.length) return bad(-32000, missing[0]); if (m.method === 'tools/list') return ok({ tools: tools.map((t) => ({ name: name(t), description: t.raw.description, inputSchema: t.schema, annotations: { readOnlyHint: !t.changes({}) } })) });
    const t = tools.find((x) => name(x) === m.params?.name); if (!t) return bad(-32602, 'There is no such tool.'); try { const r = await t.run(m.params.arguments ?? {}, { signal }); return ok({ content: [{ type: 'text', text: r.text }, ...(r.pic ? [{ type: 'image', data: r.pic.data, mimeType: r.pic.mime }] : [])], isError: r.bad === true }); } catch (e) { return ok({ content: [{ type: 'text', text: e.message }], isError: true }); }
  }

  // ---- skills
  skills(user) { const off = new Set(this.db.all('SELECT skill FROM skilloff WHERE user=?', user.id).map((x) => x.skill)); return [...this.db.all('SELECT s.*, u.name uname FROM skills s JOIN users u ON u.id=s.user WHERE s.user=? OR s.shared=1 ORDER BY s.name', user.id), ...this.built].map((s) => ({ ...s, on: !off.has(s.id), mine: s.user === user.id })); }
  skillOut(s) { return { id: s.id, name: s.name, about: s.about, source: s.source || (s.mine ? 'You' : s.uname), on: s.on, mine: s.mine, shared: !!s.shared, built: !!s.built, files: Object.keys(json(s.files, {})) }; }
  keep(user, s) {
    const name = skillName(s.name), about = str(s.about, 600), text = str(s.text, 100_000), files = Object.fromEntries(Object.entries(s.files ?? {}).filter(([k, v]) => TEXT.test(k) && typeof v === 'string').slice(0, 60).map(([k, v]) => [k.slice(0, 200), v.slice(0, 200_000)])); if (!name) throw new No(400, 'Give the skill a name.'); if (!about) throw new No(400, 'Say in one sentence what it does and when to use it.'); if (!text) throw new No(400, 'Write what the AI shall do.');
    if (JSON.stringify(files).length > 3e6) throw new No(413, 'This skill is too big.'); const old = s.id ? this.db.one('SELECT * FROM skills WHERE id=? AND user=?', s.id, user.id) : this.db.one('SELECT * FROM skills WHERE name=? AND user=?', name, user.id), id = old?.id ?? rand(8);
    if (!old && this.db.one('SELECT count(*) n FROM skills WHERE user=?', user.id).n >= 200) throw new No(400, 'There are 200 skills already.'); this.db.run('INSERT INTO skills(id,user,name,about,text,files,source,shared,made) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, about=excluded.about, text=excluded.text, files=excluded.files, shared=excluded.shared', id, user.id, name, about, text, JSON.stringify(s.files ? files : json(old?.files, {})), str(s.source, 100), s.shared && user.role === 'owner' ? 1 : 0, Date.now()); return { id, name };
  }
  /** What a zip or a page of GitHub holds: skills, and connectors of plugins. Nothing in it is started. */
  open(user, zip, source) {
    let all; try { all = unzipped(zip, /(^|\/)(?!node_modules\/|\.git\/)[^/]+\.(md|txt|json|csv|ya?ml|html|css|js|mjs|ts|py|php|sh|ps1|xml)$/i); } catch { throw new No(400, 'This zip could not be opened.'); }
    const skills = [], conns = [], notes = []; for (const [n, t] of all) { const at = /^(.*?)(?:^|\/)SKILL\.md$/i.exec(n); if (at && !/(^|\/)node_modules\//.test(n)) { const dir = n.slice(0, -'SKILL.md'.length), h = header(t); if (!h.description) { notes.push(`${n} has no description and was left out.`); continue; } skills.push({ name: h.name || dir.split('/').filter(Boolean).pop() || 'skill', about: h.description, text: t.replace(/^\ufeff?---[\s\S]*?\n---\s*/, ''), files: Object.fromEntries([...all].filter(([k]) => k !== n && k.startsWith(dir)).map(([k, v]) => [k.slice(dir.length), v])), source }); }
      if (/(^|\/)(\.mcp|mcp|plugin)\.json$/i.test(n) && /"mcpServers"\s*:\s*\{/.test(t)) try { const r = readConfig(t); for (const { conn, secrets } of r.items) if (!conns.some((c) => c.where === conn.where)) conns.push({ name: conn.name, kind: conn.kind, where: conn.where, secrets, names: conn.names }); notes.push(...r.notes); } catch { /* not a list of connectors */ } }
    if (!skills.length && !conns.length) throw new No(400, 'There is no skill and no connector in it. A skill needs a file SKILL.md with a name and a description at the top.'); const id = rand(8); for (const [k, v] of this.found) if (Date.now() - v.at > 9e5) this.found.delete(k); this.found.set(id, { at: Date.now(), user: user.id, skills, conns });
    return { id, source, skills: skills.map(({ name, about, files }) => ({ name, about: about.slice(0, 300), files: Object.keys(files).length })), conns: conns.map(({ name, kind, where }) => ({ name, kind, where })), notes: notes.slice(0, 8) };
  }
  async github(user, raw) { const m = /^(?:https:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(?:tree|blob)\/([^/\s]+)(?:\/.*)?)?\/?$/.exec(str(raw, 300)); if (!m) throw new No(400, 'Paste the address of a page on GitHub, for example https://github.com/anthropics/skills.'); let g; try { g = await this.net.get(`https://codeload.github.com/${m[1]}/${m[2]}/zip/${m[3] ?? 'HEAD'}`, { max: 60e6, ms: 60_000 }); } catch (e) { throw new No(502, /404/.test(e.message) ? 'GitHub does not have this page, or it is private.' : e.message); } return this.open(user, g.body, `github.com/${m[1]}/${m[2]}`); }
  install(user, id, want) { const f = this.found.get(id); if (!f || f.user !== user.id) throw new No(404, 'Open it again, please.'); const l = []; for (const n of want.skills ?? []) if (f.skills[n]) l.push(this.keep(user, f.skills[n]).name); const c = []; for (const n of want.conns ?? []) if (f.conns[n]) c.push(this.add(user, f.conns[n], f.conns[n].name)); return { skills: l, conns: c }; }

  routes({ on, again }) {
    const { db } = this;
    on('GET', '/api/plugins', (c) => { return { known: KNOWN, port: PORT, skills: this.skills(c.user).map((s) => this.skillOut(s)), conns: this.list().filter((x) => this.owns(x, c.user) || (x.all && x.on)).map((x) => this.out(x, this.owns(x, c.user))) }; });
    on('GET', '/api/skills/:id', (c) => { const s = this.skills(c.user).find((x) => x.id === c.at.id); if (!s) throw new No(404, 'This skill does not exist.'); return { ...this.skillOut(s), text: s.text }; });
    on('POST', '/api/skills', (c) => this.keep(c.user, c.body), 'user');
    on('PATCH', '/api/skills/:id', (c) => { const s = this.skills(c.user).find((x) => x.id === c.at.id); if (!s) throw new No(404, 'This skill does not exist.'); if (c.body.on) db.run('DELETE FROM skilloff WHERE user=? AND skill=?', c.user.id, s.id); else db.run('INSERT OR IGNORE INTO skilloff VALUES(?,?)', c.user.id, s.id); return { ok: true }; });
    on('DELETE', '/api/skills/:id', (c) => { if (!db.run('DELETE FROM skills WHERE id=? AND (user=? OR ?)', c.at.id, c.user.id, c.user.role === 'owner' ? 1 : 0).changes) throw new No(404, 'This skill cannot be deleted. You can switch it off.'); return { ok: true }; });
    on('PUT', '/api/plugins/zip', async (c) => { const b = await c.raw(30e6), n = str(c.url.searchParams.get('name'), 100); if (/\.md$/i.test(n)) { const t = b.toString('utf8'), h = header(t); return this.keep(c.user, { name: h.name || n.replace(/\.md$/i, ''), about: h.description, text: t.replace(/^\ufeff?---[\s\S]*?\n---\s*/, ''), files: {}, source: n }); } return this.open(c.user, b, n); });
    on('POST', '/api/plugins/github', (c) => this.github(c.user, c.body.url));
    on('POST', '/api/plugins/install', async (c) => { if ((c.body.conns ?? []).some((n) => this.found.get(c.body.id)?.conns[n]?.kind === 'local')) await again(c); const r = this.install(c.user, c.body.id, c.body); if (r.conns.length) db.log(c.user.name, 'Connector added', r.conns.join(', ')); const tests = await Promise.all(r.conns.map((id) => this.test(id).catch((e) => ({ id, ok: false, text: e.message })))); return { ...r, tests }; });
    on('POST', '/api/conns', async (c) => {
      const b = c.body, k = b.known && KNOWN.find((x) => x.id === b.known); if (b.known && !k) throw new No(404, 'This service is not known.'); const l = k ? [{ name: k.name, kind: 'web', where: k.url, secrets: {} }] : this.read(b.what); if (l.some((x) => x.kind === 'local')) { if (c.user.role !== 'owner') throw new No(403, 'Only the owner can add a program of the laptop. Paste an address that begins with https.'); await again(c); }
      if (b.key && l.length === 1 && l[0].kind === 'web') { const v = str(b.key, 8000); l[0].secrets = { ...l[0].secrets, [str(b.header, 60) || 'Authorization']: !b.header && !/^(Bearer|Basic|Token) /i.test(v) ? `Bearer ${v}` : v }; }
      const out = []; for (const x of l) { const id = this.add(c.user, x, k ? k.id : l.length === 1 ? b.name : ''); if (k) this.change(id, (y) => { y.name = k.name; }); if (k?.how === 'app') this.conns.ownApp(id, { id: str(b.client, 300), secret: str(b.secret, 300), scope: k.scope, port: PORT }); db.log(c.user.name, 'Connector added', `${x.name}: ${x.where}`); out.push(await this.test(id)); } return { conns: out };
    });
    on('POST', '/api/conns/:id/app', (c) => { const x = this.mine(c), id = str(c.body.client, 300); if (!id) throw new No(400, 'The client ID is missing.'); this.conns.ownApp(x.id, { id, secret: str(c.body.secret, 300), scope: str(c.body.scope, 3000) || KNOWN.find((k) => k.url === x.where)?.scope, port: PORT }); this.moved.delete(x.id); return { ok: true, back: `http://localhost:${PORT}/callback` }; });
    on('POST', '/api/conns/:id/test', (c) => this.test(this.mine(c).id));
    on('POST', '/api/conns/:id/signin', async (c) => ({ url: await this.signIn(this.mine(c).id), here: c.local }));
    on('GET', '/api/conns/:id/signin', (c) => { const x = this.mine(c); return { open: this.doors.has(x.id), ...(this.told.get(x.id) ?? {}), signed: !!x.signedIn }; });
    on('POST', '/api/conns/:id/back', (c) => this.back(this.mine(c).id, c.body.url));
    on('PATCH', '/api/conns/:id', (c) => { this.mine(c); const b = c.body, x = this.change(c.at.id, (y) => { if ('on' in b) y.on = !!b.on; if ('all' in b && c.user.role === 'owner') y.all = !!b.all; if (b.name) y.name = str(b.name, 40) || y.name; for (const [k, v] of Object.entries(b.levels ?? {})) if (Object.hasOwn(y.tools, k) && ['ask', 'allow', 'off'].includes(v)) y.tools[k] = v; }); db.log(c.user.name, 'Connector changed', `${x.name}: ${JSON.stringify(b).slice(0, 100)}`); return { ok: true }; });
    on('POST', '/api/conns/:id/key', async (c) => { this.mine(c); try { this.conns.secret(c.at.id, str(c.body.name, 100) || 'Authorization', str(c.body.name, 100) || /^(Bearer|Basic|Token) /i.test(c.body.value) ? str(c.body.value, 8000) : `Bearer ${str(c.body.value, 8000)}`); } catch (e) { throw new No(400, e.message); } this.moved.delete(c.at.id); this.drop(c.at.id); return this.test(c.at.id); });
    on('DELETE', '/api/conns/:id', async (c) => { this.mine(c); const x = await this.remove(c.at.id); db.log(c.user.name, 'Connector deleted', x.name); return { ok: true }; });
  }
  /** The connectors of a user who is gone. */
  sweep() { for (const c of this.list()) if (!this.db.one('SELECT 1 x FROM users WHERE id=?', c.user)) this.remove(c.id).catch(() => {}); }
  close() { this.conns.stop(); this.signing?.stop(); for (const l of this.lines.values()) l.stop(); }
}
