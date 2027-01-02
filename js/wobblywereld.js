/* Wobbly Neighbours: de buurt als gegevens. Hier staat niets over tekenen, zodat een server later met precies dezelfde wereld kan rekenen.
   Maten in vakjes. grond = lagen over elkaar (m = soort, r = [x0, y0, x1, y1] of p = punten of l = lijn met breedte b). dingen = alles wat erop staat.
   Een ding: t = soort, x en y = kleinste hoek, of het midden bij ronde dingen. maatVan(d) geeft hoeveel plek het inneemt. */
import { toeval } from './wobblydoek.js?v=1.0.0';
import { HUIZEN, huisId, huisVan, meubelDing } from './wobblyhuis.js?v=1.0.1';
import { THUIS, thuis, thuisId, ziekenhuis, rommel } from './wobblybinnen.js?v=1.0.0';
export { BEDDEN, naastBed, THUIS, thuisId, thuisPlek } from './wobblybinnen.js?v=1.0.0';
export const B = 200, TRAP = 6;
/* gaat omhoog als er aan de vorm van de wereld iets verandert: de server en de browser moeten met dezelfde buurt rekenen */
export const WERELD = 5;
/* waar een kartonnen doos kan staan, per slaapplek. De eerste is het dichtst bij. Om elke doos blijft ruimte om erlangs te lopen */
export const DOOS = [1.7, 1.3], DOZEN = { bak: [[53.2, 109], [56.1, 109.05], [54.85, 111.3], [55.6, 106.8], [57.1, 104.3], [59.6, 104.3], [54.85, 102.05], [57.35, 102.05], [52.35, 101.3], [59.85, 102.05], [62.1, 104.3], [49.85, 101.3], [62.35, 102.05], [47.35, 101.3], [64.6, 104.3], [64.85, 102.05]], spoor: [[37.7, 151], [43.65, 151.25], [33.65, 151.25], [31.4, 151.25], [49.65, 151.25], [29.15, 151.25], [26.9, 151.25], [55.65, 151.25], [22.15, 151.25], [19.9, 151.25], [61.65, 151.25], [15.65, 151.25], [67.65, 151.25]], park: [[113.6, 111.3], [115.1, 113.4], [112.35, 113.4], [117.6, 112.65], [120.1, 112.65], [114.85, 106.4], [120.1, 110.4], [120.1, 108.15], [114.85, 104.15], [122.6, 112.15], [112.35, 103.4], [117.35, 103.4], [121.1, 105.9], [119.85, 103.4], [125.1, 112.65]], flat: [[193.6, 38.2], [189.25, 40.1], [193.75, 43.1], [186.75, 40.1], [193.75, 33.6], [193.75, 45.35], [184.25, 40.1], [193.75, 31.35], [193.75, 47.6], [193.75, 29.1], [193.75, 49.85], [190.75, 53.1], [188.25, 53.1], [193.75, 52.1], [185.75, 53.1], [183.25, 53.1]] };
export const PLEK_ID = Object.keys(DOZEN);
/* soort: [breedte (x), diepte (y), hoogte, kun je ertegenaan lopen]. Met maar één getal vooraan is het rond (straal) */
export const SOORT = {
  rij: [5, 8, 9.4, 1], gracht: [8, 5, 11.5, 1], vrij: [9, 8, 8.2, 1], flat: [26, 7, 13, 1], stadhuis: [16, 9, 17, 1], school: [24, 11, 6.4, 1], markt: [17, 10, 6.4, 1], snack: [7.5, 7, 5.6, 1], winkel: [8, 7, 7.6, 1], station: [15, 6, 7, 1], ziekenhuis: [14, 6.5, 6.4, 1], molen: [5, 5, 15, 1], schuur: [3, 2.5, 3.1, 1], garage: [3.4, 5, 3, 1], theehuis: [8, 6, 5.5, 1], rommel: [10, 6.5, 6.2, 1],
  boom: [[.34], 5.6, 1], plataan: [[.34], 5, 1], berk: [[.24], 6, 1], spar: [[.3], 5.8, 1], knot: [[.45], 3.6, 1], struik: [[.6], 1.3, 1], bloemen: [[.5], .6, 0], riet: [[.5], 1.6, 0],
  heg: [0, 0, 1.05, 1], schut: [0, 0, 1.9, 1], hekje: [0, 0, .85, 1], leuning: [0, 0, .95, 1], muurtje: [0, 0, .7, 1],
  lamp: [[.13], 4.4, 1], bank: [1.9, .7, 1, 1], bak: [[.26], 1.1, 1], kliko: [.66, .66, 1.25, 1], fiets: [0, 0, 1.2, 1], rek: [0, 0, 1.2, 1], auto: [0, 0, 1.7, 1], ambu: [4.7, 2, 2.9, 1], paal: [[.13], .95, 1], flits: [[.22], 3, 1], bord: [[.1], 2.9, 1], bus: [.6, .5, 1.5, 1], halte: [3.4, 1.3, 2.7, 1], container: [2.2, 1.3, 1.6, 1], doos: [1.7, 1.3, .9, 1], kraam: [3.4, 2, 3, 1], terras: [[.55], 2.6, 1], fontein: [[1.7], 2.2, 1], haring: [3.2, 2, 3.2, 1], kist: [.9, .9, .8, 1],
  glij: [1.2, 3.6, 2.6, 1], schommel: [3.4, 1.2, 2.5, 1], wip: [3, .6, .9, 1], zand: [0, 0, .3, 0], goal: [0, 0, 2, 1], tafelt: [2.7, 1.5, .9, 1], kabouter: [[.2], .75, 1], was: [3, .2, 1.9, 1], tramp: [[1.3], .8, 1], schaap: [1.2, .7, 1, 1], kas: [3, 2.4, 2.4, 1],
  boot: [0, 0, 1.3, 0], woonboot: [3.6, 9, 3.6, 0], spoor: [6, 4.6, 5, 0], pijler: [1.1, 4.2, 3.3, 1], brugrand: [0, 0, 1, 1],
  /* binnen */
  wandX: [0, 0, 3.2, 1], toonbank: [0, 0, 1.15, 1], vitrine: [0, 0, 1.9, 1], eettafel: [[.55], 1, 1], kruk: [[.25], .6, 1], frituur: [0, 0, 1.3, 1], automaat: [1.3, .8, 2.3, 1], plant: [[.3], 1.6, 1], flipper: [.9, 1.6, 1.9, 1], balie: [0, 0, 1.15, 1], bed: [1.3, 2.3, 1.3, 1], infuus: [[.16], 2, 1], scherm: [.1, 1.1, 1.9, 1], kast: [0, 0, 2.1, 1],
  behandel: [1, 2.2, 1, 1], lampop: [[.2], 2.6, 1], monitor: [[.18], 1.9, 1], medkar: [0, 0, 1.25, 1], rontgen: [1.5, 1.1, 2.4, 1], rolstoel: [.9, 1, 1.15, 1], brancard: [.95, 2.2, 1, 1], stoelrij: [0, 0, .95, 1], waterk: [.5, .5, 1.5, 1], weeg: [.5, .6, 1.5, 1], zwand: [0, 0, 2.2, 0], kratbalie: [0, 0, 1.1, 1], stapel: [1.2, 1.2, 1.9, 1],
  /* huizen: het bord, het statiegeldapparaat, en alles wat in een huis staat. Hoogte (hg) en of je ertegenaan loopt (vs) staan in het ding zelf */
  tekoop: [[.1], 2, 1], statie: [1.1, .7, 2.1, 1], muur: [0, 0, 2.7, 0], meubel: [0, 0, 1, 1], wentel: [0, 0, 2.9, 1], mat: [0, 0, .05, 0]
};
export function maatVan(d) {
  const s = SOORT[d.t]; if (Array.isArray(s[0])) { const r = d.r || s[0][0]; return { x0: d.x - r, y0: d.y - r, x1: d.x + r, y1: d.y + r, z: 0, h: s[1] * (d.g || 1), vast: !!s[2], r }; }
  const b = d.b || s[0], e = d.d || s[1]; return { x0: d.x, y0: d.y, x1: d.x + b, y1: d.y + e, z: d.z || 0, h: d.hg ?? s[2], vast: !!(d.vs ?? s[3]) };
}
const afstand = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
const inVeel = (x, y, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
export const raakt = (l, x, y) => (l.r ? x >= l.r[0] && x <= l.r[2] && y >= l.r[1] && y <= l.r[3] : l.p ? inVeel(x, y, l.p) : l.l ? l.l.some((q, i) => i && afstand(x, y, l.l[i - 1], q) <= l.b / 2) : false);
/* waarop sta je hier: voor het geluid van je voetstappen en hoe hard je fietst */
export const ondergrond = (w, x, y) => { for (let i = w.grond.length - 1; i >= 0; i--) if (!w.grond[i].los && raakt(w.grond[i], x, y)) return w.grond[i].m; return w.basis; };

function buurt() {
  const R = toeval(20270), G = [], D = [], V = [], W = [], namen = [], plekken = [], deuren = [], tussen = (a, b) => a + R() * (b - a), kies = (l) => l[Math.floor(R() * l.length)];
  const g = (m, x0, y0, x1, y1, k = 0, o) => G.push({ m, r: [x0, y0, x1, y1], k, ...o }), pad = (m, b, ...l) => G.push({ m, l, b }), zet = (t, x, y, o) => { const d = { t, x, y, ...o }; D.push(d); return d; };
  const lijnX = (t, x0, x1, y, o) => zet(t, x0, y, { b: x1 - x0, d: o?.d || .14, ...o }), lijnY = (t, x, y0, y1, o) => zet(t, x, y0, { b: o?.b || .14, d: y1 - y0, ...o });
  const lampX = (x0, x1, y, om) => { for (let x = x0; x <= x1; x += om) zet('lamp', x, y); }, lampY = (x, y0, y1, om) => { for (let y = y0; y <= y1; y += om) zet('lamp', x, y); };
  const KL = ['#b5533c', '#a8452f', '#c0684a', '#9c4a3a', '#c97f5a', '#8f4436'], DEUR = ['#2f7d6b', '#2f5d9e', '#d8a72c', '#c23f3f', '#3c3f5c', '#e07a3f', '#6c4a8c'], AUTO = ['#d9503f', '#3f7fc4', '#f2c14b', '#5aa37a', '#eef0ee', '#4c5470', '#e58bb0'];

  /* ---------- straten: eerst stoep, dan de weg, dan fietspaden ---------- */
  const EW = [[20, 5, 'klinker'], [60, 6, 'asfalt'], [120, 6, 'asfalt'], [170, 5, 'klinker']], NZ = [[30, 5, 'klinker'], [108, 4, 'klinker'], [160, 6, 'asfalt']];
  for (const [y, b] of EW) g('stoep', 4, y - b / 2 - 3, 196, y + b / 2 + 3); for (const [x, b] of NZ) g('stoep', x - b / 2 - 2.5, 17, x + b / 2 + 2.5, 173);
  g('plein', 84, 4, 92, 196); g('plein', 102, 4, 106, 196);
  for (const [x, b, m] of NZ) g(m, x - b / 2, 20, x + b / 2, 170, 1.2, { weg: 1 }); for (const [y, b, m] of EW) g(m, 6, y - b / 2, 194, y + b / 2, 1.2, { weg: 1 }); g('klinker', 30 - 2.5, 17.5, 30 + 2.5, 172, 1); g('klinker', 106, 17.5, 110, 172, 1);
  for (const y of [60, 120]) { g('fietspad', 4, y - 4.9, 196, y - 3.5); g('fietspad', 4, y + 3.5, 196, y + 4.9); }
  for (const y of [60, 120]) for (const x of [30, 108, 160]) { G.push({ m: 'zebra', r: [x - 6.8, y - 3, x - 4.4, y + 3], los: 1 }); G.push({ m: 'zebra', r: [x + 4.4, y - 3, x + 6.8, y + 3], los: 1 }); }
  for (const y of [60, 120]) for (const [a, b] of [[8, 22], [38, 82], [116, 152], [168, 192]]) G.push({ m: 'streep', r: [a, y - .07, b, y + .07], los: 1 });
  for (const [a, b] of [[24, 54], [66, 114], [126, 166]]) G.push({ m: 'streepY', r: [159.93, a, 160.07, b], los: 1 });

  /* ---------- de gracht ---------- */
  const BRUG = [[17, 23], [56, 64], [88.5, 91.5], [116, 124], [167, 173]]; W.push({ x0: 92, y0: 0, x1: 102, y1: B }); G.push({ m: 'water', r: [92, 0, 102, B] });
  for (const [a, b] of BRUG) { const hout = b - a < 4; G.push({ m: hout ? 'hout' : 'stoep', r: [91.9, a, 102.1, b], brug: 1 }); if (!hout) { const w = EW.find((q) => q[0] > a && q[0] < b); g(w[2], 91.9, w[0] - w[1] / 2, 102.1, w[0] + w[1] / 2, 0, { weg: 1 }); if (w[1] === 6) { g('fietspad', 91.9, w[0] - 4, 102.1, w[0] - 3.1); g('fietspad', 91.9, w[0] + 3.1, 102.1, w[0] + 4); } } lijnX('brugrand', 91.8, 102.2, a - .1, { d: .25, hout }); lijnX('brugrand', 91.8, 102.2, b - .15, { d: .25, hout }); }
  let v = 0; for (const [a, b] of [...BRUG, [B, B]]) { V.push({ x0: 92, y0: v, x1: 102, y1: a }); v = b; }
  for (const [y, k] of [[28, '#4c7fa8'], [70, '#c8553d'], [99, '#3f8f74'], [131, '#e0a83a'], [178, '#7a5ca0']]) zet('woonboot', 92.6, y, { k }); for (const [x, y, k] of [[99, 31, '#d9503f'], [99.2, 45, '#f4efe2'], [93.4, 46, '#3f7fc4'], [99, 76, '#3c8f6e'], [99.3, 103, '#e9b44c'], [99, 136, '#d9503f'], [93.3, 82, '#eee6d2'], [99.2, 184, '#3f7fc4'], [93.4, 158, '#3c8f6e'], [99, 10, '#e9b44c']]) zet('boot', x, y, { b: 1.5, d: 3.6, k, z: -.6 });
  for (let y = 8; y < 194; y += 7.5) { if (BRUG.some(([a, b]) => y > a - 1.5 && y < b + 1.5) || (y > 147 && y < 156)) continue; zet('plataan', 90.6, y, { v: 1 + Math.floor(R() * 2), g: tussen(.85, 1) }); if (R() < .8) zet('plataan', 103.4, y + 2, { v: 1 + Math.floor(R() * 2), g: tussen(.85, 1) }); if (R() < .6) lijnY('fiets', 91.2, y + 2.4, y + 4, { b: .5, k: kies(AUTO) }); if (R() < .35) lijnY('fiets', 91.1, y + 4.5, y + 6, { b: .5, k: kies(AUTO) }); }
  lampY(102.7, 12, 190, 12); lampY(85, 26, 146, 12); for (const y of [34, 80, 108, 140]) zet('bank', 88.6, y, { b: .7, d: 1.9 });

  /* ---------- huizen ---------- */
  /* een huis dat te koop is, heeft zijn eigen huisnummer en een vaste plek voor de deur */ const extra = (t, x, y) => { const q = HUIZEN.find((e) => e.t === t && e.h[0] === x && e.h[1] === y) || Object.values(THUIS).find((e) => e.h[0] === t && e.h[1] === x && e.h[2] === y); return q ? { ...(q.nr && t === 'rij' ? { nr: q.nr } : {}), ...(t === 'gracht' ? { dm: q.m } : {}) } : {}; };
  /* een rij huizen met de voorkant naar +y; yv = waar de gevel staat */
  function rij(x0, n, yv, o = {}) {
    const k = kies(KL), vo = o.voor ?? 3.6, ach = o.achter ?? 6; g('tuin', x0, yv - 8 - ach, x0 + n * 5, yv + vo);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 5, s = Math.floor(R() * 1e6); zet('rij', x, yv - 8, { k: o.bont ? kies(KL) : k, deur: kies(DEUR), sp: (i + (o.sp || 0)) % 2, eind: i === n - 1 ? 1 : 0, dk: Math.floor(R() * 3), ...extra('rij', x, yv - 8) });
      const dx = (i + (o.sp || 0)) % 2 ? x + 3.9 : x + 1.1; G.push({ m: 'stoep', r: [dx - .55, yv, dx + .55, yv + vo] });
      if (vo > 2) { const a = dx - .75, b = dx + .75; if (a - x > 1) lijnX(s % 3 ? 'heg' : 'hekje', x + .15, a, yv + vo - .35, { d: s % 3 ? .45 : .14 }); if (x + 5 - b > 1) lijnX(s % 3 ? 'heg' : 'hekje', b, x + 4.85, yv + vo - .35, { d: s % 3 ? .45 : .14 }); const tx = dx > x + 2.5 ? x + 1.5 : x + 3.5; if (s % 7 === 0) zet('kabouter', tx, yv + 1.5); else if (s % 7 < 4) zet('bloemen', tx, yv + 1, { v: s % 4 }); else zet('struik', tx, yv + 1.2, { v: s % 3, g: .8 }); if (s % 4 === 1) zet('kliko', dx > x + 2.5 ? dx - 1.5 : dx + .8, yv + .2, { k: s % 8 > 4 ? '#3f6f4f' : '#4a5260' }); }
      if (ach > 3) { const y0 = yv - 8 - ach; lijnY('schut', x + 4.93, y0 + 1.1, yv - 8, {}); if (i === 0) lijnY('schut', x - .07, y0 + 1.1, yv - 8, {}); lijnX('schut', x + 1.3, x + 5, y0 + 1, {}); if (s % 3 === 0) zet('schuur', x + 1.7, y0 + 1.3, { b: 2.6, d: 2.1, k: kies(['#8a6a4c', '#5f7a6a', '#7b7f8c']) }); else if (s % 3 === 1) zet('was', x + 1, y0 + 3.4, { v: s % 5 }); else zet('tramp', x + 2.4, y0 + 3.5, {}); if (s % 5 === 2) zet('boom', x + 4, y0 + 2, { v: 2, g: .62 }); }
    }
  }
  /* een rij grachtenhuizen met de voorkant naar +x */
  function gracht(y0, n) { for (let i = 0; i < n; i++) { zet('gracht', 76, y0 + i * 5, { k: kies(['#a8452f', '#8b3f34', '#c98a5c', '#5d6b74', '#e6d3b0', '#7d4a3c', '#3f5d68', '#d7a07a']), top: Math.floor(R() * 4), deur: kies(DEUR), h: 7 + Math.floor(R() * 3) * .55, ...extra('gracht', 76, y0 + i * 5) }); if (R() < .6) zet('bloemen', 84.5, y0 + i * 5 + 1.2, { v: i % 4, bak: 1 }); if (R() < .5) lijnY('fiets', 84.3, y0 + i * 5 + 2.8, y0 + i * 5 + 4.4, { b: .5, k: kies(AUTO) }); } }
  function auto(x, y, langsX) { zet('auto', x, y, { b: langsX ? 3.9 : 1.8, d: langsX ? 1.8 : 3.9, k: kies(AUTO) }); }

  // 1: noordrand
  g('gras', 4, 4, 84, 14); rij(34, 9, 13, { achter: 0, voor: 1.2 }); rij(114, 8, 13, { achter: 0, voor: 1.2, bont: 1 }); for (let i = 0; i < 9; i++) zet(kies(['boom', 'berk', 'spar']), 6 + i * 2.1, 6 + (i * 5) % 7, { v: i % 3 });
  for (let i = 0; i < 8; i++) zet(kies(['boom', 'spar']), 166 + i * 3.6, 5.5 + (i * 3) % 8, { v: i % 3 });
  // 2: strokenbouw
  rij(34, 8, 33.5, { achter: 0, voor: 2.6 }); g('tegel', 34, 36.1, 75, 38); rij(34, 8, 51, { achter: 5.9 }); gracht(25, 6); g('tegel', 74, 25, 76, 55); lampX(36, 72, 37.6, 9);
  // westrand: rijtjes met de voorkant naar de straat in het zuiden
  rij(5, 4, 34, {}); rij(5, 4, 50.5, {}); g('tegel', 4, 37.6, 27, 39.6); rij(5, 4, 78, {}); rij(5, 4, 94, { bont: 1 }); g('tegel', 4, 81.6, 27, 83.6);
  // molenweide met tulpen
  const TUL = ['#e5484d', '#f4c430', '#e77fb3', '#8a5cc2', '#f58f3c']; for (let i = 0; i < 5; i++) G.push({ m: 'tulp', r: [5, 99.5 + i * 1.5, 12, 100.6 + i * 1.5], kl: TUL[i] }); zet('molen', 17, 101.5); pad('grind', 1.6, [19.5, 107], [19.5, 111], [25.5, 112]); for (const [x, y] of [[7, 109.5], [10.5, 111.5], [13.5, 108.7]]) zet('schaap', x, y, { v: x % 2 > 1 ? 1 : 0 }); lijnX('hekje', 4.6, 24, 113.6, {}); namen.push(['De Wiebelmolen', 19.5, 104]);
  // 3: het plein
  g('plein', 34, 66, 75, 101); g('tegel', 50, 77, 66, 93, 1); zet('stadhuis', 46, 66.5); deuren.push({ x: 54, y: 76.1, naar: null, n: 'Gemeentehuis' }); namen.push(['Gemeentehuis', 54, 71]); zet('fontein', 58, 84.5); namen.push(['Het Plein', 58, 90]);
  for (const [x, y, k] of [[43.5, 80, '#d9503f'], [43.5, 85, '#3f7fc4'], [43.5, 90, '#e9a93a']]) zet('kraam', x, y, { k, v: y % 3 }); zet('haring', 65, 96.5); for (const [x, y] of [[50.5, 78.5], [65.5, 78.5], [50.5, 91.5], [65.5, 91.5], [73.6, 75.4], [70.5, 99]]) zet('plataan', x, y, { v: 2 }); for (const [x, y] of [[54, 79.4], [60.5, 79.4], [54, 90.2], [60.5, 90.2]]) zet('bank', x, y); for (const [x, y] of [[48.5, 82], [67.5, 87]]) zet('bak', x, y);
  ['bakker', 'bloem', 'fiets', 'boek'].forEach((s, i) => { zet('winkel', 34, 69 + i * 8, { naarX: 1, b: 7, d: 8, s }); }); lampY(42, 68, 100, 11); lampY(73, 68, 100, 11); rek(70.2, 77.2); rek(66.4, 77.2); zet('winkel', 64.4, 66.5, { s: 'makelaar', b: 7, d: 7 }); deuren.push({ x: 64.4 + 7 - 1.1, y: 74.05, naar: 'makelaar', n: 'Makelaardij Vos & Zoon' }); namen.push(['Makelaardij Vos & Zoon', 68, 72]);
  function rek(x, y) { zet('rek', x, y, { b: 3, d: 1.5 }); }
  // langs de Dorpsstraat: supermarkt en snackbar
  zet('markt', 35, 103.5); namen.push(['Supermarkt', 43.5, 108]); deuren.push({ x: 39.5, y: 114.1, naar: null, n: 'Supermarkt' }); zet('statie', 42.2, 113.62); deuren.push({ x: 42.75, y: 114.75, naar: null, n: 'Supermarkt', fles: 1 }); zet('container', 52.6, 104.2, { k: '#3f7a55' }); zet('container', 52.6, 106, { k: '#3c6ea6' }); zet('kist', 55.4, 104.3); plekken.push({ id: 'bak', x: 55.6, y: 109.8, n: 'Achter de containers' });
  zet('snack', 59.5, 106.5); deuren.push({ x: 62.1, y: 114.05, naar: 'snack', n: 'Snackbar De Wiebel' }); namen.push(['Snackbar De Wiebel', 63, 110]); for (const [x, y] of [[65.6, 115], [67.8, 115.1]]) zet('terras', x, y, { k: '#d9503f' }); zet('winkel', 68, 106.5, { s: 'kapper', b: 7, d: 7 }); rek(56, 114.4); gracht(66, 10); gracht(126, 4);
  // 4: twee rijen bij het spoor
  rij(34, 8, 138, { achter: 7, voor: 3.6 }); rij(5, 4, 138, { achter: 7 }); g('tegel', 4, 141.6, 84, 143.4); rij(113, 8, 138, { achter: 7, bont: 1 }); g('tegel', 110, 141.6, 157, 143.4); lampX(36, 78, 144, 10); lampX(115, 152, 144, 12);
  // 5: het spoor, op palen
  const GAT = [[25, 35], [88, 110.5], [155, 165]]; G.push({ m: 'grind', r: [4, 149.2, 88, 154] }, { m: 'grind', r: [106, 149.2, 196, 154] }); for (let x = -36; x < 236; x += 6) zet('spoor', x, 149.3, { z: 3.25, v: (x / 6) & 1 }); for (let x = 6; x < 196; x += 6) if (!GAT.some(([a, b]) => x + 1.1 > a && x < b)) zet('pijler', x, 149.5, { v: Math.round(x / 6) % 5 }); zet('pijler', 89.6, 149.5); zet('pijler', 103, 149.5); zet('pijler', 24.5, 149.5); zet('pijler', 154, 149.5); zet('pijler', 164.6, 149.5);
  zet('bak', 41, 150.4); zet('kist', 37.8, 153); plekken.push({ id: 'spoor', x: 40.4, y: 152, n: 'Onder het spoor' }); zet('station', 52, 156.2); namen.push(['Station', 59.5, 160]); rek(68, 157); rek(71.6, 157); g('plein', 36, 155.2, 80, 167); zet('halte', 42, 164.2); zet('bank', 47.5, 164.6); zet('bord', 41, 164.6, { v: 'bus' });
  for (let i = 0; i < 9; i++) zet('garage', 116 + i * 3.5, 156.5, { k: kies(['#3f6f9c', '#8a4a3c', '#4f7a5a', '#9a9da8', '#d8a72c']) }); g('asfalt', 114, 161.5, 150, 167.5); auto(118, 162.4, 0); auto(128.6, 162.4, 0);
  // 6: sport, tulpen, kinderboerderij
  g('veld', 40, 176, 82, 194, 0); zet('goal', 40.6, 182.6, { b: 1.1, d: 5 }); zet('goal', 80.2, 182.6, { b: 1.1, d: 5, om: 1 }); lijnX('hekje', 38, 83, 195, {}); namen.push(['Sportveld', 61, 185]); for (let i = 0; i < 9; i++) G.push({ m: 'tulp', r: [112, 177 + i * 2, 152, 178.4 + i * 2], kl: TUL[i % 5] }); namen.push(['Tulpenveld', 132, 186]);
  g('zandp', 6, 176, 26, 192, 2); lijnX('hekje', 5.5, 14.5, 192.4, {}); lijnX('hekje', 17.5, 26.5, 192.4, {}); lijnY('hekje', 26.5, 175.5, 192.5, {}); zet('schuur', 8, 177, { b: 4.6, d: 3.2, k: '#a34f3c' }); for (const [x, y] of [[12, 184], [17, 187], [21, 182], [9.5, 187.6]]) zet('schaap', x, y, { v: Math.floor(x) % 2 }); namen.push(['Kinderboerderij', 16, 184]);
  // oost van de gracht: school
  g('stoep', 112, 37, 156, 55); zet('school', 120, 25.5); deuren.push({ x: 132, y: 37.1, naar: null, n: 'School' }); namen.push(['Basisschool De Knikker', 132, 32]); g('rubber', 116, 41, 130, 51, 1.5); zet('glij', 118, 43); zet('schommel', 122.5, 44.3); zet('wip', 123, 48.4); G.push({ m: 'hinkel', r: [140, 42, 141, 49], los: 1 }); zet('tafelt', 146, 43); zet('bank', 134.5, 52.5); rek(147, 38.4); rek(151, 38.4); lijnX('hekje', 112, 130.6, 54.4, {}); lijnX('hekje', 133.4, 156, 54.4, {}); for (const [x, y] of [[114, 39], [137, 40], [137.5, 51], [153.5, 50]]) zet('boom', x, y, { v: 0, g: .9 }); g('gras', 112, 24, 119, 36.5); for (const [x, y] of [[114, 27], [117, 32], [148, 28], [152, 33], [154, 26]]) zet('boom', x, y, { v: 1 });
  // het park
  const VIJ = [[126, 84], [131, 79.5], [139, 79], [146, 82.5], [149, 89], [146, 96], [138, 99], [130, 97], [125.5, 91]]; g('gras', 112, 66, 156, 115); pad('grind', 2, [111, 90], [119, 90], [122, 79], [133, 73.5], [147, 75], [153.5, 85], [152.5, 97], [145, 103.5], [132, 104.5], [122, 100], [119, 90]); pad('grind', 1.8, [133, 73.5], [133, 65]); pad('grind', 1.8, [132, 104.5], [133, 116]); pad('grind', 1.8, [153.5, 85], [157.5, 85]); G.push({ m: 'zandp', p: [[147.5, 86.5], [151.3, 89.5], [151.4, 96], [145.2, 102], [137, 103.2], [135, 97.5], [141, 95], [146, 91]] }, { m: 'vijver', p: VIJ }); for (let y = 80; y < 99; y += 1) { const xs = []; for (let x = 125; x <= 149.5; x += .5) if (inVeel(x, y + .5, VIJ)) xs.push(x); if (xs.length) V.push({ x0: xs[0], y0: y, x1: xs[xs.length - 1] + .3, y1: y + 1 }); } V.push({ x0: 131, y0: 79.3, x1: 142, y1: 80.2 }); W.push({ p: VIJ, x0: 126, y0: 80, x1: 148, y1: 98 });
  zet('theehuis', 140, 106.5); g('tegel', 138.5, 112.5, 149.5, 115.6); deuren.push({ x: 144, y: 113, naar: null, n: 'Theehuis' }); namen.push(['Theehuis', 144, 109]); for (const [x, y] of [[139.5, 114], [148.4, 114]]) zet('terras', x, y, { k: '#3f9c7a' }); namen.push(['Het Park', 137, 88]);
  const BOOM = [[114.5, 69, 0], [119, 68, 1], [124, 70, 2], [128.5, 68, 0], [138, 69, 1], [143, 68.5, 0], [150, 69, 2], [154, 73, 1], [115, 76, 1], [117.5, 83, 0], [114, 96, 2], [116, 102, 0], [113.8, 108, 1], [120, 106, 0], [126, 110, 1], [129, 101, 2], [154.5, 103, 0], [152, 110, 1], [128, 76.4, 2], [122.5, 94.5, 1]]; BOOM.forEach(([x, y, s], i) => zet(['boom', 'boom', 'berk', 'boom', 'spar'][i % 5], x, y, { v: s, g: .95 + (i % 4) * .08 })); zet('knot', 125, 81.5); zet('knot', 149.5, 92.5); zet('knot', 131, 100.4); for (const [x, y] of [[126.3, 87], [127, 92], [143, 98.6], [148.6, 86]]) zet('riet', x, y);
  for (const [x, y] of [[121.5, 86.5], [136, 76], [150.4, 97.5]]) zet('bank', x, y, x > 130 && x < 140 ? {} : { b: .7, d: 1.9 }); zet('bak', 120.6, 91.8); for (const [x, y] of [[121, 75], [145, 72], [155, 90], [137, 106.6], [117.5, 92.5]]) zet('lamp', x, y); for (let i = 0; i < 16; i++) { const x = tussen(113, 155), y = tussen(67, 114); if (!G.some((q) => /grind|vijver|tegel/.test(q.m) && [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9]].some(([a, b]) => raakt(q, x + a, y + b)))) zet(i % 3 ? 'bloemen' : 'struik', x, y, { v: i % 4 }); }
  zet('struik', 112.8, 110.2, { v: 0 }); zet('struik', 115.9, 111, { v: 1 }); plekken.push({ id: 'park', x: 114.6, y: 113.4, n: 'In de bosjes van het park' });
  // oostrand: flats, losse huizen, volkstuinen
  g('gras', 166, 24, 195, 56); zet('flat', 167, 27, { k: '#d8cdb8' }); zet('flat', 167, 43, { k: '#c9b8a4' }); g('asfalt', 166, 35, 195, 40); g('tegel', 166, 50.4, 195, 52.4); G.push({ m: 'vak', r: [168, 35, 192, 36.9], los: 1 }); for (const x of [168.3, 173.1, 180.3, 187.5]) auto(x, 35.1, 1); zet('container', 193.4, 41, { k: '#6b6f7c', b: 1.9 }); plekken.push({ id: 'flat', x: 193, y: 40.1, n: 'Achter de flat' }); lampX(170, 192, 40.6, 11); namen.push(['De Hoge Wiebel', 180, 31]);
  for (const [x, y, k] of [[168, 70, 0], [182, 70, 1], [168, 88, 2], [182, 88, 3], [168, 105, 1], [182, 105, 0]]) { g('tuin', x - 1.5, y - 4, x + 11.5, y + 11.5); zet('vrij', x, y, { v: k, deur: kies(DEUR) }); G.push({ m: 'tegel', r: [x + 1.7, y + 8, x + 3.1, y + 11.6] }); lijnX('heg', x - 1.3, x + 1.5, y + 11, { d: .45 }); lijnX('heg', x + 3.3, x + 11.3, y + 11, { d: .45 }); lijnY('heg', x + 10.9, y - 3.5, y + 11, { b: .45 }); zet('boom', x + 9.6, y + 9.3, { v: k % 3, g: .8 }); zet('bloemen', x + 5, y + 9.2, { v: k }); if (k === 2) zet('kabouter', x + 6.4, y + 9.4); if (k === 0) zet('was', x + 5, y - 2.2, { v: 2 }); } g('tegel', 166, 81.7, 195, 83.4); g('tegel', 166, 99.7, 195, 101.2); lampX(167, 193, 83, 13);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = 166 + i * 7.3, y = 126 + j * 10; G.push({ m: 'aarde', r: [x + .4, y + 3.4, x + 6.2, y + 7.4], k: .4 }); zet(i % 2 === j ? 'schuur' : 'kas', x + .6, y + .4, { k: kies(['#8a6a4c', '#5f7a6a', '#a34f3c', '#3f6f9c']) }); lijnX('hekje', x, x + 6.6, y + 8, {}); if (i) lijnY('hekje', x - .4, y, y + 8, {}); } namen.push(['Volkstuintjes', 180, 135]); g('tegel', 164.5, 143.9, 195, 145.6);
  g('gras', 166, 155, 195, 167); g('gras', 156, 174, 195, 196); g('tegel', 168, 157, 190, 165.5, 2); zet('tafelt', 171, 159.5); zet('bank', 176, 158); zet('bank', 181, 158); namen.push(['Wobbelplein', 179, 161]); for (let i = 0; i < 12; i++) zet(kies(['boom', 'berk', 'spar', 'boom']), 160 + (i * 7.3) % 34, 178 + (i * 5.1) % 15, { v: i % 3, g: tussen(.9, 1.15) });

  /* ---------- langs de weg ---------- */
  for (const y of [60, 120]) for (let x = 9; x < 194; x += 12) { if ((x > 83 && x < 111) || (x > 24 && x < 36) || (x > 153 && x < 167)) continue; zet('lamp', x, y + 5.45); zet('lamp', x + 6, y - 5.45); } for (const y of [20, 170]) lampX(12, 190, y + 3.2, 16.5); lampY(33.6, 27, 168, 13.5); lampY(156.2, 27, 168, 13.5);
  for (const [x, y] of [[12, 56.1], [44, 64.6], [120, 56.1], [176, 124.6], [12, 124.6], [140, 124.6]]) zet('plataan', x, y + (y % 5 > 2 ? .9 : -.9), { v: 1, g: .8 });
  for (const [x, y] of [[27.7, 41], [27.7, 47], [27.7, 70], [27.7, 90], [27.7, 129], [32.1 - 1.5, 30], [106.2, 38], [106.2, 48], [106.2, 70], [106.2, 84], [106.2, 132], [106.2, 160]]) auto(x, y, 0); for (const [x, y] of [[40, 17.7], [58, 17.7], [120, 17.7], [136, 17.7], [44, 167.7], [66, 167.7], [176, 167.7]]) auto(x, y, 1);
  zet('flits', 150, 65.6); zet('flits', 70, 125.6); zet('halte', 120, 65.2); zet('bord', 118.8, 65.4, { v: 'bus' }); zet('bus', 71, 114.2); zet('bus', 154.4, 56); for (const [x, y, s] of [[26.2, 64.2, 'fiets'], [103.6, 64.4, '30'], [164.2, 64.4, 'stop'], [164.3, 124.5, '30'], [26.2, 124.6, 'eend'], [103.8, 91.6, 'eend']]) zet('bord', x, y, { v: s }); for (const y of [66, 68, 70, 110, 112, 114]) zet('paal', 86.2, y); for (const x of [36, 40, 44, 48, 70, 74]) zet('paal', x, 65.9);

  /* ---------- de rand: een sloot rondom ---------- */
  for (const r of [[-2, -2, B + 2, 3], [-2, 197, B + 2, 202], [-2, -2, 3, 202], [197, -2, 202, 202]]) { G.unshift({ m: 'sloot', r }); } V.push({ x0: -9, y0: -9, x1: B + 9, y1: 3.2 }, { x0: -9, y0: 196.8, x1: B + 9, y1: B + 9 }, { x0: -9, y0: -9, x1: 3.2, y1: B + 9 }, { x0: 196.8, y0: -9, x1: B + 9, y1: B + 9 });
  for (let i = 0; i < 70; i++) { const q = i * 2.9, [x, y] = [[q, -5 - (i % 4) * 7], [q, 206 + (i % 5) * 6], [-5 - (i % 4) * 7, q], [206 + (i % 5) * 6, q]][i % 4]; if (Math.abs(x - 97) > 8 && !(y > 144 && y < 158)) zet(kies(['boom', 'knot', 'spar', 'knot', 'berk']), x, y, { v: i % 3, g: 1 }); } for (let i = 0; i < 26; i++) { zet('riet', 4 + (i * 7.7) % 190, i % 2 ? 196.4 : 3.5); }

  /* het ziekenhuis: hier word je wakker als je bent flauwgevallen. Zonder R(), zodat de rest van de buurt precies blijft zoals hij was */
  g('tegel', 5, 163.6, 24.6, 164.6); g('tegel', 11.6, 163.6, 14.4, 164.6, 1); zet('ziekenhuis', 5.6, 157); deuren.push({ x: 12.6, y: 164.1, naar: 'zieken', n: 'Ziekenhuis De Pleister' }); namen.push(['Ziekenhuis De Pleister', 12.6, 161.5]); zet('ambu', 19.9, 160.7); zet('bloemen', 10.4, 164.2, { v: 1, bak: 1 }); zet('bloemen', 14.8, 164.2, { v: 1, bak: 1 }); zet('struik', 22.6, 158.6, { v: 0 }); zet('boom', 24, 156.9, { v: 1, g: .8 });

  /* de Snuffelschuur van de wasbeer: naast het tulpenveld, onder het Wobbelplein */
  g('tegel', 164.6, 175.4, 167, 187.4); g('tegel', 156, 184.5, 167, 187.4); zet('rommel', 155.6, 178); deuren.push({ x: 158.1, y: 185.05, naar: 'rommel', n: 'De Snuffelschuur' }); namen.push(['De Snuffelschuur', 160.6, 182]); zet('stapel', 163.6, 184.6, { v: 1, b: 1.1, d: .9 }); zet('kist', 155.8, 184.7); zet('lamp', 167.5, 184);
  /* de voordeur van elke bewoner */ for (const [i, q] of Object.entries(THUIS)) deuren.push({ x: q.d[0], y: q.d[1], naar: 'b' + i, bew: +i, n: '' });

  /* wat per ongeluk op de weg of in een muur kwam te staan, halen we weg */
  const KLEIN = /^(lamp|plataan|boom|berk|spar|bord|bus|rek|fiets|terras|bloemen|struik)$/, groot = D.filter((d) => maatVan(d).vast && !KLEIN.test(d.t)).map(maatVan), W0 = { grond: G, basis: 'gras' };
  /* voor de deur van een huis dat je kunt kopen, staat niks in de weg */ const KRAAM = /^(bloemen|fiets|kliko|kabouter|struik|bak|paal)$/, deurVrij = (d) => { if (!KRAAM.test(d.t)) return true; const m = maatVan(d); if (Object.values(THUIS).some(({ d: [x, y] }) => x > m.x0 - .7 && x < m.x1 + .7 && y > m.y0 - .7 && y < m.y1 + .7)) return false; return !HUIZEN.some((q) => [[q.x, q.y, .75], [...q.b, .5]].some(([x, y, r]) => x > m.x0 - r && x < m.x1 + r && y > m.y0 - r && y < m.y1 + r)); };
  for (const q of HUIZEN) { const o = deuren.find((e) => e.huis && e.x === q.x && e.y === q.y); if (o) { o.huis.push(q.id); o.n = q.adres.replace(/ \d+$/, ''); } else { deuren.push({ x: q.x, y: q.y, huis: [q.id], n: q.adres }); D.push({ t: 'tekoop', x: q.b[0], y: q.b[1], leeg: true, op: q.id }); } }
  const goed = D.filter((d) => { if (!deurVrij(d) || (/^(boom|berk|spar)$/.test(d.t) && d.x > 153 && d.x < 170 && d.y > 175 && d.y < 190)) return false; if (!KLEIN.test(d.t)) return true; const m = maatVan(d), x = (m.x0 + m.x1) / 2, y = (m.y0 + m.y1) / 2; return !/asfalt|klinker|fietspad|water|vijver/.test(ondergrond(W0, x, y)) && !groot.some((q) => m.x1 > q.x0 + .05 && m.x0 < q.x1 - .05 && m.y1 > q.y0 + .05 && m.y0 < q.y1 - .05); });
  /* de dozen: welke er echt staan, weet de server. Wie er geen heeft, ziet er geen (d.leeg) */ for (const id of PLEK_ID) DOZEN[id].forEach(([x, y], n) => goed.push({ t: 'doos', x, y, slot: id + n, leeg: true, v: (n * 7 + id.length) % 4 }));
  return { id: 'buiten', b: B, d: B, basis: 'gras', grond: G, dingen: goed, vast: V, water: W, namen, plekken, deuren, brug: BRUG, begin: { x: 58, y: 95 } };
}

