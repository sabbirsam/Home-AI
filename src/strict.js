/** Strict mode: the laptop works only for Home AI. Programs the owner ticked are closed, a few services of Windows that nobody needs on a server rest, and Windows runs at full power. All of it can be taken back.
 *  Never touched: Windows itself, protection against viruses, drivers, remote control and VPN, Home AI and Ollama. A program with a window is only asked to close, so nothing unsaved is lost. */
import { execFile } from 'node:child_process';
import path from 'node:path';
import { No } from './util.js';
const run = (exe, args, ms = 30_000) => new Promise((ok) => { execFile(exe, args, { windowsHide: true, timeout: ms, encoding: 'utf8', maxBuffer: 8e6 }, (e, out) => ok({ ok: !e, out: out ?? '' })); });
const ps = (code, ms) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${code}`], ms);
const HIGH = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c';
/** Services that a server at home does not need. Updates, network, sound, printing and protection are not in this list on purpose. */
export const SERVICES = { SysMain: 'Loads programs ahead (SysMain)', WSearch: 'Search index of Windows', DiagTrack: 'Sends diagnosis data to Microsoft', MapsBroker: 'Offline maps', WMPNetworkSvc: 'Shares music by Media Player', XblAuthManager: 'Xbox sign-in', XblGameSave: 'Xbox saved games', XboxNetApiSvc: 'Xbox network', XboxGipSvc: 'Xbox controllers', Fax: 'Fax', RetailDemo: 'Shop demo', WalletService: 'Wallet', lfsvc: 'Location' };
const SAFE = /\\(windows defender|microsoft security client|windows security|avast|avg|avira|bitdefender|eset|kaspersky[^\\]*|mcafee|norton[^\\]*|symantec|malwarebytes|sophos|trend micro|f-secure|g data|panda security|comodo|webroot|crowdstrike|sentinelone|nvidia[^\\]*|intel|amd|ati technologies|realtek|synaptics|elantech|conexant|dolby|waves|teamviewer|anydesk|rustdesk|parsec|tailscale|wireguard|openvpn[^\\]*|nordvpn|protonvpn|cloudflare[^\\]*|zerotier|caddy|ollama)\\/i;
const NAMES = /^(system|idle|registry|smss|csrss|wininit|winlogon|services|lsass|svchost|dwm|explorer|fontdrvhost|sihost|taskhostw|ctfmon|conhost|audiodg|msmpeng|nissrv|securityhealth\w*|mpdefendercoreservice|ollama[\w -]*|llama-server|home ai|homeai|pick|thumb|node_homeai|anydesk|teamviewer\w*|rustdesk|tailscale\w*|cloudflared|nv\w*|igfx\w*|rtk\w*)$/i;
/** May this process be closed at all? */
export const mayClose = (p, { root, ollama, win }) => { const f = String(p.path ?? '').toLowerCase(), under = (d) => d && f.startsWith(path.win32.resolve(d).toLowerCase().replace(/\\?$/, '\\')); return !!f && !NAMES.test(p.name) && !SAFE.test(f) && !under(win) && !under(root) && !(ollama && under(path.win32.dirname(ollama))); };
/** Processes of one program together. */
export function programs(list, o) {
  const m = new Map(); for (const p of list) { if (p.id === process.pid || p.id === process.ppid || !mayClose(p, o)) continue; const k = p.name.toLowerCase(), x = m.get(k) ?? { name: p.name, title: '', about: '', bytes: 0, ids: [], window: false }; x.bytes += p.bytes; x.ids.push(p.id); if (p.title) { x.window = true; x.title ||= p.title; } x.about ||= p.about ?? ''; m.set(k, x); }
  return [...m.values()].sort((a, b) => b.bytes - a.bytes);
}
export class Strict {
  /** o: db, root, ollama; for tests also tasks, stop, services, admin, power. */
  constructor(o) { this.o = o; this.win = process.platform === 'win32' || !!o.tasks; this.clock = null; this.busy = false; }
  get set() { return { on: false, names: [], services: [], plan: '', ...this.o.db.settings.strict }; }
  save(x) { this.o.db.setting({ strict: { ...this.set, ...x } }); }
  async tasks() { if (this.o.tasks) return this.o.tasks(); const r = await ps("$me=(Get-Process -Id $PID).SessionId; @(Get-Process | Where-Object { $_.SessionId -eq $me -and $_.Path } | Select-Object Id,ProcessName,Path,MainWindowTitle,WorkingSet64,Description) | ConvertTo-Json -Compress"); try { return [JSON.parse(r.out)].flat().map((x) => ({ id: x.Id, name: x.ProcessName, path: x.Path, title: x.MainWindowTitle ?? '', bytes: x.WorkingSet64 ?? 0, about: x.Description ?? '' })); } catch { return null; } }
  async list() { const t = await this.tasks(); if (!t) throw new No(503, 'Windows did not say which programs run. Try again.'); return programs(t, { root: this.o.root, ollama: this.o.ollama?.(), win: process.env.SystemRoot ?? 'C:\\Windows' }); }
  async services() { if (this.o.services) return this.o.services(); const r = await ps(`@(Get-CimInstance Win32_Service | Where-Object { @('${Object.keys(SERVICES).join("','")}') -contains $_.Name } | Select-Object Name,State,StartMode,DelayedAutoStart) | ConvertTo-Json -Compress`); try { return [JSON.parse(r.out)].flat().filter((x) => x?.Name).map((x) => ({ name: x.Name, runs: x.State === 'Running', mode: x.StartMode === 'Auto' ? (x.DelayedAutoStart ? 'delayed-auto' : 'auto') : x.StartMode === 'Disabled' ? 'disabled' : 'demand' })); } catch { return []; } }
  async look(local) { if (!this.win) return { can: false }; const s = this.set, [l, v] = await Promise.all([this.list(), this.services()]); return { can: true, local, on: s.on, names: s.names, programs: l.map(({ ids, ...x }) => ({ ...x, n: ids.length })), services: v.filter((x) => x.runs || s.services.some((y) => y.name === x.name)).map((x) => ({ name: x.name, about: SERVICES[x.name], runs: x.runs, rests: s.services.some((y) => y.name === x.name) })) }; }
  /** Asks windows to close, ends what has no window. Gives back what still runs. */
  async shut(names) {
    const want = new Set(names.map((n) => n.toLowerCase())), l = (await this.list()).filter((p) => want.has(p.name.toLowerCase())); if (!l.length) return { closed: 0, freed: 0, left: [] };
    const stop = this.o.stop ?? ((id, hard) => run('taskkill', ['/PID', String(id), ...(hard ? ['/T', '/F'] : [])], 10_000));
    for (const p of l) for (const id of p.ids) await stop(id, !p.window);
    await new Promise((r) => setTimeout(r, this.o.wait ?? 5000)); const now = await this.list(), left = l.filter((p) => now.some((x) => x.name === p.name)).map((p) => p.title || p.name), gone = l.filter((p) => !now.some((x) => x.name === p.name));
    return { closed: gone.length, freed: gone.reduce((n, p) => n + p.bytes, 0), left };
  }
  /** Windows asks on the laptop itself whether this may be done. Only names from the list above ever get in here. */
  async admin(lines) { if (this.o.admin) return this.o.admin(lines); const code = Buffer.from(lines.join('\n'), 'utf16le').toString('base64'); return (await ps(`try { $p = Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '-NoProfile','-NonInteractive','-EncodedCommand','${code}'; exit $p.ExitCode } catch { exit 9 }`, 180_000)).ok; }
  async power(to) { if (this.o.power) return this.o.power(to); const had = /([0-9a-f]{8}-[0-9a-f-]{27})/i.exec((await run('powercfg', ['/getactivescheme'])).out)?.[1] ?? ''; if (!to) return had; return (await run('powercfg', ['/setactive', to])).ok ? had : ''; }
  async alone(f) { if (!this.win) throw new No(400, 'Strict mode is only for Windows.'); if (this.busy) throw new No(409, 'This is being done already.'); this.busy = true; try { return await f(); } finally { this.busy = false; } }
  on(b, local, who) {
    return this.alone(async () => {
      const have = await this.list(), names = (Array.isArray(b.names) ? b.names : []).map(String).filter((n) => have.some((p) => p.name === n) || this.set.names.includes(n)).slice(0, 200), out = { notes: [] };
      if (!this.set.plan) { const plan = await this.power(HIGH); if (plan && plan !== HIGH) this.save({ plan }); }
      const ask = (Array.isArray(b.services) ? b.services : []).filter((n) => Object.hasOwn(SERVICES, n)), was = this.set.services, now = (await this.services()).filter((x) => ask.includes(x.name) && !was.some((y) => y.name === x.name) && x.mode !== 'disabled');
      if (now.length && !local) out.notes.push('Services of Windows can only be stopped on the laptop itself, because Windows asks there.');
      else if (now.length) { const ok = await this.admin(now.flatMap((x) => [`sc.exe config ${x.name} start= demand`, `Stop-Service ${x.name} -Force -ErrorAction SilentlyContinue`])); if (ok) this.save({ services: [...was, ...now.map((x) => ({ name: x.name, mode: x.mode, runs: x.runs }))] }); else out.notes.push('The services were not stopped: Windows was not allowed to do it.'); }
      this.save({ on: true, names }); const r = await this.shut(names); this.o.db.log(who, 'Strict mode on', `${r.closed} programs closed${r.left.length ? `, still open: ${r.left.join(', ')}` : ''}`); return { ...out, ...r };
    });
  }
  off(local, who) {
    return this.alone(async () => {
      const s = this.set, notes = []; clearTimeout(this.clock);
      if (s.plan) { await this.power(s.plan); this.save({ plan: '' }); }
      if (s.services.length) { if (!local) notes.push('The services rest until you switch strict mode off on the laptop itself.'); else if (await this.admin(s.services.filter((x) => Object.hasOwn(SERVICES, x.name) && ['auto', 'delayed-auto', 'demand'].includes(x.mode)).flatMap((x) => [`sc.exe config ${x.name} start= ${x.mode}`, ...(x.runs ? [`Start-Service ${x.name} -ErrorAction SilentlyContinue`] : [])]))) this.save({ services: [] }); else notes.push('The services were not started again: Windows was not allowed to do it. Press it once more.'); }
      this.save({ on: false }); this.o.db.log(who, 'Strict mode off'); return { notes };
    });
  }
  /** After a start of Home AI: once, when the programs that begin with Windows are there. Only the ones he ticked. */
  begin() { if (!this.win || !this.set.on) return; this.clock = setTimeout(() => { if (this.set.on) this.alone(() => this.shut(this.set.names)).then((r) => { if (r.closed) this.o.db.log('Home AI', 'Strict mode', `${r.closed} programs closed after the start`); }).catch(() => {}); }, 60_000); this.clock.unref(); }
  close() { clearTimeout(this.clock); }
}
