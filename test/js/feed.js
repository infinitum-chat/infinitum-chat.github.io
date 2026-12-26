import { _t, _x, _df } from './i18n.js?v=1.0.55';
import { createKijk, zelf, zetZelf, VID_IC } from './feedvid.js?v=1.0.2';
import { inkorten, verwerk, isVideo, klok } from './video.js?v=1.0.2';
import { createPlus, OFF, isP, PLUS_IC } from './feedplus.js?v=1.0.0';
/* De Feed (pb364 en pb365, server: lib/feed364.js en lib/feed365.js, POST /api/feed en /api/feed-foto).
   Posts met tekst en foto's (tot 10), hartjes, volgen, een Feed-profiel, melden, reacties met antwoorden, en meldingen in het meldingencentrum.
   - Reacties en meldingen kunnen pas als de server ze kent (st.v >= 2, pb365); anders laat de app ze weg.
   - Eén account heeft een openbaar profiel, een privéprofiel of allebei (st.open, st.dicht), elk met eigen posts en volgers. prv = hoort bij het privéprofiel; st.kant onthoudt per persoon welke van de twee je bekijkt.
   - Video's (pb366, st.v >= 3): kijken in js/feedvid.js, opnemen en kleiner maken in js/video.js. Een video is een 'foto' met v = de video en d = seconden erbij.
   - Wie hem ziet, bepaalt de server (config/feed, Admin -> Feed; begint bij alleen admins). Kent de server /api/feed niet, dan bestaat het tabblad niet.
   - me() = het profiel dat je nu op de Feed gebruikt: jijzelf of een extra profiel (st.als, js/feedplus.js); echt() = altijd jijzelf.
   - NAV.feed = 'jou' (nieuwste openbare posts), 'volg' (wie jij volgt), 'video' (één video per keer), 'mij' (je eigen Feed-profiel), 'u:<uid>' (dat van een ander) of 'k:#onderwerp' en 'k:@plek|NL' (alles daarover).
   - Herplaatsen (pb367, st.v >= 4): p.h = hoe vaak, p.her = door jou, p.door = wie die jij volgt het deed (dan staat de post op dat moment in je lijst). st.w = welk blad van een profiel: '', 'her' of 'bw' (bewaard, alleen bij jezelf).
   - Posts staan altijd onder elkaar. Op een breed scherm staat rechts wie je kunt volgen; is het smal, dan staat dat blok tussen de posts.
   - Reacties: op de computer een paneel rechts (de post of video schuift naar links), op de telefoon een blad dat van onderen komt (praatLos). */
