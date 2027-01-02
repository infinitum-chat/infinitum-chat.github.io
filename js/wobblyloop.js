/* Wobbly Neighbours: één stap van een speler. De browser en de server draaien precies dit, zodat je eigen scherm vast goed kan raden wat de server beslist.
   Een speler: { x, y, vx, vy, k (kijkrichting), f (1 = op de fiets), zw (1 = duwt een doos voor zich uit: dan loop je langzaam en neem je meer plek in) }.
   Een stap van de toetsen is drie getallen van 0 tot 255: [richting, hoe hard, wat erbij komt]. Meer stuurt een speler nooit: waar hij staat, bepaalt de server. */
export const STAP = 1 / 30, LOOP = 3, REN = 5.2, FIETS = 8.6, STRAAL = .28, FSTRAAL = .34, DUWER = 1.7, DSTRAAL = .5;
export const F = { ren: 1, fiets: 2, spring: 4, pad: 8, bel: 16 };
const TAU = Math.PI * 2, klem = (v, a, b) => Math.max(a, Math.min(b, v));
export const hoekNaar = (a, b, m) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + klem(d, -m, m); };
export const naarByte = (h) => Math.round(((h % TAU) + TAU) % TAU / TAU * 256) & 255, vanByte = (b) => b / 256 * TAU;
/* van een richting in de wereld naar die drie getallen */
export const toets = (wx, wy, hard, vlag) => { const n = Math.hypot(wx, wy); return n < .01 || hard < .004 ? [0, 0, vlag] : [naarByte(Math.atan2(wy, wx)), Math.round(klem(hard, 0, 1) * 255), vlag]; };
export const straalVan = (P) => (P.zw ? DSTRAAL : P.f ? FSTRAAL : STRAAL);
/* zet de speler één stap verder en geeft terug waar hij tegenaan kwam */
export function loopStap(P, i, bots, binnen) {
  const fi = i[2] & F.fiets && !binnen && !P.zw ? 1 : 0, kr = i[1] / 255, wil = kr > 0, h = vanByte(i[0]); P.f = fi;
  const top = (P.zw ? DUWER : fi ? FIETS : i[2] & F.ren ? REN : LOOP) * kr, tx = wil ? Math.cos(h) * top : 0, ty = wil ? Math.sin(h) * top : 0, acc = fi ? (wil ? (i[2] & F.pad ? 7 : 3.1) : 1.9) : wil ? 13 : 15, q = 1 - Math.exp(-STAP * acc);
  P.vx += (tx - P.vx) * q; P.vy += (ty - P.vy) * q; if (!wil && Math.abs(P.vx) + Math.abs(P.vy) < .004) P.vx = P.vy = 0;
  if (!P.vx && !P.vy) return null; const ox = P.x, oy = P.y, r = bots.schuif(ox, oy, P.vx * STAP, P.vy * STAP, straalVan(P)); P.x = r.x; P.y = r.y; let raak = null;
  if (r.raak) { const { nx, ny, s } = r.raak, in_ = -(P.vx * nx + P.vy * ny); if (in_ > 0) { const m = fi ? 1.25 : 1; P.vx += nx * in_ * m; P.vy += ny * in_ * m; raak = { nx, ny, s, hard: in_ }; } }
  const sn = Math.hypot(P.x - ox, P.y - oy) / STAP; if (sn > .25 || wil) P.k = hoekNaar(P.k, sn > .4 ? Math.atan2(P.vy, P.vx) : h, STAP * (P.zw ? 3.4 : fi ? 7 : 13)); return raak;
}
/* twee mensen tegen elkaar: wie stilstaat gaat makkelijk opzij, wie loopt merkt er weinig van. Staat iemand klem, dan kun je er langzaam langs: zo kan niemand een brug dichtzetten.
   Geeft [hoever a opschuift, hoever b opschuift, richting x, richting y] of niets. De richting wijst van b naar a */
export function duw(a, b, dt) {
  const dx = a.x - b.x, dy = a.y - b.y, r = a.f || b.f ? .62 : .54, n = dx * dx + dy * dy; if (n >= r * r) return null; const d = Math.sqrt(n), ux = d > 1e-4 ? dx / d : .8, uy = d > 1e-4 ? dy / d : .6, va = Math.hypot(a.vx, a.vy), vb = Math.hypot(b.vx, b.vy), deel = va < .3 && vb < .3 ? .5 : klem(.5 + (vb - va) * .17, .12, .88), diep = r - d;
  const m = (w) => Math.min(diep * w, (w > .5 ? 7 : 1.3) * dt); return [m(deel), m(1 - deel), ux, uy];
}
