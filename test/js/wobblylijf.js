/* Wobbly Neighbours: alles wat bij één poppetje hoort: hoe je eruitziet, hoe je je voelt, honger, energie en wat het ziekenhuis kost. De server en de browser gebruiken dit allebei. Weet niets van tekenen. */
/* uiterlijk: één cijfer per onderdeel, en dan drie cijfers leeftijd. Vanaf KLEREN kun je het later bij je doos wisselen. Alles hieronder is oud en heeft iedereen; wat je later koopt, komt achteraan */
export const DEEL = ['huid', 'kapsel', 'haar', 'jas', 'broek', 'schoen', 'hoofd', 'gezicht', 'hals'], UITERLIJK = [7, 10, 9, 8, 5, 5, 6, 6, 5], KLEREN = 3, JONG = 4, OUD = 110;
const N = UITERLIJK.length, ALT = /^[0-6][0-5][0-6][0-3]$/;
export const leeftijd = (p) => Number(String(p).slice(N)) || 25, metLeeftijd = (p, j) => p.slice(0, N) + String(Math.max(JONG, Math.min(OUD, Math.round(j)))).padStart(3, '0');
export const popOk = (s) => typeof s === 'string' && s.length === N + 3 && /^\d+$/.test(s) && UITERLIJK.every((n, i) => +s[i] < n) && +s.slice(N) >= JONG && +s.slice(N) <= OUD;
/* de eerste poppetjes hadden maar vier cijfers: die houden hun gezicht en krijgen de sjaal die ze al om hadden */
export const popAlt = (s) => typeof s === 'string' && ALT.test(s), popNieuw = (s) => (popOk(s) ? s : popAlt(s) ? s + '00001025' : '');
export const popZomaar = (r = Math.random) => { const k = (n) => Math.floor(r() * n), p = UITERLIJK.map(k); for (let i = 6; i < 9; i++) if (r() < .45) p[i] = 0; return p.join('') + String(r() < .15 ? JONG + k(14) : r() < .2 ? 65 + k(46) : 18 + k(47)).padStart(3, '0'); };
/* alleen andere kleren aan? Dan mag het bij je doos */
export const zelfdeLijf = (a, b) => a.slice(0, KLEREN) === b.slice(0, KLEREN) && a.slice(N) === b.slice(N);

/* gevoelens, en twee dingen die iedereen ook aan je ziet. Dit nummer gaat mee in elk beeld van de server */
export const GEVOEL = { blij: 1, verdrietig: 2, boos: 3, moe: 4, verbaasd: 5 }, EET = 6, FLAUW = 7, GEVOEL_DUUR = 15e3;
/* honger en energie gaan van 100 naar 0. Alleen als je rondloopt: wie weg is, krijgt geen honger en rust uit in zijn doos */
export const HONGER = 100 / 7200, ENERGIE = 100 / 10800, DRUK = 1.6, WEG_RUST = 100 / 3600e3, SLAAP = 100 / 180, LAAG = 20;
/* de kok geeft af en toe restjes friet weg, als je trek hebt */
export const FRIET = { erbij: 40, onder: 75, wacht: 20 * 60e3, duur: 4200 };
/* flauwvallen: eerst een tel op de grond, dan in een ziekenhuisbed */
export const VAL = 4600, BED = 2600, HALF = 50;
export const BEGINGELD = 100, GRATIS = 3, PER_DAG = 24 * 3600e3;
/* n = de hoeveelste keer. De eerste keren zijn gratis, daarna gaat de prijs heel langzaam omhoog */
export const prijs = (n) => (n <= GRATIS ? 0 : Math.min(40, 5 + (n - GRATIS - 1) * 2));
/* elke dag zonder flauwvallen telt er weer één minder mee */
export const keren = (n, at, nu) => Math.max(0, (n || 0) - Math.max(0, Math.floor((nu - (at || 0)) / PER_DAG)));
