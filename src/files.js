/** The drives of this laptop, from any device: for the owner, and for users the owner gave a drive or a folder. Off until the owner switches it on.
 *  Steps: off, view (see and play, no download), read (also download), write (also upload, copy, rename), full (also move and delete).
 *  Every path is made real first, so no shortcut or odd name leads out of what is allowed. The data of Home AI itself is never shown.
 *  Nothing is put over another file, and what is deleted goes into a bin on the same drive for 30 days. System folders cannot be moved or deleted. */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { officeText } from './kit.js';
import { No, rand, sha } from './util.js';
const w = path.win32, fsp = fs.promises, RANK = { off: 0, view: 1, read: 2, write: 3, full: 4 }, least = (...l) => l.reduce((a, b) => (RANK[b] < RANK[a] ? b : a));
const most = (...l) => l.reduce((a, b) => (RANK[b] > RANK[a] ? b : a)), BIN = '$HomeAI.Bin', DAYS = 30, SYSTEM = /^[a-z]:\\(?:(?:windows|program files(?: \(x86\))?|programdata|boot|efi|recovery|system volume information|\$recycle\.bin)(?:\\|$)|users(?:\\[^\\]+)?$)/i;
const inside = (dir, p) => { const a = dir.toLowerCase().replace(/\\$/, ''), b = p.toLowerCase(); return b === a || b.startsWith(a + '\\'); };
/** What a user may do: drives by letter, pen drives, and single folders. */
export const readWho = (b) => { const g = (v) => (v in RANK ? v : 'off'); return { usb: g(b?.usb), drives: Object.fromEntries(Object.entries(b?.drives ?? {}).filter(([k, v]) => /^[A-Z]$/.test(k) && v in RANK && v !== 'off')), folders: (Array.isArray(b?.folders) ? b.folders : []).slice(0, 50).map((f) => ({ path: w.normalize(String(f?.path ?? '').replace(/\//g, '\\')).replace(/(?<!:)\\+$/, ''), right: g(f?.right) })).filter((f) => /^[a-z]:\\/i.test(f.path) && f.right !== 'off') }; };
export const hasAny = (x) => !!x && (x.usb !== 'off' || Object.keys(x.drives).length > 0 || x.folders.length > 0);
export const START = { on: false, mode: 'read', drives: {}, usb: 'read' };
/** Shown in the browser. Everything else is only downloaded, so a page from the disk can never act as our website. */
const VIEW = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', svg: 'image/svg+xml', avif: 'image/avif', ico: 'image/x-icon', m4v: 'video/mp4', mkv: 'video/x-matroska', ogv: 'video/ogg', flac: 'audio/flac', aac: 'audio/aac', opus: 'audio/ogg' }, TEXT = /^(txt|md|log|csv|json|xml|ini|yml|yaml|js|ts|css|html?|php|py|java|c|cpp|cs|sql|sh|bat|cmd|ps1|conf|srt)$/i;
const DISKS = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; @(Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,DriveType,VolumeName) | ConvertTo-Json -Compress";
const disks = () => new Promise((ok) => { execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', DISKS], { windowsHide: true, timeout: 20_000 }, (e, out) => { try { ok([JSON.parse(out)].flat()); } catch { ok([]); } }); });
const plain = (e, what = 'This') => (e instanceof No ? e : new No({ ENOENT: 404, EEXIST: 409, ENOSPC: 507 }[e.code] ?? 403, { ENOENT: `${what} is not there any more.`, EEXIST: 'Something with this name is there already.', ENOSPC: 'The drive is full.', EBUSY: `${what} is open in a program on the laptop.`, EPERM: `Windows does not allow this for ${what === 'This' ? 'this' : what}.`, EACCES: `Windows does not allow this for ${what === 'This' ? 'this' : what}.`, EROFS: 'This drive can only be read.' }[e.code] ?? 'It did not work.'));
const BAD = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export class Files {
  /** o: db, own (folders never shown), off (why it cannot be used here), disks (for tests). */
  constructor(o) { this.o = o; this.known = { key: '', list: [] }; this.cap = 'full'; this.who = null; }
  /** The same, for a device that may do less. */
  as(cap, who = null) { const f = Object.create(this); f.cap = cap; f.who = who; return f; }
  /** Used only for the AI: then the drives are closed everywhere, whatever stands in their own card. */
  get set() { const s = this.o.db.settings; return { ...START, ...s.files, ...(s.use === 'ai' ? { on: false } : {}) }; }
  get why() { return this.o.off || (process.platform === 'win32' ? '' : 'This works only on Windows.'); }
  /** All drives that are there now, also a pen drive that was just put in. */
  async disks() {
    if (this.o.disks) return this.o.disks();
    const k = this.known, now = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter((l) => fs.existsSync(l + ':\\')), key = now.join('');
    if (key !== k.key) { const j = await disks(); k.list = now.map((l) => { const x = j.find((d) => d.DeviceID === l + ':'); return { id: l, name: x?.VolumeName || '', kind: { 2: 'usb', 4: 'net', 5: 'cd' }[x?.DriveType] ?? 'disk' }; }); k.key = key; }
    return k.list;
  }
  /** The most that anybody may do on this drive: Settings. A pen drive with a right of its own keeps that, all others have the one for pen drives. */
  most(d) { const s = this.set; return least(s.mode, s.drives[d.id] ?? (d.kind === 'usb' ? s.usb : d.kind === 'net' ? 'off' : s.mode), d.kind === 'cd' ? 'read' : 'full'); }
  right(d, p) { const s = this.set; if (!s.on || this.why) return 'off'; const own = least(this.cap, this.most(d)); if (!this.who) return own; const x = this.who; return least(own, most(x.drives[d.id] ?? 'off', d.kind === 'usb' ? x.usb : 'off', ...(p ? x.folders.filter((f) => inside(f.path, p)).map((f) => f.right) : []))); }
  /** Folders a user got, with what may be done there now. */
  async shares() { if (!this.who) return []; const l = await this.disks(); return this.who.folders.map((f) => { const d = l.find((x) => x.id === f.path[0].toUpperCase()); return { path: f.path, name: w.basename(f.path) || f.path, right: d ? this.right(d, f.path) : 'off' }; }).filter((f) => f.right !== 'off'); }
  need(have, want) { return RANK[have] >= RANK[want]; }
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
  async at(raw, need = 'view', fresh = false, bin = false) {
    if (this.why) throw new No(403, this.why); if (!this.set.on) throw new No(403, 'Access to the drives is switched off. You can switch it on under Settings.');
    const t = String(raw ?? '').replace(/\//g, '\\'); if (!/^[a-z]:\\/i.test(t) || t.slice(2).includes(':') || /[\u0000-\u001f<>"|?*]/.test(t) || t.length > 1000) throw new No(400, 'This path is not valid.');
    let p = w.normalize(t); if (p.length > 3) p = p.replace(/\\+$/, '');
    if (p.split('\\').some((x, n) => n && (/[. ]$/.test(x) || BAD.test(x)))) throw new No(400, 'This name is not possible in Windows.');
    let real; try { real = fresh ? w.join(await fsp.realpath(w.dirname(p)), w.basename(p)) : await fsp.realpath(p); } catch (e) { throw plain(e); }
    for (const x of new Set([p, real])) {
      if (!/^[a-z]:\\/i.test(x)) throw new No(403, 'This leads to another computer.');
      const d = (await this.disks()).find((y) => y.id === x[0].toUpperCase()), r = d ? this.right(d, x) : 'off';
      if (r === 'off') throw new No(403, d ? (this.who ? 'You may not open this.' : `Drive ${d.id}: is switched off here.`) : 'This drive is not there any more.'); if (!this.need(r, need)) throw new No(403, need === 'full' ? 'Deleting and moving is not allowed here. The owner can change that.' : need === 'write' ? `Drive ${d.id}: can only be read here. The owner can change that under Settings, or for this device under Devices.` : 'You may look at this here, but not download or copy it.'); if (!bin && x.toLowerCase().split('\\').includes(BIN.toLowerCase())) throw new No(403, 'This is the bin. Open it with the button “Bin”.');
      if (this.ours(x)) throw new No(403, 'The data of Home AI itself is not shown here.');
    }
    return real;
  }
  name(raw) { const n = String(raw ?? '').normalize('NFC').trim(); if (!n || n.length > 200 || /[<>:"/\\|?*\u0000-\u001f]|[. ]$/.test(n) || BAD.test(n)) throw new No(400, 'This name is not possible in Windows.'); return n; }
  /** A name that is free in this folder: “photo (2).jpg”. */
  free(dir, name) { const x = w.extname(name), s = w.basename(name, x); let q = w.join(dir, name); for (let k = 2; fs.existsSync(q); k++) q = w.join(dir, `${s} (${k})${x}`); return q; }
  async list(raw) {
    const p = await this.at(raw); let l; try { l = await fsp.readdir(p, { withFileTypes: true }); } catch (e) { throw plain(e, 'This folder'); }
    const all = l.filter((f) => !/^(\$Recycle\.Bin|System Volume Information|\$WinREAgent|Recovery|\$HomeAI\.Bin)$/i.test(f.name) && !this.ours(w.join(p, f.name)));
    const out = await Promise.all(all.slice(0, 5000).map(async (f) => { const s = await fsp.stat(w.join(p, f.name)).catch(() => null); return { name: f.name, dir: s ? s.isDirectory() : f.isDirectory(), size: s?.isFile() ? s.size : null, at: s ? Math.round(s.mtimeMs) : null, view: this.look(f.name) !== null, ...(s ? {} : { no: true }) }; }));
    const dk = (await this.disks()).find((x) => x.id === p[0].toUpperCase()), top = p.length <= 3 || this.right(dk, w.dirname(p)) === 'off'; return { at: p, up: top ? null : w.dirname(p), right: this.right(dk, p), more: Math.max(0, all.length - 5000), list: out.sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true })) };
  }
  look(name) { const x = w.extname(name).slice(1).toLowerCase(); return VIEW[x] ?? (TEXT.test(x) ? 'text/plain; charset=utf-8' : null); }
  /** A file, also a part of it, so a video can jump. A folder comes as a zip. */
  async send(req, res, raw, view) {
    const p = await this.at(raw, view ? 'view' : 'read'), s = await fsp.stat(p).catch((e) => { throw plain(e); }), name = w.basename(p), save = (n) => `attachment; filename="${n.replace(/[^\x20-\x7e]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(n).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}`;
    if (s.isDirectory()) {
      if (p.length <= 3) throw new No(400, 'Choose folders, not the whole drive.'); if (this.holds(p)) throw new No(403, 'Home AI keeps its data in this folder. Open it and choose what you need.');
      const c = spawn(w.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['--format', 'zip', '-cf', '-', '-C', w.dirname(p), './' + name], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); res.on('close', () => c.kill()); c.on('error', () => res.destroy());
      res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': save(name + '.zip'), 'cache-control': 'no-store' }); await pipeline(c.stdout, res).catch(() => {}); return;
    }
    if (!s.isFile()) throw new No(400, 'This cannot be downloaded.');
    const type = view ? this.look(name) : null; if (view && !type) await this.at(raw, 'read'); const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ''); let from = 0, to = s.size - 1, part = false;
    if (m && (m[1] || m[2]) && s.size) { from = m[1] ? Number(m[1]) : Math.max(0, s.size - Number(m[2])); to = m[1] && m[2] ? Math.min(Number(m[2]), to) : to; if (from > to) { res.writeHead(416, { 'content-range': `bytes */${s.size}` }); return void res.end(); } part = true; }
    const h = await fsp.open(p, 'r').catch((e) => { throw plain(e, 'This file'); });
    res.writeHead(part ? 206 : 200, { 'content-type': type ?? 'application/octet-stream', 'content-length': s.size ? to - from + 1 : 0, 'accept-ranges': 'bytes', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'self'", 'content-disposition': type ? 'inline' : save(name), ...(part ? { 'content-range': `bytes ${from}-${to}/${s.size}` } : {}) });
    if (!s.size) { await h.close(); return void res.end(); }
    await pipeline(h.createReadStream({ start: from, end: to }), res).catch(() => {});
  }
  /** hit gets each find at once, so the first ones stand on the page while it still looks. gone() says that nobody waits any more. */
  /** Names in a folder and all folders in it, the newest folders level by level. kind: image, video, audio, doc. */
  async search(raw, words, kind, hit, gone) {
    const s = String(words ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean), K = { image: /\.(png|jpe?g|gif|webp|bmp|heic|svg|avif)$/i, video: /\.(mp4|webm|mov|mkv|avi|m4v|wmv)$/i, audio: /\.(mp3|wav|ogg|m4a|flac|aac|opus|wma)$/i, doc: /\.(pdf|docx?|xlsx?|pptx?|txt|md|csv)$/i }[kind]; if (!s.length && !K) throw new No(400, 'Write what you look for.');
    const start = raw ? [await this.at(raw)] : this.who && this.who.folders.length ? [...(await this.shares()).map((x) => x.path), ...(await this.drives()).filter((d) => d.right !== 'off').map((d) => d.id + ':\\')] : (await this.drives()).filter((d) => d.right !== 'off').map((d) => d.id + ':\\'), out = [], end = Date.now() + 12_000, dk = await this.disks(); let line = start, all = true;
    const full = async ({ p, dir }) => { const st = await fsp.stat(p).catch(() => null); return { path: p, name: w.basename(p), in: w.dirname(p), dir, size: st?.isFile() ? st.size : null, at: st ? Math.round(st.mtimeMs) : null, view: this.look(p) !== null, right: this.right(dk.find((x) => x.id === p[0].toUpperCase()) ?? {}, p) }; }, told = [];
    while (line.length && all && !gone?.()) { const next = []; for (let i = 0; i < line.length && all; i += 24) await Promise.all(line.slice(i, i + 24).map(async (d) => { let l; try { l = await fsp.readdir(d, { withFileTypes: true }); } catch { return; } for (const f of l) { if (out.length >= 400 || Date.now() > end) { all = false; return; } if (f.isSymbolicLink() || /^(\$|System Volume Information$|Recovery$)/i.test(f.name)) continue; const p = w.join(d, f.name), n = f.name.toLowerCase(); if (this.ours(p)) continue; if (f.isDirectory()) { if (!/^[a-z]:\\(windows|programdata)$/i.test(p) && !/^(node_modules|\.git)$/i.test(f.name)) next.push(p); } if (K && (f.isDirectory() || !K.test(n))) continue; if (s.every((x) => n.includes(x))) { const o = { p, dir: f.isDirectory() }; out.push(o); if (hit) told.push(full(o).then((x) => { if (x.right !== 'off') hit(x); })); } } })); line = next; }
    if (hit) { await Promise.all(told); return { more: !all }; }
    const l = await Promise.all(out.map(async ({ p, dir }) => { const st = await fsp.stat(p).catch(() => null); return { path: p, name: w.basename(p), in: w.dirname(p), dir, size: st?.isFile() ? st.size : null, at: st ? Math.round(st.mtimeMs) : null, view: this.look(p) !== null, right: this.right(dk.find((x) => x.id === p[0].toUpperCase()) ?? {}, p) }; })); return { list: l.filter((x) => x.right !== 'off'), more: !all };
  }
  /** What is inside a zip, or the words of a Word, Excel or PowerPoint file. */
  async peek(raw) {
    const p = await this.at(raw), x = w.extname(p).slice(1).toLowerCase(), s = await fsp.stat(p); if (/^(docx|xlsx|pptx)$/.test(x)) { const t = officeText(p); return { kind: x === 'xlsx' ? 'table' : 'text', text: t.slice(0, 400_000) || 'No text could be read in it.' }; }
    if (/^(zip|jar|cbz|epub|apk)$/.test(x)) { const h = await fsp.open(p, 'r'); try { const n = Math.min(s.size, 66_000), b = Buffer.alloc(n); await h.read(b, 0, n, s.size - n); let e = -1; for (let i = n - 22; i >= 0; i--) if (b.readUInt32LE(i) === 0x06054b50) { e = i; break; } if (e < 0) throw new No(400, 'This zip could not be read.'); const size = b.readUInt32LE(e + 12), from = b.readUInt32LE(e + 16), count = b.readUInt16LE(e + 10); if (size > 30e6 || from + size > s.size) throw new No(400, 'This zip is too big to look into.'); const c = Buffer.alloc(size); await h.read(c, 0, size, from); const l = []; for (let at = 0; at + 46 <= size && c.readUInt32LE(at) === 0x02014b50 && l.length < 3000;) { const a = c.readUInt16LE(at + 28); l.push({ name: c.toString('utf8', at + 46, at + 46 + a), size: c.readUInt32LE(at + 24) }); at += 46 + a + c.readUInt16LE(at + 30) + c.readUInt16LE(at + 32); } return { kind: 'zip', count, list: l }; } finally { await h.close(); } }
    if (TEXT.test(x) || s.size < 200_000) { const h = await fsp.open(p, 'r'); try { const b = Buffer.alloc(Math.min(s.size, 400_000)); await h.read(b, 0, b.length, 0); if (!b.includes(0)) return { kind: 'text', text: b.toString('utf8'), cut: s.size > b.length }; } finally { await h.close(); } } return { kind: 'none' };
  }
  /** A small preview picture from Windows, kept in the data of Home AI. null: there is none. */
  async thumb(raw, dir) {
    const p = await this.at(raw), s = await fsp.stat(p).catch((e) => { throw plain(e); }), f = path.join(dir, sha(`${p.toLowerCase()} ${s.size} ${Math.round(s.mtimeMs)}`).slice(0, 32) + '.jpg'); try { return await fsp.readFile(f); } catch { /* not made yet */ } if (!s.isFile()) return null;
    const t = this.o.thumbs; if (!t) return null; const b = await t.make(p); if (!b) return null; await fsp.mkdir(dir, { recursive: true }); await fsp.writeFile(f, b).catch(() => {}); return b;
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
      if (b.do === 'rename') { const p = await this.at(items[0], 'write'); if (p.length <= 3 || this.holds(p) || this.system(p)) throw new No(403, 'This cannot be renamed here.'); const q = await this.at(w.join(w.dirname(p), this.name(b.name)), 'write', true); if (q.toLowerCase() !== p.toLowerCase() && fs.existsSync(q)) throw new No(409, 'Something with this name is there already.'); await fsp.rename(p, q); return { what: 'Renamed', text: `${p} to ${w.basename(q)}` }; }
      if (b.do === 'copy') {
        if (!items.length) throw new No(400, 'Choose something first.'); const to = await this.at(b.to, 'write'), l = [];
        for (const x of items) { const p = await this.at(x, 'read'); if (p.length <= 3 || this.holds(p)) throw new No(403, 'Open this and choose the folders and files you need.'); if ((to + '\\').toLowerCase().startsWith((p + '\\').toLowerCase()) && fs.statSync(p).isDirectory()) throw new No(400, 'A folder cannot be copied into itself.'); l.push(p); }
        for (const p of l) await fsp.cp(p, this.free(to, w.basename(p)), { recursive: true, preserveTimestamps: true, errorOnExist: true, force: false }); return { what: 'Copied', text: `${l.length === 1 ? l[0] : `${l.length} things`} to ${to}` };
      }
      if (b.do === 'move') {
        if (!items.length) throw new No(400, 'Choose something first.'); const to = await this.at(b.to, 'write'), l = []; for (const x of items) { const p = await this.gone(x); if (inside(p, to)) throw new No(400, 'A folder cannot be moved into itself.'); if (w.dirname(p).toLowerCase() === to.toLowerCase()) throw new No(400, 'It is in this folder already.'); l.push(p); }
        for (const p of l) { const q = this.free(to, w.basename(p)); if (p[0].toLowerCase() === q[0].toLowerCase()) await fsp.rename(p, q); else { await fsp.cp(p, q, { recursive: true, preserveTimestamps: true, errorOnExist: true, force: false }); await this.throw(p, b.who); } } return { what: 'Moved', text: `${l.length === 1 ? l[0] : `${l.length} things`} to ${to}` };
      }
      if (b.do === 'delete') { if (!items.length) throw new No(400, 'Choose something first.'); const l = []; for (const x of items) l.push(await this.gone(x)); for (const p of l) await this.throw(p, b.who); return { what: 'Put into the bin', text: l.length === 1 ? l[0] : `${l.length} things from ${w.dirname(l[0])}` }; }
    } catch (e) { throw plain(e); }
    throw new No(400, 'This is not possible here.');
  }
  system(p) { return p.length <= 3 || SYSTEM.test(p) || (this.o.own ?? []).some((o) => inside(p, o) || inside(w.dirname(o), p)); }
  /** Something that may leave its place. */
  async gone(x) { const p = await this.at(x, 'full'); if (this.system(p)) throw new No(403, `“${w.basename(p) || p}” belongs to Windows or to Home AI and stays where it is.`); if (this.holds(p)) throw new No(403, 'Home AI keeps its data in this folder.'); if ((await fsp.lstat(p)).isSymbolicLink()) throw new No(400, 'This is only a link to another place.'); return p; }

  // ---- the bin: a folder on the same drive, so nothing has to be copied
  async throw(p, who = '') { const dir = p.slice(0, 3) + BIN, id = `${Date.now()}-${rand(6).replace(/[^\w]/g, '')}`, d = w.join(dir, id); if (!fs.existsSync(dir)) { await fsp.mkdir(dir); execFile('attrib', ['+h', dir], { windowsHide: true }, () => {}); } const s = await fsp.stat(p); await fsp.mkdir(d); await fsp.writeFile(d + '.json', JSON.stringify({ from: p, at: Date.now(), who, dir: s.isDirectory(), size: s.isFile() ? s.size : null })); try { await fsp.rename(p, w.join(d, w.basename(p))); } catch (e) { await fsp.rmdir(d).catch(() => {}); await fsp.unlink(d + '.json').catch(() => {}); throw e; } }
  async bin() { const out = []; for (const d of await this.disks()) { const dir = `${d.id}:\\${BIN}`; let l; try { l = await fsp.readdir(dir); } catch { continue; } for (const n of l.filter((x) => /^\d+-\w+\.json$/.test(x))) { let j; try { j = JSON.parse(await fsp.readFile(w.join(dir, n), 'utf8')); } catch { continue; } if (this.need(this.right(d, j.from), 'full')) out.push({ id: `${d.id}/${n.slice(0, -5)}`, name: w.basename(j.from), ...j, until: j.at + DAYS * 864e5 }); } } return out.sort((a, b) => b.at - a.at); }
  async inBin(id) { const x = (await this.bin()).find((y) => y.id === id); if (!x) throw new No(404, 'This is not in the bin any more.'); return { ...x, dir_: w.join(`${id[0]}:\\${BIN}`, id.slice(2)) }; }
  async restore(id) { try { const x = await this.inBin(id), to = w.dirname(x.from); await fsp.mkdir(to, { recursive: true }); await this.at(to, 'write'); const q = this.free(to, x.name); await fsp.rename(w.join(x.dir_, x.name), q); await fsp.rmdir(x.dir_).catch(() => {}); await fsp.unlink(x.dir_ + '.json').catch(() => {}); return q; } catch (e) { throw plain(e); } }
  async forever(id) { const x = await this.inBin(id); if (!/^[A-Z]:\\\$HomeAI\.Bin\\\d+-\w+$/.test(x.dir_)) throw new No(400, 'This is not valid.'); await fsp.rm(x.dir_, { recursive: true, force: true }); await fsp.unlink(x.dir_ + '.json').catch(() => {}); return x.from; }
  /** What has been in the bin for 30 days goes. */
  async tidy() { if (this.why || !this.set.on) return; const all = this.as('full'); for (const x of await all.bin()) if (x.until < Date.now()) await all.forever(x.id).catch(() => {}); }
  /** What the owner chose. Unknown words change nothing. */
  read(b) { const r = (v, or) => (v in RANK ? v : or), s = this.set; return { on: b.on === true, mode: b.mode in RANK && b.mode !== 'off' ? b.mode : 'read', usb: r(b.usb, s.usb), drives: Object.fromEntries(Object.entries(b.drives ?? s.drives).filter(([k, v]) => /^[A-Z]$/.test(k) && v in RANK)) }; }
}

/** Asks Windows for preview pictures, one after the other, in a program that ends when nobody looks any more. */
class Thumb1 {
  constructor(root) { this.exe = path.join(root, 'runtime', 'thumb.exe'); this.wait = new Map(); this.n = 0; this.rest = ''; }
  start() { if (this.p) return this.p; const p = (this.p = spawn(this.exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })), end = () => { if (this.p === p) this.p = null; for (const f of this.wait.values()) f(null); this.wait.clear(); this.rest = ''; }; p.on('error', end); p.on('exit', end); p.stdin.on('error', () => {}); p.stdout.setEncoding('utf8').on('data', (d) => { const l = (this.rest + d).split('\n'); this.rest = l.pop(); for (const x of l) { const [id, b] = x.trim().split('\t'); this.wait.get(id)?.(b ? Buffer.from(b, 'base64') : null); this.wait.delete(id); } }); return p; }
  make(file) { if (process.platform !== 'win32' || !fs.existsSync(this.exe) || /[\r\n\t]/.test(file)) return Promise.resolve(null); clearTimeout(this.clock); return new Promise((ok) => { const id = String(++this.n), t = setTimeout(() => { this.wait.delete(id); this.p?.kill(); ok(null); }, 25_000); this.wait.set(id, (b) => { clearTimeout(t); clearTimeout(this.clock); this.clock = setTimeout(() => this.stop(), 120_000); this.clock.unref(); ok(b); }); this.start().stdin.write(`${id}\t256\t${file}\n`); }); }
  stop() { clearTimeout(this.clock); this.p?.kill(); }
}
/** Three of them side by side, so a folder full of photos is there quickly. Each ends by itself after two quiet minutes. */
export class Thumbs {
  constructor(root) { this.all = [new Thumb1(root), new Thumb1(root), new Thumb1(root)]; this.doing = new Map(); }
  make(file) { const had = this.doing.get(file); if (had) return had; const t = this.all.reduce((a, b) => (b.wait.size < a.wait.size ? b : a)), p = t.make(file).finally(() => this.doing.delete(file)); this.doing.set(file, p); return p; }
  stop() { for (const t of this.all) t.stop(); }
}
