import { _t, _df } from './i18n.js?v=1.0.80';
import { isP, PLUS_IC } from './feedplus.js?v=1.0.23';
import { zeker } from './zeker.js?v=1.0.14';
/* De Feed, deel 7 (pb370, st.v >= 7; server: lib/feedsamen370.js en lib/feedsrv370.js). Hoort bij js/feed.js.
   - Samen posten: p.mk = wie er ook op staat, p.mw = wie nog moet antwoorden, p.mi = jij bent gevraagd, p.sw = hij staat er pas op als iedereen akkoord is, p.mn = wie nee zei (alleen voor de maker).
   - st.sam = vragen die op jouw antwoord wachten, st.mijl = streaks waar je nu samen een post van kunt maken (50, 100 of 365 dagen).
   - Een kaart (p.kaart): een game, een nummer, een Sparks-ontwerp, een badge of jullie streak. De app stuurt alleen welke; wat erop staat, komt van de server.
   - st.geef = wat je nu aan een maker kunt geven (alleen als Sparks voor jou aan staan). p.spk = hoeveel een post kreeg, dat ziet alleen de maker.
   - Streakr terug: gewoon een Streakr naar de maker, met erbij op welke post (snaps.post). Alleen bij vrienden.
   - De Feed-pagina van een server staat in de serverinstellingen (srvBlad). Verder werkt hij als een extra profiel: PROF[id].srv. */
