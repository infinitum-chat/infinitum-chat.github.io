/* Wobbly Neighbours: de huizen die je kunt kopen, de meubels, en de regels voor verbouwen. De server en de browser gebruiken dit allebei, maar alleen de server beslist. Weet niets van tekenen of het netwerk.
   Een plattegrond (plan) is { m: hoeveel vakjes je hebt, f: [verdieping, ...] }. Een verdieping is { v, n, w, k, s }:
     v   één teken per vakje: '.' is buiten, een letter is een soort vloer
     n w de rand aan de bovenkant (n) en linkerkant (w) van elk vakje, in een rooster van een vakje meer: '.' niks, 'm' muur, 'd' deur, 'r' raam. Buitenmuren komen vanzelf; daar kan alleen een raam in
     k   de kleur van de muren
     s   wat er staat: [nummer, soort, x, y, kwartslagen, kleur], met x en y in halve vakjes */
/* een verdieping tekenen met letters: vl = [[x0, y0, x1, y1, vloer], ...] (tot en met), muren = [['n' of 'w', x, y, hoe lang, 'm' 'r' of 'd'], ...] */
export function teken(S, vl, muren, k, s = []) { const v = Array(S.b * S.d).fill('.'), N = (S.b + 1) * (S.d + 1), r = { n: Array(N).fill('.'), w: Array(N).fill('.') }; for (const [x0, y0, x1, y1, t] of vl) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) v[y * S.b + x] = t; for (const [as, x, y, n, t] of muren) for (let i = 0; i < n; i++) r[as][(as === 'n' ? y : y + i) * (S.b + 1) + (as === 'n' ? x + i : x)] = t; return { v: v.join(''), n: r.n.join(''), w: r.w.join(''), k, s }; }
export const PER_VAK = 15, TERUG_DEEL = .8, OUD_DEEL = .5, MAAND = 30 * 24 * 3600e3, GENADE = 7 * 24 * 3600e3, MAX_MAAND = 3, HUISGENOTEN = 4, MAX_VRAAG = 1e6, PER_LAAG = 80, IN_OPSLAG = 300;
/* soort huis: prijs, kosten per maand, hoe groot het hooguit kan worden (b x d), het vakje van de voordeur (altijd in de onderste rij) en van de trap (2 bij 2) */
export const SOORTEN = {
  flat: { n: 'Appartement', prijs: 400, maand: 8, b: 9, d: 8, deur: 3, l: [[1, 2, 6, 7]], v: 'g', ram: [[[3, 2], [5, 2]], [[1, 4]]] },
  rij: { n: 'Rijtjeshuis', prijs: 1200, maand: 24, b: 10, d: 9, deur: 2, trap: [6, 2], l: [[1, 2, 7, 8], [1, 2, 7, 7]], v: 'a', ram: [[[2, 2], [4, 2]], [[1, 5]]] },
  boot: { n: 'Woonboot', prijs: 1800, maand: 36, b: 14, d: 6, deur: 6, l: [[1, 1, 11, 5]], v: 'b', ram: [[[2, 1], [5, 1], [9, 1]], [[1, 3]]] },
  gracht: { n: 'Grachtenhuis', prijs: 3000, maand: 60, b: 9, d: 13, deur: 2, trap: [5, 3], l: [[1, 3, 6, 12], [1, 3, 6, 10]], v: 'b', ram: [[[2, 3], [4, 3]], [[1, 6], [1, 9]]] },
  vrij: { n: 'Vrijstaand huis', prijs: 5000, maand: 100, b: 14, d: 12, deur: 4, trap: [10, 2], l: [[2, 2, 11, 11], [2, 2, 11, 9]], v: 'a', ram: [[[3, 2], [6, 2], [8, 2]], [[2, 5], [2, 8]]] }
};
/* waar ze staan. h = het huis in de buurt (linkerbovenhoek), x en y = waar je voor de deur staat, b = waar het bord staat */
export const HUIZEN = (() => {
  const l = [], bij = (t, adres, h, x, y, b, o) => l.push({ id: l.length + 1, t, adres, h, x, y, b, ...o });
  for (const [g, y] of [27, 43].entries()) for (const p of [0, 1]) for (let i = 0; i < 4; i++) bij('flat', 'De Hoge Wiebel ' + (g * 8 + p * 4 + i + 1), [167, y], 178.45 + p * 12.8, y + 7.55, [179.85 + p * 12.8, y + 7.3], { p: g * 2 + p, etage: i });
  for (const [x, yv, r, s, nr] of [[44, 13, 0, 'Noorderdijk', 6], [64, 13, 0, 'Noorderdijk', 14], [124, 13, 0, 'Noorderdijk', 24], [144, 13, 0, 'Noorderdijk', 32], [39, 33.5, 1, 'Scheefstraat', 4], [59, 33.5, 1, 'Scheefstraat', 12], [44, 51, 0, 'Wipstraat', 6], [64, 51, 0, 'Wipstraat', 14], [10, 34, 1, 'Kuierpad', 4], [15, 50.5, 0, 'Kuierpad', 14], [10, 78, 1, 'Molenpad', 4], [15, 94, 0, 'Molenpad', 14], [44, 138, 0, 'Spoorlaan', 14], [64, 138, 0, 'Spoorlaan', 22], [123, 138, 0, 'Spoorlaan', 30], [138, 138, 1, 'Spoorlaan', 36]]) { const d = x + (r ? 3.9 : 1.1); bij('rij', s + ' ' + nr, [x, yv - 8], d, yv + .55, [d + (r ? -1.05 : 1.05), yv + .5], { nr }); }
  [[28, 1], [70, 2], [99, 3], [131, 4], [178, 5]].forEach(([y, n]) => bij('boot', 'Wiebelgracht, ligplaats ' + n, [92.6, y], 91.6, y + 4.3, [91.55, y + 5.3]));
  for (const [y, m, nr] of [[30, 1, 3], [45, 0, 9], [71, 1, 15], [86, 0, 21], [106, 0, 27], [136, 0, 37]]) bij('gracht', 'Wiebelgracht ' + nr, [76, y], 84.95, y + (m ? 4 : 1), [84.5, y + (m ? 2.9 : 2.1)], { m });
  [[168, 70], [182, 70], [168, 88], [182, 88], [168, 105], [182, 105]].forEach(([x, y], i) => bij('vrij', 'Tuinlaan ' + (i + 1), [x, y], x + 2.4, y + 8.6, [x + 3.8, y + 8.6]));
  return l;
})();
export const huisVan = (id) => HUIZEN[id - 1] || null, soortVan = (id) => SOORTEN[huisVan(id)?.t];
export const TE_LOOP = 2.4, huisId = (w) => { const m = /^h(\d{1,2})\.([01])$/.exec(w || ''); return m && huisVan(+m[1]) ? [+m[1], +m[2]] : null; };
/* soorten vloer en kleuren van de muren */
export const VLOER = { a: 'Planken', b: 'Donker hout', c: 'Witte tegels', d: 'Schaakbord', e: 'Groen tapijt', f: 'Rood tapijt', g: 'Zeil', h: 'Beton', i: 'Blauw tapijt', j: 'Visgraat' };
export const MUUR = ['#f3e6cf', '#cfe3ef', '#f4cdb8', '#cfe3c0', '#e2d3ee', '#f6e29a', '#f7f3ea', '#8fb3ad', '#d98f7c', '#6f7fa6'];

