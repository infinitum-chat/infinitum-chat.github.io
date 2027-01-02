/* Grapje: typt een bepaald iemand een bepaald woord, dan springt er een getekend ventje in beeld dat met zijn vinger 'niet doen' zwaait.
   Wie en welk woord staan op de server (config/idd, pb322); aan- en uitzetten kan in Admin -> Grapjes. Standaard zien alleen moderators het.
   De tekening is een eigen svg en de geluidjes worden ter plekke uitgerekend, dus er wordt niets gedownload. */
import { bak, speel } from './sfx.js?v=2.4.4';
import { _t } from './i18n.js?v=1.0.133';

const HUID = '#f6cdb8', SCHADUW = '#e6ac96', LIJN = '#8a5647', HAAR = '#cfa565', HAAR2 = '#b3864a', HAAR3 = '#ecd197', TRUI = '#5d7d92', TRUI2 = '#476478';
const lijn = (d, k = LIJN, w = 3, extra = '') => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const oog = (x) => `<g class="nd-oog"><ellipse cx="${x}" cy="170" rx="21" ry="18.500" fill="#fff" stroke="${LIJN}" stroke-width="2.500"/><g class="nd-pupil"><circle cx="${x}" cy="170" r="11.500" fill="#7f9c96"/><circle cx="${x}" cy="170" r="11.500" fill="none" stroke="#4f6a68" stroke-width="2"/><circle cx="${x}" cy="170" r="5.500" fill="#1d2430"/><circle cx="${x + 4}" cy="165.500" r="3" fill="#fff"/></g>${lijn(`M${x - 22} 165c5-11 13-15 22-15s17 4 22 15`, '#6d4437', 3.5)}</g>`;
export const VENTJE = `<svg viewBox="0 0 352 340" aria-hidden="true">
<g class="nd-lijf"><path d="M36 340h232v90H36z" fill="${TRUI}"/><path d="M36 344c2-46 24-68 62-76l54-8 54 8c38 8 60 30 62 76z" fill="${TRUI}"/><path d="M104 344c-4-30-2-50 2-72M200 344c4-30 2-50-2-72" fill="none" stroke="${TRUI2}" stroke-width="4" stroke-linecap="round"/>
<path d="M126 236h52v34c0 14-12 24-26 24s-26-10-26-24z" fill="${SCHADUW}"/><path d="M94 270c4-16 16-22 30-24-2 24 8 38 28 46-6 12-14 20-24 26-18-10-30-26-34-48zM210 270c-4-16-16-22-30-24 2 24-8 38-28 46 6 12 14 20 24 26 18-10 30-26 34-48z" fill="#7394a8" stroke="${TRUI2}" stroke-width="3" stroke-linejoin="round"/></g>
<g class="nd-kop">
<path d="M58 206C40 176 38 128 54 92 72 52 110 30 154 30c46 0 82 22 98 62 14 36 14 82-4 114-6 10-16 12-22 6L80 212c-6 6-16 4-22-6z" fill="${HAAR2}"/>
<path d="M68 150c0-46 34-74 84-74s84 28 84 74c0 40-10 70-30 92-16 17-34 26-54 26s-38-9-54-26c-20-22-30-52-30-92z" fill="${HUID}" stroke="${LIJN}" stroke-width="2.500"/>
<path d="M84 210c6-6 20-7 28 0-4 9-22 10-28 0zM192 210c6-6 22-7 28 0-4 9-22 10-28 0z" fill="#f09d92" opacity=".5"/>
${oog(114)}${oog(190)}
<g class="nd-brauw">${lijn('M91 143c10-8 24-9 38-1', HAAR2, 6)}${lijn('M175 142c14-8 28-7 38 1', HAAR2, 6)}</g>
<path d="M152 178c-3 12-12 20-11 26 1 7 21 7 22 0 1-6-8-14-11-26z" fill="${SCHADUW}" opacity=".55"/>${lijn('M140 204c3 6 8 4 12 6 4-2 9 0 12-6')}
<g class="nd-dicht"><path d="M122 232c12-5 22-7 30-3 8-4 18-2 30 3-9 10-20 14-30 14s-21-4-30-14z" fill="#dd8284"/>${lijn('M117 230c10 3 22 5 35 4 13 1 25-1 35-4', '#9c4d50', 3)}</g>
<g class="nd-open"><path d="M134 235c0-9 8-14 18-14s18 5 18 14c0 11-8 18-18 18s-18-7-18-18z" fill="#6d2733" stroke="#d47a7c" stroke-width="4"/><path d="M141 245c5-5 17-5 22 0-3 4-7 6-11 6s-8-2-11-6z" fill="#e88a8c"/></g>
<path d="M50 178C38 128 46 82 78 54c24-21 52-29 84-25 44 5 78 32 89 74 7 26 5 52-3 76-6-8-10-18-11-30-10-6-18-16-23-28-2 12 1 20 5 26-18-4-32-14-40-28-2 12 0 20 4 28-20-2-36-12-45-28-2 14-10 26-24 34 2-8 2-14 0-20-8 16-20 26-36 32-5 12-11 24-28 13z" fill="${HAAR}" stroke="${HAAR2}" stroke-width="2.500" stroke-linejoin="round"/>
<path d="M234 118c10 10 24 14 40 8-4 8-10 13-18 15 8 3 16 2 24-3-6 13-20 21-38 17-8-12-11-24-8-37z" fill="${HAAR}" stroke="${HAAR2}" stroke-width="2.500" stroke-linejoin="round"/>
<path d="M130 28c-6-9-15-13-25-12 7 4 11 9 13 16zM160 27c1-11 8-18 18-20-4 7-5 13-3 21z" fill="${HAAR}" stroke="${HAAR2}" stroke-width="2.500" stroke-linejoin="round"/>
${lijn('M72 128c2-34 18-60 44-76M98 118c4-30 18-52 40-66M140 100c-2-18 4-34 16-46M176 108c-6-18-6-36 0-52M212 118c-8-22-16-40-30-56M240 128c-4-24-14-44-32-58', HAAR3, 4.5, 'opacity=".85"')}${lijn('M62 150c-2-24 2-44 12-62M124 104c0-14 4-28 12-40M196 112c-8-16-10-32-8-46', HAAR2, 3, 'opacity=".6"')}
</g>
<g class="nd-arm" transform="translate(26 0)"><path d="M246 340h56v90h-56z" fill="${TRUI}" stroke="${TRUI2}" stroke-width="3"/><path d="M246 346c-2-26 0-46 6-62h44c6 18 8 38 6 62z" fill="${TRUI}" stroke="${TRUI2}" stroke-width="3"/><path d="M247 276h54c5 0 7 4 6 9l-2 9h-62l-2-9c-1-5 1-9 6-9z" fill="#7394a8" stroke="${TRUI2}" stroke-width="3"/>
<g class="nd-hand">${lijn('M240 160c-6 6-9 13-9 21M289 160c6 6 9 13 9 21', '#ffd76a', 4.5, 'class="nd-zwaai"')}<path d="M253 230v-64c0-15 22-15 22 0v58z" fill="${HUID}" stroke="${LIJN}" stroke-width="3" stroke-linejoin="round"/><path d="M258 170c1-7 11-7 12 0z" fill="#fbe5da"/>${lijn('M258 193c4 2 9 2 13 0', SCHADUW, 2.5)}
<path d="M250 232c0-14 10-20 24-20h18c14 0 22 8 22 22v16c0 17-10 28-24 28h-20c-13 0-20-10-20-24z" fill="${HUID}" stroke="${LIJN}" stroke-width="3" stroke-linejoin="round"/><path d="M254.600 216h18.800v14h-18.800z" fill="${HUID}"/>
<path d="M276 222c0-10 14-11 14-1v20c0 9-14 9-14 0zM290 222c0-10 13-11 13-1v21c0 9-13 9-13 0zM303 227c1-8 12-8 12 1v15c0 8-12 9-12 1z" fill="${HUID}" stroke="${LIJN}" stroke-width="3"/><path d="M248 240c2-9 12-13 20-7l22 14c10 7 3 20-8 15l-18-7c-10 0-18-5-16-15z" fill="${HUID}" stroke="${LIJN}" stroke-width="3" stroke-linejoin="round"/></g></g></svg>`;

