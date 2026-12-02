/* Infinitum-extensie: klein venstertje bij het extensie-icoon. Toont nummer, spelen of pauze en de positie (m:ss en seconden).
   Vraagt alleen aan de achtergrondtaak wat er nu speelt; er gaat niets naar buiten. */
(function () {
  'use strict';
  const w = document.getElementById('w');
  const clock = (ms) => { const s = Math.floor(Math.max(0, ms) / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = String(s % 60).padStart(2, '0'); return h > 0 ? h + ':' + String(m).padStart(2, '0') + ':' + z : m + ':' + z; };   // 1:46:41 bij uren, anders 3:25
  const el = (tag, props, ...kids) => { const n = document.createElement(tag); Object.assign(n, props || {}); kids.forEach((k) => n.append(k)); return n; };
  let media = null, iv = 0;
  function pos() { if (!media) return 0; const d = media.dur || 0, p = media.pos + (media.playing ? Math.max(0, Date.now() - (media.ts || Date.now())) : 0); return d ? Math.min(d, p) : p; }
  function draw() {
    clearInterval(iv); w.replaceChildren();
    if (!media) { w.append(el('div', { className: 'none', textContent: 'Er speelt niets af op Spotify, Apple Music of YouTube in deze browser.' })); return; }
    const img = el('img', { alt: '' }); if (media.art) img.src = media.art; else img.style.visibility = 'hidden';
    w.append(el('div', { className: 'row' }, img, el('div', { className: 't' }, (media.url ? el('a', { href: media.url, target: '_blank', rel: 'noopener noreferrer', style: 'color:inherit;font-weight:700', textContent: media.title, title: 'Open dit nummer' }) : el('b', { textContent: media.title, title: media.title })), el('small', { textContent: media.artist }))));
    const st = el('div', { className: 'st ' + (media.playing ? 'g' : 'p') });
    const fill = el('i'), bar = el('div', { className: 'bar' }, fill);
    w.append(st, bar);
    const paint = () => {
      const p = pos();
      st.textContent = (media.playing ? '▶ Speelt' : '⏸ Gepauzeerd') + ' – ' + clock(p) + (media.dur ? ' / ' + clock(media.dur) : '');
      bar.classList.toggle('paused', !media.playing);
      fill.style.width = media.dur ? (p / media.dur * 100).toFixed(1) + '%' : '0%';
    };
    paint(); iv = setInterval(paint, 500);
  }
  function load() { try { chrome.runtime.sendMessage({ cmd: 'get' }, (r) => { if (chrome.runtime.lastError) return; media = (r && r.media) || null; draw(); }); } catch (e) { /* extensie net bijgewerkt */ } }
  load(); setInterval(load, 3000);
})();
