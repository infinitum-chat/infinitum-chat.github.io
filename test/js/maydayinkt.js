/* Mayday Madness: tekenen met inkt. Elke lijn is een vlakje dat aan de schaduwkant dikker is en licht bibbert, en de kleur ligt er net iets naast, zoals bij drukwerk.
   Doek tekent rechtstreeks op een canvas; wat vaak terugkomt staat klaar als plaatje (zet()). Kaders voor knoppen en vakken: kaders(). */
export const INK = '#1d2a4d', RO = '#d9402b', CR = '#fbf1d9', BL = '#3f86a6', GE = '#f2b830', GR = '#5c9a72', OR = '#e27b34', PA = '#7d5f9c', TE = '#86b9b6', HOUT = '#b8763a', WIT = '#fffaf0', GRIJS = '#8a93a3', RUIT = '#a9d3cf', STAAL = '#aeb6c2', ROZE = '#e39a9c';
/* de schaduwkleur van elke kleur; wat er niet in staat krijgt een donkerder versie */
const DON = { [RO]: '#a92c22', [CR]: '#dfcfac', [BL]: '#2c6584', [GE]: '#cf8f1c', [GR]: '#417556', [OR]: '#b5561f', [PA]: '#5d4479', [TE]: '#5e97a0', [HOUT]: '#93582a', [INK]: '#141d38', [WIT]: '#dfcfac', [GRIJS]: '#626d82', [ROZE]: '#b96a75', '#33416b': '#222c4d', '#6b7180': '#4b5164' };
const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
export const meng = (a, b, t) => { if (t <= 0) return a; const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * Math.min(1, t)).toString(16).padStart(2, '0')).join(''); };
export const don = (k) => (DON[k] ||= meng(k, INK, .3));
/* ---------- vormen: een ring is een lijst punten, een vorm is een ring of een lijst ringen ---------- */
const TAU = Math.PI * 2;
export const P = (...p) => p;
export const S = (p, n = 8, dicht = true) => { const m = p.length, u = [], g = (j) => (dicht ? p[(j + m) % m] : p[Math.max(0, Math.min(m - 1, j))]); for (let i = 0; i < (dicht ? m : m - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let q = 0; q < n; q++) { const t = q / n, t2 = t * t, t3 = t2 * t; u.push([.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3), .5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3)]); } } if (!dicht) u.push(p[m - 1]); return u; };
export const lijnS = (p, n = 8) => S(p, n, false);
export const ell = (x, y, a, b = a, rot = 0, n = 30) => { const c = Math.cos(rot), s = Math.sin(rot); return Array.from({ length: n }, (_, i) => { const t = i / n * TAU, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * c - v * s, y + u * s + v * c]; }); };
export const boog = (x, y, r, van, tot, n = 14, r2 = r) => Array.from({ length: n + 1 }, (_, i) => { const t = van + (tot - van) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r2]; });
export const blok = (x, y, w, h, r = 6) => { r = Math.min(r, w / 2, h / 2); if (r < .3) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; return [...boog(x + w - r, y + r, r, -Math.PI / 2, 0, 5), ...boog(x + w - r, y + h - r, r, 0, Math.PI / 2, 5), ...boog(x + r, y + h - r, r, Math.PI / 2, Math.PI, 5), ...boog(x + r, y + r, r, Math.PI, Math.PI * 1.5, 5)]; };
export const T = (g, dx, dy) => g.map(([x, y]) => [x + dx, y + dy]);
export const draai = (g, a, x0 = 0, y0 = 0) => { const c = Math.cos(a), s = Math.sin(a); return g.map(([x, y]) => [x0 + (x - x0) * c - (y - y0) * s, y0 + (x - x0) * s + (y - y0) * c]); };
/* hoeken afronden */
export const zacht = (g, r) => { const n = g.length, u = []; for (let i = 0; i < n; i++) { const a = g[(i - 1 + n) % n], b = g[i], c = g[(i + 1) % n], l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), q1 = Math.min(.45, r / l1), q2 = Math.min(.45, r / l2), p = [b[0] + (a[0] - b[0]) * q1, b[1] + (a[1] - b[1]) * q1], q = [b[0] + (c[0] - b[0]) * q2, b[1] + (c[1] - b[1]) * q2]; for (let k = 0; k <= 4; k++) { const t = k / 4, m = 1 - t; u.push([m * m * p[0] + 2 * m * t * b[0] + t * t * q[0], m * m * p[1] + 2 * m * t * b[1] + t * t * q[1]]); } } return u; };
const FASE = Array.from({ length: 64 }, (_, i) => { let s = (i * 7919 + 31) % 2147483647; return Array.from({ length: 5 }, () => (s = s * 16807 % 2147483647) / 2147483647 * TAU); });
const ruis = (f, t) => (Math.sin(t + f[0]) + .7 * Math.sin(2 * t + f[1]) + .5 * Math.sin(4 * t + f[2]) + .3 * Math.sin(6 * t + f[3])) / 1.5;
const zelfde = (c, g) => { c.moveTo(g[0][0], g[0][1]); for (let i = 1; i < g.length; i++) c.lineTo(g[i][0], g[i][1]); c.closePath(); };
const LX = -.53, LY = -.848;
export class Doek {
  /* b = de gewone lijndikte; de kleur ligt er b * .4 naast */
  constructor(c, b = 4) { this.c = c; this.b = b; this.n = 0; this.mx = b * .4; this.my = b * .3; this.stap = Math.max(1.6, b * .7); }
  pad(g) { const c = this.c; c.beginPath(); if (Array.isArray(g[0][0])) for (const r of g) zelfde(c, r); else zelfde(c, g); }
  vlak(g, k, op = 1, mis = true) { const c = this.c; c.save(); if (op < 1) c.globalAlpha *= op; if (mis) c.translate(this.mx, this.my); this.pad(g); c.fillStyle = k; c.fill('evenodd'); c.restore(); return this; }
  in(g, f) { const c = this.c; c.save(); this.pad(g); c.clip('evenodd'); f(this); c.restore(); return this; }
  /* alles van g wat buiten de verschoven g valt */
  schaduw(g, dx, dy, k, op = 1, mis = true) { const c = this.c; c.save(); if (op < 1) c.globalAlpha *= op; if (mis) c.translate(this.mx, this.my); this.pad(g); c.clip('evenodd'); c.beginPath(); c.rect(-9999, -9999, 19998, 19998); if (Array.isArray(g[0][0])) for (const r of g) zelfde(c, T(r, dx, dy)); else zelfde(c, T(g, dx, dy)); c.fillStyle = k; c.fill('evenodd'); c.restore(); return this; }
  lijn(p, b = this.b, k = INK, o = {}) {
    const dicht = !!o.dicht, wob = (o.wob ?? .8) * this.b * .2, tap = o.punt ?? .5, m0 = p.length; let L = 0; const s = [0]; for (let i = 1; i < m0 + (dicht ? 1 : 0); i++) { const a = p[i - 1], q = p[i % m0]; L += Math.hypot(q[0] - a[0], q[1] - a[1]); s.push(L); } if (L < .01) return this;
    const n = Math.max(7, Math.min(260, Math.round(L / this.stap))), N = dicht ? n : n + 1, X = new Float32Array(N), Y = new Float32Array(N); let j = 0; for (let i = 0; i < N; i++) { const d = L * i / n; while (j < s.length - 2 && s[j + 1] < d) j++; const q = (d - s[j]) / (s[j + 1] - s[j] || 1), a = p[j], e = p[(j + 1) % m0]; X[i] = a[0] + (e[0] - a[0]) * q; Y[i] = a[1] + (e[1] - a[1]) * q; }
    let op = 0; if (dicht) for (let i = 0; i < N; i++) { const q = (i + 1) % N; op += X[i] * Y[q] - X[q] * Y[i]; } const f = FASE[this.n = (this.n + 1) % 64], sc = Math.max(1, Math.round(L / (this.b * 30))), A = new Float32Array(N * 4), dr = op < 0 ? -1 : 1;
    for (let i = 0; i < N; i++) { const a = dicht ? (i + N - 1) % N : Math.max(0, i - 1), e = dicht ? (i + 1) % N : Math.min(N - 1, i + 1); let tx = X[e] - X[a], ty = Y[e] - Y[a]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = ty * dr, ny = -tx * dr, u = i / n, r = ruis(f, u * TAU * sc); let w = b * .5 * (1 + (dicht ? -.42 * (nx * LX + ny * LY) : 0) + .16 * (o.glad ? .25 : 1) * ruis(f, u * TAU * sc * 2 + 2)); if (!dicht) { const e2 = Math.min(u, 1 - u) * L; w *= tap + (1 - tap) * Math.min(1, e2 / (b * 3.5)); } w = Math.max(w, b * .16); const x = (dicht ? (X[a] + 2 * X[i] + X[e]) / 4 : X[i]) + nx * r * wob, y = (dicht ? (Y[a] + 2 * Y[i] + Y[e]) / 4 : Y[i]) + ny * r * wob; A[i * 4] = x + nx * w; A[i * 4 + 1] = y + ny * w; A[i * 4 + 2] = x - nx * w; A[i * 4 + 3] = y - ny * w; }
    const c = this.c; c.beginPath(); c.moveTo(A[0], A[1]); for (let i = 1; i < N; i++) c.lineTo(A[i * 4], A[i * 4 + 1]); if (dicht) { c.closePath(); c.moveTo(A[2], A[3]); for (let i = 1; i < N; i++) c.lineTo(A[i * 4 + 2], A[i * 4 + 3]); } else for (let i = N - 1; i >= 0; i--) c.lineTo(A[i * 4 + 2], A[i * 4 + 3]); c.closePath(); c.fillStyle = k; c.fill(dicht ? 'evenodd' : 'nonzero'); return this;
  }
  rand(g, b = this.b, k = INK, o = {}) { for (const r of Array.isArray(g[0][0]) ? g : [g]) this.lijn(r, b, k, { ...o, dicht: 1 }); return this; }
  /* kleur, schaduwkant en lijn in één keer. sch = hoe ver de lichte kant opschuift */
  vorm(g, k, b = this.b, sch = [-this.b * 1.4, -this.b * 2], kd) { this.vlak(g, k); if (sch) this.schaduw(g, sch[0], sch[1], kd || don(k)); return this.rand(g, b); }
  /* een buis: eerst een dikke inktlijn, dan de kleur erin */
  buis(p, b, k, rand = this.b * .85) { const n = p.length, uit = (a, c) => { const l = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1; return [a[0] + (a[0] - c[0]) / l * rand, a[1] + (a[1] - c[1]) / l * rand]; }; this.lijn([uit(p[0], p[1]), ...p.slice(1, -1), uit(p[n - 1], p[n - 2])], b + rand * 2, INK, { punt: 1, wob: .2, glad: 1 }); return this.lijn(p, b, k, { punt: 1, wob: .2, glad: 1 }); }
  /* een hoop bollen met één lijn eromheen: [x, y, a, b] */
  hoop(l, k, b = this.b, kd = don(k), sx = -this.b * 1.6, sy = -this.b * 2.6) { const c = this.c, vul = (kl, e, dx = 0, dy = 0) => { c.fillStyle = kl; c.beginPath(); for (const [x, y, a, d = a] of l) { c.moveTo(x + a + e + dx, y + dy); c.ellipse(x + dx, y + dy, Math.max(.1, a + e), Math.max(.1, d + e), 0, 0, TAU); } c.fill(); }; vul(INK, b * .62, b * .12, b * .2); vul(kd, -b * .38); c.save(); c.beginPath(); for (const [x, y, a, d = a] of l) { c.moveTo(x + a - b * .38, y); c.ellipse(x, y, Math.max(.1, a - b * .38), Math.max(.1, d - b * .38), 0, 0, TAU); } c.clip(); vul(k, -b * .2, sx, sy); c.restore(); return this; }
  om(x, y, f, sx = 1, sy = sx, a = 0) { const c = this.c; c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(sx, sy); f(this); c.restore(); return this; }
}
/* ---------- plaatjes die klaarstaan ---------- */
const bak = new Map(); let vol = 0; const trap = (s) => 2 ** (Math.ceil(Math.log2(Math.max(.02, s)) * 2 - .05) / 2);
export const maak = (w, h) => { const d = document.createElement('canvas'); d.width = Math.max(1, Math.ceil(w)); d.height = Math.max(1, Math.ceil(h)); return d; };
/* f(D) tekent rond (0, 0) binnen vak = [x, y, w, h]; het plaatje wordt per grootte één keer gemaakt. s = beeldpunten per maat (na de schaal van het canvas).
   nacht: [kleur, hoeveel] legt er een waas overheen */
