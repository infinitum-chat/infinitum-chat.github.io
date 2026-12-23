/* Een ei verstoppen in een privéchat (server: POST /api/ei, pb325). Alleen als de app op Eends staat: reageer op een oud bericht en typ /ei met een geheime tekst.
   Je vriend ziet in de chat alleen dat er ergens een ei ligt en moet terugscrollen. De tekst komt pas bij het openen van de server; tot dan weet de app hem niet.
   Typ je / dan verschijnt er een lijstje met wat er kan. js/eendpret.js laadt dit bestand als de server het kan. */
import { _t, _x } from './i18n.js?v=1.0.11';
import { zrect } from './zoom.js?v=1.2.19';
import { wek } from './sfx.js?v=2.4.4';
import { krak, piep, ting, plons, kwak } from './eendgeluid.js?v=1.0.1';
import { kuikenSvg } from './eendteken.js?v=1.0.1';

const MAX = 200, GEZIEN = 'infinitum-ei', VORM = 'M20 2C31 2 38 19 38 31c0 11-7 18-18 18S2 42 2 31C2 19 9 2 20 2z', KLEUR = [['#ffe3ea', '#ff7fa8'], ['#dff3ff', '#4aa9e8'], ['#e6f8dc', '#6cbf4b'], ['#fff1c9', '#eda51c'], ['#ece3ff', '#8f6ee8']];
const get = () => { try { return +localStorage.getItem(GEZIEN) || 0; } catch { return 0; } }, put = (n) => { try { localStorage.setItem(GEZIEN, String(n)); } catch { /* privé */ } };
const verf = (id) => KLEUR[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % KLEUR.length];
export function eiSvg(id, cls = '') { const [a, b] = verf(id); return `<svg class="${cls}" viewBox="0 0 40 51" aria-hidden="true"><path fill="${a}" d="${VORM}"/><g fill="${b}"><circle cx="13" cy="17" r="3"/><circle cx="26" cy="13" r="2.300"/><circle cx="21" cy="25" r="3.200"/><circle cx="10" cy="33" r="2.600"/><circle cx="31" cy="30" r="2.800"/><circle cx="21" cy="41" r="2.500"/></g><path fill="none" stroke="rgba(40, 25, 60, .35)" stroke-width="1.600" d="${VORM}"/><path fill="#fff" opacity=".75" d="M11 9c-3 4-4 8-4 11 2-5 4-8 7-10 1-2-1-3-3-1z"/><path class="ei-krak" fill="none" stroke="#5b4326" stroke-width="2" stroke-linejoin="round" d="M2 27l7-5 6 7 6-8 6 7 6-6 5 5" pathLength="1"/></svg>`; }
const dop = (id) => { const [a, b] = verf(id); return `<svg class="ei-dop" viewBox="0 0 40 51" aria-hidden="true"><path fill="${a}" stroke="rgba(40, 25, 60, .35)" stroke-width="1.600" d="M2 27l7-5 6 7 6-8 6 7 6-6 5 5c0 14-7 22-18 22S2 41 2 27z"/><g fill="${b}"><circle cx="10" cy="35" r="2.600"/><circle cx="30" cy="34" r="2.800"/><circle cx="21" cy="42" r="2.500"/></g></svg>`; };

