/* Wobbly Neighbours: alles wat je kunt vangen, vinden, kopen en verkopen. Alleen gegevens en rekenregels; de server en de browser gebruiken dit allebei.
   De server beslist altijd of je iets hebt en wat je ervoor krijgt. */
const J = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], DAG = [[7, 19]], AVOND = [[19, 5]], ALTIJD = [[0, 24]];
/* hoe zeldzaam: kans tegenover de rest. 1 = gewoon, 2 = minder gewoon, 3 = zeldzaam, 4 = heel zeldzaam */
export const KANS = [0, 10, 4, 1.1, .28];
/* soorten: b = beestje (net), z = vis (hengel), p = plukken en oprapen, e = eetbaar fruit, h = schelp, s = schat (schep), r = rommel */
export const SPUL = {};
const zet = (k, l) => { for (const [c, n, p, r, m, u, o] of l) SPUL[c] = { c, k, n, p, r, m, u, ...o }; };
/* code, naam, prijs, zeldzaam, maanden, uren, w = waar: gras, water (bij de kant), bloem, boom, lamp, grond */
zet('b', [
  ['b01', 'Koolwitje', 3, 1, [3, 4, 5, 6, 7, 8, 9], DAG, { w: 'gras' }], ['b02', 'Citroenvlinder', 4, 1, [2, 3, 4, 5, 6, 9], DAG, { w: 'gras' }], ['b03', 'Dagpauwoog', 8, 2, [3, 4, 5, 7, 8, 9], DAG, { w: 'bloem' }], ['b04', 'Atalanta', 9, 2, [5, 6, 7, 8, 9, 10], DAG, { w: 'bloem' }], ['b05', 'Koninginnenpage', 40, 3, [5, 6, 7, 8], [[10, 17]], { w: 'bloem' }], ['b06', 'Wiebelvlinder', 130, 4, J, [[11, 16]], { w: 'bloem' }],
  ['b07', 'Lieveheersbeestje', 3, 1, [4, 5, 6, 7, 8, 9], DAG, { w: 'bloem' }], ['b08', 'Hommel', 5, 1, [3, 4, 5, 6, 7, 8, 9], DAG, { w: 'bloem' }], ['b09', 'Sprinkhaan', 4, 1, [7, 8, 9, 10], [[8, 21]], { w: 'gras' }], ['b10', 'Krekel', 6, 2, [7, 8, 9, 10], AVOND, { w: 'gras' }], ['b11', 'Vuurvliegje', 12, 2, [6, 7, 8], [[20, 4]], { w: 'water' }], ['b12', 'Blauwe libel', 10, 2, [5, 6, 7, 8, 9], DAG, { w: 'water' }], ['b13', 'Winterjuffer', 14, 2, [1, 2, 3, 10, 11, 12], DAG, { w: 'water' }],
  ['b14', 'Nachtuiltje', 4, 1, [4, 5, 6, 7, 8, 9, 10], AVOND, { w: 'lamp' }], ['b15', 'Wintervlinder', 7, 1, [1, 2, 11, 12], [[16, 7]], { w: 'lamp' }], ['b16', 'Pissebed', 2, 1, J, ALTIJD, { w: 'boom' }], ['b17', 'Huisjesslak', 3, 1, [1, 2, 3, 4, 5, 6, 9, 10, 11, 12], ALTIJD, { w: 'grond' }], ['b18', 'Mestkever', 8, 2, [4, 5, 6, 7, 8, 9, 10], [[16, 2]], { w: 'grond' }], ['b19', 'Vliegend hert', 60, 3, [5, 6, 7, 8], [[18, 1]], { w: 'boom' }], ['b20', 'Sneeuwvlo', 5, 1, [1, 2, 12], DAG, { w: 'grond' }], ['b21', 'Bidsprinkhaan', 45, 3, [8, 9, 10], DAG, { w: 'gras' }], ['b22', 'Wandelende tak', 28, 3, J, [[6, 20]], { w: 'boom' }], ['b23', 'Maankever', 90, 4, J, [[21, 4]], { w: 'lamp' }], ['b24', 'Regenworm', 2, 1, J, ALTIJD, { w: 'grond' }]
]);
/* g = hoe groot (hoe hard hij trekt), w = gracht of vijver (leeg = allebei) */
zet('z', [
  ['z01', 'Voorntje', 3, 1, J, ALTIJD, { g: 1 }], ['z02', 'Baars', 5, 1, J, [[5, 20]], { g: 2 }], ['z03', 'Brasem', 5, 1, [3, 4, 5, 6, 7, 8, 9, 10, 11], ALTIJD, { g: 2 }], ['z04', 'Stekelbaarsje', 2, 1, [2, 3, 4, 5, 6, 7], DAG, { g: 1 }], ['z05', 'Goudvis', 14, 2, J, DAG, { g: 1, w: 'vijver' }], ['z06', 'Karper', 16, 2, [4, 5, 6, 7, 8, 9, 10], ALTIJD, { g: 4, w: 'vijver' }], ['z07', 'Snoek', 22, 2, [1, 2, 9, 10, 11, 12], [[6, 20]], { g: 4 }], ['z08', 'Snoekbaars', 18, 2, [6, 7, 8, 9, 10, 11, 12, 1], AVOND, { g: 3, w: 'gracht' }], ['z09', 'Paling', 20, 2, [4, 5, 6, 7, 8, 9, 10], AVOND, { g: 3 }], ['z10', 'Zeelt', 9, 1, [5, 6, 7, 8, 9], [[18, 9]], { g: 2, w: 'vijver' }],
  ['z11', 'Kwabaal', 15, 2, [1, 2, 3, 11, 12], AVOND, { g: 3, w: 'gracht' }], ['z12', 'Meerval', 75, 3, [5, 6, 7, 8, 9], [[20, 5]], { g: 5, w: 'gracht' }], ['z13', 'Koi', 55, 3, J, [[8, 19]], { g: 4, w: 'vijver' }], ['z14', 'Rivierkreeft', 8, 1, [4, 5, 6, 7, 8, 9, 10], ALTIJD, { g: 1 }], ['z15', 'Kikkervisje', 2, 1, [3, 4, 5, 6], ALTIJD, { g: 1, w: 'vijver' }], ['z16', 'Kikker', 6, 1, [4, 5, 6, 7, 8, 9], ALTIJD, { g: 1, w: 'vijver' }], ['z17', 'Forel', 24, 2, [1, 2, 3, 10, 11, 12], [[6, 18]], { g: 3 }], ['z18', 'Steur', 110, 4, [1, 2, 3, 9, 10, 11, 12], ALTIJD, { g: 5, w: 'gracht' }], ['z19', 'Wiebelvis', 160, 4, J, ALTIJD, { g: 4 }], ['z20', 'Spiering', 4, 1, [1, 2, 3, 11, 12], ALTIJD, { g: 1, w: 'gracht' }], ['z21', 'Pos', 3, 1, J, ALTIJD, { g: 1 }], ['z22', 'Maanvis', 65, 3, J, [[21, 4]], { g: 3 }]
]);
zet('p', [
  ['p01', 'Groen blad', 1, 1, [4, 5, 6, 7, 8, 9], ALTIJD, { w: 'boom' }], ['p02', 'Herfstblad', 1, 1, [9, 10, 11, 12], ALTIJD, { w: 'boom' }], ['p03', 'Dennenappel', 2, 1, [1, 2, 3, 9, 10, 11, 12], ALTIJD, { w: 'spar' }], ['p04', 'Hulsttakje', 4, 2, [1, 11, 12], ALTIJD, { w: 'boom' }], ['p05', 'Klavertjevier', 25, 3, [4, 5, 6, 7, 8, 9, 10], ALTIJD, { w: 'gras' }], ['p06', 'Madeliefje', 1, 1, [3, 4, 5, 6, 7, 8, 9, 10], ALTIJD, { w: 'gras' }], ['p07', 'Klaproos', 3, 1, [5, 6, 7, 8], ALTIJD, { w: 'gras' }], ['p08', 'Paardenbloem', 2, 1, [3, 4, 5, 6, 9], ALTIJD, { w: 'gras' }], ['p09', 'Sneeuwklokje', 3, 1, [1, 2, 3], ALTIJD, { w: 'gras' }], ['p10', 'Korenbloem', 4, 2, [6, 7, 8], ALTIJD, { w: 'gras' }], ['p11', 'Paddenstoel', 3, 1, [9, 10, 11, 12], ALTIJD, { w: 'boom' }], ['p12', 'Takje', 1, 1, J, ALTIJD, { w: 'boom' }], ['p13', 'Winterviooltje', 3, 1, [1, 2, 10, 11, 12], ALTIJD, { w: 'gras' }], ['p14', 'Krokus', 3, 1, [2, 3, 4], ALTIJD, { w: 'gras' }]
]);
/* vallen uit een boom als je schudt; et = hoeveel honger het scheelt */
zet('e', [['e01', 'Appel', 3, 1, [8, 9, 10, 11, 12], ALTIJD, { et: 14 }], ['e02', 'Peer', 3, 1, [8, 9, 10, 11], ALTIJD, { et: 14 }], ['e03', 'Kers', 4, 1, [6, 7], ALTIJD, { et: 9 }], ['e04', 'Walnoot', 4, 1, [1, 2, 3, 9, 10, 11, 12], ALTIJD, { et: 8 }], ['e05', 'Pruim', 3, 1, [7, 8, 9], ALTIJD, { et: 11 }], ['e06', 'Gouden appel', 70, 4, J, ALTIJD, { et: 60 }], ['e07', 'Mispel', 2, 1, [1, 2, 3, 4, 5, 10, 11, 12], ALTIJD, { et: 9 }]]);
zet('h', [['h01', 'Kokkel', 2, 1, J, ALTIJD], ['h02', 'Mossel', 2, 1, J, ALTIJD], ['h03', 'Scheermes', 4, 1, J, ALTIJD], ['h04', 'Wulk', 7, 2, J, ALTIJD], ['h05', 'Zeester', 12, 2, J, ALTIJD], ['h06', 'Parelmoerschelp', 48, 3, J, ALTIJD]]);
zet('s', [['s01', 'Oude munt', 9, 1, J, ALTIJD], ['s02', 'Scherf van een vaas', 6, 1, J, ALTIJD], ['s03', 'Roestige sleutel', 5, 1, J, ALTIJD], ['s04', 'Kleipijp', 10, 1, J, ALTIJD], ['s05', 'Zilveren lepel', 20, 2, J, ALTIJD], ['s06', 'Fossiel', 24, 2, J, ALTIJD], ['s07', 'Kompas', 26, 2, J, ALTIJD], ['s08', 'Gouden ring', 70, 3, J, ALTIJD], ['s09', 'Dinotand', 65, 3, J, ALTIJD], ['s10', 'Edelsteen', 95, 3, J, ALTIJD], ['s11', 'Kroontje van de wiebelkoning', 220, 4, J, ALTIJD]]);
zet('r', [['r01', 'Oude laars', 1, 1, J, ALTIJD], ['r02', 'Leeg blikje', 1, 1, J, ALTIJD], ['r03', 'Fietsband', 2, 1, J, ALTIJD], ['r04', 'Losse sok', 1, 1, J, ALTIJD]]);
/* wat een bewoner kwijt is: niet te koop, alleen terug te brengen */
zet('k', [['k01', 'Leesbril', 0, 1, J, ALTIJD], ['k02', 'Huissleutel', 0, 1, J, ALTIJD], ['k03', 'Bolletje wol', 0, 1, J, ALTIJD], ['k04', 'Pakketje', 0, 1, J, ALTIJD], ['k05', 'Portemonnee', 0, 1, J, ALTIJD], ['k06', 'Zakhorloge', 0, 1, J, ALTIJD]]);
/* gereedschap: g = welke soort, t = hoe goed, n = hoe vaak je het kunt gebruiken, koop = prijs. Het eerste netje is gratis; daarna moet je steeds een beter en duurder exemplaar kopen, of weer hetzelfde */
const tuig = (l) => { for (const [c, n, g, t, keer, koop] of l) SPUL[c] = { c, k: 'g', n, g, t, keer, koop, p: 0, r: 1, m: J, u: ALTIJD }; };
tuig([['g11', 'Oud netje', 'net', 1, 25, 0], ['g12', 'Stevig net', 'net', 2, 90, 60], ['g13', 'Gouden net', 'net', 3, 320, 190], ['g21', 'Oude hengel', 'hengel', 1, 25, 25], ['g22', 'Stevige hengel', 'hengel', 2, 90, 80], ['g23', 'Gouden hengel', 'hengel', 3, 320, 240], ['g31', 'Oude schep', 'schep', 1, 20, 20], ['g32', 'Stevige schep', 'schep', 2, 75, 65], ['g33', 'Gouden schep', 'schep', 3, 280, 200]]);
SPUL.fles = { c: 'fles', k: 'f', n: 'Lege fles', p: 0, r: 1, m: J, u: ALTIJD };
export const SOORT_NAAM = { b: 'Beestjes', z: 'Vissen', p: 'Planten', e: 'Fruit', h: 'Schelpen', s: 'Vondsten' };
export const BOEK = ['b', 'z', 'p', 'e', 'h', 's'].map((k) => [k, Object.values(SPUL).filter((q) => q.k === k).map((q) => q.c)]);

