/* De tekeningen van de eenden, gedeeld door de wisselanimatie (js/eendshow.js), de kwak van een vriend en de dief (js/eendpret.js) en het feest (js/eendfeest.js):
   het kuiken van opzij, en de reuzeneend van voren op een canvas. */
export const kl = (v) => Math.max(0, Math.min(1, v)), tus = (a, b, t) => kl((t - a) / (b - a)), zacht = (x) => x * x * (3 - 2 * x), uit = (x) => 1 - (1 - x) ** 3, mix = (a, b, x) => a + (b - a) * x;
export const veer = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2 ** (-9 * x) * Math.sin((x * 9 - .75) * 2.094)), heuvel = (a, b, t) => Math.sin(tus(a, b, t) * Math.PI);
export const ruis = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), meng = (a, b, x) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], x))).join(',')})`; };

/* het kuiken: dezelfde vormen in de animatie, op het zwemmende eendje en in het ei. Kijkt naar rechts, waterlijn op y = 0, ongeveer 60 breed */
export const KUIKEN = [['#e8a413', 'M-27-13c-8-3-11-9-9-14 6 1 9 4 12 8z'], ['#ffd23c', 'M-27-14C-24 4-14 9 0 9 15 9 23 2 22-9c0-8-6-12-14-11-9 1-15 6-22 6-5 0-9 0-13 0z'], ['#f2b01e', 'M-14-10c3 9 14 10 20 2-4-6-13-7-20-2z'], ['#ffd23c', 'M12-44a15 15 0 1 1 0 30 15 15 0 0 1 0-30z'], ['#ffe888', 'M8-41c-5 2-7 6-7 10 4-1 8-4 9-9z'], ['#ffd23c', 'M9-43c-1-5 1-8 4-9 0 3 2 4 4 3 0 4-2 6-5 7z'], ['#26203a', 'M17-34a2.6 3.2 0 1 1 0 6.4 2.6 3.2 0 0 1 0-6.4z'], ['#fff', 'M18-33.4a1 1 0 1 1 0 2 1 1 0 0 1 0-2z']];
export const SNAVEL = { dicht: [['#f57c1f', 'M25-31c6-1 11 1 14 5-4 4-10 5-15 3z'], ['#c9560f', 'M25-26.400c5 1 9 1 13-.2l1 .6c-4 4-10 5-15 3z']], open: [['#8c1f2f', 'M24-31l12-4 1 16-13 1z'], ['#f57c1f', 'M24-33c5-5 11-6 15-4-2 5-8 8-15 9z'], ['#d9640f', 'M24-24c6 0 11 3 12 8-5 2-10 0-13-3z']] };
export const kuikenSvg = (open = false, cls = '') => `<svg class="${cls}" viewBox="-40 -56 84 68" aria-hidden="true">${[...KUIKEN, ...SNAVEL[open ? 'open' : 'dicht']].map(([k, d]) => `<path fill="${k}" d="${d}"/>`).join('')}</svg>`;

// losse stukjes van het kuiken, voor eenden die lopen: vlakken achter elkaar, en een pootje op plek x
export const pad = (l) => l.map(([k, d]) => `<path fill="${k}" d="${d}"/>`).join(''), poot = (x, cls = 'poot') => `<g class="${cls}"><path fill="none" stroke="#e06a12" stroke-width="3" stroke-linecap="round" d="M${x} 6v9"/><path fill="#f57c1f" d="M${x - 3} 13.500h9c3 0 4 4 1 4h-10c-3 0-3-4 0-4z"/></g>`;

// een woord één keer tekenen; daarna alleen nog het plaatje verplaatsen
export const FONT = 'Outfit, system-ui, sans-serif';
export const maakPlaat = (D) => (t, s, g, k, rand) => { const p = document.createElement('canvas'), x = p.getContext('2d'), f = `${g} ${s}px ${FONT}`; x.font = f; const m = rand ? s * .22 : 3, w = Math.ceil(x.measureText(t).width + m * 2), h = Math.ceil(s * 1.45 + m * 2); p.width = Math.ceil(w * D); p.height = Math.ceil(h * D); x.scale(D, D); x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; if (rand) { x.lineJoin = 'round'; x.strokeStyle = rand; x.lineWidth = s * .2; x.strokeText(t, w / 2, h / 2); } x.fillStyle = k; x.fillText(t, w / 2, h / 2); return { p, w, h }; };
// zet(x, y, sx, sy, rot) legt de tekening op zijn plek; gloed = de kleur van het licht achter hem
export function maakEend(c, zet, gloed) {
  const vul = (p, k) => { c.fillStyle = k; c.fill(p); }, ovaal = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, 6.2832); return p; };
  const bol = (x, y, r, a, b, d) => { const g = c.createRadialGradient(x - r * .35, y - r * .45, r * .05, x, y, r * 1.08); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, d); return g; };
  /* de reuzeneend, van voren. o: bek (0-1), kijk (-1..1), kijkY, lid (oogleden), boos (0-1), sip (0-1), wang, zwaai, bril (0-1), adem, traan */
  function eend(x, y, o, S, tau) {
    const r = o.boos, G1 = meng('#fff6b0', '#ffc2a8', r), G2 = meng('#ffd533', '#ff6a3c', r), G3 = meng('#ee9f00', '#b31217', r), kx = o.kijk * 13, ky = o.kijkY * 6, br = 1 + o.adem * .1;
    c.globalAlpha = 1; zet(x, y, S * br, S * (1 + o.adem * .06), o.rot);
    { const g = c.createRadialGradient(0, -170, 40, 0, -170, 330); g.addColorStop(0, `rgba(${gloed},.34)`); g.addColorStop(1, `rgba(${gloed},0)`); c.fillStyle = g; c.fillRect(-330, -500, 660, 660); }
    // vleugels achter het lijf, lijf, borst
    for (const z of [-1, 1]) { c.save(); c.translate(z * 138, -78); c.rotate(z * (.25 - (z > 0 ? o.zwaai : o.zwaai * .25) * 2.1 - o.adem * .25)); const w = new Path2D(`M0-34C${z * 46}-40 ${z * 88}-8 ${z * 92} 40 ${z * 74} 36 ${z * 68} 46 ${z * 60} 58 ${z * 46} 50 ${z * 38} 58 ${z * 28} 66 ${z * 6} 60 ${z * -14} 30 0-34z`); vul(w, bol(z * 30, 0, 90, G1, G2, G3)); c.strokeStyle = meng('#d98a00', '#8e0d14', r); c.lineWidth = 3; c.globalAlpha = .5; c.stroke(w); c.globalAlpha = 1; c.restore(); }
    vul(new Path2D('M-168-28C-172-96-104-138 0-138S172-96 168-28C166 60 96 104 0 104S-166 60-168-28z'), bol(-10, -50, 175, G1, G2, G3));
    c.globalAlpha = .35; vul(ovaal(0, -28, 92, 74), meng('#fff3a8', '#ffb09a', r)); c.globalAlpha = 1;
    // kop met kuifje
    c.save(); c.translate(0, -218); c.rotate(o.knik); c.translate(0, 218);
    for (const [dx, h, rr] of [[-20, 30, -.5], [18, 28, .5], [0, 42, .06]]) { c.save(); c.translate(dx * .6, -322); c.rotate(rr + o.kuif); vul(new Path2D(`M-10 10C-14-${h * .4} -4-${h * .8} 5-${h}C4-${h * .5} 12-${h * .3} 11 10z`), G2); c.restore(); }
    if (o.wang > .02) for (const z of [-1, 1]) vul(ovaal(z * (72 + o.wang * 34), -186, 40 + o.wang * 40, 40 + o.wang * 32), bol(z * (80 + o.wang * 34), -190, 78, G1, G2, G3));
    vul(ovaal(0, -218, 118 + o.wang * 8, 114), bol(0, -218, 118, G1, G2, G3));
    c.globalAlpha = .3; vul(ovaal(0, -120, 74, 14), G3); c.globalAlpha = .55 + r * .3; for (const z of [-1, 1]) vul(ovaal(z * 80 + kx * .5, -188, 20, 13), meng('#ff9d6e', '#ff2f2f', r)); c.globalAlpha = 1;
    // ogen
    for (const z of [-1, 1]) { const ex = z * 45 + kx, ey = -252 + ky; vul(ovaal(ex, ey + 2, 27, 33), 'rgba(120,60,0,.22)'); const oog = ovaal(ex, ey, 25, 31); vul(oog, '#fff'); c.save(); c.clip(oog); const px = ex + o.kijk * 11, py = ey + o.kijkY * 12 + o.sip * 4; vul(ovaal(px, py, 15 - r * 3, 18 - r * 4), '#1d1730'); vul(ovaal(px - 5, py - 7, 5.5, 6.5), '#fff'); vul(ovaal(px + 5, py + 7, 2.6, 3), 'rgba(255,255,255,.8)');
      const l = Math.max(o.lid, o.sip * .3, r * .22); if (l > .01) { c.translate(ex, ey - 33); c.rotate(z * (o.sip * .42 - r * .42)); c.fillStyle = meng('#f7bd1b', '#d3252a', r); c.fillRect(-44, -26, 88, 26 + l * 68); } c.restore();
      if (o.sip > .3) { c.globalAlpha = tus(.3, .8, o.sip); vul(ovaal(ex, ey + 25, 17, 5), 'rgba(150,205,255,.9)'); c.globalAlpha = 1; }
      const w = Math.max(r, o.sip); if (w > .05) { c.save(); c.globalAlpha = kl(w * 1.6); c.translate(ex, ey - 44 + r * 9); c.rotate(z * (o.sip * .42 - r * .5)); c.fillStyle = meng('#b87400', '#5e060b', r); c.beginPath(); c.roundRect(-25, -5, 50, 10, 5); c.fill(); c.restore(); } }
    if (o.traan > 0 && o.traan < 1) { c.globalAlpha = 1 - tus(.85, 1, o.traan); vul(new Path2D(`M${-58 + kx} ${-226 + o.traan * 96}c-9 13-10 22 0 24 10-2 9-11 0-24z`), '#8fd0ff'); c.globalAlpha = 1; }
    // snavel: bovenkant klapt omhoog, onderkant zakt; daartussen zijn keel en tong
    { const b = o.bek, bx = kx * 1.5, by = -196 + ky * 1.2 + o.sip * 3, w = 62 + b * 16, op = b * 16, neer = 13 + b * 88, O1 = meng('#ffb15a', '#ff9a6a', r), O2 = '#f57a16', O3 = '#c04a06';
      const onder = new Path2D(`M${bx - w * .86} ${by + 2}C${bx - w * .8} ${by + neer + 8} ${bx - w * .4} ${by + neer + 24} ${bx} ${by + neer + 24}S${bx + w * .8} ${by + neer + 8} ${bx + w * .86} ${by + 2}z`); const go = c.createLinearGradient(0, by, 0, by + neer + 24); go.addColorStop(0, O2); go.addColorStop(1, O3); vul(onder, go);
      if (b > .04) { const keel = new Path2D(`M${bx - w * .78} ${by}C${bx - w * .7} ${by + neer - 2} ${bx - w * .36} ${by + neer + 11} ${bx} ${by + neer + 11}S${bx + w * .7} ${by + neer - 2} ${bx + w * .78} ${by}z`); const g = c.createRadialGradient(bx, by + neer * .4, 4, bx, by + neer * .4, w); g.addColorStop(0, '#2b0510'); g.addColorStop(1, '#8a1c31'); vul(keel, g); c.save(); c.clip(keel); vul(ovaal(bx, by + neer + 8, w * .46, 12 + b * 20), '#ff6f86'); c.globalAlpha = .5; vul(ovaal(bx - 8, by + neer + 1, w * .2, 6), '#ffb3c0'); c.restore(); c.globalAlpha = 1; }
      const boven = new Path2D(`M${bx - w} ${by + 3 - op * .2}C${bx - w * .96} ${by - 22 - op} ${bx - w * .36} ${by - 34 - op} ${bx} ${by - 34 - op}S${bx + w * .96} ${by - 22 - op} ${bx + w} ${by + 3 - op * .2}C${bx + w * .7} ${by + 17 - op * .7} ${bx + w * .3} ${by + 12 - op} ${bx} ${by + 9 - op}S${bx - w * .7} ${by + 17 - op * .7} ${bx - w} ${by + 3 - op * .2}z`); const gb = c.createLinearGradient(0, by - 36 - op, 0, by + 14); gb.addColorStop(0, O1); gb.addColorStop(.5, O2); gb.addColorStop(1, O3); vul(boven, gb);
      c.globalAlpha = .6; vul(ovaal(bx - w * .3, by - 20 - op, w * .26, 5, -.16), '#fff1d6'); c.globalAlpha = .7; for (const z of [-1, 1]) vul(ovaal(bx + z * 13, by - 15 - op, 4, 2.6, z * .4), '#8a3300'); c.globalAlpha = 1;
      if (b < .1 && o.sip < .2 && r < .3) { c.strokeStyle = O3; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(bx - w * .96, by - 2, 9, .4, 2.4); c.moveTo(bx + w * .96 + 7, by + 1); c.arc(bx + w * .96, by - 2, 9, .6, 2.6); c.stroke(); } }
    // glans
    c.globalAlpha = .62; vul(ovaal(-52, -296, 31, 15, -.6), '#fff'); c.globalAlpha = .4; vul(ovaal(-20, -315, 9, 5, -.3), '#fff'); c.globalAlpha = 1;
    // zonnebril
    if (o.bril > 0) { const by = -254 + ky - (1 - o.bril) * 330; c.save(); c.translate(kx, by); c.rotate((1 - o.bril) * .5); c.fillStyle = '#14121f'; c.beginPath(); c.roundRect(-14, -10, 28, 9, 4); c.fill(); for (const z of [-1, 1]) { const g = c.createLinearGradient(0, -30, 0, 34); g.addColorStop(0, '#3d3a5c'); g.addColorStop(.5, '#14121f'); g.addColorStop(1, '#08070d'); const glas = new Path2D(`M${z * 8}-22C${z * 30}-30 ${z * 74}-28 ${z * 88}-22 ${z * 90} 6 ${z * 78} 34 ${z * 48} 34 ${z * 20} 34 ${z * 10} 14 ${z * 8}-22z`); vul(glas, g); c.save(); c.clip(glas); const f = o.flits * 190 - 95; c.globalAlpha = .5; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(f - 12, 40); c.lineTo(f + 14, -34); c.lineTo(f + 34, -34); c.lineTo(f + 8, 40); c.fill(); c.globalAlpha = .16; c.fillRect(z > 0 ? 8 : -88, -30, 80, 22); c.restore(); } c.restore(); }
    c.restore();
    // stoom als hij echt boos is
    if (r > .5) for (let i = 0; i < 8; i++) { const z = i % 2 ? 1 : -1, f = (tau * 1.6 + i * .27) % 1; c.globalAlpha = (1 - f) * .8 * tus(.5, .8, r); vul(ovaal(z * (112 + f * 90), -268 - f * 74, 9 + f * 24, 9 + f * 22), '#fff'); } c.globalAlpha = 1;
  }
  const PK = KUIKEN.map(([k, d]) => [k, new Path2D(d)]), PS = Object.fromEntries(Object.entries(SNAVEL).map(([n, l]) => [n, l.map(([k, d]) => [k, new Path2D(d)])]));
  const kuiken = (open) => { for (const [k, p] of [...PK, ...PS[open ? 'open' : 'dicht']]) vul(p, k); };
  return { eend, vul, ovaal, bol, kuiken };
}
