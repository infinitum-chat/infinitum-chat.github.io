/* Dj- en muziekapparatuur voor de AI-ontwerper (js/aiart.js), pb303/pb305. Eigen tekenwerk, geen plaatjes en geen emoji: elk apparaat is opgebouwd uit losse onderdelen
   (jogwheel, draaiknop, fader, pad, scherm, plaat) die ook echt hoogte hebben. Dezelfde onderdelen werken recht van boven (panel: je hele kaart is het mengpaneel)
   en schuin van opzij (item: een apparaat los in beeld). Laadt alleen als een ontwerp het gebruikt. De soorten staan ook in pb_hooks/lib/ai152.js (GEAR): houd die gelijk. */
const TAU = Math.PI * 2, W3 = [255, 255, 255], Z3 = [0, 0, 0];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k), css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, lum = (c) => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;
export const GEAR = ['djset', 'mixer', 'cdj', 'draaitafel', 'plaat', 'boxen', 'koptelefoon', 'microfoon', 'synth', 'drumpad', 'discobal'];

function hue(c, d) {   // dezelfde kleur, d graden verder op de kleurencirkel
  const m = Math.max(...c), n = Math.min(...c), k = m - n; if (k < 18) return [255, 92, 138]; let h = m === c[0] ? (c[1] - c[2]) / k : m === c[1] ? 2 + (c[2] - c[0]) / k : 4 + (c[0] - c[1]) / k; h = ((h * 60 + d) % 360 + 360) % 360;
  const f = (q) => { const t = (q + h / 60) % 6; return m - k * Math.max(0, Math.min(t, 4 - t, 1)); }; return [f(5), f(3), f(1)];
}
function fel(c) { const m = Math.max(...c), n = Math.min(...c); if (m - n < 24) return mix(c, W3, .4); const v = c.map(q => m - (m - q) * 1.35), t = 255 / Math.max(...v); return v.map(q => clamp(q * Math.min(t, 1.6), 0, 255)); }   // lampjes: helder en vol van kleur
function kleuren(c1, c2, kl) {
  const rood = c2[0] > c2[1] * 1.8 && c2[0] > c2[2] * 1.8;   // bij rood een warm tweede licht: 132 graden verder is knalgroen
  const a = fel(c2), b = kl && Math.abs(lum(c2) - lum(kl)) + Math.abs(c2[0] - kl[0]) / 255 > .25 && Math.max(...kl) - Math.min(...kl) > 60 ? fel(kl) : rood ? [255, 190, 96] : fel(hue(a, 132)); let k = mix([27, 29, 35], c1, .3); while (lum(k) > .2) k = mix(k, Z3, .2);
  return { k, a, b, licht: mix(k, W3, .16), donker: mix(k, Z3, .5), groen: [70, 240, 140], oranje: [255, 158, 44], rood: [255, 70, 74], echt: 0 };
}
/* pb305: een cdj is in het echt zwart met weinig kleur: neutraal zwarte kast, en alleen de lampjes en het scherm in kleur */
const zwart = (K) => ({ ...K, k: mix([22, 23, 26], K.k, .22), licht: [58, 60, 66], donker: [9, 9, 11], echt: 1 });
const HOT = [[255, 62, 62], [40, 214, 220], [150, 226, 60], [226, 228, 232], [60, 226, 96], [255, 206, 50], [66, 120, 255], [226, 240, 70]];

/* ---------- de kijkhoek ----------
   g.op(X, Y, Z, fn): teken fn op het vlak van het apparaat, op hoogte Z. m = hoe dat vlak in beeld ligt, z = waar "omhoog" heen wijst. */
function kijk(x, ox, oy, s, m = [1, 0, 0, 1], z = [0, 0]) {
  const g = { x, s, m, z, px: s * Math.hypot(m[0], m[1]) };
  g.op = (X, Y, Z, fn) => { x.save(); x.transform(m[0] * s, m[1] * s, m[2] * s, m[3] * s, ox + s * (m[0] * X + m[2] * Y + z[0] * Z), oy + s * (m[1] * X + m[3] * Y + z[1] * Z)); fn(x); x.restore(); };
  g.stap = (d) => Math.max(1, Math.ceil(Math.hypot(z[0], z[1]) * Math.abs(d) * s / .8));
  return g;
}
const rr = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else { x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); } };
const cir = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); };
const lin = (x, a, b, c, d, st) => { const q = x.createLinearGradient(a, b, c, d); st.forEach(([o, k, l]) => q.addColorStop(o, css(k, l))); return q; };
const rad = (x, a, b, r0, r1, st) => { const q = x.createRadialGradient(a, b, r0, a, b, r1); st.forEach(([o, k, l]) => q.addColorStop(o, css(k, l))); return q; };
const con = (x, h, st) => { if (!x.createConicGradient) return css(mix(st[0][1], st[1][1], .5)); const q = x.createConicGradient(h, 0, 0); st.forEach(([o, k, l]) => q.addColorStop(o, css(k, l))); return q; };
const metaal = (x, a, b, h = -.6) => con(x, h, [[0, b], [.09, a], [.2, mix(a, b, .5)], [.3, a], [.42, a], [.5, b], [.6, a], [.7, mix(a, b, .45)], [.8, a], [.92, a], [1, b]]);   // geborsteld, met glansbanen
function schaduw(g, X, Y, r, d = .35, a = .55) { g.op(X + d * r * .5, Y + d * r, 0, x => { x.fillStyle = rad(x, 0, 0, r * .55, r * 1.35, [[0, Z3, a], [.55, Z3, a * .55], [1, Z3, 0]]); cir(x, 0, 0, r * 1.35); x.fill(); }); }
function gloed(g, X, Y, Z, r, c, a = .5) { g.op(X, Y, Z, x => { x.globalCompositeOperation = 'lighter'; x.fillStyle = rad(x, 0, 0, 0, r, [[0, c, a], [.35, c, a * .42], [.7, c, a * .1], [1, c, 0]]); x.fillRect(-r, -r, 2 * r, 2 * r); }); }
function rol(g, X, Y, r, z0, z1, a, b, r1 = r) { const n = g.stap(z1 - z0); for (let i = 0; i <= n; i++) g.op(X, Y, z0 + (z1 - z0) * i / n, x => { const q = r + (r1 - r) * i / n; x.fillStyle = lin(x, -q, 0, q, 0, [[0, mix(a, W3, .1)], [.22, mix(a, W3, .22)], [.5, a], [1, b]]); cir(x, 0, 0, q); x.fill(); }); }
function blok(g, X, Y, w, h, z0, z1, r, a, b) { const n = g.stap(z1 - z0); for (let i = 0; i <= n; i++) g.op(X, Y, z0 + (z1 - z0) * i / n, x => { x.fillStyle = lin(x, 0, 0, w, h, [[0, mix(a, b, .3 + .4 * (1 - i / n))], [1, b]]); rr(x, 0, 0, w, h, r); x.fill(); }); }
function letter(g, X, Y, t, h, c, a = .7, al = 'center', w = 600) { if (h * g.px < 3.2) return; g.op(X, Y, 0, x => { x.font = `${w} ${h}px "Outfit", "Helvetica Neue", Arial, sans-serif`; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = css(c, a); x.fillText(t, 0, 0); }); }

