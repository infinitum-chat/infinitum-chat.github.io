/* Wobbly Neighbours: binnen bij de gebouwen en bij de bewoners thuis. Alleen gegevens: muren, vloeren en wat er staat. De server en de browser gebruiken dit allebei. */
import { O, teken, kamerWereld, meubelDing, MEUBEL } from './wobblyhuis.js?v=1.0.1';
const ding = (t, x, y, o) => ({ t, x: O + x, y: O + y, ...o });
/* een plek van letters en meubels, met losse dingen erbij */
function plek(id, n, S, l, extra = []) { const w = kamerWereld(S, l, { id, n }); w.dingen.push(...extra); return w; }

/* ---------- het ziekenhuis: wachtkamer met balie, een zaal met vier bedden, een behandelkamer en een kamer met het röntgenapparaat ---------- */
const ZS = { b: 16, d: 11, deur: 3 }, ZK = '#dcefe9';
export const BEDDEN = [.6, 3, 5.4, 7.8].map((x) => ({ x: O + x, y: O + .14 }));
/* naast je bed staan */
export const naastBed = (i) => ({ x: BEDDEN[i].x + .65, y: BEDDEN[i].y + 2.85 });
export function ziekenhuis() {
  const l = teken(ZS, [[0, 0, 9, 4, 'k'], [0, 5, 9, 10, 'l'], [10, 0, 15, 5, 'm'], [10, 6, 15, 10, 'n']], [['n', 0, 5, 7, 'm'], ['n', 4, 5, 2, 'r'], ['n', 7, 5, 1, 'd'], ['n', 8, 5, 2, 'm'], ['w', 10, 0, 11, 'm'], ['w', 10, 3, 1, 'd'], ['w', 10, 8, 1, 'd'], ['n', 10, 6, 6, 'm'], ['n', 13, 6, 1, 'd'], ['n', 14, 6, 2, 'r'], ['n', 2, 0, 1, 'r'], ['n', 7, 0, 1, 'r'], ['w', 0, 2, 2, 'r'], ['w', 0, 8, 2, 'r']], ZK);
  const D = BEDDEN.map((q, i) => ({ t: 'bed', x: q.x, y: q.y, v: i })), zet = (...a) => D.push(ding(...a)); for (const x of [2.4, 4.8, 7.2]) zet('scherm', x, .14, { v: x > 4 && x < 6 ? 1 : 0 });
  zet('infuus', 2.15, .55); zet('monitor', 7.02, .5); zet('infuus', 9.4, .6); zet('zwand', .95, .03, { b: .6, d: .05, v: 1 }); zet('zwand', 3.35, .03, { b: .6, d: .05, v: 2 }); zet('zwand', 5.75, .03, { b: .6, d: .05, v: 3 }); zet('zwand', 8.15, .03, { b: .6, d: .05, v: 4 }); zet('medkar', .2, 3.7, { b: .9, d: .6 }); zet('zwand', .03, .6, { b: .05, d: 1.1, v: 'E' });
  zet('balie', .5, 6.35, { b: 3.3, d: .8 }); zet('kast', .12, 5.2, { b: .55, d: 1 }); zet('stoelrij', .15, 7.7, { b: .7, d: 2.7 }); zet('stoelrij', 9.1, 9, { b: .7, d: 1.8 }); zet('stoelrij', 6, 10.15, { b: 2.7, d: .7 }); zet('eettafel', 7.9, 8.9, { kaal: 1 }); zet('waterk', 9.2, 5.25); zet('plant', 4.45, 5.5); zet('plant', .5, 10.6); zet('plant', 9.55, 8.35); zet('weeg', 5.3, 5.2);
  zet('behandel', 12.4, 1.3); zet('lampop', 13.9, 1.1); zet('monitor', 11.9, 1.3); zet('kast', 10.35, .14, { b: 2.3, d: .6 }); zet('medkar', 14.5, .3, { b: 1, d: .6 }); zet('kruk', 11.6, 3.1); zet('brancard', 14.5, 3, {}); zet('zwand', 13, .03, { b: 1.3, d: .05, v: 'R' });
  zet('rontgen', 13.9, 6.9); zet('scherm', 12.3, 9.4, { v: 1 }); zet('rolstoel', 10.5, 9.7); zet('behandel', 11.5, 6.35, { om: 1, b: 1.05, d: 1.9 }); zet('plant', 15.5, 10.5);
  return plek('zieken', 'Ziekenhuis De Pleister', ZS, l, D);
}

