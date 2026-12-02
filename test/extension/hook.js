/* Infinitum-extensie: draait alleen op open.spotify.com, in de pagina zelf, voordat Spotify start.
   Spotify speelt zijn geluid af via een audio-element dat niet in de pagina hangt, waardoor reader.js het niet kan vinden.
   Dit onthoudt alleen welke audio/video-elementen ooit play() kregen (zodat reader.js positie en duur kan lezen). Er wordt niets gewijzigd aan het geluid. */
(function () {
  'use strict';
  if (window.__infinitumHook) return; window.__infinitumHook = true;
  const list = (window.__infinitumEls = []);
  const P = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
  if (!P || typeof P.play !== 'function' || typeof window.WeakRef !== 'function') return;
  const orig = P.play;
  P.play = function () {
    try {
      for (let i = list.length - 1; i >= 0; i--) if (!list[i].deref()) list.splice(i, 1);
      if (!list.some((r) => r.deref() === this)) { list.push(new WeakRef(this)); if (list.length > 12) list.shift(); }
    } catch (e) { /* nooit het afspelen in de weg zitten */ }
    return orig.apply(this, arguments);
  };
})();
