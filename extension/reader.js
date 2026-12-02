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

  function mediaEl() {
    const els = document.querySelectorAll('audio, video');
    for (const m of els) { if (isFinite(m.duration) && m.duration > 0 && (!m.paused || m.currentTime > 0)) return m; }
    return null;
  }
  function read() {
    const ms = navigator.mediaSession;
    if (!ms || !ms.metadata) return null;
    const title = clean(ms.metadata.title, 120), artist = clean(ms.metadata.artist, 120);
    if (!title || !artist || /^advertisement$/i.test(title)) return null;
    const state = ms.playbackState;
    if (state !== 'playing' && state !== 'paused') return null;
    const el = mediaEl();
    const dur = el ? Math.floor(el.duration * 1000) : 0, pos = el ? Math.floor(el.currentTime * 1000) : 0;
    return { app: APP, title, artist, playing: state === 'playing', pos: Math.max(0, Math.min(pos, dur || pos)), dur: Math.max(0, dur) };
  }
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
