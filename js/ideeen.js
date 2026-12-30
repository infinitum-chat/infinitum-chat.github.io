import { _t, _ta, _x } from './i18n.js?v=1.0.109';
/* =====================  Sparks -> Ideeën (pb374)  =====================
   Iedereen stuurt ideeën in voor quests, shop-items, seasons, giveaways en badges. Een kaartje loopt vol met de stemmen, in de kleur die de maker koos.
   Bovenaan brandt een lamp: hoe meer stemmen deze week, hoe feller. Een tik erop laat een willekeurig idee zien.
   Insturen gaat met de bouwer: een quest is een zin van blokjes, de andere soorten hebben hun eigen velden.
   Alles via POST /api/ideas (lib/ideeen374.js). Het beheer staat in js/beheer.js (buildIdeeenAdmin). */

const P = (s) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
export const LAMP_IC = P('<path d="M9 17.500h6M10 20.500h4M12 3a6.500 6.500 0 0 0-4 11.600c.7.6 1 1.200 1 2.900h6c0-1.700.3-2.300 1-2.900A6.500 6.500 0 0 0 12 3z"/>');
const OM = P('<path d="M7 4v16M7 4L3.500 7.500M7 4l3.500 3.500M17 20V4M17 20l-3.500-3.500M17 20l3.500-3.500"/>'), PEN = P('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'), FOTO = P('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.500" cy="10" r="1.500"/><path d="M4 17l5-4 3 2 4-4 4 4"/>'), DEEL = P('<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>'), VLAG = P('<path d="M5 21V4h13l-3 4 3 4H5"/>');
const LAMP = '<svg viewBox="0 0 300 300" aria-hidden="true"><defs><radialGradient id="idGloed"><stop offset="0" stop-color="#ffd75e" stop-opacity=".85"/><stop offset="1" stop-color="#ffd75e" stop-opacity="0"/></radialGradient></defs><circle class="id-gloed" cx="150" cy="130" r="145" fill="url(#idGloed)"/><g class="id-peer"><path d="M150 40a76 76 0 0 0-48 135c12 10 17 19 18 33h60c1-14 6-23 18-33A76 76 0 0 0 150 40z" fill="#ffe28a"/><path d="M150 40a76 76 0 0 1 48 135c-12 10-17 19-18 33h-22c40-40 50-120-8-168z" fill="#ffc93d"/><path class="id-draad" d="M128 208l-10-62 20 14 12-22 12 22 20-14-10 62" fill="none" stroke="#d98a1c" stroke-width="6" stroke-linejoin="round"/><rect x="118" y="212" width="64" height="14" rx="7" fill="#8f96c9"/><rect x="122" y="231" width="56" height="14" rx="7" fill="#7a81b6"/><path d="M134 250h32l-8 14h-16z" fill="#5d6499"/><path d="M100 98a54 54 0 0 1 26-30" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".8"/></g></svg>';
const HEUVEL = '<svg class="id-heuvel" viewBox="0 0 1000 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70V34C180 4 340 10 520 30s320 14 480-12v52z" fill="#2a1a52"/></svg>';
const KLEUREN = ['#6d4be0', '#2f77dc', '#159a8c', '#2f9e55', '#d98a1c', '#e0563b', '#d8468f', '#5b6479'];
const RE = /https?:\/\/[^\s]+?\/web\.html#idee=([a-z0-9]{15})(?![A-Za-z0-9])/;
export const ideeId = (t) => { const m = typeof t === 'string' && t.length < 400 ? t.match(RE) : null; return m ? m[1] : ''; };
export const ideeRest = (t) => t.replace(RE, '').trim();