/* ---------- meubels ----------
   n naam, c vakje in de winkel, p prijs, b en d in halve vakjes, h hoogte, k kleuren.
   f = wat je ermee kunt (bed, kast, kist), plat = een kleed (je loopt eroverheen), wand = hangt aan een buitenmuur, gr = krijg je gratis bij je eerste huis en staat dus niet in de winkel */
const HOUT = ['#b9804e', '#7a5138', '#e3c79a', '#f4f0e6'], STOF = ['#e0653f', '#3f8f8a', '#e9b93a', '#8a6fc0', '#6b7790'];
export const MEUBEL = {
  matras0: { n: 'Oud matras', c: '', p: 0, gr: 1, b: 2, d: 4, h: .45, f: 'bed' }, kist0: { n: 'Oude kist', c: '', p: 0, gr: 1, b: 2, d: 2, h: .75, f: 'kist' }, kruk0: { n: 'Wiebelkruk', c: '', p: 0, gr: 1, b: 1, d: 1, h: .6 }, krat0: { n: 'Krat als tafel', c: '', p: 0, gr: 1, b: 2, d: 2, h: .7 }, lamp0: { n: 'Kaal peertje', c: '', p: 0, gr: 1, b: 1, d: 1, h: 1.9 },
  bed1: { n: 'Eenpersoonsbed', c: 'slaap', p: 60, b: 2, d: 4, h: 1.1, f: 'bed', k: STOF }, bed2: { n: 'Groot bed', c: 'slaap', p: 140, b: 4, d: 4, h: 1.25, f: 'bed', k: STOF }, kast: { n: 'Kledingkast', c: 'slaap', p: 55, b: 3, d: 1, h: 2.1, f: 'kast', k: HOUT }, nacht: { n: 'Nachtkastje', c: 'slaap', p: 12, b: 1, d: 1, h: .7, k: HOUT }, lade: { n: 'Ladekast', c: 'slaap', p: 30, b: 3, d: 1, h: 1.05, k: HOUT },
  bank2: { n: 'Bank voor twee', c: 'zit', p: 60, b: 4, d: 2, h: 1, k: STOF }, bank3: { n: 'Lange bank', c: 'zit', p: 90, b: 6, d: 2, h: 1, k: STOF }, stoel4: { n: 'Luie stoel', c: 'zit', p: 35, b: 2, d: 2, h: 1.1, k: STOF }, stoel: { n: 'Houten stoel', c: 'zit', p: 8, b: 1, d: 1, h: 1.1, k: HOUT }, poef: { n: 'Poef', c: 'zit', p: 12, b: 2, d: 2, h: .5, k: STOF }, kruk: { n: 'Barkruk', c: 'zit', p: 10, b: 1, d: 1, h: .85, k: STOF },
  salon: { n: 'Salontafel', c: 'tafel', p: 25, b: 4, d: 2, h: .5, k: HOUT }, eet: { n: 'Eettafel', c: 'tafel', p: 40, b: 4, d: 2, h: .85, k: HOUT }, rond: { n: 'Ronde tafel', c: 'tafel', p: 30, b: 2, d: 2, h: .85, k: HOUT }, bureau: { n: 'Bureau', c: 'tafel', p: 45, b: 3, d: 1, h: 1.3, k: HOUT }, boeken: { n: 'Boekenkast', c: 'tafel', p: 45, b: 3, d: 1, h: 2.1, k: HOUT }, kist: { n: 'Hutkoffer', c: 'tafel', p: 20, b: 2, d: 1, h: .75, f: 'kist', k: ['#8a5a3c', '#3f6f8a', '#a8452f', '#4f7a5a'] },
  lamp: { n: 'Staande lamp', c: 'sfeer', p: 18, b: 1, d: 1, h: 2, k: STOF }, plant: { n: 'Kamerplant', c: 'sfeer', p: 6, b: 1, d: 1, h: 1, k: ['#d9764a', '#fbf6ea', '#3f7fc4'] }, palm: { n: 'Grote plant', c: 'sfeer', p: 16, b: 2, d: 2, h: 2.1, k: ['#d9764a', '#fbf6ea', '#3f7fc4'] }, cactus: { n: 'Cactus', c: 'sfeer', p: 5, b: 1, d: 1, h: .95, k: ['#d9764a', '#fbf6ea', '#3f7fc4'] }, kleed: { n: 'Rond kleed', c: 'sfeer', p: 14, b: 4, d: 4, h: 0, plat: 1, k: STOF }, loper: { n: 'Groot kleed', c: 'sfeer', p: 22, b: 6, d: 4, h: 0, plat: 1, k: STOF }, mat: { n: 'Deurmat', c: 'sfeer', p: 4, b: 2, d: 1, h: 0, plat: 1, k: ['#a9774a', '#5f7a6a', '#a8452f'] },
  schild: { n: 'Schilderij', c: 'sfeer', p: 12, b: 2, d: 1, h: 2.2, wand: 1, k: ['#e9b93a', '#3f8f8a', '#e0653f', '#8a6fc0'] }, klok: { n: 'Scheve klok', c: 'sfeer', p: 10, b: 1, d: 1, h: 2.2, wand: 1, k: STOF }, spiegel: { n: 'Spiegel', c: 'sfeer', p: 14, b: 2, d: 1, h: 2.3, wand: 1, k: HOUT }, vlag: { n: 'Slinger', c: 'sfeer', p: 9, b: 4, d: 1, h: 2.3, wand: 1, k: ['#e5484d', '#3f9c8a'] },
  aanrecht: { n: 'Aanrecht', c: 'keuken', p: 40, b: 3, d: 1, h: 1.35, k: ['#f4f0e6', '#8fb3ad', '#d98f7c', '#6b7790'] }, fornuis: { n: 'Fornuis', c: 'keuken', p: 45, b: 2, d: 1, h: 1.1, k: ['#f4f0e6', '#4b5060'] }, koel: { n: 'Koelkast', c: 'keuken', p: 50, b: 2, d: 1, h: 2, k: ['#f4f0e6', '#e0653f', '#8fb3ad', '#e9b93a'] }, was: { n: 'Wasmachine', c: 'keuken', p: 35, b: 2, d: 1, h: 1, k: ['#f4f0e6', '#8fb3ad'] }, bad: { n: 'Badkuip', c: 'keuken', p: 70, b: 4, d: 2, h: .8, k: ['#fbf9f2', '#f0b9c8', '#a9d3d8'] }, wc: { n: 'Wc', c: 'keuken', p: 25, b: 1, d: 2, h: 1.15, k: ['#fbf9f2', '#f0b9c8', '#a9d3d8'] }, was2: { n: 'Wastafel', c: 'keuken', p: 22, b: 2, d: 1, h: 1, k: ['#fbf9f2', '#f0b9c8', '#a9d3d8'] },
  tv: { n: 'Televisie', c: 'leuk', p: 65, b: 3, d: 1, h: 1.6, k: HOUT }, radio: { n: 'Platenspeler', c: 'leuk', p: 30, b: 2, d: 1, h: 1, k: HOUT }, piano: { n: 'Piano', c: 'leuk', p: 150, b: 4, d: 1, h: 1.5, k: ['#3c3340', '#7a5138', '#f4f0e6'] }, vis: { n: 'Aquarium', c: 'leuk', p: 48, b: 2, d: 1, h: 1.35, k: HOUT }, flipper: { n: 'Flipperkast', c: 'leuk', p: 180, b: 2, d: 3, h: 1.9, k: ['#8a6fe0', '#e5484d', '#3f8f8a'] }, kabouter: { n: 'Tuinkabouter', c: 'leuk', p: 7, b: 1, d: 1, h: .8, k: ['#e5484d', '#3f7fc4', '#5aa37a'] }, pion: { n: 'Gevonden pion', c: 'leuk', p: 3, b: 1, d: 1, h: .8 }, flamingo: { n: 'Opblaasflamingo', c: 'leuk', p: 20, b: 2, d: 2, h: 1.3, k: ['#f28ab2', '#ffd34d', '#8fc4e0'] }
};
export const WINKEL = [['slaap', 'Slapen'], ['zit', 'Zitten'], ['tafel', 'Tafels en kasten'], ['sfeer', 'Sfeer'], ['keuken', 'Keuken en bad'], ['leuk', 'Leuk']];
export const geldigMeubel = (s, c) => Object.hasOwn(MEUBEL, s) && Number.isInteger(c) && c >= 0 && c < (MEUBEL[s].k?.length || 1), tweedehands = (s) => Math.floor((MEUBEL[s]?.p || 0) * OUD_DEEL);
const RAND = .1;
/* hoeveel plek iets inneemt, in halve vakjes: [x0, y0, x1, y1] */
export const vakVan = ([, s, x, y, r]) => { const m = MEUBEL[s], [b, d] = r % 2 ? [m.d, m.b] : [m.b, m.d]; return [x, y, x + b, y + d]; };

