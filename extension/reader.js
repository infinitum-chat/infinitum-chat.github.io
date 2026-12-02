/* Infinitum-extensie 1.0.9 (Spotify: afspeelbalk gaat voor, gedempte Canvas-videolus telt niet): draait op open.spotify.com, music.apple.com, youtube.com en music.youtube.com, in de pagina zelf (zodat navigator.mediaSession leesbaar is).
   Op YouTube alleen muziekvideo's (categorie Muziek). Leest alleen wat de speler zelf aan de browser meldt: titel, artiest, spelen/pauze, positie, duur en de link naar het nummer.
   Geeft dat met postMessage door aan relay.js. Alleen bij een verandering, plus een teken van leven elke 10 seconden. */
(function () {
  'use strict';
  if (window.__infinitumReader) return; window.__infinitumReader = true;
  const H = location.hostname, APP = H.indexOf('spotify') >= 0 ? 'spotify' : H === 'music.youtube.com' ? 'youtube-music' : H.indexOf('youtube') >= 0 ? 'youtube' : 'apple-music';
  const isYT = APP === 'youtube' || APP === 'youtube-music';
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
    try { (window.__infinitumEls || []).forEach((r) => { const m = r.deref(); if (m && els.indexOf(m) < 0) els.push(m); }); } catch (e) { /* hook.js niet actief */ }   // Spotify: audio-element buiten de pagina (zie hook.js)
    let paused = null;
    for (const m of els) {
      if (APP === 'spotify' && (m.tagName === 'VIDEO' || m.muted || (isFinite(m.duration) && m.duration > 0 && m.duration < 20))) continue;   // Spotify 'Canvas': korte, gedempte videolus; geen muziek
      if (!m.paused && !m.ended && m.readyState > 0) return m;
      if (m.paused && m.currentTime > 0 && !paused) paused = m;
    }
    return paused;
  }
  // Spotify: wat er in de afspeelbalk onderin staat. Alleen een terugval voor als navigator.mediaSession leeg of onvolledig is.
  const spMove = { txt: '', t: 0 };
  const hms = (t) => { const m = /(\d+):(\d{2})(?::(\d{2}))?/.exec(String(t || '')); if (!m) return 0; return m[3] != null ? ((+m[1]) * 3600 + (+m[2]) * 60 + (+m[3])) * 1000 : ((+m[1]) * 60 + (+m[2])) * 1000; };
  function spotifyDom() {
    const q = (sel, root) => (root || document).querySelector(sel);
    const w = q('[data-testid="now-playing-widget"]') || q('footer') || document;
    const tl = q('[data-testid="context-item-link"]', w);
    const title = clean(tl && tl.textContent, 120);
    const names = [];
    w.querySelectorAll('[data-testid="context-item-info-artist"], [data-testid="context-item-info-subtitles"] a, a[href*="/artist/"]').forEach((a) => { const n = clean(a.textContent, 60); if (n && names.indexOf(n) < 0) names.push(n); });
    const artist = clean(names.join(', '), 120);
    const btn = q('[data-testid="control-button-playpause"]');
    const lab = btn ? String(btn.getAttribute('aria-label') || btn.getAttribute('title') || '') : '';
    const posEl = q('[data-testid="playback-position"]'), durEl = q('[data-testid="playback-duration"]');
    const pt = posEl ? posEl.textContent : '';
    if (pt && pt !== spMove.txt) { spMove.txt = pt; spMove.t = Date.now(); }
    let playing = null;
    if (/pa[uú][sz]|stop|anhalt/i.test(lab)) playing = true;                                             // knop zegt "Pauzeren" = er speelt iets
    else if (/play|afspel|reprod|lecture|wiederg|abspiel|riprod|spela|odtw/i.test(lab)) playing = false;   // knop zegt "Afspelen" = gepauzeerd
    else if (pt) playing = Date.now() - spMove.t < 3500;                                                   // geen bruikbaar label: loopt de tijd door?
    return { title, artist, playing, pos: hms(pt), dur: hms(durEl && durEl.textContent), knop: lab };
  }
  // directe link: alleen voor YouTube (Spotify en Apple Music geven geen betrouwbare link)
  function ytId() { try { const u = new URL(location.href); const v = u.searchParams.get('v'); if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v; const m = /^\/shorts\/([A-Za-z0-9_-]{11})/.exec(u.pathname); return m ? m[1] : ''; } catch (e) { return ''; } }
  // Alleen muziek: op youtube.com telt een video pas mee als YouTube hem zelf in de categorie "Muziek" heeft (of het kanaal "- Topic"/VEVO is).
  // Games, vlogs, nieuws enz. dus niet. Kan de categorie niet gelezen worden, dan telt de video niet mee. music.youtube.com is altijd muziek.
  function ytCategory(id) {
    try {
      const p = document.getElementById('movie_player');
      const pr = p && typeof p.getPlayerResponse === 'function' ? p.getPlayerResponse() : null;
      if (!pr || !pr.videoDetails || pr.videoDetails.videoId !== id) return null;   // nog niet (of nog de vorige video)
      const mf = pr.microformat && pr.microformat.playerMicroformatRenderer;
      return { cat: mf && mf.category ? String(mf.category) : '', author: String(pr.videoDetails.author || '') };
    } catch (e) { return null; }
  }
  function isMusicVideo(id, artist) {
    if (APP === 'youtube-music') return true;
    const c = ytCategory(id); if (!c) return false;
    return /^music$/i.test(c.cat) || / - Topic$/i.test(c.author || artist) || /vevo$/i.test(c.author || artist);
  }
  function channelName() { const n = document.querySelector('ytd-video-owner-renderer #channel-name a, #owner #channel-name a, ytd-channel-name a'); return n ? n.textContent : ''; }
  function read() {
    const ms = navigator.mediaSession;
    const sp = APP === 'spotify' ? spotifyDom() : null;
    if ((!ms || !ms.metadata) && !(sp && sp.title && sp.artist)) return null;
    let title = ms && ms.metadata ? clean(ms.metadata.title, 120) : sp.title, artist = ms && ms.metadata ? clean(ms.metadata.artist, 120) : sp.artist;
    if (sp && (!title || !artist)) { title = title || sp.title; artist = artist || sp.artist; }
    if (isYT) {   // YouTube: alleen een echte kijkpagina (geen voorbeeldfilmpjes op de startpagina), en geen advertenties
      if (APP === 'youtube' && !/^\/watch/.test(location.pathname)) return null;
      if (document.querySelector('#movie_player.ad-showing, .ad-showing')) return null;
      if (!artist) artist = clean(channelName(), 120) || 'YouTube';
    }
    if (!title || !artist || /^(advertisement|advertentie|reclame|anuncio|publicit[eé]|werbung)$/i.test(title)) return null;
    const el = mediaEl();
    const state = ms ? ms.playbackState : 'none';
    // Spotify meldt 'playing'/'paused'. Apple Music laat het op 'none' staan: dan gaat het om het audio-element zelf.
    let playing;
    if (sp && sp.playing !== null && state !== 'playing' && state !== 'paused') playing = sp.playing;   // Spotify meldt vaak 'none': de afspeelknop is dan betrouwbaarder
    else if (state === 'playing') playing = true;
    else if (state === 'paused') playing = false;
    else if (el) playing = !el.paused && !el.ended;
    else if (sp && sp.playing !== null) playing = sp.playing;   // Spotify zonder bruikbaar audio-element: afspeelbalk onderin
    else return null;
    let dur = el && isFinite(el.duration) && el.duration > 0 ? Math.floor(el.duration * 1000) : 0, pos = el ? Math.floor(el.currentTime * 1000) : 0;
    if (sp && sp.dur > 0 && (!dur || dur < 20000 || Math.abs(sp.dur - dur) > 3000)) { dur = sp.dur; pos = sp.pos; }   // klopt de duur van het element niet met de balk, dan geldt de balk
    let url = '', art = '';
    if (isYT) { const id = ytId(); if (!id || !isMusicVideo(id, artist)) return null; url = 'https://' + (APP === 'youtube-music' ? 'music' : 'www') + '.youtube.com/watch?v=' + id; art = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; }
    return { app: APP, url, art, title, artist, playing, pos: Math.max(0, Math.min(pos, dur || pos)), dur: Math.max(0, dur) };
  }
  // handig om te controleren: typ in de Console van het muziektabblad  __infinitumDebug()
  window.__infinitumDebug = () => {
    const ms = navigator.mediaSession, el = mediaEl();
    return { ytCategorie: isYT ? ytCategory(ytId()) : null, app: APP, playbackState: ms && ms.playbackState, title: ms && ms.metadata ? ms.metadata.title : null, artist: ms && ms.metadata ? ms.metadata.artist : null,
      elementen: allMedia(document, [], 0).map((m) => ({ tag: m.tagName, paused: m.paused, ended: m.ended, ready: m.readyState, dur: m.duration, t: m.currentTime, muted: m.muted })), spelendElement: !!el, spotifyDom: APP === 'spotify' ? spotifyDom() : null, gevolgd: (window.__infinitumEls || []).length, gelezen: (function () { try { return read(); } catch (e) { return String(e); } })() };
  };
  function send(media) {
    lastSent = Date.now();
    window.postMessage({ infinitumExt: 'media', media }, location.origin);
  }
  function tick() {
    let s = null; try { s = read(); } catch (e) { s = null; }
    const now = Date.now();
    if (!s) { if (last || !lastSent) { last = null; send(null); } return; }
    const key = s.title + '|' + s.artist + '|' + s.url;
    const expected = last && last.key === key ? (last.playing ? last.pos + (now - last.ts) : last.pos) : 0;
    const changed = !last || last.key !== key || last.playing !== s.playing || last.dur !== s.dur || Math.abs(s.pos - expected) > SEEK_MS;
    last = { key, playing: s.playing, pos: s.pos, dur: s.dur, ts: now };
    if (changed || now - lastSent > BEAT_MS) send(Object.assign({ ts: now }, s));
  }
  setInterval(tick, 2000); tick();
})();
