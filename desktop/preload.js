// Kleine brug tussen de website en de app. De website kan hiermee zien dat hij in de desktopapp draait.
const { contextBridge, ipcRenderer, webFrame } = require('electron');
contextBridge.exposeInMainWorld('infinitumDesktop', {
  isDesktop: true,
  platform: process.platform,
  retry: () => ipcRenderer.send('retry-load'),
  focus: () => ipcRenderer.send('focus-window'),
  pipFullscreen: (on) => ipcRenderer.send('pip-fullscreen', !!on),
  // 1.1.12: kan het geluid van de computer mee met schermdelen? Windows altijd; Mac vanaf macOS 15 (via het keuzevenster van macOS)
  shareAudio: (() => { try { return process.platform === 'win32' || (process.platform === 'darwin' && parseInt(String(process.getSystemVersion()).split('.')[0], 10) >= 15); } catch (e) { return process.platform === 'win32'; } })(),
  googleLogin: () => ipcRenderer.send('google-login'),
  // 1.1.7: locatie-instellingen van Windows of macOS openen (alleen daar)
  openLocationSettings: process.platform === 'win32' || process.platform === 'darwin' ? () => ipcRenderer.send('open-location-settings') : undefined,
  // 1.1.10: positie op de Mac rechtstreeks van macOS (CoreLocation); navigator.geolocation hieronder gebruikt dit
  macLocation: process.platform === 'darwin' ? (opts) => ipcRenderer.invoke('mac-location-get', opts || {}) : undefined,
  onGoogleCredential: (cb) => ipcRenderer.on('google-credential', (_e, c) => cb(c)),
  // 1.1.14: DJ-set op de Mac (macOS 14.2+): geluid van één programma, standaard rekordbox, alleen de MASTER-kanalen (zonder cue)
  djTap: process.platform === 'darwin' ? {
    list: () => ipcRenderer.invoke('djtap-list'),
    start: (opts) => ipcRenderer.send('djtap-start', opts || {}),
    stop: () => ipcRenderer.send('djtap-stop'),
    armWindow: () => ipcRenderer.send('djtap-arm-window'),   // 1.1.15: het volgende schermdelen kiest zelf het rekordbox-venster
    onPcm: (cb) => { const f = (_e, d) => { try { cb(d); } catch (e) {} }; ipcRenderer.on('djtap-pcm', f); return () => ipcRenderer.removeListener('djtap-pcm', f); },
    onMessage: (cb) => { const f = (_e, m) => { try { cb(m); } catch (e) {} }; ipcRenderer.on('djtap-msg', f); return () => ipcRenderer.removeListener('djtap-msg', f); }
  } : undefined,
  // muziekstatus (pb61): Spotify en Apple Music, alleen Windows en Mac. Pas als de site start() aanroept wordt er iets uitgelezen.
  media: {
    supported: process.platform === 'win32' || process.platform === 'darwin',
    start: () => ipcRenderer.send('media-start'),
    stop: () => ipcRenderer.send('media-stop'),
    onMessage: (cb) => { ipcRenderer.on('media-msg', (_e, m) => { try { cb(m); } catch (e) { /* de site had een fout, de app gaat door */ } }); }
  }
});

// 1.1.10: op de Mac kwam er via Electron nooit een positie ("Timeout expired"), ook met toestemming.
// Daarom vervangen we navigator.geolocation op de Mac door een versie die de positie bij de app zelf (CoreLocation) haalt.
// De site merkt niets: dezelfde functies, dezelfde foutcodes (1 = geweigerd, 2 = niet beschikbaar, 3 = duurde te lang).
if (process.platform === 'darwin') {
  try {
    webFrame.executeJavaScript(`(() => {
      try {
        const geo = navigator.geolocation, bridge = window.infinitumDesktop;
        if (!geo || !bridge || typeof bridge.macLocation !== 'function') return;
        const mkErr = (code, message) => ({ code, message: message || '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        const once = (ok, fail, o) => {
          o = o || {};
          bridge.macLocation({ timeout: o.timeout, maximumAge: o.maximumAge, enableHighAccuracy: o.enableHighAccuracy })
            .then((r) => {
              if (r && r.ok && r.position) { const p = r.position; const c = Object.assign({}, p.coords); c.toJSON = () => p.coords; ok({ coords: c, timestamp: p.timestamp, toJSON: () => p }); }
              else if (typeof fail === 'function') fail(mkErr((r && r.code) || 2, r && r.message));
            })
            .catch((e) => { if (typeof fail === 'function') fail(mkErr(2, String((e && e.message) || e))); });
        };
        let nextId = 1; const watches = new Map();
        const getCurrentPosition = function (ok, fail, o) { once(ok, fail, o); };
        const watchPosition = function (ok, fail, o) {
          const id = nextId++;
          const tick = () => { if (!watches.has(id)) return; once((p) => { if (watches.has(id)) ok(p); }, (e) => { if (watches.has(id) && typeof fail === 'function') fail(e); }, o); };
          watches.set(id, setInterval(tick, 10000)); tick();
          return id;
        };
        const clearWatch = function (id) { const t = watches.get(id); if (t) clearInterval(t); watches.delete(id); };
        try { Object.defineProperties(geo, { getCurrentPosition: { value: getCurrentPosition, configurable: true }, watchPosition: { value: watchPosition, configurable: true }, clearWatch: { value: clearWatch, configurable: true } }); }
        catch (e) { geo.getCurrentPosition = getCurrentPosition; geo.watchPosition = watchPosition; geo.clearWatch = clearWatch; }
      } catch (e) {}
    })();`).catch(() => {});
  } catch (e) { /* niet erg: dan de gewone weg */ }
}

// Firebase-pushmeldingen werken niet in Electron: we doen alsof PushManager niet bestaat, dan zegt de site netjes
// "ondersteunt geen pushmeldingen" in plaats van een foutmelding. Gewone meldingen terwijl de app open is (of op de
// achtergrond draait) tonen we via het ingebouwde meldingensysteem van Windows/macOS.
try {
  webFrame.executeJavaScript(`(() => {
    try { delete window.PushManager; } catch (e) {}
    try {
      const SWR = window.ServiceWorkerRegistration;
      if (SWR && window.Notification) {
        SWR.prototype.showNotification = function (title, o) {
          o = o || {};
          try {
            const n = new Notification(title, { body: o.body, icon: o.icon, tag: o.tag, silent: o.silent, data: o.data });
            n.onclick = () => {
              try { window.infinitumDesktop.focus(); } catch (e) {}
              const open = o.data && o.data.open;
              if (open) { try { navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'open', open } })); } catch (e) {} }
              try { n.close(); } catch (e) {}
            };
          } catch (e) {}
          return Promise.resolve();
        };
      }
    } catch (e) {}
  })();`).catch(() => {});
} catch (e) { /* niet erg */ }
