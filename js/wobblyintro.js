/* Wobbly Neighbours: het begin. Een kort filmpje waarin de buurt wakker wordt, dan valt het logo met een bons naar beneden en wacht het spel tot je tikt.
   De eerste keer helemaal, daarna alleen de laatste paar tellen. Overslaan kan altijd. */
import { _t } from './i18n.js?v=1.0.134';
const KEY = 'wobbly-film', zacht = (t) => t * t * (3 - 2 * t), tussen = (a, b, t) => a + (b - a) * t;
/* per stukje: hoe lang, welk uur het is, en waar de camera van en naar gaat: [x, y, hoe dichtbij] */
const FILM = [
  { d: 3.1, u: [5.15, 6.25], van: [91, 90, 1.2], naar: [79, 101, 1.35], op: [[.5, 'haan']] },
  { d: 2.9, u: [6.25, 7.1], van: [120, 184, 1.25], naar: [133, 177, 1.1], op: [] },
  { d: 2.8, u: [7.1, 7.9], doos: 1, op: [[.9, 'wiebel'], [1.7, 'wiebel']] }
];
export function maakIntro(X) {
  const { h, spel, klank, iris, wn, logo, vinger } = X; let uit = null, uur;
  const al = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
  /* draait het filmpje en is klaar als je tikt */
  function speel() {
    return new Promise((klaar) => {
      const kort = al() || spel.stil, doos = spel.p.dozen.find((o) => !o.d.leeg && o.d.slot === 'park0') || spel.p.dozen.find((o) => !o.d.leeg), kaart = h('div', { class: 'wn-van', 'aria-hidden': 'true' }, h('span', { text: _t('Een spel van') }), h('b', { text: 'Infinitum' })), zeg = h('p', { class: 'wn-tik', text: vinger ? _t('Tik om te beginnen') : _t('Klik of druk op een toets om te beginnen') }), el = h('div', { class: 'wn-film', role: 'button', tabindex: '0', 'aria-label': 'Wobbly Neighbours. ' + zeg.textContent }, kaart); let nr = -1, t = 0, fase = 'van', gedaan = new Set(), klok = 0;
      wn.append(el); iris.classList.remove('toe'); klank.wek(); spel.cam.tz = spel.zoom(); uur = 5.15; spel.dagdeel(); setTimeout(() => klank.tring(), 350);
      const geluid = { haan: () => klank.haan(), wiebel: () => { if (doos) { doos.wt = 0; spel.stoot(doos, 5); } } };
      function shot(i) { nr = i; t = 0; gedaan = new Set(); fase = 'film'; kaart.classList.add('weg'); }
      function titel(snel) { if (fase === 'titel' || fase === 'weg') return; fase = 'titel'; t = 0; kaart.remove(); clearTimeout(klok); iris.classList.remove('toe'); uur = 8.6; spel.dagdeel(); el.classList.add('titel'); const l = logo(); l.classList.add('valt'); el.append(l); const bons = (hard) => { if (fase !== 'titel') return; klank.bons(); if (!spel.stil) { wn.classList.remove('bonkt'); void wn.offsetWidth; wn.classList.add('bonkt'); for (const o of spel.p.dozen) if (!o.d.leeg) { o.wt = 0; spel.stoot(o, 3); } for (const v of spel.volk) v.sy += hard * (Math.random() - .5) * 4; } }; setTimeout(() => bons(.6), snel ? 380 : 480); setTimeout(() => bons(1), snel ? 720 : 860); setTimeout(() => { if (fase !== 'titel') return; el.append(zeg); if (klank.loopt) klank.titel(1); el.append(h('button', { class: 'wn-terug', type: 'button', text: X.terugT, onclick: (e) => { e.stopPropagation(); X.weg(); } })); }, snel ? 1100 : 1350); try { localStorage.setItem(KEY, '1'); } catch { /* privévenster */ } }
      function tik(e) { if (e?.target?.closest?.('.wn-terug')) return; if (fase === 'titel') { if (t < .55) return; fase = 'weg'; klank.wek(); klank.feest(); removeEventListener('keydown', toets, true); iris.classList.add('toe'); el.classList.add('dicht'); setTimeout(() => { spel.film = null; uur = undefined; el.remove(); wn.classList.remove('bonkt'); spel.dagdeel(); uit = null; klaar(); }, 340); } else titel(1); }
      const toets = (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'Tab'].includes(e.key) || e.target?.closest?.('.wn-terug')) return; e.preventDefault(); e.stopImmediatePropagation(); tik(); };
      el.addEventListener('click', tik); addEventListener('keydown', toets, true); uit = () => { removeEventListener('keydown', toets, true); el.remove(); spel.film = null; uur = undefined; };
      let vol = 0; spel.film = (dt) => {
        t += dt; if (fase === 'van') { if (t > (kort ? 1.15 : 1.9)) kort ? titel(1) : shot(0); return FILM[0].van; }
        if (fase === 'film') { const s = FILM[nr], q = Math.min(1, t / s.d); uur = tussen(s.u[0], s.u[1], q); if (t > vol) vol = 0; spel.dagdeel(); for (const [w, n] of s.op) if (t > w && !gedaan.has(w + n)) { gedaan.add(w + n); geluid[n]?.(); } if (t > s.d - .32 && !iris.classList.contains('toe') && nr < FILM.length - 1) iris.classList.add('toe'); if (t >= s.d) { if (nr === FILM.length - 1) { titel(0); } else { shot(nr + 1); spel.klaarzetten(40); setTimeout(() => iris.classList.remove('toe'), 40); } } if (s.doos) { const D = doos?.d || { x: 133, y: 100 }, x = D.x + .8, y = D.y + .6; return [x, y, tussen(2.5, 2.1, zacht(q))]; } return [0, 1, 2].map((i) => tussen(s.van[i], s.naar[i], zacht(q))); }
        /* het logo staat er: de camera gaat langzaam boven de buurt langs */ const a = t * .03 + .6, D = doos?.d || { x: 133, y: 100 }, q = zacht(Math.min(1, t / 2.6)), x = 88 + Math.cos(a) * 36, y = 84 + Math.sin(a) * 30; return nr < 0 ? [x, y, 1] : [tussen(D.x, x, q), tussen(D.y, y, q), tussen(2.1, 1, q)];
      };
    });
  }
  return { speel, stop: () => { uit?.(); uit = null; }, get uur() { return uur; } };
}
