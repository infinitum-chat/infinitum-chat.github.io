/* Quiz: praten met de server (POST /api/quiz, pb377).
   In de app staat de quiz in een eigen vak; dan gaat alles via de app (globalThis.__infQuiz), die al ingelogd is.
   Los geopend: ben je in deze browser ingelogd bij Infinitum, dan gebruiken we dat; anders ben je gast. */
import { _t, _x } from './i18n.js?v=1.0.129';
import { hier, id } from './quizui.js?v=1.0.48';
const PB = 'https://infinitum-db.tail15ab2e.ts.net';   // zelfde adres als in js/db.js (die laden we hier niet: gasten hebben de rest van de app niet nodig)
export const brug = (() => { try { return window.parent !== window && window.parent.__infQuiz ? window.parent.__infQuiz : null; } catch { return null; } })();
export const IK = { uid: '', naam: '', mod: false, open: true, v: 377, pop: '', st: null, login: true };   // pop en st: je poppetje en wat je al deed (pb401).   v: wat de server kent (378: poppetjes, reacties, meer stijlen)
let token = '', user = null, off = 0, best = 1e9; export const nu = () => Date.now() + off;
async function post(pad, body, opnieuw) {
  let r; try { r = await fetch(PB + pad, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: JSON.stringify(body) }); } catch { throw Object.assign(new Error(_t('Geen verbinding. Kijk of je internet het doet.')), { status: 0 }); }
  if (r.status === 401 && user && !opnieuw && pad !== '/api/fb-login') { await aanmeld(true); return post(pad, body, true); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(_x(j.message || '') || _t('Er ging iets mis. Probeer het opnieuw.')), { status: r.status }); return j;
}
const aanmeld = async (vers) => { token = ''; token = (await post('/api/fb-login', { idToken: await user.getIdToken(!!vers) })).token || ''; };
/* ap: deze app weet dat één apparaat de host is (pb385), en niet elk apparaat met hetzelfde account */
export async function api(action, o = {}) {
  const t0 = Date.now(), b = { action, ap: 1, ...o }; let r; if (brug) { try { r = await brug.api(b); } catch (e) { throw Object.assign(new Error(_x(e?.message || '') || _t('Er ging iets mis. Probeer het opnieuw.')), { status: e?.status || 0 }); } } else r = await post('/api/quiz', b);
  if (r.now) { const t1 = Date.now(), d = t1 - t0; if (d <= best * 1.5) { best = Math.min(best, d); off = r.now - (t0 + t1) / 2; } } return r;
}
/* moderators hebben een melding gekregen: vraag er pushmeldingen bij aan, voor wie de app niet open heeft */
export async function push(nids) {
  if (!Array.isArray(nids) || !nids.length) return; if (brug) { brug.push?.(nids); return; } if (!user) return;
  try { const { PUSH_URL } = await import('./firebase.js?v=1.0.19s1'), t = await user.getIdToken(); for (const nid of nids.slice(0, 20)) fetch(PUSH_URL.replace(/\/$/, '') + '/notify', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ type: 'inbox', nid, backend: 'pocketbase' }) }).catch(() => {}); } catch (e) { console.warn('[quiz] pushmelding:', e); }
}
/* wie ben je? geeft de stand van zaken: { open, gast, tab, mode } */
export async function begin(ref) {
  if (!brug) { let was = false; try { was = localStorage.getItem('infinitum-signed-in') === '1'; } catch { /* privévenster */ } if (was) { try { const { auth } = await import('./firebase.js?v=1.0.19s1'); await auth.authStateReady?.(); user = auth.currentUser; if (user) await aanmeld(false); } catch (e) { console.warn('[quiz] niet ingelogd:', e); user = null; token = ''; } } IK.uid = user?.uid && token ? user.uid : ''; } else IK.uid = brug.uid();
  const r = await api('hallo', { log: true, ...ref }); IK.naam = r.naam || (IK.uid && brug?.naam?.()) || ''; IK.mod = !!r.mod; IK.open = r.open; IK.v = r.v || 377; IK.login = r.inst?.quiz?.login !== 'uit';   /* Admin -> Games -> Quiz (pb416) */ IK.pop = r.pop || ''; IK.st = r.st || null; return r;
}
/* Een tellertje op de server volgen: roept wat() aan bij elke verandering. Lukt dat niet, dan vragen we het gewoon om de paar seconden. */
export function volg(live, wat) {
  let es = null, weg = false, aan = false; const zie = () => { if (!document.hidden) wat(); };
  try { es = new EventSource(PB + '/api/realtime'); es.addEventListener('PB_CONNECT', async (e) => { try { const r = await fetch(PB + '/api/realtime', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId: JSON.parse(e.data).clientId, subscriptions: ['quizLive/' + live] }) }); aan = r.ok; if (!weg) wat(); } catch { aan = false; } }); es.addEventListener('quizLive/' + live, (e) => { if (weg) return; let r = null; try { r = JSON.parse(e.data).record; } catch { /* dan gewoon vragen */ } wat(r); }); es.onerror = () => { aan = false; }; } catch { /* dan alleen vragen */ }
  let n = 0; const t = setInterval(() => { if (++n % (aan ? 8 : 1) === 0) wat(); }, 2500); document.addEventListener('visibilitychange', zie); addEventListener('online', zie); return () => { weg = true; clearInterval(t); es?.close(); document.removeEventListener('visibilitychange', zie); removeEventListener('online', zie); };
}

/* ---------- foto's ---------- */
const bron = new Map(); export const fotoVan = (k) => { if (!bron.has(k)) bron.set(k, (async () => (await hier.haal('foto', k)) || (await api('foto', { k })).d)().catch(() => { bron.delete(k); return ''; })); return bron.get(k); };
export const fotoEl = (k, cls) => { const i = new Image(); i.className = cls || ''; i.alt = ''; i.draggable = false; fotoVan(k).then((d) => { if (d) i.src = d; else i.remove(); }); return i; };
export async function klein(f) {   // foto verkleinen tot hooguit ongeveer 190 kB
  const b = await createImageBitmap(f).catch(() => null); if (!b) throw new Error(_t('Deze foto kan niet worden geopend.')); for (const [m, q] of [[1280, .8], [1100, .7], [900, .62], [700, .55], [520, .5]]) { const s = Math.min(1, m / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * s)); c.height = Math.max(1, Math.round(b.height * s)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); let d = c.toDataURL('image/webp', q); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', q); if (d.length < 260000) return d; } throw new Error(_t('Deze foto is te groot.'));
}
/* account: true = in je eigen account; een object = bij een quiz die je samen maakt, of bij een snelle quiz */
export async function bewaarFoto(d, account) { const k = account ? (await api('fotoop', { ...(typeof account === 'object' ? account : {}), d })).k : id(); if (!account) await hier.zet('foto', k, d); bron.set(k, Promise.resolve(d)); return k; }
export const fotos = (q) => [...new Set(q.r.flatMap((r) => r.v.map((v) => v.foto)).filter(Boolean))];
/* foto's van een quiz ergens anders neerzetten (van browser naar account, of andersom); geeft een kopie van de quiz */
export async function verhuis(q, account) { const n = structuredClone(q), m = {}; for (const k of fotos(q)) { const d = await fotoVan(k); if (d) m[k] = await bewaarFoto(d, account); } for (const r of n.r) for (const v of r.v) if (v.foto) { if (m[v.foto]) v.foto = m[v.foto]; else delete v.foto; } return n; }
