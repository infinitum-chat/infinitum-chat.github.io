/* pb331: bewegende profielfoto (gif). Alles gebeurt op je eigen apparaat, zonder bibliotheek:
   - `leesGif(buf)`: leest een gif beeld voor beeld. Geeft { w, h, n, cv, delay(), next(), reset() }; `cv` is het canvas met het huidige beeld.
     Er staat steeds maar één beeld in het geheugen, dus ook een lange gif gaat goed. Werkt ook in Safari (die heeft geen ImageDecoder).
   - `maakGif(g, vak, max, voortgang)`: snijdt elk beeld bij tot een vierkant, verkleint het en maakt er een nieuwe gif van.
     Wat niet verandert, wordt doorzichtig opgeslagen: dat scheelt veel. Past het niet, dan kleiner en minder beelden per seconde. */

const FOUT = 'gif';
export async function leesGif(buf) {
  const b = new Uint8Array(buf), u16 = (i) => b[i] | b[i + 1] << 8;
  if (b.length < 14 || !/^GIF8[79]a$/.test(String.fromCharCode(...b.subarray(0, 6)))) throw new Error(FOUT);
  const w = u16(6), h = u16(8); if (!w || !h || w * h > 16e6) throw new Error(FOUT);
  let p = 13, gct = null; if (b[10] & 128) { const n = 3 << (b[10] & 7) + 1; gct = b.subarray(p, p + n); p += n; }
  const fr = [], blok = () => { while (p < b.length && b[p]) p += b[p] + 1; p++; };
  let ctl = { d: 100, t: -1, x: 0 };
  for (; p < b.length;) {
    const c = b[p++];
    if (c === 0x3b) break;
    if (c === 0x21) {
      if (b[p++] === 0xf9) { const f = b[p + 1], d = u16(p + 2) * 10; ctl = { d: d < 20 ? 100 : d, t: f & 1 ? b[p + 4] : -1, x: f >> 2 & 7 }; }
      blok(); continue;
    }
    if (c !== 0x2c) break;   // kapot einde: wat er tot hier was, telt gewoon
    const f = { ...ctl, l: u16(p), y: u16(p + 2), w: u16(p + 4), h: u16(p + 6), i: b[p + 8] & 64, pal: gct }, v = b[p + 8]; p += 9;
    if (v & 128) { const n = 3 << (v & 7) + 1; f.pal = b.subarray(p, p + n); p += n; }
    f.at = p; p++; blok(); ctl = { d: 100, t: -1, x: 0 };
    if (f.w && f.h && f.w * f.h <= 16e6 && f.pal) fr.push(f);
  }
  if (!fr.length) throw new Error(FOUT);

  const cv = document.createElement('canvas'), tmp = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }), tx = tmp.getContext('2d');
  let i = -1, oud = null;
  const teken = (f) => {
    const px = pakUit(b, f), im = new ImageData(f.w, f.h), o = new Uint32Array(im.data.buffer), pal = new Uint32Array(256);
    for (let k = 0; k * 3 + 2 < f.pal.length; k++) pal[k] = (0xff000000 | f.pal[k * 3 + 2] << 16 | f.pal[k * 3 + 1] << 8 | f.pal[k * 3]) >>> 0;
    if (f.t >= 0) pal[f.t] = 0;
    const rij = f.i ? [[0, 8], [4, 8], [2, 4], [1, 2]].flatMap(([a, s]) => { const r = []; for (let y = a; y < f.h; y += s) r.push(y); return r; }) : null;
    for (let y = 0; y < f.h; y++) { const d = (rij ? rij[y] : y) * f.w, s = y * f.w; for (let x = 0; x < f.w; x++) o[d + x] = pal[px[s + x]]; }
    tmp.width = f.w; tmp.height = f.h; tx.putImageData(im, 0, 0); cx.drawImage(tmp, f.l, f.y);
  };
  const g = {
    w, h, n: fr.length, cv, delay: () => fr[Math.max(0, i)].d,
    next() {
      const v = fr[i];
      if (i + 1 >= fr.length) { i = -1; cx.clearRect(0, 0, w, h); }
      else if (v?.x === 2) cx.clearRect(v.l, v.y, v.w, v.h);
      else if (v?.x === 3 && oud) { cx.clearRect(0, 0, w, h); cx.drawImage(oud, 0, 0); }
      const f = fr[++i];
      if (f.x === 3) { oud ||= Object.assign(document.createElement('canvas'), { width: w, height: h }); const c = oud.getContext('2d'); c.clearRect(0, 0, w, h); c.drawImage(cv, 0, 0); }
      teken(f);
    },
    reset() { i = -1; cx.clearRect(0, 0, w, h); g.next(); }
  };
  g.reset(); return g;
}

