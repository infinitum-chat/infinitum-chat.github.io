/* =====================  Jezelf niet terughoren in een stream (v1.3.0)  =====================
   Deel je je scherm mét het geluid van je computer (heel scherm of een venster, in de desktopapp of de browser), dan neemt dat
   geluid ook op wat Infinitum zelf afspeelt: de stemmen van de anderen. Die hoorden zichzelf dan terug in jouw stream.
   Hier gaat het schermgeluid eerst door een filter (fx/echo-worklet.js) dat precies het geluid van Infinitum eruit haalt; de game,
   muziek of video blijft gewoon staan. Daarna pas wordt het verstuurd.
   Niet nodig (en dus overgeslagen) als je één tabblad deelt, of als de browser het geluid van Infinitum zelf al weglaat. */
import { metMacGeluid } from './macgeluid.js?v=1.0.21';
import { playbackTap } from './volume.js?v=1.3.109';

const V = (() => { try { return new URL(import.meta.url).search || ''; } catch { return ''; } })();
const WURL = new URL('./fx/echo-worklet.js', import.meta.url).href.split('?')[0] + V;
const loaded = new WeakMap();   // per AudioContext: het filter geladen?

/** geeft een MediaStream terug met hetzelfde beeld en (waar nodig) het gefilterde geluid. Stop je de tracks, dan stopt alles. */
export async function guardShare(ms, X) {
  ms = await metMacGeluid(ms, X); if (ms?.echoGuard) return ms;   // desktopapp op de Mac: geluid erbij, al zonder Infinitum
  const at = ms?.getAudioTracks?.()[0]; if (!at) return ms;
  const vt = ms.getVideoTracks()[0];
  let st = {}, ds = '';
  try { st = at.getSettings?.() || {}; ds = vt?.getSettings?.().displaySurface || ''; } catch {}
  if (st.restrictOwnAudio === true || ds === 'browser') return ms;   // al zonder Infinitum-geluid, of een ander tabblad
  const tap = playbackTap(); if (!tap || !tap.ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return ms;
  const { ctx, bus } = tap;
  try {
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    if (!loaded.has(ctx)) loaded.set(ctx, ctx.audioWorklet.addModule(WURL));
    try { await loaded.get(ctx); } catch (e) { loaded.delete(ctx); throw e; }
    if (at.readyState === 'ended') return ms;
    const src = ctx.createMediaStreamSource(new MediaStream([at]));
    const node = new AudioWorkletNode(ctx, 'infinitum-echo', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'speakers' });
    const dst = ctx.createMediaStreamDestination(); dst.channelCount = 2;
    src.connect(node, 0, 0); bus.connect(node, 0, 1); node.connect(dst);
    // gaat er in het filter toch iets mis, dan het geluid ongefilterd doorgeven (liever echo dan stilte)
    node.onprocessorerror = () => { try { src.disconnect(); src.connect(dst); } catch {} };
    const out = dst.stream.getAudioTracks()[0];
    const stopOut = out.stop.bind(out);
    let done = false;
    const close = () => {
      if (done) return; done = true;
      try { src.disconnect(); } catch {} try { bus.disconnect(node); } catch {} try { node.disconnect(); } catch {}
      try { at.stop(); } catch {} try { stopOut(); } catch {}
    };
    out.stop = close;
    at.addEventListener('ended', close);
    const res = new MediaStream([...ms.getVideoTracks(), out]);
    res.echoGuard = true;
    return res;
  } catch (e) {
    console.warn('[Infinitum] echo-filter voor schermgeluid niet gestart:', e);
    return ms;
  }
}
