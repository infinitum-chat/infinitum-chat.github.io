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
    x.lineCap = 'round'; for (let i = 0; i < (90 + n * 260) * W * H / 750000; i++) { const d = R(), l = (14 + d * 46) * u, a = R() * (W + 80) - 20, b = R() * H; const g = x.createLinearGradient(a, b, a - l * .18, b + l); g.addColorStop(0, css(c1, 0)); g.addColorStop(1, css(c1, .1 + d * .32)); x.strokeStyle = g; x.lineWidth = (.5 + d * .9) * u; x.beginPath(); x.moveTo(a, b); x.lineTo(a - l * .18, b + l); x.stroke(); }
  },
  sneeuw({ x, W, H, c1, n, R, u }) {
    const A = W * H / 750000; for (let i = 0; i < (70 + n * 240) * A; i++) { const d = Math.pow(R(), 4), r = (.7 + d * 7) * u; halo(x, R() * W, R() * H, r * 2, c1, (.85 - d * .55) * (.4 + R() * .6)); }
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
  bliksem({ x, X, y, size, c1, c2, R }) {   // inslag van boven naar X, y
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
krans({ x, W, H, c1, c2, n, R, kind, N }) {   // een rand om een foto (afgerond vierkant): het vlak is 1,5x zo breed als de foto, de krans volgt de rand van de foto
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
    if (kind === 'ijs') {
      for (let i = 0; i < 120; i++) { const t = i / 120 + R() * .006, l = W * (.022 + Math.pow(R(), 2.2) * .085), w = (.004 + R() * .006), a = at(t - w, -W * .012), b = at(t + w, -W * .012), e = at(t + (R() - .5) * .012, l), m = at(t, -W * .012), g = x.createLinearGradient(m[0], m[1], e[0], e[1]); g.addColorStop(0, css(c1, .95)); g.addColorStop(1, css(mix(c2, WHITE, .5), .9)); x.fillStyle = g; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(e[0], e[1]); x.lineTo(b[0], b[1]); x.fill(); x.fillStyle = css(WHITE, .4); x.beginPath(); x.moveTo(m[0], m[1]); x.lineTo(e[0], e[1]); x.lineTo(b[0], b[1]); x.fill(); }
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
  const list = Array.from({ length: Math.round((14 + n * 44) * W * H / 750000) }, () => R()).sort();
  for (const d0 of list) { const d = Math.pow(d0, 3), r = (4 + d * 17) * u, a = R() * W, b = R() * H, c = mix(R() < .3 ? c2 : c1, WHITE, R() * .25); x.save(); x.globalAlpha = .55 + R() * .4; if ('filter' in x && d > .4) x.filter = `blur(${(d * 3.4 * u).toFixed(1)}px)`; x.translate(a, b); x.rotate(R() * TAU); x.scale(1, .45 + R() * .55);
    if (kind === 'blad') leaf(x, 0, 0, r * 1.3, 0, c); else { const g = x.createLinearGradient(0, r, 0, -r); g.addColorStop(0, css(mix(c, BLACK, .16))); g.addColorStop(1, css(mix(c, WHITE, .3))); x.fillStyle = g; x.beginPath(); x.moveTo(0, r); x.bezierCurveTo(-r * 1.05, r * .1, -r * .6, -r * 1.05, -r * .1, -r * .86); x.lineTo(0, -r * .66); x.lineTo(r * .1, -r * .86); x.bezierCurveTo(r * .6, -r * 1.05, r * 1.05, r * .1, 0, r); x.fill(); } x.restore(); }
}
export const DECOR_IDS = Object.keys(D);
// één element op een eigen canvas van W x H; null als we het niet kennen
export function drawDecor(W, H, p) {
  const f = D[p.id]; if (!f) return null;
  const c = mk(W, H), x = c.getContext('2d', { willReadFrequently: true }), m = Math.min(W, H * 1.5), seed = (Number(p.seed) || 1) * 7919 + p.id.length * 131, num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
  f({ bare: !!p.bare, x, W, H, X: num(p.x, W * .7), y: num(p.y, H * .6), size: Math.max(8, num(p.size, m * .3)), n: clamp(num(p.n, .5)), c1: hex(p.c1 || '#ffffff'), c2: hex(p.c2 || p.c1 || '#8899bb'), kind: p.kind || '', R: rng(seed), N: noise(seed), u: Math.max(.35, m / 720) });
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0; if ('filter' in x) x.filter = 'none';
  return c;
}
