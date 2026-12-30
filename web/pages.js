import { S, bars, btn, card, check, copy, cols, copyBox, del, dialog, el, field, form, get, head, limitsForm, meter, newPass, num, passBox, patch, pick, place, post, state, sure, svg, tableOf, tag, toast, when } from './ui.js';
import { qr } from './qr.js';
const go = (p) => { location.hash = p; };

export async function home(at) {
  const [h, ml] = await Promise.all([get('/api/home'), get('/api/models')]), owner = S.me.user.role === 'owner';
  at.append(head(`Hello, ${S.me.user.name}`, h.running ? 'The AI on this server is ready.' : 'The AI at home does not run now.', btn('New key', () => newKey(() => go('keys')), 'main'), btn('Chat', () => go('chat')), S.me.user.drives && btn('Drives', () => go('drives'))),
    el('div', { cls: 'stack' },
      owner && h.waits ? el('div', { cls: 'note warn row' }, el('span', { textContent: h.waits === 1 ? 'One new account waits for you.' : `${h.waits} new accounts wait for you.` }), btn('Look', () => go('users'))) : null,
      !h.running && (!owner || h.sources.some((s) => s.home && s.on)) ? el('div', { cls: 'note bad row' }, el('span', { textContent: h.why || 'Ollama is not running.' }), owner && btn('Open settings', () => go('settings'))) : null,
      h.slow ? el('div', { cls: 'note bad row' }, el('span', { textContent: h.slow }), owner && btn('Look at the status', () => go('status'))) : h.loaded.some((m) => m.gpu < 60) && el('p', { cls: 'note warn', textContent: `${h.loaded.find((m) => m.gpu < 60).name} lies only ${h.loaded.find((m) => m.gpu < 60).gpu}% in the graphics card, so it is slow. Take a smaller model, or a smaller “Memory window” under Settings, for example 16,384.` }),
      el('div', { cls: 'grid tiles' }, card(null, meter('Requests today', h.use.day, h.limits.day)), card(null, meter('Tokens today', h.use.tokensDay, h.limits.tokensDay)), card(null, meter('To the internet today', h.use.netDay, h.limits.netDay)), card(null, el('div', { cls: 'soft', textContent: 'My keys' }), el('div', { cls: 'num', textContent: num(h.keys) }), el('a', { cls: 'small', href: '#keys', textContent: 'See them' }))),
      owner && await recent(),
      card('Models you can use', ml.models.length ? modelList(ml.models) : el('p', { cls: 'soft', textContent: owner ? 'None yet. Choose the model folder under Settings, or switch on OpenRouter under Providers.' : 'None yet. Ask the owner.' })),
      owner && card('Where answers come from', el('div', { cls: 'list' }, h.sources.map((s) => el('div', { cls: 'item' }, el('div', { cls: 'row' }, el('strong', { textContent: s.name }), place(s.home)), s.on ? tag('On', 'good') : tag('Off')))), el('p', {}, el('br'), el('a', { href: '#providers', textContent: 'Switch them on or off' }))),
      card('Model in memory', h.loaded.length ? h.loaded.map((m) => el('p', {}, el('span', { cls: 'mono', textContent: m.name }), ` ${m.gpu}% on the graphics card`)) : el('p', { cls: 'soft', textContent: h.running ? 'None. The first question loads one, that takes a moment.' : 'None.' }))));
}

/** Who asks which model now, and the last questions. Only names and numbers, never the words. */
export async function recent() {
  const r = await get('/api/recent'), ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min`; };
  return card('Now and lately', el('div', { cls: 'stack' }, r.now.length ? el('div', { cls: 'list' }, r.now.map((x) => el('div', { cls: 'item' }, el('div', {}, el('div', { cls: 'row' }, el('strong', { textContent: x.user }), el('span', { cls: 'work' }), `is asking ${x.model.replace(/^local\//, '')}`), el('div', { cls: 'small soft', textContent: x.key })), el('span', { cls: 'small', textContent: `for ${ago(x.at)}` })))) : el('p', { cls: 'soft', textContent: 'Nobody asks anything at this moment.' }),
    r.last.length > 0 && el('details', { open: localStorage.getItem('lately') !== 'shut', ontoggle: (e) => localStorage.setItem('lately', e.target.open ? 'open' : 'shut') }, el('summary', { textContent: 'The last questions' }), tableOf(['When', 'Who', 'With', 'Model', 'Tokens', 'Took'], r.last.slice(0, 12).map((x) => [when(x.at), x.user, x.key, x.model, num(x.tin + x.tout), x.result === 'ok' ? `${(x.ms / 1000).toFixed(1)} s` : tag(x.result, 'warn')])))));
}

