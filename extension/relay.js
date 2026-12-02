/* Infinitum-extensie: brug tussen reader.js (in de pagina) en de achtergrondtaak. Alleen berichten van deze pagina zelf. */
(function () {
  'use strict';
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.infinitumExt !== 'media') return;
    try { chrome.runtime.sendMessage({ cmd: 'media', media: d.media || null }, () => void chrome.runtime.lastError); } catch (err) { /* extensie is net bijgewerkt: pagina vernieuwen */ }
  });
})();
