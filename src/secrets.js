/** Keys of providers. On Windows only this Windows user on this PC can read them. */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const PS = (how) => `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $i=[Console]::In.ReadToEnd().Trim(); [Console]::Out.Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${how}([Convert]::FromBase64String($i),$null,'CurrentUser')))`;
const dpapi = (how, b64) => new Promise((ok, no) => { const p = execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', PS(how)], { windowsHide: true, timeout: 20_000 }, (e, out) => (e ? no(new Error('Windows could not open it.')) : ok(out.trim()))); p.stdin.end(b64); });
export class Secrets {
  constructor(dir) { this.dir = path.join(dir, 'secrets'); this.m = new Map(); }
  file(id) { return path.join(this.dir, `${id.replace(/[^\w-]/g, '')}.dat`); }
  async set(id, v) {
    fs.mkdirSync(this.dir, { recursive: true }); const b = Buffer.from(v).toString('base64');
    fs.writeFileSync(this.file(id), process.platform === 'win32' ? 'win ' + (await dpapi('Protect', b)) : 'raw ' + b, { mode: 0o600 }); this.m.set(id, v);
  }
  /** null: there is none. 'moved': it was saved on another PC. */
  async load(id) {
    if (this.m.has(id)) return this.m.get(id);
    let t; try { t = fs.readFileSync(this.file(id), 'utf8'); } catch { return null; }
    const [how, b] = t.split(' ');
    try { const v = Buffer.from(how === 'win' ? await dpapi('Unprotect', b) : b, 'base64').toString(); this.m.set(id, v); return v; } catch { return 'moved'; }
  }
  has(id) { return fs.existsSync(this.file(id)); }
  remove(id) { this.m.delete(id); fs.rmSync(this.file(id), { force: true }); }
}
