/* Tag: alles wat je op het speelveld ziet. De baan en de achtergrond komen uit tagachter.js; hier staat wat er op beweegt. Alles is zelf getekend. */
import { W, H, T, KOL, RIJ, plank, BR, HO, BAND } from './tagbaan.js?v=1.0.3';
import { plaatje, D } from './tagpop.js?v=1.0.35';
import { achter, blokken, plankje } from './tagachter.js?v=1.0.29';
const TAU = Math.PI * 2, rr = (c, x, y, b, h, r) => { c.beginPath(); c.roundRect(x, y, b, h, r); }, vorm = (c, f, s = D, l = 3) => { if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = l; c.stroke(); } };
const toeval = (n) => { let a = n * 9301 + 49297; return () => ((a = (a * 9301 + 49297) % 233280) / 233280); };
export const RAND = { speeltuin: ['#5fc9ee', '#b27f50'], daken: ['#4b3f96', '#634a8e'], kasteel: ['#4d577f', '#7f8aaa'], ruimte: ['#0f1238', '#12133d'], strand: ['#4fc0ee', '#e6c07e'], fabriek: ['#53647e', '#697a93'] };   // wat er naast en onder de baan te zien is
/* teams: rood en blauw (naamkaartje, gloed) */
export const TM = ['#dd2c38', '#1f6fe0'], TL = ['#ff4d57', '#3d9bff'];
const DEUR = { A: '#ff7a45', B: '#3d9bff', C: '#8edc4e' };

/* ---------- wat er op de baan staat ---------- */
const STIJL = {
  speeltuin: { pl: ['#ff6f6f', '#ffc53d', '#4facff', '#ff85c8'], lad: '#ffc53d', tr: '#4facff' },
  daken: { pl: ['#e5a14d'], lad: '#c9bfe0', tr: '#e0605f' },
  kasteel: { pl: ['#a8703f'], lad: '#c08a4e', tr: '#c4485e' },
  strand: { pl: ['#ff7f6b', '#2fb7bd', '#ffd15c'], lad: '#c08a4e', tr: '#ff5fa2' },
  fabriek: { pl: ['#e58a3c'], lad: '#ffc53d', tr: '#ff8a3d' },
  ruimte: { pl: ['#58d7e0'], lad: '#8ea2ee', tr: '#ff85c8' }
};
function baanvast(c, M) {
  const s = STIJL[M.id]; blokken(c, M);
  // lopende banden: de rollen; wat beweegt komt in teken()
  for (const b of banden(M)) { rr(c, b.x + 1, b.y + 1, b.b - 2, 17, 8); vorm(c, '#333c4e'); c.fillStyle = '#8b98ad'; for (let x = b.x + 12; x < b.x + b.b - 6; x += 20) { c.beginPath(); c.arc(x, b.y + 9.500, 4.200, 0, TAU); c.fill(); } }
  // planken
  for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) if (M.v[r][k] === '=' && M.v[r][k - 1] !== '=') { let n = k; while (M.v[r][n] === '=') n++; const x = k * T, b = (n - k) * T, y = r * T; plankje(c, x, y, b, s.pl[(r + k) % s.pl.length]); }
  // ladders
  for (let k = 0; k < KOL; k++) for (let r = 0; r < RIJ; r++) if (M.v[r][k] === 'H' && (r === 0 || M.v[r - 1][k] !== 'H')) { let n = r; while (n < RIJ && M.v[n][k] === 'H') n++; const x = k * T, y0 = r * T, y1 = n * T; for (const [kl, d] of [[D, 10], [s.lad, 5]]) { c.strokeStyle = kl; c.lineWidth = d; c.lineCap = 'round'; c.beginPath(); for (let y = y0 + 14; y < y1; y += 18) { c.moveTo(x + 9, y); c.lineTo(x + 31, y); } c.moveTo(x + 8, y0 + 2); c.lineTo(x + 8, y1 - 3); c.moveTo(x + 32, y0 + 2); c.lineTo(x + 32, y1 - 3); c.stroke(); } }
}
const banden = (M) => M.banden || (M.banden = M.band.flatMap((q, r) => q.flatMap((d, k) => { if (!d || q[k - 1] === d) return []; let n = k; while (q[n] === d) n++; return [{ x: k * T, y: r * T, b: (n - k) * T, d }]; })));
function deurtje(c, id, d) {
  const x = d.x, y = d.y, k = DEUR[d.c]; c.beginPath();
  if (id === 'ruimte') { c.ellipse(x, y - 28, 20, 29, 0, 0, TAU); vorm(c, k, D, 4); c.beginPath(); c.ellipse(x, y - 28, 13, 21, 0, 0, TAU); c.fillStyle = '#12153c'; c.fill(); return; }
  c.moveTo(x - 21, y); c.lineTo(x - 21, y - 36); c.arc(x, y - 36, 21, Math.PI, 0); c.lineTo(x + 21, y); c.closePath(); vorm(c, k, D, 3.500); c.beginPath(); c.moveTo(x - 13, y); c.lineTo(x - 13, y - 35); c.arc(x, y - 35, 13, Math.PI, 0); c.lineTo(x + 13, y); c.closePath(); c.fillStyle = '#1b1f45'; c.fill();
}
/* de baan met zijn achtergrond, op s beeldpunten per eenheid; zet(t) tekent wat er in de achtergrond beweegt */
const doek = (M, s) => achter(M.id, s, (c) => { baanvast(c, M); for (const d of M.deur) deurtje(c, M.id, d); });
/* kan dit apparaat het niet bijhouden, dan staat de achtergrond verder stil */
let traag = false;

