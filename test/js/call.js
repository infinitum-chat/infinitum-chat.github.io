import { _t } from './i18n.js?v=1.0.129';
/* =====================  Bellen (v0.19, alleen Infinitum Prime kan bellen)  =====================
   Spraakoproepen in DM's met WebRTC. Het geluid gaat rechtstreeks van het ene toestel naar het andere (peer-to-peer) en wordt
   nergens opgeslagen. Lukt een directe verbinding niet (streng netwerk, mobiel internet), dan gaat het versleutelde geluid via de gratis
   TURN-server van Cloudflare; ook die bewaart niets en stuurt het alleen door.

   Firestore (gratis plan, zo zuinig mogelijk):
   - calls/{uid van de beller}   { caller, callee, callerName, chatId, status, createdAt, offer{type,sdp}, answer{type,sdp} }
     Maximaal 1 document per beller, dat bij elke nieuwe oproep wordt overschreven en na afloop door de beller wordt gewist.
     status: 'ringing' -> 'accepted' | 'declined' | 'busy' -> 'ended'.  Geen losse ICE-berichten: we wachten tot het toestel zijn
     verbindingsgegevens verzameld heeft en sturen die in één keer mee (offer en answer), dus per oproep maar 2 à 3 schrijfacties.
   - config/features.calls = false zet bellen voor iedereen uit (noodschakelaar, net als typingIndicators).
   Cloudflare Worker (worker.js): POST /turn geeft tijdelijke TURN-gegevens, en een pushmelding 'call' laat een gesloten app overgaan. */
import { db } from './firebase.js?v=1.0.19s1';
import { ZM, zp, zvw, zvh, zrect, zsrect } from './zoom.js?v=1.2.21';   // v1.2.3: GUI-schaal
import { createPip } from './pip.js?v=2.4.117';
import { dockSet } from './dock.js?v=2.0.124';
import { askShareMode, profile, tuneSender, retuneLive, describeSource, captureScreen, readActiveMode, applyModeBadge, noAudioNote, setMode, MODE_TEXT, MODE_SUB } from './share-quality.js?v=2.4.114';
import { deelInfo, magVanzelf, vraagBalk, balkWeg } from './herlaad.js?v=1.0.27';
import { isFs, toggleFs, exitFs, herstelFs } from './fs.js?v=2.4.2';
import { attachVolume, volumeSlider } from './volume.js?v=1.3.118';
import { guardShare } from './echo-guard.js?v=1.3.118';
import { openMic, micHelp, listMics, loadFx, saveFx } from './audio-fx.js?v=1.3.118';
import { withArrow, closeArrowMenu } from './arrow-menu.js?v=2.4.3';   // v2.4.0: pijltjes naast microfoon, camera en stream
import { sfx } from './sfx.js?v=2.4.4';   // v2.2.1: dezelfde geluidjes als in spraakkanalen
import { CAM_IC, canCam, openCam, tuneCam, camVideo, showCam, camFsBtn, cornerBox, fillCorner, camMenuRows } from './camera.js?v=2.4.117';   // v2.3.1: camera (v2.3.2: groot, volledig scherm, hoekje)
import {
  collection, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, serverTimestamp, BACKEND, pbCall
} from './db.js?v=1.0.33';

