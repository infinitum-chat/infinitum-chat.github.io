import { _t, _df } from './i18n.js?v=1.0.97';
import { opnemen, isVideo, kanOpnemen, schermOpnemen, kanScherm } from './video.js?v=1.0.36';
/* =====================  Streakr (v0.16)  =====================
   Streaks zoals op Snapchat: stuur elke dag allebei minstens één streakr (een foto die je maar 1x kunt bekijken)
   en je streak groeit. Dit bestand bevat alles: de Streakr-pagina, de camera, de viewer, de top 10, herstellen
   en de badge. app.js geeft via createStreakr({...}) de benodigde hulpfuncties mee.

   Firestore:
   - streaks/{pairId}    pairId = zelfde id als de vriendschap. { users, names, count, day, sent{uid: dag}, lost, best, incAt, updatedAt }
   - snaps/{id}          { from, to, pair, name, createdAt, src 'cld'|'data', img, w, h, secs, views, state 'new'|'opened'|'gone', openedAt }
   - streakUsers/{uid}   { used }  = hoeveel herstellers je (Prime) al gebruikte; pb136: { bought } = hoeveel gekochte (Sparks) je nog hebt
   Een "dag" is een kalenderdag in Nederlandse tijd (Europe/Amsterdam). */
import { FEED_IC } from './feed.js?v=1.0.53';
import { db } from './firebase.js?v=1.0.19';
import { MIC, fotoScherm, gereedschap, kader, plat , maakMenu } from './maakscherm.js?v=1.0.54';   // het bewerkscherm
import { ZM, zp, zvw, zvh, zrect, zsrect } from './zoom.js?v=1.2.21';   // v1.2.3: GUI-schaal
import {
  collection, doc, getDocs, onSnapshot, query, where, orderBy, limit,
  updateDoc, setDoc, deleteDoc, writeBatch, runTransaction, serverTimestamp, BACKEND, pbCall
} from './db.js?v=1.0.33';

const FLAME = 'assets/streakr-flame.svg';
const TZ = 'Europe/Amsterdam';
const dayFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dayStr = (ms = Date.now()) => dayFmt.format(ms);
const dayNum = (s) => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5);
const todayNum = () => dayNum(dayStr());
const SAND_H = 5;   // het zandlopertje verschijnt pas als er nog maar 5 uur over zijn
const hoursLeft = () => { const [hh, mm] = hourFmt.format(Date.now()).split(':').map(Number); return 24 - (hh + mm / 60); };

// v0.1: een afgelopen streak kan maar RESTORE_DAYS dagen worden hersteld (door de gebruiker zelf). Daarna verdwijnt "Streak afgelopen!"
// en staat er weer "Begin een streak!". Moderators kunnen hem in Admin -> Streakr nog altijd herstellen.
// De eerste dag dat "Streak afgelopen!" verschijnt telt als dag 1: met 3 dagen kan het dus op dag 1, 2 en 3 en op dag 4 niet meer.
const RESTORE_DAYS = 3;
const BASE_RESTORES = 3;                       // Prime: zoveel herstellers heb je
const bonusRestores = (best) => best >= 100 ? Math.floor((best - 100) / 200) + 1 : 0;   // +1 bij 100, 300, 500, 700, ... dagen
const IMG_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const MAX_DATA = 150000;                       // max. lengte van een foto die direct in Firestore staat (zonder Cloudinary)
const BASE_MAX = 1280;                         // grootste kant van de foto die je maakt/kiest (Cloudinary-kwaliteit zit hier bovenop)
// v0.16: kwaliteit per opslagplek. Cloudinary = goed (scherp), Firestore = laag (klein genoeg voor in een document)
const Q_CLOUD = { side: 1280, q: .85 }, Q_FIRE = { side: 640, q: .45 };
const SNAP_TTL = 30 * 864e5;
const CHAT_TTL = 24 * 36e5;                    // een geopend streakr blijft nog 24 uur als blokje in de chat staan
const REPLAY_TTL = 24 * 36e5;                  // v2.3.2 (pb275): opnieuw kijken kan alleen binnen 24 uur na het eerste openen

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const IC = {
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.2.8 2 1.6 2.4C10.3 8.6 10.6 5.8 12 3z"/></svg>',   // pb158: hetzelfde vlammetje als het Streakr-tabblad
  cam: svg('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.7"/>'),
  flip: svg('<path d="M20 7H8a5 5 0 0 0-5 5M4 17h12a5 5 0 0 0 5-5M17 4l3 3-3 3M7 20l-3-3 3-3"/>'),
  film: svg('<rect x="3" y="5.5" width="13" height="13" rx="3"/><path d="M16 10.5l5-2.7v8.4l-5-2.7z"/>'),
  pc: svg('<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>'), pcf: svg('<rect x="3" y="4" width="18" height="12.500" rx="2"/><path d="M8.500 20.500h7M12 16.500v4"/><circle cx="12" cy="10.250" r="2.600" fill="currentColor" stroke="none"/>'),
  img: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-8 9"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  chat: svg('<path d="M21 12a8 8 0 0 1-11.7 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
  send: svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  undo: svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v5h5"/>'),
  save: svg('<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>'),
  bin: svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>'),
  next: svg('<path d="M9 5l7 7-7 7"/>'),
  minus: svg('<path d="M6 12h12"/>'),
  plus: svg('<path d="M12 6v12M6 12h12"/>')
};

