/* Tag: computerspelers. Ze gebruiken dezelfde knoppen als jij: van elke plek op de baan is uitgeprobeerd waar je met welke sprong uitkomt, en daarmee zoeken ze hun weg. */
import { stap, nieuwP, T, KOL, RIJ, HO, L, R, OP, NEER, SPRING, SPRINT } from './tagbaan.js?v=1.0.2';
const DT = 1 / 60, netten = {};
const MAC = []; for (const d of [-1, 0, 1]) { MAC.push([d, 0, 0, 0]); if (d) { MAC.push([d, 0, .34, 0], [d, 0, .55, 0], [d, .3, .4, 0], [d, 0, 0, .18], [d, 0, .75, 0]); } else MAC.push([0, 0, .4, 0]); }
/* wat een sprong indrukt op tijd t: richting d, vanaf wanneer, tweede sprong op, en hooguit zo lang de richting */
const mac = ([d, van, twee, tot], t) => (t >= van && (!tot || t < tot) ? (d < 0 ? L : d > 0 ? R : 0) : 0) | (t < .3 || (twee && t >= twee && t < twee + .3) ? SPRING : 0);
function* maak(M0) {
  const M = { ...M0, bew: [] }, k0 = [], bij = new Map(), vrij = (k, r) => r < 0 || M.v[r][k] !== '#';
  for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) { const c = M.v[r][k]; if ((c === '#' || c === '=' || (c === 'H' && (r === 0 || M.v[r - 1][k] !== 'H'))) && vrij(k, r - 1) && vrij(k, r - 2) && r > 0 && M.v[r - 1][k] !== 'T') { bij.set(r * 100 + k, k0.length); k0.push({ x: k * T + T / 2, y: r * T, k, r, u: [] }); } }
  const waar = (p) => (p.gr ? bij.get(Math.round(p.y / T) * 100 + Math.floor(p.x / T)) : undefined);
  for (let n = 0; n < k0.length; n++) {
    const a = k0[n], zie = new Map(), voeg = (to, w, c) => { const o = zie.get(to); if (!o || c < o.c) zie.set(to, { to, w, c }); }, laat = (f, w, max, extra = 0) => { const p = nieuwP(a.x, a.y); p.gr = true; let los = false; for (let i = 0; i < max * 60; i++) { stap(M, p, f(i * DT, p), DT, 0); if (!p.gr) los = true; const m = waar(p); if (m !== undefined && m !== n && (los || typeof w === 'string')) { voeg(m, w, (i + 1) * DT + extra); return; } } };
    laat(() => L, 'l', 1.6); laat(() => R, 'r', 1.6); for (const m of MAC) laat((t) => mac(m, t), m, 2.6, .12);
    if (M.v[a.r][a.k] === '=' || M.v[a.r][a.k] === 'H') laat(() => NEER, 'n', 3, .1); if (a.r > 0 && M.v[a.r - 1][a.k] === 'H') laat(() => OP, 'o', 4, .1);
    a.u = [...zie.values()]; yield;
  }
  return { k: k0, bij };
}
/* steeds een paar milliseconden, zodat het beeld niet hapert */
export function net(M, ms = 5) { const o = netten[M.id] ||= { g: maak(M), af: null }; if (o.af) return o.af; const t = performance.now(); while (performance.now() - t < ms) { const r = o.g.next(); if (r.done) { o.af = r.value; break; } } return o.af; }
function wegen(N, van) { const d = new Float32Array(N.k.length).fill(1e6), uit = new Array(N.k.length), rij = []; for (const v of van) { d[v] = 0; rij.push(v); } const in_ = new Uint8Array(N.k.length); while (rij.length) { let b = 0; for (let i = 1; i < rij.length; i++) if (d[rij[i]] < d[rij[b]]) b = i; const n = rij[b]; rij[b] = rij[rij.length - 1]; rij.pop(); if (in_[n]) continue; in_[n] = 1; for (const e of N.k[n].u) { const c = d[n] + e.c; if (c < d[e.to]) { d[e.to] = c; uit[e.to] = [n, e]; rij.push(e.to); } } } return { d, uit }; }
const dichtbij = (N, x, y) => { const k = Math.max(0, Math.min(KOL - 1, Math.floor(x / T))); for (let r = Math.max(0, Math.round(y / T)); r <= RIJ; r++) for (const kk of [k, k - 1, k + 1]) { const n = N.bij.get(r * 100 + kk); if (n !== undefined) return n; } let b = 0, bd = 1e9; N.k.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; b = i; } }); return b; };
export class Bot {
  constructor(id, niv) { this.id = id; this.n = niv; this.t = 0; this.pad = []; this.m = null; this.doel = -1; this.rust = 0; this.kr = 0; this.vastT = 0; this.vx = 0; this.vy = 0; this.nep = {}; }
  /* waar hij denkt dat iemand is: soms trapt hij in een nep-poppetje */
  plek(spel, x) { for (const q of spel.S.nep) if (q.a === x && spel.np[q.id] && (this.nep[q.id] ??= Math.random() < [.9, .6, .35][this.n])) return spel.np[q.id].p; return spel.pos[x]; }
  /* geeft wat hij indrukt */
  denk(p, spel, M) {
    const S = spel.S, ik = S.ps[this.id], T0 = spel.T, N = net(M, 3); if (!ik || S.fase !== 'spel' || ik.af || ik.kijk) { this.pad = []; this.m = null; return 0; }
    if (ik.fx.vast > T0) { this.m = null; this.pad = []; this.t = 0; return 0; } let i = 0; const leef = spel.leef().filter((x) => x !== this.id && spel.pos[x]), prooi = leef.filter((x) => !S.ps[x].tik && !S.ps[x].vs), ijs = ik.tik ? [] : leef.filter((x) => S.ps[x].vs), jager = leef.filter((x) => S.ps[x].tik), waar = (x) => this.plek(spel, x), afst = (x) => { const q = waar(x); return Math.hypot(q.x - p.x, q.y - p.y); }, dichtst = (l) => l.slice().sort((a, b) => afst(a) - afst(b))[0], wie = dichtst(ik.tik ? prooi.filter((x) => !(S.ps[x].fx.weg > T0)) : jager);
    // een kracht gebruiken: als hij van pas komt, of na een tijdje gewoon
    if (ik.it && ik.ia < T0) { this.kr ||= T0 + 700 + Math.random() * 2500; if (T0 > this.kr && ((wie && afst(wie) < 280) || T0 > this.kr + 4000)) { this.kr = 0; spel.gebruik(this.id); } } else this.kr = 0;
    if (ik.fx.inkt > T0 && Math.floor(T0 / 350) % 2) { this.m = null; this.pad = []; return 0; }   // hij ziet even niks
    if (!N) return this.simpel(p, wie && waar(wie), ik.tik);
    if (Math.hypot(p.x - this.vx, p.y - this.vy) > 14) { this.vx = p.x; this.vy = p.y; this.vastT = T0; } else if (T0 - this.vastT > 1800 && !this.m && ik.tik) { this.vastT = T0; this.pad = []; this.t = 0; this.m = { e: MAC[Math.floor(Math.random() * MAC.length)], t: 0 }; }
    // vlakbij: recht erop af
    if (ik.tik && wie && !this.m) { const q = waar(wie), dx = q.x - p.x, dy = q.y - p.y; if (Math.abs(dy) < 46 && Math.abs(dx) < 190) { i = dx < 0 ? L : R; if (p.gr && dy < -14 && Math.random() < .12) i |= SPRING; if (this.n && Math.abs(dx) > 70 && p.dc <= 0 && Math.random() < (this.n > 1 ? .12 : .03)) i |= SPRINT; this.pad = []; return i; } }
    // teams: een bevroren teamgenoot vlakbij, en geen tikker in de buurt
    if (ijs.length && !this.m && p.gr) { const q = spel.pos[dichtst(ijs)], dx = q.x - p.x; if (Math.abs(q.y - p.y) < 40 && Math.abs(dx) < 130 && Math.abs(dx) > 12 && (!wie || afst(wie) > 150)) { this.pad = []; return dx < 0 ? L : R; } }
    if (this.m) { i = this.doe(p); if (i >= 0) return i; }
    if (!p.gr) { const d = this.pad.length ? N.k[this.pad[0].e.to] : null; if (d && Math.abs(d.x - p.x) > 8) return d.x < p.x ? L : R; return p.vy > 60 && p.dub && !d && Math.random() < .03 ? SPRING : 0; }
    if (T0 >= this.t || (!this.pad.length && T0 >= this.rust)) {
      this.t = T0 + [900, 480, 260][this.n] * (.8 + Math.random() * .4); const hier = dichtbij(N, p.x, p.y), z = wegen(N, [hier]); let doel = -1;
      if (ik.tik) { if (prooi.length) { let best = 1e9; for (const x of prooi) { if (S.ps[x].fx.weg > T0 && Math.random() < .8) continue; const q = waar(x), n = dichtbij(N, q.x + q.vx * .25, q.y), c = z.d[n] + (S.ps[x].b > T0 ? 2 : 0) + (x === this.wie ? -.6 : 0); if (c < best) { best = c; doel = n; this.w2 = x; } } this.wie = this.w2; } }
      else {
        const j = jager.length ? wegen(N, jager.map((x) => dichtbij(N, spel.pos[x].x, spel.pos[x].y))) : null, eng = j ? j.d[hier] : 99, grens = [1.3, 2.1, 2.6][this.n];
        for (const x of ijs) { const n = dichtbij(N, spel.pos[x].x, spel.pos[x].y), c = z.d[n]; if (c < 1e5 && (!j || c < j.d[n] - [.9, .5, .3][this.n]) && eng > grens * .55 && (doel < 0 || c < z.d[doel])) doel = n; }
        if (doel >= 0) { /* een teamgenoot losmaken gaat voor */ } else if (eng > grens && this.doel >= 0 && this.pad.length) doel = this.doel; else if (eng > grens) { const b = this.o_ !== false && spel.o.k && !ik.it ? M.blok.map((q, n) => (S.bx[n] > T0 ? -1 : dichtbij(N, q.x, q.y))).filter((n) => n >= 0 && z.d[n] < 6 && (!j || z.d[n] < j.d[n] - .6)) : []; if (b.length && Math.random() < .7) doel = b[Math.floor(Math.random() * b.length)]; else { this.rust = T0 + 300 + Math.random() * 900; if (Math.random() < .5) { this.pad = []; return 0; } } }
        if (doel < 0) { const l = []; for (let n = 0; n < N.k.length; n++) if (z.d[n] < 7 && (!j || z.d[n] < j.d[n] - .25)) l.push([(j ? Math.min(j.d[n], 9) : 5) - z.d[n] * .35 + Math.random() * [3, 1.4, .6][this.n], n]); l.sort((a, b) => b[0] - a[0]); doel = l.length ? l[0][1] : Math.floor(Math.random() * N.k.length); }
      }
      this.doel = doel; this.pad = []; if (doel >= 0 && z.d[doel] < 1e5) for (let n = doel; n !== hier && z.uit[n]; n = z.uit[n][0]) this.pad.unshift({ n: z.uit[n][0], e: z.uit[n][1] });
    }
    return this.loop(p, N);
  }
  loop(p, N) {
    while (this.pad.length) {
      const s = this.pad[0], a = N.k[s.n], b = N.k[s.e.to], w = s.e.w; if (Math.abs(p.y - b.y) < 4 && Math.abs(p.x - b.x) < 12) { this.pad.shift(); continue; }
      if (w === 'l' || w === 'r') { if (Math.abs(p.y - a.y) > 6 && Math.abs(p.y - b.y) > 6) { this.pad = []; return 0; } return b.y > a.y + 4 ? (w === 'l' ? L : R) : p.x > b.x ? L : R; }
      if (Math.abs(p.y - a.y) > 6) { this.pad = []; return 0; } const d = a.x - p.x; if (Math.abs(d) > 7) return Math.abs(d) < 26 && Math.abs(p.vx) > 170 ? 0 : d < 0 ? L : R; if (Math.abs(p.vx) > 45) return 0;
      this.m = { e: w, t: 0 }; this.pad.shift(); return this.doe(p);
    } return 0;
  }
  doe(p) { const m = this.m, t = m.t; m.t += DT; if (t > .12 && p.gr && typeof m.e !== 'string') { this.m = null; return -1; } if (t > 3.6) { this.m = null; return -1; } if (m.e === 'o') { if (t > .15 && p.gr) { this.m = null; return -1; } return OP; } if (m.e === 'n') { if (t > .2 && p.gr) { this.m = null; return -1; } return NEER; } return mac(m.e, t); }
  simpel(p, q, tik) { if (!q) return 0; const l = q.x < p.x; return ((tik ? l : !l) ? L : R) | (p.gr && Math.random() < .03 ? SPRING : 0); }
}
export { DT, HO };
