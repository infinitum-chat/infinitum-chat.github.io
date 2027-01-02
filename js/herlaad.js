/* =====================  Herladen tijdens een gesprek  =====================
   Herlaad je de pagina terwijl je belt of in een spraakkanaal zit, dan kom je er vanzelf weer in: zelfde pagina, microfoon en geluid zoals ze
   stonden, camera, scherm delen, het losse venster op dezelfde plek en volledig scherm.
   Wat er liep staat heel even in sessionStorage (alleen dit tabblad); na het lezen is het weg. Het telt alleen bij echt herladen, binnen 2 minuten.
   Viel de pc zelf uit (bluescreen, stroom weg, app gecrasht), dan staat er bij het openen een knop om weer mee te doen. Daarvoor staat het gesprek ook
   in IndexedDB, met 'strict': dan staat het echt op de schijf en niet alleen in het geheugen van Windows. Sloot je de app gewoon, dan komt er geen knop.
   Crashte alleen de pagina en startte de app die zelf opnieuw, dan ga je vanzelf terug, net als bij herladen: BEZIG staat in sessionStorage en overleeft
   dat wel, maar een uitgevallen pc niet. Lukt dat een paar keer kort na elkaar niet, dan komt toch de knop (anders blijf je rondjes draaien).
   Een browser laat een pagina nooit uit zichzelf je scherm delen: daar komt een knop. In de desktopapp (1.1.37) gaat dat vanzelf. */
import { _t } from './i18n.js?v=1.0.133';
const KEY = 'infinitum-gesprek', MAX = 2 * 60000, NETJES = 'infinitum-gesprek-netjes', KORT = 20 * 60000, BEZIG = 'infinitum-gesprek-bezig', KEREN = 'infinitum-gesprek-keren';
export const NAAM = 'infinitum-win';

const herladen = () => { try { return performance.getEntriesByType('navigation')[0]?.type === 'reload'; } catch { return false; } };
const lees = () => {
  let w = null;
  try { w = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch { return null; }
  return w && w.uid && herladen() && Date.now() - w.at < MAX ? w : null;
};
let W = lees();
let gecrasht = false; try { gecrasht = !!sessionStorage.getItem(BEZIG) && (!!window.infinitumDesktop || herladen()); sessionStorage.removeItem(BEZIG); } catch { /* geen opslag */ }
// niet vaker dan twee keer in vijf minuten vanzelf terug
const magWeer = () => { try { const nu = Date.now(), l = JSON.parse(sessionStorage.getItem(KEREN) || '[]').filter((t) => nu - t < 5 * 60000); if (l.length > 1) return false; sessionStorage.setItem(KEREN, JSON.stringify([...l, nu])); return true; } catch { return false; } };
// het losse venster dat bleef staan: meteen laten weten dat we er weer zijn (het venster wacht anders maar even)
const seintje = () => { try { const v = window.open('', NAAM); if (v && v !== window) { if (v.__infNog) v.__infNog(); else if (!v.document.body?.children.length) v.close(); } } catch { /* geen venster */ } };
if (W?.pip) seintje();

/** gegevens over wat je deelt, om straks hetzelfde te kunnen delen */
export function deelInfo(ms, mode) {
  const tr = ms?.getVideoTracks?.()[0]; if (!tr) return null;
  let s = {}; try { s = tr.getSettings() || {}; } catch { /* oude browser */ }
  return { mode: mode || 'sharp', bron: String(s.deviceId || '').slice(0, 80) };
}
/** mag het delen zonder vragen verder? Alleen in de desktopapp, en alleen precies hetzelfde scherm of venster als net */
export async function magVanzelf(deel) {
  try { return !!(deel?.bron && await window.infinitumDesktop?.shareAgain?.(deel.bron)); } catch { return false; }
}

/* het gesprek op de schijf (voor als de pc uitvalt) */
let kluisP = null;
const kluis = () => (kluisP ||= new Promise((ja, nee) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('g'); r.onsuccess = () => ja(r.result); r.onerror = () => nee(r.error); }));
const kluisZet = async (v) => { try { const o = (await kluis()).transaction('g', 'readwrite', { durability: 'strict' }).objectStore('g'); if (v) o.put(v, 'laatst'); else o.delete('laatst'); } catch { /* geen opslag */ } };
const kluisLees = async () => { try { const r = (await kluis()).transaction('g').objectStore('g').get('laatst'); return await new Promise((ja) => { r.onsuccess = () => ja(r.result || null); r.onerror = () => ja(null); }); } catch { return null; } };

let balk = null;
export function balkWeg() { balk?.remove(); balk = null; }
/** één rustige balk met één knop: voor wat de browser alleen na een klik toestaat */
export function vraagBalk(h, tekst, knop, doe, { ms = 90000, weg } = {}) {   // weg: met het kruisje gesloten, of er kwam geen antwoord
  balkWeg();
  const b = balk = h('div', { class: 'hl-balk panel', role: 'status' }, h('span', { text: tekst }),
    h('button', { class: 'glow sm', type: 'button', text: knop, onclick: () => { if (balk === b) balkWeg(); doe(); } }),
    h('button', { class: 'ghost sm hl-x', type: 'button', text: '×', title: _t('Sluiten'), 'aria-label': _t('Sluiten'), onclick: () => { if (balk === b) balkWeg(); weg?.(); } }));
  document.body.append(b);
  setTimeout(() => { if (balk === b) { balkWeg(); weg?.(); } }, ms);
  return b;
}

