import crypto from 'node:crypto';
import os from 'node:os';

/** An error with a sentence for the person and a status for the program. */
export class No extends Error { constructor(status, message, more = {}) { super(message); this.status = status; Object.assign(this, more); } }
export const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
export const rand = (n = 32) => crypto.randomBytes(n).toString('base64url');
export const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
/** The day by the clock of this laptop: 2026-12-29. */
export const day = (at = Date.now()) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const num = (v, min, max) => { const n = Number(v); return v === null || v === '' || v === undefined ? null : Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : null; };
export const str = (v, max = 200) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, max) : '');
export const json = (t, or = null) => { try { return JSON.parse(t); } catch { return or; } };
export const loopback = (ip) => /^(?:::1|127\.\d+\.\d+\.\d+|::ffff:127\.\d+\.\d+\.\d+)$/.test(ip ?? '');
/** The browser runs on this laptop itself, also when it was opened with the Wi-Fi address. */
export const here = (ip, own = addresses()) => loopback(ip) || own.some((a) => a.ip === String(ip ?? '').replace(/^::ffff:/, ''));
const VIRTUAL = /vEthernet|WSL|VirtualBox|VMware|Hyper-V|Loopback|Bluetooth/i;
/** The addresses of this laptop. The Wi-Fi first. */
export function addresses() {
  const l = Object.entries(os.networkInterfaces()).flatMap(([name, a]) => (a ?? []).filter((x) => x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')).map((x) => ({ name, ip: x.address })));
  const rank = (x) => (VIRTUAL.test(x.name) ? 9 : /wi-?fi|wlan|wireless/i.test(x.name) ? 0 : /^192\.168\.|^10\./.test(x.ip) ? 1 : /^100\./.test(x.ip) ? 5 : 2);
  return l.sort((a, b) => rank(a) - rank(b));
}
export const homeIp = (h) => /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(h);
