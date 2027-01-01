import { _t, _ta, lang } from './i18n.js?v=1.0.127';
/* Infinitum: muziekstatus via de desktopapp (Spotify en Apple Music, Windows en Mac). pb62.
   Voorlopig is dit de ENIGE bron. Last.fm, Discord (Lanyard) en ListenBrainz zijn verwijderd.
   Hoe het werkt:
   - De Infinitum-desktopapp leest zelf uit wat Spotify of Apple Music speelt (nummer, pauze, positie) en meldt dat aan deze pagina.
   - Verandert dat, dan zet de app het in je eigen profiel: users/{uid}.activity = { k:'music', t, a, i, at, d, p, pl }.
     Anderen lezen dat mee met het profiel dat de app al volgt (vrienden en serverleden). Houdt de muziek op, dan wordt het veld gewist;
     een veld ouder dan STALE telt bij kijkers niet meer mee.
   - Je keuzes staan alleen bij jezelf: settings/{uid}.lastfm = { src: 'desktop', show, prompt } (de naam van het veld is blijven staan).
   - users/{uid}.music = { n, ms, at, lk }: aantal nummers en luistertijd die Infinitum registreerde; vanaf 1 nummer krijg je de muziekbadge.
     v1.1: een nummer telt pas mee (n, lk) als je er minstens de helft van hebt geluisterd (echte luistertijd, zonder pauze). De luistertijd (ms) loopt wel gewoon door.
   pb147: Spotify via de server (ook als Infinitum dicht is, bijv. luisteren op je telefoon). Je maakt zelf een Spotify-app op developer.spotify.com en geeft
     Infinitum het Client ID; de server (lib/spotify147.js) kijkt elke minuut bij Spotify en zet activity met src:'sp' en bg:true. Die status is van de server:
     deze pagina haalt hem nooit weg (clear). Wie meekijkt (profiel open, of het nummer is volgens de berekening afgelopen) vraagt de server meteen te kijken
     ("poke", hooguit 1x per 10 s per persoon). Is de persoon offline (Infinitum dicht), dan staat er bij zijn nummer dat het ongeveer klopt. */
import { ZM, zp, zvw, zvh, zrect, zsrect } from './zoom.js?v=1.2.21';   // v1.2.3: GUI-schaal