/* ---------- de tas: [[code, hoeveel], ...]. Bij gereedschap is het tweede getal hoe vaak het nog kan ---------- */
export const TAS = [20, 30, 40], TAS_PRIJS = [0, 150, 400];
export const stapel = (c) => ({ p: 10, e: 10, h: 10, r: 10 })[SPUL[c]?.k] || 1;
export const ruimte = (t, m, c, n = 1) => { const s = stapel(c); if (SPUL[c]?.k === 'g') n = 1; let v = (m - t.length) * s; if (s > 1) for (const q of t) if (q[0] === c) v += s - q[1]; return v >= n; };
export function stop(t, m, c, n = 1) { if (!ruimte(t, m, c, n)) return false; const s = stapel(c); if (SPUL[c].k === 'g') { t.push([c, n]); return true; } for (const q of t) if (n && s > 1 && q[0] === c && q[1] < s) { const d = Math.min(n, s - q[1]); q[1] += d; n -= d; } while (n > 0) { const d = Math.min(n, s); t.push([c, d]); n -= d; } return true; }
/* haal n stuks van code c uit de tas */
export function haal(t, c, n = 1) { if (tel(t, c) < n) return false; for (let i = t.length - 1; i >= 0 && n > 0; i--) if (t[i][0] === c) { const d = Math.min(n, t[i][1]); t[i][1] -= d; n -= d; if (!t[i][1]) t.splice(i, 1); } return true; }
export const tel = (t, c) => t.reduce((n, q) => n + (q[0] === c ? (SPUL[c].k === 'g' ? 1 : q[1]) : 0), 0);
/* het beste gereedschap van een soort dat je bij je hebt: [code, hoe vaak nog] */
export const besteTuig = (t, g) => t.filter((q) => SPUL[q[0]]?.g === g).sort((a, b) => SPUL[b[0]].t - SPUL[a[0]].t)[0] || null;
/* klopt een tas die uit de database komt? Wat niet klopt, valt eruit */
export const tasOk = (t, m) => (Array.isArray(t) ? t : []).filter((q) => Array.isArray(q) && SPUL[q[0]] && Number.isInteger(q[1]) && q[1] > 0 && q[1] <= (SPUL[q[0]].k === 'g' ? SPUL[q[0]].keer : stapel(q[0]))).slice(0, m).map((q) => [q[0], q[1]]);

