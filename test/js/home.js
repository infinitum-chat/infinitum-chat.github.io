import { _t, _df } from './i18n.js?v=1.0.44';
/* Vandaag (pb360 als beginpagina, pb361 het laatste tabblad, pb362 deze naam en inhoud). Links snelkoppelingen, rechts blokken met wat je nergens anders bij elkaar ziet:
     gemist (alleen als er iets is), nog (wat vandaag afloopt), bij (wat je vrienden doen) en week (jouw week naast de week ervoor). Streakr, games, kaart en abonnement staan standaard uit.
     Quests, giveaways, events, badges en je week komen van /api/home { action: 'vandaag' }; kent de server dat niet, dan blijven die delen weg.
   - Wie hem ziet bepaalt de server (config/home, Admin -> Tabblad Vandaag). Kent de server /api/home nog niet, dan bestaat het tabblad niet en blijft alles zoals het was.
   - Je indeling staat in je account: { alle: L, tel: L }. `tel` is er alleen als je telefoon en computer apart wilt; anders geldt `alle` overal.
     L = { t: tabbladen op volgorde (gewone en eigen kopjes), h: verborgen tabbladen, ic: alleen iconen, s: snelkoppelingen links, b: blokken op de computer (_1 _2 _3 = kolom), bm: blokken op de telefoon, bh: verborgen blokken (aan_<blok> = een blok dat standaard uit staat heb je aangezet), k: kaart | lijst }
   - NAV.home = 'home' (de blokken), 'badges', 'games' of 'bar' (aanpassen). */
const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  over: P('<circle cx="6.5" cy="16" r="3.8"/><circle cx="17.5" cy="16" r="3.8"/><path d="M3 14.5 5.6 6.2A1.7 1.7 0 0 1 8.9 6.7L10.3 15M21 14.5l-2.6-8.3a1.7 1.7 0 0 0-3.3.5L13.7 15M9 10.5h6"/>'),
  badge: P('<circle cx="12" cy="9" r="5.5"/><path d="M8.6 13.6 7.5 21l4.5-2.6L16.5 21l-1.1-7.4"/>'),
  schuif: P('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  greep: P('<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>'),
  flits: P('<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>'), cam: P('<path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/>')
};
const dagF = _df({ weekday: 'short', day: 'numeric', month: 'short' });
const STD = ['dms', 'servers', 'friends', 'streakr', 'map', 'sparks'], BLOK = ['gemist', 'nog', 'bij', 'week', 'spelen', 'streakr', 'kaart', 'plan'], UIT = ['spelen', 'streakr', 'kaart', 'plan'];   // UIT: standaard uit
const PC = ['_1', 'gemist', 'nog', 'spelen', '_2', 'bij', 'streakr', '_3', 'week', 'kaart', 'plan'], TEL = ['gemist', 'nog', 'bij', 'week', 'spelen', 'streakr', 'kaart', 'plan'];
const S_STD = ['badges', 'games'];

