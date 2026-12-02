/* Infinitum-extensie: draait alleen op de Infinitum-site. Meldt dat de extensie er is en geeft de muziekstatus pas door
   nadat de site er zelf om vraagt (Instellingen > Muziekstatus gekoppeld). */
(function () {
  'use strict';
  try { document.documentElement.dataset.infinitumExt = '1'; } catch (e) { /* geen DOM */ }
  let active = false;
  const post = (msg) => window.postMessage({ infinitumExt: 'to-page', msg }, location.origin);
  const fail = () => post({ type: 'error', code: 'ext', reason: 'De Infinitum-extensie reageert niet. Vernieuw deze pagina (Ctrl+Shift+R). Blijft het zo, zet de extensie uit en weer aan bij chrome://extensions.' });
  function ask() {
    try {
      chrome.runtime.sendMessage({ cmd: 'get' }, (r) => {
        if (chrome.runtime.lastError) { fail(); return; }
        post({ type: 'state', media: (r && r.media) || null });
      });
    } catch (e) { fail(); }
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.infinitumExt !== 'to-bridge') return;
    if (d.cmd === 'start') { active = true; ask(); }
    else if (d.cmd === 'stop') active = false;
  });
  try {
    chrome.runtime.onMessage.addListener((m) => {
      if (m && m.infinitumExt === 'state' && active) post({ type: 'state', media: m.media || null });
    });
  } catch (e) { /* extensie bijgewerkt */ }
})();
