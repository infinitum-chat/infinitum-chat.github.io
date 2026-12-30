/* De pagina /feed: de Feed bekijken zonder account (pb404, server: lib/feedgast404.js, POST /api/feed-open).
   Dezelfde code als in de app (js/feed.js met gast: true), met hier alleen wat die van de app nodig heeft. Kijken kan altijd; alles wat je wilt doen
   opent het venster om een account te maken. Dat gebeurt op twee plekken: bij de knop zelf (GATE), en voor de zekerheid bij elke vraag aan de server die niet over lezen gaat.
     ?video   ?zoek   ?u=<profiel>   ?k=<onderwerp>   ?p=<post>   waar je bent, zodat de terugknop werkt en je een pagina kunt delen */
import { _t, _x } from './i18n.js?v=1.0.110';
import { createFeed } from './feed.js?v=1.0.67';
import { geluidKnop } from './feedvid.js?v=1.0.57';
import { ZOEK_IC } from './feedzoek.js?v=1.0.44';
import { zsrect } from './zoom.js?v=1.2.21';
const PB = 'https://infinitum-db.tail15ab2e.ts.net';   // zelfde adres als in js/db.js
const $ = (s, r = document) => r.querySelector(s);
function h(tag, props, ...kids) {
  if (props == null || typeof props !== 'object' || props.nodeType || Array.isArray(props)) { kids.unshift(props); props = {}; } const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v); else el.setAttribute(k, v === true ? '' : v); }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid))); return el;
}
const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = new Proxy({
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), more: svg('<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>'), pin: svg('<path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), image: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-8 9"/>'), palette: svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.800-.9 1.500-1.900-.3-1 .4-2.100 1.500-2.100H17a4 4 0 0 0 4-4c0-5-4-10-9-10z"/>'), game: svg('<rect x="2.500" y="7" width="19" height="11.500" rx="5"/><path d="M8 10.500v4M6 12.500h4M15 13.800h.01M17.600 11.300h.01"/>'),
  shield: svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'), calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'), star: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'), diamond: svg('<path d="M6.5 3h11L22 9.2 12 21 2 9.2z"/><path d="M2 9.2h20M9.5 3 8 9.2 12 21l4-11.8L14.5 3"/>'), plusTilt: svg('<g transform="rotate(15 12 12)"><path d="M12 4v16M4 12h16"/></g>')
}, { get: (o, k) => o[k] || '' });

