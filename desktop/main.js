/* Infinitum voor Windows en Mac.
   Dit is een eigen venster dat alleen de Infinitum-website opent (adres staat in app-config.json). De site zelf wordt
   elke keer van het internet geladen, dus een nieuwe versie van de site is meteen ook in de app te zien. */
const { app, BrowserWindow, session, shell, ipcMain, desktopCapturer, Menu, systemPreferences, dialog, net, clipboard, screen, Tray, nativeImage, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cfg = require('./app-config.json');
const mediaLib = require('./media.js');
const macLocation = require('./mac-location.js');
const djTapLib = require('./dj-tap.js');
const macWindow = require('./mac-window.js');
const deviceKind = require('./device-kind.js');
const gamesLib = require('./games.js');
const crashLib = require('./crash.js');

const START_URL = process.env.INFINITUM_URL || cfg.startUrl;
const APP_ORIGIN = new URL(START_URL).origin;
// Hier mag de app zelf naartoe (de site, en het inloggen met Google/Firebase). Alles anders opent in je gewone browser.
const ALLOWED_HOSTS = new Set([new URL(START_URL).host, 'chat-a5794.firebaseapp.com', 'accounts.google.com', ...(cfg.extraAllowedHosts || [])]);
// alleen deze (inlog)pagina's mogen een eigen venster in de app krijgen; alle andere nieuwe tabbladen/vensters openen in je browser
const POPUP_HOSTS = new Set(['chat-a5794.firebaseapp.com', 'accounts.google.com']);
const isPopupOk = (u) => { if (u === 'about:blank') return true; try { const x = new URL(u); return x.protocol === 'https:' && POPUP_HOSTS.has(x.host); } catch { return false; } };
const isAllowed = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && ALLOWED_HOSTS.has(x.host); } catch { return false; } };
const isAppPage = (u) => { try { return new URL(u).origin === APP_ORIGIN; } catch { return false; } };

// 1.1.25: niet meer zelf 'enable-gpu-rasterization' aanzetten. Chromium kiest dat zelf per videokaart; geforceerd liep het op sommige
// Windows-pc's juist trager (haperen, vastlopen).
// 1.1.25: de play/pauze-toetsen (toetsenbord, koptelefoon) en de mediabediening van Windows/macOS horen niet bij Infinitum. Anders bedienden
// die de previews en de meekijk-video's (zonder geluid) in plaats van je echte muziek (Spotify, Apple Music). Nu gaan ze gewoon naar die app.
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');
// 1.1.7: locatie via de locatiedienst van het systeem zelf. Zonder dit gebruikt Electron de locatiedienst van Google, en die werkt in Electron
// niet (er is een Google-sleutel voor nodig die alleen Chrome heeft): dan kwam er nooit een locatie. Windows: Windows-locatie (wifi, gps);
// Mac: Core Location (Locatievoorzieningen). Er wordt geen gok via het IP-adres gedaan; een pc zonder wifi geeft dus meestal geen locatie.
const GEO_FEATURE = process.platform === 'win32' ? 'WinrtGeolocationImplementation' : process.platform === 'darwin' ? 'MacCoreLocationBackend' : '';
if (GEO_FEATURE) app.commandLine.appendSwitch('enable-features', GEO_FEATURE);
app.setAppUserModelId('nl.infinitum.desktop');   // nodig voor meldingen op Windows
if (!app.requestSingleInstanceLock()) { app.quit(); }
let win = null;
let quitting = false, tray = null;   // pb67: sluit je het venster, dan draait Infinitum door op de achtergrond (icoontje bij het klokje / in de menubar)
let hiddenFull = false;   // 1.1.17: het venster is in volledig scherm gesloten; bij openen komt het weer in volledig scherm terug
// ---- inloggen met Google via je gewone browser ----
// De site opent desktop-login.html in je browser; daarna stuurt die een infinitum://-link terug naar de app met het inlogbewijs.
const PROTOCOL = 'infinitum';
if (process.defaultApp) { if (process.argv.length >= 2) app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])]); }
else app.setAsDefaultProtocolClient(PROTOCOL);
let loginState = null, loginExpires = 0, pendingLink = null;
function focusWin() {
  if (!win || win.isDestroyed()) { if (app.isReady()) createWindow(); return; }
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  if (hiddenFull) { hiddenFull = false; setTimeout(() => { if (win && !win.isDestroyed()) win.setFullScreen(true); }, 50); }
}
function handleDeepLink(link) {
  try {
    const u = new URL(link);
    if (u.protocol !== PROTOCOL + ':' || u.hostname !== 'auth') return;
    if (!win || win.webContents.isLoading()) { pendingLink = link; return; }
    const p = new URLSearchParams(u.hash.slice(1) || u.search.slice(1));
    focusWin();
    // de code moet bij de inlogpoging horen die deze app zelf net startte (voorkomt dat iemand anders je inlogt via een aangemaakte link)
    if (!loginState || Date.now() > loginExpires || p.get('state') !== loginState) { win.webContents.send('google-credential', { error: 'Inloggen is verlopen of niet gestart vanuit deze app. Probeer het opnieuw.' }); return; }
    loginState = null;
    if (p.get('error')) win.webContents.send('google-credential', { error: p.get('error') });
    else if (p.get('idToken')) win.webContents.send('google-credential', { idToken: p.get('idToken'), accessToken: p.get('accessToken') || undefined });
  } catch (e) { console.warn('Deeplink:', e.message); }
}
app.on('open-url', (e, link) => { e.preventDefault(); handleDeepLink(link); });   // macOS
app.on('second-instance', (_e, argv) => { focusWin(); const l = (argv || []).find((a) => String(a).startsWith(PROTOCOL + '://')); if (l) handleDeepLink(l); });   // Windows/Linux
ipcMain.on('google-login', () => {
  loginState = crypto.randomBytes(16).toString('hex'); loginExpires = Date.now() + 10 * 60 * 1000;
  shell.openExternal(new URL('desktop-login.html?state=' + loginState, START_URL).href);
});

