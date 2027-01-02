/* Grapje: bij 'ik kom zo' zakt er heel langzaam een luiaard aan een touw naar beneden.
   Geeft een functie terug die het meteen opruimt. Aan/uit: Admin -> Grapjes. */
import { ding, boedel, klink, lijn, rnd, rustig, LIJN } from './graphulp.js?v=1.0.111';
import { zvw, zvh } from './zoom.js?v=1.2.21';
import { _t } from './i18n.js?v=1.0.134';

const PELS = '#9b8468', PELS2 = '#7d6850', SNUIT = '#ecdcbf';
export const LUIAARD = `<svg viewBox="0 0 170 210" aria-hidden="true"><path d="M85-10v216" stroke="#7d5f3a" stroke-width="9"/><path d="M85-10v216" stroke="#c79a5f" stroke-width="5" stroke-dasharray="7 4"/>
<path d="M58 176c-14 4-16 20-2 22 14 1 26-4 34-10M112 176c14 4 16 20 2 22-14 1-26-4-34-10" fill="none" stroke="${LIJN}" stroke-width="21" stroke-linecap="round"/><path d="M58 176c-14 4-16 20-2 22 14 1 26-4 34-10M112 176c14 4 16 20 2 22-14 1-26-4-34-10" fill="none" stroke="${PELS2}" stroke-width="15" stroke-linecap="round"/>
<path d="M85 88c32 0 46 26 46 54 0 30-18 48-46 48s-46-18-46-48c0-28 14-54 46-54z" fill="${PELS}" stroke="${LIJN}" stroke-width="3"/><path d="M85 118c17 0 26 14 26 32s-10 30-26 30-26-12-26-30 9-32 26-32z" fill="#b9a383"/>${lijn('M48 122l-5 9M52 134l-6 8M122 122l5 9M118 134l6 8', PELS2, 3)}
<path d="M58 118C36 92 44 40 84 22" fill="none" stroke="${LIJN}" stroke-width="22" stroke-linecap="round"/><path d="M58 118C36 92 44 40 84 22" fill="none" stroke="${PELS}" stroke-width="16" stroke-linecap="round"/>${lijn('M78 20l17-4M80 27l17-1M82 34l15 3', '#f5e7cd', 5)}
<g class="lu-arm"><path d="M114 120c20-8 32-26 30-52" fill="none" stroke="${LIJN}" stroke-width="22" stroke-linecap="round"/><path d="M114 120c20-8 32-26 30-52" fill="none" stroke="${PELS}" stroke-width="16" stroke-linecap="round"/>${lijn('M136 62l-3-18M144 60V41M152 62l4-17', '#f5e7cd', 5)}</g>
<g class="lu-kop"><path d="M85 50c26 0 42 16 42 38s-17 38-42 38-42-16-42-38 16-38 42-38z" fill="${PELS}" stroke="${LIJN}" stroke-width="3"/><path d="M85 60c21 0 34 11 34 28s-13 31-34 31-34-14-34-31 13-28 34-28z" fill="${SNUIT}"/><path d="M52 92c4-12 15-17 24-13 6 4 3 13-6 15-8 2-14 6-19 8zM118 92c-4-12-15-17-24-13-6 4-3 13 6 15 8 2 14 6 19 8z" fill="#6d5642"/>
<g class="lu-oog"><circle cx="69" cy="86" r="5" fill="#1d1613"/><circle cx="101" cy="86" r="5" fill="#1d1613"/><circle cx="70.500" cy="84.500" r="1.600" fill="#fff"/><circle cx="102.500" cy="84.500" r="1.600" fill="#fff"/></g><ellipse cx="85" cy="96" rx="8" ry="5.500" fill="#3a2a24"/>${lijn('M66 104c10 10 28 10 38 0', LIJN, 3)}<path d="M76 54c4-9 12-12 20-10-6 2-8 6-8 10z" fill="${PELS}" stroke="${LIJN}" stroke-width="2.500" stroke-linejoin="round"/></g></svg>`;
export function luiaard(X) {
  const B = boedel(), e = B.el(ding('gr-lui', `<div class="lu-touw"></div>${LUIAARD}<b class="gr-zeg"></b>`)), snd = (n, o) => { if (X.geluid()) klink(n, o); }, z = e.querySelector('.gr-zeg'), stil = rustig(), H = Math.min(zvh() * .24, 190);
  e.style.left = Math.min(zvw() - 170, zvw() * .7) + 'px'; const zeg = async (t, ms) => { z.classList.add('aan'); for (let i = 1; i <= t.length; i++) { z.textContent = t.slice(0, i); await B.wacht(ms); } };
  const reis = (van, naar, ms) => e.animate([{ transform: `translateY(${van}px)` }, { transform: `translateY(${naar}px)` }], { duration: stil ? 1 : ms, fill: 'forwards', easing: 'cubic-bezier(.4,0,.6,1)' });
  let au = 0; B.op(e, 'pointerdown', () => { if (Date.now() - au < 4000) return; au = Date.now(); e.classList.add('knip'); snd('oei', { v: .4, p: .62 }); B.na(1600, () => e.classList.remove('knip')); });
  (async () => {
    snd('touw', { v: .25 }); const piep = B.elke(1500, () => snd('touw', { v: .16, p: rnd(.85, 1.1) })); await B.klaar(reis(-230, H, 9000)); clearInterval(piep);
    e.classList.add('zwaai'); snd('gaap', { v: .5 }); await zeg(_t('Hooooooi…'), 260); await B.wacht(1800); snd('gaap', { v: .4, p: .85 }); await zeg(_t('Ik… kom… ook… zoooo…'), 230); await B.wacht(2600);
    z.classList.remove('aan'); e.classList.remove('zwaai'); snd('touw', { v: .25, p: .8 }); const p2 = B.elke(1300, () => snd('touw', { v: .15, p: rnd(.8, 1) })); await B.klaar(reis(H, -250, 7500)); clearInterval(p2); B.stop();
  })().catch(() => {}); return B.stop;
}
