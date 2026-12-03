// 1.1.9: op de Mac zelf om toestemming voor locatie vragen.
// Electron vraagt macOS nooit om toestemming voor Locatievoorzieningen: de melding "Infinitum wil je locatie gebruiken" kwam dus nooit,
// Infinitum verscheen niet in de lijst bij Locatievoorzieningen, en Chromium wachtte eindeloos op een besluit van het systeem.
// Daarom roepen we hier zelf CoreLocation aan (CLLocationManager requestWhenInUseAuthorization) via koffi, zonder eigen native code.
// Dit draait in het hoofdproces (de main thread van de app), dus macOS koppelt de toestemming aan Infinitum zelf (nl.infinitum.desktop).
// Lukt het laden niet, dan valt alles terug op het oude gedrag (gewoon toestaan).
// 1.1.10: ook de positie zelf halen we hier op. Met toestemming gaf Chromium in Electron op de Mac nog steeds "Timeout expired":
// het startte de locatiedienst nooit. getPosition() start CoreLocation zelf en leest de laatste meting (CLLocationManager.location).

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
    const sendDbl = objc.func('double objc_msgSend(void *self, void *op)');
    const sendSetDbl = objc.func('void objc_msgSend(void *self, void *op, double v)');
    const Coord = koffi.struct('InfCLLocationCoordinate2D', { latitude: 'double', longitude: 'double' });
    const sendCoord = objc.func('objc_msgSend', Coord, ['void *', 'void *']);
    const cls = getClass('CLLocationManager');
    if (!cls) throw new Error('CLLocationManager niet gevonden');
    api = { cls, sel, sendPtr, sendInt, sendVoid, sendDbl, sendSetDbl, sendCoord, S: {
      alloc: sel('alloc'), init: sel('init'), retain: sel('retain'), status: sel('authorizationStatus'), request: sel('requestWhenInUseAuthorization'),
      start: sel('startUpdatingLocation'), stop: sel('stopUpdatingLocation'), accuracy: sel('setDesiredAccuracy:'), location: sel('location'),
      coordinate: sel('coordinate'), hAcc: sel('horizontalAccuracy'), alt: sel('altitude'), vAcc: sel('verticalAccuracy'), speed: sel('speed'), course: sel('course'),
      timestamp: sel('timestamp'), since1970: sel('timeIntervalSince1970') } };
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

// De laatste meting van CoreLocation als { coords, timestamp } (zoals de browser), of null als er nog geen is.
function readFix() {
  const a = api, loc = a.sendPtr(manager, a.S.location);
  if (!loc) return null;
  const acc = a.sendDbl(loc, a.S.hAcc);
  if (!(acc >= 0)) return null;   // negatief = ongeldige meting
  const c = a.sendCoord(loc, a.S.coordinate), ts = a.sendPtr(loc, a.S.timestamp);
  const vAcc = a.sendDbl(loc, a.S.vAcc), speed = a.sendDbl(loc, a.S.speed), course = a.sendDbl(loc, a.S.course);
  return {
    coords: { latitude: c.latitude, longitude: c.longitude, accuracy: acc, altitude: vAcc >= 0 ? a.sendDbl(loc, a.S.alt) : null, altitudeAccuracy: vAcc >= 0 ? vAcc : null,
      heading: course >= 0 ? course : null, speed: speed >= 0 ? speed : null },
    timestamp: ts ? Math.round(a.sendDbl(ts, a.S.since1970) * 1000) : Date.now()
  };
}

// Fouten met dezelfde codes als de browser: 1 = geweigerd, 2 = niet beschikbaar, 3 = duurde te lang
const geoErr = (code, message) => ({ ok: false, code, message });
let watchers = 0;
// opts: { timeout, maximumAge, enableHighAccuracy }. Geeft { ok: true, position } of { ok: false, code, message }.
async function getPosition(opts) {
  opts = opts || {};
  const allowed = await request();
  if (allowed === null) return geoErr(2, 'CoreLocation is niet beschikbaar (Infinitum-app)');
  if (!allowed) return geoErr(1, 'Locatievoorzieningen staan uit voor Infinitum (macOS)');
  const a = api, timeout = Math.min(Math.max(Number(opts.timeout) || 20000, 1000), 120000), maxAge = Math.max(Number(opts.maximumAge) || 0, 0);
  const begin = Date.now();
  try {
    a.sendSetDbl(manager, a.S.accuracy, opts.enableHighAccuracy === false ? 100 : -1);   // -1 = kCLLocationAccuracyBest
    if (watchers++ === 0) a.sendVoid(manager, a.S.start);
  } catch (e) { watchers = Math.max(0, watchers - 1); return geoErr(2, 'Starten mislukt: ' + (e && e.message)); }
  return new Promise((resolve) => {
    let best = null;
    const done = (r) => { clearInterval(t); if (--watchers <= 0) { watchers = 0; try { a.sendVoid(manager, a.S.stop); } catch {} } resolve(r); };
    const t = setInterval(() => {
      let f = null;
      try { f = readFix(); } catch (e) { return done(geoErr(2, 'Uitlezen mislukt: ' + (e && e.message))); }
      const now = Date.now();
      if (f && now - f.timestamp <= Math.max(maxAge, now - begin + 2000)) {   // oude meting alleen als die jong genoeg is (maximumAge) of tijdens dit verzoek binnenkwam
        if (!best || f.coords.accuracy <= best.coords.accuracy) best = f;
        // goed genoeg, of na 5 seconden de beste die er is
        if (best.coords.accuracy <= 100 || now - begin > 5000) return done({ ok: true, position: best });
      }
      if (now - begin > timeout) return done(best ? { ok: true, position: best } : geoErr(3, 'Timeout expired (macOS gaf geen positie)'));
    }, 250);
  });
}

module.exports = { request, status, getPosition, available: () => process.platform === 'darwin' && !!load() };
