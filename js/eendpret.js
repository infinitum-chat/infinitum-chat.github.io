/* Eendenpret, alleen voor wie Eends ontdekt heeft (de app laadt dit bestand pas dan):
   - kwak sturen: de eendknop in een privéchat, alleen als de app op Eends staat. Bij de ander springt een eend in beeld, in elke taal (POST /api/kwak, pb320).
     Kwaakt je vriend binnen tien seconden terug, dan zingt bij jullie allebei het kwakkoor (js/eendkoor.js, pb325)
   - een ei verstoppen: /ei typen als reactie op een oud bericht (js/eendei.js, pb325)
   - de hete eend en de race: /heteeend en /race typen (js/eendspel.js, pb326). Typ je / dan komt er een lijstje met alle drie (js/eendtyp.js). Die drie kunnen in elke taal (pb327)
   - langskomen: om de tien minuten ongeveer duikt er één eend op, nooit meer tegelijk en niet als je typt. Meestal het zwemmende eendje (js/eend.js), soms de dief, de moedereend of Agent Eend (js/eendlangs.js) of de ninja, en heel zelden de gouden eend (js/eendninja.js).
     Agent Eend wacht op zijn beurt tot je veel te hard scrolt
   - de dief: pikt een berichtje en brengt het netjes terug. Alleen op jouw scherm; het bericht zelf verandert niet
   - verstopte eendjes: tien per ronde, te vinden zolang de app op Eends staat. Alle tien gevonden: het eendenfeest (js/eendfeest.js)
   Staat de app niet op Eends, dan kun je wel terugkwaken als een vriend naar jou kwaakt (pb338), en kun je de eerste twee uitzetten met 'Extra dingen' (js/langui.js). Tijdens een gesprek gaat alles gewoon door. */
import { _t, _x, lang } from './i18n.js?v=1.0.127';
import { zrect, zvw, zvh, ZM } from './zoom.js?v=1.2.21';
import { wek } from './sfx.js?v=2.4.4';
import { kwak, plons, piep, ting, waai, dreun, druppel } from './eendgeluid.js?v=1.0.1';
import { kuikenSvg } from './eendteken.js?v=1.0.1';
import { maakTyp } from './eendtyp.js?v=1.0.3';
import { toetsenbordWeg } from './taalshow.js?v=1.0.5';

/* wie er langskomt: [naam, hoe vaak] */
const WIE = [['zwem', 60], ['dief', 10], ['moeder', 10], ['agent', 9], ['ninja', 10], ['goud', 1]], ANDER = '.zwem-eend, .dief-baan, .moeder, .agent, .ninja-baan, .goud-eend, .goud-lucht, .post-eend, .kwak-in, .koor, .heet, .race';
const EXTRA = 'infinitum-extra', JACHT = 'infinitum-eendjes', DIEF = 'infinitum-dief', MAX = 3, TIEN = 10, TOON = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* privé */ } };
const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.perf === '1', eends = () => lang() === 'eend', mag = () => eends() || get(EXTRA) !== '0', slaap = (ms) => new Promise((a) => setTimeout(a, ms));
const raak = (x, y) => document.elementsFromPoint(x * ZM.z, y * ZM.z).find((e) => !e.closest('.eendje, .dief-baan'));

/* waar een eendje kan zitten: [id, deel van de app, waarachter, plek langs de rand (0-1), kant]. Alleen plekken die iedereen kan bereiken.
   De id's staan in je account (userLang.hunt), dus hergebruik een oude id niet voor een andere plek. */