const P = (d, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const HART = '<path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z"/>';
export const FEED_IC = P('<rect x="4" y="3.500" width="16" height="12" rx="3"/><path d="M4 12.500l4-3.500 3.500 3 3-2.500 5.500 4.500M7 20.500h10"/>');
const IC = {
  jou: P('<path d="M12 3.500l2.300 5.400 5.700.6-4.300 3.900 1.200 5.800L12 16.300l-4.900 2.900 1.200-5.800L4 9.500l5.700-.6z"/>'), volg: P('<circle cx="9" cy="8.500" r="3.500"/><path d="M2.800 19.500a6.200 6.200 0 0 1 12.400 0M16 11.500l2 2 3.500-4"/>'), mij: P('<circle cx="12" cy="8.500" r="3.800"/><path d="M4.800 20a7.200 7.200 0 0 1 14.400 0"/>'),
  hart: P(HART), vol: P(HART, 'currentColor'), foto: P('<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><circle cx="8.800" cy="9.800" r="1.600"/><path d="M4 17l4.800-4.300 3.400 3 3-2.700 5 4.300"/>'), lagen: P('<rect x="3.500" y="7.500" width="13" height="13" rx="2.500"/><path d="M8 4h10a2.500 2.500 0 0 1 2.500 2.500v10"/>'),
  slot: P('<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>'), wereld: P('<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5.500 5 11.500 0 17M12 3.500c-5 5.500-5 11.500 0 17"/>'), oog: P('<path d="M3 3l18 18M10.600 5.100A10 10 0 0 1 12 5c6.400 0 10 7 10 7a17 17 0 0 1-3.200 4M6.600 6.600C3.900 8.400 2 12 2 12s3.600 7 10 7a9.600 9.600 0 0 0 5.400-1.600"/>'),
  links: P('<path d="M15 5l-7 7 7 7"/>'), rechts: P('<path d="M9 5l7 7-7 7"/>'), plus: P('<path d="M12 5.500v13M5.500 12h13"/>'), vink: P('<path d="M5 12.500l4.500 4.500L19 7.500"/>'), praat: P('<path d="M20.500 11.700a8 8 0 0 1-11.700 7.100L4 20l1.300-4.400A8 8 0 1 1 20.500 11.700z"/>'), stuur: P('<path d="M12 19V5.500M6 11.500l6-6 6 6"/>'), klok: P('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'),
  her: P('<path d="M17 3l3.500 3.500L17 10M20 6.500H8.500a4.500 4.500 0 0 0-4.500 4.500v.5M7 21l-3.500-3.500L7 14M4 17.500h11.500a4.500 4.500 0 0 0 4.500-4.500v-.5"/>'), raster: P('<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>'),
  video: VID_IC, weer: P('<path d="M20 12a8 8 0 1 1-2.500-5.800M20 4v4.500h-4.500"/>')
};
const FOTOS = 10, TEKST = 2000, RTEKST = 500, OUD = 4 * 60000, PAD = /^\/api\/files\/feedMedia\/[A-Za-z0-9]{5,40}\/[A-Za-z0-9_.-]{1,250}$/;
const datum = _df({ day: 'numeric', month: 'long' }), datumJ = _df({ day: 'numeric', month: 'long', year: 'numeric' }), heel = _df({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function createFeed(X) {
  const { h, $, S, I, PROF, NAV, toast } = X;
  const nieuw = () => ({ aan: false, ok: false, gekozen: false, open: false, dicht: false, kant: {}, vraag: 0, mode: '', testers: null, meld: 0, v: 1, uit: [], nieuw: 0, uid: '', at: 0, l: {}, p: new Map(), prof: new Map(), re: null, reAt: 0, vr: null, heeft: new Map(), rol: {}, skew: 0, video: null, w: {}, als: '', pag: [], uitn: [], pgk: '', bew: null });
  let st = nieuw(), pane = null, ro = null;
  const echt = () => S.me?.uid, me = () => st.als || echt(), ping = (l) => { for (const nid of [].concat(l || [])) if (nid) X.push(nid); };   // ping: ook een melding op de telefoon van de ander
  const api = async (action, more) => { const r = await X.pbCall('/api/feed', { action, ...(st.als ? { als: st.als } : {}), ...more }); if (r?.pn) ping(r.pn); return r; };
  const hier = () => S.started && S.tab === 'feed', blad = () => NAV.feed || 'jou';
  const url = (p, klein) => (typeof p === 'string' && PAD.test(p) ? X.base() + p + (klein ? '?thumb=480x480' : '') : ''), nr = (n) => Number(n || 0).toLocaleString('nl-NL');
  const nm = (u) => (u === echt() ? S.profile?.username : PROF[u]?.username) || _t('Onbekend'), naam = (u, tag = 'b') => h(tag, { 'data-fn': u, text: nm(u) }), av = (u, s) => X.avatar(u, nm(u), s, true, true);
  const LS = () => 'inf-feed-' + (echt() || ''), fout = (e) => _x(e?.message) || _t('Dat lukte niet.');
  const knop = (cls, t, f, ic) => h('button', { class: cls, type: 'button', onclick: f }, ic ? h('span', { class: 'fd-i', html: ic }) : null, t);
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - st.skew - t) / 6e4)), d = new Date(t); return m < 1 ? _t('zojuist') : m < 60 ? _t('{0} min', m) : m < 1440 ? _t('{0} uur', Math.round(m / 60)) : m < 10080 ? _t('{0} d', Math.round(m / 1440)) : (d.getFullYear() === new Date().getFullYear() ? datum : datumJ).format(d); };

  /* ---------- wie ziet hem ---------- */
  // Wat we de vorige keer wisten geldt meteen, zodat het tabblad niet later in beeld springt.
  function begin() { st = nieuw(); st.uid = echt(); NAV.feed = 'jou'; pad.length = 0; try { const o = JSON.parse(localStorage.getItem(LS()) || 'null'); if (o) { st.aan = !!o.aan; st.v = +o.v || 1; if (o.blad === 'volg' || (o.blad === 'video' && st.v > 2)) NAV.feed = o.blad; if (st.v > 4 && isP(o.als)) st.als = o.als; } } catch { /* rommel */ } }
  const onthoud = () => { try { localStorage.setItem(LS(), JSON.stringify({ aan: st.aan, v: st.v, als: st.als, blad: ['jou', 'volg', 'video'].includes(blad()) ? blad() : 'jou' })); } catch { /* geen opslag */ } };
  function neem(r) { Object.assign(st, { ok: true, at: Date.now(), gekozen: !!r.gekozen, open: !!r.open, dicht: !!r.dicht, vraag: +r.vraag || 0, mode: r.mode || '', testers: r.testers || null, meld: +r.meld || 0, v: +r.v || 1, uit: r.uit || [], nieuw: +r.nieuw || 0, video: r.video || null, skew: r.now ? Date.now() - r.now : st.skew }); P5.neem(r); if (r.gekozen !== undefined && r.aan !== false && st.als && !P5.mijnPag(st.als)) { st.als = ''; schoon(); setTimeout(() => haal(true)); } if (st.v < 3 && blad() === 'video') { NAV.feed = 'jou'; if (hier()) setTimeout(teken); } }
  let bezig = null;
  function haal(opnieuw_) {
    if (!X.pb || !me()) return Promise.resolve(); if (bezig && !opnieuw_) return bezig; const uid = me();
    const b = bezig = api('get').then((r) => { if (me() !== uid) return; const was = [st.ok && st.gekozen, st.open, st.dicht, st.vraag, st.uitn.length].join(); neem(r); if (me() !== uid) return; zetAan(!!r.aan); X.renderAdmin(); if (hier() && [st.gekozen, st.open, st.dicht, st.vraag, st.uitn.length].join() !== was) { st.vr = null; teken(); X.renderSidebar(); } }, (e) => { if (me() === uid && (e?.status === 404 || e?.status === 405)) zetAan(false); }).finally(() => { if (bezig === b) bezig = null; }); return b;
  }
  function zetAan(aan) { const was = st.aan; st.aan = aan; onthoud(); X.renderTabs(); if (!aan && S.tab === 'feed') X.setTab('dms'); else if (aan !== was && hier()) teken(); }
  function stop() { P5.stopM(); ro?.disconnect(); ro = null; pane = null; st = nieuw(); NAV.feed = 'jou'; }
  const terug = () => { if (st.aan && Date.now() - st.at > 2 * 60000) haal(); }; addEventListener('focus', () => { if (S.started) terug(); }); setInterval(() => { if (S.started && st.mode && !document.hidden) haal(); }, 4 * 60000);   // een moderator ziet zo vanzelf dat er iets na te kijken is

  /* ---------- van profiel wisselen ---------- */
  function schoon() { st.l = {}; st.p.clear(); st.prof.clear(); st.kant = {}; st.w = {}; st.rol = {}; st.re = null; st.reAt = 0; st.vr = null; st.bew = null; }
  async function wissel(id, stil) {
    if (id === st.als) { ga('mij'); return; } praatP?.dicht(true); P5.stopM(); st.als = id; schoon(); const p = id && P5.mijnPag(id); if (p) Object.assign(st, { gekozen: true, open: true, dicht: false, vraag: 0 }); onthoud(); if (blad() === 'u:' + me()) NAV.feed = 'mij';
    try { await haal(true); } catch { /* de lijst probeert het zelf opnieuw */ } schoon(); X.renderTabs(); X.renderSidebar(); teken(); if (!stil) toast(_t('Je gebruikt nu {0}.', nm(me())));
  }
  // mag je dit met het profiel dat je nu gebruikt? k = post, reageer
  const mag = (k) => { if (!st.als) return true; const p = P5.mijnPag(st.als); return !!p && !p.oud && !!p.r?.[k]; };

  /* ---------- ophalen ---------- */
  const zet = (l) => l.map((x) => { const o = st.p.get(x.id); if (o) { for (const k of ['ed', 'hart', 'hid', 'hw', 'pin', 'ik', 'tot', 'prv', 'r', 'top', 'kr', 'wie', 'h', 'her', 'door', 'dn', 'mz', 'plek', 'tags', 'nt', 'bw', 'poll', 'vraag', 'hand']) delete o[k]; return Object.assign(o, x); } st.p.set(x.id, x); return x; });
  const laadN = (l) => X.loadProfiles(l.filter(Boolean)), vanP = (l) => laadN(l.flatMap((x) => [x.uid, x.hand, x.top?.uid, ...(x.door || []), ...(x.tags || [])]));
  async function laad(meer) {
    const s = blad(), was = st.l[s]; if (was?.bezig) return; if (meer && !was?.meer) return;
    const o = was || (st.l[s] = { l: [], meer: false, at: 0 }), van = st; o.bezig = true; o.fout = '';
    try {
      const voor = meer ? o.tot || o.l[o.l.length - 1]?.at || 0 : 0, r = await (s.startsWith('k:') ? api('onder', { k: s.slice(2), voor }) : api('lijst', { soort: s, her: true, voor })); if (st !== van) return; const l = zet(r.posts || []); o.tot = r.tot || 0; if (r.n != null) o.n = r.n; vanP(l);
      const bij = meer || (s === 'video' && kijk.open()), erbij = bij ? l.filter((x) => !o.l.includes(x)) : l; o.l = bij ? o.l.concat(erbij) : l; o.meer = !!r.meer; if (!meer) o.at = Date.now(); o.bezig = false; if (hier() && blad() === s) { if (bij) { plak(erbij); if (!erbij.length && o.meer) laad(true); } else teken(); }
    } catch (e) { if (st !== van) return; o.fout = fout(e); o.bezig = false; if (hier() && blad() === s) voet(); }
  }
  const kant = (u) => (u === me() ? (st.open && st.dicht ? !!st.kant[u] : !st.open) : st.kant[u]), sl = (u) => u + (kant(u) ? '~p' : ''), prof = (u) => st.prof.get(sl(u)), vergeetProf = (u) => { st.prof.delete(u); st.prof.delete(u + '~p'); };
  async function laadProfiel(uid, meer) {
    let k = sl(uid); const o = st.prof.get(k) || {}, van = st; if (o.bezig) return; o.bezig = true; st.prof.set(k, o);
    try { const r = await api('profiel', { uid, prv: !!kant(uid), voor: meer ? o.posts?.[o.posts.length - 1]?.at || 0 : 0 }); if (st !== van) return; if (uid !== me() && !!r.prv !== !!kant(uid) && sl(uid) === k) { st.prof.delete(k); st.kant[uid] = !!r.prv; k = sl(uid); st.prof.set(k, o); } const l = zet(r.posts || []); if (meer) { o.posts = o.posts.concat(l.filter((x) => !o.posts.includes(x))); o.meer = r.meer; } else { const pin = r.pin ? zet([r.pin])[0] : null; Object.assign(o, { her: null, pin: null, posts: null, ik: '', hij: '', fout: '', nieuw: 0 }, r, { pin, posts: r.posts ? l : null }); } o.at = Date.now(); }
    catch (e) { if (st !== van) return; if (meer) toast(fout(e)); else o.fout = fout(e); }
    o.bezig = false; if (hier() && wie() === uid && sl(uid) === k) teken();
  }
  async function laadHer(uid, meer) {   // wat iemand herplaatst heeft
    const o = prof(uid); if (!o?.at || o.herB) return; o.herB = true; const van = st;
    try { const r = await api('profiel', { uid, prv: !!kant(uid), wat: 'her', voor: meer ? o.herT || 0 : 0 }); if (st !== van) return; const l = zet(r.posts || []); laadN(l.map((x) => x.uid)); o.her = meer ? o.her.concat(l.filter((x) => !o.her.includes(x))) : l; o.herM = !!r.meer; o.herT = r.tot || 0; } catch (e) { if (st !== van) return; o.her ||= []; o.herM = false; toast(fout(e)); }
    o.herB = false; if (hier() && wie() === uid && prof(uid) === o && st.w[uid]) teken();
  }
  async function laadBew(meer) {   // wat je bewaard hebt
    const o = st.bew ||= { l: null, meer: false, tot: 0 }, van = st; if (o.bezig) return; o.bezig = true;
    try { const r = await api('bewaard', { voor: meer ? o.tot : 0 }); if (st !== van || st.bew !== o) return; const l = zet(r.posts); vanP(l); o.l = meer ? o.l.concat(l.filter((x) => !o.l.includes(x))) : l; o.meer = !!r.meer; o.tot = r.tot || 0; } catch (e) { if (st !== van) return; o.l ||= []; o.meer = false; toast(fout(e)); }
    o.bezig = false; if (hier() && wie() === me() && st.w[me()] === 'bw') teken();
  }
  async function laadRechts() { if (st.reAt && Date.now() - st.reAt < OUD) return; st.reAt = Date.now(); const van = st; try { const r = await api('rechts'); if (st !== van) return; neemRe(r); } catch { st.reAt = 0; } }
  function neemRe(r) { st.re = r; laadN([...(r.volgen || []), ...(r.vriend || [])].map((x) => x.uid)); tekenRe(); }
  async function laadVr() { if (!st.vraag || st.vr) return; st.vr = []; const van = st; try { const r = await api('mensen', { wat: 'vraag' }); if (st !== van) return; st.vr = r.mensen || []; laadN(st.vr.map((x) => x.uid)); tekenRe(); } catch { st.vr = null; } }
  const vers = () => { st.l = {}; st.prof.clear(); st.reAt = 0; };

  /* ---------- naar een plek ---------- */
  const wie = () => (blad() === 'mij' ? me() : blad().startsWith('u:') ? blad().slice(2) : '');
  const pad = [], diep = (b) => /^[uk]:/.test(b), terugB = () => { const b = pad.pop() || 'jou'; ga(b, true); }; let vanaf = '';   // vanaf = waar je op een video tikte; daar brengt de pijl je terug
  function ga(b, terug_) {
    if (b === 'u:' + me()) b = 'mij'; if (!terug_ && b !== blad()) { if (diep(b)) pad.push(blad()); else pad.length = 0; if (pad.length > 30) pad.shift(); } P5.stopM(); if (b === blad() && hier()) { const o = st.l[b]; if (b === 'video') { vanaf = ''; delete st.l.video; teken(); return; } if (pane && pane.scrollTop > 40) { pane.scrollTo({ top: 0, behavior: 'smooth' }); return; } if (o) { o.l = []; o.at = 0; } vergeetProf(wie()); st.reAt = 0; teken(); return; }
    if (b !== 'video') vanaf = ''; else if (st.l.video?.eerst) delete st.l.video; NAV.feed = b; onthoud(); const o = b.startsWith('u:') || b === 'mij' ? prof(wie()) : null; if (o) o.at = 0; if (S.tab !== 'feed') X.setTab('feed'); else { X.renderSidebar(); X.showMain(); }
  }
  // naar het Feed-profiel van iemand; prv = meteen naar het privéprofiel (true) of het openbare (false)
  function naar(u, prv) { const zelfde = hier() && wie() === u, was = !!kant(u); if (prv !== undefined) st.kant[u] = !!prv; if (zelfde && was !== !!kant(u)) teken(); else ga('u:' + u); }
  // op een video getikt: die eerst, en daarna de andere
  function naarVideo(p, f) { vanaf = blad() === 'video' ? vanaf : blad(); st.l.video = { l: [p], meer: false, at: 0, eerst: f }; NAV.feed = 'video'; X.closeDialog(); X.renderSidebar(); teken(); }
  const PROFT = () => (st.als ? nm(st.als) : !st.gekozen ? _t('Kies eerst je profiel') : st.open && st.dicht ? _t('Openbaar en privé') : st.dicht ? _t('Privéprofiel') : _t('Openbaar profiel'));
  function zij(list) {
    $('#sideTitle').textContent = _t('Feed'); const it = (id, t, d, ic, n) => h('button', { class: 'item set-nav' + (blad() === id ? ' active' : ''), type: 'button', onclick: () => ga(id) }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d })), n ? h('span', { class: 'unread', text: n > 99 ? '99+' : String(n) }) : null);
    if (P5.kan() && st.ok) list.append(P5.wisselKnop());
    list.append(it('jou', _t('Voor jou'), _t('Nieuwe openbare posts'), IC.jou), it('volg', _t('Volgend'), _t('Van mensen die jij volgt'), IC.volg), ...(st.v > 2 ? [it('video', _t('Video’s'), _t('Eén voor één kijken'), IC.video)] : []), it('mij', st.als ? _t('Dit profiel') : _t('Mijn Feed-profiel'), PROFT(), IC.mij, st.vraag));
  }

  /* ---------- de pagina ---------- */
  function teken() {
    if (!hier()) return; const main = $('#main'); if (pane && pane.isConnected && pane.dataset.b) st.rol[pane.dataset.b] = pane.scrollTop; kijk.weg();
    const zelfde = pane?.isConnected && pane.dataset.b === blad(), top = zelfde ? pane.scrollTop : st.rol[blad()] || 0; ro?.disconnect(); if (!zelfde) praatP?.dicht(true); const typt = praatP?.el?.contains(document.activeElement) ? document.activeElement : null;
    pane = h('div', { class: 'pane fd', 'data-b': blad(), tabindex: '-1' }); main.replaceChildren(pane);
    pane.addEventListener('dragover', (e) => { if (st.gekozen && e.dataTransfer?.types?.includes('Files')) e.preventDefault(); }); pane.addEventListener('drop', (e) => { const l = [...(e.dataTransfer?.files || [])].filter((f) => /^image\//.test(f.type) || isVideo(f)); if (!l.length || !st.gekozen) return; e.preventDefault(); nieuwMet(l); });   // een foto of video hierheen slepen
    if (!st.gekozen) { if (st.ok) pane.append(kiesPagina()); else { pane.append(h('div', { class: 'fd-laad' })); haal(); } return; }
    const uid = wie(), w = h('div', { class: 'fd-w' + (uid ? ' fd-p' : '') }); pane.append(h('div', { class: 'fd-tabs', role: 'tablist' }, [['jou', _t('Voor jou')], ['volg', _t('Volgend')], ...(st.v > 2 ? [['video', _t('Video’s')]] : []), ['mij', _t('Profiel')]].map(([id, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(blad() === id), class: blad() === id ? 'aan' : '', onclick: () => ga(id), ...(id === 'mij' && st.als ? { 'aria-label': _t('Profiel') + ': ' + nm(me()) } : {}) }, id === 'mij' && st.als ? [h('span', { text: t }), av(me(), 24)] : t, id === 'mij' && st.vraag + st.uitn.length ? h('i', { class: 'unread', text: String(st.vraag + st.uitn.length) }) : null))));
    if (blad() === 'video') videos(); else pane.append(w); if (blad() === 'video') { /* staat er al */ } else if (uid) profiel(w, uid); else lijst(w);
    if ((!uid || uid === me()) && mag('post')) pane.append(h('button', { class: 'fd-fab', type: 'button', html: IC.plus, 'aria-label': _t('Maken'), onclick: (e) => maakPost(e.currentTarget) }));
    if (blad() === 'video') return; schik(); if (praatP) { praatP.mee(); typt?.focus({ preventScroll: true }); } pane.scrollTop = top; pane.addEventListener('scroll', () => { if (pane.scrollHeight - pane.scrollTop - pane.clientHeight < 900) meer(); }, { passive: true });
    let b = naast(); ro = new ResizeObserver(() => { const n = naast(); if (n !== b) { b = n; schik(); } }); ro.observe(pane); laadVr();
  }
  const breed = () => pane?.clientWidth || 0, naast = () => breed() >= 960;
  const meer = () => { const u = wie(), o = u ? prof(u) : null; if (u) { if (st.w[u] === 'bw') { if (st.bew?.meer) laadBew(true); } else if (st.w[u]) { if (o?.herM) laadHer(u, true); } else if (o?.meer) laadProfiel(u, true); } else laad(true); };
  function videos() {
    let o = st.l.video; if (o && !o.eerst && !o.bezig && Date.now() - o.at > OUD) { delete st.l.video; o = null; } const van = vanaf;
    kijk.bouw(pane, { begin: o?.i || 0, terug: van ? () => { vanaf = ''; ga(van); } : null, bij: (i, n, p) => { const q = st.l.video; if (q) { q.i = i; if (n - i < 4 && q.at) laad(true); } if (praatP && praatP.p !== p) praatLos(p, true); } });
    if (o) kijk.plak(o.l.filter((p) => !X.isBlocked(p.uid)), o.eerst); voet(); if (!o || !o.at) laad(); laadVr();
  }
  function lijst(w) {
    const o = st.l[blad()], k = blad().startsWith('k:') ? blad().slice(2) : ''; w.append(h('div', { class: 'fd-mid' }, k ? P5.kopK(k, o) : X.verhalen().on ? h('div', { class: 'vh-rij', 'data-feed': '', hidden: true }) : null, h('div', { class: 'fd-ks' }), h('div', { class: 'fd-voet' })), h('aside', { class: 'fd-re' }));
    if (!o || Date.now() - o.at > OUD) laad(); if (k) return; laadRechts(); tekenRe(); X.verhalen().rij();
  }
  // staat het blok met mensen ernaast of tussen de posts?
  function schik() { if (!pane?.isConnected) return; pane.toggleAttribute('data-naast', naast()); const ks = pane.querySelector('.fd-ks'); if (!ks) return; pane.querySelector('.fd-mid').after(pane.querySelector('.fd-re')); if (!ks.children.length) plak(st.l[blad()]?.l || []); else tussen(ks); }
  const tussen = (ks) => { const re = pane.querySelector('.fd-re'); if (naast() || re.parentElement === ks) return; const l = ks.querySelectorAll(':scope > .fd-post'); if (l[2]) l[2].before(re); else ks.after(re); };
  function plak(l) { if (blad() === 'video') { kijk.plak(l.filter((p) => !X.isBlocked(p.uid))); voet(); return; } const ks = pane?.querySelector('.fd-ks'); if (!ks) return; for (const p of l) if (!X.isBlocked(p.uid)) ks.append(kaart(p)); tussen(ks); voet(); }
  function voet() {
    const v = pane?.querySelector('.fd-voet'), o = st.l[blad()]; if (!v || !o) return; const zie = o.l.some((p) => !X.isBlocked(p.uid));
    v.replaceChildren(...(o.fout ? [h('p', { text: o.fout }), knop('ghost', _t('Opnieuw proberen'), () => { o.fout = ''; voet(); laad(!!o.l.length); }, IC.weer)] : o.bezig || !o.at ? [h('span', { class: 'fd-draai' })] : !zie && !o.meer ? leeg() : o.meer ? [h('span', { class: 'fd-draai' })] : einde()));
    v.classList.toggle('eind', !!o.at && !o.fout && !o.bezig && !o.meer && zie); if (blad() === 'video') kijk.eind(v.classList.contains('eind')); else if ( o.meer && !o.bezig && !o.fout && pane.scrollHeight - pane.clientHeight < 300) laad(true);
  }
  const einde = () => [h('span', { class: 'fd-klaar', html: IC.vink }), h('b', { text: _t('Dit was het voor nu') }), h('p', { text: blad() === 'video' ? _t('Je hebt alle video’s gezien. Kom later terug voor nieuwe.') : blad() === 'volg' ? _t('Je hebt alles gezien van de mensen die je volgt.') : _t('Je hebt alle posts gezien. Kom later terug voor nieuwe.') }), knop('ghost', _t('Naar boven'), () => (blad() === 'video' ? kijk.boven() : pane.scrollTo({ top: 0, behavior: 'smooth' })))];
  const leeg = () => (blad().startsWith('k:') ? [h('b', { text: _t('Nog geen posts') }), h('p', { text: blad()[2] === '@' ? _t('Er is nog geen post met deze plek die jij kunt zien.') : _t('Er is nog geen post met dit onderwerp die jij kunt zien.') })] : blad() === 'video' ? [h('b', { text: _t('Nog geen video’s') }), h('p', { text: _t('Maak de eerste. Hij komt dan hier en in de gewone lijst.') })] : blad() === 'volg' ? [h('b', { text: _t('Nog niets te zien') }), h('p', { text: _t('Hier komen de posts van mensen die je volgt.') }), knop('ghost', _t('Bekijk Voor jou'), () => ga('jou'))] : [h('b', { text: _t('Nog geen posts') }), h('p', { text: _t('Plaats de eerste en laat zien wat je doet.') }), mag('post') ? knop('glow', _t('Nieuwe post'), () => maker()) : null].filter(Boolean));

  /* ---------- het blok rechts ---------- */
  function tekenRe() {
    const el = pane?.querySelector('.fd-re'); if (!el) return; if (blad().startsWith('k:')) { el.hidden = true; return; } const r = st.re || {}, uit = [], blok = (t, l, k) => { if (l.length) uit.push(h('section', { class: k ? 'fd-sg' : '' }, h('h3', { text: t }), h('div', { class: 'fd-rr' }, l))); };
    const rij = (u, sub, ...k) => h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', onclick: () => naar(u) }, av(u, 40), h('span', { class: 'item-text' }, naam(u), sub ? h('small', { text: sub }) : null)), k), x = (u, wat) => h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Niet nu'), 'aria-label': _t('Niet nu'), onclick: async (e) => { e.currentTarget.closest('.fd-m').remove(); try { neemRe(await api('nietnu', { uid: u, wat })); } catch (er) { toast(fout(er)); } } });
    blok(_t('Willen je volgen'), (st.vr || []).map((m) => rij(m.uid, '', knop('btn-ok sm', _t('Goedkeuren'), () => antwoord(m.uid, true)), h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Weigeren'), 'aria-label': _t('Weigeren'), onclick: () => antwoord(m.uid, false) }))));
    blok(_t('Ook vrienden worden?'), (r.vriend || []).map((m) => rij(m.uid, _t('Volgt jou'), knop('ghost sm', _t('Toevoegen'), async (e) => { const b = e.currentTarget; b.disabled = true; const q = await X.addFriend(PROF[m.uid]?.username || ''); toast(q.text); if (q.ok) { b.textContent = _t('Verstuurd'); } else b.disabled = false; }), x(m.uid, 'vriend'))), true);
    blok(_t('Vrienden op de Feed'), (r.volgen || []).slice(0, 8).map((m) => rij(m.uid, m.uid === OFF ? _t('Officieel') : m.hij ? _t('Volgt jou') : _t('Jullie zijn vrienden'), volgKnop(m.uid, 'nee', (ik) => { if (ik !== 'nee') setTimeout(() => { if (st.re) { st.re.volgen = st.re.volgen.filter((q) => q.uid !== m.uid); tekenRe(); } }, 900); }, { prv: m.prv }), x(m.uid, 'volg'))), true);
    el.replaceChildren(...uit); el.hidden = !uit.length; pane.toggleAttribute('data-re', !!uit.length);
  }
  async function antwoord(u, ja) { st.vr = (st.vr || []).filter((m) => m.uid !== u); st.vraag = Math.max(0, st.vraag - 1); tekenRe(); X.renderTabs(); X.renderSidebar(); try { const r = await api('antwoord', { uid: u, ja }); ping(r.nid); st.vraag = +r.vraag || 0; vergeetProf(me()); st.reAt = 0; laadRechts(); if (wie() === me()) laadProfiel(me()); } catch (e) { toast(fout(e)); } X.renderTabs(); }

  /* ---------- volgen ---------- */
  const VT = (ik, hij) => (ik === 'ja' ? _t('Volgend') : ik === 'vraag' ? _t('Aangevraagd') : hij ? _t('Terugvolgen') : _t('Volgen'));
  function volgKnop(uid, ik, na, o = {}) {
    const b = h('button', { type: 'button' }), verf = () => { b.className = (ik === 'nee' ? 'btn-ok' : 'ghost') + (o.groot ? '' : ' sm') + ' fd-vk'; b.textContent = VT(ik, o.hij); }; verf();
    b.onclick = async () => { const doe = async () => { b.disabled = true; try { const r = await api('volg', { uid, prv: !!o.prv, aan: ik === 'nee' }); ik = r.ik; ping(r.nid); for (const p of st.p.values()) if (p.uid === uid && !!p.prv === !!o.prv) p.ik = ik; delete st.l.volg; verf(); na?.(ik); } catch (e) { toast(fout(e)); } b.disabled = false; }; if (ik === 'ja') vraag(_t('{0} niet meer volgen?', nm(uid)), o.prv ? _t('Je ziet de privéposts dan niet meer. Wil je ze later weer zien, dan moet {0} je opnieuw goedkeuren.', nm(uid)) : _t('Vrienden blijven jullie gewoon als je dat was.'), _t('Ontvolgen'), doe); else doe(); }; return b;
  }
  function vraag(t, d, ja, f, cls) { const k = h('button', { class: cls || 'btn-no', type: 'button', text: ja }); k.onclick = async () => { k.disabled = true; X.closeDialog(); await f(); }; X.openDialog(h('h3', { text: t }), h('p', { class: 'sub', text: d }), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Annuleren') }), k)); }

  /* ---------- een post ---------- */
  const hoog = (f) => Math.min(1.25, Math.max(.52, f.w && f.h ? f.h / f.w : .75));
  function kaart(p, los) {
    const own = p.uid === me(), el = h('article', { class: 'fd-post', 'data-fp': p.id }, los ? null : doorR(p)), kop = h('button', { class: 'fd-wie', type: 'button', onclick: () => { if (los) X.closeDialog(); naar(p.uid, !!p.prv); } }, av(p.uid, 42), h('span', { class: 'item-text' }, naam(p.uid), h('small', {}, p.prv ? h('i', { class: 'fd-ps', html: IC.slot, title: _t('Staat op het privéprofiel. Alleen goedgekeurde volgers zien deze post.') }) : null, h('time', { text: ago(p.at), title: heel.format(new Date(p.at)) }), p.ed ? h('span', { text: ' · ' + _t('bewerkt'), title: heel.format(new Date(p.ed)) }) : null, p.hand ? h('span', { class: 'fd-hd' }, ' · ', _t('door') + ' ', naam(p.hand, 'span')) : null, p.pin && los ? ' · ' + _t('vastgezet') : null)));
    el.append(h('header', {}, kop, !own && p.ik === 'nee' ? volgKnop(p.uid, 'nee', null, { prv: p.prv }) : null, h('button', { class: 'icon-btn', type: 'button', html: I.more, 'aria-label': _t('Meer opties'), 'aria-haspopup': 'menu', onclick: (e) => menu(e, p) })));
    if (p.hid) el.append(h('p', { class: 'fd-hid' }, h('span', { html: p.hw === 'keur' && own ? IC.klok : IC.oog }), !own ? _t('Verborgen. Alleen de maker en moderators zien deze post.') : p.hw === 'keur' ? _t('Een moderator bekijkt deze post eerst. Daarna zien anderen hem.') : p.hw === 'meld' ? _t('Even verborgen, omdat mensen hem hebben gemeld. Een moderator kijkt ernaar.') : _t('Verborgen door een moderator. Alleen jij ziet deze post nog.')));
    if (p.text) el.append(tekst(p, los)); if (p.foto.length) el.append(fotos(p, los)); if (p.poll) el.append(P5.poll(p)); if (p.vraag) el.append(P5.vraagK(p, los)); const bij = P5.regel(p); if (bij) el.append(bij); if (p.hand) laadN([p.hand]); el.append(rij(p, los)); if (!los) { const v = voorproef(p); if (v) el.append(v); } return el;
  }
  // "anna heeft dit herplaatst", met namen die later nog kunnen laden
  function doorR(p) {
    if (!p.door?.length) return null; const n = p.dn || p.door.length, z = n === 1 ? _t('{0} heeft dit herplaatst', '\u0001') : n === 2 ? _t('{0} en {1} hebben dit herplaatst', '\u0001', '\u0002') : _t('{0} en {1} anderen hebben dit herplaatst', '\u0001', n - 1);
    return h('button', { class: 'fd-door', type: 'button', onclick: (e) => { e.stopPropagation(); if (n > 1) mensen(_t('Herplaatst door'), 'wie', { id: p.id, her: true }); else naar(p.door[0]); } }, h('i', { html: IC.her }), h('span', {}, z.split(/([\u0001\u0002])/).map((s) => (s === '\u0001' ? naam(p.door[0]) : s === '\u0002' ? naam(p.door[1]) : s))));
  }
  function tekst(p, los) {
    const t = h('div', { class: 'fd-t' + (!p.foto.length && p.text.length <= 90 && !p.text.includes('\n') ? ' groot' : '') }, P5.hash(h('span', {}, X.richText(p.text)))), w = h('div', { class: 'fd-tw' }, t); if (los || (p.text.length < 420 && p.text.split('\n').length < 9)) return w;
    t.classList.add('kort'); const k = h('button', { class: 'linkish', type: 'button', text: _t('Meer'), onclick: () => { const o = t.classList.toggle('kort'); k.textContent = o ? _t('Meer') : _t('Minder'); } }); w.append(k); return w;
  }
  function fotos(p, los) {
    const n = p.foto.length, baan = h('div', { class: 'fd-baan', style: `--v:${(1 / hoog(p.foto[0])).toFixed(4)}` }), el = h('div', { class: 'fd-foto' }, baan); let tik = 0;
    p.foto.forEach((f, i) => baan.append(f.v ? kijk.film(p, f, los) : h('img', { src: url(f.p), alt: _t('Foto {0} van {1}', i + 1, n), loading: 'lazy', decoding: 'async', draggable: 'false', onclick: () => { if (tik) { clearTimeout(tik); tik = 0; if (!p.hart) hart(p); plof(el); return; } tik = setTimeout(() => { tik = 0; X.openPhoto(url(f.p)); }, 260); } })));
    if (n > 1) {
      const t = h('em', { text: '1/' + n }), st_ = h('div', { class: 'fd-st' }, p.foto.map((_, i) => h('i', { class: i ? '' : 'aan' }))), nu = () => Math.round(baan.scrollLeft / Math.max(1, baan.clientWidth)), pijl = (d, ic, l) => h('button', { class: 'fd-pijl ' + (d < 0 ? 'l' : 'r'), type: 'button', html: ic, 'aria-label': l, onclick: () => baan.scrollTo({ left: (nu() + d) * baan.clientWidth, behavior: 'smooth' }) }), a = pijl(-1, IC.links, _t('Vorige')), b = pijl(1, IC.rechts, _t('Volgende'));
      const verf = () => { const i = Math.min(n - 1, nu()); t.textContent = i + 1 + '/' + n; [...st_.children].forEach((x, j) => x.classList.toggle('aan', i === j)); a.hidden = !i; b.hidden = i === n - 1; }; baan.addEventListener('scroll', verf, { passive: true }); a.hidden = true; el.append(t, a, b, st_);
    } return el;
  }
  /* ---------- video's (js/feedvid.js) ---------- */
  const kijk = createKijk({
    h, url, toast, naam, av, ago, menu: (e, p) => menu(e, p), door: doorR, naar: (p) => naar(p.uid, !!p.prv), rijk: (s) => P5.hash(h('span', {}, X.richText(s))), bij: (p) => [P5.regel(p), p.poll || p.vraag ? h('button', { class: 'fd-vq', type: 'button', onclick: (e) => { e.stopPropagation(); open(p); } }, h('i', { html: p.poll ? PLUS_IC.poll : PLUS_IC.vraag }), p.poll ? _t('Stem mee') : p.vraag.t) : null, p.hand ? h('small', { class: 'fd-hd' }, _t('door') + ' ', naam(p.hand, 'span')) : null], kijk: naarVideo, dubbel: (p, el) => { if (!p.hart) hart(p); plof(el); },
    volg: (p) => (p.uid !== me() && p.ik === 'nee' ? volgKnop(p.uid, 'nee', null, { prv: p.prv }) : null),
    acties: (p) => [h('button', { class: 'fd-hart' + (p.hart ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!p.hart), 'aria-label': p.hart ? _t('Hartje weghalen') : _t('Hartje geven'), onclick: () => hart(p) }, h('i', { html: p.hart ? IC.vol : IC.hart }), h('small', { text: p.n ? nr(p.n) : '' })), praatKnop(p) ? h('button', { type: 'button', 'aria-label': _t('Reacties'), onclick: () => praatLos(p) }, h('i', { html: IC.praat }), h('small', { text: p.r ? nr(p.r) : '' })) : null, herKan(p) ? h('button', { class: 'fd-her' + (p.her ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!p.her), 'aria-label': herT(p), title: herT(p), onclick: () => herplaats(p) }, h('i', { html: IC.her }), h('small', { text: p.h ? nr(p.h) : '' })) : null, P5.kan() && !p.hid ? h('button', { type: 'button', 'aria-label': _t('Sturen'), title: _t('Sturen'), onclick: () => P5.stuur(p) }, h('i', { html: PLUS_IC.stuur })) : null].filter(Boolean)
  });
  /* De reacties los van de post. Op de computer een paneel rechts: de lijst of de video schuift naar links. Is er weinig plek (telefoon), dan een blad van onderen.
     wissel = er kwam een andere video in beeld terwijl het paneel open stond: dan alleen de inhoud vervangen */
  let praatP = null;
  function praatLos(p, wissel) {
    if (praatP?.p === p && !wissel) { praatP.dicht(); return; } const open_ = !!praatP; if (open_) praatP.dicht(true, true);
    const zijk = hier() && !!pane?.isConnected && innerWidth > 800 && breed() >= 720 && !document.querySelector('dialog[open]'), praat = reacties(p), kop = praat.el.querySelector('h3'), x = h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': _t('Sluiten'), onclick: () => ik.dicht() }), ik = { p }; praatP = ik; praatje = { id: p.id, her: praat.her, el: praat.el };
    const klaar = () => { if (praatP === ik) praatP = null; if (praatje?.el === praat.el) praatje = null; };
    const zk = h('header', { class: 'fd-zk' }); kop.replaceWith(zk); zk.append(kop, x); if (zijk) zijPaneel(ik, praat, klaar, open_); else blad_(ik, praat, klaar);
  }
  function zijPaneel(ik, praat, klaar, stil) {
    const el = h('aside', { class: 'fd-zp' + (stil ? ' stil' : '') }, praat.el), vid = blad() === 'video', post = vid ? null : pane.querySelector(`.fd-post[data-fp="${CSS.escape(ik.p.id)}"]`), top = post?.getBoundingClientRect().top, maat = () => { el.style.height = vid ? '' : van.clientHeight - 32 + 'px'; }, rz = new ResizeObserver(() => { if (!hier() || (van.clientWidth && van.clientWidth < 720)) ik.dicht(true); else maat(); }), zet_ = () => { van = pane; (vid ? van : van.querySelector('.fd-w')).append(el); van.toggleAttribute('data-praat', true); maat(); rz.observe(van); }; let weg = false, van = pane;
    // de post blijft staan waar hij stond, ook al wordt de lijst smaller
    const zelfdePlek = () => { const n = post?.isConnected ? post.getBoundingClientRect().top : top; if (post && Math.abs(n - top) > 1) van.scrollTop += (n - top) * van.offsetHeight / van.getBoundingClientRect().height; };
    const toets = (e) => { if (!el.isConnected) { ik.dicht(true); return; } if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open], .stk-cam, .mk-laag, .ctx')) return; e.preventDefault(); ik.dicht(); }; document.addEventListener('keydown', toets, true);
    ik.dicht = (nu, wissel) => { if (weg) return; weg = true; rz.disconnect(); document.removeEventListener('keydown', toets, true); klaar(); const eruit = () => el.remove(); if (!wissel) van.removeAttribute('data-praat'); if (nu || !vid) eruit(); else { el.classList.add('weg'); setTimeout(eruit, 260); } };
    ik.el = el; ik.mee = () => { rz.disconnect(); el.classList.add('stil'); zet_(); }; zet_(); zelfdePlek();
  }
  function blad_(ik, praat, klaar) {
    const greep = h('div', { class: 'fd-bg' }, h('i')), in_ = h('div', { class: 'fd-bl', tabindex: '-1', autofocus: true }, greep, praat.el), el = h('dialog', { class: 'fd-blad', 'aria-label': _t('Reacties') }, in_), rm = matchMedia('(prefers-reduced-motion: reduce)').matches; let weg = false, s = null, vol = false, vid = hier() && blad() === 'video' && pane; ik.el = el; ik.mee = () => { if (!vid) return; vid = pane; vid.toggleAttribute('data-blad', true); rz.observe(pane); maat(); };
    // op het kopje Video's blijft de video te zien: hij krimpt tot boven het blad
    const maat = () => { if (!vid || weg) return; const a = pane.getBoundingClientRect(), b = in_.offsetHeight / Math.max(1, el.offsetHeight) * el.getBoundingClientRect().height, onder = el.getBoundingClientRect().bottom - b; pane.style.setProperty('--bh', Math.min(82, Math.max(0, (a.bottom - onder) / a.height * 100)).toFixed(2) + '%'); }, rz = new ResizeObserver(() => { if (hier()) maat(); else ik.dicht(true); });   // naar een ander tabblad: blad weg
    ik.dicht = (nu) => { if (weg) return; weg = true; rz.disconnect(); klaar(); if (vid) vid.removeAttribute('data-blad'); el.classList.add('weg'); const eruit = () => { if (el.open) el.close(); el.remove(); }; if (nu || rm) eruit(); else setTimeout(eruit, 230); };
    el.addEventListener('cancel', (e) => { e.preventDefault(); ik.dicht(); }); el.addEventListener('close', () => ik.dicht(true)); el.addEventListener('click', (e) => { if (e.target === el) ik.dicht(); });
    const kop = praat.el.querySelector('.fd-zk'); for (const g of [greep, kop]) {   // naar beneden slepen = dicht, naar boven = groter
      g.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; s = { id: e.pointerId, y: e.clientY, t: e.timeStamp, d: 0 }; g.setPointerCapture?.(e.pointerId); in_.classList.add('sleept'); });
      g.addEventListener('pointermove', (e) => { if (s?.id !== e.pointerId) return; s.d = e.clientY - s.y; in_.style.transform = `translateY(${Math.max(vol ? 0 : -14, s.d)}px)`; });
      const los = (e) => { if (s?.id !== e.pointerId) return; const { d, t: t0 } = s, v = d / Math.max(1, e.timeStamp - t0); s = null; in_.classList.remove('sleept'); if (d > 110 || (d > 24 && v > .5)) { if (vol && d < 260 && v < 1) { vol = false; in_.classList.remove('vol'); in_.style.transform = ''; } else ik.dicht(); return; } in_.style.transform = ''; if (d < -24) { vol = true; in_.classList.add('vol'); } }; g.addEventListener('pointerup', los); g.addEventListener('pointercancel', los);
    }
    document.body.append(el); el.showModal(); in_.focus({ preventScroll: true }); if (pane) rz.observe(pane); if (vid) { el.classList.add('vid'); pane.toggleAttribute('data-blad', true); rz.observe(in_); rz.observe(el); maat(); }
  }

  /* ---------- herplaatsen ---------- */
  const herKan = (p) => st.v > 3 && p.h != null && !p.prv && (p.uid !== me() || p.h > 0), herT = (p) => (p.uid === me() ? _t('Herplaatst door') : p.her ? _t('Niet meer herplaatsen') : _t('Herplaatsen'));
  async function herplaats(p) {
    if (p.uid === me()) { mensen(_t('Herplaatst door'), 'wie', { id: p.id, her: true }); return; } if (p.herD) return; p.herD = true; const aan = !p.her, was = p.h, zetten = (v, n) => { p.her = v; p.h = Math.max(0, n); verfR(p); if (v) elk(p.id, (e) => e.querySelector('.fd-her')?.classList.add('net')); };
    zetten(aan, was + (aan ? 1 : -1)); try { const r = await api('her', { id: p.id, aan }); ping(r.nid); if (r.h !== p.h) zetten(aan, r.h); vergeetProf(me()); if (aan) toast(st.open ? _t('Herplaatst. Je volgers zien deze post nu ook.') : _t('Herplaatst. Je goedgekeurde volgers zien deze post nu ook.')); } catch (e) { zetten(!aan, was); toast(fout(e)); } p.herD = false;
  }
  const plof = (el) => { const i = h('span', { class: 'fd-plof', html: IC.vol }); el.append(i); setTimeout(() => i.remove(), 900); };
  // één reactie onder een post in de lijst: de vastgezette, en anders de nieuwste
  const voorproef = (p) => (p.top && !X.isBlocked(p.top.uid) ? h('button', { class: 'fd-top', type: 'button', onclick: () => praatLos(p) }, naam(p.top.uid), ' ' + p.top.text) : null);
  const praatKnop = (p) => (st.v < 2 || p.r == null || (p.kr === 'niemand' && !p.r) || (p.wie === 'niemand' && !p.r) ? null : h('button', { class: 'fd-hart fd-pr', type: 'button', html: IC.praat, 'aria-label': _t('Reacties'), title: _t('Reacties'), onclick: (e) => { const i = e.currentTarget.closest('.fd-los')?.querySelector('.fd-ri textarea'); if (i) i.focus(); else praatLos(p); } }));
  const rij = (p, los) => h('footer', {}, h('button', { class: 'fd-hart' + (p.hart ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!p.hart), 'aria-label': p.hart ? _t('Hartje weghalen') : _t('Hartje geven'), html: p.hart ? IC.vol : IC.hart, onclick: () => hart(p) }), p.n ? h('button', { class: 'fd-n', type: 'button', text: nr(p.n), 'aria-label': _t('Wie vindt dit leuk?'), onclick: () => mensen(_t('Vinden dit leuk'), 'wie', { id: p.id }) }) : null, praatKnop(p), p.r && st.v > 1 ? h('button', { class: 'fd-n', type: 'button', text: nr(p.r), 'aria-label': _t('Reacties'), onclick: (e) => e.currentTarget.previousSibling.click() }) : null,
    herKan(p) ? h('button', { class: 'fd-hart fd-her' + (p.her ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!p.her), 'aria-label': herT(p), title: herT(p), html: IC.her, onclick: () => herplaats(p) }) : null, herKan(p) && p.h ? h('button', { class: 'fd-n', type: 'button', text: nr(p.h), 'aria-label': _t('Herplaatst door'), onclick: () => mensen(_t('Herplaatst door'), 'wie', { id: p.id, her: true }) }) : null, P5.kan() ? P5.stuurK(p) : null, P5.kan() ? P5.bewaarK(p) : null);
  // aantal reacties of de voorproef is veranderd
  const verfR = (p) => elk(p.id, (e) => { if (e.verf) e.verf(); if (!e.matches('.fd-post')) return; const los = !!e.closest('.fd-los'); e.querySelector(':scope > footer')?.replaceWith(rij(p, los)); if (!los) { e.querySelector(':scope > .fd-top')?.remove(); const v = voorproef(p); if (v) e.append(v); } });
  const elk = (id, f) => document.querySelectorAll(`[data-fp="${CSS.escape(id)}"]`).forEach(f);
  async function hart(p) {
    if (p.druk) return; p.druk = true; const aan = !p.hart, zetten = (v, n) => { p.hart = v; p.n = Math.max(0, n); elk(p.id, (e) => { if (e.verf) { e.verf(); if (v) e.querySelector('.fd-hart').classList.add('net'); return; } const f = e.querySelector(':scope > footer'); if (f) { const nw = rij(p, !!e.closest('.fd-los')); if (v) nw.firstChild.classList.add('net'); f.replaceWith(nw); } const c = e.querySelector('.fd-tn'); if (c) c.lastChild.textContent = nr(p.n); }); };
    const was = p.n; zetten(aan, p.n + (aan ? 1 : -1)); try { const r = await api('hart', { id: p.id, aan }); if (r.n !== p.n) zetten(aan, r.n); } catch (e) { zetten(!aan, was); toast(fout(e)); } p.druk = false;
  }
  function menu(e, p) {
    e.stopPropagation(); const r = X.rect(e.currentTarget), own = p.uid === me(), n = nm(p.uid);
    const bw = P5.kan() && blad() === 'video' ? { icon: p.bw ? PLUS_IC.vast : PLUS_IC.bewaar, label: p.bw ? _t('Niet meer bewaren') : _t('Bewaren'), run: () => P5.bewaar(p) } : null;
    X.openCtx(r.right - 210, r.bottom + 6, own && !mag('post') ? [bw, { icon: PLUS_IC.stuur, label: _t('Sturen'), run: () => P5.stuur(p) }] : own ? [bw, { icon: I.pencil, label: _t('Bewerken'), run: () => maker(p) }, { icon: I.pin, label: p.pin ? _t('Niet meer vastzetten') : _t('Vastzetten op je profiel'), run: () => pin(p) }, st.open && st.dicht ? { icon: p.prv ? IC.wereld : IC.slot, label: p.prv ? _t('Naar je openbare profiel') : _t('Naar je privéprofiel'), run: () => (p.prv ? vraag(_t('Post openbaar maken?'), _t('Iedereen op de Feed kan deze post dan zien. De hartjes en reacties beginnen opnieuw.'), _t('Openbaar maken'), () => verplaats(p), 'btn-ok') : verplaats(p)) } : null, { icon: I.trash, label: _t('Verwijderen'), danger: true, run: () => vraag(_t('Post verwijderen?'), _t('De post gaat voorgoed weg, met alles wat erbij hoort.'), _t('Verwijderen'), () => weg(p)) }]
      : [bw, p.tags?.includes(me()) ? { icon: I.x, label: _t('Haal mij van deze post'), run: () => P5.untag(p) } : null, p.ik === 'ja' ? { icon: I.x, label: _t('{0} ontvolgen', n), run: async () => { try { const ik = (await api('volg', { uid: p.uid, prv: !!p.prv, aan: false })).ik; for (const q of st.p.values()) if (q.uid === p.uid && !!q.prv === !!p.prv) q.ik = ik; delete st.l.volg; teken(); } catch (er) { toast(fout(er)); } } } : null, { icon: I.flag, label: _t('Post melden'), danger: true, run: () => X.report(p.uid, n, async (reasons, note) => { await api('meld', { id: p.id, reasons, note }); if (st.mode) haal(); }) }, isP(p.uid) ? null : { icon: I.ban, label: _t('{0} blokkeren', n), danger: true, run: () => X.confirmBlock(p.uid, n) }, X.isMod() ? { icon: IC.oog, label: p.hid ? 'Weer tonen' : 'Verbergen (moderator)', run: () => modDoe(p, p.hid ? 'terug' : 'verberg') } : null]);
  }
  async function modDoe(p, doe) { try { const r = await api('mod', { id: p.id, doe }); st.meld = +r.meld || 0; if (doe === 'weg') vergeet(p); else if (doe !== 'ok') { p.hid = doe === 'verberg'; elk(p.id, (e) => { if (e.matches('.fd-post')) e.replaceWith(kaart(p, !!e.closest('dialog'))); }); } X.renderAdmin(); return true; } catch (e) { toast(fout(e)); return false; } }
  async function pin(p) { const aan = !p.pin; try { await api('pin', { id: p.id, aan }); for (const q of st.p.values()) if (q.uid === me() && !!q.prv === !!p.prv) delete q.pin; if (aan) p.pin = true; toast(aan ? _t('Deze post staat nu bovenaan je Feed-profiel.') : _t('De post staat niet meer vast.')); vergeetProf(me()); if (wie() === me()) teken(); } catch (e) { toast(fout(e)); } }
  async function verplaats(p) { try { zet([(await api('verplaats', { id: p.id, prv: !p.prv })).post]); vergeetProf(me()); toast(p.prv ? _t('De post staat nu op je privéprofiel.') : _t('De post staat nu op je openbare profiel.')); if (hier()) teken(); } catch (e) { toast(fout(e)); } }
  function vergeet(p) { st.p.delete(p.id); for (const o of Object.values(st.l)) o.l = o.l.filter((x) => x !== p); for (const o of st.prof.values()) { if (o.her) o.her = o.her.filter((x) => x !== p); if (o.posts) o.posts = o.posts.filter((x) => x !== p); if (o.pin === p) o.pin = null; } elk(p.id, (e) => e.remove()); if (praatP?.p === p) praatP.dicht(true); }
  async function weg(p) { try { await api('weg', { id: p.id }); st.bew = null; vergeet(p); const o = st.prof.get(me() + (p.prv ? '~p' : '')); if (o?.n) o.n--; toast(_t('Post verwijderd.')); teken(); } catch (e) { toast(fout(e)); } }
  // Een post groot, met de reacties erbij. o.praat = meteen naar de reacties, o.bij = deze reactie vooraan (vanuit een melding)
  let praatje = null;
  function open(p, o = {}) {
    const praat = st.v > 1 ? reacties(p, o.bij) : null, el = h('div', { class: 'fd-los' + (p.foto.length ? ' met' : '') }, h('button', { class: 'icon-btn fd-x', type: 'button', html: I.x, 'aria-label': _t('Sluiten'), onclick: X.closeDialog }), h('div', { class: 'fd-lp' }, kaart(p, true)), praat?.el);
    X.openDialog(el); X.dlgKlas(praat ? 'fd-dlg' + (p.foto.length ? ' fd-dm' : '') : 'fd-dlg'); praatje = praat && { id: p.id, her: praat.her, el }; X.bijSluiten(() => { if (praatje?.el === el) praatje = null; }); if (praat && o.praat) praat.naar(!o.bij);
  }

  /* ---------- reacties ---------- */
  const KR = (p) => ({ niemand: _t('Bij deze post kan niemand reageren.'), volgers: _t('Alleen volgers kunnen hier reageren.'), vrienden: _t('Alleen vrienden kunnen hier reageren.'), nieuw: _t('Je account is nieuw. De eerste dagen kun je alleen bij vrienden reageren.') })[p.kr];
  function reacties(p, bij) {
    let l = [], meerV = 0, at = 0, op = null, ed = null, bezig = false; const own = p.uid === me(), van = st, lijst_ = h('div', { class: 'fd-rl' }, h('span', { class: 'fd-draai' })), onder = h('div', { class: 'fd-ri' }), el = h('section', { class: 'fd-rx', 'aria-label': _t('Reacties') }, h('h3', { text: _t('Reacties') }), lijst_, onder);
    const wie_ = (x) => x.flatMap((c) => [c.uid, c.hand, c.aan, ...(c.a || []).flatMap((a) => [a.uid, a.hand, a.aan])]), tel = (r) => { if (r != null && r !== p.r) { p.r = r; verfR(p); } }, zie = (c) => !X.isBlocked(c.uid), top = () => { const c = l.find((x) => x.pin && zie(x) && !x.hid) || l.filter((x) => zie(x) && !x.hid).sort((a, b) => b.at - a.at)[0], w = p.top?.id + p.top?.text; if (c) p.top = { id: c.id, uid: c.uid, text: c.text.replace(/\s+/g, ' ').slice(0, 140) }; else delete p.top; if (p.top?.id + p.top?.text !== w) verfR(p); };
    async function laad_(meer) {
      if (bezig) return; bezig = true; try { const r = await api('reacties', { id: p.id, voor: meer ? meerV : 0, bij: meer ? '' : bij || '' }); if (st !== van || !el.isConnected) return; laadN(wie_(r.l)); l = meer ? l.concat(r.l.filter((c) => !l.some((x) => x.id === c.id))) : r.l; meerV = r.meer ? r.voor : 0; at = 1; p.kr = r.kr || ''; if (!p.kr) delete p.kr; verf(); if (!meer) { invoer(); top(); } tel(r.r); if (bij && !meer) { const e = lijst_.querySelector(`[data-rc="${CSS.escape(bij)}"]`); if (e) { e.classList.add('net'); e.scrollIntoView({ block: 'center' }); } bij = ''; } }
      catch (e) { if (el.isConnected) lijst_.replaceChildren(h('p', { class: 'hint', text: fout(e) }), knop('ghost sm', _t('Opnieuw proberen'), () => laad_(), IC.weer)); } bezig = false;
    }
    const zoek = (id) => { for (const c of l) { if (c.id === id) return [c, null]; const a = (c.a || []).find((x) => x.id === id); if (a) return [a, c]; } return [null, null]; };
    function verf() { const z = l.filter(zie); lijst_.replaceChildren(...(z.length ? z.map((c) => h('div', { class: 'fd-tak' }, rijR(c), (c.a || []).filter(zie).map((a) => rijR(a, c)), c.an > (c.a || []).length ? h('button', { class: 'fd-an', type: 'button', text: c.an - c.a.length === 1 ? _t('Nog 1 antwoord') : _t('Nog {0} antwoorden', c.an - c.a.length), onclick: async (e) => { e.currentTarget.disabled = true; try { const r = (await api('antwoorden', { id: c.id })).reactie; laadN(wie_([r])); Object.assign(c, r); verf(); } catch (er) { toast(fout(er)); verf(); } } }) : null)) : at ? [h('p', { class: 'fd-rn', text: p.kr === 'niemand' || p.wie === 'niemand' ? _t('Reageren staat uit.') : _t('Nog geen reacties.') })] : []), ...(meerV ? [knop('ghost sm', _t('Meer reacties'), (e) => { e.currentTarget.disabled = true; laad_(true); })] : [])); }
    function rijR(c, ouder) {
      const n = c.n || 0, mijn = c.uid === me(), ga_ = () => { X.closeDialog(); praatP?.dicht(true); naar(c.uid); };
      return h('div', { class: 'fd-rc' + (ouder ? ' in' : '') + (c.hid ? ' dof' : ''), 'data-rc': c.id }, h('button', { class: 'fd-ra', type: 'button', 'aria-label': nm(c.uid), onclick: ga_ }, av(c.uid, ouder ? 28 : 36)),
        h('div', { class: 'fd-rb' }, h('p', {}, h('button', { class: 'fd-rnm', type: 'button', onclick: ga_ }, naam(c.uid)), c.pin ? h('i', { class: 'fd-rp', html: I.pin, title: _t('Vastgezet door de maker') }) : null, ' ', c.aan ? h('span', { class: 'fd-ran' }, '@', naam(c.aan, 'span'), ' ') : null, P5.hash(h('span', {}, X.richText(c.text)))),
          c.hid ? h('small', { class: 'fd-rh', text: c.hw === 'keur' ? _t('Een moderator bekijkt je reactie eerst.') : _t('Verborgen. Alleen jij ziet deze reactie nog.') }) : null,
          h('small', {}, h('time', { text: ago(c.at), title: heel.format(new Date(c.at)) }), c.ed ? h('span', { text: _t('bewerkt'), title: heel.format(new Date(c.ed)) }) : null, c.hand ? h('span', { class: 'fd-hd' }, _t('door') + ' ', naam(c.hand, 'span')) : null, p.kr || c.hid || !mag('reageer') ? null : h('button', { type: 'button', text: _t('Antwoorden'), onclick: () => { ed = null; op = c; invoer(); } }), h('button', { class: 'fd-rm', type: 'button', html: I.more, 'aria-label': _t('Meer opties'), 'aria-haspopup': 'menu', onclick: (e) => menuR(e, c, ouder) }))),
        c.hid ? null : h('button', { class: 'fd-rhart' + (c.hart ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!c.hart), 'aria-label': c.hart ? _t('Hartje weghalen') : _t('Hartje geven'), onclick: () => hartR(c) }, h('i', { html: c.hart ? IC.vol : IC.hart }), n ? h('b', { text: nr(n) }) : null));
    }
    async function hartR(c) { if (c.druk) return; c.druk = true; const aan = !c.hart; c.hart = aan; c.n = Math.max(0, (c.n || 0) + (aan ? 1 : -1)); verf(); try { c.n = (await api('rhart', { id: c.id, aan })).n; } catch (e) { c.hart = !aan; c.n = Math.max(0, c.n + (aan ? -1 : 1)); toast(fout(e)); } c.druk = false; verf(); }
    const eruit = (c, ouder) => { if (ouder) { ouder.a = ouder.a.filter((x) => x !== c); ouder.an--; } else l = l.filter((x) => x !== c); verf(); top(); };
    function menuR(e, c, ouder) {
      e.stopPropagation(); const q = X.rect(e.currentTarget), inDlg = !!el.closest('#dlg'), mijn = c.uid === me(), n = nm(c.uid), weg_ = async (a, b) => { try { const r = await api(a, b); if (a === 'rmod') { st.meld = +r.meld || 0; X.renderAdmin(); laad_(); } else { eruit(c, ouder); tel(r.r); } } catch (er) { toast(fout(er)); } };
      X.openCtx(q.right - 200, q.bottom + 6, [mijn ? { icon: I.pencil, label: _t('Bewerken'), run: () => { op = null; ed = c; invoer(); } } : null, own && !ouder && !c.hid ? { icon: I.pin, label: c.pin ? _t('Niet meer vastzetten') : _t('Bovenaan vastzetten'), run: async () => { const aan = !c.pin; try { await api('rpin', { id: c.id, aan }); for (const x of l) delete x.pin; if (aan) { c.pin = true; l = [c, ...l.filter((x) => x !== c)]; } verf(); top(); } catch (er) { toast(fout(er)); } } } : null,
        mijn ? null : { icon: I.flag, label: _t('Reactie melden'), danger: true, run: () => { X.report(c.uid, n, (reasons, note) => api('rmeld', { id: c.id, reasons, note }), _t('Reactie van {0} melden', n)); if (inDlg) X.bijSluiten(() => setTimeout(() => { if (st === van && !document.querySelector('#dlg[open]')) open(p, { praat: true }); }, 60)); } },
        !mijn && X.isMod() ? { icon: IC.oog, label: 'Verbergen (moderator)', run: () => weg_('rmod', { id: c.id, doe: 'verberg' }) } : null, mijn || own ? { icon: I.trash, label: _t('Verwijderen'), danger: true, run: () => { if (confirm(c.an ? _t('Deze reactie en de antwoorden verwijderen?') : _t('Deze reactie verwijderen?'))) weg_('rweg', { id: c.id }); } } : null]);
    }
    let concept = '';
    function invoer() {
      if (!p.kr && !mag('reageer')) { onder.replaceChildren(h('p', { class: 'hint', text: _t('Met {0} kun je nu niet reageren.', nm(me())) })); return; } if (p.kr) { onder.replaceChildren(h('p', { class: 'hint', text: KR(p) || '' })); return; } const oud = onder.querySelector('textarea'); if (oud && !oud.dataset.ed) concept = oud.value;
      const t = h('textarea', { class: 'inp', rows: 1, maxlength: RTEKST, placeholder: op ? _t('Antwoord aan {0}…', nm(op.uid)) : _t('Schrijf een reactie…'), 'aria-label': _t('Schrijf een reactie…') }), go = h('button', { class: 'glow', type: 'button', html: ed ? IC.vink : IC.stuur, 'aria-label': ed ? _t('Opslaan') : _t('Plaatsen'), title: ed ? _t('Opslaan') : _t('Plaatsen') }); t.value = ed ? ed.text : concept; if (ed) t.dataset.ed = '1';
      const groei = () => { t.style.height = 'auto'; t.style.height = Math.min(130, t.scrollHeight + 2) + 'px'; go.disabled = !t.value.trim(); }, los = () => { op = null; ed = null; invoer(); }; let druk = false;
      const stuur_ = async () => {
        if (druk || !t.value.trim()) return; druk = true; go.disabled = true; t.readOnly = true; const doel = ed, r_ = op;
        try {
          const r = doel ? await api('rwijzig', { id: doel.id, text: t.value }) : await api('reageer', { id: p.id, text: t.value, ...(r_ ? { op: r_.id } : {}) }), c = r.reactie; if (st !== van) return; ping(r.nids); laadN(wie_([c]));
          if (doel) { const [x] = zoek(c.id); if (x) { const { a, an, pin } = x; for (const k of ['hid', 'hw', 'ed']) delete x[k]; Object.assign(x, c, { a, an }, pin ? { pin } : {}); } } else if (c.op) { const [o] = zoek(c.op); if (o) { (o.a ||= []).push(c); o.an = (o.an || 0) + 1; } } else { const i = l.findIndex((x) => !x.pin); l.splice(i < 0 ? l.length : i, 0, c); }
          concept = ''; t.value = ''; op = null; ed = null; at = 1; verf(); tel(r.r); top(); invoer(); lijst_.querySelector(`[data-rc="${CSS.escape(c.id)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (!X.isMobile) onder.querySelector('textarea')?.focus();
        } catch (e) { druk = false; t.readOnly = false; groei(); toast(fout(e)); }
      };
      go.onclick = stuur_; t.addEventListener('input', groei); t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !X.isMobile && !e.isComposing) { e.preventDefault(); stuur_(); } else if (e.key === 'Escape' && (op || ed)) { e.preventDefault(); e.stopPropagation(); los(); } });
      onder.replaceChildren(...(op || ed ? [h('div', { class: 'fd-ro' }, h('span', { text: ed ? _t('Reactie bewerken') : _t('Antwoord aan {0}', nm(op.uid)) }), h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': _t('Annuleren'), onclick: los }))] : []), h('div', { class: 'fd-rv' }, av(me(), 34), t, go)); groei(); if (op || ed) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
    }
    invoer(); setTimeout(() => laad_(), 0); return { el, her: () => laad_(), naar: (typen) => { if (!matchMedia('(min-width: 1000px)').matches || !p.foto.length) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30); if (typen && !X.isMobile) onder.querySelector('textarea')?.focus(); } };
  }

  /* ---------- meldingen (het meldingencentrum) ---------- */
  // achteraan kan ~<profiel> staan: dan gaat het over een extra profiel van jou
  const deel = (o) => { const [m, als] = String(o || '').split('~'), [, k, id, c] = m.split(':'); return { k, id: id && id !== '-' ? id : '', c: c || '', als: isP(als) ? als : '' }; };
  const icoon = (o) => ({ h: IC.vol, k: IC.vol, d: IC.her, r: IC.praat, a: IC.praat, v: IC.volg, q: IC.volg, g: IC.vink, m: I.shield, t: PLUS_IC.met, w: PLUS_IC.vraag, o: PLUS_IC.vraag, u: PLUS_IC.mens })[deel(o).k] || FEED_IC;
  async function melding(o) {   // een tik op een melding
    const { k, id, c, als } = deel(o); if (!st.aan) { toast(_t('De Feed is nog niet voor iedereen.')); return; }
    if (k === 'u') { await haal(true); if (!hier()) X.setTab('feed'); if (st.uitn.some((x) => x.id === id)) P5.kies(); else if (P5.mijnPag(id)) wissel(id); else toast(_t('Deze uitnodiging is er niet meer.')); return; }
    if (als !== st.als && k !== 'm') { if (als && !P5.mijnPag(als)) await haal(true); if (als && !P5.mijnPag(als)) { toast(_t('Je hebt geen toegang meer tot dit profiel.')); return; } await wissel(als); } if (k === 'v') { st.kant[me()] = !st.open; vergeetProf(me()); ga('mij'); mensen(_t('Volgers'), 'mensen', { uid: me(), prv: !st.open, wat: 'volgers' }); return; }
    if (k === 'q') { st.vr = null; st.kant[me()] = true; vergeetProf(me()); await haal(); if (blad() !== 'mij' || !hier()) ga('mij'); else teken(); return; } if (k === 'g') { vergeetProf(id); naar(id, true); return; } if (!id) return;
    try { const [p] = zet([(await api('post', { id })).post]); vanP([p]); if (k === 'w' && p.vraag && p.uid === me()) { P5.vlijst(p, () => opnieuw(p)); return; } open(p, { praat: !'hmdtwo'.includes(k), bij: c }); } catch (e) { toast(fout(e)); }
  }
  // Er kwam een melding binnen. Geeft true als je er al naar kijkt.
  function binnen(o) { const { k, id } = deel(o); if (k === 'q' || k === 'v') { st.vr = null; vergeetProf(me()); haal(); } if (k === 'u') haal(true); if (k === 'm' || k === 'g') vers(); if (!praatje || praatje.id !== id || document.hidden || !'rak'.includes(k)) return false; praatje.her(); return true; }
  function instel() {   // Instellingen -> Meldingen
    if (!st.aan || st.v < 2) return null; const rij_ = (k, t, d) => { const cb = h('input', { type: 'checkbox' }); cb.checked = !st.uit.includes(k); cb.addEventListener('change', async () => { const uit = st.uit.filter((x) => x !== k).concat(cb.checked ? [] : [k]); try { st.uit = (await api('soorten', { uit })).uit; } catch (e) { toast(fout(e)); } cb.checked = !st.uit.includes(k); }); return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: t }), h('small', { text: d })), cb, h('i')); };
    return [rij_('reactie', _t('Feed: reacties'), st.v > 4 ? _t('Ook als iemand je tagt of iets op je vraag stuurt.') : _t('Een melding als iemand op je post of reactie reageert.')), rij_('hart', _t('Feed: hartjes'), st.v > 3 ? _t('Ook als iemand je post herplaatst. Op dezelfde post komen ze samen.') : _t('Hartjes op dezelfde post komen samen in één melding.')), rij_('volg', _t('Feed: volgers'), _t('Een melding als iemand je volgt of wil volgen.'))];
  }

  async function mensen(titel, action, o) {
    const l = h('div', { class: 'fd-ml-l' }, h('span', { class: 'fd-draai' })); X.openDialog(h('h3', { text: titel }), l, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Sluiten') })));
    try {
      const r = await api(action, o), eigen = o.wat === 'volgers' && o.uid === me(); laadN(r.mensen.map((m) => m.uid)); l.replaceChildren(...(r.mensen.length ? r.mensen.map((m) => { const e = h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', disabled: m.ik === 'geen', onclick: () => { X.closeDialog(); praatP?.dicht(true); naar(m.uid); } }, av(m.uid, 40), h('span', { class: 'item-text' }, naam(m.uid))), m.ik === 'zelf' || m.ik === 'geen' ? null : volgKnop(m.uid, m.ik, null, { prv: m.prv }), eigen ? h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Volger weghalen'), 'aria-label': _t('Volger weghalen'), onclick: async () => { try { await api('volgerweg', { uid: m.uid, prv: !!o.prv }); e.remove(); vergeetProf(me()); if (wie() === me()) laadProfiel(me()); } catch (er) { toast(fout(er)); } } }) : null); return e; }) : [h('p', { class: 'hint', text: _t('Nog niemand.') })]));
    } catch (e) { l.replaceChildren(h('p', { class: 'hint', text: fout(e) })); }
  }

  /* ---------- Feed-profiel ---------- */
  function profiel(w, uid) {
    const o = prof(uid), prv = !!kant(uid), d = uid === echt() ? S.profile || {} : PROF[uid] || {}, own = uid === me(), pg = isP(uid), mp = own && pg && P5.mijnPag(uid); laadN([uid]); if (!o || !o.at || Date.now() - o.at > OUD) laadProfiel(uid);
    const terug_ = own ? null : knop('ghost sm fd-terug', _t('Terug'), terugB, IC.links);
    if (o?.fout && !o.ok) { w.append(terug_ || '', h('div', { class: 'fd-voet' }, h('b', { text: nm(uid) }), h('p', { text: o.fout }), knop('ghost', _t('Opnieuw proberen'), () => { vergeetProf(uid); teken(); }, IC.weer))); return; }
    const av_ = h('span', { class: 'avatar big', style: '--s:96px' }); X.paintBig(av_, d.avatar, uid, nm(uid), X.gifAv(uid, d)); const tel = (n, t, f) => h('button', { class: 'fd-c', type: 'button', disabled: !f, onclick: f }, h('b', { text: o?.n == null ? '–' : nr(n) }), h('span', { text: t })), kan = own || o?.kan;
    w.append(terug_ || '', h('div', { class: 'fd-ph' }, h('div', { class: 'fd-ban', style: 'background:' + X.banner(uid, d) }), h('div', { class: 'fd-pk' }, av_, h('div', { class: 'fd-pt' }, h('h2', {}, naam(uid, 'span'), (own || o?.at) && prv ? h('span', { class: 'fd-slot', html: IC.slot, title: _t('Privéprofiel') }) : null, uid === OFF ? h('span', { class: 'fd-off', text: _t('Officieel') }) : null), o?.hij === 'ja' ? h('small', { class: 'fd-hij', text: _t('Volgt jou') }) : null, d.bio ? h('p', { text: d.bio }) : null),
      h('div', { class: 'fd-cs' }, tel(o?.n, o?.n === 1 ? _t('post') : _t('posts')), tel(o?.volgers, o?.volgers === 1 ? _t('volger') : _t('volgers'), kan && (() => mensen(_t('Volgers'), 'mensen', { uid, prv, wat: 'volgers' }))), tel(o?.volgend, _t('volgend'), kan && (() => mensen(_t('Volgend'), 'mensen', { uid, prv, wat: 'volgend' })))),
      h('div', { class: 'fd-pa' }, own ? [pg ? (mp ? knop('ghost sm', _t('Beheren'), () => P5.beheer(uid), PLUS_IC.beheer) : null) : knop('ghost sm', _t('Zichtbaarheid'), zicht, st.open && st.dicht ? null : prv ? IC.slot : IC.wereld), P5.kan() ? P5.wisselK() : null] : o?.at ? [volgKnop(uid, o.ik || 'nee', () => laadProfiel(uid), { groot: 1, hij: o.hij === 'ja' && !(prv && o.open), prv }), uid === echt() ? null : pg ? (X.isMod() && uid !== OFF ? h('button', { class: 'icon-btn', type: 'button', html: I.more, 'aria-label': _t('Meer opties'), 'aria-haspopup': 'menu', onclick: (e) => { const q = X.rect(e.currentTarget); X.openCtx(q.right - 210, q.bottom + 6, [{ icon: I.trash, label: 'Profiel verwijderen (moderator)', danger: true, run: () => vraag('Dit extra profiel verwijderen?', 'Alle posts, reacties en volgers van ' + nm(uid) + ' gaan voorgoed weg.', 'Verwijderen', async () => { try { await api('pgwis', { id: uid }); vers(); terugB(); toast('Verwijderd.'); } catch (er) { toast(fout(er)); } }) }]); } }) : null) : knop('ghost', _t('Profiel'), () => X.openProfile(uid))] : null))));
    if (own ? st.open && st.dicht : o?.open && o?.dicht) w.append(h('div', { class: 'seg fd-kant', role: 'tablist' }, [[false, _t('Openbaar'), IC.wereld], [true, _t('Privé'), IC.slot]].map(([v, t, ic]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(prv === v), class: prv === v ? 'active' : '', onclick: () => { if (prv !== v) naar(uid, v); } }, h('span', { class: 'fd-i', html: ic }), t))));
    if (own && st.vraag) { const re = h('aside', { class: 'fd-re fd-vrg' }); w.append(re); tekenRe(); re.querySelectorAll('section:nth-child(n+2)').forEach((x) => x.remove()); }
    if (own && !prv && st.nieuw > Date.now() - st.skew) w.append(h('p', { class: 'fd-hid fd-nw' }, h('span', { html: IC.klok }), _t('Je account is nieuw. Tot {0} zien alleen je vrienden je openbare posts.', heel.format(new Date(st.nieuw)))));
    const her = !!o?.at && kan && st.v > 3 && (own || o.nh > 0), bwk = own && !pg && P5.kan(), wat = her && (st.w[uid] !== 'bw' || bwk) ? st.w[uid] || '' : ''; if (her) w.append(h('div', { class: 'fd-tb', role: 'tablist' }, [['', _t('Posts'), IC.raster], ['her', _t('Herplaatst'), IC.her], ...(bwk ? [['bw', _t('Bewaard'), PLUS_IC.bewaar]] : [])].map(([v, t, ic]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(wat === v), class: wat === v ? 'aan' : '', onclick: () => { if (wat === v) return; st.w[uid] = v; teken(); } }, h('i', { html: ic }), t))));
    if (wat === 'bw') { const b = st.bew; if (!b?.l) laadBew(); const bl = (b?.l || []).filter((p) => p.bw && !X.isBlocked(p.uid)); if (bl.length) w.append(h('div', { class: 'fd-rs' }, bl.map((p) => tegel(p, false, true)))); w.append(h('div', { class: 'fd-voet' }, !b?.l || b.meer ? h('span', { class: 'fd-draai' }) : bl.length ? h('p', { text: _t('Alleen jij ziet wat je bewaart.') }) : [h('b', { text: _t('Nog niets bewaard') }), h('p', { text: _t('Tik op het lintje bij een post. Je vindt hem dan hier terug. Niemand anders ziet dat.') })])); if (b?.meer && pane.scrollHeight - pane.clientHeight < 300) laadBew(true); return; }
    if (wat) { if (!o.her) laadHer(uid); const hl = (o.her || []).filter((p) => !X.isBlocked(p.uid)); if (hl.length) w.append(h('div', { class: 'fd-rs' }, hl.map((p) => tegel(p, false, true)))); w.append(h('div', { class: 'fd-voet' }, !o.her || o.herM ? h('span', { class: 'fd-draai' }) : hl.length ? null : [h('b', { text: _t('Nog niets herplaatst') }), h('p', { text: own ? _t('Tik op de twee pijltjes bij een post. Hij komt dan hier, en bij de mensen die jou volgen.') : _t('{0} heeft nog niets herplaatst.', nm(uid)) })])); if (o.herM && pane.scrollHeight - pane.clientHeight < 300) laadHer(uid, true); return; }
    const l = o?.posts ? [...(o.pin ? [o.pin] : []), ...o.posts.filter((p) => p !== o.pin)] : null;
    if (!o?.at) w.append(h('div', { class: 'fd-voet' }, h('span', { class: 'fd-draai' }))); else if (!kan) w.append(h('div', { class: 'fd-voet fd-dicht' }, h('span', { html: o.nieuw ? IC.klok : IC.slot }), h('b', { text: o.nieuw ? _t('Dit account is nieuw') : _t('Dit is een privéprofiel') }), h('p', { text: o.nieuw ? _t('De eerste dagen zien alleen vrienden de posts. Volgen kan al wel.') : o.ik === 'vraag' ? _t('{0} moet je verzoek nog goedkeuren. Daarna zie je hier de posts.', nm(uid)) : _t('Volg dit profiel om de posts te zien. {0} keurt je eerst goed.', nm(uid)) })));
    else if (!l?.length) w.append(h('div', { class: 'fd-voet' }, h('b', { text: _t('Nog geen posts') }), h('p', { text: own ? (prv ? _t('Wat je hier plaatst, zien alleen de volgers die je goedkeurt.') : _t('Wat je plaatst, staat straks hier bij elkaar.')) : _t('{0} heeft nog niets geplaatst.', nm(uid)) })));
    else w.append(h('div', { class: 'fd-rs' }, l.map((p) => tegel(p, p === o.pin))), h('div', { class: 'fd-voet' }, o.meer ? h('span', { class: 'fd-draai' }) : null));
  }
  function tegel(p, vast, van) {
    const f = p.foto[0]; return h('button', { class: 'fd-tg' + (f ? '' : ' fd-tt') + (p.hid ? ' dof' : ''), type: 'button', 'data-fp': p.id, 'aria-label': p.text.slice(0, 80) || p.vraag?.t || (p.poll ? _t('Poll') : _t('Post met foto')), onclick: () => open(p) }, f ? h('img', { src: url(f.p, true), alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => { if (e.target.src !== url(f.p)) e.target.src = url(f.p); } }) : h('p', { text: p.text || p.vraag?.t || '' }), van ? h('span', { class: 'fd-tv', title: nm(p.uid) }, av(p.uid, 28)) : null,
      h('span', { class: 'fd-ti' }, vast ? h('i', { html: I.pin, title: _t('Vastgezet') }) : null, p.hid ? h('i', { html: IC.oog }) : null, p.foto.length > 1 ? h('i', { html: IC.lagen }) : f?.v ? h('i', { html: IC.video, title: _t('Video') }) : p.poll ? h('i', { html: PLUS_IC.poll, title: _t('Poll') }) : p.vraag ? h('i', { html: PLUS_IC.vraag, title: _t('Vraag') }) : null), h('span', { class: 'fd-tn' }, h('i', { html: IC.vol }), h('span', { text: nr(p.n) })));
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
  // de ronde plus: eerst een menu met wat je wilt maken, met de post al klaar
  const maakPost = (anker) => (X.verhalen().on ? X.camera({ post: true }, anker) : maker());
  // start = waar je al mee bezig was in het maakscherm: { text, prv, wie, muziek }
  function maker(p, files, start) {
    if (!st.gekozen) { ga('jou'); return; } if (!mag('post')) { toast(_t('Met {0} kun je nu niets plaatsen.', nm(me()))); return; } const vast = !!p && Date.now() - st.skew > (p.tot || 0), fs = (p?.foto || []).map((f) => ({ id: f.id, src: url(f.p), v: 1, d: f.v ? f.d : 0 })), was = fs.map((f) => f.id).join();
    const t = h('textarea', { class: 'inp fd-inv', maxlength: TEKST, rows: 4, placeholder: _t('Wat wil je delen?'), 'aria-label': _t('Tekst van je post') }), rj = h('div', { class: 'fd-fs' }), err = h('p', { class: 'err', role: 'alert' }), tl = h('span', { class: 'fd-tel' }), filmpjes = () => (st.video && !st.video.uit ? st.video : null), inp = h('input', { type: 'file', accept: filmpjes() ? 'image/*,video/*' : 'image/*', multiple: true, hidden: true }), go = h('button', { class: 'glow', type: 'button' });
    t.value = p ? p.text : start?.text || st.concept || ''; let wieR = p?.wie || start?.wie || ''; let prv = p ? !!p.prv : start?.prv !== undefined ? start.prv : wie() === me() && hier() ? !!kant(me()) : !st.open; let klaar = false, stuurt = false, sleept = null, vidW = fs.some((f) => f.d); const tip = h('p', { class: 'hint', hidden: true }), bij = P5.maker(p, () => staat(), () => fs.some((f) => f.d), start?.muziek);
    const groei = () => { t.style.height = 'auto'; t.style.height = Math.min(320, t.scrollHeight + 4) + 'px'; }, staat = () => { const b = fs.some((f) => f.v < 1 && !f.err), n = t.value.length; tl.textContent = n > TEKST - 200 ? n + '/' + TEKST : ''; go.disabled = stuurt || b || fs.some((f) => f.err) || (!t.value.trim() && !fs.length && !bij?.vol()) || (!!bij && !bij.klaar(t.value)); const hz = bij?.hint(t.value) || ''; tip.textContent = hz; tip.hidden = !hz; go.textContent = stuurt ? _t('Bezig…') : b ? _t('Uploaden…') : p ? _t('Opslaan') : _t('Post plaatsen'); };
    const verf = () => { rj.replaceChildren(...fs.map((f, i) => { const e = h('div', { class: 'fd-f' + (f.err ? ' mis' : ''), draggable: String(!vast && fs.length > 1) }, h('img', { src: f.src, alt: f.d ? _t('Video') : _t('Foto {0}', i + 1), draggable: 'false' }), f.d ? h('em', { text: klok(f.d) }) : null, f.v < 1 && !f.err ? h('i', { class: 'fd-bar', style: `--v:${f.v}` }) : null, f.err ? h('small', { text: f.err }) : null, vast ? null : h('button', { class: 'fd-fx', type: 'button', html: I.x, 'aria-label': _t('Weghalen'), onclick: () => { f.stop?.(); f.weg = true; fs.splice(fs.indexOf(f), 1); verf(); } }), !vast && i ? h('button', { class: 'fd-fl', type: 'button', html: IC.links, 'aria-label': _t('Naar voren'), title: _t('Naar voren'), onclick: () => { const j = fs.indexOf(f); fs.splice(j, 1); fs.splice(j - 1, 0, f); verf(); } }) : null); f.el = e;
      e.addEventListener('dragstart', (ev) => { sleept = f; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ''); }); e.addEventListener('dragover', (ev) => { if (!sleept || sleept === f) return; ev.preventDefault(); const a = fs.indexOf(sleept), b = fs.indexOf(f); fs.splice(a, 1); fs.splice(b, 0, sleept); verf(); }); e.addEventListener('dragend', () => { sleept = null; }); return e; }), ...(!vast && fs.length < FOTOS ? [h('button', { class: 'fd-erbij', type: 'button', onclick: () => inp.click() }, h('span', { html: IC.foto }), fs.length ? null : h('b', { text: filmpjes() ? _t('Foto’s of video’s toevoegen') : _t('Foto’s toevoegen') }))] : [])); rj.classList.toggle('leeg', !fs.length); rj.hidden = vast && !fs.length; if (bij && vidW !== fs.some((f) => f.d)) { vidW = !vidW; bij.verf(); } staat(); };
    const erbij = async (l) => {
      err.textContent = ''; for (const x of l) {
        if (!x.omslag && !isVideo(x)) { if (!/^image\//.test(x.type) && !/\.(heic|heif)$/i.test(x.name)) continue; if (fs.length >= FOTOS) { err.textContent = _t('Er passen {0} foto’s in één post.', FOTOS); break; } const f = { src: URL.createObjectURL(x), v: 0 }; fs.push(f); stuur(f, x); verf(); continue; }
        // een video: eerst inkorten, dan op de achtergrond kleiner maken en uploaden terwijl je verder typt
        const m = filmpjes(), n = fs.filter((f) => f.d).length; if (!m) { err.textContent = _t('Video’s plaatsen kan nu even niet.'); continue; } if (!m.nog && !n && !p?.foto.some((f) => f.v)) { err.textContent = _t('Je hebt vandaag al genoeg posts met video geplaatst. Morgen kan het weer.'); continue; } if (n >= m.post) { err.textContent = _t('Er passen {0} video’s in één post.', m.post); continue; } if (fs.length >= FOTOS) break;
        const q = x.omslag ? x : await inkorten({ h }, x, { max: m.max }); if (!doos.isConnected || klaar) return; if (!q) continue; const f = { src: q.src, v: 0, d: q.d }; fs.push(f); stuurV(f, q); verf();
      }
    };
    async function stuurV(f, q) {
      const bar = (v) => { f.v = Math.min(.98, v); f.el?.querySelector('.fd-bar')?.style.setProperty('--v', f.v); };
      try { const k = verwerk(q, (v) => bar(v * .6)); f.stop = k.stop; const x = await k.klaar; if (f.weg) return; const fd = new FormData(); fd.append('file', x.blob, 'video.mp4'); fd.append('omslag', q.omslag, 'omslag.jpg'); fd.append('w', x.w); fd.append('h', x.h); const u = X.pbUpload('/api/feed-video', fd, (v) => bar(.6 + v * .4)); f.stop = u.abort; const r = await u.promise; f.id = r.foto.id; f.v = 1; }
      catch (e) { if (e?.aborted || f.weg) return; f.err = fout(e); } if (!klaar) verf();
    }
    async function stuur(f, file) {
      try { const k = await klein(file); if (f.weg) return; const fd = new FormData(); fd.append('file', k.blob, 'foto.jpg'); fd.append('w', k.w); fd.append('h', k.h); const u = X.pbUpload('/api/feed-foto', fd, (v) => { f.v = Math.min(.98, v); f.el?.querySelector('.fd-bar')?.style.setProperty('--v', f.v); }); f.stop = u.abort; const r = await u.promise; f.id = r.foto.id; f.v = 1; }
      catch (e) { if (e?.aborted || f.weg) return; f.err = fout(e); } if (!klaar) verf();
    }
    inp.addEventListener('change', () => { erbij(inp.files); inp.value = ''; }); t.addEventListener('input', () => { groei(); staat(); }); t.addEventListener('paste', (e) => { const l = [...(e.clipboardData?.files || [])]; if (l.length && !vast) { e.preventDefault(); erbij(l); } });
    go.onclick = async () => {
      stuurt = true; err.textContent = ''; staat(); const o = { text: t.value, ...(p ? {} : { prv }), ...(st.v > 1 ? { wie: wieR } : {}), ...bij?.waarde() }, ids = fs.map((f) => f.id); if (!p || ids.join() !== was) o.foto = ids;
      try { const r = await api(p ? 'wijzig' : 'plaats', p ? { id: p.id, ...o } : o), [q] = zet([r.post]); klaar = true; if (st.video && q.foto.some((f) => f.v) && !p?.foto.some((f) => f.v)) st.video.nog = Math.max(0, st.video.nog - 1); X.closeDialog(); if (p) { elk(p.id, (e) => { if (e.matches('.fd-post')) e.replaceWith(kaart(q)); }); vanP([q]); toast(_t('Opgeslagen.')); if (wie()) laadProfiel(wie()); } else { toast(erop(q, prv)); }}
      catch (e) { stuurt = false; err.textContent = fout(e); staat(); }
    };
    const wis = () => { if (!p) st.concept = klaar || dicht.zeker ? '' : t.value; for (const f of fs) { f.weg = true; f.stop?.(); if (f.src.startsWith('blob:')) URL.revokeObjectURL(f.src); } }, dicht = () => { if (!p && !klaar && (t.value.trim() || fs.length || bij?.vuil()) && !dicht.zeker) { dicht.zeker = 1; err.textContent = _t('Je post is nog niet geplaatst. Klik nog een keer om hem weg te gooien.'); return; } X.closeDialog(); };
    const waar = h('small'), kies = !p && st.open && st.dicht ? h('div', { class: 'seg fd-kant', role: 'radiogroup', 'aria-label': _t('Op welk profiel?') }) : null, zeg = () => { waar.replaceChildren(h('span', { html: prv ? IC.slot : IC.wereld }), prv ? _t('Alleen je goedgekeurde volgers') : st.nieuw > Date.now() - st.skew ? _t('Eerst alleen je vrienden, want je account is nieuw') : _t('Iedereen op de Feed')); kies?.replaceChildren(...[[false, _t('Openbaar'), IC.wereld], [true, _t('Privé'), IC.slot]].map(([v, s, ic]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(prv === v), class: prv === v ? 'active' : '', onclick: () => { prv = v; zeg(); } }, h('span', { class: 'fd-i', html: ic }), s))); }; zeg();
    const reag = reageren(wieR, (v) => { wieR = v; });
    const doos = h('div', { class: 'fd-maak' }, h('div', { class: 'fd-mk' }, av(me(), 40), h('span', { class: 'item-text' }, naam(me()), waar), kies), t, tip, rj, bij?.vak, bij?.el, vast && fs.length ? h('p', { class: 'hint', text: st.v > 2 ? _t('Foto’s en video’s aanpassen kan alleen het eerste half uur.') : _t('Foto’s aanpassen kan alleen het eerste half uur.') }) : null, inp, err, h('div', { class: 'dlg-actions' }, reag, tl, h('button', { class: 'ghost', type: 'button', onclick: dicht, text: _t('Annuleren') }), go));
    doos.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); doos.classList.add('over'); } }); doos.addEventListener('dragleave', () => doos.classList.remove('over')); doos.addEventListener('drop', (e) => { doos.classList.remove('over'); if (vast || !e.dataTransfer?.files?.length) return; e.preventDefault(); erbij(e.dataTransfer.files); });
    X.openDialog(h('h3', { text: p ? _t('Post bewerken') : _t('Nieuwe post') }), doos); X.dlgKlas('fd-mkd'); X.bijSluiten(wis); verf(); groei(); if (files) erbij(files); if (!X.isMobile) t.focus();
  }

  const reageren = (nu, zet) => (st.v > 1 ? h('label', { class: 'fd-wr', title: _t('Wie mag reageren?') }, h('span', { html: IC.praat }), h('b', { text: _t('Wie mag reageren?') }), h('select', { class: 'inp', 'aria-label': _t('Wie mag reageren?'), onchange: (e) => zet(e.target.value) }, [['', _t('Iedereen')], ['volgers', _t('Volgers')], ...(st.als ? [] : [['vrienden', _t('Vrienden')]]), ['niemand', _t('Niemand')]].map(([v, s]) => { const o = h('option', { value: v, text: s }); o.selected = v === nu; return o; }))) : null);
  // vanuit het menu: eerst de video's inkorten, dan pas het postvenster
  async function nieuwMet(files, start) {
    if (!files || !st.gekozen) return maker(null, files, start); const uit = []; let n = 0; for (const f of files) if (!isVideo(f) || !st.video) uit.push(f); else if (n++ < st.video.post) { const q = await inkorten({ h }, f, { max: st.video.max }); if (q) uit.push(q); } if (uit.length) maker(null, uit, start);
  }
  // een nieuwe post staat meteen bovenaan; geeft terug wat er gemeld moet worden
  function erop(q, prv) {
    vanP([q]); for (const k of ['jou', 'volg']) if (st.l[k]) st.l[k].l.unshift(q); for (const k of Object.keys(st.l)) if (k.startsWith('k:')) delete st.l[k]; if (q.foto.some((f) => f.v)) delete st.l.video; vergeetProf(me()); st.kant[me()] = prv; st.rol = {}; if (hier()) { if (diep(blad())) ga('mij'); else { if (pane) pane.scrollTop = 0; teken(); } }
    return q.hid ? _t('Een moderator bekijkt je post eerst. Daarna zien anderen hem.') : _t('Je post staat erop.');
  }
  /* De post als plek in het maakscherm (js/streakr.js, "Waar moet hij heen?"). Geeft null als je de Feed niet ziet.
     el = wat je bij een post kunt kiezen, sub() = de regel onder de naam, kan() = mag er geplaatst worden, plaats({ foto: blob, text }) */
  function doel(anders) {
    if (!st.aan || !mag('post')) return null; const n = { open: false, dicht: false }; let prv = !st.open, wieR = '', id = '';
    const t = h('textarea', { class: 'mk-ta', maxlength: TEKST, rows: 2, placeholder: _t('Schrijf er iets bij…'), 'aria-label': _t('Tekst van je post') }); t.addEventListener('input', () => { t.style.height = 'auto'; t.style.height = Math.min(180, t.scrollHeight + 2) + 'px'; });
    const seg = h('div', { class: 'mk-seg' }), teken_ = () => {
      if (!st.gekozen) { seg.setAttribute('role', 'group'); seg.replaceChildren(h('p', { text: _t('Dit is je eerste post. Wie mag hem zien?') }), ...SOORT().map(([k, s, d, ic]) => h('button', { type: 'button', role: 'checkbox', 'aria-checked': String(n[k]), class: n[k] ? 'aan' : '', title: d, onclick: () => { n[k] = !n[k]; prv = !n.open; teken_(); anders(); } }, h('span', { html: ic }), s))); }
      else if (st.open && st.dicht) { seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', _t('Op welk profiel?')); seg.replaceChildren(...[[false, _t('Openbaar'), IC.wereld], [true, _t('Privé'), IC.slot]].map(([v, s, ic]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(prv === v), class: prv === v ? 'aan' : '', onclick: () => { prv = v; teken_(); anders(); } }, h('span', { html: ic }), s))); } else seg.hidden = true;
    }; teken_();
    return {
      nu: () => ({ text: t.value, prv, wie: wieR }), el: h('div', { class: 'mk-post' }, t, seg, reageren('', (v) => { wieR = v; })), toon: (aan) => { t.hidden = !aan; }, meer: () => st.gekozen, kan: () => st.gekozen || n.open || n.dicht,
      sub: () => (!st.gekozen && !n.open && !n.dicht ? _t('Blijft op je Feed-profiel') : st.als ? _t('Als {0}', nm(st.als)) : prv ? _t('Alleen je goedgekeurde volgers') : st.nieuw > Date.now() - st.skew ? _t('Eerst alleen je vrienden, want je account is nieuw') : _t('Iedereen op de Feed')), muziek: P5.kan(),
      async plaats({ foto, text, muziek }) {
        try {
          if (!st.gekozen) { await zetProf(n); prv = !st.open; }
          if (foto && !id) { const k = await klein(foto), fd = new FormData(); fd.append('file', k.blob, 'foto.jpg'); fd.append('w', k.w); fd.append('h', k.h); id = (await X.pbUpload('/api/feed-foto', fd, () => {}).promise).foto.id; }
          return erop(zet([(await api('plaats', { text: text ?? t.value, foto: foto ? [id] : [], prv, ...(st.v > 1 ? { wie: wieR } : {}), ...(muziek && P5.kan() ? { muziek } : {}) })).post])[0], prv);
        } catch (e) { throw new Error(fout(e)); }
      }
    };
  }

  // Instellingen -> Weergave
  function instelVideo() { if (!st.aan || st.v < 3) return null; const cb = h('input', { type: 'checkbox' }); cb.checked = zelf(); cb.addEventListener('change', () => zetZelf(cb.checked)); return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Video’s op de Feed vanzelf afspelen') }), h('small', { text: _t('Zonder geluid, zodra ze in beeld komen. Uit scheelt data.') })), cb, h('i')); }

  /* ---------- in het gewone profiel ---------- */
  function profKnop(uid) {
    if (!st.aan || isP(uid)) return null; const b = h('button', { class: 'ghost pf-feed', type: 'button', text: _t('Feed'), title: _t('Feed-profiel bekijken'), hidden: true, onclick: () => { X.closeDialog(); naar(uid); } });
    if (uid === echt() && !st.als) b.hidden = !st.gekozen; else { const k = st.heeft.get(uid); if (k !== undefined) b.hidden = !k; if (k === undefined || !k) api('heeft', { uid }).then((r) => { st.heeft.set(uid, !!r.ja); b.hidden = !r.ja; }, () => {}); } return b;
  }

  /* ---------- Admin -> Feed ---------- */
  function buildAdmin() {
    const el = h('div', { class: 'adm-cards fd-adm' }), zoek = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op naam…', autocomplete: 'off', 'aria-label': 'Iemand zoeken' }), hits = h('div'), kz = h('div', { class: 'fd-aw' }), seg = h('div', { class: 'seg fd-seg', role: 'radiogroup', 'aria-label': 'Wie ziet de Feed?' }), uitleg = h('p', { class: 'hint' }), test = h('div', { class: 'fd-at' }, h('b', { text: 'Gekozen mensen' }), kz, zoek, hits); let druk = false, klaar = false;
    const OUDE = 'Zet eerst server-update pb365 op de server.', ST = [['off', 'Niemand', 'De Feed staat uit. Niemand ziet hem, ook jij niet. Alles wat geplaatst is, blijft bewaard.'], ['mods', 'Alleen admins', 'Alleen admins zien de Feed. In Infinitum zijn admins en moderators hetzelfde: iedereen met de moderator-badge.'], ['test', 'Ook gekozen mensen', 'Admins en de mensen hieronder zien de Feed.'], ['all', 'Iedereen', 'Iedereen ziet de Feed.']];
    const zetten = async (mode, testers) => { if (druk) return; druk = true; verf(); try { const r = await api('config', { mode, ...(testers ? { testers } : {}) }); neem(r); zetAan(!!r.aan); toast('Opgeslagen.'); } catch (e) { toast(e?.status === 404 ? OUDE : e?.message || 'Opslaan mislukt.'); } druk = false; verf(); };
    const lijst_ = () => X.mensen() || [], hoe = (u) => lijst_().find((m) => m.uid === u)?.username || PROF[u]?.username || u;
    const zoekN = () => { const q = zoek.value.trim().toLowerCase(), l = q ? lijst_().filter((m) => !st.testers?.includes(m.uid) && String(m.username || '').toLowerCase().includes(q)).slice(0, 8) : []; hits.replaceChildren(...l.map((m) => h('button', { class: 'fd-ml', type: 'button', onclick: () => { zoek.value = ''; zoekN(); zetten(st.mode, [...(st.testers || []), m.uid]); } }, X.avatar(m.uid, m.username, 32, true, true), h('span', { class: 'item-text' }, h('b', { text: m.username || 'Onbekend' })), h('span', { class: 'fd-i', html: IC.plus })))); };
    const verf = () => {
      seg.replaceChildren(...ST.map(([m, t]) => h('button', { type: 'button', role: 'radio', class: st.mode === m ? 'active' : '', 'aria-checked': String(st.mode === m), disabled: druk || !st.mode, text: t, onclick: () => st.mode !== m && zetten(m) }))); uitleg.textContent = st.mode ? ST.find((x) => x[0] === st.mode)?.[2] || '' : st.ok ? '' : OUDE; test.hidden = st.mode !== 'test';
      kz.replaceChildren(...(st.testers?.length ? st.testers.map((u) => h('span', { class: 'fd-chip' }, X.avatar(u, hoe(u), 24, true, true), hoe(u), h('button', { type: 'button', html: I.x, 'aria-label': hoe(u) + ' weghalen', onclick: () => zetten(st.mode, st.testers.filter((x) => x !== u)) }))) : [h('p', { class: 'hint', text: 'Nog niemand gekozen.' })]));
    };
    const ml = h('div', { class: 'fd-gm' }), wis = h('div', { class: 'seg fd-seg2' }), laadM = async () => {
      wis.replaceChildren(...[[false, 'Nieuw'], [true, 'Bekeken']].map(([k, t]) => h('button', { type: 'button', class: klaar === k ? 'active' : '', text: t, onclick: () => { klaar = k; laadM(); } }))); if (!st.mode) { ml.replaceChildren(); return; }
      ml.replaceChildren(h('span', { class: 'fd-draai' })); try { const r = await api('meldingen', { klaar }), l = [...zet(r.posts || []), ...(r.reacties || [])], op = (x) => Math.max(x.at, ...x.meld.map((m) => m.at)); laadN(l.flatMap((p) => [p.uid, p.post?.uid, ...p.meld.map((m) => m.uid)])); l.sort((a, b) => op(b) - op(a)); ml.replaceChildren(...(l.length ? l.map(gemeld) : [h('p', { class: 'hint', text: klaar ? 'Nog niets bekeken.' : 'Er is niets na te kijken.' })])); } catch (e) { ml.replaceChildren(h('p', { class: 'hint', text: e?.message || 'Laden mislukt.' })); }
    };
    // een reactie (met .post) of een post die gemeld is, of die de automatische controle tegenhield
    const reactieKaart = (c) => h('div', { class: 'fd-post fd-grc' }, h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', onclick: () => naar(c.uid) }, av(c.uid, 38), h('span', { class: 'item-text' }, naam(c.uid), h('small', { text: ago(c.at) })))), h('div', { class: 'fd-tw' }, h('div', { class: 'fd-t' }, X.richText(c.text))), h('button', { class: 'fd-top', type: 'button', onclick: () => melding('feed:r:' + c.post.id + ':' + c.id) }, 'Onder de post van ', naam(c.post.uid), c.post.text ? ': ' + c.post.text : c.post.foto ? ' (foto)' : ''));
    const doeR = async (c, doe) => { try { const r = await api('rmod', { id: c.id, doe }); st.meld = +r.meld || 0; X.renderAdmin(); return true; } catch (e) { toast(fout(e)); return false; } };
    const gemeld = (p) => {
      const c = !!p.post, e = h('div', { class: 'fd-gr' }), af = async (d) => { if (await (c ? doeR : modDoe)(p, d)) laadM(); }, doe = (t, d, cls) => h('button', { class: cls || 'ghost sm', type: 'button', text: t, onclick: async (ev) => { const b = ev.currentTarget; b.disabled = true; await af(d); b.disabled = false; } });
      const uitleg_ = p.hw === 'keur' ? 'Tegengehouden door de automatische controle. ' + (p.waarom || '') : p.hw === 'meld' ? 'Vanzelf verborgen na genoeg meldingen.' : '', kn = klaar ? [p.hid ? doe('Weer tonen', 'terug') : doe('Verbergen', 'verberg')] : p.hw === 'keur' ? [doe('Goedkeuren', 'ok', 'btn-ok sm'), doe('Verbergen', 'verberg')] : p.hw === 'meld' ? [doe('Weer tonen', 'ok', 'btn-ok sm'), doe('Verborgen houden', 'verberg')] : [doe('In orde', 'ok'), p.hid ? doe('Weer tonen', 'terug') : doe('Verbergen', 'verberg')];
      e.append(c ? reactieKaart(p) : kaart(p), h('div', { class: 'fd-gd' }, uitleg_ ? h('p', { class: 'fd-gu', text: uitleg_ }) : null, p.meld.map((m) => h('p', {}, naam(m.uid), h('span', { text: ' ' + m.reasons.map(_x).join(', ') + ' · ' + ago(m.at) }), m.note ? h('q', { text: m.note }) : null)), h('div', { class: 'fd-gk' }, kn, h('button', { class: 'btn-no sm', type: 'button', text: 'Verwijderen', onclick: () => vraag((c ? 'Reactie' : 'Post') + ' van ' + nm(p.uid) + ' verwijderen?', (c ? 'De reactie gaat voorgoed weg, met de antwoorden erop.' : 'De post en de foto’s gaan voorgoed weg.') + ' Verbergen kan ook, dat is terug te draaien.', 'Verwijderen', () => af('weg')) })))); return e;
    };
    // de regels
    const net = h('div', { class: 'adm-card fd-net', hidden: true }), laadNet = async () => {
      if (st.v < 2 || !st.mode) { net.hidden = true; return; } let R = null; try { R = (await api('regels')).regels; } catch { return; } const aan = h('input', { type: 'checkbox' }); aan.checked = !!R.aan;
      const veld = (l, d) => h('textarea', { class: 'inp', rows: 5, spellcheck: 'false', autocapitalize: 'off', 'aria-label': d, text: l.join('\n') }), w = veld(R.woorden, 'Woorden'), s = veld(R.sites, 'Sites'), kies = (l, v, d) => h('select', { class: 'inp', 'aria-label': d }, l.map(([k, x]) => { const o = h('option', { value: k, text: x }); o.selected = k === v; return o; }));
      const m = kies([[2, '2 mensen'], [3, '3 mensen'], [5, '5 mensen'], [10, '10 mensen'], [0, 'Nooit vanzelf']], R.meld, 'Verbergen na'), g = kies([[0, 'Niet'], [1, '1 dag'], [3, '3 dagen'], [7, '7 dagen'], [14, '14 dagen']], R.dagen, 'Nieuw account'), go = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan', disabled: true }), regels_ = (x) => x.value.split(/[\n,]/).map((y) => y.trim()).filter(Boolean), lijsten = h('div', { class: 'fd-nl' }, h('label', {}, h('b', { text: 'Woorden' }), w, h('small', { text: 'Eén per regel. Een sterretje betekent dat er nog iets mag staan: kanker* vindt ook kankerzooi.' })), h('label', {}, h('b', { text: 'Sites' }), s, h('small', { text: 'Eén per regel. Alles onder die site telt ook mee.' })));
      const kan = () => { go.disabled = false; lijsten.hidden = !aan.checked; }; for (const x of [aan, w, s, m, g]) x.addEventListener('input', kan); lijsten.hidden = !aan.checked;
      go.onclick = async () => { go.disabled = true; try { const r = (await api('regels', { data: { aan: aan.checked, woorden: regels_(w), sites: regels_(s), meld: +m.value, dagen: +g.value } })).regels; w.value = r.woorden.join('\n'); s.value = r.sites.join('\n'); toast('Opgeslagen.'); } catch (e) { toast(fout(e)); go.disabled = false; } };
      net.replaceChildren(h('h3', { text: 'Netjes houden' }), h('div', { class: 'fd-nk' }, h('label', {}, h('span', {}, h('b', { text: 'Verbergen na meldingen van' }), h('small', { text: 'Daarna kijkt een admin ernaar. Meldingen van nieuwe accounts tellen niet mee.' })), m), h('label', {}, h('span', {}, h('b', { text: 'Een account is nieuw' }), h('small', { text: 'Zolang zien alleen vrienden de openbare posts, en reageren kan alleen bij vrienden.' })), g)), h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'Automatische controle' }), h('small', { text: 'Staat er een woord of site van de lijst in, of lijkt het op spam? Dan ziet alleen de maker het, tot een admin het goedkeurt. Wat er op een foto staat, ziet de controle niet.' })), aan, h('i')), lijsten, h('div', { class: 'fd-gk' }, go)); net.hidden = false;
    };
    const rm = h('div', { class: 'adm-card fd-ruim', hidden: true }), GBS = [0, 5, 10, 20, 50, 100, 200, 500, 1000], gbt = (b) => (b >= 1073741824 ? (b / 1073741824).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + ' GB' : Math.round(b / 1048576) + ' MB');
    const laadR = async (gb) => {
      if (st.v < 3 || !st.mode) return; try { const { ruimte: q } = await api('ruimte', gb === undefined ? {} : { gb }), s = h('select', { class: 'inp', 'aria-label': 'Ruimte voor video’s', onchange: (e) => laadR(+e.target.value) }, GBS.map((g) => { const o = h('option', { value: g, text: g ? g + ' GB' : 'Geen video’s' }); o.selected = g === q.gb; return o; }));
        const vol = q.gb && q.op > q.gb * 1073741824 * .9, krap = q.vrij >= 0 && q.vrij < 8 * 1073741824; rm.hidden = false; rm.replaceChildren(h('div', { class: 'fd-gh' }, h('h3', { text: 'Ruimte voor video’s' }), s), h('i', { class: 'fd-rb2' + (vol ? ' vol' : ''), style: `--v:${q.gb ? Math.min(1, q.op / (q.gb * 1073741824)) : 0}` }), h('p', { class: 'hint', text: `${q.n === 1 ? '1 video' : q.n + ' video’s'}, samen ${gbt(q.op)}.` + (q.vrij >= 0 ? ` Op de schijf is nog ${gbt(q.vrij)} vrij.` : '') }), h('p', { class: 'hint', text: !q.gb ? 'Niemand kan nu een video plaatsen. Wat er al staat, blijft te zien.' : krap ? 'De schijf is bijna vol. Zodra er minder dan 5 GB vrij is, kan niemand meer een video plaatsen.' : vol ? 'Bijna vol. Zet de grens hoger of haal posts weg.' : 'Is het vol, dan kan niemand een nieuwe video plaatsen. Er blijft altijd 5 GB vrij op de schijf.' })); if (gb !== undefined) { toast('Opgeslagen.'); haal(); } }
      catch (e) { toast(e?.message || 'Laden mislukt.'); }
    };
    zoek.addEventListener('input', zoekN); el.append(h('div', { class: 'adm-card' }, h('h3', { text: 'Wie ziet de Feed?' }), seg, uitleg, test), h('div', { class: 'adm-card' }, h('div', { class: 'fd-gh' }, h('h3', { text: 'Na te kijken' }), wis), h('p', { class: 'hint', text: 'De maker krijgt een melding van wat je doet. Je naam staat er niet bij.' }), ml), rm, net); verf(); haal().then(() => { verf(); laadM(); laadNet(); laadR(); }); return el;
  }

  const naamWijzig = (u) => { document.querySelectorAll(`[data-fn="${CSS.escape(u)}"]`).forEach((e) => { e.textContent = nm(u); }); if (pane) { const ch = av(u, 20).dataset.ch; document.querySelectorAll(`.fd .avatar[data-gid="${CSS.escape(u)}"], .fd-post .avatar[data-gid="${CSS.escape(u)}"]`).forEach((e) => { e.dataset.ch = ch; }); } if (hier() && wie() === u && st.gekozen) teken(); };
  /* ---------- deel 5: polls, vragen, muziek, plek, profielen (js/feedplus.js) ---------- */
  const opnieuw = (p) => elk(p.id, (e) => { if (e.matches('.fd-post')) e.replaceWith(kaart(p, !!e.closest('.fd-los'))); });
  const P5 = createPlus(X, { api, st: () => st, me, ik: echt, nm, naam, av, knop, vraag, fout, nr, elk, ga, naar, url, IC, zet, open, opnieuw, ping, ago, teken, terug: terugB, wissel, tab: () => { X.renderTabs(); if (S.tab === 'feed') X.renderSidebar(); }, vers: () => { vers(); if (hier()) teken(); }, dichtP: () => praatP?.dicht(true), bewaard: () => { st.bew = null; } });

  return { begin, start: haal, haal, stop, laadP: (u) => P5.laadP(u), naar, chatKaart: (id) => P5.chatKaart(id), openPost: async (id) => { if (!st.ok) await haal(); melding('feed:p:' + id); }, zij, teken, buildAdmin, profKnop, naamWijzig, vers: () => { vers(); if (hier()) teken(); }, aan: () => st.aan, badge: () => (st.aan ? st.vraag + st.uitn.length : 0), meld: () => st.meld, klik: () => ga(blad()), melding, binnen, icoon, instel, doel, instelVideo, nieuw: nieuwMet, video: () => (st.aan && st.gekozen && st.v > 2 && st.video && !st.video.uit ? st.video : null) };
}
