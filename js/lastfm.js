/* Infinitum: muziekstatus via Discord (Lanyard), ListenBrainz of Last.fm (v0.36; bronnen sinds pb59).
   pb59: Last.fm geeft gratis accounts geen API-toegang meer. Daarom heeft elke gebruiker een bron (settings.lastfm.src):
   - 'discord': Lanyard (wss://api.lanyard.rest/socket) meldt direct (binnen ~1 s) wat je op Discord luistert; alleen muziek (Spotify of een "luistert naar"-activiteit), geen spelletjes. Geen Worker nodig.
   - 'listenbrainz': de Worker vraagt ListenBrainz (playing-now), net als vroeger bij Last.fm.
   - 'lastfm': zoals voorheen (vereist een Last.fm-key met Pro bij de beheerder).
   Daarna loopt alles hetzelfde: het resultaat komt in users/{uid}.activity en .music.
   Oorspronkelijke uitleg (Last.fm):
   Hoe het werkt:
   - Spotify / Apple Music / YouTube (via de extensie Web Scrobbler) geven door wat je afspeelt aan Last.fm ("scrobbelen").
   - Deze app vraagt (via de Cloudflare Worker, POST /lastfm) elke ~45 s wat er NU bij jouw Last.fm-naam speelt.
   - Verandert dat, dan zet de app het in je eigen profiel: users/{uid}.activity = { k:'music', t, a, i, at }.
     Anderen lezen dat mee met het profiel dat de app al volgt (vrienden en serverleden), dus er zijn geen extra luisteraars nodig.
   - Houdt de muziek op (of ga je offline), dan wordt het veld gewist; een veld ouder dan STALE telt bij kijkers niet meer mee.
   - Je Last.fm-naam en keuzes staan alleen bij jezelf: settings/{uid}.lastfm = { user, show, prompt }.
   - v0.36: (1) staat "Toon mijn muziek ook als ik offline ben" aan (settings/{uid}.lastfm.bg), dan krijgt de status `bg: true` en toont iedereen hem ook als je
       Offline staat of Infinitum dicht is; de Cloudflare Worker (Cron) houdt hem dan zelf bij (zie worker.js, pollMusic). Standaard uit.
     (2) users/{uid}.music = { n, ms, at, lk }: aantal nummers en luistertijd die Infinitum registreerde; vanaf 1 nummer krijg je de muziekbadge.
   Spelletjes (Minecraft e.d.) zitten er bewust niet in. */

