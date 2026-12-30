/** Small tools for all pages. Nothing from a person or a model is ever put in as HTML. */
export const S = { me: null };
export function el(tag, o = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(o)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) n[k] = v; else if (k === 'cls') n.className = v; else if (k in n && !['list', 'form', 'type', 'width', 'height'].includes(k)) n[k] = v; else n.setAttribute(k, v === true ? '' : v); }
  n.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (typeof x === 'number' ? String(x) : x))); return n;
}
export const svg = (tag, o = {}, ...kids) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(o)) if (k.startsWith('on')) n[k] = v; else n.setAttribute(k, v); n.append(...kids); return n; };
/** Shapes for folders and drives. */
const SHAPES = { folder: ['M3 6h6l2 2h10v11H3z'], drive: ['M3 13l3-8h12l3 8v6H3z', 'M3 13h18', 'M17 16h.01'], usb: ['M8 9V3h8v6', 'M6 9h12v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z'], up: ['M12 19V6', 'M6 12l6-6 6 6'], file: ['M6 3h8l4 4v14H6z', 'M14 3v4h4'] };
export const icon = (kind) => svg('svg', { class: `ico ${kind}`, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, ...(SHAPES[kind] ?? SHAPES.file).map((d) => svg('path', { d })));
export const btn = (text, f, cls = '', o = {}) => { const b = el('button', { type: 'button', cls, textContent: text, ...o }); b.onclick = async () => { b.disabled = true; try { await f(b); } catch (e) { toast(e.message); } finally { b.disabled = false; } }; return b; };
export async function ask(how, p, body) {
  let r; try { r = await fetch(p, { method: how, headers: { 'x-home-ai': '1', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Error('Home AI does not answer. Is the laptop on, and are you in the same Wi-Fi?'); }
  const j = await r.json().catch(() => ({})); if (r.status === 401 && S.me?.user) { S.me.user = null; S.again?.(); } if (!r.ok && typeof j.use === 'string' && S.me?.use && j.use !== S.me.use) location.reload(); /* only a refusal says what the server is used for: in other answers “use” are numbers */ if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`); return j;
}
export const get = (p) => ask('GET', p), post = (p, b = {}) => ask('POST', p, b), patch = (p, b) => ask('PATCH', p, b), del = (p) => ask('DELETE', p);
let clock; export function toast(t) { document.querySelector('.toast')?.remove(); const n = el('div', { cls: 'toast', role: 'status', textContent: t }); (document.querySelector('dialog[open]') ?? document.body).append(n); clearTimeout(clock); clock = setTimeout(() => n.remove(), 5000); }
export async function copy(t) { try { await navigator.clipboard.writeText(t); } catch { const a = el('textarea', { value: t }); (document.querySelector('dialog[open]') ?? document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); } toast('Copied'); }
export const copyBox = (text, name = 'Copy') => el('div', { cls: 'copy' }, el('pre', { textContent: text }), btn(name, () => copy(text)));
export const num = (n) => (n ?? 0).toLocaleString('en-US'), gb = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.round(n / 1e6)} MB`);
export const when = (t) => { if (!t) return 'never'; const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
export const field = (label, input, hint) => el('label', { cls: 'f' }, label, input, hint && el('small', { textContent: hint }));
/** A password with an eye to see it. */
export function passBox(o = {}) {
  const i = el('input', { type: 'password', required: true, maxLength: 200, ...o }), eye = el('button', { type: 'button', cls: 'eye' }), draw = () => { const seen = i.type === 'text'; eye.setAttribute('aria-label', seen ? 'Hide the password' : 'Show the password'); eye.title = seen ? 'Hide' : 'Show'; eye.replaceChildren(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z' }), svg('circle', { cx: 12, cy: 12, r: 3 }), ...(seen ? [svg('path', { d: 'M4 4l16 16' })] : []))); };
  eye.onclick = (e) => { e.preventDefault(); i.type = i.type === 'text' ? 'password' : 'text'; draw(); i.focus(); }; draw(); const n = el('div', { cls: 'pass' }, i, eye); n.input = i; return n;
}
/** A new password, written twice, with a sign for what is right already. change(ok) is told each time. */
export function newPass(label, change) {
  const a = passBox({ autocomplete: 'new-password' }), b = passBox({ autocomplete: 'new-password' }), rows = ['At least 6 letters or numbers', 'Both are the same'].map((t) => el('li', {}, el('span', { cls: 'sign', 'aria-hidden': 'true' }), el('span', { textContent: t }))), list = el('ul', { cls: 'checks', 'aria-live': 'polite' }, rows), n = el('div', { cls: 'stack' });
  const look = () => { const x = a.input.value, y = b.input.value, ok = [x.length >= 6, !!x && x === y]; rows.forEach((r, k) => { const bad = k === 1 && y.length > 0 && !ok[1] && (y.length >= x.length || !x.startsWith(y)); r.className = ok[k] ? 'yes' : bad ? 'no' : ''; r.firstChild.textContent = ok[k] ? '✓' : bad ? '✕' : '○'; r.lastChild.textContent = k === 1 && bad ? 'Not the same yet' : ['At least 6 letters or numbers', 'Both are the same'][k]; }); n.ok = ok.every(Boolean); change?.(n.ok); };
  a.input.oninput = b.input.oninput = look; n.append(field(label, a), field('The same again', b), list); n.input = a.input; n.clear = () => { a.input.value = b.input.value = ''; look(); }; look(); return n;
}
export const check = (label, on, f, hint) => { const i = el('input', { type: 'checkbox', checked: on }); if (f) i.onchange = async () => { i.disabled = true; try { await f(i.checked); } catch (e) { i.checked = !i.checked; toast(e.message); } i.disabled = false; }; const n = el('label', { cls: 'c' }, i, el('span', {}, label, hint && el('span', { cls: 'hint' }, el('br'), hint))); n.box = i; return n; };
export const pick = (l, v) => el('select', {}, l.map(([a, b]) => el('option', { value: a, textContent: b, selected: a === v })));
const STATE = { on: ['On', 'good'], paused: ['Paused', 'warn'], blocked: ['Blocked', 'off'], ended: ['Ended', 'off'], wait: ['Waits for you', 'warn'] };
export const tag = (t, c = '') => el('span', { cls: `tag ${c}`, textContent: t }), state = (s) => tag(...STATE[s]);
export const place = (home) => (home ? tag('Home, private', 'good') : tag('Internet'));
export const head = (title, text, ...more) => el('div', { cls: 'head' }, el('div', {}, el('h1', { textContent: title }), text && el('p', { textContent: text })), el('div', { cls: 'row' }, more));
export const card = (title, ...kids) => el('section', { cls: 'card' }, title && el('h2', { textContent: title }), kids);
/** Two columns that fill by themselves, so a short card leaves no hole beside a tall one. On a phone the second comes below the first. */
export const cols = (...l) => el('div', { cls: 'cols' }, l.map((k) => k.flat(3).filter(Boolean)).filter((k) => k.length).map((k) => el('div', { cls: 'col' }, k)));
/** A dialog of our own. `make` gets close(value) and gives the content. */
export function dialog(make) { return new Promise((ok) => { const d = el('dialog'), close = (v) => { d.close(); d.remove(); ok(v); }; d.oncancel = (e) => { e.preventDefault(); close(); }; d.append(make(close, d)); document.body.append(d); d.showModal(); }); }
export const sure = (title, text, yes = 'Yes', bad = true) => dialog((close) => el('div', { cls: 'stack' }, el('h2', { textContent: title }), el('p', { textContent: text }), el('div', { cls: 'end' }, btn('Cancel', () => close(false)), btn(yes, () => close(true), bad ? 'bad' : 'main'))));
/** A form in a dialog. save gives an error by throwing. */
export const form = (title, kids, save, yes = 'Save') => dialog((close) => { const no = el('p', { cls: 'note bad', hidden: true, role: 'alert' }), b = el('button', { cls: 'main', textContent: yes }), f = el('form', {}, el('h2', { textContent: title }), kids, no, el('div', { cls: 'end' }, btn('Cancel', () => close()), b)); f.onsubmit = async (e) => { e.preventDefault(); b.disabled = true; no.hidden = true; try { close((await save()) ?? true); } catch (x) { no.textContent = x.message; no.hidden = false; b.disabled = false; } }; return f; });
/** Sets one group of settings back to how Home AI came. */
export const reset = (what, again, text = 'These settings go back to how Home AI came.') => btn('Back to default', async () => { if (!(await sure('Back to default?', text, 'Set back', false))) return; const r = await post('/api/settings/reset', { what }); toast([r.why, ...(r.notes ?? [])].filter(Boolean).join(' ') || 'Set back.'); again(); }, 'plain');
export const LIMIT = [['minute', 'Requests a minute'], ['day', 'Requests a day'], ['tokensDay', 'Tokens a day'], ['tokensMonth', 'Tokens a month'], ['netDay', 'Requests to the internet a day'], ['once', 'At the same time']];
export function limitsForm(now, hint = 'no own limit') { const l = LIMIT.map(([k, t]) => [k, el('input', { type: 'number', min: 0, value: now?.[k] ?? '', placeholder: hint, inputMode: 'numeric' }), t]), n = el('div', { cls: 'grid' }, l.map(([, i, t]) => field(t, i))); n.read = () => Object.fromEntries(l.filter(([, i]) => i.value !== '').map(([k, i]) => [k, Number(i.value)])); return n; }
export const meter = (title, used, most) => el('div', {}, el('div', { cls: 'soft', textContent: title }), el('div', { cls: 'num', textContent: num(used) }), typeof most === 'number' ? (() => { const i = el('i'); i.style.width = `${Math.min(100, most ? (100 * used) / most : 100)}%`; return [el('div', { cls: 'meter' }, i), el('div', { cls: 'small soft', textContent: `of ${num(most)}, ${num(Math.max(0, most - used))} left` })]; })() : el('div', { cls: 'small soft', textContent: 'no limit' }));
/** Bars for one row of numbers, with the exact ones on touch and in the table below. */
export function bars(rows, f, label, name = (x) => x.name) {
  const W = 900, H = 210, L = 52, B = 24, top = Math.max(1, ...rows.map(f)), step = 10 ** Math.floor(Math.log10(top)), max = Math.ceil(top / step) * step, w = (W - L) / rows.length, y = (v) => 8 + (H - B - 8) * (1 - v / max), box = el('div', { cls: 'chart' }), short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : n), tip = el('div', { cls: 'tip', hidden: true });
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': `${label}. The same numbers stand in the table.` }), txt = el('div');
  for (const v of [0, max / 2, max]) s.append(svg('line', { x1: L, x2: W, y1: y(v), y2: y(v), 'vector-effect': 'non-scaling-stroke' }));
  rows.forEach((r, i) => { const v = f(r), x = L + i * w, bw = Math.min(34, Math.max(2, w - Math.max(2, w * 0.3))), x0 = x + (w - bw) / 2, h = Math.max(v ? 2 : 0, H - B - y(v)), k = Math.min(4, h, bw / 2), b0 = H - B, show = () => { tip.textContent = `${name(r)}: ${num(v)}`; tip.hidden = false; tip.style.left = `${Math.min(88, Math.max(12, (100 * (x + w / 2)) / W))}%`; tip.style.top = `${(100 * Math.max(26, y(v) - 6)) / H}%`; }; const hit = svg('rect', { class: 'hit', x, y: 0, width: w, height: H - B, onpointerenter: show, onpointerdown: show, onpointerleave: () => { tip.hidden = true; } }); s.append(hit, svg('path', { class: 'b', 'pointer-events': 'none', d: h ? `M${x0} ${b0}v${-(h - k)}q0 ${-k} ${k} ${-k}h${bw - 2 * k}q${k} 0 ${k} ${k}v${h - k}z` : '' })); });
  // the words stand outside the drawing, so they are not stretched on a phone
  const t = (text, left, tp, right) => { const n = el('span', { cls: 'small soft', textContent: text }); Object.assign(n.style, { position: 'absolute', left, top: tp, ...(right ? { transform: 'translateX(-100%)' } : {}) }); return n; };
  for (const v of [0, max / 2, max]) if (Number.isInteger(v) || max > 5) box.append(t(short(v), '0', `${(100 * y(v)) / H - 5}%`)); if (rows.length) box.append(t(name(rows[0]), `${(100 * L) / W}%`, '91%'), t(name(rows.at(-1)), '100%', '91%', true));
  box.append(s, tip); return box;
}
export const tableOf = (heads, rows) => el('div', { cls: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, heads.map((h, i) => el('th', { cls: i ? 'r' : '', textContent: h })))), el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c, i) => el('td', { cls: i ? 'r' : '' }, c)))))));
