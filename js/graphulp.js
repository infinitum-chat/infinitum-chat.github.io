/* Hulpjes en geluiden voor de grapjes (js/grapchat.js en js/grapapp.js; aan/uit in Admin -> Grapjes).
   Alle geluiden worden ter plekke uitgerekend: stemmen (miauw, spook, aap, luiaard) zijn een zoemtoon door een mond die van klank verandert. */
import { bak, speel } from './sfx.js?v=2.4.4';
import { boingGolf, fluitGolf } from './nietdoen.js?v=1.0.102';

export const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
export const kl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), rnd = (a, b) => a + Math.random() * (b - a);
export const LIJN = '#4a3328';
export const lijn = (d, k = LIJN, w = 3, extra = '') => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// getekend ding dat los over de app ligt
export function ding(cls, html, op = document.body) { const e = document.createElement('div'); e.className = 'gr ' + cls; e.setAttribute('aria-hidden', 'true'); e.innerHTML = html || ''; op?.append(e); return e; }
// de knoppen van je gesprek (het balkje in de zijbalk, het belkaartje, de knoppen in een spraakkanaal): die blijven tijdens een grapje altijd werken
export const BEL = '.sd-row, .call-card, .vr-acts';
export const belknop = (v) => document.elementsFromPoint(v.clientX, v.clientY).map((e) => e.closest('button')).find((e) => e?.closest(BEL)) || null;
// alles van één grapje opruimen: elementen, klokken en luisteraars in één keer weg
export function boedel() {
  const weg = []; let dood = false;
  const B = { get dood() { return dood; }, bij: (f) => { if (dood) f(); else weg.push(f); return f; }, el: (e) => { B.bij(() => e.remove()); return e; },
    op: (t, n, f, o) => { t.addEventListener(n, f, o); B.bij(() => t.removeEventListener(n, f, o)); }, na: (ms, f) => { const k = setTimeout(() => { if (!dood) f(); }, ms); B.bij(() => clearTimeout(k)); return k; },
    elke: (ms, f) => { const k = setInterval(f, ms); B.bij(() => clearInterval(k)); return k; }, wacht: async (ms) => { await slaap(ms); if (dood) throw 0; }, klaar: async (a) => { try { await a.finished; } catch { /* gestopt */ } if (dood) throw 0; },
    stop: () => { if (dood) return; dood = true; for (const f of weg.splice(0).reverse()) try { f(); } catch { /* al weg */ } } };
  return B;
}
/* een losse kopie van een stukje van de app, die er hetzelfde uitziet als het ergens anders hangt */
const STIJL = ['color', 'font', 'letter-spacing', 'text-transform', 'text-align', 'white-space', 'overflow', 'text-overflow', 'word-break', 'overflow-wrap', 'line-height', 'display', 'flex', 'flex-direction', 'flex-wrap', 'align-items', 'align-content', 'align-self', 'justify-content', 'justify-items', 'gap', 'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row', 'order',
  'width', 'height', 'min-width', 'min-height', 'padding', 'margin', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'box-sizing', 'background', 'background-clip', '-webkit-text-fill-color', 'box-shadow', 'opacity', 'position', 'left', 'top', 'right', 'bottom', 'transform', 'object-fit', 'clip-path', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'filter', 'vertical-align'];
export function kopie(el, max = 60) {
  const uit = el.cloneNode(true), a = [el, ...el.querySelectorAll('*')], b = [uit, ...uit.querySelectorAll('*')]; if (a.length > max) return null;
  a.forEach((x, i) => { const s = getComputedStyle(x), y = b[i]; let t = ''; for (const k of STIJL) { const v = s.getPropertyValue(k); if (v) t += k + ':' + v + ';'; } y.removeAttribute('id'); y.removeAttribute('class'); y.setAttribute('style', t + 'animation:none;transition:none;visibility:visible;' + (s.display === 'none' ? 'display:none;' : '')); });
  uit.style.margin = '0'; uit.style.position = 'static'; uit.style.transform = 'none'; uit.inert = true; return uit;
}