/* ---------- plattegrond ---------- */
const zetT = (t, i, k) => t.slice(0, i) + k + t.slice(i + 1), kopie = (p) => ({ ...p, f: p.f.map((l) => ({ ...l, s: l.s.map((q) => [...q]) })) });
export const vloerOp = (S, l, x, y) => (x < 0 || y < 0 || x >= S.b || y >= S.d ? '.' : l.v[y * S.b + x]), ER = (S, l, x, y) => vloerOp(S, l, x, y) !== '.';
const RI = (S, x, y) => y * (S.b + 1) + x;
/* wat er op een rand zit: '' niks, 'm' muur, 'd' deur, 'r' raam, en of het een buitenmuur is */
export function rand(S, l, as, x, y) { const a = as === 'n' ? ER(S, l, x, y - 1) : ER(S, l, x - 1, y), b = ER(S, l, x, y); if (!a && !b) return { t: '', buiten: false }; const q = l[as][RI(S, x, y)]; return a && b ? { t: q === '.' ? '' : q, buiten: false } : { t: q === 'r' ? 'r' : 'm', buiten: true, achter: b && !verstopt(S, l, as, x, y) }; }   // achter = je kijkt tegen de binnenkant aan, en er ligt geen ander stuk huis achter. Alleen zulke muren zijn hoog, anders zie je de kamer erachter niet
function verstopt(S, l, as, x, y) { for (let k = 1; k < 4; k++) if (ER(S, l, x - k, y - k) || (as === 'n' ? ER(S, l, x - k, y - 1 - k) || (k > 1 && ER(S, l, x + 1 - k, y - 1 - k)) : ER(S, l, x - 1 - k, y - k) || (k > 1 && ER(S, l, x - 1 - k, y + 1 - k)))) return true; return false; }
/* vakjes die vrij moeten blijven: achter de voordeur, en de trap met een plek ervoor */
export function vast(S, laag) { const l = []; if (!laag) l.push([S.deur, S.d - 1, S.deur + 1, S.d]); if (S.trap) { const [x, y] = S.trap; l.push([x, y, x + 2, y + 3]); } return l; }
export function nieuwPlan(t, gratis) {
  const S = SOORTEN[t], L = S.l.map(([x0, y0, x1, y1], i) => { let v = '', n = '.'.repeat((S.b + 1) * (S.d + 1)), w = n; for (let y = 0; y < S.d; y++) for (let x = 0; x < S.b; x++) v += x >= x0 && x <= x1 && y >= y0 && y <= y1 ? S.v : '.'; const [a, b] = S.ram; if (!i || t !== 'flat') { for (const [x, y] of a) n = zetT(n, RI(S, x, y), 'r'); for (const [x, y] of b) w = zetT(w, RI(S, x, y), 'r'); } return { v, n, w, k: i, s: [] }; });
  const p = { m: 0, f: L }; p.m = vakken(p); if (gratis) { const [x0, y0] = S.l[0]; p.f[0].s = [[1, 'matras0', x0 * 2, y0 * 2, 0, 0], [2, 'kist0', x0 * 2 + 2, y0 * 2, 0, 0], [3, 'krat0', x0 * 2 + 5, y0 * 2 + 5, 0, 0], [4, 'kruk0', x0 * 2 + 4, y0 * 2 + 5, 0, 0], [5, 'lamp0', x0 * 2, y0 * 2 + 4, 0, 0]]; } return p;
}
export const START = ['matras0', 'kist0', 'kruk0', 'krat0', 'lamp0'];
export const vakken = (p) => p.f.reduce((n, l) => n + l.v.length - [...l.v].filter((c) => c === '.').length, 0);
/* kun je overal komen? Meubels tellen niet mee, muren wel */
function bereik(S, l, laag) {
  const [sx, sy] = laag ? [S.trap[0], S.trap[1] + 2] : [S.deur, S.d - 1]; if (!ER(S, l, sx, sy)) return 0; const g = new Set([sy * S.b + sx]), rij = [[sx, sy]];
  while (rij.length) { const [x, y] = rij.pop(); for (const [a, b, as, rx, ry] of [[x, y - 1, 'n', x, y], [x, y + 1, 'n', x, y + 1], [x - 1, y, 'w', x, y], [x + 1, y, 'w', x + 1, y]]) { const k = b * S.b + a; if (!ER(S, l, a, b) || g.has(k)) continue; const t = rand(S, l, as, rx, ry).t; if (t && t !== 'd') continue; g.add(k); rij.push([a, b]); } } return g.size;
}
const inEen = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/* mag dit meubel hier staan? Geeft '' of waarom niet */
export function past(S, l, laag, q, zonder) {
  const m = MEUBEL[q[1]], a = vakVan(q); if (!m || ![q[2], q[3]].every(Number.isInteger) || ![0, 1, 2, 3].includes(q[4])) return 'hier';
  if (m.wand) { if (q[4] > 1) return 'muur'; for (let i = 0; i < m.b; i++) { const x = q[4] ? a[0] : a[0] + i, y = q[4] ? a[1] + i : a[1], cx = x >> 1, cy = y >> 1; if ((q[4] ? x : y) % 2 || !ER(S, l, cx, cy)) return 'muur'; const e = rand(S, l, q[4] ? 'w' : 'n', cx, cy); if (!e.buiten || !e.achter || e.t !== 'm') return 'muur'; } }
  else { for (let y = a[1] >> 1; y * 2 < a[3]; y++) for (let x = a[0] >> 1; x * 2 < a[2]; x++) { if (!ER(S, l, x, y)) return 'hier'; if (x * 2 > a[0] && rand(S, l, 'w', x, y).t) return 'hier'; if (y * 2 > a[1] && rand(S, l, 'n', x, y).t) return 'hier'; } if (!m.plat) for (const v of vast(S, laag)) if (inEen(a, v.map((i) => i * 2))) return 'vrij'; }
  for (const o of l.s) { if (o[0] === zonder) continue; const n = MEUBEL[o[1]]; if (!!n.wand !== !!m.wand || !!n.plat !== !!m.plat || (m.wand && o[4] !== q[4])) continue; if (inEen(a, vakVan(o))) return 'vol'; } return '';
}
/* klopt een hele verdieping nog? */
function goed(S, l, laag) { for (const [x0, y0, x1, y1] of vast(S, laag)) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!ER(S, l, x, y)) return 'vast'; if (S.trap) { const [x, y] = S.trap; if (rand(S, l, 'w', x + 1, y).t || rand(S, l, 'w', x + 1, y + 1).t || rand(S, l, 'n', x, y + 1).t || rand(S, l, 'n', x + 1, y + 1).t || rand(S, l, 'n', x, y + 2).t || rand(S, l, 'n', x + 1, y + 2).t) return 'vast'; } for (const q of l.s) if (past(S, l, laag, q, q[0])) return 'staat'; if (bereik(S, l, laag) < l.v.length - [...l.v].filter((c) => c === '.').length) return 'deur'; return ''; }
/* randen die niet meer kunnen, weghalen */
function schoon(S, l) { for (const as of ['n', 'w']) { let t = l[as]; for (let y = 0; y <= S.d; y++) for (let x = 0; x <= S.b; x++) { const i = RI(S, x, y), c = t[i]; if (c === '.') continue; const r = rand(S, l, as, x, y); if (!r.t || (r.buiten && c !== 'r')) t = zetT(t, i, '.'); } l[as] = t; } }