/* ---------- de Snuffelschuur van Ringo Wasbeer ---------- */
const WS = { b: 10, d: 8, deur: 2 };
export function rommel() {
  const s = [['boeken', 0, 0, 0, 1], ['koel', 3, 0, 0, 2], ['radio', 5, 0, 0, 1], ['tv', 0, 3, 3, 1], ['flamingo', 0, 7, 0, 1], ['kabouter', 0, 10, 0, 0], ['pion', 1, 10, 0, 0], ['stoel', 0, 12, 1, 2], ['lamp', 19, 0, 0, 0], ['boeken', 15, 0, 0, 0], ['kist', 18, 9, 1, 1], ['palm', 18, 13, 0, 1], ['poef', 15, 13, 0, 3], ['schild', 8, 0, 0, 0], ['klok', 11, 0, 0, 2], ['spiegel', 13, 0, 0, 0], ['loper', 6, 9, 0, 0]].map((q, i) => [i + 1, ...q]);
  const l = teken(WS, [[0, 0, 9, 7, 'o']], [['n', 8, 0, 1, 'm'], ['w', 0, 6, 1, 'r']], '#dcb787', s), w = plek('rommel', 'De Snuffelschuur', WS, l, [ding('kratbalie', 3.6, 3.1, { b: 4.2, d: .85 }), ding('stapel', 8.4, 2.6, { v: 0 }), ding('stapel', .25, 5.1, { v: 1, b: 1, d: .8 })]); return w;
}

/* ---------- bij de bewoners thuis ----------
   d = de deur buiten, naam = wat er bij de bel staat, v = vloer, k = muren, r = ramen, s = spullen [soort, x, y, kwartslagen, kleur] in halve vakjes, p = waar de bewoner staat */
