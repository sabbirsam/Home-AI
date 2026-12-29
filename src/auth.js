/** Accounts: a name and a password. Sessions, invitations, and a brake for people who guess. */
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { No, rand, same, sha, str } from './util.js';
const scrypt = promisify(crypto.scrypt), COST = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
export async function hashPass(p) { const salt = crypto.randomBytes(16); return `${salt.toString('base64')}$${(await scrypt(p.normalize('NFC'), salt, 32, COST)).toString('base64')}`; }
export async function checkPass(p, saved) { const [s, h] = saved.split('$'); return same((await scrypt(String(p).normalize('NFC'), Buffer.from(s, 'base64'), 32, COST)).toString('base64'), h); }
const NAME = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ._-]{1,28}[\p{L}\p{M}\p{N}]$/u, STAY = 365 * 864e5, SHORT = 12 * 36e5;

/** Counts wrong tries. Five: wait half a minute. Ten: a quarter of an hour. */
export class Brake {
  constructor(now = Date.now) { this.now = now; this.m = new Map(); }
  check(...ids) { for (const id of ids) { const x = this.m.get(id), left = x ? x.until - this.now() : 0; if (left > 0) throw new No(429, `Too many wrong tries. Wait ${left > 90_000 ? `${Math.ceil(left / 60_000)} minutes` : `${Math.ceil(left / 1000)} seconds`}.`, { wait: Math.ceil(left / 1000) }); } }
  wrong(...ids) { for (const id of ids) { const o = this.m.get(id), x = o && this.now() - o.at < 9e5 ? o : { n: 0 }; x.n++; x.at = this.now(); x.until = x.n >= 10 ? x.at + 9e5 : x.n >= 5 ? x.at + 3e4 : 0; this.m.set(id, x); } if (this.m.size > 5000) for (const [k, v] of this.m) if (this.now() - v.at > 9e5) this.m.delete(k); }
  good(...ids) { ids.forEach((i) => this.m.delete(i)); }
}

export class Accounts {
  constructor(db, now) { this.db = db; this.brake = new Brake(now); this.nobody = hashPass(rand()); }
  /** Once connected it stays so: each visit begins the year anew. */ stay = STAY;
  get empty() { return !this.db.one("SELECT 1 x FROM users WHERE role='owner'"); }
  name(raw) { const n = str(raw, 40).replace(/\s+/g, ' '); if (!NAME.test(n)) throw new No(400, 'The name needs 3 to 30 letters or numbers.'); return n; }
  pass(raw) { const p = typeof raw === 'string' ? raw : ''; if (p.length < 6) throw new No(400, 'The password needs at least 6 characters.'); if (p.length > 200) throw new No(400, 'The password is too long.'); return p; }
  async add(rawName, rawPass, role, state) {
    const name = this.name(rawName), pass = await hashPass(this.pass(rawPass));
    if (role === 'owner' && !this.empty) throw new No(409, 'There is an owner already.');
    if (this.db.one('SELECT 1 x FROM users WHERE name=?', name)) throw new No(409, 'This name is taken. Choose another one.');
    const id = Number(this.db.run('INSERT INTO users(name,pass,role,state,made) VALUES(?,?,?,?,?)', name, pass, role, state, Date.now()).lastInsertRowid);
    this.db.log(name, role === 'owner' ? 'Owner account made' : 'Account made', state === 'wait' ? 'waits for the owner' : '');
    return this.db.one('SELECT * FROM users WHERE id=?', id);
  }
  async signIn(rawName, pass, ip) {
    const name = str(rawName, 40).replace(/\s+/g, ' '), ids = [`ip ${ip}`, `name ${name.toLowerCase()}`];
    this.brake.check(...ids);
    const u = this.db.one('SELECT * FROM users WHERE name=?', name), ok = await checkPass(pass ?? '', u?.pass ?? (await this.nobody));
    if (!u || !ok) { this.brake.wrong(...ids); throw new No(401, 'The name or the password is wrong.'); }
    this.brake.good(...ids);
    if (u.state === 'wait') throw new No(403, 'Your account waits for the owner. Ask them to approve it.');
    if (u.state !== 'on') throw new No(403, 'Your account is blocked. Ask the owner.');
    return u;
  }
  open(user, stay, agent, ip) { const t = rand(), now = Date.now(), until = now + (stay ? STAY : SHORT); this.db.run('INSERT INTO sessions(hash,user,made,seen,until,agent,ip) VALUES(?,?,?,?,?,?,?)', sha(t), user.id, now, now, until, str(agent, 200), ip); this.db.run('UPDATE users SET seen=? WHERE id=?', now, user.id); this.db.log(user.name, 'Signed in', ip); return { token: t, age: stay ? STAY / 1000 : null }; }
  who(token) {
    if (!token) return null;
    const s = this.db.one('SELECT s.hash h, s.seen s, s.until t, u.* FROM sessions s JOIN users u ON u.id=s.user WHERE s.hash=?', sha(token));
    if (!s || s.t < Date.now() || s.state !== 'on') return null;
    if (Date.now() - s.s > 6e4) { this.db.run('UPDATE sessions SET seen=? WHERE hash=?', Date.now(), s.h); this.db.run('UPDATE users SET seen=? WHERE id=?', Date.now(), s.id); }
    return s;
  }
  close(token) { this.db.run('DELETE FROM sessions WHERE hash=?', sha(token)); }
  async change(user, pass, but = '') { const p = await hashPass(this.pass(pass)); this.db.run('UPDATE users SET pass=? WHERE id=?', p, user.id); this.db.run('DELETE FROM sessions WHERE user=? AND hash<>?', user.id, but); this.db.log(user.name, 'New password'); }
  /** A link that works once: an invitation, or a new password. */
  link(kind, user = null, hours = kind === 'invite' ? 72 : 1) { const t = rand(18); if (user) this.db.run('DELETE FROM links WHERE user=?', user); this.db.run('INSERT INTO links VALUES(?,?,?,?)', sha(t), kind, user, Date.now() + hours * 36e5); return t; }
  take(t, kind) { const l = this.look(t, kind); this.db.run('DELETE FROM links WHERE hash=?', sha(t)); return l; }
  look(t, kind) { const l = t ? this.db.one('SELECT * FROM links WHERE hash=? AND kind=?', sha(String(t)), kind) : null; if (!l || l.until < Date.now()) throw new No(410, 'This link was used already or is too old. Ask the owner for a new one.'); return l; }
}
