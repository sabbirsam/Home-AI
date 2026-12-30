import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { start } from '../src/server.js';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** A stand-in Ollama that speaks like the real one. */
export async function fakeOllama() {
  const s = { asked: [], slow: 0, stopped: 0, running: 0, most: 0, noUsage: false };
  const h = http.createServer((q, r) => { let t = ''; q.on('data', (c) => (t += c)); q.on('end', async () => {
    const j = t ? JSON.parse(t) : {}, out = (x, c = 200) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(x)); };
    if (q.url === '/api/version') return out({ version: '0' });
    if (q.url === '/api/tags') return out({ models: [{ name: 'small:1b', digest: 'a', size: 1e9, modified_at: '2026-12-01T00:00:00Z' }, { name: 'embed:1b', digest: 'b', size: 1e8, modified_at: '2026-12-01T00:00:00Z' }, { name: 'big:cloud', digest: 'c', size: 1, modified_at: '2026-12-01T00:00:00Z' }] });
    if (q.url === '/api/show') return out(j.model === 'embed:1b' ? { capabilities: ['embedding'], model_info: {} } : { capabilities: ['completion', 'tools', 'thinking'], model_info: { 'x.context_length': 40960 }, details: { parameter_size: '1B' } });
    if (q.url === '/api/ps') return out({ models: [{ name: 'small:1b', size: 100, size_vram: 80 }] });
    if (q.url === '/api/pull') { if (s.fault) return out({ error: s.fault }, 412); r.writeHead(200); r.write('{"status":"pulling manifest"}\n{"status":"x","digest":"d","total":100,"completed":50}\n'); await wait(60); return r.end('{"status":"x","digest":"d","total":100,"completed":100}\n{"status":"success"}\n'); }
    s.asked.push({ url: q.url, body: j, headers: q.headers }); if (s.crash > 0) { s.crash--; return out({ error: { message: 'llama-server process has terminated: exit status 0xc0000409: CUDA error: shared object initialization failed' } }, 500); } if (j.model !== 'small:1b') return out({ error: { message: 'model not found' } }, 404);
    s.running++; s.most = Math.max(s.most, s.running); let gone = false; r.on('close', () => { s.running--; if (!r.writableFinished) { gone = true; s.stopped++; } });
    if (s.script?.length && j.stream) { // a model that uses tools, step by step
      const p = s.script.shift(), a = typeof p === 'function' ? p(j) : p; r.writeHead(200, { 'content-type': 'text/event-stream' }); const w = (d, f = null) => r.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: d, finish_reason: f }] })}\n\n`); await wait(a.wait ?? 0); if (gone) return;
      for (const c of (a.say ?? '').match(/\S+\s*/g) ?? []) w({ content: c }); (a.calls ?? []).forEach(([name, input], index) => w({ tool_calls: [{ index, id: `c${index}`, type: 'function', function: { name, arguments: JSON.stringify(input) } }] })); w({}, a.calls ? 'tool_calls' : 'stop'); r.write('data: [DONE]\n\n'); return r.end();
    }
    const ant = q.url === '/v1/messages';
    if (!j.stream) { await wait(s.slow); return gone ? 0 : out(ant ? { type: 'message', content: [{ type: 'text', text: 'Hello' }], usage: { input_tokens: 11, output_tokens: 3 } } : { choices: [{ message: { role: 'assistant', content: 'Hello' } }], ...(s.noUsage ? {} : { usage: { prompt_tokens: 11, completion_tokens: 3 } }) }); }
    r.writeHead(200, { 'content-type': 'text/event-stream' }); const w = (x) => r.write(ant ? `event: ${x.type}\ndata: ${JSON.stringify(x)}\n\n` : `data: ${JSON.stringify(x)}\n\n`);
    if (ant) { w({ type: 'message_start', message: { usage: { input_tokens: 20, output_tokens: 1 } } }); for (const t of ['Hel', 'lo']) { await wait(s.slow || 15); if (gone) return; w({ type: 'content_block_delta', delta: { type: 'text_delta', text: t } }); } w({ type: 'message_delta', usage: { output_tokens: 7 } }); w({ type: 'message_stop' }); return r.end(); }
    for (const t of ['Hel', 'lo']) { await wait(s.slow || 15); if (gone) return; w({ choices: [{ delta: { content: t } }] }); } if (j.stream_options?.include_usage && !s.noUsage) w({ choices: [], usage: { prompt_tokens: 11, completion_tokens: 3 } }); r.write('data: [DONE]\n\n'); r.end();
  }); });
  await new Promise((r) => h.listen(0, '127.0.0.1', r)); s.port = h.address().port; s.close = () => { h.closeAllConnections(); return new Promise((r) => h.close(r)); }; return s;
}
/** A stand-in OpenRouter. */
export function fakeNet(real) {
  const s = { asked: [], status: 200, down: false }; const j = (x, c = 200, h = {}) => new Response(JSON.stringify(x), { status: c, headers: { 'content-type': 'application/json', ...h } });
  s.net = async (u, o = {}) => {
    if (!String(u).startsWith('https://')) return fetch(u, o); if (s.down) throw new TypeError('fetch failed');
    const auth = o.headers?.authorization ?? ''; s.asked.push({ u, auth, body: o.body && JSON.parse(o.body), headers: o.headers });
    if (u.endsWith('/key')) return auth === 'Bearer good-key' ? j({ data: { free_model_daily_requests: { used: 3, limit: 50 }, is_free_tier: true } }) : j({}, 401);
    if (u.endsWith('/models')) return j({ data: [{ id: 'openrouter/free', name: 'Free', context_length: 200000, supported_parameters: ['tools'], architecture: { input_modalities: ['text'], output_modalities: ['text'] } }, { id: 'google/gemma-4-31b-it:free', name: 'Gemma', context_length: 262144, supported_parameters: ['tools'], architecture: { input_modalities: ['text', 'image'], output_modalities: ['text'] } }, { id: 'paid/model', name: 'Paid', context_length: 1000 }] });
    const own = s.by?.[JSON.parse(o.body ?? '{}').model]; if (own) return j({ error: { message: own[1] ?? 'no' } }, own[0], own[2] ?? {});
    if (s.status !== 200) return j({ error: { message: 'no' } }, s.status, { 'retry-after': '7' });
    return j(u.endsWith('/messages') ? { content: [{ type: 'text', text: 'Hi' }], usage: { input_tokens: 5, output_tokens: 2 } } : { choices: [{ message: { content: 'Hi' } }], usage: { prompt_tokens: 5, completion_tokens: 2 } });
  }; return s;
}
export async function make(more = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hai-')), ol = await fakeOllama(), or = fakeNet();
  const app = await start({ root, data: path.join(root, 'data'), port: 0, host: '127.0.0.1', ollamaPort: ol.port, noOllama: true, net: or.net, quietly: true, ...more }), at = `http://127.0.0.1:${app.port}`;
  app.ollama.stop = async () => {};
  const person = () => { let cookie = ''; const f = async (how, p, body, h = {}) => { const r = await fetch(at + p, { method: how, headers: { ...(cookie ? { cookie } : {}), 'x-home-ai': '1', ...h }, body: body === undefined ? undefined : JSON.stringify(body) }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j, h: r.headers }; }; return f; };
  const ask = async (key, body, p = '/v1/chat/completions', o = {}) => { const r = await fetch(at + p, { method: body ? 'POST' : 'GET', headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...o.headers }, body: body ? JSON.stringify(body) : undefined, signal: o.signal }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j, h: r.headers }; };
  const owner = person(); await owner('POST', '/api/setup', { name: 'Sam', pass: 'owner-pass-1' });
  const q = (model = 'local/small:1b', x = {}) => ({ model, messages: [{ role: 'user', content: 'Hi' }], ...x });
  return { app, at, ol, or, root, person, owner, ask, q, key: async (who = owner, o = {}) => (await who('POST', '/api/keys', { name: 'K', ...o })).j, close: async () => { await app.close(); await ol.close(); fs.rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); } };
}
