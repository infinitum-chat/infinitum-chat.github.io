/* Games (pb306): wat je speelt, je speeltijd, game-badges en een melding als een vriend een game start.
   - Herkennen doet de desktopapp (desktop/games.js, vanaf 1.1.32); die geeft alleen de naam van de game. Dit bestand meldt dat elke minuut aan de server
     (POST /api/games). De server telt de tijd en zet `game` op je aanwezigheid; wie dat ziet regelt de server (Instellingen -> Privacy, standaard je vrienden).
   - Per computer (localStorage): of herkennen aan staat, zelf toegevoegde programma's en games die je nooit wilt laten zien.
   - Het plaatje van een game (pb310) komt van Steam of de App Store; de server zoekt het adres op. Is er geen, dan een blokje met de eerste letters.
   Een server zonder pb306 kent /api/games niet: dan doet dit niets en zie je er ook niets van. */
const LS = 'inf-games', BEAT = 60000, CACHE = 120000, HOUR = 3600000;
const IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 6.5h9a5 5 0 0 1 4.9 4l1 4.7a2.6 2.6 0 0 1-4.6 2.1l-1.6-2.1H7.8l-1.6 2.1a2.6 2.6 0 0 1-4.6-2.1l1-4.7a5 5 0 0 1 4.9-4z"/><path d="M8.2 9.2v3.4M6.5 10.9h3.4"/><path d="M15 9.8h.01M17.2 12h.01" stroke-width="2.6"/></svg>';
const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>';
export const GAME_IC = IC;
// de niveaus van de twee badges: [vanaf, naam, kleur]
const LV_GAMES = [[1, 'Starter', '#8fa3c8'], [3, 'Brons', '#d08a4e'], [10, 'Zilver', '#c3cede'], [25, 'Goud', '#f2c14e'], [50, 'Diamant', '#7fe3ff']];
const LV_HOURS = [[1, 'Starter', '#8fa3c8'], [10, 'Brons', '#d08a4e'], [50, 'Zilver', '#c3cede'], [200, 'Goud', '#f2c14e'], [500, 'Diamant', '#7fe3ff']];
const level = (L, n) => { let i = -1; while (i + 1 < L.length && n >= L[i + 1][0]) i++; return i; };
const nf = (n) => Number(n).toLocaleString('nl-NL');
/* 5 min, 1 uur 20 min, 12,5 uur, 340 uur */
export function playTime(ms) {
  const m = Math.floor(ms / 60000); if (m < 60) return m + ' min';
  const u = m / 60; if (u < 10) { const r = m % 60; return Math.floor(u) + ' uur' + (r ? ' ' + r + ' min' : ''); }
  return (u < 100 ? (Math.floor(u * 10) / 10).toLocaleString('nl-NL') : nf(Math.floor(u))) + ' uur';
}
const slug = (n) => String(n || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u2122\u00ae\u00a9'\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
// een vaste kleur per game voor het blokje met de eerste letters
const hue = (s) => { let n = 0; for (const c of String(s)) n = (n * 31 + c.codePointAt(0)) % 360; return n; };
const letters = (n) => { const w = String(n).replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/); return ((w[0] || '?')[0] + (w.length > 1 ? w[1][0] : (w[0] || '')[1] || '')).toUpperCase(); };

