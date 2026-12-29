/** What the AI can use in a chat: files and folders that were added, the web, skills, and connectors. Each tool says itself whether it changes something. */
import fs from 'node:fs';
import path from 'node:path';
import { entities, Net, officeText, readHtml, readPdf, textOf } from './kit.js';
import { No, rand } from './util.js';
const fsp = fs.promises, w = path.win32, OFFICE = /\.(docx|xlsx|pptx)$/i, PICTURE = /\.(png|jpe?g|webp|gif)$/i, BIG = 5e6;
export const words = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1000 ? `${Math.round(n / 1000)} KB` : `${n} bytes`);
/** The text of any file we can read. '' and a reason when we cannot. */
export async function textIn(file, name = file) {
  const s = await fsp.stat(file); if (OFFICE.test(name)) { const t = officeText(file); return t ? { text: t } : { why: 'No text could be read in it.' }; }
  if (/\.pdf$/i.test(name)) { if (s.size > 60e6) return { why: 'This PDF is too big.' }; try { const r = await readPdf(await fsp.readFile(file), 1, 400, 1_500_000); return r.text.trim() ? { text: r.text } : { why: 'This PDF holds only pictures of pages, no text.' }; } catch (e) { return { why: `The PDF could not be read: ${e.message}` }; } }
  if (PICTURE.test(name)) return { why: 'This is a picture.' }; if (s.size > BIG) return { why: `It has ${words(s.size)}, that is too big to read as text.` };
  const b = await fsp.readFile(file); if (b.subarray(0, 2).equals(Buffer.from([0xff, 0xfe]))) return { text: b.toString('utf16le').slice(1) }; if (b.includes(0)) return { why: 'This is no text file.' }; return { text: b.toString('utf8').replace(/^\ufeff/, '') };
}
const part = (text, from, most) => { const l = text.split('\n'), at = Math.max(1, Math.round(Number(from) || 1)); let n = at - 1, out = ''; while (n < l.length && (out.length + l[n].length < most || n === at - 1)) out += l[n++].slice(0, most) + '\n'; return out + (n < l.length ? `\n(Lines ${at} to ${n} of ${l.length}. Read on with from=${n + 1}.)` : at > 1 ? `\n(End of the file, line ${l.length}.)` : ''); };
const T = (name, description, props, must = Object.keys(props)) => ({ name, description, schema: { type: 'object', properties: Object.fromEntries(Object.entries(props).map(([k, d]) => [k, typeof d === 'string' ? { type: 'string', description: d } : d])), required: must } });

