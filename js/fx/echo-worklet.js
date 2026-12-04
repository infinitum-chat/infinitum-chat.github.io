/* Infinitum: "jezelf niet terughoren in een stream" (AudioWorklet, v1.3.0)
   Wie zijn scherm deelt mét het geluid van de computer, neemt ook op wat Infinitum zelf afspeelt: de stemmen van de anderen in het
   gesprek. Zonder filter horen die anderen zichzelf dan (iets later) terug in de stream.
   Dit filter krijgt twee ingangen:
     0: het geluid van het gedeelde scherm (systeemgeluid: games, muziek, video's … en dus ook de stemmen uit Infinitum)
     1: precies wat Infinitum op dat moment afspeelt (alle stemmen en streams, na de volumeschuiven; zie volume.js)
   Het zoekt eerst hoeveel later het afgespeelde geluid in de opname terugkomt (vertraging, via kruiscorrelatie), en leert dan hoe het
   er daar precies uitziet (een adaptief filter: partitioned block frequency-domain NLMS). Dat schatting wordt van het schermgeluid
   afgetrokken. Ander geluid (de game, muziek) lijkt niet op wat Infinitum afspeelt en blijft daardoor gewoon staan.
   Alles draait op de audiodraad met vooraf gereserveerd geheugen; het zware rekenwerk (de vertraging zoeken) is verdeeld over
   meerdere blokjes, zodat het geluid nooit hapert. */
const N = 128;            // blokgrootte (één render quantum)
const M = 256;            // FFT-grootte van het adaptieve filter (2N)
const P = 12;             // aantal partities: filterlengte P*N = 1536 samples (32 ms bij 48 kHz)
const PRE = 256;          // het filter begint zoveel samples vóór de gevonden vertraging
const DEC = 16;           // voor het zoeken van de vertraging: 1 op 16 samples (3 kHz bij 48 kHz; spraak zit vooral daaronder)
const CW = 1024;          // correlatievenster (gedecimeerd): ~0,34 s
const CL = 1536;          // grootste vertraging die we zoeken (gedecimeerd): ~0,5 s
const CN = 4096;          // FFT-grootte voor de correlatie (>= CW + CL)
const RING = 65536;       // geheugen van het afgespeelde geluid (volle snelheid), > CL*DEC + P*N + PRE
const DRING = 4096;       // gedecimeerde ringen (>= CW + CL)
const NEAR = 16;          // hoe sterk ander geluid de stap per toonhoogte afremt

class FFT {
  constructor(n) {
    this.n = n; let b = 0; while ((1 << b) < n) b++;
    this.rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let j = 0; j < b; j++) r |= ((i >> j) & 1) << (b - 1 - j); this.rev[i] = r; }
    this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / n); this.sin[i] = Math.sin(2 * Math.PI * i / n); }
  }
  // in-place; inv = true: inverse met 1/n
  run(re, im, inv) {
    const n = this.n, rev = this.rev;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    const sg = inv ? 1 : -1;
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = 0, k = 0; j < half; j++, k += step) {
          const wr = this.cos[k], wi = sg * this.sin[k];
          const a = i + j, b = a + half;
          const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        }
      }
    }
    if (inv) { const s = 1 / n; for (let i = 0; i < n; i++) { re[i] *= s; im[i] *= s; } }
  }
}

