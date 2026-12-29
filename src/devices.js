/** Which devices use Home AI, and what each one may do. A device is known by its hardware number (MAC) in the Wi-Fi, else by its address. This laptop itself is never held back. */
import { execFile } from 'node:child_process';
import dgram from 'node:dgram';
import dns from 'node:dns/promises';
import { No, addresses, day, json, str } from './util.js';
const RANK = { off: 0, view: 1, read: 2, write: 3, full: 4 }, ALL = { site: true, ai: true, files: 'full' }, WAIT = 'This device waits for the owner of Home AI. Ask them to allow it under Devices.';
export const rights = (r) => ({ site: r?.site !== false, ai: r?.ai !== false, files: r?.files in RANK ? r.files : 'full' });
/** The neighbours in the network, from Windows. */
export const readArp = (t) => new Map([...String(t).matchAll(/^\s*(\d+\.\d+\.\d+\.\d+)\s+((?:[0-9a-f]{2}[-:]){5}[0-9a-f]{2})\b/gim)].map((m) => [m[1], m[2].toLowerCase().replace(/-/g, ':')]).filter(([ip, mac]) => mac !== 'ff:ff:ff:ff:ff:ff' && !/^01:00:5e/.test(mac) && !/^(22[4-9]|23\d|255)\./.test(ip)));
/** Phones make up a new number for each network, so nobody can follow them. */
export const madeUp = (mac) => /^.[26ae]:/i.test(mac ?? '');
const guess = (a = '') => (/iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) ? 'iPad' : /Android/.test(a) ? (/Mobile/.test(a) ? 'Android phone' : 'Android tablet') : /Windows/.test(a) ? 'Windows PC' : /Mac OS/.test(a) ? 'Mac' : /Linux/.test(a) ? 'Linux PC' : '');

