/* Mayday Madness: vliegtuigen, winkel, geld en prestaties. Alleen rekenen, geen scherm.
   De server gebruikt precies hetzelfde bestand (lib/maydayregels412.js, gemaakt uit dit bestand). Verander je hier iets, maak dan ook de server opnieuw.
   Een spaarpot (p): { m munten, v { vliegtuig: { up, k, nm } }, kies, inv, rep, ster, c tellers, log, dag, pr gehaalde prestaties } */
// len en hg = maat in de wereld, vc = kruissnelheid, vs = overtreksnelheid, kmh en m = wat er op de meters staat, bet = hoeveel het verdient
export const VLIEG = [
  { id: 'mug', prijs: 0, bet: 1, st: 2, mot: 1, soort: 'neus', len: 130, hg: 44, vc: 205, vs: 88, acc: 40, kmh: 160, m: 900, tank: 1 },
  { id: 'zwaluw', prijs: 350, bet: 1.6, st: 3, mot: 1, soort: 'neus', len: 156, hg: 46, vc: 225, vs: 94, acc: 44, kmh: 260, m: 1800, tank: 1.05 },
  { id: 'pelikaan', prijs: 1100, bet: 2.6, st: 4, mot: 2, soort: 'prop', len: 190, hg: 58, vc: 220, vs: 92, acc: 40, kmh: 290, m: 2400, tank: 1.1, drijf: 1 },
  { id: 'postduif', prijs: 2600, bet: 3.6, st: 6, mot: 2, soort: 'prop', len: 216, hg: 66, vc: 235, vs: 98, acc: 41, kmh: 380, m: 4000, tank: 1.15, laad: 1, taak: 'pak' },
  { id: 'speer', prijs: 6000, bet: 5.5, st: 6, mot: 2, soort: 'staart', len: 224, hg: 52, vc: 285, vs: 112, acc: 52, kmh: 780, m: 11000, tank: 1.05 },
  { id: 'kraanvogel', prijs: 13000, bet: 8, st: 10, mot: 2, soort: 'jet', len: 280, hg: 62, vc: 265, vs: 108, acc: 45, kmh: 800, m: 10500, tank: 1.15 },
  { id: 'albatros', prijs: 26000, bet: 12, st: 14, mot: 2, soort: 'jet', len: 340, hg: 72, vc: 275, vs: 112, acc: 44, kmh: 880, m: 11500, tank: 1.25 },
  { id: 'kolos', prijs: 48000, bet: 18, st: 24, mot: 4, soort: 'jet', len: 410, hg: 108, vc: 280, vs: 114, acc: 43, kmh: 900, m: 12000, tank: 1.3 },
  // pb417. Achteraan, want de vlucht van vandaag kiest uit de eerste zes. taak = de opdracht die erbij hoort, vast = wielen, ski's of glijders die er altijd onder zitten
  { id: 'sneeuwuil', prijs: 1800, bet: 3.1, st: 3, mot: 1, soort: 'neus', len: 168, hg: 50, vc: 215, vs: 86, acc: 45, kmh: 230, m: 2200, tank: 1.2, ski: 1, vast: 1, taak: 'ijs' },
  { id: 'kolibrie', prijs: 3400, bet: 4, st: 1, mot: 1, soort: 'neus', len: 138, hg: 48, vc: 240, vs: 92, acc: 55, kmh: 340, m: 1500, tank: 1.1, vast: 1, taak: 'show' },
  { id: 'reiger', prijs: 4400, bet: 4.7, st: 2, mot: 2, soort: 'prop', len: 224, hg: 68, vc: 225, vs: 92, acc: 44, kmh: 320, m: 2600, tank: 1.3, drijf: 1, taak: 'blus' },
  { id: 'libel', prijs: 8500, bet: 6.6, st: 3, mot: 1, soort: 'heli', len: 186, hg: 72, vc: 190, vs: 60, acc: 44, kmh: 240, m: 2000, tank: 1.35, heli: 1, vast: 1, taak: 'red' }
];
export const vlieg = (id) => VLIEG.find((v) => v.id === id) || VLIEG[0];
export const UP = ['motor', 'vleugel', 'wiel', 'tank', 'stoel', 'keuken'], UPMAX = 3;
export const upPrijs = (v, i, n) => Math.round((45 + v.prijs * .05) * [1, 1.9, 3.2][n] * [1.15, 1.1, .9, .9, 1, 1][i] / 5) * 5;
// onderdelen om te repareren, en spullen voor de passagiers
export const DEEL = { motor: 12, blus: 8, plak: 6, olie: 7, zeker: 5, raam: 9, dooi: 6, band: 5 };
export const VOOR = { eten: 4, drink: 2, deken: 5, zak: 2, kit: 6 };
export const PRIJS = { ...DEEL, ...VOOR }, MAXINV = 30;
export const VELD = [['polder', 0], ['eiland', 8], ['stad', 20], ['bergen', 36], ['woestijn', 56], ['sneeuw', 80]];
export const KLEUR = ['#f4f6ff', '#ffd23f', '#ff6a5e', '#3d8bff', '#35c26b', '#9b6bff', '#ff8fc7', '#2b3158', '#ff9d2e', '#36c9c6'];
export const STREEP = ['geen', 'lijn', 'dubbel', 'golf', 'stip', 'punt'];
export const TEL = ['vl', 'ster5', 'fix', 'gaf', 'nood', 'over', 'eind', 'chaos', 'echt', 'samen', 'glij', 'pax', 'sec', 'veilig', 'plons', 'blus', 'red', 'show', 'pak', 'ijs'];
/* ---------- je eigen poppetje: tien getallen [huid, gezicht, kapsel, haarkleur, baard, bril, hoed, hoedkleur, kleding, kledingkleur]. Hoe het eruitziet: js/maydayprent.js.
   Hoeden en kleding met een prijs koop je één keer (p.kast), de rest is van iedereen. p.robin is hetzelfde voor de medespeler van de computer. ---------- */
