/* v2.2.1: de geluidjes van bellen en spraakkanalen (eerder alleen in voice.js, v0.24). Komt iemand binnen of gaat iemand weg, begint of stopt
   iemand met delen, of zet je je microfoon (of geluid) aan/uit: een korte toon. Alles wordt lokaal gemaakt en nooit via de microfoon of de
   verbinding verstuurd. Spraakkanalen (voice.js) en 1-op-1 gesprekken (call.js) gebruiken precies dezelfde tonen. */
let sfxCtx = null;
const SFX = { join: [[523, 0], [784, .11]], leave: [[784, 0], [523, .11]], mute: [[440, 0], [330, .09]], unmute: [[330, 0], [440, .09]],
  deaf: [[392, 0], [294, .09], [220, .18]], undeaf: [[220, 0], [294, .09], [392, .18]],
  shareOn: [[659, 0], [880, .08], [1175, .16]], shareOff: [[1175, 0], [880, .08], [659, .16]]   // v0.34: iemand begint of stopt met delen
};
// v2.4.0: camera aan/uit klinkt als een fototoestel: een klik-klak van de sluiter en dan een "bloop" omhoog (aan) of omlaag (uit)
const CAM = { camOn: { clicks: [0, .06], from: 520, to: 1040, at: .12 }, camOff: { clicks: [0], from: 880, to: 400, at: .07 } };
function shutter(ctx, t) {
  const n = Math.floor(ctx.sampleRate * .03), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = .9; g.gain.value = .5;
  src.connect(bp).connect(g).connect(ctx.destination); src.start(t);
}
function bloop(ctx, t, from, to) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + .12);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .22);
}
export function sfx(kind) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext, seq = SFX[kind], cam = CAM[kind]; if (!AC || !(seq || cam)) return;
    if (!sfxCtx || sfxCtx.state === 'closed') sfxCtx = new AC();
    const ctx = sfxCtx; if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t0 = ctx.currentTime + .01;
    if (cam) { for (const dt of cam.clicks) shutter(ctx, t0 + dt); bloop(ctx, t0 + cam.at, cam.from, cam.to); return; }
    for (const [f, dt] of seq) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + dt;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .16);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .18);
    }
  } catch {}
}

/* De geluiden bij de animaties: de woordenstorm (js/taalshow.js) en alles van Eends. Ook allemaal ter plekke gemaakt, dus er wordt niets gedownload.
   Ze gaan samen door één volumeknop met een begrenzer: hard genoeg op een telefoonspeaker, zonder te kraken als er veel tegelijk klinkt.
   Een kwak is een zaagtand waarvan de toon omhoog en weer omlaag buigt, door drie filters (de 'snavel') die dichtgaan. */