export class Devices {
  constructor(o) { this.o = o; this.db = o.db; this.arp = { at: 0, map: new Map() }; this.hot = new Map(); this.reading = null; }
  neighbours(fresh) {
    if (this.o.arp) return Promise.resolve(this.o.arp()); if (!fresh && Date.now() - this.arp.at < 60_000) return Promise.resolve(this.arp.map);
    return (this.reading ??= new Promise((ok) => { execFile(process.platform === 'win32' ? 'arp.exe' : 'arp', process.platform === 'win32' ? ['-a'] : ['-an'], { windowsHide: true, timeout: 5000 }, (e, out) => { const m = process.platform === 'win32' ? readArp(out) : new Map([...String(out).matchAll(/\((\d+\.\d+\.\d+\.\d+)\) at ((?:[0-9a-f]{1,2}:){5}[0-9a-f]{1,2})/gi)].map((x) => [x[1], x[2].toLowerCase()])); this.arp = { at: Date.now(), map: m }; this.reading = null; ok(m); }); }));
  }
  /** Who is asking? It is written down the first time. */
  async who(ip, agent, local) {
    if (local) return { id: 'here', state: 'on', ...ALL };
    const at = String(ip).replace(/^::ffff:/, ''); let mac = (await this.neighbours()).get(at); if (!mac && Date.now() - this.arp.at > 3000) mac = (await this.neighbours(true)).get(at);
    const id = mac ?? `ip ${at}`, now = Date.now(); let d = this.db.one('SELECT * FROM devices WHERE id=?', id);
    if (!d) { const wait = this.db.settings.newDevices === 'ask'; this.db.run('INSERT INTO devices(id,ip,name,kind,first,seen,state) VALUES(?,?,?,?,?,?,?)', id, at, '', guess(agent), now, now, wait ? 'wait' : 'on'); this.db.log('Home AI', 'New device', `${guess(agent) || 'A device'}, ${at}`); d = this.db.one('SELECT * FROM devices WHERE id=?', id); }
    else if (now - d.seen > 15_000 || d.ip !== at || (!d.kind && guess(agent))) this.db.run('UPDATE devices SET seen=?, ip=?, kind=? WHERE id=?', now, at, d.kind || guess(agent), id);
    return { id, state: d.state, ...rights(json(d.rights, {})) };
  }
  /** Throws when this device may not do that. what: site, ai or files. */
  async allow(c, what) {
    const d = (c.dev ??= await this.who(c.ip, c.req.headers['user-agent'], c.local));
    if (d.state === 'wait') throw new No(403, WAIT, { code: 'device' }); if (d.state !== 'on') throw new No(403, 'This device is blocked by the owner of Home AI.', { code: 'device' });
    if (what === 'site' && !d.site) throw new No(403, 'This device may not use the website of Home AI.', { code: 'device' }); if (what === 'ai' && !d.ai) throw new No(403, 'This device may not use the AI.', { code: 'device' }); if (what === 'files' && d.files === 'off') throw new No(403, 'This device may not open the drives.', { code: 'device' });
    return d;
  }
  /** what: site, ai, files. by: the user, or the name of the key. */
  note(dev, what, by, tokens = 0, n = 1) { if (dev) this.db.run('INSERT INTO devuse VALUES(?,?,?,?,?,?,?) ON CONFLICT(day,dev,what,who) DO UPDATE SET n=n+excluded.n, tokens=tokens+excluded.tokens, at=excluded.at', day(), dev.id, what, str(by, 80), n, tokens, Date.now()); }
  /** Asks every address of the home network quietly, so Windows learns who is there. */
  async look() {
    if (this.o.arp) return; const own = addresses().filter((a) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.ip)).slice(0, 2), s = dgram.createSocket('udp4'); s.on('error', () => {});
    for (const a of own) { const net = a.ip.split('.').slice(0, 3).join('.'); for (let n = 1; n < 255; n++) if (`${net}.${n}` !== a.ip) s.send('', 9, `${net}.${n}`, () => {}); }
    await new Promise((r) => setTimeout(r, 2500)); s.close(); await this.neighbours(true);
  }
  async list(names) {
    const near = await this.neighbours(), own = new Set(addresses().map((a) => a.ip)), t = day(), uses = this.db.all('SELECT * FROM devuse WHERE day>=? ORDER BY at DESC', day(Date.now() - 30 * 864e5)), by = (id) => { const l = uses.filter((u) => u.dev === id), sum = (w, d) => l.filter((u) => u.what === w && (!d || u.day === t)).reduce((n, u) => n + u.n, 0); return { site: sum('site', 1), ai: sum('ai', 1), files: sum('files', 1), tokens: l.filter((u) => u.day === t).reduce((n, u) => n + u.tokens, 0), who: [...new Set(l.map((u) => u.who).filter(Boolean))].slice(0, 6), last: l[0] ? { what: l[0].what, who: l[0].who, at: l[0].at } : null }; };
    const known = this.db.all('SELECT * FROM devices ORDER BY seen DESC').map((d) => ({ id: d.id, ip: d.ip, name: d.name, kind: d.kind, first: d.first, seen: d.seen, state: d.state, rights: rights(json(d.rights, {})), made: madeUp(d.id), now: Date.now() - d.seen < 120_000, use: by(d.id) })), have = new Set(known.flatMap((d) => [d.id, d.ip]));
    const gate = this.gateway ?? '', others = await Promise.all([...near].filter(([ip, mac]) => !have.has(mac) && !have.has(ip) && !own.has(ip)).map(async ([ip, mac]) => ({ ip, mac, made: madeUp(mac), router: ip === gate || /\.1$/.test(ip), host: names ? await Promise.race([dns.reverse(ip).then((x) => x[0] ?? '', () => ''), new Promise((r) => setTimeout(() => r(''), 1200))]) : '' })));
    return { here: { use: by('here') }, known, others: others.sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true })), ask: this.db.settings.newDevices === 'ask' };
  }
}
