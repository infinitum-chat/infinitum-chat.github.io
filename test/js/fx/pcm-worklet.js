/* v1.3.4: DJ-set. Ruw stereogeluid (Float32, L,R,L,R) uit de desktopapp (infinitum-tap op de Mac) omzetten in een gewoon audiospoor.
   De stukjes komen via port.postMessage binnen; hier staat een kleine buffer (~60-120 ms) zodat schommelingen niet hoorbaar zijn.
   Loopt de buffer te vol (de app liep achter), dan gooien we het oudste weg; is hij leeg, dan stilte (geen klik). */
class PcmPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = sampleRate * 2 * 2;              // 2 s stereo
    this.buf = new Float32Array(this.size);
    this.r = 0; this.w = 0; this.n = 0;           // lees/schrijf-positie en aantal samples (L+R samen)
    this.target = Math.round(sampleRate * 0.08) * 2;   // ~80 ms opbouwen voor we beginnen
    this.max = Math.round(sampleRate * 0.35) * 2;      // meer dan 350 ms: inlopen
    this.started = false;
    this.port.onmessage = (e) => {
      const d = e.data;
      if (d === 'reset') { this.r = this.w = this.n = 0; this.started = false; return; }
      if (!(d instanceof Float32Array)) return;
      for (let i = 0; i < d.length; i++) { this.buf[this.w] = d[i]; this.w = (this.w + 1) % this.size; }
      this.n = Math.min(this.size, this.n + d.length);
      if (this.n > this.max) { const drop = this.n - this.target; this.r = (this.r + drop) % this.size; this.n -= drop; }
    };
  }
  process(_in, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], frames = L.length;
    if (!this.started) { if (this.n < this.target) { L.fill(0); if (R !== L) R.fill(0); return true; } this.started = true; }
    for (let i = 0; i < frames; i++) {
      if (this.n >= 2) {
        L[i] = this.buf[this.r]; R[i] = this.buf[(this.r + 1) % this.size];
        this.r = (this.r + 2) % this.size; this.n -= 2;
      } else { L[i] = 0; R[i] = 0; if (this.n <= 0) this.started = false; }
    }
    return true;
  }
}
registerProcessor('pcm-player', PcmPlayer);
