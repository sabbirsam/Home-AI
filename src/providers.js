/** Where models come from, and what each is called for apps. */
import { No, json, str } from './util.js';
export const isFree = (id) => id === 'openrouter/free' || /:free$/.test(id);
const KEEP = 36e5;
export class Providers {
  constructor(db, ollama, secrets, net = fetch) { this.db = db; this.ollama = ollama; this.secrets = secrets; this.net = net; this.lists = new Map(); }
  get(id) { const p = this.db.one('SELECT * FROM providers WHERE id=?', id); if (!p) throw new No(404, 'This provider does not exist.'); return p; }
  all() { return this.db.all("SELECT * FROM providers ORDER BY kind='ollama' DESC, kind='openrouter' DESC, name"); }
  /** The name for apps: local/ at home, free/ for free ones of OpenRouter. */
  id(p, model) { return p.kind === 'ollama' ? `local/${model}` : p.kind === 'openrouter' && isFree(model) ? `free/${model}` : `${p.id}/${model}`; }
  /** Everything a provider offers now. */
  async offers(p, fresh = false) {
    if (p.kind === 'ollama') return this.ollama.models();
    const had = this.lists.get(p.id); if (had && !fresh && Date.now() - had.at < KEEP) return had.list;
    const key = await this.secrets.load(p.id), r = await this.net(p.url + '/models', { headers: key && key !== 'moved' ? { authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(15_000), redirect: 'error' });
    if (!r.ok) throw new No(502, r.status === 401 ? `${p.name} does not accept the key.` : `${p.name} answered with error ${r.status}.`);
    const j = await r.json(), list = (Array.isArray(j?.data) ? j.data : Array.isArray(j) ? j : []).filter((m) => m?.id && !/embed|whisper|tts|moderation/i.test(m.id)).map((m) => ({ model: str(m.id, 200), title: str(m.name, 120), created: Number(m.created) || 0, window: Number(m.context_length ?? m.context_window) || null, tools: m.supported_parameters ? m.supported_parameters.includes('tools') : null, sees: m.architecture?.input_modalities ? m.architecture.input_modalities.includes('image') : null, talks: m.architecture?.output_modalities ? m.architecture.output_modalities.includes('text') : true, free: p.kind === 'openrouter' ? isFree(m.id) : null })).filter((m) => m.talks);
    this.lists.set(p.id, { at: Date.now(), list }); return list;
  }
  picks(p) { return this.db.all('SELECT model FROM picks WHERE provider=? ORDER BY model', p.id).map((x) => x.model); }
  /** All models that apps may use, with their names. What cannot be asked now is told in `faults`. */
  async list() {
    const out = [], faults = {};
    for (const p of this.all().filter((x) => x.state === 'on')) {
      if (p.kind === 'openrouter') { const k = await this.secrets.load(p.id); if (!k || k === 'moved') { faults[p.id] = k ? 'The OpenRouter key was saved on another PC. It has to be entered again.' : 'No OpenRouter key is entered yet.'; continue; } } // what cannot answer is not offered
      let l = []; try { l = await this.offers(p); } catch (e) { faults[p.id] = e instanceof No ? e.message : p.kind === 'ollama' ? this.ollama.why || 'Ollama is not running.' : `${p.name} cannot be reached. Is the internet there?`; }
      if (p.kind === 'ollama' && !l.length && !faults[p.id]) faults[p.id] = 'There is no Ollama model in the chosen folder yet.';
      if (p.kind !== 'ollama') { const know = new Map(l.map((m) => [m.model, m])), gone = l.length > 0; l = this.picks(p).filter((m) => !(p.kind === 'openrouter' && p.free && !isFree(m))).filter((m) => know.has(m) || !gone).map((m) => know.get(m) ?? { model: m, window: null, tools: null, sees: null, created: 0 }); }
      for (const m of l) out.push({ ...m, id: this.id(p, m.model), provider: p.id, from: p.name, home: p.kind === 'ollama' });
    }
    for (const o of this.db.all("SELECT * FROM models WHERE state='on' ORDER BY name")) { const m = out.find((x) => x.provider === o.provider && x.model === o.model && !x.own); if (m) out.push({ ...m, id: o.name, own: true, users: json(o.users) }); }
    return { models: out.sort((a, b) => Number(b.home) - Number(a.home) || Number(!!b.own) - Number(!!a.own) || a.id.localeCompare(b.id)), faults };
  }
  /** The model a talk begins with: the own choice of this person, else the one the owner set for everybody, else the first. */
  start(models, user) { const has = (id) => id && models.some((m) => m.id === id), own = this.db.meta(`model ${user.id}`), all = this.db.settings.model; return { model: has(own) ? own : has(all) ? all : models[0]?.id ?? '', mine: !!has(own), all: has(all) ? all : '' }; }
  /** For apps that name no model, or “default”. */
  async startFor(user, key) { const l = (await this.list()).models.filter((m) => this.may(m, user, key)); return this.start(l, user).model; }
  may(m, user, key) { if (user.role !== 'owner' && m.home && this.db.settings.hidden.includes(m.id)) return false; const p = key && json(key.providers), l = key && json(key.models); return (!m.users || user.role === 'owner' || m.users.includes(user.id)) && (!p || p.includes(m.provider)) && (!l || l.includes(m.id)); }
  /** The model an app asked for. It needs no line to the provider. */
  find(id, user, key) {
    const name = str(id, 250), own = this.db.one("SELECT * FROM models WHERE name=? AND state='on'", name); let p, model, users = null, instructions = '';
    if (own) { p = this.get(own.provider); model = own.model; users = json(own.users); instructions = own.instructions; }
    else { const at = name.indexOf('/'), head = name.slice(0, at), rest = name.slice(at + 1); if (at < 1 || !rest) throw new No(404, `There is no model “${name || '(none)'}”. Names look like local/qwen3.5:9b or free/openrouter/free. Ask /v1/models for the list.`, { code: 'model' }); p = this.db.one('SELECT * FROM providers WHERE id=?', { local: 'ollama', free: 'openrouter' }[head] ?? head); model = rest; if (!p || (head === 'free' && !isFree(rest)) || this.id(p, rest) !== name) throw new No(404, `There is no model “${name}”. Ask /v1/models for the list.`, { code: 'model' }); }
    if (p.state !== 'on') throw new No(403, `${p.name} is switched off by the owner.`, { code: 'model' });
    if (p.kind === 'openrouter' && p.free && !isFree(model)) throw new No(403, 'Only free models are allowed here.', { code: 'model' });
    if (p.kind !== 'ollama' && !this.db.one('SELECT 1 x FROM picks WHERE provider=? AND model=?', p.id, model)) throw new No(403, `“${name}” is not switched on. The owner can do that under Models.`, { code: 'model' });
    const m = { id: name, provider: p.id, model, users, home: p.kind === 'ollama', p, instructions };
    if (!this.may(m, user, key)) throw new No(403, `This ${key ? 'key' : 'account'} may not use “${name}”.`, { code: 'model' });
    return m;
  }
  /** Is the key of this provider good? */
  async test(p, key) {
    const r = await this.net(p.kind === 'openrouter' ? p.url + '/key' : p.url + '/models', { headers: key ? { authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(15_000), redirect: 'error' }).catch(() => { throw new No(502, `${p.name} cannot be reached. Is the internet there?`); });
    if (r.status === 401 || r.status === 403) throw new No(400, `${p.name} does not accept this key.`);
    if (!r.ok) throw new No(502, `${p.name} answered with error ${r.status}.`);
    const d = (await r.json().catch(() => null))?.data; return p.kind === 'openrouter' && d ? { free: d.free_model_daily_requests ?? null, limit: d.limit ?? null, paid: d.is_free_tier === false } : {};
  }
  headers(p, key) { return key ? { authorization: `Bearer ${key}`, ...(p.kind === 'openrouter' ? { 'x-title': 'Home AI' } : {}) } : {}; }
}
