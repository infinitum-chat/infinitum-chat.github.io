/* Tag: de regels. Eén speler (de host) laat dit draaien en zegt wie wie tikt; de anderen krijgen de stand (S) te horen. Iedereen beweegt zijn eigen poppetje, zodat dat altijd direct reageert.
   S is gewone JSON: valt de host weg, dan gaat een ander met dezelfde S verder. Tijden zijn milliseconden op de klok van de host. */
import { baan, BANEN, BR, HO, W } from './tagbaan.js?v=1.0.0';
export const WIJZE = ['gewoon', 'besmetting', 'bom'], KRACHT = ['snel', 'hoog', 'weg', 'vries', 'schild', 'wissel'], MAX = 8;
export const STD = { m: 'gewoon', t: 2, r: 3, b: 2, k: true, baan: 'mix', bots: 0, niv: 1 };
const PT = [10, 7, 5, 4, 3, 2, 1, 0], lot = (l) => l[Math.floor(Math.random() * l.length)], hussel = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
export const netjes = (o) => { const u = { ...STD }, n = (k, a, b) => { const v = Math.round(Number(o?.[k])); if (v >= a && v <= b) u[k] = v; }; if (WIJZE.includes(o?.m)) u.m = o.m; n('t', 1, 3); n('r', 1, 10); n('b', 0, 5); n('bots', 0, 7); n('niv', 0, 2); u.k = o?.k !== false; if (BANEN.includes(o?.baan)) u.baan = o.baan; return u; };
const vers = () => ({ tik: false, af: false, b: 0, fx: {}, it: '', ia: 0, s: 0, at: 0, n: 0, bl: 0, zn: 0 });
export class Spel {
  constructor(o, ids, S, T) { this.o = netjes(o); this.pos = {}; this.ev = []; this.vuil = true; this.T = T || 0; this.los = new Set(); if (S) this.S = structuredClone(S); else { this.S = { nr: 0, baan: '', fase: 'uit', t0: 0, tot: 0, ps: {}, bx: [], bom: null, uit: null, was: [], tn: 0 }; for (const id of ids) this.S.ps[id] = { ...vers(), pt: 0, w: 0, tk: 0, kijk: false }; this.volgende(); } }
  get M() { return baan(this.S.baan); }
  spelers(f = () => true) { return Object.keys(this.S.ps).filter((id) => !this.S.ps[id].kijk && f(this.S.ps[id], id)); }
  leef() { return this.spelers((p) => !p.af); }
  meld(w, o = {}) { this.ev.push({ w, ...o }); this.vuil = true; }
  zet(id, x, y) { const p = this.S.ps[id]; p.zn++; this.pos[id] = { x, y, vx: 0, vy: 0, k: x < W / 2 ? 1 : -1, f: 0, at: this.T, zn: p.zn }; p.zx = Math.round(x); p.zy = Math.round(y); }
  volgende() {
    const S = this.S, o = this.o; if (S.nr >= o.r || Object.keys(S.ps).length < 2) { this.einde(); return; }
    S.nr++; const open = BANEN.filter((b) => !S.was.includes(b)); if (o.baan !== 'mix') S.baan = o.baan; else { if (!open.length) S.was = [S.baan]; S.baan = lot(open.length ? open : BANEN.filter((b) => b !== S.baan)); S.was.push(S.baan); }
    const M = this.M, pl = hussel(M.start), ids = Object.keys(S.ps); ids.forEach((id, i) => { const p = S.ps[id]; Object.assign(p, vers(), { zn: p.zn || 0, kijk: false }); const s = pl[i % pl.length]; this.zet(id, s.x + (i >= pl.length ? 14 : 0), s.y); });
    S.fase = 'tel'; S.t0 = this.T + 3600; S.tot = S.t0 + o.t * 60000 * (o.m === 'bom' ? 1.7 : 1); S.bx = M.blok.map(() => 0); S.bom = null; S.uit = null; S.start = []; this.los.clear();
    const n = ids.length, hoeveel = o.m !== 'besmetting' && n >= 7 ? 2 : 1, rij = hussel(ids).sort((a, b) => S.ps[a].tk - S.ps[b].tk).slice(0, hoeveel); for (const id of rij) { const p = S.ps[id]; p.tk++; p.tik = true; p.fx.vast = S.t0 + 1200; S.start.push(id); } if (o.m === 'bom') this.lont(S.t0); this.meld('ronde', { nr: S.nr });
  }
  lont(van) { const n = this.leef().length, d = Math.max(9, Math.min(35, this.o.t * 60 / Math.max(1, n - 1) - 2)) * (.85 + Math.random() * .3) * 1000; this.S.bom = { t: van + d, d }; }
  einde() { const S = this.S; S.fase = 'eind'; S.uit = null; S.stand = this.stand(); this.meld('klaar'); }
  stand() { const l = Object.keys(this.S.ps).map((id) => ({ id, pt: this.S.ps[id].pt, w: this.S.ps[id].w })).sort((a, b) => b.pt - a.pt || b.w - a.w); let pl = 0; l.forEach((x, i) => { if (!i || x.pt !== l[i - 1].pt) pl = i + 1; x.pl = pl; }); return l; }
  erbij(id) { if (this.S.ps[id]) return; const bezig = this.S.fase !== 'eind'; this.S.ps[id] = { ...vers(), pt: 0, w: 0, tk: 0, kijk: bezig }; this.vuil = true; }
  eraf(id) {
    const S = this.S, p = S.ps[id]; if (!p) return; delete S.ps[id]; delete this.pos[id]; this.vuil = true; if (S.fase !== 'tel' && S.fase !== 'spel') return;
    if (this.leef().length < 2) { this.klaar(); return; } if (p.tik && !this.spelers((q) => q.tik && !q.af).length && !(this.o.m === 'bom' && !S.bom)) { const n = lot(this.leef()); S.ps[n].tik = true; S.ps[n].fx.vast = Math.max(this.T, S.t0) + 900; this.meld('nieuw', { a: n }); }
  }
  /* waar iemand is; komt van die speler zelf. Een bericht van vóór de laatste verplaatsing (zn) telt niet. */
  plek(id, q) { const p = this.S.ps[id], o = this.pos[id]; if (!p || p.kijk || !q || q.zn !== p.zn || ![q.x, q.y, q.vx, q.vy].every(Number.isFinite)) return; if (this.S.fase === 'tel' || (p.fx.vast > this.T && o && Math.abs(q.x - o.x) > 40)) { if (o) { o.f = q.f; o.k = q.k; } return; } this.pos[id] = { x: Math.max(0, Math.min(W, q.x)), y: Math.max(-260, Math.min(800, q.y)), vx: q.vx, vy: q.vy, k: q.k < 0 ? -1 : 1, f: q.f | 0, at: this.T, zn: q.zn }; }
  nu(id) { const o = this.pos[id]; if (!o) return null; const d = Math.min(.12, (this.T - o.at) / 1000); return { x: o.x + o.vx * d, y: o.y + (o.f & 1 ? 0 : o.vy * d) }; }
  tikt(a, b) {
    const S = this.S, A = S.ps[a], Bq = S.ps[b], m = this.o.m, T = this.T, q = this.nu(b); A.n++; Bq.tik = true; Bq.fx.weg = 0; Bq.fx.vast = T + (m === 'besmetting' ? 700 : 500); if (Bq.it === 'schild') Bq.it = 'snel'; if (m === 'besmetting') Bq.at = T; else { A.tik = false; A.b = T + this.o.b * 1000; if (A.fx.vast > T) A.fx.vast = 0; } this.los.add(a + '|' + b); S.tn++;
    this.meld('tik', { a, b, x: Math.round(q.x), y: Math.round(q.y) });
  }
  tik(T) {
    const dt = Math.max(0, Math.min(250, T - this.T)); this.T = T; const S = this.S, o = this.o;
    if (S.fase === 'tel' && T >= S.t0) { S.fase = 'spel'; for (const id of this.spelers()) if (this.pos[id]) this.pos[id].at = T; this.meld('go'); }
    if (S.fase === 'uit' && S.uit && T >= S.uit.tot) { this.volgende(); return; } if (S.fase !== 'spel') return;
    const l = this.leef(), P = {}; for (const id of l) { P[id] = this.nu(id); if (S.ps[id].tik) S.ps[id].s += dt; }
    if (l.length < 2) { this.klaar(); return; }
    if (S.bom && T >= S.bom.t) { for (const id of l) if (S.ps[id].tik) { const p = S.ps[id]; p.af = true; p.tik = false; p.at = T; this.meld('boem', { a: id, x: Math.round(P[id].x), y: Math.round(P[id].y) }); } S.bom = null; S.bn = T + 1900; if (this.leef().length < 2) { this.klaar(); return; } return; }
    if (o.m === 'bom' && !S.bom && T >= S.bn) { const k = this.leef(), n = hussel(k).slice(0, k.length >= 6 ? 2 : 1); for (const id of n) { S.ps[id].tik = true; S.ps[id].b = 0; S.ps[id].fx.vast = T + 900; } this.lont(T + 900); this.meld('nieuw', { a: n[0] }); return; }
    if (T >= S.tot) { this.klaar(); return; }
    const raak = (a, b, r = 5) => Math.abs(P[a].x - P[b].x) < BR + r && Math.abs(P[a].y - P[b].y) < HO + r - 2;
    for (const k of this.los) { const [a, b] = k.split('|'); if (!P[a] || !P[b] || !raak(a, b, 26)) this.los.delete(k); }
    for (const a of l) { const A = S.ps[a]; if (!A.tik || A.fx.vast > T) continue; for (const b of l) { const q = S.ps[b]; if (a === b || q.tik || q.b > T || this.los.has(a + '|' + b) || this.los.has(b + '|' + a) || !raak(a, b)) continue; this.tikt(a, b); if (!A.tik) break; } }
    if (o.m === 'besmetting' && !this.leef().some((id) => !S.ps[id].tik)) { this.klaar(); return; }
    if (o.k) this.M.blok.forEach((b, i) => { if (S.bx[i] > T) return; for (const id of l) { const p = S.ps[id]; if (p.it || Math.abs(P[id].x - b.x) > 32 || Math.abs(P[id].y - HO / 2 - b.y) > 38) continue; S.bx[i] = T + 7000; const kan = KRACHT.filter((x) => !(x === 'schild' && p.tik)); p.it = lot(kan); p.ia = T + 900; p.bl++; this.meld('blok', { a: id, i }); break; } });
  }
  gebruik(id) {
    const S = this.S, p = S.ps[id], T = this.T; if (S.fase !== 'spel' || !p || !p.it || p.kijk || p.af || p.ia > T || p.fx.vast > T) return; const w = p.it, me = this.nu(id); let bij = {}; p.it = '';
    if (w === 'snel') p.fx.snel = T + 5000; else if (w === 'hoog') p.fx.hoog = T + 7000; else if (w === 'weg') p.fx.weg = T + 5000; else if (w === 'schild') { if (p.tik) p.fx.snel = T + 4000; else p.b = T + 4000; }
    else if (w === 'vries') { const l = this.leef().filter((x) => S.ps[x].tik !== p.tik).map((x) => { const q = this.nu(x); return [Math.hypot(q.x - me.x, q.y - me.y), x]; }).filter((x) => x[0] < 330 && !(S.ps[x[1]].b > T)); for (const [, x] of l) S.ps[x].fx.vast = T + 1700; bij = { l: l.map((x) => x[1]) }; }
    else if (w === 'wissel') { const l = this.leef().filter((x) => x !== id && (p.tik ? !S.ps[x].tik : true) && !(S.ps[x].b > T)); if (l.length) { const v = l.map((x) => { const q = this.nu(x); return [Math.hypot(q.x - me.x, q.y - me.y), x]; }).sort((a, b) => b[0] - a[0])[0][1], q = this.nu(v); this.zet(id, q.x, q.y); this.zet(v, me.x, me.y); this.los.add(id + '|' + v); bij = { b: v, x2: Math.round(q.x), y2: Math.round(q.y) }; } }
    this.meld('kracht', { a: id, k: w, x: Math.round(me.x), y: Math.round(me.y), ...bij });
  }
  klaar() {
    const S = this.S, m = this.o.m, T = this.T, l = this.spelers(), n = l.length; let r;
    if (m === 'gewoon') r = l.map((id) => [id, S.ps[id].s]); else if (m === 'bom') r = l.map((id) => [id, S.ps[id].af ? S.tot + 1 - S.ps[id].at : 0]); else { const st = S.start || []; r = l.filter((id) => !st.includes(id)).map((id) => [id, S.ps[id].tik ? S.tot + 1 - S.ps[id].at : 0]); }
    r.sort((a, b) => a[1] - b[1]); let pl = 0; const uit = r.map(([id, v], i) => { if (!i || Math.abs(v - r[i - 1][1]) > (m === 'gewoon' ? 0 : 1)) pl = i + 1; return { id, pl, pt: PT[pl - 1] ?? 0, s: Math.round(S.ps[id].s / 1000), n: S.ps[id].n }; });
    if (m === 'besmetting') for (const id of l) if ((S.start || []).includes(id)) { const doel = Math.max(1, r.length), pak = r.filter(([x]) => S.ps[x].tik).length; uit.push({ id, pl: 0, pt: Math.round(8 * pak / doel), s: Math.round(S.ps[id].s / 1000), n: S.ps[id].n, st: 1 }); }
    for (const u of uit) { const p = S.ps[u.id]; p.pt += u.pt; if (u.pl === 1) p.w++; u.to = p.pt; } uit.sort((a, b) => b.pt - a.pt); if (n < 2 && uit.length) uit[0].pl = 1;
    S.fase = 'uit'; S.bom = null; for (const id of l) { S.ps[id].fx = {}; S.ps[id].it = ''; } S.uit = { tot: T + 8000, l: uit, d: Math.round((T - S.t0) / 1000) }; this.meld('uit');
  }
}
/* wat een poppetje nu kan (voor stap in tagbaan.js) */
export const krachtVan = (p, T) => ({ snel: p.fx.snel > T, hoog: p.fx.hoog > T, vast: p.fx.vast > T });