export function createGames(X) {
  const { h, S, CFG, toast, pbCall } = X, D = () => window.infinitumDesktop?.games || null;
  const st = { on: false, watch: new Set(), cur: null, since: 0, timer: 0, bound: false, started: false, busy: false, asked: 0 };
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
  const icon = (n, cls = '', loose) => { const el = h('span', { class: 'gam-ic ' + cls, style: `--gh:${hue(slug(n) || n)}`, 'aria-hidden': 'true', text: letters(n) }); if (!loose) { el.dataset.g = n; putArt(el); } return el; };

  /* ---------- wat speelt iemand nu ---------- */
  function nowOf(uid) {
    if (!st.on || !uid) return null;
    if (uid === S.me?.uid) return st.cur ? { n: st.cur, k: slug(st.cur), s: st.since } : null;
    const p = X.presence(uid); if (!p?.game) return null;
    let g = p.game; if (typeof g === 'string') { try { g = JSON.parse(g); } catch { return null; } }
    return g && typeof g.n === 'string' && g.n ? { n: g.n.slice(0, 60), k: String(g.k || ''), s: Number(g.s) || 0 } : null;
  }
  // hoe lang al, als klokje dat meeloopt: 4:07 of 1:50:13
  const clockT = (s) => { const t = Math.max(0, Math.floor((X.now() - s) / 1000)), p2 = (n) => String(n).padStart(2, '0'), u = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (u ? u + ':' + p2(m) : m) + ':' + p2(t % 60); };
  const clock = (s) => h('span', { class: 'gam-clock', 'data-s': String(s), title: 'Zo lang bezig', text: clockT(s) });
  const tick = () => { if (st.on && !document.hidden) document.querySelectorAll('.gam-clock[data-s]').forEach(e => { const t = clockT(Number(e.dataset.s)); if (e.textContent !== t) e.textContent = t; }); };

  /* ---------- regeltje onder een naam ---------- */
  function paintLine(el) {
    const g = nowOf(el.dataset.uid), k = g ? g.n + '|' + artOf(g.n) : ''; if (g) askArt(g.n);
    el.hidden = !g; if (el.dataset.k === k) return; el.dataset.k = k;
    el.replaceChildren(...(g ? [artOf(g.n) ? icon(g.n, 'xs') : h('i', { class: 'gam-i', html: IC }), h('span', { text: g.n })] : []));
    el.title = g ? 'Speelt ' + g.n : '';
  }
  function lineEl(uid, cls = '') { const el = h('small', { class: 'gact ' + cls, 'data-uid': uid }); paintLine(el); return el; }

  /* ---------- op het profiel ---------- */
  function fillNow(box) {
    const g = nowOf(box.dataset.uid), me = nowOf(S.me?.uid), both = g && me && box.dataset.uid !== S.me?.uid && me.k === g.k, k = g ? [g.n, g.s, both].join('|') : '';
    if (box.dataset.k !== k) {
      box.dataset.k = k; box.hidden = !g;
      if (!g) box.replaceChildren();
      else box.replaceChildren(h('h4', { text: 'Speelt nu' }), h('div', { class: 'gam-card' }, icon(g.n, 'big'), h('div', { class: 'gam-t' }, h('b', { text: g.n }), g.s ? h('small', { class: 'gam-since' }, clock(g.s)) : null, both ? h('small', { class: 'gam-both', text: 'Jullie spelen nu hetzelfde' }) : null), h('span', { class: 'gam-pad', html: IC })));
    }
  }
  function nowBlock(uid) { if (!st.on) return null; const box = h('div', { class: 'pf-sec pf-game', 'data-uid': uid }); fillNow(box); return box; }
  function timeRows(l, max) {
    const top = l[0]?.ms || 1;
    return l.slice(0, max).map(g => h('div', { class: 'gam-row' }, icon(g.n), h('div', { class: 'gam-t' }, h('div', { class: 'gam-l' }, h('b', { text: g.n }), h('small', { text: playTime(g.ms) })), h('div', { class: 'gam-bar' }, h('i', { style: `width:${Math.max(3, Math.round(g.ms / top * 100))}%` })))));
  }
  const data = (uid) => cache.get(uid)?.d || null;
  // je speeltijd staat niet op het profiel zelf: je ziet hem in het vakje dat opengaat als je op een game-badge klikt
  function timeBlock(uid) {
    const d = st.on && data(uid); if (!d || d.hidden || !d.total?.length) return null;
    const month = d.month.length > 0;
    return h('div', { class: 'gam-time' }, h('div', { class: 'gam-hd' }, h('b', { text: 'Speeltijd' }), h('small', { text: month ? 'deze maand ' + playTime(d.monthMs) : 'in totaal' })),
      h('div', { class: 'gam-list' }, timeRows(month ? d.month : d.total, 3)),
      h('button', { class: 'ghost sm gam-more', type: 'button', text: 'Alle games', onclick: (e) => { e.stopPropagation(); openAll(uid); } }));
  }
  function openAll(uid) {
    const d = data(uid); if (!d) return; let tab = d.month.length ? 'month' : 'total'; const mine = uid === S.me?.uid;
    const list = h('div', { class: 'gam-list' }), sum = h('p', { class: 'sub' }), tabs = h('div', { class: 'opts gam-tabs' });
    const paint = () => {
      tabs.replaceChildren(...[['month', 'Deze maand'], ['total', 'Totaal']].map(([k, t]) => h('button', { class: 'opt' + (tab === k ? ' active' : ''), type: 'button', 'aria-pressed': String(tab === k), text: t, onclick: () => { tab = k; paint(); } })));
      const l = d[tab]; sum.textContent = l.length ? playTime(tab === 'month' ? d.monthMs : d.totalMs) + ' gespeeld in ' + l.length + (l.length === 1 ? ' game' : ' games') : 'Deze maand nog niets gespeeld.';
      const rows = timeRows(l, 50);
      if (mine) rows.forEach((r, i) => r.append(h('button', { class: 'icon-btn sm', type: 'button', html: X.icons.x, title: 'Uit je speeltijd halen', 'aria-label': l[i].n + ' uit je speeltijd halen', onclick: () => askWipe(l[i]) })));
      list.replaceChildren(...rows);
    };
    X.openDialog(h('h3', { text: mine ? 'Jouw speeltijd' : 'Speeltijd van ' + X.nameOf(uid) }), sum, tabs, list,
      h('p', { class: 'hint', text: 'Alleen tijd waarin de desktop-app van Infinitum de game echt zag draaien.' }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Terug', onclick: () => X.openProfile(uid) }), h('button', { class: 'ghost', type: 'button', text: 'Sluiten', onclick: X.closeDialog })));
    paint();
  }
  function askWipe(g) {
    X.openDialog(h('h3', { text: g ? g.n + ' verwijderen?' : 'Speeltijd wissen?' }),
      h('p', { class: 'sub', text: (g ? 'De speeltijd van deze game verdwijnt uit je profiel.' : 'Al je speeltijd en je game-badges verdwijnen.') + ' Game-quests die je nog niet hebt gehaald, beginnen dan opnieuw. Dit kun je niet ongedaan maken.' }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: X.closeDialog }), h('button', { class: 'btn-ok danger', type: 'button', text: g ? 'Verwijderen' : 'Alles wissen', onclick: async () => {
        try { await api(g ? { action: 'forget', key: g.k } : { action: 'wipe' }); cache.delete(S.me.uid); X.closeDialog(); toast(g ? 'Verwijderd uit je speeltijd.' : 'Je speeltijd is gewist.'); load(S.me.uid, true); } catch (e) { toast(X.fbErr(e)); } } })));
  }
  /* Speeltijd van iemand ophalen (even bewaard). Duurt het te lang, dan opent het profiel zonder. */
  function load(uid, force) {
    if (!st.on || !uid) return Promise.resolve();
    const c = cache.get(uid); if (c && !force && Date.now() - c.at < CACHE) return Promise.resolve();
    const run = api({ action: 'profile', uid }).then(d => { cache.set(uid, { at: Date.now(), d }); }).catch(() => {});
    return Promise.race([run, new Promise(r => setTimeout(r, 1200))]);
  }

  /* ---------- badges ---------- */
  function badge(uid, key, L, n, name, small, txt) {
    const i = level(L, n); if (i < 0) return null;
    const [, lv, c] = L[i], nx = L[i + 1];
    const el = h('button', { class: 'badge gam-badge', type: 'button', style: `--c:${c}`, title: `${txt} (${lv})`, 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, h('span', { class: 'bd-ic', html: key === 'games' ? IC : CLOCK }), h('b', { text: name }), h('small', { text: small }));
    el.addEventListener('click', (e) => { e.stopPropagation(); X.openPanel(el, () => h('div', { class: 'who cm-menu gam-pop', role: 'dialog', popover: 'manual', 'aria-label': txt },
      h('div', { class: 'who-h', text: txt }),
      h('div', { class: 'gam-lvs' }, L.map(([v, t, col], j) => h('span', { class: 'gam-lv' + (j <= i ? ' on' : '') + (j === i ? ' cur' : ''), style: `--c:${col}` }, h('i'), h('b', { text: t }), h('small', { text: nf(v) })))),
      nx ? h('div', { class: 'gam-nx' }, h('div', { class: 'gam-bar' }, h('i', { style: `width:${Math.max(2, Math.min(100, (n - L[i][0]) / (nx[0] - L[i][0]) * 100))}%;--gc:${nx[2]}` })), h('small', { text: `Nog ${nf(Math.ceil(nx[0] - n))} ${key === 'games' ? (nx[0] - n === 1 ? 'game' : 'games') : 'uur'} tot ${nx[1]}` })) : h('small', { class: 'gam-nx', text: 'Het hoogste niveau!' }),
      timeBlock(uid),
      h('div', { class: 'cm-why' }, h('span', { text: key === 'games' ? 'Een game telt mee vanaf 10 minuten spelen met de desktop-app open.' : 'Tijd waarin de desktop-app de game echt zag draaien.' })))); });
    return { key, el };
  }
  function badges(uid) {
    const d = st.on && data(uid); if (!d || d.hidden) return [];
    const u = Math.floor(d.totalMs / HOUR);
    return [badge(uid, 'games', LV_GAMES, d.games, nf(d.games), d.games === 1 ? 'game' : 'games', nf(d.games) + (d.games === 1 ? ' game' : ' verschillende games') + ' gespeeld'), badge(uid, 'gamehours', LV_HOURS, u, nf(u), 'uur gespeeld', nf(u) + ' uur games gespeeld')].filter(Boolean);
  }

  /* ---------- melding als een vriend iets start ---------- */
  async function setWatch(uid, on) { const r = await api({ action: 'watch', uid, on }); st.watch = new Set(r.watch || []); }
  function watchBtn(uid, name) {
    if (!st.on) return null;
    const b = h('button', { class: 'linkish gam-watch', type: 'button' }), paint = () => { const on = st.watch.has(uid); b.textContent = on ? 'Melding bij games uitzetten' : 'Melding bij games aanzetten'; b.setAttribute('aria-pressed', String(on)); };
    b.addEventListener('click', async () => { b.disabled = true; const on = !st.watch.has(uid); try { await setWatch(uid, on); toast(on ? `Je krijgt een melding als ${name} een game start.` : `Geen meldingen meer als ${name} een game start.`); } catch (e) { toast(X.fbErr(e)); } b.disabled = false; paint(); });
    paint(); return b;
  }
  const watchText = () => { const n = X.friends().filter(f => st.watch.has(f.uid)).length; return n ? 'Aan bij ' + n + (n === 1 ? ' vriend' : ' vrienden') : 'Bij niemand aan'; };
  function openWatch(done) {
    const fr = X.friends().sort((a, b) => a.name.localeCompare(b.name, 'nl')), q = h('input', { class: 'inp', type: 'search', autocomplete: 'off', placeholder: 'Zoek een vriend…', 'aria-label': 'Zoek een vriend' }), list = h('div', { class: 'priv-list' });
    const paint = () => { const t = q.value.trim().toLowerCase(), l = fr.filter(f => !t || f.name.toLowerCase().includes(t)); list.replaceChildren(...(l.length ? l.map(f => { const cb = h('input', { type: 'checkbox' }); cb.checked = st.watch.has(f.uid);
      cb.addEventListener('change', async () => { cb.disabled = true; try { await setWatch(f.uid, cb.checked); } catch (e) { cb.checked = !cb.checked; toast(X.fbErr(e)); } cb.disabled = false; done?.(); });
      return h('label', { class: 'priv-fr' }, cb, X.avatar(f.uid, f.name, 28, true), h('span', { text: f.name })); }) : [h('p', { class: 'hint', text: fr.length ? 'Geen vriend gevonden.' : 'Je hebt nog geen vrienden.' })])); };
    q.addEventListener('input', paint); paint();
    X.openDialog(h('h3', { text: 'Melding als een vriend speelt' }), h('p', { class: 'sub', text: 'Vink aan van wie je het wilt weten. Je krijgt hooguit één melding per half uur voor dezelfde game.' }), q, list, h('div', { class: 'dlg-actions' }, h('button', { class: 'glow', type: 'button', text: 'Klaar', onclick: X.closeDialog })));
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
    st.cur = n || null; st.since = n ? X.now() : 0; clearInterval(st.timer); st.timer = 0;
    if (n) { beat(); st.timer = setInterval(beat, BEAT); notice(n); } else { api({ action: 'stop', dev: X.deviceId() }).catch(() => {}); cache.delete(S.me.uid); }
    paintAll(); setBox?.();
  }
  const cfg = () => ({ own: local.own, hide: local.hide });
  function sync() {
    const d = D(); if (!d) return;
    if (!active()) { if (st.started) { st.started = false; d.stop(); } if (st.cur) { st.cur = null; clearInterval(st.timer); if (S.me && st.on) api({ action: 'stop', dev: X.deviceId() }).catch(() => {}); } paintAll(); return; }
    if (!st.bound) { st.bound = true; d.onMessage(onMsg); }
    st.started = true; d.start(cfg());
  }
  /* De eerste keer: vertellen dat je vrienden dit zien, met een knop om het uit te zetten. */
  function notice(n) {
    if (local.seen || document.querySelector('.gam-note')) return;
    const done = () => { local.seen = true; keep(); el.remove(); };
    const who = X.audText('showGame');
    const el = h('div', { class: 'gam-note', role: 'dialog', 'aria-label': 'Je speelt een game' }, icon(n, 'big'), h('div', { class: 'gam-t' }, h('b', { text: 'Je speelt ' + n }), h('p', { text: who === 'niemand' ? 'Infinitum houdt je speeltijd bij. Niemand anders ziet wat je speelt.' : 'Infinitum laat dit zien aan ' + (who === 'alleen vrienden' ? 'je vrienden' : who) + ' en houdt je speeltijd bij.' }),
      h('div', { class: 'gam-note-a' }, h('button', { class: 'glow sm', type: 'button', text: 'Prima', onclick: done }), h('button', { class: 'ghost sm', type: 'button', text: 'Kiezen wie het ziet', onclick: () => { done(); X.openSettings(); } }), h('button', { class: 'ghost sm', type: 'button', text: 'Uitzetten', onclick: () => { done(); setOff(true); toast('Games herkennen staat uit. Je vindt het terug bij Instellingen → Privacy.'); } }))));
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
      if (!d) { box.replaceChildren(...[h('span', { class: 'tog-text' }, h('b', { text: 'Games herkennen' }), h('small', { text: window.infinitumDesktop?.isDesktop ? 'Werk de desktop-app bij (1.1.32 of nieuwer), dan ziet Infinitum welke game je speelt.' : 'Games herkennen werkt in de desktop-app van Infinitum (Windows en Mac). Hier kun je wel kiezen wie het ziet.' })),
        data(S.me.uid)?.total?.length ? h('button', { class: 'ghost sm', type: 'button', text: 'Speeltijd wissen', onclick: () => askWipe() }) : null].filter(Boolean)); return; }
      const cb = h('input', { type: 'checkbox' }); cb.checked = !local.off; cb.addEventListener('change', () => setOff(!cb.checked));
      const chip = (t, title, fn) => h('span', { class: 'gam-chip' }, h('span', { text: t }), h('button', { type: 'button', html: X.icons.x, title, 'aria-label': title + ': ' + t, onclick: fn }));
      const save = () => { keep(); if (active()) d.start(cfg()); paint(); };
      box.replaceChildren(...[h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'Games herkennen op deze computer' }), h('small', { text: 'Infinitum kijkt welke game er draait. Alleen de naam van de game gaat naar Infinitum, niet welke andere programma’s je open hebt. Met die naam zoekt Infinitum het plaatje op bij Steam of de App Store. Uit = er wordt niets bekeken en je speeltijd en game-quests tellen niet.' })), cb, h('i')),
        local.off ? null : h('div', { class: 'gam-now' }, st.cur ? icon(st.cur) : h('span', { class: 'gam-i', html: IC }), h('span', { text: st.cur ? 'Nu: ' + st.cur : 'Nu geen game gevonden.' }), st.cur ? h('button', { class: 'ghost sm', type: 'button', text: 'Nooit laten zien', onclick: () => { local.hide.push(st.cur); save(); } }) : null),
        local.own.length ? h('div', { class: 'gam-chips' }, h('small', { text: 'Zelf toegevoegd' }), local.own.map((o, i) => chip(o.n, 'Weghalen', () => { local.own.splice(i, 1); save(); }))) : null,
        local.hide.length ? h('div', { class: 'gam-chips' }, h('small', { text: 'Nooit laten zien' }), local.hide.map((n, i) => chip(n, 'Weer laten zien', () => { local.hide.splice(i, 1); save(); }))) : null,
        h('div', { class: 'gam-acts' }, local.off ? null : h('button', { class: 'ghost sm', type: 'button', text: 'Programma toevoegen', onclick: () => openAdd(save) }), h('button', { class: 'ghost sm', type: 'button', text: 'Speeltijd wissen', onclick: () => askWipe() }))].filter(Boolean));
    };
    setBox = paint; paint(); return box;
  }
  async function openAdd(save) {
    const list = h('div', { class: 'gam-pick' }, h('p', { class: 'hint', text: 'Programma’s ophalen…' })), name = h('input', { class: 'inp', maxlength: 60, autocomplete: 'off', placeholder: 'Naam van de game', 'aria-label': 'Naam van de game' }); let sel = null;
    const ok = h('button', { class: 'glow', type: 'button', text: 'Toevoegen', disabled: true, onclick: () => { const n = name.value.trim(); if (!sel || !n) return; local.own = local.own.filter(o => o.x !== sel.x).concat({ x: sel.x, n }); local.hide = local.hide.filter(x => x.toLowerCase() !== n.toLowerCase()); X.closeDialog(); save(); toast(n + ' is toegevoegd.'); } });
    name.addEventListener('input', () => { ok.disabled = !sel || !name.value.trim(); });
    const paint = (l) => list.replaceChildren(...(l.length ? l.map(p => h('button', { class: 'gam-p' + (sel?.x === p.x ? ' on' : ''), type: 'button', 'aria-pressed': String(sel?.x === p.x), onclick: () => { sel = p; name.value = p.n; ok.disabled = !p.n; paint(l); name.focus(); name.select(); } }, icon(p.n, '', true), h('span', { class: 'gam-t' }, h('b', { text: p.n }), h('small', { text: p.x })))) : [h('p', { class: 'hint', text: 'Geen programma’s gevonden. Start de game eerst en klik op Vernieuwen.' })]));
    const get = async () => { try { paint((await D().running()) || []); } catch { paint([]); } };
    X.openDialog(h('h3', { text: 'Game toevoegen' }), h('p', { class: 'sub', text: 'Wordt je game niet herkend? Start hem, kies hem hieronder en geef hem een naam. Deze lijst blijft op je computer.' }), list, name,
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Vernieuwen', onclick: get }), h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: X.closeDialog }), ok));
    get();
  }

  /* ---------- algemeen ---------- */
  function paintAll() { if (!st.on) return; document.querySelectorAll('.gact[data-uid]').forEach(paintLine); document.querySelectorAll('.pf-game[data-uid]').forEach(fillNow); }
  async function start() {
    const uid = S.me?.uid; if (!uid || !X.pb) return;
    try { const r = await api({ action: 'me' }); if (S.me?.uid !== uid) return; st.on = !!r?.ok; st.watch = new Set(r?.watch || []); } catch { st.on = false; if (++st.asked < 3) setTimeout(() => { if (S.me?.uid === uid && !st.on) start(); }, 60000); }
    if (!st.on) return;
    paintAll(); X.ready?.(); load(uid); sync();
  }
  function stop() { const was = st.on && st.cur; if (was) api({ action: 'stop', dev: X.deviceId() }).catch(() => {}); clearInterval(st.timer); st.timer = 0; st.cur = null; try { if (st.started) D()?.stop(); } catch {} st.started = false; st.on = false; st.asked = 0; st.watch = new Set(); cache.clear(); want.clear(); artOff = false; document.querySelector('.gam-note')?.remove(); }
  setInterval(() => { if (st.on && !document.hidden) document.querySelectorAll('.pf-game[data-uid]').forEach(fillNow); }, 15000);
  setInterval(tick, 1000); document.addEventListener('visibilitychange', tick);
  return { icon, clock, start, stop, load, lineEl, nowOf, nowBlock, badges, watchBtn, watchText, openWatch, settingsBox, paintAll, on: () => st.on, byeId: () => (st.cur ? X.deviceId() : '') };
}
