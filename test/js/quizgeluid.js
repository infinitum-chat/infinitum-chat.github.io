/* Quiz: muziek. Een fragment van 30 seconden (Apple) of een YouTube-video waar een vlak over ligt, zodat niemand de titel ziet.
   speler(): één per scherm. klaar(mz) zet hem vast klaar, start(mz, sec) speelt vanaf sec na het begin van het fragment, stop(). el = het vlak voor op het scherm */
import { _t } from './i18n.js?v=1.0.113';
import { h, volume, bijVolume } from './quizui.js?v=1.0.33';
const STIL = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=', audio = new Audio(); audio.preload = 'auto'; let los = false;
/* zo hard als ingesteld. Een iPhone of iPad laat een pagina het volume niet kiezen (vasteStand). */
const hard = () => (volume('muziek') / 100) ** 1.5; audio.volume = hard(); bijVolume(() => { audio.volume = hard(); });
export const vasteStand = () => { const x = new Audio(); x.volume = .5; return x.volume !== .5; };
/* telefoons spelen pas geluid nadat je iets hebt aangeraakt: bij de eerste tik zetten we de speler vast open */
export function ontgrendel() { if (los || !audio.paused) return; audio.src = STIL; audio.play().then(() => { los = true; }, () => {}); }
addEventListener('pointerdown', ontgrendel, { passive: true }); addEventListener('keydown', ontgrendel);
export const YT_RE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i;
export const ytSec = (u) => { const m = /[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?/i.exec(u); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };

export function speler(o = {}) {
  const tekst = h('span', { text: _t('Luister goed') }), knop = h('button', { type: 'button', class: 'kn wit', hidden: true, text: _t('Tik om te luisteren'), onclick: () => { ontgrendel(); if (nu) start(nu.mz, (Date.now() - nu.t0) / 1000); } }), golf = h('i', { class: 'golf' }, h('b'), h('b'), h('b'), h('b'), h('b')), dek = h('div', { class: 'dek' }, golf, tekst, knop), vak = h('div', { class: 'yt' }), el = h('div', { class: 'q-muz', hidden: true }, vak, dek);
  let nu = null, fr = null, frId = '', klaarYt = false, wil = null, t = 0, tk = 0, speelt = false;
  const zeg = (s) => { el.dataset.st = s; golf.hidden = s !== 'aan'; o.staat?.(s); }, stuur = (func, args = []) => fr?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  const los_ = () => { clearTimeout(t); clearTimeout(tk); }, fout = (x) => { los_(); knop.hidden = true; tekst.textContent = x; dek.classList.remove('door'); zeg('fout'); };
  const dicht = () => { knop.hidden = false; tekst.textContent = _t('Je telefoon wacht op een tik'); if (nu?.mz.b === 'yt') { knop.hidden = true; tekst.textContent = _t('Tik om te luisteren'); dek.classList.add('door'); } zeg('blok'); };   // door: de tik gaat door naar de speler van YouTube, het vlak blijft ervoor
  const bezig = () => { speelt = true; knop.hidden = true; dek.classList.remove('door'); tekst.textContent = _t('Luister goed'); clearTimeout(tk); zeg('aan'); };
  function ytMaak(mz) {
    if (fr && frId === mz.i) return; fr?.remove(); klaarYt = false; frId = mz.i; fr = h('iframe', { title: _t('Muziek'), allow: 'autoplay; encrypted-media', referrerPolicy: 'strict-origin-when-cross-origin', tabIndex: -1, src: `https://www.youtube-nocookie.com/embed/${mz.i}?enablejsapi=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&playsinline=1&rel=0&start=${Math.floor(mz.van)}&origin=${encodeURIComponent(location.origin)}` });
    fr.addEventListener('load', () => fr?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*')); vak.replaceChildren(fr);
  }
  const bericht = (e) => {
    if (!fr || e.source !== fr.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return; let d; try { d = JSON.parse(e.data); } catch { return; }
    if (d.event === 'onReady' || d.event === 'initialDelivery') { klaarYt = true; if (wil !== null) { const w = wil; wil = null; ytGa(w); } } const i = d.info; if (i?.videoData?.title) o.info?.(i.videoData.title, i.videoData.author || '', i.duration || 0);
    const st = d.event === 'onStateChange' ? d.info : i?.playerState; if (st === 1 && nu) { if (!speelt) { bezig(); const m = (Date.now() - nu.t0) / 1000; if (nu.na) stuur('seekTo', [nu.mz.van + m, true]); } } if (d.event === 'onError') fout(_t('YouTube laat deze video hier niet afspelen.'));
  }; addEventListener('message', bericht); const los1 = bijVolume(() => stuur('setVolume', [Math.round(hard() * 100)]));
  const ytGa = (sec) => { stuur('unMute'); stuur('setVolume', [Math.round(hard() * 100)]); stuur('seekTo', [sec, true]); stuur('playVideo'); };
  function klaar(mz) { if (!mz || mz.b === 'stil') return; el.hidden = false; el.classList.toggle('vid', mz.b === 'yt'); tekst.textContent = _t('Zo komt er muziek'); knop.hidden = true; zeg('klaar'); if (mz.b === 'yt') ytMaak(mz); else if (audio.src !== mz.u) { audio.src = mz.u; audio.load(); } }
  function start(mz, sec = 0) {
    los_(); if (!mz || mz.b === 'stil') return; klaar(mz); const rest = mz.duur - sec; if (rest <= .3) { stop(true); return; } speelt = false; nu = { mz, t0: Date.now() - sec * 1000, na: sec > 1 }; tekst.textContent = _t('Luister goed'); t = setTimeout(() => stop(true), rest * 1000);
    if (mz.b === 'yt') { if (klaarYt) ytGa(mz.van + sec); else wil = mz.van + sec; tk = setTimeout(() => { if (!speelt) dicht(); }, 3500); return; }
    if (audio.src !== mz.u) audio.src = mz.u; const ga = () => { if (nu?.mz !== mz) return; try { audio.currentTime = mz.van + (Date.now() - nu.t0) / 1000; } catch { /* nog niet geladen */ } audio.play().then(() => { los = true; if (nu?.mz === mz) bezig(); else audio.pause(); }, (e) => { if (nu?.mz === mz) { if (e.name === 'NotAllowedError') dicht(); else if (e.name !== 'AbortError') fout(_t('Dit fragment kan niet worden afgespeeld.')); } }); };
    if (audio.readyState >= 1) ga(); else { audio.addEventListener('loadedmetadata', ga, { once: true }); audio.onerror = () => { if (nu?.mz === mz) fout(_t('Dit fragment kan niet worden afgespeeld.')); }; } try { navigator.mediaSession.metadata = new MediaMetadata({ title: _t('Quiz'), artist: '' }); } catch { /* niet overal */ }
  }
  function stop(blijf) { los_(); if (nu) audio.pause(); nu = null; wil = null; speelt = false;   /* alleen wat hij zelf speelt: het audio-element is van iedereen */ stuur('pauseVideo'); dek.classList.remove('door'); knop.hidden = true; if (blijf) { tekst.textContent = _t('Dat was het fragment'); zeg('uit'); } else { el.hidden = true; fr?.remove(); fr = null; frId = ''; zeg('weg'); } }
  return { el, klaar, start, stop, weg: () => { stop(); los1(); removeEventListener('message', bericht); } };
}
/* zoeken bij Apple: nummers met een fragment */
let ctl = null; export async function zoek(q) {
  ctl?.abort(); ctl = new AbortController(); const r = await fetch('https://itunes.apple.com/search?media=music&entity=song&country=nl&limit=15&term=' + encodeURIComponent(q), { signal: ctl.signal }); if (!r.ok) throw new Error(_t('Zoeken lukt nu niet. Probeer het zo nog eens.'));
  return ((await r.json()).results || []).filter((x) => x.trackName && /^https:\/\/audio-ssl\.itunes\.apple\.com\//.test(x.previewUrl || '')).map((x) => ({ t: String(x.trackName).slice(0, 120), a: String(x.artistName || '').slice(0, 120), u: x.previewUrl, h: /^https:\/\/is\d-ssl\.mzstatic\.com\//.test(x.artworkUrl100 || '') ? x.artworkUrl100 : '' }));
}
/* "Hello (feat. X) - Remastered 2011" -> "Hello": wat mensen echt intikken */
export const schoon = (t) => String(t).replace(/\s*[([][^)\]]*(?:feat|ft\.|with|met|remaster|version|versie|edit|live|mix|from|deluxe|mono|stereo|official|video|audio|lyric|explicit)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+.*(?:remaster|version|edit|live|mix|from|mono|stereo|single).*$/i, '').replace(/\s+(?:feat|ft)\.?\s.*$/i, '').trim() || String(t);
export const wieAlles = (a) => { const l = [a, ...String(a).split(/\s*(?:,|&|\bx\b|\bfeat\.?|\bft\.?)\s+/i)].map((x) => x.trim()).filter((x) => x.length > 1); return [...new Set(l)]; };
