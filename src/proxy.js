/** Passes a question on to the model and the answer back, piece by piece, and counts the tokens. The text itself is kept nowhere. */
import { fit, tokens } from './agent.js';
import { isFree } from './providers.js';
import { No } from './util.js';
/** A local model answers one after the other. People take turns, so nobody holds up all the others. */
export class Line {
  constructor(most = 10) { this.most = most; this.busy = false; this.wait = []; this.last = new Map(); this.n = 0; }
  enter(user, signal) {
    if (!this.busy) { this.busy = true; this.last.set(user, ++this.n); return Promise.resolve(() => this.next()); }
    if (this.wait.length >= this.most) throw new No(503, 'Too many questions wait already. Try again in a minute.', { wait: 60 });
    return new Promise((ok, no) => { const w = { user, ok: () => ok(() => this.next()) }; this.wait.push(w); signal.addEventListener('abort', () => { const i = this.wait.indexOf(w); if (i >= 0) { this.wait.splice(i, 1); no(new No(499, 'The app went away.')); } }, { once: true }); });
  }
  next() { let i = -1; this.wait.forEach((w, n) => { if (i < 0 || (this.last.get(w.user) ?? 0) < (this.last.get(this.wait[i].user) ?? 0)) i = n; }); if (i < 0) { this.busy = false; return; } const [w] = this.wait.splice(i, 1); this.last.set(w.user, ++this.n); w.ok(); }
}
const CRASH = /process has terminated|CUDA error|exit status|failed to load/i;
const about = (n) => Math.ceil(n / 3.6);
const textOf = (b) => JSON.stringify([b.messages ?? '', b.system ?? '', b.tools ?? '']).replace(/data:[^"]{200,}|"data":"[^"]{200,}"/g, '').length;
/** The words of an error, in the form the app expects. */
export function fault(style, e) { const s = e instanceof No ? e.status : 500, m = e instanceof No ? e.message : 'Something went wrong in Home AI.'; return style === 'anthropic' ? { type: 'error', error: { type: { 400: 'invalid_request_error', 401: 'authentication_error', 403: 'permission_error', 404: 'not_found_error', 413: 'request_too_large', 429: 'rate_limit_error', 503: 'overloaded_error' }[s] ?? 'api_error', message: m } } : { error: { message: m, type: s === 429 ? 'rate_limit_error' : s >= 500 ? 'server_error' : 'invalid_request_error', code: e.code ?? s } }; }

export class Proxy {
  constructor({ db, ollama, providers, secrets, net = fetch, quiet = 300_000 }) { Object.assign(this, { db, ollama, providers, secrets, net, quiet }); this.line = new Line(); this.rest = new Map(); }
  resting(m) { const now = Date.now(); return (this.rest.get(m.id) ?? 0) > now || (this.rest.get(`all ${m.provider}`) ?? 0) > now || (m.p.kind === 'openrouter' && isFree(m.model) && (this.rest.get(`free ${m.provider}`) ?? 0) > now); }
  /** Who goes on when this internet model cannot answer: the order of the owner, or by itself first the others on the internet and then those at home. A question for a model at home never goes to the internet this way. */
  async others(m, user, k, body, style) {
    const s = this.db.settings; if (m.home || s.switchOn === false) return []; const l = (await this.providers.list()).models.filter((x) => !x.own), pics = JSON.stringify(body.messages ?? '').includes('"image_url"') || JSON.stringify(body.messages ?? '').includes('"type":"image"'), order = s.switchTo?.length ? s.switchTo : [...l.filter((x) => !x.home), ...l.filter((x) => x.home)].map((x) => x.id), out = [];
    for (const id of order) { const x = l.find((y) => y.id === id); if (!x || id === m.id || (x.provider === m.provider && x.model === m.model) || (body.tools?.length && x.tools === false) || (pics && x.sees !== true)) continue; try { const y = this.providers.find(id, user, k); if (style === 'anthropic' && y.p.kind === 'openai') continue; out.push({ ...y, window: x.window }); } catch { /* not for this key */ } } return out;
  }
  /** Limits first. When only the own number of internet questions is used up, a model at home goes on. */
  async enter(keys, k, user, m, body, style) { try { return { m, done: keys.allow(k, user, !m.home) }; } catch (e) { const y = e.limit === 'netDay' ? (await this.others(m, user, k, body, style)).find((x) => x.home) : null; if (!y) throw e; return { m: y, done: keys.allow(k, user, false), from: m, why: e.message.replace(/ Models at home still work\..*$/, '') }; } }
  /** m: from Providers.find. key: its id, or 'chat' for the website. k: the key itself, for its rights. moved(from, to, why): another model answers. */
  async run({ req, res, style, body, m, user, key, k = null, moved = () => {}, done = () => {} }) {
    const first = m;
    const gone = new AbortController(), leave = () => { if (!res.writableFinished) gone.abort(); }; res.on('close', leave);
    const began = Date.now(), count = { tin: null, tout: null, chars: 0 }; let sent = false, result = 'ok', out = null, timer;
    const beat = () => { clearTimeout(timer); timer = setTimeout(() => { result = 'too slow'; gone.abort(); }, this.quiet); };
    /** Asks one model. Throws before anything was sent. */
    const open = async (m) => {
      const secret = m.home ? null : await this.secrets.load(m.provider);
      if (m.p.kind === 'openrouter' && !secret) throw new No(503, 'No OpenRouter key is saved yet. The owner can enter it under Providers.', { next: 'all' });
      if (secret === 'moved') throw new No(503, `The key of ${m.p.name} was saved on another PC. The owner has to enter it again under Providers.`, { next: 'all' });
      if (style === 'anthropic' && m.p.kind === 'openai') throw new No(400, `${m.p.name} cannot be used with Claude Code. Choose a model of Ollama or OpenRouter.`);
      const b = await this.shape(style, body, m, m !== first); if (m.home) out ??= await this.line.enter(user.id, gone.signal);
      beat();
      const base = m.home ? this.ollama.url + '/v1' : m.p.url, extra = style === 'anthropic' ? Object.fromEntries(['anthropic-version', 'anthropic-beta'].filter((h) => req.headers[h]).map((h) => [h, req.headers[h]])) : {};
      const call = async () => { try { return await this.net(base + (style === 'anthropic' ? '/messages' : '/chat/completions'), { method: 'POST', headers: { 'content-type': 'application/json', ...extra, ...this.providers.headers(m.p, secret) }, body: JSON.stringify(b), signal: gone.signal, redirect: 'error' }); }
      catch (e) { if (gone.signal.aborted) { sent = true; throw e; } // the model had begun
         throw new No(503, m.home ? this.ollama.why || 'Ollama is not running on the server.' : `${m.p.name} cannot be reached. Is the internet there?`, { next: 'all' }); } };
      let r = await call(); beat();
      // the model program died while it loaded, mostly because the graphics card was full for a moment. Once more
      if (m.home && r.status >= 500 && CRASH.test(await r.clone().text().catch(() => ''))) { await new Promise((ok) => setTimeout(ok, 3000)); if (gone.signal.aborted) { sent = true; throw new Error('gone'); } r = await call(); beat(); }
      if (!r.ok) throw await this.refused(r, m); return r;
    };
    try {
      const asked = style === 'openai' && body.stream === true && body.stream_options?.include_usage === true; let r, fault1 = null, more = null; const tried = new Set();
      for (let x = first; ;) {
        if (x === first && this.resting(x)) { more = await this.others(first, user, k, body, style); if (more.some((y) => !this.resting(y))) { fault1 = new No(429, `${first.id} has reached its limit.`, { code: 'provider_limit', wait: 60 }); tried.add(x.id); x = more.find((y) => !this.resting(y)); } }
        try { m = x; r = await open(x); break; } catch (e) {
          if (gone.signal.aborted || !(e instanceof No) || !e.next) throw fault1 && e instanceof No && x !== first ? fault1 : e; fault1 ??= e; tried.add(x.id);
          this.rest.set(e.next === 'all' ? `all ${x.provider}` : e.next === 'day' ? `free ${x.provider}` : x.id, e.until ?? Date.now() + Math.min(Math.max(e.wait ?? 60, 15), 900) * 1000);
          more ??= await this.others(first, user, k, body, style); const y = more.find((z) => !tried.has(z.id) && !this.resting(z)); if (!y) { m = first; throw fault1; } x = y;
        }
      }
      if (m !== first) moved(first, m, fault1?.message ?? ''); const by = m !== first ? { 'x-home-ai-model': encodeURIComponent(m.id) } : {};
      sent = true; const type = r.headers.get('content-type') ?? 'application/json';
      if (/event-stream/i.test(type)) {
        res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', ...by }); res.flushHeaders?.();
        let rest = ''; const say = async (t) => { if (!res.write(t)) await new Promise((ok) => { const f = () => { res.off('drain', f); res.off('close', f); ok(); }; res.on('drain', f); res.on('close', f); }); };
        for await (const c of r.body.pipeThrough(new TextDecoderStream())) {
          beat(); const l = (rest + c).split(/\r?\n\r?\n/); rest = l.pop(); let t = '';
          for (const e of l) if (this.read(style, e, count) !== 'numbers' || asked) t += e + '\n\n';
          if (t) await say(t);
        }
        if (rest.trim()) { this.read(style, rest, count); await say(rest + '\n\n'); }
        res.end();
      } else {
        const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* passed on as it is */ }
        if (j) this.numbers(style, j.usage, count); count.chars = j ? JSON.stringify(j.choices ?? j.content ?? '').length : t.length;
        res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...by }); res.end(t);
      }
    } catch (e) {
      if (gone.signal.aborted) result = result === 'ok' ? 'stopped' : result; else result = 'failed';
      if (result === 'too slow' && !res.headersSent) throw new No(504, 'The model did not answer in time.');
      if (res.headersSent) { if (!res.writableEnded && !res.destroyed) { res.write(`data: ${JSON.stringify(fault(style, new No(502, 'The answer broke off.')))}\n\n`); res.end(); } }
      else if (!gone.signal.aborted) throw e;
    } finally {
      clearTimeout(timer); res.off('close', leave); out?.();
      if (sent) { const missing = count.tin === null || count.tout === null; const tin = count.tin ?? about(textOf(body)), tout = count.tout ?? about(count.chars); done(tin + tout); this.db.count({ user: user.id, key, provider: m.provider, model: m.id, net: !m.home, tin, tout, about: missing, ms: Date.now() - began, result }); }
    }
  }
  async shape(style, body, m, stands = false) {
    const b = { ...body, model: m.model };
    // it was written for a model with much more room
    if (stands && style === 'openai' && m.window) { const lim = Math.floor(m.window * 0.3); if (Array.isArray(b.tools)) { let n = 0; b.tools = b.tools.filter((t) => (n += tokens(JSON.stringify(t))) <= lim); if (!b.tools.length) delete b.tools; } const sys = b.messages.filter((x) => x.role === 'system'), rest = b.messages.filter((x) => x.role !== 'system'), used = tokens(JSON.stringify(sys)) + tokens(JSON.stringify(b.tools ?? '')) + Math.min(b.max_tokens ?? 2048, Math.floor(m.window / 4)); b.messages = [...sys, ...fit(rest, Math.max(1000, m.window - used))]; if (b.max_tokens > m.window / 4) b.max_tokens = Math.floor(m.window / 4); }
    if (m.instructions) { if (style === 'anthropic') b.system = typeof b.system === 'string' || !b.system ? [m.instructions, b.system].filter(Boolean).join('\n\n') : [{ type: 'text', text: m.instructions }, ...b.system]; else b.messages = [{ role: 'system', content: m.instructions }, ...(Array.isArray(b.messages) ? b.messages : [])]; }
    if (m.home && style === 'openai') {
      // Ollama refuses a tool that names no fields
      if (Array.isArray(b.tools)) b.tools = b.tools.map((t) => (t?.function ? { ...t, function: { ...t.function, parameters: { type: 'object', ...t.function.parameters, properties: t.function.parameters?.properties ?? {} } } } : t));
      if (b.stream === true) b.stream_options = { ...b.stream_options, include_usage: true };
      // silent thinking makes a small model very slow. The owner can switch it on
      if (!('reasoning_effort' in b) && !this.db.settings.think) { const l = await this.ollama.models().catch(() => []); if (l.find((x) => x.model === m.model.replace(/:latest$/, ''))?.think) b.reasoning_effort = 'none'; }
    }
    return b;
  }
  numbers(style, u, count) { if (!u) return; const i = style === 'anthropic' ? u.input_tokens : u.prompt_tokens, o = style === 'anthropic' ? u.output_tokens : u.completion_tokens; if (Number.isFinite(i)) count.tin = i + (style === 'anthropic' ? (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) : 0); if (Number.isFinite(o)) count.tout = o; }
  /** One event of a stream. 'numbers': it holds only the count, which the app did not ask for. */
  read(style, e, count) {
    const d = e.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join(''); if (!d || d === '[DONE]') return '';
    let j; try { j = JSON.parse(d); } catch { return ''; }
    if (style === 'anthropic') { if (j.type === 'message_start') { this.numbers(style, j.message?.usage, count); count.tout = null; } else if (j.type === 'message_delta') this.numbers(style, { ...j.usage, input_tokens: j.usage?.input_tokens || undefined }, count); else if (j.delta) count.chars += (j.delta.text ?? j.delta.partial_json ?? j.delta.thinking ?? '').length; return ''; }
    this.numbers(style, j.usage, count); for (const c of j.choices ?? []) count.chars += (c.delta?.content ?? '').length + JSON.stringify(c.delta?.tool_calls ?? '').length - 2;
    return j.usage && !(j.choices ?? []).length ? 'numbers' : '';
  }
  async refused(r, m) {
    const t = (await r.text().catch(() => '')).slice(0, 20_000); let w = ''; try { const j = JSON.parse(t); w = String(j.error?.message ?? j.error ?? j.message ?? ''); } catch { /* not JSON */ } w = w.replace(/\s+/g, ' ').slice(0, 300);
    const wait = Number(r.headers.get('retry-after')) || undefined;
    if (!m.home && (r.status === 401 || r.status === 403)) return new No(502, `${m.p.name} did not accept its key. The owner can look under Providers.`, { next: 'all', wait: 300 });
    if (r.status === 402) return new No(402, `${m.p.name} wants money for this model. Choose a free one.`, { next: 'model', wait: 900 });
    // OpenRouter counts the free questions of the whole account for each day (UTC), not for each model
    if (r.status === 429 && !m.home) { const day = /per[- ]day|daily/i.test(w), at = Number(r.headers.get('x-ratelimit-reset')), until = day ? (at > Date.now() && at < Date.now() + 2 * 864e5 ? at : new Date().setUTCHours(24, 0, 0, 0)) : undefined; return new No(429, day ? `${m.p.name}: the free questions of today are used up, for all free models together. They come back at ${new Date(until).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. A model at home works without a limit.` : `${m.p.name}: this model is busy now. Try again later or take another one.`, { code: 'provider_limit', wait: wait ?? 60, next: day ? 'day' : 'model', until }); }
    if (r.status === 404) return new No(404, m.home ? `“${m.model}” is not in the model folder.` : `${m.p.name} does not have “${m.model}” any more. Choose another one.`, { code: 'model', ...(m.home ? {} : { next: 'model', wait: 900 }) });
    if (m.home && CRASH.test(w)) return new No(503, `The model could not start on the graphics card. ${(await this.ollama.rival?.().catch(() => '')) || 'Close programs that use much graphics memory, then try again.'}`);
    if (m.home && /requires more system memory|out of memory|insufficient/i.test(w)) return new No(503, 'This model is too big for this laptop. Take a smaller one.');
    return new No(r.status >= 500 ? 502 : 400, `${m.p.name}: ${w || `error ${r.status}`}`, !m.home && r.status >= 500 ? { next: 'model' } : {});
  }
}
