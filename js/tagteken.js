/* Tag: alles wat je op het speelveld ziet. De baan zelf wordt één keer getekend (vast()), daarna alleen nog wat beweegt. Alles is zelf getekend. */
import { W, H, T, KOL, RIJ, plank, BR, HO } from './tagbaan.js?v=1.0.0';
import { plaatje, D } from './tagpop.js?v=1.0.0';
const TAU = Math.PI * 2, rr = (c, x, y, b, h, r) => { c.beginPath(); c.roundRect(x, y, b, h, r); }, vorm = (c, f, s = D, l = 3) => { if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = l; c.stroke(); } };
const toeval = (n) => { let a = n * 9301 + 49297; return () => ((a = (a * 9301 + 49297) % 233280) / 233280); };
const grad = (c, k) => { const g = c.createLinearGradient(0, 0, 0, H); k.forEach((x, i) => g.addColorStop(i / (k.length - 1), x)); return g; };
export const RAND = { speeltuin: ['#7cc8f5', '#58b368'], daken: ['#3b2f72', '#2b2454'], kasteel: ['#39405f', '#2a3049'], ruimte: ['#0d1030', '#0d1030'] };   // wat er naast en onder de baan te zien is
const DEUR = { A: '#ff7a45', B: '#3d9bff', C: '#8edc4e' };

