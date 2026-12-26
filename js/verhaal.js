import { _t, _x } from './i18n.js?v=1.0.65';
import { MIC, gereedschap, kader, leesLagen } from './maakscherm.js?v=1.0.25';
import { zp } from './zoom.js?v=1.2.20';
/* Verhalen en de Streakr-score (pb347, server: lib/verhaal347.js, POST /api/stories).
   - Een verhaal is een foto (met bijschrift) of een tekst op een kleur, met of zonder muziek. Je vrienden kunnen het 24 uur zien. Plaatsen kan vanaf Infinitum+.
   - Een ring om een profielfoto = er is een verhaal: gekleurd als je het nog niet zag, grijs als je het al bekeek. De ring ligt om de Sparks-rand heen.
     Klik op een foto met een gekleurde ring = het verhaal, anders het profiel. Op het profiel zelf opent de foto met een ring altijd het verhaal.
   - Na 24 uur zien je vrienden het niet meer; zelf kijk je het nog tot 2 weken na het plaatsen terug bij Oude verhalen (pb353).
   - Je kunt vrienden taggen in je verhaal (pb353): zij krijgen een melding en kunnen het op hun eigen verhaal zetten. Dan staat jouw verhaal als kaartje met je naam op hun verhaal.
   - Sinds v3.4.0 voor iedereen aan. Een antwoord op een verhaal staat in een DM, en dat moet je altijd kunnen lezen (quote). */
const AAN = true;

const svg = (p, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), plus: svg('<path d="M12 5.500v13M5.5 12h13"/>'), left: svg('<path d="M15 5l-7 7 7 7"/>'), right: svg('<path d="M9 5l7 7-7 7"/>'),
  send: svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'), bin: svg('<path d="M4 7h16M9 7V4.500h6V7M6.5 7l1 13h9l1-13M10 11v5.500M14 11v5.5"/>'), flag: svg('<path d="M5 21V4M5 4.500c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), off: svg('<path d="M3 3l18 18M10.6 5.100A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.600C3.9 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/>'),
  ster: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  music: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'), play: svg('<path d="M8 5.500v13l10.5-6.500z"/>', 'currentColor'), stop: svg('<path d="M8 5.500v13M16 5.500v13"/>'),
  snd: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a7.5 7.5 0 0 1 0 11"/>'), mute: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'), text: svg('<path d="M5 6.500V5h14v1.500M12 5v14M9.5 19h5"/>'),
  tag: svg('<circle cx="12" cy="12" r="3.800"/><path d="M15.8 8.200v5a2.6 2.6 0 0 0 5.2 0V12a9 9 0 1 0-3.6 7.200"/>'), oud: svg('<path d="M3.5 12a8.500 8.500 0 1 0 2.600-6.100L3.500 8.500M3.5 3.800v4.700h4.700M12 7.500V12l3.2 2"/>'),
  her: svg('<path d="M4 12V9.500A3.500 3.500 0 0 1 7.500 6H19M16 3l3 3-3 3M20 12v2.500a3.500 3.500 0 0 1-3.500 3.500H5M8 21l-3-3 3-3"/>'), save: svg('<path d="M12 4v11M7.5 11l4.500 4.500 4.500-4.500M5 20h14"/>')
};
/* de volgorde ligt vast: de server bewaart alleen het nummer */
const BG = [['#14162b', '#fff'], ['linear-gradient(165deg,#28518f,#0f2146)', '#fff'], ['linear-gradient(165deg,#6a3a9c,#2b1147)', '#fff'], ['linear-gradient(165deg,#13776d,#07403c)', '#fff'], ['linear-gradient(165deg,#c4623a,#64260f)', '#fff'],
  ['linear-gradient(165deg,#a62a5c,#4a0a26)', '#fff'], ['#f4eee2', '#2a2420'], ['#cfe0d2', '#1d3226'], ['#f3c65c', '#33240a'], ['#34363c', '#fff']];
