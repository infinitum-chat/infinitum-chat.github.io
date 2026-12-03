// 1.1.9: op de Mac zelf om toestemming voor locatie vragen.
// Electron vraagt macOS nooit om toestemming voor Locatievoorzieningen: de melding "Infinitum wil je locatie gebruiken" kwam dus nooit,
// Infinitum verscheen niet in de lijst bij Locatievoorzieningen, en Chromium wachtte eindeloos op een besluit van het systeem.
// Daarom roepen we hier zelf CoreLocation aan (CLLocationManager requestWhenInUseAuthorization) via koffi, zonder eigen native code.
// Dit draait in het hoofdproces (de main thread van de app), dus macOS koppelt de toestemming aan Infinitum zelf (nl.infinitum.desktop).
// Lukt het laden niet, dan valt alles terug op het oude gedrag (gewoon toestaan).

// CLAuthorizationStatus: 0 = nog niet gevraagd, 1 = beperkt, 2 = geweigerd, 3 = altijd, 4 = tijdens gebruik
const NOT_DETERMINED = 0, AUTHORIZED = new Set([3, 4]);
const WAIT_MS = 120000, POLL_MS = 250;

let api = null, loadFailed = false, manager = null, pending = null;

function load() {
  if (api || loadFailed) return api;
  try {
    const koffi = require('koffi');
    koffi.load('/System/Library/Frameworks/CoreLocation.framework/CoreLocation');   // zorgt dat de klasse CLLocationManager bestaat
    const objc = koffi.load('/usr/lib/libobjc.A.dylib');
    const getClass = objc.func('void *objc_getClass(const char *name)');
    const sel = objc.func('void *sel_registerName(const char *name)');
    const sendPtr = objc.func('void *objc_msgSend(void *self, void *op)');
    const sendInt = objc.func('int objc_msgSend(void *self, void *op)');
    const sendVoid = objc.func('void objc_msgSend(void *self, void *op)');
    const cls = getClass('CLLocationManager');
    if (!cls) throw new Error('CLLocationManager niet gevonden');
    api = { cls, sel, sendPtr, sendInt, sendVoid, S: { alloc: sel('alloc'), init: sel('init'), retain: sel('retain'), status: sel('authorizationStatus'), request: sel('requestWhenInUseAuthorization') } };
  } catch (e) {
    loadFailed = true;
    console.warn('Locatie (Mac): CoreLocation laden lukte niet:', e && e.message);
  }
  return api;
}

// één CLLocationManager die blijft bestaan (anders verdwijnt de vraag van macOS meteen weer)
function mgr() {
  if (manager) return manager;
  const a = load();
  if (!a) return null;
  manager = a.sendPtr(a.sendPtr(a.cls, a.S.alloc), a.S.init);
  if (manager) a.sendPtr(manager, a.S.retain);
  return manager;
}

function status() {
  const a = load(), m = mgr();
  if (!a || !m) return -1;
  try { return a.sendInt(m, a.S.status); } catch { return -1; }
}

// true = Infinitum mag je locatie gebruiken; false = geweigerd (of geen antwoord); null = CoreLocation niet beschikbaar (dan oude gedrag)
function request() {
  if (process.platform !== 'darwin') return Promise.resolve(null);
  const s = status();
  if (s < 0) return Promise.resolve(null);
  if (AUTHORIZED.has(s)) return Promise.resolve(true);
  if (s !== NOT_DETERMINED) return Promise.resolve(false);
  if (pending) return pending;
  pending = new Promise((resolve) => {
    try { api.sendVoid(manager, api.S.request); } catch (e) { console.warn('Locatie (Mac): vragen lukte niet:', e && e.message); pending = null; return resolve(null); }
    const start = Date.now();
    const t = setInterval(() => {
      const now = status();
      if (now !== NOT_DETERMINED || Date.now() - start > WAIT_MS) {
        clearInterval(t);
        pending = null;
        resolve(AUTHORIZED.has(now));
      }
    }, POLL_MS);
  });
  return pending;
}

module.exports = { request, status };
