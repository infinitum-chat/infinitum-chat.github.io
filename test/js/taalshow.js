/* De woordenstorm bij het wisselen van taal. De woorden op je scherm (tabjes, knoppen, koppen) komen los, worden een draaikolk met nog veel meer woorden,
   klappen om naar de andere taal en landen vertaald weer op hun plek. In het midden klapt "Hallo" letter voor letter om naar "Hello".
   Eén canvas over de app; de app zelf wisselt eronder zodra hij helemaal bedekt is (niet herladen, dus een gesprek loopt door). Klik of Esc = overslaan. */
import { woesj, dreun, ritsel, belletjes, tikjes, stil } from './sfx.js?v=2.4.3';

const WOORD = [['Hallo', 'Hello'], ['Vrienden', 'Friends'], ['Muziek', 'Music'], ['Samen', 'Together'], ['Praten', 'Talk'], ['Lachen', 'Laugh'], ['Spelen', 'Play'], ['Welkom', 'Welcome'], ['Bericht', 'Message'], ['Vandaag', 'Today'], ['Nieuw', 'New'], ['Bellen', 'Call'],
  ['Kaart', 'Map'], ['Zoeken', 'Search'], ['Wereld', 'World'], ['Sterren', 'Stars'], ['Dromen', 'Dreams'], ['Delen', 'Share'], ['Ja!', 'Yes!'], ['Gezellig', 'Cozy'], ['Goedemorgen', 'Good morning'], ['Tot zo', 'See you'], ['Luisteren', 'Listen'], ['Avontuur', 'Adventure'],
  ['Zon', 'Sun'], ['Maan', 'Moon'], ['Vuur', 'Fire'], ['Feest', 'Party'], ['Thuis', 'Home'], ['Altijd', 'Always'], ['Foto', 'Photo'], ['Leuk!', 'Nice!'], ['Dank je', 'Thank you'], ['Woorden', 'Words'], ['Taal', 'Language'], ['Vriend', 'Friend'], ['Nu', 'Now'], ['Morgen', 'Tomorrow'], ['Lucht', 'Sky'], ['Vliegen', 'Fly']];
const FONT = 'Outfit, system-ui, sans-serif', OP = .55, OM = 1.15, LAND = 1.72, EIND = 2.55;   // seconden: bedekt, omklappen, landen, klaar
const kl = (v) => Math.max(0, Math.min(1, v)), tus = (a, b, t) => kl((t - a) / (b - a)), zacht = (x) => x * x * (3 - 2 * x), uit = (x) => 1 - (1 - x) ** 3, mix = (a, b, x) => a + (b - a) * x;

// de woorden die nu echt op het scherm staan; berichten, namen en alles wat mensen zelf typten slaan we over
export function labels(max) {
  const out = [], W = innerWidth, H = innerHeight;
  for (const el of document.querySelectorAll('.tab, button, h1, h2, h3, h4, .set-lbl, .opt, .hint, label > span, a')) {
    if (out.length >= max) break;
    if (el.closest('.bubble, .rich, [data-user-text], .who-n, .item, [hidden], .tl-lijst')) continue;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode()) && !/\p{L}{2}/u.test(n.data)); if (!n || out.some((o) => o.n === n)) continue;
    const t = n.data.replace(/[\u2061-\u2064]+/g, '').trim(); if (t.length > 26) continue;
    const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width < 8 || b.top < 0 || b.left < 0 || b.bottom > H || b.right > W) continue;
    const c = getComputedStyle(n.parentElement); if (c.visibility === 'hidden' || +c.opacity === 0) continue;
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (!top || !(el.contains(top) || top.contains(el))) continue;
    out.push({ n, t: c.textTransform === 'uppercase' ? t.toUpperCase() : t, x: b.left + b.width / 2, y: b.top + b.height / 2, s: parseFloat(c.fontSize) || 14, g: c.fontWeight, k: c.color });
  }
  return out;
}