const BEAT = 150000;         // zelfde nummer nog steeds aan het afspelen: elke 2,5 min het tijdstip verversen
const STALE = 330000;        // geen verversing in 5,5 min -> bij anderen weg
const ART_OK = /^https:\/\/(?:lastfm\.freetls\.fastly\.net|is\d-ssl\.mzstatic\.com|(?:e-)?cdns?-images\.dzcdn\.net|i\.scdn\.co|i\.ytimg\.com\/vi|cdn\.discordapp\.com\/app-assets)\/[^\s"'()<>]{1,260}$/;   // hoezen die we willen tonen (de desktopapp levert die van Apple/iTunes)
const WATCH_EVERY = 20000;   // elke 20 s: Onzichtbaar controleren en het tijdstip verversen
const PAUSE_MAX = 900000;    // pauze langer dan 15 min = status weg
const SEEK_TOL = 3000;       // zoveel afwijking van de verwachte positie = er is gesprongen (dan meteen bijwerken)
const SEEK_FIJN = 700;       // staat dezelfde status er al 10 s, dan werken we ook kleine afwijkingen bij (anders bleef de songtekst bij anderen het hele nummer scheef)
const DM_WAIT = 12000;       // pb62: de desktopapp moet binnen zoveel ms iets laten weten, anders melden we dat (op de Mac 20 s: macOS wacht op toestemming)
const PAUSE = '\u23F8\uFE0E';
// v1.1: de Infinitum-extensie (Chrome/Edge/Brave) en de handleiding op de site
const EXT_URL = 'https://github.com/infinitum-chat/infinitum-chat.github.io/releases/download/Extensie/Infinitum-extensie.zip';
const helpExt = () => (lang() === 'en' ? '/en/guide.html' : '/handleiding.html') + '#extensie';

const clTxt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const ART_RE = /^https:\/\/(?:lastfm\.freetls\.fastly\.net|is\d-ssl\.mzstatic\.com|(?:e-)?cdns?-images\.dzcdn\.net|i\.scdn\.co|i\.ytimg\.com\/vi|cdn\.discordapp\.com\/app-assets)\/[^\s"'()<>]{1,260}$/;
// pb66/67: directe link naar de YouTube-video (door de extensie doorgegeven). Alleen dit adres, zelfde controle als in firestore.rules.
const LINK_RE = /^https:\/\/(?:www|music)\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/;   // alleen echte YouTube-links (Spotify en Apple Music geven geen betrouwbare link)
const okLink = (u) => typeof u === 'string' && u.length <= 300 && LINK_RE.test(u);
const okArtUrl = (u) => typeof u === 'string' && u.length <= 300 && ART_RE.test(u);
const NOTE = '\u266A';
// desktop 1.1.19: DJ-apps (de desktopapp leest Serato DJ en rekordbox uit). activity krijgt dan dj ('serato' | 'rekordbox') en eventueel
// nt/na = het volgende nummer (op het andere deck), nm = true als je er nu naartoe mixt (beide nummers lopen).
const DJN = _ta({ serato: 'Serato DJ', rekordbox: 'rekordbox' }, 'serato');
const DJ_IC = '\u{1F3A7}\uFE0E';
const DJ_WHY = 'Een schatting: de DJ-app zegt niet waar je crossfader staat. Mixt naar = er lopen twee nummers tegelijk; volgende = het nummer staat klaar op het andere deck.';
const MUSIC_GAP = 300000;    // tussen twee metingen hooguit 5 min = nog dezelfde luistersessie (zelfde waarde in worker.js)
const COUNT_AT = 0.5;        // v1.1: een nummer telt pas mee (badge, quests) als je er minstens de helft van hebt geluisterd
const COUNT_FALLBACK = 60000;   // geeft de bron geen duur door, dan telt een nummer na 1 min echt luisteren
const LISTEN_CAP = 30000;    // per meting hooguit 30 s luistertijd bijtellen (de app meldt minstens elke 20 s)
const MUSIC_FLUSH = 60000;   // bij stoppen: hooguit zoveel luistertijd nog bijtellen

// pb61: positie in het nummer nu, uit wat er in het profiel staat (p op tijdstip at; bij pauze staat de balk stil)
function posNow(a, t) { const d = Number(a && a.d) || 0; if (!(d > 0)) return 0; return Math.min(d, Math.max(0, (Number(a.p) || 0) + (a.pl === false ? 0 : Math.max(0, t - (Number(a.at) || 0))))); }

/* Browserextensie (Chrome/Edge): leest wat Spotify of Apple Music in de browser speelt (open.spotify.com, music.apple.com) en geeft dat aan deze pagina.
   Zelfde berichten als de desktopapp: { type: 'state', media } en { type: 'error', reason }. Alleen op dezelfde pagina (postMessage), niets gaat via een server. */
const EXT = (() => {
  const subs = []; let on = false;
  const handler = (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.infinitumExt !== 'to-page' || !d.msg || typeof d.msg !== 'object') return;
    subs.forEach((cb) => { try { cb(d.msg); } catch { /* de site had een fout */ } });
  };
  const toBridge = (cmd) => window.postMessage({ infinitumExt: 'to-bridge', cmd }, location.origin);
  return {
    supported: true,
    start() { if (!on) { on = true; window.addEventListener('message', handler); } toBridge('start'); },
    stop() { toBridge('stop'); },
    onMessage(cb) { subs.push(cb); }
  };
})();
const extPresent = () => { try { return document.documentElement.dataset.infinitumExt === '1'; } catch { return false; } };

export function createLastfm(X) {
  const { h, S, PROF, db, doc, updateDoc, deleteField, runTransaction, auth, toast, fbErr, openDialog, closeDialog, dlg } = X;
  const spCall = (body) => (X.pbCall ? X.pbCall('/api/spotify', body) : Promise.reject(new Error(_t('Geen server.'))));   // pb147
  const SP = { loaded: false, linked: false, clientId: '', err: '', pending: false, off: false };
  const st = { miss: 0, last: null, state: 'off', msg: '', now: null, warned: false, settingsReady: false, promptTimer: 0, promptTries: 0,
    quietTimer: 0, raw: null, dm: null, dmMedia: null, dmSub: false, dmWait: null, dmTimer: 0, dmGuard: 0, pausedAt: 0 };
  const cfg = () => X.CFG.lastfm;
  const DM = () => (window.infinitumDesktop && window.infinitumDesktop.media) || (extPresent() ? EXT : null);   // de desktopapp (Windows/Mac) leest Spotify en Apple Music zelf uit; in de browser doet de Infinitum-extensie dat voor open.spotify.com en music.apple.com
  /* De klok van de server. Elk apparaat loopt een beetje anders; rekende ieder met zijn eigen klok, dan stond de songtekst op het ene apparaat goed en
     op het andere te vroeg of te laat. We vragen de tijd een paar keer en houden het snelste antwoord aan (dat klopt het best). */
  const KLOK = { v: 0, at: 0, bezig: false };
  const nu = () => Date.now() - KLOK.v;
  async function klok() {
    if (KLOK.bezig || !X.pbCall || !S.me || Date.now() - KLOK.at < 60000) return;
    KLOK.bezig = true; KLOK.at = Date.now(); let best = null;
    try {
      for (let i = 0; i < 4; i++) {
        const w0 = Date.now(), t0 = performance.now(), r = await X.pbCall('/api/quiz', { action: 'hallo' }), rtt = performance.now() - t0, s = Number(r && r.now);
        if (!(s > 1e12)) break;
        if (Math.abs(Date.now() - w0 - rtt) < 50 && (!best || rtt < best.rtt)) best = { rtt, v: Math.round(w0 + rtt / 2 - s) };
        await new Promise((k) => setTimeout(k, 400));
      }
    } catch { /* geen verbinding: dan zoals het was */ }
    if (best && best.rtt < 3000) KLOK.v = best.v;
    KLOK.bezig = false;
  }
  setInterval(() => { if (S.me && !document.hidden && Date.now() - KLOK.at > 1200000) klok(); }, 30000);   // ook na slaapstand opnieuw
  /* De plek in het nummer bijstellen. Een meting komt altijd iets te laat aan of is afgerond, dus hij loopt achter en nooit voor: de verste van de laatste
     metingen klopt het best. Twee keer duidelijk lager = echt terug (gehaperd of een stukje terug), een grote sprong geldt meteen. */
  function gelijk(md) {
    if (!md || md.playing === false || !(Number(md.dur) > 0) || DJN[md.app]) { st.gl = null; return md; }
    const k = [md.app, md.title, md.artist, md.dur].join('|'), ts = Number(md.ts) || Date.now(), o = (Number(md.pos) || 0) - ts;
    if (!st.gl || st.gl.k !== k) st.gl = { k, l: [], laag: null, n: 0 };
    const g = st.gl; g.n++; g.at = Date.now();
    if (g.l.length) {
      const top = Math.max(...g.l);
      if (o > top + 1500 || o < top - 3000) { g.l = []; g.laag = null; g.n = 1; }
      else if (o < top - 600) { if (g.laag !== null) { g.l = [g.laag]; g.laag = null; g.n = 1; } else { g.laag = o; g.n = Math.min(g.n, 4); } }
      else g.laag = null;
    }
    g.l.push(o); if (g.l.length > 8) g.l.shift();
    if (Number(md.pos) % 1000) g.fijn = true;   // geeft de app alleen hele seconden door, dan ligt het echte punt iets verder
    const top = Math.max(...g.l), bij = g.fijn ? 0 : Math.max(0, Math.min(250, (Math.min(...g.l) + 1000 - top) / 2));
    return Object.assign({}, md, { ts, pos: Math.max(0, Math.min(Number(md.dur), top + bij + ts)) });
  }
  // de desktopapp meldt zelf alleen grote sprongen: daarom vragen we de plek zelf opnieuw. Aan het begin van een nummer snel achter elkaar, daarna af en toe,
  // en vaker als je eigen songtekst openstaat. (start() terwijl hij al loopt = meteen de stand van nu doorgeven)
  function meetTick() {
    const d = DM(), g = st.gl, u = S.me && S.me.uid;
    if (!u || !g || !d || d === EXT || !d.supported || !enabled() || st.state !== 'playing' || !st.raw || !st.raw.pl) return;
    const zie = (w) => !!w && [...w.querySelectorAll('.mp-now[data-uid]')].some((el) => el.dataset.uid === u);
    let open = zie(document) || !!document.querySelector('.mp2[data-mpu="' + CSS.escape(u) + '"]'); try { open = open || zie(X.pipWin?.()?.document); } catch { /* geen zwevend venster */ }
    // wisselende tussenpozen: sommige apps geven alleen hele seconden door, en dan moet niet elke meting op hetzelfde punt van de seconde vallen
    if (Date.now() - g.at >= (g.n < 6 ? (g.n % 2 ? 900 : 2800) : open ? 7000 + g.n % 3 * 1500 : 60000)) { g.at = Date.now(); d.start(); }
  }
  const viaExt = () => !window.infinitumDesktop && extPresent();
  const linked = () => cfg().src === 'desktop';
  const enabled = () => !!(S.me && linked() && cfg().show);

  /* ---------- eigen status publiceren ---------- */
  const meRef = () => doc(db, 'users', S.me.uid);
  // luisterstatistiek (muziekbadge): n = nummers, ms = luistertijd, at = tot wanneer geteld is, lk = laatste nummer. Zelfde rekenwijze als bumpMusic in worker.js
  // en binnen wat firestore.rules toestaan (er kan nooit meer tijd bij dan er echt voorbij is gegaan). `stop`: de muziek is net gestopt.
  // v1.1: `inc` = dit nummer is voor minstens de helft beluisterd en telt nu mee (n + 1, lk = dit nummer). Zonder `inc` loopt alleen de luistertijd door.
  function bump(m, key, now, stop, inc) {
    const o = m && typeof m === 'object' ? m : {};
    const n = Math.floor(Number(o.n)) || 0, ms = Math.floor(Number(o.ms)) || 0, at = Math.floor(Number(o.at)) || 0, lk = String(o.lk || '');
    if (at > now) now = at;   // pb225: een ander apparaat (of de server) loopt iets voor: dan niet terug in de tijd, anders weigert de server de hele muziekstatus
    const gap = now - at;
    const cont = at > 0 && gap >= 0 && gap <= MUSIC_GAP;
    if (stop) return cont ? { n, ms: ms + Math.min(gap, MUSIC_FLUSH), at: now, lk } : { n, ms, at, lk };
    const add = !!inc && (!cont || lk !== key);
    return { n: n + (add ? 1 : 0), ms: ms + (cont ? Math.min(gap, MUSIC_GAP) : 0), at: now, lk: add ? key : lk };
  }
  async function publish(j, force) {
    const a = { k: 'music', t: String(j.title).slice(0, 120), a: String(j.artist).slice(0, 120), at: nu() };
    if (j.art && ART_OK.test(j.art)) a.i = j.art;
    if (j.u && okLink(j.u) && !st.noU) a.u = j.u;   // pb66: direct naar het nummer
    if (cfg().bg) a.bg = true;   // v0.36: ook tonen als ik offline ben
    // pb61 (Desktopapp): duur (d), positie op tijdstip `at` (p) en pauze (pl: false). Anderen rekenen de balk zelf door.
    if (j.d > 0) { a.d = Math.floor(j.d); a.p = Math.min(a.d, Math.max(0, Math.floor((j.p || 0) + (j.pl === false ? 0 : Math.max(0, Date.now() - (j.ts || Date.now())))))); }
    if (j.pl === false) a.pl = false;
    if (j.dj && !st.noDj) { a.dj = j.dj; if (j.nt) { a.nt = j.nt; a.na = j.na; if (j.nm) a.nm = true; } }   // 1.1.19: DJ-app, en het volgende nummer
    const mine = S.profile?.activity, ref = st.last || mine;
    const same = ref && ref.t === a.t && ref.a === a.a && (ref.i || '') === (a.i || '') && !!ref.bg === !!a.bg
      && (ref.u || '') === (a.u || '') && (ref.pl === false) === (a.pl === false) && (Number(ref.d) || 0) === (a.d || 0) && Math.abs(posNow(ref, a.at) - (a.d ? a.p : 0)) <= (nu() - (ref.at || 0) > 10000 ? SEEK_FIJN : SEEK_TOL)
      && (ref.dj || '') === (a.dj || '') && (ref.nt || '') === (a.nt || '') && (ref.na || '') === (a.na || '') && !!ref.nm === !!a.nm;   // v0.36: komt de hoes later binnen, dan meteen bijwerken
    const gone = !mine || mine.k !== 'music';   // pb225: iets (een ander apparaat) heeft je status gewist: meteen terugzetten
    if (same && !force && !gone && nu() - (ref.at || 0) < BEAT) return;   // niets nieuws (ook als een ander apparaat/tabblad/de Worker het al deed)
    st.last = a;
    try {
      // in een transactie: de Worker (achtergrond) en andere apparaten schrijven dezelfde statistiek, zo tellen we nooit dubbel
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(meRef()), m0 = snap.exists() ? snap.data().music : null, key = a.t + '|' + a.a, upd = { activity: a };
        if (a.pl === false) { if (!(ref && ref.pl === false) && m0 && typeof m0 === 'object') upd.music = bump(m0, '', a.at, true); }   // pauze: de luistertijd tot nu bijtellen, daarna telt de pauze niet mee
        else if (ref && ref.pl === false && m0 && typeof m0 === 'object' && String(m0.lk || '') === key) upd.music = { n: Math.floor(Number(m0.n)) || 0, ms: Math.floor(Number(m0.ms)) || 0, at: a.at, lk: key };   // verder na pauze: zelfde nummer, de pauze telt niet mee
        else upd.music = bump(m0, key, a.at, false, !!force);
        if (force) {   // v1.1: de helft is gehaald; ook als de muziek net op pauze is gezet telt het nummer nu mee
          const mm = upd.music || bump(m0, key, a.at, false, false), cur = String(mm.lk || '') === key;
          upd.music = cur ? mm : { n: mm.n + 1, ms: mm.ms, at: mm.at, lk: key };
        }
        tx.update(meRef(), upd);
      });
      st.pub = { t: a.t, a: a.a, at: a.at };   // pb225: dit apparaat zette deze status
    } catch (e) {
      st.last = null; console.error(e); if (force && st.cnt) st.cnt.done = false;   // niet gelukt: de volgende meting probeert het nog een keer
      if (a.dj && !st.noDj) { st.noDj = true; return publish(j, force); }   // 1.1.19: de server kent de DJ-velden nog niet: zonder opslaan
      if (a.u && !st.noU) { st.noU = true; return publish(j); }   // oude firestore.rules kennen het veld `u` nog niet: dan zonder link opslaan
      if (!st.warned) { st.warned = true; toast(_t('Muziekstatus opslaan lukt niet. {0}', fbErr(e))); }
    }
  }
  // v1.1: hoe lang is er echt naar dit nummer geluisterd? Pauze en terugspoelen/doorspoelen tellen niet mee. Geeft true op het moment dat de helft is gehaald (eenmalig per nummer).
  function listen(r, now) {
    const key = r.title + '|' + r.artist;
    let c = st.cnt;
    if (!c || c.key !== key) c = st.cnt = { key, ms: 0, last: now, pl: r.pl, done: false };
    else { if (c.pl) c.ms += Math.min(Math.max(0, now - c.last), LISTEN_CAP); c.last = now; c.pl = r.pl; }
    if (c.done || c.ms < (r.d > 0 ? r.d * COUNT_AT : COUNT_FALLBACK)) return false;
    c.done = true; return true;
  }
  // pb225: `force` = jij zette de muziekstatus uit of staat op Onzichtbaar: dan altijd wissen. Anders (hier speelt niets meer, uitloggen) alleen als de status
  // die nu op de server staat van dit apparaat is. Speelt er op een ander apparaat (of in de desktopapp naast een browser met de extensie) wel muziek,
  // dan bleef dit apparaat die status anders steeds wissen, en verdween hij overal behalve in je eigen instellingen.
  async function clear(force, keepCnt) {
    const had = st.last || S.profile?.activity, pub = st.pub;
    st.last = null; st.miss = 0; if (!keepCnt) st.cnt = null;   // pb234: keepCnt = muziekapp meldt even niets: komt hij terug, dan telt het nummer gewoon door
    if (!S.me || !had) return;
    if (S.profile?.activity?.src === 'sp') return;   // pb147: die status is van de server (Spotify), niet van dit apparaat: laten staan
    const cur = S.profile?.activity;
    if (!force && cur && cur.k === 'music' && !(pub && cur.t === pub.t && cur.a === pub.a && (Number(cur.at) || 0) <= pub.at)) return;   // van een ander apparaat: laten staan
    st.pub = null;
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(meRef()), m = snap.exists() ? snap.data().music : null;
        const upd = { activity: deleteField() };
        if (m && typeof m === 'object') upd.music = bump(m, '', nu(), true);   // de laatste luisterminuut nog bijtellen
        tx.update(meRef(), upd);
      });
    } catch (e) {
      console.warn('Muziekstatus wissen mislukt, nog een keer zonder statistiek', e);
      try { await updateDoc(meRef(), { activity: deleteField() }); } catch (e2) { console.warn('Muziekstatus wissen mislukt', e2); }
    }
  }

  /* ---------- Desktopapp: Spotify of Apple Music op deze computer (pb61) ---------- */
  // De Infinitum-desktopapp (Windows en Mac) leest zelf uit wat Spotify of Apple Music speelt, inclusief pauze en positie, en meldt dat hier.
  // Geen Worker, geen sleutel en geen account bij een derde nodig. YouTube telt mee via de extensie.
  const MSG_NODM = 'Je muziekstatus komt van de Infinitum-desktopapp (Windows of Mac, versie 1.1.0 of hoger) of van de Infinitum-browserextensie (Chrome of Edge). Dit apparaat heeft geen van beide.';
  function dmStop() {
    clearInterval(st.dmTimer); st.dmTimer = 0; clearInterval(st.meetTimer); st.meetTimer = 0; st.gl = null; clearTimeout(st.quietTimer); st.quietTimer = 0; clearTimeout(st.dmGuard); st.dmGuard = 0; st.dm = null; st.dmMedia = null; st.pausedAt = 0;
    const d = DM(); if (d) { try { d.stop(); } catch { /* app sluit af */ } }
  }
  function dmOpen() {
    dmStop();
    if (!enabled()) return;
    const d = DM();
    if (!d || !d.supported) { st.now = null; st.raw = null; setState('nodesktop', _t(MSG_NODM)); return; }
    if (!st.dmSub) { st.dmSub = true; d.onMessage(dmOnMsg); }
    setState('off', '');
    d.start();
    st.dmTimer = setInterval(dmWatch, WATCH_EVERY); clearInterval(st.meetTimer); st.meetTimer = setInterval(meetTick, 1000);
    // pb62: komt er niets terug (script start niet, geen toestemming, oude app), dan niet eindeloos op "Bezig met controleren" blijven staan
    st.dmGuard = setTimeout(() => {
      st.dmGuard = 0;
      if (st.state === 'off' && enabled()) setState('nomedia', _t('De desktopapp meldt niets terug. Start Spotify of Apple Music (de app, niet de website) en klik op Nu controleren. Blijft het zo, sluit Infinitum dan helemaal af en open het opnieuw.'));
    }, /Mac/i.test(navigator.platform || '') && !viaExt() ? DM_WAIT + 8000 : DM_WAIT);
  }
  function mediaRaw(md) {
    if (!md || typeof md !== 'object') return null;
    const title = clTxt(md.title, 120);
    let artist = clTxt(md.artist, 120);
    // v1.3.3: Apple Music op Windows geeft "Artiest — Album" door als artiest (met een lang streepje). Alleen de artiest houden.
    if (md.app === 'apple-music' && artist.includes(' \u2014 ')) artist = artist.split(' \u2014 ')[0].trim() || artist;
    if (!title || !artist) return null;
    const dj = DJN[md.app] ? md.app : '', nx = dj && md.next && typeof md.next === 'object' ? md.next : null;   // 1.1.19: DJ-app
    const nt = nx ? clTxt(nx.title, 120) : '', na = nx ? clTxt(nx.artist, 120) : '';
    return { title, artist, art: okArtUrl(md.art) ? md.art : '', u: okLink(md.url) ? md.url : '', pl: md.playing !== false, d: Math.max(0, Math.min(Math.floor(Number(md.dur) || 0), 86400000)),
      p: Math.max(0, Math.floor(Number(md.pos) || 0)), ts: Number(md.ts) > 0 ? Number(md.ts) : Date.now(),
      dj, nt: nt && na ? nt : '', na: nt && na ? na : '', nm: !!(nt && na && md.mixing === true) };
  }
  function dmOnMsg(m) {
    if (!m || typeof m !== 'object') return;
    clearTimeout(st.dmGuard); st.dmGuard = 0;   // pb62: de app laat iets weten, dus niet meer wachten
    const w = st.dmWait; if (w) { st.dmWait = null; w(m); }
    if (!enabled()) return;
    if (m.type === 'error') { st.raw = null; st.now = null; setState('nomedia', clTxt(m.reason, 300) || _t('Spotify en Apple Music uitlezen lukt niet.')); return; }
    if (m.type === 'state') { st.dmMedia = gelijk(m.media || null); applyMedia(st.dmMedia); }
  }
  function applyMedia(md) {
    if (!enabled()) return;
    if (ytOwnOn()) return;   // pb240: er speelt een YouTube-video in Infinitum: die is nu je muziekstatus
    if (X.invisible()) { st.now = null; st.raw = null; if (st.state !== 'hidden') { clear(true); setState('hidden', _t('Je staat op Onzichtbaar: je muziek wordt nu niet getoond.')); } return; }
    const r = mediaRaw(md);
    if (r) {
      clearTimeout(st.quietTimer); st.quietTimer = 0; st.miss = 0;
      if (r.pl) st.pausedAt = 0; else if (!st.pausedAt || (st.raw && st.raw.pl)) st.pausedAt = Date.now();
      st.raw = r;
      st.now = { t: r.title, a: r.artist, i: r.art, v: 3, dbg: '', pl: r.pl };
      setState('playing', ''); publish(r, listen(r, Date.now()));
    } else {
      const was = st.state; st.raw = null; st.now = null; st.pausedAt = 0; setState('quiet', '');
      if (was !== 'quiet') clear(false, true);   // pb234: muziekapp dicht of speelt niets meer: meteen overal weg, net als in je instellingen (speelt hij weer, dan zet publish hem meteen terug)
    }
  }
  // elke 20 s: Onzichtbaar volgen, te lange pauze opruimen en het tijdstip verversen (publish schrijft hooguit elke 2,5 min)
  function dmWatch() {
    if (!enabled()) return;
    if (X.invisible()) { if (st.state !== 'hidden') applyMedia(st.dmMedia); return; }
    if (st.state === 'hidden') { applyMedia(st.dmMedia); return; }
    if (st.state === 'playing' && st.raw && !ytOwnOn()) {
      if (!st.raw.pl && st.pausedAt && Date.now() - st.pausedAt > PAUSE_MAX) { st.raw = null; st.now = null; st.dmMedia = null; st.pausedAt = 0; setState('quiet', ''); clear(); return; }
      publish(st.raw, listen(st.raw, Date.now()));
    }
  }
  // test bij het koppelen: de app even laten kijken of Spotify of Apple Music iets meldt
  function dmProbe() {
    return new Promise((resolve) => {
      const d = DM();
      if (!d || !d.supported) { resolve({ ok: false, code: 'nodesktop', reason: _t('Dit werkt alleen in de Infinitum-desktopapp (versie 1.1.0 of hoger, Windows of Mac) of met de Infinitum-extensie in Chrome of Edge. Installeer een van beide en koppel het daar.') }); return; }
      if (!st.dmSub) { st.dmSub = true; d.onMessage(dmOnMsg); }
      let done = false;
      const fin = (r) => { if (done) return; done = true; clearTimeout(to); st.dmWait = null; resolve(r); };
      const to = setTimeout(() => fin({ ok: true, playing: false }), /Mac/i.test(navigator.platform || '') && !viaExt() ? 15000 : 9000);   // op de Mac wacht macOS eerst op jouw toestemming
      st.dmWait = (m) => {
        if (m.type === 'error') fin({ ok: false, code: 'nomedia', reason: clTxt(m.reason, 300) || _t('Spotify en Apple Music uitlezen lukt niet.') });
        else { const r = mediaRaw(m.media); fin(r ? { ok: true, playing: r.pl, title: r.title, artist: r.artist } : { ok: true, playing: false }); }
      };
      d.start();
    });
  }
  function setState(s, msg) { st.state = s; st.msg = msg; paintStatus(); paintAll(); }

  /* ---------- pb240: YouTube-video's die je in Infinitum kijkt (afspeellijst, preview) tellen mee als muziek ----------
     De speler (musicprofile.js) meldt elke paar seconden wat er speelt. Dat wordt je muziekstatus (met de link naar de video, zoals bij de extensie)
     en het telt mee in je statistieken (luistertijd, en een video telt als je de helft hebt gezien). Zolang hij speelt heeft hij voorrang op
     Spotify/Apple Music via de desktopapp; dicht = je status weg, en speelt er nog iets in je muziekapp, dan komt dat terug.
     Niet als je muziekstatus uit staat of je op Onzichtbaar staat. */
  const ytOwnOn = () => !!(st.yt && st.yt.pl !== false);
  function ownVideo(v) {
    if (!S.me) return;
    if (!v || !/^[A-Za-z0-9_-]{11}$/.test(v.id || '')) {
      if (!st.yt) return;
      st.yt = null; st.cnt = null;
      clear(false).then(() => { if (st.dmMedia && enabled()) applyMedia(st.dmMedia); });
      return;
    }
    if (X.invisible() || cfg().show === false) { if (st.yt) ownVideo(null); return; }
    const d = Number(v.d) > 0 ? Math.floor(v.d) : 0;
    const r = { title: clTxt(v.title, 120) || _t('YouTube-video'), artist: clTxt(String(v.artist || '').replace(/ - Topic$/, ''), 120) || _t('YouTube'),
      art: 'https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg', u: 'https://www.youtube.com/watch?v=' + v.id, pl: v.pl !== false,
      d, p: d ? Math.max(0, Math.min(d, Math.floor(Number(v.p) || 0))) : 0, ts: Date.now() };
    st.yt = r;
    publish(r, listen(r, Date.now()));
  }

  /* ---------- pb240: muzieknootje bovenin (naast Admin en Meldingen) ----------
     Altijd een menuutje: jij bovenaan (als je iets luistert) en je vrienden die nu luisteren; klikken = hun muziekprofiel. */
  const NOTE_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  function listeners() {
    const me = S.me?.uid, out = [];
    if (me && activityOf(me)) out.push(me);
    for (const u of (X.friendIds ? X.friendIds() : [])) if (u && u !== me && !out.includes(u) && activityOf(u)) out.push(u);
    return out;
  }
  function topPanel() {
    const me = S.me?.uid, list = listeners();
    const row = (uid) => {
      const a = activityOf(uid), name = uid === me ? _t('Jij') : (PROF[uid]?.username || _t('Iemand'));
      const b = h('button', { class: 'mus-trow', type: 'button', 'data-uid': uid, onclick: (e) => { e.stopPropagation(); closeMenu(); X.openMusicProfile(uid); } },
        X.avatar ? X.avatar(uid, PROF[uid]?.username || name, 32, true, true) : null,
        h('span', { class: 'mus-tt' }, h('b', { text: name }), h('small', { text: (a.pl === false ? '⏸ ' : isYt(a) ? '▶ ' : NOTE + ' ') + a.t + ' – ' + a.a })),
        artEl(a.i, 'mus-tart', a)), mee = X.jam?.().knop(uid, true);   // pb359: meeluisteren
      return mee ? h('div', { class: 'mus-trw' }, b, mee) : b;
    };
    return h('div', { class: 'who cm-menu mus-pop mus-top-pop', role: 'dialog', popover: 'manual', 'aria-label': _t('Wie luistert er nu?') },
      (() => { const P = mpOn() && X.player ? X.player() : null, m = P ? P.mini(() => { closeMenu(); X.openMusicProfile(me, null, 'mylists'); }) : null;
        // pb256: meteen je songtekst op volledig scherm
        const fs = mpOn() && me && activityOf(me) ? h('button', { class: 'ghost sm mus-fs', type: 'button', title: _t('Volledig scherm (songtekst)'), 'aria-label': _t('Volledig scherm'), html: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', onclick: (e) => { e.stopPropagation(); closeMenu(); X.openMusicProfile(me, null, 'fs'); } }) : null;
        // pb256b: icoontje rechtsboven naast de titel (CSS); pb256e: los van de speler, anders verdween het mee als die niets speelt (bv. alleen je iPhone-status)
        return m || fs ? h('div', { class: 'mus-ply' }, m, fs) : null; })(),   // pb249: je muziekapp bedienen
      X.openMusicHub ? h('button', { class: 'mus-hubbtn', type: 'button', onclick: (e) => { e.stopPropagation(); closeMenu(); X.openMusicHub(); } },   // pb278: de hoofdpagina
        h('span', { class: 'mus-hub-ic', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M17 4.5v9"/><circle cx="15.5" cy="14" r="1.8"/><path d="M17 4.5l3 1"/></svg>' }),
        h('span', { class: 'mus-hub-t' }, h('b', { text: _t('Muziek van iedereen') }), h('small', { text: _t('Ranglijst, populair en ieders profiel') })), h('span', { class: 'mus-hub-go', 'aria-hidden': 'true', text: '›' })) : null,
      X.jam?.().hubKnop() || null,   // pb359: samen luisteren
      h('div', { class: 'who-h', text: list.length ? _t('Luistert nu') : _t('Muziek') }),
      list.length ? h('div', { class: 'mus-tlist' }, list.map(row)) : h('p', { class: 'hint mus-tnone', text: _t('Niemand luistert nu iets (jij en je vrienden).') }),
      me ? h('button', { class: 'ghost sm mus-more', type: 'button', text: _t('Mijn muziekprofiel'), onclick: (e) => { e.stopPropagation(); closeMenu(); X.openMusicProfile(me); } }) : null);
  }
  function topBtn() {
    const n = h('span', { class: 'unread mus-n', hidden: true });
    const b = h('button', { class: 'ghost bell-btn mus-top', type: 'button', title: _t('Wie luistert er nu?'), 'aria-label': _t('Wie luistert er nu?'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false', html: NOTE_IC }, n);
    b.addEventListener('click', (e) => { e.stopPropagation(); openPanel(b, topPanel); });
    const paint = () => { const c = listeners().length; n.hidden = !c; n.textContent = String(Math.min(c, 99)); b.classList.toggle('live', !!c); b.title = c ? (c === 1 ? _t('1 luistert er nu') : _t('{0} luisteren er nu', c)) : _t('Muziek: niemand luistert nu'); };
    b._paint = paint; paint(); setInterval(paint, 4000);
    return b;
  }

  // aanzetten/uitzetten nadat de instellingen zijn veranderd (koppelen, ontkoppelen, schakelaar)
  function refresh() {
    dmStop();
    if (enabled()) { st.miss = 0; st.now = null; dmOpen(); }
    else { st.now = null; st.raw = null; clear(true); setState('off', ''); }
  }
  function start() {
    stop();
    if (enabled()) dmOpen();
    KLOK.at = 0; klok();
    spStatus();   // pb147: is Spotify via de server gekoppeld?
    schedulePrompt();
  }
  function stop() {
    dmStop(); clearTimeout(st.promptTimer);
    st.last = null; st.cnt = null; st.miss = 0; st.now = null; st.state = 'off'; st.msg = ''; st.settingsReady = false; st.promptTries = 0; st.warned = false;
    document.querySelector('.lfm-card')?.remove();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !enabled()) return;
    dmWatch();   // de desktopapp meldt zelf; alleen even controleren
  });
  // elke minuut: afgelopen (verlopen) muziek bij anderen weghalen zonder dat er een nieuw bericht binnenkomt
  setInterval(() => { if (S.me) paintAll(); }, 60000);

  /* ---------- lange tekst: scrollen i.p.v. "..." ---------- */
  // Past de tekst niet, dan schuift hij langzaam heen en weer (met een korte pauze aan beide kanten). Past hij wel, dan blijft hij stil staan.
  const REDUCE = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function fit(el) {
    const m = el.firstElementChild;
    if (!m || !m.classList.contains('mq')) return;
    el.classList.remove('mq-run'); el.style.removeProperty('--mq-d'); el.style.removeProperty('--mq-t');
    if (REDUCE.matches || !el.clientWidth) return;   // minder beweging aan: gewoon met "..." afkappen
    const cs = getComputedStyle(el), room = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);   // v1.3.3: zonder de binnenrand, anders scrolde een net-te-lange titel niet (alleen "...")
    const over = Math.ceil(m.offsetWidth - room);
    if (over > 2) {
      el.style.setProperty('--mq-d', -(over + 2) + 'px');
      el.style.setProperty('--mq-t', Math.max(6, Math.round(over / 22 + 4)) + 's');
      el.classList.add('mq-run');
    }
  }
  const RO = typeof ResizeObserver === 'function' ? new ResizeObserver(es => es.forEach(e => {
    const w = Math.round(e.contentRect.width);
    if (e.target._mqw !== w) { e.target._mqw = w; fit(e.target.matches('.acts > .mq') ? e.target.parentElement : e.target); }   // alleen bij een andere breedte, anders krijg je een lus
  })) : null;
  function setMq(el, text) {
    let m = el.firstElementChild;
    if (!m || !m.classList.contains('mq')) { el.textContent = ''; m = h('span', { class: 'mq' }); el.append(m); if (RO) RO.observe(el); }
    if (m.textContent !== text) {
      m.textContent = text; el.classList.remove('mq-run');
      requestAnimationFrame(() => { if (el.isConnected) fit(el); });
    }
  }
  const mq = (tag, text) => { const el = h(tag, { title: text }); setMq(el, text); return el; };
  /* ---------- icoontjes van de muziekdiensten (ingebouwd, geen extra verzoeken) ---------- */
  const SVC = {
    youtube: _ta({ n: 'YouTube', svg: '<rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#f00"/><path d="M10 8.8l5.6 3.2-5.6 3.2z" fill="#fff"/>' }, 'n'),
    ytmusic: _ta({ n: 'YouTube Music', svg: '<circle cx="12" cy="12" r="11" fill="#f03"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M10.4 9.3l4 2.7-4 2.7z" fill="#fff"/>' }, 'n'),
    spotify: _ta({ n: 'Spotify', svg: '<circle cx="12" cy="12" r="11" fill="#1ed760"/><path d="M5.9 9.2c4.2-1.2 8.7-.8 12.3 1.3M6.7 12.5c3.5-1 6.9-.6 9.8 1.1M7.6 15.6c2.7-.7 5-.4 7.3.9" fill="none" stroke="#111" stroke-width="1.7" stroke-linecap="round"/>' }, 'n'),
    apple: _ta({ n: 'Apple Music', svg: '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#fa243c"/><path d="M16.3 6.2v8.6a2.3 2.3 0 1 1-1.3-2.1V8.4l-5 1v6.2a2.3 2.3 0 1 1-1.3-2.1V7.4z" fill="#fff"/>' }, 'n'),
    soundcloud: _ta({ n: 'SoundCloud', svg: '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#f50"/><path d="M5.5 15.5v-3M7.7 15.5v-5M9.9 15.5V9.6M12.1 15.5H17a2.4 2.4 0 0 0 .3-4.8A4.2 4.2 0 0 0 12.1 9.3z" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' }, 'n'),
    beatport: _ta({ n: 'Beatport', svg: '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#01ff95"/><text x="12" y="17.5" font-size="15" font-weight="800" text-anchor="middle" fill="#000" font-family="Arial,sans-serif">b</text>' }, 'n'),
    web: _ta({ n: 'Zoek op het web', svg: '<circle cx="12" cy="12" r="10.5" fill="#3b82f6"/><g fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"><ellipse cx="12" cy="12" rx="4.4" ry="10.5"/><path d="M1.8 9h20.4M1.8 15h20.4"/></g>' }, 'n')
  };
  const EXT_SVG = '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#0f9d8a"/><path fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" d="M7 9h2.2a1.8 1.8 0 1 1 3.6 0H15v2.2a1.8 1.8 0 1 1 0 3.6V17H12.8a1.8 1.8 0 1 0-3.6 0H7v-2.2a1.8 1.8 0 1 0 0-3.6z"/>';   // pb264: browserextensie (puzzelstukje)
  const DJ_SVG = '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#e8590c"/><g fill="none" stroke="#fff" stroke-width="1.6"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.6" fill="#fff"/><path stroke-linecap="round" d="M17.5 5.5l-3 4"/></g>';   // pb264: DJ-apps (draaitafel)
  const icn = (svg) => h('span', { class: 'svc', html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + svg + _t('</svg>') });
  const PC_SVG = '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#6d5dfc"/><g fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="6.5" width="14" height="9" rx="1.5"/><path d="M9.5 18.5h5M12 15.5v3"/></g>';   // muziekstatus: koppeling via deze computer
  const svcIcon = (id) => h('span', { class: 'svc', html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + SVC[id].svg + _t('</svg>') });
  // Spotify en Apple Music geven niet door WAAR je luistert. Vindt de desktopapp geen hoes bij titel + artiest (iTunes), dan lijkt het
  // niet op een echt nummer uit een catalogus (festival, liveset, clip, SoundCloud-mix...): dan tonen we een web-icoon en zoeklinks.
  const isVideo = (a) => !a.i;
  const WHY = 'Voor dit nummer is geen hoes gevonden (bijvoorbeeld een lokaal bestand, een remix of een podcast). Dan kennen we alleen de titel en artiest, en kunnen we alleen zoeken.';
  // zoeklinks voor een nummer (we kennen alleen titel en artiest, dus zoeken we het op): [dienst, adres]
  function trackLinks(a) {
    const q = encodeURIComponent(a.a + ' ' + a.t);
    const all = [['spotify', 'https://open.spotify.com/search/' + q], ['apple', 'https://music.apple.com/search?term=' + q],
      ['soundcloud', 'https://soundcloud.com/search?q=' + q], ['ytmusic', 'https://music.youtube.com/search?q=' + q],
      ['beatport', 'https://www.beatport.com/search?q=' + q]];
    // geen hoes gevonden: alle gewone links, plus zoeken op het web en YouTube (daar komt zo'n nummer meestal vandaan)
    if (isVideo(a)) return [['web', 'https://www.google.com/search?q=' + q], ...all.slice(0, 4), ['youtube', 'https://www.youtube.com/results?search_query=' + q], all[4]];
    return all;
  }
  // "Zoek op het web": een website kan niet zien welke zoekmachine jouw apparaat gebruikt. Op Android (Chrome, Samsung Internet) kan het wel:
  // daar vragen we Android zelf om te zoeken, dus met je eigen standaard. Overal anders valt het terug op Google.
  const ANDROID = /Android/i.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent) && !/Firefox\//.test(navigator.userAgent);
  function webSearchHref(a, fallback) {
    if (!ANDROID) return fallback;
    return 'intent://#Intent;action=android.intent.action.WEB_SEARCH;S.query=' + encodeURIComponent(a.a + ' ' + a.t) + ';S.browser_fallback_url=' + encodeURIComponent(fallback) + ';end';
  }
  const linkEl = (id, url, cls, a) => {
    const el = h('a', { class: cls, href: id === 'web' && a ? webSearchHref(a, url) : url, target: '_blank', rel: 'noopener noreferrer', role: 'menuitem' }, svcIcon(id), h('span', { text: SVC[id].n }));
    if (id === 'web' && ANDROID) el.removeAttribute('target');   // intent-adres moet in hetzelfde tabblad starten
    return el;
  };

  /* ---------- pb147: Spotify via de server ---------- */
  // Is iemand offline (Infinitum dicht) en komt zijn muziek van de server, dan klopt het ongeveer: de server kijkt elke minuut
  // (of meteen als iemand meekijkt), dus een pauze of een ander nummer kan even later doorkomen.
  const APPROX = 'Ongeveer: Infinitum is dicht, dit komt rechtstreeks van Spotify en kan iets achterlopen (pauze, ander nummer).';
  const APPROX_SHORT = '(ongeveer: komt rechtstreeks van Spotify en kan iets achterlopen)';
  const isApprox = (uid, a) => !!(a && a.src === 'sp' && uid && X.presState(uid) === 'offline');
  const AM_TIP = '(via de iPhone-knop: de plek in het nummer is geschat)';   // pb255
  function approxEl(uid, a) {
    if (!isApprox(uid, a)) return null;
    return h('p', { class: 'pf-approx', title: _t(APPROX) }, h('span', { 'aria-hidden': 'true', text: '\u2248' }), h('span', { text: _t(APPROX) }));
  }
  // de server vragen nu bij Spotify te kijken (de server doet dat hooguit 1x per 10 s per persoon)
  const POKE = { last: new Map(), ends: new Map() };
  function poke(uid) {
    const t = Date.now();
    if (!uid || t - (POKE.last.get(uid) || 0) < 12000) return;
    POKE.last.set(uid, t);
    spCall({ action: 'poke', uid }).catch(() => {});
  }
  function pokeTick() {
    if (!S.me || document.hidden) return;
    document.querySelectorAll('.pf-music[data-live]').forEach(paintPf);   // v2.4.37: ook als er geen melding kwam (bv. je eigen nummer, of het nummer is verlopen)
    if (!X.pbCall) return;
    const now = Date.now(), open = new Set();
    // een profiel, pop-up of muziekprofiel (pb223) met iemands nummer staat open: elke 15 s
    document.querySelectorAll('.pf-music[data-uid], .cm-pop[data-uid], .mp-now[data-uid]').forEach(el => open.add(el.dataset.uid));
    document.querySelectorAll('.mp2[data-mpu]').forEach(el => open.add(el.dataset.mpu));   // v2.4.36: muziekprofiel open op elke pagina (niet alleen "Luistert nu")
    try { const pw = X.pipWin?.() || (window.documentPictureInPicture && window.documentPictureInPicture.window); if (pw) pw.document.querySelectorAll('.mp-now[data-uid]').forEach(el => open.add(el.dataset.uid)); } catch { /* geen zwevend venster */ }   // pb224: songtekst in een zwevend venster
    for (const uid of open) { const a = activityOf(uid, null, true); if (a && a.src === 'sp' && now - (POKE.last.get(uid) || 0) >= 15000) poke(uid); }
    // het nummer is volgens de berekening afgelopen: meteen kijken (hooguit 3x per nummer)
    document.querySelectorAll('.act[data-uid]:not([hidden]), .cm[data-uid]:not([hidden])').forEach(el => {
      const uid = el.dataset.uid, a = activityOf(uid);
      if (!a || a.src !== 'sp' || a.pl === false || !(Number(a.d) > 0) || posNow(a, nu()) < a.d - 500) return;
      const k = uid + '|' + a.at, n = POKE.ends.get(k) || 0;
      if (n < 3 && now - (POKE.last.get(uid) || 0) >= 12000) { POKE.ends.set(k, n + 1); poke(uid); }
    });
    if (POKE.ends.size > 400) POKE.ends.clear();
    // jezelf: Spotify via de server gekoppeld en de desktopapp speelt niets? Dan elke 15 s, zodat het klopt zolang jij online bent
    if (SP.linked && !SP.off && st.state !== 'playing' && now - (POKE.last.get(S.me.uid) || 0) >= 15000) poke(S.me.uid);
  }
  setInterval(pokeTick, 4000);
  // pb149: Infinitum gaat dicht terwijl dit apparaat (desktopapp of extensie) je muziekstatus zette? Dan laat de server de Spotify-koppeling
  // meteen overnemen (of je status wissen als Spotify niets speelt), in plaats van na ruim 5 minuten. Alleen als die status nog van dit apparaat is.
  addEventListener('pagehide', () => {
    const a = st.last, cur = S.profile?.activity;
    if (!a || !S.me || !SP.linked || SP.off || !X.pbBeacon || cur?.src === 'sp') return;
    X.pbBeacon('/api/spotify', { action: 'bye', t: a.t, a: a.a });
  });
  async function spStatus() {
    try { const j = await spCall({ action: 'status' }); Object.assign(SP, { loaded: true, linked: !!j.linked, clientId: String(j.clientId || ''), err: String(j.err || ''), pending: !!j.pending, off: false, scope_ok: j.scope_ok === true, share: j.share === true, share_ids: Array.isArray(j.share_ids) ? j.share_ids.slice(0, 50) : [] }); }   // pb249: scope_ok, share; pb251: share_ids
    catch { SP.loaded = true; SP.off = true; }
    paintSp();
    return SP;
  }
  const SP_ERR = _ta({
    notuser: 'Spotify weigert: dit Spotify-account mag je Spotify-app niet gebruiken. Open je app op developer.spotify.com, ga naar User Management en voeg het e-mailadres van je Spotify-account toe.',
    net: 'Spotify was even niet bereikbaar. De server probeert het vanzelf opnieuw.',
    revoked: 'De koppeling met Spotify werkt niet meer (de toegang is ingetrokken of verlopen). Koppel opnieuw.',
    client: 'Spotify kent het Client ID niet meer (is de Spotify-app verwijderd?). Koppel opnieuw.'
  }, 'notuser', 'net', 'revoked', 'client');
  const spRedirect = () => new URL('spotify.html', location.origin + location.pathname).href;
  const paintSp = () => paintSum();
  function spUnlink() {
    openDialog(
      h('h3', { text: _t('Spotify ontkoppelen?') }),
      h('p', { class: 'sub', text: _t('De server kijkt dan niet meer bij Spotify, en je Spotify-muziek verdwijnt uit je profiel. Je Spotify-app op developer.spotify.com kun je daarna zelf verwijderen.') }),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }),
        h('button', { class: 'btn-no', type: 'button', text: _t('Ontkoppelen'), onclick: async () => {
          try { await spCall({ action: 'unlink' }); closeDialog(); toast(_t('Spotify is ontkoppeld.')); }
          catch (e) { toast(_t('Ontkoppelen lukte niet. {0}', fbErr(e))); }
          spStatus();
        } })));
  }
  /* ---------- pb255: Apple Music op je iPhone (opdracht in de app Opdrachten) ----------
     Apple laat Infinitum niet meekijken met de Muziek-app op de iPhone. Een opdracht kan wel het huidige nummer naar je persoonlijke link sturen
     (POST /api/np?k=..., zie de server: lib/amphone255.js). Je tikt erop als er een nieuw nummer begint, bijvoorbeeld vanuit het bedieningspaneel. */
  const amOn = () => !!(mpOn() && X.pbCall && X.pbBase && X.pbBase());
  const AM = { loaded: false, off: false, on: false, madeAt: 0, usedAt: 0 };
  const amCall = (body) => (X.pbCall ? X.pbCall('/api/music-phone', body) : Promise.reject(new Error(_t('Geen server.'))));
  const AM_TPL = 'https://www.icloud.com/shortcuts/02cca4fe75ce4f91b8f15a4d650e5d64';   // voorbeeldopdracht: alleen je eigen link invullen
  const amLink = (key) => X.pbBase().replace(/\/+$/, '') + '/api/np?k=' + key;
  const agoTxt = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 45 ? _t('zojuist') : s < 3600 ? _t('{0} min geleden', Math.round(s / 60)) : s < 86400 ? _t('{0} uur geleden', Math.round(s / 3600)) : _t('{0} dagen geleden', Math.round(s / 86400)); };
  async function amStatus() {
    try { const j = await amCall({ action: 'status' }); Object.assign(AM, { loaded: true, off: false, on: !!j.on, madeAt: Number(j.madeAt) || 0, usedAt: Number(j.usedAt) || 0 }); }
    catch { AM.loaded = true; AM.off = true; }
    paintAm();
    return AM;
  }
  const paintAm = () => paintSum();
  function amMake(again) {
    const run = async () => {
      try { const j = await amCall({ action: 'make' }); if (!j || !j.key) throw new Error(_t('Geen link gekregen.')); Object.assign(AM, { loaded: true, off: false, on: true, madeAt: Number(j.madeAt) || Date.now(), usedAt: 0 }); paintAm(); openAmSetup(j.key); }
      catch (e) { toast(_t('Link maken lukte niet. {0}', fbErr(e))); }
    };
    if (!again) { run(); return; }
    openDialog(
      h('h3', { text: _t('Nieuwe link maken?') }),
      h('p', { class: 'sub', text: _t('Je oude link werkt dan niet meer. Plak de nieuwe link daarna in je opdracht (bij Haal inhoud van URL op).') }),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }),
        h('button', { class: 'btn-ok', type: 'button', text: _t('Nieuwe link maken'), onclick: () => { closeDialog(); run(); } })));
  }
  function amOff() {
    openDialog(
      h('h3', { text: _t('Link uitzetten?') }),
      h('p', { class: 'sub', text: _t('Je opdracht werkt dan niet meer en het nummer van je iPhone verdwijnt uit je status. Je kunt later een nieuwe link maken.') }),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }),
        h('button', { class: 'btn-no', type: 'button', text: _t('Uitzetten'), onclick: async () => {
          try { await amCall({ action: 'off' }); closeDialog(); toast(_t('De link is uitgezet.')); }
          catch (e) { toast(_t('Uitzetten lukte niet. {0}', fbErr(e))); }
          amStatus();
        } })));
  }
  // key = de nieuwe sleutel (alleen direct na het maken bekend; de server bewaart hem niet). Leeg = alleen de uitleg.
  function openAmSetup(key) {
    const url = key ? amLink(key) : '';
    const copy = h('button', { class: 'ghost sm', type: 'button', text: _t('Kopiëren'), onclick: async (e) => {
      const b = e.currentTarget; try { await navigator.clipboard.writeText(url); b.textContent = _t('Gekopieerd'); } catch { b.textContent = _t('Selecteer en kopieer zelf'); }
      setTimeout(() => { b.textContent = _t('Kopiëren'); }, 1600);
    } });
    const linkBox = url
      ? h('div', { class: 'sp-uri am-uri' }, h('code', { text: url }), copy)
      : h('p', { class: 'hint', text: _t('Je link zie je alleen direct na het maken. Kwijt? Maak een nieuwe link (de oude werkt dan niet meer).') });
    const msg = h('p', { class: 'lfm-msg', role: 'status', text: url ? _t('Deze link is van jou: deel hem met niemand. Wie hem heeft, kan je muziekstatus zetten.') : '' });
    const field = (k, what) => h('li', {}, h('b', { text: k }), ' → ' + what);
    const start = AM.usedAt;
    let poll = 0;
    const stop = () => { clearInterval(poll); poll = 0; };
    if (url) poll = setInterval(async () => {
      if (!msg.isConnected) { stop(); return; }
      const s = await amStatus();
      if (s.usedAt && s.usedAt !== start) { stop(); msg.className = 'lfm-msg good'; msg.textContent = _t('Gelukt! Infinitum kreeg een nummer van je iPhone. Het staat nu onder je naam.'); }
    }, 4000);
    setTimeout(stop, 20 * 60000);
    openDialog(
      h('h3', { text: _t('Apple Music op je iPhone') }),
      h('p', { class: 'sub', text: _t('Je zet één keer een kant-en-klare opdracht in de app Opdrachten (Shortcuts) en plakt er je eigen link in. Die opdracht haalt het nummer op dat in de Muziek-app speelt en stuurt het naar Infinitum.') }),
      linkBox, msg,
      h('ol', { class: 'hint lfm-steps am-steps' },   // muziekstatus: met de voorbeeldopdracht hoef je alleen je eigen link in te vullen
        h('li', {}, _t('Open deze pagina op je iPhone en tik op '), h('b', { text: _t('Opdracht toevoegen') }), _t('. De app Opdrachten gaat open: tik op Voeg opdracht toe.'),
          h('div', { class: 'lfm-acts am-tpl' }, h('a', { class: 'btn-ok', href: AM_TPL, target: '_blank', rel: 'noopener noreferrer', text: _t('Opdracht toevoegen') }))),
        h('li', { text: _t('{0}Houd in Opdrachten de nieuwe opdracht ingedrukt en kies Wijzig (of tik op de drie puntjes).', (url ? _t('Kopieer je link hierboven. ') : _t('Kopieer je link (die zie je alleen direct na het maken; kwijt? maak een nieuwe link). '))) }),
        h('li', { text: _t('Zoek de taak Haal inhoud van URL op (Engels: Get Contents of URL). Tik op de link die daar staat, wis hem en plak je eigen link. Verder hoef je niets aan te passen. Tik op Gereed.') }),
        h('li', { text: _t('Tik op de opdracht om hem te testen terwijl er muziek speelt in de Muziek-app. De eerste keer vraagt je iPhone of de opdracht Apple Music en de server van Infinitum mag gebruiken: kies Sta toe (of Sta altijd toe). Krijg je de fout MPRequestErrorDomain? Dan speelt er niets in de Muziek-app, of mag Opdrachten er niet bij: zet het aan bij Instellingen > Privacy en beveiliging > Media en Apple Music.') }),
        h('li', { text: _t('Zet de knop in je bedieningspaneel: open het bedieningspaneel, tik linksboven op +, kies Voeg een regelaar toe, zoek Opdracht en kies je opdracht. Dat kan vanaf iOS 18. Ook kan het met de actieknop (Instellingen > Actieknop > Opdracht) of door op de achterkant te tikken (Instellingen > Toegankelijkheid > Aanraken > Tik op achterkant).') })),
      h('details', { class: 'hint am-self' }, h('summary', { text: _t('Liever zelf maken, zonder de voorbeeldopdracht?') }),
      h('ol', { class: 'hint lfm-steps am-steps' },
        h('li', { text: _t('{0}Open de app Opdrachten op je iPhone en tik op + om een nieuwe opdracht te maken. Geef hem een naam, bijvoorbeeld Infinitum.', (url ? _t('Kopieer de link hierboven (of open deze pagina op je iPhone en kopieer hem daar). ') : '')) }),
        h('li', { text: _t('Tik op Voeg taak toe, zoek op "huidig nummer" en kies Haal huidig nummer op (Engels: Get Current Song).') }),
        h('li', { text: _t('Voeg de taak Haal details van muziek op toe (Engels: Get Details of Music). Tik op Detail en kies Artiest. Staat er daarna een grijs woord (Muziek), tik erop en kies Huidig nummer, zodat er staat: Haal Artiest op uit Huidig nummer.') }),
        h('li', { text: _t('Voeg die taak nog een keer toe, maar kies nu Duur: Haal Duur op uit Huidig nummer.') }),
        h('li', { text: _t('Voeg de taak Haal huidige afspeeltijd op toe (zoek op "afspeeltijd"). Dat is hoe ver je in het nummer bent: dan klopt de balk bij anderen precies.') }),
        h('li', { text: _t('Voeg de taak Haal inhoud van URL op toe (Engels: Get Contents of URL) en plak je link op de plek van URL.') }),
        h('li', {}, _t('Tik bij die taak op het pijltje. Methode mag op GET blijven. Voeg bij Kopteksten vier velden toe. Typ links de letter; tik rechts en kies in de balk boven het toetsenbord het blauwe blokje (niet zelf typen):'),
          h('ul', {}, field('t', _t('Huidig nummer')), field('a', _t('Artiest')), field('d', _t('Duur')), field('p', _t('Huidige afspeeltijd'))),
          _t(' Alle vier de waarden moeten blauw zijn. Staat er witte tekst, dan krijgt Infinitum letterlijk dat woord.')),
        h('li', { text: _t('Wil je zien dat het gelukt is? Voeg als laatste Toon melding toe (Engels: Show Notification) met Inhoud van URL erin.') }),
        h('li', { text: _t('Tik op de opdracht om hem te testen terwijl er muziek speelt in de Muziek-app. De eerste keer vraagt je iPhone of de opdracht Apple Music en de server van Infinitum mag gebruiken: kies Sta toe (of Sta altijd toe). Krijg je de fout MPRequestErrorDomain? Dan speelt er niets in de Muziek-app, of mag Opdrachten er niet bij: zet het aan bij Instellingen > Privacy en beveiliging > Media en Apple Music.') }),
        h('li', { text: _t('Zet de knop in je bedieningspaneel: open het bedieningspaneel, tik linksboven op +, kies Voeg een regelaar toe, zoek Opdracht en kies je opdracht. Dat kan vanaf iOS 18. Ook kan het met de actieknop (Instellingen > Actieknop > Opdracht) of door op de achterkant te tikken (Instellingen > Toegankelijkheid > Aanraken > Tik op achterkant).') }))),
      h('p', { class: 'hint', text: _t('Je status blijft staan tot het nummer volgens de duur voorbij is; tik bij een nieuw nummer weer op de knop. Heb je doorgespoeld? Tik nog eens: dan wordt alleen de plek bijgewerkt. Speelt er niets als je tikt, dan haalt Infinitum het nummer van je iPhone uit je status. Staat je muziekstatus uit of sta je op Onzichtbaar, dan zet de knop niets. De hoes zoekt Infinitum zelf op bij Apple.') }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'btn-ok', type: 'button', text: _t('Klaar'), onclick: () => { stop(); closeDialog(); amStatus(); } })));
  }
  function openSpSetup() {
    const red = spRedirect();
    const copyBtn = (txt) => h('button', { class: 'ghost sm', type: 'button', text: _t('Kopiëren'), onclick: async (e) => {
      const b = e.currentTarget; try { await navigator.clipboard.writeText(txt); b.textContent = _t('Gekopieerd'); } catch { b.textContent = _t('Selecteer en kopieer zelf'); }
      setTimeout(() => { b.textContent = _t('Kopiëren'); }, 1600);
    } });
    const inp = h('input', { class: 'inp sp-id', type: 'text', placeholder: _t('Client ID (32 tekens)'), autocomplete: 'off', spellcheck: 'false', maxlength: '40', 'aria-label': _t('Client ID van je Spotify-app') });
    const msg = h('p', { class: 'lfm-msg', role: 'status' });
    // een gewone link (geen window.open na een wachttijd): dan houdt geen pop-upblokkering het tegen, en in de desktopapp opent hij in je browser
    const go = h('a', { class: 'btn-ok sp-go', target: '_blank', rel: 'noopener noreferrer', 'aria-disabled': 'true', text: _t('Inloggen bij Spotify') });
    const fin = h('button', { class: 'btn-ok', type: 'button', text: _t('Klaar'), hidden: true, onclick: closeDialog });
    let seq = 0, poll = 0, alive = true;
    const setGo = (url) => { if (url) { go.href = url; go.removeAttribute('aria-disabled'); } else { go.removeAttribute('href'); go.setAttribute('aria-disabled', 'true'); } };
    const prep = async () => {
      const id = inp.value.trim(), my = ++seq;
      setGo(null);
      if (!id) { msg.className = 'lfm-msg'; msg.textContent = ''; return; }
      if (!/^[0-9a-f]{32}$/i.test(id)) { msg.className = 'lfm-msg bad'; msg.textContent = _t('Een Client ID is 32 tekens lang: cijfers en de letters a tot f. Kopieer hem bij je Spotify-app onder Settings.'); return; }
      msg.className = 'lfm-msg'; msg.textContent = _t('Even voorbereiden\u2026');
      try {
        const j = await spCall({ action: 'start', clientId: id, redirect: red });
        if (my !== seq) return;
        setGo(j.url); msg.textContent = _t('Klik op Inloggen bij Spotify, log in en klik bij Spotify op Akkoord.');
      } catch (e) { if (my === seq) { msg.className = 'lfm-msg bad'; msg.textContent = (e && e.message) || _t('Dat lukte niet.'); } }
    };
    let deb = 0;
    inp.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(prep, 350); });
    const check = async () => {
      if (!alive || !go.isConnected) { alive = false; clearInterval(poll); document.removeEventListener('visibilitychange', check); return; }
      const s = await spStatus();
      if (s.linked && !s.pending && alive) {
        alive = false; clearInterval(poll); document.removeEventListener('visibilitychange', check);
        msg.className = 'lfm-msg good';
        msg.textContent = s.err === 'notuser' ? _t('Gekoppeld, maar Spotify weigert nog: {0}', SP_ERR.notuser) : _t('Gekoppeld! Speel iets af op Spotify: binnen een minuut staat het onder je naam, ook als Infinitum dicht is.');
        go.hidden = true; fin.hidden = false; fin.focus();
      }
    };
    go.addEventListener('click', (e) => {
      if (go.getAttribute('aria-disabled')) { e.preventDefault(); if (!inp.value.trim()) { msg.className = 'lfm-msg bad'; msg.textContent = _t('Plak eerst het Client ID van je Spotify-app.'); } return; }
      msg.className = 'lfm-msg'; msg.textContent = _t('Log in bij Spotify in het venster dat openging en klik op Akkoord. Daarna verschijnt hier vanzelf dat het gelukt is.');
      clearInterval(poll); poll = setInterval(check, 3000); setTimeout(() => { clearInterval(poll); }, 15 * 60000);
      document.addEventListener('visibilitychange', check);
    });
    openDialog(
      h('h3', { text: _t('Spotify koppelen (ook als Infinitum dicht is)') }),
      h('p', { class: 'sub', text: _t('Maak één keer een eigen Spotify-app aan. Dat is gratis en duurt een paar minuten. Infinitum krijgt alleen het Client ID; je wachtwoord en het Client Secret heeft Infinitum niet nodig.') }),
      h('ol', { class: 'hint lfm-steps sp-steps' },
        h('li', {}, _t('Open '), h('a', { href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener noreferrer', text: 'developer.spotify.com/dashboard' }), _t(' en log in met je Spotify-account. Accepteer de voorwaarden als Spotify daarom vraagt.')),
        h('li', { text: _t('Klik op Create app. Vul een naam in (bijvoorbeeld Infinitum) en een korte beschrijving.') }),
        h('li', {}, _t('Plak bij Redirect URIs precies dit adres en klik op Add:'), h('div', { class: 'sp-uri' }, h('code', { text: red }), copyBtn(red))),
        h('li', { text: _t('Vink Web API aan, vink de voorwaarden aan en klik op Save.') }),
        h('li', { text: _t('Klik in je nieuwe app op Settings, kopieer de Client ID en plak hem hieronder.') }),
        h('li', { text: _t('Klik op Inloggen bij Spotify en daarna bij Spotify op Akkoord.') })),
      inp, msg,
      h('p', { class: 'hint', text: _t('Lukt het niet? Ga bij je app op developer.spotify.com naar User Management en voeg het e-mailadres van je Spotify-account toe. Spotify kan ook vragen dat je account Premium heeft om een app te maken.') }),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: () => { alive = false; clearInterval(poll); closeDialog(); } }), go, fin));
    setTimeout(() => inp.focus(), 50);
  }

  /* ---------- weergave (bij jezelf en anderen) ---------- */
  function activityOf(uid, data, noPresence) {
    const d = data || PROF[uid] || (uid === S.me?.uid ? S.profile : null);
    let a = d && d.activity;
    if (!a || a.k !== 'music' || typeof a.t !== 'string' || typeof a.a !== 'string' || !a.t) return null;
    if (!(nu() - Number(a.at || 0) < (a.src === 'am' && a.pl === false ? PAUSE_MAX : a.src === 'am' && Number(a.d) > 0 ? Math.max(0, Number(a.d) - (Number(a.p) || 0)) + 15000 : STALE))) return null;   // pb255: van de iPhone-knop: staat tot het nummer volgens de duur (d) voorbij is (+15 s), er komt geen verversing; zonder duur 5,5 min
    if (a.u && !okLink(a.u)) { a = Object.assign({}, a); delete a.u; }   // een vreemd adres uit iemands profiel nooit gebruiken
    if ((a.dj && !DJN[a.dj]) || (a.nt != null && !(typeof a.nt === 'string' && typeof a.na === 'string' && a.nt && a.na && DJN[a.dj]))) {   // 1.1.19: DJ-velden alleen als ze kloppen
      a = Object.assign({}, a); if (!DJN[a.dj]) delete a.dj; delete a.nt; delete a.na; delete a.nm;
    }
    if (uid !== S.me?.uid && !noPresence && !a.bg && X.presState(uid) === 'offline') return null;   // offline/onzichtbaar = geen muziek tonen, tenzij die persoon "ook offline tonen" aan heeft (v0.36)
    return a;
  }
  const line = (a) => `${a.dj ? DJ_IC : a.pl === false ? PAUSE : NOTE} ${a.t} \u2013 ${a.a}` + (a.dj && a.nt ? `  ${a.nm ? '\u21C4' : '\u2192'} ${a.nt}` : '');
  // tekst bij de muis (zijbalk, nootje): wat speelt er, en bij een DJ-app ook waar je naartoe mixt
  const tip = (a) => (a.dj ? _t('Draait in {0}: {1} – {2}{3}', DJN[a.dj], a.t, a.a, (a.nt ? ` \u00B7 ${a.nm ? 'mixt naar' : 'volgende'}: ${a.nt} \u2013 ${a.na}` : ''))
    : `${a.pl === false ? _t('Gepauzeerd') : _t('Luistert naar')}: ${a.t} \u2013 ${a.a}`);
  function paintAct(el) {
    const a = activityOf(el.dataset.uid);
    el.hidden = !a;
    if (!a) { if (el.firstChild) el.textContent = ''; syncActs(el); return; }
    setMq(el, line(a));
    syncActs(el);
    el.title = tip(a) + (isApprox(el.dataset.uid, a) ? ' ' + _t(APPROX_SHORT) : a.src === 'am' ? ' ' + _t(AM_TIP) : '');
    el.querySelector(':scope > .pv-btn')?.remove();   // pb230: in de smalle muziekregel geen afspeelknop meer (te krap); wel op kaartjes en in het muziekprofiel
  }
  // klein regeltje onder een naam (zijbalk, chatkop, ledenlijst, eigen kaart)
  function actEl(uid, extra) {
    const el = h('small', { class: 'act' + (extra ? ' ' + extra : ''), 'data-uid': uid });
    paintAct(el);
    return el;
  }
  /* pb313: game en muziek naast elkaar op één regel; past het niet, dan schuift de hele regel heen en weer (net als een lange titel) */
  function actsEl(uid, extra, game) {
    const m = h('span', { class: 'mq' }, game, actEl(uid)), el = h('small', { class: 'acts' + (extra ? ' ' + extra : '') }, m);
    if (RO) { RO.observe(el); RO.observe(m); }
    syncActs(m); return el;
  }
  function syncActs(c) { const el = c.closest('.acts'); if (el) el.hidden = ![...el.firstElementChild.children].some(x => !x.hidden); }
  function paintAll() { document.querySelectorAll('.act[data-uid]').forEach(paintAct); document.querySelectorAll('.pf-music[data-live]').forEach(paintPf); document.querySelectorAll('.cm[data-uid]').forEach(paintCm); document.querySelectorAll('.mus-top').forEach((b) => b._paint?.()); }   // pb240: ook het nootje bovenin

  // hoesje: plaatje; geen hoes (lijkt niet op een echt nummer) = web-icoontje; hoes die niet laadt = muzieknootje
  function artEl(src, cls, a) {
    const ph = () => h('span', { class: cls + ' ph', text: NOTE });
    const web = () => h('span', { class: cls + ' ph web', title: _t('Waarom een web-icoon? {0}', _t(WHY)) }, svcIcon('web'));
    // pb255e: iPhone-knop zonder hoes: zelf opzoeken (Apple, anders Deezer). pb256c: ook andere muziek zonder hoes (bv. de desktopapp als Apple even blokkeert)
    if ((!src || !ART_OK.test(src)) && a && mpOn() && a.t && a.a && (a.src === 'am' || (a.k === 'music' && !a.dj))) {
      const box = h('span', { class: cls + ' ph', text: NOTE });
      artLook(a).then(u => {   // pb257: Deezer eerst (Apple is er voor de fragmenten)
        if (!box.isConnected) return;
        if (u && ART_OK.test(u)) box.replaceWith(h('img', { class: cls, src: u, alt: '', referrerpolicy: 'no-referrer', decoding: 'async' }));
        else if (a.src !== 'am') box.replaceWith(web());
      });
      return box;
    }
    if (!src || !ART_OK.test(src)) return web();
    const img = h('img', { class: cls, src, alt: '', referrerpolicy: 'no-referrer', decoding: 'async' });
    img.addEventListener('error', () => {
      // pb231: de hoes uit de status laadt niet (verlopen adres)? Dan die van Apple, als het nummer daar bekend is (op de testsite)
      if (a && mpOn() && !img._apple) { img._apple = true; artLook(a).then(u => { if (u && u !== src && img.isConnected) img.src = u; else img.replaceWith(ph()); }); return; }
      img.replaceWith(ph());
    });
    return img;
  }

  /* ---------- menuutje met de links (v0.36) ---------- */
  // Zelfde uiterlijk als het "gelezen door"-vakje. Opent door op het nummer te klikken of te tikken (of op de drie puntjes), niet alleen op de puntjes.
  let MENU = null; const SCR_EV = ['wheel', 'touchmove', 'keydown'];
  const hostFor = (el) => { const d = el.ownerDocument; return el.closest('dialog') || (d.fullscreenElement && d.fullscreenElement !== d.body ? d.fullscreenElement : null) || d.body; };
  function closeMenu() {
    const m = MENU; if (!m) return;
    MENU = null; clearInterval(m.w);
    m.doc.removeEventListener('pointerdown', m.out, true); m.doc.removeEventListener('keydown', m.key, true); m.doc.removeEventListener('scroll', m.scr, true); for (const ev of SCR_EV) m.doc.removeEventListener(ev, m.inp, true);
    m.el.remove(); m.anchor.classList.remove('open'); m.anchor.setAttribute('aria-expanded', 'false');
  }
  // algemeen vakje onder een knop (links bij een nummer, of de statistiek bij de muziekbadge); makeEl bouwt het vakje
  function openPanel(anchor, makeEl, onOpen) {
    if (MENU && MENU.anchor === anchor) { closeMenu(); return; }
    closeMenu();
    const doc = anchor.ownerDocument, win = doc.defaultView || window;
    const el = makeEl();
    el.addEventListener('click', e => e.stopPropagation());
    hostFor(anchor).append(el);
    // Popover (top layer): een profielvenster is een <dialog> met overflow en animatie, daarin zou een los vakje worden afgeknipt of verschoven
    try { el.showPopover?.(); } catch { /* oudere browser: gewoon een los vakje */ }
    const place = () => {
      const main = win === window, r = main ? zrect(anchor) : anchor.getBoundingClientRect(), w = main ? zrect(el) : el.getBoundingClientRect();
      const VW = main ? zvw() : win.innerWidth, VH = main ? zvh() : win.innerHeight;
      let top = r.bottom + 6; if (top + w.height > VH - 8) top = Math.max(8, r.top - w.height - 6);
      el.style.top = top + 'px'; el.style.left = Math.max(8, Math.min(r.right - w.width, VW - w.width - 8)) + 'px';
    };
    place();
    anchor.classList.add('open'); anchor.setAttribute('aria-expanded', 'true');
    const m = MENU = { el, anchor, doc };
    m.out = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closeMenu(); };
    m.key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeMenu(); anchor.focus?.(); } };
    // alleen sluiten als je zelf scrolt; de app scrolt ook vanzelf (songtekst, nieuw bericht) en dan blijft het vakje open, bij zijn knop
    let own = 0; m.inp = (e) => { if (e.type !== 'keydown' || /^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key)) own = Date.now(); };
    m.scr = (e) => { if (el.contains(e.target)) return; if (Date.now() - own < 1000) closeMenu(); else if (e.target.contains?.(anchor)) place(); };
    for (const ev of SCR_EV) doc.addEventListener(ev, m.inp, { capture: true, passive: true });
    doc.addEventListener('pointerdown', m.out, true); doc.addEventListener('keydown', m.key, true); doc.addEventListener('scroll', m.scr, true);
    m.w = setInterval(() => { if (!anchor.isConnected) closeMenu(); }, 1000);
    onOpen?.();
  }
  /* ---------- v1.2.3: nummer kopiëren (titel, artiest en album, geen link van één dienst) ---------- */
  // Infinitum kent alleen titel en artiest (+ hoes). Het album zoeken we op bij iTunes (dezelfde bron waar de desktopapp en de extensie
  // de hoes vandaan halen), al zodra het menu opengaat. Lukt dat niet (of is het geen echt nummer), dan kopiëren we titel en artiest.
  const ALB = new Map();
  const PV_OK = /^https:\/\/[a-z0-9.-]+\.(?:apple|mzstatic)\.com\/[^\s"'<>\\]{1,500}$/i;   // pb228: fragmenten komen alleen van Apple
  const norm = (v) => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)|\[.*?\]|feat\..*$/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  /* pb231: iTunes-verzoeken in een rij (hooguit 2 tegelijk). Een muziekprofiel vroeg tientallen hoesjes tegelijk op; Apple remde dat af of het duurde
     langer dan 4 seconden, en dan bleef het muzieknootje staan (terwijl het fragment later, bij één klik, wel lukte). Nu: in de rij, 10 seconden de tijd,
     bij een fout nog 2x opnieuw (na 2 en 6 seconden), en wat gevonden is wordt 14 dagen op dit apparaat onthouden. */
  // v2.2.317: met media=music stuurt Apple een iPhone en iPad door naar de Muziek-app (musics://...) en mislukt het zoeken. media=all met entity=song geeft precies dezelfde nummers, zonder doorsturen
  const IT_ZOEK = 'https://itunes.apple.com/search?media=all&entity=song';
  const IT_Q = [], IT_MAX = 2, IT_KEY = 'inf_itunes_v1', IT_DAYS = 14 * 864e5;
  let itRun = 0, itMem = null;
  /* pb257: Apple staat zo'n 20 zoekopdrachten per minuut toe (anders blokkeert het het hele adres). Hoezen voor lijsten komen nu van Deezer;
     Apple is er voor de fragmenten. Hooguit 4 achter elkaar, daarna 1 per 3,2 seconden. Waar je op klikt gaat voor (vooraan in de rij). */
  const IT_TOK = { n: 4, at: Date.now() }, IT_EVERY = 3200;
  let itWait = 0;
  function itPump() {
    while (itRun < IT_MAX && IT_Q.length) {
      IT_TOK.n = Math.min(4, IT_TOK.n + (Date.now() - IT_TOK.at) / IT_EVERY); IT_TOK.at = Date.now();
      if (IT_TOK.n < 1) { if (!itWait) itWait = setTimeout(() => { itWait = 0; itPump(); }, Math.ceil((1 - IT_TOK.n) * IT_EVERY)); return; }
      IT_TOK.n -= 1;
      const job = IT_Q.shift(); itRun++;
      fetch(job.url, AbortSignal.timeout ? { signal: AbortSignal.timeout(10000) } : {})
        .then(r => { if (r.status === 403 || r.status === 429) { itBlock(); throw Object.assign(new Error('iTunes ' + r.status), { blocked: true }); } if (!r.ok) throw new Error('iTunes ' + r.status); return r.json(); })
        .then(job.ok, job.no)
        .finally(() => { itRun--; setTimeout(itPump, 150); });
    }
  }
  /* pb256c: Apple blokkeert bij te veel verzoeken het hele (thuis)adres (403/429). Dan 30 minuten niets meer bij Apple vragen
     (anders blijft de blokkade staan) en de hoezen bij Deezer halen (via de server). Onthouden op dit apparaat. */
  const IT_PAUSE = 'inf_itunes_pause', IT_PAUSE_MS = 30 * 60000;
  const itPaused = () => { try { return Number(localStorage.getItem(IT_PAUSE)) > Date.now(); } catch { return false; } };
  const itBlock = () => { try { localStorage.setItem(IT_PAUSE, String(Date.now() + IT_PAUSE_MS)); } catch { /* privémodus */ } };
  // pb257: box = het opzoeken waar dit bij hoort; box.hot (je klikte erop) = vooraan in de rij
  const itGet = (url, box) => itPaused() ? Promise.reject(Object.assign(new Error(_t('iTunes pauze')), { blocked: true }))
    : new Promise((ok, no) => { const job = { url, ok, no, box }; if (box && box.hot) IT_Q.unshift(job); else IT_Q.push(job); itPump(); });
  const itHot = (box) => {   // pb257: je klikt op het fragment: wat daarvoor al in de rij stond naar voren
    if (!box || box.hot || box.done) return;
    box.hot = true;
    const mine = IT_Q.filter((j) => j.box === box);
    if (mine.length) { for (const j of mine) IT_Q.splice(IT_Q.indexOf(j), 1); IT_Q.unshift(...mine); }
  };
  const pause = (ms) => new Promise(r => setTimeout(r, ms));
  const again = (url, ms, box) => (e) => (e && e.blocked ? Promise.reject(e) : pause(ms).then(() => itGet(url, box)));   // geblokkeerd: niet nog eens proberen
  const itTry = (url, box) => itGet(url, box).catch(again(url, 2000, box)).catch(again(url, 6000, box));
  function itStore() {
    if (itMem) return itMem;
    try { itMem = JSON.parse(localStorage.getItem(IT_KEY) || '{}') || {}; } catch { itMem = {}; }
    const now = Date.now();
    for (const k of Object.keys(itMem)) if (!itMem[k] || !(now - itMem[k].at < IT_DAYS)) delete itMem[k];
    return itMem;
  }
  function itSave(k, v) {
    const m = itStore(); m[k] = Object.assign({ at: Date.now() }, v);
    const keys = Object.keys(m); if (keys.length > 1500) keys.sort((x, y) => m[x].at - m[y].at).slice(0, keys.length - 1500).forEach(x => delete m[x]);   // pb257: 1500 (lange afspeellijsten)
    try { localStorage.setItem(IT_KEY, JSON.stringify(m)); } catch { /* vol of privémodus: dan alleen voor nu */ }
  }
  /* pb256b: Deezer-hoezen via de server: één tegelijk en met wat ruimte ertussen (anders kan het adres van de server
     geblokkeerd worden, en dan doet geen enkele hoes het meer). Wat nergens te vinden is wordt 3 dagen onthouden. */
  const DZ_Q = [], MISS_DAYS = 3 * 864e5;
  // pb256d: fragment van Deezer (als Apple blokkeert of geen fragment heeft). Dat adres verloopt na een paar minuten: niet bewaren, vlak voor het afspelen vragen
  const PV_DZ = /^https:\/\/cdnt?-preview(?:-[a-z0-9]+)?\.dzcdn\.net\/[^\s"'<>\\]{1,700}$/, DZ_PV_LIFE = 8 * 60000;
  const pvFresh = (v) => (v && v.pv && !(v.pvDz && Date.now() - v.pvDz > DZ_PV_LIFE) ? v.pv : '');
  function pvDeezer(a, v) {
    if (!v || !mpOn() || !X.pbCall) return Promise.resolve('');   // v = null: Apple en Deezer hadden niets
    return dzGet(a).then((j) => { if (j && typeof j.pv === 'string' && PV_DZ.test(j.pv)) { v.pv = j.pv; v.pvDz = Date.now(); return j.pv; } return ''; }, () => '');
  }
  let dzRun = false;
  function dzPump() {
    if (dzRun || !DZ_Q.length) return;
    const job = DZ_Q.shift(); dzRun = true;
    amCall({ action: 'art', t: String(job.a.t || '').slice(0, 120), a: String(job.a.a || '').slice(0, 120) })
      .then(job.ok, job.no)
      .finally(() => setTimeout(() => { dzRun = false; dzPump(); }, 1100));
  }
  const dzGet = (a) => new Promise((ok, no) => { if (DZ_Q.length > 40) { no(new Error('te veel')); return; } DZ_Q.push({ a, ok, no }); dzPump(); });
  /* pb257: alleen een hoes (lijsten, muziekprofiel, statussen). Eerst wat dit apparaat al weet, dan Deezer via de server in groepjes van 10
     (voorheen één per seconde: een lange lijst duurde minuten), en alleen wat Deezer niet heeft nog bij Apple. */
  const ART_MEM = new Map(), DZB = { q: [], t: 0, busy: false, off: 0 };
  function artLook(a) {
    const mk = (String(a.a || '') + '|' + String(a.t || '')).toLowerCase();
    if (ART_MEM.has(mk)) return ART_MEM.get(mk);
    const known = itStore()[mk], box = ALB.get(a.a + '|' + a.t);
    const have = (known && !known.miss && ART_OK.test(known.art || '') && known.art) || (box && box.done && box.v && ART_OK.test(box.v.art || '') && box.v.art);
    let p;
    if (have) p = Promise.resolve(have);
    else if (known && known.miss && Date.now() - known.at < MISS_DAYS) p = Promise.resolve('');
    else if (!mpOn() || !X.pbCall) p = albumOf(a, true).p.then((v) => (v && v.art) || '');
    else p = dzMany(a).then((u) => {
      if (u) { const k2 = itStore()[mk]; itSave(mk, Object.assign({}, k2 && !k2.miss ? k2 : {}, { art: u, dz: 1 }, k2 && !k2.miss && k2.pv ? {} : { ao: 1 })); return u; }
      return albumOf(a, true, true).p.then((v) => (v && v.art) || '');   // Deezer heeft hem niet: Apple
    }, (e) => {
      if (e && e.old) return albumOf(a, true).p.then((v) => (v && v.art) || '');   // server nog zonder pb257: zoals vroeger (Apple, dan Deezer los)
      ART_MEM.delete(mk); return '';   // fout of te druk: later opnieuw
    });
    ART_MEM.set(mk, p);
    return p;
  }
  function dzMany(a) {
    if (Date.now() - DZB.off < 300000) return Promise.reject(Object.assign(new Error('oud'), { old: true }));
    return new Promise((ok, no) => { if (DZB.q.length > 400) { no(new Error('te veel')); return; } DZB.q.push({ t: String(a.t).slice(0, 120), a: String(a.a).slice(0, 120), ok, no, n: 0 }); dzbKick(); });
  }
  function dzbKick() { if (!DZB.busy && !DZB.t && DZB.q.length) DZB.t = setTimeout(dzbRun, 120); }   // even verzamelen wat er tegelijk in beeld komt
  function dzbRun() {
    DZB.t = 0;
    if (DZB.busy || !DZB.q.length) return;
    const jobs = DZB.q.splice(0, 10); DZB.busy = true;
    amCall({ action: 'art_many', items: jobs.map((j) => ({ t: j.t, a: j.a })) }).then((r) => {
      if (r && r.busy) { DZB.q.unshift(...jobs); return 1100; }
      if (!r || !r.ok || !Array.isArray(r.arts)) throw new Error('art_many');
      jobs.forEach((j, i) => {
        const u = r.arts[i];
        if (u === null) { if (++j.n < 3) DZB.q.push(j); else j.no(new Error(_t('Deezer'))); }   // fout bij Deezer: straks nog eens
        else j.ok(typeof u === 'string' && ART_OK.test(u) && /dzcdn\.net\//.test(u) ? u : '');
      });
      return r.arts.some((u) => u === null) ? 4000 : 1050;
    }).catch((e) => {   // server kent het niet (nog geen pb257) of geeft een fout: 5 minuten de oude manier
      DZB.off = Date.now(); const all = jobs.concat(DZB.q.splice(0));
      all.forEach((j) => j.no(Object.assign(new Error('art_many'), { old: true }))); return 1000;
    })
      .then((ms) => setTimeout(() => { DZB.busy = false; dzbKick(); }, ms));
  }
  // pb228: any = ook zoeken als er geen hoes is (lijstjes in het muziekprofiel kennen geen hoes); geeft ook het fragment (pv) terug
  function albumOf(a, any, noDz) {   // pb257: noDz = Deezer is al gevraagd (artLook)
    const vid = !any && isVideo(a), k = (vid ? 'v|' : '') + a.a + '|' + a.t;
    if (ALB.has(k)) return ALB.get(k);
    const box = { done: false, v: null };
    const mk = (a.a + '|' + a.t).toLowerCase(), known = vid ? null : itStore()[mk];
    if (known && known.miss && Date.now() - known.at < MISS_DAYS) { box.done = true; box.v = null; box.p = Promise.resolve(null); ALB.set(k, box); return box; }   // pb256b: niet gevonden (Apple en Deezer): 3 dagen niet opnieuw vragen
    // pb256e: eerst Apple: hoes van Deezer (Apple blokkeerde toen)? Na een uur weer bij Apple proberen (dan ook het fragment van Apple)
    const retryApple = known && known.dz && !itPaused() && !(Date.now() - known.at < 3600e3);
    // pb257: ao = alleen een hoes van Deezer (voor een lijst): voor het fragment dan toch eerst Apple
    if (known && !known.miss && !retryApple && !known.ao) { const v = { al: known.al || '', y: known.y || '', pv: PV_OK.test(known.pv || '') ? known.pv : '', art: /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//i.test(known.art || '') || (/dzcdn\.net\//.test(known.art || '') && ART_OK.test(known.art)) ? known.art : '' }; box.done = true; box.v = v; box.p = Promise.resolve(v); ALB.set(k, box); return box; }
    // pb255f: niets gevonden met titel + artiest? Dan nog eens met een kalere titel (zonder (feat. ...), [..], - Remastered) en alleen de eerste artiest,
    // en als laatste alleen die titel (de artiest moet dan wel kloppen). Zo vindt hij ook nummers met meerdere artiesten of een lange titel.
    const low = (v) => String(v || '').toLowerCase().trim(), t = norm(a.t), ar = norm(a.a);
    const ar1 = norm(String(a.a || '').split(/\s*(?:,|&|\bx\b|\bfeat\.?|\bft\.?|\bwith\b|\band\b)\s*/i)[0]) || ar;
    const bareT = String(a.t || '').replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s+-\s+.*$/, '').replace(/\s+/g, ' ').trim() || a.t;
    const score = (r) => {
      const rt = norm(r.trackName), ra = norm(r.artistName);
      if (!rt || !ra || !(ra.includes(ar) || ar.includes(ra) || ra.includes(ar1) || ar1.includes(ra))) return 0;
      return low(r.trackName) === low(a.t) ? 3 : rt === t ? 2 : rt.startsWith(t) || t.startsWith(rt) ? 1 : 0;
    };
    const pick = (j) => { let hit = null, best = 0; for (const r of j && Array.isArray(j.results) ? j.results : []) { const sc = score(r); if (sc > best) { best = sc; hit = r; } } return hit; };
    let itErr = false;   // pb256c: Apple gaf een fout (of blokkeert): dan toch Deezer proberen, maar 'niet gevonden' niet onthouden
    const q = (term) => itTry(IT_ZOEK + '&limit=10&term=' + encodeURIComponent(term), box).then(pick, (e) => { itErr = true; if (e && e.blocked) throw e; return null; });
    const terms = [a.a + ' ' + a.t, ar1 + ' ' + bareT, bareT].filter((x, i, l) => x && x.trim() && l.indexOf(x) === i).slice(0, noDz ? 1 : 3);   // pb257: Deezer had niets: Apple nog één keer (niet drie: Apple telt elke vraag)
    box.p = vid ? Promise.resolve(null) : terms.reduce((pr, term) => pr.then((hit) => hit || q(term)), Promise.resolve(null)).catch(() => null)   // pb229: een fout (te veel verzoeken) niet onthouden: later opnieuw
      .then(hit => {
        return hit ? { al: hit.collectionName ? clTxt(hit.collectionName, 120) : '', y: /^\d{4}/.test(hit.releaseDate || '') ? hit.releaseDate.slice(0, 4) : '', pv: PV_OK.test(hit.previewUrl || '') ? hit.previewUrl : '',
          art: /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\/[^\s"'<>\\]{1,400}$/i.test(hit.artworkUrl100 || '') ? hit.artworkUrl100.replace(/\/100x100bb\./, '/200x200bb.') : '' } : null;
      }).then(v => {   // pb256: Apple heeft geen hoes? Dan vraagt de server het bij Deezer na (Deezer zelf mag de browser niet direct vragen)
        if (!(v && v.art) && known && known.ao && ART_OK.test(known.art || '')) v = Object.assign({ al: '', y: '', pv: '' }, v || {}, { art: known.art, dz: 1 });   // pb257: de hoes van Deezer die we al hadden
        if (noDz && !v && !itErr) itSave(mk, { miss: 1 });   // pb257: Deezer en Apple hebben hem allebei niet
        if ((v && v.art) || !any || noDz || !mpOn() || !X.pbCall) return v;
        return dzGet(a).then(j => {
          if (j && typeof j.art === 'string' && ART_OK.test(j.art)) return Object.assign({ al: '', y: '', pv: '' }, v || {}, { art: j.art, dz: 1 }, !(v && v.pv) && typeof j.pv === 'string' && PV_DZ.test(j.pv) ? { pv: j.pv, pvDz: Date.now() } : {});
          if (j && j.ok === false && !j.busy && !itErr && !(v && v.pv)) itSave(mk, { miss: 1 });   // pb256b: echt nergens: onthouden, niet steeds opnieuw vragen
          return v;
        }, () => v);
      }).then(v => { if (v && (v.art || v.pv)) itSave(mk, v.pvDz ? Object.assign({}, v, { pv: '', pvDz: 0 }) : v); else if (itErr) ALB.delete(k); return v; })   // Deezer-fragment niet bewaren (verloopt)   // pb256c: fout bij Apple en niets: later opnieuw
      .catch(() => { ALB.delete(k); return null; })
      .then(v => { box.done = true; box.v = v; return v; });
    ALB.set(k, box);
    return box;
  }
  const copyText = (a, al) => a.t + ' \u2013 ' + a.a + (al && al.al ? ' \u00B7 ' + al.al + (al.y ? ' (' + al.y + ')' : '') : '');
  async function copyTrack(a, row) {
    const box = albumOf(a), nav = row.ownerDocument.defaultView?.navigator || navigator;
    let ok = false;
    try {
      if (box.done) await nav.clipboard.writeText(copyText(a, box.v));
      // nog niet binnen: Safari staat kopiëren na wachten alleen toe via een ClipboardItem met een belofte
      else if (window.ClipboardItem && nav.clipboard.write) await nav.clipboard.write([new ClipboardItem({ 'text/plain': box.p.then(v => new Blob([copyText(a, v)], { type: 'text/plain' })) })]);
      else await nav.clipboard.writeText(copyText(a, await box.p));
      ok = true;
    } catch {
      try { await nav.clipboard.writeText(copyText(a, box.v)); ok = true; } catch {}
    }
    const lab = row.querySelector('span:last-child');
    if (lab) lab.textContent = ok ? _t('Gekopieerd') : _t('Kopiëren lukte niet');
    row.classList.toggle('done', ok);
    setTimeout(closeMenu, ok ? 700 : 1500);
  }
  const COPY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>';
  function copyRow(a) {
    const row = h('button', { class: 'who-row cm-item cm-copy', type: 'button', role: 'menuitem', title: _t('Titel, artiest en album kopiëren') },
      h('span', { class: 'svc cp', html: COPY_SVG }), h('span', { text: _t('Kopiëren') }));
    row.addEventListener('click', (e) => { e.preventDefault(); copyTrack(a, row); });
    return row;
  }
  /* ---------- pb228: fragment van 30 seconden, zoals bij Spotify gratis ----------
     Muis op een nummer = afspeelknop (op een telefoon staat de knop er altijd). Het fragment komt van Apple: dezelfde iTunes-zoekopdracht als voor
     het album bij Kopiëren geeft bij bijna elk nummer een previewUrl van 30 seconden (gratis, zonder account). Er speelt er altijd maar één;
     nog een keer klikken = stoppen. Staat de knop nergens meer in beeld (venster dicht), dan stopt het fragment. */
  const PV = { au: null, k: '', state: '', gone: 0, raf: 0 };   // state: '' | 'load' | 'play'
  const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" fill="currentColor"/></svg>';
  const PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>';
  // pb255: echt (kort) stil geluid. Het oude was leeg; dan 'ontgrendelde' de iPhone de speler niet en mocht het fragment na het opzoeken niet spelen.
  const PV_SILENT = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
  const pvKey = (a) => String(a.t || '').toLowerCase().trim() + '|' + String(a.a || '').toLowerCase().trim();
  const pvBtns = () => document.querySelectorAll('.pv-btn');
  function pvLook(b) {
    const on = b._pvk === PV.k && !!PV.state, st = on ? PV.state : '';
    if (b._st === st) return;
    b._st = st;
    b.classList.toggle('on', on); b.classList.toggle('load', st === 'load');
    b.innerHTML = st === 'play' ? PAUSE_SVG : PLAY_SVG;
    const t = st === 'load' ? _t('Fragment laden…') : st ? _t('Fragment stoppen') : _t('Fragment van 30 seconden afspelen');
    b.setAttribute('aria-label', t); b.title = t;
    if (!on) { b.style.removeProperty('--pv'); b.removeAttribute('data-left'); }
  }
  function pvPaint() { pvBtns().forEach(pvLook); }
  function pvStop() {
    if (PV.au) { try { PV.au.pause(); PV.au.removeAttribute('src'); PV.au.load(); } catch {} }   // pb232: helemaal loslaten: dan gaan de play/pauze-toetsen weer naar je eigen muziek-app
    cancelAnimationFrame(PV.raf); PV.raf = 0;
    PV.k = ''; PV.state = ''; PV.gone = 0; pvPaint();
  }
  function pvAudio() {
    if (PV.au) return PV.au;
    const au = PV.au = new Audio();
    au.preload = 'auto'; au.volume = 0.7;
    au.addEventListener('ended', () => { if (PV.state === 'play') pvStop(); });   // pb229: niet het stille startgeluidje (dat stopte het fragment al voor het begon: 2x klikken)
    return au;
  }
  // pb229: de ring loopt vloeiend mee (elk beeld), en er staat hoeveel seconden er nog over zijn
  function pvTick() {
    const au = PV.au;
    if (!au || PV.state !== 'play') { PV.raf = 0; return; }
    const d = Number(au.duration) || 30, p = Math.min(1, (au.currentTime || 0) / d), left = String(Math.max(0, Math.ceil(d - (au.currentTime || 0))));
    let seen = false;
    pvBtns().forEach(b => {
      if (b._pvk !== PV.k) return;
      if (b.getClientRects().length) seen = true;
      b.style.setProperty('--pv', (p * 360).toFixed(1) + 'deg');
      if (b.dataset.left !== left) b.dataset.left = left;
    });
    if (seen) PV.gone = 0; else if (!PV.gone) PV.gone = Date.now(); else if (Date.now() - PV.gone > 1500) { pvStop(); return; }   // knop weg (venster dicht): stoppen
    PV.raf = requestAnimationFrame(pvTick);
  }
  function pvToggle(a, btn) {
    const k = pvKey(a);
    if (PV.k === k && PV.state) { pvStop(); return; }
    pvStop();
    try { window.dispatchEvent(new CustomEvent('inf-pv')); } catch {}   // pb238: een video-preview (muziekprofiel) gaat dan dicht
    PV.k = k; PV.state = 'load'; pvPaint();
    const au = pvAudio(), box = albumOf(a, true);
    itHot(box);   // pb257: dit eerst bij Apple
    const go = (pv) => {
      if (PV.k !== k) return;
      if (!pv) { pvStop(); btn.classList.add('none'); toast(_t('Geen fragment gevonden voor dit nummer.')); return; }
      au.src = pv;
      au.play().then(() => { if (PV.k === k) { PV.state = 'play'; pvPaint(); cancelAnimationFrame(PV.raf); PV.raf = requestAnimationFrame(pvTick); } })
        .catch(() => { if (PV.k === k) { pvStop(); toast(_t('Afspelen lukte niet. Tik nog een keer.')); } });
    };
    if (box.done && pvFresh(box.v)) { go(pvFresh(box.v)); return; }   // pb255: al bekend: meteen in de klik afspelen (telefoons staan dat altijd toe)
    try { au.src = PV_SILENT; au.play().catch(() => {}); } catch {}   // Safari: afspelen mag alleen direct na de klik; zo blijft de speler 'ontgrendeld' tot het fragment er is
    box.p.then((v) => pvFresh(v) || pvDeezer(a, v)).then(go);   // pb256d: geen (vers) fragment? Dan bij Deezer
  }
  // pb255: op een telefoon (geen muis om eroverheen te gaan) de fragmenten in beeld alvast rustig opzoeken, dan start een tik meteen
  const PV_TOUCH = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
  const PVQ = { list: [], busy: false, n: 0 };
  const PV_SEEN = PV_TOUCH && typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { PV_SEEN.unobserve(e.target); PVQ.list.push(e.target); }
    pvQueue();
  }, { rootMargin: '100px' }) : null;
  function pvQueue() {
    if (PVQ.busy || !PVQ.list.length || PVQ.n >= 60) return;
    const b = PVQ.list.shift();
    if (!b.isConnected || !b._pva) { pvQueue(); return; }
    const box = albumOf(b._pva, true);
    if (box.done) { pvQueue(); return; }
    PVQ.busy = true; PVQ.n++;
    box.p.finally(() => setTimeout(() => { PVQ.busy = false; pvQueue(); }, 3000));   // Apple staat maar zo'n 20 zoekopdrachten per minuut toe
  }
  // a = { t, a } (titel, artiest). cls = extra klasse. tag 'span' voor een knop in een andere knop (gesprekkenlijst)
  function pvBtn(a, cls, tag) {
    const b = h(tag || 'button', { class: 'pv-btn' + (cls ? ' ' + cls : ''), role: tag === 'span' ? 'button' : null, type: tag === 'span' ? null : 'button', tabindex: tag === 'span' ? '-1' : null });
    b._pvk = pvKey(a); b._pva = { t: a.t, a: a.a, i: a.i };
    b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); pvToggle(b._pva, b); });
    b.addEventListener('pointerdown', e => e.stopPropagation());
    b.addEventListener('pointerenter', () => { clearTimeout(b._hov); b._hov = setTimeout(() => albumOf(b._pva, true), 250); });   // pb229: alvast opzoeken als de muis erop blijft, dan start het meteen. pb257: niet bij langs schuiven (Apple telt elke vraag)
    b.addEventListener('pointerleave', () => clearTimeout(b._hov));
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
    pvLook(b);
    if (PV_SEEN) setTimeout(() => { if (b.isConnected) PV_SEEN.observe(b); }, 0);
    return b;
  }
  const pvOk = (a) => !!a && !!a.t && !!a.a && !isVideo(a) && mpOn();   // pb229: net als het muziekprofiel eerst alleen op de testsite
  // hoesje met de afspeelknop erop
  const artPv = (a, art) => (pvOk(a) ? h('span', { class: 'pf-artw' }, art, pvBtn(a)) : art);

  function openMenu(anchor, a, onOpen) {
    if (okLink(a.u)) { closeMenu(); window.open(a.u, '_blank', 'noopener,noreferrer'); return; }   // pb66: een directe link? Dan meteen naar het nummer, geen menu
    albumOf(a);   // album alvast opzoeken, dan is het er als je op Kopiëren klikt
    openPanel(anchor, () => {
      const vid = isVideo(a);
      const rows = trackLinks(a).map(([id, u]) => { const r = linkEl(id, u, 'who-row cm-item', a); r.addEventListener('click', () => setTimeout(closeMenu, 0)); return r; });
      rows.push(copyRow(a));
      return h('div', { class: 'who cm-menu', role: 'menu', popover: 'manual', 'aria-label': _t('Nummer openen of zoeken') },
        h('div', { class: 'who-h', text: vid ? _t('Zoeken') : _t('Open in') }),
        h('div', { class: 'who-list' }, rows),
        vid ? h('div', { class: 'cm-why' }, h('b', { text: _t('Waarom een web-icoon?') }), h('span', { text: _t(WHY) })) : null);
    }, onOpen);
  }

  /* ---------- muziekbadge (v0.36) ---------- */
  // Staat op je profiel zodra Infinitum minstens 1 nummer van je heeft geregistreerd (users/{uid}.music.n >= 1). Klikken toont hoeveel uur en hoeveel nummers.
  const fmtN = (n) => Number(n).toLocaleString('nl-NL');
  function fmtTime(ms) {
    const min = Math.floor(Math.max(0, ms) / 60000);
    if (min < 60) return min + _t(' min');
    const hr = min / 60;   // v2.4.1: vanaf 100 uur hele uren (geen "123,5 uur")
    return (hr >= 100 ? Math.floor(hr) : hr).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + _t(' uur');
  }
  const mpOn = () => !!(X.mpOn && X.mpOn() && X.openMusicProfile);   // pb222: muziekprofiel (eerst alleen op de testsite)
  function statsPanel(n, ms, uid) {
    return h('div', { class: 'who cm-menu mus-pop', role: 'dialog', popover: 'manual', 'aria-label': _t('Muziek geluisterd via Infinitum') },
      h('div', { class: 'who-h', text: _t('Geluisterd via Infinitum') }),
      h('div', { class: 'mus-stats' },
        h('div', { class: 'mus-s' }, h('b', { text: fmtTime(ms) }), h('small', { text: _t('luistertijd') })),
        h('div', { class: 'mus-s' }, h('b', { text: fmtN(n) }), h('small', { text: n === 1 ? _t('nummer') : _t('nummers') }))),
      h('div', { class: 'cm-why' }, h('span', { text: _t('Alleen muziek die Infinitum heeft geregistreerd (via je gekoppelde muziekdienst). Een nummer telt mee als je er minstens de helft van hebt geluisterd. De tijd is bij benadering.') })),
      uid && mpOn() ? h('button', { class: 'ghost sm mus-more', type: 'button', text: _t('Meer: muziekprofiel'), onclick: (e) => { e.stopPropagation(); closeMenu(); X.openMusicProfile(uid); } }) : null);
  }
  function badge(uid, prof) {
    const m = prof && prof.music, n = Math.floor(Number(m && m.n)) || 0;
    if (n < 1) return null;
    const ms = Math.max(0, Number(m.ms) || 0);
    const el = h('button', { class: 'badge music-badge', type: 'button', style: '--c:#ff62d3', title: _t('Klik om te zien hoeveel er is geluisterd'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false' },
      h('span', { class: 'bd-ic', text: NOTE }), h('b', { text: _t('Muziek') }));
    el.addEventListener('click', e => { e.stopPropagation(); openPanel(el, () => statsPanel(n, ms, uid)); });
    return el;
  }
  // het nummer als kaartje: hoes, titel, artiest en drie puntjes. Klikken ergens op het kaartje opent het menuutje.
  // pb61: balk met positie en duur (alleen als de Desktopapp die doorgeeft). Loopt elke seconde mee; bij pauze staat hij stil.
  const fmtClock = (ms) => { const s = Math.floor(Math.max(0, ms) / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = String(s % 60).padStart(2, '0'); return h > 0 ? h + ':' + String(m).padStart(2, '0') + ':' + z : m + ':' + z; };   // pb68: 1:46:41 bij uren
  function progEl(a, uid) {
    if (!(Number(a.d) > 0)) return null;
    const fill = h('i'), t1 = h('span', { text: '0:00' }), t2 = h('span', { text: fmtClock(a.d) });
    const bar = h('div', { class: 'pf-prog', role: 'progressbar', 'aria-label': _t('Positie in het nummer') }, h('div', { class: 'pf-bar' }, fill), h('div', { class: 'pf-times' }, t1, t2));
    let cur = a, waits = 0;
    const paint = () => {
      if (uid) { const n = activityOf(uid, null, true); if (n && n.t === a.t && n.a === a.a && Number(n.d) > 0) cur = n; }   // het nieuwste uit het profiel (gesprongen, pauze)
      const d = Number(cur.d) || 0, p = (uid ? eigenPos(uid, cur) : null) ?? posNow(cur, nu());
      fill.style.width = (d ? p / d * 100 : 0).toFixed(1) + '%'; t1.textContent = fmtClock(p); t2.textContent = fmtClock(d);
      bar.classList.toggle('paused', cur.pl === false);
    };
    paint();
    const iv = setInterval(() => { if (bar.isConnected) { waits = 99; paint(); } else if (waits === 99 || ++waits > 6) clearInterval(iv); }, 1000);
    return bar;
  }
  function trackCard(a, onOpen, uid, noProf) {
    const prof = !noProf && uid && mpOn();   // pb222: het kaartje opent het muziekprofiel (daar staan de links bij het nummer)
    const card = h('div', { class: 'pf-track', role: 'button', tabindex: '0', 'aria-haspopup': prof ? 'dialog' : okLink(a.u) ? null : 'menu', 'aria-expanded': prof || okLink(a.u) ? null : 'false', title: prof ? _t('Klik voor het muziekprofiel, met de songtekst') : okLink(a.u) ? _t('Klik om dit nummer meteen te openen') : isVideo(a) ? _t('Waarom een web-icoon? {0}', _t(WHY)) : _t('Klik om het nummer te openen') },
      artPv(a, artEl(a.i, 'pf-art', a)), h('div', { class: 'pf-track-t' }, mq('b', a.t), mq('small', a.a), progEl(a, uid)), prof ? h('span', { class: 'pf-go', 'aria-hidden': 'true', text: '\u203A' }) : okLink(a.u) ? null : h('span', { class: 'pf-go', 'aria-hidden': 'true', text: '\u22EF' }));   // v1.2.3: YouTube opent meteen, dus geen puntjes
    const go = () => { if (prof) { closeMenu(); X.openMusicProfile(uid, X.profileBack ? X.profileBack(uid) : null); } else openMenu(card, a, onOpen); };
    card.addEventListener('click', e => { e.stopPropagation(); go(); });
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(); } });
    if (uid && X.skinTrack) X.skinTrack(card, uid, a);   // Sparks stap 14: muziekstatus-skin van deze persoon (app.js)
    return card;
  }
  // blok in het profielvenster
  // v2.4.37: live = het blok volgt het profiel (ander nummer, pauze, gestopt) zolang het venster open is (zie paintAll)
  function profileBlock(uid, data, live) {
    const a = activityOf(uid, data, true);
    if (!a && !live) return null;
    const box = h('div', { class: 'pf-sec pf-music', 'data-uid': uid });
    if (live) box.dataset.live = '1';
    fillPf(box, a);
    return box;
  }
  const pfKey = (a) => (a ? [a.t, a.a, a.pl === false ? 0 : 1, a.dj || '', a.nt || '', a.na || '', a.nm ? 1 : 0, a.i || '', a.src || ''].join('|') : '');
  function fillPf(box, a) {
    box.dataset.k = pfKey(a);
    box.style.display = a ? '' : 'none';
    if (!a) { box.replaceChildren(); return; }
    box.replaceChildren(...[h('h4', { text: a.dj ? _t('Draait nu') : a.pl === false ? _t('Gepauzeerd') : _t('Luistert nu naar') }), trackCard(a, undefined, box.dataset.uid), djEl(a), approxEl(box.dataset.uid, a), X.jam?.().knop(box.dataset.uid)].filter(Boolean));
  }
  function paintPf(box) {
    const a = activityOf(box.dataset.uid, null, true);
    if (pfKey(a) !== box.dataset.k) fillPf(box, a);
  }
  // 1.1.19: DJ-app: in welke app, en het nummer waar je naartoe mixt (of dat klaarstaat)
  function djEl(a) {
    if (!a.dj) return null;
    const kids = [h('p', { class: 'pf-dj-src', text: _t('{0} Draait in {1}', DJ_IC, DJN[a.dj]) })];
    if (a.nt) kids.push(h('div', { class: 'pf-dj-n' + (a.nm ? ' mix' : ''), title: _t(DJ_WHY) },
      h('span', { class: 'pf-dj-l', text: a.nm ? _t('\u21C4 Mixt naar') : _t('\u2192 Volgende') }),
      h('span', { class: 'pf-dj-t' }, mq('b', a.nt), mq('small', a.na)), mpOn() ? pvBtn({ t: a.nt, a: a.na }, 'pv-dj') : null));
    return h('div', { class: 'pf-dj' }, kids);
  }


  /* ---------- muzieknootje in gesprekken en streams (v0.36) ---------- */
  // Klein nootje bij iemands naam of op diens stream (naast het label Scherp/Vloeiend). Muis erboven (of tikken op een telefoon) = pop-up met
  // hoes, titel, artiest en de links. Alleen zichtbaar als die persoon nu muziek luistert (zelfde regels als de rest van de muziekstatus).
  const HOVER = window.matchMedia ? matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  function placeCm(el) {   // schuif het nootje naast het label Scherp/Vloeiend (dat verschilt van breedte)
    const p = el.parentElement;
    if (!p || el.classList.contains('inl')) return;
    const b = p.querySelector(':scope > .vr-mode');
    el.style.setProperty('--cm-x', b ? (b.offsetWidth + 6) + 'px' : '0px');
  }
  const popKey = (a) => a.t + '|' + a.a + '|' + (a.i || '') + '|' + (a.pl === false ? 'p' : '') + '|' + (Number(a.d) > 0 ? 'd' : '') + '|' + (a.src || '') + '|' + (a.dj || '') + '|' + (a.nt || '') + '|' + (a.na || '') + '|' + (a.nm ? 'm' : '');
  function fillPop(pop, a, el) {
    pop.dataset.k = popKey(a);
    pop.replaceChildren(trackCard(a, () => { el._pin = true; clearTimeout(el._cmT); }, el.dataset.uid), djEl(a) || '', approxEl(el.dataset.uid, a) || '', stageOk() ? showBtn(el.dataset.uid, a) : '');   // menuutje open = pop-up blijft staan
  }

  /* ---------- pb239: songtekst of video van iemand tonen in het gesprek ----------
     In de pop-up van het nootje: "Songtekst tonen" (of "Video tonen" bij YouTube). Bij jezelf staat er een knopje naast je eigen nootje (één klik),
     en dat blijft onthouden. Plek: in de zwarte balken naast of boven een stream (eerst de stream van die persoon zelf); zijn die er niet
     (of te smal), dan rechtsonder in een lege hoek van het gesprek. Het muziekprofiel (musicprofile.js) maakt de inhoud. Alleen waar het
     muziekprofiel aan staat (testsite). */
  const STG = { on: new Set(), els: new Map(), badges: new Set(), timer: 0 };
  const STG_ME = 'inf-stage-me';
  const stageOk = () => mpOn() && typeof X.mpStage === 'function';
  const meShown = () => { try { return localStorage.getItem(STG_ME) === '1'; } catch { return false; } };
  const isShown = (uid) => (uid === S.me?.uid ? meShown() : STG.on.has(uid));
  const LYR_IC = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h11M4 11h16M4 16h9"/><path d="M17 14v6"/><circle cx="15.5" cy="20" r="1.6" fill="currentColor"/></svg>';
  const isYt = (a) => !!(a && typeof a.u === 'string' && /^https:\/\/(?:www|music)\.youtube\.com\/watch\?v=/.test(a.u));
  const showText = (uid, a) => (isShown(uid) ? _t('Niet meer tonen in het gesprek') : isYt(a) ? _t('Video tonen in het gesprek') : _t('Songtekst tonen in het gesprek'));
  function showBtn(uid, a) {
    const b = h('button', { class: 'ghost sm cm-show', type: 'button', 'data-uid': uid });
    const paint = () => { const on = isShown(uid); b.innerHTML = LYR_IC + '<span></span>'; b.lastChild.textContent = showText(uid, a); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
    b._paint = paint; paint();
    b.addEventListener('click', (e) => { e.stopPropagation(); setShown(uid, !isShown(uid)); });
    return b;
  }
  function setShown(uid, on) {
    if (uid === S.me?.uid) { try { if (on) localStorage.setItem(STG_ME, '1'); else localStorage.removeItem(STG_ME); } catch {} }
    else if (on) STG.on.add(uid); else STG.on.delete(uid);
    for (const d of new Set([document, ...[...STG.badges].map((b) => b.ownerDocument)])) d?.querySelectorAll('.cm-show[data-uid], .cm-tog[data-uid]').forEach((x) => { if (x.dataset.uid === uid) x._paint?.(); });
    stageTick();
  }
  /* pb242: zelf een plek kiezen (slepen) en de grootte (hoekje), per persoon onthouden; dubbelklik op het greepje = weer automatisch */
  const STG_POS = 'inf-stage-pos';
  const stPos = () => { try { const o = JSON.parse(localStorage.getItem(STG_POS) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
  const stPosSet = (uid, v) => { const o = stPos(); if (v) o[uid] = v; else delete o[uid]; try { localStorage.setItem(STG_POS, JSON.stringify(o)); } catch {} };
  function stageGrab(uid, e, mode) {
    if (mode === 'reset') { stPosSet(uid, null); stageTick(); return; }
    const wrap = STG.els.get(uid); if (!wrap) return;
    e.preventDefault();
    const doc = wrap.ownerDocument, win = doc.defaultView || window, main = win === window;
    const P = (v) => (main ? zp(v) : v), VW = () => (main ? zvw() : win.innerWidth), VH = () => (main ? zvh() : win.innerHeight);
    const r0 = { x: parseFloat(wrap.style.left) || 0, y: parseFloat(wrap.style.top) || 0, w: parseFloat(wrap.style.width) || 240, h: parseFloat(wrap.style.height) || 180 };
    const sx = P(e.clientX), sy = P(e.clientY), tgt = e.currentTarget;
    let r = Object.assign({}, r0);
    try { tgt.setPointerCapture(e.pointerId); } catch {}
    wrap.classList.add('drag', 'free'); wrap.classList.remove('side', 'low', 'float');
    const move = (ev) => {
      const dx = P(ev.clientX) - sx, dy = P(ev.clientY) - sy, vw = VW(), vh = VH();
      if (mode === 'size') { r.w = Math.max(160, Math.min(r0.w + dx, vw - r0.x - 4)); r.h = Math.max(100, Math.min(r0.h + dy, vh - r0.y - 4)); }
      else { r.x = Math.max(4, Math.min(r0.x + dx, vw - r0.w - 4)); r.y = Math.max(4, Math.min(r0.y + dy, vh - r0.h - 4)); }
      Object.assign(wrap.style, { left: Math.round(r.x) + 'px', top: Math.round(r.y) + 'px', width: Math.round(r.w) + 'px', height: Math.round(r.h) + 'px' });
      wrap.classList.toggle('tiny', Math.min(r.w, r.h) < 150);
    };
    const up = () => {
      tgt.removeEventListener('pointermove', move); tgt.removeEventListener('pointerup', up); tgt.removeEventListener('pointercancel', up);
      wrap.classList.remove('drag');
      const vw = VW(), vh = VH();
      stPosSet(uid, { x: r.x / vw, y: r.y / vh, w: r.w / vw, h: r.h / vh });
      stageTick();
    };
    tgt.addEventListener('pointermove', move); tgt.addEventListener('pointerup', up); tgt.addEventListener('pointercancel', up);
  }
  function stageRemove(uid) { const w = STG.els.get(uid); if (w) { w.remove(); STG.els.delete(uid); } }
  // waar is plek? Zwarte balken van een stream (video met object-fit: contain), anders een lege hoek van het gesprek
  function slotFor(b, uid) {
    const doc = b.ownerDocument, main = (doc.defaultView || window) === window, rect = (el) => (main ? zrect(el) : el.getBoundingClientRect());
    const vids = [];
    const own = !b.classList.contains('inl') ? b.parentElement?.querySelector(':scope > video') : null;
    if (own) vids.push(own);
    for (const o of STG.badges) if (o.isConnected && o.ownerDocument === doc && !o.classList.contains('inl')) { const v = o.parentElement?.querySelector(':scope > video'); if (v && !vids.includes(v)) vids.push(v); }
    for (const v of vids) {
      if (!v.videoWidth || !v.videoHeight || !v.getClientRects().length) continue;
      const fit = (v.ownerDocument.defaultView || window).getComputedStyle(v).objectFit;
      if (fit === 'cover' || fit === 'fill') continue;
      const r = rect(v), sc = Math.min(r.width / v.videoWidth, r.height / v.videoHeight), sx = (r.width - v.videoWidth * sc) / 2, sy = (r.height - v.videoHeight * sc) / 2;
      if (sx >= 150) return { key: 'v' + vids.indexOf(v) + 's', kind: 'side', x: r.right - sx + 6, y: r.top + 38, w: sx - 12, h: r.height - 84 };   // rechts naast het beeld (boven het label, onder de knoppenbalk vrij)
      if (sy >= 110) return { key: 'v' + vids.indexOf(v) + 'l', kind: 'low', x: r.left + 8, y: r.top + 36, w: r.width - 16, h: sy - 42 };   // boven het beeld
    }
    // geen balken: rechtsonder in het gesprek (het grootste blok rond het nootje)
    let c = b.parentElement;
    while (c && c.parentElement && c !== doc.body) { const r = rect(c); if (r.width >= 420 && r.height >= 300) break; c = c.parentElement; }
    if (!c) return null;
    const r = rect(c), w = Math.min(340, Math.max(220, r.width * 0.36)), hh = Math.min(300, Math.max(170, r.height * 0.45));
    return { key: 'f', kind: 'float', x: r.right - w - 12, y: r.bottom - hh - 12, w, h: hh };
  }
  function stageTick() {
    const uids = new Set([...STG.on]); if (S.me?.uid && meShown()) uids.add(S.me.uid);
    for (const u of [...STG.els.keys()]) if (!uids.has(u)) stageRemove(u);
    for (const b of [...STG.badges]) if (!b.isConnected) STG.badges.delete(b);
    if (!uids.size || !stageOk()) { for (const u of [...STG.els.keys()]) stageRemove(u); clearInterval(STG.timer); STG.timer = 0; return; }
    if (!STG.timer) STG.timer = setInterval(stageTick, 500);
    const plan = [];
    for (const uid of uids) {
      const bs = [...STG.badges].filter((b) => b.dataset.uid === uid && !b.hidden && b.getClientRects().length);
      // pb244: staat het gesprek in een apart venster, dan daar (niet bij de deelnemers in het normale venster)
      const away = bs.filter((x) => x.ownerDocument !== document), pool = away.length ? away : bs;
      const b = pool.find((x) => !x.classList.contains('inl')) || pool[0];
      const slot = b && activityOf(uid) ? slotFor(b, uid) : null;
      if (!slot) { stageRemove(uid); continue; }
      plan.push({ uid, b, slot });
    }
    // meer mensen in dezelfde balk/hoek: die delen de ruimte (onder elkaar, of naast elkaar in een brede balk)
    const groups = {};
    for (const p of plan) { const k = (p.b.ownerDocument === document ? '' : 'x') + p.slot.key; (groups[k] = groups[k] || []).push(p); }
    for (const g of Object.values(groups)) g.forEach((p, i) => {
      const s0 = p.slot, n = g.length;
      let { x, y, w, h: hh } = s0;
      if (n > 1) { if (s0.kind === 'low') { w = (s0.w - (n - 1) * 8) / n; x = s0.x + i * (w + 8); } else if (s0.kind === 'side') { hh = (s0.h - (n - 1) * 8) / n; y = s0.y + i * (hh + 8); } else { y = s0.y - i * (s0.h + 10); } }
      let wrap = STG.els.get(p.uid);
      if (!wrap) { wrap = h('div', { class: 'cm-stage', 'data-uid': p.uid }, X.mpStage(p.uid, { onClose: () => setShown(p.uid, false), onGrab: (e, m) => stageGrab(p.uid, e, m) })); STG.els.set(p.uid, wrap); }
      if (wrap.classList.contains('drag')) return;   // pb242: wordt net versleept
      const host = hostFor(p.b);
      if (wrap.parentNode !== host) {
        const moved = wrap.ownerDocument !== host.ownerDocument;
        // pb242: verplaatsen zonder dat de video opnieuw laadt (moveBefore); kan dat niet, dan opnieuw vanaf waar de ander nu is
        let kept = false;
        if (!moved && wrap.isConnected && typeof host.moveBefore === 'function') { try { host.moveBefore(wrap, null); kept = true; } catch {} }
        if (!kept) { wrap.remove(); if (!moved) wrap.querySelectorAll('.mp-ylv').forEach((y) => y._fresh?.()); host.append(wrap); if (moved) wrap.firstChild?.mpRepaint?.(); }
      }
      const own = stPos()[p.uid];   // pb242: zelf neergezet
      if (own && [own.x, own.y, own.w, own.h].every(Number.isFinite)) {
        const win = host.ownerDocument.defaultView || window, main = win === window, vw = main ? zvw() : win.innerWidth, vh = main ? zvh() : win.innerHeight;
        w = Math.max(160, Math.min(own.w * vw, vw - 8)); hh = Math.max(100, Math.min(own.h * vh, vh - 8));
        x = Math.max(4, Math.min(own.x * vw, vw - w - 4)); y = Math.max(4, Math.min(own.y * vh, vh - hh - 4));
        wrap.className = 'cm-stage free' + (Math.min(w, hh) < 150 ? ' tiny' : '');
        Object.assign(wrap.style, { left: Math.round(x) + 'px', top: Math.round(y) + 'px', width: Math.round(w) + 'px', height: Math.round(hh) + 'px' });
        return;
      }
      wrap.className = 'cm-stage ' + s0.kind + (Math.min(w, hh) < 150 ? ' tiny' : '');
      Object.assign(wrap.style, { left: Math.round(x) + 'px', top: Math.round(y) + 'px', width: Math.max(120, Math.round(w)) + 'px', height: Math.max(70, Math.round(hh)) + 'px' });
    });
  }
  // bij jezelf: een knopje naast je eigen nootje, één klik = tonen of niet
  function togBtn(uid) {
    const b = h('button', { class: 'cm-tog', type: 'button', 'data-uid': uid, html: LYR_IC });
    const paint = () => { const on = isShown(uid), a = activityOf(uid); const t = on ? _t('Niet meer tonen in het gesprek') : isYt(a) ? _t('Jouw video tonen in het gesprek') : _t('Jouw songtekst tonen in het gesprek'); b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); };
    b._paint = paint; paint();
    b.addEventListener('click', (e) => { e.stopPropagation(); setShown(uid, !isShown(uid)); });
    ['dblclick', 'keydown'].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation()));
    return b;
  }
  function closePop(el) {
    const pop = el._pop; if (!pop) return;
    clearTimeout(el._cmT); clearInterval(el._cmW);
    if (MENU && pop.contains(MENU.anchor)) closeMenu();
    if (el._cmDoc) { el._cmDoc.removeEventListener('pointerdown', el._cmOut, true); el._cmDoc.removeEventListener('keydown', el._cmKey, true); }
    pop.remove(); el._pop = null; el._pin = false; el.classList.remove('on'); el.setAttribute('aria-expanded', 'false');
  }
  function openPop(el, pin) {
    const a = activityOf(el.dataset.uid);
    if (!a) { closePop(el); return; }
    clearTimeout(el._cmT);
    if (pin) el._pin = true;
    if (el._pop && el._pop.isConnected) { if (el._pop.dataset.k !== popKey(a)) fillPop(el._pop, a, el); return; }
    const doc = el.ownerDocument, win = doc.defaultView || window;
    const pop = h('div', { class: 'cm-pop', role: 'dialog', 'aria-label': _t('Waar luistert deze persoon naar?'), 'data-uid': el.dataset.uid });
    fillPop(pop, a, el);
    hostFor(el).append(pop);   // in (nep-)volledig scherm moet het venster IN het fullscreen-element staan, anders ligt het achter de stream
    el._pop = pop; el.classList.add('on'); el.setAttribute('aria-expanded', 'true');
    const main = win === window, r = main ? zrect(el) : el.getBoundingClientRect(), w = pop.offsetWidth, ph = pop.offsetHeight, vw = main ? zvw() : win.innerWidth, vh = main ? zvh() : win.innerHeight;
    let top = r.bottom + 8; if (top + ph > vh - 8) top = Math.max(8, r.top - ph - 8);
    pop.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px'; pop.style.top = top + 'px';
    const leave = () => { if (!el._pin) { clearTimeout(el._cmT); el._cmT = setTimeout(() => closePop(el), 250); } };
    pop.addEventListener('mouseenter', () => clearTimeout(el._cmT));
    pop.addEventListener('mouseleave', leave);
    pop.addEventListener('click', e => e.stopPropagation());
    el._cmDoc = doc;
    el._cmOut = (e) => { if (!el.contains(e.target) && !pop.contains(e.target) && !e.target.closest?.('.cm-menu')) closePop(el); };
    el._cmKey = (e) => { if (e.key !== 'Escape') return; e.stopPropagation(); if (MENU) { e.preventDefault(); closeMenu(); return; } closePop(el); el.focus?.(); };
    doc.addEventListener('pointerdown', el._cmOut, true); doc.addEventListener('keydown', el._cmKey, true);
    el._cmW = setInterval(() => { if (!el.isConnected || el.hidden) closePop(el); }, 1000);   // het vlak is opnieuw getekend of de muziek is gestopt
  }
  function paintCm(el) {
    const a = activityOf(el.dataset.uid);
    el.hidden = !a;
    if (!a) { if (el._pop) closePop(el); el.title = ''; el.removeAttribute('aria-label'); return; }
    const t = tip(a);
    el.title = t; el.setAttribute('aria-label', t);
    if (X.skinCm) X.skinCm(el, el.dataset.uid);   // Sparks stap 14: het nootje in de kleuren van de skin
    if (el._pop) openPop(el, false);   // nieuw nummer: pop-up bijwerken
    placeCm(el);
  }
  // extra = 'inl' voor een nootje dat gewoon naast een naam staat (gesprekskaart, deelnemerslijst); zonder = zwevend op een stream
  function callBadge(uid, extra) {
    const el = h('button', { class: 'cm' + (extra ? ' ' + extra : ''), type: 'button', 'data-uid': uid, hidden: true, text: NOTE, 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
    el.addEventListener('click', e => { e.stopPropagation(); if (el._pop && el._pin) closePop(el); else openPop(el, true); });   // tikken (telefoon) of klikken
    el.addEventListener('dblclick', e => e.stopPropagation());
    el.addEventListener('keydown', e => e.stopPropagation());
    el.addEventListener('mouseenter', () => { if (HOVER.matches) openPop(el, false); });
    el.addEventListener('mouseleave', () => { if (!el._pin && el._pop) { clearTimeout(el._cmT); el._cmT = setTimeout(() => closePop(el), 250); } });
    paintCm(el);
    requestAnimationFrame(() => { if (el.isConnected) placeCm(el); });
    STG.badges.add(el);   // pb239: de plek voor de songtekst in het gesprek hangt aan de nootjes
    if (STG.on.size || meShown()) requestAnimationFrame(stageTick);
    if (extra && uid === S.me?.uid && stageOk()) return h('span', { class: 'cm-pair' }, el, togBtn(uid));   // pb239: bij jezelf één klik
    return el;
  }

  /* ---------- instellingen: sectie "Muziekstatus" ---------- */
  function statusText() {
    if (!linked()) return '';
    if (!cfg().show) return _t('Staat uit: anderen zien je muziek niet.');
    switch (st.state) {
      case 'playing': {
        if (!st.now) return '';
        const r = st.raw, secs = r && r.d > 0 ? Math.min(r.d, r.p + (r.pl ? Math.max(0, Date.now() - r.ts) : 0)) : -1;   // pb63: positie in het nummer
        if (r && r.dj) return _t('Draait in {0}: {1} – {2}{3}', DJN[r.dj], st.now.t, st.now.a, (r.nt ? ` \u00B7 ${r.nm ? 'mixt naar' : 'volgende'}: ${r.nt} \u2013 ${r.na}` : ''));   // 1.1.19
        return `${st.now.pl === false ? _t('Gepauzeerd') : _t('Nu')}: ${st.now.t} \u2013 ${st.now.a}` + (secs >= 0 ? ` (${fmtClock(secs)} / ${fmtClock(r.d)})` : '');
      }
      case 'quiet': return _t('Er speelt nu niets in Spotify of Apple Music op deze computer (browser en video\u2019s tellen niet mee).');
      case 'off': return _t('Bezig met controleren\u2026');
      default: return st.msg || '';
    }
  }
  function paintStatus() {
    const box = document.getElementById('lfmNowArt');
    if (box) { box.replaceChildren(); const on = st.state === 'playing' && st.now && cfg().show; box.hidden = !on; if (on) box.append(artEl(st.now.i, 'pf-art')); }
    const el = document.getElementById('lfmStatusLine');
    if (!el) return;
    const t = statusText(), bad = ['nodesktop', 'nomedia'].includes(st.state);
    el.textContent = t; el.classList.toggle('bad', bad); el.hidden = !t;
    if (st.state === 'playing' && !st.statusTick) {   // pb63: de seconden lopen mee zolang de instellingen open staan
      st.statusTick = setInterval(() => { const l = document.getElementById('lfmStatusLine'); if (!l || st.state !== 'playing') { clearInterval(st.statusTick); st.statusTick = 0; return; } const t2 = statusText(); if (l.textContent !== t2) l.textContent = t2; }, 1000);
    }
  }
  const toggle = (title, desc, checked, on) => {
    const cb = h('input', { type: 'checkbox' }); cb.checked = !!checked;
    cb.addEventListener('change', () => on(cb.checked));
    return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: title }), h('small', { text: desc })), cb, h('i'));
  };
  // muziekstatus: wat is er gekoppeld, en hoe (desktopapp/extensie, Spotify via de server, Apple Music op je iPhone)
  const pcName = () => window.infinitumDesktop ? _t('Desktopapp') : viaExt() ? _t('Browserextensie') : _t('Desktopapp of extensie');
  function musRow(icon, name, sub, kids, acts) {
    return h('div', { class: 'mus-row' }, icon,
      h('div', { class: 'mus-t' }, h('b', { text: name }), sub ? h('small', { text: sub }) : null, ...kids),
      acts.length ? h('div', { class: 'mus-a' }, ...acts) : null);
  }
  function paintSum() {
    const box = document.getElementById('musBox'); if (!box) return;
    const sm = (text, onclick) => h('button', { class: 'ghost sm', type: 'button', text, onclick });
    const rows = [], notes = [];
    if (linked()) rows.push(musRow(icn(viaExt() ? EXT_SVG : PC_SVG), pcName(),
      viaExt() ? _t('Spotify, Apple Music en YouTube in deze browser') : _t('Spotify en Apple Music op deze computer, met pauze en voortgang'),
      [h('div', { class: 'lfm-now' }, h('span', { id: 'lfmNowArt', hidden: true }), h('p', { class: 'lfm-status', id: 'lfmStatusLine' }))],
      [sm(_t('Nu controleren'), () => { if (enabled()) refresh(); }), sm(_t('Ontkoppelen'), disconnect)]));
    if (SP.linked) {
      const id = SP.clientId ? _t('Client ID {0}…{1} · ', SP.clientId.slice(0, 4), SP.clientId.slice(-4)) : '';
      rows.push(musRow(svcIcon('spotify'), _t('Spotify via de server'), _t('{0}werkt ook op je telefoon en als Infinitum dicht is', id),
        SP.err && SP_ERR[SP.err] ? [h('p', { class: 'lfm-status bad', text: SP_ERR[SP.err] })] : [],
        [sm(_t('Nu controleren'), (e) => { e.currentTarget.disabled = true; POKE.last.delete(S.me.uid); poke(S.me.uid); setTimeout(() => { spStatus(); }, 2500); }), sm(_t('Ontkoppelen'), spUnlink)]));
    } else if (SP.loaded && !SP.off && SP.err && SP_ERR[SP.err]) notes.push(h('p', { class: 'lfm-status bad', text: _t('Spotify: {0}', SP_ERR[SP.err]) }));
    if (amOn() && AM.on) rows.push(musRow(svcIcon('apple'), _t('Apple Music op je iPhone'), _t('Je link staat aan · {0}', (AM.usedAt ? _t('laatst gebruikt {0}', agoTxt(AM.usedAt)) : 'nog niet gebruikt')), [],
      [sm(_t('Uitleg'), () => openAmSetup('')), sm(_t('Nieuwe link'), () => amMake(true)), sm(_t('Uitzetten'), amOff)]));
    const busy = !SP.loaded || (amOn() && !AM.loaded);
    if (SP.off || (amOn() && AM.off)) notes.push(h('p', { class: 'lfm-status bad', text: _t('De server van Infinitum is nu niet bereikbaar, dus Spotify via de server{0} kun je nu niet zien of koppelen.', (amOn() ? _t(' en Apple Music op je iPhone') : '')) }));
    const kids = [h('p', { class: 'set-lbl', text: _t('Muziekstatus') }),
      h('p', { class: 'hint', text: _t('Laat zien naar welk nummer je luistert, net als bij Discord. Koppel op de manier die bij jou past; je kunt er ook meer tegelijk gebruiken.') })];
    if (rows.length) kids.push(h('p', { class: 'mus-h', text: rows.length === 1 ? _t('Gekoppeld') : _t('{0} koppelingen', rows.length) }), h('div', { class: 'mus-list' }, ...rows));
    else kids.push(h('p', { class: 'lfm-status', text: busy ? _t('Bezig met laden\u2026') : _t('Nog niets gekoppeld.') }));
    kids.push(...notes, h('div', { class: 'lfm-acts' }, h('button', { class: rows.length ? 'ghost sm' : 'btn-ok', type: 'button', text: rows.length ? _t('Nog iets koppelen') : _t('Koppelen'), onclick: openPick })));
    if (rows.length) kids.push(toggle(_t('Toon mijn muziek aan anderen'), _t('Vrienden, serverleden en wie je profiel opent zien dan welk nummer je nu afspeelt. Uit = niemand ziet het. Staat je status op Offline of Onzichtbaar, dan zien anderen het ook niet.'),
      cfg().show, (on) => { cfg().show = on; X.saveSet(); refresh(); if (SP.linked) setTimeout(() => { POKE.last.delete(S.me.uid); poke(S.me.uid); }, 1500); }));
    box.replaceChildren(...kids);
    paintStatus();
  }
  // één knop "Koppelen": kies hoe
  /* één knop "Koppelen": kies hoe. pb264: ook de browserextensie en (in de desktopapp) de DJ-apps staan hier; op de pagina zelf staat alleen het overzicht */
  function openPick() {
    const opt = (icon, name, desc, on, go) => h('button', { class: 'mus-opt', type: 'button', onclick: () => { closeDialog(); go(); } }, icon,
      h('span', { class: 'mus-t' }, h('b', {}, name, on ? h('span', { class: 'mus-on', text: _t('Gekoppeld') }) : null), h('small', { text: desc })));
    const inApp = !!window.infinitumDesktop, found = extPresent();
    openDialog(
      h('h3', { text: _t('Hoe wil je koppelen?') }),
      h('p', { class: 'sub', text: _t('Kies waar je naar muziek luistert. Je kunt er later nog een bij koppelen.') }),
      h('div', { class: 'mus-opts' },
        inApp || !found ? opt(icn(PC_SVG), _t('Desktopapp'), _t('Spotify en Apple Music (de apps) op je Windows- of Mac-computer, precies met pauze en voortgang.'), linked() && !viaExt(), () => openSetup()) : null,
        opt(icn(EXT_SVG), _t('Browserextensie'), inApp ? _t('Voor YouTube-muziek: de extensie in Chrome, Edge of Brave geeft door wat je afspeelt aan deze desktopapp.') : _t('Spotify, Apple Music en YouTube in Chrome, Edge of Brave, met pauze en voortgang.{0}', (found ? _t(' Gevonden in deze browser.') : '')),
          linked() && viaExt(), () => (!inApp && found ? openSetup() : openExt())),
        opt(svcIcon('spotify'), _t('Spotify via de server'), _t('Ook op je telefoon en als Infinitum dicht is. Je maakt één keer een gratis Spotify-app aan.'), SP.linked, openSpSetup),
        amOn() ? opt(svcIcon('apple'), _t('Apple Music op je iPhone'), _t('Met een knop op je iPhone (app Opdrachten). Je zet een kant-en-klare opdracht neer en plakt er je eigen link in.'), AM.on, () => (AM.on ? openAmSetup('') : amMake(false))) : null,
        window.infinitumDesktop?.media?.djProbe ? opt(icn(DJ_SVG), 'DJ-apps', _t('Serato DJ en rekordbox: het nummer dat draait en waar je naartoe mixt. Gaat vanzelf als de desktopapp gekoppeld is.'), false, openDjInfo) : null),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: closeDialog })));
  }
  // pb264: de browserextensie installeren (stond eerst los op de instellingenpagina)
  function openExt() {
    const inApp = !!window.infinitumDesktop, found = extPresent();
    const st = inApp ? null : h('p', { class: 'lfm-status' + (found ? '' : ' bad'), text: found ? _t('Extensie gevonden in deze browser.') : _t('Extensie nog niet gevonden in deze browser. Installeer hem met de stappen hieronder en vernieuw daarna deze pagina (Ctrl+Shift+R).') });
    openDialog(
      h('h3', { text: _t('Browserextensie') }),
      h('p', { class: 'sub', text: inApp
        ? _t('Wil je ook YouTube-muziek tonen? Installeer de Infinitum-extensie in Chrome, Edge of Brave. Die praat met deze desktopapp, ook als de website niet open staat.')
        : _t('Met de Infinitum-extensie (Chrome, Edge of Brave) ziet Infinitum wat je afspeelt op Spotify, Apple Music en YouTube in de browser.') }),
      st,
      h('ol', { class: 'hint lfm-steps' },
        h('li', { text: _t('Download het zipbestand met de knop hieronder en pak het uit (rechtermuisknop > Alles uitpakken). Bewaar de map ergens waar hij blijft staan.') }),
        h('li', { text: _t('Open chrome://extensions (in Edge: edge://extensions) en zet rechtsboven Ontwikkelaarsmodus aan.') }),
        h('li', { text: _t('Klik op Uitgepakte extensie laden en kies de uitgepakte map (met manifest.json erin).') }),
        h('li', { text: inApp ? _t('Klaar: speel iets af op YouTube of YouTube Music in die browser.') : _t('Vernieuw Infinitum (Ctrl+Shift+R), start een nummer en klik bij Muziekstatus op Koppelen > Browserextensie.') })),
      h('div', { class: 'lfm-acts' },
        h('a', { class: 'btn-ok', href: EXT_URL, target: '_blank', rel: 'noopener noreferrer', text: _t('Extensie downloaden (zip)') }),
        h('a', { class: 'ghost sm', href: helpExt(), target: '_blank', rel: 'noopener', text: _t('Hele handleiding') })),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Terug'), onclick: openPick }),
        !inApp && found ? h('button', { class: 'btn-ok', type: 'button', text: _t('Koppelen'), onclick: () => openSetup() }) : null,
        h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: closeDialog })));
  }
  // pb264: DJ-apps (Serato DJ, rekordbox); stond eerst los op de instellingenpagina
  function openDjInfo() {
    openDialog(
      h('h3', { text: _t('DJ-apps') }),
      h('p', { class: 'sub', text: _t('Draai je in Serato DJ (Lite of Pro) of rekordbox? Dan zet de desktopapp het nummer dat draait in je muziekstatus, met het nummer waar je naartoe mixt. Dat gaat vanzelf als je muziekstatus via de desktopapp gekoppeld is.') }),
      linked() ? null : h('p', { class: 'lfm-status bad', text: _t('Koppel eerst de desktopapp (Koppelen > Desktopapp).') }),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Terug'), onclick: openPick }),
        h('button', { class: 'btn-ok', type: 'button', text: _t('DJ-apps controleren'), onclick: openDjProbe })));
  }
  function settingsSec(sec, item) {
    const items = [
      item('muziek muziekstatus desktopapp desktop pauze spotify apple music iphone telefoon server opdracht opdrachten shortcuts koppelen gekoppeld tonen zichtbaar extensie browser chrome edge brave youtube dj serato rekordbox', true, h('div', { id: 'musBox', class: 'sp-box mus-box' }))
    ];
    // pb264: de browserextensie en de DJ-apps staan in het keuzemenu bij Koppelen (openPick), niet meer los op deze pagina
    items.push(item('melding koppelen herinnering', false,
      toggle(_t('Melding om muziek te koppelen'), _t('Een melding als je Infinitum opent en nog niets hebt gekoppeld. Uit = die melding komt niet meer.'),
        cfg().prompt !== 'never', (on) => { cfg().prompt = on ? 'ask' : 'never'; X.saveSet(); })));
    if (X.jam?.().aan) items.push(item('meeluisteren samen luisteren jam vrienden', false, toggle(_t('Vrienden mogen meeluisteren'), _t('Zij horen dan via hun eigen Spotify of YouTube wat jij luistert. Je ziet altijd wie er meeluistert.'), !X.jam().uit, (on) => X.jam().zetUit(!on))));   // pb359
    const el = sec('muziek', _t('Muziekstatus'), ...items);
    queueMicrotask(paintSum); spStatus();   // pb147
    if (amOn()) amStatus();   // pb255
    return el;
  }
  // 1.1.19: wat vindt de desktopapp in Serato en rekordbox? (de laatste nummers uit hun geschiedenis)
  async function openDjProbe() {
    const box = h('div', { class: 'dj-probe' }, h('p', { class: 'lfm-msg', text: _t('Bezig met kijken\u2026 (rekordbox ontgrendelen duurt even)') }));
    openDialog(h('h3', { text: _t('DJ-apps controleren') }), box, h('div', { class: 'dlg-actions' }, h('button', { class: 'btn-ok', type: 'button', text: _t('Sluiten'), onclick: closeDialog })));
    let r;
    try { r = await window.infinitumDesktop.media.djProbe(); } catch { r = null; }
    if (!box.isConnected) return;
    if (!r || !r.ok) { box.replaceChildren(h('p', { class: 'lfm-msg bad', text: _t('Controleren lukte niet. Werk de desktopapp bij en probeer het opnieuw.') })); return; }
    const ago = (s) => (s < 60 ? s + ' s' : s < 3600 ? Math.round(s / 60) + _t(' min') : s < 86400 ? Math.round(s / 3600) + _t(' uur') : Math.round(s / 86400) + _t(' dagen')) + _t(' geleden');
    const kids = [h('p', { class: 'lfm-status' + (r.now ? '' : ' bad'), text: r.now ? _t('Nu in je status: {0} – {1}{2}', r.now.title, r.now.artist, (r.now.next ? ` (${r.now.mixing ? _t('mixt naar') : _t('volgende')}: ${r.now.next.title})` : '')) : _t('Er draait nu niets in een DJ-app (of het is langer geleden dan de lengte van het nummer).') })];
    for (const a of r.apps || []) {
      // 1.1.20: waar gezocht is (niet gevonden) of welk bestand, en hoe lang geleden de DJ-app erin schreef
      if (!a.found && !a.err) { kids.push(h('p', { class: 'hint', text: _t('{0}: niet gevonden op deze computer.{1}', a.app, (a.looked?.length ? _t(' Gezocht in: {0}', a.looked.join(' · ')) : '')) })); continue; }
      kids.push(h('p', { class: 'set-lbl', text: a.app }));
      if (a.path) kids.push(h('p', { class: 'hint dj-probe-f', text: a.path + (a.changed != null ? _t(' · bijgewerkt {0}', ago(Math.max(0, a.changed))) : '') }));
      const inf = a.info;
      if (a.err) kids.push(h('p', { class: 'lfm-msg bad', text: a.err === 'key' ? _t('De database van rekordbox kon niet worden ontgrendeld (deze versie gebruikt een andere sleutel).') : _t('Lezen lukte niet: {0}', a.err) }));
      else if (!a.tracks.length && inf && !inf.open) kids.push(h('p', { class: 'hint', text: _t('Gevonden, maar er loopt geen sessie ({0} {1} in de geschiedenis). Serato begint een sessie als je een nummer afspeelt.', inf.sessions, inf.sessions === 1 ? _t('sessie') : _t('sessies')) }));
      else if (!a.tracks.length) kids.push(h('p', { class: 'hint', text: _t('Gevonden, maar er staat nog niets in de geschiedenis van deze sessie.{0}', (inf ? _t(' (Sessie loopt, {0} nummers.)', inf.entries) : '')) }));
      if (inf && inf.total != null) {   // 1.1.21: details voor als het niet werkt (in een schermafbeelding)
        const L = inf.last, W = inf.wal || {};
        kids.push(h('p', { class: 'hint dj-probe-f', text: _t('Details: {0} nummers in de hele geschiedenis{1}{2}; wijzigingenbestand: {3}{4}.', inf.total, (L ? _t(', laatste {0}{1}{2}{3}', ago(Math.max(0, L.ago)), L.same ? _t(' (deze sessie)') : _t(' (andere sessie)'), L.played ? '' : _t(', nog niet gespeeld'), L.artist ? '' : _t(', zonder artiest')) : ''), (inf.other ? _t('; {0} van de laatste uren gebruikt', inf.other) : ''), W.why ? W.why : _t('{0} blokken, {1} pagina’s', (W.frames || 0), (W.pages || 0)), W.size ? _t(' ({0} kB)', Math.round(W.size / 1024)) : '') }));
      }
      else kids.push(h('ul', { class: 'hint dj-probe-l' }, a.tracks.map((t) => h('li', { text: `${t.title || _t('(geen titel)')} \u2013 ${t.artist || _t('(geen artiest)')} \u00B7 ${ago(t.ago)}` + (t.deck != null ? _t(' · deck {0}', t.deck) : '') + (t.played ? '' : _t(' \u00B7 alleen geladen')) }))));
    }
    kids.push(h('p', { class: 'hint', text: _t('Klopt er iets niet? Maak een schermafbeelding van dit venster terwijl je draait.') }));
    box.replaceChildren(...kids);
  }
  function disconnect() {
    openDialog(
      h('h3', { text: _t('Muziekstatus ontkoppelen?') }),
      h('p', { class: 'sub', text: _t('Je muziek verdwijnt meteen uit je profiel. Je kunt later opnieuw koppelen.') }),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }),
        h('button', { class: 'btn-no', type: 'button', text: _t('Ontkoppelen'), onclick: () => {
          // pb62: src leeg + saveSetNow schrijft de lege keuze nu echt weg (voorheen bleef de oude koppeling in je account staan en kwam die terug)
          cfg().user = ''; cfg().src = ''; cfg().show = true; cfg().bg = false;
          dmStop(); st.now = null; st.raw = null; setState('off', '');
          X.saveSet(); closeDialog(); refresh(); X.rerender(); toast(_t('Muziekstatus is ontkoppeld.'));
        } })));
  }

  /* ---------- koppelen ---------- */
  function openSetup() {
    const dmOk = !!(DM() && DM().supported);
    const ext = viaExt();
    const info = h('p', { class: 'sub', text: ext
      ? _t('De Infinitum-extensie ziet wat Spotify of Apple Music in deze browser speelt (open.spotify.com, music.apple.com, youtube.com en music.youtube.com), ook of het op pauze staat en waar je in het nummer bent. Andere websites en de losse apps tellen niet mee. Geen account of sleutel nodig.')
      : _t('De Infinitum-desktopapp (Windows en Mac) ziet zelf wat Spotify of Apple Music speelt, ook of het op pauze staat en waar je in het nummer bent. YouTube kan er ook bij als je de Infinitum-extensie in Chrome of Edge hebt: die praat met de desktopapp, ook als de website niet open staat. Andere websites tellen niet mee. Geen account of sleutel nodig.') });
    const hint = h('div', { class: 'hint' },
      h('div', { text: !dmOk ? _t('Open Infinitum in de nieuwste desktopapp (1.1.0 of hoger), of installeer de Infinitum-extensie in Chrome of Edge en vernieuw deze pagina.')
        : ext ? _t('1. Open open.spotify.com of music.apple.com in een ander tabblad en start een nummer.') : _t('1. Open Spotify of Apple Music (de app, niet de website) op deze computer.') }),
      h('div', { text: _t('2. Klik op Koppelen en testen en start een nummer.') }),
      ext ? null : h('div', { text: _t('Mac: macOS vraagt de eerste keer of Infinitum Spotify of Muziek mag besturen. Kies OK. Later aanpassen kan bij Systeeminstellingen > Privacy en beveiliging > Automatisering.') }),
      h('div', { text: ext ? _t('De extensie geeft alleen titel, artiest, hoes en positie door, en alleen aan Infinitum. Voor de hoes zoekt hij de titel en artiest op bij Apple (iTunes).') : _t('Voor de hoes zoekt de app de titel en artiest op bij Apple (iTunes). Verder verlaat er niets je computer, behalve wat je zelf deelt: titel, artiest en positie.') }),
      h('div', { text: ext ? _t('Je status staat er alleen zolang een tabblad met Spotify of Apple Music open staat.') : _t('Je status staat er alleen zolang de desktopapp open is.') }));
    const msg = h('p', { class: 'lfm-msg', role: 'status' });
    const go = h('button', { class: 'btn-ok', type: 'button', text: _t('Koppelen en testen') });
    const fin = h('button', { class: 'btn-ok', type: 'button', text: _t('Klaar'), hidden: true, onclick: closeDialog });
    go.disabled = !dmOk;
    if (!dmOk) { msg.className = 'lfm-msg bad'; msg.textContent = _t('Dit werkt alleen in de Infinitum-desktopapp (versie 1.1.0 of hoger, Windows of Mac) of met de Infinitum-extensie in Chrome, Edge of Brave.'); }
    const dl = dmOk ? null : h('div', { class: 'lfm-acts' },
      h('a', { class: 'btn-ok', href: EXT_URL, target: '_blank', rel: 'noopener noreferrer', text: _t('Extensie downloaden') }),
      h('a', { class: 'ghost sm', href: helpExt(), target: '_blank', rel: 'noopener', text: _t('Uitleg bij het installeren') }));
    const run = async () => {
      msg.className = 'lfm-msg'; msg.textContent = '';
      go.disabled = true; go.textContent = _t('Even kijken\u2026');
      const j = await dmProbe();
      go.disabled = false; go.textContent = _t('Koppelen en testen');
      if (!j.ok) { msg.classList.add('bad'); msg.textContent = j.reason || _t('Dat is niet gelukt.'); return; }
      cfg().src = 'desktop'; cfg().user = ''; cfg().bg = false; cfg().show = true; if (cfg().prompt === 'never') cfg().prompt = 'ask';
      X.saveSet();
      msg.classList.add('good');
      msg.textContent = j.playing ? _t('Gekoppeld! Nu speelt: {0} – {1}.', j.title, j.artist) : _t('Gekoppeld! Er speelt nu niets in Spotify of Apple Music{0}. Start een nummer: het staat meteen onder je naam.', (ext ? _t(' in deze browser') : ''));
      go.hidden = true; fin.hidden = false; fin.focus();
      refresh(); X.rerender();
    };
    go.addEventListener('click', run);
    openDialog(
      h('h3', { text: _t('Muziekstatus koppelen') }),
      info, msg, hint, dl,
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: closeDialog }), go, fin));
  }

  /* ---------- melding bij het eerste bezoek ---------- */
  const laterKey = () => 'infinitum-lfm-later-' + (S.me?.uid || '');
  function schedulePrompt() {
    clearTimeout(st.promptTimer);
    st.promptTimer = setTimeout(maybePrompt, 7000);
  }
  function settingsLoaded() { st.settingsReady = true; }
  function maybePrompt() {
    if (!S.me || !(DM() && DM().supported)) return;
    if (!st.settingsReady) { if (++st.promptTries < 8) st.promptTimer = setTimeout(maybePrompt, 4000); return; }   // wacht tot je instellingen binnen zijn
    if (linked() || cfg().prompt === 'never') return;
    try { if (sessionStorage.getItem(laterKey())) return; } catch {}
    // niet bovenop het cookievenster, een geopend venster of een gesprek
    if (document.querySelector('.cookie-wrap, .lfm-card') || dlg.open || document.fullscreenElement) { st.promptTimer = setTimeout(maybePrompt, 15000); return; }
    const gone = () => card.remove();
    const card = h('div', { class: 'lfm-card panel', role: 'dialog', 'aria-label': _t('Muziekstatus koppelen') },
      h('div', { class: 'lfm-card-t' }, h('b', { text: _t('Toon wat je luistert') }),
        h('small', { text: _t('Koppel Spotify of Apple Music via de desktopapp en je vrienden zien wat je luistert.') })),
      h('div', { class: 'lfm-card-a' },
        h('button', { class: 'btn-ok', type: 'button', text: _t('Koppelen'), onclick: () => { gone(); openSetup(); } }),
        h('button', { class: 'ghost sm', type: 'button', text: _t('Later'), onclick: () => { try { sessionStorage.setItem(laterKey(), '1'); } catch {} gone(); } }),
        h('button', { class: 'linkish', type: 'button', text: _t('Niet meer tonen'), onclick: () => {
          cfg().prompt = 'never'; X.saveSet(); gone();
          toast(_t('Oké, deze melding komt niet meer. Koppelen kan altijd bij Instellingen, Muziekstatus.'));
        } })));
    document.body.append(card);
  }

  // pb222: voor het muziekprofiel: het kaartje (zonder door te linken naar het profiel) en de positie in het nummer nu (ms), of null als die niet bekend is
  const mpCard = (a, uid) => trackCard(a, undefined, uid, true);
  // speelt het op dit apparaat, dan de meting van dit apparaat zelf: zonder omweg via de server en zonder verschil tussen klokken
  function eigenPos(uid, a) {
    if (!S.me || uid !== S.me.uid) return null;
    const r = ytOwnOn() ? st.yt : enabled() && st.state === 'playing' ? st.raw : null;
    return r && r.d > 0 && r.title === a.t && r.artist === a.a && r.pl === (a.pl !== false) ? Math.max(0, Math.min(r.d, r.p + (r.pl ? Date.now() - r.ts : 0))) : null;
  }
  const posOf = (uid, a) => { const n = activityOf(uid, null, true), c = n && n.t === a.t && n.a === a.a ? n : a; return eigenPos(uid, c) ?? (Number(c.d) > 0 && c.p !== undefined ? posNow(c, nu()) : null); };
  // pb229: hoes van een nummer (meest geluisterde nummers kennen geen hoes): via dezelfde iTunes-zoekopdracht
  const trackArt = (t, ar) => artLook({ t, a: ar });   // pb257
  // v2.4.38: het adres van het fragment van 30 s (voor het filmpje van het maandoverzicht); '' = geen fragment
  function pvUrl(t, ar) {
    const a = { t, a: ar };
    if (!t || !ar || !mpOn()) return Promise.resolve('');   // (lijstjes kennen geen hoes: niet pvOk, dat ziet zo'n nummer als video)
    const box = albumOf(a, true);
    if (box.done && pvFresh(box.v)) return Promise.resolve(pvFresh(box.v));
    itHot(box);   // voor in de rij bij Apple (net als een klik op een fragment)
    return box.p.then((v) => pvFresh(v) || pvDeezer(a, v)).then((u) => u || '', () => '');
  }
  // muziek bij een verhaal: zoeken bij Apple, alleen nummers met een fragment van 30 s
  const zoekMuziek = (q) => itGet(IT_ZOEK + '&country=nl&limit=15&term=' + encodeURIComponent(q), { hot: true }).then((j) => (Array.isArray(j?.results) ? j.results : [])
    .filter((r) => r.trackName && /^https:\/\/audio-ssl\.itunes\.apple\.com\//.test(r.previewUrl || '')).map((r) => ({ t: String(r.trackName).slice(0, 120), a: String(r.artistName || '').slice(0, 120), pv: r.previewUrl, art: /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\//.test(r.artworkUrl100 || '') ? r.artworkUrl100 : '' })));
  // pb359: nummers voor de wachtrij van een jam (met de lengte; een fragment is niet nodig)
  const zoekNummers = (q) => itGet(IT_ZOEK + '&country=nl&limit=15&term=' + encodeURIComponent(q), { hot: true }).then((j) => (Array.isArray(j?.results) ? j.results : [])
    .filter((r) => r.trackName && r.artistName && r.trackTimeMillis > 1e4).map((r) => ({ t: String(r.trackName).slice(0, 120), a: String(r.artistName).slice(0, 120), d: Math.round(r.trackTimeMillis), i: /^https:\/\/is\d-ssl\.mzstatic\.com\//.test(r.artworkUrl100 || '') ? r.artworkUrl100 : '' })));
  return { zoekMuziek, zoekNummers, artEl, closeMenu, ownVideo, topBtn, start, stop, refresh, clear, settingsLoaded, activityOf, actEl, actsEl, syncActs, paintAll, callBadge, profileBlock, badge, settingsSec, openSetup, openPanel, mpCard, posOf, pvBtn, pvStop, trackArt, pvUrl, pvSilent: PV_SILENT,
    dmMedia: () => (enabled() ? st.dmMedia : null), spInfo: () => SP, spRefresh: () => spStatus() };   // pb249: voor de speler (player.js)   // openPanel: ook voor de Sparks-badge (stap 16)
}