// Google weigert inloggen in een venster dat zich "Electron" noemt: we melden ons als gewone Chrome.
function cleanUA() {
  return app.userAgentFallback.replace(/\s*Electron\/[\d.]+/, '').replace(new RegExp('\\s*' + app.getName().replace(/[^\w]/g, '.') + '/[\\d.]+'), '');
}

// venstergrootte en -plek onthouden
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
function loadState() {
  try {
    const st = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const ok = screen.getAllDisplays().some((d) => { const a = d.workArea; return st.x < a.x + a.width - 50 && st.x + st.width > a.x + 50 && st.y < a.y + a.height - 50 && st.y + st.height > a.y; });
    return ok ? st : {};
  } catch { return {}; }
}
function saveState() {
  if (!win || win.isDestroyed()) return;
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch {}
}

function createWindow() {
  const st = loadState();
  /* 1.1.25: Infinitum op de achtergrond (geminimaliseerd, in het systeemvak, achter een ander venster) wordt weer afgeremd, net als een
     tabblad in Chrome. Eerst stond dat uit (backgroundThrottling: false): dan bleef de pagina ook verborgen alles op volle snelheid tekenen
     (animaties, video's, tellers) en maakte zo je hele pc trager. Bellen en meldingen werken gewoon door; alleen zolang het losse
     gespreksvenster open is, staat het afremmen uit (zie did-create-window). */
  win = new BrowserWindow({
    width: st.width || 1280, height: st.height || 820, x: st.x, y: st.y, minWidth: 360, minHeight: 520, show: false, backgroundColor: '#050816',
    title: 'Infinitum', icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, v8CacheOptions: 'bypassHeatCheck' }
  });
  win.webContents.on('did-finish-load', () => { if (pendingLink) { const l = pendingLink; pendingLink = null; handleDeepLink(l); } });
  win.once('ready-to-show', () => { if (st.max) win.maximize(); win.show(); });
  win.on('close', (e) => {
    saveState();
    if (quitting) return;
    e.preventDefault();   // niet afsluiten: verbergen, zodat meldingen en muziekstatus blijven werken
    // 1.1.17: in volledig scherm (Mac: een eigen bureaublad) eerst volledig scherm netjes verlaten, en pas daarna verbergen.
    // Meteen verbergen liet het bureaublad van volledig scherm staan: een zwart scherm.
    if (win.isFullScreen()) {
      hiddenFull = true;
      win.once('leave-full-screen', () => setTimeout(() => { if (win && !win.isDestroyed() && !win.isFullScreen()) win.hide(); }, 120));
      win.setFullScreen(false);
      return;
    }
    win.hide();
  });
  // 1.1.17: kijk je echt naar Infinitum? (zie syncAttention); bij elke verandering van het venster opnieuw bepalen
  for (const ev of ['focus', 'blur', 'show', 'hide', 'minimize', 'restore', 'enter-full-screen', 'leave-full-screen']) win.on(ev, () => { syncAttention(); setTimeout(syncAttention, 400); });
  win.webContents.on('did-finish-load', () => { attn = null; syncAttention(); });
  win.on('page-title-updated', (e) => e.preventDefault());   // altijd gewoon "Infinitum" in de titelbalk
  win.on('closed', () => { win = null; for (const w of BrowserWindow.getAllWindows()) { try { w.close(); } catch {} } });

  const wc = win.webContents;
  // links in een nieuw tabblad/venster gaan naar je browser (behalve het Google/Firebase-inlogvenster)
  wc.setWindowOpenHandler(({ url, frameName, features }) => {
    // klein altijd-bovenaan venster (zoals Picture-in-Picture in Chrome) voor bellen: de site opent dit via een eigen venstertje met deze naam
    if (frameName === 'infinitum-pip' && url === 'about:blank') {
      const num = (k, d) => { const m = new RegExp('(?:^|,)\\s*' + k + '\\s*=\\s*(\\d+)').exec(features || ''); return m ? parseInt(m[1], 10) : d; };
      return { action: 'allow', overrideBrowserWindowOptions: { width: num('width', 380), height: num('height', 160), useContentSize: true, minWidth: 300, minHeight: 120, alwaysOnTop: true, autoHideMenuBar: true, resizable: true, maximizable: true, fullscreenable: true, title: 'Infinitum', icon: path.join(__dirname, 'build', 'icon.png'), backgroundColor: '#0b1020' } };   // webPreferences blijven die van het hoofdvenster, anders kan de pagina het venster niet bijwerken
    }
    // 1.1.11: gesprek in een gewoon los venster (niet altijd bovenaan), bijvoorbeeld voor op een 2e scherm
    if (frameName === 'infinitum-win' && url === 'about:blank') {
      const num = (k, d) => { const m = new RegExp('(?:^|,)\\s*' + k + '\\s*=\\s*(-?\\d+)').exec(features || ''); return m ? parseInt(m[1], 10) : d; };
      return { action: 'allow', overrideBrowserWindowOptions: { width: num('width', 960), height: num('height', 640), x: num('left', undefined), y: num('top', undefined), useContentSize: true, minWidth: 420, minHeight: 320, alwaysOnTop: false, autoHideMenuBar: true, resizable: true, maximizable: true, fullscreenable: true, title: 'Infinitum', icon: path.join(__dirname, 'build', 'icon.png'), backgroundColor: '#0b1020' } };
    }
    if (isPopupOk(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true, parent: win, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => {
    if (isAllowed(url) || url.startsWith('file:')) return;
    e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url);
  });
  // rechtermuisknop: kopiëren/plakken, spellingsuggesties, links en afbeeldingen (Electron toont zelf niets)
  wc.on('context-menu', (_e, p) => {
    const items = [];
    if (p.misspelledWord && p.dictionarySuggestions?.length) {
      for (const sug of p.dictionarySuggestions.slice(0, 5)) items.push({ label: sug, click: () => wc.replaceMisspelling(sug) });
      items.push({ type: 'separator' });
    }
    if (p.linkURL && /^https?:\/\//i.test(p.linkURL)) items.push({ label: 'Link openen in browser', click: () => shell.openExternal(p.linkURL) }, { label: 'Linkadres kopiëren', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    if (p.mediaType === 'image' && p.srcURL) items.push({ label: 'Afbeelding kopiëren', click: () => wc.copyImageAt(p.x, p.y) }, { label: 'Afbeelding opslaan', click: () => wc.downloadURL(p.srcURL) }, { type: 'separator' });
    if (p.isEditable) items.push({ label: 'Knippen', role: 'cut' }, { label: 'Kopiëren', role: 'copy' }, { label: 'Plakken', role: 'paste' }, { type: 'separator' }, { label: 'Alles selecteren', role: 'selectAll' });
    else if (p.selectionText) items.push({ label: 'Kopiëren', role: 'copy' });
    while (items.length && items[items.length - 1].type === 'separator') items.pop();
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
  // sneltoetsen (op de Mac staan ze in het menu): vernieuwen, volledig scherm, zoomen
  const reload = (force) => { if (wc.getURL().startsWith('file:')) win.loadURL(START_URL); else if (force) wc.reloadIgnoringCache(); else wc.reload(); };
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || process.platform === 'darwin') return;
    const k = String(i.key).toLowerCase(), c = i.control;
    if (k === 'f5' || (c && k === 'r')) { reload(i.shift || c && k === 'f5'); e.preventDefault(); }
    else if (k === 'f11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (c && (k === '+' || k === '=')) { wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 5)); e.preventDefault(); }
    else if (c && k === '-') { wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3)); e.preventDefault(); }
    else if (c && k === '0') { wc.setZoomLevel(0); e.preventDefault(); }
  });
  // pop-outvenster (bellen/streams): kan echt volledig scherm; dan niet meer 'altijd bovenaan'
  wc.on('did-create-window', (child, details) => {
    if (details.frameName !== 'infinitum-pip' && details.frameName !== 'infinitum-win') return;
    const onTop = details.frameName === 'infinitum-pip';
    pipWin = child;
    child.setMenuBarVisibility(false);
    child.on('enter-full-screen', () => child.setAlwaysOnTop(false));
    child.on('leave-full-screen', () => {
      if (onTop) child.setAlwaysOnTop(true);
      // stond de pagina nog op "volledig scherm" (bv. na F11 of de knop van het systeem)? dan de knop op de pagina terugzetten
      child.webContents.executeJavaScript("document.documentElement.classList.contains('has-pfs') && [...document.querySelectorAll('button')].find((b) => b.title === 'Volledig scherm sluiten')?.click()").catch(() => {});
    });
    // 1.1.25: het gespreksvenster wordt getekend door de pagina van het hoofdvenster; zolang het open is mag die niet afgeremd worden
    wc.setBackgroundThrottling(false);
    child.on('closed', () => { if (pipWin === child) pipWin = null; if (!pipWin && !wc.isDestroyed()) wc.setBackgroundThrottling(true); });
  });
  let shimCode = '';
  try { shimCode = fs.readFileSync(path.join(__dirname, 'shim.js'), 'utf8'); } catch (e) { console.warn('shim.js:', e.message); }
  wc.on('dom-ready', () => { if (shimCode && isAppPage(wc.getURL())) wc.executeJavaScript(shimCode).catch((e) => console.warn('shim:', e && e.message)); });
  wc.on('did-fail-load', (_e, code, _desc, url, isMain) => {
    if (!isMain || code === -3) return;   // -3 = afgebroken door een nieuwe navigatie
    if (isAppPage(url) || url === START_URL) win?.loadFile(path.join(__dirname, 'offline.html'));
  });
  win.webContents.on('did-navigate', () => {
    if (djTap) djTap.stop(); if (sysTap) sysTap.stop();   // 1.1.14: pagina opnieuw geladen: DJ-geluid stoppen
    vorige = gedeeld ? { ...gedeeld, tot: Date.now() + 90000 } : null; gedeeld = null;   // 1.1.37: zie 'share-again'
    try { if (process.platform === 'darwin') app.dock?.setBadge(''); else if (process.platform === 'win32') win.setOverlayIcon(null, ''); } catch {}   // 1.1.17: de pagina zet het getal zelf weer
  });
  // 1.1.36: de pagina is gecrasht: opnieuw laden in plaats van een leeg blauw venster (zie crash.js)
  win.webContents.on('render-process-gone', (_e, d) => {
    if (djTap) djTap.stop(); if (sysTap) sysTap.stop();
    const doe = quitting ? 'niets' : crash().weg(d); if (doe === 'niets') return;
    if (pipWin && !pipWin.isDestroyed()) pipWin.destroy(); pipWin = null;   // het gespreksvenster hoorde bij de gecrashte pagina
    setTimeout(() => { if (!win || win.isDestroyed()) return; if (doe === 'stop') win.loadFile(path.join(__dirname, 'offline.html'), { hash: 'crash' }); else win.loadURL(START_URL); }, 700);
  });
  win.loadURL(START_URL);
}

