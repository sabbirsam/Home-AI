/** Hearing and speaking. The sound goes only to the laptop that runs Home AI, and is not kept. */
import { btn, dialog, el, get, pick, svg, toast } from './ui.js';
export const LANGS = { en: 'English', bn: 'বাংলা', hi: 'हिन्दी' }; let can = null, ctx = null, turn = 0;
export const able = async () => (can ??= await get('/api/voice').catch(() => ({ hears: [], speaks: [] })));
export const lang = () => localStorage.getItem('voice lang') ?? 'en', setLang = (l) => localStorage.setItem('voice lang', l);
export const langOf = (t) => ((t.match(/[\u0980-\u09ff]/g) ?? []).length > 5 ? 'bn' : (t.match(/[\u0900-\u0963\u0966-\u097f]/g) ?? []).length > 5 ? 'hi' : 'en');
/** Why the microphone cannot be used here, or ''. */
export const noMic = () => (navigator.mediaDevices?.getUserMedia ? '' : 'Browsers give the microphone only to safe addresses (https), or on the laptop itself. On your phone use the microphone key of its keyboard. Reading aloud works here.');
const audio = () => (ctx ??= new AudioContext());
/** Records until the person is quiet, or stop() is called. level(0..1) is told on the way. Gives sound of 16,000 values a second, or null when nobody spoke. */
export async function listen({ level, quiet = 1100, wait = 12_000, signal } = {}) {
  const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), c = new AudioContext({ sampleRate: 16000 }); await c.audioWorklet.addModule('/mic-worklet.js'); const n = new AudioWorkletNode(c, 'mic'), src = c.createMediaStreamSource(s), all = []; let spoke = 0, still = 0, floor = 0.006, first = -1;
  src.connect(n); const end = () => { s.getTracks().forEach((t) => t.stop()); c.close().catch(() => {}); };
  await new Promise((ok) => { const t = setTimeout(ok, 90_000); signal?.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true }); n.port.onmessage = ({ data }) => { let e = 0; for (const v of data) e += v * v; e = Math.sqrt(e / data.length); level?.(Math.min(1, e * 8)); all.push(data); const loud = e > Math.max(0.012, floor * 3); if (!loud) floor = floor * 0.95 + e * 0.05; if (loud) { spoke += 100; still = 0; if (first < 0) first = all.length; } else { still += 100; if (spoke < 200 && still > 500) { spoke = 0; first = -1; } } if ((spoke >= 200 && still >= quiet) || (spoke < 200 && all.length * 100 > wait)) { clearTimeout(t); ok(); } }; }); end();
  if (spoke < 200) return null; const from = Math.max(0, first - 4), l = all.slice(from), out = new Int16Array(l.length * 1600); l.forEach((b, i) => { for (let k = 0; k < 1600; k++) out[i * 1600 + k] = Math.max(-1, Math.min(1, b[k])) * 32767; }); return out;
}
export async function understand(pcm, l = lang()) { const r = await fetch(`/api/voice/hear?lang=${l}`, { method: 'PUT', headers: { 'x-home-ai': '1' }, body: pcm.buffer }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j.text; }
const plain = (t) => t.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\|.*\|/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, ' ').replace(/^[#>\-*\s]+/gm, '').replace(/[*_`~|]/g, '').replace(/\p{Extended_Pictographic}|\ufe0f/gu, '').replace(/\s+/g, ' ').trim();
export const sentences = (t) => (plain(t).match(/[^.!?।]+(?:[.!?।]+|$)/g) ?? []).flatMap((s) => (s.length > 260 ? s.match(/.{1,240}(?:\s|$)/g) ?? [s] : [s])).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
export function hush() { turn++; globalThis.speechSynthesis?.cancel(); playing?.stop(); playing = null; } let playing = null;
/** Speaks piece after piece; the next one is made while one sounds. */
export async function speak(text) {
  hush(); const mine = turn, a = audio(); await a.resume(); const c = await able(), l = sentences(text), make = async (t) => { const g = langOf(t); if (!c.speaks.includes(g)) return t; const r = await fetch('/api/voice/say', { method: 'POST', headers: { 'x-home-ai': '1', 'content-type': 'application/json' }, body: JSON.stringify({ text: t, lang: g, voice: 6 }) }); return r.ok ? a.decodeAudioData(await r.arrayBuffer()) : t; };
  let next = l.length ? make(l[0]).catch(() => l[0]) : null; for (let i = 0; i < l.length; i++) { const b = await next; if (mine !== turn) return false; next = i + 1 < l.length ? make(l[i + 1]).catch(() => l[i + 1]) : null; await new Promise((ok) => { if (typeof b === 'string') { if (!globalThis.speechSynthesis) return ok(); const u = new SpeechSynthesisUtterance(b); u.lang = { en: 'en-US', bn: 'bn-BD', hi: 'hi-IN' }[langOf(b)]; u.onend = u.onerror = ok; speechSynthesis.speak(u); return; } const s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.onended = ok; playing = s; s.start(); }); if (mine !== turn) return false; } return true;
}
export const mic = () => svg('svg', { class: 'ico', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z' }), svg('path', { d: 'M6 11v1a6 6 0 0 0 12 0v-1M12 18v3' })), wave = () => svg('svg', { class: 'ico', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4' }));
/** Talking back and forth. send(text) gives the answer as text. */
export async function talkMode(send) {
  const c = await able(); if (noMic()) return toast(noMic()); if (!c.hears.length) return toast('The voice parts are not in the folder “voice” of Home AI.'); audio().resume(); let over = false, stop = null;
  await dialog((close, d) => {
    d.classList.add('voice'); const ball = el('div', { cls: 'ball' }), say = el('h2', { textContent: 'I am listening', role: 'status' }), you = el('p', { cls: 'soft' }), l = pick(Object.entries(LANGS).filter(([k]) => c.hears.includes(k)), lang()), set = (n) => { ball.style.transform = `scale(${1 + n * 0.5})`; }; l.setAttribute('aria-label', 'I speak'); l.onchange = () => { setLang(l.value); stop?.abort(); };
    const end = () => { over = true; stop?.abort(); hush(); close(); }; d.addEventListener('close', end); d.oncancel = (e) => { e.preventDefault(); end(); }; ball.onclick = () => { if (ball.dataset.s === 'speaks') hush(); else stop?.abort(); };
    const show = (s, t) => { ball.dataset.s = s; say.textContent = t; };
    (async () => { let none = 0; while (!over) { show('hears', 'I am listening'); stop = new AbortController(); let pcm; try { pcm = await listen({ level: set, signal: stop.signal }); } catch (e) { toast(e.name === 'NotAllowedError' ? 'The browser did not get the microphone. Allow it beside the address.' : e.message); return end(); } set(0); if (over) return; if (!pcm) { if (++none > 4) return end(); continue; } none = 0; show('thinks', 'One moment'); let t = ''; try { t = await understand(pcm, l.value); } catch (e) { toast(e.message); } if (!t || over) continue; you.textContent = t; try { const a = await send(t); if (over) return; if (a) { show('speaks', 'Tap to interrupt'); await speak(a); } } catch (e) { toast(e.message); } } })();
    return el('div', { cls: 'stack mid' }, ball, say, you, el('div', { cls: 'row' }, l, btn('End', end, 'bad')));
  }); hush();
}
