/* Updates van de desktopapp zelf (1.1.8). De website werkt zichzelf al bij; dit gaat over het programma (Electron) eromheen.
   - Kijkt 20 seconden na het starten, daarna elke 4 uur (de app draait vaak dagen door op de achtergrond), en als je bij het icoontje
     op "Controleren op updates" klikt.
   - Windows: electron-updater downloadt de nieuwe versie op de achtergrond. Daarna een melding en de vraag "Nu herstarten?". Zeg je Later,
     dan wordt hij geïnstalleerd als je Infinitum afsluit.
   - Mac: automatisch bijwerken via Apple (Squirrel) kan alleen met een betaald Apple-certificaat. Daarom doen we het zelf:
     latest-mac.yml lezen, de .zip downloaden, de controlegetal (sha512) nakijken, uitpakken met ditto, de handtekening controleren
     (en als de huidige app een vaste handtekening heeft: dat de nieuwe dezelfde heeft), dan afsluiten en een klein script laat de nieuwe
     app op de plek van de oude zetten en start hem. Lukt iets niet, dan blijft de oude app gewoon staan en kun je zelf downloaden.
   Alles wat met Electron of het systeem praat, komt binnen via `deps`; zo is de logica zonder Electron te testen (tests/run-tests-desk-update.mjs). */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const FIRST_MS = 20 * 1000, EVERY_MS = 4 * 3600 * 1000, SNOOZE_MS = 24 * 3600 * 1000;