/* ---------- achtergronden ---------- */
const wolk = (c, x, y, s) => { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, 46 * s, 20 * s, 0, 0, TAU); c.ellipse(x - 26 * s, y + 5 * s, 28 * s, 15 * s, 0, 0, TAU); c.ellipse(x + 30 * s, y + 6 * s, 30 * s, 14 * s, 0, 0, TAU); c.ellipse(x + 6 * s, y - 14 * s, 25 * s, 18 * s, 0, 0, TAU); c.fill(); };
const boom = (c, x, y, s, k) => { c.fillStyle = '#7fa07a'; c.fillRect(x - 7 * s, y - 60 * s, 14 * s, 62 * s); c.fillStyle = k; c.beginPath(); c.arc(x, y - 92 * s, 44 * s, 0, TAU); c.arc(x - 32 * s, y - 68 * s, 29 * s, 0, TAU); c.arc(x + 32 * s, y - 68 * s, 29 * s, 0, TAU); c.fill(); };
const ACHTER = {
  speeltuin(c) {
    c.fillStyle = grad(c, ['#7cc8f5', '#b5e2fa', '#e4f5ee']); c.fillRect(0, 0, W, H); c.fillStyle = '#fff3b8'; c.beginPath(); c.arc(1080, 105, 50, 0, TAU); c.fill(); c.globalAlpha = .85; for (const [x, y, s] of [[210, 95, 1], [640, 62, .8], [880, 175, .7], [1190, 210, .9], [420, 205, .6]]) wolk(c, x, y, s); c.globalAlpha = 1;
    c.fillStyle = '#b4dfc0'; c.beginPath(); c.moveTo(0, 520); c.bezierCurveTo(260, 380, 420, 560, 700, 450); c.bezierCurveTo(920, 370, 1100, 520, 1280, 430); c.lineTo(1280, 720); c.lineTo(0, 720); c.fill(); for (const [x, y, s] of [[120, 545, .9], [560, 560, .75], [845, 540, 1], [1180, 535, .85]]) boom(c, x, y, s, '#9ccfa8');
    c.fillStyle = '#a0d6a8'; c.beginPath(); c.moveTo(0, 610); c.bezierCurveTo(320, 545, 600, 640, 860, 585); c.bezierCurveTo(1040, 550, 1180, 610, 1280, 585); c.lineTo(1280, 720); c.lineTo(0, 720); c.fill();
  },
  daken(c) {
    c.fillStyle = grad(c, ['#3b2f72', '#8a4a8c', '#e8866f', '#f7b57c']); c.fillRect(0, 0, W, H); c.fillStyle = '#ffe3b0'; c.globalAlpha = .9; c.beginPath(); c.arc(640, 330, 74, 0, TAU); c.fill(); c.globalAlpha = 1; const q = toeval(7); c.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { c.globalAlpha = .2 + q() * .6; c.fillRect(q() * W, q() * 190, 2, 2); } c.globalAlpha = 1;
    for (const [kl, y0, n, wd] of [['#a35c86', 300, 13, 110], ['#7a4a80', 400, 11, 128]]) for (let i = 0; i < n; i++) { const x = i * wd - 20 + q() * 26, y = y0 + q() * 110, b = wd * (.72 + q() * .25); c.fillStyle = kl; c.fillRect(x, y, b, H - y); if (q() < .5) c.fillRect(x + b * .4, y - 24, b * .16, 26); c.fillStyle = '#ffcf87'; for (let r = y + 16; r < H; r += 28) for (let k = x + 12; k < x + b - 14; k += 24) if (q() < .28) { c.globalAlpha = .5; c.fillRect(k, r, 9, 13); } c.globalAlpha = 1; }
  },
  kasteel(c) {
    c.fillStyle = grad(c, ['#4a5377', '#3a4160']); c.fillRect(0, 0, W, H); const q = toeval(3); for (let r = 0; r < 24; r++) for (let k = -1; k < 18; k++) { const x = k * 78 + (r % 2) * 39, y = r * 31; c.fillStyle = '#fff'; c.globalAlpha = .015 + q() * .035; rr(c, x + 2, y + 2, 74, 27, 4); c.fill(); } c.globalAlpha = 1;
    for (const x of [230, 520, 760, 1050]) { c.beginPath(); c.moveTo(x - 38, 330); c.lineTo(x - 38, 205); c.arc(x, 205, 38, Math.PI, 0); c.lineTo(x + 38, 330); c.closePath(); c.fillStyle = '#7d9bd0'; c.fill(); c.strokeStyle = '#2f3550'; c.lineWidth = 7; c.stroke(); c.beginPath(); c.moveTo(x, 168); c.lineTo(x, 330); c.moveTo(x - 38, 255); c.lineTo(x + 38, 255); c.lineWidth = 4; c.stroke(); }
    for (const x of [375, 905]) { c.beginPath(); c.moveTo(x - 27, 60); c.lineTo(x + 27, 60); c.lineTo(x + 27, 185); c.lineTo(x, 165); c.lineTo(x - 27, 185); c.closePath(); c.fillStyle = '#a34a5c'; c.fill(); c.fillStyle = '#d9b45a'; c.beginPath(); c.arc(x, 108, 12, 0, TAU); c.fill(); c.fillRect(x - 32, 54, 64, 7); }
  },
  ruimte(c) {
    c.fillStyle = grad(c, ['#0d1030', '#1d1a52', '#0d1030']); c.fillRect(0, 0, W, H); const q = toeval(11); for (const [x, y, r, k] of [[260, 200, 330, '#5b3fc4'], [1000, 520, 360, '#1f6fb0']]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k + '66'); g.addColorStop(1, k + '00'); c.fillStyle = g; c.fillRect(0, 0, W, H); } c.fillStyle = '#fff'; for (let i = 0; i < 150; i++) { c.globalAlpha = .25 + q() * .7; c.beginPath(); c.arc(q() * W, q() * H, .7 + q() * 1.5, 0, TAU); c.fill(); }
    c.globalAlpha = .8; c.beginPath(); c.arc(985, 175, 84, 0, TAU); c.fillStyle = '#7a5fc9'; c.fill(); c.save(); c.clip(); c.fillStyle = '#9379dd'; for (const y of [125, 172, 220]) { c.beginPath(); c.ellipse(965, y, 120, 11, -.2, 0, TAU); c.fill(); } c.restore(); c.strokeStyle = '#c9b6ff'; c.lineWidth = 8; c.beginPath(); c.ellipse(985, 175, 140, 27, -.28, -.25, Math.PI + .25); c.stroke(); c.beginPath(); c.arc(240, 565, 40, 0, TAU); c.fillStyle = '#5f8fb8'; c.fill(); c.fillStyle = '#4c7aa2'; for (const [x, y, r] of [[225, 552, 9], [254, 575, 12], [234, 588, 6]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1;
  }
};
/* ---------- blokken: aan elkaar getekend, met één rand eromheen ---------- */
const STIJL = {
  speeltuin: { v: '#b8794a', k: '#a2683d', top: '#5fc05a', topd: 13, pl: ['#ff6f6f', '#ffc53d', '#4facff', '#ff85c8'], lad: '#ffc53d', tr: '#4facff' },
  daken: { v: '#59427e', k: '#4c3870', top: '#8f7ab8', topd: 9, pl: ['#e5a14d'], lad: '#c9bfe0', tr: '#e0605f' },
  kasteel: { v: '#8690ae', k: '#76809e', top: '#a9b2cb', topd: 8, pl: ['#a8703f'], lad: '#c08a4e', tr: '#c4485e' },
  ruimte: { v: '#5b6aa8', k: '#4b5993', top: '#8ea2ee', topd: 8, pl: ['#58d7e0'], lad: '#8ea2ee', tr: '#ff85c8' }
};
function blokken(c, M) {
  const s = STIJL[M.id], is = (k, r) => (k < 0 || k >= KOL || (r >= RIJ && M.dicht) ? true : r < 0 || r >= RIJ ? false : M.v[r][k] === '#'), pad = () => { c.beginPath(); for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) if (is(k, r)) { const a = 9, b = !is(k, r - 1), l = !is(k - 1, r), re = !is(k + 1, r), o = !is(k, r + 1); c.roundRect(k * T, r * T, T + (re ? 0 : .6), T + (o ? 0 : .6), [b && l ? a : 0, b && re ? a : 0, o && re ? a : 0, o && l ? a : 0]); } };
  pad(); c.strokeStyle = D; c.lineWidth = 7; c.lineJoin = 'round'; c.stroke(); c.fillStyle = s.v; c.fill(); c.save(); pad(); c.clip(); const q = toeval(5);
  for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) if (is(k, r)) {
    const x = k * T, y = r * T; c.fillStyle = s.k;
    if (M.id === 'speeltuin') { for (let i = 0; i < 2; i++) { c.beginPath(); c.ellipse(x + 6 + q() * 28, y + 17 + q() * 18, 3 + q() * 2, 2.4, 0, 0, TAU); c.fill(); } }
    else if (M.id === 'kasteel') { c.fillRect(x, y + 18, T, 3); c.fillRect(x, y + 37, T, 3); c.fillRect(x + (r % 2 ? 9 : 27), y, 3, 19); c.fillRect(x + (r % 2 ? 28 : 8), y + 19, 3, 20); }
    else if (M.id === 'ruimte') { c.lineWidth = 2; c.strokeStyle = s.k; c.strokeRect(x + 1, y + 1, T, T); c.beginPath(); c.arc(x + 8, y + T - 8, 2.300, 0, TAU); c.arc(x + T - 8, y + T - 8, 2.300, 0, TAU); c.fill(); }
    else { const diep = is(k, r - 1) && is(k, r + 1) && r < RIJ - 1; if (diep && (k + r) % 2) { c.fillStyle = q() < .55 ? '#ffd27a' : '#3a2b5c'; rr(c, x + 10, y + 7, 20, 25, 3); c.fill(); c.fillStyle = s.v; c.fillRect(x + 19, y + 7, 2, 25); c.fillRect(x + 10, y + 18, 20, 2); } else { c.fillRect(x + (r % 2 ? 4 : 20), y + 14, 14, 3); c.fillRect(x + (r % 2 ? 22 : 2), y + 28, 14, 3); } }
    if (!is(k, r - 1)) { c.fillStyle = s.top; if (M.id === 'speeltuin') { c.fillRect(x, y, T, s.topd - 3); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + 5 + i * 10, y + s.topd - 4, 5.500, 0, TAU); c.fill(); } } else c.fillRect(x, y, T, s.topd); }
  } c.restore();
  // planken
  for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) if (M.v[r][k] === '=' && M.v[r][k - 1] !== '=') { let n = k; while (M.v[r][n] === '=') n++; const x = k * T, b = (n - k) * T, y = r * T; plankje(c, M.id, x, y, b, s.pl[(r + k) % s.pl.length]); }
  // ladders
  for (let k = 0; k < KOL; k++) for (let r = 0; r < RIJ; r++) if (M.v[r][k] === 'H' && (r === 0 || M.v[r - 1][k] !== 'H')) { let n = r; while (n < RIJ && M.v[n][k] === 'H') n++; const x = k * T, y0 = r * T, y1 = n * T; for (const [kl, d] of [[D, 10], [s.lad, 5]]) { c.strokeStyle = kl; c.lineWidth = d; c.lineCap = 'round'; c.beginPath(); for (let y = y0 + 14; y < y1; y += 18) { c.moveTo(x + 9, y); c.lineTo(x + 31, y); } c.moveTo(x + 8, y0 + 2); c.lineTo(x + 8, y1 - 3); c.moveTo(x + 32, y0 + 2); c.lineTo(x + 32, y1 - 3); c.stroke(); } }
}
function plankje(c, id, x, y, b, k) {
  if (id === 'speeltuin') { c.strokeStyle = D; c.lineWidth = 3; c.setLineDash([3, 6]); c.beginPath(); c.moveTo(x + 12, y + 8); c.lineTo(x + 12, y - 0); c.stroke(); c.setLineDash([]); }
  rr(c, x + 1, y + 1, b - 2, 13, 6); vorm(c, k); c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, x + 6, y + 3.500, b - 12, 3, 1.500); c.fill(); c.fillStyle = 'rgba(27,31,69,.28)'; for (let q = x + 14; q < x + b - 6; q += 34) { c.beginPath(); c.arc(q, y + 9.500, 1.800, 0, TAU); c.fill(); }
}
function deurtje(c, id, d) {
  const x = d.x, y = d.y, k = DEUR[d.c]; c.beginPath();
  if (id === 'ruimte') { c.ellipse(x, y - 28, 20, 29, 0, 0, TAU); vorm(c, k, D, 4); c.beginPath(); c.ellipse(x, y - 28, 13, 21, 0, 0, TAU); c.fillStyle = '#12153c'; c.fill(); return; }
  c.moveTo(x - 21, y); c.lineTo(x - 21, y - 36); c.arc(x, y - 36, 21, Math.PI, 0); c.lineTo(x + 21, y); c.closePath(); vorm(c, k, D, 3.500); c.beginPath(); c.moveTo(x - 13, y); c.lineTo(x - 13, y - 35); c.arc(x, y - 35, 13, Math.PI, 0); c.lineTo(x + 13, y); c.closePath(); c.fillStyle = '#1b1f45'; c.fill();
}
/* de hele baan zonder wat beweegt, op s beeldpunten per eenheid */
export function vast(M, s) { const e = document.createElement('canvas'); e.width = Math.round(W * s); e.height = Math.round(H * s); const c = e.getContext('2d'); c.scale(s, s); ACHTER[M.id](c); c.lineJoin = c.lineCap = 'round'; blokken(c, M); for (const d of M.deur) deurtje(c, M.id, d); return e; }