/* ---------- venster, toast, account maken ---------- */
const dlg = $('#dlg'), closeDialog = () => { if (dlg.open) dlg.close(); }, openDialog = (...n) => { dlg.className = ''; dlg.replaceChildren(h('div', { class: 'dlg-in' }, ...n)); if (!dlg.open) dlg.showModal(); }; dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(); });
let tT = 0, gT = 0; function toast(t) { if (!t || Date.now() - gT < 700) return; const b = $('#toasts'), e = h('div', { class: 'toast', text: t }); b.replaceChildren(e); clearTimeout(tT); tT = setTimeout(() => e.remove(), 4000); if (b.showPopover) try { b.popover = 'manual'; if (b.matches(':popover-open')) b.hidePopover(); b.showPopover(); } catch { /* dan onder het venster */ } }
const app = (nieuw, id) => '../web#' + (id ? 'fp=' + id : 'feed') + (nieuw ? '&nieuw' : ''), WAT = { hart: () => _t('Met een account kun je hartjes geven.'), reageer: () => _t('Met een account kun je reageren.'), volg: () => _t('Met een account kun je mensen volgen.'), bewaar: () => _t('Met een account kun je posts bewaren.'), stem: () => _t('Met een account kun je meestemmen.') };
/* wat = waar je op tikte, id = bij welke post: daar kom je na het inloggen weer uit. Een eigen venster, boven de reacties die open kunnen staan */
let acc = null; function account(wat, id) {
  gT = Date.now(); if (acc) return; const weg = () => { if (!acc) return; const d = acc; acc = null; if (d.open) d.close(); d.remove(); verder(); }, speelden = [...document.querySelectorAll('video')].filter((v) => !v.paused), verder = () => speelden.forEach((v) => { if (v.isConnected && v.paused) v.play().catch(() => { /* dan tikt de bezoeker zelf */ }); });
  acc = h('dialog', { class: 'gf-dlg', 'aria-labelledby': 'gfKop' }, h('div', { class: 'dlg-in' }, h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': _t('Sluiten'), onclick: weg }), h('div', { class: 'gf-acc' }, h('img', { src: '../assets/icons/icon-192.png', alt: '' }), h('h3', { id: 'gfKop', text: _t('Maak een account') }), h('p', { text: (WAT[wat] || (() => _t('Met een account kun je hartjes geven, reageren en mensen volgen.')))() + ' ' + _t('Het is gratis.') }), h('div', {}, h('a', { class: 'vol', href: app(true, id), text: _t('Account maken') }), h('a', { href: app(false, id), text: _t('Inloggen') })))));
  acc.addEventListener('close', weg); acc.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === acc) weg(); }); acc.addEventListener('keydown', (e) => e.stopPropagation()); document.body.append(acc); for (const v of speelden) v.pause(); acc.showModal(); acc.querySelector('.vol').focus({ preventScroll: true });
}
// de knoppen die iets doen. Reacties lezen en het aantal reacties horen er niet bij
const GATE = '.fd-hart:not(.fd-pr), .fd-her, .fd-hype, .fd-bw, .fd-sk, .fd-vst, .fd-vk, .fd-rhart, [aria-haspopup="menu"], .fd-n, .fd-vc, .fd-c, .fd-poll button, .fd-vi, .fd-gast', praat = () => _t('Reacties');
function welke(e) { const b = e.target.closest?.(GATE); if (!b || acc?.contains(b) || (b.matches('.fd-n, .fd-vc') && b.getAttribute('aria-label') === praat())) return null; return b; }
const soort = (b) => (b.matches('.fd-vk') ? 'volg' : b.matches('.fd-gast') ? 'reageer' : b.matches('.fd-bw') ? 'bewaar' : b.matches('.fd-poll button') ? 'stem' : b.matches('.fd-rhart') || (b.matches('.fd-hart') && !b.matches('.fd-her, .fd-hype, .fd-sk')) ? 'hart' : '');
addEventListener('click', (e) => { const b = welke(e); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); account(soort(b), b.closest('[data-fp]')?.dataset.fp || praatId()); }, true);
addEventListener('pointerdown', (e) => { if (e.target.closest?.('.fd-ho')) e.stopImmediatePropagation(); }, true); addEventListener('focusin', (e) => { if (e.target.closest?.('.fd-vi')) { e.target.blur(); account('', e.target.closest('[data-fp]')?.dataset.fp); } }, true);   // het hartje ingedrukt houden is herplaatsen
const praatId = () => $('#dlg [data-fp]')?.dataset.fp || '';

/* ---------- mensen: namen en foto's komen met de posts mee ---------- */
const PROF = {}, IMG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, HEX = /^#[0-9a-fA-F]{6}$/, BANF = /^\/api\/files\/banners\/[A-Za-z0-9]{5,40}\/[A-Za-z0-9_.-]{1,250}\.jpe?g$/, GIF = /^\/api\/files\/avatarGifs\/[A-Za-z0-9]{5,40}\/[A-Za-z0-9_.-]{1,250}\.gif$/, stil = matchMedia('(prefers-reduced-motion: reduce)').matches;
function neem(m) { for (const [u, p] of Object.entries(m || {})) PROF[u] = { username: String(p.n || ''), avatar: p.a || '', bio: p.b || '', banner: p.s || '', bannerFile: p.f || '', ban: p.p ? p.f || '' : '', avatarGif: p.g || '', tier: p.t || '', pagina: !!p.p, off: !!p.off, srv: !!p.srv }; }
const hash = (s) => { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; }, grad = (id) => { const u = hash(id) % 360; return `linear-gradient(135deg,hsl(${u} 80% 62%),hsl(${(u + 70) % 360} 80% 52%))`; }, letter = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();
const gifAv = (u, p) => (p && GIF.test(p.avatarGif || '') && !stil ? PB + p.avatarGif : ''), verf = (el, src, id, name, gif) => { const s = IMG.test(src || '') ? src : ''; el.style.background = s ? (gif ? `center / cover no-repeat url("${gif}"), ` : '') + `center / cover no-repeat url("${s}")` : grad(id); el.textContent = s ? '' : letter(name); };
const avatar = (id, name, size = 40) => { const el = h('span', { class: 'avatar', style: `--s:${size}px`, 'data-gid': id, 'data-ch': letter(name) }); verf(el, PROF[id]?.avatar, id, name, gifAv(id, PROF[id])); return el; };
const banner = (u, d) => { const f = BANF.test(d.bannerFile || '') ? PB + d.bannerFile : '', b = d.banner || ''; return HEX.test(b) ? b : f ? `center / cover no-repeat url("${f}")${IMG.test(b) ? `, center / cover no-repeat url("${b}")` : ''}` : IMG.test(b) ? `center / cover no-repeat url("${b}")` : grad(u + 'b'); };

