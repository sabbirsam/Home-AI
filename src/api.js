/** What the website asks for. Every right is checked here, never only on the page. */
import fs from 'node:fs';
import path from 'node:path';
import { checkPass } from './auth.js';
import { rights } from './devices.js';
import { hasAny, readWho } from './files.js';
import { LIMITS, readLimits } from './keys.js';
import { fits, Library, MAKERS } from './library.js';
import { ADVICE, byHand, cardsNow, slowWhy, folders, found, freeDisk, pc, pick } from './ollama.js';
import { MODES } from './system.js';
import { No, addresses, day, json, sha, str } from './util.js';

const OWNER = (c) => { if (c.user.role !== 'owner') throw new No(403, 'Only the owner can do this.'); };
const back = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n + 1); return day(d.getTime()); };
export function api(app) {
  const { db, accounts, keys, ollama, providers, secrets } = app, routes = [];
  const on = (how, where, f, who = 'user') => routes.push({ how, where, re: new RegExp('^' + where.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), f, who });
  const cookie = (c, t, age) => c.res.setHeader('set-cookie', `hai=${t}; HttpOnly; SameSite=Strict; Path=/${age ? `; Max-Age=${age}` : ''}${app.https ? '; Secure' : ''}`);
  const enter = (c, u, stay) => { const s = accounts.open(u, stay, c.req.headers['user-agent'], c.ip); cookie(c, s.token, s.age); return { ok: true }; };
  const keyOut = (k, names) => ({ id: k.id, name: k.name, tail: k.tail, state: keys.state({ ...k, ustate: k.ustate ?? 'on' }), own: k.state, ends: k.ends, made: k.made, used: k.used, providers: json(k.providers), models: json(k.models), conns: !!k.conns, laptop: k.laptop, limits: json(k.limits, {}), use: db.used('key', k.id), ...(names ? { user: k.uname, uid: k.user } : {}) });
  const userOut = (u) => ({ id: u.id, name: u.name, role: u.role, state: u.state, made: u.made, seen: u.seen, own: json(u.limits, {}), files: u.role === 'owner' ? null : readWho(json(u.files || '{}', {})), limits: keys.ofUser(u), use: db.used('user', u.id), keys: db.one('SELECT count(*) n FROM keys WHERE user=?', u.id).n });
  const urls = () => { const s = db.settings, l = addresses(), at = s.address || (l[0] ? `http://${l[0].ip}:${app.port}` : `http://localhost:${app.port}`); return { site: at, url: at + '/v1', others: l.map((x) => ({ name: x.name, url: `http://${x.ip}:${app.port}` })) }; };

  on('GET', '/api/me', (c) => { if (c.user) { const s = db.one('SELECT made, until FROM sessions WHERE hash=?', sha(c.token)); if (s && s.until - s.made > 864e5 && s.until - Date.now() < accounts.stay - 864e5) { db.run('UPDATE sessions SET until=? WHERE hash=?', Date.now() + accounts.stay, sha(c.token)); cookie(c, c.token, accounts.stay / 1000); } } return { setup: accounts.empty, local: c.local, signup: db.settings.signup, use: db.settings.use, user: c.user ? { id: c.user.id, name: c.user.name, role: c.user.role, drives: files.set.on && (c.user.role === 'owner' || hasAny(whoOf(c.user))) } : null, limits: LIMITS, ...(c.user ? urls() : {}) }; }, 'all');
  on('POST', '/api/setup', async (c) => { if (!accounts.empty) throw new No(409, 'There is an owner already.'); if (!c.local) throw new No(403, 'The first account can only be made on the laptop Home AI runs on.'); return enter(c, await accounts.add(c.body.name, c.body.pass, 'owner', 'on'), true); }, 'all');
  on('POST', '/api/signin', async (c) => enter(c, await accounts.signIn(c.body.name, c.body.pass, c.ip), c.body.stay === true), 'all');
  on('POST', '/api/signup', async (c) => {
    if (accounts.empty) throw new No(403, 'The owner has to make their account first, on the laptop Home AI runs on.');
    const inv = c.body.invite ? accounts.look(c.body.invite, 'invite') : null; if (!inv && !db.settings.signup) throw new No(403, 'New accounts need an invitation from the owner.');
    accounts.brake.check(`new ${c.ip}`); const waits = db.one("SELECT count(*) n FROM users WHERE state='wait'").n; if (!inv && waits >= 50) throw new No(429, 'Too many new accounts wait already.');
    const u = await accounts.add(c.body.name, c.body.pass, 'user', inv ? 'on' : 'wait'); db.log(c.body.name, inv ? 'New account by invitation' : 'New account asks for approval'); accounts.brake.wrong(`new ${c.ip}`);
    if (inv) { accounts.take(c.body.invite, 'invite'); return enter(c, u, true); } return { ok: true, waits: true };
  }, 'all');
  on('POST', '/api/reset', async (c) => { const l = accounts.look(c.body.token, 'reset'), u = db.one('SELECT * FROM users WHERE id=?', l.user); await accounts.change(u, c.body.pass); accounts.take(c.body.token, 'reset'); return { ok: true, name: u.name }; }, 'all');
  on('POST', '/api/signout', (c) => { accounts.close(c.token); cookie(c, '', 0); c.res.setHeader('set-cookie', 'hai=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return { ok: true }; });

  // ---- the drives of this laptop, for the owner and for users who got something, and never more than this device may
  const files = app.files, whoOf = (u) => (u.role === 'owner' ? null : readWho(json(u.files || '{}', {}))), MAY = (c) => { const x = whoOf(c.user); if (x && !hasAny(x)) throw new No(403, 'The owner has not given you a drive or a folder.'); return x; }, disk = async (c) => { const who = MAY(c), d = await app.devices.allow(c, 'files'); if (!files.set.on) throw new No(403, files.why || 'Access to the drives is switched off. You can switch it on under Settings.'); if (!files.open(db, sha(c.token))) throw new No(423, 'Please enter your password.'); app.devices.note(d, 'files', c.user.name); return files.as(d.files, who); };
  /** For the AI in a chat: null when they are closed. */
  app.diskFor = (u, dev, session) => { const who = whoOf(u); return files.set.on && dev.files !== 'off' && (!who || hasAny(who)) && files.open(db, session) ? files.as(dev.files, who) : null; };
  const again = async (c) => { const id = `pass ${c.user.id}`; accounts.brake.check(id); if (!(await checkPass(c.body.pass ?? '', c.user.pass))) { accounts.brake.wrong(id); throw new No(403, 'The password is wrong.'); } accounts.brake.good(id); }, from = (c) => ` (${c.dev.id === 'here' ? 'this laptop' : c.ip.replace('::ffff:', '')})`;
  on('GET', '/api/files', async (c) => { const who = MAY(c), f = files.as(c.dev.files, who), all = await f.drives(); return { ...(who ? { on: files.set.on } : files.set), why: files.why, open: files.open(db, sha(c.token)), device: c.dev.files, all: who ? all.filter((d) => d.right !== 'off') : all, shares: await f.shares() }; });
  on('GET', '/api/files/bin', async (c) => ({ bin: await (await disk(c)).bin() }));
  on('POST', '/api/files/bin', async (c) => { const f = await disk(c), id = str(c.body.id, 60); if (c.body.do === 'restore') { const p = await f.restore(id); db.log(c.user.name, 'Taken out of the bin', p + from(c)); return { ok: true, path: p }; } if (c.body.do !== 'forever') throw new No(400, 'This is not possible here.'); const p = await f.forever(id); db.log(c.user.name, 'Deleted for good', p + from(c)); return { ok: true }; });
  on('POST', '/api/files/unlock', async (c) => { MAY(c); await again(c); files.unlock(db, sha(c.token)); return { ok: true }; });
  on('PATCH', '/api/files', async (c) => { OWNER(c); await again(c); if (files.why && c.body.on) throw new No(400, files.why); const s = files.read(c.body); db.setting({ files: s }); if (!s.on) files.lock(db); else files.unlock(db, sha(c.token)); db.log(c.user.name, `Drives of the laptop: ${s.on ? s.mode : 'off'}`, Object.entries(s.drives).map(([k, v]) => `${k}: ${v}`).join(', ')); return { ok: true }; });
  on('GET', '/api/files/search', async (c) => { const q = c.url.searchParams;
    if (q.has('live')) { const f = await disk(c); let l = [], over = false, head = false; const flush = () => { if (!l.length || over) return; if (!head) { head = true; c.res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' }); } c.res.write(JSON.stringify(l) + '\n'); l = []; }, clock = setInterval(flush, 150); c.res.on('close', () => { over = true; }); try { const r = await f.search(q.get('at'), str(q.get('q'), 100), q.get('kind'), (x) => l.push(x), () => over); flush(); if (!over) { if (!head) c.res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' }); c.res.end(JSON.stringify(r) + '\n'); } } finally { clearInterval(clock); } return; }
    return (await disk(c)).search(q.get('at'), str(q.get('q'), 100), q.get('kind')); });
  on('GET', '/api/files/peek', async (c) => (await disk(c)).peek(c.url.searchParams.get('at')));
  on('GET', '/api/files/thumb', async (c) => { const b = await (await disk(c)).thumb(c.url.searchParams.get('at'), path.join(db.dir, 'thumbs')); if (!b) throw new No(404, 'There is no preview.'); c.res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': b.length, vary: 'Cookie', 'cache-control': c.url.searchParams.has('t') ? 'private, max-age=2592000, immutable' : 'private, max-age=86400' }); c.res.end(b); });
  on('GET', '/api/files/list', async (c) => (await disk(c)).list(c.url.searchParams.get('at')));
  on('GET', '/api/files/get', async (c) => { const f = await disk(c), at = c.url.searchParams.get('at'), view = c.url.searchParams.has('view'); if (!c.req.headers.range && !(view && c.url.searchParams.has('quiet'))) db.log(c.user.name, view ? 'File opened' : 'File downloaded', at + from(c)); await f.send(c.req, c.res, at, view); });
  on('PUT', '/api/files/put', async (c) => { const f = await disk(c), q = c.url.searchParams, r = await f.take(c.req, q.get('at'), q.get('name')); db.log(c.user.name, 'File uploaded', r.path + from(c)); return { ok: true, name: r.name, size: r.size }; });
  on('POST', '/api/files/do', async (c) => { const r = await (await disk(c)).act({ ...c.body, who: c.user.name }); db.log(c.user.name, r.what, r.text + from(c)); return { ok: true, ...r }; });

  app.whoOf = whoOf; const sys = app.system;
  on('GET', '/api/status', async (c) => { OWNER(c); return { ...(await sys.now()), modes: Object.entries(MODES).map(([id, m]) => ({ id, name: m.name, about: m.about })) }; });
  on('POST', '/api/status', async (c) => { OWNER(c); return sys.repair(c.body, c.user.name); });
  on('POST', '/api/status/speed', async (c) => { OWNER(c); return sys.test(c.body.model, c.user); });
  on('POST', '/api/status/unload', (c) => { OWNER(c); return sys.unload(c.user.name); });
  on('GET', '/api/status/log', (c) => { OWNER(c); return { log: sys.log() }; });
  const slow = () => (ollama.device && !ollama.device.card ? slowWhy({ device: ollama.device, exe: ollama.exe, gpu: pc().gpu, all: cardsNow() }) : ''); app.slow = slow;
  on('GET', '/api/home', async (c) => ({ slow: slow(), use: db.used('user', c.user.id), limits: keys.ofUser(c.user), keys: db.one('SELECT count(*) n FROM keys WHERE user=?', c.user.id).n, running: await ollama.alive(), why: ollama.why, loaded: await ollama.loaded(), ...(c.user.role === 'owner' ? { waits: db.one("SELECT count(*) n FROM users WHERE state='wait'").n, sources: providers.all().map((p) => ({ name: p.name, home: p.kind === 'ollama', on: p.state === 'on' })) } : {}) }));
  on('GET', '/api/keys', (c) => ({ keys: db.all('SELECT * FROM keys WHERE user=? ORDER BY made DESC', c.user.id).map((k) => keyOut(k)), most: c.user.role === 'owner' ? null : db.settings.keysEach }));
  on('POST', '/api/keys', (c) => ({ ...keys.make(c.user, c.body), ...urls() }));
  const mine = (c) => { const k = db.one('SELECT k.*, u.name uname FROM keys k JOIN users u ON u.id=k.user WHERE k.id=?', c.at.id); if (!k || (k.user !== c.user.id && c.user.role !== 'owner')) throw new No(404, 'This key does not exist.'); return k; };
  on('PATCH', '/api/keys/:id', (c) => {
    const k = mine(c), b = c.body, other = k.user !== c.user.id;
    if ('state' in b) { const s = b.state === 'on' ? 'on' : b.state === 'blocked' && c.user.role === 'owner' ? 'blocked' : 'paused'; if (k.state === 'blocked' && c.user.role !== 'owner') throw new No(403, 'The owner blocked this key.'); db.run('UPDATE keys SET state=? WHERE id=?', s, k.id); if (s !== 'on') app.end(k.id); db.log(c.user.name, `Key ${{ on: 'switched on', paused: 'paused', blocked: 'blocked' }[s]}`, `${k.name} (${k.uname})`); }
    if ('name' in b) { const n = str(b.name, 40); if (!n) throw new No(400, 'Give the key a name.'); db.run('UPDATE keys SET name=? WHERE id=?', n, k.id); }
    if ('limits' in b) { db.run('UPDATE keys SET limits=? WHERE id=?', JSON.stringify(readLimits(b.limits)), k.id); db.log(c.user.name, 'Limits of a key changed', `${k.name} (${k.uname})`); }
    if ('conns' in b && !other) { db.run('UPDATE keys SET conns=? WHERE id=?', b.conns ? 1 : 0, k.id); db.log(c.user.name, b.conns ? 'Key may use connectors' : 'Key may not use connectors', k.name); }
    if ('laptop' in b && !other) { if (c.user.role !== 'owner') throw new No(403, 'Only keys of the owner may look at the laptop.'); const v = ['see', 'repair'].includes(b.laptop) ? b.laptop : ''; if (v !== k.laptop) { db.run('UPDATE keys SET laptop=? WHERE id=?', v, k.id); db.log(c.user.name, { see: 'Key may see the status of the laptop', repair: 'Key may see and repair the laptop', '': 'Key may not see the laptop' }[v], k.name); } }
    if ('ends' in b) db.run('UPDATE keys SET ends=? WHERE id=?', keys.ends(b.ends), k.id);
    if (('models' in b || 'providers' in b) && !other) { if ('providers' in b) db.run('UPDATE keys SET providers=? WHERE id=?', keys.list(b.providers), k.id); if ('models' in b) db.run('UPDATE keys SET models=? WHERE id=?', keys.list(b.models), k.id); }
    return { ok: true };
  });
  on('DELETE', '/api/keys/:id', (c) => { const k = mine(c); app.end(k.id); db.run('DELETE FROM keys WHERE id=?', k.id); const n = json(db.meta('gone') ?? '{}', {}); n[k.id] = k.name; db.put('gone', JSON.stringify(n)); db.log(c.user.name, 'Key deleted', `${k.name} (${k.uname})`); return { ok: true }; });
  on('GET', '/api/models', async (c) => { const l = await providers.list(), models = l.models.filter((m) => providers.may(m, c.user, null)).map(({ users, ...m }) => m); return { models, faults: l.faults, start: providers.start(models, c.user) }; });
  on('POST', '/api/account/model', (c) => { const m = str(c.body.model, 250); if (m) { providers.find(m, c.user, null); db.put(`model ${c.user.id}`, m); } else db.run('DELETE FROM meta WHERE k=?', `model ${c.user.id}`); return { ok: true }; });
  on('GET', '/api/news', (c) => { const off = app.track('news', c.user.id, c.res, c.dev.id); c.res.on('close', off); app.news.add(c.res, c.user.id, c.user.role === 'owner'); });

  const names = () => { const m = json(db.meta('gone') ?? '{}', {}); for (const k of db.all('SELECT id,name FROM keys')) m[k.id] = k.name; m.chat = 'Chat on the website'; return m; };
  const usage = (c) => {
    const all = c.url.searchParams.get('scope') === 'all'; if (all) OWNER(c);
    const n = { 7: 7, 30: 30, 365: 365 }[c.url.searchParams.get('days')] ?? 30, from = back(n), rows = db.all(`SELECT d.*, u.name uname FROM days d LEFT JOIN users u ON u.id=d.user WHERE d.day>=? ${all ? '' : 'AND d.user=?'} ORDER BY d.day`, ...(all ? [from] : [from, c.user.id])), nm = names(), sum = (f) => { const m = new Map(); for (const r of rows) { const k = f(r), x = m.get(k) ?? { name: k, n: 0, tin: 0, tout: 0 }; x.n += r.n; x.tin += r.tin; x.tout += r.tout; m.set(k, x); } return [...m.values()].sort((a, b) => b.tin + b.tout - a.tin - a.tout); };
    const by = new Map(sum((r) => (n > 60 ? r.day.slice(0, 7) : r.day)).map((x) => [x.name, x])), time = [];
    if (n > 60) for (let k = 11; k >= 0; k--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); time.push(day(d.getTime()).slice(0, 7)); } else for (let k = n; k >= 1; k--) time.push(back(k));
    return { rows, days: time.map((t) => by.get(t) ?? { name: t, n: 0, tin: 0, tout: 0 }), models: sum((r) => r.model), keys: sum((r) => (nm[r.key] ?? 'Deleted key') + (all ? ` (${r.uname ?? 'deleted account'})` : '')), providers: sum((r) => r.provider), ...(all ? { users: sum((r) => r.uname ?? 'Deleted account') } : {}), nm };
  };
  on('GET', '/api/usage', (c) => { const { rows, nm, ...u } = usage(c); return u; });
  on('GET', '/api/usage.csv', (c) => { const { rows, nm } = usage(c), q = (v) => { const s = String(v ?? ''), t = /^[=+\-@\t]/.test(s) ? `'${s}` : s; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }; c.res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="home-ai-usage.csv"' }); c.res.end('\ufeff' + [['Day', 'User', 'Key', 'Provider', 'Model', 'Requests', 'Tokens in', 'Tokens out'], ...rows.map((r) => [r.day, r.uname, nm[r.key] ?? 'Deleted key', r.provider, r.model, r.n, r.tin, r.tout])].map((l) => l.map(q).join(',')).join('\r\n')); });

  on('GET', '/api/account', (c) => ({ name: c.user.name, made: c.user.made, limits: keys.ofUser(c.user), sessions: db.all('SELECT hash,made,seen,agent,ip FROM sessions WHERE user=? AND until>? ORDER BY seen DESC', c.user.id, Date.now()).map((s) => ({ id: s.hash.slice(0, 12), made: s.made, seen: s.seen, agent: s.agent, ip: s.ip, here: s.hash === sha(c.token) })) }));
  on('POST', '/api/account/pass', async (c) => { accounts.brake.check(`pass ${c.user.id}`); if (!(await checkPass(c.body.old ?? '', c.user.pass))) { accounts.brake.wrong(`pass ${c.user.id}`); throw new No(403, 'Your old password is wrong.'); } await accounts.change(c.user, c.body.pass, sha(c.token)); return { ok: true }; });
  on('DELETE', '/api/account/sessions/:id', (c) => { db.run('DELETE FROM sessions WHERE user=? AND substr(hash,1,12)=? AND hash<>?', c.user.id, c.at.id, sha(c.token)); return { ok: true }; });

  // ---- only the owner
  const own = (how, where, f) => on(how, where, (c) => { OWNER(c); return f(c); });
  own('GET', '/api/users', () => ({ users: db.all("SELECT * FROM users ORDER BY state='wait' DESC, role='owner' DESC, name").map(userOut) }));
  const user = (c) => { const u = db.one('SELECT * FROM users WHERE id=?', Number(c.at.id)); if (!u) throw new No(404, 'This account does not exist.'); return u; };
  own('PATCH', '/api/users/:id', (c) => {
    const u = user(c);
    if ('state' in c.body) { if (u.role === 'owner') throw new No(400, 'The owner cannot be blocked.'); const s = c.body.state === 'on' ? 'on' : 'blocked'; db.run('UPDATE users SET state=? WHERE id=?', s, u.id); if (s !== 'on') { db.run('DELETE FROM sessions WHERE user=?', u.id); app.endUser(u.id); } db.log(c.user.name, s === 'on' ? (u.state === 'wait' ? 'Account approved' : 'Account unblocked') : 'Account blocked', u.name); }
    if ('files' in c.body) { if (u.role === 'owner') throw new No(400, 'Your own rights stand under Settings.'); const f = readWho(c.body.files); db.run('UPDATE users SET files=? WHERE id=?', JSON.stringify(f), u.id); db.log(c.user.name, 'Drives of a user changed', `${u.name}: ${[...Object.entries(f.drives).map(([k, v]) => `${k} ${v}`), f.usb !== 'off' ? `pen drives ${f.usb}` : '', ...f.folders.map((x) => `${x.path} ${x.right}`)].filter(Boolean).join(', ') || 'nothing'}`); }
    if ('limits' in c.body) { db.run('UPDATE users SET limits=? WHERE id=?', JSON.stringify(readLimits(c.body.limits)), u.id); db.log(c.user.name, 'Limits of an account changed', u.name); }
    return { ok: true };
  });
  own('DELETE', '/api/users/:id', (c) => { const u = user(c); if (u.role === 'owner') throw new No(400, 'The owner cannot be deleted.'); app.endUser(u.id); db.run('DELETE FROM users WHERE id=?', u.id); db.log(c.user.name, 'Account deleted', u.name); return { ok: true }; });
  own('POST', '/api/users/:id/link', (c) => { const u = user(c), t = accounts.link('reset', u.id); db.log(c.user.name, 'Link for a new password made', u.name); return { link: `${urls().site}/#reset=${t}` }; });
  own('POST', '/api/invite', (c) => { const t = accounts.link('invite'); db.log(c.user.name, 'Invitation made'); return { link: `${urls().site}/#invite=${t}` }; });
  own('GET', '/api/allkeys', () => ({ keys: db.all('SELECT k.*, u.name uname, u.state ustate FROM keys k JOIN users u ON u.id=k.user ORDER BY k.made DESC').map((k) => keyOut(k, true)) }));
  /** Who may see which drive: every drive with the most that is allowed on it, and for each user what really comes out, reckoned by the same code that guards the files. */
  own('GET', '/api/access', async () => {
    const all = files.as('full'), l = await all.drives(), S = files.set;
    return { on: S.on, why: files.why, drives: l.map((d) => ({ id: d.id, name: d.name, kind: d.kind, size: d.size, free: d.free, most: files.why ? 'off' : files.most(d) })), usb: S.usb, users: await Promise.all(db.all("SELECT * FROM users WHERE role<>'owner' ORDER BY name").map(async (u) => { const x = whoOf(u), f = files.as('full', x); return { id: u.id, name: u.name, state: u.state, files: x, sees: l.map((d) => [d.id, f.right(d)]).filter(([, r]) => r !== 'off').map(([id, right]) => ({ id, right })), shares: await f.shares() }; })) };
  });
  own('GET', '/api/devices', (c) => app.devices.list(c.url.searchParams.has('names')));
  own('POST', '/api/devices/look', async () => { await app.devices.look(); return app.devices.list(true); });
  own('PATCH', '/api/devices/:id', (c) => {
    const d = db.one('SELECT * FROM devices WHERE id=?', c.at.id), b = c.body; if (!d) throw new No(404, 'This device is not known.'); const n = d.name || d.kind || d.ip;
    if ('state' in b) { const s = b.state === 'on' ? 'on' : 'blocked'; if (s !== 'on' && c.dev.id === d.id) throw new No(400, 'You are using this device now. Block it from another one.'); db.run('UPDATE devices SET state=? WHERE id=?', s, d.id); if (s !== 'on') app.endDevice(d.id); db.log(c.user.name, s === 'on' ? 'Device allowed' : 'Device blocked', `${n}, ${d.ip}`); }
    if ('name' in b) db.run('UPDATE devices SET name=? WHERE id=?', str(b.name, 40), d.id);
    if ('rights' in b) { const r = rights(b.rights); if (!r.site && c.dev.id === d.id) throw new No(400, 'You are using the website on this device now.'); db.run('UPDATE devices SET rights=? WHERE id=?', JSON.stringify(r), d.id); if (!r.ai) app.endDevice(d.id); db.log(c.user.name, 'Rights of a device changed', `${n}: website ${r.site ? 'yes' : 'no'}, AI ${r.ai ? 'yes' : 'no'}, drives ${r.files}`); }
    return { ok: true };
  });
  /** Who asks what model now, and the last ones. Only names and numbers: the text is never kept here. */
  own('GET', '/api/recent', () => { const nm = names(), who = new Map(db.all('SELECT id,name FROM users').map((u) => [u.id, u.name])); return { now: app.running().map((x) => ({ user: who.get(x.user) ?? '', key: nm[x.key] ?? '', model: x.model, at: x.at })), last: db.all('SELECT at,user,key,provider,model,tin,tout,ms,result FROM requests ORDER BY id DESC LIMIT 25').map((r) => ({ ...r, user: who.get(r.user) ?? 'deleted account', key: nm[r.key] ?? 'Deleted key' })) }; });
  /** The own choices of all people go, so that everybody begins with the model of the owner. */
  own('POST', '/api/models/reset', (c) => { const n = db.run("DELETE FROM meta WHERE k LIKE 'model %'").changes; db.log(c.user.name, 'Start model set for everybody', db.settings.model); return { n: Number(n) }; });
  own('GET', '/api/strict', (c) => app.strict.look(c.local));
  own('POST', '/api/strict', async (c) => { const r = c.body.on === true ? await app.strict.on(c.body, c.local, c.user.name) : await app.strict.off(c.local, c.user.name); return { ...r, ...(await app.strict.look(c.local)) }; });
  own('GET', '/api/history', () => ({ history: db.all('SELECT at,who,what,detail FROM history ORDER BY id DESC LIMIT 500') }));

  const provOut = async (p) => { const k = p.kind === 'ollama' ? null : await secrets.load(p.id); return { id: p.id, name: p.name, kind: p.kind, url: p.url, on: p.state === 'on', free: !!p.free, key: k && k !== 'moved' ? k.slice(-4) : null, moved: k === 'moved' }; };
  own('GET', '/api/providers', async () => ({ providers: await Promise.all(providers.all().map(provOut)), ollama: { exe: ollama.exe, folder: ollama.folder, free: freeDisk(ollama.folder), running: await ollama.alive(), why: ollama.why, loaded: await ollama.loaded() } }));
  own('PATCH', '/api/providers/:id', (c) => { const p = providers.get(c.at.id); if (c.body.on && p.kind === 'openrouter' && !secrets.has(p.id)) throw new No(400, 'Enter the OpenRouter key first.'); if ('on' in c.body) db.run('UPDATE providers SET state=? WHERE id=?', c.body.on ? 'on' : 'off', p.id); if ('free' in c.body && p.kind === 'openrouter') db.run('UPDATE providers SET free=? WHERE id=?', c.body.free === false ? 0 : 1, p.id); db.log(c.user.name, 'Provider changed', `${p.name}: ${JSON.stringify(c.body).slice(0, 80)}`); return { ok: true }; });
  own('POST', '/api/providers/:id/key', async (c) => { const p = providers.get(c.at.id), k = str(c.body.key, 500); if (p.kind === 'ollama') throw new No(400, 'Ollama needs no key.'); if (!k || /\s/.test(k)) throw new No(400, 'Paste the key first.'); const r = await providers.test(p, k); await secrets.set(p.id, k); app.proxy.rest.clear(); db.run("UPDATE providers SET state='on' WHERE id=?", p.id); providers.lists.delete(p.id); db.log(c.user.name, 'Provider key saved', p.name); return { ok: true, ...r }; });
  own('POST', '/api/providers/:id/test', async (c) => { const p = providers.get(c.at.id), k = await secrets.load(p.id); if (k === 'moved') throw new No(400, 'This key was saved on another PC. Enter it again.'); if (!k) throw new No(400, 'No key is saved yet.'); return { ok: true, ...(await providers.test(p, k)) }; });
  own('DELETE', '/api/providers/:id/key', (c) => { const p = providers.get(c.at.id); secrets.remove(p.id); if (p.kind === 'openrouter') db.run("UPDATE providers SET state='off' WHERE id=?", p.id); db.log(c.user.name, 'Provider key removed', p.name); return { ok: true }; });
  own('POST', '/api/providers', async (c) => {
    const name = str(c.body.name, 40), id = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), k = str(c.body.key, 500); let u; try { u = new URL(str(c.body.url, 300)); } catch { throw new No(400, 'The address is not valid. It looks like https://…/v1.'); }
    if (!id || ['ollama', 'openrouter', 'local', 'free'].includes(id) || db.one('SELECT 1 x FROM providers WHERE id=?', id)) throw new No(400, 'Choose another name.');
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(u.hostname))) throw new No(400, 'The address must begin with https.');
    if (u.username || u.password || u.search) throw new No(400, 'Give only the address, and the key in its own field.');
    const p = { id, name, kind: 'openai', url: u.href.replace(/\/+$/, '') }; await providers.test(p, k); db.run("INSERT INTO providers(id,name,kind,url,state,free) VALUES(?,?,'openai',?,'on',0)", id, name, p.url); if (k) await secrets.set(id, k); db.log(c.user.name, 'Provider added', name); return { ok: true, id };
  });
  own('DELETE', '/api/providers/:id', (c) => { const p = providers.get(c.at.id); if (p.kind !== 'openai') throw new No(400, 'This one is built in. Switch it off instead.'); db.run('DELETE FROM providers WHERE id=?', p.id); secrets.remove(p.id); db.log(c.user.name, 'Provider deleted', p.name); return { ok: true }; });
  own('GET', '/api/offers/:id', async (c) => { const p = providers.get(c.at.id), pick = new Set(providers.picks(p)); let l; try { l = await providers.offers(p, c.url.searchParams.has('fresh')); } catch (e) { throw e instanceof No ? e : new No(502, p.kind === 'ollama' ? ollama.why || 'Ollama is not running.' : `${p.name} cannot be reached. Is the internet there?`); } const seen = new Set(l.map((m) => m.model)); return { models: [...l.filter((m) => p.kind !== 'openrouter' || !p.free || m.free).map((m) => ({ ...m, id: providers.id(p, m.model), on: p.kind === 'ollama' || pick.has(m.model) })), ...(p.kind === 'ollama' ? [] : [...pick].filter((m) => !seen.has(m)).map((m) => ({ model: m, id: providers.id(p, m), on: true, gone: true })))] }; });
  own('POST', '/api/picks', (c) => { const p = providers.get(str(c.body.provider)), m = str(c.body.model, 200); if (p.kind === 'ollama' || !m) throw new No(400, 'This is not needed here.'); if (c.body.on) db.run('INSERT OR IGNORE INTO picks VALUES(?,?)', p.id, m); else db.run('DELETE FROM picks WHERE provider=? AND model=?', p.id, m); return { ok: true }; });
  /** Every free model of OpenRouter at once. */
  own('POST', '/api/picks/free', async () => { const p = providers.get('openrouter'), l = (await providers.offers(p, true)).filter((m) => m.free); db.tx(() => { for (const m of l) db.run('INSERT OR IGNORE INTO picks VALUES(?,?)', p.id, m.model); }); return { n: l.length }; });
  own('GET', '/api/own', () => ({ models: db.all('SELECT * FROM models ORDER BY name').map((m) => ({ ...m, users: json(m.users) })) }));
  const model = (c, old) => {
    const name = str(c.body.name, 40).toLowerCase(), p = providers.get(str(c.body.provider)), m = str(c.body.model, 200), users = Array.isArray(c.body.users) && c.body.users.length ? JSON.stringify(c.body.users.map(Number).filter(Number.isInteger)) : null;
    if (!/^[a-z0-9][a-z0-9._-]{1,38}$/.test(name)) throw new No(400, 'The name needs 2 to 39 small letters, numbers or -.'); if (!m) throw new No(400, 'Choose the model of the provider.');
    if (name !== old && db.one('SELECT 1 x FROM models WHERE name=?', name)) throw new No(409, 'This name is taken.');
    db.tx(() => { if (old) db.run('DELETE FROM models WHERE name=?', old); db.run('INSERT INTO models(name,provider,model,instructions,users,state) VALUES(?,?,?,?,?,?)', name, p.id, m, str(c.body.instructions, 4000), users, c.body.state === 'off' ? 'off' : 'on'); if (p.kind !== 'ollama') db.run('INSERT OR IGNORE INTO picks VALUES(?,?)', p.id, m); });
    db.log(c.user.name, old ? 'Model changed' : 'Model made', name); return { ok: true, name };
  };
  own('POST', '/api/own', (c) => model(c));
  own('PATCH', '/api/own/:name', (c) => { if (!db.one('SELECT 1 x FROM models WHERE name=?', c.at.name)) throw new No(404, 'This model does not exist.'); return model(c, c.at.name); });
  own('DELETE', '/api/own/:name', (c) => { db.run('DELETE FROM models WHERE name=?', c.at.name); db.log(c.user.name, 'Model deleted', c.at.name); return { ok: true }; });

  const pull = () => { const p = ollama.pull; return p ? { name: p.name, text: p.text, part: p.part, got: p.got, total: p.total, done: p.done, ok: p.ok } : null; };
  own('GET', '/api/local', async () => { const p = pc(), have = await ollama.models().catch(() => null), gb = p.gpu?.gb ?? 0; return { pc: p, folder: ollama.folder, free: freeDisk(ollama.folder), running: have !== null, why: ollama.why, models: have ?? [], found: found(ollama.folder), loaded: await ollama.loaded(), pull: pull(), advice: ADVICE.map((a) => ({ ...a, fits: gb ? a.need <= gb : a.gb <= p.ram / 4, big: fits(a.gb * 1e9, p) === 'big', have: !!have?.some((m) => m.model === a.name) })) }; });
  const lib = new Library(app.net); let what; const laptop = () => (what ??= pc());
  own('GET', '/api/library', async () => { const [models, have] = await Promise.all([lib.list(), ollama.models().catch(() => null)]); return { models, makers: MAKERS, folder: ollama.folder, free: freeDisk(ollama.folder), running: have !== null, why: ollama.why, have: (have ?? []).map((m) => m.model), pull: pull() }; });
  own('GET', '/api/library/one', async (c) => ({ versions: (await lib.one(c.url.searchParams.get('name') ?? '')).map(({ tag, size, window, pieces }) => ({ tag, size, window, pieces, fit: fits(size, laptop()) })) }));
  own('GET', '/api/pull', () => ({ pull: pull() }));
  own('POST', '/api/pull', async (c) => { await ollama.get(c.body.name); db.log(c.user.name, 'Model download started', str(c.body.name)); return { pull: pull() }; });
  own('GET', '/api/byhand', (c) => byHand(c.url.searchParams.get('name'), ollama.folder));
  own('POST', '/api/pull/stop', () => { ollama.pull?.stop(); return { ok: true }; });
  own('POST', '/api/local/delete', async (c) => { const n = str(c.body.name); await ollama.remove(n); db.log(c.user.name, 'Model deleted from the disk', n); return { ok: true }; });
  own('POST', '/api/pick', (c) => (c.local ? pick(app.root, str(c.body.start, 400), c.body.what) : process.platform === 'win32' && !app.https ? { far: true } : { none: true }));
  own('GET', '/api/folders', (c) => folders(c.url.searchParams.get('at') ?? ''));
  own('POST', '/api/folders', (c) => { const n = str(c.body.name, 80), at = path.resolve(str(c.body.at, 400)); if (!n || /[<>:"/\\|?*]|^\.+$/.test(n)) throw new No(400, 'This name is not possible for a folder.'); const p = path.join(at, n); try { fs.mkdirSync(p); } catch { throw new No(400, 'The folder could not be made.'); } return folders(p); });
  own('GET', '/api/settings', () => ({ settings: db.settings, exe: ollama.exe, folder: ollama.folder, free: freeDisk(ollama.folder), port: app.port, pc: pc(), ...urls(), backups: app.backups, version: app.version }));
  own('PATCH', '/api/settings', async (c) => {
    const b = c.body, s = {}, was = db.settings;
    if ('use' in b) { if (!['both', 'ai', 'drives'].includes(b.use)) throw new No(400, 'Choose both, ai or drives.'); if (b.use === 'drives' && files.why) throw new No(400, files.why); s.use = b.use; }
    if ('signup' in b) s.signup = b.signup === true; if ('newDevices' in b) s.newDevices = b.newDevices === 'ask' ? 'ask' : 'allow'; if ('think' in b) s.think = b.think === true;
    if ('model' in b) { const m = str(b.model, 250); if (m) providers.find(m, c.user, null); s.model = m; } if (Array.isArray(b.hidden)) s.hidden = [...new Set(b.hidden.map((x) => str(x, 250)).filter((x) => x.startsWith('local/')))].slice(0, 200);
    if ('switchOn' in b) s.switchOn = b.switchOn === true; if (Array.isArray(b.switchTo)) s.switchTo = b.switchTo.map((x) => str(x, 250)).filter(Boolean).slice(0, 100);
    if ('keysEach' in b) s.keysEach = Math.min(1000, Math.max(1, Number(b.keysEach) || 20));
    if ('limits' in b) s.limits = { ...Object.fromEntries(Object.keys(LIMITS).map((k) => [k, null])), ...readLimits(b.limits) };
    if ('window' in b) s.window = Math.min(262144, Math.max(2048, Number(b.window) || 16384));
    if ('keep' in b) s.keep = ['5m', '30m', '2h', '-1'].includes(b.keep) ? b.keep : '30m';
    if ('address' in b) { const a = str(b.address, 200); if (a) { let u; try { u = new URL(a); } catch { throw new No(400, 'The address is not valid.'); } s.address = u.origin; } else s.address = ''; }
    if ('ollamaModels' in b) { const f = str(b.ollamaModels, 400); if (f && (!path.isAbsolute(f) || !fs.existsSync(f))) throw new No(400, 'This model folder does not exist.'); s.ollamaModels = f; }
    if ('ollamaExe' in b) { const f = str(b.ollamaExe, 400); if (f && (!/(^|[\\/])ollama(\.exe)?$/i.test(f) || !path.isAbsolute(f) || !fs.existsSync(f))) throw new No(400, 'Choose the program ollama.exe.'); s.ollamaExe = f; }
    if (('ollamaModels' in s || 'ollamaExe' in s || s.use === 'drives') && ollama.pull && !ollama.pull.done) throw new No(409, 'A model is being downloaded. Wait, or stop it first.');
    db.setting(s); db.log(c.user.name, 'Settings changed', s.use ? `Home AI is used for: ${{ both: 'AI and drives', ai: 'only the AI', drives: 'only the drives' }[s.use]}` : Object.keys(s).join(', '));
    if (s.use === 'drives' && was.use !== 'drives') app.endAi();
    if (['ollamaModels', 'ollamaExe', 'window', 'keep'].some((k) => k in s && s[k] !== was[k]) || (s.use ?? was.use) === 'drives' !== (was.use === 'drives')) await ollama.again();
    return { ok: true, why: ollama.why };
  });
  /** Back to how Home AI came. The model folder and the program stay with “all”, so nobody loses their models by this. */
  const GROUPS = { use: ['use'], ollama: ['window', 'keep', 'think'], graphics: ['graphics'], accounts: ['signup', 'keysEach'], devices: ['newDevices'], limits: ['limits'], address: ['address'], models: ['model', 'hidden', 'switchOn', 'switchTo'], drives: ['files'], places: ['ollamaModels', 'ollamaExe'] };
  own('POST', '/api/settings/reset', async (c) => {
    const g = str(c.body.what, 20), l = g === 'all' ? Object.keys(GROUPS).filter((x) => x !== 'places') : Object.hasOwn(GROUPS, g) ? [g] : null; if (!l) throw new No(400, 'This cannot be set back.'); const was = db.settings, notes = [];
    if (ollama.pull && !ollama.pull.done && l.some((x) => ['ollama', 'graphics', 'places'].includes(x))) throw new No(409, 'A model is being downloaded. Wait, or stop it first.');
    if (g === 'all' && was.strict.on) notes.push(...(await app.strict.off(c.local, c.user.name)).notes); db.unset(l.flatMap((x) => GROUPS[x])); if (l.includes('drives')) files.lock(db); db.log(c.user.name, 'Settings back to default', g === 'all' ? 'everything' : g);
    const now = db.settings; if (['ollamaModels', 'ollamaExe', 'window', 'keep', 'graphics'].some((k) => now[k] !== was[k]) || (was.use === 'drives' && now.use !== 'drives')) await ollama.again(); return { ok: true, why: ollama.why, notes };
  });
  own('POST', '/api/ollama/again', async () => { await ollama.again(); return { ok: !ollama.why, why: ollama.why }; });
  app.chats.routes({ on, disk, app }); app.plugins.routes({ on, again });
  return routes;
}
