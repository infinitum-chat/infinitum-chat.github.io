import { _t } from './i18n.js?v=1.0.100';
import { zp, zsrect, zrect, zvw, zvh } from './zoom.js?v=1.2.21';
/* Het bewerkscherm voor een foto (Streakr of verhaal): tekst, tekenen en emoji's rechtstreeks op de foto.
   Een laag staat los van de foto, in delen van de foto (x en y 0 tot 1, maten x de kortste kant), dus hij klopt op elk formaat:
     { t: 'tekst', s, x, y, k, r, f, c, b, w }   k = lettergrootte, r = draaiing, f = lettertype, c = kleur, b = 0 los / 1 gevuld vlak / 2 donker vlak, w = regelbreedte in em
     { t: 'emoji', s, x, y, k, r }   { t: 'lijn', p: [x, y, x, y, … in duizendsten], k, c }
   Zo kan een verhaal later nog worden aangepast: de foto en de lagen worden los bewaard. */
const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const MIC = {
  wie: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.3A6.5 6.5 0 0 1 21.5 20"/>'), niet: svg('<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 9-6M15.5 15.5l5 5M20.5 15.5l-5 5"/>'), wel: svg('<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 9-6M15 18l2.2 2.2 4.3-4.4"/>'), door: svg('<path d="M9 5l7 7-7 7"/>'),
  gum: svg('<path d="M9 20h11M4.8 14.4l8.8-8.8a2 2 0 0 1 2.8 0l3 3a2 2 0 0 1 0 2.8L10.8 20H8.4l-3.6-2.8a2 2 0 0 1 0-2.8zM9.4 10l5.8 5.8"/>'),
  tekst: svg('<path d="M3.5 18 8.5 6l5 12M5.3 14h6.4"/><circle cx="17.7" cy="15" r="3"/><path d="M20.7 12v6"/>'), pen: svg('<path d="M4 20l1.2-4.5L16 4.7a2 2 0 0 1 2.8 0l.5.5a2 2 0 0 1 0 2.8L8.5 18.8z"/><path d="M14 6.7l3.3 3.3"/>'),
  emoji: svg('<circle cx="12" cy="12" r="9"/><path d="M8.3 14.2a4.3 4.3 0 0 0 7.4 0M9 9.5v.01M15 9.5v.01"/>'), klok: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9.5 2.5h5"/>'), undo: svg('<path d="M4 9h10a5.5 5.5 0 0 1 0 11H8M4 9l4.5-4.5M4 9l4.5 4.5"/>'),
  bin: svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'), back: svg('<path d="M15 5l-7 7 7 7"/>'), x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), send: svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'), zoek: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>')
};
export const KLEUR = ['#ffffff', '#14141c', '#ff4d5e', '#ff8a2b', '#ffd23f', '#3ecf72', '#35b8ff', '#5b6bff', '#c15cff', '#ff6fb5'];
const LETTER = [['700', null, 1.22], ['600', '"Playfair Display", serif', 1.22], ['700', '"Caveat", cursive', 1.05], ['400', '"Bebas Neue", sans-serif', 1.05]], NAAM = ['Standaard', 'Sierlijk', 'Handschrift', 'Smal'];
const EMOJIS = '😂 😍 🥰 😎 🤩 😭 😅 🙃 😴 🤯 🥳 🤔 😱 🙄 😇 🤫 ❤️ 💔 🔥 ✨ 💯 👀 👍 👎 👏 🙏 💪 ✌️ 🤝 🎉 🎂 🎁 🎵 ⚽ 🎮 🏆 ☀️ 🌙 🌧️ ❄️ 🌈 🍕 🍔 🍟 🍦 ☕ 🐶 🐱 🦆 🌸 🏖️ ✈️ 🚗 🏠 📍 ⭐ 💤 💸 ✅ ❌'.split(' ');
const licht = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150; };
const klem = (v, a, b) => Math.min(b, Math.max(a, v));
let basisFont = '';
const font = (f, px) => { const l = LETTER[f] || LETTER[0]; return `${l[0]} ${px}px ${l[1] || (basisFont ||= getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'sans-serif')}`; };
export const laadLetters = () => Promise.all(LETTER.map((_, f) => document.fonts?.load(font(f, 40)).catch(() => {})));

