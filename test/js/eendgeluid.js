/* De geluiden van Eends: de reuzeneend (js/eendshow.js), het ei en het zwemmende eendje (js/eend.js) en de kwak bij berichten.
   Alles wordt ter plekke uitgerekend, dus er wordt niets gedownload en geen enkele kwak klinkt precies hetzelfde.
   Een kwak werkt als een echte: een schorre toon uit de keel gaat door een bek die eerst dicht is (kw), openklapt (aa) en weer dichtklapt (k).
   Water bestaat uit losse belletjes, want zo klinkt water ook echt: elk belletje is een toontje dat snel omhoog buigt en uitdooft. */
import { bak, speel } from './sfx.js?v=2.4.4';

export const SR = 32000;
const PI2 = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), kl = (x) => Math.max(0, Math.min(1, x)), zacht = (x) => x * x * (3 - 2 * x), mix = (a, b, x) => a + (b - a) * x;
const leeg = (s) => new Float32Array(Math.ceil(s * SR));
// waarde op een lijn door punten [[plek, waarde], ...]
const lijn = (P, x) => { for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return mix(P[i - 1][1], P[i][1], zacht(kl((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])))); return P.at(-1)[1]; };
// filter dat één toonhoogte doorlaat; f en breedte mogen onderweg veranderen
function band() { let b0 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0; return { zet(f, br) { const w = PI2 * Math.min(f, SR * .45) / SR, al = Math.sin(w) * br / f / 2, a0 = 1 + al; b0 = al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0; }, doe(x) { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; } }; }
const hard = (d, piek = 1) => { let m = 1e-6; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= piek / m; const n = Math.min(220, d.length); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return d; };