/* ---------- wanneer ---------- */
const AMS = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
/* hoe laat het in de buurt is: m = maand, u = uur met een komma, d = een nummer dat elke dag anders is */
export function buurtTijd(nu) { const o = {}; for (const q of AMS.formatToParts(new Date(nu))) o[q.type] = Number(q.value); return { m: o.month, u: o.hour + o.minute / 60, d: o.year * 372 + o.month * 31 + o.day }; }
export const nuTe = (q, t) => q.m.includes(t.m) && q.u.some(([a, b]) => (a < b ? t.u >= a && t.u < b : t.u >= a || t.u < b));
export const kies = (l, r) => { let s = 0; for (const q of l) s += KANS[q.r]; let n = r() * s; for (const q of l) if ((n -= KANS[q.r]) <= 0) return q; return l[l.length - 1] || null; };
/* elke dag koopt Ringo één soort voor het dubbele. Altijd iets wat je deze maand ook echt kunt vinden */
export function dubbel(t) { const l = Object.values(SPUL).filter((q) => 'bzphs'.includes(q.k) && q.r < 3 && q.p > 1 && q.m.includes(t.m)); let h = t.d * 2654435761 >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h = (h ^ h >>> 13) >>> 0; return l[h % l.length].c; }
export const waard = (c, t) => (SPUL[c]?.p || 0) * (dubbel(t) === c ? 2 : 1);