/* ---------- onderdelen ---------- */
function knop(g, X, Y, r, v, K, o = {}) {   // draaiknop: schaalstreepjes, rand, geribbelde dop, witte wijzer
  const h = -Math.PI * 1.25 + v * Math.PI * 1.5, dop = o.dop || mix(K.k, Z3, .25);
  g.op(X, Y, 0, x => { x.strokeStyle = css(W3, .5); x.lineWidth = r * .07; x.lineCap = 'round'; for (let i = 0; i <= 10; i++) { const a = -Math.PI * 1.25 + i * Math.PI * .15, m = i % 5 ? 1.32 : 1.4; x.beginPath(); x.moveTo(Math.cos(a) * r * 1.22, Math.sin(a) * r * 1.22); x.lineTo(Math.cos(a) * r * m, Math.sin(a) * r * m); x.stroke(); } });
  if (o.led) g.op(X, Y, 0, x => { x.lineCap = 'round'; x.lineWidth = r * .13; x.strokeStyle = css(mix(o.led, Z3, .72)); x.beginPath(); x.arc(0, 0, r * 1.23, -Math.PI * 1.25, Math.PI * .25); x.stroke(); x.shadowColor = css(o.led); x.shadowBlur = r * .7 * g.px; x.strokeStyle = css(mix(o.led, W3, .25)); x.beginPath(); x.arc(0, 0, r * 1.23, -Math.PI * 1.25, h); x.stroke(); });
  schaduw(g, X, Y, r * 1.02, .5, .75); rol(g, X, Y, r, 0, r * .3, mix(dop, W3, .05), mix(dop, Z3, .5)); rol(g, X, Y, r * .84, r * .3, r * 1.0, mix(dop, W3, .08), mix(dop, Z3, .55), r * .76);
  g.op(X, Y, r * 1.0, x => { const q = r * .78; x.fillStyle = css(mix(dop, Z3, .35)); x.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, m = q * (i % 2 ? 1.035 : .97); x.lineTo(Math.cos(a) * m, Math.sin(a) * m); } x.fill();
    x.fillStyle = lin(x, -q * .7, -q * .7, q * .7, q * .7, [[0, mix(dop, W3, .3)], [.45, mix(dop, W3, .07)], [1, mix(dop, Z3, .35)]]); cir(x, 0, 0, q * .86); x.fill(); x.fillStyle = metaal(x, mix(dop, W3, .06), mix(dop, W3, .26)); x.globalAlpha = .55; cir(x, 0, 0, q * .74); x.fill(); x.globalAlpha = 1;
    x.strokeStyle = css(W3, .22); x.lineWidth = r * .03; x.beginPath(); x.arc(0, 0, q * .85, Math.PI * .95, Math.PI * 1.65); x.stroke();
    x.rotate(h); x.strokeStyle = css(o.wijzer || [246, 248, 252]); x.lineCap = 'round'; x.lineWidth = r * .13; x.beginPath(); x.moveTo(q * .3, 0); x.lineTo(q * .9, 0); x.stroke(); });
}
function fader(g, X, Y, l, v, K, o = {}) {   // schuif; staand (Y = boven) of liggend (o.lig)
  const L = o.lig, b = o.b || l * .13, d = b * 1.05, p = (t) => (L ? [X + t, Y] : [X, Y + t]);
  g.op(X, Y, 0, x => { x.strokeStyle = css(W3, .34); x.lineWidth = b * .045; for (let i = 0; i <= 10; i++) { const t = i / 10 * l, m = i % 5 ? .62 : .82; for (const s of [1, -1]) { x.beginPath(); if (L) { x.moveTo(t, s * b * .36); x.lineTo(t, s * b * m); } else { x.moveTo(s * b * .36, t); x.lineTo(s * b * m, t); } x.stroke(); } }
    x.lineCap = 'round'; x.strokeStyle = css(W3, .13); x.lineWidth = b * .3; x.beginPath(); x.moveTo(b * .03, b * .04); x.lineTo(L ? l + b * .03 : b * .03, L ? b * .04 : l + b * .04); x.stroke(); x.strokeStyle = '#030406'; x.lineWidth = b * .24; x.beginPath(); x.moveTo(0, 0); x.lineTo(L ? l : 0, L ? 0 : l); x.stroke();
    if (o.led) { x.strokeStyle = css(o.led); x.shadowColor = css(o.led); x.shadowBlur = b * .5 * g.px; x.lineWidth = b * .1; x.beginPath(); x.moveTo(0, L ? 0 : l); x.lineTo(L ? l * v : 0, L ? 0 : l * (1 - v)); x.stroke(); } });
  const [a, c] = p(l * (L ? v : 1 - v)), w = L ? d * .82 : b * 1.5, h = L ? b * 1.5 : d * .82, kap = o.kap || mix(K.k, W3, .1);
  g.op(a, c, 0, x => { x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = b * .45 * g.px; x.shadowOffsetX = b * .12 * g.px; x.shadowOffsetY = b * .28 * g.px; x.fillStyle = '#000'; rr(x, -w / 2, -h / 2, w, h, b * .12); x.fill(); });
  blok(g, a - w / 2, c - h / 2, w, h, 0, b * .55, b * .12, mix(kap, W3, .08), mix(kap, Z3, .55));
  g.op(a, c, b * .55, x => { const s = [[0, mix(kap, W3, .3)], [.3, mix(kap, W3, .05)], [.44, mix(kap, Z3, .5)], [.56, mix(kap, Z3, .5)], [.7, mix(kap, W3, .16)], [1, mix(kap, Z3, .35)]]; x.fillStyle = L ? lin(x, -w / 2, 0, w / 2, 0, s) : lin(x, 0, -h / 2, 0, h / 2, s); rr(x, -w / 2, -h / 2, w, h, b * .12); x.fill();
    x.fillStyle = css(o.streep || W3, .95); if (L) x.fillRect(-w * .045, -h / 2, w * .09, h); else x.fillRect(-w / 2, -h * .045, w, h * .09); x.strokeStyle = css(W3, .18); x.lineWidth = b * .03; rr(x, -w / 2, -h / 2, w, h, b * .12); x.stroke(); });
}
function pad(g, X, Y, w, h, c, aan, K) {   // rubberen pad met licht van binnen
  g.op(X, Y, 0, x => { x.fillStyle = 'rgba(0,0,0,.85)'; rr(x, -w * .04, -h * .04, w * 1.08, h * 1.08, w * .13); x.fill(); }); if (aan > .3) gloed(g, X + w / 2, Y + h / 2, 0, w * 1.1, c, .34 * aan);
  const rub = mix(K.k, Z3, .1), vol = mix(rub, c, .12 + .72 * aan); blok(g, X, Y, w, h, 0, w * .1, w * .11, mix(vol, W3, .05), mix(vol, Z3, .45));
  g.op(X, Y, w * .1, x => { x.fillStyle = rad(x, w * .5, h * .5, 0, w * .75, [[0, mix(vol, W3, .4 * aan)], [.55, vol], [1, mix(vol, Z3, .28)]]); rr(x, 0, 0, w, h, w * .11); x.fill(); x.strokeStyle = css(mix(c, W3, .35), .3 + .6 * aan); x.lineWidth = w * .035; rr(x, w * .03, h * .03, w * .94, h * .94, w * .09); x.stroke(); x.fillStyle = lin(x, 0, 0, 0, h * .5, [[0, W3, .2], [1, W3, 0]]); rr(x, w * .07, h * .06, w * .86, h * .3, w * .07); x.fill(); });
}
function toets(g, X, Y, w, h, c, aan, K) {   // klein knopje
  g.op(X, Y, 0, x => { x.fillStyle = 'rgba(0,0,0,.8)'; rr(x, -h * .08, -h * .06, w + h * .16, h * 1.22, h * .24); x.fill(); }); if (aan) gloed(g, X + w / 2, Y + h / 2, 0, w * .95, c, .4);
  blok(g, X, Y, w, h, 0, h * .18, h * .2, K.licht, K.donker); g.op(X, Y, h * .18, x => { const f = aan ? mix(c, W3, .12) : mix(K.k, W3, .1); x.fillStyle = lin(x, 0, 0, 0, h, [[0, mix(f, W3, .25)], [1, mix(f, Z3, .22)]]); rr(x, 0, 0, w, h, h * .2); x.fill(); });
}
function start(g, X, Y, r, c, soort, K, aan = 1) {   // grote CUE- of PLAY-knop: geborsteld zwart metaal in een brede lichtring
  schaduw(g, X, Y, r, .3, .8); rol(g, X, Y, r, 0, r * .16, [40, 41, 46], [8, 8, 10]); if (aan) gloed(g, X, Y, r * .16, r * 1.8, c, .24);
  g.op(X, Y, r * .16, x => { x.fillStyle = '#040405'; cir(x, 0, 0, r); x.fill(); x.strokeStyle = css(aan ? mix(c, W3, .14) : mix(c, Z3, .6)); x.lineWidth = r * .13; x.shadowColor = css(c); x.shadowBlur = aan ? r * .3 * g.px : 0; cir(x, 0, 0, r * .9); x.stroke(); x.shadowBlur = 0; x.fillStyle = metaal(x, [34, 35, 39], [104, 107, 115], -.9); cir(x, 0, 0, r * .8); x.fill(); x.fillStyle = lin(x, 0, -r * .8, 0, r * .8, [[0, W3, .1], [.5, Z3, .05], [1, Z3, .4]]); cir(x, 0, 0, r * .8); x.fill(); x.strokeStyle = css(W3, .25); x.lineWidth = r * .02; cir(x, 0, 0, r * .79); x.stroke();
    x.fillStyle = css([240, 243, 248], .96); if (soort === 'play') { const d = r * .06; x.beginPath(); x.moveTo(-r * .34 + d, -r * .19); x.lineTo(-r * .02 + d, 0); x.lineTo(-r * .34 + d, r * .19); x.fill(); x.fillRect(r * .06 + d, -r * .19, r * .08, r * .38); x.fillRect(r * .22 + d, -r * .19, r * .08, r * .38); } else { x.font = `700 ${r * .36}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CUE', 0, r * .03); } });
}
function meter(g, X, Y, w, h, v, K) { const n = Math.max(8, Math.min(16, Math.round(h * g.px / 5))), q = h / n; g.op(X, Y, 0, x => { x.fillStyle = 'rgba(0,0,0,.75)'; rr(x, -w * .25, -q * .3, w * 1.5, h + q * .4, w * .2); x.fill(); for (let i = 0; i < n; i++) { const t = i / n, on = t < v, c = t > .86 ? K.rood : t > .66 ? K.oranje : K.groen; x.shadowColor = css(c); x.shadowBlur = on ? w * .8 * g.px : 0; x.fillStyle = css(on ? mix(c, W3, .12) : mix(c, Z3, .84)); x.fillRect(0, h - (i + .85) * q, w, q * .66); } }); }
function golf(x, w, h, R, a, b, K, dicht, o = {}) {   // geluidsgolf zoals op een dj-scherm: bas, midden en hoog over elkaar; elk stuk van het nummer heeft zijn eigen kleur (couplet warm, drop koel)
  const n = Math.round(clamp(dicht || w, 40, 1100)), F = [R() * 9, R() * 9, R() * 9], maat = o.maten || 14, W0 = mix(W3, b, .16), kn = o.knip ?? .5;
  for (let i = 0; i < n; i++) { const t = i / n, m = t * maat, slag = Math.pow(1 - m % 1, 1.7), tik = Math.pow(1 - (m * 4 + .5) % 1, 3), zin = .72 + .28 * Math.sin(t * 9 + F[0]), ruis = .55 + .45 * R(), koel = o.heel ? .5 + .5 * Math.sin(t * 11 + F[2]) > .55 : t > kn, L = koel ? a : b;
    const v = clamp((.36 + .72 * slag + .2 * tik) * zin * ruis + .06), X = t * w, q = w / n * .82, st = (k, c, al = 1) => { const e = v * k * h * .48; x.fillStyle = css(c, al); x.fillRect(X, h / 2 - e, q, e * 2); };
    st(1, koel ? mix(L, Z3, .12) : L, .96); st(koel ? .66 : .78, koel ? mix(a, W3, .3) : mix(b, W3, .42)); st((koel ? .22 : .46) * (.6 + .6 * tik), koel ? mix(a, W3, .72) : W0); }
}
function scherm(g, X, Y, w, h, R, K, o = {}) {   // het scherm van een speler: titelbalk, overzicht, grote golf met rode streep, tijd en bpm
  g.op(X, Y, 0, x => { x.fillStyle = lin(x, 0, 0, w, h, [[0, mix(K.k, Z3, .65)], [1, mix(K.k, Z3, .85)]]); rr(x, -h * .05, -h * .05, w + h * .1, h * 1.1, h * .05); x.fill(); x.strokeStyle = css(W3, .16); x.lineWidth = h * .01; x.stroke();
    x.save(); rr(x, 0, 0, w, h, h * .025); x.clip(); x.fillStyle = '#040508'; x.fillRect(0, 0, w, h);
    const px = g.px, tx = (t, a, b, s, c, al = 'left', we = 600) => { if (s * px < 3.6) return; x.font = `${we} ${s}px "Outfit", Arial, sans-serif`; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = css(c); x.fillText(t, a, b); }, vak = (a, b, c, d, k, al = 1) => { x.fillStyle = css(k, al); rr(x, a, b, c, d, d * .16); x.fill(); };
    const groot = h * px > 90 && w > h * 1.25, bpm = o.bpm || '124.3', ptr = (y0, y1, X0) => { x.fillStyle = css(K.rood); x.fillRect(X0 - w * .0022, y0, w * .0044, y1 - y0); };
    if (groot) {   // groot genoeg om alles te lezen
      const f = h * .1; vak(0, 0, w, f, [22, 24, 30]); vak(w * .012, f * .12, f * .76, f * .76, mix(K.a, Z3, .3)); hoes(x, w * .012 + f * .95, f * .12, f * .76, K); tx('✓ ' + (o.titel || 'Midnight Signal (Original Mix)'), w * .02 + f * 1.9, f * .3, f * .4, W3); tx('07:29   ' + bpm.replace(/\.\d/, '.0') + '   Cm', w * .02 + f * 1.9, f * .74, f * .32, [214, 218, 226]); for (let i = 0; i < 3; i++) { vak(w * (.6 + i * .087), f * .12, w * .078, f * .76, [48, 51, 60]); tx(['BEAT', 'KEY', 'BEAT'][i], w * (.639 + i * .087), f * .33, f * .26, W3, 'center'); tx(['LOOP', 'SHIFT', 'JUMP'][i], w * (.639 + i * .087), f * .68, f * .26, W3, 'center'); }
      tx('04.1 Bars', w * .1, h * .145, h * .036, K.b); tx('00.1 Bars', w * .1, h * .185, h * .036, K.rood); x.save(); x.translate(w * .23, h * .145); golf(x, w * .75, h * .055, R, K.a, K.b, K, w * px * .4, { maten: 30, heel: 1 }); x.restore();
      const y0 = h * .27, y1 = h * .6; x.fillStyle = css(W3, .5); for (let i = 1; i < 28; i++) { const q = i % 4 === 2 ? .024 : .011; x.fillStyle = i % 4 === 2 ? css(K.rood, .9) : css(W3, .45); x.fillRect(i / 28 * w, y0 - q * h, w * .0022, q * h); x.fillRect(i / 28 * w, y1 + h * .005, w * .0022, q * h); }
      x.save(); x.translate(0, y0); golf(x, w, y1 - y0, R, K.a, K.b, K, w * px / 1.7, { knip: .52 }); x.restore(); ptr(y0 - h * .045, y1 + h * .03, w / 2); x.fillStyle = css(K.rood); x.beginPath(); x.moveTo(w * .49, y0 - h * .05); x.lineTo(w * .51, y0 - h * .05); x.lineTo(w * .5, y0 - h * .02); x.fill(); x.fillStyle = css(W3); x.beginPath(); x.moveTo(w * .49, y1 + h * .055); x.lineTo(w * .51, y1 + h * .055); x.lineTo(w * .5, y1 + h * .025); x.fill();
      const y = h * .74, kl = [150, 156, 168]; x.strokeStyle = css(W3, .8); x.lineWidth = h * .004; rr(x, w * .02, h * .7, w * .06, h * .085, h * .01); x.stroke(); tx('PLAYER', w * .05, h * .675, h * .026, kl, 'center'); tx(String(o.nr || 1), w * .05, h * .744, h * .062, W3, 'center'); tx('TRACK', w * .11, h * .675, h * .026, kl); tx('25', w * .11, h * .744, h * .062, W3); vak(w * .195, h * .7, w * .085, h * .034, K.a); tx('BEAT SYNC', w * .2375, h * .718, h * .022, Z3, 'center', 700); tx('AUTO CUE', w * .2375, h * .765, h * .024, W3, 'center');
      tx('TIME', w * .47, h * .675, h * .026, kl, 'center'); tx('02:35', w * .505, y, h * .09, W3, 'right'); tx('.000', w * .507, y + h * .008, h * .058, W3); tx('TEMPO', w * .72, h * .675, h * .026, kl, 'center'); tx('+ 0.25%', w * .72, y, h * .058, W3, 'center'); x.strokeStyle = css(W3, .8); rr(x, w * .84, h * .692, w * .14, h * .095, h * .01); x.stroke(); tx('BPM', w * .86, h * .675, h * .026, kl); tx(bpm, w * .97, y + h * .002, h * .072, W3, 'right');
      x.save(); x.translate(w * .1, h * .86); golf(x, w * .77, h * .085, R, K.a, K.b, K, w * px * .4, { maten: 40, heel: 1 }); x.fillStyle = css(W3, .16); x.fillRect(0, 0, w * .3, h * .085); ptr(-h * .01, h * .1, w * .3); x.restore(); HOT.forEach((c, i) => { x.fillStyle = css(c); x.fillRect(w * (.105 + i * .099), h * .828, w * .012, h * .02); }); tx('KEY', w * .945, h * .86, h * .026, kl, 'center'); tx('Cm', w * .945, h * .91, h * .06, W3, 'center');
    } else {   // klein: alleen wat je op die maat echt ziet
      const f = h * .16, n = o.rijen || 1, rh = (h - f * 1.35) / n; vak(0, 0, w, f, [24, 26, 33]); tx(typeof o.nr === 'string' ? o.nr : 'DECK ' + (o.nr || 1), h * .05, f * .54, f * .62, mix(K.a, W3, .35)); tx(bpm, w - h * .05, f * .54, f * .7, W3, 'right'); if (w > h * 1.8) { x.fillStyle = css(W3, .32); x.fillRect(w * .32, f * .4, w * .3, f * .22); }
      for (let i = 0; i < n; i++) { x.save(); x.translate(0, f * 1.18 + i * rh); golf(x, w, rh * .92, R, K.a, K.b, K, w * px / 1.8, { maten: 8 + i * 2, knip: i % 2 ? .4 : .54 }); ptr(0, rh * .94, w / 2); x.restore(); }
    }
    x.fillStyle = lin(x, 0, 0, w * .7, h, [[0, W3, .09], [.42, W3, .02], [.43, W3, 0], [1, W3, 0]]); x.fillRect(0, 0, w, h); x.restore(); });
  gloed(g, X + w / 2, Y + h / 2, 0, w * .62, K.a, .05);
}
function hoes(x, X, Y, s, K) {   // klein hoesje: zon achter golven
  x.save(); rr(x, X, Y, s, s, s * .06); x.clip(); hoesvlak(x, X, Y, s, K); x.restore();
}
function hoesvlak(x, X, Y, s, K) { const ro = [236, 52, 120]; x.fillStyle = lin(x, X, Y, X + s, Y + s, [[0, mix(ro, Z3, .55)], [.5, ro], [1, mix(K.b, ro, .25)]]); x.fillRect(X, Y, s, s); for (const [a, b, r, c] of [[.68, .3, .24, mix(K.b, W3, .35)], [.2, .9, .5, mix(ro, Z3, .5)], [.82, 1.02, .5, mix(K.a, ro, .35)]]) { x.fillStyle = css(c, .92); cir(x, X + a * s, Y + b * s, r * s); x.fill(); } }
function jog(g, X, Y, R0, K, R, o = {}) {   // jogwheel: zwarte rubberen rand met vingerputjes, chromen randje, glanzend zwart plateau met groefjes, rond schermpje in het midden
  const r = R0, z1 = r * .07, rub = K.echt ? [34, 35, 39] : mix(K.k, [44, 46, 52], .6), licht = [214, 219, 228], ring = o.ring ?? !K.echt;
  schaduw(g, X, Y, r, .1, .9); g.op(X, Y, 0, x => { x.fillStyle = '#030304'; cir(x, 0, 0, r * 1.045); x.fill(); x.strokeStyle = con(x, .1, [[0, licht, .75], [.17, licht, .95], [.32, licht, .25], [.6, licht, .06], [.85, licht, .16], [1, licht, .75]]); x.lineWidth = r * .014; cir(x, 0, 0, r * 1.035); x.stroke(); });
  rol(g, X, Y, r, 0, z1, mix(rub, W3, .06), mix(rub, Z3, .6));
  g.op(X, Y, z1, x => { x.fillStyle = con(x, -2.6, [[0, mix(rub, W3, .16)], [.25, mix(rub, Z3, .1)], [.5, mix(rub, Z3, .42)], [.75, mix(rub, Z3, .05)], [1, mix(rub, W3, .16)]]); cir(x, 0, 0, r); x.fill();
    const n = 30, q = r * .888; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, c = Math.cos(a) * q, s = Math.sin(a) * q, d = r * .063; x.save(); x.translate(c, s); x.scale(1, 1); x.fillStyle = lin(x, -d, -d, d, d, [[0, Z3, .72], [.55, Z3, .3], [1, W3, .16]]); cir(x, 0, 0, d); x.fill(); x.fillStyle = css(mix(rub, Z3, .3)); cir(x, 0, 0, d * .8); x.fill(); x.fillStyle = lin(x, -d, -d, d, d, [[0, Z3, .5], [.6, W3, .02], [1, W3, .17]]); cir(x, 0, 0, d * .8); x.fill(); x.restore(); }
    x.fillStyle = '#020203'; cir(x, 0, 0, r * .79); x.fill(); x.strokeStyle = con(x, .4, [[0, licht, .9], [.12, licht, .55], [.3, licht, .18], [.5, licht, .3], [.62, licht, .95], [.72, licht, .4], [.88, licht, .16], [1, licht, .9]]); x.lineWidth = r * .016; cir(x, 0, 0, r * .79); x.stroke();
    if (ring) { x.shadowColor = css(K.a); x.shadowBlur = r * .07 * g.px; x.strokeStyle = css(mix(K.a, W3, .28)); x.lineWidth = r * .017; cir(x, 0, 0, r * .762); x.stroke(); x.stroke(); x.shadowBlur = 0; } });
  if (ring) gloed(g, X, Y, z1, r * 1.15, K.a, .1); const z2 = z1 + r * .02;
  g.op(X, Y, z2, x => { const p = r * .738; x.fillStyle = '#0b0c0e'; cir(x, 0, 0, p); x.fill();
    x.fillStyle = con(x, -.85, [[0, W3, .26], [.04, W3, .12], [.11, W3, .02], [.38, W3, 0], [.46, W3, .07], [.5, W3, .2], [.545, W3, .07], [.62, W3, 0], [.88, W3, .02], [.96, W3, .13], [1, W3, .26]]); cir(x, 0, 0, p); x.fill();
    const m = Math.round(clamp(p * .6 * g.px / 2.6, 6, 46)); for (let i = 0; i < m; i++) { const q = p * (.45 + .53 * i / m); x.strokeStyle = css(Z3, .5); x.lineWidth = p * .53 / m * .5; cir(x, 0, 0, q); x.stroke(); } x.strokeStyle = css(W3, .2); x.lineWidth = r * .006; cir(x, 0, 0, p * .992); x.stroke();
    // midden: lichtboogjes, witte ring en hoes
    const q = p * .43, b = (r0, a0, a1, l, c, gl) => { x.strokeStyle = css(c); x.lineWidth = l; x.shadowColor = css(c); x.shadowBlur = gl ? q * .16 * g.px : 0; x.beginPath(); x.arc(0, 0, r0, a0, a1); x.stroke(); x.shadowBlur = 0; };
    x.fillStyle = '#050608'; cir(x, 0, 0, q); x.fill(); x.strokeStyle = css(W3, .14); x.lineWidth = q * .02; x.stroke(); const s = .42; b(q * .87, -s, s, q * .17, K.a, 1); b(q * .87, Math.PI - s, Math.PI + s, q * .17, K.a, 1);
    if (q * g.px > 34) { x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${q * .1}px Arial, sans-serif`; for (const [t, a, c] of [['MODE', -Math.PI / 2, W3], ['SYNC', Math.PI * .66, W3], ['MASTER', Math.PI * .34, K.oranje], ['SLIP', -Math.PI * .75, K.rood], ['CDJ', -Math.PI * .25, K.a]]) { x.save(); x.translate(Math.cos(a) * q * .87, Math.sin(a) * q * .87); x.rotate(a + (a > 0 ? -Math.PI / 2 : Math.PI / 2)); x.fillStyle = css(c, .9); x.fillText(t, 0, 0); x.restore(); } }
    b(q * .66, 0, TAU, q * .13, [238, 240, 245]); const h = o.hoek ?? (R() * 5 - 2.4); x.save(); x.rotate(h); x.fillStyle = '#050608'; x.fillRect(q * .54, -q * .045, q * .3, q * .09); x.fillStyle = css(W3); x.fillRect(q * .6, -q * .022, q * .27, q * .044); x.restore();
    x.save(); cir(x, 0, 0, q * .56); x.clip(); hoesvlak(x, -q * .56, -q * .56, q * 1.12, K); if (q * g.px > 15 && o.bpm !== '') { x.fillStyle = 'rgba(0,0,0,.34)'; x.fillRect(-q, -q * .15, q * 2, q * .3); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = css(W3); x.font = `800 ${q * .23}px "Outfit", Arial, sans-serif`; x.fillText(o.bpm ?? '124.3', 0, q * .015); } x.restore();
    x.fillStyle = lin(x, -q, -q, q * .4, q * .6, [[0, W3, .15], [.5, W3, .02], [.51, W3, 0], [1, W3, 0]]); cir(x, 0, 0, q); x.fill(); });
}
function hot(g, X, Y, w, h, c, t, K, aan = 1) {   // hot-cue-knop: zwart kapje, gekleurde letter en streepje licht
  if (aan) gloed(g, X + w / 2, Y + h * .72, 0, w * .75, c, .2); g.op(X, Y, 0, x => { x.fillStyle = '#020203'; rr(x, -h * .1, -h * .1, w + h * .2, h * 1.24, h * .16); x.fill(); x.fillStyle = lin(x, 0, 0, 0, h, [[0, [50, 52, 58]], [.5, [32, 33, 37]], [1, [20, 21, 24]]]); rr(x, 0, 0, w, h, h * .1); x.fill(); x.strokeStyle = css(W3, .24); x.lineWidth = h * .035; x.stroke();
    x.fillStyle = css(aan ? c : mix(c, Z3, .6)); x.shadowColor = css(c); x.shadowBlur = aan ? h * .3 * g.px : 0; x.fillRect(w * .1, h * .74, w * .8, h * .1); x.shadowBlur = 0; if (h * g.px > 11) { x.font = `700 ${h * .36}px Arial, sans-serif`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(t, w * .1, h * .3); } });
}
function rond(g, X, Y, r, K, o = {}) {   // rond knopje, met of zonder lichtring; o.t = teken erop
  g.op(X, Y, 0, x => { x.fillStyle = '#020203'; cir(x, r * .05, r * .1, r * 1.16); x.fill(); if (o.c) { x.shadowColor = css(o.c); x.shadowBlur = r * .5 * g.px; x.strokeStyle = css(mix(o.c, W3, .1)); x.lineWidth = r * .17; cir(x, 0, 0, r * .95); x.stroke(); x.shadowBlur = 0; } const q = o.c ? r * .82 : r; x.fillStyle = lin(x, -q, -q, q, q, [[0, [92, 94, 100]], [.4, [44, 45, 50]], [1, [14, 14, 17]]]); cir(x, 0, 0, q); x.fill(); x.fillStyle = metaal(x, [30, 31, 35], [66, 68, 74]); cir(x, 0, 0, q * .84); x.fill();
    if (o.t && r * g.px > 5) { x.fillStyle = css(o.k || W3, .95); if (o.t === '<' || o.t === '>') { const m = o.t === '<' ? -1 : 1; x.beginPath(); for (const d of [-.32, .12]) { x.moveTo(m * q * d, -q * .26); x.lineTo(m * q * (d + .38), 0); x.lineTo(m * q * d, q * .26); } x.fill(); } else { x.font = `700 ${q * .8}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.t, 0, q * .06); } } });
}
function vlakje(g, X, Y, w, h, t, c, K, aan = 0) {   // plat drukknopje met opschrift
  g.op(X, Y, 0, x => { x.fillStyle = '#020203'; rr(x, -h * .08, -h * .08, w + h * .16, h * 1.2, h * .12); x.fill(); x.fillStyle = aan ? css(mix(c, Z3, .1)) : lin(x, 0, 0, 0, h, [[0, [48, 50, 56]], [1, [24, 25, 29]]]); rr(x, 0, 0, w, h, h * .1); x.fill(); x.strokeStyle = css(W3, .16); x.lineWidth = h * .03; x.stroke(); const l = t.split('|'), f = Math.min(h * (l.length > 1 ? .3 : .42), w / Math.max(...l.map(q => q.length)) * 1.45); if (f * g.px < 3.6) { x.fillStyle = css(aan ? Z3 : c, .8); x.fillRect(w * .2, h * .44, w * .6, h * .12); return; } x.font = `700 ${f}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = css(aan ? Z3 : c); l.forEach((q, i) => x.fillText(q, w / 2, h * (l.length > 1 ? .32 + i * .38 : .53))); });
}
function vinyl(g, X, Y, r, K, R, z, o = {}) {   // langspeelplaat: groeven, glans die met het licht meedraait, label
  const N = [15, 15, 18], lab = o.label || K.b; g.op(X, Y, z, x => { x.fillStyle = css(N); cir(x, 0, 0, r); x.fill();
    x.fillStyle = con(x, -.95, [[0, W3, .34], [.035, W3, .12], [.09, W3, 0], [.4, W3, 0], [.46, W3, .1], [.5, W3, .3], [.535, W3, .1], [.6, W3, 0], [.9, W3, 0], [.965, W3, .12], [1, W3, .34]]); cir(x, 0, 0, r * .985); x.fill(); x.fillStyle = con(x, .5, [[0, K.a, .2], [.06, K.a, 0], [.46, K.a, 0], [.5, K.b, .18], [.56, K.b, 0], [.95, K.a, 0], [1, K.a, .2]]); x.fill();
    const n = Math.round(clamp(r * g.px / 2.4, 14, 74)); for (let i = 0; i < n; i++) { const q = r * (.4 + .57 * i / n), br = [.17, .43, .7].some(b => Math.abs(i / n - b) < .55 / n); x.strokeStyle = css(br ? W3 : Z3, br ? .2 : .3 + .25 * R()); x.lineWidth = r * .57 / n * (br ? .5 : .5); cir(x, 0, 0, q); x.stroke(); }
    x.strokeStyle = css(W3, .3); x.lineWidth = r * .008; cir(x, 0, 0, r * .99); x.stroke();
    x.fillStyle = rad(x, 0, 0, 0, r * .35, [[0, mix(lab, W3, .22)], [1, mix(lab, Z3, .12)]]); cir(x, 0, 0, r * .34); x.fill(); x.strokeStyle = css(mix(lab, Z3, .5), .8); x.lineWidth = r * .012; cir(x, 0, 0, r * .3); x.stroke(); x.save(); x.rotate(o.hoek ?? -.35); x.fillStyle = css(mix(lab, Z3, .72), .9); x.fillRect(-r * .2, -r * .17, r * .4, r * .035); x.fillRect(-r * .13, -r * .105, r * .26, r * .022); x.fillRect(-r * .22, r * .09, r * .16, r * .02); x.fillRect(-r * .22, r * .13, r * .12, r * .02); x.fillRect(r * .08, r * .09, r * .14, r * .02); x.restore();
    x.fillStyle = css([190, 194, 202]); cir(x, 0, 0, r * .024); x.fill(); x.fillStyle = '#000'; cir(x, 0, 0, r * .014); x.fill(); });
}
function schroef(g, X, Y, r) { g.op(X, Y, 0, x => { x.fillStyle = 'rgba(0,0,0,.6)'; cir(x, r * .15, r * .25, r * 1.15); x.fill(); x.fillStyle = metaal(x, [92, 96, 106], [190, 194, 204]); cir(x, 0, 0, r); x.fill(); x.rotate(.7); x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(-r * .7, -r * .13, r * 1.4, r * .26); x.fillRect(-r * .13, -r * .7, r * .26, r * 1.4); }); }
// de kast zelf: geborstelde plaat met afgeschuinde rand
function kast(g, w, h, d, r, K, R, los) {
  if (g.z[1]) blok(g, 0, 0, w, h, -d, 0, r, mix(K.k, W3, .06), mix(K.k, Z3, .62));
  g.op(0, 0, 0, x => { x.fillStyle = lin(x, 0, 0, w * .8, h, [[0, mix(K.k, W3, .13)], [.35, mix(K.k, W3, .03)], [1, mix(K.k, Z3, .32)]]); rr(x, 0, 0, w, h, r); x.fill(); x.save(); x.clip(); const n = Math.round(clamp(h * g.px * .8, 40, 900)); for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? css(W3, R() * .028) : css(Z3, R() * .07); x.fillRect(0, i / n * h, w, h / n); } x.restore();
    if (!los) { x.strokeStyle = lin(x, 0, 0, w, h, [[0, W3, .42], [.4, W3, .12], [1, Z3, .5]]); x.lineWidth = Math.min(w, h) * .009; rr(x, x.lineWidth / 2, x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth, r); x.stroke(); } });
}
const groef = (g, X, Y, w, h, r = 1) => g.op(X, Y, 0, x => { x.fillStyle = 'rgba(0,0,0,.2)'; rr(x, 0, 0, w, h, r); x.fill(); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = .5; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.09)'; x.lineWidth = .3; rr(x, .4, .4, w, h, r); x.stroke(); });
function kanaal(g, X, Y, h, r, K, R, i, o = {}) {   // één kanaal van de mixer: gain, hoog, midden, laag, filter, cue, meter en schuif
  const rij = ['TRIM', 'HI', 'MID', 'LOW', 'FILTER'].slice(o.kort ? 1 : 0), p = h * (o.deel || .6) / rij.length; r = Math.min(r, p * .3); rij.forEach((t, k) => { const y = Y + p * (k + .4), f = t === 'FILTER'; knop(g, X, y, r, f ? .5 + (R() - .5) * .5 : .36 + R() * .36, K, { led: f ? K.b : t === 'TRIM' ? null : K.a, dop: f ? mix(K.b, Z3, .6) : null }); letter(g, X, y + r * 1.78, t, r * .5, W3); });
  const y = Y + p * rij.length + r * .3; toets(g, X - r * .95, y, r * 1.9, r * .72, K.oranje, i % 2 === 0, K); letter(g, X, y + r * .37, 'CUE', r * .44, Z3, .85); const fy = y + r * 1.75, fh = Y + h - fy - r * .7; fader(g, X, fy, fh, .45 + R() * .5, K, { b: r * .95 }); meter(g, X + r * 1.42, fy, r * .28, fh, .45 + R() * .4, K);
}
const PADK = (K, R) => { const l = [K.a, K.b, K.groen, K.oranje, mix(K.a, K.b, .5), K.a, K.b, K.rood]; return () => l[Math.floor(R() * l.length)]; };
function pads(g, X, Y, w, h, nx, ny, K, R) { const c = PADK(K, R), q = Math.min(w / nx, h / ny) * .13, a = (w - q * (nx - 1)) / nx, b = (h - q * (ny - 1)) / ny; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pad(g, X + i * (a + q), Y + j * (b + q), a, b, c(), [.95, .5, .18, .75][Math.floor(R() * 4)], K); }

function vel(g, X, Y, w, h, r, K, R) {   // matzwarte bovenplaat met zacht licht van linksboven en een scherp randje
  g.op(X, Y, 0, x => { x.fillStyle = lin(x, 0, 0, w * .7, h, [[0, mix(K.k, W3, .085)], [.4, mix(K.k, W3, .02)], [1, mix(K.k, Z3, .3)]]); rr(x, 0, 0, w, h, r); x.fill(); x.strokeStyle = lin(x, 0, 0, w, h, [[0, W3, .42], [.4, W3, .16], [1, W3, .08]]); x.lineWidth = .35; rr(x, .17, .17, w - .35, h - .35, r); x.stroke(); });
}
function hotrij(g, X, Y, w, h, K, n = 8) { const st = w / n; for (let i = 0; i < n; i++) hot(g, X + i * st + st * .13, Y, st * .74, h, HOT[i], 'ABCDEFGH'[i], K); }
function tempo(g, X, Y, l, K, v = .5) {   // tempo-schuif: diepe gleuf, breed zwart kapje met wit streepje
  g.op(X, Y, 0, x => { x.fillStyle = lin(x, -3.300, 0, 3.300, 0, [[0, [12, 12, 14]], [.5, [26, 27, 31]], [1, [12, 12, 14]]]); rr(x, -3.300, -1.6, 6.6, l + 3.2, .5); x.fill(); x.strokeStyle = css(W3, .2); x.lineWidth = .2; x.stroke(); x.fillStyle = '#000'; rr(x, -.55, 0, 1.1, l, .5); x.fill(); x.fillStyle = css(W3, .5); for (let i = 0; i <= 20; i++) x.fillRect(-5 + (i % 5 ? .4 : 0), i / 20 * l - .08, i % 5 ? .7 : 1.1, .16); });
  const y = Y + l * v; g.op(X, y, 0, x => { x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 1.6 * g.px; x.shadowOffsetY = .8 * g.px; x.fillStyle = '#000'; rr(x, -2.6, -2.8, 5.2, 5.6, .3); x.fill(); }); blok(g, X - 2.6, y - 2.8, 5.2, 5.6, 0, 1.4, .3, [70, 72, 78], [10, 10, 12]);
  g.op(X, y, 1.4, x => { x.fillStyle = lin(x, 0, -2.8, 0, 2.8, [[0, [104, 107, 114]], [.3, [50, 52, 57]], [.45, [14, 14, 16]], [.55, [14, 14, 16]], [.7, [66, 68, 74]], [1, [26, 27, 30]]]); rr(x, -2.6, -2.8, 5.2, 5.6, .3); x.fill(); x.fillStyle = css(W3, .95); x.fillRect(-2.6, -.22, 5.2, .44); });
}
function bladerknop(g, X, Y, r, K) { schaduw(g, X, Y, r, .3, .8); rol(g, X, Y, r, 0, r * .5, [70, 72, 78], [10, 10, 12]); g.op(X, Y, r * .5, x => { x.fillStyle = metaal(x, [40, 41, 46], [176, 180, 190]); cir(x, 0, 0, r); x.fill(); x.fillStyle = '#0a0a0c'; cir(x, 0, 0, r * .62); x.fill(); x.shadowColor = css(W3); x.shadowBlur = r * .3 * g.px; x.strokeStyle = css(W3, .9); x.lineWidth = r * .07; cir(x, 0, 0, r * .58); x.stroke(); x.shadowBlur = 0; x.fillStyle = metaal(x, [96, 99, 106], [236, 239, 244], .3); cir(x, 0, 0, r * .48); x.fill(); }); }
function speler(g, ox, oy, K, R, o = {}) {   // alles wat op een cdj zit
  const p = (f, X, Y, ...a) => f(g, ox + X, oy + Y, ...a), L = (t, X, Y, h = 1.25, c = [206, 209, 216], al = 'center') => letter(g, ox + X, oy + Y, t, h, c, .85, al), lijn = (X, Y, w, h = .14) => g.op(ox + X, oy + Y, 0, x => { x.fillStyle = css(W3, .42); x.fillRect(0, 0, w, h); });
  // schermtoren
  const z = 2.2; if (g.z[1]) blok(g, ox + 12.2, oy, 75.6, 55.6, -4, z, 1, [52, 54, 60], [12, 12, 14]); g.op(ox + 12.2, oy, z, x => { x.fillStyle = lin(x, 0, 0, 60, 56, [[0, [44, 46, 51]], [.5, [27, 28, 32]], [1, [17, 18, 21]]]); rr(x, 0, 0, 75.6, 55.6, .9); x.fill(); x.strokeStyle = lin(x, 0, 0, 75, 55, [[0, W3, .5], [1, W3, .1]]); x.lineWidth = .3; x.stroke(); });
  const t = { ...g, op: (X, Y, Z, f) => g.op(X, Y, Z + z, f) }; ['SOURCE', 'BROWSE', 'TAG LIST', 'PLAYLIST', 'SEARCH', 'MENU'].forEach((q, i) => vlakje(t, ox + 18.3 + i * 10.92, oy + 3.4, 8.700, 2.6, q, i % 5 ? mix(K.a, W3, .1) : W3, K)); scherm(t, ox + 15.4, oy + 9.2, 69.4, 44.200, R, K, { nr: o.nr || 1, bpm: o.bpm, titel: o.titel });
  // links
  for (const [Y, q] of [[23.2, 'USB 1'], [36.7, 'USB 2']]) { L(q, 5.1, Y - 1.500); g.op(ox + 1.8, oy + Y, 0, x => { x.fillStyle = '#030304'; rr(x, 0, 0, 6.6, 5.4, .4); x.fill(); x.strokeStyle = css(W3, .35); x.lineWidth = .2; x.stroke(); x.fillStyle = lin(x, 0, .8, 0, 4.4, [[0, [66, 68, 74]], [1, [24, 25, 28]]]); rr(x, .8, 1, 5, 3.2, .3); x.fill(); x.strokeStyle = css(W3, .6); x.lineWidth = .16; rr(x, 1.700, 1.7, 3.2, 1.6, .2); x.stroke(); }); L('STOP', 5.1, Y + 7.4, 1.1); }
  p(vlakje, 3, 49, 4.4, 1.8, 'QUANTIZE', K.rood, K, 0); p(vlakje, 3, 53, 4.4, 1.8, 'SLIP', K.rood, K, 1); p(vlakje, 2, 58.2, 6.4, 3.2, 'CALL', W3, K);
  lijn(16.5, 56.7, 29.5); lijn(54, 56.7, 31); L('HOT CUE', 50, 56.7, 1.4); hotrij(g, ox + 15.6, oy + 58.2, 69, 3.7, K);
  L('IN/CUE', 5.1, 63.7); L('OUT', 12.4, 63.7); L('RELOOP/EXIT', 21.3, 63.7); p(rond, 5.1, 67, 2.2, K, { c: K.oranje }); p(rond, 12.4, 67, 2.2, K, { c: K.oranje }); p(rond, 21.3, 67, 2.1, K, { t: '•', k: K.oranje }); lijn(24, 67, 4); L('LOOP', 30.6, 67, 1.3);
  p(rond, 5.1, 74.8, 1.8, K, { t: '4', k: K.oranje }); p(rond, 12.4, 74.8, 1.8, K, { t: '8', k: K.oranje }); lijn(14.8, 74.8, 2.2); L('BEAT LOOP', 21.4, 74.8, 1.3); p(vlakje, 3.2, 80, 3.9, 3.3, '◄', W3, K); p(vlakje, 10.2, 80, 3.9, 3.3, '►', W3, K);
  g.op(ox + 2.6, oy + 88.8, 0, x => { x.fillStyle = '#040405'; rr(x, 0, 0, 10.8, 5.6, .4); x.fill(); x.strokeStyle = css(W3, .3); x.lineWidth = .18; x.stroke(); x.fillStyle = lin(x, 0, 1.2, 0, 4.4, [[0, [84, 86, 92]], [.5, [36, 37, 41]], [1, [16, 16, 19]]]); rr(x, .8, 1.3, 4.4, 3, .3); x.fill(); }); L('SLIP REV', 10.8, 90.1, .95); L('FWD', 10.8, 91.700, .95); L('REV', 10.8, 93.2, .95, K.rood);
  L('TRACK SEARCH', 8.2, 98.6); p(rond, 5, 102.2, 2, K, { t: '<' }); p(rond, 11.4, 102.2, 2, K, { t: '>' }); L('SEARCH', 8.2, 106.6); p(rond, 5, 110.1, 2, K, { t: '<' }); p(rond, 11.4, 110.1, 2, K, { t: '>' });
  p(start, 8.3, 120.9, 5.1, K.oranje, 'cue', K); p(start, 8.3, 134, 5.1, K.groen, 'play', K);
  // midden
  p(jog, 49.9, 101.2, 31, K, R, { hoek: -.75, bpm: o.bpm }); [[63.2, 1.3, '<'], [68.5, 1.3, '>'], [74.8, 1.6], [80, 1.3]].forEach(([X, r, q]) => p(rond, X, 67, r, K, { t: q })); L('CUE/LOOP CALL', 65.8, 63.7, 1.1); L('DELETE', 74.8, 63.7, 1.1); L('MEMORY', 81.2, 63.7, 1.1); p(knop, 77.300, 75.6, 2.2, .42, K, { dop: [26, 27, 30] }); L('JOG FEEL', 77.3, 71.4, 1.1);
  // rechts
  g.op(ox + 86.9, oy + 24.5, 0, x => { x.fillStyle = '#0a0a0c'; rr(x, 0, 0, 9.6, 23.5, 4); x.fill(); x.strokeStyle = css(W3, .28); x.lineWidth = .2; x.stroke(); }); L('BACK', 91.7, 26.9, 1); L('SHORTCUT', 91.7, 45.7, 1); p(bladerknop, 91.7, 36.3, 5, K); L('VINYL SPEED', 91.8, 54.4, 1.1); p(knop, 91.8, 59.8, 2.6, .3, K, { dop: [26, 27, 30] });
  p(vlakje, 86.6, 65.4, 5.2, 3.3, 'VINYL|CDJ', K.a, K); L('JOG', 95.6, 66.3, 1.1); L('MODE', 95.6, 68, 1.1); L('INST. DOUBLES', 91.8, 72, 1); p(vlakje, 86.4, 74, 5, 3.2, 'BEAT|SYNC', W3, K); p(vlakje, 92.4, 74, 5, 3.2, 'MASTER', K.oranje, K, 1); p(vlakje, 89, 79.2, 5.4, 2.4, 'KEY SYNC', mix(K.a, W3, .1), K); L('TEMPO', 91.8, 86.9, 1.2); p(rond, 91.8, 89.8, 1.2, K); L('MASTER TEMPO', 91.8, 93.700, 1.1); p(rond, 91.8, 96.500, 1.2, K, { t: '•', k: K.rood }); p(tempo, 92, 102.5, 32.500, K, .5); p(rond, 83.6, 119, 1.5, K); L('CDJ-3000X', 92, 139.4, 1.8, W3);
}

/* ---------- apparaten (maten in eigen eenheden, linksboven = 0,0) ---------- */
const APP = {
  djset: { w: 200, h: 104, d: 9, teken(g, K, R, los) {
    kast(g, 200, 104, 9, los ? 0 : 5, K, R, los); if (!los) for (const [a, b] of [[4, 4], [196, 4], [4, 100], [196, 100]]) schroef(g, a, b, 1.3);
    groef(g, 73, 4, 54, 96, 2);
    for (const m of [0, 1]) { const o = m * 127, bpm = m ? '126.5' : '128.0', rood = (n) => K.b; scherm(g, o + 14, 6, 46, 14, R, K, { nr: m + 1, bpm }); jog(g, o + 37, 47, 22.5, K, R, { nr: m + 1, bpm, stand: .3 + R() * .5 });
      fader(g, o + 67.5, 33, 44, .4 + R() * .3, K, { b: 4.6 }); letter(g, o + 67.5, 28.5, 'TEMPO', 1.9, W3);
      for (let i = 0; i < 3; i++) toets(g, o + 4, 26 + i * 6.5, 6.5, 3.4, rood(), i === 1, K); start(g, o + 9, 75, 4.6, K.oranje, 'cue', K); start(g, o + 9, 90, 5.4, K.groen, 'play', K); pads(g, o + 21, 76.5, 42, 21, 4, 2, K, R); knop(g, o + 7.5, 51, 2.3, .6, K, { led: K.b }); knop(g, o + 7.5, 61, 2.3, .4, K, { led: K.b }); }
    [85, 115].forEach((X, i) => kanaal(g, X, 7, 74, 3.7, K, R, i)); for (let i = 0; i < 4; i++) knop(g, 100, 14 + i * 12.5, 2.7, .3 + R() * .5, K, { led: i > 1 ? K.b : null }); ['MASTER', 'BOOTH', 'MIX', 'PHONES'].forEach((t, i) => letter(g, 100, 19.4 + i * 12.5, t, 1.6, W3)); meter(g, 98.2, 62, 1.3, 18, .7, K); meter(g, 100.6, 62, 1.3, 18, .62, K); fader(g, 86, 91.5, 28, .5, K, { lig: 1, b: 4.8 });
  } },
  mixer: { w: 92, h: 108, d: 10, teken(g, K, R) {
    kast(g, 92, 108, 10, 3.5, K, R); for (const [a, b] of [[3.6, 3.6], [88.4, 3.6], [3.6, 104.4], [88.4, 104.4]]) schroef(g, a, b, 1.3); groef(g, 5.5, 7, 62, 78, 2); groef(g, 70.5, 7, 16.500, 78, 2);
    for (let i = 0; i < 4; i++) { kanaal(g, 12.5 + i * 15, 9, 75, 3.75, K, R, i); letter(g, 12.5 + i * 15, 4.4, String(i + 1), 3, K.a, 1); }
    scherm(g, 72.5, 10, 12.5, 11, R, K, { nr: 'FX', bpm: '128' }); ['TIME', 'LEVEL', 'BOOTH'].forEach((t, i) => { knop(g, 78.8, 31 + i * 15.5, i ? 3.6 : 4.4, .35 + R() * .4, K, { led: K.b }); letter(g, 78.8, 38.6 + i * 15.3, t, 1.7, W3); }); toets(g, 73, 74, 11.5, 5.2, K.b, 1, K); letter(g, 78.8, 82, 'FX ON', 1.8, W3);
    fader(g, 21, 95.5, 32, .42, K, { lig: 1, b: 5.6 }); letter(g, 14, 95.5, 'A', 3.2, K.a, 1); letter(g, 60, 95.5, 'B', 3.2, K.b, 1); meter(g, 72, 90, 2, 13, .75, K); meter(g, 76, 90, 2, 13, .66, K); knop(g, 83, 96, 3.2, .7, K, { led: K.a });
  } },
  /* pb305: maten van een echte CDJ-3000X (1 = 1 % van de breedte): schermtoren boven, jogwheel midden onder, lussen en CUE/PLAY links, bladerknop en tempo rechts */
  cdj: { w: 100, h: 142, d: 9, teken(g, K0, R) { const K = zwart(K0);
    if (g.z[1]) blok(g, 0, 19.5, 100, 122.500, -9, 0, 1.6, mix(K.k, W3, .06), mix(K.k, Z3, .6)); vel(g, 0, 19.5, 100, 122.5, 1.6, K, R); g.op(20, 139, 0, x => { x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(60, 0); x.lineTo(62, 3); x.lineTo(-2, 3); x.fill(); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(0, -.25, 60, .25); });
    speler(g, 0, 0, K, R); } },
  draaitafel: { w: 118, h: 92, d: 9, teken(g, K, R) { kast(g, 118, 92, 9, 3, K, R); draai(g, 47, 46, 39, 101, 18, K, R); start(g, 11, 82, 5, K.a, 'play', K); toets(g, 21, 84.5, 6.5, 3.6, K.a, 1, K); toets(g, 29.5, 84.5, 6.5, 3.6, K.b, 0, K); fader(g, 107, 50, 34, .52, K, { b: 5.2 }); } },
  drumpad: { w: 92, h: 100, d: 11, teken(g, K, R) {
    kast(g, 92, 100, 11, 4, K, R); for (const [a, b] of [[3.8, 3.8], [88.2, 3.8], [3.8, 96.2], [88.2, 96.2]]) schroef(g, a, b, 1.2); scherm(g, 8, 8, 38, 20, R, K, { nr: 1, bpm: '92.0', rijen: 2 }); for (let i = 0; i < 4; i++) { knop(g, 55 + i * 9.4, 13, 3, .2 + R() * .6, K, { led: i % 2 ? K.b : K.a }); toets(g, 51.8 + i * 9.4, 22.6, 6.4, 3.8, i % 2 ? K.b : K.a, R() > .5, K); } pads(g, 8, 34, 60, 58, 4, 4, K, R);
    rol(g, 80, 45, 7.6, 0, 3.4, K.licht, K.donker); g.op(80, 45, 3.4, x => { x.fillStyle = metaal(x, mix(K.k, W3, .1), mix(K.k, W3, .5)); cir(x, 0, 0, 7.6); x.fill(); x.fillStyle = 'rgba(0,0,0,.45)'; cir(x, 3.6, -3, 1.7); x.fill(); }); for (let i = 0; i < 3; i++) toets(g, 73, 58 + i * 7, 14, 4.2, [K.a, K.b, K.oranje][i], i !== 1, K); start(g, 80, 86, 5.2, K.groen, 'play', K);
  } },
  synth: { w: 190, h: 74, d: 10, teken(g, K, R) {
    kast(g, 190, 74, 10, 3, K, R); const hout = [116, 68, 38]; for (const X of [0, 184]) { blok(g, X, 0, 6, 74, -10, 1.6, 1.2, mix(hout, W3, .06), mix(hout, Z3, .5)); g.op(X, 0, 1.6, x => { x.fillStyle = lin(x, 0, 0, 6, 0, [[0, mix(hout, W3, .22)], [1, mix(hout, Z3, .25)]]); rr(x, 0, 0, 6, 74, 1.2); x.fill(); x.strokeStyle = 'rgba(40,16,4,.35)'; x.lineWidth = .3; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(.6 + i * .75, 0); x.bezierCurveTo(i, 24, i * .6 + .8, 48, .5 + i * .8, 74); x.stroke(); } }); }
    scherm(g, 78, 6, 34, 15, R, K, { nr: 1, bpm: 'OSC' }); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) knop(g, 15 + i * 11, 9 + j * 13, 3.3, R(), K, { led: j ? K.b : K.a }); for (let i = 0; i < 7; i++) fader(g, 121 + i * 5.6, 6, 19, .2 + R() * .7, K, { b: 2.9, led: i % 2 ? K.b : K.a }); for (let i = 0; i < 2; i++) knop(g, 168 + i * 9, 9, 3, R(), K, { led: K.a }); for (let i = 0; i < 4; i++) toets(g, 164.500 + i * 4.6, 19, 3.7, 3, i % 2 ? K.b : K.a, R() > .4, K);
    const n = 25, a = 166 / n; g.op(10, 31, 0, x => { x.fillStyle = '#040406'; x.fillRect(-1, -1.5, 168, 42); }); for (const X of [177.5]) { blok(g, X, 36, 4.6, 26, 0, 1.8, 1.6, K.licht, K.donker); g.op(X, 47, 1.8, x => { x.fillStyle = css(K.a); x.fillRect(.4, 0, 3.8, .9); }); }
    for (let i = 0; i < n; i++) { const X = 10 + i * a, laag = i === 6 || i === 8 || i === 10, z = laag ? .4 : 2; blok(g, X + .2, 31, a - .4, 40, -1, z, .7, [238, 238, 234], [150, 152, 160]); g.op(X + .2, 31, z, x => { x.fillStyle = lin(x, 0, 0, 0, 40, [[0, [186, 188, 196]], [.35, [236, 237, 238]], [1, [252, 252, 250]]]); rr(x, 0, 0, a - .4, 40, .7); x.fill(); if (laag) { x.fillStyle = css(K.a, .34); x.fill(); } }); }
    for (let i = 0; i < n - 1; i++) if (![2, 6].includes(i % 7)) { const X = 10 + (i + 1) * a - a * .3; g.op(X, 31, 2, x => { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(.4, 0, a * .72, 26.500); }); blok(g, X, 31, a * .6, 25, 2, 5, .6, [46, 46, 52], [6, 6, 9]); g.op(X, 31, 5, x => { x.fillStyle = lin(x, 0, 0, a * .6, 25, [[0, [78, 80, 90]], [.35, [30, 30, 36]], [1, [16, 16, 20]]]); rr(x, 0, 0, a * .6, 25, .6); x.fill(); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(a * .08, 21.500, a * .44, 1.4); }); }
  } }
};
function draai(g, X, Y, r, ax, ay, K, R) {   // plateau met plaat en arm; ax, ay = het draaipunt van de arm
  const alu = [176, 180, 190]; schaduw(g, X, Y, r, .1, .8); rol(g, X, Y, r, 0, r * .09, mix(alu, Z3, .2), mix(alu, Z3, .72)); g.op(X, Y, r * .09, x => { x.fillStyle = metaal(x, mix(alu, Z3, .4), mix(alu, W3, .4)); cir(x, 0, 0, r); x.fill(); for (let q = 0; q < 2; q++) for (let i = 0, n = 90; i < n; i++) { const a = i / n * TAU; x.fillStyle = q ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.7)'; cir(x, Math.cos(a) * r * (.972 - q * .022), Math.sin(a) * r * (.972 - q * .022), r * .0078); x.fill(); } });
  gloed(g, X - r * .72, Y + r * .74, r * .09, r * .3, K.a, .5); vinyl(g, X, Y, r * .925, K, R, r * .12);
  // arm: contragewicht, gebogen buis, kop met naald op de plaat
  const dx = ax - X, dy = ay - Y, z = r * .3, kx = X + r * .62 - ax, ky = Y + r * .4 - ay, b = r * .19; schaduw(g, ax, ay, b * 1.1, .5, .8); rol(g, ax, ay, b * 1.25, 0, b * .5, mix(K.k, W3, .2), K.donker); g.op(ax, ay, b * .5, x => { x.fillStyle = metaal(x, mix(alu, Z3, .5), alu); cir(x, 0, 0, b * 1.25); x.fill(); x.fillStyle = '#0a0b0f'; cir(x, 0, 0, b * .9); x.fill(); }); rol(g, ax, ay, b * .6, b * .5, z, alu, mix(alu, Z3, .6));
  const buis = (x) => { x.beginPath(); x.moveTo(-kx * .16, -ky * .22); x.lineTo(0, 0); x.bezierCurveTo(kx * .02, ky * .42, kx * .3 + r * .08, ky * .6, kx * .72, ky * .84); };
  g.op(ax + r * .05, ay + r * .1, r * .13, x => { x.strokeStyle = 'rgba(0,0,0,.42)'; x.lineWidth = r * .05; x.lineCap = 'round'; if ('filter' in x) x.filter = `blur(${r * .018 * g.px}px)`; buis(x); x.stroke(); });
  g.op(ax, ay, z, x => { x.lineCap = 'round'; for (const [w, c] of [[.052, mix(alu, Z3, .55)], [.036, alu], [.013, W3]]) { x.strokeStyle = css(c); x.lineWidth = r * w; buis(x); x.stroke(); }
    const h = Math.atan2(ky * .24, kx * .42); x.save(); x.translate(kx * .72, ky * .84); x.rotate(h); x.fillStyle = lin(x, 0, -r * .05, 0, r * .05, [[0, mix(K.a, W3, .35)], [1, mix(K.a, Z3, .35)]]); rr(x, -r * .02, -r * .05, r * .2, r * .1, r * .02); x.fill(); x.fillStyle = css(W3, .8); cir(x, r * .03, 0, r * .012); x.fill(); cir(x, r * .11, 0, r * .012); x.fill(); x.restore();
    x.save(); x.translate(-kx * .16, -ky * .22); x.rotate(Math.atan2(ky, kx * .6)); x.fillStyle = lin(x, 0, -b * .5, 0, b * .5, [[0, mix(alu, Z3, .2)], [.3, W3], [.5, alu], [1, mix(alu, Z3, .75)]]); rr(x, -b * .62, -b * .46, b * .95, b * .92, b * .1); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = b * .05; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(-b * .5 + i * b * .1, -b * .44); x.lineTo(-b * .5 + i * b * .1, b * .44); x.stroke(); } x.restore(); x.fillStyle = metaal(x, mix(alu, Z3, .4), W3); cir(x, 0, 0, b * .42); x.fill(); });
}

/* ---------- dingen die rechtop staan of hangen ---------- */
function conus(x, X, Y, r, K, led) {   // luidspreker: rand met schroeven, rubberen ophanging, conus, stofkap
  x.save(); x.translate(X, Y); x.fillStyle = 'rgba(0,0,0,.6)'; cir(x, r * .02, r * .05, r * 1.06); x.fill(); x.fillStyle = metaal(x, mix(K.k, W3, .1), mix(K.k, W3, .42)); cir(x, 0, 0, r); x.fill(); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; x.fillStyle = '#050608'; cir(x, Math.cos(a) * r * .93, Math.sin(a) * r * .93, r * .035); x.fill(); x.fillStyle = css(W3, .4); cir(x, Math.cos(a) * r * .93 - r * .008, Math.sin(a) * r * .93 - r * .01, r * .012); x.fill(); }
  x.fillStyle = rad(x, 0, 0, r * .68, r * .87, [[0, [8, 8, 10]], [.35, [58, 60, 68]], [.6, [26, 27, 32]], [1, [6, 6, 8]]]); cir(x, 0, 0, r * .87); x.fill(); const q = r * .7; x.fillStyle = rad(x, 0, 0, 0, q, [[0, [4, 4, 6]], [.35, [16, 17, 20]], [1, [52, 54, 62]]]); cir(x, 0, 0, q); x.fill(); x.fillStyle = con(x, -.8, [[0, W3, .2], [.12, W3, 0], [.42, Z3, .28], [.6, Z3, .1], [.86, W3, .02], [1, W3, .2]]); cir(x, 0, 0, q); x.fill(); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = r * .008; for (let i = 1; i < 9; i++) { cir(x, 0, 0, q * (.42 + i * .065)); x.stroke(); }
  x.fillStyle = 'rgba(0,0,0,.5)'; cir(x, r * .02, r * .04, q * .4); x.fill(); x.fillStyle = 'rgb(20,21,25)'; cir(x, 0, 0, q * .37); x.fill(); const h = x.createRadialGradient(-q * .13, -q * .15, 0, 0, 0, q * .37); h.addColorStop(0, css([150, 156, 172])); h.addColorStop(.4, css([52, 54, 62])); h.addColorStop(1, css([14, 15, 18])); x.fillStyle = h; cir(x, 0, 0, q * .35); x.fill(); if (led) { x.strokeStyle = css(mix(led, W3, .3)); x.shadowColor = css(led); x.shadowBlur = r * .25 * Math.hypot(x.getTransform().a, x.getTransform().b); x.lineWidth = r * .02; cir(x, 0, 0, r * .885); x.stroke(); x.stroke(); } x.restore();
}
function boxen(x, X, Y, s, K, R) {   // een toren van drie kasten, schuin van voren
  const w = s * .5, kasten = [[.36, 'hoog'], [.42, 'bas'], [.42, 'bas']], H = s * 1.12, tot = 1.2; let y = Y - H / 2 + s * .04; const dz = w * .34; x.save(); x.translate(X - w / 2 - dz * .5, 0);
  for (const [f, t] of kasten) { const h = H * f / tot * .985, c = mix(K.k, [20, 21, 25], .5); x.save(); x.translate(w, y); x.transform(dz / w, -dz * .42 / w, 0, 1, 0, 0); x.fillStyle = lin(x, 0, 0, w, 0, [[0, mix(c, Z3, .35)], [1, mix(c, Z3, .75)]]); x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.6)'; rr(x, w * .3, h * .38, w * .4, h * .16, h * .04); x.fill(); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = w * .012; x.stroke(); x.restore();
    if (t === 'hoog') { x.fillStyle = css(mix(c, W3, .14)); x.beginPath(); x.moveTo(0, y); x.lineTo(dz, y - dz * .42); x.lineTo(w + dz, y - dz * .42); x.lineTo(w, y); x.fill(); }
    x.save(); x.translate(0, y); x.fillStyle = lin(x, 0, 0, w, h, [[0, mix(c, W3, .17)], [.4, c], [1, mix(c, Z3, .4)]]); rr(x, 0, 0, w, h, w * .025); x.fill(); x.strokeStyle = lin(x, 0, 0, w, h, [[0, W3, .4], [.5, W3, .08], [1, Z3, .5]]); x.lineWidth = w * .012; x.stroke();
    if (t === 'bas') conus(x, w / 2, h / 2, Math.min(w, h) * .43, K, K.a); else { x.save(); x.fillStyle = '#060709'; rr(x, w * .1, h * .1, w * .8, h * .4, w * .04); x.fill(); x.clip(); for (let i = 0; i < 9; i++) { const q = i / 9; x.fillStyle = css(mix([64, 66, 76], [6, 7, 9], q)); rr(x, w * (.12 + q * .27), h * (.12 + q * .14), w * (.76 - q * .54), h * (.36 - q * .28), w * .03); x.fill(); } x.restore(); for (const m of [.27, .73]) conus(x, w * m, h * .74, h * .2, K, K.b); }
    for (const [a, b] of [[.05, .05], [.95, .05], [.05, .95], [.95, .95]]) { x.fillStyle = css([130, 134, 146]); cir(x, w * a, h * b, w * .012); x.fill(); } x.restore(); y += H * f / tot; }
  x.restore();
}
function hoofdtelefoon(x, X, Y, s, K) {   // dj-koptelefoon, driekwart van voren
  x.save(); x.translate(X, Y + s * .03); x.rotate(-.1); x.scale(s / 100, s / 100); const c = mix(K.k, [16, 17, 21], .3);
  const boog = (w, k, dy = 0) => { x.strokeStyle = k; x.lineWidth = w; x.lineCap = 'butt'; x.beginPath(); x.moveTo(-37, 6 + dy); x.bezierCurveTo(-41, -58 + dy, 41, -58 + dy, 37, 6 + dy); x.stroke(); };
  boog(10.500, css(mix(c, Z3, .5)), 1.6); boog(9, lin(x, -40, -40, 40, 0, [[0, mix(c, W3, .34)], [.3, mix(c, W3, .08)], [.55, mix(c, W3, .2)], [1, mix(c, Z3, .35)]])); boog(1, css(W3, .3), -3.2); x.save(); x.setLineDash([1.1, 1.9]); boog(.6, css(K.a, .9), 1.3); x.restore();
  x.strokeStyle = css(mix(c, Z3, .45)); x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(-29, -26); x.bezierCurveTo(-17, -40, 17, -40, 29, -26); x.stroke(); x.strokeStyle = css(mix(c, W3, .22), .7); x.lineWidth = 1; x.beginPath(); x.moveTo(-27, -28.500); x.bezierCurveTo(-16, -42, 16, -42, 27, -28.500); x.stroke();
  for (const m of [-1, 1]) { x.save(); x.scale(m, 1); x.fillStyle = metaal(x, [120, 124, 134], [225, 228, 235]); x.fillStyle = lin(x, 33, 0, 43, 0, [[0, [90, 94, 104]], [.35, [226, 229, 236]], [.6, [150, 154, 164]], [1, [58, 60, 68]]]); rr(x, 34, -14, 7.4, 26, 1.6); x.fill(); x.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 6; i++) x.fillRect(35.5, -10 + i * 3, 4.4, .7);
    x.save(); x.translate(27, 26); x.rotate(-.1); const oor = (a, b, r1, r2, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(a, b, r1, r2, 0, 0, TAU); x.fill(); };   // kussen binnen, schelp buiten
    for (let i = 0; i < 9; i++) oor(-3 + i * .75, 0, 10.500, 23 - i * .16, lin(x, 0, -23, 0, 23, [[0, mix(c, W3, .3 - i * .012)], [.4, mix(c, W3, .05)], [1, mix(c, Z3, .5)]])); for (let i = 0; i < 9; i++) oor(5 + i * .7, 0, 11.500, 24.500 - i * .35, lin(x, 0, -24, 0, 24, [[0, mix(c, W3, .36)], [.35, mix(c, W3, .1)], [1, mix(c, Z3, .55)]]));
    x.save(); x.translate(11.500, 0); x.scale(.49, 1); x.fillStyle = metaal(x, mix(c, W3, .08), mix(c, W3, .46)); cir(x, 0, 0, 21.500); x.fill(); x.shadowColor = css(K.a); x.shadowBlur = s * .05; x.strokeStyle = css(mix(K.a, W3, .3)); x.lineWidth = 1.5; cir(x, 0, 0, 17); x.stroke(); x.stroke(); x.shadowBlur = 0; x.fillStyle = metaal(x, mix(c, Z3, .35), mix(c, W3, .3), .4); cir(x, 0, 0, 14.500); x.fill(); x.fillStyle = css(K.b); cir(x, 0, 0, 3); x.fill(); x.fillStyle = css(W3, .4); cir(x, -.9, -.9, 1); x.fill(); x.restore(); x.restore(); x.restore(); }
  x.strokeStyle = css(mix(c, Z3, .3)); x.lineWidth = 2.4; x.beginPath(); x.moveTo(-33, 50); x.bezierCurveTo(-34, 66, -14, 58, -8, 66); x.stroke(); x.strokeStyle = css(mix(c, W3, .25), .7); x.lineWidth = .6; x.stroke(); x.restore();
}
function mic(x, X, Y, s, K) {   // zangmicrofoon met gaaskop
  x.save(); x.translate(X, Y); x.rotate(.62); x.scale(s / 100, s / 100); const c = mix(K.k, [22, 23, 28], .4), al = [188, 192, 202], cil = (a, b) => [[0, mix(a, Z3, .45)], [.18, mix(a, W3, b)], [.34, mix(a, W3, b * .35)], [.62, a], [.88, mix(a, Z3, .55)], [1, mix(a, Z3, .3)]];
  x.fillStyle = lin(x, -10, 0, 10, 0, cil(c, .42)); x.beginPath(); x.moveTo(-10.500, -14); x.lineTo(-6.6, 56); x.quadraticCurveTo(0, 59, 6.6, 56); x.lineTo(10.500, -14); x.fill(); x.fillStyle = lin(x, -7, 0, 7, 0, cil(al, .5)); x.beginPath(); x.moveTo(-6.6, 52); x.lineTo(-6.2, 58); x.quadraticCurveTo(0, 60.500, 6.2, 58); x.lineTo(6.6, 52); x.quadraticCurveTo(0, 54.500, -6.6, 52); x.fill();
  x.fillStyle = css(mix(c, Z3, .5)); rr(x, -2.6, 2, 5.2, 11, 2); x.fill(); x.fillStyle = css(K.a); x.shadowColor = css(K.a); x.shadowBlur = s * .05; rr(x, -1.6, 3, 3.2, 4.6, 1.2); x.fill(); x.shadowBlur = 0;
  x.fillStyle = lin(x, -15, 0, 15, 0, cil(al, .6)); x.beginPath(); x.moveTo(-14.500, -20); x.lineTo(-11.500, -12); x.quadraticCurveTo(0, -9, 11.500, -12); x.lineTo(14.500, -20); x.fill();
  const kop = () => { x.beginPath(); x.moveTo(-14.800, -20); x.bezierCurveTo(-21, -34, -17, -52, 0, -52); x.bezierCurveTo(17, -52, 21, -34, 14.800, -20); x.quadraticCurveTo(0, -16, -14.800, -20); }; const h = x.createRadialGradient(-6, -42, 1, 0, -34, 22); h.addColorStop(0, css([222, 226, 234])); h.addColorStop(.4, css([120, 124, 136])); h.addColorStop(1, css([28, 29, 34])); x.fillStyle = h; kop(); x.fill();
  x.save(); kop(); x.clip(); x.lineWidth = .42; for (const m of [1, -1]) for (let i = -26; i < 27; i++) { x.strokeStyle = m > 0 ? 'rgba(6,7,10,.75)' : 'rgba(6,7,10,.6)'; x.beginPath(); for (let t = 0; t <= 16; t++) { const y = -53 + t / 16 * 38, k = Math.sqrt(Math.max(.02, 1 - Math.pow((y + 34) / 21, 2))), a = Math.sin(clamp((i * 1.9 + m * (y + 34)) / 24, -1.57, 1.57)); x.lineTo(a * 19 * k, y); } x.stroke(); } x.fillStyle = lin(x, -18, 0, 20, 0, [[0, W3, .1], [.3, W3, .12], [.6, Z3, .1], [1, Z3, .6]]); x.fillRect(-22, -54, 44, 40); x.restore();
  x.strokeStyle = lin(x, -19, 0, 19, 0, cil(al, .6)); x.lineWidth = 2.8; x.beginPath(); x.moveTo(-18.600, -34); x.quadraticCurveTo(0, -29.500, 18.600, -34); x.stroke(); x.restore();
}
function bal(x, X, Y, s, K, R) {   // spiegelbal: vlakjes op een echte bol, elk weerkaatst iets anders
  const r = s * .42, n = 22; x.strokeStyle = css([150, 154, 166]); x.lineWidth = Math.max(1, s * .012); x.beginPath(); x.moveTo(X, Y - r); x.lineTo(X, Y - r - s * .5); x.stroke(); x.fillStyle = css([140, 144, 156]); rr(x, X - s * .035, Y - r - s * .05, s * .07, s * .06, s * .01); x.fill(); x.fillStyle = css([18, 20, 28]); cir(x, X, Y, r); x.fill();
  const P = (a, b) => [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)], hel = .28, kan = ([p, q, w]) => [p, q * Math.cos(hel) - w * Math.sin(hel), q * Math.sin(hel) + w * Math.cos(hel)], ster = [];
  for (let j = 0; j < n; j++) { const b0 = -Math.PI / 2 + j / n * Math.PI, b1 = b0 + Math.PI / n, m = Math.max(4, Math.round(Math.cos((b0 + b1) / 2) * n * 2)); for (let i = 0; i < m; i++) { const a0 = i / m * TAU + .13, a1 = a0 + TAU / m, q = kan(P((a0 + a1) / 2, (b0 + b1) / 2)); if (q[2] < .02) continue; const g = .08, h = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => kan(P(a + ((a0 + a1) / 2 - a) * g, b + ((b0 + b1) / 2 - b) * g))), v = clamp(-q[0] * .5 - q[1] * .62 + q[2] * .5), t = R(), sp = Math.pow(v, 5), kleur = t < .2 ? K.a : t < .36 ? K.b : t < .7 ? [205, 212, 226] : [96, 102, 120]; let c = mix(mix([20, 22, 32], kleur, .16 + v * .62), W3, clamp(sp * .9 + (R() > .93 ? .5 : 0))); if (q[2] < .4) c = mix(c, [10, 11, 18], .4 - q[2]);
      x.fillStyle = css(c); x.beginPath(); h.forEach((e, k) => x[k ? 'lineTo' : 'moveTo'](X + e[0] * r, Y + e[1] * r)); x.fill(); if (v > .72 && R() > .8) ster.push([X + q[0] * r, Y + q[1] * r, .5 + R()]); } }
  x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(X - r * .35, Y - r * .4, 0, X - r * .35, Y - r * .4, r * 1.1); g.addColorStop(0, css(W3, .32)); g.addColorStop(1, css(W3, 0)); x.fillStyle = g; cir(x, X, Y, r); x.fill();
  for (const [a, b, k] of ster.slice(0, 7)) { const l = s * .085 * k; for (const [p, q] of [[l, l * .06], [l * .06, l]]) { const h = x.createRadialGradient(0, 0, 0, 0, 0, 1); h.addColorStop(0, css(W3, .95)); h.addColorStop(1, css(W3, 0)); x.save(); x.translate(a, b); x.scale(p, q); x.fillStyle = h; cir(x, 0, 0, 1); x.fill(); x.restore(); } } x.restore();
}

