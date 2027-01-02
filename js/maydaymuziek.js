/* Mayday Madness: de muziek. Een klein bossa-orkest, helemaal gemaakt met Web Audio (geen bestanden). Eigen liedjes: het thema (deel a en b), de storm en de landing.
   Tijdens de vlucht luistert het orkest mee: per wereld speelt een ander instrument de melodie, hoe meer er stuk is hoe drukker het wordt, en gekke effecten hoor je terug. */
import { maak, volume } from './tagklank.js?v=1.0.38';
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/* ---------- de instrumenten: (tijd, toon, duur, hard) ---------- */
export function band(ac, uit) {
  const ruis = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), rd = ruis.getChannelData(0); for (let i = 0; i < rd.length; i++) rd[i] = Math.random() * 2 - 1;
  // een klein zaaltje: korte galm
  const zaal = ac.createConvolver(), L = Math.floor(ac.sampleRate * 1.1), ib = ac.createBuffer(2, L, ac.sampleRate); for (let k = 0; k < 2; k++) { const d = ib.getChannelData(k); let v = 0; for (let i = 0; i < L; i++) { v += ((Math.random() * 2 - 1) - v) * .45; d[i] = v * (1 - i / L) ** 3.2; } } zaal.buffer = ib; const zg = ac.createGain(); zg.gain.value = .32; zaal.connect(zg).connect(uit);
  // elke plek in het zaaltje bestaat maar één keer, dat scheelt veel rekenwerk op een telefoon
  const plek = new Map(), naar = (g, nat = .4, pan = 0) => { const k = nat + '|' + pan; let p = plek.get(k); if (!p) { p = ac.createGain(); let u = p; if (pan && ac.createStereoPanner) { u = ac.createStereoPanner(); u.pan.value = pan; p.connect(u); } u.connect(uit); const w = ac.createGain(); w.gain.value = nat; u.connect(w).connect(zaal); plek.set(k, p); } g.connect(p); };
  const env = (t, v, a, d, r, s = .0001) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, s * v), t + a + d); g.gain.setTargetAtTime(.0001, t + a + d, r); return g; };
  const osc = (type, f, t, e, cent = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (cent) o.detune.value = cent; o.start(t); o.stop(e); return o; };
  const lp = (type, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, keer = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const tril = (doel, diep, snel, t, e, na = 0) => { const l = osc('sine', snel, t, e), g = ac.createGain(); g.gain.setValueAtTime(na ? 0 : diep, t); if (na) g.gain.linearRampToValueAtTime(diep, t + na); l.connect(g).connect(doel); };
  const tik = (t, d, v, f, type = 'highpass', q = .7, pan = 0, nat = .15, n = 0) => { const b = ac.createBufferSource(), x = lp(type, f, q), g = env(t, v, Math.min(.004, d / 4), d, d > .25 ? .05 : .012, d > .25 ? .04 : .0001); if (n) { x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(n, t + d); } b.buffer = ruis; b.loop = true; b.start(t, Math.random() * .8); b.stop(t + d + .3); b.connect(x).connect(g); naar(g, nat, pan); };
  const I = {
    vibra(t, m, d, v) { const f = hz(m), e = t + d + 1.5, g = env(t, v * .36, .004, d + 1, .2, .02), tr = keer(.82), g4 = env(t, v * .09, .002, .22, .05); tril(tr.gain, .18, 5.2, t, e); osc('sine', f, t, e).connect(g); osc('sine', f * 4, t, t + .6).connect(g4); g.connect(tr); g4.connect(tr); naar(tr, .55, .18); },
    marimba(t, m, d, v) { const f = hz(m), g = env(t, v * .32, .002, .34, .05), g2 = env(t, v * .1, .001, .07, .02); osc('sine', f, t, t + .8).connect(g); osc('sine', f * 3.93, t, t + .3).connect(g2); naar(g, .3, -.2); naar(g2, .3, -.2); },
    staal(t, m, d, v) { const f = hz(m), g = env(t, v * .26, .005, .5, .08), g2 = env(t, v * .13, .012, .26, .05); osc('sine', f, t, t + 1).connect(g); osc('sine', f * 2.01, t, t + .7).connect(g2); osc('sine', f * 3.02, t, t + .7).connect(g2); naar(g, .5, .18); naar(g2, .5, .18); },
    klok(t, m, d, v) { const f = hz(m); for (const [k, a, l] of [[1, .16, 1], [2.76, .06, .5], [5.4, .03, .22]]) { const g = env(t, v * a, .001, l, .1); osc('sine', f * k, t, t + l + .5).connect(g); naar(g, .5, .3); } },
    gitaar(t, m, d, v) { const f = hz(m), g = env(t, v * .15, .003, Math.min(d, .5) + .12, .04), x = lp('lowpass', 2600), s = keer(.25), e = t + Math.min(d, .5) + .4; x.frequency.setValueAtTime(2800, t); x.frequency.exponentialRampToValueAtTime(700, t + .25); osc('triangle', f, t, e).connect(x); osc('sawtooth', f, t, e).connect(s).connect(x); x.connect(g); naar(g, .3, -.3); },
    bas(t, m, d, v) { const f = hz(m), g = env(t, v * .2, .006, d, .04, .3), x = lp('lowpass', 560); osc('triangle', f, t, t + d + .3).connect(x); osc('sine', f, t, t + d + .3).connect(x); x.connect(g); naar(g, .08); },
    tuba(t, m, d, v) { const f = hz(m), g = env(t, v * .2, .025, d * .8, .04, .5), x = lp('lowpass', 420, 1.2); x.frequency.setValueAtTime(200, t); x.frequency.linearRampToValueAtTime(520, t + .05); osc('sawtooth', f, t, t + d + .3).connect(x); osc('triangle', f, t, t + d + .3).connect(x); x.connect(g); naar(g, .2, -.1); },
    koper(t, m, d, v, val = 0) { const f = hz(m), e = t + d + .3, x = lp('lowpass', 900, 1.1), g = env(t, v * .11, .022, Math.max(.05, d * .85), .035, .65); x.frequency.setValueAtTime(500, t); x.frequency.linearRampToValueAtTime(1500 + v * 2200, t + .05); x.frequency.setTargetAtTime(1500, t + .07, .12); for (const c of [-5, 6]) { const o = osc('sawtooth', f, t, e, c); if (val) o.frequency.exponentialRampToValueAtTime(f * 2 ** (-val / 12), t + d); o.connect(x); } x.connect(g); naar(g, .5, .12); },
    fluit(t, m, d, v) { const f = hz(m), e = t + d + .3, g = env(t, v * .21, .04, Math.max(.05, d * .9), .05, .75), o = osc('sine', f * .985, t, e); o.frequency.linearRampToValueAtTime(f, t + .05); tril(o.detune, 19, 5.4, t, e, .22); o.connect(g); naar(g, .6, .1); tik(t, Math.max(.06, d * .8), v * .02, f * 1.02, 'bandpass', 9, .1, .5); },
    riet(t, m, d, v) { const f = hz(m), e = t + d + .3, g = env(t, v * .15, .03, Math.max(.05, d * .9), .04, .75), x = lp('lowpass', Math.min(5200, f * 4.2), 2.2), o = osc('square', f, t, e); tril(o.detune, 24, 5.8, t, e, .18); o.detune.value = 0; o.connect(x).connect(g); naar(g, .5, .1); },
    orgel(t, m, d, v) { const f = hz(m), g = env(t, v * .15, .008, d, .04, .8), tr = keer(.85); tril(tr.gain, .15, 6.4, t, t + d + .3); for (const [k, a] of [[1, 1], [2, .5], [3, .3]]) { const q = keer(a); osc('sine', f * k, t, t + d + .3).connect(q).connect(g); } g.connect(tr); naar(tr, .4, .1); }
  };
  const D = {
    kick(t, v) { const g = env(t, v * .5, .002, .14, .03), o = osc('sine', 130, t, t + .35); o.frequency.exponentialRampToValueAtTime(46, t + .09); o.connect(g); naar(g, .08); }, snaar(t, v) { tik(t, .13, v * .32, 1700, 'highpass', .7, 0, .3); const g = env(t, v * .16, .001, .07, .02); osc('triangle', 210, t, t + .2).connect(g); naar(g, .3); },
    bezem(t, v) { tik(t, .09, v * .24, 4200, 'bandpass', .6, .18); }, hat(t, v) { tik(t, .035, v * .17, 8200, 'highpass', .7, .3, .08); }, open(t, v) { tik(t, .2, v * .15, 7600, 'highpass', .7, .3, .08); }, schud(t, v) { tik(t, .045, v * .2, 5600, 'bandpass', 1.2, -.3, .1); },
    rim(t, v) { const g = env(t, v * .15, .001, .03, .01); osc('triangle', 1720, t, t + .1).connect(g); osc('sine', 830, t, t + .1).connect(g); naar(g, .35, -.15); }, hout(t, v, m = 84) { const g = env(t, v * .22, .001, .05, .012); osc('sine', hz(m), t, t + .15).connect(g); naar(g, .3, .3); },
    bekken(t, v) { tik(t, 1.2, v * .12, 5200, 'highpass', .5, -.1, .5); }, tom(t, v, m = 45) { const f = hz(m), g = env(t, v * .36, .002, .2, .04), o = osc('sine', f * 1.6, t, t + .5); o.frequency.exponentialRampToValueAtTime(f, t + .08); o.connect(g); naar(g, .3); }
  };
  return { ac, uit, ruis, I, D, env, osc, lp, keer, tril, naar, tik };
}
/* ---------- de liedjes: acht maten van acht achtsten. a = akkoord per maat [grondtoon, tonen], m = melodie [achtste, lengte, toon] ---------- */
const M7 = [0, 4, 7, 11], m7 = [0, 3, 7, 10], d7 = [0, 4, 7, 10], h7 = [0, 3, 6, 10], s7 = [0, 5, 7, 10];
export const LIED = {
  a: { a: [[2, M7], [11, m7], [4, m7], [9, d7], [6, m7], [11, d7], [4, m7], [9, d7]], m: [[0, 3, 78], [3, 1, 76], [4, 2, 74], [6, 2, 69], [8, 3, 73], [11, 1, 74], [12, 4, 71], [17, 1, 71], [18, 1, 74], [19, 3, 79], [22, 2, 78], [24, 3, 76], [27, 1, 73], [28, 4, 69], [32, 3, 76], [35, 1, 78], [36, 2, 81], [38, 2, 78], [40, 3, 75], [43, 1, 76], [44, 3, 78], [48, 2, 79], [50, 1, 78], [51, 3, 76], [54, 2, 71], [56, 2, 73], [58, 2, 76], [60, 3, 74]] },
  b: { a: [[7, M7], [7, m7], [6, m7], [11, d7], [4, m7], [9, d7], [2, M7], [9, d7]], m: [[0, 3, 83], [3, 1, 81], [4, 2, 78], [6, 2, 74], [8, 3, 82], [11, 1, 81], [12, 4, 79], [16, 2, 81], [18, 1, 78], [19, 3, 76], [22, 2, 73], [24, 3, 75], [27, 1, 78], [28, 4, 81], [32, 3, 79], [35, 1, 78], [36, 2, 76], [38, 2, 71], [40, 2, 73], [42, 2, 76], [44, 2, 79], [46, 2, 78], [48, 6, 74], [56, 1, 69], [57, 1, 73], [58, 1, 76], [59, 1, 79], [60, 3, 81]] },
  storm: { a: [[2, m7], [10, M7], [7, m7], [9, d7], [2, m7], [7, m7], [4, h7], [9, d7]], m: [[0, 3, 74], [3, 1, 76], [4, 4, 77], [8, 3, 74], [11, 1, 77], [12, 4, 82], [16, 2, 81], [18, 1, 79], [19, 3, 74], [22, 2, 70], [24, 3, 73], [27, 1, 76], [28, 4, 79], [32, 3, 81], [35, 1, 79], [36, 2, 77], [38, 2, 74], [40, 3, 79], [43, 1, 77], [44, 4, 74], [48, 2, 76], [50, 2, 79], [52, 2, 82], [54, 2, 79], [56, 3, 76], [60, 4, 73]] },
  nader: { a: [[9, s7], [9, d7], [9, s7], [9, d7], [9, s7], [9, d7], [9, s7], [9, d7]], m: [69, 71, 74, 76, 79, 78, 81, 83].flatMap((t, i) => [[i * 8, 1, t], [i * 8 + 3, 1, t], [i * 8 + 6, 1, t + (i % 2 ? 2 : 0)]]) }
};
// per wereld: wie speelt de melodie, wie tikt mee, en hoeveel hoger of lager
export const PLAATS = { polder: ['vibra', 'marimba', 0], eiland: ['staal', 'marimba', 3], stad: ['orgel', 'vibra', -2], bergen: ['fluit', 'gitaar', 2], woestijn: ['riet', 'marimba', -3], sneeuw: ['klok', 'vibra', 4] };
const vouw = (n, laag) => laag + (((n - laag) % 12) + 12) % 12;
/* één achtste noot. o = { st 0 rustig 1 er is iets stuk 2 alles gaat mis, th wereld, gek, zweef } */
export function noot(B, lied, t, s, T, o) {
  const { I, D } = B, X = LIED[lied], x = s % 8, mt = Math.floor(s / 8) % 8, [g0, q] = X.a[mt], P = PLAATS[o.th] || PLAATS.polder, h = P[2] + (o.gek === 'krimp' ? 12 : 0), st = o.zweef ? 0 : o.st, storm = lied === 'storm', nader = lied === 'nader', r = vouw(g0 + P[2], 38), ak = q.map((k) => vouw(g0 + P[2] + k, 57)).sort((a, b) => a - b), disco = o.gek === 'disco';
  if (nader) { I.bas(t, r, T * .7, x % 2 ? .5 : .85); D.schud(t, x % 2 ? .6 : 1); if (x === 0 || x === 3 || x === 6) for (const f of ak.slice(1)) I.gitaar(t, f, T, .8); if (x % 4 === 0) D.kick(t, .6); if (mt > 3 || st) D.snaar(t, .08 + (s % 32) * .006); }
  else {
    const vt = vouw(g0 + P[2] + 7, 38), vg = vouw(X.a[(mt + 1) % 8][0] + P[2], 38); if (disco) I.bas(t, r + (x % 2 ? 12 : 0), T * .7, .9); else { if (x === 0 || x === 4) I.bas(t, x ? vt : r, T * 2.4, 1); if (x === 3 || x === 7) I.bas(t, x === 3 ? vt : vg, T * .9, .7); }
    if ([0, 3, 6, 10, 13].includes(s % 16)) { for (const f of o.zweef ? ak : ak.slice(1)) I.gitaar(t, f, T * 1.3, .9); if (!o.zweef) D.rim(t, storm ? .5 : .8); }
    if (!o.zweef) { D.schud(t, x % 2 ? .6 : 1); if (x % 4 === 2) D.bezem(t, .9); }
    if (storm) { if (x === 0 || x === 3) D.tom(t, .8, r > 44 ? r - 12 : r); if (s % 32 === 0) D.bekken(t, .8); if (x === 4) I.tuba(t, r, T * 3, .5); }
    if (disco) { if (x % 2 === 0) D.kick(t, 1); else D.open(t, 1); if (x % 4 === 2) D.snaar(t, .6); }
    if (st > 0) { if (x % 2 === 0 && !disco) D.kick(t, .6); if (x % 4 === 2) D.snaar(t, .4); if (x === 5 && mt % 2) for (const f of ak.slice(1)) I.koper(t, f, T * .7, .65); if (x % 2) I[P[1]](t, ak[(x >> 1) % ak.length] + 12, T * .5, .35); }
    if (st > 1) { D.hat(t, 1); D.hat(t + T / 2, .7); if (x === 0) for (const f of ak.slice(1)) I.koper(t, f, T * .8, .75); if (mt % 4 === 3 && x > 3) { D.snaar(t, .25 + x * .05); D.snaar(t + T / 2, .25 + x * .05); } I.marimba(t, ak[[0, 1, 2, 3, 2, 1, 2, 3][x]] + 12, .1, .5); I.marimba(t + T / 2, ak[[2, 3, 1, 2, 3, 2, 1, 2][x]] + 12, .1, .35); }
  }
  for (const [a, d, m] of X.m) if (a === s % 64) { const k = (o.gek === 'spiegel' ? 152 - m : m) + h, l = d * T * .92; if (storm) { I.fluit(t, k, l, .55); I.tuba(t, k - 24, l, .5); } else if (nader) I[P[0]](t, k, l, .8); else { I[P[0]](t, k, l, .95); if (st > 1) I.koper(t, k, l, .7); else if (st) I.fluit(t, k + 12, l, .28); } }
}
/* ---------- korte stukjes: geland, vijf sterren en neergestort ---------- */
export const SLOT = {
  land(B, t) { const T = .16; [[0, 74], [1, 78], [2, 81], [3, 79], [5, 78]].forEach(([k, m]) => B.I.vibra(t + k * T, m, k === 5 ? 1.2 : .2, 1)); for (const f of [62, 66, 69, 73]) B.I.gitaar(t + 5 * T, f, .8, .9); B.I.bas(t, 45, .4, .9); B.I.bas(t + 5 * T, 38, 1.1, 1); B.D.rim(t + 3 * T, 1); return 2.3; },
  vijf(B, t) { const T = .15, L_ = [[0, 74], [1, 78], [2, 81], [3, 86], [5, 83], [6, 85], [8, 86]]; for (const [k, m] of L_) { const d = k === 8 ? 1.3 : .13; B.I.koper(t + k * T, m - 12, d, 1); B.I.vibra(t + k * T, m, d, .9); B.D.snaar(t + k * T, .35); } for (const f of [62, 66, 69, 74]) { B.I.koper(t + 8 * T, f, 1.3, .8); B.I.gitaar(t + 8 * T, f, .8, .8); } B.I.bas(t, 38, .4, 1); B.I.bas(t + 5 * T, 45, .4, 1); B.I.bas(t + 8 * T, 38, 1.4, 1); B.D.kick(t + 8 * T, 1); B.D.bekken(t + 8 * T, 1.1); [90, 93, 98].forEach((m, i) => B.I.klok(t + (9 + i) * T, m, .1, .6)); return 3; },
  crash(B, t) { [[0, 69], [.24, 68], [.48, 67], [.72, 66]].forEach(([k, m], i) => { B.I.koper(t + k, m, i === 3 ? .95 : .19, 1, i === 3 ? 2 : 0); B.I.tuba(t + k, m - 26, i === 3 ? .95 : .19, 1); }); for (let i = 0; i < 6; i++) B.I.klok(t + 1.85 + i * .13 + i * i * .012, 88 - ((i * 5) % 9), .1, .45 - i * .05); return 3.4; }
};
/* ---------- de speler ---------- */
let B = null, op = null, uitl = null, bus = null, tm = 0, wat = '', stap = 0, wanneer = 0, tel = null, N = null, vast = null, dempt = 1, wieb = null, vrij = 0;
const start = () => { const ac = maak.aan(); if (!ac) return null; if (!B) { bus = ac.createGain(); bus.gain.value = 0; uitl = ac.createBiquadFilter(); uitl.type = 'lowpass'; uitl.frequency.value = 18000; bus.connect(uitl).connect(maak.ma); B = band(ac, bus); } return ac; };
const hard = () => (wat === 'vlucht' ? .32 : .4) * dempt, glij = (n = .15) => { if (bus) bus.gain.setTargetAtTime(wat ? hard() : .0001, B.ac.currentTime, n); };
function plan() {
  clearTimeout(tm); if (!wat || !B) return; const ac = B.ac, stil = document.hidden || !volume('muziek'); if (wanneer < ac.currentTime - .4) wanneer = ac.currentTime + .06;
  while (wanneer < ac.currentTime + .32) {
    if (stap % 8 === 0) { const v = vast, d = N || { st: 0 }; vast = { st: d.st || 0, storm: !!d.storm, nader: !!d.nader, zweef: !!d.zweef, gek: d.gek || '', th: stap % 64 === 0 || !v ? d.th || 'polder' : v.th }; if (wat !== 'vlucht') { vast.st = 0; vast.th = 'polder'; } if (v && !stil && vast.st > v.st) B.D.bekken(wanneer, .7); if (v && (v.nader !== vast.nader || v.storm !== vast.storm)) stap = 0; }
    const lied = vast.nader ? 'nader' : vast.storm ? 'storm' : Math.floor(stap / 64) % 4 === 2 ? 'b' : 'a', snel = wat === 'vlucht' ? [1, 1.09, 1.22][vast.zweef ? 0 : vast.st] * (vast.gek === 'traag' ? .62 : vast.gek === 'krimp' ? 1.2 : vast.zweef ? .8 : 1) : .92; tel += (snel - tel) * .12; const T = 60 / 126 / 2 / tel; if (!stil) try { noot(B, lied, wanneer, stap, T, vast); } catch { /* dan een nootje minder */ } wanneer += T; stap++;
  } tm = setTimeout(plan, 100);
}
export const muziek = {
  /* 'menu' (begin, hangar, lobby), 'vlucht', of '' voor stil; na = zoveel seconden wachten (bijvoorbeeld op een deuntje) */
  speel(w, na = 0) { if (w === wat) return; if (!w) { this.stop(); return; } const ac = start(); if (!ac) return; const eerst = !wat; wat = w; N = null; vast = null; dempt = 1; uitl.frequency.setTargetAtTime(18000, ac.currentTime, .05); this.wiebel(false); const t = Math.max(ac.currentTime + na, vrij) + .12; stap = 0; tel = .95; wanneer = t; bus.gain.cancelScheduledValues(ac.currentTime); if (eerst && t > vrij + .2) bus.gain.setValueAtTime(.0001, ac.currentTime); glij(.25); plan(); },
  /* tijdens de vlucht: kijk hoe het gaat, het orkest past zich aan bij de volgende maat */
  vlucht(S, W) { if (wat !== 'vlucht' || !S) return; const vl = S.fase === 'vlucht', af = W.haven(S.leg).x - S.x, kap = S.pr.length + (S.gek ? 1 : 0) + (S.romp < 30 ? 1 : 0); N = { st: vl ? (kap > 2 ? 2 : kap ? 1 : 0) : 0, th: { zee: 'eiland', groen: 'polder', heuvel: 'bergen' }[W.zone(S.x)] || W.zone(S.x), storm: vl && !S.grond && (S.cel === 'storm'), nader: vl && !S.grond && af > -200 && af < 2600, zweef: vl && S.brand <= 0, gek: S.gek?.k || '' }; const g = N.gek === 'zweef' || N.gek === 'omkeer'; if (g !== !!wieb) this.wiebel(g); },
  wiebel(a) { if (!B || !!wieb === a) return; if (!a) { try { wieb.o.stop(); } catch { /* al uit */ } wieb.g.disconnect(); wieb = null; return; } const o = B.ac.createOscillator(), g = B.ac.createGain(); o.frequency.value = .9; g.gain.value = 5000; uitl.frequency.setTargetAtTime(6200, B.ac.currentTime, .1); o.connect(g).connect(uitl.frequency); o.start(); wieb = { o, g }; },
  /* even zachter: tijdens de omroep of in de pauze */
  zacht(a) { dempt = a ? .3 : 1; if (!B) return; if (!wieb) uitl.frequency.setTargetAtTime(a ? 1400 : 18000, B.ac.currentTime, .12); glij(.12); }, duik(sec) { this.zacht(true); clearTimeout(this.dk); this.dk = setTimeout(() => this.zacht(false), sec * 1000); },
  /* een kort deuntje over de rest heen; wat er speelde stopt */
  slot(k) { const ac = start(); if (!ac) return 0; clearTimeout(tm); clearTimeout(this.dk); wat = ''; dempt = 1; this.wiebel(false); uitl.frequency.setTargetAtTime(18000, ac.currentTime, .02); const t = Math.max(ac.currentTime + (k === 'crash' ? 1.1 : .1), 0); bus.gain.cancelScheduledValues(ac.currentTime); if (k === 'crash') { bus.gain.setTargetAtTime(.0001, ac.currentTime, .05); bus.gain.setValueAtTime(.8, t - .02); } else bus.gain.setTargetAtTime(.45, ac.currentTime, .05); if (volume('muziek') && !document.hidden) { const d = SLOT[k](B, t); vrij = t + d; return vrij - ac.currentTime; } return 0; },
  stop() { clearTimeout(tm); clearTimeout(this.dk); wat = ''; N = null; dempt = 1; this.wiebel(false); if (bus) { bus.gain.cancelScheduledValues(B.ac.currentTime); bus.gain.setTargetAtTime(.0001, B.ac.currentTime, .12); } }, get nu() { return { wat, vast, N, stap, tel, dempt }; }
};
