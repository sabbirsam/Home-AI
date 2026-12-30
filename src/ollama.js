/** Our own Ollama: on its own port, only for this PC, with the model folder the owner chose. An Ollama that runs for something else is left alone. */
import { execFile, execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pieces } from './library.js';
import { nvidiaWhy, partFor } from './nvidia.js';
import { MODES } from './system.js';
import { No } from './util.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const NAME = /^(?:hf\.co\/)?[\w.-]+(?:\/[\w.-]+){0,2}(?::[\w.-]+)?$/;
export const freeDisk = (p) => { for (let at = path.resolve(p); ; at = path.dirname(at)) { try { const s = fs.statfsSync(at); return s.bavail * s.bsize; } catch { if (path.dirname(at) === at) return null; } } };

/** Old talks the model server may keep in the normal memory, in MB. By itself it takes up to 8 GB, and then Windows fills drive C: with its memory file. */
export const memo = (ram = os.totalmem() / 1e9) => (ram < 20 ? 512 : ram < 40 ? 2048 : 8192);
export class Ollama {
  constructor(o) { this.o = o; this.port = o.port ?? 11470; this.child = null; this.why = ''; this.tail = ''; this.pull = null; this.info = new Map(); this.starting = null; }
  get url() { return `http://127.0.0.1:${this.port}`; }
  get folder() { return this.o.settings().ollamaModels || path.join(this.o.root, 'models', 'ollama'); }
  /** ollama.exe: his choice, our own folder, the usual places. */
  get exe() {
    const own = this.o.settings().ollamaExe, n = process.platform === 'win32' ? 'ollama.exe' : 'ollama', l = [own, path.join(this.o.root, 'ollama', n), ...(process.platform === 'win32' ? [path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Ollama', n), ...[path.parse(this.o.root).root, path.parse(this.folder).root, ...[...'CDEFGHIJKLMNOPQRSTUVWXYZ'].map((l) => l + ':\\')].map((d) => path.join(d, 'Ollama', n))] : ['/usr/local/bin/ollama', '/usr/bin/ollama']), ...(process.env.PATH ?? '').split(path.delimiter).map((d) => path.join(d, n))];
    return l.find((f) => f && path.isAbsolute(f) && fs.existsSync(f)) ?? null;
  }
  async alive() { try { return (await fetch(this.url + '/api/version', { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; } }
  start() { return (this.starting ??= this.begin().finally(() => { this.starting = null; })); }
  async begin() {
    if (this.o.settings().use === 'drives') { this.orphan(); this.why = 'The AI is switched off under Settings.'; return; }
    if (this.o.off) return; if (this.child && (await this.alive())) return;
    const exe = this.exe; this.why = '';
    if (!exe) { this.why = 'Ollama is not installed yet, or its folder is not known. Choose it under Settings.'; return; }
    this.orphan();
    if (await this.alive()) { this.why = `Another program uses port ${this.port}.`; return; }
    try { fs.mkdirSync(this.folder, { recursive: true }); } catch { this.why = `The model folder ${this.folder} cannot be opened. Is the drive connected? You can choose another folder under Settings, Ollama.`; return; }
    const s = this.o.settings(), c = (this.child = spawn(exe, ['serve'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, OLLAMA_HOST: `127.0.0.1:${this.port}`, OLLAMA_MODELS: this.folder, OLLAMA_CONTEXT_LENGTH: String(s.window), OLLAMA_KEEP_ALIVE: s.keep, OLLAMA_NUM_PARALLEL: '1', OLLAMA_MAX_LOADED_MODELS: '1', OLLAMA_NOPRUNE: '1', OLLAMA_NO_CLOUD: '1', LLAMA_ARG_CACHE_RAM: String(memo()), ...(MODES[s.graphics]?.env ?? {}), ...(s.graphics === 'nvidia' ? { OLLAMA_LLM_LIBRARY: partFor((await cards())?.find((x) => /nvidia/i.test(x.name))?.name) } : {}) } }));
    this.device = null; c.stderr.on('data', (d) => { this.tail = (this.tail + d).slice(-20_000); this.device = best([...this.tail.matchAll(/msg="inference compute"[^\n]*\n/g)].map((x) => readDevice(x[0]))) ?? this.device; });
    c.on('error', (e) => { this.why = `Ollama did not start: ${e.message}`; });
    c.on('exit', () => { if (this.child !== c) return; this.child = null; if (!this.stopped) { this.why = 'Ollama ended. It is started again.'; setTimeout(() => { if (!this.stopped) this.start(); }, 5000).unref(); } });
    fs.writeFileSync(this.o.pid, String(c.pid));
    for (let n = 0; n < 240 && this.child === c; n++) { if (await this.alive()) { this.why = ''; return; } await wait(250); }
    if (this.child === c) this.why ||= 'Ollama does not answer.';
  }
  /** One that stayed behind after a crash. Only when it really is ours. */
  orphan() {
    let pid; try { pid = Number(fs.readFileSync(this.o.pid, 'utf8')); fs.unlinkSync(this.o.pid); } catch { return; }
    if (!(pid > 0) || process.platform !== 'win32') return;
    try { if (/^"ollama\.exe"/i.test(execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { windowsHide: true, encoding: 'utf8' }))) execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch { /* gone already */ }
  }
  async stop() { this.stopped = true; this.pull?.stop?.(); const c = this.child; this.child = null; if (c) { if (process.platform === 'win32') await new Promise((ok) => execFile('taskkill', ['/PID', String(c.pid), '/T', '/F'], { windowsHide: true }, () => ok())); else c.kill(); } fs.rmSync(this.o.pid, { force: true }); this.stopped = false; }
  async again() { await this.stop(); await this.starting; await this.stop(); this.info.clear(); // a start that still ran must not count for the new settings
    await this.start(); }

  async ask(p, body, ms = 10_000) { const r = await fetch(this.url + p, { method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Ollama answered ${r.status}`); return r.json(); }
  /** Models in the folder that can talk. Those that run at Ollama's own cloud are left out: they are not at home. */
  async models() {
    const l = (await this.ask('/api/tags')).models ?? [], out = [];
    for (const m of l) {
      if (m.remote_host || /cloud$/i.test(m.name)) continue;
      let i = this.info.get(m.digest);
      if (!i) { const s = await this.ask('/api/show', { model: m.name }).catch(() => null); if (!s) continue; const k = Object.keys(s.model_info ?? {}).find((x) => x.endsWith('.context_length')); i = { can: s.capabilities ?? ['completion'], most: Number(s.model_info?.[k]) || 4096, params: s.details?.parameter_size ?? '' }; this.info.set(m.digest, i); }
      if (!i.can.includes('completion')) continue;
      out.push({ model: m.name.replace(/:latest$/, ''), size: m.size, created: Math.round(Date.parse(m.modified_at) / 1000) || 0, window: Math.min(this.o.settings().window, i.most), tools: i.can.includes('tools'), sees: i.can.includes('vision'), think: i.can.includes('thinking'), params: i.params });
    }
    return out;
  }
  /** Takes the model out of the memory now. An answer that is being written is finished first. Gives the names that are still there. */
  async unload(ms = 6000) {
    for (const m of await this.loaded()) await this.ask('/api/generate', { model: m.name, keep_alive: 0 }).catch(() => {});
    for (const end = Date.now() + ms; ;) { const l = await this.loaded(); if (!l.length || Date.now() > end) return l.map((m) => m.name); await wait(250); }
  }
  async loaded() { return ((await this.ask('/api/ps', null, 2000).catch(() => null))?.models ?? []).map((m) => ({ name: m.name, size: m.size, gpu: m.size ? Math.round((100 * (m.size_vram ?? 0)) / m.size) : 0 })); }
  /** Another Ollama on this laptop that holds a model right now, for example the one of Speakle. Both want the same graphics card. */
  async rival() { if (this.port === 11434) return ''; const l = ((await fetch('http://127.0.0.1:11434/api/ps', { signal: AbortSignal.timeout(1200) }).then((r) => r.json()).catch(() => null))?.models ?? []).filter((m) => m.size_vram > 0); return l.length ? `Another Ollama on this laptop (probably the one of Speakle) holds ${l.map((m) => m.name).join(', ')} in the graphics card at the same time. Use only one: in Speakle switch its own “Ollama” off and connect it to Home AI with a key.` : ''; }
  async remove(name) { const r = await fetch(this.url + '/api/delete', { method: 'DELETE', body: JSON.stringify({ model: name }), signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new No(404, 'This model is not in the folder.'); }
  /** Downloads a model into the folder. One at a time. */
  async get(raw) {
    const name = String(raw ?? '').trim();
    if (!NAME.test(name) || name.length > 150) throw new No(400, 'Write the name as on ollama.com, for example qwen3.5:9b.');
    if (/cloud$/i.test(name)) throw new No(400, 'This model runs at Ollama on the internet, not on this laptop.');
    if (this.pull && !this.pull.done) throw new No(409, `${this.pull.name} is still coming. One at a time.`);
    if (!(await this.alive())) throw new No(503, this.why || 'Ollama is not running.');
    const stop = new AbortController(), p = (this.pull = { name, text: 'Starting', part: 0, total: 0, got: 0, done: false, ok: false, stop: () => stop.abort() });
    (async () => {
      const r = await fetch(this.url + '/api/pull', { method: 'POST', body: JSON.stringify({ model: name }), signal: stop.signal });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'It could not be downloaded.');
      const seen = new Map(); let rest = '';
      for await (const c of r.body.pipeThrough(new TextDecoderStream())) {
        const l = (rest + c).split('\n'); rest = l.pop();
        for (const x of l.filter(Boolean)) {
          const j = JSON.parse(x); if (j.error) throw new Error(j.error);
          if (j.total) { seen.set(j.digest, [j.completed ?? 0, j.total]); p.got = [...seen.values()].reduce((n, v) => n + v[0], 0); p.total = [...seen.values()].reduce((n, v) => n + v[1], 0); p.part = Math.floor((100 * p.got) / p.total); const free = freeDisk(this.folder); if (free !== null && p.total - p.got > free - 1e9) { stop.abort(); throw new Error(`Not enough space in ${this.folder}. It needs ${((p.total - p.got) / 1e9).toFixed(1)} GB more.`); } }
          p.text = j.status === 'success' ? 'Done' : j.total ? 'Downloading' : String(j.status ?? '').slice(0, 80); if (j.status === 'success') p.ok = true;
        }
      }
      if (!p.ok) throw new Error('The download ended too early. Start it again, it goes on where it stopped.');
    })().catch((e) => { p.text = p.ok ? p.text : e.name === 'AbortError' ? 'Stopped. Start it again and it goes on.' : /newer version/i.test(e.message) ? 'This model needs a newer version of Ollama than the one on this laptop.' : /file does not exist|not found/i.test(e.message) ? 'There is no model with this name.' : e.message; }).finally(() => { p.done = true; });
  }
}
/** For downloading the big files with a browser: the address of each, and the exact name it needs in the folder. The small ones Ollama gets by itself. */
export async function byHand(raw, folder, net = fetch) {
  const name = String(raw ?? '').trim(); if (!NAME.test(name) || /^hf\.co\//.test(name)) throw new No(400, 'Write the name as on ollama.com, for example qwen3.5:9b.');
  const [full, tag = 'latest'] = name.split(':'), repo = full.includes('/') ? full : `library/${full}`, base = `https://registry.ollama.ai/v2/${repo}`, r = await net(`${base}/manifests/${tag}`, { headers: { accept: 'application/vnd.docker.distribution.manifest.v2+json' }, signal: AbortSignal.timeout(15_000) }).catch(() => { throw new No(502, 'ollama.com cannot be reached. Is the internet there?'); });
  if (!r.ok) throw new No(404, 'There is no model with this name.');
  const every = (await r.json()).layers ?? [], n = pieces(every); if (n) throw new No(409, `This model comes in ${n} small pieces and not in one file, so a browser cannot get it. Only “Download” can.`);
  const l = every.filter((x) => /^sha256:[0-9a-f]{64}$/.test(x.digest)), dir = path.join(folder, 'blobs'), size = (f) => { try { return fs.statSync(f).size; } catch { return -1; } };
  return { name, folder: dir, total: l.reduce((n, x) => n + x.size, 0), files: l.filter((x) => x.size > 5e7).map((x) => { const file = x.digest.replace(':', '-'), has = size(path.join(dir, file)); return { url: `${base}/blobs/${x.digest}`, file, size: x.size, state: has === x.size ? 'there' : has >= 0 ? 'wrong' : 'missing' }; }) };
}
/** “inference compute … library=CUDA … description="NVIDIA …" … driver=13.3 … total="6.0 GiB"”: what Ollama really calculates with. */
export function readDevice(l) { const f = (k) => new RegExp(`(?:^|\\s)${k}=(?:"([^"]*)"|(\\S+))`).exec(l), v = (k) => { const m = f(k); return m ? m[1] ?? m[2] : ''; }, lib = v('library'); return { card: !!lib && !/^cpu$/i.test(lib), lib, name: v('description') || v('name'), driver: v('driver'), total: v('total'), own: v('type') === 'discrete' }; }
/** The strongest of them: a card of its own before the chip inside the processor, then the most memory. */
export const best = (l) => l.filter((x) => x.lib).sort((a, b) => Number(b.card) - Number(a.card) || Number(b.own) - Number(a.own) || (parseFloat(b.total) || 0) - (parseFloat(a.total) || 0))[0] ?? null;
/** All graphics cards Windows knows, with their drivers. null: Windows did not answer, which is not the same as none. Asked once, and again only after a failure. */
let seenCards = null, asking = null;
export const cardsNow = () => { if (!seenCards) cards(); return seenCards; };
export function cards() {
  if (seenCards || process.platform !== 'win32') return Promise.resolve(seenCards); return (asking ??= new Promise((ok) => { execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "[Console]::OutputEncoding=[Text.Encoding]::UTF8; @(Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion,Status,ConfigManagerErrorCode) | ConvertTo-Json -Compress"], { windowsHide: true, encoding: 'utf8', timeout: 60_000 }, (e, out) => { try { seenCards = [JSON.parse(out)].flat().map((x) => ({ name: x.Name ?? '', driver: x.DriverVersion ?? '', ok: x.Status === 'OK' && !x.ConfigManagerErrorCode, code: x.ConfigManagerErrorCode ?? 0 })); } catch { /* asked again the next time */ } asking = null; ok(seenCards); }); }));
}
/** Why a model runs on the processor, in plain words. '' when all is well. */
export function slowWhy({ device, exe, gpu, all, said }) {
  if (!device || device.card) return ''; const nv = (all ?? []).filter((x) => /nvidia|geforce|rtx|gtx/i.test(x.name)), lib = exe && path.join(path.dirname(exe), 'lib', 'ollama'), has = lib && fs.existsSync(lib) && fs.readdirSync(lib).some((n) => /^(cuda|rocm|vulkan)/.test(n)), begin = 'Ollama does not use a graphics card, so every answer is very slow.';
  if (!has) return `${begin} The folder “lib” of Ollama is missing or not whole beside ${exe}. Copy the whole Ollama folder again, or install Ollama from ollama.com/download.`;
  if (nv.length) return `${begin} ${nvidiaWhy(nv[0], gpu, said)}`;
  if (!all) return `${begin} Windows has not said yet which cards there are.`;
  return `${begin} Windows shows ${all.map((x) => x.name).join(', ') || 'no graphics card'}. ${all.length ? 'If this laptop has an NVIDIA card, its driver is missing: get it from nvidia.com/drivers.' : ''}`;
}
/** The tool of the NVIDIA driver. Older drivers keep it in their own folder. */
export const SMI = process.platform !== 'win32' ? 'nvidia-smi' : [path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'nvidia-smi.exe'), path.join(process.env.ProgramFiles ?? 'C:\\Program Files', 'NVIDIA Corporation', 'NVSMI', 'nvidia-smi.exe')].find((f) => fs.existsSync(f)) ?? 'nvidia-smi';
/** What this laptop can carry. */
export function pc() {
  let gpu = null; try { const [name, mb] = execFileSync(SMI, ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { windowsHide: true, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n')[0].split(',').map((x) => x.trim()); gpu = { name, gb: Math.round(Number(mb) / 1024) }; } catch { /* no NVIDIA card */ }
  return { name: os.hostname(), cpu: os.cpus()[0]?.model.trim() ?? '', ram: Math.round(os.totalmem() / 1e9), gpu };
}
/** Good ones for tools and talk, by size. need: graphics memory to run fast, with room for the talk. */
export const ADVICE = [['qwen3.5:2b', 2.7, 4], ['qwen3:4b-instruct', 2.5, 5], ['qwen3.5:4b', 3.3, 6], ['qwen3.5:9b', 6.6, 8], ['mimo-v2.6:9b', 6.6, 8], ['gemma4:12b', 8, 12], ['gpt-oss:20b', 14, 16], ['qwen3-coder:30b', 19, 24]].map(([name, gb, need]) => ({ name, gb, need }));
/** Folders on this PC that hold Ollama models already: the usual places, and folders on each drive whose name speaks of it. Only names are read. */
export function found(but = '', roots = process.platform === 'win32' ? [...'CDEFGHIJKLMNOPQRSTUVWXYZ'].map((l) => l + ':\\') : ['/']) {
  const kids = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => path.join(p, f.name)); } catch { return []; } }, names = (p) => { const m = path.join(p, 'manifests'), out = []; for (const host of kids(m)) for (const lib of kids(host)) for (const x of kids(lib)) { let l = []; try { l = fs.readdirSync(x); } catch { /* closed */ } for (const t of l) out.push(`${path.basename(lib) === 'library' ? '' : path.basename(lib) + '/'}${path.basename(x)}:${t}`); } return out; };
  const like = roots.flatMap(kids).filter((p) => /ollama|models?\b|home-?ai|llm/i.test(path.basename(p))), all = [process.env.OLLAMA_MODELS, path.join(os.homedir(), '.ollama', 'models'), ...like, ...like.flatMap((p) => [path.join(p, 'models'), path.join(p, 'ollama'), path.join(p, 'models', 'ollama')])];
  const seen = new Set([path.resolve(but || '.').toLowerCase()]), out = [];
  for (const p of all) { if (!p || !path.isAbsolute(p) || seen.has(path.resolve(p).toLowerCase())) continue; seen.add(path.resolve(p).toLowerCase()); if (fs.existsSync(path.join(p, 'blobs')) && fs.existsSync(path.join(p, 'manifests'))) { const models = names(p); if (models.length) out.push({ path: path.resolve(p), models }); } }
  return out.sort((a, b) => b.models.length - a.models.length).slice(0, 8);
}
/** The folder window of Windows itself. It opens on this laptop, so only for somebody who sits here. null: he closed it. */
let picking = null;
export function pick(root, start, what) {
  if (picking) throw new No(409, 'The folder window is open already. Look behind the browser.');
  const exe = path.join(root, 'runtime', 'pick.exe'); if (process.platform !== 'win32' || !fs.existsSync(exe)) return Promise.resolve({ none: true });
  let at = String(start ?? ''); while (at && !fs.existsSync(at) && path.dirname(at) !== at) at = path.dirname(at);
  return new Promise((ok) => { picking = execFile(exe, [], { timeout: 600_000, encoding: 'utf8', env: { ...process.env, PICK_START: at, PICK_WHAT: what === 'exe' ? 'exe' : 'folder', PICK_TITLE: what === 'exe' ? 'Where is ollama.exe?' : 'Where are the models?' } }, (e, out) => { picking = null; ok(out ? { path: out } : e && e.code !== 2 && !e.killed ? { none: true } : { path: null }); }); });
}
/** Folders of this PC, for choosing one on the website. */
export function folders(at) {
  if (!at) { if (process.platform !== 'win32') at = '/'; else return { at: '', up: null, list: [...'CDEFGHIJKLMNOPQRSTUVWXYZAB'].map((l) => l + ':\\').filter((d) => fs.existsSync(d)).map((d) => ({ name: d, path: d, free: freeDisk(d) })) }; }
  const p = path.resolve(at); let l; try { l = fs.readdirSync(p, { withFileTypes: true }); } catch { throw new No(400, 'This folder cannot be opened.'); }
  const models = fs.existsSync(path.join(p, 'manifests')) && fs.existsSync(path.join(p, 'blobs'));
  return { at: p, up: path.dirname(p) === p ? '' : path.dirname(p), free: freeDisk(p), models, exe: l.some((f) => /^ollama(\.exe)?$/i.test(f.name) && f.isFile()) ? path.join(p, l.find((f) => /^ollama(\.exe)?$/i.test(f.name)).name) : null, list: l.filter((f) => f.isDirectory() && !/^(\$|System Volume Information$|\.)/.test(f.name)).map((f) => ({ name: f.name, path: path.join(p, f.name) })).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 500) };
}