let crash_ = null; const crash = () => (crash_ ||= crashLib.maak({ file: path.join(app.getPath('userData'), 'crashes.log'), versie: app.getVersion() }));
ipcMain.handle('last-crash', () => crash().laatste());
app.on('child-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && d.reason !== 'killed') crash().schrijf(String(d.type || '?').replace(/\s+/g, '-'), d); });   // videokaart, geluid, netwerk: alleen opschrijven, die starten vanzelf opnieuw
ipcMain.on('retry-load', () => { win?.loadURL(START_URL); });
let pipWin = null;
ipcMain.on('pip-fullscreen', (_e, on) => { if (pipWin && !pipWin.isDestroyed()) pipWin.setFullScreen(!!on); });
// 1.1.24: de website vraagt het venster volledig scherm te maken (bijv. een YouTube-video in de chat). Stond het venster al op volledig
// scherm (F11), dan laten we dat bij het terugzetten zo. Verlaat je volledig scherm zelf (Esc op de Mac, F11), dan hoort de website dat.
const pageFs = new WeakSet();
ipcMain.on('set-fullscreen', (e, on) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w || w.isDestroyed()) return;
  if (on) {
    if (w.isFullScreen()) return;
    pageFs.add(w); w.setFullScreen(true);
    w.once('leave-full-screen', () => { if (pageFs.has(w)) { pageFs.delete(w); try { e.sender.send('fullscreen-left'); } catch {} } });
  } else if (pageFs.has(w)) { pageFs.delete(w); w.setFullScreen(false); }
});
// ---- muziekstatus (pb61): Spotify en Apple Music uitlezen, alleen als de site erom vraagt en alleen voor de Infinitum-pagina ----
let mediaCtl = null;
const mediaOk = (e) => !!win && !win.isDestroyed() && e.sender === win.webContents && isAppPage(e.sender.getURL());
ipcMain.on('media-start', (e) => {
  if (!mediaOk(e)) return;
  if (!mediaCtl) mediaCtl = mediaLib.create({ platform: process.platform, dir: app.getPath('userData'), country: app.getLocaleCountryCode(), send: (m) => { if (win && !win.isDestroyed()) win.webContents.send('media-msg', m); } });
  mediaCtl.start();
});
ipcMain.on('media-stop', (e) => { if (mediaOk(e) && mediaCtl) mediaCtl.stop(); });
// 1.1.27: je muziekapp bedienen vanuit Infinitum (play/pauze, volgende, spoelen, ...) en op de Mac je Apple Music-afspeellijsten
ipcMain.handle('media-cmd', async (e, c) => { if (!mediaOk(e) || !mediaCtl || !c || typeof c !== 'object') return { ok: false, err: 'off' }; try { return await mediaCtl.cmd({ op: String(c.op || ''), v: c.v }); } catch { return { ok: false, err: 'fail' }; } });
ipcMain.handle('media-lib', async (e, q) => { if (!mediaOk(e) || !mediaCtl || !q || typeof q !== 'object') return { ok: false, err: 'off' }; try { return await mediaCtl.lib({ what: String(q.what || ''), id: String(q.id || ''), offset: q.offset, index: q.index, shuffle: q.shuffle, idx: Array.isArray(q.idx) ? q.idx.slice(0, 500) : undefined, start: q.start, t: typeof q.t === 'string' ? q.t : undefined }); } catch { return { ok: false, err: 'fail' }; } });
// 1.1.19: knop "DJ-apps controleren" in de instellingen: wat vindt de app in Serato en rekordbox? (alleen lezen)
ipcMain.handle('media-dj-probe', async (e) => {
  if (!mediaOk(e)) return { ok: false };
  if (!mediaCtl) mediaCtl = mediaLib.create({ platform: process.platform, dir: app.getPath('userData'), country: app.getLocaleCountryCode(), send: (m) => { if (win && !win.isDestroyed()) win.webContents.send('media-msg', m); } });
  try { return await mediaCtl.djProbe(); } catch (err) { return { ok: false, error: String((err && err.message) || err).slice(0, 200) }; }
});
// 1.1.7: de locatie-instellingen van het systeem openen (de site toont die knop als locatie niet lukt)
const LOCATION_SETTINGS = { win32: 'ms-settings:privacy-location', darwin: 'x-apple.systempreferences:com.apple.preference.security?Privacy_LocationServices' };
// 1.1.10: positie op de Mac rechtstreeks van CoreLocation (zie mac-location.js); alleen voor de Infinitum-site
ipcMain.handle('mac-location-get', (e, opts) => (process.platform === 'darwin' && mediaOk(e) ? macLocation.getPosition(opts) : { ok: false, code: 2, message: 'niet beschikbaar' }));
// 1.1.22: laptop of computer? (device-kind.js); de site toont dan het goede icoontje bij je profielfoto
ipcMain.handle('device-kind', (e) => (mediaOk(e) ? deviceKind.detect() : ''));
// 1.1.32: welke game speel je? (games.js) Alleen als de site erom vraagt (de instelling staat aan); alleen de naam van de game gaat naar de site.
let gamesCtl = null;
ipcMain.on('games-start', (e, cfg) => {
  if (!mediaOk(e)) return;
  if (!gamesCtl) gamesCtl = gamesLib.create({ send: (m) => { if (win && !win.isDestroyed()) win.webContents.send('games-msg', m); } });
  gamesCtl.start(cfg); gamesCtl.resend();   // na opnieuw laden van de pagina weet de site nog niets
});
ipcMain.on('games-stop', (e) => { if (mediaOk(e) && gamesCtl) gamesCtl.stop(); });
ipcMain.handle('games-running', (e) => (mediaOk(e) && gamesCtl ? gamesCtl.running() : []));
ipcMain.on('open-location-settings', (e) => { const u = LOCATION_SETTINGS[process.platform]; if (mediaOk(e) && u) shell.openExternal(u).catch(() => {}); });
// 1.1.14: DJ-set op de Mac: geluid van rekordbox (alleen MASTER, zonder cue) via het hulpje infinitum-tap; alleen voor de Infinitum-site
let djTap = null;
const djSend = (ch, m) => { if (win && !win.isDestroyed()) win.webContents.send(ch, m); };
const djCtl = () => (djTap || (djTap = djTapLib.create({ send: djSend })));
ipcMain.handle('djtap-list', (e) => (mediaOk(e) ? djCtl().list() : { ok: false, error: 'denied' }));
ipcMain.on('djtap-start', (e, opts) => { if (mediaOk(e)) djCtl().start(opts && typeof opts === 'object' ? { bundle: String(opts.bundle || ''), channels: Array.isArray(opts.channels) ? opts.channels.slice(0, 2) : null } : {}); });
ipcMain.on('djtap-stop', (e) => { if (mediaOk(e) && djTap) djTap.stop(); });
// 1.1.37: het geluid van de Mac bij schermdelen. Het keuzevenster van macOS geeft via Electron alleen beeld door, nooit geluid
// (Electron vraagt daar geen geluid bij aan). Het hulpje vangt het geluid nu zelf op, zonder dat van Infinitum, en de site voegt het toe.
let sysTap = null;
const sysCtl = () => (sysTap || (sysTap = djTapLib.create({ send: (ch, m) => djSend(ch.replace('djtap', 'systap'), m) })));
ipcMain.on('systap-start', (e) => { if (process.platform === 'darwin' && mediaOk(e)) sysCtl().start({ system: true }); });
ipcMain.on('systap-stop', (e) => { if (mediaOk(e) && sysTap) sysTap.stop(); });
ipcMain.on('systap-settings', (e) => { if (process.platform === 'darwin' && mediaOk(e)) shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture').catch(() => {}); });
ipcMain.on('djtap-arm-window', (e, bundle) => {
  if (!mediaOk(e)) return;
  djArmApp = /serato/i.test(String(bundle || '')) ? /serato/i : /rekordbox/i;   // 1.1.18: ook Serato DJ (Lite/Pro)
  djArmUntil = Date.now() + 15000; installDisplayHandler();
  clearTimeout(djArmT); djArmT = setTimeout(() => { if (djArmUntil) { djArmUntil = 0; installDisplayHandler(); } }, 15500);
});
app.on('before-quit', () => { quitting = true; if (mediaCtl) mediaCtl.stop(); if (gamesCtl) gamesCtl.stop(); if (djTap) djTap.stop(); if (sysTap) sysTap.stop(); });
ipcMain.on('focus-window', () => { if (win) focusWin(); });

// ---- 1.1.17: kijk je echt naar Infinitum? ----
// De site geeft geen melding voor de chat die openstaat zolang je meekijkt (document.hasFocus()). In de app is het venster altijd "zichtbaar"
// (1.1.25: ook nu het afremmen op de achtergrond weer aan staat, telt alleen of je echt kijkt), en op de Mac houdt het venster de focus als je naar een ander bureaublad veegt terwijl Infinitum in volledig scherm
// staat. Daarom bepalen we het hier zelf en sturen het naar de pagina (preload.js laat document.hasFocus() dan false geven).
let attn = null;
function attention() {
  return !!win && !win.isDestroyed() && win.isVisible() && !win.isMinimized() && win.isFocused() && macWindow.inView(win);
}
function syncAttention() {
  const a = attention();
  if (a === attn || !win || win.isDestroyed()) return;
  attn = a;
  win.webContents.send('attention', a);
}
// ---- 1.1.17: het getal op het Dock-icoon (Mac) of de taakbalk (Windows): ongelezen berichten, hetzelfde als in de titel ----
ipcMain.on('set-badge', (e, n, png) => {
  if (!mediaOk(e)) return;
  n = Math.max(0, Math.min(99999, Math.floor(Number(n) || 0)));
  try {
    if (process.platform === 'darwin') app.dock?.setBadge(n ? (n > 99 ? '99+' : String(n)) : '');
    else if (process.platform === 'win32') {
      // Windows heeft geen getal op het icoon zelf: een klein rood rondje met het getal over het icoon in de taakbalk (getekend in preload.js)
      const ok = n && typeof png === 'string' && png.startsWith('data:image/png;base64,') && png.length < 40000;
      win.setOverlayIcon(ok ? nativeImage.createFromDataURL(png) : null, ok ? n + ' ongelezen' : '');
    } else app.setBadgeCount(n);
  } catch (err) { console.warn('Getal op het icoon:', err && err.message); }
});

// ---- rechten: microfoon, camera, schermdelen en meldingen alleen voor de Infinitum-site ----
function setupPermissions() {
  const ses = session.defaultSession;
  // vooraf verbinding maken met de servers die de site meteen nodig heeft (scheelt wachttijd bij de eerste verzoeken)
  for (const h of ALLOWED_HOSTS) { if (h !== 'accounts.google.com') { try { ses.preconnect({ url: 'https://' + h, numSockets: 2 }); } catch {} } }
  for (const u of ['https://firestore.googleapis.com', 'https://identitytoolkit.googleapis.com', 'https://www.gstatic.com']) { try { ses.preconnect({ url: u, numSockets: 1 }); } catch {} }
  ses.setUserAgent(cleanUA());
  const OK = new Set(['media', 'display-capture', 'notifications', 'fullscreen', 'clipboard-sanitized-write', 'clipboard-read', 'pointerLock', 'mediaKeySystem', 'geolocation']);
  // 1.1.24: volledig scherm mag ook een ingesloten speler (YouTube in de chat) vragen, zolang het venster zelf Infinitum toont
  const fsOk = (perm, wc) => perm === 'fullscreen' && !!wc && isAppPage(wc.getURL());
  ses.setPermissionRequestHandler(async (wc, perm, cb, details) => {
    const ok = (OK.has(perm) && isAppPage(details?.requestingUrl || wc.getURL())) || fsOk(perm, wc);
    if (ok && perm === 'media') return cb(await ensureMacMedia(details?.mediaTypes || []));
    // 1.1.9: op de Mac eerst macOS zelf om toestemming vragen (Electron doet dat niet); null = niet beschikbaar, dan gewoon toestaan
    if (ok && perm === 'geolocation' && process.platform === 'darwin') { const r = await macLocation.request().catch(() => null); return cb(r !== false); }
    cb(ok);
  });
  ses.setPermissionCheckHandler((wc, perm, origin) => (OK.has(perm) && isAppPage(origin || wc?.getURL())) || fsOk(perm, wc));

  // schermdelen: eigen keuzevenster (zonder dit opent Electron niets). Op Windows kan het geluid van het scherm mee.
  // 1.1.12: op de Mac (macOS 15 of nieuwer) het keuzevenster van macOS zelf, anders het eigen keuzevenster. Beide geven alleen beeld;
  // 1.1.37: het geluid van de Mac komt van infinitum-tap (zie 'systap-start').
  installDisplayHandler();
}
// 1.1.15: bij een DJ-set vraagt de site eerst 'djtap-arm-window'; het eerstvolgende schermdelen kiest dan zelf het venster van rekordbox
// (zonder keuzevenster, en dus ook zonder het keuzevenster van macOS). Lukt dat niet, dan gewoon het eigen keuzevenster.
let djArmUntil = 0, djArmT = null, djArmApp = /rekordbox/i;
/* 1.1.37: herlaad je de pagina terwijl je je scherm deelt, dan mag de site precies datzelfde scherm of venster nog een keer delen zonder
   keuzevenster. Alleen wat jij net zelf koos (vorige), alleen kort na het herladen, en één keer per keer herladen. Op een Mac met het
   keuzevenster van macOS weten we niet wat je koos; dan vraagt de site het gewoon opnieuw. */
let gedeeld = null, vorige = null, weerUntil = 0, weerT = null;
const weerAan = () => !!vorige && Date.now() < weerUntil;
ipcMain.handle('share-again', async (e, id) => {
  if (!mediaOk(e) || !vorige || id !== vorige.id || Date.now() > vorige.tot) return false;
  let er = false; try { er = (await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 0, height: 0 } })).some((s) => s.id === id); } catch {}
  if (!er) { vorige = null; return false; }
  weerUntil = Date.now() + 8000; clearTimeout(weerT); weerT = setTimeout(() => { weerUntil = 0; installDisplayHandler(); }, 8000); installDisplayHandler();
  return true;
});
const macPicker = () => process.platform === 'darwin' && macMajor() >= 15;
function installDisplayHandler() {
  const armed = Date.now() < djArmUntil || weerAan();
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    const auto = Date.now() < djArmUntil, weer = weerAan() && request.frame === win?.webContents.mainFrame ? vorige : null;
    if (weer) { vorige = null; weerUntil = 0; clearTimeout(weerT); setTimeout(installDisplayHandler, 0); }
    if (auto) { djArmUntil = 0; clearTimeout(djArmT); setTimeout(installDisplayHandler, 0); }
    try {
      if (process.platform === 'darwin' && !(await macScreenOk())) return callback({});
      const raw = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: false });
      if (auto) { const rb = raw.find((s) => djArmApp.test(s.name) && !s.id.startsWith('screen:')); if (rb) return callback({ video: rb }); }
      if (weer) {   // is het intussen weg (venster gesloten), dan niets delen: nooit zomaar iets anders
        const s = raw.find((x) => x.id === weer.id); if (!s) return callback({});
        gedeeld = weer; return callback(weer.audio && process.platform === 'win32' && request.audioRequested ? { video: s, audio: 'loopback' } : { video: s });
      }
      const list = raw.map((s) => ({ id: s.id, name: s.name, thumb: s.thumbnail.toDataURL() }));
      const canAudio = process.platform === 'win32' && !!request.audioRequested;
      const pick = await pickSource(list, canAudio);
      const src = pick && raw.find((s) => s.id === pick.id);
      if (!src) return callback({});
      lastShareAudio = !!pick.audio; gedeeld = { id: src.id, audio: !!pick.audio };
      callback(canAudio && pick.audio ? { video: src, audio: 'loopback' } : { video: src });
    } catch (e) { console.error('Schermdelen:', e); try { callback({}); } catch {} }
  }, macPicker() && !armed ? { useSystemPicker: true } : undefined);
}
// hoofdversie van macOS (bijv. 15 voor Sequoia, 26 voor Tahoe); 0 als het niet te bepalen is
function macMajor() { try { return parseInt(String(process.getSystemVersion()).split('.')[0], 10) || 0; } catch { return 0; } }
// macOS vraagt zelf toestemming voor microfoon/camera, maar alleen als de app er expliciet om vraagt.
// Dezelfde vraag wordt maar één keer tegelijk gesteld (de site vraagt vaak microfoon en camera vlak achter elkaar).
const macAsk = {}, macDeniedShown = {};
const askMac = (kind) => (macAsk[kind] = macAsk[kind] || systemPreferences.askForMediaAccess(kind).catch(() => false).finally(() => { delete macAsk[kind]; }));
async function macDenied(kind) {
  if (macDeniedShown[kind]) return;
  macDeniedShown[kind] = true;
  const nl = kind === 'microphone' ? 'microfoon' : 'camera', en = kind === 'microphone' ? 'microphone' : 'camera';
  dialog.showMessageBox(win || undefined, (await siteLang()).startsWith('en') ? { type: 'info', buttons: ['Open System Settings', 'Cancel'], defaultId: 0, cancelId: 1, title: 'No access', message: 'Infinitum is not allowed to use your ' + en + '.', detail: 'Turn Infinitum on in System Settings → Privacy & Security → ' + (kind === 'microphone' ? 'Microphone' : 'Camera') + ' and then restart the app.' }
    : { type: 'info', buttons: ['Open Systeeminstellingen', 'Annuleren'], defaultId: 0, cancelId: 1, title: 'Geen toegang', message: 'Infinitum mag je ' + nl + ' niet gebruiken.', detail: 'Zet Infinitum aan bij Systeeminstellingen → Privacy en beveiliging → ' + (kind === 'microphone' ? 'Microfoon' : 'Camera') + ' en start de app daarna opnieuw.' })
    .then(({ response }) => { if (response === 0) shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_' + (kind === 'microphone' ? 'Microphone' : 'Camera')); });
}
async function ensureMacMedia(types) {
  if (process.platform !== 'darwin') return true;
  let ok = true;
  for (const t of types) {
    const kind = t === 'audio' ? 'microphone' : t === 'video' ? 'camera' : null;
    if (!kind) continue;
    let st = systemPreferences.getMediaAccessStatus(kind);
    if (st === 'not-determined') { await askMac(kind); st = systemPreferences.getMediaAccessStatus(kind); }
    if (st !== 'granted') { ok = false; if (st === 'denied' || st === 'restricted') macDenied(kind); }
  }
  return ok;
}
// 1.1.8: schermdelen op de Mac. Zonder toestemming voor Schermopname geeft macOS alleen je bureaubladachtergrond (geen vensters, een "leeg" scherm):
// dan lijkt het of delen werkt maar zien anderen niets. macOS geeft een nieuwe toestemming bovendien pas door na een herstart van de app.
// Daarom eerst kijken, en anders uitleggen wat er moet gebeuren, met een knop naar de instellingen en een knop om te herstarten.
async function macScreenOk() {
  let st = 'unknown';
  try { st = systemPreferences.getMediaAccessStatus('screen'); } catch {}
  if (st === 'granted') return true;
  if (st === 'not-determined') { try { await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }); } catch {} }   // laat macOS de vraag stellen en zet Infinitum in de lijst
  const { response } = await dialog.showMessageBox(win || undefined, (await siteLang()).startsWith('en') ? { type: 'info', buttons: ['Open System Settings', 'Restart Infinitum', 'Cancel'], defaultId: 0, cancelId: 2, title: 'Permission to share your screen',
    message: 'Infinitum is not allowed to share your screen yet.',
    detail: 'Turn Infinitum on in System Settings → Privacy & Security → Screen Recording. Then restart Infinitum: macOS only passes on the permission after a restart.\n\nIs Infinitum already turned on there? Remove it with the − button (or turn it off and on again) and restart Infinitum. After a new version of the app, macOS sometimes no longer recognised an old permission.' }
    : { type: 'info', buttons: ['Open Systeeminstellingen', 'Infinitum herstarten', 'Annuleren'], defaultId: 0, cancelId: 2, title: 'Toestemming voor schermdelen',
    message: 'Infinitum mag je scherm nog niet delen.',
    detail: 'Zet Infinitum aan bij Systeeminstellingen → Privacy en beveiliging → Schermopname. Start Infinitum daarna opnieuw: macOS geeft de toestemming pas na een herstart door.\n\nStaat Infinitum daar al aan? Haal hem dan weg met de knop − (of zet hem uit en weer aan) en herstart Infinitum. Na een nieuwe versie van de app herkende macOS een oude toestemming soms niet meer.' });
  if (response === 0) shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture').catch(() => {});
  if (response === 1) { quitting = true; if (mediaCtl) mediaCtl.stop(); if (gamesCtl) gamesCtl.stop(); app.relaunch(); app.exit(0); }
  return false;
}
let lastShareAudio = false;
// 1.1.35: het keuzevenster in de taal van de app. De site zet zijn taal op <html lang>; staat hij op Eends, dan kwaakt het venster mee.
const PICK_NL = { titel: 'Wat wil je delen?', uitleg: 'Kies een scherm of een venster en klik op Delen.', geluid: 'Geluid van je computer delen',
  let_op: 'Let op: de ander hoort dan ook Infinitum zelf, dus zichzelf terug. Laat dit uit als je alleen beeld wilt delen.',
  annuleren: 'Annuleren', delen: 'Delen', schermen: 'Schermen', vensters: 'Vensters', niets: 'Er is niets om te delen gevonden.' };