export const HOED = [['geen', 0], ['pet', 0], ['cap', 0], ['muts', 0], ['feest', 80], ['stro', 120], ['koks', 180], ['cowboy', 260], ['vlieg', 400], ['piraat', 650], ['eend', 1200], ['kroon', 2500]];
export const KLEED = [['hemd', 0], ['trui', 0], ['streep', 0], ['hes', 90], ['hawaii', 160], ['jas', 380], ['uniform', 700], ['smoking', 950], ['held', 1500]];
export const POPN = [8, 5, 10, 10, 5, 4, HOED.length, 10, KLEED.length, 10, 10], POP0 = [1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0], ROBIN0 = [5, 0, 0, 2, 0, 0, 1, 3, 0, 0, 0];
export const kastVan = (l) => (Array.isArray(l) ? [...HOED.map((x) => 'h:' + x[0]), ...KLEED.map((x) => 'k:' + x[0])].filter((k) => l.includes(k)) : []);
export const heeftKast = (kast, soort, i) => { const x = (soort === 'h' ? HOED : KLEED)[i]; return !!x && (!x[1] || kast.includes(soort + ':' + x[0])); };
export const netPop = (a, kast) => { if (!Array.isArray(a)) return null; const u = POPN.map((n, i) => Math.max(0, Math.min(n - 1, Math.round(Number(a[i])) || 0))); if (!heeftKast(kast, 'h', u[6])) u[6] = 1; if (!heeftKast(kast, 'k', u[8])) u[8] = 0; return u; };
export const PREST = [
  ['eerste', (c) => c.vl >= 1, 20], ['zacht', (c) => c.ster5 >= 1, 30], ['zachter', (c) => c.ster5 >= 15, 150], ['monteur', (c) => c.fix >= 25, 80], ['sleutel', (c) => c.fix >= 150, 300], ['gastheer', (c) => c.gaf >= 50, 80], ['piloot', (c) => c.vl >= 25, 120], ['kapitein', (c) => c.vl >= 100, 400],
  ['noodgeval', (c) => c.nood >= 1, 50], ['veilig', (c) => c.veilig >= 1, 100], ['plons', (c) => c.plons >= 10, 120], ['blusser', (c) => c.blus >= 20, 200], ['redder', (c) => c.red >= 20, 250], ['artiest', (c) => c.show >= 60, 200], ['poolheld', (c) => c.ijs >= 12, 150], ['postbode', (c) => c.pak >= 25, 150], ['zwever', (c) => c.glij >= 1, 100], ['taai', (c) => c.over >= 5, 200], ['onverwoestbaar', (c) => c.over >= 12, 600], ['marathon', (c) => c.eind >= 15, 300], ['knots', (c) => c.chaos >= 10, 150], ['echt', (c) => c.echt >= 10, 200], ['ploeg', (c) => c.samen >= 5, 100], ['vloot', (c, p) => Object.keys(p.v).length >= 4, 300], ['alles', (c, p) => Object.keys(p.v).length >= VLIEG.length, 2000]
];
const G = (n, a, b) => Math.max(a, Math.min(b, Number.isFinite(Number(n)) ? Number(n) : 0)), H = (n) => Math.round(n), heeft = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const nieuwV = (i) => ({ up: [0, 0, 0, 0, 0, 0], k: [[2, 0, 1], [3, 0, 1], [1, 7, 2], [8, 0, 1], [0, 7, 2], [0, 3, 1], [0, 2, 3], [0, 5, 2], [0, 3, 1], [2, 1, 5], [1, 2, 1], [2, 0, 1]][i] || [0, 3, 1], nm: '' });   // k = [romp, streep, soort streep]
export function nieuwP() { return { m: 40, v: { mug: nieuwV(0) }, kies: 'mug', inv: { motor: 1, blus: 1, plak: 1, olie: 1, zeker: 1, eten: 3, drink: 3, zak: 2 }, rep: 3.5, ster: 0, c: {}, log: [], dag: {}, pr: [], best: 0 }; }
/* alles wat binnenkomt weer netjes maken (een oude spaarpot, of een van een gast) */
export function netP(o) {
  const n = nieuwP(), p = o && typeof o === 'object' && !Array.isArray(o) ? o : n; const u = { ...n, m: H(G(p.m ?? n.m, 0, 1e9)), rep: G(p.rep ?? 3.5, 1, 5), ster: H(G(p.ster, 0, 1e6)), best: G(p.best, 0, 100), v: {}, inv: {}, c: {} };
  VLIEG.forEach((x, i) => { const y = p.v && heeft(p.v, x.id) ? p.v[x.id] : x.prijs ? null : nieuwV(i); if (!y) return; const k = Array.isArray(y.k) ? y.k : nieuwV(i).k; u.v[x.id] = { up: UP.map((_, j) => H(G(y.up?.[j], 0, UPMAX))), k: [H(G(k[0], 0, KLEUR.length - 1)), H(G(k[1], 0, KLEUR.length - 1)), H(G(k[2], 0, STREEP.length - 1))], nm: String(y.nm || '').slice(0, 14) }; });
  for (const k of Object.keys(PRIJS)) { const v = H(G((p.inv || n.inv)[k], 0, MAXINV)); if (v) u.inv[k] = v; } for (const k of TEL) { const v = G(p.c?.[k], 0, 1e9); if (v) u.c[k] = v; }
  u.kies = heeft(u.v, p.kies) ? p.kies : 'mug'; u.log = Array.isArray(p.log) ? p.log.slice(0, 40) : []; u.pr = Array.isArray(p.pr) ? PREST.map((x) => x[0]).filter((k) => p.pr.includes(k)) : []; u.dag = p.dag && typeof p.dag === 'object' ? { d: String(p.dag.d || '').slice(0, 10), s: H(G(p.dag.s, 0, 1000)) } : {}; if (p.les) u.les = 1; if (VELD.some(([k, n]) => n && k === p.plek && u.ster >= n)) u.plek = p.plek; u.kast = kastVan(p.kast); const po = netPop(p.pop, u.kast), ro = netPop(p.robin, u.kast); if (po) u.pop = po; if (ro) u.robin = ro; return u;
}
const eis = (ja, t) => { if (!ja) throw new Error(t); };
export const FOUT = { geld: 'Je hebt niet genoeg munten.', al: 'Deze heb je al.', vol: 'Meer kun je er niet meenemen.', max: 'Dit onderdeel is al zo goed als het kan.', niet: 'Dit vliegtuig heb je nog niet.', wat: 'Dit bestaat niet.' };
export function koop(p, a) {
  if (a.wat === 'v') { const i = VLIEG.findIndex((x) => x.id === a.id); eis(i >= 0, FOUT.wat); eis(!heeft(p.v, a.id), FOUT.al); eis(p.m >= VLIEG[i].prijs, FOUT.geld); p.m -= VLIEG[i].prijs; p.v[a.id] = nieuwV(i); p.kies = a.id; }
  else if (a.wat === 'up') { eis(heeft(p.v, a.id), FOUT.niet); const i = UP.indexOf(a.k), y = p.v[a.id]; eis(i >= 0, FOUT.wat); eis(y.up[i] < UPMAX, FOUT.max); const g = upPrijs(vlieg(a.id), i, y.up[i]); eis(p.m >= g, FOUT.geld); p.m -= g; y.up[i]++; }
  else if (a.wat === 'inv') { eis(heeft(PRIJS, a.k), FOUT.wat); eis((p.inv[a.k] || 0) < MAXINV, FOUT.vol); eis(p.m >= PRIJS[a.k], FOUT.geld); p.m -= PRIJS[a.k]; p.inv[a.k] = (p.inv[a.k] || 0) + 1; }
  else if (a.wat === 'kies') { eis(heeft(p.v, a.id), FOUT.niet); p.kies = a.id; }
  else if (a.wat === 'verf') { eis(heeft(p.v, a.id), FOUT.niet); const y = p.v[a.id], k = Array.isArray(a.k_) ? a.k_ : y.k; y.k = [H(G(k[0], 0, KLEUR.length - 1)), H(G(k[1], 0, KLEUR.length - 1)), H(G(k[2], 0, STREEP.length - 1))]; if (typeof a.nm === 'string') y.nm = a.nm.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 14).trim(); }
  else if (a.wat === 'pop') { const k = p.kast || (p.kast = []), n = netPop(a.pop, k); eis(n, FOUT.wat); if (a.rob) p.robin = n; else p.pop = n; }
  else if (a.wat === 'kleed') { const k = p.kast || (p.kast = []), x = [...HOED.map((q) => ['h:' + q[0], q[1]]), ...KLEED.map((q) => ['k:' + q[0], q[1]])].find((q) => q[0] === a.k); eis(x && x[1], FOUT.wat); eis(!k.includes(a.k), FOUT.al); eis(p.m >= x[1], FOUT.geld); p.m -= x[1]; k.push(a.k); }
  else eis(false, FOUT.wat); return p;
}
/* ---------- na een vlucht ---------- */
/* ng = een echte noodlanding (het spel vroeg erom, of alle motoren waren stuk), vl = welk deel van de passagiers veilig buiten kwam */
export const punten = (l) => { if (l.ng) return H(45 * (1 - G((l.vy - 14) / 46, 0, 1)) + 35 * G(l.vl ?? 1, 0, 1) + 20 * G(l.romp / 100, 0, 1)); const z = l.nood ? 0 : 45 * (1 - G((l.vy - 9) / 38, 0, 1)); return H(z + (l.nood ? 0 : 20 * G(l.mid, 0, 1)) + 10 * G(l.tijd ?? 1, 0, 1) + 25 * G(l.romp / 100, 0, 1)); };
export const sterren = (l) => { const n = Math.max(1, Math.min(5, Math.ceil((punten(l) + 6) / 21))); return l.ng ? ((l.vl ?? 1) < .999 ? Math.min(4, n) : n) : l.nood ? Math.min(2, n) : n; };
export const VRAAG = { leeg: 1, pax: 1, vracht: 1 };
const bed = (o, keer) => Object.keys(PRIJS).reduce((s, k) => s + H(G(o?.[k], 0, 99)) * PRIJS[k] * keer, 0);
export const repKost = (v, romp, n) => H((100 - G(romp, 0, 100)) / 100 * 16 * v.bet + n * 4 * v.bet);
/* u = wat er gebeurde: { v, mo gewoon|chaos|echt, xc, pr 0..2, la leeg|pax|vracht, gv 0..2, soort vlucht|eind|over|dag|les, naar, crash, sec, land [{ vy, mid, nood, romp, sec, tv, n, tijd }], fix, gaf, glij, romp, op, bd, bk, rk, samen, deel, kl opdracht, tk [gedaan, van hoeveel], wtr landingen op het water, bz 1 als een bijzondere passagier het naar de zin had }
   pb420: een reparatie brengt altijd iets op, iets geven geeft meteen fooi, elke landing heeft een vast bedrag en bij samen vliegen krijgt de eigenaar de helft van de gebruikte spullen terug
   eigen = van wie het vliegtuig is (die betaalt de spullen en de reparatie). Geeft { regels, munt, ster, nieuw, op (wat de gebruikte spullen waard waren) } en past p aan. maxSec: hoe lang het hooguit geduurd kan hebben */
