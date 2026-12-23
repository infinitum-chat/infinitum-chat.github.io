/* De reuzeneend: de animatie als je naar Eends wisselt of weer teruggaat (js/lang/eends.js, js/langui.js).
   Heen:  water stijgt, een enorme badeend gluurt eerst boven water, kwaakt twee keer zacht, ademt diep in en dan: KWAK. De schokgolf blaast alle
          woorden van je scherm weg; ze waaien als kwekwoorden terug. Daarna een zonnebril en vijf kuikens die hem nadoen.
   Terug: hij wordt verdrietig, slurpt de kwekwoorden op, spuugt ze normaal weer uit, zwaait en zakt onder water.
   Klik op de eend en hij wordt steeds bozer en luider. Esc slaat over (op een aanraakscherm staat er een knopje).
   Eén canvas over de app; de app wisselt eronder zodra hij helemaal bedekt is, dus er wordt niets herladen en een gesprek loopt door. */
import { labels, schermHoogte, volgMaat } from './taalshow.js?v=1.0.3';
import { kwak, plons, slurp, borrel, woesj, dreun, stil } from './sfx.js?v=2.4.2';

const FONT = 'Outfit, system-ui, sans-serif', OP = .5, WISSEL = .62;
const kl = (v) => Math.max(0, Math.min(1, v)), tus = (a, b, t) => kl((t - a) / (b - a)), zacht = (x) => x * x * (3 - 2 * x), uit = (x) => 1 - (1 - x) ** 3, mix = (a, b, x) => a + (b - a) * x;
const veer = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2 ** (-9 * x) * Math.sin((x * 9 - .75) * 2.094)), heuvel = (a, b, t) => Math.sin(tus(a, b, t) * Math.PI);
const ruis = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), meng = (a, b, x) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], x))).join(',')})`; };

/* het kuiken: dezelfde vormen in de animatie, op het zwemmende eendje en in het ei. Kijkt naar rechts, waterlijn op y = 0, ongeveer 60 breed */
export const KUIKEN = [['#e8a413', 'M-27-13c-8-3-11-9-9-14 6 1 9 4 12 8z'], ['#ffd23c', 'M-27-14C-24 4-14 9 0 9 15 9 23 2 22-9c0-8-6-12-14-11-9 1-15 6-22 6-5 0-9 0-13 0z'], ['#f2b01e', 'M-14-10c3 9 14 10 20 2-4-6-13-7-20-2z'], ['#ffd23c', 'M12-44a15 15 0 1 1 0 30 15 15 0 0 1 0-30z'], ['#ffe888', 'M8-41c-5 2-7 6-7 10 4-1 8-4 9-9z'], ['#ffd23c', 'M9-43c-1-5 1-8 4-9 0 3 2 4 4 3 0 4-2 6-5 7z'], ['#26203a', 'M17-34a2.6 3.2 0 1 1 0 6.4 2.6 3.2 0 0 1 0-6.4z'], ['#fff', 'M18-33.4a1 1 0 1 1 0 2 1 1 0 0 1 0-2z']];
const SNAVEL = { dicht: [['#f57c1f', 'M25-31c6-1 11 1 14 5-4 4-10 5-15 3z'], ['#c9560f', 'M25-26.400c5 1 9 1 13-.2l1 .6c-4 4-10 5-15 3z']], open: [['#8c1f2f', 'M24-31l12-4 1 16-13 1z'], ['#f57c1f', 'M24-33c5-5 11-6 15-4-2 5-8 8-15 9z'], ['#d9640f', 'M24-24c6 0 11 3 12 8-5 2-10 0-13-3z']] };
export const kuikenSvg = (open = false, cls = '') => `<svg class="${cls}" viewBox="-40 -56 84 68" aria-hidden="true">${[...KUIKEN, ...SNAVEL[open ? 'open' : 'dicht']].map(([k, d]) => `<path fill="${k}" d="${d}"/>`).join('')}</svg>`;

export function eendenshow(fn, { heen, licht, geluid, doei = 'Doei!', over = 'Overslaan' }) {
  let klaar, mis; const wacht = new Promise((a, b) => { klaar = a; mis = b; });
  const W = innerWidth, H = schermHoogte(), tel = W < 700, D = Math.min(devicePixelRatio || 1, tel ? 2 : 1.5), cx = W / 2, EIND = heen ? 6.1 : 5.9, TILOP = EIND - .95;
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); if (!c) { fn(); klaar(); return wacht; }
  cv.className = 'taal-storm eenden'; cv.setAttribute('aria-hidden', 'true'); cv.width = W * D; cv.height = H * D;
  const S = Math.min(H * .6 / 350, W * .86 / 380), WY = H * (tel ? .8 : .85), snd = (f) => { if (geluid) f(); };
  const Z = licht ? { lucht: ['#8fd3ff', '#d9f2ff', '#fff3d6'], water: ['rgba(72,170,232,.86)', '#1673b8'], achter: '#5db4ea', schuim: 'rgba(255,255,255,.75)', gloed: '255,214,90' } : { lucht: ['#070a24', '#1b1650', '#4a2a78'], water: ['rgba(38,84,178,.84)', '#0a1c56'], achter: '#1c3a86', schuim: 'rgba(170,205,255,.55)', gloed: '255,205,80' };

  // woorden en letters één keer tekenen; daarna alleen nog plaatjes verplaatsen
  const plaat = (t, s, g, k, rand) => { const p = document.createElement('canvas'), x = p.getContext('2d'), f = `${g} ${s}px ${FONT}`; x.font = f; const m = rand ? s * .22 : 3, w = Math.ceil(x.measureText(t).width + m * 2), h = Math.ceil(s * 1.45 + m * 2); p.width = Math.ceil(w * D); p.height = Math.ceil(h * D); x.scale(D, D); x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; if (rand) { x.lineJoin = 'round'; x.strokeStyle = rand; x.lineWidth = s * .2; x.strokeText(t, w / 2, h / 2); } x.fillStyle = k; x.fillText(t, w / 2, h / 2); return { p, w, h }; };
  const zet = (x, y, sx = 1, sy = sx, rot = 0) => { const a = Math.cos(rot), b = Math.sin(rot); c.setTransform(a * sx * D, b * sx * D, -b * sy * D, a * sy * D, (x + schudX) * D, (y + schudY) * D); };
  const teken = (p, x, y, s, rot, al, plat = 1) => { if (al <= .01 || s <= .01) return; c.globalAlpha = Math.min(1, al); zet(x, y, s * plat, s, rot); c.drawImage(p.p, -p.w / 2, -p.h / 2, p.w, p.h); };
  const INKT = licht ? ['#1b3f75', '#a83c00', '#5b2a9d'] : ['#ffffff', '#ffe08a', '#a9d8ff'];
  const eigen = labels(tel ? 14 : 28).map((o, i) => { return { ...o, i, a: plaat(o.t, o.s, o.g, o.k), b: null, px: o.x, py: o.y, g: 1.5, v: .7 + ruis(i + 3) * .7 }; });
  const LOS = heen ? ['Hallo', 'Vrienden', 'Muziek', 'Samen', 'Welkom', 'Nieuw', 'Vandaag', 'Lucht', 'Water', 'Leuk!', 'Taal', 'Woorden', 'Gezellig', 'Zwemmen'] : ['Kwek', 'Kwak', 'Kwuk', 'Kwaak', 'Kwebbel', 'Kwik', 'Kwek kwak', 'Kwam', 'Kwettel', 'Kwok'];
  const wolk = Array.from({ length: tel ? 12 : 26 }, (_, i) => { const h = ruis(i + 40) * 6.283, px = cx + Math.cos(h) * W * (.2 + ruis(i + 60) * .3), py = H * .42 + Math.sin(h) * H * .36; return { i: i + 50, g: 1, a: plaat(LOS[i % LOS.length], 16 + ruis(i) * 16, 700, INKT[i % 3]), px, py, v: .6 + ruis(i + 80) * .8, z: ruis(i + 20) }; });
  // waar de woorden drijven: niet over de eend, niet over elkaar en niet buiten beeld. Een paar rondes uit elkaar duwen is genoeg
  { const L = [...eigen, ...wolk], hw = (w) => w.a.w / 2 * w.g + 7, hh = (w) => w.a.h / 2 * w.g * .72 + 3, naast = W / 2 - 200 * S, boven = tel ? 58 : 14;
    for (let k = 0; k < 90; k++) {
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.px - a.px || .5, dy = b.py - a.py || (i % 2 ? .5 : -.5), ox = hw(a) + hw(b) - Math.abs(dx), oy = hh(a) + hh(b) - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; if (oy < ox) { const m = Math.sign(dy) * oy * .5; a.py -= m; b.py += m; } else { const m = Math.sign(dx) * ox * .5; a.px -= m; b.px += m; } }
      for (const w of L) { const dx = w.px - cx, z = Math.sign(dx) || 1, lijf = w.py + hh(w) > WY - 150 * S, breed = (lijf ? 235 : 150) * S + hw(w); if (Math.abs(dx) < breed && w.py + hh(w) > WY - 375 * S) { if (naast > hw(w) * 2 + 10) w.px += z * Math.min(60, breed - Math.abs(dx)); else w.py -= 40; }
        w.px = Math.max(hw(w) + 4, Math.min(W - hw(w) - 4, w.px)); w.py = Math.max(boven + hh(w), Math.min(WY - hh(w) - 14, w.py)); }
    }
    const vast = []; for (const w of L) { const raakt = vast.some((q) => Math.abs(q.px - w.px) < (hw(q) + hw(w)) * .86 && Math.abs(q.py - w.py) < (hh(q) + hh(w)) * .8); if (raakt && !w.n) w.weg = true; else vast.push(w); } }   // geen plek meer: dat extra woord doet niet mee
  const LG = Math.min(W * .27, H * .42), LETTERS = [...'KWAK'].map((l, i) => ({ ...plaat(l, LG, 800, ['#ffe14a', '#ffffff', '#ffb02e', '#ffe14a'][i], '#d8480b'), x: (i - 1.5) * Math.min(W * .235, LG * .84) }));
  const KLEIN = plaat('kwak', tel ? 26 : 34, 800, '#ffffff', '#d8480b'), PIEP = plaat('kwek', 17, 800, '#ffffff', '#d8480b'), DAG = plaat(doei, tel ? 34 : 46, 800, '#ffffff', '#2a63b8'), BOOS = [1, 2, 3, 4, 5, 6].map((n) => plaat('KWAK!', 26 + n * 9, 800, ['#ffe14a', '#ffd02e', '#ffb02e', '#ff8a2e', '#ff6a3a', '#ffffff'][n - 1], n > 4 ? '#b3121d' : '#d8480b'));
  const veren = Array.from({ length: tel ? 22 : 44 }, (_, i) => ({ h: -Math.PI * ruis(i + 5) * 1.1 + .15, v: .35 + ruis(i + 9) * .75, d: ruis(i + 13) * 6.28, s: .6 + ruis(i + 17) * .9, k: ['#ffe27a', '#ffd23c', '#fff3bd'][i % 3] })), VEER = new Path2D('M0-13C7-8 7 4 0 13-7 4-7-8 0-13z'), SCHACHT = new Path2D('M0-9V17');
  const druppels = Array.from({ length: tel ? 9 : 18 }, (_, i) => ({ x: ruis(i + 31) * W, y: ruis(i + 37) * H * .5, s: 3 + ruis(i + 41) * 5, v: .5 + ruis(i + 43) })), sterren = Array.from({ length: 60 }, (_, i) => [ruis(i + 300) * W, ruis(i + 400) * WY * .8, .6 + ruis(i + 500) * 1.3]);
  const PK = [...KUIKEN].map(([k, d]) => [k, new Path2D(d)]), PS = Object.fromEntries(Object.entries(SNAVEL).map(([n, l]) => [n, l.map(([k, d]) => [k, new Path2D(d)])]));

  let t = 0, tau = 0, vorig = 0, om = false, eind = false, snel = 1, raf = 0, net = false, traag = 0, n = 0, her = false, schudX = 0, schudY = 0, boos = 0, hold = 0, gehad = 0;
  const knallen = [], gespeeld = new Set(), een = (id, wanneer, f) => { if (t >= wanneer && !gespeeld.has(id)) { gespeeld.add(id); if (snel === 1) f(); } };   // één keer op het juiste moment (niet bij overslaan)
  const wissel = () => { if (om) return; om = net = true; try { fn(); klaar(); } catch (e) { mis(e); } try { cv.style.pointerEvents = 'none'; const nw = labels(tel ? 14 : 28); cv.style.pointerEvents = ''; eigen.forEach((o, i) => { const q = nw[i]; if (q) o.b = { ...plaat(q.t, q.s, q.g, q.k), x: q.x, y: q.y, n: q.n }; }); } catch { /* dan waaien ze alleen weg */ } };
  const stop = () => { if (eind) return; eind = true; cancelAnimationFrame(raf); clearTimeout(nood); wissel(); cv.remove(); knop?.remove(); removeEventListener('keydown', toets, true); removeEventListener('resize', maat); document.removeEventListener('visibilitychange', stop); };
  const gauw = () => { hold = 0; snel = 7; if (geluid) { geluid = false; stil(); } };
  const toets = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); gauw(); } };
  const nood = setTimeout(stop, 16000);   // blijft het beeld hangen, dan wisselt de taal toch
  let knop = null; if (matchMedia('(pointer: coarse)').matches) { knop = document.createElement('button'); knop.type = 'button'; knop.className = 'eend-over'; knop.textContent = over; knop.onclick = gauw; }
  let eendY = H * 2;
  cv.addEventListener('pointerdown', (e) => {   // op de eend klikken: hij wordt bozer, roder en luider
    const x = (e.clientX - cx) / S, y = (e.clientY - eendY) / S; if (eendY > WY + 230 * S || e.clientY > WY || Math.hypot(x / 150, (y + 215) / 140) > 1 && Math.hypot(x / 210, (y + 50) / 130) > 1 || snel > 1) return;
    boos = Math.min(6, boos + 1); if (gehad < 3.2) { hold += .42; gehad += .42; } knallen.push({ t: tau, n: boos, h: (ruis(knallen.length + 900) - .5) * 1.9 }); snd(() => kwak({ v: .4 + boos * .1, p: 1.12 - boos * .07, l: .2 + boos * .035 }));
  });
  addEventListener('keydown', toets, true); document.addEventListener('visibilitychange', stop);

  const vul = (p, k) => { c.fillStyle = k; c.fill(p); }, ovaal = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, 6.2832); return p; };
  const bol = (x, y, r, a, b, d) => { const g = c.createRadialGradient(x - r * .35, y - r * .45, r * .05, x, y, r * 1.08); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, d); return g; };
  /* de reuzeneend, van voren. o: bek (0-1), kijk (-1..1), kijkY, lid (oogleden), boos (0-1), sip (0-1), wang, zwaai, bril (0-1), adem, traan */
  function eend(x, y, o) {
    const r = o.boos, G1 = meng('#fff6b0', '#ffc2a8', r), G2 = meng('#ffd533', '#ff6a3c', r), G3 = meng('#ee9f00', '#b31217', r), kx = o.kijk * 13, ky = o.kijkY * 6, br = 1 + o.adem * .1;
    c.globalAlpha = 1; zet(x, y, S * br, S * (1 + o.adem * .06), o.rot);
    { const g = c.createRadialGradient(0, -170, 40, 0, -170, 330); g.addColorStop(0, `rgba(${Z.gloed},.34)`); g.addColorStop(1, `rgba(${Z.gloed},0)`); c.fillStyle = g; c.fillRect(-330, -500, 660, 660); }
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
  const golf = (y, hoog, len, v) => { const p = new Path2D(); p.moveTo(-40, H + 60); for (let x = -40; x <= W + 60; x += 14) p.lineTo(x, y + Math.sin(x / len + tau * v) * hoog + Math.sin(x / len * 2.3 - tau * v * 1.4) * hoog * .4); p.lineTo(W + 60, H + 60); p.closePath(); return p; };
  const ring = (x, y, f, r, dik, k = '#fff') => { if (f <= 0 || f >= 1) return; c.globalAlpha = (1 - f) * .85; zet(0, 0); c.strokeStyle = k; c.lineWidth = 1.5 + dik * (1 - f); c.beginPath(); c.arc(x, y, r * uit(f), 0, 6.2832); c.stroke(); };

  function beeld(nu) {
    if (eind) return; const dt0 = (nu - (vorig || nu)) / 1000; vorig = nu; const dt = Math.min(net ? .034 : .08, dt0); net = false; tau += dt;
    if (dt0 > .03 && n++ > 4) traag = Math.min(3, traag + .12); else if (dt0 < .02) traag = Math.max(0, traag - .02);
    if (hold > 0) hold -= dt; else t += dt * snel; if (t >= EIND) { stop(); return; }
    const B = heen ? 3.3 : 99, dek = zacht(tus(0, OP, t)) * (1 - zacht(tus(TILOP, EIND - .12, t))), knal = tus(B, B + .9, t), laatste = knallen.at(-1), kf = laatste ? tus(0, .42, tau - laatste.t) : 1, extra = kf < 1 ? Math.sin(kf * Math.PI) : 0, br = boos / 6;
    // geluid op de juiste momenten
    een('w', .3, () => snd(() => plons(.1))); een('br', .45, () => snd(() => borrel(heen ? 10 : 5))); een('p', heen ? 1.5 : .75, () => snd(() => plons(.2)));
    if (heen) { een('a', 2.02, () => snd(() => kwak({ v: .2, p: 1.35, l: .15 }))); een('b', 2.42, () => snd(() => kwak({ v: .28, p: 1.2, l: .18 }))); een('i', 2.72, () => snd(() => slurp(.5))); een('K', 3.28, () => snd(() => { dreun(1); kwak({ v: 1.1, p: .72, l: .8 }); kwak({ v: .7, p: 1.08, l: .72 }); woesj(1.5, 2200, 300, .7, .12, .2); })); for (let i = 0; i < 5; i++) een('k' + i, 4.62 + i * .13, () => snd(() => kwak({ v: .1, p: 2.3 + i * .1, l: .09 }))); }
    else { een('a', 1.16, () => snd(() => kwak({ v: .28, p: 1.15, l: .2 }))); een('s', 2.1, () => snd(() => slurp(1.05))); een('u', 3.5, () => snd(() => { kwak({ v: .4, p: .95, l: .3 }); woesj(.7, 700, 2400, .5, .05, .3); })); een('d', 4.25, () => snd(() => { kwak({ v: .2, p: 1.05, l: .3 }); kwak({ v: .16, p: .85, l: .42, at: .32 }); })); }
    een('z', heen ? 5.25 : 4.95, () => snd(() => plons(.13)));
    // schudden: gerommel vooraf en een klap bij de KWAK
    const kracht = heuvel(.12, .95, t) * 3 + (heen ? (1 - tus(B, B + .75, t)) * (t >= B ? 20 : 0) + tus(2.75, B, t) * (t < B ? 3 : 0) : heuvel(3.1, 3.5, t) * 4) + extra * (3 + boos * 2.4); schudX = Math.sin(tau * 71) * kracht; schudY = Math.cos(tau * 83) * kracht * .8;

    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, cv.width, cv.height); if (dek <= 0) { raf = requestAnimationFrame(beeld); return; }
    // lucht, sterren of zon, en het verste water; het geheel vervaagt in en uit
    c.globalAlpha = dek; zet(0, 0); { const g = c.createLinearGradient(0, 0, 0, WY); Z.lucht.forEach((k, i) => g.addColorStop(i / 2, k)); c.fillStyle = g; c.fillRect(-40, -40, W + 80, H + 80); }
    if (!licht) { c.fillStyle = '#fff'; for (const [i, [x, y, r]] of sterren.entries()) { c.globalAlpha = dek * (.35 + .4 * Math.sin(tau * 2 + i)); if (c.globalAlpha > 0) c.fillRect(x, y, r, r); } }
    const peil = zacht(tus(.1, .85, t)), zak = zacht(tus(TILOP - .1, EIND - .15, t)), wy = WY + (1 - peil) * (H - WY + 40) + zak * (H - WY + 60); c.globalAlpha = dek * .8; zet(0, 0); vul(golf(wy - 26, 7, 95, 1.1), Z.achter);

    // hoe staat de eend erbij?
    let u, o; const knip = heuvel(.0, .16, (tau + .4) % 2.7) * (br > .3 ? 0 : 1);
    if (heen) {
      u = mix(.41 * uit(tus(.6, .95, t)), 1, veer(tus(1.42, 2.05, t))) * (1 - zacht(tus(5.15, 5.85, t)));
      const klein = heuvel(2, 2.22, t) * .42 + heuvel(2.4, 2.64, t) * .55, groot = tus(B - .05, B + .06, t) * (1 - zacht(tus(B + .62, B + .95, t))), in1 = zacht(tus(2.72, 3.2, t)) * (1 - tus(B - .04, B + .05, t));
      o = { bek: Math.max(klein, groot, in1 * .18), kijk: t < 1.5 ? -heuvel(.95, 1.2, t) + heuvel(1.2, 1.46, t) : Math.sin(tau * 1.3) * .22 * (1 - in1) * (1 - groot), kijkY: -in1 * .7, lid: Math.max(knip, in1 * .55, groot * .75), sip: 0, wang: in1 * .75, zwaai: groot * .5 + heuvel(4.75, 5.3, t) * .5, bril: t < 4.2 ? 0 : 1 - (1 - uit(tus(4.2, 4.62, t))) + Math.sin(tus(4.62, 4.85, t) * Math.PI) * .02, flits: tus(4.75, 5.15, t), adem: in1 - groot * .35, traan: 0 };
    } else {
      u = veer(tus(.62, 1.25, t)) * (1 - zacht(tus(4.75, 5.2, t)) * .56 - zacht(tus(5.3, 5.65, t)) * .5); const sip = zacht(tus(1.35, 1.85, t)) * (1 - br), zuig = tus(2.05, 2.25, t) * (1 - tus(3.05, 3.18, t)), spuug = tus(3.46, 3.56, t) * (1 - tus(3.85, 4.05, t));
      o = { bek: Math.max(heuvel(1.14, 1.36, t) * .5, zuig * .72, spuug * .95, (heuvel(4.24, 4.5, t) + heuvel(4.56, 4.95, t)) * .28), kijk: heuvel(1.36, 1.62, t) - heuvel(1.62, 1.92, t), kijkY: sip * .35 - zuig * .4, lid: Math.max(knip, spuug * .7), sip, wang: zacht(tus(2.3, 3.1, t)) * (1 - tus(3.5, 3.8, t)), zwaai: tus(4.05, 4.2, t) * (1 - tus(4.85, 5, t)) * (.7 + .3 * Math.sin(tau * 15)), bril: 0, flits: 0, adem: zuig * .2, traan: t > 1.75 && t < 2.6 ? tus(1.75, 2.6, t) : tus(3.95, 4.8, t) };
    }
    if (extra) { o.bek = Math.max(o.bek, extra * (.6 + br * .4)); o.lid = 0; o.wang *= 1 - extra; } o.boos = br; o.rot = Math.sin(tau * 1.7) * .02 + extra * Math.sin(tau * 40) * .02 * boos; o.knik = Math.sin(tau * 2.1) * .03 - o.adem * .04 + (o.bril === 1 ? Math.sin(tau * 9) * .035 : 0); o.kuif = Math.sin(tau * 3) * .1 + knal * (1 - knal) * 2;
    eendY = wy + (1 - u) * 365 * S + Math.sin(tau * 2) * 4; const bekX = cx, bekY = eendY - 178 * S;
    // flits en schokgolven
    if (knal > 0 && knal < 1) { c.globalAlpha = (1 - tus(0, .3, knal)) * .75 * dek; zet(0, 0); c.fillStyle = '#fff6cf'; c.fillRect(-40, -40, W + 80, H + 80); }
    c.save(); c.globalAlpha = 1; if (dek < 1) c.globalAlpha = dek; if (u > .01 && dek > .15) { zet(0, 0); const clip = new Path2D(); clip.rect(-60, -60, W + 120, mix(H + 100, wy + 4, tus(TILOP - .5, TILOP, t)) + 60); c.clip(clip); eend(cx, eendY, o); } c.restore();
    // water ervoor: de eend zit er half in
    c.globalAlpha = dek; zet(0, 0); { const g = c.createLinearGradient(0, wy, 0, H + 20); g.addColorStop(0, Z.water[0]); g.addColorStop(1, Z.water[1]); vul(golf(wy, 6, 70, 1.9), g); }
    if (u > .05) for (let i = 0; i < 4; i++) { const f = (tau * .45 + i / 4) % 1; c.globalAlpha = (1 - f) * .6 * dek; zet(0, 0); c.strokeStyle = Z.schuim; c.lineWidth = 3 * (1 - f) + .5; c.beginPath(); c.ellipse(cx, wy + 12 + f * 16, (150 + f * 190) * S * Math.min(1, u + .35), (13 + f * 24) * S, 0, 0, 6.2832); c.stroke(); }
    if (t < 1.5 || !heen && t > 4.9) for (let i = 0; i < 16; i++) { const f = (tau * (1.1 + ruis(i) * .6) + ruis(i + 70)) % 1; c.globalAlpha = (1 - f) * .7 * dek; zet(0, 0); c.strokeStyle = Z.schuim; c.lineWidth = 1.6; c.beginPath(); c.arc(cx + (ruis(i + 90) - .5) * 250 * S, mix(wy + 80, wy + 4, f), 3 + ruis(i + 95) * 7 * f, 0, 6.2832); c.stroke(); }   // belletjes
    { const p1 = heen ? tus(1.44, 2.3, t) : tus(.68, 1.5, t); if (p1 > 0 && p1 < 1) for (let i = 0; i < 34; i++) { const z = ruis(i + 600) * 2 - 1, v = .5 + ruis(i + 630) * .7; c.globalAlpha = (1 - p1) * dek; zet(0, 0); vul(ovaal(cx + z * (90 + 260 * p1) * S, wy - Math.sin(p1 * Math.PI * .95) * v * 250 * S, 3 + ruis(i + 660) * 5, 4 + ruis(i + 660) * 7), Z.schuim); } }   // plons
    for (const [a, r] of heen ? [[2.02, .3], [2.42, .42]] : [[1.16, .34], [3.5, .5]]) { ring(bekX, bekY, tus(a, a + .5, t), W * r, 6); ring(bekX, bekY, tus(a + .07, a + .57, t), W * r * .7, 4, '#ffd23c'); }
    if (heen) { [[0, 1.1, '#fff'], [.08, 1, '#ffd23c'], [.18, .95, '#ff8a2e'], [.3, .9, '#fff']].forEach(([v, r, k]) => ring(bekX, bekY, tus(B + v, B + v + .75, t), Math.hypot(W, H) * r, 26, k)); }
    if (heen) for (const [a, dx] of [[2.02, -1], [2.42, 1]]) { const f = tus(a, a + .7, t); if (f > 0 && f < 1) teken(KLEIN, bekX + dx * (110 + f * 90) * S, bekY - f * 90 * S, .6 + uit(f) * .7, dx * .16, 1 - tus(.6, 1, f)); }

    // woorden
    if (!her && t >= TILOP - .35) { her = true; for (const { b } of eigen) if (b && b.n.isConnected) { const g = document.createRange(); g.selectNodeContents(b.n); const q = g.getBoundingClientRect(); if (q.width) { b.x = q.left + q.width / 2; b.y = q.top + q.height / 2; } } }
    const tril = heen ? heuvel(2.02, 2.35, t) + heuvel(2.42, 2.8, t) * 1.5 : heuvel(1.16, 1.5, t), veel = traag < 1.5 ? 1 : .5, naarBek = heen ? zacht(tus(2.75, 3.25, t)) * .16 * (t < B ? 1 : 0) : 0;
    const drijf = (w, weg) => { const f = zacht(tus(.45 + (w.i % 7) * .04, 1.35, t)), x = mix(w.x ?? w.px, w.px, f), y = mix(w.y ?? w.py, w.py, f), a = Math.sin(tau * 1.5 + w.i) * 6 * f + tril * Math.sin(tau * 60 + w.i * 2) * 7; return [mix(x, bekX, naarBek) + a * .5, mix(y, bekY, naarBek) + a, 1 + f * (w.n ? .5 : 0) + weg, Math.sin(tau * 1.2 + w.i * 1.7) * .09 * f + tril * Math.sin(tau * 45 + w.i) * .12]; };
    const alle = [...wolk.filter((w, i) => !w.weg && i < wolk.length * veel), ...eigen];
    if (heen) for (const w of alle) {
      let [x, y, s, rot] = drijf(w, 0), al = w.n ? tus(0, .1, t) : tus(.6 + w.z * .5, 1.1 + w.z * .5, t) * .85, p = w.a, plat = 1;
      if (t >= B) { const vg = Math.hypot(x - bekX, y - bekY) / Math.hypot(W, H) * .32, f = tus(B + vg, B + vg + .7, t), h = Math.atan2(y - bekY, x - bekX), e = f * f * .4 + uit(f) * .6; x += Math.cos(h) * e * W * .75 * w.v; y += Math.sin(h) * e * H * .85 * w.v; s *= 1 + e * 1.7; rot += e * (w.i % 2 ? 5 : -5) * w.v; const om1 = zacht(tus(.12, .5, f)); plat = Math.max(.05, Math.abs(1 - 2 * om1)); if (om1 >= .5) p = w.b || w.a; al *= 1 - tus(.72, 1, f);
        if (w.b) { const st = 4.35 + (w.i % 8) * .06, l = zacht(tus(st, st + .95, t)); if (l > 0) { const z = w.b.x < W / 2 ? -1 : 1; p = w.b; plat = 1; x = mix(z * W * .62 + cx, w.b.x, l); y = w.b.y - Math.sin(l * Math.PI) * 70 * w.v + Math.sin(l * 9 + w.i) * 26 * (1 - l); s = mix(1.9, 1, l); rot = Math.sin(l * 8 + w.i) * .35 * (1 - l); al = tus(0, .15, l) * (1 - tus(EIND - .22, EIND - .05, t)); } } }
      teken(p, x, y, s, rot, al, plat);
    } else for (const w of alle) {
      const st = 2.08 + (w.i % 12) * .055, f = tus(st, st + .5, t); let [x, y, s, rot] = drijf(w, 0), al = w.n ? tus(0, .1, t) : tus(.6 + w.z * .5, 1.1 + w.z * .5, t) * .85, p = w.a;
      if (f > 0) { const h = Math.atan2(y - bekY, x - bekX) + f * f * 1.5, r = Math.hypot(x - bekX, y - bekY) * (1 - f * f); x = bekX + Math.cos(h) * r; y = bekY + Math.sin(h) * r; s *= 1 - f * f * .85; rot += f * f * 4; al *= 1 - tus(.93, 1, f); }
      if (w.b && t > 3.5) { const s0 = 3.5 + (w.i % 10) * .03, a = uit(tus(s0, s0 + .55, t)), l = zacht(tus(4.15 + (w.i % 8) * .05, 5.15 + (w.i % 8) * .03, t)), h = w.i * 2.4; p = w.b; x = mix(bekX + Math.cos(h) * a * W * .4, w.b.x, l); y = mix(bekY + Math.sin(h) * a * H * .36 + Math.sin(tau * 2 + w.i) * 5, w.b.y, l); s = mix(.2 + a * 1.3, 1, l); rot = (1 - a) * 6 + Math.sin(tau * 2 + w.i) * .1 * (1 - l); al = tus(0, .1, a) * (1 - tus(EIND - .22, EIND - .05, t)); }
      teken(p, x, y, s, rot, al);
    }

    // veertjes
    if (heen && t > B && dek > 0) for (const [i, v] of veren.entries()) { if (i > veren.length * veel) break; const f = tus(B, 5.9, t), e = uit(tus(B, B + .8, t)), x = cx + Math.cos(v.h) * e * W * .55 * v.v + Math.sin(tau * 1.8 + v.d) * 34 * f, y = eendY - 150 * S + Math.sin(v.h) * e * H * .6 * v.v + f * f * H * .75; c.globalAlpha = (1 - tus(.8, 1, f)) * .95; zet(x, y, v.s, v.s * (.55 + .45 * Math.abs(Math.sin(tau * 2.2 + v.d))), Math.sin(tau * 2 + v.d) * 1.1 + v.d); vul(VEER, v.k); c.strokeStyle = '#d79a14'; c.lineWidth = 1.2; c.stroke(SCHACHT); }
    // KWAK, letter voor letter uit zijn snavel
    if (heen) LETTERS.forEach((l, i) => { const a = tus(B + i * .1, B + i * .1 + .3, t); if (a <= 0) return; const e = uit(a), z = tus(4.02 + i * .03, 4.36 + i * .03, t), doel = H * (tel ? .34 : .4), g = 1 + z * z * 3.2; teken(l, cx + mix(0, l.x, e) * g, mix(bekY, doel, e) - Math.sin(a * Math.PI) * 30 + (doel - H / 2) * (g - 1) * .4, mix(.12, 1, e) * (1 + Math.sin(a * Math.PI) * .28) * g + Math.sin(tau * 40 + i) * .015 * (1 - z), (1 - e) * (i - 1.5) * .8 + [-.1, .05, -.04, .11][i], 1 - z); });
    // de kuikens op een rij
    { const van = heen ? 4.15 : 3.9, f = tus(van, van + 1.7, t), k0 = tel ? .85 : 1.25; if (f > 0 && f < 1) for (let i = 0; i < 5; i++) { const x = mix(-60, W + (tel ? 330 : 620), f) - i * (tel ? 62 : 96) * (W > 1500 ? 1.25 : 1), y = wy + (tel ? 34 : 44) + Math.sin(tau * 6 + i) * 4, piep = heen && heuvel(4.62 + i * .13, 4.86 + i * .13, t) > .1; c.globalAlpha = dek; zet(x, y, k0, k0, Math.sin(tau * 6 + i) * .07 + (heen ? 0 : .12)); for (const [kk, p] of [...PK, ...PS[piep ? 'open' : 'dicht']]) vul(p, kk); c.globalAlpha = dek * .8; c.strokeStyle = Z.schuim; c.lineWidth = 2; c.beginPath(); c.ellipse(-2, 8, 34, 5, 0, 0, 6.2832); c.stroke(); const pf = tus(4.62 + i * .13, 5.05 + i * .13, t); if (heen && pf > 0 && pf < 1) teken(PIEP, x + 34 * k0, y - (52 + pf * 26) * k0, .7 + pf * .5, .12, 1 - tus(.6, 1, pf)); } }
    if (!heen) { const f = tus(4.2, 4.95, t); if (f > 0 && f < 1) teken(DAG, cx + 175 * S, bekY - 60 * S - f * 40, veer(tus(0, .4, f)), .1, 1 - tus(.75, 1, f)); }
    // boos: KWAK! bij elke klik
    for (const b of knallen.slice(-2)) { const f = tus(0, .62, tau - b.t); if (f >= 1) continue; teken(BOOS[b.n - 1], bekX + Math.sin(b.h) * (90 + f * 150) * S, bekY - Math.cos(b.h) * (70 + f * 130) * S, .5 + uit(f) * .9, b.h * .25, 1 - tus(.65, 1, f)); ring(bekX, bekY, f, (200 + b.n * 70) * S, 5 + b.n * 2, b.n > 3 ? '#ff5a3a' : '#ffd23c'); }
    // druppels die van je scherm lopen als het water wegzakt
    if (t > TILOP - .5) for (const d of druppels) { const f = tus(TILOP - .5, EIND, t); c.globalAlpha = heuvel(0, 1, f) * .75; zet(0, 0); const y = d.y + f * f * H * .5 * d.v; vul(ovaal(d.x, y, d.s * .8, d.s * 1.25), 'rgba(150,205,255,.85)'); c.globalAlpha *= .35; c.fillStyle = '#a9d8ff'; c.fillRect(d.x - d.s * .25, y - 60 * f * d.v - d.s, d.s * .5, 60 * f * d.v); vul(ovaal(d.x - d.s * .25, y - d.s * .35, d.s * .22, d.s * .3), '#fff'); }
    if (knop && t > TILOP) { knop.remove(); knop = null; }
    c.globalAlpha = 1; if (!om && t >= WISSEL) wissel();
    raf = requestAnimationFrame(beeld);
  }
  document.body.append(cv); const maat = volgMaat(cv, stop); addEventListener('resize', maat); if (knop) document.body.append(knop); raf = requestAnimationFrame(beeld); return wacht;
}