/* Een los apparaat: midden X, Y, ongeveer s breed. bare = klein icoon (recht van voren, zonder schaduw en licht eronder) */
export function item(x, kind, X, Y, s, c1, c2, kl, R, bare) {
  const K = kleuren(c1, c2, kl), CW = x.canvas.width, A = Object.prototype.hasOwnProperty.call(APP, kind) ? APP[kind] : null;
  if (bare && kind === 'mixer') {   // piepklein icoon: drie schuiven, een te hard is gekleurd
    const g = kijk(x, X - s / 2, Y - s / 2, s / 100); vel(g, 3, 3, 94, 94, 16, zwart(K), R); [[22, .3, K.a], [50, .68, K.b], [78, .45, K.groen]].forEach(([a, v, c]) => g.op(a, 0, 0, y => { y.lineCap = 'round'; y.lineWidth = 7; y.strokeStyle = '#000'; y.beginPath(); y.moveTo(0, 17); y.lineTo(0, 83); y.stroke(); y.strokeStyle = css(c); y.beginPath(); y.moveTo(0, 17 + 66 * v); y.lineTo(0, 83); y.stroke(); y.fillStyle = lin(y, 0, 10 + 66 * v, 0, 26 + 66 * v, [[0, W3], [1, [150, 154, 164]]]); rr(y, -11, 9 + 66 * v, 22, 16, 4); y.fill(); y.fillStyle = css(c); y.fillRect(-11, 15.500 + 66 * v, 22, 3.4); })); return;
  }
  if (bare && (kind === 'cdj' || kind === 'djset')) { const g = kijk(x, X, Y, s / 100); jog(g, 0, 0, 47, kind === 'djset' ? K : zwart(K), R, { hoek: -.75, bpm: '' }); return; }   // piepklein icoon: alleen het jogwheel is dan nog te herkennen
  if (!A && kind !== 'plaat') { const y = kind === 'discobal' ? Y : Y; if (kind === 'boxen') boxen(x, X, y, s, K, R); else if (kind === 'koptelefoon') hoofdtelefoon(x, X, y, s * .98, K); else if (kind === 'microfoon') mic(x, X, y, s * .95, K); else if (kind === 'discobal') bal(x, X, y, s, K, R); return; }
  const h = bare ? 0 : -.2, ty = bare ? .96 : .66, m = [Math.cos(h), Math.sin(h) * ty, -Math.sin(h) * .98, Math.cos(h) * ty], z = bare ? [0, 0] : [0, -Math.sqrt(1 - ty * ty)], w = A ? A.w : 100, d = A ? A.h : 100, br = Math.abs(m[0]) * w + Math.abs(m[2]) * d, ho = Math.abs(m[1]) * w + Math.abs(m[3]) * d; let q = s * (bare ? .96 : kind === 'djset' || kind === 'synth' ? 1.3 : 1.12) / Math.max(br, ho * (bare ? 1 : 1.1)); q = Math.min(q, CW * .97 / br); if (!bare) X = clamp(X, br * q / 2 + CW * .012, CW - br * q / 2 - CW * .012);
  const g = kijk(x, X - q * (m[0] * w + m[2] * d) / 2, Y - q * (m[1] * w + m[3] * d) / 2 + (bare ? 0 : q * 3), q, m, z);
  if (!bare) { g.op(w / 2 + w * .02, d / 2 + d * .05, -(A ? A.d : 2) * 1.1, y => { y.scale(w * .66, d * .7); y.fillStyle = rad(y, 0, 0, .45, 1, [[0, Z3, .75], [.45, Z3, .4], [1, Z3, 0]]); cir(y, 0, 0, 1); y.fill(); }); gloed(g, w / 2, d / 2, -(A ? A.d : 2), Math.max(w, d) * .82, K.a, .16); }
  if (A) { A.teken(g, K, R); return; }
  vinyl(g, 50, 50, 50, K, R, 0); vinyl(g, 50, 50, 50, K, R, bare ? 0 : 1.6);
}

