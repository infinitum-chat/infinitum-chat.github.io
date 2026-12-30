/* Tag: de banen en hoe je erin beweegt. Geen scherm en geen netwerk, zodat het ook los te testen is (en de computerspelers precies hetzelfde kunnen als jij).
   Een baan is 32 bij 18 vakjes van 40: # vast, = plank (je springt er van onderen doorheen), H ladder, T trampoline, A/B/C doorgang (twee keer dezelfde letter hoort bij elkaar), ? blokje, S begin, < en > een lopende band naar links of rechts (telt verder als #). */
export const W = 1280, H = 720, T = 40, KOL = 32, RIJ = 18, BR = 32, HO = 42;
export const L = 1, R = 2, OP = 4, NEER = 8, SPRING = 16, SPRINT = 32;   // wat je indrukt
export const E = { spring: 1, dubbel: 2, muur: 4, sprint: 8, land: 16, tramp: 32, door: 64, rond: 128 };   // wat er gebeurde (voor geluid en stofjes)
const B = {
  speeltuin: { zw: 1, vast: 1, k: [
    '................................',
    '................................',
    '.......?................?.......',
    '................................',
    '.....=====............======H...',
    '............................H...',
    '.A..........?.====?.........H.A.',
    '====........................====',
    '.........=====......=====.......',
    '................................',
    '...?.........................?..',
    '..====H......######.......H====.',
    '......H...................H.....',
    '......H...................H.....',
    '......H..=====......=====.H.....',
    '......H.........?.........H.....',
    '..S...H.S..T..S..S..T..S..H..S..',
    '################################'], bew: [] },
  daken: { zw: 1, vast: 1, k: [
    '................................',
    '...............?................',
    '................................',
    '...?.........======.........?...',
    '................................',
    '.=====....................=====.',
    '..........==........==..........',
    '................................',
    '..S..S......S..S...S........S.S.',
    '######H.....########.....H######',
    '######H.....########.....H######',
    '......H..?.H########H.?..H......',
    '.A....H....H........H....H....B.',
    '#######....H........H....#######',
    '#######..==H........H==..#######',
    '#######....H..?..?..H....#######',
    '#######B...H..S..S..H...A#######',
    '#########T############T#########'], bew: [] },
  kasteel: { zw: 1, vast: 1, k: [
    '................................',
    '..?..........................?..',
    '................................',
    '.====H......................H===',
    '.....H....?..........?......H...',
    '.A...H......................H.B.',
    '#######...====....====...#######',
    '......#..................#......',
    '..?...........................?.',
    '.................??.............',
    '====H......................H====',
    '....H.....############.....H....',
    '....H......................H....',
    '....H..===............===..H....',
    '....H......................H....',
    '....H.........====.........H....',
    '.BS.H..S..T...S..S...T..S..H.SA.',
    '################################'], bew: [{ b: 3, x0: 340, y0: 400, x1: 340, y1: 230, p: 7, f: 0 }, { b: 3, x0: 820, y0: 400, x1: 820, y1: 230, p: 7, f: .5 }] },
  ruimte: { zw: .58, vast: 0, k: [
    '................................',
    '................................',
    '......?..................?......',
    '................................',
    '....#####..............#####....',
    '................................',
    '.A............####............B.',
    '................................',
    '###..........................###',
    '.........##..........##.........',
    '....?........S....S........?....',
    '...........##########...........',
    '..S..........................S..',
    '.####.......................####',
    '...............??...............',
    '.B.....S................S.....A.',
    '......####............####......',
    '####........................####'], bew: [{ b: 3, x0: 380, y0: 320, x1: 780, y1: 320, p: 8, f: 0 }, { b: 3, x0: 460, y0: 620, x1: 700, y1: 620, p: 6, f: .3 }] },
  strand: { zw: 1, vast: 1, k: [
    '................................',
    '................................',
    '.......?................?.......',
    '..............S..S..............',
    '.....=====...======...=====.....',
    '................................',
    '.A............................A.',
    '====........................====',
    '..........====....====..........',
    '................................',
    '...?........................?...',
    '..=====..................=====..',
    '................................',
    '..S..........#.??.#..........S..',
    '####.........######.........####',
    '#####........######........#####',
    '######S..T...######...T..S######',
    '################################'], bew: [] },
  fabriek: { zw: 1, vast: 1, k: [
    '................................',
    '................................',
    '.....?....................?.....',
    '.............S....S.............',
    '..>>>>>>>....==..==....<<<<<<<..',
    '................................',
    '.A.........?........?.........A.',
    '####H......................H####',
    '....H....<<<<<<..>>>>>>....H....',
    '....H......................H....',
    '....H..?................?..H....',
    '....H......................H....',
    '..>>>>>>>>............<<<<<<<<..',
    '................................',
    '............===..===............',
    '................................',
    '.BS..S....S..........S....S..SB.',
    '####>>>>>>>>>>####<<<<<<<<<<####'], bew: [{ b: 2, x0: 600, y0: 650, x1: 600, y1: 200, p: 9, f: 0 }] }
};
export const BANEN = Object.keys(B), cache = {};
export function baan(id) {
  if (cache[id]) return cache[id]; const b = B[id] || B.speeltuin, v = [], band = [], start = [], blok = [], deur = [], bij = {};
  for (let r = 0; r < RIJ; r++) { v.push([]); band.push([]); for (let k = 0; k < KOL; k++) { const c = b.k[r][k] || '.', x = k * T + T / 2, y = (r + 1) * T; if (c === 'S') start.push({ x, y }); else if (c === '?') blok.push({ x, y: y - T / 2 }); else if (/[ABC]/.test(c)) { const d = { x, y, c, n: deur.length }; deur.push(d); if (bij[c]) { d.naar = bij[c].n; bij[c].naar = d.n; } else bij[c] = d; } v[r].push(/[<>]/.test(c) ? '#' : /[#=HT]/.test(c) ? c : '.'); band[r].push(c === '<' ? -1 : c === '>' ? 1 : 0); } }
  return (cache[id] = { id: B[id] ? id : 'speeltuin', zw: b.zw, dicht: !!b.vast, v, band, start, blok, deur, bew: b.bew });
}
/* waar een bewegende plank is op tijd t (in seconden sinds het begin van de ronde): voor iedereen hetzelfde */
export const plank = (b, t) => { const s = (1 - Math.cos((t / b.p + b.f) * Math.PI * 2)) / 2; return { x: b.x0 + (b.x1 - b.x0) * s, y: b.y0 + (b.y1 - b.y0) * s, b: b.b * T }; };
export const nieuwP = (x, y, k = 1) => ({ x, y, vx: 0, vy: 0, k, vi: 0, gr: false, lad: false, coy: 0, buf: 0, dub: true, ds: 0, dc: 0, dr: 0, mu: 0, ml: 0, pc: 0, hou: false, ev: 0, pl: -1, bn: 0 });
export const BAND = 125; const LOOP = 300, SPR = 640, DUB = 560, VAL = 1560, MAXV = 900;
const tegel = (M, k, r) => (k < 0 || k >= KOL ? '#' : r < 0 || r >= RIJ ? '.' : M.v[r][k]);
const dichtOp = (M, x0, x1, y0, y1) => { for (let r = Math.floor(y0 / T); r <= Math.floor((y1 - .01) / T); r++) for (let k = Math.floor(x0 / T); k <= Math.floor((x1 - .01) / T); k++) if (tegel(M, k, r) === '#') return true; return false; };
/* Met alleen de springknop ook een ladder op: sta je ervoor of hang je eraan en loop je niet opzij, dan klim je zolang je hem vasthoudt. Loop je wel opzij, dan spring je gewoon (ook van de ladder af) */
export function klim(M, p, i) {
  const lv = (y) => tegel(M, Math.floor(p.x / T), Math.floor(y / T)) === 'H'; if (!(i & SPRING) || !(lv(p.y - HO / 2) || lv(p.y - 4))) { p.kl = false; return i; }
  if (!(i & (L | R)) || (p.kl && p.lad && p.vi & SPRING)) { p.kl = true; return i & NEER ? i : i | OP; } p.kl = false; return i;
}

/* Eén stapje. p: het poppetje, i: wat er ingedrukt is, t: tijd in de ronde, e: { snel, hoog, vast, traag, zweef, om } (krachten van dit moment) */
export function stap(M, p, i, dt, t, e = {}) {
  p.ev = 0; if (e.vast) i = 0; if (e.om) i = (i & ~(L | R)) | (i & L ? R : 0) | (i & R ? L : 0); const nw = i & ~p.vi; p.vi = i; const w2 = BR / 2, ri = (i & R ? 1 : 0) - (i & L ? 1 : 0), max = LOOP * (e.snel ? 1.42 : 1) * (e.traag ? .45 : 1);
  p.coy = p.gr ? .09 : p.coy - dt; p.buf -= dt; p.dc -= dt; p.dr -= dt; p.ml -= dt; p.pc -= dt; if (ri && p.ml <= 0) p.k = ri;
  const lv = (y) => tegel(M, Math.floor(p.x / T), Math.floor(y / T)) === 'H', opL = lv(p.y - HO / 2) || lv(p.y - 4), kop = lv(p.y + 2) && !lv(p.y - 4);
  if (nw & SPRING && !(i & OP && opL)) p.buf = .11;
  // plank waar je op staat: mee met de beweging
  if (p.pl >= 0) { const a = plank(M.bew[p.pl], t - dt), b = plank(M.bew[p.pl], t); p.x += b.x - a.x; p.y = b.y; }
  // sprint: kort heel hard, in de richting waar je heen kijkt
  if (nw & SPRINT && p.dc <= 0 && !e.vast && !e.traag) { p.ds = .15; p.dc = 1.5; p.lad = false; p.ev |= E.sprint; }
  if (!p.lad && p.ds <= 0 && ((i & OP && opL) || (i & NEER && (kop || (opL && !p.gr))))) { p.lad = true; p.vy = 0; if (kop && i & NEER) p.y += 6; }
  if (p.lad && !opL) p.lad = false;
  if (p.ds > 0) { p.ds -= dt; p.vx = p.k * 800; p.vy = 0; if (p.ds <= 0) p.vx = p.k * max; }
  else if (p.lad) {
    p.vx = ri * 150; p.vy = ((i & NEER ? 1 : 0) - (i & OP ? 1 : 0)) * 215; p.dub = true; const m = (Math.floor(p.x / T) + .5) * T; if (!ri) p.x += (m - p.x) * Math.min(1, dt * 12);
    if (p.buf > 0) { p.lad = false; p.buf = 0; p.vy = -SPR * .85; p.vx = ri * max; p.hou = true; p.ev |= E.spring; } else if (i & OP && !lv(p.y - 10) && !lv(p.y - HO / 2)) { p.lad = false; p.vy = -170; }
  } else {
    if (p.ml <= 0) { const d = ri * max, a = (p.gr ? (ri ? 3400 : 3000) : ri ? 2300 : 650) * dt; p.vx += Math.max(-a, Math.min(a, d - p.vx)); }
    const g = VAL * M.zw * (e.hoog ? .8 : 1); p.vy = Math.min(MAXV * (M.zw < 1 ? .7 : 1), p.vy + g * dt); if (e.zweef && p.vy > 80 && !(i & NEER)) p.vy += (80 - p.vy) * Math.min(1, dt * 12);
    if (p.mu && !p.gr && ri === p.mu && p.vy > 150) p.vy = 150;   // langs de muur glijden
    if (p.buf > 0) {
      const s = SPR * (e.hoog ? 1.12 : 1) * (e.traag ? .8 : 1) * (M.zw < 1 ? .84 : 1);
      if (p.coy > 0) { p.vy = -s; p.coy = 0; p.gr = false; p.pl = -1; p.buf = 0; p.hou = true; p.dub = true; p.ev |= E.spring; }
      else if (p.mu) { p.vy = -s * .92; p.vx = -p.mu * 340; p.k = -p.mu; p.ml = .15; p.buf = 0; p.hou = true; p.dub = true; p.ev |= E.muur; }
      else if (p.dub) { p.vy = -DUB * (e.hoog ? 1.12 : 1) * (M.zw < 1 ? .84 : 1); p.dub = false; p.buf = 0; p.hou = true; p.ev |= E.dubbel; }
    }
    if (p.hou && !(i & SPRING) && p.vy < -200) { p.vy *= .55; p.hou = false; } if (p.vy >= 0) p.hou = false;
  }
  if (nw & NEER) p.dr = .2;
  // opzij
  let nx = Math.max(w2, Math.min(W - w2, p.x + (p.vx + p.bn * BAND) * dt)); const y0 = p.y - HO + 2, y1 = p.y - 2;
  if (dichtOp(M, nx - w2, nx + w2, y0, y1)) { const s = Math.sign(nx - p.x) || Math.sign(p.vx) || 1, k = s > 0 ? Math.floor((nx + w2 - .01) / T) : Math.floor((nx - w2) / T); nx = s > 0 ? k * T - w2 : (k + 1) * T + w2; if (dichtOp(M, nx - w2, nx + w2, y0, y1)) nx = p.x; if (!p.bn || p.vx * s > 0) { p.vx = 0; p.ds = 0; } } p.x = nx; p.bn = 0;
  p.mu = dichtOp(M, p.x + w2, p.x + w2 + 3, y0 + 4, y1 - 4) || p.x >= W - w2 - 1 ? 1 : dichtOp(M, p.x - w2 - 3, p.x - w2, y0 + 4, y1 - 4) || p.x <= w2 + 1 ? -1 : 0;
  // omhoog en omlaag
  const oud = p.y, was = p.gr, vv = p.vy; let ny = p.y + p.vy * dt; p.gr = false; const oudPl = p.pl; p.pl = -1; const xl = p.x - w2 + 3, xr = p.x + w2 - 3;
  if (p.vy < 0) { if (dichtOp(M, xl, xr, ny - HO, ny - HO + 4)) { ny = (Math.floor((ny - HO) / T) + 1) * T + HO; p.vy = 0; } else if (ny < -260) { ny = -260; p.vy = 0; } }
  else {
    const r0 = Math.floor((oud - .01) / T), r1 = Math.floor(ny / T);
    zoek: for (let r = Math.max(0, r0); r <= r1; r++) for (let k = Math.floor(xl / T); k <= Math.floor((xr - .01) / T); k++) {
      const c = tegel(M, k, r), top = r * T;
      if (c === 'T') { const tt = top + 16; if (oud <= tt + 6 && ny >= tt && !p.lad) { ny = tt; p.vy = -930 * Math.sqrt(M.zw); p.dub = true; p.hou = false; p.ev |= E.tramp; break zoek; } continue; }
      if (oud > top + 1 || ny < top) continue; const ladK = c === 'H' && tegel(M, k, r - 1) !== 'H' && !p.lad && !(i & NEER);
      if (c === '#' || (c === '=' && p.dr <= 0 && !p.lad) || ladK) { ny = top; p.gr = true; p.vy = 0; break zoek; }
    }
    if (!p.gr && !(p.ev & E.tramp) && p.dr <= 0 && !p.lad) for (let n = 0; n < M.bew.length; n++) { const q = plank(M.bew[n], t), o = plank(M.bew[n], t - dt); if (xr > q.x && xl < q.x + q.b && ((oud <= o.y + 3 && ny >= q.y - 1) || (oudPl === n && Math.abs(ny - q.y) < 12))) { ny = q.y; p.gr = true; p.vy = 0; p.pl = n; break; } }
  }
  if (p.gr && p.pl < 0) p.bn = M.band[Math.round(ny / T)]?.[Math.floor(p.x / T)] || 0;   // op een lopende band schuif je mee
  p.y = ny; if (p.gr) { p.dub = true; p.lad = false; if (!was && vv > 260) p.ev |= E.land; }
  if (p.y > H + HO + 20) { p.y = -4; p.vy = Math.min(p.vy, 420); p.ev |= E.rond; }   // eronder uit is er bovenaan weer in
  // doorgangen
  for (const d of M.deur) if (Math.abs(p.x - d.x) < 17 && p.y > d.y - 52 && p.y - HO < d.y) { if (p.pc <= 0 && d.naar !== undefined) { const n = M.deur[d.naar]; p.y = n.y - (d.y - p.y); p.x = n.x; p.pc = .9; p.pl = -1; p.lad = false; p.ev |= E.door; } else p.pc = Math.max(p.pc, .25); break; }
  return p;
}
/* een duw van een ander (windstoot, magneet): even geen eigen sturing */
export const duw = (p, vx, vy) => { p.vx = vx; p.vy = vy; p.ml = .35; p.ds = 0; p.coy = 0; p.pl = -1; p.lad = p.gr = p.hou = false; };
/* muurtjes die spelers neerzetten (mu: [{ k, r }], twee vakjes hoog, r is het onderste) gelden als vaste vakjes. Zit je er al in als hij verschijnt, dan loop je er nog gewoon uit. */
const MU = new Map(), inMuur = (m, p) => p.x + BR / 2 > m.k * T && p.x - BR / 2 < (m.k + 1) * T && p.y > (m.r - 1) * T && p.y - HO < (m.r + 1) * T;
export function metMuur(M, mu, p) {
  if (!mu?.length) return M; const l = mu.filter((m) => !inMuur(m, p)); if (!l.length) return M; const key = M.id + l.map((m) => m.k + ',' + m.r).join(';'); let q = MU.get(key); if (q) return q;
  const v = M.v.map((r) => [...r]); for (const m of l) for (const r of [m.r, m.r - 1]) if (v[r]) v[r][m.k] = '#'; if (MU.size > 24) MU.clear(); MU.set(key, q = { ...M, v }); return q;
}
/* de grond recht onder iemand (de hoogte), of null als er niets onder zit */
export function grond(M, x, y) { const k = Math.floor(x / T); if (k < 0 || k >= KOL) return null; for (let r = Math.max(0, Math.floor((y + 6) / T)); r < RIJ; r++) { const c = M.v[r][k]; if (c === '#' || c === '=' || (c === 'H' && M.v[r - 1]?.[k] !== 'H')) return r * T; } return null; }