/* ---------- geluidjes ---------- */
const SR = 32000, PI2 = Math.PI * 2, kl = (x) => Math.max(0, Math.min(1, x)), leeg = (s) => new Float32Array(Math.ceil(s * SR));
const hard = (d) => { let m = 1e-6; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] /= m; for (let i = 0; i < 300 && i < d.length; i++) d[d.length - 1 - i] *= i / 300; return d; };
function band(f, br) { const w = PI2 * f / SR, al = Math.sin(w) * br / f / 2, a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; }
// 'uh' met een stem: een zoemtoon door de klank van een mond. Hoog en dan laag klinkt als 'uh-uh': niet doen
export function uhGolf(f = 300, l = .2, zak = .86) {
  const d = leeg(l + .04), F = [band(720, 110), band(1250, 140), band(2700, 260), band(3700, 380)], G = [1, .7, .28, .12]; let fase = 0;
  for (let i = 0; i < l * SR; i++) { const t = i / SR, x = t / l; fase = (fase + f * (1 + (zak - 1) * x * x) * (1 + .012 * Math.sin(PI2 * 6 * t)) / SR) % 1; const b = (fase < .6 ? Math.sin(Math.PI * fase / .6) ** 2 : 0) - .3 + (Math.random() - .5) * .06; let y = 0; F.forEach((g, k) => { y += g(b) * G[k]; }); d[i] = Math.tanh(y * 3) * kl(t / .008) * kl((l - t) / .05); }
  return hard(d);
}
export function boingGolf() { const l = .75, d = leeg(l); let p = 0, q = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, f = (150 + 260 * kl(t / .3)) * (1 + .22 * Math.sin(PI2 * 13 * t) * Math.exp(-t * 3)); p += PI2 * f / SR; q += PI2 * f * 2.01 / SR; d[i] = (Math.sin(p) + .45 * Math.sin(q + Math.sin(p) * .8)) * Math.exp(-t * 5) * kl(t / .004); } return hard(d); }
export function tskGolf() { const d = leeg(.09), a = band(3300, 900), b = band(5600, 1500); for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] = (a(Math.random() * 2 - 1) + .7 * b(Math.random() * 2 - 1)) * kl(t / .0015) * (Math.exp(-t * 130) + .12 * Math.exp(-t * 35)); } return hard(d); }
export function fluitGolf(a, b, l) { const d = leeg(l); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, x = t / l; p += PI2 * a * (b / a) ** x * (1 + .018 * Math.sin(PI2 * 7 * t)) / SR; d[i] = (Math.sin(p) + .12 * Math.sin(p * 2) + (Math.random() - .5) * .05) * kl(t / .03) * kl((l - t) / .08); } return hard(d); }
function geluidjes() {
  const G = (g, o) => { try { speel(bak(g, SR), o); } catch { /* geen geluid */ } };
  G(fluitGolf(420, 1150, .26), { v: .16 }); G(boingGolf(), { v: .4, at: .24, galm: .1 });
  G(uhGolf(330, .17, .95), { v: .55, at: .85, galm: .08 }); G(uhGolf(245, .3, .8), { v: .6, at: 1.09, galm: .08 });
  for (let i = 0; i < 3; i++) G(tskGolf(), { v: .42, at: 1.75 + i * .24, pan: .15, galm: .06 });
  G(fluitGolf(1150, 300, .42), { v: .15, at: 3.25 });
}

let nu = null;
export function stop() { nu?.remove(); nu = null; }
/* h = elementmaker van de app, geluid = mag er nu geluid zijn */
export function nietdoen({ h, geluid }) {
  if (nu || document.hidden) return false;
  const stil = matchMedia('(prefers-reduced-motion: reduce)').matches, el = nu = h('div', { class: 'nd-in' + (stil ? ' stil' : ''), role: 'status', popover: 'manual' });
  const weg = () => { if (nu !== el || el.classList.contains('weg')) return; el.classList.add('weg'); setTimeout(() => { el.remove(); if (nu === el) nu = null; }, stil ? 40 : 450); };
  el.append(h('div', { class: 'nd-pop', html: VENTJE, onclick: weg }), h('b', { class: 'nd-tekst', text: _t('Niet doen!') }));
  // op telefoon staat het toetsenbord vaak open: boven het toetsenbord blijven
  const vv = window.visualViewport; if (vv) el.style.bottom = Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px';
  document.body.append(el); try { el.showPopover?.(); } catch { /* dan gewoon zo */ }
  if (geluid) geluidjes(); setTimeout(weg, 3250); return true;
}
