/* pb292: de beeldbibliotheek van de AI-ontwerper.
   De AI tekent niet alles zelf (dat werd vaak een vlek), maar kiest elementen uit deze lijst en zet ze neer: ["decor", { id, x, y, size, n, c1, c2, kind, seed, op }].
   Hier worden ze geschilderd op een canvas: ruis voor wolken en bergen, een echte bol voor maan en planeet, enzovoort. Elk element is een eigen laag in de studio.
   x, y, size zijn punten van het tekenvlak; n = hoeveel (0-1). Dezelfde seed geeft altijd dezelfde tekening.
   De lijst met namen en uitleg voor de AI staat in pb_hooks/lib/ai152.js (DECOR): houd die gelijk. */
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hex = (h) => { const n = parseInt(String(h).slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lum = (c) => (c[0] * .299 + c[1] * .587 + c[2] * .114) / 255;
const WHITE = [255, 255, 255], BLACK = [0, 0, 0], TAU = Math.PI * 2;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

function noise(seed) {
  const R = rng(seed), P = new Float32Array(65536); for (let i = 0; i < 65536; i++) P[i] = R();
  const v = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), w = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const g = (i, j) => P[((i & 255) + (j & 255) * 256)];
    const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  const f = (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * v(x, y); t += a; a *= .5; const q = x * 1.6 + y * 1.2 + 17.3; y = y * 1.6 - x * 1.2 + 9.1; x = q; } return s / t; };
  // ruis in één richting (voor horizonlijnen), zonder de draaiing van f
  const l = (x, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * v(x, 7.7 + i * 31); t += a; a *= .5; x *= 2.03; } return s / t; };
  const ridge = (x, o = 5) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(2 * v(x, 3.3 + i * 17) - 1)); t += a; a *= .48; x *= 2.07; } return s / t; };
  return { v, f, l, ridge };
}
// per pixel schilderen op een kleiner vlak en vloeiend vergroten; fn(x, y, out) zet out[0..3] (alpha 0-1)
function pix(x, X, Y, W, H, s, fn) {
  const w = Math.max(2, Math.ceil(W / s)), h = Math.max(2, Math.ceil(H / s)), c = mk(w, h), k = c.getContext('2d'), im = k.createImageData(w, h), d = im.data, o = [0, 0, 0, 0];
  for (let j = 0, i = 0; j < h; j++) for (let q = 0; q < w; q++, i += 4) {
    o[3] = 0; fn(X + (q + .5) * W / w, Y + (j + .5) * H / h, o);
    if (o[3] > 0) { const n = ((q * 73856093 ^ j * 19349663) >>> 3 & 7) / 7 - .5; d[i] = o[0] + n; d[i + 1] = o[1] + n; d[i + 2] = o[2] + n; d[i + 3] = clamp(o[3]) * 255 + n * .8; }   // (een beetje ruis: geen banen in zachte verlopen)
  }
  k.putImageData(im, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, X, Y, W, H);
}
const put = (o, c, a) => { o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = a; };
function halo(x, X, Y, r, c, a) {   // zacht licht zonder zichtbare rand
  const g = x.createRadialGradient(X, Y, 0, X, Y, r); for (let i = 0; i <= 10; i++) { const t = i / 10; g.addColorStop(t, css(c, a * Math.pow(1 - t, 2.4))); }
  x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2);
}
const soft = (x, px, fn) => { const c = mk(x.canvas.width, x.canvas.height), k = c.getContext('2d'); if ('filter' in k) k.filter = `blur(${px}px)`; fn(k); x.drawImage(c, 0, 0); };
const curve = (x, pts) => { x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const e = pts[pts.length - 1]; x.lineTo(e[0], e[1]); };