const PLEK = [
  ['c1', 'chat', '#main .composer .box, #main > .empty h2', .8, 'op'], ['c2', 'chat', '#chatHead, #main > .empty h2', .52, 'neer'], ['d1', 'dms', '.me', .84, 'neer', (t) => t === 'dms'], ['x1', 'overal', '#inboxBtn', .5, 'neer'], ['v1', 'servers', '.srv-add-in', .5, 'op'], ['n1', 'inbox', '#ntBar button', .85, 'op'],
  ['f1', 'friends', '.frp-add', .9, 'op'], ['f2', 'friends', '#frNow', .16, 'op'], ['f3', 'friends', '#frTabs', .7, 'op'], ['f4', 'friends', '#friendList :is(.frp-list, .frp-none)', .6, 'neer'],
  ['s1', 'streakr', '#stkStats', .7, 'op'], ['s2', 'streakr', '#stkTools .glow', .5, 'neer'], ['s3', 'streakr', '#stkList', .45, 'neer'], ['s4', 'streakr', '#stkMine', .92, 'op'],
  ['i0', 'settings', '.set-search', .82, 'neer'], ...[['weergave', .9, 'neer'], ['profielen', .8, 'op'], ['muziek', .12, 'neer'], ['account', .6, 'op'], ['apparaten', .9, 'op'], ['privacy', .3, 'op'], ['meldingen', .85, 'neer'], ['spraak', .5, 'op'], ['juridisch', .88, 'op'], ['credits', .4, 'neer']].map(([n, f, k], i) => ['i' + (i + 1), 'settings', '#set-' + n, f, k])
];
/* vangnet: ben je zo lang (seconden) op de goede pagina en kan het eendje daar niet zitten (iets ziet er bij jou anders uit), dan komt het hier zitten. Zo blijft niemand op 9 van de 10 steken */
const LANG = 120, NOOD = ['#tabs', '#main .composer .box', '#chatHead', '.me'];
const HOOGSTENS = { chat: 1, friends: 2, streakr: 2, settings: 3 };
export function ronde(r) {   // de tien van deze ronde: voor iedereen in ronde r dezelfde, elke ronde anders
  let z = r * 7919 + 13; const kans = () => { z = (z * 1103515245 + 12345) % 2147483648; return z / 2147483648; }, l = PLEK.map((p) => [kans(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), n = {}, uitv = [];
  for (const p of l) if (uitv.length < TIEN && (n[p[1]] = (n[p[1]] || 0) + 1) <= (HOOGSTENS[p[1]] || 1)) uitv.push(p);
  return uitv.sort((a, b) => PLEK.indexOf(a) - PLEK.indexOf(b));
}

const ICOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 13.500c0 3.900 3.100 6 7.700 6 5 0 8-2.500 8-6.200 0-1.700-.7-2.900-1.700-3.700a4.300 4.300 0 1 0-7-1.200c.3 1.500-.6 2.600-2.200 2.900-1.900.3-3.500-.3-4.500-1.600-.5 1-.4 2.400-.3 3.800z"/><path d="M18.300 6.200c1.300-.2 2.300.1 3 .8-.7.9-1.800 1.300-3.200 1.200M7.500 14.200c1.700 1.600 4 1.700 5.600.2"/></svg>';
const POOT = '<svg class="df-poten" viewBox="0 0 40 16" aria-hidden="true"><g fill="none" stroke="#e8761b" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"><path class="l" d="M12 0v10M6 13h12l-6-4z"/><path class="r" d="M27 0v10M21 13h12l-6-4z"/></g></svg>';

export function maakPret(X) {
  const { h, S, toast } = X; let links = null, overal = false, terug = false, haalt = 0, stopLuister = null, gezien = new Set(), rij = [], toont = false, klok = 0, diefKlok = 0, dief = null, feestje = false, jacht = lees(), aan = false;
  const snd = (f) => { if (X.geluid()) f(); }, bezig = () => document.hidden || feestje || !!document.querySelector('.taal-storm, .ei-dlg');

  /* ---------- kwak sturen en ontvangen ---------- */
  async function haal(nu) {
    if (!S.me || (!nu && Date.now() - haalt < 120000)) return; haalt = Date.now(); const ik = S.me.uid;
    try { const r = await X.api('/api/kwak', { action: 'list' }); if (S.me?.uid !== ik || !aan) return; links = r?.friends || {}; overal = !!r?.overal; terug = !!r?.terug; knoppen(); luister(); if (r?.ei) eieren(); if (r?.spel) spelletjes(); } catch { links = null; knoppen(); }   // nog geen pb320: geen knop
  }
  function knoppen() {
    for (const el of document.querySelectorAll('.kwak-plek')) {
      const uid = el.dataset.uid, n = links?.[uid], kan = eends() && n !== undefined; el.hidden = !kan; if (!kan) { el.replaceChildren(); continue; }
      let b = el.firstElementChild; if (!b) { b = h('button', { class: 'icon-btn kwak-knop', type: 'button', html: ICOON + '<i class="kk-stip"><i></i><i></i><i></i></i>', onclick: () => stuur(uid, b) }); el.append(b); }
      b.dataset.n = n; b.classList.toggle('op', !n); const t = _t('Kwak sturen'); b.title = t; b.setAttribute('aria-label', t + ' (' + n + '/' + MAX + ')');
    }
  }
  async function stuur(uid, b) {
    wek(); if (b.dataset.bezig) return; if (!links?.[uid]) { b.animate(rustig() ? [] : [0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 320); toast(_t('Je kunt hooguit 3 keer per uur naar dezelfde vriend kwaken.')); haal(); return; }
    b.dataset.bezig = '1'; const was = links[uid]; links[uid] = was - 1; knoppen(); snd(() => { kwak({ v: .4, p: 1.3, l: .16 }); waai(.4, 900, 2600, .1, .12, .08); }); vlieg(b);
    try { const r = await X.api('/api/kwak', { action: 'send', to: uid }); if (links) links[uid] = r?.left ?? was - 1; if (r?.koor) koor(uid); } catch (e) { if (links) links[uid] = was; toast(_x(e?.message) || _t('Dat lukte niet.')); haal(true); }
    delete b.dataset.bezig; knoppen();
  }
  /* eieren verstoppen: alleen als de server het kan */
  const speelt = () => eends() || (overal && mag());   // het ei, de hete eend en de race: in elke taal (de server moet pb327 hebben), tenzij je Extra dingen uit hebt
  let EI = null, eiLaadt = false;
  async function eieren() {
    if (EI) { EI.start(); return; } if (eiLaadt) return; eiLaadt = true;
    try { const m = await import('./eendei.js?v=1.0.102'); EI = m.maakEi({ ...X, mag, eends: speelt, rustig, snd, kan: (uid) => links?.[uid] !== undefined }); if (aan) EI.start(); } catch { /* geen internet: bij de volgende keer */ } eiLaadt = false;
  }
  /* de hete eend en de race: alleen als de server het kan. Ze gaan voor op de eend die net langskomt */
  let SP = null, spLaadt = false;
  async function spelletjes() {
    if (SP) { SP.start(); return; } if (spLaadt) return; spLaadt = true;
    try { const m = await import('./eendspel.js?v=1.0.101'); SP = m.maakSpel({ ...X, mag, eends: speelt, rustig, snd, kan: (uid) => links?.[uid] !== undefined, vrij: () => !bezig() && !toont && !zingt, voor: () => { ruim?.(); ruim = null; dief?.schrik(); } }); if (aan) SP.start(); } catch { /* geen internet: bij de volgende keer */ } spLaadt = false;
  }
  const kanTypen = () => speelt() && S.chat?.type === 'dm' && !S.chat.editing && links?.[X.dm()?.uid] !== undefined;
  const TY = maakTyp({ h, S, opties: () => (kanTypen() ? [...(EI ? [EI.optie()] : []), ...(SP ? SP.opties() : [])] : []), tip: (v) => EI?.tip(v) || null });
  /* het kwakkoor: wacht tot de eend met de kwak weg is, en nooit twee keer tegelijk */
  let zingt = false, koorStop = null;
  async function koor(uid) {
    if (zingt || !aan) return; zingt = true; const t = Date.now();
    try {
      const [m, naam, ik] = await Promise.all([import('./eendkoor.js?v=1.0.102'), X.naam(uid).catch(() => ''), X.naam(S.me.uid).catch(() => '')]); while ((toont || SP?.bezig()) && Date.now() - t < 7000) await slaap(120);
      if (aan && mag() && !bezig() && !SP?.bezig() && Date.now() - t < 12000) { toont = true; ruim?.(); ruim = null; dief?.schrik(); try { await m.koor({ h, geluid: X.geluid, stil: rustig(), klaar: (f) => { koorStop = f; }, namen: [[S.me.uid, ik], [uid, naam]].map(([u, n]) => h('span', { class: 'kw-van' }, X.gezicht(u, n), h('span', { 'data-user-text': '', text: n }))) }); } finally { toont = false; koorStop = null; } }
    } catch { /* geen internet: dan geen koor */ } zingt = false; if (aan) toon();
  }
  function vlieg(b) {   // het kuiken vliegt uit de knop omhoog
    if (rustig()) return; const r = zrect(b), e = h('div', { class: 'kwak-weg', 'aria-hidden': 'true', html: kuikenSvg(true) + '<b>kwak!</b>' }); e.style.left = r.left + r.width / 2 + 'px'; e.style.top = r.top + r.height / 2 + 'px'; document.body.append(e);
    e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-60%,10%) scale(1.1) rotate(-10deg)', opacity: 1, offset: .25 }, { transform: 'translate(-90%,30%) scale(1) rotate(-14deg)', opacity: 1, offset: .5 }, { transform: 'translate(60%,-260%) scale(.55) rotate(16deg)', opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.4,0,.5,1)' }).onfinish = () => e.remove();
  }
  function luister() {
    if (stopLuister || !S.me) return;
    let eerst = true;   // de kwaken die er al lagen bij het openen horen nooit meer bij een koor
    stopLuister = X.luister((l) => { for (const k of l) if (!k.seen && k.at > Date.now() - 864e5 && !gezien.has(k.id)) { gezien.add(k.id); if (k.koor && !eerst && mag() && !zingt) { X.api('/api/kwak', { action: 'seen', ids: [k.id] }).catch(() => {}); koor(k.fromUid); } else rij.push(k); } eerst = false; toon(); });
  }
  async function toon() {
    if (toont || zingt || SP?.bezig() || !rij.length || !aan || bezig() || !mag()) return; toont = true;   // anders later: de tik hieronder probeert het opnieuw
    const van = rij[0].fromUid, l = rij.filter((k) => k.fromUid === van); rij = rij.filter((k) => k.fromUid !== van); X.api('/api/kwak', { action: 'seen', ids: l.map((k) => k.id) }).catch(() => {});
    const naam = await X.naam(van).catch(() => ''); if (!aan) { toont = false; return; } const el = h('div', { class: 'kwak-in' + (rustig() ? ' stil' : ''), role: 'status', popover: 'manual' }), kan = (eends() || terug) && links?.[van] > 0;   // pb338: terugkwaken kan in elke taal
    const weg = () => { if (el.classList.contains('weg')) return; el.classList.add('weg'); if (!rustig()) snd(() => plons(.35, { v: .35, at: .3 })); setTimeout(() => { el.remove(); toont = false; toon(); }, rustig() ? 60 : 620); };
    el.append(h('div', { class: 'kw-eend', html: kuikenSvg(false, 'dicht') + kuikenSvg(true, 'open'), onclick: weg }), h('div', { class: 'kw-tekst' }, h('b', { class: 'kw-kwak', text: 'KWAK!' }), h('span', { class: 'kw-van' }, X.gezicht(van, naam), h('span', { 'data-user-text': '', text: naam }), l.length > 1 ? h('em', { text: '×' + l.length }) : null),
      kan ? h('button', { class: 'glow sm', type: 'button', text: _t('Kwak terug'), onclick: (e) => { stuur(van, e.currentTarget); e.currentTarget.disabled = true; setTimeout(weg, 700); } }) : null));
    document.body.append(el); try { el.showPopover?.(); } catch { /* gewoon eronder */ }
    snd(() => { waai(.35, 500, 1800, .2, .16); for (let i = 0; i < Math.min(3, l.length); i++) kwak({ v: .6, p: .92 + i * .1, l: .27, schor: .4, at: .42 + i * .34 }); }); setTimeout(weg, kan ? 6500 : 3600);
  }

  /* ---------- de dief ---------- */
  const typt = () => { const i = document.querySelector('#msgInput'); return !!(i && i.value.trim()) || Date.now() - laatst < 8000; }; let laatst = 0;
  const toets = () => { laatst = Date.now(); if (dief) dief.schrik(); };
  let beurt = '', post = false, ruim = null, wasEend = eends();   // beurt: wie er zeker als volgende komt; post: Agent Eend staat op de uitkijk
  function buit() {
    const L = document.querySelector('#msgList'), v = L && zrect(L); if (!v || v.width < 200) return null;
    const l = [...L.querySelectorAll('.msg .bubble')].filter((b) => { const r = zrect(b); return r.width > 30 && r.width < v.width * .72 && r.height > 22 && r.height < 130 && r.top > v.top + 56 && r.bottom < v.bottom - 6 && !b.querySelector('img, video, iframe, audio, button, canvas, input'); });
    return l.length < 2 ? null : { L, v, b: l[Math.floor(Math.random() * l.length)] };
  }
  const magLangs = () => aan && !dief && mag() && !rustig() && !bezig() && !typt() && !document.querySelector('dialog[open], .ctx, .emo-pop, .rpick, ' + ANDER);
  function planLangs() { clearTimeout(diefKlok); if (!aan) return; diefKlok = setTimeout(() => { if (magLangs() && Date.now() > +(get(DIEF) || 0)) langs(); planLangs(); }, 20000); }
  const kies = () => { let n = Math.random() * WIE.reduce((a, w) => a + w[1], 0); for (const [k, g] of WIE) if ((n -= g) < 0) return k; return 'zwem'; };
  async function langs(wie = beurt || kies()) {
    beurt = ''; later(); if (wie === 'agent') { post = true; wie = 'zwem'; } if (wie === 'dief' && await steel()) return;   // geen berichtje om te pikken: dan het zwemmende eendje
    try {
      if (wie === 'ninja' || wie === 'goud') { const m = await import('./eendninja.js?v=1.0.2'); if (!magLangs()) return; ruim = m[wie]({ geluid: X.geluid }); if (ruim) return; }   // geen chat open voor de ninja: dan het zwemmende eendje
      if (wie === 'moeder') { const m = await import('./eendlangs.js?v=1.0.103'); if (magLangs()) ruim = m.moeder({ geluid: X.geluid }); } else { const m = await import('./eend.js?v=1.0.114'); if (magLangs()) ruim = m.zwem({ geluid: X.geluid }); } } catch { /* geen internet: volgende keer */ }
  }
  /* te hard scrollen: alleen wat je zelf doet telt (wiel, vinger, toets of schuifbalk), niet een sprong van de app */
  const G = { el: null, y: 0, t: 0, l: [], hand: 0 }, hand = () => { G.hand = Date.now(); }, HAND = ['wheel', 'touchmove', 'touchend', 'pointerdown', 'keydown'];
  function gas(e) {
    if (!post) return; const el = e.target === document ? document.scrollingElement : e.target, nu = Date.now(), y = el?.scrollTop, hg = el?.clientHeight; if (!(hg > 200)) return; if (el !== G.el || nu - G.t > 400 || nu - G.hand > 1500) G.l = []; else G.l.push([nu, Math.min(Math.abs(y - G.y), hg * .9)]);
    G.el = el; G.y = y; G.t = nu; G.l = G.l.filter((q) => nu - q[0] < 500); const som = G.l.reduce((a, q) => a + q[1], 0); if (som > Math.max(1400, Math.min(2400, hg * 2.4)) && magLangs()) bekeur(som * 2);
  }
  async function bekeur(v) { post = false; G.l = []; later(); try { const m = await import('./eendlangs.js?v=1.0.103'); if (magLangs()) ruim = m.agent({ geluid: X.geluid, h }, v); else post = true; } catch { /* volgende keer */ } }
  const later = () => put(DIEF, String(Date.now() + (8 + Math.random() * 4) * 60000));
  async function steel() {
    const q = buit(); if (!q || dief) return false; later(); const { L, v, b } = q, r = zrect(b), rechts = !!b.closest('.msg.mine'), kant = rechts ? 1 : -1, M = r.left + r.width / 2, naast = M - kant * (r.width / 2 + 36), uitX = rechts ? v.right + 60 : v.left - 60, verte = rechts ? v.right - r.left + 30 : -(r.right - v.left + 30), T = 34;
    const baan = h('div', { class: 'dief-baan', 'aria-hidden': 'true' }), d = h('button', { class: 'dief', type: 'button', tabindex: '-1', html: `<span class="df-in">${kuikenSvg(false, 'dicht')}${kuikenSvg(true, 'open')}</span>${POOT}<span class="df-zeg"></span>`, onclick: () => { wek(); dief?.schrik(true); } });
    Object.assign(baan.style, { left: v.left + 'px', top: v.top + 'px', width: v.width + 'px', height: v.height + 'px' }); d.style.top = r.bottom - v.top - 47 + 'px'; baan.append(d); document.body.append(baan);
    let x = uitX, stop = false, klaar = false, los = null; const px = (n) => n - v.left - 32, zit = () => b.isConnected && Math.abs(zrect(b).top - r.top) < 400;
    const zeg = (t) => { const z = d.querySelector('.df-zeg'); z.textContent = t; z.classList.toggle('aan', !!t); }, bek = (ms) => { d.classList.add('open'); setTimeout(() => d.classList.remove('open'), ms); }, kijk = (n) => d.classList.toggle('links', n < 0);
    const loop = (naar, ms, meer) => { kijk(naar - x || 1); d.classList.add('loop'); const a = d.animate([{ transform: `translateX(${px(x)}px)` }, { transform: `translateX(${px(naar)}px)` }], { duration: ms, fill: 'forwards', easing: 'linear' }); meer?.(); return a.finished.then(() => { x = naar; d.classList.remove('loop'); }).catch(() => {}); };
    const nuX = () => new DOMMatrix(getComputedStyle(d).transform).m41 + v.left + 32, nuB = () => { const m = new DOMMatrix(getComputedStyle(b).transform); return m.m41; };
    const terug = (snel) => { const w = nuB(); if (los) { los.cancel(); los = null; } b.classList.remove('gestolen'); if (!zit() || rustig()) return; if (snel) b.animate([{ transform: `translate(${w}px, -${T}px) rotate(${-4 * kant}deg)` }, { transform: 'translate(0, 0) rotate(0)', offset: .62, easing: 'ease-in' }, { transform: 'translateY(-9px) rotate(1deg)', offset: .78 }, { transform: 'none' }], { duration: 460 }); };
    const opruimen = () => { if (klaar) return; klaar = true; L.removeEventListener('scroll', weg); if (los) { los.cancel(); los = null; } b.classList.remove('gestolen'); baan.remove(); dief = null; };
    const weg = () => { if (!stop && dief) dief.schrik(); };
    // betrapt (tik op de eend), of je scrolt, typt of gaat ergens anders heen: hij laat alles vallen en rent weg
    dief = { schrik(tik) { if (stop) return; stop = true; const w = nuX(), had = !!los; terug(true); for (const a of d.getAnimations()) a.cancel(); x = w; d.classList.add('betrapt'); if (tik) { zeg('KWAK!'); bek(500); snd(() => { kwak({ v: .5, p: 1.75, l: .13, schor: .3, buig: [[0, .8], [1, 1.35]] }); if (had) dreun(.12, .28); }); } loop(w > v.left + v.width / 2 ? v.right + 60 : v.left - 60, Math.max(240, Math.abs((w > v.left + v.width / 2 ? v.right + 60 : v.left - 60) - w) * 1.5)).then(opruimen); setTimeout(opruimen, 3000); } };
    L.addEventListener('scroll', weg, { passive: true }); const gaat = async (p) => { await p; if (stop || !b.isConnected || !baan.isConnected) { if (!stop) opruimen(); throw 0; } };
    try {
      await gaat(loop(naast, Math.abs(uitX - naast) * 5 + 300)); kijk(kant); await gaat(slaap(420)); zeg('?'); snd(() => piep(.16)); await gaat(slaap(620)); zeg(''); d.classList.add('sluip');
      await gaat(loop(M, r.width * 4 + 260)); d.classList.remove('sluip'); kijk(kant); await gaat(slaap(180)); bek(260); snd(() => { kwak({ v: .26, p: 1.6, l: .12, schor: .15 }); waai(.22, 700, 1700, .4, .1, .02); });
      // hup, het berichtje op zijn kop
      b.classList.add('gestolen'); los = b.animate([{ transform: 'none' }, { transform: `translateY(-${T + 16}px) rotate(${3 * kant}deg)`, offset: .55, easing: 'ease-out' }, { transform: `translateY(-${T}px) rotate(${-2 * kant}deg)` }], { duration: 340, fill: 'forwards' }); d.classList.add('hup'); await gaat(slaap(360)); d.classList.remove('hup');
      const ren = Math.abs(verte) * 3.2 + 200, sjouw = (van, naar) => { const o = los, n = 24; los = b.animate(Array.from({ length: n + 1 }, (_, i) => ({ transform: `translate(${van + (naar - van) * i / n}px, ${-T - Math.abs(Math.sin(i * .9)) * 4}px) rotate(${(-2 * kant * Math.cos(i * .9)).toFixed(2)}deg)` })), { duration: ren, fill: 'forwards' }); o?.cancel(); };
      zeg('hihi'); snd(() => { for (let i = 0; i < 4; i++) kwak({ v: .13, p: 2.3 + i * .12, l: .07, schor: .05, at: i * .13 }); }); await gaat(loop(M + verte, ren, () => sjouw(0, verte))); zeg('');
      await gaat(slaap(2600)); snd(() => kwak({ v: .1, p: 1.3, l: .2, schor: .1, open: .5 })); await gaat(slaap(900));
      // spijt: hij brengt het terug
      await gaat(loop(M, ren * 1.5, () => sjouw(verte, 0))); d.classList.add('hup'); { const o = los; los = null; b.animate([{ transform: `translateY(-${T}px)` }, { transform: 'none', offset: .45, easing: 'ease-out' }, { transform: 'translateY(-7px) rotate(.8deg)', offset: .7, easing: 'ease-in' }, { transform: 'none' }], { duration: 430 }); o?.cancel(); } snd(() => dreun(.12, .18)); await gaat(slaap(240)); b.classList.remove('gestolen'); d.classList.remove('hup');
      await gaat(loop(naast, r.width * 3 + 260)); kijk(kant); bek(420); zeg('kwak.'); snd(() => kwak({ v: .22, p: 1.45, l: .2, schor: .08, buig: [[0, 1.1], [1, .85]] })); await gaat(slaap(900)); zeg(''); await loop(uitX, Math.abs(uitX - naast) * 4); opruimen();
    } catch { if (!stop) opruimen(); }
    return true;
  }

  /* ---------- verstopte eendjes ---------- */
  function lees() { try { const j = JSON.parse(get(JACHT) || 'null'); if (j && j.r > 0 && Array.isArray(j.f)) return { r: j.r, f: j.f.slice(0, TIEN), n: j.n || 0 }; } catch { /* opnieuw */ } return { r: 1, f: [], n: 0 }; }
  const bewaar = () => { put(JACHT, JSON.stringify(jacht)); if (S.me) X.api('/api/lang', { action: 'set', hunt: jacht }).catch(() => {}); };
  function uitAccount(j) {   // van een ander apparaat: de verste ronde telt, en binnen een ronde alles bij elkaar
    if (!j || !(j.r > 0) || !Array.isArray(j.f)) { if (jacht.f.length || jacht.r > 1) bewaar(); return; }
    const was = JSON.stringify(jacht); if (j.r > jacht.r) jacht = { r: j.r, f: j.f, n: j.n || 0 }; else if (j.r === jacht.r) jacht = { r: j.r, f: [...new Set([...j.f, ...jacht.f])].slice(0, TIEN), n: Math.max(j.n || 0, jacht.n) };
    put(JACHT, JSON.stringify(jacht)); if (JSON.stringify(jacht) !== was) vulTeller(); if (JSON.stringify(jacht) !== JSON.stringify({ r: j.r, f: j.f, n: j.n || 0 })) bewaar();
  }
  const mijn = () => ronde(jacht.r), op = new Map();   // op: id -> knopje dat nu in beeld staat
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { if (p.id === 'main' || p.matches('aside, .side')) return p; const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p; } return document.body; };
  function plek(p) {
    const [, , sel, f, kant, als] = p; if (als && !als(S.tab)) return null; const a = document.querySelector(sel); if (!a || !a.offsetParent) return null; const r = zrect(a), B = 44, H = 30; if (r.width < 20 || r.height < 12) return null;
    const y = kant === 'op' ? r.top - H : kant === 'neer' ? r.bottom : r.top + r.height / 2 - B / 2, x = kant === 'rechts' ? r.right : r.left + Math.max(0, r.width - B) * f + Math.min(0, r.width - B) / 2, w = kant === 'rechts' ? H : B, hg = kant === 'rechts' ? B : H;
    if (x < 0 || y < 0 || x + w > zvw() || y + hg > zvh()) return null; const mx = x + w / 2, my = y + hg / 2, sc = scroller(a), t = raak(mx, my), rand = kant === 'op' ? raak(mx, r.top + 4) : kant === 'neer' ? raak(mx, r.bottom - 4) : raak(r.right - 4, my);
    if (!t || !sc.contains(t) && !t.contains(a) || !rand || !(a.contains(rand) || rand.contains(a) && sc.contains(rand))) return null; return { x, y, kant };
  }
  const wacht = new Map(), ziet = (s) => { const e = document.querySelector(s); return !!e && !!e.offsetParent; };   // wacht: id -> seconden op de goede pagina zonder eendje
  const hier = (deel) => (deel === 'chat' ? ziet('#chatHead') || S.tab === 'dms' && !document.querySelector('#sideList .item') : deel === 'overal' ? ziet('#inboxBtn') : deel === 'inbox' ? ziet('#ntBar') : deel === 'settings' ? ziet('.pane.settings') || ziet('.set-search') : S.tab === deel);
  function tel() { if (!eends() || document.hidden || !S.started) return; for (const p of mijn()) if (!jacht.f.includes(p[0]) && !op.has(p[0]) && hier(p[1])) wacht.set(p[0], (wacht.get(p[0]) || 0) + .8); }
  function nood(p) {
    if (!((wacht.get(p[0]) || 0) >= LANG) || !hier(p[1])) return null; const a = NOOD.map((s) => document.querySelector(s)).find((e) => e && e.offsetParent); if (!a) return null; const r = zrect(a), kant = r.top > zvh() / 2 ? 'op' : 'neer', y = kant === 'op' ? r.top - 30 : r.bottom;
    const bezet = [...op].filter(([id]) => id !== p[0]).map(([, e]) => zrect(e)), goed = (streng) => { for (let i = 0; i < 9; i++) { const x = r.left + Math.max(0, r.width - 44) * ((PLEK.indexOf(p) * 4 + i * 2) % 9 + .5) / 9; if (bezet.some((b) => Math.abs(b.left - x) < 46 && Math.abs(b.top - y) < 32)) continue; const t = raak(x + 22, y + 15); if (t && !t.closest('dialog') && !(streng && t.closest('button, a, input, textarea, [role="button"]'))) return { x, y, kant }; } return null; };
    return goed(true) || goed(false);
  }
  function zoek() {
    const doen = aan && eends() && S.started && !feestje && !document.hidden && !document.querySelector('.taal-storm') && jacht.f.length < TIEN;
    const nu = doen ? mijn() : []; for (const [id, e] of op) if (!e.isConnected || !nu.some((p) => p[0] === id) || jacht.f.includes(id)) { e.remove(); op.delete(id); }
    for (const p of nu) { if (jacht.f.includes(p[0])) continue; const echt = plek(p), q = echt || nood(p); if (echt) wacht.delete(p[0]); let e = op.get(p[0]); if (!q) { if (e) { e.remove(); op.delete(p[0]); } continue; }
      if (!e) { e = h('button', { class: 'eendje ' + q.kant, type: 'button', tabindex: '-1', 'aria-hidden': 'true', 'data-e': p[0], html: `<span>${kuikenSvg(false)}</span>`, onclick: (ev) => { ev.stopPropagation(); vind(p[0]); } }); op.set(p[0], e); document.body.append(e); } e.className = 'eendje ' + q.kant; e.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`; }
  }
  function vind(id) {
    wek(); const e = op.get(id); if (!e || jacht.f.includes(id)) return; op.delete(id); jacht.f.push(id); const n = jacht.f.length, r = zrect(e); if (n >= TIEN) jacht.n++; e.remove(); bewaar(); vulTeller();
    snd(() => { kwak({ v: .4, p: 1.6 * 2 ** (TOON[n - 1] / 12), l: .13, schor: .1 }); ting(.12, 1568 * 2 ** (TOON[n - 1] / 12), .09); if (n === TIEN) for (let i = 0; i < 6; i++) ting(.3 + i * .09, 1047 * 2 ** (TOON[i] / 12), .12); });
    const s = h('div', { class: 'eendje-raak', role: 'status', html: kuikenSvg(true) + `<b>${n}/${TIEN}</b>` + Array.from({ length: 8 }, (_, i) => `<i style="--h:${i * 45}deg"></i>`).join('') }); s.style.left = Math.min(zvw() - 60, Math.max(60, r.left + r.width / 2)) + 'px'; s.style.top = Math.min(zvh() - 50, Math.max(90, r.top + r.height / 2)) + 'px'; document.body.append(s); setTimeout(() => s.remove(), 1500);
    if (n >= TIEN) setTimeout(() => feest(), 1500);
  }
  async function feest() {
    if (feestje || !aan) return; wek(); if (document.hidden) { na(); return; } if (matchMedia('(prefers-reduced-motion: reduce)').matches) { na(); return; }
    let m; try { m = await import('./eendfeest.js?v=1.0.1'); } catch { toast(_t('Dat lukte niet. Controleer je internet en probeer het opnieuw.')); return; }
    if (feestje) return; feestje = true; X.sluit(); zoek(); try { await toetsenbordWeg(); await m.eendenfeest({ geluid: X.geluid(), over: _t('Overslaan') }); } catch (e) { console.error(e); } feestje = false; if (aan) na();
  }
  const opnieuw = () => { jacht = { r: jacht.r + 1, f: [], n: jacht.n }; wacht.clear(); bewaar(); vulTeller(); zoek(); snd(() => { for (let i = 0; i < 5; i++) { kwak({ v: .2, p: 2.6 - i * .2, l: .08, schor: .06, at: i * .11 }); druppel(i * .11 + .08); } }); };
  function na() {   // na het feest: opnieuw verstoppen of nog een keer kijken
    if (jacht.f.length < TIEN || document.querySelector('.ef-dlg')) return; const el = h('div', { class: 'ef-dlg' }, h('div', { class: 'ef-rij', 'aria-hidden': 'true', html: mijn().map((_, i) => `<span style="--i:${i}">${kuikenSvg(i % 3 === 0)}</span>`).join('') }), h('h3', { text: _t('Alle tien eendjes gevonden!') }), h('p', { class: 'sub', text: _t('Laat ze zich opnieuw verstoppen, dan kun je weer gaan zoeken.') }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Nog een keer feest'), onclick: () => { X.sluit(); feest(); } }), h('button', { class: 'glow', type: 'button', text: _t('Opnieuw verstoppen'), onclick: () => { wek(); X.sluit(); opnieuw(); } }))); X.open(el);
  }
  // bij Instellingen > Taal: de tien eendjes; die je nog mist zijn grijs, met een klein plaatje van waar je moet zoeken
  function vulTeller() {
    for (const el of document.querySelectorAll('.eend-set')) { const kan = aan && eends(); el.hidden = !kan; if (!kan) { el.replaceChildren(); continue; } const n = jacht.f.length;
      el.replaceChildren(...[h('p', { class: 'set-lbl', text: _t('Verstopte eendjes') }), h('div', { class: 'es-rij', role: 'img', 'aria-label': n + ' / ' + TIEN }, mijn().map((p) => { const ja = jacht.f.includes(p[0]); return h('span', { class: 'es-e' + (ja ? ' ja' : ''), html: kuikenSvg(false) + (ja ? '' : `<i>${X.icoon(p[1])}</i>`) }); }), h('b', { text: n + '/' + TIEN })),
        h('p', { class: 'hint', text: n >= TIEN ? _t('Je hebt ze alle tien!') : _t('Er zitten tien eendjes verstopt in de app. Vind ze allemaal.') }), n >= TIEN ? h('div', { class: 'es-knop' }, h('button', { class: 'glow sm', type: 'button', text: _t('Opnieuw verstoppen'), onclick: () => { wek(); opnieuw(); } }), h('button', { class: 'ghost sm', type: 'button', text: _t('Nog een keer feest'), onclick: () => feest() })) : null].filter(Boolean)); }
  }

  /* ---------- aan en uit ---------- */
  let raf = 0; const straks = () => { if (op.size || eends()) { cancelAnimationFrame(raf); raf = requestAnimationFrame(zoek); } }, klik = () => { if (eends()) { setTimeout(zoek, 60); setTimeout(zoek, 380); } };
  function teken() { knoppen(); vulTeller(); }
  function start() {
    if (aan) return; aan = true; haalt = 0; haal(true); clearInterval(klok); klok = setInterval(() => { tel(); zoek(); toon(); }, 800); if (+(get(DIEF) || 0) < Date.now() + 60000) put(DIEF, String(Date.now() + 120000)); wasEend = eends(); planLangs();   // nooit meteen na het openen
    document.addEventListener('scroll', straks, { capture: true, passive: true }); document.addEventListener('scroll', gas, { capture: true, passive: true }); for (const n of HAND) addEventListener(n, hand, { capture: true, passive: true }); addEventListener('resize', straks); document.addEventListener('click', klik, true); document.addEventListener('input', toets, true); teken();
  }
  function stop() {
    aan = false; EI?.stop(); SP?.stop(); koorStop?.(); clearInterval(klok); clearTimeout(diefKlok); stopLuister?.(); stopLuister = null; links = null; rij = []; gezien = new Set(); dief?.schrik(); zoek(); teken(); document.querySelectorAll('.kwak-in').forEach((e) => e.remove()); toont = false;
    ruim?.(); ruim = null; post = false; document.removeEventListener('scroll', gas, true); for (const n of HAND) removeEventListener(n, hand, true);
    document.removeEventListener('scroll', straks, true); removeEventListener('resize', straks); document.removeEventListener('click', klik, true); document.removeEventListener('input', toets, true);
  }
  function vergeet() { stop(); put(JACHT, null); put(DIEF, null); put(EXTRA, null); jacht = lees(); }   // Eends weggehaald: helemaal opnieuw
  const chat = () => EI?.teken(document.querySelector('#msgList'));
  return { start, stop, vergeet, teken, haal, uitAccount, chat, lijst: (ta) => TY.lijst(ta), toets: (e, ta) => TY.toets(e, ta), typ: (t, c, ta) => { if (SP?.typ(t, c, ta)) return true; if (EI) return EI.typ(t, c, ta); if (!speelt() || !/^\/ei(\s|$)/i.test(t)) return false; toast(_t('Dat lukte niet.')); return true; }, taal: () => { teken(); chat(); zoek(); if (eends()) haal(true); if (eends() && !wasEend) { beurt = 'zwem'; put(DIEF, String(Math.min(+(get(DIEF) || 0) || Infinity, Date.now() + 15000))); } wasEend = eends(); if (!mag()) { ruim?.(); ruim = null; } }, test: { spel: () => SP, wacht, koor, langs, kies, bekeur, uitkijk: () => { post = true; }, steel, feest, vind, zoek, plek, ronde, PLEK, jacht: () => jacht, dief: () => dief } };
}
