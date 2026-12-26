import { _t, _x, _df } from './i18n.js?v=1.0.46';
/* De Feed, deel 1 (pb364, server: lib/feed364.js, POST /api/feed en /api/feed-foto).
   Posts met tekst en foto's (tot 10), hartjes, volgen, een Feed-profiel, melden.
   - Eén account heeft een openbaar profiel, een privéprofiel of allebei (st.open, st.dicht), elk met eigen posts en volgers. prv = hoort bij het privéprofiel; st.kant onthoudt per persoon welke van de twee je bekijkt.
   - Wie hem ziet, bepaalt de server (config/feed, Admin -> Feed; begint bij alleen admins). Kent de server /api/feed niet, dan bestaat het tabblad niet.
   - NAV.feed = 'jou' (nieuwste openbare posts), 'volg' (wie jij volgt), 'mij' (je eigen Feed-profiel) of 'u:<uid>' (dat van een ander).
   - Op een breed scherm staan de posts in twee (heel breed: drie) kolommen en rechts wie je kunt volgen; is het smal, dan staat dat blok tussen de posts. */
const P = (d, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const HART = '<path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z"/>';
export const FEED_IC = P('<rect x="4" y="3.500" width="16" height="12" rx="3"/><path d="M4 12.500l4-3.500 3.500 3 3-2.500 5.500 4.500M7 20.500h10"/>');
const IC = {
  jou: P('<path d="M12 3.500l2.300 5.400 5.700.6-4.300 3.900 1.200 5.800L12 16.300l-4.900 2.900 1.200-5.800L4 9.500l5.700-.6z"/>'), volg: P('<circle cx="9" cy="8.500" r="3.500"/><path d="M2.800 19.500a6.200 6.200 0 0 1 12.400 0M16 11.500l2 2 3.500-4"/>'), mij: P('<circle cx="12" cy="8.500" r="3.800"/><path d="M4.800 20a7.200 7.200 0 0 1 14.400 0"/>'),
  hart: P(HART), vol: P(HART, 'currentColor'), foto: P('<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><circle cx="8.800" cy="9.800" r="1.600"/><path d="M4 17l4.800-4.300 3.400 3 3-2.700 5 4.300"/>'), lagen: P('<rect x="3.500" y="7.500" width="13" height="13" rx="2.500"/><path d="M8 4h10a2.500 2.500 0 0 1 2.500 2.500v10"/>'),
  slot: P('<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>'), wereld: P('<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5.500 5 11.500 0 17M12 3.500c-5 5.500-5 11.500 0 17"/>'), oog: P('<path d="M3 3l18 18M10.600 5.100A10 10 0 0 1 12 5c6.400 0 10 7 10 7a17 17 0 0 1-3.200 4M6.600 6.600C3.900 8.400 2 12 2 12s3.600 7 10 7a9.600 9.600 0 0 0 5.400-1.600"/>'),
  links: P('<path d="M15 5l-7 7 7 7"/>'), rechts: P('<path d="M9 5l7 7-7 7"/>'), plus: P('<path d="M12 5.500v13M5.500 12h13"/>'), vink: P('<path d="M5 12.500l4.500 4.500L19 7.500"/>'), her: P('<path d="M20 12a8 8 0 1 1-2.500-5.800M20 4v4.500h-4.500"/>')
};
const FOTOS = 10, TEKST = 2000, OUD = 4 * 60000, PAD = /^\/api\/files\/feedMedia\/[A-Za-z0-9]{5,40}\/[A-Za-z0-9_.-]{1,250}$/;
const datum = _df({ day: 'numeric', month: 'long' }), datumJ = _df({ day: 'numeric', month: 'long', year: 'numeric' }), heel = _df({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function createFeed(X) {
  const { h, $, S, I, PROF, NAV, toast } = X;
  const nieuw = () => ({ aan: false, ok: false, gekozen: false, open: false, dicht: false, kant: {}, vraag: 0, mode: '', testers: null, meld: 0, uid: '', at: 0, l: {}, p: new Map(), prof: new Map(), re: null, reAt: 0, vr: null, heeft: new Map(), rol: {}, skew: 0 });
  let st = nieuw(), pane = null, ro = null;
  const api = (action, more) => X.pbCall('/api/feed', { action, ...more }), me = () => S.me?.uid, hier = () => S.started && S.tab === 'feed', blad = () => NAV.feed || 'jou';
  const url = (p, klein) => (typeof p === 'string' && PAD.test(p) ? X.base() + p + (klein ? '?thumb=480x480' : '') : ''), nr = (n) => Number(n || 0).toLocaleString('nl-NL');
  const nm = (u) => (u === me() ? S.profile?.username : PROF[u]?.username) || _t('Onbekend'), naam = (u, tag = 'b') => h(tag, { 'data-fn': u, text: nm(u) }), av = (u, s) => X.avatar(u, nm(u), s, true, true);
  const LS = () => 'inf-feed-' + (me() || ''), fout = (e) => _x(e?.message) || _t('Dat lukte niet.');
  const knop = (cls, t, f, ic) => h('button', { class: cls, type: 'button', onclick: f }, ic ? h('span', { class: 'fd-i', html: ic }) : null, t);
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - st.skew - t) / 6e4)), d = new Date(t); return m < 1 ? _t('zojuist') : m < 60 ? _t('{0} min', m) : m < 1440 ? _t('{0} uur', Math.round(m / 60)) : m < 10080 ? _t('{0} d', Math.round(m / 1440)) : (d.getFullYear() === new Date().getFullYear() ? datum : datumJ).format(d); };

  /* ---------- wie ziet hem ---------- */
  // Wat we de vorige keer wisten geldt meteen, zodat het tabblad niet later in beeld springt.
  function begin() { st = nieuw(); st.uid = me(); NAV.feed = 'jou'; try { const o = JSON.parse(localStorage.getItem(LS()) || 'null'); if (o) { st.aan = !!o.aan; if (o.blad === 'volg') NAV.feed = 'volg'; } } catch { /* rommel */ } }
  const onthoud = () => { try { localStorage.setItem(LS(), JSON.stringify({ aan: st.aan, blad: ['jou', 'volg'].includes(blad()) ? blad() : 'jou' })); } catch { /* geen opslag */ } };
  function neem(r) { Object.assign(st, { ok: true, at: Date.now(), gekozen: !!r.gekozen, open: !!r.open, dicht: !!r.dicht, vraag: +r.vraag || 0, mode: r.mode || '', testers: r.testers || null, meld: +r.meld || 0, skew: r.now ? Date.now() - r.now : st.skew }); }
  let bezig = null;
  function haal() {
    if (!X.pb || !me()) return Promise.resolve(); if (bezig) return bezig; const uid = me();
    return bezig = api('get').then((r) => { if (me() !== uid) return; const was = [st.ok && st.gekozen, st.open, st.dicht, st.vraag].join(); neem(r); zetAan(!!r.aan); X.renderAdmin(); if (hier() && [st.gekozen, st.open, st.dicht, st.vraag].join() !== was) { st.vr = null; teken(); X.renderSidebar(); } }, (e) => { if (me() === uid && (e?.status === 404 || e?.status === 405)) zetAan(false); }).finally(() => { bezig = null; });
  }
  function zetAan(aan) { const was = st.aan; st.aan = aan; onthoud(); X.renderTabs(); if (!aan && S.tab === 'feed') X.setTab('dms'); else if (aan !== was && hier()) teken(); }
  function stop() { ro?.disconnect(); ro = null; pane = null; st = nieuw(); NAV.feed = 'jou'; }
  const terug = () => { if (st.aan && Date.now() - st.at > 2 * 60000) haal(); }; addEventListener('focus', () => { if (S.started) terug(); });

  /* ---------- ophalen ---------- */
  const zet = (l) => l.map((x) => { const o = st.p.get(x.id); if (o) { for (const k of ['ed', 'hart', 'hid', 'pin', 'ik', 'tot', 'prv']) delete o[k]; return Object.assign(o, x); } st.p.set(x.id, x); return x; });
  const laadN = (l) => X.loadProfiles(l.filter(Boolean));
  async function laad(meer) {
    const s = blad(), was = st.l[s]; if (was?.bezig) return; if (meer && !was?.meer) return;
    const o = was || (st.l[s] = { l: [], meer: false, at: 0 }), van = st; o.bezig = true; o.fout = '';
    try {
      const r = await api('lijst', { soort: s, voor: meer ? o.l[o.l.length - 1]?.at || 0 : 0 }); if (st !== van) return; const l = zet(r.posts || []); laadN(l.map((x) => x.uid));
      const erbij = meer ? l.filter((x) => !o.l.includes(x)) : l; o.l = meer ? o.l.concat(erbij) : l; o.meer = !!r.meer; if (!meer) o.at = Date.now(); o.bezig = false; if (hier() && blad() === s) { if (meer) plak(erbij); else teken(); }
    } catch (e) { if (st !== van) return; o.fout = fout(e); o.bezig = false; if (hier() && blad() === s) voet(); }
  }
  const kant = (u) => (u === me() ? (st.open && st.dicht ? !!st.kant[u] : !st.open) : st.kant[u]), sl = (u) => u + (kant(u) ? '~p' : ''), prof = (u) => st.prof.get(sl(u)), vergeetProf = (u) => { st.prof.delete(u); st.prof.delete(u + '~p'); };
  async function laadProfiel(uid, meer) {
    let k = sl(uid); const o = st.prof.get(k) || {}, van = st; if (o.bezig) return; o.bezig = true; st.prof.set(k, o);
    try { const r = await api('profiel', { uid, prv: !!kant(uid), voor: meer ? o.posts?.[o.posts.length - 1]?.at || 0 : 0 }); if (st !== van) return; if (uid !== me() && !!r.prv !== !!kant(uid) && sl(uid) === k) { st.prof.delete(k); st.kant[uid] = !!r.prv; k = sl(uid); st.prof.set(k, o); } const l = zet(r.posts || []); if (meer) { o.posts = o.posts.concat(l.filter((x) => !o.posts.includes(x))); o.meer = r.meer; } else { const pin = r.pin ? zet([r.pin])[0] : null; Object.assign(o, { pin: null, posts: null, ik: '', hij: '', fout: '' }, r, { pin, posts: r.posts ? l : null }); } o.at = Date.now(); }
    catch (e) { if (st !== van) return; if (meer) toast(fout(e)); else o.fout = fout(e); }
    o.bezig = false; if (hier() && wie() === uid && sl(uid) === k) teken();
  }
  async function laadRechts() { if (st.reAt && Date.now() - st.reAt < OUD) return; st.reAt = Date.now(); const van = st; try { const r = await api('rechts'); if (st !== van) return; neemRe(r); } catch { st.reAt = 0; } }
  function neemRe(r) { st.re = r; laadN([...(r.volgen || []), ...(r.vriend || [])].map((x) => x.uid)); tekenRe(); }
  async function laadVr() { if (!st.vraag || st.vr) return; st.vr = []; const van = st; try { const r = await api('mensen', { wat: 'vraag' }); if (st !== van) return; st.vr = r.mensen || []; laadN(st.vr.map((x) => x.uid)); tekenRe(); } catch { st.vr = null; } }
  const vers = () => { st.l = {}; st.prof.clear(); st.reAt = 0; };

  /* ---------- naar een plek ---------- */
  const wie = () => (blad() === 'mij' ? me() : blad().startsWith('u:') ? blad().slice(2) : '');
  let vorige = 'jou';
  function ga(b) {
    if (b === 'u:' + me()) b = 'mij'; if (!b.startsWith('u:')) vorige = b; else if (!blad().startsWith('u:')) vorige = blad(); if (b === blad() && hier()) { const o = st.l[b]; if (pane && pane.scrollTop > 40) { pane.scrollTo({ top: 0, behavior: 'smooth' }); return; } if (o) { o.l = []; o.at = 0; } vergeetProf(wie()); st.reAt = 0; teken(); return; }
    NAV.feed = b; onthoud(); const o = b.startsWith('u:') || b === 'mij' ? prof(wie()) : null; if (o) o.at = 0; if (S.tab !== 'feed') X.setTab('feed'); else { X.renderSidebar(); X.showMain(); }
  }
  // naar het Feed-profiel van iemand; prv = meteen naar het privéprofiel (true) of het openbare (false)
  function naar(u, prv) { const zelfde = hier() && wie() === u, was = !!kant(u); if (prv !== undefined) st.kant[u] = !!prv; if (zelfde && was !== !!kant(u)) teken(); else ga('u:' + u); }
  const PROFT = () => (!st.gekozen ? _t('Kies eerst je profiel') : st.open && st.dicht ? _t('Openbaar en privé') : st.dicht ? _t('Privéprofiel') : _t('Openbaar profiel'));
  function zij(list) {
    $('#sideTitle').textContent = _t('Feed'); const it = (id, t, d, ic, n) => h('button', { class: 'item set-nav' + (blad() === id ? ' active' : ''), type: 'button', onclick: () => ga(id) }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d })), n ? h('span', { class: 'unread', text: n > 99 ? '99+' : String(n) }) : null);
    list.append(it('jou', _t('Voor jou'), _t('Nieuwe openbare posts'), IC.jou), it('volg', _t('Volgend'), _t('Van mensen die jij volgt'), IC.volg), it('mij', _t('Mijn Feed-profiel'), PROFT(), IC.mij, st.vraag));
  }

  /* ---------- de pagina ---------- */
  function teken() {
    if (!hier()) return; const main = $('#main'); if (pane && pane.isConnected && pane.dataset.b) st.rol[pane.dataset.b] = pane.scrollTop;
    const zelfde = pane?.isConnected && pane.dataset.b === blad(), top = zelfde ? pane.scrollTop : st.rol[blad()] || 0; ro?.disconnect();
    pane = h('div', { class: 'pane fd', 'data-b': blad(), tabindex: '-1' }); main.replaceChildren(pane);
    if (!st.gekozen) { if (st.ok) pane.append(kiesPagina()); else { pane.append(h('div', { class: 'fd-laad' })); haal(); } return; }
    const uid = wie(), w = h('div', { class: 'fd-w' + (uid ? ' fd-p' : '') }); pane.append(h('div', { class: 'fd-tabs', role: 'tablist' }, [['jou', _t('Voor jou')], ['volg', _t('Volgend')], ['mij', _t('Profiel')]].map(([id, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(blad() === id), class: blad() === id ? 'aan' : '', onclick: () => ga(id) }, t, id === 'mij' && st.vraag ? h('i', { class: 'unread', text: String(st.vraag) }) : null))), w);
    if (uid) profiel(w, uid); else lijst(w);
    if (!uid || uid === me()) pane.append(h('button', { class: 'fd-fab', type: 'button', html: IC.plus, 'aria-label': _t('Nieuwe post'), onclick: () => maker() }));
    pane.scrollTop = top; pane.addEventListener('scroll', () => { if (pane.scrollHeight - pane.scrollTop - pane.clientHeight < 900) meer(); }, { passive: true });
    let b = 0; const mt = () => kols() * 2 + naast(); ro = new ResizeObserver(() => { const n = mt(); if (n !== b) { b = n; schik(); } }); ro.observe(pane); b = mt(); schik(); laadVr();
  }
  const breed = () => pane?.clientWidth || 0, kols = () => (breed() >= 1960 ? 3 : breed() >= 1340 ? 2 : 1), naast = () => breed() >= 960;
  const meer = () => { const u = wie(), o = u ? prof(u) : null; if (u) { if (o?.meer) laadProfiel(u, true); } else laad(true); };
  function lijst(w) {
    const o = st.l[blad()]; w.append(h('div', { class: 'fd-mid' }, h('button', { class: 'fd-nieuw', type: 'button', onclick: () => maker() }, av(me(), 40), h('span', { text: _t('Wat wil je delen?') }), h('i', { html: IC.foto })), h('div', { class: 'fd-ks' }), h('div', { class: 'fd-voet' })), h('aside', { class: 'fd-re' }));
    if (!o || Date.now() - o.at > OUD) laad(); laadRechts(); tekenRe();
  }
  // posts verdelen: steeds in de kortste kolom, zodat de nieuwste bovenaan blijven staan
  const hoogte = (p) => 130 + Math.min(260, Math.ceil(p.text.length / 60) * 24) + (p.foto.length ? 620 * hoog(p.foto[0]) : 0);
  let kh = [];
  function schik() {
    if (!pane?.isConnected) return; pane.toggleAttribute('data-naast', naast()); const ks = pane.querySelector('.fd-ks'); if (!ks) return; const n = kols(); kh = Array(n).fill(0); ks.style.setProperty('--n', n); ks.replaceChildren(...kh.map(() => h('div', { class: 'fd-k' })));
    const re = pane.querySelector('.fd-re'), mid = pane.querySelector('.fd-mid'); if (naast()) mid.after(re); else ks.after(re); plak(st.l[blad()]?.l || []);
  }
  function plak(l) { const ks = pane?.querySelector('.fd-ks'); if (!ks) return; for (const p of l) { if (X.isBlocked(p.uid)) continue; const i = kh.indexOf(Math.min(...kh)); kh[i] += hoogte(p); ks.children[i].append(kaart(p)); } if (!naast()) { const k = ks.children[0], re = pane.querySelector('.fd-re'); if (k.children[2] && re.parentElement !== k) k.children[2].before(re); } voet(); }
  function voet() {
    const v = pane?.querySelector('.fd-voet'), o = st.l[blad()]; if (!v || !o) return; const zie = o.l.some((p) => !X.isBlocked(p.uid));
    v.replaceChildren(...(o.fout ? [h('p', { text: o.fout }), knop('ghost', _t('Opnieuw proberen'), () => { o.fout = ''; voet(); laad(!!o.l.length); }, IC.her)] : o.bezig || !o.at ? [h('span', { class: 'fd-draai' })] : !zie && !o.meer ? leeg() : o.meer ? [h('span', { class: 'fd-draai' })] : [h('p', { text: _t('Je bent helemaal bij.') })]));
    if (o.meer && !o.bezig && !o.fout && pane.scrollHeight - pane.clientHeight < 300) laad(true);
  }
  const leeg = () => (blad() === 'volg' ? [h('b', { text: _t('Nog niets te zien') }), h('p', { text: _t('Hier komen de posts van mensen die je volgt.') }), knop('ghost', _t('Bekijk Voor jou'), () => ga('jou'))] : [h('b', { text: _t('Nog geen posts') }), h('p', { text: _t('Plaats de eerste en laat zien wat je doet.') }), knop('glow', _t('Nieuwe post'), () => maker())]);

  /* ---------- het blok rechts ---------- */
  function tekenRe() {
    const el = pane?.querySelector('.fd-re'); if (!el) return; const r = st.re || {}, uit = [], blok = (t, l, k) => { if (l.length) uit.push(h('section', { class: k ? 'fd-sg' : '' }, h('h3', { text: t }), h('div', { class: 'fd-rr' }, l))); };
    const rij = (u, sub, ...k) => h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', onclick: () => naar(u) }, av(u, 40), h('span', { class: 'item-text' }, naam(u), sub ? h('small', { text: sub }) : null)), k), x = (u, wat) => h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Niet nu'), 'aria-label': _t('Niet nu'), onclick: async (e) => { e.currentTarget.closest('.fd-m').remove(); try { neemRe(await api('nietnu', { uid: u, wat })); } catch (er) { toast(fout(er)); } } });
    blok(_t('Willen je volgen'), (st.vr || []).map((m) => rij(m.uid, '', knop('btn-ok sm', _t('Goedkeuren'), () => antwoord(m.uid, true)), h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Weigeren'), 'aria-label': _t('Weigeren'), onclick: () => antwoord(m.uid, false) }))));
    blok(_t('Ook vrienden worden?'), (r.vriend || []).map((m) => rij(m.uid, _t('Volgt jou'), knop('ghost sm', _t('Toevoegen'), async (e) => { const b = e.currentTarget; b.disabled = true; const q = await X.addFriend(PROF[m.uid]?.username || ''); toast(q.text); if (q.ok) { b.textContent = _t('Verstuurd'); } else b.disabled = false; }), x(m.uid, 'vriend'))), true);
    blok(_t('Vrienden op de Feed'), (r.volgen || []).slice(0, 8).map((m) => rij(m.uid, m.hij ? _t('Volgt jou') : _t('Jullie zijn vrienden'), volgKnop(m.uid, 'nee', (ik) => { if (ik !== 'nee') setTimeout(() => { if (st.re) { st.re.volgen = st.re.volgen.filter((q) => q.uid !== m.uid); tekenRe(); } }, 900); }, { prv: m.prv }), x(m.uid, 'volg'))), true);
    el.replaceChildren(...uit); el.hidden = !uit.length; pane.toggleAttribute('data-re', !!uit.length);
  }
  async function antwoord(u, ja) { st.vr = (st.vr || []).filter((m) => m.uid !== u); st.vraag = Math.max(0, st.vraag - 1); tekenRe(); X.renderTabs(); X.renderSidebar(); try { const r = await api('antwoord', { uid: u, ja }); st.vraag = +r.vraag || 0; vergeetProf(me()); st.reAt = 0; laadRechts(); if (wie() === me()) laadProfiel(me()); } catch (e) { toast(fout(e)); } X.renderTabs(); }

  /* ---------- volgen ---------- */
  const VT = (ik, hij) => (ik === 'ja' ? _t('Volgend') : ik === 'vraag' ? _t('Aangevraagd') : hij ? _t('Terugvolgen') : _t('Volgen'));
  function volgKnop(uid, ik, na, o = {}) {
    const b = h('button', { type: 'button' }), verf = () => { b.className = (ik === 'nee' ? 'btn-ok' : 'ghost') + (o.groot ? '' : ' sm') + ' fd-vk'; b.textContent = VT(ik, o.hij); }; verf();
    b.onclick = async () => { const doe = async () => { b.disabled = true; try { ik = (await api('volg', { uid, prv: !!o.prv, aan: ik === 'nee' })).ik; for (const p of st.p.values()) if (p.uid === uid && !!p.prv === !!o.prv) p.ik = ik; delete st.l.volg; verf(); na?.(ik); } catch (e) { toast(fout(e)); } b.disabled = false; }; if (ik === 'ja') vraag(_t('{0} niet meer volgen?', nm(uid)), o.prv ? _t('Je ziet de privéposts dan niet meer. Wil je ze later weer zien, dan moet {0} je opnieuw goedkeuren.', nm(uid)) : _t('Vrienden blijven jullie gewoon als je dat was.'), _t('Ontvolgen'), doe); else doe(); }; return b;
  }
  function vraag(t, d, ja, f, cls) { const k = h('button', { class: cls || 'btn-no', type: 'button', text: ja }); k.onclick = async () => { k.disabled = true; X.closeDialog(); await f(); }; X.openDialog(h('h3', { text: t }), h('p', { class: 'sub', text: d }), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Annuleren') }), k)); }

  /* ---------- een post ---------- */
  const hoog = (f) => Math.min(1.25, Math.max(.52, f.w && f.h ? f.h / f.w : .75));
  function kaart(p, los) {
    const own = p.uid === me(), el = h('article', { class: 'fd-post', 'data-fp': p.id }), kop = h('button', { class: 'fd-wie', type: 'button', onclick: () => { if (los) X.closeDialog(); naar(p.uid, !!p.prv); } }, av(p.uid, 42), h('span', { class: 'item-text' }, naam(p.uid), h('small', {}, p.prv ? h('i', { class: 'fd-ps', html: IC.slot, title: _t('Staat op het privéprofiel. Alleen goedgekeurde volgers zien deze post.') }) : null, h('time', { text: ago(p.at), title: heel.format(new Date(p.at)) }), p.ed ? h('span', { text: ' · ' + _t('bewerkt'), title: heel.format(new Date(p.ed)) }) : null, p.pin && los ? ' · ' + _t('vastgezet') : null)));
    el.append(h('header', {}, kop, !own && p.ik === 'nee' ? volgKnop(p.uid, 'nee', null, { prv: p.prv }) : null, h('button', { class: 'icon-btn', type: 'button', html: I.more, 'aria-label': _t('Meer opties'), 'aria-haspopup': 'menu', onclick: (e) => menu(e, p) })));
    if (p.hid) el.append(h('p', { class: 'fd-hid' }, h('span', { html: IC.oog }), own ? _t('Verborgen door een moderator. Alleen jij ziet deze post nog.') : _t('Verborgen. Alleen de maker en moderators zien deze post.')));
    if (p.text) el.append(tekst(p, los)); if (p.foto.length) el.append(fotos(p)); el.append(rij(p)); return el;
  }
  function tekst(p, los) {
    const t = h('div', { class: 'fd-t' + (!p.foto.length && p.text.length <= 90 && !p.text.includes('\n') ? ' groot' : '') }, X.richText(p.text)), w = h('div', { class: 'fd-tw' }, t); if (los || (p.text.length < 420 && p.text.split('\n').length < 9)) return w;
    t.classList.add('kort'); const k = h('button', { class: 'linkish', type: 'button', text: _t('Meer'), onclick: () => { const o = t.classList.toggle('kort'); k.textContent = o ? _t('Meer') : _t('Minder'); } }); w.append(k); return w;
  }
  function fotos(p) {
    const n = p.foto.length, baan = h('div', { class: 'fd-baan', style: `--v:${(1 / hoog(p.foto[0])).toFixed(4)}` }), el = h('div', { class: 'fd-foto' }, baan); let tik = 0;
    p.foto.forEach((f, i) => baan.append(h('img', { src: url(f.p), alt: _t('Foto {0} van {1}', i + 1, n), loading: 'lazy', decoding: 'async', draggable: 'false', onclick: () => { if (tik) { clearTimeout(tik); tik = 0; if (!p.hart) hart(p); plof(el); return; } tik = setTimeout(() => { tik = 0; X.openPhoto(url(f.p)); }, 260); } })));
    if (n > 1) {
      const t = h('em', { text: '1/' + n }), st_ = h('div', { class: 'fd-st' }, p.foto.map((_, i) => h('i', { class: i ? '' : 'aan' }))), nu = () => Math.round(baan.scrollLeft / Math.max(1, baan.clientWidth)), pijl = (d, ic, l) => h('button', { class: 'fd-pijl ' + (d < 0 ? 'l' : 'r'), type: 'button', html: ic, 'aria-label': l, onclick: () => baan.scrollTo({ left: (nu() + d) * baan.clientWidth, behavior: 'smooth' }) }), a = pijl(-1, IC.links, _t('Vorige foto')), b = pijl(1, IC.rechts, _t('Volgende foto'));
      const verf = () => { const i = Math.min(n - 1, nu()); t.textContent = i + 1 + '/' + n; [...st_.children].forEach((x, j) => x.classList.toggle('aan', i === j)); a.hidden = !i; b.hidden = i === n - 1; }; baan.addEventListener('scroll', verf, { passive: true }); a.hidden = true; el.append(t, a, b, st_);
    } return el;
  }
  const plof = (el) => { const i = h('span', { class: 'fd-plof', html: IC.vol }); el.append(i); setTimeout(() => i.remove(), 900); };
  const rij = (p) => h('footer', {}, h('button', { class: 'fd-hart' + (p.hart ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!p.hart), 'aria-label': p.hart ? _t('Hartje weghalen') : _t('Hartje geven'), html: p.hart ? IC.vol : IC.hart, onclick: () => hart(p) }), p.n ? h('button', { class: 'fd-n', type: 'button', text: nr(p.n), 'aria-label': _t('Wie vindt dit leuk?'), onclick: () => mensen(_t('Vinden dit leuk'), 'wie', { id: p.id }) }) : null);
  const elk = (id, f) => document.querySelectorAll(`[data-fp="${CSS.escape(id)}"]`).forEach(f);
  async function hart(p) {
    if (p.druk) return; p.druk = true; const aan = !p.hart, zetten = (v, n) => { p.hart = v; p.n = Math.max(0, n); elk(p.id, (e) => { const f = e.querySelector(':scope > footer'); if (f) { const nw = rij(p); if (v) nw.firstChild.classList.add('net'); f.replaceWith(nw); } const c = e.querySelector('.fd-tn'); if (c) c.lastChild.textContent = nr(p.n); }); };
    const was = p.n; zetten(aan, p.n + (aan ? 1 : -1)); try { const r = await api('hart', { id: p.id, aan }); if (r.n !== p.n) zetten(aan, r.n); } catch (e) { zetten(!aan, was); toast(fout(e)); } p.druk = false;
  }
  function menu(e, p) {
    e.stopPropagation(); const r = X.rect(e.currentTarget), own = p.uid === me(), n = nm(p.uid);
    X.openCtx(r.right - 210, r.bottom + 6, own ? [{ icon: I.pencil, label: _t('Bewerken'), run: () => maker(p) }, { icon: I.pin, label: p.pin ? _t('Niet meer vastzetten') : _t('Vastzetten op je profiel'), run: () => pin(p) }, st.open && st.dicht ? { icon: p.prv ? IC.wereld : IC.slot, label: p.prv ? _t('Naar je openbare profiel') : _t('Naar je privéprofiel'), run: () => (p.prv ? vraag(_t('Post openbaar maken?'), _t('Iedereen op de Feed kan deze post dan zien. De hartjes beginnen opnieuw.'), _t('Openbaar maken'), () => verplaats(p), 'btn-ok') : verplaats(p)) } : null, { icon: I.trash, label: _t('Verwijderen'), danger: true, run: () => vraag(_t('Post verwijderen?'), _t('De post, de foto’s en de hartjes gaan voorgoed weg.'), _t('Verwijderen'), () => weg(p)) }]
      : [p.ik === 'ja' ? { icon: I.x, label: _t('{0} ontvolgen', n), run: async () => { try { const ik = (await api('volg', { uid: p.uid, prv: !!p.prv, aan: false })).ik; for (const q of st.p.values()) if (q.uid === p.uid && !!q.prv === !!p.prv) q.ik = ik; delete st.l.volg; teken(); } catch (er) { toast(fout(er)); } } } : null, { icon: I.flag, label: _t('Post melden'), danger: true, run: () => X.report(p.uid, n, async (reasons, note) => { await api('meld', { id: p.id, reasons, note }); if (st.mode) haal(); }) }, { icon: I.ban, label: _t('{0} blokkeren', n), danger: true, run: () => X.confirmBlock(p.uid, n) }, X.isMod() ? { icon: IC.oog, label: p.hid ? 'Weer tonen' : 'Verbergen (moderator)', run: () => modDoe(p, p.hid ? 'terug' : 'verberg') } : null]);
  }
  async function modDoe(p, doe) { try { const r = await api('mod', { id: p.id, doe }); st.meld = +r.meld || 0; if (doe === 'weg') vergeet(p); else if (doe !== 'ok') { p.hid = doe === 'verberg'; elk(p.id, (e) => { if (e.matches('.fd-post')) e.replaceWith(kaart(p, !!e.closest('dialog'))); }); } X.renderAdmin(); return true; } catch (e) { toast(fout(e)); return false; } }
  async function pin(p) { const aan = !p.pin; try { await api('pin', { id: p.id, aan }); for (const q of st.p.values()) if (q.uid === me() && !!q.prv === !!p.prv) delete q.pin; if (aan) p.pin = true; toast(aan ? _t('Deze post staat nu bovenaan je Feed-profiel.') : _t('De post staat niet meer vast.')); vergeetProf(me()); if (wie() === me()) teken(); } catch (e) { toast(fout(e)); } }
  async function verplaats(p) { try { zet([(await api('verplaats', { id: p.id, prv: !p.prv })).post]); vergeetProf(me()); toast(p.prv ? _t('De post staat nu op je privéprofiel.') : _t('De post staat nu op je openbare profiel.')); if (hier()) teken(); } catch (e) { toast(fout(e)); } }
  function vergeet(p) { st.p.delete(p.id); for (const o of Object.values(st.l)) o.l = o.l.filter((x) => x !== p); for (const o of st.prof.values()) { if (o.posts) o.posts = o.posts.filter((x) => x !== p); if (o.pin === p) o.pin = null; } elk(p.id, (e) => e.remove()); }
  async function weg(p) { try { await api('weg', { id: p.id }); vergeet(p); const o = st.prof.get(me() + (p.prv ? '~p' : '')); if (o?.n) o.n--; toast(_t('Post verwijderd.')); teken(); } catch (e) { toast(fout(e)); } }
  const open = (p) => { X.openDialog(h('div', { class: 'fd-los' }, kaart(p, true), h('button', { class: 'icon-btn fd-x', type: 'button', html: I.x, 'aria-label': _t('Sluiten'), onclick: X.closeDialog }))); X.dlgKlas('fd-dlg'); };
  async function mensen(titel, action, o) {
    const l = h('div', { class: 'fd-ml-l' }, h('span', { class: 'fd-draai' })); X.openDialog(h('h3', { text: titel }), l, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Sluiten') })));
    try {
      const r = await api(action, o), eigen = o.wat === 'volgers' && o.uid === me(); laadN(r.mensen.map((m) => m.uid)); l.replaceChildren(...(r.mensen.length ? r.mensen.map((m) => { const e = h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', disabled: m.ik === 'geen', onclick: () => { X.closeDialog(); naar(m.uid); } }, av(m.uid, 40), h('span', { class: 'item-text' }, naam(m.uid))), m.ik === 'zelf' || m.ik === 'geen' ? null : volgKnop(m.uid, m.ik, null, { prv: m.prv }), eigen ? h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Volger weghalen'), 'aria-label': _t('Volger weghalen'), onclick: async () => { try { await api('volgerweg', { uid: m.uid, prv: !!o.prv }); e.remove(); vergeetProf(me()); if (wie() === me()) laadProfiel(me()); } catch (er) { toast(fout(er)); } } }) : null); return e; }) : [h('p', { class: 'hint', text: _t('Nog niemand.') })]));
    } catch (e) { l.replaceChildren(h('p', { class: 'hint', text: fout(e) })); }
  }

  /* ---------- Feed-profiel ---------- */
  function profiel(w, uid) {
    const o = prof(uid), prv = !!kant(uid), d = uid === me() ? S.profile || {} : PROF[uid] || {}, own = uid === me(); laadN([uid]); if (!o || !o.at || Date.now() - o.at > OUD) laadProfiel(uid);
    const terug_ = own ? null : knop('ghost sm fd-terug', _t('Terug'), () => ga(vorige), IC.links);
    if (o?.fout && !o.ok) { w.append(terug_ || '', h('div', { class: 'fd-voet' }, h('b', { text: nm(uid) }), h('p', { text: o.fout }), knop('ghost', _t('Opnieuw proberen'), () => { vergeetProf(uid); teken(); }, IC.her))); return; }
    const av_ = h('span', { class: 'avatar big', style: '--s:96px' }); X.paintBig(av_, d.avatar, uid, nm(uid), X.gifAv(uid, d)); const tel = (n, t, f) => h('button', { class: 'fd-c', type: 'button', disabled: !f, onclick: f }, h('b', { text: o?.n == null ? '–' : nr(n) }), h('span', { text: t })), kan = own || o?.kan;
    w.append(terug_ || '', h('div', { class: 'fd-ph' }, h('div', { class: 'fd-ban', style: 'background:' + X.banner(uid, d) }), h('div', { class: 'fd-pk' }, av_, h('div', { class: 'fd-pt' }, h('h2', {}, naam(uid, 'span'), (own || o?.at) && prv ? h('span', { class: 'fd-slot', html: IC.slot, title: _t('Privéprofiel') }) : null), o?.hij === 'ja' ? h('small', { class: 'fd-hij', text: _t('Volgt jou') }) : null, d.bio ? h('p', { text: d.bio }) : null),
      h('div', { class: 'fd-cs' }, tel(o?.n, o?.n === 1 ? _t('post') : _t('posts')), tel(o?.volgers, o?.volgers === 1 ? _t('volger') : _t('volgers'), kan && (() => mensen(_t('Volgers'), 'mensen', { uid, prv, wat: 'volgers' }))), tel(o?.volgend, _t('volgend'), kan && (() => mensen(_t('Volgend'), 'mensen', { uid, prv, wat: 'volgend' })))),
      h('div', { class: 'fd-pa' }, own ? [knop('glow sm fd-np', _t('Nieuwe post'), () => maker()), knop('ghost sm', _t('Profielen'), zicht, st.open && st.dicht ? null : prv ? IC.slot : IC.wereld)] : o?.at ? [volgKnop(uid, o.ik || 'nee', () => laadProfiel(uid), { groot: 1, hij: o.hij === 'ja' && !(prv && o.open), prv }), knop('ghost', _t('Profiel'), () => X.openProfile(uid))] : null))));
    if (own ? st.open && st.dicht : o?.open && o?.dicht) w.append(h('div', { class: 'seg fd-kant', role: 'tablist' }, [[false, _t('Openbaar'), IC.wereld], [true, _t('Privé'), IC.slot]].map(([v, t, ic]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(prv === v), class: prv === v ? 'active' : '', onclick: () => { if (prv !== v) naar(uid, v); } }, h('span', { class: 'fd-i', html: ic }), t))));
    if (own && st.vraag) { const re = h('aside', { class: 'fd-re fd-vrg' }); w.append(re); tekenRe(); re.querySelectorAll('section:nth-child(n+2)').forEach((x) => x.remove()); }
    const l = o?.posts ? [...(o.pin ? [o.pin] : []), ...o.posts.filter((p) => p !== o.pin)] : null;
    if (!o?.at) w.append(h('div', { class: 'fd-voet' }, h('span', { class: 'fd-draai' }))); else if (!kan) w.append(h('div', { class: 'fd-voet fd-dicht' }, h('span', { html: IC.slot }), h('b', { text: _t('Dit is een privéprofiel') }), h('p', { text: o.ik === 'vraag' ? _t('{0} moet je verzoek nog goedkeuren. Daarna zie je hier de posts.', nm(uid)) : _t('Volg dit profiel om de posts te zien. {0} keurt je eerst goed.', nm(uid)) })));
    else if (!l?.length) w.append(h('div', { class: 'fd-voet' }, h('b', { text: _t('Nog geen posts') }), h('p', { text: own ? (prv ? _t('Wat je hier plaatst, zien alleen de volgers die je goedkeurt.') : _t('Wat je plaatst, staat straks hier bij elkaar.')) : _t('{0} heeft nog niets geplaatst.', nm(uid)) })));
    else w.append(h('div', { class: 'fd-rs' }, l.map((p) => tegel(p, p === o.pin))), h('div', { class: 'fd-voet' }, o.meer ? h('span', { class: 'fd-draai' }) : null));
  }
  function tegel(p, vast) {
    const f = p.foto[0]; return h('button', { class: 'fd-tg' + (f ? '' : ' fd-tt') + (p.hid ? ' dof' : ''), type: 'button', 'data-fp': p.id, 'aria-label': p.text.slice(0, 80) || _t('Post met foto'), onclick: () => open(p) }, f ? h('img', { src: url(f.p, true), alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => { if (e.target.src !== url(f.p)) e.target.src = url(f.p); } }) : h('p', { text: p.text }),
      h('span', { class: 'fd-ti' }, vast ? h('i', { html: I.pin, title: _t('Vastgezet') }) : null, p.hid ? h('i', { html: IC.oog }) : null, p.foto.length > 1 ? h('i', { html: IC.lagen }) : null), h('span', { class: 'fd-tn' }, h('i', { html: IC.vol }), h('span', { text: nr(p.n) })));
  }

  /* ---------- openbaar of privé ---------- */
  const SOORT = () => [['open', _t('Openbaar profiel'), _t('Iedereen op de Feed ziet deze posts en kan je volgen.'), IC.wereld], ['dicht', _t('Privéprofiel'), _t('Je keurt elke volger eerst goed. Alleen zij zien deze posts.'), IC.slot]];
  // Eén of allebei aanzetten. nu = { open, dicht }
  function keuze(nu, f) {
    const el = h('div', { class: 'fd-kz', role: 'group' }), tip = h('p', { class: 'hint fd-kt' }), verf = () => { el.replaceChildren(...SOORT().map(([k, t, d, ic]) => h('button', { type: 'button', role: 'checkbox', 'aria-checked': String(!!nu[k]), class: nu[k] ? 'aan' : '', onclick: () => { nu[k] = !nu[k]; verf(); el.children[k === 'open' ? 0 : 1].focus(); f(); } }, h('span', { html: ic }), h('b', { text: t }), h('small', { text: d }), h('i', { class: 'fd-vink', html: IC.vink })))); tip.textContent = nu.open && nu.dicht ? _t('Per post kies je op welk profiel hij komt. Elk profiel heeft zijn eigen volgers.') : st.gekozen && ((st.open && !nu.open) || (st.dicht && !nu.dicht)) && (nu.open || nu.dicht) ? _t('De posts op het profiel dat je uitzet, ziet dan niemand meer. Zet je het weer aan, dan staan ze er weer.') : !nu.open && !nu.dicht && st.gekozen ? _t('Er moet minstens één profiel aan staan.') : ''; };
    verf(); return [el, tip];
  }
  async function zetProf(v) { const r = await api('profielen', v); neem(r); st.vr = null; vers(); X.renderTabs(); X.renderSidebar(); teken(); }
  function kiesPagina() { const v = { open: false, dicht: false }, b = h('button', { class: 'glow', type: 'button', disabled: true, text: _t('Beginnen'), onclick: async () => { b.disabled = true; try { await zetProf(v); } catch (e) { toast(fout(e)); b.disabled = false; } } }); return h('div', { class: 'fd-start' }, h('h2', { text: _t('Wie mag jouw posts zien?') }), h('p', { class: 'sub', text: _t('Kies een openbaar profiel, een privéprofiel of allebei. Je kunt het later altijd veranderen op je Feed-profiel.') }), keuze(v, () => { b.disabled = !v.open && !v.dicht; }), b); }
  function zicht() { const v = { open: st.open, dicht: st.dicht }, b = h('button', { class: 'glow', type: 'button', text: _t('Opslaan'), onclick: async () => { if (v.open === st.open && v.dicht === st.dicht) { X.closeDialog(); return; } b.disabled = true; try { await zetProf(v); X.closeDialog(); } catch (e) { toast(fout(e)); b.disabled = false; } } }); X.openDialog(h('h3', { text: _t('Jouw Feed-profielen') }), keuze(v, () => { b.disabled = !v.open && !v.dicht; }), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Annuleren') }), b)); X.dlgKlas('fd-mkd'); }

  /* ---------- een post maken of aanpassen ---------- */
  // Elke foto wordt kleiner gemaakt en opnieuw opgeslagen: zo gaat ook de plek waar hij gemaakt is eruit.
  async function klein(f) {
    let b = null; try { b = await createImageBitmap(f); } catch { /* geen foto */ } if (!b) throw new Error(_t('Dit bestand kan ik niet als afbeelding lezen.'));
    for (const [max, q] of [[2048, .87], [1600, .8]]) { const k = Math.min(1, max / Math.max(b.width, b.height)), w = Math.max(1, Math.round(b.width * k)), hh = Math.max(1, Math.round(b.height * k)), c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); g.drawImage(b, 0, 0, w, hh); const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (blob && blob.size < 3.9 * 1048576) { b.close?.(); return { blob, w, h: hh }; } }
    b.close?.(); throw new Error(_t('Deze foto is te groot.'));
  }
  function maker(p) {
    if (!st.gekozen) { ga('jou'); return; } const vast = !!p && Date.now() - st.skew > (p.tot || 0), fs = (p?.foto || []).map((f) => ({ id: f.id, src: url(f.p), v: 1 })), was = fs.map((f) => f.id).join();
    const t = h('textarea', { class: 'inp fd-inv', maxlength: TEKST, rows: 4, placeholder: _t('Wat wil je delen?'), 'aria-label': _t('Tekst van je post') }), rj = h('div', { class: 'fd-fs' }), err = h('p', { class: 'err', role: 'alert' }), tl = h('span', { class: 'fd-tel' }), inp = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true }), go = h('button', { class: 'glow', type: 'button' });
    t.value = p ? p.text : st.concept || ''; let prv = p ? !!p.prv : wie() === me() && hier() ? !!kant(me()) : !st.open; let klaar = false, stuurt = false, sleept = null;
    const groei = () => { t.style.height = 'auto'; t.style.height = Math.min(320, t.scrollHeight + 4) + 'px'; }, staat = () => { const b = fs.some((f) => f.v < 1 && !f.err), n = t.value.length; tl.textContent = n > TEKST - 200 ? n + '/' + TEKST : ''; go.disabled = stuurt || b || fs.some((f) => f.err) || (!t.value.trim() && !fs.length); go.textContent = stuurt ? _t('Bezig…') : b ? _t('Uploaden…') : p ? _t('Opslaan') : _t('Post plaatsen'); };
    const verf = () => { rj.replaceChildren(...fs.map((f, i) => { const e = h('div', { class: 'fd-f' + (f.err ? ' mis' : ''), draggable: String(!vast && fs.length > 1) }, h('img', { src: f.src, alt: _t('Foto {0}', i + 1), draggable: 'false' }), f.v < 1 && !f.err ? h('i', { class: 'fd-bar', style: `--v:${f.v}` }) : null, f.err ? h('small', { text: f.err }) : null, vast ? null : h('button', { class: 'fd-fx', type: 'button', html: I.x, 'aria-label': _t('Foto weghalen'), onclick: () => { f.stop?.(); f.weg = true; fs.splice(fs.indexOf(f), 1); verf(); } }), !vast && i ? h('button', { class: 'fd-fl', type: 'button', html: IC.links, 'aria-label': _t('Naar voren'), title: _t('Naar voren'), onclick: () => { const j = fs.indexOf(f); fs.splice(j, 1); fs.splice(j - 1, 0, f); verf(); } }) : null); f.el = e;
      e.addEventListener('dragstart', (ev) => { sleept = f; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ''); }); e.addEventListener('dragover', (ev) => { if (!sleept || sleept === f) return; ev.preventDefault(); const a = fs.indexOf(sleept), b = fs.indexOf(f); fs.splice(a, 1); fs.splice(b, 0, sleept); verf(); }); e.addEventListener('dragend', () => { sleept = null; }); return e; }), ...(!vast && fs.length < FOTOS ? [h('button', { class: 'fd-erbij', type: 'button', onclick: () => inp.click() }, h('span', { html: IC.foto }), fs.length ? null : h('b', { text: _t('Foto’s toevoegen') }))] : [])); rj.classList.toggle('leeg', !fs.length); rj.hidden = vast && !fs.length; staat(); };
    const erbij = (l) => { err.textContent = ''; const a = [...l].filter((f) => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)); if (!a.length) return; if (a.length > FOTOS - fs.length) err.textContent = _t('Er passen {0} foto’s in één post.', FOTOS); for (const file of a.slice(0, FOTOS - fs.length)) { const f = { src: URL.createObjectURL(file), v: 0 }; fs.push(f); stuur(f, file); } verf(); };
    async function stuur(f, file) {
      try { const k = await klein(file); if (f.weg) return; const fd = new FormData(); fd.append('file', k.blob, 'foto.jpg'); fd.append('w', k.w); fd.append('h', k.h); const u = X.pbUpload('/api/feed-foto', fd, (v) => { f.v = Math.min(.98, v); f.el?.querySelector('.fd-bar')?.style.setProperty('--v', f.v); }); f.stop = u.abort; const r = await u.promise; f.id = r.foto.id; f.v = 1; }
      catch (e) { if (e?.aborted || f.weg) return; f.err = fout(e); } if (!klaar) verf();
    }
    inp.addEventListener('change', () => { erbij(inp.files); inp.value = ''; }); t.addEventListener('input', () => { groei(); staat(); }); t.addEventListener('paste', (e) => { const l = [...(e.clipboardData?.files || [])]; if (l.length && !vast) { e.preventDefault(); erbij(l); } });
    go.onclick = async () => {
      stuurt = true; err.textContent = ''; staat(); const o = p ? { text: t.value } : { text: t.value, prv }, ids = fs.map((f) => f.id); if (!p || ids.join() !== was) o.foto = ids;
      try { const r = await api(p ? 'wijzig' : 'plaats', p ? { id: p.id, ...o } : o), [q] = zet([r.post]); klaar = true; X.closeDialog(); if (p) { elk(p.id, (e) => { if (e.matches('.fd-post')) e.replaceWith(kaart(q)); }); toast(_t('Opgeslagen.')); if (wie()) laadProfiel(wie()); } else { for (const k of ['jou', 'volg']) if (st.l[k]) st.l[k].l.unshift(q); vergeetProf(me()); st.kant[me()] = prv; st.rol = {}; toast(_t('Je post staat erop.')); if (hier()) { if (blad().startsWith('u:')) ga('mij'); else { if (pane) pane.scrollTop = 0; teken(); } } } }
      catch (e) { stuurt = false; err.textContent = fout(e); staat(); }
    };
    const wis = () => { if (!p) st.concept = klaar || dicht.zeker ? '' : t.value; for (const f of fs) { f.weg = true; f.stop?.(); if (f.src.startsWith('blob:')) URL.revokeObjectURL(f.src); } }, dicht = () => { if (!p && !klaar && (t.value.trim() || fs.length) && !dicht.zeker) { dicht.zeker = 1; err.textContent = _t('Je post is nog niet geplaatst. Klik nog een keer om hem weg te gooien.'); return; } X.closeDialog(); };
    const waar = h('small'), kies = !p && st.open && st.dicht ? h('div', { class: 'seg fd-kant', role: 'radiogroup', 'aria-label': _t('Op welk profiel?') }) : null, zeg = () => { waar.replaceChildren(h('span', { html: prv ? IC.slot : IC.wereld }), prv ? _t('Alleen je goedgekeurde volgers') : _t('Iedereen op de Feed')); kies?.replaceChildren(...[[false, _t('Openbaar'), IC.wereld], [true, _t('Privé'), IC.slot]].map(([v, s, ic]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(prv === v), class: prv === v ? 'active' : '', onclick: () => { prv = v; zeg(); } }, h('span', { class: 'fd-i', html: ic }), s))); }; zeg();
    const doos = h('div', { class: 'fd-maak' }, h('div', { class: 'fd-mk' }, av(me(), 40), h('span', { class: 'item-text' }, naam(me()), waar), kies), t, rj, vast && fs.length ? h('p', { class: 'hint', text: _t('Foto’s aanpassen kan alleen het eerste half uur.') }) : null, inp, err, h('div', { class: 'dlg-actions' }, tl, h('button', { class: 'ghost', type: 'button', onclick: dicht, text: _t('Annuleren') }), go));
    doos.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); doos.classList.add('over'); } }); doos.addEventListener('dragleave', () => doos.classList.remove('over')); doos.addEventListener('drop', (e) => { doos.classList.remove('over'); if (vast || !e.dataTransfer?.files?.length) return; e.preventDefault(); erbij(e.dataTransfer.files); });
    X.openDialog(h('h3', { text: p ? _t('Post bewerken') : _t('Nieuwe post') }), doos); X.dlgKlas('fd-mkd'); X.bijSluiten(wis); verf(); groei(); if (!X.isMobile) t.focus();
  }

  /* ---------- in het gewone profiel ---------- */
  function profKnop(uid) {
    if (!st.aan) return null; const b = h('button', { class: 'ghost pf-feed', type: 'button', text: _t('Feed'), title: _t('Feed-profiel bekijken'), hidden: true, onclick: () => { X.closeDialog(); naar(uid); } });
    if (uid === me()) b.hidden = !st.gekozen; else { const k = st.heeft.get(uid); if (k !== undefined) b.hidden = !k; if (k === undefined || !k) api('heeft', { uid }).then((r) => { st.heeft.set(uid, !!r.ja); b.hidden = !r.ja; }, () => {}); } return b;
  }

  /* ---------- Admin -> Feed ---------- */
  function buildAdmin() {
    const el = h('div', { class: 'adm-cards fd-adm' }), zoek = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op naam…', autocomplete: 'off', 'aria-label': 'Iemand zoeken' }), hits = h('div'), kz = h('div', { class: 'fd-aw' }), seg = h('div', { class: 'seg fd-seg', role: 'radiogroup', 'aria-label': 'Wie ziet de Feed?' }), uitleg = h('p', { class: 'hint' }), test = h('div', { class: 'fd-at' }, h('b', { text: 'Gekozen mensen' }), kz, zoek, hits); let druk = false, klaar = false;
    const OUDE = 'Zet eerst server-update pb364 op de server.', ST = [['off', 'Niemand', 'De Feed staat uit. Niemand ziet hem, ook jij niet. Alles wat geplaatst is, blijft bewaard.'], ['mods', 'Alleen admins', 'Alleen admins zien de Feed. In Infinitum zijn admins en moderators hetzelfde: iedereen met de moderator-badge.'], ['test', 'Ook gekozen mensen', 'Admins en de mensen hieronder zien de Feed.'], ['all', 'Iedereen', 'Iedereen ziet de Feed.']];
    const zetten = async (mode, testers) => { if (druk) return; druk = true; verf(); try { const r = await api('config', { mode, ...(testers ? { testers } : {}) }); neem(r); zetAan(!!r.aan); toast('Opgeslagen.'); } catch (e) { toast(e?.status === 404 ? OUDE : e?.message || 'Opslaan mislukt.'); } druk = false; verf(); };
    const lijst_ = () => X.mensen() || [], hoe = (u) => lijst_().find((m) => m.uid === u)?.username || PROF[u]?.username || u;
    const zoekN = () => { const q = zoek.value.trim().toLowerCase(), l = q ? lijst_().filter((m) => !st.testers?.includes(m.uid) && String(m.username || '').toLowerCase().includes(q)).slice(0, 8) : []; hits.replaceChildren(...l.map((m) => h('button', { class: 'fd-ml', type: 'button', onclick: () => { zoek.value = ''; zoekN(); zetten(st.mode, [...(st.testers || []), m.uid]); } }, X.avatar(m.uid, m.username, 32, true, true), h('span', { class: 'item-text' }, h('b', { text: m.username || 'Onbekend' })), h('span', { class: 'fd-i', html: IC.plus })))); };
    const verf = () => {
      seg.replaceChildren(...ST.map(([m, t]) => h('button', { type: 'button', role: 'radio', class: st.mode === m ? 'active' : '', 'aria-checked': String(st.mode === m), disabled: druk || !st.mode, text: t, onclick: () => st.mode !== m && zetten(m) }))); uitleg.textContent = st.mode ? ST.find((x) => x[0] === st.mode)?.[2] || '' : st.ok ? '' : OUDE; test.hidden = st.mode !== 'test';
      kz.replaceChildren(...(st.testers?.length ? st.testers.map((u) => h('span', { class: 'fd-chip' }, X.avatar(u, hoe(u), 24, true, true), hoe(u), h('button', { type: 'button', html: I.x, 'aria-label': hoe(u) + ' weghalen', onclick: () => zetten(st.mode, st.testers.filter((x) => x !== u)) }))) : [h('p', { class: 'hint', text: 'Nog niemand gekozen.' })]));
    };
    const ml = h('div', { class: 'fd-gm' }), wis = h('div', { class: 'seg fd-seg2' }), laadM = async () => {
      wis.replaceChildren(...[[false, 'Nieuw'], [true, 'Bekeken']].map(([k, t]) => h('button', { type: 'button', class: klaar === k ? 'active' : '', text: t, onclick: () => { klaar = k; laadM(); } }))); if (!st.mode) { ml.replaceChildren(); return; }
      ml.replaceChildren(h('span', { class: 'fd-draai' })); try { const r = await api('meldingen', { klaar }), l = zet(r.posts || []); laadN(l.flatMap((p) => [p.uid, ...p.meld.map((m) => m.uid)])); ml.replaceChildren(...(l.length ? l.map(gemeld) : [h('p', { class: 'hint', text: klaar ? 'Nog geen meldingen bekeken.' : 'Er zijn geen nieuwe meldingen.' })])); } catch (e) { ml.replaceChildren(h('p', { class: 'hint', text: e?.message || 'Laden mislukt.' })); }
    };
    const gemeld = (p) => { const e = h('div', { class: 'fd-gr' }), doe = (t, d, cls) => h('button', { class: cls || 'ghost sm', type: 'button', text: t, onclick: async (ev) => { ev.currentTarget.disabled = true; if (await modDoe(p, d)) laadM(); else ev.target.disabled = false; } });
      e.append(kaart(p), h('div', { class: 'fd-gd' }, p.meld.map((m) => h('p', {}, naam(m.uid), h('span', { text: ' ' + m.reasons.map(_x).join(', ') + ' · ' + ago(m.at) }), m.note ? h('q', { text: m.note }) : null)), h('div', { class: 'fd-gk' }, klaar ? null : doe('In orde', 'ok'), p.hid ? doe('Weer tonen', 'terug') : doe('Verbergen', 'verberg'), h('button', { class: 'btn-no sm', type: 'button', text: 'Verwijderen', onclick: () => vraag('Post van ' + nm(p.uid) + ' verwijderen?', 'De post en de foto’s gaan voorgoed weg. Verbergen kan ook, dat is terug te draaien.', 'Verwijderen', async () => { if (await modDoe(p, 'weg')) laadM(); }) })))); return e; };
    zoek.addEventListener('input', zoekN); el.append(h('div', { class: 'adm-card' }, h('h3', { text: 'Wie ziet de Feed?' }), seg, uitleg, test), h('div', { class: 'adm-card' }, h('div', { class: 'fd-gh' }, h('h3', { text: 'Gemelde posts' }), wis), ml)); verf(); haal().then(() => { verf(); laadM(); }); return el;
  }

  const naamWijzig = (u) => { document.querySelectorAll(`[data-fn="${CSS.escape(u)}"]`).forEach((e) => { e.textContent = nm(u); }); if (pane) { const ch = av(u, 20).dataset.ch; document.querySelectorAll(`.fd .avatar[data-gid="${CSS.escape(u)}"], .fd-post .avatar[data-gid="${CSS.escape(u)}"]`).forEach((e) => { e.dataset.ch = ch; }); } if (hier() && wie() === u && st.gekozen) teken(); };
  return { begin, start: haal, haal, stop, zij, teken, buildAdmin, profKnop, naamWijzig, vers: () => { vers(); if (hier()) teken(); }, aan: () => st.aan, badge: () => (st.aan ? st.vraag : 0), meld: () => st.meld, klik: () => ga(blad()) };
}
