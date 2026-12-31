import { _t } from './i18n.js?v=1.0.117';
import { eigenVan, eigenIc, isEigen } from './spellen.js?v=1.0.28';
/* Games (pb306): wat je speelt, je speeltijd en de Games-badge.
   - Herkennen doet de desktopapp (desktop/games.js, vanaf 1.1.32); die geeft alleen de naam van de game. Dit bestand meldt dat elke minuut aan de server
     (POST /api/games). De server telt de tijd en zet `game` op je aanwezigheid; wie dat ziet regelt de server (Instellingen -> Privacy, standaard je vrienden).
   - Per computer (localStorage): of herkennen aan staat, zelf toegevoegde programma's en games die je nooit wilt laten zien.
   - Het plaatje van een game (pb310) komt van Steam of de App Store; de server zoekt het adres op. Is er geen, dan een blokje met een vraagteken.
   Een server zonder pb306 kent /api/games niet: dan doet dit niets en zie je er ook niets van. */
const LS = 'inf-games', BEAT = 60000, CACHE = 120000;
const IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 6.5h9a5 5 0 0 1 4.9 4l1 4.7a2.6 2.6 0 0 1-4.6 2.1l-1.6-2.1H7.8l-1.6 2.1a2.6 2.6 0 0 1-4.6-2.1l1-4.7a5 5 0 0 1 4.9-4z"/><path d="M8.2 9.2v3.4M6.5 10.9h3.4"/><path d="M15 9.8h.01M17.2 12h.01" stroke-width="2.6"/></svg>';
export const GAME_IC = IC;
const nf = (n) => Number(n).toLocaleString('nl-NL');
/* 5 min, 1 uur 20 min, 12,5 uur, 340 uur (voor quests) */
export function playTime(ms) {
  const m = Math.floor(ms / 60000); if (m < 60) return m + _t(' min');
  const u = m / 60; if (u < 10) { const r = m % 60; return Math.floor(u) + _t(' uur') + (r ? ' ' + r + _t(' min') : ''); }
  return (u < 100 ? (Math.floor(u * 10) / 10).toLocaleString('nl-NL') : nf(Math.floor(u))) + _t(' uur');
}
/* Speeltijd op je profiel en bij de Games-badge: net als bij muziek (3,3 uur; vanaf 100 uur zonder komma). Quests houden uren en minuten (playTime). */
const speelTijd = (ms) => { const m = Math.floor(ms / 60000), u = m / 60; return m < 60 ? m + _t(' min') : (u >= 100 ? Math.floor(u) : u).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + _t(' uur'); };
const slug = (n) => String(n || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u2122\u00ae\u00a9'\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
// een vaste kleur per game voor het blokje met het vraagteken
const hue = (s) => { let n = 0; for (const c of String(s)) n = (n * 31 + c.codePointAt(0)) % 360; return n; };
const VRAAG = '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 8.6a4.1 4.1 0 1 1 6.3 3.4c-1.5 1-2.3 1.7-2.3 3.2"/><path d="M12 19.6h.01" stroke-width="3.4"/></svg>';   // geen plaatje bekend

export function createGames(X) {
  const { h, S, CFG, toast, pbCall } = X, D = () => window.infinitumDesktop?.games || null;
  const st = { on: false, cur: null, since: 0, timer: 0, bound: false, started: false, busy: false, asked: 0, left: '', leftAt: 0 };
  const cache = new Map();   // uid -> { at, d }
  const local = (() => { try { const o = JSON.parse(localStorage.getItem(LS) || '{}') || {}; return { off: !!o.off, seen: !!o.seen, own: Array.isArray(o.own) ? o.own : [], hide: Array.isArray(o.hide) ? o.hide : [] }; } catch { return { off: false, seen: false, own: [], hide: [] }; } })();
  const keep = () => { try { localStorage.setItem(LS, JSON.stringify(local)); } catch {} };
  const api = (b) => pbCall('/api/games', b);
  /* ---------- plaatjes (pb310) ---------- */
  // naam -> { u: adres of '' (geen plaatje), at }. Alleen namen van games die iemand echt speelt gaan naar de server; programma's uit "Programma toevoegen" nooit (loose).
  const ART_OK = /^https:\/\/(?:shared\.akamai\.steamstatic\.com\/store_item_assets\/steam\/apps\/\d+\/|is\d-ssl\.mzstatic\.com\/image\/thumb\/)[^\s"'()<>\\]{1,300}$/, ART_LS = 'inf-game-art';
  const art = new Map(), want = new Set(), bad = new Set(), tried = new Map(); let artT = 0, artOff = false;
  try { for (const [n, u, at] of JSON.parse(localStorage.getItem(ART_LS) || '[]')) if (typeof n === 'string' && (u === '' || ART_OK.test(u)) && Date.now() - at < (u ? 7 : 1) * 864e5) art.set(n, { u, at }); } catch {}
  const artOf = (n) => { const u = art.get(n)?.u; return u && !bad.has(u) ? u : ''; };
  function askArt(n) {
    if (artOff || !st.on || art.has(n) || want.has(n) || Date.now() - (tried.get(n)?.at || 0) < (tried.get(n)?.n > 3 ? 600000 : 4000)) return;
    want.add(n); clearTimeout(artT); artT = setTimeout(getArt, 200);
  }
  async function getArt() {
    const l = [...want].slice(0, 60); if (!l.length) return; l.forEach(n => want.delete(n));
    let r; try { r = await api({ action: 'icons', names: l }); } catch (e) { if (e?.status === 400 || e?.status === 404) artOff = true; }   // 400: een server zonder pb310
    let more = false; const at = Date.now();
    for (const n of l) { const u = r?.icons?.[n]; if (typeof u === 'string') art.set(n, { u: ART_OK.test(u) ? u : '', at }); else { const k = (tried.get(n)?.n || 0) + 1; tried.set(n, { at, n: k }); if (r && k < 4) more = true; } }
    if (!r) return;
    try { localStorage.setItem(ART_LS, JSON.stringify([...art].slice(-200).map(([n, v]) => [n, v.u, v.at]))); } catch {}
    document.querySelectorAll('.gam-ic[data-g]').forEach(putArt); paintAll(); X.changed?.();
    if (more) setTimeout(() => document.querySelectorAll('.gam-ic[data-g]').forEach(e => putArt(e)), 4500);   // de server zoekt er een paar per keer op
  }
  function putArt(el) {
    const n = el.dataset.g, u = artOf(n); if (!u) { askArt(n); return; } if (el.querySelector('img')) return;
    const im = h('img', { alt: '', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
    im.onload = () => el.classList.add('art'); im.onerror = () => { bad.add(u); im.remove(); el.classList.remove('art'); };
    im.src = u; el.append(im);
  }
  // n = de naam, of wat nowOf geeft: een game van Infinitum zelf (pb390) heeft een eigen icoon
  const icon = (n, cls = '', loose) => { if (n?.n) { const x = eigenVan(n.k); if (x) return eigenIc(h, x, cls); n = n.n; } const el = h('span', { class: 'gam-ic ' + cls, style: `--gh:${hue(slug(n) || n)}`, 'aria-hidden': 'true', html: VRAAG }); if (!loose) { el.dataset.g = n; putArt(el); } return el; };

  /* ---------- wat speelt iemand nu ---------- */
  function nowOf(uid) {
    if (!st.on || !uid) return null;
    const me = uid === S.me?.uid; if (me && st.cur) return { n: st.cur, k: slug(st.cur), s: st.since };
    // v2.2.298: speel je op een ander apparaat (je pc), dan zie je dat hier ook bij je eigen naam
    const p = me ? X.own?.() : X.presence(uid); if (!p?.game) return null;
    let g = p.game; if (typeof g === 'string') { try { g = JSON.parse(g); } catch { return null; } }
    if (me && g && g.k === st.left && Date.now() - st.leftAt < 8000) return null;   // hier net gestopt: de server haalt het zo weg
    if (g && isEigen(g.k)) { const x = eigenVan(g.k); return x && X.eigen() ? { n: x.naam(), k: g.k, s: Number(g.s) || 0 } : null; }   // alleen voor wie Games ziet (de server haalt het ook al weg)
    return g && typeof g.n === 'string' && g.n ? { n: g.n.slice(0, 60), k: String(g.k || ''), s: Number(g.s) || 0 } : null;
  }
  // hoe lang al, als klokje dat meeloopt: 4:07 of 1:50:13
  const clockT = (s) => { const t = Math.max(0, Math.floor((X.now() - s) / 1000)), p2 = (n) => String(n).padStart(2, '0'), u = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (u ? u + ':' + p2(m) : m) + ':' + p2(t % 60); };
  const clock = (s) => h('span', { class: 'gam-clock', 'data-s': String(s), title: _t('Zo lang bezig'), text: clockT(s) });
  const tick = () => { if (st.on && !document.hidden) document.querySelectorAll('.gam-clock[data-s]').forEach(e => { const t = clockT(Number(e.dataset.s)); if (e.textContent !== t) e.textContent = t; }); };

  /* ---------- regeltje onder een naam ---------- */
  function paintLine(el) {
    const g = nowOf(el.dataset.uid), k = g ? g.n : '';
    el.hidden = !g; X.syncActs(el); if (el.dataset.k === k) return; el.dataset.k = k;
    el.replaceChildren(...(g ? [h('i', { class: 'gam-i', html: IC }), h('span', { text: g.n })] : []));
    el.title = g ? _t('Speelt {0}', g.n) : '';
  }
  function lineEl(uid, cls = '') { const el = h('small', { class: 'gact ' + cls, 'data-uid': uid }); paintLine(el); return el; }

  /* ---------- op het profiel ---------- */
  const kop = () => h('h4', {}, h('span', { class: 'gam-k1', text: _t('Speelt nu') }), h('span', { class: 'gam-k2', text: _t('Nu bezig') }));   // 'Nu bezig' als er ook muziek onder staat (styles.css)
  const demoCard = (uid, data) => { const c = h('div', { class: 'gam-card' }, h('span', { class: 'gam-ic big gam-ph', 'aria-hidden': 'true', html: HART }), h('div', { class: 'gam-t' }, h('b', { text: _t('Jouw game') }), h('small', { class: 'gam-since' }, clock(X.now() - 5413000))), h('span', { class: 'gam-pad', html: IC })); X.skin?.(c, uid, data); return c; };
  function fillNow(box) {
    const g = nowOf(box.dataset.uid), me = nowOf(S.me?.uid), both = g && me && box.dataset.uid !== S.me?.uid && me.k === g.k, k = g ? [g.n, g.s, both].join('|') : '';
    if (box.dataset.k !== k) {
      box.dataset.k = k; box.hidden = !g;
      if (!g) box.replaceChildren();
      else box.replaceChildren(kop(), h('div', { class: 'gam-card' }, icon(g, 'big'), h('div', { class: 'gam-t' }, h('b', { text: g.n }), g.s ? h('small', { class: 'gam-since' }, clock(g.s)) : null, both ? h('small', { class: 'gam-both', text: _t('Jullie spelen nu hetzelfde') }) : null), h('span', { class: 'gam-pad', html: IC })));
      const c = box.querySelector('.gam-card'); if (c) X.skin?.(c, box.dataset.uid);   // pb312: gamestatus-skin
    }
  }
  const HART = '<svg viewBox="0 0 11 10" shape-rendering="crispEdges"><path fill="#ff5470" d="M2 1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1V2h1z"/><path fill="#ffd0d8" d="M2 2h2v1H3v1H2z"/></svg>';   // het plaatje van de voorbeeldgame
  // demo: een voorbeeldgame (de Sparks-editor en de preview van een gamestatus-skin)
  function nowBlock(uid, demo) { if (demo) return h('div', { class: 'pf-sec pf-game' }, kop(), demoCard(uid)); if (!st.on) return null; const box = h('div', { class: 'pf-sec pf-game', 'data-uid': uid }); fillNow(box); return box; }
  function timeRows(l, max) {
    const top = l[0]?.ms || 1;
    return l.slice(0, max).map(g => h('div', { class: 'gam-row' }, icon(g.n), h('div', { class: 'gam-t' }, h('div', { class: 'gam-l' }, h('b', { text: g.n }), h('small', { text: speelTijd(g.ms) })), h('div', { class: 'gam-bar' }, h('i', { style: `width:${Math.max(3, Math.round(g.ms / top * 100))}%` })))));
  }
  const data = (uid) => cache.get(uid)?.d || null;
  function openAll(uid) {
    const d = data(uid); if (!d) return; let tab = d.month.length ? 'month' : 'total'; const mine = uid === S.me?.uid;
    const list = h('div', { class: 'gam-list' }), sum = h('p', { class: 'sub' }), tabs = h('div', { class: 'opts gam-tabs' });
    const paint = () => {
      tabs.replaceChildren(...[['month', _t('Deze maand')], ['total', _t('Totaal')]].map(([k, t]) => h('button', { class: 'opt' + (tab === k ? ' active' : ''), type: 'button', 'aria-pressed': String(tab === k), text: t, onclick: () => { tab = k; paint(); } })));
      const l = d[tab]; sum.textContent = l.length ? _t('{0} gespeeld in {1}{2}', speelTijd(tab === 'month' ? d.monthMs : d.totalMs), l.length, (l.length === 1 ? _t(' game') : _t(' games'))) : _t('Deze maand nog niets gespeeld.');
      const rows = timeRows(l, 50);
      if (mine) rows.forEach((r, i) => r.append(h('button', { class: 'icon-btn sm', type: 'button', html: X.icons.x, title: _t('Uit je speeltijd halen'), 'aria-label': _t('{0} uit je speeltijd halen', l[i].n), onclick: () => askWipe(l[i]) })));
      list.replaceChildren(...rows);
    };
    X.openDialog(h('h3', { text: mine ? _t('Jouw speeltijd') : _t('Speeltijd van {0}', X.nameOf(uid)) }), sum, tabs, list,
      h('p', { class: 'hint', text: _t('Alleen tijd waarin de desktop-app van Infinitum de game echt zag draaien.') }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Terug'), onclick: () => X.openProfile(uid) }), h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: X.closeDialog })));
    paint();
  }
  function askWipe(g) {
    X.openDialog(h('h3', { text: g ? _t('{0} verwijderen?', g.n) : _t('Speeltijd wissen?') }),
      h('p', { class: 'sub', text: _t('{0} Game-quests die je nog niet hebt gehaald, beginnen dan opnieuw. Dit kun je niet ongedaan maken.', (g ? _t('De speeltijd van deze game verdwijnt uit je profiel.') : _t('Al je speeltijd en je Games-badge verdwijnen.'))) }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: X.closeDialog }), h('button', { class: 'btn-ok danger', type: 'button', text: g ? _t('Verwijderen') : _t('Alles wissen'), onclick: async () => {
        try { await api(g ? { action: 'forget', key: g.k } : { action: 'wipe' }); cache.delete(S.me.uid); X.closeDialog(); toast(g ? _t('Verwijderd uit je speeltijd.') : _t('Je speeltijd is gewist.')); load(S.me.uid, true); } catch (e) { toast(X.fbErr(e)); } } })));
  }
  /* Speeltijd van iemand ophalen (even bewaard). Duurt het te lang, dan opent het profiel zonder. */
  function load(uid, force) {
    if (!st.on || !uid) return Promise.resolve();
    const c = cache.get(uid); if (c && !force && Date.now() - c.at < CACHE) return Promise.resolve();
    const run = api({ action: 'profile', uid }).then(d => { cache.set(uid, { at: Date.now(), d }); }).catch(() => {});
    return Promise.race([run, new Promise(r => setTimeout(r, 1200))]);
  }

  /* ---------- badge ---------- */
  // pb312: net als bij muziek: één badge; klikken toont je speeltijd en het aantal games, en met Games bekijken zie je elke game
  function statsPanel(uid, d) {
    const n = d.total.length;
    return h('div', { class: 'who cm-menu mus-pop', role: 'dialog', popover: 'manual', 'aria-label': _t('Games gespeeld via Infinitum') },
      h('div', { class: 'who-h', text: _t('Gespeeld via Infinitum') }),
      h('div', { class: 'mus-stats' },
        h('div', { class: 'mus-s' }, h('b', { text: speelTijd(d.totalMs) }), h('small', { text: _t('speeltijd') })),
        h('div', { class: 'mus-s' }, h('b', { text: nf(n) }), h('small', { text: n === 1 ? _t('game') : _t('games') }))),
      h('div', { class: 'cm-why' }, h('span', { text: _t('Alleen tijd waarin de desktop-app van Infinitum de game echt zag draaien.') })),
      h('button', { class: 'ghost sm mus-more', type: 'button', text: _t('Games bekijken'), onclick: (e) => { e.stopPropagation(); X.closeMenu?.(); openAll(uid); } }));
  }
  function badges(uid) {
    const d = st.on && data(uid); if (!d || d.hidden || !d.total?.length) return [];
    const el = h('button', { class: 'badge gam-badge', type: 'button', style: '--c:#4fd6a0', title: _t('Klik om de speeltijd te zien'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, h('span', { class: 'bd-ic', html: IC }), h('b', { text: _t('Games') }));
    el.addEventListener('click', (e) => { e.stopPropagation(); X.openPanel(el, () => statsPanel(uid, d)); });
    return [{ key: 'games', el }];
  }

  /* ---------- de desktopapp ---------- */
  const active = () => st.on && S.me && !local.off && !!D();
  async function beat() {
    if (!st.cur || !active() || st.busy) return; st.busy = true; const name = st.cur;
    try { const r = await api({ action: 'beat', name, dev: X.deviceId() }); if (r.since && st.cur === name) st.since = r.since; if (r.key && !art.has(name)) { tried.delete(name); askArt(name); } } catch { /* volgende minuut weer */ }
    st.busy = false; paintAll(); if (st.cur && st.cur !== name) beat();
  }
  function onMsg(m) {
    if (!m || m.type !== 'now' || !active()) return;
    const n = typeof m.game?.name === 'string' ? m.game.name.trim().slice(0, 60) : '';
    if ((st.cur || '') === n) return;
    if (st.cur) { st.left = slug(st.cur); st.leftAt = Date.now(); setTimeout(paintAll, 8100); }
    st.cur = n || null; st.since = n ? X.now() : 0; clearInterval(st.timer); st.timer = 0;
    if (n) { beat(); st.timer = setInterval(beat, BEAT); notice(n); } else { api({ action: 'stop', dev: X.deviceId() }).catch(() => {}); cache.delete(S.me.uid); }
    paintAll(); setBox?.();
  }
  const cfg = () => ({ own: local.own, hide: local.hide });
  function sync() {
    const d = D(); if (!d) return;
    if (!active()) { if (st.started) { st.started = false; d.stop(); } if (st.cur) { st.left = slug(st.cur); st.leftAt = Date.now(); st.cur = null; clearInterval(st.timer); if (S.me && st.on) api({ action: 'stop', dev: X.deviceId() }).catch(() => {}); } paintAll(); return; }
    if (!st.bound) { st.bound = true; d.onMessage(onMsg); }
    st.started = true; d.start(cfg());
  }
  /* De eerste keer: vertellen dat je vrienden dit zien, met een knop om het uit te zetten. */
  function notice(n) {
    if (local.seen || document.querySelector('.gam-note')) return;
    const done = () => { local.seen = true; keep(); el.remove(); };
    const who = X.audText('showGame');
    const el = h('div', { class: 'gam-note', role: 'dialog', 'aria-label': _t('Je speelt een game') }, icon(n, 'big'), h('div', { class: 'gam-t' }, h('b', { text: _t('Je speelt {0}', n) }), h('p', { text: who === 'niemand' ? _t('Infinitum houdt je speeltijd bij. Niemand anders ziet wat je speelt.') : _t('Infinitum laat dit zien aan {0} en houdt je speeltijd bij.', (who === 'alleen vrienden' ? _t('je vrienden') : who)) }),
      h('div', { class: 'gam-note-a' }, h('button', { class: 'glow sm', type: 'button', text: _t('Prima'), onclick: done }), h('button', { class: 'ghost sm', type: 'button', text: _t('Kiezen wie het ziet'), onclick: () => { done(); X.openSettings(); } }), h('button', { class: 'ghost sm', type: 'button', text: _t('Uitzetten'), onclick: () => { done(); setOff(true); toast(_t('Games herkennen staat uit. Je vindt het terug bij Instellingen → Privacy.')); } }))));
    document.body.append(el);
  }
  function setOff(off) { local.off = off; keep(); sync(); setBox?.(); }

  /* ---------- instellingen ---------- */
  let setBox = null;
  function settingsBox() {
    const box = h('div', { class: 'gam-set' });
    const paint = () => {
      if (!box.isConnected && box._was) { if (setBox === paint) setBox = null; return; } if (box.isConnected) box._was = true;
      const d = D();
      if (!d) { box.replaceChildren(...[h('span', { class: 'tog-text' }, h('b', { text: _t('Games herkennen') }), h('small', { text: window.infinitumDesktop?.isDesktop ? _t('Werk de desktop-app bij (1.1.32 of nieuwer), dan ziet Infinitum welke game je speelt.') : _t('Games herkennen werkt in de desktop-app van Infinitum (Windows en Mac). Hier kun je wel kiezen wie het ziet.') })),
        data(S.me.uid)?.total?.length ? h('button', { class: 'ghost sm', type: 'button', text: _t('Speeltijd wissen'), onclick: () => askWipe() }) : null].filter(Boolean)); return; }
      const cb = h('input', { type: 'checkbox' }); cb.checked = !local.off; cb.addEventListener('change', () => setOff(!cb.checked));
      const chip = (t, title, fn) => h('span', { class: 'gam-chip' }, h('span', { text: t }), h('button', { type: 'button', html: X.icons.x, title, 'aria-label': title + ': ' + t, onclick: fn }));
      const save = () => { keep(); if (active()) d.start(cfg()); paint(); };
      box.replaceChildren(...[h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Games herkennen op deze computer') }), h('small', { text: _t('Infinitum kijkt welke game er draait. Alleen de naam van de game gaat naar Infinitum, niet welke andere programma’s je open hebt. Met die naam zoekt Infinitum het plaatje op bij Steam of de App Store. Uit = er wordt niets bekeken en je speeltijd en game-quests tellen niet.') })), cb, h('i')),
        local.off ? null : h('div', { class: 'gam-now' }, st.cur ? icon(st.cur) : h('span', { class: 'gam-i', html: IC }), h('span', { text: st.cur ? _t('Nu: {0}', st.cur) : _t('Nu geen game gevonden.') }), st.cur ? h('button', { class: 'ghost sm', type: 'button', text: _t('Nooit laten zien'), onclick: () => { local.hide.push(st.cur); save(); } }) : null),
        local.own.length ? h('div', { class: 'gam-chips' }, h('small', { text: _t('Zelf toegevoegd') }), local.own.map((o, i) => chip(o.n, _t('Weghalen'), () => { local.own.splice(i, 1); save(); }))) : null,
        local.hide.length ? h('div', { class: 'gam-chips' }, h('small', { text: _t('Nooit laten zien') }), local.hide.map((n, i) => chip(n, _t('Weer laten zien'), () => { local.hide.splice(i, 1); save(); }))) : null,
        h('div', { class: 'gam-acts' }, local.off ? null : h('button', { class: 'ghost sm', type: 'button', text: _t('Programma toevoegen'), onclick: () => openAdd(save) }), h('button', { class: 'ghost sm', type: 'button', text: _t('Speeltijd wissen'), onclick: () => askWipe() }))].filter(Boolean));
    };
    setBox = paint; paint(); return box;
  }
  async function openAdd(save) {
    const list = h('div', { class: 'gam-pick' }, h('p', { class: 'hint', text: _t('Programma’s ophalen…') })), name = h('input', { class: 'inp', maxlength: 60, autocomplete: 'off', placeholder: _t('Naam van de game'), 'aria-label': _t('Naam van de game') }); let sel = null;
    const ok = h('button', { class: 'glow', type: 'button', text: _t('Toevoegen'), disabled: true, onclick: () => { const n = name.value.trim(); if (!sel || !n) return; local.own = local.own.filter(o => o.x !== sel.x).concat({ x: sel.x, n }); local.hide = local.hide.filter(x => x.toLowerCase() !== n.toLowerCase()); X.closeDialog(); save(); toast(_t('{0} is toegevoegd.', n)); } });
    name.addEventListener('input', () => { ok.disabled = !sel || !name.value.trim(); });
    const paint = (l) => list.replaceChildren(...(l.length ? l.map(p => h('button', { class: 'gam-p' + (sel?.x === p.x ? ' on' : ''), type: 'button', 'aria-pressed': String(sel?.x === p.x), onclick: () => { sel = p; name.value = p.n; ok.disabled = !p.n; paint(l); name.focus(); name.select(); } }, icon(p.n, '', true), h('span', { class: 'gam-t' }, h('b', { text: p.n }), h('small', { text: p.x })))) : [h('p', { class: 'hint', text: _t('Geen programma’s gevonden. Start de game eerst en klik op Vernieuwen.') })]));
    const get = async () => { try { paint((await D().running()) || []); } catch { paint([]); } };
    X.openDialog(h('h3', { text: _t('Game toevoegen') }), h('p', { class: 'sub', text: _t('Wordt je game niet herkend? Start hem, kies hem hieronder en geef hem een naam. Deze lijst blijft op je computer.') }), list, name,
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Vernieuwen'), onclick: get }), h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: X.closeDialog }), ok));
    get();
  }

  /* ---------- algemeen ---------- */
  function paintAll() { if (!st.on) return; document.querySelectorAll('.gact[data-uid]').forEach(paintLine); document.querySelectorAll('.pf-game[data-uid]').forEach(fillNow); }
  async function start() {
    const uid = S.me?.uid; if (!uid || !X.pb) return;
    try { const r = await api({ action: 'me' }); if (S.me?.uid !== uid) return; st.on = !!r?.ok; } catch { st.on = false; if (++st.asked < 3) setTimeout(() => { if (S.me?.uid === uid && !st.on) start(); }, 60000); }
    if (!st.on) return;
    paintAll(); X.ready?.(); load(uid); sync();
  }
  function stop() { const was = st.on && st.cur; if (was) api({ action: 'stop', dev: X.deviceId() }).catch(() => {}); clearInterval(st.timer); st.timer = 0; st.cur = null; try { if (st.started) D()?.stop(); } catch {} st.started = false; st.on = false; st.asked = 0; cache.clear(); want.clear(); artOff = false; document.querySelector('.gam-note')?.remove(); }
  setInterval(() => { if (st.on && !document.hidden) document.querySelectorAll('.pf-game[data-uid]').forEach(fillNow); }, 15000);
  setInterval(tick, 1000); document.addEventListener('visibilitychange', tick);
  return { icon, clock, demoCard, start, stop, load, lineEl, nowOf, nowBlock, badges, settingsBox, paintAll, on: () => st.on, byeId: () => (st.cur ? X.deviceId() : '') };
}