/* regels van een tekst: eigen enters blijven, te lange regels breken af op w (in em) */
function regels(g, L, px) {
  g.font = font(L.f, px); const max = L.w * px, uit = [];
  for (const r of String(L.s).split('\n')) { let nu = '';
    for (const wd of r.split(' ')) { let w = wd; const p = nu ? nu + ' ' + w : w; if (g.measureText(p).width <= max) { nu = p; continue; } if (nu) uit.push(nu);
      while (g.measureText(w).width > max && w.length > 1) { let k = w.length - 1; while (k > 1 && g.measureText(w.slice(0, k)).width > max) k--; uit.push(w.slice(0, k)); w = w.slice(k); } nu = w; }
    uit.push(nu); }
  return uit.map((s) => [s, g.measureText(s).width]);
}
const meter = document.createElement('canvas').getContext('2d');
function maat(L, W, H) {   // de doos om een laag, in pixels (zonder draaiing)
  const u = Math.min(W, H), px = L.k * u; if (L.t === 'emoji') return { w: px * 1.2, h: px * 1.2 };
  const r = regels(meter, L, px), lh = px * (LETTER[L.f] || LETTER[0])[2]; return { w: Math.max(...r.map((x) => x[1]), px * .5) + px * .7, h: r.length * lh + px * .3, r, lh };
}
function lijn(g, L, W, H) {
  const u = Math.min(W, H), p = L.p; if (p.length < 2) return; g.strokeStyle = L.c; g.lineWidth = L.k * u; g.lineCap = g.lineJoin = 'round'; g.beginPath(); const X = (i) => p[i] / 1000 * W, Y = (i) => p[i + 1] / 1000 * H; g.moveTo(X(0), Y(0));
  if (p.length < 5) g.lineTo(X(p.length - 2) + .01, Y(p.length - 2)); else { for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 2)) / 2, (Y(i) + Y(i + 2)) / 2); g.lineTo(X(p.length - 2), Y(p.length - 2)); } g.stroke();
}
/* de gum: een lijn eerst in kleine stapjes hakken (precies zoals hij getekend is), dan alles weghalen wat dicht bij a-b ligt; geeft de stukken die overblijven, of null als hij niet geraakt is */
function hak(p) {
  if (p.length < 5) return p.slice(); const uit = [p[0], p[1]], zet = (x, y) => { x = Math.round(x * 10) / 10; y = Math.round(y * 10) / 10; if (Math.hypot(x - uit.at(-2), y - uit.at(-1)) >= 3) uit.push(x, y); }; let x = p[0], y = p[1];
  const boog = (cx, cy, ex, ey) => { const n = Math.max(1, Math.ceil((Math.hypot(cx - x, cy - y) + Math.hypot(ex - cx, ey - cy)) / 5)); for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; zet(s * s * x + 2 * s * t * cx + t * t * ex, s * s * y + 2 * s * t * cy + t * t * ey); } x = ex; y = ey; };
  for (let i = 2; i < p.length - 2; i += 2) boog(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2); boog((x + p.at(-2)) / 2, (y + p.at(-1)) / 2, p.at(-2), p.at(-1)); return uit;
}
function gumLijn(L, W, H, ax, ay, bx, by, r) {
  const p = L.d ? L.p : hak(L.p), dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy, rr = r + L.k * Math.min(W, H) / 2, uit = []; let nu = [], raak = false;
  for (let i = 0; i < p.length; i += 2) { const x = p[i] / 1000 * W - ax, y = p[i + 1] / 1000 * H - ay, t = len ? klem((x * dx + y * dy) / len, 0, 1) : 0; if (Math.hypot(x - t * dx, y - t * dy) < rr) { raak = true; if (nu.length > 2) uit.push(nu); nu = []; } else nu.push(p[i], p[i + 1]); }
  if (!raak) return null; if (nu.length > 2) uit.push(nu); return uit.map((q) => ({ t: 'lijn', p: q, k: L.k, c: L.c, d: 1 }));
}
function teken1(g, L, W, H) {
  if (L.t === 'lijn') return lijn(g, L, W, H);
  const px = L.k * Math.min(W, H); g.save(); g.translate(L.x * W, L.y * H); g.rotate(L.r || 0); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (L.t === 'emoji') { g.font = `${px}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; g.fillText(L.s, 0, px * .05); g.restore(); return; }
  const { r, lh } = maat(L, W, H), top = -r.length * lh / 2;
  if (L.b) { g.fillStyle = L.b === 1 ? L.c : 'rgba(8,8,18,.62)'; r.forEach(([s, w], i) => { if (!s) return; g.beginPath(); g.roundRect(-w / 2 - px * .35, top + i * lh - px * .1, w + px * .7, lh + px * .2, px * .28); g.fill(); }); }
  else { g.shadowColor = licht(L.c) ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.35)'; g.shadowBlur = px * .16; g.shadowOffsetY = px * .03; }
  g.fillStyle = L.b === 1 ? (licht(L.c) ? '#14141c' : '#fff') : L.c; g.font = font(L.f, px); r.forEach(([s], i) => g.fillText(s, 0, top + lh * (i + .5) + px * .04)); g.restore();
}
export const tekenLagen = (g, W, H, lagen, niet) => { for (const L of lagen) if (L !== niet) teken1(g, L, W, H); };
export function plat(base, lagen) {   // de foto met alles erop, op ware grootte
  if (!lagen.length) return base; const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const g = c.getContext('2d'); g.drawImage(base, 0, 0); tekenLagen(g, c.width, c.height, lagen); return c;
}
/* lagen die van de server terugkomen: alleen wat dit scherm zelf maakt */
export function leesLagen(s) {
  let l; try { l = JSON.parse(s || '[]'); } catch { return []; } const n = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? klem(v, a, b) : d), kl = (c) => (KLEUR.includes(c) ? c : KLEUR[0]);
  return (Array.isArray(l) ? l : []).slice(0, 500).map((o) => o?.t === 'lijn' && Array.isArray(o.p) ? { t: 'lijn', p: o.p.filter((v) => typeof v === 'number' && isFinite(v)).slice(0, 8000), k: n(o.k, .002, .2, .02), c: kl(o.c) }
    : o?.t === 'emoji' || o?.t === 'tekst' ? { t: o.t, s: String(o.s || '').slice(0, o.t === 'emoji' ? 16 : 200), x: n(o.x, -.2, 1.2, .5), y: n(o.y, -.2, 1.2, .5), k: n(o.k, .02, 1.5, .1), r: n(o.r, -99, 99, 0), ...(o.t === 'tekst' ? { f: n(o.f, 0, 3, 0) | 0, c: kl(o.c), b: n(o.b, 0, 2, 0) | 0, w: n(o.w, 1, 90, 10) } : {}) } : null).filter((o) => o && (o.s || o.p?.length > 1));
}

/* een knop in de gereedschapsrij: rond icoon met een woord eronder (telefoon) of ernaast (pc) */
export function gereedschap(h, ic, tekst, fn) {
  const i = h('span', { class: 'fbw-i', html: ic }), t = h('small', { text: tekst }), b = h('button', { class: 'fbw-t', type: 'button', onclick: (e) => { e.stopPropagation(); fn(b); } }, i, t); b.zet = (tk, aan, eigen) => { t.textContent = tk; if (eigen) t.setAttribute('data-user-text', ''); else t.removeAttribute('data-user-text'); b.classList.toggle('on', !!aan); }; b.icoon = (s) => { i.innerHTML = s; }; return b;
}

/* o: { base, lagen, kop, terug, terugX (kruisje in plaats van pijl), knoppen: [extra gereedschap], voet: element }; geeft { stop } */
export function fotoScherm(h, root, o) {
  const lagen = o.lagen, cv = h('canvas', { class: 'fbw-cv', tabindex: '0', 'aria-label': _t('Je foto. Tik om tekst te zetten.') }), beeld = h('div', { class: 'fbw-beeld' }), waas = h('div', { class: 'fbw-waas' }), prul = h('div', { class: 'fbw-prul', html: MIC.bin, 'aria-hidden': 'true' });
  let klein = null, W = 0, H = 0, raf = 0, kies = null, typt = null, pen = null, sleep = null, lijnX = false, lijnY = false; const vinger = new Map(), oud = o.oud || [], stand = { kleur: 0, penk: 2, dik: 1, f: 0, b: 0 };
  { const t = document.createElement('canvas'); t.width = 48; t.height = Math.max(1, Math.round(48 * o.base.height / o.base.width)); t.getContext('2d').drawImage(o.base, 0, 0, t.width, t.height); waas.style.backgroundImage = `url(${t.toDataURL('image/jpeg', .7)})`; }

  const verf = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(nu); };
  function nu() {
    if (!W) return; const g = cv.getContext('2d'); g.drawImage(klein, 0, 0); tekenLagen(g, W, H, lagen, typt?.L);
    if (sleep?.mv && (lijnX || lijnY)) { g.strokeStyle = '#ffd23f'; g.lineWidth = Math.max(1, W / 400); g.beginPath(); if (lijnX) { g.moveTo(W / 2, 0); g.lineTo(W / 2, H); } if (lijnY) { g.moveTo(0, H / 2); g.lineTo(W, H / 2); } g.stroke(); }
    if (pen?.gum && pen.bij) { g.beginPath(); g.arc(pen.bij[0], pen.bij[1], gumR(), 0, 7); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = px(3.2); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = px(1.6); g.stroke(); }
    if (kies && !typt && !pen) { const m = maat(kies, W, H), e = px(1); g.save(); g.translate(kies.x * W, kies.y * H); g.rotate(kies.r || 0); g.strokeStyle = '#fff'; g.lineWidth = 1.6 * e; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4 * e; g.beginPath(); g.roundRect(-m.w / 2 - 5 * e, -m.h / 2 - 5 * e, m.w + 10 * e, m.h + 10 * e, 10 * e); g.stroke();
      if (!vinger.size || sleep?.greep) { g.fillStyle = '#fff'; g.beginPath(); g.arc(m.w / 2 + 5 * e, m.h / 2 + 5 * e, 8 * e, 0, 7); g.fill(); } g.restore(); }
  }
  const gumR = () => px([9, 15, 26][stand.dik]);
  const gum = (x, y) => { const [ax, ay] = pen.bij || [x, y]; pen.bij = [x, y]; for (let i = lagen.length - 1; i >= 0; i--) { if (lagen[i].t !== 'lijn') continue; const n = gumLijn(lagen[i], W, H, ax, ay, x, y, gumR()); if (!n) continue; if (!pen.stap) { stap(); pen.stap = true; } lagen.splice(i, 1, ...n); } verf(); };
  const px = (n) => n * W / (cv.clientWidth || 1);   // n schermpixels in canvaspixels
  function pas() {
    const bw = beeld.clientWidth, bh = beeld.clientHeight; if (!bw || !bh) return; const s = Math.min(bw / o.base.width, bh / o.base.height), cw = o.base.width * s, ch = o.base.height * s, d = Math.min(Math.max(1, devicePixelRatio || 1), 2, 1600 / Math.max(cw, ch));
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; const w = Math.max(1, Math.round(cw * d)), hh = Math.max(1, Math.round(ch * d)); if (w === W && hh === H) return; W = cv.width = w; H = cv.height = hh; klein = document.createElement('canvas'); klein.width = W; klein.height = H; klein.getContext('2d').drawImage(o.base, 0, 0, W, H); nu();
  }

  /* ongedaan maken */
  const stap = () => { oud.push(JSON.stringify(lagen)); if (oud.length > 60) oud.shift(); knopjes(); };
  const terug = () => { if (!oud.length) return; const l = JSON.parse(oud.pop()); kies = null; lagen.splice(0, lagen.length, ...l); knopjes(); verf(); };
  const undo = h('button', { class: 'fbw-r', type: 'button', html: MIC.undo, title: _t('Ongedaan maken'), 'aria-label': _t('Ongedaan maken'), onclick: terug });
  const knopjes = () => { undo.hidden = !oud.length; };

  /* aanwijzen en slepen */
  const plek = (e) => { const r = zsrect(cv); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const binnen = (L, x, y, m) => { const dx = x - L.x * W, dy = y - L.y * H, c = Math.cos(-(L.r || 0)), s = Math.sin(-(L.r || 0)); return [dx * c - dy * s, dx * s + dy * c, m || maat(L, W, H)]; };
  const raak = (x, y) => { const e = px(8); for (let i = lagen.length - 1; i >= 0; i--) { const L = lagen[i]; if (L.t === 'lijn') continue; const [a, b, m] = binnen(L, x, y), rw = Math.max(m.w / 2 + e, px(22)), rh = Math.max(m.h / 2 + e, px(22)); if (Math.abs(a) < rw && Math.abs(b) < rh) return L; } return null; };
  const opGreep = (x, y) => { if (!kies) return false; const [a, b, m] = binnen(kies, x, y), e = px(5); return Math.hypot(a - m.w / 2 - e, b - m.h / 2 - e) < px(20); };
  const bovenPrul = (e) => { const r = zsrect(prul); return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width * .9; };
  const greepKnijp = () => { const [a, b] = [...vinger.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  cv.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || typt) return; e.preventDefault(); cv.focus({ preventScroll: true }); const [x, y] = plek(e); try { cv.setPointerCapture(e.pointerId); } catch { /* al los */ } vinger.set(e.pointerId, [x, y]);
    if (pen?.gum) { if (vinger.size > 1) return; pen.stap = false; pen.bij = null; pen.wis = e.pointerId; gum(x, y); return; }
    if (pen) { if (vinger.size > 1) return; stap(); pen.L = { t: 'lijn', p: [Math.round(x / W * 1000), Math.round(y / H * 1000)], k: [.008, .018, .04][stand.dik], c: KLEUR[stand.penk] }; lagen.push(pen.L); verf(); return; }
    if (vinger.size === 2) { const L = kies || raak(x, y); if (!L) return; kies = L; if (!sleep?.stap) stap(); sleep = { L, stap: true, mv: true, knijp: greepKnijp(), o: { ...L } }; return; }
    if (vinger.size > 2) return; const g = opGreep(x, y), L = g ? kies : raak(x, y); sleep = { L, x, y, o: L && { ...L }, was: kies, greep: g, stap: false, mv: false }; if (L) { kies = L; if (!g) { lagen.splice(lagen.indexOf(L), 1); lagen.push(L); } } verf();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!vinger.has(e.pointerId)) { if (pen?.gum && e.pointerType === 'mouse') { pen.bij = plek(e); verf(); } if (e.pointerType === 'mouse' && !pen && !typt) { const [x, y] = plek(e); cv.style.cursor = opGreep(x, y) ? 'nwse-resize' : raak(x, y) ? 'grab' : 'text'; } return; }
    const [x, y] = plek(e); vinger.set(e.pointerId, [x, y]);
    if (pen?.gum) { if (pen.wis === e.pointerId) gum(x, y); return; }
    if (pen?.L) { const p = pen.L.p, a = Math.round(x / W * 1000), b = Math.round(y / H * 1000); if (Math.hypot(a - p.at(-2), b - p.at(-1)) >= 4 && p.length < 8000) { p.push(a, b); verf(); } return; }
    if (!sleep?.L) { if (sleep && Math.hypot(x - sleep.x, y - sleep.y) > px(7)) sleep.mv = true; return; } const L = sleep.L, b = sleep.o;
    if (sleep.knijp) { if (vinger.size < 2) return; const n = greepKnijp(), k = sleep.knijp; L.k = klem(b.k * n.d / k.d, .03, 1.2); L.r = recht(b.r + n.a - k.a); L.x = klem(b.x + (n.x - k.x) / W, -.05, 1.05); L.y = klem(b.y + (n.y - k.y) / H, -.05, 1.05); verf(); return; }
    if (!sleep.mv && Math.hypot(x - sleep.x, y - sleep.y) < px(5)) return; if (!sleep.stap) { const nuL = { ...L }; Object.assign(L, b); stap(); Object.assign(L, nuL); sleep.stap = true; } sleep.mv = true;
    if (sleep.greep) { const cx = L.x * W, cy = L.y * H; L.k = klem(b.k * Math.hypot(x - cx, y - cy) / (Math.hypot(sleep.x - cx, sleep.y - cy) || 1), .03, 1.2); L.r = recht(b.r + Math.atan2(y - cy, x - cx) - Math.atan2(sleep.y - cy, sleep.x - cx)); verf(); return; }
    let nx = b.x + (x - sleep.x) / W, ny = b.y + (y - sleep.y) / H; lijnX = Math.abs(nx - .5) * W < px(7); lijnY = Math.abs(ny - .5) * H < px(7); L.x = lijnX ? .5 : klem(nx, 0, 1); L.y = lijnY ? .5 : klem(ny, 0, 1);
    beeld.classList.add('sleept'); prul.classList.toggle('op', bovenPrul(e)); verf();
  });
  const recht = (r) => { const q = Math.PI / 2, n = Math.round(r / q) * q; return Math.abs(r - n) < .07 ? n : r; };
  const los = (e, af) => {
    if (!vinger.delete(e.pointerId)) return; if (pen) { pen.L = null; if (pen.wis === e.pointerId) { pen.wis = null; if (e.pointerType !== 'mouse') pen.bij = null; verf(); } return; } const s = sleep; if (!s) return; if (vinger.size) return; sleep = null; lijnX = lijnY = false; beeld.classList.remove('sleept');
    if (prul.classList.contains('op')) { prul.classList.remove('op'); if (s.L) { lagen.splice(lagen.indexOf(s.L), 1); kies = null; } } else if (!s.mv && !af) { if (s.L && !s.greep) { if (s.L.t === 'tekst' && (s.was === s.L || e.pointerType !== 'mouse')) return tikTekst(s.L); } else if (!s.L) { if (s.was) kies = null; else return tikTekst(null, s.x / W, s.y / H); } } verf();
  };
  cv.addEventListener('pointerleave', () => { if (pen?.gum && pen.wis == null) { pen.bij = null; verf(); } }); cv.addEventListener('pointerup', (e) => los(e)); cv.addEventListener('pointercancel', (e) => los(e, true)); cv.addEventListener('dblclick', () => { if (kies?.t === 'tekst' && !typt) tikTekst(kies); });
  let wielT = 0; cv.addEventListener('wheel', (e) => { const [x, y] = plek(e), L = kies || raak(x, y); if (!L || pen) return; e.preventDefault(); if (Date.now() - wielT > 600) stap(); wielT = Date.now(); kies = L; L.k = klem(L.k * Math.exp(-e.deltaY * .0015), .03, 1.2); verf(); }, { passive: false });
  const weg = () => { if (!kies) return; stap(); lagen.splice(lagen.indexOf(kies), 1); kies = null; verf(); };

  /* balk met keuzes, over de onderkant van de foto */
  const balk = h('div', { class: 'fbw-balk', hidden: true }), toonBalk = (...k) => { balk.replaceChildren(...k); balk.hidden = !k.length; };
  const kleuren = (nr, zet) => { const r = h('div', { class: 'fbw-kl' }, KLEUR.map((c, i) => h('button', { type: 'button', style: 'background:' + c, class: i === nr ? 'on' : '', 'aria-label': _t('Kleur {0}', i + 1), 'aria-pressed': String(i === nr), onclick: (e) => { e.preventDefault(); [...r.children].forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); }); zet(i); } }))); r.addEventListener('pointerdown', (e) => e.preventDefault()); return r; };
  const klaarKnop = (fn) => h('button', { class: 'fbw-klaar', type: 'button', text: _t('Klaar'), onclick: fn });

  /* tekst typen: groot in beeld, precies zoals hij op de foto komt */
  function tikTekst(L, x = .5, y = .42) {
    penUit(); toonBalk(); kies = null; const nieuw = !L, d = L ? { ...L } : { t: 'tekst', s: '', x, y: klem(y, .08, .92), k: .088, r: 0, f: stand.f, c: KLEUR[stand.kleur], b: stand.b, w: 10 }; typt = { L };
    const ta = h('textarea', { class: 'fbw-ta', rows: 1, maxlength: 200, placeholder: _t('Typ iets…'), 'aria-label': _t('Tekst op je foto') }); ta.value = d.s;
    const pz = () => Math.max(20, klem(d.k, .05, .16) * Math.min(cv.clientWidth, cv.clientHeight)), maatTa = () => { ta.style.font = font(d.f, pz()).replace('px ', 'px/' + LETTER[d.f][2] + ' '); ta.style.color = d.b === 1 ? (licht(d.c) ? '#14141c' : '#fff') : d.c; ta.style.background = d.b === 1 ? d.c : d.b ? 'rgba(8,8,18,.62)' : 'none'; ta.style.textShadow = d.b || !licht(d.c) ? 'none' : '0 1px 6px rgb(0 0 0 / .55)';
      ta.style.width = 'auto'; meter.font = font(d.f, pz()); const br = Math.max(...(ta.value || ta.placeholder).split('\n').map((r) => meter.measureText(r).width)) + pz() * .9; ta.style.width = Math.min(br, typ.clientWidth * .94, cv.clientWidth * .86 * Math.min(1, .16 / d.k) + pz() * .9) + 'px'; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    const lt = h('div', { class: 'fbw-lt' }, LETTER.map((l, i) => h('button', { type: 'button', style: `font:${font(i, 17)}`, title: _t(NAAM[i]), 'aria-label': _t(NAAM[i]), text: 'Aa', onclick: (e) => { d.f = stand.f = i; zie(); } }))), vl = h('button', { class: 'fbw-vl', type: 'button', title: _t('Vlak achter de tekst'), 'aria-label': _t('Vlak achter de tekst'), text: 'A', onclick: () => { d.b = stand.b = (d.b + 1) % 3; zie(); } });
    const zie = () => { [...lt.children].forEach((b, i) => { b.classList.toggle('on', i === d.f); b.setAttribute('aria-pressed', String(i === d.f)); }); vl.dataset.b = d.b; maatTa(); };
    const klaar = () => {
      if (!typt) return; vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); typ.remove(); root.classList.remove('typt'); const s = ta.value.replace(/\s+$/, '').replace(/^\n+/, ''); typt = null;
      if (!s.trim()) { if (!nieuw) { stap(); lagen.splice(lagen.indexOf(L), 1); } } else { d.s = s; if (nieuw || s !== L.s || d.f !== L.f) d.w = .86 * W / (Math.min(d.k, .16) * Math.min(W, H)); if (nieuw || JSON.stringify(d) !== JSON.stringify(L)) { stap(); if (nieuw) lagen.push(L = d); else Object.assign(L, d); } const m = maat(L, W, H); if (nieuw) { L.x = klem(L.x, Math.min(.5, m.w / 2 / W + .02), Math.max(.5, 1 - m.w / 2 / W - .02)); L.y = klem(L.y, Math.min(.5, m.h / 2 / H + .02), Math.max(.5, 1 - m.h / 2 / H - .02)); } kies = L; }
      verf(); cv.focus({ preventScroll: true });
    };
    const typ = h('div', { class: 'fbw-typ', onclick: (e) => { if ((e.target === typ || e.target === mid) && Date.now() - sinds > 450) klaar(); } }), sinds = Date.now(), mid = h('div', { class: 'fbw-mid' }, ta), vv = window.visualViewport, fit = () => { if (o.tel && vv) { typ.style.height = zp(vv.height) + 'px'; typ.style.top = zp(vv.offsetTop) + 'px'; } maatTa(); };
    typ.append(h('div', { class: 'fbw-typt' }, klaarKnop(klaar)), mid, h('div', { class: 'fbw-typo' }, h('div', { class: 'fbw-rij' }, vl, lt), kleuren(KLEUR.indexOf(d.c), (i) => { d.c = KLEUR[i]; stand.kleur = i; maatTa(); })));
    typ.querySelector('.fbw-typo').addEventListener('pointerdown', (e) => e.preventDefault());   // het toetsenbord blijft open
    ta.addEventListener('input', maatTa); ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); klaar(); } }); vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
    (o.tel ? root : beeld).append(typ); root.classList.add('typt'); zie(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); setTimeout(fit, 60); laadLetters().then(() => typt && maatTa()); verf();
  }

  /* tekenen */
  function penUit() { if (!pen) return; pen = null; penB.classList.remove('on'); cv.style.cursor = ''; toonBalk(); verf(); }
  function penAan() {
    if (pen) return penUit(); kies = null; pen = { L: null }; penB.classList.add('on'); emB.classList.remove('on'); cv.style.cursor = 'crosshair'; const dik = h('div', { class: 'fbw-dik' }, [6, 11, 19].map((n, i) => h('button', { type: 'button', class: i === stand.dik ? 'on' : '', 'aria-label': _t('Dikte {0}', i + 1), onclick: () => { stand.dik = i; [...dik.children].forEach((b, k) => b.classList.toggle('on', k === i)); } }, h('i', { style: `width:${n}px;height:${n}px` }))));
    const wis = h('button', { class: 'fbw-gum', type: 'button', html: MIC.gum, title: _t('Gum'), 'aria-label': _t('Gum'), 'aria-pressed': 'false', onclick: () => gumAan(!pen.gum) }), kl = kleuren(stand.penk, (i) => { stand.penk = i; gumAan(false); });
    const gumAan = (aan) => { pen.gum = aan; pen.bij = null; wis.classList.toggle('on', aan); wis.setAttribute('aria-pressed', String(aan)); kl.classList.toggle('uit', aan); cv.style.cursor = aan ? 'none' : 'crosshair'; verf(); };
    toonBalk(h('div', { class: 'fbw-rij' }, h('div', { class: 'fbw-dik' }, dik, wis), klaarKnop(penUit)), kl); verf();
  }
  /* emoji's */
  function emojiAan() {
    const open = emB.classList.contains('on'); penUit(); toonBalk(); emB.classList.toggle('on', !open); if (open) return;
    toonBalk(h('div', { class: 'fbw-em' }, EMOJIS.map((s) => h('button', { type: 'button', text: s, onclick: () => { stap(); const n = lagen.filter((L) => L.t === 'emoji').length; kies = { t: 'emoji', s, x: .5 + (n % 3 - 1) * .07 * (n ? 1 : 0), y: .4 + n % 4 * .05, k: .2, r: 0 }; lagen.push(kies); emB.classList.remove('on'); toonBalk(); verf(); } }))));
  }
  const tkB = gereedschap(h, MIC.tekst, _t('Tekst'), () => tikTekst(null)), penB = gereedschap(h, MIC.pen, _t('Tekenen'), penAan), emB = gereedschap(h, MIC.emoji, _t('Emoji'), emojiAan);
  const onKey = (e) => {
    if (typt || !root.isConnected || e.target.closest?.('input, textarea, .vh-mu')) return;
    if (e.key === 'Escape' && (kies || pen || !balk.hidden)) { e.stopImmediatePropagation(); e.preventDefault(); kies = null; penUit(); emB.classList.remove('on'); toonBalk(); verf(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && kies) { e.preventDefault(); weg(); } else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); terug(); }
    else if (kies && /^Arrow/.test(e.key)) { e.preventDefault(); const n = e.shiftKey ? .05 : .01; if (!e.repeat) stap(); kies.x = klem(kies.x + (e.key === 'ArrowRight' ? n : e.key === 'ArrowLeft' ? -n : 0), 0, 1); kies.y = klem(kies.y + (e.key === 'ArrowDown' ? n : e.key === 'ArrowUp' ? -n : 0), 0, 1); verf(); }
  };
  document.addEventListener('keydown', onKey, true); const ro = new ResizeObserver(pas); ro.observe(beeld);
  beeld.append(waas, cv, prul, balk); knopjes();
  kader(h, root, { kop: o.kop, terug: o.terug, terugX: o.terugX, rechts: undo, beeld, zij: h('div', { class: 'fbw-tools' }, tkB, penB, emB, o.knoppen || []), voet: o.voet }); pas(); laadLetters().then(verf);
  return { stop() { document.removeEventListener('keydown', onKey, true); ro.disconnect(); cancelAnimationFrame(raf); }, klaar() { if (typt) root.querySelector('.fbw-typ .fbw-klaar')?.click(); penUit(); kies = null; } };
}

/* het kader van alle stappen: telefoon = beeld over het hele scherm met de knoppen erop; pc = beeld links, paneel rechts */
export function kader(h, root, { kop, terug, terugX, rechts, beeld, zij, voet, cls }) {
  root.classList.add('fbw'); root.replaceChildren(h('div', { class: 'fbw-top' }, h('button', { class: 'fbw-r', type: 'button', html: terugX ? MIC.x : MIC.back, title: terugX ? _t('Sluiten') : _t('Terug'), 'aria-label': terugX ? _t('Sluiten') : _t('Terug'), onclick: terug }), h('b', { text: kop }), h('span', { class: 'fbw-rechts' }, rechts || null)),
    h('div', { class: 'fbw-vak' + (cls ? ' ' + cls : '') }, beeld || null, h('div', { class: 'fbw-zij' }, zij, voet || null)));
}

/* Het menu van het plusje (en van de camera bij een vriend, en het plusje bij je verhaal): eerst kiezen wat je maakt, dan pas een groot scherm.
   anker = de knop waar het uit klapt (null = midden in beeld); items = [{ ic, t, fn }]; o = { hint, op(files) = geplakt of hierheen gesleept } */
export function maakMenu(h, anker, items, o = {}) {
  if (document.querySelector('.mk-laag')) return; const el = h('div', { class: 'mk-menu', role: 'menu', 'aria-label': _t('Maken') }), laag = h('div', { class: 'mk-laag' }, el); let weg = false;
  const knop = items.map((x, i) => h('button', { type: 'button', role: 'menuitem', style: '--i:' + i, onclick: () => { dicht(true); x.fn(); } }, h('span', { class: 'mk-mi', html: x.ic }), h('b', { text: x.t }))); el.append(...knop); if (o.hint) el.append(h('p', { text: o.hint }));
  const dicht = (stil) => { if (weg) return; weg = true; document.removeEventListener('keydown', toets, true); document.removeEventListener('paste', plak); removeEventListener('resize', nu); anker?.classList.remove('mk-op'); anker?.setAttribute('aria-expanded', 'false'); laag.classList.add('weg'); setTimeout(() => laag.remove(), 170); if (!stil) anker?.focus?.({ preventScroll: true }); };
  const nu = () => dicht(true), beeld = (l) => [...(l || [])].filter((x) => /^(image|video)\//.test(x.type || '')), bestand = (l) => { const a = beeld(l); if (a.length && o.op) { dicht(true); o.op(a); return true; } return false; };
  const plak = (e) => { if (bestand([...(e.clipboardData?.items || [])].map((i) => i.kind === 'file' && i.getAsFile()).filter(Boolean))) e.preventDefault(); };
  const toets = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); dicht(); return; } if (e.key === 'Tab') { e.preventDefault(); return; }
    const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (n || e.key === 'Home' || e.key === 'End') { e.preventDefault(); const i = knop.indexOf(document.activeElement); knop[e.key === 'Home' ? 0 : e.key === 'End' ? knop.length - 1 : (i + n + knop.length) % knop.length].focus(); }
  };
  laag.addEventListener('click', (e) => { if (e.target === laag) dicht(); }); laag.addEventListener('contextmenu', (e) => e.preventDefault()); laag.addEventListener('dragover', (e) => e.preventDefault()); laag.addEventListener('drop', (e) => { e.preventDefault(); bestand(e.dataTransfer?.files); });
  document.addEventListener('keydown', toets, true); document.addEventListener('paste', plak); addEventListener('resize', nu); document.body.append(laag);
  const a = anker?.isConnected ? zrect(anker) : null, B = el.offsetWidth, H = el.offsetHeight, vw = zvw(), vh = zvh(), x = a ? (a.left + a.width / 2 > vw / 2 ? a.right - B : a.left) : (vw - B) / 2, op = a && a.top - H - 12 > 8 && a.top + a.height / 2 > vh / 2, y = a ? (op ? a.top - H - 12 : a.bottom + 10) : (vh - H) / 2;
  const L = Math.max(10, Math.min(vw - B - 10, x)), T = Math.max(10, Math.min(vh - H - 10, y)); el.style.left = L + 'px'; el.style.top = T + 'px'; el.style.transformOrigin = a ? `${a.left + a.width / 2 - L}px ${op ? H + 30 : -20}px` : '50% 50%'; el.classList.toggle('op', !!op);
  anker?.classList.add('mk-op'); anker?.setAttribute('aria-haspopup', 'menu'); anker?.setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => laag.classList.add('aan')); if (matchMedia('(hover: hover)').matches) knop[0]?.focus({ preventScroll: true }); else { el.tabIndex = -1; el.focus({ preventScroll: true }); }
}