/* ---------- plaatjes van de krachten (ook voor de knop) ---------- */
export const KIC = {
  snel: '<path d="M13.500 2.500L5 13.500h5.500L9 21.500 19 9.500h-6z" fill="#ffd84d"/>', hoog: '<path d="M12 3l7 8h-4v5H9v-5H5z" fill="#7ed957"/><path d="M8.500 20.500h7" fill="none"/>', weg: '<path d="M12 3.500c4.500 0 7 3.200 7 7.500v9l-2.500-2-2.250 2L12 18l-2.250 2-2.250-2L5 20v-9c0-4.300 2.500-7.500 7-7.500z" fill="#fff" stroke-dasharray="3 2.600"/><circle cx="9.500" cy="10.500" r="1.200" fill="#1b1f45" stroke="none"/><circle cx="14.500" cy="10.500" r="1.200" fill="#1b1f45" stroke="none"/>',
  vries: '<path d="M12 2.500v19M3.800 7.250l16.400 9.500M20.200 7.250L3.800 16.750M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500" fill="none" stroke="#1b1f45" stroke-width="4.600"/><path d="M12 2.500v19M3.800 7.250l16.400 9.500M20.200 7.250L3.800 16.750M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500" fill="none" stroke="#8fe3ff" stroke-width="2.200"/>', schild: '<path d="M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6z" fill="#4facff"/><path d="M8.500 11.500l2.500 2.500 4.500-5" fill="none" stroke="#fff" stroke-width="2.200"/>', wissel: '<path d="M4 9.500h11V6l5.500 5H4zM20 15H9v3.500L3.500 13.500" fill="#ff85c8" stroke-width="1.600"/>',
  mini: '<path d="M3.500 4.500h7v7M20.500 19.500h-7v-7" fill="none" stroke="#1b1f45" stroke-width="5"/><path d="M4 5l6 6M20 19l-6-6M10.200 5.500V11H4.700M13.800 18.500V13h5.500" fill="none" stroke="#1b1f45" stroke-width="5"/><path d="M4 5l6 6M20 19l-6-6M10.200 5.500V11H4.700M13.800 18.500V13h5.500" fill="none" stroke="#ffb02e" stroke-width="2.400"/>',
  terug: '<path d="M11.500 5L3 12l8.500 7zM20.500 5L12 12l8.500 7z" fill="#a78bff"/>',
  nep: '<path d="M8.500 4c3 0 5 2 5 5v8.500c0 1-.7 1.500-1.500 1.500H5c-.8 0-1.500-.5-1.500-1.500V9c0-3 2-5 5-5z" fill="#ff8f6b"/><path d="M15.500 5c3 0 5 2 5 5v8.500c0 1-.7 1.500-1.500 1.500h-5" fill="none" stroke-dasharray="2.600 2.400"/><circle cx="7" cy="10" r="1.100" fill="#1b1f45" stroke="none"/><circle cx="10.500" cy="10" r="1.100" fill="#1b1f45" stroke="none"/>',
  zweef: '<path d="M12 2.500c4 0 6.500 2.800 6.500 6.200 0 3.600-3 6.300-6.500 6.300s-6.500-2.700-6.500-6.300c0-3.400 2.500-6.200 6.500-6.200z" fill="#ff6b81"/><path d="M12 15c-1.500 2.200 1.500 3.500 0 6.500M9 6.500c.5-1 1.200-1.500 2-1.700" fill="none"/>',
  slijm: '<path d="M4 9.500c0-3.300 3.600-5.500 8-5.500s8 2.200 8 5.500v6c0 2-2.800 2-2.800 0v-1.200c0-1.400-2-1.400-2 0v4.200c0 2.300-3.200 2.300-3.200 0v-3c0-1.400-2-1.400-2 0v1c0 2-2.800 2-2.800 0v-1c0-1.200-3.200-1-3.200-3z" fill="#7be04a"/><path d="M8 8.500c.8-.8 2-1.200 3-1.200" fill="none" stroke="#fff"/>',
  wind: '<path d="M3 9h11.500a3 3 0 1 0-2.700-4.300M3 13h15.500a2.800 2.800 0 1 1-2.500 4M3 17h7.500a2.300 2.300 0 1 1-2 3.400" fill="none" stroke="#1b1f45" stroke-width="4.800"/><path d="M3 9h11.500a3 3 0 1 0-2.700-4.300M3 13h15.500a2.800 2.800 0 1 1-2.500 4M3 17h7.500a2.300 2.300 0 1 1-2 3.400" fill="none" stroke="#c9f0ff" stroke-width="2.200"/>',
  draai: '<path d="M12 12c0-1.600 2.400-1.600 2.400.6 0 2.700-5 3.200-5.400-.6-.4-4.500 6.600-6 8.700-1.400C20 16 14 20.500 8.500 18.500 3 16.500 2.500 9 6.500 5.500" fill="none" stroke="#1b1f45" stroke-width="5"/><path d="M12 12c0-1.600 2.400-1.600 2.400.6 0 2.700-5 3.200-5.400-.6-.4-4.500 6.600-6 8.700-1.400C20 16 14 20.500 8.500 18.500 3 16.500 2.500 9 6.500 5.500" fill="none" stroke="#4fe0d0" stroke-width="2.300"/>',
  inkt: '<path d="M12 2.500c1 3.500 6.500 7.200 6.500 12a6.500 6.500 0 0 1-13 0c0-4.800 5.500-8.500 6.500-12z" fill="#5b4bb5"/><path d="M8.700 14.500c0 1.700 1 3 2.500 3.400" fill="none" stroke="#fff" stroke-width="1.800"/>',
  steen: '<path d="M3 5h18v14H3z" fill="#e0885a"/><path d="M3 9.700h18M3 14.300h18M9 5v4.700M15.500 9.700v4.600M8 9.700v4.600M12.500 14.300V19" fill="none"/>',
  magneet: '<path d="M4 4h5v8.500a3 3 0 0 0 6 0V4h5v8.500a8 8 0 0 1-16 0z" fill="#ff4d57"/><path d="M4 4h5v4H4zM15 4h5v4h-5z" fill="#fff"/>'
};
export const kic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="#1b1f45" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${KIC[k]}</svg>`;

/* ---------- het beeld ---------- */
export class Beeld {
  constructor(doek) { this.d = doek; this.c = doek.getContext('2d', { alpha: false }); this.id = ''; this.s = 1; this.st = []; this.klein = matchMedia('(prefers-reduced-motion: reduce)').matches; this.schud = 0; this.zoom = null; }
  /* beschikbare ruimte in CSS-pixels */
  maat(b, h, vul) { const r = Math.min(2, devicePixelRatio || 1); this.b = Math.max(1, Math.round(b * r)); this.h = Math.max(1, Math.round(h * r)); if (this.d.width !== this.b || this.d.height !== this.h) { this.d.width = this.b; this.d.height = this.h; } this.s = (vul ? Math.max : Math.min)(this.b / W, this.h / H); this.ox = Math.round((this.b - W * this.s) / 2); this.oy = Math.round((this.h - H * this.s) / 2); this.id = ''; }
  stof(n, o) { if (this.st.length > 160) return; for (let i = 0; i < (this.klein ? Math.ceil(n / 3) : n); i++) { const a = o.a === undefined ? Math.random() * TAU : o.a + (Math.random() - .5) * (o.w ?? 1), v = (o.v || 120) * (.4 + Math.random() * .8); this.st.push({ x: o.x + (Math.random() - .5) * (o.r || 4), y: o.y + (Math.random() - .5) * (o.r || 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 0, t: 0, d: (o.d || .5) * (.6 + Math.random() * .7), k: Array.isArray(o.k) ? o.k[i % o.k.length] : o.k, z: (o.z || 4) * (.6 + Math.random() * .8), vk: o.vk }); } }
  ring(x, y, r, k, d = .45) { this.st.push({ ring: r, x, y, t: 0, d, k, vx: 0, vy: 0, g: 0 }); }
  /* de achtergrond hoeft niet elk beeldje; blijft het haperen, dan zetten we hem stil */
  beweeg(t, dt) { if (dt > 0 && dt < .2) { this.lang += dt; if (++this.tel >= 90) { if (this.lang / this.tel > .027) { traag = true; this.ac = null; return; } this.lang = this.tel = 0; } } const n = 5 + Math.max(0, t); if (Math.abs(n - this.at) > .032) { this.at = n; this.ac.zet(n); } }
  teken(M, t, lijst, S, T0, dt, ik) {
    const c = this.c, s = this.s; if (this.id !== M.id) { this.id = M.id; const o = doek(M, s); o.zet(this.at = 5 + Math.max(0, t)); this.bg = o.uit; this.kant = o.kant; this.grondY = H; if (M.dicht) while (this.grondY > T && M.v[this.grondY / T - 1][0] === '#') this.grondY -= T; this.ac = this.klein || traag ? null : o; this.st = []; this.lang = this.tel = 0; } else if (this.ac) this.beweeg(t, dt); c.setTransform(1, 0, 0, 1, 0, 0); if (this.ox || this.oy) { const [a, b] = RAND[M.id]; c.fillStyle = a; c.fillRect(0, 0, this.b, this.h); c.fillStyle = b; c.fillRect(0, this.oy + H * s, this.b, this.h); if (this.ox) { c.drawImage(this.kant, 0, this.oy, this.b, H * s); if (this.grondY < H) c.fillRect(0, this.oy + this.grondY * s, this.b, this.h); } }
    let sx = 0, sy = 0; if (this.schud > 0 && !this.klein) { this.schud -= dt; sx = (Math.random() - .5) * 14 * s * Math.min(1, this.schud * 3); sy = (Math.random() - .5) * 14 * s * Math.min(1, this.schud * 3); }
    c.save(); c.beginPath(); c.rect(this.ox, this.oy, W * s, H * s); c.clip(); const zo = this.zoom, z = zo ? zo.z : 1, zx = zo ? Math.max(0, Math.min(W * z - W, zo.x * z - W / 2)) * s : 0, zy = zo ? Math.max(-H * .07, Math.min(H * z - H * .93, zo.y * z - H / 2)) * s : 0; c.drawImage(this.bg, this.ox + sx - zx, this.oy + sy - zy, this.bg.width * z, this.bg.height * z); c.setTransform(s * z, 0, 0, s * z, this.ox + sx - zx, this.oy + sy - zy); c.lineJoin = c.lineCap = 'round'; const st = STIJL[M.id];
    // doorgangen draaien zachtjes, trampolines veren
    for (const d of M.deur) { c.save(); c.translate(d.x, d.y - 28); c.strokeStyle = DEUR[d.c]; c.lineWidth = 3; c.globalAlpha = .85; for (let i = 0; i < 3; i++) { const q = ((t * .5 + i / 3) % 1 + 1) % 1; c.globalAlpha = q * .9; c.beginPath(); c.ellipse(0, 0, 11 * (1 - q), 19 * (1 - q), 0, 0, TAU); c.stroke(); } c.restore(); }
    for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) if (M.v[r][k] === 'T') { const x = k * T, y = r * T, in_ = lijst.some((p) => Math.abs(p.x - x - 20) < 26 && Math.abs(p.y - y - 16) < 7 && !p.af) ? 6 : 0; c.beginPath(); c.moveTo(x + 6, y + T); c.lineTo(x + 9, y + 18 + in_); c.moveTo(x + 34, y + T); c.lineTo(x + 31, y + 18 + in_); c.strokeStyle = D; c.lineWidth = 4.500; c.stroke(); rr(c, x - 3, y + 14 + in_, T + 6, 9, 4.500); vorm(c, st.tr); }
    for (const b of banden(M)) { c.save(); rr(c, b.x + 2, b.y + 1, b.b - 4, 8, 4); c.fillStyle = '#4b5870'; c.fill(); c.clip(); c.strokeStyle = '#ffc53d'; c.lineWidth = 3.200; c.beginPath(); const o = ((t * BAND * b.d) % 26 + 26) % 26; for (let x = b.x - 26 + o; x < b.x + b.b + 26; x += 26) { c.moveTo(x - 3 * b.d, b.y); c.lineTo(x + 3 * b.d, b.y + 5); c.lineTo(x - 3 * b.d, b.y + 10); } c.stroke(); c.restore(); }
    for (const b of M.bew) { const q = plank(b, t); plankje(c, q.x, q.y, q.b, M.id === 'ruimte' ? '#ff85c8' : '#d9b45a'); }
    // blokjes
    M.blok.forEach((b, i) => { const w = (S.bx?.[i] || 0) - T0; if (w > 0) { if (w < 600) { c.globalAlpha = .5 - w / 1200; c.beginPath(); c.arc(b.x, b.y, 16 * (1 - w / 600), 0, TAU); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; } return; } if (!S.kr) return; c.save(); c.translate(b.x, b.y + Math.sin(t * 2.600 + i) * 3); c.rotate(Math.sin(t * 1.700 + i * 2) * .14); rr(c, -16, -16, 32, 32, 9); const g = c.createLinearGradient(-16, -16, 16, 16), h0 = (t * 40 + i * 50) % 360; g.addColorStop(0, `hsl(${h0} 90% 68%)`); g.addColorStop(1, `hsl(${h0 + 70} 90% 62%)`); vorm(c, g); ster(c, 0, 1, 10); c.fillStyle = '#fff'; c.fill(); c.restore(); });
    for (const q of S.sl || []) if (q.t > T0) this.slijm(q, t, T0); for (const q of S.mu || []) if (q.t > T0) this.muurtje(q, T0);
    for (const p of lijst) if (!p.af && !p.ik) this.poppetje(p, t, S, T0, ik); const mij = lijst.find((p) => p.ik && !p.af); if (mij) this.poppetje(mij, t, S, T0, ik);
    // stofjes
    for (const q of this.st) { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; const f = 1 - q.t / q.d; if (f <= 0) continue; c.globalAlpha = Math.min(1, f * 1.600); if (q.ring) { c.beginPath(); c.arc(q.x, q.y, q.ring * (1 - f * f), 0, TAU); c.strokeStyle = q.k; c.lineWidth = 9 * f; c.stroke(); } else { c.fillStyle = q.k; if (q.vk) { c.save(); c.translate(q.x, q.y); c.rotate(q.t * 9); c.fillRect(-q.z, -q.z * .6, q.z * 2, q.z * 1.2); c.restore(); } else { c.beginPath(); c.arc(q.x, q.y, q.z * (.4 + f * .6), 0, TAU); c.fill(); } } } c.globalAlpha = 1; this.st = this.st.filter((q) => q.t < q.d);
    for (const p of lijst) if (!p.af) this.naam(p, T0, ik); if (ik?.fx?.inkt > T0) this.inkt(ik.fx.inkt, T0, mij); c.restore();
  }
  /* een plas slijm op de grond */
  slijm(q, t, T0) {
    const c = this.c, over = q.t - T0, m = Math.min(1, over / 500, (10000 - over) / 200 + .2), x0 = q.x0 - 6, x1 = q.x1 + 6, b = (x1 - x0) * m, x = (x0 + x1) / 2 - b / 2; c.save(); c.translate(x, q.y); c.beginPath(); c.moveTo(0, 3); c.quadraticCurveTo(0, -8, 14, -8); const n = Math.max(2, Math.round(b / 26)); for (let i = 0; i < n; i++) { const a = 14 + (b - 28) * i / n, e = 14 + (b - 28) * (i + 1) / n; c.quadraticCurveTo((a + e) / 2, -8 - (i % 2 ? 4 : -2) - (this.klein ? 0 : Math.sin(t * 3 + i * 2) * 1.500), e, -8); } c.quadraticCurveTo(b, -8, b, 3); for (let i = n; i > 0; i--) { const a = b * i / n, e = b * (i - 1) / n; c.quadraticCurveTo((a + e) / 2, i % 2 ? 15 : 7, e, 3); } c.closePath(); vorm(c, '#7be04a'); c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 3; i++) { const f = this.klein ? .5 : (t * .6 + i * .37) % 1; c.beginPath(); c.arc(b * (.25 + i * .25), -1 - f * 6, 2.600 * Math.sin(f * Math.PI), 0, TAU); c.fill(); } c.restore();
  }
  /* een muurtje van twee vakjes hoog; vlak voor hij weggaat knippert hij */
  muurtje(q, T0) {
    const c = this.c, over = q.t - T0, op = Math.min(1, (5000 - over) / 140), hg = 2 * T; if (over < 900 && Math.floor(over / 120) % 2) c.globalAlpha = .45; c.save(); c.translate(q.k * T, (q.r + 1) * T); c.scale(1, Math.max(.1, op)); rr(c, 1, -hg + 1, T - 2, hg - 2, 6); c.fillStyle = '#e0885a'; c.fill(); c.save(); c.clip(); c.strokeStyle = '#b9623a'; c.lineWidth = 2.500; c.beginPath(); for (let i = 1; i < 5; i++) { c.moveTo(0, -hg + i * 16); c.lineTo(T, -hg + i * 16); } for (let i = 0; i < 5; i++) { const x = i % 2 ? 13 : 27; c.moveTo(x, -hg + i * 16); c.lineTo(x, -hg + i * 16 + 16); } c.stroke(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, -hg, T, 5); c.restore(); rr(c, 1, -hg + 1, T - 2, hg - 2, 6); vorm(c, null); c.restore(); c.globalAlpha = 1;
  }
  /* inktvlekken op je scherm, maar niet over jezelf heen: je ziet altijd waar je bent */
  inkt(tot, T0, mij) {
    const c = this.c, over = tot - T0, op = Math.min(1, (3000 - over) / 120), r = toeval(Math.round(tot) % 9973); c.save(); c.fillStyle = '#17143a'; c.globalAlpha = Math.min(1, over / 600); for (let i = 0; i < 11; i++) { const x = (i % 4 + .15 + r() * .7) * W / 4, y = (Math.floor(i / 4) + .1 + r() * .8) * H / 3, z = (74 + r() * 62) * op, s = r() * TAU, d = mij ? Math.hypot(x - mij.x, y - mij.y + 22) : 1e3; if (d < z + 46) continue; c.beginPath(); for (let k = 0; k < 60; k++) { const a = k / 60 * TAU, q = z * (1 + Math.sin(a * 3 + s) * .1 + Math.sin(a * 7 + s * 2) * .08); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); const l = (1 - over / 3000) * 70; rr(c, x - z * .4, y, 16, z + l, 8); c.fill(); rr(c, x + z * .3, y, 11, z * .9 + l * .6, 6); c.fill(); for (let k = 0; k < 3; k++) { const a = s + k * 2.100; c.beginPath(); c.arc(x + Math.cos(a) * z * 1.350, y + Math.sin(a) * z * 1.350, 5 + r() * 8, 0, TAU); c.fill(); } } c.restore();
  }
  poppetje(p, t, S, T0, ik) {
    const c = this.c, im = plaatje(p.pop), weg = p.fx.weg > T0, vries = p.fx.vast > T0 && !(p.fx.rust >= p.fx.vast) && S.fase !== 'tel', schild = p.b > T0; let a = 1; if (weg) a = p.ik || (ik && ik.tik === p.tik && p.tik) ? .45 : .06; c.save(); c.translate(p.x, p.y); c.globalAlpha = a;
    // met Mini krimpt hij; dat gaat in een tel, niet ineens
    p.gr_ = this.maatVan(p, T0); if (p.gr_ < 1) c.scale(p.gr_, p.gr_);
    // schaduw van de tikker: een rode gloed, zodat je hem meteen ziet
    if (p.tik) { const q = 1 + Math.sin(t * 7) * .06, g = c.createRadialGradient(0, -22, 10, 0, -22, 46 * q), kl = p.tm === 1 ? '61,155,255' : '255,60,70'; g.addColorStop(0, `rgba(${kl},.8)`); g.addColorStop(1, `rgba(${kl},0)`); c.fillStyle = g; c.beginPath(); c.arc(0, -22, 46 * q, 0, TAU); c.fill(); }
    if (p.snel && !this.klein) { c.fillStyle = '#fff'; c.globalAlpha = a * .5; for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(-Math.sign(p.vx || p.k) * i * 13, -14 - (i * 37 + t * 60) % 22, 5 - i, 0, TAU); c.fill(); } c.globalAlpha = a; }
    const loop = p.gr && Math.abs(p.vx) > 25, f = t * (p.snel ? 26 : 19), sp = !p.gr && !p.lad; let kx = 1, ky = 1, rot = 0; if (p.ds > 0) { kx = 1.24; ky = .8; } else if (sp) { const v = Math.max(-1, Math.min(1, p.vy / 700)); ky = 1 + Math.abs(v) * .13; kx = 1 / ky; } else if (loop) { ky = 1 + Math.sin(f * 2) * .045; kx = 1 / ky; } else if (p.gr) { ky = 1 + Math.sin(t * 3.200) * .018; } if (p.lt > 0) { ky *= 1 - p.lt * 1.300; kx *= 1 + p.lt * 1.300; } rot = Math.max(-.2, Math.min(.2, p.vx / 1700)) + (p.lad ? Math.sin(p.y * .16) * .09 : 0);
    // voeten
    c.strokeStyle = D; c.lineWidth = 8; const vb = loop ? Math.sin(f) * 9 : 0, vh = loop ? Math.max(0, Math.cos(f)) * 7 : 0, vh2 = loop ? Math.max(0, -Math.cos(f)) * 7 : 0; c.beginPath(); if (p.lad) { const q = Math.sin(p.y * .16) * 5; c.moveTo(-8, -7 + q); c.lineTo(-8, -4 + q); c.moveTo(8, -7 - q); c.lineTo(8, -4 - q); } else if (sp) { c.moveTo(-9, -9); c.lineTo(-11 - p.k * 3, -4); c.moveTo(8, -9); c.lineTo(9 - p.k * 3, -5); } else { c.moveTo(-7, -9); c.lineTo(-7 + vb, -4 - vh); c.moveTo(7, -9); c.lineTo(7 - vb, -4 - vh2); } c.stroke();
    c.rotate(rot); c.scale(kx * p.k, ky); if (im) c.drawImage(im, -32.500, -70.500 + (loop ? -Math.abs(Math.sin(f)) * 2 : 0), 64.960, 71.920); else { c.beginPath(); c.arc(0, -22, 18, 0, TAU); c.fillStyle = '#b4bfd6'; c.fill(); }
    c.restore(); c.save(); c.translate(p.x, p.y); if (p.gr_ < 1) c.scale(p.gr_, p.gr_);
    if (p.fx.zweef > T0 && !weg) { const q = Math.min(1, (p.fx.zweef - T0) / 250), z = this.klein ? 0 : Math.sin(t * 2.600) * 3; for (const [dx, k] of [[-13, '#4facff'], [13, '#ff6b81']]) { const bx = dx * 1.500 + z - p.vx * .025, by = -76 - (dx > 0 ? 6 : 0); c.beginPath(); c.moveTo(dx, -20); c.quadraticCurveTo(dx + z, -45, bx, by + 14 * q); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.ellipse(bx, by, 13 * q, 16 * q, 0, 0, TAU); vorm(c, k, D, 2.500); c.beginPath(); c.arc(bx - 4, by - 6, 3 * q, 0, TAU); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); } }
    if (p.fx.traag > T0 && !weg) { c.fillStyle = '#7be04a'; c.strokeStyle = D; c.lineWidth = 2; c.beginPath(); c.moveTo(-17, 1); c.quadraticCurveTo(-19, -13, -11, -11); c.quadraticCurveTo(-5, -6, 0, -11); c.quadraticCurveTo(6, -15, 11, -9); c.quadraticCurveTo(19, -11, 17, 1); c.closePath(); c.fill(); c.stroke(); }
    if (p.fx.draai > T0 && !weg) { c.strokeStyle = '#4fe0d0'; c.lineWidth = 3.500; const q = this.klein ? 0 : -t * 7; c.beginPath(); for (let i = 0; i <= 26; i++) { const a = q + i * .52, z = i * .62; c.lineTo(Math.cos(a) * z, -46 + Math.sin(a) * z * .42); } c.stroke(); }
    if (vries) { rr(c, -23, -48, 46, 49, 9); c.fillStyle = 'rgba(143,227,255,.55)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.500; c.stroke(); c.beginPath(); c.moveTo(-14, -38); c.lineTo(-6, -44); c.moveTo(-15, -28); c.lineTo(-1, -41); c.stroke(); }
    if (schild) { const r = p.b - T0, bl = r < 700 && Math.floor(r / 90) % 2; const g = c.createRadialGradient(-10, -36, 4, 0, -22, 36); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(.45, 'rgba(120,210,255,.18)'); g.addColorStop(1, 'rgba(120,210,255,.5)'); c.globalAlpha = bl ? .35 : 1; c.beginPath(); c.arc(0, -22, 35 + Math.sin(t * 5) * 1.300, 0, TAU); c.fillStyle = g; c.fill(); c.strokeStyle = '#d9f3ff'; c.lineWidth = 2.500; c.stroke(); c.globalAlpha = 1; }
    c.restore();
  }
  maatVan(p, T0) { const o = p.fx.mini - T0; return o > 0 ? 1 - .5 * Math.min(1, o / 200, (6000 - o) / 200 + .1) : 1; }
  naam(p, T0, ik) {
    const c = this.c; if (p.stil || (p.fx.weg > T0 && !p.ik)) return; const y = Math.max(20, p.y - ((p.b > T0 ? 64 : 58) + (p.hoed ? 13 : 0) + (p.fx.zweef > T0 ? 48 : 0)) * (p.gr_ || 1) - (1 - (p.gr_ || 1)) * 14); c.font = `700 ${p.ik ? 15 : 14}px Outfit, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const t = p.naam, b = Math.min(150, c.measureText(t).width) + 14, x = Math.max(b / 2 + 3, Math.min(W - b / 2 - 3, p.x)); rr(c, x - b / 2, y - 10, b, 20, 8); const tm = p.tm === 0 || p.tm === 1; c.fillStyle = tm ? TM[p.tm] : p.tik ? '#e5313c' : p.ik ? '#fff' : 'rgba(20,24,58,.72)'; c.fill(); if (tm && p.ik) { c.strokeStyle = '#fff'; c.lineWidth = 2.500; c.stroke(); } c.fillStyle = p.ik && !p.tik && !tm ? D : '#fff'; c.fillText(t, x, y + 1, 150);
    if (p.tik) { if (p.bom) this.bom(x, y - 27, p.bom, T0); else { const w = Math.sin(T0 / 130) * 3; c.beginPath(); c.moveTo(x - 9, y - 27 + w); c.lineTo(x + 9, y - 27 + w); c.lineTo(x, y - 14 + w); c.closePath(); vorm(c, tm ? TL[p.tm] : '#ff4d57', '#fff', 2.500); } } else if (p.ik) { const w = Math.sin(T0 / 260) * 2; c.beginPath(); c.moveTo(x - 6, y - 21 + w); c.lineTo(x + 6, y - 21 + w); c.lineTo(x, y - 13 + w); c.closePath(); c.fillStyle = '#fff'; c.fill(); }
  }
  bom(x, y, b, T0) { const c = this.c, r = Math.max(0, b.t - T0), snel = 1 + 9 * (1 - r / b.d) ** 2, aan = Math.sin(T0 / 1000 * Math.PI * 2 * snel) > .2, z = 13 * (1 + (aan ? .12 : 0)); c.beginPath(); c.moveTo(x + 6, y - 9); c.quadraticCurveTo(x + 11, y - 19, x + 17, y - 15); c.strokeStyle = '#c9a26a'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.arc(x, y, z, 0, TAU); vorm(c, aan ? '#ff4d57' : '#2b2f58', '#fff', 2.500); c.beginPath(); c.arc(x - 4, y - 4, 3, 0, TAU); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); ster(c, x + 18, y - 16, 6 + Math.random() * 3); c.fillStyle = '#ffd84d'; c.fill(); }
}
function ster(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
/* klein plaatje van een baan, om te kiezen */
const klein = new Map();   // één keer tekenen, daarna alleen kopiëren
export function mini(M, b = 160) { const s = b / W * Math.min(2, devicePixelRatio || 1), k = M.id + s, n = Math.round(W * s), m = Math.round(H * s); if (!klein.has(k)) { const o = doek(M, s); o.zet(5); klein.set(k, o.uit); } const e = document.createElement('canvas'); e.width = n; e.height = m; e.getContext('2d').drawImage(klein.get(k), 0, 0); e.className = 'tg-mini'; e.setAttribute('aria-hidden', 'true'); return e; }
export { BR, HO };
