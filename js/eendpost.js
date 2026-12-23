/* De postbode-eend: komt er in de open chat een foto of GIF bij, dan sleept een eendje met een postpet hem aan een touw naar binnen. Van een ander van links, van jezelf van rechts.
   Daarna tikt hij aan zijn pet en rent weg. Alleen als de app op Eends staat. De app tekent de berichten steeds opnieuw; daarom staat hier per bericht wanneer het begon,
   en gaat de eend na het hertekenen gewoon verder waar hij was. */
import { KUIKEN, SNAVEL } from './eendteken.js?v=1.0.0';
import { kwak, ting } from './eendgeluid.js?v=1.0.1';
import { zrect } from './zoom.js?v=1.2.19';

const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.perf === '1', pad = (l) => l.map(([k, d]) => `<path fill="${k}" d="${d}"/>`).join('');
const POOT = (x) => `<g class="pe-poot"><path fill="none" stroke="#e06a12" stroke-width="3" stroke-linecap="round" d="M${x} 6v9"/><path fill="#f57c1f" d="M${x - 3} 13.500h9c3 0 4 4 1 4h-10c-3 0-3-4 0-4z"/></g>`;
const EEND = `<svg viewBox="-44 -66 88 86" aria-hidden="true">${POOT(-8)}${POOT(6)}<g class="pe-lijf">${pad(KUIKEN.slice(0, 3))}<path fill="none" stroke="#7a4a22" stroke-width="2.400" d="M12-19-12 1"/><rect x="-22" y="-6" width="18" height="13" rx="2.500" fill="#9a6233"/><path fill="#c98a52" d="M-22-3.500c0-3 18-3 18 0l-9 6z"/><path fill="#fff" d="M-19-10h11v5h-11z"/><path fill="none" stroke="#e2574c" stroke-width="1" d="M-19-10l5.500 4 5.500-4"/>
${pad(KUIKEN.slice(3))}<g class="pe-dicht">${pad(SNAVEL.dicht)}</g><g class="pe-open">${pad(SNAVEL.open)}</g><g class="pe-pet"><path fill="#2b56c4" d="M-2-38C-4-52 4-57 13-56c10 0 15 7 13 17-8-4-19-4-28 1z"/><path fill="#1c3a8c" d="M-2-38c9-5 20-5 28-1l1 3c-9-3-20-3-29 1z"/><path fill="#12275f" d="M14-41c9-1 17 1 21 6-7 0-14-1-21-2z"/><circle cx="15" cy="-47" r="3.600" fill="#ffd23c"/></g></g></svg>`;
const SLEEP = 1750, TIK = 2050, WEG = 2700, KLAAR = 3700, RUK = [0, .16, .33, .5, .66, .83, 1], bezig = new Map();

