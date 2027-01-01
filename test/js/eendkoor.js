/* Het kwakkoor: kwaakt een vriend binnen tien seconden terug, dan zingt er bij jullie allebei een eendenkoor (js/eendpret.js start het, de server beslist: pb325).
   Zes zangers en een dirigent zingen het liedje uit js/eendmuziek.js, driestemmig en alleen met kwaken. Tik erop en ze duiken weg.
   koor(X) geeft een belofte terug die klaar is als het koor weg is; X.klaar(stop) krijgt de functie om het eerder te stoppen. */
import { _t } from './i18n.js?v=1.0.128';
import { bak, speel } from './sfx.js?v=2.4.4';
import { kwakGolf, SR, plons, ting, waai } from './eendgeluid.js?v=1.0.1';
import { KUIKEN, SNAVEL, pad, poot } from './eendteken.js?v=1.0.1';
import { LIED } from './eendmuziek.js?v=1.0.0';
import { hoogte } from './eend.js?v=1.0.115';

const T0 = 1.5, U = .265, EIND = T0 + 32 * U, hz = (n) => 440 * 2 ** ((n - 69) / 12), LAAG = [48, 48, 53, 48, 55, 48, 55, 48];   // T0: wanneer het begint; U: duur van een halve tel
const TWEE = { 72: 67, 74: 71, 76: 72, 77: 74, 79: 76, 81: 77 };   // de tweede stem onder elke noot van het wijsje
/* de partituur: [tijd, noot, lengte, stem]. Stem 0 zingt het wijsje, 1 de tweede stem, 2 de bas; het laatste akkoord is een lange KWAAAK */
export const PARTIJ = [...LIED.flatMap(([k, n, l]) => { const t = T0 + k * U, d = l > 2 ? .62 : l > 1 ? .36 : .19; return [[t, n, d, 0], [t, TWEE[n], d, 1]]; }), ...LAAG.map((n, i) => [T0 + i * 4 * U, n, .26, 2]), ...LAAG.map((n, i) => [T0 + (i * 4 + 2) * U, n + (i % 2 ? 0 : 7), .2, 2]),
  [EIND + .25, 84, .9, 0], [EIND + .25, 76, .9, 1], [EIND + .25, 48, .9, 2]].sort((a, b) => a[0] - b[0]);
const STRIK = '<path fill="#d9483b" d="M9-17l-9-5.500c-2-1-3 0-3 2v7c0 2 1 3 3 2zM9-17l9-5.500c2-1 3 0 3 2v7c0 2-1 3-3 2z"/><circle cx="9" cy="-17" r="2.600" fill="#a82d22"/>', BLAD = '<g class="ko-blad"><path fill="#fffdf0" stroke="#c9c2a8" stroke-width=".8" d="M20-10l15-5 3 12-15 5z"/><path stroke="#8a8570" stroke-width="1" d="M24-7l9-3M25-4l9-3"/></g>', STOK = '<g class="ko-stok"><path fill="#e8a413" d="M-2-12c6-5 13-9 20-10 1 3-1 6-4 8-4 3-9 5-14 6z"/><path stroke="#fff" stroke-width="2" stroke-linecap="round" d="M16-20l17-15"/></g>';
const EEND = (extra, voor = '') => `<svg viewBox="-40 -56 84 76">${voor}${poot(-8)}${poot(6)}${pad(KUIKEN)}<g class="dicht">${pad(SNAVEL.dicht)}</g><g class="open">${pad(SNAVEL.open)}</g>${extra}</svg>`;
const KOOR = [[2, 1.24], [2, 1.12], [1, .98], [1, .9], [0, .8], [0, .72]];   // [stem, grootte], van links naar rechts