/* ---------- geluid ---------- */
const SR = 32000, PI2 = Math.PI * 2, leeg = (s) => new Float32Array(Math.ceil(s * SR));
const op = (P, x) => { if (typeof P === 'number') return P; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const q = kl((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0] || 1)); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * q * q * (3 - 2 * q); } return P.at(-1)[1]; };
const hard = (d) => { let m = 1e-6; for (const x of d) m = Math.max(m, Math.abs(x)); const n = Math.min(260, d.length >> 2); for (let i = 0; i < d.length; i++) d[i] /= m; for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return d; };
function band() { let b0 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0; return { zet(f, br) { const w = PI2 * Math.min(f, SR * .45) / SR, al = Math.sin(w) * br / f / 2, a0 = 1 + al; b0 = al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0; return this; }, doe(x) { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; } }; }
const golf = (l, f) => { const d = leeg(l); for (let i = 0; i < d.length; i++) d[i] = f(i / SR, i / d.length); return hard(d); }, ruis = () => Math.random() * 2 - 1;
const MOND = { i: [300, 2300, 3000], e: [480, 1900, 2600], a: [860, 1350, 2700], o: [480, 860, 2500], u: [330, 700, 2300], h: [620, 1200, 2600] };
/* l = lengte, f = toonhoogte, m = klanken [[plek, 'a'], ...], a = hardheid; f, a en de klank mogen onderweg veranderen */
export function stemGolf({ l, f, m, a = [[0, 0], [.08, 1], [.75, .9], [1, 0]], tril = .01, snel = 6, grof = 0, adem = .05, klein = 1 }) {
  const d = leeg(l), F = [band(), band(), band()], G = [1, .75, .3], lijnen = [0, 1, 2].map((k) => m.map(([x, c]) => [x, MOND[c][k] * klein])); let ph = 0, om = 1;
  for (let i = 0; i < d.length; i++) {
    const t = i / SR, x = i / d.length; if (i % 32 === 0) F.forEach((b, k) => { const q = op(lijnen[k], x); b.zet(q, 70 + q * .07); });
    ph += op(f, x) * (1 + tril * Math.sin(PI2 * snel * t)) / SR; if (ph >= 1) { ph -= 1; om = 1 - grof * Math.random(); }
    const b = ((ph < .55 ? Math.sin(Math.PI * ph / .55) ** 2 : 0) - .27) * om + ruis() * adem; let y = 0; F.forEach((q, k) => { y += q.doe(b) * G[k]; }); d[i] = Math.tanh(y * 3.2) * op(a, x);
  }
  return hard(d);
}
const zeef = (l, f, br, a) => { const b = band(); let n = 0; return golf(l, (t, x) => { if (n++ % 32 === 0) b.zet(op(f, x), op(br, x)); return b.doe(ruis()) * op(a, x); }); };
const plof = (f, l, r = .3) => { let p = 0, q = 0; return golf(l, (t, x) => { p += PI2 * f * (.45 + .9 * Math.exp(-t * 30)) / SR; q += (ruis() - q) * .25; return Math.sin(p) * Math.exp(-x * 5) + q * r * Math.exp(-t * 60); }); };
const MAAK = {
  miauw: () => stemGolf({ l: .75, f: [[0, 520], [.25, 760], [.6, 700], [1, 430]], m: [[0, 'i'], [.2, 'e'], [.5, 'a'], [.8, 'o'], [1, 'u']], klein: 1.25, tril: .015 }),
  mrr: () => stemGolf({ l: .32, f: [[0, 420], [1, 640]], m: [[0, 'u'], [1, 'e']], klein: 1.25, tril: .16, snel: 27 }),
  spin: () => { let q = 0, p = 0; return golf(1.3, (t, x) => { const uit = x > .52, r = Math.max(0, Math.sin(PI2 * (uit ? 23 : 26) * t)) ** 3; q += (ruis() - q) * (uit ? .1 : .16); p += PI2 * 52 / SR; return (q * 2.4 + Math.sin(p) * .5) * r * op([[0, 0], [.1, .9], [.46, .7], [.52, .1], [.6, 1], [.9, .8], [1, 0]], x); }); },
  blaas: () => zeef(.55, [[0, 3800], [1, 2700]], 2600, [[0, 0], [.08, 1], [.5, .7], [1, 0]]),
  haal: () => zeef(.16, [[0, 900], [.5, 4200], [1, 1500]], 900, [[0, 0], [.4, 1], [1, 0]]),
  bonk: () => plof(rnd(90, 190), .22), tok: () => { const f = rnd(760, 900); return golf(.09, (t) => (Math.sin(PI2 * f * t) + .5 * Math.sin(PI2 * f * 2.7 * t)) * Math.exp(-t * 70) + ruis() * .3 * Math.exp(-t * 300)); },
  stamp: () => plof(75, .3, .6), deur: () => { let q = 0; return golf(.6, (t) => { q += (ruis() - q) * .12; return (Math.sin(PI2 * 62 * t) * Math.exp(-t * 14) + q * 2.2 * Math.exp(-t * 22)) + (t > .06 && t < .3 ? ruis() * .12 * Math.exp(-(t - .06) * 40) : 0); }); },
  gaap: () => stemGolf({ l: 2.6, f: [[0, 120], [.35, 165], [1, 82]], m: [[0, 'u'], [.3, 'a'], [.7, 'o'], [1, 'u']], a: [[0, 0], [.2, .9], [.6, .8], [1, 0]], tril: .03, snel: 4, adem: .16 }),
  touw: () => { const b = band().zet(900, 160); let p = 0; return golf(.7, (t, x) => { p += (26 + 22 * Math.sin(x * 5)) / SR; let k = 0; if (p >= 1) { p -= 1; k = rnd(.5, 1); } return b.doe(k * 30) * op([[0, .3], [.5, 1], [1, 0]], x); }); },
  brom: () => { let p = 0, q = 0; return golf(2.3, (t, x) => { p += op([[0, 62], [.45, 105], [.55, 82], [1, 128]], x) / SR; const s = p % 1; q += ((s < .3 ? 1 : -.3) + ruis() * .25 - q) * .2; return q * (1 + .3 * Math.sin(PI2 * p / 2)) * op([[0, 0], [.35, 1], [.65, 1], [1, 0]], x); }); },
  toet: () => golf(.34, (t) => ((t < .12 || (t > .17 && t < .32)) ? Math.sign(Math.sin(PI2 * 440 * t)) * .5 + Math.sign(Math.sin(PI2 * 554 * t)) * .4 : 0)), doos: () => plof(130, .3, 1.6),
  hap: () => { const b = band().zet(1900, 1500); return golf(.2, (t) => b.doe(Math.random() < .09 * Math.exp(-t * 14) + .01 ? rnd(-9, 9) : ruis() * .25) * Math.exp(-t * 14)); },
  oeh: () => stemGolf({ l: 1.5, f: [[0, 290], [.4, 430], [1, 250]], m: [[0, 'u'], [.5, 'o'], [1, 'u']], a: [[0, 0], [.3, .9], [.7, .8], [1, 0]], tril: .05, snel: 5, adem: .2 }),
  boe: () => stemGolf({ l: 1.1, f: [[0, 210], [.15, 330], [1, 130]], m: [[0, 'o'], [.2, 'u'], [1, 'u']], a: [[0, 0], [.03, 1], [.5, .95], [1, 0]], tril: .07, snel: 9, adem: .12, grof: .3 }),
  hihi: () => stemGolf({ l: .13, f: [[0, 620], [1, 760]], m: [[0, 'h'], [.3, 'i'], [1, 'i']], klein: 1.2, adem: .15 }),
  knop: () => golf(.05, (t) => (ruis() * .6 + Math.sin(PI2 * 2100 * t)) * Math.exp(-t * 170)), grom: () => stemGolf({ l: .5, f: [[0, 95], [.5, 118], [1, 84]], m: [[0, 'u'], [.4, 'h'], [1, 'u']], grof: .8, adem: .2, tril: .05, snel: 22 }),
  zucht: () => zeef(.9, [[0, 1500], [1, 520]], 700, [[0, 0], [.18, 1], [1, 0]]), oei: () => stemGolf({ l: .5, f: [[0, 190], [.3, 170], [1, 125]], m: [[0, 'o'], [.4, 'u'], [1, 'i']] }),
  oe: () => stemGolf({ l: .14, f: [[0, 380], [1, 520]], m: [[0, 'u'], [1, 'o']], klein: 1.15, adem: .1 }), aa: () => stemGolf({ l: .17, f: [[0, 760], [.4, 980], [1, 700]], m: [[0, 'a'], [1, 'a']], klein: 1.2, grof: .3, adem: .12 }),
  ufo: () => { let p = 0; return golf(2.4, (t, x) => { p += PI2 * (520 + 130 * Math.sin(PI2 * 5.5 * t) + 90 * Math.sin(PI2 * .7 * t)) / SR; return Math.sin(p + .5 * Math.sin(p * 2)) * op([[0, 0], [.2, 1], [.8, 1], [1, 0]], x); }); },
  straal: () => { let p = 0; return golf(1.7, (t, x) => { p += PI2 * op([[0, 180], [1, 620]], x) / SR; return (Math.sin(p) + .5 * Math.sin(p * 1.5) + .3 * Math.sin(p * 2.01)) * (.65 + .35 * Math.sin(PI2 * 14 * t)) * op([[0, 0], [.15, 1], [.85, .9], [1, 0]], x); }); },
  boing: boingGolf, val: () => fluitGolf(1300, 260, .7), op: () => fluitGolf(380, 1100, .3), ta: () => { const N = [523, 659, 784, 1047]; return golf(.75, (t) => N.reduce((s, f, i) => { const u = t - i * .09; return u < 0 ? s : s + Math.sin(PI2 * f * u) * Math.exp(-u * 7); }, 0)); },
  deun: () => { const N = [784, 988, 880, 1175, 988]; let p = 0; return golf(1.25, (t) => { const i = Math.min(4, Math.floor(t / .25)), u = t % .25; p += PI2 * N[i] * (1 + .012 * Math.sin(PI2 * 7 * t)) / SR; return (Math.sin(p) + ruis() * .06) * kl(u / .02) * kl((.24 - u) / .05); }); }
};
const kast = {}, los = new Set(['bonk', 'tok']);   // deze klinken elke keer net anders
export const GELUIDEN = Object.keys(MAAK), golfVan = (n) => MAAK[n]();
export function klink(naam, o = {}) { try { speel(bak(los.has(naam) ? MAAK[naam]() : (kast[naam] ||= MAAK[naam]()), SR * (o.p || 1)), { v: .4, ...o }); } catch { /* geen geluid */ } }
