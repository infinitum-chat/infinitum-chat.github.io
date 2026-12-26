import { _t, _ta } from './i18n.js?v=1.0.66';
import { dockSet } from './dock.js?v=2.0.65';
import { zp, zvw, zvh, zrect } from './zoom.js?v=1.2.20';
/* =====================  Samen luisteren (v2.2.316 pb359)  =====================
   Meeluisteren met een vriend, of een jam met één wachtrij voor iedereen. De server (lib/jam359.js) weet welk nummer er speelt en waar het is; deze app vraagt dat elke paar tellen.
   Horen doe je het via je eigen Spotify (de server stuurt die bij) of via de YouTube-speler in dit venster. Er gaat dus geen muziek via Infinitum.
   Het venster zweeft over de app: groot (wachtrij, zoeken, mensen), klein, of verborgen: dan staat er alleen een balkje onderin de zijbalk (v2.2.320). De video wordt nooit verplaatst in de pagina, want dan begint hij opnieuw. */

const G = (p, w) => '<svg viewBox="0 0 24 24" width="' + (w || 20) + '" height="' + (w || 20) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
const IC = {
  play: G('<path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" fill="currentColor" stroke="none"/>', 24), pause: G('<g fill="currentColor" stroke="none"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></g>', 24),
  next: G('<path d="M6 6.2v11.6a.8.8 0 0 0 1.25.66L15 13.2v4.3h2.5V6.5H15v4.3L7.25 5.54A.8.8 0 0 0 6 6.2z" fill="currentColor" stroke="none"/>', 22),
  dok: G('<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15M6.2 16.2h.6"/>', 18), klein: G('<path d="M6 14l6 5 6-5M6 5h12"/>', 18), groot: G('<path d="M6 10l6-5 6 5M6 19h12"/>', 18), weg: G('<path d="M6 6l12 12M18 6L6 18"/>', 18), x: G('<path d="M7 7l10 10M17 7L7 17"/>', 15), plus: G('<path d="M12 5v14M5 12h14"/>', 17)
};
export const JAM_IC = G('<path d="M4 15v-2a8 8 0 0 1 16 0v2"/><rect x="2.8" y="14" width="4.4" height="6.5" rx="2"/><rect x="16.8" y="14" width="4.4" height="6.5" rx="2"/>');
const FOUT = _ta({
  nodevice: 'Spotify staat nergens aan. Open Spotify en probeer het opnieuw.', premium: 'Je Spotify van afstand bedienen kan alleen met Premium.', relink: 'Koppel Spotify opnieuw bij Instellingen, Muziekstatus.', nolink: 'Je Spotify is niet meer gekoppeld.',
  busy: 'Spotify krijgt even te veel verzoeken. Het gaat zo vanzelf verder.', net: 'Spotify is even niet bereikbaar.', forbidden: 'Spotify staat dit niet toe.', nomatch: 'Niet gevonden op Spotify. Dit nummer hoor je via YouTube.',
  ytvol: 'YouTube laat de server vandaag niets meer opzoeken.', ytkey: 'De server kan nu niets opzoeken op YouTube.', ytnet: 'YouTube is even niet bereikbaar.', ytnomatch: 'Hier is geen video van gevonden die in Infinitum mag spelen.'
}, 'nodevice', 'premium', 'relink', 'nolink', 'busy', 'net', 'forbidden', 'nomatch', 'ytvol', 'ytkey', 'ytnet', 'ytnomatch');
const mmss = (ms) => { const s = Math.max(0, Math.floor((ms || 0) / 1000)), u = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return u ? u + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
const PLEK = 'inf-jam-plek', HIER = 'inf-jam-hier', DOK = 'inf-jam-dok', VIA = 'inf-jam-via', YT_VAN = /^https:\/\/www\.youtube(-nocookie)?\.com$/, YT_LINK = /(?:youtube\.com\/|youtu\.be\/)/i;

export function createJam(X) {
  const { h, toast, avatar } = X;
  const T = { aan: false, jam: null, asks: [], off: false, sp: false, op: 0, el: null, klein: false, dok: false, na: 0, over: null, auto: '', bezig: false, seq: 0, mis: 0, bad: [], q: '', res: null, mensen: false, nee: new Set(), timer: 0, tik: 0, laatst: 0 };
  const V = { f: null, id: '', t: -1, at: 0, st: -9, ad: 0, sinds: 0, cmd: 0, zelf: false, hoor: false, meld: 0 };   // de video
  const me = () => X.me();
  const kn = (cls, o, ...kids) => h('button', { class: cls, type: 'button', ...o }, ...kids);
  const ls = { get: (s, k) => { try { return s.getItem(k); } catch { return null; } }, set: (s, k, v) => { try { if (v === null) s.removeItem(k); else s.setItem(k, v); } catch { /* privévenster */ } } };
  // speelt de muziek op dit apparaat (in dit tabblad)? Anders zou dezelfde video op elk apparaat tegelijk beginnen
  const hier = () => !!T.jam && ls.get(sessionStorage, HIER) === T.jam.id;
  const perYt = () => !!T.jam && !!T.jam.me.via && (T.jam.me.via === 'yt' || T.jam.me.err === 'nomatch');
  const pos = () => (T.jam?.cur ? Math.min(T.jam.cur.d || 864e5, T.jam.p + (T.jam.pl ? performance.now() - T.op : 0)) : 0);

  /* ---------- praten met de server ---------- */
  async function vraag(action, x, stil) {
    const n = ++T.seq; let r; if (action !== 'sync' && action !== 'state') T.na = n;
    try { r = await X.pbCall('/api/jam', { action, bad: T.bad.slice(-10), ...x }); } catch (e) { if (T.na === n) T.na = 0; if (!stil) toast(e?.message || _t('Dat lukte niet.')); if (T.jam && action !== 'sync') setTimeout(() => vraag('sync', {}, true), 50); if (action === 'sync' && ++T.mis === 4) teken(); return null; }
    if (!r || !r.ok) return null; T.aan = true; T.mis = 0;
    if (n < T.klaar || n < T.na) return r; T.klaar = n;   // een antwoord van vóór je laatste klik telt niet meer
    const o = T.over; if (o && r.jam?.id === o.id && r.jam.cur?.q === o.q && Date.now() - o.at < 4000) return r;   // wij waren net een tel eerder bij het volgende nummer
    neem(r); return r;
  }
  T.klaar = 0;
  /* v2.2.320: de eerste poging nog eens doen als die mislukt (een haperende verbinding, of een server zonder pb361), pas daarna een melding */
  const zeker = async (action, x) => (await vraag(action, x, true)) || (await new Promise((k) => setTimeout(k, 500)), vraag(action, x));
  // pauze, verder, volgende en spoelen: meteen doen, de server hoort het daarna
  function meteen(fn, action, x) { const j = T.jam; if (!j) return null; const p = pos(); fn(j, p); T.op = performance.now(); video(); bij(true); teken(); return vraag(action, x); }
  const pauze = () => meteen((j, p) => { j.p = p; j.pl = false; }, 'pause'), verder = () => meteen((j, p) => { j.p = p; j.pl = true; }, 'play');
  function schuif(j) { const c = j.queue[0] || null; j.queue = j.queue.slice(1); j.cur = c ? { ...c, yt: c && j.volgt?.q === c.q ? j.volgt.yt : '' } : null; j.volgt = null; j.p = 0; j.pl = !!c; }
  const volgende = () => { const q = T.jam?.cur?.q; return q ? meteen(schuif, 'next', { q }) : null; };
  const doe = (action, x) => async () => { if (T.bezig) return; T.bezig = true; try { return await vraag(action, x); } finally { T.bezig = false; } };
  function neem(r) {
    const was = T.jam, j = r.jam || null; T.jam = j; T.op = performance.now(); T.off = !!r.off; T.sp = !!r.sp; T.asks = r.asks || [];
    if (was?.id !== j?.id) { T.q = ''; T.res = null; T.mensen = false; T.bad = []; V.zelf = false; if (was && !j) { stopVideo(); ls.set(sessionStorage, HIER, null); T.dok = false; ls.set(sessionStorage, DOK, null); if (!T.weg) toast(was.kind === 'jam' ? _t('De jam is gestopt.') : _t('Het meeluisteren is gestopt.')); } }
    T.weg = false; if (was?.cur?.q !== j?.cur?.q) V.zelf = false;
    // kan je Spotify dit niet (geen Premium, of niet meer goed gekoppeld)? Dan vanzelf via YouTube
    if (j && j.me.via === 'sp' && T.auto !== j.id && ['premium', 'nolink', 'relink', 'forbidden'].includes(j.me.err)) { T.auto = j.id; toast(_t('Je Spotify kan niet meedoen. Je luistert nu via YouTube.')); vraag('via', { via: 'yt' }, true); }
    video(); teken(); klok();
  }
  function klok() {
    clearTimeout(T.timer); if (!T.jam) { clearInterval(T.tik); T.tik = 0; return; }
    T.timer = setTimeout(() => vraag('sync', {}, true).then(klok, klok), document.hidden && !V.f ? 10000 : 2000);
    if (!T.tik) T.tik = setInterval(tik, 500);
  }
  async function start(action, x) { X.closeAll?.(); const r = await zeker(action, ls.get(localStorage, VIA) === 'yt' ? { ...x, via: 'yt' } : x); if (r?.jam) { ls.set(sessionStorage, HIER, r.jam.id); groot(); video(); teken(); if (action === 'new' && r.jam.cur && r.jam.me.via === 'yt') toast(_t('Zet je eigen muziek op pauze, anders hoor je het dubbel.')); } return r; }
  const groot = () => { T.klein = false; T.dok = false; ls.set(sessionStorage, DOK, null); }, verberg = () => { T.dok = true; ls.set(sessionStorage, DOK, '1'); teken(); };
  const mee = (uid) => start('mee', { uid }), nieuw = () => (T.jam ? open() : start('new', { start: true }));
  function open() { X.closeAll?.(); groot(); teken(); }
  function stoppen() { T.weg = true; stopVideo(); return vraag('leave'); }

  /* ---------- de YouTube-speler ---------- */
  const zeg = (func, ...args) => { V.cmd = Date.now(); try { V.f?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com'); } catch { /* nog niet klaar */ } };
  function stopVideo() { if (V.f) { V.f.remove(); X.ownVideo(null); } Object.assign(V, { f: null, id: '', t: -1, st: -9, ad: 0, zelf: false, hoor: false, meld: 0 }); }
  function video() {
    const c = T.jam?.cur, id = perYt() && hier() && c?.yt ? c.yt : '';
    if (!id) { if (V.f && (!perYt() || !hier() || !T.jam)) stopVideo(); else if (V.f && V.id) { zeg('stopVideo'); V.id = ''; X.ownVideo(null); } return; }
    if (V.id === id && V.q === c.q) return;
    const s = Math.floor(pos() / 1000); Object.assign(V, { id, q: c.q, t: -1, st: -9, ad: 0, sinds: Date.now(), meld: 0 });
    if (V.f) { zeg('loadVideoById', id, s); if (!T.jam.pl) zeg('pauseVideo'); return; }
    V.hoor = false;
    V.f = h('iframe', { class: 'jam-yt', title: _t('YouTube-video'), allow: 'autoplay; encrypted-media; picture-in-picture', referrerpolicy: 'strict-origin-when-cross-origin',
      src: 'https://www.youtube-nocookie.com/embed/' + id + '?enablejsapi=1&playsinline=1&rel=0&autoplay=' + (T.jam.pl ? 1 : 0) + '&start=' + s + '&origin=' + encodeURIComponent(location.origin) });
    venster(); T.el.querySelector('.jam-v').append(V.f);
    let n = 0; const f = V.f, hallo = () => { if (V.f !== f || V.hoor || ++n > 40) return; try { f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'jam', channel: 'widget' }), '*'); } catch { /* nog niet klaar */ } setTimeout(hallo, 400); }; hallo();
  }
  addEventListener('message', (e) => {
    if (!V.f || e.source !== V.f.contentWindow || !YT_VAN.test(e.origin)) return;
    let j = null; try { j = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } if (!j) return; V.hoor = true;
    if (j.event === 'onError') { if (V.id && !T.bad.includes(V.id)) { T.bad.push(V.id); V.id = ''; vraag('sync', {}, true); } return; }   // mag niet buiten YouTube, of bestaat niet meer: een andere video
    const i = j.info; if (!i || typeof i !== 'object') return;
    const vid = i.videoData?.video_id; if (vid && vid !== V.id) { V.ad = Date.now(); return; }   // een advertentie
    if (Number.isFinite(Number(i.currentTime)) && i.currentTime !== null) { V.t = Number(i.currentTime) * 1000; V.at = Date.now(); }
    if (i.playerState !== undefined && i.playerState !== null) {
      const was = V.st; V.st = Number(i.playerState); if (was === V.st) return;
      if (V.st === 2 && T.jam?.pl && Date.now() - V.cmd > 1500 && Date.now() - V.sinds > 3000) V.zelf = true;   // zelf op pauze gedrukt in de video: alleen jij staat stil
      else if (V.st === 0 && T.jam?.kind === 'jam' && T.jam.pl && Date.now() - V.sinds > 10000 && pos() > T.jam.cur.d - 60000 && T.jam.members.every((m) => m.via === 'yt')) volgende();   // de video is iets korter dan het nummer: niet in stilte wachten
      else if (V.st === 1) { V.zelf = false; V.cmd = 0; bij(true); }
      teken();
    }
  });
  // de video gelijk houden met de rest
  function bij(nu) {
    if (!V.f || !V.id || V.zelf || !T.jam) return; const pl = T.jam.pl, p = pos(), t = V.t < 0 ? -1 : V.t + (V.st === 1 ? Date.now() - V.at : 0);
    if (!pl) { if (V.st === 1 || V.st === 3) zeg('pauseVideo'); return; }
    if (V.st === 2 && Date.now() - V.cmd > 1500) zeg('playVideo');
    if (V.st === 1 && t >= 0 && Date.now() - V.ad > 2500 && Math.abs(t - p) > 2000 && (nu || Date.now() - V.cmd > 4000)) zeg('seekTo', p / 1000, true);
  }
  function tik() {
    if (!T.jam) return; bij(); const p = pos(), j = T.jam;
    if (j.kind === 'jam' && j.pl && j.cur?.d && p >= j.cur.d && T.over?.q !== j.cur.q) {   // nummer klaar: meteen door, zonder op de server te wachten
      T.over = { id: j.id, q: j.cur.q, at: Date.now() }; if (j.queue.length) { schuif(j); T.op = performance.now(); video(); teken(); } setTimeout(() => vraag('sync', {}, true), 700); return;
    }
    const c = j.cur, rec = !!(V.f && V.ad && Date.now() - V.ad < 3000); if (rec !== T.rec) { T.rec = rec; if (T.dok) teken(); }
    if (T.el) { const b = T.el.querySelector('.jam-bar input'); if (b && !b._vast) { b.value = String(Math.round(p)); b.style.setProperty('--v', (c?.d ? p / c.d * 100 : 0) + '%'); } const n = T.el.querySelector('.jam-nu'); if (n) n.textContent = mmss(p); const w = wacht(); if (w !== T.wacht) teken(); }
    if (V.f && V.id && c && V.st >= 1 && Date.now() - V.meld > 15000) { V.meld = Date.now(); X.ownVideo({ id: V.id, title: c.t, artist: c.a, d: c.d, p, pl: T.jam.pl && !V.zelf }); }
  }
  const wacht = () => !!(V.f && V.id && T.jam?.pl && !V.zelf && (V.st < 1 || V.st === 5) && Date.now() - V.sinds > 5000 && Date.now() - V.ad > 4000);   // de browser wil eerst een tik

  /* ---------- het venster ---------- */
  function venster() {
    if (T.el) return T.el;
    T.el = h('section', { class: 'jam', role: 'region', 'aria-label': _t('Samen luisteren') }, h('div', { class: 'jam-kop' }), h('div', { class: 'jam-v' }), h('div', { class: 'jam-in' }));
    document.body.append(T.el); sleep(T.el); let p = null; try { p = JSON.parse(ls.get(localStorage, PLEK) || 'null'); } catch { /* dan op de vaste plek */ }
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) requestAnimationFrame(() => T.el && zet(p.x * zvw(), p.y * zvh())); return T.el;
  }
  const smal = () => zvw() <= 600;
  function zet(x, y) { const el = T.el; if (!el || (smal() && !T.klein) || T.dok) return; Object.assign(el.style, { left: Math.max(6, Math.min(x, zvw() - el.offsetWidth - 6)) + 'px', top: Math.max(6, Math.min(y, zvh() - el.offsetHeight - 6)) + 'px', right: 'auto', bottom: 'auto' }); }
  function past() { const el = T.el; if (!el || T.dok) return; if (smal() && !T.klein) { el.style.cssText = ''; return; } if (el.style.left) { const r = zrect(el); zet(r.left, r.top); } }
  addEventListener('resize', past);
  function sleep(el) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.target.closest('.jam-kop, .jam-pil') || e.target.closest('button, input, a') || (smal() && !T.klein)) return;
      const r = zrect(el), dx = zp(e.clientX) - r.left, dy = zp(e.clientY) - r.top, x0 = e.clientX, y0 = e.clientY; let ging = false; e.preventDefault(); el.classList.add('sleep');   // de video slikt anders de muis op
      const move = (v) => { if (!ging && Math.hypot(v.clientX - x0, v.clientY - y0) < 4) return; ging = true; zet(zp(v.clientX) - dx, zp(v.clientY) - dy); };
      const los = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', los); removeEventListener('pointercancel', los); el.classList.remove('sleep');
        if (ging) { const q = zrect(el); ls.set(localStorage, PLEK, JSON.stringify({ x: q.left / zvw(), y: q.top / zvh() })); } else if (T.klein) { T.klein = false; teken(); } };
      addEventListener('pointermove', move); addEventListener('pointerup', los); addEventListener('pointercancel', los);
    });
  }
  const hoes = (c, cls) => (c.i ? h('img', { class: 'jam-hoes ' + (cls || ''), src: c.i, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : h('span', { class: 'jam-hoes leeg ' + (cls || ''), text: '♪' }));
  const naam = (u) => (u === me() ? _t('jij') : T.jam?.members.find((m) => m.uid === u)?.name || X.nameOf(u));
  const ikonknop = (ic, t, onclick, x) => kn('icon-btn jam-ic', { title: t, 'aria-label': t, html: ic, onclick, ...x });
  const rijtje = (c, ...eind) => h('li', { class: 'jam-rij' }, hoes(c), h('span', { class: 'jam-tt' }, h('b', { text: c.t }), h('small', { text: c.a + (c.by ? ' · ' + naam(c.by) : '') })), ...eind);

  function vraagKaart() {
    const a = T.asks.find((x) => !T.nee.has(x.id)); let el = document.querySelector('.jam-ask'); if (!a) { el?.remove(); return; } if (el?.dataset.id === a.id) return; el?.remove();
    el = h('div', { class: 'jam-ask', role: 'alertdialog', 'aria-label': _t('Samen luisteren'), 'data-id': a.id }, avatar(a.by, a.name, 42, true, true),
      h('div', { class: 'jam-tt' }, h('b', { text: _t('{0} vraagt of je meedoet', a.name) }), h('small', { text: a.n === 1 ? _t('Samen luisteren met één wachtrij') : _t('Samen luisteren, er zitten al {0} mensen in', a.n) })),
      h('div', { class: 'jam-ask-k' }, kn('ghost sm', { text: _t('Nee'), onclick: () => { T.nee.add(a.id); el.remove(); vraag('answer', { id: a.id, yes: false }, true); } }), kn('btn-ok', { text: _t('Meedoen'), onclick: () => { el.remove(); T.nee.add(a.id); start('answer', { id: a.id, yes: true }).then((r) => { if (!r) T.nee.delete(a.id); }); } })));
    document.body.append(el);
  }
  const wissel = (via) => () => { ls.set(localStorage, VIA, via === 'yt' ? 'yt' : null); return doe('via', { via })(); };   // je keuze geldt ook de volgende keer
  function teken() {
    vraagKaart(); const j = T.jam; if (!j) { T.el?.remove(); T.el = null; dockSet('jam', null); return; }
    const el = venster(), c = j.cur, jam = j.kind === 'jam', baas = j.owner === me(), gast = !jam && baas, w = T.wacht = wacht(), yt = perYt() && hier();
    if (w && T.dok) { T.dok = false; T.klein = true; }   // de browser wil eerst een tik op de video: dan moet je hem kunnen zien
    el.classList.toggle('dok', T.dok); el.inert = T.dok; el.classList.toggle('klein', T.klein); el.classList.toggle('met', !!V.f); el.classList.toggle('uit', !!V.f && !V.id);
    const wie = jam ? _t('Jam') : gast ? (j.members.length === 2 ? _t('{0} luistert met je mee', j.members[1].name) : _t('{0} mensen luisteren met je mee', j.members.length - 1)) : T.klein ? _t('Mee met {0}', naam(j.owner)) : _t('Je luistert mee met {0}', naam(j.owner));
    el.querySelector('.jam-kop').replaceChildren(h('b', { text: wie }), ikonknop(IC.dok, _t('Verbergen in de zijbalk'), verberg), ikonknop(T.klein ? IC.groot : IC.klein, T.klein ? _t('Groter') : _t('Kleiner'), () => { T.klein = !T.klein; teken(); }), ikonknop(IC.weg, jam ? _t('Jam verlaten') : gast ? _t('Niemand laten meeluisteren') : _t('Niet meer meeluisteren'), () => stoppen()));
    const inn = el.querySelector('.jam-in'), kids = [];
    // wat er mis is of wat je moet doen, met hooguit één knop
    let tekst = '', knop = null; const opnieuw = () => kn('ghost sm', { text: _t('Probeer opnieuw'), onclick: doe('back') }), viaYt = () => kn('ghost sm', { text: _t('Via YouTube'), onclick: wissel('yt') });
    if (T.mis >= 4) tekst = _t('Geen verbinding met Infinitum. Ik probeer het opnieuw.');
    else if (gast) tekst = '';
    else if (perYt() && !hier() && c) { tekst = _t('Je luistert op een ander apparaat.'); knop = kn('ghost sm', { text: _t('Hier luisteren'), onclick: () => { ls.set(sessionStorage, HIER, j.id); video(); teken(); } }); }
    else if (j.me.away) { tekst = _t('Je Spotify doet nu iets anders.'); knop = kn('ghost sm', { text: _t('Weer meedoen'), onclick: doe('back') }); }
    else if (V.zelf && j.pl) { tekst = _t('Je hebt de video op pauze gezet.'); knop = kn('ghost sm', { text: _t('Weer meedoen'), onclick: () => { V.zelf = false; zeg('seekTo', pos() / 1000, true); zeg('playVideo'); teken(); } }); }
    else if (c && yt && j.me.ytErr) tekst = FOUT[j.me.ytErr] || _t('Dit nummer lukt nu niet.');
    else if (j.me.err && j.me.via === 'sp') { tekst = FOUT[j.me.err] || _t('Dit nummer lukt nu niet.'); knop = j.me.err === 'nodevice' ? opnieuw() : j.me.err === 'nomatch' || j.me.err === 'busy' || j.me.err === 'net' ? null : viaYt(); }
    else if (w) tekst = _t('Tik op de video om te beginnen.');
    const wat = c ? h('div', { class: 'jam-tt' }, h('b', { text: c.t }), h('small', { text: c.a })) : h('div', { class: 'jam-tt' }, h('b', { text: jam ? _t('Er speelt nog niets') : _t('{0} luistert nu niets', naam(j.owner)) }), h('small', { text: jam ? _t('Zoek een nummer om te beginnen') : _t('Speelt er iets, dan hoor jij het ook') }));
    const speel = jam && c ? [ikonknop(j.pl ? IC.pause : IC.play, j.pl ? _t('Pauze voor iedereen') : _t('Afspelen'), j.pl ? pauze : verder), ikonknop(IC.next, _t('Overslaan voor iedereen'), volgende)] : [];
    kids.push(h('div', { class: 'jam-pil' }, c && !(V.f && !T.klein) ? hoes(c, T.klein ? '' : 'groot') : null, wat, ...speel));
    dockSet('jam', !T.dok ? null : { kind: 'jam', icon: JAM_IC, title: c ? c.t : jam ? _t('Er speelt nog niets') : _t('{0} luistert nu niets', naam(j.owner)), sub: T.rec ? _t('Reclame op YouTube') : tekst || [jam ? _t('Jam') : wie, c?.a].filter(Boolean).join(' · '),
      openLabel: _t('Samen luisteren openen'), onOpen: () => { groot(); teken(); }, hangIcon: IC.weg, hangLabel: jam ? _t('Jam verlaten') : gast ? _t('Niemand laten meeluisteren') : _t('Niet meer meeluisteren'), onHang: () => stoppen(),
      ...(jam && c ? { micIcon: j.pl ? IC.pause : IC.play, muteLabel: j.pl ? _t('Pauze voor iedereen') : _t('Afspelen'), onMute: () => (T.jam?.pl ? pauze() : verder()) } : {}) });
    if (tekst) kids.push(h('p', { class: 'jam-let', role: 'status' }, h('span', { text: tekst }), knop));
    if (!T.klein) {
      if (c?.d) { const b = h('input', { type: 'range', min: 0, max: c.d, value: Math.round(pos()), disabled: !jam, 'aria-label': _t('Plek in het nummer') });
        b.addEventListener('input', () => { b._vast = true; b.style.setProperty('--v', b.value / c.d * 100 + '%'); }); b.addEventListener('change', () => { b._vast = false; meteen((x) => { x.p = +b.value; }, 'seek', { v: +b.value }); }); b.style.setProperty('--v', pos() / c.d * 100 + '%');
        const oud = inn.querySelector('.jam-bar input'); kids.push(h('div', { class: 'jam-bar' }, h('small', { class: 'jam-nu', text: mmss(pos()) }), oud?._vast ? oud : b, h('small', { text: mmss(c.d) }))); }
      kids.push(mensen(j, jam, baas)); if (jam && !T.mensen) kids.push(...rij(j, baas));
      if (!gast && T.sp) kids.push(kn('jam-via', { text: j.me.via === 'sp' ? _t('Liever via YouTube luisteren') : _t('Liever via Spotify luisteren'), onclick: wissel(j.me.via === 'sp' ? 'yt' : 'sp') }));
    }
    // het zoekveld en de plek in de lijst houden terwijl er ververst wordt
    const f = document.activeElement, had = inn.contains(f) && f.dataset?.k ? [f.dataset.k, f.selectionStart] : null, sc = inn.querySelector('.jam-lijst')?.scrollTop || 0;
    const k = JSON.stringify([T.klein, T.mensen, T.res, tekst, j.kind, c?.q, j.pl, j.owner, j.members, j.asked, j.queue, j.me.via, T.sp, !!V.f, T.friends]); if (k === inn._k && inn.firstChild) return; if (inn.querySelector('.jam-bar input')?._vast) return; inn._k = k;
    const al = kids.filter(Boolean), z = al.findIndex((x) => x.classList.contains('jam-zoek'));
    if (z >= 0 && al[z].parentNode === inn) { for (const x of [...inn.children]) if (x !== al[z]) x.remove(); al[z].before(...al.slice(0, z)); al[z].after(...al.slice(z + 1)); }   // het zoekveld blijft staan: anders klapt het toetsenbord van je telefoon dicht
    else inn.replaceChildren(...al); const l = inn.querySelector('.jam-lijst'); if (l) l.scrollTop = sc; if (had) { const n = inn.querySelector('[data-k="' + had[0] + '"]'); if (n) { n.focus(); try { n.setSelectionRange(had[1], had[1]); } catch { /* geen tekstveld */ } } } past();
  }
  function mensen(j, jam, baas) {
    const kop = h('div', { class: 'jam-wie' }, h('div', { class: 'jam-avs' }, j.members.map((m) => h('span', { class: m.on ? '' : 'weg', title: m.name + (m.via === 'sp' ? ' · Spotify' : m.via === 'yt' ? ' · YouTube' : '') }, avatar(m.uid, m.name, 30, true, true)))),
      jam || baas ? kn('ghost sm', { 'aria-expanded': String(T.mensen), text: T.mensen ? _t('Klaar') : jam ? _t('Uitnodigen') : _t('Wie luistert mee?'), onclick: () => { T.mensen = !T.mensen; teken(); } }) : null);
    if (!T.mensen) return kop;
    const er = j.members.filter((m) => m.uid !== me()), ids = new Set(j.members.map((m) => m.uid)), vr = jam ? X.friends().filter((f) => !ids.has(f.uid)) : [];
    const r = (uid, name, sub, knop) => h('li', { class: 'jam-rij' }, avatar(uid, name, 34, true, true), h('span', { class: 'jam-tt' }, h('b', { text: name }), sub ? h('small', { text: sub }) : null), knop);
    return h('div', { class: 'jam-m' }, kop, h('ul', { class: 'jam-lijst' }, er.map((m) => r(m.uid, m.name, m.via === 'sp' ? _t('Luistert via Spotify') : m.via === 'yt' ? _t('Luistert via YouTube') : '', baas ? kn('ghost sm', { text: _t('Eruit'), onclick: doe('kick', { uid: m.uid }) }) : null)),
      vr.map((f) => r(f.uid, f.name, '', j.asked.includes(f.uid) ? h('small', { class: 'jam-gev', text: _t('Gevraagd') }) : kn('ghost sm', { text: _t('Nodig uit'), onclick: async (e) => { e.currentTarget.disabled = true; await zeker('invite', { uid: f.uid }); T.el?.querySelector('.jam-in') && (T.el.querySelector('.jam-in')._k = ''); teken(); } }))), jam && !vr.length && !er.length ? h('li', { class: 'hint', text: _t('Je hebt nog geen vrienden om te vragen.') }) : null));
  }
  let zoekT = 0, zoekN = 0;
  function zoek(v) {
    T.q = v; clearTimeout(zoekT); const q = v.trim(), n = ++zoekN; if (q.length < 2) { T.res = null; teken(); return; }
    if (YT_LINK.test(q)) { T.res = { link: q }; teken(); return; }
    zoekT = setTimeout(async () => { let l = null; try { l = await X.zoek(q); } catch { /* Apple is even niet bereikbaar */ } if (n !== zoekN) return; T.res = l ? { l } : { mis: true }; teken(); }, 350);
  }
  const erbij = (x, b) => async () => { b().disabled = true; const r = await vraag('add', x); if (r) { toast(_t('Toegevoegd aan de wachtrij.')); if (x.u) { T.q = ''; T.res = null; T.el?.querySelector('.jam-zoek')?.replaceWith(veld()); teken(); } } else { const k = b(); if (k) k.disabled = false; } };
  const veld = () => h('input', { class: 'inp jam-zoek', type: 'search', 'data-k': 'zoek', maxlength: 200, autocomplete: 'off', enterkeyhint: 'search', placeholder: _t('Zoek of plak een YouTube-link'), 'aria-label': _t('Nummer zoeken'), value: T.q, oninput: (e) => zoek(e.target.value), onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.target.value = ''; zoek(''); } } });
  function rij(j, baas) {
    const uit = [T.el?.querySelector('.jam-zoek') || veld()], R = T.res;
    if (R) {
      const plus = (x) => { const b = ikonknop(IC.plus, _t('In de wachtrij zetten'), null); b.addEventListener('click', erbij(x, () => b)); return b; };
      uit.push(h('ul', { class: 'jam-lijst' }, R.link ? h('li', { class: 'jam-rij' }, h('span', { class: 'jam-tt' }, h('b', { text: _t('YouTube-video toevoegen') }), h('small', { text: R.link })), plus({ u: R.link })) : R.mis ? h('li', { class: 'hint', text: _t('Zoeken lukt nu niet. Probeer het zo opnieuw.') }) : R.l.length ? R.l.map((x) => rijtje(x, plus({ t: x.t, a: x.a, d: x.d, i: x.i }))) : h('li', { class: 'hint', text: _t('Niets gevonden.') })));
    } else uit.push(h('ul', { class: 'jam-lijst', 'aria-label': _t('Wachtrij') }, j.queue.length ? j.queue.map((c) => rijtje(c, h('small', { class: 'jam-d', text: mmss(c.d) }), c.by === me() || baas ? ikonknop(IC.x, _t('Uit de wachtrij halen'), doe('del', { q: c.q })) : null)) : h('li', { class: 'hint', text: _t('De wachtrij is leeg. Iedereen in de jam kan nummers toevoegen.') })));
    return uit;
  }

  /* ---------- knoppen op andere plekken ---------- */
  const kan = (uid) => T.aan && uid && uid !== me() && X.friends().some((f) => f.uid === uid) && !(T.jam && T.jam.kind === 'mee' && T.jam.owner === uid);
  const meeKnop = (uid, kort) => (kan(uid) ? kn(kort ? 'icon-btn jam-mee kort' : 'ghost sm jam-mee', { title: _t('Meeluisteren'), 'aria-label': _t('Meeluisteren met {0}', X.nameOf(uid)), html: JAM_IC + (kort ? '' : '<span></span>'), onclick: (e) => { e.stopPropagation(); mee(uid); } }) : null);
  function knop(uid, kort) { const b = meeKnop(uid, kort); if (b && !kort) b.lastChild.textContent = _t('Meeluisteren'); return b; }
  function hubKnop() {
    if (!T.aan) return null;
    return kn('mus-hubbtn jam-hub', { onclick: (e) => { e.stopPropagation(); nieuw(); } }, h('span', { class: 'mus-hub-ic', 'aria-hidden': 'true', html: JAM_IC }), h('span', { class: 'mus-hub-t' }, h('b', { text: T.jam ? _t('Open je sessie') : _t('Start een jam') }), h('small', { text: T.jam ? _t('Je luistert nu samen') : _t('Samen luisteren met één wachtrij') })), h('span', { class: 'mus-hub-go', 'aria-hidden': 'true', text: '›' }));
  }
  const ververs = () => { T.dok = ls.get(sessionStorage, DOK) === '1'; return vraag('state', {}, true); };
  function melding(open) { const id = String(open || '').split(':')[1] || ''; T.nee.delete(id); return ververs(); }   // een nieuwe melding, of je klikt erop
  addEventListener('visibilitychange', () => { if (document.hidden || !me()) return; if (T.jam) vraag('sync', {}, true); else if (Date.now() - T.laatst > 60000) { T.laatst = Date.now(); ververs(); } });
  const stop = () => { clearTimeout(T.timer); clearInterval(T.tik); T.tik = 0; stopVideo(); T.jam = null; T.asks = []; T.aan = false; T.dok = false; T.el?.remove(); T.el = null; dockSet('jam', null); document.querySelector('.jam-ask')?.remove(); };
  return { ververs, melding, knop, hubKnop, open, stop, get aan() { return T.aan; }, get bezig() { return !!T.jam; }, get uit() { return T.off; }, zetUit: (off) => vraag('pref', { off }) };
}
