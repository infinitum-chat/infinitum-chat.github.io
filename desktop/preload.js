// Kleine brug tussen de website en de app. De website kan hiermee zien dat hij in de desktopapp draait.
const { contextBridge, ipcRenderer, webFrame } = require('electron');
// 1.1.17: het getal op het Dock-icoon / de taakbalk. Windows kent geen getal op het icoon: daar tekenen we een rood rondje met het getal
// (main.js zet dat over het icoon in de taakbalk). Alleen versturen als het getal verandert.
let lastBadge = -1;
function badgePng(n) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), t = n > 9 ? '9+' : String(n);
    g.fillStyle = '#e5484d'; g.beginPath(); g.arc(16, 16, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = '700 ' + (t.length > 1 ? 17 : 21) + 'px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, 16, 17);
    return c.toDataURL('image/png');
  } catch (e) { return ''; }
}
contextBridge.exposeInMainWorld('infinitumDesktop', {
  isDesktop: true,
  platform: process.platform,
  retry: () => ipcRenderer.send('retry-load'),
  focus: () => ipcRenderer.send('focus-window'),
  lastCrash: () => ipcRenderer.invoke('last-crash'),   // 1.1.36: { reden, code } als de pagina net was gecrasht, anders null
  // 1.1.22: 'laptop', 'desktop' of '' (weet het niet)
  deviceKind: () => ipcRenderer.invoke('device-kind'),
  // 1.1.17: getal op het Dock-icoon (Mac) of de taakbalk (Windows); 0 = weg
  setBadge: (n) => {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (n === lastBadge) return;
    lastBadge = n;
    ipcRenderer.send('set-badge', n, process.platform === 'win32' && n ? badgePng(n) : '');
  },
  // 1.1.17: kijk je echt naar Infinitum? (main.js; false als het venster verborgen is, de focus kwijt is, of op de Mac op een ander bureaublad staat)
  onAttention: (cb) => { ipcRenderer.on('attention', (_e, on) => { try { cb(!!on); } catch (e) {} }); },
  pipFullscreen: (on) => ipcRenderer.send('pip-fullscreen', !!on),
  // 1.1.24: het venster zelf volledig scherm (de website toont het element dan over het hele venster), en horen als je het zelf verlaat
  setFullscreen: (on) => ipcRenderer.send('set-fullscreen', !!on),
  // 1.1.37: herladen tijdens een gesprek: hetzelfde scherm of venster weer delen zonder keuzevenster. true = het eerstvolgende schermdelen kiest dat zelf
  shareAgain: (id) => ipcRenderer.invoke('share-again', String(id || '')),
  onFullscreenLeft: (cb) => { ipcRenderer.on('fullscreen-left', () => { try { cb(); } catch (e) {} }); },
  // 1.1.12: kan het geluid van de computer mee met schermdelen? Windows altijd; Mac vanaf macOS 15 (via het keuzevenster van macOS)
  shareAudio: (() => { try { return process.platform === 'win32' || (process.platform === 'darwin' && parseInt(String(process.getSystemVersion()).split('.')[0], 10) >= 15); } catch (e) { return process.platform === 'win32'; } })(),
  googleLogin: () => ipcRenderer.send('google-login'),
  // 1.1.7: locatie-instellingen van Windows of macOS openen (alleen daar)
  openLocationSettings: process.platform === 'win32' || process.platform === 'darwin' ? () => ipcRenderer.send('open-location-settings') : undefined,
  // 1.1.10: positie op de Mac rechtstreeks van macOS (CoreLocation); navigator.geolocation hieronder gebruikt dit
  macLocation: process.platform === 'darwin' ? (opts) => ipcRenderer.invoke('mac-location-get', opts || {}) : undefined,
  onGoogleCredential: (cb) => ipcRenderer.on('google-credential', (_e, c) => cb(c)),
  // 1.1.14: DJ-set op de Mac (macOS 14.2+): geluid van één programma, standaard rekordbox, alleen de MASTER-kanalen (zonder cue)
  // 1.1.18: ook op Windows (10 versie 2004+), met infinitum-tap.exe
  djTap: process.platform === 'darwin' || process.platform === 'win32' ? {
    list: () => ipcRenderer.invoke('djtap-list'),
    start: (opts) => ipcRenderer.send('djtap-start', opts || {}),
    stop: () => ipcRenderer.send('djtap-stop'),
    armWindow: (bundle) => ipcRenderer.send('djtap-arm-window', String(bundle || '')),   // 1.1.15: het volgende schermdelen kiest zelf het rekordbox-venster (1.1.18: of Serato DJ)
    onPcm: (cb) => { const f = (_e, d) => { try { cb(d); } catch (e) {} }; ipcRenderer.on('djtap-pcm', f); return () => ipcRenderer.removeListener('djtap-pcm', f); },
    onMessage: (cb) => { const f = (_e, m) => { try { cb(m); } catch (e) {} }; ipcRenderer.on('djtap-msg', f); return () => ipcRenderer.removeListener('djtap-msg', f); }
  } : undefined,
  // 1.1.37: het geluid van de Mac bij schermdelen (macOS 14.2+), zonder het geluid van Infinitum zelf
  sysAudio: (() => { try { if (process.platform !== 'darwin') return false; const [a, b] = String(process.getSystemVersion()).split('.').map((x) => parseInt(x, 10) || 0); return a > 14 || (a === 14 && b >= 2); } catch (e) { return false; } })() ? {
    start: () => ipcRenderer.send('systap-start'),
    stop: () => ipcRenderer.send('systap-stop'),
    settings: () => ipcRenderer.send('systap-settings'),
    onPcm: (cb) => { const f = (_e, d) => { try { cb(d); } catch (e) {} }; ipcRenderer.on('systap-pcm', f); return () => ipcRenderer.removeListener('systap-pcm', f); },
    onMessage: (cb) => { const f = (_e, m) => { try { cb(m); } catch (e) {} }; ipcRenderer.on('systap-msg', f); return () => ipcRenderer.removeListener('systap-msg', f); }
  } : undefined,
  // 1.1.32: welke game speel je? Pas als de site start() aanroept kijkt de app naar de programma's die draaien; alleen de naam van de game komt hier terug.
  games: process.platform === 'win32' || process.platform === 'darwin' ? {
    start: (cfg) => ipcRenderer.send('games-start', cfg || {}),   // { own: [{ x: programma, n: naam }], hide: [naam] }
    stop: () => ipcRenderer.send('games-stop'),
    running: () => ipcRenderer.invoke('games-running'),           // programma's die nu open staan (om er zelf een toe te voegen)
    onMessage: (cb) => { ipcRenderer.on('games-msg', (_e, m) => { try { cb(m); } catch (e) { /* de site had een fout, de app gaat door */ } }); }
  } : undefined,
  // muziekstatus (pb61): Spotify en Apple Music, alleen Windows en Mac. Pas als de site start() aanroept wordt er iets uitgelezen.
  media: {
    supported: process.platform === 'win32' || process.platform === 'darwin',
    start: () => ipcRenderer.send('media-start'),
    stop: () => ipcRenderer.send('media-stop'),
    djProbe: () => ipcRenderer.invoke('media-dj-probe'),   // 1.1.19: wat vindt de app in Serato en rekordbox?
    cmd: (c) => ipcRenderer.invoke('media-cmd', c),   // 1.1.27: { op: 'toggle' | 'next' | 'prev' | 'seek' | 'shuffle' | 'repeat' | 'volume', v }
    lib: (q) => ipcRenderer.invoke('media-lib', q),   // 1.1.27: Mac: { what: 'playlists' | 'tracks' | 'play' | 'upnext', ... }; 1.1.31: 'albums' | 'albumtracks' | 'playalbum'
    platform: process.platform,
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

// 1.1.17: de site geeft geen melding voor de chat die openstaat zolang document.hasFocus() true is. Op de Mac bleef dat true als je naar
// een ander bureaublad veegde terwijl Infinitum in volledig scherm stond. Nu geeft hasFocus() false zodra main.js zegt dat je niet meekijkt,
// en sturen we blur/focus mee, zodat de site bij terugkomen de chat weer als gelezen markeert.
try {
  webFrame.executeJavaScript(`(() => {
    try {
      const bridge = window.infinitumDesktop;
      if (!bridge || typeof bridge.onAttention !== 'function' || Document.prototype.__infAttn) return;
      let away = false;
      const orig = Document.prototype.hasFocus;
      Document.prototype.hasFocus = function () { return !away && orig.call(this); };
      Document.prototype.__infAttn = true;
      bridge.onAttention((on) => {
        if (away === !on) return;
        away = !on;
        try { window.dispatchEvent(new Event(away ? 'blur' : 'focus')); } catch (e) {}
        try { document.dispatchEvent(new Event('visibilitychange')); } catch (e) {}
      });
    } catch (e) {}
  })();`).catch(() => {});
} catch (e) { /* niet erg: dan het oude gedrag */ }

// Firebase-pushmeldingen werken niet in Electron: we doen alsof PushManager niet bestaat, dan zegt de site netjes
// "ondersteunt geen pushmeldingen" in plaats van een foutmelding. Gewone meldingen terwijl de app open is (of op de
// achtergrond draait) tonen we via het ingebouwde meldingensysteem van Windows/macOS.
try {
  webFrame.executeJavaScript(`(() => {
    try { delete window.PushManager; } catch (e) {}
    try {
      const SWR = window.ServiceWorkerRegistration;
      if (SWR && window.Notification) {
        // 1.1.17: de meldingen die nog openstaan, per tag; getNotifications({ tag }) geeft ze terug zodat de site ze kan sluiten
        // (sluiten haalt ze ook uit het meldingencentrum van macOS/Windows)
        const live = new Map();
        const forget = (tag, n) => { const l = live.get(tag); if (!l) return; const i = l.indexOf(n); if (i >= 0) l.splice(i, 1); if (!l.length) live.delete(tag); };
        SWR.prototype.getNotifications = function (f) {
          const tag = f && f.tag;
          return Promise.resolve(tag ? (live.get(tag) || []).slice() : [].concat(...live.values()));
        };
        SWR.prototype.showNotification = function (title, o) {
          o = o || {};
          try {
            const n = new Notification(title, { body: o.body, icon: o.icon, tag: o.tag, silent: o.silent, data: o.data });
            const tag = o.tag || '';
            if (!live.has(tag)) live.set(tag, []);
            live.get(tag).push(n);
            n.addEventListener('close', () => forget(tag, n));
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