/* ---------- opslag: [[soort, kleur, hoeveel], ...] ---------- */
export const telOp = (o) => o.reduce((n, q) => n + q[2], 0), erIn = (o, s, c, n = 1) => { const q = o.find((e) => e[0] === s && e[1] === c); return q ? o.map((e) => (e === q ? [s, c, q[2] + n] : e)) : [...o, [s, c, n]]; }, erUit = (o, s, c) => { const q = o.find((e) => e[0] === s && e[1] === c); return q ? o.flatMap((e) => (e === q ? (q[2] > 1 ? [[s, c, q[2] - 1]] : []) : [e])) : null; };

/* ---------- verbouwen ----------
   o = wat iemand wil: { k: 'zet'|'koop'|'schuif'|'pak'|'weg'|'rand'|'vloer'|'ruim'|'kleur', ... }. Geeft { plan, opslag, kost } (kost onder nul = je krijgt geld terug) of { fout } */
export function verbouw(t, plan, opslag, laag, o) {
  const S = SOORTEN[t], nee = (fout) => ({ fout }), I = Number.isInteger; if (!o || typeof o !== 'object' || !plan.f[laag]) return nee('hier'); const p = kopie(plan), l = p.f[laag], klaar = (kost = 0, op = opslag, x = {}) => ({ plan: p, opslag: op, kost, ...x }), nr = () => 1 + Math.max(0, ...p.f.flatMap((q) => q.s.map((e) => e[0]))), cel = (q) => Array.isArray(q) && I(q[0]) && I(q[1]) && q[0] >= 0 && q[1] >= 0 && q[0] < S.b && q[1] < S.d;
  if (o.k === 'zet' || o.k === 'koop') { if (!geldigMeubel(o.s, o.c) || (o.k === 'koop' && MEUBEL[o.s].gr)) return nee('hier'); if (l.s.length >= PER_LAAG) return nee('veel'); const q = [nr(), o.s, o.x, o.y, o.r, o.c], f = past(S, l, laag, q); if (f) return nee(f); let op = opslag; if (o.k === 'zet') { op = erUit(opslag, o.s, o.c); if (!op) return nee('op'); } l.s.push(q); return klaar(o.k === 'koop' ? MEUBEL[o.s].p : 0, op, { nr: q[0] }); }
  if (o.k === 'schuif' || o.k === 'pak' || o.k === 'weg') { const q = l.s.find((e) => e[0] === o.i); if (!q) return nee('op'); if (o.k === 'schuif') { const n = [q[0], q[1], o.x, o.y, o.r, q[5]], f = past(S, l, laag, n, q[0]); if (f) return nee(f); l.s[l.s.indexOf(q)] = n; return klaar(); } l.s.splice(l.s.indexOf(q), 1); if (o.k === 'weg') return klaar(-tweedehands(q[1])); return telOp(opslag) >= IN_OPSLAG ? nee('veel') : klaar(0, erIn(opslag, q[1], q[5])); }
  if (o.k === 'uit') { const op = geldigMeubel(o.s, o.c) ? erUit(opslag, o.s, o.c) : null; return op ? klaar(-tweedehands(o.s), op) : nee('op'); }   // iets uit de opslag verkopen
  if (o.k === 'kleur') { if (!I(o.c) || !MUUR[o.c]) return nee('hier'); l.k = o.c; return klaar(); }
  if (!Array.isArray(o.l) || !o.l.length || o.l.length > 200) return nee('hier');
  if (o.k === 'rand') { for (const q of o.l) { if (!Array.isArray(q)) return nee('hier'); const [as, x, y] = q; if ((as !== 'n' && as !== 'w') || !I(x) || !I(y) || x < 0 || y < 0 || x > S.b || y > S.d || !['.', 'm', 'd', 'r'].includes(o.t)) return nee('hier'); const r = rand(S, l, as, x, y); if ((!r.t && !r.buiten && !(as === 'n' ? ER(S, l, x, y) && ER(S, l, x, y - 1) : ER(S, l, x, y) && ER(S, l, x - 1, y))) || (r.buiten && o.t === 'd')) return nee('buiten'); l[as] = zetT(l[as], RI(S, x, y), r.buiten && o.t === 'm' ? '.' : o.t); } const f = goed(S, l, laag); return f ? nee(f) : klaar(); }
  if (o.k === 'vloer') { if (!Object.hasOwn(VLOER, o.t) || !o.l.every(cel)) return nee('hier'); for (const [x, y] of o.l) if (ER(S, l, x, y)) l.v = zetT(l.v, y * S.b + x, o.t); return klaar(); }
  /* ruimte erbij of eraf. Je betaalt alleen voor meer vakjes dan je al had: schuiven is dus gratis */
  if (o.k === 'ruim') { if (!Object.hasOwn(VLOER, o.t) || !o.l.every(cel)) return nee('hier'); for (const [x, y] of o.l) l.v = zetT(l.v, y * S.b + x, o.er ? (ER(S, l, x, y) ? l.v[y * S.b + x] : o.t) : '.'); schoon(S, l); const f = goed(S, l, laag); if (f) return nee(f === 'deur' ? 'los' : f); const n = vakken(p), kost = Math.max(0, n - p.m) * PER_VAK; p.m = Math.max(p.m, n); return klaar(kost); }
  return nee('hier');
}
/* wat er in de database stond, nakijken. Klopt het niet, dan het gewone huis */
export function planOk(t, p) { const S = SOORTEN[t]; try { if (!p || !I2(p.m) || p.f.length !== S.l.length) return false; const N = S.b * S.d, M = (S.b + 1) * (S.d + 1); for (const [i, l] of p.f.entries()) { if (typeof l.v !== 'string' || l.v.length !== N || l.n.length !== M || l.w.length !== M || !MUUR[l.k] || !Array.isArray(l.s) || ![...l.v].every((c) => c === '.' || Object.hasOwn(VLOER, c)) || !/^[.mdr]*$/.test(l.n + l.w) || !l.s.every((q) => Array.isArray(q) && geldigMeubel(q[1], q[5])) || goed(S, l, i)) return false; } return true; } catch { return false; } }
const I2 = (v) => Number.isInteger(v) && v > 0;
export const opslagOk = (o) => (Array.isArray(o) ? o.filter((q) => Array.isArray(q) && geldigMeubel(q[0], q[1]) && I2(q[2])).map((q) => [q[0], q[1], Math.min(q[2], 999)]) : []);