/* p = toonhoogte, l = hoe lang de bek open is, schor = 0-1, buig = het verloop van de toon, tril = bibber (verdrietig of heel hard) */
export function kwakGolf({ p = 1, l = .24, schor = .35, buig = [[0, .84], [.22, 1.16], [.55, 1.04], [1, .74]], tril = 0, open = 1 } = {}) {
  const kw = Math.min(.05, l * .28), dicht = Math.min(.055, l * .25), T = l + .1, d = leeg(T), sc = p ** .42, F = [band(), band(), band(), band()], kf = band(), kf2 = band(), G = [1, .95, .8, .4], BR = [150, 190, 300, 420];
  kf.zet(1500 * sc, 500); kf2.zet(2300 * sc, 700); let fase = 0, beurt = 1, zweef = 0, vorige = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / SR, x = t / l;
    if (i % 24 === 0) {   // de stand van de bek
      const o = zacht(kl((t - .012) / kw)) * (1 - .85 * zacht(kl((t - l + dicht) / dicht))) * open, eind = kl((t - l + dicht) / dicht);
      const f = [mix(330, 930, o), mix(mix(720, 1900, eind), 1480, o), mix(2250, 2750, o), 3700]; F.forEach((b, k) => b.zet(f[k] * sc, BR[k] * sc)); zweef += (rnd(1, -1) * .035 - zweef) * .08;
    }
    const f0 = 218 * p * lijn(buig, kl(x)) * (1 + zweef + tril * Math.sin(PI2 * 7.5 * t) * kl(x * 3)), st = f0 / SR; fase += st;
    if (fase >= 1) { fase -= 1; beurt = beurt === 1 ? 1 - schor * rnd(.85, .45) : 1; }   // om en om harder en zachter: dat maakt hem schor
    let z = 1 - 2 * fase; if (fase < st) { const q = fase / st; z -= 1 - 2 * q + q * q; } else if (fase > 1 - st) { const q = (fase - 1) / st; z += q * q + 2 * q + 1; }
    const bron = z * beurt - vorige * .72 + rnd(1, -1) * (.05 + schor * .16) * (fase < .45 ? 1 : .2); vorige = z * beurt;
    let y = 0; for (let k = 0; k < 4; k++) y += F[k].doe(bron) * G[k] * (k % 2 ? -1 : 1);
    const amp = kl((t - .008) / .014) * (.55 + .45 * kl((t - .012) / kw)) * mix(1, .8, kl(x)) * (1 - zacht(kl((t - l + dicht * .55) / (dicht * .55))));
    y = Math.tanh(y * amp * (2.6 + schor * 2.2));
    const kb = t < .016 ? Math.exp(-t * 260) : 0, ke = t - l - .022, kk = ke > 0 && ke < .05 ? Math.exp(-ke * 130) : 0;   // de k vooraan en de k achteraan
    d[i] = y + kf.doe(rnd(1, -1) * kb) * 1.5 + kf2.doe(rnd(1, -1) * kk) * 1.1;
  }
  return hard(d);
}
function belletje(d, t0, f, a, l) { const n0 = Math.floor(t0 * SR), n = Math.min(d.length - n0, Math.floor(l * SR)); let ph = 0; for (let i = 0; i < n; i++) { const x = i / n; ph += PI2 * f * (1 + x * x * 1.3) / SR; d[n0 + i] += Math.sin(ph) * a * Math.min(1, i / 60) * Math.exp(-x * 4.5) * (1 - x); } }
const belgolf = (s, n, laag, hoog, dichtheid = 1) => { const d = leeg(s + .15); for (let i = 0; i < n; i++) { const g = Math.random() ** 1.6, f = laag * (hoog / laag) ** (1 - g); belletje(d, s * Math.random() ** dichtheid, f, .25 + g * .75, .03 + g * .11); } return hard(d); };
function plonsGolf(g) {   // g = 0-1: van spetter tot reuzeneend
  const T = .5 + g * .9, d = leeg(T); let lp = 0, hp = 0, k = 0;
  for (let i = 0; i < d.length; i++) { const t = i / SR, r = rnd(1, -1); lp += (r - lp) * mix(.55, .05 + .04 * (1 - g), kl(t / (.1 + g * .2))); hp += (r - hp) * .32; if (i % 90 === 0) k = Math.random() ** 3; d[i] = lp * Math.exp(-t * (15 - g * 8)) * kl(t / .004) * 1.7 + (r - hp) * k * .34 * kl((t - .03) / .08) * Math.exp(-t * (7 - g * 3.4)); }
  belletje(d, .02 + g * .03, 210 - g * 105, .8, .16 + g * .14); belletje(d, .1 + g * .09, 330 - g * 130, .45, .13 + g * .08);
  const n = 16 + g * 34; for (let i = 0; i < n; i++) { const b = Math.random() ** 1.8; belletje(d, .06 + (T - .22) * Math.random() ** 1.7, 420 + (1 - b) * 1900, .05 + b * .2, .03 + b * .07); }
  return hard(d);
}
function slurpGolf(l) {   // zuigen: een smalle mond die flappert, met water erin, en een plop als hij dichtgaat
  const d = leeg(l + .12), a = band(), b = band(); let fl = 0, ph = 0, doel = 1;
  for (let i = 0; i < l * SR; i++) { const t = i / SR, x = t / l; ph += mix(24, 46, x) / SR; if (ph >= 1) { ph -= 1; doel = rnd(1, .25); } fl += ((ph < .55 ? doel : .08) - fl) * .02; if (i % 24 === 0) { const w = 1 + Math.sin(PI2 * 5 * t) * .12; a.zet(mix(420, 1500, x ** 1.4) * w, 130); b.zet(mix(1200, 3300, x ** 1.4) * w, 320); } const r = rnd(1, -1); d[i] = (a.doe(r) * 1.7 + b.doe(r) * .8) * fl * kl(t / .09) * mix(.6, 1, x) * kl((l - t) / .02); }
  hard(d, .9); for (let i = 0; i < l * 16; i++) belletje(d, rnd(l * .92), mix(280, 1100, Math.random()), rnd(.3, .1), .05); belletje(d, l - .01, 420, .9, .09); return hard(d);
}
function ademGolf(l) { const d = leeg(l), a = band(), b = band(), e = band(); for (let i = 0; i < d.length; i++) { const x = i / d.length; if (i % 24 === 0) { a.zet(mix(480, 900, x), 220); b.zet(mix(1100, 1900, x), 300); e.zet(mix(2400, 3600, x), 500); } const r = rnd(1, -1); d[i] = (a.doe(r) + b.doe(r) * .9 + e.doe(r) * .7) * x ** .8 * kl((1 - x) / .05); } return hard(d); }
function krakGolf(n = 8, l = .11) { const d = leeg(l + .05); for (let k = 0; k < n; k++) { const s = Math.floor((k ? rnd(l) : 0) * SR), f1 = band(), f2 = band(), a = k ? rnd(.75, .2) : 1; f1.zet(rnd(3000, 1500), 400); f2.zet(rnd(6800, 3800), 900); for (let i = 0; i < 700 && s + i < d.length; i++) { const r = rnd(1, -1) * Math.exp(-i / 55); d[s + i] += (f1.doe(r) + f2.doe(r) * .8) * a; } } return hard(d); }
function rolGolf(l) { const d = leeg(l + .1); let lp = 0, lp2 = 0; for (let i = 0; i < d.length; i++) { const x = i / SR / l, h = Math.max(0, 1 - x), bots = Math.abs(Math.sin(PI2 * 2.4 * (1 - h ** 2))) ** 6; lp += (rnd(1, -1) - lp) * .035; lp2 += (lp - lp2) * .09; d[i] = lp2 * (h * .5 + bots * .9 * h) * 6 * kl(x / .04); } for (const [x, a] of [[.3, .5], [.6, .35], [.97, .6]]) belletje(d, x * l, 170, a * .5, .06); return hard(d); }
// golfjes tegen de kant, op de achtergrond
function golfjesGolf(l) { const d = leeg(l); let lp = 0, l2 = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; lp += (rnd(1, -1) - lp) * .07; l2 += (lp - l2) * .2; d[i] = l2 * (.45 + .55 * Math.sin(PI2 * .55 * t - 1) ** 2) * 2.2; } hard(d, .5); for (let i = 0; i < l * 7; i++) belletje(d, rnd(l - .2), rnd(1000, 350), rnd(.3, .05), .07); for (let i = 0; i < d.length; i++) d[i] *= kl(i / SR / .5) * kl((d.length - i) / SR / .7); return hard(d); }
function toonGolf(l, f, a) { const d = leeg(l); let ph = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length; ph += PI2 * f(x) / SR; d[i] = (Math.sin(ph) + .18 * Math.sin(ph * 2)) * a(x); } return hard(d); }
const tingGolf = (f = 2349) => { const d = leeg(1.1); [[1, 1, 4.5], [1.5, .45, 6], [2.01, .5, 8], [2.76, .22, 11]].forEach(([m, a, k]) => { for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] += Math.sin(PI2 * f * m * t) * a * Math.exp(-t * k) * Math.min(1, i / 40); } }); return hard(d); };

