/* Mayday Madness: de vlucht. Alleen rekenen, geen scherm, zodat de host hem kan draaien en een ander hem kan overnemen.
   S = alles wat verandert (gewone JSON, gaat zo naar de anderen); W = de wereld (vliegvelden, grond, weer), die komt bij iedereen hetzelfde uit het zaadje (seed) in S.o. */
import { vlieg, PRIJS, VELD } from './maydayregels.js?v=1.0.0';
export const G = (n, a, b) => Math.max(a, Math.min(b, n)), DT = 1 / 60, GR = 55, BOX = 46;
const hash = (a, b = 0, c = 0) => { let h = (a | 0) ^ Math.imul(b | 0, 374761393) ^ Math.imul(c | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const los = hash;
const rnd = (S) => { S.rs = (S.rs + 0x6D2B79F5) | 0; let t = Math.imul(S.rs ^ (S.rs >>> 15), 1 | S.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const uitL = (S, l) => l[Math.floor(rnd(S) * l.length)], weeg = (S, l) => { let s = 0; for (const x of l) s += x[1]; let r = rnd(S) * s; for (const x of l) if ((r -= x[1]) <= 0) return x[0]; return l[0]?.[0]; };
/* ---------- de wereld ---------- */
// soort grond: [soort, lengte van, tot, hoogte van, tot, hoe vaak]
const GROND = {
  polder: [['gras', 900, 2200, 0, 8, 4], ['water', 300, 900, 0, 0, 2], ['dorp', 500, 1100, 0, 4, 2], ['weg', 700, 1300, 0, 0, 1.5], ['bos', 500, 1300, 0, 14, 2]],
  eiland: [['water', 1800, 4200, 0, 0, 4], ['strand', 500, 1000, 0, 10, 2], ['bos', 500, 1100, 10, 60, 2], ['dorp', 400, 800, 0, 8, 1]],
  stad: [['stad', 900, 2200, 0, 0, 4], ['weg', 700, 1400, 0, 0, 2], ['gras', 500, 1000, 0, 8, 2], ['water', 400, 800, 0, 0, 1]],
  bergen: [['berg', 1500, 3200, 300, 760, 4], ['gras', 700, 1500, 20, 70, 2], ['water', 500, 1000, 0, 0, 1.4], ['bos', 600, 1400, 20, 120, 2]],
  woestijn: [['zand', 1200, 3000, 10, 50, 4], ['berg', 700, 1500, 160, 380, 2], ['weg', 900, 1800, 0, 0, 1.6], ['dorp', 300, 700, 0, 4, .8]],
  sneeuw: [['sneeuw', 1000, 2400, 10, 50, 3], ['berg', 1200, 2600, 260, 640, 3], ['ijsmeer', 600, 1300, 0, 0, 1.6], ['bos', 600, 1400, 10, 90, 2]]
};
export const ZACHT = { gras: 'veld', zand: 'veld', strand: 'veld', sneeuw: 'veld', ijsmeer: 'veld', weg: 'weg', water: 'water' };   // hier kun je een noodlanding maken
export const EINDELOOS = (o) => o.soort === 'eind' || o.soort === 'over';
export const legs = (o) => (EINDELOOS(o) ? 1e9 : o.du >= 10 ? 3 : o.du >= 6 ? 2 : 1);
export class Wereld {
  constructor(o) { this.o = o; this.P = vlieg(o.v); this.h_ = []; this.s_ = []; this.w_ = []; this.n = legs(o); }
  thema(i) { const o = this.o; if (!i) return 'polder'; if (i === this.n) return o.doel; const l = o.velden?.length ? o.velden : ['polder']; return l[Math.floor(hash(o.seed, i, 7) * l.length)]; }
  baan(i) { const l = this.P.len; return (i === this.n || EINDELOOS(this.o)) && this.thema(i) === 'eiland' ? 1650 + l * 1.6 : 2000 + l * 2; }
  haven(i) { while (this.h_.length <= i) { const n = this.h_.length, v = n ? this.h_[n - 1] : null, sec = this.o.soort === 'over' ? 105 : this.o.soort === 'eind' ? 135 : this.o.soort === 'les' ? 95 : this.o.du * 60 / this.n - 18; this.h_.push({ i: n, x: v ? v.x + Math.round(this.P.vc * sec) : 0, L: this.baan(n), th: this.thema(n) }); } return this.h_[i]; }
  bij(x) { let i = 0; while (i < this.n && x > this.haven(i).x + this.haven(i).L + 1500) i++; return this.haven(i); }   // het eerstvolgende vliegveld
  /* stukken grond tussen vliegveld i en i + 1 */
  stukken(i) {
    if (this.s_[i]) return this.s_[i]; const A = this.haven(i), B = i < this.n ? this.haven(i + 1) : { x: A.x + 26000, L: 0, th: A.th }, l = [], van = A.x + A.L + 1500, tot = B.x - 2600; let x = van, n = 0;
    while (x < tot) { const th = x < (van + tot) / 2 ? A.th : B.th, G_ = GROND[th]; let s = 0; for (const g of G_) s += g[5]; let r = hash(this.o.seed, i * 1000 + n, 1) * s, g = G_[0]; for (const q of G_) if ((r -= q[5]) <= 0) { g = q; break; } if (l.length && l[l.length - 1].k === g[0]) g = G_[(G_.indexOf(g) + 1) % G_.length]; const L = Math.min(tot - x, g[1] + (g[2] - g[1]) * hash(this.o.seed, i * 1000 + n, 2)), a = g[3] + (g[4] - g[3]) * hash(this.o.seed, i * 1000 + n, 3); l.push({ k: g[0], x, L, a: a * Math.min(1, L / g[1]) * (this.o.soort === 'les' ? .3 : 1), th, n: i * 1000 + n }); x += L; n++; }
    return (this.s_[i] = l);
  }
  legVan(x) { let i = 0; while (i < this.n && x > this.haven(i + 1).x - 2600) i++; return i; }
  stuk(x) { const i = this.legVan(x), A = this.haven(i); if (x < A.x + A.L + 1500 && x > A.x - 2600) return x >= A.x - 40 && x <= A.x + A.L ? { k: 'baan', x: A.x, L: A.L, a: 0, th: A.th, h: A } : { k: 'gras', x: A.x - 2600, L: A.L + 4100, a: 0, th: A.th, vlak: 1, h: A }; if (x < A.x) return { k: 'gras', x: -1e5, L: 1e5, a: 0, th: 'polder', vlak: 1 }; const l = this.stukken(i); let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m].x <= x) a = m; else b = m - 1; } return l[a] || { k: 'gras', x, L: 1, a: 0, th: A.th }; }
  hoogte(x, st) { const s = st || this.stuk(x); if (!s.a) return s.k === 'stad' ? 0 : 0; const p = G((x - s.x) / s.L, 0, 1), b = Math.sin(p * Math.PI); return s.a * (s.k === 'berg' ? b ** 1.3 * (.78 + .22 * Math.sin(p * 17 + s.n)) + .06 * b * Math.sin(p * 61 + s.n) : b * (.75 + .25 * Math.sin(p * 9 + s.n))); }
  /* gebouwen in een stad: vaste blokken van 90 breed */
  gebouw(s, j) { const h = hash(this.o.seed, s.n, 50 + j); return h < .16 ? 0 : 50 + 210 * h * hash(this.o.seed, s.n, 90 + j) + (h > .93 ? 90 : 0); }
  top(x) { const s = this.stuk(x); let h = this.hoogte(x, s); if (s.k === 'stad') { const j = Math.floor((x - s.x) / 90); h += this.gebouw(s, j); } else if (s.k === 'bos') h += 26; else if (s.k === 'dorp') h += 30; return h; }
  /* weer: vlakken in de lucht waar je doorheen, overheen of onderdoor kunt */
  weer(i) {
    if (this.w_[i]) return this.w_[i]; const o = this.o, l = []; if (i < this.n && o.soort !== 'les') { const A = this.haven(i), B = this.haven(i + 1), van = A.x + A.L + 3200, tot = B.x - 4200, veel = [.5, 1, 1.5][o.pr] * (o.mo === 'chaos' ? 1.3 : 1) + (o.soort === 'over' ? Math.min(1, i * .12) : 0), n = Math.max(o.pr ? 1 : 0, Math.round((tot - van) / 9500 * veel)); let x = van; const vak = (tot - van) / Math.max(1, n);
      for (let j = 0; j < n; j++) { const r = (c) => hash(o.seed, i * 100 + j, 200 + c), koud = [A.th, B.th][x > (van + tot) / 2 ? 1 : 0] === 'sneeuw', k = r(0) < .4 ? 'storm' : r(0) < (koud ? .85 : .6) ? 'ijs' : 'wind', L = 1700 + r(1) * Math.min(2600, vak * .5), laag = r(2) < .45, y0 = k === 'storm' ? (laag ? 260 + r(3) * 200 : 900 + r(3) * 300) : 700 + r(3) * 500, H_ = k === 'storm' ? 620 + r(4) * 350 : 480 + r(4) * 300; l.push({ k, x: x + r(5) * Math.max(0, vak - L), L, y: y0, H: H_, s: k === 'wind' ? (r(6) < .6 ? -1 : 1) * (28 + r(7) * 26) : 1, n: j }); x += vak; }
      if (hash(o.seed, i, 300) < .3) l.push({ k: 'mist', x: B.x - 5200, L: 5200 + B.L, y: -50, H: 330, s: 1, n: 99 }); }
    return (this.w_[i] = l);
  }
  cel(x, y) { const i = this.legVan(x); return this.weer(i).find((c) => x > c.x && x < c.x + c.L && y > c.y && y < c.y + c.H) || null; }
}
/* ---------- beginnen ---------- */
const PTYPE = ['gewoon', 'gezin', 'zaken', 'bang', 'vip', 'school', 'oma'];
export function nieuw(o, wie) {
  const P = vlieg(o.v), S = { v: 1, o, t: 0, x: 60, y: 0, vx: 0, vy: 0, th: 0, thr: 0, fl: 0, gr: 1, gw: 1, z: 0, vz: 0, grond: 1, brand: 1, romp: 100, e: Array(P.mot).fill(100), ijs: 0, pr: [], tape: [], nid: 1, pas: [], wc: -1, temp: 0, riem: 0, omr: 0, obs: [], leg: 0, legT: 0, fase: 'vlucht', op: 1, ev: [], eid: 0, rs: o.seed | 0, crew: {}, pil: wie, wil: '', wilT: 0, np: 16, no: 9, inv: { ...o.inv }, gebr: {}, bd: {}, bk: {}, klaar: [], rk: 0, uitg: 0, mee: null, tik: null, land: [], fix: 0, gaf: 0, bij: {}, gek: null, gast: 0, apy: 0, ap: 0, glij: 0, stil: 0, dem: 0, g: 1, max: 0, plafond: 0 };
  const extra = (o.up?.[5] || 0); if (o.la === 'pax') { S.inv.eten = (S.inv.eten || 0) + extra * 3; S.inv.drink = (S.inv.drink || 0) + extra * 3; instappen(S); } return S;
}
function instappen(S) { const P = vlieg(S.o.v), n = Math.max(1, Math.round(P.st * G(.4 + (S.o.rep - 1) / 4 * .65, .4, 1))); S.pas = Array.from({ length: n }, (_, i) => { const t = P.st < 3 ? uitL(S, ['gewoon', 'bang', 'oma']) : P.id === 'speer' && rnd(S) < .5 ? 'vip' : uitL(S, PTYPE); return { i, t, tv: 70 + (S.o.up?.[4] || 0) * 4, an: t === 'bang' ? 18 : 4, w: null, ws: 0, n: 7 + rnd(S) * 26, srv: null, wc: 0, p: Math.floor(rnd(S) * 9999) }; }); }
export const heeft = (S, k) => S.pr.some((p) => p.k === k);
export const zeg = (S, k, ...d) => { S.ev.push([++S.eid, k, ...d]); if (S.ev.length > 24) S.ev.shift(); };
const punt = (S, pid, n) => { if (pid) S.bij[pid] = (S.bij[pid] || 0) + n; };
export const hoogte = (S, W) => S.y - W.hoogte(S.x);
export const schaal = (S) => { const P = vlieg(S.o.v); return { kmh: Math.round(Math.hypot(S.vx, S.vy) / P.vc * P.kmh), m: Math.max(0, Math.round(S.y * .5 + (S.y / 1500) ** 2 * (P.m - 750 > 0 ? P.m - 750 : 100))), kn: Math.round(S.vy / P.vc * P.kmh / 3.6 * 10) / 10 }; };
export const vsNu = (S) => { const P = vlieg(S.o.v), w = S.o.la === 'vracht' ? (P.laad ? 1.06 : 1.12) : S.o.la === 'leeg' ? .92 : 1; return Math.sqrt(GR * w / kk(S, P) / (.28 + .07 * S.fl)); };
const kk = (S, P) => GR / (.28 * P.vs * P.vs) * (1 - S.ijs * .4) * (1 + (S.o.up?.[1] || 0) * .035);
const vrijM = (S) => { const l = S.e.map((h, i) => i).filter((i) => S.e[i] > 0); return l.length ? uitL(S, l) : -1; };
/* ---------- problemen ---------- */
export const DEELVAN = { motor: 'motor', brand: 'blus', lek: 'plak', wiel: 'olie', stroom: 'zeker', raam: 'raam', ijs: 'dooi', stuur: 'olie', lading: 'band', keuken: 'blus', ziek: 'kit', ruzie: '', huisdier: '', geit: '' };
export const KLUS = { motor: 'volgorde', brand: 'blussen', lek: 'plakken', wiel: 'pompen', stroom: 'draden', raam: 'poetsen', ijs: 'poetsen', stuur: 'buizen', lading: 'blokken', keuken: 'blussen', ziek: 'hart', ruzie: 'praten', huisdier: 'zoeken', geit: 'zoeken' };
export function probleem(S, k, o = {}) {
  const P = vlieg(S.o.v); if (S.pr.length > 7 || (k !== 'motor' && k !== 'brand' && heeft(S, k))) return null; let e = -1; if (k === 'motor' || k === 'brand') { e = o.e ?? vrijM(S); if (e < 0 || S.pr.some((p) => p.e === e)) return null; S.e[e] = 0; }
  const pl = { motor: 0, brand: 0, lek: .02, wiel: .06, stroom: .33, raam: -.05 - rnd(S) * .1, ijs: .1, stuur: -.38, lading: -.12, keuken: -.27, ziek: .1, ruzie: 0, huisdier: -.1, geit: .05 }[k] || 0; const p = { id: S.nid++, k, e, at: S.t, pl, wie: '', z: Math.floor(rnd(S) * 1e6) };
  if (k === 'ziek' || k === 'ruzie') { if (!S.pas.length) return null; p.i = Math.floor(rnd(S) * S.pas.length); } S.pr.push(p); zeg(S, 'stuk', k, p.id); return p;
}
function kiesProbleem(S, W) {
  const o = S.o, echt = o.mo === 'echt', ch = o.mo === 'chaos', n = S.pas.length, l = [['motor', S.e.some((x) => x > 0) ? (S.e.length > 1 ? 9 : 6) : 0], ['brand', S.e.length > 1 || ch ? 4 : 1.5], ['lek', 6], ['wiel', S.gr < .1 && !S.gw ? 3.5 : 0], ['stroom', 6], ['raam', n ? 5 : 2], ['stuur', 5], ['lading', o.la === 'vracht' ? 10 : echt ? 2 : 1], ['keuken', n > 2 ? 4 : 0], ['ziek', n ? 4 : 0], ['ruzie', n > 1 ? 4 : 0], ['huisdier', n > 1 ? 4 : 0]];
  if (o.xc && S.o.mo === 'chaos') { l.push(['geit', n ? 7 : 3]); if (!S.gek) for (const g of ['omkeer', 'disco', 'zweef', 'krimp', 'traag', 'spiegel']) l.push(['x:' + g, 3.4]); } const v = l.filter((x) => x[1] > 0 && (x[0] === 'motor' || x[0] === 'brand' || !heeft(S, x[0]))); if (!v.length) return; const k = weeg(S, v);
  if (k.startsWith('x:')) { S.gek = { k: k.slice(2), tot: S.t + (k === 'x:zweef' ? 9 : k === 'x:krimp' ? 20 : 14) }; zeg(S, 'gek', S.gek.k); } else probleem(S, k);
}
const wacht = (S) => { const o = S.o; let w = [36, 23, 14][o.pr]; if (o.mo === 'chaos') w *= .62; if (o.soort === 'over') w *= .93 ** S.leg; else w *= Math.max(.6, 1 - S.legT / 400); return w * (.7 + rnd(S) * .6); };
export function herstel(S, id, pid) {
  const i = S.pr.findIndex((p) => p.id === id); if (i < 0) return null; const p = S.pr[i]; S.pr.splice(i, 1); if (p.e >= 0) S.e[p.e] = Math.max(S.e[p.e], 85); if (p.k === 'ijs') S.ijs = 0; if (p.k === 'ziek' && S.pas[p.i]) { S.pas[p.i].an = 0; S.pas[p.i].tv = Math.min(100, S.pas[p.i].tv + 10); } if (p.k === 'ruzie' || p.k === 'huisdier') for (const q of S.pas) q.tv = Math.min(100, q.tv + 4); S.fix++; punt(S, pid, 3); return p;
}
/* ---------- passagiers ---------- */
export const WENS = { eten: 'eten', drink: 'drink', wc: '', deken: 'deken', warm: '', koud: '', muziek: '', film: '', wifi: '', praat: '', zak: 'zak' };
function wens(S, p) {
  const st = S.o.up?.[4] || 0, big = vlieg(S.o.v).st >= 6, l = [['eten', p.t === 'school' ? 5 : 4], ['drink', 4], ['wc', big ? 3 : 0], ['deken', p.t === 'oma' ? 4 : 1.5], ['praat', p.an > 30 ? 6 : p.t === 'bang' ? 4 : .4], ['zak', p.an > 45 ? 6 : 0], ['warm', S.temp < 0 ? 4 : .8], ['koud', S.temp > 0 ? 4 : .8], ['muziek', st > 0 ? 2 : .5], ['film', st > 1 ? (p.t === 'gezin' || p.t === 'school' ? 4 : 2) : .2], ['wifi', st > 2 ? (p.t === 'zaken' || p.t === 'vip' ? 5 : 1.5) : p.t === 'zaken' ? .5 : .1]].filter((x) => x[1] > 0); return weeg(S, l);
}
const kanScherm = (S, k) => (S.o.up?.[4] || 0) >= { muziek: 1, film: 2, wifi: 3 }[k] && !heeft(S, 'stroom');
function klaarPas(S, p, pid) { const w = p.w, haast = S.t - p.ws < 14; p.w = null; p.n = S.t + (22 + rnd(S) * 26) * [1.35, 1, .72][S.o.gv]; if (['muziek', 'film', 'wifi'].includes(w) && !kanScherm(S, w)) { p.tv = Math.max(0, p.tv - 2); zeg(S, 'niet', p.i, w); punt(S, pid, .3); return; } p.tv = Math.min(100, p.tv + (haast ? 11 : 7) + (p.t === 'vip' ? 3 : 0)); if (w === 'praat') p.an = Math.max(0, p.an - 35); if (w === 'zak') p.an = Math.max(0, p.an - 25); S.gaf++; punt(S, pid, 1); zeg(S, 'blij', p.i, w); }
function passagiers(S, W, dt) {
  const sg = [.6, 1, 1.7][S.o.gv], dev = Math.max(0, Math.abs(S.g - 1) - .28), raam = heeft(S, 'raam') && S.y > 900, vuur = S.pr.some((p) => p.k === 'brand' || p.k === 'keuken'), donker = heeft(S, 'stroom'), geit = heeft(S, 'geit'), dier = heeft(S, 'huisdier'), ruzie = heeft(S, 'ruzie'), eng = (raam ? 1.2 : 0) + (vuur ? .9 : 0) + (donker ? .35 : 0) + (S.gek?.k === 'zweef' ? .3 : 0) + (S.e.every((x) => x <= 0) ? 1.6 : 0); S.omr = Math.max(0, S.omr - dt); let wcV = false;
  for (const p of S.pas) {
    const m = sg * (p.t === 'bang' ? 1.5 : p.t === 'oma' ? .7 : 1) * (S.riem ? .5 : 1); p.an = G(p.an + (dev * 9 * m + eng * m - 1.3) * dt, 0, 100); if (p.an > 55) p.tv -= (p.an - 55) * .022 * dt * sg; if (S.riem && S.t - S.riem > 30) p.tv -= .12 * dt; if (geit) p.tv -= .25 * dt; if (dier || ruzie) p.tv -= .14 * dt * sg;
    if (p.wc) { wcV = true; p.wc -= dt; if (p.wc <= 0) { p.wc = 0; klaarPas(S, p, p.wp); } }
    if (p.srv) { p.srv.t -= dt; if (p.srv.t <= 0) { const w = p.srv.pid; p.srv = null; if (p.w === 'wc') { p.wc = 6; p.wp = w; } else if (p.w) klaarPas(S, p, w); } }
    if (!p.w && !p.wc && S.t > p.n && !S.grond && S.o.soort !== 'les') { p.w = wens(S, p); p.ws = S.t; zeg(S, 'wens', p.i, p.w); } else if (p.w && !p.srv && !p.wc) { const w = S.t - p.ws; if (w > 24) p.tv -= .5 * sg * dt; if (w > 55) { p.w = null; p.n = S.t + 15; p.tv -= 7; zeg(S, 'boos', p.i); } }
    p.tv = G(p.tv, 0, 100);
  }
  if (S.gemT === undefined || S.t - S.gemT > .5) { S.gemT = S.t; S.gem = S.pas.length ? Math.round(S.pas.reduce((a, p) => a + p.tv, 0) / S.pas.length) : 0; } S.wc = wcV ? 1 : -1;
}
/* ---------- wat er in de lucht rondvliegt ---------- */
export const DING = { vogels: [34, -20], ballon: [46, 0], drone: [16, -40], lijn: [40, -150], koe: [34, 0], ufo: [44, 0], piano: [32, 0], kaas: [90, 0], eend: [80, 40], kip: [40, -30] };
function dingen(S, W, dt) {
  S.no -= dt; if (S.no <= 0) { const o = S.o, laag = S.y < 520; S.no = [20, 13, 8.5][o.pr] * (o.mo === 'chaos' ? .7 : 1) * (.6 + rnd(S) * .8); if (o.soort !== 'les' && !S.grond && S.y > 90) { const l = [['vogels', laag ? 5 : 1.5], ['ballon', S.y < 1300 ? 2 : .3], ['drone', laag ? 3 : .4], ['lijn', laag ? .4 : 2.4]]; if (o.xc && o.mo === 'chaos') l.push(['koe', 3], ['ufo', 2], ['piano', 2.4], ['kaas', 2.4], ['eend', 2], ['kip', 2.4]); const k = weeg(S, l), D = DING[k]; S.obs.push({ id: S.nid++, k, x: S.x + 2100 + rnd(S) * 500 + (k === 'lijn' ? 900 : 0), y: Math.max(W.top(S.x + 2300) + 60, S.y + S.vy * 5 + (rnd(S) - .5) * 300 + (k === 'piano' || k === 'koe' ? 420 : 0)), vx: D[1], vy: k === 'piano' ? -46 : k === 'koe' ? -26 : 0, z: Math.floor(rnd(S) * 999) }); if (S.obs.length > 9) S.obs.shift(); } }
  const P = vlieg(S.o.v), kr = S.gek?.k === 'krimp' ? .45 : 1, a = P.len * .47 * kr, b = P.hg * .55 * kr; S.kaas = 0; S.trek = 0;
  for (let i = S.obs.length - 1; i >= 0; i--) {
    const q = S.obs[i]; if (q.k === 'lijn') q.y += Math.sin(S.t * .5 + q.z) * 6 * dt; else if (q.k !== 'piano' && q.k !== 'koe') q.y += Math.sin(S.t * 1.7 + q.z) * 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const dx = q.x - S.x, dy = q.y - S.y - P.hg * .5; if (dx < -1500 || q.y < W.hoogte(q.x) - 40) { S.obs.splice(i, 1); continue; } if (S.grond) continue;
    if (q.k === 'ufo' && Math.abs(dx) < 330 && dy > 0 && dy < 620) { S.trek = 1; if (!q.r) { q.r = 1; zeg(S, 'straal'); } continue; } if (q.k === 'kaas') { if ((dx / (a + 90)) ** 2 + (dy / (b + 60)) ** 2 < 1) { S.kaas = 1; if (!q.r) { q.r = 1; zeg(S, 'raak', 'kaas'); } } continue; }
    const r = DING[q.k][0]; if ((dx / (a + r)) ** 2 + (dy / (b + r)) ** 2 < 1) { S.obs.splice(i, 1); raak(S, q); } else if (!q.w && Math.abs(dx) < 260 && Math.abs(dy) < r + b + 60) { q.w = 1; zeg(S, 'net', q.k); }
  }
}
function raak(S, q) { zeg(S, 'raak', q.k); const s = S.o.mo === 'echt' ? 1.25 : 1, d = { vogels: 7, ballon: 14, drone: 8, lijn: 30, koe: 14, piano: 22, eend: 6, kip: 5 }[q.k] || 8; S.romp -= d * s; for (const p of S.pas) p.an = Math.min(100, p.an + 24); if (q.k === 'vogels' || q.k === 'kip') { if (rnd(S) < .65) probleem(S, 'motor'); } else if (q.k === 'drone' || q.k === 'koe') { if (rnd(S) < .6) probleem(S, uitL(S, ['raam', 'stuur', 'lek'])); } else if (q.k === 'eend') { S.vy += 60; } else probleem(S, uitL(S, ['raam', 'lek', 'motor'])); if (S.romp <= 0) crash(S, q.k); }
export function crash(S, w) { if (S.fase === 'crash') return; S.fase = 'crash'; S.romp = 0; S.dem = S.t; S.ap = 0; zeg(S, 'crash', w); }
/* ---------- landen ---------- */
function raakGrond(S, W, st) {
  const P = vlieg(S.o.v), h = W.hoogte(S.x, st), sink = Math.max(0, -S.vy), wiel = S.gr > .9, tol = 1 + .16 * (S.o.up?.[2] || 0), s = sink / tol, simpel = S.o.mo !== 'echt'; let k = st.k === 'baan' ? 'baan' : ZACHT[st.k] || '', d = 0; if (k === 'water' && P.drijf) k = 'drijf';
  if (!k || W.top(S.x) - h > 40) { S.y = h; return crash(S, st.k); }
  if (k === 'baan' || k === 'drijf') { if (wiel || k === 'drijf') { d = s < 21 ? 0 : (s - 21) * 1.25; if (S.th < -.13) d += simpel ? 8 : 24; if (s > (simpel ? 86 : 66)) d = 200; } else { d = 34 + Math.max(0, s - 12) * 1.5; if (s > 46) d = 200; } }
  else if (k === 'water') { d = (wiel ? 48 : 26) + Math.max(0, s - 11) * 1.7; if (s > 42) d = 200; } else { d = (wiel ? (k === 'weg' ? 3 : 10) : 30) + Math.max(0, s - 17) * 1.7; if (s > 56) d = 200; }
  if (S.x < W.haven(S.leg).x + W.haven(S.leg).L && S.tik === null && S.legT < 25 && k === 'baan') { S.y = h; S.vy = 0; S.grond = 1; S.onder = 'baan'; return; }   // nog even doorrijden bij het opstijgen
  if (S.o.soort === 'les') d = Math.min(d, 12); S.romp -= d; S.y = h; if (S.romp <= 0) return crash(S, 'hard');
  if (!S.tik || S.t - S.tik.t > 14) { const H_ = st.h, m = H_ ? H_.x + H_.L * .24 : 0; S.tik = { t: S.t, vy: sink, k, mid: k === 'baan' ? G(1 - Math.max(0, Math.abs(S.x - m) - 130) / (H_.L * .5), 0, 1) * (S.o.mo === 'echt' ? G(1.15 - Math.abs(S.z) / 60, 0, 1) : 1) : 0, i: H_?.i ?? -1, wiel: wiel ? 1 : 0, glij: S.e.every((x) => x <= 0) || S.brand <= 0 ? 1 : 0 }; } else S.tik.vy = Math.max(S.tik.vy, sink);
  zeg(S, 'land', Math.round(sink), k); for (const p of S.pas) p.an = Math.min(100, p.an + Math.max(0, sink - 16) * 1.1);
  if (sink > 27 && wiel && k !== 'water') { S.vy = sink * .36; S.y += 1; } else { S.grond = 1; S.vy = 0; S.onder = k; }
}
function gestopt(S, W) {
  const T = S.tik; if (!T) { return; } const nood = !(T.k === 'baan'), l = { vy: Math.round(T.vy * 10) / 10, mid: Math.round(T.mid * 100) / 100, nood: nood ? 1 : 0, romp: Math.round(S.romp), sec: Math.round(S.legT), tv: S.gem || 0, n: S.pas.length, tijd: Math.round(G(1.6 - S.legT / (W.o.soort === 'over' ? 150 : W.o.soort === 'eind' ? 185 : W.o.du * 60 / W.n * 1.35) * .75, 0, 1) * 100) / 100, k: T.k, i: T.i, wiel: T.wiel }; S.land.push(l); if (T.glij) S.glij = 1; punt(S, S.pil, 2 + (nood ? 2 : G(5 - T.vy / 9, 0, 5))); S.tik = null; S.pr = S.pr.filter((p) => !['brand', 'keuken', 'huisdier', 'ruzie', 'geit'].includes(p.k)); for (let i = 0; i < S.e.length; i++) if (S.e[i] <= 0 && !S.pr.some((p) => p.e === i)) S.pr.push({ id: S.nid++, k: 'motor', e: i, at: S.t, pl: 0, wie: '', z: 5 });
  S.gek = null; S.obs = []; S.mee = null; for (const k of S.klaar) S.inv[k] = (S.inv[k] || 0) + 1; S.ophaal = S.klaar; S.klaar = []; if (EINDELOOS(S.o)) S.fase = 'stop'; else if (nood || T.i >= W.n) S.fase = 'klaar'; else S.fase = 'stop'; S.stopT = S.t; zeg(S, S.fase === 'stop' ? 'stop' : 'klaar', nood ? 1 : 0);
}
/* ---------- één stapje ---------- */
export function stap(S, W, inp, dt = DT) {
  if (S.fase !== 'vlucht') { if (S.fase === 'crash') { S.t += dt; S.vx *= .985; } return; } const o = S.o, P = W.P, echt = o.mo === 'echt', simpel = o.mo !== 'echt', ch = o.mo === 'chaos'; S.t += dt; if (!S.grond || S.vx > 5) S.legT += dt; S.dem = 0;
  let p = G(inp.p || 0, -1, 1); if (S.gek && S.t > S.gek.tot) { S.gek = null; zeg(S, 'gekuit'); } if (S.gek?.k === 'omkeer') p = -p; S.thr = G(S.thr + (inp.g || 0) * .62 * dt, 0, 1); const h0 = W.hoogte(S.x), agl = S.y - h0, cel = S.grond ? null : W.cel(S.x, S.y); S.cel = cel?.k || '';
  // de copiloot (of het vliegtuig zelf, als je niet in Realistisch vliegt) regelt de kleppen; in Chaos ook de wielen
  const doel = W.bij(S.x), af = doel.x - S.x; if (simpel || o.co) { S.fl = agl < 420 && af < 5200 && af > -doel.L && S.leg < 1e8 && !(S.grond && S.vx < 5) && S.x > W.haven(doel.i ? doel.i - 1 : 0).x + 4000 ? (Math.hypot(S.vx, S.vy) < P.vs * 1.75 ? 2 : 1) : S.grond || agl < 160 ? 1 : 0; if (ch || o.co) { const wil = agl < 330 && (af < 3600 || S.x < W.haven(S.leg).x + W.haven(S.leg).L) ? 1 : 0; if (wil !== S.gw && !S.grond) { S.gw = wil; if (o.co) zeg(S, 'co', wil ? 'wielin' : 'wieluit'); } } }
  if (!heeft(S, 'wiel')) S.gr = G(S.gr + (S.gw ? 1 : -1) * dt / 2.2, 0, 1); if (S.grond) S.gr = S.onder && S.onder !== 'baan' ? S.gr : 1;
  // wind en onrust
  const T = S.t, sd = o.seed % 97, on = (echt ? .55 : ch ? .5 : .32) * [.7, 1, 1.35][o.pr] * (o.soort === 'les' ? .25 : 1) + (cel?.k === 'storm' ? 1.5 : cel?.k === 'wind' ? .5 : 0) + (S.gek?.k === 'zweef' ? .4 : 0), wx = Math.sin(sd) * (echt ? 20 : 11) + (cel?.k === 'wind' ? cel.s : 0) + on * 7 * Math.sin(T * .9 + sd), wy = on * 17 * (Math.sin(1.9 * T + sd) + .6 * Math.sin(3.7 * T) + .8 * Math.sin(.6 * T + 2)) / 2.1 * G(agl / 90, .1, 1); S.on = on; S.wx = Math.round(wx);
  // motoren en brandstof
  let pw = 0; for (const e of S.e) pw += e > 0 ? .5 + e / 200 : 0; pw /= S.e.length; S.pw = pw; if (S.brand <= 0) pw = 0; S.brand = Math.max(0, S.brand - dt * (.22 + .78 * S.thr) * (S.e.some((x) => x > 0) ? 1 : 0) / ((EINDELOOS(o) ? 270 : 95 + 125 * W.n * (o.du >= 10 ? 1.15 : 1)) * P.tank * (1 + (o.up?.[3] || 0) * .16)) - (heeft(S, 'lek') ? dt * .0075 : 0));
  if (S.brand < .15 && !S.w1) { S.w1 = 1; zeg(S, 'brandlaag'); } else if (S.brand > .3) S.w1 = 0; if (S.brand <= 0 && !S.w2) { S.w2 = 1; zeg(S, 'brandop'); } else if (S.brand > 0) S.w2 = 0;
  const w = o.la === 'vracht' ? (P.laad ? 1.06 : 1.12) : o.la === 'leeg' ? .92 : 1, Gr = GR * w * (S.gek?.k === 'zweef' ? .35 : 1), K = kk(S, P), cd = .7 * P.acc / (P.vc * P.vc) * .92, vsN = vsNu(S), st = heeft(S, 'stuur') ? .4 : 1, Tk = P.acc * (1 + (o.up?.[0] || 0) * .07) * S.thr * pw * (S.kaas ? .3 : 1) * G(1 - (S.y - 2300) / 500, 0, 1), traag = S.gek?.k === 'traag' ? .5 : 1; dt *= traag;
  const ax = S.vx - (S.grond ? wx * .3 : wx), ay = S.vy - wy, v = Math.max(1, Math.hypot(ax, ay)), ga = Math.atan2(ay, ax), need = GR * w / (K * v * v) - .07 * S.fl, last = heeft(S, 'lading') ? .07 * Math.sin(T * .7) : 0;
  if (S.grond) {
    const wiel = S.gr > .5 || S.onder === 'drijf', rem = (inp.rem || (simpel && S.thr < .06)) && S.vx > 0 ? 1 : 0, wr = wiel ? (S.onder === 'baan' || !S.onder ? 1.5 : 9) : S.onder === 'water' ? 46 : 34; const flap = cd * v * v * (1 + .35 + .2 * S.fl); S.vx = Math.max(0, S.vx + (Tk - flap - (S.vx > .5 ? wr + rem * (30 + (o.up?.[2] || 0) * 3) : 0)) * dt); S.x += S.vx * dt; S.th += ((p > 0 && S.vx > P.vs * .82 ? .17 : 0) - S.th) * dt * 3; S.y = W.hoogte(S.x); S.g = 1; S.rem = rem; if (echt) { S.vz += ((inp.r || 0) * 34 - S.vz) * dt * 2; S.z += S.vz * G(S.vx / 90, 0, 1) * dt; } else S.z *= 1 - dt;
    const lift = K * v * v * Math.min(.28 + .07 * S.fl, S.th + .07 * S.fl + .02); if (lift > Gr * 1.01 && p > 0 && v > vsN * (simpel ? 1.24 : 1.02)) { S.grond = 0; S.onder = ''; S.tik = null; S.vy = simpel ? 16 : 9; S.y += 1; zeg(S, 'los'); S.apy = S.y; }
    const nu = W.stuk(S.x); if (nu.k !== 'baan') { if (!S.onder || S.onder === 'baan') { S.onder = 'veld'; zeg(S, 'berm'); } const g = ZACHT[nu.k]; if (S.vx > 40) S.romp -= dt * 7; if ((!g && !nu.vlak) || W.top(S.x) - S.y > 40 || (g === 'water' && !P.drijf && S.vx > 90)) return crash(S, nu.k); if (S.romp <= 0) return crash(S, 'hard'); }
    if (S.vx < 3 && (S.tik || nu.k !== 'baan')) { S.vx = 0; S.stil += dt; if (!S.tik) S.tik = { t: S.t, vy: 30, k: 'veld', mid: 0, i: -1, wiel: 1 }; if (S.stil > .8) { S.stil = 0; gestopt(S, W); } } else S.stil = 0; const H_ = W.haven(S.leg); if (S.tik && S.tik.i > S.leg) S.leg = S.tik.i; void H_;
  } else {
    const hulp = simpel || S.ap; let vyd = 0;
    if (hulp) { if (S.ap && !p) vyd = G((S.apy - S.y) * .35, -34, 34); else vyd = p > 0 ? p * .29 * P.vc : p * .36 * P.vc; if (p) S.apy = S.y; else if (!S.ap && simpel) vyd = G((S.apy - S.y) * .3, -26, 26);
      if (v < vsN * 1.12) vyd = Math.min(vyd, -(vsN * 1.12 - v) * 2.2); if (v < vsN * 1.1 && agl > 40 && !S.w3) { S.w3 = 1; zeg(S, 'traag'); } else if (v > vsN * 1.35) S.w3 = 0;
      const bod = W.stuk(S.x); if (simpel && agl < 150 && p <= 0 && (bod.k === 'baan' || bod.vlak || ZACHT[bod.k])) vyd = Math.max(vyd, -((ch ? 13 : 18) + agl * .42));   // vlak boven de grond vangt het vliegtuig zichzelf een beetje op
      const tt = Math.min(Math.asin(G(vyd / v, -.5, .42)) + G(need, -.12, .25) + (vyd - S.vy) / v * .45, ga + .235 - .07 * S.fl * .3); S.th += G(tt - S.th, -1.5 * st * dt, 1.5 * st * dt); }
    else { S.th += p * .62 * st * dt + (ga + need - S.th) * .16 * dt; S.th = G(S.th, -.7, .75); if (v < vsN * 1.08 && agl > 40 && !S.w3) { S.w3 = 1; zeg(S, 'traag'); } else if (v > vsN * 1.3) S.w3 = 0; }
    S.th += last * dt * 1.6; let al = S.th - ga, cl = al + .07 * S.fl; S.over = 0; if (al > .28) { cl = Math.max(.06, .28 + .07 * S.fl - (al - .28) * 2.4); S.over = 1; if (!hulp) S.th -= dt * .5; } if (cl < -.2) cl = -.2; const L = K * v * v * cl * (agl < 45 ? 1 + (1 - agl / 45) * .1 : 1), D = cd * v * v * (1 + .35 * S.gr + .22 * S.fl + S.ijs * .5 + (S.kaas ? 1.4 : 0) + (S.over ? 1 : 0)), c = Math.cos(ga), s = Math.sin(ga);
    S.vx += (Tk * Math.cos(S.th) - D * c - L * s) * dt; S.vy += (Tk * Math.sin(S.th) - D * s + L * c - Gr + (S.trek ? 40 : 0)) * dt; S.vx = Math.max(10, S.vx); S.g += (L / GR / w - S.g) * Math.min(1, dt * 6); S.x += S.vx * dt; S.y += S.vy * dt; if (S.y > S.max) S.max = S.y;
    if (echt) { const zij = Math.sin(T * .11 + sd) * 15 + Math.sin(T * .37) * 7 * on, scheef = S.e.length > 1 ? S.e.reduce((a, e, i) => a + (e > 0 ? 0 : (i % 2 ? 1 : -1)), 0) * 9 * S.thr : 0; S.zw = Math.round(zij); if (S.ap || o.co) { S.vz += (G(-S.z * .7, -26, 26) - S.vz) * dt * 1.6; } else S.vz += ((inp.r || 0) * 46 + zij + scheef - S.vz) * dt * 1.4; S.z = G(S.z + S.vz * dt, -240, 240); } else S.z *= 1 - Math.min(1, dt);
    const bd = W.stuk(S.x), top = W.top(S.x), h1 = W.hoogte(S.x, bd); if (S.y <= h1) raakGrond(S, W, bd); else if (S.y < top - 4) crash(S, bd.k);
    // de laatste landingsbaan voorbij: vanzelf een rondje
    const E = W.n < 1e8 ? W.haven(W.n) : null; if (E && S.x > E.x + E.L + 5200) doorstart(S, W); else if (E && S.x > E.x + E.L + 300 && !S.w4) { S.w4 = 1; zeg(S, 'voorbij'); }
    const gz = doel.x - S.x; if (gz < 5600 && gz > 0 && S.wl !== doel.i) { S.wl = doel.i; zeg(S, 'nader'); } if (o.co && echt) { if (agl < 160 && S.vy < -40 && !S.w5) { S.w5 = 1; zeg(S, 'co', 'hard'); } else if (agl > 260) S.w5 = 0; }
  }
  dt /= traag; if (S.fase !== 'vlucht') return;
  // weer
  if (cel?.k === 'ijs') { S.ijs = Math.min(1, S.ijs + dt * .032); if (S.ijs > .3 && !heeft(S, 'ijs')) probleem(S, 'ijs'); } else if (S.ijs && !heeft(S, 'ijs')) S.ijs = Math.max(0, S.ijs - dt * .03); if (cel?.k === 'storm' && rnd(S) < dt * .055) { S.romp -= 3; zeg(S, 'bliksem'); for (const q of S.pas) q.an = Math.min(100, q.an + 12); if (rnd(S) < .7) probleem(S, uitL(S, ['stroom', 'stroom', 'motor', 'brand'])); }
  // problemen die erger worden
  for (const q of S.pr) { const a = S.t - q.at; if (q.k === 'brand') { if (a > 9) S.romp -= dt * 1.1; if (a > 42) { q.k = 'motor'; S.romp -= 12; zeg(S, 'knal'); } } else if (q.k === 'keuken' && a > 22) S.romp -= dt * .7; else if (q.k === 'raam' && S.y > 900) S.romp -= dt * .16; else if (q.k === 'geit') S.romp -= dt * .1; }
  for (let i = S.tape.length - 1; i >= 0; i--) { const q = S.tape[i]; if (S.t > q.at) { S.tape.splice(i, 1); if (rnd(S) < .62) { zeg(S, 'tapelos', q.k); probleem(S, q.k, { e: q.e >= 0 ? q.e : undefined }); } } }
  if (o.soort !== 'les' && !S.grond) { S.np -= dt; const dicht = af > 0 && af < 2600; if (S.np <= 0) { S.np = wacht(S); if (!(dicht && rnd(S) < .7) && S.pr.length < 2 + (ch ? 2 : 0) + (o.pr > 1 ? 1 : 0)) { kiesProbleem(S, W); if (ch && rnd(S) < .3) kiesProbleem(S, W); } } dingen(S, W, dt); }
  if (S.pas.length) passagiers(S, W, dt); samen(S, W, dt); if (S.wil && S.t - S.wilT > 7) { S.pil = S.wil; S.wil = ''; zeg(S, 'stuur', S.pil); } if (S.romp <= 0) crash(S, 'schade');
}
/* een drone met een pakketje of een tankvliegtuig: ernaast blijven vliegen */
function samen(S, W, dt) {
  const m = S.mee; if (m) { m.t += dt; const wacht_ = m.k === 'tank' ? 5 : 6; if (m.t > wacht_ && !m.er) { m.er = 1; m.y = S.y + 90; m.t0 = m.t; zeg(S, 'er', m.k); } if (m.er) { const d = S.y + vlieg(S.o.v).hg - m.y; m.y += (G(-d * -.1, -18, 18) + Math.sin(m.t * .9) * 13) * dt; m.y = Math.max(m.y, W.hoogte(S.x) + 170); m.raak = Math.abs(d) < BOX ? 1 : 0; m.p = G(m.p + (m.raak ? dt / (m.k === 'tank' ? 6 : 3.5) : -dt * .06), 0, 1); if (m.p >= 1) { if (m.k === 'tank') { S.brand = 1; } else { S.inv[m.d] = (S.inv[m.d] || 0) + 1; } zeg(S, 'gelukt', m.k, m.d || ''); S.mee = null; } else if (m.t - m.t0 > 55) { zeg(S, 'gemist', m.k); S.mee = null; } } if (S.mee && S.grond) S.mee = null; }
  else if (S.o.soort === 'eind' && S.brand < .42 && !S.grond && S.y > 350) { S.mee = { k: 'tank', t: 0, p: 0, y: 0 }; zeg(S, 'tank'); }
}
export function doorstart(S, W) { const E = W.haven(W.n < 1e8 ? W.n : W.bij(S.x).i); S.x = E.x - 5600; S.y = Math.max(480, W.top(S.x) + 200); S.vy = 0; S.vx = Math.max(S.vx, W.P.vs * 1.5); S.th = .05; S.apy = S.y; S.legT += 14; S.brand = Math.max(0, S.brand - .05); S.w4 = 0; S.wl = -1; S.obs = []; S.z = S.o.mo === 'echt' ? (rnd(S) - .5) * 120 : 0; zeg(S, 'rondje'); }
/* ---------- wat de mensen aan boord doen ---------- */
const munt = (S) => S.o.munt - S.uitg - S.rk;
export const repPrijs = (S) => { const v = vlieg(S.o.v); return Math.round((100 - S.romp) / 100 * 16 * v.bet + S.pr.length * 4 * v.bet); };
export function doe(S, W, pid, m) {
  const c = S.crew[pid]; if (!c) return; const pil = S.pil === pid, a = m.a;
  if (a === 'verder' && S.fase === 'stop') { if (S.pr.some((p) => p.e >= 0) && S.e.every((x) => x <= 0)) return; const l = S.land[S.land.length - 1], i = l.i >= 0 ? l.i : W.bij(S.x).i, H_ = W.haven(i); S.leg = i; S.x = H_.x + 60; S.y = 0; S.vx = S.vy = S.th = S.z = S.vz = 0; S.thr = 0; S.grond = 1; S.onder = ''; S.gr = S.gw = 1; S.legT = 0; S.brand = 1; S.fase = 'vlucht'; S.np = wacht(S) + 8; S.no = 10; S.w4 = 0; S.pr = S.pr.filter((p) => p.k !== 'wiel'); if (S.o.la === 'pax' && EINDELOOS(S.o)) instappen(S); for (const p of S.pas) { p.n = S.t + 10 + p.i * 3; p.w = null; p.srv = null; p.wc = 0; } zeg(S, 'verder'); return; }
  if (S.fase === 'stop') { if (a === 'rep') { const k = repPrijs(S); if (k > munt(S)) return; S.rk += k; S.romp = 100; S.pr = []; S.tape = []; S.ijs = 0; S.e = S.e.map(() => 100); zeg(S, 'gemaakt'); } else if (a === 'bij' && PRIJS[m.k]) { if (munt(S) < PRIJS[m.k] || (S.inv[m.k] || 0) >= 30) return; S.uitg += PRIJS[m.k]; S.bk[m.k] = (S.bk[m.k] || 0) + 1.25; S.inv[m.k] = (S.inv[m.k] || 0) + 1; zeg(S, 'koop', m.k); } else if (a === 'klaar') herstelMet(S, pid, m); else if (a === 'pak' || a === 'los') pakken(S, pid, m); return; }
  if (S.fase !== 'vlucht') return;
  if (pil) { if (a === 'gas') S.thr = G(+m.v || 0, 0, 1); else if (a === 'wiel' && !S.grond) { if (heeft(S, 'wiel')) { zeg(S, 'klem'); return; } S.gw = S.gw ? 0 : 1; zeg(S, 'wielen', S.gw); } else if (a === 'klep') S.fl = G(Math.round(+m.v || 0), 0, 2); else if (a === 'ap') { S.ap = m.v && (S.o.mo !== 'echt' || S.o.co) ? 1 : 0; S.apy = S.y; } else if (a === 'door' && !S.grond && W.bij(S.x).x - S.x < 5000) doorstart(S, W); else if (a === 'geefstuur' && S.crew[m.naar]) { S.pil = m.naar; S.wil = ''; S.ap = 0; zeg(S, 'stuur', m.naar); } else if (a === 'neestuur') S.wil = ''; }
  else if (a === 'wilstuur') { if (!S.wil && !(S.crew[S.pil])) S.pil = pid; else if (!S.wil) { S.wil = pid; S.wilT = S.t; zeg(S, 'wil', pid); } }
  if (a === 'pak' || a === 'los') pakken(S, pid, m); else if (a === 'klaar') herstelMet(S, pid, m);
  else if (a === 'geef') { const p = S.pas[m.i]; if (!p || !p.w || p.srv || p.wc) return; if (p.w === 'warm') { S.temp = Math.min(1, S.temp + 1); klaarPas(S, p, pid); for (const q of S.pas) if (q.w === 'warm') klaarPas(S, q, pid); return; } if (p.w === 'koud') { S.temp = Math.max(-1, S.temp - 1); klaarPas(S, p, pid); for (const q of S.pas) if (q.w === 'koud') klaarPas(S, q, pid); return; } if (p.w === 'wc') { if (S.riem) { zeg(S, 'riemvast', pid); return; } if (S.wc > 0) { zeg(S, 'wcvol', pid); return; } S.wc = 1; } const n = WENS[p.w]; if (n) { if (!(S.inv[n] > 0)) { zeg(S, 'op', pid, n); return; } S.inv[n]--; S.gebr[n] = (S.gebr[n] || 0) + 1; } p.srv = { pid, t: p.w === 'wc' ? .5 : p.w === 'praat' ? 2.4 : 1.4 }; c.x = -1; c.st = p.i; }
  else if (a === 'omr') { if (S.omr > 0) return; S.omr = 24; const goed = m.v === 1 ? S.on < .9 : m.v === 2 ? S.pr.length > 0 || S.on >= .9 : true; for (const p of S.pas) { const g = m.v === 0 ? 20 : goed ? 32 : -6; p.an = G(p.an - g, 0, 100); if (m.v === 1 && goed) p.tv = Math.min(100, p.tv + 3); if (p.w === 'praat') klaarPas(S, p, pid); } zeg(S, 'omroep', pid, m.v, goed ? 1 : 0); punt(S, pid, 1.5); }
  else if (a === 'riem') { S.riem = S.riem ? 0 : S.t; zeg(S, 'riem', S.riem ? 1 : 0); }
  else if (a === 'bestel' && PRIJS[m.k]) { const pr = Math.round(PRIJS[m.k] * (m.nu ? 1.5 : .8)); if (munt(S) < pr) { zeg(S, 'arm', pid); return; } if (m.nu) { if (S.mee || S.grond) return; S.bd[m.k] = (S.bd[m.k] || 0) + 1; S.mee = { k: 'drone', d: m.k, t: 0, p: 0, y: 0 }; } else { if (S.klaar.length > 11) return; S.bk[m.k] = (S.bk[m.k] || 0) + 1; S.klaar.push(m.k); } S.uitg += pr; zeg(S, 'besteld', m.k, m.nu ? 1 : 0); }
}
function pakken(S, pid, m) { const p = S.pr.find((q) => q.id === m.id); if (!p) return; if (m.a === 'los') { if (p.wie === pid) p.wie = ''; return; } if (p.wie && p.wie !== pid && S.crew[p.wie]) return; for (const q of S.pr) if (q.wie === pid) q.wie = ''; p.wie = pid; S.crew[pid].st = -1; S.crew[pid].x = p.pl; }
function herstelMet(S, pid, m) { const p = S.pr.find((q) => q.id === m.id); if (!p || (p.wie && p.wie !== pid && S.crew[p.wie])) return; const d = DEELVAN[p.k], tape = d && !(m.deel && S.inv[d] > 0); if (d && !tape) { S.inv[d]--; S.gebr[d] = (S.gebr[d] || 0) + 1; } herstel(S, p.id, pid); if (tape) S.tape.push({ k: p.k, e: p.e, at: S.t + 26 + rnd(S) * 50 }); zeg(S, 'gefixt', p.k, pid, tape ? 1 : 0); }
/* wie er aan boord zijn; wie weg is laat het stuur los */
export function ploeg(S, ps) { const n = {}; for (const p of ps) n[p.id] = S.crew[p.id] || { n: p.n, k: p.k || 0, x: .3, st: -1 }; S.crew = n; for (const q of S.pr) if (q.wie && !n[q.wie]) q.wie = ''; if (!n[S.pil]) { S.pil = ps[0]?.id || ''; zeg(S, 'stuur', S.pil); } if (S.wil && !n[S.wil]) S.wil = ''; }
export function uitslag(S) { return { v: S.o.v, mo: S.o.mo, xc: S.o.xc && S.o.mo === 'chaos' ? 1 : 0, pr: S.o.pr, la: S.o.la, gv: S.o.gv, soort: S.o.soort, naar: S.o.doel, crash: S.fase === 'crash' ? 1 : 0, sec: Math.round(S.t), land: S.land.map(({ vy, mid, nood, romp, sec, tv, n, tijd }) => ({ vy, mid, nood, romp, sec, tv, n, tijd })), fix: S.fix, gaf: S.gaf, glij: S.glij, romp: Math.max(0, Math.round(S.romp)), op: S.gebr, bd: S.bd, bk: S.bk, rk: S.rk }; }
export const deelVan = (S, pid) => { const l = Object.keys(S.crew), n = l.length, s = l.reduce((a, p) => a + (S.bij[p] || 0), 0); return n < 2 || !s ? 1 : G(.75 + .25 * (S.bij[pid] || 0) / (s / n), .75, 1.25); };
/* een simpele automatische vlieger: voor de demo op de beginpagina, de copiloot en de tests */
export function vanzelf(S, W) {
  const P = W.P, i = Math.min(W.n, S.leg + 1), B = W.haven(i), af = B.x - S.x, simpel = S.o.mo !== 'echt', agl = S.y - W.hoogte(S.x), v = Math.hypot(S.vx, S.vy); let top = 0; for (let d = 200; d < 2200; d += 200) top = Math.max(top, W.top(S.x + d)); if (S.grond) { if (S.tik) return { p: 0, g: -1, rem: 1 }; return { p: S.vx > P.vs * 1.12 ? .8 : 0, g: 1 }; }
  let wil = 1150; for (const c of W.weer(W.legVan(S.x))) if (c.k !== 'mist' && c.k !== 'wind' && c.x < S.x + 2600 && c.x + c.L > S.x) wil = c.y > 700 ? Math.max(top + 160, c.y - 160) : c.y + c.H + 140; const glij = Math.max(0, af + B.L * .16) * .155; wil = Math.max(Math.min(wil, glij + 8), af > 2600 ? top + 130 : -40); if (wil > 1900) wil = 1900;
  const vs = vsNu({ ...S, fl: 0 }), laat = af < 6500, vw = laat ? vs * (af < 2500 ? 1.42 : 1.7) + Math.abs(S.wx || 0) : P.vc, flare = af < 200 && agl < 60; let vy = G((wil - S.y) * .45, -46, 50); if (af < 6500 && wil < S.y) vy = G((wil - S.y) * .6 - S.vx * .155, -52, 10); if (flare) vy = -Math.max(8, agl * .45); for (const q of S.obs) { const dx = q.x - S.x; if (dx > 0 && dx < (q.k === 'lijn' ? 1500 : 900) && Math.abs(q.y - S.y - P.hg * .5) < 170 && agl > 200 && q.k !== 'kaas') vy = q.y > S.y ? -50 : 50; }
  if (S.mee?.er && af > 5000) vy = G((S.mee.y - S.y - P.hg) * .8, -40, 40); const p = simpel ? (vy > 0 ? vy / (.29 * P.vc) : vy / (.36 * P.vc)) : G((Math.asin(G(vy / v, -.5, .4)) + G(GR / (kk(S, P) * v * v) - .07 * S.fl, -.1, .24) - S.th) * 6 + (vy - S.vy) * .01, -1, 1); return { p: Math.abs(p) < .015 ? 0 : G(p, -1, 1), g: flare && agl < 25 ? -1 : G((vw - v) * .06 + (vy > 20 ? .5 : 0), -1, 1), r: G(-S.z * .03 - S.vz * .02, -1, 1), rem: 0 };
}
export const ALLEVELD = VELD.map((v) => v[0]);