const newer = (a, b) => { const x = String(a).split('.').map((n) => parseInt(n, 10) || 0), y = String(b).split('.').map((n) => parseInt(n, 10) || 0); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

/* Het kleine stukje YAML dat electron-builder schrijft (latest-mac.yml / latest.yml): version, files (url, sha512, size), path, sha512. */
function parseLatestYml(text) {
  const out = { version: '', files: [], path: '', sha512: '' };
  let cur = null, inFiles = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const m = /^(\s*)(-\s+)?([A-Za-z0-9_]+):\s*(.*)$/.exec(raw);
    if (!m) continue;
    const indent = m[1].length, dash = !!m[2], key = m[3], val = m[4].trim().replace(/^['"]|['"]$/g, '');
    if (indent === 0 && !dash) { inFiles = key === 'files'; cur = null; if (key in out && key !== 'files') out[key] = val; continue; }
    if (!inFiles) continue;
    if (dash) { cur = {}; out.files.push(cur); }
    if (cur) cur[key] = key === 'size' ? Number(val) : val;
  }
  return out;
}
const pickZip = (info) => (info.files || []).find((f) => /\.zip$/i.test(f.url || '')) || null;
/* /Applications/Infinitum.app/Contents/MacOS/Infinitum -> /Applications/Infinitum.app */
function bundleOf(execPath) { const i = String(execPath).indexOf('.app/'); return i < 0 ? '' : String(execPath).slice(0, i + 4); }
/* Mag de app zichzelf vervangen? Niet vanaf de .dmg, niet "verplaatst" door macOS (App Translocation), en de map moet schrijfbaar zijn. */
function canSelfUpdate(bundle, access) {
  if (!bundle) return { ok: false, why: 'De app is niet als .app gestart.' };
  if (/\/AppTranslocation\//.test(bundle) || /^\/Volumes\//.test(bundle)) return { ok: false, why: 'Infinitum draait niet vanuit de map Programma\'s. Sleep Infinitum eerst naar Programma\'s en open hem daar.' };
  try { access(path.dirname(bundle)); access(bundle); } catch (_) { return { ok: false, why: 'Infinitum mag zijn eigen map niet aanpassen (' + path.dirname(bundle) + ').' }; }
  return { ok: true, why: '' };
}
/* Het script dat na het afsluiten de nieuwe app op zijn plek zet. $1 = pid van de app, $2 = huidige .app, $3 = nieuwe .app, $4 = logbestand, $5 = open-commando. */
const SWAP_SH = `#!/bin/bash
PID="$1"; OLD="$2"; NEW="$3"; LOG="$4"; OPEN="\${5:-/usr/bin/open}"
exec >>"$LOG" 2>&1
echo "[$(date)] wachten tot Infinitum ($PID) dicht is"
for i in $(seq 1 600); do kill -0 "$PID" 2>/dev/null || break; sleep 0.2; done
if kill -0 "$PID" 2>/dev/null; then echo "Infinitum ging niet dicht; niets veranderd"; exit 1; fi
BAK="$OLD.oud-$$"
if ! mv "$OLD" "$BAK"; then echo "oude app wegzetten mislukt"; "$OPEN" "$OLD"; exit 1; fi
if ! mv "$NEW" "$OLD"; then echo "nieuwe app plaatsen mislukt; oude terug"; mv "$BAK" "$OLD"; "$OPEN" "$OLD"; exit 1; fi
rm -rf "$BAK"
xattr -cr "$OLD" 2>/dev/null
echo "bijgewerkt; starten"
"$OPEN" "$OLD"
`;
/* "designated => ..." uit codesign -d -r- (de vaste identiteit van een app). Ad-hoc ondertekend = een cdhash: dan is er niets vasts om te vergelijken. */
function designatedOf(text) { const m = /designated\s*=>\s*(.+)/.exec(String(text || '')); const r = m ? m[1].trim() : ''; return /cdhash/i.test(r) ? '' : r; }

function create(deps) {
  const { app, dialog, shell, net, Notification, getWin, platform, repo, log, beforeQuit, onChange } = deps;
  const fetchFn = deps.fetch || ((u, o) => net.fetch(u, o));
  const execFileP = deps.execFile;   // (cmd, args) => Promise<{ stdout, stderr }>
  const spawnDetached = deps.spawnDetached;   // (cmd, args) => void
  const base = 'https://github.com/' + repo + '/releases/latest/download/';
  const releases = 'https://github.com/' + repo + '/releases/latest';
  const st = { busy: false, ready: '', available: '', progress: -1, dismissed: {}, lastError: '', timer: null, win: null };
  const changed = () => { try { onChange && onChange(); } catch (_) {} };
  const say = (opts) => dialog.showMessageBox(getWin() || undefined, Object.assign({ type: 'info', defaultId: 0 }, opts));
  const notify = (title, body, click) => { try { if (Notification && Notification.isSupported()) { const n = new Notification({ title, body, silent: false }); if (click) n.on('click', click); n.show(); } } catch (_) {} };
  const progress = (p) => { st.progress = p; const w = getWin(); try { if (w && !w.isDestroyed()) w.setProgressBar(p < 0 ? -1 : p); } catch (_) {} changed(); };
  const snoozed = (v) => !!st.dismissed[v] && Date.now() - st.dismissed[v] < SNOOZE_MS;

  /* ---------- Windows ---------- */
  let au = null, manualWin = false, askedWin = '';
  function winSetup() {
    if (au) return au;
    au = deps.autoUpdater || require('electron-updater').autoUpdater;
    au.autoDownload = true; au.autoInstallOnAppQuit = true;
    au.on('update-available', (i) => { st.available = i.version; changed(); if (manualWin) notify('Nieuwe versie van Infinitum', 'Versie ' + i.version + ' wordt op de achtergrond gedownload.'); });
    au.on('download-progress', (p) => progress(Math.max(0, Math.min(1, (p.percent || 0) / 100))));
    au.on('update-not-available', () => { st.busy = false; progress(-1); if (manualWin) { manualWin = false; say({ title: 'Geen update', message: 'Je hebt de nieuwste versie van Infinitum (' + app.getVersion() + ').', buttons: ['OK'] }); } changed(); });
    au.on('error', (e) => { st.busy = false; progress(-1); st.lastError = (e && e.message) || String(e); log('Update (Windows): ' + st.lastError); if (manualWin) { manualWin = false; say({ type: 'warning', title: 'Update', message: 'Controleren op updates lukte niet.', detail: st.lastError.slice(0, 300), buttons: ['Downloaden', 'Sluiten'], cancelId: 1 }).then((r) => { if (r.response === 0) shell.openExternal(releases); }); } changed(); });
    au.on('update-downloaded', (i) => {
      st.busy = false; st.ready = i.version; progress(-1); changed();
      if (askedWin === i.version && !manualWin) return;
      askedWin = i.version; manualWin = false;
      notify('Update klaar', 'Infinitum ' + i.version + ' staat klaar. Herstart om bij te werken.', () => installWin());
      say({ title: 'Update klaar', message: 'Infinitum ' + i.version + ' staat klaar.', detail: 'Herstart nu om bij te werken (duurt een paar seconden). Kies je Later, dan wordt hij geïnstalleerd zodra je Infinitum afsluit (icoontje bij het klokje → Infinitum afsluiten).', buttons: ['Nu herstarten', 'Later'], cancelId: 1 })
        .then((r) => { if (r.response === 0) installWin(); });
    });
    return au;
  }
  function installWin() { try { beforeQuit && beforeQuit(); } catch (_) {} setImmediate(() => au.quitAndInstall(true, true)); }
  async function checkWin(manual) {
    winSetup();
    if (st.ready) { if (manual) installAsk(); return; }
    manualWin = !!manual; st.busy = true; changed();
    try { await au.checkForUpdates(); } catch (e) { /* het 'error'-event laat het al zien */ }
  }
  function installAsk() {
    if (platform === 'win32') return say({ title: 'Update klaar', message: 'Infinitum ' + st.ready + ' staat klaar.', buttons: ['Nu herstarten', 'Later'], cancelId: 1 }).then((r) => { if (r.response === 0) installWin(); });
    return macUpdate(st.available);
  }

  /* ---------- Mac ---------- */
  let macInfo = null;
  async function macCheck(manual) {
    if (st.busy) { if (manual) say({ message: 'Infinitum is al aan het bijwerken…', buttons: ['OK'] }); return; }
    st.busy = true; changed();
    let info = null;
    try {
      const r = await fetchFn(base + 'latest-mac.yml', { cache: 'no-store' });
      if (!r.ok) throw new Error('latest-mac.yml: HTTP ' + r.status);
      info = parseLatestYml(await r.text());
    } catch (e) {
      st.busy = false; st.lastError = e.message; log('Update (Mac): ' + e.message); changed();
      if (manual) say({ type: 'warning', title: 'Update', message: 'Controleren op updates lukte niet.', detail: e.message, buttons: ['Downloaden', 'Sluiten'], cancelId: 1 }).then((x) => { if (x.response === 0) shell.openExternal(releases); });
      return;
    }
    st.busy = false;
    if (!info.version || !newer(info.version, app.getVersion())) { st.available = ''; changed(); if (manual) say({ title: 'Geen update', message: 'Je hebt de nieuwste versie van Infinitum (' + app.getVersion() + ').', buttons: ['OK'] }); return; }
    macInfo = info; st.available = info.version; changed();
    if (!manual && snoozed(info.version)) return;
    const can = canSelfUpdate(bundleOf(deps.execPath || process.execPath), deps.access || ((p) => fs.accessSync(p, fs.constants.W_OK)));
    const zip = pickZip(info);
    notify('Nieuwe versie van Infinitum', 'Versie ' + info.version + ' is beschikbaar.');
    if (!can.ok || !zip) {
      const r = await say({ title: 'Nieuwe versie', message: 'Er is een nieuwe versie van Infinitum (' + info.version + ').', detail: (can.ok ? 'Deze versie kan zichzelf niet bijwerken.' : can.why) + ' Download hem en sleep Infinitum naar Programma\'s (vervang de oude).', buttons: ['Downloaden', 'Later'], cancelId: 1 });
      if (r.response === 0) shell.openExternal(releases); else st.dismissed[info.version] = Date.now();
      return;
    }
    const r = await say({ title: 'Nieuwe versie', message: 'Er is een nieuwe versie van Infinitum (' + info.version + ').', detail: 'Bijwerken duurt meestal minder dan een minuut. Daarna start Infinitum vanzelf opnieuw. Je hoeft niets te verwijderen of opnieuw te installeren.', buttons: ['Nu bijwerken', 'Later'], cancelId: 1 });
    if (r.response === 0) await macUpdate(info.version); else st.dismissed[info.version] = Date.now();
  }
  async function download(url, file, want) {
    const r = await fetchFn(url);
    if (!r.ok || !r.body) throw new Error('downloaden mislukt (HTTP ' + r.status + ')');
    const total = Number(r.headers.get('content-length')) || want.size || 0;
    const hash = crypto.createHash('sha512'), out = fs.createWriteStream(file);
    let got = 0;
    const reader = r.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const buf = Buffer.from(value); hash.update(buf); got += buf.length;
        if (!out.write(buf)) await new Promise((res) => out.once('drain', res));
        if (total) progress(Math.min(0.95, got / total * 0.95));
      }
    } finally { await new Promise((res) => out.end(res)); }
    const sum = hash.digest('base64');
    if (want.sha512 && sum !== want.sha512) throw new Error('het gedownloade bestand klopt niet (controlegetal). Probeer het later opnieuw.');
    if (want.size && got !== want.size) throw new Error('het gedownloade bestand is niet compleet.');
    return got;
  }
  async function macUpdate(version) {
    const info = macInfo, zip = info && pickZip(info);
    if (!info || !zip || info.version !== version) return macCheck(true);
    const bundle = bundleOf(deps.execPath || process.execPath);
    const tmp = path.join(deps.tmpDir || app.getPath('temp'), 'infinitum-update-' + version);
    st.busy = true; progress(0.01);
    try {
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
      fs.mkdirSync(tmp, { recursive: true });
      const zfile = path.join(tmp, 'Infinitum-mac.zip'), xdir = path.join(tmp, 'x');
      await download(new URL(zip.url, base).href, zfile, zip);
      fs.mkdirSync(xdir);
      await execFileP('/usr/bin/ditto', ['-x', '-k', zfile, xdir]);
      const name = (fs.readdirSync(xdir).find((n) => /\.app$/.test(n)));
      if (!name) throw new Error('in de download zit geen app.');
      const fresh = path.join(xdir, name);
      await execFileP('/usr/bin/xattr', ['-cr', fresh]).catch(() => {});
      const ver = (await execFileP('/usr/bin/plutil', ['-extract', 'CFBundleShortVersionString', 'raw', '-o', '-', path.join(fresh, 'Contents', 'Info.plist')])).stdout.trim();
      if (ver !== version) throw new Error('de download is versie ' + ver + ' in plaats van ' + version + '.');
      await execFileP('/usr/bin/codesign', ['--verify', '--deep', '--strict', fresh]);
      // heeft deze app een vaste handtekening, dan moet de nieuwe precies dezelfde hebben (anders is hij niet van ons)
      const mine = designatedOf(await execFileP('/usr/bin/codesign', ['-d', '-r-', bundle]).then((x) => x.stdout + x.stderr, () => ''));
      if (mine) await execFileP('/usr/bin/codesign', ['--verify', '-R', '=' + mine, fresh]).catch(() => { throw new Error('de nieuwe versie heeft niet dezelfde handtekening als deze app.'); });
      const sh = path.join(tmp, 'bijwerken.sh');
      fs.writeFileSync(sh, SWAP_SH, { mode: 0o755 });
      progress(1);
      log('Update (Mac): ' + app.getVersion() + ' -> ' + version + ', vervangen en herstarten');
      spawnDetached('/bin/bash', [sh, String(deps.pid || process.pid), bundle, fresh, path.join(deps.logDir || app.getPath('userData'), 'update.log')]);
      try { beforeQuit && beforeQuit(); } catch (_) {}
      app.quit();
      return true;
    } catch (e) {
      st.busy = false; progress(-1); st.lastError = e.message; log('Update (Mac) mislukt: ' + e.message); changed();
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
      const r = await say({ type: 'warning', title: 'Bijwerken lukte niet', message: 'Infinitum kon zichzelf niet bijwerken.', detail: e.message + ' Je huidige versie werkt gewoon door. Je kunt de nieuwe versie ook zelf downloaden.', buttons: ['Downloaden', 'Sluiten'], cancelId: 1 });
      if (r.response === 0) shell.openExternal(releases);
      return false;
    }
  }

  const check = (manual) => (platform === 'win32' ? checkWin(manual) : platform === 'darwin' ? macCheck(manual) : Promise.resolve());
  return {
    state: st,
    check,
    start() {
      if (!app.isPackaged || !repo || (platform !== 'win32' && platform !== 'darwin')) return false;
      if (st.timer) return true;
      setTimeout(() => check(false), FIRST_MS);
      st.timer = setInterval(() => check(false), EVERY_MS);
      return true;
    },
    /* menu-items voor het icoontje op de achtergrond */
    menuItems() {
      if (platform !== 'win32' && platform !== 'darwin') return [];
      if (st.ready && platform === 'win32') return [{ label: 'Herstarten en bijwerken naar ' + st.ready, click: () => installWin() }];
      if (st.busy) return [{ label: st.progress >= 0 ? 'Bijwerken… ' + Math.round(st.progress * 100) + '%' : 'Zoeken naar updates…', enabled: false }];
      if (st.available && platform === 'darwin') return [{ label: 'Bijwerken naar ' + st.available + '…', click: () => macUpdate(st.available) }];
      return [{ label: 'Controleren op updates…', click: () => check(true) }];
    }
  };
}

module.exports = { create, newer, parseLatestYml, pickZip, bundleOf, canSelfUpdate, designatedOf, SWAP_SH, FIRST_MS, EVERY_MS, SNOOZE_MS };