const uses = (k) => (k.models ? `${k.models.length} chosen model${k.models.length > 1 ? 's' : ''}` : k.providers ? k.providers.join(', ') : 'all models');
export async function keys(at, again) {
  const r = await get('/api/keys');
  at.append(head('Keys', 'One key for each app or device. Then you can stop one without the others.', btn('New key', () => newKey(again), 'main')),
    r.keys.length ? card(null, el('div', { cls: 'list' }, r.keys.map((k) => keyRow(k, again)))) : card('No key yet', el('p', { textContent: 'Make one, copy it together with the address, and paste both into Speakle, VS Code or another app.' })));
}
export function keyRow(k, again, owner = false) {
  const save = async (b) => { await patch(`/api/keys/${k.id}`, b); again(); };
  return el('div', { cls: 'item' }, el('div', {}, el('div', { cls: 'row' }, el('strong', { textContent: k.name }), state(k.state), owner && el('span', { cls: 'soft', textContent: `made by ${k.user}` })),
    el('div', { cls: 'small soft', textContent: `…${k.tail}, ${uses(k)}${k.conns ? ', and connectors' : ''}. Made ${when(k.made)}, last used ${when(k.used)}${k.ends ? `, ends ${new Date(k.ends).toLocaleDateString('en-GB')}` : ''}.` }),
    el('div', { cls: 'small', textContent: `Today ${num(k.use.day)} requests, ${num(k.use.tokensDay)} tokens. This month ${num(k.use.tokensMonth)} tokens.` })),
  el('div', { cls: 'row' }, owner ? btn(k.own === 'blocked' ? 'Unblock' : 'Block', () => save({ state: k.own === 'blocked' ? 'on' : 'blocked' })) : k.own !== 'blocked' && btn(k.own === 'on' ? 'Pause' : 'Switch on', () => save({ state: k.own === 'on' ? 'paused' : 'on' })),
    btn('Change', () => { const n = el('input', { value: k.name, maxLength: 40 }), l = limitsForm(k.limits), e = el('input', { type: 'date', value: k.ends ? new Date(k.ends).toISOString().slice(0, 10) : '' }), cn = check('May use my connectors', k.conns, null, 'For Speakle and other apps. Whoever has this key can then work with your Slack, Hostinger and so on.'); const lp = pick([['', 'May not see it'], ['see', 'May see how it is doing'], ['repair', 'May see it and repair settings']], k.laptop ?? ''), own = !owner && S.me.user.role === 'owner'; return form(`Change “${k.name}”`, [field('Name', n), !owner && cn, own && field('This laptop', lp, 'For looking at memory and graphics card from another device: GET /v1/status. Repair: graphics card, memory window, start Ollama again. Never files.'), l, field('Ends on', e, 'Empty: it does not end.')], () => save({ name: n.value, limits: l.read(), ends: e.value, ...(owner ? {} : { conns: cn.box.checked, ...(own ? { laptop: lp.value } : {}) }) })); }),
    btn('Delete', async () => { if (await sure(`Delete “${k.name}”?`, 'Apps with this key stop at once. This cannot be taken back.', 'Delete')) { await del(`/api/keys/${k.id}`); again(); } }, 'bad')));
}
export async function newKey(then, only) {
  const [m] = await Promise.all([get('/api/models')]), n = el('input', { maxLength: 40, placeholder: 'For example: Speakle', required: true }), prov = [...new Map(m.models.map((x) => [x.provider, x.from]))], what = pick([['', 'All models'], ...prov.map(([id, t]) => [`p ${id}`, `Only ${t}`]), ['m', 'Only models I choose']], only ? 'm' : ''), box = el('div', { cls: 'picks', hidden: !only }), l = limitsForm({}), e = el('input', { type: 'date' });
  const cs = m.models.map((x) => { const c = check(el('span', {}, el('span', { cls: 'mono', textContent: x.id }), ' ', tag(x.from), ' ', place(x.home)), only === x.id); c.id2 = x.id; return c; }); box.append(...cs); what.onchange = () => { box.hidden = what.value !== 'm'; };
  const cn = check('May use my connectors', false, null, 'For Speakle and other apps. Whoever has this key can then work with your Slack, Hostinger and so on.');
  const r = await form('New key', [field('Name', n), field('What it may use', what), box, cn, el('details', {}, el('summary', { textContent: 'Own limits and an end date' }), el('div', { cls: 'stack' }, l, field('Ends on', e, 'Empty: it does not end.')))], () => { const ch = cs.filter((c) => c.box.checked).map((c) => c.id2); if (what.value === 'm' && !ch.length) throw new Error('Choose at least one model.'); return post('/api/keys', { name: n.value, conns: cn.box.checked, limits: l.read(), ends: e.value || null, ...(what.value === 'm' ? { models: ch } : what.value ? { providers: [what.value.slice(2)] } : {}) }); }, 'Make the key');
  if (!r?.key) return;
  await dialog((close) => el('div', { cls: 'stack' }, el('h2', { textContent: 'Your key is ready' }), el('div', {}, el('strong', { textContent: 'URL' }), copyBox(r.url)), el('div', {}, el('strong', { textContent: 'Key' }), copyBox(r.key)), el('p', { cls: 'note warn', textContent: 'You cannot see this key again. If you lose it, make a new one.' }), el('div', { cls: 'end' }, btn('Copy both', () => copy(`URL: ${r.url}\nKey: ${r.key}`), 'main'), btn('Done', () => close()))));
  then?.();
}

