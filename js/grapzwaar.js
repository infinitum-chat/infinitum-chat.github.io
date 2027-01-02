/* Grapje: typ 'oeps' en alles op je scherm valt naar beneden. Je kunt ermee gooien, tot je zelf de bouwvakker belt.
   De echte knoppen en berichten blijven staan: wat je ziet bewegen is een kopie, het echte is zolang onzichtbaar.
   Geeft een functie terug die het meteen opruimt. Aan/uit: Admin -> Grapjes. */
import { ding, boedel, klink, kopie, kl, rnd, rustig, LIJN, BEL } from './graphulp.js?v=1.0.107';
import { zrect, zvw, zvh, zp } from './zoom.js?v=1.2.21';
import { _t } from './i18n.js?v=1.0.130';

export const BOUWER = `<svg viewBox="0 0 130 170" aria-hidden="true"><g class="bw-been bw-b1"><path d="M54 122v32" stroke="${LIJN}" stroke-width="19" stroke-linecap="round"/><path d="M54 122v32" stroke="#3f5f94" stroke-width="13" stroke-linecap="round"/><path d="M44 158h22c4 0 4 9 0 9H44z" fill="#6b4a30" stroke="${LIJN}" stroke-width="2.500"/></g><g class="bw-been bw-b2"><path d="M76 122v32" stroke="${LIJN}" stroke-width="19" stroke-linecap="round"/><path d="M76 122v32" stroke="#4a6da8" stroke-width="13" stroke-linecap="round"/><path d="M66 158h22c4 0 4 9 0 9H66z" fill="#6b4a30" stroke="${LIJN}" stroke-width="2.500"/></g>
<path d="M42 88c0-12 8-18 23-18s23 6 23 18v40H42z" fill="#ff8a3c" stroke="${LIJN}" stroke-width="3"/><path d="M42 98h46M42 112h46" stroke="#ffe34d" stroke-width="6"/><path d="M65 72v56" stroke="${LIJN}" stroke-width="2"/>
<g class="bw-arm"><path d="M84 86c12 4 18 0 24-10" fill="none" stroke="${LIJN}" stroke-width="16" stroke-linecap="round"/><path d="M84 86c12 4 18 0 24-10" fill="none" stroke="#ff8a3c" stroke-width="10" stroke-linecap="round"/><circle cx="109" cy="73" r="7" fill="#f6cdb8" stroke="${LIJN}" stroke-width="2.500"/><path d="M108 76l6-36" stroke="${LIJN}" stroke-width="8" stroke-linecap="round"/><path d="M108 76l6-36" stroke="#c98b4e" stroke-width="4" stroke-linecap="round"/><path d="M101 30l26 5-2 13-26-5z" fill="#aab3c4" stroke="${LIJN}" stroke-width="3" stroke-linejoin="round"/></g>
<path d="M46 86c-10 6-12 18-8 28" fill="none" stroke="${LIJN}" stroke-width="16" stroke-linecap="round"/><path d="M46 86c-10 6-12 18-8 28" fill="none" stroke="#ff8a3c" stroke-width="10" stroke-linecap="round"/>
<path d="M65 26c17 0 25 10 25 24s-9 25-25 25-25-11-25-25 8-24 25-24z" fill="#f6cdb8" stroke="${LIJN}" stroke-width="3"/><circle cx="59" cy="50" r="3" fill="#231a18"/><circle cx="77" cy="50" r="3" fill="#231a18"/><path d="M54 61c5-5 9-4 13-1 4-3 9-4 13 1-3 5-9 5-13 2-4 3-10 3-13-2z" fill="#7a5333"/><path d="M36 38C36 18 48 8 65 8s29 10 29 30z" fill="#ffd23c" stroke="${LIJN}" stroke-width="3" stroke-linejoin="round"/><path d="M32 36h68c4 0 4 8 0 8H32c-4 0-4-8 0-8z" fill="#ffd23c" stroke="${LIJN}" stroke-width="3"/><path d="M58 9v18M72 9v18" stroke="#e0a91c" stroke-width="4" stroke-linecap="round"/></svg>`;
const SEL = '.msg .bubble, .msg-av > *, .msg .meta, #meAvatar > *, .me-text > *, .topbar .tab, .top-actions button, .side-list button, .side-list a, .side-list .item, .sidebar .icon-btn, .main .icon-btn, .composer .box, .composer > button, .chat-head > *, .main h1, .main h2, .main h3, .adm-card, .set-row, .tog, .main button, .members-pane .item, .mp-row, .mp-h, .members-pane button, .day, .side-title';
function valbaar() {   // wat er kan vallen: berichten, knoppen, plaatjes en rijen die je nu ziet
  const W = innerWidth, H = innerHeight, uit = [];
  for (const el of document.querySelectorAll(SEL)) {
    if (uit.length >= 54) break; const r = el.getBoundingClientRect(); if (r.width < 12 || r.height < 12 || r.width > W * .8 || r.height > 260 || r.left < -4 || r.top < 0 || r.right > W + 4 || r.bottom > H + 2) continue;
    if (uit.some((u) => u.contains(el) || el.contains(u)) || el.querySelector('canvas, video, iframe') || el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false || (!el.innerText?.trim() && !el.querySelector('svg, img, textarea, input') && !/url|gradient/.test(getComputedStyle(el).backgroundImage)) || el.closest('.gr, dialog, [hidden], ' + BEL) || el.querySelector(BEL)) continue; const m = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!m || !(el.contains(m) || m.contains(el))) continue; uit.push(el);
  }
  return uit;
}
export function zwaar(X) {
  if (rustig()) return null; const els = valbaar(); if (els.length < 3) return null;
  const B = boedel(), snd = (n, o) => { if (X.geluid()) klink(n, o); }, veld = B.el(ding('gr-val', '')), L = []; veld.removeAttribute('aria-hidden'); if (document.activeElement?.id === 'msgInput') document.activeElement.blur();
  const W = zvw(), H = zvh();
  for (const el of els) {
    const r = zrect(el), k = kopie(el); if (!k) continue; const d = document.createElement('div'); d.className = 'gr-blok'; d.style.width = r.width + 'px'; d.style.height = r.height + 'px'; k.style.width = r.width + 'px'; k.style.height = r.height + 'px'; k.style.maxWidth = 'none'; d.append(k); veld.append(d);
    const p = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]].map(([x, y]) => ({ x, y, ox: x, oy: y })); L.push({ el, d, p, w: r.width, h: r.height, x0: r.left, y0: r.top, los: rnd(100, 900) + (r.top / H) * 250, klap: 0 });
  }
  // de echte dingen verbergen, ook als de app ze intussen opnieuw tekent (nieuw bericht, reactie)
  const weg = new Set(), verstop = (el) => { if (!weg.has(el) && !el.closest('.gr, dialog, ' + BEL) && !el.querySelector(BEL)) { weg.add(el); el.classList.add('gr-weg'); } }, kijk = new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1 && !veld.contains(n)) { if (n.matches(SEL)) verstop(n); n.querySelectorAll(SEL).forEach(verstop); } });
  const toon = () => { kijk.disconnect(); weg.forEach((el) => el.classList.remove('gr-weg')); weg.clear(); }; for (const b of L) verstop(b.el); kijk.observe(document.body, { childList: true, subtree: true }); B.bij(toon);
  const zet = (b) => { const p = b.p, cx = (p[0].x + p[1].x + p[2].x + p[3].x) / 4, cy = (p[0].y + p[1].y + p[2].y + p[3].y) / 4, a = Math.atan2(p[1].y - p[0].y + p[2].y - p[3].y, p[1].x - p[0].x + p[2].x - p[3].x); b.cx = cx; b.cy = cy; b.a = a; b.d.style.transform = `translate(${(cx - b.w / 2).toFixed(1)}px,${(cy - b.h / 2).toFixed(1)}px) rotate(${a.toFixed(4)}rad)`; }; L.forEach(zet);
  /* elk ding is een blokje van vier punten met vaste afstanden; blokjes duwen elkaar weg op de kant waar ze het minst in elkaar zitten */
  const lat = (a, b, l) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - l) / d / 2; a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f; };
  const stijf = (b) => { const p = b.p, s = Math.hypot(b.w, b.h); lat(p[0], p[1], b.w); lat(p[1], p[2], b.h); lat(p[2], p[3], b.w); lat(p[3], p[0], b.h); lat(p[0], p[2], s); lat(p[1], p[3], s); };
  const doos = (b) => { let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (const p of b.p) { a = Math.min(a, p.x); c = Math.max(c, p.x); d = Math.min(d, p.y); e = Math.max(e, p.y); } b.l = a; b.r = c; b.t = d; b.o = e; };
  const proj = (b, x, y) => { let a = 1e9, c = -1e9; for (const p of b.p) { const v = p.x * x + p.y * y; a = Math.min(a, v); c = Math.max(c, v); } return [a, c]; };
  function bots(A, C) {
    let min = 1e9, nx = 0, ny = 0, van = null, i0 = 0;
    for (const [q, z] of [[A, C], [C, A]]) for (let i = 0; i < 4; i++) {   // elke zijde naar buiten
      const s = q.p[i], t = q.p[(i + 1) % 4], l = Math.hypot(t.x - s.x, t.y - s.y) || 1, x = (t.y - s.y) / l, y = -(t.x - s.x) / l, kant = s.x * x + s.y * y, [m] = proj(z, x, y), diep = kant - m; if (diep <= 0) return 0; if (diep < min) { min = diep; nx = x; ny = y; van = q; i0 = i; }
    }
    const z = van === A ? C : A, s = van.p[i0], t = van.p[(i0 + 1) % 4]; let V = z.p[0], best = 1e9; for (const p of z.p) { const v = p.x * nx + p.y * ny; if (v < best) { best = v; V = p; } }
    const q = Math.abs(t.x - s.x) > Math.abs(t.y - s.y) ? (V.x - s.x) / (t.x - s.x || 1) : (V.y - s.y) / (t.y - s.y || 1), u = kl(q), lam = 1 / (u * u + (1 - u) * (1 - u)), hz = z.vast ? 0 : van.vast ? 1 : .5, hv = 1 - hz, dx = nx * min, dy = ny * min;
    V.x += dx * hz; V.y += dy * hz; s.x -= dx * (1 - u) * hv * lam; s.y -= dy * (1 - u) * hv * lam; t.x -= dx * u * hv * lam; t.y -= dy * u * hv * lam;
    const wr = .12, vx = V.x - V.ox, vy = V.y - V.oy, tv = vx * -ny + vy * nx; V.ox += -ny * tv * wr; V.oy += nx * tv * wr; return min;
  }
  // tijdens een gesprek zijn je belknoppen muurtjes: spullen stuiteren erop en liggen er nooit overheen, en je kunt er gewoon op klikken
  let laatsteWorp = Date.now(), muren = []; const muur = () => { const bel = !!X.bel?.(); if (bel !== veld.classList.contains('bel')) laatsteWorp = Date.now(); veld.classList.toggle('bel', bel); muren = !bel ? [] : [...document.querySelectorAll(BEL)].filter((e) => e.offsetWidth > 20).map((e) => { const r = zrect(e), o = H - r.bottom < 90 ? H + 60 : r.bottom, b = { vast: true, p: [[r.left, r.top], [r.right, r.top], [r.right, o], [r.left, o]].map(([x, y]) => ({ x, y, ox: x, oy: y })) }; doos(b); return b; }); }; muur(); B.elke(400, muur);
  let hand = null, tijd = 0, vorige = performance.now(), laatst = 0, aan = true, raf = 0;
  const tel = (b, v) => { if (v > 5 && tijd - b.klap > 260 && tijd - laatst > 45) { b.klap = laatst = tijd; snd('bonk', { v: Math.min(.7, .08 + v * .025), p: kl(1.5 - b.w * b.h / 30000, .7, 1.5), pan: kl(b.cx / W * 2 - 1, -1, 1) * .7 }); } };
  function stap() {
    tijd += 1000 / 60;
    for (const b of L) { b.vast = tijd < b.los; if (b.vast) continue; if (!b.vrij) { b.vrij = true; const p = b.p[Math.random() < .5 ? 0 : 1]; p.oy -= rnd(-1, 2.5); b.p.forEach((q) => { q.ox -= rnd(-.7, .7); }); } for (const p of b.p) { const vx = (p.x - p.ox) * .996, vy = (p.y - p.oy) * .996; p.ox = p.x; p.oy = p.y; p.x += kl(vx, -48, 48); p.y += kl(vy, -48, 48) + .62; } }
    if (hand) { const p = hand.b.p, w = hand.w, gx = p.reduce((s, q, i) => s + q.x * w[i], 0), gy = p.reduce((s, q, i) => s + q.y * w[i], 0), n = w.reduce((s, q) => s + q * q, 0); p.forEach((q, i) => { q.x += (hand.x - gx) * w[i] / n * .35; q.y += (hand.y - gy) * w[i] / n * .35; const d = .12; q.ox += (q.x - q.ox) * d; q.oy += (q.y - q.oy) * d; }); }
    for (let n = 0; n < 7; n++) {
      for (const b of L) { if (b.vast) { doos(b); continue; } stijf(b); for (const p of b.p) { if (p.y > H) { const v = p.y - p.oy; if (!n) tel(b, v); p.y = H; p.oy = H + (v > 3 ? v * .32 : 0); p.ox += (p.x - p.ox) * .22; } if (p.x < 0) { const v = p.x - p.ox; p.x = 0; p.ox = v * .4; } else if (p.x > W) { const v = p.x - p.ox; p.x = W; p.ox = W + v * .4; } } doos(b); }
      for (const a of L) if (!a.vast) for (const c of muren) { if (a.r < c.l || c.r < a.l || a.o < c.t || c.o < a.t) continue; bots(a, c); for (const p of c.p) { p.x = p.ox; p.y = p.oy; } doos(a); }
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], c = L[j]; if (a.vast || c.vast) continue; if (a.r < c.l || c.r < a.l || a.o < c.t || c.o < a.t) continue; const v = Math.abs(a.p[0].y - a.p[0].oy - c.p[0].y + c.p[0].oy), diep = bots(a, c); if (diep > 1 && !n) tel(a, v); }
    }
  }
  const lus = (nu) => { if (!aan) return; raf = requestAnimationFrame(lus); if (!hand && Date.now() - laatsteWorp > 20000) { vorige = nu; return; } /* alles ligt stil: niet blijven rekenen tot je weer iets pakt */ let n = Math.min(3, Math.round((nu - vorige) / (1000 / 60))); if (n > 0) { vorige = nu; while (n--) stap(); for (const b of L) zet(b); } }; raf = requestAnimationFrame(lus); B.bij(() => { aan = false; cancelAnimationFrame(raf); });
  // gooien
  B.op(veld, 'pointerdown', (v) => {
    if (!aan) return; const d = v.target.closest?.('.gr-blok'), b = L.find((q) => q.d === d); if (!b || b.vast) return; v.preventDefault(); try { veld.setPointerCapture(v.pointerId); } catch { /* dan zonder */ } const x = zp(v.clientX), y = zp(v.clientY), c = Math.cos(-b.a), s = Math.sin(-b.a), dx = x - b.cx, dy = y - b.cy, u = kl((dx * c - dy * s) / b.w + .5), w = kl((dx * s + dy * c) / b.h + .5);
    hand = { b, x, y, id: v.pointerId, w: [(1 - u) * (1 - w), u * (1 - w), u * w, (1 - u) * w] }; veld.append(b.d); veld.classList.add('pak'); laatsteWorp = Date.now();
  });
  B.op(veld, 'pointermove', (v) => { if (hand && v.pointerId === hand.id) { hand.x = zp(v.clientX); hand.y = zp(v.clientY); laatsteWorp = Date.now(); } });
  for (const n of ['pointerup', 'pointercancel']) B.op(veld, n, () => { if (hand) { snd('haal', { v: .14 }); hand = null; } veld.classList.remove('pak'); });
  snd('touw', { v: .7, p: .7 }); snd('oei', { v: .4, at: .5 }); veld.animate([0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 350);
  const knop = B.el(document.createElement('button')); knop.type = 'button'; knop.className = 'glow gr-maak'; knop.textContent = _t('Bouwvakker bellen'); B.na(2600, () => document.body.append(knop));
  let bezig = false;
  async function repareer() {   // de bouwvakker komt alles terugzetten
    if (bezig) return; bezig = true; knop.remove(); hand = null; const m = B.el(ding('gr-bouw', BOUWER + '<b class="gr-zeg"></b>')), z = m.querySelector('.gr-zeg'), zeg = (t) => { z.textContent = t; z.classList.toggle('aan', !!t); };
    snd('deun', { v: .16 }); m.classList.add('loop'); const eind = W * .56, a = m.animate([{ transform: `translateX(${W + 20}px)` }, { transform: `translateX(${eind}px)` }], { duration: 1500, fill: 'forwards' }); for (let i = 0; i < 5; i++) snd('stamp', { v: .13, at: i * .3, p: 1.5 }); await B.klaar(a);
    m.classList.remove('loop'); snd('oei', { v: .5 }); zeg(_t('Oei oei oei…')); await B.wacht(1300); zeg(''); m.classList.add('hamer'); aan = false; cancelAnimationFrame(raf);
    const rij = [...L].sort((p, q) => p.y0 - q.y0), ms = Math.min(130, 3600 / rij.length); let n = 0;
    for (const b of rij) { b.a = Math.atan2(Math.sin(b.a), Math.cos(b.a)); veld.append(b.d); b.d.animate([{ transform: b.d.style.transform }, { transform: `translate(${b.x0}px,${b.y0}px) rotate(0rad) scale(1.08)`, offset: .8 }, { transform: `translate(${b.x0}px,${b.y0}px) rotate(0rad)` }], { duration: 520, easing: 'ease-in-out', fill: 'forwards' }); if (n++ % 2 === 0) snd('tok', { v: .4, at: .3, pan: kl(b.x0 / W * 2 - 1, -1, 1) * .6 }); await B.wacht(ms); }
    await B.wacht(560); m.classList.remove('hamer'); toon(); veld.remove(); snd('ta', { v: .35 }); zeg(_t('Zo, weer gemaakt!')); await B.wacht(1500); zeg(''); m.classList.add('loop', 'terug'); await B.klaar(m.animate([{ transform: `translateX(${eind}px)` }, { transform: `translateX(${W + 20}px)` }], { duration: 1500, fill: 'forwards' })); B.stop();
  }
  const roep = () => repareer().catch(() => {}); knop.onclick = roep; B.op(document, 'keydown', (v) => { if (v.key === 'Escape') { v.stopPropagation(); B.stop(); } }, true); { const w0 = innerWidth; B.op(window, 'resize', () => { if (innerWidth !== w0) B.stop(); }); }
  return B.stop;
}