/* ---------- een verdieping als wereld om in te lopen ---------- */
export const O = 2;   // zoveel vakjes lucht om het huis heen
const DIK = .07;
/* een meubel als ding in de wereld; o = vanaf welk vakje de halve vakjes tellen */
export function meubelDing(q, o = O) {
  const m = MEUBEL[q[1]], [a, b, c, e] = vakVan(q), r = m.wand ? .07 : RAND / 2, X = o + a / 2, Y = o + b / 2, B = (c - a) / 2, D = (e - b) / 2, maat = !m.wand ? { x: X + r, y: Y + r, b: B - 2 * r, d: D - 2 * r } : q[4] ? { x: X + r, y: Y + .03, b: .05, d: D - .06 } : { x: X + .03, y: Y + r, b: B - .06, d: .05 };
  return { t: 'meubel', i: q[0], s: q[1], r: q[4], c: q[5], f: m.f, hg: m.h, vs: m.wand ? 0 : 1, ...maat, sl: ['m', q[1], q[4], q[5]].join('|') };
}
/* een plattegrond als wereld. o: id = hoe de plek heet, huis = het huisnummer (0 = geen huis dat je kunt kopen), laag, t, n = naam */
export function kamerWereld(S, l, o) {
  const { laag = 0, huis = 0 } = o, V = [], D = [], deuren = []; let x0 = 99, y0 = 99, x1 = 0, y1 = 0;
  for (let y = 0; y < S.d; y++) { let b = -1; for (let x = 0; x <= S.b; x++) { const er = x < S.b && ER(S, l, x, y); if (er) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); } if (!er && x < S.b && b < 0) b = x; if ((er || x === S.b) && b >= 0) { V.push({ x0: O + b, y0: O + y, x1: O + x, y1: O + y + 1 }); b = -1; } } }
  const B = S.b + 2 * O, E = S.d + 2 * O; V.push({ x0: -3, y0: -3, x1: B + 3, y1: O }, { x0: -3, y0: -3, x1: O, y1: E + 3 }, { x0: O + S.b, y0: -3, x1: B + 3, y1: E + 3 }, { x0: -3, y0: O + S.d, x1: B + 3, y1: E + 3 });
  /* muren: gelijke stukken naast elkaar worden er één */
  for (const as of ['n', 'w']) { const [A, C] = as === 'n' ? [S.d + 1, S.b + 1] : [S.b + 1, S.d + 1]; for (let a = 0; a < A; a++) { let st = null; const dicht = () => { if (!st) return; const q = { t: 'muur', as, v: st.v, hg: st.hg, k: st.k, r: st.r, vs: 0, ...(as === 'n' ? { x: O + st.b, y: O + a - DIK, b: st.v.length, d: DIK * 2 } : { x: O + a - DIK, y: O + st.b, b: DIK * 2, d: st.v.length }) }; q.sl = ['muur', as, q.v, q.hg, q.k].join('|'); D.push(q); st = null; }; for (let b = 0; b < C; b++) { const r = as === 'n' ? rand(S, l, 'n', b, a) : rand(S, l, 'w', a, b), hg = !r.t ? 0 : r.buiten ? (r.achter ? 2.7 : .16) : r.t === 'd' ? 2 : 1.15; if (st && (!r.t || hg !== st.hg || r.t === 'd' || st.v === 'd' || (st.v.length > 5 && hg > 2))) dicht(); if (!r.t) continue; if (!laag && as === 'n' && a === S.d && b === S.deur) { dicht(); D.push({ t: 'mat', x: O + b + .12, y: O + a - .62, b: .76, d: .5, hg: .05, vs: 0, sl: 'mat', z: 0 }); continue; } st ||= { b, v: '', hg, k: l.k }; st.v += r.t; if (r.t !== 'd') { const x = O + (as === 'n' ? b : a), y = O + (as === 'n' ? a : b); V.push(as === 'n' ? { x0: x, y0: y - DIK, x1: x + 1, y1: y + DIK } : { x0: x - DIK, y0: y, x1: x + DIK, y1: y + 1 }); } } dicht(); } }
  for (const q of l.s) if (!MEUBEL[q[1]].plat) D.push(meubelDing(q));
  if (S.trap) { const [x, y] = S.trap; D.push({ t: 'wentel', x: O + x + .1, y: O + y + .1, b: 1.8, d: 1.8, hg: laag ? 1.1 : 2.9, vs: 1, op: laag, sl: 'wentel|' + laag }); deuren.push({ x: O + x + 1, y: O + y + 2.5, naar: 'h' + huis + '.' + (1 - laag), n: laag ? 'De trap af' : 'De trap op', trap: 1 }); }
  if (!laag) deuren.unshift({ x: O + S.deur + .5, y: O + S.d - .45, naar: 'buiten', n: 'Naar buiten', mat: 1 }); const d0 = deuren[0];
  return { id: o.id, b: B, d: E, basis: o.basis || 'hout', binnen: 1, cel: .25, huis: { id: huis, laag, t: o.t || '', l, S }, mid: [O + (x0 + x1) / 2, O + (y0 + y1) / 2, x1 - x0, y1 - y0], grond: [], dingen: D, vast: V, water: [], namen: [], plekken: [], deuren, brug: [], n: o.n, begin: { x: d0.x, y: laag ? d0.y : d0.y - .35 } };
}
export const huisWereld = (id, laag, plan, adres) => { const t = huisVan(id).t; return kamerWereld(SOORTEN[t], plan.f[laag], { id: 'h' + id + '.' + laag, huis: id, laag, t, n: adres || huisVan(id).adres }); };
/* waar je naast een meubel kunt staan, bijvoorbeeld naast je bed */
export function naast(w, i, vrij) { const d = w.dingen.find((q) => q.i === i); if (!d) return null; for (const [a, b] of [[d.b / 2, d.d + .4], [d.b + .4, d.d / 2], [-.4, d.d / 2], [d.b / 2, -.4], [d.b + .4, d.d - .2], [-.4, d.d - .2], [d.b + .4, .2], [-.4, .2]]) if (vrij(d.x + a, d.y + b)) return { x: d.x + a, y: d.y + b }; return null; }
/* hoe ver sta je van een meubel af (0 = ertegenaan) */
export const afstandTot = (d, x, y) => Math.hypot(Math.max(d.x - x, 0, x - d.x - d.b), Math.max(d.y - y, 0, y - d.y - d.d)), BIJ = .95;
