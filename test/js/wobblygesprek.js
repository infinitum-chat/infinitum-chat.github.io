/* Wobbly Neighbours: praten met een bewoner. De camera komt dichtbij, onderin verschijnt een balk waarin de tekst letter voor letter komt, en rechts erboven staan je antwoorden.
   Wat er gezegd wordt, kiest de gameserver (praat.mjs); de teksten staan in js/wobblypraat.js. */
import { _t } from './i18n.js?v=1.0.134';
import { SPUL } from './wobblybuit.js?v=1.0.0';
import { WAAR } from './wobblypraat.js?v=1.0.0';
import { BEWONER } from './wobblyvolk.js?v=1.0.3';
import { BEWONERS } from './wobblypop.js?v=1.0.4';
/* hoe hoog iemand praat */
const STEM = { 1: 1.25, 2: 1.05, 3: 1.4, 4: 1.6, 5: .95, 6: .8, 7: .72, 8: 1.5, 9: .88, 30: 1.12 };
export const bewonerNaam = (id) => BEWONERS[BEWONER.find((q) => q.id === +id)?.s]?.naam || '';
/* @code = naam van een ding, #nummer = bewoner, $nummer = plek. "3x @code" mag ook */
const waarde = (a) => String(a).replace(/@(\w+)/, (_, c) => _t(SPUL[c]?.n || '').toLowerCase()).replace(/^#(\d+)$/, (_, i) => _t(bewonerNaam(i))).replace(/^\$(\d+)$/, (_, i) => _t(WAAR[i]?.[0] || ''));
export const vul = (z) => _t(z[0], ...z.slice(1).map(waarde));
export function maakGesprek(X) {
  const { h, hud, spel, zeg, klank, vinger } = X, naam = h('span', { class: 'wn-gnaam' }), tekst = h('p', { class: 'wn-gtekst', 'aria-live': 'polite' }), pijl = h('i', { class: 'wn-gpijl', 'aria-hidden': 'true' }), keus = h('div', { class: 'wn-gkeus', role: 'group', 'aria-label': _t('Jouw antwoord') }), balk = h('div', { class: 'wn-gesprek', role: 'dialog', 'aria-label': _t('Praatje'), hidden: true }, keus, h('div', { class: 'wn-gbalk', onclick: () => alles() }, naam, tekst, pijl)); hud.after(balk); let wie = 0, klok = 0, rest = null, wacht = 0, kies = 0;
  function bericht(m) { if (m.uit) { dicht(m.open); return; } if (!wie) { wie = m.id; document.documentElement.classList.add('praat'); balk.hidden = false; X.begin?.(); } wie = m.id; if (spel.ges?.id !== m.id) spel.gesprek(m.id); const v = spel.volk.find((q) => q.id === m.id); naam.textContent = _t(bewonerNaam(m.id)); balk.style.setProperty('--kl', v?.trui || '#ff8a3d'); schrijf(vul(m.z), m.o); }
  /* letter voor letter. Alle letters staan er al, onzichtbaar: zo verspringen de woorden niet naar een andere regel */
  function schrijf(t, o) { clearInterval(klok); clearTimeout(wacht); keus.replaceChildren(); const l = Array.from(t), op = h('span', {}), nog = h('span', { class: 'nog', 'aria-hidden': 'true', text: t }); let n = 0; tekst.replaceChildren(op, nog); pijl.hidden = true; rest = { o, t }; spel.praatNu = true; if (spel.stil) { alles(); return; } klok = setInterval(() => { const c = l[n++]; op.textContent = l.slice(0, n).join(''); nog.textContent = l.slice(n).join(''); if (/[\p{L}\p{N}]/u.test(c || '') && n % 2) klank.brabbel(c, STEM[wie] || 1); spel.praatNu = /\S/.test(c || ''); if (n >= l.length) alles(); }, 30); }
  function alles() { if (!rest) return; clearInterval(klok); const { o, t } = rest; rest = null; spel.praatNu = false; tekst.textContent = t; keus.replaceChildren(...o.map((q, i) => h('button', { type: 'button', onclick: () => doe(i) }, vinger ? null : h('kbd', { text: i + 1 }), h('span', { text: vul(q) })))); zet(0); if (!vinger) keus.firstChild?.focus({ preventScroll: true }); }
  const zet = (i) => { const l = [...keus.children]; if (!l.length) return; kies = (i + l.length) % l.length; l.forEach((b, j) => b.classList.toggle('kies', j === kies && !vinger)); if (!vinger) l[kies].focus({ preventScroll: true }); };
  function doe(i) { const b = keus.children[i]; if (!b || b.disabled) return; klank.klik(); [...keus.children].forEach((q, j) => { q.disabled = true; q.classList.toggle('gekozen', j === i); }); zeg({ t: 'ant', o: i }); wacht = setTimeout(() => dicht(), 6000); }
  function dicht(open) { if (!wie) return; wie = 0; rest = null; clearInterval(klok); clearTimeout(wacht); spel.praatNu = false; balk.hidden = true; document.documentElement.classList.remove('praat'); if (spel.ges) spel.gesprek(0); X.klaar?.(open); }
  addEventListener('keydown', (e) => { if (!wie || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, n = +k; if (rest) { if (['e', 'E', 'Enter', ' ', 'Escape'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) alles(); } return; } if (n >= 1 && n <= keus.children.length) doe(n - 1); else if (/^(ArrowUp|ArrowLeft|w|W)$/.test(k)) zet(kies - 1); else if (/^(ArrowDown|ArrowRight|s|S|Tab)$/.test(k)) zet(kies + (k === 'Tab' && e.shiftKey ? -1 : 1)); else if (/^(e|E|Enter| )$/.test(k)) { if (!e.repeat) doe(kies); } else if (k === 'Escape') doe(keus.children.length - 1); else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  return { bericht, get aan() { return !!wie; }, dicht };
}