// speelt een golf; fouten (geen geluid mogelijk) mogen de animatie nooit raken
let mand = null, laatst = null, laatsteBuf = null;
const doe = (maak, opt) => { try { const d = maak(), buf = d === laatst ? laatsteBuf : bak(d, SR), o = { ...opt, v: opt.v * 1.2 }; laatst = d; laatsteBuf = buf; if (mand) mand.push([buf, o]); else speel(buf, o); } catch {} };
/* Uitrekenen kost op een telefoon even tijd. Daarom maken we alles vooraf, in kleine stukjes tijdens de eerste seconde; zo hapert het beeld niet op het moment zelf.
   Geeft een lijst [wanneer, afspelen] terug. */
export function klaarzetten(L) {
  const klaar = L.map(() => null), bakken = (i) => { if (klaar[i]) return; mand = []; try { L[i][1](0); } catch {} klaar[i] = mand; mand = null; };
  const werk = L.flatMap(([, f], i) => [...(f === KWAK ? STEMMEN : []), () => bakken(i)]), verder = () => { if (!werk.length) return; try { werk.shift()(); } catch {} setTimeout(verder, 30); }; setTimeout(verder);
  return L.map(([t], n) => [t, () => { bakken(n); for (const [b, o] of klaar[n]) speel(b, o); klaar[n] = []; }]);
}
export const kwak = ({ v = .5, p = 1, l = .24, at = 0, pan = 0, galm = .16, ...o } = {}) => doe(() => kwakGolf({ p: p * rnd(1.035, .965), l: l * rnd(1.06, .94), ...o }), { v: Math.min(1.25, .02 + v * 1.25), at, pan, galm });
export const plons = (g = .5, { v = .3 + g * .5, at = 0, pan = 0 } = {}) => doe(() => plonsGolf(g), { v, at, pan, galm: .14 });
export const borrel = (l = 1, { v = .4, at = 0, n = l * 20, laag = 190, hoog = 900, pan = 0 } = {}) => doe(() => belgolf(l, n, laag, hoog), { v, at, pan, galm: .08 });
export const krak = (at = 0, n = 8) => doe(() => krakGolf(n), { v: .5, at, galm: .1 });
export const slurp = (l = 1, at = 0) => doe(() => slurpGolf(l), { v: .62, at, galm: .08 });
export const druppel = (at = 0, pan = 0) => doe(() => { const d = leeg(.4); belletje(d, .0, 780, 1, .1); belletje(d, .085, 1150, .45, .08); return hard(d); }, { v: .42, at, pan, galm: .5 });
export const ting = (at = 0, f = 2349, v = .22, pan = 0) => doe(() => tingGolf(f), { v, at, pan, galm: .3 });
export const waai = (l, a, b, piek, v, at = 0, pan = 0, naar = pan) => doe(() => { const d = leeg(l), f = band(), g = band(); for (let i = 0; i < d.length; i++) { const x = i / d.length; if (i % 24 === 0) { const w = a * (b / a) ** x; f.zet(w, w * .7); g.zet(w * 2.1, w * .9); } const r = rnd(1, -1); d[i] = (f.doe(r) + g.doe(r) * .4) * zacht(x < piek ? x / piek : (1 - x) / (1 - piek)); } return hard(d); }, { v, at, pan, naar, galm: .12 });
export const dreun = (v, at = 0) => doe(() => toonGolf(.8, (x) => 42 + 120 * Math.exp(-x * 14), (x) => Math.min(1, x * 90) * (1 - x) ** 2.2), { v, at });

