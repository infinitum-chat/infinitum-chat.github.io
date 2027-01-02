/* Mayday Madness: de kaart tijdens het vliegen. Klein in een hoek en groot met M. Je ziet waar je bent, de route, wat je al gevlogen hebt, slecht weer, opdrachten en hoe lang het nog duurt.
   De plaat zelf staat als achtergrond in mayday.css; hier komt alleen wat beweegt. De route: js/maydayreis.js. */
import { _t } from './i18n.js?v=1.0.130';
import { h } from './quizui.js?v=1.0.49';
import { punt, PLEK, REIS } from './maydayreis.js?v=1.0.1';
import { heeft } from './maydayvlucht.js?v=1.0.5';
import { INK, RO, CR, GE } from './maydayinkt.js?v=1.0.0';
import { icS, icoon, prent } from './maydayprent.js?v=1.0.5';
import { vanBoven } from './maydaytoestel.js?v=1.0.7';
import { staat, wolk } from './maydaywereld.js?v=1.0.6';
import { VE } from './maydaytekst.js?v=1.0.17';
const TAU = Math.PI * 2, LETTER = '"Londrina Solid", Overpass, Outfit, sans-serif';
/* hoe lang nog, in seconden */
export const nog = (S, W) => { const B = W.haven(W.waar(S.x).i + 1); return Math.max(0, (B.x + B.L * .24 - S.x) / W.P.vc * 1.04); };
export const nogTekst = (S, W) => { const s = nog(S, W); return s < 50 ? _t('Nog minder dan een minuut') : _t('Nog ongeveer {0} min', Math.round(s / 60) || 1); };
export const titel = (S, W) => { const q = W.waar(S.x), N = VE(); return q.van === q.naar ? _t('Rondvlucht boven {0}', N[q.van]) : _t('{0} naar {1}', N[q.van], N[q.naar]); };
/* het weer op de route: stukken van dezelfde soort die vlak na elkaar komen zijn samen één merkje */
const weerOp = (S, W, i, T) => { const u = []; if (heeft(S, 'stroom')) return u; for (const w of W.weer(i)) { if (w.k === 'mist') continue; const a = T(w.x), z = T(w.x + w.L), v = u.findLast((q) => q.k === w.k); if (v && a - v.z < .16) { v.z = Math.max(v.z, z); v.eind = w.x + w.L; } else u.push({ k: w.k, a, z, eind: w.x + w.L }); } return u; };
/* een rond merkje: onweer, ijs, wind of een opdracht */
export function merk(c, k, x, y, r) {
  if (k === 'kraal') { c.beginPath(); c.arc(x, y, r * .62, 0, TAU); c.fillStyle = GE; c.fill(); c.lineWidth = r * .2; c.strokeStyle = INK; c.stroke(); return; }
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = k === 'storm' ? '#c9d3dc' : k === 'ijs' ? '#e3f1f0' : CR; c.fill(); const s = r / 20; if (k === 'storm') { wolk(c, x, y - 1.5 * s, s * .24, 1, '#6f7d95'); staat(c, 'flits', x + 1.5 * s, y + 4 * s, s * .09); } else if (k === 'ijs') staat(c, 'vlok', x, y, s * 1.05); else if (k === 'wind') { c.lineWidth = Math.max(1.4, s * 2.6); c.strokeStyle = INK; for (const [q, l, o] of [[-5, 8, 1], [1, 11, 1], [7, 5, -1]]) { c.beginPath(); c.moveTo(x - 11 * s, y + q * s); c.lineTo(x + (l - 7) * s, y + q * s); c.arc(x + (l - 7) * s, y + (q - 3.4 * o) * s, 3.4 * s, o * Math.PI / 2, -o * Math.PI * .75, o > 0); c.stroke(); } } else icoon(c, k, x, y, r * 1.45);
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = Math.max(1.6, r * .17); c.strokeStyle = INK; c.stroke();
}
/* teken de kaart op canvas d; groot = met namen */
export function teken(d, S, W, groot) {
  const r = Math.min(2, window.devicePixelRatio || 1), b = d.clientWidth; if (!b) return; const n = Math.round(b * r); if (d.width !== n || d.height !== n) { d.width = n; d.height = n; } const c = d.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, b, b); c.lineJoin = c.lineCap = 'round';
  const q = W.waar(S.x), A = W.haven(q.i), B = W.haven(q.i + 1), a = A.x + 60, len = B.x + B.L * .24 - a, P = (t) => { const [x, y] = punt(q.van, q.naar, t); return [x / 100 * b, y / 100 * b]; }, T = (x) => Math.max(0, Math.min(1, (x - a) / len)), lijn = (t0, t1) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = P(t0 + (t1 - t0) * i / 40); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }, lw = groot ? Math.max(3, b * .0075) : 2.6, R0 = groot ? b * .013 : 4, baan = Array.from({ length: 41 }, (_, i) => P(i / 40));
  const inVak = ([x, y], [l, o, w, h], m = 0) => x > l - m && x < l + w + m && y > o - m && y < o + h + m;
  /* namen: loopt de route erdoorheen, dan schuift het bordje opzij */
  const naam = groot ? Object.keys(PLEK).map((k) => { const ik = k === q.van || k === q.naar, t = VE()[k], g = b * (ik ? .036 : .03); c.font = `900 ${g}px ${LETTER}`; const w = c.measureText(t).width, y = REIS[k][1] / 100 * b, x0 = REIS[k][0] / 100 * b, vak = (x) => [x - w / 2, y - g * .5, w, g]; let x = x0; for (const s of [0, .02, -.02, .04, -.04, .06, -.06, .08, -.08, .1, -.1, .12, -.12]) if (!baan.some((p) => inVak(p, vak(x0 + s * b), g * .45))) { x = x0 + s * b; break; } return { t, g, x, y, vak: vak(x) }; }) : [];
  /* wat nog komt is een streepjeslijn, wat je al vloog is dicht */
  c.strokeStyle = CR; c.lineWidth = lw * 2.3; lijn(q.t, 1); c.strokeStyle = RO; c.lineWidth = lw; c.setLineDash([lw * 1.7, lw * 2]); lijn(q.t, 1); c.setLineDash([]); if (q.t > .004) { c.strokeStyle = INK; c.lineWidth = lw * 2.3; lijn(0, q.t); c.strokeStyle = GE; c.lineWidth = lw * 1.1; lijn(0, q.t); }
  const stip = (k, R, kl) => { const [x, y] = [PLEK[k][0] / 100 * b, PLEK[k][1] / 100 * b]; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = kl; c.fill(); c.lineWidth = groot ? 3.4 : 2.2; c.strokeStyle = INK; c.stroke(); };
  /* het weer: een merkje naast de route, met een streepje naar de plek. Het zoekt zelf een leeg plekje */
  const weer = weerOp(S, W, q.i, T), R1 = groot ? Math.max(11, b * .024) : 7.5, bezet = []; for (const w of weer) {
    const m = (w.a + w.z) / 2; let best; for (const dt of [0, .05, -.05, .1, -.1, .15, -.15]) for (const ver of [2.5, 3.6]) for (const kant of [1, -1]) { if (best) break; const t = Math.max(.03, Math.min(.97, m + dt)), [x, y] = P(t), [x1, y1] = P(Math.max(0, t - .01)), [x2, y2] = P(Math.min(1, t + .01)), l = Math.hypot(x2 - x1, y2 - y1) || 1, X = x + (y2 - y1) / l * kant * R1 * ver, Y = y - (x2 - x1) / l * kant * R1 * ver; if (X < R1 * 1.4 || Y < R1 * 1.4 || X > b - R1 * 1.4 || Y > b - R1 * 1.4 || naam.some((o) => inVak([X, Y], o.vak, R1 * 1.25)) || bezet.some(([u, v]) => Math.hypot(u - X, v - Y) < R1 * 2.25) || baan.some(([u, v]) => Math.hypot(u - X, v - Y) < R1 * 1.6) || Object.values(PLEK).some(([u, v]) => Math.hypot(u / 100 * b - X, v / 100 * b - Y) < R1 + R0 * 1.6)) continue; best = [X, Y, x, y]; }
    if (!best) continue; bezet.push(best); w.p = best; } const komt = weer.filter((w) => w.p && w.eind >= S.x); if (groot) { c.strokeStyle = INK; c.lineWidth = Math.max(1.8, b * .0032); for (const { p: [X, Y, x, y] } of komt) { c.beginPath(); c.moveTo(X, Y); c.lineTo(x, y); c.stroke(); c.beginPath(); c.arc(x, y, lw * .9, 0, TAU); c.fillStyle = INK; c.fill(); } } for (const { k, p: [X, Y] } of komt) merk(c, k, X, Y, R1);
  if (groot) for (const k of Object.keys(PLEK)) if (k !== q.van && k !== q.naar) stip(k, R0 * .7, CR); stip(q.van, R0, CR); stip(q.naar, R0 * 1.25, GE);
  /* opdrachten: kraaltjes op de route. Gelukt = geel. Staan ze dicht op elkaar, dan worden ze kleiner */
  if (W.taak) { const l = W.doelen(q.i).map((t) => [t, ...P(T(t.x))]), ruim = Math.min(1e4, ...l.slice(1).map(([, x, y], i) => Math.hypot(x - l[i][1], y - l[i][2]))), R = Math.min(groot ? b * .024 : 7.5, ruim * .46), los = W.taak === 'show' || R < (groot ? b * .017 : 6); for (const [t, x, y] of l) { const ja = S.dl[t.n] >= 1; if (!los) merk(c, ja ? 'ster' : { blus: 'brand', red: 'help', ijs: 'doos', pak: 'doos' }[W.taak] || 'ster', x, y, R); else { c.beginPath(); c.arc(x, y, Math.min(groot ? b * .0105 : 3.4, ruim * .4), 0, TAU); c.fillStyle = ja ? GE : CR; c.fill(); c.lineWidth = groot ? Math.max(2, b * .0036) : 1.7; c.strokeStyle = INK; c.stroke(); } } }
  for (const { t, g, x, y } of naam) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${g}px ${LETTER}`; c.lineWidth = g * .3; c.strokeStyle = CR; c.strokeText(t, x, y); c.fillStyle = INK; c.fillText(t, x, y); }
  if (S.nl) { const [x, y] = P(T(S.nl.x + S.nl.L / 2)), s = groot ? b * .06 : 19; icoon(c, 'nood', x, y - s * .5, s); }
  /* jij */
  const [x, y] = P(q.t), [x1, y1] = P(Math.min(1, q.t + .01)), [x2, y2] = P(Math.max(0, q.t - .01)), g = (groot ? b * .085 : 27) / W.P.len; c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, W.P.len * g * .66, 0, TAU); c.fillStyle = 'rgb(255 246 223 / .6)'; c.fill(); c.rotate(Math.atan2(y1 - y2, x1 - x2)); c.scale(g, g); vanBoven(c, W.P, { k: S.o.k, S, t: S.t }); c.restore();
}
/* de grote kaart over het spel heen. dicht() = wat er moet gebeuren als iemand hem sluit */
export class Landkaart {
  constructor(dicht, tk) { this.tk = tk; this.d = h('canvas', { class: 'mv-lkd' }); this.t = h('h2'); this.n = h('b', { class: 'mv-lkn' }); this.w = h('p'); this.r = h('ul', { class: 'mv-lkr' }); this.el = h('div', { class: 'mv-lk', role: 'dialog', tabindex: '-1', 'aria-label': _t('Kaart'), onclick: (e) => { if (e.target === this.el) dicht(); } }, h('div', { class: 'mv-lkv' }, h('div', { class: 'mv-lkp' }, this.d), h('div', { class: 'mv-lkt' }, h('button', { class: 'mv-ic', type: 'button', html: icS('kruis'), 'aria-label': _t('Kaart sluiten'), title: _t('Kaart sluiten') + ' (M)', onclick: dicht }), this.t, this.n, this.w, this.r, h('p', { class: 'mv-lkm', text: _t('Sluiten met M of Esc') })))); }
  /* wat de merkjes betekenen */
  rijen(S, W, weer) { const N = { storm: _t('onweer'), ijs: _t('ijs'), wind: _t('harde wind') }, l = weer.map((k) => [k, N[k]]), D = W.taak ? W.doelen(W.waar(S.x).i) : []; if (D.length) l.push([W.taak === 'show' ? 'kraal' : this.tk()[W.taak][0], `${D.filter((t) => S.dl[t.n] >= 1).length} / ${D.length} ${this.tk()[W.taak][1]}`]); const k = JSON.stringify(l); if (k === this.rk) return; this.rk = k; this.r.replaceChildren(...l.map(([m, t]) => h('li', {}, prent((c, w) => merk(c, m, w / 2, w / 2, w * .43)), h('span', { text: t.replace(/^ij/, 'IJ') })))); }
  zet(S, W) { const q = W.waar(S.x), slecht = [...new Set(W.weer(q.i).filter((x) => x.x + x.L > S.x && x.k !== 'mist').map((x) => x.k))], z = (e, t) => { if (e.textContent !== t) e.textContent = t; }; z(this.t, titel(S, W)); z(this.n, nogTekst(S, W)); z(this.w, heeft(S, 'stroom') ? _t('Het weer is niet te zien: de stroom is uit.') : slecht.length ? '' : _t('Het weer onderweg is rustig.')); this.w.hidden = !this.w.textContent; this.rijen(S, W, heeft(S, 'stroom') ? [] : slecht); teken(this.d, S, W, 1); }
}
