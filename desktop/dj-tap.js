// 1.1.14: DJ-set op de Mac. Start het hulpje "infinitum-tap" (native/infinitum-tap/main.swift) dat het geluid van één programma
// (standaard rekordbox) opvangt via Core Audio (macOS 14.2+), alleen de MASTER-kanalen, zonder je cue. Geen BlackHole of Loopback nodig.
// Het geluid (Float32 stereo) gaat in kleine stukjes naar de site; die maakt er een audiospoor van voor het spraakkanaal.
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

function helperPath() {
  const list = [
    path.join(path.dirname(process.execPath), 'infinitum-tap'),          // in de app: Contents/MacOS/infinitum-tap
    path.join(__dirname, 'native', 'bin', 'infinitum-tap')                // tijdens ontwikkelen
  ];
  return list.find((p) => { try { fs.accessSync(p, fs.constants.X_OK); return true; } catch { return false; } }) || null;
}

function macOk() {
  if (process.platform !== 'darwin') return false;
  try { const [a, b] = String(process.getSystemVersion()).split('.').map((x) => parseInt(x, 10) || 0); return a > 14 || (a === 14 && b >= 2); } catch { return false; }
}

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
    if (!macOk()) { send('djtap-msg', { error: 'macos' }); return; }
    if (!exe) { send('djtap-msg', { error: 'no-helper' }); return; }
    const args = ['tap', '--bundle', String((opts && opts.bundle) || 'rekordbox').slice(0, 200)];
    if (opts && Array.isArray(opts.channels) && opts.channels.length === 2) args.push('--channels', opts.channels.map((n) => Math.max(1, Math.min(64, n | 0))).join(','));
    let c;
    try { c = spawn(exe, args, { stdio: ['pipe', 'pipe', 'pipe'] }); } catch (e) { send('djtap-msg', { error: 'spawn', message: String(e && e.message) }); return; }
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
    if (!macOk() || !exe) { resolve({ ok: false, error: !macOk() ? 'macos' : 'no-helper' }); return; }
    execFile(exe, ['list'], { timeout: 8000, maxBuffer: 1 << 20 }, (err, out) => {
      if (err) { resolve({ ok: false, error: 'list', message: String(err.message || err) }); return; }
      try { const j = JSON.parse(String(out)); resolve({ ok: true, apps: Array.isArray(j.apps) ? j.apps.slice(0, 100) : [] }); }
      catch { resolve({ ok: false, error: 'list' }); }
    });
  });
  return { start, stop, list, supported: () => macOk() && !!helperPath() };
}

module.exports = { create, macOk, helperPath };