// de grote KWAK: drie kelen tegelijk, een dreun, een windvlaag, en de echo over het water
const GL = .82, GB = [[0, .8], [.12, 1.2], [.4, 1.1], [.8, .95], [1, .66]], stem = [null, null, null], STEMMEN = [() => kwakGolf({ p: .66, l: GL, schor: .75, buig: GB, tril: .018 }), () => kwakGolf({ p: 1, l: GL * .97, schor: .5, buig: GB, tril: .024 }), () => kwakGolf({ p: .45, l: GL * 1.02, schor: .9, buig: GB })].map((f, i) => () => { stem[i] ||= f(); });
const maakGrote = () => { STEMMEN.forEach((f) => f()); const [A, B, C] = stem; stem.fill(null); for (let i = 0; i < A.length; i++) A[i] = Math.tanh((A[i] + (B[i - 290] || 0) * .62 + (C[i] || 0) * .55) * 1.25); return hard(A); };
export const KWAK = (at = 0) => { let g; const deel = (opt) => doe(() => (g ||= maakGrote()), { at, ...opt }); deel({ v: 1.15, galm: .3 }); deel({ v: .3, at: at + .52, pan: -.6, dof: 1700, galm: .5 }); deel({ v: .14, at: at + .98, pan: .65, dof: 1000, galm: .7 }); dreun(.95, at); waai(1.5, 2300, 260, .12, .42, at + .06); };
// boos: per klik lager, schorder en langer; de laatste keer komt er stoom uit
export const boosKwak = (n, pan = 0) => { kwak({ v: .5 + n * .075, p: 1.12 - n * .085, l: .2 + n * .045, schor: .3 + n * .11, tril: n > 3 ? .02 : 0, pan, galm: .16 + n * .02 }); if (n > 3) dreun(.2 + (n - 3) * .12); if (n > 4) waai(.9, 5200, 3600, .12, .2, .12 + n * .02); };
export const kuiken = (i, at = 0, v = .3, pan = 0) => kwak({ v, p: 1.95 * 2 ** ([0, 2, 4, 5, 7, 12][i % 6] / 12), l: .1, schor: .12, buig: [[0, .8], [.35, 1.2], [1, .95]], at, pan, galm: .2 });
export const piep = (at = 0) => { const i = Math.floor(rnd(5)); kuiken(i, at, .32); if (Math.random() < .5) kuiken(i + 1, at + .15, .26); };