const HS = { b: 7, d: 6, deur: 2 };
export const THUIS = {
  1: { h: ['rij', 49, 25.5], nr: 8, d: [52.9, 34.05], v: 'i', k: 1, r: [[5, 1]], s: [['bed1', 0, 0, 0, 4], ['bureau', 3, 0, 0, 0], ['stoel', 4, 1, 2, 0], ['boeken', 7, 0, 0, 2], ['vis', 12, 1, 1, 0], ['vis', 12, 4, 1, 1], ['kleed', 5, 4, 0, 4], ['lamp', 0, 5, 0, 2], ['kist', 0, 8, 1, 1], ['bank2', 9, 9, 2, 4], ['klok', 2, 0, 0, 0], ['mat', 4, 9, 0, 0]], p: [3.4, 3] },
  2: { h: ['schuur', 166.6, 126.4], d: [168.1, 129.25], v: 'e', k: 3, r: [[2, 1]], s: [['matras0', 0, 0, 0, 0], ['palm', 3, 0, 0, 0], ['palm', 12, 0, 0, 1], ['plant', 0, 6, 0, 0], ['plant', 0, 7, 0, 1], ['cactus', 1, 7, 0, 0], ['cactus', 13, 4, 0, 2], ['aanrecht', 7, 0, 0, 1], ['rond', 8, 5, 0, 1], ['kruk0', 7, 5, 0, 0], ['kabouter', 0, 9, 0, 0], ['kabouter', 13, 9, 0, 2], ['kleed', 6, 4, 0, 1], ['plant', 13, 11, 0, 2]], p: [3, 3.6] },
  3: { h: ['gracht', 76, 76], m: 1, nr: 17, d: [84.95, 80], v: 'f', k: 4, r: [[4, 1]], s: [['poef', 0, 0, 0, 3], ['poef', 2, 0, 0, 0], ['poef', 0, 2, 0, 2], ['bank3', 6, 0, 0, 3], ['kleed', 6, 4, 0, 3], ['vis', 12, 4, 1, 0], ['spiegel', 2, 0, 0, 1], ['lamp', 13, 0, 0, 3], ['palm', 12, 9, 0, 2], ['loper', 6, 8, 0, 0], ['stoel4', 0, 8, 3, 3]], p: [4, 2.6] },
  4: { h: ['rij', 118, 130], nr: 28, d: [121.9, 138.55], v: 'g', k: 5, r: [[3, 1]], s: [['boeken', 0, 0, 0, 0], ['boeken', 3, 0, 0, 0], ['bureau', 8, 0, 0, 2], ['bed1', 12, 0, 0, 2], ['bad', 0, 4, 1, 2], ['stoel', 9, 1, 2, 2], ['loper', 4, 4, 0, 2], ['klok', 11, 0, 0, 1], ['plant', 13, 5, 0, 1], ['eet', 8, 9, 0, 2]], p: [3.6, 3.2] },
  5: { h: ['rij', 54, 130], nr: 18, d: [55.1, 138.55], v: 'j', k: 2, r: [[1, 1], [5, 1]], s: [['kast', 4, 0, 0, 1], ['piano', 7, 0, 0, 1], ['bed1', 0, 0, 0, 3], ['stoel4', 0, 5, 3, 0], ['salon', 3, 5, 1, 1], ['kleed', 5, 4, 0, 0], ['eet', 9, 5, 0, 1], ['stoel', 9, 4, 0, 1], ['stoel', 12, 4, 0, 1], ['schild', 8, 0, 0, 0], ['plant', 13, 0, 0, 0], ['plant', 13, 11, 0, 1], ['lade', 0, 11, 2, 1]], p: [4, 3.9] },
  6: { h: ['rij', 134, 5], nr: 28, d: [135.1, 13.55], v: 'a', k: 6, r: [[4, 2]], s: [['tv', 0, 0, 0, 0], ['bank3', 0, 5, 2, 1], ['kleed', 1, 2, 0, 1], ['flipper', 11, 0, 1, 0], ['koel', 6, 0, 0, 3], ['fornuis', 8, 0, 0, 1], ['rond', 9, 5, 0, 1], ['kruk', 8, 5, 0, 0], ['kruk', 11, 6, 0, 2], ['palm', 12, 9, 0, 2], ['vlag', 2, 0, 0, 0]], p: [3.5, 3] },
  7: { h: ['gracht', 76, 111], m: 0, nr: 29, d: [84.95, 112], v: 'd', k: 5, r: [[5, 1]], s: [['fornuis', 0, 0, 0, 0], ['fornuis', 2, 0, 0, 1], ['aanrecht', 4, 0, 0, 2], ['koel', 7, 0, 0, 1], ['eet', 2, 4, 0, 0], ['stoel', 2, 3, 0, 0], ['stoel', 5, 6, 2, 0], ['bed1', 12, 0, 0, 0], ['radio', 12, 6, 1, 0], ['plant', 0, 11, 0, 0], ['mat', 4, 9, 0, 2]], p: [4.6, 3.1] },
  8: { h: ['rij', 10, 130], nr: 4, d: [13.9, 138.55], v: 'c', k: 2, r: [[3, 1]], s: [['bed2', 0, 0, 0, 0], ['nacht', 4, 0, 0, 3], ['kast', 8, 0, 0, 3], ['bad', 10, 4, 1, 1], ['was2', 12, 0, 0, 1], ['kleed', 5, 3, 0, 0], ['plant', 0, 5, 0, 1], ['stoel4', 0, 7, 3, 2], ['klok', 5, 0, 0, 0], ['plant', 13, 11, 0, 1]], p: [4, 3] },
  9: { h: ['gracht', 76, 40], m: 1, nr: 7, d: [84.95, 44], v: 'b', k: 7, r: [[6, 1]], s: [['bed2', 0, 0, 0, 2], ['boeken', 5, 0, 0, 1], ['boeken', 8, 0, 0, 1], ['bureau', 11, 4, 1, 1], ['stoel', 10, 5, 1, 1], ['loper', 4, 3, 0, 2], ['bank2', 0, 6, 3, 0], ['lamp', 0, 10, 0, 2], ['schild', 0, 0, 0, 0], ['schild', 2, 0, 0, 3], ['palm', 12, 9, 0, 1]], p: [3.6, 2.9] },
  30: { h: ['garage', 130, 156.5], d: [131.7, 162.05], v: 'h', k: 0, r: [], s: [['matras0', 0, 0, 0, 0], ['krat0', 2, 0, 0, 0], ['kist', 4, 0, 0, 2], ['radio', 6, 0, 0, 0], ['koel', 9, 0, 0, 1], ['pion', 11, 0, 0, 0], ['pion', 12, 0, 0, 0], ['pion', 13, 0, 0, 0], ['flamingo', 12, 3, 0, 0], ['stoel4', 0, 5, 3, 2], ['lamp0', 0, 7, 0, 0], ['kabouter', 13, 8, 0, 1], ['kabouter', 13, 9, 0, 0], ['rond', 7, 5, 0, 0], ['krat0', 12, 10, 0, 0], ['kleed', 5, 4, 0, 2]], p: [2.7, 3.6] }
};
export const thuisId = (w) => { const m = /^b(\d{1,2})$/.exec(w || ''); return m && THUIS[m[1]] ? +m[1] : 0; };
export const thuisPlek = (i) => ({ x: O + THUIS[i].p[0], y: O + THUIS[i].p[1] });
export function thuis(i) { const q = THUIS[i], l = teken(HS, [[0, 0, 6, 5, q.v]], q.r.map(([x, n]) => ['n', x, 0, n, 'r']), q.k, q.s.map((e, j) => [j + 1, ...e])); const w = plek('b' + i, '', HS, l); w.van = i; for (const d of w.dingen) delete d.f; return w; }
export { HS, meubelDing, MEUBEL };
