/* Mayday Madness: de cabine en wie erin loopt. Alleen rekenen, geen scherm (tekenen: js/maydaycabine.js).
   plan() = waar alles staat, in passen van links (staart) naar rechts (neus). Loper = iemand die loopt en iets doet. Maat = de medespeler van de computer als je alleen speelt: die vliegt, of die helpt en repareert. */
import { G, doe, heeft, hoogte, vanzelf, WENS, DEELVAN, PAX } from './maydayvlucht.js?v=1.0.1';
import { vlieg } from './maydayregels.js?v=1.0.1';
export const MAAT = 'maat', STEEK = 3.2;
const bak = new Map();
export function plan(o) {
  const sl = o.v + o.la, al = bak.get(sl); if (al) return al; const P = vlieg(o.v), pax = PAX(o), n = pax ? P.st : Math.min(8, Math.max(3, P.st)), groot = P.st >= 6, Q = { pax, vol: P.st >= 10 ? 6 : 3, kar: P.st >= 10, st: [], motor: [], keuken: [9.4] }; Q.stuur = 2; Q.lading = 5.1; let x = 12.6; if (groot && pax) { Q.wc = x + .5; x += 2.6; }
  // de Kolos heeft twee verdiepingen: sd = op welke verdieping een stoel staat, kd hetzelfde voor de keukens
  if (P.id === 'kolos') { Q.dek = 1; Q.trap = x + 1.3; x += 3; Q.b0 = Q.trap - 2; Q.sd = Array.from({ length: n }, (_, i) => (pax && i >= n / 2 ? 1 : 0)); }
  Q.a = x; const nr = Q.dek && pax ? n / 2 : n, half = Math.ceil(nr / 2); for (let i = 0; i < nr; i++) { if (i === half) { if (P.st >= 10 && pax) { Q.keuken.push(x + 1.6); x += 3.4; } Q.lek = x + 1.1; x += 2.2; } Q.st.push(x + STEEK / 2); x += STEEK; } Q.b = x; Q.kd = Q.keuken.map(() => 0); if (Q.dek) { if (pax) { Q.st.push(...Q.st); Q.keuken.push(Q.keuken[1]); Q.kd.push(1); } Q.b1 = x + .6; }
  x += .4; for (let e = 0; e < P.mot; e++) { Q.motor.push(x + 1); x += 2.1; } Q.stroom = x + 1.1; Q.wiel = x + 3.4; x += 4.8; Q.deur = x; Q.pil = x + 4.4; Q.L = x + 7.2; Q.van = 1; Q.tot = Q.deur + 1.8; Q.raam = Q.st[Math.floor(n * .3)]; Q.ijs = Q.st[Math.min(n - 1, Math.ceil(n * .7))]; bak.set(sl, Q); return Q;
}
/* waar een probleem zit; dieren lopen rond */
export function waar(Q, p, t) { const m = (Q.a + Q.b) / 2, r = (Q.b - Q.a) / 2 - 1; return p.k === 'motor' || p.k === 'brand' ? Q.motor[p.e] ?? Q.motor[0] : p.k === 'ziek' || p.k === 'ruzie' ? Q.st[p.i] ?? m : p.k === 'huisdier' ? m + Math.sin(t * 2.6 / Math.max(4, r)) * r : p.k === 'geit' ? m + Math.sin(t * 1.5 / Math.max(4, r)) * r * .8 : p.k === 'keuken' ? Q.keuken[0] : Q[p.k] ?? m; }
export const waarD = (Q, p) => (Q.sd && (p.k === 'ziek' || p.k === 'ruzie') ? Q.sd[p.i] || 0 : 0);
/* dezelfde plek in het vliegtuig van buiten (S.crew[..].x) */
export const buiten = (Q, x, P) => -.36 + G(x / Q.tot, 0, 1) * (.36 + (P.soort === 'neus' ? -.02 : .2));
export const wil = (S, i) => { const p = S.pas[i]; return p && p.w && !p.srv && !p.wc ? p : null; };
/* wat je uit de keuken mee zou nemen: voor wie het langst wacht, hooguit drie dingen (zes met de kar) en niet meer dan er is */
export function mand(S, eerst, vol = 3) { const l = S.pas.filter((p) => wil(S, p.i) && WENS[p.w]).sort((a, b) => (b.i === eerst) - (a.i === eerst) || a.ws - b.ws), u = [], over = { ...S.inv }; for (const p of l) { const k = WENS[p.w]; if (u.length < vol && over[k] > 0) { over[k]--; u.push(k); } } return u; }
/* met de kar help je in één keer ook de stoelen ernaast */
export function buren(S, Q, i, heb) { if (!Q.kar) return [i]; const u = [i], over = [...heb], neem = (p) => { const k = WENS[p.w]; if (!k) return p.w !== 'wc'; const j = over.indexOf(k); if (j < 0) return false; over.splice(j, 1); return true; }; neem(S.pas[i]); for (const j of [i - 1, i + 1]) if ((!Q.sd || Q.sd[j] === Q.sd[i]) && Math.abs(Q.st[j] - Q.st[i]) < STEEK * 1.2 && wil(S, j) && neem(S.pas[j])) u.push(j); return u; }
/* wie loopt kan minder snel helpen dan wie tikt: hoe voller het vliegtuig, hoe langer de mensen tevreden blijven zitten */
export function rustig(S, was, n) { const f = Math.max(1, S.pas.length / (6 * Math.max(1, n))); for (const p of S.pas) { if (!p.w && was[p.i] !== p.n && p.n > S.t) p.n = S.t + (p.n - S.t) * f; was[p.i] = p.n; } }
export class Loper {
  constructor(x, v) { this.x = x; this.v = v; this.links = false; this.gaat = 0; this.mand = []; this.doel = null; this.d = 0; this.dd = 0; }
  /* de dichtstbijzijnde keuken: [x, verdieping] */
  keuken(Q) { const l = Q.keuken.map((x, i) => [x, Q.kd[i], Math.abs(x - this.x) + (Q.kd[i] === Math.round(this.d) ? 0 : 60)]).sort((a, b) => a[2] - b[2])[0]; return l; }
  mist(S, i) { const p = wil(S, i), k = p && WENS[p.w]; return k && S.inv[k] > 0 && !this.mand.includes(k) ? k : ''; }
  /* loop naar x; waar = aangekomen */
  loop(Q, x, dt, bij = .3, e = this.dd) {
    if (Q.dek && (e !== this.d || e !== this.dd)) { const half = this.d > 0 && this.d < 1; if (!half) { if (Math.abs(Q.trap - this.x) > .25) { this.dd = this.d; const d = Q.trap - this.x; this.links = d < 0; this.gaat = Math.sign(d); this.x += Math.sign(d) * Math.min(Math.abs(d), this.v * dt); return false; } } this.dd = e; this.x = Q.trap; this.gaat = 1; this.d = e > this.d ? Math.min(e, this.d + dt * 1.7) : Math.max(e, this.d - dt * 1.7); return false; }
    const d = G(x, Q.van, Q.tot) - this.x; if (Math.abs(d) <= bij) { this.gaat = 0; return true; } this.links = d < 0; this.gaat = Math.sign(d); this.x += Math.sign(d) * Math.min(Math.abs(d), this.v * dt); return false; }
  /* doe de boodschap: { k: 'pr', id } | { k: 'pas', i } | { k: 'kk' } | { k: 'x', x }. Geeft terug wat er gebeuren moet: 'pak' (iets uit de keuken), 'doe' (je bent er) of '' */
  ga(S, Q, dt) {
    const d = this.doel; if (!d) return ''; if (d.k === 'x') { if (this.loop(Q, d.x, dt, .12, d.d)) this.doel = null; return ''; } if (d.k === 'kk') { const q = this.keuken(Q); if (!this.loop(Q, q[0], dt, .3, q[1])) return ''; this.doel = null; return 'pak'; }
    if (d.k === 'pr') { const p = S.pr.find((q) => q.id === d.id); if (!p) { this.doel = null; return ''; } return this.loop(Q, waar(Q, p, S.t), dt, .7, waarD(Q, p)) ? 'doe' : ''; }
    if (d.k === 'luik') { if (S.uit?.open) { this.doel = null; return ''; } return this.loop(Q, Q.deur - .8, dt, .5, 0) ? 'doe' : ''; }
    if (d.k === 'schrap' || d.k === 'haal') { const p = S.pas[d.i]; if (!p || (d.k === 'schrap' ? !S.nl || p.br : !S.uit || p.uit)) { this.doel = null; return ''; } return this.loop(Q, Q.st[d.i] + 1.2, dt, .4, Q.sd?.[d.i] || 0) ? 'doe' : ''; }
    if (!wil(S, d.i)) { this.doel = null; return ''; } const e = Q.sd?.[d.i] || 0; if (this.mist(S, d.i)) { const q = this.keuken(Q); return this.loop(Q, q[0], dt, .3, q[1]) ? 'pak' : ''; } return this.loop(Q, Q.st[d.i] + 1.45, dt, .3, e) ? 'doe' : '';
  }
  geef(k) { const i = this.mand.indexOf(k); if (i >= 0) this.mand.splice(i, 1); }
}
const ERG = { brand: 9, keuken: 8, geit: 5, lek: 6, motor: 6, stuur: 5, wiel: 4, ziek: 4, ijs: 4, stiekem: 3 };
export class Maat {
  constructor(Q) { this.Q = Q; this.l = new Loper(Q.keuken[0] + 2.5, 5.6); this.rust = 4; this.werk = 0; this.n = 0; this.w = 0; this.i = { p: 0, g: 0, r: 0 }; }
  /* ---------- vliegen ---------- */
  vlieg(S, W) {
    if (S.t < 3.5) return { p: 0, g: 0, r: 0 }; if (this.n++ % 3) return this.i; const o = S.o, i = (this.i = vanzelf(o.mo === 'echt' ? { ...S, o: { ...o, mo: 'gewoon' } } : S, W)); if (o.mo === 'echt') S.ap = S.grond ? 0 : 1; if (i.a) doe(S, W, MAAT, i.a); if (S.gek?.k === 'omkeer') i.p = -i.p; const agl = hoogte(S, W), B = S.nl || W.haven(Math.min(W.n, S.leg + 1)), af = B.x - S.x, n = (a) => doe(S, W, MAAT, a);
    if (S.wil && S.crew[S.wil]) { n({ a: 'geefstuur', naar: S.wil }); return i; } if (S.t < this.w) return i; const zelf = o.mo !== 'echt' || o.co;
    if (o.mo !== 'chaos' && !o.co && !S.grond && !heeft(S, 'wiel') && !W.P.vast) { const w = (af < 5200 && af > -B.L && !B.wt && !(W.P.drijf && W.stuk(B.x + 200).k === 'water')) || agl < 110 ? (W.P.drijf && W.stuk(S.x).k === 'water' ? S.gw : 1) : 0; if (w !== S.gw) { n({ a: 'wiel' }); this.w = S.t + 2; } }
    if (!zelf) { const f = S.grond || agl < 160 ? 1 : af < 5200 && agl < 700 ? (Math.hypot(S.vx, S.vy) < W.P.vs * 1.75 ? 2 : 1) : 0; if (f !== S.fl) { n({ a: 'klep', v: f }); this.w = S.t + 1; } } return i;
  }
  /* ---------- helpen en repareren: één ding tegelijk, rustig aan ---------- */
  help(S, W, dt) {
    const { l, Q } = this, c = S.crew[MAAT]; if (!c || (S.pil === MAAT && S.fase !== 'uit')) { l.doel = null; this.werk = 0; return; } if (S.fase !== 'vlucht' && S.fase !== 'uit') return; const n = (a) => doe(S, W, MAAT, a);
    // terugzwaaien als jij iets roept
    for (const [id, w] of Object.entries(S.crew)) if (id !== MAAT && w.re && w.re[1] !== this.re && S.t - w.re[1] > .9) { this.re = w.re[1]; n({ a: 're', v: w.re[0] === 2 ? 0 : w.re[0] }); }
    /* bij een noodlanding: iedereen klaarzetten, en daarna iedereen eruit */
    const nood = S.fase === 'uit' ? 'haal' : S.nl && S.pas.some((p) => !p.br) ? 'schrap' : ''; if (nood) {
      if (S.fase === 'uit' && !this.uit) { this.uit = 1; if (S.pil === MAAT) { l.x = Q.deur; l.d = l.dd = 0; } l.doel = null; } if (this.werk > 0) { const p = S.pr.find((q) => q.wie === MAAT); if (p) n({ a: 'los', id: p.id }); this.werk = 0; l.doel = null; } if (l.doel && !['haal', 'schrap', 'luik'].includes(l.doel.k)) l.doel = null;
      if ((this.rust -= dt) > 0) l.gaat = 0; else if (l.doel) { const d = l.doel; if (l.ga(S, Q, dt) === 'doe') { n(d.k === 'luik' ? { a: 'luik' } : { a: d.k, i: d.i }); l.doel = null; this.rust = .7; } }
      else { l.gaat = 0; this.rust = .2; if (nood === 'haal' && !S.uit.open) { if (S.uit.t > 2.5) l.doel = { k: 'luik' }; } else { const x = l.x + (l.d > .5 ? 60 : 0), q = S.pas.filter((p) => (nood === 'haal' ? !p.uit && (p.pijn || p.an >= 55) : !p.br)).sort((a, b) => Math.abs(Q.st[a.i] + (Q.sd?.[a.i] ? 60 : 0) - x) - Math.abs(Q.st[b.i] + (Q.sd?.[b.i] ? 60 : 0) - x))[0]; if (q) l.doel = { k: nood, i: q.i }; } }
      c.x = buiten(Q, l.x, W.P); c.st = -1; return;
    } this.uit = 0; if (S.fase === 'uit') return;
    if (this.werk > 0) { const d = l.doel, p = d?.k === 'pr' && S.pr.find((q) => q.id === d.id); if (d?.k === 'pr' && (!p || p.wie !== MAAT)) { this.werk = 0; l.doel = null; } else if ((this.werk -= dt) <= 0) { if (p) n({ a: 'klaar', id: p.id, deel: S.inv[DEELVAN[p.k]] > 0 ? 1 : 0 }); l.doel = null; this.rust = 1.6; } }
    else if (l.doel) { const d = l.doel, r = l.ga(S, Q, dt); if (r === 'pak') { l.mand = mand(S, d.i, Q.vol); this.rust = .5; if (l.mist(S, d.i)) l.doel = null; } else if (r === 'doe') { if (d.k === 'pr') { const p = S.pr.find((q) => q.id === d.id); if (p.wie && p.wie !== MAAT) l.doel = null; else { n({ a: 'pak', id: d.id }); this.werk = 8 + (p.z % 5); } } else { const p = S.pas[d.i], w = p.w; if (w === 'wc' && (S.wc > 0 || S.riem)) l.doel = null; else { n({ a: 'geef', i: d.i }); l.geef(WENS[w]); l.doel = null; } this.rust = w === 'praat' ? 2.6 : 1.5; } } }
    else if ((this.rust -= dt) <= 0) {
      l.gaat = 0; const pr = S.pr.filter((p) => (!p.wie || !S.crew[p.wie]) && S.t - p.at > 3).sort((a, b) => (ERG[b.k] || 2) - (ERG[a.k] || 2) || a.at - b.at)[0], pa = S.pas.filter((p) => wil(S, p.i) && S.t - p.ws > 2.5 && !(p.w === 'wc' && (S.wc > 0 || S.riem)) && (!WENS[p.w] || S.inv[WENS[p.w]] > 0)).sort((a, b) => a.ws - b.ws)[0];
      if (pr) l.doel = { k: 'pr', id: pr.id }; else if (S.omr <= 0 && S.gem !== undefined && S.pas.filter((p) => p.an > 55).length > S.pas.length * .4) { n({ a: 'omr', v: S.pr.length ? 2 : 0 }); this.rust = 3; } else if (pa) l.doel = { k: 'pas', i: pa.i }; else this.rust = .6;
    } else l.gaat = 0;
    c.x = buiten(Q, l.x, W.P); c.st = -1;
  }
}
