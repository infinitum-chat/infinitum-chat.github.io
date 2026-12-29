/* Test op een echte Mac (.github/workflows/desktop-test.yml): vangt het hulpje het geluid van de Mac op, zonder dat van Infinitum zelf?
   Een ander programma speelt 440 Hz (gestart buiten dit script om), wij spelen zelf 1000 Hz. Alleen 440 mag binnenkomen.
   Gebruik: node desktop/test/mac-geluid.js <1000hz.wav> [ander geluidsapparaat] */
'use strict';
const { spawn, execFileSync } = require('child_process'); if (!process.getSystemVersion) process.getSystemVersion = () => execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim();   // in de app doet Electron dit
const lib = require('../dj-tap.js');
const W = (ms) => new Promise((r) => setTimeout(r, ms)); let fout = 0, pcm = [], rate = 48000; const log = [];
const ok = (n, v, x) => { if (!v) fout++; console.log(`::${v ? 'notice' : 'error'} title=${v ? 'OK' : 'FOUT'} ${n}::${JSON.stringify(x)}`); };
const sterkte = (f) => { const b = Buffer.concat(pcm), n = Math.floor(b.length / 8), k = 2 * Math.cos(2 * Math.PI * f / rate); let a = 0, c = 0; for (let i = 0; i < n; i++) { const s = b.readFloatLE(i * 8) + k * a - c; c = a; a = s; } return n ? Math.sqrt(Math.max(0, a * a + c * c - k * a * c)) * 2 / n : 0; };
(async () => {
  const wij = spawn('/usr/bin/afplay', [process.argv[2]], { stdio: 'inherit' }); await W(1500);
  const t = lib.create({ send: (ch, m) => { if (ch === 'djtap-pcm') pcm.push(Buffer.from(m)); else { if (m.ok || m.rate) rate = m.rate; if (typeof m.level !== 'number') { log.push(m); console.log(JSON.stringify(m)); } } } });
  const meet = async (ms) => { pcm = []; await W(ms); return { ander: +sterkte(440).toFixed(4), wij: +sterkte(1000).toFixed(4), bytes: pcm.reduce((s, b) => s + b.length, 0), rate }; };
  t.start({ system: true }); await W(5000); let m = await meet(3000);
  ok('het hulpje draait', log.some((x) => x.ok) && !log.some((x) => x.error || x.ended), log); ok('het geluid komt aaneengesloten binnen', Math.abs(m.bytes / 8 / rate - 3) < .5, m); ok('geluid van een ander programma', m.ander > .05, m); ok('niet dat van Infinitum zelf', m.wij < m.ander / 50, m);
  const later = spawn('/usr/bin/afplay', [process.argv[2]], { stdio: 'inherit' }); await W(2500); m = await meet(2000); ok('ook niet als Infinitum pas later geluid maakt', m.ander > .05 && m.wij < m.ander / 50, m); later.kill();
  // een paar keer wisselen; 'stukjes' is de sterkte per kwart seconde (100 = 1.0), zodat je ziet of het geluid zacht is of even hapert
  const eerst = log.find((x) => x.ok)?.device; for (const d of process.argv[3] ? [process.argv[3], eerst, process.argv[3]] : []) {
    execFileSync('SwitchAudioSource', ['-s', d]); await W(4000); m = await meet(2000); const alles = Buffer.concat(pcm), kwart = rate / 4 * 8; m.stukjes = [];
    for (let i = 0; i + kwart <= alles.length; i += kwart) { pcm = [alles.subarray(i, i + kwart)]; m.stukjes.push(Math.round(sterkte(440) * 100)); }
    ok('ander geluidsapparaat (' + d + '): het geluid loopt door en is even hard', m.ander > .2 && m.wij < m.ander / 50, m);
  }
  t.stop(); wij.kill(); await W(500); process.exit(fout ? 1 : 0);
})();
