/* Grapje: tik 10 keer op het logo en het loopt boos weg.
   De echte knoppen en berichten blijven staan: wat je ziet bewegen is een kopie, het echte is zolang onzichtbaar.
   Geeft een functie terug die het meteen opruimt. Aan/uit: Admin -> Grapjes. */
import { ding, boedel, klink, lijn, kl, rustig, LIJN } from './graphulp.js?v=1.0.110';
import { zrect, zvw } from './zoom.js?v=1.2.21';
import { _t } from './i18n.js?v=1.0.133';

const BLIK = (n) => `<svg viewBox="0 0 120 50" class="lg-ogen"><g class="lg-o"><ellipse cx="36" cy="28" rx="15" ry="16" fill="#fff" stroke="${LIJN}" stroke-width="3"/><circle cx="40" cy="31" r="6" fill="#231a18"/><ellipse cx="84" cy="28" rx="15" ry="16" fill="#fff" stroke="${LIJN}" stroke-width="3"/><circle cx="80" cy="31" r="6" fill="#231a18"/></g>${n ? `<path d="M14 6l38 14M106 6L68 20" stroke="${LIJN}" stroke-width="8" stroke-linecap="round"/>` : ''}</svg>`;
const BENEN = `<svg viewBox="0 0 120 44" class="lg-benen"><g class="lg-b1">${lijn('M38 0v28', LIJN, 8)}<path d="M28 28h20c5 0 5 12 0 12H28c-9 0-9-12 0-12z" fill="#e5484d" stroke="${LIJN}" stroke-width="3"/></g><g class="lg-b2">${lijn('M82 0v28', LIJN, 8)}<path d="M72 28h20c5 0 5 12 0 12H72c-9 0-9-12 0-12z" fill="#e5484d" stroke="${LIJN}" stroke-width="3"/></g></svg>`;
const KOFFER = `<svg viewBox="0 0 64 56" class="lg-koffer"><path d="M22 16V8q0-4 4-4h12q4 0 4 4v8" fill="none" stroke="${LIJN}" stroke-width="5"/><rect x="4" y="15" width="56" height="38" rx="6" fill="#b5733a" stroke="${LIJN}" stroke-width="3"/><path d="M16 15v38M48 15v38" stroke="#7e4a1f" stroke-width="5"/><circle cx="32" cy="34" r="8" fill="#ffd23c" stroke="${LIJN}" stroke-width="2"/><path d="M29 34h6M32 31v6" stroke="${LIJN}" stroke-width="2"/></svg>`;
export function logo(X) {   // geeft { tik(n), loop(), stop }
  const el = document.querySelector('#premiumBtn'); if (!el || !el.offsetWidth) return null; const B = boedel(), snd = (n, o) => { if (X.geluid()) klink(n, o); }, stil = rustig(), r = zrect(el), e = B.el(ding('gr-logo', '')); let stand = -1, bezig = false, kalm = 0;
  const k = el.cloneNode(true); k.removeAttribute('id'); k.inert = true; k.querySelector('.unread')?.remove(); Object.assign(k.style, { width: r.width + 'px', height: r.height + 'px', margin: 0, order: 0 }); e.style.left = r.left + 'px'; e.style.top = r.top + 'px'; e.style.width = r.width + 'px'; e.style.height = r.height + 'px'; e.innerHTML = '<div class="lg-lijf"></div>' + BENEN + KOFFER + '<b class="gr-zeg"></b>';
  const lijf = e.querySelector('.lg-lijf'), z = e.querySelector('.gr-zeg'), zeg = (t) => { z.textContent = t; z.classList.toggle('aan', !!t); }; lijf.append(k); lijf.insertAdjacentHTML('beforeend', BLIK(0)); el.classList.add('gr-door'); B.bij(() => el.classList.remove('gr-door'));   // doorzichtig, zodat je erop kunt blijven klikken
  const T = () => [_t('Hé!'), _t('Au!'), _t('Stop daarmee.'), _t('Ik waarschuw je…'), _t('NU IS HET KLAAR!')];
  function tik(n) {   // n = hoeveelste klik, vanaf 4
    if (bezig) return; clearTimeout(kalm); kalm = B.na(3500, B.stop); const s = kl(Math.floor((n - 4) / 1.5), 0, 4); e.dataset.boos = s; if (s !== stand) { stand = s; lijf.querySelector('.lg-ogen').outerHTML = BLIK(s > 1); zeg(T()[s]); }
    snd(n % 2 ? 'boing' : 'grom', { v: .2 + s * .09, p: n % 2 ? 1.5 : 1.2 - s * .06 }); if (!stil) lijf.animate([0, -1, 1, -1, 1, 0].map((x) => ({ transform: `translateX(${x * (2 + s * 2)}px) rotate(${x * (1 + s)}deg)` })), 260); if (n >= 10) loop();
  }
  async function loop() {
    if (bezig) return; bezig = true; clearTimeout(kalm); e.dataset.boos = 4; lijf.querySelector('.lg-ogen').outerHTML = BLIK(1); zeg(_t('NU IS HET KLAAR!')); snd('grom', { v: .8, p: .8 }); await B.wacht(900); zeg(''); e.classList.add('benen'); snd('op', { v: .2 }); await B.wacht(450);
    const ver = zvw() - r.left + 30, ms = stil ? 1 : Math.max(1300, ver * 5), stappen = (d, h) => { for (let i = 0; i < d / 230; i++) snd('stamp', { v: h, at: i * .23, p: 1.25, pan: kl(r.left / zvw() * 2 - 1 + i * .1, -1, 1) }); };
    e.classList.add('loop'); if (!stil) stappen(ms, .4); await B.klaar(e.animate([{ transform: 'none' }, { transform: `translateX(${ver}px)` }], { duration: ms, fill: 'forwards' })); snd('deur', { v: .9, pan: .8 }); if (!stil) document.querySelector('#app')?.animate([0, 4, -3, 2, 0].map((y) => ({ transform: `translateY(${y}px)` })), 260);
    const b = B.el(ding('gr-briefje', '')); b.textContent = _t('Ben even weg.'); b.style.left = r.left + r.width / 2 + 'px'; b.style.top = r.top + r.height / 2 + 'px'; await B.wacht(5200);
    b.remove(); e.dataset.boos = 0; e.classList.add('koffer', 'terug'); lijf.querySelector('.lg-ogen').outerHTML = BLIK(0); if (!stil) stappen(ms * 1.3, .2); await B.klaar(e.animate([{ transform: `translateX(${ver}px)` }, { transform: 'none' }], { duration: ms * 1.3, fill: 'forwards' })); e.classList.remove('loop');
    snd('zucht', { v: .5 }); zeg(_t('Goed dan. Ik blijf.')); await B.wacht(2300); zeg(''); e.classList.remove('koffer', 'benen'); snd('ta', { v: .22 }); await B.wacht(500); B.stop();
  }
  return { tik, loop: () => { loop().catch(() => {}); }, stop: B.stop };
}
