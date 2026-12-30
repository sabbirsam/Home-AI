import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { day, json, rand } from './util.js';

const TABLES = `
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL, role TEXT NOT NULL, state TEXT NOT NULL, made INTEGER NOT NULL, seen INTEGER, limits TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, made INTEGER NOT NULL, seen INTEGER NOT NULL, until INTEGER NOT NULL, agent TEXT, ip TEXT);
CREATE TABLE IF NOT EXISTS links(hash TEXT PRIMARY KEY, kind TEXT NOT NULL, user INTEGER REFERENCES users(id) ON DELETE CASCADE, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS keys(id TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, hash TEXT NOT NULL, tail TEXT NOT NULL, state TEXT NOT NULL, ends INTEGER, made INTEGER NOT NULL, used INTEGER, providers TEXT, models TEXT, limits TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS providers(id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, url TEXT, state TEXT NOT NULL, free INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS picks(provider TEXT NOT NULL REFERENCES providers(id) ON DELETE CASCADE, model TEXT NOT NULL, PRIMARY KEY(provider, model));
CREATE TABLE IF NOT EXISTS models(name TEXT PRIMARY KEY, provider TEXT NOT NULL REFERENCES providers(id) ON DELETE CASCADE, model TEXT NOT NULL, instructions TEXT NOT NULL DEFAULT '', users TEXT, state TEXT NOT NULL DEFAULT 'on');
CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, user INTEGER NOT NULL, key TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, tin INTEGER NOT NULL, tout INTEGER NOT NULL, about INTEGER NOT NULL, ms INTEGER NOT NULL, result TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS days(day TEXT NOT NULL, user INTEGER NOT NULL, key TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, net INTEGER NOT NULL, n INTEGER NOT NULL, tin INTEGER NOT NULL, tout INTEGER NOT NULL, PRIMARY KEY(day, user, key, provider, model));
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY, ip TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT '', first INTEGER NOT NULL, seen INTEGER NOT NULL, state TEXT NOT NULL, rights TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS devuse(day TEXT NOT NULL, dev TEXT NOT NULL, what TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, tokens INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(day, dev, what, who));
CREATE INDEX IF NOT EXISTS days_key ON days(key, day);
CREATE INDEX IF NOT EXISTS days_user ON days(user, day);`;

export const START = { use: 'both', signup: true, keysEach: 20, limits: { minute: 20, day: 500, tokensDay: 200000, tokensMonth: null, netDay: 20, once: 2 }, window: 16384, keep: '30m', think: false, ollamaExe: '', ollamaModels: '', hosts: [], address: '', newDevices: 'allow', switchOn: true, switchTo: [], graphics: 'auto', model: '', hidden: [], strict: { on: false, names: [], services: [], plan: '' } };

