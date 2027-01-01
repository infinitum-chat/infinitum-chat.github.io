/* Grapje: typ 'miauw' en er komt een kat op je typvak liggen. Hij kijkt je muis na, slaapt, mept letters weg en laat zich aaien (niet te lang).
   Geeft een functie terug die het meteen opruimt. Aan/uit: Admin -> Grapjes. */
import { ding, boedel, klink, lijn, rnd, rustig, LIJN } from './graphulp.js?v=1.0.106';
import { zrect, zvw, zvh, zp } from './zoom.js?v=1.2.21';
import { _t } from './i18n.js?v=1.0.129';

const VACHT = '#f0a453', STREEP = '#cf7a2c', BUIK = '#ffe9cf', ROZE = '#f39a9a';
const kOog = (x) => `<g class="kt-oog"><ellipse cx="${x}" cy="50" rx="8.500" ry="9" fill="#d9f0a0" stroke="${LIJN}" stroke-width="2"/><g class="kt-pup"><ellipse cx="${x}" cy="50" rx="3.600" ry="6" fill="#231a18"/><circle cx="${x + 1.5}" cy="47" r="1.700" fill="#fff"/></g></g>`;
export const KAT = `<svg viewBox="0 0 176 132" aria-hidden="true">
<g class="kt-staart"><path d="M146 88c18 0 22 12 16 24-3 7-1 12 5 13" fill="none" stroke="${LIJN}" stroke-width="17" stroke-linecap="round"/><path d="M146 88c18 0 22 12 16 24-3 7-1 12 5 13" fill="none" stroke="${VACHT}" stroke-width="12" stroke-linecap="round"/><path d="M160 97l7 5M157 109l8 2" stroke="${STREEP}" stroke-width="4" stroke-linecap="round"/></g>
<g class="kt-lijf"><path d="M44 96C40 66 62 44 96 42c36-2 60 18 60 42 0 8-4 12-12 12z" fill="${VACHT}" stroke="${LIJN}" stroke-width="3" stroke-linejoin="round"/>${lijn('M104 44c4 6 5 11 4 18M121 48c4 6 5 11 3 18M137 57c3 5 3 10 1 15', STREEP, 5)}</g>
<g class="kt-kop"><path d="M22 34 20 8c0-3 3-4 5-2l17 14zM70 34l2-26c0-3-3-4-5-2L50 20z" fill="${VACHT}" stroke="${LIJN}" stroke-width="3" stroke-linejoin="round"/><path d="M26 26l-1-12 9 8zM66 26l1-12-9 8z" fill="${ROZE}"/>
<path d="M46 18c20 0 32 14 32 33S64 84 46 84 14 70 14 51s12-33 32-33z" fill="${VACHT}" stroke="${LIJN}" stroke-width="3"/>${lijn('M46 21v11M37 23l2 8M55 23l-2 8', STREEP, 4)}
<path d="M46 60c10 0 17 5 17 12 0 8-8 12-17 12s-17-4-17-12c0-7 7-12 17-12z" fill="${BUIK}"/>
<g class="kt-open">${kOog(31)}${kOog(61)}</g><g class="kt-dicht">${lijn('M23 51c4 5 12 5 16 0M53 51c4 5 12 5 16 0')}</g><g class="kt-boosb">${lijn('M20 38l18 6M72 38l-18 6', LIJN, 4)}</g>
<path d="M42 62h8l-4 5z" fill="${ROZE}" stroke="${LIJN}" stroke-width="1.500" stroke-linejoin="round"/>${lijn('M46 67v3M46 70c-2 4-7 4-9 1M46 70c2 4 7 4 9 1', LIJN, 2)}<ellipse class="kt-bek" cx="46" cy="75" rx="5" ry="6" fill="#8d3440" stroke="${LIJN}" stroke-width="2"/>
${lijn('M20 64 4 61M20 69 5 72M72 64l16-3M72 69l15 3', LIJN, 1.6, 'opacity=".7"')}</g>
<path d="M66 100c-8 0-12-4-12-9s5-9 13-9 13 4 13 9-5 9-14 9z" fill="${BUIK}" stroke="${LIJN}" stroke-width="3"/>${lijn('M63 94v4M71 94v4', LIJN, 2)}
<g class="kt-poot"><path d="M40 100c-9 0-13-4-13-9s5-10 14-10 14 5 14 10-6 9-15 9z" fill="${BUIK}" stroke="${LIJN}" stroke-width="3"/>${lijn('M36 94v4M45 94v4', LIJN, 2)}</g></svg>`;
const KRAS = `<svg viewBox="0 0 200 200"><path d="M40 20c10 60 20 110 14 160M85 10c10 66 20 120 14 176M130 20c10 60 20 110 14 160" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M40 20c10 60 20 110 14 160M85 10c10 66 20 120 14 176M130 20c10 60 20 110 14 160" fill="none" stroke="#e2566c" stroke-width="4" stroke-linecap="round"/></svg>`;
export function kat(X) {
  const B = boedel(), plek = () => document.querySelector('#main .composer .box'), e = B.el(ding('gr-kat', `<div class="kt-in">${KAT}<span class="kt-zz"><i>z</i><i>z</i><i>z</i></span></div><button class="gr-x" type="button">×</button>`)), snd = (n, o) => { if (X.geluid()) klink(n, o); };
  e.removeAttribute('aria-hidden'); const uit = e.querySelector('.gr-x'); uit.setAttribute('aria-label', _t('Kat wegsturen')); let stand = '', vast = 0, laatst = Date.now(), aai = 0, vorig = null, spint = 0, boos = 0, tikken = 0, gaat = false; const had = !!plek();
  const zet = (s) => { if (stand === s) return; stand = s; e.dataset.stand = s; };
  const leg = () => {   // boven op de rand van het typvak, ook als dat groeit of het toetsenbord opengaat
    const b = plek(), W = Math.min(150, zvw() * .36), H = W * 132 / 176; if (had && !b) { B.stop(); return; }
    const r = b ? zrect(b) : { left: 0, right: zvw() / 2 + W / 2 + 14, top: zvh() - 40 }; e.style.width = W + 'px'; e.style.left = Math.max(r.left + 4, r.right - W - 14) + 'px'; e.style.top = r.top - H * 99 / 132 + 'px';
  };
  const weg = () => { if (gaat) return; gaat = true; zet('wakker'); e.classList.add('weg'); snd('mrr', { v: .35 }); B.na(700, B.stop); }; uit.onclick = weg;
  const kijk = (x, y) => { const r = zrect(e), dx = x - (r.left + r.width * .27), dy = y - (r.top + r.height * .38), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 90); e.style.setProperty('--kx', (dx / d * 4.2 * k).toFixed(2) + 'px'); e.style.setProperty('--ky', (dy / d * 3 * k).toFixed(2) + 'px'); };
  const word = () => { laatst = Date.now(); if (stand === 'slaap') zet('wakker'); };
  leg(); zet('wakker'); snd('miauw', { v: .5, at: .25 }); e.classList.add('mauw'); B.na(900, () => e.classList.remove('mauw')); B.elke(200, leg);
  B.op(document, 'pointermove', (v) => { if (stand === 'blij') return; kijk(zp(v.clientX), zp(v.clientY)); if (Date.now() - vast > 1200) { vast = Date.now(); word(); } }, { passive: true });
  B.op(document, 'pointerdown', (v) => { kijk(zp(v.clientX), zp(v.clientY)); }, { passive: true });
  // typen: hij wordt wakker en mept af en toe een letter weg (alleen voor de grap: je tekst blijft gewoon staan)
  B.op(document, 'input', (v) => {
    if (v.target?.id !== 'msgInput' || gaat) return; word(); const c = [...v.target.value].pop(); if (!c || !/[\p{L}\p{N}]/u.test(c) || boos > Date.now() || ++tikken < 6 || Math.random() > .3) return; tikken = 0;
    e.classList.remove('mep'); void e.offsetWidth; e.classList.add('mep'); snd('haal', { v: .3 }); const r = zrect(e), l = B.el(ding('gr-letter', '')); l.textContent = c; l.style.left = r.left + r.width * .2 + 'px'; l.style.top = r.top + r.height * .78 + 'px';
    const a = l.animate(rustig() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translate(-34px,-46px) rotate(-70deg)', offset: .3, easing: 'ease-in' }, { transform: `translate(-90px,${zvh() - r.top}px) rotate(-320deg)` }], { duration: 900 }); a.onfinish = () => l.remove(); snd('val', { v: .1, at: .1, p: 1.5 });
  }, true);
  const lijf = e.querySelector('.kt-in');
  B.op(lijf, 'pointermove', (v) => {   // aaien
    const n = [v.clientX, v.clientY]; if (vorig) { const d = Math.hypot(n[0] - vorig[0], n[1] - vorig[1]); if (d > 1.5 && Date.now() > boos && !gaat) { laatst = Date.now(); if (!spint) spint = Date.now(); aai = Date.now(); if (stand !== 'blij') { zet('blij'); snd('spin', { v: .75 }); } } } vorig = n;
  }, { passive: true }); B.op(lijf, 'pointerdown', () => { word(); if (Date.now() > boos && stand !== 'blij') { snd('mrr', { v: .4 }); } });
  let rond = 0; B.elke(650, () => {
    if (gaat) return; const nu = Date.now();
    if (stand === 'blij') {
      if (nu - aai > 1100) { zet('wakker'); spint = 0; return; }
      if (++rond % 2 === 0) snd('spin', { v: .75 }); const r = zrect(e), z = B.el(ding('gr-hart', '♥')); z.style.left = r.left + r.width * rnd(.1, .6) + 'px'; z.style.top = r.top + 'px'; const a = z.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'translateY(-16px)', opacity: 1, offset: .3 }, { transform: `translate(${rnd(-14, 14)}px,-58px)`, opacity: 0 }], 1300); a.onfinish = () => z.remove();
      if (nu - spint > 7000) {   // te lang geaaid: een tik over je scherm
        boos = nu + 4500; spint = 0; zet('boos'); snd('blaas', { v: .45 }); snd('haal', { v: .6, at: .4 }); e.classList.remove('mep'); void e.offsetWidth; e.classList.add('mep'); X.keer = (X.keer || 0) + 1;
        B.na(420, () => { const k = B.el(ding('gr-kras', KRAS)); k.style.left = zvw() / 2 + 'px'; k.style.top = zvh() * .42 + 'px'; B.na(1900, () => k.remove()); if (!rustig()) document.querySelector('#main')?.animate([0, -7, 6, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260); });
        if (X.keer % 2 === 0) B.na(2600, weg);
      }
    } else if (stand === 'boos') { if (nu > boos) { zet('wakker'); laatst = nu; } } else if (stand === 'wakker' && nu - laatst > 6000) { zet('slaap'); snd('spin', { v: .3 }); }
  });
  B.na(150000, weg); return B.stop;
}
