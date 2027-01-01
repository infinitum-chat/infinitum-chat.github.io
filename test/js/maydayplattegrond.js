/* Mayday Madness: de kaart tijdens het vliegen. Klein in een hoek en groot met M. Je ziet waar je bent, de route, wat je al gevlogen hebt, slecht weer, opdrachten en hoe lang het nog duurt.
   De plaat zelf staat als achtergrond in mayday.css; hier komt alleen wat beweegt. De route: js/maydayreis.js. */
import { _t } from './i18n.js?v=1.0.128';
import { h } from './quizui.js?v=1.0.47';
import { punt, PLEK, REIS } from './maydayreis.js?v=1.0.0';
import { heeft } from './maydayvlucht.js?v=1.0.4';
import { INK, RO, CR, GE } from './maydayinkt.js?v=1.0.0';
import { icS, icoon } from './maydayprent.js?v=1.0.5';
import { vanBoven } from './maydaytoestel.js?v=1.0.5';
import { staat, wolk } from './maydaywereld.js?v=1.0.5';
import { VE } from './maydaytekst.js?v=1.0.15';
const TAU = Math.PI * 2, LETTER = '"Londrina Solid", Overpass, Outfit, sans-serif';
/* hoe lang nog, in seconden */
export const nog = (S, W) => { const B = W.haven(W.waar(S.x).i + 1); return Math.max(0, (B.x + B.L * .24 - S.x) / W.P.vc * 1.04); };
export const nogTekst = (S, W) => { const s = nog(S, W); return s < 50 ? _t('Nog minder dan een minuut') : _t('Nog ongeveer {0} min', Math.round(s / 60) || 1); };
export const titel = (S, W) => { const q = W.waar(S.x), N = VE(); return q.van === q.naar ? _t('Rondvlucht boven {0}', N[q.van]) : _t('{0} naar {1}', N[q.van], N[q.naar]); };
/* teken de kaart op canvas d; groot = met namen */
export function teken(d, S, W, groot) {
  const r = Math.min(2, window.devicePixelRatio || 1), b = d.clientWidth; if (!b) return; const n = Math.round(b * r); if (d.width !== n || d.height !== n) { d.width = n; d.height = n; } const c = d.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, b, b); c.lineJoin = c.lineCap = 'round';
  const q = W.waar(S.x), A = W.haven(q.i), B = W.haven(q.i + 1), a = A.x + 60, len = B.x + B.L * .24 - a, P = (t) => { const [x, y] = punt(q.van, q.naar, t); return [x / 100 * b, y / 100 * b]; }, T = (x) => Math.max(0, Math.min(1, (x - a) / len)), lijn = (t0, t1) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = P(t0 + (t1 - t0) * i / 40); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }, lw = groot ? Math.max(3.4, b * .0085) : 2.6;
  /* wat nog komt is een streepjeslijn, wat je al vloog is dicht */
  c.strokeStyle = CR; c.globalAlpha = .75; c.lineWidth = lw * 2.1; lijn(q.t, 1); c.globalAlpha = 1; c.strokeStyle = RO; c.lineWidth = lw; c.setLineDash([lw * 1.7, lw * 2]); lijn(q.t, 1); c.setLineDash([]); if (q.t > .004) { c.strokeStyle = INK; c.lineWidth = lw * 2.1; lijn(0, q.t); c.strokeStyle = GE; c.lineWidth = lw * 1.05; lijn(0, q.t); }
  const stip = (k, R, kl) => { const [x, y] = [PLEK[k][0] / 100 * b, PLEK[k][1] / 100 * b]; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = kl; c.fill(); c.lineWidth = groot ? 3.4 : 2.2; c.strokeStyle = INK; c.stroke(); return [x, y]; }, R0 = groot ? b * .013 : 4; if (groot) for (const k of Object.keys(PLEK)) if (k !== q.van && k !== q.naar) stip(k, R0 * .7, CR); stip(q.van, R0, CR); stip(q.naar, R0 * 1.25, GE);
  if (groot) { const N = VE(); c.textAlign = 'center'; c.textBaseline = 'middle'; for (const k of Object.keys(PLEK)) { const ik = k === q.van || k === q.naar, g = b * (ik ? .036 : .03), x = REIS[k][0] / 100 * b, y = REIS[k][1] / 100 * b; c.font = `900 ${g}px ${LETTER}`; c.lineWidth = g * .3; c.strokeStyle = CR; c.strokeText(N[k], x, y); c.fillStyle = INK; c.fillText(N[k], x, y); } }
  /* slecht weer op de route */
  if (!heeft(S, 'stroom')) for (const w of W.weer(q.i)) { if (w.k === 'mist' || w.x + w.L < S.x) continue; const [x, y] = P(T(w.x + w.L / 2)), s = groot ? b * .0008 : .24; if (w.k === 'storm') { wolk(c, x, y - 6 * s, s, w.n, '#6f7d95'); staat(c, 'flits', x + 3 * s, y + 6 * s, s * .13); } else if (w.k === 'ijs') { c.beginPath(); c.arc(x, y, 19 * s, 0, TAU); c.fillStyle = '#e3f1f0'; c.fill(); c.lineWidth = groot ? 2.6 : 1.6; c.strokeStyle = INK; c.stroke(); staat(c, 'vlok', x, y, s * .9); } else if (groot) staat(c, 'wind', x - 24 * s, y, s * .32, null, w.s < 0); }
  if (W.taak) for (const t of W.doelen(q.i)) { const [x, y] = P(T(t.x)), s = groot ? b * .045 : 15; icoon(c, S.dl[t.n] >= 1 ? 'ster' : { blus: 'brand', red: 'help', ijs: 'doos', pak: 'doos', show: 'ster' }[t.k], x, y - s * .7, s); } if (S.nl) { const [x, y] = P(T(S.nl.x + S.nl.L / 2)), s = groot ? b * .06 : 19; icoon(c, 'nood', x, y - s * .5, s); }
  /* jij */
  const [x, y] = P(q.t), [x1, y1] = P(Math.min(1, q.t + .01)), [x2, y2] = P(Math.max(0, q.t - .01)), g = (groot ? b * .085 : 27) / W.P.len; c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, W.P.len * g * .66, 0, TAU); c.fillStyle = 'rgb(255 246 223 / .6)'; c.fill(); c.rotate(Math.atan2(y1 - y2, x1 - x2)); c.scale(g, g); vanBoven(c, W.P, { k: S.o.k, S, t: S.t }); c.restore();
}
/* de grote kaart over het spel heen. dicht() = wat er moet gebeuren als iemand hem sluit */
export class Landkaart {
  constructor(dicht) { this.d = h('canvas', { class: 'mv-lkd' }); this.t = h('h2'); this.n = h('b', { class: 'mv-lkn' }); this.w = h('p'); this.el = h('div', { class: 'mv-lk', role: 'dialog', tabindex: '-1', 'aria-label': _t('Kaart'), onclick: (e) => { if (e.target === this.el) dicht(); } }, h('div', { class: 'mv-lkv' }, h('div', { class: 'mv-lkp' }, this.d), h('div', { class: 'mv-lkt' }, h('button', { class: 'mv-ic', type: 'button', html: icS('kruis'), 'aria-label': _t('Kaart sluiten'), title: _t('Kaart sluiten') + ' (M)', onclick: dicht }), this.t, this.n, this.w, h('p', { class: 'mv-lkm', text: _t('Sluiten met M of Esc') })))); }
  zet(S, W) { const q = W.waar(S.x), slecht = [...new Set(W.weer(q.i).filter((x) => x.x + x.L > S.x && x.k !== 'mist').map((x) => x.k))].map((k) => ({ storm: _t('onweer'), ijs: _t('ijs'), wind: _t('harde wind') }[k])), z = (e, t) => { if (e.textContent !== t) e.textContent = t; }; z(this.t, titel(S, W)); z(this.n, nogTekst(S, W)); z(this.w, heeft(S, 'stroom') ? _t('Het weer is niet te zien: de stroom is uit.') : slecht.length ? _t('Onderweg: {0}', slecht.join(', ')) : _t('Het weer onderweg is rustig.')); teken(this.d, S, W, 1); }
}
