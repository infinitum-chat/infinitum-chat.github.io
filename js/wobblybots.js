/* Wobbly Neighbours: waar mag je staan, en hoe loop je ergens naartoe. Weet niets van het scherm. */
import { maatVan } from './wobblywereld.js?v=1.0.4';
const VAK = 4;
/* een kartonnen doos: staat steeds waar d.x en d.y op dat moment zijn */
class Doos { constructor(d) { this.d = d; } get x0() { return this.d.x; } get y0() { return this.d.y; } get x1() { return this.d.x + 1.7; } get y1() { return this.d.y + 1.3; } }
export class Bots {
  constructor(w) {
    this.w = w; this.cel = w.cel || .5;   // hoe fijn de looproute rekent: in een huis fijner, want een deur is smal
    this.m = new Map(); this.alles = []; this.dozen = [];
    for (const d of w.dingen) { const m = d.mt ||= maatVan(d); if (d.slot) this.dozen.push(new Doos(d)); else if (m.vast && !m.z) this.erbij(m.r ? { x: d.x, y: d.y, r: m.r, d } : { x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y1, d }); } for (const v of w.vast) this.erbij({ ...v });
  }
  erbij(s) { this.alles.push(s); const a = s.r ? [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r] : [s.x0, s.y0, s.x1, s.y1]; for (let i = Math.floor(a[0] / VAK); i <= Math.floor(a[2] / VAK); i++) for (let j = Math.floor(a[1] / VAK); j <= Math.floor(a[3] / VAK); j++) { const k = i * 1000 + j; let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(s); } }
  rond(x, y, r) { const u = new Set(); for (let i = Math.floor((x - r) / VAK); i <= Math.floor((x + r) / VAK); i++) for (let j = Math.floor((y - r) / VAK); j <= Math.floor((y + r) / VAK); j++) for (const s of this.m.get(i * 1000 + j) || []) if (!s.d?.leeg) u.add(s); for (const s of this.dozen) if (!s.d.leeg && s.x0 < x + r && s.x1 > x - r && s.y0 < y + r && s.y1 > y - r) u.add(s); return u; }   // wat er niet staat (d.leeg), houdt niemand tegen
  /* hoe diep zit een rondje in een vorm: [hoever, richting x, richting y] of niets */
  static in_(s, x, y, r) {
    if (s.r) { const dx = x - s.x, dy = y - s.y, a = Math.hypot(dx, dy), d = s.r + r - a; return d > 0 ? (a > 1e-6 ? [d, dx / a, dy / a] : [d, 1, 0]) : null; }
    const qx = Math.max(s.x0, Math.min(s.x1, x)), qy = Math.max(s.y0, Math.min(s.y1, y)), dx = x - qx, dy = y - qy, a = Math.hypot(dx, dy); if (a > 1e-6) return a < r ? [r - a, dx / a, dy / a] : null;
    const l = [[x - s.x0, -1, 0], [s.x1 - x, 1, 0], [y - s.y0, 0, -1], [s.y1 - y, 0, 1]].sort((p, q) => p[0] - q[0])[0]; return [l[0] + r, l[1], l[2]];
  }
  vrij(x, y, r) { for (const s of this.rond(x, y, r)) if (Bots.in_(s, x, y, r)) return false; return true; }
  /* verplaats een rondje en duw het uit alles waar het in komt. Langs een muur schuif je dus gewoon door. Geeft { x, y, raak } */
  schuif(x, y, dx, dy, r, los = []) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * .6))); let raak = null; for (let i = 0; i < n; i++) { const ox = x, oy = y; x += dx / n; y += dy / n; for (let k = 0; k < 4; k++) { let erg = null; for (const s of [...this.rond(x, y, r), ...los]) { const q = Bots.in_(s, x, y, r); if (q && (!erg || q[0] > erg[0])) erg = [...q, s]; } if (!erg) break; x += erg[1] * (erg[0] + 1e-4); y += erg[2] * (erg[0] + 1e-4); raak = { s: erg[3], nx: erg[1], ny: erg[2] }; } if (raak && !this.vrij(x, y, r * .97)) { x = ox; y = oy; break; } }   // klem tussen twee dingen: blijven staan
    return { x, y, raak };
  }
  /* ---------- de weg zoeken ---------- */
  /* dozen kun je verschuiven, dus die tekenen we er elke keer los overheen. w.dv telt op zodra er een doos verandert */
  rooster() { if (!this.dozen.length) return this.vastRooster(); const dv = this.w.dv || 0; if (this.gd && this.gdv === dv) return this.gd; const { B, D, v } = this.vastRooster(), n = v.slice(); for (const s of this.dozen) if (!s.d.leeg) this.stempel(n, B, D, s); this.gdv = dv; return (this.gd = { B, D, v: n }); }
  stempel(v, B, D, s) { const R = .33, CEL = this.cel, a = s.r ? [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r] : [s.x0, s.y0, s.x1, s.y1]; for (let j = Math.max(0, Math.floor((a[1] - R) / CEL)); j <= Math.min(D - 1, (a[3] + R) / CEL); j++) for (let i = Math.max(0, Math.floor((a[0] - R) / CEL)); i <= Math.min(B - 1, (a[2] + R) / CEL); i++) if (Bots.in_(s, (i + .5) * CEL, (j + .5) * CEL, R)) v[j * B + i] = 0; }
  vastRooster() {
    if (this.g) return this.g; const CEL = this.cel, B = Math.ceil(this.w.b / CEL), D = Math.ceil(this.w.d / CEL), v = new Uint8Array(B * D).fill(1); for (const l of this.w.grond) { const k = l.weg ? 2 : l.brug || l.m === 'zebra' ? 1 : 0; if (!k || !l.r) continue; for (let j = Math.max(0, Math.floor(l.r[1] / CEL)); j < Math.min(D, l.r[3] / CEL); j++) for (let i = Math.max(0, Math.floor(l.r[0] / CEL)); i < Math.min(B, l.r[2] / CEL); i++) v[j * B + i] = k; }
    for (const s of this.alles) this.stempel(v, B, D, s);
    return (this.g = { B, D, v });
  }
  dichtbij(x, y, max = 14) { const { B, D, v } = this.rooster(), CEL = this.cel, ci = Math.floor(x / CEL), cj = Math.floor(y / CEL); for (let r = 0; r <= max; r++) { let b = -1, bd = 1e9; for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= B || j >= D || !v[j * B + i]) continue; const d = Math.hypot((i + .5) * CEL - x, (j + .5) * CEL - y); if (d < bd) { bd = d; b = j * B + i; } } if (b >= 0) return b; } return -1; }
  pad(x0, y0, x1, y1) {
    const { B, D, v } = this.rooster(), CEL = this.cel, a = this.dichtbij(x0, y0, 4), z = this.dichtbij(x1, y1); if (a < 0 || z < 0) return null; const zi = z % B, zj = (z / B) | 0, N = B * D; if (!this.ko || this.ko.length !== N) { this.ko = new Float32Array(N); this.van = new Int32Array(N); this.st = new Uint32Array(N); this.beurt = 0; } const { ko, van, st } = this, b = ++this.beurt, hp = [], hw = [];
    const op = (i, f) => { let k = hp.length; hp.push(i); hw.push(f); while (k) { const o = (k - 1) >> 1; if (hw[o] <= f) break; hp[k] = hp[o]; hw[k] = hw[o]; k = o; } hp[k] = i; hw[k] = f; }, af = () => { const r = hp[0], i = hp.pop(), f = hw.pop(); if (hp.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= hp.length) break; if (c + 1 < hp.length && hw[c + 1] < hw[c]) c++; if (hw[c] >= f) break; hp[k] = hp[c]; hw[k] = hw[c]; k = c; } hp[k] = i; hw[k] = f; } return r; };
    const h = (i) => { const dx = Math.abs(i % B - zi), dy = Math.abs(((i / B) | 0) - zj); return Math.max(dx, dy) + .414 * Math.min(dx, dy); }; ko[a] = 0; van[a] = -1; st[a] = b; op(a, h(a)); let klaar = false;
    while (hp.length) { const i = af(); if (i === z) { klaar = true; break; } const x = i % B, y = (i / B) | 0, g = ko[i]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= B || ny >= D) continue; const n = ny * B + nx; if (!v[n] || (dx && dy && (!v[y * B + nx] || !v[ny * B + x]))) continue; const c = g + (dx && dy ? 1.414 : 1) * (v[n] === 2 ? 1.35 : 1); if (st[n] !== b || c < ko[n] - 1e-4) { ko[n] = c; van[n] = i; st[n] = b; op(n, c + h(n)); } } }
    if (!klaar) return null; const r = []; for (let i = z; i >= 0; i = van[i]) r.push([(i % B + .5) * CEL, (((i / B) | 0) + .5) * CEL]); r.reverse(); if (this.vrij(x1, y1, .31)) r[r.length - 1] = [x1, y1];
    /* hoeken afsnijden waar je rechtdoor kunt lopen */ const u = [r[0]]; let k = 0; while (k < r.length - 1) { let n = Math.min(r.length - 1, k + 40); while (n > k + 1 && !this.recht(r[k], r[n])) n--; u.push(r[n]); k = n; } return u.slice(1);
  }
  recht(a, b) { const { B, v } = this.rooster(), CEL = this.cel, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .2); let w = 0; for (let i = 0; i <= n; i++) { const q = v[Math.floor((a[1] + (b[1] - a[1]) * i / n) / CEL) * B + Math.floor((a[0] + (b[0] - a[0]) * i / n) / CEL)]; if (!q) return false; if (q === 2) w++; } return w < 14 || v[Math.floor(a[1] / CEL) * B + Math.floor(a[0] / CEL)] === 2; }
}
