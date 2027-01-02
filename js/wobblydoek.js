/* Wobbly Neighbours: schuin van boven tekenen (isometrisch) op een canvas.
   De wereld: x loopt op het scherm naar rechtsonder, y naar linksonder, z omhoog. Eén vakje (1 x 1) is op het scherm 64 breed en 32 hoog, één omhoog is 39.
   Muren die je ziet kijken naar +y (linksonder) of +x (rechtsonder). Op zo'n muur teken je gewoon plat: u naar rechts, v naar beneden, in vakjes. */
export const BX = 32, BY = 16, BZ = 39, px = (x, y) => (x - y) * BX, py = (x, y, z = 0) => (x + y) * BY - z * BZ;
export const naarWereld = (sx, sy) => [(sx / BX + sy / BY) / 2, (sy / BY - sx / BX) / 2];
export const maak = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
/* toeval dat elke keer hetzelfde is */
export const toeval = (s) => { let a = s >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const zaadVan = (t) => { let n = 7; for (let i = 0; i < t.length; i++) n = (Math.imul(n, 31) + t.charCodeAt(i)) | 0; return n; };
const hex = (c) => { const n = parseInt(c.length === 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, tint = new Map();
/* meng(kleur, andere, hoeveel); donker en licht hebben een beetje kleur, dat oogt warmer dan grijs */
export const meng = (a, b, t) => { const k = a + b + t; let r = tint.get(k); if (!r) { const p = hex(a), q = hex(b); r = '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); tint.set(k, r); } return r; };
export const donker = (c, t = .2) => meng(c, '#3a2350', t), licht = (c, t = .25) => meng(c, '#fff6dc', t);

/* G tekent in een canvas waarvan (0,0) het ankerpunt van het ding is */
export class G {
  constructor(c, schaal, ox, oy, o = {}) { this.c = c; this.s = schaal; this.ox = ox; this.oy = oy; this.nacht = !!o.nacht; this.lx = o.lx || 0; this.ly = o.ly || 0; c.lineJoin = c.lineCap = 'round'; this.plat(); }
  /* lx en ly: hoe scheef het ding staat. Hoe hoger, hoe verder opzij */
  X(x, y, z = 0) { return px(x + z * this.lx, y + z * this.ly); } Y(x, y, z = 0) { return py(x + z * this.lx, y + z * this.ly, z); }
  plat() { this.c.setTransform(this.s, 0, 0, this.s, this.ox, this.oy); return this.c; }
  /* een vlak in de ruimte: oorsprong o, en de richting van u en v */
  vlak(o, u, v) { const s = this.s, x = this.X(...o), y = this.Y(...o), X = (d) => this.X(...d), Y = (d) => this.Y(...d); this.c.setTransform(X(u) * s, Y(u) * s, X(v) * s, Y(v) * s, x * s + this.ox, y * s + this.oy); return this.c; }
  /* muur die naar +y kijkt: links = x, bovenkant = z. Muur die naar +x kijkt: links = y (de grootste), bovenkant = z */
  muurY(x, y, z) { return this.vlak([x, y, z], [1, 0, 0], [0, 0, -1]); }
  muurX(x, y, z) { return this.vlak([x, y, z], [0, -1, 0], [0, 0, -1]); }
  grond(x = 0, y = 0, z = 0) { return this.vlak([x, y, z], [1, 0, 0], [0, 1, 0]); }
  pad(p) { const c = this.c; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](this.X(...q), this.Y(...q))); c.closePath(); }
  /* een veelhoek van punten in de ruimte, met een rand in zijn eigen donkere tint */
  veel(p, f, rand = .32, d = 1.5) { const c = this.plat(); this.pad(p); c.fillStyle = f; c.fill(); if (rand) { c.strokeStyle = typeof rand === 'string' ? rand : donker(f, rand); c.lineWidth = d; c.stroke(); } return this; }
  /* een blok. k = kleur, of [boven, +y, +x] */
  blok(x0, y0, z0, x1, y1, z1, k, rand, d) {
    const [b, l, r] = Array.isArray(k) ? k : [licht(k, .22), k, donker(k, .17)], q = rand ?? .32;
    this.veel([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], l, q, d); this.veel([[x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1]], r, q, d); this.veel([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], b, q, d); return this;
  }
  /* een rechtopstaande ronde paal of ton */
  ton(x, y, z0, z1, r0, r1, k, dicht = true) {
    const c = this.plat(), a = this.X(x, y, z0), b = this.Y(x, y, z0), e = this.X(x, y, z1), f = this.Y(x, y, z1), q = 45.25; c.beginPath(); c.ellipse(a, b, r0 * q, r0 * q / 2, 0, 0, Math.PI); c.lineTo(e - r1 * q, f); c.ellipse(e, f, r1 * q, r1 * q / 2, 0, Math.PI, 0, true); c.closePath();
    const g = c.createLinearGradient(a - r0 * q, 0, a + r0 * q, 0); g.addColorStop(0, licht(k, .18)); g.addColorStop(.45, k); g.addColorStop(1, donker(k, .28)); c.fillStyle = g; c.fill(); c.strokeStyle = donker(k, .38); c.lineWidth = 1.4; c.stroke();
    if (dicht) { c.beginPath(); c.ellipse(e, f, r1 * q, r1 * q / 2, 0, 0, Math.PI * 2); c.fillStyle = licht(k, .3); c.fill(); c.stroke(); } return this;
  }
  lijn(p, k, d = 2) { const c = this.plat(); c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](this.X(...q), this.Y(...q))); c.strokeStyle = k; c.lineWidth = d; c.stroke(); return this; }
  bol(x, y, z, r, k, rand = .32) { const c = this.plat(), a = this.X(x, y, z), b = this.Y(x, y, z), R = r * 45.25, g = c.createRadialGradient(a - R * .35, b - R * .45, R * .1, a, b, R * 1.05); g.addColorStop(0, licht(k, .35)); g.addColorStop(.55, k); g.addColorStop(1, donker(k, .2)); c.beginPath(); c.arc(a, b, R, 0, 7); c.fillStyle = g; c.fill(); if (rand) { c.strokeStyle = donker(k, rand); c.lineWidth = 1.4; c.stroke(); } return this; }
}
/* op een muurvlak: rechthoek met ronde hoeken, maten in vakjes */
export const rr = (c, x, y, b, h, r = .05, f, s, d = .035) => { c.beginPath(); c.roundRect(x, y, b, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = d; c.stroke(); } };
export const tekst = (c, t, x, y, h, k, font = 'Fredoka', max) => { c.font = '600 ' + 40 + 'px ' + font + ', sans-serif'; c.save(); c.translate(x, y); const s = h / 40; c.scale(s, s); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = k; c.fillText(t, 0, 2, max ? max / s : undefined); c.restore(); };
