/* Wobbly Neighbours: wie er allemaal rondloopt. De server laat de bewoners, eenden en trein bewegen, zodat iedereen hetzelfde ziet; op het beginscherm doet de browser dat zelf. Weet niets van tekenen.
   De zinnen staan hier in het Nederlands; het spel vertaalt ze. */
import { Bots } from './wobblybots.js?v=1.0.4';
import { hoekNaar } from './wobblyloop.js?v=1.0.1';
import { THUIS, thuisPlek } from './wobblybinnen.js?v=1.0.0';
export { UITERLIJK, popOk, popZomaar } from './wobblylijf.js?v=1.0.0';
const klem = (v, a, b) => Math.max(a, Math.min(b, v));
/* nummers: 1 tot 9 en 30 tot 99 bewoners, 10 tot 29 eenden, vanaf 100 spelers */
export const isBewoner = (id) => id < 10 || (id >= 30 && id < 100);
export const BEWONER = [
  { id: 1, s: 'reiger', w: 'buiten', v: 2, praat: ['Goedemorgen! Of middag. Ik bezorg, ik kijk niet op de klok.', 'Ik heb een pakketje voor nummer 12, maar nummer 12 wiebelt steeds weg.', 'Visje over? Nee? Dan ga ik weer.'], doelen: [[56, 97], [62, 115.4], [40, 115.4], [72, 102.6], [87, 90], [62, 65.4], [36, 65.4]] },
  { id: 2, s: 'egel', w: 'buiten', v: 1.4, praat: ['Pas op voor mijn stekels. Ik kan er zelf ook niet bij.', 'In het park is het rustig, tot de eenden wakker worden.'], doelen: [[121.5, 90], [134, 75.4], [151, 79], [151.5, 97], [133, 103.5], [144, 113.6], [120, 88]] },
  { id: 3, s: 'kat', w: 'buiten', v: 1.7, praat: ['Miauw. Dat betekent: dit plein is van mij.', 'Ik heb dat bloempotje niet omgegooid. Dat deed de wind.'], doelen: [[71, 80], [46.8, 79], [62, 95], [52.5, 97], [70, 94], [84.6, 92.5]] },
  { id: 4, s: 'eend', w: 'buiten', v: 1.5, praat: ['Kwak! Ik bedoel: dag buur!', 'De school heet De Knikker, maar niemand mag er knikkeren. Snap jij het?'], doelen: [[112, 90.5], [104.5, 86], [104.5, 66], [132, 53.6], [111.6, 56], [104.5, 110]] },
  { id: 5, s: 'oma', w: 'buiten', v: 1.1, praat: ['Slaap jij in een doos? Ach kind. In mijn tijd hadden we niet eens een doos.', 'Als je tegen mijn huis loopt, rinkelt mijn servies. Graag nog een keer!'], doelen: [[40, 142.5], [76, 142.5], [60, 155.6], [12, 142.5], [55, 166]] },
  { id: 6, s: 'buur', w: 'buiten', v: 1.5, praat: ['Mooi weertje om niks te doen, toch?', 'Ik woon scheef. Of de straat staat scheef. Eén van de twee.'], doelen: [[180, 82.5], [170, 100.5], [190, 100.5], [167, 82.5], [180, 116], [176, 64.9]] },
  { id: 7, s: 'kok', w: 'snack', v: 0, praat: ['Welkom bij De Wiebel! Alles wiebelt hier, behalve de friet.', 'Bestellen kan nog niet. De frituur moet nog opwarmen.', 'Die flipperkast? Die is al stuk sinds 1998.', 'Hier, een bakje restjes. Anders gooi ik het toch weg.', 'Eet smakelijk! Ze zijn een beetje krom, net als de buurt.', 'De restjes zijn op. Over een tijdje heb ik weer wat.'], vrij: 3, doelen: [[4.3, 1.75]] },
  { id: 8, s: 'konijn', w: 'zieken', v: 0, praat: ['Dag! Ik ben Flap. Waar doet het pijn? Nergens? Mooi zo.', 'Eten en slapen, daar knap je van op. En van pleisters.', 'Op de bedden springen mag niet. Ik heb het getest.', 'Val je vaak flauw, dan kost het een paar Wiebels. Uitrusten is gratis.'], doelen: [[4.1, 7.85]] },
  { id: 9, s: 'vos', w: 'makelaar', v: 0, praat: ['Vos & Zoon, goedendag! De zoon is er niet. Die heb ik verzonnen.', 'Scheve muren? Dat noemen wij karakter.', 'Dit huis is heel rustig gelegen. Behalve als de trein komt.', 'Tachtig procent terug als je weggaat. Bijna niemand gaat weg. Hoop ik.'], doelen: [[3.9, 1.35]] },
  { id: 30, s: 'wasbeer', w: 'rommel', v: 0, praat: ['Psst! Heb je iets? Ik koop alles. Behalve eenden.', 'Ringo is de naam, rommel is mijn vak.'], doelen: [[7.7, 4.6]] }
];
/* waar de eenden zwemmen: midden, en hoe ver ze daarvandaan gaan */
export const EEND = [[97, 40, 2, 9], [98, 50, 2, 6], [96.5, 105, 1.5, 8], [97, 142, 1.5, 9], [136, 88, 5, 4], [138, 91, 5, 3], [132, 90, 3, 3], [97, 182, 2, 7]].map(([x, y, w, h], i) => ({ id: 10 + i, mx: x, my: y, w, h }));
export const TREIN = { begin: -60, eind: 245, snel: 15 };
export class Volk {
  constructor(buiten, r = Math.random) {
    this.r = r; this.w = buiten; this.bots = new Bots(buiten); this.l = BEWONER.map((b) => ({ ...b, x: b.doelen[0][0], y: b.doelen[0][1], k: b.w !== 'buiten' ? Math.PI / 2 : 1, sn: 0, wacht: r() * 3, pad: null, werk: b.w, tt: 120 + r() * 600 })); /* wie er binnen bij een bewoner is, en hoe laat het is: dat vult de server in */ this.bezet = () => false; this.uur = 12;
    this.eenden = EEND.map((e) => ({ ...e, x: e.mx, y: e.my, k: r() * 6, t: r() * 9, sn: .55 })); this.trein = { x: TREIN.begin, om: false, wacht: 9 }; this.boten = buiten.dingen.filter((d) => /boot$/.test(d.t)).map((d) => d.mt);
  }
  /* spelers: [{ x, y }] die buiten lopen: daar stopt een bewoner even voor */
  stap(dt, spelers) {
    for (const v of this.l) {
      v.sn = 0; if (v.met) { v.wacht = Math.max(v.wacht, .5); continue; } if (v.wacht > 0) { v.wacht -= dt; continue; } v.tt -= dt;
      if (this.ritme(v)) continue; if (!v.v) { v.wacht = 2; continue; }
      /* naar iemand toe lopen om iets te vragen */
      if (v.achter) { const p = v.achter.wie(); if (!p || (v.achter.duur -= dt) < 0) { v.achter = v.pad = null; v.wacht = 1; continue; } if (Math.hypot(p.x - v.x, p.y - v.y) < 1.55) { const q = v.achter; v.achter = v.pad = null; v.k = Math.atan2(p.y - v.y, p.x - v.x); v.wacht = 10; q.er(v); continue; } if ((v.plan = (v.plan || 0) - dt) <= 0 || !v.pad) { v.plan = .9; v.pad = this.bots.pad(v.x, v.y, p.x, p.y); if (!v.pad) { v.achter = null; v.wacht = 1; continue; } } }
      if (!v.pad) { const d = v.doelen[Math.floor(this.r() * v.doelen.length)]; if (Math.hypot(d[0] - v.x, d[1] - v.y) > 2) v.pad = this.bots.pad(v.x, v.y, d[0], d[1]); if (!v.pad) v.wacht = 1; continue; }
      const q = v.pad[0], dx = q[0] - v.x, dy = q[1] - v.y, a = Math.hypot(dx, dy); if (a < .12) { v.pad.shift(); if (!v.pad.length) { v.pad = null; if (v.huis_) { v.huis_ = 0; this.naarBinnen(v, 1); } else if (!v.achter) v.wacht = 2 + this.r() * 6; } continue; }
      const vx = v.x + dx / a * .5, vy = v.y + dy / a * .5; if (v.door > 0) v.door -= dt; else if (spelers.some((p) => Math.abs(p.x - vx) < .62 && Math.abs(p.y - vy) < .62 && Math.hypot(p.x - vx, p.y - vy) < .62)) { /* staat iemand heel lang in de weg, dan zoekt hij een ander doel; en wie naar huis wil, glipt er dan langs */ v.klem = (v.klem || 0) + dt; if (v.klem > 4) { v.klem = 0; v.huis_ = 0; v.pad = null; v.wacht = .5; v.door = 3; } continue; }
      v.klem = 0; v.sn = v.v; v.x += dx / a * v.v * dt; v.y += dy / a * v.v * dt; v.k = hoekNaar(v.k, Math.atan2(dy, dx), dt * 7);
    }
    for (const e of this.eenden) {
      e.t += dt; e.k += Math.sin(e.t * .7 + e.mx) * dt * .8; const dx = e.mx - e.x, dy = e.my - e.y; if (Math.abs(dx) > e.w || Math.abs(dy) > e.h) e.k = hoekNaar(e.k, Math.atan2(dy, dx), dt * 2.4); e.x += Math.cos(e.k) * .55 * dt; e.y += Math.sin(e.k) * .55 * dt;
      for (const b of this.boten) { const q = Bots.in_(b, e.x, e.y, .45); if (q) { e.x += q[1] * q[0]; e.y += q[2] * q[0]; e.k = hoekNaar(e.k, Math.atan2(q[2], q[1]), dt * 3); } } if (e.mx < 103) e.x = klem(e.x, 92.8, 101.2);   // om de boten heen zwemmen
    }
    return this.treinStap(dt);
  }
  /* elke bewoner heeft een eigen huis. 's Nachts zijn ze thuis, en overdag zo nu en dan even. Wie in een winkel werkt, is daar overdag; Ringo slaapt juist 's ochtends uit */
  hoort(v) { const u = this.uur; if (v.id === 30) return u >= 6 && u < 10; return u >= 23 || u < 7; }
  naarBinnen(v, in_) { const q = THUIS[v.id]; if (in_) { const p = thuisPlek(v.id); Object.assign(v, { w: 'b' + v.id, x: p.x, y: p.y, k: 1.2, pad: null, tt: 150 + this.r() * 210, wacht: 1 }); } else if (v.werk === 'buiten') Object.assign(v, { w: 'buiten', x: q.d[0], y: q.d[1], k: Math.PI / 2, pad: null, tt: 360 + this.r() * 540, wacht: .5 }); else Object.assign(v, { w: v.werk, x: v.doelen[0][0], y: v.doelen[0][1], k: Math.PI / 2, tt: 300, wacht: 1 }); this.om?.(v); }
  /* geeft true als er deze tik iets aan zijn plek verandert */
  ritme(v) {
    const moet = this.hoort(v), thuis = v.w === 'b' + v.id; if (v.achter) return false; if (thuis) { if (moet || v.tt > 0 || this.bezet(v.w)) { if (!moet && v.tt <= 0) v.tt = 20; return true; } this.naarBinnen(v, 0); return true; }
    if (v.werk !== 'buiten') { if (!moet || this.bezet(v.werk)) return false; this.naarBinnen(v, 1); return true; }
    if ((moet || v.tt < 0) && !v.huis_ && !v.pad) { const d = THUIS[v.id].d; v.pad = this.bots.pad(v.x, v.y, d[0], d[1]); if (v.pad?.length) v.huis_ = 1; else v.tt = 60; } return false;
  }
  /* bij het opstarten: wie nu thuis hoort te zijn, is dat meteen */
  begin(u) { this.uur = u; for (const v of this.l) if (this.hoort(v)) this.naarBinnen(v, 1); }
  /* geeft true als de trein net vertrekt */
  treinStap(dt) { const T = this.trein; if (T.wacht > 0) { T.wacht -= dt; if (T.wacht > 0) return false; T.om = this.r() < .5; T.x = T.om ? TREIN.eind : TREIN.begin; return true; } T.x += (T.om ? -1 : 1) * TREIN.snel * dt; if (T.x > TREIN.eind + 1 || T.x < TREIN.begin - 2) T.wacht = 35 + this.r() * 40; return false; }
  /* iemand praat met een bewoner: die draait zich om en zegt de volgende zin (of zin n). Geeft het nummer van de zin */
  praat(id, x, y, n) { const v = this.l.find((q) => q.id === id); if (!v) return -1; if (n === undefined) v.n = ((v.n ?? -1) + 1) % (v.vrij || v.praat.length); v.k = Math.atan2(y - v.y, x - v.x); v.wacht = Math.max(v.wacht || 0, 4.5); return n ?? v.n; }
}