export function createHerlaad(X) {
  /* X: { h, S, CALLS, VOICE, plek, naar, spraak } */
  const bewaar = () => {
    try {
      const uid = X.S.me?.uid, g = uid && (X.CALLS.bewaar() || X.VOICE.bewaar());
      if (g) sessionStorage.setItem(KEY, JSON.stringify({ ...g, uid, at: Date.now(), plek: X.plek() }));
      else if (W && uid === W.uid) sessionStorage.setItem(KEY, JSON.stringify({ ...W, at: Date.now() }));   // herladen terwijl we nog aan het terugkomen waren
      else sessionStorage.removeItem(KEY);
    } catch { /* geen opslag */ }
    try { sessionStorage.removeItem(BEZIG); } catch { /* geen opslag */ }
    try { localStorage.setItem(NETJES, String(Date.now())); } catch { /* geen opslag */ }   // gewoon weggegaan: dus niet uitgevallen
  };
  // zolang je in een gesprek zit: elke seconde kijken of er iets veranderde, en dat opschrijven
  let heb = false, vorig = '', op = 0, los = null, vraag = null;
  const slot = () => { if (los || !navigator.locks) return; los = () => {}; navigator.locks.request(KEY, () => new Promise((r) => { if (heb) los = r; else r(); })).catch(() => {}); };   // een ander tabblad weet zo dat dit gesprek nog loopt
  const bezig = (aan) => { try { if (aan) sessionStorage.setItem(BEZIG, '1'); else sessionStorage.removeItem(BEZIG); } catch { /* geen opslag */ } };
  const opschrijven = () => {
    const uid = X.S.me?.uid; let g = null; try { g = uid && (X.CALLS.bewaar() || X.VOICE.bewaar(true)); } catch { return; }
    if (g) {
      if (vraag) { if (balk === vraag) balkWeg(); vraag = null; }
      const v = { ...g, uid, plek: X.plek() }, k = JSON.stringify(v); if (!heb) bezig(true); heb = true; slot();
      if (k !== vorig || Date.now() - op > 15000) { vorig = k; op = Date.now(); kluisZet({ ...v, at: op }); }
    } else if (heb) { heb = false; bezig(false); vorig = ''; kluisZet(null); los?.(); los = null; }
  };
  setInterval(opschrijven, 1000);
  addEventListener('pagehide', bewaar, true);
  addEventListener('pageshow', (e) => { if (e.persisted) try { sessionStorage.removeItem(KEY); } catch { /* geen opslag */ } });
  const sluitVenster = () => { try { const v = window.open('', NAAM); if (v && v !== window) v.close(); } catch { /* geen venster */ } };
  const vrij = () => !X.CALLS.inCall() && !X.VOICE.active();
  // was de pc uitgevallen tijdens een gesprek? Dan vragen of je weer mee wilt doen
  async function uitval() {
    const w = await kluisLees(), uid = X.S.me?.uid; if (!w || !uid) return;
    if (navigator.locks && await navigator.locks.request(KEY, { ifAvailable: true }, (l) => !l)) return;   // dat gesprek loopt nog in een ander tabblad
    let netjes = 0; try { netjes = +localStorage.getItem(NETJES) || 0; } catch { /* geen opslag */ }
    if (w.uid !== uid || w.at <= netjes || Date.now() - w.at > KORT) return kluisZet(null);
    // net na het opstarten is er soms nog geen verbinding: dan nog even blijven kijken
    let kan = null; for (const t0 = Date.now(); kan === null && Date.now() - t0 < 120000;) {
      if (X.S.me?.uid !== uid || !vrij()) return;
      try { kan = w.soort === 'bel' ? await X.CALLS.kanTerug(w) : X.spraak(w) ? true : null; } catch { /* nog geen verbinding */ }
      if (kan === null) await new Promise((r) => setTimeout(r, 1000));
    }
    if (X.S.me?.uid !== uid || !vrij()) return;
    if (!kan) return kluisZet(null);
    const ga = () => { if (w.pip) w.pip.nieuw = true; W = w; return terug(w); };   // het losse venster is er niet meer: een nieuw op dezelfde plek
    if (gecrasht && Date.now() - w.at < MAX && magWeer()) return ga();
    vraag = vraagBalk(X.h, w.soort === 'bel' ? _t('Je was in gesprek met {0}.', w.naam) : _t('Je zat in {0} in {1}.', w.naam, w.server || X.spraak(w)?.sname || ''), _t('Weer meedoen'), () => {
      vraag = null; if (X.S.me?.uid === uid && vrij()) ga();
    }, { ms: 300000, weg: () => { vraag = null; kluisZet(null); } });
  }
  return {
    /** aanroepen zodra je ingelogd bent en de luisteraars lopen */
    async begin() {
      const w = W; if (!w) return uitval();
      if (X.S.me?.uid !== w.uid) { W = null; if (w.pip) sluitVenster(); return; }
      return terug(w);
    },
    bezig: () => !!W
  };
  async function terug(w) {
    const t0 = Date.now(), wacht = async (f, ms) => { while (!f()) { if (Date.now() - t0 > ms || X.S.me?.uid !== w.uid) return false; await new Promise((r) => setTimeout(r, 120)); } return true; };
    let ok = false;
    try {
      await wacht(() => X.naar(w.plek), 9000);
      if (X.S.me?.uid === w.uid) ok = w.soort === 'bel' ? await X.CALLS.herstel(w, () => { W = null; }) : (await wacht(() => X.spraak(w), 12000)) && await X.VOICE.herstel(w, X.spraak(w), () => { W = null; });
    } catch (e) { console.warn('[Infinitum] terugkomen na herladen:', e); }
    W = null;
    if (w.fs || w.camFs) setTimeout(() => { if (!document.documentElement.classList.contains('has-pfs') && !document.fullscreenElement) window.infinitumDesktop?.setFullscreen?.(false); }, 12000);   // het beeld kwam niet terug: het venster ook niet op volledig scherm laten staan
    if (!ok && w.pip && !w.pip.nieuw && vrij()) sluitVenster();
  }
}
