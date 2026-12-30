/* Het geluid van je Mac bij schermdelen (desktopapp 1.1.37, macOS 14.2 of nieuwer).
   Het keuzevenster van macOS geeft in de app alleen beeld door. Het hulpje in de app (infinitum-tap) vangt het geluid daarom zelf op,
   zonder dat van Infinitum: de anderen horen zichzelf dus niet terug. Hier maken we er een gewoon geluidsspoor van. */
import { _t } from './i18n.js?v=1.0.116';

const D = () => (typeof window !== 'undefined' && window.infinitumDesktop?.platform === 'darwin' && window.infinitumDesktop.sysAudio) || null, KEY = 'inf.macGeluid', RATE = 48000;
export const kanMacGeluid = () => !!D();
export const wilMacGeluid = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export const zetMacGeluid = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* geen opslag */ } };

/** andere samplerate dan RATE (bijv. na het inpluggen van een koptelefoon): omrekenen, zodat het spoor hetzelfde blijft */
export function omreken(van) {
  let pos = 0, l = 0, r = 0; const stap = van / RATE;
  return (f) => {
    if (van === RATE) return f; const n = f.length >> 1, uit = []; const L = (i) => (i < 0 ? l : f[2 * i]), R = (i) => (i < 0 ? r : f[2 * i + 1]);
    for (; pos < n; pos += stap) { const i = Math.floor(pos) - 1, d = pos - Math.floor(pos); uit.push(L(i) + (L(i + 1) - L(i)) * d, R(i) + (R(i + 1) - R(i)) * d); }
    pos -= n; if (n) { l = f[2 * n - 2]; r = f[2 * n - 1]; } return new Float32Array(uit);
  };
}

let nu = null;   // het hulpje draait hooguit één keer; kies je een ander venster, dan neemt het nieuwe spoor het over
/** voegt het geluid van de Mac toe aan een gedeeld scherm zonder geluid; op andere apparaten verandert er niets */
export async function metMacGeluid(ms, X) {
  const tap = D(); if (!tap || !ms || ms.getAudioTracks().length || !wilMacGeluid()) return ms;
  let ac = null; try {
    ac = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }); await ac.audioWorklet.addModule(new URL('./fx/pcm-worklet.js?v=1.3.4', import.meta.url));
    const node = new AudioWorkletNode(ac, 'pcm-player', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] }), dst = ac.createMediaStreamDestination(); dst.channelCount = 2; node.connect(dst); ac.resume().catch(() => {});
    const spoor = dst.stream.getAudioTracks()[0], echt = spoor.stop.bind(spoor); let zet = omreken(RATE), klaar = false, gezegd = false;
    const weg = [tap.onPcm((u8) => { if (klaar || !u8?.byteLength) return; const f = zet(new Float32Array(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength - (u8.byteLength % 8)))); node.port.postMessage(f, [f.buffer]); }), tap.onMessage((m) => {
      if (klaar || !m) return; if (m.rate) { zet = omreken(+m.rate); node.port.postMessage('reset'); }
      if (m.perm === 'denied' && !gezegd) { gezegd = true; X.toast(_t('macOS laat het geluid nog niet door. Zet Infinitum aan bij Systeeminstellingen → Privacy en beveiliging → Scherm- en systeemaudio-opname, onder “Alleen systeemaudio-opname”.')); tap.settings?.(); }
      if ((m.error || m.ended) && !gezegd) { gezegd = true; X.toast(_t('Het geluid van je Mac meesturen lukt nu niet. Je beeld wordt wel gedeeld.')); }
    })];
    const stop = () => { if (klaar) return; klaar = true; for (const f of weg) try { f?.(); } catch { /* al weg */ } if (nu === stop) { nu = null; tap.stop(); } try { echt(); } catch { /* al gestopt */ } ac.close().catch(() => {}); };
    spoor.stop = stop; try { spoor.contentHint = 'music'; } catch { /* oude browser */ } ms.getVideoTracks()[0]?.addEventListener('ended', stop);
    const uit = new MediaStream([...ms.getVideoTracks(), spoor]); uit.echoGuard = true; nu = stop; tap.start(); return uit;
  } catch (e) { console.warn('[Infinitum] geluid van de Mac:', e); ac?.close().catch(() => {}); return ms; }
}
