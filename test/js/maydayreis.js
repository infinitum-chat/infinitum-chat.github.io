/* Mayday Madness: de reis over de kaart. Waar elke plek ligt, hoe de route ertussen loopt, hoe lang hij duurt en waar je dan overheen vliegt. Alleen rekenen, geen scherm.
   De stukken per route komen van de getekende kaart (games/mayday/kaart/bg-kaart.webp): ligt daar zee, dan vlieg je over zee. Verandert de kaart, dan moet deze lijst mee. */
/* waar het naambordje op de kaart staat */
export const REIS = { polder: [21, 67], stad: [60, 48.5], bergen: [53, 79], eiland: [23, 23], sneeuw: [81, 23], woestijn: [84, 87.5] };
// waar je landt, in procenten van de kaart [links, boven]
export const PLEK = { polder: [25, 60], eiland: [22, 20.5], stad: [57, 35.5], bergen: [50, 69], woestijn: [81, 84], sneeuw: [77, 19] };
const RIJ = Object.keys(PLEK), BOCHT = { 'polder-eiland': .16, 'polder-stad': .12, 'polder-bergen': .14, 'polder-woestijn': -.2, 'polder-sneeuw': .12, 'eiland-stad': -.14, 'eiland-bergen': .1, 'eiland-woestijn': .1, 'eiland-sneeuw': .14, 'stad-bergen': .16, 'stad-woestijn': .2, 'stad-sneeuw': .12, 'bergen-woestijn': .14, 'bergen-sneeuw': .14, 'woestijn-sneeuw': .14 };
// een rondvlucht: je landt waar je vertrok [richting, straal links-rechts, straal boven-onder]
const ROND = { polder: [0, 9, 8], eiland: [-.3, 9, 8], stad: [.6, 8, 7], bergen: [.3, 8, 6], woestijn: [-.5, 7, 6], sneeuw: [-.5, 7, 5] };
/* per route: hoeveel seconden bij een gewone snelheid, en waar welk landschap begint (0 = vertrek, 1 = aankomst) */
const ROUTE = {
  'polder-polder': [180, 'polder:0 groen:.34 polder:.58'],
  'polder-eiland': [255, 'polder:0 groen:.29 zee:.61 eiland:.9'],
  'polder-stad': [255, 'polder:0 groen:.35 stad:.74'],
  'polder-bergen': [180, 'polder:0 heuvel:.42 bergen:.66'],
  'polder-woestijn': [420, 'polder:0 heuvel:.17 bergen:.3 zee:.66 woestijn:.92'],
  'polder-sneeuw': [445, 'polder:0 groen:.21 stad:.47 zee:.66 sneeuw:.89'],
  'eiland-eiland': [180, 'eiland:0 zee:.27 eiland:.91'],
  'eiland-stad': [260, 'eiland:0 zee:.15 stad:.75'],
  'eiland-bergen': [375, 'eiland:0 zee:.09 groen:.3 heuvel:.57 bergen:.81'],
  'eiland-woestijn': [480, 'eiland:0 zee:.07 groen:.29 stad:.4 heuvel:.51 bergen:.61 zee:.72 woestijn:.91'],
  'eiland-sneeuw': [370, 'eiland:0 zee:.2 sneeuw:.84'],
  'stad-stad': [180, 'stad:0 zee:.18 stad:.37'],
  'stad-bergen': [230, 'stad:0 groen:.43 heuvel:.5 bergen:.62'],
  'stad-woestijn': [370, 'stad:0 zee:.4 woestijn:.82'],
  'stad-sneeuw': [175, 'stad:0 zee:.23 sneeuw:.71'],
  'bergen-bergen': [180, 'bergen:0'],
  'bergen-woestijn': [235, 'bergen:0 zee:.56 woestijn:.82'],
  'bergen-sneeuw': [385, 'bergen:0 heuvel:.2 stad:.3 zee:.69 sneeuw:.88'],
  'woestijn-woestijn': [180, 'woestijn:0'],
  'woestijn-sneeuw': [440, 'woestijn:0 zee:.14 sneeuw:.89'],
  'sneeuw-sneeuw': [180, 'sneeuw:0']
};
const om = (a, b) => RIJ.indexOf(a) > RIJ.indexOf(b), ken = (a) => (PLEK[a] ? a : 'polder'), L = {};
/* de stukken landschap van a naar b: [[soort, waar het begint]] */
export function stroken(a, b) { a = ken(a); b = ken(b); const k = a + '-' + b; if (L[k]) return L[k]; const l = ROUTE[om(a, b) ? b + '-' + a : k][1].split(' ').map((x) => x.split(':')).map(([n, t]) => [n, +t]); return (L[k] = om(a, b) ? l.map(([n], i) => [n, Math.round((1 - (l[i + 1]?.[1] ?? 1)) * 100) / 100]).reverse() : l); }
/* hoe lang je erover doet. v = een vliegtuig uit VLIEG: een snel vliegtuig is er iets eerder */
export const duur = (a, b, v) => { a = ken(a); b = ken(b); return Math.round(ROUTE[om(a, b) ? b + '-' + a : a + '-' + b][0] * Math.max(.88, Math.min(1.1, Math.sqrt(230 / (v?.vc || 230))))); };
/* het punt op de kaart: t = 0 bij het vertrek, 1 bij de aankomst */
export function punt(a, b, t) {
  a = ken(a); b = ken(b); const [x0, y0] = PLEK[a]; if (a === b) { const [h, rx, ry] = ROND[a], w = t * 2 * Math.PI, q = h + Math.PI + w; return [x0 + rx * Math.cos(h) + rx * Math.cos(q), y0 + ry * Math.sin(h) + ry * Math.sin(q)]; }
  if (om(a, b)) return punt(b, a, 1 - t); const [x1, y1] = PLEK[b], q = BOCHT[a + '-' + b], mx = (x0 + x1) / 2 + (y1 - y0) * q, my = (y0 + y1) / 2 - (x1 - x0) * q, u = 1 - t; return [u * u * x0 + 2 * t * u * mx + t * t * x1, u * u * y0 + 2 * t * u * my + t * t * y1];
}
/* de route als lijn voor een svg van 100 bij 100 */
export const pad = (a, b) => 'M' + Array.from({ length: 33 }, (_, i) => punt(a, b, i / 32).map((n) => Math.round(n * 10) / 10).join(' ')).join('L');