const RING_MS = 45000;          // zo lang gaat het over voordat het "geen gehoor" is
const STALE_MS = 90000;         // een oproep die ouder is dan dit negeren we (kan ook door een afwijkende klok komen)
const GATHER_MS = 3500;         // zonder TURN: maximaal zo lang wachten op de verbindingsgegevens van dit toestel
const GATHER_MAX_MS = 6000;     // pb31: met TURN wachten we (tot hier) op een relay-kandidaat, anders mist het aanbod de route via de server
const GATHER_QUIET_MS = 400;    // pb74: zijn de nodige routes er en komt er zo lang niets nieuws bij, dan sturen we meteen (niet meer altijd 3,5 s wachten)
const LOST_MS = 15000;          // verbinding weg zonder herstelmogelijkheid (Firestore): zo lang wachten of hij vanzelf terugkomt (was 9 s)
const LOST_MAX_MS = 45000;      // pb74: verbinding weg met herstel (PocketBase): zo lang blijven we proberen voordat we ophangen
const RESTART_AFTER_MS = 3000;  // pb74: zo lang "onderbroken" voordat de beller de verbinding opnieuw opbouwt (bij "mislukt" meteen)
const RESTART_EVERY_MS = 7000;  // pb74: lukt het niet, dan zo vaak opnieuw proberen
const ICE_CACHE_MS = 20 * 60000;   // pb74: TURN-gegevens zo lang bewaren (ze zijn uren geldig): scheelt bij elke oproep een aanvraag bij de Worker
const STAY_MS = 5 * 60000;      // pb135: zo lang blijf je alleen in een gesprek als de ander ophing (die kan in die tijd terugkomen)
const REJOIN_MS = 25000;        // pb135: zo lang mag terugkomen duren voordat we het opgeven
const FALLBACK_ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];   // gratis STUN; zonder TURN kan het op sommige netwerken niet lukken

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const IC = {
  phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
  hang: svg('<path d="M2.5 13.2c0-1 .4-1.9 1.2-2.5C6.1 9 9 8.1 12 8.1s5.9.9 8.3 2.6c.8.6 1.2 1.5 1.2 2.5v1.4a1.4 1.4 0 0 1-1.7 1.4l-3.1-.7a1.4 1.4 0 0 1-1.1-1.3l-.1-1.7A9.6 9.6 0 0 0 12 11.6a9.6 9.6 0 0 0-3.5.7l-.1 1.7a1.4 1.4 0 0 1-1.1 1.3l-3.1.7a1.4 1.4 0 0 1-1.7-1.4z"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  screen: svg('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
  tune: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  speakerOff: svg('<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  expand: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  shrink: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  pip: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="12" width="8" height="6" rx="1" fill="currentColor"/>'),
  pipBack: svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M14 10l-4 4M10 10v4h4"/>'),
  win: svg('<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M14 3h7v7M21 3l-9 9"/>'),
  speaker: svg('<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  micOff: svg('<path d="M3 3l18 18M9 9v2a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.300M5 11a7 7 0 0 0 11.500 5.300M19 11a7 7 0 0 1-.6 2.800M12 18v3"/>')
};

export function createCalls(X) {
  /* X: { h, $, S, avatar, toast, auth, tierAtLeast, askUpgrade, pushPing, isDnd, isBlocked, fbErr } */
  const { h, $, S } = X;
  const state = { enabled: true, started: false, c: null, unsubIn: null, incoming: new Map() };
  let card = null, ringTimer = 0, tone = null;
  const pip = createPip();
  let mini = null;   // v1.2.3: kleine kaart op de pagina terwijl het gesprek in het losse venster staat
  let cardPos = loadCardPos();   // { x, y } in px (links/boven), bewaard op dit toestel

  /* ---------- geluidjes (zelf gemaakt met WebAudio, geen bestanden nodig) ---------- */
  function startTone(kind) {
    stopTone();
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = new AC(); ctx.resume?.().catch(() => {});
      const beep = () => {
        const t = ctx.currentTime;
        const notes = kind === 'in' ? [[523, 0], [659, .28]] : [[425, 0]];   // beller hoort een rustige toon, ontvanger een belletje
        for (const [f, d] of notes) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
          g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.18, t + d + .03); g.gain.linearRampToValueAtTime(0, t + d + (kind === 'in' ? .26 : 1.0));
          o.start(t + d); o.stop(t + d + (kind === 'in' ? .3 : 1.05));
        }
        if (kind === 'in') try { navigator.vibrate?.([250, 120, 250]); } catch {}
      };
      beep();
      tone = { ctx, iv: setInterval(beep, kind === 'in' ? 1800 : 3000) };
    } catch { tone = null; }
  }
  function stopTone() {
    if (!tone) return;
    clearInterval(tone.iv); try { tone.ctx.close(); } catch {}
    tone = null; try { navigator.vibrate?.(0); } catch {}
  }

  /* ---------- ICE (STUN/TURN) ophalen bij de Worker ---------- */
  let iceCache = null, icePending = null;   // pb74: { list, at }: de laatste goede TURN-gegevens
  async function iceServers(callId) {
    const base = X.workerUrl();
    if (!base) return { list: FALLBACK_ICE, relay: false };
    if (iceCache && Date.now() - iceCache.at < ICE_CACHE_MS) return { list: iceCache.list, relay: true };
    if (!callId && icePending) return icePending;   // al onderweg (vooraf opgehaald): daarop wachten in plaats van nog een aanvraag
    const p = fetchIce(base, callId);
    if (!callId) { icePending = p; p.finally(() => { if (icePending === p) icePending = null; }); }
    return p;
  }
  async function fetchIce(base, callId) {
    try {
      const idt = await X.auth.currentUser.getIdToken();
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch(base + '/turn' + (callId ? '?call=' + encodeURIComponent(callId) : ''), {
        method: 'POST', headers: { Authorization: 'Bearer ' + idt, 'Content-Type': 'application/json' }, body: '{}', signal: ctl.signal
      });
      clearTimeout(to);
      const j = await r.json().catch(() => null);
      const list = j && j.ok && Array.isArray(j.iceServers) && j.iceServers.length ? j.iceServers : null;
      if (list) { iceCache = { list, at: Date.now() }; return { list, relay: true }; }
      console.warn('Geen TURN-gegevens van de Worker:', j && j.reason);
    } catch (e) { console.warn('TURN ophalen mislukt:', e); }
    return { list: FALLBACK_ICE, relay: false };
  }

  // Wachten tot de verbindingsgegevens van dit toestel klaar genoeg zijn (we sturen ze in één keer, zie boven).
  // pb74: niet meer altijd 3,5 s wachten. Klaar zodra: alles verzameld is, of de nodige routes er zijn (met TURN: een relay-route; zonder: een route via STUN)
  // en er GATHER_QUIET_MS niets nieuws bijkwam. Hooguit GATHER_MAX_MS (met TURN) of GATHER_MS (zonder).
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
      if (pc.iceGatheringState === 'complete' || (enough && now - lastAt >= GATHER_QUIET_MS) || el >= (wantRelay ? GATHER_MAX_MS : GATHER_MS)) done();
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

  function makePc(c, list, offerer = c.role === 'caller') {   // pb135: bij terugkomen doet wie terugkomt het aanbod (ook als dat de ontvanger is)
    const pc = new RTCPeerConnection({ iceServers: list, bundlePolicy: 'max-bundle' });
    c.pc = pc;
    for (const t of c.stream.getTracks()) pc.addTrack(t, c.stream);
    watchSelf(c);   // v1.2.3
    // Scherm delen zonder opnieuw te onderhandelen: er is vanaf het begin een (lege) videoverbinding, en het scherm wordt er later
    // alleen ingezet (replaceTrack). Een vast datakanaal (id 0, aan beide kanten hetzelfde) meldt of de ander deelt.
    if (offerer) {   // de opnemer gebruikt de verbindingen uit de oproep (zie accept)
      c.vsender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender;
      c.asender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;   // tweede audiospoor: alleen het geluid van het gedeelde scherm (v0.29, net als in spraakkanalen)
      c.csender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender;   // v2.3.1: tweede videospoor: de camera (los van scherm delen, zie camera.js)
    }
    try {
      const dc = pc.createDataChannel('ctl', { negotiated: true, id: 0 });
      c.dc = dc;
      dc.onopen = () => { if (c.sharing) try { dc.send('share:1'); } catch {} };
      dc.onmessage = (ev) => { if (c === state.c) setRemoteShare(c, ev.data === 'share:1'); };
    } catch {}
    // v0.33: een tweede vast datakanaal (id 1) meldt welke kwaliteitsmodus de ander gebruikt. Bewust apart van kanaal 0: oudere versies
    // kennen kanaal 1 niet (er komt dan gewoon niets binnen en dus ook geen label) en raken niet in de war van extra berichten.
    try {
      const mdc = pc.createDataChannel('mode', { negotiated: true, id: 1 });
      c.mdc = mdc;
      mdc.onopen = () => sendMode(c);
      mdc.onmessage = (ev) => { if (c === state.c) setRemoteMode(c, ev.data); };
    } catch {}
    // v2.3.1: een derde vast datakanaal (id 2) meldt of de camera van de ander aan staat (ook apart, zodat oudere versies er niets van merken)
    try {
      const cdc = pc.createDataChannel('cam', { negotiated: true, id: 2 });
      c.cdc = cdc;
      cdc.onopen = () => { try { cdc.send(c.cam ? 'cam:1' : 'cam:0'); } catch {} };
      cdc.onmessage = (ev) => { if (c === state.c) setRemoteCam(c, ev.data === 'cam:1'); };
    } catch {}
    pc.ontrack = (ev) => {
      // v2.3.1: het tweede videospoor is de camera, het eerste het gedeelde scherm
      if (ev.track.kind === 'video' && ev.transceiver && pc.getTransceivers().filter(t => t.receiver.track.kind === 'video').indexOf(ev.transceiver) === 1) {
        camOf(c).srcObject = new MediaStream([ev.track]); camOf(c).play().catch(() => {});
        return;
      }
      if (ev.track.kind === 'video') { c.video.srcObject = new MediaStream([ev.track]); c.video.play().catch(() => {}); return; }
      // het tweede audiospoor is het geluid van het gedeelde scherm, het eerste is de microfoon
      if (ev.transceiver && pc.getTransceivers().filter(t => t.receiver.track.kind === 'audio').indexOf(ev.transceiver) === 1) {
        const sms = new MediaStream([ev.track]);
        if (!c.saudio) { c.saudio = h('audio', { autoplay: true, playsinline: true }); document.body.append(c.saudio); }
        c.saudio.srcObject = sms; c.saudio.play().catch(() => {});
        c.svol?.destroy(); c.svol = attachVolume(c.saudio, 's:' + c.peer.uid, sms);   // volume van de stream apart (v0.29)
        shareAudio(c);
        return;
      }
      const ms = ev.streams[0] || new MediaStream([ev.track]);
      c.audio.srcObject = ms;
      c.audio.play().catch(() => {});
      c.vol?.destroy(); c.vol = attachVolume(c.audio, c.peer.uid, ms);   // volume van de ander (v0.23)
      watchSpeaking(c, ms);   // groen randje om de avatar als de ander praat
    };
    pc.onconnectionstatechange = () => {
      if (c !== state.c || c.pc !== pc || c.alone) return;
      const s = pc.connectionState;
      if (s === 'connected') {
        clearTimeout(c.lostT); clearTimeout(c.rT); clearInterval(c.pollT); clearTimeout(c.rjT); c.lostAt = 0; c.pollT = 0;
        if (!c.t0) c.t0 = Date.now();
        if (c.status !== 'lost' && c.status !== 'connected' && !stil(c)) sfx('join');   // v2.2.1: jullie zijn (weer) samen in het gesprek; niet na alleen even haperen
        if (!c.tick) c.tick = setInterval(paintTime, 1000);   // pb135: na terugkomen loopt de tijd door vanaf het begin van het gesprek
        else if (c.status === 'lost') console.info('[Infinitum] bellen: verbinding hersteld');
        setStatus('connected');
        if (c.terug) terugZetten(c);
      } else if (s === 'disconnected' || s === 'failed') lost(c, s);
    };
    return pc;
  }

  /* ---------- pb74: verbinding kwijt? herstellen in plaats van ophangen ----------
     Een verbinding valt vaak even weg: wifi die wisselt, van wifi naar 4G, een laptop die even slaapt. Vroeger hingen we na 9 s op, en bij "mislukt" meteen.
     Nu bouwt de BELLER de verbinding opnieuw op (ICE-herstart): een nieuw aanbod met nieuwe routes, via de server (POST /api/call-ice, alleen PocketBase),
     en de ontvanger antwoordt op dezelfde manier. Het gesprek zelf (geluid, scherm delen, datakanalen) blijft gewoon staan.
     Alleen de beller start een herstel; zo kunnen de twee kanten nooit tegelijk een aanbod doen. Lukt het binnen LOST_MAX_MS niet, dan hangen we op.
     Zonder PocketBase (Firestore) kan dit niet (de regels laten geen extra gegevens toe): dan wachten we LOST_MS of hij vanzelf terugkomt. */
  const ufragOf = (sdp) => (/a=ice-ufrag:(\S+)/.exec(sdp || '') || [])[1] || '';   // hoort bij precies één gesprek: zo herkennen we oude herstelgegevens van een vorig gesprek
  const canRestart = (c) => BACKEND === 'pocketbase' && !!c.k && !!c.t0;   // alleen een gesprek dat al eens verbonden was
  function lost(c, s) {
    if (!canRestart(c)) {
      if (s === 'failed') return over(c, c.t0 ? _t('De verbinding is verbroken.') : c.relay ? _t('De verbinding is mislukt.') : _t('De verbinding is mislukt. Waarschijnlijk staat de TURN-server nog niet goed ingesteld (zie README).'));
      setStatus('lost');
      if (!c.lostAt) { c.lostAt = Date.now(); clearTimeout(c.lostT); c.lostT = setTimeout(() => { if (c === state.c && c.pc.connectionState !== 'connected') over(c, _t('De verbinding is verbroken.')); }, LOST_MS); }
      return;
    }
    setStatus('lost');
    if (!c.lostAt) {
      c.lostAt = Date.now();
      console.info('[Infinitum] bellen: verbinding ' + (s === 'failed' ? 'mislukt' : 'onderbroken') + ', herstellen…');
      // pb135: lukt herstellen niet, dan telt de ander als opgehangen en blijf jij (5 minuten) in het gesprek; de ander kan terugkomen
      clearTimeout(c.lostT); c.lostT = setTimeout(() => { if (c === state.c && c.pc && c.pc.connectionState !== 'connected' && !c.alone) giveUp(c); }, LOST_MAX_MS);
      clearInterval(c.pollT); c.pollT = setInterval(() => recheck(c), 3000);   // vangnet: de realtime-verbinding kan door dezelfde storing even weg zijn
    }
    if (c.role === 'caller' && !c.restarting) { clearTimeout(c.rT); c.rT = setTimeout(() => iceRestart(c), s === 'failed' ? 0 : RESTART_AFTER_MS); }
  }
  async function iceRestart(c) {
    if (c !== state.c || c.role !== 'caller' || c.restarting || c.pc.connectionState === 'connected') return;
    c.restarting = true;
    const pc = c.pc, n = (c.iceN || 0) + 1; c.iceN = n;
    try {
      if (pc.signalingState !== 'stable') { try { await pc.setLocalDescription({ type: 'rollback' }); } catch {} }   // een vorige poging kreeg geen antwoord
      await pc.setLocalDescription(await pc.createOffer({ iceRestart: true }));
      await gathered(pc, c.relay);
      if (c !== state.c || c.iceN !== n) return;
      await pbCall('/api/call-ice', { id: c.id, k: c.k, n, kind: 'offer', sdp: pc.localDescription.sdp });
      console.info('[Infinitum] bellen: nieuw aanbod verstuurd (herstelpoging ' + n + ')');
    } catch (e) { console.warn('[Infinitum] bellen: herstelpoging ' + n + ' mislukt:', e && e.message || e); }
    finally { c.restarting = false; }
    if (c === state.c && c.pc.connectionState !== 'connected') { clearTimeout(c.rT); c.rT = setTimeout(() => iceRestart(c), RESTART_EVERY_MS); }
  }
  // de ontvanger: een nieuw aanbod van de beller beantwoorden
  async function answerRestart(c, ice) {
    if (c.answering) { c.pendingIce = ice; return; }
    c.answering = true; c.iceN = ice.n;
    try {
      const pc = c.pc;
      await pc.setRemoteDescription({ type: 'offer', sdp: ice.offer.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc, c.relay);
      if (c !== state.c) return;
      await pbCall('/api/call-ice', { id: c.id, k: c.k, n: ice.n, kind: 'answer', sdp: pc.localDescription.sdp });
      console.info('[Infinitum] bellen: herstelpoging ' + ice.n + ' beantwoord');
    } catch (e) { console.warn('[Infinitum] bellen: herstel beantwoorden mislukt:', e && e.message || e); c.iceN = ice.n - 1; }   // de volgende melding (of het vangnet) probeert het opnieuw
    finally { c.answering = false; }
    const p = c.pendingIce; c.pendingIce = null;
    if (p && c === state.c && p.n > c.iceN) answerRestart(c, p);
  }
  // herstelgegevens in het oproepdocument verwerken (beide kanten; via realtime of via het vangnet)
  async function onIce(c, ice) {
    if (!ice || typeof ice !== 'object' || ice.k !== c.k || !c.pc || typeof ice.n !== 'number') return;
    if (c.role === 'callee') { if (ice.offer && ice.offer.sdp && ice.n > (c.iceN || 0)) answerRestart(c, ice); return; }
    if (ice.answer && ice.answer.sdp && ice.n === c.iceN && c.appliedN !== ice.n && c.pc.signalingState === 'have-local-offer') {
      c.appliedN = ice.n;
      try { await c.pc.setRemoteDescription({ type: 'answer', sdp: ice.answer.sdp }); console.info('[Infinitum] bellen: antwoord op herstelpoging ' + ice.n + ' ontvangen'); }
      catch (e) { console.warn('[Infinitum] bellen: antwoord op herstel kon niet worden gebruikt:', e && e.message || e); }
    }
  }
  async function recheck(c) {   // vangnet: zelf het oproepdocument ophalen zolang de verbinding weg is
    if (c !== state.c) return clearInterval(c.pollT);
    try { const s = await getDoc(doc(db, 'calls', c.id)); if (c !== state.c) return; const d = s.data(); if (!d) return over(c, _t('Het gesprek is beëindigd.')); if (d.status === 'ended') return over(c, _t('Het gesprek is beëindigd.')); onDoc(c, d); } catch {}
  }
  async function giveUp(c) {
    try { await pbCall('/api/call-leave', { id: c.id, gone: true }); } catch { if (c === state.c) over(c, _t('De verbinding is verbroken en kon niet worden hersteld.')); return; }
    if (c !== state.c) return;
    try { const d = (await getDoc(doc(db, 'calls', c.id))).data(); if (c === state.c && d) onDoc(c, d); } catch {}
  }

  /* ---------- pb135: bellen zoals Discord (alleen PocketBase) ----------
     Hangt een van de twee op, dan blijft de ander in het gesprek (status 'alone') en kan wie ophing binnen 5 minuten terugkomen via
     "Deelnemen" in de chat (of de belknop). De server houdt bij wie er weg is (calls.left/leftAt) en geeft het aanbod en antwoord van het
     terugkomen door (calls.rejoin: POST /api/call-rejoin en /api/call-rejoin-answer). Na 5 minuten alleen hangt de app op (en anders de server). */
  const PB = BACKEND === 'pocketbase';
  const DEV = Math.random().toString(36).slice(2, 12);   // pb272: dit tabblad/apparaat (voor overstappen naar een ander apparaat)
  // wijzigingen in het oproepdocument zodra het gesprek loopt (beide kanten)
  function onDoc(c, d) {
    if (c !== state.c) return;
    if (!d || d.status === 'ended') return over(c, _t('Het gesprek is beëindigd.'));
    if (!PB) return onIce(c, d.ice);
    if (d.status !== 'accepted') return;
    const me = S.me?.uid, peer = c.peer.uid, r = d.rejoin;
    if (c.t0 && Number(d.t0) > 0) c.t0 = Number(d.t0);
    // pb272: je bent op een ander apparaat in dit gesprek gestapt: hier stoppen (zonder op te hangen)
    if (!c.rejoining && r && r.take && r.from === me && r.dev && r.dev !== DEV) return finish(_t('Je gaat verder in dit gesprek op een ander apparaat.'));   // de tijd op de kaart = de tijd in de chat (begin volgens de server)
    if (c.rejoining) {   // wij komen terug: wachten op het antwoord van wie bleef
      // jullie herladen allebei tegelijk: wie volgens de server als eerste terugkwam biedt opnieuw aan, de ander wacht daarop
      if (d.left === peer) { const w = c.terug; cleanup(); takeAlone(c.id, d, c.role, peer, c.peer.name, w); return; }
      if (d.left !== me && d.left) return finish(_t('Het gesprek is beëindigd.'));
      c.laatst = d;
      if (c.rjKlaar && d.left === me && r && r.from === peer && (c.rjWeer || 0) < 4 && c.pc?.signalingState === 'have-local-offer') { c.rjWeer = (c.rjWeer || 0) + 1; c.rjN++; pbCall('/api/call-rejoin', { id: c.id, n: c.rjN, sdp: c.pc.localDescription.sdp }).catch(() => {}); return; }
      if (r && r.from === me && r.n === c.rjN && r.answer && r.answer.sdp && c.pc && c.pc.signalingState === 'have-local-offer') {
        c.rejoining = false;
        c.pc.setRemoteDescription({ type: 'answer', sdp: r.answer.sdp }).catch(e => { if (c === state.c) leaveNow(c, _t('Terugkomen is niet gelukt: {0}', (e.message || e))); });
      }
      return;
    }
    if (d.left === me) return finish(c.lostAt ? _t('De verbinding is verbroken. Je kunt binnen 5 minuten terugkomen via Deelnemen in de chat.') : _t('Je hebt het gesprek op een ander apparaat verlaten.'));
    if (d.left === peer) {
      if (!c.alone) goAlone(c, d, !!(r && r.take && r.from === peer));   // pb272: stapt de ander over naar een ander apparaat, dan geen "opgehangen"
      if (r && r.from === peer && r.offer && r.offer.sdp && !r.answer && r.n > (c.rjN || 0)) answerRejoin(c, r);
      return;
    }
    onIce(c, d.ice);
  }
  // de ander hing op: jij blijft nog even, zonder verbinding
  function goAlone(c, d, quiet) {
    // de ander herlaadt de pagina of stapt over naar een ander apparaat: die is er zo weer, dus volledig scherm en geluid van de stream blijven zoals ze waren
    const vol = quiet && !!c.remoteSharing && !!c.fsBox && isFs(c.fsBox), pfs = !!(quiet && c.pipFs);
    clearTimeout(c.evenT); c.even = !!quiet;
    if (quiet) { c.stilTot = Date.now() + 20000; c.sOnTerug = !!c.sOn; c.evenT = setTimeout(() => { c.even = false; if (c !== state.c) return; if (c.fsHold && !c.remoteSharing) { c.fsHold = false; exitFs(c.fsBox); } if (c.alone) setStatus('alone'); paintCard(); }, 15000); }
    c.alone = true;
    clearTimeout(c.lostT); clearTimeout(c.rT); clearInterval(c.pollT); clearTimeout(c.rjT); c.lostAt = 0; c.pollT = 0;
    // v2.0.3 pb145: je blijft je scherm delen als de ander ophangt; komt die terug, dan ziet die het meteen weer (zie reattachShare)
    try { c.pc?.close(); } catch {}
    c.pc = null; c.dc = null; c.mdc = null;
    stopSpeaking(c);
    try { c.audio.srcObject = null; if (c.saudio) c.saudio.srcObject = null; } catch {}
    if (vol) { c.remoteSharing = false; setRemoteMode(c, ''); c.sOn = false; shareAudio(c); } else setRemoteShare(c, false);
    if (pfs) c.pipFs = true;
    c.remoteCam = false; c.cdc = null; try { if (c.cvideo) c.cvideo.srcObject = null; } catch {}   // v2.3.1 (je eigen camera blijft aan, net als delen)
    clearTimeout(c.fsHoldT); c.fsHold = vol;
    try { if (!vol) exitFs(c.fsBox); quietExit(c.vw); if (pfs) c.pipFs = true; } catch {}
    c.leftAt = Number(d.leftAt) || Date.now();
    c.rjN = 0;   // v2.2.1: de server wist bij ophangen de vorige terugkom-poging, dus de teller begint weer bij 1 (anders werd elke tweede keer terugkomen genegeerd)
    clearTimeout(c.aloneT);
    c.aloneT = setTimeout(() => { if (state.c === c && c.alone) hangup(_t('Niemand kwam terug: het gesprek is beëindigd.')); }, Math.max(1000, c.leftAt + STAY_MS - Date.now()));
    setStatus('alone'); paintCard();
    if (quiet) return;
    sfx('leave');   // v2.2.1
    X.toast(_t('{0} heeft opgehangen. Je blijft nog 5 minuten in het gesprek: {1} kan terugkomen.', c.peer.name, c.peer.name));
  }
  // de transceivers van een aanbod overnemen (zoals bij opnemen)
  function asAnswerer(c, pc) {
    const vt = pc.getTransceivers().find(t => t.receiver.track.kind === 'video');
    if (vt) { vt.direction = 'sendrecv'; c.vsender = vt.sender; }
    else c.vsender = null;
    const at = pc.getTransceivers().filter(t => t.receiver.track.kind === 'audio')[1];
    if (at) { at.direction = 'sendrecv'; c.asender = at.sender; }
    // v2.3.1: het tweede videospoor (camera). Belt iemand met een oudere versie, dan is het er niet en kan de camera in dit gesprek niet.
    const ct = pc.getTransceivers().filter(t => t.receiver.track.kind === 'video')[1];
    if (ct) { ct.direction = 'sendrecv'; c.csender = ct.sender; }
    else c.csender = null;
  }
  // v2.0.3 pb145: deelde je je scherm terwijl je alleen was, dan gaat het beeld (en geluid) mee in de nieuwe verbinding
  async function reattachShare(c) {
    if (!c.sharing || !c.screen) return;
    if (!c.vsender) { stopShare(); return; }
    const tr = c.screen.getVideoTracks()[0], at = c.screen.getAudioTracks()[0];
    try { await c.vsender.replaceTrack(tr || null); await tuneSender(c.vsender, c.shareMode || 'sharp', 1); } catch {}
    if (at && c.asender) { try { await c.asender.replaceTrack(at); } catch {} }
  }
  // wie bleef: het aanbod van wie terugkomt beantwoorden
  async function answerRejoin(c, r) {
    if (c.rjBusy) return;
    c.rjBusy = true; c.rjN = r.n;
    try {
      const ice = await iceServers(c.id); c.relay = ice.relay;
      if (c !== state.c || !c.alone) return;
      const pc = makePc(c, ice.list, false);
      await pc.setRemoteDescription({ type: 'offer', sdp: r.offer.sdp });
      asAnswerer(c, pc);
      await reattachShare(c);
      await reattachCam(c);   // v2.3.1
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc, c.relay);
      if (c !== state.c || c.pc !== pc) return;
      await pbCall('/api/call-rejoin-answer', { id: c.id, n: r.n, sdp: pc.localDescription.sdp });
      if (c !== state.c || c.pc !== pc) return;
      c.k = ufragOf(r.offer.sdp); c.iceN = 0; c.appliedN = 0;   // herstellen (ICE-herstart) hoort nu bij deze nieuwe verbinding
      c.alone = false; clearTimeout(c.aloneT);
      setStatus('connecting'); paintCard();
      if (pc.connectionState === 'connected') pc.onconnectionstatechange();   // de verbinding kan er al staan voordat de server antwoordt; anders bleef er "Verbinden…" staan
      if (!r.take) X.toast(_t('{0} is terug in het gesprek.', c.peer.name));   // pb272: bij overstappen naar een ander apparaat geen melding
      // komt de verbinding niet tot stand, dan telt de ander weer als weg (jij blijft)
      clearTimeout(c.rjT); c.rjT = setTimeout(() => { if (c === state.c && c.pc === pc && pc.connectionState !== 'connected' && !c.alone) giveUp(c); }, REJOIN_MS);
    } catch (e) {
      console.warn('[Infinitum] bellen: terugkomen beantwoorden mislukt:', e && e.message || e);
      if (c === state.c && c.alone) { try { c.pc?.close(); } catch {} c.pc = null; }
    } finally { c.rjBusy = false; }
  }
  // ophangen terwijl je terugkwam (of het lukte niet): weer als "weg" tellen bij de server
  function leaveNow(c, msg) { pbCall('/api/call-leave', { id: c.id }).catch(() => {}); finish(msg); }
  // jij komt terug in een gesprek dat je verliet (via Deelnemen in de chat of de belknop)
  async function rejoin(id, peerName, terug) {   // terug: wat er liep voor het herladen (zie herstel)
    if (!PB || !id) return;
    if (state.c) {
      if (state.c.id === id) return X.toast(_t('Je zit al in dit gesprek.'));
      return X.toast(_t('Je zit al in een gesprek.'));
    }
    if (X.inVoice?.()) return X.toast(_t('Verlaat eerst het spraakkanaal waar je in zit.'));
    if (!window.RTCPeerConnection) return X.toast(_t('Deze browser kan niet bellen.'));
    const me = S.me?.uid; if (!me) return;
    let d = null;
    try { d = (await getDoc(doc(db, 'calls', id))).data(); } catch {}
    if (state.c) return;
    if (!d || d.status !== 'accepted' || (d.left && Date.now() - (Number(d.leftAt) || 0) > STAY_MS) || (!d.left && !(Number(d.t0) > 0))) return X.toast(_t('Dit gesprek is al afgelopen.'));
    // pb272: zit je er op een ander apparaat in, dan stap je over naar dit apparaat (het andere apparaat stopt ermee)
    const take = d.left !== me;
    const role = d.caller === me ? 'caller' : 'callee', peerUid = role === 'caller' ? d.callee : d.caller;
    if (take && d.left === peerUid) return takeAlone(id, d, role, peerUid, peerName, terug);
    const c = state.c = { role, id, peer: { uid: peerUid, name: peerName || (role === 'callee' ? d.callerName : '') || _t('Iemand') }, chatId: d.chatId, status: 'connecting', muted: false, audio: h('audio', { autoplay: true, playsinline: true }), video: h('video', { autoplay: true, playsinline: true, muted: true }), relay: false, rejoining: true, t0: Number(d.t0) || 0, answered: true };
    zetTerug(c, terug);
    document.body.append(c.audio);
    audioCtx(c);   // v2.2.1: nu je klikt (zie audioCtx)
    paintCard();
    try {
      const icep = iceServers(id); icep.catch(() => {});
      c.stream = await mic(c); dempZo(c);
      if (state.c !== c) return drop(c);
      const ice = await icep; c.relay = ice.relay;
      if (state.c !== c) return drop(c);
      const pc = makePc(c, ice.list, true);
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc, c.relay);
      if (state.c !== c) return drop(c);
      c.k = ufragOf(pc.localDescription.sdp);
      c.rjN = ((d.rejoin && d.rejoin.from === me && Number(d.rejoin.n)) || 0) + 1;
      c.unsub = onSnapshot(doc(db, 'calls', id), s => onDoc(c, s.data()), () => {});
      if (take) await pbCall('/api/call-take', { id, n: c.rjN, sdp: pc.localDescription.sdp, dev: DEV });
      else await pbCall('/api/call-rejoin', { id, n: c.rjN, sdp: pc.localDescription.sdp });
      if (state.c !== c) return;
      c.rjKlaar = true; if (c.rejoining && c.laatst) onDoc(c, c.laatst);
      if (state.c !== c) return;
      c.rjT = setTimeout(() => { if (state.c === c && (!c.pc || c.pc.connectionState !== 'connected')) leaveNow(c, _t('{0} is niet gelukt: {1} reageert niet. Probeer het zo nog eens.', take ? _t('Overstappen') : _t('Terugkomen'), c.peer.name)); }, REJOIN_MS);
      c.audio.play().catch(() => {});
      try { navigator.wakeLock?.request('screen').then(w => { c.wake = w; }).catch(() => {}); } catch {}
    } catch (e) {
      if (state.c === c) finish(e?.status === 404 ? _t('Overstappen naar dit apparaat kan nog niet: de server moet eerst bijgewerkt worden (pb272).') : (e && e.message) || _t('Terugkomen is niet gelukt.'));
    }
  }
  /* pb272: je zit op een ander apparaat alleen in het gesprek (de ander hing op en kan terugkomen): dat "wachten" gaat verder op dit apparaat.
     Er is dan nog geen verbinding; komt de ander terug, dan antwoordt dit apparaat. */
  async function takeAlone(id, d, role, peerUid, peerName, terug) {
    const c = state.c = { role, id, peer: { uid: peerUid, name: peerName || (role === 'callee' ? d.callerName : '') || _t('Iemand') }, chatId: d.chatId, status: 'alone', muted: false, audio: h('audio', { autoplay: true, playsinline: true }), video: h('video', { autoplay: true, playsinline: true, muted: true }), relay: false, alone: true, t0: Number(d.t0) || 0, answered: true, rjN: 0 };
    zetTerug(c, terug);
    document.body.append(c.audio);
    audioCtx(c);
    paintCard();
    try {
      c.stream = await mic(c); dempZo(c);
      if (state.c !== c) return drop(c);
      await pbCall('/api/call-take', { id, dev: DEV });
      if (state.c !== c) return;
      c.leftAt = Number(d.leftAt) || Date.now();
      c.aloneT = setTimeout(() => { if (state.c === c && c.alone) hangup(_t('Niemand kwam terug: het gesprek is beëindigd.')); }, Math.max(1000, c.leftAt + STAY_MS - Date.now()));
      c.unsub = onSnapshot(doc(db, 'calls', id), s => onDoc(c, s.data()), () => {});
      setStatus('alone'); paintCard();
      try { navigator.wakeLock?.request('screen').then(w => { c.wake = w; }).catch(() => {}); } catch {}
    } catch (e) {
      if (state.c === c) finish(e?.status === 404 ? _t('Overstappen naar dit apparaat kan nog niet: de server moet eerst bijgewerkt worden (pb272).') : (e && e.message) || _t('Overstappen is niet gelukt.'));
    }
  }
  /* ---------- herladen tijdens het gesprek (zie herlaad.js) ---------- */
  function bewaar() {
    const c = state.c; if (!c || !PB || !(c.t0 > 0) || c.status === 'incoming') return null;
    const w = c.terug || {}, venster = pip.plek() || w.pip || null;   // w = iets van een vorige keer herladen dat nog niet terug was
    return { soort: 'bel', id: c.id, peer: c.peer.uid, naam: c.peer.name, muted: !!c.muted, geluid: !!(c.sOn || c.sOnTerug), cam: !!(c.cam || w.cam), deel: (c.sharing && deelInfo(c.screen, c.shareMode)) || w.deel || null,
      pip: venster, pipFs: !!(c.pipFs || (venster && w.pipFs)), fs: !!((c.fsBox && isFs(c.fsBox)) || w.fs), fsCam: c.fsCam || null, fsSwap: !!c.fsSwap, camBig: c.camBig || null, keek: !!(c.remoteSharing || w.keek) };
  }
  /** na een uitval: kun je nog terug naar de ander? (hing die zelf op, dan niet) */
  async function kanTerug(w) {
    const me = S.me?.uid, d = (await getDoc(doc(db, 'calls', w.id))).data(); if (!d || !me) return false;
    return d.status === 'accepted' && [d.caller, d.callee].includes(me) && [d.caller, d.callee].includes(w.peer) && d.left !== w.peer && (d.left ? Date.now() - (Number(d.leftAt) || 0) < STAY_MS : Number(d.t0) > 0);
  }
  function zetTerug(c, w) {
    if (!w) return;
    c.terug = w; c.muted = !!w.muted; c.sOnTerug = !!w.geluid; c.stilTot = Date.now() + 20000; c.pipFs = !!(w.pip && w.pipFs);
    c.tick = setInterval(paintTime, 1000);
  }
  const dempZo = (c) => { if (c.muted) c.stream?.getAudioTracks().forEach(t => { t.enabled = false; }); };   // stond je microfoon uit, dan blijft hij uit
  /** na het herladen: terug in het gesprek; klaar() zodra het gesprek zelf weer onthouden wordt. Geeft terug of het lukte. */
  async function herstel(w, klaar) {
    if (!w.id) return false;
    await rejoin(w.id, w.naam, w);
    const c = state.c; if (!c || c.id !== w.id) return false;
    klaar?.();
    if (c.alone) terugZetten(c);
    return true;
  }
  const tot = (f, ms) => new Promise(r => { const t0 = Date.now(), iv = setInterval(() => { if (f() || Date.now() - t0 > ms) { clearInterval(iv); r(); } }, 100); });
  // de verbinding staat weer: camera, delen, los venster en volledig scherm zoals het was
  async function terugZetten(c) {
    const w = c.terug; if (!w || c.zetBezig) return; c.zetBezig = true;
    const hier = () => state.c === c;
    try {
      const beeld = (async () => {
        if (w.pip || w.fs) await tot(() => !hier() || c.alone || (w.keek ? c.remoteSharing : !w.fs || (w.fsCam === 'me' ? c.cam : c.remoteCam)), 6000);   // eerst het beeld, zodat het venster niet leeg flitst
        if (!hier()) return;
        if (w.camBig && camEl(c, w.camBig)) c.camBig = w.camBig;
        if (w.pip && !pip.active()) { await openPip(w.pip); w.pip = null; }
        else if (w.fs && !pip.active() && (c.remoteSharing || fsCamEl(c))) { c.fsCam = w.fsCam; c.fsSwap = !!w.fsSwap; enterFs(c, true); }
        w.fs = false;
      })();
      if (w.cam && !c.cam) { if (await camKlaar()) await startCam(); w.cam = false; }
      if (w.deel && !c.alone && hier() && !c.sharing) {
        const deel = w.deel;
        if (await magVanzelf(deel)) await startShare(null, deel);
        if (hier() && !c.sharing) vraagBalk(h, _t('Je deelde je scherm. Wil je verdergaan?'), _t('Weer delen'), () => { if (hier() && !c.sharing) startShare(null, deel); });
        w.deel = null;
      }
      await beeld;
    } finally { c.zetBezig = false; if (!(c.alone && w.deel)) c.terug = null; }   // alleen? dan deel je weer zodra de ander er is
    if (hier()) paintCard();
  }
  // alleen vanzelf de camera aan als de browser het al mag (geen vraag uit het niets)
  async function camKlaar() { try { return (await navigator.permissions.query({ name: 'camera' })).state === 'granted'; } catch { return true; } }
  // de belknop: kun je nog terug in een gesprek met deze persoon, dan kom je terug in plaats van opnieuw te bellen
  async function joinableWith(peerUid) {
    if (!PB || !S.me) return '';
    const me = S.me.uid;
    for (const id of [me, peerUid]) {
      try {
        const d = (await getDoc(doc(db, 'calls', id))).data();
        if (d && d.status === 'accepted' && (d.caller === peerUid || d.callee === peerUid) && (d.left ? Date.now() - (Number(d.leftAt) || 0) < STAY_MS : Number(d.t0) > 0)) return id;   // pb272: ook overstappen van een ander apparaat
      } catch {}
    }
    return '';
  }

  /* ---------- scherm delen ---------- */
  const canShare = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  const stil = (c) => Date.now() < (c.stilTot || 0);   // net herladen (jij of de ander): geen geluidjes, het gesprek liep gewoon door
  function setRemoteShare(c, on) {
    if (!!c.remoteSharing !== !!on && !c.alone && !stil(c) && c === state.c && c.status === 'connected') sfx(on ? 'shareOn' : 'shareOff');   // v2.2.1: de ander begint of stopt met delen
    c.remoteSharing = !!on;
    if (!on) setRemoteMode(c, '');
    c.sOn = !!(on && c.sOnTerug); if (on) c.sOnTerug = false;   // v0.34: het geluid van een nieuwe stream staat altijd eerst uit (gemute); je zet het zelf aan
    shareAudio(c);
    // pb273: valt de stream even weg (bijv. de ander kiest een ander venster), dan blijft volledig scherm 15 s staan; komt hij terug, dan loopt alles gewoon door
    clearTimeout(c.fsHoldT); c.fsHold = false;
    if (!on && !(c.fsCam && fsCamEl(c))) {
      if (c.fsBox && isFs(c.fsBox) && !c.alone && c === state.c) {
        c.fsHold = true;
        c.fsHoldT = setTimeout(() => { c.fsHold = false; if (c !== state.c || c.remoteSharing) return; if (!(c.fsCam && fsCamEl(c))) exitFs(c.fsBox); paintCard(); }, 15000);
      } else { exitFs(c.fsBox); c.pipFs = false; }
    }
    if (!on) { try { c.video.pause(); } catch {} }
    else c.video.play().catch(() => {});
    card?.classList.toggle('has-video', c.remoteSharing);
    if (pip.active() || card?._kind === 'inline' || (c.fsBox && isFs(c.fsBox))) paintCard();   // v1.2.3: de grote weergave wisselt dan van indeling (pb144: ook in de chat)
  }
  // v0.33: de modus van de ander (zie kanaal 1 hierboven); het label wordt ter plekke bijgewerkt, het beeld loopt door
  const remoteModeOf = (c) => (c.remoteSharing && (c.remoteMode === 'sharp' || c.remoteMode === 'smooth') ? c.remoteMode : '');
  function setRemoteMode(c, v) {
    c.remoteMode = v === 'sharp' || v === 'smooth' ? v : '';
    const m = remoteModeOf(c);
    applyModeBadge(c.fsBox, m); applyModeBadge(card?.querySelector('.call-vid'), m);
  }
  // meldt wat MIJN verzender nu echt gebruikt (leeg = niet delen of niet te zien)
  function sendMode(c) {
    try {
      if (c.mdc?.readyState !== 'open') return;
      const m = c.sharing && c.screen ? readActiveMode(c.screen.getVideoTracks()[0], [c.vsender]) : '';
      c.mdc.send(m || 'none');
    } catch {}
  }
  // v0.29: streamgeluid staat standaard uit, jij zet het aan (zelfde als in spraakkanalen)
  function shareAudio(c) {
    const off = !(c.sOn && c.remoteSharing);
    try { if (c.svol) c.svol.mute(off); else if (c.saudio) c.saudio.muted = off; } catch {}
  }
  async function startShare(doc, terug) {   // terug: na herladen weer delen (zonder vraag en geluidje)
    const c = state.c; if (!c || c.status !== 'connected' || c.sharing) return;
    if (!c.vsender) return X.toast(_t('Scherm delen kan niet in dit gesprek. Bel opnieuw.'));
    const mode = terug?.mode || await askShareMode(doc); if (!mode || state.c !== c || c.sharing) return;
    let ms;
    try {
      ms = await captureScreen(mode);
    } catch (e) {
      if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') X.toast(_t('Scherm delen is niet gelukt.'));
      return;
    }
    ms = await guardShare(ms, X);   // v1.3.0: het geluid van Infinitum zelf eruit, zodat niemand zichzelf terughoort
    if (state.c !== c) { ms.getTracks().forEach(t => t.stop()); return; }
    const tr = ms.getVideoTracks()[0];
    try { tr.contentHint = profile(mode).hint; } catch {}
    try {
      await c.vsender.replaceTrack(tr);
      await tuneSender(c.vsender, mode, 1);
    } catch (e) { ms.getTracks().forEach(t => t.stop()); return X.toast(_t('Scherm delen is niet gelukt.')); }
    const at = ms.getAudioTracks()[0];
    if (at && c.asender) { try { await c.asender.replaceTrack(at); } catch {} }
    if (!at) { if (!terug) X.toast(noAudioNote()); }
    else { try { const st = at.getSettings?.() || {}, ds = tr.getSettings?.().displaySurface; if (!ms.echoGuard && ds === 'monitor' && st.restrictOwnAudio === false) X.toast(_t('Deze browser kan het geluid van Infinitum niet uit je stream filteren: de ander hoort zichzelf mogelijk terug. Deel liever één tabblad of venster.')); } catch {} }
    c.screen = ms; c.sharing = true; c.shareMode = mode;
    if (!stil(c)) sfx('shareOn');   // v2.2.1
    balkWeg();
    tr.onended = () => { if (c === state.c) stopShare(); };   // de knop "Delen stoppen" van de browser zelf
    try { c.dc?.readyState === 'open' && c.dc.send('share:1'); } catch {}
    sendMode(c);
    paintCard();
  }
  // v0.32: je stream beheren terwijl je deelt (kwaliteit), zonder stoppen, zonder nieuwe verbinding en zonder de kaart opnieuw te tekenen
  // v2.4.0: via het pijltje naast de deelknop
  async function applyShareMode(c, res) {
    if (res === c.shareMode || !c.screen) return;
    c.shareMode = res; setMode(res);
    const tr = c.screen.getVideoTracks()[0]; if (!tr) return;
    await retuneLive(tr, [c.vsender], res, 1);
    sendMode(c);   // v0.33
    X.toast(res === 'smooth' ? _t('Stream staat nu op Vloeiend.') : _t('Stream staat nu op Scherp.'));
  }
  const shareRows = (c) => [
    { head: _t('Je deelt nu') }, { note: c.screen ? describeSource(c.screen.getVideoTracks()[0]).text : '' },
    { label: _t('Ander venster of scherm kiezen'), icon: IC.screen, run: () => { if (state.c === c && c.sharing) switchSource(c); } },
    { sep: true }, { head: _t('Kwaliteit van de stream') },
    ...['sharp', 'smooth'].map(m => ({ label: MODE_TEXT[m], sub: MODE_SUB[m], checked: (c.shareMode || 'sharp') === m, run: () => { if (state.c === c && c.sharing) applyShareMode(c, m); } }))
  ];
  // andere bron via replaceTrack op dezelfde verbinding: de ander ziet het nieuwe beeld meteen; annuleren laat de oude bron doorlopen
  async function switchSource(c) {
    let ms;
    try { ms = await captureScreen(c.shareMode || 'sharp'); }
    catch (e) { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') X.toast(_t('Andere bron kiezen is niet gelukt.')); return; }
    ms = await guardShare(ms, X);
    if (state.c !== c || !c.sharing || !c.screen) { ms.getTracks().forEach(t => t.stop()); return; }
    const old = c.screen, tr = ms.getVideoTracks()[0], at = ms.getAudioTracks()[0], mode = c.shareMode || 'sharp';
    try { tr.contentHint = profile(mode).hint; } catch {}
    try { await c.vsender.replaceTrack(tr); } catch { ms.getTracks().forEach(t => t.stop()); return X.toast(_t('Andere bron kiezen is niet gelukt.')); }
    try { await c.asender?.replaceTrack(at || null); } catch {}
    c.screen = ms;
    tr.onended = () => { if (c === state.c && c.screen === ms) stopShare(); };
    old.getTracks().forEach(t => { t.onended = null; try { t.stop(); } catch {} });
    const t = describeSource(tr).text;
    for (const el of [document, pip.doc()].filter(Boolean).flatMap(d => [...d.querySelectorAll('.call-card .shq-b, .call-big .shq-b')])) el.title = _t('Stream beheren (nu: {0})', t);
    tuneSender(c.vsender, mode, 1).then(() => { if (c === state.c && c.sharing) sendMode(c); });
    X.toast(_t('Je deelt nu: {0}{1}', t, (at ? '' : _t(' (zonder geluid)'))));
  }
  function stopShare() {
    const c = state.c; if (!c || !c.sharing) return;
    c.sharing = false; sfx('shareOff');   // v2.2.1
    try { c.screen?.getTracks().forEach(t => t.stop()); } catch {} c.screen = null;
    try { c.vsender?.replaceTrack(null); } catch {}
    try { c.asender?.replaceTrack(null); } catch {}
    try { c.dc?.readyState === 'open' && c.dc.send('share:0'); } catch {}
    sendMode(c);   // 'none'
    paintCard();
  }

  /* ---------- v2.3.1: camera ---------- */
  // v2.3.2: een andere camera of kwaliteit gekozen bij Instellingen: een camera die aan staat meteen omzetten (spiegelen: alleen opnieuw tekenen)
  window.addEventListener('inf-cam-prefs', async (e) => {
    const c = state.c; if (!c) return;
    const d = e.detail || {};
    if (c.cam && !c.camBusy && (d.id !== undefined || d.q)) {
      c.camBusy = true;
      let ms;
      try { ms = await openCam(); } catch (er) { c.camBusy = false; return X.toast(er.message); }
      c.camBusy = false;
      if (state.c !== c || !c.cam) { ms.getTracks().forEach(t => t.stop()); return; }
      const old = c.cam, tr = ms.getVideoTracks()[0];
      if (c.csender && !c.alone) { try { await c.csender.replaceTrack(tr); await tuneCam(c.csender, 1); } catch {} }
      c.cam = ms; myCamOf(c).srcObject = ms;
      tr.onended = () => { if (c === state.c && c.cam === ms) stopCam(); };
      try { old.getTracks().forEach(t => { t.onended = null; t.stop(); }); } catch {}
    }
    paintCard();
  });
  // het beeld van de camera van de ander, en dat van jezelf (gespiegeld, zoals in een spiegel)
  const camOf = (c) => c.cvideo || (c.cvideo = camVideo(h));
  const myCamOf = (c) => c.myv || (c.myv = camVideo(h, true));
  // v2.3.2: het camerabeeld van de ander ('peer') of van jezelf ('me'), of null als die camera uit staat
  const camEl = (c, who) => (who === 'me' ? (c.cam ? myCamOf(c) : null) : c.remoteCam && !c.alone ? camOf(c) : null);
  // welke camera op volledig scherm staat (of in de hoek van de stream): gekozen met het knopje, anders die van de ander
  const fsCamEl = (c) => camEl(c, c.fsCam || 'peer');
  function setRemoteCam(c, on) {
    on = !!on;
    if (!!c.remoteCam === on) return;
    c.remoteCam = on;
    if (c === state.c && c.status === 'connected' && !c.alone && !stil(c)) sfx(on ? 'camOn' : 'camOff');   // v2.3.2: de ander zet zijn camera aan of uit
    if (on) camOf(c).play().catch(() => {});
    paintCard();
  }
  const sendCam = (c) => { try { c.cdc?.readyState === 'open' && c.cdc.send(c.cam ? 'cam:1' : 'cam:0'); } catch {} };
  async function startCam() {
    const c = state.c; if (!c || c.cam || c.camBusy || (c.status !== 'connected' && !c.alone)) return;
    if (!c.csender && !c.alone) return X.toast(_t('De camera kan niet in dit gesprek: {0} heeft een oudere versie van Infinitum. Vraag {1} de pagina te verversen en bel opnieuw.', c.peer.name, c.peer.name));
    c.camBusy = true; paintCard();
    let ms;
    try { ms = await openCam(); }
    catch (e) { c.camBusy = false; paintCard(); return X.toast(e.message); }
    c.camBusy = false;
    if (state.c !== c) { ms.getTracks().forEach(t => t.stop()); return; }
    const tr = ms.getVideoTracks()[0];
    if (c.csender && !c.alone) { try { await c.csender.replaceTrack(tr); await tuneCam(c.csender, 1); } catch { ms.getTracks().forEach(t => t.stop()); paintCard(); return X.toast(_t('De camera aanzetten is niet gelukt.')); } }
    c.cam = ms;
    myCamOf(c).srcObject = ms;
    tr.onended = () => { if (c === state.c && c.cam === ms) stopCam(); };   // camera losgekoppeld of door het systeem gestopt
    sendCam(c); if (!stil(c)) sfx(c.cam ? 'camOn' : 'camOff');   // v2.3.2
    paintCard();
  }
  function stopCam() {
    const c = state.c; if (!c || !c.cam) return;
    try { c.cam.getTracks().forEach(t => { t.onended = null; t.stop(); }); } catch {}
    c.cam = null;
    try { if (c.myv) c.myv.srcObject = null; } catch {}
    if (!c.alone) { try { c.csender?.replaceTrack(null); } catch {} }
    sendCam(c); sfx(c.cam ? 'camOn' : 'camOff');   // v2.3.2
    paintCard();
  }
  // je had je camera aan terwijl je alleen was: in de nieuwe verbinding gaat hij weer mee
  async function reattachCam(c) {
    if (!c.cam) return;
    if (!c.csender) { stopCam(); return; }
    try { await c.csender.replaceTrack(c.cam.getVideoTracks()[0] || null); await tuneCam(c.csender, 1); } catch {}
  }

  /* ---------- groen randje als de ander praat ---------- */
  // v2.2.1: één AudioContext per gesprek, gemaakt op het moment dat je zelf klikt (bellen, opnemen, terugkomen). Een context die later
  // ontstond (bijv. als de ander terugkwam terwijl jij niets aanraakte) bleef soms 'stil' staan: dan kwam het groene randje van de ander niet.
  function audioCtx(c) {
    if (c.ac && c.ac.state !== 'closed') return c.ac;
    try { const AC = window.AudioContext || window.webkitAudioContext; c.ac = AC ? new AC() : null; } catch { c.ac = null; }
    return c.ac;
  }
  // staat de context toch nog stil, dan start hij bij je eerstvolgende klik of toets
  const wake = () => { const c = state.c; if (c?.ac?.state === 'suspended') c.ac.resume().catch(() => {}); };
  document.addEventListener('pointerdown', wake, true); document.addEventListener('keydown', wake, true);
  function watchSpeaking(c, stream) {
    clearInterval(c.sTimer); c.sTimer = null; try { c.sSrc?.disconnect(); } catch {} c.sSrc = null;   // alleen de ander; jouw eigen meter (watchSelf) loopt door
    try {
      const ac = audioCtx(c); if (!ac) return;
      const an = ac.createAnalyser(); an.fftSize = 256;
      c.sSrc = ac.createMediaStreamSource(stream); c.sSrc.connect(an);
      const buf = new Uint8Array(an.fftSize); let hold = 0, on = false;
      c.sTimer = setInterval(() => {
        if (c !== state.c) return stopSpeaking(c);
        if (ac.state === 'suspended') ac.resume().catch(() => {});
        an.getByteTimeDomainData(buf);
        let max = 0; for (let i = 0; i < buf.length; i++) max = Math.max(max, Math.abs(buf[i] - 128));
        let now = max > 9;
        if (now) hold = 6; else if (hold > 0) { hold--; now = true; }
        if (now !== on) { on = now; paintSpeaking(on); }
      }, 90);
    } catch {}
  }
  function paintSpeaking(on) { if (state.c) state.c.spk = !!on; card?.querySelector('.call-av')?.classList.toggle('speaking', !!on); }
  // v1.2.3: ook jouw eigen avatar in de grote weergave (los venster) wordt groen als je praat; niet als je microfoon uit staat
  function watchSelf(c) {
    if (c.mTimer || !c.stream) return;
    try {
      const ac = audioCtx(c); if (!ac) return;
      const an = ac.createAnalyser(); an.fftSize = 256;
      try { c.mSrc?.disconnect(); } catch {}
      c.mSrc = ac.createMediaStreamSource(c.stream); c.mSrc.connect(an);
      const buf = new Uint8Array(an.fftSize); let hold = 0;
      c.mTimer = setInterval(() => {
        if (c !== state.c) return stopSpeaking(c);
        let now = false;
        if ((pip.active() || card?._kind === 'inline') && !c.muted) {   // alleen de grote weergave (venster of in de chat) toont jouw eigen avatar
          if (ac.state === 'suspended') ac.resume().catch(() => {});
          an.getByteTimeDomainData(buf);
          let max = 0; for (let i = 0; i < buf.length; i++) max = Math.max(max, Math.abs(buf[i] - 128));
          now = max > 9;
          if (now) hold = 6; else if (hold > 0) { hold--; now = true; }
        } else hold = 0;
        if (now !== !!c.meSpk) { c.meSpk = now; card?.querySelector('.cb-av')?.classList.toggle('speaking', now); }
      }, 90);
    } catch {}
  }
  function stopSpeaking(c) {
    if (!c) return;
    clearInterval(c.sTimer); c.sTimer = null;
    clearInterval(c.mTimer); c.mTimer = null;
    try { c.sSrc?.disconnect(); } catch {}
    try { c.mSrc?.disconnect(); } catch {}
    c.sSrc = null; c.mSrc = null; c.meSpk = false; paintSpeaking(false);   // v2.2.1: de context zelf blijft (die gaat pas dicht bij het opruimen)
  }

  /* ---------- venster ---------- */
  function paintTime() {
    const c = state.c; if (!c || !c.t0 || !card) return;
    const s = Math.floor((Date.now() - c.t0) / 1000), el = card.querySelector('.call-st');
    if (el && c.status === 'connected') el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  function setStatus(st, text) {
    const c = state.c; if (!c) return; const was = c.status; c.status = st;
    if (was !== st) paintDock(c);
    if (!card) return;
    if (st === 'connected' && card.dataset.st !== 'connected' && canShare()) { card.dataset.st = st; paintCard(); return; }
    card.dataset.st = st;
    const el = card.querySelector('.call-st'); if (!el) return;
    el.textContent = text || ({
      calling: _t('Bellen…'), ringing: _t('Gaat over…'), incoming: _t('Inkomende oproep'), connecting: _t('Verbinden…'),
      lost: _t('Verbinding wordt hersteld…'), connected: '00:00', alone: c.even ? _t('Verbinding wordt hersteld…') : _t('Alleen · {0} kan terugkomen', c.peer.name)
    }[st] || '');
    if (st === 'connected') paintTime();
  }
  /* ---------- verplaatsen en pop-out (v0.23) ---------- */
  function loadCardPos() {
    try { const o = JSON.parse(localStorage.getItem('inf.callCardPos') || 'null'); return o && isFinite(o.x) && isFinite(o.y) ? { x: +o.x, y: +o.y } : null; } catch { return null; }
  }
  function saveCardPos() { try { localStorage.setItem('inf.callCardPos', JSON.stringify(cardPos)); } catch {} }
  function placeCard(el) {
    if (!el || !cardPos || el.classList.contains('in-pip')) return;
    const narrow = innerWidth <= 800, vw = zvw(), vh = zvh();   // telefoon: bijna schermbreed, alleen omhoog/omlaag te slepen
    el.style.right = 'auto'; el.style.width = narrow ? (vw - 24) + 'px' : '';
    const w = el.offsetWidth || 380, hh = el.offsetHeight || 70;
    el.style.left = narrow ? '12px' : Math.max(6, Math.min(cardPos.x, vw - w - 6)) + 'px';
    el.style.top = Math.max(6, Math.min(cardPos.y, vh - hh - 6)) + 'px';
  }
  // de kaart kun je overal naartoe slepen (muis of vinger); een klein stukje slepen telt nog als gewone klik
  function dragify(el) {
    let st = null, moved = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || e.target.closest('.call-acts, .call-vid')) return;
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

  // Los venster (v0.23; v1.2.3): de grote weergave van het gesprek (jullie twee, het gedeelde scherm groot, alle knoppen) in een
  // gewoon venster (zie pip.js; v1.2.3: het "altijd bovenaan"-venster is weg). Op de pagina blijft een kleine kaart staan.
  const canPip = () => pip.supported();
  const host = () => pip.host();
  async function openPip(plek) {   // plek: na herladen (zie terugZetten)
    const c = state.c; if (!c || pip.active()) return;
    try {
      const ok = await pip.open(() => { if (state.c) { state.c.pipFs = false; paintCard(); } }, _t('Gesprek met {0}', c.peer.name), plek);
      if (!ok) return;
      if (state.c !== c) { pip.close(); return; }
      if (!plek) c.pipFs = false; paintCard();
    } catch (e) {
      if (plek) { const vol = c.pipFs; c.pipFs = false; vraagBalk(h, _t('Je gesprek stond in een los venster.'), _t('Venster openen'), () => { if (state.c === c && !pip.active()) { c.pipFs = vol; openPip({ ...plek, nieuw: true }); } }); return; }
      if (e && e.name === 'Blocked') X.toast(window.infinitumDesktop ? _t('Een los venster kan pas met de nieuwste desktopapp. Werk de app bij en probeer het opnieuw.') : _t('Het venster werd tegengehouden. Sta pop-upvensters toe voor Infinitum en probeer het opnieuw.'));
      else if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') X.toast(_t('Los venster openen is niet gelukt.'));
    }
  }
  const closePip = () => { pip.close(); if (state.c) state.c.pipFs = false; };
  const backToPage = () => { closePip(); if (state.c) paintCard(); try { window.focus(); } catch {} };
  function popBtns() {
    if (pip.active()) return [btn('pip on', IC.win, _t('Naar het losse venster'), () => pip.focus()), btn('pip on', IC.pipBack, _t('Terug naar de pagina'), backToPage)];
    return pip.canWin() ? [btn('pip', IC.win, _t('Openen in een los venster (bijv. op je 2e scherm)'), () => openPip())] : [];
  }

  const btn = (cls, icon, label, on) => h('button', { class: 'call-b ' + cls, type: 'button', html: icon, title: label, 'aria-label': label, onclick: on });
  // v1.2.3: knoppen in de grote weergave (los venster): dezelfde als in een spraakkanaal; v2.1.2: alleen het icoon, de tekst staat in de tooltip
  const bigBtn = (cls, icon, label, on) => {
    const k = cls.split(' ')[0], look = k === 'no' ? 'glow danger' : k === 'ok' ? 'glow' : 'ghost';
    return h('button', { class: look + ' cb-b vr-ib ' + cls, type: 'button', html: icon, title: label, 'aria-label': label, onclick: on });
  };

  // volledig scherm (v0.31): echt waar het kan; op de telefoon (iPhone) en in het pop-outvenster een nep-volledig-scherm (zie fs.js)
  function enterFs(c, terug) {
    try {
      if (pip.active()) {   // pop-outvenster: de stream vult het hele venster
        const v = card?.querySelector('.call-vid'); if (!v) return;
        c.pipFs = !isFs(v); toggleFs(v);
        const b = v.querySelector('.call-cap > .vr-s-b'), on = isFs(v);
        if (b) { b.innerHTML = on ? IC.shrink : IC.expand; b.title = b.ariaLabel = on ? _t('Volledig scherm sluiten') : _t('Volledig scherm'); }
        return;
      }
      if (!c.fsBox) {
        c.fsBox = h('div', { class: 'call-fsbox' });
        // pb273: klikken op het beeld sluit volledig scherm niet meer (dat ging per ongeluk, bijv. bij klikken om de knoppen terug te halen); sluiten = de knop of Escape
        c.fsBox.append(h('button', { class: 'call-fs-x', type: 'button', html: IC.shrink, title: _t('Volledig scherm sluiten'), 'aria-label': _t('Volledig scherm sluiten'), onclick: () => exitFs(c.fsBox) }));
        document.body.append(c.fsBox);
      }
      if (terug) { herstelFs(c.fsBox); paintCard(); } else toggleFs(c.fsBox);
    } catch {}
  }
  // in/uit fullscreen: de video en de kaart verhuizen mee (v2.3.2: weer uit volledig scherm = weer de stream groot de volgende keer)
  document.addEventListener('fullscreenchange', () => { const c = state.c; if (!c) return; if (c.fsBox && !isFs(c.fsBox)) { c.fsCam = null; c.fsSwap = false; } paintCard(); });
  // v2.3.2: een camera op volledig scherm. Deelt de ander ook zijn scherm, dan staat dat klein in de hoek (klik op de hoek om te wisselen)
  function camFs(c, who) {
    if (pip.active()) return;
    c.fsCam = who; c.fsSwap = !!c.remoteSharing;
    if (c.fsBox && isFs(c.fsBox)) { paintCard(); return; }
    enterFs(c);
  }

  // v1.2.3: kinderen op hun plek zetten zonder de rest te verplaatsen. Een <video> die (ook maar even) uit de pagina gehaald en
  // teruggezet wordt, toont kort een zwart beeld; daarom blijven de kaart en het videovlak staan en wordt alleen de rest vernieuwd.
  function place(p, kids) {
    kids = kids.filter(Boolean);
    const keep = new Set(kids);
    for (const n of [...p.children]) if (!keep.has(n)) n.remove();
    kids.forEach((k, i) => { if (p.children[i] !== k) p.insertBefore(k, p.children[i] || null); });
  }
  // het vlak met de stream van de ander: één per gesprek, wordt nooit opnieuw gemaakt
  function vidBox(c) {
    if (c.vw) return c.vw;
    const vw = c.vw = h('div', { class: 'call-vid', title: _t('Klik voor volledig scherm') });
    vw.onclick = () => { if (vw.classList.contains('mini')) { c.camBig = null; paintCard(); } else enterFs(c); };   // v2.3.2: klein (naast een grote camera): klik = de stream weer groot
    vw.addEventListener('fullscreenchange', () => {   // ook Escape telt
      if (vw._quiet || state.c !== c || !pip.active()) return;
      c.pipFs = isFs(vw);
      vw.title = c.pipFs ? '' : _t('Klik voor volledig scherm');   // pb135: op volledig scherm geen tooltip die blijft staan waar je muis stil staat
      const b = vw.querySelector('.call-cap > .vr-s-b:last-child');
      if (b) { b.innerHTML = c.pipFs ? IC.shrink : IC.expand; b.title = b.ariaLabel = c.pipFs ? _t('Volledig scherm sluiten') : _t('Volledig scherm'); }
    });
    return vw;
  }
  function quietExit(vw) { if (vw && isFs(vw)) { vw._quiet = true; exitFs(vw); vw._quiet = false; } }

  // v2.0.2 pb144: het vak in de chat met degene met wie je belt (app.js zet het bovenin die DM, zie CALLS.refresh)
  const inlineHost = (c) => (c.chatId ? document.querySelector('#main .call-inline[data-call-host="' + CSS.escape(c.chatId) + '"]') : null);
  // v2.0.2 pb144: het balkje onderin de zijbalk (op de telefoon bovenaan): met wie je belt, dempen en ophangen (zie dock.js)
  const dockSub = (c) => ({ calling: _t('Bellen…'), ringing: _t('Gaat over…'), connecting: _t('Verbinden…'), lost: _t('Verbinding herstellen…'), connected: _t('Gesprek'), alone: c.even ? _t('Verbinding herstellen…') : _t('Alleen in het gesprek') }[c.status] || _t('Gesprek'));
  function toggleMute() {
    const c = state.c; if (!c) return;
    c.muted = !c.muted; c.stream?.getAudioTracks().forEach(t => { t.enabled = !c.muted; });
    sfx(c.muted ? 'mute' : 'unmute');   // v2.2.1
    if (c.muted) { c.meSpk = false; }
    paintCard();
  }
  // v2.4.0: een andere microfoon kiezen tijdens het gesprek (pijltje naast de microfoonknop). Met filters wisselt audio-fx.js de microfoon
  // zelf onder het spoor door; zonder filters (of als dat niet lukt) een nieuwe microfoon en die via replaceTrack in de plaats van de oude
  async function micRows(c) {
    const mics = await listMics(), cur = loadFx().device;
    const sel = cur && mics.some(m => m.id === cur) ? cur : (mics.find(m => m.id === 'default') || mics[0])?.id;
    return [{ head: _t('Microfoon') }, ...(mics.length ? mics.map(m => ({ label: m.label, checked: m.id === sel, run: () => switchMic(c, m.id) })) : [{ note: _t('Geen microfoon gevonden.') }])];
  }
  async function switchMic(c, id) {
    const want = id === 'default' ? '' : id;
    if (state.c !== c || want === loadFx().device) return;
    const r = await saveFx({ device: want });
    if (r !== 'restart' || state.c !== c || !c.fx) return X.toast(_t('Je gebruikt nu een andere microfoon.'));
    let fx; try { fx = await openMic(); } catch (e) { return X.toast(e?.name === 'NotReadableError' ? micHelp('busy') : _t('Deze microfoon kon niet worden gestart.')); }
    if (state.c !== c) { fx.stop(); return; }
    const oldT = c.stream?.getAudioTracks()[0], nt = fx.stream.getAudioTracks()[0];
    if (nt) nt.enabled = !c.muted;
    const snd = c.pc?.getSenders().find(s => s.track && s.track === oldT) || c.pc?.getTransceivers?.()[0]?.sender;
    try { await snd?.replaceTrack(nt || null); } catch { fx.stop(); return X.toast(_t('Een andere microfoon kiezen is niet gelukt.')); }
    const old = c.fx; c.fx = fx; c.stream = fx.stream;
    try { old?.stop(); } catch {}
    if (fx.note) X.toast(fx.note);
    clearInterval(c.mTimer); c.mTimer = null; watchSelf(c);
    X.toast(_t('Je gebruikt nu een andere microfoon.'));
  }
  function paintDock(c) {
    if (!c || (c.role === 'callee' && c.status === 'incoming')) { dockSet('call', null); return; }
    const popped = pip.active();
    dockSet('call', { kind: 'call', icon: IC.phone, hangIcon: IC.hang, hangLabel: _t('Ophangen'), title: c.peer.name, sub: (popped ? _t('Los venster · ') : '') + dockSub(c),
      openLabel: popped ? _t('Naar het losse venster') : _t('Naar het gesprek'),
      onOpen: () => { if (pip.active()) { pip.focus(); return; } try { window.focus(); } catch {} X.goDm?.(c.chatId); },
      onHang: () => hangup(), muted: !!c.muted, micIcon: IC.mic, micOffIcon: IC.micOff, onMute: toggleMute,
      here: () => pip.active() || !!inlineHost(c) });
  }

  function paintCard() {
    const c = state.c;
    if (!c) { closeArrowMenu(); card?.remove(); card = null; mini?.remove(); mini = null; dockSet('call', null); return; }
    const inPip = pip.active(), incoming = c.role === 'callee' && c.status === 'incoming';
    // Volledig scherm (v0.24): niet de losse video, maar een eigen vlak waar de kaart (dempen, ophangen…) tijdens fullscreen in verhuist
    const fsOn = !!c.fsBox && isFs(c.fsBox) && !inPip;
    // v2.0.2 pb144: geen schuifkaartje meer. Een inkomende oproep (en volledig scherm) gebruikt nog het kaartje; verder de grote weergave
    // in het losse venster of bovenin de chat met die persoon. Zit je ergens anders, dan alleen het balkje in de zijbalk.
    const ih = !inPip && !incoming && !fsOn ? inlineHost(c) : null;
    const kind = inPip ? 'big' : incoming || fsOn ? 'small' : ih ? 'inline' : 'none', doc = inPip ? pip.doc() : document;
    const big = kind === 'big' || kind === 'inline';
    paintDock(c);
    const acts = h('div', { class: 'call-acts' + (big ? ' vr-acts' : '') });
    // v1.2.3: in de grote weergave dezelfde knoppen als in een spraakkanaal (v2.1.2: alleen icoontjes)
    const B = big ? bigBtn : btn;
    if (incoming) {
      acts.append(B('no', IC.hang, _t('Weigeren'), () => decline()), B('ok', IC.phone, _t('Opnemen'), () => accept()));
    } else {
      const m = B('mute' + (c.muted ? ' on' : ''), c.muted ? IC.micOff : IC.mic, c.muted ? _t('Microfoon aanzetten') : _t('Microfoon dempen'), toggleMute, c.muted ? _t('Microfoon aan') : _t('Dempen'));
      const sh = canShare() && (c.status === 'connected' || c.sharing)   // pb145: ook als je alleen bent kun je het delen stoppen
        ? B('share' + (c.sharing ? ' on' : ''), IC.screen, c.sharing ? _t('Delen stoppen') : _t('Scherm delen'), (e) => (c.sharing ? stopShare() : startShare(e.currentTarget.ownerDocument))) : null;
      const vb = B('vol' + (c.volOpen ? ' on' : ''), IC.speaker, _t('Volume van {0}', c.peer.name), () => { c.volOpen = !c.volOpen; vb.classList.toggle('on', c.volOpen); card?.classList.toggle('show-vol', c.volOpen); }, _t('Volume'));
      // v2.3.1: camera aan/uit (ook als je alleen bent: dan kun je hem uitzetten, of alvast aanzetten voor als de ander terugkomt)
      const cm = canCam() && (c.status === 'connected' || c.alone || c.cam)
        ? B('cam' + (c.cam ? ' on' : ''), c.cam ? CAM_IC.cam : CAM_IC.camOff, c.camBusy ? _t('Camera aanzetten…') : c.cam ? _t('Camera uitzetten') : _t('Camera aanzetten'), () => (c.cam ? stopCam() : startCam()), _t('Camera')) : null;
      // v2.4.0: pijltjes: andere microfoon, camera (en kwaliteit), en tijdens het delen de kwaliteit en een ander venster
      const mA = withArrow(h, m, _t('Microfoon kiezen'), () => micRows(c));
      const cmA = cm && withArrow(h, cm, _t('Camera-instellingen'), camMenuRows);
      const shA = sh && c.sharing && c.screen ? withArrow(h, sh, _t('Stream beheren'), () => shareRows(c)) : sh;
      acts.append(...(sh ? [mA, cmA, shA] : [mA, cmA]).filter(Boolean), vb, ...(kind === 'small' && canPip() ? popBtns() : []), B('no', IC.hang, _t('Ophangen'), () => hangup()));
    }
    // onderbalk op de stream: naam, volume + geluid van de stream, volledig scherm. Zit ook in fullscreen (en verdwijnt daar na 3 seconden, zie fs-idle.js)
    const sOn = !!c.sOn, pfsOn = inPip && !!c.pipFs;
    const scap = () => h('div', { class: 'vr-s-cap call-cap' }, h('span', { class: 'vr-s-n', text: c.peer.name }),
      h('div', { class: 'vr-s-vg', onclick: (e) => e.stopPropagation() },
        h('span', { class: 'vr-s-vs' }, volumeSlider(h, 's:' + c.peer.uid, () => c.svol, { label: _t('Volume van de stream van {0}', c.peer.name), cls: 'vr-s-vol' })),
        h('button', { class: 'vr-s-b' + (sOn ? '' : ' off'), type: 'button', html: sOn ? IC.speaker : IC.speakerOff, 'aria-pressed': !sOn,
          title: _t('Geluid van de stream van {0}{1}', c.peer.name, (sOn ? _t(' uitzetten') : _t(' aanzetten'))), 'aria-label': _t('Geluid van de stream van {0}{1}', c.peer.name, (sOn ? _t(' uitzetten') : _t(' aanzetten'))),
          onclick: (e) => { e.stopPropagation(); c.sOn = !c.sOn; shareAudio(c); paintCard(); } })),
      h('button', { class: 'vr-s-b', type: 'button', html: fsOn || pfsOn ? IC.shrink : IC.expand, title: fsOn || pfsOn ? _t('Volledig scherm sluiten') : _t('Volledig scherm'), 'aria-label': fsOn || pfsOn ? _t('Volledig scherm sluiten') : _t('Volledig scherm'),
        onclick: (e) => { e.stopPropagation(); enterFs(c); } }));
    const vw = vidBox(c);
    // het videovlak gaat naar een ander document (venster <-> pagina) of verdwijnt: dan eerst rustig uit het nep-volledig-scherm
    if (isFs(vw) && (vw.ownerDocument !== doc || !c.remoteSharing)) { const keep = !!c.pipFs; quietExit(vw); c.pipFs = keep; }
    let vwrap = null;
    if (fsOn) {
      // v2.3.2: groot de stream (of een camera), klein in de hoek de camera (of de stream). Klik op de hoek = wisselen, slepen = andere hoek.
      const fcam = fsCamEl(c), hasS = !!c.remoteSharing || !!c.fsHold;   // pb273: fsHold = de stream is even weg (zie setRemoteShare)
      const mainV = hasS ? (c.fsSwap && fcam ? fcam : c.video) : fcam;
      const cornerV = hasS && fcam ? (mainV === fcam ? c.video : fcam) : null;
      c.fsMain = mainV;
      if (mainV && c.fsBox.firstChild !== mainV) c.fsBox.prepend(mainV);
      fillCorner(c.corner || (c.corner = cornerBox(h, () => { c.fsSwap = !c.fsSwap; paintCard(); })), c.fsBox, cornerV);
      for (const n of [...c.fsBox.children]) if (n.tagName === 'VIDEO' && n !== mainV) n.remove();
      if (mainV && mainV.paused) mainV.play().catch(() => {});
      c.fsBox.classList.toggle('cam-main', !!mainV && mainV !== c.video);
      c.fsBox.querySelector(':scope > .call-cap')?.remove(); c.fsBox.querySelector(':scope > .cm')?.remove();
      if (hasS) {
        c.fsBox.append(scap());
        applyModeBadge(c.fsBox, remoteModeOf(c));
        c.fsBox.append(X.musicBadge(c.peer.uid));   // v0.36
      } else {
        applyModeBadge(c.fsBox, '');
        if (mainV) c.fsBox.append(h('div', { class: 'vr-s-cap call-cap' }, h('span', { class: 'vr-s-n', text: c.fsCam === 'me' ? _t('Jij') : c.peer.name }),
          h('button', { class: 'vr-s-b', type: 'button', html: IC.shrink, title: _t('Volledig scherm sluiten'), 'aria-label': _t('Volledig scherm sluiten'), onclick: (e) => { e.stopPropagation(); exitFs(c.fsBox); } })));
      }
      if (!mainV) exitFs(c.fsBox);   // geen stream en de camera is uit: niets meer om te tonen
    } else {
      vwrap = vw;
      if (c.video.parentNode !== vw) vw.prepend(c.video);
      for (const n of [...vw.children]) if (n !== c.video && !n.classList.contains('vr-mode')) n.remove();   // alles behalve de video vernieuwen
      vw.append(scap());
      applyModeBadge(vw, remoteModeOf(c));
      vw.append(X.musicBadge(c.peer.uid));   // v0.36
    }
    mini?.remove(); mini = null;
    if (kind === 'none') { card?.remove(); card = null; return; }   // het gesprek staat dan alleen in het balkje
    const vrow = incoming ? null : volumeSlider(h, c.peer.uid, () => c.vol, { icon: IC.speaker, label: _t('Volume van {0}', c.peer.name) });
    // dezelfde kaart houden zolang het kan (zelfde soort, zelfde document): dan blijft de video staan
    if (!(card && card._kind === kind && card.ownerDocument === doc && (card.isConnected || kind === 'inline'))) {
      card?.remove();
      card = h('div', { role: 'dialog' });
      card._kind = kind;
      if (kind === 'small') dragify(card);
    }
    if (big) {
      // v1.2.3: grote weergave: jullie twee in vakken; deelt de ander zijn scherm, dan staat dat groot in het midden. Zelfde kop en knoppen als een spraakkanaal.
      // v2.0.2 pb144: ook bovenin de chat met die persoon (de helft van de chat, zoals Discord)
      const meName = S.profile?.username || S.me?.displayName || _t('Jij');
      // v2.3.1: staat iemands camera aan, dan staat dat beeld in het vak in plaats van de profielfoto
      // v2.3.2: klik op een camera = groot; het knopje rechtsboven = volledig scherm
      if (c.camBig && !camEl(c, c.camBig)) c.camBig = null;
      const bigWho = c.camBig, bigV = bigWho ? camEl(c, bigWho) : null;
      const camTile = (who) => (who === bigWho ? null : camEl(c, who));
      const tile = (cls, uid, name, sub, avCls, cam, who) => {
        const av = h('div', { class: avCls + (cam ? ' has-cam' : '') }, cam ? null : X.avatar(uid, name, c.remoteSharing || bigV ? 56 : kind === 'inline' ? 84 : 112, true, true));
        if (cam) {
          showCam(av, cam);
          av.title = _t('Klik om groot te maken'); av.onclick = () => { c.camBig = who; paintCard(); };
          if (!inPip) av.append(camFsBtn(h, who === 'me' ? 'jezelf' : c.peer.name, () => camFs(c, who)));
        }
        return h('div', { class: 'cb-tile ' + cls + (cam ? ' cam-on' : '') }, av, h('b', { text: name }), sub);
      };
      // v2.2.1: zoals Discord: wie ophing staat er niet meer bij (komt die terug, dan staat die er weer)
      const peerT = c.alone && !c.even ? null : tile('peer', c.peer.uid, c.peer.name, X.musicBadge(c.peer.uid, 'inl'), 'call-av' + (c.spk ? ' speaking' : ''), camTile('peer'), 'peer');
      // v2.2.1: ook bij jezelf staat wat je luistert
      const meT = tile('me', S.me?.uid, meName + _t(' (jij)'), h('span', { class: 'cb-sub' }, X.musicBadge(S.me?.uid, 'inl'), c.muted ? h('span', { class: 'cb-muted', html: IC.micOff, title: _t('Je microfoon staat uit') }) : null), 'cb-av' + (c.meSpk && !c.muted ? ' speaking' : ''), camTile('me'), 'me');
      const note = c.sharing ? h('small', { class: 'hint cb-note', text: _t('Je deelt je scherm met {0}.', c.peer.name) }) : null;
      card.className = 'call-big panel' + (kind === 'inline' ? ' cb-inline' : '') + (c.remoteSharing || bigV ? ' has-video' : '') + (c.volOpen ? ' show-vol' : '');
      card.setAttribute('aria-label', _t('Gesprek met {0}', c.peer.name)); card.dataset.st = c.status;
      const side = kind === 'big'
        ? h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Terug naar de pagina</span>', IC.pipBack), onclick: backToPage })
        : canPip() && pip.canWin() ? h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Los venster</span>', IC.win), title: _t('Openen in een los venster (bijv. op je 2e scherm)'), onclick: () => openPip() }) : null;
      const top = h('div', { class: 'pop-top cb-top' }, h('div', { class: 'pop-name' }, h('span', { class: 'vr-ic', html: IC.phone }),
        h('div', { class: 'cb-title' }, h('b', { text: c.peer.name }), h('span', { class: 'call-st' }))), side);
      const main = card._main || (card._main = h('div', { class: 'cb-main' }));
      // v2.0.3 pb145: in de chat staat een stream groot links en jullie twee rechts ernaast (anders werd de stream heel klein)
      // v2.3.2: een grote camera staat op de plek van de stream; de stream (als die er is) staat dan klein bij de vakken
      let cbox = null;
      if (bigV) {
        cbox = c.camBox || (c.camBox = h('div', { class: 'cam-big', title: _t('Klik om kleiner te maken') }));
        cbox.onclick = () => { c.camBig = null; paintCard(); };
        showCam(cbox, bigV);
        for (const n of [...cbox.children]) if (n !== bigV) n.remove();
        cbox.append(h('div', { class: 'vr-s-cap call-cap' }, h('span', { class: 'vr-s-n', text: bigWho === 'me' ? _t('{0} (jij)', meName) : c.peer.name }),
          inPip ? null : h('button', { class: 'vr-s-b', type: 'button', html: IC.expand, title: _t('Volledig scherm'), 'aria-label': _t('Volledig scherm'), onclick: (e) => { e.stopPropagation(); camFs(c, bigWho); } })));
      }
      vw.classList.toggle('mini', !!(bigV && c.remoteSharing));
      vw.title = bigV && c.remoteSharing ? _t('Klik om de stream weer groot te tonen') : c.pipFs ? '' : _t('Klik voor volledig scherm');
      const mainEl = bigV ? cbox : c.remoteSharing ? vwrap : null;
      const tilesEl = h('div', { class: 'cb-tiles' }, ...[bigV && c.remoteSharing ? vwrap : null, peerT, meT].filter(Boolean));
      const sideCol = kind === 'inline' && mainEl ? h('div', { class: 'cb-side' }, tilesEl, note) : null;
      place(main, sideCol ? [mainEl, sideCol] : [mainEl, tilesEl, note]);
      place(card, [top, main, vrow, acts]);
      const host_ = kind === 'big' ? host() : ih;
      if (card.parentNode !== host_ || host_.children.length !== 1) host_.replaceChildren(card);
      if (kind === 'big' && c.pipFs && c.remoteSharing && !bigV && vwrap && !isFs(vwrap)) toggleFs(vwrap);   // het volledig scherm blijft staan als de weergave opnieuw getekend wordt
    } else {
      card.className = 'call-card dragable' + (c.remoteSharing ? ' has-video' : '') + (c.volOpen ? ' show-vol' : '') + (card.classList.contains('drag') ? ' drag' : '');
      card.setAttribute('aria-label', _t('Gesprek')); card.dataset.st = c.status;
      place(card, [
        (() => { const cm = c.remoteCam && !c.alone && !fsOn ? camOf(c) : null, av = h('div', { class: 'call-av' + (c.spk ? ' speaking' : '') + (cm ? ' has-cam' : '') }, cm ? null : X.avatar(c.peer.uid, c.peer.name, 64, true, true)); if (cm) showCam(av, cm); return av; })(),   // v2.3.1: camera van de ander
        h('div', { class: 'call-tx' }, h('div', { class: 'call-nm' }, h('b', { text: c.peer.name }), X.musicBadge(c.peer.uid, 'inl')), h('span', { class: 'call-st' })),
        acts, vrow, vwrap]);
      const parent = fsOn ? c.fsBox : document.body;
      if (card.parentNode !== parent) parent.append(card);
      placeCard(card);
    }
    setStatus(c.status);
    if (c.remoteSharing && c.video.paused) c.video.play().catch(() => {});   // een video die verhuist (kaart <-> fullscreen <-> venster) kan stilvallen
  }

  /* ---------- opruimen ---------- */
  function cleanup() {
    const c = state.c; state.c = null;
    stopTone(); clearTimeout(ringTimer);
    if (c && (c.t0 || c.alone) && (c.status === 'connected' || c.status === 'alone' || c.status === 'lost')) sfx('leave');   // v2.2.1: jij hangt op, of het gesprek is voorbij
    if (c) {
      clearInterval(c.tick); clearTimeout(c.fsHoldT); clearTimeout(c.evenT); balkWeg(); clearTimeout(c.lostT); clearTimeout(c.rT); clearInterval(c.pollT); clearTimeout(c.aloneT); clearTimeout(c.rjT); stopSpeaking(c);
      try { c.ac?.close(); } catch {} c.ac = null;
      c.unsub?.();
      try { c.fx ? c.fx.stop() : c.stream?.getTracks().forEach(t => t.stop()); } catch {}
      try { c.screen?.getTracks().forEach(t => t.stop()); } catch {}
      try { c.cam?.getTracks().forEach(t => { t.onended = null; t.stop(); }); c.cam = null; } catch {}   // v2.3.1
      try { for (const v of [c.cvideo, c.myv]) if (v) { v.srcObject = null; v.remove(); } } catch {}
      try { c.pc?.close(); } catch {}
      try { exitFs(c.fsBox); quietExit(c.vw); c.vw?.remove(); c.video.srcObject = null; c.fsBox?.remove(); c.fsBox = null; } catch {}
      try { c.vol?.destroy(); c.audio.srcObject = null; c.audio.remove(); } catch {}
      try { c.svol?.destroy(); if (c.saudio) { c.saudio.srcObject = null; c.saudio.remove(); } } catch {}
      try { c.wake?.release?.(); } catch {}
    }
    closePip();
    card?.remove(); card = null; mini?.remove(); mini = null; dockSet('call', null);
  }
  // een gesprek dat al is afgebroken terwijl er nog iets aan het opstarten was: microfoon en verbinding alsnog vrijgeven
  function drop(c) {
    try { c.fx ? c.fx.stop() : c.stream?.getTracks().forEach(t => t.stop()); } catch {}
    try { c.pc?.close(); } catch {}
    try { c.audio.remove(); } catch {}
  }
  // beëindigt het gesprek lokaal (met een korte melding) zonder iets naar de ander te sturen
  function over(c, msg) { if (c.role === 'caller') end(msg); else finish(msg); }
  function finish(msg) {
    const had = !!state.c; cleanup(); if (had && msg) X.toast(msg);
    if (wait && !state.c) { const w = wait; waitClose(); ring(w.id, w.d); }   // pb272: belde er iemand terwijl je in gesprek was: die gaat nu gewoon over
  }

  /* ---------- bellen (beller) ---------- */
  async function startCall(peerUid, peerName, chatId) {
    if (!state.enabled) return X.toast(_t('Bellen staat op dit moment uit.'));
    if (!X.tierAtLeast('prime')) return X.askUpgrade('prime', _t('Bellen'));
    if (state.c) return X.toast(_t('Je zit al in een gesprek.'));
    if (X.inVoice?.()) return X.toast(_t('Verlaat eerst het spraakkanaal waar je in zit.'));
    if (!window.RTCPeerConnection) return X.toast(_t('Deze browser kan niet bellen.'));
    const me = S.me.uid;
    const c = state.c = { role: 'caller', id: me, peer: { uid: peerUid, name: peerName }, chatId, status: 'calling', muted: false, audio: h('audio', { autoplay: true, playsinline: true }), video: h('video', { autoplay: true, playsinline: true, muted: true }), relay: false };
    document.body.append(c.audio);
    audioCtx(c);   // v2.2.1: nu je klikt (zie audioCtx)
    paintCard();
    try {
      const icep = iceServers('');   // pb74: TURN-gegevens en microfoon tegelijk (was na elkaar)
      icep.catch(() => {});
      c.stream = await mic(c);
      if (state.c !== c) return drop(c);
      const ice = await icep; c.relay = ice.relay;
      if (state.c !== c) return drop(c);
      const pc = makePc(c, ice.list);
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc, c.relay);
      if (state.c !== c) return drop(c);
      const offer = { type: pc.localDescription.type, sdp: pc.localDescription.sdp };
      c.k = ufragOf(offer.sdp);
      await setDoc(doc(db, 'calls', me), Object.assign({
        caller: me, callee: peerUid, callerName: String(S.profile?.username || S.me.displayName || _t('Iemand')).slice(0, 20),
        chatId, status: 'ringing', createdAt: serverTimestamp(), offer
      }, BACKEND === 'pocketbase' ? { ice: null } : {}));   // pb74: herstelgegevens van een vorig gesprek weg (Firestore kent dit veld niet)
      if (state.c !== c) { deleteDoc(doc(db, 'calls', me)).catch(() => {}); return; }
      setStatus('ringing'); startTone('out');
      X.pushPing({ type: 'call', callId: me });   // gesloten app? dan gaat het toestel van de ander toch over
      ringTimer = setTimeout(() => { if (state.c === c && c.status === 'ringing') { hangup(_t('Geen gehoor.')); } }, RING_MS);
      c.unsub = onSnapshot(doc(db, 'calls', me), async s => {
        if (state.c !== c) return;
        const d = s.data(); if (!d) return;
        if (d.status === 'accepted' && d.answer && !c.answered) {
          c.answered = true; stopTone(); clearTimeout(ringTimer); setStatus('connecting');
          try { await c.pc.setRemoteDescription(d.answer); } catch (e) { hangup(_t('Verbinden mislukt: {0}', (e.message || e))); }
        } else if (d.status === 'accepted' && c.answered) onDoc(c, d);   // pb135: ook ophangen/terugkomen van de ander
        else if (d.status === 'declined') end(_t('{0} heeft de oproep geweigerd.', peerName));
        else if (d.status === 'busy') end(_t('{0} is bezet of wil niet gestoord worden.', peerName));
        else if (d.status === 'ended') end(_t('Het gesprek is beëindigd.'));
      }, () => {});
    } catch (e) {
      const denied = String(e?.code || '').includes('permission-denied');
      finish(denied ? _t('Bellen is niet gelukt. Je bent geen Prime-lid meer, of jullie zijn geen vrienden meer (of een van jullie heeft de ander geblokkeerd).') : (e && e.message) || _t('Bellen is niet gelukt.'));
      if (denied) cleanup();
    }
  }

  // de beller sluit af: document wissen (de ander ziet dat het weg is), dan lokaal opruimen
  function end(msg) { const c = state.c; if (c && c.role === 'caller') deleteDoc(doc(db, 'calls', c.id)).catch(() => {}); finish(msg); }

  async function hangup(msg) {
    const c = state.c; if (!c) return;
    // pb135: een gesprek dat liep: de ander blijft erin (en jij kunt binnen 5 minuten terugkomen). Was je alleen, dan stopt het gesprek.
    if (PB && (c.t0 || c.alone || c.rejoining) && c.status !== 'incoming') {
      pbCall('/api/call-leave', { id: c.id }).catch(() => {});
      return finish(msg || (c.alone ? _t('Gesprek beëindigd.') : _t('Je hebt opgehangen. {0} blijft nog even in het gesprek; je kunt binnen 5 minuten terugkomen via Deelnemen in de chat.', c.peer.name)));
    }
    if (c.role === 'caller') return end(msg || (c.status === 'connected' ? _t('Gesprek beëindigd.') : ''));
    if (c.status === 'incoming') return decline();
    updateDoc(doc(db, 'calls', c.id), { status: 'ended' }).catch(() => {});
    finish(msg || _t('Gesprek beëindigd.'));
  }

  /* ---------- opnemen (ontvanger) ---------- */
  function ring(id, d) {
    // pb135: je zat alleen in een gesprek met deze persoon, en die belt opnieuw: dat oude gesprek is voorbij
    if (state.c && state.c.alone && (state.c.id === id || state.c.peer.uid === d.caller)) finish();
    if (X.isDnd() || X.isBlocked(d.caller)) { updateDoc(doc(db, 'calls', id), { status: 'busy' }).catch(() => {}); return; }
    // pb272: zit je al in een gesprek, dan kan iemand anders je toch bellen (wisselgesprek: weigeren, of ophangen en opnemen)
    if (state.c && state.c.status !== 'incoming' && state.c.id !== id && state.c.peer.uid !== d.caller && (!wait || wait.id === id)) return waitRing(id, d);
    if (state.c) { updateDoc(doc(db, 'calls', id), { status: 'busy' }).catch(() => {}); return; }
    const c = state.c = { role: 'callee', id, peer: { uid: d.caller, name: d.callerName || _t('Iemand') }, chatId: d.chatId, offer: d.offer, status: 'incoming', muted: false, audio: h('audio', { autoplay: true, playsinline: true }), video: h('video', { autoplay: true, playsinline: true, muted: true }), relay: false };
    document.body.append(c.audio);
    c.k = ufragOf(d.offer && d.offer.sdp);
    c.icep = iceServers(id); c.icep.catch(() => {});   // pb74: TURN-gegevens alvast ophalen terwijl het overgaat (scheelt wachten na het opnemen)
    paintCard(); startTone('in');
    ringTimer = setTimeout(() => { if (state.c === c && c.status === 'incoming') finish(); }, RING_MS);
    c.unsub = onSnapshot(doc(db, 'calls', id), s => {   // de beller stopt, of iemand anders (ander toestel van jou) neemt op
      if (state.c !== c) return;
      const x = s.data();
      if (!x) return finish(c.status === 'incoming' ? _t('Gemiste oproep van {0}.', c.peer.name) : _t('Het gesprek is beëindigd.'));
      if (c.status === 'incoming' && x.status !== 'ringing' && !c.accepting) return finish();
      if (x.status === 'ended') return finish(_t('Het gesprek is beëindigd.'));
      if (x.status === 'ringing' && c.alone) return finish();   // pb135: de beller belt opnieuw (dat gaat via ring)
      if (x.status === 'accepted' && (c.pc || c.alone) && c.status !== 'incoming') onDoc(c, x);   // pb135: ook ophangen/terugkomen van de ander
    }, () => {});
  }

  async function accept() {
    const c = state.c; if (!c || c.role !== 'callee' || c.status !== 'incoming' || c.accepting) return;
    c.accepting = true; stopTone(); clearTimeout(ringTimer); audioCtx(c); setStatus('connecting'); paintCard();   // v2.2.1: audioCtx nu je klikt
    try {
      const icep = c.icep || iceServers(c.id);
      c.stream = await mic(c);
      if (state.c !== c) return drop(c);
      const ice = await icep; c.relay = ice.relay;
      if (state.c !== c) return drop(c);
      const pc = makePc(c, ice.list);
      await pc.setRemoteDescription(c.offer);
      asAnswerer(c, pc);
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc, c.relay);
      if (state.c !== c) return drop(c);
      await updateDoc(doc(db, 'calls', c.id), { status: 'accepted', answer: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
      c.audio.play().catch(() => {});
      try { navigator.wakeLock?.request('screen').then(w => { c.wake = w; }).catch(() => {}); } catch {}
    } catch (e) {
      const denied = String(e?.code || '').includes('permission-denied');
      if (denied) updateDoc(doc(db, 'calls', c.id), { status: 'ended' }).catch(() => {});
      finish(denied ? _t('Deze oproep is al beantwoord of gestopt.') : (e && e.message) || _t('Opnemen is niet gelukt.'));
      if (!denied) updateDoc(doc(db, 'calls', c.id), { status: 'declined' }).catch(() => {});
    }
  }
  function decline() {
    const c = state.c; if (!c) return;
    updateDoc(doc(db, 'calls', c.id), { status: 'declined' }).catch(() => {});
    finish();
  }

  /* ---------- pb272: wisselgesprek ----------
     Belt iemand terwijl je al in een gesprek zit, dan zie je een kaartje (met een zacht piepje): Weigeren, of Ophangen en opnemen.
     Stopt je gesprek terwijl het nog overgaat, dan gaat de oproep gewoon over. */
  let wait = null;
  function waitBeep(w) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = w.ctx = new AC(); ctx.resume?.().catch(() => {});
      const beep = () => { const t = ctx.currentTime;
        for (const d of [0, .22]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
          g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.07, t + d + .02); g.gain.linearRampToValueAtTime(0, t + d + .14); o.start(t + d); o.stop(t + d + .16); } };
      beep(); w.beepT = setInterval(beep, 4000);
    } catch {}
  }
  function waitRing(id, d) {
    if (wait) return;
    const name = d.callerName || _t('Iemand');
    const w = wait = { id, d };
    w.el = h('div', { class: 'call-card call-wait', role: 'dialog', 'aria-label': _t('{0} belt je', name), 'data-st': 'incoming' },
      h('div', { class: 'call-av' }, X.avatar(d.caller, name, 44, true, true)),
      h('div', { class: 'call-tx' }, h('b', { text: _t('{0} belt je', name) }), h('span', { class: 'call-st', text: _t('Je zit nu in een ander gesprek') })),
      h('div', { class: 'call-acts' }, btn('no', IC.hang, _t('Weigeren'), waitDecline), btn('ok', IC.phone, _t('Ophangen en opnemen'), waitAccept)));
    document.body.append(w.el);
    waitBeep(w);
    w.t = setTimeout(() => { if (wait === w) waitClose(); }, RING_MS);
    w.unsub = onSnapshot(doc(db, 'calls', id), s => {   // de beller stopt, of je neemt op een ander apparaat op
      if (wait !== w) return;
      const x = s.data();
      if (!x || x.status !== 'ringing') { waitClose(); if (!x) X.toast(_t('Gemiste oproep van {0}.', name)); }
    }, () => {});
  }
  function waitClose() {
    const w = wait; if (!w) return; wait = null;
    w.unsub?.(); clearTimeout(w.t); clearInterval(w.beepT); try { w.ctx?.close(); } catch {}
    w.el?.remove();
  }
  function waitDecline() {
    const w = wait; if (!w) return;
    updateDoc(doc(db, 'calls', w.id), { status: 'declined' }).catch(() => {});
    waitClose();
  }
  async function waitAccept() {
    const w = wait; if (!w) return;
    waitClose();
    const old = state.c;
    if (old) await hangup(_t('Je hebt opgehangen bij {0} en neemt op.', old.peer.name));
    if (state.c) return;
    ring(w.id, w.d);
    if (state.c && state.c.id === w.id) accept();
  }

  /* ---------- luisteren naar inkomende oproepen ---------- */
  // 1 luisteraar op "oproepen aan mij die nu overgaan": zolang niemand belt kost dit vrijwel niets
  function startListen() {
    if (state.unsubIn || !S.me || !state.enabled) return;
    state.unsubIn = onSnapshot(query(collection(db, 'calls'), where('callee', '==', S.me.uid), where('status', '==', 'ringing')), snap => {
      for (const ch of snap.docChanges()) {
        if (ch.type === 'removed') continue;
        const d = ch.doc.data(), at = d.createdAt?.toMillis?.() || 0;
        if (!at || Math.abs(Date.now() - at) > STALE_MS) continue;
        if (state.c && state.c.id === ch.doc.id && !state.c.alone) continue;
        ring(ch.doc.id, d);
      }
    }, () => {});
  }
  function stopListen() { state.unsubIn?.(); state.unsubIn = null; }

  /* ---------- knop in de DM-kop ---------- */
  const buttons = new Set();
  function button(peerUid, peerName, chatId) {
    const b = h('button', {
      class: 'icon-btn call-btn', type: 'button', html: IC.phone, title: _t('Bellen'), 'aria-label': _t('Bellen'),
      onclick: async () => {   // pb135: kun je nog terug in een gesprek met deze persoon, dan kom je terug
        if (!state.c && PB) { const id = await joinableWith(peerUid); if (id) return rejoin(id, peerName); }
        startCall(peerUid, peerName, chatId);
      }
    });
    b.hidden = !state.enabled; buttons.add(b);
    if (state.enabled && X.tierAtLeast('prime')) setTimeout(() => { iceServers('').catch(() => {}); }, 1500);   // pb74: TURN-gegevens alvast klaarzetten (hooguit eens per 20 min een aanvraag)
    for (const x of buttons) if (!x.isConnected && x !== b) buttons.delete(x);
    return b;
  }

  return {
    button,
    startCall,
    // v2.0.2 pb144: de pagina is gewisseld (bijv. naar de chat met degene met wie je belt): de gespreksweergave opnieuw plaatsen
    refresh() { if (state.c) paintCard(); },
    start() { state.started = true; startListen(); },
    stop() { state.started = false; stopListen(); waitClose(); if (state.c) { try { hangup(); } catch { cleanup(); } } cleanup(); },
    // noodschakelaar (config/features.calls)
    setEnabled(on) {
      on = on !== false; if (on === state.enabled) return; state.enabled = on;
      for (const b of buttons) b.hidden = !on;
      if (!on) { stopListen(); if (state.c) hangup(_t('Bellen is door de beheerder uitgezet.')); }
      else if (state.started) startListen();
    },
    inCall: () => !!state.c,
    rejoin,   // pb135: Deelnemen in de chat
    bewaar, herstel, kanTerug,   // herladen tijdens het gesprek
    inCallId: () => (state.c ? state.c.id : ''),
    // Sparks stap 4: zit je nu echt in een gesprek? (alleen als het verbonden is; de ander zit er dan ook)
    activity: () => (state.c && state.c.status === 'connected' ? { others: 1, muted: !!state.c.muted, deaf: false } : null)
  };
}
