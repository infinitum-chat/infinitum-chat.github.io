/* De hete eend en de eendenrace, live met een vriend (server: POST /api/eendspel, pb326). Je begint door /heteeend of /race te typen in een privéchat. Kan in elke taal, als jij en je vriend Eends ontdekt hebben (X.eends = mag dit hier nu).
   - hete eend: een tikkende eend die je heen en weer gooit. Bij wie hij ontploft, die verliest. Alleen als je vriend online is
   - race: kies allebei een eend; tikken laat hem harder zwemmen
   De server beslist wanneer de eend ontploft en wie er wint. js/eendpret.js laadt dit bestand als de server het kan. */
import { _t, _x } from './i18n.js?v=1.0.130';
import { zrect, zvw } from './zoom.js?v=1.2.21';
import { wek } from './sfx.js?v=2.4.4';
import { kwak, plons, ting, waai, dreun, piep, druppel } from './eendgeluid.js?v=1.0.1';
import { KUIKEN, SNAVEL, pad } from './eendteken.js?v=1.0.1';
import { hoogte } from './eend.js?v=1.0.117';

const PAD = '/api/eendspel', MIJN = 'infinitum-eendspel', RANG = { wacht: 0, bezig: 1, klaar: 2, weg: 2 }, ACTIEF = (r) => r.state === 'wacht' || r.state === 'bezig', stand = (r) => RANG[r.state] * 1e6 + (r.kind === 'heet' ? r.n || 0 : (r.ta || 0) + (r.tb || 0));
const BAAN = 100, STROOM = 4, SLAG = .9, TIKKEN = 9;   // race: moet gelijk zijn aan de server (lib/spel326.js)
const mijnId = (id) => { try { if (id !== undefined) sessionStorage.setItem(MIJN, id); return sessionStorage.getItem(MIJN); } catch { return ''; } };

/* de vier race-eenden: [id, naam, wat hij opheeft, toonhoogte van zijn kwak] */
const EENDEN = [['geel', 'Dobber', '', 1.15], ['bril', 'Spetter', '<path fill="none" stroke="#24356b" stroke-width="3.400" d="M-2-33c6-1 12-1 17 0"/><ellipse cx="19" cy="-31" rx="7.500" ry="6.500" fill="#9fe6ff" fill-opacity=".72" stroke="#24356b" stroke-width="2.600"/><path stroke="#fff" stroke-width="1.800" stroke-linecap="round" d="M15.500-33l3-2"/>', 1.4],
  ['muts', 'Plons', '<path fill="#ff5d8f" d="M-3.500-31C-4-41 4-46.500 12-46.500S28-41 27.500-33C18-37 7-36 -3.500-31z"/><path fill="none" stroke="#fff" stroke-width="2.200" d="M-2.500-36c9-5 20-6 29-2.500"/><circle cx="12" cy="-47" r="2.600" fill="#fff"/>', 1.7],
  ['kroon', 'Koning Kwak', '<path fill="#ffb81c" stroke="#a86400" stroke-width="1.400" stroke-linejoin="round" d="M1-42l-3-14 8 6 6-10 6 10 8-6-3 14c-7-2-15-2-22 0z"/><circle cx="12" cy="-47" r="2" fill="#e5364f"/><circle cx="4.500" cy="-46" r="1.400" fill="#4aa9e8"/><circle cx="19.500" cy="-46" r="1.400" fill="#4aa9e8"/>', .85]];
const wie = (id) => EENDEN.find((e) => e[0] === id) || EENDEN[0], zwemmer = (id) => `<svg viewBox="-40 -64 84 78" aria-hidden="true">${pad(KUIKEN)}<g class="dicht">${pad(SNAVEL.dicht)}</g><g class="open">${pad(SNAVEL.open)}</g>${wie(id)[2]}</svg>`;
const HEET = `<svg viewBox="-42 -76 90 90" aria-hidden="true"><path fill="none" stroke="#6b4a2a" stroke-width="3.200" stroke-linecap="round" d="M12-43c-1-9 3-14 9-15s8-4 8-8"/><g class="ht-lijf">${pad(KUIKEN)}<g class="dicht">${pad(SNAVEL.dicht)}</g><g class="open">${pad(SNAVEL.open)}</g></g><g class="ht-vonk" transform="translate(29 -67)"><path fill="#ff8a1c" d="M0-9l2.500 6L9-5 4.500 0 9 5 2.500 3.500 0 9-2.500 3.500-9 5l4.500-5L-9-5l6.500 2z"/><circle r="3.200" fill="#fff6c4"/></g></svg>`;

