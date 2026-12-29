/** The drives of this laptop, for the owner, from any device. Off until the owner switches it on. For each drive: off, read, or read and write.
 *  Every path is made real first, so no shortcut or odd name leads out of what is allowed. The data of Home AI itself is never shown.
 *  Writing only ever adds: nothing here deletes a file or puts one over another. */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { No, rand } from './util.js';
const w = path.win32, fsp = fs.promises, RANK = { off: 0, read: 1, write: 2 }, least = (...l) => l.reduce((a, b) => (RANK[b] < RANK[a] ? b : a));
export const START = { on: false, mode: 'read', drives: {}, usb: 'read' };
/** Shown in the browser. Everything else is only downloaded, so a page from the disk can never act as our website. */
const VIEW = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4' }, TEXT = /^(txt|md|log|csv|json|xml|ini|yml|yaml|js|ts|css|html?|php|py|java|c|cpp|cs|sql|sh|bat|cmd|ps1|conf|srt)$/i;
const DISKS = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; @(Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,DriveType,VolumeName) | ConvertTo-Json -Compress";
const disks = () => new Promise((ok) => { execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', DISKS], { windowsHide: true, timeout: 20_000 }, (e, out) => { try { ok([JSON.parse(out)].flat()); } catch { ok([]); } }); });
const plain = (e, what = 'This') => (e instanceof No ? e : new No({ ENOENT: 404, EEXIST: 409, ENOSPC: 507 }[e.code] ?? 403, { ENOENT: `${what} is not there any more.`, EEXIST: 'Something with this name is there already.', ENOSPC: 'The drive is full.', EBUSY: `${what} is open in a program on the laptop.`, EPERM: `Windows does not allow this for ${what === 'This' ? 'this' : what}.`, EACCES: `Windows does not allow this for ${what === 'This' ? 'this' : what}.`, EROFS: 'This drive can only be read.' }[e.code] ?? 'It did not work.'));
const BAD = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export class Files {
  /** o: db, own (folders never shown), off (why it cannot be used here), disks (for tests). */
  constructor(o) { this.o = o; this.known = { key: '', list: [] }; this.cap = 'write'; }
  /** The same, for a device that may do less. */
  as(cap) { const f = Object.create(this); f.cap = cap; return f; }
  get set() { return { ...START, ...this.o.db.settings.files }; }
  get why() { return this.o.off || (process.platform === 'win32' ? '' : 'This works only on Windows.'); }
  /** All drives that are there now, also a pen drive that was just put in. */
  async disks() {
    if (this.o.disks) return this.o.disks();
    const k = this.known, now = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter((l) => fs.existsSync(l + ':\\')), key = now.join('');
    if (key !== k.key) { const j = await disks(); k.list = now.map((l) => { const x = j.find((d) => d.DeviceID === l + ':'); return { id: l, name: x?.VolumeName || '', kind: { 2: 'usb', 4: 'net', 5: 'cd' }[x?.DriveType] ?? 'disk' }; }); k.key = key; }
    return k.list;
  }
  right(d) { const s = this.set; if (!s.on || this.why) return 'off'; return least(this.cap, s.mode, d.kind === 'usb' ? s.usb : s.drives[d.id] ?? (d.kind === 'net' ? 'off' : s.mode), d.kind === 'cd' ? 'read' : 'write'); }
  async drives() { return Promise.all((await this.disks()).map(async (d) => { let size = null, free = null; try { const s = await fsp.statfs(d.id + ':\\'); size = s.blocks * s.bsize; free = s.bavail * s.bsize; } catch { /* no disc inside */ } return { ...d, size, free, right: this.right(d) }; })); }

  // ---- the password is asked once on each device, and holds until that device is signed out
  unlock(db, session) { db.run('UPDATE sessions SET drives=1 WHERE hash=?', session); }
  open(db, session) { return db.one('SELECT drives FROM sessions WHERE hash=?', session)?.drives === 1; }
  lock(db) { db.run('UPDATE sessions SET drives=0'); }

  /** Inside the data of Home AI. */
  ours(p) { return (this.o.own ?? []).some((o) => { const r = w.relative(o.toLowerCase(), p.toLowerCase()); return r === '' || (!r.startsWith('..') && !w.isAbsolute(r)); }); }
  /** The data of Home AI lies somewhere in it. */
  holds(p) { return (this.o.own ?? []).some((o) => (o.toLowerCase() + '\\').startsWith((p.length > 3 ? p + '\\' : p).toLowerCase())); }
  /** A real place that may be used. need: read or write. fresh: it need not exist yet, only its folder. */
  async at(raw, need = 'read', fresh = false) {
    if (this.why) throw new No(403, this.why); if (!this.set.on) throw new No(403, 'Access to the drives is switched off. You can switch it on under Settings.');
    const t = String(raw ?? '').replace(/\//g, '\\'); if (!/^[a-z]:\\/i.test(t) || t.slice(2).includes(':') || /[\u0000-\u001f<>"|?*]/.test(t) || t.length > 1000) throw new No(400, 'This path is not valid.');
    let p = w.normalize(t); if (p.length > 3) p = p.replace(/\\+$/, '');
    if (p.split('\\').some((x, n) => n && (/[. ]$/.test(x) || BAD.test(x)))) throw new No(400, 'This name is not possible in Windows.');
    let real; try { real = fresh ? w.join(await fsp.realpath(w.dirname(p)), w.basename(p)) : await fsp.realpath(p); } catch (e) { throw plain(e); }
    for (const x of new Set([p, real])) {
      if (!/^[a-z]:\\/i.test(x)) throw new No(403, 'This leads to another computer.');
      const d = (await this.disks()).find((y) => y.id === x[0].toUpperCase()), r = d ? this.right(d) : 'off';
      if (r === 'off') throw new No(403, d ? `Drive ${d.id}: is switched off here.` : 'This drive is not there any more.'); if (need === 'write' && r !== 'write') throw new No(403, `Drive ${d.id}: can only be read here. The owner can change that under Settings, or for this device under Devices.`);
      if (this.ours(x)) throw new No(403, 'The data of Home AI itself is not shown here.');
    }
    return real;
  }
  name(raw) { const n = String(raw ?? '').normalize('NFC').trim(); if (!n || n.length > 200 || /[<>:"/\\|?*\u0000-\u001f]|[. ]$/.test(n) || BAD.test(n)) throw new No(400, 'This name is not possible in Windows.'); return n; }
  /** A name that is free in this folder: “photo (2).jpg”. */
  free(dir, name) { const x = w.extname(name), s = w.basename(name, x); let q = w.join(dir, name); for (let k = 2; fs.existsSync(q); k++) q = w.join(dir, `${s} (${k})${x}`); return q; }
  async list(raw) {
    const p = await this.at(raw); let l; try { l = await fsp.readdir(p, { withFileTypes: true }); } catch (e) { throw plain(e, 'This folder'); }
    const all = l.filter((f) => !/^(\$Recycle\.Bin|System Volume Information|\$WinREAgent|Recovery)$/i.test(f.name) && !this.ours(w.join(p, f.name)));
    const out = await Promise.all(all.slice(0, 5000).map(async (f) => { const s = await fsp.stat(w.join(p, f.name)).catch(() => null); return { name: f.name, dir: s ? s.isDirectory() : f.isDirectory(), size: s?.isFile() ? s.size : null, at: s ? Math.round(s.mtimeMs) : null, view: this.look(f.name) !== null, ...(s ? {} : { no: true }) }; }));
    return { at: p, up: p.length <= 3 ? null : w.dirname(p), right: this.right((await this.disks()).find((x) => x.id === p[0].toUpperCase())), more: Math.max(0, all.length - 5000), list: out.sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true })) };
  }
  look(name) { const x = w.extname(name).slice(1).toLowerCase(); return VIEW[x] ?? (TEXT.test(x) ? 'text/plain; charset=utf-8' : null); }
  /** A file, also a part of it, so a video can jump. A folder comes as a zip. */
  async send(req, res, raw, view) {
    const p = await this.at(raw), s = await fsp.stat(p).catch((e) => { throw plain(e); }), name = w.basename(p), save = (n) => `attachment; filename="${n.replace(/[^\x20-\x7e]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(n).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}`;
    if (s.isDirectory()) {
      if (p.length <= 3) throw new No(400, 'Choose folders, not the whole drive.'); if (this.holds(p)) throw new No(403, 'Home AI keeps its data in this folder. Open it and choose what you need.');
      const c = spawn(w.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['--format', 'zip', '-cf', '-', '-C', w.dirname(p), './' + name], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); res.on('close', () => c.kill()); c.on('error', () => res.destroy());
      res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': save(name + '.zip'), 'cache-control': 'no-store' }); await pipeline(c.stdout, res).catch(() => {}); return;
    }
    if (!s.isFile()) throw new No(400, 'This cannot be downloaded.');
    const type = view ? this.look(name) : null, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ''); let from = 0, to = s.size - 1, part = false;
    if (m && (m[1] || m[2]) && s.size) { from = m[1] ? Number(m[1]) : Math.max(0, s.size - Number(m[2])); to = m[1] && m[2] ? Math.min(Number(m[2]), to) : to; if (from > to) { res.writeHead(416, { 'content-range': `bytes */${s.size}` }); return void res.end(); } part = true; }
    const h = await fsp.open(p, 'r').catch((e) => { throw plain(e, 'This file'); });
    res.writeHead(part ? 206 : 200, { 'content-type': type ?? 'application/octet-stream', 'content-length': s.size ? to - from + 1 : 0, 'accept-ranges': 'bytes', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'none'", 'content-disposition': type ? 'inline' : save(name), ...(part ? { 'content-range': `bytes ${from}-${to}/${s.size}` } : {}) });
    if (!s.size) { await h.close(); return void res.end(); }
    await pipeline(h.createReadStream({ start: from, end: to }), res).catch(() => {});
  }
  /** Comes in under a name for the time being, so a broken upload never looks like a whole file. A name that is taken gets a number. */
  async take(req, dir, rawName) {
    const d = await this.at(dir, 'write'), name = this.name(rawName), big = Number(req.headers['content-length']) || 0; await this.at(w.join(d, name), 'write', true);
    const s = await fsp.statfs(d); if (big > s.bavail * s.bsize) throw new No(507, 'There is not enough space on this drive.');
    const t = w.join(d, `.${rand(6)}.uploading`); let mine = false; try { const f = await fsp.open(t, 'wx'); mine = true; await pipeline(req, f.createWriteStream()); const n = (await fsp.stat(t)).size; if (big && n !== big) throw new No(400, 'The upload broke off.'); const q = this.free(d, name); await fsp.rename(t, q); mine = false; return { name: w.basename(q), size: n, path: q }; } catch (e) { throw plain(e, name); } finally { if (mine) await fsp.unlink(t).catch(() => {}); }
  }
  async act(b) {
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 500);
    try {
      if (b.do === 'mkdir') { const d = await this.at(b.at, 'write'), p = await this.at(w.join(d, this.name(b.name)), 'write', true); await fsp.mkdir(p); return { what: 'Folder made', text: p }; }
      if (b.do === 'rename') { const p = await this.at(items[0], 'write'); if (p.length <= 3 || this.holds(p)) throw new No(403, 'This cannot be renamed here.'); const q = await this.at(w.join(w.dirname(p), this.name(b.name)), 'write', true); if (q.toLowerCase() !== p.toLowerCase() && fs.existsSync(q)) throw new No(409, 'Something with this name is there already.'); await fsp.rename(p, q); return { what: 'Renamed', text: `${p} to ${w.basename(q)}` }; }
      if (b.do === 'copy') {
        if (!items.length) throw new No(400, 'Choose something first.'); const to = await this.at(b.to, 'write'), l = [];
        for (const x of items) { const p = await this.at(x); if (p.length <= 3 || this.holds(p)) throw new No(403, 'Open this and choose the folders and files you need.'); if ((to + '\\').toLowerCase().startsWith((p + '\\').toLowerCase()) && fs.statSync(p).isDirectory()) throw new No(400, 'A folder cannot be copied into itself.'); l.push(p); }
        for (const p of l) await fsp.cp(p, this.free(to, w.basename(p)), { recursive: true, preserveTimestamps: true, errorOnExist: true, force: false }); return { what: 'Copied', text: `${l.length === 1 ? l[0] : `${l.length} things`} to ${to}` };
      }
    } catch (e) { throw plain(e); }
    throw new No(400, 'This is not possible here.');
  }
  /** What the owner chose. Unknown words change nothing. */
  read(b) { const r = (v, or) => (v in RANK ? v : or), s = this.set; return { on: b.on === true, mode: b.mode === 'write' ? 'write' : 'read', usb: r(b.usb, s.usb), drives: Object.fromEntries(Object.entries(b.drives ?? s.drives).filter(([k, v]) => /^[A-Z]$/.test(k) && v in RANK)) }; }
}