/* ---------- beestjes bewegen vanzelf: waar eentje is, volgt uit zijn nummer en de tijd, dus daar hoeft niets voor gestuurd te worden ---------- */
const VLIEGT = { b01: 1, b02: 1, b03: 1, b04: 1, b05: 1, b06: 1, b08: 1, b11: 1, b12: 1.6, b13: 1.3, b14: 1, b15: 1 };
export const vliegt = (c) => !!VLIEGT[c];
export function beestPlek(q, t) { const s = q.i * 1.7, v = VLIEGT[q.c]; t /= 1000; t %= 86400; if (v) { const a = t * .55 * v + s; return { x: q.x + Math.sin(a) * 1.1 + Math.sin(a * 2.3 + s) * .35, y: q.y + Math.cos(a * .83 + s) * .9 + Math.sin(a * 1.9) * .3, z: .75 + Math.sin(a * 3.1) * .25, k: Math.atan2(-Math.sin(a * .83 + s), Math.cos(a)) }; } const a = Math.floor((t + s * 3) / 5), f = (t + s * 3) / 5 - a, h = (n) => { const e = Math.sin((n + q.i) * 12.9898) * 43758.5453; return e - Math.floor(e) - .5; }, g = Math.min(1, Math.max(0, f * 4 - 3)), x0 = h(a), y0 = h(a + 50), x1 = h(a + 1), y1 = h(a + 51); return { x: q.x + (x0 + (x1 - x0) * g) * .7, y: q.y + (y0 + (y1 - y0) * g) * .7, z: 0, k: Math.atan2(y1 - y0, x1 - x0) }; }
/* hoe dichtbij je moet staan, per soort net */
export const NET = [0, 1.55, 1.8, 2.1], SCHRIK = 2.3;