/* ---------- tekst: links en gewone opmaak, zoals in een bericht ---------- */
const MERK = [['**', 'strong'], ['__', 'u'], ['~~', 's'], ['||', ''], ['*', 'em'], ['_', 'em']], esc = (s) => s.replace(/[*|]/g, '\\$&'), RIJK = new RegExp('(https?:\\/\\/[^\\s<>]+|www\\.[^\\s<>]+)|`([^`\\n]+)`|' + MERK.map(([m]) => `(?<![\\p{L}\\p{N}_])${esc(m)}(?=\\S)([^\\n]*?\\S)${esc(m)}(?![\\p{L}\\p{N}_])`).join('|'), 'u');
function richText(t) {
  const uit = []; let s = String(t || ''); for (let n = 0; s && n < 500; n++) {
    const m = RIJK.exec(s); if (!m) break; if (m.index) uit.push(s.slice(0, m.index)); let na = s.slice(m.index + m[0].length);
    if (m[1]) { let u = m[1]; const r = /[.,;:!?'")\]}*_~]+$/.exec(u); if (r && !(r[0][0] === ')' && u.includes('('))) { u = u.slice(0, -r[0].length); na = r[0] + na; } uit.push(h('a', { class: 'lnk', href: /^www/i.test(u) ? 'https://' + u : u, target: '_blank', rel: 'noopener noreferrer nofollow', text: u, onclick: (e) => e.stopPropagation() })); }
    else if (m[2]) uit.push(h('code', { class: 'ic', text: m[2] })); else { const i = MERK.findIndex((_, j) => m[j + 3] !== undefined), k = richText(m[i + 3]); uit.push(MERK[i][1] ? h(MERK[i][1], {}, k) : h('span', { class: 'spoiler', title: _t('Klik om te tonen'), onclick: (e) => { e.stopPropagation(); e.currentTarget.classList.toggle('open'); } }, k)); } s = na;
  } if (s) uit.push(s); return uit;
}

/* ---------- de server ---------- */
const LEZEN = ['get', 'lijst', 'post', 'profiel', 'reacties', 'antwoorden', 'onder', 'zoek', 'rechts']; let kanZoek = false;   // zoeken kan vanaf server pb406
async function pbCall(pad, b) {
  if (b.action === 'bekeken' || b.action === 'gekeken') return { ok: true }; if (b.action === 'rechts' && NAV.feed !== 'zoek') throw new Error(''); if (b.action === 'hypetop') return { posts: [] }; if (!LEZEN.includes(b.action)) { account({ hart: 'hart', rhart: 'hart', volg: 'volg', reageer: 'reageer', bewaar: 'bewaar', stem: 'stem' }[b.action], b.id); throw new Error(''); }
  let r; try { r = await fetch(PB + '/api/feed-open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...b, ken: Object.keys(PROF).slice(-400) }) }); } catch { throw Object.assign(new Error(_t('Geen verbinding. Kijk of je internet het doet.')), { status: 0 }); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(_x(j.message || '') || _t('Er ging iets mis. Probeer het opnieuw.')), { status: r.status }); neem(j.mensen); if (b.action === 'get') kanZoek = j.aan && j.v > 405; return b.action === 'get' ? { ok: true, aan: j.aan, v: 18, now: j.now, gekozen: true, open: true, dicht: false } : b.action === 'zoek' ? { ...j, mensen: j.wie || [] } : j;
}

/* ---------- de pagina ---------- */
const S = { me: { uid: 'gast' }, profile: { username: '' }, started: true, tab: 'feed', unsub: {} }, NAV = { feed: 'jou' }, mob = matchMedia('(hover: none) and (pointer: coarse)').matches, plaatje = (u, groot) => (/^https:\/\//.test(u || '') ? h('div', { class: 'shop-art' + (groot ? ' big' : '') }, h('img', { src: u, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(h('span', { class: 'shop-art-ic', html: I.palette })) })) : h('div', { class: 'shop-art' + (groot ? ' big' : '') }, h('span', { class: 'shop-art-ic', html: I.palette })));
const niets = () => { /* bestaat alleen in de app */ }, adres = () => { const b = NAV.feed; return b === 'video' ? '?video' : b === 'zoek' ? '?zoek' : b.startsWith('u:') ? '?u=' + encodeURIComponent(b.slice(2)) : b.startsWith('k:') ? '?k=' + encodeURIComponent(b.slice(2)) : ''; };
const plek = () => { const q = new URLSearchParams(location.search), u = q.get('u') || '', k = q.get('k') || ''; return q.has('video') ? 'video' : q.has('zoek') && kanZoek ? 'zoek' : /^[A-Za-z0-9_-]{1,40}$/.test(u) ? 'u:' + u : /^[#@]./.test(k) ? 'k:' + k.slice(0, 100) : 'jou'; };
const tabs = () => document.querySelectorAll('.gf-tabs button').forEach((b) => { const aan = b.dataset.b === NAV.feed; b.classList.toggle('aan', aan); b.setAttribute('aria-current', aan ? 'page' : 'false'); });
const showMain = () => { const a = adres(); if (a !== location.search) history.pushState(null, '', a || location.pathname); tabs(); FEED.teken(); };
const FEED = createFeed({
  gast: true, gastZoek: () => kanZoek, h, $, S, I, PROF, NAV, toast, avatar, gifAv, banner, richText, openDialog, closeDialog, pbCall, showMain, pb: true, isMobile: mob, base: () => PB, rect: zsrect, loadProfiles: niets, renderTabs: niets, renderSidebar: tabs, renderAdmin: niets, setTab: niets, profNieuw: niets, push: niets,
  paintBig: verf, dlgKlas: (c) => dlg.classList.add('wide', ...c.split(' ')), bijSluiten: (f) => dlg.addEventListener('close', f, { once: true }), isBlocked: () => false, isMod: () => false, openProfile: niets, verhalen: () => ({ on: false, rij: () => null, muziek: null }), geluidBezig: () => false, mensen: () => [], opslagWijs: () => h('span'),
  gameIc: (n) => h('span', { class: 'gam-ic big', style: `--gh:${hash(n) % 360}`, html: I.game }), badgeIc: ['shield', 'calendar', 'star', 'diamond', 'plusTilt'], badgeT: (t) => _x(t), shopArt: (it, groot) => plaatje(it.image, groot), shopSoort: () => _t('Sparks-ontwerp'), shopOpen: () => null, vlam: '../assets/streakr-flame.svg', BAN: [720, 179]
});
const melding = (t, d, ...k) => $('#main').replaceChildren(h('div', { class: 'gf-dicht' }, h('h1', { text: t }), h('p', { text: d }), k));
function kop() {
  $('#kop').replaceChildren(h('a', { class: 'gf-logo', href: '../', 'aria-label': _t('Naar de homepage') }, h('img', { src: document.documentElement.dataset.theme === 'light' ? '../assets/logo-dark.svg' : '../assets/infinitum-logo.svg', alt: 'Infinitum' })), h('nav', { class: 'gf-tabs', 'aria-label': 'Feed' }, [['jou', _t('Voor jou')], ['video', _t('Video’s')]].map(([b, t]) => h('button', { type: 'button', 'data-b': b, text: t, onclick: () => FEED.ga(b) })), kanZoek ? h('button', { type: 'button', 'data-b': 'zoek', onclick: () => FEED.ga('zoek') }, h('i', { html: ZOEK_IC.zoek }), _t('Zoeken')) : null),
    h('div', { class: 'gf-re' }, geluidKnop(h), h('a', { href: app(false), text: _t('Inloggen') }), h('a', { class: 'vol', href: app(true), text: _t('Account maken') }))); tabs();
}
async function begin() {
  kop(); $('#main').replaceChildren(h('div', { class: 'pane fd' }, h('div', { class: 'fd-laad' })));
  let r; try { r = await pbCall('', { action: 'get' }); } catch (e) { if (e.status === 404 || e.status === 405) r = { aan: false }; else { melding(_t('De Feed laadt niet'), e.message, h('button', { type: 'button', text: _t('Opnieuw proberen'), onclick: begin })); return; } }
  if (!r.aan) { document.body.classList.add('dicht'); melding(_t('De Feed is nog niet open'), _t('Kom later terug. Chatten met je vrienden kan al wel.'), h('a', { href: '../', text: _t('Naar de homepage') })); return; }
  if (kanZoek) kop(); FEED.begin(); FEED.neem(r); NAV.feed = plek(); tabs(); FEED.teken(); const p = new URLSearchParams(location.search).get('p') || ''; if (/^[a-z0-9]{15}$/.test(p)) FEED.openPost(p);
  addEventListener('popstate', () => { closeDialog(); FEED.ga(plek(), true); });
}
begin();