export function createStreakr(X) {
  const { h, $, S } = X;
  const ST = {
    streaks: {}, snapsIn: [], snapsOut: [], used: 0, bought: 0, ready: false, cfg: { storage: '' }, cfgSubs: new Set(),
    top: { list: [], at: 0, busy: null }, unsub: [], firstIn: true, settling: new Set(), busy: new Set(), raf: 0
  };

  /* ---------------- hulpjes: status van een streak ---------------- */
  const maxViews = () => X.tierAtLeast('prime') ? 3 : X.tierAtLeast('plus') ? 2 : 1;   // gratis 1x, Plus 2x (1 extra), Prime 3x (2 extra)
  const myUid = () => S.me?.uid;
  // waar nieuwe streakr-foto's heen gaan: admin-keuze (config/streakr.storage); zonder keuze Cloudinary, en zonder Cloudinary-instellingen altijd Firestore
  const storageMode = () => (ST.cfg.storage === 'firestore' || !X.cloudOn) ? 'firestore' : 'cloudinary';
  // Op welke dag is deze streak afgelopen (de eerste dag dat "Streak afgelopen!" verscheen)? Dat is 2 dagen na de laatste dag waarop jullie streak liep.
  // `lostDay` = die laatste dag (wordt vastgelegd als de streak sluit). Zonder `lostDay` (oudere gegevens): bij een afgelopen streak is dat `day`;
  // bij een nieuwe streak naast een oude herstelbare nemen we de begindag van de nieuwe (de oude eindigde uiterlijk dan).
  function lostSince(d) {
    if (d.lostDay) return dayNum(d.lostDay) + 2;
    if (!(d.count > 0)) return d.day ? dayNum(d.day) + 2 : -1e9;
    return d.day ? dayNum(d.day) - (d.count - 1) : -1e9;
  }
  const canRestore = (d) => (d.lost || 0) > 0 && todayNum() - lostSince(d) < RESTORE_DAYS;
  // 'alive' (loopt), 'lost' (afgelopen, eventueel te herstellen) of 'none'. `raw` = zonder het herstelvenster (voor moderators in Admin)
  function stateOf(id, raw) {
    const d = ST.streaks[id];
    return stateFrom(d, raw);
  }
  function stateFrom(d, raw) {
    if (!d) return { kind: 'none', d: null, lost: 0 };
    const gap = d.day ? todayNum() - dayNum(d.day) : 99;
    const ok = raw ? ((n) => n > 0) : (n, dd) => n > 0 && canRestore({ ...dd, lost: n });
    if (d.count > 0 && gap <= 1) return { kind: 'alive', d, count: d.count, gap, lost: ok(d.lost || 0, d) ? (d.lost || 0) : 0 };
    if (d.count >= 2 && gap > 1) {                                                                  // verlopen, nog niet opgeruimd
      const dd = { ...d, count: 0, lost: d.count, lostDay: d.day };
      return ok(d.count, dd) ? { kind: 'lost', d, count: 0, gap, lost: d.count } : { kind: 'none', d, count: 0, gap, lost: 0 };
    }
    if ((d.lost || 0) > 0 && ok(d.lost, d)) return { kind: 'lost', d, count: 0, gap, lost: d.lost };
    return { kind: 'none', d, count: 0, gap, lost: 0 };
  }
  const aliveCount = (id) => { const s = stateOf(id); return s.kind === 'alive' ? s.count : 0; };

  const maxBest = () => Math.max(0, ...Object.values(ST.streaks).map(s => Math.max(s.best || 0, s.count || 0)));
  const restoresTotal = () => BASE_RESTORES + bonusRestores(maxBest());
  // pb136: gratis herstellers (alleen Prime) + gekochte (Sparks, iedereen). Herstellen gebruikt eerst een gratis.
  const freeLeft = () => (X.tierAtLeast('prime') ? Math.max(0, restoresTotal() - ST.used) : 0);
  const restoresLeft = () => freeLeft() + ST.bought;

  const unopened = () => ST.snapsIn.filter(s => s.state === 'new' && s.img && (s.views || 0) === 0);
  const unopenedFrom = (uid) => unopened().filter(s => s.from === uid).sort((a, b) => a.t - b.t);
  const inReplay = (s) => Date.now() - (s.o || s.t) < REPLAY_TTL;
  const replayable = (uid) => {
    const max = maxViews();
    return ST.snapsIn.filter(s => s.from === uid && s.state === 'opened' && s.img && s.views > 0 && s.views < max && inReplay(s)).sort((a, b) => b.t - a.t)[0] || null;
  };
  const lastOut = (uid) => ST.snapsOut.filter(s => s.to === uid).sort((a, b) => b.t - a.t)[0] || null;
  const ago = (ms) => {
    const m = Math.max(0, Math.round((Date.now() - ms) / 6e4));
    return m < 1 ? _t('zojuist') : m < 60 ? _t('{0} min geleden', m) : m < 1440 ? _t('{0} uur geleden', Math.round(m / 60)) : Math.round(m / 1440) + _t(' d geleden');
  };

  /* ---------------- luisteraars ---------------- */
  function start() {
    stop();
    const uid = myUid(); if (!uid) return;
    ST.unsub.push(X.watch('streaks', query(collection(db, 'streaks'), where('users', 'array-contains', uid)), snap => {
      ST.streaks = {}; snap.forEach(d => { ST.streaks[d.id] = d.data(); });
      settle(); changed();
    }));
    ST.unsub.push(X.watch('streakr', query(collection(db, 'snaps'), where('to', '==', uid)), snap => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).map(s => ({ ...s, t: s.createdAt?.toMillis?.() || Date.now(), o: s.openedAt?.toMillis?.() || 0 }));
      if (!ST.firstIn) {
        for (const ch of snap.docChanges()) {
          if (ch.type !== 'added' || ch.doc.metadata.hasPendingWrites) continue;
          const s = ch.doc.data(); if (s.state !== 'new') continue;
          loadNames([s.from]);
          X.notify('dm', s.name || _t('Streakr'), _t('heeft een streakr gestuurd'), () => X.setTab('streakr'), 'streakr', { uid: s.from, name: s.name || _t('Streakr'), t: s.createdAt?.toMillis?.() });
        }
      }
      ST.firstIn = false;
      ST.snapsIn = list; cleanup(); changed();
    }));
    ST.unsub.push(X.watch('streakr-out', query(collection(db, 'snaps'), where('from', '==', uid)), snap => {
      ST.snapsOut = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).map(s => ({ ...s, t: s.createdAt?.toMillis?.() || Date.now(), o: s.openedAt?.toMillis?.() || 0 }));
      cleanup(); changed();
    }));
    ST.unsub.push(onSnapshot(doc(db, 'config', 'streakr'), s => {
      ST.cfg = { storage: s.exists() && ['cloudinary', 'firestore'].includes(s.data().storage) ? s.data().storage : '' };
      ST.cfgSubs.forEach(fn => { try { fn(); } catch {} });
    }, () => {}));
    ST.unsub.push(onSnapshot(doc(db, 'streakUsers', uid), s => { ST.used = s.exists() ? (s.data().used || 0) : 0; ST.bought = s.exists() ? Math.max(0, Math.floor(Number(s.data().bought) || 0)) : 0; changed(); }, () => {}));
    ST.late = hoursLeft() <= SAND_H;
    ST.tick = setInterval(() => { if (S.chat?.type === 'dm') decorateChat(); cleanup(); const late = hoursLeft() <= SAND_H; if (late !== ST.late) { ST.late = late; changed(); } }, 60000);   // 24 uur voorbij? dan verdwijnt het blokje
    ST.ready = true;
    loadMine();
    loadTop().then(changed);
  }
  function stop() {
    MY.list = []; MY.on = false; MY.all = false; MY.pics.clear(); MY.seq++; document.querySelector('.stk-my-view')?.__end?.();
    clearInterval(ST.tick);
    ST.unsub.forEach(u => { try { u(); } catch {} });
    Object.assign(ST, { streaks: {}, snapsIn: [], snapsOut: [], used: 0, bought: 0, ready: false, cfg: { storage: '' }, unsub: [], firstIn: true, top: { list: [], at: 0, busy: null } });
    ST.settling.clear(); ST.busy.clear();
    document.querySelectorAll('.stk-cam, .stk-view').forEach(e => e.remove());
    paintBadge();
  }
  const loadNames = (uids) => X.loadProfiles(uids);

  function changed() {
    cancelAnimationFrame(ST.raf);
    ST.raf = requestAnimationFrame(() => {
      paintBadge();
      if (S.tab === 'streakr') fill();
      if (S.chat?.type === 'dm') decorateChat();
      X.scheduleSidebar();
    });
  }
  function paintBadge() {
    const b = $('#stkBadge'); if (!b) return;
    const n = unopened().length;
    b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n);
  }

  // een streak die een dag is gemist wordt "afgelopen": count -> lost (zodat hij herstelbaar is en uit de top 10 verdwijnt)
  function settle() {
    const t = todayNum();
    for (const [id, d] of Object.entries(ST.streaks)) {
      if (!(d.count >= 2) || !d.day || t - dayNum(d.day) <= 1 || ST.settling.has(id)) continue;
      ST.settling.add(id);
      updateDoc(doc(db, 'streaks', id), { count: 0, lost: d.count, lostDay: d.day, updatedAt: serverTimestamp() }).catch(() => {});
    }
  }
  // opruimen: bekeken streakrs zonder kijkbeurten over wissen hun foto; heel oude weg
  function cleanup() {
    if (!S.profile) return;       // tier nog niet bekend: nog niets wissen (Plus mag 3x kijken)
    const max = maxViews(), now = Date.now();
    for (const s of ST.snapsIn) {
      if (ST.busy.has(s.id)) continue;
      if (now - s.t > SNAP_TTL || (s.state === 'gone' && now - (s.o || s.t) > 2 * 864e5)) { ST.busy.add(s.id); deleteDoc(doc(db, 'snaps', s.id)).catch(() => {}); }
      else if (s.img && (s.views >= max || (s.views > 0 && !inReplay(s)))) { ST.busy.add(s.id); updateDoc(doc(db, 'snaps', s.id), { img: '', state: 'gone' }).catch(() => {}); }
    }
    for (const s of ST.snapsOut) {
      if (ST.busy.has(s.id)) continue;
      if (now - s.t > SNAP_TTL || (s.state === 'gone' && now - (s.o || s.t) > 2 * 864e5)) { ST.busy.add(s.id); deleteDoc(doc(db, 'snaps', s.id)).catch(() => {}); }
    }
  }

  /* ---------------- top 10 ---------------- */
  async function loadTop(force) {
    if (!S.me) return [];
    if (!force && ST.top.at && Date.now() - ST.top.at < 120000) return ST.top.list;
    if (ST.top.busy) return ST.top.busy;
    ST.top.busy = (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'streaks'), orderBy('count', 'desc'), limit(40)));
        const t = todayNum();
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .filter(s => s.count > 0 && s.day && t - dayNum(s.day) <= 1 && Array.isArray(s.users))
          .sort((a, b) => b.count - a.count || (b.best || 0) - (a.best || 0) || a.id.localeCompare(b.id)).slice(0, 10);
        ST.top.list = list; ST.top.at = Date.now();
        loadNames(list.flatMap(s => s.users));
      } catch (e) { console.warn('Streakr top 10:', e); ST.top.at = Date.now() - 90000; }
      finally { ST.top.busy = null; }
      return ST.top.list;
    })();
    return ST.top.busy;
  }
  function rankOf(uid) {
    const i = ST.top.list.findIndex(s => s.users.includes(uid));
    return i < 0 ? null : { rank: i + 1, entry: ST.top.list[i] };
  }
  const nameIn = (e, uid) => X.PROF[uid]?.username || e.names?.[uid] || _t('Onbekend');
  // badge voor op het profiel: "Streakr #5" als je (met iemand) op plek 5 van de top 10 staat
  function badge(uid) {
    const r = rankOf(uid), VH = X.verhaal(); if (!r && !VH.on) return null;
    const other = r && r.entry.users.find(u => u !== uid);
    if (VH.on) { const b = VH.badge(uid, r && { rank: r.rank, title: _t('Plek {0} in de Streakr top 10: {1} dagen met {2}', r.rank, r.entry.count, nameIn(r.entry, other)) }, FLAME); if (b || !r) return b; }   // met de score
    return h('span', { class: 'badge stk-badge', style: '--c:#ff7a2f', title: _t('Plek {0} in de Streakr top 10: {1} dagen met {2}', r.rank, r.entry.count, nameIn(r.entry, other)) },
      h('span', { class: 'bd-ic' }, h('img', { src: FLAME, alt: '' })), h('b', { text: _t('Streakr') }), h('small', { text: '#' + r.rank }));
  }

  /* ---------------- streak bijwerken bij versturen ---------------- */
  async function registerSend(f) {
    const me = myUid(), other = X.otherId(f), today = dayStr(), ref = doc(db, 'streaks', f.id);
    await runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      const d = s.exists() ? { ...s.data() } : { users: [...f.users].sort(), names: { [me]: S.profile?.username || _t('Onbekend'), [other]: X.otherName(f) }, count: 0, day: '', sent: {}, lost: 0, best: 0 };
      d.sent = { ...(d.sent || {}), [me]: today };
      if (d.sent[other] === today && d.day !== today) {      // jullie hebben allebei vandaag gestuurd
        const gap = d.day ? todayNum() - dayNum(d.day) : 99;
        if (d.count > 0 && gap <= 1) d.count += 1;
        else { if (d.count >= 2) { d.lost = d.count; d.lostDay = d.day; } d.count = 1; }   // nieuwe streak (de oude blijft herstelbaar, 3 dagen)
        d.day = today; d.best = Math.max(d.best || 0, d.count); d.incAt = serverTimestamp();
      }
      d.updatedAt = serverTimestamp();
      if (s.exists()) tx.update(ref, d); else tx.set(ref, d);
    });
  }

  /* ---------------- herstellen (Prime: gratis herstellers; pb136: iedereen met gekochte herstellers) ---------------- */
  // geen herstellers: uitleggen hoe je er een krijgt (kopen met Sparks, of Prime)
  function noRestorers() {
    const prime = X.tierAtLeast('prime'), shop = X.sparksOn?.();
    if (!shop) {
      if (!prime) { X.askUpgrade('prime', _t('Streaks herstellen')); return; }
      X.toast(_t('Je hebt geen herstellers meer. Bij 100, 300, 500, 700… dagen streak krijg je er een bij.'));
      return;
    }
    X.openDialog(
      h('h3', { text: _t('Geen herstellers') }),
      h('p', { class: 'sub', text: _t('Je hebt geen streak-herstellers meer. Koop er een met Sparks in de shop{0}', (prime ? _t('; bij 100, 300, 500, 700… dagen streak krijg je er ook een bij.') : _t(' (met Infinitum Prime krijg je er ook 3 gratis).'))) }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Annuleren') }),
        h('button', { class: 'glow', type: 'button', text: _t('Kopen met Sparks'), onclick: () => { X.closeDialog(); X.goRestorerShop(); } })));
  }
  function restore(f) {
    const st = stateOf(f.id), name = X.otherName(f);
    if (!(st.lost > 0)) { X.toast(_t('Deze streak kan niet meer worden hersteld.')); return; }   // venster van 3 dagen voorbij
    if (!restoresLeft()) { noRestorers(); return; }
    const go = h('button', { class: 'glow', type: 'button', text: _t('Herstellen') });
    go.onclick = async () => {
      go.disabled = true; go.textContent = _t('Bezig…');
      try {
        const ref = doc(db, 'streaks', f.id);
        let d = ST.streaks[f.id] || {};
        const gap = d.day ? todayNum() - dayNum(d.day) : 99;
        if (d.count >= 2 && gap > 1) {                       // nog niet afgesloten: eerst de afgelopen streak bewaren
          await updateDoc(ref, { count: 0, lost: d.count, lostDay: d.day, updatedAt: serverTimestamp() });
          d = { ...d, count: 0, lost: d.count, lostDay: d.day };
        }
        const lost = d.lost || 0, cnt = d.count || 0;
        if (!(lost > 0)) throw new Error(_t('Er is niets om te herstellen.'));
        if (!canRestore(d)) throw new Error(_t('Deze streak is al meer dan {0} dagen afgelopen en kan niet meer worden hersteld.', RESTORE_DAYS));
        const newCount = cnt + lost;
        const patch = { count: newCount, lost: 0, best: Math.max(d.best || 0, newCount), updatedAt: serverTimestamp() };
        if (!(cnt > 0)) patch.day = dayStr(Date.now() - 864e5);      // alsof gisteren de laatste dag was: vandaag weer allebei sturen
        const b = writeBatch(db);
        b.update(ref, patch);
        b.set(doc(db, 'streakUsers', myUid()), { used: ST.used + 1 });
        await b.commit();
        X.closeDialog(); X.toast(_t('Streak van {0} dagen met {1} is hersteld! Stuur vandaag allebei een streakr om hem te houden.', lost, name));
      } catch (e) { X.closeDialog(); X.toast(e?.code ? X.fbErr(e) : (e?.message || _t('Herstellen mislukt.'))); }
    };
    X.openDialog(
      h('h3', { text: _t('Streak herstellen?') }),
      h('p', { class: 'sub', text: _t('Je streak van {0} dagen met {1} komt terug. Dit kost 1 hersteller; je hebt er nu {2}{3}', st.lost, name, restoresLeft(), (X.tierAtLeast('prime') ? _t(' ({0} gratis, {1} gekocht).', freeLeft(), ST.bought) : '.')) }),
      h('p', { class: 'hint', text: _t('Je kunt een afgelopen streak {0} dagen lang herstellen.{1}', RESTORE_DAYS, (X.tierAtLeast('prime') ? _t(' Je gebruikt eerst een gratis hersteller. Je krijgt er een bij als je een streak van 100, 300, 500, 700… dagen haalt.') : '')) }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Annuleren') }), go));
  }

  /* ---------------- pb316: je eigen verstuurde streakrs terugkijken ----------------
     De server bewaart bij het versturen een kopie voor jou (gratis 24 uur, Infinitum+ 2 dagen, Prime 1 week); alleen jij ziet die. */
  const MY = { list: [], hours: 24, on: false, all: false, pics: new Map(), seq: 0 };
  const mine = () => MY.list.filter(m => m.exp > Date.now());
  const keepText = (hrs) => hrs >= 168 ? _t('1 week') : hrs > 24 ? Math.round(hrs / 24) + _t(' dagen') : _t('24 uur');
  const timeFmt = _df({ hour: '2-digit', minute: '2-digit' }), dateFmt = _df({ day: 'numeric', month: 'long' });
  function sentAt(t) {
    const d = new Date(t).toDateString(), hm = timeFmt.format(t);
    return d === new Date().toDateString() ? _t('Vandaag {0}', hm) : d === new Date(Date.now() - 864e5).toDateString() ? _t('Gisteren {0}', hm) : dateFmt.format(t) + ' ' + hm;
  }
  function leftText(exp) { const u = Math.ceil((exp - Date.now()) / 36e5); return u > 48 ? _t('nog {0} dagen', Math.floor(u / 24)) : u > 1 ? _t('nog {0} uur', u) : _t('nog even'); }
  function toText(m) { const n = m.to.map(x => x.n).filter(Boolean); return n.length > 2 ? `${n[0]}, ${n[1]} +${n.length - 2}` : n.join(' en ') || _t('een vriend'); }
  async function loadMine() {
    if (BACKEND !== 'pocketbase' || !myUid()) return;
    const seq = ++MY.seq;
    try {
      const j = await pbCall('/api/my-snaps', { action: 'list' }); if (seq !== MY.seq) return;
      const skew = Date.now() - (+j.now || Date.now());   // klok van dit apparaat loopt misschien anders dan die van de server
      MY.list = (Array.isArray(j.items) ? j.items : []).map(m => ({ id: String(m.id), src: m.src, img: String(m.img || ''), w: +m.w || 0, h: +m.h || 0, t: (+m.at || 0) + skew, exp: (+m.exp || 0) + skew, to: Array.isArray(m.to) ? m.to : [], music: m.music || '' }));
      MY.hours = +j.hours || 24; MY.on = true;
    } catch { if (seq !== MY.seq) return; }   // oude server of even geen verbinding: laat staan wat er was
    fillMine(); if (S.chat?.type === 'dm') decorateChat();
  }
  // het adres van de foto: bij Cloudinary meteen (klein = voor in het raster), anders één keer ophalen
  async function myPic(m, small) {
    if (m.src !== 'data') { const u = X.safeMedia(m.img); return u && small && X.CLD_BASE && u.startsWith(X.CLD_BASE) ? X.CLD_BASE + 'c_fill,w_360,h_480,q_auto,f_auto/' + u.slice(X.CLD_BASE.length) : u ? imgSrc(m) : ''; }
    if (!MY.pics.has(m.id)) { const p = pbCall('/api/my-snaps', { action: 'img', id: m.id }).then(j => IMG_RE.test(j.img || '') ? j.img : '').catch(() => ''); MY.pics.set(m.id, p); p.then(v => { if (!v) MY.pics.delete(m.id); }); }
    return MY.pics.get(m.id);
  }
  function fillMine() {
    const box = $('#stkMine'); if (!box) return;
    box.hidden = !MY.on; if (!MY.on) { box.replaceChildren(); return; }
    const list = mine(), cap = 6, shown = MY.all ? list : list.slice(0, cap);
    const key = JSON.stringify([shown.map(m => [m.id, m.to.length, leftText(m.exp), sentAt(m.t)]), list.length, MY.all, MY.hours]);
    if (box.dataset.k === key && box.firstChild) return; box.dataset.k = key;
    const tile = (m) => {
      const img = h('img', { alt: '', draggable: 'false' });
      const b = h('button', { class: 'stk-my', type: 'button', 'aria-label': _t('Streakr aan {0}, {1}. Terugkijken', toText(m), sentAt(m.t)), onclick: () => openMine(m.id) }, img,
        h('span', { class: 'stk-my-left', text: leftText(m.exp) }), h('span', { class: 'stk-my-t' }, h('b', { text: toText(m) }), h('small', { text: sentAt(m.t) })));
      const bad = () => { b.classList.add('bad'); img.remove(); };
      img.onload = () => b.classList.add('ok'); img.onerror = bad;
      myPic(m, true).then(u => { if (u) img.src = u; else bad(); });
      return b;
    };
    const up = !X.tierAtLeast('prime') && h('button', { class: 'stk-my-up', type: 'button', text: X.tierAtLeast('plus') ? _t('Met Prime 1 week') : _t('Langer bewaren'), onclick: () => X.askUpgrade(X.tierAtLeast('plus') ? 'prime' : 'plus', X.tierAtLeast('plus') ? _t('Je eigen Streakrs 1 week terugkijken') : _t('Je eigen Streakrs 2 dagen terugkijken (Prime: 1 week)')) });
    box.replaceChildren(
      h('div', { class: 'stk-my-h' }, h('h3', { class: 'stk-h', text: _t('Terugkijken') }), list.length > 3 ? h('button', { class: 'stk-my-all' + (list.length <= cap ? ' few' : ''), type: 'button', 'aria-expanded': String(MY.all), text: MY.all ? _t('Minder tonen') : _t('Alles tonen ({0})', list.length), onclick: () => { MY.all = !MY.all; fillMine(); } }) : null),
      h('p', { class: 'stk-sub' }, _t('Streakrs die jij hebt verstuurd. Alleen jij ziet ze hier, {0} lang. ', keepText(MY.hours)), up || null),
      list.length ? h('div', { class: 'stk-my-grid' + (MY.all ? ' all' : '') }, shown.map(tile)) : h('p', { class: 'stk-empty', text: _t('Nog niets om terug te kijken. Verstuur een Streakr en hij verschijnt hier.') }));
  }
  function openMine(id) {
    if (document.querySelector('.stk-view') || document.querySelector('.stk-cam')) return;
    let list = mine(), i = list.findIndex(m => m.id === id), busy = false; if (i < 0) { X.toast(_t('Deze Streakr is niet meer te bekijken.')); return; }
    const img = h('img', { class: 'stk-view-img', alt: _t('Je eigen Streakr'), draggable: 'false' }), who = h('b'), when = h('small'), gel = X.verhaal().snapGeluid();
    const ib = (ic, label, fn, cls = '') => h('button', { class: 'stk-cbtn ' + cls, type: 'button', html: ic, title: label, 'aria-label': label, onclick: (e) => { e.stopPropagation(); fn(); } });
    const act = (ic, label, fn, cls = '') => h('button', { class: 'stk-my-act ' + cls, type: 'button', onclick: (e) => { e.stopPropagation(); fn(); } }, h('span', { html: ic, 'aria-hidden': 'true' }), label);
    const prev = ib(IC.back, _t('Vorige'), () => go(-1), 'nav prev'), next = ib(IC.next, _t('Volgende'), () => go(1), 'nav next');
    const miss = h('p', { class: 'stk-my-miss', text: _t('Deze foto is niet meer beschikbaar.'), hidden: true });
    const save = act(IC.save, _t('Opslaan'), async () => { const u = await myPic(cur()); if (!u) return X.toast(_t('Deze foto is niet meer beschikbaar.')); if (u.startsWith('data:')) { const a = h('a', { href: u, download: 'streakr.jpg' }); document.body.append(a); a.click(); a.remove(); } else X.downloadImage(X.safeMedia(cur().img)); });
    const send = act(IC.send, _t('Versturen'), resend), del = act(IC.bin, _t('Wissen'), wipe, 'del');
    const root = h('div', { class: 'stk-view stk-my-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': _t('Je eigen Streakr terugkijken'), tabindex: '-1' }, img, miss,
      h('div', { class: 'stk-view-top' }, h('div', { class: 'stk-view-who' }, h('span', { class: 'stk-my-who' }, who, when, gel.regel), gel.knop, ib(IC.x, _t('Sluiten'), () => end()))),
      prev, next, h('div', { class: 'stk-my-acts' }, save, send, del));
    const cur = () => list[i];
    function show() {
      const m = cur(); gel.begin(X.verhaal().muziekVan(m)); who.textContent = _t('Aan {0}', toText(m)); when.textContent = _t('{0} · {1} te zien', sentAt(m.t), leftText(m.exp)); who.title = m.to.map(x => x.n).join(', ');
      prev.hidden = i <= 0; next.hidden = i >= list.length - 1; miss.hidden = true; img.style.visibility = 'hidden';
      const bad = () => { if (cur() === m) miss.hidden = false; };
      img.onload = () => { img.style.visibility = ''; }; img.onerror = bad;
      myPic(m).then(u => { if (cur() !== m) return; if (u) img.src = u; else bad(); });
    }
    function go(d) { const n = i + d; if (n < 0 || n >= list.length) return; i = n; root.classList.remove('ask'); show(); }
    // opnieuw versturen gaat als gewone foto in een chat, met de datum erbij; het telt dus niet voor je streak
    async function resend() {
      if (busy) return; busy = true; send.disabled = true; const m = cur();
      try {
        let url = X.safeMedia(m.img);
        if (m.src === 'data') { const u = await myPic(m); if (!u) throw new Error(_t('Deze foto is niet meer beschikbaar.')); if (!X.cloudOn) throw new Error(_t('Foto’s in een chat versturen staat nu uit.')); const b = atob(u.split(',')[1]), a = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) a[k] = b.charCodeAt(k); url = await X.uploadMedia(new Blob([a], { type: 'image/jpeg' }), 'image/jpeg'); }
        if (!url) throw new Error(_t('Deze foto is niet meer beschikbaar.'));
        end(); X.forward({ text: _t('Streakr van {0} {1}', dateFmt.format(m.t), timeFmt.format(m.t)), image: { url, w: m.w, h: m.h } });
      } catch (e) { X.toast(e.message || X.fbErr(e)); } finally { busy = false; send.disabled = false; }
    }
    let askT = 0;
    async function wipe() {
      if (busy) return; const lab = del.lastChild;
      if (!root.classList.contains('ask')) { root.classList.add('ask'); lab.textContent = _t('Zeker weten?'); clearTimeout(askT); askT = setTimeout(() => { root.classList.remove('ask'); lab.textContent = _t('Wissen'); }, 3500); return; }
      clearTimeout(askT); root.classList.remove('ask'); lab.textContent = _t('Wissen'); busy = true; const m = cur();
      try {
        await pbCall('/api/my-snaps', { action: 'delete', id: m.id }); MY.seq++; MY.list = MY.list.filter(x => x.id !== m.id); MY.pics.delete(m.id); X.toast(_t('Je kopie is gewist.'));
        list = list.filter(x => x.id !== m.id); if (!list.length) end(); else { i = Math.min(i, list.length - 1); show(); } fillMine(); if (S.chat?.type === 'dm') decorateChat();
      } catch (e) { X.toast(X.fbErr(e)); } finally { busy = false; }
    }
    const back = document.activeElement;
    const end = () => { gel.stop(); clearTimeout(askT); document.removeEventListener('keydown', onKey, true); root.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); terugNaar(); };
    const onKey = (e) => { if (e.key === 'Escape') end(); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); else return; e.preventDefault(); e.stopPropagation(); };
    let sx = null, sy = 0, swiped = false;
    root.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; swiped = false; });
    root.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped = true; go(dx < 0 ? 1 : -1); } });
    root.addEventListener('click', () => { if (!swiped) end(); });
    root.__end = end; document.addEventListener('keydown', onKey, true);
    onthoud(); document.body.append(root); root.focus({ preventScroll: true }); show();
  }

  /* ---------------- streakr bekijken ---------------- */
  function imgSrc(s) {
    if (s.src === 'data') return IMG_RE.test(s.img || '') ? s.img : '';
    const u = X.safeMedia(s.img); if (!u) return '';
    return X.CLD_BASE && u.startsWith(X.CLD_BASE) ? X.CLD_BASE + 'c_limit,w_1280,q_auto:good,f_jpg/' + u.slice(X.CLD_BASE.length) : u;
  }
  async function openSnap(s) {
    if (document.querySelector('.stk-view') || document.querySelector('.stk-cam')) return;
    const max = maxViews();
    if (!s.img || s.views >= max) { X.toast(_t('Dit streakr kun je niet meer bekijken.')); return; }
    if (s.views > 0 && !inReplay(s)) { X.toast(_t('Opnieuw kijken kan alleen binnen 24 uur na het openen.')); return; }
    const src = imgSrc(s);
    if (!src) { X.toast(_t('Dit streakr kan niet worden getoond.')); return; }
    const views = (s.views || 0) + 1, gel = X.verhaal().snapGeluid(), mz = X.verhaal().muziekVan(s), geladen = gel.begin(mz, true); onthoud();
    const pre = new Image(); pre.src = src;
    try {
      await Promise.all([
        updateDoc(doc(db, 'snaps', s.id), views === 1 ? { views, state: 'opened', openedAt: serverTimestamp() } : { views, state: 'opened' }),      // eerst tellen, dan tonen: sluit je de app halverwege, dan telt het toch
        pre.decode().catch(() => {}), geladen
      ]);
    } catch (e) { gel.stop(); X.toast(X.fbErr(e)); terugNaar(); return; }
    s.views = views; s.state = 'opened'; if (!s.o) s.o = Date.now();
    const secs = Math.min(mz ? 15 : 10, Math.max(1, Math.round(+s.secs) || 5));
    const left = max - views;
    const fr = X.accepted().find(f => f.id === s.pair || X.otherId(f) === s.from);
    const img = h('img', { class: 'stk-view-img', src, alt: _t('Streakr'), draggable: 'false' });
    const bar = h('i', { class: 'stk-bar', style: `animation-duration:${secs}s` });
    const root = h('div', { class: 'stk-view', role: 'dialog', 'aria-label': _t('Streakr') },
      img,
      h('div', { class: 'stk-view-top' },
        h('div', { class: 'stk-timer' }, bar),
        h('div', { class: 'stk-view-who' }, X.avatar(s.from, s.name, 34, true, true), mz ? h('span', { class: 'stk-my-who' }, h('b', { text: s.name || _t('Streakr') }), gel.regel) : h('b', { text: s.name || _t('Streakr') }),
          h('small', { class: mz ? 'kort' : '', text: left > 0 ? _t('nog {0}x te bekijken', left) : _t('laatste keer') }), gel.knop,
          h('button', { class: 'stk-cbtn', type: 'button', html: IC.x, 'aria-label': _t('Sluiten'), onclick: () => end() })),
        s.post && X.feed().aan() ? h('button', { class: 'stk-op', type: 'button', text: _t('Reactie op je post'), onclick: (e) => { e.stopPropagation(); end(); X.feed().openPost(s.post); } }) : null),
      fr ? replyBar() : h('p', { class: 'stk-view-hint', text: _t('Tik om te sluiten') }));
    let done = false, timer = 0;
    // reageren: een berichtje terug in de chat, of meteen een streakr terugsturen met de camera
    function replyBar() {
      const inp = h('input', { class: 'stk-reply-in', type: 'text', maxlength: 500, placeholder: _t('Reageer…'), enterkeyhint: 'send', autocomplete: 'off' });
      const send = h('button', { class: 'stk-cbtn', type: 'button', html: IC.send, 'aria-label': _t('Versturen'), hidden: true });
      const cam = h('button', { class: 'stk-cbtn cam', type: 'button', html: IC.cam, title: _t('Streakr terugsturen'), 'aria-label': _t('Streakr terugsturen') });
      const bar = h('div', { class: 'stk-reply' }, inp, send, cam);
      const go = async () => {
        const text = inp.value.trim(); if (!text) return;
        inp.disabled = true; send.disabled = true;
        try { await X.sendDm(fr.id, text, { id: s.id, uid: s.from, name: s.name || _t('Streakr'), text: _t('Streakr'), snap: true }); X.toast(_t('Reactie verstuurd.')); end(); }
        catch (e) { inp.disabled = false; send.disabled = false; X.toast(e?.code ? X.fbErr(e) : (e?.message || _t('Versturen mislukt.'))); }
      };
      inp.addEventListener('input', () => { send.hidden = !inp.value.trim(); cam.hidden = !!inp.value.trim(); });
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); go(); } else if (e.key === 'Escape') end(); });
      inp.addEventListener('focus', () => { clearTimeout(timer); gel.uit(); bar.classList.add('typing'); root.classList.add('paused'); });   // tijdens het typen blijft de foto staan
      send.addEventListener('click', go);
      cam.addEventListener('click', () => { const uid = s.from; end(); begin(null, uid); });
      bar.addEventListener('click', (e) => e.stopPropagation());
      return bar;
    }
    const end = () => {
      if (done) return; done = true; gel.stop(); clearTimeout(timer);
      document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis);
      vv?.removeEventListener('resize', fit);
      root.remove();
      if (views >= max) { ST.busy.add(s.id); updateDoc(doc(db, 'snaps', s.id), { img: '', state: 'gone' }).catch(() => {}); }
      changed(); terugNaar();
    };
    const onKey = (e) => { if (e.key === 'Escape') end(); };
    const onVis = () => { if (document.hidden) end(); };
    root.addEventListener('click', end);
    root.addEventListener('contextmenu', e => e.preventDefault());
    const vv = window.visualViewport;
    const fit = () => { const typ = root.contains(document.activeElement) && document.activeElement.matches('input'); root.style.height = vv && typ ? zp(vv.height) + 'px' : ''; };   // alleen kleiner als je een reactie typt; anders vult hij het hele scherm   // pb164: schermpixels -> app-pixels (GUI-schaal), anders bleef er onderaan een gat
    if (vv) { vv.addEventListener('resize', fit); root.addEventListener('focusin', () => setTimeout(fit, 60)); root.addEventListener('focusout', () => setTimeout(fit, 60)); }
    document.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onVis);
    document.body.append(root); gel.aan();
    timer = setTimeout(end, secs * 1000);
  }

  /* ---------------- foto-bewerking: alleen een bijschrift (klein, versleepbaar) ---------------- */
  function drawCaption(g, w, hh, text, pos) {
    text = String(text || '').trim(); if (!text) return;
    const fs = Math.max(11, Math.round(w * .036));
    g.font = `600 ${fs}px Outfit, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = []; let cur = '';
    for (const word of text.split(/\s+/)) {
      const test = cur ? cur + ' ' + word : word;
      if (g.measureText(test).width > w * .8 && cur) { lines.push(cur); cur = word; } else cur = test;
    }
    if (cur) lines.push(cur);
    const shown = lines.slice(0, 4), lh = fs * 1.28;
    const tw = Math.max(...shown.map(l => g.measureText(l).width)), bw = Math.min(w, tw + fs * 1.1), bh = shown.length * lh + fs * .6;
    const cx = Math.min(w - bw / 2, Math.max(bw / 2, (pos?.x ?? .5) * w)), cy = Math.min(hh - bh / 2, Math.max(bh / 2, (pos?.y ?? .7) * hh));
    g.fillStyle = 'rgba(0,0,0,.55)';
    if (g.roundRect) { g.beginPath(); g.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, fs * .45); g.fill(); } else g.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
    g.fillStyle = '#fff';
    shown.forEach((l, i) => g.fillText(l, cx, cy - bh / 2 + fs * .3 + lh * (i + .5)));
  }
  function compose(base, cap, pos, maxSide) {
    const sc = maxSide ? Math.min(1, maxSide / Math.max(base.width, base.height)) : 1;
    const w = Math.max(1, Math.round(base.width * sc)), hh = Math.max(1, Math.round(base.height * sc));
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const g = c.getContext('2d');
    g.drawImage(base, 0, 0, w, hh); drawCaption(g, w, hh, cap, pos);
    return c;
  }
  const toBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
  const toDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error(_t('Foto lezen mislukt.'))); r.readAsDataURL(blob); });

  // Cloudinary: goede kwaliteit (max. 1280 px, JPEG 85%). Firestore: bewust klein en laag (max. 640 px, JPEG ~45%) zodat hij in een document past.
  async function exportImage(base, cap, pos, viaCloud) {
    let { q, side } = viaCloud ? Q_CLOUD : Q_FIRE;
    for (let i = 0; i < 6; i++) {
      const c = compose(base, cap, pos, side);
      const blob = await toBlob(c, q);
      if (!blob) throw new Error(_t('Foto maken mislukt.'));
      if (viaCloud) return { blob, w: c.width, h: c.height };
      const url = await toDataUrl(blob);
      if (url.length <= MAX_DATA) return { url, w: c.width, h: c.height };
      q = Math.max(.25, q - .06); side = Math.round(side * .86);
    }
    throw new Error(_t('Deze foto is te groot om te versturen.'));
  }

  /* ---------------- camera + versturen ---------------- */
  // Eén scherm voor alles wat je maakt: foto of tekst, bewerken, en dan kiezen waar hij heen gaat (post, verhaal, Streakr).
  // preUid = die vriend staat al klaar; o.verhaal of o.post = die plek staat al klaar; o.bewerk = een verhaal aanpassen (dan alleen je verhaal)
  // o.foto, o.bestand of o.tekst = al gekozen in het menu (begin hieronder); anders gaat de camera aan
  function magMaken(o) {
    if (!S.me) return false; const lock = X.modStatus(); if (lock) { X.toast(X.modLockText(lock)); return false; }
    const VH = X.verhaal(); if (!X.accepted().length && !(VH.on && (o.verhaal || (!o.bewerk && X.feed().doel(() => {}))))) { X.toast(_t('Je hebt nog geen vrienden om een streakr naar te sturen.')); return false; }
    return !document.querySelector('.stk-cam') && !document.querySelector('.stk-view');
  }
  // Eerst een klein menu bij de knop: wat wil je maken? Alleen de camera naast een vriend gaat op de telefoon meteen open.
  function begin(anker, uid, o = {}) {
    if (!magMaken(o)) return; if (uid && X.isMobile) { openCamera(uid, o); return; }
    const VH = X.verhaal(), F = VH.on ? X.feed().doel(() => {}) : null, door = (x) => openCamera(uid, { ...o, ...x }), meer = !uid && !o.verhaal && !!F?.meer(), film = meer ? X.feed().video() : null;   // film = je mag video's op de Feed zetten
    const op = (l) => { const a = l.filter((x) => /^image\//.test(x.type || '') || (film && isVideo(x))); if (a.some((x) => film && isVideo(x))) X.feed().nieuw(a); else if (!a.length) X.toast(_t('Kies een afbeelding.')); else if (a.length > 1 && meer) X.feed().nieuw(a); else door({ bestand: a[0] }); };
    const PLAK = /Mac/.test(navigator.platform || '') ? '⌘V' : 'Ctrl+V';
    const neem = async () => { const f = await opnemen({ h, toast: X.toast, isMobile: X.isMobile }, film); if (f) X.feed().nieuw([f]); };
    const file = h('input', { type: 'file', accept: film ? 'image/*,video/*' : 'image/*', hidden: true }); file.multiple = meer; file.addEventListener('change', () => { file.remove(); if (file.files.length) op([...file.files]); }); file.addEventListener('cancel', () => file.remove());
    const scherm = async () => { const c = await pakScherm(); if (c) door({ foto: c }); }, neemScherm = async () => { const f = await schermOpnemen({ h, toast: X.toast, openDialog: X.openDialog, closeDialog: X.closeDialog, bijSluiten: X.bijSluiten }); if (f) X.feed().nieuw([f]); };
    maakMenu(h, anker, [{ ic: IC.cam, t: _t('Foto maken'), fn: () => door() }, film && kanOpnemen() ? { ic: IC.film, t: _t('Video opnemen'), fn: neem } : null, !X.isMobile && film && kanScherm() ? { ic: IC.pcf, t: _t('Scherm opnemen'), fn: neemScherm } : null, !X.isMobile && navigator.mediaDevices?.getDisplayMedia ? { ic: IC.pc, t: _t('Schermfoto maken'), fn: scherm } : null,
      { ic: IC.img, t: X.isMobile ? _t('Kies uit je galerij') : film ? _t('Foto of video uploaden') : _t('Afbeelding kiezen'), fn: () => { document.body.append(file); file.click(); } }, VH.on ? { ic: MIC.tekst, t: _t('Alleen tekst'), fn: () => (o.post && F ? X.feed().nieuw() : door({ tekst: true })) } : null].filter(Boolean),
    { op, hint: X.isMobile ? '' : film ? _t('Slepen of plakken met {0} kan ook', PLAK) : _t('Of plak een afbeelding met {0}', PLAK) });
  }
  async function pakScherm() {
    let st = null; try {
      st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); const v = document.createElement('video'); v.muted = true; v.srcObject = st; await v.play(); await new Promise((r) => setTimeout(r, 400));
      const vw = v.videoWidth, vh = v.videoHeight, sc = Math.min(1, BASE_MAX / Math.max(vw, vh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(vw * sc)); c.height = Math.max(1, Math.round(vh * sc)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c;
    } catch (e) { if (st || e?.name !== 'NotAllowedError') X.toast(_t('Je scherm vastleggen lukte niet. Plak een screenshot of kies een afbeelding.')); return null; } finally { st?.getTracks().forEach((t) => t.stop()); }
  }
  function openCamera(preUid, o = {}) {
    const VH = X.verhaal(), vh = VH.on && !!o.verhaal, bw = vh && o.bewerk, F = VH.on && !bw ? X.feed().doel(() => tekenNaar?.()) : null; let tekenNaar = null, tekst = null, opPost = !!(F && o.post); let muziek = bw?.muziek || null, opVh = vh && !bw, secsVoor = 5, lagen = bw?.lagen || [], scherm = null, stappen = [], pub = vh ? VH.publiek(bw?.nieuw ? null : bw?.verhaal) : null, tg = vh ? VH.taggen(bw?.nieuw ? null : bw?.verhaal) : null;   // pub = wie je verhaal ziet; tg = wie je tagt; o.bewerk: een geplaatst verhaal aanpassen, of (nieuw) een oud verhaal opnieuw plaatsen
    if (!magMaken(o)) return; const friends = X.accepted(), metCam = !bw && !o.foto && !o.bestand && !o.tekst;
    const root = h('div', { class: 'stk-cam', role: 'dialog', 'aria-label': bw && !bw.nieuw ? _t('Verhaal bewerken') : vh ? _t('Verhaal maken') : preUid || !VH.on ? _t('Streakr maken') : _t('Maken') });
    const kop = () => (vh ? _t('Verhaal') : preUid || !VH.on ? _t('Streakr') : o.post ? _t('Nieuwe post') : _t('Maken'));
    // alleen tekst: op een kleur (verhaal en Streakr) en als gewone tekst in een post. Begin je bij een post, dan meteen het postvenster: daar past meer in
    const stepTekst = () => {
      if (o.post && F) { close(); X.feed().nieuw(); return; } stopStream();
      VH.maakTekst(eerder, tekst, true, { kop: kop(), direct: vh, pub, tg, meer: !!(friends.length || F), dicht: close, klaar: async (x) => { tekst = x; muziek = x.music || null; base = await VH.tekstDoek(x); lagen = []; if (alive) nieuwSend(); } });
    };
    const eerder = () => (metCam ? stepCamera() : close()), meerFotos = () => !preUid && !vh && !!F?.meer();
    const metVideo = () => meerFotos() && !!X.feed().video(); const bestanden = (l) => { const a = [...(l || [])].filter((x) => /^image\//.test(x.type || '') || (metVideo() && isVideo(x))); if (a.some((x) => metVideo() && isVideo(x))) { close(); X.feed().nieuw(a); return; } if (a.length > 1 && meerFotos()) { close(); X.feed().nieuw(a); } else if (l?.[0]) fromFile(a[0] || l[0]); };   // meer foto's tegelijk kan alleen in een post
    onthoud(); document.body.append(root);
    let stream = null, facing = X.isMobile ? 'environment' : 'user', base = null, secs = 5, cap = '', capPos = { x: .5, y: .7 }, alive = true, sending = false;   // standaard de achtercamera
    const picked = new Set(preUid ? [preUid] : []), naar = !vh && preUid && friends.find(f => X.otherId(f) === preUid);
    const stopStream = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
    const close = () => { alive = false; stopStream(); scherm?.stop(); document.removeEventListener('keydown', onKey); root.remove(); terugNaar(); };
    const onKey = (e) => { if (e.key === 'Escape' && !sending && !document.querySelector('.vh-maak')) close(); };
    document.addEventListener('keydown', onKey);
    const topBar = (title, onBack) => h('div', { class: 'stk-cam-top' },
      h('button', { class: 'stk-cbtn', type: 'button', html: onBack ? IC.back : IC.x, 'aria-label': onBack ? _t('Terug') : _t('Sluiten'), onclick: onBack || close }),
      h('b', { text: title }), h('span', { class: 'stk-cspace' }));

    async function fromFile(file) {
      const nee = (t) => { X.toast(t); if (!metCam && !base) close(); }; if (!/^image\//.test(file.type || '')) { nee(_t('Kies een afbeelding.')); return; }
      let bmp; try { bmp = await createImageBitmap(file); } catch { nee(_t('Dit bestand kan ik niet als afbeelding lezen.')); return; } if (!alive) return;
      const sc = Math.min(1, BASE_MAX / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * sc)); c.height = Math.max(1, Math.round(bmp.height * sc));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
      tekst = null; base = c; stepEdit();
    }

    /* stap 1: camera */
    function stepCamera() {
      stopStream(); scherm?.stop(); scherm = null; root.classList.remove('fbw'); base = null; lagen = []; stappen = [];
      const gallery = X.isMobile ? _t('Kies een foto uit je galerij.') : _t('Kies een afbeelding.');
      const video = h('video', { class: 'stk-video', autoplay: true, playsinline: true });
      video.muted = true;
      const msg = h('p', { class: 'stk-cam-msg' });
      const file = h('input', { type: 'file', accept: metVideo() ? 'image/*,video/*' : 'image/*', hidden: true }); file.multiple = meerFotos();
      file.addEventListener('change', () => bestanden(file.files));
      const shutter = h('button', { class: 'stk-shutter', type: 'button', 'aria-label': _t('Foto maken') });
      const flip = h('button', { class: 'stk-cbtn lg', type: 'button', html: IC.flip, title: _t('Camera wisselen'), 'aria-label': _t('Camera wisselen') });
      const gal = h('button', { class: 'stk-cbtn lg', type: 'button', html: IC.img, title: _t('Foto kiezen'), 'aria-label': _t('Foto kiezen'), onclick: () => file.click() });
      // v0.14: inzoomen. Knijpen met twee vingers of de schuif. Heeft de camera echte (optische) zoom, dan gebruiken we die; anders digitaal.
      let zoom = 1, zMin = 1, zMax = 5, hw = false;
      const zlabel = h('span', { class: 'stk-zlabel', text: '1×' });
      const zslide = h('input', { class: 'stk-zslide', type: 'range', min: 1, max: 5, step: 0.05, value: 1, 'aria-label': _t('Zoom') });
      const zbox = h('div', { class: 'stk-zoom' }, zlabel, zslide);
      const stage = h('div', { class: 'stk-stage' + (X.isMobile ? '' : ' pc') }, video, zbox);   // v2.1.5: pc = het hele beeld tonen
      const setZoom = (z) => {
        zoom = Math.min(zMax, Math.max(zMin, z)); zslide.value = zoom;
        zlabel.textContent = (Math.round(zoom * 10) / 10) + '×';
        if (hw) stream?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ zoom }] }).catch(() => {});
        else video.style.setProperty('--z', zoom);
      };
      zslide.addEventListener('input', () => setZoom(+zslide.value));
      const ptrs = new Map(); let p0 = null;
      stage.addEventListener('pointerdown', (e) => { if (e.target === zslide) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); p0 = null; });
      stage.addEventListener('pointermove', (e) => {
        if (!ptrs.has(e.pointerId)) return;
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size !== 2) return;
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (!p0) p0 = { d, z: zoom }; else setZoom(p0.z * d / p0.d);
      });
      const pend = (e) => { ptrs.delete(e.pointerId); p0 = null; };
      stage.addEventListener('pointerup', pend); stage.addEventListener('pointercancel', pend); stage.addEventListener('pointerleave', pend);
      stage.addEventListener('dblclick', () => setZoom(zoom > zMin + 0.05 ? zMin : Math.min(zMax, Math.max(2, zMin * 2))));
      const noCam = (t) => { msg.textContent = t; shutter.disabled = true; flip.disabled = true; zbox.hidden = true; video.hidden = true; };
      const startCam = async () => {
        if (!navigator.mediaDevices?.getUserMedia) { noCam(_t('Je browser laat geen camera toe. {0}', gallery)); return; }
        try {
          stopStream();
          // v2.1.5: op de pc het eigen formaat van de webcam (meestal 16:9), niet bijgesneden tot een vierkant
          stream = await navigator.mediaDevices.getUserMedia({ video: X.isMobile ? { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } } : { width: { ideal: 1280 } }, audio: false });
          if (!alive) { stopStream(); return; }
          video.srcObject = stream; video.classList.toggle('mirror', facing === 'user');
          const zc = stream.getVideoTracks()[0]?.getCapabilities?.()?.zoom;   // echte camerazoom (vooral Android)
          hw = !!(zc && zc.max > zc.min);
          zMin = hw ? zc.min : 1; zMax = hw ? Math.min(zc.max, 10) : 5;
          zslide.min = zMin; zslide.max = zMax; zslide.step = hw && zc.step ? zc.step : 0.05;
          video.style.setProperty('--z', 1); zbox.hidden = false;
          setZoom(Math.max(zMin, 1));
          await video.play().catch(() => {}); msg.textContent = '';
        } catch { noCam(_t('Geen toegang tot de camera. Geef toestemming in je browser. {0}', gallery)); }
      };
      flip.onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; startCam(); };
      shutter.onclick = () => {
        const vw = video.videoWidth, vh = video.videoHeight; if (!vw || !vh) return;
        // digitale zoom: alleen het midden van het beeld bewaren (bij echte camerazoom is het beeld al ingezoomd)
        const dz = hw ? 1 : Math.max(1, zoom), cw = vw / dz, ch = vh / dz, sx = (vw - cw) / 2, sy = (vh - ch) / 2;
        const sc = Math.min(1, BASE_MAX / Math.max(cw, ch));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cw * sc)); c.height = Math.max(1, Math.round(ch * sc));
        const g = c.getContext('2d');
        if (facing === 'user') { g.translate(c.width, 0); g.scale(-1, 1); }
        g.drawImage(video, sx, sy, cw, ch, 0, 0, c.width, c.height);
        stopStream(); tekst = null; base = c; stepEdit();
      };
      if (!X.isMobile) flip.style.visibility = 'hidden';   // v2.1.4: een webcam heeft geen achterkant
      root.replaceChildren(topBar(kop()), stage, msg, h('div', { class: 'stk-cam-bottom' }, gal, shutter, flip), file);
      startCam();
    }

    /* stap 2: bijschrift (versleepbaar) en tijd */
    function stepEdit() {
      stopStream(); if (tekst) return stepTekst(); if (VH.on) return nieuwEdit();
      const view = h('canvas', { class: 'stk-edit-cv' });
      let raf = 0;
      const paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const c = compose(base, cap, capPos, 640); view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0); }); };
      // het bijschrift verslepen: de beweging van je vinger/muis verplaatst het blokje
      let drag = null;
      view.addEventListener('pointerdown', (e) => {
        if (!cap.trim()) return;
        const r = zsrect(view), k = Math.min(r.width / view.width, r.height / view.height);
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p: { ...capPos }, dw: view.width * k, dh: view.height * k };
        view.setPointerCapture?.(e.pointerId); e.preventDefault();
      });
      view.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        capPos = { x: Math.min(.95, Math.max(.05, drag.p.x + (e.clientX - drag.x) / drag.dw)), y: Math.min(.97, Math.max(.03, drag.p.y + (e.clientY - drag.y) / drag.dh)) };
        paint();
      });
      const drop = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
      view.addEventListener('pointerup', drop); view.addEventListener('pointercancel', drop);
      const capIn = h('input', { class: 'inp stk-cap', maxlength: 80, placeholder: _t('Bijschrift (optioneel) — sleep het op de foto'), value: cap });
      capIn.addEventListener('input', () => { cap = capIn.value; paint(); });
      const secBtns = [3, 5, 10].map(n => h('button', { class: 'stk-sec' + (n === secs ? ' on' : ''), type: 'button', 'data-n': n, text: n + ' s', onclick: () => { secs = n; secBtns.forEach(b => b.classList.toggle('on', +b.dataset.n === n)); } }));
      root.replaceChildren(
        topBar(_t('Bewerken'), eerder),
        h('div', { class: 'stk-edit' }, view),
        h('div', { class: 'stk-edit-tools' },
          capIn,
          h('div', { class: 'stk-secs' }, h('small', { text: _t('Zichtbaar voor') }), secBtns)),
        h('div', { class: 'stk-cam-foot' }, h('button', { class: 'glow wide', type: 'button', onclick: stepSend }, _t('Verder'))));
      paint();
    }

    /* stap 2: tekst, tekenen en emoji's rechtstreeks op de foto (js/maakscherm.js) */
    const bezig = (b, err, tekst, fn) => async () => { if (sending) return; sending = true; const was = b.textContent; b.disabled = true; b.textContent = tekst; err.textContent = ''; try { await fn(); } catch (e) { sending = false; b.disabled = false; b.textContent = was; err.textContent = e?.code ? X.fbErr(e) : e?.message || _t('Dat lukte niet.'); } };
    const sec = () => _t('{0} sec', secs), volgendeSec = () => { secs = secs === 10 && muziek ? 15 : { 3: 5, 5: 10 }[secs] || 3; }, zetMuziek = (m) => { if (m && !muziek) { secsVoor = secs; secs = 15; } else if (!m && muziek) secs = secsVoor; muziek = m; };
    function nieuwEdit() {
      scherm?.stop(); const err = h('p', { class: 'err' }), knoppen = [], glow = (text) => h('button', { class: 'glow', type: 'button', text });
      let voet; const kies = () => { scherm.klaar(); nieuwSend(); }, elders = friends.length || F ? h('button', { class: 'fbw-stil', type: 'button', text: _t('Ook ergens anders'), onclick: kies }) : null;
      if (vh) {
        knoppen.push(VH.muziekTool(root, muziek, (m) => { muziek = m; }), VH.tagTool(root, tg, pub)); const pas = bw && !bw.nieuw, b = glow(pas ? _t('Opslaan') : _t('Op je verhaal'));
        b.onclick = bezig(b, err, pas ? _t('Opslaan…') : _t('Plaatsen…'), async () => { scherm.klaar(); const f = bw && JSON.stringify(lagen) === bw.start ? { ...bw.foto, music: muziek } : await verhaalFoto(); await (pas ? VH.bewaar(bw.id, f, pub, tg) : VH.post(o.vanPost ? { ...f, post: o.vanPost } : f, pub, tg)); close(); }); voet = bw ? [b] : [elders, b];
      } else {
        const t = gereedschap(h, MIC.klok, sec(), () => { volgendeSec(); t.zet(sec()); }); t.title = _t('Zo lang zien je vrienden de foto');
        // met muziek standaard zo lang als het stukje; zonder muziek weer wat het was
        if (VH.snapMuziek()) knoppen.push(VH.muziekTool(root, muziek, (m) => { zetMuziek(m); t.zet(sec()); }));
        if (naar) { knoppen.push(t); const b = glow(_t('Stuur naar {0}', X.otherName(naar))); b.onclick = bezig(b, err, _t('Versturen…'), async () => { scherm.klaar(); await sendSnaps([naar], await maakFoto()); close(); X.toast(_t('Streakr verstuurd!')); }); voet = [elders, b]; }
        else { const b = glow(_t('Verder')); b.onclick = kies; voet = [b]; }   // de tijd kies je dan pas bij Streakr
      }
      scherm = fotoScherm(h, root, { base, lagen, oud: stappen, kop: bw && !bw.nieuw ? _t('Verhaal bewerken') : kop(), terug: bw ? close : eerder, terugX: !metCam, tel: X.isMobile, knoppen, voet: h('div', { class: 'fbw-voet' }, err, vh && pub && VH.publiekKnop(root, pub), h('div', { class: 'fbw-knop' }, voet)) });
    }
    // bij een verhaal bewaren we de foto en wat erop staat ook los: dan kun je het later nog aanpassen
    async function verhaalFoto() {
      if (tekst) return { kind: 'text', text: tekst.text, bg: tekst.bg, font: tekst.font, music: muziek };
      const laag = JSON.stringify(lagen), los = lagen.length && storageMode() === 'cloudinary' && laag.length <= 60000;
      const [p, basis] = await Promise.all([maakFoto(), los ? exportImage(base, '', capPos, true).then((x) => X.uploadMedia(x.blob, 'image/jpeg')).catch(() => '') : '']);
      return { kind: 'photo', src: p.src, img: p.img, w: p.w, h: p.h, music: muziek, ...(basis ? { basis, laag } : {}) };
    }

    /* stap 3: waar moet hij heen? Je mag meer dan één plek kiezen */
    function nieuwSend() {
      scherm?.stop(); scherm = null; const heel = plat(base, lagen), mini = (max, cls) => { const k = Math.min(1, max / Math.max(heel.width, heel.height)), c = h('canvas', { class: cls }); c.width = Math.max(1, Math.round(heel.width * k)); c.height = Math.max(1, Math.round(heel.height * k)); c.getContext('2d').drawImage(heel, 0, 0, c.width, c.height); return c; };
      const me = myUid(), vandaag = dayStr(), err = h('p', { class: 'err' }), btn = h('button', { class: 'glow', type: 'button' }), gek = h('div', { class: 'fbw-gek' }), lijst = h('div', { class: 'fbw-lijst' }), rijen = new Map();
      const naam = new Intl.Collator('nl'), kl = [...friends].sort((a, b) => aliveCount(b.id) - aliveCount(a.id) || naam.compare(X.otherName(a), X.otherName(b))), streak = kl.filter((f) => aliveCount(f.id)), rest = kl.filter((f) => !aliveCount(f.id));
      const rij = (id, av, titel, sub, extra, aan, zet) => { const cb = h('input', { type: 'checkbox' }); cb.checked = aan; cb.addEventListener('change', () => { zet(cb.checked, cb); teken(); }); const r = h('label', { class: 'fbw-vr' }, cb, av, h('span', { class: 'fbw-vn' }, h('b', { text: titel, ...(id ? { 'data-user-text': '' } : {}) }), sub ? h('small', { text: sub, class: extra?.nu ? 'nu' : '' }) : null), extra?.n ? h('span', { class: 'stk-count sm' }, String(extra.n), h('img', { src: FLAME, alt: '' })) : null, h('i', { class: 'fbw-vink', html: MIC.ok })); if (id) rijen.set(id, { r, cb, naam: titel.toLowerCase() }); return r; };
      const vriend = (f) => { const uid = X.otherId(f), n = aliveCount(f.id), al = stateOf(f.id).d?.sent?.[me] === vandaag; return rij(uid, X.avatar(uid, X.otherName(f), 44, true, true), X.otherName(f), n ? (al ? _t('Vandaag al gestuurd') : _t('Vandaag nog sturen')) : '', { n, nu: n && !al }, picked.has(uid), (v) => { v ? picked.add(uid) : picked.delete(uid); }); };
      const postRij = F ? rij('', h('span', { class: 'fbw-pic', html: FEED_IC }), _t('Post op de Feed'), F.sub(), null, opPost, (v) => { opPost = v; }) : null, erBij = F?.meer() ? h('input', { type: 'file', accept: X.feed().video() ? 'image/*,video/*' : 'image/*', multiple: true, hidden: true, onchange: async () => { const l = [...erBij.files]; if (!l.length || sending) return; const nu = F.nu(), eerst = tekst ? [] : [new File([await toBlob(plat(base, lagen), .92)], 'foto.jpg', { type: 'image/jpeg' })]; close(); X.feed().nieuw([...eerst, ...l], { ...nu, text: tekst ? tekst.text : nu.text, muziek: F.muziek ? muziek : null }); } }) : null;
      const postOpt = F ? h('div', { class: 'mk-opt', hidden: true }, F.el, erBij ? h('button', { class: 'mk-bij', type: 'button', onclick: () => erBij.click() }, h('span', { html: IC.img, style: 'display:grid' }), X.feed().video() ? _t('Nog foto’s of video’s erbij') : _t('Nog foto’s erbij')) : null, erBij, h('p', { class: 'mk-let', text: _t('De muziek gaat niet mee op een post.'), hidden: !muziek || F.muziek })) : null; postRij?.classList.add('verhaal', 'post'); F?.toon(!tekst);
      pub ||= VH.publiek(); tg ||= VH.taggen(); const wieRij = pub && VH.ok() ? h('div', { class: 'fbw-wie', hidden: true }, VH.publiekKnop(root, pub), VH.tagKnop(root, tg, pub)) : null; let zoekt = false;
      const vhRij = VH.ok() ? rij('', X.avatar(me, S.profile?.username || '', 44, true, true), _t('Jouw verhaal'), VH.can() ? (pub ? _t('24 uur te zien') : _t('Al je vrienden, 24 uur lang')) : _t('Vanaf Infinitum+'), null, opVh, (v, cb) => { if (v && !VH.mag()) v = cb.checked = false; opVh = v; }) : null; vhRij?.classList.add('verhaal');
      const grRij = VH.groepRij(root, picked, (l, aan) => { if (sending) return; for (const u of l) { const x = rijen.get(u); if (!x) continue; aan ? picked.add(u) : picked.delete(u); x.cb.checked = aan; } teken(); });
      const alles = h('button', { class: 'fbw-alles', type: 'button', onclick: () => { const aan = !streak.every((f) => picked.has(X.otherId(f))); for (const f of streak) { const u = X.otherId(f); aan ? picked.add(u) : picked.delete(u); rijen.get(u).cb.checked = aan; } teken(); } });
      const kop1 = h('div', { class: 'fbw-kop' }, h('h4', { text: _t('Streaks') }), streak.length > 1 ? alles : null), kop2 = h('div', { class: 'fbw-kop' }, h('h4', { text: streak.length ? _t('Andere vrienden') : _t('Vrienden') })), niks = h('p', { class: 'hint', text: _t('Niemand gevonden.'), hidden: true });
      const klok = h('button', { class: 'fbw-alles', type: 'button', title: _t('Zo lang zien je vrienden de foto'), onclick: () => { volgendeSec(); teken(); } }), kopS = h('div', { class: 'fbw-kop mk-kop' }, h('h4', { text: _t('Streakr sturen naar') }), klok);
      const zk = friends.length > 6 ? h('label', { class: 'fbw-zoek' }, h('span', { html: MIC.zoek }), h('input', { type: 'search', placeholder: _t('Zoek een vriend'), 'aria-label': _t('Zoek een vriend'), autocomplete: 'off', oninput: (e) => { const q = e.target.value.trim().toLowerCase(); let t = 0; for (const x of rijen.values()) { x.r.hidden = !!q && !x.naam.includes(q); if (!x.r.hidden) t++; } zoekt = !!q; if (grRij) grRij.hidden = zoekt; for (const [k, l] of [[kop1, streak], [kop2, rest]]) k.hidden = !l.some((f) => !rijen.get(X.otherId(f)).r.hidden); niks.hidden = !!t; } })) : null;
      lijst.append(...[postRij, postOpt, vhRij, wieRij, ...(friends.length ? [kopS, zk, grRij] : []), ...(streak.length ? [kop1, ...streak.map(vriend)] : []), ...(rest.length ? [kop2, ...rest.map(vriend)] : []), niks].filter(Boolean), !friends.length ? '' :
        h('p', { class: 'fbw-uitleg', text: _t('Kijken kan 1x (Infinitum+ 2x, Prime 3x), opnieuw kijken tot 24 uur na het openen.') + (MY.on ? _t(' Zelf kun je hem {0} terugkijken.', keepText(MY.hours)) : '') }));
      function teken() {
        const n = picked.size, wie = n === 1 ? _t('vriend') : _t('vrienden'); if (wieRij) wieRij.hidden = !opVh; grRij?.teken(); klok.textContent = _t('{0} te zien', sec());
        if (F) { postOpt.hidden = !opPost; const s = postRij.querySelector('small'); s.textContent = F.sub(); }
        btn.disabled = sending || (!n && !opVh && !opPost) || (opPost && !F.kan());
        btn.textContent = sending ? _t('Bezig…') : n ? (opPost && opVh ? _t('Alles plaatsen en naar {0} {1}', n, wie) : opPost ? _t('Post plaatsen en naar {0} {1}', n, wie) : opVh ? _t('Op je verhaal en naar {0} {1}', n, wie) : _t('Versturen naar {0} {1}', n, wie)) : opPost && opVh ? _t('Post en verhaal plaatsen') : opPost ? (F.later?.() ? _t('Inplannen') : _t('Post plaatsen')) : opVh ? _t('Op je verhaal') : _t('Kies waar hij heen gaat');
        alles.textContent = streak.every((f) => picked.has(X.otherId(f))) ? _t('Niemand') : _t('Allemaal');
        gek.replaceChildren(...[...picked].map((u) => rijen.get(u) && h('button', { type: 'button', title: _t('{0} weghalen', X.otherName(friends.find((f) => X.otherId(f) === u))), 'aria-label': _t('{0} weghalen', X.otherName(friends.find((f) => X.otherId(f) === u))), onclick: () => { if (sending) return; picked.delete(u); rijen.get(u).cb.checked = false; teken(); } }, X.avatar(u, X.otherName(friends.find((f) => X.otherId(f) === u)), 34, true, true), h('i', { html: MIC.x }))).filter(Boolean)); gek.hidden = !n;
      }
      btn.onclick = async () => {
        if (btn.disabled) return; sending = true; err.textContent = ''; teken(); const post = opPost, verhaal = opVh, n = picked.size; let zeg = '';
        // wat gelukt is, gaat meteen uit: gaat er daarna iets mis en probeer je het opnieuw, dan komt niets dubbel
        try {
          if (opPost) { zeg = await F.plaats(tekst ? { text: tekst.text, muziek } : { foto: await toBlob(plat(base, lagen), .92), muziek }); opPost = false; }
          const v = opVh ? await verhaalFoto() : null; if (v) { await VH.post(o.vanPost ? { ...v, post: o.vanPost } : v, pub, tg, post || !!n); opVh = false; }
          if (n) await sendSnaps([...picked].map((u) => friends.find((f) => X.otherId(f) === u)).filter(Boolean), v?.kind === 'photo' ? v : await maakFoto(), (f) => picked.delete(X.otherId(f)));
          close(); if (zeg || post || n) X.toast(zeg || (post && !verhaal && !n ? _t('Je post staat erop.') : post || verhaal ? (n ? _t('Alles is geplaatst en verstuurd.') : _t('Je post en je verhaal staan erop.')) : n === 1 ? _t('Streakr verstuurd!') : _t('Streakr verstuurd naar {0} vrienden!', n)));
        } catch (e) { sending = false; if (zeg) X.toast(zeg); err.textContent = e?.code ? X.fbErr(e) : e?.message || _t('Dat lukte niet.'); for (const [u, x] of rijen) x.cb.checked = picked.has(u); for (const [x, aan] of [[postRij, opPost], [vhRij, opVh]]) if (x) x.querySelector('input').checked = aan; teken(); }
      };
      tekenNaar = teken;
      const waas = h('div', { class: 'fbw-waas' }); waas.style.backgroundImage = `url(${mini(48).toDataURL('image/jpeg', .7)})`;
      kader(h, root, { kop: _t('Waar moet hij heen?'), terug: () => { if (!sending) { tekenNaar = null; stepEdit(); } }, cls: 'stuur', rechts: mini(120, 'fbw-mini'), beeld: h('div', { class: 'fbw-beeld' }, waas, mini(1280, 'fbw-heel')), zij: h('div', { class: 'fbw-naar' }, lijst), voet: h('div', { class: 'fbw-voet' }, err, gek, h('div', { class: 'fbw-knop' }, btn)) }); teken();
    }

    /* stap 3: kies vrienden en verstuur */
    function stepSend() {
      const list = h('div', { class: 'stk-pick' });
      const btn = h('button', { class: 'glow wide', type: 'button' });
      const err = h('p', { class: 'err' });
      const refresh = () => { btn.disabled = sending || !picked.size; btn.textContent = sending ? _t('Versturen…') : picked.size ? _t('Versturen naar {0} {1}', picked.size, picked.size === 1 ? _t('vriend') : _t('vrienden')) : _t('Kies een vriend'); };
      const sorted = [...friends].sort((a, b) => aliveCount(b.id) - aliveCount(a.id) || X.otherName(a).localeCompare(X.otherName(b)));
      for (const f of sorted) {
        const uid = X.otherId(f), c = aliveCount(f.id);
        const cb = h('input', { type: 'checkbox' }); cb.checked = picked.has(uid);
        const row = h('label', { class: 'stk-pickrow' },
          X.avatar(uid, X.otherName(f), 40, true, true),
          h('span', { class: 'item-text' }, h('b', { text: X.otherName(f) }), c ? h('small', { text: _t('{0} dagen streak', c) }) : h('small', { text: _t('Nog geen streak') })),
          c ? h('span', { class: 'stk-count sm' }, String(c), h('img', { src: FLAME, alt: '' })) : null, cb);
        cb.addEventListener('change', () => { cb.checked ? picked.add(uid) : picked.delete(uid); refresh(); });
        list.append(row);
      }
      btn.onclick = async () => {
        if (sending || !picked.size) return;
        sending = true; err.textContent = ''; refresh();
        try {
          const foto = await maakFoto();
          const n = await sendSnaps([...picked].map(u => friends.find(f => X.otherId(f) === u)).filter(Boolean), foto);
          close(); if (n) X.toast(n === 1 ? _t('Streakr verstuurd!') : _t('Streakr verstuurd naar {0} vrienden!', n));
        } catch (e) { sending = false; err.textContent = e.message || X.fbErr(e); refresh(); }
      };
      refresh();
      root.replaceChildren(topBar(_t('Versturen naar'), stepEdit),
        h('div', { class: 'stk-send' }, list),
        h('div', { class: 'stk-cam-foot' }, err,
          h('p', { class: 'hint', text: _t('{0} en kunnen hem 1x bekijken (Infinitum+ 2x, Prime 3x); opnieuw kijken kan tot 24 uur na het openen.{1}', (storageMode() === 'cloudinary' ? _t('Je vrienden zien de foto in goede kwaliteit') : _t('Je vrienden zien de foto in lagere kwaliteit')), (MY.on ? _t(' Zelf kun je hem {0} terugkijken.', keepText(MY.hours)) : '')) }), btn));
    }

    async function maakFoto() {
      const viaCloud = storageMode() === 'cloudinary';
      const out = await exportImage(plat(base, lagen), cap, capPos, viaCloud);
      let img, src;
      if (viaCloud) { img = await X.uploadMedia(out.blob, 'image/jpeg'); src = 'cld'; } else { img = out.url; src = 'data'; }
      return { img, src, w: out.w, h: out.h, music: muziek };
    }
    async function sendSnaps(targets, { img, src, w, h: hh, music }, gelukt) {
      let ok = 0;
      for (const f of targets) {
        const ref = doc(collection(db, 'snaps'));
        const b = writeBatch(db);
        b.set(ref, { from: myUid(), to: X.otherId(f), pair: f.id, name: S.profile?.username || _t('Onbekend'), createdAt: serverTimestamp(), src, img, w, h: hh, secs, views: 0, state: 'new', ...(music && (!VH.on || VH.snapMuziek()) ? { music: JSON.stringify(music) } : {}), ...(o.bijPost && X.otherId(f) === preUid ? { post: o.bijPost } : {}) });   // bijPost = een reactie op een post van diegene op de Feed
        await b.commit();
        ok++; gelukt?.(f);
        registerSend(f).catch(e => console.warn('Streak bijwerken mislukt:', e));
        X.pushPing({ type: 'streakr', sid: ref.id });
      }
      loadMine();
      return ok;
    }

    if (bw || o.foto) { base = bw ? bw.base : o.foto; stepEdit(); } else if (o.bestand) fromFile(o.bestand); else if (o.tekst) stepTekst(); else stepCamera();
  }

  /* ---------------- de Streakr-pagina ---------------- */
  const flameImg = (cls = '') => h('img', { class: 'stk-fl ' + cls, src: FLAME, alt: 'streak' });

  function riskText(st, uid, name) {
    const t = dayStr(), me = myUid(), left = hoursLeft();
    const when = left < 1 ? _t('minder dan een uur') : _t('nog {0} uur', Math.floor(left));
    if (st.d?.sent?.[me] === t) return _t('⏳ wacht op {0} · {1}', name, when);
    if (st.d?.sent?.[uid] === t) return _t('⏳ jij bent aan de beurt · {0}', when);
    return _t('⏳ stuur vandaag een streakr · {0}', when);
  }

  // v2.3.0: één nette herstel-knop (icoon + tekst) voor de pagina
  const restoreBtn = (f, n, cls, text, title) => {
    const b = h('button', { class: 'stk-restore' + (cls ? ' ' + cls : ''), type: 'button', title, onclick: (e) => { e.stopPropagation(); restore(f); } });
    b.append(h('span', { class: 'stk-ric', html: IC.undo, 'aria-hidden': 'true' }), h('span', { text }));
    return b;
  };
  function stateEl(f, st, uid, name) {
    const out = [];
    if (st.kind === 'alive') {
      out.push(h('span', { class: 'stk-count' + (st.count >= 100 ? ' hot' : ''), title: _t('{0} dagen streak', st.count) }, String(st.count), flameImg()));
      if (st.gap === 1 && hoursLeft() <= SAND_H) out.push(h('span', { class: 'stk-risk', text: riskText(st, uid, name) }));
      if (st.lost > 0) out.push(restoreBtn(f, st.lost, 'sm', `+${st.lost} herstellen`, _t('{0} dagen van je vorige streak erbij tellen', st.lost)));
    } else if (st.kind === 'lost') {
      out.push(h('span', { class: 'stk-tag red', text: _t('Afgelopen') }));
      out.push(restoreBtn(f, st.lost, '', _t('{0} dagen herstellen', st.lost), _t('Je streak van {0} dagen terugzetten', st.lost)));
    } else out.push(h('span', { class: 'stk-tag dim', text: _t('Begin een streak!') }));
    return h('div', { class: 'stk-state' }, out);
  }

  function metaText(uid) {
    const o = lastOut(uid); if (!o) return '';
    return `↗ ${o.state === 'new' ? _t('Verzonden') : _t('Geopend')} · ${ago(o.t)}`;
  }

  function rowEl(f) {
    const uid = X.otherId(f), name = X.otherName(f), st = stateOf(f.id);
    const ins = unopenedFrom(uid), rep = ins.length ? null : replayable(uid), meta = metaText(uid);
    const acts = h('div', { class: 'stk-acts' });
    if (ins.length) acts.append(h('button', { class: 'stk-open', type: 'button', text: ins.length > 1 ? _t('Open ({0})', ins.length) : _t('Open'), onclick: (e) => { e.stopPropagation(); openSnap(ins[0]); } }));
    else if (rep) acts.append(h('button', { class: 'stk-replay', type: 'button', text: _t('Opnieuw ({0}x)', maxViews() - rep.views), onclick: (e) => { e.stopPropagation(); openSnap(rep); } }));
    acts.append(
      h('button', { class: 'stk-cbtn cam', type: 'button', html: IC.cam, title: _t('Streakr sturen'), 'aria-label': _t('Streakr sturen naar {0}', name), onclick: (e) => { e.stopPropagation(); begin(e.currentTarget, uid); } }));
    return h('div', {
      class: 'stk-row' + (ins.length ? ' new' : ''), tabindex: 0,
      onclick: (e) => { if (e.target.closest('.avatar') || !ins.length) return; openSnap(ins[0]); }
    },
      X.dotted(uid, name, 50),
      h('div', { class: 'stk-mid' },
        h('div', { class: 'stk-line' }, h('b', { class: 'stk-name', text: name }), stateEl(f, st, uid, name)),
        meta ? h('small', { class: 'stk-meta', text: meta }) : null),
      acts);
  }

  const rankRank = (f) => { const s = stateOf(f.id); return s.kind === 'alive' ? 3 : s.kind === 'lost' ? 2 : 1; };
  function fill() {
    const list = $('#stkList'); if (!list) return;
    const friends = [...X.accepted()].sort((a, b) =>
      (unopenedFrom(X.otherId(b)).length ? 1 : 0) - (unopenedFrom(X.otherId(a)).length ? 1 : 0)
      || rankRank(b) - rankRank(a) || aliveCount(b.id) - aliveCount(a.id) || X.otherName(a).localeCompare(X.otherName(b)));
    X.loadProfiles(friends.map(X.otherId));
    list.replaceChildren(...(friends.length ? friends.map(rowEl) : [h('p', { class: 'stk-empty' }, _t('Je hebt nog geen vrienden. Voeg iemand toe bij '), h('a', { href: '#', onclick: (e) => { e.preventDefault(); X.setTab('friends'); } }, _t('Vrienden')), _t(' om streaks te starten.'))]));
    const tools = $('#stkTools');
    if (tools) {
      // v2.3.0: alleen de knop voor een nieuwe streakr; je herstellers (pb136) staan nu als teller onder de uitleg
      // met verhalen: de ronde plus rechtsonder
      if (!X.verhaal().on) tools.replaceChildren(h('button', { class: 'glow sm', type: 'button', onclick: (e) => begin(e.currentTarget), html: _t('{0}Nieuwe streakr', IC.cam) }));
    }
    const ul = $('#stkUitleg'); if (ul) ul.hidden = friends.filter((f) => aliveCount(f.id) > 0).length > 1;   // de uitleg is voor wie nog moet beginnen
    fillStats(friends);
    X.verhaal().rij(); $('#vhScore')?.replaceChildren(...[X.verhaal().on && badge(myUid())].filter(Boolean));
    fillMine();
    fillTop();
  }

  // v2.3.0: drie tellers bovenaan (actieve streaks, langste streak, nieuwe streakrs)
  function fillStats(friends) {
    const box = $('#stkStats'); if (!box) return;
    let alive = 0, best = 0, fresh = 0;
    for (const f of friends) { const n = aliveCount(f.id); if (n > 0) alive++; if (n > best) best = n; fresh += unopenedFrom(X.otherId(f)).length; }
    const stat = (cls, n, label, fl) => h('div', { class: 'stk-stat ' + cls }, h('b', {}, String(n), fl ? flameImg() : null), h('small', { text: label }));
    const tiles = [stat('alive', alive, alive === 1 ? _t('Actieve streak') : _t('Actieve streaks')), stat('best', best, _t('Langste streak'), true), stat('fresh' + (fresh ? ' on' : ''), fresh, fresh === 1 ? _t('Nieuwe streakr') : _t('Nieuwe streakrs'))];
    // pb136: herstellers (gratis met Prime + gekocht) en kopen met Sparks, als vierde teller
    const shop = X.sparksOn?.();
    if (X.tierAtLeast('prime') || shop || ST.bought) {
      const n = restoresLeft();
      const t = h('div', { class: 'stk-stat rest' + (n ? '' : ' empty'), title: (X.tierAtLeast('prime') ? _t('Herstellers: 3 als Prime-lid, +1 bij 100, 300, 500, 700… dagen streak') : _t('Herstellers')) + (ST.bought ? _t('; {0} gekocht met Sparks', ST.bought) : '') },
        h('b', {}, h('span', { class: 'stk-ric', html: IC.undo, 'aria-hidden': 'true' }), String(n)),
        h('span', { class: 'stk-stat-foot' }, h('small', { text: n === 1 ? _t('Hersteller') : _t('Herstellers') }),
          shop ? h('button', { class: 'stk-buy', type: 'button', text: _t('Kopen'), title: _t('Streak-herstellers kopen in de Sparks-shop met Sparks'), onclick: () => X.goRestorerShop() }) : null));
      tiles.push(t);
    }
    box.style.setProperty('--n', tiles.length);
    box.replaceChildren(...tiles);
  }

  function fillTop() {
    const box = $('#stkTop'); if (!box) return;
    const list = ST.top.list, me = myUid();
    if (!list.length) { box.replaceChildren(h('p', { class: 'stk-empty', text: ST.top.at ? _t('Nog niemand in de top 10. Start een streak en sta hier als eerste!') : _t('Laden…') })); return; }
    box.replaceChildren(...list.map((e, i) => {
      const [a, b] = e.users, mine = e.users.includes(me);
      return h('div', { class: 'stk-top-card' + (mine ? ' mine' : '') + (i < 3 ? ' p' + (i + 1) : ''), title: _t('{0} & {1}: {2} dagen', nameIn(e, a), nameIn(e, b), e.count) },
        h('span', { class: 'stk-rank', text: String(i + 1) }),
        h('span', { class: 'stk-pair' }, X.avatar(a, nameIn(e, a), 38, true, true), X.avatar(b, nameIn(e, b), 38, true, true)),
        h('span', { class: 'stk-top-names' }, h('b', { text: nameIn(e, a) }), h('b', { text: nameIn(e, b) })),
        h('span', { class: 'stk-count sm' + (e.count >= 100 ? ' hot' : '') }, String(e.count), flameImg()));
    }));
  }

  /* Je plek op de Streakr-pagina onthouden zolang er een streakr (of de camera) open is. Springt de lijst intussen of vlak na het sluiten weg
     (opnieuw getekend, of een iPhone die naar boven rolt als je bovenaan op het kruisje tikt), dan gaat hij terug. Scrol je zelf, dan houdt dit meteen op. */
  let plek = null;
  function onthoud() { const e = $('.stk-scroll'), al = plek?.top; plek?.stop(); plek = e ? { top: al ?? e.scrollTop, stop: () => {} } : null; }
  function terugNaar() {
    const p = plek; if (!p) return; const zet = () => { const e = $('.stk-scroll'); if (plek === p && e && Math.abs(e.scrollTop - p.top) > 1) e.scrollTo({ top: p.top, behavior: 'instant' }); };
    const T = ['touchmove', 'wheel', 'keydown', 'pointerdown'], klok = setInterval(zet, 60), los = setTimeout(() => p.stop(), 1400);
    p.stop = () => { clearInterval(klok); clearTimeout(los); T.forEach((n) => removeEventListener(n, p.stop, true)); if (plek === p) plek = null; };
    setTimeout(() => { if (plek === p) T.forEach((n) => addEventListener(n, p.stop, { capture: true, passive: true })); }, 0); zet();
  }
  function render() {
    const stats = () => h('div', { id: 'stkStats', class: 'stk-stats' });
    $('#main').replaceChildren(h('div', { class: 'stk' },
      h('div', { class: 'stk-scroll' }, h('div', { class: 'stk-wrap' },
        h('div', { class: 'stk-head' }, flameImg('big'), h('h2', { class: 'stk-logo', text: _t('STREAKR') }), h('span', { id: 'vhScore' }), h('div', { class: 'stk-tools', id: 'stkTools' })),
        // met verhalen: eerst de vier blokjes, dan de verhalen, dan de uitleg
        ...(X.verhaal().on ? [stats(), h('div', { class: 'vh-rij', hidden: true })] : []),
        h('p', { class: 'stk-sub', id: 'stkUitleg', hidden: true, text: _t('Stuur elke dag allebei minstens één streakr om je streak te houden. Op de pc stuur je screenshots, afbeeldingen of een foto met je webcam, op je telefoon foto’s. Je kunt ze 1x bekijken (Infinitum+ 2x, Prime 3x); opnieuw kijken kan tot 24 uur na het openen.') }),
        X.verhaal().on ? null : stats(),
        h('section', { class: 'stk-main' }, h('div', { id: 'stkMine', class: 'stk-mine', hidden: true }), h('h3', { class: 'stk-h', text: _t('Jouw streaks') }), h('div', { id: 'stkList', class: 'stk-list' })),
        // v2.3.0: op een breed scherm staat de Top 10 rechts naast de rest (helemaal zichtbaar); op je telefoon eerst je eigen streaks en daaronder de Top 10
        h('section', { class: 'stk-side' }, h('h3', { class: 'stk-h top', text: _t('Top 10') }), h('div', { id: 'stkTop', class: 'stk-topstrip' })))), X.verhaal().on ? X.maakKnop() : null));
    fill(); loadMine();
    if (plek) $('.stk-scroll').scrollTop = plek.top;
    loadTop().then(() => { if (S.tab === 'streakr') fillTop(); });
  }

  /* ---------------- streakrs als blokje in de chat (zoals Snapchat) ---------------- */
  function decorateChat() {
    const list = $('#msgList'), c = S.chat;
    if (!list || !c || c.type !== 'dm') return;
    list.querySelectorAll('.stk-msg').forEach(e => e.remove());
    const info = X.dmInfo(c.id); if (!info) return;
    const uid = info.uid, now = Date.now(), max = maxViews(), items = [];
    for (const s of ST.snapsIn) {
      if (s.from !== uid) continue;
      const fresh = s.state === 'new' && s.img && !(s.views > 0);
      if (!fresh && !(s.o && now - s.o < CHAT_TTL)) continue;        // geopend: 24 uur na openen weg
      items.push({ s, mine: false, fresh, again: !fresh && s.img && s.views > 0 && s.views < max && inReplay(s) });
    }
    for (const s of ST.snapsOut) {
      if (s.to !== uid) continue;
      const opened = !!s.o || s.state !== 'new';
      if (opened ? !(s.o && now - s.o < CHAT_TTL) : now - s.t > 3 * 864e5) continue;
      items.push({ s, mine: true, opened });
    }
    if (!items.length) return;
    items.sort((a, b) => a.s.t - b.s.t);
    const msgs = [...list.querySelectorAll('.msg[data-ts]:not(.stk-msg)')];
    for (const it of items) {
      const { s } = it;
      let label, sub, cls = 'stk-chat';
      if (!it.mine) {
        if (it.fresh) { label = _t('Streakr'); sub = _t('Tik om te openen'); cls += ' new'; }
        else if (it.again) { label = _t('Streakr geopend'); sub = _t('Opnieuw kijken ({0}x)', maxViews() - s.views); cls += ' again'; }
        else { label = _t('Streakr geopend'); sub = ago(s.o); cls += ' done'; }
      } else { label = it.opened ? _t('Streakr geopend') : _t('Streakr verzonden'); sub = ago(it.opened && s.o ? s.o : s.t); cls += it.opened ? ' done' : ' sent'; }
      const own = it.mine ? mine().find(m => m.to.some(x => x.s === s.id)) : null;   // pb316: je eigen streakr terugkijken
      if (own) { sub += _t(' · Terugkijken'); cls += ' look'; }
      const btn = h('button', { class: cls, type: 'button', disabled: it.mine ? !own : !(it.fresh || it.again) },
        h('img', { src: FLAME, alt: '' }), h('span', { class: 'stk-chat-t' }, h('b', { text: label }), h('small', { text: sub })));
      if (!it.mine && (it.fresh || it.again)) btn.onclick = () => openSnap(s);
      if (own) btn.onclick = () => openMine(own.id);
      const el = h('div', { class: 'msg stk-msg ' + (it.mine ? 'mine' : 'theirs'), 'data-ts': s.t, 'data-sid': s.id }, h('div', { class: 'msg-body' }, h('div', { class: 'bwrap' }, btn)));
      const next = msgs.find(m => +m.dataset.ts > s.t);
      next ? list.insertBefore(el, next) : list.append(el);
    }
    if (c.stick !== false && list.scrollHeight - list.scrollTop - list.clientHeight < 200) list.scrollTop = list.scrollHeight;
  }

  // klik op "Gereageerd op streakr" in een bericht: ga naar het streakr-blokje in de chat (dat blijft 24 uur na openen staan)
  function jumpToSnap(id) {
    const el = document.querySelector(`#msgList .stk-msg[data-sid="${CSS.escape(String(id))}"]`);
    if (!el) { X.toast(_t('Die streakr staat er niet meer. Streakrs verdwijnen 24 uur na het openen.')); return; }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  }

  /* ---------------- admin: streaks van mensen aanpassen en herstellen (v0.1) ---------------- */
  // Moderators kunnen het aantal dagen van een streak instellen en een afgelopen streak herstellen, ook als de 3 dagen al voorbij zijn
  // en zonder dat het een hersteller van de gebruiker kost. Firestore: rechtstreeks (regels: alleen moderators). PocketBase: via /api/admin-streak.
  async function adminWrite(pair, fields) {
    if (BACKEND === 'pocketbase') { await pbCall('/api/admin-streak', { pair, set: fields }); return; }
    await updateDoc(doc(db, 'streaks', pair), { ...fields, updatedAt: serverTimestamp() });
  }
  // wat er moet veranderen voor "zet het aantal op n" of "herstel" (de dag wordt gisteren als de streak niet meer loopt: vandaag weer allebei sturen)
  function adminPatch(d, how, n) {
    const raw = stateFrom(d, true), yesterday = dayStr(Date.now() - 864e5);
    if (how === 'set') {
      const p = { count: n, best: Math.max(d.best || 0, n), lost: raw.kind === 'alive' ? (d.lost || 0) : 0 };
      if (n > 0 && raw.kind !== 'alive') p.day = yesterday;
      return p;
    }
    const stale = d.count >= 2 && raw.kind === 'lost';             // verlopen maar nog niet afgesloten
    const lost = stale ? d.count : (d.lost || 0), cnt = stale ? 0 : (d.count || 0), total = cnt + lost;
    const p = { count: total, lost: 0, best: Math.max(d.best || 0, total) };
    if (!(cnt > 0)) p.day = yesterday;
    return p;
  }
  function buildStreakEditor() {
    const box = h('section', { class: 'adm-card stk-ad' });
    const search = h('input', { class: 'inp', type: 'search', placeholder: _t('Zoek een gebruiker (naam of user-ID)…'), autocomplete: 'off', 'aria-label': _t('Gebruiker zoeken') });
    const picks = h('div', { class: 'stk-ad-picks' });
    const out = h('div', { class: 'stk-ad-list' });
    let cur = null, rows = [], busy = false, seq = 0;

    const whoName = (d, uid) => { const o = (d.users || []).find(u => u !== uid); return X.PROF[o]?.username || d.names?.[o] || o || _t('Onbekend'); };
    async function load(uid) {
      const my = ++seq; cur = uid;
      out.replaceChildren(h('p', { class: 'hint', text: _t('Laden…') }));
      try {
        const snap = await getDocs(query(collection(db, 'streaks'), where('users', 'array-contains', uid)));
        if (my !== seq) return;
        rows = snap.docs.map(x => ({ id: x.id, ...x.data() })).sort((a, b) => (b.count || 0) - (a.count || 0) || (b.lost || 0) - (a.lost || 0));
        X.loadProfiles(rows.flatMap(r => r.users || []));
        paintRows();
      } catch (e) { if (my === seq) out.replaceChildren(h('p', { class: 'hint', text: e?.code ? X.fbErr(e) : (e?.message || _t('Laden mislukt.')) })); }
    }
    async function apply(r, how, n, btns) {
      if (busy) return; busy = true; btns.forEach(b => { b.disabled = true; });
      try {
        await adminWrite(r.id, adminPatch(r, how, n));
        X.toast(how === 'set' ? _t('Streak met {0} staat nu op {1} dagen.', whoName(r, cur), n) : _t('Streak is hersteld.'));
        busy = false; await load(cur);
      } catch (e) { busy = false; btns.forEach(b => { b.disabled = false; }); X.toast(e?.code ? X.fbErr(e) : (e?.message || _t('Opslaan mislukt.'))); }
    }
    // v2.3.0: een rij per streak, alles op vaste plekken: wie + status, vlammetje, dagen (- / + / typen, Opslaan pas als je iets verandert), herstellen
    function card(r) {
      const raw = stateFrom(r, true), win = stateFrom(r, false), shown = raw.kind === 'alive' ? raw.count : 0;
      const num = h('input', { class: 'stk-ad-in', type: 'number', min: 0, max: 100000, step: 1, value: String(shown), inputmode: 'numeric', 'aria-label': _t('Aantal dagen') });
      const save = h('button', { class: 'glow sm stk-ad-save', type: 'button', text: _t('Opslaan'), disabled: true });
      const btns = [save];
      const val = () => Math.floor(Number(num.value));
      const sync = () => { const n = val(); save.disabled = busy || !Number.isFinite(n) || n === shown; };
      const bump = (d) => { const n = Math.max(0, Math.min(100000, (Number.isFinite(val()) ? val() : shown) + d)); num.value = String(n); sync(); };
      const doSave = () => {
        const n = val();
        if (!Number.isFinite(n) || n < 0 || n > 100000) { X.toast(_t('Vul een aantal dagen in tussen 0 en 100000.')); return; }
        if (n === shown) return;
        apply(r, 'set', n, btns);
      };
      num.addEventListener('input', sync);
      num.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } else if (e.key === 'Escape') { num.value = String(shown); sync(); } });
      save.onclick = doSave;
      const minus = h('button', { class: 'stk-ad-stepb', type: 'button', html: IC.minus, 'aria-label': _t('Een dag minder'), onclick: () => bump(-1) });
      const plus = h('button', { class: 'stk-ad-stepb', type: 'button', html: IC.plus, 'aria-label': _t('Een dag meer'), onclick: () => bump(1) });
      btns.push(minus, plus);
      const edit = h('div', { class: 'stk-ad-edit' }, h('div', { class: 'stk-ad-step' }, minus, num, h('span', { class: 'stk-ad-unit', text: _t('dagen') }), plus), save);
      let fix;
      if (raw.lost > 0) {
        fix = h('button', { class: 'stk-restore', type: 'button', title: _t('Kost de gebruiker geen hersteller en kan ook na 3 dagen') },
          h('span', { class: 'stk-ric', html: IC.undo, 'aria-hidden': 'true' }), h('span', { text: _t('+{0} herstellen', raw.lost) }));
        btns.push(fix); fix.onclick = () => apply(r, 'restore', 0, btns);
      } else fix = h('span', { class: 'stk-ad-nofix', text: raw.kind === 'alive' ? _t('Niets te herstellen') : '' });
      // pb158: een kaart per streak: wie, hoeveel dagen (met vlammetje), de status en de knoppen
      const other = (r.users || []).find(u => u !== cur);
      const state = raw.kind === 'alive' ? 'aan' : raw.kind === 'lost' ? 'uit' : 'geen';
      const pill = raw.kind === 'alive' ? ['ok', _t('Loopt')] : raw.kind === 'lost' ? (win.kind === 'lost' ? ['warn', _t('Afgelopen · kan zelf nog herstellen')] : ['bad', _t('Afgelopen · alleen via jou')]) : ['dim', _t('Geen streak')];
      const extra = [raw.kind === 'alive' && raw.lost > 0 ? `+${raw.lost} herstelbaar` + (win.lost > 0 ? '' : _t(' (alleen via jou)')) : '', raw.kind === 'lost' ? _t('was {0} dagen', raw.lost) : '', r.best ? `record ${r.best}` : ''].filter(Boolean).join(' · ');
      return h('div', { class: 'stk-ad-row is-' + state },
        X.avatar(other, whoName(r, cur), 40, true, true),
        h('div', { class: 'stk-ad-who' }, h('b', { text: whoName(r, cur) }), h('span', { class: 'stk-ad-st' }, h('span', { class: 'stk-ad-pill ' + pill[0], text: pill[1] }), extra ? h('small', { text: extra }) : null)),
        h('span', { class: 'stk-ad-count', title: raw.kind === 'alive' ? _t('{0} dagen', raw.count) : _t('Geen lopende streak') }, h('b', { text: String(shown) }), h('img', { src: FLAME, alt: '' })),
        edit, fix);
    }
    function paintRows() {
      if (!cur) { out.replaceChildren(); return; }
      const u = X.adminUsers().find(x => x.uid === cur);
      out.replaceChildren(
        h('div', { class: 'stk-ad-cur' }, X.avatar(cur, u?.username || X.PROF[cur]?.username || cur, 28, true),
          h('b', { text: _t('Streaks van {0}', u?.username || X.PROF[cur]?.username || cur) }), h('small', { text: rows.length === 1 ? _t('1 streak') : _t('{0} streaks', rows.length) }),
          h('button', { class: 'ghost sm', type: 'button', text: _t('Andere gebruiker'), onclick: () => { cur = null; rows = []; paintRows(); search.focus(); } })),
        ...(rows.length ? rows.map(card) : [h('p', { class: 'stk-ad-empty', text: _t('Deze gebruiker heeft nog geen streaks.') })]));
    }
    function paintPicks() {
      const q = search.value.trim().toLowerCase();
      if (!q) { picks.replaceChildren(); return; }
      const hits = X.adminUsers().filter(u => String(u.username || '').toLowerCase().includes(q) || String(u.uid).toLowerCase().includes(q)).slice(0, 8);
      picks.replaceChildren(...(hits.length ? hits.map(u => h('button', { class: 'stk-ad-pick', type: 'button', onclick: () => { search.value = ''; paintPicks(); load(u.uid); } },
        X.avatar(u.uid, u.username, 32, true), h('span', { class: 'item-text' }, h('b', { text: u.username || u.uid }), h('small', { text: u.uid })), h('span', { class: 'stk-ad-go', text: _t('Kiezen') }))) : [h('p', { class: 'stk-ad-empty', text: _t('Niemand gevonden.') })]));
    }
    search.addEventListener('input', paintPicks);
    box.append(
      admHead(IC.flame, _t('Streaks aanpassen en herstellen'), _t('Zoek iemand en pas het aantal dagen aan, of herstel een afgelopen streak. Gebruikers kunnen zelf maar {0} dagen na het einde herstellen; jij kunt dat altijd, zonder dat het hun herstellers kost.', RESTORE_DAYS)),
      h('div', { class: 'stk-ad-search' }, search), picks, out);
    return box;
  }

  /* ---------------- admin: waar gaan streakr-foto's heen? ---------------- */
  // pb158: kop van een kaart in Admin -> Streakr (icoon, titel, uitleg)
  const admHead = (ic, title, d) => h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: title }), h('small', { text: d })));
  function buildAdmin() {
    return h('div', { class: 'adm-cards' }, buildStreakEditor(), X.opslagWijs('Hoe foto’s van Streakrs worden opgeslagen, staat bij Opslag.', 'streakr'));
  }
  // staat in Admin -> Opslag
  function buildStorageAdmin() {
    const box = h('section', { class: 'panel stg-card stk-ad' });
    const note = h('p', { class: 'stk-ad-note' });
    let saving = false;
    const DBN = BACKEND === 'pocketbase' ? _t('PocketBase') : _t('Firestore');   // pb20: de waarde in de database blijft 'firestore' (oude keuzes blijven werken), alleen de tekst past zich aan
    const OPTS = [
      ['cloudinary', _t('Cloudinary: goede kwaliteit'), _t('Foto’s tot 1280 px en scherp. Het bestand staat bij Cloudinary; in {0} staat alleen het adres.', DBN)],
      ['firestore', _t('{0}: lage kwaliteit', DBN), _t('Foto’s tot 640 px en sterk verkleind (ongeveer 150 kB), rechtstreeks in {0}. Cloudinary is dan niet nodig.', DBN)]
    ];
    const paint = () => {
      if (!box.isConnected && box.dataset.mounted) { ST.cfgSubs.delete(paint); return; }
      box.dataset.mounted = '1';
      const now = storageMode();
      const rows = OPTS.map(([val, title, desc]) => {
        const off = val === 'cloudinary' && !X.cloudOn;
        const rb = h('input', { type: 'radio', name: 'stkStorage', value: val });
        rb.checked = now === val; rb.disabled = saving || off;
        rb.addEventListener('change', async () => {
          if (!rb.checked || saving) return;
          saving = true; paint();
          try {
            await setDoc(doc(db, 'config', 'streakr'), { storage: val, updatedAt: serverTimestamp(), by: myUid() });
            X.toast(val === 'cloudinary' ? _t('Streakrs gaan nu via Cloudinary (goede kwaliteit).') : _t('Streakrs gaan nu via {0} (lage kwaliteit).', DBN));
          } catch (e) { X.toast(e?.code ? X.fbErr(e) : (e?.message || _t('Opslaan mislukt.'))); }
          saving = false; paint();
        });
        return h('label', { class: 'stk-ad-opt' + (off ? ' off' : '') + (rb.checked ? ' on' : '') }, rb,
          h('span', { class: 'item-text' }, h('b', { text: title }), h('small', { text: off ? _t('Nog niet ingesteld: vul CLOUDINARY_CLOUD en CLOUDINARY_PRESET in js/firebase.js in.') : desc })), h('i', { 'aria-hidden': 'true' }));
      });
      note.textContent = ST.cfg.storage ? _t('Dit geldt voor iedereen, voor alle streakrs die vanaf nu worden verstuurd. Eerder verstuurde streakrs blijven zoals ze zijn.') : _t('Er is nog niets gekozen: standaard gaat het via {0}', (X.cloudOn ? _t('Cloudinary.') : _t('{0} (Cloudinary is niet ingesteld).', DBN)));
      box.replaceChildren(h('p', { class: 'stk-ad-note', text: _t('Kies hoe streakr-foto’s van iedereen worden opgeslagen en hoe scherp ze zijn.') }), h('div', { class: 'stk-ad-opts', role: 'radiogroup', 'aria-label': _t('Opslag van streakr-foto’s') }, ...rows), note);
    };
    ST.cfgSubs.add(paint);
    paint();
    return box;
  }

  // kleine camera-knop voor in de kop van een DM
  const cameraBtn = (uid) => h('button', { class: 'icon-btn', type: 'button', html: IC.cam, title: _t('Streakr sturen'), 'aria-label': _t('Streakr sturen'), onclick: (e) => begin(e.currentTarget, uid) });

  // streak-teller + nieuw-streakr-blokje naast een vriend in de DM-lijst
  function chip(friendId, friendUid) {
    const st = stateOf(friendId), nw = unopenedFrom(friendUid).length;
    if (st.kind !== 'alive' && !nw) return null;
    const kids = [];
    if (nw) kids.push(h('i', { class: 'stk-new', title: _t('Nieuwe streakr') }));
    if (st.kind === 'alive') kids.push(String(st.count), h('img', { src: FLAME, alt: 'streak' }), st.gap === 1 && hoursLeft() <= SAND_H ? h('em', { text: '⏳', title: _t('Stuur vandaag nog een streakr') }) : null);
    return h('span', { class: 'stk-chip' + (st.kind === 'alive' && st.gap === 1 && hoursLeft() <= SAND_H ? ' risk' : ''), title: st.kind === 'alive' ? _t('{0} dagen streak', st.count) : _t('Nieuwe streakr') }, kids);
  }

  function onUnfriend(id) { deleteDoc(doc(db, 'streaks', id)).catch(() => {}); }

  return { count: (id) => { const s = stateOf(id); return s.kind === 'alive' ? s.count : 0; }, start, stop, render, fill, decorateChat, jumpToSnap, buildAdmin, fotoOpslag: buildStorageAdmin, openCamera, begin, openSnap, loadTop, rankOf, badge, chip, cameraBtn, onUnfriend, paintBadge, unopenedCount: () => unopened().length };
}
