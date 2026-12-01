// Kleine brug tussen de website en de app. De website kan hiermee zien dat hij in de desktopapp draait.
const { contextBridge, ipcRenderer, webFrame } = require('electron');
contextBridge.exposeInMainWorld('infinitumDesktop', {
  isDesktop: true,
  platform: process.platform,
  retry: () => ipcRenderer.send('retry-load'),
  focus: () => ipcRenderer.send('focus-window'),
  googleLogin: () => ipcRenderer.send('google-login'),
  ipLocation: () => ipcRenderer.invoke('ip-location'),
  onGoogleCredential: (cb) => ipcRenderer.on('google-credential', (_e, c) => cb(c))
});

// Firebase-pushmeldingen werken niet in Electron: we doen alsof PushManager niet bestaat, dan zegt de site netjes
// "ondersteunt geen pushmeldingen" in plaats van een foutmelding. Gewone meldingen terwijl de app open is (of op de
// achtergrond draait) tonen we via het ingebouwde meldingensysteem van Windows/macOS.
try {
  webFrame.executeJavaScript(`(() => {
    try { delete window.PushManager; } catch (e) {}
    try {
      // Pop-outvenster bij bellen (Document Picture-in-Picture bestaat niet in Electron): een klein altijd-bovenaan venster
      if (!window.documentPictureInPicture) {
        let cur = null;
        const dpip = new EventTarget();
        dpip.requestWindow = async (o) => {
          o = o || {};
          const w = window.open('about:blank', 'infinitum-pip', 'popup=yes,width=' + Math.round(o.width || 380) + ',height=' + Math.round(o.height || 160));
          if (!w) throw new DOMException('Het venster kon niet geopend worden.', 'NotAllowedError');
          cur = w; w.addEventListener('pagehide', () => { if (cur === w) cur = null; });
          return w;
        };
        Object.defineProperty(dpip, 'window', { get: () => (cur && !cur.closed ? cur : null) });
        Object.defineProperty(window, 'documentPictureInPicture', { value: dpip, configurable: true });
      }
    } catch (e) {}
    try {
      // Locatie: eerst de locatiedienst van het systeem; lukt dat niet (bv. Windows zonder locatieservice), dan ongeveer via het IP-adres
      const geo = navigator.geolocation;
      if (geo && window.infinitumDesktop) {
        const origGet = geo.getCurrentPosition.bind(geo), origWatch = geo.watchPosition.bind(geo);
        const mac = window.infinitumDesktop.platform === 'darwin';
        const viaIp = () => window.infinitumDesktop.ipLocation().then((p) => p && ({ coords: { latitude: p.lat, longitude: p.lon, accuracy: 5000, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: Date.now() }));
        const wrap = (orig) => (ok, err, opts) => {
          const o2 = Object.assign({}, opts || {}); o2.timeout = Math.min(o2.timeout || 8000, 8000);
          return orig(ok, (e) => {
            if (mac && e && e.code === 1) return err && err(e);   // Mac: bewust geweigerd in Systeeminstellingen
            viaIp().then((pos) => (pos ? ok(pos) : err && err(e)), () => err && err(e));
          }, o2);
        };
        geo.getCurrentPosition = wrap(origGet);
        geo.watchPosition = wrap(origWatch);
      }
    } catch (e) {}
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