const P = (d, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const SAMEN_IC = {
  samen: P('<circle cx="8.500" cy="9" r="3.300"/><circle cx="16.500" cy="10.500" r="2.600"/><path d="M2.800 19.500a5.800 5.800 0 0 1 11.400 0M16.500 16a4.600 4.600 0 0 1 4.700 3.500"/>'), kaart: P('<rect x="3.500" y="6" width="17" height="12.500" rx="3"/><path d="M7.500 14.500h5M7.500 10.500h2.500"/>'),
  spark: P('<path d="M12 3.500c.8 5 3.500 7.700 8.500 8.500-5 .8-7.700 3.500-8.500 8.500-.8-5-3.500-7.700-8.500-8.500 5-.8 7.700-3.500 8.500-8.500z"/>'), vlam: P('<path d="M12 21a6.500 6.500 0 0 1-6.500-6.500c0-4 3.500-5.500 4-11 3.500 1.500 4.500 4 4.500 6 1-.5 1.500-1.300 1.700-2.300 1.800 2 2.800 4.500 2.800 7.300A6.500 6.500 0 0 1 12 21z"/>'),
  cam: P('<path d="M4 8.500h3l1.500-2.500h7L17 8.500h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.500a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.300" r="3.300"/>'), game: P('<path d="M7.500 8h9a4.500 4.500 0 0 1 4.400 3.600l.8 4a2.600 2.600 0 0 1-4.600 2.100L15.500 16h-7l-1.600 1.700a2.600 2.600 0 0 1-4.600-2.100l.8-4A4.500 4.500 0 0 1 7.500 8zM8 11v3M6.500 12.500h3M16 12v.1M17.500 13.500v.1"/>'),
  ster: P('<path d="M12 3.800l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>'), kwast: P('<path d="M14.500 4.500l5 5L11 18l-5.500.5L6 13zM4 21h16"/>'), server: P('<rect x="4" y="4.500" width="16" height="6.500" rx="2"/><rect x="4" y="13.500" width="16" height="6.500" rx="2"/><path d="M7.500 7.800v.1M7.500 16.800v.1"/>')
};
const IC = SAMEN_IC, MEDE = 4, maandN = _df({ month: 'long' }), maandJ = _df({ month: 'long', year: 'numeric' });

export function createSamen(X, C) {
  const { h, I, PROF, toast } = X, { api, st, me, ik, nm, naam, av, knop, vraag, fout, nr, ga, naar, P5 } = C;
  const kan = () => st().v >= 7, makers = (p) => [p.uid, ...(p.mk || [])], ikOp = (p) => !!p.mk?.includes(me()), streak = (p) => p.kaart?.s === 'streak';
  // een zin met namen erin die later nog kunnen laden: \u0001 en verder
  const zin = (t, l, tag) => t.split(/([\u0001-\u0008])/).filter(Boolean).map((s) => (s.length === 1 && s < '\u0009' ? naam(l[s.charCodeAt(0) - 1], tag) : s));
  const namenZ = (l, tag) => (l.length < 2 ? [naam(l[0], tag)] : l.length === 2 ? zin(_t('{0} en {1}', '\u0001', '\u0002'), l, tag) : zin(_t('{0} en {1} anderen', '\u0001', l.length - 1), l, tag));

  function neem(r) {
    if (!r.sam) return; const s = st(); s.sam = r.sam; s.mijl = r.mijl || []; s.geef = r.geef || null; X.loadProfiles([...s.sam, ...s.mijl].map((x) => x.uid));
  }
  const na = (r, p) => {   // het antwoord van de server na akkoord, plaatsen of eraf halen
    if (r.sam) st().sam = r.sam; C.tab(); if (r.weg) { if (p) C.vergeet(p); C.verzoeken(); return null; } const [q] = C.zet([r.post]); C.vanP([q]); C.opnieuw(q); C.verzoeken(); return q;
  };

  /* ---------- wie hem maakten ---------- */
  // boven de post: één gezicht, of twee over elkaar als je samen postte
  const gezicht = (p, s = 42) => (p.mk?.length ? h('span', { class: 'fd-duo', style: `--s:${s}px` }, av(p.uid, Math.round(s * .74)), av(p.mk[0], Math.round(s * .74))) : av(p.uid, s));
  const namen = (p) => (p.mk?.length ? h('span', { class: 'fd-nms' }, namenZ(makers(p))) : naam(p.uid));
  function wieMaakte(p) {
    const l = h('div', { class: 'fd-ml-l' }), v = P5.venster(_t('Samen gemaakt door'), '', l);
    l.append(...makers(p).map((u) => h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', onclick: () => { v.dicht(); X.closeDialog(); C.dichtP(); naar(u); } }, av(u, 40), h('span', { class: 'item-text' }, naam(u))), u === me() && u !== p.uid ? knop('ghost sm', _t('Haal mij eraf'), () => { v.dicht(); eraf(p); }) : null)));
  }
  function eraf(p) {
    const s = streak(p); vraag(s ? _t('Deze post weghalen?') : _t('Jou van deze post halen?'), s ? _t('Jullie maakten hem samen. Ga jij eraf, dan gaat de hele post weg.') : _t('Hij staat dan niet meer op jouw profiel. {0} kan je er niet nog een keer bij vragen.', nm(p.uid)), s ? _t('Post weghalen') : _t('Haal mij eraf'), async () => { try { const q = na(await api('samenuit', { id: p.id }), p); C.versProf(); toast(q ? _t('Je staat niet meer op deze post.') : _t('Post verwijderd.')); } catch (e) { toast(fout(e)); } });
  }

  /* ---------- akkoord geven en wachten ---------- */
  async function antwoord(p, ja, b) {
    if (b) b.disabled = true; try { const q = na(await api('samen', { id: p.id, ja }), p); C.versProf(); toast(!ja ? _t('Oké. Jij staat er niet op.') : q?.sw ? _t('Je bent akkoord. Nu nog wachten op de rest.') : q?.hid ? _t('Je bent akkoord. Een moderator bekijkt de post eerst.') : _t('Jullie post staat erop.')); if (!ja && q && q.hid) { C.vergeet(q); X.closeDialog(); } }
    catch (e) { toast(fout(e)); if (b) b.disabled = false; }
  }
  // de balk boven een post: ben je gevraagd, of wacht je nog op iemand?
  function balk(p) {
    if (p.mi) return h('div', { class: 'fd-smv' }, h('p', {}, streak(p) ? zin(_t('{0} wil jullie streak samen op de Feed zetten. De post komt op allebei jullie profielen.', '\u0001'), [p.uid]) : zin(_t('{0} vraagt of jij ook op deze post wilt. Hij komt dan ook op jouw profiel.', '\u0001'), [p.uid])), h('div', { class: 'fd-uk' }, knop('btn-ok sm', _t('Akkoord'), (e) => antwoord(p, true, e.currentTarget)), knop('ghost sm', _t('Liever niet'), (e) => antwoord(p, false, e.currentTarget))));
    const own = p.uid === me(), w = p.mw || []; if (!p.sw) return own && w.length ? h('p', { class: 'fd-hid fd-nw' }, h('span', { html: C.IC.klok }), h('span', {}, w.length === 1 ? zin(_t('{0} heeft nog niet geantwoord of die erop wil.', '\u0001'), w) : _t('{0} mensen hebben nog niet geantwoord of ze erop willen.', w.length))) : null;
    const nee = p.mn || [], t = w.length ? (w.length === 1 ? zin(_t('Wacht op {0}. Zodra die akkoord is, staat de post erop.', '\u0001'), w) : w.length === 2 ? zin(_t('Wacht op {0} en {1}. Zodra ze akkoord zijn, staat de post erop.', '\u0001', '\u0002'), w) : _t('Wacht op {0} mensen. Zodra ze akkoord zijn, staat de post erop.', w.length)) : nee.length ? zin(_t('{0} staat er liever niet op. Wil je hem toch plaatsen?', '\u0001'), nee) : _t('Deze post staat er nog niet op.');
    return h('div', { class: 'fd-smv' }, h('p', {}, t), own && !streak(p) ? h('div', { class: 'fd-uk' }, knop('ghost sm', p.mk?.length ? _t('Plaatsen met wie akkoord is') : _t('Alleen plaatsen'), async (e) => { const b = e.currentTarget; b.disabled = true; try { const q = na(await api('samendoor', { id: p.id }), p); C.versProf(); toast(q?.hid ? _t('Een moderator bekijkt je post eerst. Daarna zien anderen hem.') : _t('Je post staat erop.')); } catch (er) { toast(fout(er)); b.disabled = false; } })) : null);
  }
  /* bovenaan Voor jou en je eigen Feed-profiel: vragen om samen te posten, en een streak om samen te vieren */
  function verzoeken() {
    if (!kan()) return null; const s = st(), l = [...s.sam.map((x) => rijV(x.uid, x.st ? zin(_t('{0} wil jullie streak op de Feed zetten', '\u0001'), [x.uid]) : zin(_t('{0} wil samen met jou een post plaatsen', '\u0001'), [x.uid]), x.st ? _t('{0} dagen op rij', x.st) : _t('Kijk eerst wat erop staat'), knop('btn-ok sm', _t('Bekijken'), () => bekijk(x.id)))),
      ...(C.mag('post') && s.open ? s.mijl.slice(0, s.sam.length ? 0 : 1).map((m) => rijV(m.uid, zin(_t('Jij en {0}: {1} dagen op rij', '\u0001', m.n), [m.uid]), _t('Maak er samen een post van'), knop('btn-ok sm', _t('Maken'), () => mijlPost(m)), h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Niet nu'), 'aria-label': _t('Niet nu'), onclick: async () => { s.mijl = s.mijl.filter((x) => x !== m); C.verzoeken(); try { s.mijl = (await api('mijlnee', { k: m.k })).mijl; C.verzoeken(); } catch (e) { toast(fout(e)); } } }))) : [])];
    return l.length ? h('section', { class: 'fd-smr' }, l.slice(0, 3)) : null;
  }
  const rijV = (u, t, sub, ...k) => h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', onclick: () => naar(u) }, av(u, 40), h('span', { class: 'item-text' }, h('span', { class: 'fd-smt' }, t), h('small', { text: sub }))), k);
  async function bekijk(id) { try { const [p] = C.zet([(await api('post', { id })).post]); C.vanP([p]); C.open(p); } catch (e) { toast(fout(e)); st().sam = st().sam.filter((x) => x.id !== id); C.verzoeken(); C.tab(); } }
  const mijlPost = (m) => C.maker(null, null, { kaart: { v: { s: 'streak', k: m.k }, t: { s: 'streak', n: m.n, u: [me(), m.uid] } } });
  // vanuit een melding: feed:y:<paar>:<dagen>
  async function mijlOpen(paar, n) { await C.haal(true); const m = st().mijl.find((x) => x.k === paar + '|' + n); if (!C.hier()) ga('jou'); if (m) mijlPost(m); else toast(_t('Deze samen-post kan nu niet meer.')); }

  /* ---------- kaarten ---------- */
  const tijdT = (ms) => X.playTime(ms), wanneer = (k) => { if (k.per !== 'maand' || !/^\d{4}-\d\d$/.test(k.mnd || '')) return _t('in totaal'); const d = new Date(+k.mnd.slice(0, 4), +k.mnd.slice(5) - 1, 15); return _t('in {0}', (d.getFullYear() === new Date().getFullYear() ? maandN : maandJ).format(d)); };
  const badgeI = (b, cls) => h('span', { class: 'fd-kbi ' + (cls || ''), style: /^#[0-9a-f]{6}$/i.test(b.c || '') ? '--c:' + b.c : null }, X.badgeIc.includes(b.ic) ? h('i', { html: I[b.ic] }) : h('i', { text: String(b.ic || '★').slice(0, 4) }));
  // in een paar woorden wat er op een kaart staat: voor een tegel, een gestuurde post en een schermlezer
  function woord(k) { return !k ? '' : k.s === 'game' ? _t('{0} gespeeld', k.n) + ' · ' + tijdT(k.ms) : k.s === 'nummer' ? k.mz.t + (k.mz.a ? ' · ' + k.mz.a : '') : k.s === 'ontwerp' ? (k.weg ? _t('Sparks-ontwerp') : k.name) : k.s === 'badge' ? k.n : k.s === 'streak' ? _t('{0} dagen op rij', k.n) : ''; }
  function teken(k, los) {
    if (k.s === 'game') return h('div', { class: 'fd-krt game' }, X.gameIc(k.n), h('div', {}, h('b', { text: tijdT(k.ms) }), h('p', {}, h('span', { 'data-user-text': '', text: k.n }), ' · ' + wanneer(k))));
    if (k.s === 'nummer') { const a = /^https:\/\//.test(k.mz.art || '') ? k.mz.art : '', i = a ? h('img', { src: a, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.remove() }) : null; return P5.speler(h('button', { class: 'fd-krt nummer', type: 'button', title: k.mz.t, style: a ? `--art:url("${a.replace(/["\\\s]/g, '')}")` : null }, h('span', { class: 'fd-khs' }, h('em', { html: PLUS_IC.noot }), i, h('i', { html: PLUS_IC.play })), h('div', { 'data-user-text': '' }, h('b', { text: k.mz.t }), h('p', { text: k.mz.a || '' }), k.n > 1 ? h('small', { text: _t('{0} keer geluisterd', nr(k.n)) }) : null), h('u', { 'aria-hidden': 'true' }, h('s'), h('s'), h('s'))), k.mz); }
    if (k.s === 'ontwerp') { if (k.weg) return h('div', { class: 'fd-krt weg' }, h('p', { text: _t('Dit ontwerp is er niet meer.') })); const op = k.active && !los && X.shopOpen(k); return h(op ? 'button' : 'div', { class: 'fd-krt ontwerp', ...(op ? { type: 'button', onclick: op, title: _t('Bekijken in de shop') } : {}) }, X.shopArt(k, true), h('div', {}, h('small', { text: X.shopSoort(k.category) }), h('b', { 'data-user-text': '', text: k.name }), k.creatorName ? h('p', { text: _t('door {0}', k.creatorName) }) : null)); }
    if (k.s === 'badge') return h('div', { class: 'fd-krt badge2', style: /^#[0-9a-f]{6}$/i.test(k.c || '') ? '--c:' + k.c : null }, badgeI(k), h('div', {}, h('small', { text: _t('Badge') }), h('b', { text: X.badgeT(k.n) }), k.d ? h('p', { text: X.badgeT(k.d) }) : null));
    if (k.s === 'streak') { const [a, b] = k.u; return h('div', { class: 'fd-krt streak' }, h('div', { class: 'fd-kst' }, av(a, 62), h('img', { src: X.vlam, alt: '' }), av(b, 62)), h('b', {}, _t('{0} dagen op rij', '\u0001').split(/(\u0001)/).map((s) => (s === '\u0001' ? h('em', { text: nr(k.n) }) : s))), h('p', {}, namenZ([a, b], 'span'))); } return null;
  }
  const kaart = (p) => (!p.kaart ? null : p.kaart.s === 'nummer' ? P5.vanzelf(teken(p.kaart), p.kaart.mz) : teken(p.kaart));
  // klein, op een profiel
  function tegel(k) { return h('div', { class: 'fd-ktg ' + (k.s === 'badge' ? 'badge2' : k.s) }, k.s === 'game' ? X.gameIc(k.n) : k.s === 'nummer' ? (/^https:\/\//.test(k.mz.art || '') ? h('img', { src: k.mz.art, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(h('i', { html: PLUS_IC.noot })) }) : h('i', { html: PLUS_IC.noot })) : k.s === 'ontwerp' ? (k.weg ? null : X.shopArt(k)) : k.s === 'badge' ? badgeI(k) : h('img', { class: 'vlam', src: X.vlam, alt: '' }), h('span', { text: k.s === 'badge' ? X.badgeT(k.n) : k.s === 'game' ? tijdT(k.ms) + ' ' + k.n : woord(k).split(' · ')[0] })); }
  const icoonK = (k) => ({ game: IC.game, nummer: PLUS_IC.noot, ontwerp: IC.kwast, badge: IC.ster, streak: IC.vlam })[k.s] || IC.kaart;

  /* Een kaart kiezen. klaar({ v: wat naar de server gaat, t: hoe hij eruitziet }) */
  function kies(klaar) {
    const el = h('div', { class: 'fd-kk7' }, h('span', { class: 'fd-draai' })), v = P5.venster(_t('Wat wil je laten zien?'), 'fd-kv7', el), kop = v.kop.querySelector('h3'), pijl = h('button', { class: 'icon-btn', type: 'button', html: PLUS_IC.links, 'aria-label': _t('Terug'), hidden: true, onclick: () => begin() }); v.kop.prepend(pijl); let d = null, per = 'maand';
    const af = (w, t) => { v.dicht(); klaar({ v: w, t }); }, blad = (t, ...k) => { kop.textContent = t; pijl.hidden = false; el.replaceChildren(...k.filter(Boolean)); el.scrollTop = 0; }, rij = (ic, t, s, f, i2) => h('button', { class: 'fd-ml', type: 'button', disabled: !f, onclick: f || null }, i2 || h('i', { class: 'fd-pi', html: ic }), h('span', { class: 'item-text' }, h('b', { text: t }), s ? h('small', { text: s }) : null));
    function begin() {
      kop.textContent = _t('Wat wil je laten zien?'); pijl.hidden = true; el.replaceChildren(h('div', { class: 'fd-ld' }, rij(IC.game, _t('Een game'), d.games.length ? _t('Hoelang je hem speelde') : _t('Je hebt nog geen speeltijd in Infinitum.'), d.games.length && games), X.verhalen().muziek ? rij(PLUS_IC.noot, _t('Een nummer'), _t('Met hoe vaak je het luisterde'), () => P5.kiesMuziek(null, (m) => { if (m) af({ s: 'nummer', mz: m }, { s: 'nummer', mz: m }); })) : null,
        rij(IC.kwast, _t('Een Sparks-ontwerp'), d.ontwerpen.length ? _t('Iets wat je maakte of hebt') : _t('Je hebt er nog geen.'), d.ontwerpen.length && ontwerpen), rij(IC.ster, _t('Een badge'), d.badges.length ? _t('Een badge die je hebt') : _t('Je hebt er nog geen.'), d.badges.length && badges)));
    }
    function games() {
      const l = h('div', { class: 'fd-ld' }), seg = h('div', { class: 'seg', role: 'radiogroup' }), verf = () => { seg.replaceChildren(...[['maand', _t('Deze maand')], ['alles', _t('In totaal')]].map(([k, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(per === k), class: per === k ? 'active' : '', text: t, onclick: () => { per = k; verf(); } }))); const g = d.games.filter((x) => (per === 'maand' ? x.m : x.ms) >= 600000).sort((a, b) => (per === 'maand' ? b.m - a.m : b.ms - a.ms)); l.replaceChildren(...(g.length ? g.map((x) => { const ms = per === 'maand' ? x.m : x.ms; return rij('', x.n, tijdT(ms), () => af({ s: 'game', k: x.k, per }, { s: 'game', n: x.n, ms, per, mnd: per === 'maand' ? new Date().toLocaleDateString('sv-SE').slice(0, 7) : '' }), X.gameIc(x.n)); }) : [h('p', { class: 'hint', text: _t('Deze maand speelde je nog geen 10 minuten.') })])); };
      if (!d.games.some((x) => x.m >= 600000)) per = 'alles'; verf(); blad(_t('Welke game?'), seg, l);
    }
    const ontwerpen = () => blad(_t('Welk ontwerp?'), h('div', { class: 'fd-kog' }, d.ontwerpen.map((o) => h('button', { type: 'button', title: o.name, onclick: () => af({ s: 'ontwerp', id: o.id }, o) }, X.shopArt(o), h('b', { 'data-user-text': '', text: o.name }), h('small', { text: X.shopSoort(o.category) })))));
    const badges = () => blad(_t('Welke badge?'), h('div', { class: 'fd-ld' }, d.badges.map((b) => rij('', X.badgeT(b.n), b.d ? X.badgeT(b.d) : '', () => af({ s: 'badge', id: b.id }, { s: 'badge', ...b }), badgeI(b, 'kl')))));
    api('kaarten').then((r) => { d = r; if (v.el.isConnected) begin(); }, (e) => el.replaceChildren(h('p', { class: 'hint', text: fout(e) })));
  }

  /* ---------- Sparks voor de maker ---------- */
  const magGeef = (p) => kan() && !!st().geef && p.uid !== me() && p.uid !== ik() && !isP(p.uid) && !ikOp(p) && !p.mi && !p.hid;
  function geef(p) {
    const g = st().geef; let n = 0; const max = Math.min(g.nog, g.saldo), err = h('p', { class: 'err', role: 'alert' }), go = h('button', { class: 'glow', type: 'button', disabled: true, text: _t('Geven') }), rj = h('div', { class: 'fd-gf', role: 'radiogroup', 'aria-label': _t('Hoeveel Sparks?') }), verf = () => { rj.replaceChildren(...g.per.map((x) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(n === x), class: n === x ? 'aan' : '', disabled: x > max, onclick: () => { n = x; verf(); rj.children[g.per.indexOf(x)].focus(); } }, h('i', { html: IC.spark }), h('b', { text: String(x) })))); go.disabled = !n; go.textContent = n ? _t('{0} Sparks geven', n) : _t('Geven'); }; verf();
    const v = P5.venster(_t('Sparks voor {0}', nm(p.uid)), '', rj, h('p', { class: 'hint', text: max < g.per[0] ? (g.nog < g.per[0] ? _t('Je hebt vandaag al {0} Sparks gegeven. Morgen kan het weer.', g.dag - g.nog) : _t('Je hebt nu {0} Sparks. Dat is te weinig om te geven.', nr(g.saldo))) : _t('Je hebt er {0}. Vandaag kun je er nog {1} geven.', nr(g.saldo), nr(g.nog)) }), h('p', { class: 'hint', text: _t('{0} krijgt een melding. Anderen zien niet wat je geeft.', nm(p.uid)) }), err, go);
    go.onclick = async () => { go.disabled = true; err.textContent = ''; try { const r = await api('sparks', { id: p.id, n }); st().geef = r.geef; if (r.geef) X.saldo(r.geef.saldo); v.dicht(); toast(_t('{0} Sparks gegeven aan {1}.', n, nm(p.uid))); } catch (e) { err.textContent = fout(e); go.disabled = false; } };
  }
  const kreeg = (p) => (p.spk ? h('span', { class: 'fd-spk', title: _t('Alleen jij ziet dit') }, h('i', { html: IC.spark }), _t('{0} Sparks gekregen', nr(p.spk))) : null);

  /* ---------- Streakr terug ---------- */
  const vriend = (u) => X.accepted().some((f) => X.otherId(f) === u), magStreakr = (p) => kan() && !st().als && p.uid !== ik() && !isP(p.uid) && !p.hid && vriend(p.uid);
  const streakr = (p, anker) => { const plek = anker?.isConnected && !anker.closest('dialog') ? anker : null; if (!plek) { X.closeDialog(); C.dichtP(); } X.streakr(p.uid, plek, { bijPost: p.id }); };
  const streakrK = (p) => (magStreakr(p) ? h('button', { class: 'icon-btn fd-rst', type: 'button', html: IC.cam, title: _t('Reageren met een Streakr'), 'aria-label': _t('Reageren met een Streakr'), onclick: (e) => streakr(p, e.currentTarget) }) : null);

  const menu = (p) => (!kan() ? [] : [ikOp(p) ? { icon: I.x, label: _t('Haal mij van deze post'), run: () => eraf(p) } : null, magStreakr(p) ? { icon: IC.cam, label: _t('Reageren met een Streakr'), run: () => streakr(p) } : null, magGeef(p) ? { icon: IC.spark, label: _t('Sparks geven'), run: () => geef(p) } : null].filter(Boolean));

  /* ---------- de Feed-pagina van een server (in de serverinstellingen) ---------- */
  const sv = { sid: '', d: null, fout: '' };
  function srvBlad(s, D) {   // D = { concept, teken, balk(o), kijk } van het instellingenscherm
    const ui = h('div', { class: 'fd-srv' }); if (sv.sid !== s.id) Object.assign(sv, { sid: s.id, d: null, fout: '' });
    if (!sv.d) { ui.append(sv.fout ? h('p', { class: 'hint', text: sv.fout }) : h('span', { class: 'fd-draai' })); if (!sv.fout) api('pgvan', { srv: s.id, als: '' }).then((r) => { if (sv.sid === s.id) sv.d = r; }, (e) => { sv.fout = fout(e); }).then(() => { if (ui.isConnected) D.teken(); }); return ui; }
    const p = sv.d.pag, stuur = async (o) => { const r = await api('pgsrv', { srv: s.id, als: '', ...o }); C.neemP(r); C.tab(); sv.d = null; const q = await api('pgvan', { srv: s.id, als: '' }); sv.d = q; return r; };
    if (!p) { const go = h('button', { class: 'glow', type: 'button', text: _t('Feed-pagina maken') }), err = h('p', { class: 'err', role: 'alert' }); go.onclick = async () => { go.disabled = true; err.textContent = ''; try { await stuur({ naam: String(s.name || '').trim().slice(0, 24), foto: /^data:image\//.test(s.icon || '') && s.icon.length < 38000 ? s.icon : '', bio: '', rol: '' }); D.teken(); } catch (e) { err.textContent = fout(e); go.disabled = false; } }; ui.append(h('p', { class: 'sub', text: _t('Geef {0} een eigen pagina op de Feed. Mensen kunnen hem volgen, ook als ze niet in de server zitten.', s.name) }), h('p', { class: 'hint', text: _t('Hij krijgt de naam en het icoon van de server. Daarna pas je alles aan en kies je wie erop mag posten.') }), err, go); return ui; }
    const w = D.concept('feedpg', () => ({ naam: p.naam, bio: p.bio || '', foto: p.foto || '', rol: p.rol || '', toon: !!p.toon, ban: p.ban || '' })), a = h('span', { class: 'avatar', style: '--s:84px' }), verfF = () => X.paintBig(a, w.foto, p.id, w.naam || '?'); verfF();
    const n = h('input', { class: 'inp', maxlength: 24, value: w.naam, autocomplete: 'off', oninput: () => { w.naam = n.value; } }), b = h('textarea', { class: 'inp', rows: 3, maxlength: 200, placeholder: _t('Waar gaat jullie server over?'), oninput: () => { w.bio = b.value; } }); b.value = w.bio;
    const rollen = Object.entries(s.roles || {}).sort((x, y) => (y[1].pos || 0) - (x[1].pos || 0)), rol = h('select', { class: 'inp', onchange: () => { w.rol = rol.value; } }, [['', _t('Alleen wie de server beheert')], ...rollen.map(([k, r]) => [k, _t('Rol: {0}', r.name)]), ['everyone', _t('Iedereen in de server')]].map(([k, t]) => { const o = h('option', { value: k, text: t }); o.selected = k === w.rol; return o; })), cb = h('input', { type: 'checkbox', onchange: () => { w.toon = cb.checked; } }); cb.checked = w.toon;
    D.balk({ key: 'feedpg', save: async () => { try { await stuur({ naam: w.naam.trim(), bio: w.bio, foto: w.foto, rol: w.rol, toon: w.toon, ...(p.ban && !w.ban ? { banner: '' } : {}) }); const nb = await C.P5.banKlaar(p.id, w.ban); if (nb && sv.d?.pag) sv.d.pag.ban = nb; toast(_t('Opgeslagen.')); C.verfP(); return true; } catch (e) { toast(fout(e)); return false; } } });
    ui.append(C.P5.banVak(w, p.id, D.kijk) || '', h('div', { class: 'ss-ov' }, h('div', { class: 'ss-ov-ic' }, h('span', { class: 'ss-icon' }, a), h('div', { class: 'ss-row' }, h('button', { class: 'ghost sm', type: 'button', text: _t('Foto kiezen'), onclick: async () => { const f = await X.pickFile(); if (!f) return; const q = await X.openCropper(f, 160, 160, { round: true, maxLen: 38000 }); if (q) { w.foto = q; verfF(); D.kijk(); } } })), h('small', { class: 'hint', text: p.nv === 1 ? _t('1 volger') : _t('{0} volgers', nr(p.nv)) })),
      h('div', { class: 'ss-col' }, h('label', { class: 'ss-col' }, h('span', { class: 'set-lbl', text: _t('Naam') }), n), h('label', { class: 'ss-col' }, h('span', { class: 'set-lbl', text: _t('Bio') }), b))),
      h('label', { class: 'ss-col fd-srl' }, h('span', { class: 'set-lbl', text: _t('Wie mag hier posten?') }), rol, h('small', { class: 'hint', text: _t('Zij kiezen dit profiel op de Feed met Wisselen. Wie de server beheert, mag altijd.') })), h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Laat zien wie iets plaatst') }), h('small', { text: _t('De naam van de maker staat dan bij elke post.') })), cb, h('i')),
      h('div', { class: 'fd-srk' }, knop('ghost sm', _t('Pagina bekijken'), () => { X.closeDialog(); naar(p.id); }), knop('btn-no sm', _t('Pagina weghalen'), async () => { if (!await zeker(_t('De Feed-pagina van {0} weghalen? Alle posts, reacties en volgers ervan gaan voorgoed weg.', s.name), _t('Weghalen'))) return; api('pgwis', { id: p.id, als: '' }).then((r) => { C.neemP(r); sv.d = null; if (st().als === p.id) C.wissel('', true); C.vers(); D.leeg(); toast(_t('Pagina weggehaald.')); }, (e) => toast(fout(e))); })));
    return ui;
  }

  return { kan, neem, makers, ikOp, gezicht, namen, wieMaakte, balk, verzoeken, bekijk, mijlOpen, kaart, teken, tegel, woord, icoonK, kies, magGeef, geef, kreeg, streakrK, menu, srvBlad, namenZ, MEDE };
}
