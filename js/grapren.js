/* Grapje: de knop of DM waar je op wilt klikken krijgt beentjes en springt weg; ga er met je muis achteraan.
   Wat je ziet springen is een kopie, het echte is zolang onzichtbaar. Na een paar sprongen is hij moe en kun je gewoon klikken; doe je niets, dan loopt hij terug.
   Geeft een functie terug die het meteen opruimt. Aan/uit: Admin -> Grapjes. */
import { ding, boedel, kopie, klink, lijn, kl, rnd, rustig, LIJN } from './graphulp.js?v=1.0.105';
import { zrect, zvw, zvh, zp } from './zoom.js?v=1.2.21';
import { _t } from './i18n.js?v=1.0.128';

const OGEN = `<svg viewBox="0 0 120 50" class="lg-ogen"><g class="lg-o"><ellipse cx="36" cy="28" rx="15" ry="16" fill="#fff" stroke="${LIJN}" stroke-width="3"/><circle class="rn-p" cx="36" cy="28" r="6" fill="#231a18"/><ellipse cx="84" cy="28" rx="15" ry="16" fill="#fff" stroke="${LIJN}" stroke-width="3"/><circle class="rn-p" cx="84" cy="28" r="6" fill="#231a18"/></g></svg>`;
const BENEN = `<svg viewBox="0 0 120 44" class="lg-benen"><g class="lg-b1">${lijn('M38 0v28', LIJN, 8)}<path d="M28 28h20c5 0 5 12 0 12H28c-9 0-9-12 0-12z" fill="#ffd23c" stroke="${LIJN}" stroke-width="3"/></g><g class="lg-b2">${lijn('M82 0v28', LIJN, 8)}<path d="M72 28h20c5 0 5 12 0 12H72c-9 0-9-12 0-12z" fill="#ffd23c" stroke="${LIJN}" stroke-width="3"/></g></svg>`;
/* zoek() = het echte ding (de lijst wordt soms opnieuw getekend), muis = waar je muis nu is, raak() = wat er gebeurt als je hem pakt */
export function ren(X, { zoek, muis, raak }) {
  const el = zoek(); if (!el || rustig()) return null; const r = zrect(el), k = kopie(el, 200); if (!k) return null;
  const W = zvw(), H = zvh(), B = boedel(), snd = (n, o) => { if (X.geluid()) klink(n, o); }, s = Math.min(1, W * .6 / r.width), w = r.width * s, h = r.height * s, e = B.el(ding('gr-ren', '<div class="rn-lijf"></div>' + BENEN + '<b class="gr-zeg"></b>'));
  const lijf = e.querySelector('.rn-lijf'), z = e.querySelector('.gr-zeg'), max = 4 + Math.floor(Math.random() * 3), rand = 14, T = () => [_t('Mis!'), _t('Te langzaam!'), _t('Hier ben ik!'), _t('Pak me dan!'), _t('Bijna!')];
  k.style.width = r.width + 'px'; k.style.height = r.height + 'px'; k.style.transform = `scale(${s})`; k.style.transformOrigin = '0 0'; lijf.append(k); lijf.insertAdjacentHTML('beforeend', OGEN); e.style.width = lijf.style.width = w + 'px'; e.style.height = lijf.style.height = h + 'px'; e.style.setProperty('--b', kl(w * 1.15, 34, 58) + 'px'); lijf.style.borderRadius = getComputedStyle(el).borderRadius;
  let x = r.left, y = r.top, n = 0, stand = 'wacht', klok = 0, woord = -1; const zet = () => { e.style.transform = `translate(${x}px,${y}px)`; }; zet();
  // het echte ding blijft verborgen, ook als de app de lijst intussen opnieuw tekent
  let dicht = null; const verberg = () => { const t = zoek(); if (t && t !== dicht) { dicht?.classList.remove('gr-weg'); dicht = t; t.classList.add('gr-weg'); } }; verberg(); const kijk = new MutationObserver(verberg); kijk.observe(document.body, { childList: true, subtree: true }); B.bij(() => { kijk.disconnect(); dicht?.classList.remove('gr-weg'); });
  const zeg = (t) => { z.textContent = t; z.classList.toggle('aan', !!t); if (!t) return; const q = z.offsetWidth / 2 + 8, m = x + w / 2; z.style.marginLeft = (m < q ? q - m : m > W - q ? W - q - m : 0) + 'px'; e.classList.toggle('onder', y < 60); };
  const kijkNaar = (mx, my) => { const dx = mx - x - w / 2, dy = my - y, d = Math.hypot(dx, dy) || 1; for (const p of e.querySelectorAll('.rn-p')) p.style.transform = `translate(${dx / d * 6}px,${dy / d * 6}px)`; };
  const afstand = (mx, my) => Math.hypot(Math.max(x - mx, 0, mx - x - w), Math.max(y - my, 0, my - y - h));
  function plek(mx, my) {   // een plekje in beeld, ver van je muis en niet vlak naast waar hij nu staat
    let best = null; for (let i = 0; i < 26; i++) { const a = rnd(rand, Math.max(rand, W - w - rand)), b = rnd(rand + 30, Math.max(rand + 31, H - h - 60)), dm = Math.hypot(a + w / 2 - mx, b + h / 2 - my), dx = Math.hypot(a - x, b - y), punt = Math.min(dm, 380) + Math.min(dx, 260) * .5 + rnd(0, 170); if (!best || punt > best[0]) best = [punt, a, b]; } return best;
  }
  const naar = (a, b, ms, hoog) => { const p = x, q = y, an = e.animate([0, .25, .5, .75, 1].map((t) => ({ transform: `translate(${p + (a - p) * t}px,${q + (b - q) * t - Math.sin(t * Math.PI) * hoog}px)` })), { duration: ms, easing: 'ease-in-out' }); x = a; y = b; zet(); return an; };
  const wachtOp = (ms) => { clearTimeout(klok); klok = B.na(ms, () => terug().catch(() => {})); };
  async function spring(mx, my) {
    if (stand !== 'wacht') return; stand = 'sprong'; clearTimeout(klok); zeg(''); n++; const [, a, b] = plek(mx, my); e.classList.add('benen', 'loop'); snd('boing', { v: .4, p: rnd(1.1, 1.6), pan: kl(a / W * 2 - 1, -1, 1) * .7 }); snd('haal', { v: .22, at: .05 });
    await B.klaar(naar(a, b, 330, 46)); if (stand !== 'sprong') return; e.classList.remove('loop'); snd('stamp', { v: .2, p: 1.4 }); let i; do i = Math.floor(Math.random() * 5); while (i === woord); woord = i;
    if (n >= max) { stand = 'moe'; e.classList.add('moe'); zeg(_t('Pfff… oké dan.')); snd('zucht', { v: .55 }); wachtOp(9000); return; }
    zeg(T()[i]); if (n % 2) snd('hihi', { v: .35, at: .06 }); kijkNaar(mx, my); stand = 'wacht'; wachtOp(6500); if (afstand(muis.x, muis.y) < 40 && muis.kan) spring(muis.x, muis.y).catch(() => {});
  }
  async function pak() {
    if (stand === 'gepakt' || stand === 'terug') return; stand = 'gepakt'; clearTimeout(klok); e.classList.remove('moe'); zeg(_t('Hé! Gepakt!')); snd('ta', { v: .24 }); await B.wacht(620); zeg(''); B.stop(); raak(zoek());
  }
  async function terug() { if (stand !== 'wacht' && stand !== 'moe') return; stand = 'terug'; zeg(''); e.classList.remove('moe'); const t = zoek(), q = t ? zrect(t) : null; if (q?.width) { e.classList.add('loop'); await B.klaar(naar(q.left, q.top, 620, 12)); } B.stop(); }
  B.op(window, 'pointermove', (v) => { if (v.pointerType === 'touch') return; const mx = zp(v.clientX), my = zp(v.clientY); kijkNaar(mx, my); if (stand === 'wacht' && afstand(mx, my) < 40) spring(mx, my).catch(() => {}); }, { passive: true });
  B.op(lijf, 'click', (v) => { v.preventDefault(); v.stopPropagation(); const vinger = !muis.kan, mx = zp(v.clientX), my = zp(v.clientY); if (vinger && stand !== 'moe') spring(mx, my).catch(() => {}); else pak().catch(() => {}); });
  B.op(window, 'keydown', (v) => { if (v.key === 'Escape' || v.key === 'Tab') B.stop(); }, true); const W0 = innerWidth; B.op(window, 'resize', () => { if (innerWidth !== W0) B.stop(); }); B.na(40000, B.stop);
  spring(muis.x, muis.y).catch(() => {}); return B.stop;
}
