/** How this laptop is doing: memory, processor, graphics card, models. For the page Status, and for the owner from another device by a key (GET /v1/status). */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cards, freeDisk, pc, SMI, slowWhy } from './ollama.js';
import { No } from './util.js';
const run = (exe, args, ms = 6000) => new Promise((ok) => { execFile(exe, args, { windowsHide: true, timeout: ms, encoding: 'utf8', maxBuffer: 4e6 }, (e, out) => ok(e ? null : out)); });
/** How Ollama is told to use the graphics card. Tried with Ollama 0.40 on an NVIDIA card with an AMD chip beside it. */
export const MODES = {
  auto: { name: 'By itself (recommended)', about: 'Ollama looks for the best card and the best way to it. Right for almost everybody.', env: {} },
  nvidia: { name: 'Force NVIDIA (CUDA)', about: 'CUDA is NVIDIA’s own way to its cards, and the fastest there. Only the NVIDIA card, and the whole model on it. When the model is too big, it fails and does not become slow.', env: { OLLAMA_LLM_LIBRARY: 'cuda_v13', LLAMA_ARG_N_GPU_LAYERS: 'all' } },
  vulkan: { name: 'Vulkan (AMD, Intel)', about: 'Vulkan is not a card. It is a common way for programs to reach a card of any maker. Take it for AMD and Intel, or when the NVIDIA way does not work. On NVIDIA it is mostly slower.', env: { CUDA_VISIBLE_DEVICES: '-1', OLLAMA_VULKAN: '1', OLLAMA_IGPU_ENABLE: '1' } },
  cpu: { name: 'Processor only', about: 'Very slow. Only to compare, or when the card is needed for something else.', env: { CUDA_VISIBLE_DEVICES: '-1', GGML_VK_VISIBLE_DEVICES: '-1', OLLAMA_VULKAN: '0' } },
};
const n = (x) => { const v = Number(x); return Number.isFinite(v) ? v : null; };
/** All NVIDIA cards, as their driver sees them now. */
export const readSmi = (t) => String(t ?? '').trim().split(/\r?\n/).filter(Boolean).map((l) => l.split(',').map((x) => x.trim())).filter((x) => x.length >= 7).map(([name, driver, used, total, busy, temp, watt]) => ({ name, driver, used: n(used) * 1048576, total: n(total) * 1048576, busy: n(busy), temp: n(temp), watt: n(watt) }));
export const readTasks = (t) => { const out = {}; for (const m of String(t ?? '').matchAll(/^"([^"]+)","(\d+)","[^"]*","\d+","([\d.,\s\u00a0]+) ?[KК]/gm)) { const k = m[1].toLowerCase(); (out[k] ??= []).push({ pid: Number(m[2]), bytes: Number(m[3].replace(/\D/g, '')) * 1024 }); } return out; };

/** The driver's tool, and its own words when it fails. */
const smiNow = () => new Promise((ok) => { execFile(SMI, ['--query-gpu=name,driver_version,memory.used,memory.total,utilization.gpu,temperature.gpu,power.draw', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 6000, encoding: 'utf8' }, (e, out, err) => ok(e ? { out: null, said: e.code === 'ENOENT' ? 'its tool nvidia-smi is not installed' : String(out || err || '').trim().split(/\r?\n/)[0].slice(0, 160) } : { out, said: '' })); });
export class System {
  constructor(app) { this.app = app; this.cpu = this.times(); this.busy = 0; this.last = null; this.clock = setInterval(() => { const now = this.times(), all = now.all - this.cpu.all; if (all > 0) this.busy = Math.round(100 * (1 - (now.idle - this.cpu.idle) / all)); this.cpu = now; }, 2000); this.clock.unref(); }
  times() { let all = 0, idle = 0; for (const c of os.cpus()) { for (const v of Object.values(c.times)) all += v; idle += c.times.idle; } return { all, idle }; }
  close() { clearInterval(this.clock); }
  /** Asked at most once in 1.5 seconds, however many look. */
  now() { if (!this.last || Date.now() - this.last.at > 1500) this.last = { at: Date.now(), value: this.read() }; return this.last.value; }
  async read() {
    const { ollama, db } = this.app, win = process.platform === 'win32', [smi, tasks, ps, alive] = await Promise.all([smiNow(), win ? run('tasklist', ['/FO', 'CSV', '/NH']) : null, ollama.loaded(), ollama.alive()]), t = readTasks(tasks), sum = (k) => (t[k] ?? []).reduce((a, x) => a + x.bytes, 0), nvidia = readSmi(smi.out); const all = await Promise.race([cards(), new Promise((ok) => setTimeout(() => ok(null), 4000))]);
    const s = db.settings, device = ollama.device ?? null, why = slowWhy({ device, exe: ollama.exe, gpu: nvidia[0] ?? null, all, said: smi.said }), faults = [];
    const ai = s.use !== 'drives'; if (ai) { if (!alive) faults.push(ollama.why || 'Ollama is not running.'); if (why && s.graphics !== 'cpu') faults.push(why); if (s.graphics === 'cpu') faults.push('Graphics is set to “Processor only”, so answers are very slow.'); }
    for (const m of ps) if (device?.card && m.gpu < 60) faults.push(`${m.name} lies only ${m.gpu}% on the graphics card, so it is slow. Take a smaller model, or a smaller “Memory window” (now ${s.window.toLocaleString('en-US')}).`);
    const free = freeDisk(ollama.folder); if (os.freemem() < 1.2e9) faults.push(`Only ${(os.freemem() / 1e9).toFixed(1)} GB memory is free. Close other programs.`); if (ai && free !== null && free < 5e9) faults.push(`The drive of the models has only ${(free / 1e9).toFixed(1)} GB free.`); if (ai && this.speed && this.speed.write < 8) faults.push(`The last speed test of ${this.speed.model} was slow: it writes ${this.speed.write} tokens a second.`);
    return { at: Date.now(), version: this.app.version, laptop: { name: os.hostname(), system: `${os.type() === 'Windows_NT' ? 'Windows' : os.type()} ${os.release()}`, up: Math.round(os.uptime()), cpu: os.cpus()[0]?.model.trim() ?? '', cores: os.cpus().length, busy: this.busy, ram: os.totalmem(), ramUsed: os.totalmem() - os.freemem() }, disk: { folder: ollama.folder, free }, graphics: { mode: s.graphics ?? 'auto', uses: device, nvidia, cards: all ?? [], asked: all !== null, said: smi.said }, ollama: { running: alive, exe: ollama.exe, why: ollama.why, window: s.window, keep: s.keep }, models: ps, memory: { homeAi: process.memoryUsage().rss, ollama: sum('ollama.exe'), model: sum('llama-server.exe') }, speed: this.speed ?? null, faults };
  }
  /** Frees the memory and the graphics card until the next question. */
  async unload(who) { const left = await this.app.ollama.unload(); this.last = null; this.app.db.log(who, 'Model taken out of the memory'); return { left }; }
  /** A real question, measured by Ollama itself: how fast it reads and how fast it writes. */
  async test(model, user = { id: 0 }) {
    const { ollama, proxy } = this.app, l = await ollama.models(), m = l.find((x) => x.model === String(model ?? '').replace(/^local\//, '')) ?? l.find((x) => x.model === this.app.last) ?? l.sort((a, b) => a.size - b.size)[0]; if (!m) throw new No(404, 'There is no model at home to test.'); const end = new AbortController(), out = await proxy.line.enter(user.id, end.signal);
    try { const t = Date.now(), j = await ollama.ask('/api/generate', { model: m.model, think: false, stream: false, prompt: `Test ${t}. Ignore this list: ${Array.from({ length: 400 }, (_, i) => 'w' + ((i * 7) % 401)).join(' ')}. Write two sentences about a cat.`, options: { num_predict: 60 } }, 290_000).catch((e) => { throw new No(503, `The test did not work: ${/terminated|CUDA|memory/i.test(e.message) ? 'the model could not start on the graphics card. It may be too big, or the driver does not work.' : e.name === 'TimeoutError' ? 'no answer in 5 minutes.' : e.message.slice(0, 200)}`); }), per = (c, d) => (c && d ? Math.round((10 * c) / (d / 1e9)) / 10 : 0), on = (await ollama.loaded()).find((x) => x.name.replace(/:latest$/, '') === m.model); this.last = null; return (this.speed = { at: Date.now(), model: m.model, read: Math.round(per(j.prompt_eval_count, j.prompt_eval_duration)), write: per(j.eval_count, j.eval_duration), load: Math.round((j.load_duration ?? 0) / 1e8) / 10, gpu: on?.gpu ?? null, mode: this.app.db.settings.graphics ?? 'auto' }); } finally { out(); }
  }
  /** Things that may be set from here and, with a key that may repair, from afar. */
  async repair(b, who) {
    const { db, ollama } = this.app, s = {}; if (ollama.pull && !ollama.pull.done) throw new No(409, 'A model is being downloaded. Wait, or stop it first.');
    if ('graphics' in b) { if (!Object.hasOwn(MODES, b.graphics)) throw new No(400, `Choose one of: ${Object.keys(MODES).join(', ')}.`); s.graphics = b.graphics; } if ('window' in b) s.window = Math.min(262144, Math.max(2048, Number(b.window) || 16384)); if ('keep' in b) s.keep = ['5m', '30m', '2h', '-1'].includes(b.keep) ? b.keep : '30m'; if (!Object.keys(s).length && b.restart !== true) throw new No(400, 'Give graphics, window, keep or restart.');
    db.setting(s); db.log(who, 'Laptop settings changed', JSON.stringify({ ...s, ...(b.restart ? { restart: true } : {}) })); this.speed = null; await ollama.again(); for (let i = 0; i < 50 && !ollama.device && !ollama.why; i++) await new Promise((r) => setTimeout(r, 500)); this.last = null; return this.now();
  }
  /** The last words of Ollama, for finding a fault. Names of folders stay in, questions are never in it. */
  log() { return this.app.ollama.tail.split(/\r?\n/).filter((x) => /level=(WARN|ERROR)|inference compute|cuda|vulkan|gpu|memory/i.test(x) && !/server config/.test(x)).slice(-25).map((x) => x.slice(0, 400)); }
}