class InfinitumEcho extends AudioWorkletProcessor {
  constructor() {
    super();
    this.f = new FFT(M); this.fc = new FFT(CN);
    // afgespeeld geluid (mono, volle snelheid) en de gedecimeerde ringen voor het zoeken
    this.ref = new Float32Array(RING); this.t = 0;          // t = aantal samples tot nu toe
    this.rd = new Float32Array(DRING); this.cd = new Float32Array(DRING); this.td = 0;
    this.accR = 0; this.accC = 0; this.accN = 0;
    this.refE = new Float32Array(DRING);                    // energie per gedecimeerde sample (voor "praat er iemand?")
    // zoeken naar de vertraging (verdeeld over blokjes)
    this.ar = new Float64Array(CN); this.ai = new Float64Array(CN); this.br = new Float64Array(CN); this.bi = new Float64Array(CN);
    this.gr = new Float64Array(CN); this.gi = new Float64Array(CN); this.gN = 0;
    this.phase = 0; this.wait = 0; this.cand = -1; this.candN = 0;
    this.D = -1;                                            // gevonden vertraging in samples (-1: nog niet bekend)
    // adaptief filter
    this.Xr = new Float64Array(P * M); this.Xi = new Float64Array(P * M); this.head = 0;
    this.W = [0, 1].map(() => ({ r: new Float64Array(P * M), i: new Float64Array(P * M), pb: new Float64Array(M), py: 1e-9, pe: 1e-9, pd: 1e-9 }));
    this.Pw = new Float64Array(M);
    this.tr = new Float64Array(M); this.ti = new Float64Array(M);
    this.er = new Float64Array(M); this.ei = new Float64Array(M);
    this.xr0 = new Float64Array(M); this.xi0 = new Float64Array(M); this.cons = 0;
    this.stats = 0;
    this.port.onmessage = (e) => { if (e.data === 'stats') this.port.postMessage({ D: this.D, conf: this.lastConf || 0 }); };
  }

  resetFilter() {
    this.Xr.fill(0); this.Xi.fill(0); this.Pw.fill(0);
    for (const w of this.W) { w.r.fill(0); w.i.fill(0); w.pb.fill(0); w.py = w.pe = w.pd = 1e-9; w.ay = w.ae = w.pey = w.pyy = 0; }
  }

  // stap van het zoeken naar de vertraging; elke aanroep doet hooguit één grote FFT
  seek() {
    if (this.phase === 0) {
      if (this.wait > 0) { this.wait--; return; }
      if (this.td < CW + CL) return;
      // praat er iemand (genoeg afgespeeld geluid in het venster)?
      let e = 0; for (let i = 0; i < CW + CL; i++) e += this.refE[(this.td - 1 - i) & (DRING - 1)];
      if (e / (CW + CL) < 1e-6) { this.wait = 20; return; }
      // a: opname (laatste CW), b: afgespeeld (laatste CW + CL)
      this.ar.fill(0); this.ai.fill(0); this.br.fill(0); this.bi.fill(0);
      const end = this.td;
      for (let i = 0; i < CW; i++) this.ar[i] = this.cd[(end - CW + i) & (DRING - 1)];
      for (let i = 0; i < CW + CL; i++) this.br[i] = this.rd[(end - CW - CL + i) & (DRING - 1)];
      this.fc.run(this.ar, this.ai, false);
      this.phase = 1; return;
    }
    if (this.phase === 1) { this.fc.run(this.br, this.bi, false); this.phase = 2; return; }
    if (this.phase === 2) {
      // kruisspectrum conj(A)*B gemiddeld over de tijd, dan PHAT-weging (scherpe piek)
      const a = this.gN < 1 ? 0 : 0.75;
      for (let k = 0; k < CN; k++) {
        const re = this.ar[k] * this.br[k] + this.ai[k] * this.bi[k], im = this.ar[k] * this.bi[k] - this.ai[k] * this.br[k];
        this.gr[k] = a * this.gr[k] + (1 - a) * re; this.gi[k] = a * this.gi[k] + (1 - a) * im;
      }
      this.gN++;
      for (let k = 0; k < CN; k++) { const m = Math.pow(this.gr[k] * this.gr[k] + this.gi[k] * this.gi[k], 0.4) + 1e-20; this.ar[k] = this.gr[k] / m; this.ai[k] = this.gi[k] / m; }
      this.fc.run(this.ar, this.ai, true);
      this.phase = 3; return;
    }
    // phase 3: piek zoeken. index k hoort bij vertraging CL - k (gedecimeerd)
    let best = -1, bv = 0, s = 0;
    for (let k = 0; k <= CL; k++) { const v = Math.abs(this.ar[k]); s += v; if (v > bv) { bv = v; best = k; } }
    const conf = bv / (s / (CL + 1) + 1e-20);
    this.lastConf = conf;
    this.phase = 0; this.wait = 24;   // ~ elke 0,08 s een nieuwe meting (bij 48 kHz), zolang er iemand praat
    if (conf < 9 || best < 0) return;
    const lag = (CL - best) * DEC;
    // pas overnemen als twee metingen na elkaar ongeveer hetzelfde zeggen
    if (this.cand >= 0 && Math.abs(lag - this.cand) <= 2 * DEC) this.candN++; else { this.cand = lag; this.candN = 1; }
    if (this.candN >= 2 && (this.D < 0 || Math.abs(lag - this.D) > 4 * DEC)) {
      // de nieuwe vertraging valt buiten het huidige filter: opnieuw leren
      const inWin = this.D >= 0 && lag - Math.max(0, this.D - PRE) >= 32 && lag - Math.max(0, this.D - PRE) < P * N - 64;
      if (!inWin) { this.D = lag; this.resetFilter(); }
    }
  }