export function verwerk(p, u, maxSec, nu) {
  const v = vlieg(u.v), les = u.soort === 'les', R = [], eigen = !u.gast, D = Array.isArray(u.land) ? u.land.slice(0, 60) : []; let over = G(maxSec, 0, 7200), basis = 0, neer = 0, op = 0, pax = 0, fooi = 0, taak = 0, nood = 0, veilig = 0, beste = 0, st = 0, n5 = 0, tv = 0, tn = 0; const mk = (u.mo === 'echt' ? 1.4 : u.mo === 'chaos' ? (u.xc ? 1.25 : 1.15) : 1) * [.85, 1, 1.25][H(G(u.pr, 0, 2))];
  for (const l0 of D) {
    const l = { vy: G(l0.vy, 0, 99), mid: G(l0.mid, 0, 1), nood: !!l0.nood, romp: G(l0.romp, 0, 100), tijd: G(l0.tijd ?? 1, 0, 1), ng: !!(l0.nood && l0.ng), vl: G(l0.vl ?? 1, 0, 1) }, s = Math.min(G(l0.sec, 0, 1500), over); over -= s; const x = sterren(l), b = 11 * v.bet * s / 60 * mk; st += x; if (x === 5) n5++; if (punten(l) > beste) beste = punten(l); basis += b * [0, .4, .65, .85, 1, 1.25][x]; taak += b; if (!l.nood || l.ng) neer += 20 * Math.min(1, s / 60); if (l.ng) { nood += b * .7 * l.vl; if (l.vl > .999) veilig = 1; }
    if (u.la === 'vracht') pax += b * (v.laad ? .95 : .65) * (l.nood && !l.ng ? .4 : 1); else if (u.la === 'pax') { const n = Math.min(v.st, H(G(l0.n, 0, 99))), t = G(l0.tv, 0, 100); pax += b * 1.25 * n / v.st * (.35 + t / 100 * .9) * [.85, 1, 1.35][H(G(u.gv, 0, 2))] * (l.nood && !l.ng ? .5 : 1); if (t > 72) fooi += b * .45 * n / v.st * (t - 72) / 28; tv += t; tn++; }
  }
  if (u.crash && !D.length) basis += 11 * v.bet * Math.min(G(u.sec, 0, 1500), over) / 60 * .12; const lang = G(maxSec, 0, 7200), fix = Math.min(H(G(u.fix, 0, 999)), Math.ceil(lang / 7)), gaf = Math.min(H(G(u.gaf, 0, 999)), Math.ceil(lang / 3)), klus = fix * 5 * v.bet ** .75, tk = Array.isArray(u.tk) && u.kl && v.taak ? [H(G(u.tk[0], 0, 99)), H(G(u.tk[1], 1, 99))] : null; if (tk) tk[0] = Math.min(tk[0], tk[1]);
  const deel = u.samen ? G(u.deel ?? 1, .75, 1.25) : 1, zet = (k, x) => { x = H(x); if (x) R.push([k, x]); return x; }; let g = 0; if (!les) { fooi += Math.min(gaf, Math.ceil(lang / 8)) * 3; g += zet('vlucht', basis * deel); g += zet('landing', neer); g += zet(u.la === 'vracht' ? 'lading' : 'kaartje', pax * deel); g += zet('fooi', fooi * deel); if (tk) g += zet('taak', taak * (v.taak === 'pak' || v.taak === 'ijs' ? .8 : 1.5) * tk[0] / tk[1] * deel); g += zet('nood', nood * deel); if (u.bz && tn) g += zet('bijz', taak * .35 * deel); g += zet('klus', klus * deel); }
  if (eigen && !les) {
    for (const k of Object.keys(PRIJS)) op += Math.min(H(G(u.op?.[k], 0, 99)), H(G((p.inv[k] || 0) + G(u.bd?.[k], 0, 99) + G(u.bk?.[k], 0, 99), 0, 999))) * PRIJS[k]; if (u.samen) g += zet('terug', op / 2);
    const kost = bed(u.bd, 1.5) + bed(u.bk, .8); if (kost) g -= -zet('bestel', -Math.min(kost, p.m + g)); const rk = Math.min(H(G(u.rk, 0, 1e6)), p.m + g); if (rk > 0) g += zet('tussen', -rk);
    const rep = Math.min(repKost(v, u.crash ? 0 : u.romp, 0), H(Math.max(0, g) * .6)); if (rep > 0) g += zet('schade', -rep);   // nooit meer dan een deel van wat je verdiende: je kunt niet vastlopen
    for (const k of Object.keys(PRIJS)) { const n = H(G((p.inv[k] || 0) + H(G(u.bd?.[k], 0, 99)) + H(G(u.bk?.[k], 0, 99)) - H(G(u.op?.[k], 0, 99)), 0, MAXINV)); if (n) p.inv[k] = n; else delete p.inv[k]; }
  }
  if (les && !p.c.vl && !p.les) { g += zet('les', 30); p.les = 1; }
  /* pb421: je blijft staan waar je landde, en daar vertrek je de volgende keer weer. De poolvlucht, de les en de vlucht van vandaag tellen niet mee */
  const eind_ = u.soort === 'eind' || u.soort === 'over'; if (eigen && D.length && (eind_ || (u.soort === 'vlucht' && !u.crash && !D[D.length - 1].nood && !(u.kl && v.taak === 'ijs')))) { const w = String((eind_ ? u.waar : u.naar) || ''); if (open(p).includes(w)) { if (w === 'polder') delete p.plek; else p.plek = w; } }
  const c = p.c, tel = (k, n) => { if (n) c[k] = (c[k] || 0) + n; }; if (!les) {
    tel('vl', D.length); tel('ster5', n5); tel('fix', fix); tel('gaf', gaf); tel('nood', D.some((l) => l.nood) ? 1 : 0); tel('veilig', veilig); tel('plons', D.length ? Math.min(D.length, H(G(u.wtr, 0, 99))) : 0); if (tk && D.length) tel(v.taak, tk[0]); tel('glij', u.glij && D.length ? 1 : 0); tel('sec', H(lang)); if (D.length) { if (u.mo === 'chaos') tel('chaos', 1); if (u.mo === 'echt') tel('echt', 1); if (u.samen) tel('samen', 1); } if (u.la === 'pax') tel('pax', D.reduce((s, l) => s + Math.min(v.st, H(G(l.n, 0, 99))), 0));
    if (u.soort === 'over') c.over = Math.max(c.over || 0, D.length); if (u.soort === 'eind') c.eind = Math.max(c.eind || 0, Math.floor(lang / 6) / 10); p.ster += st; if (beste > p.best) p.best = beste; if (tn && eigen) p.rep = Math.round(G(p.rep * .85 + (1 + tv / tn / 25) * .15, 1, 5) * 100) / 100;
    if (eigen && u.crash && u.la === 'pax') p.rep = Math.round(G(p.rep - .15, 1, 5) * 100) / 100;
    p.log.unshift({ at: nu, v: v.id, n: String(u.naar || ''), s: D.length ? H(st / D.length) : 0, m: 0, so: u.soort, mo: u.mo, k: D.length, sec: H(lang), cr: u.crash ? 1 : 0, sa: u.samen ? 1 : 0 }); p.log.length = Math.min(p.log.length, 40);
  }
  const nieuw = []; for (const [k, f, b] of PREST) if (!p.pr.includes(k) && f(new Proxy(c, { get: (o, x) => o[x] || 0 }), p)) { p.pr.push(k); nieuw.push(k); g += zet('prijs', b); } p.m = Math.max(0, p.m + g); if (!les && p.log[0]) p.log[0].m = g;
  return { regels: R, munt: g, ster: D.length ? Math.round(st / D.length) : 0, best: beste, land: D.length, nieuw, fix, ster5: n5, op };
}
export const dagScore = (u) => { const l = u.land?.[0]; if (!l) return 0; return H(G(punten({ ...l, vy: G(l.vy, 0, 99), mid: G(l.mid, 0, 1), romp: G(l.romp, 0, 100), tijd: G(l.tijd, 0, 1) }), 0, 100) * 6.5 + G(l.tv, 0, 100) * 2.5 + Math.min(100, G(u.fix, 0, 99) * 20)); };
/* ---------- een vlucht beginnen ---------- */
export const open = (p) => VELD.filter(([, n]) => p.ster >= n).map(([k]) => k);
const kies1 = (l, x) => (l.includes(x) ? x : l[0]), naarZaad = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h % 1e9; };
/* de keuzes van het voorbereidingsscherm, netjes gemaakt. af = waar je vertrekt (pb421). Koos je een plek toen je nog ergens anders was en sta je daar nu zelf, dan wordt het de volgende plek op de kaart */
export const keus = (w, p) => { const l = open(p), u = { soort: kies1(['vlucht', 'eind', 'over'], w?.soort), mo: kies1(['gewoon', 'chaos', 'echt'], w?.mo), du: kies1([3, 6, 10], Number(w?.du)), la: kies1(['pax', 'leeg', 'vracht'], w?.la), kl: 0, wt: 0, gv: H(G(w?.gv ?? 1, 0, 2)), pr: H(G(w?.pr ?? 1, 0, 2)), doel: kies1(l, w?.doel), xc: 0, co: 0 }; if (u.mo === 'chaos') u.xc = w?.xc ? 1 : 0; if (u.mo === 'echt') u.co = w?.co ? 1 : 0; const v = vlieg(p.kies); if (v.drijf) u.wt = H(G(w?.wt, 0, 2)); if (v.taak && u.soort === 'vlucht') u.kl = w?.kl === undefined ? (v.laad ? 0 : 1) : w.kl ? 1 : 0; u.af = p.plek || 'polder'; if (u.doel === u.af && l.length > 1 && w?.af !== u.af) u.doel = l[(l.indexOf(u.af) + 1) % l.length]; if (u.kl && v.taak === 'ijs') u.af = 'sneeuw'; return u; };
/* wat er met een opdracht meegaat ligt vast */
export const lading = (o, v) => (o.kl ? (v.taak === 'pak' || v.taak === 'ijs' ? 'vracht' : 'leeg') : o.la);
/* alles wat de vlucht zelf nodig heeft (zie nieuw() in js/maydayvlucht.js) */
export function startO(p, w, seed) { const v = p.v[p.kies], k_ = keus(w, p); return { ...k_, doel: k_.kl && vlieg(p.kies).taak === 'ijs' ? 'sneeuw' : k_.doel, la: lading(k_, vlieg(p.kies)), v: p.kies, up: [...v.up], k: [...v.k], nm: v.nm, nw: 1, velden: open(p), seed: seed >>> 0, inv: { ...p.inv }, rep: p.rep, munt: p.m, tijd: [1, 1, 1, 0, 2, 3][seed % 6] }; }
export const lesO = (p) => ({ ...startO(p, { soort: 'vlucht', mo: 'gewoon', du: 3, la: 'leeg', pr: 0, doel: 'polder' }, 4711), soort: 'les', af: 'polder', doel: 'polder', v: 'mug', up: [0, 0, 0, 0, 0, 0], k: p.v.mug?.k || [2, 0, 1], nm: '', inv: { motor: 9 }, munt: 0, tijd: 1 });
/* de vlucht van vandaag: voor iedereen precies dezelfde */
export function dagO(d) { const z = naarZaad('mayday' + d), i = z % 6, n = nieuwV(i); return { soort: 'dag', mo: z % 5 === 3 ? 'chaos' : 'gewoon', xc: 0, du: 3, la: 'pax', gv: 1, pr: 1, co: 0, af: 'polder', doel: VELD[(z >> 4) % 6][0], v: VLIEG[i].id, up: [1, 1, 1, 1, 2, 1], k: n.k, nm: '', velden: VELD.map(([k]) => k), seed: z, inv: { motor: 2, blus: 2, plak: 2, olie: 2, zeker: 2, raam: 1, dooi: 1, band: 1, eten: 6, drink: 6, deken: 3, zak: 3, kit: 1 }, rep: 4, munt: 0, tijd: [1, 0, 2, 3][(z >> 7) % 4] }; }
export const dagVan = (nu) => new Date(nu).toISOString().slice(0, 10);
