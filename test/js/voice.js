import { _t } from './i18n.js?v=1.0.129';
/* =====================  Spraakkanalen (v0.20)  =====================
   Meerdere mensen praten tegelijk in een spraakkanaal van een server. Het geluid gaat rechtstreeks tussen de toestellen
   (WebRTC, "mesh": iedereen heeft een verbinding met iedereen; daarom maximaal 8 deelnemers). Er wordt niets opgenomen of opgeslagen.
   Lukt een directe verbinding niet, dan gaat het versleutelde geluid via de TURN-server van de Worker (zoals bij bellen).

   Firestore (zo zuinig mogelijk):
   - servers/{sid}/channels/{cid}                 type 'voice', met optioneel userLimit (2 t/m 8) en de gewone rechten (acl):
                                                  view = zien, send = deelnemen en praten, manage = anderen dempen/verwijderen
   - servers/{sid}/channels/{cid}/voice/{uid}     aanwezigheid: { uid, name, at, muted, deaf, sharing, srvMuted }. `at` is een hartslag (elke 40 s);
                                                  wie 100 s niets laat horen telt niet meer mee. Verlaten = document wissen.
   - servers/{sid}/channels/{cid}/sigs/{van_naar} verbindingsgegevens tussen twee deelnemers { from, to, nonce, offer, answer, createdAt }.
                                                  Van elk paar belt degene met de "grootste" uid de ander (zo botsen er nooit twee aanbiedingen);
                                                  de gegevens worden in één keer verstuurd (geen losse ICE-berichten) en bij verlaten gewist.

   Scherm delen (net als bij bellen): elke verbinding heeft vanaf het begin een (lege) videoverbinding; het scherm wordt er later alleen
   ingezet (replaceTrack), dus zonder opnieuw te onderhandelen. `sharing` in het aanwezigheidsdocument meldt wie deelt.
   v2.3.1: de camera gaat op dezelfde manier over een tweede (lege) videoverbinding; `cam` in het aanwezigheidsdocument meldt wiens camera aan staat. */
import { db } from './firebase.js?v=1.0.19s1';
import { ZM, zp, zvw, zvh, zrect, zsrect } from './zoom.js?v=1.2.21';   // v1.2.3: GUI-schaal
import { BACKEND } from './db.js?v=1.0.33';
import { createPip } from './pip.js?v=2.4.117';
import { dockSet } from './dock.js?v=2.0.124';
import { askShareMode, profile, tuneSender, retuneLive, describeSource, captureScreen, readActiveMode, applyModeBadge, noAudioNote, setMode, MODE_TEXT, MODE_SUB } from './share-quality.js?v=2.4.114';
import { deelInfo, magVanzelf, vraagBalk, balkWeg } from './herlaad.js?v=1.0.27';
import { fsElement, isFs as isFsEl, toggleFs, exitAnyFs, herstelFs } from './fs.js?v=2.4.2';
import { attachVolume, volumeSlider, useOutput } from './volume.js?v=1.3.118';
import { guardShare } from './echo-guard.js?v=1.3.118';
import { openMic, micHelp, listMics, loadFx, saveFx } from './audio-fx.js?v=1.3.118';
import { withArrow, closeArrowMenu } from './arrow-menu.js?v=2.4.3';   // v2.4.0: pijltjes naast microfoon, camera en stream
import { djSupport, rekordboxOpen, djAppName, askDjStart, captureDjWindow, openDjSource, stereoSdp, tuneDjSender } from './dj.js?v=2.0.117';
import {
  collection, doc, setDoc, updateDoc, deleteDoc, getDocs, onSnapshot, query, where, serverTimestamp
} from './db.js?v=1.0.33';
import { sfx } from './sfx.js?v=2.4.4';   // v2.2.1
import { CAM_IC, canCam, openCam, tuneCam, camVideo, showCam, camFsBtn, cornerBox, fillCorner, camMenuRows } from './camera.js?v=2.4.117';   // v2.3.1: camera (v2.3.2: groot, volledig scherm, hoekje)

