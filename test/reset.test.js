import assert from 'node:assert/strict'; import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { test } from 'node:test';
import { Db } from '../src/db.js';
const main = path.resolve(import.meta.dirname, '../src/main.js');
function make() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hai-reset-')), data = path.join(dir, 'data'), d = new Db(data);
  d.run("INSERT INTO users(name,pass,role,state,made) VALUES('Sam','x','owner','on',1)"); d.setting({ signup: false, keysEach: 3, address: 'http://old:1', ollamaModels: 'K:\\models' }); d.close(); fs.writeFileSync(path.join(data, 'port'), '18931'); fs.writeFileSync(path.join(data, 'home-ai.pid'), '4');
  const run = (...a) => spawnSync(process.execPath, [main, ...a], { encoding: 'utf8', env: { ...process.env, HOMEAI_DATA: data, HOMEAI_PORT: '' } }); return { dir, data, run, end: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
test('reset settings: users and the model folder stay, settings and port go back', () => {
  const t = make(); assert.match(t.run('port').stdout, /18931/); const r = t.run('reset', 'settings'); assert.equal(r.status, 0, r.stdout + r.stderr);
  const d = new Db(t.data), s = d.settings; assert.equal(d.one('SELECT count(*) n FROM users').n, 1); assert.deepEqual([s.signup, s.keysEach, s.address, s.ollamaModels], [true, 20, '', 'K:\\models']); d.close();
  assert.equal(fs.existsSync(path.join(t.data, 'home-ai.pid')), false); assert.match(t.run('port').stdout, /8787/); t.end();
});
test('reset everything: nobody is left, the old data is kept aside whole, also when it was broken', () => {
  const t = make(); assert.equal(t.run('reset', 'everything').status, 0); assert.equal(fs.existsSync(t.data), false); const at = path.join(t.dir, 'backups'), [one] = fs.readdirSync(at); assert.match(one, /^before reset /);
  const old = new Db(path.join(at, one)); assert.equal(old.one('SELECT name FROM users').name, 'Sam'); old.close(); const now = new Db(t.data); assert.equal(now.one('SELECT count(*) n FROM users').n, 0); now.close(); t.end();
  const b = make(); fs.writeFileSync(path.join(b.data, 'home-ai.db'), 'not a database at all'.repeat(300)); assert.equal(b.run('reset', 'settings').status, 1); const r = b.run('reset', 'everything'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal(fs.existsSync(b.data), false); b.end();
});