/** Files of one chat. o: dir (own folder of the chat), files (names and ids that were uploaded), places (folders and files of the laptop), disk (Files with the rights of this device, or null), most (letters of one answer). */
export class Desk {
  constructor(o) { Object.assign(this, o); }
  get any() { return this.places.length > 0; }
  /** Where a path leads: a file of the chat, or something inside a place that was added. */
  async find(raw, need = 'read', fresh = false) {
    const t = String(raw ?? '').trim().replace(/^["'`]+|["'`]+$/g, '').replace(/\//g, '\\'); if (!t) throw new No(400, 'The path is missing.');
    if (!/^[a-z]:/i.test(t)) {
      const n = t.replace(/^(?:\.\\)?(?:chat\\)?/i, ''), f = this.files().find((x) => x.name.toLowerCase() === n.toLowerCase()); if (f) return { chat: true, file: path.join(this.dir, f.file), name: f.name, id: f.id };
      const folders = this.places.filter((p) => p.dir), one = this.places.find((p) => !p.dir && w.basename(p.path).toLowerCase() === n.toLowerCase()); if (one) return this.find(one.path, need);
      if (/^chat\\/i.test(t) || !folders.length) { if (fresh) return { chat: true, name: w.basename(n), fresh: true }; throw new No(404, `There is no file “${n}” in this chat. There are: ${[...this.files().map((x) => x.name), ...this.places.map((p) => p.path)].join(', ') || 'none'}.`); }
      let miss; for (const p of folders) try { const r = await this.find(w.join(p.path, n), need, fresh); if (folders.length === 1 || !r.fresh) return r; miss ??= r; } catch (e) { if (e.status !== 404) throw e; miss ??= e; } if (miss instanceof Error) throw miss; return miss;
    }
    if (!this.disk) throw new No(403, 'The drives are closed now. Open them again with your password on the page Drives.');
    let real, isNew = false; try { real = await this.disk.at(t, need); } catch (e) { if (e.status !== 404 || !fresh) throw e; real = await this.disk.at(t, 'write', true); isNew = true; }
    for (const p of this.places) { let base; try { base = await this.disk.at(p.path); } catch { continue; } if (real.toLowerCase() === base.toLowerCase() || (p.dir && real.toLowerCase().startsWith((base.endsWith('\\') ? base : base + '\\').toLowerCase()))) return { file: real, name: w.basename(real), fresh: isNew }; }
    throw new No(403, `“${t}” is not inside a folder that was added to this chat. Added are: ${this.places.map((p) => p.path).join(', ') || 'none'}.`);
  }
  async write(at, text) {
    if (Buffer.byteLength(text) > 2e6) throw new No(413, 'This is too big.'); if (OFFICE.test(at.name) || /\.pdf$/i.test(at.name) || PICTURE.test(at.name)) throw new No(400, 'Only text files can be written. Use a name that ends in .txt, .md, .csv, .html or a kind of code.');
    if (at.chat) { const f = await this.save(this.disk?.name?.(at.name) ?? at.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 120), Buffer.from(text), at.id); return { text: `Saved as ${f.name} in this chat. The user can download it.`, file: f }; }
    let undo = null; if (!at.fresh) { undo = rand(8); await fsp.mkdir(path.join(this.dir, 'old'), { recursive: true }); await fsp.copyFile(at.file, path.join(this.dir, 'old', undo)); await fsp.writeFile(path.join(this.dir, 'old', undo + '.json'), JSON.stringify({ file: at.file })); }
    const t = w.join(w.dirname(at.file), `.${rand(6)}.homeai`); try { await fsp.writeFile(t, text, { flag: 'wx' }); if (at.fresh) { await fsp.link(t, at.file).catch(async (e) => { if (e.code === 'EEXIST') throw new No(409, 'This file is there already. Read it first.'); await fsp.copyFile(t, at.file, fs.constants.COPYFILE_EXCL); }); } else await fsp.rename(t, at.file); } finally { await fsp.unlink(t).catch(() => {}); }
    this.log(at.fresh ? 'AI made a file' : 'AI changed a file', at.file); return { text: `${at.fresh ? 'Made' : 'Changed'} ${at.file}.`, undo };
  }
  tools() {
    const most = this.most, read = new Set(this.read), folders = this.places.some((p) => p.dir), P = 'Full path, or the name of a file in this chat';
    const seen = (at) => read.has(at.file.toLowerCase());
    // looked at before he is asked, so nobody says yes to something that cannot be done
    const whole = async (i) => { const at = await this.find(i.path, 'write', true); if (typeof i.text !== 'string') throw new No(400, 'The field text is missing.'); if (!at.fresh && !at.chat && !seen(at)) throw new No(409, 'This file is there already. Read it first with read_file, so nothing in it is lost.'); return at; };
    const place = async (i) => { const at = await this.find(i.path, 'write'), r = await textIn(at.file, at.name); if (r.text === undefined) throw new No(400, r.why); const crlf = r.text.includes('\r\n'), t = r.text.replace(/\r\n/g, '\n'), a = String(i.old ?? '').replace(/\r\n/g, '\n'), n = a ? t.split(a).length - 1 : 0; if (n !== 1) throw new No(400, n ? `This text stands there ${n} times. Give more of the text around it.` : 'This text is not in the file. Read the file and copy the place exactly.'); const x = t.replace(a, () => String(i.new ?? '').replace(/\r\n/g, '\n')); return [at, crlf ? x.replace(/\n/g, '\r\n') : x]; };
    return [
      { ...T('read_file', 'Read a file: text, code, Word, Excel, PowerPoint or PDF.', { path: P, from: { type: 'integer', description: 'First line, for long files' } }, ['path']), run: async (i) => { const at = await this.find(i.path), s = await fsp.stat(at.file); if (s.isDirectory()) return { text: 'This is a folder. Use list_files.', bad: true }; const r = await textIn(at.file, at.name); if (r.text === undefined) return { text: r.why, bad: true }; this.read.add(at.file.toLowerCase()); read.add(at.file.toLowerCase()); return { text: part(r.text, i.from, most) || '(The file is empty.)' }; } },
      folders && { ...T('list_files', 'Show what is in a folder.', { path: 'The folder. Empty: the added folder' }, []), run: async (i) => { const at = await this.find(i.path || this.places.find((p) => p.dir).path), l = await this.disk.list(at.file); return { text: `${l.at}\n${l.list.slice(0, 300).map((f) => (f.dir ? `[folder] ${f.name}` : `${f.name} (${words(f.size ?? 0)})`)).join('\n') || '(empty)'}${l.list.length > 300 ? `\n(${l.list.length - 300} more)` : ''}`.slice(0, most) }; } },
      folders && { ...T('search_files', 'Find words in names and inside the text files of a folder and all folders in it.', { words: 'What to look for', path: 'The folder. Empty: the added folder' }, ['words']), run: async (i, h) => this.search(await this.find(i.path || this.places.find((p) => p.dir).path), String(i.words ?? ''), h.signal) },
      { ...T('write_file', 'Write a whole text file: a new one, or over an old one that you have read. In a chat without a folder the user gets it as a download.', { path: P, text: 'Everything that shall stand in the file' }), changes: true, check: whole, run: async (i) => { const at = await whole(i), r = await this.write(at, i.text); if (!at.chat) this.read.add(at.file.toLowerCase()); return r; } },
      { ...T('edit_file', 'Change one place in a text file. old must stand in the file exactly once.', { path: P, old: 'The exact text to replace', new: 'The new text' }), changes: true, check: place, run: async (i) => this.write(...(await place(i))) },
    ].filter(Boolean);
  }
  async search(at, q, signal) {
    const s = q.trim().toLowerCase(); if (s.length < 2) throw new No(400, 'Give a longer word.'); const out = [], end = Date.now() + 15_000; let n = 0, all = true;
    const go = async (d, deep) => { let l; try { l = (await this.disk.list(d)).list; } catch { return; } for (const f of l) { if (signal?.aborted || Date.now() > end || out.length >= 60 || n > 20_000) { all = false; return; } n++; const p = w.join(d, f.name); if (f.name.toLowerCase().includes(s)) out.push(f.dir ? `[folder] ${p}` : p); if (f.dir) { if (deep < 12 && !/^(node_modules|\.git|vendor|dist|build)$/i.test(f.name)) await go(p, deep + 1); } else if (f.size && f.size < 1e6 && !PICTURE.test(f.name) && !/\.(exe|dll|zip|mp4|mp3|mov|pdf|gguf|bin|db)$/i.test(f.name)) { let b; try { b = await fsp.readFile(await this.disk.at(p)); } catch { continue; } if (b.includes(0)) continue; b.toString('utf8').split('\n').forEach((x, k) => { if (out.length < 60 && x.toLowerCase().includes(s)) out.push(`${p}, line ${k + 1}: ${x.trim().slice(0, 160)}`); }); } } };
    await go(at.file, 0); return { text: `${out.join('\n') || 'Nothing found.'}${all ? '' : '\n(There may be more. Search in a smaller folder.)'}`.slice(0, this.most) };
  }
  /** Puts back what stood in the file before. */
  static async undo(dir, id, disk) {
    if (!/^[\w-]{6,20}$/.test(id)) throw new No(400, 'This is not valid.'); const f = path.join(dir, 'old', id); let j; try { j = JSON.parse(await fsp.readFile(f + '.json', 'utf8')); } catch { throw new No(404, 'The older text is not there any more.'); }
    if (!disk) throw new No(423, 'Please enter your password.'); const real = await disk.at(j.file, 'write', true); if (real.toLowerCase() !== j.file.toLowerCase()) throw new No(409, 'This file lies somewhere else now.'); await fsp.copyFile(f, real); return real;
  }
}

const net = new Net();
/** o.net: for tests. known(url): the address stands in this chat already, so opening it tells nobody anything new. */
export function webTools(o = {}) {
  const n = o.net ?? net, most = o.most ?? 8000;
  return [
    { ...T('web_search', 'Search the internet. Gives titles, addresses and short texts. Read the best pages with read_page before you answer.', { words: 'What to search for' }), run: async (i, h) => {
      const q = String(i.words ?? '').trim().slice(0, 300); if (!q) throw new No(400, 'What shall I search for?'); const g = await n.get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, { signal: h.signal, any: true, max: 2e6 }), t = textOf(g), l = [];
      for (const b of t.split(/<div[^>]*class="[^"]*\bresult\b[^"]*"/).slice(1)) { const a = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(b); if (!a) continue; let u = entities(a[1]); try { u = new URL(u, 'https://duckduckgo.com'); if (/duckduckgo\.com$/.test(u.hostname)) { const x = u.searchParams.get('uddg'); if (!x || /\/y\.js/.test(u.pathname)) continue; u = new URL(x); } if (!/^https?:$/.test(u.protocol) || /duckduckgo\.com$/.test(u.hostname)) continue; } catch { continue; } const c = (x) => entities((x ?? '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim(); l.push({ url: u.href, title: c(a[2]), text: c(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/.exec(b)?.[1]) }); if (l.length >= 8) break; }
      if (!l.length) return { text: g.status === 200 && /No\s+results/i.test(t) ? 'Nothing found. Try other words.' : 'The search page did not answer with results now. It may be too many searches; try again later, or read a page you know.', bad: true };
      return { text: l.map((x, k) => `${k + 1}. ${x.title}\n${x.url}\n${x.text}`).join('\n\n'), links: l.map(({ url, title }) => ({ url, title })), outside: true };
    } },
    { ...T('read_page', 'Read a web page or a PDF on the internet.', { url: 'The https address' }), asks: (i) => !o.known?.(String(i.url ?? '')), run: async (i, h) => {
      const g = await n.get(String(i.url ?? '').replace(/^http:/, 'https:'), { signal: h.signal, max: 6e6, cut: true }); if (/pdf/.test(g.type)) { const r = await readPdf(g.body, 1, 40, most); return { text: r.text || 'No text in this PDF.', links: [{ url: g.url, title: g.url }], outside: true }; }
      if (!/html|text|json|xml/.test(g.type)) return { text: `This is no page to read (${g.type}).`, bad: true }; const t = textOf(g), p = /html/.test(g.type) ? readHtml(t, g.url) : { title: g.url, text: t, links: [] };
      return { text: `${p.title}\n${p.text.slice(0, most)}${p.text.length > most ? '\n(The page goes on.)' : ''}${p.links.length ? `\n\nLinks: ${p.links.slice(0, 15).map((x) => `${x.text}: ${x.url}`).join('; ')}`.slice(0, 1800) : ''}`, links: [{ url: g.url, title: p.title || g.url }], outside: true };
    } },
  ];
}
