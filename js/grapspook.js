/* Grapje: 'boe' rond middernacht. Het licht gaat uit en je muis is een zaklamp waarmee je het spook zoekt.
   Geeft een functie terug die het meteen opruimt. Aan/uit: Admin -> Grapjes. */
import { ding, boedel, klink, kl, rnd, belknop } from './graphulp.js?v=1.0.100';
import { zvw, zvh, zp } from './zoom.js?v=1.2.21';
import { _t } from './i18n.js?v=1.0.123';

export const SPOOK = `<svg viewBox="0 0 120 140" aria-hidden="true"><path d="M60 6c30 0 48 22 48 52v70c0 7-7 8-11 3l-8-9c-3-3-7-3-9 0l-9 10c-3 4-8 4-11 0l-9-10c-2-3-6-3-9 0l-8 9c-4 5-11 4-11-3V58C23 28 30 6 60 6z" fill="#f4f6ff" stroke="#8b94c9" stroke-width="3" stroke-linejoin="round"/><path d="M96 34c5 8 7 16 7 26v54" fill="none" stroke="#c9d0f3" stroke-width="6" stroke-linecap="round"/><ellipse cx="46" cy="54" rx="7" ry="10" fill="#22264a"/><ellipse cx="74" cy="54" rx="7" ry="10" fill="#22264a"/><circle cx="48.500" cy="50" r="2.500" fill="#fff"/><circle cx="76.500" cy="50" r="2.500" fill="#fff"/><ellipse cx="36" cy="70" rx="7" ry="4" fill="#ffb3c7" opacity=".8"/><ellipse cx="84" cy="70" rx="7" ry="4" fill="#ffb3c7" opacity=".8"/><ellipse class="sp-mond" cx="60" cy="74" rx="7" ry="9" fill="#22264a"/>
<path class="sp-l" d="M23 84C10 80 8 68 12 62c8 2 14 8 16 14z" fill="#f4f6ff" stroke="#8b94c9" stroke-width="3" stroke-linejoin="round"/><path class="sp-r" d="M107 84c11-4 13-16 9-22-8 2-14 8-16 14z" fill="#f4f6ff" stroke="#8b94c9" stroke-width="3" stroke-linejoin="round"/></svg>`;
export function spook(X) {
  const B = boedel(), snd = (n, o) => { if (X.geluid()) klink(n, o); }, e = B.el(ding('gr-nacht', `<div class="sp-in">${SPOOK}</div><div class="sp-donker"></div><b class="sp-tel"></b><button class="ghost sp-uit" type="button"></button>`)); e.removeAttribute('aria-hidden');
  const s = e.querySelector('.sp-in'), d = e.querySelector('.sp-donker'), tel = e.querySelector('.sp-tel'), uit = e.querySelector('.sp-uit'); let raak = 0, x = 0, y = 0, klaar = false, vlucht = 0; uit.textContent = _t('Licht aan');
  const licht = (v) => { d.style.setProperty('--lx', zp(v.clientX) + 'px'); d.style.setProperty('--ly', zp(v.clientY) + 'px'); }, pan = () => kl(x / zvw() * 2 - 1, -1, 1);
  const verstop = () => { let nx, ny, n = 0; do { nx = rnd(70, zvw() - 70); ny = rnd(120, zvh() - 150); } while (++n < 20 && Math.hypot(nx - x, ny - y) < Math.min(zvw(), zvh()) * .45); x = nx; y = ny; s.style.left = x + 'px'; s.style.top = y + 'px'; };
  const toon = () => { tel.textContent = _t('Vang het spook: {0} van 3', raak); }, aan = () => { if (klaar) return; klaar = true; snd('knop', { v: .6 }); e.classList.add('licht'); B.na(900, B.stop); };
  verstop(); toon(); snd('knop', { v: .6 }); snd('oeh', { v: .4, at: .7, pan: pan() }); uit.onclick = aan; B.op(document, 'keydown', (v) => { if (v.key === 'Escape') { v.stopPropagation(); aan(); } }, true);
  if (document.activeElement?.id === 'msgInput') document.activeElement.blur();
  B.op(e, 'pointermove', licht, { passive: true }); B.op(d, 'click', (v) => { if (X.bel?.()) belknop(v)?.click(); });   // dempen en ophangen werken ook in het donker
  B.op(d, 'pointerdown', (v) => {
    licht(v); if (klaar || Date.now() < vlucht) return; if (Math.hypot(zp(v.clientX) - x, zp(v.clientY) - y) > 62) return;
    raak++; toon(); if (raak < 3) { vlucht = Date.now() + 700; for (let i = 0; i < 4; i++) snd('hihi', { v: .4, at: i * .14, p: 1 - i * .05, pan: pan() }); s.classList.add('ren'); B.na(350, () => { verstop(); B.na(380, () => s.classList.remove('ren')); }); return; }
    klaar = true; s.style.left = '50%'; s.style.top = '46%'; e.classList.add('boe'); tel.textContent = _t('BOE!'); snd('boe', { v: 1 }); snd('stamp', { v: .7 }); B.na(1500, () => { snd('hihi', { v: .4 }); snd('hihi', { v: .4, at: .15 }); }); B.na(1900, () => { snd('knop', { v: .6 }); e.classList.add('licht'); }); B.na(2800, B.stop);
  });
  B.elke(7000, () => { if (klaar) return; if (Math.random() < .5) { s.classList.add('ren'); B.na(350, () => { verstop(); B.na(380, () => s.classList.remove('ren')); }); } snd(Math.random() < .6 ? 'oeh' : 'hihi', { v: .3, pan: pan() }); });
  B.na(60000, aan); return B.stop;
}