/** Every model with its provider: talk to it, or make a key for it. */
export const modelList = (m) => el('div', { cls: 'list' }, m.map((x) => el('div', { cls: 'item' }, el('div', {}, el('div', { cls: 'mono', textContent: x.id }), el('div', { cls: 'row small' }, tag(x.from), place(x.home), x.tools === false && tag('talks only', 'warn'))), el('div', { cls: 'row' }, btn('Chat', () => { S.wish = x.id; go('chat'); }), btn('Make a key', () => newKey(null, x.id), 'main')))));
const qrPic = (code, site) => svg('svg', { class: 'qr', viewBox: `0 0 ${code.length + 8} ${code.length + 8}`, role: 'img', 'aria-label': `QR code for ${site}` }, svg('path', { fill: '#000', 'shape-rendering': 'crispEdges', d: code.flatMap((r, y) => r.map((b, x) => (b ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('') }));
export async function connect(at) {
  if (S.me.use === 'drives') { const c = qr(S.me.site); return void at.append(head('Connect', 'Open the shared drives on another device.'), cols([card('Phone or another laptop', el('div', { cls: 'stack' }, el('p', { textContent: 'In the same Wi-Fi, open this address or scan the code, and sign in.' }), copyBox(S.me.site), c && qrPic(c, S.me.site)))])); }
  const m = (await get('/api/models')).models, { site, url } = S.me, name = m[0]?.id ?? 'local/MODEL', code = qr(site);
  const pic = code && qrPic(code, site);
  const env = JSON.stringify({ env: { ANTHROPIC_BASE_URL: site, ANTHROPIC_AUTH_TOKEN: 'YOUR-KEY', ANTHROPIC_API_KEY: '', ANTHROPIC_MODEL: name, ANTHROPIC_DEFAULT_OPUS_MODEL: name, ANTHROPIC_DEFAULT_SONNET_MODEL: name, ANTHROPIC_DEFAULT_HAIKU_MODEL: name } }, null, 2);
  at.append(head('Connect', 'Make a key first. Then copy what your app asks for.', btn('New key', () => newKey(), 'main')), cols(
    [card('Speakle', el('div', { cls: 'stack' }, el('p', { textContent: 'AI page, Add an AI, “AI on another PC or server”. Paste the URL and your key. Speakle finds the models by itself.' }), copyBox(url))),
    card('Phone or another laptop', el('div', { cls: 'stack' }, el('p', { textContent: 'In the same Wi-Fi, open this address or scan the code, and sign in.' }), copyBox(site), pic)),
    card('Other apps', el('div', { cls: 'stack' }, el('p', { textContent: 'Choose “OpenAI compatible”, or “custom address”.' }), copyBox(url), el('p', { textContent: 'A model name, for example:' }), copyBox(name)))],
    [card('VS Code with Claude Code', el('div', { cls: 'stack' }, el('p', { textContent: 'For one project only: save this as .claude/settings.local.json in that project and put your key in. Keep the file out of git. Without the file, Claude is as before.' }), copyBox(env), el('p', { cls: 'hint', textContent: 'It needs a big memory window and sends many requests. Small models are weak at it.' }))),
    card('Models you can use', m.length ? el('div', { cls: 'long' }, modelList(m)) : el('p', { cls: 'soft', textContent: 'No model yet. The owner adds them.' }))]));
}

const WORD = { days: 'Day', keys: 'Key', models: 'Model', users: 'User', providers: 'Provider' };
export async function usage(at, again, all = false) {
  let days = '30', by = 'tokens'; const box = el('div', { cls: 'stack' }), d = pick([['7', '7 days'], ['30', '30 days'], ['365', '12 months']], days), b = pick([['tokens', 'Tokens'], ['n', 'Requests']], by); d.setAttribute('aria-label', 'Time'); b.setAttribute('aria-label', 'What is counted'); d.style.width = b.style.width = 'auto';
  const link = el('a', { textContent: 'Download as CSV', download: '' });
  const draw = async () => {
    const u = await get(`/api/usage?days=${days}${all ? '&scope=all' : ''}`), f = (x) => (by === 'n' ? x.n : x.tin + x.tout), sum = (k) => u.days.reduce((n, x) => n + x[k], 0); link.href = `/api/usage.csv?days=${days}${all ? '&scope=all' : ''}`;
    const t = (k) => card(`By ${WORD[k].toLowerCase()}`, u[k].length ? tableOf([WORD[k], 'Requests', 'Tokens in', 'Tokens out'], u[k].map((x) => [x.name, num(x.n), num(x.tin), num(x.tout)])) : el('p', { cls: 'soft', textContent: 'Nothing yet.' }));
    box.replaceChildren(el('div', { cls: 'grid tiles' }, [['Requests', sum('n')], ['Tokens in', sum('tin')], ['Tokens out', sum('tout')]].map(([a, v]) => card(null, el('div', { cls: 'soft', textContent: a }), el('div', { cls: 'num', textContent: num(v) })))),
      card(by === 'n' ? 'Requests' : 'Tokens, in and out', bars(u.days, f, by === 'n' ? 'Requests' : 'Tokens', (x) => (x.name.length === 7 ? new Date(x.name + '-15').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : new Date(x.name + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })))),
      cols(all ? [t('users'), t('models')] : [t('keys')], all ? [t('keys'), t('providers')] : [t('models')]), el('details', { cls: 'card' }, el('summary', { textContent: 'Every day as a table' }), tableOf(['Day', 'Requests', 'Tokens in', 'Tokens out'], [...u.days].reverse().filter((x) => x.n).map((x) => [x.name, num(x.n), num(x.tin), num(x.tout)]))));
  };
  d.onchange = () => { days = d.value; draw().catch((e) => toast(e.message)); }; b.onchange = () => { by = b.value; draw().catch((e) => toast(e.message)); };
  at.append(head(all ? 'All usage' : 'My usage', 'Only numbers are kept, never what was written.', d, b, link), box); await draw();
}

export async function account(at, again) {
  const a = await get('/api/account'), yes = el('button', { cls: 'main', textContent: 'Save new password' }), o = passBox({ autocomplete: 'current-password' }), n = newPass('New password', (ok) => { yes.disabled = !ok; }), f = el('form', { cls: 'stack' }, field('Old password', o), n, yes);
  f.onsubmit = async (e) => { e.preventDefault(); try { await post('/api/account/pass', { old: o.input.value, pass: n.input.value }); o.input.value = ''; n.clear(); toast('Saved. Other devices are signed out.'); again(); } catch (x) { toast(x.message); } };
  const kind = (t = '') => `${/iPhone|iPad/.test(t) ? 'iPhone or iPad' : /Android/.test(t) ? 'Android' : /Windows/.test(t) ? 'Windows' : /Mac/.test(t) ? 'Mac' : 'A device'}, ${/Edg\//.test(t) ? 'Edge' : /Firefox/.test(t) ? 'Firefox' : /Chrome/.test(t) ? 'Chrome' : /Safari/.test(t) ? 'Safari' : 'browser'}`;
  at.append(head('My account', `Signed in as ${a.name}.`, btn('Sign out', async () => { await post('/api/signout'); location.reload(); })), cols([card('Password', f)], [card('Signed-in devices', el('div', { cls: 'list' }, a.sessions.map((s) => el('div', { cls: 'item' }, el('div', {}, el('strong', { textContent: kind(s.agent) }), s.here && [' ', tag('this one', 'good')], el('div', { cls: 'small soft', textContent: `${s.ip.replace('::ffff:', '')}, last seen ${when(s.seen)}` })), !s.here && btn('Sign out', async () => { await del(`/api/account/sessions/${s.id}`); again(); })))))]));
}
