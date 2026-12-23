/* Het lijstje dat verschijnt als je / typt in een privéchat, als jij en je vriend Eends ontdekt hebben: een ei verstoppen (js/eendei.js), de hete eend en de race (js/eendspel.js).
   maakTyp(X): X.opties() geeft wat er nu kan: { c: '/race', icoon, tekst, nee (waarom het nu niet kan), doe(ta) }; X.tip(v) geeft uitleg bij wat je al getypt hebt, of niets. */
import { zrect } from './zoom.js?v=1.2.19';

export function maakTyp({ h, S, opties, tip }) {
  let l = [], i = 0; const pop = () => document.querySelector('#mnPop');
  const dicht = (p) => { p.hidden = true; delete p.dataset.typ; l = []; };
  function lijst(ta) {
    const p = pop(); if (!p || S.chat?.type !== 'dm') return; const v = ta.value.toLowerCase(), was = l[i]?.c; l = /^\/[a-z]*$/.test(v) ? opties().filter((o) => o.c.startsWith(v)) : []; const uitleg = l.length ? null : tip(ta.value); if (!l.length && !uitleg) { dicht(p); return; }
    i = Math.max(0, l.findIndex((o) => o.c === was)); p.dataset.typ = l.length ? 'kies' : 'tip'; p.replaceChildren(...(l.length ? l.map((o) => h('button', { type: 'button', class: 'mn-opt ei-opt' + (o.nee ? ' nee' : ''), onmousedown: (e) => { e.preventDefault(); kies(o, ta); } }, h('span', { html: o.icoon + '<b>' + o.c + '</b>' }), h('small', { text: o.nee || o.tekst }))) : [uitleg])); verf(p); p.hidden = false;
    const b = document.querySelector('#cbar'); p.style.marginBottom = b && !b.hidden ? zrect(b).height + 8 + 'px' : '';   // boven het balkje met het bericht waar je op reageert
  }
  const verf = (p) => [...p.children].forEach((e, n) => e.classList.toggle('on', l.length > 0 && n === i));
  function kies(o, ta) { const p = pop(); if (p) dicht(p); o.doe(ta); }
  function toets(e, ta) {
    const p = pop(); if (!p || p.hidden || !p.dataset.typ) return false; if (e.key === 'Escape') { dicht(p); e.preventDefault(); return true; } if (!l.length || e.isComposing) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { i = (i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length; verf(p); e.preventDefault(); return true; }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); kies(l[i], ta); return true; } return false;
  }
  return { lijst, toets };
}
