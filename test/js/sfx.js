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
