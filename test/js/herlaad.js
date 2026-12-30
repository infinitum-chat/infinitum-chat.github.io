/* =====================  Herladen tijdens een gesprek  =====================
   Herlaad je de pagina terwijl je belt of in een spraakkanaal zit, dan kom je er vanzelf weer in: zelfde pagina, microfoon en geluid zoals ze
   stonden, camera, scherm delen, het losse venster op dezelfde plek en volledig scherm.
   Wat er liep staat heel even in sessionStorage (alleen dit tabblad); na het lezen is het weg. Het telt alleen bij echt herladen, binnen 2 minuten.
   Een browser laat een pagina nooit uit zichzelf je scherm delen: daar komt een knop. In de desktopapp (1.1.37) gaat dat vanzelf. */
import { _t } from './i18n.js?v=1.0.105';
const KEY = 'infinitum-gesprek', MAX = 2 * 60000;
export const NAAM = 'infinitum-win';

const herladen = () => { try { return performance.getEntriesByType('navigation')[0]?.type === 'reload'; } catch { return false; } };
const lees = () => {
  let w = null;
  try { w = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch { return null; }
  return w && w.uid && herladen() && Date.now() - w.at < MAX ? w : null;
};
let W = lees();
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

let balk = null;
export function balkWeg() { balk?.remove(); balk = null; }
/** één rustige balk met één knop: voor wat de browser alleen na een klik toestaat */
export function vraagBalk(h, tekst, knop, doe) {
  balkWeg();
  const b = balk = h('div', { class: 'hl-balk panel', role: 'status' }, h('span', { text: tekst }),
    h('button', { class: 'glow sm', type: 'button', text: knop, onclick: () => { if (balk === b) balkWeg(); doe(); } }),
    h('button', { class: 'ghost sm hl-x', type: 'button', text: '×', title: _t('Sluiten'), 'aria-label': _t('Sluiten'), onclick: () => { if (balk === b) balkWeg(); } }));
  document.body.append(b);
  setTimeout(() => { if (balk === b) balkWeg(); }, 90000);
}

export function createHerlaad(X) {
  /* X: { S, CALLS, VOICE, plek, naar, spraak } */
  const bewaar = () => {
    try {
      const uid = X.S.me?.uid, g = uid && (X.CALLS.bewaar() || X.VOICE.bewaar());
      if (g) sessionStorage.setItem(KEY, JSON.stringify({ ...g, uid, at: Date.now(), plek: X.plek() }));
      else if (W && uid === W.uid) sessionStorage.setItem(KEY, JSON.stringify({ ...W, at: Date.now() }));   // herladen terwijl we nog aan het terugkomen waren
      else sessionStorage.removeItem(KEY);
    } catch { /* geen opslag */ }
  };
  addEventListener('pagehide', bewaar, true);
  addEventListener('pageshow', (e) => { if (e.persisted) try { sessionStorage.removeItem(KEY); } catch { /* geen opslag */ } });
  const sluitVenster = () => { try { const v = window.open('', NAAM); if (v && v !== window) v.close(); } catch { /* geen venster */ } };
  return {
    /** aanroepen zodra je ingelogd bent en de luisteraars lopen */
    async begin() {
      const w = W; if (!w) return;
      if (X.S.me?.uid !== w.uid) { W = null; if (w.pip) sluitVenster(); return; }
      const t0 = Date.now(), wacht = async (f, ms) => { while (!f()) { if (Date.now() - t0 > ms || X.S.me?.uid !== w.uid) return false; await new Promise((r) => setTimeout(r, 120)); } return true; };
      let ok = false;
      try {
        await wacht(() => X.naar(w.plek), 9000);
        if (X.S.me?.uid === w.uid) ok = w.soort === 'bel' ? await X.CALLS.herstel(w, () => { W = null; }) : (await wacht(() => X.spraak(w), 12000)) && await X.VOICE.herstel(w, X.spraak(w), () => { W = null; });
      } catch (e) { console.warn('[Infinitum] terugkomen na herladen:', e); }
      W = null;
      if (w.fs || w.camFs) setTimeout(() => { if (!document.documentElement.classList.contains('has-pfs') && !document.fullscreenElement) window.infinitumDesktop?.setFullscreen?.(false); }, 12000);   // het beeld kwam niet terug: het venster ook niet op volledig scherm laten staan
      if (!ok && w.pip && !X.CALLS.inCall() && !X.VOICE.active()) sluitVenster();
    },
    bezig: () => !!W
  };
}
