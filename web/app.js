import { S, btn, el, field, get, post, toast } from './ui.js';
import * as P from './pages.js';
import * as O from './owner.js';
import { chat } from './chat.js';
const root = document.querySelector('#app'), brand = () => el('div', { cls: 'brand' }, el('img', { src: '/icon.svg', alt: '' }), 'Home AI');
const PAGES = { home: ['Home', P.home], chat: ['Chat', chat], keys: ['Keys', P.keys], connect: ['Connect', P.connect], usage: ['My usage', P.usage], account: ['My account', P.account] };
const OWN = { users: ['Users', O.users], allkeys: ['All keys', O.allkeys], allusage: ['All usage', (a, g) => P.usage(a, g, true)], models: ['Models', O.models], providers: ['Providers', O.providers], history: ['History', O.history], settings: ['Settings', O.settings] };
let leave = null, turn = 0;
function gate(kind, token) {
  const name = el('input', { autocomplete: 'username', required: true, maxLength: 30, autocapitalize: 'none' }), pass = el('input', { type: 'password', autocomplete: kind === 'in' ? 'current-password' : 'new-password', required: true, minLength: kind === 'in' ? 1 : 8 }), stay = el('input', { type: 'checkbox', checked: true }), no = el('p', { cls: 'note bad', hidden: true, role: 'alert' }), yes = el('button', { cls: 'main' }), f = el('form');
  const T = { setup: ['Welcome', 'Make your own account first. You are the owner of this server.', 'Make my account'], in: ['Sign in', '', 'Sign in'], up: ['New account', token ? 'You are invited.' : 'The owner approves it, then you can sign in.', 'Create account'], reset: ['New password', 'Choose a new password for your account.', 'Save'] }[kind]; yes.textContent = T[2];
  f.append(...[kind !== 'reset' && field('Name', name, kind === 'in' ? '' : '3 to 30 letters or numbers'), field('Password', pass, kind === 'in' ? '' : 'At least 8 characters. Use one that you use nowhere else.'), kind === 'in' && el('label', { cls: 'c' }, stay, 'Stay signed in on this device'), no, yes].filter(Boolean));
  f.onsubmit = async (e) => { e.preventDefault(); yes.disabled = true; no.hidden = true; try { const b = { name: name.value, pass: pass.value, stay: stay.checked, ...(kind === 'up' && token ? { invite: token } : {}), ...(kind === 'reset' ? { token } : {}) }, r = await post({ setup: '/api/setup', in: '/api/signin', up: '/api/signup', reset: '/api/reset' }[kind], b); history.replaceState(null, '', '/'); if (r.waits) { f.replaceChildren(el('p', { cls: 'note good', textContent: 'Your account is made. Ask the owner to approve it, then sign in.' }), btn('Sign in', () => gate('in'), 'main')); return; } if (kind === 'reset') { toast('Saved. Sign in now.'); return gate('in'); } await begin(); } catch (x) { no.textContent = x.message; no.hidden = false; } yes.disabled = false; };
  root.replaceChildren(el('div', { cls: 'gate' }, el('div', { cls: 'card' }, brand(), el('h1', { textContent: T[0] }), T[1] && el('p', { cls: 'soft', textContent: T[1] }), f, kind === 'in' && S.me.signup ? el('p', {}, el('br'), 'No account yet? ', btn('Create one', () => gate('up'), 'plain')) : kind === 'up' && !token ? el('p', {}, el('br'), btn('I have an account', () => gate('in'), 'plain')) : null))); (kind === 'reset' ? pass : name).focus();
}
async function show() {
  const p = location.hash.slice(1), all = { ...PAGES, ...(S.me.user.role === 'owner' ? OWN : {}) }, key = all[p] ? p : 'home', mine = ++turn; leave?.(); leave = null; document.querySelector('nav')?.classList.remove('open');
  document.querySelectorAll('nav a').forEach((a) => (a.hash === '#' + key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))); document.title = `${all[key][0]}, Home AI`;
  const at = el('div'); try { const l = await all[key][1](at, show); if (mine !== turn) return l?.(); leave = typeof l === 'function' ? l : null; } catch (e) { if (mine !== turn || !S.me.user) return; at.replaceChildren(el('div', { cls: 'stack' }, el('p', { cls: 'note bad', textContent: e.message }), el('div', {}, btn('Try again', show)))); } document.querySelector('main').replaceChildren(at);
}
async function begin() {
  S.me = await get('/api/me'); const h = location.hash; S.again = () => gate('in');
  if (S.me.setup) return S.me.local ? gate('setup') : root.replaceChildren(el('div', { cls: 'gate' }, el('div', { cls: 'card' }, brand(), el('h1', { textContent: 'Almost ready' }), el('p', { textContent: 'The first account is made on the laptop that runs Home AI. Open http://localhost:' + (location.port || 80) + ' there.' }))));
  const t = /^#(invite|reset)=([\w-]+)$/.exec(h); if (t) return gate(t[1] === 'invite' ? 'up' : 'reset', t[2]); if (!S.me.user) return gate('in');
  const link = ([k, [t2]]) => el('a', { href: '#' + k, textContent: t2 }), menu = el('nav', { 'aria-label': 'Pages' }, el('div', { cls: 'row menuhead' }, brand(), btn('Close', () => menu.classList.remove('open'), 'shut')), Object.entries(PAGES).map(link), S.me.user.role === 'owner' && [el('div', { cls: 'sep', textContent: 'For the owner' }), Object.entries(OWN).map(link)], el('div', { cls: 'grow' }), btn('Sign out', async () => { await post('/api/signout'); location.hash = ''; location.reload(); }, 'plain'));
  root.replaceChildren(el('div', { cls: 'top' }, brand(), btn('Menu', () => menu.classList.toggle('open'))), el('div', { cls: 'frame' }, menu, el('main', {}, el('p', { cls: 'wait', textContent: 'Loading' })))); await show();
}
addEventListener('hashchange', () => { if (/^#(invite|reset)=/.test(location.hash)) begin(); else if (S.me?.user) show(); });
begin().catch((e) => root.replaceChildren(el('div', { cls: 'gate' }, el('div', { cls: 'card' }, brand(), el('p', { textContent: e.message }), btn('Try again', () => location.reload(), 'main')))));
