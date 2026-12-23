/* De muziek van het eendenfeest (js/eendfeest.js): ter plekke gespeeld, dus er wordt niets gedownload. Het wijsje is een eeuwenoud kinderliedje over eendjes
   (rechtenvrij); de rest is er zelf bij gemaakt. 120 tellen per minuut, dus een maat duurt precies 2 seconden:
    4-12  de kuikens zingen het liedje, met een boerenbas eronder          12-16  spanning: trommelroffel en een fluittoon omhoog
   16-32  de disco: twee keer het liedje, de tweede keer met een tweede stem erbij     32-40  het wordt stil en spannend: de toren
   40-50  het laatste refrein, een toon hoger                                50-58  slotakkoord, en zachtjes naar huis */
import { uitgang, bak } from './sfx.js?v=2.4.4';
import { kwakGolf, SR } from './eendgeluid.js?v=1.0.1';

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// het liedje: [tel (halve tellen vanaf het begin), noot, lengte]
export const LIED = [[0, 72, 1], [1, 74, 1], [2, 76, 1], [3, 77, 1], [4, 79, 2], [6, 79, 2], [8, 81, 1], [9, 81, 1], [10, 81, 1], [11, 81, 1], [12, 79, 4], [16, 77, 1], [17, 77, 1], [18, 77, 1], [19, 77, 1], [20, 76, 2], [22, 76, 2], [24, 74, 1], [25, 74, 1], [26, 74, 1], [27, 74, 1], [28, 72, 4]];
const AKK = [[60, 64, 67], [60, 64, 67], [57, 60, 65], [60, 64, 67], [59, 62, 65], [60, 64, 67], [59, 62, 67], [60, 64, 67]], BAS = [36, 36, 41, 36, 43, 36, 43, 36];   // één akkoord per halve maat