/* list = de berichtenlijst (net getekend), nieuw = [{ id, mine }] van foto's die er nu bij zijn gekomen */
export function post(list, nieuw, geluid) {
  if (nieuw.length && !document.hidden && !rustig()) for (const n of nieuw.slice(-2)) if (!bezig.has(n.id) && bezig.size < 3) { const o = { ...n, geluid, sinds: performance.now(), t0: 0, el: null, klok: [] }; bezig.set(n.id, o); }
  for (const o of [...bezig.values()]) zet(list, o);
}
function klaar(o) { o.klok.forEach(clearTimeout); bezig.delete(o.id); o.eend?.remove(); if (o.el) { o.el.classList.remove('pe-wacht'); o.el.getAnimations().forEach((a) => a.id === 'post' && a.cancel()); } if (!bezig.size) document.querySelectorAll('.post-bezig').forEach((e) => e.classList.remove('post-bezig')); }
function zet(list, o) {
  const el = list.querySelector(`.msg[data-mid="${CSS.escape(o.id)}"] .bwrap > .bubble`); if (!el) { klaar(o); return; } if (el === o.el && el.isConnected) return; o.el = el; list.classList.add('post-bezig');
  if (o.t0) { speel(list, o); return; }
  // eerst even op het plaatje wachten (hooguit anderhalve tel), anders sleept hij een leeg vak
  el.classList.add('pe-wacht'); const img = el.querySelector('img'), ga = () => { if (o.t0 || o.el !== el) return; if (!el.isConnected) { klaar(o); return; } o.t0 = performance.now(); el.classList.remove('pe-wacht'); klank(o); speel(list, o); };
  if (!img || img.complete) requestAnimationFrame(ga); else { img.addEventListener('load', ga, { once: true }); img.addEventListener('error', ga, { once: true }); o.klok.push(setTimeout(ga, Math.max(0, 1500 - (performance.now() - o.sinds)))); }
}
function klank(o) {
  const na = (ms, f) => o.klok.push(setTimeout(f, ms)), snd = (f) => { if (o.el?.isConnected && !document.hidden && o.geluid()) f(); }, pan = o.mine ? .4 : -.4;
  snd(() => { ting(0, 1568, .16, pan); ting(.19, 1245, .16, pan); }); na(TIK, () => snd(() => kwak({ v: .42, p: 1.28, l: .16, pan }))); na(KLAAR, () => klaar(o));
}
function speel(list, o) {
  const el = o.el, wrap = el.parentElement, L = zrect(list), B = zrect(el), W = zrect(wrap), m = o.mine ? -1 : 1, BR = 62, nu = performance.now() - o.t0;
  // de eend loopt voor de foto uit. Past dat niet naast de foto (telefoon), dan staat hij er een stukje voor
  let x = m > 0 ? Math.min(B.right + 8, L.right - BR - 8) : Math.max(B.left - 8 - BR, L.left + 8); const D = (m > 0 ? B.right - L.left + BR + 30 : L.right - B.left + BR + 30) * m, uit = (m > 0 ? L.right - x : x + BR - L.left) + 20;
  o.eend?.remove(); const e = o.eend = document.createElement('span'); e.className = 'post-eend' + (m < 0 ? ' om' : ''); e.setAttribute('aria-hidden', 'true'); e.innerHTML = `<i class="pe-touw"></i><span class="pe-kant">${EEND}</span>`; e.style.left = (x - W.left) + 'px'; e.style.top = (B.bottom - W.top - 58) + 'px';
  wrap.append(e); const doe = (n, k, d, extra = {}) => { const a = n.animate(k, { duration: d, fill: 'backwards', ...extra }); a.id = 'post'; a.currentTime = nu; return a; };
  // slepen in rukjes: trekken, even bijkomen, weer trekken
  const ruk = (r) => RUK.map((p, i) => ({ transform: `translateX(${(-D * (1 - p)).toFixed(1)}px)${r ? ` rotate(${i === 6 ? 0 : (i % 2 ? r : -r)}deg)` : ''}`, easing: 'cubic-bezier(.3, .1, .3, 1)' }));
  doe(el, ruk(1.3), SLEEP); doe(el, [{ transform: 'none' }, { transform: 'scale(1.045, .95)', offset: .35 }, { transform: 'scale(.985, 1.02)', offset: .7 }, { transform: 'none' }], 340, { delay: SLEEP, fill: 'none' });
  doe(e, [...ruk(0).map((k, i) => ({ ...k, offset: RUK[i] * SLEEP / KLAAR })), { transform: 'translateX(0)', offset: WEG / KLAAR, easing: 'cubic-bezier(.5, 0, .8, .6)' }, { transform: `translateX(${uit * m}px)` }], KLAAR, { fill: 'both' });
  const kant = e.querySelector('.pe-kant'), svg = kant.firstChild, touw = e.querySelector('.pe-touw');
  doe(kant, [{ transform: 'scaleX(1)', offset: 0 }, { transform: 'scaleX(1)', offset: SLEEP / KLAAR }, { transform: 'scaleX(-1)', offset: (SLEEP + 140) / KLAAR }, { transform: 'scaleX(-1)', offset: (WEG - 120) / KLAAR }, { transform: 'scaleX(1)', offset: WEG / KLAAR }, { transform: 'scaleX(1)' }], KLAAR, { fill: 'both' });
  doe(touw, [{ opacity: 1, offset: 0 }, { opacity: 1, offset: SLEEP / KLAAR }, { opacity: 0, offset: (SLEEP + 80) / KLAAR }, { opacity: 0 }], KLAAR, { fill: 'both' });
  doe(svg.querySelector('.pe-lijf'), [...RUK.map((p, i) => ({ transform: `rotate(${i === 6 ? 0 : i % 2 ? 5 : 17}deg)`, offset: p * SLEEP / KLAAR })), { transform: 'rotate(0)', offset: TIK / KLAAR }, { transform: 'rotate(-7deg)', offset: (TIK + 150) / KLAAR }, { transform: 'rotate(0)', offset: (WEG - 100) / KLAAR }, { transform: 'rotate(12deg)' }], KLAAR, { fill: 'both' });
  doe(svg.querySelector('.pe-pet'), [{ transform: 'none', offset: 0 }, { transform: 'none', offset: (TIK - 60) / KLAAR }, { transform: 'translate(-3px, -11px) rotate(-16deg)', offset: (TIK + 140) / KLAAR }, { transform: 'translate(-3px, -11px) rotate(-16deg)', offset: (TIK + 320) / KLAAR }, { transform: 'none', offset: (TIK + 480) / KLAAR }, { transform: 'none' }], KLAAR, { fill: 'both' });
  const bek = (v) => [{ opacity: v ? 0 : 1, offset: 0 }, { opacity: v ? 0 : 1, offset: TIK / KLAAR }, { opacity: v ? 1 : 0, offset: TIK / KLAAR + .001 }, { opacity: v ? 1 : 0, offset: (TIK + 260) / KLAAR }, { opacity: v ? 0 : 1, offset: (TIK + 261) / KLAAR }, { opacity: v ? 0 : 1 }]; doe(svg.querySelector('.pe-open'), bek(true), KLAAR, { fill: 'both' }); doe(svg.querySelector('.pe-dicht'), bek(false), KLAAR, { fill: 'both' });
  svg.querySelectorAll('.pe-poot').forEach((p, i) => { const st = []; for (let t = 0; t <= KLAAR; t += 90) { const loop = t < SLEEP - 60 || t > WEG; st.push({ transform: loop && (Math.round(t / 90) + i) % 2 ? 'translate(5px, -4px)' : loop ? 'translate(-3px, 0)' : 'none', offset: Math.min(1, t / KLAAR) }); } doe(p, st, KLAAR, { fill: 'both' }); });
}
