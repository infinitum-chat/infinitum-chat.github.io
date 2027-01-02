import { _t, _ta } from './i18n.js?v=1.0.131';
import { zeker } from './zeker.js?v=1.0.59';
/* pb249: je muziekapp bedienen vanuit Infinitum (eerst alleen op de testsite).
   - Bediening (play/pauze, vorige, volgende, spoelen, shuffle, herhalen, volume): via de desktopapp (1.1.27), die Spotify of Apple Music
     zelf aanstuurt (Windows: mediabediening van Windows; Mac: AppleScript). Kan de desktopapp iets niet (bijv. het volume op Windows)
     en is het Spotify, dan via je Spotify-koppeling (de server, Spotify Premium nodig). Zonder desktopapp (website, telefoon) ook via
     de koppeling, als Spotify ergens aan staat.
   - Afspeellijsten: Spotify via de koppeling (afspeellijsten, Gelikete nummers, wachtrij, afspelen, aan wachtrij toevoegen), Apple Music
     alleen op de Mac via de desktopapp (de Apple Music-app op Windows laat dat niet toe). Je openbare Spotify-afspeellijsten kun je delen op
     je muziekprofiel.
   Waar het staat: in het menu van het muzieknootje bovenin (mini-speler), op volledig scherm bij je eigen songtekst (knoppen, en de
   wachtrij in plaats van de songtekst) en op je eigen muziekprofiel (Mijn afspeellijsten).
   pb252: Apple Music-afspeellijsten delen (de Mac stuurt een kopie naar de server, opnieuw zodra de Muziek-app weer open is), overal een
   hoes (zo nodig via Apple opgezocht), een zoekbalk, en gedeelde lijsten van anderen openen met previews in plaats van een Spotify-link. */