export function maakEi(X) {
  const { h, S, toast } = X, lijsten = { toUid: null, fromUid: null }, stops = []; let eieren = new Map(), aan = false, kent = null, bezig = false, kraakt = false, oog = null; const gewiebeld = new Set();
  const naam = (uid) => X.naam(uid).catch(() => '').then((n) => n || _t('Je vriend'));

  function start() {
    if (aan || !S.me) return; aan = true; const ik = S.me.uid;
    for (const k of ['toUid', 'fromUid']) stops.push(X.eieren(k, (l) => { if (!aan || S.me?.uid !== ik) return; lijsten[k] = l; nieuw(); }));
  }
  function nieuw() {
    if (!lijsten.toUid || !lijsten.fromUid) return; const was = kent; eieren = new Map([...lijsten.toUid, ...lijsten.fromUid].map((e) => [e.id, e])); kent = new Map([...eieren].map(([id, e]) => [id, !!e.found]));
    // een nieuw ei voor jou (ook als het kwam terwijl je weg was), en een ei van jou dat net gevonden is
    const ik = S.me.uid, sinds = get(), voor = [...eieren.values()].filter((e) => e.toUid === ik && !e.found && e.at > sinds); if (voor.length) { put(Math.max(...voor.map((e) => e.at))); if (X.mag()) naam(voor[0].fromUid).then((n) => { if (!aan) return; toast(_t('{0} heeft een ei voor je verstopt in jullie chat!', n)); X.snd(() => { piep(); }); }); }
    if (was && X.mag()) for (const e of eieren.values()) if (e.fromUid === ik && e.found && was.get(e.id) === false) naam(e.toUid).then((n) => { if (!aan) return; toast(_t('{0} heeft je ei gevonden!', n)); X.snd(() => { piep(); ting(.2, 2349, .12); }); });
    const L = document.querySelector('#msgList'); if (L && !kraakt) { const onder = L.scrollHeight - L.scrollTop - L.clientHeight < 60; teken(L); if (onder) L.scrollTop = L.scrollHeight; }
  }

  /* ---------- in de chat ---------- */
  function teken(L) {
    if (!L) return; for (const e of L.querySelectorAll('.ei-rij, .ei-plek')) e.remove(); oog?.disconnect(); const c = S.chat; if (!aan || c?.type !== 'dm' || !X.mag()) return;
    const ik = S.me.uid, d = X.dm(), l = [...eieren.values()].filter((e) => e.chat === c.id).sort((a, b) => a.at - b.at); if (!l.length) return;
    const ms = [...L.querySelectorAll('.msg[data-ts]')]; oog = new IntersectionObserver((q) => { for (const x of q) if (x.isIntersecting && x.intersectionRatio > .9) wiebel(x.target); }, { root: L, threshold: [.95] });
    for (const e of l) {
      const mijn = e.fromUid === ik, n = d?.name || '', na = ms.filter((m) => +m.dataset.ts <= e.at).at(-1);
      if (na || !c.hasMore) { const r = h('div', { class: 'ei-rij' + (e.found ? ' al' : ''), 'data-ei': e.id }, h('span', { html: e.found ? dop(e.id) : eiSvg(e.id) }), h('span', { text: mijn ? (e.found ? _t('{0} heeft je ei gevonden!', n) : _t('Je hebt een ei verstopt. {0} moet het nog vinden.', n)) : e.found ? _t('Je hebt het ei van {0} gevonden!', n) : _t('{0} heeft ergens in deze chat een ei verstopt. Scrol terug en zoek het!', n) })); if (na) na.after(r); else L.prepend(r); }
      const w = L.querySelector(`.msg[data-mid="${CSS.escape(e.msg)}"] .bwrap`); if (!w) continue;
      const b = h('button', { class: 'ei-plek' + (e.found ? ' open' : '') + (mijn ? ' mijn' : ''), type: 'button', 'data-ei': e.id, 'aria-label': _t('Ei'), html: e.found ? kuikenSvg(false, 'ei-kuik') + dop(e.id) : eiSvg(e.id), onclick: (ev) => { ev.stopPropagation(); tik(e, b); } }); w.append(b); if (!e.found && !mijn) oog.observe(b);
    }
  }
  function wiebel(b) { const id = b.dataset.ei; if (gewiebeld.has(id)) return; gewiebeld.add(id); if (!X.rustig()) b.animate([0, -14, 12, -9, 6, 0].map((x) => ({ transform: `rotate(${x}deg)` })), { duration: 700, delay: 250 }); X.snd(() => { krak(.3, 2); piep(.75); }); }
  async function tik(e, b) {
    wek(); if (bezig) return; bezig = true; const mijn = e.fromUid === S.me.uid, breekt = !mijn && !e.found, t0 = Date.now();
    if (breekt) { kraakt = true; b.classList.add('barst'); X.snd(() => { krak(0, 4); krak(.35, 6); krak(.7, 9); }); }
    try { const r = await X.api('/api/ei', { action: 'open', id: e.id }); if (breekt) await new Promise((a) => setTimeout(a, Math.max(0, (X.rustig() ? 300 : 950) - (Date.now() - t0)))); toon(e, String(r?.text || ''), mijn); if (breekt) { kraakt = false; (eieren.get(e.id) || e).found = true; X.snd(() => { piep(); ting(.15, 1568, .12); ting(.27, 2093, .12); ting(.39, 2637, .14); }); teken(document.querySelector('#msgList')); } }
    catch (x) { b.classList.remove('barst'); kraakt = false; toast(_x(x?.message) || _t('Dat lukte niet.')); } bezig = false;
  }
  async function toon(e, tekst, mijn) {
    const n = await naam(mijn ? e.toUid : e.fromUid); if (!aan) return;
    X.open(h('div', { class: 'ei-kaart' }, h('div', { class: 'ek-nest', 'aria-hidden': 'true', html: `<span>${kuikenSvg(true)}</span>` + dop(e.id) }), h('h3', { text: mijn ? _t('Jouw ei') : _t('Een geheim van {0}', n) }), h('p', { class: 'ek-tekst', 'data-user-text': '', text: tekst }), mijn ? h('p', { class: 'sub', text: e.found ? _t('{0} heeft je ei gevonden!', n) : _t('{0} heeft dit ei nog niet gevonden.', n) }) : null,
      h('div', { class: 'dlg-actions' }, mijn && !e.found ? h('button', { class: 'ghost', type: 'button', text: _t('Weghalen'), onclick: async () => { try { await X.api('/api/ei', { action: 'remove', id: e.id }); X.sluit(); } catch (x) { toast(_x(x?.message) || _t('Dat lukte niet.')); } } }) : null, h('button', { class: 'glow', type: 'button', text: _t('Sluiten'), onclick: () => X.sluit() }))));
  }

  /* ---------- /ei typen ---------- */
  const pop = () => document.querySelector('#mnPop'), kan = () => aan && X.eends() && S.chat?.type === 'dm' && !S.chat.editing && X.kan(X.dm()?.uid);
  function lijst(ta) {
    const p = pop(); if (!p || S.chat?.type !== 'dm') return; const v = ta.value, kies = /^\/[a-z]{0,2}$/i.test(v) && '/ei'.startsWith(v.toLowerCase()), tip = /^\/ei\s/i.test(v); if (!kan() || !(kies || tip)) { p.hidden = true; delete p.dataset.ei; return; }
    p.dataset.ei = kies ? 'kies' : 'tip'; p.replaceChildren(kies ? h('button', { type: 'button', class: 'mn-opt on ei-opt', onmousedown: (e) => { e.preventDefault(); pak(ta); } }, h('span', { html: eiSvg('lijst') + '<b>/ei</b>' }), h('small', { text: _t('Verstop een ei bij een oud bericht') }))
      : h('p', { class: 'ei-tip' }, h('span', { html: eiSvg('lijst') }), h('span', { text: S.chat.replyTo ? _t('Typ je geheime tekst en verstuur hem. {0} ziet alleen dat er ergens een ei ligt.', X.dm()?.name || '') : _t('Reageer eerst op een oud bericht. Daar verstop je het ei.') }))); p.hidden = false;
    const b = document.querySelector('#cbar'); p.style.marginBottom = b && !b.hidden ? zrect(b).height + 8 + 'px' : '';   // boven het balkje met het bericht waar je op reageert
  }
  function pak(ta) { ta.value = '/ei '; ta.focus({ preventScroll: true }); ta.setSelectionRange(4, 4); ta.dispatchEvent(new Event('input')); }
  function toets(e, ta) { const p = pop(); if (!p || p.hidden || !p.dataset.ei) return false; if (e.key === 'Escape') { p.hidden = true; e.preventDefault(); return true; } if (p.dataset.ei === 'kies' && (e.key === 'Enter' || e.key === 'Tab') && !e.isComposing) { e.preventDefault(); pak(ta); return true; } return false; }
  // true = dit was /ei, dus niet als gewoon bericht versturen (ook niet als het nu niet kan: de tekst is geheim)
  function typ(tekst, c, ta) {
    const m = String(tekst).match(/^\/ei(?:\s+([\s\S]*))?$/i); if (!m || !X.eends() || c?.type !== 'dm') return false; const t = (m[1] || '').trim(), fout = (s) => { toast(s); return true; };
    if (!kan()) return fout(_t('Bij deze vriend kun je geen ei verstoppen.')); if (!c.replyTo) return fout(_t('Reageer eerst op een oud bericht. Daar verstop je het ei.')); if (!t) return fout(_t('Typ een geheime tekst achter /ei.')); if (t.length > MAX) return fout(_t('Je geheime tekst mag hooguit 200 tekens lang zijn.')); if (bezig) return true; bezig = true; wek();
    X.api('/api/ei', { action: 'hide', msg: c.replyTo.id, text: t }).then(() => { X.leeg(c, ta, tekst); X.snd(() => { kwak({ v: .3, p: 1.5, l: .13 }); plons(.1, { v: .2, at: .2 }); }); toast(_t('Je ei is verstopt!')); }).catch((e) => toast(_x(e?.message) || _t('Dat lukte niet.'))).finally(() => { bezig = false; }); return true;
  }
  function stop() { aan = false; stops.splice(0).forEach((f) => { try { f?.(); } catch { /* al weg */ } }); lijsten.toUid = lijsten.fromUid = null; eieren = new Map(); kent = null; teken(document.querySelector('#msgList')); }
  return { start, stop, teken, lijst, toets, typ };
}