const STALE_MS = 100000;       // geen hartslag zo lang = weg
const BEAT_MS = 25000;         // hartslag (pb154: was 40 s; de server haalt je pas na 110 s zonder hartslag weg)
const GATHER_MS = 3500;
const LOST_MS = 9000;
const CONNECT_MS = 25000;      // zo lang wachten op een verbinding met één deelnemer
const GATHER_MAX_MS = 6000;    // pb31: met TURN wachten we (tot hier) op een relay-kandidaat, anders mist het aanbod de route via de server
const POLL_FAST_MS = 3000;     // pb31: vangnet naast realtime: sneller als er nog iemand niet verbonden is
const POLL_SLOW_MS = 8000;     // ... en rustiger als iedereen verbonden is
const MAX_USERS = 8;
const MAX_RETRY = 4;            // na zo veel mislukte pogingen één keer een melding; we blijven daarna rustig doorproberen (max. elke 20 s)
const FALLBACK_ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
export const VIC = {
  speaker: svg('<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  micOff: svg('<path d="M3 3l18 18M9 9v2a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.300M5 11a7 7 0 0 0 11.500 5.300M19 11a7 7 0 0 1-.6 2.800M12 18v3"/>'),
  head: svg('<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>'),
  headOff: svg('<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/><path d="M3 3l18 18"/>'),
  screen: svg('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
  tune: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  pip: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="12" width="8" height="6" rx="1" fill="currentColor"/>'),
  pipBack: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M14 10l-4 4M10 10v4h4"/>'),
  win: svg('<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M14 3h7v7M21 3l-9 9"/>'),
  kick: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
  expand: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>'),
  volume: svg('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13"/>'),
  volumeOff: svg('<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  dj: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 6.5a5.5 5.5 0 0 1 5.5 5.5"/>'),
  shrink: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  grid: svg('<rect x="3" y="3" width="8" height="8" rx="1.500"/><rect x="13" y="3" width="8" height="8" rx="1.500"/><rect x="3" y="13" width="8" height="8" rx="1.500"/><rect x="13" y="13" width="8" height="8" rx="1.500"/>'),
  focus: svg('<rect x="3" y="3" width="18" height="12" rx="2"/><rect x="3" y="18" width="5" height="3" rx="1"/><rect x="10" y="18" width="5" height="3" rx="1"/><rect x="17" y="18" width="4" height="3" rx="1"/>'),
  leave: svg('<path d="M2.5 13.2c0-1 .4-1.9 1.2-2.5C6.1 9 9 8.1 12 8.1s5.9.9 8.3 2.6c.8.6 1.2 1.5 1.2 2.5v1.4a1.4 1.4 0 0 1-1.7 1.4l-3.1-.7a1.4 1.4 0 0 1-1.1-1.3l-.1-1.7A9.6 9.6 0 0 0 12 11.6a9.6 9.6 0 0 0-3.5.7l-.1 1.7a1.4 1.4 0 0 1-1.1 1.3l-3.1.7a1.4 1.4 0 0 1-1.7-1.4z"/>')
};

export function createVoice(X) {
  /* X: { h, S, auth, avatar, toast, fbErr, workerUrl, inCall, isDnd, onChange, goTo, tierAtLeast, askUpgrade } */
  const { h, S } = X;
  const state = { enabled: true, cur: null, roster: new Map(), watches: new Map(), want: [], room: null, sweep: 0, stamp: new Map() };
  const POLL_ON = BACKEND === 'pocketbase';   // pb31: bij Firestore zijn de luisteraars betrouwbaar (en tellen leesacties mee), bij PocketBase is dit het vangnet
  const key = (sid, cid) => sid + '/' + cid;
  const presCol = (sid, cid) => collection(db, 'servers', sid, 'channels', cid, 'voice');
  const sigCol = (sid, cid) => collection(db, 'servers', sid, 'channels', cid, 'sigs');
  const myName = () => String(S.profile?.username || S.me?.displayName || _t('Iemand')).slice(0, 20);

  /* ---------- geluidjes (v0.24) ---------- */
  // Komt iemand het kanaal binnen of gaat iemand weg, dan hoort iedereen in het kanaal een korte toon. Dempen en geluid uitzetten geeft een eigen
  // toon die alleen jij hoort: alles wordt lokaal gemaakt en nooit via de microfoon of de verbinding verstuurd.
  // v2.2.1: de tonen zelf staan nu in sfx.js (ook voor 1-op-1 gesprekken)
  const hearing = (c) => !!c && !c.deaf && c.status === 'connected';   // met geluid uit hoor je ook deze toontjes niet

  const stil = (c) => Date.now() < (c.stilTot || 0);   // net herladen: geen geluidjes, je was niet weg

  /* ---------- wie zit er in welk kanaal ---------- */
  const people = (sid, cid) => {
    const m = state.roster.get(key(sid, cid)); if (!m) return [];
    const now = Date.now();
    return [...m.values()].filter(p => now - p.seen < STALE_MS).sort((a, b) => a.joined - b.joined || a.name.localeCompare(b.name));
  };
  function emit() {
    try { X.onChange?.(); } catch {}
    paintCard();
    paintRooms();
  }
  // pb31: de kamer niet meer 'vergeten' als hij heel even los van de pagina zit; room() zet een nieuwe zodra de pagina opnieuw wordt getekend.
  // v1.2.3: er kan ook een kamer in het losse venster staan (state.popRoom)
  function paintRooms() { if (state.room?.el.isConnected) state.room.paint(); if (state.popRoom?.el.isConnected) state.popRoom.paint(); if (state.cur?.camFsBox && isFsEl(state.cur.camFsBox)) paintCamFs(state.cur); syncPop(); }
  // alle documenten waarin iets van het gesprek kan staan: de pagina en het losse venster
  const docs = () => { const d = pip.doc(); return d ? [document, d] : [document]; };
  // één momentopname van wie er in een kanaal zit verwerken (uit een realtime-gebeurtenis, of uit het vangnet hieronder)
  function onRoster(k, snap) {
    const old = state.roster.get(k) || new Map(), next = new Map(), now = Date.now();
    // pb154: "hoe oud is een hartslag" meten we met de klok van de server (de nieuwste hartslag in het kanaal), niet met de klok van dit apparaat:
    // liep die een paar minuten voor, dan leek iedereen al lang weg (en werd zijn plek zelfs opgeruimd)
    let newest = 0;
    for (const d of snap.docs) { const t = d.data({ serverTimestamps: 'estimate' }).at?.toMillis?.(); if (t > newest) newest = t; }
    const ref = newest || now;
    for (const d of snap.docs) {
      const v = d.data({ serverTimestamps: 'estimate' }), at = v.at?.toMillis?.() || now, prev = old.get(d.id);
      next.set(d.id, {
        uid: d.id, name: v.mod ? _t('Moderator') : String(v.name || _t('Iemand')).slice(0, 20), mod: !!v.mod, muted: !!v.muted, deaf: !!v.deaf, sharing: !!v.sharing, srvMuted: !!v.srvMuted,   // pb180: mod = een moderator van Infinitum luistert mee
        shareMode: v.sharing && (v.shareMode === 'sharp' || v.shareMode === 'smooth') ? v.shareMode : '',   // v0.33: de modus die de streamer echt gebruikt
        cam: !!v.cam && !v.mod,   // v2.3.1: camera aan
        dj: v.shareMode === 'dj',   // v1.3.4: draait een DJ-set (geluid op het tweede audiospoor, voor iedereen standaard aan)
        // v0.34: een document dat al lang niet meer is bijgewerkt (achtergebleven na een crash) telt meteen niet meer mee, ook niet de eerste 100 s na het laden
        at, seen: prev && prev.at === at ? prev.seen : (!prev && ref - at > STALE_MS + 60000 ? now - (ref - at) : now), joined: prev ? prev.joined : at
      });
    }
    // v0.34: een document dat > 6 minuten niet is bijgewerkt is achtergebleven; de regels laten iedere kijker dat opruimen (de server doet het ook)
    for (const d of snap.docs) { const t = d.data().at?.toMillis?.(); if (t && ref - t > 6 * 60000 && !d.metadata.hasPendingWrites) deleteDoc(d.ref).catch(() => {}); }
    const first = !state.roster.has(k), me = S.me?.uid;
    state.roster.set(k, next);
    const cur = state.cur;
    if (!first && cur && key(cur.sid, cur.cid) === k && hearing(cur) && !stil(cur)) {   // iemand anders weg of begonnen/gestopt met delen in jouw kanaal
      // v0.34: het join-geluid komt pas als de verbinding met die persoon echt staat (zie onconnectionstatechange), niet al bij het document.
      // Het leave-geluid alleen voor wie we ook echt hoorden binnenkomen.
      let left = false, shareOn = false, shareOff = false;
      for (const id of old.keys()) if (id !== me && !next.has(id) && cur.heard?.has(id)) left = true;
      for (const [id, v] of next) { const o = old.get(id); if (o && !o.sharing && v.sharing) shareOn = true; }
      for (const [id, o] of old) { const v = next.get(id); if (o.sharing && (!v || !v.sharing)) shareOff = true; }
      // v2.3.2: iemand anders zet zijn camera aan of uit (je eigen camera: zie startCam/stopCam)
      let camOn = false, camOff = false;
      for (const [id, v] of next) { const o = old.get(id); if (id !== me && o && !o.cam && v.cam) camOn = true; }
      for (const [id, o] of old) { const v = next.get(id); if (id !== me && o.cam && v && !v.cam) camOff = true; }
      if (shareOn) sfx('shareOn'); else if (shareOff) sfx('shareOff'); else if (left) sfx('leave'); else if (camOn) sfx('camOn'); else if (camOff) sfx('camOff');
      // v1.3.4: iemand begint een DJ-set: jij wordt publiek (microfoon uit, één keer; je kunt hem gewoon weer aanzetten)
      for (const [id, v] of next) { const o = old.get(id); if (id !== me && o && !o.dj && v.dj) djStarted(cur, v); }
    }
    // pb180: er komt een meeluisterende moderator in jouw kanaal: meteen een melding (de balk staat op de kanaalpagina)
    if (!first && cur && key(cur.sid, cur.cid) === k && !cur.listen) for (const [id, v] of next) if (id !== me && v.mod && !old.get(id)?.mod) { X.toast(_t('Er luistert nu een moderator van Infinitum mee in dit spraakkanaal.')); break; }
    if (cur && key(cur.sid, cur.cid) === k) for (const id of cur.heard || []) if (!next.has(id)) cur.heard.delete(id);
    emit(); if (state.cur && key(state.cur.sid, state.cur.cid) === k) { reconcile(); syncModes(); }
  }
  function applyWatch() {
    const want = new Set(state.want.map(x => key(x.sid, x.cid)));
    if (state.cur) want.add(key(state.cur.sid, state.cur.cid));
    for (const [k, w] of state.watches) if (!want.has(k)) { w.unsub(); state.watches.delete(k); state.roster.delete(k); }
    for (const k of want) {
      if (state.watches.has(k)) continue;
      const [sid, cid] = k.split('/');
      const unsub = onSnapshot(presCol(sid, cid), snap => { state.stamp.set(k, Date.now()); onRoster(k, snap); }, () => { state.roster.set(k, new Map()); emit(); });
      state.watches.set(k, { unsub });
    }
    if (state.watches.size && !state.sweep) state.sweep = setInterval(() => { emit(); reconcile(); }, 20000);
    if (!state.watches.size && state.sweep) { clearInterval(state.sweep); state.sweep = 0; }
  }

  /* ---------- ICE ---------- */
  async function iceServers(sid, cid) {
    const base = X.workerUrl();
    if (!base) return { list: FALLBACK_ICE, relay: false };
    try {
      const idt = await X.auth.currentUser.getIdToken();
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch(base + '/turn?vc=' + encodeURIComponent(sid + ':' + cid), {
        method: 'POST', headers: { Authorization: 'Bearer ' + idt, 'Content-Type': 'application/json' }, body: '{}', signal: ctl.signal
      });
      clearTimeout(to);
      const j = await r.json().catch(() => null);
      const list = j && j.ok && Array.isArray(j.iceServers) && j.iceServers.length ? j.iceServers : null;
      if (list) return { list, relay: true };
    } catch (e) { console.warn('TURN ophalen mislukt:', e); }
    return { list: FALLBACK_ICE, relay: false };
  }
  // pb31: wacht tot de verbindingsgegevens van dit toestel klaar zijn. Met TURN (wantRelay) wachten we na GATHER_MS nog tot er een relay-kandidaat is
  // (max. GATHER_MAX_MS): een aanbod zonder die route werkt op strenge netwerken (mobiel internet) niet, en dat gaf de "soms lukt het niet".
  // pb74: niet meer altijd 3,5 s wachten: klaar zodra de nodige routes er zijn (met TURN een relay-route, zonder een route via STUN) en er 0,4 s niets nieuws bijkwam.
  const gathered = (pc, wantRelay) => new Promise(res => {
    if (pc.iceGatheringState === 'complete') return res();
    const t0 = Date.now(); let iv = 0, lastN = -1, lastAt = t0;
    const done = () => { clearInterval(iv); pc.removeEventListener('icegatheringstatechange', on); res(); };
    const on = () => { if (pc.iceGatheringState === 'complete') done(); };
    iv = setInterval(() => {
      const now = Date.now(), el = now - t0, sdp = (pc.localDescription && pc.localDescription.sdp) || '';
      const n = (sdp.match(/a=candidate:/g) || []).length;
      if (n !== lastN) { lastN = n; lastAt = now; }
      const enough = wantRelay ? / typ relay/.test(sdp) : / typ srflx/.test(sdp);
      if (pc.iceGatheringState === 'complete' || (enough && now - lastAt >= 400) || el >= (wantRelay ? GATHER_MAX_MS : GATHER_MS)) done();
    }, 100);
    pc.addEventListener('icegatheringstatechange', on);
  });
  // v0.28: de microfoon komt uit audio-fx.js (ruisonderdrukking, gevoeligheid, volume; instelbaar bij Instellingen -> Spraak & geluid)
  async function mic(c) {
    const fx = await openMic();
    c.fx = fx;
    if (fx.note) X.toast(fx.note);
    fx.silent.then((s) => { if (s && c.fx === fx && !fx.stopped) X.toast(micHelp('silent')); });   // v1.3.4: er komt niets uit de microfoon
    return fx.stream;
  }

  // pb180: meeluisteren: een stil audiospoor in plaats van de microfoon (de verbinding heeft wel een eerste audiospoor nodig, anders klopt de volgorde
  // van de sporen bij de anderen niet: dan zou het geluid van een gedeeld scherm op de plek van de microfoon komen)
  async function silentStream(c) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC(), dst = ac.createMediaStreamDestination();
    c.silentAc = ac;
    dst.stream.getAudioTracks().forEach(t => { t.enabled = false; });
    return dst.stream;
  }

  /* ---------- pb154: een klok die niet wordt afgeremd ----------
     Staat het venster op de achtergrond of achter een ander venster (bijv. tijdens een game), dan remt de browser setInterval af tot hooguit één keer per
     minuut, en soms nog minder. Dan kwam de hartslag te laat: de anderen zagen je wegvallen (na 100 s) en de server haalde je uit het kanaal (na 110 s).
     Een timer in een (kleine) worker wordt niet afgeremd; die stuurt de pagina een tik en de pagina doet daarop het werk. Kan dat niet, dan gewoon setInterval. */
  function ticker(ms, fn) {
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms | 0});`], { type: 'text/javascript' }));
      const w = new Worker(url); URL.revokeObjectURL(url);
      w.onmessage = () => { try { fn(); } catch (e) { console.error(e); } };
      return () => w.terminate();
    } catch { const iv = setInterval(fn, ms); return () => clearInterval(iv); }
  }

  /* ---------- verbinding bewaken (v0.34) ---------- */
  // Firestore wacht bij verlies van internet gewoon af (de schrijfopdracht komt dan nooit terug), dus een mislukte hartslag zie je alleen als
  // de laatste gelukte hartslag te oud is. Is die ouder dan het moment waarop de server je weghaalt, dan zit je daar al niet meer in.
  async function beat(c) {
    if (state.cur !== c || c.closing || c.beating) return;
    // pb154: niet meer meteen weg als de laatste hartslag oud is (dat kwam meestal doordat de browser de timer afremde): eerst gewoon proberen.
    // Bestaat je plek in het kanaal nog, dan loopt alles door; is hij weg, dan zegt de server dat (not-found) en ga je eruit.
    c.beating = true;
    try {
      await updateDoc(doc(presCol(c.sid, c.cid), S.me.uid), { at: serverTimestamp() });
      c.lastBeat = Date.now(); c.beatFails = 0; refreshToken(c);
    } catch (e) {
      const code = String(e?.code || '');
      if (code.includes('permission-denied') || code.includes('not-found')) leave(_t('Je zit niet meer in het spraakkanaal.'), true);
      else if ((c.beatFails = (c.beatFails || 0) + 1) >= 6 && Date.now() - c.lastBeat > STALE_MS + 20000) lostConnection(c);   // echt al minuten geen verbinding
    } finally { c.beating = false; }
  }
  function lostConnection(c) {
    if (state.cur !== c || c.closing) return;
    leave(_t('Je verbinding is verbroken. Je bent uit het spraakkanaal gegaan.'), false);
  }
  // een verse inlogtoken bewaren, zodat we bij het sluiten van de pagina nog (zonder te wachten) kunnen afmelden
  function refreshToken(c) { X.auth.currentUser?.getIdToken().then(t => { c.tok = t; }).catch(() => {}); }
  // bij sluiten van tabblad/app: je aanwezigheidsdocument meteen wissen via een aanvraag die de pagina overleeft (keepalive).
  // Lukt dat niet (stroom weg, geen internet), dan ruimt de server je binnen ± 2 minuten op (Worker-cron of Cloud Function).
  function leaveOnUnload() {
    const c = state.cur, me = S.me?.uid; if (!c || !me || !c.tok) return;
    try {
      const pid = db.app?.options?.projectId; if (!pid) return;
      fetch(`https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/servers/${encodeURIComponent(c.sid)}/channels/${encodeURIComponent(c.cid)}/voice/${encodeURIComponent(me)}`,
        { method: 'DELETE', headers: { Authorization: 'Bearer ' + c.tok }, keepalive: true }).catch(() => {});
    } catch {}
  }
  addEventListener('pagehide', leaveOnUnload);
  addEventListener('beforeunload', leaveOnUnload);
  // internet weg: na 20 s zonder verbinding ga je uit het kanaal; terug online na te lange tijd: meteen controleren
  let offT = 0;
  addEventListener('offline', () => { clearTimeout(offT); offT = setTimeout(() => { const c = state.cur; if (c && !navigator.onLine) lostConnection(c); }, 20000); });
  addEventListener('online', () => { clearTimeout(offT); const c = state.cur; if (c && c.status === 'connected') beat(c); });
  // pb154: terug naar het venster: meteen een hartslag (en het lijstje bijwerken) in plaats van je eruit te zetten als de vorige lang geleden was
  document.addEventListener('visibilitychange', () => { const c = state.cur; if (c && !document.hidden && c.status === 'connected') { beat(c); if (POLL_ON) { c.lastPoll = 0; pollNow(c); } } });

  /* ---------- deelnemen en verlaten ---------- */
  async function join(sid, cid, meta = {}) {
    if (!state.enabled) return X.toast(_t('Spraakkanalen staan op dit moment uit.'));
    const terug = meta.terug || null;   // na herladen (zie herstel)
    const listen = !!meta.listen;   // pb180: een moderator luistert mee tijdens een inspectie (zonder microfoon, hooguit 15 minuten)
    if (!listen && X.tierAtLeast && !X.tierAtLeast('prime')) return X.askUpgrade?.('prime', _t('Meedoen aan een spraakkanaal'));
    if (!window.RTCPeerConnection) return X.toast(_t('Deze browser kan niet bellen.'));
    if (X.inCall()) return X.toast(_t('Beëindig eerst je gesprek.'));
    if (state.cur && state.cur.sid === sid && state.cur.cid === cid) return;
    if (state.cur) await leave();
    const limit = Math.max(2, Math.min(MAX_USERS, +meta.limit || MAX_USERS));
    const others = people(sid, cid).filter(p => p.uid !== S.me.uid);
    if (!listen && others.length >= limit) return X.toast(_t('Dit spraakkanaal zit vol.'));
    const c = state.cur = {
      sid, cid, name: meta.name || 'spraak', sname: meta.sname || '', limit, peers: new Map(), retries: {}, nextTry: {}, sigStamp: 0, lastPoll: 0, polling: false, muted: false, deaf: false, wasMuted: false, sharing: false, screen: null, watching: null, nextTry: {}, sigStamp: 0, lastPoll: 0, polling: false,
      listen, listenUntil: listen ? +meta.until || 0 : 0,
      srvMuted: false, status: 'joining', heard: new Set(), preset: new Set(others.map(p => p.uid)), selfHeard: !!terug, lastBeat: Date.now(), box: h('div', { class: 'voice-audio', hidden: true }), levels: new Map(), speaking: new Set(), selfSeen: false
    };
    if (terug) Object.assign(c, { terug, stilTot: Date.now() + 15000, muted: !!terug.muted, deaf: !!terug.deaf, wasMuted: !!terug.wasMuted, layout: terug.layout, watchTerug: terug.watching, hidden: new Set(terug.hidden || []), sOnTerug: new Set(terug.geluid || []), djOff: new Set(terug.djOff || []), pipFs: !!(terug.pip && terug.pipFs) });
    document.body.append(c.box);
    paintCard(); emit();
    try {
      // pb31: microfoon en TURN-gegevens tegelijk (de TURN-aanvraag kon tot 4 s duren vóórdat je in het kanaal verscheen)
      const [stream, ice] = await Promise.all([listen ? silentStream(c) : mic(c), iceServers(sid, cid)]);
      c.stream = stream; c.ice = ice.list; c.relay = ice.relay;
      if (state.cur !== c) return drop(c);
      // oude verbindingsgegevens van vorige keren opruimen (alleen die van of voor jou)
      const me = S.me.uid;
      try {
        const [a, b] = await Promise.all([getDocs(query(sigCol(sid, cid), where('to', '==', me))), getDocs(query(sigCol(sid, cid), where('from', '==', me)))]);
        await Promise.all([...a.docs, ...b.docs].map(d => deleteDoc(d.ref).catch(() => {})));
      } catch {}
      if (state.cur !== c) return drop(c);
      await deleteDoc(doc(presCol(sid, cid), me)).catch(() => {});   // een oud document van een eerdere sessie opruimen
      // v1.3.4: draait er een DJ-set, dan kom je binnen als publiek (microfoon uit)
      const djNow = people(sid, cid).find(p => p.dj && p.uid !== me);
      if (listen) c.muted = true;
      else if (djNow && !terug) { c.muted = true; X.toast(_t('{0} draait een DJ-set. Je microfoon staat uit; zet hem aan als je iets wilt zeggen.', djNow.name)); }
      await setDoc(doc(presCol(sid, cid), me), listen ? { uid: me, name: _t('Moderator'), at: serverTimestamp(), muted: true, deaf: false, sharing: false, mod: true }
        : { uid: me, name: myName(), at: serverTimestamp(), muted: c.muted, deaf: !!c.deaf, sharing: false });
      if (listen && c.listenUntil) c.listenT = setTimeout(() => { if (state.cur === c) { leave(_t('Het meeluisteren is gestopt (na 15 minuten).')); X.onListenEnd?.(sid, cid); } }, Math.max(1000, c.listenUntil - Date.now()));
      if (state.cur !== c) { deleteDoc(doc(presCol(sid, cid), me)).catch(() => {}); return drop(c); }
      c.status = 'connected'; c.lastBeat = Date.now(); c.lastOk = Date.now(); refreshToken(c);
      try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { c.ac = new AC(); c.ac.resume?.().catch(() => {}); } } catch {}
      watchLevel(c, me, c.stream);
      applyTracks(c);
      c.lvl = setInterval(() => levelTick(c), 140);
      if (!listen && djSupport().tap) { checkRb(c); c.rbPoll = setInterval(() => checkRb(c), 5000); }   // v1.3.4: de DJ-knop alleen als rekordbox (pb146: of Serato DJ) open staat
      c.hb = ticker(BEAT_MS, () => beat(c));   // pb154: niet afgeremd op de achtergrond
      c.unsubTo = onSnapshot(query(sigCol(sid, cid), where('to', '==', me)), snap => {
        c.sigStamp = Date.now();
        for (const ch of snap.docChanges()) if (ch.type !== 'removed') onOffer(c, ch.doc);
      }, () => {});
      c.unsubFrom = onSnapshot(query(sigCol(sid, cid), where('from', '==', me)), snap => {
        c.sigStamp = Date.now();
        for (const ch of snap.docChanges()) { if (ch.type === 'removed') onSigRemoved(c, ch.doc.id); else onAnswer(c, ch.doc); }
      }, () => {});
      if (POLL_ON) c.poll = ticker(POLL_FAST_MS, () => pollNow(c));
      applyWatch(); paintCard(); emit(); reconcile();
      // v0.34: het join-geluid hoor je pas als je echt verbonden bent: met de eerste deelnemer die al in het kanaal zat zodra die verbinding staat (zie
      // peerConnected); zit er niemand, dan meteen nu (je bent dan al volledig verbonden).
      if (c.selfHeard) { /* na herladen: stil */ }
      else if (!c.preset.size) { c.selfHeard = true; if (hearing(c)) sfx('join'); }
      else c.joinT = setTimeout(() => { if (state.cur === c && !c.selfHeard) { c.selfHeard = true; if (hearing(c)) sfx('join'); } }, CONNECT_MS + 1000);   // niemand verbond (bijv. achtergebleven deelnemers): toch één geluid
      try { navigator.wakeLock?.request('screen').then(w => { c.wake = w; }).catch(() => {}); } catch {}
    } catch (e) {
      const denied = String(e?.code || '').includes('permission-denied');
      const msg = denied ? _t('Je mag dit spraakkanaal niet betreden.') : (e && e.message) || _t('Deelnemen is niet gelukt.');
      if (state.cur === c) cleanup(c);
      X.toast(msg);
    }
  }
  function drop(c) {
    try { c.fx ? c.fx.stop() : c.stream?.getTracks().forEach(t => t.stop()); } catch {}
    try { c.box.remove(); } catch {}
  }
  async function leave(msg, silent) {
    const c = state.cur; if (!c) return;
    if (hearing(c)) sfx('leave');
    c.closing = true;
    const me = S.me?.uid;
    if (me && !silent) {
      const jobs = [deleteDoc(doc(presCol(c.sid, c.cid), me)).catch(() => {})];
      for (const uid of c.peers.keys()) {
        jobs.push(deleteDoc(doc(sigCol(c.sid, c.cid), me + '_' + uid)).catch(() => {}), deleteDoc(doc(sigCol(c.sid, c.cid), uid + '_' + me)).catch(() => {}));
      }
      Promise.all(jobs);
    } else if (me) deleteDoc(doc(presCol(c.sid, c.cid), me)).catch(() => {});
    cleanup(c); closeArrowMenu();   // v2.4.0
    if (msg) X.toast(msg);
  }
  function cleanup(c) {
    if (state.cur === c) state.cur = null;
    c.hb?.(); c.poll?.(); clearInterval(c.lvl); clearTimeout(c.joinT); clearTimeout(c.listenT);
    try { c.silentAc?.close(); } catch {}
    c.unsubTo?.(); c.unsubFrom?.();
    for (const uid of [...c.peers.keys()]) dropPeer(c, uid);
    try { c.fx ? c.fx.stop() : c.stream?.getTracks().forEach(t => t.stop()); } catch {}
    try { c.screen?.getTracks().forEach(t => t.stop()); } catch {}
    try { c.cam?.getTracks().forEach(t => { t.onended = null; t.stop(); }); c.cam = null; if (c.myv) { c.myv.srcObject = null; c.myv.remove(); } } catch {}   // v2.3.1
    try { c.camFsBox?.remove(); c.camFsBox = null; c.camBox?.remove(); } catch {}   // v2.3.2
    if (c.dj) useOutput(null);
    try { c.dj?.stop(); } catch {} c.dj = null;
    clearInterval(c.rbPoll); balkWeg();
    try { c.ac?.close(); } catch {}
    try { c.box.remove(); } catch {}
    try { c.wake?.release?.(); } catch {}
    applyWatch(); paintCard(); emit();
  }

  /* ---------- verbindingen met de andere deelnemers ---------- */
  function reconcile() {
    const c = state.cur; if (!c || c.closing || c.status !== 'connected') return;
    const me = S.me.uid, k = key(c.sid, c.cid), raw = state.roster.get(k);
    if (!raw) return;
    const mine = raw.get(me);
    if (mine) { c.selfSeen = true; c.srvMuted = !!mine.srvMuted; applyTracks(c); }
    else if (c.selfSeen) { leave(_t('Je bent uit het spraakkanaal gezet.'), true); return; }
    const ids = new Set(people(c.sid, c.cid).filter(p => p.uid !== me).map(p => p.uid));
    for (const uid of [...c.peers.keys()]) if (!ids.has(uid)) dropPeer(c, uid);
    for (const uid of ids) if (!c.peers.has(uid) && me > uid && Date.now() >= (c.nextTry[uid] || 0)) startOffer(c, uid);
  }
  function newPeer(c, uid, nonce, role) {
    const pc = new RTCPeerConnection({ iceServers: c.ice, bundlePolicy: 'max-bundle' });
    const audio = h('audio', { autoplay: true, playsinline: true }); audio.muted = c.deaf; c.box.append(audio);
    const video = h('video', { autoplay: true, playsinline: true, muted: true });
    const saudio = h('audio', { autoplay: true, playsinline: true }); c.box.append(saudio);   // geluid van het gedeelde scherm (v0.27)
    const p = { uid, pc, nonce, role, created: Date.now(), sent: false, audio, video, saudio, vsender: null, asender: null, csender: null, cvideo: camVideo(h), remoteVideo: false, connected: false };
    for (const t of c.stream.getTracks()) pc.addTrack(t, c.stream);
    // de beller (offer) maakt de videoverbinding aan, de ander gebruikt die na het binnenkomen van het aanbod (zie onOffer)
    if (role === 'offer') {
      p.vsender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender;
      p.asender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;   // tweede audiospoor: alleen het geluid van het gedeelde scherm (de microfoon is het eerste)
      p.csender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender;   // v2.3.1: tweede videospoor: de camera
    }
    pc.ontrack = (ev) => {
      // v2.3.1: het tweede videospoor is de camera, het eerste het gedeelde scherm
      if (ev.track.kind === 'video' && ev.transceiver && pc.getTransceivers().filter(t => t.receiver.track.kind === 'video').indexOf(ev.transceiver) === 1) {
        p.cvideo.srcObject = new MediaStream([ev.track]); p.cvideo.play().catch(() => {});
        paintRooms();
        return;
      }
      if (ev.track.kind === 'video') {
        p.remoteVideo = true; video.srcObject = new MediaStream([ev.track]); video.play().catch(() => {});
        paintCard(); paintRooms();
        return;
      }
      // het tweede audiospoor is het geluid van het gedeelde scherm, het eerste is de microfoon
      if (ev.transceiver && pc.getTransceivers().filter(t => t.receiver.track.kind === 'audio').indexOf(ev.transceiver) === 1) {
        const sms = new MediaStream([ev.track]);
        saudio.srcObject = sms; saudio.play().catch(() => {});
        p.svol?.destroy(); p.svol = attachVolume(saudio, 's:' + uid, sms);   // volume van de stream apart per persoon (v0.28)
        shareAudio(c, p);
        return;
      }
      const ms = ev.streams[0] || new MediaStream([ev.track]);
      audio.srcObject = ms; audio.play().catch(() => {});
      p.vol?.destroy(); p.vol = attachVolume(audio, uid, ms); p.vol.mute(c.deaf);   // volume per persoon (v0.23)
      watchLevel(c, uid, ms);
    };
    pc.onconnectionstatechange = () => {
      if (c.peers.get(uid) !== p) return;
      const s = pc.connectionState;
      if (s === 'connected') { p.connected = true; clearTimeout(p.lostT); clearTimeout(p.connT); c.retries[uid] = 0; peerConnected(c, uid); paintCard(); }
      else if (s === 'disconnected') { clearTimeout(p.lostT); p.lostT = setTimeout(() => { if (c.peers.get(uid) === p && pc.connectionState !== 'connected') failPeer(c, uid); }, LOST_MS); }
      else if (s === 'failed') failPeer(c, uid);
    };
    p.connT = setTimeout(() => { if (c.peers.get(uid) === p && !p.connected) failPeer(c, uid); }, CONNECT_MS);
    c.peers.set(uid, p);
    return p;
  }
  // v0.34: de verbinding met deze persoon staat echt. Wie al in het kanaal zat toen jij kwam: één join-geluid voor jou (bij de eerste die verbindt).
  // Wie later komt: een join-geluid zodra jullie echt verbonden zijn, ook voor de ander (die hoort het via dezelfde regel bij jou).
  function peerConnected(c, uid) {
    if (c.heard.has(uid)) return;
    c.heard.add(uid);
    if (c.preset.has(uid)) { if (!c.selfHeard) { c.selfHeard = true; if (hearing(c)) sfx('join'); } }
    else if (hearing(c) && !stil(c)) sfx('join');
  }
  function dropPeer(c, uid) {
    const p = c.peers.get(uid); if (!p) return;
    c.peers.delete(uid); clearTimeout(p.lostT); clearTimeout(p.connT);
    try { p.pc.close(); } catch {}
    try { p.vol?.destroy(); p.audio.srcObject = null; p.audio.remove(); } catch {}
    try { p.video.srcObject = null; p.video.remove(); } catch {}
    try { p.cvideo.srcObject = null; p.cvideo.remove(); } catch {}   // v2.3.1
    try { p.svol?.destroy(); p.saudio.srcObject = null; p.saudio.remove(); } catch {}
    if (c.watching === uid) c.watching = null;
    c.levels.delete(uid); c.speaking.delete(uid);
  }
  function failPeer(c, uid) {
    const p = c.peers.get(uid); if (!p || c.closing) return;
    const role = p.role;
    dropPeer(c, uid);
    // pb31: de ander die de verbinding opzet (de grootste uid) wist niet dat deze kant het opgaf, en wachtte dan tot zijn eigen time-out (25 s+).
    // Door onze verbindingsgegevens te wissen ziet hij dat meteen (zie onSigRemoved) en maakt hij een nieuw aanbod.
    if (role === 'answer') { deleteDoc(doc(sigCol(c.sid, c.cid), uid + '_' + S.me.uid)).catch(() => {}); return; }
    const n = c.retries[uid] = (c.retries[uid] || 0) + 1;
    if (n === MAX_RETRY + 1) X.toast(_t('De verbinding met een deelnemer lukt nog niet. We blijven het proberen.'));
    const wait = Math.min(20000, 2000 + n * 1500);
    c.nextTry[uid] = Date.now() + wait;
    setTimeout(() => { if (state.cur === c) reconcile(); }, wait + 50);
  }
  // pb31: de ander heeft onze verbindingsgegevens gewist: hij is opnieuw binnengekomen of zijn kant gaf het op. Onze verbinding met hem is dan dood,
  // ook als die er nog "verbonden" uitziet. Laat los en maak meteen een nieuw aanbod (alleen als ons aanbod er al echt was: een wissing van een ouder
  // document zegt niets over een aanbod dat nog onderweg is).
  function onSigRemoved(c, id) {
    const me = S.me?.uid; if (!me || state.cur !== c || c.closing || !id.startsWith(me + '_')) return;
    const uid = id.slice(me.length + 1), p = c.peers.get(uid);
    if (!p || p.role !== 'offer' || !p.sent) return;
    dropPeer(c, uid); c.nextTry[uid] = 0;
    setTimeout(() => { if (state.cur === c) reconcile(); }, 300);
  }
  // pb31: vangnet naast de realtime-gebeurtenissen (bij PocketBase). Een gemiste gebeurtenis (korte onderbreking, telefoon even op de achtergrond)
  // betekende: iemands scherm of aanbod nooit zien. Nu kijken we elke paar seconden zelf opnieuw. Alles wat hier binnenkomt is veilig om twee keer te
  // verwerken (zelfde nonce = genegeerd); een uitslag die ouder is dan een realtime-gebeurtenis die er intussen was, gooien we weg.
  async function pollNow(c) {
    if (state.cur !== c || c.closing || c.status !== 'connected' || c.polling) return;
    const me = S.me?.uid, k = key(c.sid, c.cid); if (!me) return;
    const others = people(c.sid, c.cid).filter(p => p.uid !== me);
    const allUp = others.every(p => c.peers.get(p.uid)?.connected);
    if (allUp && Date.now() - c.lastPoll < POLL_SLOW_MS - 500) return;
    c.polling = true; c.lastPoll = Date.now();
    const t0 = Date.now();
    try {
      const [pres, to, from] = await Promise.all([
        getDocs(presCol(c.sid, c.cid)),
        getDocs(query(sigCol(c.sid, c.cid), where('to', '==', me))),
        getDocs(query(sigCol(c.sid, c.cid), where('from', '==', me)))
      ]);
      if (state.cur !== c || c.closing) return;
      if ((state.stamp.get(k) || 0) < t0) onRoster(k, pres);
      if (c.sigStamp < t0) {
        for (const d of to.docs) {
          const v = d.data(); if (!v || !v.offer || v.answer || !v.from) continue;
          const old = c.peers.get(v.from);
          if (!old || (!old.connected && old.nonce !== v.nonce && Date.now() - old.created > 6000)) onOffer(c, d);   // een aanbod gemist (of het onze loopt vast op een oud aanbod)
        }
        for (const d of from.docs) onAnswer(c, d);   // een antwoord gemist
      }
    } catch (e) { /* even geen verbinding: volgende ronde */ }
    finally { c.polling = false; }
  }
  async function startOffer(c, uid) {
    const me = S.me.uid, nonce = Math.random().toString(36).slice(2, 12);
    const p = newPeer(c, uid, nonce, 'offer');
    try {
      await attachShare(c, p);
      await attachCam(c, p);   // v2.3.1
      await p.pc.setLocalDescription(await p.pc.createOffer());
      await gathered(p.pc, c.relay);
      if (c.peers.get(uid) !== p) return;
      await setDoc(doc(sigCol(c.sid, c.cid), me + '_' + uid), {
        from: me, to: uid, nonce, offer: { type: p.pc.localDescription.type, sdp: stereoSdp(p.pc.localDescription.sdp) }, createdAt: serverTimestamp()
      });
      p.sent = true;
    } catch (e) { if (c.peers.get(uid) === p) failPeer(c, uid); }
  }
  async function onAnswer(c, d) {
    if (state.cur !== c) return;
    const v = d.data(), p = c.peers.get(v.to);
    if (!p || !v.answer || v.nonce !== p.nonce || p.answered) return;
    p.answered = true;
    try { await p.pc.setRemoteDescription(v.answer); } catch { failPeer(c, v.to); }
  }
  async function onOffer(c, d) {
    if (state.cur !== c) return;
    const v = d.data(); if (!v.offer || v.answer || !v.from) return;
    const old = c.peers.get(v.from);
    if (old && old.nonce === v.nonce) return;
    if (old) dropPeer(c, v.from);
    const p = newPeer(c, v.from, v.nonce, 'answer');
    try {
      await p.pc.setRemoteDescription(v.offer);
      const vt = p.pc.getTransceivers().find(t => t.receiver.track.kind === 'video');
      if (vt) { vt.direction = 'sendrecv'; p.vsender = vt.sender; }
      const at = p.pc.getTransceivers().filter(t => t.receiver.track.kind === 'audio')[1];
      if (at) { at.direction = 'sendrecv'; p.asender = at.sender; }
      const ct = p.pc.getTransceivers().filter(t => t.receiver.track.kind === 'video')[1];   // v2.3.1: camera (ontbreekt bij een oudere versie)
      if (ct) { ct.direction = 'sendrecv'; p.csender = ct.sender; }
      await attachShare(c, p);
      await attachCam(c, p);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await gathered(p.pc, c.relay);
      if (c.peers.get(v.from) !== p) return;
      await updateDoc(d.ref, { answer: { type: p.pc.localDescription.type, sdp: stereoSdp(p.pc.localDescription.sdp) } });   // v1.3.4: stereo op het tweede audiospoor
    } catch (e) { if (c.peers.get(v.from) === p) failPeer(c, v.from); }
  }

  /* ---------- microfoon, hoofdtelefoon en wie er praat ---------- */
  function applyTracks(c) {
    const on = !c.muted && !c.srvMuted;
    c.stream?.getAudioTracks().forEach(t => { t.enabled = on; });
    for (const p of c.peers.values()) { if (p.vol) p.vol.mute(c.deaf); else p.audio.muted = c.deaf; shareAudio(c, p); }
  }
  // geluid van een gedeeld scherm: uit als je op doof staat, als je het geluid van die stream uitzette, of als je dat scherm verborgen hebt
  const sOnSet = (c) => c.sOn || (c.sOn = new Set());   // v0.28/v0.34: streamgeluid staat altijd standaard uit (gemute), jij zet het per stream aan
  const isDj = (c, uid) => !!state.roster.get(key(c.sid, c.cid))?.get(uid)?.dj;
  const djOffSet = (c) => c.djOff || (c.djOff = new Set());   // v1.3.4: DJ-sets staan standaard aan; hier wie je zelf uitzette
  const djOn = (c, uid) => isDj(c, uid) && !djOffSet(c).has(uid);
  function shareAudio(c, p) {
    const dj = isDj(c, p.uid);   // v1.3.4: het scherm van een DJ verbergen laat de muziek aan
    const off = !!(c.deaf || !(dj ? djOn(c, p.uid) : sOnSet(c).has(p.uid)) || (!dj && c.hidden && c.hidden.has(p.uid)));
    try { if (p.svol) p.svol.mute(off); else p.saudio.muted = off; } catch {}
  }
  // v0.33: shareMode is wat de verzenders nu echt gebruiken (readActiveMode), leeg als je niet deelt of het niet te zien is
  async function pushState(c) {
    const mode = c.dj ? 'dj' : c.sharing && c.screen ? readActiveMode(c.screen.getVideoTracks()[0], [...c.peers.values()].map(p => p.vsender)) : '';
    const ref = doc(presCol(c.sid, c.cid), S.me.uid), base = { muted: c.muted, deaf: c.deaf, sharing: !!c.sharing, cam: !!c.cam, at: serverTimestamp() };   // v2.3.1: cam
    try { await updateDoc(ref, { ...base, shareMode: mode }); }
    catch { try { await updateDoc(ref, base); } catch {} }   // regels nog niet bijgewerkt? Dan blijven dempen/delen werken, alleen zonder label
  }
  // v0.33: de labels "Scherp"/"Vloeiend" op de streams bijwerken zodra de streamer wisselt, ter plekke (geen herteken, het beeld loopt door)
  function syncModes() {
    const c = state.cur; if (!c) return;
    const by = new Map(people(c.sid, c.cid).map(p => [p.uid, p.shareMode]));
    for (const d of docs()) for (const el of d.querySelectorAll('.vr-s[data-uid]')) applyModeBadge(el, by.get(el.dataset.uid) || '');
  }
  function toggleMute() {
    const c = state.cur; if (!c) return;
    if (c.listen) return X.toast(_t('Je luistert alleen mee.'));
    if (c.srvMuted) return X.toast(_t('Een moderator heeft je gedempt.'));
    if (c.deaf) { c.deaf = false; c.muted = false; sfx('undeaf'); } else { c.muted = !c.muted; sfx(c.muted ? 'mute' : 'unmute'); }
    applyTracks(c); pushState(c); paintCard(); emit();
  }
  function toggleDeaf() {
    const c = state.cur; if (!c) return;
    c.deaf = !c.deaf;
    if (c.deaf) { c.wasMuted = c.muted; c.muted = true; } else c.muted = c.wasMuted;
    sfx(c.deaf ? 'deaf' : 'undeaf');
    applyTracks(c); pushState(c); paintCard(); emit();
  }
  function watchLevel(c, uid, stream) {
    if (!c.ac) return;
    try {
      const an = c.ac.createAnalyser(); an.fftSize = 256;
      c.ac.createMediaStreamSource(stream).connect(an);
      c.levels.set(uid, { an, buf: new Uint8Array(an.fftSize) });
    } catch {}
  }
  function levelTick(c) {
    if (state.cur !== c) return;
    let changed = false;
    for (const [uid, l] of c.levels) {
      l.an.getByteTimeDomainData(l.buf);
      let max = 0; for (let i = 0; i < l.buf.length; i++) max = Math.max(max, Math.abs(l.buf[i] - 128));
      let on = max > 9;
      if (uid === S.me.uid && (c.muted || c.srvMuted)) on = false;
      if (on) l.hold = 6; else if (l.hold > 0) { l.hold--; on = true; }
      if (on !== c.speaking.has(uid)) { on ? c.speaking.add(uid) : c.speaking.delete(uid); changed = true; }
    }
    if (changed) for (const d of docs()) for (const el of d.querySelectorAll('[data-vuid]')) el.classList.toggle('speaking', c.speaking.has(el.dataset.vuid) && el.dataset.vcid === c.sid + '/' + c.cid);
    djMeterTick(c);
  }
  // v1.3.4: het niveau van de DJ-set, voor iedereen: de DJ meet zijn eigen spoor, het publiek wat er binnenkomt
  function djMeterTick(c) {
    const uid = c.dj ? S.me.uid : djs(c).find(p => p.uid !== S.me.uid)?.uid;
    const track = c.dj ? c.dj.track : c.peers.get(uid)?.saudio?.srcObject?.getAudioTracks?.()[0];
    if (!uid || !track || !c.ac) { if (c.djAn) { try { c.djAn.src.disconnect(); } catch {} c.djAn = null; } return; }
    if (!c.djAn || c.djAn.track !== track) {
      try { c.djAn?.src.disconnect(); } catch {}
      try { const src = c.ac.createMediaStreamSource(new MediaStream([track])), an = c.ac.createAnalyser(); an.fftSize = 1024; src.connect(an); c.djAn = { track, src, an, buf: new Float32Array(an.fftSize), lvl: 0 }; }
      catch { c.djAn = null; return; }
    }
    const a = c.djAn; a.an.getFloatTimeDomainData(a.buf);
    let pk = 0; for (let i = 0; i < a.buf.length; i++) { const v = Math.abs(a.buf[i]); if (v > pk) pk = v; }
    a.lvl = Math.max(pk, a.lvl * 0.8);   // snel omhoog, rustig omlaag
    const pct = Math.round(Math.min(1, Math.sqrt(a.lvl)) * 100) + '%';
    for (const d of docs()) for (const el of d.querySelectorAll('.dj-meter > i')) el.style.width = pct;
  }

  /* ---------- v2.3.1: camera ---------- */
  // over de tweede videoverbinding van iedere deelnemer; hoe meer mensen, hoe minder beeld per verbinding (je stuurt het naar iedereen apart)
  const tuneCams = (c) => Promise.all([...c.peers.values()].map(p => tuneCam(p.csender, c.peers.size)));
  async function attachCam(c, p) {
    if (!c.cam || !p.csender) return;
    try { await p.csender.replaceTrack(c.cam.getVideoTracks()[0]); } catch {}
    tuneCams(c);
  }
  async function startCam() {
    const c = state.cur; if (!c || c.cam || c.camBusy || c.listen || c.status !== 'connected') return;
    c.camBusy = true; paintRooms();
    let ms;
    try { ms = await openCam(); }
    catch (e) { c.camBusy = false; paintRooms(); return X.toast(e.message); }
    c.camBusy = false;
    if (state.cur !== c) { ms.getTracks().forEach(t => t.stop()); return; }
    const tr = ms.getVideoTracks()[0];
    c.cam = ms;
    (c.myv || (c.myv = camVideo(h, true))).srcObject = ms;
    for (const p of c.peers.values()) if (p.csender) { try { await p.csender.replaceTrack(tr); } catch {} }
    tuneCams(c);
    tr.onended = () => { if (state.cur === c && c.cam === ms) stopCam(); };   // camera losgekoppeld of door het systeem gestopt
    pushState(c); paintRooms(); paintCard(); if (!stil(c)) sfx('camOn');   // v2.3.2
    // wie een oudere versie heeft, krijgt je camera niet te zien
    const old = [...c.peers.values()].filter(p => p.connected && !p.csender).map(p => people(c.sid, c.cid).find(q => q.uid === p.uid)?.name).filter(Boolean);
    if (old.length) X.toast(old.join(', ') + (old.length === 1 ? _t(' heeft') : _t(' hebben')) + _t(' een oudere versie van Infinitum en ziet je camera niet (pagina verversen helpt).'));
  }
  function stopCam() {
    const c = state.cur; if (!c || !c.cam) return;
    try { c.cam.getTracks().forEach(t => { t.onended = null; t.stop(); }); } catch {}
    c.cam = null;
    try { if (c.myv) c.myv.srcObject = null; } catch {}
    for (const p of c.peers.values()) { try { p.csender?.replaceTrack(null); } catch {} }
    pushState(c); paintRooms(); paintCard(); sfx('camOff');   // v2.3.2
  }
  // v2.3.2: een andere camera of kwaliteit gekozen bij Instellingen: een camera die aan staat meteen omzetten (spiegelen: alleen opnieuw tekenen)
  window.addEventListener('inf-cam-prefs', async (e) => {
    const c = state.cur; if (!c) return;
    const d = e.detail || {};
    if (c.cam && !c.camBusy && (d.id !== undefined || d.q)) {
      c.camBusy = true;
      let ms;
      try { ms = await openCam(); } catch (er) { c.camBusy = false; return X.toast(er.message); }
      c.camBusy = false;
      if (state.cur !== c || !c.cam) { ms.getTracks().forEach(t => t.stop()); return; }
      const old = c.cam, tr = ms.getVideoTracks()[0];
      c.cam = ms; c.myv.srcObject = ms;
      for (const p of c.peers.values()) if (p.csender) { try { await p.csender.replaceTrack(tr); } catch {} }
      tuneCams(c);
      tr.onended = () => { if (state.cur === c && c.cam === ms) stopCam(); };
      try { old.getTracks().forEach(t => { t.onended = null; t.stop(); }); } catch {}
    }
    paintRooms(); redrawAll();
  });
  // het camerabeeld dat in iemands vak hoort (null = de profielfoto): jezelf, of iemand van wie we het beeld echt binnenkrijgen
  function camFor(c, p) {
    if (!c) return null;
    if (p.uid === S.me?.uid) return c.cam ? c.myv : null;   // jezelf: meteen (niet wachten op de server)
    if (!p.cam) return null;
    const pr = c.peers.get(p.uid);
    return pr && pr.cvideo.srcObject ? pr.cvideo : null;
  }
  const camOfUid = (c, uid) => { const p = people(c.sid, c.cid).find(q => q.uid === uid); const v = p && camFor(c, p); return v ? { p, v } : null; };
  // v2.3.2: welke camera op volledig scherm klein in de hoek van de stream staat: gekozen met het knopje, anders die van wie streamt,
  // anders die van iemand anders (niet jezelf) met de camera aan
  function fsCamPick(c, shown) {
    if (c.fsCamUid) { const r = camOfUid(c, c.fsCamUid); if (r) return r; }
    const w = shown.find(p => p.uid === c.watching) || shown[0];
    if (w) { const r = camOfUid(c, w.uid); if (r) return r; }
    for (const p of people(c.sid, c.cid)) if (p.uid !== S.me?.uid) { const v = camFor(c, p); if (v) return { p, v }; }
    return null;
  }
  // v2.3.2: iemands camera op volledig scherm. Staan er streams, dan gaat het schermenblok op volledig scherm met de camera groot
  // en de stream klein in de hoek; anders alleen de camera (een eigen vlak, waar ook de zwevende kaart in komt, zie fsHost)
  function camFs(c, uid, doc, terug) {
    const d = doc || document, blkRoot = state.fs?.root;
    if (sharers(c).length && blkRoot?.isConnected && blkRoot.ownerDocument === d) {
      c.fsCamUid = uid; c.fsSwap = true;
      if (isFsEl(blkRoot)) state.fs.redraw(); else { if (d !== document) c.pipFs = true; toggleFs(blkRoot); }
      return;
    }
    if (!c.camFsBox || c.camFsBox.ownerDocument !== d) {
      c.camFsBox?.remove();
      const box = c.camFsBox = h('div', { class: 'vr-camfs' });
      box.addEventListener('click', (e) => { if (e.target === box || e.target.tagName === 'VIDEO') toggleFs(box); });
      box.addEventListener('fullscreenchange', () => {
        if (isFsEl(box)) return;
        box.remove(); if (c.camFsBox === box) c.camFsBox = null;   // dicht: de camera gaat terug in het vak
        paintRooms();
      });
    }
    c.camFsUid = uid;
    paintCamFs(c);
    if (c.camFsBox.parentNode !== d.body) d.body.append(c.camFsBox);
    if (!isFsEl(c.camFsBox)) { if (terug) herstelFs(c.camFsBox); else toggleFs(c.camFsBox); }
  }
  function paintCamFs(c) {
    const box = c.camFsBox; if (!box) return;
    const r = camOfUid(c, c.camFsUid);
    if (!r) { if (isFsEl(box)) toggleFs(box); return; }   // camera uit of weg: volledig scherm dicht
    showCam(box, r.v);
    for (const n of [...box.children]) if (n !== r.v) n.remove();
    box.append(h('div', { class: 'vr-s-cap' }, h('span', { class: 'vr-s-n', text: r.p.uid === S.me?.uid ? _t('Jij') : r.p.name }),
      h('button', { class: 'vr-s-b', type: 'button', html: VIC.shrink, title: _t('Volledig scherm sluiten'), 'aria-label': _t('Volledig scherm sluiten'), onclick: (e) => { e.stopPropagation(); toggleFs(box); } })));
  }

  /* ---------- scherm delen ---------- */
  const canShare = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  // iedereen krijgt hetzelfde beeld; hoe meer kijkers, hoe lager de bitrate per verbinding (mesh: je stuurt het naar elke deelnemer)
  async function tuneShare(c) {
    const n = Math.max(1, c.peers.size);
    for (const p of c.peers.values()) await tuneSender(p.vsender, c.shareMode, n);
  }
  // zet het scherm (als je deelt) op de videoverbinding van een nieuwe deelnemer
  async function attachShare(c, p) {
    if (c.dj && p.asender) { try { await p.asender.replaceTrack(c.dj.track); } catch {} tuneDjSender(p.asender, true); }   // v1.3.4: de DJ-set ook naar wie later komt
    if (!c.sharing || !c.screen || !p.vsender) return;
    try { await p.vsender.replaceTrack(c.screen.getVideoTracks()[0]); } catch {}
    const at = c.screen.getAudioTracks()[0];
    if (at && p.asender) { try { await p.asender.replaceTrack(at); } catch {} }
    tuneShare(c);
  }
  async function startShare(doc, terug) {   // terug: na herladen weer delen (zonder vraag)
    const c = state.cur; if (!c || c.status !== 'connected' || c.sharing) return;
    if (!canShare()) return X.toast(_t('Scherm delen kan niet in deze browser.'));
    if (c.dj) return X.toast(_t('Stop eerst je DJ-set om je scherm te delen.'));
    const mode = terug?.mode || await askShareMode(doc); if (!mode || state.cur !== c || c.sharing) return;
    c.shareMode = mode;
    let ms;
    try {
      ms = await captureScreen(mode);
    } catch (e) {
      if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') X.toast(_t('Scherm delen is niet gelukt.'));
      return;
    }
    ms = await guardShare(ms, X);   // v1.3.0: het geluid van Infinitum zelf eruit, zodat niemand zichzelf terughoort
    if (state.cur !== c) { ms.getTracks().forEach(t => t.stop()); return; }
    const tr = ms.getVideoTracks()[0];
    try { tr.contentHint = profile(mode).hint; } catch {}
    c.screen = ms; c.sharing = true;
    tr.onended = () => { if (state.cur === c) stopShare(); };   // de knop "Delen stoppen" van de browser zelf
    const at = ms.getAudioTracks()[0];
    for (const p of c.peers.values()) {
      if (p.vsender) { try { await p.vsender.replaceTrack(tr); } catch {} }
      if (at && p.asender) { try { await p.asender.replaceTrack(at); } catch {} }
    }
    if (at) { try { const st = at.getSettings?.() || {}, ds = tr.getSettings?.().displaySurface; if (!ms.echoGuard && ds === 'monitor' && st.restrictOwnAudio === false) X.toast(_t('Deze browser kan het geluid van Infinitum niet uit je stream filteren: de anderen horen zichzelf mogelijk terug. Deel liever één tabblad of venster.')); } catch {} }
    if (!at && !terug) X.toast(noAudioNote());
    balkWeg();
    await tuneShare(c);   // eerst echt instellen, dan pas melden welke modus er aanstaat
    pushState(c); paintCard(); emit();
  }
  // v0.32: je stream beheren terwijl je deelt (kwaliteit). Geen stop/start, geen nieuwe verbinding en geen herschilderen van kaart of kijkers.
  // v2.4.0: via het pijltje naast de deelknop
  async function applyShareMode(c, res) {
    if (res === c.shareMode || !c.screen) return;
    c.shareMode = res; setMode(res);
    const tr = c.screen.getVideoTracks()[0]; if (!tr) return;
    await retuneLive(tr, [...c.peers.values()].map(p => p.vsender), res, Math.max(1, c.peers.size));
    pushState(c);   // v0.33: de kijkers zien het label meteen veranderen
    X.toast(res === 'smooth' ? _t('Stream staat nu op Vloeiend.') : _t('Stream staat nu op Scherp.'));
  }
  const shareRows = (c) => [
    { head: _t('Je deelt nu') }, { note: c.screen ? describeSource(c.screen.getVideoTracks()[0]).text : '' },
    { label: _t('Ander venster of scherm kiezen'), icon: VIC.screen, run: () => { if (state.cur === c && c.sharing) switchSource(c); } },
    { sep: true }, { head: _t('Kwaliteit van de stream') },
    ...['sharp', 'smooth'].map(m => ({ label: MODE_TEXT[m], sub: MODE_SUB[m], checked: (c.shareMode || 'sharp') === m, run: () => { if (state.cur === c && c.sharing) applyShareMode(c, m); } }))
  ];
  // v2.4.0: een andere microfoon kiezen in het kanaal (pijltje naast de microfoonknop). Met filters wisselt audio-fx.js de microfoon zelf
  // onder het spoor door; anders een nieuwe microfoon en die via replaceTrack bij iedereen in de plaats van de oude
  async function micRows(c) {
    const mics = await listMics(), cur = loadFx().device;
    const sel = cur && mics.some(m => m.id === cur) ? cur : (mics.find(m => m.id === 'default') || mics[0])?.id;
    return [{ head: _t('Microfoon') }, ...(mics.length ? mics.map(m => ({ label: m.label, checked: m.id === sel, run: () => switchMic(c, m.id) })) : [{ note: _t('Geen microfoon gevonden.') }])];
  }
  async function switchMic(c, id) {
    const want = id === 'default' ? '' : id;
    if (state.cur !== c || c.listen || want === loadFx().device) return;
    const r = await saveFx({ device: want });
    if (r !== 'restart' || state.cur !== c || !c.fx) return X.toast(_t('Je gebruikt nu een andere microfoon.'));
    let fx; try { fx = await openMic(); } catch (e) { return X.toast(e?.name === 'NotReadableError' ? micHelp('busy') : _t('Deze microfoon kon niet worden gestart.')); }
    if (state.cur !== c) { fx.stop(); return; }
    const oldT = c.stream?.getAudioTracks()[0], nt = fx.stream.getAudioTracks()[0];
    if (nt) nt.enabled = !c.muted && !c.srvMuted;
    for (const p of c.peers.values()) {
      const snd = p.pc.getSenders().find(x => x.track && x.track === oldT) || p.pc.getTransceivers?.()[0]?.sender;
      try { await snd?.replaceTrack(nt || null); } catch {}
    }
    const old = c.fx; c.fx = fx; c.stream = fx.stream;
    try { old?.stop(); } catch {}
    if (fx.note) X.toast(fx.note);
    watchLevel(c, S.me.uid, c.stream);
    X.toast(_t('Je gebruikt nu een andere microfoon.'));
  }
  // v0.32: andere bron (scherm, venster of tabblad) zonder te stoppen. De nieuwe track neemt via replaceTrack de plek in van de oude op dezelfde
  // verbindingen: geen nieuwe onderhandeling, dus kijkers houden hun verbinding en zien het nieuwe beeld meteen. Annuleren laat de oude bron doorlopen.
  async function switchSource(c) {
    let ms;
    try { ms = await captureScreen(c.shareMode || 'sharp'); }
    catch (e) { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') X.toast(_t('Andere bron kiezen is niet gelukt.')); return; }
    ms = await guardShare(ms, X);
    if (state.cur !== c || !c.sharing || !c.screen) { ms.getTracks().forEach(t => t.stop()); return; }
    const old = c.screen, tr = ms.getVideoTracks()[0], at = ms.getAudioTracks()[0], mode = c.shareMode || 'sharp';
    try { tr.contentHint = profile(mode).hint; } catch {}
    for (const p of c.peers.values()) {
      if (p.vsender) { try { await p.vsender.replaceTrack(tr); } catch {} }
      if (p.asender) { try { await p.asender.replaceTrack(at || null); } catch {} }
    }
    c.screen = ms;
    tr.onended = () => { if (state.cur === c && c.screen === ms) stopShare(); };
    old.getTracks().forEach(t => { t.onended = null; try { t.stop(); } catch {} });   // pas nu de oude bron loslaten
    tuneShare(c).then(() => { if (state.cur === c && c.sharing) pushState(c); }); refreshSource(c);
    X.toast(at ? _t('Je deelt nu: {0}', describeSource(tr).text) : _t('Je deelt nu: {0} (zonder geluid)', describeSource(tr).text));
  }
  // zet de naam van de gedeelde bron in de tekst op de pagina, zonder iets opnieuw te tekenen
  function refreshSource(c) {
    const tr = c.screen?.getVideoTracks()[0]; if (!tr) return;
    const t = describeSource(tr).text;
    for (const d of docs()) for (const el of d.querySelectorAll('.src-now')) el.textContent = t;
    for (const el of document.querySelectorAll('.voice-card .shq-b')) el.title = _t('Stream beheren (nu: {0})', t);
  }
  function stopShare() {
    const c = state.cur; if (!c || !c.sharing) return;
    c.sharing = false;
    try { c.screen?.getTracks().forEach(t => t.stop()); } catch {} c.screen = null;
    for (const p of c.peers.values()) { try { p.vsender?.replaceTrack(null); } catch {} try { p.asender?.replaceTrack(c.dj ? c.dj.track : null); } catch {} }   // v1.3.4: de muziek van je DJ-set loopt door
    pushState(c); paintCard(); emit();
  }
  /* ---------- herladen in een spraakkanaal (zie herlaad.js) ---------- */
  function bewaar(ook) {   // ook: ook als je er nog in aan het gaan bent (juist dan kan een pc uitvallen)
    const c = state.cur; if (!c || c.listen || c.closing || c.status !== 'connected' && !c.terug && !ook) return null;
    const w = c.terug || {}, venster = pip.plek() || w.pip || null, fe = fsElement(), camFs_ = !!(c.camFsBox && isFsEl(c.camFsBox));
    return { soort: 'spraak', sid: c.sid, cid: c.cid, naam: c.name, server: c.sname, limiet: c.limit, muted: !!c.muted, deaf: !!c.deaf, wasMuted: !!c.wasMuted, cam: !!(c.cam || w.cam), deel: (c.sharing && deelInfo(c.screen, c.shareMode)) || w.deel || null,
      pip: venster, pipFs: !!(c.pipFs || (venster && w.pipFs)), fs: !!((fe && fe === state.fs?.root) || (w.fs && !w.camFs)), camFs: camFs_ ? c.camFsUid : w.camFs || null, fsCamUid: c.fsCamUid || null, fsSwap: !!c.fsSwap,
      layout: c.layout || '', watching: c.watching || c.watchTerug || null, hidden: [...(c.hidden || [])], geluid: [...(c.sOn || []), ...(c.sOnTerug || [])], djOff: [...(c.djOff || [])], keek: !!(sharers(c).length || w.keek) };
  }
  /** na het herladen: terug in het kanaal; klaar() zodra het kanaal zelf weer onthouden wordt. Geeft terug of het lukte. */
  async function herstel(w, ch, klaar) {
    if (state.cur || !ch) return false;
    const p = join(w.sid, w.cid, { ...ch, terug: w });   // de server kijkt zelf of je er nog in mag
    if (state.cur) klaar?.();
    await p;
    const c = state.cur; if (!c || c.sid !== w.sid || c.cid !== w.cid || c.status !== 'connected') return false;
    terugZetten(c);
    return true;
  }
  const tot = (f, ms) => new Promise(r => { const t0 = Date.now(), iv = setInterval(() => { if (f() || Date.now() - t0 > ms) { clearInterval(iv); r(); } }, 100); });
  async function terugZetten(c) {
    const w = c.terug; if (!w) return;
    const hier = () => state.cur === c;
    const beeld = (async () => {
      if (w.pip || w.fs || w.camFs) await tot(() => !hier() || (w.camFs ? camOfUid(c, w.camFs) : w.keek ? sharers(c).length : true), 9000);   // eerst het beeld, zodat het venster niet leeg flitst
      if (!hier()) return;
      if (w.pip && !pip.active()) { await openPip(w.pip); w.pip = null; }
      else if (w.camFs && !pip.active() && camOfUid(c, w.camFs)) camFs(c, w.camFs, null, true);
      else if (w.fs && !pip.active()) { c.fsCamUid = w.fsCamUid; await tot(() => !hier() || state.fs?.root?.isConnected, 1500); if (hier() && state.fs?.root?.isConnected) { herstelFs(state.fs.root); c.fsSwap = !!w.fsSwap; state.fs.redraw(); } }
      w.fs = false; w.camFs = null;
    })();
    if (w.cam && !c.cam) { let mag = true; try { mag = (await navigator.permissions.query({ name: 'camera' })).state === 'granted'; } catch {} if (mag) await startCam(); w.cam = false; }
    if (w.deel && hier() && !c.sharing) {
      const deel = w.deel;
      if (await magVanzelf(deel)) await startShare(null, deel);
      if (hier() && !c.sharing) vraagBalk(h, _t('Je deelde je scherm. Wil je verdergaan?'), _t('Weer delen'), () => { if (hier() && !c.sharing) startShare(null, deel); });
      w.deel = null;
    }
    await beeld;
    c.terug = null;
  }
  const sharers = (c) => people(c.sid, c.cid).filter(p => p.sharing && p.uid !== S.me.uid && c.peers.get(p.uid)?.remoteVideo);

  /* ---------- DJ-set (v1.3.4): jouw muziek in stereo naar iedereen, de rest is publiek ---------- */
  const djs = (c) => people(c.sid, c.cid).filter(p => p.dj);
  async function checkRb(c) {
    if (c.rbBusy) return; c.rbBusy = true;
    const b = await rekordboxOpen(c.dj?.bundle).finally(() => { c.rbBusy = false; });
    if (state.cur !== c) return;
    const was = c.rb; c.rb = b || null;
    if (!!was !== !!c.rb) paintRooms();
    if (c.dj && (b === false || (b && c.dj.bundle && b !== c.dj.bundle))) { stopDj(); X.toast(_t('{0} is gesloten: je DJ-set is gestopt.', djAppName(c.dj?.bundle || was))); }
  }
  function djStarted(c, p) {
    if (c.dj || c.muted || c.srvMuted) { X.toast(_t('{0} begint een DJ-set.', p.name)); return; }
    c.muted = true; applyTracks(c); pushState(c); paintCard();
    X.toast(_t('{0} begint een DJ-set. Je microfoon is uitgezet; zet hem aan als je iets wilt zeggen.', p.name));
  }
  async function hearVia(c, out) {
    const r = await useOutput(out);
    if (r && r.note && state.cur === c) X.toast(r.note);
  }
  async function startDj(doc) {
    const c = state.cur; if (!c || c.status !== 'connected' || c.dj || c.djBusy || !c.rb) return;
    const other = djs(c).find(p => p.uid !== S.me.uid);
    if (other) return X.toast(_t('{0} draait al een DJ-set.', other.name));
    const bundle = c.rb, pick = await askDjStart(doc, { app: djAppName(bundle) }); if (!pick || state.cur !== c || c.dj) return;
    c.djBusy = true; paintRooms();
    let src;
    try {
      src = await openDjSource({ kind: 'tap', bundle: bundle || c.rb || 'rekordbox' }, (ev) => {
        if (state.cur !== c || !c.dj || c.dj.src !== src) return;
        if (ev.type === 'warn') X.toast(ev.message);
        else if (ev.type === 'ended') { stopDj(); X.toast(ev.message || _t('Je DJ-set is gestopt.')); }
      });
    } catch (e) { c.djBusy = false; paintRooms(); X.toast((e && e.message) || _t('De DJ-set starten is niet gelukt.')); return; }
    if (state.cur !== c) { c.djBusy = false; src.stop(); return; }
    if (c.sharing) stopShare();   // je deelde al iets anders: dat stopt, de DJ-set komt ervoor in de plaats
    c.dj = { src, bundle: bundle || c.rb, track: src.track, label: src.info?.label || '', stop: () => src.stop() };
    src.track.onended = () => { if (state.cur === c && c.dj?.src === src) { stopDj(); X.toast(_t('De bron van je DJ-set is weg.')); } };
    for (const p of c.peers.values()) if (p.asender) { try { await p.asender.replaceTrack(src.track); } catch {} tuneDjSender(p.asender, true); }
    hearVia(c, pick.out);
    if (pick.share) await djShareOn(c, true);
    c.djBusy = false;
    pushState(c); paintCard(); emit();
    X.toast(_t('Je DJ-set is live.'));
  }
  // het venster van het DJ-programma laten zien (alleen beeld; het geluid komt al uit de tap)
  async function djShareOn(c, quiet) {
    if (!c.dj || c.sharing) return;
    let ms;
    try { ms = await captureDjWindow(c.dj.bundle); }
    catch (e) { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') X.toast(_t('Je {0}-scherm laten zien lukte niet.', djAppName(c.dj?.bundle))); return; }
    if (state.cur !== c || !c.dj || c.sharing) { ms.getTracks().forEach(t => t.stop()); return; }
    const tr = ms.getVideoTracks()[0];
    c.screen = ms; c.sharing = true; c.shareMode = 'smooth';
    tr.onended = () => { if (state.cur === c && c.screen === ms) stopShare(); };
    for (const p of c.peers.values()) if (p.vsender) { try { await p.vsender.replaceTrack(tr); } catch {} }
    await tuneShare(c);
    if (!quiet) { pushState(c); paintCard(); emit(); }
  }
  function stopDj() {
    const c = state.cur; if (!c || !c.dj) return;
    const d = c.dj; c.dj = null;
    try { d.stop(); } catch {}
    if (c.sharing) { c.sharing = false; try { c.screen?.getTracks().forEach(t => t.stop()); } catch {} c.screen = null; for (const p of c.peers.values()) { try { p.vsender?.replaceTrack(null); } catch {} } }
    for (const p of c.peers.values()) { try { p.asender?.replaceTrack(null); } catch {} tuneDjSender(p.asender, false); }
    useOutput(null);   // je hoort de anderen weer op je gewone geluid
    pushState(c); paintCard(); emit();
  }
  // het blok boven de deelnemers: je eigen DJ-set (bron, niveau, stoppen) of die van een ander (geluid aan/uit, volume)
  function djBlock(c) {
    if (c.dj) return h('div', { class: 'dj-block me' },
      h('span', { class: 'dj-ic', html: VIC.dj }),
      h('div', { class: 'dj-tx' }, h('b', { text: _t('Je DJ-set is live') }), h('small', { text: djAppName(c.dj.bundle) + (c.sharing ? _t(' \u00b7 je scherm is te zien') : '') }), h('span', { class: 'dj-meter' }, h('i'))),
      h('button', { class: 'ghost sm' + (c.sharing ? ' on' : ''), type: 'button', html: _t('{0}<span>{1}</span>', VIC.screen, (c.sharing ? _t('Scherm verbergen') : _t('Scherm laten zien'))), title: c.sharing ? _t('Je {0}-scherm niet meer laten zien', djAppName(c.dj.bundle)) : _t('Laat je {0}-scherm zien', djAppName(c.dj.bundle)),
        onclick: () => (c.sharing ? stopShare() : djShareOn(c)) }),
      h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Horen via</span>', VIC.head), title: _t('Waar je de anderen hoort tijdens je set'),
        onclick: async (e) => { const r = await askDjStart(e.currentTarget.ownerDocument, { live: true, app: djAppName(c.dj?.bundle) }); if (r && state.cur === c && c.dj) hearVia(c, r.out); } }));   // stoppen: de knop "DJ-set stoppen" eronder en op de kaart
    const p = djs(c).find(x => x.uid !== S.me.uid); if (!p) return null;
    const on = djOn(c, p.uid), pr = c.peers.get(p.uid);
    return h('div', { class: 'dj-block' + (on ? '' : ' off') },
      h('span', { class: 'dj-ic', html: VIC.dj }),
      h('div', { class: 'dj-tx' }, h('b', { text: _t('{0} draait een DJ-set', p.name) }), h('small', { text: c.deaf ? _t('Je geluid staat uit.') : on ? _t('Je luistert mee.') : _t('Het geluid van de set staat uit.') }), h('span', { class: 'dj-meter' }, h('i'))),
      volumeSlider(h, 's:' + p.uid, () => c.peers.get(p.uid)?.svol, { label: _t('Volume van de DJ-set van {0}', p.name), cls: 'dj-vol' }),
      h('button', { class: 'ghost sm', type: 'button', html: on ? VIC.volume : VIC.volumeOff, title: on ? _t('Set niet meer horen') : _t('Set horen'), 'aria-label': on ? _t('Set niet meer horen') : _t('Set horen'),
        onclick: () => { const s2 = djOffSet(c); if (s2.has(p.uid)) s2.delete(p.uid); else s2.add(p.uid); if (pr) shareAudio(c, pr); paintRooms(); } }));
  }

  /* ---------- moderatie ---------- */
  const modMute = (sid, cid, uid, on) => updateDoc(doc(presCol(sid, cid), uid), { srvMuted: !!on });
  const modKick = (sid, cid, uid) => deleteDoc(doc(presCol(sid, cid), uid));

  /* ---------- zwevend venster ---------- */
  let card = null, cardPos = loadCardPos();   // cardPos: { x, y } in px (links/boven), bewaard op dit toestel
  function loadCardPos() {
    try { const o = JSON.parse(localStorage.getItem('inf.voiceCardPos') || 'null'); return o && isFinite(o.x) && isFinite(o.y) ? { x: +o.x, y: +o.y } : null; } catch { return null; }
  }
  function saveCardPos() { try { localStorage.setItem('inf.voiceCardPos', JSON.stringify(cardPos)); } catch {} }
  function placeCard(el) {
    if (!el || !cardPos || el.classList.contains('in-pip')) return;
    const narrow = innerWidth <= 800, vw = zvw(), vh = zvh();   // telefoon: de kaart is altijd bijna net zo breed als het scherm, je sleept hem alleen omhoog/omlaag
    el.style.width = narrow ? (vw - 24) + 'px' : Math.min(380, vw - 24) + 'px'; el.style.right = 'auto';
    const w = el.offsetWidth || 380, hh = el.offsetHeight || 70;
    el.style.left = narrow ? '12px' : Math.max(6, Math.min(cardPos.x, vw - w - 6)) + 'px';
    el.style.top = Math.max(6, Math.min(cardPos.y, vh - hh - 6)) + 'px';
  }
  // de kaart kun je overal naartoe slepen (muis of vinger); een klein stukje slepen telt nog als gewone klik
  function dragify(el) {
    let st = null, moved = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || e.target.closest('.call-acts')) return;
      const r = zrect(el);
      st = { id: e.pointerId, sx: zp(e.clientX), sy: zp(e.clientY), ox: r.left, oy: r.top, on: false };
    });
    el.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      const dx = zp(e.clientX) - st.sx, dy = zp(e.clientY) - st.sy;
      if (!st.on) { if (Math.hypot(dx, dy) < 6) return; st.on = true; el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch {} }
      cardPos = { x: st.ox + dx, y: st.oy + dy }; placeCard(el);
    });
    const end = (e) => {
      if (!st || e.pointerId !== st.id) return;
      if (st.on) { moved = true; setTimeout(() => { moved = false; }, 0); el.classList.remove('drag'); saveCardPos(); }
      st = null;
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  window.addEventListener('resize', () => placeCard(card));
  // in/uit fullscreen: de kaart verhuist mee naar het schermenblok (of terug naar de pagina)
  document.addEventListener('fullscreenchange', () => { if (state.cur) paintCard(); });
  /* ---------- meerdere schermen tegelijk kijken (v0.23) ---------- */
  // Eén blok voor alle schermen die iemand deelt, gebruikt door de kanaalpagina en het pop-outvenster.
  // Raster: alle schermen naast/onder elkaar (past zich aan aan de breedte). Focus: één groot scherm met de rest als strook eronder.
  // Klik op een scherm om het groot te zien; klik op het grote scherm (of op de knop) voor volledig scherm.
  // Volledig scherm (v0.24): het hele blok gaat op volledig scherm, dus je ziet alle schermen tegelijk, en de verplaatsbare kaart
  // (dempen, geluid, verlaten) wordt tijdens fullscreen in dit blok gezet (zie fsHost/paintCard), zodat je hem nog kunt gebruiken.
  // alle open schermenblokken (pagina en pop-outvenster): een wijziging in het ene blok wordt ook in het andere getoond
  const blocks = new Set();
  function redrawAll() { for (const b of [...blocks]) { if (!b.root.isConnected) { blocks.delete(b); continue; } b.draw(); } }
  function mirrorVideo(pr) {
    const v = h('video', { autoplay: true, playsinline: true, muted: true }); v.muted = true; v.srcObject = pr.video.srcObject;
    return v;
  }
  // v1.2.3: kinderen op hun plek zetten zonder de rest te verplaatsen. Een <video> die (ook maar even) uit de pagina gehaald en
  // teruggezet wordt, toont kort een zwart beeld; daarom blijven bestaande vakken met hun video gewoon staan.
  function place(p, kids) {
    kids = kids.filter(Boolean);
    const keep = new Set(kids);
    for (const n of [...p.children]) if (!keep.has(n)) n.remove();
    kids.forEach((k, i) => { if (p.children[i] !== k) p.insertBefore(k, p.children[i] || null); });
  }
  function streamBlock(c, list0, repaint, compact, mirror, pop) {
    let list = list0;
    const tiles = new Map();   // per deler zijn vak, met de video erin (blijft staan bij opnieuw tekenen)
    const body = h('div', {}), strip = h('div', { class: 'vr-strip' });
    const doc_ = () => root.ownerDocument;
    const isFs = () => isFsEl(root);
    // volledig scherm: echt waar het kan; op de telefoon (iPhone) en in het pop-outvenster een nep-volledig-scherm (zie fs.js)
    const fs = () => { if (doc_() !== document) c.pipFs = !isFsEl(root); toggleFs(root); };
    const content = h('div', { class: 'vr-content' });
    const root = h('div', { class: 'vr-multi' }, content);
    let corner = null, camMain = null;   // v2.3.2: het hoekje en het grote camerabeeld (alleen op volledig scherm)
    const draw = () => {
      const hid = c.hidden || (c.hidden = new Set());
      for (const u of [...hid]) if (!list.some(p => p.uid === u) && !stil(c)) hid.delete(u);
      const seen = c.sSeen || (c.sSeen = new Set());
      for (const u of [...seen]) if (!list.some(p => p.uid === u)) { seen.delete(u); sOnSet(c).delete(u); }
      for (const p of list) if (!seen.has(p.uid)) { seen.add(p.uid); if (stil(c) && c.sOnTerug?.delete(p.uid)) sOnSet(c).add(p.uid); else sOnSet(c).delete(p.uid); const q = c.peers.get(p.uid); if (q) shareAudio(c, q); }   // v0.34: het geluid van een nieuwe stream staat altijd eerst uit (gemute), je zet het zelf aan   // wie stopt met delen is weer zichtbaar als hij opnieuw deelt
      // pb135: wie (even) geen beeld heeft (verbinding valt weg en komt terug) laten we tijdelijk weg in plaats van te crashen of fullscreen te sluiten
      const all = list.filter(p => c.peers.get(p.uid)?.remoteVideo), shown = all.filter(p => !hid.has(p.uid)), hiddenL = all.filter(p => hid.has(p.uid));
      const multi = shown.length > 1, inFs = isFs();
      if (c.watchTerug && shown.some(p => p.uid === c.watchTerug)) { c.watching = c.watchTerug; c.watchTerug = null; }   // na herladen: hetzelfde scherm groot
      if (shown.length && !shown.some(p => p.uid === c.watching)) c.watching = shown[0].uid;
      const focus = multi && c.layout === 'focus';
      for (const u of [...tiles.keys()]) if (!shown.some(p => p.uid === u)) tiles.delete(u);
      const tile = (p) => {
        const pr = c.peers.get(p.uid), big = focus && p.uid === c.watching, sOn = p.dj ? djOn(c, p.uid) : sOnSet(c).has(p.uid);   // v1.3.4: bij een DJ is dit het geluid van de set
        let t = tiles.get(p.uid);
        if (!t || t.pr !== pr) {
          const v = mirror ? mirrorVideo(pr) : pr.video;   // naast het pop-outvenster: een tweede videovenster met hetzelfde beeld
          const el0 = h('div', { class: 'vr-s', 'data-uid': p.uid, tabindex: 0, role: 'button' }, v);
          t = { el: el0, vid: v, pr, go: null };
          el0.addEventListener('click', () => t.go?.());
          el0.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el0) { e.preventDefault(); t.go?.(); } });
          tiles.set(p.uid, t);
        }
        const vid = t.vid;
        if (vid.parentNode !== t.el) t.el.prepend(vid);   // v2.3.2: stond in het hoekje (gewisseld): terug in het vak
        if (mirror && vid.srcObject !== pr.video.srcObject) vid.srcObject = pr.video.srcObject;
        const cap = h('div', { class: 'vr-s-cap' }, h('span', { class: 'vr-s-n', text: p.name }),
          h('button', { class: 'vr-s-b', type: 'button', html: VIC.eyeOff, title: _t('Scherm van {0} verbergen', p.name), 'aria-label': _t('Scherm van {0} verbergen', p.name),
            onclick: (e) => { e.stopPropagation(); hid.add(p.uid); if (pr) shareAudio(c, pr); redrawAll(); } }),
          h('div', { class: 'vr-s-vg', onclick: (e) => e.stopPropagation() },
            h('span', { class: 'vr-s-vs' }, volumeSlider(h, 's:' + p.uid, () => c.peers.get(p.uid)?.svol, { label: _t('Volume van de stream van {0}', p.name), cls: 'vr-s-vol' })),
            h('button', { class: 'vr-s-b' + (sOn ? '' : ' off'), type: 'button', html: sOn ? VIC.volume : VIC.volumeOff, 'aria-pressed': !sOn,
              title: _t('Geluid van de stream van {0}{1}', p.name, (sOn ? _t(' uitzetten') : _t(' aanzetten'))), 'aria-label': _t('Geluid van de stream van {0}{1}', p.name, (sOn ? _t(' uitzetten') : _t(' aanzetten'))),
              onclick: (e) => { e.stopPropagation(); const sm = p.dj ? djOffSet(c) : sOnSet(c); if (sm.has(p.uid)) sm.delete(p.uid); else sm.add(p.uid); if (pr) shareAudio(c, pr); redrawAll(); paintRooms(); } })),
          h('button', { class: 'vr-s-b', type: 'button', html: inFs ? VIC.shrink : VIC.expand, title: inFs ? _t('Volledig scherm sluiten') : _t('Alle schermen op volledig scherm'), 'aria-label': inFs ? _t('Volledig scherm sluiten') : _t('Alle schermen op volledig scherm'),
            onclick: (e) => { e.stopPropagation(); fs(); } }));
        t.go = () => { if (multi && !big) { c.layout = 'focus'; c.watching = p.uid; redrawAll(); } else fs(); };
        const el = t.el;
        el.className = 'vr-s' + (big ? ' big' : '');
        el.setAttribute('aria-label', multi && !big ? _t('Scherm van {0} groot tonen', p.name) : _t('Scherm van {0}{1}', p.name, (inFs ? _t(' sluiten') : _t(' op volledig scherm'))));
        el.title = multi && !big ? _t('Klik om groot te tonen') : inFs ? '' : _t('Klik voor volledig scherm');   // pb135: op volledig scherm geen tooltip (die bleef staan waar je muis stil stond)
        // alles behalve de video vervangen (onderbalk, label, nootje)
        for (const n of [...el.children]) if (n !== vid && !n.classList.contains('vr-mode')) n.remove();
        el.append(cap);
        applyModeBadge(el, p.shareMode);
        el.append(X.musicBadge(p.uid));   // v0.36: nootje naast Scherp/Vloeiend
        if (vid.paused) vid.play().catch(() => {});
        return el;
      };
      const seg = (mode, label, icon) => h('button', { class: 'ghost sm' + ((focus ? 'focus' : 'grid') === mode ? ' on' : ''), type: 'button', 'aria-pressed': (focus ? 'focus' : 'grid') === mode,
        html: _t('{0}<span>{1}</span>', icon, label), onclick: () => { c.layout = mode; redrawAll(); } });
      const fsb = h('button', { class: 'ghost sm vr-fsb', type: 'button', html: _t('{0}<span>{1}</span>', (inFs ? VIC.shrink : VIC.expand), (inFs ? _t('Sluiten') : _t('Volledig scherm'))), onclick: fs });
      const chips = hiddenL.map(p => h('button', { class: 'ghost sm vr-unhide', type: 'button', html: _t('{0}<span></span>', VIC.eye), title: _t('Scherm van {0} weer tonen', p.name), 'aria-label': _t('Scherm van {0} weer tonen', p.name),
        onclick: () => { hid.delete(p.uid); const q = c.peers.get(p.uid); if (q) shareAudio(c, q); redrawAll(); } }));
      chips.forEach((b, i) => { b.lastChild.textContent = hiddenL[i].name; });
      const label = !all.length ? _t('Even geen beeld: de stream komt zo terug…') : !shown.length ? (all.length === 1 ? _t('Scherm verborgen') : _t('Alle schermen verborgen')) : multi ? _t('{0} schermen live', shown.length) : (_t('{0} deelt zijn/haar scherm', shown[0].name));
      const bar = multi || inFs || hiddenL.length ? h('div', { class: 'vr-bar' }, h('small', { class: 'hint', text: label }),
        h('div', { class: 'vr-seg' }, ...chips, ...(multi ? [seg('grid', _t('Raster'), VIC.grid), seg('focus', _t('Focus'), VIC.focus)] : []), ...(compact || !shown.length ? [] : [fsb]))) : null;
      if (focus) {
        const main = shown.find(p => p.uid === c.watching), rest = shown.filter(p => p !== main);
        body.className = 'vr-streams focus' + (compact ? ' compact' : '');
        body.style.removeProperty('--cols'); body.style.removeProperty('--rows');
        place(body, [tile(main), strip]); place(strip, rest.map(tile));
      } else if (shown.length) {
        body.className = 'vr-streams grid' + (multi ? '' : ' one') + (compact ? ' compact' : '');
        const cols = Math.ceil(Math.sqrt(shown.length)), rows = Math.ceil(shown.length / cols);   // in fullscreen past alles precies op het scherm
        body.style.setProperty('--cols', cols); body.style.setProperty('--rows', rows);
        place(body, shown.map(tile));
      }
      // v2.3.2: op volledig scherm een camera klein in de hoek; klik op de hoek = wisselen (camera groot, stream klein), slepen = andere hoek
      const fc = inFs && !mirror ? fsCamPick(c, shown) : null;
      const swap = !!(fc && c.fsSwap && shown.length);
      if (swap) {
        camMain = camMain || h('div', { class: 'vr-fs-cam' });
        showCam(camMain, fc.v);
        for (const n of [...camMain.children]) if (n !== fc.v) n.remove();
        camMain.append(h('div', { class: 'vr-s-cap' }, h('span', { class: 'vr-s-n', text: fc.p.uid === S.me?.uid ? _t('Jij') : fc.p.name }),
          h('button', { class: 'vr-s-b', type: 'button', html: VIC.shrink, title: _t('Volledig scherm sluiten'), 'aria-label': _t('Volledig scherm sluiten'), onclick: (e) => { e.stopPropagation(); fs(); } })));
      }
      place(content, [bar, swap ? camMain : shown.length ? body : null]);
      const w = swap ? tiles.get((shown.find(p => p.uid === c.watching) || shown[0]).uid) : null;
      if (fc || corner) fillCorner(corner || (corner = cornerBox(h, () => { c.fsSwap = !c.fsSwap; redrawAll(); })), root, fc ? (swap ? w?.vid : fc.v) : null);
    };
    // v1.2.3: in het losse venster onthouden of het volledig scherm aan staat (ook als je het met Escape sluit), zodat het na
    // opnieuw tekenen goed terugkomt; en dan echt aanzetten (met Escape-toets), niet alleen de klasse
    root.addEventListener('fullscreenchange', () => {
      if (root.ownerDocument !== document && !mirror && root.isConnected) c.pipFs = isFs();
      if (!isFs() && !mirror) { c.fsSwap = false; c.fsCamUid = null; }   // v2.3.2: de volgende keer weer de stream groot
      draw();
    });
    if ((compact || pop) && c.pipFs && !mirror) queueMicrotask(() => { if (root.isConnected && root.ownerDocument !== document && !isFs()) toggleFs(root); });
    for (const b of [...blocks]) if (!b.root.isConnected) blocks.delete(b);
    blocks.add({ root, draw });
    root._update = (l) => { if (l.length) { list = l; draw(); } };
    if (!compact) state.fs = { root, update: root._update, redraw: draw };
    draw();
    return root;
  }
  // waar de zwevende kaart komt: tijdens fullscreen in het schermenblok zelf (anders is hij niet te zien), anders in de pagina
  function fsHost() {
    const fe = fsElement();
    return fe && (fe.classList.contains('vr-multi') || fe.classList.contains('vr-camfs')) ? fe : document.body;   // v2.3.2: ook een camera op volledig scherm
  }

  /* ---------- los venster (v0.23; v1.2.3: de hele kanaalweergave in een gewoon venster) ---------- */
  // In het venster staat dezelfde weergave als op de kanaalpagina (deelnemers, schermen, knoppen). De schermen staan dan alleen
  // in het venster; de pagina toont een melding. De zwevende kaart blijft op de pagina, zodat je het venster altijd terugvindt.
  const pip = createPip();
  const CTX = new Map();   // per kanaal de gegevens van de laatst getekende kanaalpagina (naam, limiet, rechten), voor het venster
  let popKey = '';
  function popArgs(c) {
    const a = CTX.get(key(c.sid, c.cid));
    if (a) return a;
    return { s: { id: c.sid, name: c.sname || '' }, ch: { id: c.cid, name: c.name || '', userLimit: c.limit }, ctx: { canJoin: true, canMod: false, canActOn: () => false } };
  }
  function fillPop() {
    const c = state.cur, d = pip.doc(); if (!c || !d) return;
    const { s, ch, ctx } = popArgs(c);
    popKey = key(c.sid, c.cid);
    try { d.title = ch.name + ' \u00B7 ' + (s.name || _t('Infinitum')); } catch {}
    const back = h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Terug naar de pagina</span>', VIC.pipBack), onclick: () => { closePip(); try { window.focus(); } catch {} } });
    const top = h('div', { class: 'pop-top' }, h('div', { class: 'pop-name' }, h('span', { class: 'vr-ic', html: VIC.speaker }), h('b', { text: ch.name }), h('small', { text: s.name || '' })), back);
    // v1.2.3: in een glasvlak zoals op de pagina (de achtergrond van de app schijnt er wazig doorheen)
    d.body.replaceChildren(h('div', { class: 'pop-wrap panel' }, top, h('div', { class: 'pop-main' }, room(s, ch, ctx, { pop: true }))));
  }
  // na een wissel van kanaal (of verlaten) het venster bijwerken
  function syncPop() {
    if (!pip.active()) return;
    const c = state.cur;
    if (!c) { closePip(); return; }
    if (key(c.sid, c.cid) !== popKey) fillPop();
  }
  async function openPip(plek) {   // plek: na herladen (zie terugZetten)
    const c = state.cur; if (!c || pip.active()) return;
    try {
      const ok = await pip.open(onPipClosed, c.name, plek);
      if (!ok) return;
      if (state.cur !== c) { pip.close(); return; }
      if (!plek) c.pipFs = false;
      fillPop(); paintCard(); if (state.room?.el.isConnected) state.room.paint();
    } catch (e) {
      if (plek) { const vol = c.pipFs; c.pipFs = false; vraagBalk(h, _t('Je gesprek stond in een los venster.'), _t('Venster openen'), () => { if (state.cur === c && !pip.active()) { c.pipFs = vol; openPip({ ...plek, nieuw: true }); } }); return; }
      if (e && e.name === 'Blocked') X.toast(window.infinitumDesktop ? _t('Een los venster kan pas met de nieuwste desktopapp. Werk de app bij en probeer het opnieuw.') : _t('Het venster werd tegengehouden. Sta pop-upvensters toe voor Infinitum en probeer het opnieuw.'));
      else if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') X.toast(_t('Los venster openen is niet gelukt.'));
    }
  }
  function onPipClosed() { popKey = ''; state.popRoom = null; if (state.cur) state.cur.pipFs = false; paintCard(); if (state.room?.el.isConnected) state.room.paint(); }   // de video gaat terug naar de kanaalpagina
  function closePip() { if (!pip.active()) return; pip.close(); onPipClosed(); }
  const watchedSharer = (c) => {   // welke deler tonen we? (de kanaalpagina en het venster kiezen op dezelfde manier)
    const list = sharers(c);
    if (!list.some(p => p.uid === c.watching)) c.watching = list.length ? list[0].uid : null;
    return list;
  };
  // knoppen om het venster te openen (op de kaart en op de kanaalpagina); staat het venster al open: terughalen of erheen
  function popBtns(mk) {
    if (pip.active()) return [mk('pip on', VIC.win, _t('Naar het losse venster'), () => pip.focus(), _t('Naar het venster')), mk('pip on', VIC.pipBack, _t('Terug naar de pagina'), closePip, _t('Terug naar de pagina'))];
    return pip.canWin() ? [mk('pip', VIC.win, _t('Openen in een los venster (bijv. op je 2e scherm)'), () => openPip(), _t('Los venster'))] : [];
  }
  const btn = (cls, icon, label, on) => h('button', { class: 'call-b ' + cls, type: 'button', html: icon, title: label, 'aria-label': label, onclick: on });
  let hadCall = false;
  function paintCard() {
    // pb259: volledig scherm alleen sluiten als je net uit een gesprek gaat. Dit wordt ook elke 20 s (en bij elke verandering in een spraakkanaal) aangeroepen
    // zonder gesprek; dan sloot het ook de songtekst (of iets anders) op volledig scherm.
    const old = card, c = state.cur; if (!c) { closePip(); if (hadCall) { hadCall = false; const f = fsElement(); if (f && !f.closest('.mp-lyr')) exitAnyFs(); } old?.remove(); card = null; dockSet('voice', null); return; }
    hadCall = true;
    // v2.0.2 pb143/pb144: geen schuifkaartje meer, maar altijd een klein balkje onderin de zijbalk met dempen en verlaten (zie dock.js).
    // Dempen, geluid uit, scherm delen enz. staan op de kanaalpagina (of in het losse venster).
    old?.remove(); card = null;
    const popped = pip.active(), k = key(c.sid, c.cid);
    dockSet('voice', { kind: 'voice', icon: VIC.speaker, hangIcon: VIC.leave, hangLabel: _t('Verlaten'), title: c.name,
      sub: c.status === 'joining' ? _t('Verbinden…') : c.listen ? _t('Je luistert mee (inspectie)') : c.srvMuted ? _t('Gedempt door moderator') : c.sname,
      openLabel: popped ? _t('Naar het losse venster') : _t('Naar het spraakkanaal'),
      onOpen: () => { if (popped) { pip.focus(); return; } try { window.focus(); } catch {} if (c.listen) X.openListen?.(c.sid, c.cid); else X.goTo(c.sid, c.cid); },
      onHang: () => leave(), muted: !!(c.muted || c.srvMuted), micIcon: VIC.mic, micOffIcon: VIC.micOff, onMute: toggleMute,
      here: () => !!(state.room?.el.isConnected && state.room.k === k) });
  }

  /* ---------- lijst onder het kanaal in de zijbalk ---------- */
  function sideList(sid, cid) {
    const ppl = people(sid, cid); if (!ppl.length) return null;
    const c = state.cur, k = key(sid, cid);
    return h('div', { class: 'vside' }, ppl.map(p => h('div', { class: 'vside-row' + (p.mod ? ' is-mod' : '') + (c && c.speaking.has(p.uid) && key(c.sid, c.cid) === k ? ' speaking' : ''), 'data-vuid': p.uid, 'data-vcid': k },
      p.mod ? modAv(22) : X.avatar(p.uid, p.name, 22, true, true),
      h('span', { class: 'vside-n', text: p.name }),
      p.srvMuted ? h('i', { class: 'vside-i', html: VIC.micOff, title: _t('Gedempt door moderator') }) : p.muted && !p.deaf ? h('i', { class: 'vside-i', html: VIC.micOff, title: _t('Gedempt') }) : null,
      p.deaf ? h('i', { class: 'vside-i', html: VIC.headOff, title: _t('Geluid uit') }) : null,
      p.sharing ? h('i', { class: 'vside-i live', html: VIC.screen, title: _t('Deelt scherm') }) : null,
      p.cam ? h('i', { class: 'vside-i live', html: CAM_IC.cam, title: _t('Camera aan') }) : null,   // v2.3.1
      p.dj ? h('i', { class: 'vside-i live', html: VIC.dj, title: _t('DJ-set') }) : null)));
  }

  /* ---------- rechtermuisknopmenu op een deelnemer (v0.23) ---------- */
  // volume (alleen voor jou), en voor moderators: dempen en verwijderen. Op de telefoon: lang indrukken.
  let pmenu = null;
  const closePerson = () => { pmenu?.remove(); pmenu = null; };
  document.addEventListener('pointerdown', (e) => { if (pmenu && !pmenu.contains(e.target)) closePerson(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePerson(); });
  window.addEventListener('resize', closePerson);
  document.addEventListener('scroll', (e) => { if (pmenu && X.userScroll() && !pmenu.contains(e.target)) closePerson(); }, true);   // alleen als je zelf scrolt
  const personActions = (s, ch, p, ctx) => !p.mod && ctx.canMod && p.uid !== S.me.uid && ctx.canActOn(p.uid);
  // pb180: een meeluisterende moderator is anoniem: geen eigen profielfoto, maar een schildje
  const MOD_SHIELD = svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>');
  const modAv = (size) => h('span', { class: 'avatar vmod-av', style: `--s:${size}px`, html: MOD_SHIELD, title: _t('Moderator van Infinitum') });
  function personMenu(x, y, p, s, ch, ctx, doc = document) {
    const c = state.cur, here = !!c && c.sid === s.id && c.cid === ch.id, mod = personActions(s, ch, p, ctx);
    if (p.uid === S.me.uid || !(here || mod)) return false;
    closePerson();
    const item = (icon, label, run, danger) => h('button', { class: 'ctx-i' + (danger ? ' danger' : ''), type: 'button', role: 'menuitem',
      onclick: (e) => { e.stopPropagation(); closePerson(); run(); } }, h('span', { class: 'ctx-ic', html: icon }), label);
    const rows = [h('div', { class: 'ctx-head' }, p.mod ? modAv(26) : X.avatar(p.uid, p.name, 26, true, true), h('b', { text: p.name }))];
    if (here) rows.push(volumeSlider(h, p.uid, () => c.peers.get(p.uid)?.vol, { icon: VIC.speaker, label: _t('Volume van {0}', p.name), cls: 'ctx-vol' }));
    if (mod) {
      rows.push(item(p.srvMuted ? VIC.mic : VIC.micOff, p.srvMuted ? _t('Dempen opheffen') : _t('Dempen'), () => modMute(s.id, ch.id, p.uid, !p.srvMuted).catch(e => X.toast(X.fbErr(e)))));
      rows.push(item(VIC.kick, _t('Verwijderen uit kanaal'), () => modKick(s.id, ch.id, p.uid).catch(e => X.toast(X.fbErr(e))), true));
    }
    pmenu = h('div', { class: 'ctx ctx-person', role: 'menu', 'aria-label': _t('Opties voor {0}', p.name) }, rows);
    doc.body.append(pmenu);
    if (doc === document) {
      const r = zrect(pmenu);   // x, y: schermcoördinaten -> app-pixels
      pmenu.style.left = Math.max(8, Math.min(zp(x), zvw() - r.width - 8)) + 'px';
      pmenu.style.top = Math.max(8, Math.min(zp(y), zvh() - r.height - 8)) + 'px';
    } else {   // v1.2.3: in het losse venster (geen GUI-schaal daar)
      const r = pmenu.getBoundingClientRect(), w = doc.defaultView;
      pmenu.style.left = Math.max(8, Math.min(x, w.innerWidth - r.width - 8)) + 'px';
      pmenu.style.top = Math.max(8, Math.min(y, w.innerHeight - r.height - 8)) + 'px';
      const out = (e) => { if (!pmenu || !pmenu.contains(e.target)) { closePerson(); doc.removeEventListener('pointerdown', out, true); } };
      doc.addEventListener('pointerdown', out, true);
      doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePerson(); }, { once: true });
    }
    (pmenu.querySelector('.ctx-i') || pmenu.querySelector('input'))?.focus({ preventScroll: true });
    return true;
  }
  // koppelt het menu aan een tegel: rechtermuisknop (of menutoets), of lang indrukken op een touchscherm
  function menuOn(el, p, s, ch, ctx) {
    el.addEventListener('contextmenu', (e) => { if (personMenu(e.clientX, e.clientY, p, s, ch, ctx, el.ownerDocument)) { e.preventDefault(); e.stopPropagation(); } });
    let t = 0, st = null, fired = 0;
    const cancel = () => { clearTimeout(t); t = 0; };
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      const q = e.touches[0]; st = { x: q.clientX, y: q.clientY }; cancel();
      t = setTimeout(() => { if (personMenu(st.x, st.y, p, s, ch, ctx, el.ownerDocument)) { fired = Date.now(); navigator.vibrate?.(15); } }, 450);
    }, { passive: true });
    el.addEventListener('touchmove', (e) => { const q = e.touches[0]; if (st && (Math.abs(q.clientX - st.x) > 10 || Math.abs(q.clientY - st.y) > 10)) cancel(); }, { passive: true });
    el.addEventListener('touchend', (e) => { cancel(); if (Date.now() - fired < 800 && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('touchcancel', cancel, { passive: true });
  }

  /* ---------- het kanaalscherm (hoofdvenster) ---------- */
  // ctx: { canJoin, canMod, canActOn(uid), invite() }
  function room(s, ch, ctx, opts = {}) {
    const pop = !!opts.pop;
    const el = h('div', { class: 'vroom' + (pop ? ' in-pop' : '') });
    const k = key(s.id, ch.id);
    if (!pop) CTX.set(k, { s, ch, ctx });
    const limit = Math.max(2, Math.min(MAX_USERS, +ch.userLimit || MAX_USERS));
    let pending = false, blk = null;   // blk: het schermenblok van de vorige keer tekenen (v1.2.3: blijft staan, zie place)
    let goneT = 0;   // pb135: de stream is even weg terwijl je op volledig scherm kijkt: zo lang wachten we voordat we volledig scherm sluiten
    // de video zit in het kanaalscherm; wordt dat opnieuw getekend, dan wordt de video even losgehaald en stopt fullscreen.
    // Daarom wachten we met tekenen tot je zelf uit fullscreen gaat.
    document.addEventListener('fullscreenchange', () => {
      if (!el.isConnected) return;
      if (!fsElement() && pending) { pending = false; paint(); }
    });
    const paint = () => {
      const fs = fsElement();
      if (fs && el.contains(fs)) {
        pending = true;
        const cc = state.cur, list = cc ? sharers(cc) : [];
        // de deler is gestopt of weg: dan hoeft fullscreen ook niet meer. pb135: maar niet meteen. Valt de verbinding even weg (bijv. als
        // de deler een tijdje niks doet en zijn browser trager wordt), dan kwam hij een paar seconden later terug en zat jij al niet meer
        // op volledig scherm. Nu wachten we 15 s; komt de stream terug, dan blijft alles gewoon staan.
        if (!list.length) {
          if (!goneT) goneT = setTimeout(() => { goneT = 0; const f2 = fsElement(), c2 = state.cur; if (f2 && el.contains(f2) && !(c2 && sharers(c2).length)) exitAnyFs(); }, 15000);
          if (state.fs && state.fs.root === fs) state.fs.redraw();
        } else { clearTimeout(goneT); goneT = 0; if (state.fs && state.fs.root === fs) state.fs.update(list); }   // iemand erbij of weg: het fullscreenblok past zich zelf aan
        return;
      }
      pending = false;
      const c = state.cur, here = !!c && c.sid === s.id && c.cid === ch.id, ppl = people(s.id, ch.id);
      // (v0.27) zodra er schermen op de pagina staan, worden de deelnemers kleiner zodat alles in één scherm past (geen scrollen)
      const away = here && pip.active() && !pop;   // v1.2.3: het gesprek staat in het losse venster: hier alleen een melding
      // v2.3.2: een camera groot (klik op iemands camera): staat boven de rest, de vakken worden dan kleiner
      const bigP = here && !away && c.camBig ? ppl.find(q => q.uid === c.camBig) : null, bigV = bigP ? camFor(c, bigP) : null;
      if (here && !away && c.camBig && !bigV) c.camBig = null;
      const fsUid = here && c.camFsBox && isFsEl(c.camFsBox) ? c.camFsUid : null;   // die camera staat nu op volledig scherm
      const wide = here && (sharers(c).length > 0 || !!bigV) && !away;
      const tiles = ppl.map(p => {
        const me = p.uid === S.me.uid, spk = !!(c && key(c.sid, c.cid) === k && c.speaking.has(p.uid));
        // v2.3.1: camera aan: dat beeld in plaats van de profielfoto (alleen als je zelf in dit kanaal zit; in het losse venster staat het daar)
        const cam = here && !away && p.uid !== c.camBig && p.uid !== fsUid ? camFor(c, p) : null;
        const av = h('div', { class: 'vt-av' + (spk ? ' speaking' : '') + (cam ? ' has-cam' : ''), 'data-vuid': p.uid, 'data-vcid': k }, cam ? null : p.mod ? modAv(wide ? 44 : 76) : X.avatar(p.uid, p.name, wide ? 44 : 76, true, true),
            p.srvMuted || (p.muted && !p.deaf) ? h('i', { class: 'vt-badge', html: VIC.micOff }) : p.deaf ? h('i', { class: 'vt-badge', html: VIC.headOff }) : null);
        if (cam) {
          showCam(av, cam);
          av.title = _t('Klik om groot te maken'); av.onclick = (e) => { e.stopPropagation(); c.camBig = p.uid; paintRooms(); };   // v2.3.2
          av.append(camFsBtn(h, me ? 'jezelf' : p.name, () => camFs(c, p.uid, el.ownerDocument)));
        }
        const tile = h('div', { class: 'vt' + (!me ? ' vt-menu' : '') + (cam ? ' cam-on' : ''), tabindex: me ? null : 0 },
          av,
          h('b', { text: p.name + (me ? _t(' (jij)') : '') }),
          p.mod ? h('small', { class: 'vt-modtag', text: _t('luistert mee') }) : X.musicBadge(p.uid, 'inl'),
          p.sharing ? h('span', { class: 'vt-live', html: _t('{0}<span>Live</span>', VIC.screen) }) : null,
          p.dj ? h('span', { class: 'vt-live vt-dj', html: _t('{0}<span>DJ</span>', VIC.dj) }) : null);
        if (!me) menuOn(tile, p, s, ch, ctx);
        return tile;
      });
      const acts = h('div', { class: 'vr-acts' });
      // v2.1.2: de knoppen onderaan zijn alleen een icoon; wat ze doen staat in de tooltip (en aria-label)
      const ib = (cls, icon, label, extra, on) => h('button', { class: cls + ' vr-ib', type: 'button', html: icon, title: label, 'aria-label': label, ...extra, onclick: on });
      let stage = null;
      if (here) {
        const list = sharers(c);
        if (!list.some(p => p.uid === c.watching)) c.watching = list.length ? list[0].uid : null;
        if (list.length) {
          const who = list.find(p => p.uid === c.watching);
          if (away) {
            const who2 = list.length === 1 ? _t('{0} deelt zijn/haar scherm', who.name) : _t('{0} mensen delen hun scherm', list.length);
            stage = h('div', { class: 'vr-stage me' }, h('div', { class: 'vr-pipnote' }, h('small', { class: 'hint', text: _t('{0}. Je ziet het in het losse venster.', who2) }),
              h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Naar het venster</span>', VIC.win), onclick: () => pip.focus() }),
              h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Terug naar de pagina</span>', VIC.pipBack), onclick: closePip })));
          } else {
            // het blok van de vorige keer hergebruiken: dan blijven de video's staan en wordt het beeld niet even zwart
            if (!blk || blk.c !== c) blk = { c, root: streamBlock(c, list, paint, false, false, pop), hint: h('small', { class: 'hint' }) };
            else blk.root._update(list);
            blk.hint.textContent = list.length === 1 ? _t('{0} deelt zijn/haar scherm', who.name) : '';
            stage = blk.stage || (blk.stage = h('div', { class: 'vr-stage multi' }));
            place(stage, [blk.root, list.length === 1 ? blk.hint : null]);
          }
        } else if (c.sharing && !c.dj) stage = h('div', { class: 'vr-stage me' }, h('small', { class: 'hint' }, _t('Je deelt je scherm met iedereen in dit kanaal. Bron: '), h('b', { class: 'src-now', text: c.screen ? describeSource(c.screen.getVideoTracks()[0]).text : '' })));
        // v2.4.1: dezelfde volgorde als bij bellen: microfoon, camera, scherm delen
        if (!c.listen) acts.append(withArrow(h, ib('ghost' + (c.muted || c.srvMuted ? ' off' : ''), c.muted || c.srvMuted ? VIC.micOff : VIC.mic, c.muted ? _t('Microfoon aanzetten') : _t('Microfoon dempen'), {}, toggleMute), _t('Microfoon kiezen'), () => micRows(c)));
        if (!c.listen && canCam() && (c.status === 'connected' || c.cam)) acts.append(withArrow(h, ib('ghost' + (c.cam ? ' on' : ''), c.cam ? CAM_IC.cam : CAM_IC.camOff, c.camBusy ? _t('Camera aanzetten…') : c.cam ? _t('Camera uitzetten') : _t('Camera aanzetten'), { disabled: !!c.camBusy }, () => (c.cam ? stopCam() : startCam())), _t('Camera-instellingen'), camMenuRows));   // v2.3.1 (v2.4.0: pijltje)
        // v2.4.0: tijdens het delen een pijltje met de kwaliteit en een ander venster (was de knop "Stream beheren")
        if (!c.listen && canShare() && c.status === 'connected' && !c.dj) {
          const sb = ib('ghost' + (c.sharing ? ' on' : ''), VIC.screen, c.sharing ? _t('Delen stoppen') : _t('Scherm delen'), {}, (e) => (c.sharing ? stopShare() : startShare(e.currentTarget.ownerDocument)));
          acts.append(c.sharing && c.screen ? withArrow(h, sb, _t('Stream beheren'), () => shareRows(c)) : sb);
        }
        if (!c.listen && c.status === 'connected' && (c.dj || c.djBusy || (c.rb && !djs(c).some(p => p.uid !== S.me.uid)))) acts.append(ib('ghost' + (c.dj ? ' on' : ''), VIC.dj, c.djBusy ? _t('DJ-set starten…') : c.dj ? _t('DJ-set stoppen') : 'DJ-set', { disabled: !!c.djBusy }, (e) => (c.dj ? stopDj() : startDj(e.currentTarget.ownerDocument))));
        acts.append(...[
          ib('ghost' + (c.deaf ? ' off' : ''), c.deaf ? VIC.headOff : VIC.head, c.deaf ? _t('Geluid aanzetten') : _t('Geluid uitzetten'), {}, toggleDeaf),
          ib('glow danger', VIC.leave, c.listen ? _t('Stoppen met meeluisteren') : _t('Verlaten'), {}, () => { const l = c.listen; leave(); if (l) X.onListenEnd?.(c.sid, c.cid); })].filter(Boolean));
        // v1.2.3: het gesprek in een los venster zetten (of terughalen)
        if (!pop && !pip.active()) acts.append(...popBtns((cls, icon, label, on, short) => ib('ghost vr-popb', icon, label, {}, on)));
      } else {
        const full = ppl.length >= limit;
        acts.append(h('button', { class: 'glow', type: 'button', disabled: !ctx.canJoin || full, html: _t('{0}<span>{1}</span>', VIC.speaker, (c ? _t('Verplaatsen naar dit kanaal') : _t('Deelnemen'))),
          onclick: () => join(s.id, ch.id, { name: ch.name, sname: s.name, limit }) }));
        if (!ctx.canJoin) acts.append(h('small', { class: 'hint', text: _t('Je mag in dit kanaal niet meedoen.') }));
        else if (full) acts.append(h('small', { class: 'hint', text: _t('Dit kanaal zit vol.') }));
      }
      if (!stage?.classList.contains('multi')) blk = null;
      // v2.3.2: de grote camera (klik = weer klein; knopje = volledig scherm)
      let camStage = null;
      if (bigV) {
        const box = camStage = c.camBox || (c.camBox = h('div', { class: 'cam-big vr-cam-big', title: _t('Klik om kleiner te maken') }));
        box.onclick = () => { c.camBig = null; paintRooms(); };
        showCam(box, bigV);
        for (const n of [...box.children]) if (n !== bigV) n.remove();
        box.append(h('div', { class: 'vr-s-cap' }, h('span', { class: 'vr-s-n', text: bigP.uid === S.me.uid ? _t('{0} (jij)', bigP.name) : bigP.name }),
          h('button', { class: 'vr-s-b', type: 'button', html: VIC.expand, title: _t('Volledig scherm'), 'aria-label': _t('Volledig scherm'), onclick: (e) => { e.stopPropagation(); camFs(c, bigP.uid, el.ownerDocument); } })));
      }
      place(el, [
        h('div', { class: 'vr-top' }, h('span', { class: 'vr-ic', html: VIC.speaker }), h('div', {}, h('b', { text: ch.name }),
          h('small', { text: _t('{0} van {1} deelnemers', ppl.length, limit) }))),
        // pb180: de balk: er luistert een moderator mee (of: jij luistert mee)
        here && c.listen ? h('div', { class: 'vr-modbar me' }, h('span', { html: MOD_SHIELD }), h('span', { text: _t('Je luistert mee als moderator{0}. De anderen zien een balk en kregen een melding; jouw naam zien ze niet.', (c.listenUntil ? _t(' (tot {0})', new Date(c.listenUntil).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })) : '')) }))
          : ppl.some(p => p.mod) ? h('div', { class: 'vr-modbar' }, h('span', { html: MOD_SHIELD }), h('span', { text: _t('Er luistert nu een moderator van Infinitum mee om de veiligheidsregels te controleren (hooguit 15 minuten).') })) : null,
        here && !away ? djBlock(c) : null,
        camStage && stage ? (c.camRow || (c.camRow = h('div', { class: 'vr-camrow' }))) : camStage || stage,
        tiles.length ? h('div', { class: 'vr-grid' }, tiles) : h('p', { class: 'vr-empty', text: _t('Nog niemand in dit kanaal. Doe mee en nodig een vriend uit!') }),
        ppl.length > 1 && (here || ctx.canMod) ? h('small', { class: 'hint vr-hint', text: _t('Rechtsklik op iemand (op een telefoon: lang indrukken) om het volume aan te passen{0}.', (ctx.canMod ? _t(' of te dempen en te verwijderen') : '')) }) : null,
        acts]);
      if (camStage && stage) place(c.camRow, [camStage, stage]);
      el.classList.toggle('has-streams', wide);
    };
    if (pop) state.popRoom = { el, paint }; else state.room = { el, paint, k };
    paint();
    return el;
  }

  window.addEventListener('pagehide', () => { const c = state.cur; if (c && S.me) deleteDoc(doc(presCol(c.sid, c.cid), S.me.uid)).catch(() => {}); });

  return {
    bewaar, herstel,   // herladen in een spraakkanaal
    join, leave, room, sideList, people, modMute, modKick,
    watch(list) { state.want = list || []; applyWatch(); },
    active: () => !!state.cur,
    // Sparks stap 4: zit je nu echt in een spraakkanaal? `others` = met hoeveel anderen je daadwerkelijk verbonden bent
    activity: () => { const c = state.cur; return c && c.status === 'connected' ? { others: [...c.peers.values()].filter(p => p.connected).length, muted: !!(c.muted || c.srvMuted), deaf: !!c.deaf } : null; },
    current: () => (state.cur ? { sid: state.cur.sid, cid: state.cur.cid } : null),
    listening: () => (state.cur?.listen ? { sid: state.cur.sid, cid: state.cur.cid, until: state.cur.listenUntil } : null),   // pb180
    setEnabled(on) { on = on !== false; if (on === state.enabled) return; state.enabled = on; if (!on && state.cur) leave(_t('Spraakkanalen zijn door de beheerder uitgezet.')); },
    stop() { if (state.cur) leave(null, false); for (const w of state.watches.values()) w.unsub(); state.watches.clear(); state.roster.clear(); state.want = []; clearInterval(state.sweep); state.sweep = 0; state.room = null; state.popRoom = null; closePip(); }
  };
}
