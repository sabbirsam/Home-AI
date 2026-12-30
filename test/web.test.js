import assert from 'node:assert/strict'; import { test } from 'node:test';
test('the website loads again only when the server refuses because it is used for something else, never because of usage numbers', async () => {
  const { S, ask } = await import('../web/ui.js'), had = globalThis.fetch; let loads = 0, status = 200, body = {}; globalThis.location = { reload: () => { loads++; } }; globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
  try {
    S.me = { use: 'both', user: { name: 'Sam' } }; body = { use: { day: 0, tokensDay: 0 }, running: false }; assert.deepEqual(await ask('GET', '/api/home'), body); assert.equal(loads, 0);
    status = 403; body = { error: 'Switched off.', use: 'drives' }; await assert.rejects(ask('GET', '/api/chats'), /Switched off/); assert.equal(loads, 1);
    S.me.use = 'drives'; await assert.rejects(ask('GET', '/api/chats')); assert.equal(loads, 1);
  } finally { globalThis.fetch = had; delete globalThis.location; }
});
