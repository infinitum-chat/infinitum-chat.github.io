// Kleine brug tussen de website en de app. De website kan hiermee zien dat hij in de desktopapp draait.
const { contextBridge, ipcRenderer, webFrame } = require('electron');
contextBridge.exposeInMainWorld('infinitumDesktop', {
  isDesktop: true,
  platform: process.platform,
  retry: () => ipcRenderer.send('retry-load'),
  focus: () => ipcRenderer.send('focus-window'),
  pipFullscreen: (on) => ipcRenderer.send('pip-fullscreen', !!on),
  googleLogin: () => ipcRenderer.send('google-login'),
  // 1.1.7: locatie-instellingen van Windows of macOS openen (alleen daar)
  openLocationSettings: process.platform === 'win32' || process.platform === 'darwin' ? () => ipcRenderer.send('open-location-settings') : undefined,
  onGoogleCredential: (cb) => ipcRenderer.on('google-credential', (_e, c) => cb(c)),
  // muziekstatus (pb61): Spotify en Apple Music, alleen Windows en Mac. Pas als de site start() aanroept wordt er iets uitgelezen.
  media: {
    supported: process.platform === 'win32' || process.platform === 'darwin',
    start: () => ipcRenderer.send('media-start'),
    stop: () => ipcRenderer.send('media-stop'),
    onMessage: (cb) => { ipcRenderer.on('media-msg', (_e, m) => { try { cb(m); } catch (e) { /* de site had een fout, de app gaat door */ } }); }
  }
});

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