/* pb305: een clubopstelling: twee cdj's met de mixer ertussen (heel kleurenschema) */
const CLUB = { w: 302, h: 142, d: 9, teken(g, K0, R) { const K = zwart(K0), op = (dx, dy = 0) => ({ ...g, op: (X, Y, Z, f) => g.op(X + dx, Y + dy, Z, f) });
  APP.cdj.teken(op(0), K0, R); APP.cdj.teken(op(202), K0, R); APP.mixer.teken(op(105, 26), K, R); } };

/* De hele kaart als mengpaneel, recht van boven. X, y = het midden van het grote jogwheel, size = de doorsnede: dat staat in het vrije vlak naast de naam.
   Links daarvan blijft het rustig (daar staat tekst). kind: controller, cdj, mixer, of draaitafels (met platen in plaats van jogwheels). */
export function panel(x, W, H, p, R) {
  const K1 = kleuren(p.c1, p.c2, p.kl), v = p.kind === 'draaitafels', cd = p.kind === 'cdj', K = cd ? zwart(K1) : { ...K1, echt: 0 };
  if (W > H * 2.6) return strook(x, W, H, p, K, R);
  if (W > H * 1.25) {   // breed: het echte apparaat in zijn geheel (kleurenschema)
    const A = cd || p.kind === 'mixer' ? CLUB : APP.djset, q = Math.max(W / A.w, H / A.h); x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, W, H); A.teken(kijk(x, (W - A.w * q) / 2, (H - A.h * q) / 2, q), K1, R, 1); return;
  }
  const u = W / 100, g = kijk(x, 0, 0, u), h = H / u, r = clamp(p.size / u / 2, 12, 30), jx = p.X / u, jy = p.y / u, top = jy - r * 1.08; if (cd) { vel(g, -1, -1, 102, h + 2, 0, K, R); } else kast(g, 100, h, 0, 0, K, R, 1);
  // boven (daar ligt de banner voor): scherm; daaronder het deck
  if (top > 14) { if (!cd) groef(g, 3, 3, 94, top - 6, 1.6); scherm(g, 7, 6.5, 86, Math.max(6, top - 13), R, K, { nr: 1, rijen: 2 }); }
  if (v) draai(g, jx, jy, r * 1.04, Math.min(91, jx + r * 1.0), jy - r * .9, K, R); else jog(g, jx, jy, r, K, R, { nr: 1, stand: .7, hoek: -.75 });
  const y0 = jy + r * 1.28;
  if (cd) {   // onder het deck: hot cues, het scherm met de golf, en daaronder CUE, PLAY, lussen en tempo
    hotrij(g, 3, y0, 94, 5, K); const sh = clamp((h - y0) * .42, 12, 38), sy = y0 + 9.5, by = sy + sh + 13; if (sy + sh < h) scherm(g, 5, sy, 90, sh, R, K, { nr: 1 });
    if (by < h) { start(g, 12, by, 7, K.oranje, 'cue', K); start(g, 30, by, 7, K.groen, 'play', K); rond(g, 44, by - 4, 2.6, K, { c: K.oranje }); rond(g, 52, by - 4, 2.6, K, { c: K.oranje }); rond(g, 44, by + 4.5, 2.4, K, { t: '<' }); rond(g, 52, by + 4.5, 2.4, K, { t: '>' }); bladerknop(g, 66, by, 6, K); knop(g, 80, by, 3.6, .3, K, { dop: [26, 27, 30] }); const l = h - by; if (l > 4) tempo(g, 92, by - 6, Math.min(32, l + 4), K, .4); }
  } else {   // links pads en play, rechts twee kanalen met EQ
    const kx = 52, kh = Math.min(h - y0 - 3, 60); groef(g, kx, y0, 45, kh, 1.6); [kx + 9, kx + 34.5].forEach((X, i) => kanaal(g, X, y0 + 1.6, kh - 3, 3.5, K, R, i, { kort: 1, deel: .64 }));
    const mx = kx + 22; for (let i = 0; i < 3; i++) knop(g, mx, y0 + 6 + i * 9.6, 2.4, .3 + R() * .4, K, { led: K.b }); meter(g, mx - 1.9, y0 + kh * .58, 1.3, kh * .34, .74, K); meter(g, mx + .7, y0 + kh * .58, 1.3, kh * .34, .66, K);
    const py = y0 + 9; for (let i = 0; i < 4; i++) toets(g, 4.5 + i * 11, y0 + 1.6, 9, 3.4, i % 2 ? K.b : K.a, i === 0, K); pads(g, 4.5, py, 42, 20, 4, 2, K, R); const sy = py + 29; if (sy < h) { start(g, 11, sy, 5.6, K.oranje, 'cue', K); start(g, 26, sy, 5.6, K.groen, 'play', K); knop(g, 40, sy, 4, .62, K, { led: K.a }); }
    if (sy + 15 < h) { fader(g, 9, sy + 14, 33, .5, K, { lig: 1, b: 4.4 }); }
  }
  // hier staan badges, links en knoppen overheen: onderkant rustiger, dan blijft de tekst leesbaar
  const v0 = y0 * u - 14, vl = x.createLinearGradient(0, v0, 0, v0 + 40); vl.addColorStop(0, 'rgba(8,9,13,0)'); vl.addColorStop(1, 'rgba(8,9,13,.64)'); x.fillStyle = vl; x.fillRect(0, v0, W, H);
}
/* Smalle strook (muziekkaartje, chatwolk, zijbalk): links het scherm van de speler, waar de titel op staat, met de golf die naar rechts helder wordt; dan het hele jogwheel; daarnaast de knoppen.
   Het jogwheel staat zo dat het op een telefoon (daar vallen de zijkanten weg) ook nog helemaal in beeld is. */
