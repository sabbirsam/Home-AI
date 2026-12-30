/** start, stop, status, doctor, backup, owner reset, autostart. `run` is what start keeps alive. */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { Db, START } from './db.js';
import { Accounts } from './auth.js';
import { freeDisk, pc } from './ollama.js';
import { start } from './server.js';
import { addresses } from './util.js';
const root = path.resolve(import.meta.dirname, '..'), data = process.env.HOMEAI_DATA ? path.resolve(process.env.HOMEAI_DATA) : path.join(root, 'data'), portFile = path.join(data, 'port'),
  chosen = () => { try { const n = Number(fs.readFileSync(portFile, 'utf8').trim()); return Number.isInteger(n) && n > 0 && n < 65536 ? n : 0; } catch { return 0; } }, // also written by Home AI.exe
  port = Number(process.env.HOMEAI_PORT) || chosen() || 8787, pidFile = path.join(data, 'home-ai.pid'), here = `http://localhost:${port}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), up = async () => { try { return (await (await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1500) })).text()) === 'ok'; } catch { return false; } };
const RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', cmd = process.argv.slice(2).join(' ');
/** Something answers on this port, on either address that “localhost” can mean. */
const taken = async () => (await Promise.all(['127.0.0.1', '::1'].map((host) => new Promise((ok) => { const c = net.connect({ port, host }); const end = (x) => { c.destroy(); ok(x); }; c.setTimeout(1000, () => end(false)); c.on('connect', () => end(true)); c.on('error', () => end(false)); })))).includes(true);
const self = path.join(import.meta.dirname, 'main.js');
const say = () => { const a = addresses(); console.log(`Home AI runs.\n  On this laptop:    ${here}\n${a.map((x) => `  Other devices:     http://${x.ip}:${port}   (${x.name})`).join('\n')}`); };

if (cmd === 'run') {
  const app = await start({ root, data, port, host: process.env.HOMEAI_HOST, ollamaPort: Number(process.env.HOMEAI_OLLAMA) || undefined, noOllama: process.env.HOMEAI_NO_OLLAMA === '1', proxy: process.env.HOMEAI_PROXY === '1', where: process.env.HOMEAI_WHERE }).catch((e) => { if (e.code !== 'EADDRINUSE') try { fs.mkdirSync(path.join(root, 'logs'), { recursive: true }); fs.appendFileSync(path.join(root, 'logs', 'errors.log'), `${new Date().toISOString()} ${e?.stack ?? e}\n`); } catch { /* no place to write */ } console.error(e.code === 'EADDRINUSE' ? `Port ${port} is used by another program, or Home AI runs already.` : e); process.exit(e.code === 'EADDRINUSE' ? 3 : 1); });
  const end = async () => { await app.close().catch(() => {}); process.exit(0); }; process.on('SIGINT', end); process.on('SIGTERM', end); process.on('message', (m) => m === 'end' && end()); process.on('disconnect', end);
  process.on('uncaughtException', (e) => { app.fail(e); }); process.on('unhandledRejection', (e) => app.fail(e)); say();
} else if (cmd === 'keep') { // stays in the background and starts it again after a crash
  let child, over = false, quick = 0; const stop = path.join(data, 'stop'); fs.mkdirSync(data, { recursive: true }); fs.rmSync(stop, { force: true }); fs.writeFileSync(pidFile, String(process.pid));
  const go = () => { const at = Date.now(); child = spawn(process.execPath, [self, 'run'], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true }); child.on('exit', (code) => { if (over || code === 3) return done(); quick = Date.now() - at < 10_000 ? quick + 1 : 0; if (quick > 5) return done(); setTimeout(go, 2000); }); };
  const done = () => { fs.rmSync(pidFile, { force: true }); fs.rmSync(stop, { force: true }); process.exit(0); };
  setInterval(() => { if (!over && fs.existsSync(stop)) { over = true; if (child?.connected) child.send('end'); setTimeout(() => { child?.kill(); done(); }, 15_000); } }, 500); go();
} else if (cmd === 'start' || cmd === '') {
  const other = !(await up()) && (await taken());
  if (!other && !(await up())) { spawn(process.execPath, [self, 'keep'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); for (let n = 0; n < 40 && !(await up()); n++) await wait(250); }
  if (await up()) say(); else if (other) { console.log(`Port ${port} is used by another program. Close it, or choose another port: home-ai.cmd port ${port + 1}`); process.exitCode = 1; }
  else { console.log('Home AI did not start. Try: home-ai.cmd doctor'); process.exitCode = 1; }
} else if (cmd === 'stop') {
  const keeper = () => { try { process.kill(Number(fs.readFileSync(pidFile, 'utf8')) || -1, 0); return true; } catch { return false; } }; // still on its way up
  if (!keeper()) console.log((await up()) ? `A Home AI runs on port ${port}, but it was not started from this folder. Stop it where it was started.` : 'Home AI is not running.'); else { fs.writeFileSync(path.join(data, 'stop'), ''); for (let n = 0; n < 80 && (await up()); n++) await wait(250); for (let n = 0; n < 40 && fs.existsSync(pidFile); n++) await wait(250); console.log((await up()) ? 'It still runs.' : 'Home AI is stopped.'); }
} else if (cmd === 'status') { if (await up()) say(); else console.log('Home AI is not running.'); }
else if (cmd === 'port') console.log(`Home AI uses port ${port}.`);
else if (/^port \d+$/.test(cmd)) {
  const n = Number(cmd.slice(5));
  if (n < 1024 || n > 65535) { console.log('Choose a port from 1024 to 65535.'); process.exitCode = 1; }
  else if (await up()) { console.log('Stop Home AI first: home-ai.cmd stop'); process.exitCode = 1; }
  else { fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(portFile, String(n)); console.log(`Home AI uses port ${n} from the next start.${process.env.HOMEAI_PORT ? ' HOMEAI_PORT is set and comes first.' : ''}\nFor phones, choose “Let phones and other laptops in” again.`); }
}
else if (cmd === 'doctor') {
  const d = new Db(data), s = d.settings, p = pc(), { Ollama, cards } = await import('./ollama.js'), o = new Ollama({ root, pid: '', settings: () => s });
  console.log([`PC:             ${p.cpu}, ${p.ram} GB RAM, ${p.gpu ? `${p.gpu.name} ${p.gpu.gb} GB` : 'no NVIDIA card found'}`, `Graphics:       ${((await cards()) ?? []).map((x) => `${x.name} (driver ${x.driver}${x.ok ? '' : ', NOT OK'})`).join('; ') || 'none'}`, `Program:        Node ${process.version}`, `Runs now:       ${(await up()) ? 'yes' : 'no'}, port ${port}`, `Ollama:         ${o.exe ?? 'NOT FOUND. Install it from https://ollama.com/download'}`, `Model folder:   ${o.folder}${fs.existsSync(o.folder) ? '' : ' (not there yet)'}, ${((freeDisk(o.folder) ?? 0) / 1e9).toFixed(0)} GB free`, `Owner account:  ${new Accounts(d).empty ? 'not made yet' : 'yes'}`, `Addresses:      ${addresses().map((a) => `${a.ip} (${a.name})`).join(', ') || 'no network'}`].join('\n')); d.close();
} else if (cmd === 'backup') { const d = new Db(data); console.log(d.backup(path.join(root, 'backups')) ?? 'There is one of today already.'); d.close(); }
else if (cmd === 'reset settings' || cmd === 'reset everything') { // Reset.exe closes Home AI before this
  const all = cmd === 'reset everything', no = (t) => { console.log(t); process.exitCode = 1; }; let d, left = '';
  if (await up()) no('Home AI still runs. Stop it first, then try again.');
  else {
    try {
      d = new Db(data); const s = d.settings.strict ?? {};
      if (s.on || s.services?.length || s.plan) { const { Strict } = await import('./strict.js'); left = (await new Strict({ db: d, root }).off(true, 'Reset')).notes.join(' '); } // it changed Windows, and only this data knows how it was
      if (!all) { d.unset([...Object.keys(START).filter((k) => !['ollamaModels', 'ollamaExe', 'strict'].includes(k)), 'files']); d.run('UPDATE sessions SET drives=0'); d.log('Reset', 'Settings back to default', 'everything, and the network'); }
    } catch (e) { if (!all) left = `The data cannot be read: ${e.message}`; } // a hard reset is also for data that is broken
    try { d?.close(); } catch { /* broken */ }
    if (left) no(left);
    else if (!all) { for (const f of ['port', 'home-ai.pid', 'stop']) fs.rmSync(path.join(data, f), { force: true }); console.log('The network and the settings are reset. Users, chats, keys and models are as before.'); }
    else if (!fs.existsSync(data)) console.log('Home AI is as new.');
    else {
      const to = path.join(path.dirname(data), 'backups', `before reset ${new Date().toISOString().slice(0, 19).replace('T', ' ').replaceAll(':', '-')}`); fs.mkdirSync(path.dirname(to), { recursive: true });
      try { for (let n = 0; ; n++) try { fs.renameSync(data, to); break; } catch (e) { if (n > 12 || e.code === 'EXDEV') throw e; await wait(500); } console.log(`Home AI is as new. The old data is here:\n${to}`); } catch (e) { no(`The old data could not be put aside, so nothing was removed: ${e.message}`); }
    }
  }
}
else if (cmd === 'owner reset') { const d = new Db(data), u = d.one("SELECT * FROM users WHERE role='owner'"); if (!u) console.log('There is no owner yet.'); else console.log(`Open this within one hour on this laptop, and choose a new password for “${u.name}”:\n  ${here}/#reset=${new Accounts(d).link('reset', u.id)}`); d.close(); }
else if (cmd === 'autostart on' && process.platform === 'win32') { execFileSync('reg', ['add', RUN, '/v', 'HomeAI', '/t', 'REG_SZ', '/d', `"${path.join(root, 'Home AI.exe')}" /quiet`, '/f'], { stdio: 'ignore' }); console.log('Home AI starts when you sign in to Windows.'); }
else if (cmd === 'autostart off' && process.platform === 'win32') { try { execFileSync('reg', ['delete', RUN, '/v', 'HomeAI', '/f'], { stdio: 'ignore' }); } catch { /* was not there */ } console.log('Home AI does not start by itself any more.'); }
else console.log('start | stop | status | port [number] | doctor | backup | owner reset | reset settings | reset everything | autostart on | autostart off');
