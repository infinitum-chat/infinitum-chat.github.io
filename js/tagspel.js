/* Tag: de regels. Eén speler (de host) laat dit draaien en zegt wie wie tikt; de anderen krijgen de stand (S) te horen. Iedereen beweegt zijn eigen poppetje, zodat dat altijd direct reageert.
   Teams (S.jg = welk team nu tikt, p.tm = 0 of 1, p.vs = staat bevroren stil tot een teamgenoot je aantikt): de ronde heeft twee helften, in de tweede tikt het andere team. S.ts = hoe lang elk team het andere gemiddeld stil liet staan.
   S is gewone JSON: valt de host weg, dan gaat een ander met dezelfde S verder. Tijden zijn milliseconden op de klok van de host. */
import { baan, BANEN, BR, HO, W, T as VAK, KOL, RIJ, L, R, SPRING, stap, nieuwP, metMuur, grond } from './tagbaan.js?v=1.0.3';
export const WIJZE = ['gewoon', 'besmetting', 'bom', 'teams'], MAX = 8;
/* de krachten uit een blokje. De eerste zes staan altijd aan, de rest zet je zelf aan (o.kr = welke er meedoen) */
export const KRACHT = ['snel', 'hoog', 'weg', 'vries', 'schild', 'wissel', 'mini', 'terug', 'nep', 'zweef', 'slijm', 'wind', 'draai', 'inkt', 'steen', 'magneet'], STDK = KRACHT.slice(0, 6);
const LOPER = ['schild', 'mini'], TIKKER = ['magneet'];   // alleen voor lopers, alleen voor de tikker
export const STD = { m: 'gewoon', t: 2, r: 3, b: 2, k: true, kr: STDK, baan: 'mix', bots: 0, niv: 1 };
const PT = [10, 7, 5, 4, 3, 2, 1, 0], lot = (l) => l[Math.floor(Math.random() * l.length)], hussel = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
/* raken twee poppetjes elkaar? (ma, mb: hoe groot ze zijn) */
const bots = (a, ma, b, mb, r) => Math.abs(a.x - b.x) < BR * (ma + mb) / 2 + r && a.y - HO * ma < b.y + r - 2 && b.y - HO * mb < a.y + r - 2;
export const netjes = (o) => { const u = { ...STD }, n = (k, a, b) => { const v = Math.round(Number(o?.[k])); if (v >= a && v <= b) u[k] = v; }; if (WIJZE.includes(o?.m)) u.m = o.m; n('t', 1, 3); n('r', 1, 10); n('b', 0, 5); n('bots', 0, 7); n('niv', 0, 2); u.k = o?.k !== false; const kr = Array.isArray(o?.kr) ? KRACHT.filter((x) => o.kr.includes(x)) : []; u.kr = kr.length ? kr : [...STDK]; if (BANEN.includes(o?.baan)) u.baan = o.baan; return u; };
const vers = () => ({ tik: false, af: false, b: 0, fx: {}, it: '', ia: 0, s: 0, at: 0, n: 0, bl: 0, zn: 0, rd: 0, vs: false, sn: 0, sx: 0, sy: 0 });
export class Spel {
  constructor(o, ids, S, T) { this.o = netjes(o); this.pos = {}; this.ev = []; this.vuil = true; this.T = T || 0; this.los = new Set(); this.np = {}; this.spoor = {}; if (S) this.S = { ...structuredClone(S), nep: [], sl: S.sl || [], mu: S.mu || [] }; else { this.S = { nr: 0, baan: '', fase: 'uit', t0: 0, tot: 0, ps: {}, bx: [], bom: null, uit: null, was: [], tn: 0, nep: [], sl: [], mu: [] }; for (const id of ids) this.S.ps[id] = { ...vers(), pt: 0, w: 0, tk: 0, kijk: false }; this.volgende(); } }
  get M() { return baan(this.S.baan); }
  spelers(f = () => true) { return Object.keys(this.S.ps).filter((id) => !this.S.ps[id].kijk && f(this.S.ps[id], id)); }
  leef() { return this.spelers((p) => !p.af); }
  meld(w, o = {}) { this.ev.push({ w, ...o }); this.vuil = true; }
  /* welke krachten iemand uit een blokje kan krijgen, en ruilen als hij van rol wisselt */
  kan(p) { return this.o.kr.filter((x) => !(p.tik ? LOPER : TIKKER).includes(x)); }
  past(p) { if (p.it && !this.kan(p).includes(p.it)) p.it = lot(this.kan(p)) || ''; if (p.tik) p.fx.mini = 0; }
  /* wie er binnen r staat en geraakt kan worden (niet met een schild, niet bevroren). allen: ook wie dezelfde rol heeft, behalve je eigen team */
  buurt(id, r, allen) { const S = this.S, p = S.ps[id], me = this.nu(id); return this.leef().filter((x) => x !== id && (S.ps[x].tik !== p.tik || (allen && this.o.m !== 'teams')) && !S.ps[x].vs && !(S.ps[x].b > this.T)).map((x) => { const q = this.nu(x); return { id: x, d: Math.hypot(q.x - me.x, q.y - me.y), dx: q.x - me.x }; }).filter((x) => x.d < r); }
  stoot(id, vx, vy) { const p = this.S.ps[id]; p.sn = (p.sn || 0) + 1; p.sx = Math.round(vx); p.sy = Math.round(vy); }
  zet(id, x, y) { const p = this.S.ps[id]; p.zn++; this.pos[id] = { x, y, vx: 0, vy: 0, k: x < W / 2 ? 1 : -1, f: 0, at: this.T, zn: p.zn }; p.zx = Math.round(x); p.zy = Math.round(y); }
  volgende() {
    const S = this.S, o = this.o; if (S.nr >= o.r || Object.keys(S.ps).length < 2) { this.einde(); return; }
    S.nr++; const open = BANEN.filter((b) => !S.was.includes(b)); if (o.baan !== 'mix') S.baan = o.baan; else { if (!open.length) S.was = [S.baan]; S.baan = lot(open.length ? open : BANEN.filter((b) => b !== S.baan)); S.was.push(S.baan); }
    const M = this.M, pl = hussel(M.start), ids = Object.keys(S.ps); ids.forEach((id, i) => { const p = S.ps[id]; Object.assign(p, vers(), { zn: p.zn || 0, kijk: false }); if (o.m === 'teams') return; const s = pl[i % pl.length]; this.zet(id, s.x + (i >= pl.length ? 14 : 0), s.y); });
    S.fase = 'tel'; S.t0 = this.T + 3600; S.tot = S.t0 + o.t * 60000 * (o.m === 'bom' ? 1.7 : 1); S.bx = M.blok.map(() => 0); S.bom = null; S.uit = null; S.start = []; S.nep = []; S.sl = []; S.mu = []; this.np = {}; this.spoor = {}; this.los.clear(); if (o.m === 'teams') { this.teams(ids, pl); this.meld('ronde', { nr: S.nr }); return; }
    const n = ids.length, hoeveel = o.m !== 'besmetting' && n >= 7 ? 2 : 1, rij = hussel(ids).sort((a, b) => S.ps[a].tk - S.ps[b].tk).slice(0, hoeveel); for (const id of rij) { const p = S.ps[id]; p.tk++; p.tik = true; p.fx.vast = S.t0 + 1200; S.start.push(id); } if (o.m === 'bom') this.lont(S.t0); this.meld('ronde', { nr: S.nr });
  }
  /* teams: wie er bij wie hoort blijft het hele potje zo; alleen als het scheef wordt, gaat er iemand over */
  teams(ids, pl) {
    const S = this.S, T = [[], []]; for (const id of hussel(ids)) { const p = S.ps[id]; if (p.tm !== 0 && p.tm !== 1) p.tm = undefined; else T[p.tm].push(id); } for (const id of hussel(ids)) if (S.ps[id].tm === undefined) { const t = T[0].length === T[1].length ? (Math.random() < .5 ? 0 : 1) : T[0].length < T[1].length ? 0 : 1; S.ps[id].tm = t; T[t].push(id); }
    for (const [a, b] of [[0, 1], [1, 0]]) while (T[a].length > T[b].length + 1) { const id = T[a].pop(); S.ps[id].tm = b; T[b].push(id); } const l = pl.slice().sort((a, b) => a.x - b.x); [0, 1].forEach((t) => T[t].forEach((id, i) => { const s = t ? l[l.length - 1 - i % l.length] : l[i % l.length]; this.zet(id, s.x + (i >= l.length ? 14 : 0), s.y); }));
    S.tw ||= [0, 0]; S.tz ||= [0, 0]; S.ts = [0, 0]; S.hf = 1; S.j1 = S.jg = S.j1 === undefined ? (Math.random() < .5 ? 0 : 1) : 1 - S.j1; S.tot = S.t0 + this.o.t * 30000; for (const id of ids) { const p = S.ps[id]; p.tik = p.tm === S.jg; if (p.tik) p.fx.vast = p.fx.rust = S.t0 + 2500; }
  }
  /* halverwege: iedereen is weer los en het andere team tikt */
  om() { const S = this.S, T = this.T; S.hf = 2; S.jg = 1 - S.jg; S.tot = T + 2500 + this.o.t * 30000; this.los.clear(); for (const id of this.leef()) { const p = S.ps[id]; p.tik = p.tm === S.jg; p.vs = false; p.fx.vast = p.fx.rust = p.tik ? T + 2500 : 0; p.fx.weg = 0; p.b = p.tik ? 0 : T + 2500; this.past(p); } this.meld('om'); }
  /* het hele team staat stil: 10 tellen erbij voor de tikkers, en iedereen is weer los */
  samen(v) { const S = this.S, T = this.T; S.ts[S.jg] += 10000; this.los.clear(); for (const id of v) { const p = S.ps[id]; p.vs = false; p.fx.vast = 0; p.b = T + 3000; } for (const id of this.leef()) if (S.ps[id].tik) S.ps[id].fx.vast = S.ps[id].fx.rust = T + 1500; this.meld('samen', { t: S.jg }); }
  helft() { if (this.S.hf === 1) this.om(); else this.klaar(); }
  /* een teamgenoot weer losmaken */
  vrij(a, b) { const S = this.S, p = S.ps[b], q = this.nu(b); p.vs = false; p.fx.vast = 0; p.b = this.T + 2500; S.ps[a].rd++; this.meld('vrij', { a, b, x: Math.round(q.x), y: Math.round(q.y) }); }
  lont(van) { const n = this.leef().length, d = Math.max(9, Math.min(35, this.o.t * 60 / Math.max(1, n - 1) - 2)) * (.85 + Math.random() * .3) * 1000; this.S.bom = { t: van + d, d }; }
  einde() { const S = this.S; S.fase = 'eind'; S.uit = null; S.stand = this.stand(); this.meld('klaar'); }
  stand() { const l = Object.keys(this.S.ps).map((id) => ({ id, pt: this.S.ps[id].pt, w: this.S.ps[id].w, tm: this.S.ps[id].tm })).sort((a, b) => b.pt - a.pt || b.w - a.w); let pl = 0; l.forEach((x, i) => { if (!i || x.pt !== l[i - 1].pt) pl = i + 1; x.pl = pl; }); return l; }
  erbij(id) { if (this.S.ps[id]) return; const bezig = this.S.fase !== 'eind'; this.S.ps[id] = { ...vers(), pt: 0, w: 0, tk: 0, kijk: bezig }; this.vuil = true; }
  eraf(id) {
    const S = this.S, p = S.ps[id]; if (!p) return; delete S.ps[id]; delete this.pos[id]; this.vuil = true; if (S.fase !== 'tel' && S.fase !== 'spel') return;
    if (this.o.m === 'teams') { const n = this.leef(); if (![0, 1].every((t) => n.some((x) => S.ps[x].tm === t))) this.klaar(); return; }
    if (this.leef().length < 2) { this.klaar(); return; } if (p.tik && !this.spelers((q) => q.tik && !q.af).length && !(this.o.m === 'bom' && !S.bom)) { const n = lot(this.leef()); S.ps[n].tik = true; this.past(S.ps[n]); S.ps[n].fx.vast = Math.max(this.T, S.t0) + 900; this.meld('nieuw', { a: n }); }
  }
  /* waar iemand is; komt van die speler zelf. Een bericht van vóór de laatste verplaatsing (zn) telt niet. */
  plek(id, q) { const p = this.S.ps[id], o = this.pos[id]; if (!p || p.kijk || !q || q.zn !== p.zn || ![q.x, q.y, q.vx, q.vy].every(Number.isFinite)) return; if (this.S.fase === 'tel' || (p.fx.vast > this.T && o && Math.abs(q.x - o.x) > 40)) { if (o) { o.f = q.f; o.k = q.k; } return; } this.pos[id] = { x: Math.max(0, Math.min(W, q.x)), y: Math.max(-260, Math.min(800, q.y)), vx: q.vx, vy: q.vy, k: q.k < 0 ? -1 : 1, f: q.f | 0, at: this.T, zn: q.zn }; }
  nu(id) { const o = this.pos[id]; if (!o) return null; const d = Math.min(.12, (this.T - o.at) / 1000); return { x: o.x + o.vx * d, y: o.y + (o.f & 1 ? 0 : o.vy * d) }; }
  /* hoe spannend was deze tik? Voor het mooiste moment na afloop: iedereen krijgt hetzelfde cijfer, dus ook dezelfde tik */
  mooi(a, b) {
    const S = this.S, p = this.pos[a], q = this.pos[b], rest = S.tot - this.T, over = this.leef().filter((x) => !S.ps[x].tik && !S.ps[x].vs).length, mens = (a[0] !== '~') + (b[0] !== '~'); let s = 8 + Math.min(22, Math.hypot(p.vx - q.vx, p.vy - q.vy) / 45) + (p.f & 1 ? 0 : 7) + (q.f & 1 ? 0 : 6) + (p.f & 4 ? 9 : 0) + mens * 7;
    if (rest < 9000 && this.o.m !== 'bom') s += 14 * (1 - rest / 9000); if (S.bom) s += 20 * Math.max(0, 1 - (S.bom.t - this.T) / 3500); if (over <= 1 && (this.o.m === 'besmetting' || this.o.m === 'teams')) s += 12; if (S.vt && S.vt[0] === b && S.vt[1] === a && this.T - S.vt[2] < 5000) s += 10; S.vt = [a, b, this.T]; return Math.round(s * 10) / 10;
  }
  tikt(a, b) {
    const sc = this.mooi(a, b); if (this.o.m === 'teams') { const S = this.S, T0 = this.T, p = S.ps[b], q = this.nu(b);   // de tikker staat zelf ook even stil, zodat een teamgenoot kans heeft
      S.ps[a].n++; S.ps[a].fx.vast = S.ps[a].fx.rust = T0 + 1100; S.tn++; p.vs = true; p.b = 0; p.fx = { vast: 1e15 }; this.los.add(a + '|' + b); this.meld('tik', { a, b, x: Math.round(q.x), y: Math.round(q.y), sc }); return; }
    const S = this.S, A = S.ps[a], Bq = S.ps[b], m = this.o.m, T = this.T, q = this.nu(b); A.n++; Bq.tik = true; Bq.fx.weg = 0; Bq.fx.vast = T + (m === 'besmetting' ? 700 : 500); if (m === 'besmetting') Bq.at = T; else { A.tik = false; A.b = T + this.o.b * 1000; if (A.fx.vast > T) A.fx.vast = 0; this.past(A); } this.past(Bq); this.los.add(a + '|' + b); S.tn++;
    this.meld('tik', { a, b, x: Math.round(q.x), y: Math.round(q.y), sc });
  }
  tik(T) {
    const dt = Math.max(0, Math.min(250, T - this.T)); this.T = T; const S = this.S, o = this.o;
    if (S.fase === 'tel' && T >= S.t0) { S.fase = 'spel'; for (const id of this.spelers()) if (this.pos[id]) this.pos[id].at = T; this.meld('go'); }
    if (S.fase === 'uit' && S.uit && T >= S.uit.tot) { this.volgende(); return; } if (S.fase !== 'spel') return;
    const l = this.leef(), P = {}; for (const id of l) { P[id] = this.nu(id); if (S.ps[id].tik) S.ps[id].s += dt; }
    if (l.length < 2) { this.klaar(); return; }
    if (S.bom && T >= S.bom.t) { for (const id of l) if (S.ps[id].tik) { const p = S.ps[id]; p.af = true; p.tik = false; p.at = T; this.meld('boem', { a: id, x: Math.round(P[id].x), y: Math.round(P[id].y) }); } S.bom = null; S.bn = T + 1900; if (this.leef().length < 2) { this.klaar(); return; } return; }
    if (o.m === 'bom' && !S.bom && T >= S.bn) { const k = this.leef(), n = hussel(k).slice(0, k.length >= 6 ? 2 : 1); for (const id of n) { S.ps[id].tik = true; S.ps[id].b = 0; S.ps[id].fx.vast = T + 900; this.past(S.ps[id]); } this.lont(T + 900); this.meld('nieuw', { a: n[0] }); return; }
    const tm = o.m === 'teams'; if (tm) { const v = l.filter((id) => !S.ps[id].tik), d = v.filter((id) => S.ps[id].vs).length / Math.max(1, v.length); S.ts[S.jg] += dt * d; if (d === 1 && v.length && T < S.tot) { this.samen(v); return; } for (const id of v) if (S.ps[id].vs && P[id].y > 716 && !(this.pos[id].f & 1)) { const s = this.M.start.map((x) => [Math.abs(x.x - P[id].x), x]).sort((a, b) => a[0] - b[0])[0][1]; this.zet(id, s.x, s.y); P[id] = this.nu(id); } }   // bevroren en eronder uit gevallen: terug op de baan
    if (T >= S.tot) { if (tm) this.helft(); else this.klaar(); return; }
    this.dingen(T, l, P); const m_ = (x) => (S.ps[x].fx.mini > T ? .5 : 1), raak = (a, b, r = 5) => bots(P[a], m_(a), P[b], m_(b), r);
    for (const k of this.los) { const [a, b] = k.split('|'); if (!P[a] || !P[b] || !raak(a, b, 26)) this.los.delete(k); }
    for (const a of l) { const A = S.ps[a]; if (!A.tik || A.fx.vast > T) continue; for (const b of l) { const q = S.ps[b]; if (a === b || q.tik || q.vs || q.b > T || this.los.has(a + '|' + b) || this.los.has(b + '|' + a) || !raak(a, b)) continue; this.tikt(a, b); if (!A.tik) break; } }
    if (tm) for (const a of l) { const A = S.ps[a]; if (A.tik || A.vs || A.fx.vast > T) continue; for (const b of l) if (S.ps[b].vs && raak(a, b)) this.vrij(a, b); }
    if (o.m === 'besmetting' && !this.leef().some((id) => !S.ps[id].tik)) { this.klaar(); return; }
    if (o.k) this.M.blok.forEach((b, i) => { if (S.bx[i] > T) return; for (const id of l) { const p = S.ps[id]; if (p.it || p.vs || Math.abs(P[id].x - b.x) > 32 || Math.abs(P[id].y - HO / 2 - b.y) > 38) continue; const kan = this.kan(p); if (!kan.length) continue; S.bx[i] = T + 7000; p.it = lot(kan); p.ia = T + 900; p.bl++; this.meld('blok', { a: id, i }); break; } });
  }
  /* alles wat even in de baan staat: nep-poppetjes, plassen slijm en muurtjes */
  dingen(T, l, P) {
    const S = this.S, n0 = S.sl.length + S.mu.length; if (n0) { S.sl = S.sl.filter((x) => x.t > T); S.mu = S.mu.filter((x) => x.t > T); if (S.sl.length + S.mu.length !== n0) this.vuil = true; }
    for (const id of l) { const s = (this.spoor[id] ||= []), p = S.ps[id]; if (!s.length || T - s[s.length - 1][0] >= 100) { s.push([T, P[id].x, P[id].y]); while (s.length > 1 && T - s[1][0] >= 3000) s.shift(); } if (S.sl.length && !p.vs && !(p.b > T) && this.pos[id].f & 1) for (const q of S.sl) if (q.a !== id && !(this.o.m === 'teams' && S.ps[q.a]?.tm === p.tm) && Math.abs(P[id].y - q.y) < 7 && P[id].x > q.x0 - 8 && P[id].x < q.x1 + 8) { if (!(p.fx.traag > T + 2000)) { if (!(p.fx.traag > T)) this.meld('plak', { a: id, x: Math.round(P[id].x), y: q.y }); p.fx.traag = T + 2500; this.vuil = true; } break; } }
    for (const q of S.nep) {
      const n = this.np[q.id], e = S.ps[q.a]; for (let i = 0; i < 16 && n.T < T; i++) { n.T += 1000 / 60; const p = n.p; if ((p.x < 40 && n.d < 0) || (p.x > W - 40 && n.d > 0)) n.d = -n.d; const vast = p.mu === n.d && Math.abs(p.vx) < 20; if (vast && p.gr && n.h-- < 0) { n.d = -n.d; n.h = 2; } if ((p.gr && (vast || Math.random() < .014)) || (vast && p.vy > 0)) n.s = n.T + 260; stap(metMuur(this.M, S.mu, p), p, (n.d < 0 ? L : R) | (n.s > n.T && n.s - n.T < 250 ? SPRING : 0), 1 / 60, (n.T - S.t0) / 1000); } n.T = T;
      if (q.t < T || !e || e.af || e.vs || e.tik !== q.tik || l.some((x) => S.ps[x].tik !== q.tik && !S.ps[x].vs && !(S.ps[x].fx.vast > T) && bots(P[x], 1, n.p, 1, 3))) { q.weg = 1; this.meld('plof', { a: q.a, x: Math.round(n.p.x), y: Math.round(n.p.y) }); delete this.np[q.id]; }
    } if (S.nep.some((q) => q.weg)) S.nep = S.nep.filter((q) => !q.weg);
  }
  /* waar een muurtje past: achter je, anders net iets verder of voor je. Nooit voor een doorgang of door een blokje */
  plekMuur(me, kant) { const M = this.M, r = Math.floor((me.y - 1) / VAK), k0 = Math.floor(me.x / VAK), vrij = (k, q) => k >= 0 && k < KOL && q >= 0 && q < RIJ && M.v[q][k] === '.' && !this.S.mu.some((m) => m.k === k && (m.r === q || m.r - 1 === q)) && !M.deur.some((d) => Math.abs(d.x - (k + .5) * VAK) < 50 && Math.abs(d.y - 20 - (q + .5) * VAK) < 70) && !M.blok.some((b) => Math.floor(b.x / VAK) === k && Math.floor(b.y / VAK) === q); for (const d of [-kant, -2 * kant, kant, 2 * kant]) if (vrij(k0 + d, r) && vrij(k0 + d, r - 1)) return { k: k0 + d, r }; return null; }
  gebruik(id) {
    const S = this.S, p = S.ps[id], T = this.T; if (S.fase !== 'spel' || !p || !p.it || p.kijk || p.af || p.ia > T || p.fx.vast > T) return; const w = p.it, me = this.nu(id), o = this.pos[id]; let bij = {};
    if (w === 'slijm') { const M = this.M, y = grond(M, me.x, me.y); if (y === null) return; let x0 = me.x, x1 = me.x; const kan = (x) => x > 4 && x < W - 4 && grond(M, x, y - 8) === y && M.v[y / VAK - 1]?.[Math.floor(x / VAK)] !== '#'; while (x0 > me.x - 58 && kan(x0 - 4)) x0 -= 4; while (x1 < me.x + 58 && kan(x1 + 4)) x1 += 4; S.sl.push({ x0: Math.round(x0), x1: Math.round(x1), y, t: T + 10000, a: id }); if (S.sl.length > 8) S.sl.shift(); }
    if (w === 'steen') { const q = this.plekMuur(me, o.vx ? Math.sign(o.vx) : o.k); if (!q) return; S.mu.push({ ...q, t: T + 5000, a: id }); bij = { x2: (q.k + .5) * VAK, y2: q.r * VAK }; }
    p.it = '';
    if (w === 'snel') p.fx.snel = T + 5000; else if (w === 'hoog') p.fx.hoog = T + 7000; else if (w === 'weg') p.fx.weg = T + 5000; else if (w === 'schild') { if (p.tik) p.fx.snel = T + 4000; else p.b = T + 4000; }
    else if (w === 'vries') { const l = this.leef().filter((x) => S.ps[x].tik !== p.tik && !S.ps[x].vs).map((x) => { const q = this.nu(x); return [Math.hypot(q.x - me.x, q.y - me.y), x]; }).filter((x) => x[0] < 330 && !(S.ps[x[1]].b > T)); for (const [, x] of l) S.ps[x].fx.vast = T + 1700; bij = { l: l.map((x) => x[1]) }; }
    else if (w === 'wissel') { const l = this.leef().filter((x) => x !== id && !S.ps[x].vs && (p.tik ? !S.ps[x].tik : true) && !(S.ps[x].b > T)); if (l.length) { const v = l.map((x) => { const q = this.nu(x); return [Math.hypot(q.x - me.x, q.y - me.y), x]; }).sort((a, b) => b[0] - a[0])[0][1], q = this.nu(v); this.zet(id, q.x, q.y); this.zet(v, me.x, me.y); this.los.add(id + '|' + v); bij = { b: v, x2: Math.round(q.x), y2: Math.round(q.y) }; } }
    else if (w === 'mini') p.fx.mini = T + 6000; else if (w === 'zweef') p.fx.zweef = T + 4000;
    else if (w === 'terug') { const s = this.spoor[id]?.[0]; if (s) { this.zet(id, s[1], s[2]); bij = { x2: Math.round(s[1]), y2: Math.round(s[2]) }; } this.spoor[id] = []; }
    else if (w === 'nep') { const k = 'n' + (S.nn = (S.nn || 0) + 1), d = -(Math.abs(o.vx) > 20 ? Math.sign(o.vx) : o.k), q = nieuwP(me.x, me.y, d); q.vx = d * 200; q.vy = o.f & 1 ? 0 : o.vy; q.gr = !!(o.f & 1); this.np[k] = { p: q, d, T, s: 0, h: 2 }; S.nep.push({ id: k, a: id, tik: p.tik, t: T + 6000 }); }
    else if (w === 'wind') { const l = this.buurt(id, 270, true).filter((x) => !(S.ps[x.id].fx.vast > T)); for (const x of l) this.stoot(x.id, (x.dx < 0 ? -1 : 1) * (820 - x.d), -430); bij = { l: l.map((x) => x.id) }; }
    else if (w === 'magneet') { const l = this.buurt(id, 330).filter((x) => !(S.ps[x.id].fx.vast > T)); for (const x of l) this.stoot(x.id, (x.dx < 0 ? 1 : -1) * Math.min(560, x.d * 2), -230); bij = { l: l.map((x) => x.id) }; }
    else if (w === 'draai') { const l = this.buurt(id, 330); for (const x of l) S.ps[x.id].fx.draai = T + 3000; bij = { l: l.map((x) => x.id) }; }
    else if (w === 'inkt') { const l = this.buurt(id, 1e4); for (const x of l) S.ps[x.id].fx.inkt = T + 3000; bij = { l: l.map((x) => x.id) }; }
    this.meld('kracht', { a: id, k: w, x: Math.round(me.x), y: Math.round(me.y), ...bij });
  }
  /* teams: de punten. Wie het andere team het langst liet stilstaan, wint; daarbovenop telt wat je zelf deed */
  klaarT() {
    const S = this.S, T = this.T, s = S.ts.map((x) => Math.round(x / 1000)), win = s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1; if (win >= 0) S.tw[win]++; S.tz = S.tz.map((x, i) => x + s[i]);
    const uit = this.spelers().map((id) => { const p = S.ps[id], pt = (win < 0 ? 7 : p.tm === win ? 10 : 4) + Math.min(5, p.n + p.rd); p.pt += pt; if (p.tm === win) p.w++; return { id, tm: p.tm, pl: win < 0 || p.tm === win ? 1 : 2, pt, s: 0, n: p.n, r: p.rd, to: p.pt }; }).sort((a, b) => b.pt - a.pt);
    S.fase = 'uit'; for (const u of uit) { const p = S.ps[u.id]; p.fx = {}; p.it = ''; p.vs = false; p.tik = false; } S.nep = []; S.uit = { tot: T + 8000, l: uit, d: Math.round((T - S.t0) / 1000), tm: { s, win } }; this.meld('uit');
  }
  klaar() {
    if (this.o.m === 'teams') { this.klaarT(); return; }
    const S = this.S, m = this.o.m, T = this.T, l = this.spelers(), n = l.length; let r;
    if (m === 'gewoon') r = l.map((id) => [id, S.ps[id].s]); else if (m === 'bom') r = l.map((id) => [id, S.ps[id].af ? S.tot + 1 - S.ps[id].at : 0]); else { const st = S.start || []; r = l.filter((id) => !st.includes(id)).map((id) => [id, S.ps[id].tik ? S.tot + 1 - S.ps[id].at : 0]); }
    r.sort((a, b) => a[1] - b[1]); let pl = 0; const uit = r.map(([id, v], i) => { if (!i || Math.abs(v - r[i - 1][1]) > (m === 'gewoon' ? 0 : 1)) pl = i + 1; return { id, pl, pt: PT[pl - 1] ?? 0, s: Math.round(S.ps[id].s / 1000), n: S.ps[id].n }; });
    if (m === 'besmetting') for (const id of l) if ((S.start || []).includes(id)) { const doel = Math.max(1, r.length), pak = r.filter(([x]) => S.ps[x].tik).length; uit.push({ id, pl: 0, pt: Math.round(8 * pak / doel), s: Math.round(S.ps[id].s / 1000), n: S.ps[id].n, st: 1 }); }
    for (const u of uit) { const p = S.ps[u.id]; p.pt += u.pt; if (u.pl === 1) p.w++; u.to = p.pt; } uit.sort((a, b) => b.pt - a.pt); if (n < 2 && uit.length) uit[0].pl = 1;
    S.fase = 'uit'; S.bom = null; S.nep = []; for (const id of l) { S.ps[id].fx = {}; S.ps[id].it = ''; } S.uit = { tot: T + 8000, l: uit, d: Math.round((T - S.t0) / 1000) }; this.meld('uit');
  }
}
/* wat een poppetje nu kan (voor stap in tagbaan.js) */
export const krachtVan = (p, T) => ({ snel: p.fx.snel > T, hoog: p.fx.hoog > T, vast: p.fx.vast > T, traag: p.fx.traag > T, zweef: p.fx.zweef > T, om: p.fx.draai > T });
