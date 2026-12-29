/** Hearing and speaking on this laptop. The models lie in the folder “voice”. Without them the page uses the voice of the browser. */
import { fork } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { No } from './util.js';
export class Voice {
  constructor(root, idle = 5 * 60_000) { this.dir = path.join(root, 'voice'); this.idle = idle; this.p = null; this.wait = new Map(); this.n = 0; }
  has(f) { return fs.existsSync(path.join(this.dir, f)); }
  get can() { const e = this.has('engine/node_modules/sherpa-onnx-node/package.json'); return { hears: e ? [...(this.has('hear/encoder.int8.onnx') ? ['en', 'hi'] : []), ...(this.has('hear-bn/encoder.onnx') ? ['bn'] : [])] : [], speaks: e ? [...(this.has('speak/vocoder.int8.onnx') ? ['en', 'hi'] : []), ...(this.has('speak-bn/model.onnx') ? ['bn'] : [])] : [] }; }
  start() {
    if (this.p) return this.p; const p = (this.p = fork(path.join(import.meta.dirname, 'voice-worker.js'), [this.dir], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true }));
    p.on('message', (m) => { this.wait.get(m.id)?.(m); this.wait.delete(m.id); }); const gone = () => { if (this.p === p) this.p = null; for (const f of this.wait.values()) f({ fault: 'The voice stopped.' }); this.wait.clear(); }; p.on('exit', gone); p.on('error', gone); return p;
  }
  ask(m) { clearTimeout(this.clock); return new Promise((ok, no) => { const id = ++this.n, t = setTimeout(() => { this.wait.delete(id); this.stop(); no(new No(504, 'The voice took too long.')); }, 60_000); this.wait.set(id, (r) => { clearTimeout(t); this.clock = setTimeout(() => this.stop(), this.idle); this.clock.unref(); if (r.fault) no(new No(500, `The voice did not work: ${r.fault}`)); else ok(r); }); this.start().send({ ...m, id }); }); }
  async hear(pcm, lang) { if (!this.can.hears.includes(lang)) throw new No(404, 'This language cannot be heard on this laptop.'); return (await this.ask({ do: 'hear', pcm: pcm.toString('base64'), lang })).text; }
  async say(text, lang, voice) {
    if (!this.can.speaks.includes(lang)) throw new No(404, 'This language cannot be spoken on this laptop.'); const r = await this.ask({ do: 'say', text, lang, voice }), b = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + b.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(r.rate, 24); h.writeUInt32LE(r.rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length, 40); return Buffer.concat([h, b]);
  }
  stop() { clearTimeout(this.clock); const p = this.p; this.p = null; p?.kill(); }
}
