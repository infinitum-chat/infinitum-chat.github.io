/* Wobbly Neighbours: praten met de gameserver. Weet niets van het scherm, zodat nagebootste spelers in de tests dit ook gebruiken.
   Lijn   de verbinding: openen, en na een haperend netwerk vanzelf opnieuw
   Ik     je eigen poppetje: beweegt meteen, en schuift zacht bij naar wat de server zegt
   Ander  iemand anders: beweegt vloeiend tussen de laatste twee berichten */
import { STAP, loopStap, vanByte } from './wobblyloop.js?v=1.0.1';
import { WERELD } from './wobblywereld.js?v=1.0.4';
export const VERSIE = 4, CODE = { 4001: 'elders', 4002: 'dut', 4003: 'mag', 4004: 'vol', 4010: 'versie', 4011: 'dag' };
const slaap = (ms) => new Promise((r) => setTimeout(r, ms)), TAU = Math.PI * 2;

export class Lijn {
  /* X: { url, kaartje() -> kaartje, maak(url) -> WebSocket, bericht(o), beeld(b), stand(naam) }. Standen: bezig, open, kwijt (hij probeert het zelf weer), en de woorden uit CODE (dan stopt hij) */
  constructor(X) { this.X = X; this.st = ''; this.ws = null; this.hv = ''; this.n = 0; this.nr = 0; this.weg = 0; this.hoor = 0; this.slecht = 0; this.klok = setInterval(() => this.kijk(), 1000); }
  zet(s) { if (s === this.st) return; this.st = s; this.X.stand?.(s); }
  get open() { return this.st === 'open'; }
  start() { this.stil = false; this.n = 0; this.slecht = 0; if (!this.weg) this.weg = Date.now(); this.zet('bezig'); this.verbind(); }
  async verbind() {
    const nr = ++this.nr; clearTimeout(this.tm); this.sluit(); let k = ''; const oud = () => this.stil || nr !== this.nr;
    if (!this.hv || Date.now() - this.weg > 25000) { this.hv = ''; try { k = await this.X.kaartje(); } catch (e) { if (oud()) return; if (e?.status === 403 || e?.status === 401) return this.stop('mag'); return this.later(); } if (oud()) return; }
    let ws; try { ws = this.X.maak(this.X.url); } catch { return this.later(); } this.ws = ws; ws.binaryType = 'arraybuffer'; this.hoor = Date.now(); const hoi = (o) => ws.send(JSON.stringify({ t: 'hoi', v: VERSIE, wv: WERELD, ...o }));
    ws.onopen = () => { if (oud()) return ws.close(); this.hoor = Date.now(); hoi(k ? { k } : { hv: this.hv }); };
    ws.onmessage = async (e) => {
      if (oud() || ws !== this.ws) return; this.hoor = Date.now(); if (typeof e.data !== 'string') { if (this.open) this.X.beeld(new DataView(e.data)); return; } let o; try { o = JSON.parse(e.data); } catch { return; }
      if (o.t === 'kaartje') { this.hv = ''; try { k = await this.X.kaartje(); } catch (f) { if (oud()) return; if (f?.status === 403 || f?.status === 401) return this.stop('mag'); return this.later(); } if (!oud() && ws.readyState === 1) hoi({ k }); return; }
      if (o.t === 'hoi') { this.hv = o.hv; this.n = 0; this.slecht = 0; this.weg = 0; this.X.bericht(o); this.zet('open'); return; } this.X.bericht(o);
    };
    ws.onerror = () => {}; ws.onclose = (e) => { if (oud() || ws !== this.ws) return; this.ws = null; const c = CODE[e.code]; if (c) return this.stop(c); if (e.code >= 4000) this.hv = ''; if (e.code === 4006 && ++this.slecht > 3) return this.stop('mag'); this.later(e.code === 4008 ? 5000 : e.code === 4005 ? 1500 : 0); };
  }
  later(ms) { this.nr++; this.sluit(); if (!this.weg) this.weg = Date.now(); this.zet('kwijt'); clearTimeout(this.tm); const w = ms || Math.min(8000, 350 * 2 ** this.n++) * (.75 + Math.random() * .5); this.tm = setTimeout(() => this.verbind(), w); }
  /* niets meer gehoord, terwijl de server tien keer per seconde iets stuurt: de lijn is dood, ook als de browser dat nog niet doorheeft */
  kijk() { if (this.stil || !this.ws) return; if (Date.now() - this.hoor > (this.open ? 4000 : 8000)) this.later(); }
  /* het netwerk is terug, of je kijkt weer naar het spel: niet wachten */
  nu() { if (this.stil || this.open || !this.st) return; this.n = 0; if (!this.ws) this.verbind(); }
  sluit() { const w = this.ws; this.ws = null; if (w) { try { w.close(); } catch { /* al dicht */ } } }
  stop(s = 'dag') { this.nr++; this.stil = true; this.hv = ''; this.weg = 0; clearTimeout(this.tm); this.sluit(); this.zet(s); }
  async dag() { this.zeg({ t: 'dag' }); await slaap(60); this.stop('dag'); }
  eind() { clearInterval(this.klok); this.stop('dag'); }
  zeg(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  stuur(b) { if (this.open && this.ws?.readyState === 1 && this.ws.bufferedAmount < 20000) this.ws.send(b); }
}

export class Ik {
  constructor() { this.P = { x: 0, y: 0, vx: 0, vy: 0, k: 0, f: 0 }; this.ep = 0; this.nr = 0; this.rij = []; this.uit = []; this.ex = this.ey = 0; this.vx0 = this.vy0 = 0; this.bij = 0; }
  zet(x, y, k, f, ep) { Object.assign(this.P, { x, y, k, f, vx: 0, vy: 0 }); this.px = x; this.py = y; this.ep = ep; this.nr = 0; this.rij = []; this.uit = []; this.ex = this.ey = 0; this.rust = true; }
  /* loopt er nog iets, of staan we helemaal stil? */
  stil(i) { const P = this.P; return !i[1] && !P.vx && !P.vy && !(i[2] & 20) && !!(i[2] & 2) === !!P.f; }
  stap(i, bots, binnen) {
    this.px = this.P.x; this.py = this.P.y; if (this.stil(i) && !this.rij.length && !this.uit.length) return null; if (this.rij.length > 45) return null;   // al anderhalve tel niets gehoord: wachten
    this.nr = (this.nr + 1) & 0xffff; const r = loopStap(this.P, i, bots, binnen); this.rij.push([this.nr, i]); this.uit.push([this.nr, i]); return r;
  }
  /* wat er nog naar de server moet, als één bericht */
  pak() { if (!this.uit.length) return null; const l = this.uit.splice(0, 30), b = new Uint8Array(5 + l.length * 3); b[0] = 1; b[1] = this.ep; b[2] = l[0][0] & 255; b[3] = l[0][0] >> 8; b[4] = l.length; l.forEach(([, i], n) => b.set(i, 5 + n * 3)); return b; }
  /* de server zegt: na stap ack sta je hier. Doe de stappen van daarna opnieuw; verschilt dat met wat we dachten, dan schuift het beeld er zacht naartoe */
  klopt(s, bots, binnen) {
    if (s.ep !== this.ep) return; while (this.rij.length && ((s.ack - this.rij[0][0]) & 0xffff) < 0x8000) this.rij.shift(); const P = this.P, ox = P.x, oy = P.y, ok = P.k; Object.assign(P, { x: s.x, y: s.y, vx: s.vx, vy: s.vy, k: s.k, f: s.f }); for (const [, i] of this.rij) loopStap(P, i, bots, binnen);
    const dx = ox - P.x, dy = oy - P.y, d = Math.hypot(dx, dy); if (Math.abs(((ok - P.k) % TAU + TAU * 1.5) % TAU - Math.PI) < .05) P.k = ok; this.bij = d; if (d > 4) { this.ex = this.ey = 0; this.px = P.x; this.py = P.y; } else if (d > .0005) { this.ex += dx; this.ey += dy; this.px -= dx; this.py -= dy; }
  }
  /* waar je op het scherm staat; deel = hoe ver we in de volgende stap zijn */
  plek(deel, dt) { const q = Math.exp(-dt * 11); this.ex *= q; this.ey *= q; return [this.px + (this.P.x - this.px) * deel + this.ex, this.py + (this.P.y - this.py) * deel + this.ey]; }
}

export class Ander {
  constructor() { this.b = []; }
  erbij(t, x, y, k, sn, vl) { const b = this.b; if (b.length && t <= b[b.length - 1].t) return; /* ver weg gesprongen (een deur): niet erheen schuiven */ if (b.length && Math.hypot(x - b[b.length - 1].x, y - b[b.length - 1].y) > 5) b.length = 0; b.push({ t, x, y, k, sn, vl }); if (b.length > 12) b.shift(); }
  op(t) {
    const b = this.b; if (!b.length) return null; while (b.length > 2 && b[1].t <= t) b.shift(); const a = b[0], z = b[1]; if (!z || t <= a.t) return a; const q = (t - a.t) / (z.t - a.t); if (q >= 1) { /* even niets nieuws: heel kort doorlopen, dan stilstaan */ const v = Math.min(.12, (t - z.t) / 1000), n = z.t - a.t; return v > 0 && z.sn > .2 && n < 400 ? { ...z, x: z.x + (z.x - a.x) / n * v * 1000, y: z.y + (z.y - a.y) / n * v * 1000 } : z; }
    let d = (z.k - a.k) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return { x: a.x + (z.x - a.x) * q, y: a.y + (z.y - a.y) * q, k: a.k + d * q, sn: a.sn + (z.sn - a.sn) * q, vl: z.vl };
  }
}
/* de klok van de server, en hoe ver we achterlopen zodat er altijd een volgend bericht is. Hapert het netwerk, dan wordt dat vanzelf wat meer */
export class Klok {
  constructor() { this.l = []; this.ver = 140; }
  hoor(t, nu) { let d = nu - t; if (this.l.length && Math.abs(d - this.l[0][1]) > 2 ** 31) d = this.l[0][1]; this.l.push([nu, d]); while (this.l.length > 1 && nu - this.l[0][0] > 6000) this.l.shift(); let a = Infinity, z = -Infinity; for (const [, q] of this.l) { if (q < a) a = q; if (q > z) z = q; } const wil = Math.min(450, Math.max(140, z - a + 115)); this.ver += (wil - this.ver) * (wil > this.ver ? .3 : .02); this.af = this.af === undefined ? a : this.af + (a - this.af) * (Math.abs(a - this.af) > 300 ? 1 : .1); }
  nu(nu) { return nu - (this.af || 0) - this.ver; }
}
export function leesBeeld(v) {
  const s = { t: v.getUint32(1, true), ep: v.getUint8(5), ack: v.getUint16(6, true), x: v.getFloat32(8, true), y: v.getFloat32(12, true), vx: v.getFloat32(16, true), vy: v.getFloat32(20, true), k: v.getFloat32(24, true), f: v.getUint8(28) & 1, tuk: v.getUint8(28) & 2, gv: v.getUint8(28) >> 5, l: [] };
  for (let o = 29; o + 9 <= v.byteLength; o += 9) s.l.push([v.getUint16(o, true), v.getUint16(o + 2, true) / 300, v.getUint16(o + 4, true) / 300, vanByte(v.getUint8(o + 6)), v.getUint8(o + 7) / 25, v.getUint8(o + 8)]); return s;
}
export { STAP };