const I = (p, w) => '<svg viewBox="0 0 24 24" width="' + (w || 18) + _t('" height="') + (w || 18) + _t('" aria-hidden="true" focusable="false">') + p + '</svg>';
const S_ = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const IC = {
  play: I('<path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" fill="currentColor"/>', 22),
  pause: I('<rect x="6" y="5" width="4.2" height="14" rx="1.2" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2" fill="currentColor"/>', 22),
  prev: I('<path d="M18 6.2v11.6a.8.8 0 0 1-1.25.66L9 13.2v4.3H6.5V6.5H9v4.3l7.75-5.26A.8.8 0 0 1 18 6.2z" fill="currentColor"/>'),
  next: I('<path d="M6 6.2v11.6a.8.8 0 0 0 1.25.66L15 13.2v4.3h2.5V6.5H15v4.3L7.25 5.54A.8.8 0 0 0 6 6.2z" fill="currentColor"/>'),
  shuf: I('<path ' + S_ + ' d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  rep: I('<path ' + S_ + ' d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>'),
  vol: I('<path ' + S_ + ' d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7"/>'),
  q: I('<path ' + S_ + ' d="M3 6h13M3 12h13M3 18h9M19 14v6M16 17h6"/>'),
  lyr: I('<path ' + S_ + ' d="M4 6h16M4 10h16M4 14h10M4 18h7"/>'),
  list: I('<path ' + S_ + ' d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  plus: I('<path ' + S_ + ' d="M12 5v14M5 12h14"/>', 16),
  qadd: I('<path ' + S_ + ' d="M3 6h12M3 12h12M3 18h8M18 13v8M14 17h8"/>', 16),   // pb257: aan de wachtrij
  top: I('<path ' + S_ + ' d="M5 4h14M12 20V9M7 13l5-5 5 5"/>', 16),
  x: I('<path ' + S_ + ' d="M6 6l12 12M18 6L6 18"/>', 16),
  grip: I('<g fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g>', 16),
  back: I('<path ' + S_ + ' d="M15 18l-6-6 6-6"/>'),
  share: I('<path ' + S_ + ' d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5"/>', 16),   // pb263: delen
  check: I('<path ' + S_ + ' d="M5 12.5l4.5 4.5L19 7"/>', 16),
  heart: I('<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.3h2c.7-1.1 2.2-2.3 4.3-2.3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="currentColor"/>'),
};
const ERR = _ta({
  premium: 'Dit kan alleen met Spotify Premium.',
  nodevice: 'Spotify staat nergens aan. Open Spotify op je pc of telefoon en probeer het opnieuw.',
  relink: 'Koppel Spotify opnieuw (knop hieronder of Instellingen → Muziekstatus) om dit te kunnen.',
  nolink: 'Koppel eerst Spotify (Instellingen → Muziekstatus).',
  noapp: 'Er speelt nu niets in Spotify of Apple Music.',
  off: 'De desktopapp kan je muziekapp nu niet bedienen.',
  novol: 'Het volume kan hier niet worden aangepast.',
  busy: 'Spotify krijgt even te veel verzoeken. Probeer het zo opnieuw.',
  net: 'Spotify is even niet bereikbaar.',
  forbidden: 'Spotify staat dit niet toe.',
  notfound: 'Spotify kon dit niet vinden.',
  notmine: 'Spotify laat de nummers van deze lijst hier niet zien (dat mag alleen bij lijsten die je zelf hebt gemaakt). Afspelen en Willekeurig werken wel.',   // pb250
  win: 'Apple Music-afspeellijsten kunnen alleen op een Mac (de Apple Music-app op Windows laat dat niet toe).',
  closed: 'Open eerst de Muziek-app.',
  oldapp: 'Werk de desktopapp bij (1.1.31 of nieuwer) om albums af te spelen.',   // pb263
  denied: 'macOS gaf geen toestemming. Zet Infinitum aan bij Systeeminstellingen → Privacy en beveiliging → Automatisering (bij Muziek).',
}, 'premium', 'nodevice', 'relink', 'nolink', 'noapp', 'off', 'novol', 'busy', 'net', 'forbidden', 'notfound', 'notmine', 'win', 'closed', 'oldapp', 'denied');
const errText = (e) => ERR[e] || _t('Dat lukte niet.');
const clock = (ms) => { const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
const IMG_OK = /^https:\/\/(?:i\.scdn\.co\/image|is\d-ssl\.mzstatic\.com|(?:e-)?cdns?-images\.dzcdn\.net\/images\/cover)\/[^\s"'()<>\\]{1,300}$/;   // pb256e: ook hoezen van Deezer
const KEY_OPS = { next: 'next', prev: 'prev', seek: 'seek', shuffle: 'shuf', repeat: 'rep', volume: 'vol' };

export function createPlayer(X) {
  const { h } = X;
  const D = () => (typeof window !== 'undefined' && window.infinitumDesktop && window.infinitumDesktop.media) || null;
  const mac = () => { const d = D(); return !!(d && d.platform === 'darwin' && d.lib); };
  const spi = () => (X.spInfo ? X.spInfo() : null) || {};
  const spLinked = () => !!spi().linked;
  const spOk = () => !!(spi().linked && spi().scope_ok);
  const call = (body) => X.pbCall('/api/spotify', body);
  const P = { sp: null, spAt: 0, spBusy: false, opt: null, poll: 0 };
  const LIB = { tab: '', sp: null, am: null, open: null, busy: false, err: '', q: '', ams: null, amsBusy: false };   // blijft staan als het profiel opnieuw wordt getekend
  const mpCall = (body) => X.pbCall('/api/music-profile', body);   // pb252

  /* pb254: een afspeellijst sorteren (zoals 'Sorteren op' in Spotify). Afspelen volgt die volgorde; de lijst zelf verandert niet. */
  const SORTS = [_ta(['std', 'Eigen volgorde'], 1), _ta(['new', 'Laatst toegevoegd'], 1), _ta(['old', 'Eerst toegevoegd'], 1), _ta(['title', 'Titel (A-Z)'], 1), _ta(['artist', 'Artiest (A-Z)'], 1), _ta(['dur', 'Duur'], 1)];
  const SORT_MAX = 1000;   // zoveel nummers worden hooguit geladen om te sorteren
  LIB.sort = (() => { try { const v = localStorage.getItem('ply-sort'); return SORTS.some((x) => x[0] === v) ? v : 'std'; } catch { return 'std'; } })();
  const COLL = typeof Intl !== 'undefined' && Intl.Collator ? new Intl.Collator('nl', { sensitivity: 'base', numeric: true }) : null;
  const cmpT = (a, b) => (COLL ? COLL.compare(a || '', b || '') : String(a || '').localeCompare(String(b || '')));
  const SORT_FN = {
    new: (a, b) => (b.x.at || -1) - (a.x.at || -1),
    old: (a, b) => (a.x.at || 9e15) - (b.x.at || 9e15),
    title: (a, b) => cmpT(a.x.t, b.x.t) || cmpT(a.x.a, b.x.a),
    artist: (a, b) => cmpT(a.x.a, b.x.a) || cmpT(a.x.t, b.x.t),
    dur: (a, b) => (a.x.d || 0) - (b.x.d || 0),
  };
  // [{ x: nummer, n: plek in de lijst }] in de gekozen volgorde
  function sortItems(items, how) {
    const l = items.map((x, n) => ({ x, n })), f = SORT_FN[how];
    return f ? l.sort((a, b) => f(a, b) || a.n - b.n) : l;
  }
  function sortSel(onPick) {
    const el = h('select', { class: 'ply-sort', 'aria-label': _t('Sorteren'), title: _t('Sorteren') }, SORTS.map(([v, t]) => h('option', { value: v, text: t, selected: LIB.sort === v })));
    el.addEventListener('change', () => { LIB.sort = el.value; try { localStorage.setItem('ply-sort', LIB.sort); } catch { /* privé-venster */ } onPick(); });
    el.addEventListener('keydown', (e) => e.stopPropagation());   // spatie op volledig scherm
    return el;
  }

  /* pb252: hoesje bij een nummer. Bekende hoes, anders (zodra hij in beeld komt) via Apple opzoeken. */
  const ART_OK = (u) => typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]{1,300}$/.test(u);
  const SEEN = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { SEEN.unobserve(e.target); const f = e.target.plyLook; e.target.plyLook = null; if (f) f(); } }, { rootMargin: '200px' }) : null;
  function artEl(t, a, i, cls) {
    cls = cls || 'ply-qart';
    const ph = h('span', { class: cls === 'mp-art' ? 'mp-art mp-noart' : cls + ' none', text: '♪' });
    const put = (u, apple) => {
      if (!ART_OK(u) || !ph.parentNode) return;
      const img = h('img', { class: cls, src: u, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
      img.addEventListener('error', () => { if (!img.parentNode) return; img.replaceWith(ph); if (!apple) look(); }, { once: true });
      ph.replaceWith(img);
    };
    const look = () => { if (X.trackArt && t && a) X.trackArt(t, a).then((u) => put(u, true)).catch(() => {}); };
    if (i && IMG_OK.test(i)) {
      const img = h('img', { class: cls, src: i, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
      img.addEventListener('error', () => { if (!img.parentNode) return; img.replaceWith(ph); look(); }, { once: true });
      return img;
    }
    if (SEEN) { ph.plyLook = look; setTimeout(() => { if (ph.isConnected && ph.plyLook) SEEN.observe(ph); else if (ph.plyLook) look(); }, 0); }
    else setTimeout(look, 0);
    return ph;
  }

  function desk() {
    const m = X.dmMedia ? X.dmMedia() : null;
    return m && (m.app === 'spotify' || m.app === 'apple-music') && m.title ? m : null;
  }
  // wat er nu speelt, en wat je kunt bedienen
  function cur() {
    const d = desk(), now = Date.now(), sp = P.sp && P.sp.ok && !P.sp.none ? P.sp : null;
    let c = null;
    if (d) {
      const k = d.ctl || null, can = (k && k.can) || {}, viaSp = d.app === 'spotify' && spOk();
      const pos = Math.max(0, (Number(d.pos) || 0) + (d.playing !== false ? now - (Number(d.ts) || now) : 0));
      c = { src: 'desk', app: d.app, t: d.title, a: d.artist, i: d.art || '', d: Number(d.dur) || 0, p: d.dur > 0 ? Math.min(d.dur, pos) : pos, playing: d.playing !== false,
        shuf: k ? !!k.shuf : !!(viaSp && sp && sp.shuf), rep: k ? k.rep : (viaSp && sp ? sp.rep : 'off'),
        vol: can.vol ? k.vol : (viaSp && sp && sp.can && sp.can.vol ? sp.vol : null),
        can: { next: !!can.next || viaSp, prev: !!can.prev || viaSp, seek: !!can.seek || viaSp, shuf: !!can.shuf || viaSp, rep: !!can.rep || viaSp,
          vol: !!can.vol || !!(viaSp && sp && sp.can && sp.can.vol), rep1: can.rep1 !== false } };
    } else if (sp && sp.item && spOk()) {
      const pos = Math.max(0, (Number(sp.p) || 0) + (sp.playing ? now - P.spAt : 0));
      c = { src: 'sp', app: 'spotify', t: sp.item.t, a: sp.item.a, i: sp.item.i || '', d: sp.item.d || 0, p: sp.item.d ? Math.min(sp.item.d, pos) : pos, playing: !!sp.playing,
        shuf: !!sp.shuf, rep: sp.rep || 'off', vol: sp.can && sp.can.vol ? sp.vol : null, dev: sp.dev || '',
        can: { next: sp.can.next !== false, prev: sp.can.prev !== false, seek: sp.can.seek !== false, shuf: sp.can.shuf !== false, rep: sp.can.rep !== false, vol: !!sp.can.vol, rep1: true } };
    }
    if (c && P.opt && Date.now() - P.opt.at < 3500 && P.opt.key === c.t + '|' + c.a) {   // net zelf veranderd: dat tonen tot de app het bevestigt
      const o = P.opt;
      if ('playing' in o) c.playing = o.playing;
      if ('shuf' in o) c.shuf = o.shuf;
      if ('rep' in o) c.rep = o.rep;
      if ('vol' in o) c.vol = o.vol;
      if ('p' in o) c.p = o.p + (c.playing ? Date.now() - o.at : 0);
    }
    return c;
  }
  // Spotify via de koppeling: wat er speelt (alleen zolang er een speler in beeld is)
  async function spPoll() {
    if (!spOk() || P.spBusy) return;
    P.spBusy = true;
    try { const r = await call({ action: 'player' }); P.sp = r; P.spAt = Date.now(); }
    catch { /* volgende keer */ }
    finally { P.spBusy = false; }
  }
  function ensurePoll() {
    if (P.poll) return;
    spPoll();
    P.poll = setInterval(() => {
      if (!document.querySelector('.ply') && !otherWin()) { clearInterval(P.poll); P.poll = 0; return; }
      if (document.hidden && !otherWin()) return;
      const d = desk();
      if (spOk() && (!d || d.app === 'spotify')) spPoll();   // met de desktopapp alleen voor wat die niet kan (volume)
    }, 5000);
  }

  async function run(op, v) {
    const c = cur(); if (!c) { X.toast(errText('noapp')); return; }
    if (op === 'next' && !(c.app === 'spotify' && IQ.sent)) { const hd = iqHead(c.app); if (hd && (c.app === 'spotify' ? spOk() : mac())) { await iqPlay(hd); return; } }   // pb257: Volgende = het volgende uit je wachtrij
    const key = c.t + '|' + c.a, o = { key, at: Date.now() };
    if (op === 'toggle') o.playing = !c.playing;
    if (op === 'shuffle') o.shuf = !!v;
    if (op === 'repeat') o.rep = v;
    if (op === 'volume') o.vol = v;
    if (op === 'seek') o.p = v;
    P.opt = o; paintAll();
    const d = D(), dm = desk(), k = dm && dm.ctl;
    const deskCan = c.src === 'desk' && d && d.cmd && (op === 'toggle' || (k && k.can && k.can[KEY_OPS[op]]));
    let r = null;
    if (deskCan) { try { r = await d.cmd({ op, v }); } catch { r = null; } }
    if ((!r || !r.ok) && c.app === 'spotify' && spOk()) {
      const sop = op === 'toggle' ? (c.playing ? 'pause' : 'play') : op;
      try { r = await call({ action: 'ctl', op: sop, v }); } catch (e) { r = { ok: false, err: 'net' }; }
      setTimeout(spPoll, 700);
    } else if (!r && !deskCan) r = { ok: false, err: c.app === 'spotify' ? (spLinked() ? 'relink' : 'nolink') : 'off' };
    if (!r || !r.ok) { P.opt = null; X.toast(errText(r && r.err)); }
    paintAll();
  }

  /* ---------- pb257: je eigen Infinitum-wachtrij ----------
     Spotify en de Muziek-app laten niet toe dat een ander hun wachtrij herschikt. Daarom houdt Infinitum er zelf een bij (op dit apparaat):
     nummers erin zetten (los of een hele afspeellijst), bovenaan zetten, verslepen, weghalen. Zodra een nummer bijna klaar is zet Infinitum
     het volgende klaar: bij Spotify vlak voor het einde in de wachtrij van Spotify (dan sluit het naadloos aan), bij Apple Music (Mac) speelt de
     desktopapp het af als het nummer afgelopen is. Werkt zolang Infinitum open is. Een nummer van Spotify wacht tot Spotify speelt (en andersom). */
  const IQ_KEY = 'inf_q_v1', IQ_MAX = 500, IQ_LEAD = 'inf_q_lead';
  const IQ = { items: [], sent: null, key: '', left: 1e9, busy: false, hold: 0, me: Math.random().toString(36).slice(2) };
  const IQV = new Set();   // wachtrij-lijsten in beeld (opnieuw tekenen als hij verandert)
  const iqSrc = (app) => (app === 'spotify' ? 'sp' : 'am');
  const iqNorm = (v) => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const iqSame = (x, c) => iqNorm(x.t) === iqNorm(c.t) && iqNorm(x.a) === iqNorm(c.a);
  function iqLoad() {
    try { const j = JSON.parse(localStorage.getItem(IQ_KEY) || 'null'); IQ.items = j && Array.isArray(j.items) ? j.items.filter((x) => x && x.id && x.t && (x.src === 'sp' ? /^spotify:track:[A-Za-z0-9]{22}$/.test(x.uri || '') : x.src === 'am' && x.pl)).slice(0, IQ_MAX) : []; IQ.sent = j && j.sent && IQ.items.some((x) => x.id === j.sent.id) ? j.sent : null; }
    catch { IQ.items = []; }
  }
  function iqSave() {
    try { localStorage.setItem(IQ_KEY, JSON.stringify({ items: IQ.items, sent: IQ.sent })); } catch { /* vol of privé-venster: alleen voor nu */ }
    for (const f of [...IQV]) { if (!f.isConnected) { IQV.delete(f); continue; } f.mpIq(); }
  }
  iqLoad();
  if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === IQ_KEY) { iqLoad(); for (const f of IQV) if (f.isConnected) f.mpIq(); } });   // ander tabblad
  // x = nummer uit een lijst; kind 'sp' of 'am', pl = de afspeellijst, k = plek in die lijst (Apple Music)
  function iqItem(kind, pl, x, k) {
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), src: kind, t: String(x.t || '').slice(0, 200), a: String(x.a || '').slice(0, 200), d: Number(x.d) || 0,
      i: kind === 'sp' && IMG_OK.test(x.i || '') ? x.i : '', uri: kind === 'sp' ? x.uri || '' : '', pl: pl && pl.id ? pl.id : '', k: kind === 'am' ? Number(k) || 0 : 0 };
  }
  function iqAdd(list, top) {
    const room = IQ_MAX - IQ.items.length, add = list.filter((x) => x.src === 'am' ? x.pl && x.k : x.uri).slice(0, Math.max(0, room));
    if (!add.length) { X.toast(room <= 0 ? _t('Je wachtrij is vol ({0} nummers).', IQ_MAX) : _t('Dat nummer kan niet in de wachtrij.')); return 0; }
    IQ.items = top ? add.concat(IQ.items) : IQ.items.concat(add);
    iqSave();
    X.toast(_t('{0} in je wachtrij{1}.{2}', (add.length === 1 ? _t('"{0}" staat', add[0].t) : _t('{0} nummers staan', add.length)), (top ? _t(' (bovenaan)') : ''), (add.length < list.length ? _t(' (Niet alles paste: hooguit {0}.)', IQ_MAX) : '')));
    return add.length;
  }
  function iqDrop(id) { IQ.items = IQ.items.filter((x) => x.id !== id); if (IQ.sent && IQ.sent.id === id) IQ.sent = null; iqSave(); }
  function iqMove(id, to) {
    const i = IQ.items.findIndex((x) => x.id === id); if (i < 0) return;
    const [x] = IQ.items.splice(i, 1); IQ.items.splice(Math.max(0, Math.min(to, IQ.items.length)), 0, x); iqSave();
  }
  const iqHead = (app) => IQ.items.find((x) => x.src === iqSrc(app) && !(IQ.sent && IQ.sent.id === x.id)) || null;
  // nu afspelen (en uit de wachtrij halen)
  async function iqPlay(x, quiet) {
    if (IQ.busy) return false;
    IQ.busy = true; IQ.hold = Date.now() + 5000;
    let r = null;
    try {
      if (x.src === 'sp') r = await call(x.pl ? { action: 'play', id: x.pl, uri: x.uri } : { action: 'play', uris: [x.uri], uri: x.uri });
      else if (mac()) r = await D().lib({ what: 'play', id: x.pl, index: x.k });
      else r = { ok: false, err: 'win' };
    } catch { r = { ok: false, err: 'net' }; }
    IQ.busy = false;
    if (r && r.ok) { iqDrop(x.id); IQ.key = x.t + '|' + x.a; if (x.src === 'sp') setTimeout(spPoll, 900); return true; }
    if (!quiet) X.toast(errText(r && r.err));
    return false;
  }
  // één tabblad (of de desktopapp) doet het werk, anders komt alles dubbel in Spotify
  function iqLead() {
    try {
      const l = JSON.parse(localStorage.getItem(IQ_LEAD) || 'null'), now = Date.now();
      if (l && l.me !== IQ.me && now - l.at < 4000 && !document.hasFocus()) return false;
      if (l && l.me !== IQ.me && now - l.at < 4000 && l.desk && !D()) return false;   // de desktopapp gaat voor
      localStorage.setItem(IQ_LEAD, JSON.stringify({ me: IQ.me, at: now, desk: !!D() }));
      return true;
    } catch { return true; }
  }
  async function iqTick() {
    if (!IQ.items.length || IQ.busy || !iqLead()) return;
    const d = desk();
    if (spOk() && (!d || d.app === 'spotify') && !P.spBusy && Date.now() - P.spAt > (IQ.left < 25000 ? 2000 : 5000)) spPoll();   // ook zonder speler in beeld
    const c = cur();
    if (!c) return;
    if (IQ.sent && Date.now() - IQ.sent.at > 15 * 60000) { IQ.sent = null; iqSave(); }
    const key = c.t + '|' + c.a, left = c.d > 0 ? Math.max(0, c.d - c.p) : 1e9, src = iqSrc(c.app);
    if (key !== IQ.key) {
      const near = IQ.left < 9000;   // het vorige nummer was (bijna) afgelopen, niet zelf weggeklikt
      IQ.key = key; IQ.left = left;
      const hit = IQ.items.find((x) => x.src === src && iqSame(x, c) && (IQ.sent ? x.id === IQ.sent.id : x === iqHead(c.app)));
      if (hit) { if (IQ.sent && IQ.sent.id === hit.id) IQ.sent = null; iqDrop(hit.id); return; }   // het klaargezette nummer speelt nu
      const hd = iqHead(c.app);
      if (src === 'am' && near && hd && Date.now() > IQ.hold && c.rep !== 'track') await iqPlay(hd, true);   // Apple Music ging zelf verder: toch het nummer uit je wachtrij
      return;
    }
    IQ.left = left;
    const hd = iqHead(c.app);
    if (!hd || !c.playing || c.rep === 'track' || Date.now() < IQ.hold) return;
    if (src === 'sp' && left < 15000 && !IQ.sent && spOk()) {   // vlak voor het einde in de wachtrij van Spotify: naadloos
      IQ.sent = { id: hd.id, at: Date.now() }; iqSave();
      try { const r = await call({ action: 'queue_add', uri: hd.uri }); if (!r || !r.ok) { IQ.sent = null; iqSave(); IQ.hold = Date.now() + 20000; } }
      catch { IQ.sent = null; iqSave(); IQ.hold = Date.now() + 20000; }
    } else if (src === 'am' && left < 1500 && mac()) await iqPlay(hd, true);
  }
  if (typeof window !== 'undefined') setInterval(() => { iqTick().catch(() => {}); }, 1000);

  /* ---------- de knoppen (mini-speler, volledig scherm) ---------- */
  const BARS = new Set();
  // pb267: staat er een balk in het zwevende venster (een ander document)? Dan ook verversen en peilen als Infinitum zelf op de achtergrond staat
  const otherWin = () => { for (const b of BARS) if (b.el.isConnected && b.el.ownerDocument !== document) return true; return false; };
  function paintAll() { for (const b of BARS) { if (!b.el.isConnected) { if (b.seen) BARS.delete(b); continue; } b.seen = true; b.paint(); } }
  setInterval(() => { if (BARS.size && (!document.hidden || otherWin())) paintAll(); }, 500);
  // opt.head = hoes + titel erbij (mini-speler); opt.onQueue = knop "Wachtrij" (volledig scherm)
  function bar(opt) {
    opt = opt || {};
    const btn = (cls, title, html, fn) => h('button', { class: 'ply-b ' + cls, type: 'button', title, 'aria-label': title, html, onclick: (e) => { e.stopPropagation(); fn(); } });
    const shuf = btn('ply-shuf', _t('Shuffle'), IC.shuf, () => { const c = cur(); if (c) run('shuffle', !c.shuf); });
    const prev = btn('ply-prev', _t('Vorige'), IC.prev, () => run('prev'));
    const pp = btn('ply-pp', _t('Afspelen'), IC.play, () => run('toggle'));
    const next = btn('ply-next', _t('Volgende'), IC.next, () => run('next'));
    const rep = btn('ply-rep', _t('Herhalen'), IC.rep, () => { const c = cur(); if (!c) return; const order = c.can.rep1 ? ['off', 'list', 'track'] : ['off', 'list']; run('repeat', order[(order.indexOf(c.rep) + 1) % order.length]); });
    const volIn = h('input', { class: 'ply-vol-in', type: 'range', min: '0', max: '100', step: '1', 'aria-label': _t('Volume') });
    let volT = 0;
    volIn.addEventListener('input', () => { clearTimeout(volT); const v = Math.round(Number(volIn.value)); P.opt = Object.assign(P.opt && P.opt.key ? P.opt : {}, { key: (cur() || {}).t + '|' + (cur() || {}).a, at: Date.now(), vol: v }); volT = setTimeout(() => run('volume', v), 250); });
    volIn.addEventListener('click', (e) => e.stopPropagation());
    // pb256: volume is een knop; klik erop en het schuifje klapt uit (klik ernaast of Esc = weer dicht)
    const volPct = h('span', { class: 'ply-volp', text: '' });
    const volBtn = h('button', { class: (opt.fs ? 'mp-fsbtn' : 'ghost sm') + ' ply-volb', type: 'button', title: _t('Volume'), 'aria-label': _t('Volume'), 'aria-expanded': 'false', html: IC.vol }, volPct);
    const volBox = h('span', { class: 'ply-volbox' }, volIn);
    const vol = h('div', { class: 'ply-vol' }, volBtn, volBox);
    const volSet = (on) => { vol.classList.toggle('open', on); volBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) setTimeout(() => volIn.focus({ preventScroll: true }), 30); };
    volBtn.addEventListener('click', (e) => { e.stopPropagation(); volSet(!vol.classList.contains('open')); });
    const volShow = () => { const v = Math.round(Number(volIn.value)); volPct.textContent = v + '%'; volIn.style.setProperty('--v', v + '%'); };
    volIn.addEventListener('input', volShow);
    // Esc via het venster (vóór het menu en volledig scherm): sluit dan alleen het volume
    const volWin = () => (vol.ownerDocument || document).defaultView || window;
    const volEsc = (e) => { if (!vol.isConnected) { volWin().removeEventListener('keydown', volEsc, true); return; } if (e.key === 'Escape' && vol.classList.contains('open')) { e.stopImmediatePropagation(); e.preventDefault(); volSet(false); volBtn.focus({ preventScroll: true }); } };
    const volAway = (e) => { if (!vol.isConnected) { vol.ownerDocument.removeEventListener('pointerdown', volAway, true); return; } if (vol.classList.contains('open') && !vol.contains(e.target)) volSet(false); };
    queueMicrotask(() => { (vol.ownerDocument || document).addEventListener('pointerdown', volAway, true); volWin().addEventListener('keydown', volEsc, true); });
    const fill = h('i'), t1 = h('span', { text: '0:00' }), t2 = h('span', { text: '0:00' });
    const track = h('div', { class: 'ply-track', role: 'slider', 'aria-label': _t('Positie in het nummer'), tabindex: '0' }, fill);
    const prog = h('div', { class: 'ply-prog' }, t1, track, t2);
    const seekAt = (e) => { const c = cur(); if (!c || !c.can.seek || !(c.d > 0)) return; const r = track.getBoundingClientRect(); const f = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))); run('seek', Math.round(f * c.d)); };
    track.addEventListener('click', (e) => { e.stopPropagation(); seekAt(e); });
    track.addEventListener('keydown', (e) => { const c = cur(); if (!c || !c.can.seek) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); run('seek', Math.max(0, Math.min(c.d, c.p + (e.key === 'ArrowRight' ? 10000 : -10000)))); } });
    const qBtn = opt.onQueue ? h('button', { class: 'mp-fsbtn ply-qbtn', type: 'button', onclick: (e) => { e.stopPropagation(); opt.onQueue(); } }) : null;
    const listBtn = opt.lists ? h('button', { class: (opt.fs ? 'mp-fsbtn' : 'ghost sm') + ' ply-lists', type: 'button', html: _t('{0}<span>Afspeellijsten</span>', IC.list), onclick: (e) => { e.stopPropagation(); opt.lists(); } }) : null;
    const art = h('span', { class: 'ply-art' }), tt = h('b'), ta = h('small'), src = h('small', { class: 'ply-src' });
    const head = opt.head ? h('div', { class: 'ply-head' }, art, h('div', { class: 'ply-tt' }, tt, ta, src)) : null;
    const none = h('p', { class: 'hint ply-none' });
    const el = h('div', { class: 'ply' + (opt.head ? ' mini' : '') + (opt.fs ? ' fs' : '') },
      head, prog, h('div', { class: 'ply-row' }, shuf, prev, pp, next, rep), h('div', { class: 'ply-row2' }, vol, qBtn, listBtn), none);
    let lastArt = null;
    function paint() {
      const c = cur();
      el.classList.toggle('off', !c); X.dans?.(el, c, !!opt.fs);   // Eends: een dansende eend op de speler (js/eenddans.js)
      if (!c) {
        none.textContent = desk() === null && !D() && !spOk() ? (spLinked() ? _t('Koppel Spotify opnieuw om je muziek hier te bedienen.') : _t('Open Infinitum in de desktopapp of koppel Spotify om je muziek hier te bedienen.')) : _t('Er speelt nu niets in Spotify of Apple Music.');
        return;
      }
      if (head) {
        const ai = IMG_OK.test(c.i) ? c.i : '', want = ai || _t('zoek:{0}|{1}', c.t, c.a);
        if (want !== lastArt) {
          lastArt = want; art.replaceChildren(ai ? h('img', { src: ai, alt: '', referrerpolicy: 'no-referrer' }) : h('span', { text: '♪' }));
          // pb256e: geen hoes van de app (de desktopapp vond hem niet, bv. als Apple even blokkeert)? Zelf opzoeken (Apple, anders Deezer)
          if (!ai && c.t && c.a && X.trackArt) X.trackArt(c.t, c.a).then((u) => { if (lastArt === want && IMG_OK.test(u || '')) art.replaceChildren(h('img', { src: u, alt: '', referrerpolicy: 'no-referrer' })); }).catch(() => {});
        }
        tt.textContent = c.t; tt.title = c.t; ta.textContent = c.a;
        src.textContent = (c.app === 'spotify' ? _t('Spotify') : _t('Apple Music')) + (c.src === 'sp' ? (c.dev ? ' · ' + c.dev : _t(' · via je koppeling')) : '');
      }
      pp.innerHTML = c.playing ? IC.pause : IC.play; pp.title = c.playing ? _t('Pauzeren') : _t('Afspelen'); pp.setAttribute('aria-label', pp.title);
      next.disabled = !c.can.next; prev.disabled = !c.can.prev;
      shuf.hidden = !c.can.shuf; shuf.classList.toggle('on', !!c.shuf); shuf.setAttribute('aria-pressed', String(!!c.shuf)); shuf.title = c.shuf ? _t('Shuffle uit') : _t('Shuffle aan');
      rep.hidden = !c.can.rep; rep.classList.toggle('on', c.rep !== 'off'); rep.classList.toggle('one', c.rep === 'track');
      rep.title = c.rep === 'track' ? _t('Herhaalt dit nummer (klik: uit)') : c.rep === 'list' ? _t('Herhaalt alles (klik: {0})', (c.can.rep1 ? _t('dit nummer') : _t('uit'))) : _t('Herhalen aan');
      vol.hidden = !c.can.vol || c.vol == null;
      if (!vol.hidden && document.activeElement !== volIn) { volIn.value = String(c.vol); volShow(); }
      prog.hidden = !(c.d > 0);
      if (c.d > 0) { fill.style.width = (Math.min(1, c.p / c.d) * 100).toFixed(2) + '%'; t1.textContent = clock(c.p); t2.textContent = clock(c.d); }
      track.classList.toggle('noseek', !c.can.seek);
      if (qBtn) qBtn.innerHTML = opt.queueOn && opt.queueOn() ? IC.lyr + '<span>Songtekst</span>' : IC.q + '<span>Wachtrij</span>';
      if (listBtn && opt.listsOn) { const on = opt.listsOn(); if (listBtn.classList.contains('on') !== on) { listBtn.classList.toggle('on', on); listBtn.innerHTML = on ? IC.lyr + '<span>Songtekst</span>' : IC.list + '<span>Afspeellijsten</span>'; } }   // pb251
    }
    const b = { el, paint, seen: false };
    BARS.add(b); paint(); ensurePoll();
    el.mpPaint = paint;
    return el;
  }
  // mini-speler voor het menu van het muzieknootje (null als er niets te bedienen is)
  function mini(onLists) {
    if (!desk() && !spOk()) return null;
    return bar({ head: true, lists: onLists });
  }

  /* ---------- wachtrij ---------- */
  function queueEl() {
    const list = h('div', { class: 'ply-qlist' }), head = h('p', { class: 'mp-kind ply-qh', text: _t('Wachtrij') });
    const iq = iqView();   // pb257: je eigen wachtrij eerst, daarna wat er in de app zelf hierna komt
    const el = h('div', { class: 'ply-queue' }, h('div', { class: 'ply-qscroll' }, iq, head, list));
    let key = '', at = 0, busy = false, seen = false, n = 0;
    let src = '';   // pb253: 'sp' of 'am': waar de rijen vandaan komen (om erheen te springen)
    const row = (x, i) => {
      const r = h('div', { class: 'ply-qrow go', role: 'button', tabindex: '0', title: _t('Dit nummer nu afspelen'), 'aria-label': _t('Nu afspelen: {0} van {1}', x.t, x.a) },
        h('span', { class: 'ply-qn' }, h('span', { text: String(i + 1) }), h('span', { class: 'ply-qplay', html: IC.play.replace(/22/g, '14') })),
        artEl(x.t, x.a, x.i),
        h('span', { class: 'ply-qt' }, h('b', { text: x.t }), h('small', { text: x.a })), h('span', { class: 'ply-qd', text: x.d ? clock(x.d) : '' }));
      const go = (e) => { e.stopPropagation(); jump(x, i, r); };
      r.addEventListener('click', go);
      r.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(e); });
      return r;
    };
    // pb253: naar een nummer in de wachtrij. Spotify: zo vaak 'volgende' (Spotify kan niet direct springen). Apple Music (Mac): dat nummer van de lijst afspelen.
    let jumping = false;
    async function jump(x, i, r) {
      if (jumping) return;
      jumping = true; r.classList.add('busy');
      let res = null;
      try {
        if (src === 'sp') res = await call({ action: 'skip', n: i + 1 });
        else if (src === 'am') {
          res = x.k ? await D().lib({ what: 'jump', index: x.k, t: x.t }) : { ok: false, err: 'bad' };
          if (res && !res.ok && res.err === 'bad') {   // oudere desktopapp: zo vaak 'volgende'
            for (let k = 0; k <= i; k++) { res = await D().cmd({ op: 'next' }); if (!res || !res.ok) break; }
          }
        }
      } catch (e) { res = { ok: false, err: 'net' }; }
      jumping = false; r.classList.remove('busy');
      if (res && res.ok) { if (src === 'sp') setTimeout(spPoll, 700); key = ''; at = 0; setTimeout(() => { key = ''; at = 0; }, 1500); }
      else if (res && res.err === 'gone') { X.toast(_t('De wachtrij is net veranderd. Kies het nummer opnieuw.')); key = ''; at = 0; }
      else X.toast(errText(res && res.err));
    }
    const msg = (t) => list.replaceChildren(h('p', { class: 'mp-lyr-note', text: t }));
    async function load() {
      const c = cur();
      if (!c) { msg(_t('Er speelt nu niets.')); return; }
      busy = true;
      try {
        if (c.app === 'spotify') {
          if (!spOk()) { msg(spLinked() ? _t('Koppel Spotify opnieuw (Instellingen → Muziekstatus) om je wachtrij hier te zien.') : _t('Koppel Spotify (Instellingen → Muziekstatus) om je wachtrij hier te zien.')); return; }
          const r = await call({ action: 'queue' });
          if (!r.ok) { msg(errText(r.err)); return; }
          head.textContent = _t('Hierna in Spotify');
          if (!r.items.length) { msg(_t('De wachtrij van Spotify is leeg.')); return; }
          src = 'sp'; list.replaceChildren(...r.items.map(row));
        } else if (c.app === 'apple-music') {   // pb257b: de Muziek-app geeft zijn echte wachtrij (Volgende) niet door; de rest van de lijst klopte vaak niet (shuffle). Alleen jouw wachtrij.
          head.textContent = ''; src = '';
          list.replaceChildren(h('p', { class: 'ply-iqempty', text: _t('Apple Music geeft zijn eigen wachtrij niet door. Wat in Jouw wachtrij staat, speelt na dit nummer.') }));
        } else if (mac()) {
          const r = await D().lib({ what: 'upnext' });
          if (!r || !r.ok) { msg(errText(r && r.err)); return; }
          head.textContent = _t('Hierna in {0}{1}', (r.list || _t('de afspeellijst')), (r.shuffle ? _t(' (shuffle staat aan: de volgorde kan anders zijn)') : ''));
          if (!r.items.length) { msg(_t('Dit is het laatste nummer van de afspeellijst.')); return; }
          src = 'am'; list.replaceChildren(...r.items.map(row));
        } else msg(_t('Apple Music op Windows geeft de wachtrij niet door. Op een Mac kan het wel.'));
      } catch (e) { msg(_t('De wachtrij ophalen lukte niet.')); }
      finally { busy = false; at = Date.now(); }
    }
    const iv = setInterval(() => {
      if (!el.isConnected) { if (seen || ++n > 40) clearInterval(iv); return; }
      seen = true;
      if (!el.offsetParent || busy || el.ownerDocument.hidden) return;   // pb267: het document waar de wachtrij in staat (ook het zwevende venster)
      const c = cur(), k = c ? c.t + '|' + c.a : '';
      if (k !== key || Date.now() - at > 15000) { key = k; load(); }
    }, 1000);
    el.mpLoad = () => { key = ''; at = 0; };
    return el;
  }

  /* pb257: je eigen wachtrij: verslepen (greepje, of pijltjestoetsen), bovenaan zetten, weghalen, klikken = nu afspelen */
  function iqView() {
    const list = h('div', { class: 'ply-qlist ply-iq' }), cnt = h('small', { class: 'ply-iqn' });
    const clear = h('button', { class: 'mp-fsbtn ply-iqclr', type: 'button', text: _t('Wissen'), title: _t('Je wachtrij leegmaken'), onclick: async (e) => { e.stopPropagation(); if (await zeker(_t('Je wachtrij leegmaken?'), _t('Leegmaken'))) { IQ.items = []; IQ.sent = null; iqSave(); } } });
    const el = h('div', { class: 'ply-iqbox' }, h('div', { class: 'ply-iqh' }, h('p', { class: 'mp-kind ply-qh', text: _t('Jouw wachtrij') }), cnt, clear), list);
    function row(x, i) {
      const sent = IQ.sent && IQ.sent.id === x.id;
      const grip = h('span', { class: 'ply-iqgrip', role: 'button', tabindex: '0', title: _t('Slepen om te verplaatsen (of pijltje omhoog/omlaag)'), 'aria-label': _t('Verplaatsen: {0}', x.t), html: IC.grip });
      const r = h('div', { class: 'ply-qrow go ply-iqrow' + (sent ? ' sent' : ''), role: 'button', tabindex: '0', title: _t('Nu afspelen'), 'aria-label': _t('Nu afspelen: {0} van {1}', x.t, x.a), 'data-id': x.id },
        grip, artEl(x.t, x.a, x.i),
        h('span', { class: 'ply-qt' }, h('b', { text: x.t }), h('small', { text: x.a + (sent ? _t(' · staat klaar in Spotify') : ' · ' + (x.src === 'sp' ? _t('Spotify') : _t('Apple Music'))) })),
        h('span', { class: 'ply-iqacts' },
          i > 0 ? h('button', { class: 'ply-tadd', type: 'button', title: _t('Bovenaan zetten'), 'aria-label': _t('Bovenaan zetten: {0}', x.t), html: IC.top, onclick: (e) => { e.stopPropagation(); iqMove(x.id, 0); } }) : null,
          h('button', { class: 'ply-tadd', type: 'button', title: _t('Uit de wachtrij halen'), 'aria-label': _t('Uit de wachtrij halen: {0}', x.t), html: IC.x, onclick: (e) => { e.stopPropagation(); iqDrop(x.id); } })));
      const go = (e) => { if (e.target.closest('button, .ply-iqgrip')) return; e.stopPropagation(); iqPlay(x); };
      r.addEventListener('click', go);
      r.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === r) go(e); });
      grip.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault(); e.stopPropagation();
        const at = IQ.items.findIndex((y) => y.id === x.id); iqMove(x.id, at + (e.key === 'ArrowUp' ? -1 : 1));
        const g = list.querySelector('[data-id="' + x.id + '"] .ply-iqgrip'); if (g) g.focus();
      });
      grip.addEventListener('click', (e) => e.stopPropagation());
      grip.addEventListener('pointerdown', (e) => drag(e, r, x));
      return r;
    }
    // slepen: de regel schuift mee, de rest maakt plaats
    function drag(e, r, x) {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      const rows = [...list.children], from = rows.indexOf(r), h0 = r.getBoundingClientRect().height + 4, y0 = e.clientY;
      let to = from;
      r.classList.add('drag'); try { r.setPointerCapture(e.pointerId); } catch { /* oud */ }
      const mids = rows.map((q) => { const b = q.getBoundingClientRect(); return b.top + b.height / 2; });
      const move = (ev) => {
        const dy = ev.clientY - y0, y = mids[from] + dy;
        to = from; while (to < rows.length - 1 && y > mids[to + 1]) to++; while (to > 0 && y < mids[to - 1]) to--;
        r.style.transform = 'translateY(' + dy + 'px)';
        rows.forEach((q, k) => { if (q !== r) q.style.transform = k > from && k <= to ? 'translateY(' + -h0 + 'px)' : k < from && k >= to ? 'translateY(' + h0 + 'px)' : ''; });
      };
      const up = () => {
        r.removeEventListener('pointermove', move); r.removeEventListener('pointerup', up); r.removeEventListener('pointercancel', up);
        rows.forEach((q) => { q.style.transform = ''; }); r.classList.remove('drag');
        if (to !== from) iqMove(x.id, to);
      };
      r.addEventListener('pointermove', move); r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
    }
    el.mpIq = () => {
      const n = IQ.items.length;
      cnt.textContent = n ? n + (n === 1 ? _t(' nummer') : _t(' nummers')) : ''; clear.hidden = !n;
      list.replaceChildren(...(n ? IQ.items.slice(0, 200).map(row) : [h('p', { class: 'ply-iqempty', text: _t('Nog leeg. Zet nummers erin met + bij een nummer in een afspeellijst.') })]),
        ...(n > 200 ? [h('p', { class: 'ply-iqempty', text: _t('En nog {0} nummers.', (n - 200)) })] : []));
    };
    el.mpIq(); IQV.add(el);
    return el;
  }

  /* ---------- afspeellijsten (je eigen muziekprofiel) ---------- */
  function relink() {
    const s = spi();
    if (!s.clientId) { X.toast(_t('Koppel Spotify in Instellingen → Muziekstatus.')); return; }
    call({ action: 'start', clientId: s.clientId, redirect: location.origin + '/spotify.html' }).then((j) => {
      if (j && j.url) { window.open(j.url, '_blank', 'noopener'); X.toast(_t('Log in bij Spotify en klik op Akkoord. Kom daarna hier terug.')); }
    }, (e) => X.toast((e && e.message) || _t('Dat lukte niet.')));
    const back = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', back); X.spRefresh?.().then(() => { LIB.sp = null; repaintLib(); }); };
    document.addEventListener('visibilitychange', back);
  }
  // pb251: de afspeellijsten kunnen twee keer tegelijk getoond worden (profiel en volledig scherm): allebei bijwerken
  const LIBELS = new Set();
  function repaintLib() {
    for (const el of [...LIBELS]) {
      LIBELS.delete(el); if (!el.isConnected) continue;
      const f = document.activeElement && document.activeElement.classList.contains('ply-search') && el.contains(document.activeElement);
      const nu = libSec(el.mpOpt); el.replaceWith(nu);
      if (f) { const s = nu.querySelector('.ply-search'); if (s) { s.focus(); try { s.setSelectionRange(s.value.length, s.value.length); } catch { /* type=search */ } } }
    }
  }
  const plCard = (p, onclick, href) => {
    const img = p.img && IMG_OK.test(p.img) ? h('img', { src: p.img, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : h('span', { class: 'ply-plnone', html: p.liked ? IC.heart : IC.list });
    if (!(p.img && IMG_OK.test(p.img)) && p.ft && p.fa && X.trackArt) X.trackArt(p.ft, p.fa).then((u) => {   // pb252: Apple Music: de hoes van het eerste nummer
      if (!u || !IMG_OK.test(u)) return;
      p.img = u;
      if (img.isConnected) img.replaceWith(h('img', { src: u, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
    }).catch(() => {});
    const cnt = p.n ? p.n + (p.n === 1 ? _t(' nummer') : _t(' nummers')) : '';
    const inner = [h('span', { class: 'ply-plimg' + (p.liked ? ' liked' : '') }, img), h('b', { text: p.name }), h('small', { text: p.alb ? (p.artist || _t('Album')) : p.by ? _t('Van {0}{1}', p.by, (cnt ? ' · ' + cnt : '')) : cnt })];   // pb263: albums (artiest), opgeslagen lijsten (van wie)
    return href ? h('a', { class: 'ply-pl', href, target: '_blank', rel: 'noopener', title: _t('Openen in Spotify') }, ...inner) : h('button', { class: 'ply-pl', type: 'button', onclick }, ...inner);
  };
  async function loadSp(more) {
    if (LIB.busy) return; LIB.busy = true; LIB.err = '';
    try {
      const off = more && LIB.sp ? LIB.sp.items.length : 0;
      const r = await call({ action: 'playlists', offset: off });
      if (!r.ok) LIB.err = errText(r.err);
      else LIB.sp = off && LIB.sp ? Object.assign(LIB.sp, { items: LIB.sp.items.concat(r.items), total: r.total }) : r;
    } catch (e) { LIB.err = (e && e.message) || _t('Dat lukte niet.'); }
    finally { LIB.busy = false; repaintLib(); }
  }
  /* pb256d: desktopapp op de Mac uit (of op een andere computer)? Dan de kopie van je Apple Music-afspeellijsten die op je profiel staan (van de server) */
  async function loadAmOff() {
    if (LIB.amOffBusy) return; LIB.amOffBusy = true;
    try { const r = await mpCall({ action: 'am_lists' }); LIB.amOff = r && r.ok && r.lists && Array.isArray(r.lists.items) ? { at: r.lists.at || 0, items: r.lists.items.filter((p) => p && /^[0-9A-F]{16}$/.test(p.id || '')) } : { at: 0, items: [] }; }
    catch { LIB.amOff = LIB.amOff || null; }
    finally { LIB.amOffBusy = false; repaintLib(); }
  }
  async function loadAm() {
    if (LIB.busy) return; LIB.busy = true; LIB.err = '';
    try {
      const r = await D().lib({ what: 'playlists' });
      // pb258: Muziek-app dicht: de laatste sync (de kopie op je profiel) laten zien in plaats van een foutmelding
      if (r && !r.ok && r.err === 'closed') { LIB.amClosed = true; if (!LIB.amOff && !LIB.amOffBusy) loadAmOff(); }
      else if (!r || !r.ok) LIB.err = errText(r && r.err);
      else { LIB.am = r; LIB.amClosed = false; }
    }
    catch { LIB.err = _t('Dat lukte niet.'); }
    finally { LIB.busy = false; repaintLib(); }
  }
  async function openList(kind, pl, more) {
    if (!more) LIB.q = '';
    const o = more && LIB.open ? LIB.open : { kind, pl, items: [], total: 0, err: '' };
    LIB.open = o; if (!more) repaintLib();
    try {
      const off = o.items.length;
      const r = kind === 'sp' ? await call({ action: 'tracks', id: pl.id, offset: off }) : kind === 'amoff' ? await mpCall({ action: 'shared_tracks', src: 'am', id: pl.id })
        : kind === 'spalb' ? await call({ action: 'album_tracks', id: pl.id, offset: off }) : kind === 'amalb' ? await D().lib({ what: 'albumtracks', id: pl.id })   // pb263: albums
        : await D().lib({ what: 'tracks', id: pl.id, offset: off });
      if (!r || !r.ok) o.err = kind === 'amoff' ? _t('Deze afspeellijst staat niet meer op je profiel.') : errText(r && r.err);
      else if (kind === 'amoff' || kind === 'amalb') { o.items = r.items || []; o.total = o.items.length; o.cut = kind === 'amoff' && (r.total || 0) > o.items.length ? r.total : 0; }   // pb256d: de kopie (hooguit 100 nummers), in één keer
      else { o.items = o.items.concat(r.items); o.total = r.total; }
    } catch (e) { o.err = (e && e.message) || _t('Dat lukte niet.'); }
    o.loaded = true;
    if (LIB.open === o) repaintLib();
  }
  // pb254: om te sorteren zijn alle nummers nodig (hooguit SORT_MAX)
  async function loadAll(o) {
    if (o.allBusy) return; o.allBusy = true;
    try {
      while (LIB.open === o && !o.err && o.items.length < Math.min(o.total, SORT_MAX)) {
        const n = o.items.length; await openList(o.kind, o.pl, true);
        if (o.items.length === n) break;
      }
    } finally { o.allBusy = false; if (LIB.open === o) repaintLib(); }
  }
  async function playList(kind, pl, opt) {
    opt = opt || {};
    IQ.hold = Date.now() + 6000;   // pb257: je kiest zelf iets: de wachtrij niet meteen ertussen
    try {
      let r;
      if (kind === 'amalb') {   // pb263: album uit de Muziek-app, in albumvolgorde (vanaf een nummer)
        const st = opt.view ? ((opt.view[opt.pos || 0] || {}).x || {}).i || 1 : opt.index || 1;
        r = await D().lib({ what: 'playalbum', id: pl.id, start: st, shuffle: opt.shuffle });
        if (r && !r.ok && r.err === 'bad') r = { ok: false, err: 'oldapp' };
      } else if (kind === 'spalb' && !opt.view) r = await call({ action: 'play', album: pl.id, uri: opt.uri || '', shuffle: opt.shuffle });   // pb263
      else if (opt.view) {   // pb254: in de gesorteerde volgorde
        const v = opt.view.slice(0, 500), pos = Math.max(0, Math.min(opt.pos || 0, v.length - 1));
        if (kind === 'sp' || kind === 'spalb') {
          const uris = v.map((y) => y.x.uri).filter(Boolean);
          r = await call({ action: 'play', uris, uri: (v[pos] && v[pos].x.uri) || '', shuffle: opt.shuffle });
        } else {
          r = await D().lib({ what: 'playsorted', id: pl.id, idx: v.map((y) => y.x.i), start: pos + 1, shuffle: opt.shuffle });
          if (r && !r.ok && r.err === 'bad') {   // oudere desktopapp: gewone volgorde
            X.toast(_t('Werk de desktopapp bij om in deze volgorde af te spelen. Nu in de gewone volgorde.'));
            r = await D().lib({ what: 'play', id: pl.id, index: pos ? (v[pos].x.i || 0) : 0, shuffle: opt.shuffle });
          }
        }
      } else r = kind === 'sp' ? await call({ action: 'play', id: pl.id, uri: opt.uri || '', shuffle: opt.shuffle })
        : await D().lib({ what: 'play', id: pl.id, index: opt.index || 0, shuffle: opt.shuffle });
      if (!r || !r.ok) {
        if (kind === 'sp' && r && r.err === 'premium' && pl.id !== 'liked') { window.open('https://open.spotify.com/playlist/' + pl.id, '_blank', 'noopener'); X.toast(_t('Zonder Premium kan Infinitum niet starten: de afspeellijst opent in Spotify.')); return; }
        X.toast(errText(r && r.err)); return;
      }
      X.toast(opt.uri || opt.index || opt.pos ? _t('Speelt af.') : kind === 'spalb' || kind === 'amalb' ? _t('Album speelt af.') : _t('Afspeellijst speelt af.'));
      setTimeout(spPoll, 900);
    } catch (e) { X.toast((e && e.message) || _t('Dat lukte niet.')); }
  }
  // pb257: de hele (gesorteerde) lijst in je wachtrij, zonder meteen af te spelen. Eerst alles laden (hooguit IQ_MAX).
  async function addAll(o, sorted) {
    if (o.qBusy) return; o.qBusy = true;
    try {
      while (LIB.open === o && !o.err && o.items.length < Math.min(o.total, IQ_MAX)) { const n = o.items.length; await openList(o.kind, o.pl, true); if (o.items.length === n) break; }
      const view = sorted ? sortItems(o.items, LIB.sort) : o.items.map((x, n) => ({ x, n }));
      iqAdd(view.map(({ x, n }) => (o.kind === 'spalb' ? iqItem('sp', null, x) : iqItem(o.kind, o.pl, x, x.i || n + 1))));   // pb263: album-nummers los (via hun uri)
    } finally { o.qBusy = false; }
  }
  // pb258: kopie op je profiel (alleen bekijken): het fragment-knopje op de hoes, zoals bij Recent geluisterd en de gedeelde lijsten
  function offRow(x) {
    const pv = X.pvBtn && x.t && x.a ? X.pvBtn({ t: x.t, a: x.a }, 'pv-list') : null;
    const li = h('li', { class: 'mp-row ply-trow', 'data-q': (x.t + ' ' + x.a).toLowerCase() },
      h('span', { class: 'mp-artw' }, artEl(x.t, x.a, '', 'mp-art'), pv),
      h('span', { class: 'mp-rt' }, h('b', { text: x.t }), h('small', { text: x.a })),
      h('span', { class: 'mp-rn', text: x.d ? clock(x.d) : '' }));
    if (pv) { li.classList.add('pv-row'); li.addEventListener('click', (e) => { if (!e.target.closest('a, button')) pv.click(); }); }
    return li;
  }
  function tracksView() {
    const o = LIB.open, kind = o.kind, pl = o.pl, alb = kind === 'spalb' || kind === 'amalb';
    const sorted = LIB.sort !== 'std' && o.loaded && !o.err && o.items.length > 1;
    if (sorted && o.items.length < Math.min(o.total, SORT_MAX) && !o.allBusy) setTimeout(() => loadAll(o), 0);
    const view = sorted ? sortItems(o.items, LIB.sort) : o.items.map((x, n) => ({ x, n }));
    const playOpt = (o2) => (sorted ? Object.assign({ view, pos: 0 }, o2) : o2);
    const head = h('div', { class: 'ply-lhead' },
      h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Terug</span>', IC.back), onclick: () => { LIB.open = null; LIB.q = ''; repaintLib(); } }),
      h('b', { text: pl.name }),
      alb && pl.artist ? h('small', { class: 'ply-lby', text: pl.artist }) : null,
      // pb263: delen in een DM (alleen je eigen afspeellijsten; albums zijn niet van jou)
      !alb && pl.id !== 'liked' && o.loaded && !o.err && o.items.length ? h('button', { class: 'ghost sm ply-sharebtn', type: 'button', title: _t('Stuur deze afspeellijst naar een vriend'), html: _t('{0}<span>Delen</span>', IC.share), onclick: (e) => shareList(o, e.currentTarget) }) : null,
      kind === 'amoff' ? null : h('div', { class: 'ply-lacts' },   // pb256d: zonder desktopapp kan Apple Music niet afspelen
        h('button', { class: 'glow sm', type: 'button', html: _t('{0}<span>Afspelen</span>', IC.play.replace(/22/g, '16')), onclick: () => playList(kind, pl, playOpt({ shuffle: false })) }),
        h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Willekeurig</span>', IC.shuf), onclick: () => playList(kind, pl, playOpt({ shuffle: true })) }),
        o.loaded && !o.err && o.items.length && kind !== 'amalb' ? h('button', { class: 'ghost sm', type: 'button', title: _t('Alle nummers achteraan je wachtrij zetten (speelt niet meteen af)'), html: _t('{0}<span>Aan wachtrij</span>', IC.qadd), onclick: () => addAll(o, sorted) }) : null));
    if (o.err) return [head, h('p', { class: 'map-err', text: o.err })];
    if (!o.loaded) return [head, h('p', { class: 'hint', text: _t('Laden…') })];
    if (!o.items.length) return [head, h('p', { class: 'hint', text: alb ? _t('Dit album is leeg.') : _t('Deze afspeellijst is leeg.') })];
    const spk = kind === 'sp' || kind === 'spalb';
    const rows = view.map(({ x, n: i }, pos) => kind === 'amoff' ? offRow(x) : h('li', { class: 'mp-row ply-trow', 'data-q': (x.t + ' ' + x.a).toLowerCase() },
      h('button', { class: 'ply-tplay', type: 'button', title: _t('Vanaf hier afspelen'), 'aria-label': _t('Vanaf hier afspelen: {0}', x.t), html: IC.play.replace(/22/g, '14'),
        onclick: () => playList(kind, pl, sorted ? { view, pos } : spk ? { uri: x.uri } : { index: x.i || i + 1 }), disabled: spk && !x.uri }),
      artEl(x.t, x.a, spk ? x.i : ''),
      h('span', { class: 'mp-rt' }, h('b', { text: x.t }), h('small', { text: x.a })),
      h('span', { class: 'mp-rn', text: x.d ? clock(x.d) : '' }),
      kind === 'amoff' || kind === 'amalb' || (spk && !x.uri) ? null : h('button', { class: 'ply-tadd', type: 'button', title: _t('Aan je wachtrij (klik met Shift: bovenaan)'), 'aria-label': _t('Aan je wachtrij toevoegen: {0}', x.t), html: IC.plus,   // pb257: je eigen wachtrij
        onclick: (e) => iqAdd([kind === 'spalb' ? iqItem('sp', null, x) : iqItem(kind, pl, x, x.i || i + 1)], e.shiftKey) })));
    const loadingAll = sorted && o.items.length < Math.min(o.total, SORT_MAX);
    return [head, kind === 'amoff' ? h('p', { class: 'hint', text: _t('De kopie op je profiel{0}. Afspelen kan {1}', (o.cut ? _t(' (de eerste {0} van {1} nummers)', o.items.length, o.cut) : ''), (mac() ? _t('als de Muziek-app open is.') : _t('als de desktopapp op je Mac aan staat.'))) }) : null, loadingAll ? h('p', { class: 'hint ply-sorting', text: _t('Alle nummers laden om te sorteren… ({0} van {1})', o.items.length, o.total) }) : null,
      sorted && o.total > SORT_MAX && o.items.length >= SORT_MAX ? h('p', { class: 'hint', text: _t('Gesorteerd: de eerste {0} nummers.', SORT_MAX) }) : null,
      h('ol', { class: 'mp-list ply-tracks' }, rows),
      !sorted && o.items.length < o.total ? h('button', { class: 'ghost sm', type: 'button', text: _t('Meer laden ({0} van {1})', o.items.length, o.total), onclick: () => openList(kind, pl, true) }) : null];
  }
  function spTab() {
    const s = spi();
    if (!s.linked) return [h('p', { class: 'hint', text: _t('Koppel Spotify in Instellingen → Muziekstatus. Daarna zie je hier je afspeellijsten en kun je ze afspelen.') })];
    if (!s.scope_ok) return [h('div', { class: 'ply-relink' },
      h('p', { class: 'hint', text: _t('Je Spotify-koppeling mag nog alleen zien wat je luistert. Koppel één keer opnieuw en geef Infinitum toestemming om je afspeellijsten te lezen en het afspelen te bedienen.') }),
      h('button', { class: 'glow sm', type: 'button', text: _t('Opnieuw koppelen'), onclick: relink }))];
    if (!LIB.sp && !LIB.err) { loadSp(); return [h('p', { class: 'hint', text: _t('Laden…') })]; }
    // pb251: per afspeellijst kiezen of hij op je muziekprofiel staat (alleen openbare lijsten)
    const shared = shareSet();
    const out = [h('p', { class: 'hint ply-share', text: shared.size
      ? _t('{0} op je muziekprofiel. Vink aan of uit wat anderen zien (alleen openbare lijsten; wie je muziekprofiel mag zien, ziet ze).', (shared.size === 1 ? _t('1 afspeellijst staat') : _t('{0} afspeellijsten staan', shared.size)))
      : _t('Vink een openbare afspeellijst aan om hem op je muziekprofiel te laten zien (wie je muziekprofiel mag zien, ziet hem dan).') })];
    if (LIB.err) out.push(h('p', { class: 'map-err', text: LIB.err }));
    if (LIB.sp) {
      const cards = [];
      if (LIB.sp.liked != null) cards.push(h('div', { class: 'ply-plw', 'data-q': 'gelikete nummers liked songs' }, plCard({ id: 'liked', name: _t('Gelikete nummers'), n: LIB.sp.liked, liked: true }, () => openList('sp', { id: 'liked', name: _t('Gelikete nummers') }))));
      for (const p of LIB.sp.items) cards.push(h('div', { class: 'ply-plw', 'data-q': String(p.name || '').toLowerCase() }, plCard(p, () => openList('sp', p)), shareBox(p, shared)));
      out.push(cards.length ? h('div', { class: 'ply-pls' }, cards) : h('p', { class: 'hint', text: _t('Je hebt nog geen afspeellijsten op Spotify.') }));
      if (LIB.sp.items.length < LIB.sp.total) out.push(h('button', { class: 'ghost sm', type: 'button', text: _t('Meer laden'), onclick: () => loadSp(true) }));
      out.push(...albSec('sp'));   // pb263
    }
    return out;
  }
  // welke lijsten gedeeld zijn: de gekozen, of (oude instelling "alle openbare") alle openbare
  function shareSet() {
    const s = spi(), ids = Array.isArray(s.share_ids) ? s.share_ids : [];
    if (ids.length) return new Set(ids);
    return new Set(s.share && LIB.sp ? LIB.sp.items.filter((p) => p.pub).map((p) => p.id) : []);
  }
  function shareBox(p, shared) {
    if (!p.pub) return h('small', { class: 'ply-plshare off', title: _t('Privé-afspeellijsten kunnen niet op je muziekprofiel staan'), text: _t('Privé') });
    const cb = h('input', { type: 'checkbox', checked: shared.has(p.id), 'aria-label': _t('{0} op mijn muziekprofiel', p.name) });
    cb.addEventListener('change', async () => {
      const set = shareSet(), on = cb.checked;
      if (on) set.add(p.id); else set.delete(p.id);
      cb.disabled = true;
      try {
        const r = await call({ action: 'share', ids: [...set] });
        if (r && r.ok) { const s = spi(); s.share = r.share; s.share_ids = r.ids || []; X.toast(on ? _t('"{0}" staat nu op je muziekprofiel.', p.name) : _t('"{0}" staat niet meer op je muziekprofiel.', p.name)); }
        else { cb.checked = !on; X.toast(errText(r && r.err)); }
      } catch (e) { cb.checked = !on; X.toast((e && e.message) || _t('Dat lukte niet.')); }
      cb.disabled = false; repaintLib();
    });
    return h('label', { class: 'ply-plshare' }, cb, h('span', { text: _t('Op mijn profiel') }));
  }
  function amTab() {
    if (!mac() && LIB.amOff && LIB.amOff.items.length) return [   // pb256d: desktopapp uit: alleen bekijken (met fragmenten)
      h('p', { class: 'hint ply-share', text: _t('De desktopapp op je Mac staat niet aan. Dit zijn je afspeellijsten die op je muziekprofiel staan{0}. Afspelen en kiezen wat op je profiel staat kan met de desktopapp.', (LIB.amOff.at ? _t(' (bijgewerkt {0})', when(LIB.amOff.at)) : '')) }),
      h('div', { class: 'ply-pls' }, LIB.amOff.items.map((p) => h('div', { class: 'ply-plw', 'data-q': String(p.name || '').toLowerCase() }, plCard(p, () => openList('amoff', p)))))];
    if (!mac()) return [h('p', { class: 'hint', text: ERR.win })];
    if (LIB.amClosed && !LIB.am) {   // pb258: Muziek-app staat dicht: de laatste sync
      const retry = h('button', { class: 'ghost sm', type: 'button', text: _t('Opnieuw proberen'), onclick: () => { LIB.amClosed = false; LIB.err = ''; LIB.am = null; repaintLib(); } });
      if (!LIB.amOff) return [h('p', { class: 'hint', text: LIB.amOffBusy ? _t('Laden…') : _t('Je Muziek-app staat niet open en er staan nog geen afspeellijsten op je muziekprofiel. Open de Muziek-app om ze te zien en te kiezen.') }), LIB.amOffBusy ? null : retry];
      return [h('p', { class: 'hint ply-share ply-amclosed', text: _t('Je Muziek-app staat niet open. Dit is de laatste sync{0}, van toen de Muziek-app open was. Zo ziet iedereen ze ook op je muziekprofiel. Open de Muziek-app om af te spelen of te kiezen wat op je profiel staat.', (LIB.amOff.at ? _t(' van {0}', when(LIB.amOff.at)) : '')) }),
        LIB.amOff.items.length ? h('div', { class: 'ply-pls' }, LIB.amOff.items.map((p) => h('div', { class: 'ply-plw', 'data-q': String(p.name || '').toLowerCase() }, plCard(p, () => openList('amoff', p)))))
          : h('p', { class: 'hint', text: _t('Er staan nog geen afspeellijsten op je muziekprofiel.') }), retry];
    }
    if (!LIB.am && !LIB.err) { loadAm(); return [h('p', { class: 'hint', text: _t('Laden…') })]; }
    if (!LIB.ams && !LIB.amsBusy) loadAms();
    const ids = new Set((LIB.ams && LIB.ams.ids) || []);
    const out = [h('p', { class: 'hint ply-share', text: (ids.size
      ? _t('{0} op je muziekprofiel{1}. Elke keer als de Muziek-app weer open is, werkt Infinitum ze bij.', (ids.size === 1 ? _t('1 afspeellijst staat') : _t('{0} afspeellijsten staan', ids.size)), (LIB.ams.at ? _t(' (bijgewerkt {0})', when(LIB.ams.at)) : ''))
      : _t('Vink een afspeellijst aan om hem op je muziekprofiel te laten zien (wie je muziekprofiel mag zien, ziet hem dan). Infinitum werkt hem bij als de Muziek-app open is.')) + (LIB.amsBusy ? _t(' Bezig met bijwerken…') : '') })];
    if (LIB.err) out.push(h('p', { class: 'map-err', text: LIB.err }), h('button', { class: 'ghost sm', type: 'button', text: _t('Opnieuw proberen'), onclick: () => { LIB.err = ''; LIB.am = null; repaintLib(); } }));
    if (LIB.am) out.push(LIB.am.items.length ? h('div', { class: 'ply-pls' }, LIB.am.items.map((p) => h('div', { class: 'ply-plw', 'data-q': String(p.name || '').toLowerCase() }, plCard(p, () => openList('am', p)), amShareBox(p, ids))))
      : h('p', { class: 'hint', text: _t('Je hebt nog geen afspeellijsten in de Muziek-app.') }));
    if (LIB.am) out.push(...albSec('am'));   // pb263
    return out;
  }
  const when = (ms) => { try { return new Date(ms).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
  /* pb252: Apple Music-afspeellijsten delen. De server kan Apple Music niet lezen: de Mac stuurt een kopie (naam, hoes, hooguit 100 nummers). */
  async function loadAms() {
    if (LIB.amsLoading) return; LIB.amsLoading = true;
    try { const r = await mpCall({ action: 'am_mine' }); if (r && r.ok) { LIB.ams = { ids: r.ids || [], at: r.at || 0 }; repaintLib(); } }
    catch { /* later opnieuw */ }
    finally { LIB.amsLoading = false; }
  }
  function amShareBox(p, ids) {
    const cb = h('input', { type: 'checkbox', checked: ids.has(p.id), disabled: !LIB.ams || LIB.amsBusy, 'aria-label': _t('{0} op mijn muziekprofiel', p.name) });
    cb.addEventListener('change', async () => {
      const set = new Set((LIB.ams && LIB.ams.ids) || []), on = cb.checked;
      if (on) set.add(p.id); else set.delete(p.id);
      const ok = await amSync([...set]);
      if (ok) X.toast(on ? _t('"{0}" staat nu op je muziekprofiel.', p.name) : _t('"{0}" staat niet meer op je muziekprofiel.', p.name));
      else cb.checked = !on;
      repaintLib();
    });
    return h('label', { class: 'ply-plshare' }, cb, h('span', { text: _t('Op mijn profiel') }));
  }
  async function amSync(ids, quiet) {
    if (LIB.amsBusy || !mac()) return false;
    LIB.amsBusy = true; if (!quiet) repaintLib();
    try {
      const pl = await D().lib({ what: 'playlists' });
      if (!pl || !pl.ok) throw new Error(errText(pl && pl.err));
      const old = new Map(((LIB.am && LIB.am.items) || []).map((x) => [x.id, x]));
      for (const x of pl.items) { const o = old.get(x.id); if (o && o.img && !x.img) x.img = o.img; }   // al opgezochte hoezen bewaren
      LIB.am = pl;
      const lists = [];
      for (const id of ids) {
        const p = pl.items.find((x) => x.id === id);
        if (!p) continue;   // bestaat niet meer: niet meer delen
        const r = await D().lib({ what: 'tracks', id, offset: 0 });
        if (!r || !r.ok) throw new Error(errText(r && r.err));
        const tracks = r.items.slice(0, 100).map((x) => ({ t: x.t, a: x.a, d: x.d || 0, at: x.at || 0 }));   // pb254: at = toegevoegd op
        let img = p.img && IMG_OK.test(p.img) ? p.img : '';
        const f = tracks[0] || (p.ft ? { t: p.ft, a: p.fa } : null);
        if (!img && f && X.trackArt) { img = await X.trackArt(f.t, f.a).catch(() => '') || ''; if (IMG_OK.test(img)) p.img = img; else img = ''; }
        lists.push({ id, name: p.name, n: p.n || r.total || tracks.length, img, tracks });
      }
      const r = await mpCall({ action: 'am_share', lists });
      if (!r || !r.ok) throw new Error((r && r.message) || _t('Dat lukte niet.'));
      LIB.ams = { ids: r.ids || [], at: r.at || Date.now() };
      LIB.amOff = null;   // pb258: de laatste sync is veranderd
      return true;
    } catch (e) { if (!quiet) X.toast((e && e.message) || _t('Dat lukte niet.')); return false; }
    finally { LIB.amsBusy = false; repaintLib(); }
  }
  // opnieuw delen zodra de Muziek-app weer open is (en de vorige keer niet net was)
  const AMW = { open: false, at: 0 };
  async function amWatch() {
    if (!mac() || document.hidden) return;
    const m = X.dmMedia ? X.dmMedia() : null, open = !!(m && m.app === 'apple-music');
    const was = AMW.open; AMW.open = open;
    if (open && LIB.amClosed) { LIB.amClosed = false; LIB.err = ''; LIB.am = null; repaintLib(); }   // pb258: Muziek-app weer open: de echte lijsten
    if (!open || was) return;
    if (Date.now() - AMW.at < 120000) return;
    if (!LIB.ams) await loadAms();
    if (!LIB.ams || !LIB.ams.ids.length || Date.now() - (LIB.ams.at || 0) < 120000) return;
    AMW.at = Date.now();
    await amSync(LIB.ams.ids, true);
  }
  if (typeof window !== 'undefined' && D() && D().platform === 'darwin') { setInterval(amWatch, 20000); setTimeout(amWatch, 3000); }
  // opt.fs = op volledig scherm (naast de hoes, zonder onderdeel-link)
  function libSec(opt) {
    opt = opt || {};
    const tabs = [];
    // pb256d: Apple Music eerst (als je die hebt). Zonder de desktopapp op de Mac: de afspeellijsten die op je profiel staan
    if (!mac() && LIB.amOff === undefined) { LIB.amOff = null; setTimeout(loadAmOff, 0); }
    if (mac() || (LIB.amOff && LIB.amOff.items.length)) tabs.push(['am', _t('Apple Music')]);
    if (spLinked() || !mac()) tabs.push(['sp', _t('Spotify')]);
    if (LIB.saved === undefined) { LIB.saved = null; setTimeout(loadSaved, 0); }   // pb263: afspeellijsten die vrienden met je deelden en die je opsloeg
    if (LIB.saved && LIB.saved.length) tabs.push(['saved', _t('Opgeslagen')]);
    if (!LIB.tabPicked || !tabs.some((t) => t[0] === LIB.tab)) LIB.tab = tabs[0][0];   // pb256d: zelf gekozen tabblad blijft, anders de eerste (Apple Music)
    const tabEl = tabs.length > 1 ? h('div', { class: 'mp-tabs ply-tabs', role: 'tablist', 'aria-label': _t('Muziekapp') }, tabs.map(([id, t]) => h('button', { class: 'mp-tab' + (LIB.tab === id ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(LIB.tab === id), text: t,
      onclick: () => { LIB.tabPicked = true; if (LIB.tab !== id) { LIB.tab = id; LIB.open = null; LIB.err = ''; LIB.q = ''; repaintLib(); } } }))) : null;
    if (LIB.tab !== 'saved') LIB.shOpen = null;
    const body = LIB.open ? tracksView() : LIB.tab === 'saved' && LIB.shOpen ? shOpenView() : LIB.tab === 'am' ? amTab() : LIB.tab === 'saved' ? savedTab() : spTab();
    // pb252: zoekbalk (afspeellijsten op naam, in een open lijst op titel of artiest)
    const showQ = LIB.shOpen && LIB.tab === 'saved' ? false : LIB.open ? LIB.open.loaded && LIB.open.items.length > 0 : (LIB.tab === 'am' ? !!(mac() && !LIB.amClosed ? LIB.am : LIB.amOff) : LIB.tab === 'saved' ? !!(LIB.saved && LIB.saved.length > 6) : !!LIB.sp);
    const search = showQ ? h('input', { class: 'ply-search', type: 'search', value: LIB.q, placeholder: LIB.open ? _t('Zoek in deze afspeellijst') : _t('Zoek een afspeellijst'), 'aria-label': LIB.open ? _t('Zoek in deze afspeellijst') : _t('Zoek een afspeellijst'), autocomplete: 'off' }) : null;
    const tools = search && LIB.open ? h('div', { class: 'ply-tools' }, search, sortSel(() => repaintLib())) : search;   // pb254: sorteren
    // pb257: tabbladen, zoekbalk en de knoppen van een open lijst blijven bovenaan staan als je naar beneden scrolt
    const lhead = LIB.open && body[0] && body[0].classList && body[0].classList.contains('ply-lhead') ? body.shift() : null;
    const stick = tabEl || tools || lhead ? h('div', { class: 'ply-stick' }, tabEl, tools, lhead) : null;
    const el = h('section', opt.fs ? { class: 'mp-sec ply-lib ply-fslib' } : { class: 'mp-sec ply-lib', 'data-nav': 'mylists' }, h('h4', { text: _t('Mijn afspeellijsten') }), stick, h('div', { class: 'ply-body' }, ...body,   // pb257b: op volledig scherm schuift alleen dit (de balk erboven zonder eigen achtergrond)
      !mac() && LIB.tab === 'sp' && !LIB.open ? h('p', { class: 'hint ply-foot', text: _t('Afspelen gaat in de Spotify-app op je pc of telefoon (Spotify Premium nodig). Apple Music-afspeellijsten kunnen alleen in de desktopapp op een Mac.') }) : null));
    if (search) {
      search.addEventListener('input', () => { LIB.q = search.value; filter(el); });
      search.addEventListener('keydown', (e) => e.stopPropagation());   // spatie op volledig scherm is hier gewoon een spatie
      filter(el);
    }
    el.mpOpt = opt; LIBELS.add(el);
    return el;
  }

  /* ---------- pb263: albums tussen je afspeellijsten (Spotify: je opgeslagen albums; Apple Music: de albums in je bibliotheek op de Mac) ----------
     Afspelen en bekijken kan, delen niet (een album is niet van jou). */
  async function loadAlb(src, more) {
    const k = src === 'sp' ? 'spAlb' : 'amAlb', busyK = _t('{0}Busy', k);
    if (LIB[busyK]) return; LIB[busyK] = true;
    try {
      if (src === 'sp') {
        const off = more && LIB.spAlb && LIB.spAlb.items ? LIB.spAlb.items.length : 0;
        const r = await call({ action: 'albums', offset: off });
        if (!r || !r.ok) LIB.spAlb = { items: (LIB.spAlb && LIB.spAlb.items) || [], total: 0, err: r && r.err === 'relink' ? '' : errText(r && r.err), none: !r || !!r.thrown };
        else LIB.spAlb = off && LIB.spAlb ? Object.assign(LIB.spAlb, { items: LIB.spAlb.items.concat(r.items), total: r.total }) : { items: r.items || [], total: r.total || 0 };
      } else {
        const r = await D().lib({ what: 'albums' });
        LIB.amAlb = r && r.ok ? { items: r.items || [], total: (r.items || []).length } : { items: [], total: 0, err: r && r.err === 'bad' ? '' : errText(r && r.err), old: !!(r && r.err === 'bad') };
      }
    } catch (e) { LIB[k] = { items: [], total: 0, err: '', none: true }; }
    finally { LIB[busyK] = false; repaintLib(); }
  }
  function albSec(src) {
    const k = src === 'sp' ? 'spAlb' : 'amAlb', A = LIB[k];
    if (A === undefined || A === null) { if (!LIB[k + 'Busy']) { LIB[k] = null; setTimeout(() => loadAlb(src), 0); } return [h('p', { class: 'mp-kind ply-albh', text: _t('Albums') }), h('p', { class: 'hint', text: _t('Albums laden…') })]; }
    if (A.none) return [];   // oudere server (pb263 nog niet geïnstalleerd): geen albums
    const out = [h('p', { class: 'mp-kind ply-albh', text: _t('Albums{0}', (A.items.length ? ' (' + (A.total || A.items.length) + ')' : '')) })];
    if (A.old) return out.concat(h('p', { class: 'hint', text: _t('Werk de desktopapp bij (1.1.31 of nieuwer) om je albums hier te zien.') }));
    if (A.err) return out.concat(h('p', { class: 'hint', text: A.err }));
    if (!A.items.length) return out.concat(h('p', { class: 'hint', text: src === 'sp' ? _t('Je hebt nog geen albums opgeslagen in Spotify.') : _t('Er staan nog geen albums in je Muziek-bibliotheek.') }));
    const kind = src === 'sp' ? 'spalb' : 'amalb';
    out.push(h('div', { class: 'ply-pls ply-albs' }, A.items.map((p) => { const q = Object.assign({ alb: true }, p);
      return h('div', { class: 'ply-plw', 'data-q': (String(p.name || '') + ' ' + String(p.artist || '')).toLowerCase() }, plCard(q, () => openList(kind, q))); })));
    if (src === 'sp' && A.items.length < A.total) out.push(h('button', { class: 'ghost sm', type: 'button', text: _t('Meer albums laden'), onclick: () => loadAlb('sp', true) }));
    return out;
  }

  /* ---------- pb263: een afspeellijst delen in een DM ----------
     Delen: de server krijgt een kopie (hooguit 300 nummers) en de app stuurt een bericht met de link (…#pl=ID) naar de vrienden die je kiest.
     De ontvanger ziet een kaartje, kan de lijst opslaan (Opgeslagen) en luisteren met de dienst die hij zelf gebruikt:
     Spotify (hele lijst afspelen of als echte lijst in zijn Spotify opslaan), Apple Music, YouTube Music of YouTube (per nummer openen). */
  const PLS_MAX = 300;
  const plsCall = (body) => X.pbCall('/api/playlist-share', body);
  const plsErr = (e) => (e && (e.status === 404 || /404|not found/i.test(String(e.message || ''))) ? _t('Delen kan nog niet: de server moet eerst bijgewerkt worden (pb263).') : (e && e.message) || _t('Dat lukte niet.'));
  async function shareList(o, btn) {
    if (o.shareBusy || !X.shareTo) return; o.shareBusy = true;
    const label = btn && btn.querySelector('span'); if (label) label.textContent = _t('Bezig…');
    try {
      while (LIB.open === o && !o.err && o.kind !== 'amoff' && o.items.length < Math.min(o.total, PLS_MAX)) { const n = o.items.length; await openList(o.kind, o.pl, true); if (o.items.length === n) break; }
      const pl = o.pl, src = o.kind === 'sp' ? 'sp' : 'am';
      const tracks = o.items.slice(0, PLS_MAX).map((x) => ({ t: x.t, a: x.a, d: x.d || 0, i: IMG_OK.test(x.i || '') ? x.i : '', u: x.uri || '' }));
      let img = pl.img && IMG_OK.test(pl.img) ? pl.img : '';
      if (!img && tracks[0] && X.trackArt) { img = await X.trackArt(tracks[0].t, tracks[0].a).catch(() => '') || ''; if (!IMG_OK.test(img)) img = ''; }
      const r = await plsCall({ action: 'make', src, id: pl.id, name: pl.name, img, n: o.total || tracks.length, tracks });
      if (!r || !r.ok || !r.id) throw new Error((r && r.message) || _t('Dat lukte niet.'));
      X.shareTo({ id: r.id, name: pl.name, img, n: r.n, kept: r.kept });
    } catch (e) { X.toast(plsErr(e)); }
    finally { o.shareBusy = false; if (label) label.textContent = _t('Delen'); }
  }
  const SH = new Map();   // id -> Promise van de gedeelde lijst (één keer ophalen per id)
  function getShared(id, fresh) {
    if (fresh || !SH.has(id)) SH.set(id, plsCall({ action: 'get', id }).then((r) => (r && r.ok ? r.share : { gone: true })).catch((e) => { SH.delete(id); throw e; }));
    return SH.get(id);
  }
  async function loadSaved() {
    try { const r = await plsCall({ action: 'saved' }); LIB.saved = r && r.ok ? r.items || [] : []; }
    catch { LIB.saved = []; }
    repaintLib();
  }
  function savedTab() {
    if (!LIB.saved) return [h('p', { class: 'hint', text: _t('Laden…') })];
    return [h('p', { class: 'hint ply-share', text: _t('Afspeellijsten die vrienden met je deelden en die je hebt opgeslagen. Klik erop om te luisteren met Spotify, Apple Music of YouTube.') }),
      h('div', { class: 'ply-pls' }, LIB.saved.map((p) => h('div', { class: 'ply-plw', 'data-q': (String(p.name || '') + ' ' + String(p.ownerName || '')).toLowerCase() },
        plCard(Object.assign({}, p, { by: p.ownerName || _t('iemand') }), () => { LIB.shOpen = { id: p.id, sh: null, err: '' }; repaintLib(); loadShOpen(LIB.shOpen); }))))];
  }
  // Opgeslagen: een lijst openen gebeurt hier in de bibliotheek (het muziekprofiel kan zelf in een venster staan)
  async function loadShOpen(o) {
    try { o.sh = await getShared(o.id, true); } catch (e) { o.err = plsErr(e); }
    if (LIB.shOpen === o) repaintLib();
  }
  function shOpenView() {
    const o = LIB.shOpen;
    const head = h('div', { class: 'ply-lhead' }, h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Terug</span>', IC.back), onclick: () => { LIB.shOpen = null; repaintLib(); } }));
    if (o.err) return [head, h('p', { class: 'map-err', text: o.err })];
    if (!o.sh) return [head, h('p', { class: 'hint', text: _t('Laden…') })];
    if (o.sh.gone) return [head, h('p', { class: 'hint', text: _t('Deze afspeellijst is niet meer beschikbaar.') })];
    if (!o.view) o.view = sharedView(o.sh);   // één keer bouwen: gekozen dienst en meldingen blijven staan
    return [head, ...o.view];
  }
  const SVC = [_ta(['sp', 'Spotify'], 1), _ta(['am', 'Apple Music'], 1), _ta(['ytm', 'YouTube Music'], 1), _ta(['yt', 'YouTube'], 1)];
  const SVC_KEY = 'inf_svc';
  const svcPick = () => { try { const v = localStorage.getItem(SVC_KEY); if (SVC.some((x) => x[0] === v)) return v; } catch { /* privé-venster */ } return spLinked() ? 'sp' : mac() ? 'am' : 'ytm'; };
  function svcHref(svc, x) {
    const q = encodeURIComponent((x.a ? x.a + ' ' : '') + x.t);
    if (svc === 'sp') return /^spotify:track:[A-Za-z0-9]{22}$/.test(x.u || '') ? 'https://open.spotify.com/track/' + x.u.split(':')[2] : 'https://open.spotify.com/search/' + q;
    if (svc === 'am') return 'https://music.apple.com/search?term=' + q;
    if (svc === 'ytm') return 'https://music.youtube.com/search?q=' + q;
    return 'https://www.youtube.com/results?search_query=' + q;
  }
  // Spotify-uri's van alle nummers: die er al zijn, de rest opzoeken (per 25). Onthoudt wat gevonden is.
  async function spUris(sh, onStep) {
    if (!sh.found) sh.found = sh.tracks.map((x) => (x.u && /^spotify:track:[A-Za-z0-9]{22}$/.test(x.u) ? x.u : null));
    const miss = sh.found.map((u, i) => (u === null ? i : -1)).filter((i) => i >= 0);
    for (let k = 0; k < miss.length; k += 25) {
      const part = miss.slice(k, k + 25);
      if (onStep) onStep(k, miss.length);
      const r = await call({ action: 'find', items: part.map((i) => ({ t: sh.tracks[i].t, a: sh.tracks[i].a })) });
      if (!r || !r.ok) { if (r && r.items) r.items.forEach((y, j) => { sh.found[part[j]] = y.uri || ''; }); throw new Error(errText(r && r.err)); }
      r.items.forEach((y, j) => { sh.found[part[j]] = y.uri || ''; });
    }
    return sh.found.filter(Boolean);
  }
  // het venster met een gedeelde lijst (vanuit het kaartje in de chat, Opgeslagen of een link)
  async function openShared(id) {
    if (!X.openDialog) return;
    const box = h('div', { class: 'plsh-view' }, h('p', { class: 'hint', text: _t('Laden…') }));
    X.openDialog(box, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: () => X.closeDialog() })));
    if (X.dlgWide) X.dlgWide('plsh-dlg');
    let sh;
    try { sh = await getShared(id, true); } catch (e) { box.replaceChildren(h('p', { class: 'map-err', text: plsErr(e) })); return; }
    if (!box.isConnected) return;
    if (sh.gone) { box.replaceChildren(h('p', { class: 'hint', text: _t('Deze afspeellijst is niet meer beschikbaar.') })); return; }
    box.replaceChildren(...sharedView(sh));
  }
  function sharedView(sh) {
    let svc = svcPick();
    const msg = h('p', { class: 'lfm-msg', role: 'status' });
    const say = (t, cls) => { msg.className = 'lfm-msg' + (cls ? ' ' + cls : ''); msg.textContent = t || ''; };
    const img = sh.img && IMG_OK.test(sh.img) ? h('img', { src: sh.img, alt: '', referrerpolicy: 'no-referrer' }) : h('span', { class: 'ply-plnone', html: IC.list });
    if (!(sh.img && IMG_OK.test(sh.img)) && sh.tracks[0] && X.trackArt) X.trackArt(sh.tracks[0].t, sh.tracks[0].a).then((u) => { if (u && IMG_OK.test(u) && img.isConnected) img.replaceWith(h('img', { src: u, alt: '', referrerpolicy: 'no-referrer' })); }).catch(() => {});
    const saveBtn = sh.mine ? null : h('button', { class: sh.saved ? 'ghost sm' : 'glow sm', type: 'button' });
    const paintSave = () => { if (!saveBtn) return; saveBtn.className = sh.saved ? 'ghost sm' : 'glow sm'; saveBtn.innerHTML = _t('{0}<span>{1}</span>', (sh.saved ? IC.check : IC.plus), (sh.saved ? _t('Opgeslagen') : _t('Opslaan'))); saveBtn.title = sh.saved ? _t('Klik om weg te halen uit Opgeslagen') : _t('Bewaar hem bij Mijn afspeellijsten > Opgeslagen'); };
    if (saveBtn) { paintSave(); saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      try {
        const r = await plsCall({ action: sh.saved ? 'unsave' : 'save', id: sh.id });
        if (r && r.ok) { sh.saved = !!r.saved; X.toast(sh.saved ? _t('"{0}" staat bij Opgeslagen.', sh.name) : _t('"{0}" is weggehaald uit Opgeslagen.', sh.name)); LIB.saved = undefined; repaintLib(); }
        else X.toast(r && r.err === 'gone' ? _t('Deze afspeellijst is niet meer beschikbaar.') : _t('Dat lukte niet.'));
      } catch (e) { X.toast(plsErr(e)); }
      saveBtn.disabled = false; paintSave();
    }); }
    const from = sh.src === 'sp' ? _t('Spotify') : _t('Apple Music');
    const top = h('div', { class: 'plsh-top' }, h('span', { class: 'ply-plimg plsh-art' }, img),
      h('div', { class: 'plsh-tt' }, h('small', { text: _t('Afspeellijst') }), h('h3', { text: sh.name }),
        h('p', { class: 'sub', text: _t('{0} · {1}{2} · uit {3}', (sh.mine ? _t('Door jou gedeeld') : _t('Van {0}', (sh.ownerName || _t('iemand')))), sh.n, (sh.n === 1 ? _t(' nummer') : _t(' nummers')), from) }),
        saveBtn ? h('div', { class: 'lfm-acts plsh-acts' }, saveBtn) : null));
    const chips = h('div', { class: 'cf-tabs plsh-svc', role: 'tablist', 'aria-label': _t('Luisteren met') });
    const acts = h('div', { class: 'plsh-svcacts' });
    const list = h('ol', { class: 'mp-list ply-tracks plsh-list' });
    const linkI = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
    const svcName = () => SVC.find((x) => x[0] === svc)[1];
    function paintRows() {
      list.replaceChildren(...sh.tracks.map((x) => {
        const pv = X.pvBtn && x.t && x.a ? X.pvBtn({ t: x.t, a: x.a }, 'pv-list') : null;
        const li = h('li', { class: 'mp-row ply-trow', 'data-q': (x.t + ' ' + x.a).toLowerCase() },
          h('span', { class: 'mp-artw' }, artEl(x.t, x.a, x.i || '', 'mp-art'), pv),
          h('span', { class: 'mp-rt' }, h('b', { text: x.t }), h('small', { text: x.a })),
          h('span', { class: 'mp-rn', text: x.d ? clock(x.d) : '' }),
          h('a', { class: 'ply-tadd plsh-open', href: svcHref(svc, x), target: '_blank', rel: 'noopener noreferrer', title: _t('Openen in {0}', svcName()), 'aria-label': _t('Openen in {0}: {1}', svcName(), x.t), html: linkI }));
        if (pv) { li.classList.add('pv-row'); li.addEventListener('click', (e) => { if (!e.target.closest('a, button')) pv.click(); }); }
        return li;
      }));
    }
    async function spGo(make, btn) {
      btn.disabled = true; say(_t('Nummers opzoeken in Spotify…'));
      try {
        const uris = await spUris(sh, (k, n) => say(_t('Nummers opzoeken in Spotify… ({0} van {1})', k, n)));
        if (!uris.length) { say(_t('Geen van deze nummers gevonden in Spotify.'), 'bad'); return; }
        const miss = sh.tracks.length - uris.length;
        if (make) {
          const r = await call({ action: 'mk_playlist', name: sh.name, desc: _t('Gedeeld door {0} via Infinitum', (sh.ownerName || _t('een vriend'))), uris: uris.slice(0, 500) });
          if (r && r.err === 'relink_make') { say(_t('Infinitum mag nog geen lijsten maken in je Spotify. Koppel één keer opnieuw en geef toestemming.'), 'bad'); acts.append(h('button', { class: 'ghost sm', type: 'button', text: _t('Opnieuw koppelen'), onclick: relink })); return; }
          if (!r || !r.ok) { say(errText(r && r.err), 'bad'); return; }
          say(_t('Opgeslagen in je Spotify als privélijst{0}.', (miss ? _t(' ({0} nummers niet gevonden)', miss) : '')), 'good');
          acts.append(h('a', { class: 'ghost sm', href: r.url, target: '_blank', rel: 'noopener', text: _t('Openen in Spotify') }));
        } else {
          IQ.hold = Date.now() + 6000;
          const r = await call({ action: 'play', uris: uris.slice(0, 500), uri: uris[0] });
          if (!r || !r.ok) { say(errText(r && r.err), 'bad'); return; }
          say(_t('Speelt af in Spotify{0}.', (miss ? _t(' ({0} nummers niet gevonden)', miss) : '')), 'good'); setTimeout(spPoll, 900);
        }
      } catch (e) { say((e && e.message) || _t('Dat lukte niet.'), 'bad'); }
      finally { btn.disabled = false; }
    }
    function paintSvc() {
      chips.replaceChildren(...SVC.map(([k, t]) => h('button', { class: 'chip-b' + (svc === k ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(svc === k), text: t,
        onclick: () => { svc = k; try { localStorage.setItem(SVC_KEY, k); } catch { /* */ } say(''); paintSvc(); paintRows(); } })));
      const kids = [];
      if (svc === 'sp') {
        const open = sh.src === 'sp' && sh.srcId && /^[A-Za-z0-9]{22}$/.test(sh.srcId) ? h('a', { class: 'ghost sm', href: 'https://open.spotify.com/playlist/' + sh.srcId, target: '_blank', rel: 'noopener', text: _t('Lijst openen in Spotify') }) : null;
        if (spOk()) {
          const play = h('button', { class: 'glow sm', type: 'button', html: _t('{0}<span>Afspelen in Spotify</span>', IC.play.replace(/22/g, '16')) });
          const mk = h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Opslaan in mijn Spotify</span>', IC.plus), title: _t('Maak er een echte (privé) afspeellijst van in je eigen Spotify') });
          play.addEventListener('click', () => spGo(false, play)); mk.addEventListener('click', () => spGo(true, mk));
          kids.push(h('div', { class: 'lfm-acts' }, play, mk, open));
        } else {
          kids.push(h('p', { class: 'hint', text: spLinked() ? _t('Koppel Spotify één keer opnieuw om de hele lijst af te spelen of in je Spotify op te slaan. Per nummer openen kan altijd (pijltje).') : _t('Koppel Spotify (Instellingen → Muziekstatus) om de hele lijst af te spelen of in je eigen Spotify op te slaan. Per nummer openen kan altijd (pijltje).') }));
          if (spLinked()) kids.push(h('div', { class: 'lfm-acts' }, h('button', { class: 'ghost sm', type: 'button', text: _t('Opnieuw koppelen'), onclick: relink }), open));
          else if (open) kids.push(h('div', { class: 'lfm-acts' }, open));
        }
      } else kids.push(h('p', { class: 'hint', text: _t('Klik op het pijltje bij een nummer om het te openen in {0}. Op een hoesje klikken laat een stukje horen.', svcName()) }));
      acts.replaceChildren(...kids);
    }
    paintSvc(); paintRows();
    const q = sh.tracks.length > 12 ? h('input', { class: 'ply-search', type: 'search', placeholder: _t('Zoek in deze afspeellijst'), 'aria-label': _t('Zoek in deze afspeellijst'), autocomplete: 'off' }) : null;
    if (q) q.addEventListener('input', () => { const v = q.value.trim().toLowerCase(); for (const r of list.children) r.hidden = !!v && !r.dataset.q.includes(v); });
    return [top, h('p', { class: 'plsh-h', text: _t('Luisteren met') }), chips, acts, msg, q, list,
      sh.n > sh.tracks.length ? h('p', { class: 'hint', text: _t('De eerste {0} van {1} nummers.', sh.tracks.length, sh.n) }) : null].filter(Boolean);
  }
  // het kaartje in de chat (een bericht met de link …#pl=ID)
  function shareCard(id) {
    const card = h('div', { class: 'plsh-card' }, h('span', { class: 'ply-plimg plsh-cart' }, h('span', { class: 'ply-plnone', html: IC.list })),
      h('div', { class: 'plsh-ct' }, h('small', { text: _t('Afspeellijst') }), h('b', { text: _t('Laden…') })));
    getShared(id).then((sh) => {
      if (sh.gone) { card.classList.add('gone'); card.querySelector('b').textContent = _t('Deze afspeellijst is niet meer beschikbaar.'); return; }
      const art = card.querySelector('.plsh-cart');
      if (sh.img && IMG_OK.test(sh.img)) art.replaceChildren(h('img', { src: sh.img, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
      else if (sh.tracks[0] && X.trackArt) X.trackArt(sh.tracks[0].t, sh.tracks[0].a).then((u) => { if (u && IMG_OK.test(u)) art.replaceChildren(h('img', { src: u, alt: '', referrerpolicy: 'no-referrer' })); }).catch(() => {});
      const save = sh.mine ? null : h('button', { class: sh.saved ? 'ghost sm' : 'glow sm', type: 'button', html: _t('{0}<span>{1}</span>', (sh.saved ? IC.check : IC.plus), (sh.saved ? _t('Opgeslagen') : _t('Opslaan'))),
        onclick: async (e) => {
          e.stopPropagation(); const b = e.currentTarget; b.disabled = true;
          try { const r = await plsCall({ action: sh.saved ? 'unsave' : 'save', id: sh.id }); if (r && r.ok) { sh.saved = !!r.saved; LIB.saved = undefined; repaintLib(); X.toast(sh.saved ? _t('"{0}" staat bij Mijn afspeellijsten > Opgeslagen.', sh.name) : _t('Weggehaald uit Opgeslagen.')); } }
          catch (err) { X.toast(plsErr(err)); }
          b.disabled = false; b.className = sh.saved ? 'ghost sm' : 'glow sm'; b.innerHTML = _t('{0}<span>{1}</span>', (sh.saved ? IC.check : IC.plus), (sh.saved ? _t('Opgeslagen') : _t('Opslaan')));
        } });
      card.querySelector('.plsh-ct').replaceChildren(h('small', { text: _t('Afspeellijst · {0}', (sh.src === 'sp' ? _t('Spotify') : _t('Apple Music'))) }), h('b', { text: sh.name, title: sh.name }),
        h('span', { class: 'plsh-cs', text: (sh.mine ? _t('Door jou gedeeld') : _t('Van {0}', (sh.ownerName || _t('iemand')))) + ' · ' + sh.n + (sh.n === 1 ? _t(' nummer') : _t(' nummers')) }),
        h('div', { class: 'plsh-cacts' }, h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Luisteren</span>', IC.play.replace(/22/g, '14')), onclick: (e) => { e.stopPropagation(); openShared(sh.id); } }), save));
    }).catch((e) => { card.querySelector('b').textContent = plsErr(e); });
    return card;
  }
  function filter(root) {
    const q = LIB.q.trim().toLowerCase();
    let n = 0, shown = 0;
    for (const x of root.querySelectorAll('.ply-plw, .ply-trow')) { const ok = !q || (x.dataset.q || '').includes(q); x.hidden = !ok; n++; if (ok) shown++; }
    let none = root.querySelector('.ply-none');
    if (q && n && !shown) { if (!none) { none = h('p', { class: 'hint ply-none' }); (root.querySelector('.ply-tools') || root.querySelector('.ply-search')).after(none); } none.textContent = _t('Niets gevonden voor "{0}".{1}', LIB.q.trim(), (LIB.open && LIB.open.items.length < LIB.open.total ? _t(' Alleen de geladen nummers worden doorzocht.') : '')); }
    else if (none) none.remove();
  }
  /* pb252: de gedeelde afspeellijsten van een ander (Spotify en Apple Music). Klikken opent de nummers met previews, net als de rest van het profiel. */
  function sharedSec(d, name, uid) {
    const sp = (Array.isArray(d && d.sp_playlists) ? d.sp_playlists : []).filter((p) => p && /^[A-Za-z0-9]{22}$/.test(p.id || ''));
    const amD = d && d.am_playlists, am = (amD && Array.isArray(amD.items) ? amD.items : []).filter((p) => p && /^[0-9A-F]{16}$/.test(p.id || ''));
    if (!sp.length && !am.length) return null;
    const sec = h('section', { class: 'mp-sec ply-lib ply-shared', 'data-nav': 'mylists' });
    const S = { open: null, q: '' };
    function paint() {
      if (S.open) { sec.replaceChildren(h('h4', { text: _t('Afspeellijsten van {0}', name) }), ...openView().filter(Boolean)); return; }
      const group = (title, list, src, note) => [h('p', { class: 'mp-kind', text: title }), note ? h('p', { class: 'hint', text: note }) : null,
        h('div', { class: 'ply-pls' }, list.map((p) => plCard(p, () => { S.open = { src, pl: p, items: null, err: '' }; S.q = ''; paint(); load(); })))];
      sec.replaceChildren(...[h('h4', { text: _t('Afspeellijsten van {0}', name) }),
        ...(sp.length ? group(_t('Spotify'), sp, 'sp') : []),
        ...(am.length ? group(_t('Apple Music'), am, 'am', amD.at ? _t('Bijgewerkt {0} (als de Muziek-app van {1} open was).', when(amD.at), name) : '') : [])].filter(Boolean));
    }
    async function load() {
      const o = S.open;
      try {
        const r = await mpCall({ uid, action: 'shared_tracks', src: o.src, id: o.pl.id });
        if (!r || !r.ok) o.err = r && r.err === 'notmine' ? _t('Spotify laat de nummers van deze lijst hier niet zien.') : r && r.err === 'hidden' ? _t('Je kunt deze afspeellijst niet zien.') : _t('Deze afspeellijst wordt niet meer gedeeld.');
        else { o.items = r.items || []; o.total = r.total || o.items.length; }
      } catch (e) { o.err = (e && e.message) || _t('Dat lukte niet.'); }
      if (S.open === o) paint();
    }
    function openView() {
      const o = S.open, pl = o.pl;
      const head = h('div', { class: 'ply-lhead' },
        h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Terug</span>', IC.back), onclick: () => { S.open = null; paint(); } }),
        h('b', { text: pl.name }),
        o.src === 'sp' ? h('div', { class: 'ply-lacts' }, h('a', { class: 'ghost sm', href: 'https://open.spotify.com/playlist/' + pl.id, target: '_blank', rel: 'noopener', text: _t('In Spotify') })) : null);
      if (o.err) return [head, h('p', { class: 'map-err', text: o.err })];
      if (!o.items) return [head, h('p', { class: 'hint', text: _t('Laden…') })];
      if (!o.items.length) return [head, h('p', { class: 'hint', text: _t('Deze afspeellijst is leeg.') })];
      const q = h('input', { class: 'ply-search', type: 'search', value: S.q || '', placeholder: _t('Zoek in deze afspeellijst'), 'aria-label': _t('Zoek in deze afspeellijst'), autocomplete: 'off' });
      const rows = sortItems(o.items, LIB.sort).map(({ x }) => {   // pb254: gesorteerd (alleen bekijken)
        const pv = X.pvBtn && x.t && x.a ? X.pvBtn({ t: x.t, a: x.a }, 'pv-list') : null;
        const li = h('li', { class: 'mp-row ply-trow', 'data-q': (x.t + ' ' + x.a).toLowerCase() },
          h('span', { class: 'mp-artw' }, artEl(x.t, x.a, o.src === 'sp' ? x.i : '', 'mp-art'), pv),
          h('span', { class: 'mp-rt' }, h('b', { text: x.t }), h('small', { text: x.a })),
          h('span', { class: 'mp-rn', text: x.d ? clock(x.d) : '' }));
        if (pv) { li.classList.add('pv-row'); li.addEventListener('click', (e) => { if (!e.target.closest('a, button')) pv.click(); }); }
        return li;
      });
      const list = h('ol', { class: 'mp-list ply-tracks' }, rows);
      const flt = () => { S.q = q.value; const v = q.value.trim().toLowerCase(); for (const r of rows) r.hidden = !!v && !r.dataset.q.includes(v); };
      q.addEventListener('input', flt); flt();
      // pb257: knoppen en zoekbalk blijven bovenaan bij scrollen
      return [h('div', { class: 'ply-stick' }, head, h('div', { class: 'ply-tools' }, q, sortSel(() => paint()))), list, o.total > o.items.length ? h('p', { class: 'hint', text: _t('De eerste {0} van {1} nummers.', o.items.length, o.total) }) : null];
    }
    paint();
    return sec;
  }

  return { bar, mini, queueEl, libSec, sharedSec, cur, run, shareCard, openShared, available: () => !!(desk() || spOk()) };   // pb263: shareCard, openShared
}