const POLL_VIS = 45000;      // pagina zichtbaar: elke 45 s vragen
const POLL_HID = 90000;      // pagina op de achtergrond: elke 90 s (zuinig met het gratis Cloudflare-plan)
const BEAT = 150000;         // zelfde nummer nog steeds aan het afspelen: elke 2,5 min het tijdstip verversen
const STALE = 330000;        // geen verversing in 5,5 min -> bij anderen weg
const RETRY_ERR = 300000;    // bij een fout in de instellingen (naam/privé/key) pas na 5 min weer proberen
const MISS_CLEAR = 2;        // pas wissen na 2 keer "speelt niets", zodat de pauze tussen twee nummers niet flikkert
const LFM_NAME = /^[A-Za-z][A-Za-z0-9_-]{1,14}$/;
const ART_OK = /^https:\/\/(?:lastfm\.freetls\.fastly\.net|is\d-ssl\.mzstatic\.com|(?:e-)?cdns?-images\.dzcdn\.net|i\.scdn\.co|cdn\.discordapp\.com\/app-assets)\/[^\s"'()<>]{1,260}$/;   // Last.fm, Deezer, Apple/iTunes, Spotify (i.scdn.co, via Discord) of een Discord-app-afbeelding
const LANYARD_WS = 'wss://api.lanyard.rest/socket';
const LANYARD_INVITE = 'https://discord.gg/lanyard';
const DC_ID = /^\d{17,20}$/;
const LB_NAME = /^[A-Za-z0-9_.\- ]{2,64}$/;
const QUIET_CLEAR = 8000;    // Discord: pas wissen als er 8 s niets meer speelt (de pauze tussen twee nummers flikkert dan niet)
const WATCH_EVERY = 20000;   // Discord: elke 20 s: Onzichtbaar controleren en het tijdstip verversen
const SRC_NAME = { discord: 'Discord', listenbrainz: 'ListenBrainz', lastfm: 'Last.fm', desktop: 'Desktopapp' };
const PAUSE_MAX = 900000;    // Desktopapp: pauze langer dan 15 min = status weg
const SEEK_TOL = 3000;       // Desktopapp: zoveel afwijking van de verwachte positie = er is gesprongen (dan meteen bijwerken)
const PAUSE = '\u23F8\uFE0E';

/* ---------- bronnen omzetten naar { title, artist, art } (zuiver; zelfde code staat in worker.js voor de achtergrond) ---------- */
/* @@music-src start */
const clTxt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const ART_RE = /^https:\/\/(?:lastfm\.freetls\.fastly\.net|is\d-ssl\.mzstatic\.com|(?:e-)?cdns?-images\.dzcdn\.net|i\.scdn\.co|cdn\.discordapp\.com\/app-assets)\/[^\s"'()<>]{1,260}$/;
const okArtUrl = (u) => typeof u === 'string' && u.length <= 300 && ART_RE.test(u);
// Lanyard-gegevens van een gebruiker -> het nummer dat hij nu luistert, of null. Alleen muziek: Spotify, of een activiteit van het type 2 ("Luistert naar", bijv. Apple Music via een Rich Presence-app). Spelletjes (type 0), streams en video's tellen niet.
function fromLanyard(d) {
  if (!d || typeof d !== 'object') return null;
  const sp = d.listening_to_spotify && d.spotify && typeof d.spotify === 'object' ? d.spotify : null;
  if (sp && sp.song && sp.artist) {
    const art = okArtUrl(sp.album_art_url) ? sp.album_art_url : '';
    return { title: clTxt(sp.song, 120), artist: clTxt(String(sp.artist).replace(/;\s*/g, ', '), 120), art };
  }
  for (const a of Array.isArray(d.activities) ? d.activities : []) {
    if (!a || typeof a !== 'object' || a.type !== 2) continue;
    if (a.name === 'Spotify' || String(a.id || '').startsWith('spotify')) continue;   // Spotify is hierboven al bekeken
    const title = clTxt(a.details, 120), artist = clTxt(String(a.state == null ? '' : a.state).replace(/^by\s+/i, ''), 120);
    if (!title || !artist) continue;
    let art = '';
    const li = a.assets && typeof a.assets.large_image === 'string' ? a.assets.large_image : '';
    const mx = /^mp:external\/[^/]+\/https\/(.+)$/.exec(li);   // een plaatje van elders: we gebruiken het adres zelf, maar alleen van onze toegestane hosts
    if (mx && okArtUrl('https://' + mx[1])) art = 'https://' + mx[1];
    else if (/^\d{5,25}$/.test(li) && /^\d{5,25}$/.test(String(a.application_id || ''))) { const u = 'https://cdn.discordapp.com/app-assets/' + a.application_id + '/' + li + '.png'; if (okArtUrl(u)) art = u; }
    return { title, artist, art };
  }
  return null;
}
// ListenBrainz playing-now -> { title, artist } of null
function fromListenBrainz(j) {
  const l = j && j.payload && Array.isArray(j.payload.listens) ? j.payload.listens[0] : null;
  const m = l && l.track_metadata;
  if (!m) return null;
  const title = clTxt(m.track_name, 120), artist = clTxt(m.artist_name, 120);
  return title && artist ? { title, artist } : null;
}
/* @@music-src end */
export { fromLanyard, fromListenBrainz, ART_RE as ART_OK_RE, DC_ID, LB_NAME };
const NOTE = '\u266A';
const MUSIC_GAP = 300000;    // tussen twee metingen hooguit 5 min = nog dezelfde luistersessie (zelfde waarde in worker.js)
const MUSIC_FLUSH = 60000;   // bij stoppen: hooguit zoveel luistertijd nog bijtellen

// pb61: positie in het nummer nu, uit wat er in het profiel staat (p op tijdstip at; bij pauze staat de balk stil)
function posNow(a, t) { const d = Number(a && a.d) || 0; if (!(d > 0)) return 0; return Math.min(d, Math.max(0, (Number(a.p) || 0) + (a.pl === false ? 0 : Math.max(0, t - (Number(a.at) || 0))))); }

export function createLastfm(X) {
  const { h, S, PROF, db, doc, updateDoc, deleteField, runTransaction, auth, toast, fbErr, openDialog, closeDialog, dlg } = X;
  const st = { timer: 0, busy: false, miss: 0, last: null, lastTick: 0, state: 'off', msg: '', now: null, warned: false, settingsReady: false, promptTimer: 0, promptTries: 0,
    ws: null, wsGen: 0, wsTimer: 0, wsHb: 0, wsTry: 0, watch: 0, quietTimer: 0, raw: null, pres: null,
    dm: null, dmMedia: null, dmSub: false, dmWait: null, dmTimer: 0, pausedAt: 0 };
  const cfg = () => X.CFG.lastfm;
  const base = () => X.workerUrl();
  // pb59: de bron van deze gebruiker en zijn naam/ID daarbij
  const src = () => (cfg().src === 'discord' || cfg().src === 'listenbrainz' || cfg().src === 'desktop') ? cfg().src : 'lastfm';
  const DM = () => (window.infinitumDesktop && window.infinitumDesktop.media) || null;   // pb61: de desktopapp (Windows/Mac) kan Spotify en Apple Music zelf uitlezen
  const live = () => src() === 'discord' || src() === 'desktop';   // geen Worker nodig
  const idOf = (s) => { s = s || src(); return s === 'desktop' ? '1' : s === 'discord' ? (cfg().dc || '') : s === 'listenbrainz' ? (cfg().lb || '') : (cfg().user || ''); };
  const linked = () => !!idOf();
  const srcName = () => SRC_NAME[src()];
  const enabled = () => !!(S.me && linked() && cfg().show && (live() || base()));

  /* ---------- Worker aanroepen ---------- */
  async function ask(user, which) {
    const url = base();
    if (!url) return { ok: false, code: 'nourl', reason: 'De pushserver (Worker) is nog niet ingesteld: de beheerder moet PUSH_URL in js/firebase.js invullen.' };
    try {
      const idt = await auth.currentUser.getIdToken();
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 9000);
      const r = await fetch(url + '/lastfm', {
        method: 'POST', headers: { Authorization: 'Bearer ' + idt, 'Content-Type': 'application/json' },
        body: JSON.stringify(which && which !== 'lastfm' ? { user, src: which } : { user }), signal: ctl.signal
      });
      clearTimeout(to);
      const j = await r.json().catch(() => null);
      return j || { ok: false, code: 'error', reason: 'Onverwacht antwoord van de pushserver (' + r.status + ').' };
    } catch (e) {
      return { ok: false, code: 'net', reason: 'Geen verbinding met de pushserver. Controleer je internet en of de Worker draait.' };
    }
  }
  // naam of volledige profiel-link (https://www.last.fm/user/naam) -> alleen de naam
  // ListenBrainz: naam of link (https://listenbrainz.org/user/naam/) -> alleen de naam
  function cleanLb(v) {
    let s = String(v || '').trim();
    const m = s.match(/listenbrainz\.org\/(?:[a-z]{2}\/)?user\/([^/?#]+)/i);
    if (m) { try { s = decodeURIComponent(m[1]); } catch { s = m[1]; } }
    return s.replace(/^@/, '').trim();
  }
  // Discord: het ID (alleen cijfers). Een gebruikersnaam kan Lanyard niet opzoeken.
  const cleanDc = (v) => String(v || '').trim().replace(/^<@!?(\d+)>$/, '$1');
  function cleanName(v) {
    let s = String(v || '').trim();
    const m = s.match(/last\.fm\/(?:[a-z]{2}\/)?user\/([^/?#\s]+)/i);
    if (m) s = decodeURIComponent(m[1]);
    return s.replace(/^@/, '').trim();
  }

  /* ---------- eigen status publiceren ---------- */
  const meRef = () => doc(db, 'users', S.me.uid);
  // luisterstatistiek (muziekbadge): n = nummers, ms = luistertijd, at = tot wanneer geteld is, lk = laatste nummer. Zelfde rekenwijze als bumpMusic in worker.js
  // en binnen wat firestore.rules toestaan (er kan nooit meer tijd bij dan er echt voorbij is gegaan). `stop`: de muziek is net gestopt.
  function bump(m, key, now, stop) {
    const o = m && typeof m === 'object' ? m : {};
    const n = Math.floor(Number(o.n)) || 0, ms = Math.floor(Number(o.ms)) || 0, at = Math.floor(Number(o.at)) || 0, gap = now - at, lk = String(o.lk || '');
    const cont = at > 0 && gap >= 0 && gap <= MUSIC_GAP;
    if (stop) return cont ? { n, ms: ms + Math.min(gap, MUSIC_FLUSH), at: now, lk } : { n, ms, at, lk };
    return { n: n + (!cont || lk !== key ? 1 : 0), ms: ms + (cont ? Math.min(gap, MUSIC_GAP) : 0), at: now, lk: key };
  }
  async function publish(j) {
    const a = { k: 'music', t: String(j.title).slice(0, 120), a: String(j.artist).slice(0, 120), at: Date.now() };
    if (j.art && ART_OK.test(j.art)) a.i = j.art;
    if (cfg().bg) a.bg = true;   // v0.36: ook tonen als ik offline ben
    // pb61 (Desktopapp): duur (d), positie op tijdstip `at` (p) en pauze (pl: false). Anderen rekenen de balk zelf door.
    if (j.d > 0) { a.d = Math.floor(j.d); a.p = Math.min(a.d, Math.max(0, Math.floor((j.p || 0) + (j.pl === false ? 0 : Math.max(0, a.at - (j.ts || a.at)))))); }
    if (j.pl === false) a.pl = false;
    const mine = S.profile?.activity, ref = st.last || mine;
    const same = ref && ref.t === a.t && ref.a === a.a && (ref.i || '') === (a.i || '') && !!ref.bg === !!a.bg
      && (ref.pl === false) === (a.pl === false) && (Number(ref.d) || 0) === (a.d || 0) && Math.abs(posNow(ref, a.at) - (a.d ? a.p : 0)) <= SEEK_TOL;   // v0.36: komt de hoes later binnen, dan meteen bijwerken
    if (same && Date.now() - (ref.at || 0) < BEAT) return;   // niets nieuws (ook als een ander apparaat/tabblad/de Worker het al deed)
    st.last = a;
    try {
      // in een transactie: de Worker (achtergrond) en andere apparaten schrijven dezelfde statistiek, zo tellen we nooit dubbel
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(meRef()), m0 = snap.exists() ? snap.data().music : null, key = a.t + '|' + a.a, upd = { activity: a };
        if (a.pl === false) { if (!(ref && ref.pl === false) && m0 && typeof m0 === 'object') upd.music = bump(m0, '', a.at, true); }   // pauze: de luistertijd tot nu bijtellen, daarna telt de pauze niet mee
        else if (ref && ref.pl === false && m0 && typeof m0 === 'object' && String(m0.lk || '') === key) upd.music = { n: Math.floor(Number(m0.n)) || 0, ms: Math.floor(Number(m0.ms)) || 0, at: a.at, lk: key };   // verder na pauze: zelfde nummer, de pauze telt niet mee
        else upd.music = bump(m0, key, a.at, false);
        tx.update(meRef(), upd);
      });
    } catch (e) {
      st.last = null; console.error(e);
      if (!st.warned) { st.warned = true; toast('Muziekstatus opslaan lukt niet. Heeft de beheerder de nieuwe firestore.rules al gedeployed? ' + fbErr(e)); }
    }
  }
  async function clear() {
    const had = st.last || S.profile?.activity;
    st.last = null; st.miss = 0;
    if (!S.me || !had) return;
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(meRef()), m = snap.exists() ? snap.data().music : null;
        const upd = { activity: deleteField() };
        if (m && typeof m === 'object') upd.music = bump(m, '', Date.now(), true);   // de laatste luisterminuut nog bijtellen
        tx.update(meRef(), upd);
      });
    } catch (e) {
      console.warn('Muziekstatus wissen mislukt, nog een keer zonder statistiek', e);
      try { await updateDoc(meRef(), { activity: deleteField() }); } catch (e2) { console.warn('Muziekstatus wissen mislukt', e2); }
    }
  }

  /* ---------- de lus ---------- */
  function schedule(ms) {
    clearTimeout(st.timer);
    st.timer = setTimeout(tick, ms || (document.hidden ? POLL_HID : POLL_VIS));
  }
  async function tick() {
    clearTimeout(st.timer);
    if (!enabled() || live()) { if (!enabled()) setState('off', ''); return; }
    if (navigator.onLine === false) { schedule(); return; }
    if (X.invisible()) { await clear(); setState('hidden', 'Je staat op Onzichtbaar: je muziek wordt nu niet getoond.'); schedule(); return; }
    if (st.busy) return;
    st.busy = true; st.lastTick = Date.now();
    let next = 0;
    try {
      const j = await ask(idOf(), src());
      if (!enabled()) return;   // tussendoor ontkoppeld of uitgezet
      if (j.ok) {
        if (j.playing) { st.miss = 0; st.now = { t: j.title, a: j.artist, i: j.art && ART_OK.test(j.art) ? j.art : '', v: j.v || 1, dbg: String(j.dbg || '').slice(0, 120) }; setState('playing', ''); await publish(j); }
        else { st.now = null; setState('quiet', ''); if (++st.miss >= MISS_CLEAR) await clear(); }
      } else if (['nouser', 'private', 'badkey', 'nokey', 'badname', 'nourl'].includes(j.code)) {
        st.now = null; st.raw = null; setState(j.code, j.reason || ''); await clear(); next = RETRY_ERR;
      } else {
        setState('net', j.reason || srcName() + ' is even niet te bereiken. We proberen het straks opnieuw.');   // tijdelijk: status niet wissen
      }
    } finally { st.busy = false; schedule(next); }
  }
  /* ---------- Desktopapp: Spotify of Apple Music op deze computer (pb61) ---------- */
  // De Infinitum-desktopapp (Windows en Mac) leest zelf uit wat Spotify of Apple Music speelt, inclusief pauze en positie, en meldt dat hier.
  // Geen Worker, geen sleutel en geen account bij een derde nodig. Websites zoals YouTube tellen niet mee.
  const MSG_NODM = 'Je muziekstatus komt van de Infinitum-desktopapp (Windows of Mac, versie 1.1.0 of hoger). Dit apparaat kan Spotify en Apple Music niet zelf uitlezen.';
  function dmStop() {
    clearInterval(st.dmTimer); st.dmTimer = 0; clearTimeout(st.quietTimer); st.quietTimer = 0; st.dm = null; st.dmMedia = null; st.pausedAt = 0;
    const d = DM(); if (d) { try { d.stop(); } catch { /* app sluit af */ } }
  }
  function dmOpen() {
    dmStop();
    if (!enabled() || src() !== 'desktop') return;
    const d = DM();
    if (!d || !d.supported) { st.now = null; st.raw = null; setState('nodesktop', MSG_NODM); return; }
    if (!st.dmSub) { st.dmSub = true; d.onMessage(dmOnMsg); }
    setState('off', '');
    d.start();
    st.dmTimer = setInterval(dmWatch, WATCH_EVERY);
  }
  function mediaRaw(md) {
    if (!md || typeof md !== 'object') return null;
    const title = clTxt(md.title, 120), artist = clTxt(md.artist, 120);
    if (!title || !artist) return null;
    return { title, artist, art: okArtUrl(md.art) ? md.art : '', pl: md.playing !== false, d: Math.max(0, Math.min(Math.floor(Number(md.dur) || 0), 86400000)),
      p: Math.max(0, Math.floor(Number(md.pos) || 0)), ts: Number(md.ts) > 0 ? Number(md.ts) : Date.now() };
  }
  function dmOnMsg(m) {
    if (!m || typeof m !== 'object') return;
    const w = st.dmWait; if (w) { st.dmWait = null; w(m); }
    if (!enabled() || src() !== 'desktop') return;
    if (m.type === 'error') { st.raw = null; st.now = null; setState('nomedia', clTxt(m.reason, 300) || 'Spotify en Apple Music uitlezen lukt niet.'); return; }
    if (m.type === 'state') { st.dmMedia = m.media || null; applyMedia(st.dmMedia); }
  }
  function applyMedia(md) {
    if (!enabled() || src() !== 'desktop') return;
    if (X.invisible()) { st.now = null; st.raw = null; if (st.state !== 'hidden') { clear(); setState('hidden', 'Je staat op Onzichtbaar: je muziek wordt nu niet getoond.'); } return; }
    const r = mediaRaw(md);
    if (r) {
      clearTimeout(st.quietTimer); st.quietTimer = 0; st.miss = 0;
      if (r.pl) st.pausedAt = 0; else if (!st.pausedAt || (st.raw && st.raw.pl)) st.pausedAt = Date.now();
      st.raw = r;
      st.now = { t: r.title, a: r.artist, i: r.art, v: 3, dbg: '', pl: r.pl };
      setState('playing', ''); publish(r);
    } else {
      st.raw = null; st.now = null; st.pausedAt = 0; setState('quiet', '');
      if (!st.quietTimer) st.quietTimer = setTimeout(() => { st.quietTimer = 0; if (st.state === 'quiet') clear(); }, QUIET_CLEAR);
    }
  }
  // elke 20 s: Onzichtbaar volgen, te lange pauze opruimen en het tijdstip verversen (publish schrijft hooguit elke 2,5 min)
  function dmWatch() {
    if (!enabled() || src() !== 'desktop') return;
    if (X.invisible()) { if (st.state !== 'hidden') applyMedia(st.dmMedia); return; }
    if (st.state === 'hidden') { applyMedia(st.dmMedia); return; }
    if (st.state === 'playing' && st.raw) {
      if (!st.raw.pl && st.pausedAt && Date.now() - st.pausedAt > PAUSE_MAX) { st.raw = null; st.now = null; st.dmMedia = null; st.pausedAt = 0; setState('quiet', ''); clear(); return; }
      publish(st.raw);
    }
  }
  // test bij het koppelen: de app even laten kijken of Spotify of Apple Music iets meldt
  function dmProbe() {
    return new Promise((resolve) => {
      const d = DM();
      if (!d || !d.supported) { resolve({ ok: false, code: 'nodesktop', reason: 'Dit werkt alleen in de nieuwste Infinitum-desktopapp (versie 1.1.0 of hoger, Windows of Mac). Open Infinitum in die app en koppel het daar.' }); return; }
      if (!st.dmSub) { st.dmSub = true; d.onMessage(dmOnMsg); }
      let done = false;
      const fin = (r) => { if (done) return; done = true; clearTimeout(to); st.dmWait = null; resolve(r); };
      const to = setTimeout(() => fin({ ok: true, playing: false }), /Mac/i.test(navigator.platform || '') ? 15000 : 9000);   // op de Mac wacht macOS eerst op jouw toestemming
      st.dmWait = (m) => {
        if (m.type === 'error') fin({ ok: false, code: 'nomedia', reason: clTxt(m.reason, 300) || 'Spotify en Apple Music uitlezen lukt niet.' });
        else { const r = mediaRaw(m.media); fin(r ? { ok: true, playing: r.pl, title: r.title, artist: r.artist } : { ok: true, playing: false }); }
      };
      d.start();
    });
  }
  /* ---------- Discord via Lanyard: live (WebSocket) ---------- */
  // Lanyard stuurt bij elke wijziging in je Discord-status meteen een bericht (INIT_STATE bij het begin, daarna PRESENCE_UPDATE). Geen sleutel nodig.
  const MSG_NOLANYARD = 'Lanyard kent dit Discord-ID nog niet. Word eenmalig lid van de Lanyard-server (' + LANYARD_INVITE + ') met je Discord-account; daarna werkt het vanzelf.';
  function wsStop() {
    st.wsGen++; clearTimeout(st.wsTimer); st.wsTimer = 0; clearInterval(st.wsHb); clearInterval(st.watch); st.watch = 0; clearTimeout(st.quietTimer); st.quietTimer = 0;
    const w = st.ws; st.ws = null; st.pres = null;
    if (w) { try { w.onopen = w.onmessage = w.onclose = w.onerror = null; w.close(); } catch { /* al dicht */ } }
  }
  function wsOpen() {
    wsStop();
    if (!enabled() || src() !== 'discord') return;
    const gen = st.wsGen, id = cfg().dc;
    let ws;
    try { ws = new WebSocket(LANYARD_WS); } catch { setState('net', 'Geen verbinding met Lanyard. We proberen het straks opnieuw.'); return; }
    st.ws = ws;
    st.watch = setInterval(watchTick, WATCH_EVERY);
    ws.onmessage = (ev) => {
      if (gen !== st.wsGen) return;
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.op === 1) {   // Hello: aanmelden voor dit ID en de hartslag starten
        const iv = Math.max(5000, Number(m.d && m.d.heartbeat_interval) || 30000);
        try { ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: id } })); } catch { return; }
        clearInterval(st.wsHb); st.wsHb = setInterval(() => { try { ws.send('{"op":3}'); } catch { /* sluit zo vanzelf */ } }, iv);
      } else if (m.op === 0 && (m.t === 'INIT_STATE' || m.t === 'PRESENCE_UPDATE')) { st.wsTry = 0; onPresence(m.d); }
    };
    ws.onclose = () => {
      if (gen !== st.wsGen) return;
      st.ws = null; clearInterval(st.wsHb);
      const wait = Math.min(60000, 2000 * 2 ** Math.min(st.wsTry++, 5));
      if (st.state === 'playing' || st.state === 'quiet') setState('off', '');
      st.wsTimer = setTimeout(wsOpen, wait);
    };
    ws.onerror = () => { /* onclose volgt */ };
  }
  function onPresence(d) {
    if (!enabled() || src() !== 'discord') return;
    if (!d || typeof d !== 'object' || !d.discord_user) {   // Lanyard volgt dit ID (nog) niet
      st.pres = null; st.now = null; st.raw = null; setState('nolanyard', MSG_NOLANYARD); return;
    }
    st.pres = d;
    applyPresence();
  }
  function applyPresence() {
    const d = st.pres; if (!d) return;
    if (X.invisible()) { st.now = null; st.raw = null; if (st.state !== 'hidden') { clear(); setState('hidden', 'Je staat op Onzichtbaar: je muziek wordt nu niet getoond.'); } return; }
    const m = fromLanyard(d);
    if (m) {
      clearTimeout(st.quietTimer); st.quietTimer = 0; st.miss = 0;
      st.raw = { title: m.title, artist: m.artist, art: m.art };
      st.now = { t: m.title, a: m.artist, i: m.art && ART_OK.test(m.art) ? m.art : '', v: 3, dbg: '' };
      setState('playing', ''); publish(st.raw);
    } else {
      st.raw = null; st.now = null; setState('quiet', '');
      if (!st.quietTimer) st.quietTimer = setTimeout(() => { st.quietTimer = 0; if (st.state === 'quiet') clear(); }, QUIET_CLEAR);
    }
  }
  // elke 20 s: Onzichtbaar volgen, en het tijdstip van het huidige nummer verversen (publish doet dat hooguit elke 2,5 min)
  function watchTick() {
    if (!enabled() || src() !== 'discord' || !st.pres) return;
    if (X.invisible()) { if (st.state !== 'hidden') applyPresence(); return; }
    if (st.state === 'hidden') { applyPresence(); return; }
    if (st.state === 'playing' && st.raw) publish(st.raw);
  }
  // test bij het koppelen: één keer verbinden en kijken wat Lanyard van dit ID weet
  function lanyardProbe(id) {
    return new Promise((resolve) => {
      let done = false, ws, hb = 0;
      const fin = (r) => { if (done) return; done = true; clearTimeout(to); clearInterval(hb); try { ws && ws.close(); } catch { /* al dicht */ } resolve(r); };
      const to = setTimeout(() => fin({ ok: false, code: 'net', reason: 'Geen antwoord van Lanyard. Controleer je internet en probeer het zo nog eens.' }), 9000);
      try { ws = new WebSocket(LANYARD_WS); } catch { fin({ ok: false, code: 'net', reason: 'Geen verbinding met Lanyard.' }); return; }
      ws.onerror = () => fin({ ok: false, code: 'net', reason: 'Geen verbinding met Lanyard. Controleer je internet en probeer het zo nog eens.' });
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.op === 1) { try { ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: id } })); } catch { /* onerror */ } hb = setInterval(() => { try { ws.send('{"op":3}'); } catch { /* weg */ } }, Math.max(5000, Number(m.d && m.d.heartbeat_interval) || 30000)); }
        else if (m.op === 0 && m.t === 'INIT_STATE') {
          const d = m.d;
          if (!d || typeof d !== 'object' || !d.discord_user) { fin({ ok: false, code: 'nolanyard', reason: MSG_NOLANYARD }); return; }
          const t = fromLanyard(d);
          fin(t ? { ok: true, playing: true, title: t.title, artist: t.artist } : { ok: true, playing: false });
        }
      };
    });
  }

  function setState(s, msg) { st.state = s; st.msg = msg; paintStatus(); paintAll(); }

  // aanzetten/uitzetten nadat de instellingen zijn veranderd (koppelen, ontkoppelen, schakelaar)
  function refresh() {
    clearTimeout(st.timer); wsStop(); dmStop();
    if (enabled()) { st.miss = 0; if (src() === 'discord') { st.now = null; setState('off', ''); wsOpen(); } else if (src() === 'desktop') { st.now = null; dmOpen(); } else tick(); }
    else { st.now = null; st.raw = null; clear(); setState('off', ''); }
  }
  function start() {
    stop();
    if (enabled()) { if (src() === 'discord') wsOpen(); else if (src() === 'desktop') dmOpen(); else schedule(1500); }
    schedulePrompt();
  }
  function stop() {
    wsStop(); dmStop(); clearTimeout(st.timer); clearTimeout(st.promptTimer);
    st.busy = false; st.last = null; st.miss = 0; st.now = null; st.state = 'off'; st.msg = ''; st.settingsReady = false; st.promptTries = 0; st.warned = false;
    document.querySelector('.lfm-card')?.remove();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !enabled()) return;
    if (src() === 'discord') { if (!st.ws && !st.wsTimer) wsOpen(); watchTick(); return; }   // verbinding verbroken terwijl de pagina op de achtergrond stond: opnieuw
    if (src() === 'desktop') { dmWatch(); return; }   // de desktopapp meldt zelf; alleen even controleren
    if (Date.now() - st.lastTick < 20000) return;
    tick();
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
    const over = Math.ceil(m.offsetWidth - el.clientWidth);
    if (over > 2) {
      el.style.setProperty('--mq-d', -(over + 2) + 'px');
      el.style.setProperty('--mq-t', Math.max(6, Math.round(over / 22 + 4)) + 's');
      el.classList.add('mq-run');
    }
  }
  const RO = typeof ResizeObserver === 'function' ? new ResizeObserver(es => es.forEach(e => {
    const w = Math.round(e.contentRect.width);
    if (e.target._mqw !== w) { e.target._mqw = w; fit(e.target); }   // alleen bij een andere breedte, anders krijg je een lus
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
    youtube: { n: 'YouTube', svg: '<rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#f00"/><path d="M10 8.8l5.6 3.2-5.6 3.2z" fill="#fff"/>' },
    ytmusic: { n: 'YouTube Music', svg: '<circle cx="12" cy="12" r="11" fill="#f03"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M10.4 9.3l4 2.7-4 2.7z" fill="#fff"/>' },
    spotify: { n: 'Spotify', svg: '<circle cx="12" cy="12" r="11" fill="#1ed760"/><path d="M5.9 9.2c4.2-1.2 8.7-.8 12.3 1.3M6.7 12.5c3.5-1 6.9-.6 9.8 1.1M7.6 15.6c2.7-.7 5-.4 7.3.9" fill="none" stroke="#111" stroke-width="1.7" stroke-linecap="round"/>' },
    apple: { n: 'Apple Music', svg: '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#fa243c"/><path d="M16.3 6.2v8.6a2.3 2.3 0 1 1-1.3-2.1V8.4l-5 1v6.2a2.3 2.3 0 1 1-1.3-2.1V7.4z" fill="#fff"/>' },
    soundcloud: { n: 'SoundCloud', svg: '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#f50"/><path d="M5.5 15.5v-3M7.7 15.5v-5M9.9 15.5V9.6M12.1 15.5H17a2.4 2.4 0 0 0 .3-4.8A4.2 4.2 0 0 0 12.1 9.3z" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' },
    beatport: { n: 'Beatport', svg: '<rect x="1" y="1" width="22" height="22" rx="5.5" fill="#01ff95"/><text x="12" y="17.5" font-size="15" font-weight="800" text-anchor="middle" fill="#000" font-family="Arial,sans-serif">b</text>' },
    web: { n: 'Zoek op het web', svg: '<circle cx="12" cy="12" r="10.5" fill="#3b82f6"/><g fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"><ellipse cx="12" cy="12" rx="4.4" ry="10.5"/><path d="M1.8 9h20.4M1.8 15h20.4"/></g>' }
  };
  const svcIcon = (id) => h('span', { class: 'svc', html: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + SVC[id].svg + '</svg>' });
  // Last.fm geeft niet door WAAR je luistert. Vindt de Worker geen hoes bij titel + artiest (Last.fm, Deezer, iTunes), dan lijkt het
  // niet op een echt nummer uit een catalogus (festival, liveset, clip, SoundCloud-mix...): dan tonen we een web-icoon en zoeklinks.
  const isVideo = (a) => !a.i;
  const WHY = 'Dit nummer is niet gevonden in een muziekdienst. Meestal komt dat doordat het via de browser-extensie Web Scrobbler wordt doorgegeven vanaf een website, zoals een YouTube-video, een liveset of een mix. Dan kennen we alleen de titel en artiest, en kunnen we alleen zoeken.';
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

  /* ---------- weergave (bij jezelf en anderen) ---------- */
  function activityOf(uid, data, noPresence) {
    const d = data || PROF[uid] || (uid === S.me?.uid ? S.profile : null);
    const a = d && d.activity;
    if (!a || a.k !== 'music' || typeof a.t !== 'string' || typeof a.a !== 'string' || !a.t) return null;
    if (!(Date.now() - Number(a.at || 0) < STALE)) return null;
    if (uid !== S.me?.uid && !noPresence && !a.bg && X.presState(uid) === 'offline') return null;   // offline/onzichtbaar = geen muziek tonen, tenzij die persoon "ook offline tonen" aan heeft (v0.36)
    return a;
  }
  const line = (a) => `${a.pl === false ? PAUSE : NOTE} ${a.t} \u2013 ${a.a}`;
  function paintAct(el) {
    const a = activityOf(el.dataset.uid);
    el.hidden = !a;
    if (!a) { if (el.firstChild) el.textContent = ''; return; }
    setMq(el, line(a));
    el.title = `${a.pl === false ? 'Gepauzeerd' : 'Luistert naar'}: ${a.t} \u2013 ${a.a}`;
  }
  // klein regeltje onder een naam (zijbalk, chatkop, ledenlijst, eigen kaart)
  function actEl(uid, extra) {
    const el = h('small', { class: 'act' + (extra ? ' ' + extra : ''), 'data-uid': uid });
    paintAct(el);
    return el;
  }
  function paintAll() { document.querySelectorAll('.act[data-uid]').forEach(paintAct); document.querySelectorAll('.cm[data-uid]').forEach(paintCm); }

  // hoesje: plaatje; geen hoes (lijkt niet op een echt nummer) = web-icoontje; hoes die niet laadt = muzieknootje
  function artEl(src, cls) {
    const ph = () => h('span', { class: cls + ' ph', text: NOTE });
    if (!src || !ART_OK.test(src)) return h('span', { class: cls + ' ph web', title: 'Waarom een web-icoon? ' + WHY }, svcIcon('web'));
    const img = h('img', { class: cls, src, alt: '', referrerpolicy: 'no-referrer', decoding: 'async' });
    img.addEventListener('error', () => img.replaceWith(ph()), { once: true });
    return img;
  }

  /* ---------- menuutje met de links (v0.36) ---------- */
  // Zelfde uiterlijk als het "gelezen door"-vakje. Opent door op het nummer te klikken of te tikken (of op de drie puntjes), niet alleen op de puntjes.
  let MENU = null;
  const hostFor = (el) => { const d = el.ownerDocument; return el.closest('dialog') || (d.fullscreenElement && d.fullscreenElement !== d.body ? d.fullscreenElement : null) || d.body; };
  function closeMenu() {
    const m = MENU; if (!m) return;
    MENU = null; clearInterval(m.w);
    m.doc.removeEventListener('pointerdown', m.out, true); m.doc.removeEventListener('keydown', m.key, true); m.doc.removeEventListener('scroll', m.scr, true);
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
    const r = anchor.getBoundingClientRect(), w = el.getBoundingClientRect();
    let top = r.bottom + 6; if (top + w.height > win.innerHeight - 8) top = Math.max(8, r.top - w.height - 6);
    el.style.top = top + 'px'; el.style.left = Math.max(8, Math.min(r.right - w.width, win.innerWidth - w.width - 8)) + 'px';
    anchor.classList.add('open'); anchor.setAttribute('aria-expanded', 'true');
    const m = MENU = { el, anchor, doc };
    m.out = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closeMenu(); };
    m.key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeMenu(); anchor.focus?.(); } };
    m.scr = (e) => { if (!el.contains(e.target)) closeMenu(); };
    doc.addEventListener('pointerdown', m.out, true); doc.addEventListener('keydown', m.key, true); doc.addEventListener('scroll', m.scr, true);
    m.w = setInterval(() => { if (!anchor.isConnected) closeMenu(); }, 1000);
    onOpen?.();
  }
  function openMenu(anchor, a, onOpen) {
    openPanel(anchor, () => {
      const vid = isVideo(a);
      const rows = trackLinks(a).map(([id, u]) => { const r = linkEl(id, u, 'who-row cm-item', a); r.addEventListener('click', () => setTimeout(closeMenu, 0)); return r; });
      return h('div', { class: 'who cm-menu', role: 'menu', popover: 'manual', 'aria-label': 'Nummer openen of zoeken' },
        h('div', { class: 'who-h', text: vid ? 'Zoeken' : 'Open in' }),
        h('div', { class: 'who-list' }, rows),
        vid ? h('div', { class: 'cm-why' }, h('b', { text: 'Waarom een web-icoon?' }), h('span', { text: WHY })) : null);
    }, onOpen);
  }

  /* ---------- muziekbadge (v0.36) ---------- */
  // Staat op je profiel zodra Infinitum minstens 1 nummer van je heeft geregistreerd (users/{uid}.music.n >= 1). Klikken toont hoeveel uur en hoeveel nummers.
  const fmtN = (n) => Number(n).toLocaleString('nl-NL');
  function fmtTime(ms) {
    const min = Math.floor(Math.max(0, ms) / 60000);
    return min < 60 ? min + ' min' : (min / 60).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + ' uur';
  }
  function statsPanel(n, ms) {
    return h('div', { class: 'who cm-menu mus-pop', role: 'dialog', popover: 'manual', 'aria-label': 'Muziek geluisterd via Infinitum' },
      h('div', { class: 'who-h', text: 'Geluisterd via Infinitum' }),
      h('div', { class: 'mus-stats' },
        h('div', { class: 'mus-s' }, h('b', { text: fmtTime(ms) }), h('small', { text: 'luistertijd' })),
        h('div', { class: 'mus-s' }, h('b', { text: fmtN(n) }), h('small', { text: n === 1 ? 'nummer' : 'nummers' }))),
      h('div', { class: 'cm-why' }, h('span', { text: 'Alleen muziek die Infinitum heeft geregistreerd (via je gekoppelde muziekdienst). De tijd is bij benadering.' })));
  }
  function badge(uid, prof) {
    const m = prof && prof.music, n = Math.floor(Number(m && m.n)) || 0;
    if (n < 1) return null;
    const ms = Math.max(0, Number(m.ms) || 0);
    const el = h('button', { class: 'badge music-badge', type: 'button', style: '--c:#ff62d3', title: 'Klik om te zien hoeveel er is geluisterd', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' },
      h('span', { class: 'bd-ic', text: NOTE }), h('b', { text: 'Muziek' }));
    el.addEventListener('click', e => { e.stopPropagation(); openPanel(el, () => statsPanel(n, ms)); });
    return el;
  }
  // het nummer als kaartje: hoes, titel, artiest en drie puntjes. Klikken ergens op het kaartje opent het menuutje.
  // pb61: balk met positie en duur (alleen als de Desktopapp die doorgeeft). Loopt elke seconde mee; bij pauze staat hij stil.
  const fmtClock = (ms) => { const s = Math.floor(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function progEl(a, uid) {
    if (!(Number(a.d) > 0)) return null;
    const fill = h('i'), t1 = h('span', { text: '0:00' }), t2 = h('span', { text: fmtClock(a.d) });
    const bar = h('div', { class: 'pf-prog', role: 'progressbar', 'aria-label': 'Positie in het nummer' }, h('div', { class: 'pf-bar' }, fill), h('div', { class: 'pf-times' }, t1, t2));
    let cur = a, waits = 0;
    const paint = () => {
      if (uid) { const n = activityOf(uid, null, true); if (n && n.t === a.t && n.a === a.a && Number(n.d) > 0) cur = n; }   // het nieuwste uit het profiel (gesprongen, pauze)
      const d = Number(cur.d) || 0, p = posNow(cur, Date.now());
      fill.style.width = (d ? p / d * 100 : 0).toFixed(1) + '%'; t1.textContent = fmtClock(p); t2.textContent = fmtClock(d);
      bar.classList.toggle('paused', cur.pl === false);
    };
    paint();
    const iv = setInterval(() => { if (bar.isConnected) { waits = 99; paint(); } else if (waits === 99 || ++waits > 6) clearInterval(iv); }, 1000);
    return bar;
  }
  function trackCard(a, onOpen, uid) {
    const card = h('div', { class: 'pf-track', role: 'button', tabindex: '0', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: isVideo(a) ? 'Waarom een web-icoon? ' + WHY : 'Klik om het nummer te openen' },
      artEl(a.i, 'pf-art'), h('div', { class: 'pf-track-t' }, mq('b', a.t), mq('small', a.a), progEl(a, uid)), h('span', { class: 'pf-go', 'aria-hidden': 'true', text: '\u22EF' }));
    card.addEventListener('click', e => { e.stopPropagation(); openMenu(card, a, onOpen); });
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openMenu(card, a, onOpen); } });
    return card;
  }
  // blok in het profielvenster
  function profileBlock(uid, data) {
    const a = activityOf(uid, data, true);
    if (!a) return null;
    return h('div', { class: 'pf-sec pf-music' }, h('h4', { text: a.pl === false ? 'Gepauzeerd' : 'Luistert nu naar' }), trackCard(a, undefined, uid));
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
  const popKey = (a) => a.t + '|' + a.a + '|' + (a.i || '') + '|' + (a.pl === false ? 'p' : '') + '|' + (Number(a.d) > 0 ? 'd' : '');
  function fillPop(pop, a, el) {
    pop.dataset.k = popKey(a);
    pop.replaceChildren(trackCard(a, () => { el._pin = true; clearTimeout(el._cmT); }, el.dataset.uid));   // menuutje open = pop-up blijft staan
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
    const pop = h('div', { class: 'cm-pop', role: 'dialog', 'aria-label': 'Waar luistert deze persoon naar?' });
    fillPop(pop, a, el);
    hostFor(el).append(pop);   // in (nep-)volledig scherm moet het venster IN het fullscreen-element staan, anders ligt het achter de stream
    el._pop = pop; el.classList.add('on'); el.setAttribute('aria-expanded', 'true');
    const r = el.getBoundingClientRect(), w = pop.offsetWidth, ph = pop.offsetHeight, vw = win.innerWidth, vh = win.innerHeight;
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
    const t = `${a.pl === false ? 'Gepauzeerd' : 'Luistert naar'}: ${a.t} \u2013 ${a.a}`;
    el.title = t; el.setAttribute('aria-label', t);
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
    return el;
  }

  /* ---------- instellingen: sectie "Muziekstatus" ---------- */
  function statusText() {
    if (!linked()) return '';
    if (!live() && !base()) return 'De pushserver is nog niet ingesteld (beheerder).';
    if (!cfg().show) return 'Staat uit: anderen zien je muziek niet.';
    switch (st.state) {
      case 'playing': {
        if (!st.now) return '';
        const t = `Nu: ${st.now.t} \u2013 ${st.now.a}` + (st.now.pl === false ? ' (gepauzeerd)' : '');
        if (st.now.i || live()) return t;
        if (st.now.v < 3) return t + ' (geen hoes: de Worker is nog niet bijgewerkt, deploy de nieuwe worker.js)';
        return t + ' (geen hoes gevonden' + (st.now.dbg ? ' \u2013 ' + st.now.dbg : '') + ')';
      }
      case 'quiet': return src() === 'desktop' ? 'Er speelt nu niets in Spotify of Apple Music op deze computer (browser en video\u2019s tellen niet mee).' : src() === 'discord' ? 'Je luistert nu naar niets op Discord (spelletjes en video\u2019s tellen niet mee).' : 'Er speelt nu niets op ' + srcName() + '.';
      case 'off': return 'Bezig met controleren\u2026';
      default: return st.msg || '';
    }
  }
  function paintStatus() {
    const box = document.getElementById('lfmNowArt');
    if (box) { box.replaceChildren(); const on = st.state === 'playing' && st.now && cfg().show; box.hidden = !on; if (on) box.append(artEl(st.now.i, 'pf-art')); }
    const el = document.getElementById('lfmStatusLine');
    if (!el) return;
    const t = statusText(), bad = ['nouser', 'private', 'badkey', 'nokey', 'badname', 'nourl', 'net', 'nolanyard', 'nodesktop', 'nomedia'].includes(st.state);
    el.textContent = t; el.classList.toggle('bad', bad); el.hidden = !t;
  }
  const toggle = (title, desc, checked, on) => {
    const cb = h('input', { type: 'checkbox' }); cb.checked = !!checked;
    cb.addEventListener('change', () => on(cb.checked));
    return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: title }), h('small', { text: desc })), cb, h('i'));
  };
  function settingsSec(sec, item) {
    const isLinked = linked();
    const status = h('div', { class: 'lfm-now' }, h('span', { id: 'lfmNowArt', hidden: true }), h('p', { class: 'lfm-status', id: 'lfmStatusLine' }));
    const guide = src() === 'lastfm' ? [h('button', { class: 'ghost sm', type: 'button', text: 'Uitleg (video)', onclick: () => openGuide() })] : [];
    const acts = isLinked
      ? [h('button', { class: 'ghost sm', type: 'button', text: 'Wijzigen', onclick: () => openSetup() }),
         h('button', { class: 'ghost sm', type: 'button', text: 'Nu controleren', onclick: () => { if (enabled()) { if (live()) refresh(); else { setState('off', ''); tick(); } } } }),
         h('button', { class: 'ghost sm', type: 'button', text: 'Ontkoppelen', onclick: disconnect }), ...guide]
      : [h('button', { class: 'btn-ok', type: 'button', text: 'Muziek koppelen', onclick: () => openSetup() })];
    const items = [
      item('muziek muziekstatus desktopapp desktop pauze spotify apple music discord lanyard listenbrainz last.fm lastfm spotify apple music youtube koppelen uitleg video handleiding scrobble', true,
        h('p', { class: 'set-lbl', text: 'Muziekstatus' }),
        h('p', { class: 'hint', text: isLinked ? `Gekoppeld via ${srcName()}${live() ? '' : ' als ' + idOf()}.${src() === 'desktop' ? ' Je muziek staat er zolang de desktopapp open is.' : ''}` : 'Laat zien naar welk nummer je luistert, net als bij Discord. Kies Desktopapp (Spotify of Apple Music, met pauze en voortgang), Discord, ListenBrainz of Last.fm.' }),
        status, h('div', { class: 'lfm-acts' }, acts))
    ];
    if (isLinked) items.push(item('muziek tonen zichtbaar anderen verbergen privacy last.fm discord listenbrainz', false,
      toggle('Toon mijn muziek aan anderen', 'Vrienden, serverleden en wie je profiel opent zien dan welk nummer je nu afspeelt. Uit = niemand ziet het. Staat je status op Offline of Onzichtbaar, dan zien anderen het ook niet.',
        cfg().show, (on) => { cfg().show = on; X.saveSet(); refresh(); })));
    if (isLinked && src() !== 'desktop') items.push(item('muziek offline achtergrond dicht tonen last.fm discord listenbrainz', false,
      toggle('Toon mijn muziek ook als ik offline ben', 'Standaard uit. Aan = anderen zien je muziek ook als je Offline staat of Infinitum dicht is: Infinitum kijkt dan zelf bij ' + srcName() + ' (ongeveer elke 2 minuten), je hoeft de app niet open te hebben. Onzichtbaar blijft je muziek verbergen. Werkt alleen als Toon mijn muziek aan anderen aan staat.',
        !!cfg().bg, (on) => { cfg().bg = on; X.saveSet(); refresh(); })));
    items.push(item('melding koppelen herinnering last.fm discord listenbrainz', false,
      toggle('Melding om muziek te koppelen', 'Een melding als je Infinitum opent en nog niets hebt gekoppeld. Uit = die melding komt niet meer.',
        cfg().prompt !== 'never', (on) => { cfg().prompt = on ? 'ask' : 'never'; X.saveSet(); })));
    const el = sec('muziek', 'Muziekstatus', ...items);
    queueMicrotask(paintStatus);
    return el;
  }
  function disconnect() {
    openDialog(
      h('h3', { text: srcName() + ' ontkoppelen?' }),
      h('p', { class: 'sub', text: 'Je muziek verdwijnt meteen uit je profiel. Je kunt later opnieuw koppelen.' }),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: closeDialog }),
        h('button', { class: 'btn-no', type: 'button', text: 'Ontkoppelen', onclick: () => {
          const n = srcName();
          cfg().user = ''; cfg().dc = ''; cfg().lb = ''; cfg().src = 'lastfm'; cfg().show = true; cfg().bg = false; X.saveSet(); closeDialog(); refresh(); X.rerender(); toast(n + ' is ontkoppeld.');
        } })));
  }

  /* ---------- koppelen ---------- */
  function openSetup(fromPrompt) {
    let sel = linked() ? src() : (DM() && DM().supported ? 'desktop' : 'discord');
    const inp = h('input', { class: 'inp', maxlength: 120, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const lbl = h('span'), info = h('p', { class: 'sub' }), hint = h('div', { class: 'hint' });
    const msg = h('p', { class: 'lfm-msg', role: 'status' });
    const go = h('button', { class: 'btn-ok', type: 'button', text: 'Koppelen en testen' });
    const fin = h('button', { class: 'btn-ok', type: 'button', text: 'Klaar', hidden: true, onclick: closeDialog });
    const guideBtn = h('button', { class: 'ghost', type: 'button', text: 'Uitleg (video)', onclick: () => openGuide(() => openSetup(fromPrompt)) });
    const tabs = ['desktop', 'discord', 'listenbrainz', 'lastfm'].map(k => h('button', { type: 'button', 'data-k': k, text: SRC_NAME[k], onclick: () => pick(k) }));
    const seg = h('div', { class: 'seg seg4', role: 'tablist' }, tabs);
    const field = h('label', { class: 'field' }, lbl, inp);
    const dmOk = !!(DM() && DM().supported);
    function pick(k) {
      sel = k; msg.className = 'lfm-msg'; msg.textContent = ''; go.hidden = false; fin.hidden = true;
      tabs.forEach(t => { const on = t.dataset.k === k; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
      inp.value = k === 'desktop' ? '' : idOf(k);
      guideBtn.hidden = k !== 'lastfm';
      field.hidden = k === 'desktop'; go.disabled = k === 'desktop' && !dmOk;
      if (k === 'desktop') {
        info.textContent = 'De Infinitum-desktopapp (Windows en Mac) ziet zelf wat Spotify of Apple Music speelt, ook of het op pauze staat en waar je in het nummer bent. Alleen de apps zelf, dus geen YouTube of andere websites. Geen account of sleutel nodig.';
        hint.replaceChildren(
          h('div', { text: dmOk ? '1. Open Spotify of Apple Music (de app, niet de website) op deze computer.' : 'Open Infinitum in de nieuwste desktopapp (1.1.0 of hoger) en koppel het daar.' }),
          h('div', { text: '2. Klik op Koppelen en testen en start een nummer.' }),
          h('div', { text: 'Mac: macOS vraagt de eerste keer of Infinitum Spotify of Muziek mag besturen. Kies OK. Later aanpassen kan bij Systeeminstellingen > Privacy en beveiliging > Automatisering.' }),
          h('div', { text: 'Voor de hoes zoekt de app de titel en artiest op bij Apple (iTunes). Verder verlaat er niets je computer, behalve wat je zelf deelt: titel, artiest en positie.' }),
          h('div', { text: 'Je status staat er alleen zolang de desktopapp open is.' }));
        if (!dmOk) { msg.className = 'lfm-msg bad'; msg.textContent = 'Dit werkt alleen in de nieuwste Infinitum-desktopapp (versie 1.1.0 of hoger, Windows of Mac).'; }
      } else if (k === 'discord') {
        lbl.textContent = 'Discord-ID (cijfers)'; inp.placeholder = 'bijv. 123456789012345678'; inp.setAttribute('aria-label', 'Discord-ID'); inp.inputMode = 'numeric';
        info.textContent = 'Infinitum ziet via Lanyard direct wat je op Discord luistert (Spotify). Dat is sneller dan Last.fm. Alleen muziek wordt getoond, nooit spelletjes.';
        hint.replaceChildren(
          h('div', { text: '1. Discord: Instellingen > Geavanceerd > zet Ontwikkelaarsmodus aan.' }),
          h('div', { text: '2. Klik met rechts op je eigen naam > Gebruikers-ID kopiëren, en plak het hierboven. (Een gebruikersnaam kan Lanyard niet opzoeken, het moet het ID zijn.)' }),
          h('div', {}, '3. Word eenmalig lid van de Lanyard-server: ', h('a', { href: LANYARD_INVITE, target: '_blank', rel: 'noopener noreferrer', text: LANYARD_INVITE.replace('https://', '') }), '.'),
          h('div', { text: '4. Koppel Spotify aan Discord (Instellingen > Verbindingen) en zet "Toon Spotify als je status" aan. Discord moet open staan (pc of telefoon).' }),
          h('div', { text: 'Let op: iedereen die jouw ID kent kan via Lanyard zien wat je luistert. Stoppen kan door de Lanyard-server te verlaten.' }));
      } else if (k === 'listenbrainz') {
        lbl.textContent = 'ListenBrainz-naam'; inp.placeholder = 'Je ListenBrainz-naam of profiellink'; inp.setAttribute('aria-label', 'ListenBrainz-naam'); inp.inputMode = 'text';
        info.textContent = 'Infinitum kijkt bij ListenBrainz (gratis, open) welk nummer je nu luistert. Nummers komen daar via Spotify, Web Scrobbler (YouTube, Apple Music, SoundCloud) of een andere scrobbler.';
        hint.replaceChildren(h('div', {}, 'Nog geen account? Maak er gratis een op ', h('a', { href: 'https://listenbrainz.org', target: '_blank', rel: 'noopener noreferrer', text: 'listenbrainz.org' }), ' en zet in Web Scrobbler ListenBrainz aan. Je mag ook de link naar je profiel plakken.'));
      } else {
        lbl.textContent = 'Last.fm-naam'; inp.placeholder = 'Je Last.fm-naam, bijv. kaasfan'; inp.setAttribute('aria-label', 'Last.fm-naam'); inp.inputMode = 'text';
        info.textContent = 'Infinitum kijkt op Last.fm welk nummer je nu luistert. Last.fm krijgt de muziek door van Spotify, Apple Music of YouTube. Let op: werkt alleen als de beheerder een Last.fm-key met Pro heeft.';
        hint.replaceChildren(h('div', { text: 'Nog geen Last.fm of weet je niet hoe het werkt? Bekijk de uitleg (video).' }));
      }
    }
    const run = async () => {
      let val = sel === 'desktop' ? '' : sel === 'discord' ? cleanDc(inp.value) : sel === 'listenbrainz' ? cleanLb(inp.value) : cleanName(inp.value);
      msg.className = 'lfm-msg'; msg.textContent = '';
      if (sel === 'discord' && !DC_ID.test(val)) { msg.classList.add('bad'); msg.textContent = 'Dit is geen Discord-ID. Het ID bestaat alleen uit cijfers (17 tot 20). Je gebruikersnaam werkt niet: zie de stappen hieronder.'; return; }
      if (sel === 'listenbrainz' && !LB_NAME.test(val)) { msg.classList.add('bad'); msg.textContent = 'Vul je ListenBrainz-naam in (2 tot 64 tekens). Je mag ook de link naar je profiel plakken.'; return; }
      if (sel === 'lastfm' && !LFM_NAME.test(val)) { msg.classList.add('bad'); msg.textContent = 'Vul je Last.fm-naam in (2 tot 15 tekens: letters, cijfers, _ en -). Je mag ook de link naar je Last.fm-profiel plakken.'; return; }
      go.disabled = true; go.textContent = 'Even kijken…';
      const j = sel === 'desktop' ? await dmProbe() : sel === 'discord' ? await lanyardProbe(val) : await ask(val, sel);
      go.disabled = false; go.textContent = 'Koppelen en testen';
      if (!j.ok) { msg.classList.add('bad'); msg.textContent = j.reason || 'Dat is niet gelukt.'; return; }
      cfg().src = sel; if (sel === 'discord') cfg().dc = val; else if (sel === 'listenbrainz') cfg().lb = val; else if (sel === 'lastfm') cfg().user = val;
      cfg().show = true; if (cfg().prompt === 'never') cfg().prompt = 'ask';
      X.saveSet();
      msg.classList.add('good');
      msg.textContent = j.playing ? `Gekoppeld! Nu speelt: ${j.title} – ${j.artist}.` : (sel === 'desktop' ? 'Gekoppeld! Er speelt nu niets in Spotify of Apple Music. Start een nummer: het staat meteen onder je naam.' : sel === 'discord' ? 'Gekoppeld! Er speelt nu niets. Start een nummer in Spotify (met Discord open): het staat meteen onder je naam.' : 'Gekoppeld! Er speelt nu niets. Start een nummer: binnen een minuut staat het onder je naam.');
      go.hidden = true; fin.hidden = false; fin.focus();
      refresh(); X.rerender();
    };
    go.addEventListener('click', run);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    pick(sel);
    openDialog(
      h('h3', { text: 'Muziekstatus koppelen' }),
      seg, info,
      field,
      msg, hint,
      h('div', { class: 'dlg-actions' }, guideBtn,
        h('button', { class: 'ghost', type: 'button', text: 'Sluiten', onclick: closeDialog }), go, fin));
    setTimeout(() => inp.focus(), 50);
  }

  /* ---------- de uitleg (video; vervangt de oude tekstuele handleiding) ---------- */
  const GUIDE_VID = 'https://infinitum-chat.github.io/vids/last.fm-koppelen.html';
  // schermvullend, net als de installatievideo; een open venster zit altijd boven alles, dus dat gaat eerst dicht en komt (bij "back") weer terug
  function openGuide(back) { closeDialog(); X.openIntro(GUIDE_VID, false, 'Uitleg: Last.fm koppelen', back); }

  /* ---------- melding bij het eerste bezoek ---------- */
  const laterKey = () => 'infinitum-lfm-later-' + (S.me?.uid || '');
  function schedulePrompt() {
    clearTimeout(st.promptTimer);
    st.promptTimer = setTimeout(maybePrompt, 7000);
  }
  function settingsLoaded() { st.settingsReady = true; }
  function maybePrompt() {
    if (!S.me || (!base() && !(DM() && DM().supported))) return;
    if (!st.settingsReady) { if (++st.promptTries < 8) st.promptTimer = setTimeout(maybePrompt, 4000); return; }   // wacht tot je instellingen binnen zijn
    if (linked() || cfg().prompt === 'never') return;
    try { if (sessionStorage.getItem(laterKey())) return; } catch {}
    // niet bovenop het cookievenster, een geopend venster of een gesprek
    if (document.querySelector('.cookie-wrap, .lfm-card') || dlg.open || document.fullscreenElement) { st.promptTimer = setTimeout(maybePrompt, 15000); return; }
    const gone = () => card.remove();
    const card = h('div', { class: 'lfm-card panel', role: 'dialog', 'aria-label': 'Muziekstatus koppelen' },
      h('div', { class: 'lfm-card-t' }, h('b', { text: 'Toon wat je luistert' }),
        h('small', { text: 'Koppel de desktopapp, Discord (Spotify, direct), ListenBrainz of Last.fm en je vrienden zien wat je luistert.' })),
      h('div', { class: 'lfm-card-a' },
        h('button', { class: 'btn-ok', type: 'button', text: 'Koppelen', onclick: () => { gone(); openSetup(true); } }),
        h('button', { class: 'ghost sm', type: 'button', text: 'Later', onclick: () => { try { sessionStorage.setItem(laterKey(), '1'); } catch {} gone(); } }),
        h('button', { class: 'linkish', type: 'button', text: 'Niet meer tonen', onclick: () => {
          cfg().prompt = 'never'; X.saveSet(); gone();
          toast('Oké, deze melding komt niet meer. Koppelen kan altijd bij Instellingen, Muziekstatus.');
        } })));
    document.body.append(card);
  }

  return { start, stop, refresh, clear, settingsLoaded, activityOf, actEl, paintAll, callBadge, profileBlock, badge, settingsSec, openGuide, openSetup, cleanName };
}