// telefoon: staat het toetsenbord open, dan eerst weg ermee en wachten tot het scherm weer zijn hele hoogte heeft
export async function toetsenbordWeg() {
  const a = document.activeElement, typt = !!a && (a.isContentEditable || /^(INPUT|TEXTAREA)$/.test(a.tagName));
  if (!matchMedia('(pointer: coarse)').matches || !(typt || document.documentElement.dataset.kb === '1')) return;
  if (typt) a.blur();
  const hoog = () => Math.min(innerHeight, visualViewport?.height || innerHeight), h0 = hoog(), t0 = performance.now(); let h = h0, sinds = t0;
  for (;;) { await new Promise((ok) => setTimeout(ok, 40)); const nu = performance.now(), n = hoog(); if (n !== h) { h = n; sinds = nu; } if (nu - t0 > 1000 || nu - sinds > (h > h0 + 80 ? 120 : 450)) return; }
}
// de hoogte van het vlak zelf: innerHeight blijft op een iPhone na het typen soms te klein staan
export function schermHoogte() {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none'; document.body.append(d);
  const w = d.offsetWidth, h = d.offsetHeight; d.remove(); return w && h ? Math.round(innerWidth * h / w) : innerHeight;
}
// verandert alleen de hoogte (toetsenbord, adresbalk), dan loopt de animatie gewoon door zonder in te deuken; draai je het scherm, dan stopt hij
export function volgMaat(cv, stop) {
  const w = innerWidth, h = cv.offsetHeight;
  return () => { if (Math.abs(innerWidth - w) > 2) { stop(); return; } cv.style.height = ''; if (cv.offsetHeight < h) cv.style.height = h + 'px'; };
}

