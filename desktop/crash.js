/* 1.1.36: de pagina kan crashen (in Chrome heet dat "Oeps"). Het venster bleef dan donkerblauw en deed niets meer.
   Nu laadt de app zichzelf opnieuw. Crasht hij steeds weer, dan stopt dat en komt er een scherm met een knop.
   Wat er misging komt in crashes.log in de map van de app (alleen op deze computer; er wordt niets verstuurd). */
const fs = require('fs');
const os = require('os');

const KORT = 2 * 60000, MAX = 4;   // vier keer binnen twee minuten: niet eindeloos opnieuw proberen
// Windows geeft een negatief getal; de bekende schrijfwijze is hexadecimaal (0xC0000005)
const codeT = (n) => (n < 0 ? '0x' + (n >>> 0).toString(16).toUpperCase().padStart(8, '0') : String(n));

function maak({ file, versie, nu = Date.now }) {
  let keren = [], laatste = null;
  const schrijf = (soort, d) => {
    try {
      const mb = (n) => Math.round(n / 1048576);
      const r = `${new Date(nu()).toISOString()} ${soort} reden=${d.reason} code=${codeT(d.exitCode)} vrij=${mb(os.freemem())}MB van ${mb(os.totalmem())}MB app=${versie} ${os.platform()} ${os.release()} cpu=${(os.cpus()[0] || {}).model || '?'}\n`;
      let oud = ''; try { oud = fs.readFileSync(file, 'utf8'); } catch { /* eerste keer */ }
      fs.writeFileSync(file, oud.split('\n').slice(-60).join('\n') + r);   // alleen de laatste paar bewaren
    } catch (e) { console.warn('crashes.log:', e.message); }
  };
  return {
    codeT, schrijf,
    // geeft terug wat er moet gebeuren: 'niets', 'laad' (opnieuw laden) of 'stop' (scherm met een knop)
    weg(d) {
      if (d.reason === 'clean-exit') return 'niets';
      schrijf('pagina', d); const t = nu(); laatste = { reden: d.reason, code: codeT(d.exitCode), at: t };
      keren = keren.filter((x) => t - x < KORT).concat(t); if (keren.length < MAX) return 'laad';
      keren = []; return 'stop';
    },
    // de site vraagt dit na het laden één keer op, voor een korte melding
    laatste() { const l = laatste; laatste = null; return l && nu() - l.at < 5 * 60000 ? { reden: l.reden, code: l.code } : null; }
  };
}
module.exports = { maak, codeT };