/* wat je wanneer hoort, op dezelfde tijden als de beelden in js/eendshow.js */
export const HEEN = [
  [.05, (a) => doe(() => golfjesGolf(5.6), { v: .16, at: a })], [.18, (a) => plons(.25, { v: .26, at: a, pan: -.3 })], [.35, (a) => borrel(1.05, { v: .34, at: a, n: 26 })],   // het water stijgt
  [.66, (a) => doe(() => toonGolf(.16, (x) => 240 + 420 * x * x, (x) => Math.sin(Math.PI * x)), { v: .22, at: a })],   // hij gluurt boven water
  [1.44, (a) => { plons(.85, { v: .72, at: a }); borrel(.7, { v: .2, at: a + .3 }); }],
  [2.02, (a) => kwak({ v: .36, p: 1.32, l: .15, at: a, pan: -.25 })], [2.42, (a) => kwak({ v: .44, p: 1.16, l: .19, at: a, pan: .25 })],
  [2.72, (a) => doe(() => ademGolf(.5), { v: .42, at: a, galm: .1 })], [3.28, KWAK],
  [4.18, (a) => { doe(() => toonGolf(.42, (x) => 1750 * (.42 ** x) * (1 + Math.sin(x * 60) * .012), (x) => Math.min(1, x * 12) * (1 - x * .4) * Math.min(1, (1 - x) * 14)), { v: .15, at: a, galm: .2 }); waai(1, 420, 1700, .6, .2, a + .2, -.7, .5); }],   // de zonnebril valt, de woorden waaien terug
  [4.6, (a) => krakTik(a)], [4.82, (a) => ting(a, 2349, .24)],
  ...[0, 1, 2, 3, 4].map((i) => [4.62 + i * .13, (a) => kuiken(i, a, .3, .7 - i * .3)]),
  [5.2, (a) => { plons(.45, { v: .4, at: a }); borrel(.65, { v: .3, at: a + .12, laag: 130, hoog: 520 }); }]
];
const krakTik = (a) => doe(() => toonGolf(.06, () => 1300, (x) => (1 - x) ** 5), { v: .2, at: a });
export const TERUG = [
  [.05, (a) => doe(() => golfjesGolf(5.4), { v: .16, at: a })], [.3, (a) => borrel(.5, { v: .28, at: a })], [.7, (a) => plons(.7, { v: .6, at: a })],
  [1.16, (a) => kwak({ v: .42, p: 1.12, l: .2, at: a })],
  [1.52, (a) => kwak({ v: .26, p: .98, l: .42, schor: .15, open: .72, tril: .03, buig: [[0, .95], [.2, 1.12], [1, .62]], at: a })],   // hij wordt verdrietig
  [2.08, (a) => slurp(1.02, a)], [2.5, (a) => druppel(a, -.3)],
  [3.44, (a) => { doe(() => toonGolf(.07, (x) => 260 + 900 * x, (x) => 1 - x), { v: .5, at: a }); kwak({ v: .62, p: .86, l: .3, schor: .6, at: a + .03 }); waai(.8, 600, 2600, .25, .4, a + .05, -.4, .6); borrel(.55, { v: .3, at: a + .08, n: 22, laag: 500, hoog: 1900 }); }],   // en spuugt de woorden weer uit
  [4.24, (a) => kwak({ v: .36, p: 1.12, l: .17, schor: .2, at: a, buig: [[0, .9], [.3, 1.15], [1, 1]] })], [4.56, (a) => kwak({ v: .34, p: .94, l: .36, schor: .2, tril: .015, at: a, buig: [[0, .95], [.2, 1.1], [1, .7]] })],   // 'doei!'
  [4.74, (a) => druppel(a, .35)], [4.98, (a) => { plons(.45, { v: .4, at: a }); borrel(.7, { v: .32, at: a + .12, laag: 120, hoog: 480 }); }]
];
// het ei: rolt binnen, wiebelt en barst; daarna komt het kuiken eruit
export const EI = { rol: () => { doe(() => rolGolf(1), { v: .5, pan: -.8, naar: 0, galm: .1 }); }, barst: (n) => { doe(() => toonGolf(.07, () => 210 + n * 25, (x) => (1 - x) ** 4), { v: .4 }); krak(.02, 4 + n * 4); }, open: () => { krak(0, 18); doe(() => toonGolf(.09, (x) => 300 + 800 * x * x, (x) => 1 - x), { v: .4, at: .02 }); [1047, 1319, 1568, 2093, 2637].forEach((f, i) => ting(.06 + i * .06, f, .1, -.5 + i * .25)); kuiken(1, .34, .36); kuiken(4, .52, .4); } };
