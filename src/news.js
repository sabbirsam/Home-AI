/** Tells open pages that something changed. One quiet connection for each open page, and nothing is asked again and again: when nothing happens, nothing is sent and nothing is counted. */
const SOON = 1000, BEAT = 25_000;
export class News {
  constructor() { this.all = new Set(); this.what = new Map(); this.soon = null; this.beat = null; }
  add(res, user, owner) {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); res.write('retry: 5000\n\n');
    const x = { res, user, owner }; this.all.add(x); this.beat ??= setInterval(() => { for (const y of this.all) y.res.write(':\n\n'); }, BEAT); this.beat.unref?.();
    res.on('close', () => { this.all.delete(x); if (!this.all.size) { clearInterval(this.beat); this.beat = null; } });
  }
  /** what: log (something was changed), use (a request was counted), now (an answer began or ended). Many within a second become one message. A user hears only of their own use. */
  ring(what, user = 0) {
    if (!this.all.size) return; const s = this.what.get(what) ?? new Set(); this.what.set(what, s); s.add(user);
    this.soon ??= setTimeout(() => { this.soon = null; const w = this.what; this.what = new Map(); for (const x of this.all) { const l = [...w].filter(([k, u]) => x.owner || (k === 'use' && u.has(x.user))).map(([k]) => k); if (l.length) x.res.write(`data: ${JSON.stringify(l)}\n\n`); } }, SOON); this.soon.unref?.();
  }
  close() { clearTimeout(this.soon); clearInterval(this.beat); for (const x of this.all) x.res.end(); this.all.clear(); }
}
