import assert from 'node:assert/strict'; import crypto from 'node:crypto'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { test } from 'node:test';
import { Brake } from '../src/auth.js'; import { here, sha } from '../src/util.js'; import { make, wait } from './help.js';

test('accounts: name and password, the owner approves, wrong tries are slowed, rights are kept apart', async () => {
  const m = await make(), rina = m.person();
  assert.equal((await rina('POST', '/api/setup', { name: 'X1x', pass: 'whatever-1' })).s, 409);
  assert.equal((await rina('POST', '/api/signup', { name: 'Ri', pass: 'rina-pass-1' })).s, 400); assert.equal((await rina('POST', '/api/signup', { name: 'Rina', pass: 'short' })).s, 400);
  assert.equal((await rina('POST', '/api/signup', { name: 'রিনা ১', pass: 'rina-pass-1' })).j.waits, true); assert.equal((await rina('POST', '/api/signup', { name: 'Rina', pass: 'rina-pass-1' })).j.waits, true);
  assert.match((await rina('POST', '/api/signin', { name: 'Rina', pass: 'rina-pass-1' })).j.error, /waits for the owner/);
  const u = (await m.owner('GET', '/api/users')).j.users.find((x) => x.name === 'Rina'); await m.owner('PATCH', `/api/users/${u.id}`, { state: 'on' });
  assert.equal((await rina('POST', '/api/signin', { name: 'rina', pass: 'rina-pass-1' })).s, 200, 'big and small letters are the same');
  for (const p of ['/api/users', '/api/allkeys', '/api/history', '/api/providers', '/api/settings', '/api/local', '/api/folders', '/api/usage?scope=all', '/api/offers/ollama']) assert.equal((await rina('GET', p)).s, 403, p);
  for (const [h, p] of [['PATCH', `/api/users/${u.id}`], ['POST', '/api/invite'], ['PATCH', '/api/settings'], ['POST', '/api/pull'], ['POST', '/api/own'], ['POST', '/api/providers/openrouter/key']]) assert.equal((await rina(h, p, {})).s, 403, p);
  for (const p of ['/api/keys', '/api/home', '/api/users', '/api/models']) assert.equal((await m.person()('GET', p)).s, 401, p);
  const mine = await m.key(); for (const [h, b] of [['PATCH', { state: 'paused' }], ['DELETE', undefined]]) assert.equal((await rina(h, `/api/keys/${mine.id}`, b)).s, 404, 'keys of others do not exist for her');
  assert.equal((await rina('POST', '/api/keys', { name: 'x' }, { 'x-home-ai': '0' })).s, 403, 'a forged request'); assert.equal((await rina('POST', '/api/keys', { name: 'x' }, { origin: 'http://evil.com' })).s, 403);
  await m.owner('PATCH', `/api/users/${u.id}`, { state: 'blocked' }); assert.equal((await rina('GET', '/api/keys')).s, 401, 'out at once');
  const bad = m.person(); for (let i = 0; i < 5; i++) assert.equal((await bad('POST', '/api/signin', { name: 'Sam', pass: 'no' })).s, 401); assert.equal((await bad('POST', '/api/signin', { name: 'Sam', pass: 'owner-pass-1' })).s, 429);
  let t = 0; const b = new Brake(() => t); for (let i = 0; i < 10; i++) b.wrong('a'); assert.throws(() => b.check('a'), /15 minutes/); t = 9e5; b.check('a');
  await m.close();
});
test('the laptop itself is known, also by its Wi-Fi address; other devices are not', () => { const own = [{ ip: '192.168.0.199' }]; assert.deepEqual(['127.0.0.1', '::1', '::ffff:192.168.0.199', '192.168.0.199', '192.168.0.19', '192.168.0.23', ''].map((x) => here(x, own)), [true, true, true, true, false, false, false]); });
test('model folders that are there already are found, with their models', async () => { const { found } = await import('../src/ollama.js'), r = fs.mkdtempSync(path.join(process.env.TEMP ?? '/tmp', 'hai-m-')); for (const d of ['my-ollama-models/blobs', 'my-ollama-models/manifests/registry.ollama.ai/library/qwen', 'llm/models/blobs', 'llm/models/manifests', 'music/blobs']) fs.mkdirSync(path.join(r, d), { recursive: true }); fs.writeFileSync(path.join(r, 'my-ollama-models/manifests/registry.ollama.ai/library/qwen/4b'), ''); const l = found('', [r]).filter((x) => x.path.startsWith(r)); assert.deepEqual(l.map((x) => [path.basename(x.path), x.models]), [['my-ollama-models', ['qwen:4b']]]); assert.equal(found(path.join(r, 'my-ollama-models'), [r]).filter((x) => x.path.startsWith(r)).length, 0); fs.rmSync(r, { recursive: true, force: true }); });
test('invitation and new password by a link that works once; other devices are signed out', async () => {
  const m = await make(), a = m.person(), b = m.person(); await m.owner('PATCH', '/api/settings', { signup: false });
  assert.equal((await a('POST', '/api/signup', { name: 'Ana', pass: 'ana-pass-11' })).s, 403);
  const inv = (await m.owner('POST', '/api/invite', {})).j.link.split('#invite=')[1]; assert.equal((await a('POST', '/api/signup', { name: 'Ana', pass: 'ana-pass-11', invite: inv })).s, 200); assert.equal((await a('GET', '/api/home')).s, 200);
  assert.equal((await b('POST', '/api/signup', { name: 'Bob', pass: 'bob-pass-11', invite: inv })).s, 410);
  const id = (await m.owner('GET', '/api/users')).j.users.find((x) => x.name === 'Ana').id, link = (await m.owner('POST', `/api/users/${id}/link`, {})).j.link.split('#reset=')[1];
  assert.equal((await b('POST', '/api/reset', { token: link, pass: 'ana-new-pass' })).s, 200); assert.equal((await b('POST', '/api/reset', { token: link, pass: 'ana-new-pass2' })).s, 410); assert.equal((await a('GET', '/api/home')).s, 401); assert.equal((await b('POST', '/api/signin', { name: 'Ana', pass: 'ana-new-pass' })).s, 200);
  assert.equal((await b('POST', '/api/account/pass', { old: 'wrong', pass: 'x-new-pass-1' })).s, 403); await m.close();
});
test('a key: shown once, saved only as a hash, reads its models, answers, and stops at once when it is paused', async () => {
  const m = await make(), k = await m.key(m.owner, { name: 'Speakle' }); assert.match(k.key, /^hai_[0-9a-f]{12}_[\w-]{43}$/); assert.match(k.url, /\/v1$/);
  const l = (await m.owner('GET', '/api/keys')).j.keys[0]; assert.equal(l.tail, k.key.slice(-4)); assert.ok(!JSON.stringify(l).includes(k.key));
  const me = (await m.ask(k.key, null, '/v1/key')).j; assert.deepEqual([me.name, me.state], ['Speakle', 'on']);
  assert.deepEqual((await m.ask(k.key, null, '/v1/models')).j.data.map((x) => x.id), ['local/small:1b'], 'without a key of OpenRouter its models are not offered'); assert.deepEqual((await m.owner('GET', '/api/models')).j.faults, {}, 'and nothing is missing: Ollama works alone'); await m.owner('POST', '/api/providers/openrouter/key', { key: 'good-key' });
  const list = (await m.ask(k.key, null, '/v1/models')).j; assert.deepEqual(list.data.map((x) => x.id), ['local/small:1b', 'free/google/gemma-4-31b-it:free', 'free/openrouter/free']); assert.deepEqual([list.data[0].context_length, list.data[0].supported_parameters, list.data[0].home], [16384, ['tools'], true]); assert.equal(list.home_ai.where, 'home');
  assert.equal((await m.ask(k.key, m.q())).j.choices[0].message.content, 'Hello'); assert.equal(m.ol.asked[0].body.model, 'small:1b'); assert.equal(m.ol.asked[0].body.reasoning_effort, 'none'); assert.equal(m.ol.asked[0].headers.authorization, undefined, 'the key of the device goes nowhere');
  assert.equal((await m.ask(null, null, '/v1/models', { headers: { 'x-api-key': k.key } })).s, 200);
  for (const bad of ['', 'hai_x', k.key.slice(0, -1) + (k.key.endsWith('a') ? 'b' : 'a')]) assert.equal((await m.ask(bad, m.q())).s, 401);
  for (const [n, s] of [['nothing', 404], ['small:1b', 404], ['local/none:1b', 404], ['free/paid/model', 404], ['openrouter/paid/model', 403], ['free/x/y:free', 403]]) assert.equal((await m.ask(k.key, m.q(n))).s, s, n);
  m.ol.slow = 400; const run = m.ask(k.key, m.q()).catch(() => 'cut'); await wait(80); await m.owner('PATCH', `/api/keys/${k.id}`, { state: 'paused' }); assert.equal(await run, 'cut', 'also the answer that runs'); m.ol.slow = 0;
  const p = await m.ask(k.key, m.q()); assert.deepEqual([p.s, p.j.error.code], [403, 'paused']); assert.equal((await m.ask(k.key, null, '/v1/key')).j.state, 'paused');
  await m.owner('PATCH', `/api/keys/${k.id}`, { state: 'on', ends: '2020-01-01' }); assert.match((await m.ask(k.key, m.q())).j.error.message, /time of this key is over/);
  await m.owner('DELETE', `/api/keys/${k.id}`); assert.equal((await m.ask(k.key, m.q())).s, 401);
  const raw = fs.readFileSync(path.join(m.root, 'data', 'home-ai.db'), 'latin1') + fs.readFileSync(path.join(m.root, 'data', 'home-ai.db-wal'), 'latin1'); for (const x of [k.key, 'owner-pass-1']) assert.ok(!raw.includes(x), 'not readable in the file'); await m.close();
});
test('streams come piece by piece, and are counted; when the app goes away the model stops', async () => {
  const m = await make(), k = await m.key(); m.ol.slow = 120;
  const r = await fetch(m.at + '/v1/chat/completions', { method: 'POST', headers: { authorization: `Bearer ${k.key}` }, body: JSON.stringify(m.q('local/small:1b', { stream: true })) }), at = []; let t = ''; for await (const c of r.body.pipeThrough(new TextDecoderStream())) { at.push(Date.now()); t += c; }
  assert.ok(at.at(-1) - at[0] > 80, 'not all at once at the end'); assert.match(t, /Hel[\s\S]*lo[\s\S]*\[DONE\]/); assert.ok(!t.includes('usage'), 'numbers it did not ask for are left out');
  assert.match((await m.ask(k.key, m.q('local/small:1b', { stream: true, stream_options: { include_usage: true } }))).j, /"completion_tokens":3/);
  const stop = new AbortController(), run = m.ask(k.key, m.q('local/small:1b', { stream: true }), undefined, { signal: stop.signal }).catch(() => 0); await wait(60); stop.abort(); await run; await wait(80); assert.equal(m.ol.stopped, 1);
  const a = await m.ask(k.key, m.q('local/small:1b', { stream: true, max_tokens: 9 }), '/v1/messages', { headers: { 'anthropic-version': '2023-06-01' } }); assert.match(a.j, /message_stop/); assert.equal(m.ol.asked.at(-1).headers['anthropic-version'], '2023-06-01');
  const rows = m.app.db.all('SELECT tin,tout,about,result FROM requests ORDER BY id').map((x) => [x.tin, x.tout, x.about, x.result]); assert.deepEqual(rows[0], [11, 3, 0, 'ok']); assert.deepEqual([rows[2][2], rows[2][3]], [1, 'stopped']); assert.deepEqual(rows[3], [20, 7, 0, 'ok']); await m.close();
});
test('limits of key and account: the stricter one counts, lower works at once, the owner sees who used what', async () => {
  const m = await make(), ana = m.person(), inv = (await m.owner('POST', '/api/invite', {})).j.link.split('#invite=')[1]; await ana('POST', '/api/signup', { name: 'Ana', pass: 'ana-pass-11', invite: inv });
  const k = await m.key(ana, { name: 'Phone', limits: { day: 2 } }), k2 = await m.key(ana, { name: 'Laptop' }); for (const x of [200, 200, 429]) assert.equal((await m.ask(k.key, m.q())).s, x);
  const no = await m.ask(k.key, m.q()); assert.match(no.j.error.message, /limit of this key is used up: 2 requests a day/); assert.ok(Number(no.h.get('retry-after')) > 0); assert.equal((await m.ask(k.key, null, '/v1/key')).j.left.requests_day, 0);
  assert.equal((await m.ask(k2.key, m.q())).s, 200); const id = (await m.owner('GET', '/api/users')).j.users.find((x) => x.name === 'Ana').id;
  await m.owner('PATCH', `/api/users/${id}`, { limits: { tokensDay: 40 } }); assert.match((await m.ask(k2.key, m.q())).j.error.message, /your account is used up: 40 tokens a day/);
  await m.owner('PATCH', `/api/users/${id}`, { limits: { minute: 1 } }); assert.match((await m.ask(k2.key, m.q())).j.error.message, /a minute/);
  const all = (await m.owner('GET', '/api/allkeys')).j.keys.find((x) => x.name === 'Phone'); assert.deepEqual([all.user, all.use.day, all.use.tokensDay], ['Ana', 2, 28]);
  const u = (await m.owner('GET', '/api/usage?scope=all&days=7')).j; assert.deepEqual([u.users[0].name, u.users[0].n, u.users[0].tin, u.users[0].tout, u.days.length], ['Ana', 3, 33, 9, 7]); assert.equal((await ana('GET', '/api/usage')).j.keys.length, 2); assert.match((await m.owner('GET', '/api/usage.csv?scope=all')).j, /Ana,Phone,ollama,local\/small:1b,2,22,6/);
  await m.owner('PATCH', `/api/keys/${k.id}`, { state: 'blocked' }); assert.equal((await ana('PATCH', `/api/keys/${k.id}`, { state: 'on' })).s, 403, 'only the owner takes a block away');
  await m.owner('PATCH', '/api/settings', { keysEach: 2 }); assert.equal((await ana('POST', '/api/keys', { name: 'third' })).s, 409); await m.close();
});
test('OpenRouter: free only, its key is never shown, faults are told in plain words, nothing goes there by itself', async () => {
  const m = await make(), k = await m.key(); assert.match((await m.ask(k.key, m.q('free/openrouter/free'))).j.error.message, /switched off/); assert.match((await m.owner('PATCH', '/api/providers/openrouter', { on: true })).j.error, /key first/);
  assert.equal((await m.owner('POST', '/api/providers/openrouter/key', { key: 'bad' })).s, 400); assert.deepEqual((await m.owner('POST', '/api/providers/openrouter/key', { key: 'good-key' })).j.free, { used: 3, limit: 50 });
  assert.ok(!JSON.stringify((await m.owner('GET', '/api/providers')).j).includes('good-key')); assert.ok(!fs.readFileSync(path.join(m.root, 'data', 'secrets', 'openrouter.dat'), 'utf8').includes('good-key'));
  assert.equal((await m.ask(k.key, m.q('free/openrouter/free'))).j.choices[0].message.content, 'Hi'); const q = m.or.asked.at(-1); assert.deepEqual([q.auth, q.body.model], ['Bearer good-key', 'openrouter/free']);
  assert.equal((await m.ask(k.key, m.q('free/openrouter/free'), '/v1/messages')).j.content[0].text, 'Hi'); assert.equal(m.app.db.used('key', k.id).netDay, 2);
  for (const [s, code, w] of [[429, 429, /free limit is used up/], [401, 502, /did not accept its key/], [402, 402, /wants money/], [500, 502, /OpenRouter/]]) { m.or.status = s; const r = await m.ask(k.key, m.q('free/openrouter/free')); assert.equal(r.s, code); assert.match(r.j.error.message, w); } m.or.status = 200;
  m.or.down = true; assert.match((await m.ask(k.key, m.q('free/openrouter/free'))).j.error.message, /Is the internet there/); assert.equal((await m.ask(k.key, m.q())).s, 200, 'at home it goes on'); m.or.down = false;
  await m.owner('POST', '/api/picks', { provider: 'openrouter', model: 'paid/model', on: true }); assert.equal((await m.ask(k.key, m.q('openrouter/paid/model'))).s, 403); await m.owner('PATCH', '/api/providers/openrouter', { on: false }); assert.equal((await m.ask(k.key, m.q('free/openrouter/free'))).s, 403); assert.equal((await m.ask(k.key, m.q())).s, 200);
  await m.owner('PATCH', '/api/providers/openrouter', { on: true }); await m.owner('PATCH', '/api/providers/ollama', { on: false }); assert.equal((await m.ask(k.key, m.q('free/openrouter/free'))).s, 200, 'only OpenRouter'); assert.equal((await m.ask(k.key, m.q())).s, 403); assert.ok((await m.ask(k.key, null, '/v1/models')).j.data.every((x) => x.owned_by === 'openrouter'));
  await m.owner('DELETE', '/api/providers/openrouter/key'); assert.equal((await m.owner('GET', '/api/providers')).j.providers.find((x) => x.id === 'openrouter').on, false); await m.close();
});
test('own model names, and keys for some models only', async () => {
  const m = await make(); assert.equal((await m.owner('POST', '/api/own', { name: 'home-chat', provider: 'ollama', model: 'small:1b', instructions: 'Be short.' })).s, 200); assert.equal((await m.owner('POST', '/api/own', { name: 'a/b', provider: 'ollama', model: 'x' })).s, 400);
  const k = await m.key(m.owner, { models: ['home-chat'] }); assert.deepEqual((await m.ask(k.key, null, '/v1/models')).j.data.map((x) => x.id), ['home-chat']); assert.equal((await m.ask(k.key, m.q('home-chat'))).s, 200); assert.deepEqual(m.ol.asked.at(-1).body.messages[0], { role: 'system', content: 'Be short.' }); assert.equal((await m.ask(k.key, m.q())).s, 403);
  const p = await m.key(m.owner, { providers: ['openrouter'] }); await m.owner('POST', '/api/providers/openrouter/key', { key: 'good-key' }); assert.ok((await m.ask(p.key, null, '/v1/models')).j.data.every((x) => x.owned_by === 'openrouter')); assert.equal((await m.ask(p.key, m.q())).s, 403); await m.close();
});
test('one local answer at a time, people take turns, and the chat of the website is counted for its user', async () => {
  const m = await make(), k = await m.key(); m.ol.slow = 60; assert.deepEqual((await Promise.all([1, 2, 3].map(() => m.ask(k.key, m.q())))).map((x) => x.s), [200, 200, 200]); assert.equal(m.ol.most, 1);
  await m.ask(k.key, m.q('local/small:1b', { tools: [{ type: 'function', function: { name: 'time' } }] })); assert.deepEqual(m.ol.asked.at(-1).body.tools[0].function.parameters, { type: 'object', properties: {} }, 'Ollama refuses a tool without fields');
  const r = await m.owner('POST', '/api/chat', { model: 'local/small:1b', messages: [{ role: 'user', content: 'Hi' }] }); assert.match(r.j, /Hel/); assert.equal(m.app.db.used('key', 'chat').day, 1); await m.close();
});
test('proof before the key, unknown names are not answered, downloads, folders and backup', async () => {
  const m = await make(), k = await m.key(), nonce = 'abcdefghijklmnop1234', hi = async (device) => { const r = await fetch(m.at + '/hello', { method: 'POST', body: JSON.stringify({ device, nonce }) }); return { s: r.status, j: await r.json() }; };
  assert.equal((await hi(k.id)).j.proof, crypto.createHmac('sha256', sha(k.key)).update(nonce).digest('hex')); assert.equal((await hi('000000000000')).s, 404);
  assert.equal(await new Promise((ok) => http.get(m.at + '/', { headers: { host: 'evil.com' } }, (r) => { r.resume(); ok(r.statusCode); })), 421);
  assert.equal((await m.owner('POST', '/api/pull', { name: 'x; rm' })).s, 400); assert.equal((await m.owner('POST', '/api/pull', { name: 'small:1b' })).s, 200); for (let n = 0; n < 100 && !(await m.owner('GET', '/api/pull')).j.pull.done; n++) await wait(50); assert.deepEqual([(await m.owner('GET', '/api/pull')).j.pull.ok, (await m.owner('GET', '/api/pull')).j.pull.part], [true, 100]);
  const f = (await m.owner('GET', '/api/folders?at=' + encodeURIComponent(m.root))).j; assert.ok(f.list.some((x) => x.name === 'data')); assert.equal((await m.owner('PATCH', '/api/settings', { ollamaModels: 'relative' })).s, 400); assert.equal((await m.owner('PATCH', '/api/settings', { ollamaExe: 'C:\\Windows\\notepad.exe' })).s, 400);
  assert.ok(fs.existsSync(m.app.db.backup(path.join(m.root, 'backups')))); await m.close();
});
test('the list of new models: newest first, real sizes, what fits, only for the owner, and plain words when it fails', async () => {
  const { byHand, memo } = await import('../src/ollama.js'), { fits, MAKERS, readList, readTags } = await import('../src/library.js'), mark = (x) => `<span class="inline-flex rounded-md px-2">${x}</span>`, li = (n, about, l) => `<li class="x"><a href="/library/${n}"><p class="max-w-lg text-md">${about}</p>${l.map(mark).join('')}<span title="Dec 19, 2026 12:33 AM UTC"></span></a></li>`;
  const page = li('coder', 'Z.ai&#39;s model for coding', ['tools', '9b']) + li('embed', 'x', ['embedding', '1b']) + li('far', 'x', ['tools', 'cloud']) + li('talker', 'Talks &lt;b&gt;', ['vision', '2b']), tagRow = (t, s, id = 'aaaaaaaaaaaa') => `<div class="group px-4 py-3"><input class="command hidden" value="${t}" /><p  class="col-span-2 a">${s}</p><p class="col-span-2 a">256K</p><span class="font-mono text">${id}</span></div>`, tags = tagRow('coder:latest', '6.6GB - 8.7GB') + tagRow('coder:9b', '6.6GB - 8.7GB') + tagRow('coder:9b-q8_0', '11GB') + tagRow('coder:9b-mlx', '7GB') + tagRow('coder:70b', '43GB') + tagRow('coder:900b-cloud', '-');
  assert.deepEqual(readList(page).map((x) => [x.name, x.talks, x.cloud, x.code, x.tools, x.sees]), [['coder', true, false, true, true, false], ['embed', false, false, false, false, false], ['far', true, true, false, true, false], ['talker', true, false, false, false, true]]); assert.equal(readList(page)[0].about, "Z.ai's model for coding"); assert.deepEqual(readTags(tags).map((x) => x.tag), ['coder:9b', 'coder:70b']);
  assert.deepEqual([[6.6e9, 8], [7.9e9, 8], [19e9, 8], [2e9, 0], [6.6e9, 0]].map(([s, g]) => fits(s, { gpu: g ? { gb: g } : null, ram: 16 })), ['good', 'slow', 'big', 'good', 'slow']); assert.ok(MAKERS.every((m) => m.files.every((f) => f.url.startsWith('https://huggingface.co/') && f.url.includes(f.file) && f.size > 0)));
  let down = false; const asked = [], net = async (u) => { asked.push(u); if (down) throw new TypeError('fetch failed'); return u.includes('/manifests/') ? (u.endsWith('70b') ? new Response('', { status: 500 }) : new Response(JSON.stringify({ layers: [{ mediaType: 'x.image.model', size: 6.5e9 }, { mediaType: 'x.image.tensor', size: 5e7 }] }))) : u.endsWith('/tags') ? (u.includes('/coder/') ? new Response(tags) : new Response('', { status: 404 })) : new Response(page); };
  const m = await make({ net }), l = await m.owner('GET', '/api/library'); assert.deepEqual([l.j.models.map((x) => x.name), l.j.have, l.j.running], [['coder', 'talker'], ['small:1b'], true]); const v = (await m.owner('GET', '/api/library/one?name=coder')).j.versions; assert.deepEqual(v.map((x) => [x.tag, x.size]), [['coder:9b', 6.55e9], ['coder:70b', 43e9]]); assert.equal(v[1].fit === 'good', false); assert.equal(v[0].pieces, 1); await assert.rejects(byHand('coder:9b', '/x', net), /1 small pieces/); assert.deepEqual([memo(16), memo(32), memo(64)], [512, 2048, 8192]);
  assert.equal((await m.owner('GET', '/api/library/one?name=nothing')).s, 404); assert.equal((await m.owner('GET', '/api/library/one?name=' + encodeURIComponent('../../x?y'))).s, 400); down = true; const n = asked.length; assert.equal((await m.owner('GET', '/api/library')).s, 200); assert.equal(asked.length, n, 'kept for an hour'); assert.ok(asked.every((u) => /^https:\/\/(registry\.)?ollama\.ai|^https:\/\/ollama\.com/.test(u)));
  const guest = m.person(); assert.equal((await guest('GET', '/api/library')).s, 401); await m.close(); const e = await make({ net }), x = await e.owner('GET', '/api/library'); assert.equal(x.s, 502); assert.match(x.j.error, /internet/); await e.close();
});
