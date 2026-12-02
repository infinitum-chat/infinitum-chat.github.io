/* Infinitum-extensie: draait op open.spotify.com en music.apple.com, in de pagina zelf (zodat navigator.mediaSession leesbaar is).
   Leest alleen wat de speler zelf aan de browser meldt: titel, artiest, spelen/pauze en (als het kan) positie en duur.
   Geeft dat met postMessage door aan relay.js. Alleen bij een verandering, plus een teken van leven elke 10 seconden. */
(function () {
  'use strict';
  if (window.__infinitumReader) return; window.__infinitumReader = true;
  const APP = location.hostname.indexOf('spotify') >= 0 ? 'spotify' : 'apple-music';
  const SEEK_MS = 2500, BEAT_MS = 10000;
  const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  let last = null, lastSent = 0;

  // alle audio/video-elementen, ook in open shadow-DOM's (Apple Music gebruikt webcomponenten)
  function allMedia(root, out, depth) {
    if (!root || depth > 6) return out;
    try {
      root.querySelectorAll('audio, video').forEach((m) => out.push(m));
      root.querySelectorAll('*').forEach((n) => { if (n.shadowRoot) allMedia(n.shadowRoot, out, depth + 1); });
    } catch (e) { /* ga door */ }
    return out;
  }
  // het element dat nu echt speelt (duur mag onbekend zijn); anders een gepauzeerd element waar al in gespeeld is
  function mediaEl() {
    const els = allMedia(document, [], 0);
    let paused = null;
    for (const m of els) {
      if (!m.paused && !m.ended && m.readyState > 0) return m;
      if (m.paused && m.currentTime > 0 && !paused) paused = m;
    }
    return paused;
  }
  function read() {
    const ms = navigator.mediaSession;
    if (!ms || !ms.metadata) return null;
    const title = clean(ms.metadata.title, 120), artist = clean(ms.metadata.artist, 120);
    if (!title || !artist || /^advertisement$/i.test(title)) return null;
    const el = mediaEl();
    const state = ms.playbackState;
    // Spotify meldt 'playing'/'paused'. Apple Music laat het op 'none' staan: dan gaat het om het audio-element zelf.
    let playing;
    if (state === 'playing') playing = true;
    else if (state === 'paused') playing = false;
    else if (el) playing = !el.paused && !el.ended;
    else return null;
    const dur = el && isFinite(el.duration) && el.duration > 0 ? Math.floor(el.duration * 1000) : 0, pos = el ? Math.floor(el.currentTime * 1000) : 0;
    return { app: APP, title, artist, playing, pos: Math.max(0, Math.min(pos, dur || pos)), dur: Math.max(0, dur) };
  }
  // handig om te controleren: typ in de Console van het muziektabblad  __infinitumDebug()
  window.__infinitumDebug = () => {
    const ms = navigator.mediaSession, el = mediaEl();
    return { app: APP, playbackState: ms && ms.playbackState, title: ms && ms.metadata ? ms.metadata.title : null, artist: ms && ms.metadata ? ms.metadata.artist : null,
      elementen: allMedia(document, [], 0).map((m) => ({ tag: m.tagName, paused: m.paused, ended: m.ended, ready: m.readyState, dur: m.duration, t: m.currentTime, muted: m.muted })), spelendElement: !!el, gelezen: (function () { try { return read(); } catch (e) { return String(e); } })() };
  };
  function send(media) {
    lastSent = Date.now();
    window.postMessage({ infinitumExt: 'media', media }, location.origin);
  }
  function tick() {
    let s = null; try { s = read(); } catch (e) { s = null; }
    const now = Date.now();
    if (!s) { if (last || !lastSent) { last = null; send(null); } return; }
    const key = s.title + '|' + s.artist;
    const expected = last && last.key === key ? (last.playing ? last.pos + (now - last.ts) : last.pos) : 0;
    const changed = !last || last.key !== key || last.playing !== s.playing || last.dur !== s.dur || Math.abs(s.pos - expected) > SEEK_MS;
    last = { key, playing: s.playing, pos: s.pos, dur: s.dur, ts: now };
    if (changed || now - lastSent > BEAT_MS) send(Object.assign({ ts: now }, s));
  }
  setInterval(tick, 2000); tick();
})();