/* ---------- vissen: de vis binnenhalen. Hou de knop vast om in te halen; laat los als hij rukt, anders knapt de lijn ---------- */
export const vang0 = (g, t) => ({ g, t, af: .62, sp: .3, ruk: 0, rt: .8 });
/* s: { af = hoe ver weg (0 = binnen, 1 = weg), sp = hoe strak de lijn staat (1 = knapt) }, in_ = houd je vast. Geeft '' 'binnen' 'knap' of 'weg' */
export function trek(s, in_, dt, r) {
  s.rt -= dt; if (s.rt <= 0) { s.ruk = s.ruk ? 0 : 1; s.rt = s.ruk ? .4 + r() * (.25 + s.g * .08) : .9 + r() * (1.5 - s.g * .12); } const st = .55 + s.g * .13 - (s.t - 1) * .07;
  s.sp += (in_ ? (s.ruk ? st * 1.55 : st * .42) : s.ruk ? -.35 : -1.1) * dt; s.af += (in_ ? (s.ruk ? -.03 : -(.27 - s.g * .018)) : s.ruk ? .09 + s.g * .016 : .035) * dt; s.sp = Math.max(0, s.sp); return s.af <= 0 ? 'binnen' : s.sp >= 1 ? 'knap' : s.af >= 1 ? 'weg' : '';
}
