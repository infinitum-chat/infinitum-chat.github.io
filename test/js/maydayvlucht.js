/* Mayday Madness: de vlucht. Alleen rekenen, geen scherm, zodat de host hem kan draaien en een ander hem kan overnemen.
   S = alles wat verandert (gewone JSON, gaat zo naar de anderen); W = de wereld (vliegvelden, grond, weer), die komt bij iedereen hetzelfde uit het zaadje (seed) in S.o. */
import { vlieg, PRIJS, VELD } from './maydayregels.js?v=1.0.4';
import { stroken, duur } from './maydayreis.js?v=1.0.0';
import { plan, bezet, neem, over } from './maydaymaat.js?v=1.0.4';
export const G = (n, a, b) => Math.max(a, Math.min(b, n)), DT = 1 / 60, GR = 55, BOX = 46;
const hash = (a, b = 0, c = 0) => { let h = (a | 0) ^ Math.imul(b | 0, 374761393) ^ Math.imul(c | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const los = hash;
const rnd = (S) => { S.rs = (S.rs + 0x6D2B79F5) | 0; let t = Math.imul(S.rs ^ (S.rs >>> 15), 1 | S.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const uitL = (S, l) => l[Math.floor(rnd(S) * l.length)], weeg = (S, l) => { let s = 0; for (const x of l) s += x[1]; let r = rnd(S) * s; for (const x of l) if ((r -= x[1]) <= 0) return x[0]; return l[0]?.[0]; };
/* ---------- de wereld ---------- */
// soort grond: [soort, lengte van, tot, hoogte van, tot, hoe vaak]
const GROND = {
  polder: [['gras', 900, 2200, 0, 8, 4], ['water', 300, 900, 0, 0, 2], ['dorp', 500, 1100, 0, 4, 2], ['weg', 700, 1300, 0, 0, 1.5], ['bos', 500, 1300, 0, 14, 2]],
  groen: [['gras', 900, 2200, 8, 46, 4], ['bos', 600, 1500, 8, 60, 3], ['dorp', 400, 900, 0, 6, 1.4], ['water', 300, 800, 0, 0, 1.2], ['weg', 700, 1300, 0, 0, 1]],
  heuvel: [['gras', 1100, 2400, 70, 210, 4], ['bos', 900, 2000, 80, 230, 3], ['dorp', 300, 700, 0, 6, 1], ['water', 300, 700, 0, 0, .8]],
  zee: [['water', 1600, 3600, 0, 0, 5]],
  eiland: [['strand', 500, 1000, 0, 10, 3], ['bos', 500, 1200, 10, 70, 3], ['dorp', 400, 800, 0, 8, 1.5], ['gras', 500, 1000, 4, 30, 1]],
  stad: [['stad', 900, 2200, 0, 0, 4], ['weg', 700, 1400, 0, 0, 2], ['gras', 500, 1000, 0, 8, 2], ['water', 400, 800, 0, 0, 1]],
  bergen: [['berg', 1500, 3200, 300, 760, 4], ['gras', 700, 1500, 20, 70, 2], ['water', 500, 1000, 0, 0, 1.4], ['bos', 600, 1400, 20, 120, 2]],
  woestijn: [['zand', 1200, 3000, 10, 50, 4], ['berg', 700, 1500, 160, 380, 2], ['weg', 900, 1800, 0, 0, 1.6], ['dorp', 300, 700, 0, 4, .8]],
  sneeuw: [['sneeuw', 1000, 2400, 10, 50, 3], ['berg', 1200, 2600, 260, 640, 3], ['ijsmeer', 600, 1300, 0, 0, 1.6], ['bos', 600, 1400, 10, 90, 2]]
};
export const ZACHT = { gras: 'veld', zand: 'veld', strand: 'veld', sneeuw: 'veld', ijsmeer: 'veld', weg: 'weg', water: 'water', plateau: 'veld' };   // hier kun je een noodlanding maken
export const SNEEUW = ['sneeuw', 'ijsmeer', 'plateau'], PAX = (o) => o.la === 'pax' || !!(o.kl && vlieg(o.v).heli);   // waar ski's op glijden; en of er mensen in de cabine kunnen zitten
export const EINDELOOS = (o) => o.soort === 'eind' || o.soort === 'over';
export const legs = (o) => (EINDELOOS(o) ? 1e9 : 1);   // een gewone vlucht gaat in één keer door, een eindeloze steeds naar de volgende plek
const AF = (o) => o.af || 'polder', ijs = (o) => !!o.kl && vlieg(o.v).taak === 'ijs';
/* hoe lang een losse vlucht in de lucht duurt, in seconden */
export const vluchtSec = (o) => (o.soort === 'les' ? 95 : ijs(o) ? 240 : duur(AF(o), o.doel, vlieg(o.v)));
/* hoeveel opdrachten er onderweg zijn */
const keren = (o) => { const s = vluchtSec(o); return (s < 240 ? 3 : s < 360 ? 4 : 5) * (vlieg(o.v).taak === 'show' ? 2 : 1); };
export class Wereld {
  constructor(o) { this.o = o; this.P = vlieg(o.v); this.h_ = []; this.s_ = []; this.w_ = []; this.d_ = []; this.l_ = []; this.t_ = []; this.z_ = []; this.n = legs(o); this.taak = o.kl ? this.P.taak || '' : ''; }
  /* de plek op de kaart waar vliegveld i ligt. Eindeloos: steeds een andere dan waar je bent */
  thema(i) { const o = this.o; if (this.taak === 'ijs') return 'sneeuw'; if (i <= 0) return AF(o); if (i === this.n) return o.doel; if (this.t_[i]) return this.t_[i]; const was = this.thema(i - 1), v = o.velden?.length ? o.velden : ['polder'], l = v.length > 1 ? v.filter((k) => k !== was) : v; return (this.t_[i] = l[Math.floor(hash(o.seed, i, 7) * l.length)]); }
  /* hoe lang stuk i duurt */
  sec(i) { const o = this.o; if (!EINDELOOS(o)) return vluchtSec(o); const s = duur(this.thema(i), this.thema(i + 1), this.P); return o.soort === 'over' ? G(s * .45, 95, 170) : G(s * .6, 120, 240); }
  baan(i) { const l = this.P.len; return this.thema(i) === 'eiland' ? 1650 + l * 1.6 : 2000 + l * 2; }
  haven(i) { while (this.h_.length <= i) { const n = this.h_.length, v = n ? this.h_[n - 1] : null; this.h_.push({ i: n, x: v ? v.x + Math.round(this.P.vc * this.sec(n - 1)) : 0, L: this.baan(n), th: this.thema(n), wt: n && this.o.wt ? 1 : 0 }); } return this.h_[i]; }
  bij(x) { let i = 0; while (i < this.n && x > this.haven(i).x + this.haven(i).L + 1500) i++; return this.haven(i); }   // het eerstvolgende vliegveld
  /* de stukken landschap van stuk i: [{ th, x }], x = waar het begint. Bij een vliegveld blijft er altijd genoeg ruimte om op te stijgen en te landen */
  zones(i) { if (this.z_[i]) return this.z_[i]; const A = this.haven(i), th = A.th; if (i >= this.n) return (this.z_[i] = [{ th, x: A.x }, ...(th === 'eiland' ? [{ th: 'zee', x: A.x + A.L + 3600 }] : [])]); const B = this.haven(i + 1), a = A.x + 60, b = B.x + B.L * .24, l = stroken(th, B.th), van = A.x + A.L + 2600, tot = B.x - 4600; return (this.z_[i] = l.map(([k, t], j) => ({ th: k, x: j ? Math.round(G(a + (b - a) * t, van + (tot - van) * (j - 1) / l.length * .2, tot - (tot - van) * (l.length - 1 - j) / l.length * .2)) : A.x }))); }
  /* waar ben je: op welk stuk, en hoe ver (0 tot 1) */
  waar(x) { let i = 0; while (i < this.n && x > this.haven(i + 1).x + this.haven(i + 1).L * .6) i++; if (i >= this.n) i = this.n - 1; const A = this.haven(i), B = this.haven(i + 1), a = A.x + 60; return { i, van: A.th, naar: B.th, t: G((x - a) / (B.x + B.L * .24 - a), 0, 1) }; }
  legZ(x) { let i = this.q_ || 0; while (i > 0 && x < this.haven(i).x) i--; while (i < this.n && x >= this.haven(i + 1).x) i++; return (this.q_ = i); }
  /* welk landschap er op plek x ligt, en alle landschappen tussen a en b: [[th, van, tot]] */
  zone(x) { if (x < 0) return this.haven(0).th === 'eiland' && x < -3600 ? 'zee' : this.haven(0).th; const l = this.zones(this.legZ(x)); let k = l.length - 1; while (k && l[k].x > x) k--; return l[k].th; }
  strook(a, b) { const l = [], bij = (th, x) => { const v = l[l.length - 1]; if (v && v[0] === th) return; if (v) v[2] = x; l.push([th, x, b]); }; bij(this.zone(a), a); let i = this.legZ(Math.max(0, a)); if (a < 0 && this.haven(0).th === 'eiland' && a < -3600 && b > -3600) bij('eiland', -3600); for (;;) { for (const z of this.zones(i)) if (z.x > a && z.x < b) bij(z.th, z.x); if (i >= this.n || this.haven(i + 1).x > b) return l; i++; } }
  /* de opdrachten onderweg (pb417): { n nummer, k soort, x en y waar het moet gebeuren, van waar het stuk begint, st het stuk grond }. Komt net als de rest uit het zaadje */
  doelen(i) {
    if (this.d_[i]) return this.d_[i]; const l = [], k = this.taak, o = this.o; if (k && i < this.n) {
      const A = this.haven(i), B = this.haven(i + 1), van = A.x + A.L + 1500, tot = B.x - 2600, lang = { blus: 5600, red: 3200, ijs: 6700, pak: 2400, show: 1900 }[k], wens = keren(o), m = Math.max(1, Math.min(wens, Math.floor((tot - van) / (lang + 500)))), nat = (x) => this.zone(x) === 'zee', past = (x) => x >= van && x + lang <= tot && (k === 'red' ? nat(x) === nat(x + lang) && nat(x) === nat(x + lang / 2) : ![0, .25, .5, .75, 1].some((q) => nat(x + lang * q))); let vrij = van;
      for (let j = 0; j < m; j++) {
        /* op zee ligt geen bos en geen stip om iets op te gooien: zoek de dichtstbijzijnde plek die wel past */
        const r = (c) => hash(o.seed, i * 100 + j, 900 + c), wil = van + (tot - van) * (j + .1 + r(0) * .25) / m; let P0 = null; for (let q = 0; q < 90 && P0 === null; q++) for (const x of [wil + q * 400, wil - q * 400]) if (x >= vrij && past(x)) { P0 = x; break; } if (P0 === null) break; const rest = (m - 1 - j) * (lang + 400); if (P0 + lang + rest > tot + 1 && P0 > vrij && past(Math.max(vrij, tot - rest - lang))) P0 = Math.max(vrij, tot - rest - lang);
        const X = Math.round(P0 + (k === 'ijs' ? 1700 : 0)), n = i * 10 + j, th = this.zone(X + 1200), veld = th === 'sneeuw' ? 'sneeuw' : th === 'woestijn' ? 'zand' : th === 'eiland' ? 'strand' : 'gras'; vrij = P0 + lang + 300;
        if (k === 'blus') l.push({ n, k, van: X, x: X + 4700, y: 20, st: [{ k: 'water', x: X, L: 2800, a: 0 }, { k: 'bos', x: X + 3900, L: 1600, a: 4, vuur: 1 }] });
        else if (k === 'red') { const z = hash(o.seed, i * 100 + j, 901), w = th === 'zee' ? 'vlot' : ['bergen', 'heuvel', 'sneeuw', 'woestijn'].includes(th) ? (z < .75 ? 'berg' : 'dak') : z < .6 ? 'dak' : 'vlot'; l.push(w === 'berg' ? { n, k, w, van: X, x: X + 1500, y: 260, st: [{ k: 'plateau', x: X, L: 3000, a: 260, rots: 1 }] } : { n, k, w, van: X, x: X + 1200, y: w === 'dak' ? 46 : 8, st: [{ k: 'water', x: X, L: 2400, a: 0 }] }); }
        else if (k === 'ijs') { const p = (j + i) % 2; l.push({ n, k, w: p ? 'berg' : 'meer', van: X, x: X + 1700, y: p ? 210 : 0, st: [{ k: 'sneeuw', x: X - 1600, L: 1600, a: 0 }, { k: p ? 'plateau' : 'ijsmeer', x: X, L: 4000, a: p ? 210 : 0 }, ...(p ? [] : [{ k: 'sneeuw', x: X + 4000, L: 900, a: 0 }])] }); }
        else if (k === 'pak') l.push({ n, k, van: X, x: X + 900, y: 0, st: [{ k: veld, x: X, L: 1800, a: 0 }] });
        else if (k === 'show') { const lo = j % 2, y = lo ? 330 + r(2) * 160 : 260 + r(2) * 420; l.push({ n, k, w: lo ? 'loop' : 'ring', van: X, x: X + 800, y, st: [{ k: veld, x: X, L: 1600, a: 0, kijkers: 1 }] }); }
      }
    } return (this.d_[i] = l);
  }
  get aantal() { let s = 0; if (this.taak && this.n < 1e8) for (let i = 0; i < this.n; i++) s += this.doelen(i).length; return s; }
  /* een noodlanding die echt moet: { k wat er mis is, van waar het begint, x en L de goede plek }. Niet op elke vlucht */
  nood(i) {
    if (this.l_[i] !== undefined) return this.l_[i]; const o = this.o; let u = null; if (o.nw && !o.kl && i < this.n && !['les', 'dag'].includes(o.soort)) {
      const A = this.haven(i), B = this.haven(i + 1), van = A.x + A.L + 1500, tot = B.x - 2600, r = (c) => hash(o.seed, i, 770 + c), kans = EINDELOOS(o) ? (i ? .2 : 0) : Math.min(.42, .3 * (this.sec(i) + 40) / 220); if (r(0) < kans && tot - van > 12000) {
        const L = 3000, heel = (x) => this.zone(x - 2600) === this.zone(x + L); let x = Math.round(van + (tot - van) * (.55 + .25 * r(1))) - L / 2; for (let q = 1; q < 40 && !heel(x); q++) x += (q % 2 ? 1 : -1) * q * 420; if (!heel(x) || x < van + 4000 || x + L > tot) return (this.l_[i] = null); const th = this.zone(x), l = o.la === 'pax' ? ['motoren', 'ziek', 'vuur', 'gat'] : ['motoren', 'vuur', 'motoren', 'gat'], g = this.P.drijf || th === 'zee' ? 'water' : { polder: r(3) < .5 ? 'weg' : 'gras', groen: r(3) < .4 ? 'weg' : 'gras', heuvel: 'gras', eiland: 'strand', stad: 'weg', bergen: 'gras', woestijn: 'zand', sneeuw: 'ijsmeer' }[th]; u = { k: l[Math.floor(r(2) * 4)], van: Math.max(van + 900, x - 9800), x, L, st: [{ k: g === 'water' ? 'water' : { polder: 'gras', groen: 'gras', heuvel: 'gras', eiland: 'strand', stad: 'gras', bergen: 'gras', woestijn: 'zand', sneeuw: 'sneeuw' }[th], x: x - 2600, L: 2600, a: 0 }, { k: g, x, L, a: 0, nl: 1 }] };
      }
    } return (this.l_[i] = u);
  }
  /* het eerstvolgende stuk waar je zacht kunt landen, voor als je de goede plek voorbij bent */
  plek(x) { const i = this.legVan(x); for (const s of i < this.n ? this.stukken(i) : []) if (s.x > x + 900 && ZACHT[s.k] && s.L > 800) return { x: s.x, L: s.L }; const H_ = this.haven(Math.min(this.n, i + 1)); return { x: H_.x, L: H_.L }; }
  /* stukken grond tussen vliegveld i en i + 1 */
  stukken(i) {
    if (this.s_[i]) return this.s_[i]; const A = this.haven(i), B = i < this.n ? this.haven(i + 1) : { x: A.x + 26000, L: 0, th: A.th }, l = [], van = A.x + A.L + 1500, tot = B.x - 2600, vast = [...this.doelen(i).flatMap((d) => d.st.map((s) => ({ ...s, doel: d.n }))), ...(this.nood(i)?.st || [])]; let x = van, n = 0;
    const Z = this.zones(i); let zi = 0; while (x < tot) {
      while (zi < Z.length - 1 && Z[zi + 1].x <= x + 1) zi++; const th = Z[zi].th, eind = Math.min(tot, Z[zi + 1]?.x ?? tot), kust = 760, nz = (k) => k === 'zee', voorZee = nz(Z[zi + 1]?.th) && !nz(th), naZee = nz(Z[zi - 1]?.th) && !nz(th) && x < Z[zi].x + 1;
      if (vast[0] && x >= vast[0].x - 1) { const s = vast.shift(); l.push({ ...s, th, n: i * 1000 + n }); x = s.x + s.L; n++; continue; }
      const tegen = vast[0]?.x ?? tot, G_ = this.o.wt === 2 && !nz(th) ? [...GROND[th], ['water', 2600, 4200, 0, 0, 3]] : GROND[th]; let g, L, a = 0;
      if (naZee || (voorZee && x >= eind - kust - 1)) { g = ['strand']; L = naZee ? kust : eind - x; }   // van land naar zee en terug kom je altijd langs het strand
      else { let s = 0; for (const q of G_) s += q[5]; let r = hash(this.o.seed, i * 1000 + n, 1) * s; g = G_[0]; for (const q of G_) if ((r -= q[5]) <= 0) { g = q; break; } if (l.length && l[l.length - 1].k === g[0]) g = G_[(G_.indexOf(g) + 1) % G_.length]; L = g[1] + (g[2] - g[1]) * hash(this.o.seed, i * 1000 + n, 2); const top = voorZee ? eind - kust : eind; if (x + L > top - 260) L = top - x; a = g[3] + (g[4] - g[3]) * hash(this.o.seed, i * 1000 + n, 3);
        /* de bergen worden steeds hoger, en bij een vliegveld blijft er ruimte om te klimmen en te dalen */
        if (g[0] === 'berg') { const m = x + L / 2, rand = Math.min(zi ? m - Z[zi].x : 1e9, Z[zi + 1] ? Z[zi + 1].x - m : 1e9); a = Math.min(a * G(.42 + rand / 9000, .42, 1.1), Math.max(60, (m - van) * .11), Math.max(60, (B.x - m - L * .2) * .105)); } }
      if (x + L > tegen) L = tegen - x; l.push({ k: g[0], x, L, a: a * (g[1] ? Math.min(1, L / g[1]) : 1) * (this.o.soort === 'les' ? .3 : this.taak ? (this.taak === 'ijs' ? .25 : .4) : 1), th, n: i * 1000 + n }); x += Math.max(1, L); n++;
    }
    return (this.s_[i] = l);
  }
  legVan(x) { let i = 0; while (i < this.n && x > this.haven(i + 1).x - 2600) i++; return i; }
  stuk(x) { const i = this.legVan(x), A = this.haven(i); if (x < A.x + A.L + 1500 && x > A.x - 2600) return A.wt ? { k: 'water', x: A.x - 2600, L: A.L + 4100, a: 0, th: A.th, vlak: 1, h: A } : x >= A.x - 40 && x <= A.x + A.L ? { k: 'baan', x: A.x, L: A.L, a: 0, th: A.th, h: A } : { k: 'gras', x: A.x - 2600, L: A.L + 4100, a: 0, th: A.th, vlak: 1, h: A }; if (x < A.x) return { k: 'gras', x: -1e5, L: 1e5, a: 0, th: A.th, vlak: 1 }; const l = this.stukken(i); let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m].x <= x) a = m; else b = m - 1; } return l[a] || { k: 'gras', x, L: 1, a: 0, th: A.th }; }
  hoogte(x, st) { const s = st || this.stuk(x); if (!s.a) return 0; if (s.k === 'plateau') return s.a * G(Math.min(x - s.x, s.x + s.L - x) / 520, 0, 1); const p = G((x - s.x) / s.L, 0, 1), b = Math.sin(p * Math.PI); return s.a * (s.k === 'berg' ? b ** 1.3 * (.78 + .22 * Math.sin(p * 17 + s.n)) + .06 * b * Math.sin(p * 61 + s.n) : b * (.75 + .25 * Math.sin(p * 9 + s.n))); }
  /* gebouwen in een stad: vaste blokken van 90 breed */
  gebouw(s, j) { const h = hash(this.o.seed, s.n, 50 + j); return h < .16 ? 0 : 50 + 210 * h * hash(this.o.seed, s.n, 90 + j) + (h > .93 ? 90 : 0); }
  top(x) { const s = this.stuk(x); let h = this.hoogte(x, s); if (s.k === 'stad') { const j = Math.floor((x - s.x) / 90); h += this.gebouw(s, j); } else if (s.k === 'bos') h += 26; else if (s.k === 'dorp') h += 30; return h; }
  /* weer: vlakken in de lucht waar je doorheen, overheen of onderdoor kunt */
  weer(i) {
    if (this.w_[i]) return this.w_[i]; const o = this.o, l = []; if (i < this.n && o.soort !== 'les') { const A = this.haven(i), B = this.haven(i + 1), van = A.x + A.L + 3200, tot = B.x - 4200, veel = [.5, 1, 1.5][o.pr] * (o.mo === 'chaos' ? 1.3 : 1) + (o.soort === 'over' ? Math.min(1, i * .12) : 0), n = Math.max(o.pr ? 1 : 0, Math.round((tot - van) / 9500 * veel)); let x = van; const vak = (tot - van) / Math.max(1, n);
      for (let j = 0; j < n; j++) { const r = (c) => hash(o.seed, i * 100 + j, 200 + c), koud = this.zone(x) === 'sneeuw', k = r(0) < .4 ? 'storm' : r(0) < (koud ? .85 : .6) ? 'ijs' : 'wind', L = 1700 + r(1) * Math.min(2600, vak * .5), laag = r(2) < .45, y0 = k === 'storm' ? (laag ? 260 + r(3) * 200 : 900 + r(3) * 300) : 700 + r(3) * 500, H_ = k === 'storm' ? 620 + r(4) * 350 : 480 + r(4) * 300; l.push({ k, x: x + r(5) * Math.max(0, vak - L), L, y: y0, H: H_, s: k === 'wind' ? (r(6) < .6 ? -1 : 1) * (28 + r(7) * 26) : 1, n: j }); x += vak; }
      if (hash(o.seed, i, 300) < .3) l.push({ k: 'mist', x: B.x - 5200, L: 5200 + B.L, y: -50, H: 330, s: 1, n: 99 }); }
    return (this.w_[i] = l);
  }
  cel(x, y) { const i = this.legVan(x); return this.weer(i).find((c) => x > c.x && x < c.x + c.L && y > c.y && y < c.y + c.H) || null; }
}
/* ---------- beginnen ---------- */
const PTYPE = ['gewoon', 'gezin', 'zaken', 'bang', 'vip', 'school', 'oma'];
export function nieuw(o, wie) {
  const P = vlieg(o.v), S = { v: 1, o, t: 0, x: 60, y: 0, vx: 0, vy: 0, th: 0, thr: 0, fl: 0, gr: 1, gw: 1, z: 0, vz: 0, grond: 1, brand: 1, romp: 100, e: Array(P.mot).fill(100), ijs: 0, pr: [], tape: [], nid: 1, pas: [], wc: -1, temp: 0, riem: 0, omr: 0, obs: [], leg: 0, legT: 0, fase: 'vlucht', op: 1, ev: [], eid: 0, rs: o.seed | 0, crew: {}, pil: wie, wil: '', wilT: 0, np: 16, no: 9, inv: { ...o.inv }, gebr: {}, bd: {}, bk: {}, klaar: [], rk: 0, uitg: 0, mee: null, tik: null, land: [], fix: 0, gaf: 0, bij: {}, gek: null, gast: 0, apy: 0, ap: 0, glij: 0, stil: 0, dem: 0, g: 1, max: 0, plafond: 0, dl: {}, mi: {}, tk: 0, wat: 0, gooi: 0, pk: [], loop: null, nl: null, nlg: -1, uit: null, sch: [], wtr: 0, bz: 0, bzk: '' };
  if (P.heli) S.thr = .2; if (P.taak === 'pak' && o.kl) S.pkn = keren(o) + 3;
  const extra = (o.up?.[5] || 0); if (o.la === 'pax') { S.inv.eten = (S.inv.eten || 0) + extra * 3; S.inv.drink = (S.inv.drink || 0) + extra * 3; instappen(S); } return S;
}
function instappen(S) { const P = vlieg(S.o.v), n = Math.max(1, Math.round(P.st * G(.4 + (S.o.rep - 1) / 4 * .65, .4, 1))); S.pas = Array.from({ length: n }, (_, i) => { const t = P.st < 3 ? uitL(S, ['gewoon', 'bang', 'oma']) : P.id === 'speer' && rnd(S) < .5 ? 'vip' : uitL(S, PTYPE); return { i, t, tv: 70 + (S.o.up?.[4] || 0) * 4, an: t === 'bang' ? 18 : 4, w: null, ws: 0, n: 7 + rnd(S) * 26, srv: null, wc: 0, p: Math.floor(rnd(S) * 9999) }; });
  /* soms is er iemand bijzonders bij: een bekend iemand, een baby, een schoolklas, of een verstekeling in het ruim */
  S.bzk = ''; if (!S.o.nw || S.o.soort === 'dag' || rnd(S) > .5) return; const k = uitL(S, n > 5 ? ['ster', 'baby', 'klas', 'stiekem'] : ['ster', 'baby', 'stiekem']), i = Math.floor(rnd(S) * n); S.bzk = k; if (k === 'klas') { const a = Math.floor(rnd(S) * (n - 4)); for (let j = a; j < a + 5; j++) S.pas[j].t = 'klas'; } else if (k !== 'stiekem') S.pas[i].t = k;
}
/* schade die je ziet zitten tot hij gerepareerd is: k = gat | buts | tape */
const deuk = (S, k) => { S.sch.push([k, Math.round((-.36 + rnd(S) * .66) * 100) / 100, Math.round((-.5 + rnd(S)) * 100) / 100, Math.floor(rnd(S) * 9)]); if (S.sch.length > 14) S.sch.splice(S.sch.findIndex((q) => q[0] === 'tape') + 1 || 1, 1); };
export const heeft = (S, k) => S.pr.some((p) => p.k === k);
export const zeg = (S, k, ...d) => { S.ev.push([++S.eid, k, ...d]); if (S.ev.length > 24) S.ev.shift(); };
const punt = (S, pid, n) => { if (pid) S.bij[pid] = (S.bij[pid] || 0) + n; };
export const hoogte = (S, W) => S.y - W.hoogte(S.x);
export const schaal = (S) => { const P = vlieg(S.o.v); return { kmh: Math.round(Math.hypot(S.vx, S.vy) / P.vc * P.kmh), m: Math.max(0, Math.round(S.y * .5 + (S.y / 1500) ** 2 * (P.m - 750 > 0 ? P.m - 750 : 100))), kn: Math.round(S.vy / P.vc * P.kmh / 3.6 * 10) / 10 }; };
export const vsNu = (S) => { const P = vlieg(S.o.v), w = S.o.la === 'vracht' ? (P.laad ? 1.06 : 1.12) : S.o.la === 'leeg' ? .92 : 1; return Math.sqrt(GR * w / kk(S, P) / (.28 + .07 * S.fl)); };
const kk = (S, P) => GR / (.28 * P.vs * P.vs) * (1 - S.ijs * .4) * (1 + (S.o.up?.[1] || 0) * .035);
const vrijM = (S) => { const l = S.e.map((h, i) => i).filter((i) => S.e[i] > 0); return l.length ? uitL(S, l) : -1; };
/* ---------- problemen ---------- */
export const DEELVAN = { motor: 'motor', brand: 'blus', lek: 'plak', wiel: 'olie', stroom: 'zeker', raam: 'raam', ijs: 'dooi', stuur: 'olie', lading: 'band', keuken: 'blus', ziek: 'kit', ruzie: '', huisdier: '', geit: '', stiekem: '' };
export const KLUS = { motor: 'volgorde', brand: 'blussen', lek: 'plakken', wiel: 'pompen', stroom: 'draden', raam: 'poetsen', ijs: 'poetsen', stuur: 'buizen', lading: 'blokken', keuken: 'blussen', ziek: 'hart', ruzie: 'praten', huisdier: 'zoeken', geit: 'zoeken', stiekem: 'praten' };
export function probleem(S, k, o = {}) {
  const P = vlieg(S.o.v); if (S.pr.length > 7 || (k !== 'motor' && k !== 'brand' && heeft(S, k))) return null; let e = -1; if (k === 'motor' || k === 'brand') { e = o.e ?? vrijM(S); if (e < 0 || S.pr.some((p) => p.e === e)) return null; S.e[e] = 0; }
  const pl = { motor: 0, brand: 0, lek: .02, wiel: .06, stroom: .33, raam: -.05 - rnd(S) * .1, ijs: .1, stuur: -.38, lading: -.12, keuken: -.27, ziek: .1, ruzie: 0, huisdier: -.1, geit: .05, stiekem: -.12 }[k] || 0; const p = { id: S.nid++, k, e, at: S.t, pl, wie: '', z: Math.floor(rnd(S) * 1e6) };
  if (k === 'ziek' || k === 'ruzie') { if (!S.pas.length) return null; p.i = Math.floor(rnd(S) * S.pas.length); } S.pr.push(p); zeg(S, 'stuk', k, p.id); return p;
}
function kiesProbleem(S, W) {
  const o = S.o, echt = o.mo === 'echt', ch = o.mo === 'chaos', n = S.pas.length, l = [['motor', S.e.some((x) => x > 0) ? (o.kl ? 1.4 : S.e.length > 1 ? 9 : 6) : 0], ['brand', o.kl ? .9 : S.e.length > 1 || ch ? 4 : 1.5], ['lek', 6], ['wiel', S.gr < .1 && !S.gw ? 3.5 : 0], ['stroom', 6], ['raam', n ? 5 : 2], ['stuur', 5], ['lading', o.la === 'vracht' ? 10 : echt ? 2 : 1], ['keuken', n > 2 ? 4 : 0], ['ziek', n ? 4 : 0], ['ruzie', n > 1 ? 4 : 0], ['huisdier', n > 1 ? 4 : 0]];
  if (o.xc && S.o.mo === 'chaos') { l.push(['geit', n ? 7 : 3]); if (!S.gek) for (const g of ['omkeer', 'disco', 'zweef', 'krimp', 'traag', 'spiegel']) l.push(['x:' + g, 3.4]); } const v = l.filter((x) => x[1] > 0 && (x[0] === 'motor' || x[0] === 'brand' || !heeft(S, x[0]))); if (!v.length) return; const k = weeg(S, v);
  if (k.startsWith('x:')) { S.gek = { k: k.slice(2), tot: S.t + (k === 'x:zweef' ? 9 : k === 'x:krimp' ? 20 : 14) }; zeg(S, 'gek', S.gek.k); } else probleem(S, k);
}
/* tegen het eind van een stuk gaat er sneller iets stuk; op een lange vlucht loopt dat langzamer op */
const wacht = (S) => { const o = S.o; let w = [36, 23, 14][o.pr]; if (o.mo === 'chaos') w *= .62; if (o.soort === 'over') w *= .93 ** S.leg; else w *= Math.max(.6, 1 - S.legT / Math.max(400, EINDELOOS(o) ? 0 : vluchtSec(o) * 2.2)); return w * (.7 + rnd(S) * .6); };
export function herstel(S, id, pid) {
  const i = S.pr.findIndex((p) => p.id === id); if (i < 0) return null; const p = S.pr[i]; S.pr.splice(i, 1); if (p.e >= 0) S.e[p.e] = Math.max(S.e[p.e], 85); if (p.k === 'ijs') S.ijs = 0; if (p.k === 'ziek' && S.pas[p.i]) { S.pas[p.i].an = 0; S.pas[p.i].tv = Math.min(100, S.pas[p.i].tv + 10); } if (p.k === 'ruzie' || p.k === 'huisdier') for (const q of S.pas) q.tv = Math.min(100, q.tv + 4); S.fix++; punt(S, pid, 3); if (p.k === 'stiekem') { S.bz = 1; const i = S.pas.length; if (i < vlieg(S.o.v).st) S.pas.push({ i, t: 'stiekem', tv: 74, an: 10, w: 'eten', ws: S.t, n: 0, srv: null, wc: 0, p: p.z % 9999 }); } return p;
}
/* ---------- passagiers ---------- */
export const WENS = { eten: 'eten', drink: 'drink', wc: '', deken: 'deken', warm: '', koud: '', muziek: '', film: '', wifi: '', praat: '', zak: 'zak', fles: 'drink', foto: '' };
function wens(S, p) {
  const st = S.o.up?.[4] || 0, big = vlieg(S.o.v).st >= 6, l = [['eten', p.t === 'school' ? 5 : 4], ['drink', 4], ['wc', big ? 3 : 0], ['deken', p.t === 'oma' ? 4 : 1.5], ['praat', p.an > 30 ? 6 : p.t === 'bang' ? 4 : .4], ['zak', p.an > 45 ? 6 : 0], ['warm', S.temp < 0 ? 4 : .8], ['koud', S.temp > 0 ? 4 : .8], ['muziek', st > 0 ? 2 : .5], ['film', st > 1 ? (p.t === 'gezin' || p.t === 'school' || p.t === 'klas' ? 4 : 2) : .2], ['wifi', st > 2 ? (p.t === 'zaken' || p.t === 'vip' || p.t === 'ster' ? 5 : 1.5) : p.t === 'zaken' ? .5 : .1], ['fles', p.t === 'baby' ? 24 : 0], ['foto', S.pas[p.i - 1]?.t === 'ster' || S.pas[p.i + 1]?.t === 'ster' ? 9 : 0]].filter((x) => x[1] > 0); return weeg(S, l);
}
const kanScherm = (S, k) => (S.o.up?.[4] || 0) >= { muziek: 1, film: 2, wifi: 3 }[k] && !heeft(S, 'stroom');
function klaarPas(S, p, pid) { const w = p.w, haast = S.t - p.ws < 14; p.w = null; p.n = S.t + (22 + rnd(S) * 26) * [1.35, 1, .72][S.o.gv]; if (['muziek', 'film', 'wifi'].includes(w) && !kanScherm(S, w)) { p.tv = Math.max(0, p.tv - 2); zeg(S, 'niet', p.i, w); punt(S, pid, .3); return; } p.tv = Math.min(100, p.tv + (haast ? 11 : 7) + (p.t === 'vip' ? 3 : 0)); if (p.t === 'baby') p.n = S.t + 24 + rnd(S) * 18; if (w === 'praat') p.an = Math.max(0, p.an - 35); if (w === 'zak') p.an = Math.max(0, p.an - 25); S.gaf++; punt(S, pid, 1); zeg(S, 'blij', p.i, w); }
function passagiers(S, W, dt) {
  const sg = [.6, 1, 1.7][S.o.gv], dev = Math.max(0, Math.abs(S.g - 1) - .28), raam = heeft(S, 'raam') && S.y > 900, vuur = S.pr.some((p) => p.k === 'brand' || p.k === 'keuken'), donker = heeft(S, 'stroom'), geit = heeft(S, 'geit'), dier = heeft(S, 'huisdier'), ruzie = heeft(S, 'ruzie'), eng = (raam ? 1.2 : 0) + (vuur ? .9 : 0) + (donker ? .35 : 0) + (S.gek?.k === 'zweef' ? .3 : 0) + (S.e.every((x) => x <= 0) ? 1.6 : 0); S.omr = Math.max(0, S.omr - dt); let wcV = false;
  for (const p of S.pas) {
    if (S.nl) { p.an = Math.min(p.br ? 48 : 78, p.an); p.w = p.srv || p.wc ? p.w : null; }
    const m = sg * (p.t === 'bang' ? 1.5 : p.t === 'oma' ? .7 : 1) * (S.riem ? .5 : 1); p.an = G(p.an + (dev * 9 * m + eng * m - 1.3) * dt, 0, 100); if (p.an > 55) p.tv -= (p.an - 55) * .022 * dt * sg; if (S.riem && S.t - S.riem > 30) p.tv -= .12 * dt; if (geit) p.tv -= .25 * dt; if (p.w === 'fles' && !p.srv) for (const q of [S.pas[p.i - 1], S.pas[p.i + 1]]) if (q) q.tv = Math.max(0, q.tv - .32 * dt); if (dier || ruzie) p.tv -= .14 * dt * sg;
    if (p.wc) { wcV = true; p.wc -= dt; if (p.wc <= 0) { p.wc = 0; klaarPas(S, p, p.wp); } }
    if (p.srv) { p.srv.t -= dt; if (p.srv.t <= 0) { const w = p.srv.pid; p.srv = null; if (p.w === 'wc') { p.wc = 6; p.wp = w; } else if (p.w) klaarPas(S, p, w); } }
    if (!p.w && !p.wc && S.t > p.n && !S.grond && !S.nl && S.o.soort !== 'les') { p.w = wens(S, p); p.ws = S.t; zeg(S, 'wens', p.i, p.w); } else if (p.w && !p.srv && !p.wc) { const w = S.t - p.ws; if (w > 24) p.tv -= .5 * sg * dt; if (w > 55) { p.w = null; p.n = S.t + 15; p.tv -= 7; zeg(S, 'boos', p.i); } }
    p.tv = G(p.tv, 0, 100);
  }
  if (S.gemT === undefined || S.t - S.gemT > .5) { S.gemT = S.t; S.gem = S.pas.length ? Math.round(S.pas.reduce((a, p) => a + p.tv, 0) / S.pas.length) : 0; } S.wc = wcV ? 1 : -1;
}
/* ---------- wat er in de lucht rondvliegt ---------- */
export const DING = { vogels: [34, -20], ballon: [46, 0], drone: [16, -40], lijn: [40, -150], koe: [34, 0], ufo: [44, 0], piano: [32, 0], kaas: [90, 0], eend: [80, 40], kip: [40, -30] };
function dingen(S, W, dt) {
  S.no -= dt; if (S.no <= 0) { const o = S.o, laag = S.y < 520; S.no = [20, 13, 8.5][o.pr] * (o.mo === 'chaos' && !o.kl ? .7 : o.kl ? 1.5 : 1) * (.6 + rnd(S) * .8); if (o.soort !== 'les' && !S.grond && S.y > 90) { const l = [['vogels', laag ? 5 : 1.5], ['ballon', S.y < 1300 ? 2 : .3], ['drone', laag ? 3 : .4], ['lijn', laag ? .4 : 2.4]]; if (o.xc && o.mo === 'chaos') l.push(['koe', 3], ['ufo', 2], ['piano', 2.4], ['kaas', 2.4], ['eend', 2], ['kip', 2.4]); const k = weeg(S, l), D = DING[k]; S.obs.push({ id: S.nid++, k, x: S.x + 2100 + rnd(S) * 500 + (k === 'lijn' ? 900 : 0), y: Math.max(W.top(S.x + 2300) + 60, S.y + S.vy * 5 + (rnd(S) - .5) * 300 + (k === 'piano' || k === 'koe' ? 420 : 0)), vx: D[1], vy: k === 'piano' ? -46 : k === 'koe' ? -26 : 0, z: Math.floor(rnd(S) * 999) }); if (S.obs.length > 9) S.obs.shift(); } }
  const P = vlieg(S.o.v), kr = S.gek?.k === 'krimp' ? .45 : 1, a = P.len * .47 * kr, b = P.hg * .55 * kr; S.kaas = 0; S.trek = 0;
  for (let i = S.obs.length - 1; i >= 0; i--) {
    const q = S.obs[i]; if (q.k === 'lijn') q.y += Math.sin(S.t * .5 + q.z) * 6 * dt; else if (q.k !== 'piano' && q.k !== 'koe') q.y += Math.sin(S.t * 1.7 + q.z) * 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const dx = q.x - S.x, dy = q.y - S.y - P.hg * .5; if (dx < -1500 || q.y < W.hoogte(q.x) - 40) { S.obs.splice(i, 1); continue; } if (S.grond) continue;
    if (q.k === 'ufo' && Math.abs(dx) < 330 && dy > 0 && dy < 620) { S.trek = 1; if (!q.r) { q.r = 1; zeg(S, 'straal'); } continue; } if (q.k === 'kaas') { if ((dx / (a + 90)) ** 2 + (dy / (b + 60)) ** 2 < 1) { S.kaas = 1; if (!q.r) { q.r = 1; zeg(S, 'raak', 'kaas'); } } continue; }
    const r = DING[q.k][0]; if ((dx / (a + r)) ** 2 + (dy / (b + r)) ** 2 < 1) { S.obs.splice(i, 1); raak(S, q); } else if (!q.w && Math.abs(dx) < 260 && Math.abs(dy) < r + b + 60) { q.w = 1; zeg(S, 'net', q.k); }
  }
}
function raak(S, q) { zeg(S, 'raak', q.k); const s = S.o.mo === 'echt' ? 1.25 : 1, d = { vogels: 7, ballon: 14, drone: 8, lijn: 30, koe: 14, piano: 22, eend: 6, kip: 5 }[q.k] || 8; S.romp -= d * s; if (d > 6) deuk(S, d > 12 ? 'gat' : 'buts'); for (const p of S.pas) p.an = Math.min(100, p.an + 24); if (q.k === 'vogels' || q.k === 'kip') { if (rnd(S) < .65) probleem(S, 'motor'); } else if (q.k === 'drone' || q.k === 'koe') { if (rnd(S) < .6) probleem(S, uitL(S, ['raam', 'stuur', 'lek'])); } else if (q.k === 'eend') { S.vy += 60; } else probleem(S, uitL(S, ['raam', 'lek', 'motor'])); if (S.romp <= 0) crash(S, q.k); }
export function crash(S, w) { if (S.fase === 'crash') return; S.fase = 'crash'; S.romp = 0; S.dem = S.t; S.ap = 0; zeg(S, 'crash', w); }
/* ---------- landen ---------- */
function raakGrond(S, W, st) {
  const P = vlieg(S.o.v), h = W.hoogte(S.x, st), sink = Math.max(0, -S.vy), wiel = S.gr > .9, tol = 1 + .16 * (S.o.up?.[2] || 0), s = sink / tol, simpel = S.o.mo !== 'echt'; let k = st.k === 'baan' ? 'baan' : ZACHT[st.k] || (st.vlak ? 'veld' : ''), d = 0; if (k === 'water' && P.drijf) k = 'drijf'; else if (P.ski && SNEEUW.includes(st.k)) k = 'ski';
  if (!k || W.top(S.x) - h > 40) { S.y = h; return crash(S, st.k); }
  if (P.heli && k !== 'water') { d = (s < 24 ? 0 : (s - 24) * 1.4) + Math.max(0, Math.abs(S.vx) - 45) * .3; if (s > 74) d = 200; }
  else if (k === 'baan' || k === 'drijf' || k === 'ski') { if (wiel || k === 'drijf') { d = s < 21 ? 0 : (s - 21) * 1.25; if (S.th < -.13) d += simpel ? 8 : 24; if (s > (simpel ? 86 : 66)) d = 200; } else { d = 34 + Math.max(0, s - 12) * 1.5; if (s > 46) d = 200; } }
  else if (k === 'water') { d = (wiel ? 48 : 26) + Math.max(0, s - 11) * 1.7; if (s > 42) d = 200; } else { d = (wiel ? (k === 'weg' ? 3 : 10) : 30) + Math.max(0, s - 17) * 1.7; if (s > 56) d = 200; }
  if (S.x < W.haven(S.leg).x + W.haven(S.leg).L && S.tik === null && S.legT < 25 && (k === 'baan' || (k === 'drijf' && st.h))) { S.y = h; S.vy = 0; S.grond = 1; S.onder = k; return; }   // nog even doorrijden bij het opstijgen
  if (S.o.soort === 'les') d = Math.min(d, 12); if (S.nl) { d = Math.min(d, 30 + Math.max(0, s - 34) * 2); for (const p of S.pas) if (!p.br && (d > 9 || sink > 22) && rnd(S) < .6) p.pijn = 1; } if (d > 9) deuk(S, 'buts'); S.romp -= d; S.y = h; if (S.romp <= 0) return crash(S, 'hard'); const open_ = k === 'drijf' && !st.h;
  if (!S.tik || S.t - S.tik.t > 14) { const H_ = st.h, m = H_ ? H_.x + H_.L * .24 : 0; S.tik = { t: S.t, vy: sink, k, mid: open_ ? (st.L > 1500 ? .95 : .7) : k === 'baan' || (k === 'drijf' && H_) ? G(1 - Math.max(0, Math.abs(S.x - m) - 130) / (H_.L * .5), 0, 1) * (S.o.mo === 'echt' ? G(1.15 - Math.abs(S.z) / 60, 0, 1) : 1) : 0, i: H_?.i ?? -1, wiel: wiel ? 1 : 0, glij: S.e.every((x) => x <= 0) || S.brand <= 0 ? 1 : 0 }; } else S.tik.vy = Math.max(S.tik.vy, sink);
  zeg(S, 'land', Math.round(sink), k); for (const p of S.pas) p.an = Math.min(100, p.an + Math.max(0, sink - 16) * 1.1);
  if (sink > 27 && wiel && k !== 'water' && !P.heli) { S.vy = sink * .36; S.y += 1; } else { S.grond = 1; S.vy = 0; S.onder = k; }
}
function gestopt(S, W) {
  const T = S.tik; if (!T) { return; } const P = W.P, A = W.haven(S.leg), B_ = S.leg < W.n ? W.haven(S.leg + 1) : null, haven = T.k === 'baan' || (T.k === 'drijf' && T.i >= 0), vrij = T.k === 'drijf' && !haven && S.o.wt === 2 && B_ && S.x > A.x + (B_.x - A.x) * .35; if (vrij) T.i = S.leg + 1;
  // een helikopter, ski's op sneeuw en drijvers op water: gewoon weer opstijgen
  if (!haven && !vrij && !S.nl && S.brand > 0 && (P.heli || T.k === 'ski' || T.k === 'drijf')) { S.tik = null; return; }
  if (T.k === 'drijf') S.wtr++; if (S.bzk === 'klas' ? S.pas.filter((p) => p.t === 'klas').every((p, i, l) => l.reduce((a, q) => a + q.tv, 0) / l.length >= 72) : S.pas.some((p) => ['ster', 'baby'].includes(p.t) && p.tv >= 72)) S.bz = 1;
  const nood = !haven && !vrij, l = { vy: Math.round(T.vy * 10) / 10, mid: Math.round(T.mid * 100) / 100, nood: nood ? 1 : 0, romp: Math.round(S.romp), sec: Math.round(S.legT), tv: S.gem || 0, n: S.pas.length, tijd: Math.round(G(1.6 - S.legT / ((W.sec(Math.min(T.i > 0 ? T.i - 1 : S.leg, W.n - 1)) + 18) * 1.35) * .75, 0, 1) * 100) / 100, k: T.k, i: T.i, wiel: T.wiel }; if (nood && (S.nl || T.glij)) { l.ng = 1; l.vl = 1; } S.land.push(l); if (T.glij) S.glij = 1; punt(S, S.pil, 2 + (nood ? 2 : G(5 - T.vy / 9, 0, 5))); S.tik = null; S.pr = S.pr.filter((p) => !['brand', 'keuken', 'huisdier', 'ruzie', 'geit'].includes(p.k)); for (let i = 0; i < S.e.length; i++) if (S.e[i] <= 0 && !S.pr.some((p) => p.e === i)) S.pr.push({ id: S.nid++, k: 'motor', e: i, at: S.t, pl: 0, wie: '', z: 5 });
  S.gek = null; S.obs = []; S.mee = null; S.gooi = 0; S.nk = S.nl?.k || ''; S.nl = null; for (const k of S.klaar) S.inv[k] = (S.inv[k] || 0) + 1; S.ophaal = S.klaar; S.klaar = []; const na = EINDELOOS(S.o) ? 'stop' : nood || T.i >= W.n ? 'klaar' : 'stop'; S.stopT = S.t; S.riem = 0;
  // na een echte noodlanding moet iedereen er eerst uit, over de glijbaan
  if (l.ng && S.pas.length) { S.fase = 'uit'; S.uit = { t: 0, tot: Math.round((S.nk === 'vuur' ? 26 : 34) + S.pas.length * 1.5), open: 0, weg: 0, vrij: 0, na }; for (const p of S.pas) { p.w = null; p.srv = null; p.wc = 0; p.uit = 0; p.an = Math.max(p.an, p.t === 'bang' || (!p.br && rnd(S) < .5) ? 62 : 0); } zeg(S, 'uit', S.nk); return; }
  S.fase = na; zeg(S, na, nood ? 1 : 0);
}
/* iedereen eruit: de glijbaan open, wie rustig is loopt zelf, wie bang is of pijn heeft moet je halen */
function ontruim(S, dt) {
  const U = S.uit, Q = plan(S.o), l = S.land[S.land.length - 1]; S.t += dt; U.t += dt; if (U.open) { let rij = 0; for (const p of [...S.pas].sort((a, b) => Math.abs(Q.st[a.i] - Q.deur) - Math.abs(Q.st[b.i] - Q.deur))) { if (p.uit === 2) continue; if (!p.uit && !p.pijn && p.an < 55 && S.t > U.open + rij * .55 + (p.br ? .3 : 3)) { p.uit = 1; p.ux = Q.st[p.i]; p.ud = Q.dek ? (Q.sd?.[p.i] || 0) : 0; } rij++; if (p.uit !== 1) continue; const doel = p.ud ? Q.trap : Q.deur - .4 - (rij % 4) * .4, d = doel - p.ux; if (Math.abs(d) > .2) p.ux += Math.sign(d) * Math.min(Math.abs(d), 6.4 * dt); else if (p.ud) p.ud = Math.max(0, p.ud - dt * 1.6) < .05 ? 0 : p.ud - dt * 1.6; else if (S.t > U.vrij) { p.uit = 2; p.uw = S.t; U.vrij = S.t + (S.pas.length > 12 ? .34 : .5); U.weg++; zeg(S, 'eruit', p.i, U.weg); } } }
  if (S.nk === 'vuur') S.romp = Math.max(4, S.romp - dt * .25); if (U.weg < S.pas.length && U.t < U.tot) return; if ((U.na_ = (U.na_ || 0) + dt) < 1.2) return; l.vl = Math.round(U.weg / S.pas.length * 100) / 100; l.romp = Math.round(S.romp); S.fase = U.na; zeg(S, 'gered', U.weg, S.pas.length); zeg(S, U.na, 1);
}
/* waar iets dat je nu laat vallen op de grond komt */
export function mik(S, W) { if (W.taak === 'blus') { const h = Math.max(0, S.y - W.hoogte(S.x)); return S.x + S.vx * Math.sqrt(2 * h / GR) * .62; } let x = S.x, y = S.y, vx = S.vx, vy = Math.min(0, S.vy); for (let i = 0; i < 240 && y > W.hoogte(x); i++) { vx += ((S.wx || 0) * .5 - vx) * .09; vy += (-58 - vy) * .16; x += vx * .1; y += vy * .1; } return x; }
export const LUS = 112;   // straal van een looping
/* de opdracht onderweg */
function opdracht(S, W, x0, dt) {
  if (!S.tkn) S.tkn = W.aantal; const i = W.legVan(S.x), l = W.doelen(i), P = W.P, k = W.taak, agl = S.y - W.hoogte(S.x), af = (d) => { S.dl[d.n] = 1; S.tk++; S.mi[d.n] = 0; punt(S, S.pil, 4); zeg(S, 'taak', k, d.w || '', S.tk); };
  if (k === 'blus') { const st = W.stuk(S.x); if (st.k === 'water' && S.y < 30 && S.vx > 30 && S.wat < 1 && !S.gooi) { if (!S.schep) { S.schep = 1; zeg(S, 'schep'); } S.wat = Math.min(1, S.wat + dt / 1.8); if (S.wat >= 1) zeg(S, 'vol'); } else if (S.y > 60) S.schep = 0; if (S.gooi) { S.wat = Math.max(0, S.wat - dt / 1.5); const m = mik(S, W); for (const d of l) if (!(S.dl[d.n] >= 1) && Math.abs(m - d.x) < 760) { S.dl[d.n] = (S.dl[d.n] || 0) + dt / 1.5 * (agl < 420 ? 1.6 : .8); if (S.dl[d.n] >= 1) af(d); } if (S.wat <= 0) S.gooi = 0; } }
  else if (k === 'red') { S.hijs = 0; for (const d of l) if (!(S.dl[d.n] >= 1) && Math.abs(S.x - d.x) < 78 && S.y - d.y > 36 && S.y - d.y < 210 && Math.abs(S.vx) < 40) { S.hijs = d.n + 1; S.dl[d.n] = (S.dl[d.n] || 0) + dt / 3.2; if (S.dl[d.n] >= 1) { const n = S.pas.length; if (n < P.st) S.pas.push({ i: n, t: 'gered', tv: 66, an: 30, w: 'deken', ws: S.t, n: 0, srv: null, wc: 0, p: 100 + d.n * 37 + (S.o.seed % 5000) }); af(d); } } }
  else if (k === 'ijs') { if (S.grond && S.vx < 4) { const d = l.find((d) => S.x > d.van && S.x < d.van + 3400 && !(S.dl[d.n] >= 1)); if (d) { S.dl[d.n] = (S.dl[d.n] || 0) + dt / 1.8; if (S.dl[d.n] >= 1) af(d); } } }
  else if (k === 'show') for (const d of l) { if (S.dl[d.n] >= 1) continue; const y = S.y + P.hg * .5; if (d.w === 'ring' ? x0 < d.x && S.x >= d.x && Math.abs(y - d.y) < 74 : S.loop && S.loop.t > S.loop.T * .42 && S.loop.t < S.loop.T * .58 && Math.abs(S.x - d.x) < 190 && Math.abs(S.loop.y + P.hg * .5 - d.y) < 96) af(d); }
  for (let j = S.pk.length - 1; j >= 0; j--) { const q = S.pk[j]; if (q.y > q.h) { q.vx += ((S.wx || 0) * .5 - q.vx) * .9 * dt; q.vy += (-58 - q.vy) * 1.6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.h = W.hoogte(q.x); if (q.y <= q.h) { q.y = q.h; q.at = S.t; const d = l.find((d) => Math.abs(d.x - q.x) < 250 && !(S.dl[d.n] >= 1)); if (d) { q.ok = 1; af(d); } else zeg(S, 'naast'); } } else if (S.t - q.at > 14) S.pk.splice(j, 1); }
  for (const d of l) if (!(S.dl[d.n] >= 1) && !S.mi[d.n] && S.x > d.x + (k === 'ijs' ? 1500 : k === 'blus' ? 900 : 420) && !S.pk.some((q) => q.y > q.h && Math.abs(q.x - d.x) < 900)) { S.mi[d.n] = 1; S.mis = d.n + 1; zeg(S, 'taakmis', k); } else if (S.mi[d.n] && S.x < d.x - 600) { S.mi[d.n] = 0; if (S.mis === d.n + 1) S.mis = 0; }
}
/* een noodgeval waardoor je echt naar beneden moet */
function noodgeval(S, W, dt) {
  const N = S.leg < W.n ? W.nood(S.leg) : null; if (!S.nl) { if (!N || S.nlg === S.leg || S.grond || S.x < N.van || S.x > N.x - 2500) return; S.nlg = S.leg; S.nl = { k: N.k, x: N.x, L: N.L, at: S.t }; if (N.k === 'motoren') { S.pr = S.pr.filter((p) => p.e < 0); S.e = S.e.map(() => 1); S.tape = S.tape.filter((q) => !(q.e >= 0)); } if (N.k === 'gat') { S.romp -= 6; deuk(S, 'gat'); } if (N.k === 'ziek' && S.pas.length) S.nl.i = Math.floor(rnd(S) * S.pas.length); for (const p of S.pas) { p.an = Math.min(78, p.an + 26); p.br = 0; } S.mee = null; zeg(S, 'noodl', N.k); return; }
  const q = S.nl; if (q.k === 'vuur') S.romp -= dt * .16; else if (q.k === 'gat') S.romp -= dt * .08; if (q.k === 'motoren' && !q.op && q.x + 500 - S.x < (S.y - W.hoogte(q.x)) * 4.6) { q.op = 1; S.e = S.e.map(() => 0); zeg(S, 'laatste'); } if (S.x > q.x + q.L * .8 && !S.grond) { const p = W.plek(S.x); q.x = p.x; q.L = p.L; if (q.k === 'motoren' && !q.op) { q.op = 1; S.e = S.e.map(() => 0); } zeg(S, 'noodmis'); }
}
/* ---------- één stapje ---------- */
export function stap(S, W, inp, dt = DT) {
  if (S.fase !== 'vlucht') { if (S.fase === 'crash') { S.t += dt; S.vx *= .985; } else if (S.fase === 'uit') ontruim(S, dt); return; } const x0_ = S.x; const o = S.o, P = W.P, echt = o.mo === 'echt', simpel = o.mo !== 'echt', ch = o.mo === 'chaos'; S.t += dt; if (!S.grond || S.vx > 5) S.legT += dt; S.dem = 0;
  let p = G(inp.p || 0, -1, 1); if (S.gek && S.t > S.gek.tot) { S.gek = null; zeg(S, 'gekuit'); } if (S.gek?.k === 'omkeer') p = -p; S.thr = G(S.thr + (inp.g || 0) * (P.heli ? .42 : .62) * dt, 0, 1); const h0 = W.hoogte(S.x), agl = S.y - h0, cel = S.grond ? null : W.cel(S.x, S.y); S.cel = cel?.k || '';
  // de copiloot (of het vliegtuig zelf, als je niet in Realistisch vliegt) regelt de kleppen; in Chaos ook de wielen
  const doel = W.bij(S.x), af = doel.x - S.x; if (simpel || o.co) { S.fl = agl < 420 && af < 5200 && af > -doel.L && S.leg < 1e8 && !(S.grond && S.vx < 5) && S.x > W.haven(doel.i ? doel.i - 1 : 0).x + 4000 ? (Math.hypot(S.vx, S.vy) < P.vs * 1.75 ? 2 : 1) : S.grond || agl < 160 ? 1 : 0; if (ch || o.co) { const wil = agl < 330 && (af < 3600 || S.x < W.haven(S.leg).x + W.haven(S.leg).L) ? 1 : 0; if (wil !== S.gw && !S.grond) { S.gw = wil; if (o.co) zeg(S, 'co', wil ? 'wielin' : 'wieluit'); } } }
  if (P.vast) { S.gw = 1; S.gr = 1; } else if (!heeft(S, 'wiel')) S.gr = G(S.gr + (S.gw ? 1 : -1) * dt / 2.2, 0, 1); if (S.grond) S.gr = S.onder && S.onder !== 'baan' ? S.gr : 1;
  // wind en onrust
  const T = S.t, sd = o.seed % 97, on = (echt ? .55 : ch ? .5 : .32) * [.7, 1, 1.35][o.pr] * (o.soort === 'les' ? .25 : 1) + (cel?.k === 'storm' ? 1.5 : cel?.k === 'wind' ? .5 : 0) + (S.gek?.k === 'zweef' ? .4 : 0), wx = Math.sin(sd) * (echt ? 20 : 11) + (cel?.k === 'wind' ? cel.s : 0) + on * 7 * Math.sin(T * .9 + sd), wy = on * 17 * (Math.sin(1.9 * T + sd) + .6 * Math.sin(3.7 * T) + .8 * Math.sin(.6 * T + 2)) / 2.1 * G(agl / 90, .1, 1); S.on = on; S.wx = Math.round(wx);
  // motoren en brandstof
  let pw = 0; for (const e of S.e) pw += e > 0 ? .5 + e / 200 : 0; pw /= S.e.length; if (S.nl?.k === 'motoren') pw = S.nl.op ? 0 : .52 + .1 * Math.sin(S.t * 9); S.pw = pw; if (S.brand <= 0) pw = 0; S.brand = Math.max(0, S.brand - dt * (.22 + .78 * S.thr) * (S.e.some((x) => x > 0) ? 1 : 0) / ((EINDELOOS(o) ? 270 : Math.max(220, 50 + 1.35 * W.sec(0)) * (o.kl ? 1.5 : 1)) * P.tank * (1 + (o.up?.[3] || 0) * .16)) - (heeft(S, 'lek') ? dt * .0075 * Math.min(1, 220 / (EINDELOOS(o) ? 220 : W.sec(0))) : 0));
  if (S.brand < .15 && !S.w1) { S.w1 = 1; zeg(S, 'brandlaag'); } else if (S.brand > .3) S.w1 = 0; if (S.brand <= 0 && !S.w2) { S.w2 = 1; zeg(S, 'brandop'); } else if (S.brand > 0) S.w2 = 0;
  const w = o.la === 'vracht' ? (P.laad ? 1.06 : 1.12) : o.la === 'leeg' ? .92 : 1, Gr = GR * w * (S.gek?.k === 'zweef' ? .35 : 1), K = kk(S, P), cd = .7 * P.acc / (P.vc * P.vc) * .92, vsN = vsNu(S), st = heeft(S, 'stuur') ? .4 : 1, Tk = P.acc * (1 + (o.up?.[0] || 0) * .07) * S.thr * pw * (S.kaas ? .3 : 1) * G(1 - (S.y - 2300) / 500, 0, 1), traag = S.gek?.k === 'traag' ? .5 : 1; dt *= traag;
  if (P.heli) return heli(S, W, { p, dt, traag, pw, wx, wy, agl, x0_, doel, cel });
  const ax = S.vx - (S.grond ? wx * .3 : wx), ay = S.vy - wy, v = Math.max(1, Math.hypot(ax, ay)), ga = Math.atan2(ay, ax), need = GR * w / (K * v * v) - .07 * S.fl, last = heeft(S, 'lading') ? .07 * Math.sin(T * .7) : 0;
  if (S.grond) {
    const st0 = W.stuk(S.x); if (!S.onder && st0.h?.wt) S.onder = 'drijf'; const steiger = st0.h?.wt && S.tik ? st0.h.x + st0.h.L * .62 : 0; if (steiger && S.x < steiger - 8 && S.vx < 130) S.vx = Math.max(S.vx, G((steiger - S.x) * .6, 0, 120)); const wiel = S.gr > .5 || S.onder === 'drijf', rem = (inp.rem || (simpel && S.thr < .06)) && S.vx > 0 && !(steiger && S.x < steiger - 8) ? 1 : 0, wr = wiel ? (S.onder === 'baan' || !S.onder ? 1.5 : S.onder === 'ski' ? 4 : 9) : S.onder === 'water' ? 46 : 34; const flap = cd * v * v * (1 + .35 + .2 * S.fl); S.vx = Math.max(0, S.vx + (Tk - flap - (S.vx > .5 ? wr + rem * (30 + (o.up?.[2] || 0) * 3) : 0)) * dt); S.x += S.vx * dt; S.th += ((p > 0 && S.vx > P.vs * .82 ? .17 : 0) - S.th) * dt * 3; S.y = W.hoogte(S.x); S.g = 1; S.rem = rem; if (echt) { S.vz += ((inp.r || 0) * 34 - S.vz) * dt * 2; S.z += S.vz * G(S.vx / 90, 0, 1) * dt; } else S.z *= 1 - dt;
    const lift = K * v * v * Math.min(.28 + .07 * S.fl, S.th + .07 * S.fl + .02); if (lift > Gr * 1.01 && p > 0 && v > vsN * (simpel ? 1.24 : 1.02)) { S.grond = 0; S.onder = ''; S.tik = null; S.vy = simpel ? 16 : 9; S.y += 1; zeg(S, 'los'); S.apy = S.y; }
    const nu = W.stuk(S.x); if (S.grond && nu.k !== 'baan' && !(S.onder === 'drijf' && nu.k === 'water') && !(S.onder === 'ski' && SNEEUW.includes(nu.k))) { if (S.onder === 'drijf' || S.onder === 'ski') S.onder = 'veld'; if (!S.onder || S.onder === 'baan') { S.onder = 'veld'; zeg(S, 'berm'); } const g = ZACHT[nu.k]; if (S.vx > 40 && !S.nl) S.romp -= dt * 7; if ((!g && !nu.vlak) || W.top(S.x) - S.y > 40 || (g === 'water' && !P.drijf && !S.nl && S.vx > 90)) return crash(S, nu.k); if (S.romp <= 0) return crash(S, 'hard'); }
    if (S.vx < 3 && (S.tik || (nu.k !== 'baan' && !['ski', 'drijf'].includes(S.onder)))) { S.vx = 0; S.stil += dt; if (!S.tik) S.tik = { t: S.t, vy: 30, k: 'veld', mid: 0, i: -1, wiel: 1 }; if (S.stil > .8) { S.stil = 0; gestopt(S, W); } } else S.stil = 0; const H_ = W.haven(S.leg); if (S.tik && S.tik.i > S.leg) S.leg = S.tik.i; void H_;
  } else if (S.loop) {
    const l = S.loop; l.t += dt; const a = Math.min(1, l.t / l.T) * Math.PI * 2, nx = l.x + l.v * .3 * l.t + LUS * Math.sin(a), ny = l.y + LUS * (1 - Math.cos(a)); S.vx = (nx - S.x) / dt; S.vy = (ny - S.y) / dt; S.x = nx; S.y = ny; S.th = a; S.g = 2; if (l.t >= l.T) { S.loop = null; S.th = 0; S.vy = 0; S.vx = l.v * .98; S.apy = S.y; for (const q of S.pas) q.an = Math.min(100, q.an + 14); } if (S.y < W.top(S.x) - 4) crash(S, W.stuk(S.x).k);
  } else {
    const hulp = simpel || S.ap; let vyd = 0;
    if (hulp) { if (S.ap && !p) vyd = G((S.apy - S.y) * .35, -34, 34); else vyd = p > 0 ? p * .29 * P.vc : p * .36 * P.vc; if (p) S.apy = S.y; else if (!S.ap && simpel) vyd = G((S.apy - S.y) * .3, -26, 26);
      if (v < vsN * 1.12) vyd = Math.min(vyd, -(vsN * 1.12 - v) * 2.2); if (v < vsN * 1.1 && agl > 40 && !S.w3) { S.w3 = 1; zeg(S, 'traag'); } else if (v > vsN * 1.35) S.w3 = 0;
      const bod = W.stuk(S.x); if (simpel && agl < 150 && p <= 0 && !(W.taak === 'blus' && S.vx > P.vc * .9 && 0) && (bod.k === 'baan' || bod.vlak || ZACHT[bod.k])) vyd = Math.max(vyd, -((ch ? 13 : 18) + agl * .42));   // vlak boven de grond vangt het vliegtuig zichzelf een beetje op
      const tt = Math.min(Math.asin(G(vyd / v, -.5, .42)) + G(need, -.12, .25) + (vyd - S.vy) / v * .45, ga + .235 - .07 * S.fl * .3); S.th += G(tt - S.th, -1.5 * st * dt, 1.5 * st * dt); }
    else { S.th += p * .62 * st * dt + (ga + need - S.th) * .16 * dt; S.th = G(S.th, -.7, .75); if (v < vsN * 1.08 && agl > 40 && !S.w3) { S.w3 = 1; zeg(S, 'traag'); } else if (v > vsN * 1.3) S.w3 = 0; }
    S.th += last * dt * 1.6; let al = S.th - ga, cl = al + .07 * S.fl; S.over = 0; if (al > .28) { cl = Math.max(.06, .28 + .07 * S.fl - (al - .28) * 2.4); S.over = 1; if (!hulp) S.th -= dt * .5; } if (cl < -.2) cl = -.2; const L = K * v * v * cl * (agl < 45 ? 1 + (1 - agl / 45) * .1 : 1), D = cd * v * v * (1 + .35 * S.gr + .22 * S.fl + S.ijs * .5 + (S.kaas ? 1.4 : 0) + (S.over ? 1 : 0)), c = Math.cos(ga), s = Math.sin(ga);
    S.vx += (Tk * Math.cos(S.th) - D * c - L * s) * dt; S.vy += (Tk * Math.sin(S.th) - D * s + L * c - Gr + (S.trek ? 40 : 0)) * dt; S.vx = Math.max(10, S.vx); S.g += (L / GR / w - S.g) * Math.min(1, dt * 6); S.x += S.vx * dt; S.y += S.vy * dt; if (S.y > S.max) S.max = S.y;
    if (echt) { const zij = Math.sin(T * .11 + sd) * 15 + Math.sin(T * .37) * 7 * on, scheef = S.e.length > 1 ? S.e.reduce((a, e, i) => a + (e > 0 ? 0 : (i % 2 ? 1 : -1)), 0) * 9 * S.thr : 0; S.zw = Math.round(zij); if (S.ap || o.co) { S.vz += (G(-S.z * .7, -26, 26) - S.vz) * dt * 1.6; } else S.vz += ((inp.r || 0) * 46 + zij + scheef - S.vz) * dt * 1.4; S.z = G(S.z + S.vz * dt, -240, 240); } else S.z *= 1 - Math.min(1, dt);
    const bd = W.stuk(S.x), top = W.top(S.x), h1 = W.hoogte(S.x, bd); if (S.y <= h1) raakGrond(S, W, bd); else if (S.y < top - 4) crash(S, bd.k);
    // de laatste landingsbaan voorbij: vanzelf een rondje
    const E = W.n < 1e8 ? W.haven(W.n) : null; if (E && S.x > E.x + E.L + 5200 && !S.nl) doorstart(S, W); else if (E && S.x > E.x + E.L + 300 && !S.w4) { S.w4 = 1; zeg(S, 'voorbij'); }
    const gz = doel.x - S.x; if (gz < 5600 && gz > 0 && S.wl !== doel.i) { S.wl = doel.i; zeg(S, 'nader'); } if (o.co && echt) { if (agl < 160 && S.vy < -40 && !S.w5) { S.w5 = 1; zeg(S, 'co', 'hard'); } else if (agl > 260) S.w5 = 0; }
  }
  dt /= traag; if (S.fase === 'vlucht') rest(S, W, dt, cel, x0_, af);
}
/* alles wat voor een vliegtuig en een helikopter hetzelfde gaat: weer, problemen, passagiers en opdrachten */
function rest(S, W, dt, cel, x0_, af) {
  const o = S.o, ch = o.mo === 'chaos';
  if (cel?.k === 'ijs') { S.ijs = Math.min(1, S.ijs + dt * .032); if (S.ijs > .3 && !heeft(S, 'ijs')) probleem(S, 'ijs'); } else if (S.ijs && !heeft(S, 'ijs')) S.ijs = Math.max(0, S.ijs - dt * .03); if (cel?.k === 'storm' && rnd(S) < dt * .055) { S.romp -= 3; zeg(S, 'bliksem'); for (const q of S.pas) q.an = Math.min(100, q.an + 12); if (rnd(S) < .7) probleem(S, uitL(S, ['stroom', 'stroom', 'motor', 'brand'])); }
  // problemen die erger worden
  for (const q of S.pr) { const a = S.t - q.at; if (q.k === 'brand') { if (a > 9) S.romp -= dt * 1.1; if (a > 42) { q.k = 'motor'; S.romp -= 12; zeg(S, 'knal'); } } else if (q.k === 'keuken' && a > 22) S.romp -= dt * .7; else if (q.k === 'raam' && S.y > 900) S.romp -= dt * .16; else if (q.k === 'geit') S.romp -= dt * .1; }
  for (let i = S.tape.length - 1; i >= 0; i--) { const q = S.tape[i]; if (S.t > q.at) { S.tape.splice(i, 1); if (rnd(S) < .62) { zeg(S, 'tapelos', q.k); probleem(S, q.k, { e: q.e >= 0 ? q.e : undefined }); } } }
  if (o.kl) opdracht(S, W, x0_, dt); else if (o.nw) noodgeval(S, W, dt); if (S.bzk === 'stiekem' && S.legT > 38 && !S.grond && !S.nl) { S.bzk = ''; probleem(S, 'stiekem'); }
  if (o.soort !== 'les' && !S.grond && !S.nl) { S.np -= dt; const dicht = af > 0 && af < 2600; if (S.np <= 0) { S.np = wacht(S); if (!(dicht && rnd(S) < .7) && S.pr.length < 2 + (ch ? (W.taak ? (W.P.st > 1 ? 1 : 0) : 2) : 0) + (o.pr > 1 ? 1 : 0) && !(W.taak && S.e.length && S.e.every((x) => x <= 0))) { kiesProbleem(S, W); if (ch && !W.taak && rnd(S) < .3) kiesProbleem(S, W); } } dingen(S, W, dt); }
  if (S.pas.length) passagiers(S, W, dt); samen(S, W, dt); if (S.wil && S.t - S.wilT > 7) { S.pil = S.wil; S.wil = ''; zeg(S, 'stuur', S.pil); } if (S.romp <= 0) crash(S, 'schade');
}
/* een helikopter: gas = vooruit (onderaan een beetje achteruit, daarboven stil hangen), omhoog en omlaag = recht omhoog en omlaag */
export const heliV = (thr, vc) => (thr < .13 ? -(.13 - thr) / .13 * 55 : thr < .27 ? 0 : (thr - .27) / .73 * vc);
function heli(S, W, q) {
  let { pw } = q; const { p, dt, traag, wx, wy, agl, x0_, cel } = q, P = W.P, o = S.o, kan = S.brand > 0 && !S.nl?.op; if (kan) pw = Math.max(pw, .42); S.over = 0; S.rem = 0; S.fl = 0;
  if (S.grond) {
    S.vx *= 1 - Math.min(1, dt * 3.4); S.x += S.vx * dt; S.y = W.hoogte(S.x); S.th += (0 - S.th) * dt * 4; S.g = 1; const nu = W.stuk(S.x); if (p > 0 && kan) { S.grond = 0; S.onder = ''; S.tik = null; S.stil = 0; S.vy = 12; S.y += 1; S.apy = S.y + 40; zeg(S, 'los'); }
    else if (Math.abs(S.vx) < 3 && S.tik) { S.vx = 0; S.stil += dt; if (nu.k === 'water' && !S.nl) return crash(S, 'water'); if (S.stil > .9) { S.stil = 0; gestopt(S, W); } }
  } else {
    let wv = p > 0 ? p * 88 : p * 80; if (p) S.apy = S.y; else wv = G((S.apy - S.y) * .8, -26, 26); if (p < 0 && agl < 90) wv = Math.max(wv, -(13 + agl * .5)); if (!kan) wv = agl < 60 && p > 0 ? -14 : -44; else wv *= .55 + .45 * Math.min(1, pw); if (S.y > 2250) wv = Math.min(wv, 0); const vv = S.vy; S.vy += (wv + wy * .7 + (S.trek ? 30 : 0) - S.vy) * Math.min(1, dt * 2.6); const wilx = heliV(S.thr, P.vc * (1 + (o.up?.[0] || 0) * .05)) * (kan ? .5 + .5 * Math.min(1, pw) : .4) * (S.kaas ? .4 : 1) + wx * .25; S.vx += G((wilx - S.vx) * 1.7, -70, 58) * dt * (heeft(S, 'stuur') ? .5 : 1); S.th += (-S.vx / P.vc * .2 - S.th) * Math.min(1, dt * 3) + (heeft(S, 'lading') ? Math.sin(S.t * 2) * .0016 : 0); S.g += (1 + (S.vy - vv) / dt / GR - S.g) * Math.min(1, dt * 5); S.x += S.vx * dt; S.y += S.vy * dt; if (S.y > S.max) S.max = S.y; S.z *= 1 - Math.min(1, dt);
    const bd = W.stuk(S.x), top = W.top(S.x), h1 = W.hoogte(S.x, bd); if (S.y <= h1) raakGrond(S, W, bd); else if (S.y < top - 4) crash(S, bd.k); const E = W.n < 1e8 ? W.haven(W.n) : null; if (E && S.x > E.x + E.L + 5200) doorstart(S, W); const B = q.doel, gz = B.x - S.x; if (gz < 5600 && gz > 0 && S.wl !== B.i) { S.wl = B.i; zeg(S, 'nader'); }
  }
  if (S.fase === 'vlucht') rest(S, W, dt / traag, cel, x0_, q.doel.x - S.x);
}
/* een drone met een pakketje of een tankvliegtuig: ernaast blijven vliegen */
function samen(S, W, dt) {
  const m = S.mee; if (m) { m.t += dt; const wacht_ = m.k === 'tank' ? 5 : 6; if (m.t > wacht_ && !m.er) { m.er = 1; m.y = S.y + 90; m.t0 = m.t; zeg(S, 'er', m.k); } if (m.er) { const d = S.y + vlieg(S.o.v).hg - m.y; m.y += (G(-d * -.1, -18, 18) + Math.sin(m.t * .9) * 13) * dt; m.y = Math.max(m.y, W.hoogte(S.x) + 170); m.raak = Math.abs(d) < BOX ? 1 : 0; m.p = G(m.p + (m.raak ? dt / (m.k === 'tank' ? 6 : 3.5) : -dt * .06), 0, 1); if (m.p >= 1) { if (m.k === 'tank') { S.brand = 1; } else { S.inv[m.d] = (S.inv[m.d] || 0) + 1; } zeg(S, 'gelukt', m.k, m.d || ''); S.mee = null; } else if (m.t - m.t0 > 55) { zeg(S, 'gemist', m.k); S.mee = null; } } if (S.mee && S.grond) S.mee = null; }
  else if (S.o.soort === 'eind' && S.brand < .42 && !S.grond && S.y > 350) { S.mee = { k: 'tank', t: 0, p: 0, y: 0 }; zeg(S, 'tank'); }
}
export function terugTaak(S, W) { const d = S.mis && W.doelen(Math.floor((S.mis - 1) / 10)).find((q) => q.n === S.mis - 1); if (!d || S.dl[d.n] >= 1) return false; S.x = d.van - 2300; S.y = Math.max(460, W.top(S.x) + 220); S.vy = 0; S.vx = Math.max(S.vx, W.P.vs * 1.4); S.th = .03; S.apy = S.y; S.legT += 14; S.brand = Math.max(0, S.brand - .04); for (const q of W.doelen(Math.floor(d.n / 10))) S.mi[q.n] = 0; S.mis = 0; S.obs = []; S.pk = []; S.leg = Math.floor(d.n / 10); zeg(S, 'rondje'); return true; }
export function doorstart(S, W) { const E = W.haven(W.n < 1e8 ? W.n : W.bij(S.x).i); S.x = E.x - 5600; S.y = Math.max(480, W.top(S.x) + 200); S.vy = 0; S.vx = Math.max(S.vx, W.P.vs * 1.5); S.th = .05; S.apy = S.y; S.legT += 14; S.brand = Math.max(0, S.brand - .05); S.w4 = 0; S.wl = -1; S.obs = []; S.z = S.o.mo === 'echt' ? (rnd(S) - .5) * 120 : 0; zeg(S, 'rondje'); }
/* ---------- wat de mensen aan boord doen ---------- */
const munt = (S) => S.o.munt - S.uitg - S.rk;
export const repPrijs = (S) => { const v = vlieg(S.o.v); return Math.round((100 - S.romp) / 100 * 16 * v.bet + S.pr.length * 4 * v.bet); };
export function doe(S, W, pid, m) {
  const c = S.crew[pid]; if (!c) return; const pil = S.pil === pid, a = m.a;
  if (a === 'verder' && S.fase === 'stop') { if (S.pr.some((p) => p.e >= 0) && S.e.every((x) => x <= 0)) return; const l = S.land[S.land.length - 1], i = l.i >= 0 ? l.i : W.bij(S.x).i, H_ = W.haven(i); S.leg = i; S.x = H_.x + 60; S.y = 0; S.vx = S.vy = S.th = S.z = S.vz = 0; S.thr = 0; S.grond = 1; S.onder = H_.wt ? 'drijf' : ''; S.gr = S.gw = 1; S.legT = 0; S.nl = null; S.uit = null; S.loop = null; S.mis = 0; if (W.P.heli) { S.thr = .2; S.pas = []; } S.brand = 1; S.fase = 'vlucht'; S.np = wacht(S) + 8; S.no = 10; S.w4 = 0; S.pr = S.pr.filter((p) => p.k !== 'wiel'); for (const p of S.pas) { p.br = 0; p.uit = 0; p.pijn = 0; } if (S.o.la === 'pax' && EINDELOOS(S.o)) instappen(S); for (const p of S.pas) { p.n = S.t + 10 + p.i * 3; p.w = null; p.srv = null; p.wc = 0; } zeg(S, 'verder'); return; }
  if (S.fase === 'stop') { if (a === 'rep') { const k = repPrijs(S); if (k > munt(S)) return; S.rk += k; S.romp = 100; S.sch = []; S.pr = []; S.tape = []; S.ijs = 0; S.e = S.e.map(() => 100); zeg(S, 'gemaakt'); } else if (a === 'bij' && PRIJS[m.k]) { if (munt(S) < PRIJS[m.k] || (S.inv[m.k] || 0) >= 30) return; S.uitg += PRIJS[m.k]; S.bk[m.k] = (S.bk[m.k] || 0) + 1.25; S.inv[m.k] = (S.inv[m.k] || 0) + 1; zeg(S, 'koop', m.k); } else if (a === 'klaar') herstelMet(S, pid, m); else if (a === 'pak' || a === 'los') pakken(S, pid, m); return; }
  if (a === 're' && S.fase !== 'crash') { c.re = [G(+m.v || 0, 0, 2) | 0, S.t]; zeg(S, 're', pid, c.re[0]); return; }
  if (a === 'ga') { neem(S, pid, m.l); return; } if (['geef', 'haal', 'schrap'].includes(a) && bezet(S, pid, a === 'geef' ? 'pas' : a, m.i)) return;
  if (S.fase === 'uit') { const p = S.pas[m.i]; if (a === 'luik' && !S.uit.open) { S.uit.open = S.t; punt(S, pid, 2); zeg(S, 'luik', pid); } else if (a === 'haal' && S.uit.open && p && !p.uit) { p.uit = 1; const Q = plan(S.o); p.ux = Q.st[p.i]; p.ud = Q.dek ? Q.sd?.[p.i] || 0 : 0; punt(S, pid, 1); } return; }
  if (S.fase !== 'vlucht') return; if (a === 'schrap' && S.nl) { const Q = plan(S.o); for (const q of S.pas) if (!q.br && Math.abs(q.i - m.i) < 2 && (!Q.sd || Q.sd[q.i] === Q.sd[m.i])) { q.br = 1; q.an = Math.max(0, q.an - 10); punt(S, pid, 1); } zeg(S, 'schrap', pid, m.i); return; }
  if (a === 'gooi' && !S.grond) { if (W.taak === 'blus') { if (S.wat > .12 && !S.gooi) { S.gooi = 1; zeg(S, 'gooi', 'blus'); } } else if (W.taak === 'pak' && S.pkn > 0 && !S.pk.some((q) => S.t - q.t0 < 1)) { S.pkn--; S.pk.push({ x: S.x, y: S.y, vx: S.vx, vy: Math.min(0, S.vy), h: -1e4, t0: S.t }); zeg(S, 'gooi', 'pak'); } return; }
  if (a === 'lus' && S.o.v === 'kolibrie' && !S.grond && !S.loop && S.pw > .3) { const v = Math.hypot(S.vx, S.vy); if (v < W.P.vs * 1.3) { zeg(S, 'langzaam'); return; } S.loop = { t: 0, T: G(LUS * 2 * Math.PI / v, 2.4, 4), x: S.x, y: S.y, v }; S.vy = 0; zeg(S, 'lus'); return; }
  if (pil) { if (a === 'gas') S.thr = G(+m.v || 0, 0, 1); else if (a === 'wiel' && !S.grond && !W.P.vast) { if (heeft(S, 'wiel')) { zeg(S, 'klem'); return; } S.gw = S.gw ? 0 : 1; zeg(S, 'wielen', S.gw); } else if (a === 'klep') S.fl = G(Math.round(+m.v || 0), 0, 2); else if (a === 'ap') { S.ap = m.v && (S.o.mo !== 'echt' || S.o.co) ? 1 : 0; S.apy = S.y; } else if (a === 'door' && !S.grond && terugTaak(S, W)) return; else if (a === 'door' && !S.grond && W.bij(S.x).x - S.x < 5000) doorstart(S, W); else if (a === 'geefstuur' && S.crew[m.naar]) { S.pil = m.naar; S.wil = ''; S.ap = 0; zeg(S, 'stuur', m.naar); } else if (a === 'neestuur') S.wil = ''; }
  else if (a === 'wilstuur') { if (!S.wil && !(S.crew[S.pil])) S.pil = pid; else if (!S.wil) { S.wil = pid; S.wilT = S.t; zeg(S, 'wil', pid); } }
  if (a === 'pak' || a === 'los') pakken(S, pid, m); else if (a === 'klaar') herstelMet(S, pid, m);
  else if (a === 'geef') { const p = S.pas[m.i]; if (!p || !p.w || p.srv || p.wc) return; if (p.w === 'warm') { S.temp = Math.min(1, S.temp + 1); klaarPas(S, p, pid); for (const q of S.pas) if (q.w === 'warm') klaarPas(S, q, pid); return; } if (p.w === 'koud') { S.temp = Math.max(-1, S.temp - 1); klaarPas(S, p, pid); for (const q of S.pas) if (q.w === 'koud') klaarPas(S, q, pid); return; } if (p.w === 'wc') { if (S.riem) { zeg(S, 'riemvast', pid); return; } if (S.wc > 0) { zeg(S, 'wcvol', pid); return; } S.wc = 1; } const n = WENS[p.w]; if (n) { if (!(over(S, pid, n) > 0)) { zeg(S, 'op', pid, n); return; } S.inv[n]--; S.gebr[n] = (S.gebr[n] || 0) + 1; } p.srv = { pid, t: p.w === 'wc' ? .5 : p.w === 'praat' ? 2.4 : 1.4 }; c.x = -1; c.st = p.i; }
  else if (a === 'omr') { if (m.v === 3) { if (!S.nl || S.nl.om) return; S.nl.om = 1; for (const p of S.pas) if (p.an < 52) p.br = 1; zeg(S, 'omroep', pid, 3, 1); return; } if (S.omr > 0) return; S.omr = 24; const goed = m.v === 1 ? S.on < .9 : m.v === 2 ? S.pr.length > 0 || S.on >= .9 : true; for (const p of S.pas) { const g = m.v === 0 ? 20 : goed ? 32 : -6; p.an = G(p.an - g, 0, 100); if (m.v === 1 && goed) p.tv = Math.min(100, p.tv + 3); if (p.w === 'praat') klaarPas(S, p, pid); } zeg(S, 'omroep', pid, m.v, goed ? 1 : 0); punt(S, pid, 1.5); }
  else if (a === 'riem') { S.riem = S.riem ? 0 : S.t; zeg(S, 'riem', S.riem ? 1 : 0); }
  else if (a === 'bestel' && PRIJS[m.k]) { const pr = Math.round(PRIJS[m.k] * (m.nu ? 1.5 : .8)); if (munt(S) < pr) { zeg(S, 'arm', pid); return; } if (m.nu) { if (S.mee || S.grond) return; S.bd[m.k] = (S.bd[m.k] || 0) + 1; S.mee = { k: 'drone', d: m.k, t: 0, p: 0, y: 0 }; } else { if (S.klaar.length > 11) return; S.bk[m.k] = (S.bk[m.k] || 0) + 1; S.klaar.push(m.k); } S.uitg += pr; zeg(S, 'besteld', m.k, m.nu ? 1 : 0); }
}
function pakken(S, pid, m) { const p = S.pr.find((q) => q.id === m.id); if (!p) return; if (m.a === 'los') { if (p.wie === pid) p.wie = ''; return; } if (bezet(S, pid, 'pr', p.id)) return; for (const q of S.pr) if (q.wie === pid) q.wie = ''; p.wie = pid; S.crew[pid].st = -1; S.crew[pid].x = p.pl; }
function herstelMet(S, pid, m) { const p = S.pr.find((q) => q.id === m.id); if (!p || (p.wie && p.wie !== pid && S.crew[p.wie])) return; const d = DEELVAN[p.k], tape = d && !(m.deel && S.inv[d] > 0); if (d && !tape) { S.inv[d]--; S.gebr[d] = (S.gebr[d] || 0) + 1; } herstel(S, p.id, pid); if (tape) deuk(S, 'tape'); if (tape) S.tape.push({ k: p.k, e: p.e, at: S.t + 26 + rnd(S) * 50 }); zeg(S, 'gefixt', p.k, pid, tape ? 1 : 0); }
/* wie er aan boord zijn; wie weg is laat het stuur los */
export function ploeg(S, ps) { const n = {}; for (const p of ps) { n[p.id] = S.crew[p.id] || { n: p.n, k: p.k || 0, x: .3, st: -1 }; if (p.u) n[p.id].u = p.u; } S.crew = n; for (const q of S.pr) if (q.wie && !n[q.wie]) q.wie = ''; if (!n[S.pil]) { S.pil = ps[0]?.id || ''; zeg(S, 'stuur', S.pil); } if (S.wil && !n[S.wil]) S.wil = ''; }
/* eindeloos: op welke plek van de kaart je het laatst geland bent */
const geland = (S) => { const l = S.land[S.land.length - 1]; return l.nood ? '' : new Wereld(S.o).thema(Math.max(0, l.i)); };
export function uitslag(S) { return { v: S.o.v, mo: S.o.mo, xc: S.o.xc && S.o.mo === 'chaos' ? 1 : 0, pr: S.o.pr, la: S.o.la, gv: S.o.gv, soort: S.o.soort, naar: S.o.doel, ...(EINDELOOS(S.o) && S.land.length ? { waar: geland(S) } : {}), crash: S.fase === 'crash' ? 1 : 0, sec: Math.round(S.t), land: S.land.map(({ vy, mid, nood, romp, sec, tv, n, tijd, ng, vl }) => ({ vy, mid, nood, romp, sec, tv, n, tijd, ...(ng ? { ng, vl } : {}) })), ...(S.o.kl ? { kl: 1, tk: [S.tk, S.tkn || S.tk] } : {}), wtr: S.wtr || 0, bz: S.bz ? 1 : 0, fix: S.fix, gaf: S.gaf, glij: S.glij, romp: Math.max(0, Math.round(S.romp)), op: S.gebr, bd: S.bd, bk: S.bk, rk: S.rk }; }
export const deelVan = (S, pid) => { const l = Object.keys(S.crew), n = l.length, s = l.reduce((a, p) => a + (S.bij[p] || 0), 0); return n < 2 || !s ? 1 : G(.75 + .25 * (S.bij[pid] || 0) / (s / n), .75, 1.25); };
/* een simpele automatische vlieger: voor de demo op de beginpagina, de copiloot en de tests */
export function vanzelf(S, W) {
  if (W.P.heli) return vanzelfHeli(S, W); if (S.loop) return { p: 0, g: 0, rem: 0 };
  const T_ = W.taak, D_ = T_ ? W.doelen(Math.min(S.leg, W.n - 1)).find((d) => !(S.dl[d.n] >= 1) && S.x < d.x + (T_ === 'ijs' ? 1500 : 200)) : null, post = T_ === 'ijs' && D_ && S.x < D_.van + 2600 ? D_ : null, H_ = W.haven(Math.min(W.n, S.leg + 1)); let B = S.nl ? S.nl : post ? { x: D_.van + (D_.w === 'berg' ? 520 : 0), L: 2200 } : H_; if (S.o.wt === 2 && !T_ && !S.nl && B === H_) { const A = W.haven(S.leg), s = W.stuk(S.x + 3200); if (s.k === 'water' && s.L > 2200 && s.x + s.L - S.x > 3400 && S.x > A.x + (H_.x - A.x) * .3) S.vw = [s.x + 200, s.L - 200]; if (S.vw && S.x < S.vw[0] + S.vw[1] * .5) B = { x: S.vw[0], L: S.vw[1] }; else S.vw = null; }
  if (S.grond && post && S.x > D_.van && !(S.dl[post.n] >= 1) && (S.tik || S.vx < 60)) return { p: 0, g: -1, rem: 1 }; const bod_ = post && post.w === 'berg' ? 210 : 0, P = W.P, af = B.x - S.x, simpel = S.o.mo !== 'echt', agl = S.y - W.hoogte(S.x), v = Math.hypot(S.vx, S.vy); let top = 0; for (let d = 200; d < 2200; d += 200) top = Math.max(top, W.top(S.x + d)); if (S.grond) { if (S.tik && !(T_ === 'blus' && S.vx > 60 && W.stuk(S.x).k === 'water') && !(T_ === 'ijs' && S.onder === 'ski')) return { p: 0, g: -1, rem: 1 }; return { p: S.vx > P.vs * 1.12 ? .8 : 0, g: 1 }; }
  let wil = 1150; for (const c of W.weer(W.legVan(S.x))) if (c.k !== 'mist' && c.k !== 'wind' && c.x < S.x + 2600 && c.x + c.L > S.x) wil = c.y > 700 ? Math.max(top + 160, c.y - 160) : c.y + c.H + 140; const glij = Math.max(0, af + B.L * .16) * .155 + bod_; let a = null, dicht = 0; wil = Math.max(Math.min(wil, glij + 8), af > 2600 ? top + 130 : -40); if (wil > 1900) wil = 1900;
  if (D_ && !post && T_ !== 'ijs' && af > 2600) {
    const dx = D_.x - S.x; let t2 = 0; for (let d = 0; d < 900; d += 90) t2 = Math.max(t2, W.top(S.x + d));
    if (T_ === 'blus') { const mx = D_.van; if (S.wat < .97 && S.x < mx + 2700 && !S.gooi && !(D_.n in S.dl)) { const v = S.x < mx + 80 ? Math.max(t2 + 46, (mx + 100 - S.x) * .15 + 12) : 6; if (v < wil || S.x > mx) { wil = v; dicht = 1; } } else if (S.wat > .1) { wil = S.x < D_.x + 700 ? Math.max(t2 + 170, 300) : wil; if (Math.abs(mik(S, W) - D_.x) < 420 && !S.gooi) a = { a: 'gooi' }; } }
    else if (T_ === 'pak') { if (dx < 3400) wil = Math.max(t2 + 170, 330); if (Math.abs(mik(S, W) - D_.x) < 130 && dx > -200) a = { a: 'gooi' }; }
    else if (T_ === 'show' && dx < 2600) { wil = Math.max(t2 + 120, D_.y - P.hg * .5); dicht = 1; if (D_.w === 'loop' && dx < 24) a = { a: 'lus' }; }
  }
  const vs = vsNu({ ...S, fl: 0 }), laat = af < 6500 || dicht, vw = laat ? vs * (af < 2500 ? 1.42 : dicht && T_ !== 'show' ? 1.6 : 1.8) + Math.abs(S.wx || 0) : P.vc, flare = af < 200 && agl < 60; let vy = G((wil - S.y) * .45, -46, 50); if (af < 6500 && wil < S.y) vy = G((wil - S.y) * .6 - S.vx * .155, -52, 10); if (dicht && T_ === 'blus' && S.x > D_.van && S.y < 40) vy = S.grond ? 0 : -8; if (dicht && T_ === 'show') vy = G((wil - S.y) * .8, -50, 50); if (flare) vy = -Math.max(8, agl * .45); for (const q of S.obs) { const dx = q.x - S.x; if (dx > 0 && dx < (q.k === 'lijn' ? 1500 : 900) && Math.abs(q.y - S.y - P.hg * .5) < 170 && agl > 200 && q.k !== 'kaas') vy = q.y > S.y ? -50 : 50; }
  if (S.mee?.er && af > 5000) vy = G((S.mee.y - S.y - P.hg) * .8, -40, 40); const p = simpel ? (vy > 0 ? vy / (.29 * P.vc) : vy / (.36 * P.vc)) : G((Math.asin(G(vy / v, -.5, .4)) + G(GR / (kk(S, P) * v * v) - .07 * S.fl, -.1, .24) - S.th) * 6 + (vy - S.vy) * .01, -1, 1); return { p: Math.abs(p) < .015 ? 0 : G(p, -1, 1), g: flare && agl < 25 ? -1 : G((vw - v) * .06 + (vy > 20 ? .5 : 0), -1, 1), r: G(-S.z * .03 - S.vz * .02, -1, 1), rem: 0, a };
}
function vanzelfHeli(S, W) {
  const P = W.P, H_ = W.haven(Math.min(W.n, S.leg + 1)), agl = S.y - W.hoogte(S.x), D_ = W.taak ? W.doelen(Math.min(S.leg, W.n - 1)).find((d) => !(S.dl[d.n] >= 1) && S.pas.length < P.st) : null, doel = S.nl ? S.nl.x + S.nl.L * .4 : D_ ? D_.x : H_.x + H_.L * .3, dx = doel - S.x; if (S.grond) return { p: S.tik && !D_ && Math.abs(dx) < H_.L ? 0 : 1, g: 0, rem: 0 };
  let top = 0; for (let d = -200; d < 1500; d += 100) top = Math.max(top, W.top(S.x + d)); let wil = Math.max(top + 150, Math.abs(dx) > 2500 ? 520 : 0); for (const c of W.weer(W.legVan(S.x))) if (c.k === 'storm' && c.x < S.x + 1500 && c.x + c.L > S.x) wil = c.y > 500 ? Math.max(top + 90, Math.min(wil, c.y - 120)) : c.y + c.H + 120;
  if (D_ && Math.abs(dx) < 700) wil = Math.max(D_.y + 105, W.top(S.x) + 60); else if (!D_ && Math.abs(dx) < 60 && Math.abs(S.vx) < 40) wil = -60; let vyd = 0; for (const q of S.obs) { const ex = q.x - S.x; if (ex > -80 && ex < (q.k === 'lijn' ? 1700 : 950) && Math.abs(q.y - S.y - P.hg * .5) < 180 && agl > 90 && q.k !== 'kaas') vyd = q.y > S.y + P.hg * .5 && agl > 150 ? -80 : 88; } const wv = G(dx * .42, -50, P.vc), wt = wv < -4 ? .13 + wv / 55 * .13 : wv < 9 ? .2 : .27 + wv / P.vc * .73, vy = vyd || G((wil - S.y) * .6, -60, 70); return { p: Math.abs(vy) < 3 ? 0 : G(vy / 84, -1, 1), g: G((wt - S.thr) * 9, -1, 1), r: 0, rem: 0 };
}
export const ALLEVELD = VELD.map((v) => v[0]);