/* Leesbaar houden: in het donkere thema mag het water niet te licht zijn (witte tekst) en niet zo donker dat je het niet ziet. */
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); }, licht = (c) => rgb(c).map((v) => { v /= 255; return v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
function donker(c) { let x = c, i = 0; while (licht(mix(x, '#0c1130', .2)) > .17 && i++ < 40) x = mix(x, '#000000', .06); i = 0; while (licht(mix(x, '#0c1130', .2)) < .035 && i++ < 40) x = mix(x, '#ffffff', .06); return x; }
const kleurVan = (k, deel) => (k?.b ? mix(k.a, k.b, deel) : k?.a || KLEUREN[0]);

export function createIdeeen(D) {
  const { h, I, S, pbCall, toast, zeker, avatar, openDialog, closeDialog, nlNum } = D;
  const SOORT = { quest: _ta({ t: 'Quest', m: 'Quests', ic: I.quests, u: 'Een opdracht waar je Sparks mee verdient' }, 't', 'm', 'u'), shop: _ta({ t: 'Shop', m: 'Shop', ic: I.shop, u: 'Een item om te kopen met Sparks' }, 't', 'm', 'u'), season: _ta({ t: 'Season', m: 'Seasons', ic: I.season, u: 'Een thema voor een hele season' }, 't', 'm', 'u'), giveaway: _ta({ t: 'Giveaway', m: 'Giveaways', ic: I.gift, u: 'Iets leuks om te winnen' }, 't', 'm', 'u'), badge: _ta({ t: 'Badge', m: 'Badges', ic: I.star, u: 'Een badge die je kunt halen' }, 't', 'm', 'u') };
  const STAND = _ta({ bezig: 'Mee bezig', klaar: 'Zit erin', nee: 'Gaat niet door' }, 'bezig', 'klaar', 'nee'), MO = _ta({ 1: 'Makkelijk', 2: 'Gemiddeld', 3: 'Moeilijk' }, '1', '2', '3');
  // de zinnen van de quest-blokjes: {0} = het aantal, {1} = de emoji, het teken of de game
  const ZIN = _ta({ messages_sent: 'Stuur {0} berichten', reactions: 'Reageer {0} keer op een bericht', reaction_emoji: 'Reageer {0} keer met {1}', msg_char: 'Stuur {0} berichten met {1}', streakrs_sent: 'Stuur {0} Streakrs', streak: 'Haal een streak van {0} dagen', call_time: 'Bel {0} minuten', tracks_listened: 'Luister {0} nummers', music_time: 'Luister {0} minuten muziek', new_artists: 'Luister naar {0} nieuwe artiesten', game_time: 'Speel {0} minuten een game', game_play: 'Speel {0} minuten {1}', games_played: 'Speel {0} verschillende games', game_together: 'Speel {0} minuten samen met een vriend', invites: 'Nodig {0} vrienden uit', place_arrivals: 'Kom {0} keer aan bij een plaats', places_created: 'Maak {0} plaatsen op de Kaart', feed_posts: 'Zet {0} posts op de Feed', feed_together: 'Maak {0} posts samen met iemand' },
    'messages_sent', 'reactions', 'reaction_emoji', 'msg_char', 'streakrs_sent', 'streak', 'call_time', 'tracks_listened', 'music_time', 'new_artists', 'game_time', 'game_play', 'games_played', 'game_together', 'invites', 'place_arrivals', 'places_created', 'feed_posts', 'feed_together');
  const BEGIN = { messages_sent: 50, reactions: 20, reaction_emoji: 10, msg_char: 10, streakrs_sent: 10, streak: 7, call_time: 60, tracks_listened: 20, music_time: 60, new_artists: 5, game_time: 120, game_play: 60, games_played: 3, game_together: 60, invites: 1, place_arrivals: 5, places_created: 2, feed_posts: 3, feed_together: 1 }, PARAM = { reaction_emoji: '🔥', msg_char: '!', game_play: 'Minecraft' };
  const MET = _ta({ 1: 'samen met een vriend', 2: 'met een groepje' }, '1', '2'), TIJD = _ta({ 1: 'elke dag', 2: 'elke week', 3: 'elke maand' }, '1', '2', '3');
  const st = { d: null, at: 0, bezig: false, fout: '', uit: false, f: 'alles', nieuw: false, rij: [], open: false, wil: '', stemt: new Set() };
  const api = (action, o) => pbCall('/api/ideas', { action, ...o }), fout = (e) => _x(e?.message || '') || _t('Dat lukte niet.');
  const stil = () => document.documentElement.dataset.perf === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches, el = (id) => st.d?.ideas.find((x) => x.id === id), plat = (a) => a.flat().filter(Boolean);
  const knop = (cls, tekst, f, ic) => h('button', { class: cls, type: 'button', onclick: f }, ic ? h('span', { class: 'mk-ic', html: ic }) : null, tekst);
  let R = null, tik = 0;   // de pagina die nu openstaat

  /* ---------- laden ---------- */
  async function laad() {
    if (!D.pb() || !S.me || st.bezig) return; st.bezig = true;
    try { zet(await api('get')); } catch (e) { st.at = Date.now(); if (e?.status === 404) { st.uit = true; st.d = null; } else st.fout = fout(e); R?.verf(); } finally { st.bezig = false; }
  }
  function zet(r) { const was = !!st.d; st.d = r; st.at = Date.now(); st.fout = ''; st.uit = false; if (!was) D.zij(); R?.verf(); }
  const kan = () => !!st.d && !st.uit;

  /* ---------- een idee in woorden ---------- */
  function zin(d) { if (!d?.type || !ZIN[d.type]) return ''; return [fill(ZIN[d.type], nlNum(d.target), d.param || '…'), d.met ? MET[d.met] : '', d.tijd ? TIJD[d.tijd] : ''].filter(Boolean).join(' '); }
  const fill = (t, a, b) => t.replace('{0}', a).replace('{1}', b);
  const kort = (x) => (x.soort === 'quest' ? zin(x.d) || x.text : x.soort === 'shop' ? D.shopCat(x.d.cat).t : x.d.wat || x.text) || '';
  const wie = (x, s = 24) => h('span', { class: 'id-wie' }, x.wie[0] ? avatar(x.wie[0].uid, x.wie[0].naam || '?', s, true) : null, h('span', { 'data-user-text': '', text: x.wie.map((w) => w.naam).filter(Boolean).join(' & ') || _t('Verwijderd account') }));
  const chips = (x) => [h('span', { class: 'id-chip' }, h('i', { class: 'mk-ic', html: SOORT[x.soort]?.ic || LAMP_IC }), SOORT[x.soort]?.t || ''), x.status ? h('span', { class: 'id-chip st-' + x.status, text: STAND[x.status] }) : null];
  const vol = () => st.d?.cfg.vol || 5;

  /* ---------- een kaartje dat volloopt ---------- */
  function kleur(e, k, deel) { const c = kleurVan(k, deel); e.style.setProperty('--qd', donker(c)); e.style.setProperty('--ql', c); }
  function kaart(x, proef) {
    const k = { id: x.id, water: h('span', { class: 'qs-water', 'aria-hidden': 'true', style: '--v:0' }, h('i'), h('i'), h('i')), top: h('span', { class: 'id-top' }), tit: h(proef ? 'span' : 'button', { class: 'id-t', type: proef ? null : 'button', 'data-user-text': '', onclick: proef ? null : () => toon(k.x) }), sub: h('span', { class: 'id-sub' }), foto: h('span', { class: 'id-foto', hidden: true }), voet: h('span', { class: 'id-voet' }), tel: h('b', { class: 'id-tel' }) };
    k.stem = proef ? h('span', { class: 'id-stem', text: _t('Stem') }) : h('button', { class: 'id-stem', type: 'button', onclick: () => stem(k.x) });
    k.el = h('div', { class: 'qs-q id-k' }, k.water, k.top, k.foto, k.tit, k.sub, k.voet, h('span', { class: 'id-onder' }, k.tel, k.stem));
    k.zet = (y) => {
      k.x = y; const v = vol(), deel = Math.min(1, y.n / v); kleur(k.el, y.kleur, deel); k.water.style.setProperty('--v', y.vol ? 112 : 6 + deel * 80); k.el.classList.toggle('vol', !!y.vol && !y.status);
      k.top.replaceChildren(...plat([chips(y), y.antw ? h('span', { class: 'id-chip antw', title: _t('Het team heeft geantwoord'), html: I.comment, role: 'img', 'aria-label': _t('Het team heeft geantwoord') }) : null])); k.tit.textContent = y.titel; k.sub.textContent = kort(y); k.sub.hidden = !k.sub.textContent; k.sub.toggleAttribute('data-user-text', !(y.soort === 'quest' && y.d.type) && y.soort !== 'shop');
      const u = y.img && D.veilig(y.img.url) ? y.img.url : ''; k.foto.hidden = !u; if (u && k.foto.dataset.u !== u) { k.foto.dataset.u = u; k.foto.style.backgroundImage = `url("${D.klein(u)}")`; }
      const wk = y.wie.map((w) => w.uid + w.naam).join(); if (k.wk !== wk) { k.wk = wk; k.voet.replaceChildren(wie(y)); } k.tel.textContent = y.vol && !proef ? _t('Vol! {0} stemmen', nlNum(y.n)) : _t('{0} van {1}', nlNum(y.n), nlNum(v));
      if (!proef) { k.stem.textContent = y.mijn ? _t('Jouw idee') : y.stem ? _t('Gestemd') : _t('Stem'); k.stem.disabled = !!y.mijn; k.stem.classList.toggle('aan', !!y.stem); k.stem.setAttribute('aria-pressed', String(!!y.stem)); k.stem.setAttribute('aria-label', _t('Stem op {0}', y.titel)); }
    };
    k.zet(x); return k;
  }
  async function stem(x, na) {
    if (x.mijn || x.status === 'klaar' || st.stemt.has(x.id)) return; const aan = !x.stem, wasN = x.n, y = el(x.id) || x; st.stemt.add(x.id); y.stem = aan; y.n = wasN + (aan ? 1 : -1); R?.werk(y); na?.(y);
    try { const r = await api('stem', { id: x.id, aan }); Object.assign(y, { n: r.idee.n, vol: r.idee.vol, stem: aan }); if (st.d) st.d.week = Math.max(0, (st.d.week || 0) + (aan ? 1 : -1)); if (r.netVol) feest(y); }
    catch (e) { y.stem = !aan; y.n = wasN; toast(fout(e)); }
    st.stemt.delete(x.id); R?.werk(y); na?.(y);
  }
  // een idee is net vol: sterren om het kaartje, en de lamp flitst
  function feest(x) {
    toast(_t('“{0}” is vol! Het team gaat ernaar kijken.', x.titel)); const k = R?.kaarten.get(x.id); R?.flits(); if (!k || stil()) return; k.el.classList.add('feest'); setTimeout(() => k.el.classList.remove('feest'), 1600);
    const kr = k.el.getBoundingClientRect(), br = R.box.getBoundingClientRect(), laag = h('div', { class: 'qs-laag', 'aria-hidden': 'true' }, ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.28; return h('i', { class: 'qs-ster', style: `left:${Math.round(kr.left - br.left + kr.width / 2)}px;top:${Math.round(kr.top - br.top + kr.height / 2)}px;--x:${Math.round(Math.cos(a) * 190)}px;--y:${Math.round(Math.sin(a) * 140)}px;animation-delay:${i * 25}ms`, text: '✦' }); }));
    R.box.append(laag); setTimeout(() => laag.remove(), 1600);
  }

  /* ---------- een idee helemaal bekijken ---------- */
  const link = (id) => location.origin + location.pathname.replace(/[^/]*$/, '') + 'web.html#idee=' + id;
  function toon(x) {
    const box = h('div', { class: 'id-blad' }), verf = (y) => {
      const u = y.img && D.veilig(y.img.url) ? y.img.url : '', w = y.d.wat, uur = y.mijn && y.status !== 'klaar' && Date.now() - y.at < 36e5, los = y.mijn && !y.status && y.n <= 1 && y.wie.length === 1, open = !y.status || y.status === 'bezig';
      box.replaceChildren(...plat([h('div', { class: 'id-top' }, ...plat([chips(y)])), h('h3', { 'data-user-text': '', text: y.titel }), h('button', { class: 'id-wieb', type: 'button', onclick: () => { if (y.wie[0]?.naam) { closeDialog(); D.openProfile(y.wie[0].uid); } } }, wie(y, 28)),
        y.soort === 'quest' && y.d.type ? h('p', { class: 'id-zinl', text: zin(y.d) }) : null, w ? h('p', {}, h('small', { text: y.soort === 'season' ? _t('Thema') : y.soort === 'badge' ? _t('Zo haal je hem') : _t('Te winnen') }), h('span', { 'data-user-text': '', text: w })) : null, y.soort === 'shop' ? h('p', {}, h('small', { text: _t('Soort item') }), D.shopCat(y.d.cat).t) : null, y.d.kl ? h('p', {}, h('small', { text: _t('Kleur') }), h('i', { class: 'id-stip', style: 'background:' + y.d.kl })) : null,
        y.text ? h('p', { class: 'id-uitl', 'data-user-text': '', text: y.text }) : null, y.d.mo ? h('p', {}, h('small', { text: _t('Hoe moeilijk') }), MO[y.d.mo]) : null, u ? h('img', { class: 'id-img', src: u, alt: _t('Plaatje bij het idee'), onclick: () => D.openFoto(u) }) : null,
        y.antw ? h('div', { class: 'id-antw' }, h('b', { text: y.status === 'nee' ? _t('Waarom het niet doorgaat') : _t('Antwoord van het team') }), h('span', { 'data-user-text': '', text: y.antw })) : null, y.loon ? h('p', { class: 'hint', text: _t('Je kreeg ✦ {0} Sparks voor dit idee.', nlNum(y.loon)) }) : null,
        h('div', { class: 'id-acts' }, y.status === 'nee' ? null : knop('ghost sm', _t('Delen in een chat'), () => D.stuurDoor({ text: link(y.id), titel: _t('Idee sturen') }), DEEL), los ? knop('ghost sm', _t('Aanpassen'), () => { closeDialog(); pas(y); }, PEN) : null, uur ? knop('ghost sm danger', _t('Weghalen'), async () => { if (!await zeker(_t('Dit idee weghalen? De stemmen gaan ook weg.'), _t('Weghalen'))) return; try { zet(await api('weg', { id: y.id })); closeDialog(); } catch (e) { toast(fout(e)); } }, I.trash) : null,
          !y.mijn ? knop('ghost sm', _t('Melden'), async (e) => { const b = e.currentTarget; if (!await zeker(_t('Dit idee melden? Het team kijkt ernaar.'), _t('Melden'))) return; try { await api('meld', { id: y.id }); b.disabled = true; toast(_t('Gemeld. Bedankt!')); } catch (er) { toast(fout(er)); } }, VLAG) : null),
        h('div', { class: 'dlg-actions' }, h('span', { class: 'id-teld', text: y.n === 1 ? _t('1 stem') : _t('{0} stemmen', nlNum(y.n)) }), h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: closeDialog }), open && !y.mijn ? h('button', { class: y.stem ? 'ghost' : 'glow', type: 'button', text: y.stem ? _t('Stem intrekken') : _t('Stem'), onclick: () => stem(y, verf) }) : null)]));
    };
    verf(x); openDialog(box);
  }
  async function openId(id) { st.wil = ''; let x = el(id); if (!x) { try { x = (await api('een', { id })).idee; } catch (e) { toast(fout(e)); return; } } toon(x); }

  /* ---------- een idee in een chat ---------- */
  const chatV = new Map();
  function chatKaart(id) {
    const e = h('button', { class: 'id-chat', type: 'button' }, h('i', { class: 'mk-ic', html: LAMP_IC }), h('span', {}, h('b', { text: _t('Een idee voor Sparks') }), h('small', { text: _t('Laden…') }))); let v = chatV.get(id); if (!v || Date.now() - v.at > 3e5) { v = { at: Date.now(), p: api('een', { id }) }; chatV.set(id, v); v.p.catch(() => {}); }
    v.p.then((r) => { const y = r.idee; kleur(e, y.kleur, Math.min(1, y.n / r.cfg.vol)); e.classList.add('ok'); e.replaceChildren(h('i', { class: 'mk-ic', html: SOORT[y.soort]?.ic || LAMP_IC }), h('span', {}, h('b', { 'data-user-text': '', text: y.titel }), h('small', { text: _t('Idee van {0}, {1} van {2} stemmen', y.wie[0]?.naam || '?', nlNum(y.n), nlNum(r.cfg.vol)) }))); e.onclick = () => openId(id); }).catch(() => { e.disabled = true; e.querySelector('small').textContent = _t('Dit idee is er niet meer, of je kunt het niet bekijken.'); });
    return e;
  }

  /* ---------- de bouwer ---------- */
  const leeg = () => ({ id: '', soort: '', titel: '', text: '', vrij: false, type: 'messages_sent', target: 50, param: '', met: 0, tijd: 0, mo: 2, cat: '', wat: '', kl: '#7c5cff', a: KLEUREN[0], b: '', img: null, proef: .55, la: '' });
  let B = leeg();
  function pas(x) { B = { ...leeg(), id: x.id, soort: x.soort, titel: x.titel, text: x.text, a: x.kleur.a || KLEUREN[0], b: x.kleur.b || '', img: x.img || null, wat: x.d.wat || '', cat: x.d.cat || '', kl: x.d.kl || '#7c5cff', mo: x.d.mo || 2, vrij: x.soort === 'quest' && !x.d.type, ...(x.d.type ? { type: x.d.type, target: x.d.target, param: x.d.param || '', met: x.d.met || 0, tijd: x.d.tijd || 0 } : {}) }; st.open = true; R?.verf(); }
  function maak() { if (st.d?.stil) { toast(_t('Je kunt nu even geen ideeën insturen.')); return; } if (B.id) B = leeg(); st.open = true; R?.verf(); }
  const inzend = () => { const d = B.soort === 'quest' ? { mo: B.mo, ...(B.vrij ? {} : { type: B.type, target: B.target, param: PARAM[B.type] ? B.param || PARAM[B.type] : '', met: B.met, tijd: B.tijd }) } : B.soort === 'shop' ? { cat: B.cat } : { wat: B.wat, ...(B.soort === 'season' ? { kl: B.kl } : {}) }; return { soort: B.soort, titel: B.titel.trim(), text: B.text.trim(), d, kleur: { a: B.a, ...(B.b ? { b: B.b } : {}) }, img: B.soort === 'shop' ? B.img : null }; };
  function bouwer() {
    const mag = st.d.cfg.soorten; if (!B.id && !mag.includes(B.soort)) B.soort = mag[0] || ''; const box = h('section', { class: 'panel id-bouw' });
    const kop = h('div', { class: 'id-bk' }, h('button', { class: 'icon-btn', type: 'button', html: I.back, 'aria-label': _t('Terug naar de ideeën'), onclick: () => { st.open = false; if (B.id) B = leeg(); R.verf(); } }), h('div', {}, h('h2', { text: B.id ? _t('Je idee aanpassen') : _t('Wat is je idee?') }), h('p', { text: B.id ? _t('Dit kan zolang nog niemand anders heeft gestemd.') : st.d.over === 1 ? _t('Je kunt vandaag nog 1 idee insturen.') : _t('Je kunt vandaag nog {0} ideeën insturen.', st.d.over) })));
    if (!mag.length && !B.id) { box.append(kop, h('p', { class: 'hint', text: _t('Er kunnen nu geen ideeën ingestuurd worden.') })); return box; }
    const vb = { k: null, el: h('div', { class: 'id-vb' }) }, velden = h('div', { class: 'id-velden' });
    const proef = () => { const x = inzend(), n = Math.round(vol() * B.proef), y = { id: 'proef', ...x, titel: x.titel || _t('Naam van je idee'), n, vol: B.proef >= 1, status: '', at: Date.now(), wie: [{ uid: S.me.uid, naam: S.profile?.username || _t('Jij') }] }; if (vb.k) vb.k.zet(y); else { vb.k = kaart(y, true); vb.el.replaceChildren(vb.k.el); } };
    const veld = (t, ...k) => h('div', { class: 'id-veld' }, h('span', { class: 'id-lb', text: t }), ...k), inp = (key, max, ph, naam, rijen) => { const i = h(rijen ? 'textarea' : 'input', { class: 'inp', maxlength: max, rows: rijen || null, placeholder: ph, 'aria-label': naam, autocomplete: 'off' }); i.value = B[key]; i.oninput = () => { B[key] = i.value; proef(); }; return i; };
    const keus = (t, aan, f, ic) => h('button', { class: 'id-keus' + (aan ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!aan), onclick: f }, ic ? h('span', { class: 'mk-ic', html: ic }) : null, t);

    /* de zin van blokjes; een tik op een blokje klapt de keuzes eronder open */
    function zinV() {
      const z = h('div', { class: 'id-z' }), la = h('div', { class: 'id-la' }), blok = (t, wat, cls = '') => h('button', { class: 'id-b ' + cls + (B.la === wat ? ' open' : ''), type: 'button', 'aria-expanded': String(B.la === wat), text: t, onclick: () => { B.la = B.la === wat ? '' : wat; verf(); } });
      const kies = (o) => { Object.assign(B, o); verf(); proef(); };
      function verf() {
        const [d1, rest = ''] = ZIN[B.type].split('{0}'), [d2, d3 = ''] = rest.split('{1}'), heeftP = !!PARAM[B.type]; z.replaceChildren(...plat([d1.trim() ? blok(d1.trim(), 'type') : null, blok(nlNum(B.target), 'n', 'n'), d2.trim() ? blok(d2.trim(), 'type') : null, heeftP ? blok(B.param || PARAM[B.type], 'p', 'n') : null, d3.trim() ? blok(d3.trim(), 'type') : null, blok(B.met ? MET[B.met] : _t('+ met wie'), 'met', B.met ? '' : 'los'), blok(B.tijd ? TIJD[B.tijd] : _t('+ hoe vaak'), 'tijd', B.tijd ? '' : 'los')]));
        la.hidden = !B.la; if (B.la === 'type') la.replaceChildren(...Object.keys(ZIN).filter((t) => D.feedAan() || !t.startsWith('feed_')).map((t) => keus(fill(ZIN[t], '…', '…').replace(/\s+/g, ' '), B.type === t, () => kies({ type: t, target: BEGIN[t], param: '', la: '' }))));
        if (B.la === 'n') { const i = h('input', { class: 'inp id-n', type: 'number', min: 1, max: 100000, inputmode: 'numeric', 'aria-label': _t('Aantal') }); i.value = B.target; const zetN = (n) => { B.target = Math.max(1, Math.min(100000, Math.round(n) || 1)); z.querySelector('.id-b.n').textContent = nlNum(B.target); proef(); }; i.oninput = () => zetN(+i.value); const stp = (f) => { zetN(f(B.target)); i.value = B.target; }, s = () => (B.target >= 100 ? 10 : B.target >= 20 ? 5 : 1); la.replaceChildren(h('button', { class: 'id-keus', type: 'button', text: '−', 'aria-label': _t('Minder'), onclick: () => stp((n) => n - s()) }), i, h('button', { class: 'id-keus', type: 'button', text: '+', 'aria-label': _t('Meer'), onclick: () => stp((n) => n + s()) })); }
        if (B.la === 'p') { const i = h('input', { class: 'inp', maxlength: B.type === 'game_play' ? 40 : 8, placeholder: PARAM[B.type], 'aria-label': B.type === 'game_play' ? _t('Welke game') : B.type === 'msg_char' ? _t('Welk teken') : _t('Welke emoji') }); i.value = B.param; i.oninput = () => { B.param = i.value.trim(); z.querySelectorAll('.id-b.n')[1].textContent = B.param || PARAM[B.type]; proef(); }; la.replaceChildren(i); }
        if (B.la === 'met') la.replaceChildren(keus(_t('Maakt niet uit'), !B.met, () => kies({ met: 0, la: '' })), ...[1, 2].map((n) => keus(MET[n], B.met === n, () => kies({ met: n, la: '' })))); if (B.la === 'tijd') la.replaceChildren(keus(_t('Maakt niet uit'), !B.tijd, () => kies({ tijd: 0, la: '' })), ...[1, 2, 3].map((n) => keus(TIJD[n], B.tijd === n, () => kies({ tijd: n, la: '' }))));
      }
      verf(); return h('div', {}, z, la);
    }
    function fotoV() {
      const w = h('div', { class: 'id-foto-v' }), klaar = async (f) => { w.classList.add('bezig'); try { const p = await f(); if (!p) return; const url = await D.uploadMedia(p.blob, p.type); B.img = { url, w: p.w, h: p.h }; proef(); } catch (e) { toast(e?.message || _t('Uploaden mislukt.')); } finally { w.classList.remove('bezig'); verf(); } };
      const verf = () => { const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = file.files[0]; file.value = ''; if (f) klaar(() => D.shrinkPhoto(f)); } }); w.replaceChildren(...plat([B.img ? h('img', { src: D.klein(B.img.url), alt: _t('Jouw plaatje') }) : null, knop('ghost sm', B.img ? _t('Andere foto') : _t('Foto kiezen'), () => file.click(), FOTO), knop('ghost sm', _t('Zelf tekenen'), () => klaar(teken), PEN), B.img ? knop('ghost sm', _t('Weghalen'), () => { B.img = null; verf(); proef(); }, I.x) : null, file])); };
      verf(); return w;
    }
    /* hoe moeilijk: de knop loopt vloeiend mee met je vinger en glijdt pas bij loslaten naar de dichtstbijzijnde stand */
    function moeS() {
      const r = h('input', { type: 'range', min: 1, max: 3, step: 'any', 'aria-label': _t('Hoe moeilijk is hij?') }), kop = h('i', { class: 'id-smoel', 'aria-hidden': 'true', html: '<svg viewBox="0 0 40 40"><g class="id-oog"><circle cx="14" cy="17" r="2.600"/><circle cx="26" cy="17" r="2.600"/></g><path class="id-wb"/><path class="id-mond"/><path class="id-zweet" d="M33 5c2.500 3.500 3.500 5 3.500 6.500a3.500 3.500 0 0 1-7 0C29.500 10 30.500 8.500 33 5z"/></svg>' });
      const w = h('div', { class: 'id-moe' }, h('span', { class: 'id-baan', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), kop, r), lbl = [1, 2, 3].map((n) => h('button', { type: 'button', tabindex: -1, 'aria-hidden': 'true', text: MO[n], onclick: () => glij(n) }));
      let v = B.mo, loop = 0, laatst = 0, stand = B.mo;
      const zetM = (x) => {
        const s = x - v; v = Math.max(1, Math.min(3, x)); r.value = v; const p = (v - 1) / 2, q = v - 2, n = Math.round(v); w.style.setProperty('--p', p); w.style.setProperty('--mk', p < .5 ? mix('#3ccf8e', '#ffc93d', p * 2) : mix('#ffc93d', '#ff6a55', p * 2 - 1));
        kop.style.setProperty('--d', Math.max(-16, Math.min(16, s * 130)) + 'deg'); clearTimeout(laatst); laatst = setTimeout(() => kop.style.setProperty('--d', '0deg'), 70); kop.querySelector('.id-mond').setAttribute('d', `M13 ${26 + q * 1.5}Q20 ${27 - q * 7} 27 ${26 + q * 1.5}`); kop.querySelector('.id-wb').setAttribute('d', `M10 ${11 - q * .5}L17 ${11 + q * 2.6}M30 ${11 - q * .5}L23 ${11 + q * 2.6}`); kop.querySelector('.id-zweet').style.opacity = Math.max(0, Math.min(1, (v - 2.2) * 2));
        if (n !== stand && !stil()) kop.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 240, easing: 'ease-out' }); stand = n; B.mo = n; r.setAttribute('aria-valuetext', MO[n]); lbl.forEach((b, i) => b.classList.toggle('aan', i + 1 === n));
      };
      function glij(doel) { cancelAnimationFrame(loop); if (stil()) { zetM(doel); return; } const van = v, t0 = performance.now(), stap = (t) => { const k = Math.min(1, (t - t0) / 320), e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; zetM(k < 1 ? van + (doel - van) * e : doel); if (k < 1) loop = requestAnimationFrame(stap); }; loop = requestAnimationFrame(stap); }
      r.oninput = () => { cancelAnimationFrame(loop); zetM(+r.value); }; r.onchange = () => glij(Math.round(v)); r.onpointerdown = () => { cancelAnimationFrame(loop); w.classList.add('vast'); }; r.onpointerup = r.onpointercancel = r.onblur = () => w.classList.remove('vast');
      r.onkeydown = (e) => { const n = { ArrowRight: B.mo + 1, ArrowUp: B.mo + 1, ArrowLeft: B.mo - 1, ArrowDown: B.mo - 1, Home: 1, End: 3, PageUp: 3, PageDown: 1 }[e.key]; if (!n && n !== 0) return; e.preventDefault(); glij(Math.max(1, Math.min(3, n))); };
      zetM(B.mo); return h('div', {}, w, h('div', { class: 'id-moe-l' }, ...lbl));
    }
    function verfV() {
      const s = B.soort, uitleg = (ph) => veld(_t('Uitleg (mag leeg)'), inp('text', 600, ph, _t('Uitleg'), 2));
      const moe = () => h('div', { class: 'id-veld' }, h('span', { class: 'id-lb', text: _t('Hoe moeilijk is hij?') }), moeS());
      velden.replaceChildren(...plat([
        B.id ? null : h('div', { class: 'id-soorten', role: 'group', 'aria-label': _t('Waar is je idee voor?') }, ...mag.map((x) => h('button', { class: 'id-srt' + (s === x ? ' aan' : ''), type: 'button', 'aria-pressed': String(s === x), onclick: () => { B.soort = x; B.la = ''; verfV(); proef(); } }, h('span', { class: 'mk-ic', html: SOORT[x].ic }), h('b', { text: SOORT[x].t }), h('small', { text: SOORT[x].u })))),
        s === 'quest' ? [B.vrij ? veld(_t('Wat moet je doen?'), inp('text', 600, _t('Vertel in je eigen woorden wat je moet doen'), _t('Wat moet je doen?'), 3)) : veld(_t('Tik op een blokje om het te veranderen'), zinV()), h('button', { class: 'id-link', type: 'button', text: B.vrij ? _t('Toch met blokjes bouwen') : _t('Past het niet? Typ het zelf'), onclick: () => { B.vrij = !B.vrij; verfV(); proef(); } })] : null,
        veld(s === 'quest' ? _t('Naam van je quest') : s === 'badge' ? _t('Naam van de badge') : s === 'season' ? _t('Naam van de season') : _t('Naam van je idee'), inp('titel', 80, { quest: _t('Bijv. Kletskous'), shop: _t('Bijv. Een rand met een draak'), season: _t('Bijv. Diep in de zee'), giveaway: _t('Bijv. Win samen met een vriend'), badge: _t('Bijv. Nachtuil') }[s], _t('Naam'))),
        s === 'quest' ? moe() : null, s === 'shop' ? [veld(_t('Wat voor item is het?'), h('div', { class: 'id-keuzes' }, ...D.shopCats().map((c) => keus(c.t, B.cat === c.id, () => { B.cat = c.id; verfV(); proef(); }, c.ic)))), veld(_t('Foto of tekening (mag leeg)'), fotoV())] : null,
        s === 'season' ? [veld(_t('Thema'), inp('wat', 160, _t('Bijv. onder water, met haaien en schatten'), _t('Thema'))), veld(_t('Kleur van de season'), kl('kl'))] : null, s === 'badge' ? veld(_t('Hoe haal je hem?'), inp('wat', 160, _t('Bijv. 30 nachten na 12 uur online zijn'), _t('Hoe haal je hem?'))) : null, s === 'giveaway' ? veld(_t('Wat is er te winnen?'), inp('wat', 160, _t('Bijv. een maand Prime voor jou en een vriend'), _t('Wat is er te winnen?'))) : null,
        B.vrij && s === 'quest' ? null : uitleg(_t('Alles wat het team nog moet weten')) ]));
    }
    const kl = (key) => { const i = h('input', { type: 'color', class: 'id-kl', 'aria-label': _t('Kleur') }); i.value = B[key]; i.oninput = () => { B[key] = i.value; proef(); }; return i; };
    const kleurV = h('div', { class: 'id-veld' }), meer = h('details', { class: 'id-meer', open: !!B.b });
    function verfK() {
      const eigen = h('label', { class: 'id-eigen' + (KLEUREN.includes(B.a) ? '' : ' aan'), title: _t('Eigen kleur'), style: KLEUREN.includes(B.a) ? null : '--kk:' + B.a }, kl('a')); eigen.firstChild.addEventListener('change', verfK); kleurV.replaceChildren(h('span', { class: 'id-lb', text: _t('Kleur van je kaartje') }), h('div', { class: 'id-kleuren' }, ...KLEUREN.map((c) => h('button', { class: B.a === c ? 'aan' : '', type: 'button', style: '--kk:' + c, 'aria-label': _t('Kleur') + ' ' + c, 'aria-pressed': String(B.a === c), onclick: () => { B.a = c; verfK(); proef(); } })), eigen));
      const over = h('input', { type: 'checkbox' }); over.checked = !!B.b; over.onchange = () => { B.b = over.checked ? '#ff8a3d' : ''; verfK(); proef(); }; const sch = h('input', { type: 'range', min: 0, max: 100, class: 'id-schuif', 'aria-label': _t('Bekijk je kaartje met weinig of veel stemmen') }); sch.value = B.proef * 100; const zetS = () => { B.proef = sch.value / 100; sch.style.setProperty('--p', sch.value + '%'); proef(); }; sch.oninput = zetS; sch.style.setProperty('--p', sch.value + '%');
      meer.replaceChildren(...plat([h('summary', { text: _t('Meer opties') }), h('label', { class: 'up-check rs-opt' }, over, h('span', { class: 'item-text' }, h('b', { text: _t('Kleur verandert door stemmen') }), h('small', { text: _t('Hoe meer stemmen, hoe meer de tweede kleur.') }))), B.b ? h('div', { class: 'id-over' }, h('span', { text: _t('Weinig stemmen') }), h('i', { style: `background:linear-gradient(90deg,${B.a},${B.b})` }), h('span', { text: _t('Veel stemmen') }), kl('b')) : null, h('div', { class: 'id-veld' }, h('span', { class: 'id-lb', text: _t('Bekijk je kaartje met weinig of veel stemmen') }), sch)])); const kb = meer.querySelector('.id-over .id-kl'); if (kb) kb.addEventListener('change', verfK);
    }
    const go = h('button', { class: 'glow id-go', type: 'button', text: B.id ? _t('Opslaan') : _t('Insturen'), disabled: !B.id && st.d.over < 1, onclick: async () => {
      const x = inzend(); if (x.titel.length < 3) { toast(_t('Geef je idee een naam van minstens 3 letters.')); velden.querySelector('.inp[aria-label="' + _t('Naam') + '"]')?.focus(); return; } if (x.soort === 'shop' && !B.cat) { toast(_t('Kies wat voor item het is.')); return; }
      go.disabled = true; try { const r = await api(B.id ? 'pas' : 'plaats', { ...x, id: B.id || undefined }), nieuw = !B.id; B = leeg(); st.open = false; st.f = 'alles'; st.rij = [r.id]; zet(r); toast(nieuw ? _t('Je idee staat erbij. Je eigen stem telt al mee.') : _t('Opgeslagen.')); R?.wijs(r.id); } catch (e) { toast(fout(e)); go.disabled = false; }
    } });
    verfV(); verfK(); proef(); box.append(kop, h('div', { class: 'id-twee' }, velden, h('aside', { class: 'id-rechts' }, h('span', { class: 'id-lb', text: _t('Zo komt hij eruit te zien') }), vb.el, kleurV, meer, go, !B.id && st.d.over < 1 ? h('p', { class: 'hint', text: _t('Je ideeën van vandaag zijn op. Morgen kun je weer insturen.') }) : null))); return box;
  }

  /* zelf een plaatje tekenen */
  function teken() {
    return new Promise((ok) => {
      const W = 720, H = 480, c = h('canvas', { class: 'id-doek', width: W, height: H, 'aria-label': _t('Tekenvlak') }), g = c.getContext('2d'), lijnen = []; let nu = null, kl = '#1b1f3b', dik = 8, uit = null;
      const alles = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; for (const l of lijnen) { g.strokeStyle = l.kl; g.lineWidth = l.dik; g.beginPath(); l.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (l.p.length === 1) g.lineTo(l.p[0][0] + .1, l.p[0][1]); g.stroke(); } }, pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
      c.onpointerdown = (e) => { e.preventDefault(); c.setPointerCapture(e.pointerId); nu = { kl, dik, p: [pt(e)] }; lijnen.push(nu); alles(); }; c.onpointermove = (e) => { if (!nu) return; for (const q of e.getCoalescedEvents?.() || [e]) nu.p.push(pt(q)); alles(); }; c.onpointerup = c.onpointercancel = () => { nu = null; }; alles();
      const kleuren = h('div', { class: 'id-kleuren' }), vk = () => { const rij = ['#1b1f3b', '#e0563b', '#ffb53d', '#2f9e55', '#2f77dc', '#8a4be0', '#ff7ab8', '#ffffff'], e = h('label', { class: 'id-eigen' + (rij.includes(kl) ? '' : ' aan'), title: _t('Eigen kleur'), style: rij.includes(kl) ? null : '--kk:' + kl }), i = h('input', { type: 'color', class: 'id-kl', 'aria-label': _t('Eigen kleur') }); i.value = kl; i.oninput = () => { kl = i.value; }; i.onchange = vk; e.append(i); kleuren.replaceChildren(...rij.map((k) => h('button', { class: kl === k ? 'aan' : '', type: 'button', style: '--kk:' + k, 'aria-label': k === '#ffffff' ? _t('Gum') : _t('Kleur') + ' ' + k, onclick: () => { kl = k; vk(); } })), e); }; vk();
      const d = h('input', { type: 'range', min: 2, max: 48, class: 'id-schuif', 'aria-label': _t('Dikte') }); d.value = dik; d.oninput = () => { dik = +d.value; d.style.setProperty('--p', (dik - 2) / 46 * 100 + '%'); }; d.oninput();
      openDialog(h('div', { class: 'id-teken' }, h('h3', { text: _t('Teken je idee') }), c, kleuren, d, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Stap terug'), onclick: () => { lijnen.pop(); alles(); } }), h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }), h('button', { class: 'glow', type: 'button', text: _t('Klaar'), onclick: () => { if (!lijnen.length) { closeDialog(); return; } c.toBlob((b) => { uit = b && { blob: b, type: 'image/jpeg', w: W, h: H }; closeDialog(); }, 'image/jpeg', .9); } }))));
      D.bijSluiten(() => ok(uit));
    });
  }

  /* ---------- de pagina ---------- */
  function build() {
    const box = h('div', { class: 'qst mk qs id' }), kaarten = new Map(); clearInterval(tik);
    let el2 = null, lampId = '';
    const past = (x) => (st.f === 'mijn' ? x.mijn : st.f === 'alles' || x.soort === st.f), mijn = () => st.d.ideas.filter((x) => x.mijn), zicht = () => st.d.ideas.filter((x) => past(x) && (x.status !== 'klaar' || st.f === 'mijn') && (x.status !== 'nee' || st.f === 'mijn'));
    const orden = () => { const l = zicht().sort((a, b) => (st.nieuw ? b.at - a.at : b.n - a.n || b.at - a.at)).map((x) => x.id); st.rij = l; };
    const top = () => st.d.ideas.filter((x) => !x.status || x.status === 'bezig').sort((a, b) => b.n - a.n || b.at - a.at)[0];
    function frame() {
      const f = { focus: h('div', { class: 'id-focus' }), knoppen: h('div', { class: 'id-filters', role: 'group', 'aria-label': _t('Welke ideeën') }), grid: h('div', { class: 'qs-grid id-grid' }), leeg: h('p', { class: 'mk-leeg' }), erin: h('section', { class: 'id-erin' }) };
      f.lamp = h('button', { class: 'id-lamp', type: 'button', html: LAMP, 'aria-label': _t('Laat een willekeurig idee zien'), title: _t('Laat een willekeurig idee zien'), onclick: () => { const l = st.d.ideas.filter((x) => (!x.status || x.status === 'bezig') && x.id !== lampId); if (!l.length) return; lampId = l[Math.floor(Math.random() * l.length)].id; focus(true); flits(); } });
      f.vonk = h('div', { class: 'id-vonken', 'aria-hidden': 'true' }, ...Array.from({ length: 16 }, (_, i) => h('i', { style: `--l:${(i * 37) % 100}%;--t:${5 + (i * 7) % 6}s;--d:-${(i * 13) % 9}s;--m:${3 + i % 4}px` })));
      f.sc = h('section', { class: 'id-toneel' }, h('div', { class: 'id-sterren', 'aria-hidden': 'true' }), h('div', { html: HEUVEL, class: 'id-h' }), f.lamp, f.vonk, h('div', { class: 'id-tekst' }, h('div', { class: 'mk-h' }, h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') }), h('h2', { text: _t('Ideeën') })), h('p', { text: _t('Wat mist er nog in Sparks? Jij bedenkt, iedereen stemt.') }), f.focus, h('button', { class: 'glow', type: 'button', text: _t('Idee insturen'), onclick: maak })));
      box.replaceChildren(f.sc, f.knoppen, f.grid, f.leeg, f.erin); return f;
    }
    const flits = () => { if (!el2 || stil()) return; el2.sc.classList.remove('flits'); void el2.sc.offsetWidth; el2.sc.classList.add('flits'); };
    function focus(anim) {
      const uit = lampId && el(lampId), x = uit || top(), f = el2.focus, sleutel = x ? x.id + x.n + (uit ? 1 : 0) : ''; if (f.dataset.k === sleutel) return; f.dataset.k = sleutel; f.classList.toggle('nieuw', false); if (anim) { void f.offsetWidth; f.classList.add('nieuw'); }
      f.replaceChildren(...(x ? [h('small', { text: uit ? _t('Uit de lamp') : _t('Nu het populairst') }), h('button', { class: 'id-ft', type: 'button', 'data-user-text': '', text: x.titel, onclick: () => toon(el(x.id) || x) }), h('span', { class: 'id-fw' }, wie(x), h('span', { text: x.n === 1 ? _t('1 stem') : _t('{0} stemmen', nlNum(x.n)) }))] : [h('small', { text: _t('Nog geen ideeën') }), h('b', { class: 'id-ft', text: _t('Bedenk jij de eerste?') })]));
    }
    function filters() {
      const er = new Set(st.d.ideas.filter((x) => !['klaar', 'nee'].includes(x.status)).map((x) => x.soort)), l = [['alles', _t('Alles')], ...Object.keys(SOORT).filter((s) => er.has(s)).map((s) => [s, SOORT[s].m]), ...(mijn().length ? [['mijn', _t('Van mij')]] : [])]; if (!l.some(([k]) => k === st.f)) st.f = 'alles';
      const s = l.map(String).join('|') + st.f + st.nieuw; if (el2.knoppen.dataset.k === s) return; el2.knoppen.dataset.k = s; el2.knoppen.replaceChildren(...l.map(([k, t]) => h('button', { class: 'id-f' + (st.f === k ? ' aan' : ''), type: 'button', 'aria-pressed': String(st.f === k), text: t, onclick: () => { st.f = k; orden(); verf(); } })), knop('id-f id-srtk', st.nieuw ? _t('Nieuwste eerst') : _t('Meeste stemmen eerst'), () => { st.nieuw = !st.nieuw; orden(); verf(); }, OM));
    }
    function verf() {
      if (!st.d) { el2 = null; kaarten.clear(); box.replaceChildren(h('div', { class: 'mk-h' }, h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') }), h('h2', { text: _t('Ideeën') })), h('p', { class: 'hint', text: st.uit ? _t('Ideeën staan nog niet op de server.') : st.fout || _t('Laden…') })); return; }
      if (st.open) { if (box.firstChild?.classList.contains('id-bouw') && box.firstChild._van === B) return; const b = bouwer(); b._van = B; el2 = null; kaarten.clear(); box.replaceChildren(b); box.closest('.pane')?.parentElement?.scrollTo?.({ top: 0 }); return; }
      if (!el2) { el2 = frame(); orden(); } filters(); focus(); el2.sc.style.setProperty('--licht', Math.min(1, .3 + (st.d.week || 0) / (vol() * 5)).toFixed(2)); el2.sc.classList.toggle('vol', st.d.ideas.some((x) => x.vol && !x.status));
      const z = new Map(zicht().map((x) => [x.id, x])), oud = new Set(st.rij); st.rij = [...[...z.keys()].filter((id) => !oud.has(id)), ...st.rij.filter((id) => z.has(id))];
      for (const id of kaarten.keys()) if (!z.has(id)) { kaarten.get(id).el.remove(); kaarten.delete(id); } st.rij.forEach((id, i) => { let k = kaarten.get(id); if (k) k.zet(z.get(id)); else { k = kaart(z.get(id)); k.el.style.setProperty('--i', Math.min(i, 12)); kaarten.set(id, k); } });
      const nu = [...el2.grid.children].map((e) => e._id).join(), els = st.rij.map((id) => { const e = kaarten.get(id).el; e._id = id; return e; }); if (nu !== st.rij.join()) el2.grid.replaceChildren(...els);
      el2.leeg.hidden = !!els.length; el2.leeg.textContent = st.f === 'mijn' ? _t('Je hebt nog niets ingestuurd.') : _t('Hier staan nog geen ideeën. Stuur de eerste in!');
      const kl = st.f === 'mijn' ? [] : st.d.ideas.filter((x) => x.status === 'klaar' && past(x)).sort((a, b) => (b.klaarAt || 0) - (a.klaarAt || 0)), ks = kl.map((x) => x.id).join(); el2.erin.hidden = !kl.length; if (el2.erin.dataset.k !== ks) { el2.erin.dataset.k = ks; el2.erin.replaceChildren(h('h3', { text: _t('Zit erin') }), h('p', { class: 'hint', text: _t('Deze ideeën zijn echt gemaakt.') }), h('div', { class: 'id-erin-l' }, ...kl.map((x) => { const e = h('button', { class: 'id-er', type: 'button', onclick: () => toon(x) }, h('span', { class: 'mk-ic', html: SOORT[x.soort]?.ic || LAMP_IC }), h('span', {}, h('b', { 'data-user-text': '', text: x.titel }), h('small', { text: _t('Bedacht door {0}', x.wie.map((w) => w.naam).filter(Boolean).join(' & ') || '?') }))); kleur(e, x.kleur, 1); return e; }))); }
      if (st.wil) { const id = st.wil; openId(id); }
    }
    R = { box, kaarten, verf, flits, werk: (x) => { kaarten.get(x.id)?.zet(x); if (el2) { focus(); el2.sc.style.setProperty('--licht', Math.min(1, .3 + (st.d.week || 0) / (vol() * 5)).toFixed(2)); } }, wijs: (id) => requestAnimationFrame(() => { const k = kaarten.get(id); if (!k) return; k.el.scrollIntoView({ block: 'center', behavior: stil() ? 'auto' : 'smooth' }); k.el.classList.add('wijs'); setTimeout(() => k.el.classList.remove('wijs'), 2600); }) };
    verf(); if (Date.now() - st.at > 5000) laad(); tik = setInterval(() => { if (!box.isConnected) { clearInterval(tik); if (R?.box === box) R = null; return; } if (!document.hidden && !st.open && !st.stemt.size) laad(); }, 60000);
    return box;
  }
  return { build, laad, kan, chatKaart, zin, SOORT, STAND, MO, vers: () => Date.now() - st.at > 120000, open: (id) => { st.open = false; if (R?.box.isConnected && kan()) openId(id); else { st.wil = id; D.naar(); if (kan()) R?.verf(); } }, weg: () => { st.d = null; st.at = 0; st.rij = []; st.f = 'alles'; st.open = false; B = leeg(); } };
}