  process(inputs, outputs) {
    const cap = inputs[0], rin = inputs[1], out = outputs[0];
    if (!out || !out.length) return true;
    const nCh = Math.min(2, cap && cap.length ? cap.length : 0);
    if (!nCh) { for (const o of out) o.fill(0); return true; }
    // 1) afgespeeld geluid (mono) opslaan
    const r0 = rin && rin[0], r1 = rin && rin[1];
    let refPow = 0;
    for (let n = 0; n < N; n++) {
      const v = r0 ? (r1 ? 0.5 * (r0[n] + r1[n]) : r0[n]) : 0;
      this.ref[(this.t + n) & (RING - 1)] = v; refPow += v * v;
      const c = nCh > 1 ? 0.5 * (cap[0][n] + cap[1][n]) : cap[0][n];
      this.accR += v; this.accC += c; this.accN++;
      if (this.accN === DEC) {
        const i = this.td & (DRING - 1), rv = this.accR / DEC;
        this.rd[i] = rv; this.cd[i] = this.accC / DEC; this.refE[i] = rv * rv; this.td++;
        this.accR = this.accC = 0; this.accN = 0;
      }
    }
    refPow /= N;
    this.seek();
    const t0 = this.t; this.t += N;
    if (this.D < 0) { for (let c = 0; c < out.length; c++) out[c].set(cap[Math.min(c, nCh - 1)]); return true; }

    // 2) spectrum van het vertraagde afgespeelde geluid: [vorig blok, dit blok]
    const d0 = Math.max(0, this.D - PRE);
    this.head = (this.head + P - 1) % P;
    const o = this.head * M, Xr = this.Xr, Xi = this.Xi;
    const xr0 = this.xr0, xi0 = this.xi0;
    for (let n = 0; n < M; n++) { xr0[n] = this.ref[(t0 - N + n - d0) & (RING - 1)]; xi0[n] = 0; }
    this.f.run(xr0, xi0, false);
    Xr.set(xr0, o); Xi.set(xi0, o);
    const Pw = this.Pw;
    for (let k = 0; k < M; k++) { const q = Xr[o + k] * Xr[o + k] + Xi[o + k] * Xi[o + k]; Pw[k] = Math.max(q, 0.85 * Pw[k] + 0.15 * q); }   // snel omhoog, langzaam omlaag
    let pwm = 0; for (let k = 0; k < M; k++) pwm += Pw[k]; pwm /= M;
    const adapt = refPow > 1e-6;   // alleen leren als Infinitum echt iets afspeelt (> -60 dB)
    const delta = 1e-5 * M + 0.02 * pwm;
    const tr = this.tr, ti = this.ti, er = this.er, ei = this.ei;
    const consP = this.cons; this.cons = (this.cons + 1) % P;

    for (let c = 0; c < nCh; c++) {
      const w = this.W[c], d = cap[c], y = out[c];
      // 3) schatting y = som over partities W_p * X_p
      tr.fill(0); ti.fill(0);
      for (let p = 0; p < P; p++) {
        const xo = ((this.head + p) % P) * M, wo = p * M;
        for (let k = 0; k < M; k++) {
          const xr = Xr[xo + k], xi = Xi[xo + k], wr = w.r[wo + k], wi = w.i[wo + k];
          tr[k] += wr * xr - wi * xi; ti[k] += wr * xi + wi * xr;
        }
      }
      this.f.run(tr, ti, true);
      // 4) fout = opname - schatting (dat is meteen het schone geluid)
      let py = 0, pe = 0, pd = 0;
      er.fill(0); ei.fill(0);
      for (let n = 0; n < N; n++) {
        const yy = tr[N + n], e = d[n] - yy;
        y[n] = e; er[N + n] = e;
        py += yy * yy; pe += e * e; pd += d[n] * d[n];
      }
      w.py = 0.95 * w.py + 0.05 * py / N; w.pe = 0.95 * w.pe + 0.05 * pe / N; w.pd = 0.95 * w.pd + 0.05 * pd / N;
      // hoeveel echo zit er nog in de fout? (samenhang tussen de schatting en de fout, zoals in Speex' MDF) -> stapgrootte
      if (adapt) {
        const yb = py / N, eb = pe / N;
        w.ay = 0.95 * (w.ay || 0) + 0.05 * yb; w.ae = 0.95 * (w.ae || 0) + 0.05 * eb;
        const yh = yb - w.ay, eh = eb - w.ae;
        w.pey = 0.98 * (w.pey || 0) + 0.02 * eh * yh; w.pyy = 0.98 * (w.pyy || 0) + 0.02 * yh * yh;
      }
      // loopt het filter uit de hand (duidelijk meer geluid eruit dan erin, ~0,1 s lang)? dan opnieuw beginnen
      if (w.pe > 4 * w.pd && w.pd > 1e-8) w.bad = (w.bad || 0) + 1; else w.bad = 0;
      if (w.bad > 40) { w.r.fill(0); w.i.fill(0); w.py = w.pe = 1e-9; w.ay = w.ae = w.pey = w.pyy = 0; w.bad = 0; y.set(d); continue; }
      if (!adapt) continue;
      // 5) leren: kleinere stapjes als er veel ander geluid is (game, muziek), zodat het filter rustig blijft
      let mu;
      if (w.py < 0.01 * w.pd || !(w.pyy > 0)) mu = 0.6;   // nog aan het begin: flink leren
      else { const leak = Math.max(0.005, Math.min(1, w.pey / w.pyy)); mu = Math.max(0.03, Math.min(1, 2 * leak * w.py / (w.pe + 1e-12))); }
      this.f.run(er, ei, false);
      // per toonhoogte: ander geluid (game, muziek) in de fout maakt de stap kleiner, zodat het filter daar niet van slag raakt
      const pb = w.pb;
      for (let k = 0; k < M; k++) pb[k] = 0.9 * pb[k] + 0.1 * (er[k] * er[k] + ei[k] * ei[k]);
      for (let p = 0; p < P; p++) {
        const xo = ((this.head + p) % P) * M, wo = p * M;
        for (let k = 0; k < M; k++) {
          const xr = Xr[xo + k], xi = Xi[xo + k], g = mu / (P * Pw[k] + NEAR * pb[k] + delta);
          // conj(X) * E
          w.r[wo + k] += g * (xr * er[k] + xi * ei[k]);
          w.i[wo + k] += g * (xr * ei[k] - xi * er[k]);
        }
      }
      // 6) één partitie per blok terug in vorm brengen (tweede helft van de impulsrespons op nul): houdt het filter correct
      const wo = consP * M;
      for (let k = 0; k < M; k++) { er[k] = w.r[wo + k]; ei[k] = w.i[wo + k]; }
      this.f.run(er, ei, true);
      for (let n = N; n < M; n++) { er[n] = 0; ei[n] = 0; }
      for (let n = 0; n < N; n++) ei[n] = 0;
      this.f.run(er, ei, false);
      for (let k = 0; k < M; k++) { w.r[wo + k] = er[k]; w.i[wo + k] = ei[k]; }
    }
    if (nCh === 1) for (let c = 1; c < out.length; c++) out[c].set(out[0]);
    return true;
  }
}
registerProcessor('infinitum-echo', InfinitumEcho);