/* ---------- de elementen ---------- */
const D = {
  lucht({ x, W, H, y, c1, c2, N }) {   // c1 boven, c2 aan de horizon (y)
    pix(x, 0, 0, W, H, 4, (X, Y, o) => { const t = clamp(Y / y + (N.f(X / W * 1.6, Y / W * 1.6, 3) - .5) * .16), below = clamp((Y - y) / (H - y || 1)); put(o, Y < y ? mix(c1, c2, Math.pow(t, 1.7)) : mix(c2, c1, below * .9), 1); });
  },
  gloed({ x, X, y, size, c1, c2 }) { x.globalCompositeOperation = 'lighter'; halo(x, X, y, size * 1.3, c2, .28); halo(x, X, y, size * .6, c1, .4); },
  stralen({ x, W, H, X, y, size, c1, N }) {   // lichtbundels vanuit X, y
    pix(x, 0, 0, W, H, 3, (a, b, o) => { const dx = a - X, dy = b - y, r = Math.hypot(dx, dy), g = Math.atan2(dy, dx), v = Math.pow(ss(.42, .8, N.l(g * 5 + 40, 3)), 1.4); put(o, c1, v * .42 * Math.exp(-r / size) * ss(0, size * .12, r)); });
  },
  sterren({ x, W, H, y, c1, c2, n, N, R, u, kind }) {   // natuurlijk verdeeld: veel zwakke, weinig heldere, in groepjes; minder naar de horizon
    if (kind === 'melkweg') pix(x, 0, 0, W, y, 3, (a, b, o) => { const d = (a * .55 + b * .83 - W * .72) / W, e = d + (N.f(a / W * 3, b / W * 3, 4) - .5) * .28, v = Math.exp(-e * e * 26), k = N.f(a / W * 7 + 9, b / W * 7, 5); put(o, mix(c1, c2, k), v * ss(.25, .8, k) * .42 * (1 - ss(y * .7, y, b))); });
    const m = Math.round((160 + 620 * n) * W * y / (720 * 700));
    for (let i = 0; i < m; i++) {
      const a = R() * W, b = Math.pow(R(), 1.25) * y; if (N.f(a / W * 5, b / W * 5, 2) < R() * .75) continue;
      const q = Math.pow(R(), 9), r = (.42 + q * 1.35) * u, al = (.22 + .7 * Math.pow(R(), 2.2) + q * .3) * (1 - ss(y * .55, y, b) * .85), c = mix(R() < .3 ? c2 : c1, WHITE, .45);
      x.globalAlpha = clamp(al); x.fillStyle = css(c); x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill();
      if (q > .35) { x.globalAlpha = 1; halo(x, a, b, r * 7, c, .35 * q); }
    }
    x.globalAlpha = 1;
  },
  maan({ bare, x, W, H, X, y, size, c1, c2, N, R, kind }) {   // een echte bol met vlekken en kraters; kind: vol, sikkel of half
    const r = size / 2, L = kind === 'sikkel' ? [.8, -.28, -.53] : kind === 'half' ? [.96, -.22, .1] : [.3, -.34, .89], hard = kind === 'sikkel' ? .3 : kind === 'half' ? .5 : .78, cr = [], sk = [];
    for (let i = 0; i < 46; i++) { const a = R() * TAU, d = Math.sqrt(R()) * .92, s = .018 + Math.pow(R(), 4) * .13; cr.push([Math.cos(a) * d, Math.sin(a) * d, s, .5 + R() * .5]); }
    x.save(); x.globalCompositeOperation = 'lighter'; const gx = kind === 'vol' || !kind ? 0 : r * .35; halo(x, X + gx, y, r * 4.4, c2, bare ? 0 : .2); halo(x, X + gx, y, r * 2.1, c1, bare ? 0 : .26); x.restore();
    const hgt = (a, b) => N.f(a * 9 + 20, b * 9 + 20, 4) * .16;
    pix(x, X - r - 2, y - r - 2, size + 4, size + 4, .5, (a, b, o) => {
      const p = (a - X) / r, q = (b - y) / r, d2 = p * p + q * q, d = Math.sqrt(d2), ed = clamp((1 - d) * r + .5); if (ed <= 0) return;
      const z = Math.sqrt(Math.max(0, 1 - d2)); let gxn = hgt(p + .012, q) - hgt(p, q), gyn = hgt(p, q + .012) - hgt(p, q), alb = 1;
      for (const [u, v, s, k] of cr) { const e = Math.hypot(p - u, (q - v)) / s; if (e < 1.5) { const f = e < 1 ? -(e * e) * k : (1.5 - e) * 2 * k; const nn = Math.max(e * s, 1e-4), sl = (e < 1 ? .05 : -.045) * f; gxn += (p - u) / nn * sl * -.35; gyn += (q - v) / nn * sl * -.35; alb *= e < 1 ? .95 : 1.02; } }
      const mare = ss(.44, .74, N.f(p * 1.9 + 5, q * 1.9 + 3, 5) + .05 * Math.sin(p * 3 + 1)); alb *= 1 - mare * .3; alb *= .93 + .14 * N.f(p * 14, q * 14, 3);
      let nx = p - gxn * 5.5, ny = q - gyn * 5.5, nz = z + .02; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
      const li = ss(-.05, hard, nx * L[0] + ny * L[1] + nz * L[2]), base = mix(c1, c2, mare * .3), dark = mix(c2, BLACK, .72);
      put(o, mix(dark, mix(BLACK, base, clamp(alb * 1.06)), .05 + .95 * li), ed * (kind === 'vol' || !kind ? 1 : .3 + .7 * ss(0, .25, li)));
    });
  },
  zon({ bare, x, X, y, size, c1, c2 }) {
    const r = size / 2; x.save(); x.globalCompositeOperation = 'lighter'; halo(x, X, y, r * 5.5, c2, bare ? 0 : .3); halo(x, X, y, r * 2.4, c2, bare ? 0 : .42); x.restore();
    const g = x.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, css(mix(c1, WHITE, .35))); g.addColorStop(.55, css(c1)); g.addColorStop(1, css(c2)); x.fillStyle = g; x.beginPath(); x.arc(X, y, r, 0, TAU); x.fill();
    halo(x, X, y - r * .2, r * 1.1, mix(c1, WHITE, .7), .45);
  },
  planeet({ bare, x, X, y, size, c1, c2, N, kind }) {   // kind: ring of kaal
    const r = size / 2 * (kind === 'ring' ? .72 : 1), T = -.36, ca = Math.cos(T), sa = Math.sin(T);
    x.save(); x.globalCompositeOperation = 'lighter'; halo(x, X, y, r * 2.6, c1, bare ? 0 : .2); x.restore();
    const ring = (front) => pix(x, X - r * 2.3, y - r * 1.7, r * 4.6, r * 3.4, 1, (a, b, o) => {
      const p = (a - X) / r, q = (b - y) / r, u = p * ca + q * sa, v = (-p * sa + q * ca) / .27, d = Math.hypot(u, v); if (d < 1.28 || d > 2.15 || (v > 0) !== front) return;
      const k = N.l(d * 22, 3), gap = ss(.02, .045, Math.abs(d - 1.8)), sh = !front && u < .2 && Math.abs(u + .1) < 1 && Math.abs(v) < 2.2 ? .45 : 1;
      put(o, mix(c2, WHITE, k * .5), ss(1.28, 1.36, d) * (1 - ss(2.05, 2.15, d)) * (.25 + .6 * k) * gap * sh);
    });
    if (kind === 'ring') ring(false);
    pix(x, X - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4, .5, (a, b, o) => {
      const p = (a - X) / r, q = (b - y) / r, d = Math.hypot(p, q), ed = clamp((1 - d) * r + .5); if (ed <= 0) return;
      const z = Math.sqrt(Math.max(0, 1 - d * d)), lat = -p * sa + q * ca, lon = p * ca + q * sa, w = N.f(lon * 2.4 + 8, lat * 7, 4), k = N.l(lat * 5 + w * 1.1 + 10, 4), li = ss(-.15, .95, p * -.55 + q * -.5 + z * .67);
      let c = mix(c1, c2, ss(.3, .7, k)); c = mix(c, WHITE, ss(.68, .85, k) * .3); put(o, mix(mix(c, BLACK, .88), mix(c, WHITE, Math.pow(li, 6) * .16), li), ed); if (li > .1) o[0] = Math.min(255, o[0] + Math.pow(1 - z, 4) * 40);
    });
    if (kind === 'ring') ring(true);
  },
  wolken({ x, W, H, y, size, c1, c2, n, N }) {   // een wolkenband rond y, belicht van boven
    const S = W / 720, f = 1 / (230 * S), top = y - size * .9, h = size * 1.8;
    const den = (a, b) => { const e = (b - y) / size; return N.f(a * f, b * f * 1.9, 5) + (.12 - .55 * e * e) + (n - .5) * .22; };
    pix(x, 0, top, W, h, 2, (a, b, o) => { const d = den(a, b), v = ss(.5, .78, d); if (v <= 0) return; const l = clamp(.55 + (d - den(a - 8 * S, b - 20 * S)) * 3.4); put(o, mix(c2, c1, l), v * .82); });
  },
  mist({ x, W, H, y, size, c1, n, N }) {
    pix(x, 0, y - size, W, size * 2, 4, (a, b, o) => { const e = (b - y) / size, v = N.f(a / W * 2.2, b / W * 9 + 4, 4); put(o, c1, Math.exp(-e * e * 4.5) * ss(.2, .75, v) * (.35 + .5 * n)); });
  },
  bergen({ x, W, H, y, size, c1, c2, n, N, R, kind }) {   // c2 = ver (nevel), c1 = dichtbij; kind sneeuw of kaal
    const L = 2 + Math.round(n * 2);
    for (let i = 0; i < L; i++) {
      const t = L === 1 ? 1 : i / (L - 1), base = y + size * (.15 + .75 * t), amp = size * (1.15 - .3 * t), f = (1.5 + t * .7) / W * 1.3, o0 = R() * 90, near = mix(c2, c1, .22 + .78 * t);
      const hh = new Float32Array(Math.ceil(W) + 40); for (let q = 0; q < hh.length; q++) hh[q] = base - amp * (Math.pow(N.ridge((q - 20) * f + o0, 6), 1.8) * 1.25 - .28);
      const lit = mix(near, mix(c2, WHITE, .5), .55), dark = mix(near, BLACK, .3), top = Math.max(0, Math.min(...hh)), snow = kind !== 'kaal';
      pix(x, 0, top, W, H - top, 1.5, (a, b, o) => {
        const h = hh[Math.min(hh.length - 1, Math.round(a) + 20)], d = b - h; if (d < 0) return;
        const w = 1 / (70 + size * .16), sl = hh[Math.min(hh.length - 1, Math.round(a) + 30)] - hh[Math.max(0, Math.round(a) + 10)], g = (N.f(a * w * 1.4 + o0 + d * w * .9, b * w * .6, 5) - N.f(a * w * 1.4 + .2 + o0 + d * w * .9, b * w * .6 + .1, 5)) * 5, face = clamp(.5 + sl * .022 + g * (1 - t * .55)) * (1 - t * .35) * (1 - ss(amp * .5, amp * 2, d) * .5);
        let c = mix(dark, lit, face * .75); if (snow) { const s = ss(.05, -.05, d / amp - .2 - (N.f(a * w * 3, b * w * 3, 3) - .5) * .55 + (1 - face) * .1) * ss(base - amp * .45, base - amp * .75, h); c = mix(c, mix(mix(c2, WHITE, .82), near, (1 - face) * .55), s * (.55 + .4 * t)); }
        const haze = ss(amp * .25, amp * 1.25, d) * (1 - t * .75); put(o, mix(c, c2, haze * .75), clamp(d + .3));
      });
    }
  },
  heuvels({ x, W, H, y, size, c1, c2, n, N, R, kind }) {   // zachte glooiingen; kind duinen = scherpe kam met schaduwkant
    const L = 3 + Math.round(n * 2);
    for (let i = 0; i < L; i++) {
      const t = i / (L - 1), o0 = R() * 60, base = y + size * t * .95, amp = size * (.42 + .2 * t), f = (.9 + t * .5) / W * 1.6, col = mix(c2, c1, Math.pow(t, .8)), h = (a) => base - amp * (N.l(a * f + o0, kind === 'duinen' ? 2 : 3) - .5) * 2;
      pix(x, 0, Math.max(0, base - amp * 1.1), W, H - Math.max(0, base - amp * 1.1), 1.5, (a, b, o) => {
        const d = b - h(a); if (d < -1) return; let c = mix(col, mix(c2, WHITE, .35), Math.exp(-d / (size * .07)) * .3 * (1 - t * .5)); c = mix(c, c2, ss(0, amp * 2.2, d) * .35 * (1 - t));
        if (kind === 'duinen') { const s = h(a + 4) - h(a - 4), e = N.f(a / 60 + d / 30, b / 90, 2); c = mix(c, BLACK, ss(-.4, 1.6, -s + (e - .5) * .6) * .34); c = mix(c, WHITE, Math.pow(Math.abs(Math.sin((d + e * 26) * .3)), 6) * .035); } else c = mix(c, BLACK, N.f(a / 40, b / 22, 3) * .1);
        put(o, c, clamp(d + .8));
      });
    }
  },
  bos({ x, W, H, y, size, c1, c2, n, N, R }) {   // dennenbos in lagen met nevel ertussen
    const L = 3 + Math.round(n);
    for (let i = 0; i < L; i++) {
      const t = i / (L - 1), base = y + size * (.05 + .8 * t), th = size * (.3 + .5 * t), col = mix(c2, c1, .25 + .75 * t), o0 = R() * 50;
      x.fillStyle = css(col); const gy = (a) => base - (N.l(a / W * 3 + o0, 3) - .5) * size * .4;
      const trees = []; for (let a = -th * .2; a < W + th * .2; a += th * (.1 + R() * .16)) trees.push([a, th * (.45 + Math.pow(R(), 1.6) * .75)]);
      for (const [a, h] of trees.sort((p, q) => q[1] - p[1])) {
        const b = gy(a) + 8, w = h * (.17 + R() * .06), k = Math.max(6, Math.round(h / (7 + 5 * (1 - t))));
        x.beginPath(); x.moveTo(a, b - h);
        for (let j = 1; j <= k; j++) { const q = j / k, ww = w * Math.pow(q, .85) * (.72 + R() * .5), yy = b - h + h * q * .95; x.lineTo(a + ww, yy + ww * .16); x.lineTo(a + ww * .42, yy - h / k * .1); }
        x.lineTo(a + w * .1, b); x.lineTo(a - w * .1, b);
        for (let j = k; j >= 1; j--) { const q = j / k, ww = w * Math.pow(q, .85) * (.72 + R() * .5), yy = b - h + h * q * .95; x.lineTo(a - ww * .42, yy - h / k * .1); x.lineTo(a - ww, yy + ww * .16); }
        x.closePath(); x.fill();
      }
      x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W; a += 6) x.lineTo(a, gy(a)); x.lineTo(W, H); x.fill();
      if (i < L - 1) { const g = x.createLinearGradient(0, base - th * .25, 0, base + th * .5); g.addColorStop(0, css(c2, 0)); g.addColorStop(1, css(c2, .62 - .3 * t)); x.fillStyle = g; x.save(); x.globalCompositeOperation = 'source-atop'; x.fillRect(0, base - th * .25, W, H); x.restore(); }
    }
  },
  stad({ x, W, H, y, size, c1, c2, n, R }) {   // skyline; c1 = gebouwen, c2 = verlichte ramen en gloed
    for (let i = 0; i < 3; i++) {
      const t = i / 2, col = mix(mix(c1, c2, .13), c1, t), base = y + size * (.15 + .3 * t); let a = -20;
      while (a < W + 20) {
        const w = size * (.09 + R() * .13) * (.8 + .4 * t), h = size * (.25 + Math.pow(R(), 1.7) * .85) * (1 - .25 * t), top = base - h, k = R();
        const g = x.createLinearGradient(0, top, 0, base + size * .3); g.addColorStop(0, css(mix(col, WHITE, .05))); g.addColorStop(1, css(mix(col, c2, .14 * (1 - t)))); x.fillStyle = g; x.fillRect(a, top, w, H - top);
        if (k < .25) x.fillRect(a + w * .2, top - w * .22, w * .6, w * .24); else if (k < .4) { x.beginPath(); x.moveTo(a, top + 1); x.lineTo(a + w / 2, top - w * .5); x.lineTo(a + w, top + 1); x.fill(); } if (k > .3 && k < .55) x.fillRect(a + w * .48, top - h * .16, Math.max(1, w * .035), h * .17);
        const s = Math.max(3.2, size * .017) * (.8 + .4 * t), gap = s * 1.75, lit = .12 + .3 * n; x.fillStyle = css(mix(c2, WHITE, .2));
        for (let q = a + gap * .7; q < a + w - gap * .7; q += gap) for (let v = top + gap; v < H - s; v += gap * 1.25) if (R() < lit * (.4 + .8 * ((Math.sin(q * 3.1 + v * .021) + 1) / 2))) { x.globalAlpha = (.25 + R() * .65) * (.45 + .55 * t) * Math.max(.1, Math.exp(-Math.max(0, v - top) / (size * .55))); x.fillRect(q, v, s * .8, s); }
        x.globalAlpha = 1; a += w * (.86 + R() * .24);
      }
      if (i < 2) { const g = x.createLinearGradient(0, base - size * .5, 0, base + size * .3); g.addColorStop(0, css(c2, 0)); g.addColorStop(1, css(mix(c2, c1, .5), .3)); x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore(); }
    }
  },
  zee({ x, W, H, X, y, c1, c2, n, N, R, u }) {   // water vanaf y; c1 = water, c2 = licht (weerspiegeling onder X)
    const D0 = H - y;
    pix(x, 0, y, W, D0, 2, (a, b, o) => {
      const d = (b - y) / D0, per = 1 / (.035 + d * .75), w = N.f((a - W / 2) / W * (6 + per * 2.2) + 30, Math.log(.03 + d) * 9 + d * 26, 4), rx = Math.abs(a - X) / (W * (.05 + d * .2)), ref = Math.exp(-rx * rx) * ss(.5, .66, w) * (1 - d * .5);
      let c = mix(mix(c1, c2, .3 * (1 - ss(0, .3, d))), mix(c1, BLACK, .4), d); c = mix(c, mix(c1, WHITE, .35), ss(.52, .75, w) * .3); put(o, mix(c, mix(c2, WHITE, .25), clamp(ref * (.55 + .5 * n))), ss(0, .004, d));
    });
    x.save(); x.globalCompositeOperation = 'lighter'; halo(x, X, y, W * .28, c2, .16); x.restore();
  },
  golven({ x, W, H, y, size, c1, c2, n, N, R }) {   // gestileerde golven in lagen met een lichte kam
    const L = 4 + Math.round(n * 3);
    for (let i = 0; i < L; i++) { const t = i / (L - 1), b = y + size * t, am = size * (.1 + .07 * t), ph = R() * 9, f = TAU / (W * (.62 - .2 * R())), h = (a) => b + Math.sin(a * f + ph) * am + Math.sin(a * f * 2.3 + ph * 2) * am * .32 + (N.l(a / W * 4 + i * 9, 2) - .5) * am;
      const g = x.createLinearGradient(0, b - am, 0, b + size * .6); g.addColorStop(0, css(mix(c2, c1, t * .75))); g.addColorStop(1, css(mix(c2, c1, .45 + t * .55))); x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 4; a += 4) x.lineTo(a, h(a)); x.lineTo(W, H); x.fill();
      x.lineWidth = Math.max(1, W / 420); x.strokeStyle = css(mix(c2, WHITE, .5), .5 - .25 * t); x.beginPath(); for (let a = 0; a <= W + 4; a += 4) x.lineTo(a, h(a)); x.stroke(); }
  },
  noorderlicht({ x, W, H, y, size, c1, c2, n, N, R }) {   // gordijnen van licht: onderrand op y, hoogte size
    x.globalCompositeOperation = 'lighter'; const s = 2, w = Math.ceil(W / s);
    for (let k = 0; k < 2 + Math.round(n * 2); k++) {
      const c = mk(w, H / s), g0 = c.getContext('2d'), o0 = R() * 80, yy = y - k * size * .22, A = .62 - k * .12; g0.globalCompositeOperation = 'lighter';
      for (let i = 0; i < w; i++) {
        const a = i / w, b = (yy + (N.l(a * 2.1 + o0, 3) - .5) * size * .95) / s, ray = .35 + .65 * N.l(a * 34 + o0, 3), h = size * (.55 + .75 * N.l(a * 6 + o0 + 9, 3)) / s, al = A * Math.pow(ss(.22, .68, N.l(a * 2.6 + o0 + 30, 2)), 1.2) * ray; if (al < .01) continue;
        const g = g0.createLinearGradient(0, b + size * .05 / s, 0, b - h); g.addColorStop(0, css(c1, 0)); g.addColorStop(.07, css(mix(c1, WHITE, .18), al)); g.addColorStop(.38, css(mix(c1, c2, .45), al * .5)); g.addColorStop(1, css(c2, 0)); g0.fillStyle = g; g0.fillRect(i, b - h, 1.4, h + size * .06 / s);
      }
      x.save(); if ('filter' in x) x.filter = `blur(${W / 400}px)`; x.drawImage(c, 0, 0, W, H); x.restore();
    }
  },
  vlammen({ x, W, H, y, size, c1, c2, n, N }) {   // vuur vanaf de onderkant (y) omhoog, hoogte size; c1 = buitenkant, c2 = kern
    const S = 1 / (95 + size * .22);
    pix(x, 0, y - size * 1.25, W, Math.min(H, y + size * .12) - y + size * 1.25, 2, (a, b, o) => {
      const e = (y - b) / size, wx = N.f(a * S * .8, b * S * .8 + 7, 3) - .5, r = 1 - Math.abs(2 * N.f(a * S * 1.5 + wx * 2.6, b * S * .62 + wx * .9, 4) - 1), side = .62 + .55 * N.l(a / W * 3.4 + 3, 3), v = r * 1.12 - e / side * (.95 - .25 * n) - .12; if (v <= 0) return;
      const c = v < .3 ? mix(mix(c1, BLACK, .35), c1, v / .3) : v < .62 ? mix(c1, c2, (v - .3) / .32) : mix(c2, WHITE, clamp((v - .62) * 1.6) * .75); put(o, c, ss(0, .3, v) * .95);
    });
  },
  vonken({ x, W, H, X, y, size, c1, c2, n, R, u }) {   // gloeiende vonken die opstijgen rond X, y
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26 + n * 90; i++) { const q = Math.pow(R(), 1.5), a = X + (R() - .5) * size * (1 + q), b = y - q * size * 1.5 + (R() - .5) * 60, r = (.6 + Math.pow(R(), 4) * 2.4) * u, c = mix(c1, c2, R()), al = (1 - q * .7) * (.4 + R() * .6), g = -Math.PI / 2 + (R() - .5) * 1.4, l = r * (1 + R() * 4);
      x.globalAlpha = al; x.strokeStyle = css(mix(c, WHITE, .4)); x.lineCap = 'round'; x.lineWidth = r * 1.3; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(g) * l * .5 + r, b + Math.sin(g) * l * .5, a + Math.cos(g) * l, b + Math.sin(g) * l); x.stroke(); x.globalAlpha = 1; halo(x, a, b, r * 7, c, al * .4); }
  },
  regen({ x, W, H, c1, n, R, u }) {
    x.lineCap = 'round'; for (let i = 0; i < (90 + n * 260) * DICHT * W * H / 750000; i++) { const d = R(), l = (14 + d * 46) * u, a = R() * (W + 80) - 20, b = R() * H; const g = x.createLinearGradient(a, b, a - l * .18, b + l); g.addColorStop(0, css(c1, 0)); g.addColorStop(1, css(c1, .1 + d * .32)); x.strokeStyle = g; x.lineWidth = (.5 + d * .9) * u; x.beginPath(); x.moveTo(a, b); x.lineTo(a - l * .18, b + l); x.stroke(); }
  },
  sneeuw({ x, W, H, c1, n, R, u }) {
    const A = W * H * DICHT / 750000; for (let i = 0; i < (70 + n * 240) * A; i++) { const d = Math.pow(R(), 4), r = (.7 + d * 7) * u; halo(x, R() * W, R() * H, r * 2, c1, (.85 - d * .55) * (.4 + R() * .6)); }
  },
  bloesem(k) { petals(k, k.kind === 'bladeren' ? 'blad' : 'bloem'); },
  tak({ x, W, H, X, y, size, c1, c2, n, R, N, kind }) {   // een tak met bloesem of bladeren die van rechts het beeld in groeit, top bij X, y; c1 = bloesem, c2 = tak
    const tips = [], bark = c2, sx = W + 20, sy = y - size * .28;
    const grow = (a, b, g, l, w, d) => {
      const pts = [[a, b]]; let G = g; for (let i = 0; i < 9; i++) { G += (R() - .5) * .34 + .012 * d; a += Math.cos(G) * l / 9; b += Math.sin(G) * l / 9; pts.push([a, b]); if (d < 4 && i > 1 && R() < .42) grow(a, b, G + (R() < .5 ? -1 : 1) * (.45 + R() * .55), l * (.34 + R() * .28), w * .5, d + 1); if (d > 0 && R() < .72) tips.push([a + (R() - .5) * 8, b + (R() - .5) * 8, d]); }
      for (let i = 1; i < pts.length; i++) { const q = 1 - (i - 1) / pts.length * .7; x.strokeStyle = css(mix(bark, BLACK, .15)); x.lineCap = 'round'; x.lineWidth = Math.max(.9, w * q); x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); x.strokeStyle = css(mix(bark, WHITE, .28), .55); x.lineWidth = Math.max(.4, w * q * .3); x.beginPath(); x.moveTo(pts[i - 1][0], pts[i - 1][1] - w * q * .25); x.lineTo(pts[i][0], pts[i][1] - w * q * .25); x.stroke(); }
      tips.push([a, b, d]);
    };
    const g0 = Math.atan2(y - sy, X - sx); grow(sx, sy, g0, Math.hypot(X - sx, y - sy) * 1.02, size * .042, 0);
    for (const [a, b, d] of tips.sort(() => R() - .5)) { if (R() > .45 + n * .55) continue; const r = size * (.022 + R() * .03), dim = R(); if (kind === 'bladeren') leaf(x, a, b, r * 1.8, R() * TAU, mix(c1, dim < .5 ? BLACK : WHITE, dim * .3)); else flower(x, a, b, r, R() * TAU, mix(c1, dim < .4 ? mix(c1, BLACK, .25) : WHITE, .12 + R() * .5), c2, R); }
  },
  bubbels({ x, W, H, X, y, size, c1, n, R }) {
    for (let i = 0; i < 12 + n * 34; i++) { const r = size * (.012 + Math.pow(R(), 3) * .13), a = X + (R() - .5) * W * .8, b = y + (R() - .5) * size * 2.6, g = x.createRadialGradient(a, b, r * .5, a, b, r); g.addColorStop(0, css(c1, .02)); g.addColorStop(.8, css(c1, .12)); g.addColorStop(.95, css(mix(c1, WHITE, .5), .5)); g.addColorStop(1, css(c1, 0)); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); halo(x, a - r * .38, b - r * .42, r * .34, WHITE, .75); }
  },
  bokeh({ x, W, H, c1, c2, n, R, u }) {
    x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12 + n * 34; i++) { const r = (8 + Math.pow(R(), 2) * 52) * u, a = R() * W, b = R() * H, c = mix(c1, c2, R()), al = .05 + R() * .15, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, css(c, al * .75)); g.addColorStop(.84, css(c, al)); g.addColorStop(.93, css(mix(c, WHITE, .3), al * 1.25)); g.addColorStop(1, css(c, 0)); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }
  },
  kwal({ x, X, y, size, c1, c2, n, R, N }) {   // doorschijnende kwal; klok bij X, y
    const r = size * .3, one = (X, y, r, A) => {
      x.save(); x.globalCompositeOperation = 'lighter'; halo(x, X, y + r * .2, r * 2.6, c1, .26 * A); x.lineCap = 'round';
      for (let i = 0; i < 15; i++) { const q = i / 14 * 2 - 1, wide = i % 4 === 1, L = r * (wide ? 2.6 : 2.1 + R() * 1.6), ph = R() * TAU, pts = []; for (let j = 0; j <= 14; j++) { const t = j / 14; pts.push([X + q * r * .8 * (1 - t * .3) + Math.sin(t * 6 + ph) * r * .13 * (.3 + t) + t * t * r * .35, y + r * .22 + L * t]); }
        for (let j = 1; j < pts.length; j++) { x.strokeStyle = css(mix(c1, c2, j / 15), (wide ? .22 : .5) * A * (1 - j / 15)); x.lineWidth = wide ? r * .15 * (1 - j / 18) : Math.max(.7, r * .022); x.beginPath(); x.moveTo(...pts[j - 1]); x.lineTo(...pts[j]); x.stroke(); } }
      const bell = () => { x.beginPath(); x.moveTo(X - r, y + r * .22); x.bezierCurveTo(X - r * 1.06, y - r * .72, X - r * .52, y - r, X, y - r); x.bezierCurveTo(X + r * .52, y - r, X + r * 1.06, y - r * .72, X + r, y + r * .22); for (let i = 0; i < 8; i++) { const a = X + r - (i + .5) * r / 4; x.quadraticCurveTo(a, y + r * .42, a - r / 8, y + r * .22); } x.closePath(); };
      const g = x.createRadialGradient(X, y - r * .2, r * .1, X, y - r * .1, r * 1.15); g.addColorStop(0, css(mix(c1, WHITE, .3), .16 * A)); g.addColorStop(.7, css(c1, .34 * A)); g.addColorStop(1, css(mix(c1, WHITE, .5), .8 * A)); x.fillStyle = g; bell(); x.fill();
      x.save(); bell(); x.clip(); for (let i = -3; i <= 3; i++) { x.strokeStyle = css(mix(c2, WHITE, .4), .24 * A); x.lineWidth = r * .03; x.beginPath(); x.moveTo(X, y - r); x.quadraticCurveTo(X + i * r * .32, y - r * .7, X + i * r * .3, y + r * .4); x.stroke(); } halo(x, X, y - r * .15, r * .55, c2, .6 * A); halo(x, X - r * .35, y - r * .6, r * .42, WHITE, .5 * A); x.restore(); x.restore();
    };
    for (let i = 0; i < Math.round(n * 3); i++) one(X + (R() - .5) * size * 2.2, y + size * (.55 + R() * 1.3), r * (.2 + R() * .25), .5);
    one(X, y, r, 1);
  },
  vogels({ x, X, y, size, c1, n, R }) {
    x.fillStyle = css(c1); for (let i = 0; i < 5 + n * 12; i++) { const s = size * (.03 + R() * .055), a = X + (R() - .5) * size * 1.3, b = y + (R() - .5) * size * .55, f = .15 + R() * .6, t = (R() - .5) * .4; x.save(); x.translate(a, b); x.rotate(t); x.beginPath(); x.moveTo(0, s * .12); x.quadraticCurveTo(-s * .35, -s * f, -s, -s * f * .55); x.quadraticCurveTo(-s * .38, -s * f * .55, 0, s * .3); x.quadraticCurveTo(s * .38, -s * f * .55, s, -s * f * .7); x.quadraticCurveTo(s * .35, -s * f * 1.1, 0, s * .12); x.fill(); x.restore(); }
  },
  harten({ x, X, y, size, c1, c2, n, R }) {
    const list = Array.from({ length: 6 + Math.round(n * 16) }, () => [Math.pow(R(), 2.2), R(), R(), R()]).sort((a, b) => a[0] - b[0]);
    for (const [d, a, b, k] of list) { const s = size * (.05 + d * .3), hx = X + (a - .5) * size * 1.9, hy = y + (b - .5) * size * 2, bl = d > .7 ? s * .02 : (1 - d) * s * .06; x.save(); x.translate(hx, hy); x.rotate((k - .5) * .7); x.globalAlpha = .35 + d * .6; if ('filter' in x && bl > .6) x.filter = `blur(${bl.toFixed(1)}px)`; const g = x.createLinearGradient(-s * .4, -s * .5, s * .3, s * .5); g.addColorStop(0, css(mix(c1, WHITE, .3))); g.addColorStop(.5, css(c1)); g.addColorStop(1, css(c2)); x.fillStyle = g; x.beginPath(); x.moveTo(0, s * .46); x.bezierCurveTo(-s * .85, -s * .1, -s * .42, -s * .62, 0, -s * .2); x.bezierCurveTo(s * .42, -s * .62, s * .85, -s * .1, 0, s * .46); x.fill(); x.filter = 'none'; halo(x, -s * .2, -s * .22, s * .17, WHITE, .55); x.restore(); }
  },
  bliksem({ bare, x, X, y, size, c1, c2, R }) {   // inslag van boven naar X, y
    if (bare) { const s = size / 100, g = x.createLinearGradient(X, y - size, X, y), P = [[12, -100], [-34, -44], [-6, -44], [-20, 0], [36, -62], [6, -62], [30, -100]]; g.addColorStop(0, css(mix(c1, WHITE, .5))); g.addColorStop(.45, css(c2)); g.addColorStop(1, css(mix(c2, [255, 120, 20], .5))); x.lineJoin = 'round'; for (const [w, f] of [[9, css(mix(c2, BLACK, .5))], [3, css(mix(c1, WHITE, .4))]]) { x.strokeStyle = f; x.lineWidth = w * s; x.beginPath(); for (const [a, b] of P) x.lineTo(X + a * s, y + b * s * .94 - 3 * s); x.closePath(); x.stroke(); } x.fillStyle = g; x.fill(); return; }   // op een badge: één dikke schicht
    const P = (a, b, c, d, r) => { let p = [[a, b], [c, d]]; while (r > 2) { const q = [p[0]]; for (let i = 1; i < p.length; i++) q.push([(p[i - 1][0] + p[i][0]) / 2 + (R() - .5) * r, (p[i - 1][1] + p[i][1]) / 2 + (R() - .5) * r * .5], p[i]); p = q; r *= .52; } return p; };
    const main = P(X + (R() - .4) * size * .4, y - size, X, y, size * .3), br = [[main, 1]]; for (let i = 0; i < 6; i++) { const s = main[Math.floor(main.length * (.12 + R() * .7))]; br.push([P(s[0], s[1], s[0] + (R() - .5) * size * .6, s[1] + size * (.12 + R() * .3), size * .12), .42]); }
    x.globalCompositeOperation = 'lighter'; halo(x, X, y - size * .5, size * .9, c2, .3); x.lineJoin = x.lineCap = 'round';
    for (const [w, a, c] of [[size * .05, .14, c2], [size * .022, .3, c2], [size * .008, 1, mix(c1, WHITE, .75)]]) for (const [p, k] of br) { x.globalAlpha = a * (k < 1 ? .6 : 1); x.strokeStyle = css(c); x.lineWidth = Math.max(.7, w * (k < 1 ? .5 : 1)); x.beginPath(); p.forEach(([q, v], i) => i ? x.lineTo(q, v) : x.moveTo(q, v)); x.stroke(); }
  },
  vuurwerk({ x, X, y, size, c1, c2, n, R, u }) {
    x.globalCompositeOperation = 'lighter'; const one = (a, b, r, c, A) => { halo(x, a, b, r * 1.1, c, .2 * A); const m = 46; for (let i = 0; i < m; i++) { const g = i / m * TAU + R() * .1, l = r * (.6 + R() * .4), e = [a + Math.cos(g) * l, b + Math.sin(g) * l + r * .14], q = [a + Math.cos(g) * l * .6, b + Math.sin(g) * l * .6 - r * .03], h = x.createLinearGradient(a, b, ...e); h.addColorStop(0, css(c, 0)); h.addColorStop(.35, css(c, .18 * A)); h.addColorStop(1, css(mix(c, WHITE, .45), .9 * A)); x.strokeStyle = h; x.lineWidth = Math.max(.7, r * .011); x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(...q, ...e); x.stroke(); halo(x, ...e, r * .05, mix(c, WHITE, .5), .9 * A); } };
    for (let i = 0; i < 1 + Math.round(n * 3); i++) one(X + (R() - .5) * size * 2.2, y + (R() - .3) * size * 1.3, size * (.16 + R() * .16), i % 2 ? c1 : c2, .6); one(X, y, size * .5, c1, 1);
  },
  raster({ x, W, H, y, c1, c2 }) {   // perspectiefraster (jaren 80) vanaf horizon y
    const d = H - y, fl = x.createLinearGradient(0, y, 0, H); fl.addColorStop(0, css(mix(c2, BLACK, .45))); fl.addColorStop(1, css(mix(c2, BLACK, .8))); x.fillStyle = fl; x.fillRect(0, y, W, d); x.lineWidth = Math.max(1, W / 520); const fade = (g) => { g.addColorStop(0, css(c1, .08)); g.addColorStop(.25, css(c1, .75)); g.addColorStop(1, css(c1, .45)); return g; }; x.strokeStyle = fade(x.createLinearGradient(0, y, 0, H)); x.shadowColor = css(c1); x.shadowBlur = W / 90;
    for (let i = -14; i <= 14; i++) { x.beginPath(); x.moveTo(W / 2 + i * W * .035, y); x.lineTo(W / 2 + i * W * .3, H); x.stroke(); } for (let i = 0; i < 15; i++) { const t = Math.pow(i / 14, 2.4); x.beginPath(); x.moveTo(0, y + d * t); x.lineTo(W, y + d * t); x.stroke(); } x.shadowBlur = 0; halo(x, W / 2, y, W * .5, c1, .25);
  },
  lijnen({ x, W, H, c1, n, N }) {   // hoogtelijnen, zoals op een kaart
    const S = 1 / (W * .42), k = 9 + n * 12, v = (a, b) => N.f(a * S, b * S, 2) * k;
    pix(x, 0, 0, W, H, 1, (a, b, o) => { const q = v(a, b), g = Math.hypot(v(a + 1, b) - q, v(a, b + 1) - q) + 1e-5, f = Math.abs(q - Math.round(q)) / g, big = Math.round(q) % 4 === 0; put(o, c1, (1 - ss(big ? .7 : .35, big ? 1.7 : 1.25, f)) * (big ? .6 : .34)); });
  },
  vloeiend({ x, W, H, c1, c2, N }) {   // vloeibare kleurovergangen
    const S = 1 / (W * .85); pix(x, 0, 0, W, H, 4, (a, b, o) => { const p = a * S, q = b * S, wx = N.f(p + 3, q + 1, 3), wy = N.f(p + 9, q + 5, 3), v = N.f(p + wx * 2.1, q + wy * 2.1, 3); put(o, mix(mix(c1, BLACK, .25 * ss(.55, .3, wy)), c2, ss(.36, .66, v)), 1); if (v > .6) { const w = ss(.6, .78, v) * .22; o[0] += (255 - o[0]) * w; o[1] += (255 - o[1]) * w; o[2] += (255 - o[2]) * w; } });
  },
  zijde({ x, W, H, c1, c2, N }) {   // plooien van stof
    const S = 1 / (W * .9), h = (a, b) => { const p = a * S, q = b * S, w = N.f(p * 1.1 + 2, q * 1.1, 2); return Math.sin((p * 1.1 + q * 1.7 + w * 2.4) * 7.5) * .5 + Math.sin((p * 2.1 - q * .7 + w * 3) * 5) * .28; };
    pix(x, 0, 0, W, H, 3, (a, b, o) => { const v = h(a, b), d = (v - h(a + 5, b + 7)) * 5, l = clamp(.4 + d + v * .1); put(o, l < .5 ? mix(mix(c1, BLACK, .5), c1, l * 2) : mix(c1, c2, (l - .5) * 1.7), 1); });
  },
  kristal({ x, W, H, c1, c2, N, R }) {   // facetten (low poly)
    const g = Math.max(4, Math.round(W / 105)), s = W / g, m = Math.ceil(H / s) + 1, p = []; for (let j = -1; j <= m; j++) for (let i = -1; i <= g + 1; i++) p.push([(i + (j & 1 ? .5 : 0) + (R() - .5) * .75) * s, (j + (R() - .5) * .75) * s]);
    const w = g + 3, tri = (a, b, c) => { const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, v = clamp(ss(.25, .75, N.f(cx / W * 2.2, cy / W * 2.2, 3)) + (R() - .5) * .28), q = mix(c1, c2, v); x.fillStyle = x.strokeStyle = css(q); x.lineWidth = .8; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.lineTo(...c); x.closePath(); x.fill(); x.stroke(); };
    for (let j = 0; j < m + 1; j++) for (let i = 0; i < w - 1; i++) { const a = p[j * w + i], b = p[j * w + i + 1], c = p[(j + 1) * w + i], d = p[(j + 1) * w + i + 1]; if (!d) continue; if (!(j & 1)) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); } }
  },
  korrel({ x, W, H, n, R }) { const c = mk(W, H), k = c.getContext('2d'), im = k.createImageData(c.width, c.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = R(); d[i] = d[i + 1] = d[i + 2] = v < .5 ? 0 : 255; d[i + 3] = Math.abs(v - .5) * (10 + 26 * n); } k.putImageData(im, 0, 0); x.drawImage(c, 0, 0); },
  /* ---------- v1.1.0 pb293: meer elementen ---------- */
  nevel({ x, W, H, c1, c2, N, R, u }) {   // kleurige gaswolken in de ruimte
    const S = 1 / (W * .62); pix(x, 0, 0, W, H, 3, (a, b, o) => { const p = a * S, q = b * S, w = N.f(p + 4, q + 2, 4), v = N.f(p * 1.3 + w * 1.9, q * 1.3 + w * 1.1, 5), k = N.f(p * .8 + 20, q * .8 + 9, 3), f = ss(.38, .74, v), g = 1 - Math.pow(1 - Math.abs(2 * N.f(p * 2.4 + w, q * 2.4 + 6, 4) - 1), 5) * .55; put(o, mix(mix(c1, BLACK, .82), mix(mix(c1, c2, ss(.35, .65, k)), WHITE, ss(.8, 1, f) * .35), f * g), 1); });
    for (let i = 0; i < 260 * W * H / 750000; i++) { const r = (.4 + Math.pow(R(), 8) * 1.5) * u; x.globalAlpha = .25 + R() * .7; x.fillStyle = '#fff'; x.beginPath(); x.arc(R() * W, R() * H, r, 0, TAU); x.fill(); }
  },
  marmer({ x, W, H, c1, c2, N }) {   // steen met fijne aders (c2)
    const S = 1 / (W * (DICHT > 1 ? .3 : .7)); pix(x, 0, 0, W, H, 1.5, (a, b, o) => { const p = a * S, q = b * S, w = N.f(p * 1.4 + 3, q * 1.4 + 8, 4), v = Math.abs(2 * N.f(p * 1.1 + q * .9 + w * 2.2, q * .8 + w * 1.5, 5) - 1), v2 = Math.abs(2 * N.f(p * 3 + w * 1.6 + 7, q * 2.4 + 5, 4) - 1); put(o, mix(mix(c1, w > .5 ? WHITE : BLACK, Math.abs(w - .5) * .38), c2, clamp(ss(.045, .004, v) * .9 + ss(.03, 0, v2) * .3 + ss(.2, 0, v) * .13)), 1); });
  },
  inkt({ x, W, H, c1, c2, N }) {   // inkt of rook die door het vlak kringelt; c1 grond, c2 inkt
    const S = 1 / (W * .8); pix(x, 0, 0, W, H, 2, (a, b, o) => { const p = a * S, q = b * S, w1 = N.f(p * 1.2 + 1, q * 1.2 + 6, 4), w2 = N.f(p * 1.2 + 9, q * 1.2 + 3, 4), r = 1 - Math.abs(2 * N.f(p + w1 * 3.4, q + w2 * 3.4, 5) - 1), v = Math.pow(ss(.45, 1, r), 1.6) * ss(.3, .6, N.f(p * .9 + 30, q * .9, 3)); put(o, mix(c1, c2, v), 1); });
  },
  papier({ x, W, H, c1, c2, n, N }) {   // lagen gesneden papier met schaduw, donker (c1) naar licht (c2)
    const L = 5 + Math.round(n * 3); x.fillStyle = css(mix(c1, BLACK, .15)); x.fillRect(0, 0, W, H);   // het diepst rechtsboven, elke laag ervoor lichter of donkerder
    for (let i = 0; i < L; i++) { const t = i / (L - 1), f = (a) => H * (.12 + t * .8) - (a / W - .5) * W * .5 + (N.l(a / W * 1.7 + i * 5.3, 2) - .5) * W * .5; x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = W / 26; x.shadowOffsetY = -W / 110; x.fillStyle = css(mix(c2, c1, Math.pow(t, .8))); x.beginPath(); x.moveTo(-80, H + 80); for (let a = -80; a <= W + 80; a += 6) x.lineTo(a, f(a)); x.lineTo(W + 80, H + 80); x.closePath(); x.fill(); x.restore(); }
  },
  waaiers({ x, W, H, c1, c2, n }) {   // art deco: rijen waaiers met dunne lijnen (c2) op c1
    const r = W / (7 + Math.round(n * 5)); x.fillStyle = css(c1); x.fillRect(0, 0, W, H);
    for (let j = -1; j * r * .5 < H + r; j++) for (let i = -1; i * r < W + r; i++) { const a = i * r + (j & 1 ? r / 2 : 0), b = j * r * .5 + r * .5, g = x.createLinearGradient(0, b - r * .5, 0, b); g.addColorStop(0, css(mix(c1, c2, .13))); g.addColorStop(1, css(mix(c1, BLACK, .12))); x.fillStyle = g; x.strokeStyle = css(c2, .55 - .3 * b / H); x.lineWidth = Math.max(.7, W / 800); for (let k = 5; k > 0; k--) { x.beginPath(); x.arc(a, b, r * .5 * k / 5, Math.PI, TAU); if (k === 5) x.fill(); x.stroke(); } }
  },
  printplaat({ x, W, H, c1, c2, n, R }) {   // banen van een printplaat; c1 grond, c2 banen
    const s = W / 34, cols = Math.ceil(W / s), rows = Math.ceil(H / s), used = new Set(); x.fillStyle = css(c1); x.fillRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
    for (let i = 0; i < 130 + n * 170; i++) { let a = Math.floor(R() * cols), b = Math.floor(R() * rows), d = Math.floor(R() * 4) * 2; if (used.has(a + ',' + b)) continue; const p = [[a, b]]; used.add(a + ',' + b); const V = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
      for (let k = 0; k < 4 + R() * 16; k++) { if (R() < .16) d = (d + (R() < .5 ? 1 : 7)) % 8; const q = a + V[d][0], w = b + V[d][1]; if (used.has(q + ',' + w)) break; a = q; b = w; used.add(a + ',' + b); p.push([a, b]); } if (p.length < 3) continue;
      const al = .16 + R() * .4; x.strokeStyle = css(c2, al); x.lineWidth = s * .15; x.beginPath(); p.forEach(([q, w], k) => x[k ? 'lineTo' : 'moveTo'](q * s, w * s)); x.stroke(); for (const [q, w] of [p[0], p[p.length - 1]]) { x.fillStyle = css(c1); x.beginPath(); x.arc(q * s, w * s, s * .27, 0, TAU); x.fill(); x.stroke(); } if (R() < .13) halo(x, p[0][0] * s, p[0][1] * s, s * 2.2, c2, .6); }
  },
  meteoren({ x, W, H, y, c1, c2, n, R, u }) {
    x.lineCap = 'round'; for (let i = 0; i < 3 + n * 8; i++) { const k = i ? .3 + R() * .5 : 1, l = W * .34 * k, a = W * (.35 + R() * .65), b = y * (.12 + R() * .75), dx = -l * .82, dy = l * .5, e = [a + dx, b + dy]; for (let j = 0; j < 24; j++) { const t = j / 24; x.strokeStyle = css(mix(c2, mix(c1, WHITE, .5), t), Math.pow(t, 1.8) * .95 * k); x.lineWidth = Math.max(.5, t * 3 * u * k); x.beginPath(); x.moveTo(a + dx * t, b + dy * t); x.lineTo(a + dx * (t + 1 / 24), b + dy * (t + 1 / 24)); x.stroke(); } halo(x, e[0], e[1], 15 * u * k, mix(c1, WHITE, .5), .95 * k); }
  },
  vuurvliegjes({ x, X, y, size, c1, n, R, u }) { x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16 + n * 46; i++) { const g = R() * TAU, d = Math.sqrt(R()) * size, k = .35 + Math.pow(R(), 2) * .65, a = X + Math.cos(g) * d, b = y + Math.sin(g) * d * .6; halo(x, a, b, 24 * u * k, c1, .42 * k); halo(x, a, b, 5 * u * k, mix(c1, WHITE, .7), 1); } },
  confetti({ x, W, H, c1, c2, n, R, u }) {
    for (let i = 0; i < (40 + n * 120) * W * H / 750000; i++) { const s = (3 + Math.pow(R(), 2) * 9) * u, c = mix(c1, c2, R() < .5 ? R() * .25 : 1 - R() * .25), k = .3 + R() * .7; x.save(); x.translate(R() * W, R() * H); x.rotate(R() * TAU); x.globalAlpha = .55 + R() * .45; x.fillStyle = css(mix(c, k < .6 ? BLACK : WHITE, .16)); if (R() < .28) { x.strokeStyle = x.fillStyle; x.lineWidth = s * .3; x.beginPath(); x.moveTo(-s * 1.6, 0); x.bezierCurveTo(-s, -s * 1.3, 0, s * 1.3, s * .7, -s * .3); x.stroke(); } else { x.scale(1, k); x.fillRect(-s / 2, -s * .8, s, s * 1.6); } x.restore(); }
  },
  // pb301: losse vormpjes ("met spiraaltjes"), verspreid zonder overlap: groot en helder rechts en langs de rand, klein en zacht achter de tekst
  vormen({ x, W, H, c1, c2, n, R, u, kind }) {
    const L = [], tot = Math.round((16 + n * 34) * clamp(W * H / 750000, .3, 1.7) * DICHT), poly = (k, s, d) => { for (let i = 0; i <= k; i++) { const a = i / k * TAU + d; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s, Math.sin(a) * s); } };
    for (let i = 0; i < tot * 40 && L.length < tot; i++) { const a = R() * W, b = R() * H, tekst = DICHT > 1 ? a < W * .5 : (a > W * .04 && a < W * .58 && b > H * .23) || b > H * .84, big = !tekst && L.length < tot * .3, s = (big ? 26 + R() * 30 : 9 + R() * (tekst ? 8 : 15)) * u; if (L.some(q => Math.hypot(q[0] - a, q[1] - b) < (q[2] + s) * 1.25)) continue; L.push([a, b, s, tekst]); }
    for (const [a, b, s, tekst] of L) {
      const t = R(), c = mix(c1, c2, t), al = tekst ? .2 + R() * .14 : .5 + R() * .4; x.save(); x.globalAlpha = 1; if (!tekst) halo(x, a, b, s * 1.9, c, .13); x.translate(a, b); x.rotate(kind === 'golf' || kind === 'hart' ? (R() - .5) * .6 : R() * TAU); x.lineCap = x.lineJoin = 'round';
      const g = x.createLinearGradient(-s, -s, s, s); g.addColorStop(0, css(mix(c, WHITE, .35))); g.addColorStop(1, css(mix(c, c2, .5))); x.strokeStyle = x.fillStyle = g; const lijn = (w) => { x.globalAlpha = al * .22; x.lineWidth = w * 3; x.stroke(); x.globalAlpha = al; x.lineWidth = w; x.stroke(); };
      if (kind === 'spiraal' || !kind) { const om = 2.4 + R() * 1.1, m = 70, kant = R() < .5 ? 1 : -1; x.globalAlpha = al; let p = null; for (let i = 0; i <= m; i++) { const q = i / m, h = q * om * TAU * kant, r = s * Math.pow(q, .85), v = [Math.cos(h) * r, Math.sin(h) * r]; if (p) { x.lineWidth = Math.max(.7, s * .11 * (1 - .62 * q)); x.beginPath(); x.moveTo(...p); x.lineTo(...v); x.stroke(); } p = v; } }
      else { x.beginPath();
        if (kind === 'stip') { x.arc(0, 0, s * .55, 0, TAU); x.globalAlpha = al; x.fill(); }
        else if (kind === 'cirkel') { x.arc(0, 0, s, 0, TAU); if (s > 20 * u) { x.moveTo(s * .55, 0); x.arc(0, 0, s * .55, 0, TAU); } lijn(Math.max(.9, s * .07)); }
        else if (kind === 'golf') { for (let i = 0; i <= 40; i++) x[i ? 'lineTo' : 'moveTo']((i / 20 - 1) * s * 1.2, Math.sin(i / 40 * TAU * 2) * s * .24); lijn(Math.max(.9, s * .1)); }
        else if (kind === 'kruis') { x.moveTo(-s * .6, 0); x.lineTo(s * .6, 0); x.moveTo(0, -s * .6); x.lineTo(0, s * .6); lijn(Math.max(.9, s * .13)); }
        else if (kind === 'krul') { x.moveTo(-s, s * .3); x.bezierCurveTo(-s * .5, -s * 1.1, s * .5, -s * 1.1, s * .6, -s * .1); x.bezierCurveTo(s * .62, s * .5, -s * .15, s * .5, -s * .1, -s * .02); x.bezierCurveTo(-s * .06, -s * .3, s * .3, -s * .26, s * .26, 0); lijn(Math.max(.9, s * .09)); }
        else if (kind === 'ster' || kind === 'hart') { if (kind === 'ster') for (let i = 0; i <= 10; i++) { const h = i / 10 * TAU, r = i % 2 ? s * .42 : s; x[i ? 'lineTo' : 'moveTo'](Math.cos(h) * r, Math.sin(h) * r); } else { x.moveTo(0, s * .85); x.bezierCurveTo(-s * 1.5, -s * .15, -s * .75, -s * 1.1, 0, -s * .38); x.bezierCurveTo(s * .75, -s * 1.1, s * 1.5, -s * .15, 0, s * .85); } x.closePath(); x.globalAlpha = al * .28; x.fill(); lijn(Math.max(.9, s * .07)); }
        else { const k = { driehoek: 3, ruit: 4, vierkant: 4, zeshoek: 6 }[kind] || 6; if (kind === 'ruit') x.scale(.66, 1); poly(k, s, kind === 'ruit' ? 0 : TAU / 8); x.closePath(); x.globalAlpha = al * .16; x.fill(); lijn(Math.max(.9, s * .07)); } }
      x.restore();
    }
  },
  regenboog({ x, W, H, X, y, size }) {   // zachte boog; X, y = het midden van de cirkel
    const C = [[226, 88, 82], [240, 150, 76], [244, 214, 104], [116, 190, 120], [84, 150, 214], [124, 100, 190]]; pix(x, 0, 0, W, H, 2, (a, b, o) => { const t = (Math.hypot(a - X, b - y) - size * .8) / (size * .2); if (t < -.1 || t > 1.1) return; const q = clamp(1 - t) * 5, i = Math.min(4, Math.floor(q)); put(o, mix(C[i], C[i + 1], q - i), .5 * ss(-.1, .12, t) * ss(1.1, .88, t) * ss(y + size * .1, y - size * .35, b)); });
  },
  waterdruppels({ x, W, H, c1, n, R, u }) {   // druppels op een ruit
    const list = Array.from({ length: Math.round((46 + n * 150) * W * H / 750000) }, () => Math.pow(R(), 3)).sort(); for (const d of list) { const r = (2.4 + d * 15) * u, a = R() * W, b = R() * H, st = 1 + R() * .3; x.save(); x.translate(a, b); x.scale(1, st); let g = x.createRadialGradient(0, r * .35, r * .1, 0, 0, r); g.addColorStop(0, css(mix(c1, WHITE, .4), .34)); g.addColorStop(.7, css(c1, .14)); g.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.restore(); halo(x, a - r * .3, b - r * .4, r * .38, WHITE, .9); if (d > .45 && R() < .6) { const l = r * (4 + R() * 9); g = x.createLinearGradient(0, b - l, 0, b); g.addColorStop(0, css(c1, 0)); g.addColorStop(1, css(mix(c1, WHITE, .3), .2)); x.fillStyle = g; x.fillRect(a - r * .45, b - l, r * .9, l); } }
  },
  halftoon({ x, W, H, X, y, size, c1 }) { const s = W / 44; x.fillStyle = css(c1); for (let j = 0; j * s * .87 < H + s; j++) for (let i = 0; i * s < W + s; i++) { const a = i * s + (j & 1 ? s / 2 : 0), b = j * s * .87, r = s * .56 * Math.pow(clamp(1 - Math.hypot(a - X, b - y) / (size * 1.25)), .75); if (r > .4) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); } } },
  stelsel({ x, W, H, X, y, size, c1, c2, N, R, u }) {   // spiraalvormig sterrenstelsel, schuin bekeken; c1 kern, c2 armen
    const T = -.42, ca = Math.cos(T), sa = Math.sin(T), r = size / 2, fl = .42; const sp = (p, q) => { const d = Math.hypot(p, q), g = Math.atan2(q, p); return [d, Math.pow(.5 + .5 * Math.cos(2 * g - Math.log(d + .06) * 5.2), 1.7)]; };
    pix(x, X - r * 1.3, y - r * 1.1, r * 2.6, r * 2.2, 1, (a, b, o) => { const u0 = (a - X) / r, v0 = (b - y) / r, p = u0 * ca + v0 * sa, q = (-u0 * sa + v0 * ca) / fl, [d, arm] = sp(p, q); if (d > 1.25) return; const dust = N.f(p * 5 + 9, q * 5 + 3, 5), k = Math.exp(-d * 1.15) * (.12 + arm * 1.5) * (.35 + dust * 1.1), core = Math.exp(-Math.hypot(u0, v0 * 1.5) * 8.5), v = clamp(k * ss(1.25, .7, d) + core); put(o, mix(mix(c2, c1, clamp(core * 1.6 + Math.exp(-d * 3))), WHITE, core * .75), v); });
    for (let i = 0; i < 330; i++) { const d = .1 + R() * .95, g = R() * TAU, p = Math.cos(g) * d, q = Math.sin(g) * d; if (sp(p, q)[1] < R()) continue; const a = X + (p * ca - q * fl * sa) * r, b = y + (p * sa + q * fl * ca) * r; x.globalAlpha = (.3 + R() * .7) * (1.15 - d); x.fillStyle = css(mix(c2, WHITE, .65)); x.beginPath(); x.arc(a, b, (.35 + Math.pow(R(), 5)) * u, 0, TAU); x.fill(); }
  },
  verduistering({ x, X, y, size, c1, c2, N }) {   // zonsverduistering: zwarte schijf met een krans van licht
    const r = size / 2; pix(x, X - r * 2.8, y - r * 2.8, r * 5.6, r * 5.6, 1.5, (a, b, o) => { const p = (a - X) / r, q = (b - y) / r, d = Math.hypot(p, q), g = Math.atan2(q, p), f = N.l((Math.cos(g) + 2) * 3.4, 3) * .6 + N.l((Math.sin(g) + 2) * 5.2, 3) * .6, v = Math.exp(-(d - 1) * (3.6 - f * 2)) * ss(.94, 1.02, d) * ss(2.75, 1.6, d); put(o, mix(c2, mix(c1, WHITE, .6), clamp(v * 1.1)), v); });
    x.fillStyle = css(mix(c2, BLACK, .95)); x.beginPath(); x.arc(X, y, r * .985, 0, TAU); x.fill(); halo(x, X + r * .7, y - r * .7, r * .5, mix(c1, WHITE, .75), 1);
  },
  lampionnen({ vrij, x, W, H, X, y, size, c1, c2, n, R }) {   // zwevende papieren lampionnen, de grootste bij X, y
    const one = (a, b, s, A) => { x.save(); x.globalAlpha = A; halo(x, a, b + s * .1, s * 1.7, c1, .5); const p = () => { x.beginPath(); x.moveTo(a - s * .3, b + s * .5); x.bezierCurveTo(a - s * .42, b + s * .1, a - s * .5, b - s * .52, a, b - s * .55); x.bezierCurveTo(a + s * .5, b - s * .52, a + s * .42, b + s * .1, a + s * .3, b + s * .5); x.quadraticCurveTo(a, b + s * .58, a - s * .3, b + s * .5); }; let g = x.createLinearGradient(0, b - s * .55, 0, b + s * .55); g.addColorStop(0, css(mix(c2, BLACK, .1))); g.addColorStop(.55, css(mix(c2, c1, .5))); g.addColorStop(1, css(mix(c1, WHITE, .5))); x.fillStyle = g; p(); x.fill(); x.save(); p(); x.clip(); halo(x, a, b + s * .45, s * .62, mix(c1, WHITE, .6), .9); x.strokeStyle = css(mix(c2, BLACK, .4), .28); x.lineWidth = Math.max(.5, s * .012); for (const k of [-.24, 0, .24]) { x.beginPath(); x.moveTo(a, b - s * .55); x.quadraticCurveTo(a + k * s * 1.9, b - s * .1, a + k * s * 1.05, b + s * .55); x.stroke(); } x.restore(); x.fillStyle = css(mix(c2, BLACK, .55)); x.beginPath(); x.ellipse(a, b + s * .52, s * .3, s * .035, 0, 0, TAU); x.fill(); x.restore(); };
    const list = []; for (let i = 0; i < 6 + n * 20; i++) { const k = .1 + Math.pow(R(), 1.6) * .42; list.push([...vrij(X + (R() - .5) * W * .95, y + (R() - .5) * size * 3.2, size * k), size * k, .45 + k]); } for (const q of list.sort((a, b) => a[2] - b[2])) one(...q); one(X, y, size * .8, 1);
  },
  ballonnen({ vrij, x, W, X, y, size, c1, c2, n, R }) {   // heteluchtballonnen
    const one = (a, b, s, A) => { x.save(); x.globalAlpha = A; const env = () => { x.beginPath(); x.moveTo(a - s * .1, b + s * .42); x.bezierCurveTo(a - s * .2, b + s * .2, a - s * .46, b + s * .1, a - s * .44, b - s * .16); x.bezierCurveTo(a - s * .42, b - s * .62, a + s * .42, b - s * .62, a + s * .44, b - s * .16); x.bezierCurveTo(a + s * .46, b + s * .1, a + s * .2, b + s * .2, a + s * .1, b + s * .42); x.closePath(); };
      x.save(); env(); x.clip(); x.fillStyle = css(c1); x.fillRect(a - s, b - s, s * 2, s * 2); for (let k = -3; k < 4; k++) { if (k & 1) { x.fillStyle = css(c2); x.beginPath(); const e = (q) => Math.sin(q * Math.PI / 7) * s * .46; x.moveTo(a, b - s * .55); x.quadraticCurveTo(a + e(k - .5) * 1.35, b - s * .12, a + e(k - .5) * .22, b + s * .45); x.lineTo(a + e(k + .5) * .22, b + s * .45); x.quadraticCurveTo(a + e(k + .5) * 1.35, b - s * .12, a, b - s * .55); x.fill(); } } const g = x.createRadialGradient(a - s * .16, b - s * .28, s * .05, a, b, s * .7); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(10,5,30,.5)'); x.fillStyle = g; x.fillRect(a - s, b - s, s * 2, s * 2); x.restore();
      x.strokeStyle = css(mix(c1, BLACK, .6)); x.lineWidth = Math.max(.5, s * .008); for (const k of [-1, -.35, .35, 1]) { x.beginPath(); x.moveTo(a + k * s * .1, b + s * .42); x.lineTo(a + k * s * .065, b + s * .58); x.stroke(); } x.fillStyle = css(mix(c1, [70, 42, 24], .8)); x.beginPath(); if (x.roundRect) x.roundRect(a - s * .075, b + s * .57, s * .15, s * .11, s * .02); else x.rect(a - s * .075, b + s * .57, s * .15, s * .11); x.fill(); x.restore(); };
    for (let i = 0; i < 1 + n * 5; i++) { const k = .14 + R() * .2; one(...vrij(X - size * (.75 + R() * .7) * (R() < .7 ? 1 : -.9), y + (R() - .55) * size * 1.2, size * k), size * k, .5 + k); } one(X, y - size * .06, size * .82, 1);
  },
  vlinders({ vrij, x, X, y, size, c1, c2, n, R }) {
    const one = (a, b, s, g, A) => { x.save(); x.translate(a, b); x.rotate(g); x.globalAlpha = A; const fold = .5 + R() * .5; for (const m of [-1, 1]) { x.save(); x.scale(m * (m < 0 ? fold : 1), 1); for (const [P, sc] of [[[0, 0, .2, -.75, .95, -.95, .98, -.5, 1, -.12, .5, .08, 0, .05], 1], [[0, .03, .5, .05, .78, .25, .66, .6, .5, .95, .15, .6, 0, .08], .9]]) { const q = P.map(v => v * s * .55); const wing = () => { x.beginPath(); x.moveTo(q[0], q[1]); x.bezierCurveTo(q[2], q[3], q[4], q[5], q[6], q[7]); x.bezierCurveTo(q[8], q[9], q[10], q[11], q[12], q[13]); x.closePath(); }; const gr = x.createRadialGradient(0, 0, s * .03, 0, 0, s * .62 * sc); gr.addColorStop(0, css(mix(c1, WHITE, .4))); gr.addColorStop(.55, css(c1)); gr.addColorStop(.86, css(c2)); gr.addColorStop(1, css(mix(c2, BLACK, .7))); x.fillStyle = gr; wing(); x.fill(); x.strokeStyle = css(mix(c2, BLACK, .72)); x.lineWidth = s * .014; x.stroke(); x.save(); wing(); x.clip(); x.lineWidth = s * .007; for (let k = 1; k < 5; k++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(q[6] * 1.1, (q[7] + (k - 2.5) * s * .16) * 1.05); x.stroke(); } x.restore(); } x.restore(); } x.fillStyle = css(mix(c2, BLACK, .8)); x.beginPath(); x.ellipse(0, s * .06, s * .022, s * .17, 0, 0, TAU); x.fill(); x.strokeStyle = x.fillStyle; x.lineWidth = s * .008; for (const m of [-1, 1]) { x.beginPath(); x.moveTo(0, -s * .1); x.quadraticCurveTo(m * s * .04, -s * .24, m * s * .12, -s * .29); x.stroke(); } x.restore(); };
    for (let i = 0; i < n * 9; i++) one(...vrij(X + (R() - .5) * size * 1.9, y + (R() - .5) * size * 1.8, size * .2), size * (.1 + R() * .16), (R() - .5) * 1.8, .6 + R() * .3); one(X, y, size * .75, .38, 1);
  },
  vissen({ vrij, x, X, y, size, c1, c2, n, R, kind }) {   // koi (van boven) of een school
    const koi = (a, b, s, g, A) => { x.save(); x.translate(a, b); x.rotate(g); x.globalAlpha = A; const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26; P.push([(t - .5) * s, Math.sin(t * 4.4 + .6) * s * .075 * (.3 + t), s * .125 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * .93 + .04), .62)), .9)]); } const at = (i) => P[i]; x.fillStyle = css(mix(c1, WHITE, .35), .62); for (const m of [-1, 1]) { const f = at(8); x.beginPath(); x.moveTo(f[0], f[1] + m * f[2] * .7); x.quadraticCurveTo(f[0] + s * .05, f[1] + m * s * .24, f[0] + s * .19, f[1] + m * s * .22); x.quadraticCurveTo(f[0] + s * .15, f[1] + m * s * .12, f[0] + s * .1, f[1] + m * f[2] * .7); x.fill(); } const e = at(25); x.beginPath(); x.moveTo(e[0] - s * .02, e[1]); x.bezierCurveTo(e[0] + s * .1, e[1] - s * .02, e[0] + s * .2, e[1] - s * .16, e[0] + s * .27, e[1] - s * .1); x.quadraticCurveTo(e[0] + s * .17, e[1], e[0] + s * .26, e[1] + s * .1); x.bezierCurveTo(e[0] + s * .16, e[1] + s * .12, e[0] + s * .08, e[1] + s * .03, e[0] - s * .02, e[1]); x.fill(); const body = () => { x.beginPath(); P.forEach(([q, w, r], i) => x[i ? 'lineTo' : 'moveTo'](q, w - r)); for (let i = 26; i >= 0; i--) x.lineTo(P[i][0], P[i][1] + P[i][2]); x.closePath(); }; const gr = x.createLinearGradient(0, -s * .14, 0, s * .14); gr.addColorStop(0, css(mix(c1, BLACK, .18))); gr.addColorStop(.42, css(mix(c1, WHITE, .3))); gr.addColorStop(1, css(mix(c1, BLACK, .28))); x.fillStyle = gr; body(); x.fill(); x.save(); body(); x.clip(); for (const i of [3, 9, 14, 20]) { const q = at(i), r = s * (.05 + R() * .055); x.fillStyle = css(c2, .9); x.beginPath(); for (let k = 0; k <= 14; k++) { const w = k / 14 * TAU, d = r * (.75 + .4 * Math.sin(w * 3 + i)); x[k ? 'lineTo' : 'moveTo'](q[0] + Math.cos(w) * d * 1.25, q[1] + Math.sin(w) * d); } x.fill(); } x.restore(); x.fillStyle = '#111'; for (const m of [-1, 1]) { const q = at(2); x.beginPath(); x.arc(q[0], q[1] + m * q[2] * .72, s * .012, 0, TAU); x.fill(); } x.restore(); };
    if (kind === 'school') { for (let i = 0; i < 24 + n * 50; i++) { const [a, b] = vrij(X + (R() - .5) * size * 1.7, y + (R() - .5) * size * .9 + Math.sin(i) * size * .12, size * .1), s = size * (.05 + R() * .05); x.fillStyle = css(mix(c1, c2, R()), .5 + R() * .5); x.beginPath(); x.moveTo(a - s, b); x.quadraticCurveTo(a, b - s * .48, a + s * .75, b); x.lineTo(a + s * 1.15, b - s * .3); x.lineTo(a + s * 1.05, b); x.lineTo(a + s * 1.15, b + s * .3); x.lineTo(a + s * .75, b); x.quadraticCurveTo(a, b + s * .48, a - s, b); x.fill(); } return; }
    koi(X, y, size * .8, -.7, 1); if (n > .25) koi(X - size * .12, y + size * .62, size * .6, 2.3, .92);
  },
  bloem({ bare, x, X, y, size, c1, c2, R, kind }) {   // één grote bloem: dahlia (veel blaadjes) of lotus
    if (kind === 'lotus') { const r = size * .5, pet = (g, l, w, c) => { x.save(); x.translate(X, y + r * .4); x.rotate(g); const q = x.createLinearGradient(0, 0, 0, -l); q.addColorStop(0, css(mix(c, WHITE, .5))); q.addColorStop(.6, css(c)); q.addColorStop(1, css(mix(c, c2, .55))); x.fillStyle = q; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-w, -l * .35, -w * .8, -l * .75, 0, -l); x.bezierCurveTo(w * .8, -l * .75, w, -l * .35, 0, 0); x.fill(); x.strokeStyle = css(mix(c2, BLACK, .1), .35); x.lineWidth = Math.max(.5, r * .008); x.stroke(); x.restore(); }; halo(x, X, y, r * 1.8, c1, bare ? 0 : .3); for (const [m, l, w, sp, d] of [[4, .92, .24, 1.42, .28], [3, 1.02, .27, 1.05, .16], [2, 1.1, .28, .62, .06], [1, 1.1, .29, .3, 0]]) for (let i = m; i >= 0; i--) for (const s of i ? [-1, 1] : [1]) pet(s * sp * (m ? i / m : 0), r * l * (1 - Math.abs(i / m) * .08), r * w, mix(c1, BLACK, d)); return; }
    const r = size * .5; halo(x, X, y, r * 1.7, c1, bare ? 0 : .25); for (let k = 0; k < 8; k++) { const t = k / 7, m = Math.round(19 - t * 9), l = r * (1 - t * .8), w = l * .2 + r * .035; for (let i = 0; i < m; i++) { x.save(); x.translate(X, y); x.rotate(i / m * TAU + k * .39 + (R() - .5) * .07); const g = x.createLinearGradient(0, -l * .2, 0, -l); g.addColorStop(0, css(mix(c2, BLACK, .45 - t * .15))); g.addColorStop(.55, css(mix(c1, c2, .45 - t * .3))); g.addColorStop(1, css(mix(c1, WHITE, .28))); x.fillStyle = g; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = r * .04; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-w * 1.1, -l * .45, -w, -l * .85, 0, -l); x.bezierCurveTo(w, -l * .85, w * 1.1, -l * .45, 0, 0); x.fill(); x.restore(); } }
  },
  eiland({ x, X, y, size, c1, c2, R, N }) {   // zwevend eiland met bomen en een waterval; c1 begroeiing, c2 rots
    const r = size * .5, top = y - r * .05, e = (t) => top + Math.sin(t * Math.PI) * -r * .09 + (N.l(t * 6 + 2, 3) - .5) * r * .1; x.beginPath(); x.moveTo(X - r, e(0)); for (let i = 0; i <= 30; i++) x.lineTo(X - r + i / 30 * r * 2, e(i / 30)); for (let i = 30; i >= 0; i--) { const t = i / 30, d = Math.pow(Math.sin(t * Math.PI), .8) * r * (.5 + N.ridge(t * 7 + 5, 4) * .7); x.lineTo(X - r + t * r * 2, e(t) + r * .06 + d); } x.closePath(); const g = x.createLinearGradient(X - r, 0, X + r, r * .3); g.addColorStop(0, css(mix(c2, WHITE, .22))); g.addColorStop(.5, css(c2)); g.addColorStop(1, css(mix(c2, BLACK, .5))); x.fillStyle = g; x.fill(); x.save(); x.clip(); for (let i = 0; i < 34; i++) { const a = X + (R() - .5) * r * 2; x.fillStyle = R() < .5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.07)'; x.beginPath(); x.moveTo(a, top); x.lineTo(a + r * .12, top + r * R()); x.lineTo(a - r * .02, top + r * 1.2); x.fill(); } x.restore();
    x.fillStyle = css(c1); x.beginPath(); x.moveTo(X - r * 1.02, e(0) + r * .05); for (let i = 0; i <= 30; i++) x.lineTo(X - r + i / 30 * r * 2, e(i / 30) - r * .02); for (let i = 60; i >= 0; i--) x.lineTo(X - r * 1.02 + i / 60 * r * 2.04, e(i / 60) + r * (.05 + .09 * R())); x.fill();
    const wx = X + r * .42, wg = x.createLinearGradient(0, top, 0, top + r * 1.3); wg.addColorStop(0, 'rgba(255,255,255,.95)'); wg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = wg; x.beginPath(); x.moveTo(wx - r * .05, e(.71)); x.lineTo(wx + r * .05, e(.71)); x.lineTo(wx + r * .1, top + r * 1.3); x.lineTo(wx - r * .08, top + r * 1.3); x.fill();
    const tree = (a, h) => { const b = e((a - X + r) / (2 * r)); x.fillStyle = css(mix(c2, BLACK, .55)); x.fillRect(a - h * .035, b - h * .5, h * .07, h * .55); for (let i = 0; i < 16; i++) { const g0 = R() * TAU, d = Math.sqrt(R()) * h * .3, p = a + Math.cos(g0) * d, q = b - h * .68 + Math.sin(g0) * d * .75; x.fillStyle = css(mix(c1, q < b - h * .7 && p < a ? WHITE : BLACK, .06 + R() * .2)); x.beginPath(); x.arc(p, q, h * .17, 0, TAU); x.fill(); } }; for (const [k, h] of [[-.6, .4], [.12, .36], [.68, .3], [-.2, .72]]) tree(X + r * k, r * h);
  },
  // pb309: ruige of rustige zee in lagen (js/aizee.js); deel 1 = het water vóór de boot, diep = je kijkt door het oppervlak onder water
  zeegang(p) { ZEE?.gang(p.x, p.W, p.H, { ...p, deel: p.q.deel, diep: p.q.diep, ruig: { kalm: 0, deining: 1 }[p.kind] ?? 2, rust: p.q.rust }, p.N, p.R); },
  zeevis(p) { ZEE?.vis(p.x, p.W, p.H, { ...p, wat: p.q.wat ? hex(p.q.wat) : [20, 50, 70], y0: p.q.y0 }, p.N, p.R, p.vrij); },
  // een tweede onderwerp, kleiner: staan = met de voeten op y, anders los om X, y heen
  // pb313: kerst (js/aikerst.js): takken met ballen langs de bovenrand, sneeuw met een bos of dorpje, en onscherpe lampjes
  kerstslinger(p) { KE?.slinger(p.x, p.W, { ...p, c1: p.q.c1 ? p.c1 : null, c2: p.q.c2 ? p.c2 : WHITE, kl2: p.q.kl2 ? hex(p.q.kl2) : null }, p.R); },
  kerstgrond(p) { KE?.grond(p.x, p.W, p.H, p, p.N, p.R); },
  bokeh(p) { KE?.bokeh(p.x, p.W, p.H, p, p.R); },
  // pb337: voor alles bruikbaar (js/aivlak.js): materialen, patronen, lichtval en versierde randen
  stof(p) { VL?.stof(p.x, p.W, p.H, p, p.N, p.R); },
  patroon(p) { VL?.patroon(p.x, p.W, p.H, p, p.N, p.R); },
  licht(p) { VL?.licht(p.x, p.W, p.H, { ...p, X: p.X, Y: p.y }, p.N, p.R); },
  sier(p) { VL?.sier(p.x, p.W, p.H, { ...p, Y: p.y }, p.N, p.R); },
  // een hele plek (js/aiplek.js): savanne, stadion, stad, ...; kl lucht, c2 horizon, kl2 grond, c1 dichtbij, wat = zon of maan
  plek({ q, x, W, H, X, y, size, n, c1, c2, kl, kind, R, N }) { PLK?.plek(x, W, H, { X, y, size, n, kind, soort: q.soort, eiland: q.eiland, c1, c2, kl: kl || c2, kl2: hex(q.kl2 || '#f0e8d8'), wat: hex(q.wat || '#fff3c4'), vx: q.vx || X, vy: q.vy || y - size, R, N }, VO?.silhouet); },
  bij(p) { if (isKerst(p.kind)) return KE?.item(p.x, { ...p, kl2: p.q.kl2 ? hex(p.q.kl2) : null, bare: true }, p.R); if (p.q.rots) ZEE?.rots(p.x, p, p.N, p.R); const g = p.kind.split(':'); if (['dier', 'kasteel', 'boom', 'paddenstoelen'].includes(g[0])) { LOS = true; try { D[g[0]]({ ...p, kind: g[1] || '' }); } finally { LOS = false; } return; }   // zonder eigen heuvel
    if (isZeedier(p.kind)) return ZEE?.dier(p.x, { ...p, w: (p.q.demp || .1) + .06, wat: p.q.wat ? hex(p.q.wat) : null, om: p.q.om }, p.R);
    if (isSchip(p.kind)) ZEE?.schip(p.x, { ...p, hoek: p.q.hoek }, p.R); else if (PLANES[p.kind] || isPlane(p.kind)) D.ding({ ...p, bare: true }); else figure(p.x, p.kind, p.X, p.q.staan ? p.y - p.size * .46 : p.y, p.size, p.c1, p.c2, !!p.q.staan, p.kl, p.m, p.q.demp, p.q.vol, p.q.om); },
  zeilschip({ x, X, y, size, c1, c2 }) {   // driemaster op het water (waterlijn op y); c1 romp, c2 zeilen
    const s = size / 100, P = (a, b) => [X + a * s, y + b * s]; x.lineCap = 'round'; const sail = (a, b, w, h, k) => { const g = x.createLinearGradient(...P(a - w / 2, 0), ...P(a + w / 2, 0)); g.addColorStop(0, css(mix(c2, WHITE, .25))); g.addColorStop(1, css(mix(c2, c1, .42))); x.fillStyle = g; x.beginPath(); x.moveTo(...P(a - w * .44, b)); x.lineTo(...P(a + w * .44, b)); x.quadraticCurveTo(...P(a + w * .5 + k, b + h * .5), ...P(a + w * .54, b + h)); x.quadraticCurveTo(...P(a + k * .5, b + h * .8), ...P(a - w * .5, b + h)); x.quadraticCurveTo(...P(a - w * .4 + k, b + h * .5), ...P(a - w * .44, b)); x.fill(); };
    x.strokeStyle = css(c1); x.lineWidth = 1.1 * s; for (const [a, h] of [[-20, 72], [4, 84], [25, 62]]) { x.beginPath(); x.moveTo(...P(a, -8)); x.lineTo(...P(a, -h)); x.stroke(); for (const [f, w, hh] of [[.34, 24, .27], [.62, 20, .24], [.86, 14, .19]]) sail(a, -h * f - h * hh * .55, w * h / 84, h * hh, -3); } x.lineWidth = .3 * s; for (const l of [[-20, -72, -56, -13], [-20, -72, 4, -84], [4, -84, 25, -62], [25, -62, 40, -11]]) { x.beginPath(); x.moveTo(...P(l[0], l[1])); x.lineTo(...P(l[2], l[3])); x.stroke(); } x.lineWidth = 1.2 * s; x.beginPath(); x.moveTo(...P(-38, -7)); x.lineTo(...P(-57, -13)); x.stroke(); x.fillStyle = css(mix(c2, c1, .12)); x.beginPath(); x.moveTo(...P(-54, -14)); x.quadraticCurveTo(...P(-34, -22), ...P(-22, -56)); x.quadraticCurveTo(...P(-34, -30), ...P(-54, -14)); x.fill();
    const g = x.createLinearGradient(0, y - 12 * s, 0, y + 2 * s); g.addColorStop(0, css(mix(c1, c2, .15))); g.addColorStop(1, css(mix(c1, BLACK, .4))); x.fillStyle = g; x.beginPath(); x.moveTo(...P(-41, -8)); x.quadraticCurveTo(...P(0, -4), ...P(42, -14)); x.quadraticCurveTo(...P(41, -4), ...P(34, 1)); x.lineTo(...P(-31, 1)); x.quadraticCurveTo(...P(-38, -2), ...P(-41, -8)); x.fill(); const rg = x.createLinearGradient(0, y, 0, y + 34 * s); rg.addColorStop(0, css(mix(c1, BLACK, .3), .6)); rg.addColorStop(1, css(c1, 0)); for (let i = 0; i < 13; i++) { x.fillStyle = rg; const w = (36 - i * 1.7) * s; x.fillRect(X - w + Math.sin(i * 2.1) * 3 * s, y + (1 + i * 2.5) * s, w * 2, 1.3 * s); }
  },
  /* silhouetten op een heuveltop: de grond hoort erbij en vult alles eronder */
  dier({ fog, x, W, H, X, y, size, c1, c2, N, R, kind }) {
    mound(x, W, H, X, y, size, c1, c2, N, R, fog); const s = size / 100, T = (d, f) => { x.save(); x.translate(X, y + 1.2 * s); x.scale(s, s); x.fillStyle = css(f || c1); x.fill(new Path2D(d)); x.restore(); };
    if (kind === 'wolf') T('M-30 0 C-29 -9 -31 -17 -27 -26 C-24 -35 -15 -40 -5 -43 C1 -46 3 -52 6 -58 C8 -62 8 -65 6 -69 L14 -67 C19 -72 24 -78 30 -84 L33 -83 L30 -77 L35 -79 L32 -73 C28 -68 26 -64 25 -59 C23 -51 22 -44 20 -36 C18 -28 19 -20 19 -12 C19 -7 19 -4 23 -2 L23 0 L13 0 C13 -9 11 -17 8 -22 C6 -14 6 -7 10 -2 L10 0 L1 0 C1 -9 0 -15 -3 -19 C-9 -17 -13 -14 -14 -9 C-15 -5 -11 -4 -9 -2 L-9 0 L-20 0 C-34 1 -46 -1 -51 -7 C-44 -5 -36 -6 -30 -9 Z');
    else if (kind === 'hert') { T('M-34 0 L-30 0 C-29 -10 -28 -17 -23 -24 C-21 -16 -22 -8 -23 0 L-19 0 C-17 -9 -15 -18 -13 -27 C-4 -25 5 -26 11 -28 C12 -18 11 -8 10 0 L14 0 C16 -9 17 -18 18 -26 C20 -18 20 -8 20 0 L24 0 C25 -12 26 -24 27 -34 C31 -42 33 -50 34 -58 L41 -56 C44 -55 46 -57 45 -60 L38 -66 L36 -71 L33 -67 L25 -70 L29 -64 C26 -55 21 -49 13 -46 C0 -43 -14 -47 -26 -44 C-30 -45 -33 -42 -35 -38 L-31 -39 C-32 -30 -34 -22 -33 -14 C-34 -9 -34 -4 -34 0 Z'); x.save(); x.translate(X, y + 1.2 * s); x.scale(s, s); x.strokeStyle = css(c1); x.lineCap = 'round'; for (const m of [0, 1]) { x.lineWidth = 1.7 - m * .3; const p = m ? 'M35 -69 C42 -76 47 -86 43 -99 M41 -78 C46 -80 50 -84 51 -89 M45 -87 C50 -90 52 -95 52 -99' : 'M32 -69 C24 -75 18 -84 21 -99 M25 -77 C20 -78 15 -81 13 -86 M20.500 -86 C16 -89 13 -93 12 -98'; x.stroke(new Path2D(p)); } x.restore(); }
    else if (kind === 'uil') { x.strokeStyle = css(c1); x.lineCap = 'round'; x.lineWidth = 5 * s; T('M-14 1 C-24 -10 -27 -28 -25 -44 C-24 -54 -22 -60 -20 -66 L-21 -78 C-16 -74 -11 -72 0 -72 C11 -72 16 -74 21 -78 L20 -66 C22 -60 24 -54 25 -44 C27 -28 24 -10 14 1 L9 10 L-6 12 Z'); for (const m of [-1, 1]) { x.fillStyle = css(mix(c2, [255, 220, 120], .7)); x.beginPath(); x.arc(X + m * 9 * s, y - 57 * s, 6.2 * s, 0, TAU); x.fill(); x.fillStyle = css(c1); x.beginPath(); x.arc(X + m * 8.500 * s, y - 57 * s, 3.2 * s, 0, TAU); x.fill(); } T('M-2.500 -54 L2.500 -54 L0 -47 Z', mix(c2, WHITE, .2)); }
    else if (kind === 'vos') { T('M-8 0 C-20 1 -25 -9 -22 -20 C-19 -31 -8 -38 -2 -47 C-7 -52 -8 -58 -7 -65 L-8 -80 L1 -70 L8 -70 L17 -80 L16 -65 C16 -60 13 -55 7 -48 C12 -40 13 -28 13 -16 C13 -9 14 -4 17 0 Z'); T('M-10 0 C-24 3 -44 0 -47 -14 C-49 -25 -41 -33 -31 -35 C-35 -28 -33 -22 -27 -18 C-22 -14 -16 -10 -10 0 Z'); T('M-31 -35 C-41 -33 -49 -25 -47 -14 C-44 -17 -41 -18 -38 -17 C-39 -24 -36 -30 -31 -35 Z', mix(c1, c2, .55)); }
    else T('M-13 1 C-24 0 -27 -12 -24 -24 C-21 -36 -12 -41 -9 -50 C-12 -55 -13 -61 -12 -67 L-13 -80 L-4 -73 C-1 -74 3 -74 6 -73 L15 -80 L14 -67 C15 -61 14 -55 11 -50 C14 -41 20 -34 22 -22 C24 -12 22 0 12 1 L10 -9 C18 -5 27 -6 30 -13 C33 -21 27 -27 30 -35 C32 -41 38 -40 37 -36 C34 -29 40 -21 36 -11 C32 -1 22 1 8 1 Z');
  },
  // pb303: de hele kaart als mengpaneel; X, y, size = het jogwheel (in het vrije vlak naast de naam), c1 kast (donker), c2 lampjes, kl tweede kleur lampjes
  djpaneel({ x, W, H, X, y, size, c1, c2, kl, kind, n, R }) { if (DJ) DJ.panel(x, W, H, { X, y, size, c1, c2, kl, kind, n }, R); },
  // pb295: een onderwerp uit js/aifig.js: ding zweeft bij X, y; figuur staat op een heuvel (y = de top). c1 schaduw (donker), c2 licht
  ding({ q, bare, x, W, H, X, y, size, c1, c2, kind, R, kl, m }) {
    const s = size; if (isKerst(kind)) return KE?.item(x, { X, y, size: s * (bare ? 1 : .94), kind, c1, c2, kl, kl2: q.kl2 ? hex(q.kl2) : null, m, q, bare }, R); if (isSchip(kind)) { if (!ZEE) return; if (q.water) return ZEE.schip(x, { X, y, size, c1, c2, kind, kl, hoek: q.hoek }, R); const k = kind === 'zeilboot' ? .8 : .92, op = kind === 'zeilboot' ? .38 : kind === 'onderzeeer' ? 0 : .2; ZEE.schip(x, { X, y: y + s * op, size: s * k, c1, c2, kind, kl, bare: true }, R); if (kind !== 'onderzeeer') ZEE.plas(x, { X, y: y + s * op, size: s * .96, c1, c2 }); return; }   // zonder zee: met een eigen golfje
    if (PL && isPlane(kind)) return airliner(x, kind, X, y, s, c1, c2, R, bare); if (PLANES[kind] || isPlane(kind)) return plane(x, kind, X, y, s, c1, c2, R, bare); if (kind === 'raceauto' && !VO) return racer(x, X, y, s, c1, c2, bare);
    if (DJ && isGear(kind)) { if (!bare) halo(x, X, y, s * .95, kl || c2, .3); return DJ.item(x, kind, X, y, s, c1, c2, kl, R, bare); }
    if (!bare) halo(x, X, y, s * .95, c2, .34); if (isZeedier(kind) && ZEE) return ZEE.dier(x, { X, y: y + (kind === 'octopus' ? s * .06 : 0), size: s * (bare ? .86 : 1), c1, c2, kind, kl, w: bare ? 0 : .12 }, R);
    if (kind === 'raket') soft(x, s * .02, k => { const a = X - .36 * s, b = y + .36 * s, L = Math.min(s * 2.2, Math.max(a, 60) * 1.15), w = s * .1, u = w * .5, g = k.createLinearGradient(a, b, a - L * .8, b + L * .6); g.addColorStop(0, css(mix(c2, WHITE, .5), .85)); g.addColorStop(.3, css(mix(c2, WHITE, .3), .4)); g.addColorStop(1, css(c2, 0)); k.fillStyle = g; k.beginPath(); k.moveTo(a - u * .4, b - u * .4); k.quadraticCurveTo(a - L * .45, b + L * .3 - u, a - L * .8, b + L * .6 - w * 1.4); k.lineTo(a - L * .8 + w, b + L * .6 + w * 1.4); k.quadraticCurveTo(a - L * .4, b + L * .36 + u, a + u * .4, b + u * .4); k.fill(); });
    figure(x, kind, X, y, s, c1, c2, false, kl, m, q.demp);
  },
  figuur({ q, bare, fog, x, W, H, X, y, size, c1, c2, N, R, kind, kl, m }) {
    const vl = !bare && VO && !ZWEEF && VO.vorm(kind) && (VO.WEG.includes(kind) ? 1 : VO.VELD.includes(kind) ? 2 : 0); if (vl) weg(x, W, H, X, y, size, donker(c1), c2, N, R, fog, vl === 1); else if (!bare) mound(x, W, H, X, y, size, c1, c2, N, R, fog); if (isKerst(kind)) return KE?.item(x, { X, y, size, kind, c1, c2, kl, kl2: q.kl2 ? hex(q.kl2) : null, m, q: { ...q, staan: 1 }, bare: true }, R); if (kind === 'raceauto' && !VO) return racer(x, X, y + size * .02, size, c1, c2, bare); figure(x, kind, X, y - size * .46, size, c1, c2, !bare, kl, m, q.demp); if (kind === 'vuurtoren' || kind === 'kampvuur') halo(x, X, y - size * (kind === 'kampvuur' ? .4 : .76), size * .7, [255, 214, 130], .5);
  },
  boom({ fog, x, W, H, X, y, size, c1, c2, N, R, kind }) {   // één grote boom op een heuvel; c1 grond en stam, c2 bladeren (kind kaal: zonder)
    mound(x, W, H, X, y, size * .8, c1, c2, N, R, fog); const tips = []; x.strokeStyle = css(c1); x.lineCap = 'round'; const go = (a, b, g, l, w, d) => { const q = [a + Math.cos(g) * l, b + Math.sin(g) * l]; x.lineWidth = Math.max(.6, w); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(g + .22) * l * .5, b + Math.sin(g + .22) * l * .5, ...q); x.stroke(); if (d > 2) tips.push([...q, d]); if (d > 7 || l < size * .02) return; for (let i = 0; i < (R() < .3 ? 3 : 2); i++) go(...q, g + (i ? 1 : -1) * (.24 + R() * .4) + (R() - .5) * .15 + (i > 1 ? -.7 : 0), l * (.7 + R() * .13), w * .66, d + 1); }; go(X, y + size * .04, -Math.PI / 2 + .06, size * .24, size * .07, 0);
    if (kind !== 'kaal') for (const [a, b, d] of tips.sort((p, q) => q[1] - p[1])) for (let i = 0; i < 5; i++) { const p = a + (R() - .5) * size * .11, q = b + (R() - .5) * size * .09, lit = clamp(.5 + (y - size * .55 - q) / size * 1.1 + (X - p) / size * .5 + (R() - .5) * .4); x.globalAlpha = .82; x.fillStyle = css(lit < .5 ? mix(mix(c2, c1, .62), c2, lit * 2) : mix(c2, WHITE, (lit - .5) * .5)); x.beginPath(); x.ellipse(p, q, size * (.009 + R() * .013), size * (.006 + R() * .008), R() * 3, 0, TAU); x.fill(); }
  },
  kasteel({ fog, x, W, H, X, y, size, c1, c2, N, R }) {   // kasteel op een heuvel met verlichte ramen (c2)
    mound(x, W, H, X, y, size, c1, c2, N, R, fog); const s = size / 100; const tow = (a, w, h, t, cone) => { const L = X + (a - w / 2) * s, b = y + 5 * s, g = x.createLinearGradient(L, 0, L + w * s, 0), c = mix(c2, c1, .82 + t * .18); g.addColorStop(0, css(mix(c, c2, .12))); g.addColorStop(.6, css(c)); g.addColorStop(1, css(mix(c, BLACK, .25))); x.fillStyle = g; x.fillRect(L, b - h * s, w * s, h * s); x.fillRect(L - w * .1 * s, b - h * s, w * 1.2 * s, 2.6 * s); if (cone) { x.beginPath(); x.moveTo(L - w * .16 * s, b - h * s); x.quadraticCurveTo(X + (a - w * .12) * s, b - (h + w * .8) * s, X + a * s, b - (h + w * 2.1) * s); x.quadraticCurveTo(X + (a + w * .12) * s, b - (h + w * .8) * s, L + w * 1.16 * s, b - h * s); x.fill(); x.fillRect(X + a * s - .25 * s, b - (h + w * 2.1 + 5) * s, .5 * s, 5 * s); x.beginPath(); x.moveTo(X + a * s, b - (h + w * 2.1 + 5) * s); x.lineTo(X + (a + 5) * s, b - (h + w * 2.1 + 3.6) * s); x.lineTo(X + a * s, b - (h + w * 2.1 + 2.2) * s); x.fill(); } else for (let k = 0; k < w / 2.6; k++) if (k % 2 < 1) x.fillRect(L + k * 2.6 * s, b - (h + 2.2) * s, 1.9 * s, 2.4 * s); x.fillStyle = css(mix(c2, WHITE, .25)); for (let v = h - 7; v > 9; v -= 8.500) if (R() < .62) { const q = X + (a + (w > 12 ? (R() - .5) * w * .5 : 0)) * s; halo(x, q, b - v * s, 3.6 * s, c2, .5); x.fillStyle = css(mix(c2, WHITE, .3)); x.beginPath(); x.ellipse(q, b - v * s, .85 * s, 1.7 * s, 0, 0, TAU); x.fill(); } }; tow(6, 9, 66, .2, 1); tow(-16, 7, 50, .3, 1); tow(23, 8, 44, .4, 1); tow(0, 34, 30, .6, 0); tow(-9, 10, 42, .7, 1); tow(14, 9, 38, .8, 0); tow(-29, 8, 27, 1, 1); tow(33, 9, 24, 1, 0); tow(-2, 58, 14, 1, 0);
  },
  paddenstoelen({ fog, x, W, H, X, y, size, c1, c2, n, N, R }) {   // gloeiende paddenstoelen op de bosgrond; c1 hoed, c2 steel en licht
    mound(x, W, H, X, y, size * .6, mix(mix(c1, c2, .3), BLACK, .86), c1, N, R, fog); const one = (a, b, s) => { const t = (R() - .5) * s * .22, q = [a + t, b - s * .62]; halo(x, q[0], q[1] + s * .1, s * 1.15, c2, .34); let g = x.createLinearGradient(0, b - s * .6, 0, b); g.addColorStop(0, css(mix(c2, WHITE, .45))); g.addColorStop(1, css(mix(c2, BLACK, .6))); x.fillStyle = g; x.beginPath(); x.moveTo(q[0] - s * .055, q[1]); x.quadraticCurveTo(a - s * .05, b - s * .3, a - s * .09, b + s * .03); x.lineTo(a + s * .09, b + s * .03); x.quadraticCurveTo(a + s * .06, b - s * .3, q[0] + s * .055, q[1]); x.fill(); x.fillStyle = css(mix(c2, WHITE, .3)); x.beginPath(); x.ellipse(q[0], q[1] + s * .02, s * .4, s * .085, 0, 0, TAU); x.fill(); x.strokeStyle = css(mix(c1, BLACK, .3), .4); x.lineWidth = Math.max(.4, s * .008); for (let i = -6; i < 7; i++) { x.beginPath(); x.moveTo(q[0], q[1] - s * .02); x.lineTo(q[0] + i / 6 * s * .39, q[1] + s * .085 * Math.sqrt(1 - i * i / 38)); x.stroke(); } g = x.createRadialGradient(q[0] - s * .14, q[1] - s * .26, s * .03, q[0], q[1] - s * .05, s * .5); g.addColorStop(0, css(mix(c1, WHITE, .5))); g.addColorStop(.45, css(c1)); g.addColorStop(1, css(mix(c1, BLACK, .5))); x.fillStyle = g; x.beginPath(); x.moveTo(q[0] - s * .43, q[1] + s * .03); x.bezierCurveTo(q[0] - s * .4, q[1] - s * .28, q[0] - s * .17, q[1] - s * .38, q[0], q[1] - s * .38); x.bezierCurveTo(q[0] + s * .17, q[1] - s * .38, q[0] + s * .4, q[1] - s * .28, q[0] + s * .43, q[1] + s * .03); x.quadraticCurveTo(q[0], q[1] - s * .075, q[0] - s * .43, q[1] + s * .03); x.fill(); for (const [u, v, r] of [[-.2, -.16, .05], [.02, -.27, .042], [.21, -.13, .052], [.02, -.1, .036], [-.32, -.05, .03]]) { x.fillStyle = css(mix(c2, WHITE, .5), .85); x.beginPath(); x.ellipse(q[0] + u * s, q[1] + v * s, r * s, r * s * .7, 0, 0, TAU); x.fill(); } }; const l = [[X + size * .02, y + size * .03, size * .85]]; for (let i = 0; i < 3 + n * 7; i++) { const a = X + (R() - .5) * size * 1.7; l.push([a, y + size * (.1 + R() * .2), size * (.16 + R() * .3)]); } for (const q of l.sort((a, b) => a[1] - b[1])) one(...q);
  },
  /* landschappen */
  palmen({ x, W, H, X, y, size, c1, c2, n, N, R }) {   // palmen op het strand, grond vanaf y
    const g0 = x.createLinearGradient(0, y, 0, H), gy = (a) => y + size * .1 + (N.l(a / W * 2 + 4, 2) - .5) * size * .16 - Math.exp(-Math.pow((a - X) / (W * .3), 2)) * size * .08; g0.addColorStop(0, css(mix(c1, c2, .3))); g0.addColorStop(.4, css(c1)); x.fillStyle = g0; x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 6; a += 6) x.lineTo(a, gy(a)); x.lineTo(W, H); x.fill();
    const palm = (a, h, bend, c) => { const b = gy(a) + 6, t = [a + bend * h, b - h]; x.strokeStyle = css(c); x.lineCap = 'round'; for (let i = 0; i < 26; i++) { const k = i / 26, f = (q) => [a + bend * h * q * q, b - h * q]; x.lineWidth = h * (.036 - k * .017); x.beginPath(); x.moveTo(...f(k)); x.lineTo(...f(k + 1 / 26)); x.stroke(); } for (let i = 0; i < 9; i++) { const q = i / 8 * 2 - 1, l = h * (.34 + R() * .1) * (1 - Math.abs(q) * .12), m = q < 0 ? -1 : 1, up = (1 - Math.abs(q)) * .62 + .06, P = (k) => [t[0] + m * l * (.25 + Math.abs(q) * .8) * Math.sin(k * 1.45), t[1] - l * up * Math.sin(k * 2.1) + l * (.2 + Math.abs(q) * .5) * k * k]; x.fillStyle = css(mix(c, BLACK, R() * .25)); x.beginPath(); x.moveTo(...P(0)); for (let k = .05; k <= 1; k += .05) x.lineTo(...P(k)); for (let k = 1, e = 0; k > .06; k -= .022, e++) { const v = P(k), w = l * .2 * Math.pow(Math.sin(Math.PI * Math.min(1, k * .82 + .1)), .8); x.lineTo(v[0] - m * w * (e & 1 ? .1 : .3), v[1] + w * (e & 1 ? .22 : 1)); } x.closePath(); x.fill(); } x.fillStyle = css(mix(c, BLACK, .3)); for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(t[0] + (i - 1.5) * h * .018, t[1] + h * .022, h * .015, 0, TAU); x.fill(); } };
    for (let i = 0; i < 1 + n * 4; i++) palm(R() * W * .9, size * (.4 + R() * .25), (R() - .5) * .35, mix(c1, c2, .22)); palm(X + W * .09, size * .8, -.2, c1); palm(X, size, .13, c1);
  },
  bloemenveld({ x, W, H, y, size, c1, c2, n, R, N }) {   // veld vol bloemen dat naar voren groter wordt; c1 bloemen, c2 stelen en gras
    const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, css(mix(c2, c1, .5))); g.addColorStop(.25, css(mix(c2, c1, .14))); g.addColorStop(1, css(mix(c2, BLACK, .5))); x.fillStyle = g; const gy = (a) => y + (N.l(a / W * 2.4, 2) - .5) * size * .1; x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 6; a += 6) x.lineTo(a, gy(a)); x.lineTo(W, H); x.fill();
    const D0 = H - y, rows = 22; for (let j = 0; j < rows; j++) { const t = Math.pow((j + 1) / rows, 1.9), b = y + D0 * t * .97, s = W * (.004 + t * .03), m = W / (s * (3.4 - n * 1.5)); for (let i = 0; i < m; i++) { const a = R() * W, q = b + (R() - .5) * D0 * t * .12 + gy(a) - y; x.strokeStyle = css(mix(c2, R() < .5 ? BLACK : WHITE, R() * .25), .8); x.lineWidth = Math.max(.4, s * .13); x.beginPath(); x.moveTo(a, q + s * 3.4); x.quadraticCurveTo(a + s * .3, q + s * 1.6, a, q); x.stroke(); const c = mix(c1, R() < .5 ? WHITE : BLACK, R() * .3); if (s < 5) { x.fillStyle = css(c); x.beginPath(); x.ellipse(a, q, s, s * .66, 0, 0, TAU); x.fill(); } else flower(x, a, q, s * 1.05, R() * TAU, c, mix(c1, [255, 200, 80], .5), R); } }
  },
  gras({ x, W, H, y, size, c1, c2, n, R }) {   // hoog gras op de voorgrond, wortels onderaan het vlak op y
    for (let k = 0; k < 3; k++) { const c = mix(c2, c1, k / 2); for (let i = 0; i < W / 720 * (90 + n * 160); i++) { const a = R() * (W + 40) - 20, h = size * (.35 + R() * .65) * (1 - k * .14), l = (R() - .4) * h * .55, w = size * (.008 + R() * .012); x.fillStyle = css(mix(c, R() < .5 ? BLACK : c2, R() * .28)); x.beginPath(); x.moveTo(a - w, y + 4); x.quadraticCurveTo(a, y - h * .6, a + l, y - h); x.quadraticCurveTo(a + w * 1.6, y - h * .55, a + w, y + 4); x.fill(); if (R() < .1) for (let q = 0; q < 7; q++) { x.beginPath(); x.ellipse(a + l * (1 - q * .035) + (q & 1 ? 1 : -1) * w * .8, y - h * (1 - q * .028), w * .55, w * 1.5, .4, 0, TAU); x.fill(); } } } x.fillStyle = css(c1); if (y < H) x.fillRect(0, y, W, H - y);
  },
  vulkaan({ x, W, H, X, y, size, c1, c2, N, R }) {   // uitbarstende vulkaan, voet op y; c1 rots, c2 lava
    const top = y - size * .72, h = (a) => { const d = Math.abs(a - X) / (size * 1.05); return d < .09 ? top + size * .025 * Math.sin(a * .3) : top + size * .85 * Math.pow(clamp((d - .09) / .95), .72) + (N.ridge(a / size * 3, 4) - .5) * size * .07; }; pix(x, X - size, top - size * .95, size * 2, size * 1.05, 2, (a, b, o) => { const e = (top - b) / size, fade = ss(.93, .6, e), w = .11 + Math.max(0, e) * .5, c = X + e * e * size * .35, v = N.f(a / size * 4 + 3, b / size * 4 + e, 5) - Math.abs(a - c) / (size * w) * .42 - e * .18; if (e < -.05) return; const f = ss(.12, .4, v); put(o, mix(mix(c1, WHITE, .16 * v), c2, Math.exp(-e * 4.5) * .8), f * .85 * fade); });
    x.save(); x.globalCompositeOperation = 'lighter'; halo(x, X, top, size * .75, c2, .55); for (let i = 0; i < 60; i++) { const g = -Math.PI / 2 + (R() - .5) * 1.5, v = size * (.1 + R() * .4), p = (t) => [X + Math.cos(g) * v * t, top + Math.sin(g) * v * t + v * .55 * t * t]; x.strokeStyle = css(mix(c2, WHITE, R() * .6), .85); x.lineWidth = size * (.002 + R() * .006); const t0 = .4 + R() * .8; x.beginPath(); x.moveTo(...p(t0)); x.lineTo(...p(t0 + .09)); x.stroke(); } x.restore();
    pix(x, 0, Math.max(0, top - 4), W, H - Math.max(0, top - 4), 1.5, (a, b, o) => { const q = h(a), d = b - q; if (d < -1) return; const f = clamp(.5 + (N.f(a / 26 + 5, b / 60, 4) - .5) * 1.5 + (X - a) / size * .3); let c = mix(mix(c1, BLACK, .4), mix(c1, WHITE, .16), f); const s = (a - X) / size, m = N.l(d / size * 5 + 8, 3) - .5, r1 = Math.min(Math.abs(s - m * .3 * (d / size + .1) * 2), Math.abs(s - .16 * (d / size) * 2.6 - m * .12), Math.abs(s + .3 * (d / size) * 1.5 - m * .1)), v = ss(.022, .004, r1) * ss(size * .85, size * .3, d); c = mix(c, mix(c2, WHITE, v * .4), v); c = mix(c, c2, Math.exp(-r1 * 16) * .22 * ss(size, 0, d)); put(o, c, clamp(d + .8)); });
  },
  cactussen({ x, W, H, X, y, size, c1, c2, n, N, R }) {   // woestijn met cactussen, de grootste bij X
    const gy = (a) => y + (N.l(a / W * 2.2 + 8, 3) - .5) * size * .16; const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, css(mix(c1, c2, .42))); g.addColorStop(.5, css(mix(c1, c2, .12))); g.addColorStop(1, css(mix(c1, BLACK, .2))); x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 6; a += 6) x.lineTo(a, gy(a)); x.lineTo(W, H); x.fill();
    const cac = (a, h, c) => { const b = gy(a) + h * .04, w = h * .13; x.lineCap = x.lineJoin = 'round'; const L = [[w, [[a, b], [a, b - h]]], [w * .72, [[a, b - h * .36], [a - h * .23, b - h * .38], [a - h * .24, b - h * .72]]], [w * .66, [[a, b - h * .5], [a + h * .2, b - h * .52], [a + h * .21, b - h * .8]]]]; for (const [k, col, sh] of [[1, mix(c, BLACK, .25), 0], [.62, c, -.12], [.18, mix(c, c2, .5), -.24]]) for (const [q, p] of L) { x.strokeStyle = css(col); x.lineWidth = q * k; x.beginPath(); x.moveTo(p[0][0] + q * sh, p[0][1]); if (p[2]) { x.quadraticCurveTo(p[1][0] + q * sh, p[1][1], p[2][0] + q * sh, p[2][1]); } else x.lineTo(p[1][0] + q * sh, p[1][1]); x.stroke(); } x.fillStyle = css(mix(c1, BLACK, .4), .3); x.beginPath(); x.ellipse(a - h * .2, b, h * .3, h * .02, 0, 0, TAU); x.fill(); };
    for (let i = 0; i < 3 + n * 8; i++) cac(R() * W, size * (.12 + R() * .2), mix(c1, c2, .2)); cac(X, size * .85, mix(c1, BLACK, .1)); for (let i = 0; i < 40; i++) { x.fillStyle = css(mix(c1, BLACK, .3), .5); const t = R(); x.beginPath(); x.ellipse(R() * W, y + size * .12 + (H - y) * t, W * .004 + W * .012 * t, W * .002 + W * .006 * t, 0, 0, TAU); x.fill(); }
  },
  rif({ x, W, H, y, size, c1, c2, n, N, R }) {   // koraal en zeewier vanaf de bodem (y = onderkant); c1 dichtbij, c2 koraal
    const cor = (a, b, g, l, w, d, c) => { const q = [a + Math.cos(g) * l, b + Math.sin(g) * l]; x.strokeStyle = css(c); x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(...q); x.stroke(); if (d < 5) for (let i = 0; i < 2 + (R() < .35); i++) cor(...q, g + (R() - .5) * 1.25, l * (.7 + R() * .2), w * .74, d + 1, mix(c, WHITE, .05)); }; x.lineCap = 'round';
    for (let k = 0; k < 3; k++) { const t = k / 2, base = y - size * (.24 - t * .2), col = mix(mix(c2, c1, .3), c1, t); for (let i = 0; i < W / 720 * (6 + n * 8); i++) { const a = R() * W, h = size * (.5 + R() * .5) * (1 - t * .35), r = R(); if (r < .38) cor(a, base + 12, -Math.PI / 2, h * .2, h * .06, 0, mix(col, c2, .42 * (1 - t * .6))); else if (r < .82) { const ph = R() * 9; for (let q = 0; q < 3; q++) { const aa = a + (q - 1) * h * .07, hh = h * (.7 + R() * .5); x.fillStyle = css(mix(col, q & 1 ? WHITE : BLACK, .1)); x.beginPath(); for (let j = 0; j <= 16; j++) { const v = j / 16; x[j ? 'lineTo' : 'moveTo'](aa + Math.sin(v * 5 + ph) * h * .055 * v - h * .02 * (1 - v), base + 12 - hh * v); } for (let j = 16; j >= 0; j--) { const v = j / 16; x.lineTo(aa + Math.sin(v * 5 + ph) * h * .055 * v + h * .026 * Math.sin(Math.PI * Math.min(1, v + .35)), base + 12 - hh * v); } x.fill(); } } else { x.fillStyle = css(mix(col, c2, .3)); for (let j = 0; j < 14; j++) { x.beginPath(); x.arc(a + (R() - .5) * h * .4, base - R() * h * .16, h * (.05 + R() * .06), 0, TAU); x.fill(); } } } x.fillStyle = css(col); x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 6; a += 6) x.lineTo(a, base + (N.l(a / W * 5 + k * 9, 3) - .5) * size * .14); x.lineTo(W, H); x.fill(); }
  },
  ijsbergen({ x, W, H, X, y, size, c1, c2, N, R, n }) {   // ijsbergen op het water (waterlijn y); c1 schaduw, c2 licht
    const berg = (a, s, t) => { const p = []; const m = 9; for (let i = 0; i <= m; i++) { const k = i / m; p.push([a + (k - .5) * s * 1.3, y - s * (.08 + Math.pow(Math.sin(k * Math.PI), .8) * (.45 + R() * .5)) * (i && i < m ? 1 : 0)]); } for (let i = 0; i < m; i++) { const q = p[i], r = p[i + 1], mid = [(q[0] + r[0]) / 2 + (R() - .3) * s * .16, y]; const l = clamp(.55 + (q[1] - r[1]) / s * 1.6 + (R() - .5) * .3); for (const [A, B, C, dd] of [[q, r, mid, 0], [q, mid, [q[0], y], -.13], [r, mid, [r[0], y], .1]]) { x.fillStyle = x.strokeStyle = css(mix(mix(c1, c2, clamp(l + dd)), c1, (1 - t) * .4)); x.lineWidth = .8; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.lineTo(...C); x.closePath(); x.fill(); x.stroke(); } } const g = x.createLinearGradient(0, y, 0, y + s * .6); g.addColorStop(0, css(mix(c1, c2, .5), .42)); g.addColorStop(1, css(c1, 0)); x.fillStyle = g; for (let i = 0; i < 16; i++) { const w = s * (.62 - i * .032); x.fillRect(a - w + Math.sin(i * 1.7) * s * .04, y + s * .036 * i, w * 2, s * .022); } }; for (let i = 0; i < 2 + n * 4; i++) berg(R() * W, size * (.16 + R() * .22), .3); berg(X, size, 1);
  },
  rotsen({ x, W, H, X, y, size, c1, c2, n, N, R }) {   // rotszuilen in de nevel (Chinese bergen); c1 dichtbij, c2 ver
    for (let k = 0; k < 4; k++) { const t = k / 3, col = mix(c2, c1, .16 + t * .84); for (let i = 0; i < 3 + n * 3; i++) { const a = k === 2 && !i ? X : R() * W, h = size * (.6 + R() * .7) * (.7 + t * .3), w = h * (.13 + R() * .12), b = y + size * (.12 + t * .5), o0 = R() * 60, e = (v) => w * (.35 + Math.pow(v, .5) * .75) + (N.l(v * 8 + o0, 4) - .5) * w * .5, tp = b - h; pix(x, a - w * 1.7, tp - 2, w * 3.4, H - tp, 1.5, (p, q, o) => { const v = clamp((q - tp) / h), d = p - a - (N.l(v * 3 + o0 + 20, 2) - .5) * w * .6, m = e(v) - Math.abs(d), cap = q - tp - Math.pow(Math.abs(d) / (w * .55), 2) * w * .3; if (m < 0 || cap < 0) return; const s = N.f(p / (w * .3), q / (w * 1.3), 4), green = ss(.2, 0, v + (s - .5) * .35); let c = mix(col, mix(c2, WHITE, .35), clamp(.32 - d / w * .4 + (s - .5) * .9) * (.5 - t * .12)); c = mix(c, mix(col, BLACK, .35), green * .6); put(o, mix(c, c2, ss(.45, 1.1, v) * .85), clamp(Math.min(m, cap)) * ss(1.5, .95, (q - tp) / h)); }); } }
  },
  tribune({ x, W, H, y, size, c1, c2, n, R }) {   // concert: publiek met handen omhoog en lichtbundels; y = hoofden, c1 publiek, c2 licht
    x.save(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const a = W * (.08 + i * .14), g = Math.PI / 2 + (R() - .5) * 1.1, l = size * 2.2, w = .075; const q = x.createRadialGradient(a, y - size * 1.5, 0, a, y - size * 1.5, l); q.addColorStop(0, css(mix(c2, WHITE, .4), .42)); q.addColorStop(1, css(c2, 0)); x.fillStyle = q; x.beginPath(); x.moveTo(a, y - size * 1.5); x.lineTo(a + Math.cos(g - w) * l, y - size * 1.5 + Math.sin(g - w) * l); x.lineTo(a + Math.cos(g + w) * l, y - size * 1.5 + Math.sin(g + w) * l); x.fill(); halo(x, a, y - size * 1.5, size * .13, WHITE, .8); } halo(x, W / 2, y, W * .7, c2, .4); x.restore();
    for (let k = 0; k < 3; k++) { const s = size * (.1 + k * .055), b = y + size * (.05 + k * .2); x.fillStyle = x.strokeStyle = css(mix(c1, c2, .22 - k * .11)); x.lineCap = 'round'; for (let a = -s; a < W + s; a += s * (1.15 + R() * .5)) { const q = b + (R() - .5) * s; x.beginPath(); x.ellipse(a, q, s * .42, s * .52, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(a, q + s * 1.35, s * .95, s * .95, 0, 0, TAU); x.fill(); if (R() < .3 + n * .4) for (const m of R() < .5 ? [-1, 1] : [1]) { const e = [a + m * s * (.7 + R() * .4), q - s * (1.1 + R() * .9)]; x.lineWidth = s * .26; x.beginPath(); x.moveTo(a + m * s * .75, q + s * .9); x.quadraticCurveTo(a + m * s * 1.15, q, ...e); x.stroke(); x.beginPath(); x.arc(e[0], e[1], s * .2, 0, TAU); x.fill(); } } x.fillRect(0, b + s * 1.4, W, H); }
  },
  equalizer({ x, W, H, y, size, c1, c2, n, N }) {   // balken van geluid, onderkant op y, met spiegeling
    const m = 26 + Math.round(n * 22), s = W / m; for (let i = 0; i < m; i++) { const k = i / m, h = size * (.12 + .88 * Math.pow(N.l(k * 7 + 3, 4), 1.6) * (.5 + .5 * Math.sin(k * 9 + 1) ** 2) * 1.5), c = mix(c1, c2, k), a = i * s + s * .18, w = s * .64, g = x.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, css(mix(c, WHITE, .3))); g.addColorStop(1, css(mix(c, BLACK, .35))); x.fillStyle = g; x.beginPath(); if (x.roundRect) x.roundRect(a, y - h, w, h, [w * .4, w * .4, 0, 0]); else x.rect(a, y - h, w, h); x.fill(); const r = x.createLinearGradient(0, y, 0, y + h * .5); r.addColorStop(0, css(c, .28)); r.addColorStop(1, css(c, 0)); x.fillStyle = r; x.fillRect(a, y + s * .12, w, h * .5); }
  },
  krans({ x, W, H, c1, c2, n, R, kind, N, kl, q }) {   // een rand om een foto (afgerond vierkant): het vlak is 1,5x zo breed als de foto, de krans volgt de rand van de foto
    const X = W / 2, Y = H / 2, h = W / 3, rc = h * .56, L = (h - rc) * 8 + TAU * rc;
    const at = (t, off) => {   // punt t (0-1) langs de rand, off pixels naar buiten; geeft [x, y, richting naar buiten]
      let d = (((t % 1) + 1) % 1) * L; const s = (h - rc) * 2, q = TAU * rc / 4;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), put2 = (u, v, g) => [X + u * ca - v * sa, Y + u * sa + v * ca, g + a];
        if (d < s) return put2(-(h - rc) + d, -h - off, -Math.PI / 2); d -= s;
        if (d < q) { const g = -Math.PI / 2 + d / rc; return put2(h - rc + Math.cos(g) * (rc + off), -(h - rc) + Math.sin(g) * (rc + off), g); } d -= q;
      }
      return [X, Y - h - off, -Math.PI / 2];
    };
    const sd = (a, b) => { const u = Math.abs(a - X) - (h - rc), v = Math.abs(b - Y) - (h - rc); return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - rc; };   // afstand tot de rand van de foto
    if (kind === 'vlammen') return pix(x, 0, 0, W, H, 1, (a, b, o) => {
      const d = sd(a, b); if (d < -W * .02) return; const e = d / (W * .15), up = .62 + .5 * clamp((Y - b) / h * .5 + .5), w = N.f(a / W * 7, b / W * 7 + 3, 3) - .5, r = 1 - Math.abs(2 * N.f(a / W * 9 + w * 2.4, b / W * 5.5 + w, 4) - 1), v = r * 1.15 - Math.max(0, e) / up * .95 - .1; if (v <= 0) return;
      put(o, v < .3 ? mix(mix(c1, BLACK, .3), c1, v / .3) : v < .65 ? mix(c1, c2, (v - .3) / .35) : mix(c2, WHITE, clamp(v - .65) * 1.2), ss(0, .28, v) * ss(-W * .02, W * .004, d));
    });
    if (VL && VL.SIER.includes(kind)) return VL.ring(x, W, at, L, { q, kind, c1, c2 }, N, R);
    if (kind === 'kerst') return KE?.krans(x, W, H, at, L, { kl, kl2: q.kl2 ? hex(q.kl2) : null }, R);
    if (kind === 'ijs') {
      for (let i = 0; i < 120; i++) { const t = i / 120 + R() * .006, l = W * (.022 + Math.pow(R(), 2.2) * .085), w = (.004 + R() * .006), a = at(t - w, -W * .012), b = at(t + w, -W * .012), e = at(t + (R() - .5) * .012, l), m = at(t, -W * .012), g = x.createLinearGradient(m[0], m[1], e[0], e[1]); g.addColorStop(0, css(c1, .95)); g.addColorStop(1, css(mix(c2, WHITE, .5), .9)); x.fillStyle = g; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(e[0], e[1]); x.lineTo(b[0], b[1]); x.fill(); x.fillStyle = css(WHITE, .4); x.beginPath(); x.moveTo(m[0], m[1]); x.lineTo(e[0], e[1]); x.lineTo(b[0], b[1]); x.fill(); }
      return;
    }
    const lijn = (off, w, c, a, m = 240) => { x.strokeStyle = css(c, a); x.lineWidth = w; x.beginPath(); for (let i = 0; i <= m; i++) { const q = at(i / m, typeof off === 'function' ? off(i / m) : off); x[i ? 'lineTo' : 'moveTo'](q[0], q[1]); } x.closePath(); x.stroke(); };
    if (kind === 'jog') {   // pb305: de rand is een jogwheel: zwart rubber met vingerputjes, chromen randje en een lichtring tegen de foto aan
      const b0 = W * .012, b1 = W * .098, mid = W * .058, d = W * .017, m = 52, vlak = (f) => { for (let i = 0; i < 360; i++) { const p = at(i / 360, 0), q = at((i + 1.35) / 360, 0), k = .5 - .5 * (Math.cos(p[2]) * .55 + Math.sin(p[2]) * .83), a = at(i / 360, b0), e = at(i / 360, b1), g = at((i + 1.35) / 360, b1), l = at((i + 1.35) / 360, b0); x.fillStyle = css(f(k)); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(e[0], e[1]); x.lineTo(g[0], g[1]); x.lineTo(l[0], l[1]); x.fill(); } };
      x.save(); x.filter = `blur(${W * .012}px)`; lijn(b1 - W * .01, W * .03, BLACK, .6); x.restore(); lijn(b1, W * .012, [6, 6, 8], 1); vlak((k) => mix([22, 23, 26], [78, 81, 90], k)); lijn(mid, W * .05, [255, 255, 255], .03);
      for (let i = 0; i < m; i++) { const [a, b] = at(i / m, mid), g = (r, st) => { const q = x.createLinearGradient(a - r, b - r, a + r, b + r); st.forEach(([o, c, l]) => q.addColorStop(o, css(c, l))); x.fillStyle = q; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }; g(d * 1.12, [[0, BLACK, .8], [.55, BLACK, .3], [1, WHITE, .24]]); g(d * .86, [[0, [12, 12, 14], 1], [.6, [36, 37, 42], 1], [1, [74, 77, 86], 1]]); }
      for (let i = 0; i < 240; i++) { const p = at(i / 240, b1), q = at((i + 1.2) / 240, b1), k = Math.pow(Math.abs(Math.cos(p[2] - .75)), 3); x.strokeStyle = css(mix([70, 72, 80], [238, 241, 248], k), .95); x.lineWidth = W * .0045; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); }
      lijn(b0 - W * .002, W * .022, [4, 4, 6], 1); x.save(); x.shadowColor = css(c1); x.shadowBlur = W * .03; lijn(b0, W * .009, mix(c1, WHITE, .25), 1); lijn(b0, W * .009, mix(c1, WHITE, .4), 1); x.shadowColor = css(c2); x.lineCap = 'round'; for (const t of [.115, .615]) { x.strokeStyle = css(mix(c2, WHITE, .25)); x.lineWidth = W * .011; x.beginPath(); for (let i = 0; i <= 40; i++) { const q = at(t + i / 40 * .1, b0); x[i ? 'lineTo' : 'moveTo'](q[0], q[1]); } x.stroke(); } x.restore(); return;
    }
    if (kind === 'water') {   // golven die om de foto heen slaan, met schuim en druppels
      pix(x, 0, 0, W, H, 1, (a, b, o) => {
        const d = sd(a, b); if (d < -W * .018) return; const g = Math.atan2(b - Y, a - X), e = d / (W * .13), laag = .5 + .5 * Math.sin(g * 9 + N.f(a / W * 5, b / W * 5, 3) * 5 + e * 2.2), rnd = .3 + .4 * laag + .32 * (clamp((b - Y) / h * .5 + .5)), v = rnd - Math.max(0, e); if (v <= 0) return;
        const w = N.f(a / W * 8 + e * 2, b / W * 14, 4), streep = ss(.52, .6, .5 + .5 * Math.sin(e * 15 - g * 9 + w * 7)), schuim = 1 - ss(.015, .1 + w * .09, v); put(o, mix(mix(mix(c1, BLACK, .3), c1, clamp(e * 1.6 + w * .5)), mix(c2, WHITE, .3), Math.max(streep * .5, schuim * .95)), ss(0, .02, v) * ss(-W * .018, W * .002, d) * .97);
      });
      for (let i = 0; i < 70; i++) { const q = at(R(), W * (.06 + Math.pow(R(), 1.6) * .085)), s = W * (.002 + R() * .006); x.fillStyle = css(mix(c2, WHITE, .4 + R() * .5), .85); x.beginPath(); x.ellipse(q[0], q[1], s * .8, s, 0, 0, TAU); x.fill(); x.fillStyle = css(WHITE, .9); x.beginPath(); x.arc(q[0] - s * .25, q[1] - s * .3, s * .28, 0, TAU); x.fill(); }
      return;
    }
    if (kind === 'wolken') {
      const tuf = []; for (let i = 0; i < 110; i++) { const t = R(), dik = .45 + .55 * Math.pow(.5 + .5 * Math.sin(t * TAU * 5 + 1), 1.2); tuf.push([t, W * (.012 + R() * .045 * dik), W * (.022 + R() * .034) * (.55 + dik * .6)]); }
      for (const [dx, k] of [[W * .008, 0], [0, 1]]) for (const [t, o2, s] of tuf) { const q = at(t, o2), g = x.createRadialGradient(q[0] - s * .25, q[1] - s * .45 + dx, s * .1, q[0], q[1] + dx, s); g.addColorStop(0, css(k ? c1 : mix(c2, BLACK, .22))); g.addColorStop(.62, css(k ? mix(c1, c2, .35) : mix(c2, BLACK, .25), k ? .95 : .7)); g.addColorStop(1, css(c2, 0)); x.fillStyle = g; x.beginPath(); x.arc(q[0], q[1] + dx, s, 0, TAU); x.fill(); }
      return;
    }
    if (kind === 'sterren') {   // een baan van sterrenstof met heldere sterren erin
      x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 46; i++) { const q = at(i / 46, W * (.02 + Math.sin(i / 46 * TAU * 3) * .012)); halo(x, q[0], q[1], W * .07, i % 3 ? c2 : c1, .16); }
      for (let i = 0; i < 520; i++) { const t = R(), q = at(t, W * (.022 + (R() + R() + R() - 1.5) * .06 + Math.sin(t * TAU * 3) * .012)), s = W * (.0009 + Math.pow(R(), 5) * .0035); x.fillStyle = css(mix(R() < .5 ? c1 : c2, WHITE, .5), .35 + R() * .6); x.beginPath(); x.arc(q[0], q[1], s, 0, TAU); x.fill(); }
      x.globalCompositeOperation = 'source-over'; lijn((t) => W * (.022 + Math.sin(t * TAU * 3) * .012), W * .0035, mix(c1, WHITE, .4), .75);
      for (let i = 0; i < 13; i++) { const t = (i + R() * .7) / 13, q = at(t, W * (.02 + (R() - .3) * .05)), s = W * (.014 + Math.pow(R(), 2) * .032); halo(x, q[0], q[1], s * 2.2, c1, .5); x.save(); x.translate(q[0], q[1]); x.rotate((R() - .5) * .5); const g = x.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, css(WHITE)); g.addColorStop(.5, css(mix(c1, WHITE, .45))); g.addColorStop(1, css(c1)); x.fillStyle = g; x.beginPath(); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU - Math.PI / 2, l = j % 2 ? s * .2 : s; x[j ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l); } x.closePath(); x.fill(); x.restore(); }
      return;
    }
    if (kind === 'bliksem') {
      const vonk = (t0, t1, amp, m) => { const p = []; let o2 = 0; for (let i = 0; i <= m; i++) { o2 = o2 * .55 + (R() - .5) * amp; p.push(at(t0 + (t1 - t0) * i / m, W * .012 + o2)); } return p; }, paden = [[vonk(0, 1, W * .034, 130), 1], [vonk(.4, 1.4, W * .05, 100), .55]];
      for (let i = 0; i < 26; i++) { const t = R(), q = at(t, W * .015), l = W * (.03 + R() * .1), g = q[2] + (R() - .5) * 1.7, p = [[q[0], q[1]]]; for (let j = 1; j <= 5; j++) p.push([q[0] + Math.cos(g) * l * j / 5 + (R() - .5) * l * .3, q[1] + Math.sin(g) * l * j / 5 + (R() - .5) * l * .3]); paden.push([p, .7]); }
      x.lineJoin = x.lineCap = 'round'; x.globalCompositeOperation = 'lighter'; for (const [w, a, c] of [[.034, .1, c2], [.016, .26, c2], [.0065, .8, mix(c1, c2, .4)], [.0028, 1, mix(c1, WHITE, .7)]]) for (const [p, k] of paden) { x.strokeStyle = css(c, a * (k < 1 ? .8 : 1)); x.lineWidth = Math.max(.6, W * w * (.5 + k * .5)); x.beginPath(); p.forEach(([a2, b], i) => i ? x.lineTo(a2, b) : x.moveTo(a2, b)); x.stroke(); }
      return;
    }
    if (kind === 'goud') {   // een gegoten lijst met krullen op de hoeken
      const lood = (off, w) => { for (let i = 0; i < 10; i++) { const t = i / 9, z = Math.sin(t * Math.PI); lijn(off + (t - .5) * w, w / 7, t < .5 ? mix(mix(c1, BLACK, .45), mix(c2, WHITE, .35), z) : mix(mix(c1, BLACK, .6), c1, z), 1); } };
      lood(W * .012, W * .026); lood(W * .04, W * .01); for (let i = 0; i < 84; i++) { const q = at(i / 84, W * .0275), s = W * .0055, g = x.createRadialGradient(q[0] - s * .4, q[1] - s * .4, 0, q[0], q[1], s); g.addColorStop(0, css(mix(c2, WHITE, .5))); g.addColorStop(.5, css(c1)); g.addColorStop(1, css(mix(c1, BLACK, .55))); x.fillStyle = g; x.beginPath(); x.arc(q[0], q[1], s, 0, TAU); x.fill(); }
      const krul = (S2, k) => { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, g = t * 4.6, l = S2 * (1 - t * .86) * .34; p.push([k * (S2 * .62 - Math.cos(g) * l), -S2 * .2 - Math.sin(g) * l * .8 + (1 - t) * S2 * .2]); } return p; };
      for (let c = 0; c < 4; c++) for (const mid of [0, 1]) {   // hoek en midden van elke zijde
        const a = c * Math.PI / 2 + (mid ? 0 : Math.PI / 4), o2 = mid ? h + W * .036 : (h - rc) * Math.SQRT2 + rc + W * .036, S2 = W * (mid ? .062 : .1); x.save(); x.translate(X, Y); x.rotate(a); x.translate(0, -o2); x.lineCap = 'round';
        for (const [w, cl, dy] of [[.17, mix(c1, BLACK, .6), .03], [.12, c1, 0], [.045, mix(c2, WHITE, .3), -.025]]) { x.strokeStyle = css(cl); x.lineWidth = S2 * w; for (const k of [-1, 1]) { x.beginPath(); krul(S2, k).forEach(([p, q], i) => x[i ? 'lineTo' : 'moveTo'](p, q + dy * S2)); x.stroke(); } }
        for (const g of [-.62, 0, .62]) { x.save(); x.rotate(g); leaf(x, 0, -S2 * .32, S2 * (g ? .28 : .36), 0, mix(c1, c2, g ? .1 : .4)); x.restore(); } halo(x, 0, -S2 * .1, S2 * .3, WHITE, .5); x.restore();
      }
      return;
    }
    if (kind === 'doorns') {   // gedraaide ranken met doorns en een enkele roos
      for (let k = 0; k < 3; k++) { const ph = k * 2.1, off = (t) => W * (.014 + Math.sin(t * TAU * 7 + ph) * .017), kl = mix(c1, WHITE, .05 + k * .07); lijn(off, W * .0135, mix(kl, BLACK, .55), 1); lijn((t) => off(t) + W * .0015, W * .009, kl, 1); lijn((t) => off(t) + W * .0035, W * .002, mix(kl, WHITE, .4), .6); for (let i = 0; i < 34; i++) { const t = (i + R() * .6) / 34, uit = R() < .8 ? 1 : -1, q = at(t, off(t)), g = q[2] + (uit < 0 ? Math.PI : 0) + (R() - .5) * .9, l = W * (.016 + R() * .02) * (uit < 0 ? .5 : 1), b = W * .006; x.fillStyle = css(mix(kl, c2, R() * .4)); x.beginPath(); x.moveTo(q[0] - Math.sin(g) * b, q[1] + Math.cos(g) * b); x.quadraticCurveTo(q[0] + Math.cos(g) * l * .4, q[1] + Math.sin(g) * l * .4, q[0] + Math.cos(g + .2) * l, q[1] + Math.sin(g + .2) * l); x.quadraticCurveTo(q[0] + Math.cos(g) * l * .3, q[1] + Math.sin(g) * l * .3, q[0] + Math.sin(g) * b, q[1] - Math.cos(g) * b); x.fill(); } }
      for (const [t, s] of [[.87, .062], [.93, .042], [.8, .036], [.36, .046], [.42, .03]]) { const q = at(t, W * .02), r = W * s; halo(x, q[0], q[1], r * 1.5, BLACK, .35); for (const g of [.6, 2.6, 4.6]) leaf(x, q[0] + Math.cos(g) * r * .95, q[1] + Math.sin(g) * r * .95, r * .5, g + Math.PI / 2, mix(c1, [70, 110, 70], .5)); for (let l = 0; l < 5; l++) { const rr = r * (1 - l * .19), m = 7 - l; for (let i = 0; i < m; i++) { const g = i / m * TAU + l * .7, a = q[0] + Math.cos(g) * rr * .42, b = q[1] + Math.sin(g) * rr * .42, gr = x.createRadialGradient(q[0], q[1], 0, q[0], q[1], rr); gr.addColorStop(0, css(mix(c2, BLACK, .55))); gr.addColorStop(.75, css(c2)); gr.addColorStop(1, css(mix(c2, WHITE, .3))); x.fillStyle = gr; x.beginPath(); x.ellipse(a, b, rr * .55, rr * .47, g, 0, TAU); x.fill(); } } }
      return;
    }
    for (let k = 0; k < 2; k++) { x.strokeStyle = css(mix(kind === 'bladeren' ? c2 : mix(c2, BLACK, .35), WHITE, k * .15)); x.lineWidth = W * (.011 - k * .004); x.beginPath(); for (let i = 0; i <= 200; i++) { const q = at(i / 200, W * .012 + Math.sin(i / 200 * TAU * 11 + k * 2.4) * W * .011); x[i ? 'lineTo' : 'moveTo'](q[0], q[1]); } x.stroke(); }
    const items = []; for (let i = 0; i < 130 + n * 120; i++) { const t = R(), dens = .22 + .78 * Math.pow(.5 + .5 * Math.cos((t - .82) * TAU), 1.4); if (R() < dens) items.push([t, dens]); }   // het volst linksonder, luchtiger naar de andere kant
    for (const pass of [0, 1]) for (const [t, dens] of items) {
      const lf = kind === 'bladeren' || R() < .5; if (lf !== !pass) continue; const q = at(t, W * .014 + (R() - .4) * W * .05), s = W * (.013 + R() * .016) * (.7 + dens * .5);
      if (lf) leaf(x, q[0], q[1], s * 1.6, q[2] + Math.PI / 2 + (R() - .5) * 2, mix(kind === 'bladeren' ? c1 : c2, R() < .5 ? BLACK : WHITE, R() * .28)); else flower(x, q[0], q[1], s * 1.25, R() * TAU, mix(c1, WHITE, R() * .5), mix(c1, BLACK, .3), R);
    }
  }
};
let BAAR = false, DICHT = 1;   // DICHT: op een smalle strook (AI) valt er meer sneeuw, regen en blad, en zijn vormpjes en aders kleiner
// een heuveltop in silhouet met de top bij X, y; vult alles eronder
/* pb296: vliegtuigen, echt geschilderd in plaats van een platte vorm. Tekenruimte: 100 eenheden lang, neus rechts, licht van boven. c1 schaduw, c2 licht */
function plane(x, kind, X, Y, s, c1, c2, R, bare) {
  const L = s * (bare ? .98 : 1.34) / 100, sat = Math.max(...c2) - Math.min(...c2) > 34, acc = sat ? mix(c2, [214, 74, 40], .55) : mix(c1, [196, 70, 52], .62), wit = mix(WHITE, c2, .22), mid = mix(wit, c1, .34), don = mix(c1, c2, .2), diep = mix(c1, BLACK, .25);
  const P = (d) => new Path2D(d), lin = (a, b, c, d, st) => { const g = x.createLinearGradient(a, b, c, d); st.forEach(([t, k, o]) => g.addColorStop(t, css(k, o ?? 1))); return g; };
  const vul = (d, f, rand) => { const p = P(d); x.fillStyle = f; x.fill(p); if (rand) { x.strokeStyle = rand; x.lineWidth = .28; x.stroke(p); } }, lijn = (d, k, w, o) => { x.strokeStyle = css(k, o); x.lineWidth = w; x.stroke(P(d)); };
  const damp = (a, b, len, w0, w1, o) => { for (let i = 0; i < 150; i++) { const t = Math.pow(i / 150, 1.15), r = w0 + (w1 - w0) * t; halo(x, a - len * t, b + (R() - .5) * r * .8, r * (1 + R() * .5), mix(c2, WHITE, .72), o * Math.pow(1 - t, 1.3) * (.6 + R() * .5)); } };
  x.save(); x.translate(X, Y); x.rotate(bare ? -.42 : kind === 'dubbeldekker' ? -.13 : -.25); x.scale(L, L); x.lineJoin = x.lineCap = 'round';
  const romp = [[0, wit], [.2, mix(wit, WHITE, .4)], [.42, mid], [.68, mix(mid, don, .62)], [.88, don], [1, mix(don, c2, .3)]];
  if (kind === 'straaljager') {
    const g1 = mix(mid, don, .3), g2 = mix(don, mid, .25);
    if (!bare) { damp(-27, 17, 90, .5, 3, .28); halo(x, -52, -.4, 15, [255, 168, 84], .55); }
    x.fillStyle = lin(-46, 0, -72, 0, [[0, [255, 246, 214], .95], [.3, [255, 186, 96], .8], [1, [232, 96, 48], 0]]); x.fill(P('M-45 -2.6 C-54 -3.2 -62 -1.6 -73 -.3 C-62 1.2 -54 2.4 -45 1.9 Z'));
    vul('M4 -3.6 L-17 -12 L-23 -12 L-20 -3.4 Z', lin(0, -12, 0, -3, [[0, mix(g1, c2, .3)], [1, g2]]));   // verre vleugel
    vul('M-29 -3 L-41 -7.6 L-46 -7.4 L-42 -2.6 Z', css(g2));
    vul('M-13 -4.6 C-20 -9 -28 -17 -33 -21.5 L-41 -21.5 C-41 -15 -40 -9 -39.5 -3.4 Z', lin(-14, -6, -42, -14, [[0, mix(wit, g1, .3)], [1, g2]]), css(diep, .5)); vul('M-33 -21.5 L-41 -21.5 L-40.8 -17.6 L-29.6 -18 Z', css(acc));
    vul('M-46 -2.7 C-38 -4.6 -26 -5.2 -14 -5.2 C-2 -5.4 8 -5.6 16 -5 C30 -4.2 42 -1.8 55 1.4 C44 3 34 3.8 24 4 L18 4.4 C17 6.6 13 7 9 7 C-6 7 -24 5 -46 2.1 Z', lin(0, -6, 0, 7, romp.map(([t, k]) => [t, mix(k, don, .24)])), css(diep, .45));
    vul('M18.6 4.2 C18 6.4 14 7 9 7 L10.6 3.7 Z', css(diep)); vul('M-46 -2.7 L-40 -3.7 L-40 2.8 L-46 2.1 Z', lin(0, -4, 0, 3, [[0, mix(don, c2, .3)], [1, diep]]));
    vul('M12.5 -5 C16 -9.6 22 -10.8 28 -8.6 C32 -7 35.6 -4.6 38.4 -2.4 C30 -4 20 -5 12.5 -5 Z', lin(14, -10, 32, -3, [[0, mix([150, 196, 220], WHITE, .55)], [.35, mix([70, 110, 140], c1, .35)], [1, mix([28, 44, 62], c1, .5)]]), css(diep, .7)); lijn('M22 -9.8 C22.6 -8 22.6 -6.4 22 -4.9', diep, .6, .8); lijn('M16 -8 C19 -9.7 22 -10 25 -9.2', WHITE, .5, .75);
    vul('M14 1.4 L-14 16.6 L-24 17.6 L-25 15.8 C-24 10 -23 5 -23.5 2 Z', lin(6, 2, -20, 18, [[0, mix(wit, g1, .25)], [.55, g1], [1, g2]]), css(diep, .5)); lijn('M-19.5 2.6 L-20.4 16.6 M-8 13 L-22.4 14.4', diep, .3, .5); vul('M-10 17.2 L-29 18.2 L-29 19 L-11 18.4 Z', css(mix(wit, g1, .3)));
    vul('M-28 .8 L-42 8 L-49 8.4 L-44 .8 Z', lin(-28, 1, -46, 9, [[0, g1], [1, g2]]), css(diep, .5));
    lijn('M-10 -4.8 L-10 -1 M2 -5 L2 3 M30 -3.2 L30 3.4 M42 -1.2 L42 2.4', diep, .25, .45); lijn('M-40 -3.4 C-20 -4.9 0 -5 14 -4.7', WHITE, .4, .7); x.fillStyle = css(acc); x.beginPath(); x.arc(-3, 9.2, 1.7, 0, TAU); x.fill(); x.fillStyle = css(wit); x.beginPath(); x.arc(-3, 9.2, .8, 0, TAU); x.fill();
  } else if (kind === 'dubbeldekker') {
    const rood = mix(acc, [186, 48, 36], .45), licht = mix(rood, mix(WHITE, c2, .4), .42), sch = mix(rood, c1, .62), room = mix([244, 226, 190], c2, .25), hout = mix([112, 70, 38], c1, .3), vl = (a, b, c, d) => lin(a, b, c, d, [[0, licht], [.5, rood], [1, sch]]);
    vul('M25 -17 L9 -17 L17 -27 L31 -27 Z', lin(0, -27, 0, -17, [[0, mix(rood, licht, .4)], [1, sch]])); vul('M19 5 L4 5 L15 -1 L27 -1 Z', css(sch)); lijn('M27.5 -26 L24 -2 M17 -26 L13 -2', hout, .8, .8);
    vul('M-39 -2.6 C-43 -9 -47 -15.5 -51.5 -15.5 C-56 -15 -55.5 -6 -52 -.6 Z', vl(-40, -14, -54, 0), css(diep, .5)); lijn('M-47.4 -13.8 C-47.4 -9 -47 -5 -46.4 -2', diep, .35, .6);
    vul('M-51 -1.6 C-34 -5 -10 -7.2 8 -7.6 L30 -7.8 C36 -7.6 38.4 -4.6 38.4 -.6 C38.4 4.2 35.6 7.2 30 7.2 L8 6.6 C-14 5.4 -36 2.8 -51 .8 Z', lin(0, -8, 0, 7.4, [[0, licht], [.3, rood], [.75, sch], [1, mix(sch, c2, .2)]]), css(diep, .5));
    vul('M28 -7.8 C35.6 -8 38.6 -5 38.6 -.4 C38.6 4.6 35.6 7.4 28 7.2 C29.6 2 29.6 -3 28 -7.8 Z', lin(0, -8, 0, 8, [[0, WHITE], [.3, mix(mid, WHITE, .2)], [.75, don], [1, mid]]), css(diep, .5)); vul('M-14 -6.4 C-12 -9 -6 -9.4 -1 -7.4 Z', css(diep)); vul('M-3 -7.5 L1 -11.4 L3 -7.7 Z', css(mix([170, 210, 225], WHITE, .4), .65)); x.fillStyle = css(hout); x.beginPath(); x.arc(-8.4, -10.4, 2.5, 0, TAU); x.fill(); lijn('M-9.8 -8.6 C-14 -9.6 -17 -8.4 -21 -10.2', room, 1.1, .95); x.fillStyle = css(mix([170, 210, 225], WHITE, .5)); x.beginPath(); x.arc(-6.7, -10.7, .9, 0, TAU); x.fill();
    lijn('M18 7 L15 14.5 M24 7 L23 14.5', hout, 1, 1); for (const [a, b, r] of [[22, 16, 4], [15, 17.4, 4.3]]) { x.fillStyle = css(mix(BLACK, c1, .5)); x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); x.fillStyle = css(room); x.beginPath(); x.arc(a, b, r * .52, 0, TAU); x.fill(); }
    vul('M-36 -.6 L-47 5.6 L-55 5.4 C-55.6 3 -53 .4 -50 -.6 Z', vl(-38, 0, -54, 6), css(diep, .5));
    vul('M21 3.6 L4 3.6 C-2 8 -10 14 -14 18.6 C-14.6 20.6 -12.6 21 -10 21 L3 21 C6 21 7 20 9 17.6 Z', lin(16, 3, -6, 21, [[0, licht], [.55, rood], [1, sch]]), css(diep, .55)); lijn('M9.6 -13.6 L-1.4 19 M-2 -7 L-9.8 18.6 M9.6 -10 L-8.6 17.4', hout, .8, .95);
    vul('M25.6 -17.6 L9 -17.6 C3 -14 -4 -8 -8.6 -3.6 C-9.4 -1.6 -7.4 -1.2 -5 -1.2 L8.6 -1.2 C11.6 -1.2 12.8 -2.2 14.6 -4.6 Z', lin(20, -18, 0, -1, [[0, mix(licht, WHITE, .25)], [.5, rood], [1, mix(rood, sch, .6)]]), css(diep, .55)); lijn('M21 -16.6 L4 -2 M16 -16.8 L-1 -2.2', diep, .25, .4); for (const [k, r] of [[room, 4], [mix([36, 66, 110], c1, .3), 2.8], [room, 1.5]]) { x.fillStyle = css(k); x.beginPath(); x.ellipse(1.6, -5.4, r * 1.15, r * .56, -.62, 0, TAU); x.fill(); }
    lijn('M-44 -2.2 C-26 -5 -8 -6.6 6 -7', WHITE, .4, .55); x.fillStyle = css(mix(c2, WHITE, .4), .22); x.beginPath(); x.ellipse(41, -.4, 2.6, 18, 0, 0, TAU); x.fill(); vul('M40.4 -.4 C39 -7 39.6 -14 41 -17.6 C42.8 -13 42.6 -6 41.6 -.4 C43 6 42.4 13 41 17 C39.4 12 39.4 6 40.4 -.4 Z', css(hout, .75)); vul('M38 -2.4 C41.6 -2.2 43.8 -1.2 44 -.4 C43.8 .6 41.6 1.6 38 1.8 Z', css(mix(mid, WHITE, .3)));
  } else {
    if (!bare) { damp(-8, 13.4, 118, .9, 5.4, .34); damp(4, 5, 124, .7, 4.2, .18); }
    vul('M13 -3 C4 -8 -8 -14 -18 -17.6 L-22.6 -17.8 C-20 -13 -13 -7 -9 -3 Z', lin(6, -4, -20, -17, [[0, mix(don, mid, .5)], [1, mix(mid, c2, .4)]]));   // verre vleugel
    vul('M-37 -3 L-49.4 -8.8 L-53 -8.8 L-47 -2.6 Z', css(mix(don, mid, .4)));
    vul('M-27 -4.8 C-33 -7 -38 -14 -42.4 -21.6 C-43 -22.6 -44 -22.8 -45 -22.8 L-50.6 -22.8 C-51.4 -22.8 -51.6 -22.2 -51.4 -21.4 L-46.4 -3.4 Z', lin(-34, -10, -52, -14, [[0, mix(acc, WHITE, .3)], [.45, acc], [1, mix(acc, c1, .5)]]), css(diep, .4)); lijn('M-47.8 -21.6 L-43.4 -5.2', diep, .3, .5); vul('M-39.6 -17 L-49.9 -17 L-49.2 -14.4 L-37.8 -14.4 Z', css(mix(wit, acc, .12), .9));
    const huid = 'M-51.6 -3.4 C-45 -4.9 -36 -5.5 -26 -5.6 L33 -5.6 C41.4 -5.6 47 -2.9 50.2 .7 C51 1.8 50 3 47 3.9 C43 5.2 38.6 5.6 33 5.6 L-17 5.6 C-30 5.4 -42 .8 -51.6 -1.6 Z'; vul(huid, lin(0, -5.8, 0, 5.8, romp), css(diep, .35));
    x.save(); x.clip(P(huid)); vul('M-60 1.9 L10 2.5 C26 2.6 40 3 54 1 L54 9 L-60 9 Z', lin(0, 2, 0, 6, [[0, acc, .92], [1, mix(acc, c1, .6), .95]])); lijn('M-60 1.4 L10 2 C26 2.1 40 2.5 54 .6', mix(acc, WHITE, .5), .35, .9); x.restore();
    const ruit = sat ? [255, 226, 160] : mix([255, 226, 160], c2, .3); for (let a = -33; a < 38; a += 2.05) { if (Math.abs(a - 1) < 1.2 || Math.abs(a + 27.5) < 1) continue; x.fillStyle = css(diep, .85); x.beginPath(); x.ellipse(a, -1.35, .62, .92, 0, 0, TAU); x.fill(); if (R() < .72) { x.fillStyle = css(ruit, .95); x.beginPath(); x.ellipse(a + .06, -1.25, .42, .68, 0, 0, TAU); x.fill(); } }
    for (const a of [39.6, 1, -27.6]) lijn(`M${a - .9} -3.1 L${a + .9} -3.1 L${a + .9} 1.2 L${a - .9} 1.2 Z`, diep, .22, .6);
    vul('M42.2 -2.7 L45 -2.3 C46.4 -1.5 47.4 -.7 48.2 .1 L43.4 -.2 Z', css(mix(diep, [40, 70, 96], .4)), css(wit, .5)); lijn('M44.8 -2.2 L45.6 -.2', wit, .3, .8); lijn('M43 -2.2 L44.4 -2', WHITE, .3, .7);
    lijn('M-44 -4.5 C-36 -5.1 -28 -5.1 -20 -5.1 L32 -5.1 C38 -5 42 -4 45 -2.9', WHITE, .5, .9);
    const motor = (a, b, k) => { x.save(); x.translate(a, b); x.scale(k, k); vul('M7 -2.7 C2 -3.4 -4 -3 -8.4 -1.1 L-8.4 1 C-4 2.8 2 3.3 7 2.7 Z', lin(0, -3.2, 0, 3.2, romp), css(diep, .5)); vul('M-8.4 -1.1 L-11 -.5 L-11 .5 L-8.4 1 Z', css(diep)); x.fillStyle = css(mix(wit, WHITE, .4)); x.beginPath(); x.ellipse(7, 0, 1.05, 2.85, 0, 0, TAU); x.fill(); x.fillStyle = css(mix(diep, BLACK, .4)); x.beginPath(); x.ellipse(7.15, 0, .72, 2.25, 0, 0, TAU); x.fill(); lijn('M3 -3 L3 3', acc, .8, .85); x.restore(); };
    motor(17, 7.2, .72);
    vul('M13.6 2.7 C6 5.6 -9 15 -22.4 24.2 L-29.6 25.6 C-30.6 25.7 -30.8 25 -30.2 24.2 C-25 17.6 -17 9.6 -12.4 3.8 C-6 2.4 6 2.2 13.6 2.7 Z', lin(8, 2, -20, 25, [[0, mix(wit, WHITE, .3)], [.3, mid], [1, mix(mid, don, .55)]]), css(diep, .45));   // vleugel dichtbij
    lijn('M-12 5.4 C-6 4.6 2 4.4 8 4.6 M-26.6 22.4 L-8.6 7 M-13.8 7 L-10 8.2 M-21 14.6 L-17.4 14.8', diep, .28, .5); lijn('M12.6 3 C4 6.6 -10 15.6 -22.4 24', WHITE, .55, .95); vul('M-22.6 24.2 L-29.6 25.6 L-33.6 19.4 L-30.4 19.6 Z', lin(-24, 24, -34, 20, [[0, acc], [1, mix(acc, WHITE, .25)]]), css(diep, .4));
    motor(-1, 13.6, 1.02); vul('M-1.4 11 L-5.6 10.4 L-9.6 13 L-4 12.4 Z', css(mix(mid, don, .5)));
    vul('M-36.6 -1.9 C-42 .4 -47 3.4 -51.6 5.4 L-56 5.9 C-54 2.6 -51 .2 -48 -2 Z', lin(-37, -2, -54, 6, [[0, wit], [1, mix(mid, don, .4)]]), css(diep, .45));
    if (!bare) { halo(x, -26.5, 24.8, 3.4, [255, 92, 70], .9); halo(x, -51, -22.6, 2.6, WHITE, .8); halo(x, 47, 2.6, 4.5, [255, 246, 220], .75); }
  }
  x.restore();
}
// een formule 1-auto van opzij: wielen op Y, 100 eenheden lang, neus rechts
function racer(x, X, Y, s, c1, c2, bare) {
  const L = s * (bare ? .98 : 1.28) / 100, sat = Math.max(...c2) - Math.min(...c2) > 34, lak = sat ? mix(c2, [206, 44, 34], .68) : mix(c1, [200, 48, 42], .72), licht = mix(lak, mix(WHITE, c2, .4), .5), sch = mix(lak, c1, .66), diep = mix(c1, BLACK, .45), wit = mix(WHITE, c2, .25), P = (d) => new Path2D(d);
  const vul = (d, f, r) => { const p = P(d); x.fillStyle = f; x.fill(p); if (r) { x.strokeStyle = css(diep, .55); x.lineWidth = .3; x.stroke(p); } }, lijn = (d, k, w, o = 1) => { x.strokeStyle = css(k, o); x.lineWidth = w; x.stroke(P(d)); }, vg = (a, b, st) => { const g = x.createLinearGradient(0, a, 0, b); st.forEach(([t, k]) => g.addColorStop(t, css(k))); return g; };
  x.save(); x.translate(X, bare ? Y + s * .13 : Y); x.scale(L, L); x.lineJoin = x.lineCap = 'round';
  const sg = x.createRadialGradient(0, 0, 0, 0, 0, 50); sg.addColorStop(0, css(BLACK, .55)); sg.addColorStop(1, css(BLACK, 0)); x.save(); x.scale(1, .06); x.fillStyle = sg; x.fillRect(-52, -52, 104, 104); x.restore();
  const wiel = (a, r, ver) => { const g = x.createLinearGradient(a, -2 * r, a, 0); g.addColorStop(0, css(mix(diep, c2, ver ? .12 : .34))); g.addColorStop(.3, css(mix(diep, [30, 30, 34], .6))); g.addColorStop(1, css(mix(diep, BLACK, .5))); x.fillStyle = g; x.beginPath(); x.arc(a, -r, r, 0, TAU); x.fill(); if (ver) return; x.strokeStyle = css(mix([236, 190, 60], c2, .2), .9); x.lineWidth = .55; x.beginPath(); x.arc(a, -r, r * .77, 0, TAU); x.stroke(); const h2 = x.createLinearGradient(a - r * .5, -1.6 * r, a + r * .5, -.4 * r); h2.addColorStop(0, css(mix(wit, c1, .2))); h2.addColorStop(1, css(mix(diep, c2, .2))); x.fillStyle = h2; x.beginPath(); x.arc(a, -r, r * .58, 0, TAU); x.fill(); x.strokeStyle = css(diep, .85); x.lineWidth = .7; for (let i = 0; i < 9; i++) { const q = i * TAU / 9 + .2; x.beginPath(); x.moveTo(a + Math.cos(q) * r * .14, -r + Math.sin(q) * r * .14); x.lineTo(a + Math.cos(q) * r * .54, -r + Math.sin(q) * r * .54); x.stroke(); } x.fillStyle = css(wit); x.beginPath(); x.arc(a, -r, r * .13, 0, TAU); x.fill(); };
  wiel(-26.5, 8.2, 1); wiel(33.5, 7.8, 1);
  vul('M-47 -19.4 L-46 -4.4 L-41 -4.4 L-38.8 -8 L-37 -19.4 Z', vg(-20, -4, [[0, mix(diep, lak, .3)], [1, diep]]), 1); vul('M-50.4 -22.2 L-36 -20.6 L-35.6 -18.4 L-50.4 -19.4 Z', vg(-22, -18, [[0, licht], [1, sch]]), 1);
  vul('M-43 -3 L30 -2.2 L33 -1.4 L-42 -1.4 Z', css(diep));
  vul('M-44 -7.6 C-36 -11 -28 -13.6 -19 -17.2 C-16 -18.8 -13.4 -20.4 -10.8 -20.4 C-8.4 -20.4 -8 -17.4 -7.6 -14.6 L-1.4 -12.4 L9 -12 C12 -12 15 -11.6 18 -11 C30 -9.2 42 -6.6 49 -4 C50.6 -3.2 50.4 -2.4 48.6 -2.2 L34 -2.4 L20 -2.6 L-42 -2.6 Z', vg(-20, -2, [[0, licht], [.42, lak], [.8, sch], [1, mix(sch, BLACK, .3)]]), 1);
  vul('M-15 -9.6 C-10 -11.6 0 -11.6 7.6 -10.4 C11 -9.6 12 -7.4 11 -5 L8 -2.6 L-22 -2.6 C-20 -6 -18 -8.4 -15 -9.6 Z', vg(-12, -2, [[0, mix(licht, WHITE, .2)], [.4, lak], [1, sch]]), 1); vul('M8.4 -9.8 C11.4 -9 12 -7.2 11 -5 L9 -4.4 C10 -6.4 10 -8.2 8.4 -9.8 Z', css(diep));
  vul('M-16 -5.8 L9.6 -6.6 L8.8 -4.6 L-18 -4 Z', css(wit, .92)); vul('M-7.6 -14.6 L-1.4 -12.4 L9 -12 L7 -11 L-6.6 -11.4 Z', css(diep)); vul('M-10.6 -20.2 C-8.6 -20 -8.2 -17.6 -7.8 -15.6 L-9.8 -15.6 Z', css(diep));
  const hg = x.createRadialGradient(.4, -16.4, .3, 1, -15, 4); hg.addColorStop(0, css(WHITE)); hg.addColorStop(.5, css(wit)); hg.addColorStop(1, css(mix(wit, c1, .5))); x.fillStyle = hg; x.beginPath(); x.arc(1, -14.8, 3.3, 0, TAU); x.fill(); vul('M1.4 -16.3 L4.2 -15.8 L4 -14 L1.6 -14 Z', css(diep)); lijn('M-1.8 -15.8 C0 -17.6 2 -17.6 3.4 -16.8', lak, .7);
  lijn('M-6.6 -14 C-3 -18.4 4 -18.6 7.6 -15.4 L10.6 -12', diep, 1.05); lijn('M-6 -14.6 C-2.6 -18.7 4 -18.9 7.6 -15.8', wit, .28, .8);
  lijn('M18 -9.6 L30 -8 M18 -6.6 L30 -5.6 M-24 -9 L-31 -9', diep, .8, .95); vul('M38 -3.4 L51 -2.6 L51.6 -1 L38 -1 Z', vg(-4, -1, [[0, licht], [1, sch]]), 1); vul('M39.6 -6.6 L41.4 -6.4 L42 -1 L38.4 -1 Z', css(lak), 1);
  lijn('M-40 -9.6 C-32 -12.6 -24 -15.4 -17 -18.4 M14 -11.4 C26 -9.8 38 -7.2 47 -4.2', WHITE, .5, .75); lijn('M-46 -20.7 L-37 -19.7', WHITE, .4, .7);
  wiel(-30.5, 9.1); wiel(30, 8.6); x.restore();
}
const PLANES = { vliegtuig: 1, straaljager: 1, dubbeldekker: 1 };
// pb298: echte types (a320, b737, concorde, cessna…) uit js/aiplanes.js; "vliegtuig" zonder type wordt een van de bekende
let PL = null; const isPlane = (k) => k === 'vliegtuig' || /^([abe]\d{3}[a-z0-9]*|md80|crj|atr|concorde|cessna)$/.test(k || '');
function airliner(x, kind, X, Y, s, c1, c2, R, bare) {
  const type = PL.typeOf(kind, Math.floor(R() * 97)), sat = Math.max(...c2) - Math.min(...c2) > 34, acc = sat ? mix(c2, [206, 68, 42], .6) : mix(c1, [196, 66, 50], .7), klein = type === 'cessna' || type === 'atr';
  const CW = x.canvas.width, br = Math.min(s * (bare ? 1.04 : 1.62), CW * .94), rand = br / 2 + CW * (bare ? .03 : .035); X = clamp(X, rand, CW - rand);   // het hele toestel in beeld, de neus ook
  const q = mk(CW, x.canvas.height), y = q.getContext('2d'), r = PL.drawPlane(y, type, X, Y, br, { c1, c2, acc, helling: bare ? 24 : klein ? 7 : 11 }), L = r.p.L;
  if (!bare && !klein) for (const m of r.motor) { const o = r.pt([0, 0, 0]), e = r.pt([L, 0, 0]), dx = (e[0] - o[0]) / L, dy = (e[1] - o[1]) / L; for (let i = 0; i < 170; i++) { const t = Math.pow(i / 170, 1.15), a = L * (.12 + t * 2.6), w = r.br * (.006 + .034 * t); halo(x, m[0] + dx * a, m[1] + dy * a + (R() - .5) * w * .8, w * (1 + R() * .5), mix(c2, WHITE, .72), .2 * Math.min(1, t * 14) * Math.pow(1 - t, 1.3) * (.6 + R() * .5)); } }   // condensstrepen, precies langs de vliegrichting
  x.drawImage(q, 0, 0);
  for (const [n, d] of r.prop) { const b = d * n[2], a = b * Math.sin(r.hoek * Math.PI / 180); x.save(); x.translate(n[0], n[1]); x.rotate(-.1); x.fillStyle = css(mix(c2, WHITE, .5), .16); x.strokeStyle = css(mix(c1, WHITE, .3), .35); x.lineWidth = Math.max(.6, b * .025); x.beginPath(); x.ellipse(0, 0, a, b, 0, 0, TAU); x.fill(); x.stroke(); for (let i = 0; i < (type === 'atr' ? 6 : 2); i++) { const h = i * TAU / (type === 'atr' ? 6 : 2) + .5; x.strokeStyle = css(mix(c1, BLACK, .3), .6); x.lineWidth = Math.max(.8, b * .07); x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(h) * a, Math.sin(h) * b); x.stroke(); } x.restore(); }
}
// pb303: dj- en muziekapparatuur uit js/aidj.js. De server kiest de nieuwe soorten alleen als de app gear: 1 meestuurt
let ZEE = null; const isSchip = (k) => ['boot', 'roeiboot', 'zeilboot', 'motorboot', 'cruiseschip', 'onderzeeer'].includes(k);
const isZeedier = (k) => ['haai', 'walvis', 'dolfijn', 'schildpad', 'octopus'].includes(k);
let DJ = null; const isGear = (k) => ['djset', 'mixer', 'cdj', 'draaitafel', 'boxen', 'synth', 'drumpad', 'plaat', 'koptelefoon', 'microfoon', 'discobal'].includes(k);
// de set pas ophalen als een ontwerp hem nodig heeft; drawDecor zelf tekent meteen
let VL = null; const SIER = ['goudlijst', 'artdeco', 'kant', 'klimop', 'bloemen', 'touw', 'klinknagels', 'filigraan', 'lint', 'parels', 'keltisch', 'scheurpapier', 'ijspegels', 'stiksel', 'bamboe', 'ketting', 'drup', 'filmstrip'];
let KE = null; const KERST = ['kerstbal', 'kerstballen', 'kerstspar', 'zuurstok', 'kerstmuts', 'hulst', 'kerstkrans', 'kerstster', 'kerstbel', 'peperkoek', 'kerstsok', 'kerstkaars', 'pakje', 'pakjes', 'sneeuwman', 'santa', 'rendier', 'arrenslee', 'sneeuwbol'], isKerst = (k) => KERST.includes(k);
let VUUR = null, VO = null, PLK = null;
export async function ready(p) {
  if (p.brand && !VUUR) VUUR = await import('./aivuur.js?v=1.0.0');   // pb317
  if (p.id === 'plek') { if (!PLK) PLK = await import('./aiplek.js?v=1.4.2'); if (!VO) VO = await import('./aivorm.js?v=1.4.2'); return; }
  if (['stof', 'patroon', 'licht', 'sier'].includes(p.id) || (p.id === 'krans' && SIER.includes(p.kind))) { if (!VL) VL = await import('./aivlak.js?v=1.0.0'); return; }
  if (['kerstslinger', 'kerstgrond', 'bokeh'].includes(p.id) || isKerst(p.kind) || (p.id === 'krans' && p.kind === 'kerst')) { if (!KE) KE = await import('./aikerst.js?v=1.0.1'); return; }
  if (p.id === 'djpaneel' || (p.id === 'ding' && isGear(p.kind))) { if (!DJ) DJ = await import('./aidj.js?v=1.1.0'); return; }
  if (p.id === 'zeegang' || p.id === 'zeevis' || isSchip(p.kind) || isZeedier(p.kind)) { if (!ZEE) ZEE = await import('./aizee.js?v=1.0.0'); return; }
  if (p.id !== 'ding' && p.id !== 'figuur' && p.id !== 'bij') return; if (p.rots && !ZEE) ZEE = await import('./aizee.js?v=1.0.0');
  if (p.kind === 'eigen') {   // pb309: de AI tekende dit zelf (SVG, opgeschoond door de server); daarna krijgt het net als de andere figuren licht en volume
    let k = 5381; for (let i = 0; i < p.svg.length; i++) k = (k * 33 ^ p.svg.charCodeAt(i)) >>> 0; k = 'eigen-' + k + '-' + p.svg.length;
    if (!FIGS.has(k)) { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(p.svg); await im.decode();
      const n = 512, a = mk(n, n), x = a.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data; let x0 = n, x1 = -1, y0 = n, y1 = -1; for (let i = 3, q = 0; i < d.length; i += 4, q++) if (d[i] > 40) { const u = q % n, v = q / n | 0; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
      if (x1 - x0 < 20 || y1 - y0 < 20) return; const w = x1 - x0 + 1, h = y1 - y0 + 1, z = 980 / Math.max(w, h), c = mk(1000, 1000), y = c.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(im, x0 / n * im.width, y0 / n * im.height, w / n * im.width, h / n * im.height, 500 - w * z / 2, 500 - h * z / 2, w * z, h * z);   // de AI vult het vlak niet altijd: bijsnijden
      if (FIGS.size > 60) FIGS.delete(FIGS.keys().next().value); FIGS.set(k, c); }
    p.kind = k; return;
  }
  if (isPlane(p.kind)) { if (!PL) PL = await import('./aiplanes.js?v=1.0.0').catch(() => null); return; }
  if (PLANES[p.kind]) return; if (!VO) VO = await import('./aivorm.js?v=1.4.2'); if (VO.vorm(p.kind) || FIGS.has(p.kind)) return;
  const F = (await import('./aifig.js?v=1.0.0')).default; if (!Object.prototype.hasOwnProperty.call(F, p.kind)) return;
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="640" height="640">${F[p.kind]}</svg>`); await im.decode(); FIGS.set(p.kind, im);
}
/* pb300: gekleurde figuren (js/aifig.js) met volume. Uit de vorm maken we een hoogtekaart; daarop valt het licht van de scène (c2) van linksboven, de schaduw is c1.
   kl = eigen kleur voor de hoofdkleur ("rode draak"), m = aantal (de extra zijn kleiner en staan erachter) */
const FIGS = new Map();
function relief(kind, n, c1, c2, kl) {
  const im = FIGS.get(kind); if (!im) return null;
  const a = mk(n, n), k = a.getContext('2d', { willReadFrequently: true }), pad = n * .03; k.imageSmoothingQuality = 'high'; k.drawImage(im, pad, pad, n - 2 * pad, n - 2 * pad);
  const D = k.getImageData(0, 0, n, n), d = D.data, A = new Float32Array(n * n), h = new Float32Array(n * n), lum = (r, g, b) => r * .3 + g * .59 + b * .11;
  let x0 = n, x1 = 0, y0 = n, y1 = 0, opp = 0; for (let q = 0; q < n * n; q++) { A[q] = d[q * 4 + 3] / 255; if (A[q] > .5) { opp++; const i = q % n, j = q / n | 0; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); } }
  if (!opp) return null;
  if (kl) {   // de meest voorkomende sprekende kleur wordt kl, met behoud van licht en donker
    const T = new Map(); for (let q = 0; q < n * n; q += 3) if (A[q] > .9) { const o = q * 4, l = lum(d[o], d[o + 1], d[o + 2]); if (l < 34) continue; const t = (d[o] >> 4) << 8 | (d[o + 1] >> 4) << 4 | d[o + 2] >> 4; T.set(t, (T.get(t) || 0) + 1 + (Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2])) / 200); }
    const t = [...T].sort((p, q) => q[1] - p[1])[0]?.[0] || 0, b = [(t >> 8) * 16 + 8, (t >> 4 & 15) * 16 + 8, (t & 15) * 16 + 8], bl = Math.max(30, lum(...b)), tint = (r, g, u) => { const m = Math.max(r, g, u), c = m - Math.min(r, g, u); return c < 26 ? -1 : ((m === r ? (g - u) / c : m === g ? 2 + (u - r) / c : 4 + (r - g) / c) * 60 + 360) % 360; }, bh = tint(...b);
    for (let q = 0; q < n * n; q++) if (A[q]) { const o = q * 4, r = d[o], g = d[o + 1], u = d[o + 2], th = tint(r, g, u), dh = Math.abs(th - bh), zelf = bh >= 0 && th >= 0 ? Math.min(dh, 360 - dh) < 32 : Math.abs(r - b[0]) + Math.abs(g - b[1]) + Math.abs(u - b[2]) < 120; if (!zelf) continue; const f = Math.pow(lum(r, g, u) / bl, .8), z = f > 1 ? mix(kl, WHITE, Math.min(.45, (f - 1) * .6)) : mix(BLACK, kl, Math.max(.35, f)); for (let e = 0; e < 3; e++) d[o + e] = Math.max(z[e], 22); }
  }
  const box = (src, r) => { const o = new Float32Array(n * n), t = new Float32Array(n * n), w = 2 * r + 1; for (let j = 0; j < n; j++) { let s = 0; for (let i = -r; i < n; i++) { if (i + r < n) s += src[j * n + i + r]; if (i - r - 1 >= 0) s -= src[j * n + i - r - 1]; if (i >= 0) t[j * n + i] = s / w; } } for (let i = 0; i < n; i++) { let s = 0; for (let j = -r; j < n; j++) { if (j + r < n) s += t[(j + r) * n + i]; if (j - r - 1 >= 0) s -= t[(j - r - 1) * n + i]; if (j >= 0) o[j * n + i] = s / w; } } return o; };
  for (const [r, w] of [[.01, .8], [.03, 1.6], [.073, 2.6]]) { const R = Math.max(1, Math.round(r * n)), b = box(box(A, R), R); for (let q = 0; q < n * n; q++) h[q] += Math.max(0, b[q] - .35) * w * R * .9 * A[q]; }
  const e = Math.max(1, Math.round(n / 150)), H = box(box(h, e), e), warm = mix(c2, WHITE, .3), amb = mix(mix(c1, c2, .5), WHITE, .06);
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i, o = q * 4; if (!d[o + 3]) continue; let nx = -(H[q + 1] - H[q - 1]) * .42, ny = -(H[q + n] - H[q - n]) * .42; const l = Math.hypot(nx, ny, 1), nz = 1 / l; nx /= l; ny /= l;
    const df = Math.max(0, -nx * .5 - ny * .62 + nz * .6), rim = Math.pow(1 - nz, 1.6) * Math.max(0, nx * .75 - ny * .45), gl = Math.pow(Math.max(0, -nx * .34 - ny * .42 + nz * .84), 26) * .12, hang = 1 - .2 * clamp((j - y0) / (y1 - y0 + 1));
    for (let t = 0; t < 3; t++) { const b = d[o + t] * .84 + 12; d[o + t] = Math.min(255, b * (amb[t] / 255 * .62 + df * warm[t] / 255 * .92) * hang + rim * warm[t] * .6 + gl * warm[t]); } }
  k.putImageData(D, 0, 0); return { a, x0, x1, y0, y1 };
}
/* pb339: strakke donkere vormen (js/aivorm.js), net als de wolf voor de maan. Op een badge of een rand om de foto is er geen lucht achter: daar is de vorm zelf licht */
function strak(x, kind, X, Y, s, c1, c2, grond, kl, m, vol, spiegel) {
  const warm = mix(mix(c2, [255, 214, 130], .55), WHITE, .25), wit = c1[0] * .3 + c1[1] * .59 + c1[2] * .11 > 165 && !kl, los = BAAR && !LOS, a = wit && !los ? c1 : los ? kl && (kl[0] * .3 + kl[1] * .59 + kl[2] * .11) > 70 ? kl : mix(kl || c2, WHITE, kl ? .35 : 0) : kl ? vol ? mix(kl, c1, .22) : donker(mix(kl, BLACK, .35)) : vol ? c1 : donker(c1), K = los ? [css(a), css(mix(a, [255, 176, 60], .8)), css(mix(a, donker(c1), .42))] : wit ? [css(a), css(mix(a, [255, 176, 60], .7)), css(mix(a, donker(c2), .42))] : [css(a), css(warm), css(mix(a, c2, .4))]; if (KKL) K.splice(0, 3, ...KKL, 1);   // pb381: in kleur of licht (kk: vorm, licht, halve toon, huid)
  const zet = (p, q, u, om) => { if (los) { x.save(); x.shadowColor = css(donker(c1), .75); x.shadowBlur = u * .045; } VO.silhouet(x, kind, p, grond ? q + s * .48 : q, u, K, grond ? 'grond' : los ? 'los' : 'midden', !om !== !spiegel); if (los) x.restore(); };
  if (m > 2) zet(X + s * .62, Y - (grond ? 0 : s * .26), s * .5, true); if (m > 1) zet(X - s * .66, Y + (grond ? 0 : s * .2), s * .64); zet(X, Y, s);
}
function figure(x, kind, X, Y, s, c1, c2, grond, kl, m, demp, vol, om) {
  if (VO && VO.vorm(kind)) return strak(x, kind, X, Y, s, c1, c2, grond, kl, m, vol, om);
  const n = Math.round(clamp(s * 1.5, 48, 620)), r = relief(kind, n, c1, c2, kl); if (!r) return; if (demp) { const k = r.a.getContext('2d'); k.globalCompositeOperation = 'source-atop'; k.fillStyle = css(mix(c1, BLACK, .2), demp); k.fillRect(0, 0, n, n); k.globalCompositeOperation = 'source-over'; }   // 's nachts niet zo fel als overdag
  const bw = (r.x1 - r.x0 + 1) / n, bh = (r.y1 - r.y0 + 1) / n;
  const zet = (p, q, u) => { const z = u * Math.min(1.36 / Math.max(bw, .5), Math.max(1, Math.sqrt(.6 / Math.max(.05, bw * bh)))), top = grond ? q + s * .46 - (r.y1 + 1) / n * z + s * .02 : q - (r.y0 + r.y1 + 1) / 2 / n * z; x.imageSmoothingQuality = 'high';
    if (grond) { x.save(); x.translate(p, q + s * .47); x.scale(1, .13); halo(x, 0, 0, z * bw * .62, mix(c1, BLACK, .5), .55); x.restore(); }   // schaduw op de grond
    x.drawImage(r.a, p - (r.x0 + r.x1 + 1) / 2 / n * z, top, z, z); };
  if (m > 2) zet(X + s * .47, Y - (grond ? 0 : s * .26), s * .5); if (m > 1) zet(X - s * .5, Y + (grond ? 0 : s * .2), s * .6); zet(X, Y, s);
}
// pb299: "zwevend kasteel": geen heuvel tot onderaan, maar een losse rots in de lucht met brokstukken en wolkenflarden
let ZWEEF = false, LOS = false, KKL = null;
function rock(x, X, y, size, c1, c2, N, R) {
  const r = size * .62, dep = size * .66, n = 64, top = (t) => y + size * .012 + Math.pow(Math.abs(t * 2 - 1), 3) * size * .07 + (N.l(t * 7 + 2, 3) - .5) * size * .035 * Math.min(1, Math.abs(t * 2 - 1) * 2), st = mix(c1, c2, .3);
  const low = []; for (let i = 0; i <= n; i++) { const t = i / n, q = Math.abs(t * 2 - 1.06); low.push([X - r + t * r * 2, top(t) + size * .035 + Math.pow(Math.max(0, 1 - Math.pow(q, 1.25)), 1.15) * dep * (.62 + N.ridge(t * 6 + 5, 4) * .55)]); }
  const vorm = () => { x.beginPath(); x.moveTo(X - r, top(0)); for (let i = 1; i <= n; i++) x.lineTo(X - r + i / n * r * 2, top(i / n)); for (let i = n; i >= 0; i--) x.lineTo(...low[i]); x.closePath(); };
  const g = x.createLinearGradient(X - r, y, X + r * .8, y + dep); g.addColorStop(0, css(mix(st, c2, .28))); g.addColorStop(.45, css(st)); g.addColorStop(1, css(mix(c1, BLACK, .35))); x.fillStyle = g; vorm(); x.fill();
  x.save(); vorm(); x.clip(); for (let i = 0; i < 46; i++) { const a = X + (R() - .5) * r * 2, w = r * (.05 + R() * .13), b = y + R() * dep * .25; x.fillStyle = i % 2 ? css(mix(c1, BLACK, .5), .2) : css(mix(c2, WHITE, .2), .09); x.beginPath(); x.moveTo(a, b); x.lineTo(a + w, b + dep * R() * .2); x.lineTo(a + (X - a) * .4 + w * .2, y + dep * (.55 + R() * .7)); x.fill(); } x.restore();
  for (const [a, b, d] of [[-.72, .62, .085], [.66, .74, .065], [-.36, 1.12, .05], [.34, 1.2, .038], [-.98, .34, .04], [1.02, .4, .05]]) { const p = X + r * a, q = y + dep * b, s = size * d; x.fillStyle = g; x.beginPath(); x.moveTo(p - s, q - s * .4); x.lineTo(p - s * .1, q - s * .62); x.lineTo(p + s * .9, q - s * .3); x.lineTo(p + s * .45, q + s * .6); x.lineTo(p - s * .15, q + s); x.closePath(); x.fill(); }
  x.fillStyle = css(c1); x.beginPath(); x.moveTo(X - r * 1.02, top(0) + size * .02); for (let i = 0; i <= n; i++) x.lineTo(X - r + i / n * r * 2, top(i / n) - size * .012); for (let i = n; i >= 0; i--) x.lineTo(X - r * 1.01 + i / n * r * 2.02, top(i / n) + size * (.02 + .05 * R())); x.fill();
  x.strokeStyle = css(c1); x.lineCap = 'round'; for (let i = 0; i < 90; i++) { const t = R(), a = X - r + t * r * 2, b = top(t), l = size * (.015 + R() * .04); x.lineWidth = Math.max(.5, size * .005); x.beginPath(); x.moveTo(a, b + 1); x.quadraticCurveTo(a, b - l * .6, a + (R() - .4) * l * .8, b - l); x.stroke(); }
  for (let i = 0; i < 26; i++) halo(x, X + (R() - .5) * r * 2.5, y + dep * (.74 + R() * .3), size * (.07 + R() * .12), mix(c2, WHITE, .5), .09);
}
const donker = (c) => { const l = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255; return l > .24 ? mix(c, BLACK, 1 - .2 / l) : c; };
// pb339: auto's staan op een weg met een vangrail, een trein of een sporter op een vlak veld: op een bolle heuveltop hangen de wielen in de lucht
function weg(x, W, H, X, y, size, c1, c2, N, R, fog, rail) {
  if (BAAR || LOS) return; const s = size / 100, h = (a) => y - .4 * s + Math.max(0, Math.abs(a - X) / size - .75) * size * .05 + (N.l(a / W * 4 + 3, 2) - .5) * size * .03 * Math.min(1, Math.max(0, Math.abs(a - X) / size - .6)); x.fillStyle = css(c1);
  if (rail) { x.beginPath(); for (let a = X % (17 * s) - 17 * s; a < W + 17 * s; a += 17 * s) x.rect(a, h(a) - 9 * s, 1.4 * s, 11 * s); x.fill(); x.beginPath(); for (let a = 0; a <= W + 8; a += 8) x[a ? 'lineTo' : 'moveTo'](a, h(a) - 9.6 * s); for (let a = W + 8; a >= 0; a -= 8) x.lineTo(a, h(a) - 7.2 * s); x.fill(); }
  const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, css(c1)); if (fog) { g.addColorStop(.1, css(mix(c1, fog, .4))); g.addColorStop(.3, css(mix(c1, fog, .86))); g.addColorStop(1, css(fog)); } else g.addColorStop(1, css(mix(c1, BLACK, .3))); x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 4; a += 4) x.lineTo(a, h(a)); x.lineTo(W, H); x.fill();
  if (rail) return; x.strokeStyle = css(c1); x.lineCap = 'round'; for (let i = 0; i < W / 4; i++) { const a = R() * W, b = h(a), l = size * (.012 + R() * .03); x.globalAlpha = fog ? clamp(1.15 - Math.abs(a - X) / (W * .36)) : 1; x.lineWidth = Math.max(.5, size * .005); x.beginPath(); x.moveTo(a, b + 2); x.quadraticCurveTo(a, b - l * .6, a + (R() - .4) * l * .8, b - l); x.stroke(); } x.globalAlpha = 1;
}
function mound(x, W, H, X, y, size, c1, c2, N, R, fog) {   // fog: bij een lichte lucht lost de heuvel op in de nevel, zodat donkere tekst eronder leesbaar blijft
  if (BAAR || LOS) return;   // op een badge: alleen het figuur, zonder heuvel
  if (ZWEEF) return rock(x, X, y, size, c1, c2, N, R);
  const h = (a) => y + (1 - Math.exp(-Math.pow((a - X) / (W * .42), 2))) * Math.max(size * .55, 40) + (N.l(a / W * 5 + 3, 3) - N.l(X / W * 5 + 3, 3)) * size * .16 * Math.min(1, Math.abs(a - X) / (size * .5));
  const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, css(c1)); if (fog) { g.addColorStop(.1, css(mix(c1, fog, .4))); g.addColorStop(.3, css(mix(c1, fog, .86))); g.addColorStop(1, css(fog)); } else g.addColorStop(1, css(mix(c1, BLACK, .3))); x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let a = 0; a <= W + 4; a += 4) x.lineTo(a, h(a)); x.lineTo(W, H); x.fill();
  x.strokeStyle = css(c1); x.lineCap = 'round'; for (let i = 0; i < W / 3.2; i++) { const a = R() * W, b = h(a), l = size * (.018 + R() * .05); x.globalAlpha = fog ? clamp(1.15 - Math.abs(a - X) / (W * .36)) : 1; x.lineWidth = Math.max(.5, size * .005); x.beginPath(); x.moveTo(a, b + 2); x.quadraticCurveTo(a, b - l * .6, a + (R() - .4) * l * .8, b - l); x.stroke(); }
  x.globalAlpha = 1;
}
function flower(x, a, b, r, g, c, core, R) {
  x.save(); x.translate(a, b); x.rotate(g); x.scale(1, .72 + R() * .28);
  for (let i = 0; i < 5; i++) { x.rotate(TAU / 5); const q = x.createLinearGradient(0, 0, 0, -r * 1.25); q.addColorStop(0, css(mix(c, core, .35))); q.addColorStop(.45, css(c)); q.addColorStop(1, css(mix(c, WHITE, .35))); x.fillStyle = q; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-r * .85, -r * .45, -r * .55, -r * 1.25, -r * .08, -r * 1.12); x.lineTo(0, -r); x.lineTo(r * .08, -r * 1.12); x.bezierCurveTo(r * .55, -r * 1.25, r * .85, -r * .45, 0, 0); x.fill(); }
  x.fillStyle = css(mix(core, [255, 214, 120], .6)); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU; x.beginPath(); x.arc(Math.cos(t) * r * .26, Math.sin(t) * r * .26, Math.max(.5, r * .06), 0, TAU); x.fill(); } x.restore();
}
function leaf(x, a, b, r, g, c) {
  x.save(); x.translate(a, b); x.rotate(g); const q = x.createLinearGradient(-r * .4, 0, r * .4, 0); q.addColorStop(0, css(mix(c, WHITE, .18))); q.addColorStop(.5, css(c)); q.addColorStop(1, css(mix(c, BLACK, .28))); x.fillStyle = q; x.beginPath(); x.moveTo(0, r); x.bezierCurveTo(-r * .62, r * .3, -r * .5, -r * .5, 0, -r); x.bezierCurveTo(r * .5, -r * .5, r * .62, r * .3, 0, r); x.fill();
  x.strokeStyle = css(mix(c, WHITE, .4), .5); x.lineWidth = Math.max(.4, r * .05); x.beginPath(); x.moveTo(0, r * 1.2); x.quadraticCurveTo(r * .06, 0, 0, -r * .85); x.stroke(); x.restore();
}
function petals({ x, W, H, c1, c2, n, R, u }, kind) {   // vallende blaadjes met diepte: dichtbij groot en onscherp
  const list = Array.from({ length: Math.round((14 + n * 44) * DICHT * W * H / 750000) }, () => R()).sort();
  for (const d0 of list) { const d = Math.pow(d0, 3), r = (4 + d * 17) * u, a = R() * W, b = R() * H, c = mix(R() < .3 ? c2 : c1, WHITE, R() * .25); x.save(); x.globalAlpha = .55 + R() * .4; if ('filter' in x && d > .4) x.filter = `blur(${(d * 3.4 * u).toFixed(1)}px)`; x.translate(a, b); x.rotate(R() * TAU); x.scale(1, .45 + R() * .55);
    if (kind === 'blad') leaf(x, 0, 0, r * 1.3, 0, c); else { const g = x.createLinearGradient(0, r, 0, -r); g.addColorStop(0, css(mix(c, BLACK, .16))); g.addColorStop(1, css(mix(c, WHITE, .3))); x.fillStyle = g; x.beginPath(); x.moveTo(0, r); x.bezierCurveTo(-r * 1.05, r * .1, -r * .6, -r * 1.05, -r * .1, -r * .86); x.lineTo(0, -r * .66); x.lineTo(r * .1, -r * .86); x.bezierCurveTo(r * .6, -r * 1.05, r * 1.05, r * .1, 0, r); x.fill(); } x.restore(); }
}
export const DECOR_IDS = Object.keys(D);
// één element op een eigen canvas van W x H; null als we het niet kennen
export function drawDecor(W, H, p) {
  const f = Object.prototype.hasOwnProperty.call(D, p.id) && D[p.id]; if (!f) return null;
  const c = mk(W, H), x = c.getContext('2d', { willReadFrequently: true }), m = Math.min(W, H * 1.5), seed = (Number(p.seed) || 1) * 7919 + p.id.length * 131, num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
  const vrij = (a, b, s) => [p.vx && a - s * .6 < p.vx ? p.vx + s * .6 + (Math.abs(a * 7.13) % 1) * Math.max(0, W - p.vx - s) : a, p.vy ? Math.min(b, p.vy - s * .6) : b];   // kleine exemplaren blijven uit de tekst
  const teken = (x, bare) => f({ q: p, vrij, bare, fog: p.fog ? hex(p.fog) : null, x, W, H, X: num(p.x, W * .7), y: num(p.y, H * .6), size: Math.max(8, num(p.size, m * .3)), n: clamp(num(p.n, .5)), c1: hex(p.c1 || '#ffffff'), c2: hex(p.c2 || p.c1 || '#8899bb'), kl: p.kl ? hex(p.kl) : null, m: clamp(num(p.m, 1), 1, 3), kind: p.kind || '', R: rng(seed), N: noise(seed), u: Math.max(.35, m / 720) * (p.dicht && p.id !== 'vormen' ? 2 : 1) });
  ZWEEF = !!p.zw; BAAR = !!p.bare; DICHT = p.dicht ? 3 : 1; KKL = Array.isArray(p.kk) && p.kk.length === 4 && p.kk.every(k => /^#[0-9a-f]{6}$/i.test(k)) ? p.kk : null; teken(x, !!p.bare); KKL = null;
  if (p.brand && VUUR) {   // pb317: het ding staat in brand. Nog een keer tekenen zonder heuvel geeft de vorm waar het vuur aan vastzit
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0; if ('filter' in x) x.filter = 'none';
    const g = mk(W, H); LOS = true; try { teken(g.getContext('2d', { willReadFrequently: true }), !!p.bare); } finally { LOS = false; }
    const kerst = isKerst(p.kind); VUUR.brand(x, g, { X: num(p.x, W * .7), y: num(p.y, H * .6), size: Math.max(8, num(p.size, m * .3)) * (kerst && p.id === 'ding' && !p.bare ? .94 : 1), staan: p.staan || p.id === 'figuur', hoek: p.hoek, om: p.om, kind: p.kind, deel: p.brand }, noise(seed + 5), rng(seed + 9));
  }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0; if ('filter' in x) x.filter = 'none';
  return c;
}

/* pb293: tekenstijlen over een geschilderd element: hetzelfde bos als aquarel, papierknipsel, zeefdruk, pixelkunst of in twee kleuren (c1 donker, c2 licht).
   top = een element met een duidelijke rand (landschap, onderwerp): dat krijgt bij papier een schaduw. Geeft een canvas terug. */
export const STYLES = ['papier', 'zeefdruk', 'duotoon', 'aquarel', 'pixel'];
export function applyStyle(c, st, c1, c2, top, seed) {
  if (!STYLES.includes(st)) return c; const W = c.width, H = c.height, x = c.getContext('2d', { willReadFrequently: true });
  if (st === 'pixel') { const k = Math.max(2, Math.round(Math.max(W, H * .7) / 150)), m = mk(Math.ceil(W / k), Math.ceil(H / k)), y = m.getContext('2d', { willReadFrequently: true }); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, W / k, H / k); const im = y.getImageData(0, 0, m.width, m.height), d = im.data, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let i = 0; i < d.length; i += 4) { const q = i / 4, t = (B[(q % m.width & 3) + ((q / m.width | 0) & 3) * 4] / 16 - .47), z = 18; const l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, r = (Math.max(0, Math.round((l + t * z * .7) / z) * z) + 5) / (l + 5); for (let j = 0; j < 3; j++) d[i + j] *= r; if (top) d[i + 3] = d[i + 3] > 110 ? 255 : 0; }   /* alleen de helderheid in stappen: per kleur gaf dat rode en groene ruis */ y.putImageData(im, 0, 0); x.clearRect(0, 0, W, H); x.imageSmoothingEnabled = false; x.drawImage(m, 0, 0, m.width * k, m.height * k); x.imageSmoothingEnabled = true; return c; }
  if (!top && (st === 'papier' || st === 'zeefdruk') && 'filter' in x) { const m = mk(W, H); m.getContext('2d').drawImage(c, 0, 0); x.clearRect(0, 0, W, H); x.filter = `blur(${W / 90}px)`; x.drawImage(m, 0, 0); x.filter = 'none'; x.globalCompositeOperation = 'destination-over'; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-over'; }   // rustige randen tussen de kleurvlakken
  const G = new Float32Array(65536), RR = rng((seed || 1) + 77); for (let i = 0; i < 65536; i++) G[i] = RR() - .5; let gi = 0; const grain = () => G[gi = (gi + 1 + (gi * 7 & 3)) & 65535];
  const im = x.getImageData(0, 0, W, H), d = im.data, N = noise((seed || 1) * 31 + 5), a = hex(c1 || '#1a2238'), b = hex(c2 || '#f3e6cf'), lv = st === 'papier' ? 5 : 6;
  if (st === 'aquarel') {
    const o = new Uint8ClampedArray(d), am = W / 90, S = 1 / (W * .06); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = N.f(i * S, j * S, 2), v = N.f(i * S + 40, j * S + 9, 2), q = Math.min(W - 1, Math.max(0, i + (u - .5) * am * 1.5 | 0)), w = Math.min(H - 1, Math.max(0, j + (v - .5) * am * 1.5 | 0)), p = (w * W + q) * 4, t = (j * W + i) * 4, wash = (N.f(i * S * .26 + 7, j * S * .26, 4) - .46) * .5, gr = grain(); for (let z = 0; z < 3; z++) { const e = o[p + z]; d[t + z] = e + (wash > 0 ? (255 - e) * .62 : e * .42) * wash + gr * 9 + (236 - e) * .07; } d[t + 3] = o[p + 3] * (.93 + wash * .25); }
  } else for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; const l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255;
    if (st === 'duotoon') { const t = clamp((l - .04) * 1.12), g = grain() * 11; d[i] = a[0] + (b[0] - a[0]) * t + g; d[i + 1] = a[1] + (b[1] - a[1]) * t + g; d[i + 2] = a[2] + (b[2] - a[2]) * t + g; }
    else { const q = Math.pow(Math.round(Math.sqrt(l) * lv * 1.5) / (lv * 1.5), 2), k = (q + .02) / (l + .02), g = st === 'zeefdruk' ? grain() * 20 : 0; for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * k + g; }
  }
  x.putImageData(im, 0, 0);
  if (st === 'papier' && top) { const m = mk(W, H), y = m.getContext('2d', { willReadFrequently: true }); y.shadowColor = 'rgba(0,0,0,.5)'; y.shadowBlur = W / 45; y.shadowOffsetY = -W / 170; y.shadowOffsetX = -W / 240; y.drawImage(c, 0, 0); y.shadowColor = 'transparent'; y.shadowBlur = y.shadowOffsetX = y.shadowOffsetY = 0; return m; }   // schaduw weer uit: anders wist de app de laag er half mee uit
  return c;
}