const PICK_EN = { titel: 'What do you want to share?', uitleg: 'Choose a screen or a window and click Share.', geluid: 'Share your computer\'s sound',
  let_op: 'Note: the other person will also hear Infinitum itself, so their own voice comes back. Leave this off if you only want to share the picture.',
  annuleren: 'Cancel', delen: 'Share', schermen: 'Screens', vensters: 'Windows', niets: 'Nothing to share was found.' };
async function askPage(code, fallback) {   // iets vragen aan de site; antwoordt die niet snel, dan gaan we door
  if (!win || win.isDestroyed()) return fallback;
  try { return (await Promise.race([win.webContents.executeJavaScript(code), new Promise((r) => setTimeout(r, 1000, fallback))])) || fallback; } catch { return fallback; }
}
const siteLang = async () => String(await askPage('document.documentElement.lang', 'nl')).toLowerCase();
async function pickerTexts() {
  const taal = await siteLang();
  if (taal.startsWith('en')) return { taal: 'en', teksten: PICK_EN };
  if (taal === 'x-eend') {
    const k = await askPage('(() => { const f = globalThis.__INF_KWEK && globalThis.__INF_KWEK.kwek; return f ? ' + JSON.stringify(Object.values(PICK_NL)) + '.map((t) => String(f(t))) : null; })()', null);
    if (Array.isArray(k)) return { taal, teksten: Object.fromEntries(Object.keys(PICK_NL).map((x, i) => [x, x === 'let_op' ? PICK_NL[x] : k[i]])) };
  }
  return { taal: 'nl', teksten: PICK_NL };
}
async function pickSource(list, canAudio) {
  const tx = await pickerTexts();
  return new Promise((resolve) => {
    const p = new BrowserWindow({ width: 760, height: 560, parent: win || undefined, modal: !!win, title: tx.teksten.titel, autoHideMenuBar: true, backgroundColor: '#0b1020', icon: path.join(__dirname, 'build', 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'picker-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    let done = false;
    const finish = (v) => { if (done) return; done = true; ipcMain.removeListener('picker-choice', onChoice); resolve(v); if (!p.isDestroyed()) p.close(); };
    const onChoice = (e, id, audio) => { if (e.sender === p.webContents) finish(id ? { id, audio: !!audio } : null); };
    ipcMain.on('picker-choice', onChoice);
    p.on('closed', () => finish(null));
    p.loadFile(path.join(__dirname, 'picker.html')).then(() => p.webContents.send('sources', { list, canAudio, audio: lastShareAudio, taal: tx.taal, teksten: tx.teksten }));
  });
}

// ---- updates van de app zelf (de website werkt zichzelf al bij) ----
// 1.1.8: zie updates.js. Windows en Mac krijgen een melding als er een nieuwe versie is en werken zichzelf bij; je hoeft niets te verwijderen.
const updLog = (m) => { console.log(m); try { fs.appendFileSync(path.join(app.getPath('userData'), 'update.log'), '[' + new Date().toISOString() + '] ' + m + '\n'); } catch {} };
let updater = null;
function checkUpdates() {
  if (updater) return;
  const { execFile, spawn } = require('child_process');
  updater = require('./updates.js').create({
    app, dialog, shell, net, Notification, platform: process.platform, repo: cfg.releasesRepo, log: updLog,
    getWin: () => (win && !win.isDestroyed() ? win : null),
    execFile: (cmd, args) => new Promise((res, rej) => execFile(cmd, args, { maxBuffer: 4 * 1024 * 1024 }, (e, stdout, stderr) => (e ? rej(Object.assign(e, { stdout, stderr })) : res({ stdout: String(stdout), stderr: String(stderr) })))),
    spawnDetached: (cmd, args) => { const c = spawn(cmd, args, { detached: true, stdio: 'ignore' }); c.unref(); },
    beforeQuit: () => { quitting = true; if (mediaCtl) mediaCtl.stop(); if (gamesCtl) gamesCtl.stop(); },
    onChange: () => updateTrayMenu()
  });
  updater.start();
  updateTrayMenu();
}

app.whenReady().then(() => {
  { const l = process.argv.find((a) => String(a).startsWith(PROTOCOL + '://')); if (l) pendingLink = l; }
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' }, { label: 'Beeld', submenu: [{ role: 'reload' }, { role: 'forceReload' }, { role: 'togglefullscreen' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] }, { role: 'windowMenu' },
    { role: 'help', label: 'Help', submenu: [{ label: 'Controleren op updates…', click: () => updater && updater.check(true) }] }
  ]) : null);
  setupPermissions();
  createWindow();
  if (process.platform === 'darwin') {
    // 1.1.17: naar een ander bureaublad geveegd (of terug): opnieuw bepalen of je meekijkt; en voor de zekerheid elke 1,5 s zolang het venster de focus heeft
    try { systemPreferences.subscribeWorkspaceNotification('NSWorkspaceActiveSpaceDidChangeNotification', () => { syncAttention(); setTimeout(syncAttention, 500); }); } catch (e) { console.warn('Bureaublad volgen:', e && e.message); }
    setInterval(() => { if (win && !win.isDestroyed() && (win.isFocused() || attn)) syncAttention(); }, 1500);
  }
  createTray();
  checkUpdates();
  app.on('activate', () => { focusWin(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin' && quitting) app.quit(); });

// ---- icoontje op de achtergrond (pb67) ----
// 1.1.8: met "Controleren op updates…" (of "Bijwerken naar …" als er een klaarstaat), zie updates.js
function updateTrayMenu() {
  if (!tray) return;
  try {
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Infinitum openen', click: () => focusWin() },
      { type: 'separator' },
      ...(updater ? updater.menuItems() : []),
      { label: 'Versie ' + app.getVersion(), enabled: false },
      { type: 'separator' },
      { label: 'Infinitum afsluiten', click: () => { quitting = true; app.quit(); } }
    ]));
  } catch (e) { console.warn('Menu bij het icoontje:', e && e.message); }
}
// Windows: bij het klokje (onder het pijltje ^), in kleur. Mac: in de menubar als "template"-plaatje (alleen vorm; macOS maakt het wit in een donkere
// menubar en zwart in een lichte, zodat het altijd leesbaar is). Klikken opent het venster, rechtsklik geeft het menu.
function createTray() {
  if (tray) return;
  try {
    let img;
    if (process.platform === 'darwin') { img = nativeImage.createFromPath(path.join(__dirname, 'build', 'trayTemplate.png')); img.setTemplateImage(true); }
    else img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 32, height: 32 });
    tray = new Tray(img);
    tray.setToolTip('Infinitum draait op de achtergrond');
    updateTrayMenu();
    if (process.platform !== 'darwin') tray.on('click', () => focusWin());
  } catch (e) { console.warn('Icoon op de achtergrond mislukt:', e && e.message); tray = null; quitting = true; }   // geen icoontje = niet verbergen, anders kom je er niet meer bij
}