// LZW uitpakken: van bits naar een rij kleurnummers
function pakUit(b, f) {
  let p = f.at; const min = b[p++], clear = 1 << min, end = clear + 1, tot = f.w * f.h, out = new Uint8Array(tot);
  if (min < 1 || min > 11) return out;
  const pre = new Int16Array(4096), suf = new Uint8Array(4096), st = new Uint8Array(4097);
  for (let k = 0; k < clear && k < 4096; k++) { pre[k] = -1; suf[k] = k; }
  let size = min + 1, next = end + 1, vorig = -1, eerst = 0, acc = 0, bits = 0, len = 0, o = 0;
  const byte = () => { if (!len && !(len = b[p++] || 0)) return -1; len--; return p < b.length ? b[p++] : -1; };
  while (o < tot) {
    while (bits < size) { const v = byte(); if (v < 0) return out; acc |= v << bits; bits += 8; }
    let c = acc & (1 << size) - 1; acc >>>= size; bits -= size;
    if (c === clear) { size = min + 1; next = end + 1; vorig = -1; continue; }
    if (c === end) break;
    const nu = c; let n = 0;
    if (c >= next) { if (c > next || vorig < 0) return out; st[n++] = eerst; c = vorig; }
    while (c >= 0 && n < 4097) { st[n++] = suf[c]; c = pre[c]; }
    eerst = st[n - 1];
    while (n && o < tot) out[o++] = st[--n];
    if (vorig >= 0 && next < 4096) { pre[next] = vorig; suf[next] = eerst; next++; if (next === 1 << size && size < 12) size++; }
    vorig = nu;
  }
  return out;
}

/* Hooguit 255 kleuren kiezen (median cut op 15 bits). Alleen de punten met masker 1 tellen. Geeft { pal, van } : van = 15-bitskleur -> nummer. */
function kleuren(d, mask) {
  const cnt = new Uint32Array(32768), R = new Float64Array(32768), G = new Float64Array(32768), B = new Float64Array(32768), cel = [];
  for (let i = 0, j = 0; j < mask.length; i += 4, j++) { if (!mask[j]) continue; const k = d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3; if (!cnt[k]++) cel.push(k); R[k] += d[i]; G[k] += d[i + 1]; B[k] += d[i + 2]; }
  const as = [(k) => k >> 10, (k) => k >> 5 & 31, (k) => k & 31];
  const vak = (l) => { let best = 0, r = -1, n = 0; for (let a = 0; a < 3; a++) { let lo = 32, hi = -1; for (const k of l) { const v = as[a](k); if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > r) { r = hi - lo; best = a; } } for (const k of l) n += cnt[k]; return { l, a: best, r, s: r * Math.sqrt(n), n }; };
  const v = cel.length ? [vak(cel)] : [];
  while (v.length < 255) {
    let m = -1; for (let i = 0; i < v.length; i++) if (v[i].r > 0 && v[i].l.length > 1 && (m < 0 || v[i].s > v[m].s)) m = i;
    if (m < 0) break;
    const x = v[m], f = as[x.a]; x.l.sort((p, q) => f(p) - f(q));
    let t = 0, c = 0; while (c < x.l.length - 1 && (t += cnt[x.l[c]]) < x.n / 2) c++;
    c = Math.min(x.l.length - 1, Math.max(1, c)); v[m] = vak(x.l.slice(0, c)); v.push(vak(x.l.slice(c)));
  }
  const pal = new Uint8Array(768), van = new Uint8Array(32768);
  v.forEach((x, i) => { let r = 0, g = 0, b = 0; for (const k of x.l) { r += R[k]; g += G[k]; b += B[k]; van[k] = i; } pal[i * 3] = r / x.n; pal[i * 3 + 1] = g / x.n; pal[i * 3 + 2] = b / x.n; });
  return { pal, van };
}

