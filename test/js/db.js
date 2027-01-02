import { _t, _x } from './i18n.js?v=1.0.129';
/* De database-laag van Infinitum (stap 9): één plek die kiest of de app met Firestore of met PocketBase praat.
   Alle bestanden importeren de Firestore-functies (collection, doc, getDoc, onSnapshot, writeBatch, ...) vanaf hier in plaats van van Google.
   - Standaard (v1.0): PocketBase. Alleen ?backend=firestore in de adresbalk geeft die ene pagina Firestore (niet onthouden).
   - PocketBase: open de app één keer met  ?backend=pocketbase  (wordt onthouden in deze browser). Terug naar Firestore:  ?backend=firestore .
   De vertaling naar PocketBase staat in js/pb.js. Inloggen blijft Firebase Auth; pbLogin() wisselt het Firebase-token om voor een PocketBase-sessie. */

const FS = globalThis.__infFS || null;   // testsite: alleen bij ?backend=firestore, zie web.html en firestore-oud.js
import { createPB } from './pb.js?v=2.2.13s1';

// het adres van je PocketBase (via Tailscale Funnel)
const PB_URL = 'https://infinitum-db.tail15ab2e.ts.net';

// v1.0: altijd PocketBase. Alleen als de adresbalk ?backend=firestore bevat, gebruikt die ene pagina Firestore (wordt NIET onthouden).
let chosen = PB_URL ? 'pocketbase' : 'firestore';
try { if (new URLSearchParams(location.search).get('backend') === 'firestore' && FS) chosen = 'firestore'; } catch (_) { /* */ }
try { localStorage.removeItem('infinitum.backend'); localStorage.removeItem('infinitum.backend.v1'); } catch (_) { /* oude keuzes opruimen */ }
export const BACKEND = chosen;
export const PB_ADDR = PB_URL;   // v1.0 pb20: Admin -> Opslag wijst hiermee naar het beheerpaneel van PocketBase
console.info('[Infinitum] build pb17 · database kiest:', chosen, '· adres:', location.search || '(geen ?backend)');

const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
/* v2.2.273: hooguit één databaselaag per pagina. Vlak na een update kan een deel van de app nog de oude versie zijn; dan wordt dit bestand twee keer geladen
   (met een ander nummer erachter). Met twee lagen herkenden ze elkaars gegevens niet ("Ongeldig documentpad") en was de tweede niet ingelogd. De eerste wint.
   Laat daarom ook het nummer achter db.js (?v=1.0.33) overal zo staan, ook als dit bestand verandert. */
const pb = BACKEND === 'pocketbase'
  ? globalThis.__infPB || (globalThis.__infPB = createPB({ url: PB_URL.replace(/\/$/, ''), fetch: (...a) => fetch(...a), EventSource: window.EventSource,
      sha256hex: async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))) }))
  : null;
const I = pb || FS;
if (pb) console.info('[Infinitum] database: PocketBase (' + PB_URL + ')');

export const collection = I.collection, doc = I.doc, getDoc = I.getDoc, getDocs = I.getDocs, setDoc = I.setDoc, updateDoc = I.updateDoc, deleteDoc = I.deleteDoc,
  addDoc = I.addDoc, query = I.query, where = I.where, orderBy = I.orderBy, limit = I.limit, onSnapshot = I.onSnapshot, serverTimestamp = I.serverTimestamp,
  writeBatch = I.writeBatch, arrayUnion = I.arrayUnion, arrayRemove = I.arrayRemove, deleteField = I.deleteField, Timestamp = I.Timestamp, runTransaction = I.runTransaction;

// na het inloggen met Firebase: een PocketBase-sessie openen (in Firestore-modus doet dit niets)
export async function pbLogin(user) { if (pb) await pb.login((force) => user.getIdToken(!!force)); }
export function pbLogout() { if (pb) pb.logout(); }
// je eigen account en alles wat erbij hoort op de server verwijderen (PocketBase-modus; in Firestore doet een Cloud Function dat na het verwijderen van het inlogaccount)
export async function pbDeleteAccount() { if (!pb) return null; return pb.api('POST', '/api/delete-account', { confirm: 'delete' }); }
// v0.1: een route op de PocketBase-server aanroepen (alleen in PocketBase-modus; bijv. /api/admin-streak voor moderators)
export async function pbCall(path, body) { if (!pb) throw new Error(_t('Geen PocketBase.')); return pb.api('POST', path, body); }
// pb149: zelfde, maar ook bij het sluiten van de pagina (keepalive, zonder antwoord). Geeft false als het niet kon.
/* v2.1.0 pb170: een bestand naar een PocketBase-route sturen (multipart), met voortgang. Geeft { promise, abort }.
   onProgress(0..1). Een fout van de server komt terug als Error met zijn melding. */
export function pbUpload(path, form, onProgress) {
  const xhr = new XMLHttpRequest();
  const promise = new Promise((resolve, reject) => {
    if (!pb) { reject(new Error(_t('Geen PocketBase.'))); return; }
    xhr.open('POST', PB_URL.replace(/\/$/, '') + path);
    const t = pb.getToken(); if (t) xhr.setRequestHeader('Authorization', t);
    xhr.responseType = 'json';
    if (onProgress) xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      const j = xhr.response && typeof xhr.response === 'object' ? xhr.response : null;
      if (xhr.status >= 200 && xhr.status < 300 && j) resolve(j);
      else reject(new Error((j && _x(j.message)) || (xhr.status === 413 ? _t('Dit bestand is te groot.') : _t('Uploaden mislukt ({0}).', (xhr.status || 'geen verbinding')))));
    };
    xhr.onerror = () => reject(new Error(_t('Geen verbinding met de server.')));
    xhr.onabort = () => reject(Object.assign(new Error(_t('Geannuleerd.')), { aborted: true }));
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}
export function pbBeacon(path, body) { return pb ? pb.beacon(path, body) : false; }
export function setBackend(name) {
  const u = new URL(location.href); if (name === 'firestore') u.searchParams.set('backend', 'firestore'); else u.searchParams.delete('backend');
  location.href = u.toString();
}
