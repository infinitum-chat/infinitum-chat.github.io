/* Wobbly Neighbours: alles wat je buiten kunt doen, voor zover het op het speelveld te zien is: beestjes, planten en schatten, vissen, je doos duwen, een gesprek van dichtbij, en tekst boven hoofden.
   Dit zijn functies van Spel (js/wobblyspel.js); ze staan hier apart omdat dat bestand anders te groot wordt. Of iets echt lukt, beslist altijd de gameserver. */
import { BX, BY, px, py } from './wobblydoek.js?v=1.0.0';
import { ondergrond, doosMag, doosVoor, DOOS } from './wobblywereld.js?v=1.0.4';
import { HENGEL, DOE } from './wobblypop.js?v=1.0.4';
import { SPUL, beestPlek, vliegt } from './wobblybuit.js?v=1.0.0';
import { spul, inBuurt } from './wobblyspul.js?v=1.0.0';
import { _t } from './i18n.js?v=1.0.134';
const klem = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2, INKT = '#4b3554';
const water = (w, x, y) => { const m = ondergrond(w, x, y); return m === 'water' || m === 'vijver'; };
/* waar een toonbank bediend kan worden, ook als de baas even thuis is */
export const TOONBANK = { rommel: [7.7, 5.9], makelaar: [3.9, 2.7] };
export const DOEN = {
  nu_() { return this.X.nu ? this.X.nu() : Date.now(); },
  spulBegin(m) { this.bt = new Map((m.bt || []).map(([i, c, x, y]) => [i, { i, c, x, y }])); this.thuisB = new Set(m.ths || []); this.vis = null; this.ges = null; this.hoog = null; this.duw = null; this.stem = new Map(); this.mijnMic = 0; },
  /* berichten van de server. Geeft true als het hier hoort */
  spulBericht(m) {
    switch (m.t) {
      case 'bt': if (m.e) { const [i, c, x, y] = m.e; this.bt.set(i, { i, c, x, y, n: this.t }); } else { const q = this.bt.get(m.w); this.bt.delete(m.w); if (q && this.w.id === 'buiten') { const p = this.plekB(q); if (m.h === 'graaf') this.kluit(q.x, q.y); else if (m.h === 'schrik') this.stof(p.x, p.y, 3); else if (m.d && m.h !== 'weg') this.stof(p.x, p.y, 4); } } this.kd = 0; return true;
      case 'ths': this.thuisB = new Set(m.l); this.kd = 0; return true;
      case 'schud': { const d = this.plekken.buiten?.w.dingen[m.d], o = d && this.plekken.buiten.l.find((q) => q.d === d); if (o) { o.wt = 0; this.stoot(o, 5); } return true; }
      case 'doe': { const p = this.mensen.find((q) => q.id === m.id); if (!p) return true; if (m.d === 'hengelweg') { p.doe = null; p.vx_ = null; if (m.c) { p.hoog = { c: m.c, t: p.t }; } } else if (m.d === 'beet') this.plons(p.vx_?.[0], p.vx_?.[1], 1); else { this.armen(p, m.d, m.c, p.t); if (m.x) p.vx_ = [m.x, m.y]; } return true; }
      case 'vis': this.visBericht(m); return true; case 'lijn': if (this.vis) Object.assign(this.vis, { a: m.a / 100, sp: m.s / 100, r: m.r }); return true;
      case 'duwt': if (m.nee) return false; { const P = this.P; this.pad = null; this.fiets = 0; P.fiets = 0; this.X.fiets?.(false); this.ik.zet(m.x, m.y, m.k, 0, m.ep); this.ik.P.zw = m.aan; P.zw = m.aan; P.k = m.k; this.rest = 0; this.duw = m.aan ? { t: this.t, nee: '' } : null; const d = this.mijnDing(); if (d) { d.leeg = !!m.aan; this.plekken.buiten.w.dv = (this.plekken.buiten.w.dv || 0) + 1; } this.kd = 0; this.deurNu = undefined; this.X.duwt?.(!!m.aan); if (!m.aan) { this.stof(m.x, m.y, 8); this.X.klank?.plof?.(); } } return false;
      case 'wieb': { const o = this.plekken.buiten?.dozen.find((q) => q.sl === m.s); if (o) { o.wt = 0; this.stoot(o, 5); } return true; }
      case 'chat': { const p = m.id === this.ep0id ? this.P : this.mensen.find((q) => q.id === m.id); if (p && m.z) { this.zegt(p, m.z, klem(3.4 + m.z.length * .06, 4, 9)); p.sx += .4; } return false; }
      case 'stem': this.stem = new Map(m.l); return false; case 'mic': this.mijnMic = m.aan; return false;
    } return false;
  },
  zegt(p, z, d = 4.2) { const w = []; for (const s of String(z).split(' ')) { let q = s; while (q.length > 22) { w.push(q.slice(0, 21) + '-'); q = q.slice(21); } w.push(q); } p.zegt = w.join(' '); p.zegT = p.zegD = d; },
  mijnDing() { return this.plekken.buiten?.w.dingen.find((d) => d.slot && d.slot === this.mijnDoos); },
  armen(p, d, k, t) { p.doe = d; p.doe0 = t; p.doeK = k || 1; },
  /* wat iemands armen nu doen, voor tekenPop */
  armNu(p, ik) { const t = ik ? this.t : p.t; if (p.zw) return { doe: 'duw', doeT: 1 }; if (!p.doe) return null; const a = t - p.doe0; if (p.doe === 'hengel') return { doe: a < DOE.gooi ? 'gooi' : 'hengel', doeT: a, doeK: p.doeK }; if (a > DOE[p.doe]) { p.doe = null; return null; } return { doe: p.doe, doeT: a, doeK: p.doeK }; },
  plekB(q) { return SPUL[q.c]?.k === 'b' ? beestPlek(q, this.nu_()) : { x: q.x, y: q.y, z: 0, k: 0 }; },

  /* ---------- wat kun je hier doen? Het dichtstbijzijnde wint ---------- */
  kans() {
    const P = this.P, w = this.w; if (this.gast || P.tuk) return null; if (w.binnen) { const t = TOONBANK[w.id]; return t && Math.hypot(t[0] - P.x, t[1] - P.y) < 1.9 ? (this.toonb ||= {})[w.id] ||= { toon: w.id } : null; } if (w.id !== 'buiten' || P.fiets || P.zw) return null;
    let b = null, bd = 9; for (const q of this.bt.values()) { const g = q.c === 'graaf', beest = SPUL[q.c]?.k === 'b', p = this.plekB(q), a = Math.hypot(p.x - P.x, p.y - P.y); if (a > (beest ? 2.1 : g ? 1.35 : 1.45) || (beest && !this.X.heeft?.('net'))) continue; const r = a + (beest ? 0 : .3); if (r < bd) { bd = r; b = q; } } if (b) return b.act ||= { act: b.c === 'graaf' ? 'graaf' : SPUL[b.c].k === 'b' ? 'net' : 'pak', q: b };
    if (this.X.heeft?.('hengel')) { const c = Math.cos(P.k), s = Math.sin(P.k); if ([3, 2.4, 3.6, 1.8].some((d) => water(w, P.x + c * d, P.y + s * d) && water(w, P.x + c * d + .5, P.y + s * d) && water(w, P.x + c * d - .5, P.y + s * d) && water(w, P.x + c * d, P.y + s * d + .5) && water(w, P.x + c * d, P.y + s * d - .5))) return this.visA ||= { act: 'vis' }; }
    this.bomen ||= w.dingen.map((d, i) => [d, i]).filter(([d]) => d.t === 'boom'); for (const [d, i] of this.bomen) if (Math.abs(d.x - P.x) < 1.8 && Math.abs(d.y - P.y) < 1.8 && Math.hypot(d.x - P.x, d.y - P.y) < 1.75 && (d.x - P.x) * Math.cos(P.k) + (d.y - P.y) * Math.sin(P.k) > .25) return this.act_(d, { act: 'schud', i });
    const o = this.p.dozen.find((e) => !e.d.leeg && e.d.slot !== this.mijnDoos && e.d.in_?.n && Math.hypot(e.d.x + .85 - P.x, e.d.y + .65 - P.y) < 1.75); return o ? this.act_(o.d, { grap: o.d.slot, d: o.d }) : null;
  },
  /* steeds hetzelfde voorwerp terug, zonder iets aan het ding zelf te veranderen */
  act_(d, a) { const m = this.acts ||= new WeakMap(); if (!m.has(d)) m.set(d, a); return m.get(d); },
  doeKans(d) {
    const P = this.P, X = this.X; if (!X.lijn?.()) return; if (d.toon) { X.toonbank?.(d.toon); return; } if (d.grap) { X.zeg({ t: 'grap', s: d.grap }); return; }
    if (d.act === 'pak') { this.armen(P, 'pak', 1, this.t); X.zeg({ t: 'pak', i: d.q.i }); } else if (d.act === 'graaf') { const t = X.heeft?.('schep'); if (t) { this.armen(P, 'schep', t, this.t); X.klank?.graaf?.(); } X.zeg({ t: 'graaf', i: d.q.i }); } else if (d.act === 'schud') { P.sx += .8; X.klank?.ritsel?.(); X.zeg({ t: 'schud', i: d.i }); } else if (d.act === 'net') this.zwaai(); else if (d.act === 'vis') { X.zeg({ t: 'gooi' }); }
  },
  zwaai() { const t = this.X.heeft?.('net'); if (!t || this.w.id !== 'buiten' || this.P.fiets || this.P.zw || this.vis || this.zwT > this.t) return; this.zwT = this.t + .78; this.armen(this.P, 'net', t, this.t); this.X.klank?.zwaai?.(); /* je slaat vanzelf de goede kant op */ let b = null, bd = 2.6; for (const q of this.bt.values()) if (SPUL[q.c]?.k === 'b') { const p = this.plekB(q), a = Math.hypot(p.x - this.P.x, p.y - this.P.y); if (a < bd) { bd = a; b = p; } } if (b) this.P.k = this.ik.P.k = Math.atan2(b.y - this.P.y, b.x - this.P.x); this.X.zeg({ t: 'net', k: Math.round(this.P.k * 100) / 100 }); },

  /* ---------- vissen ---------- */
  visBericht(m) {
    const K = this.X.klank, v = this.vis; if (m.s === 'dob') { this.pad = null; this.armen(this.P, 'hengel', this.X.heeft?.('hengel'), this.t); this.vis = { s: 'dob', x: m.x, y: m.y, t: this.t, a: .62, sp: 0, r: 0 }; K?.zwaai?.(); setTimeout(() => this.vis && this.plons(m.x, m.y), 430); } else if (m.s === 'tik' && v) { v.tik = this.t; this.plons(v.x, v.y, 0, 3); K?.tikje?.(); } else if (m.s === 'beet' && v) { v.s = 'beet'; v.t = this.t; v.ms = m.ms; this.plons(v.x, v.y, 1); K?.beet?.(); } else if (m.s === 'trek' && v) { v.s = 'trek'; v.g = m.g; v.t = this.t; v.a = .62; v.sp = .3; v.in_ = 1; } else if (v || m.s === 'droog') { if (v) { this.plons(v.x, v.y, m.s === 'binnen'); if (m.s === 'knap') K?.knap?.(); } this.vis = null; this.P.doe = null; } this.kd = 0; this.deurNu = undefined; this.X.vis?.(m.s, m);
  },
  /* de knop ingedrukt of los. In het water: ophalen. Aan de haak: vasthouden is inhalen */
  visKnop(in_) { const v = this.vis; if (!v) return false; if (v.s === 'trek') { if (v.in_ !== (in_ ? 1 : 0)) { v.in_ = in_ ? 1 : 0; this.X.zeg({ t: 'hou', aan: v.in_ }); } } else if (in_ && this.t - v.t > (v.s === 'beet' ? 0 : .6) && !v.op) { v.op = this.t; this.X.zeg({ t: 'haalop' }); } return true; },
  diep(x) { return x > 88 && x < 106 ? .75 : .06; },
  plons(x, y, hard, n = 7) { if (x === undefined || this.w.id !== 'buiten') return; this.ringen ||= []; this.ringen.push({ x, y, t: this.t }, ...(hard ? [{ x, y, t: this.t + .18 }] : [])); this.X.klank?.plons?.(hard); if (!this.stil) for (let i = 0; i < n * (hard ? 1.6 : 1); i++) this.deeltjes.push({ x, y, z: -this.diep(x) + .1, vx: (Math.random() - .5) * 1.6, vy: (Math.random() - .5) * 1.6, vz: 1 + Math.random() * (hard ? 1.8 : .9), t: 0, d: .55, k: '#dff3fa', drup: 1 }); },
  kluit(x, y) { if (!this.stil) for (let i = 0; i < 12; i++) this.deeltjes.push({ x, y, z: .1, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 1 + Math.random() * 1.4, t: 0, d: .6, k: i % 2 ? '#8a5a3c' : '#a87c58', drup: 1 }); },
  /* dobber, schaduw van de vis en ringen in het water: net boven de grond, onder al het andere */
  visOnder(c, T) {
    const s = this.cam.z * this.dpr; if (this.ringen?.length) { this.ringen = this.ringen.filter((r) => this.t - r.t < .9); for (const r of this.ringen) { const a = (this.t - r.t) / .9; if (a < 0) continue; T(s, px(r.x, r.y), py(r.x, r.y, -this.diep(r.x))); c.globalAlpha = (1 - a) * .8; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 5 + a * 26, (5 + a * 26) / 2, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; } }
    const v = this.vis; if (v) { const t = this.t - v.t, [x, y] = this.visPlek(v), g = v.s === 'trek' ? .7 + v.g * .18 : .95, ver = v.s === 'dob' ? (this.t - (v.tik || -9) < .5 ? .25 : .75 + Math.sin(this.t * .9) * .25) : .05, h = v.s === 'trek' ? Math.atan2(y - this.P.y, x - this.P.x) + Math.sin(this.t * (v.r ? 19 : 8)) * .5 : Math.PI * .8 + this.t * .2; if (t > .9 || v.s !== 'dob') { const X = x + Math.cos(h) * ver, Y = y + Math.sin(h) * ver; T(s, px(X, Y), py(X, Y, -this.diep(x))); c.rotate(Math.atan2((Math.cos(h) + Math.sin(h)) * .5, Math.cos(h) - Math.sin(h))); c.globalAlpha = .34 * Math.min(1, (v.s === 'dob' ? t - .9 : 1) * 2); c.fillStyle = '#23405a'; c.beginPath(); c.ellipse(0, 0, 15 * g, 6.5 * g, 0, 0, TAU); c.fill(); const w = Math.sin(this.t * (v.r ? 30 : 11)) * 4; c.beginPath(); c.moveTo(12 * g, 0); c.lineTo(22 * g, -6 * g + w); c.lineTo(22 * g, 6 * g + w); c.closePath(); c.fill(); c.globalAlpha = 1; } }
  },
  visPlek(v) { if (v.s !== 'trek') return [v.x, v.y]; const P = this.P, a = .35 + v.a * .95; return [P.x + (v.x - P.x) * a, P.y + (v.y - P.y) * a]; },
  /* de lijn van de punt van de hengel naar de dobber, en de dobber zelf */
  lijnTeken(c, T, p, o, v) {
    const ik = p === this.P, a = (ik ? this.t : p.t) - p.doe0; if (p.doe !== 'hengel' || a < .32) return; const [f, z, h] = HENGEL.map((q) => q * (o.maat || 1)), cs = Math.cos(p.k), sn = Math.sin(p.k), tx = p.x + cs * f - sn * z, ty = p.y + sn * f + cs * z, A = [px(tx, ty), py(tx, ty, h)], [x, y] = this.visPlek(v), u = klem((a - .32) / .2, 0, 1), d = this.diep(v.x), duik = v.s === 'beet' ? .3 + Math.sin(this.t * 24) * .06 : v.s === 'trek' ? .1 : this.t - (v.tik || -9) < .25 ? .12 : Math.sin(this.t * 2.2) * .03, E = [A[0] + (px(x, y) - A[0]) * u, A[1] + (py(x, y, -d - duik) - A[1]) * u - Math.sin(u * Math.PI) * 30], s = this.cam.z * this.dpr, slap = v.s === 'trek' ? (1 - v.sp) * 16 : 15; T(s); c.lineCap = 'round'; c.strokeStyle = v.s === 'trek' && v.sp > .72 ? '#e0452f' : 'rgba(255,255,255,.95)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(...A); c.quadraticCurveTo((A[0] + E[0]) / 2, (A[1] + E[1]) / 2 + slap, ...E); c.stroke(); if (v.s === 'trek') return; T(s, ...E); c.beginPath(); c.arc(0, -2, 4.6, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(0, -2, 4.6, Math.PI, 0); c.fillStyle = '#e5402f'; c.fill(); c.beginPath(); c.arc(0, -2, 4.6, 0, TAU); c.strokeStyle = INKT; c.lineWidth = 1.4; c.stroke(); if (v.s === 'beet') { c.translate(0, -24 + Math.sin(this.t * 14) * 2); c.scale(1.3, 1.3); c.font = '700 22px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#fffaf0'; c.strokeText('!', 0, 0); c.fillStyle = '#e0452f'; c.fillText('!', 0, 0); }
  },

  /* ---------- tekenen ---------- */
  /* alles wat ligt, kruipt en vliegt, met zijn plek in de volgorde */
  buitLosse(erbij, v) {
    const s = () => this.cam.z * this.dpr; for (const q of this.bt?.values() || []) { const X = px(q.x, q.y), Y = py(q.x, q.y); if (X < v.sx - 90 || X > v.sx + v.sw + 90 || Y < v.sy - 90 || Y > v.sy + v.sh + 120) continue; const p = this.plekB(q); erbij(p.x, p.y, 20, (c, T) => { const t = this.t - (q.n ?? -9), val = SPUL[q.c]?.k === 'e' && t < .45 ? (1 - (t / .45) ** 2) * 70 : t < .35 && SPUL[q.c]?.k !== 'b' ? Math.sin(t / .35 * Math.PI) * 9 : 0; T(s(), px(p.x, p.y), py(p.x, p.y)); if (this.opname) c.globalAlpha = .999; inBuurt(c, q.c, this.t + q.i, (vliegt(q.c) ? p.z * 39 : 0) + val, p.k, this.stil); c.globalAlpha = 1; if (SPUL[q.c]?.k === 'k' && !this.stil) { const g = .5 + Math.sin(this.t * 3) * .5; c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 1.5 : 6 * g; c.lineTo(12 + Math.cos(i * Math.PI / 4) * r, -18 + Math.sin(i * Math.PI / 4) * r); } c.fill(); } }); }
  },
  /* een doos die verschoven wordt: voor wie hem duwt uit, met op de grond of hij daar mag staan */
  duwLosse(uit, v) {
    for (const o of this.p.dozen) { const d = o.d, ik = d.slot === this.mijnDoos && this.duw, p = ik ? this.P : d.in_?.v && this.mensen.find((q) => q.id === d.in_.v); if (!p) continue; if (!ik) p.zw = 1; const r = ik ? doosVoor(p.x, p.y, p.k) : null, x = p.x + Math.cos(p.k) * 1.28 - DOOS[0] / 2, y = p.y + Math.sin(p.k) * 1.12 - DOOS[1] / 2, E = { ...d, x, y, leeg: false, mt: null }, q = Object.assign(Object.create(null), o, { d: E, x0: x, y0: y, x1: x + DOOS[0], y1: y + DOOS[1], ax: px(x, y), ay: py(x, y), sx: o.sx + px(x, y) - o.ax, sy: o.sy + py(x, y) - o.ay, vaag: 1, wb: Math.sin(this.t * 15) * .012 * (p.gang || 0) }); delete E.o;
      if (ik) { if (!(this.duwT > this.t)) { this.duwT = this.t + .12; const nee = doosMag(this.w, this.p.bots, r[0], r[1], d.slot); if (nee !== this.duw.nee || this.duw.nieuw === undefined) { this.duw.nee = nee; this.duw.nieuw = 1; this.X.duwStand?.(nee); } } this.duw.vak = r; } uit.push({ x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, z: 0, sx: q.sx, sy: q.sy, sw: o.sw, sh: o.sh, f: (c, T) => this.ding(c, q, T) }); }
    if (!this.duw) for (const p of this.mensen) if (p.zw && !this.p.dozen.some((o) => o.d.in_?.v === p.id)) p.zw = 0;
  },
  duwOnder(c, T) { const d = this.duw; if (!d?.vak) return; const [x, y] = d.vak, k = d.nee ? '#e0452f' : '#4fae4a', h = [[0, 0], [DOOS[0], 0], [DOOS[0], DOOS[1]], [0, DOOS[1]]]; T(); c.beginPath(); for (const [a, b] of h) c.lineTo(px(x + a, y + b), py(x + a, y + b)); c.closePath(); c.globalAlpha = .38; c.fillStyle = k; c.fill(); c.globalAlpha = 1; c.strokeStyle = k; c.lineWidth = 3; c.setLineDash([9, 6]); c.stroke(); c.setLineDash([]); },
  /* wat je net ving houd je even trots omhoog */
  laatZien(c, T) { for (const p of [this.P, ...this.mensen]) { const h = p.hoog, t = h && (p === this.P ? this.t : p.t) - h.t; if (!h) continue; if (t > (h.d || 1.9)) { p.hoog = null; continue; } const a = klem(Math.min(t * 7, ((h.d || 1.9) - t) * 5), 0, 1), s = this.cam.z * this.dpr; T(s * (.5 + a * .7), px(p.x, p.y), py(p.x, p.y, 2.15)); c.globalAlpha = a; if (!this.stil) { c.save(); c.rotate(this.t * .6); c.fillStyle = 'rgba(255,246,200,.75)'; c.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 15 : 31; c.lineTo(Math.cos(i * Math.PI / 10) * r, Math.sin(i * Math.PI / 10) * r); } c.closePath(); c.fill(); c.restore(); } spul(c, h.c, this.t); c.globalAlpha = 1; } },
  /* een microfoontje boven wie met stem praat. Het beweegt mee met hoe hard iemand praat */
  micjes(c, T) { const l = []; if (this.mijnMic) l.push([this.P, this.X.hard?.(0) || 0]); for (const p of this.mensen) if (this.stem?.get(p.id)) l.push([p, this.X.hard?.(p.id) || 0]); for (const [p, h] of l) { if (p.zegT || p.tuk) continue; const s = Math.max(1, .9 / this.cam.z); T(this.cam.z * this.dpr * s, px(p.x, p.y), py(p.x, p.y, p.fiets ? 2.3 : 1.95)); if (h > .03) { c.globalAlpha = .55; c.strokeStyle = '#4fae4a'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, -4, 12 + Math.min(1, h * 2.2) * 8, 0, TAU); c.stroke(); c.globalAlpha = 1; } c.beginPath(); c.arc(0, -4, 11, 0, TAU); c.fillStyle = h > .03 ? '#4fae4a' : '#fffaf0'; c.fill(); c.strokeStyle = INKT; c.lineWidth = 2; c.stroke(); c.strokeStyle = c.fillStyle = h > .03 ? '#fff' : INKT; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.roundRect(-2.4, -11, 4.8, 8.5, 2.4); c.fill(); c.beginPath(); c.arc(0, -5.5, 4.8, .2, Math.PI - .2); c.moveTo(0, -.6); c.lineTo(0, 1.6); c.stroke(); } },

  /* ---------- een gesprek: de camera komt dichtbij ---------- */
  gesprek(id) { const v = id ? this.volk.find((q) => q.id === id) : null; this.ges = v || (id ? this.ges : null); this.pad = null; this.los(); this.in.clear(); this.cam.tz = this.zoom(); this.kd = 0; this.deurNu = undefined; if (!this.ges) { this.cam.tz = this.zoom(); return; } this.ges.zegT = 0; }
};