export function woordenstorm(fn, naar, licht, geluid = false) {
  let klaar, mis; const wacht = new Promise((a, b) => { klaar = a; mis = b; });
  const W = innerWidth, H = schermHoogte(), tel = W < 700, D = Math.min(devicePixelRatio || 1, tel ? 2 : 1.5), cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2, RX = W * .6, RY = H * .58, en = naar === 'en' ? 1 : 0, van = 1 - en;
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); if (!c) { fn(); klaar(); return wacht; }
  cv.className = 'taal-storm'; cv.setAttribute('aria-hidden', 'true'); cv.width = W * D; cv.height = H * D;
  const VERF = licht ? ['#6a4bf0', '#d62fa6', '#0e86c9', '#b26a00', '#3b2f7d'] : ['#a99bff', '#ff7ddc', '#6fd3ff', '#ffd27a', '#ffffff'], ACHTER = licht ? '#efecff' : '#070a1f';
  const GLOED = document.createElement('canvas'); GLOED.width = GLOED.height = 256; { const g = GLOED.getContext('2d'), v = g.createRadialGradient(128, 128, 0, 128, 128, 128), k = licht ? ['176,140,255', '255,150,220'] : ['126,84,255', '255,82,200']; v.addColorStop(0, `rgba(${k[0]},.5)`); v.addColorStop(.5, `rgba(${k[1]},.18)`); v.addColorStop(1, `rgba(${k[1]},0)`); g.fillStyle = v; g.fillRect(0, 0, 256, 256); }
  // elk woord één keer tekenen; daarna alleen nog plaatjes verplaatsen (snel genoeg voor telefoons)
  const plaat = (t, s, g, k, gloed) => { const p = document.createElement('canvas'), x = p.getContext('2d'), f = `${g} ${s}px ${FONT}`; x.font = f; const m = gloed ? s * .5 : 2, w = Math.ceil(x.measureText(t).width + m * 2), h = Math.ceil(s * 1.5 + m * 2); p.width = w * D; p.height = h * D; x.scale(D, D); x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = k; if (gloed) { x.shadowColor = k; x.shadowBlur = s * .45 * D; } x.fillText(t, w / 2, h / 2); return { p, w, h }; };
  const kies = (i) => VERF[i % VERF.length], ruis = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const eigen = labels(tel ? 16 : 30).map((o, i) => ({ ...o, i, a: plaat(o.t, o.s, o.g, o.k), b: null, hoek: Math.atan2((o.y - cy) / RY, (o.x - cx) / RX) }));
  const wolk = Array.from({ length: tel ? 38 : 74 }, (_, i) => { const w = WOORD[i % WOORD.length], s = 18 + ruis(i) * 22, k = kies(i); return { a: plaat(w[van], s, 700, k, 1), b: plaat(w[en], s, 700, k, 1), hoek: ruis(i + 50) * 6.283, r: .42 + ruis(i + 90) * .72, z: ruis(i + 130), v: .55 + ruis(i + 170) * .5, tol: (ruis(i + 210) - .5) * .5, om: ruis(i + 250) * .35 }; });
  const groot = Math.min(150, W * .2), LET = [WOORD[0][van], WOORD[0][en]].map((w) => { c.font = `800 ${groot}px ${FONT}`; const b = [...w].map((l) => c.measureText(l).width), tot = b.reduce((x, y) => x + y, 0); let x = -tot / 2; return [...w].map((l, i) => { const m = x + b[i] / 2; x += b[i]; return { ...plaat(l, groot, 800, kies(i), 1), x: m }; }); });
  const teken = (p, x, y, sch, rot, al, plat = 1) => { if (al <= .01 || sch <= .01) return; c.globalAlpha = Math.min(1, al); const co = Math.cos(rot) * sch * D, si = Math.sin(rot) * sch * D; c.setTransform(co * plat, si * plat, -si, co, x * D, y * D); c.drawImage(p.p, -p.w / 2, -p.h / 2, p.w, p.h); };

  const GB = LET.map((L) => L.at(-1).x + groot * .5), vrij = (x, y, v) => 1 - v * (1 - kl(Math.hypot((x - cx) / (Math.max(...GB) * 1.05), (y - cy) / (groot * .95)) * 2.2 - 1.2));   // achter het grote woord blijft het rustig

  let t = 0, vorig = 0, om = false, eind = false, snel = 1, raf = 0, net = false, n = 0, traag = 0, plek = false;
  const wissel = () => { if (om) return; om = net = true; try { fn(); klaar(); } catch (e) { mis(e); } try { cv.style.pointerEvents = 'none'; const nw = labels(tel ? 16 : 30); cv.style.pointerEvents = ''; eigen.forEach((o, i) => { const q = nw[i]; if (q) o.b = { ...plaat(q.t, q.s, q.g, q.k), x: q.x, y: q.y, n: q.n }; }); } catch { /* dan landen ze niet, maar waaien ze weg */ } };
  const stop = () => { if (eind) return; eind = true; cancelAnimationFrame(raf); clearTimeout(nood); wissel(); cv.remove(); removeEventListener('keydown', toets, true); removeEventListener('resize', maat); document.removeEventListener('visibilitychange', stop); };
  const gauw = () => { if (snel === 1 && geluid) stil(); snel = 5; }, gehad = {}, een = (k, op, f) => { if (geluid && snel === 1 && !gehad[k] && t >= op) { gehad[k] = 1; f(); } };
  const toets = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); gauw(); } };
  const nood = setTimeout(stop, 7000);   // blijft het beeld hangen, dan wisselt de taal toch
  cv.addEventListener('pointerdown', gauw); addEventListener('keydown', toets, true); document.addEventListener('visibilitychange', stop);

  function beeld(nu) {
    if (eind) return; const dt = (nu - (vorig || nu)) / 1000; vorig = nu; t += Math.min(net ? .034 : .08, dt) * snel; net = false;   // net gewisseld: dat hapert even, daar springt de animatie niet van
    if (dt > .03 && n++ > 4) traag = Math.min(3, traag + .12); else if (dt < .02) traag = Math.max(0, traag - .02);   // langzaam apparaat: minder woorden
    if (t >= EIND) { stop(); return; }
    // geluid: opstijgen, de draaikolk, omklappen, en weer landen
    een('op', 0, () => { woesj(1.25, 220, 2100, .8, 0, .8); ritsel(1, tel ? 18 : 28); }); een('om', OM - .06, () => { dreun(.7); belletjes(naar === 'en'); }); een('weg', OM + .22, () => woesj(.95, 2600, 320, .6, 0, .25)); een('neer', LAND + .02, () => tikjes(9));
    const dek = zacht(tus(0, OP, t)) * (1 - zacht(tus(LAND, EIND - .1, t))), draai = 5.4 * zacht(tus(.1, 2.3, t)), knal = tus(OM, OM + .55, t);
    c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H); c.globalAlpha = dek; c.fillStyle = ACHTER; c.fillRect(0, 0, W, H);
    const gr = R * (1.1 + .7 * uit(knal)); c.drawImage(GLOED, cx - gr, cy - gr, gr * 2, gr * 2);
    if (knal > 0 && knal < 1) for (const [v, k] of [[1, VERF[0]], [.72, VERF[1]]]) { c.globalAlpha = (1 - knal) * .8 * dek; c.strokeStyle = k; c.lineWidth = 2 + 14 * (1 - knal); c.beginPath(); c.arc(cx, cy, R * uit(knal) * v, 0, 6.2832); c.stroke(); }   // schokgolf bij het omklappen
    // de wolk: komt van ver aanvliegen, draait rond, en schiet na het omklappen langs je heen
    const zoom = tus(LAND - .1, LAND + .4, t), rust = tus(.45, .8, t) * (1 - zoom), veel = traag < 1 ? 1 : traag < 2 ? .7 : .45;
    for (const [i, w] of wolk.entries()) { if (i > wolk.length * veel) break;
      const in1 = tus(.05 + w.z * .35, .75 + w.z * .35, t), weg = tus(OM + .1 + w.om, EIND - .15, t), f = zacht(tus(OM - .12 + w.om, OM + .16 + w.om, t));
      const diep = mix(.25, .55 + w.z * .65, uit(in1)) + weg * weg * 2.6 * w.v, h = w.hoek + draai * (.6 + (1 - w.r) * .7), r = w.r * mix(1.9, 1, uit(in1)) * (1 + weg * weg * 2.4);
      const y = cy + Math.sin(h) * r * RY, x = cx + Math.cos(h) * r * RX, al = Math.min(1, in1 * 1.6) * (.35 + w.z * .65) * (1 - tus(.55, 1, weg)), p = f < .5 ? w.a : w.b;
      if (!tel && traag < .5 && weg > .1) teken(p, mix(x, cx, .07), mix(y, cy, .07), diep * .93, w.tol, al * .22);
      teken(p, x, y, diep, w.tol + Math.sin(t * 2 + w.hoek) * .08, al * vrij(x, y, rust), Math.max(.04, Math.abs(1 - 2 * f)));
    }
    if (!plek && t >= LAND - .32) {   // de pagina is nu klaar met inschuiven: de juiste landingsplek
      plek = true; for (const { b } of eigen) if (b && b.n.isConnected) { const g = document.createRange(); g.selectNodeContents(b.n); const q = g.getBoundingClientRect(); if (q.width) { b.x = q.left + q.width / 2; b.y = q.top + q.height / 2; } }
    }
    // de woorden van je eigen scherm: los, een rondje mee, omklappen en landen
    for (const o of eigen) {
      const st = (o.i % 9) * .035, los = zacht(tus(st, .8 + st, t)), f = zacht(tus(OM - .1 + st, OM + .15 + st, t)), l = zacht(tus(LAND - .32 + st * .7, EIND - .32 + st * .4, t)), h = o.hoek + draai * .85, r = .52 + .4 * ruis(o.i + 7);
      let x = mix(o.x, cx + Math.cos(h) * r * RX, los), y = mix(o.y, cy + Math.sin(h) * r * RY, los), sch = 1 + los * 1.1, rot = Math.sin(t * 3 + o.i) * .16 * los, al = tus(0, .08, t);
      if (o.b) { x = mix(x, o.b.x, l); y = mix(y, o.b.y, l); sch = mix(sch, 1, l); rot *= 1 - l; al *= 1 - tus(EIND - .22, EIND - .04, t); } else { sch += l * 3; al *= 1 - l; }
      teken(f < .5 ? o.a : o.b || o.a, x, y, sch, rot, al * vrij(x, y, rust * los * (1 - l)), Math.max(.04, Math.abs(1 - 2 * f)));
    }
    // het grote woord in het midden
    for (const [k, L] of LET.entries()) L.forEach((l, i) => {
      const komt = uit(tus(.3 + i * .06, .72 + i * .06, t)), f = zacht(tus(OM - .1 + i * .06, OM + .18 + i * .06, t)); if ((f < .5 ? 0 : 1) !== k) return;
      const s = (1 + zoom * zoom * 1.6) * mix(2.4, 1, komt); teken(l, cx + l.x * (1 + zoom * zoom * 1.6), cy + (1 - komt) * (i % 2 ? 1 : -1) * H * .45 - Math.sin(f * Math.PI) * groot * .25, s, (1 - komt) * (i % 2 ? 1.2 : -1.2), komt * (1 - zoom), Math.max(.04, Math.abs(1 - 2 * f)));
    });
    if (!om && t >= OP + .06) wissel();
    raf = requestAnimationFrame(beeld);
  }
  document.body.append(cv); const maat = volgMaat(cv, stop); addEventListener('resize', maat); raf = requestAnimationFrame(beeld); return wacht;
}