export function createHome(X) {
  const { h, $, S, I, PROF, NAV, toast, pbCall } = X, st = { ok: false, aan: false, prefs: { alle: {} }, mode: '', testers: null, uid: '', at: 0 };
  const api = (action, more) => pbCall('/api/home', { action, ...more }), tel = () => matchMedia('(max-width: 800px)').matches;
  const LS = () => 'inf-home-' + (S.me?.uid || ''), hier = () => S.started && S.tab === 'home', blad = () => NAV.home || 'home';
  const L = () => (tel() && st.prefs.tel) || st.prefs.alle;
  const onthoud = () => { try { localStorage.setItem(LS(), JSON.stringify({ aan: st.aan, prefs: st.prefs })); } catch { /* geen opslag */ } };
  const zetPrefs = (p) => { st.prefs = p && typeof p === 'object' && p.alle ? p : { alle: {} }; };

  /* ---------- ophalen en bewaren ---------- */
  // Wat we de vorige keer wisten geldt meteen, zodat het tabblad niet later in beeld springt.
  function begin() { Object.assign(st, { ok: false, aan: false, mode: '', testers: null, uid: S.me.uid, at: 0 }); zetPrefs(null); NAV.home = 'home'; try { const o = JSON.parse(localStorage.getItem(LS()) || 'null'); if (o) { st.aan = !!o.aan; zetPrefs(o.prefs); } } catch { /* rommel */ } return st.aan; }
  let bezig = null;
  function haal() {
    if (!X.pb || !S.me) return Promise.resolve(); if (bezig) return bezig; const uid = S.me.uid;
    return bezig = api('get').then((r) => { if (S.me?.uid !== uid) return; st.ok = true; st.at = Date.now(); st.mode = r.mode || ''; st.testers = r.testers || null; const was = JSON.stringify(st.prefs); if (!wacht) zetPrefs(r.prefs); zetAan(!!r.aan, JSON.stringify(st.prefs) !== was); }, (e) => { if (S.me?.uid === uid && (e?.status === 404 || e?.status === 405)) zetAan(false); }).finally(() => { bezig = null; });
  }
  function zetAan(aan, anders) {
    st.aan = aan; onthoud(); X.renderTabs();
    if (!aan && S.tab === 'home') { X.setTab('dms'); return; }
    if (anders && hier()) { X.renderSidebar(); teken(true); }
  }
  let wacht = 0;
  function bewaar(teken_ = true) {
    onthoud(); X.renderTabs(); X.renderSidebar(); if (teken_ && hier()) teken(true);
    clearTimeout(wacht); wacht = setTimeout(async () => { const p = JSON.stringify(st.prefs); try { await api('set', { prefs: st.prefs }); } catch (e) { toast(X.fbErr(e)); } if (JSON.stringify(st.prefs) === p) wacht = 0; }, 500);
  }
  function stop() { clearTimeout(wacht); wacht = 0; clearInterval(klok); klok = 0; Object.assign(st, { ok: false, aan: false, mode: '', testers: null, uid: '', at: 0 }); zetPrefs(null); NAV.home = 'home'; VD = { at: 0, d: null }; GM = { at: 0, d: null }; PL = { at: 0 }; if (kaart) { try { kaart.gm.destroy(); } catch { /* al weg */ } kaart = null; } document.querySelectorAll('#tabs .tab[data-tab^="x:"]').forEach((e) => e.remove()); }

  /* ---------- snelkoppelingen: links op de pagina en (als je dat wilt) bovenaan als eigen kopje ---------- */
  const spk = (id) => ({ mag: X.sparks(id), go: () => X.goSparks(id), nu: () => S.tab === 'sparks' && NAV.sparks === id });
  function alleK() {
    return [
      { id: 'badges', t: _t('Alle badges'), k: _t('Badges'), d: _t('Welke er zijn en hoe je ze krijgt'), ic: IC.badge, go: () => pagina('badges'), nu: () => S.tab === 'home' && blad() === 'badges' },
      { id: 'games', t: _t('Games'), d: _t('Speeltijd en ranglijst'), ic: I.game, go: () => pagina('games'), nu: () => S.tab === 'home' && blad() === 'games' },
      { id: 'muziek', t: _t('Muziek'), d: _t('Muziek van iedereen'), ic: I.music, go: X.muziek, mag: X.muziekAan() },
      { id: 'verhaal', t: _t('Verhaal plaatsen'), k: _t('Verhaal'), d: _t('24 uur te zien'), ic: I.plus, go: X.verhaalMaak, mag: X.verhalen() },
      { id: 'snap', t: _t('Streakr sturen'), k: _t('Camera'), d: _t('Meteen de camera open'), ic: IC.cam, go: X.camera },
      { id: 'top', t: _t('Leaderboard'), d: _t('De top van Infinitum'), ic: I.leaderboard, ...spk('leaderboard') },
      { id: 'quests', t: _t('Quests'), d: _t('Opdrachten om Sparks te verdienen'), ic: I.quests, ...spk('quests') },
      { id: 'season', t: _t('Seasons'), d: _t('De season pass'), ic: I.season, ...spk('season') },
      { id: 'winacties', t: _t('Giveaways'), d: _t('Doe mee en win'), ic: I.gift, ...spk('giveaways') },
      { id: 'shop', t: _t('Shop'), d: _t('Besteed je Sparks'), ic: I.shop, ...spk('shop') },
      { id: 'maken', t: _t('Maken'), d: _t('Ontwerp je eigen item'), ic: I.palette, ...spk('create') },
      { id: 'spullen', t: _t('Inventory'), d: _t('Jouw verzamelde items'), ic: I.inventory, ...spk('inventory') },
      { id: 'plus', t: _t('Plus & Prime'), d: _t('Je abonnement'), ic: I.star, ...spk('plans') },
      { id: 'meldingen', t: _t('Meldingen'), d: _t('Alles wat je miste'), ic: I.bell, go: () => X.goPage('inbox'), nu: () => S.tab === 'inbox' },
      { id: 'profiel', t: _t('Mijn profiel'), k: _t('Profiel'), d: _t('Zoals anderen het zien'), ic: I.user, go: () => X.openProfile(S.me.uid) },
      { id: 'bewerken', t: _t('Profiel bewerken'), k: _t('Bewerken'), d: _t('Foto, bio en links'), ic: I.pencil, go: X.bewerk },
      { id: 'zoeken', t: _t('Servers zoeken'), k: _t('Zoeken'), d: _t('Vind een nieuwe server'), ic: I.compass, go: X.servers, mag: X.pb },
      { id: 'weergave', t: _t('Weergave'), d: _t('Thema, taal en achtergrond'), ic: I.gear, go: () => X.instel('weergave') },
      { id: 'geluid', t: _t('Spraak & geluid'), k: _t('Geluid'), d: _t('Microfoon en camera'), ic: I.mic, go: () => X.instel('spraak') },
      { id: 'privacy', t: _t('Privacy'), d: _t('Wie wat van je ziet'), ic: I.lock, go: () => X.instel('privacy') }
    ].filter((k) => k.mag !== false);
  }
  const kort = (k) => k.k || k.t;

  /* ---------- tabbalk ---------- */
  const stdT = (l) => [...(l.t || []).filter((x) => STD.includes(x)), ...STD.filter((x) => !(l.t || []).includes(x))];
  function volgorde(l) { const uit = (l.t || []).slice(); for (const x of STD) if (!uit.includes(x)) uit.push(x); return uit; }
  function tabs() {
    const nav = $('#tabs'), huisje = nav?.querySelector('[data-tab="home"]'); if (!huisje) return; huisje.hidden = !st.aan;
    const l = st.aan ? L() : {}, ks = st.aan ? alleK() : [], rij = [];
    for (const id of volgorde(l)) {
      if (STD.includes(id)) { const b = nav.querySelector(`[data-tab="${id}"]`); if (b) { b.toggleAttribute('data-uit', (l.h || []).includes(id)); rij.push(b); } continue; }
      const k = ks.find((x) => x.id === id); if (!k) continue; let b = nav.querySelector(`[data-tab="x:${id}"]`);
      if (!b) b = h('button', { class: 'tab', 'data-tab': 'x:' + id }, h('span', { class: 'tab-ic', html: k.ic }), h('span', { class: 'tab-t' }));
      b.title = k.t; const t = b.querySelector('.tab-t'); if (t.textContent !== kort(k)) t.textContent = kort(k); rij.push(b);
    }
    rij.push(huisje);   // altijd achteraan
    for (const b of [...nav.querySelectorAll('.tab[data-tab^="x:"]')]) if (!rij.includes(b)) b.remove();
    if (rij.some((b, i) => nav.children[i] !== b)) nav.append(...rij);
    nav.toggleAttribute('data-ic', !!l.ic); nav.toggleAttribute('data-vol', rij.filter((b) => !b.hidden && !b.hasAttribute('data-uit')).length > 7);
  }
  // welk tabblad er oplicht: staat het onderdeel waar je bent zelf in de balk, dan dat
  function nu() { if (!st.aan) return S.tab; const l = L().t || [], k = alleK().find((x) => l.includes(x.id) && x.nu?.()); return k ? 'x:' + k.id : S.tab; }
  function klik(t) { if (t === 'home') { huis(); return true; } if (t.startsWith('x:')) { alleK().find((k) => 'x:' + k.id === t)?.go(); X.renderTabs(); return true; } return false; }
  function huis() { NAV.home = 'home'; X.setTab('home'); }
  function pagina(id) { NAV.home = id; if (S.tab === 'home') { X.renderTabs(); X.renderSidebar(); X.showMain(); } else X.setTab('home'); }

  /* ---------- de zijbalk ---------- */
  const mijnK = () => { const l = L().s || S_STD, ks = alleK(); return l.map((id) => ks.find((k) => k.id === id)).filter(Boolean); };
  function zij(list, foot) {
    $('#sideTitle').textContent = _t('Snelkoppelingen'); const ks = mijnK();
    list.append(...ks.map((k) => h('button', { class: 'item set-nav' + (k.nu?.() ? ' active' : ''), type: 'button', onclick: k.go }, h('span', { class: 'set-ic', html: k.ic }), h('span', { class: 'item-text' }, h('b', { text: k.t }), h('small', { text: k.d })))),
      ...(ks.length ? [] : [h('p', { class: 'hint', text: _t('Je hebt geen snelkoppelingen aanstaan. Kies ze bij Tabbalk aanpassen.') })]));
    foot.append(h('button', { class: 'ghost hm-aan' + (blad() === 'bar' ? ' active' : ''), type: 'button', onclick: () => pagina('bar') }, h('span', { html: IC.schuif }), _t('Tabbalk aanpassen')));
  }

  /* ---------- slepen (muis: meteen; vinger: even vasthouden) ----------
     sleep(e, el, { vakken, rij, klaar }): el schuift mee en gaat op de nieuwe plek in de DOM staan; klaar() als er echt iets veranderd is. */
  let versleept = 0;
  function sleep(e, el, o) {
    if (e.button) return; const vinger = e.pointerType === 'touch', x0 = e.clientX, y0 = e.clientY; let aan = false, t = 0, laatst = 0, dx = 0, dy = 0, px = x0, py = y0, raf = 0;
    const plek = () => o.vakken().map((v) => [...v.querySelectorAll(':scope > ' + o.rij)].map((r) => r.dataset.b || r.dataset.id).join()).join('|'), was = plek(), z = X.zoom();
    const los = () => { const s = el.style.transform; el.style.transform = 'none'; const r = el.getBoundingClientRect(); el.style.transform = s; return r; };
    const start = () => { aan = true; const r = los(); dx = px - r.left; dy = py - r.top; el.classList.add('hm-sleep'); document.documentElement.classList.add('hm-sleept'); if (vinger) navigator.vibrate?.(12); beweeg(); };
    const beweeg = () => {
      let r = los(); el.style.transform = `translate(${(px - dx - r.left) / z}px, ${(py - dy - r.top) / z}px)`;
      if (Date.now() - laatst < 90) return;
      const vs = o.vakken(), v = vs.reduce((a, b) => { const q = (c) => { const k = c.getBoundingClientRect(); return px < k.left ? k.left - px : px > k.right ? px - k.right : 0; }; return q(b) < q(a) ? b : a; });
      const rs = [...v.querySelectorAll(':scope > ' + o.rij)].filter((r2) => r2 !== el && r2.offsetHeight), na = rs.find((r2) => { const k = r2.getBoundingClientRect(); return py < k.top + k.height / 2; }) || null;
      let volgt = el.nextElementSibling; while (volgt && !rs.includes(volgt)) volgt = volgt.nextElementSibling;
      if (el.parentElement !== v || volgt !== na) { v.insertBefore(el, na || v.querySelector(':scope > .vast')); laatst = Date.now(); r = los(); el.style.transform = `translate(${(px - dx - r.left) / z}px, ${(py - dy - r.top) / z}px)`; }
    };
    const rol = () => { if (!aan) return; const b = o.rol?.(); if (b) { const k = b.getBoundingClientRect(), s = py < k.top + 50 ? -9 : py > k.bottom - 50 ? 9 : 0; if (s) { b.scrollTop += s; beweeg(); } } raf = requestAnimationFrame(rol); };
    const mv = (ev) => { if (ev.pointerId !== e.pointerId) return; px = ev.clientX; py = ev.clientY; const d = Math.hypot(px - x0, py - y0); if (!aan) { if (vinger ? d > 9 : d < 6) { if (vinger) eind(); return; } if (vinger) return; start(); raf = requestAnimationFrame(rol); } beweeg(); };
    const hou = (ev) => { if (aan && ev.cancelable) ev.preventDefault(); };
    const eind = () => { clearTimeout(t); cancelAnimationFrame(raf); removeEventListener('pointermove', mv); removeEventListener('pointerup', eind); removeEventListener('pointercancel', eind); removeEventListener('touchmove', hou);
      if (!aan) return; aan = false; versleept = Date.now(); el.classList.remove('hm-sleep'); el.style.transform = ''; document.documentElement.classList.remove('hm-sleept'); if (plek() !== was) o.klaar(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', eind); addEventListener('pointercancel', eind); addEventListener('touchmove', hou, { passive: false });
    if (vinger && !o.direct) t = setTimeout(() => { start(); raf = requestAnimationFrame(rol); }, 380); else if (o.direct) { e.preventDefault(); start(); raf = requestAnimationFrame(rol); }
  }

  /* ---------- kleine bouwstenen ---------- */
  const wanneer = (ms) => { if (!ms) return ''; const d = new Date(ms); return d.toDateString() === new Date().toDateString() ? X.tijd(d) : d.toDateString() === new Date(Date.now() - 864e5).toDateString() ? _t('Gisteren') : dagF.format(d); };
  const leeg = (t, knop) => h('div', { class: 'hm-leeg' }, h('p', { text: t }), knop || null);
  const kop = (t, r) => h('div', { class: 'hm-kop' }, h('h4', { text: t }), r || null);
  const kn = (t, go, cls = 'ghost sm') => h('button', { class: cls, type: 'button', text: t, onclick: go });
  function rij(o) {   // één regel; met `r` (knopjes rechts) is alleen het linkerdeel de knop
    const in_ = [o.av, h('span', { class: 'item-text' }, h('b', { 'data-user-text': '' }, o.n, o.bij ? h('i', { text: o.bij }) : null), o.sub || h('small', { text: o.t || '' }))];
    if (!o.r) return h('button', { class: 'hm-r' + (o.nieuw ? ' nieuw' : ''), type: 'button', onclick: o.go }, ...in_, h('span', { class: 'hm-rr' }, o.w ? h('time', { text: o.w }) : null, o.tel || null));
    return h('div', { class: 'hm-r' + (o.nieuw ? ' nieuw' : '') }, h('button', { class: 'hm-rl', type: 'button', onclick: o.go }, ...in_), ...o.r);
  }
  const mens = (uid, maat = 40) => X.dotted(uid, naam(uid), maat);
  const kaalP = (uid, n) => X.avatar(uid, n || naam(uid), 40, true, true);   // zonder apparaat-icoon en verhaalrand: rustiger
  const naam = (uid) => (uid === S.me?.uid ? S.profile?.username : PROF[uid]?.username || X.vrienden().find((v) => v.uid === uid)?.naam) || _t('Onbekend');
  const duur = (ms) => { const m = Math.floor(ms / 6e4); return m < 60 ? _t('{0} min', m) : m % 60 && m < 600 ? _t('{0} u {1} min', Math.floor(m / 60), m % 60) : _t('{0} uur', Math.floor(m / 60)); };

  /* ---------- gegevens van de server (pb362) ---------- */
  let VD = { at: 0, d: null };
  async function haalVandaag(nu_) {
    if (VD.bezig || Date.now() - VD.at < (nu_ ? 45000 : 300000)) return; VD.bezig = true; const uid = S.me.uid; let d = null; try { d = await api('vandaag'); } catch { /* oudere server of geen verbinding */ }
    if (S.me?.uid !== uid) return; VD = { at: Date.now(), d: d || VD.d, klaar: true }; soon();
  }
  const teg = (ic, cls = '') => h('span', { class: 'hm-tk ' + cls, html: ic });
  const inU = (ms) => { const m = Math.max(1, Math.round((ms - Date.now()) / 6e4)); return m < 60 ? _t('nog {0} min', m) : m < 2880 ? _t('nog {0} uur', Math.floor(m / 60)) : _t('nog {0} dagen', Math.floor(m / 1440)); };

  /* ---------- blok: gemist (weg als er niets is) ---------- */
  function gemist() {
    const g = X.gemist(), o = X.streakr(), req = X.verzoeken(), vh = X.verhaalNieuw(), uit = [], MAX = 8;
    for (const c of g.gebeld) uit.push(rij({ av: kaalP(c.uid, c.naam), n: c.naam, t: c.n > 1 ? _t('belde je {0} keer', c.n) : _t('belde je'), w: wanneer(c.at), nieuw: true, go: () => X.goDm(c.fid) }));
    for (const q of req) uit.push(rij({ av: kaalP(q.uid, q.naam), n: q.naam, t: _t('wil vrienden worden'), nieuw: true, go: () => X.openProfile(q.uid), r: [h('button', { class: 'btn-ok', type: 'button', html: I.check, title: _t('Accepteren'), 'aria-label': _t('Accepteren'), onclick: q.ja }), h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Weigeren'), 'aria-label': _t('Weigeren'), onclick: q.nee })] }));
    for (const m of g.genoemd) uit.push(rij({ av: X.srvAvatar(m.sid, 40), n: '#' + m.kanaal, bij: m.server, t: m.n > 1 ? _t('Je bent {0} keer genoemd', m.n) : m.wie ? _t('{0} noemde je', m.wie) : _t('Je bent genoemd'), w: wanneer(m.at), nieuw: true, go: () => X.goKanaal(m.sid, m.cid) }));
    for (const s of o.nieuw) uit.push(rij({ av: kaalP(s.uid), n: naam(s.uid), t: s.n > 1 ? _t('stuurde {0} Streakrs', s.n) : _t('stuurde een Streakr'), nieuw: true, go: s.open, r: [kn(_t('Open'), s.open, 'glow sm')] }));
    if (vh.wie.length) uit.push(rij({ av: vh.wie.length > 1 ? h('span', { class: 'hm-st hm-duo' }, ...vh.wie.slice(0, 2).map((u) => X.avatar(u, naam(u), 28, true, true))) : kaalP(vh.wie[0]), n: vh.wie.length > 1 ? _t('{0} nieuwe verhalen', vh.wie.length) : _t('Nieuw verhaal'), t: _t('van {0}', vh.wie.slice(0, 3).map(naam).join(', ') + (vh.wie.length > 3 ? '…' : '')), nieuw: true, go: vh.open, r: [kn(_t('Bekijk'), vh.open, 'ghost sm')] }));
    for (const n of g.meld) uit.push(rij({ av: teg(n.ic), n: n.titel, t: n.tekst, w: wanneer(n.at), nieuw: true, go: n.go }));
    const over = uit.length - MAX; return over > 0 ? [h('div', { class: 'hm-lijst' }, ...uit.slice(0, MAX)), kn(_t('En nog {0} meldingen', over), () => X.goPage('inbox'), 'linkish hm-meer')] : uit.length ? [h('div', { class: 'hm-lijst' }, ...uit)] : [];
  }

  /* ---------- blok: vandaag nog ---------- */
  function nog() {
    const o = X.streakr(), d = VD.d, uit = [], red = o.streaks.filter((s) => s.gevaar && !s.ik).sort((a, b) => b.n - a.n);
    const uur = o.uur < 1 ? _t('nog {0} min', Math.max(1, Math.round(o.uur * 60))) : _t('nog {0} uur', Math.floor(o.uur));
    for (const s of red.slice(0, 4)) uit.push(rij({ av: kaalP(s.uid), n: naam(s.uid), sub: h('small', {}, _t('Red je streak'), ' · ', h('span', { class: o.uur <= 5 ? 'hm-uur rood' : '', text: uur })), go: s.stuur, r: [vlam(o, s.n)] }));
    for (const e of d?.events || []) if ((e.end || e.start + 72e5) > Date.now()) uit.push(rij({ av: X.srvAvatar(e.sid, 40), n: e.title, t: (e.start <= Date.now() ? _t('Nu bezig') : (new Date(e.start).toDateString() === new Date().toDateString() ? '' : _t('Morgen') + ' ') + X.tijd(new Date(e.start))) + ' · ' + e.server + (e.me ? ' · ' + _t('je gaat') : ''), go: () => X.goEvent(e.sid, e.id) }));
    for (const g of d?.giveaways || []) if (g.end > Date.now()) uit.push(rij({ av: teg(I.gift), n: g.name, t: _t('Giveaway') + ' · ' + inU(g.end), go: () => X.goSparks('giveaways'), r: [kn(_t('Meedoen'), () => X.goSparks('giveaways'))] }));
    for (const q of d?.quests || []) uit.push(rij({ av: teg(I.quests), n: X.vert(q.title), sub: h('span', { class: 'hm-qb' }, h('i', { style: `--v:${Math.min(1, q.progress / q.target).toFixed(3)}` }), h('small', { text: X.questTel(q) + (q.ends ? ' · ' + inU(q.ends) : '') })), go: () => X.goSparks('quests'), r: [h('span', { class: 'hm-sk' }, h('span', { html: I.diamond }), X.nl(q.reward))] }));
    return uit.length ? [h('div', { class: 'hm-lijst' }, ...uit)] : [leeg(VD.klaar ? _t('Je bent helemaal bij. Er loopt vandaag niets meer af.') : _t('Laden…'))];
  }

  /* ---------- blok: bij je vrienden ---------- */
  function bij() {
    const alle = X.vrienden(), uit = [], l = alle.filter((v) => v.online).map((v) => ({ ...v, g: X.games.nowOf(v.uid), a: X.luistert(v.uid) })).sort((a, b) => (b.g ? 2 : b.a ? 1 : 0) - (a.g ? 2 : a.a ? 1 : 0) || a.naam.localeCompare(b.naam));
    const o = X.streakr(), bd = (VD.d?.badges || []).map((b) => ({ ...b, b: X.badge(b.badge) })).filter((b) => b.b && alle.some((v) => v.uid === b.uid)).slice(0, 4);
    if (o.verhalen) uit.push(o.verhalen);
    if (l.length) uit.push(h('div', { class: 'hm-lijst' }, ...l.slice(0, 12).map((v) => {
      const mee = v.a ? X.mee(v.uid) : null, sub = v.g ? h('small', {}, _t('speelt {0}', v.g.n), ...(v.g.s ? [' · ', X.games.clock(v.g.s)] : [])) : null, t = v.a ? '♪ ' + v.a.t + (v.a.a ? ' – ' + v.a.a : '') : X.status(v.uid);
      return rij({ av: mens(v.uid), n: v.naam, t, sub, go: () => X.openProfile(v.uid), r: [v.g ? X.games.icon(v.g.n, 'hm-gi klein') : null, mee, h('button', { class: 'icon-btn', type: 'button', html: I.comment, title: _t('Bericht'), 'aria-label': _t('Bericht aan {0}', v.naam), onclick: () => X.goDm(v.fid) })].filter(Boolean) });
    })));
    if (bd.length) uit.push(h('div', { class: 'hm-deel' }, kop(_t('Nieuwe badges')), ...bd.map((b) => rij({ av: kaalP(b.uid), n: naam(b.uid), t: _t('kreeg {0}', b.b.naam), go: () => X.openProfile(b.uid), r: [h('time', { class: 'hm-uur', text: wanneer(b.at) }), h('span', { class: 'hm-bi klein', style: `--c:${b.b.kleur}`, title: b.b.naam, ...(b.b.html ? { html: b.b.html } : { text: b.b.teken }) })] }))));
    if (!l.length) uit.push(leeg(alle.length ? _t('Er is nu niemand online.') : _t('Je hebt nog geen vrienden.'), alle.length ? null : kn(_t('Vriend toevoegen'), () => X.setTab('friends'))));
    return uit;
  }

  /* ---------- blok: jouw week (de laatste 7 dagen, met de 7 dagen daarvoor eronder) ---------- */
  function week() {
    const w = VD.d?.week, o = X.streakr(), best = o.streaks.slice().sort((a, b) => b.n - a.n)[0], uit = [];
    if (!VD.klaar) return [leeg(_t('Laden…'))]; if (!w && !best) return [];
    const maat = (naam_, ic, [nu_, was], f, go) => { const top = Math.max(nu_, was, 1), staaf = (v, cls) => h('i', { class: cls, style: `--v:${Math.max(v ? .02 : 0, v / top).toFixed(3)}` });
      return h('button', { class: 'hm-wk', type: 'button', onclick: go }, h('span', { class: 'hm-wt' }, h('span', { html: ic }), naam_), h('b', { text: f(nu_) }), h('span', { class: 'hm-wb', 'aria-hidden': 'true' }, staaf(nu_, 'nu'), staaf(was, 'was')), h('small', { text: was ? _t('vorige week {0}', f(was)) : _t('vorige week niets') })); };
    const iets = (a) => a && a[0] + a[1] > 0;
    if (w && iets(w.games)) uit.push(maat(_t('Gespeeld'), I.game, w.games, duur, () => pagina('games')));
    if (w && iets(w.muziek)) uit.push(maat(_t('Muziek geluisterd'), I.music, w.muziek, duur, X.muziek));
    if (w && iets(w.sparks) && X.sparks('quests')) uit.push(maat(_t('Sparks verdiend'), I.diamond, w.sparks, X.nl, () => X.goSparks('quests')));
    const top = [w?.top ? h('button', { class: 'hm-wk half', type: 'button', onclick: X.muziek }, h('span', { class: 'hm-wt' }, _t('Meest geluisterd')), h('b', { text: w.top.t, 'data-user-text': '' }), h('small', { text: [w.top.a, w.top.n === 1 ? _t('1 keer') : _t('{0} keer', w.top.n)].filter(Boolean).join(' · ') })) : null,
      best ? h('button', { class: 'hm-wk half', type: 'button', onclick: () => X.goDm(best.fid) }, h('span', { class: 'hm-wt' }, _t('Beste streak')), h('b', {}, vlam(o, best.n)), h('small', { text: _t('met {0}', naam(best.uid)) })) : null].filter(Boolean);
    if (top.length) uit.push(h('div', { class: 'hm-w2' }, ...top));
    if (!uit.some((x) => x.matches('.hm-wk'))) uit.push(h('p', { class: 'hm-stil', text: _t('Speel, luister of doe een quest, dan zie je hier hoe je week was.') }));
    return uit;
  }

  /* ---------- blok: Streakr (standaard uit) ---------- */
  function streakr() {
    const o = X.streakr(), uit = [], nieuw = o.nieuw, gevaar = o.streaks.filter((s) => s.gevaar).sort((a, b) => b.n - a.n), best = o.streaks.slice().sort((a, b) => b.n - a.n).slice(0, 6);
    if (nieuw.length) uit.push(h('div', { class: 'hm-deel' }, kop(_t('Nieuwe Streakrs'), h('span', { class: 'hm-n', text: String(nieuw.length) })), ...nieuw.slice(0, 3).map((s) => rij({ av: kaalP(s.uid), n: naam(s.uid), t: s.n > 1 ? _t('{0} nieuwe Streakrs', s.n) : _t('Nieuwe Streakr'), nieuw: true, go: s.open, r: [kn(_t('Open'), s.open, 'glow sm')] }))));
    if (gevaar.length) uit.push(h('div', { class: 'hm-deel' }, kop(_t('Loopt vandaag af'), h('span', { class: 'hm-uur' + (o.uur <= 5 ? ' rood' : ''), text: o.uur < 1 ? _t('nog {0} min', Math.max(1, Math.round(o.uur * 60))) : _t('nog {0} uur', Math.floor(o.uur)) })),
      ...gevaar.slice(0, 3).map((s) => rij({ av: kaalP(s.uid), n: naam(s.uid), t: s.ik ? _t('Wacht op een Streakr terug') : _t('Stuur vandaag nog een Streakr'), go: s.stuur, r: [vlam(o, s.n), s.ik ? null : h('button', { class: 'icon-btn', type: 'button', html: IC.cam, title: _t('Streakr sturen'), 'aria-label': _t('Streakr sturen naar {0}', naam(s.uid)), onclick: s.stuur })] }))));
    if (best.length) uit.push(h('div', { class: 'hm-deel' }, kop(_t('Beste streaks')), h('div', { class: 'hm-best' }, ...best.map((s) => h('button', { type: 'button', class: 'hm-bst', title: _t('{0} dagen met {1}', s.n, naam(s.uid)), onclick: () => X.goDm(s.fid) }, X.avatar(s.uid, naam(s.uid), 44, true, true), h('b', { text: naam(s.uid), 'data-user-text': '' }), vlam(o, s.n))))));
    if (!best.length && !nieuw.length) uit.push(leeg(_t('Stuur elke dag allebei een Streakr en je streak groeit.'), kn(_t('Streakr sturen'), X.camera)));
    return uit;
  }
  const vlam = (o, n) => h('span', { class: 'hm-vl' }, h('img', { src: o.vlam, alt: '' }), String(n));

  /* ---------- blok: abonnement ---------- */
  let PL = { at: 0 };
  async function haalPlan() {
    if (PL.bezig || Date.now() - PL.at < 300000) return; PL.bezig = true; const uid = S.me.uid;
    const [p, a] = await Promise.all([X.planInfo().catch(() => null), X.aiInfo().catch(() => null)]); if (S.me?.uid !== uid) return; PL = { at: Date.now(), p, a }; soon();
  }
  function plan() {
    const t = X.tier(), m = PL.p?.mine && PL.p.mine.status !== 'ended' && PL.p.mine.tier === t.id ? PL.p.mine : null, vh = X.verhaalOver(), tegel = (n, l) => h('div', { class: 'hm-tg' }, h('b', { text: String(n) }), h('small', { text: l })), g = [];
    const sub = t.id === 'free' ? _t('Je gebruikt het gratis Infinitum.') : !m ? _t('Je abonnement is actief.') : (m.status === 'trial' ? _t('Proefperiode tot {0}.', X.datum(m.until)) : _t('Tot {0}.', X.datum(m.until))) + ' ' + (m.auto || m.keep ? _t('Verlengt vanzelf.') : _t('Stopt daarna vanzelf.'));
    if (PL.p && Number.isFinite(PL.p.balance)) g.push(tegel(X.nl(PL.p.balance), _t('Sparks')));
    if (PL.a?.on && PL.a.free > 0) g.push(tegel(PL.a.free, _t('AI-beurten vandaag'))); else if (PL.a?.on && PL.a.left >= 0) g.push(tegel(PL.a.left, _t('AI-beurten vandaag')));
    if (vh.max) g.push(tegel(`${vh.left} / ${vh.max}`, _t('verhalen over')));
    const her = X.streakr().herstel; if (her || t.id !== 'free') g.push(tegel(her, _t('streakherstel')));
    return [h('div', { class: 'hm-pn' }, h('img', { src: t.icon, alt: '' }), h('span', { class: 'item-text' }, h('b', { text: t.naam }), h('small', { text: sub })), t.id === 'prime' ? null : kn(t.id === 'free' ? _t('Bekijk Plus') : _t('Bekijk Prime'), X.plannen, 'glow sm')),
      g.length ? h('div', { class: 'hm-tgs' }, ...g) : null,
      t.id === 'free' ? h('p', { class: 'hm-stil', text: _t('Met Plus krijg je onder andere: {0}.', X.plusExtra().join(', ')) }) : null].filter(Boolean);
  }

  /* ---------- games ---------- */
  let GM = { at: 0, d: null };
  async function haalGames(nu_) { if (GM.bezig || Date.now() - GM.at < (nu_ ? 20000 : 300000)) return; GM.bezig = true; const uid = S.me.uid; let d = null; try { d = await api('games'); } catch { /* laat staan */ } if (S.me?.uid !== uid) return; GM = { at: Date.now(), d: d || GM.d, fout: !d }; if (d) { X.loadProfiles([...new Set([...d.rang.map((r) => r.uid), ...d.games.flatMap((g) => g.wie.map((w) => w.uid))])].filter((u) => u !== uid)); } soon(); if (hier() && blad() === 'games') teken(true); }
  const speeltNu = () => X.vrienden().map((v) => ({ ...v, g: X.games.nowOf(v.uid) })).filter((v) => v.g);
  const nuRij = (v) => rij({ av: X.games.icon(v.g.n, 'hm-gi'), n: v.g.n, sub: h('small', {}, h('span', { text: v.naam, 'data-user-text': '' }), ' · ', v.g.s ? X.games.clock(v.g.s) : _t('speelt nu')), go: () => X.openProfile(v.uid), r: [X.avatar(v.uid, v.naam, 30, true, true)] });
  const stapel = (g) => h('span', { class: 'hm-st' }, ...g.wie.slice(0, 3).map((w) => X.avatar(w.uid, naam(w.uid), 28, true, true)), g.n_wie > 3 ? h('small', { text: '+' + (g.n_wie - 3) }) : null);
  const gRij = (g) => rij({ av: X.games.icon(g.n, 'hm-gi'), n: g.n, t: (g.n_wie === 1 ? naam(g.wie[0].uid) : _t('{0} vrienden', g.n_wie)) + ' · ' + duur(g.ms), go: () => pagina('games'), r: [stapel(g)] });
  function spelen() {
    const nu_ = speeltNu(), bezet = new Set(nu_.map((v) => v.g.n)), l = (GM.d?.games || []).filter((g) => !bezet.has(g.n));
    if (!nu_.length && !l.length) return [leeg(GM.d || GM.fout ? _t('Je vrienden speelden deze week nog niets.') : _t('Laden…'))];
    // één rij van drie plaatjes: eerst wat er nu gespeeld wordt, daarna het meest gespeelde van deze week
    const nuG = [...nu_.reduce((m, v) => m.set(v.g.n, [...(m.get(v.g.n) || []), v]), new Map())].map(([n, wie]) => ({ n, wie, nu: true })), alles = [...nuG, ...l].slice(0, 3);
    return [h('div', { class: 'hm-top3' }, ...alles.map((g) => { const een_ = g.wie.length === 1 && (g.n_wie || 1) === 1, w = een_ ? naam(g.wie[0].uid) : _t('{0} vrienden', g.n_wie || g.wie.length);
      return h('button', { type: 'button', class: 'hm-sp' + (g.nu ? ' nu' : ''), title: g.n, onclick: () => (g.nu && een_ ? X.openProfile(g.wie[0].uid) : pagina('games')) }, X.games.icon(g.n, 'hm-gb'), h('b', { text: g.n }), h('small', {}, g.nu ? h('i', {}) : null, g.nu ? _t('{0} speelt nu', w) : _t('{0}, deze week', w))); }))];
  }
  function gamesPag() {
    const me = S.me.uid, d = X.games.data(me), rang = GM.d?.rang || [], max = rang[0]?.ms || 1, ik = X.games.nowOf(me), vak = (t, ...k) => h('section', { class: 'hm-b' }, h('div', { class: 'hm-h' }, h('h3', { text: t })), h('div', { class: 'hm-in' }, ...k.filter(Boolean))), nu_ = speeltNu();
    const staaf = (g, top) => h('div', { class: 'hm-sf' }, X.games.icon(g.n, 'hm-gi'), h('span', { class: 'hm-sft' }, h('span', {}, h('b', { text: g.n }), h('small', { text: duur(g.ms) })), h('i', { style: `--v:${Math.max(.02, g.ms / top).toFixed(3)}` })));
    return [vak(_t('Jouw speeltijd'), ik ? h('p', { class: 'hm-stil' }, _t('Nu: {0}', ik.n), ' · ', ik.s ? X.games.clock(ik.s) : '') : null,
      d?.total?.length ? h('div', { class: 'hm-tgs' }, h('div', { class: 'hm-tg' }, h('b', { text: duur(d.monthMs) }), h('small', { text: _t('deze maand') })), h('div', { class: 'hm-tg' }, h('b', { text: duur(d.totalMs) }), h('small', { text: _t('in totaal') })), h('div', { class: 'hm-tg' }, h('b', { text: String(d.games) }), h('small', { text: d.games === 1 ? _t('game') : _t('games') }))) : null,
      ...(d?.total?.length ? d.total.slice(0, 12).map((g) => staaf(g, d.total[0].ms)) : [leeg(_t('Speel een game terwijl de desktop-app van Infinitum (Windows of Mac) open staat, dan zie je hier hoe lang je speelt.'))])),
      h('div', { class: 'hm-gk' }, vak(_t('Vrienden spelen nu'), ...(nu_.length ? nu_.map(nuRij) : [h('p', { class: 'hm-stil', text: _t('Op dit moment speelt niemand.') })])), vak(_t('Gespeeld deze week'), ...(GM.d?.games.length ? GM.d.games.map(gRij) : [h('p', { class: 'hm-stil', text: GM.d || GM.fout ? _t('Je vrienden speelden deze week nog niets.') : _t('Laden…') })]))),
      vak(_t('Ranglijst van deze week'), ...(rang.length ? rang.map((r, i) => h('button', { class: 'hm-rg' + (r.uid === me ? ' ik' : ''), type: 'button', onclick: () => X.openProfile(r.uid) }, h('i', { class: 'hm-pl p' + (i + 1), text: String(i + 1) }), X.avatar(r.uid, naam(r.uid), 38, true, true), h('span', { class: 'hm-sft' }, h('span', {}, h('b', { text: naam(r.uid), 'data-user-text': '' }), h('small', { text: duur(r.ms) })), h('i', { style: `--v:${Math.max(.02, r.ms / max).toFixed(3)}` }), h('small', { class: 'hm-rt', text: _t('Vooral {0}', r.top.n) })))) : [h('p', { class: 'hm-stil', text: GM.d || GM.fout ? _t('Er is deze week nog niet gespeeld. De ranglijst begint elke maandag opnieuw.') : _t('Laden…') })]))];
  }

  /* ---------- blok: kaart ---------- */
  let kaart = null;
  function kaartBlok(box) {   // anders dan de rest: de kaart zelf blijft staan, alleen de mensen erop veranderen
    const m = X.kaart(), hoe = L().k === 'lijst' ? 'lijst' : 'kaart', zet = (...k) => { const n = h('div', {}, ...k), s = n.innerHTML; if (box._s !== s) { box._s = s; box.replaceChildren(...n.childNodes); } };
    const open = kn(_t('Open de kaart'), () => X.setTab('map'));
    if (!m.klaar) return zet(leeg(m.err || _t('Laden…')));
    if (!m.aan) return zet(leeg(_t('Zet Kaart aan en je ziet hier waar je vrienden zijn.'), open));
    const ps = m.punten;
    if (hoe === 'lijst' || !ps.length) {
      return zet(...(ps.length ? [h('div', { class: 'hm-lijst' }, ...ps.map((p) => rij({ av: mens(p.id), n: p.me ? _t('Jij') : p.who, t: [p.plek, p.xt, X.geleden(p.ts)].filter(Boolean).join(' · '), go: () => X.kaartNaar(p.me ? '' : p.id) })))] : [leeg(m.err || (m.geladen ? _t('Op dit moment deelt niemand een plek met je.') : _t('Laden…')), open)]));
    }
    if (!kaart) kaart = { gm: X.slippy(), sig: '' };
    if (kaart.gm.el.parentElement !== box) { box._s = ''; box.replaceChildren(kaart.gm.el); kaart.sig = ''; }
    kaart.gm.setMarkers(ps.map((p) => ({ ...p, el: X.pin(p.id, p.who || p.name, 34) })), '', (id) => { if (id) X.kaartNaar(id === S.me.uid ? '' : id); });
    const sig = ps.map((p) => p.id).sort().join(); if (kaart.sig !== sig) { kaart.sig = sig; requestAnimationFrame(() => kaart?.gm.fit(ps)); }
  }

  /* ---------- de pagina met blokken ---------- */
  const DEF = {
    gemist: { t: () => _t('Gemist'), maak: gemist }, nog: { t: () => _t('Vandaag nog'), maak: nog }, week: { t: () => _t('Jouw week'), maak: week, extra: () => _t('laatste 7 dagen') },
    bij: { t: () => _t('Bij je vrienden'), go: () => X.setTab('friends'), maak: bij, extra: () => { const n = X.vrienden().filter((v) => v.online).length; return n ? _t('{0} online', n) : ''; } },
    spelen: { t: () => _t('Dit spelen je vrienden'), go: () => pagina('games'), maak: spelen, mag: () => X.games.on() }, streakr: { t: () => _t('Streakr'), go: () => X.setTab('streakr'), maak: streakr }, kaart: { t: () => _t('Kaart'), go: () => X.setTab('map'), mag: () => X.kaartMag() }, plan: { t: () => _t('Abonnement'), go: () => X.plannen(), maak: plan }
  };
  const kan = (id) => DEF[id] && DEF[id].mag?.() !== false, zicht = (id) => (UIT.includes(id) ? (L().bh || []).includes('aan_' + id) : !(L().bh || []).includes(id)), toon = (id) => kan(id) && zicht(id);
  const zetZicht = (id, aan) => { const l = L(); l.bh = (l.bh || []).filter((x) => x !== id && x !== 'aan_' + id); if (UIT.includes(id) ? aan : !aan) l.bh.push(UIT.includes(id) ? 'aan_' + id : id); };
  function kolommen() {   // computer: drie kolommen; een blok dat nog niet in je indeling staat komt op zijn gewone plek
    const uit = [[], [], []]; let k = 0; const l = L().b || PC;
    for (const x of l) { if (/^_[123]$/.test(x)) k = +x[1] - 1; else if (BLOK.includes(x)) uit[k].push(x); }
    for (const x of BLOK) if (!uit.flat().includes(x)) uit[PC.slice(0, PC.indexOf(x)).filter((y) => y[0] === '_').length - 1].push(x);
    return uit;
  }
  const telV = () => { const l = (L().bm || TEL).filter((x) => BLOK.includes(x)); return [...l, ...TEL.filter((x) => !l.includes(x))]; };
  let box = null, breed = null;
  function blok(id) {
    const d = DEF[id], in_ = h('div', { class: 'hm-in' }), titel = d.go ? h('button', { class: 'hm-tt', type: 'button', onclick: () => { if (Date.now() - versleept > 250) d.go(); } }, h('h3', { text: d.t() }), h('span', { html: I.next })) : h('h3', { text: d.t() });
    const hoofd = h('div', { class: 'hm-h', title: _t('Sleep om te verplaatsen'), onpointerdown: (e) => { if (e.target.closest('.hm-wis')) return; sleep(e, el, { rij: '.hm-b', vakken: () => [...box.querySelectorAll('.hm-k')], rol: () => box, klaar: bewaarBlokken }); } }, titel, h('small', { class: 'hm-ex' }),
      id === 'kaart' ? h('div', { class: 'hm-wis', role: 'group', 'aria-label': _t('Kaart of lijst') }, ...[['kaart', _t('Kaart')], ['lijst', _t('Lijst')]].map(([k, t]) => h('button', { type: 'button', 'data-k': k, text: t, onclick: () => { L().k = k; bewaar(false); verf('kaart'); } }))) : null);
    const el = h('section', { class: 'hm-b hm-' + id, 'data-b': id, 'aria-label': d.t() }, hoofd, in_);
    hoofd.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (e.pointerType === 'touch') return; X.openCtx(e.clientX, e.clientY, [{ icon: I.eye, label: _t('Blok verbergen'), run: () => { zetZicht(id, false); bewaar(); toast(_t('Verborgen. Terugzetten kan bij Tabbalk aanpassen.')); } }, { icon: IC.schuif, label: _t('Aanpassen'), run: () => pagina('bar') }]); });
    return el;
  }
  function bewaarBlokken() {
    const l = L(), ks = [...box.querySelectorAll('.hm-k')].map((k) => [...k.querySelectorAll(':scope > .hm-b')].map((b) => b.dataset.b));
    if (box.classList.contains('hm-een')) { const weg = telV().filter((x) => !ks[0].includes(x)); l.bm = [...ks[0], ...weg]; }
    else { const oud = kolommen(); l.b = ks.flatMap((k, i) => ['_' + (i + 1), ...k, ...oud[i].filter((x) => !ks.flat().includes(x))]); }
    bewaar(false); smal();
  }
  function ikVerf() { const e = hier() && box?.querySelector('.hm-ik'), n = S.profile?.username || ''; if (!e || (e._n === n && n)) return; e._n = n; e.children[0].replaceChildren(X.dotted(S.me.uid, n, 42)); e.children[1].textContent = n; }
  function smal() { box?.querySelectorAll('.hm-k').forEach((k) => k.classList.toggle('leeg', ![...k.children].some((b) => !b.hidden))); const n = box ? box.querySelectorAll('.hm-k:not(.leeg)').length : 0; box?.style.setProperty('--kn', n || 1); }
  function verf(id) {
    const el = box?.querySelector(`.hm-b[data-b="${id}"]`); if (!el) return; const in_ = el.querySelector('.hm-in'), d = DEF[id];
    if (d.extra) { const t = d.extra(), s = el.querySelector('.hm-ex'); if (s.textContent !== t) s.textContent = t; }
    if (id === 'kaart') { const hoe = L().k === 'lijst' ? 'lijst' : 'kaart'; el.querySelectorAll('.hm-wis button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === hoe))); kaartBlok(in_); return; }
    const n = h('div', {}, ...d.maak()), s = n.innerHTML; if (in_._s === s) return; const weg = !n.childNodes.length; if (el.hidden !== weg) { el.hidden = weg; smal(); }   // niets gemist: het blok is er even niet
     in_._s = s;
    const plek = [...in_.querySelectorAll('.hm-lijst, .vh-rij, .hm-best')].map((x) => [x.scrollTop, x.scrollLeft]), top = in_.scrollTop; in_.replaceChildren(...n.childNodes); in_.scrollTop = top; [...in_.querySelectorAll('.hm-lijst, .vh-rij, .hm-best')].forEach((x, i) => { if (plek[i]) { x.scrollTop = plek[i][0]; x.scrollLeft = plek[i][1]; } });
  }
  function verfAlles() { if (hier() && blad() === 'home' && !document.documentElement.classList.contains('hm-sleept')) for (const id of BLOK) verf(id); }
  let straks = 0;
  function soon() { if (straks || !hier() || blad() === 'bar' || document.hidden) return; straks = setTimeout(() => { straks = 0; if (!hier()) return; if (blad() === 'home') { verfAlles(); } else if (blad() === 'games') teken(true); }, 250); }
  let klok = 0;
  function ververs(eerst) { if (!hier() || document.hidden) return; if (Date.now() - st.at > 600000) haal(); if (blad() === 'games') { haalGames(); return; } if (blad() !== 'home') return; verfAlles(); haalVandaag(eerst); if (toon('plan')) haalPlan(); if (toon('spelen')) haalGames(); if (toon('kaart')) X.kaartLaad(); }

  function teken(stil) {
    const main = $('#main'), p = blad(), een = tel(); breed = een;
    if (!klok) klok = setInterval(() => ververs(), 30000);
    if (stil && p === 'games' && box?.isConnected && box.dataset.p === 'games') { const n = h('div', {}, ...gamesPag()), g = box.querySelector('.hm-gp'); if (g._s !== n.innerHTML) { g._s = n.innerHTML; g.replaceChildren(...n.childNodes); } return; }
    const top = stil && box?.isConnected && box.dataset.p === p ? box.scrollTop : 0;
    const kopje = (t, sub) => h('div', { class: 'hm-top' }, h('button', { class: 'icon-btn', type: 'button', html: I.back, title: _t('Terug'), 'aria-label': _t('Terug naar Vandaag'), onclick: huis }), h('div', {}, h('h2', { text: t }), sub ? h('p', { class: 'sub', text: sub }) : null));
    if (p === 'badges') { box = h('div', { class: 'hm hm-pag', 'data-p': p }, ...badgesPag(kopje)); }
    else if (p === 'games') { X.games.load(S.me.uid).then(() => { if (hier() && blad() === 'games') teken(true); }); haalGames(true); const g = h('div', { class: 'hm-gp' }, ...gamesPag()); box = h('div', { class: 'hm hm-pag', 'data-p': p }, kopje(_t('Games'), _t('Wat jij en je vrienden spelen. Je vrienden kiezen zelf of je hun speeltijd ziet.')), g); }
    else if (p === 'bar') box = h('div', { class: 'hm hm-pag', 'data-p': p }, ...aanpas(kopje));
    else {
      const ks = een ? [telV()] : kolommen(); if (kaart) kaart.gm.el.remove();
      box = h('div', { class: 'hm ' + (een ? 'hm-een' : 'hm-pc'), 'data-p': p },
        een ? h('div', { class: 'hm-ik' }, h('span'), h('b', { 'data-user-text': '' }), h('button', { class: 'icon-btn', type: 'button', html: I.gear, title: _t('Instellingen'), 'aria-label': _t('Instellingen'), onclick: () => X.goPage('settings') })) : null,
        een ? h('div', { class: 'hm-snel' }, ...mijnK().map((k) => h('button', { type: 'button', onclick: k.go }, h('span', { html: k.ic }), kort(k))), h('button', { type: 'button', class: 'stil', onclick: () => pagina('bar') }, h('span', { html: IC.schuif }), _t('Aanpassen'))) : null,
        ...ks.map((k) => h('div', { class: 'hm-k' }, ...k.filter(toon).map(blok))));
      ikVerf(); smal(); if (!box.querySelector('.hm-b')) box.append(leeg(_t('Je hebt alle blokken verborgen.'), kn(_t('Aanpassen'), () => pagina('bar'))));
    }
    main.replaceChildren(box); box.scrollTop = top;
    if (p === 'home') { verfAlles(); const uid = S.me.uid; haalVandaag(true); setTimeout(() => { if (S.me?.uid === uid) ververs(true); }, 700); }   // de rest pas als de pagina staat
  }
  addEventListener('resize', () => { if (hier() && breed !== null && breed !== tel()) { X.renderTabs(); X.renderSidebar(); teken(true); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ververs(); });

  /* ---------- alle badges ---------- */
  function badgesPag(kopje) {
    const l = X.badges(), heb = l.filter((b) => b.heb), rest = l.filter((b) => !b.heb);
    const kaartje = (b) => h('div', { class: 'hm-bd' + (b.heb ? '' : ' nog') + (b.geheim ? ' geheim' : ''), style: `--c:${b.kleur}` }, h('span', { class: 'hm-bi', ...(b.html ? { html: b.html } : { text: b.teken }) }), h('span', { class: 'hm-bt' }, h('b', { text: b.naam }), h('small', { text: b.uitleg })), b.heb ? h('span', { class: 'hm-ok', html: I.check, title: _t('Deze heb je') }) : b.go ? kn(b.knop, b.go) : null);
    const deel = (t, k) => (k.length ? [h('h3', { class: 'hm-dk', text: `${t} (${k.length})` }), h('div', { class: 'hm-bds' }, ...k.map(kaartje))] : []);
    return [kopje(_t('Alle badges'), _t('Je hebt {0} van de {1}. Een badge met een vraagteken is geheim tot je hem hebt.', heb.length, l.length)), ...deel(_t('Deze heb je'), heb), ...deel(_t('Nog te halen'), rest)];
  }

  /* ---------- aanpassen ---------- */
  function aanpas(kopje) {
    const l = L(), ks = alleK(), tl = volgorde(l).filter((id) => (STD.includes(id) ? X.tabMag(id) : ks.some((k) => k.id === id)));
    const wissel = (aan, go, label) => { const c = h('input', { type: 'checkbox', 'aria-label': label }); c.checked = aan; c.addEventListener('change', () => go(c.checked)); return h('label', { class: 'tog hm-tog' }, c, h('i')); };
    const tog = (t, d, aan, go) => { const c = h('input', { type: 'checkbox' }); c.checked = aan; c.addEventListener('change', () => go(c.checked)); return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: t }), d ? h('small', { text: d }) : null), c, h('i')); };
    const lijst = h('div', { class: 'hm-tl' }), zetV = (v) => { l.t = v; };
    const wasT = () => { if (!l.t) l.t = STD.slice(); };
    const klaar = () => { zetV([...lijst.querySelectorAll('.hm-ti')].map((r) => r.dataset.id)); bewaar(false); };
    const stap = (id, d) => { const r = lijst.querySelector(`[data-id="${id}"]`), n = d < 0 ? r.previousElementSibling : r.nextElementSibling; if (!n || !n.dataset.id) return; d < 0 ? n.before(r) : n.after(r); klaar(); r.querySelector('.hm-gr').focus(); };
    lijst.append(
      ...tl.map((id) => { const std = STD.includes(id), k = ks.find((x) => x.id === id), b = std ? $(`#tabs [data-tab="${id}"]`) : null, t = std ? b.querySelector('.tab-t').textContent : k.t, uit = (l.h || []).includes(id);
        const r = h('div', { class: 'hm-ti' + (uit ? ' uit' : ''), 'data-id': id }, h('button', { class: 'hm-gr', type: 'button', html: IC.greep, title: _t('Slepen of pijltjes omhoog en omlaag'), 'aria-label': _t('{0} verplaatsen', t), onkeydown: (e) => { const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (d) { e.preventDefault(); stap(id, d); } }, onpointerdown: (e) => sleep(e, r, { rij: '.hm-ti:not(.vast)', vakken: () => [lijst], rol: () => box, direct: true, klaar }) }),
          h('span', { class: 'hm-tii', html: std ? b.querySelector('.tab-ic').innerHTML : k.ic }), h('b', { text: t }), std ? wissel(!uit, (aan) => { l.h = (l.h || []).filter((x) => x !== id); if (!aan) l.h.push(id); r.classList.toggle('uit', !aan); bewaar(false); }, _t('{0} tonen', t)) : h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Uit de tabbalk halen'), 'aria-label': _t('{0} uit de tabbalk halen', t), onclick: () => { zetV(l.t.filter((x) => x !== id)); bewaar(); } }));
        return r; }),
      h('div', { class: 'hm-ti vast' }, h('span', { class: 'hm-gr', html: IC.over }), h('b', { text: _t('Vandaag') }), h('small', { text: _t('staat altijd achteraan') })));
    const kopjes = h('div', { class: 'hm-kl' }, ...ks.map((k) => { const s = l.s || S_STD, z = s.includes(k.id), b = (l.t || []).includes(k.id), pil = (t, aan, go, lb) => h('button', { type: 'button', class: 'hm-pil', 'aria-pressed': String(aan), 'aria-label': lb, text: t, onclick: go });
      return h('div', { class: 'hm-ko' }, h('span', { class: 'hm-tii', html: k.ic }), h('span', { class: 'item-text' }, h('b', { text: k.t }), h('small', { text: k.d })), pil(tel() ? _t('Rij') : _t('Zijbalk'), z, () => { l.s = z ? s.filter((x) => x !== k.id) : [...s, k.id]; bewaar(); }, _t('{0} bij je snelkoppelingen', k.t)), pil(_t('Bovenaan'), b, () => { wasT(); zetV(b ? l.t.filter((x) => x !== k.id) : [...volgorde(l), k.id]); bewaar(); }, _t('{0} in de tabbalk', k.t))); }));
    const vak = (t, d, ...k) => h('section', { class: 'hm-b' }, h('div', { class: 'hm-h' }, h('h3', { text: t })), h('div', { class: 'hm-in' }, d ? h('p', { class: 'hm-stil', text: d }) : null, ...k));
    return [kopje(_t('Tabbalk aanpassen'), _t('Alleen voor jou. Het staat in je account, dus op al je apparaten.')),
      h('div', { class: 'hm-ap' },
        h('div', {}, vak(_t('Tabbalk'), _t('Sleep ze in jouw volgorde en zet uit wat je niet gebruikt.'), lijst, tog(_t('Alleen iconen'), _t('Geen tekst in de tabbalk'), !!l.ic, (a) => { a ? l.ic = true : delete l.ic; bewaar(false); })),
          vak(_t('Blokken op Vandaag'), tel() ? _t('Verplaatsen: houd op Vandaag de titel van een blok even vast en sleep.') : _t('Verplaatsen: sleep op Vandaag een blok aan zijn titel.'), ...(tel() ? telV() : kolommen().flat()).filter(kan).map((id) => tog(DEF[id].t(), id === 'gemist' ? _t('Alleen te zien als je iets gemist hebt') : '', zicht(id), (a) => { zetZicht(id, a); bewaar(false); })))),
        h('div', {}, vak(_t('Meer kopjes'), tel() ? _t('Kies wat er in de rij bovenaan Vandaag staat, en wat ook in de tabbalk.') : _t('Kies wat er links op Vandaag staat, en wat ook bovenaan in de tabbalk.'), kopjes),
          vak(_t('Apparaten'), '', tog(_t('Telefoon en computer apart'), _t('Dan heeft je telefoon een eigen indeling. Uit = overal hetzelfde.'), !!st.prefs.tel, (a) => { if (a) st.prefs.tel = JSON.parse(JSON.stringify(st.prefs.alle)); else delete st.prefs.tel; bewaar(); }),
            kn(_t('Alles terug naar standaard'), () => { if (!confirm(_t('Je tabbalk, snelkoppelingen en blokken teruggaan naar hoe het begon?'))) return; const p = st.prefs; if (tel() && p.tel) p.tel = {}; else p.alle = {}; bewaar(); }))))];
  }

  /* ---------- Admin -> Tabblad Vandaag (alleen Nederlands, net als de rest van Admin) ---------- */
  function buildAdmin() {
    const el = h('div', { class: 'adm-card hm-adm' }), zoek = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op naam…', autocomplete: 'off', 'aria-label': 'Iemand zoeken' }), hits = h('div', { class: 'hm-ah' }), wie = h('div', { class: 'hm-aw' }), seg = h('div', { class: 'seg hm-seg', role: 'radiogroup', 'aria-label': 'Wie ziet Vandaag?' }), uitleg = h('p', { class: 'hint' }), test = h('div', { class: 'hm-at' }, h('b', { text: 'Gekozen mensen' }), wie, zoek, hits); let druk = false;
    const ST = [['off', 'Uit', 'Niemand ziet Vandaag, ook jij niet.'], ['mods', 'Admins en moderators', 'Alleen admins en moderators zien Vandaag. In Infinitum hebben die dezelfde rechten, dus ze horen bij elkaar.'], ['test', 'Ook gekozen mensen', 'Admins, moderators en de mensen hieronder zien Vandaag.'], ['all', 'Iedereen', 'Iedereen ziet Vandaag.']];
    const zet = async (mode, testers) => { if (druk) return; druk = true; verf_(); try { const r = await api('config', { mode, ...(testers ? { testers } : {}) }); st.mode = r.mode; st.testers = r.testers || []; toast('Opgeslagen.'); st.at = 0; haal(); } catch (e) { toast(e?.status === 404 ? 'Zet eerst server-update pb360 op de server.' : e?.message || 'Opslaan mislukt.'); } druk = false; verf_(); };
    const mensen = () => X.mensen(), nm = (u) => mensen().find((m) => m.uid === u)?.username || PROF[u]?.username || u;
    const zoekN = () => { const q = zoek.value.trim().toLowerCase(), l = q ? mensen().filter((m) => !st.testers?.includes(m.uid) && String(m.username || '').toLowerCase().includes(q)).slice(0, 8) : []; hits.replaceChildren(...l.map((m) => h('button', { class: 'hm-r', type: 'button', onclick: () => { zoek.value = ''; zoekN(); zet(st.mode, [...(st.testers || []), m.uid]); } }, X.avatar(m.uid, m.username, 32, true, true), h('span', { class: 'item-text' }, h('b', { text: m.username || 'Onbekend' })), h('span', { class: 'hm-plus', html: I.plus })))); };
    const verf_ = () => {
      seg.replaceChildren(...ST.map(([m, t]) => h('button', { type: 'button', role: 'radio', class: st.mode === m ? 'active' : '', 'aria-checked': String(st.mode === m), disabled: druk || !st.mode, text: t, onclick: () => st.mode !== m && zet(m) })));
      uitleg.textContent = st.mode ? ST.find((x) => x[0] === st.mode)?.[2] || '' : st.ok ? '' : 'Zet eerst server-update pb360 op de server.'; test.hidden = st.mode !== 'test';
      wie.replaceChildren(...(st.testers?.length ? st.testers.map((u) => h('span', { class: 'hm-chip' }, X.avatar(u, nm(u), 24, true, true), nm(u), h('button', { type: 'button', html: I.x, 'aria-label': nm(u) + ' weghalen', onclick: () => zet(st.mode, st.testers.filter((x) => x !== u)) }))) : [h('p', { class: 'hint', text: 'Nog niemand gekozen.' })]));
    };
    zoek.addEventListener('input', zoekN); el.append(h('h3', { text: 'Wie ziet Vandaag?' }), h('p', { class: 'hint', text: 'Het laatste tabblad bovenaan. Wie het niet ziet, houdt de app zoals hij was.' }), seg, uitleg, test); verf_(); haal().then(verf_); return el;
  }

  return { ikVerf, begin, haal, stop, tabs, nu, klik, huis, zij, teken, soon, buildAdmin, start: haal, aan: () => st.aan, IC };
}