// LZW inpakken (altijd 8 bits per punt)
function pakIn(px, uit) {
  const HS = 16384, key = new Int32Array(HS), val = new Int16Array(HS); let size, next, acc = 0, bits = 0, blok = [];
  const byte = (x) => { blok.push(x); if (blok.length === 255) { uit.push(255, ...blok); blok = []; } };
  const schrijf = (c) => { acc |= c << bits; bits += size; while (bits >= 8) { byte(acc & 255); acc >>>= 8; bits -= 8; } };
  const leeg = () => { key.fill(-1); size = 9; next = 258; };
  uit.push(8); leeg(); schrijf(256);
  let cur = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = cur << 8 | px[i]; let h = (k * 40503 >>> 4) & HS - 1;
    while (key[h] !== -1 && key[h] !== k) h = h + 1 & HS - 1;
    if (key[h] === k) { cur = val[h]; continue; }
    schrijf(cur);
    if (next < 4096) { key[h] = k; val[h] = next; if (next++ === 1 << size && size < 12) size++; }
    else { schrijf(256); leeg(); }
    cur = px[i];
  }
  schrijf(cur); schrijf(257); if (bits) byte(acc & 255);
  if (blok.length) uit.push(blok.length, ...blok); uit.push(0);
}

const adem = () => new Promise((r) => setTimeout(r));
export async function maakGif(g, vak, max, voortgang) {
  for (const [maat, min] of [[192, 40], [160, 66], [128, 100], [96, 150]]) {
    const b = await bouw(g, vak, maat, min, max, voortgang); if (b) return b;
  }
  return null;
}
// één poging; null = wordt te groot
async function bouw(g, vak, maat, min, max, voortgang) {
  const c = document.createElement('canvas'); c.width = c.height = maat; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
  const le = (n) => [n & 255, n >> 8], uit = [], N = maat * maat, zien = new Uint8ClampedArray(N * 4);
  uit.push(...[...'GIF89a'].map((s) => s.charCodeAt(0)), ...le(maat), ...le(maat), 0x70, 0, 0, 0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((s) => s.charCodeAt(0)), 3, 1, 0, 0, 0);
  g.reset(); let eerste = true, t = performance.now(), rest = 0, beelden = 0;
  for (let i = 0; i < g.n;) {
    if (beelden >= 400) break;
    x.fillStyle = '#0b1030'; x.fillRect(0, 0, maat, maat); x.drawImage(g.cv, vak.x, vak.y, vak.s, vak.s, 0, 0, maat, maat);
    // korte beelden samen nemen: nooit meer dan 25 per seconde
    let d = 0; do { d += g.delay(); i++; if (i < g.n) g.next(); } while (i < g.n && d + rest < min);
    d += rest; const cs = Math.max(2, Math.round(d / 10)); rest = d - cs * 10;
    const im = x.getImageData(0, 0, maat, maat).data, mask = new Uint8Array(N), px = new Uint8Array(N).fill(255); let anders = eerste;
    for (let j = 0, k = 0; j < N; j++, k += 4) if (eerste || Math.abs(im[k] - zien[k]) + Math.abs(im[k + 1] - zien[k + 1]) + Math.abs(im[k + 2] - zien[k + 2]) > 18) { mask[j] = 1; anders = true; }
    const { pal, van } = kleuren(im, mask);
    if (anders) for (let j = 0, k = 0; j < N; j++, k += 4) if (mask[j]) { const n = van[im[k] >> 3 << 10 | im[k + 1] >> 3 << 5 | im[k + 2] >> 3]; px[j] = n; zien[k] = pal[n * 3]; zien[k + 1] = pal[n * 3 + 1]; zien[k + 2] = pal[n * 3 + 2]; }
    uit.push(0x21, 0xf9, 4, 4 | 1, ...le(Math.min(65535, cs)), 255, 0, 0x2c, 0, 0, 0, 0, ...le(maat), ...le(maat), 0x87); for (const v of pal) uit.push(v);
    pakIn(px, uit); eerste = false; beelden++;
    if (uit.length > max) return null;
    if (performance.now() - t > 40) { voortgang?.(i / g.n); await adem(); t = performance.now(); }
  }
  uit.push(0x3b); return new Blob([new Uint8Array(uit)], { type: 'image/gif' });
}
