/* Vuur voor de AI-ontwerper (js/aiart.js), pb317. "De baard van de kerstman staat in brand": vlammen die echt aan een ding vastzitten.
   Uit de vorm van het ding (het masker) stijgt hitte op die onderweg afkoelt; waar het langzaam afkoelt ontstaat een tong. Een deel komt achter het ding, de rest ervoor.
   q.brand = 1 (alles) of een deel: baard, muts of zak bij de kerstman, boven (haar, hoed, dak) bij de rest. Dezelfde namen staan in pb_hooks/lib/ai152.js (BRAND). */
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const halo = (x, X, Y, r, c, a) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, rgba(c, a * Math.pow(1 - t, 2.3))); } x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); };
// van buiten naar binnen: diep rood, oranje, geel, bijna wit
const HEET = [[0, 120, 14, 6], [.18, 190, 34, 10], [.4, 240, 96, 20], [.62, 255, 160, 44], [.82, 255, 214, 104], [1, 255, 246, 206]];
const kleur = (h) => { for (let i = 1; i < HEET.length; i++) if (h <= HEET[i][0]) { const a = HEET[i - 1], b = HEET[i], t = (h - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; } return [255, 246, 206]; };
// de delen van de kerstman, in zijn eigen vlak van 100 x 100 (zie kerstman in js/aikerst.js). l = hoe hoog de vlammen komen, vrij = hier blijft het gezicht zichtbaar
const DEEL = {
  baard: { d: 'M37 34 C35.6 43 38 50 42 55 C45 58.4 48.4 59.4 50 62.6 C51.6 59.4 55 58.4 58 55 C62 50 64.4 43 63 34 C59 40 55 42 50 42 C45 42 41 40 37 34 Z', l: 33, vrij: [50, 27.6, 9.4, 9.6] },
  muts: { d: 'M38 23 C38 12 46 4 56 4.6 C66 5.4 71 14 71.4 24 L68 24.6 C66 20 64 17.4 60.8 16.4 L62 23.4 C54 20.6 46 20.6 38 23 Z', l: 26 },
  zak: { d: 'M62 34 C68 26 80 27 86 36 C94 48 93 70 84 78 C78 82 74 82 70 78 L74 62 Z', l: 34 },
};

/* x = de laag met het ding erop; masker = hetzelfde ding zonder heuvel of gloed; p = { X, y, size, staan, hoek, om, kind, deel } */
export function brand(x, masker, p, N, R) {
  const W = masker.width, H = masker.height, D = p.kind === 'santa' && DEEL[p.deel], md = masker.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  let x0 = W, x1 = -1, y0 = H, y1 = -1; const vol = (i) => md[i + 3] > 168; for (let b = 0; b < H; b += 2) for (let a = 0; a < W; a += 2) if (vol((b * W + a) * 4)) { if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
  if (x1 < 0) return; let bron = masker, vrij = null, L, hoog = y1 - y0 + 1;
  if (D) {
    const s = p.size, cy = p.staan ? p.y - s * .492 : p.y; L = D.l / 100 * s; bron = mk(W, H); const k = bron.getContext('2d', { willReadFrequently: true }); k.translate(p.X, cy); if (p.hoek) k.rotate(p.hoek); if (p.om) k.scale(-1, 1); k.scale(s / 100, s / 100); k.translate(-50, -50); k.fill(new Path2D(D.d));
    if (D.vrij) vrij = [p.X + (D.vrij[0] - 50) / 100 * s, cy + (D.vrij[1] - 50) / 100 * s, D.vrij[2] / 100 * s, D.vrij[3] / 100 * s];
  } else { if (p.kind === 'santa') vrij = [p.X, (p.staan ? p.y - p.size * .492 : p.y) - p.size * .205, p.size * .1, p.size * .1]; L = Math.max(10, Math.min(hoog, (x1 - x0 + 1) * 1.5) * (p.deel === 'boven' ? .5 : .44)); }
  const bd = D ? bron.getContext('2d').getImageData(0, 0, W, H).data : md, grens = p.deel === 'boven' && !D ? y0 + hoog * .16 : 1e9;
  if (D) { x0 = W; x1 = -1; y0 = H; y1 = -1; for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) if (bd[(b * W + a) * 4 + 3] > 120) { if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; } if (x1 < 0) return; hoog = y1 - y0 + 1; }
  // een vlak om het vuur, in stapjes van c pixels
  const c = Math.max(.75, L / 110, Math.max(x1 - x0, hoog) / 420), bx = x0 - L * .5, by = y0 - L * 1.35, gw = Math.ceil((x1 - x0 + L) / c), gh = Math.ceil((Math.min(y1, grens + L * .3) - by + L * .08) / c), l = L / c, src = new Uint8Array(gw * gh);
  let mx = 0, my = 0, n = 0; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const a = Math.round(bx + i * c), b = Math.round(by + j * c); if (a >= 0 && b >= 0 && a < W && b < H && b < grens + (N.f(i / l * 3 + 5, 2.5, 2) - .5) * L * .5 && bd[(b * W + a) * 4 + 3] > (D ? 120 : 168)) { src[j * gw + i] = 1; mx += a; my += b; n++; } }
  if (!n) return; mx /= n; my /= n;
  // hoe diep een punt in het ding zit: vuur ervoor begint niet met een harde rand
  const zacht = (() => { const m = mk(gw, gh), k = m.getContext('2d'), im = k.createImageData(gw, gh); for (let q = 0; q < src.length; q++) im.data[q * 4 + 3] = src[q] * 255; k.putImageData(im, 0, 0); const f = Math.max(2, l * .06), t = mk(gw / f + 1, gh / f + 1), y = t.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(m, 0, 0, gw / f, gh / f); k.clearRect(0, 0, gw, gh); k.imageSmoothingEnabled = true; k.imageSmoothingQuality = 'high'; k.drawImage(t, 0, 0, gw / f, gh / f, 0, 0, gw, gh); return k.getImageData(0, 0, gw, gh).data; })();
  const stijg = (voor) => {   // de hitte, van onder naar boven; voor = de vlammen vóór het ding: alleen op plekken, zodat je blijft zien wat er brandt
    const h = new Float32Array(gw * gh), z = voor ? 40 : 0;
    for (let j = gh - 2; j >= 0; j--) for (let i = 1; i < gw - 1; i++) {
      const u = i / l, v = j / l, q = j * gw + i, uit = D && vrij ? clamp((bx + i * c - vrij[0]) / vrij[2], -1.3, 1.3) : 0, dr = i - uit * (.02 + .1 * v) + (N.f(u * 3.2 + 9 + z, v * 2.4 + 4, 2) - .5) * 2.6, k = clamp(dr | 0, 0, gw - 2), f = clamp(dr - k), onder = h[q + gw - i + k] * (1 - f) + h[q + gw - i + k + 1] * f;
      let koel = (.42 + 3.4 * Math.pow(N.f(u * 6.4 + 31 + z, v * 1.7 + 2, 3), 2.1)) / l * (voor ? (D ? 1.15 : 1.5) : 1);
      if (vrij) { const a = (bx + i * c - vrij[0]) / vrij[2], b = (by + j * c - vrij[1]) / vrij[3], e = a * a + b * b; if (e < 1.25) koel *= 1 + 6 * ss(1.25, .5, e); }
      let w = onder - koel; if (src[q]) w = Math.max(w, voor ? D ? ss(.36, .7, N.f(u * 8.5 + 60, v * 3.4 + 11, 3) + .24 * ((by + j * c - y0) / hoog - .5) + .1 * Math.abs(uit) * (vrij ? 1 : 0)) * ss(.24, .62, zacht[q * 4 + 3] / 255) * .84 : ss(.5, .78, N.f(u * 5 + 60, v * 2.6 + 11, 3)) * ss(.45, .95, zacht[q * 4 + 3] / 255) * .8 : .78 + N.f(u * 4.6 + 60, v * 3.4 + 11, 3) * .3);
      h[q] = clamp(w);
    }
    return h;
  };
  const laag = (voor) => { const h = stijg(voor), g = mk(gw, gh), k = g.getContext('2d'), im = k.createImageData(gw, gh), d = im.data; for (let q = 0, i = 0; q < h.length; q++, i += 4) { let v = h[q]; if (v <= .02) continue; v = Math.pow(v, 1.15); const e = kleur(v); d[i] = e[0]; d[i + 1] = e[1]; d[i + 2] = e[2]; d[i + 3] = 255 * ss(.03, voor ? .5 : .34, v) * (voor ? .9 : 1); } k.putImageData(im, 0, 0); return g; };
  const zet = (g, y) => { y.imageSmoothingEnabled = true; y.imageSmoothingQuality = 'high'; y.drawImage(g, bx, by, gw * c, gh * c); };
  x.save(); x.globalAlpha = 1; x.shadowBlur = 0;
  x.globalCompositeOperation = 'source-atop'; halo(x, mx, my - L * .1, Math.max(L * 1.5, hoog * .8), [255, 128, 34], .5);   // het ding zelf wordt door het vuur beschenen
  x.globalCompositeOperation = 'destination-over'; zet(laag(false), x); halo(x, mx, my - L * .35, Math.max(L * 2.1, hoog * .95), [255, 122, 34], .62);
  x.globalCompositeOperation = 'source-over'; const v = laag(true); zet(v, x);
  x.globalCompositeOperation = 'lighter'; if ('filter' in x) { x.filter = `blur(${(L * .07).toFixed(1)}px)`; x.globalAlpha = .26; zet(v, x); x.filter = 'none'; x.globalAlpha = 1; }
  // vonken die losraken
  for (let i = 0; i < 26; i++) { const t = Math.pow(R(), 1.3), a = mx + (R() - .5) * (x1 - x0) * (.7 + t * .6), b = (D && D.vrij ? vrij[1] - vrij[3] * 2.4 : y0) - L * (t * 1.1 - .05), r = Math.max(.5, L * (.006 + R() * .012)), k = kleur(.45 + R() * .5), al = 1 - t * .6; x.fillStyle = rgba(k, al); x.beginPath(); x.ellipse(a, b, r * .7, r * (1 + R()), (R() - .5) * .8, 0, TAU); x.fill(); halo(x, a, b, r * 5, k, al * .35); }
  x.restore();
}
