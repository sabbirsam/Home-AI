/** Keys for apps: hai_ID_SECRET. Only the hash is kept. */
import crypto from 'node:crypto';
import { No, json, num, rand, same, sha, str } from './util.js';
export const LIMITS = { minute: 'requests a minute', day: 'requests a day', tokensDay: 'tokens a day', tokensMonth: 'tokens a month', netDay: 'requests to the internet a day', once: 'requests at the same time' };
/** Only known limits. Nothing or empty means: no own limit. */
export function readLimits(raw) { const o = {}; for (const k of Object.keys(LIMITS)) if (raw && k in raw) { const n = num(raw[k], 0, 1e12); if (n !== null) o[k] = n; } return o; }
const lower = (...l) => { const o = {}; for (const k of Object.keys(LIMITS)) { const v = l.map((x) => x?.[k]).filter((x) => typeof x === 'number'); o[k] = v.length ? Math.min(...v) : null; } return o; };

export class Keys {
  constructor(db) { this.db = db; this.minute = new Map(); this.open = new Map(); }
  make(user, o) {
    const name = str(o.name, 40); if (!name) throw new No(400, 'Give the key a name, for example Speakle.');
    const n = this.db.one('SELECT count(*) n FROM keys WHERE user=?', user.id).n, most = this.db.settings.keysEach;
    if (user.role !== 'owner' && n >= most) throw new No(409, `You have ${n} keys. That is the most the owner allows. Delete one first.`);
    const id = crypto.randomBytes(6).toString('hex'), key = `hai_${id}_${rand(32)}`;
    this.db.run('INSERT INTO keys(id,user,name,hash,tail,state,ends,made,providers,models,limits) VALUES(?,?,?,?,?,?,?,?,?,?,?)', id, user.id, name, sha(key), key.slice(-4), 'on', this.ends(o.ends), Date.now(), this.list(o.providers), this.list(o.models), JSON.stringify(readLimits(o.limits)));
    if (o.conns === true) this.db.run('UPDATE keys SET conns=1 WHERE id=?', id); this.db.log(user.name, 'Key made', name);
    return { id, key };
  }
  ends(v) { if (!v) return null; const t = Date.parse(v); if (!(t > 0)) throw new No(400, 'The end date is not valid.'); return /T/.test(v) ? t : t + 864e5 - 1; }
  list(v) { const l = Array.isArray(v) ? v.map((x) => str(x, 200)).filter(Boolean).slice(0, 300) : []; return l.length ? JSON.stringify(l) : null; }
  /** Whose key is it, and may it be used now? */
  find(key) {
    const id = /^hai_([0-9a-f]{12})_[\w-]{40,60}$/.exec(key ?? '')?.[1], k = id && this.db.one('SELECT k.*, u.name uname, u.state ustate, u.role role, u.limits ulimits FROM keys k JOIN users u ON u.id=k.user WHERE k.id=?', id);
    if (!k || !same(sha(key), k.hash)) throw new No(401, 'This key is not known. Look at it again, or make a new one.', { code: 'unknown' });
    return k;
  }
  state(k) { return k.ustate !== 'on' ? 'blocked' : k.ends && k.ends < Date.now() ? 'ended' : k.state; }
  ready(k) { const s = this.state(k); if (s !== 'on') throw new No(403, { paused: 'This key is paused. Switch it on again on the website.', blocked: 'This key is blocked by the owner.', ended: 'The time of this key is over. Make a new one.' }[s], { code: s }); return k; }
  limits(k) { return lower(json(k.limits, {}), this.ofUser(k)); }
  ofUser(u) { const own = json(u.ulimits ?? u.limits, {}), all = this.db.settings.limits; return u.role === 'owner' && !Object.keys(own).length ? lower({ once: 4 }) : Object.fromEntries(Object.keys(LIMITS).map((x) => [x, x in own ? own[x] : all[x]])); }
  /** Throws when a limit is reached. `who`: a key, or the user in the chat of the website. */
  allow(key, user, net) {
    const sets = [...(key ? [['key', key.id, json(key.limits, {}), 'this key']] : []), ['user', user.id, this.ofUser(user), key ? 'your account' : 'your account']], now = Date.now();
    for (const [what, id, l, whose] of sets) {
      const u = this.db.used(what, id), tag = `${what} ${id}`, busy = this.open.get(tag) ?? 0, last = (this.minute.get(tag) ?? []).filter((t) => now - t < 6e4), no = (k, more) => { throw new No(429, `The limit of ${whose} is used up: ${l[k].toLocaleString('en-US')} ${LIMITS[k]}. ${more}`, { code: 'limit', limit: k, wait: k === 'minute' || k === 'once' ? 20 : k === 'tokensMonth' ? 86400 : Math.ceil((new Date().setHours(24, 0, 0, 0) - now) / 1000) }); };
      const over = (k, n) => typeof l[k] === 'number' && n >= l[k];
      if (over('once', busy)) no('once', 'Wait until the other answer is done.');
      if (over('minute', last.length)) no('minute', 'Try again in a moment.');
      if (over('day', u.day + busy)) no('day', 'It starts again at midnight.');
      if (over('tokensDay', u.tokensDay)) no('tokensDay', 'It starts again at midnight.');
      if (over('tokensMonth', u.tokensMonth)) no('tokensMonth', 'It starts again next month.');
      if (net && over('netDay', u.netDay)) no('netDay', 'Models at home still work. It starts again at midnight.');
    }
    const tags = sets.map(([w, id]) => `${w} ${id}`);
    for (const t of tags) { this.open.set(t, (this.open.get(t) ?? 0) + 1); this.minute.set(t, [...(this.minute.get(t) ?? []).filter((x) => now - x < 6e4), now]); }
    let done = false; return () => { if (done) return; done = true; for (const t of tags) { const n = this.open.get(t) - 1; if (n > 0) this.open.set(t, n); else this.open.delete(t); } };
  }
  /** What a key may still do today. */
  about(k) {
    const l = this.limits(k), a = this.db.used('key', k.id), u = this.db.used('user', k.user), own = json(k.limits, {}), all = this.ofUser(k), left = {};
    for (const x of ['day', 'tokensDay', 'tokensMonth', 'netDay']) { const v = [typeof own[x] === 'number' ? own[x] - a[x] : null, typeof all[x] === 'number' ? all[x] - u[x] : null].filter((y) => y !== null); left[x] = v.length ? Math.max(0, Math.min(...v)) : null; }
    return { name: k.name, state: this.state(k), connectors: !!k.conns, laptop: k.role === 'owner' ? k.laptop : '', ends: k.ends, limits: { requests_minute: l.minute, requests_day: l.day, tokens_day: l.tokensDay, tokens_month: l.tokensMonth, internet_day: l.netDay }, left: { requests_day: left.day, tokens_day: left.tokensDay, tokens_month: left.tokensMonth, internet_day: left.netDay } };
  }
}