let bus = null;
const ctxNu = () => { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; if (!sfxCtx || sfxCtx.state === 'closed') sfxCtx = new AC(); if (sfxCtx.state === 'suspended' || sfxCtx.state === 'interrupted') sfxCtx.resume().catch(() => {}); return sfxCtx; };
const naar = (c) => { if (bus?.context !== c) { bus = c.createGain(); const l = c.createDynamicsCompressor(); l.threshold.value = -10; l.knee.value = 8; l.ratio.value = 12; l.attack.value = .002; l.release.value = .16; const m = c.createGain(); m.gain.value = .74; bus.connect(l).connect(m).connect(c.destination); } return bus; };
// aanroepen in de klik zelf: een iPhone laat alleen geluid toe dat meteen bij een tik begint, en de animatie start pas even later
export function wek() { try { const c = ctxNu(); if (!c) return; const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(0); } catch {} }
// overgeslagen: wat nog klinkt sterft snel weg
export function stil() { const b = bus; if (!b) return; bus = null; try { const t = b.context.currentTime; b.gain.setValueAtTime(1, t); b.gain.linearRampToValueAtTime(.0001, t + .18); setTimeout(() => b.disconnect(), 400); } catch {} }
export function kwak({ v = .5, p = 1, l = .24, at = 0 } = {}) {
  try {
    const c = ctxNu(); if (!c) return; const t = c.currentTime + .01 + at, uit = c.createGain(), o = c.createOscillator(), rasp = c.createOscillator(), rg = c.createGain(), top = .12 + v * 2.2;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(185 * p, t); o.frequency.linearRampToValueAtTime(255 * p, t + l * .22); o.frequency.exponentialRampToValueAtTime(150 * p, t + l);
    rasp.type = 'square'; rasp.frequency.value = 46 * p; rg.gain.value = 22 * p; rasp.connect(rg).connect(o.frequency);
    uit.gain.setValueAtTime(.0001, t); uit.gain.exponentialRampToValueAtTime(top, t + .018); uit.gain.setValueAtTime(top, t + l * .45); uit.gain.exponentialRampToValueAtTime(.0001, t + l);
    for (const [f, q, g] of [[1050, 2.4, 1], [2350, 3.4, .6], [560, 1.6, .5]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * .7 * Math.sqrt(p), t); b.frequency.linearRampToValueAtTime(f * 1.15 * Math.sqrt(p), t + l * .25); b.frequency.exponentialRampToValueAtTime(f * .55 * Math.sqrt(p), t + l); bg.gain.value = g; o.connect(b).connect(bg).connect(uit); }
    uit.connect(naar(c)); o.start(t); rasp.start(t); o.stop(t + l + .03); rasp.stop(t + l + .03);
  } catch {}
}
// ruis door een filter dat van a naar b schuift: plons (hoog naar laag), slurp (laag naar hoog), krak (kort en droog), woesj (wind). `piek` = waar in de tijd het hardst
function ruis(l, a, b, v, q = .8, type = 'lowpass', at = 0, piek = 0) {
  try {
    const c = ctxNu(); if (!c) return; const t = c.currentTime + .01 + at, n = Math.ceil(c.sampleRate * l), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + l);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (piek ? l * piek : Math.min(.04, l * .2))); g.gain.exponentialRampToValueAtTime(.0001, t + l); s.connect(f).connect(g).connect(naar(c)); s.start(t);
  } catch {}
}
function toon(type, a, b, l, v, at = 0) {
  try {
    const c = ctxNu(); if (!c) return; const t = c.currentTime + .01 + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + l);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(.012, l * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + l); o.connect(g).connect(naar(c)); o.start(t); o.stop(t + l + .02);
  } catch {}
}
export const plons = (v = .16) => { ruis(.75, 2600, 260, v * 3.2); for (let i = 0; i < 4; i++) toon('sine', 380 + i * 130, 900 + i * 220, .07, v * .9, .12 + i * .075); };
export const slurp = (l = 1) => { ruis(l, 350, 2600, .9, 5, 'bandpass', 0, .7); for (let i = 0; i < l * 14; i++) toon('sine', 240 + i * 26, 420 + i * 60, .05, .09, i * .07); };
export const krak = (at = 0) => { ruis(.06, 4200, 1500, .8, .9, 'bandpass', at); ruis(.03, 6500, 3000, .5, .9, 'bandpass', at + .035); };
export const borrel = (n = 8) => { for (let i = 0; i < n; i++) toon('sine', 130 + (i * 53) % 110, 330 + (i * 71) % 190, .09, .2, i * .1); };
export const woesj = (l = .9, a = 300, b = 2400, v = .5, at = 0, piek = .55) => ruis(l, a, b, v, 1.1, 'bandpass', at, piek);
export const dreun = (v = .8) => { toon('sine', 150, 38, .7, v); ruis(.35, 1200, 120, v * .5); };
// de woordenstorm: letters die ritselen, belletjes als de woorden omklappen, en zachte tikjes als ze landen
export const ritsel = (l = .9, n = 26) => { for (let i = 0; i < n; i++) ruis(.035, 2600 + (i * 971) % 3600, 1800, .1 + .16 * i / n, 2.2, 'bandpass', l * Math.sqrt(i / n)); };
export const belletjes = (op = true) => { const m = [523, 659, 784, 1047, 1319]; (op ? m : m.slice().reverse()).forEach((f, i) => { toon('triangle', f, f, .7 - i * .06, .2, i * .055); toon('sine', f * 2, f * 2, .4, .07, i * .055); }); };
export const tikjes = (n = 9) => { const m = [1047, 1175, 1319, 1568, 1760, 2093]; for (let i = 0; i < n; i++) toon('sine', m[(i * 7) % 6], m[(i * 7) % 6], .13, .12, i * .062 + (i % 3) * .012); };