function strook(x, W, H, p, K, R) {
  const s = H / 64, g = kijk(x, 0, 0, s), w = W / s, v = p.kind === 'draaitafels', mix_ = p.kind === 'mixer', r = 27, jx = Math.min(w - 32, w / 2 + 80), vol = jx + r + 6;
  if (K.echt) vel(g, -1, -1, w + 2, 66, 0, K, R); else kast(g, w, 64, 0, 0, K, R, 1);
  const sx = -4, sw = jx - r - 5 - sx; g.op(sx, 5, 0, y => { y.fillStyle = '#020204'; rr(y, 0, 0, sw, 54, 3); y.fill(); y.strokeStyle = lin(y, 0, 0, 0, 54, [[0, Z3, .8], [1, W3, .22]]); y.lineWidth = .6; y.stroke(); y.save(); rr(y, .6, .6, sw - 1.2, 52.8, 2.6); y.clip(); y.fillStyle = lin(y, 0, 0, sw, 0, [[0, mix(K.a, Z3, .9)], [1, [4, 5, 9]]]); y.fillRect(0, 0, sw, 54);
    y.fillStyle = css(W3, .1); for (let X = sw; X > 0; X -= 9) y.fillRect(X, 0, .25, 54); y.save(); y.translate(0, 6); golf(y, sw, 42, R, K.a, K.b, K, sw * s / 2.2, { maten: sw / 16, knip: .8 }); y.restore();
    y.fillStyle = lin(y, 0, 0, sw, 0, [[0, [4, 5, 9], .93], [.42, [4, 5, 9], .88], [.66, [4, 5, 9], .5], [.86, [4, 5, 9], .06], [1, [4, 5, 9], 0]]); y.fillRect(0, 0, sw, 54);
    const X = sw * .8; y.fillStyle = css(K.rood); y.shadowColor = css(K.rood); y.shadowBlur = 2 * s; y.fillRect(X - .35, 2, .7, 50); y.shadowBlur = 0; y.beginPath(); y.moveTo(X - 2.4, .8); y.lineTo(X + 2.4, .8); y.lineTo(X, 4.4); y.fill(); y.restore(); });
  if (v) draai(g, jx - 2, 32, r, jx + r + 4, 9, K, R); else jog(g, jx, 32, r, K, R, { hoek: -.75 });
  // rechts de knoppen, bovenin: onderin loopt op de muziekkaart de tijdbalk
  const x0 = v ? vol + 8 : vol, ruim = w - x0;
  if (ruim < 16) { /* geen plek */ } else if (v) { fader(g, x0 + 12, 8, 30, .45, K, { b: 5.6 }); if (ruim > 38) start(g, x0 + 31, 21, 9, K.a, 'play', K); }
  else if (mix_ || !K.echt) { const n = Math.min(3, Math.floor(ruim / 18)); for (let i = 0; i < n; i++) { for (let j = 0; j < 2; j++) knop(g, x0 + 10 + i * 17, 9.5 + j * 14.5, 4.5, .3 + R() * .45, K, { led: j ? K.b : K.a }); } if (n > 1) fader(g, x0 + 7, 38.5, n * 17 - 11, .4, K, { lig: 1, b: 5 }); else fader(g, x0 + 10, 34, 24, .6, K, { b: 5.4 }); if (ruim > n * 17 + 12) { meter(g, x0 + n * 17 + 5, 5, 1.8, 36, .8, K); meter(g, x0 + n * 17 + 9, 5, 1.8, 36, .68, K); } }
  else if (ruim > 42) { start(g, x0 + 11, 17, 9.5, K.oranje, 'cue', K); start(g, x0 + 34, 17, 9.5, K.groen, 'play', K); for (let i = 0; i < 4; i++) hot(g, x0 + 1.5 + i * 11.2, 32.5, 9.4, 7, HOT[[0, 5, 4, 1][i]], 'ABCD'[i], K); if (ruim > 58) tempo(g, x0 + 54, 8, 30, K, .45); }
  else { start(g, x0 + 10, 18, 8.5, K.oranje, 'cue', K); start(g, x0 + 10, 45, 8.5, K.groen, 'play', K); }
  if (p.n < .3) { x.fillStyle = 'rgba(8,9,13,.5)'; x.fillRect(0, 0, W, H); }   // chatwolk: je bericht staat eroverheen
}