export function plaat(naam, vak, s, b, f, nacht) {
  const t = Math.min(trap(s), 2400 / Math.max(vak[2], vak[3])), n = nacht && nacht[1] > .02 ? nacht[0] + Math.round(nacht[1] * 12) : '', k = naam + '|' + t.toFixed(3) + n; let e = bak.get(k); if (e) { bak.delete(k); bak.set(k, e); return e; }
  const d = maak(vak[2] * t, vak[3] * t), c = d.getContext('2d'); c.scale(t, t); c.translate(-vak[0], -vak[1]); f(new Doek(c, b)); if (n) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = Math.round(nacht[1] * 12) / 12; c.fillStyle = nacht[0]; c.fillRect(0, 0, d.width, d.height); }
  e = { d, vak }; bak.set(k, e); vol += d.width * d.height; if (vol > 46e6) for (const [q, v] of bak) { if (vol < 34e6 || v === e) break; bak.delete(q); vol -= v.d.width * v.d.height; } return e;
}
/* zet het plaatje neer in de maten van nu */
export function zet(c, naam, vak, b, f, nacht) { const m = c.getTransform(), e = plaat(naam, vak, Math.hypot(m.a, m.b), b, f, nacht); c.drawImage(e.d, vak[0], vak[1], vak[2], vak[3]); }
/* ---------- kaders voor knoppen, vakken en labels: één plaatje dat meerekt (border-image) ---------- */
function kaderS({ f = CR, r = 10, b = 4, s = 6, v = '', d = 0, g = '', w = 260, h = 160 }) {
  const Q = [], L = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(l / 5)); for (let i = 0; i < k; i++) Q.push([x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k]); }, A = (cx, cy, a) => { const k = Math.max(3, Math.round(r / 2.2)); for (let i = 0; i < k; i++) { const q = a + Math.PI / 2 * i / k; Q.push([cx + r * Math.cos(q), cy + r * Math.sin(q)]); } };
  if (v === 'label') { const c = 26; L(c, 0, w - r, 0); A(w - r, r, -Math.PI / 2); L(w, r, w, h - r); A(w - r, h - r, 0); L(w - r, h, c, h); L(c, h, 0, h - c); L(0, h - c, 0, c); L(0, c, c, 0); } else { L(r, 0, w - r, 0); A(w - r, r, -Math.PI / 2); L(w, r, w, h - r); A(w - r, h - r, 0); L(w - r, h, r, h); A(r, h - r, Math.PI / 2); L(0, h - r, 0, r); A(r, r, Math.PI); }
  const m = Q.length, fa = FASE[(w + h + r * 7 + (d ? 3 : 0)) % 64], U = Q.map((p, i) => { const t = i / m * TAU, a = Q[(i + 1) % m], c = Q[(i - 1 + m) % m]; let nx = a[1] - c[1], ny = c[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const q = ruis(fa, t * 5) * b * .16, W = b / 2 * (1 + .3 * (nx * .5 + ny * .8) + .15 * ruis(fa, t * 9 + 1)); return [p[0] + nx * q, p[1] + ny * q, nx, ny, W]; });
  const ds = (k) => 'M' + U.map((q) => (q[0] + q[2] * q[4] * k).toFixed(1) + ' ' + (q[1] + q[3] * q[4] * k).toFixed(1)).join('L') + 'Z', bu = ds(1), mi = ds(0), W = w + b + s, H = h + b + s * 1.5;
  return [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-b / 2} ${-b / 2} ${W} ${H}">${s ? `<path d="${bu}" fill="${INK}" transform="translate(${s * .6} ${s})"/>` : ''}<path d="${mi}" fill="${f}"/>${d ? `<clipPath id="q"><path d="${mi}"/></clipPath><path clip-path="url(#q)" d="M0 ${h}H${w}V${h - d}Q${w / 2} ${h - d - 2} 0 ${h - d}Z" fill="${INK}" opacity=".2"/>` : ''}<path d="${bu}${ds(-1)}" fill-rule="evenodd" fill="${INK}"/>${g ? `<circle cx="18" cy="${h / 2}" r="7" fill="${g}" stroke="${INK}" stroke-width="3"/>` : ''}</svg>`, b, s, W, H];
}
/* zet de kaders als --k-naam klaar; in de css: border-image: var(--k-naam) */
export function kaders(l) { let t = ''; for (const [n, o] of Object.entries(l)) { const [svg, b, s] = kaderS(o); if (o.vast) { t += `--k-${n}: url("data:image/svg+xml,${encodeURIComponent(svg)}");`; continue; } const q = Math.max(o.v === 'label' ? 30 : 0, (o.r ?? 10) + b + 2), re = q + s * .6, on = q + s; t += `--k-${n}: url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%2F/g, '/').replace(/%3A/g, ':')}") ${q} ${Math.round(re)} ${Math.round(on)} ${q} fill / ${q}px ${Math.round(re)}px ${Math.round(on)}px ${q}px / ${b / 2}px ${b / 2 + s}px ${b / 2 + s * 1.5}px ${b / 2}px stretch;`; } const e = document.createElement('style'); e.textContent = `:root { ${t} }`; document.head.append(e); }
/* de korrel van het papier */
export function korrel() { const n = 160, d = maak(n, n), c = d.getContext('2d'), q = c.createImageData(n, n); let s = 9; for (let i = 0; i < n * n; i++) { s = s * 16807 % 2147483647; const r = s / 2147483647, z = r < .5; q.data.set(z ? [30, 26, 40, r < .16 ? 46 : 0] : [255, 244, 214, r > .86 ? 52 : 0], i * 4); } c.putImageData(q, 0, 0); return d.toDataURL(); }
