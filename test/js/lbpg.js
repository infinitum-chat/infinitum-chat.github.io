import { _t } from './i18n.js?v=1.0.114';
/* =====  Sparks -> Leaderboard (v2.2.283)  =====
   Eén lijst: Sparks of quests, van iedereen (top 20) of van je vrienden. Twee weergaven, met een knop om te wisselen (onthouden op dit apparaat):
   'lijst' (standaard): rustige rijen, de eerste drie groter; 'stroken': elke rij is een strook in iemands eigen profielthema, zo lang als de stand.
   Vrienden en de pijltjes komen van de server vanaf pb334; op een oudere server staan ze er niet. */

const STIJL = 'infinitum-lb-stijl';
const IC = { stroken: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h11M4 18h6"/></svg>', lijst: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>' };
// zin met vette stukken: {0}, {1}, … worden <b>
const M = (i) => String.fromCharCode(0xE100 + i);
export const zin = (h, s, delen) => s.split(/([\uE100-\uE109])/).filter(Boolean).map(x => { const i = x.charCodeAt(0) - 0xE100; return i >= 0 && i < delen.length && x.length === 1 ? h('b', { text: delen[i] }) : x; });

export function createLeaderboard(D) {
  const { h, I, S, LB, PROF, nlNum, spaPb, lbLoad, avatar, openProfile, ptOf, artSet, gradFor } = D;
  const V = { k: 'sparks', wie: 'alle', stijl: 'lijst' };
  try { if (localStorage.getItem(STIJL) === 'stroken') V.stijl = 'stroken'; } catch { /* geen opslag */ }
  let box = null, dicht = false;
  const eenheid = (n) => V.k === 'sparks' ? nlNum(n) + ' Sparks' : nlNum(n) + (n === 1 ? ' quest' : ' quests');
  const naam = (x) => PROF[x.uid]?.username || x.name || _t('Onbekend');
  const nu = () => { const d = LB.data, vr = V.wie === 'vr' && d.friends; return (vr ? d.friends : d)[V.k] || []; };

  function jij(l) {
    const d = LB.data, me = S.me?.uid, ik = l.find(x => x.uid === me), my = ik || d.me?.[V.k] || { value: 0, rank: null }, p = (s, ...x) => h('p', { class: 'lx-jij' }, ...zin(h, s, x));
    if (!my.value) return p(V.k === 'sparks' ? _t('Je hebt nog geen Sparks. Doe een quest en je staat erbij.') : _t('Je hebt nog geen quest voltooid. Doe er een en je staat erbij.'));
    if (!ik) { const u = l[l.length - 1]; return u ? p(_t('Nog {0} en je komt in de top {1}.', M(0), M(1)), eenheid(Math.max(1, u.value - my.value + 1)), String(d.top || 20)) : null; }
    const op = [...l].reverse().find(x => x.value > ik.value);
    if (op) return p(_t('Jij staat op plek {0}. Nog {1} en je haalt {2} in.', M(0), M(1), M(2)), String(ik.rank), eenheid(op.value - ik.value + 1), naam(op));
    return p(l.some(x => x.uid !== me && x.value === ik.value) ? _t('Je deelt de eerste plek.') : _t('Jij staat bovenaan.'));
  }
  function pijl(x) {
    const d = Number.isFinite(x.move) ? x.move : 0, n = Math.abs(d), t = !d ? '' : d > 0 ? (n === 1 ? _t('1 plek omhoog') : _t('{0} plekken omhoog', n)) : (n === 1 ? _t('1 plek omlaag') : _t('{0} plekken omlaag', n));
    return h('span', { class: 'lx-d' + (d > 0 ? ' op' : d < 0 ? ' neer' : ''), title: t || null }, d ? h('i', { 'aria-hidden': 'true' }) : null, d ? h('span', { 'aria-hidden': 'true', text: String(n) }) : null, d ? h('span', { class: 'lx-sr', text: t }) : null);
  }
  function kleed(el, uid) {   // de strook in iemands profielthema; zonder thema de eigen kleur van die gebruiker
    const t = PROF[uid] ? ptOf(PROF[uid]) : null;
    el.style.background = t ? t.bg : gradFor(uid); artSet(el, 'pt', t?.art || null);
  }
  function rij(x, i, max) {
    const mij = x.uid === S.me?.uid, n = naam(x), strook = V.stijl === 'stroken', groot = i < 3 ? ' t' + (i + 1) : '';
    const wie = h('span', { class: 'lx-n' }, h('b', { text: n }), mij ? h('small', { text: _t('jij') }) : null), val = h('span', { class: 'lx-v' }, h('b', { text: nlNum(x.value) }), V.k === 'sparks' ? h('i', { text: '✦', 'aria-label': 'Sparks' }) : null);
    const foto = h('span', { class: 'lx-f' }, avatar(x.uid, n, 40, true)), plek = h('span', { class: 'lx-p', text: String(x.rank) });
    const el = h('button', { class: 'lx-r' + groot + (mij ? ' mij' : ''), type: 'button', title: n + ': ' + eenheid(x.value), onclick: () => openProfile(x.uid) });
    if (!strook) { el.append(plek, foto, wie, pijl(x), val); return el; }
    const s = h('span', { class: 'lx-strook', 'data-lxs': x.uid }); s.style.setProperty('--len', (max ? x.value / max : 0).toFixed(4)); kleed(s, x.uid);
    el.append(plek, h('span', { class: 'lx-baan' }, s, foto, h('span', { class: 'lx-t' }, wie, val)), pijl(x)); return el;
  }
  const kies = (label, opts, key) => h('div', { class: 'lx-kies', role: 'group', 'aria-label': label }, ...opts.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(V[key] === v), 'data-kies': v, text: t, onclick: () => { if (V[key] === v) return; V[key] = v; teken(true); box.querySelector(`[data-kies="${v}"]`)?.focus({ preventScroll: true }); } })));
  function wissel() {
    const naar = V.stijl === 'lijst' ? 'stroken' : 'lijst', t = naar === 'stroken' ? _t('Als stroken') : _t('Als lijst');
    return h('button', { class: 'lx-wissel', type: 'button', title: t, 'aria-label': t, onclick: () => { V.stijl = naar; try { localStorage.setItem(STIJL, naar); } catch { /* geen opslag */ } teken(true); box.querySelector('.lx-wissel')?.focus({ preventScroll: true }); } }, h('span', { html: IC[naar] }), h('span', { class: 'lx-wt', text: t }));
  }
  function teken(beweeg) {
    if (!box) return;
    const d = LB.data, kop = h('div', { class: 'lx-kop' }, h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') }), h('h2', { text: _t('Leaderboard') }));
    if (!spaPb()) return box.replaceChildren(kop, h('p', { class: 'hint', text: _t('Het leaderboard werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.') }));
    if (!d) return box.replaceChildren(kop, h('p', { class: 'hint', text: LB.err || _t('Leaderboard laden…') }));
    if (!d.friends) V.wie = 'alle';
    kop.append(...[kies(_t('Waarvan'), [['sparks', 'Sparks'], ['quests', 'Quests']], 'k'), d.friends ? kies(_t('Van wie'), [['alle', _t('Iedereen')], ['vr', _t('Vrienden')]], 'wie') : null, wissel()].filter(Boolean));
    const l = nu(), max = l[0]?.value || 0, alleen = V.wie === 'vr' && l.length < 2, tel = l.filter(x => x.value > 0 || V.wie === 'vr');
    box.className = 'lx lx-' + V.stijl + (beweeg ? ' beweeg' : '');
    box.replaceChildren(...[kop, jij(l), tel.length ? h('div', { class: 'lx-l' }, ...tel.map((x, i) => rij(x, i, max))) : h('p', { class: 'hint', text: V.k === 'sparks' ? _t('Nog niemand heeft Sparks.') : _t('Nog niemand heeft een quest voltooid.') }),
      alleen ? h('p', { class: 'hint', text: _t('Hier komen je vrienden te staan zodra ze meedoen.') }) : null,
      d.since ? h('p', { class: 'hint lx-voet', text: _t('De pijltjes vergelijken met {0}.', new Date(d.since).toLocaleDateString(document.documentElement.lang || 'nl', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })) }) : null].filter(Boolean));
  }
  function build() {
    const b = box = h('div', { class: 'lx' }); teken(true);
    lbLoad()?.then(() => { if (b === box && b.isConnected) teken(!dicht); dicht = !!LB.data; });
    return b;
  }
  // iemands profiel is binnen: alleen naam en strook bijwerken
  function profiel(uid) {
    if (!box?.isConnected || !LB.data) return;
    box.querySelectorAll('[data-lxs]').forEach(e => { if (e.dataset.lxs === uid) kleed(e, uid); });
  }
  return { build, profiel };
}
