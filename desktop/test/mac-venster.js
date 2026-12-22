/* Test op een echte Mac (.github/workflows/desktop-test.yml): telt een game alleen mee zolang hij een venster heeft?
   Gebruik: node desktop/test/mac-venster.js <map met Roblox.app, gebouwd uit venster.swift> */
'use strict';
const { spawn, execFile } = require('child_process'), path = require('path'), games = require('../games.js');
const W = (ms) => new Promise((r) => setTimeout(r, ms)); let fout = 0;
const ok = (n, v, x) => { if (!v) fout++; console.log(`::${v ? 'notice' : 'error'} title=${v ? 'OK' : 'FOUT'} ${n}::${JSON.stringify(x)}`); };
(async () => {
  const p = spawn(path.join(process.argv[2], 'Roblox.app/Contents/MacOS/RobloxPlayer'), [], { stdio: ['pipe', 'inherit', 'inherit'] }), doe = async (s, ms) => { p.stdin.write(s + '\n'); await W(ms || 2500); };
  const kijk = () => new Promise((r) => { const t = Date.now(); games.macWins([p.pid], (w, d) => r({ open: !!(w && w.includes(p.pid)), gelukt: !!w, d: d && d.d ? d.d : String(d), ms: Date.now() - t })); });
  await W(4000); let r = await kijk(); ok('venster open', r.gelukt && r.open, r);
  await doe('mini'); r = await kijk(); ok('geminimaliseerd telt nog', r.open, r); await doe('terug');
  await doe('verberg'); r = await kijk(); ok('verborgen (cmd+H)', r.gelukt, r); await doe('toon');
  await doe('vol', 5000); r = await kijk(); ok('schermvullend', r.open, r); await new Promise((d) => execFile('/usr/bin/open', ['-a', 'Finder'], d)); await W(4000); r = await kijk(); ok('schermvullend op een ander bureaublad', r.open, r);
  await doe('toon', 3000); await doe('uitvol', 5000);
  const log = [], g = games.create({ send: (m) => log.push(m.game ? m.game.name : null) }); g.start({ own: [], hide: [] }); await W(8000); ok('de app ziet Roblox', log.join() === 'Roblox', log);
  await doe('sluit'); r = await kijk(); ok('rood kruisje: geen venster meer', r.gelukt && !r.open && p.exitCode === null, r);
  await W(36000); ok('en Roblox gaat uit, terwijl het programma nog draait', log.length === 2 && log[1] === null && p.exitCode === null, log);
  g.stop(); p.stdin.end(); p.kill(); process.exit(fout ? 1 : 0);
})();
