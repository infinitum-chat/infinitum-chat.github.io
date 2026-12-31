/* Quiz: hoe hard staat wat? Eén schuif per soort geluid, met een test erbij. De standen gelden voor dit apparaat (volume in js/quizui.js).
   volumeV({ achter, muz, yt, dicht }): achter = het muziekje in de wachtkamer hoort erbij, muz = er zijn muziekvragen, yt = ook van YouTube. Geeft { bezet(ja) }: tijdens een vraag kun je de muziek niet testen.
   De test laat nooit een nummer uit de quiz horen, want de spelers zitten er misschien al bij. */
import { _t } from './i18n.js?v=1.0.124';
import { h, venster, toast, volume, zetVolume, ls, stil } from './quizui.js?v=1.0.43';
import { klank, wachtMuziek, muziekUit } from './quizklank.js?v=1.0.42';
import { speler, zoek, ontgrendel, vasteStand } from './quizgeluid.js?v=1.0.43';
const YT = { b: 'yt', i: 'dQw4w9WgXcQ', van: 43, duur: 25 }; let pv = null;   // hetzelfde nummer van Apple en van YouTube: zo hoor je het verschil
const voorbeeld = () => (pv ||= zoek('Rick Astley Never Gonna Give You Up').then((l) => { if (!l.length) throw new Error(_t('Het voorbeeld kan nu niet worden geladen.')); return { b: 'pv', u: l[0].u, van: 0, duur: 28 }; }).catch((e) => { pv = null; throw e; }));
export function volumeV({ achter, muz, yt, dicht } = {}) {
  let aan = '', beurt = 0, weg = false, bezet = false; const K = {}, sp = speler({ staat: (s) => { if (aan === 'muziek' && ['uit', 'fout', 'weg'].includes(s)) { aan = ''; verf(); } } });
  const verf = () => { for (const [k, b] of Object.entries(K)) { b.textContent = aan === k ? _t('Stop') : _t('Test'); b.setAttribute('aria-pressed', aan === k); b.disabled = k === 'muziek' && bezet; } };
  const stop = () => { const w = aan; aan = ''; if (w === 'achter') wachtMuziek.uit(); if (w === 'muziek') sp.stop(); verf(); };
  const wek = (k) => { if (k !== 'muziek' && stil()) ls.set('infinitum-quiz-stil', false); if (k === 'achter' && muziekUit()) ls.set('infinitum-quiz-wacht', false); };   // je stelt het af, dus je wilt het horen
  async function test(k) {
    if (aan === k) { stop(); return; } ontgrendel(); wek(k); if (k === 'geluid') { klank('goed'); setTimeout(() => { if (!weg) klank('fout'); }, 750); setTimeout(() => { if (!weg) klank('onthul'); }, 1500); return; }
    stop(); aan = k; verf(); if (k === 'achter') { wachtMuziek.aan(); return; }
    try { const m = yt && beurt++ % 2 ? YT : await voorbeeld(); if (!weg && aan === k && !bezet) sp.start({ ...m }); } catch (e) { if (aan === k) { aan = ''; verf(); } if (!weg) toast(e.message); }
  }
  const rij = (k, titel, uitleg) => {
    const p = h('output', { text: volume(k) + '%' }), s = h('input', { type: 'range', min: 0, max: 100, step: 5, value: volume(k), 'aria-label': titel, oninput: () => { zetVolume(k, +s.value); toon(); }, onchange: () => { if (k !== 'muziek') wek(k); if (k === 'geluid') { ontgrendel(); klank('goed'); } } }), toon = () => { p.textContent = s.value + '%'; s.style.setProperty('--s', s.value + '%'); }; toon();
    K[k] = h('button', { type: 'button', class: 'kn stil klein', onclick: () => test(k) }); return h('div', { class: 'vo-r' }, h('div', { class: 'vo-k' }, h('span', {}, h('b', { text: titel }), uitleg ? h('small', { text: uitleg }) : null), K[k]), h('div', { class: 'vo-s' }, s, p));
  };
  const v = venster(_t('Geluid afstellen'), [achter ? rij('achter', _t('Achtergrondmuziek'), _t('Het muziekje tijdens het wachten op spelers')) : null, rij('geluid', _t('Geluidjes'), _t('Aftellen, goed en fout, de uitslag')), muz ? [rij('muziek', _t('Muziek bij de vragen'), vasteStand() ? _t('Op dit apparaat regel je dit met de volumeknoppen.') : _t('Je hoort een voorbeeld, niet een nummer uit de quiz.')), sp.el] : null, h('p', { class: 'hint', text: _t('Dit geldt alleen voor dit apparaat.') })], [[_t('Klaar'), null, 'hoofd']], { dicht: () => { stop(); weg = true; sp.weg(); dicht?.(); } });
  if (muz && vasteStand()) v.el.querySelector('[aria-label="' + _t('Muziek bij de vragen') + '"]').disabled = true; sp.el.classList.add('vo-m'); verf(); if (muz) voorbeeld().catch(() => {});
  return { bezet: (ja) => { if (ja === bezet || weg) return; bezet = ja; if (ja && aan === 'muziek') stop(); else verf(); } };
}