export function koor({ h, geluid, namen, stil, klaar }) {
  return new Promise((af) => {
    if (document.querySelector('.koor')) { af(); return; }
    const snd = (f) => { if (geluid() && !document.hidden) f(); }, dir = h('div', { class: 'ko-e ko-dir', html: `<span>${EEND(STRIK + STOK)}</span>` }), rij = KOOR.map(([stem, s], i) => h('div', { class: 'ko-e ko-z', 'data-s': stem, style: `--s:${s};--i:${i}`, html: `<span>${EEND(STRIK + BLAD)}</span>` }));
    const noten = h('div', { class: 'ko-noten', 'aria-hidden': 'true' }), el = h('div', { class: 'koor' + (stil ? ' stil' : ''), role: 'status', popover: 'manual' },
      h('div', { class: 'ko-naam' }, h('b', { text: _t('Kwakkoor') }), h('span', {}, namen[0], h('i', { text: '+' }), namen[1])), h('div', { class: 'ko-toneel', onclick: () => weg() }, h('div', { class: 'ko-licht', 'aria-hidden': 'true' }), noten, h('div', { class: 'ko-rij' }, dir, ...rij), h('div', { class: 'ko-vloer', 'aria-hidden': 'true' })));
    el.style.bottom = Math.max(0, hoogte()) + 'px'; document.body.append(el); try { el.showPopover?.(); } catch { /* gewoon eronder */ }
    let uit = false, raf = 0, i = 0, buigt = false; const t0 = performance.now(), golf = new Map(), stem = (n, l) => { const k = n + '|' + l; if (!golf.has(k)) golf.set(k, bak(kwakGolf({ p: hz(n) / 218, l, schor: n < 60 ? .22 : .06, buig: [[0, .9], [.14, 1.02], [.4, 1], [1, .97]], tril: l > .5 ? .014 : 0 }), SR)); return golf.get(k); };
    // elke noot één keer uitrekenen, in kleine stukjes terwijl ze opkomen
    const werk = [...new Map(PARTIJ.map((p) => [p[1] + '|' + p[2], p])).values()], reken = () => { if (uit || !geluid()) return; const p = werk.shift(); if (!p) return; try { stem(p[1], p[2]); } catch { /* geen geluid mogelijk */ } setTimeout(reken, 18); }; setTimeout(reken, 60);
    snd(() => { for (let k = 0; k < 4; k++) ting(1 + k * .11, 1760, .05, -.4); });   // de dirigent tikt af
    const zing = (n, l, s) => { for (const [j, e] of rij.entries()) if (KOOR[j][0] === s) { e.classList.add('open'); clearTimeout(e.z); e.z = setTimeout(() => e.classList.remove('open'), l * 1000 + 60); if (!stil) e.firstChild.animate([{ transform: 'none' }, { transform: `translateY(${s === 2 ? -4 : -9}px) rotate(${j % 2 ? 3 : -3}deg)`, offset: .3 }, { transform: 'none' }], { duration: Math.max(230, l * 900), easing: 'ease-out' }); } };
    const noot = (n) => { const x = document.createElement('i'); x.textContent = '♪♫♩'[n % 3]; x.style.cssText = `left:${48 + Math.random() * 44}%;--k:${['#ffd23c', '#ff7fa8', '#4cd7ff', '#8fe388'][n % 4]};--h:${(Math.random() * 40 - 20).toFixed(0)}deg`; noten.append(x); setTimeout(() => x.remove(), 1500); };
    function tik() {
      if (uit) return; if (document.hidden) { stop(); return; } const t = (performance.now() - t0) / 1000;
      while (i < PARTIJ.length && PARTIJ[i][0] < t + .05) { const [op, n, l, s] = PARTIJ[i++]; if (op < t - .25) continue; snd(() => speel(stem(n, l), { v: [.5, .3, .5][s] * (l > .8 ? 1.25 : 1), at: Math.max(0, op - t), pan: [.35, .1, -.25][s], galm: .28 })); zing(n, l, s); if (s === 0 && !stil) noot(n); }
      if (t > EIND + 1.35 && !buigt) { buigt = true; el.classList.add('buig'); snd(() => { for (let k = 0; k < 14; k++) waai(.05, 2600, 1500, .1, .1 + Math.random() * .08, k * .07 + Math.random() * .03, Math.random() - .5); }); }   // applaus
      if (t > EIND + 2.9) { weg(); return; } raf = requestAnimationFrame(tik);
    }
    function stop() { if (el.isConnected) el.remove(); if (!uit) { uit = true; cancelAnimationFrame(raf); } removeEventListener('resize', stop); af(); }
    function weg() { if (uit) return; uit = true; cancelAnimationFrame(raf); el.classList.add('weg'); if (!stil) snd(() => { for (let k = 0; k < 4; k++) plons(.16, { v: .18, at: .1 + k * .09, pan: k * .3 - .5 }); }); setTimeout(stop, stil ? 60 : 560); }
    addEventListener('resize', stop); klaar?.(stop); raf = requestAnimationFrame(tik);
  });
}
