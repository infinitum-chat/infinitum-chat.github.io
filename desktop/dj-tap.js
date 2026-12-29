// 1.1.14: DJ-set op de Mac. Start het hulpje "infinitum-tap" (native/infinitum-tap/main.swift) dat het geluid van één programma
// (standaard rekordbox) opvangt via Core Audio (macOS 14.2+), alleen de MASTER-kanalen, zonder je cue. Geen BlackHole of Loopback nodig.
// Het geluid (Float32 stereo) gaat in kleine stukjes naar de site; die maakt er een audiospoor van voor het spraakkanaal.
// 1.1.37: { system: true } = al het geluid van de Mac behalve Infinitum zelf, voor het geluid bij schermdelen (alleen Mac).
// 1.1.18: ook op Windows (10 versie 2004 of nieuwer), met infinitum-tap.exe (native/infinitum-tap-win/main.cpp, WASAPI). Zelfde afspraken.
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const WIN = process.platform === 'win32';
const EXE = WIN ? 'infinitum-tap.exe' : 'infinitum-tap';
function helperPath() {
  const list = [
    path.join(path.dirname(process.execPath), EXE),          // in de app: Contents/MacOS/infinitum-tap, of naast Infinitum.exe
    path.join(__dirname, 'native', 'bin', EXE)                // tijdens ontwikkelen
  ];
  return list.find((p) => { try { fs.accessSync(p, WIN ? fs.constants.F_OK : fs.constants.X_OK); return true; } catch { return false; } }) || null;
}

function macOk() {
  if (process.platform !== 'darwin') return false;
  try { const [a, b] = String(process.getSystemVersion()).split('.').map((x) => parseInt(x, 10) || 0); return a > 14 || (a === 14 && b >= 2); } catch { return false; }
}
// Windows 10 versie 2004 (build 19041) of nieuwer: daar kan Windows het geluid van één programma opvangen
function winOk() {
  if (!WIN) return false;
  try { const [a, , c] = String(os.release()).split('.').map((x) => parseInt(x, 10) || 0); return a > 10 || (a === 10 && c >= 19041); } catch { return false; }
}
const osOk = () => macOk() || winOk();
const osErr = () => (WIN ? 'windows' : 'macos');

function create({ send }) {
  let child = null, buf = [], bufLen = 0, flushT = null, errLine = '';
  const CHUNK = 8192 * 2;   // ongeveer 45 ms bij 44,1 kHz stereo Float32 (8 bytes per frame)
  const flush = () => {
    flushT = null;
    if (!bufLen) return;
    const b = Buffer.concat(buf, bufLen); buf = []; bufLen = 0;
    send('djtap-pcm', new Uint8Array(b.buffer, b.byteOffset, b.byteLength - (b.byteLength % 8)));
  };
  const stop = () => {
    if (flushT) { clearTimeout(flushT); flushT = null; }
    buf = []; bufLen = 0;
    if (child) { const c = child; child = null; try { c.stdin.end(); } catch {} try { c.kill('SIGTERM'); } catch {} }
  };
  const start = (opts) => {
    stop();
    const exe = helperPath();
    if (!osOk()) { send('djtap-msg', { error: osErr() }); return; }
    if (!exe) { send('djtap-msg', { error: 'no-helper' }); return; }
    const args = opts && opts.system ? ['system'] : ['tap', '--bundle', String((opts && opts.bundle) || 'rekordbox').slice(0, 200)];
    if (opts && Array.isArray(opts.channels) && opts.channels.length === 2 && !opts.system) args.push('--channels', opts.channels.map((n) => Math.max(1, Math.min(64, n | 0))).join(','));
    let c;
    try { c = spawn(exe, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); } catch (e) { send('djtap-msg', { error: 'spawn', message: String(e && e.message) }); return; }
    child = c;
    let carry = null;   // stukjes die niet op een hele frame eindigen
    c.stdout.on('data', (d) => {
      if (child !== c) return;
      if (carry) { d = Buffer.concat([carry, d]); carry = null; }
      const rest = d.length % 8;
      if (rest) { carry = Buffer.from(d.subarray(d.length - rest)); d = d.subarray(0, d.length - rest); }
      if (!d.length) return;
      buf.push(d); bufLen += d.length;
      if (bufLen >= CHUNK) flush();
      else if (!flushT) flushT = setTimeout(flush, 30);
    });
    c.stderr.on('data', (d) => {
      if (child !== c) return;
      errLine += d.toString('utf8');
      let i;
      while ((i = errLine.indexOf('\n')) >= 0) {
        const line = errLine.slice(0, i).trim(); errLine = errLine.slice(i + 1);
        if (!line) continue;
        try { send('djtap-msg', JSON.parse(line)); } catch { /* geen JSON: overslaan */ }
      }
      if (errLine.length > 10000) errLine = '';
    });
    c.on('error', (e) => { if (child === c) { child = null; send('djtap-msg', { error: 'spawn', message: String(e && e.message) }); } });
    c.on('exit', (code, sig) => { if (child === c) { child = null; send('djtap-msg', { ended: true, code, signal: sig }); } });
  };
  const list = () => new Promise((resolve) => {
    const exe = helperPath();
    if (!osOk() || !exe) { resolve({ ok: false, error: !osOk() ? osErr() : 'no-helper' }); return; }
    execFile(exe, ['list'], { timeout: 8000, maxBuffer: 1 << 20, windowsHide: true }, (err, out) => {
      if (err) { resolve({ ok: false, error: 'list', message: String(err.message || err) }); return; }
      try { const j = JSON.parse(String(out)); resolve({ ok: true, apps: Array.isArray(j.apps) ? j.apps.slice(0, 100) : [] }); }
      catch { resolve({ ok: false, error: 'list' }); }
    });
  });
  return { start, stop, list, supported: () => osOk() && !!helperPath() };
}

module.exports = { create, macOk, winOk, helperPath };
