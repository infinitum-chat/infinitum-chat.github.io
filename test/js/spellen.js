import { _t } from './i18n.js?v=1.0.131';
import { beeldOk, plaat, tafereel, titel } from './maydaykaart.js?v=1.0.1';
/* Games: de lijst met games van Infinitum zelf en de pagina erbij (pb390).
   Een nieuwe game: hier een regel in EIGEN (naam, tekst, klasse met de kleuren in styles.css, tekening) en op de server een regel in lib/spellen390.js.
   Bovenaan staan hooguit drie games: gekozen in Admin, het meest gespeeld door iedereen, en wat je zelf het laatst speelde. Is dat dezelfde game, dan staat hij er één keer.
   Zolang er maar één game is, zie je alleen die, zonder labels. De lijst "Alle games" komt er pas onder als er meer games zijn dan er bovenaan passen. */
const blokken = (l) => l.map((x) => ({ t: x })), beeld = (l, m = 'tag', v = 1) => l.map((x) => ({ s: 'games/' + m + '/' + x + '.svg?v=' + v }));
const stuk = (h, a) => (a?.s ? h('i', {}, h('img', { src: a.s, alt: '', draggable: false })) : h('i', { text: a?.t ?? a }));
/* de instellingen per game uit Admin -> Games (pb415); een oudere server stuurt niets */
let INST = { mayday: { beeld: 'polder' } };
export const zetInst = (o) => { INST = { mayday: { beeld: beeldOk(o?.mayday?.beeld) } }; }, inst = () => INST;
/* Tag: de baan Daken van de stad met vier poppetjes uit het spel; de eerste is de tikker */
const daken = (h) => h('span', { class: 'tg-sc' }, h('img', { src: 'games/tag/kaart/daken.webp?v=1', alt: '', draggable: false }), ...beeld(['kaart/haai', 'kaart/donut', 'kaart/eend', 'kaart/cactus']).map((a) => stuk(h, a)));
export const EIGEN = {
  quiz: { naam: () => _t('Quiz'), tekst: () => _t('Maak een quiz en speel hem samen. Meedoen kan met een code, ook zonder account.'), kl: 'gm-quiz', art: blokken(['A', 'B', 'C', 'D', '?', '♪']), ic: ['A', 'B', 'C', 'D'] },
  tag: { naam: () => _t('Tag'), tekst: () => _t('Ren, spring en blijf uit de buurt van de tikker. Met 2 tot 8 spelers.'), kl: 'gm-tag', art: [daken], ic: beeld(['pop1']) },
  mayday: { naam: () => _t('Mayday Madness'), tekst: () => _t('Vlieg, los onderweg elk probleem op en land veilig. Alleen of met hooguit 4 spelers.'), kl: 'gm-mayday', kl2: () => 'mm-' + INST.mayday.beeld, titel: (h) => titel(h, INST.mayday.beeld), art: [(h, groot) => tafereel(h, INST.mayday.beeld, groot ? 'groot' : 'dichtbij')], get ic() { return [{ s: plaat(INST.mayday.beeld, 'ic') }]; } },
  wobbly: { naam: () => 'Wobbly Neighbours', tekst: () => _t('Begin met een kartonnen doos en ontdek een scheve buurt waar alles een beetje wiebelt.'), kl: 'gm-wobbly', titel: (h) => h('span', { class: 'wb-ti' }, 'Wobbly ', h('em', { text: 'Neighbours' })), art: [(h) => h('img', { class: 'wb-art', src: 'games/wobbly/kaart.webp?v=1', alt: '', draggable: false })], ic: [{ s: 'games/wobbly/ic.webp?v=1' }] }
};
/* de server kent Wobbly Neighbours nog niet: wie Mayday Madness mag zien, ziet deze ook */
const metNieuw = (l) => (l.includes('mayday') && !l.includes('wobbly') ? [...l, 'wobbly'] : l);
const isEigen = (k) => typeof k === 'string' && k.startsWith('inf:');
export const eigenVan = (k) => (isEigen(k) && Object.prototype.hasOwnProperty.call(EIGEN, k.slice(4)) ? EIGEN[k.slice(4)] : null);
export { isEigen };
/* het kleine icoon, voor een status of een rijtje */
export const eigenIc = (h, x, cls = '') => h('span', { class: 'gam-ic eigen ' + cls, 'aria-hidden': 'true' }, h('span', { class: 'gm-ei ' + x.kl }, ...x.ic.map((t) => stuk(h, t))));