/* ---------- plaatjes van de krachten (ook voor de knop) ---------- */
export const KIC = {
  snel: '<path d="M13.500 2.500L5 13.500h5.500L9 21.500 19 9.500h-6z" fill="#ffd84d"/>', hoog: '<path d="M12 3l7 8h-4v5H9v-5H5z" fill="#7ed957"/><path d="M8.500 20.500h7" fill="none"/>', weg: '<path d="M12 3.500c4.500 0 7 3.200 7 7.500v9l-2.500-2-2.250 2L12 18l-2.250 2-2.250-2L5 20v-9c0-4.300 2.500-7.500 7-7.500z" fill="#fff" stroke-dasharray="3 2.600"/><circle cx="9.500" cy="10.500" r="1.200" fill="#1b1f45" stroke="none"/><circle cx="14.500" cy="10.500" r="1.200" fill="#1b1f45" stroke="none"/>',
  vries: '<path d="M12 2.500v19M3.800 7.250l16.400 9.500M20.200 7.250L3.800 16.750M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500" fill="none" stroke="#1b1f45" stroke-width="4.600"/><path d="M12 2.500v19M3.800 7.250l16.400 9.500M20.200 7.250L3.800 16.750M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500" fill="none" stroke="#8fe3ff" stroke-width="2.200"/>', schild: '<path d="M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6z" fill="#4facff"/><path d="M8.500 11.500l2.500 2.500 4.500-5" fill="none" stroke="#fff" stroke-width="2.200"/>', wissel: '<path d="M4 9.500h11V6l5.500 5H4zM20 15H9v3.500L3.500 13.500" fill="#ff85c8" stroke-width="1.600"/>'
};
export const kic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="#1b1f45" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${KIC[k]}</svg>`;

/* ---------- het beeld ---------- */
export class Beeld {
  constructor(doek) { this.d = doek; this.c = doek.getContext('2d', { alpha: false }); this.id = ''; this.s = 1; this.st = []; this.klein = matchMedia('(prefers-reduced-motion: reduce)').matches; this.schud = 0; }
  /* beschikbare ruimte in CSS-pixels */
  maat(b, h, vul) { const r = Math.min(2, devicePixelRatio || 1); this.b = Math.max(1, Math.round(b * r)); this.h = Math.max(1, Math.round(h * r)); if (this.d.width !== this.b || this.d.height !== this.h) { this.d.width = this.b; this.d.height = this.h; } this.s = (vul ? Math.max : Math.min)(this.b / W, this.h / H); this.ox = Math.round((this.b - W * this.s) / 2); this.oy = Math.round((this.h - H * this.s) / 2); this.id = ''; }
  stof(n, o) { if (this.st.length > 160) return; for (let i = 0; i < (this.klein ? Math.ceil(n / 3) : n); i++) { const a = o.a === undefined ? Math.random() * TAU : o.a + (Math.random() - .5) * (o.w ?? 1), v = (o.v || 120) * (.4 + Math.random() * .8); this.st.push({ x: o.x + (Math.random() - .5) * (o.r || 4), y: o.y + (Math.random() - .5) * (o.r || 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 0, t: 0, d: (o.d || .5) * (.6 + Math.random() * .7), k: Array.isArray(o.k) ? o.k[i % o.k.length] : o.k, z: (o.z || 4) * (.6 + Math.random() * .8), vk: o.vk }); } }
  ring(x, y, r, k, d = .45) { this.st.push({ ring: r, x, y, t: 0, d, k, vx: 0, vy: 0, g: 0 }); }
  teken(M, t, lijst, S, T0, dt, ik) {
    const c = this.c, s = this.s; if (this.id !== M.id) { this.id = M.id; this.bg = vast(M, s); this.st = []; } c.setTransform(1, 0, 0, 1, 0, 0); if (this.ox || this.oy) { const [a, b] = RAND[M.id]; c.fillStyle = a; c.fillRect(0, 0, this.b, this.h); c.fillStyle = b; c.fillRect(0, this.oy + H * s, this.b, this.h); if (this.ox && M.dicht) c.fillRect(0, this.oy + (H - T) * s, this.b, this.h); }
    let sx = 0, sy = 0; if (this.schud > 0 && !this.klein) { this.schud -= dt; sx = (Math.random() - .5) * 14 * s * Math.min(1, this.schud * 3); sy = (Math.random() - .5) * 14 * s * Math.min(1, this.schud * 3); }
    c.save(); c.beginPath(); c.rect(this.ox, this.oy, W * s, H * s); c.clip(); c.drawImage(this.bg, this.ox + sx, this.oy + sy); c.setTransform(s, 0, 0, s, this.ox + sx, this.oy + sy); c.lineJoin = c.lineCap = 'round'; const st = STIJL[M.id];
    // doorgangen draaien zachtjes, trampolines veren
    for (const d of M.deur) { c.save(); c.translate(d.x, d.y - 28); c.strokeStyle = DEUR[d.c]; c.lineWidth = 3; c.globalAlpha = .85; for (let i = 0; i < 3; i++) { const q = ((t * .5 + i / 3) % 1 + 1) % 1; c.globalAlpha = q * .9; c.beginPath(); c.ellipse(0, 0, 11 * (1 - q), 19 * (1 - q), 0, 0, TAU); c.stroke(); } c.restore(); }
    for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) if (M.v[r][k] === 'T') { const x = k * T, y = r * T, in_ = lijst.some((p) => Math.abs(p.x - x - 20) < 26 && Math.abs(p.y - y - 16) < 7 && !p.af) ? 6 : 0; c.beginPath(); c.moveTo(x + 6, y + T); c.lineTo(x + 9, y + 18 + in_); c.moveTo(x + 34, y + T); c.lineTo(x + 31, y + 18 + in_); c.strokeStyle = D; c.lineWidth = 4.500; c.stroke(); rr(c, x - 3, y + 14 + in_, T + 6, 9, 4.500); vorm(c, st.tr); }
    for (const b of M.bew) { const q = plank(b, t); plankje(c, M.id === 'ruimte' ? 'ruimte' : 'kasteel', q.x, q.y, q.b, M.id === 'ruimte' ? '#ff85c8' : '#d9b45a'); }
    // blokjes
    M.blok.forEach((b, i) => { const w = (S.bx?.[i] || 0) - T0; if (w > 0) { if (w < 600) { c.globalAlpha = .5 - w / 1200; c.beginPath(); c.arc(b.x, b.y, 16 * (1 - w / 600), 0, TAU); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; } return; } if (!S.kr) return; c.save(); c.translate(b.x, b.y + Math.sin(t * 2.600 + i) * 3); c.rotate(Math.sin(t * 1.700 + i * 2) * .14); rr(c, -16, -16, 32, 32, 9); const g = c.createLinearGradient(-16, -16, 16, 16), h0 = (t * 40 + i * 50) % 360; g.addColorStop(0, `hsl(${h0} 90% 68%)`); g.addColorStop(1, `hsl(${h0 + 70} 90% 62%)`); vorm(c, g); ster(c, 0, 1, 10); c.fillStyle = '#fff'; c.fill(); c.restore(); });
    for (const p of lijst) if (!p.af && !p.ik) this.poppetje(p, t, S, T0, ik); const mij = lijst.find((p) => p.ik && !p.af); if (mij) this.poppetje(mij, t, S, T0, ik);
    // stofjes
    for (const q of this.st) { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; const f = 1 - q.t / q.d; if (f <= 0) continue; c.globalAlpha = Math.min(1, f * 1.600); if (q.ring) { c.beginPath(); c.arc(q.x, q.y, q.ring * (1 - f * f), 0, TAU); c.strokeStyle = q.k; c.lineWidth = 9 * f; c.stroke(); } else { c.fillStyle = q.k; if (q.vk) { c.save(); c.translate(q.x, q.y); c.rotate(q.t * 9); c.fillRect(-q.z, -q.z * .6, q.z * 2, q.z * 1.2); c.restore(); } else { c.beginPath(); c.arc(q.x, q.y, q.z * (.4 + f * .6), 0, TAU); c.fill(); } } } c.globalAlpha = 1; this.st = this.st.filter((q) => q.t < q.d);
    for (const p of lijst) if (!p.af) this.naam(p, T0, ik); c.restore();
  }
  poppetje(p, t, S, T0, ik) {
    const c = this.c, im = plaatje(p.pop), weg = p.fx.weg > T0, vries = p.fx.vast > T0 && S.fase !== 'tel', schild = p.b > T0; let a = 1; if (weg) a = p.ik || (ik && ik.tik === p.tik && p.tik) ? .45 : .06; c.save(); c.translate(p.x, p.y); c.globalAlpha = a;
    // schaduw van de tikker: een rode gloed, zodat je hem meteen ziet
    if (p.tik) { const q = 1 + Math.sin(t * 7) * .06, g = c.createRadialGradient(0, -22, 10, 0, -22, 46 * q); g.addColorStop(0, 'rgba(255,60,70,.75)'); g.addColorStop(1, 'rgba(255,60,70,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, -22, 46 * q, 0, TAU); c.fill(); }
    if (p.snel && !this.klein) { c.fillStyle = '#fff'; c.globalAlpha = a * .5; for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(-Math.sign(p.vx || p.k) * i * 13, -14 - (i * 37 + t * 60) % 22, 5 - i, 0, TAU); c.fill(); } c.globalAlpha = a; }
    const loop = p.gr && Math.abs(p.vx) > 25, f = t * (p.snel ? 26 : 19), sp = !p.gr && !p.lad; let kx = 1, ky = 1, rot = 0; if (p.ds > 0) { kx = 1.24; ky = .8; } else if (sp) { const v = Math.max(-1, Math.min(1, p.vy / 700)); ky = 1 + Math.abs(v) * .13; kx = 1 / ky; } else if (loop) { ky = 1 + Math.sin(f * 2) * .045; kx = 1 / ky; } else if (p.gr) { ky = 1 + Math.sin(t * 3.200) * .018; } if (p.lt > 0) { ky *= 1 - p.lt * 1.300; kx *= 1 + p.lt * 1.300; } rot = Math.max(-.2, Math.min(.2, p.vx / 1700)) + (p.lad ? Math.sin(p.y * .16) * .09 : 0);
    // voeten
    c.strokeStyle = D; c.lineWidth = 8; const vb = loop ? Math.sin(f) * 9 : 0, vh = loop ? Math.max(0, Math.cos(f)) * 7 : 0, vh2 = loop ? Math.max(0, -Math.cos(f)) * 7 : 0; c.beginPath(); if (p.lad) { const q = Math.sin(p.y * .16) * 5; c.moveTo(-8, -7 + q); c.lineTo(-8, -4 + q); c.moveTo(8, -7 - q); c.lineTo(8, -4 - q); } else if (sp) { c.moveTo(-9, -9); c.lineTo(-11 - p.k * 3, -4); c.moveTo(8, -9); c.lineTo(9 - p.k * 3, -5); } else { c.moveTo(-7, -9); c.lineTo(-7 + vb, -4 - vh); c.moveTo(7, -9); c.lineTo(7 - vb, -4 - vh2); } c.stroke();
    c.rotate(rot); c.scale(kx * p.k, ky); if (im) c.drawImage(im, -32.500, -70.500 + (loop ? -Math.abs(Math.sin(f)) * 2 : 0), 64.960, 71.920); else { c.beginPath(); c.arc(0, -22, 18, 0, TAU); c.fillStyle = '#b4bfd6'; c.fill(); }
    c.restore(); c.save(); c.translate(p.x, p.y);
    if (vries) { rr(c, -23, -48, 46, 49, 9); c.fillStyle = 'rgba(143,227,255,.55)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.500; c.stroke(); c.beginPath(); c.moveTo(-14, -38); c.lineTo(-6, -44); c.moveTo(-15, -28); c.lineTo(-1, -41); c.stroke(); }
    if (schild) { const r = p.b - T0, bl = r < 700 && Math.floor(r / 90) % 2; const g = c.createRadialGradient(-10, -36, 4, 0, -22, 36); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(.45, 'rgba(120,210,255,.18)'); g.addColorStop(1, 'rgba(120,210,255,.5)'); c.globalAlpha = bl ? .35 : 1; c.beginPath(); c.arc(0, -22, 35 + Math.sin(t * 5) * 1.300, 0, TAU); c.fillStyle = g; c.fill(); c.strokeStyle = '#d9f3ff'; c.lineWidth = 2.500; c.stroke(); c.globalAlpha = 1; }
    c.restore();
  }
  naam(p, T0, ik) {
    const c = this.c; if (p.stil || (p.fx.weg > T0 && !p.ik)) return; const y = Math.max(20, p.y - (p.b > T0 ? 64 : 58) - (p.hoed ? 13 : 0)); c.font = `700 ${p.ik ? 15 : 14}px Outfit, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const t = p.naam, b = Math.min(150, c.measureText(t).width) + 14, x = Math.max(b / 2 + 3, Math.min(W - b / 2 - 3, p.x)); rr(c, x - b / 2, y - 10, b, 20, 8); c.fillStyle = p.tik ? '#e5313c' : p.ik ? '#fff' : 'rgba(20,24,58,.72)'; c.fill(); c.fillStyle = p.ik && !p.tik ? D : '#fff'; c.fillText(t, x, y + 1, 150);
    if (p.tik) { if (p.bom) this.bom(x, y - 27, p.bom, T0); else { const w = Math.sin(T0 / 130) * 3; c.beginPath(); c.moveTo(x - 9, y - 27 + w); c.lineTo(x + 9, y - 27 + w); c.lineTo(x, y - 14 + w); c.closePath(); vorm(c, '#ff4d57', '#fff', 2.500); } } else if (p.ik) { const w = Math.sin(T0 / 260) * 2; c.beginPath(); c.moveTo(x - 6, y - 21 + w); c.lineTo(x + 6, y - 21 + w); c.lineTo(x, y - 13 + w); c.closePath(); c.fillStyle = '#fff'; c.fill(); }
  }
  bom(x, y, b, T0) { const c = this.c, r = Math.max(0, b.t - T0), snel = 1 + 9 * (1 - r / b.d) ** 2, aan = Math.sin(T0 / 1000 * Math.PI * 2 * snel) > .2, z = 13 * (1 + (aan ? .12 : 0)); c.beginPath(); c.moveTo(x + 6, y - 9); c.quadraticCurveTo(x + 11, y - 19, x + 17, y - 15); c.strokeStyle = '#c9a26a'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.arc(x, y, z, 0, TAU); vorm(c, aan ? '#ff4d57' : '#2b2f58', '#fff', 2.500); c.beginPath(); c.arc(x - 4, y - 4, 3, 0, TAU); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); ster(c, x + 18, y - 16, 6 + Math.random() * 3); c.fillStyle = '#ffd84d'; c.fill(); }
}
function ster(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
/* klein plaatje van een baan, om te kiezen */
export function mini(M, b = 160) { const s = b / W * Math.min(2, devicePixelRatio || 1), e = vast(M, s); e.className = 'tg-mini'; e.setAttribute('aria-hidden', 'true'); return e; }
export { BR, HO };