export function maakMuziek() {
  const u = uitgang(); if (!u) return null; const { c, b } = u, m = c.createGain(), T = []; m.gain.value = .62; m.connect(b);
  const ruisB = (() => { const n = c.sampleRate * 2, x = c.createBuffer(1, n, c.sampleRate), d = x.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return x; })();
  const env = (g, t, top, l, op = .004) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(top, t + op); g.gain.exponentialRampToValueAtTime(.0001, t + l); };
  const kant = (x) => { if (!x || !c.createStereoPanner) return m; const p = c.createStereoPanner(); p.pan.value = x; p.connect(m); return p; };
  const toon = (t, type, f, l, v, { naar = 0, lp = 0, lpn = 0, op = .004, pan = 0, om = 0 } = {}) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (naar) o.frequency.exponentialRampToValueAtTime(naar, t + l); if (om) o.detune.value = om; env(g, t, v, l, op); let x = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 3; q.frequency.setValueAtTime(lp, t); if (lpn) q.frequency.exponentialRampToValueAtTime(lpn, t + l); o.connect(q); x = q; } x.connect(g).connect(kant(pan)); o.start(t); o.stop(t + l + .02); };
  const sis = (t, l, v, type, f, { q = .7, naar = 0, op = .002, pan = 0, l2 = l } = {}) => { const s = c.createBufferSource(), g = c.createGain(), k = c.createBiquadFilter(); s.buffer = ruisB; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, t); if (naar) k.frequency.exponentialRampToValueAtTime(naar, t + l); env(g, t, v, l2, op); s.connect(k).connect(g).connect(kant(pan)); s.start(t, Math.random()); s.stop(t + l + .02); };
  // slagwerk
  const kick = (t, v = .95) => { toon(t, 'sine', 155, .24, v, { naar: 44 }); sis(t, .012, .3, 'highpass', 2500); }, hat = (t, v = .16, l = .045) => sis(t, l, v, 'highpass', 8200, { pan: .25 });
  const klap = (t, v = .5) => { for (const d of [0, .011, .024]) sis(t + d, d === .024 ? .16 : .02, v, 'bandpass', 1700, { q: 1.1 }); }, snaar = (t, v = .4) => { sis(t, .13, v, 'highpass', 1700); toon(t, 'triangle', 205, .09, v * .8, { naar: 150 }); }, bekken = (t, v = .34) => sis(t, 1.9, v, 'highpass', 5200, { pan: -.2 }), tom = (t, f, v = .6) => toon(t, 'sine', f, .26, v, { naar: f * .55 });
  // wijs en begeleiding
  const lead = (t, n, l, v = .15) => { for (const om of [-9, 9]) toon(t, 'sawtooth', hz(n), l, v, { lp: 4200, lpn: 1100, om, op: .008, pan: om / 30 }); toon(t, 'square', hz(n - 12), l, v * .5, { lp: 1500 }); };
  const tok = (t, a, v = .1) => a.forEach((n, i) => toon(t + i * .008, 'triangle', hz(n + 12), .19, v, { pan: (i - 1) * .3 })), steek = (t, a, v = .085, l = .16) => a.forEach((n, i) => toon(t, 'sawtooth', hz(n), l, v, { lp: 2600, lpn: 700, pan: (i - 1) * .4 }));
  const tuba = (t, n, l = .3) => { toon(t, 'triangle', hz(n), l, .5, { op: .012 }); toon(t, 'sawtooth', hz(n), l, .12, { lp: 420, op: .015 }); }, bas = (t, n, l = .2) => { toon(t, 'sawtooth', hz(n), l, .34, { lp: 900, lpn: 160 }); toon(t, 'sine', hz(n), l, .4); };
  // de kuikens zingen: per noot één keer uitgerekend
  const stemmen = new Map(), stem = (n, l) => { const k = n + '|' + l; if (!stemmen.has(k)) stemmen.set(k, bak(kwakGolf({ p: hz(n) / 218, l, schor: .06, buig: [[0, .9], [.14, 1.02], [.4, 1], [1, .97]], tril: l > .4 ? .012 : 0 }), SR)); return stemmen.get(k); };
  const zing = (t, n, l, v, pan) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = stem(n, l); g.gain.value = v; s.connect(g).connect(kant(pan)); s.start(t); };
  const nodig = [], op = (t, f) => T.push([t, f]);

  LIED.forEach(([k, n, l], i) => { const d = l > 2 ? .6 : l > 1 ? .34 : .19, p = ((i * 3) % 10) / 9 * 1.4 - .7; nodig.push([n, d], [n + 2, d], [n - 5 > 71 ? n - 5 : n + 4, d]);
    op(4 + k * .25, (t) => zing(t, n, d, .62, p));
    op(16 + k * .25, (t) => { lead(t, n, d); zing(t, n, d, .3, p); }); op(24 + k * .25, (t) => { lead(t, n + 12, d, .1); lead(t, n, d, .12); zing(t, n, d, .34, p); zing(t, n - 5 > 71 ? n - 5 : n + 4, d, .2, -p); });
    op(40 + k * .25, (t) => { lead(t, n + 2, d, .16); lead(t, n + 14, d, .1); zing(t, n + 2, d, .4, p); }); });
  for (let h = 0; h < 8; h++) {   // halve maten: akkoord en bas
    const A = AKK[h], B = BAS[h];
    op(4 + h, (t) => { tuba(t, B + (h % 2 ? 7 : 0)); tok(t + .25, A); tuba(t + .5, B + 7 - (h % 2 ? 7 : 0)); tok(t + .75, A); if (h > 3) { hat(t + .25, .1); hat(t + .75, .1); snaar(t + .5, .12); } });
    for (const [s0, hoger] of [[16, 0], [24, 0], [40, 2]]) op(s0 + h, (t) => { const vol = s0 > 16;
      for (const k of [0, .5]) { kick(t + k); hat(t + k + .25, .2, .07); hat(t + k + .125, .07); hat(t + k + .375, .07); } klap(t + .5, vol ? .55 : .45);
      [0, 12, 0, 12].forEach((o, i) => bas(t + i * .25, B + o + hoger + (i === 3 && h % 2 ? -2 : 0), i % 2 ? .13 : .2)); for (const k of vol ? [.125, .375, .75] : [.375, .75]) steek(t + k, A.map((n) => n + hoger)); if (vol) [0, 1, 2, 1, 0, 1, 2, 1].forEach((x, i) => toon(t + i * .125, 'square', hz(A[x] + 24 + hoger), .08, .035, { lp: 5000, pan: i % 2 ? .5 : -.5 })); });
  }
  // spanning naar de disco toe
  for (let i = 0; i < 32; i++) op(12 + i * .125, (t) => { if (i < 16 ? i % 4 === 0 : i < 24 ? i % 2 === 0 : true) snaar(t, .1 + i * .011); }); for (let i = 28; i < 32; i++) op(12 + i * .125 + .0625, (t) => snaar(t, .4));
  op(12, (t) => { toon(t, 'sawtooth', hz(36), 4, .16, { lp: 160, lpn: 1500, op: .5 }); }); op(13.2, (t) => sis(t, 2.7, .3, 'bandpass', 400, { naar: 6500, q: 1.4, op: 2.6, l2: 2.72 })); op(14, (t) => toon(t, 'sine', 420, 1.95, .1, { naar: 1900, op: .6 }));
  for (const t0 of [16, 24, 40]) op(t0, (t) => bekken(t)); for (const t0 of [23.5, 31.5]) op(t0, (t) => { tom(t, 210); tom(t + .125, 170); tom(t + .25, 130); tom(t + .375, 98); });
  // de toren: tikkende klok, elke sprong een toon hoger (die sprongen staan bij de geluiden in js/eendfeest.js)
  for (let i = 0; i < 11; i++) op(32 + i * .5, (t) => { toon(t, 'triangle', hz(i % 2 ? 43 : 36), .22, .42); hat(t + .25, .1); if (i % 2) toon(t, 'square', 1150, .025, .09); else toon(t, 'square', 860, .025, .09); }); for (let i = 0; i < 22; i++) op(37.4 + i * .0625, (t) => snaar(t, .05 + i * .006)); op(37.4, (t) => toon(t, 'sawtooth', hz(47), 1.4, .1, { lp: 300, lpn: 900, op: .4 }));
  // slot: ta-ta-ta-taa, en zachtjes weg
  [[0, 62], [.5, 64], [1, 66], [1.25, 69], [1.5, 71], [1.75, 73]].forEach(([k, n]) => op(48 + k, (t) => { kick(t); steek(t, [n, n + 4, n + 7], .1, .2); lead(t, n + 12, .2, .12); snaar(t, .35); }));
  op(50, (t) => { kick(t, 1.1); bekken(t, .42); for (const n of [38, 50, 62, 66, 69, 74, 78]) toon(t, 'sawtooth', hz(n), 1.7, .1, { lp: 4200, lpn: 420, pan: (n % 5) / 5 - .4 }); }); op(51.5, (t) => { kick(t); steek(t, [62, 66, 69, 74], .13, .12); klap(t); });
  for (let i = 0; i < 12; i++) op(52 + i * .33, (t) => { tok(t, [[62, 66, 69], [57, 61, 64], [59, 62, 66], [55, 59, 62]][(i >> 1) % 4], .06); if (i % 2 === 0) toon(t, 'triangle', hz([50, 45, 47, 43][(i >> 1) % 4]), .25, .25); }); op(57.35, (t) => { tok(t, [62, 66, 69], .1); }); op(57.6, (t) => tok(t, [74, 78, 81], .1));

  T.sort((x, y) => x[0] - y[0]); let i = 0, t0 = 0, uitz = false;
  const verder = () => { const x = nodig.shift(); if (!x || uitz) return; try { stem(...x); } catch {} setTimeout(verder, stemmen.size > 26 ? 5 : 25); }; setTimeout(verder, 100);
  return { start() { t0 = c.currentTime + .12; }, tijd: () => (c.state === 'running' ? c.currentTime - t0 : null), tik(t) { while (!uitz && i < T.length && T[i][0] < t + .7) { const [op1, f] = T[i++]; if (op1 > t - .15) try { f(Math.max(c.currentTime, t0 + op1)); } catch {} } }, stop() { uitz = true; } };
}