export class Db {
  constructor(dir) {
    this.dir = dir; fs.mkdirSync(dir, { recursive: true });
    this.d = new DatabaseSync(path.join(dir, 'home-ai.db'));
    try { this.d.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;'); this.d.exec(TABLES); } catch (e) { this.d.close(); throw e; } // a broken file is not held open, so it can be put aside
    if (!this.d.prepare('PRAGMA table_info(sessions)').all().some((c) => c.name === 'drives')) this.d.exec('ALTER TABLE sessions ADD COLUMN drives INTEGER NOT NULL DEFAULT 0');
    if (!this.d.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'files')) this.d.exec("ALTER TABLE users ADD COLUMN files TEXT NOT NULL DEFAULT ''");
    if (!this.d.prepare('PRAGMA table_info(keys)').all().some((c) => c.name === 'conns')) this.d.exec('ALTER TABLE keys ADD COLUMN conns INTEGER NOT NULL DEFAULT 0');
    if (!this.d.prepare('PRAGMA table_info(keys)').all().some((c) => c.name === 'laptop')) this.d.exec("ALTER TABLE keys ADD COLUMN laptop TEXT NOT NULL DEFAULT ''");
    this.cache = new Map();
    if (!this.meta('server')) this.put('server', rand(9));
    const p = this.d.prepare('INSERT OR IGNORE INTO providers(id,name,kind,url,state,free) VALUES(?,?,?,?,?,1)');
    p.run('ollama', 'Ollama', 'ollama', null, 'on'); p.run('openrouter', 'OpenRouter', 'openrouter', 'https://openrouter.ai/api/v1', 'off'); // both stand alone: this one begins when he enters its key
    if (!this.meta('picked')) { for (const m of ['openrouter/free', 'google/gemma-4-31b-it:free']) this.run('INSERT OR IGNORE INTO picks VALUES(?,?)', 'openrouter', m); this.put('picked', '1'); }
  }
  q(sql) { let s = this.cache.get(sql); if (!s) this.cache.set(sql, (s = this.d.prepare(sql))); return s; }
  one(sql, ...a) { return this.q(sql).get(...a); }
  all(sql, ...a) { return this.q(sql).all(...a); }
  run(sql, ...a) { return this.q(sql).run(...a); }
  tx(f) { this.d.exec('BEGIN IMMEDIATE'); try { const r = f(); this.d.exec('COMMIT'); return r; } catch (e) { this.d.exec('ROLLBACK'); throw e; } }
  meta(k) { return this.one('SELECT v FROM meta WHERE k=?', k)?.v ?? null; }
  put(k, v) { this.run('INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, String(v)); }
  get settings() { const s = json(this.meta('settings') ?? '{}', {}); return { ...START, ...s, limits: { ...START.limits, ...s.limits } }; }
  setting(part) { this.put('settings', JSON.stringify({ ...this.settings, ...part })); }
  /** These settings go back to START. */
  unset(keys) { const s = json(this.meta('settings') ?? '{}', {}); for (const k of keys) delete s[k]; this.put('settings', JSON.stringify(s)); }
  log(who, what, detail = '') { this.run('INSERT INTO history(at,who,what,detail) VALUES(?,?,?,?)', Date.now(), who, what, String(detail).slice(0, 300)); this.ring?.('log'); }

  /** One request that reached a model. Only numbers, never the text. */
  count(r) {
    this.tx(() => {
      this.run('INSERT INTO requests(at,user,key,provider,model,tin,tout,about,ms,result) VALUES(?,?,?,?,?,?,?,?,?,?)', Date.now(), r.user, r.key, r.provider, r.model, r.tin, r.tout, r.about ? 1 : 0, r.ms, r.result);
      this.run('INSERT INTO days VALUES(?,?,?,?,?,?,1,?,?) ON CONFLICT(day,user,key,provider,model) DO UPDATE SET n=n+1, tin=tin+excluded.tin, tout=tout+excluded.tout', day(), r.user, r.key, r.provider, r.model, r.net ? 1 : 0, r.tin, r.tout);
      if (r.key !== 'chat') this.run('UPDATE keys SET used=? WHERE id=?', Date.now(), r.key);
    }); this.ring?.('use', r.user);
  }
  /** What a user, or one key, used today and this month. */
  used(what, id) {
    const col = what === 'key' ? 'key' : 'user', t = day(), z = (x) => x ?? 0;
    const d = this.one(`SELECT sum(n) n, sum(tin+tout) t, sum(CASE WHEN net=1 THEN n ELSE 0 END) net FROM days WHERE ${col}=? AND day=?`, id, t), m = this.one(`SELECT sum(tin+tout) t, sum(n) n FROM days WHERE ${col}=? AND day>=?`, id, t.slice(0, 8) + '01');
    return { day: z(d.n), tokensDay: z(d.t), netDay: z(d.net), tokensMonth: z(m.t), month: z(m.n) };
  }
  /** Old single requests go, the sums of each day stay. */
  tidy() { this.run('DELETE FROM devuse WHERE at<?', Date.now() - 90 * 864e5); this.run('DELETE FROM requests WHERE at<?', Date.now() - 90 * 864e5); this.run('DELETE FROM sessions WHERE until<?', Date.now()); this.run('DELETE FROM links WHERE until<?', Date.now()); this.run('DELETE FROM history WHERE at<?', Date.now() - 365 * 864e5); }
  /** A whole copy each day, the last seven stay. */
  backup(dir) {
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `home-ai-${day()}.db`); if (fs.existsSync(f)) return null;
    this.d.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
    for (const old of fs.readdirSync(dir).filter((x) => /^home-ai-\d{4}-\d\d-\d\d\.db$/.test(x)).sort().slice(0, -7)) fs.unlinkSync(path.join(dir, old));
    return f;
  }
  close() { this.cache.clear(); this.d.close(); }
}