/* binnen in de snackbar: een kamer van 10 bij 9. De twee muren achterin staan er, de muren aan jouw kant zie je niet */
function snackbar() {
  const D = [], zet = (t, x, y, o) => D.push({ t, x, y, ...o }); const b = 10, d = 9;
  zet('toonbank', 1.2, 2.3, { b: 5.6, d: .9 }); zet('vitrine', 6.8, 2.3, { b: 2, d: .9 }); zet('frituur', 1, .2, { b: 3.2, d: .9 }); zet('automaat', 8.5, .25, {}); zet('flipper', .3, 5.4, {}); zet('plant', .6, 8.2, {});
  for (const [x, y] of [[3.6, 5.2], [7.6, 5], [6, 7.3]]) { zet('eettafel', x, y); zet('kruk', x - .95, y); zet('kruk', x + .95, y); }
  return { id: 'snack', b, d, basis: 'tegelvloer', binnen: 1, grond: [], dingen: D, vast: [{ x0: -3, y0: -3, x1: b + 3, y1: .1 }, { x0: -3, y0: -3, x1: .1, y1: d + 3 }, { x0: b - .05, y0: -3, x1: b + 3, y1: d + 3 }, { x0: -3, y0: d - .05, x1: b + 3, y1: d + 3 }], water: [], namen: [], plekken: [], deuren: [{ x: 2.4, y: 8.5, naar: 'buiten', n: 'Naar buiten', mat: 1 }], brug: [], begin: { x: 2.4, y: 7.5 } };
}
/* binnen bij de makelaar: een balie, een muur vol foto's van huizen, en een bankje om te schrikken van de prijzen */
function makelaar() {
  const b = 9, d = 7, M = [['bureau', 6, 4, 0, 1], ['stoel', 7, 7, 2, 1], ['bank2', 11, 10, 2, 1], ['palm', 1, 11, 0, 0], ['palm', 15, 1, 0, 1], ['boeken', 0.4, 4, 3, 0], ['koel', 13, .2, 0, 0], ['lamp', 15.8, 9, 0, 0]], D = M.map(([s, x, y, r, c], i) => meubelDing([i + 1, s, x, y, r, c], 0)); for (const q of D) { q.f = undefined; delete q.i; }
  return { id: 'makelaar', b, d, basis: 'tegelvloer', binnen: 1, grond: [], dingen: D, vast: [{ x0: -3, y0: -3, x1: b + 3, y1: .1 }, { x0: -3, y0: -3, x1: .1, y1: d + 3 }, { x0: b - .05, y0: -3, x1: b + 3, y1: d + 3 }, { x0: -3, y0: d - .05, x1: b + 3, y1: d + 3 }], water: [], namen: [], plekken: [], deuren: [{ x: 3, y: 6.5, naar: 'buiten', n: 'Naar buiten', mat: 1 }], brug: [], begin: { x: 3, y: 5.6 } };
}
/* waar je opstaat als je uit je doos komt: aan de open kant, of anders ergens waar plek is */
export function naastDoos(q, vrij) { if (!q) return null; for (const [a, b] of [[2.15, .65], [.85, 1.75], [2.1, 1.7], [-.45, .65], [.85, -.45], [2.6, 2.2], [-.5, 1.8]]) if (vrij(q[0] + a, q[1] + b)) return { x: q[0] + a, y: q[1] + b }; return { x: q[0] + 2.15, y: q[1] + .65 }; }
const klaar = {}; export const wereld = (id) => (klaar[id] ||= id === 'snack' ? snackbar() : id === 'zieken' ? ziekenhuis() : id === 'makelaar' ? makelaar() : id === 'rommel' ? rommel() : thuisId(id) ? thuis(thuisId(id)) : buurt()), GEBOUW = { snack: 'Snackbar De Wiebel', zieken: 'Ziekenhuis De Pleister', makelaar: 'Makelaardij Vos & Zoon', rommel: 'De Snuffelschuur' };
export const BINNEN = ['snack', 'zieken', 'makelaar', 'rommel', ...Object.keys(THUIS).map((i) => 'b' + i)];
/* waar je weer buiten staat als je uit een gebouw komt */
export const uitgang = (id) => { const h = huisId(id); if (h) return { x: huisVan(h[0]).x, y: huisVan(h[0]).y }; const d = wereld('buiten').deuren.find((q) => q.naar === id); return { x: d.x, y: d.y + .7 }; };

