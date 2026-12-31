/* Grapje: bij 'honger' brengt een scooter een pizza. Iedereen in het gesprek kan een punt pakken; wie er een pakt zet een pizza-reactie op het bericht.
   Geeft een functie terug die het meteen opruimt. Aan/uit: Admin -> Grapjes. */
import { ding, boedel, klink, lijn, rnd, rustig } from './graphulp.js?v=1.0.101';
import { zvw, zvh } from './zoom.js?v=1.2.21';
import { _t } from './i18n.js?v=1.0.124';

export const SCOOTER = `<svg viewBox="0 0 180 130" aria-hidden="true"><g class="sc-wiel"><circle cx="42" cy="108" r="17" fill="#2c2f3d" stroke="#14161f" stroke-width="3"/><circle cx="42" cy="108" r="7" fill="#cfd5e4"/></g><g class="sc-wiel"><circle cx="142" cy="108" r="17" fill="#2c2f3d" stroke="#14161f" stroke-width="3"/><circle cx="142" cy="108" r="7" fill="#cfd5e4"/></g>
<path d="M14 98c0-20 12-30 32-30h30c6 0 8 4 9 10l3 16h22l14-50 12-2 14 48c4 2 8 6 9 12h-12c-4-8-12-10-18-4-4 4-5 8-5 12H62c0-14-34-20-38-2z" fill="#e5484d" stroke="#8d2029" stroke-width="3" stroke-linejoin="round"/><path d="M118 38l16-5" stroke="#2c2f3d" stroke-width="7" stroke-linecap="round"/><circle cx="136" cy="46" r="6" fill="#ffe28a" stroke="#8d2029" stroke-width="2"/>
<rect x="8" y="34" width="42" height="34" rx="5" fill="#ffb03a" stroke="#a9690f" stroke-width="3"/><path d="M29 41l12 19H17z" fill="#fff0c9" stroke="#a9690f" stroke-width="2" stroke-linejoin="round"/><circle cx="26" cy="54" r="2.500" fill="#e5484d"/><circle cx="32" cy="55" r="2.500" fill="#e5484d"/>
<path d="M60 70c-2-18 4-32 18-34 12 0 18 8 18 18l-4 18z" fill="#3b6fb5" stroke="#1f3f6e" stroke-width="3" stroke-linejoin="round"/><path d="M80 72c10-2 20 0 24 8l2 16" fill="none" stroke="#1f3f6e" stroke-width="13" stroke-linecap="round"/><path d="M80 72c10-2 20 0 24 8l2 16" fill="none" stroke="#35507a" stroke-width="8" stroke-linecap="round"/>
<path d="M82 48l36-8" stroke="#1f3f6e" stroke-width="12" stroke-linecap="round"/><path d="M82 48l36-8" stroke="#3b6fb5" stroke-width="7" stroke-linecap="round"/><circle cx="82" cy="22" r="15" fill="#f6cdb8" stroke="#8a5647" stroke-width="2.500"/><path d="M65 24c-2-16 8-24 18-24s18 8 17 18c-12-1-22 0-35 6z" fill="#e5484d" stroke="#8d2029" stroke-width="3" stroke-linejoin="round"/><circle cx="89" cy="23" r="2.200" fill="#22181a"/>${lijn('M84 30c4 3 8 2 10-1', '#8a5647', 2.2)}</svg>`;
const punt = (i) => {   // één van de acht punten
  const a = (i * 45 - 90) * Math.PI / 180, b = a + Math.PI / 4, m = (a + b) / 2, P = (h, r) => `${(100 + Math.cos(h) * r).toFixed(1)} ${(100 + Math.sin(h) * r).toFixed(1)}`, w = (h, r, k, z) => `<circle cx="${(100 + Math.cos(h) * r).toFixed(1)}" cy="${(100 + Math.sin(h) * r).toFixed(1)}" r="${z}" fill="${k}"`;
  return `<g class="pz-punt" data-i="${i}" role="button" tabindex="0" style="--dx:${(Math.cos(m) * 5).toFixed(1)}px;--dy:${(Math.sin(m) * 5).toFixed(1)}px"><path d="M100 100L${P(a, 92)}A92 92 0 0 1 ${P(b, 92)}z" fill="#d99243" stroke="#8a5420" stroke-width="2.500" stroke-linejoin="round"/><path d="M100 100L${P(a + .03, 80)}A80 80 0 0 1 ${P(b - .03, 80)}z" fill="#f8cf62"/>${w(m - .17, 58, '#cf3b34', 9.5)} stroke="#9c2722" stroke-width="2"/>${w(m + .2, 66, '#cf3b34', 8)} stroke="#9c2722" stroke-width="2"/>${w(m + .02, 32, '#cf3b34', 6.5)} stroke="#9c2722" stroke-width="1.500"/>${w(m + .16, 45, '#5d9a48', 3.6)}/>${w(m - .22, 74, '#5d9a48', 3)}/></g>`;
};
export const PIZZA = `<svg viewBox="0 0 200 200"><path d="M4 12q0-8 8-8h176q8 0 8 8v176q0 8-8 8H12q-8 0-8-8z" fill="#c99a62" stroke="#7d5628" stroke-width="3"/><path d="M12 14h176v172H12z" fill="#e6c08c"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(punt).join('')}</svg>`;
/* k.dm = gesprek met z'n tweeën (ieder een halve pizza), k.pak() = laat de anderen weten dat jij een punt hebt, k.ik = jouw id, k.los = voorbeeld: alles mag op */
export function pizza(X, k) {
  const B = boedel(), snd = (n, o) => { if (X.geluid()) klink(n, o); }, stil = rustig(), max = k.los ? 8 : k.dm ? 4 : 1; let op = 0, mijn = 0, open = false, klaar = false, bekend = new Set();
  const sc = B.el(ding('gr-scooter', SCOOTER)), e = B.el(ding('gr-pizza', `<b class="pz-kop"></b><div class="pz-doos">${PIZZA}<div class="pz-deksel"><span>PIZZA</span></div></div><button class="gr-x" type="button">×</button>`)); e.removeAttribute('aria-hidden'); e.querySelector('.gr-x').setAttribute('aria-label', _t('Sluiten'));
  const kop = e.querySelector('.pz-kop'), punten = [...e.querySelectorAll('.pz-punt')], over = () => punten.filter((p) => !p.classList.contains('op'));
  const dicht = (t) => { if (klaar) return; klaar = true; kop.textContent = t; B.na(1700, () => { e.classList.add('weg'); B.na(500, B.stop); }); }; e.querySelector('.gr-x').onclick = () => { e.classList.add('weg'); B.na(400, B.stop); };
  const tekst = () => { if (!klaar) kop.textContent = mijn >= max ? _t('Smakelijk! De rest is voor de anderen.') : k.dm ? _t('Pizza! De helft is voor jou.') : _t('Pizza! Pak een punt.'); };
  function eet(p, ik) {
    p.classList.add('op'); p.setAttribute('tabindex', '-1'); op++; if (ik) for (let i = 0; i < 3; i++) snd('hap', { v: .75, at: i * .19, p: rnd(.9, 1.15) }); else snd('hap', { v: .35, at: rnd(0, .3) });
    if (op >= 8) { snd('ta', { v: .3, at: .8 }); dicht(_t('Op! Dat was lekker.')); } else tekst();
  }
  const pak = (p) => { if (!open || klaar || p.classList.contains('op')) return; if (mijn >= max) { p.animate([0, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 200); return; } mijn++; if (mijn === 1 && !k.los) { bekend.add(k.ik); k.pak(); } eet(p, true); };
  punten.forEach((p) => { p.setAttribute('aria-label', _t('Punt pizza pakken')); p.addEventListener('click', () => pak(p)); p.addEventListener('keydown', (v) => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); pak(p); } }); });
  // de anderen: wie een pizza-reactie op het bericht zet, heeft een punt (of in een DM: zijn helft)
  function bij(l) { if (!open) { wacht = l; return; } for (const u of l) { if (bekend.has(u) || klaar) continue; bekend.add(u); if (u === k.ik) { mijn = max; tekst(); } const n = k.dm ? 4 : 1; for (let i = 0; i < n; i++) B.na(k.dm ? i * 900 : 0, () => { const p = over(); if (p.length && !klaar) eet(p[Math.floor(Math.random() * p.length)], false); }); } } let wacht = null;
  (async () => {
    const W = zvw(); sc.style.top = zvh() - 150 + 'px'; tekst();
    if (!stil) { snd('brom', { v: .5, pan: -.9, naar: .9 }); snd('toet', { v: .12, at: .7 }); sc.animate([{ transform: 'translateX(-200px)' }, { transform: `translateX(${W * .42}px) rotate(-7deg)`, offset: .45 }, { transform: `translateX(${W * .5}px)`, offset: .55 }, { transform: `translateX(${W + 60}px)` }], { duration: 2300, fill: 'forwards' }); await B.wacht(1050); } else sc.remove();
    e.classList.add('op'); snd('haal', { v: .25 }); if (!stil) await B.wacht(620); snd('doos', { v: .7 }); await B.wacht(stil ? 50 : 350); e.classList.add('open'); snd('op', { v: .14 }); await B.wacht(stil ? 50 : 500); open = true; sc.remove(); if (wacht) bij(wacht);
  })().catch(() => {});
  B.na(45000, () => dicht(_t('Het restje gaat in de koelkast.'))); return { stop: B.stop, bij };
}