export function maakSpel(X) {
  const { h, S, toast } = X, lijsten = { a: [], b: [] }, stops = [], gehad = new Set(); let aan = false, nu = null, klok = 0, vraagKlok = 0, verschil = 0, beste = 1e9, begint = false;
  const ik = () => S.me?.uid, ander = (r) => (r.a === ik() ? r.b : r.a), server = () => Date.now() + verschil, stil = () => X.rustig(), snd = X.snd;
  const chip = (uid, n, cls = '') => h('span', { class: 'kw-van ' + cls }, X.gezicht(uid, n), h('span', { 'data-user-text': '', text: n }));
  async function api(action, o = {}) {
    const t = Date.now(), q = await X.api(PAD, { action, ...o }), duur = Date.now() - t; if (duur <= beste + 40) { beste = duur; verschil = q.nu - (t + duur / 2); } return q;   // het verschil met de klok van de server, uit het snelste antwoord
  }

  /* ---------- wat er speelt ---------- */
  function start() {
    if (aan || !S.me) return; aan = true; const wieIk = ik(); for (const k of ['a', 'b']) stops.push(X.spellen(k, (l) => { if (!aan || ik() !== wieIk) return; lijsten[k] = l; nieuw(); })); clearInterval(klok); klok = setInterval(() => { plaats(); nieuw(); }, 700); addEventListener('resize', plaats);
  }
  function nieuw() {
    for (const r of [...lijsten.a, ...lijsten.b]) {
      if (nu?.r?.id === r.id) { werk(r); continue; } if (!ACTIEF(r) || gehad.has(r.id) || begint || (nu && !nu.keuze) || X.nu() - r.at > 150000) continue;
      if (r.state === 'bezig' ? mijnId() !== r.id && !(r.kind === 'heet' && r.b === ik()) : r.a === ik()) continue; if (!X.mag() || !X.vrij()) continue;   // later nog een keer kijken
      gehad.add(r.id); open(r);
    }
  }
  async function open(r) {
    begint = true; const uid = ander(r); let q = null, naam = '';
    try { [q, naam] = await Promise.all([api(r.kind === 'heet' && r.state === 'wacht' && r.b === ik() ? 'pak' : 'kijk', { id: r.id }), X.naam(uid).catch(() => '')]); } catch { /* weg of geen internet */ } begint = false;
    if (!aan || !q || !ACTIEF(q.spel)) return; sluit(); toon(q, uid, naam || _t('Je vriend'));
  }
  function toon(q, uid, naam) { const r = q.spel; gehad.add(r.id); X.voor(); nu = { r, uid, naam }; nu.b = (r.kind === 'heet' ? heet : race)(nu); plaats(); nu.b.werk(r, null); straks(q.wacht); }
  function werk(r) { const n = nu, was = n?.r; if (!was || was.id !== r.id || !ACTIEF(was) || stand(r) <= stand(was)) return; n.r = r; if (r.state === 'weg') { weg(n, r); return; } n.b.werk(r, was); if (!ACTIEF(r)) { clearTimeout(vraagKlok); mijnId(''); } }
  function weg(n, r) {
    const ikBegon = r.a === ik(), t = r.waarom === 'geweigerd' ? (ikBegon ? _t('{0} doet nu niet mee.', n.naam) : '') : r.waarom === 'gestopt' ? (ikBegon ? '' : _t('{0} is gestopt.', n.naam)) : ikBegon ? (r.kind === 'heet' ? _t('{0} ving de eend niet op tijd.', n.naam) : _t('{0} reageerde niet.', n.naam)) : ''; sluit(); if (t) toast(t);
  }
  const straks = (ms) => { clearTimeout(vraagKlok); vraagKlok = setTimeout(kijk, ms); };
  async function kijk() {   // de server vragen hoe het staat; zo werkt het ook als er een live-update kwijtraakt
    const n = nu; if (!n?.r || !ACTIEF(n.r)) return; if (server() - n.r.at > 200000) { sluit(); return; }
    try { const q = await api('kijk', { id: n.r.id }); if (nu !== n) return; werk(q.spel); if (nu === n && ACTIEF(n.r)) straks(n.r.state === 'wacht' && n.r.kind === 'race' ? 5000 : q.wacht); } catch (e) { if (nu !== n) return; if (e?.status === 404) sluit(); else straks(1500); }
  }
  async function doe(action, o = {}) { const n = nu; if (!n?.r) return null; const q = await api(action, { id: n.r.id, ...o }); if (nu === n) { werk(q.spel); if (nu === n && ACTIEF(n.r)) straks(q.wacht); } return q; }
  async function begin(kind, uid, eend) {
    if (begint) return; begint = true; let q, naam = ''; try { [q, naam] = await Promise.all([api('start', { kind, to: uid, eend }), X.naam(uid).catch(() => '')]); } catch (e) { toast(_x(e?.message) || _t('Dat lukte niet.')); } begint = false;
    if (!q || !aan) return; mijnId(q.spel.id); sluit(); toon(q, uid, naam || _t('Je vriend'));
  }
  function plaats() {   // boven het typvak, in het midden van de chat
    if (!nu?.el) return; const c = document.querySelector('.composer'), r = c?.offsetParent ? zrect(c) : null, s = nu.el.style; s.bottom = Math.max(0, hoogte()) + 'px'; s.left = (r && r.width > 300 ? r.left : 0) + 'px'; s.right = (r && r.width > 300 ? Math.max(0, zvw() - r.right) : 0) + 'px';
  }
  function kader(n, cls, ...kind) { const el = h('div', { class: cls + (stil() ? ' stil' : ''), role: 'group', popover: 'manual', onmousedown: (e) => { if (!e.target.closest('button')) e.preventDefault(); } }, ...kind); n.el = el; document.body.append(el); try { el.showPopover?.(); } catch { /* gewoon eronder */ } return el; }
  function sluit() { const n = nu; nu = null; clearTimeout(vraagKlok); if (!n) return; n.b?.stop?.(); n.el?.classList.add('weg'); setTimeout(() => n.el?.remove(), stil() ? 0 : 260); }
  const nogEens = (n) => (X.eends() && X.kan(n.uid) ? h('button', { class: 'glow sm', type: 'button', text: _t('Nog een keer'), onclick: () => { wek(); const k = n.r.kind; if (k === 'heet' && !X.online(n.uid)) { toast(_t('Je vriend is nu niet online.')); return; } sluit(); if (k === 'heet') begin(k, n.uid); else keuze(n.uid); } }) : null);
  const kruis = (f) => h('button', { class: 'rc-x', type: 'button', 'aria-label': _t('Sluiten'), text: '×', onclick: f });

  /* ---------- de hete eend ---------- */
  function heet(n) {
    const kop = h('b', { class: 'ht-kop' }), tekst = h('span', { class: 'ht-tekst', 'aria-live': 'polite' }), eend = h('button', { class: 'ht-eend', type: 'button', html: `<span>${HEET}</span>` }), veld = h('div', { class: 'ht-veld' }, h('div', { class: 'ht-hij' }, chip(n.uid, n.naam)), eend, h('div', { class: 'ht-onder' }, kop, tekst)); kader(n, 'heet', veld);
    let kant = null, bezig = false, tikKlok = 0, eindKlok = 0, dood = false, vlucht = null; const op = (k) => (k ? 'translate(0, 0) scale(1)' : 'translate(0, var(--y)) scale(.56)');
    const hitte = () => (n.r.state === 'bezig' ? Math.max(0, Math.min(1, (server() - n.r.start) / 22000)) : 0);
    function naar(k, eerste) {   // k: ligt hij bij mij?
      if (kant === k) return; const van = kant; kant = k; eend.classList.toggle('mijn', k); vlucht?.cancel(); eend.style.transform = op(k); if (eerste || stil()) return; const z = k ? -1 : 1;
      vlucht = eend.animate([{ transform: op(van ?? !k) }, { transform: `translate(${46 * z}px, -108px) scale(.86) rotate(${210 * z}deg)`, offset: .5 }, { transform: op(k).replace(/$/, ` rotate(${360 * z}deg)`) }], { duration: 440, easing: 'cubic-bezier(.35, .1, .5, 1)' });
    }
    const zeg = (r) => { tekst.textContent = r.state === 'wacht' ? _t('Je gooit een hete eend naar {0}…', n.naam) : kant ? _t('Tik erop en gooi hem naar {0}!', n.naam) : _t('{0} heeft hem…', n.naam); eend.setAttribute('aria-label', kant ? _t('Gooi de eend') : _t('Hete eend')); };
    function tik() {   // hoe langer hij onderweg is, hoe sneller hij tikt. Wanneer hij knalt weet alleen de server
      if (dood) return; const w = hitte(); eend.style.setProperty('--w', w.toFixed(2)); snd(() => ting(0, 760 + w * 760, kant ? .16 : .08)); if (!stil()) eend.firstChild.animate([{ transform: 'scale(1)' }, { transform: `scale(${1.05 + w * .09}) rotate(${(Math.random() * 10 - 5) * (.4 + w)}deg)` }, { transform: 'scale(1)' }], { duration: 130 + (1 - w) * 130 }); tikKlok = setTimeout(tik, 640 - w * 490);
    }
    async function gooi() {
      if (bezig || dood || n.r.state !== 'bezig' || n.r.holder !== ik()) return; bezig = true; wek(); naar(false); zeg(n.r); snd(() => { waai(.36, 600, 2600, .3, .16); kwak({ v: .4, p: 1.5 + hitte() * .5, l: .14, schor: .2 }); }); try { navigator.vibrate?.(18); } catch { /* geen trilmotor */ }
      try { await doe('gooi'); } catch { /* hieronder ligt hij gewoon weer bij jou */ } bezig = false; if (nu === n && !dood && n.r.state === 'bezig') { naar(n.r.holder === ik()); zeg(n.r); }
    }
    eend.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); if (dood) sluit(); else gooi(); }); eend.addEventListener('click', (e) => { if (e.detail === 0) { if (dood) sluit(); else gooi(); } });
    function boem(r) {
      dood = true; clearTimeout(tikKlok); const bij = r.uit === ik(); naar(bij); vlucht?.cancel(); eend.classList.add('boem'); veld.classList.add('boem'); kop.textContent = _t('BOEM!'); tekst.textContent = bij ? _t('Hij ontplofte bij jou!') : _t('Hij ontplofte bij {0}!', n.naam); eend.setAttribute('aria-label', _t('Sluiten'));
      snd(() => { dreun(.75); waai(.5, 3000, 260, .1, .42); kwak({ v: .5, p: .72, l: .5, schor: .8, at: .5, buig: [[0, 1.1], [.4, .9], [1, .6]] }); for (let i = 0; i < 3; i++) piep(1.1 + i * .22); }); try { if (bij) navigator.vibrate?.([90, 40, 160]); } catch { /* geen trilmotor */ }
      if (!stil()) { const v = h('div', { class: 'ht-veren' + (bij ? '' : ' hoog'), 'aria-hidden': 'true', html: '<b></b>' + Array.from({ length: 28 }, (_, i) => `<i style="--x:${(Math.random() * 300 - 150).toFixed(0)}px;--y:${(-Math.random() * 170 - 10).toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(1.5 + Math.random() * 1.3).toFixed(2)}s;--k:${['#ffd23c', '#ffe888', '#f2b01e'][i % 3]}"></i>`).join('') }); veld.append(v); }
      const k = nogEens(n); veld.classList.toggle('met', !!k); if (k) veld.append(h('div', { class: 'ht-knop' }, k)); eindKlok = setTimeout(() => { if (nu === n) sluit(); }, k ? 6500 : 4300);
    }
    return { werk(r, was) { if (r.state === 'klaar') { boem(r); return; } const k = r.state === 'bezig' && r.holder === ik(); if (bezig && k && was?.holder === ik()) return; if (r.state === 'bezig' && !tikKlok) tik(); if (kant === null) naar(r.state === 'wacht' ? false : k, !k); else if (k !== kant) { naar(k); if (k) snd(() => { waai(.3, 2200, 500, .5, .1); kwak({ v: .32, p: 1.9, l: .1, at: .3 }); }); } zeg(r); }, stop() { dood = true; clearTimeout(tikKlok); clearTimeout(eindKlok); } };
  }

  /* ---------- de race ---------- */
  const rooster = (f) => h('div', { class: 'rc-kies' }, ...EENDEN.map(([id, naam, , p]) => h('button', { type: 'button', class: 'rc-optie', html: zwemmer(id), onclick: (e) => { wek(); snd(() => { kwak({ v: .4, p, l: .16 }); plons(.15, { v: .2, at: .12 }); }); for (const b of e.currentTarget.parentElement.children) b.disabled = true; e.currentTarget.classList.add('ja'); f(id); } }, h('small', { text: _t(naam) }))));
  async function keuze(uid) {   // jij begint: eerst je eend kiezen, dan pas gaat de uitnodiging weg
    if (nu && !nu.keuze || begint) { toast(_t('Je bent al bezig met een andere eend.')); return; } const naam = await X.naam(uid).catch(() => '') || _t('Je vriend'); if (!aan || nu && !nu.keuze) return; sluit(); X.voor(); const n = nu = { uid, naam, keuze: true };
    kader(n, 'race', h('div', { class: 'rc-kaart' }, kruis(() => sluit()), h('b', { class: 'rc-kop', text: _t('Eendenrace tegen {0}', naam) }), h('p', { class: 'rc-uitleg', text: _t('Kies je eend. Zodra {0} meedoet, begint de race.', naam) }), rooster((id) => begin('race', uid, id).then(() => { if (nu === n) sluit(); })))); plaats();
  }
  function race(n) {
    const kaart = h('div', { class: 'rc-kaart' }); kader(n, 'race', kaart); let raf = 0, tikken = 0, verstuurd = 0, laatst = 0, stuurt = false, uit = false, eindKlok = 0, B = null, tel = 9; const jij = n.r.a === ik() ? 'a' : 'b', hij = jij === 'a' ? 'b' : 'a';
    const uitnodiging = () => { snd(() => { kwak({ v: .45, p: 1.2, l: .2 }); kwak({ v: .45, p: 1.5, l: .24, at: .26 }); }); kaart.replaceChildren(kruis(() => nee()), h('b', { class: 'rc-kop', text: _t('{0} daagt je uit!', n.naam) }), h('p', { class: 'rc-uitleg', text: _t('Kies je eend en doe mee met de eendenrace.') }), rooster((id) => { mijnId(n.r.id); doe('mee', { eend: id }).catch((e) => { mijnId(''); toast(_x(e?.message) || _t('Dat lukte niet.')); if (nu === n) uitnodiging(); }); }), h('button', { class: 'ghost sm', type: 'button', text: _t('Nu niet'), onclick: () => nee() })); };
    const wachten = () => kaart.replaceChildren(kruis(() => nee()), h('b', { class: 'rc-kop', text: _t('Wachten op {0}…', n.naam) }), h('div', { class: 'rc-wacht', html: zwemmer(n.r.da) }), h('button', { class: 'ghost sm', type: 'button', text: _t('Stoppen'), onclick: () => nee() }));
    function nee() { const id = n.r.id; sluit(); api('nee', { id }).catch(() => {}); }
    function water() {
      const baan = (k) => { const mij = k === jij, eend = h('div', { class: 'rc-eend', html: `<span>${zwemmer(n.r['d' + k])}</span>` }); return { mij, eend, el: h('div', { class: 'rc-baan' + (mij ? ' mijn' : '') }, h('span', { class: 'rc-naam', 'data-user-text': mij ? null : '', text: mij ? _t('Jij') : n.naam }), eend), x: 0 }; };
      B = { [jij]: baan(jij), [hij]: baan(hij), kop: h('b', { class: 'rc-kop', text: _t('Tik zo snel als je kunt!') }), tel: h('b', { class: 'rc-tel', 'aria-live': 'assertive' }) }; B.w = h('div', { class: 'rc-water', role: 'button', tabindex: '0', 'aria-label': _t('Tik zo snel als je kunt!') }, B[hij].el, B[jij].el, h('i', { class: 'rc-finish', 'aria-hidden': 'true' }), B.tel);
      B.w.addEventListener('pointerdown', (e) => { if (!e.button) { e.preventDefault(); slag(); } }); B.w.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); slag(); } }); kaart.replaceChildren(kruis(() => sluit()), B.kop, B.w); if (!document.activeElement?.closest('input, textarea')) B.w.focus({ preventScroll: true });
    }
    const t = () => (server() - n.r.start) / 1000;
    function slag() {
      if (uit || n.r.state !== 'bezig') return; wek(); const s = t(); if (s < 0) return; if (tikken < Math.floor(TIKKEN * s) + 1) tikken++; const e = B[jij].eend;
      snd(() => { druppel(0, -.2); if (tikken % 6 === 0) kwak({ v: .2, p: wie(n.r['d' + jij])[3] * 1.2, l: .09, schor: .1 }); }); if (stil()) return; e.firstChild.animate([{ transform: 'none' }, { transform: 'translate(5px, -7px) rotate(-9deg)' }, { transform: 'none' }], { duration: 190 }); const d = h('i', { class: 'rc-spat' }); e.append(d); setTimeout(() => d.remove(), 420);
    }
    async function stuur() { if (stuurt) return; stuurt = true; laatst = Date.now(); verstuurd = tikken; try { await doe('tik', { n: tikken }); } catch { /* volgende keer opnieuw */ } stuurt = false; }
    function beeld() {
      if (uit) return; raf = requestAnimationFrame(beeld); const s = t(), klaar = n.r.state === 'klaar', over = Math.ceil(-s);
      if (over !== tel && over <= 3) { tel = over; if (over > 0) { B.tel.textContent = over; snd(() => ting(0, 880, .2)); } else if (over === 0) { B.tel.textContent = 'KWAK!'; snd(() => { kwak({ v: .6, p: .95, l: .3, schor: .4 }); plons(.5, { v: .4, at: .1 }); }); setTimeout(() => { B.tel.textContent = ''; }, 700); } if (!stil()) B.tel.animate([{ transform: 'translate(-50%, -50%) scale(2)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: .35 }, { transform: 'translate(-50%, -50%) scale(.9)', opacity: .9 }], 620); }
      const breed = B[jij].el.clientWidth - B[jij].eend.offsetWidth - 30, r = n.r;
      for (const k of [jij, hij]) {   // je eigen eend volgt meteen je tikken; die van de ander schuift door op de vaart die hij had
        const b = B[k]; let doel; if (klaar && r.uit === k) doel = BAAN; else if (klaar) doel = Math.min(b.x, BAAN - 6); else { const n2 = k === jij ? Math.max(tikken, r['t' + k]) : r['t' + k] + (b.vaart || 0) * Math.min(1.2, (Date.now() - (b.op || 0)) / 1000); doel = Math.min(BAAN - 1, STROOM * Math.max(0, s) + SLAG * n2); } if (doel > b.x) b.x += (doel - b.x) * (k === jij || klaar ? .22 : .1); b.eend.style.transform = `translateX(${(breed * b.x / BAAN + (klaar && r.uit === k ? 26 * b.x / BAAN : 0)).toFixed(1)}px)`;
      }
      if (!klaar && s > 0 && Date.now() - laatst > (STROOM * s + SLAG * tikken >= BAAN ? 220 : 420) && (tikken !== verstuurd || STROOM * s + SLAG * tikken >= BAAN)) stuur();
    }
    function einde(r) {
      const won = r.uit === ik(); B.kop.textContent = won ? _t('Jij hebt gewonnen!') : _t('{0} heeft gewonnen!', n.naam); B[r.uit === r.a ? 'a' : 'b'].el.classList.add('wint'); kaart.classList.add('klaar'); snd(() => { for (let i = 0; i < 5; i++) ting(i * .1, 1047 * 2 ** ([0, 4, 7, 12, 16][i] / 12), .16); kwak({ v: .5, p: wie(r['d' + (r.uit === r.a ? 'a' : 'b')])[3], l: .34, schor: .3, at: .35 }); for (let k = 0; k < 10; k++) waai(.05, 2600, 1500, .1, .1 + Math.random() * .06, .5 + k * .08, Math.random() - .5); });
      if (!stil()) B.w.append(h('div', { class: 'rc-confetti', 'aria-hidden': 'true', html: Array.from({ length: 24 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(0)}%;--k:${['#ffd23c', '#ff7fa8', '#4cd7ff', '#8fe388'][i % 4]};--d:${(Math.random() * .7).toFixed(2)}s;--r:${(Math.random() * 900 - 450).toFixed(0)}deg"></i>`).join('') }));
      const k = nogEens(n); if (k) kaart.append(k); eindKlok = setTimeout(() => { if (nu === n) sluit(); }, k ? 8000 : 5200);
    }
    return {
      werk(r, was) {
        if (r.state === 'wacht') { if (r.a === ik()) wachten(); else uitnodiging(); return; } if (r.state === 'bezig' && r.b === ik() && mijnId() !== r.id) { sluit(); return; }   // op een ander apparaat meegedaan
        if (!B) { tikken = verstuurd = r['t' + jij] || 0; water(); raf = requestAnimationFrame(beeld); } const b = B[hij], k = 't' + hij, nieuwe = r[k] - (was?.[k] || 0); if (nieuwe > 0 && b.op) b.vaart = Math.min(TIKKEN, nieuwe / Math.max(.2, (Date.now() - b.op) / 1000)); if (nieuwe > 0 || !b.op) b.op = Date.now(); if (r.state === 'klaar') einde(r);
      }, stop() { uit = true; cancelAnimationFrame(raf); clearTimeout(eindKlok); }
    };
  }

  /* ---------- typen in de chat ---------- */
  const opties = () => { const d = X.dm(); if (!aan || !d) return []; return [{ c: '/heteeend', icoon: HEET, tekst: _t('Gooi een hete eend naar {0}', d.name || ''), nee: X.online(d.uid) ? '' : _t('Kan alleen als {0} online is', d.name || ''), doe: (ta) => typ('/heteeend', S.chat, ta, true) }, { c: '/race', icoon: zwemmer('kroon'), tekst: _t('Daag {0} uit voor een eendenrace', d.name || ''), doe: (ta) => typ('/race', S.chat, ta, true) }]; };
  // true = dit was /heteeend of /race, dus niet als gewoon bericht versturen
  function typ(tekst, c, ta, lijst) {
    const m = String(tekst).trim().match(/^\/(hete ?eend|race)$/i); if (!m || !aan || !X.eends() || c?.type !== 'dm') return false; const uid = X.dm()?.uid; wek(); if (!X.kan(uid)) { toast(_t('Met deze vriend kan dit niet.')); return true; } const isRace = /race/i.test(m[1]);
    if (!isRace && !X.online(uid)) { toast(_t('Je vriend is nu niet online.')); return true; } if (nu && !nu.keuze || begint) { toast(_t('Je bent al bezig met een andere eend.')); return true; } X.leeg(c, ta, lijst ? ta.value.trim() : tekst); ta.dispatchEvent(new Event('input')); if (matchMedia('(pointer: coarse)').matches) ta.blur(); if (isRace) keuze(uid); else begin('heet', uid); return true;
  }
  function stop() { aan = false; stops.splice(0).forEach((f) => { try { f?.(); } catch { /* al weg */ } }); lijsten.a = []; lijsten.b = []; gehad.clear(); clearInterval(klok); removeEventListener('resize', plaats); sluit(); begint = false; }
  return { start, stop, opties, typ, bezig: () => !!nu, test: { nu: () => nu, begin, keuze } };
}