/* ---------- een kartonnen doos ergens anders neerzetten ---------- */
export const beginDoos = (slot) => { const m = /^([a-z]+)(\d+)$/.exec(slot || ''); return m ? DOZEN[m[1]]?.[+m[2]] || null : null; };
export function zetPlek(w, d, x, y) { d.x = x; d.y = y; d.mt = null; w.dv = (w.dv || 0) + 1; }
const GOED = /^(gras|stoep|plein|tegel|grind|veld|zandp)$/;
/* mag een doos hier staan? Niet op de weg, in het water, tussen de tulpen, in iemands tuin of voor een deur. Dozen mogen wel tegen elkaar aan. Geeft '' of waarom niet */
export function doosMag(w, bots, x, y, slot) {
  const x1 = x + DOOS[0], y1 = y + DOOS[1]; if (x < 5 || y < 5 || x1 > B - 4 || y1 > B - 4) return 'hier';
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 3; j++) { const a = x + DOOS[0] * i / 4, b = y + DOOS[1] * j / 3; if (!GOED.test(ondergrond(w, a, b)) || w.brug.some(([p, q]) => a > 91 && a < 103 && b > p - .5 && b < q + .5)) return 'hier'; }
  for (const d of w.deuren) if (d.x > x - 1 && d.x < x1 + 1 && d.y > y - 1 && d.y < y1 + 1.2) return 'deur';
  for (const s of bots.rond(x + DOOS[0] / 2, y + DOOS[1] / 2, 1.6)) { if (s.d?.slot) { if (s.d.slot !== slot && s.x0 < x1 - .01 && s.x1 > x + .01 && s.y0 < y1 - .01 && s.y1 > y + .01) return 'vol'; continue; } const a = s.r ? [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r] : [s.x0, s.y0, s.x1, s.y1]; if (a[0] < x1 + .05 && a[2] > x - .05 && a[1] < y1 + .05 && a[3] > y - .05) return 'vol'; }
  return '';
}
/* waar de doos is die je voor je uit duwt */
export const doosVoor = (x, y, k) => [Math.round((x + Math.cos(k) * 1.28 - DOOS[0] / 2) * 10) / 10, Math.round((y + Math.sin(k) * 1.12 - DOOS[1] / 2) * 10) / 10];
/* hoe ver een ander jouw doos voor de grap mag duwen, en hoeveel per keer */
export const GRAP = .9, GRAP_STAP = .3;