export function createPagina(X) {
  const { h } = X; let el = null, sig = '', mag = ['quiz'], licht = {}, loopt = [], zij = null;
  function kaart(id, groot, labels = []) {
    const x = EIGEN[id], b = h('button', { class: 'gm-tg ' + x.kl + (x.kl2 ? ' ' + x.kl2() : '') + (groot ? ' groot' : ''), type: 'button', onclick: () => X.speel(id) },
      h('span', { class: 'gm-art', 'aria-hidden': 'true' }, ...x.art.map((a) => (typeof a === 'function' ? a(h, groot) : stuk(h, a)))),
      h('span', { class: 'gm-tx' }, labels.length ? h('span', { class: 'gm-lb' }, ...labels.map((t) => h('i', { text: t }))) : null, h('b', {}, x.titel ? x.titel(h) : x.naam()), h('small', { text: x.tekst() }), x.van ? h('small', { class: 'gm-van', text: _t('van {0}', x.van) }) : null), h('span', { class: 'gm-go', text: _t('Spelen') }));
    // de tekening schuift een klein stukje mee met de muis
    b.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = b.getBoundingClientRect(); b.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(2)); b.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(2)); });
    b.addEventListener('pointerleave', () => { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); }); return b;
  }
  const lijst = () => Object.keys(EIGEN).filter((id) => mag.includes(id));   // de server zegt welke games jij ziet (pb394); een oudere server kent alleen de quiz
  function uitgelicht() {
    const ids = lijst(), m = new Map(), zet = (id, t) => { if (ids.includes(id)) m.set(id, [...(m.get(id) || []), t]); };
    zet(licht.kies, _t('Uitgelicht')); zet(licht.top, _t('Meest gespeeld')); zet(licht.mijn, _t('Laatst gespeeld')); if (!m.size) m.set(ids[0], []); return [...m];
  }
  function verder() {
    return loopt.map((g) => { const x = EIGEN[g.spel]; if (!x) return null; return h('div', { class: 'gm-ve' }, eigenIc(h, x), h('span', { class: 'gm-tx' }, h('b', { text: g.t || x.naam() }), h('small', { text: g.host ? _t('Loopt nog, jij bent de host') : _t('Loopt nog, je doet mee') })), h('button', { class: 'glow sm', type: 'button', text: _t('Verder spelen'), onclick: () => X.verder(g) })); }).filter(Boolean);
  }
  function vrienden() {
    if (!zij?.isConnected) return; const l = X.bezig(), k = l.map((x) => [x.u, x.n, x.g.k, x.g.n, x.g.s].join('~')).join('|'); if (zij.dataset.k === k) return; zij.dataset.k = k; zij.hidden = !l.length;
    zij.replaceChildren(h('h2', { text: _t('Vrienden spelen nu') }), ...l.slice(0, 8).map((x) => h('button', { class: 'frp-now', type: 'button', title: _t('Profiel van {0}', x.n), onclick: () => X.openProfile(x.u) }, h('span', { class: 'frp-now-h' }, X.dotted(x.u, x.n, 30), h('b', { text: x.n })), h('div', { class: 'frp-do' }, X.games().icon(x.g), h('span', { class: 'item-text' }, h('b', { text: x.g.n }), h('small', {}, x.g.s ? X.games().clock(x.g.s) : _t('Speelt nu')))))));
  }
  function vul() {
    const k = JSON.stringify([licht, loopt, mag, INST]); if (!el || k === sig) return; sig = k; const [[groot, gl], ...rest] = uitgelicht(), ids = lijst(), meer = ids.length > 1, v = verder(), lb = Object.fromEntries(rest);   // altijd één grote bovenaan, met alle games eronder
    el.replaceChildren(h('h1', { text: _t('Games') }), ...v, h('div', { class: 'gm-top' }, kaart(groot, true, meer ? gl : [])), ...(meer ? [h('h2', { text: _t('Alle games') }), h('div', { class: 'gm-l' }, ...ids.map((id) => kaart(id, false, lb[id])))] : []));
  }
  return {
    maak(l, lp) { licht = l || {}; loopt = lp || []; sig = ''; el = h('div', { class: 'gm-hf' }); zij = h('aside', { class: 'gm-zij', hidden: true }); vul(); const p = h('div', { class: 'pane gm' }, h('div', { class: 'gm-in' }, h('div', { class: 'gm-r' }, el, zij))); queueMicrotask(vrienden); return p; },
    spellen(l) { mag = Array.isArray(l) ? metNieuw(l) : ['quiz']; if (el?.isConnected) vul(); }, nieuw(l, lp) { if (l) licht = l; if (lp) loopt = lp; if (el?.isConnected) vul(); }, vrienden, staat: () => !!el?.isConnected
  };
}
