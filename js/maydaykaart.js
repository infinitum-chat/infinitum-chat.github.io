/* pb415: de getekende plaat van Mayday Madness, voor de Games-pagina, uitnodigingen, Admin en de voorkant van het spel. Er zijn er twee; welke iedereen ziet, staat in Admin -> Games -> Mayday Madness.
   De plaat is 1600 x 640 en bestaat uit lagen (games/mayday/kaart/), zodat de propeller draait en het vliegtuig schudt. Per laag: links, boven en breedte in procenten van de plaat, en de maat van het bestand. */
const M = {
  polder: { rook: [74.8, 0, 25.2, 504, 241], koffer: [82.6, 43, 7.5, 150, 134], vlieger: [50.9, 13.5, 45.55, 911, 624], prop: [46.75, 6.75, 14, 280, 611], titel: [735, 317] },
  zee: { rook: [72, 0, 19.55, 391, 330], vlieger: [46.95, 19.25, 47.85, 957, 561], prop: [42.05, 17.38, 22.65, 453, 646], titel: [704, 346] }
};
export const beeldOk = (x) => (Object.prototype.hasOwnProperty.call(M, x) ? x : 'polder');
export const plaat = (nm, laag) => new URL('../games/mayday/kaart/' + beeldOk(nm) + '-' + laag + '.webp?v=1', import.meta.url).href;
/* --W breedte van de plaat, --fx en --fy het punt dat in het midden van het vak komt; de plaat vult het vak altijd helemaal */
const CSS = `.mm-sc { --W: max(100cqw, 250cqh); --fx: .5; --fy: .5; position: absolute; width: var(--W); aspect-ratio: 2.5; left: clamp(100cqw - var(--W), 50cqw - var(--W) * var(--fx), 0px); top: clamp(100cqh - var(--W) * .4, 50cqh - var(--W) * .4 * var(--fy), 0px); display: block; pointer-events: none; }
.mm-sc.dichtbij { --W: max(308cqw, 250cqh); --fx: .694; --fy: .31; } .mm-sc.zee.dichtbij { --fx: .655; }
.mm-sc.los { --W: min(99cqw, 158cqh); left: auto; right: calc(var(--W) * -.06); top: 5.5cqh; } @container (max-aspect-ratio: 1/1) { .mm-sc.los { --W: min(252cqw, 135cqh); right: auto; left: calc(50cqw - var(--W) * .72); top: 16.5cqh; } }
.mm-sc img, .mm-sc span { position: absolute; display: block; margin: 0; max-width: none; } .mm-sc img { height: auto; } .mm-sc:not(.los) > img:first-child { inset: 0; width: 100%; height: 100%; }
.mm-sc-v { inset: 0; transform: translate(calc(var(--mx, 0) * 7px), calc(var(--my, 0) * 5px)); transition: transform .25s ease-out; } .mm-sc-s { inset: 0; transform-origin: 66% 45%; animation: mm-sc-s 3.4s ease-in-out infinite; }
.mm-sc-p { background-size: 600% 100%; animation: mm-sc-p .5s steps(6) infinite; } .mm-sc-r { transform-origin: 100% 0; animation: mm-sc-r 1.9s ease-in-out infinite alternate; } .mm-sc-k { animation: mm-sc-k 2.3s ease-in-out infinite alternate; }
@keyframes mm-sc-p { to { background-position: 120% 0; } } @keyframes mm-sc-r { from { transform: scale(1); } to { transform: scale(1.045, 1.07); } } @keyframes mm-sc-k { from { transform: translateY(-9%) rotate(-7deg); } to { transform: translateY(9%) rotate(8deg); } }
@keyframes mm-sc-s { 0%, 100% { transform: translate(0, 0) rotate(0); } 22% { transform: translate(.15%, -.9%) rotate(.8deg); } 48% { transform: translate(-.1%, .7%) rotate(-.7deg); } 56% { transform: translate(.2%, .3%) rotate(.2deg); } 60% { transform: translate(-.2%, .8%) rotate(-.6deg); } 64% { transform: translate(.2%, .2%) rotate(.3deg); } 80% { transform: translate(0, -.6%) rotate(.6deg); } }
@media (prefers-reduced-motion: reduce) { .mm-sc * { animation: none !important; transition: none !important; } } html[data-perf="1"] .mm-sc * { animation: none; }`;
let st = null;
export function tafereel(h, nm, cls = '') {
  if (!st) { st = document.createElement('style'); st.textContent = CSS; document.head.append(st); }
  nm = beeldOk(nm); const m = M[nm], pl = ([x, y, b]) => `left:${x}%;top:${y}%;width:${b}%`, im = (k, c) => (m[k] ? h('img', { class: c, src: plaat(nm, k), alt: '', width: m[k][3], height: m[k][4], style: pl(m[k]), draggable: false }) : null), p = m.prop;
  return h('span', { class: 'mm-sc ' + nm + ' ' + cls, 'aria-hidden': 'true' }, /\blos\b/.test(cls) ? null : h('img', { src: plaat(nm, 'lucht'), alt: '', draggable: false }), im('rook', 'mm-sc-r'), im('koffer', 'mm-sc-k'),
    h('span', { class: 'mm-sc-v' }, h('span', { class: 'mm-sc-s' }, im('vlieger', ''), h('span', { class: 'mm-sc-p', style: `${pl(p)};aspect-ratio:${p[3]}/${p[4]};background-image:url("${plaat(nm, 'prop')}")` }))));
}
export const titel = (h, nm) => { const t = M[beeldOk(nm)].titel; return h('img', { class: 'mm-ti', src: plaat(nm, 'titel'), alt: 'Mayday Madness', width: t[0], height: t[1], draggable: false }); };
