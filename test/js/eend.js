/* Eends ontdekken en het zwemmende eendje. De app laadt dit bestand pas als het nodig is.
   ontdek(X): een ei rolt in beeld, barst open en er komt een kuiken uit. zwem(aan, X): zolang de app op Eends staat zwemt er af en toe een eendje voorbij. */
import { _t } from './i18n.js?v=1.0.3';
import { kwak, plons, krak } from './sfx.js?v=2.4.2';
import { kuikenSvg } from './eendshow.js?v=1.0.2';

const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.perf === '1';
const EI = 'M60 6C92 6 112 58 112 92c0 32-22 52-52 52S8 124 8 92C8 58 28 6 60 6z', BARST = 'M4 84l14-11 13 13 14-15 13 14 15-14 13 15 14-13 16 12';

export function ontdek({ h, geluid, probeer }) {
  if (document.querySelector('.ei-dlg')) return;
  const d = document.createElement('dialog'), stil = rustig(), snd = (f) => { if (geluid()) f(); }, wacht = [];
  d.className = 'ei-dlg' + (stil ? ' klaar' : ''); d.setAttribute('aria-labelledby', 'eiTitel');
  const ei = (id, clip) => `<svg class="ei-${id}" viewBox="0 0 120 150" aria-hidden="true"><defs><clipPath id="ei-${id}"><path d="${clip}"/></clipPath><radialGradient id="eik-${id}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fffdf4"/><stop offset=".55" stop-color="#f6e6c4"/><stop offset="1" stop-color="#cfae7c"/></radialGradient></defs><g clip-path="url(#ei-${id})"><path d="${EI}" fill="url(#eik-${id})"/><g fill="#c99f63" opacity=".45"><circle cx="36" cy="54" r="4"/><circle cx="82" cy="46" r="3"/><circle cx="74" cy="72" r="2.500"/><circle cx="30" cy="106" r="3.500"/><circle cx="88" cy="112" r="4.500"/><circle cx="58" cy="124" r="3"/></g></g></svg>`;
  const zig = 'l14-11 13 13 14-15 13 14 15-14 13 15 14-13 16 12'; const toneel = h('div', { class: 'ei-toneel' });
  toneel.innerHTML = `<span class="ei-licht"></span><div class="ei-rol"><div class="ei-wiebel"><div class="ei-gat">${kuikenSvg(false, 'ei-kuiken')}${kuikenSvg(true, 'ei-kuiken open')}</div>${ei('onder', `M4 84${zig}V150H4z`)}${ei('boven', `M4 84${zig}V0H4z`)}<svg class="ei-barst" viewBox="0 0 120 150" aria-hidden="true"><path d="${BARST}" fill="none" stroke="#7a5a2c" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/></svg></div></div>`;
  const dicht = () => { wacht.forEach(clearTimeout); d.close(); d.remove(); }, straks = (ms, f) => wacht.push(setTimeout(f, ms));
  const klaar = () => { if (d.classList.contains('klaar')) return; wacht.forEach(clearTimeout); d.classList.add('klaar'); setTimeout(() => d.querySelector('.glow')?.focus({ preventScroll: true }), 420); snd(() => kwak({ v: .3, p: 1.9, l: .14 })); toneel.classList.add('piep'); setTimeout(() => toneel.classList.remove('piep'), 420); };
  d.append(toneel, h('div', { class: 'ei-tekst' }, h('h3', { id: 'eiTitel', text: _t('Je hebt Eends ontdekt!') }), h('p', { text: _t('De geheime taal van de eenden. Eends staat vanaf nu altijd tussen de talen bij Instellingen, onder Weergave.') }),
    h('div', { class: 'ei-knoppen' }, h('button', { class: 'glow', type: 'button', text: _t('Eends proberen'), onclick: () => { dicht(); probeer(); } }), h('button', { class: 'ghost', type: 'button', text: _t('Later'), onclick: dicht }))));
  d.addEventListener('close', () => { wacht.forEach(clearTimeout); d.remove(); }); toneel.addEventListener('click', () => { if (d.classList.contains('klaar')) { snd(() => kwak({ v: .3, p: 1.9, l: .14 })); toneel.classList.add('piep'); setTimeout(() => toneel.classList.remove('piep'), 260); } else klaar(); });
  // telefoon: toetsenbord weg, en niet weer omhoog als het ei dichtgaat (de browser geeft de focus anders terug aan het tekstvak)
  if (matchMedia('(pointer: coarse)').matches) document.activeElement?.blur?.();
  document.body.append(d); d.showModal();
  if (stil) d.querySelector('.glow').focus();
  if (stil) snd(() => kwak({ v: .3, p: 1.9, l: .14 })); else { straks(1150, () => snd(krak)); straks(1500, () => snd(krak)); straks(1850, () => snd(() => { krak(); krak(.06); })); straks(2250, klaar); }
}

/* het zwemmende eendje: komt om de paar minuten langs, bovenop de onderste balk zodat hij geen knoppen bedekt. Klik = kwak en hij duikt weg */
let klok = 0, X = null;
const hoogte = () => { let y = innerHeight; for (const s of ['.composer', '#tabs']) for (const el of document.querySelectorAll(s)) { const r = el.getBoundingClientRect(); if (r.width > 40 && r.height && r.top > innerHeight * .5 && r.bottom > innerHeight - 170 && r.top < y) y = r.top; } return innerHeight - y; };
function langs() {
  if (!X) return; plan(150 + Math.random() * 150);
  if (document.hidden || rustig() || X.bezig() || document.querySelector('.zwem-eend, dialog[open], .taal-storm')) return;
  const naarLinks = Math.random() < .5, b = document.createElement('button'), W = innerWidth; b.type = 'button'; b.className = 'zwem-eend'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = `<span class="ze-in">${kuikenSvg(false, 'ze-dicht')}${kuikenSvg(true, 'ze-open')}</span><svg class="ze-golf" viewBox="0 0 90 14" aria-hidden="true"><path d="M2 8c7-6 14-6 21 0s14 6 21 0 14-6 21 0 14 6 21 0" fill="none" stroke="#7ec4ff" stroke-width="3" stroke-linecap="round"/></svg><span class="ze-kwak">kwak!</span>`;
  b.style.bottom = Math.max(0, hoogte() - 3) + 'px'; if (naarLinks) b.classList.add('links'); document.body.append(b);
  const a = b.animate([{ transform: `translateX(${naarLinks ? W + 20 : -110}px)` }, { transform: `translateX(${naarLinks ? -110 : W + 20}px)` }], { duration: 9000 + W * 7, easing: 'linear' }); a.onfinish = () => b.remove();
  b.addEventListener('click', () => { if (b.classList.contains('duik')) return; a.pause(); b.classList.add('duik'); if (X?.geluid()) { kwak({ v: .35, p: 1.7, l: .16 }); setTimeout(() => plons(.08), 420); } setTimeout(() => b.remove(), 1150); });
}
const plan = (s) => { clearTimeout(klok); klok = setTimeout(langs, s * 1000); };
export function zwem(aan, opt) { clearTimeout(klok); if (!aan) { X = null; document.querySelector('.zwem-eend')?.remove(); return; } X = opt; plan(opt.eerst ?? 25); }
export const nu = () => langs();   // voor de test