const FONT = ['700 1em/1.25 var(--font)', '600 1.02em/1.25 "Playfair Display",serif', '700 1.25em/1.08 "Caveat",cursive', '400 1.28em/1.06 "Bebas Neue",sans-serif'];
const EMOJI = ['❤️', '😂', '😮', '😢', '🔥', '👏'], MUTE = 'inf-vh-stil', KEY = 'Verhaal';   // KEY staat in replyTo.text van een antwoord op een verhaal: daaraan herkent de app het
const IMG_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export function createVerhaal(X) {
  const { h, $, S, PROF, toast } = X, on = AAN && X.pb;
  const ST = { by: new Map(), mine: [], can: false, max: 0, left: 0, score: null, hidden: new Set(), aud: null, groepen: null, nrs: null, nrsOp: 0, sm: false, tag: 0, oud: false, oudL: null, ok: false, seq: 0, sig: '', tick: 0, pics: new Map(), sc: new Map() };
  const api = (action, more) => X.pbCall('/api/stories', { action, ...more });
  const me = () => S.me?.uid, live = (l) => (l || []).filter((x) => x.exp > Date.now());
  const items = (uid) => live(uid === me() ? ST.mine : ST.by.get(uid));
  const nameOf = (uid) => { const f = X.accepted().find((x) => X.otherId(x) === uid); return uid === me() ? S.profile?.username || '' : PROF[uid]?.username || (f ? X.otherName(f) : _t('Onbekend')); };
  const nr = (n) => Number(n).toLocaleString('nl-NL');
  const state = (uid) => { const l = items(uid); return !l.length ? '' : uid === me() || l.some((x) => !x.seen) ? 'new' : 'seen'; };
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? _t('zojuist') : m < 60 ? _t('{0} min geleden', m) : _t('{0} uur geleden', Math.round(m / 60)); };
  const fout = (e) => _x(e?.message) || _t('Dat lukte niet.');

  /* ---------- ophalen ---------- */
  async function load() {
    if (!on || !me()) return; const seq = ++ST.seq, van0 = Date.now(); let j;
    try { j = await api('feed'); } catch { return; }   // oude server of even geen verbinding: laat staan wat er was
    if (seq !== ST.seq) return;
    const skew = Date.now() - (+j.now || Date.now()), fix = (l) => (l || []).map((x) => ({ ...x, at: x.at + skew, exp: x.exp + skew }));
    ST.mine = fix(j.mine); ST.by = new Map((j.people || []).map((p) => [p.uid, fix(p.items)])); ST.can = !!j.can; ST.max = +j.max || 0; ST.left = +j.left || 0; ST.hidden = new Set(j.hidden || []); ST.aud = j.aud && Array.isArray(j.aud.except) && Array.isArray(j.aud.only) ? j.aud : null; ST.groepen = Array.isArray(j.groepen) ? j.groepen : null; ST.sm = !!j.snapMuziek; if (!Array.isArray(j.nummers)) ST.nrs = null; else if (van0 > ST.nrsOp) { ST.nrs = j.nummers; nrsOver(); } ST.tag = +j.taggen || 0; ST.oud = !!j.oud; ST.ok = true;   // geen aud: een server die dit nog niet kan, dan ook geen keuze laten zien
    if (j.score) { ST.score = j.score; ST.sc.set(me(), { at: Date.now(), v: j.score }); }
    X.loadProfiles([...ST.by.keys()]); changed();
  }
  /* ---------- favoriete nummers: in je account; kan de server het nog niet, dan op dit apparaat (en later alsnog naar je account) ---------- */
  const NRS = 50, nrKey = () => 'inf-favnr-' + me(), nrsHier = () => { try { const l = JSON.parse(localStorage.getItem(nrKey()) || '[]'); return Array.isArray(l) ? l.filter((m) => m && typeof m.t === 'string' && PV.test(m.pv)) : []; } catch { return []; } };
  const favs = () => ST.nrs || nrsHier(), favVan = (r) => favs().find((m) => m.pv === r.pv);
  async function nrsOver() {
    const l = nrsHier(), wie = me(); if (!l.length) return;
    try { const j = await api('nummer', { on: true, lijst: l }); localStorage.removeItem('inf-favnr-' + wie); if (wie === me() && Array.isArray(j.nummers)) { ST.nrs = j.nummers; ST.nrsOp = Date.now(); } } catch { /* volgende keer weer */ }
  }
  async function zetFav(r, aan, s = 0) {   // geeft terug of het gelukt is
    const m = { t: r.t, a: r.a || '', pv: r.pv, art: r.art || '', s }, oud = favs(), was = oud.some((x) => x.pv === m.pv);
    if (aan && !was && oud.length >= NRS) { toast(_t('Je hebt al {0} favorieten. Haal er eerst een weg.', NRS)); return false; }
    const l = !aan ? oud.filter((x) => x.pv !== m.pv) : was ? oud.map((x) => (x.pv === m.pv ? m : x)) : [m, ...oud];
    if (!ST.nrs) { try { localStorage.setItem(nrKey(), JSON.stringify(l)); return true; } catch { toast(_t('Dat lukte niet.')); return false; } }
    ST.nrs = l; ST.nrsOp = Date.now();
    try { await api('nummer', { on: aan, lijst: [m] }); ST.nrsOp = Date.now(); return true; } catch (e) { if (ST.nrs === l) ST.nrs = oud; toast(fout(e)); return false; }
  }
  function changed() {
    const sig = [...ST.by.keys(), me()].map((u) => u + state(u) + items(u).map((x) => x.v || 0)).join();
    if (sig !== ST.sig) { ST.sig = sig; X.refreshAvatars(); document.querySelectorAll('.quote[data-vh]').forEach(duim); }
    rij();
  }
  function start() {
    if (!on) return; stop(); load();
    ST.tick = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 120000); document.addEventListener('visibilitychange', onVis);
  }
  let laatst = 0;
  function onVis() { if (document.visibilityState === 'visible' && Date.now() - laatst > 20000) { laatst = Date.now(); load(); } }
  function stop() {
    ST.seq++; clearInterval(ST.tick); document.removeEventListener('visibilitychange', onVis); document.querySelector('.vh-view')?.__end?.(); document.querySelectorAll('.vh-maak').forEach((e) => e.remove());
    Object.assign(ST, { by: new Map(), mine: [], can: false, max: 0, left: 0, score: null, hidden: new Set(), aud: null, groepen: null, nrs: null, tag: 0, oud: false, oudL: null, ok: false, sig: '' }); ST.pics.clear(); ST.sc.clear();
  }

  /* ---------- de ring ---------- */
  function ring(el, own) {   // own: ook om je eigen foto (alleen op het profiel en in de rij); elders is je eigen foto gewoon je profiel
    if (!on) return; if (own) el.dataset.vh = own; else own = el.dataset.vh;   // onthouden: de app tekent profielfoto's vaker opnieuw
    const uid = own || el.dataset.uid || '', s = uid && (own || uid !== me()) ? state(uid) : ''; let r = el.querySelector(':scope > .vh-ring');
    if (!s) { if (r) r.remove(); el.classList.remove('vh'); return; }
    el.classList.add('vh'); if (!r) { r = h('i', { class: 'vh-ring' }); el.append(r); } r.className = 'vh-ring ' + s;
  }
  // klik op een profielfoto: is er een nieuw verhaal, dan dat (true); anders doet de app wat hij altijd deed
  function klik(uid) { if (!on || uid === me() || state(uid) !== 'new') return false; open(uid); return true; }
  function profiel(din, uid) {   // het profielvenster: op de foto met een ring opent het verhaal, ook als je het al zag
    const av = on && din?.querySelector('.avatar.big'); if (!av || !state(uid)) return;
    ring(av, uid); av.setAttribute('role', 'button'); av.tabIndex = 0; av.setAttribute('aria-label', uid === me() ? _t('Je verhaal bekijken') : _t('Verhaal van {0} bekijken', nameOf(uid)));
    const go = () => { X.closeDialog(); open(uid, { back: () => X.openProfile(uid) }); };
    av.addEventListener('click', (e) => { e.stopPropagation(); go(); }); av.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  }
  function menu(uid, f) {   // in het ⋮-menu van een vriend: jouw verhalen voor diegene verbergen
    if (!on || !f || !ST.can) return null; const hid = ST.hidden.has(uid);
    return { icon: hid ? IC.eye : IC.off, label: hid ? _t('Mijn verhalen weer tonen') : _t('Mijn verhalen verbergen'), run: () => verberg(uid, !hid) };
  }
  async function verberg(uid, aan) {
    try { await api('hide', { uid, on: aan }); aan ? ST.hidden.add(uid) : ST.hidden.delete(uid); toast(aan ? _t('{0} ziet jouw verhalen niet meer. Diegene merkt daar niets van.', nameOf(uid)) : _t('{0} kan jouw verhalen weer zien.', nameOf(uid))); return true; }
    catch (e) { toast(fout(e)); return false; }
  }

  /* ---------- de rij bovenaan Streakr en de Feed ---------- */
  function rij() { document.querySelectorAll('.vh-rij').forEach(rijIn); }
  function rijIn(box) {   // op Streakr en boven de Feed (data-feed: daar zonder je oude verhalen, en alleen als er iets te doen is)
    const feed = 'feed' in box.dataset; box.hidden = !on || !ST.ok || (feed && !ST.can && !items(me()).length && ![...ST.by.keys()].some((u) => items(u).length)); if (!feed) box.parentElement.classList.toggle('met-vh', !box.hidden); if (box.hidden) return;
    const mijn = items(me()), lijst = [...ST.by.keys()].filter((u) => items(u).length).sort((a, b) => (state(a) === 'new' ? 0 : 1) - (state(b) === 'new' ? 0 : 1) || items(b).at(-1).at - items(a).at(-1).at);
    const key = JSON.stringify([mijn.length, lijst.map((u) => [u, state(u), nameOf(u)]), ST.can, ST.oud]); if (box.dataset.k === key && box.firstChild) return; box.dataset.k = key;
    const tile = (uid, label, go, aria) => { const a = X.avatar(uid, nameOf(uid), 60, true, true); ring(a, uid); return h('button', { class: 'vh-t', type: 'button', 'aria-label': aria, onclick: go }, a, h('span', { text: label })); };
    const eigen = h('div', { class: 'vh-ik' }, tile(me(), _t('Jouw verhaal'), () => (items(me()).length ? open(me()) : maak(box.querySelector('.vh-plus'))), mijn.length ? _t('Je verhaal bekijken') : _t('Verhaal plaatsen')),
      h('button', { class: 'vh-plus', type: 'button', html: IC.plus, title: _t('Verhaal plaatsen'), 'aria-label': _t('Verhaal plaatsen'), onclick: (e) => maak(e.currentTarget) }));
    const oudB = ST.oud && !feed ? [h('button', { class: 'vh-t vh-oudb', type: 'button', onclick: () => oudScherm() }, h('i', { html: IC.oud, 'aria-hidden': 'true' }), h('span', { text: _t('Oude verhalen') }))] : [];
    box.replaceChildren(eigen, ...oudB, ...lijst.map((u) => tile(u, nameOf(u), () => open(u, { queue: lijst.filter((x) => state(x) === state(u)) }), _t('Verhaal van {0} bekijken', nameOf(u)))),
      ...(lijst.length ? [] : [h('p', { class: 'vh-leeg', text: _t('Verhalen van je vrienden komen hier te staan. Ze zijn 24 uur te zien.') })]));
    box.querySelectorAll('.vh-t:not(.vh-oudb) > span').forEach((s, i) => { if (i) s.setAttribute('data-user-text', ''); });
  }

  /* ---------- de foto van een verhaal ---------- */
  async function pic(x, klein) {   // klein = een plaatje van 120 breed, 'mid' = 360 (voor het overzicht)
    if (x.src !== 'data') { const u = X.safeMedia(x.img); return u && X.CLD_BASE && u.startsWith(X.CLD_BASE) ? X.CLD_BASE + (klein ? (klein === 'mid' ? 'c_fill,w_360,h_640,q_auto,f_auto/' : 'c_fill,w_120,h_160,q_auto,f_auto/') : 'c_limit,w_1280,q_auto:good,f_jpg/') + u.slice(X.CLD_BASE.length) : u || ''; }
    const k = x.id + '-' + (x.v || 0); if (!ST.pics.has(k)) { const p = api('img', { id: x.id }).then((j) => (IMG_RE.test(j.img || '') ? j.img : '')).catch(() => ''); ST.pics.set(k, p); p.then((v) => { if (!v) ST.pics.delete(k); }); }
    return ST.pics.get(k);
  }
  const bg = (x) => BG[x.bg] || BG[0];
  function tekst(x) { const n = x.text.length, el = h('div', { class: 'vh-tx', 'data-user-text': '' }, h('p', { text: x.text })); stijl(el, x, n); return el; }
  function stijl(el, x, n) { const [b, c] = bg(x); el.style.background = b; el.style.color = c; el.style.setProperty('--fs', (n < 25 ? 11 : n < 60 ? 8.6 : n < 120 ? 6.8 : 5.4) + 'cqw'); el.dataset.f = String(x.font); el.style.setProperty('--ft', FONT[x.font] || FONT[0]); }
  function kaart(s, inh) {   // een herplaatst verhaal: het echte verhaal als kaartje, met de naam van de maker erboven en de eigen regel eronder
    const u = s.van.uid, ft = h('div', { class: 'vh-kin' + (s.kind === 'text' ? ' t' : '') }, inh); if (s.kind !== 'text' && s.w && s.h) ft.style.aspectRatio = String(Math.max(.5, Math.min(1.9, s.w / s.h)));
    return h('div', { class: 'vh-her' }, h('div', { class: 'vh-kaart' }, h('button', { class: 'vh-kk', type: 'button', 'data-uid': u, 'aria-label': _t('Profiel van {0}', s.van.name) }, X.avatar(u, s.van.name, 28, true, true), h('b', { text: s.van.name, 'data-user-text': '' })), ft), s.bij ? h('p', { class: 'vh-bij', text: s.bij, 'data-user-text': '' }) : null);
  }
  const lijn = (m) => h('span', { class: 'vh-mz', 'data-user-text': '' }, h('span', { html: IC.music }), h('span', { text: m.a ? m.t + ' · ' + m.a : m.t }));

  /* fragmenten van Apple duren 30 seconden; bij een verhaal hoor je er 15, vanaf s. Safari vergeet een plek die je te vroeg zet: daarom #t= en nog een keer als hij geladen is. */
  const STUK = 15, PV = /^https:\/\/audio-ssl\.itunes\.apple\.com\/[A-Za-z0-9_.\/%~-]{1,400}$/;
  function speler(cls) {   // een geluidje met een knop om het stil te zetten; die keuze geldt overal
    const snd = new Audio(); snd.volume = .7; snd.preload = 'auto'; let mute = false; try { mute = localStorage.getItem(MUTE) === '1'; } catch { /* privémodus */ }
    const b = h('button', { class: cls, type: 'button', title: _t('Geluid'), 'aria-label': _t('Geluid'), onclick: (e) => { e.stopPropagation(); mute = !mute; zet(); try { localStorage.setItem(MUTE, mute ? '1' : '0'); } catch { /* privémodus */ } } }), zet = () => { snd.muted = mute; b.innerHTML = mute ? IC.mute : IC.snd; b.setAttribute('aria-pressed', String(!mute)); }; zet(); return [snd, b];
  }
  /* muziek bij een Streakr (ook op de normale site te horen). van(s) leest wat de server bewaarde; begin(m) moet meteen in de tik: iPhones laten geluid anders niet toe. */
  const van = (s) => { let m = s?.music; if (typeof m === 'string') try { m = JSON.parse(m || 'null'); } catch { m = null; } return m && typeof m.t === 'string' && PV.test(m.pv) ? { t: m.t, a: String(m.a || ''), pv: m.pv, s: +m.s || 0 } : null; };
  function snapGeluid() {
    const [snd, knop] = speler('stk-cbtn'), regel = h('small'); let m = null, stil = true; knop.hidden = true;
    const begin = () => Math.max(0, Math.min(STUK, m?.s || 0)), speel = () => { if (m && !stil) snd.play().catch(() => {}); };
    snd.ontimeupdate = () => { if (m && snd.currentTime >= begin() + STUK) snd.currentTime = begin(); }; snd.onended = () => { snd.currentTime = begin(); speel(); };
    const uit = () => { stil = true; snd.pause(); };
    return { knop, regel, uit, aan: () => { stil = false; speel(); }, stop: () => { uit(); m = null; snd.onloadedmetadata = null; snd.removeAttribute('src'); },
      begin: (n, wacht) => { uit(); m = n; knop.hidden = regel.hidden = !m; regel.replaceChildren(...(m ? [lijn(m)] : [])); if (!m) { snd.removeAttribute('src'); return Promise.resolve(); } vanaf(snd, m.pv, m.s); snd.play().catch(() => {}); if (!wacht) { stil = false; return Promise.resolve(); } snd.pause(); return new Promise((ok) => { snd.oncanplay = ok; snd.onerror = ok; setTimeout(ok, 1500); }); } };
  }
  function vanaf(snd, pv, s) { const b = Math.max(0, Math.min(STUK, +s || 0)), u = pv + (b ? '#t=' + b : ''); snd.onloadedmetadata = () => { if (snd.src === u && Math.abs(snd.currentTime - b) > .4) snd.currentTime = b; }; snd.src = u; }

  /* ---------- bekijken ---------- */
  function open(uid, o = {}) {
    if (!on || document.querySelector('.vh-view, .stk-cam, .stk-view')) return;
    const bron = (u) => o.oud || items(u), queue = (o.queue || [uid]).filter((u) => bron(u).length), stil = new Set(); let qi = queue.indexOf(uid), list = [], i = 0, x = null, t = 0, dur = 6000, vorig = 0, raf = 0, klaar = false, beurt = 0, ging = document.activeElement, muis = !ging?.matches?.(':focus-visible');
    if (qi < 0) { toast(_t('Dit verhaal is niet meer te bekijken.')); return; }
    const [snd, muteB] = speler('vh-b');
    const ib = (ic, label, fn, cls = '') => h('button', { class: 'vh-b ' + cls, type: 'button', html: ic, title: label, 'aria-label': label, onclick: (e) => { e.stopPropagation(); fn(e); } });
    const bars = h('div', { class: 'vh-bars' }), who = h('button', { class: 'vh-who', type: 'button', onclick: (e) => { e.stopPropagation(); const u = queue[qi]; o.back = null; end(); X.openProfile(u); } }), blur = h('div', { class: 'vh-blur' }), body = h('div', { class: 'vh-body' }), onder = h('div', { class: 'vh-onder' });
    const flag = ib(IC.flag, _t('Melden'), () => { const u = queue[qi], s = x; o.back = null; end(); X.report(u, nameOf(u), s.kind === 'text' ? _t('Verhaal: {0}', s.text.slice(0, 150)) : _t('Verhaal: {0}', s.src === 'cld' ? s.img : _t('een foto'))); });
    const stage = h('div', { class: 'vh-stage' }, blur, body, h('div', { class: 'vh-top' }, bars, h('div', { class: 'vh-kop' }, who, muteB, flag, ib(IC.x, _t('Sluiten'), () => end()))), onder);
    const prevB = ib(IC.left, _t('Vorige'), () => stap(-1), 'vh-pijl l'), nextB = ib(IC.right, _t('Volgende'), () => stap(1), 'vh-pijl r');
    const root = h('div', { class: 'vh-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': _t('Verhaal'), tabindex: '-1' }, prevB, stage, nextB);
    const houd = (k, v) => { v ? stil.add(k) : stil.delete(k); root.classList.toggle('stil', stil.has('vast')); if (stil.size) snd.pause(); else if (x?.music && snd.src) snd.play().catch(() => {}); };

    function persoon(n, eind) {
      const u = queue[n]; list = bron(u); if (!list.length) return false; qi = n; const nieuw = list.findIndex((s) => !s.seen);
      i = u === me() ? (o.id ? Math.max(0, list.findIndex((s) => s.id === o.id)) : 0) : o.id ? Math.max(0, list.findIndex((s) => s.id === o.id)) : eind ? list.length - 1 : Math.max(0, nieuw); o.id = '';
      who.replaceChildren(X.avatar(u, nameOf(u), 36, true, true), h('span', {}, h('b', { text: nameOf(u), 'data-user-text': '' }), h('small'))); who.setAttribute('aria-label', _t('Profiel van {0}', nameOf(u)));
      flag.hidden = u === me(); bars.replaceChildren(...list.map(() => h('i', {}, h('u')))); toon(); return true;
    }
    async function toon() {
      const b = ++beurt, s = x = list[i]; t = 0; stil.delete('laden'); stil.add('laden'); snd.pause(); snd.removeAttribute('src'); onder.querySelector('.vh-lijst')?.remove(); stil.delete('lijst');
      [...bars.children].forEach((e, k) => { e.firstChild.style.transform = `scaleX(${k < i ? 1 : 0})`; });
      who.querySelector('small').replaceChildren(o.oud ? wanneer(s.at) : ago(s.at), ...(s.music ? [lijn(s.music)] : [])); muteB.hidden = !s.music;
      root.classList.toggle('her', !!s.van); const zet = (el) => { body.replaceChildren(s.van ? kaart(s, el) : el); body.querySelector('.vh-kk')?.addEventListener('click', (e) => { e.stopPropagation(); o.back = null; end(); X.openProfile(s.van.uid); }); };
      dur = s.music ? 15000 : s.kind === 'text' ? Math.min(11000, 4500 + s.text.length * 38) : 6000; onderkant(s);
      if (s.kind === 'text') { zet(tekst(s)); blur.style.background = bg(s)[0]; }
      else {
        const u = await pic(s); if (b !== beurt) return; const img = h('img', { class: 'vh-img', alt: _t('Verhaal van {0}', nameOf(queue[qi])), draggable: 'false' });
        const goed = u && await new Promise((r) => { img.onload = () => r(true); img.onerror = () => r(false); img.src = u; setTimeout(() => r(img.naturalWidth > 0), 12000); }); if (b !== beurt) return;
        if (goed) { zet(img); blur.style.background = `center / cover no-repeat url("${u}")`; } else { body.replaceChildren(h('p', { class: 'vh-mis', text: _t('Deze foto kan niet worden geladen.') })); dur = 2500; }
      }
      if (s.music) vanaf(snd, s.music.pv, s.music.s);
      houd('laden', false); if (list[i + 1]?.kind === 'photo') pic(list[i + 1]).then((u) => { if (u) new Image().src = u; });
      if (queue[qi] !== me() && !s.seen) { s.seen = true; api('seen', { id: s.id, v: s.v || 0 }).catch(() => {}); }
      prevB.disabled = !qi && !i;
    }
    function stap(d) {
      if (d > 0) { if (i < list.length - 1) { i++; toon(); } else if (!(qi < queue.length - 1 && persoon(qi + 1))) end(); }
      else if (i > 0) { i--; toon(); } else if (!(qi > 0 && persoon(qi - 1, true))) toon();
    }
    const naam1 = (t) => h('button', { type: 'button', text: '@' + t.name, 'data-user-text': '', 'aria-label': _t('Profiel van {0}', t.name), onclick: (e) => { e.stopPropagation(); o.back = null; end(); X.openProfile(t.uid); } });
    const tagRij = (s) => { const l = (s.tags || []).filter((t) => t.uid !== me()); return [...(l.length ? [h('div', { class: 'vh-tags' }, l.map(naam1))] : []), ...(s.post && X.feedPost ? [h('button', { class: 'vh-fp', type: 'button', onclick: (e) => { e.stopPropagation(); o.back = null; end(); X.feedPost(s.post); } }, _t('Bekijk post'))] : [])]; };
    const knopZeker = (b, l, was, fn) => { if (!b.classList.contains('ask')) { b.classList.add('ask'); l.textContent = _t('Zeker weten?'); houd('weg', true); setTimeout(() => { if (b.isConnected && !b.disabled) { b.classList.remove('ask'); l.textContent = was; houd('weg', false); } }, 3500); return; } b.disabled = true; fn().catch((e) => { b.disabled = false; toast(fout(e)); }); };
    /* jij staat op dit verhaal: op je eigen verhaal zetten, of je tag eraf halen */
    function getagd(s, f) {
      if (!ST.tag || !(s.tags || []).some((t) => t.uid === me())) return []; const al = live(ST.mine).some((y) => y.vanSid === s.id), l = h('span', { text: _t('Tag weghalen') });
      const af = h('button', { class: 'vh-taf', type: 'button', onclick: (e) => { e.stopPropagation(); knopZeker(af, l, _t('Tag weghalen'), async () => { await api('untag', { id: s.id }); s.tags = s.tags.filter((t) => t.uid !== me()); s.deel = undefined; houd('weg', false); toast(_t('Je staat niet meer op dit verhaal.')); if (x === s) onderkant(s); }); } }, l);
      const op = s.deel ? h('button', { class: 'vh-op', type: 'button', disabled: al, onclick: (e) => { e.stopPropagation(); if (!ST.can) { o.back = null; end(); mag(); return; } if (!mag()) return; houd('her', true); herplaats(root, s, nameOf(queue[qi]), (ja) => { houd('her', false); if (ja && x === s) onderkant(s); }); } }, h('span', { html: al ? MIC.ok : IC.her }), h('span', { text: al ? _t('Staat op je verhaal') : _t('Op mijn verhaal') })) : null;
      return [h('div', { class: 'vh-mij' }, h('b', { text: _t('Jij bent getagd') }), af, op)];
    }
    function onderkant(s) {
      const u = queue[qi];
      if (u === me()) {
        const wie = h('button', { class: 'vh-gezien', type: 'button', onclick: (e) => { e.stopPropagation(); gezien(s); } }, h('span', { html: IC.eye }), h('span', { text: s.n === 1 ? _t('1 keer gezien') : s.n ? _t('{0} keer gezien', s.n) : _t('Nog niet gezien') }));
        const act = (ic, label, fn) => { const l = h('small', { text: label }), b = h('button', { class: 'vh-act', type: 'button', onclick: (e) => { e.stopPropagation(); fn(b, l); } }, h('span', { html: ic }), l); return b; };
        const pas = act(MIC.pen, _t('Bewerken'), (b) => { b.disabled = true; houd('pas', true); bewerk(s, () => { o.back = null; end(); }).finally(() => { b.disabled = false; houd('pas', false); }); });
        if (o.oud) {   // alleen nog voor jezelf te zien
          const dl = act(IC.save, _t('Opslaan'), (b) => { b.disabled = true; bewaarFoto(s).catch((e) => toast(e?.message ? fout(e) : _t('Deze foto kan niet worden geladen.'))).finally(() => { b.disabled = false; }); }), nog = act(IC.her, _t('Opnieuw plaatsen'), (b) => { if (!ST.can) { o.back = null; end(); mag(); return; } if (!mag()) return; b.disabled = true; houd('pas', true); bewerk(s, () => { o.back = null; end(); }, true).finally(() => { b.disabled = false; houd('pas', false); }); });
          const wis = act(IC.bin, _t('Verwijderen'), (b, l) => knopZeker(b, l, _t('Verwijderen'), async () => { await api('delete', { id: s.id }); o.oud = o.oud.filter((y) => y !== s); ST.oudL = (ST.oudL || []).filter((y) => y.id !== s.id); toast(_t('Je verhaal is verwijderd.')); houd('weg', false); if (!persoon(qi)) end(); load(); }));
          wie.lastChild.textContent = String(s.n || 0); wie.setAttribute('aria-label', s.n === 1 ? _t('1 keer gezien') : _t('{0} keer gezien', s.n || 0));
          onder.replaceChildren(...tagRij(s), h('p', { class: 'vh-nog', text: _t('Alleen jij ziet dit, {0}.', nog14(s)) }), h('div', { class: 'vh-eigen' }, wie, h('span', { class: 'vh-acts' }, ...(s.van ? [] : [nog, dl]), wis))); return;
        }
        const weg = act(IC.bin, _t('Verwijderen'), async (b, l) => {
          if (!b.classList.contains('ask')) { b.classList.add('ask'); l.textContent = _t('Zeker weten?'); houd('weg', true); setTimeout(() => { if (b.isConnected && !b.disabled) { b.classList.remove('ask'); l.textContent = _t('Verwijderen'); houd('weg', false); } }, 3500); return; }
          b.disabled = true; try { await api('delete', { id: s.id }); ST.mine = ST.mine.filter((y) => y.id !== s.id); toast(_t('Je verhaal is verwijderd.')); houd('weg', false); if (!persoon(qi)) end(); changed(); load(); } catch (e) { b.disabled = false; toast(fout(e)); }
        });
        const p = publiek(s), pub = p && publiekKnop(root, p, async (n) => { const r = await api('wie', { id: s.id, ...pubBody(n) }); s.wie = r.wie || undefined; s.lijst = r.lijst || []; toast(_t('Opgeslagen.')); }, (aan) => houd('pub', aan));
        onder.replaceChildren(...tagRij(s), ...(pub ? [pub] : []), h('div', { class: 'vh-eigen' }, wie, h('span', { class: 'vh-acts' }, ...(s.van ? [] : [pas]), weg))); return;
      }
      const f = X.accepted().find((y) => X.otherId(y) === u); if (!f) { onder.replaceChildren(); return; }
      const reply = () => ({ id: s.id, uid: u, name: nameOf(u), text: KEY, snap: true });
      const inp = h('input', { class: 'vh-in', maxlength: 500, placeholder: _t('Antwoord {0}…', nameOf(u)), enterkeyhint: 'send', autocomplete: 'off', 'aria-label': _t('Antwoord sturen') }), go = ib(IC.send, _t('Versturen'), stuur, 'vh-stuur'); go.hidden = true;
      async function stuur() { const v = inp.value.trim(); if (!v || inp.disabled) return; inp.disabled = go.disabled = true; try { await X.sendDm(f.id, v, reply()); inp.value = ''; inp.blur(); toast(_t('Antwoord verstuurd.')); } catch (e) { toast(e?.code ? X.fbErr(e) : fout(e)); } inp.disabled = go.disabled = false; go.hidden = !inp.value.trim(); }
      inp.addEventListener('focus', () => houd('typ', true)); inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) houd('typ', false); }, 60));
      inp.addEventListener('input', () => { go.hidden = !inp.value.trim(); }); inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); stuur(); } else if (e.key === 'Escape') inp.blur(); });
      const em = EMOJI.map((m) => h('button', { class: 'vh-em' + (s.react === m ? ' on' : ''), type: 'button', text: m, 'aria-label': _t('Reageren met {0}', m), 'aria-pressed': String(s.react === m), onclick: async (e) => {
        e.stopPropagation(); if (s.react === m) return; const was = s.react; s.react = m; em.forEach((b) => { const a = b.textContent === m; b.classList.toggle('on', a); b.setAttribute('aria-pressed', String(a)); });
        const groot = h('span', { class: 'vh-pop', text: m, 'aria-hidden': 'true' }); stage.append(groot); setTimeout(() => groot.remove(), 900);
        try { const r = await api('react', { id: s.id, emoji: m }); if (r.first) await X.sendDm(f.id, m, reply()); } catch (err) { s.react = was; em.forEach((b) => b.classList.toggle('on', b.textContent === was)); toast(err?.code ? X.fbErr(err) : fout(err)); }
      } }));
      onder.replaceChildren(...tagRij(s), ...getagd(s, f), h('div', { class: 'vh-ems' }, em), h('div', { class: 'vh-ant' }, inp, go));
    }
    async function gezien(s) {
      if (onder.querySelector('.vh-lijst')) { onder.querySelector('.vh-lijst').remove(); houd('lijst', false); return; }
      const box = h('div', { class: 'vh-lijst', onclick: (e) => e.stopPropagation() }, h('p', { class: 'hint', text: _t('Laden…') })); onder.prepend(box); houd('lijst', true);
      try {
        const l = (await api('viewers', { id: s.id })).items || []; s.n = l.length; X.loadProfiles(l.map((v) => v.uid));
        const row = (uid, naam, sub, re) => { const hid = ST.hidden.has(uid), b = h('button', { class: 'vh-hide', type: 'button', text: hid ? _t('Weer tonen') : _t('Verbergen'), title: hid ? _t('Diegene kan je verhalen weer zien') : _t('Je verhalen voor diegene verbergen'), onclick: async () => { b.disabled = true; if (await verberg(uid, !ST.hidden.has(uid))) teken(); b.disabled = false; } });
          return h('div', { class: 'vh-r' }, X.avatar(uid, naam, 34, true, true), h('span', {}, h('b', { text: naam, 'data-user-text': '' }), h('small', { text: sub })), re ? h('i', { text: re }) : null, b); };
        const teken = () => { const los = [...ST.hidden].filter((u) => !l.some((v) => v.uid === u));
          box.replaceChildren(h('h4', { text: _t('Gezien door') }), ...(l.length ? l.map((v) => row(v.uid, v.name, ST.hidden.has(v.uid) ? _t('Verborgen') : ago(v.at), v.react)) : [h('p', { class: 'hint', text: _t('Nog niemand heeft dit verhaal bekeken.') })]),
            ...(los.length ? [h('h4', { text: _t('Verborgen voor') }), ...los.map((u) => row(u, nameOf(u), _t('Ziet je verhalen niet')))] : [])); };
        teken();
      } catch (e) { box.replaceChildren(h('p', { class: 'hint', text: fout(e) })); }
    }
    const loop = (n) => { if (klaar) return; raf = requestAnimationFrame(loop); const d = Math.min(100, n - (vorig || n)); vorig = n; if (stil.size || !x) return; t += d; const e = bars.children[i]?.firstChild; if (e) e.style.transform = `scaleX(${Math.min(1, t / dur)})`; if (t >= dur) stap(1); };
    const vv = window.visualViewport, fit = () => { const typ = document.activeElement?.classList.contains('vh-in'); root.style.height = vv && typ ? zp(vv.height) + 'px' : ''; root.style.bottom = vv && typ ? 'auto' : ''; };
    const onKey = (e) => { if (e.target.classList?.contains('vh-in') || root.querySelector('.vh-mu')) return; if (e.key === 'Escape') { if (onder.querySelector('.vh-lijst')) gezien(x); else end(); } else if (e.key === 'ArrowRight') stap(1); else if (e.key === 'ArrowLeft') stap(-1); else if (e.key === ' ' && !/^(BUTTON|INPUT)$/.test(e.target.tagName)) houd('vast', !stil.has('vast')); else return; e.preventDefault(); e.stopPropagation(); };
    const hid = () => houd('weg2', document.hidden);
    function end() {
      if (klaar) return; klaar = true; beurt++; cancelAnimationFrame(raf); snd.pause(); snd.removeAttribute('src'); document.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', hid); vv?.removeEventListener('resize', fit);
      root.remove(); changed(); if (o.back) o.back(); else if (ging?.isConnected) {
        if (muis && ging !== document.body) { const uit = () => { ging.classList.remove('vh-stil'); ging.removeEventListener('blur', uit); ging.removeEventListener('keydown', uit); }; ging.classList.add('vh-stil'); ging.addEventListener('blur', uit); ging.addEventListener('keydown', uit); }   // met de muis geopend: na Esc of typen geen focusrand om het rondje
        ging.focus?.({ preventScroll: true });
      }
    }
    // vasthouden = pauze, tikken = vooruit of (links) terug, vegen = volgende persoon of (omlaag) sluiten
    let p = null; const knop = (e) => e.target.closest('button, input, .vh-lijst, .vh-onder, .vh-mu');
    root.addEventListener('pointerdown', (e) => { if (knop(e) || e.button > 0) return; p = { x: e.clientX, y: e.clientY, n: Date.now() }; houd('druk', true); p.k = setTimeout(() => root.classList.add('stil'), 260); });
    const los = (e, af) => { if (!p) return; const q = p; p = null; clearTimeout(q.k); root.classList.remove('stil'); houd('druk', false); if (af) return; const dx = e.clientX - q.x, dy = e.clientY - q.y;
      if (dy > 80 && dy > Math.abs(dx) * 1.3) return end(); if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) { if (!(qi < queue.length - 1 && persoon(qi + 1))) end(); } else if (qi > 0) persoon(qi - 1); return; }
      if (Date.now() - q.n > 260) return; if (document.activeElement?.classList.contains('vh-in')) { document.activeElement.blur(); return; } if (onder.querySelector('.vh-lijst')) { gezien(x); return; }
      const r = stage.getBoundingClientRect(); if (e.clientX < r.left - 90 || e.clientX > r.right + 90) return end(); stap(e.clientX < r.left + r.width * .33 ? -1 : 1); };
    root.addEventListener('pointerup', (e) => los(e)); root.addEventListener('pointercancel', (e) => los(e, true)); root.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
    if (vv) { vv.addEventListener('resize', fit); root.addEventListener('focusin', () => setTimeout(fit, 60)); root.addEventListener('focusout', () => setTimeout(fit, 60)); }
    root.__end = () => { o.back = null; end(); }; document.addEventListener('keydown', onKey, true); document.addEventListener('visibilitychange', hid);
    document.body.append(root); root.focus({ preventScroll: true }); persoon(qi); raf = requestAnimationFrame(loop);
  }

  /* ---------- maken ---------- */
  function mag() {
    const lock = X.modStatus(); if (lock) { toast(X.modLockText(lock)); return false; }
    if (!ST.can) { X.askUpgrade('plus', _t('Een verhaal plaatsen')); return false; }
    if (!ST.left) { toast(_t('Je hebt de afgelopen 24 uur al {0} verhalen geplaatst.', ST.max)); return false; }
    return true;
  }
  function maak(anker) { if (mag()) X.camera(null, anker); }
  /* een geplaatst verhaal aanpassen: een tekst gaat terug naar het tekstscherm, een foto naar het bewerkscherm met de lagen er weer los op */
  async function bewerk(s, dicht, nieuw) {   // nieuw: een oud verhaal opnieuw plaatsen (het oude blijft staan)
    const lock = X.modStatus(); if (lock) { toast(X.modLockText(lock)); return; }
    if (s.kind === 'text') { dicht(); maakTekst(null, s, nieuw); return; }
    try {
      const j = await api('open', { id: s.id }), b = X.safeMedia(j.basis || ''), los = b && X.CLD_BASE && b.startsWith(X.CLD_BASE), lagen = los ? leesLagen(j.laag) : [], url = los ? b : s.src === 'data' ? await pic(s) : X.safeMedia(s.img); if (!url) throw 0;
      const img = new Image(); img.crossOrigin = 'anonymous'; await new Promise((ok, nee) => { img.onload = ok; img.onerror = () => nee(0); img.src = url; }); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
      dicht(); X.camera({ id: s.id, nieuw: !!nieuw, verhaal: s, base: c, lagen, start: JSON.stringify(lagen), muziek: s.music || null, foto: { kind: 'photo', src: s.src, img: s.src === 'data' ? url : s.img, w: s.w, h: s.h, ...(los ? { basis: j.basis, laag: j.laag } : {}) } });
    } catch (e) { toast(e?.message ? fout(e) : _t('Deze foto kan niet worden geladen.')); }
  }
  /* ---------- wie ziet het? al je vrienden, iedereen behalve, of alleen een paar ----------
     p = { wie: 'all' | 'except' | 'only', except: [uid], only: [uid] }: beide lijsten blijven staan als je van keuze wisselt */
  function publiek(s) {   // s = een geplaatst verhaal van jezelf; anders begint het met wat je de vorige keer koos
    if (!ST.aud) return null; const p = { wie: ST.aud.wie, except: [...ST.aud.except], only: [...ST.aud.only] }; if (s) { p.wie = s.wie || 'all'; if (s.wie) p[s.wie] = [...(s.lijst || [])]; } return p;
  }
  function pubBody(p) { if (!p) return {}; if (p.wie === 'only' && !p.only.length) throw new Error(_t('Kies minstens 1 vriend die je verhaal ziet.')); return p.wie === 'all' ? { wie: 'all' } : { wie: p.wie, lijst: p[p.wie] }; }
  function groepVan(l) {   // precies de vrienden uit één groepje gekozen? Dan de naam van dat groepje
    const vr = new Set(X.accepted().map((f) => X.otherId(f))), zien = (a) => a.filter((u) => vr.has(u) && !ST.hidden.has(u)), k = new Set(zien(l)); return k.size > 1 && (ST.groepen || []).find((g) => { const m = zien(g.lijst); return m.length === k.size && m.every((u) => k.has(u)); })?.naam || '';
  }
  function pubTekst(p) { const l = p.wie === 'all' ? [] : p[p.wie], n = l.length, g = n > 1 && groepVan(l); if (g) return p.wie === 'only' ? _t('Alleen {0}', g) : _t('Iedereen behalve {0}', g); return p.wie === 'only' ? (n === 1 ? _t('Alleen {0}', nameOf(l[0])) : n ? _t('Alleen {0} vrienden', n) : _t('Nog niemand gekozen')) : !n ? _t('Al je vrienden') : n === 1 ? _t('Iedereen behalve {0}', nameOf(l[0])) : _t('Iedereen behalve {0} vrienden', n); }
  function publiekKnop(root, p, zet, houd) {   // zet(p) bij een nieuwe keuze (mag wachten op de server), houd(aan) zolang het scherm open is
    const tk = h('b'), ic = h('span'), teken = () => { tk.textContent = pubTekst(p); tk.toggleAttribute('data-user-text', p.wie !== 'all'); b.dataset.w = p.wie; ic.innerHTML = MIC[{ all: 'wie', except: 'niet', only: 'wel' }[p.wie]]; }, b = h('button', { class: 'vh-wie', type: 'button', title: _t('Wie ziet dit verhaal?'), onclick: (e) => { e.stopPropagation(); houd?.(true); publiekScherm(root, p, async (n) => { await zet?.(n); Object.assign(p, n); teken(); }, () => { houd?.(false); b.focus({ preventScroll: true }); }); } }, ic, h('small', { text: _t('Wie ziet dit?') }), tk, h('i', { html: MIC.door })); teken(); return b;
  }
  function publiekScherm(root, oud, klaar, dicht) {
    let wie = oud.wie, bezig = false; const kies = { except: new Set(oud.except), only: new Set(oud.only) }, naam = new Intl.Collator('nl'), vr = X.accepted().map((f) => ({ uid: X.otherId(f), naam: X.otherName(f) })), eerst = new Set(oud.wie === 'all' ? [] : oud[oud.wie]);
    vr.sort((a, b) => eerst.has(b.uid) - eerst.has(a.uid) || naam.compare(a.naam, b.naam)); for (const k of ['except', 'only']) for (const u of kies[k]) if (!vr.some((v) => v.uid === u)) kies[k].delete(u); X.loadProfiles(vr.map((v) => v.uid));
    const err = h('p', { class: 'err' }), ok = h('button', { class: 'glow', type: 'button', text: _t('Klaar'), onclick: async () => { if (bezig || ok.disabled) return; bezig = true; ok.disabled = true; err.textContent = ''; try { await klaar({ wie: wie === 'except' && !kies.except.size ? 'all' : wie, except: [...kies.except], only: [...kies.only] }); weg(); } catch (e) { err.textContent = fout(e); bezig = false; teken(); } } });
    const weg = () => { el.remove(); dicht?.(); }, subs = {}, lijst = h('div', { class: 'vh-pl' }), rijen = new Map(), kop = h('h4'), niks = h('p', { class: 'hint', text: _t('Niemand gevonden.'), hidden: true });
    const opt = (k, ic, t) => { const r = h('input', { type: 'radio', name: 'vh-wie' }); r.checked = wie === k; r.addEventListener('change', () => { wie = k; teken(); el.scrollTop = 0; }); return h('label', { class: 'fbw-vr vh-opt' }, r, h('span', { class: 'fbw-i', html: ic }), h('span', { class: 'fbw-vn' }, h('b', { text: t }), subs[k] = h('small')), h('i', { class: 'fbw-vink', html: MIC.ok })); };
    const rij = (v) => { const cb = h('input', { type: 'checkbox' }), sub = h('small', { text: _t('Verborgen: ziet je verhalen nooit') }), terug = h('button', { class: 'vh-hide', type: 'button', text: _t('Weer tonen'), onclick: async (e) => { e.preventDefault(); terug.disabled = true; await verberg(v.uid, false); terug.disabled = false; teken(); } }), vink = h('i', { class: 'fbw-vink' });
      cb.addEventListener('change', () => { cb.checked ? kies[wie].add(v.uid) : kies[wie].delete(v.uid); teken(); }); rijen.set(v.uid, { cb, sub, terug, vink, v, r: null }); return rijen.get(v.uid).r = h('label', { class: 'fbw-vr' }, cb, X.avatar(v.uid, v.naam, 42, true, true), h('span', { class: 'fbw-vn' }, h('b', { text: v.naam, 'data-user-text': '' }), sub), terug, vink); };
    const zk = h('label', { class: 'fbw-zoek', hidden: vr.length <= 6 }, h('span', { html: MIC.zoek }), h('input', { type: 'search', placeholder: _t('Zoek een vriend'), 'aria-label': _t('Zoek een vriend'), autocomplete: 'off', oninput: (e) => { const q = e.target.value.trim().toLowerCase(); let n = 0; for (const x of rijen.values()) { x.r.hidden = !!q && !x.v.naam.toLowerCase().includes(q); if (!x.r.hidden) n++; } niks.hidden = !!n; } })), vak = h('div', { class: 'vh-pv' }, kop, zk, lijst, niks);
    // een groepje kiest in één tik al zijn vrienden; stond het op al je vrienden, dan wordt het alleen dat groepje
    const gr = groepRij(root, { has: (u) => wie !== 'all' && (kies[wie].has(u) || ST.hidden.has(u)), * [Symbol.iterator]() { if (wie !== 'all') yield* kies[wie]; } }, (l, aan) => { if (bezig) return; if (wie === 'all') { wie = 'only'; kies.only.clear(); el.querySelectorAll('[name="vh-wie"]')[2].checked = true; } for (const u of l) if (rijen.has(u)) { if (aan && !ST.hidden.has(u)) kies[wie].add(u); else kies[wie].delete(u); } teken(); });
    function teken() {
      gr?.classList.toggle('niet', wie === 'except'); gr?.teken(); const ne = kies.except.size, no = kies.only.size; subs.all.textContent = _t('Iedereen in je vriendenlijst'); subs.except.textContent = ne === 1 ? _t('1 vriend ziet het niet') : ne ? _t('{0} vrienden zien het niet', ne) : _t('Kies wie het niet mag zien'); subs.only.textContent = no === 1 ? _t('1 vriend ziet het') : no ? _t('{0} vrienden zien het', no) : _t('Kies wie het wel mag zien');
      vak.hidden = wie === 'all'; if (wie !== 'all') { kop.textContent = wie === 'except' ? _t('Wie mag het niet zien?') : _t('Wie mag het zien?'); vak.classList.toggle('niet', wie === 'except'); for (const x of rijen.values()) { const hid = ST.hidden.has(x.v.uid); x.cb.checked = !hid && kies[wie].has(x.v.uid); x.cb.disabled = hid; x.sub.hidden = x.terug.hidden = !hid; x.vink.hidden = hid; x.vink.innerHTML = wie === 'except' ? MIC.x : MIC.ok; } }
      ok.disabled = bezig || (wie === 'only' && ![...kies.only].some((u) => !ST.hidden.has(u)));
    }
    lijst.append(...vr.map(rij)); if (!vr.length) niks.hidden = false;
    const el = h('div', { class: 'vh-mu vh-pub', tabindex: '-1', role: 'dialog', 'aria-label': _t('Wie ziet dit verhaal?'), onclick: (e) => { e.stopPropagation(); if (e.target === el && !bezig) weg(); } }, h('div', { class: 'vh-mu-in' }, h('div', { class: 'stk-cam-top' }, h('button', { class: 'fbw-r', type: 'button', html: MIC.x, title: _t('Sluiten'), 'aria-label': _t('Sluiten'), onclick: weg }), h('b', { text: _t('Wie ziet dit verhaal?') })), h('div', { class: 'vh-ps' }, opt('all', MIC.wie, _t('Al je vrienden')), opt('except', MIC.niet, _t('Iedereen behalve…')), opt('only', MIC.wel, _t('Alleen bepaalde vrienden')), gr, vak), h('div', { class: 'fbw-voet' }, err, h('div', { class: 'fbw-knop' }, ok))));
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); weg(); } e.stopPropagation(); }); root.append(el); teken(); el.focus({ preventScroll: true });
  }
  /* ---------- vrienden taggen ----------
     tg = { lijst: [uid], deel: true | false | null }: deel = mogen zij het op hun eigen verhaal zetten; null = nog niets gekozen, dan alleen als al je vrienden het verhaal zien */
  function taggen(s) { return ST.tag ? { lijst: (s?.tags || []).map((t) => t.uid), deel: s?.tags ? !!s.deel : null } : null; }
  const mdeel = (tg, pub) => tg.deel ?? (!pub || pub.wie === 'all');
  const tagBody = (tg, pub) => (tg ? { tags: tg.lijst, deel: mdeel(tg, pub) } : {});
  const tagTekst = (tg) => (tg.lijst.length === 1 ? nameOf(tg.lijst[0]) : _t('{0} vrienden', tg.lijst.length));
  function tagTool(root, tg, pub) {   // in de gereedschapsrij
    if (!tg) return null; const b = gereedschap(h, IC.tag, _t('Taggen'), () => tagScherm(root, tg, pub, teken)), teken = () => { const n = tg.lijst.length; b.zet(n ? tagTekst(tg) : _t('Taggen'), !!n, n === 1); b.title = _t('Vrienden taggen in je verhaal'); }; teken(); return b;
  }
  function tagKnop(root, tg, pub) {   // in het verzendmenu, onder "Wie ziet dit?"
    if (!tg) return null; const tk = h('b'), teken = () => { const n = tg.lijst.length; tk.textContent = n ? tagTekst(tg) : _t('Niemand'); tk.toggleAttribute('data-user-text', n === 1); }, b = h('button', { class: 'vh-wie', type: 'button', onclick: (e) => { e.preventDefault(); e.stopPropagation(); tagScherm(root, tg, pub, () => { teken(); b.focus({ preventScroll: true }); }); } }, h('span', { html: IC.tag }), h('small', { text: _t('Wie tag je?') }), tk, h('i', { html: MIC.door })); teken(); return b;
  }
  function tagScherm(root, tg, pub, klaar) {
    const kies = new Set(tg.lijst), naam = new Intl.Collator('nl'), vr = X.accepted().map((f) => ({ uid: X.otherId(f), naam: X.otherName(f) })).sort((a, b) => kies.has(b.uid) - kies.has(a.uid) || naam.compare(a.naam, b.naam)); let deel = mdeel(tg, pub), zelf = tg.deel !== null; for (const u of kies) if (!vr.some((v) => v.uid === u)) kies.delete(u); X.loadProfiles(vr.map((v) => v.uid));
    const kop = h('h4'), niks = h('p', { class: 'hint', text: _t('Niemand gevonden.'), hidden: vr.length > 0 }), rijen = vr.map((v) => { const cb = h('input', { type: 'checkbox' }), sub = h('small', { text: _t('Verborgen: ziet je verhalen nooit') }), vink = h('i', { class: 'fbw-vink', html: MIC.ok }), terug = h('button', { class: 'vh-hide', type: 'button', text: _t('Weer tonen'), onclick: async (e) => { e.preventDefault(); terug.disabled = true; await verberg(v.uid, false); terug.disabled = false; teken(); } });
      cb.addEventListener('change', () => { cb.checked ? kies.add(v.uid) : kies.delete(v.uid); teken(); }); return { v, cb, sub, terug, vink, r: h('label', { class: 'fbw-vr' }, cb, X.avatar(v.uid, v.naam, 42, true, true), h('span', { class: 'fbw-vn' }, h('b', { text: v.naam, 'data-user-text': '' }), sub), terug, vink) }; });
    const dcb = h('input', { type: 'checkbox' }), dsub = h('small'), drij = h('label', { class: 'fbw-vr vh-deel' }, dcb, h('span', { class: 'fbw-i', html: IC.her }), h('span', { class: 'fbw-vn' }, h('b', { text: _t('Zij mogen het herplaatsen') }), dsub), h('i', { class: 'fbw-vink', html: MIC.ok })); dcb.addEventListener('change', () => { deel = dcb.checked; zelf = true; teken(); });
    const teken = () => { const n = kies.size; kop.textContent = n ? _t('{0} van de {1} gekozen', n, ST.tag) : _t('Wie staat erop?'); drij.hidden = !n; dcb.checked = deel; dsub.textContent = deel ? _t('Op hun eigen verhaal, met jouw naam erbij. Hun vrienden zien het dan ook.') : _t('Nu kunnen ze het alleen bekijken.');
      for (const y of rijen) { const hid = ST.hidden.has(y.v.uid); if (hid) kies.delete(y.v.uid); y.cb.checked = kies.has(y.v.uid); y.cb.disabled = hid || (n >= ST.tag && !y.cb.checked); y.sub.hidden = y.terug.hidden = !hid; y.vink.hidden = hid; } };
    const weg = () => { el.remove(); klaar(); }, ok = h('button', { class: 'glow', type: 'button', text: _t('Klaar'), onclick: () => { tg.lijst = [...kies]; tg.deel = zelf ? deel : null; weg(); } });
    const zk = h('label', { class: 'fbw-zoek', hidden: vr.length <= 6 }, h('span', { html: MIC.zoek }), h('input', { type: 'search', placeholder: _t('Zoek een vriend'), 'aria-label': _t('Zoek een vriend'), autocomplete: 'off', oninput: (e) => { const q = e.target.value.trim().toLowerCase(); let n = 0; for (const y of rijen) { y.r.hidden = !!q && !y.v.naam.toLowerCase().includes(q); if (!y.r.hidden) n++; } niks.hidden = !!n; } }));
    const el = h('div', { class: 'vh-mu vh-pub', tabindex: '-1', role: 'dialog', 'aria-label': _t('Vrienden taggen'), onclick: (e) => { e.stopPropagation(); if (e.target === el) weg(); } }, h('div', { class: 'vh-mu-in' }, h('div', { class: 'stk-cam-top' }, h('button', { class: 'fbw-r', type: 'button', html: MIC.x, title: _t('Sluiten'), 'aria-label': _t('Sluiten'), onclick: weg }), h('b', { text: _t('Vrienden taggen') })), h('div', { class: 'vh-ps' }, h('p', { class: 'vh-uitl', text: _t('Ze krijgen een melding en zien dit verhaal altijd, ook als je het maar voor een paar vrienden plaatst.') }), drij, h('div', { class: 'vh-pv' }, kop, zk, h('div', {}, rijen.map((y) => y.r)), niks)), h('div', { class: 'fbw-voet' }, h('div', { class: 'fbw-knop' }, ok))));
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); weg(); } e.stopPropagation(); }); root.append(el); teken(); el.focus({ preventScroll: true });
  }
  /* het verhaal van een ander, waar jij op staat, op je eigen verhaal zetten: het kaartje, een regel van jezelf erbij en wie het ziet */
  function herplaats(root, s, wie, klaar) {
    let bezig = false; const pub = publiek(), err = h('p', { class: 'err' }), inp = h('input', { class: 'vh-in', maxlength: 100, placeholder: _t('Schrijf er iets bij (hoeft niet)'), 'aria-label': _t('Schrijf er iets bij (hoeft niet)'), autocomplete: 'off', enterkeyhint: 'done' }), vb = h('div', { class: 'vh-vb' }), weg = (ja) => { el.remove(); klaar(ja === true); }, naam = s.van?.name || wie, van = { ...s, van: { uid: zoekItem(s.id)?.[0] || '', name: naam } };
    if (s.kind === 'text') vb.append(kaart(van, tekst(s))); else pic(s).then((u) => { if (u) vb.append(kaart(van, h('img', { class: 'vh-img', src: u, alt: '' }))); });
    const go = h('button', { class: 'glow', type: 'button', text: _t('Op mijn verhaal zetten'), onclick: async () => { if (bezig) return; bezig = go.disabled = true; go.textContent = _t('Plaatsen…'); err.textContent = ''; try { await api('herplaats', { id: s.id, bij: inp.value.trim(), ...pubBody(pub) }); await load(); toast(_t('Het staat op je verhaal, met de naam van {0} erbij.', naam)); weg(true); } catch (e) { err.textContent = fout(e); bezig = go.disabled = false; go.textContent = _t('Op mijn verhaal zetten'); } } });
    const el = h('div', { class: 'vh-mu vh-pub', tabindex: '-1', role: 'dialog', 'aria-label': _t('Op mijn verhaal zetten'), onclick: (e) => { e.stopPropagation(); if (e.target === el && !bezig) weg(); } }, h('div', { class: 'vh-mu-in' }, h('div', { class: 'stk-cam-top' }, h('button', { class: 'fbw-r', type: 'button', html: MIC.x, title: _t('Sluiten'), 'aria-label': _t('Sluiten'), onclick: () => { if (!bezig) weg(); } }), h('b', { text: _t('Verhaal van {0}', naam) })), h('div', { class: 'vh-ps vh-hp' }, vb, inp, pub ? publiekKnop(root, pub) : null), h('div', { class: 'fbw-voet' }, err, h('div', { class: 'fbw-knop' }, go))));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } }); el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !bezig) { e.preventDefault(); weg(); } e.stopPropagation(); }); root.append(el); el.focus({ preventScroll: true });
  }
  /* ---------- oude verhalen: tot 2 weken na het plaatsen, alleen voor jezelf ---------- */
  const wanneer = (t) => { const d = new Date(t); return X.dayLabel(d) + ', ' + X.tijd(d); };
  const nog14 = (s) => { const u = (s.tot - Date.now()) / 36e5, d = Math.floor(u / 24); return d > 1 ? _t('nog {0} dagen', d) : d === 1 ? _t('nog 1 dag') : u >= 2 ? _t('nog {0} uur', Math.floor(u)) : _t('bijna weg'); };
  async function oudScherm(terug) {   // terug = je komt uit het bekijken: zelfde plek in de lijst
    const vak = h('div', { class: 'vh-oud' }), dagen = (l) => { const m = new Map(); for (const s of l) { const k = X.dayLabel(new Date(s.at)); if (!m.has(k)) m.set(k, []); m.get(k).unshift(s); } return [...m]; };   // nieuwste dag eerst, per dag op volgorde
    const tegel = (s, dag) => { const b = h('button', { class: 'vh-ot', type: 'button', 'aria-label': _t('Verhaal van {0}', wanneer(s.at)), onclick: () => { ST.oudS = X.scroller()?.scrollTop || 0; X.closeDialog(); open(me(), { oud: dag, id: s.id, back: () => oudScherm(true) }); } }); if (s.kind === 'text') b.append(tekst(s)); else pic(s, 'mid').then((u) => { if (u) b.style.backgroundImage = `url("${u}")`; });
      b.append(h('span', { class: 'vh-om' }, h('span', { html: IC.eye }), String(s.n || 0), s.van ? h('span', { html: IC.her, title: _t('Verhaal van {0}', s.van.name) }) : null), h('small', { text: nog14(s) })); return b; };
    const teken = () => { const l = (ST.oudL || []).filter((s) => s.tot > Date.now()); vak.replaceChildren(...(l.length ? dagen(l).map(([k, d]) => h('section', {}, h('h4', { text: k }), h('div', { class: 'vh-og' }, d.map((s) => tegel(s, d))))) : [h('p', { class: 'hint', text: _t('Je hebt geen oude verhalen meer.') })])); };
    X.openDialog(h('h3', { text: _t('Oude verhalen') }), h('p', { class: 'hint', text: _t('Alleen jij ziet ze. Na 2 weken verdwijnen ze vanzelf.') }), vak); X.breed();
    if (ST.oudL) teken(); else vak.append(h('p', { class: 'hint', text: _t('Laden…') })); if (terug) { const e = X.scroller(); if (e) e.scrollTop = ST.oudS || 0; return; }
    try { const j = await api('oud'), sk = Date.now() - (+j.now || Date.now()); ST.oudL = (j.items || []).map((s) => ({ ...s, at: s.at + sk, tot: s.tot + sk })); if (vak.isConnected) teken(); } catch (e) { if (!ST.oudL) vak.replaceChildren(h('p', { class: 'hint', text: fout(e) })); }
  }
  async function bewaarFoto(s) {   // opslaan op je apparaat; een verhaal met alleen tekst wordt eerst een foto
    const u = s.kind === 'text' ? await tekstFoto(s) : s.src === 'data' ? await pic(s) : X.safeMedia(s.img); if (!u) throw 0;
    if (!u.startsWith('data:')) { X.downloadImage(u); return; } const a = h('a', { href: u, download: 'verhaal.jpg' }); document.body.append(a); a.click(); a.remove();
  }
  const tekstFoto = async (s) => (await tekstDoek(s)).toDataURL('image/jpeg', .92);
  async function tekstDoek(s) {   // de tekst op zijn kleur, als plaatje
    const W = 1080, H = 1920, c = document.createElement('canvas'), g = c.getContext('2d'), [b, kl] = bg(s), n = s.text.length, m = /^(\d+) ([\d.]+)em\/([\d.]+) (.+)$/.exec(FONT[s.font] || FONT[0]), px = W * (n < 25 ? .11 : n < 60 ? .086 : n < 120 ? .068 : .054) * m[2], ft = `${m[1]} ${px}px ${m[4].startsWith('var') ? getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'sans-serif' : m[4]}`; c.width = W; c.height = H;
    const k = b.match(/#[0-9a-f]{6}/gi); if (k?.length > 1) { const v = g.createLinearGradient(W * .37, 0, W * .63, H); v.addColorStop(0, k[0]); v.addColorStop(1, k[1]); g.fillStyle = v; } else g.fillStyle = b; g.fillRect(0, 0, W, H);
    await document.fonts?.load(ft).catch(() => {}); g.font = ft; g.fillStyle = kl; g.textAlign = 'center'; g.textBaseline = 'middle'; const max = W * .82, uit = [];
    for (const r of s.text.split('\n')) { let nu = ''; for (let w of r.split(' ')) { const p = nu ? nu + ' ' + w : w; if (g.measureText(p).width <= max) { nu = p; continue; } if (nu) uit.push(nu); while (g.measureText(w).width > max && w.length > 1) { let q = w.length - 1; while (q > 1 && g.measureText(w.slice(0, q)).width > max) q--; uit.push(w.slice(0, q)); w = w.slice(q); } nu = w; } uit.push(nu); }
    const lh = px * m[3]; uit.forEach((r, i) => g.fillText(r, W / 2, H / 2 + (i - (uit.length - 1) / 2) * lh)); return c;
  }
  /* een melding (je bent getagd, of je verhaal is herplaatst) opent het verhaal */
  async function naar(id, uid) {
    if (!on || !id) return; if (uid === S.me?.uid) uid = me(); if (!items(uid).some((y) => y.id === id)) await load(); if (items(uid).some((y) => y.id === id)) { X.closeDialog(); X.loadProfiles([uid]); open(uid, { id }); } else toast(_t('Dit verhaal is niet meer te bekijken.'));
  }

  /* ---------- groepjes: in het verzendmenu van een Streakr en bij 'Wie ziet dit?' van een verhaal in één tik meerdere vrienden kiezen ----------
     picked = de gekozen uid's, wissel(uids, aan) zet ze aan of uit in de lijst eronder */
  function groepRij(root, picked, wissel) {
    if (!ST.groepen) return null; let pas = false; const rij = h('div', { class: 'vh-gr' }), knop = h('button', { class: 'fbw-alles', type: 'button', onclick: () => { pas = !pas; el.teken(); } }), el = h('div', { class: 'vh-grv' }, h('div', { class: 'fbw-kop' }, h('h4', { text: _t('Groepjes') }), knop), rij), leden = (g) => { const v = new Set(X.accepted().map((f) => X.otherId(f))); return g.lijst.filter((u) => v.has(u)); };
    const nieuw = (g) => groepScherm(root, g, [...picked], (n) => { pas = false; el.teken(); if (n && !g) wissel(n.lijst, true); });
    el.teken = () => {
      if (!ST.groepen.length) pas = false; knop.hidden = !ST.groepen.length; knop.textContent = pas ? _t('Klaar') : _t('Aanpassen');
      const kn = ST.groepen.map((g) => { const l = leden(g), aan = !pas && l.length > 0 && l.every((u) => picked.has(u)); return h('button', { class: 'vh-gc' + (aan ? ' on' : ''), type: 'button', 'aria-pressed': String(aan), title: pas ? _t('Groepje aanpassen') : l.map(nameOf).join(', '), disabled: !pas && !l.length, onclick: () => { if (pas) nieuw(g); else wissel(l, !aan); } }, h('span', { html: pas ? MIC.pen : aan ? MIC.ok : MIC.wie }), h('b', { text: g.naam, 'data-user-text': '' }), h('small', { text: String(l.length) })); });
      if (!pas) kn.push(h('button', { class: 'vh-gc plus', type: 'button', onclick: () => nieuw(null) }, h('span', { html: IC.plus }), h('b', { text: _t('Nieuw groepje') }))); rij.replaceChildren(...kn);
    };
    el.teken(); return el;
  }
  function groepScherm(root, g, begin, klaar) {   // g = een bestaand groepje; anders een nieuw, met wie je al had aangevinkt
    const kies = new Set(g ? g.lijst : begin), naam = new Intl.Collator('nl'), vr = X.accepted().map((f) => ({ uid: X.otherId(f), naam: X.otherName(f) })).sort((a, b) => kies.has(b.uid) - kies.has(a.uid) || naam.compare(a.naam, b.naam)); let bezig = false; for (const u of kies) if (!vr.some((v) => v.uid === u)) kies.delete(u); X.loadProfiles(vr.map((v) => v.uid));
    const err = h('p', { class: 'err' }), inp = h('input', { class: 'vh-in', maxlength: 24, placeholder: _t('Naam, bijvoorbeeld Klas'), 'aria-label': _t('Naam van het groepje'), autocomplete: 'off', enterkeyhint: 'done', value: g?.naam || '' }), kop = h('h4'), niks = h('p', { class: 'hint', text: _t('Niemand gevonden.'), hidden: vr.length > 0 }), rijen = vr.map((v) => { const cb = h('input', { type: 'checkbox' }); cb.checked = kies.has(v.uid); cb.addEventListener('change', () => { cb.checked ? kies.add(v.uid) : kies.delete(v.uid); teken(); }); return { v, r: h('label', { class: 'fbw-vr' }, cb, X.avatar(v.uid, v.naam, 42, true, true), h('span', { class: 'fbw-vn' }, h('b', { text: v.naam, 'data-user-text': '' })), h('i', { class: 'fbw-vink', html: MIC.ok })) }; });
    inp.value = g?.naam || ''; const om = document.activeElement?.closest?.('.vh-mu'), weg = () => { el.remove(); om?.focus({ preventScroll: true }); }, ok = h('button', { class: 'glow', type: 'button', text: g ? _t('Opslaan') : _t('Groepje maken'), onclick: () => doe(async () => { const n = (await api('groep', { ...(g ? { id: g.id } : {}), naam: inp.value.trim(), lijst: [...kies] })).groep; ST.groepen = g ? ST.groepen.map((y) => (y.id === n.id ? n : y)) : [...ST.groepen, n]; return n; }) });
    async function doe(fn) { if (bezig) return; bezig = true; teken(); err.textContent = ''; try { const n = await fn(); weg(); klaar(n); } catch (e) { err.textContent = fout(e); bezig = false; teken(); } }
    const del = g && h('button', { class: 'fbw-stil vh-gweg', type: 'button', text: _t('Verwijderen'), onclick: () => { if (!del.classList.contains('ask')) { del.classList.add('ask'); del.textContent = _t('Zeker weten?'); setTimeout(() => { if (!bezig) { del.classList.remove('ask'); del.textContent = _t('Verwijderen'); } }, 3500); return; } doe(async () => { await api('groepweg', { id: g.id }); ST.groepen = ST.groepen.filter((y) => y.id !== g.id); return null; }); } });
    const teken = () => { kop.textContent = kies.size === 1 ? _t('1 vriend gekozen') : kies.size ? _t('{0} vrienden gekozen', kies.size) : _t('Wie zit erin?'); ok.disabled = bezig || !inp.value.trim() || !kies.size; if (del) del.disabled = bezig; };
    const zk = h('label', { class: 'fbw-zoek', hidden: vr.length <= 6 }, h('span', { html: MIC.zoek }), h('input', { type: 'search', placeholder: _t('Zoek een vriend'), 'aria-label': _t('Zoek een vriend'), autocomplete: 'off', oninput: (e) => { const q = e.target.value.trim().toLowerCase(); let n = 0; for (const x of rijen) { x.r.hidden = !!q && !x.v.naam.toLowerCase().includes(q); if (!x.r.hidden) n++; } niks.hidden = !!n; } }));
    const titel = g ? _t('Groepje aanpassen') : _t('Nieuw groepje'), el = h('div', { class: 'vh-mu vh-pub', tabindex: '-1', role: 'dialog', 'aria-label': titel, onclick: (e) => { e.stopPropagation(); if (e.target === el && !bezig) weg(); } }, h('div', { class: 'vh-mu-in' }, h('div', { class: 'stk-cam-top' }, h('button', { class: 'fbw-r', type: 'button', html: MIC.x, title: _t('Sluiten'), 'aria-label': _t('Sluiten'), onclick: weg }), h('b', { text: titel })), inp, h('div', { class: 'vh-ps' }, h('div', { class: 'vh-pv kaal' }, kop, zk, h('div', {}, rijen.map((x) => x.r)), niks)), h('div', { class: 'fbw-voet' }, err, h('div', { class: 'fbw-knop' }, del, ok))));
    inp.addEventListener('input', teken); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); if (!bezig) weg(); } e.stopPropagation(); }); root.append(el); teken(); (X.isMobile || g ? el : inp).focus({ preventScroll: true });
  }
  async function bewaar(id, body, pub, tg) {   // is er iets veranderd, dan is het voor je vrienden weer nieuw: de server wist wie er keek
    const v = () => ST.mine.find((y) => y.id === id)?.v || 0, was = v(); await api('edit', { id, ...body, ...pubBody(pub), ...tagBody(tg, pub) }); await load(); toast(v() > was ? _t('Je verhaal is aangepast. Je vrienden zien het weer als nieuw.') : _t('Je verhaal is opgeslagen.'));
  }
  async function post(body, pub, tg, stil) { const w = pubBody(pub); await api('post', { ...body, ...w, ...tagBody(tg, pub) }); if (!stil) toast(w.lijst?.length ? _t('Je verhaal staat erop. Zichtbaar voor: {0}.', pubTekst(pub)) : _t('Je verhaal staat erop. Je vrienden kunnen het 24 uur zien.')); await load(); }
  function muziekTool(root, m, zet) {   // "Muziek" in de gereedschapsrij; zet(m) bij elke keuze
    const b = gereedschap(h, IC.music, _t('Muziek'), () => muziek(root, m, (n) => { m = n; teken(); zet(m); })), teken = () => { b.zet(m ? m.t : _t('Muziek'), !!m, !!m); b.title = m ? _t('Muziek of stukje aanpassen') : _t('Muziek erbij zetten'); }; teken(); return b;
  }
  const golven = new Map();   // de echte golf van een fragment: 60 balkjes, 0 tot 1; lukt het niet, dan blijft de balk vlak
  function golf(pv) {
    if (!golven.has(pv)) golven.set(pv, (async () => {
      const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, r = await fetch(pv, { referrerPolicy: 'no-referrer' }); if (!r.ok) throw 0; const buf = await r.arrayBuffer(), b = await new Promise((ok, nee) => { const p = new AC(1, 1, 22050).decodeAudioData(buf, ok, nee); p?.catch?.(nee); });
      const d = b.getChannelData(0), n = 60, st = Math.floor(d.length / n), l = Array.from({ length: n }, (_, k) => { let s = 0; for (let q = k * st; q < (k + 1) * st; q += 8) s += d[q] * d[q]; return Math.sqrt(s / (st / 8)); }), m = Math.max(...l) || 1; return l.map((v) => v / m);
    })().catch(() => { golven.delete(pv); return null; }));
    return golven.get(pv);
  }
  // heel: bij een post op de Feed hoor je alle 30 seconden, dus dan valt er geen stukje te kiezen
  function muziek(root, nu, kies, heel) {
    const snd = new Audio(); snd.volume = .7; let speelt = null, seq = 0, klok = 0, raf = 0;
    const uit = () => { cancelAnimationFrame(raf); snd.pause(); snd.onloadedmetadata = null; snd.removeAttribute('src'); if (speelt) { speelt.innerHTML = IC.play; speelt.setAttribute('aria-label', _t('Stukje luisteren')); } speelt = null; }, dicht = () => { uit(); clearTimeout(klok); seq++; el.remove(); };
    const inp = h('input', { class: 'vh-in', type: 'search', placeholder: _t('Zoek een nummer of artiest'), 'aria-label': _t('Zoek een nummer of artiest'), autocomplete: 'off', maxlength: 80 }), res = h('div', { class: 'vh-res' });
    snd.onended = () => { if (!knipt) uit(); }; let knipt = false;
    const hoes = (r) => (r.art ? h('img', { src: r.art, alt: '', referrerpolicy: 'no-referrer' }) : h('span', { class: 'vh-geen', html: IC.music }));
    const tijd = (n) => '0:' + String(Math.round(n)).padStart(2, '0'), klaar = (m) => { dicht(); kies({ t: m.t, a: m.a, pv: m.pv, art: m.art || '', s: heel ? 0 : m.s || 0 }); };
    const ster = (r, s) => { const b = h('button', { class: 'vh-b vh-ster', type: 'button', html: IC.ster, onclick: async () => { const aan = !favVan(r); b.disabled = true; zet(aan); await zetFav(r, aan, s()); b.disabled = false; zet(); } }), zet = (aan = !!favVan(r)) => { b.classList.toggle('on', aan); b.setAttribute('aria-pressed', String(aan)); b.title = aan ? _t('Uit je favorieten halen') : _t('Bij je favorieten zetten'); b.setAttribute('aria-label', b.title); }; zet(); return b; };
    /* fav: een rij uit je favorieten. Een tik zet hem er meteen bij, met het stukje dat je de vorige keer koos */
    const row = (r, fav) => { const p = h('button', { class: 'vh-b', type: 'button', html: IC.play, 'aria-label': _t('Stukje luisteren'), onclick: () => { const was = speelt === p; uit(); if (was) return; speelt = p; p.innerHTML = IC.stop; p.setAttribute('aria-label', _t('Stoppen')); vanaf(snd, r.pv, fav && !heel ? r.s || 0 : 0); snd.play().catch(uit); } });
      return h('div', { class: 'vh-nr', 'data-user-text': '' }, hoes(r), h('button', { class: 'vh-kies', type: 'button', onclick: () => (fav || heel ? klaar(r) : knip(r, favVan(r)?.s || 0)) }, h('b', { text: r.t }), h('small', { text: fav && !heel ? [r.a, tijd(r.s || 0) + ' – ' + tijd((r.s || 0) + STUK)].filter(Boolean).join(' · ') : r.a })), p, ster(r, () => r.s || 0)); };
    const favLijst = () => { const l = favs(); res.replaceChildren(...(l.length ? [h('h4', { text: _t('Favorieten') }), ...l.map((r) => row(r, true))] : [h('p', { class: 'hint', text: heel ? _t('Er speelt een stukje van 30 seconden mee.') : _t('Er speelt een stukje van 15 seconden mee.') }), h('p', { class: 'hint', text: _t('Gebruik je een nummer vaker? Tik op de ster, dan staat het hier klaar.') })])); };
    const zoek = async () => { const q = inp.value.trim(), n = ++seq; clearTimeout(klok); if (!q) { uit(); favLijst(); return; } if (q.length < 2) return; uit(); res.replaceChildren(h('p', { class: 'hint', text: _t('Zoeken…') }));
      try { const l = await X.zoekMuziek(q); if (n !== seq) return; res.replaceChildren(...(l.length ? l.map((r) => row(r)) : [h('p', { class: 'hint', text: _t('Niets gevonden.') })])); } catch { if (n === seq) res.replaceChildren(h('p', { class: 'hint', text: _t('Zoeken lukt nu even niet. Probeer het zo nog eens.') })); } };
    inp.addEventListener('input', () => { clearTimeout(klok); klok = setTimeout(zoek, 600); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); zoek(); } });
    const zoekScherm = () => { uit(); knipt = false; vak.replaceChildren(inp, ...(nu ? [h('button', { class: 'vh-geenm', type: 'button', text: _t('Geen muziek'), onclick: () => { dicht(); kies(null); } })] : []), res); if (!inp.value.trim()) favLijst(); (X.isMobile && favs().length ? el : inp).focus({ preventScroll: true }); };   // op een telefoon geen toetsenbord over je favorieten

    /* kies welke 15 van de 30 seconden: sleep het venster over de balk, je hoort het stukje meteen (en steeds opnieuw) */
    function knip(r, s = 0) {
      uit(); knipt = true; let lang = 30, sleep = null, aan = true; const max = () => Math.max(0, Math.min(STUK, lang - STUK));
      const gf = h('div', { class: 'vh-golf', 'aria-hidden': 'true' }, Array.from({ length: 60 }, () => h('i'))), lijntje = h('u'), win = h('div', { class: 'vh-win' }, lijntje), balk = h('div', { class: 'vh-balk', role: 'slider', tabindex: '0', 'aria-label': _t('Begin van het stukje'), 'aria-valuemin': '0' }, gf, win), tk = h('b', { class: 'vh-tijd' }), eind = h('span');
      const pp = h('button', { class: 'vh-pp', type: 'button', onclick: () => { aan = !aan; speel(); } });
      const teken = () => { win.style.left = s / lang * 100 + '%'; win.style.width = Math.min(1, STUK / lang) * 100 + '%'; tk.textContent = tijd(s) + ' – ' + tijd(Math.min(lang, s + STUK)); eind.textContent = tijd(lang); balk.setAttribute('aria-valuemax', String(max())); balk.setAttribute('aria-valuenow', String(s)); balk.setAttribute('aria-valuetext', tk.textContent);
        [...gf.children].forEach((e, k) => { const m = (k + .5) / 60 * lang; e.classList.toggle('in', m >= s && m <= s + STUK); }); };
      const speel = () => { pp.innerHTML = aan ? IC.stop : IC.play; pp.setAttribute('aria-label', aan ? _t('Pauzeren') : _t('Stukje luisteren')); if (aan) snd.play().catch(() => { if (knipt && snd.paused) { aan = false; speel(); } }); else snd.pause(); };
      const spring = () => { try { snd.currentTime = s; } catch { /* nog niet geladen: onloadedmetadata zet hem goed */ } if (aan) speel(); };
      const zet = (n) => { s = Math.round(Math.max(0, Math.min(max(), n)) * 2) / 2; teken(); };
      vanaf(snd, r.pv, s); snd.onloadedmetadata = () => { if (isFinite(snd.duration) && snd.duration > 1) lang = Math.min(30, snd.duration); zet(s); if (Math.abs(snd.currentTime - s) > .4) snd.currentTime = s; };
      const loop = () => { raf = requestAnimationFrame(loop); if (sleep) return; const c = snd.currentTime; if (aan && (snd.ended || c >= Math.min(lang, s + STUK) - .03)) spring(); lijntje.style.left = Math.max(0, Math.min(1, (c - s) / Math.min(STUK, lang))) * 100 + '%'; };
      balk.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); balk.focus({ preventScroll: true }); const b = balk.getBoundingClientRect(), n = (e.clientX - b.left) / b.width * lang; if (n < s || n > s + STUK) zet(n - STUK / 2); sleep = { x: e.clientX, s, b: b.width }; try { balk.setPointerCapture(e.pointerId); } catch { /* al los */ } balk.classList.add('sleep'); snd.pause(); });
      balk.addEventListener('pointermove', (e) => { if (sleep) zet(sleep.s + (e.clientX - sleep.x) / sleep.b * lang); });
      const los = () => { if (!sleep) return; sleep = null; balk.classList.remove('sleep'); aan = true; spring(); }; balk.addEventListener('pointerup', los); balk.addEventListener('pointercancel', los);
      balk.addEventListener('keydown', (e) => { const d = { ArrowLeft: -.5, ArrowDown: -.5, ArrowRight: .5, ArrowUp: .5, PageDown: -5, PageUp: 5, Home: -99, End: 99 }[e.key]; if (!d) return; e.preventDefault(); zet(s + d); spring(); });
      vak.replaceChildren(h('div', { class: 'vh-knip' }, h('div', { class: 'vh-nr', 'data-user-text': '' }, hoes(r), h('span', { class: 'vh-kies' }, h('b', { text: r.t }), h('small', { text: r.a })), ster(r, () => s)),
        h('div', { class: 'vh-kr' }, pp, tk), balk, h('div', { class: 'vh-uit' }, h('span', { text: '0:00' }), h('span', { text: _t('Sleep om je stukje te kiezen') }), eind),
        h('button', { class: 'glow wide', type: 'button', text: _t('Dit stukje gebruiken'), onclick: () => { const f = favVan(r); if (f && (f.s || 0) !== s) zetFav(r, true, s); klaar({ ...r, s }); } }),
        h('div', { class: 'vh-kr mid' }, h('button', { class: 'vh-geenm', type: 'button', text: _t('Ander nummer'), onclick: zoekScherm }), nu ? h('button', { class: 'vh-geenm', type: 'button', text: _t('Geen muziek'), onclick: () => { dicht(); kies(null); } }) : null)));
      teken(); speel(); raf = requestAnimationFrame(loop); balk.focus({ preventScroll: true });
      golf(r.pv).then((l) => { if (!l || !gf.isConnected) return; gf.classList.add('echt'); [...gf.children].forEach((e, k) => { e.style.height = Math.max(8, l[k] * 100) + '%'; }); });
    }
    const vak = h('div', { class: 'vh-vak' }), el = h('div', { class: 'vh-mu', tabindex: '-1', role: 'dialog', 'aria-label': _t('Muziek kiezen') }, h('div', { class: 'vh-mu-in' }, h('div', { class: 'stk-cam-top' }, h('button', { class: 'stk-cbtn', type: 'button', html: IC.x, 'aria-label': _t('Sluiten'), onclick: dicht }), h('b', { text: _t('Muziek') }), h('span', { class: 'stk-cspace' })), vak));
    el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') dicht(); });
    root.append(el); if (nu && !heel) knip(nu, nu.s || 0); else zoekScherm();
  }
  // Een verhaal met alleen tekst. bron = een geplaatst verhaal dat je aanpast, of (nieuw) opnieuw plaatst.
  // M = vanuit het maakscherm: M.klaar(x) gaat naar "Waar moet hij heen?"; met M.direct staat je verhaal al klaar en kan het ook meteen
  function maakTekst(terug, bron, nieuw, M) {
    if (document.querySelector('.vh-view, .vh-maak')) return; const oud = nieuw ? null : bron, x = { text: bron?.text || '', bg: bron?.bg ?? 1, font: bron?.font || 0 }, verder = M && !M.direct, doe = oud ? _t('Opslaan') : verder ? _t('Verder') : _t('Op je verhaal'); let music = bron?.music || null, bezig = false; const pub = M?.pub || publiek(oud), tg = M?.tg || taggen(oud), door = () => { x.text = ta.value.trim(); if (!x.text || bezig) return; sluit(); M.klaar({ ...x, music }); };
    const ta = h('textarea', { class: 'vh-ta', maxlength: 250, rows: 1, placeholder: _t('Typ iets…'), 'aria-label': _t('Tekst van je verhaal') }), kleur = h('div', { class: 'fbw-kl' }), vlak = h('div', { class: 'vh-tx maak', onclick: (e) => { if (!e.target.closest('button')) ta.focus(); } }, ta), err = h('p', { class: 'err' }); ta.value = x.text;
    const go = h('button', { class: 'glow', type: 'button', onclick: async () => { if (verder) { door(); return; } x.text = ta.value.trim(); if (!x.text || bezig) return; bezig = true; teken(); err.textContent = ''; try { const b = { kind: 'text', ...x, music }; await (oud ? bewaar(oud.id, b, pub, tg) : post(b, pub, tg)); sluit(); M?.dicht(); } catch (e) { err.textContent = fout(e); bezig = false; teken(); } } });
    const elders = M?.direct && M.meer ? h('button', { class: 'fbw-stil', type: 'button', text: _t('Ook ergens anders'), onclick: door }) : null;
    const hoog = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    const lt = gereedschap(h, '<b>Aa</b>', _t('Lettertype'), () => { x.font = (x.font + 1) % FONT.length; teken(); document.fonts?.ready.then(hoog); }); lt.classList.add('letter');
    const teken = () => { stijl(vlak, x, ta.value.length); lt.style.setProperty('--ft', FONT[x.font]); [...kleur.children].forEach((b, k) => { b.classList.toggle('on', k === x.bg); b.setAttribute('aria-pressed', String(k === x.bg)); }); go.disabled = bezig || !ta.value.trim(); if (elders) elders.disabled = go.disabled; go.textContent = bezig ? (oud ? _t('Opslaan…') : _t('Plaatsen…')) : doe; hoog(); };
    kleur.append(...BG.map(([b], k) => h('button', { type: 'button', style: 'background:' + b, 'aria-label': _t('Kleur {0}', k + 1), onclick: () => { x.bg = k; teken(); } }))); kleur.addEventListener('pointerdown', (e) => e.preventDefault());
    const onKey = (e) => { if (e.key === 'Escape' && !bezig && !root.querySelector('.vh-mu')) { sluit(); M?.dicht(); } }, vv = window.visualViewport, fit = () => { const typ = document.activeElement === ta; root.style.height = vv && typ && X.isMobile ? zp(vv.height) + 'px' : ''; root.style.bottom = root.style.height ? 'auto' : ''; hoog(); };
    const sluit = () => { document.removeEventListener('keydown', onKey); vv?.removeEventListener('resize', fit); root.remove(); };
    const root = h('div', { class: 'stk-cam vh-maak', role: 'dialog', 'aria-label': oud ? _t('Verhaal bewerken') : verder ? _t('Tekst maken') : _t('Verhaal maken') });
    kader(h, root, { kop: oud ? _t('Verhaal bewerken') : M?.kop || _t('Verhaal'), terug: () => { sluit(); terug?.(); }, terugX: !terug, beeld: h('div', { class: 'fbw-beeld tekst' }, vlak, h('div', { class: 'fbw-balk' }, kleur)), zij: h('div', { class: 'fbw-tools' }, lt, muziekTool(root, music, (m) => { music = m; }), verder ? null : tagTool(root, tg, pub)), voet: h('div', { class: 'fbw-voet' }, err, !verder && pub && publiekKnop(root, pub), h('div', { class: 'fbw-knop' }, elders, go)) });
    ta.addEventListener('input', teken); ta.addEventListener('focus', () => setTimeout(fit, 60)); ta.addEventListener('blur', () => setTimeout(fit, 60)); vv?.addEventListener('resize', fit); document.addEventListener('keydown', onKey);
    document.body.append(root); teken(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  /* ---------- een antwoord op een verhaal in een DM ---------- */
  const isQuote = (r) => !!r?.snap && r.text === KEY;
  const zoekItem = (id) => { for (const u of [me(), ...ST.by.keys()]) { const x = items(u).find((y) => y.id === id); if (x) return [u, x]; } return null; };
  function quote(r) {
    const b = h('button', { class: 'quote snap vh-q', type: 'button', 'data-vh': String(r.id), title: _t('Verhaal bekijken'), onclick: () => { const z = zoekItem(r.id); if (z) open(z[0], { id: r.id }); else toast(_t('Dit verhaal is niet meer te bekijken.')); } },
      h('span', { class: 'vh-qt' }, h('b', { text: _t('Gereageerd op verhaal') }), h('span', { class: 'quote-t', text: r.uid === me() ? _t('Jouw verhaal') : _t('Verhaal van {0}', String(PROF[r.uid]?.username || r.name || _t('Onbekend'))) })));
    duim(b); return b;
  }
  function duim(b) {   // het kleine plaatje: alleen zolang het verhaal nog te zien is
    b.querySelector('.vh-duim')?.remove(); const z = zoekItem(b.dataset.vh); if (!z) return; const x = z[1], d = h('span', { class: 'vh-duim', 'aria-hidden': 'true' });
    if (x.kind === 'text') { d.style.background = bg(x)[0]; d.style.color = bg(x)[1]; d.textContent = x.text.slice(0, 24); d.setAttribute('data-user-text', ''); } else pic(x, true).then((u) => { if (u) d.style.backgroundImage = `url("${u}")`; });
    b.prepend(d);
  }

  /* ---------- score en badge ---------- */
  async function loadScore(uid) {
    if (!on || !uid) return; const c = ST.sc.get(uid); if (c && Date.now() - c.at < 60000) return;
    const p = api('score', { uid }).then((j) => { ST.sc.set(uid, { at: Date.now(), v: j }); }).catch(() => {}); await Promise.race([p, new Promise((r) => setTimeout(r, 1500))]);
  }
  function badge(uid, top, flame) {   // top = { rank, title } of null; geeft null als er niets te laten zien is
    const v = ST.sc.get(uid)?.v; if (!on || !v || (!v.total && !top)) return null;
    const el = h('button', { class: 'badge stk-badge vh-badge', style: '--c:#ff7a2f', type: 'button', title: _t('Streakr-score {0} (klik voor details)', nr(v.total)), 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, h('span', { class: 'bd-ic' }, h('img', { src: flame, alt: '' })), h('b', { text: _t('Streakr') }), h('small', { text: nr(v.total) + (top ? ' · #' + top.rank : '') }));
    const r = (t, n) => h('div', { class: 'vh-sr' }, h('span', { text: t }), h('b', { text: nr(n) }));
    el.addEventListener('click', (e) => { e.stopPropagation(); X.openPanel(el, () => h('div', { class: 'who cm-menu mus-pop vh-spop', role: 'dialog', popover: 'manual', 'aria-label': _t('Streakr-score') },
      h('div', { class: 'who-h', text: _t('Streakr-score') }), h('div', { class: 'vh-stot' }, h('img', { src: flame, alt: '' }), h('b', { text: nr(v.total) })), r(_t('Verstuurd'), v.sent), r(_t('Ontvangen'), v.got), r(_t('Op verhaal'), v.story),
      top ? h('p', { class: 'vh-top10', text: top.title }) : null, v.est ? h('p', { class: 'cm-why' }, h('span', { text: _t('Streakrs van voor december 2026 zijn geschat uit de langste streaks.') })) : null)); });
    return el;
  }

  return { on, start, stop, load, ring, klik, profiel, menu, open, rij, maak, mag, maakTekst, tekstDoek, muziekTool, muziek, post, bewaar, publiek, publiekKnop, taggen, tagTool, tagKnop, naar, groepRij, snapGeluid, muziekVan: van, snapMuziek: () => on && ST.sm, quote, isQuote, loadScore, badge, ok: () => ST.ok, can: () => ST.can };
}
