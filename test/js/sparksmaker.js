/* De Sparks-editor: zelf een cosmetic ontwerpen (Sparks -> Maken).
   Dit hoort bij js/app.js en wordt pas geladen als je het nodig hebt. A = wat het van app.js gebruikt (zie MAKER_A daar): heeft een stuk hier iets
   nieuws uit app.js nodig, zet het dan op beide plekken erbij. Wat in app.js met let staat en verandert, lees je hier als A.naam. */
export default function (A) {
  const {
    _t, _ta, _df, _x, lang, pbCall, ZM, zrect, createEmojiPicker, zeker, IS_MOBILE, h, I, PROF, gradFor, avatar, toast, S, accepted, otherId, otherName, MAX_UP, uploadMedia, 
    pfNodes, nlNum, spaPb, spaSparks, tierFits, tierForRar, tierPicker, SHOP_CATS, shopCat, shopPrice, fxTry, fxHex, fxRgb, fxLum, fxContrast, fxMix, fxNum, ART_URL, ART_SLOT, 
    PT_VAR, ptAnchors, ptFlow, BD_WIDE, artDims, artSet, TY_FONTS, TY_FONT_KEYS, EL_PT, EL_VL_RE, EL_P, EL_KIND, EL_DEF, EL_SUB, EL_SUBOF, EL_ART, EL_PAD, elCanvas, EL_FXK, 
    elNoFx, elClean, elCss, EL_PT_SVG, ptOf, applyProfileTheme, fxEnsure, schClean, SCH_VARS, paintBubble, saClean, saApply, sbClean, sbStyle, FX_TEMPLATES, FX_WHAT, CR, 
    ED_SCHEMA, CR_SLOTS, studio, crData, crFrom, crCat, crRange, crArt, CR_DEMO, DRAFT_MAX, draftTx, draftList, draftDel, draftOpen, draftFromCloud, samWaar, crAct, crSlots, 
    TPL_DIR, crcHsv, crcClose, crcOpen, crToastSoft, aiLog
  } = A;
// de stroken meten (in het voorbeeldprofiel van de editor): een strook begint halverwege de ruimte tussen twee onderdelen
function ptBands(host) {
  const W = host.clientWidth || 1, A = ptAnchors(host), pm = (y) => Math.max(0, Math.min(5000, Math.round(y * 1000 / W)));
  const ks = Object.keys(A).sort((x, y) => A[x][0] - A[y][0]), b = [['top', 0, 0]];
  ks.forEach((k, i) => { const t = A[k][0], y0 = Math.max(b[b.length - 1][1], pm(i ? (A[ks[i - 1]][1] + t) / 2 : t - 8)); b.push([k, y0, pm(t)]); });
  return b;
}
// pb304: in de lijst bij Lagen staan deze ingeklapt onder hun hoofdonderdeel
const EL_NEST = { profile_theme: { vakmuziek: 'muziek', vakbadges: 'badges', vaklinks: 'links', bericht: 'knoppen', vriend: 'knoppen', sluiten: 'knoppen', kopmuziek: 'kopjes', kopbadges: 'kopjes', koplinks: 'kopjes' },
  music_skin: { tijdnu: 'tijd', tijdtot: 'tijd', voortgang: 'balk' } };
function elTargets(root, cat, real) {
  const out = [];
  for (const [id, , , live, mini] of EL_DEF[cat] || []) for (const x of (cat === 'site_theme' && !real ? mini : live) || []) {
    if (x === '' || x.startsWith('::')) { out.push([id, root]); continue; }
    try { root.querySelectorAll(x.startsWith('>') ? ':scope ' + x : x).forEach(n => out.push([id, n])); } catch { /* selector die hier niet kan */ }
  }
  return out;
}
const EL_NOFX_WHY = _ta({ avatar: 'Voor je avatar maak je daarvoor een profielrand.', muziek: 'Voor je muziekstatus maak je daarvoor een muziekstatus-skin.' }, 'avatar', 'muziek');
// pb125: welke kleuren onder een tekening liggen (achtergrond en tweede kleur): die volgen de tekening, voor leesbare tekst
const CR_BASE = { pt: ['achtergrond', 'achtergrond2'], sch: ['achtergrond', 'achtergrond2'], cb: ['kleur', 'kleur2'], ms: ['achtergrond', 'achtergrond2'], gs: ['achtergrond', 'achtergrond2'], sa: ['kleur', 'kleur2'] };
const crRand = () => '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
// pb284: schuift de profielachtergrond mee, dan in het voorbeeldprofiel meten waar de onderdelen staan (zie ptBands)
async function crFlowB(cat, data) {
  const a = cat === 'profile_theme' && data?.art;
  if (!a) return data;
  if (a.m !== 'mee') { if (a.b || a.v) { data.art = { ...a }; delete data.art.b; delete data.art.v; } return data; }
  const b = await crBandsOf(cat, data), v = {};
  for (const x of Object.keys(a.v || {})) { const vb = await crBandsOf(cat, data, { [x]: true }); if (vb) v[x] = { ...a.v[x], b: vb }; }   // pb286
  // pas aan het eind een nieuw object (artClean onthoudt een tekening per object: een object dat daarna nog verandert, zou oud blijven)
  const out = { ...a }; delete out.v;
  if (b) out.b = b;
  if (Object.keys(v).length) out.v = v;
  data.art = out;
  return data;
}
// de stroken van het voorbeeldprofiel (demo = een variant, zie CR_DEMO_V), of null
async function crBandsOf(cat, data, demo) {
  const sc = crScene(cat, { demo }), probe = h('div', { class: 'cr-scene-probe', 'aria-hidden': 'true' }, sc.el);
  document.body.append(probe);
  try { await Promise.race([sc.render(data), new Promise(r => setTimeout(r, 4000))]); const t = sc.root(); return t ? ptBands(t) : null; }
  catch { return null; } finally { probe.remove(); }
}
// pb286: het begin van een variant: je gewone tekening, per strook uitgerekt naar dat soort profiel (S2 = het tekenvlak van de variant)
async function crWarpVar(cat, v, S2) {
  const base = v.art, data = crData(cat, v);
  const [bb, vb] = [await crBandsOf(cat, data), await crBandsOf(cat, data, S2.demo)];
  if (!bb || !vb) return null;
  const img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = base.u; });
  const n = base.f || 1, fw = img.naturalWidth / n, px = fw / 1000, Hb = img.naturalHeight, Hv = Math.round(S2.h * fw / S2.w);
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = Hv;
  const x = c.getContext('2d');
  bb.forEach(([k, y0], i) => {
    const j = vb.findIndex(q => q[0] === k); if (j < 0) return;
    const s0 = y0 * px, s1 = Math.min(Hb, i + 1 < bb.length ? bb[i + 1][1] * px : Hb), d0 = vb[j][1] * px, d1 = Math.min(Hv, j + 1 < vb.length ? vb[j + 1][1] * px : Hv);
    if (s1 - s0 >= 1 && d1 - d0 >= 1) x.drawImage(img, 0, s0, c.width, s1 - s0, 0, d0, c.width, d1 - d0);
  });
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), url = URL.createObjectURL(blob);
  try { return await studio().fromImage(url, S2.w, S2.h, n, { fps: base.fps, a: base.a, s: base.s }); } finally { setTimeout(() => URL.revokeObjectURL(url), 3000); }
}
// pb125: tekeningen die nog alleen in je browser staan (blob:) uploaden; geeft de effect-data met de echte adressen terug
async function crUpload(cat, v) {
  const data = crData(cat, v);
  for (const [k] of crSlots(cat)) {
    const ek = k[0] === '@' ? k.slice(1) : '', vx = k[0] === '~' ? k.slice(1) : '', a = ek ? data.el?.[ek]?.art : vx ? data.art?.v?.[vx] : data[k];   // pb153b: ook de tekeningen op onderdelen (pb286: en de varianten)
    if (!a || !a.u.startsWith('blob:')) continue;
    const blob = await (await fetch(a.u)).blob();
    if (blob.size > MAX_UP) throw new Error(_t('Je tekening is te groot om te uploaden (max. 10 MB). Gebruik minder frames.'));
    const url = await uploadMedia(blob, 'image/png');
    if (!ART_URL.test(url)) throw new Error(_t('De opslag gaf geen PNG-plaatje terug. Vraag een beheerder om de upload-instelling van Cloudinary te controleren.'));
    if (ek) data.el[ek].art = { ...a, u: url }; else if (vx) data.art.v[vx] = { ...a, u: url }; else data[k] = { ...a, u: url };
    v[k] = { ...a, u: url };   // bij een tweede poging niet opnieuw uploaden
  }
  return crFlowB(cat, data);
}

/* ---------- pb156: de echte weergave in de editor ----------
   Alles, het voorbeeld rechtsboven, de stap Gegevens en het onderdeel op zijn tekenvlak laten het ontwerp zien zoals het echt in Infinitum staat:
   je eigen profielvenster, een echte chat, de echte zijbalk of het hele scherm. Dat gebeurt in een eigen documentje (iframe, zelfde site) met
   dezelfde CSS als de app, zodat ook regels voor de hele pagina (licht/donker, het kleurenschema) precies kloppen. De inhoud bouwt de app zelf
   (pfNodes, avatar, chatwolk, enz.); je eigen uitgeruste items blijven staan, alleen het ontwerp van deze categorie komt erover.
   Een scène heeft een vaste maat (SCENE_SIZE, profiel: de hoogte van het venster) en wordt verkleind getoond (scale). */
const SCENE_SIZE = { site_theme: [1280, 800], chat_bubble: [760, 560], sidebar_anim: [340, 520] };
const SCENE_PF = ['profile_theme', 'profile_border', 'sparks_badge', 'music_skin', 'game_skin'];
const SCENE_ROOT = { profile_theme: '#dlg > .dlg-in', profile_border: '.pf-row > .avatar', sparks_badge: '.sb-badge', music_skin: '.pf-track', game_skin: '.gam-card',
  chat_bubble: '.bubble.cr-me', sidebar_anim: '.item.cr-me', site_theme: ':root' };
// fn() bouwen terwijl jouw profiel even het ontwerp van categorie `cat` draagt (alles gaat in één keer, dus niemand anders ziet het)
function crWith(cat, data, fn) {
  const me = CR_DEMO;   // pb280f: het voorbeeldprofiel, niet jouw eigen profiel
  if (cat === 'site_theme') return fn();
  const made = !PROF[me], p = PROF[me] || (PROF[me] = { username: _t('Jij') });
  const old = p.cosmetics;
  p.cosmetics = { ...(old || {}), [cat]: { data } };
  try { return fn(); } finally { if (made) delete PROF[me]; else p.cosmetics = old; }
}
const crFriend = () => { const f = A.CR_ANON ? null : accepted()[0]; return f ? { uid: otherId(f), name: otherName(f) } : { uid: 'cr-vriend', name: _t('Sam') }; };
// pb285: v = een ander soort voorbeeldprofiel (Preview): { badges2, biolang, links2, nobio, nostatus, nodev, nomuziek, nolinks }
const CR_DEMO_V = [['badges2', '2 rijen badges'], ['links2', '2 rijen links'], _ta(['biolang', 'Lange bio'], 1), _ta(['nobio', 'Geen bio'], 1), _ta(['nostatus', 'Geen status'], 1), _ta(['nodev', 'Geen apparaat'], 1), _ta(['nomuziek', 'Geen muziek'], 1), _ta(['nolinks', 'Geen links'], 1)];
function crDemoProf(cat, data, v = {}) {
  const t = new Date(Date.now() - 400 * 864e5);
  return { username: _t('Voorbeeld'), tier: 'prime', createdAt: { toDate: () => t, toMillis: () => +t },
    bio: v.nobio ? '' : v.biolang ? _t('Hier staat je bio. Sommige mensen schrijven hier veel meer: over wat ze leuk vinden, waar ze vandaan komen, welke muziek ze luisteren en waarom je ze een bericht moet sturen.') : _t('Hier staat je bio.'),
    status: v.nostatus ? '' : _t('Hier staat je status.'),
    links: v.nolinks ? [] : v.links2 ? ['voorbeeld.nl', 'mijnsite.nl', 'youtube.com', 'twitch.tv', 'github.com', 'spotify.com'] : ['voorbeeld.nl'],
    activity: v.nomuziek ? null : { k: 'music', t: _t('Titel van het nummer'), a: _t('Artiest'), at: Date.now() - 84000, d: 221000, p: 0, pl: true },
    cosmetics: { [cat]: { data } } };
}
function crSceneProfile(cat, data, v = {}) {
  const me = CR_DEMO, had = Object.prototype.hasOwnProperty.call(PROF, me), old = PROF[me], d = PROF[me] = crDemoProf(cat, data, v);
  return (() => { try {
    const din = h('div', { class: 'dlg-in' }, ...pfNodes(me, d, { mine: true, demo: true, game: cat === 'game_skin' }));
    // pb166: anderen zien bij jou Vriend toevoegen of Bericht: hier allebei als voorbeeld, zodat je ze ook kunt zien en slepen
    // pb284c: ook de regel met het apparaat (bij echte profielen meestal te zien), zodat je daar ook op kunt tekenen
    const dev = din.querySelector('.pf-dev'); if (dev && !v.nodev) { dev.hidden = false; dev.replaceChildren(h('i', { class: 'sdot pf-dev-ic s-online', 'data-dev': 'desktop' }), h('span', { text: _t('Computer · Windows') })); }
    if (v.badges2) { const ch = din.querySelector('.pf-badges .chips'), b0 = ch?.lastElementChild;   // pb285: meer badges, zodat ze op 2 rijen staan
      if (b0) for (const t of [_t('Moderator'), _t('Streakr'), _t('Sparks'), _t('Muziek'), _t('Vroege vogel')]) { const c = b0.cloneNode(true), lb = c.querySelector('b') || c; lb.textContent = t; ch.append(c); } }
    din.querySelector('.dlg-actions .pf-close')?.before(h('button', { class: 'btn-ok pf-friend', type: 'button', text: _t('Vriend toevoegen') }), h('button', { class: 'btn-ok pf-msg', type: 'button', text: _t('Bericht') }));
    if (cat !== 'profile_theme') din.classList.add('pf-kort', 'pf-ruim');   // dezelfde korte indeling als in het echt; een thema ontwerp je op de gewone indeling (pfVast), en een kaartje op de gewone hoogte
    const pt = ptOf(d); if (pt) applyProfileTheme(din, pt);
    if (cat === 'sparks_badge') {   // de badge zoals op je profiel (achteraan bij Badges), met voorbeeldcijfers: de echte komen van de server
      const b = sbClean(data), old = din.querySelector('.sb-badge');
      const el = b ? h('button', { class: 'badge sb-badge', type: 'button' }, h('span', { class: 'bd-ic', text: '✦' }), h('b', { text: _t('Sparks') }), h('small', { text: '1.250 · #12' })) : null;
      if (el) sbStyle(el, b);
      if (old) { if (el) old.replaceWith(el); else old.remove(); }
      else if (el) { const chips = din.querySelector('.pf-badges .chips'); if (chips) chips.append(el); else din.querySelector(':scope > .pf-bio, .pf-dev')?.after(h('div', { class: 'pf-sec pf-badges' }, h('h4', { text: _t('Badges') }), h('div', { class: 'chips' }, el))); }
    }
    return h('dialog', { id: 'dlg', class: 'wide cr-scene-dlg', open: '' }, din);
  } finally { if (had) PROF[me] = old; else delete PROF[me]; } })();
}
function crSceneItem(uid, name, last, extra) {
  return h('button', { class: 'item' + (extra || ''), type: 'button' }, h('span', { class: 'av-wrap', style: '--s:42px' }, avatar(uid, name, 42, true, true), h('i', { class: 'dot s-online' })),
    h('span', { class: 'item-text' }, h('b', { text: name }), h('small', { text: last })));
}
// pb280f: je eigen kaart linksboven (de knoppen van de echte app), maar met het voorbeeldprofiel
function crMeCard(uid, name) {
  const c = document.querySelector('.sidebar > .me')?.cloneNode(true);
  if (!c) return null;
  c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  c.querySelector('.me-name')?.replaceChildren(name);
  const av = c.querySelector('.me > span:first-child');
  if (av) av.replaceChildren(h('span', { class: 'av-wrap', style: '--s:46px' }, avatar(uid, name, 46, true, true), h('i', { class: 'dot s-online' })));
  if (A.CR_ANON) { c.querySelectorAll('.acts, .me-act').forEach(n => n.remove()); c.querySelector('.status-pill')?.replaceChildren(h('i', { class: 'sdot s-online' }), _t('Online')); }   // niet je eigen status, game of muziek
  return c;
}
function crSceneSidebar(cat, data, full) {
  const me = CR_DEMO, myName = _t('Jij'), fr = crFriend();
  const meCard = crMeCard(me, myName) || h('div', { class: 'me' }, h('span', { class: 'av-wrap', style: '--s:46px' }, avatar(me, myName, 46, true, true)), h('div', { class: 'me-text' }, h('span', { class: 'me-name', text: myName })));
  const list = h('div', { class: 'side-list', id: 'sideList' });
  if (cat === 'sidebar_anim') {   // zo zien anderen jouw chat in hun lijst (en jij je eigen kaart linksboven)
    const mine = crSceneItem(me, myName, _t('Zo zien anderen jouw chat'), ' cr-me');
    const a = saClean(data); saApply(mine, a); saApply(meCard, a);
    list.append(crSceneItem(fr.uid, fr.name, _t('Hoi! 👋')), mine, crSceneItem('cr-b', _t('Robin'), _t('Tot zo')));
  } else list.append(crSceneItem(fr.uid, fr.name, _t('Jij: Goed! En jij?'), ' active'), crSceneItem('cr-b', _t('Robin'), _t('Tot zo')), crSceneItem('cr-c', _t('Noor'), _t('Haha ja')));
  return h('aside', { class: 'sidebar panel' }, meCard, h('div', { class: 'flowline' }), h('h3', { class: 'side-title', text: _t('Directe berichten') }), list,
    h('div', { class: 'app-ver', text: _t('Infinitum') }));
}
function crSceneChat(cat, data) {
  const me = CR_DEMO, fr = crFriend();
  const t = _df({ hour: '2-digit', minute: '2-digit' }).format(new Date());
  const bub = (uid, ...kids) => { const b = h('div', { class: 'bubble' }, ...kids); b.dataset.bub = uid; crWith(cat, data, () => paintBubble(b)); return b; };
  const msg = (mine, b, first) => h('div', { class: 'msg ' + (mine ? 'mine' : 'theirs') + (first ? '' : ' grouped') },
    !mine ? h('div', { class: 'msg-av' }, first ? avatar(fr.uid, fr.name, 34, true, true) : null) : null,
    h('div', { class: 'msg-body' }, first ? h('div', { class: 'meta' }, !mine ? h('b', { text: fr.name }) : null, h('time', { text: t })) : null, h('div', { class: 'bwrap' }, b)));
  const special = bub(me, _t('Kijk, mijn nieuwe chatwolk! '), h('a', { href: 'https://infinitum.chat', target: '_blank', rel: 'noopener', text: 'infinitum.chat' }), h('small', { class: 'edited', text: _t(' (bewerkt)') }));
  special.classList.add('cr-me');
  return h('main', { class: 'main panel', id: 'main' },
    h('div', { class: 'chat-head', id: 'chatHead' }, h('span', { class: 'av-wrap', style: '--s:42px' }, avatar(fr.uid, fr.name, 42, true, true), h('i', { class: 'dot s-online' })),
      h('div', { class: 'grow' }, h('h2', { text: fr.name }), h('small', { text: _t('Online') }))),
    h('div', { class: 'msgs', id: 'msgList' }, h('div', { class: 'day', text: _t('Vandaag') }),
      msg(false, bub(fr.uid, _t('Hoi! Hoe gaat het? 👋')), true), msg(false, bub(fr.uid, _t('Heb je mijn bericht gezien?')), false),
      msg(true, bub(me, _t('Goed! En met jou?')), true), msg(true, special, false)),
    h('div', { class: 'composer' }, h('button', { class: 'icon-btn attach add-btn', type: 'button', html: I.plus || '+' }), h('button', { class: 'icon-btn attach emoji-btn', type: 'button', html: I.smile || '☺' }),
      h('div', { class: 'box' }, h('textarea', { rows: 1, placeholder: _t('Bericht aan {0}', fr.name), tabindex: '-1' })), h('button', { class: 'glow send', type: 'button', html: I.send || '➤' })));
}
function crSceneApp(cat, data) {
  const top = document.querySelector('.topbar')?.cloneNode(true) || h('header', { class: 'topbar panel' }, h('nav', { class: 'tabs', id: 'tabs' }, h('button', { class: 'tab active', text: _t("DM's") })));
  top.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'dms'));
  top.querySelectorAll('[hidden]').forEach(n => n.hidden = true);
  if (A.CR_ANON) top.querySelectorAll('.admin-btn, .unread, .badge').forEach(n => n.remove());
  return h('div', { id: 'app', class: 'app', 'data-view': 'main', 'data-chat': '1' }, top, crSceneSidebar(cat, data), crSceneChat(cat, data));
}
function crScene(cat, opt = {}) {
  const [W0, H0] = opt.w ? [opt.w, opt.h || 0] : SCENE_SIZE[cat] || [588, 0];   // pb279: opt.w/h = een ander scherm (telefoon in het voorbeeld)
  const frame = h('iframe', { class: 'cr-scene-f', title: _t('Voorbeeld'), tabindex: '-1', 'aria-hidden': 'true' });
  const box = h('div', { class: 'cr-scene' + (opt.cls ? ' ' + opt.cls : '') }, frame);
  let bubI = -1, doc = null, data = null, W = W0, H = H0 || 640, sc = 1, waits = [], loaded = null;
  frame.srcdoc = _t('<!doctype html><html><head><meta charset="utf-8"><base href="{0}"></head><body></body></html>', new URL('.', location.href).href.replace(/"/g, '%22'));
  frame.addEventListener('load', () => {
    doc = frame.contentDocument;
    const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map(l => { const n = doc.createElement('link'); n.rel = 'stylesheet'; n.href = l.href; doc.head.append(n); return new Promise(r => { n.onload = n.onerror = r; }); });
    const fix = doc.createElement('style');
    fix.textContent = 'html, body { overflow: hidden !important; } body { min-height: 0; } dialog.cr-scene-dlg { position: relative; inset: auto; margin: 24px auto; max-height: none; animation: none; overflow: visible; }'
      + ' .msgs { overflow: hidden; } *, *::before, *::after { transition: none !important; }'
      + ' .cr-scene-chat, .cr-scene-side { height: 100vh; box-sizing: border-box; padding: 12px; display: grid; } .cr-scene-chat > *, .cr-scene-side > * { min-height: 0; }'
      + (opt.glass ? ' html:root, html:root body { background: transparent !important; } html:root body::before, html:root body::after, #schArt { display: none !important; } ' : '')
      + (opt.only ? ' html:root, html:root body, html:root body::before, html:root body::after, #schArt { background: transparent !important; } * { visibility: hidden !important; } .stu-live-on, .stu-live-on * { visibility: visible !important; } ' : '');
    doc.head.append(fix);
    loaded = Promise.all(links).then(() => doc.fonts?.ready);
    loaded.then(() => { paint(); for (const r of waits.splice(0)) r(); });
  });
  function rootAttrs() {
    const r = doc.documentElement, m = document.documentElement;
    for (const a of [...r.attributes]) r.removeAttribute(a.name);
    for (const a of m.attributes) r.setAttribute(a.name, a.value);
    r.classList.remove('stu-open', 'fx-try', 'pt-off');
    r.style.removeProperty('zoom');   // pb280d: de GUI-schaal niet in de scène (die wordt al passend geschaald); anders klopten de kaders en het aanklikken niet
    r.style.setProperty('--vh1', H / 100 + 'px'); r.style.setProperty('--vw1', W / 100 + 'px');
    for (const k of ['--app-h', '--ios-h']) r.style.setProperty(k, H + 'px');
    r.style.setProperty('--app-top', '0px');
    // pb181c: het documentje is alleen doorzichtig als het iframe en het document hetzelfde kleurschema hebben. 'normal' kan dat niet garanderen: op het
    // iframe volgt het de pagina (meta "dark light", dus donker als je computer donker staat), in het documentje is het licht. Dan tekent Chrome het wit.
    let cs = opt.only || opt.glass ? 'light' : getComputedStyle(m).colorScheme;
    if (!cs || cs === 'normal' || cs.includes(' ')) cs = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    r.style.setProperty('color-scheme', cs, 'important'); frame.style.colorScheme = cs;   // (zelfde als de pagina, anders tekent de browser het documentje ondoorzichtig)
    if (cat !== 'site_theme') return;
    for (const k of SCH_VARS) r.style.removeProperty(k);
    for (const c of [...r.classList]) if (c.startsWith('tyel-')) r.classList.remove(c);
    const t = schClean(data);
    doc.getElementById('schArt')?.remove();
    if (t?.glas) r.dataset.glas = '1'; else delete r.dataset.glas;
    if (!t) { delete r.dataset.scheme; return; }
    for (const [k, v] of Object.entries(t.vars)) r.style.setProperty(k, v);
    r.dataset.scheme = '1'; r.dataset.theme = t.light ? 'light' : 'dark';
    if (t.el) { r.classList.add('tyel-scene'); doc.getElementById('crElCss').textContent = elCss('tyel-scene', 'site_theme', t.el, true); }
    if (t.art) { const a = h('div', { id: 'schArt', class: 'sch-art', 'aria-hidden': 'true' }); artSet(a, 'sch', t.art); doc.body.prepend(a); }
  }
  function syncCss() {   // de regels die de app zelf maakt (opmaak per onderdeel, frames van tekeningen, enz.)
    doc.head.querySelectorAll('style.cr-dyn').forEach(n => n.remove());
    for (const st of document.querySelectorAll('head > style')) { const n = doc.createElement('style'); n.className = 'cr-dyn'; n.textContent = st.textContent; doc.head.append(n); }
    const own = doc.createElement('style'); own.className = 'cr-dyn'; own.id = 'crElCss'; doc.head.append(own);
  }
  function paint() {
    if (!doc || !data) return;
    A.CR_ANON = !!opt.anon;
    let content; try { content = SCENE_PF.includes(cat) ? crSceneProfile(cat, data, opt.demo) : cat === 'chat_bubble' ? h('div', { class: 'cr-scene-chat' }, crSceneChat(cat, data))
      : cat === 'sidebar_anim' ? h('div', { class: 'cr-scene-side' }, crSceneSidebar(cat, data)) : crSceneApp(cat, data); } finally { A.CR_ANON = false; }
    if (cat === 'site_theme') { const t = schClean(data); if (t?.el) elCss('tyel-scene', 'site_theme', t.el, true); }   // (maakt de keyframes van de frames aan)
    syncCss();   // pas na het bouwen: dan staan ook de nieuwe regels voor de opmaak per onderdeel erin
    doc.body.replaceChildren();
    if (!SCENE_SIZE[cat] && !opt.w) W = Math.max(320, Math.min(W0, innerWidth));   // profiel: op een telefoon is je profiel ook smaller, dus de echte breedte van je scherm
    rootAttrs();
    if (opt.only || opt.glass) for (const n of [doc.documentElement, doc.body]) n.style.setProperty('background', 'transparent', 'important');   // pb181b: nooit een dichte achtergrond over je tekening
    doc.body.append(content);
    const gr = document.getElementById('gradSend')?.closest('svg')?.cloneNode(true); if (gr) doc.body.append(gr);   // pb303: de kleurverlopen van de iconen (verstuurknop, Sparks)
    // pb285: in de Preview: de profielachtergrond schuift mee zoals in een echt profiel (de stroken zijn in het gewone voorbeeldprofiel gemeten)
    const din = opt.flow ? content.querySelector?.('.dlg-in') : null, ae = din?.querySelector(':scope > .fx-art[data-slot="pt"]'), pa = ae && ptOf({ cosmetics: { [cat]: { data } } })?.art;
    if (ae && pa?.m === 'mee' && pa.b) { const pl = ptFlow(din, ae, pa, false); for (const ms of [200, 800, 2000]) setTimeout(pl, ms); }
    if (!H0) { H = Math.ceil(content.getBoundingClientRect().height + 48); doc.documentElement.style.setProperty('--vh1', H / 100 + 'px'); }
    frame.style.width = W + 'px'; frame.style.height = H + 'px';
    fit();
    opt.onPaint?.(api);
  }
  function fit(s) {
    if (s) sc = s;
    else if (opt.fit) sc = opt.fit(W, H) || sc;
    const v = !s && opt.view?.(W, H);   // pb303: ingezoomd op het item: een uitsnede van de scène
    if (v) { sc = v.s; frame.style.transform = `translate(${v.x}px, ${v.y}px) scale(${sc})`; box.style.width = v.w + 'px'; box.style.height = v.h + 'px'; return; }
    frame.style.transform = `scale(${sc})`;
    box.style.width = W * sc + 'px'; box.style.height = H * sc + 'px';
  }
  const api = {
    el: box, frame, cat,
    render(d) { data = d; if (doc && loaded) loaded.then(() => paint()); return new Promise(r => { if (doc && loaded) loaded.then(r); else waits.push(r); }); },
    doc: () => doc, size: () => [W, H], scale: () => sc, fit,
    root: () => doc && (cat === 'site_theme' ? doc.documentElement : doc.querySelector(SCENE_ROOT[cat])),
    // pb303: chat: elk eigen bericht is aan te klikken; `all` = alle, anders het bericht dat je aanklikte (of het laatste)
    targets(all) {
      const r = api.root(); if (!r) return [];
      const l = elTargets(r, cat, true);
      if (cat !== 'chat_bubble') return l;
      const own = [...doc.querySelectorAll('.msg.mine .bubble')], pk = own[bubI];
      if (all) return own.flatMap(b => elTargets(b, cat, true));
      return pk && pk !== r ? [...elTargets(pk, cat, true), ...l.filter(([i, n]) => n !== r)] : l;
    },
    focusOn(t) { if (cat === 'chat_bubble') bubI = [...doc.querySelectorAll('.msg.mine .bubble')].findIndex(b => b.contains(t)); },
    // van een punt op het scherm naar het element in de scène
    // pb280d: alles in schermpixels (zoals clientX/Y van de muis), ook met een GUI-schaal (zoom op de pagina): fr = de scène op het scherm, ss = schermpixels per punt in de scène
    fr() { const r = zrect(frame), z = ZM.z || 1; return { left: r.left * z, top: r.top * z, width: r.width * z, height: r.height * z }; },
    ss() { return (api.fr().width / W) || sc; },
    at(x, y) { const fr = api.fr(), k = api.ss(); return doc?.elementFromPoint((x - fr.left) / k, (y - fr.top) / k) || null; },
    rect(n) { const fr = api.fr(), k = api.ss(), r = glRect(n); return { left: fr.left + r.left * k, top: fr.top + r.top * k, width: r.width * k, height: r.height * k }; }
  };
  return api;
}
// de ruimte voor een gloed om afgekapte tekst (--gl in styles.css) telt in de editor niet mee: het kader staat om de letters, en tekenen gaat op de gewone maat
const glOn = (n) => !!n?.ownerDocument?.defaultView && n.ownerDocument.defaultView.getComputedStyle(n).getPropertyValue('--glp').trim() === '1';
function glRect(n) {
  const r = n.getBoundingClientRect(); if (!glOn(n)) return r;
  const c = n.ownerDocument.defaultView.getComputedStyle(n), k = n.offsetWidth ? r.width / n.offsetWidth : 1, x = parseFloat(c.paddingLeft) * k || 0, y = parseFloat(c.paddingTop) * k || 0;
  return { left: r.left + x, top: r.top + y, width: Math.max(0, r.width - 2 * x), height: Math.max(0, r.height - 2 * y) };
}
const glUit = (n) => { if (n && glOn(n)) for (const k of ['padding', 'margin']) n.style.setProperty(k, '0', 'important'); };
// de echte maat (CSS-pixels) van onderdeel `id` in de scène, of null
async function crMeasure(cat, data, id, demo) {
  const sc = crScene(cat, { demo }), probe = h('div', { class: 'cr-scene-probe', 'aria-hidden': 'true' }, sc.el);
  document.body.append(probe);
  try {
    await Promise.race([sc.render(data), new Promise(r => setTimeout(r, 4000))]);
    const t = id ? sc.targets().find(([i]) => i === id)?.[1] : sc.root();   // pb280f: '' = het item zelf
    if (!t) return null; if (id) glUit(t);
    for (const x of ['translate', 'scale', 'rotate']) t.style.setProperty(x, 'none', 'important');
    const r = t.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2 ? [Math.round(r.width), Math.round(r.height)] : null;
  } finally { probe.remove(); }
}
// een scène die zich aanpast aan de breedte van waar hij staat (voorbeeld rechtsboven, stap Gegevens)
function crSceneFit(cat, maxH, demo) {
  const sc = crScene(cat, { demo, cls: 'fit', fit: (W, H) => { const pw = sc.el.parentElement?.clientWidth || 260; return Math.min(1, pw / W, maxH ? maxH / H : 9); } });
  new ResizeObserver(() => sc.fit()).observe(sc.el);
  return sc;
}
// pb304: een klein item (muziekkaartje, rand, badge) ingezoomd bekijken; sc.zoom(false) = het hele profiel. [ruimte eromheen, hoogte t.o.v. het item, hoogste vergroting]
const SCENE_ZOOM = { chat_bubble: [24, 5.5, 2], sidebar_anim: [16, 4.4, 1.9], music_skin: [16, 1.5, 2.2], game_skin: [16, 1.6, 2.2], profile_border: [70, 1.7, 3.2], sparks_badge: [34, 4, 4.2] };
function crSceneZoom(cat, maxH) {
  const Z = SCENE_ZOOM[cat]; if (!Z) return crSceneFit(cat, maxH);
  let near = true;
  const pw = () => (sc.el.closest('.aio-stage') || sc.el.parentElement?.parentElement)?.clientWidth || 260;   // (de vakken ertussen zijn zo breed als hun inhoud)
  const sc = crScene(cat, { cls: 'fit', fit: (W, H) => Math.min(1, pw() / W, maxH / H), view: (W, H) => {
    const q = near && sc.root()?.getBoundingClientRect(); if (!q?.width) return null;
    const w = Math.min(pw(), 560), s = Math.min(w / (q.width + Z[0] * 2), Z[2]), hh = Math.min(maxH, q.height * Z[1] * s), at = (v, c, full) => Math.min(0, Math.max(v - full * s, v / 2 - c * s));
    return { s, x: at(w, q.left + q.width / 2, W), y: at(hh, q.top + q.height / 2, H), w, h: hh };
  } });
  addEventListener('resize', function f() { if (sc.el.isConnected) sc.fit(); else removeEventListener('resize', f); });
  sc.zoom = (v) => { near = v; sc.fit(); };
  return sc;
}
// E = CR.edit; over = { veld: project } (een project dat nog open staat in de studio)
async function draftSave(E, over) {
  if (!E?.cat || !S.me?.uid || E.samen) return;   // v2.2.307: een gedeeld ontwerp staat op de server, niet bij je concepten
  if (!E.did) E.did = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const proj = { ...(E.proj || {}), ...(over || {}) }, sp = {}, v = {}, arts = {};
  for (const [k, x] of Object.entries(E.v || {})) {
    if (x && typeof x === 'object' && !Array.isArray(x) && x.u) {
      if (x.u.startsWith('blob:')) { try { arts[k] = { ...x, u: await (await fetch(x.u)).blob() }; } catch {} }
      else v[k] = x;
    } else v[k] = x;
  }
  for (const [k, P] of Object.entries(proj)) if (P) { try { sp[k] = await studio().serialize(P); } catch {} }
  const rec = { id: E.did, uid: S.me.uid, at: Date.now(), cat: E.cat, name: E.name || '', description: E.description || '', rarity: E.rarity, tier: E.tier, price: E.price, v, arts, proj: sp,
    cloud: E.cloud || '', remix: E.remix, remixOf: E.remixOf || '', remixName: E.remixName || '', remixMaker: E.remixMaker || '', ...(E.ai ? { ai: E.ai } : {}) };
  E.lastRec = rec;
  try {
    await draftTx('readwrite', s => s.put(rec));
    const all = await draftList();
    for (const d of all.slice(DRAFT_MAX)) await draftDel(d.id);
    CR.drafts = null;
  } catch { /* geen opslag in deze browser (bijv. privé venster): dan geen concepten */ }
}
/* pb279: concepten ook in je account (crDrafts op de server), met versies. Het concept gaat als JSON mee: plaatjes (blobs) worden data-URL's.
   Bij sluiten van de editor gaat er automatisch een versie heen; in Geschiedenis kun je zelf een versie bewaren of een oude terugzetten.
   Hoeveel concepten en versies je mag bewaren hangt af van je abonnement (de server zegt het: limits). */
const blobUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
async function draftCloudRec(rec) {
  const arts = {};
  for (const [k, a] of Object.entries(rec.arts || {})) { try { arts[k] = { ...a, u: a.u instanceof Blob ? await blobUrl(a.u) : a.u }; } catch {} }
  const { uid, ...rest } = rec;
  return { ...rest, arts };
}
// E = de editor; label = naam van de versie ('' = automatisch). Geeft true als het lukte.
async function draftCloud(E, label, quiet) {
  if (!E?.cat || !spaPb() || !S.me?.uid || E.samen) return false;
  try {
    await draftSave(E);
    const rec = await draftCloudRec(E.lastRec);
    const r = await pbCall('/api/shop-create', { action: 'draftSave', ...(E.cloud ? { id: E.cloud } : {}), cat: E.cat, name: E.name || '', rec, label: label || '' });
    if (r?.id && r.id !== E.cloud) { E.cloud = r.id; await draftSave(E); }
    CR.cloud = r; return true;
  } catch (e) { if (!quiet) toast(e?.message || _t('Bewaren in je account lukte niet.')); return false; }
}
/* pb151: de editor is één scherm met de tekenstudio erin. Nieuw ontwerp opent de studio met de vraag wat je wilt maken; bovenaan staan de stappen
   1 Ontwerpen (tekenen en rechts de kleuren en effecten), 2 Gegevens (naam, omschrijving, zeldzaamheid, prijs) en 3 Insturen. Een profielthema heeft twee
   tekeningen (achtergrond en banner): de wisselknop bovenaan kiest welke je tekent; het voorbeeld toont ze samen. Onder het tekenvlak liggen de kleuren van het item. */
const CR_UNDER = { pt: ['achtergrond', 'achtergrond2'], ban: ['banner', 'banner2'], sch: ['achtergrond', 'achtergrond2'], cb: ['kleur', 'kleur2'],
  ms: ['achtergrond', 'achtergrond2'], gs: ['achtergrond', 'achtergrond2'], sa: ['kleur', 'kleur2'], sb: ['kleur', 'kleur2'] };
const CR_SLOT_T = _ta({ pt: 'Achtergrond', ban: 'Banner', sch: 'Achtergrond', bd: 'Rand', cb: 'Wolkje', ms: 'Kaart', gs: 'Kaart', sa: 'Je chat', sb: 'Icoon' }, 'pt', 'ban', 'sch', 'bd', 'cb', 'ms', 'gs', 'sa', 'sb');
// pb153b: alle tekenvlakken van een categorie: die van het item zelf (CR_SLOTS) en één per onderdeel (veld '@onderdeel' in het ontwerp)
// pb280f: een tweede kleur die uit staat: welke kleur er dan echt gebruikt wordt (die tonen we in het vakje)
const CR_OFF2 = { achtergrond2: 'achtergrond', kleur2: 'kleur', banner2: 'banner', accent2: 'accent', patroonkleur: 'accent', effectkleur: 'accent', randkleur: 'accent', rand: 'accent', paneel: 'achtergrond' };
function crUnder(slot, v) {
  const es = ART_SLOT[slot]?.el;   // pb153b: onder een onderdeel ligt zijn eigen achtergrond (als je die koos)
  if (es) { const s = v.el?.[es] || {}; return s.bg ? (s.bg2 ? _t('linear-gradient(135deg, {0}, {1})', s.bg, s.bg2) : s.bg) : ''; }
  if (slot === 'bd') return gradFor(CR_DEMO);   // pb280f: het voorbeeld-avatar (zoals in de scène)
  const u = CR_UNDER[slot], a = u && v[u[0]];
  if (!a) return '';
  return v[u[1]] ? _t('linear-gradient({0}deg, {1}, {2})', typeof v.hoek === 'number' && slot !== 'ban' ? v.hoek : 135, a, v[u[1]]) : a;
}
function crNew(cat, tpl) {
  const st = CR.data.settings;
  const rar0 = CR.data.rarities[0] || 'common';
  return { cat, v: crFrom(cat, crTplData(cat, tpl)), proj: {}, name: '', description: '', rarity: rar0, price: crRange(st, cat, rar0)[0] };
}
/* pb152: sjablonen om mee te beginnen. d = kleuren en opmaak (over FX_TEMPLATES heen), o = onderdelen per tekening-veld (zie CR_SLOTS):
   [soort, eigenschappen] zoals studio().addObj ze kent, met x/y/w/h als deel van het vlak (rel); font = naam uit studio().FONTS; anim/as = animatie van het onderdeel */
const CR_TPL = {
  profile_border: [
    _ta({ t: 'Goud', d: { kleuren: ['#fde68a', '#f59e0b', '#b45309'], dikte: 3, gloed: 6, animatie: 'puls', snelheid: 3 } }, 't'),
    _ta({ t: 'Regenboog', d: { kleuren: ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'], dikte: 3.5, gloed: 4, animatie: 'draai', snelheid: 4 } }, 't'),
    { t: 'IJs', d: { kleuren: ['#e0f2fe', '#7dd3fc', '#818cf8'], dikte: 2.5, gloed: 8, animatie: 'geen', snelheid: 4 } },
    _ta({ t: 'Vuurwerk', d: { kleuren: ['#f43f5e', '#facc15', '#22d3ee', '#a855f7', '#f97316'], dikte: 3, gloed: 0, animatie: 'vuurwerk', snelheid: 3 } }, 't'),
    _ta({ t: 'Kaarslicht', d: { kleuren: ['#fde68a', '#f59e0b', '#ea580c'], dikte: 3, gloed: 10, animatie: 'kaars', snelheid: 3 } }, 't')]
};
// de effect-data van een sjabloon (geen sjabloon = de standaardkleuren)
/* pb280: Leeg beginnen is echt leeg: de rustige kleuren van de app zelf, geen patroon, verloop, gloed of animatie (alleen wat de categorie verplicht heeft) */
const FX_BLANK = {
  profile_theme: { achtergrond: '#11142e', tekst: '#eceeff', accent: '#a5abd8', patroon: 'geen', banner: '#262b52' },
  site_theme: { modus: 'donker', achtergrond: '#0b0e24', tekst: '#eceeff', accent: '#7c5cff' },
  profile_border: { kleur: '#8d93bd', dikte: 1, gloed: 0, animatie: 'geen' },
  chat_bubble: { kleur: '#262b52' },
  music_skin: { achtergrond: '#14183a', tekst: '#eceeff', accent: '#8d93bd', equalizer: false },
  game_skin: { achtergrond: '#14183a', tekst: '#eceeff', accent: '#8d93bd' },
  sidebar_anim: { type: 'gloed', kleur: '#8d93bd', snelheid: 6 },
  sparks_badge: { kleur: '#8d93bd', glans: false }
};
const crTplData = (cat, tpl) => tpl?.ai ? { ...(FX_BLANK[cat] || {}), ...(tpl.d || {}) }   // pb290: een AI-ontwerp krijgt nooit kleuren of een patroon van ons voorbeeldsjabloon erbij
  : tpl ? { ...Object.fromEntries(Object.entries(FX_TEMPLATES[cat] || {}).filter(([k]) => k !== '_test')), ...(tpl.d || {}) } : { ...(FX_BLANK[cat] || {}) };
// de tekeningen van een sjabloon als studio-projecten: { veld: project }
function crTplProj(cat, tpl, still) {   // still: zonder animaties (snel, voor het voorbeeld in de keuzelijst)
  const out = {}, F = studio().FONTS;
  // pb345: elke laag onthoudt hoe hij gemaakt is, zodat de AI er later mee verder kan (js/aiverder.js): i = de regel uit het ontwerp, g = waar hij stond, o = hoe een losse tekst of vorm eruitzag
  const merk = (l, t, d0) => {
    if (still) return; d0._id ||= 'a' + Math.random().toString(36).slice(2, 9); const o = l.obj, p = JSON.parse(JSON.stringify(d0, (k, x) => (k[0] === '_' ? undefined : x)));
    l.ai = { id: d0._id, i: [t, p], ...(o ? { g: [o.x, o.y, o.w, o.h] } : {}), ...(d0.waas ? { waas: 1 } : {}), ...(o && o.t !== 'foto' ? { o: { ...Object.fromEntries(['txt', 'emoji', 'vorm', 'font', 'f1', 'f2', 'sc', 'sw', 'fx'].map(k => [k, o[k]])), x: o.x, y: o.y, w: o.w, h: o.h, r: o.r } } : {}) };
  };
  for (const [k, slot] of CR_SLOTS[cat] || []) {
    const list = tpl?.o?.[k]; if (!list?.length) continue;
    const S2 = ART_SLOT[slot], P = studio().newProject(tpl.size?.[0] || S2.w, tpl.size?.[1] || S2.h, S2.px);
    for (const [t, d0] of list) {
      if (t === 'tekening' || t === 'decor') {   // pb290: een eigen tekening van de AI, pb292: een element uit de beeldbibliotheek (aiPrep heeft er al een plaatje van gemaakt)
        const c = d0._c, l = c && studio().addObj(P, 'foto', { x: c.x, y: c.y, w: c.c.width, h: c.c.height, name: d0.name || (['ding', 'figuur', 'bij'].includes(d0.id) && d0.kind ? (k => k[0].toUpperCase() + k.slice(1))(d0.kind.split(':').pop()) : AI_DECOR[d0.id]) || _t('Tekening'), op: d0.op, ...(still || !d0.anim ? {} : { anim: d0.anim, as: d0.as }) }, c.c);
        if (l) merk(l, t, d0);
        continue;
      }
      if (t === 'sjabloon') { const had = new Set(P.layers); studio().addPaint?.(P, d0.id, d0.c1, d0.c2); for (const l of P.layers) if (!had.has(l)) merk(l, t, d0); continue; }   // pb287b: geschilderde achtergrond (AI, stand Slimst)
      const d = { rel: true, ...d0 }; if (d.font) d.font = (F.find(f => f[0] === d.font) || F[0])[1]; if (still) delete d.anim; const l = studio().addObj(P, t, d); merk(l, t, d0);
    }
    out[k] = P;
  }
  return out;
}
/* ---------- pb290: de AI-ontwerper tekent zelf ----------
   De server stuurt tekeningen als (opgeschoonde) SVG. aiPrep maakt er plaatjes van; crTplProj zet elk als eigen laag in de studio (verplaatsen, draaien, weghalen kan dus). */
const AI_DECOR = _ta({ lucht: 'Lucht', vloeiend: 'Kleurverloop', zijde: 'Zijde', kristal: 'Kristal', sterren: 'Sterren', stralen: 'Lichtstralen', gloed: 'Gloed', noorderlicht: 'Noorderlicht', wolken: 'Wolken', mist: 'Mist', maan: 'Maan', zon: 'Zon', planeet: 'Planeet',
  kwal: 'Kwal', vuurwerk: 'Vuurwerk', bliksem: 'Bliksem', harten: 'Harten', tak: 'Tak', vogels: 'Vogels', bergen: 'Bergen', heuvels: 'Heuvels', bos: 'Bos', stad: 'Stad', zee: 'Zee', golven: 'Golven', raster: 'Raster', vlammen: 'Vlammen', vonken: 'Vonken',
  regen: 'Regen', sneeuw: 'Sneeuw', bloesem: 'Bloesem', bubbels: 'Bubbels', bokeh: 'Lichtjes', lijnen: 'Lijnen', korrel: 'Korrel', krans: 'Krans',
  nevel: 'Ruimtenevel', marmer: 'Marmer', inkt: 'Inkt', papier: 'Papierlagen', waaiers: 'Waaiers', printplaat: 'Printplaat', meteoren: 'Vallende sterren', vuurvliegjes: 'Vuurvliegjes', confetti: 'Confetti', regenboog: 'Regenboog', waterdruppels: 'Druppels', halftoon: 'Stippenraster',
  stelsel: 'Sterrenstelsel', verduistering: 'Verduistering', lampionnen: 'Lampionnen', ballonnen: 'Luchtballonnen', vlinders: 'Vlinders', vissen: 'Vissen', bloem: 'Bloem', eiland: 'Zwevend eiland', zeilschip: 'Zeilschip', dier: 'Dier', boom: 'Boom', kasteel: 'Kasteel', paddenstoelen: 'Paddenstoelen',
  palmen: 'Palmen', bloemenveld: 'Bloemenveld', gras: 'Gras', vulkaan: 'Vulkaan', cactussen: 'Cactussen', rif: 'Koraalrif', ijsbergen: 'IJsbergen', rotsen: 'Rotsen', tribune: 'Publiek', equalizer: 'Equalizer', ding: 'Onderwerp', figuur: 'Onderwerp', plek: 'Achtergrond', djpaneel: 'Mengpaneel', vormen: 'Vormpjes', zeegang: 'Golven', zeevis: 'Vissen', bij: 'Onderwerp', kerstslinger: 'Kersttakken', kerstgrond: 'Sneeuw', bokeh: 'Lampjes', stof: 'Materiaal', patroon: 'Patroon', licht: 'Licht', sier: 'Versierde rand' }, 'lucht', 'vloeiend', 'zijde', 'kristal', 'sterren', 'stralen', 'gloed', 'noorderlicht', 'wolken', 'mist', 'maan', 'zon', 'planeet', 'kwal', 'vuurwerk', 'bliksem', 'harten', 'tak', 'vogels', 'bergen', 'heuvels', 'bos', 'stad', 'zee', 'golven', 'raster', 'vlammen', 'vonken', 'regen', 'sneeuw', 'bloesem', 'bubbels', 'bokeh', 'lijnen', 'korrel', 'krans', 'nevel', 'marmer', 'inkt', 'papier', 'waaiers', 'printplaat', 'meteoren', 'vuurvliegjes', 'confetti', 'regenboog', 'waterdruppels', 'halftoon', 'stelsel', 'verduistering', 'lampionnen', 'ballonnen', 'vlinders', 'vissen', 'bloem', 'eiland', 'zeilschip', 'dier', 'boom', 'kasteel', 'paddenstoelen', 'palmen', 'bloemenveld', 'gras', 'vulkaan', 'cactussen', 'rif', 'rotsen', 'tribune', 'equalizer', 'ding', 'figuur', 'djpaneel', 'vormen', 'zeegang', 'zeevis', 'bij', 'kerstslinger', 'kerstgrond', 'bokeh', 'stof', 'patroon', 'licht', 'sier');
const AI_SOFT = ['lucht', 'mist', 'wolken', 'gloed', 'stralen', 'noorderlicht', 'regenboog', 'nevel', 'vloeiend', 'zijde', 'inkt', 'marmer', 'stof', 'patroon', 'licht'];   // zonder duidelijke rand: geen schaduw bij de stijl papier
const aiVerderLoad = () => import('./aiverder.js?v=1.0.0').then(m => m.createVerder({ studio, CR_SLOTS, crSlots, crData, crFrom, crTplProj, aiTpl, aiPrep }));   // pb345: verder met het ontwerp in de editor
const aiMaakLoad = () => import('./aimaak.js?v=1.1.92');   // pb338: de kleine vraagjes en het meekijken
const aiArtLoad = () => A.AIART_P || (A.AIART_P = import('./aiart.js?v=1.19.3').catch(() => new Promise(r => setTimeout(r, 900)).then(() => import('./aiart.js?v=1.19.3&r=' + Date.now()))).catch(e => { A.AIART_P = null; throw e; }));   // pb292: laadt pas als de AI iets ontworpen heeft
// pb292: op een smal onderdeel (wolkje, muziekkaartje, chat in de lijst) loopt een geschilderde scène zacht weg naar de kant van de tekst: [van, tot] in breedtes
const aiSide = (cat, d) => cat === 'music_skin' || cat === 'game_skin' ? (d?.plek === 'rechts' ? [.72, .36] : [.28, .64]) : cat === 'chat_bubble' ? [.35, .8] : cat === 'sidebar_anim' ? [.5, .82] : null;
async function aiDraw(svg, W, H, fade) {
  const img = new Image(); img.width = W; img.height = H;
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('tekening')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });   // als plaatje: er kan niets in draaien en niets van buiten laden
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
  return aiLayer(c, x, W, H, fade);
}
function aiLayer(c, x, W, H, fade, side) {
  if (side) { const g = x.createLinearGradient(W * side[0], 0, W * side[1], 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
  if (fade) {   // onderaan zacht overlopen in je achtergrondkleur: een echt profiel kan langer zijn dan de tekening (anders zie je daar een harde rand)
    const g = x.createLinearGradient(0, H * .84, 0, H); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
  }
  const d = x.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;   // alleen het getekende stuk, zodat je de laag goed kunt vastpakken
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 2) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  if (x1 < 0) return null;
  const k = document.createElement('canvas'); k.width = x1 - x0 + 1; k.height = y1 - y0 + 1; k.getContext('2d').drawImage(c, -x0, -y0);
  return { c: k, x: x0, y: y0, edge: x0 <= 1 || y0 <= 1 || x1 >= W - 2 || y1 >= H - 2 };
}
// de schuif "Hoe slim": het knopje volgt je vinger of muis vloeiend, veert op zijn plek en kleurt mee; op Slimst gaat hij stromen en sprankelen.
// Eronder zit een gewone <input type=range>, zodat toetsenbord en schermlezer blijven werken. names = [Snel, Slim, Slimst]; onPick(n) bij een andere stand
function aiSlider(names, start, onPick) {
  const N = names.length - 1, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inp = h('input', { type: 'range', min: 1, max: N + 1, step: 1, class: 'aisl-in', 'aria-label': _t('Hoe slim de AI is') });
  const dust = h('span', { class: 'aisl-dust' }); for (let i = 0; i < 16; i++) { const d = h('i'); d.style.cssText = `--y:${8 + (i * 37) % 84}%;--s:${1.5 + (i * 7 % 5) * .5}px;--t:${2.4 + (i * 13 % 9) * .28}s;--d:${-(i * 53 % 40) / 10}s`; dust.append(d); }
  const thumb = h('span', { class: 'aisl-th' }); thumb.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.1 6.1a2.6 2.6 0 0 0 1.5 1.5l6 2-6 2a2.6 2.6 0 0 0-1.5 1.5L12 21.5l-2.1-5.9a2.6 2.6 0 0 0-1.5-1.5l-6-2 6-2a2.6 2.6 0 0 0 1.5-1.5z"/></svg>';
  const dots = names.map((_, i) => { const d = h('i', { class: 'aisl-dot' }); d.style.setProperty('--at', i / N); return d; });
  const tr = h('div', { class: 'aisl-tr', 'aria-hidden': 'true' }, h('span', { class: 'aisl-fill' }, h('i', { class: 'aisl-c2' }), h('i', { class: 'aisl-c3' }), dust, h('i', { class: 'aisl-sheen' })), ...dots, thumb);
  const labs = names.map((t, i) => { const l = h('span', { text: t, onclick: () => { if (!inp.disabled) set(i + 1, true); } }); l.style.setProperty('--at', i / N); return l; });
  const el = h('div', { class: 'aisl' }, inp, tr, h('div', { class: 'aisl-labs', 'aria-hidden': 'true' }, ...labs));
  let lvl = start, x = (start - 1) / N, v = 0, to = x, raf = 0, t0 = 0, drag = null;
  const paint = () => {
    const c = Math.max(-.02, Math.min(1.02, x)), st = el.style, k = Math.min(.22, Math.abs(v) * .055);
    st.setProperty('--p', c.toFixed(4)); st.setProperty('--a2', Math.max(0, Math.min(1, c * N)).toFixed(3)); st.setProperty('--a3', Math.max(0, Math.min(1, (c * N - (N - 1)) * 1.15)).toFixed(3));
    st.setProperty('--sx', (1 + k).toFixed(3)); st.setProperty('--sy', (1 - k * .55).toFixed(3));
    dots.forEach((d, i) => d.classList.toggle('in', i / N <= c + .01));
  };
  // veer: tijdens slepen stijf (volgt je vinger), na loslaten met een kleine naveer
  const step = (t) => {
    let dt = Math.min(.04, (t - t0) / 1000); t0 = t; const K = drag ? 900 : 260, D = drag ? 58 : 23;
    for (; dt > 0; dt -= .004) { const q = Math.min(.004, dt); v += ((to - x) * K - v * D) * q; x += v * q; }
    if (!el.isConnected) { raf = 0; return; }
    if (Math.abs(to - x) < .0005 && Math.abs(v) < .005) { x = to; v = 0; raf = 0; paint(); return; }
    paint(); raf = requestAnimationFrame(step);
  };
  const go = (p) => { to = p; if (calm() || !el.isConnected) { x = to; v = 0; paint(); return; } if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(step); } };
  const mark = (tell) => {
    el.dataset.lvl = lvl; inp.value = String(lvl); inp.setAttribute('aria-valuetext', names[lvl - 1]); labs.forEach((l, i) => l.classList.toggle('on', i === lvl - 1));
    if (!tell) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); onPick(lvl);
  };
  function set(n, tell) { n = Math.max(1, Math.min(N + 1, n)); const nw = n !== lvl; lvl = n; if (nw) mark(tell); if (!drag) go((n - 1) / N); }
  const at = (e) => { const r = tr.getBoundingClientRect(), pad = r.height / 2; return (e.clientX - r.left - pad) / Math.max(1, r.width - 2 * pad); };
  const lead = (p) => { p = Math.max(0, Math.min(1, p)); const s = Math.round(p * N) / N, d = p - s; go(s + d * Math.min(1, .45 + Math.abs(d) * N * 1.1)); const n = Math.round(p * N) + 1; if (n !== lvl) { set(n, true); try { if (drag?.touch) navigator.vibrate?.(8); } catch {} } };   // bij een stand trekt hij een beetje vast
  tr.addEventListener('pointerdown', (e) => {
    if (inp.disabled || e.button) return; e.preventDefault(); inp.focus({ preventScroll: true }); const p = at(e), near = Math.abs(p - x) < .1;
    drag = { id: e.pointerId, off: near ? p - x : 0, touch: e.pointerType === 'touch' }; try { tr.setPointerCapture(e.pointerId); } catch {} el.classList.add('drag'); lead(p - drag.off);
  });
  tr.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) lead(at(e) - drag.off); });
  const end = (e) => { if (!drag || e.pointerId !== drag.id) return; drag = null; el.classList.remove('drag'); go((lvl - 1) / N); };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) tr.addEventListener(k, end);
  inp.addEventListener('input', () => set(Number(inp.value) || 1, true));
  mark(false); paint();
  return { el, set: (n) => set(n, true), lock: (b) => { inp.disabled = !!b; el.classList.toggle('off', !!b); if (b && drag) { drag = null; el.classList.remove('drag'); go((lvl - 1) / N); } } };
}
async function aiPrep(cat, tpl) {
  const [k, slot] = CR_SLOTS[cat][0], S2 = ART_SLOT[slot], [W, H] = tpl.size || [S2.w, S2.h];
  for (const it of tpl.o?.[k] || []) {
    if (it[0] === 'decor' && !it[1]._c) {   // pb292
      try {
        const A = await aiArtLoad(), k2 = cat === 'sparks_badge' ? 4 : 1, q = { ...it[1] }; delete q.op;
        if (k2 > 1) { for (const f of ['x', 'y', 'size']) if (q[f]) q[f] *= k2; q.bare = true; } else if (cat === 'profile_border') q.bare = true;   // een klein icoon: groot schilderen en verkleinen, zonder gloed (die zou je als vierkant zien)
        await A.ready(q);   // pb295: de silhouetten laden pas als een ontwerp er een gebruikt
        let c = A.drawDecor(W * k2, H * k2, q);
        if (c && k2 > 1) { const m = document.createElement('canvas'); m.width = W; m.height = H; const y = m.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, W, H); c = m; }
        if (c && q.st) c = A.applyStyle(c, q.st, q.s1, q.s2, !AI_SOFT.includes(q.id), q.seed);   // pb293: tekenstijl
        it[1]._c = c ? aiLayer(c, c.getContext('2d', { willReadFrequently: true }), W, H, slot === 'pt', q.id === 'sier' ? null : tpl.side || aiSide(cat, tpl.d)) : null;
      } catch (e) { it[1]._c = null; tpl.stuk = (tpl.stuk || 0) + 1; console.warn('AI-ontwerper: laag niet geschilderd', it[1].id, e); }
      await new Promise(r => setTimeout(r));   // de app blijft reageren
    }
    if (it[0] !== 'tekening' || it[1]._c) continue;
    try { it[1]._c = await aiDraw(it[1].svg, W, H, slot === 'pt'); } catch { it[1]._c = null; }
    if (it[1]._c?.edge && ['zweven', 'draaien', 'schudden', 'stuiteren', 'puls'].includes(it[1].anim)) delete it[1].anim;   // zit vast aan de rand: dan zou je bij het bewegen een gat zien
  }
  if (tpl.hier && !tpl.o?.[k]?.some(i => i[1]._c && i[1]._c.x <= 1 && i[1]._c.y <= 1 && i[1]._c.c.width >= W - 3 && i[1]._c.c.height >= H * .7)) return tpl;   // pb345: jouw eigen achtergrond: de AI zette er alleen iets op
  if (cat === 'profile_theme' && tpl.o?.[k]?.some(i => i[0] === 'decor' && i[1]._c)) aiMatch(tpl, k, W, H);
  if (cat === 'site_theme') { const e = tpl.d?.glas && tpl.o?.[k]?.some(i => i[0] === 'decor' && i[1]._c) ? aiMatchSite(tpl, k, W, H) : null; aiLeesSite(tpl.d, e || [fxHex(tpl.d.achtergrond, '#11142e'), fxHex(tpl.d.achtergrond2 || tpl.d.achtergrond, '#11142e')]); }
  return tpl;
}
/* pb292: de kleuren van de kaart laten kloppen met wat er echt geschilderd is, op het plaatje zelf gemeten:
   - de achtergrond onder en voorbij de scène krijgt de kleur van de onderkant (een lang profiel loopt dan ongemerkt door);
   - de tekst wordt licht of donker, wat het best leest achter je naam en bio; is het daar te druk of te flets, dan komt er een zachte waas achter;
   - knoppen en banner die de AI niet zelf kleurde, krijgen rustige tinten uit de scène (en niet onze standaard roze). */
// pb302: kleurenschema: het verloop achter de tekening past bij wat er geschilderd is, en de panelen zijn zo doorzichtig als kan zonder dat tekst slecht leest
function aiMatchSite(tpl, k, W, H) {
  const c = document.createElement('canvas'); c.width = 96; c.height = Math.round(96 * H / W); const x = c.getContext('2d', { willReadFrequently: true }), d = tpl.d, s = 96 / W;
  x.fillStyle = fxHex(d.achtergrond, '#11142e'); x.fillRect(0, 0, c.width, c.height);
  for (const [, p] of tpl.o[k]) if (p._c) { x.globalAlpha = p.op || 1; x.drawImage(p._c.c, p._c.x * s, p._c.y * s, p._c.c.width * s, p._c.c.height * s); }
  const q = x.getImageData(0, 0, c.width, c.height).data, hx = (v) => '#' + v.map(n => Math.round(n).toString(16).padStart(2, '0')).join(''), px = [];
  for (let i = 0; i < q.length; i += 4) px.push([q[i], q[i + 1], q[i + 2]]);
  const avg = (l) => hx([0, 1, 2].map(i => l.reduce((n, v) => n + v[i], 0) / l.length)), n = px.length;
  d.achtergrond = avg(px.slice(0, Math.floor(n * .3))); d.achtergrond2 = avg(px.slice(Math.floor(n * .65))); d.hoek = 180;
  const l = px.map(hx).sort((a, b) => fxLum(a) - fxLum(b)), ends = [l[Math.floor(n * .03)], l[Math.floor(n * .97)]];
  for (; d.glas > 14; d.glas -= 4) {
    const t = schClean(d), P = '#' + t.vars['--sf-rgb'].trim().split(/[ ,]+/).map(v => (+v).toString(16).padStart(2, '0')).join('');
    if (ends.every(e => { const b = fxMix(e, P, 1 - d.glas / 100); return fxContrast(t.vars['--text'], b) >= 7 && fxContrast(t.vars['--muted'], b) >= 4.5; })) break;
  }
  return ends;
}
// v2.2.317: koos de AI zelf kleuren voor een onderdeel (kopbalk, berichten, knoppen), dan moet je de tekst daar ook kunnen lezen: gemeten op het vlak met de tekening erachter
function aiLeesSite(d, ends) {
  const t = schClean(d); if (!t || !d.el) return;
  const P = '#' + t.vars['--sf-rgb'].trim().split(/[ ,]+/).map(v => (+v).toString(16).padStart(2, '0')).join(''), vlak = ends.map(e => fxMix(e, P, t.glas ? 1 - fxNum(d.glas, 10, 60, 26) / 100 : .72)), el = d.el = { ...d.el };
  for (const id of Object.keys(el)) {
    const o = el[id] = { ...el[id] }, min = id === 'mijn' || id === 'ander' ? 5.6 : 4.8, laagst = (c, l) => Math.min(...l.map(b => fxContrast(c, b)));   // berichten: ook "bewerkt" en de tijd (half doorzichtig) moeten nog te lezen zijn
    const vl = typeof o.vl === 'string' ? o.vl.match(/#[0-9a-f]{6}/gi) : null, bg = vl || [fxHex(o.bg, ''), fxHex(o.bg2, '')].filter(Boolean);
    if (!bg.length) { for (const f of ['kl', 'kl2']) if (fxHex(o[f], '')) o[f] = fxEnsure(fxHex(o[f], ''), vlak, min, t.vars['--text']); continue; }
    let kl = fxHex(o.kl, id === 'mijn' || id === 'knoppen' ? t.vars['--on-p'] : t.vars['--text']);
    if (laagst(kl, bg) < min) {   // eerst dezelfde kleur lichter of donkerder, dan pas het vlak zelf een beetje
      const to = laagst('#ffffff', bg) * 1.25 >= laagst('#14141c', bg) ? '#ffffff' : '#14141c'; kl = fxEnsure(kl, bg, min, to);
      if (!vl) for (const f of ['bg', 'bg2']) { let b = fxHex(o[f], ''); if (!b) continue; for (let i = 0; i < 14 && fxContrast(kl, b) < min; i++) b = fxMix(b, to === '#ffffff' ? '#000000' : '#ffffff', .06); o[f] = b; }
      else if (laagst(kl, bg) < 4) delete o.vl;
      o.kl = kl; delete o.kl2;
    }
  }
}
function aiMatch(tpl, k, W, H) {
  const c = document.createElement('canvas'); c.width = 72; c.height = Math.round(72 * H / W); const x = c.getContext('2d', { willReadFrequently: true }), d = tpl.d;
  x.fillStyle = fxHex(d.achtergrond, '#11142e'); x.fillRect(0, 0, c.width, c.height);
  for (const [, p] of tpl.o[k]) if (p._c) { x.globalAlpha = p.op || 1; x.drawImage(p._c.c, p._c.x * 72 / W, p._c.y * 72 / W, p._c.c.width * 72 / W, p._c.c.height * 72 / W); }
  const hx = (v) => '#' + v.map(n => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')).join('');
  const px = (a, b, w, e) => { const q = x.getImageData(Math.round(a * 72), Math.round(b * c.height), Math.max(1, Math.round(w * 72)), Math.max(1, Math.round(e * c.height))).data, o = []; for (let i = 0; i < q.length; i += 4) o.push([q[i], q[i + 1], q[i + 2]]); return o; };
  const avg = (l) => hx([0, 1, 2].map(i => l.reduce((n, v) => n + v[i], 0) / l.length));
  const low = avg(px(0, .76, 1, .06)), top = avg(px(0, .03, 1, .1));
  d.achtergrond = top; d.achtergrond2 = low; d.hoek = 180; d.hoeken ??= 16;
  const cr = (a, b) => { const p = fxLum(a), q = fxLum(b); return (Math.max(p, q) + .05) / (Math.min(p, q) + .05); };
  const zones = [...px(.04, .24, .42, .2), ...px(.04, .44, .9, .06), ...px(.04, .62, .9, .24)].map(hx).sort((a, b) => fxLum(a) - fxLum(b)), vlak = tpl.o[k].some(([t, p]) => t === 'decor' && (p.id === 'stof' || p.id === 'patroon')), dark = zones[Math.floor(zones.length * .1)], light = zones[Math.floor(zones.length * (vlak ? .88 : .94))], midden = zones[zones.length >> 1];
  const tint = fxMix(top, low, .5), T = [fxMix('#ffffff', tint, .08), fxMix('#0a0a10', tint, .12)], worst = (t) => Math.min(cr(t, dark), cr(t, light));
  const own = fxHex(d.tekst, ''), text = own && worst(own) >= 4.5 ? own : (vlak ? cr(T[0], midden) >= cr(T[1], midden) : worst(T[0]) >= worst(T[1])) ? T[0] : T[1]; d.tekst = text;   // een materiaal of patroon: kijk naar de kleur van het vlak zelf, niet naar een kaars of een stip
  const isL = fxLum(text) > .4;
  if (worst(text) < 5.6) {   // een zachte waas over de scène, alleen zo sterk als nodig
    const to = isL ? fxMix(low, '#000000', .55) : fxMix(low, '#ffffff', .6), bad = isL ? light : dark; let a = .1; while (a < .7 && cr(text, fxMix(bad, to, a)) < 6.4) a += .04;   // 6,4: kleine tekst (artiest, tijd, status) staat half doorzichtig
    const s = document.createElement('canvas'); s.width = W; s.height = H; const y = s.getContext('2d'), g = y.createLinearGradient(0, 0, W, 0), rgb = fxRgb(to).join(',');
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.42, `rgba(${rgb},${a})`); g.addColorStop(.75, `rgba(${rgb},${(a * .25).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},${(a * .2).toFixed(3)})`); y.fillStyle = g; y.fillRect(0, 0, W, H);
    const v = document.createElement('canvas'); v.width = W; v.height = H; const z = v.getContext('2d'), g2 = z.createLinearGradient(0, H * .44, 0, H); g2.addColorStop(0, `rgba(${rgb},0)`); g2.addColorStop(.16, `rgba(${rgb},${a})`); g2.addColorStop(1, `rgba(${rgb},${a})`); z.fillStyle = g2; z.fillRect(0, 0, W, H);
    y.globalAlpha = .85; y.drawImage(v, 0, 0);
    const g3 = y.createLinearGradient(0, H * .84, 0, H); g3.addColorStop(0, 'rgba(0,0,0,1)'); g3.addColorStop(1, 'rgba(0,0,0,0)'); y.globalAlpha = 1; y.globalCompositeOperation = 'destination-in'; y.fillStyle = g3; y.fillRect(0, 0, W, H);   // een kaart kan langer zijn dan de tekening: geen harde rand onderaan
    d.achtergrond2 = fxMix(low, to, a);
    tpl.o[k].push(['decor', { id: 'mist', waas: 1, name: _t('Waas (leesbaarheid)'), _c: { c: s, x: 0, y: 0, edge: true } }]);
  }
  // pb299: ptClean kijkt naar deze twee kleuren (onder de tekening zie je ze niet). Een donkere lucht bovenaan maakte donkere tekst op een lichte waas toch wit
  for (const f of ['achtergrond', 'achtergrond2']) for (let i = 0; i < 20 && (cr(text, d[f]) < 5 || cr(text, fxMix(d.achtergrond, d.achtergrond2, .5)) < 5); i++) d[f] = fxMix(d[f], isL ? '#000000' : '#ffffff', .1);
  // het accent (kopjes, voortgangsbalk) moet ook leesbaar zijn
  const sat = (h) => { const v = fxRgb(h), m = Math.max(...v); return m ? (m - Math.min(...v)) / m * Math.sqrt(m / 255) : 0; };
  const pool = tpl.o[k].filter(([t, p]) => t === 'decor' && p._c && p.id !== 'lucht' && p.name === undefined).flatMap(([, p]) => p.st === 'duotoon' ? [p.s2] : [p.c1, p.c2]).filter(Boolean).sort((a, b) => sat(b) - sat(a));   // geen accent gekozen: de sprekendste kleur uit de scène
  let acc = fxHex(tpl.d0?.accent, pool[0] || avg(px(.6, .3, .36, .14))); for (let i = 0; i < 12 && Math.min(cr(acc, dark), cr(acc, light)) < 3.6; i++) acc = fxMix(acc, isL ? '#ffffff' : '#000000', .14); d.accent = acc;
  if (!tpl.d0?.banner) { const m = avg(px(.02, .2, .96, .05)); d.banner = fxMix(fxMix(m, acc, .16), '#ffffff', isL ? .05 : .1); d.banner2 = fxMix(top, isL ? acc : '#ffffff', isL ? .08 : .2); /* de lucht vlak onder de banner loopt er zo in door */ }
  if (d.el?.kaart) { const kk = { ...d.el.kaart }; for (const f of ['bg', 'bg2', 'vl']) delete kk[f]; d.el = { ...d.el, kaart: kk }; }   // een eigen kaartkleur zou onder de scène uitsteken
  const el = d.el = { ...(d.el || {}) }, base = fxMix(low, isL ? '#ffffff' : '#000000', .1), btn = fxMix(base, acc, .3);
  const knop = { bg: btn, bg2: fxMix(btn, low, .3), rd: 1, rk: fxMix(btn, isL ? '#ffffff' : '#000000', .22), kl: cr(T[0], btn) >= cr(T[1], btn) ? T[0] : T[1] };
  for (const id of ['vriend', 'bericht']) { const own2 = { ...(el.knoppen || {}), ...(el[id] || {}) }; if (!own2.bg && !own2.vl) el[id] = { ...(el[id] || {}), ...knop }; }
  // koos de AI zelf kleuren, dan moet je de tekst nog wel kunnen lezen (was: wit op crème)
  for (const id of new Set([...Object.keys(el), ...(el.knoppen ? ['vriend', 'bericht', 'sluiten'] : [])])) {
    const btn = ['vriend', 'bericht', 'sluiten'].includes(id), o = { ...(btn ? el.knoppen || {} : {}), ...(el[id] || {}) }, b = fxHex(o.bg, ''), kl = fxHex(o.kl, '');
    if (b) { const b2 = fxHex(o.bg2, b), ok = (t) => Math.min(cr(t, b), cr(t, b2)), now = kl || (btn ? '#ffffff' : text); if (ok(now) < 4.5) el[id] = { ...(el[id] || {}), kl: ok('#ffffff') >= ok('#14141c') ? '#ffffff' : '#14141c' }; }
    else if (kl && !btn) { let q = kl; for (let i = 0; i < 12 && Math.min(cr(q, dark), cr(q, light)) < 3.6; i++) q = fxMix(q, isL ? '#ffffff' : '#000000', .14); el[id].kl = q; }
  }
}
// een antwoord van de server -> een sjabloon voor de editor. Zonder eigen banner zie je op een profiel de bannerkleur van het thema: een rustige kleur uit het ontwerp zelf
function aiTpl(cat, design, size) {
  const d = { ...(design.d || {}) };
  if (cat === 'profile_theme' && !d.banner) {
    // een donker ontwerp: dezelfde kleur maar lichter (mengen met het accent wordt al snel modderig); licht of bijna grijs: een tikje van het accent
    const a = fxHex(d.achtergrond, '#11142e'), b = fxHex(d.achtergrond2, a), c = fxHex(d.accent, b), [r, g, u] = fxRgb(a), mx = Math.max(r, g, u, 1), grey = mx - Math.min(r, g, u) < 14;
    const up = (k) => '#' + [r, g, u].map(v => Math.min(255, Math.round(v * Math.max(1, (mx + k) / mx))).toString(16).padStart(2, '0')).join('');
    if (fxLum(a) > .3 || grey) { d.banner = fxMix(a, c, .3); d.banner2 = fxMix(b, c, .12); } else { d.banner = up(62); d.banner2 = up(20); }
  }
  return { ai: true, t: design.name || 'AI-ontwerp', d0: { ...(design.d || {}) }, d, o: design.o || {}, size };
}
async function aiArt(cat, tpl) {   // de effect-data met de tekening erin, voor het voorbeeld en de schermafbeelding
  const d = crTplData(cat, tpl), urls = [];
  for (const [k, P] of Object.entries(crTplProj(cat, tpl, true))) { try { const a = await studio().artFrom(P); if (a) { urls.push(a.u); d[k] = a; } } catch {} }
  return [d, urls];
}
// de echte weergave even buiten beeld opbouwen en er iets mee doen
async function aiScene(cat, data, fn, w = 588, anon = false) {
  const sc = crScene(cat, { anon, ...(SCENE_PF.includes(cat) ? { w } : {}) }), probe = h('div', { class: 'cr-scene-probe', 'aria-hidden': 'true' }, sc.el);
  document.body.append(probe);
  try { await Promise.race([sc.render(data), new Promise(r => setTimeout(r, 5000))]); return sc.root() ? await fn(sc) : null; } finally { probe.remove(); }
}
// hoe groot het tekenvlak is en waar de onderdelen staan: { size: [b, h], boxes: { onderdeel: [x, y, b, h] } }
async function aiCtx(cat, nu) {   // nu: de waarden van het ontwerp in de editor (anders een leeg ontwerp)
  const slot = CR_SLOTS[cat][0][1], S2 = ART_SLOT[slot];
  if (slot === 'bd') return { size: [BD_WIDE, BD_WIDE] };   // pb292: met ruimte om de foto, zodat een krans ernaast past
  if (slot === 'sb') return { size: [S2.w, S2.h] };
  try {
    // op een telefoon is de kaart smaller, dus de banner komt verder over de tekening heen: low = tot waar (in punten van het tekenvlak)
    const low = cat === 'profile_theme' ? await aiScene(cat, nu || crTplData(cat, null), (sc) => {
      const r = sc.root().getBoundingClientRect(), q = sc.targets().find(([i]) => i === 'banner')?.[1]?.getBoundingClientRect();
      return q ? Math.round((q.bottom - r.top) * S2.w / r.width) : 0;
    }, 390) : 0;
    return await aiScene(cat, nu || crTplData(cat, null), (sc) => {
      const r = cat === 'site_theme' ? { left: 0, top: 0, width: 1280, height: 800 } : sc.root().getBoundingClientRect(), k = S2.w / r.width, boxes = {};
      for (const [id, el] of sc.targets()) {
        const q = el.getBoundingClientRect(); if (q.width < 2 || q.height < 2 || el === sc.root()) continue;
        const b = [(q.left - r.left) * k, (q.top - r.top) * k, q.width * k, q.height * k].map(Math.round), o = boxes[id];
        boxes[id] = o ? [Math.min(o[0], b[0]), Math.min(o[1], b[1]), Math.max(o[0] + o[2], b[0] + b[2]) - Math.min(o[0], b[0]), Math.max(o[1] + o[3], b[1] + b[3]) - Math.min(o[1], b[1])] : b;
      }
      return { size: [S2.w, Math.max(48, Math.min(S2.w * 2, Math.round(S2.w * r.height / r.width)))], boxes, ...(low ? { low } : {}) };
    });
  } catch { return null; }
}
async function aiShot(cat, data) {
  const imgs = new Map();
  for (const a of [data.art, data.art2]) if (a?.u) { const i = new Image(); i.src = a.u; try { await i.decode(); imgs.set(a.u, [i, a.f || 1]); await artDims(a.u, a.f || 1); } catch {} }   // (artDims: de verhouding moet bekend zijn, anders staat de tekening platgedrukt)
  return aiScene(cat, data, async (sc) => {
    const doc = sc.doc(); void doc.body.offsetWidth; await Promise.race([doc.fonts?.ready, new Promise(r => setTimeout(r, 2500))]);   // het lettertype van het ontwerp laadt nu pas
    const win = doc.defaultView, root = sc.root(), full = cat === 'site_theme', R = full ? { left: 0, top: 0, width: 1280, height: 800 } : root.getBoundingClientRect();
    const k = Math.min(3, Math.max(.6, (full ? 960 : 640) / R.width)), c = doc.createElement('canvas'); c.width = Math.round(R.width * k); c.height = Math.round(Math.min(R.height, R.width * 2.2) * k);
    try { const M = await (A.FOTO_P ||= import('./ontwerpfoto.js?v=1.0.0').catch((e) => { A.FOTO_P = null; throw e; })), f = await M.ontwerpFoto(doc, { left: R.left, top: R.top, width: R.width, height: Math.min(R.height, R.width * 2.2) }, k); if (f) return f.toDataURL('image/jpeg', .85).split(',')[1] || ''; } catch (e) { console.warn('Foto van het ontwerp', e); }   // v2.2.317: een echte foto; lukt dat niet, dan tekenen we het hieronder na
    const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#0d0f22'; x.fillRect(0, 0, R.width, R.height);
    const clear = /^(transparent|rgba\(.*, 0\))$/;
    const grad = (css, X, Y, W, H) => {   // "linear-gradient(160deg, rgb(..) 0%, ...)"
      const m = /linear-gradient\((?:([-\d.]+)deg,\s*)?((?:rgba?\([^)]*\)[^,)]*,?\s*)+)\)/.exec(css); if (!m) return null;
      const a = (m[1] === undefined ? 180 : +m[1]) * Math.PI / 180, L = Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a)), cx = X + W / 2, cy = Y + H / 2, dx = Math.sin(a) * L / 2, dy = -Math.cos(a) * L / 2;
      const g = x.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy), st = [...m[2].matchAll(/(rgba?\([^)]*\))\s*([\d.]+%)?/g)];
      st.forEach((q, i) => g.addColorStop(Math.min(1, Math.max(0, q[2] ? parseFloat(q[2]) / 100 : st.length > 1 ? i / (st.length - 1) : 0)), q[1])); return g;
    };
    const path = (X, Y, W, H, r) => { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, W, H, Math.min(r, W / 2, H / 2)); else x.rect(X, Y, W, H); };
    const walk = (el, op) => {
      const cs = win.getComputedStyle(el); if (cs.display === 'none') return;
      op *= parseFloat(cs.opacity); if (!(op > .02)) return;
      const q = el.getBoundingClientRect(), X = q.left - R.left, Y = q.top - R.top, W = q.width, H = q.height, see = cs.visibility !== 'hidden';
      if (see && W > 0 && H > 0) {
        const rad = parseFloat(cs.borderTopLeftRadius) * (/%$/.test(cs.borderTopLeftRadius) ? Math.min(W, H) / 100 : 1) || 0; x.globalAlpha = op;
        if (!clear.test(cs.backgroundColor)) { x.fillStyle = cs.backgroundColor; path(X, Y, W, H, rad); x.fill(); }
        if (cs.webkitBackgroundClip !== 'text' && cs.backgroundImage !== 'none') { const g = grad(cs.backgroundImage, X, Y, W, H); if (g) { x.fillStyle = g; path(X, Y, W, H, rad); x.fill(); } }
        if (el.classList.contains('fx-art')) {
          const im = [...imgs].find(([u]) => el.style.getPropertyValue('--art').includes(u))?.[1], fr = el.querySelector('.fx-fr')?.getBoundingClientRect();
          if (im && fr) { x.save(); path(X, Y, W, H, rad); x.clip(); x.drawImage(im[0], 0, 0, im[0].width / im[1], im[0].height, fr.left - R.left, fr.top - R.top, fr.width, fr.height); x.restore(); }
          return;
        }
        const bw = parseFloat(cs.borderTopWidth); if (bw > 0 && cs.borderTopStyle !== 'none' && !clear.test(cs.borderTopColor)) { x.strokeStyle = cs.borderTopColor; x.lineWidth = bw; path(X + bw / 2, Y + bw / 2, W - bw, H - bw, rad); x.stroke(); }
      }
      for (const n of el.childNodes) {
        if (n.nodeType === 1) { if (n.localName !== 'svg' && n.localName !== 'style') walk(n, op); continue; }
        if (n.nodeType !== 3 || !see || !n.data.trim()) continue;
        x.globalAlpha = op; x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; x.fillStyle = clear.test(cs.color) || cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' ? '#ffffff' : cs.color;
        for (const m of n.data.matchAll(/\S+/g)) {
          const g = doc.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const t = g.getBoundingClientRect(); if (!t.width) continue;
          x.fillText(cs.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0], t.left - R.left, t.top - R.top + t.height / 2);
        }
      }
    };
    walk(full ? doc.body : root, 1);
    return c.toDataURL('image/jpeg', .85).split(',')[1] || '';
  }, undefined, true);
}
// een nieuw ontwerp vanuit een sjabloon (of leeg): de onderdelen staan meteen in de studio
// pb279: thema-sjablonen voor elke soort (een stijl met lettertype, deeltjes en tekst-animatie), met labels om te zoeken
const CR_TPL_TAGS = [_ta(['', 'Alles'], 1), _ta(['donker', 'Donker'], 1), _ta(['licht', 'Licht'], 1), _ta(['beweegt', 'Beweegt'], 1), _ta(['feestdagen', 'Feestdagen'], 1), _ta(['tekening', 'Met tekening'], 1)];
const CR_TPL_THUMB = { profile_theme: [360, 520], site_theme: [560, 420], music_skin: [420, 186], game_skin: [420, 110], chat_bubble: [420, 74], sidebar_anim: [420, 100] };   // zo groot schilderen we het voorbeeld op het kaartje
const aiTplLoad = () => A.AITPL_P || (A.AITPL_P = import('./aitpl.js?v=1.0.1').catch(e => { A.AITPL_P = null; throw e; }));
// de geschilderde sjablonen staan in js/aitpl.js; de ringen van een profielrand hebben geen tekening nodig
async function crTplList(cat) {
  const base = (CR_TPL[cat] || []).map(t => ({ ...t, tags: 'donker beweegt' })), M = await aiTplLoad();
  return [...M.THEMES.map(t => ({ t: t.t, p: t.id, k: t.k, tags: (cat === 'site_theme' || cat === 'sparks_badge' || cat === 'chat_bubble' ? t.tags.replace(' beweegt', '') : t.tags) + (cat === 'profile_border' || cat === 'sidebar_anim' ? ' beweegt' : '') })), ...base];
}
const crTplMini = async (cat, id) => {
  if (cat === 'game_skin') { const d = await crTplMini('music_skin', id); if (d) delete d.equalizer; return d; }   // pb312: hetzelfde schilderij als het muziekkaartje
  const J = await (A.TPLMINI_P ||= fetch(TPL_DIR + 'mini.json?v=1.0.0').then(r => r.ok ? r.json() : null).catch(() => null)), d = J?.c?.[cat]?.[id]; if (!d) return null;
  if (!d.art) return { ...d };
  try { const r = await fetch(TPL_DIR + cat + '-' + id + '.webp?v=' + J.v); return r.ok ? { ...d, art: { ...d.art, u: URL.createObjectURL(await r.blob()) } } : null; } catch { return null; }
};
// een geschilderd sjabloon uitwerken op de gevraagde maat (klein voor het kaartje, echt formaat als je het kiest)
async function crTplPaint(cat, tpl, size) {
  if (!tpl?.p) return tpl;
  const M = await aiTplLoad(), S2 = ART_SLOT[CR_SLOTS[cat][0][1]], z = size || (cat === 'profile_border' ? [BD_WIDE, BD_WIDE] : M.SIZE[cat]) || [S2.w, S2.h];
  const T = aiTpl(cat, M.design(tpl.p, cat, z[0], z[1]), z); if (cat === 'sidebar_anim') T.side = [.52, .9];   // de tekst heeft de kleur van de app (licht of donker): het schilderij blijft daar weg
  return aiPrep(cat, T);
}
/* het kaartje van de AI-ontwerper: een wens wordt getypt en het schilderij dat erbij hoort verschijnt. De drie scènes zijn echt geschilderd (js/aiart.js);
   bij minder beweging of de prestatiestand staat er een stil. */
const CR_AI_DEMO = [_ta(['noorderlicht', 'noorderlicht boven de bergen'], 1), _ta(['zonsondergang', 'zonsondergang met palmen'], 1), _ta(['ruimte', 'planeet in een paarse nevel'], 1)];
function crAiCard(cat) {
  const txt = h('span', { class: 'ait-t' }), pics = h('div', { class: 'ait-pics' }), el = h('div', { class: 'crs-tpl-pv ait', 'aria-hidden': 'true' }, h('div', { class: 'ait-in' }, pics, h('i', { class: 'ait-shine' }), h('div', { class: 'ait-ask' }, h('i', { class: 'ait-star', html: AIT_STAR }), txt)));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.perf === '1', wait = (ms) => new Promise(r => setTimeout(r, ms)), list = calm ? CR_AI_DEMO.slice(0, 1) : CR_AI_DEMO;
  const pic = async ([id], i) => {
    const [M, A] = await Promise.all([aiTplLoad(), aiArtLoad()]), W = 400, H = cat === 'profile_theme' ? 500 : 250, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
    for (const [, p] of M.design(id, cat === 'profile_theme' ? 'profile_theme' : 'site_theme', W, H).o.art) { await A.ready(p); const l = A.drawDecor(W, H, p); if (l) { x.globalAlpha = p.op || 1; x.drawImage(l, 0, 0); } await wait(8); }
    pics.append(c); return c;
  };
  (async () => {
    await wait(0); const done = [];
    txt.textContent = list[0][1];
    try { done.push(await pic(list[0], 0)); } catch { return; }
    done[0].classList.add('on'); if (calm) return;
    for (let i = 1; el.isConnected; i++) {
      await wait(3200); const n = i % list.length; if (!el.isConnected) return;
      try { done[n] ||= await pic(list[n], n); } catch { return; }
      if (document.hidden) { i--; continue; }
      for (let t = txt.textContent; t && el.isConnected; t = t.slice(0, -2)) { txt.textContent = t.slice(0, -2); await wait(16); }
      for (let k = 1; k <= list[n][1].length && el.isConnected; k++) { txt.textContent = list[n][1].slice(0, k); await wait(38); }
      await wait(260); done.forEach((c, j) => c?.classList.toggle('on', j === n));
    }
  })();
  return el;
}
const AIT_STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.1 6.1a2.6 2.6 0 0 0 1.5 1.5l6 2-6 2a2.6 2.6 0 0 0-1.5 1.5L12 21.5l-2.1-5.9a2.6 2.6 0 0 0-1.5-1.5l-6-2 6-2a2.6 2.6 0 0 0 1.5-1.5z"/></svg>';
function crFromTpl(cat, tpl) {
  const E = crNew(cat, tpl);
  E.proj = crTplProj(cat, tpl);
  return E;
}
/* pb152b: stijl-knoppen. Een stijl is een palet (zoals studio().smartPalette het maakt: bg1/bg2 achtergrond, c1/c2 kleuren, accent, text, fx effectkleur, dark)
   met een lettertype (font), tekst-effect (tfx) en ronde hoeken (r). crApplyPal zet het op de velden die de categorie heeft; crRestyler maakt de onderdelen passend. */
const CR_STYLES = [
  _ta({ t: 'Neon', dark: true, bg1: '#05010f', bg2: '#1a0b2e', c1: '#22d3ee', c2: '#f0abfc', accent: '#22d3ee', text: '#e0f2fe', fx: '#db2777', font: 'mono', tfx: 'gloed', r: 6 }, 't'),
  _ta({ t: 'Pastel', dark: false, bg1: '#fdf2f8', bg2: '#e0e7ff', c1: '#f9a8d4', c2: '#a5b4fc', accent: '#a855f7', text: '#4c1d95', fx: '#fbcfe8', font: 'rond', tfx: 'geen', r: 22 }, 't'),
  _ta({ t: 'Retro', dark: false, bg1: '#fef3c7', bg2: '#fed7aa', c1: '#ea580c', c2: '#0d9488', accent: '#b45309', text: '#431407', fx: '#fdba74', font: 'dik', tfx: 'schaduw', r: 10 }, 't'),
  _ta({ t: 'Goud', dark: true, bg1: '#140f05', bg2: '#3b2a08', c1: '#fbbf24', c2: '#fde68a', accent: '#f59e0b', text: '#fef3c7', fx: '#f59e0b', font: 'serif', tfx: 'gloed', r: 14 }, 't'),
  _ta({ t: 'Oceaan', dark: true, bg1: '#03141f', bg2: '#0b3550', c1: '#38bdf8', c2: '#2dd4bf', accent: '#38bdf8', text: '#e0f7ff', fx: '#0369a1', font: 'rond', tfx: 'schaduw', r: 18 }, 't'),
  _ta({ t: 'Natuur', dark: false, bg1: '#ecfdf5', bg2: '#d9f99d', c1: '#16a34a', c2: '#84cc16', accent: '#15803d', text: '#14532d', fx: '#bbf7d0', font: 'serif', tfx: 'geen', r: 12 }, 't'),
  _ta({ t: 'Minimaal', dark: false, bg1: '#ffffff', bg2: '', c1: '#111827', c2: '#6b7280', accent: '#111827', text: '#111827', fx: '#e5e7eb', font: 'sans', tfx: 'geen', r: 4 }, 't'),
  _ta({ t: 'Candy', dark: false, bg1: '#fce7f3', bg2: '#ddd6fe', c1: '#ec4899', c2: '#8b5cf6', accent: '#db2777', text: '#831843', fx: '#ffffff', font: 'rond', tfx: 'omlijning', r: 24 }, 't')
];
const crMix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function crApplyPal(cat, v, p) {
  const sch = Object.fromEntries(ED_SCHEMA[cat].map(x => [x[0], x]));
  const set = (k, val) => { if (sch[k] && val !== undefined) v[k] = val; };
  set('modus', p.dark ? 'donker' : 'licht');
  set('achtergrond', p.bg1); set('achtergrond2', p.bg2 || ''); set('tekst', p.text); set('accent', p.accent); set('accent2', p.c2);
  set('banner', p.c1); set('banner2', p.c2); set('paneel', crMix(p.bg1, p.text, p.dark ? .07 : .03));
  set('kleur', p.c1); set('kleur2', p.c2); set('rand', p.accent);
  if (sch.kleuren) v.kleuren = [...new Set([p.c1, p.accent, p.c2])];
  if (sch.lettertype && p.font) v.lettertype = p.font;
  if (sch.teksteffect && p.tfx) { v.teksteffect = sch.teksteffect[3].includes(p.tfx) ? p.tfx : 'gloed'; v.effectkleur = v.teksteffect === 'geen' ? '' : p.fx; }
  if (sch.hoeken && typeof p.r === 'number') v.hoeken = p.r;
  if (sch.randkleur && v.randdikte !== '') v.randkleur = p.accent;
  if (cat === 'profile_theme') {   // pb303: Vriend toevoegen en Bericht kleuren mee, met een leesbare tekst erop
    const S = studio(), low = (t) => Math.min(S.contrast(t, p.c1), S.contrast(t, p.c2)), one = (t) => S.contrast(t, p.accent);
    const two = Math.max(low('#ffffff'), low('#111827')) >= 4.5, f = two ? low : one, kl = f('#ffffff') >= f('#111827') ? '#ffffff' : '#111827';
    v.el = v.el || {};
    for (const id of ['bericht', 'vriend']) { const o = { ...(v.el[id] || {}), bg: two ? p.c1 : p.accent, kl }; if (two) o.bg2 = p.c2; else delete o.bg2; delete o.vl; v.el[id] = o; }
  }
}
// de onderdelen passend maken: vormen krijgen de kleuren van het palet, tekst een leesbare kleur op wat eronder ligt en het lettertype van de stijl
function crRestyler(v, p) {
  const S = studio(), font = { sans: _t('Sans'), serif: _t('Serif'), mono: _t('Mono'), rond: _t('Rond'), hand: _t('Handschrift'), dik: _t('Dik') }[p.font];
  const F = font && S.FONTS.find(f => f[0] === font), cols = [p.c1, p.accent, p.c2];
  return (slot) => (o, l, i) => {
    const u = CR_UNDER[slot], base = (u && v[u[0]]) || p.bg1;
    if (o.t === 'tekst') {
      o.f1 = S.contrast(p.text, base) >= 4.5 ? p.text : [p.accent, '#ffffff', '#111827'].sort((a, b) => S.contrast(b, base) - S.contrast(a, base))[0];
      o.f2 = ''; if (F) o.font = F[1];
      if (o.fx !== 'geen') o.fxc = p.fx;
    } else if (o.t === 'vorm') {
      o.f1 = cols[i % 3]; if (o.f2) o.f2 = cols[(i + 1) % 3];
      if (o.fx !== 'geen') o.fxc = o.f1;
      if (o.sw) o.sc = p.accent;
    }
  };
}
const crRow = (label, ...kids) => h('label', { class: 'cr-f' }, h('span', { class: 'cr-l', text: label }), ...kids);
// de knoppen voor de kleuren en effecten van een categorie; on() na elke wijziging
function crCtrls(E, on) {
  const colorIn = (val, cb, label, k) => crColor(val, cb, { label, sugs: k ? () => sugs(k) : null, palette: () => crPalOf(E.v) });   // pb279: eigen kleurkiezer
  // pb152b: passende kleuren naast een kleurveld: bij tekst leesbare kleuren op de achtergrond, anders kleuren die bij de rest passen
  const S = studio(), bgKey = ['achtergrond', 'kleur'].find(x => E.v[x]);
  const sugs = (k) => {
    const bg = E.v[bgKey] || '#1b1f3b', ref = k === bgKey || k === 'achtergrond2' || k === 'kleur2' ? (E.v.accent || E.v.banner || E.v.kleur2 || bg) : bg;
    const l = k === 'tekst' ? ['#ffffff', '#111827', ...S.harmony(bg)].filter(c => S.contrast(c, bg) >= 4.5) : S.harmony(ref);
    return [...new Set(l)].filter(c => c !== E.v[k]).slice(0, 4);
  };
  let rows = [];
  const fillSug = ([k, el]) => el.replaceChildren(...sugs(k).map(c => h('button', { class: 'cr-sug', type: 'button', style: 'background:' + c, title: _t('Past erbij: {0}', c), 'aria-label': _t('Kleur {0}', c),
    onclick: () => { E.v[k] = c; draw(); on(); } })));
  const sugRow = (k) => { const el = h('span', { class: 'cr-sugs', role: 'group', 'aria-label': _t('Past erbij') }); rows.push([k, el]); fillSug([k, el]); return el; };
  const sugAll = () => rows.forEach(fillSug);
  const ctrl = ([k, t, label, a, b, step, unit, def]) => {
    if (t === 'color') { const i = colorIn(E.v[k], (c, done) => { E.v[k] = c; on(); if (done) sugAll(); }, label, k); return crRow(label, i); }
    if (t === 'color2') {
      const cb = h('input', { type: 'checkbox', 'aria-label': _t('{0} aan', label) }); cb.checked = !!E.v[k];
      // pb280f: staat hij uit, dan het vakje in de kleur die nu echt gebruikt wordt (geen willekeurige kleur); aanzetten kiest een kleur die erbij past
      const base = () => fxHex(E.v[CR_OFF2[k]] || '', '') || fxHex(E.v.accent || E.v.kleur || E.v.achtergrond || '', '') || '#7c5cff';
      const ci = colorIn(E.v[k] || base(), (c) => { E.v[k] = c; cb.checked = true; on(); }, label, k);
      cb.addEventListener('change', () => {
        if (cb.checked && ci.dataset.v === base()) ci.set(sugs(k)[0] || crRand());
        E.v[k] = cb.checked ? ci.dataset.v : ''; if (!cb.checked) ci.set(base()); on();
      });
      return crRow(label, h('span', { class: 'cr-opt' }, cb, ci));
    }
    if (t === 'range') {
      const out = h('output', { class: 'cr-val' }), inp = h('input', { type: 'range', class: 'vol-range', min: a, max: b, step, value: E.v[k], 'aria-label': label });
      const show = () => { out.textContent = String(+inp.value).replace('.', ',') + unit; inp.style.setProperty('--p', ((inp.value - a) / (b - a) * 100) + '%'); };
      inp.addEventListener('input', () => { E.v[k] = +inp.value; show(); on(); }); show();
      return crRow(label, inp, out);
    }
    if (t === 'sec') return h('h4', { class: 'cr-sec', text: label });   // pb152: kopje
    if (t === 'font') {   // pb279: veel lettertypen: een keuzelijst (in het lettertype zelf)
      const se = h('select', { class: 'inp sm cr-font', 'aria-label': label }, ...TY_FONT_KEYS.map(x => h('option', { value: x, text: x[0].toUpperCase() + x.slice(1), style: TY_FONTS[x] ? 'font-family:' + TY_FONTS[x] : null })));
      se.value = E.v[k] || 'standaard'; se.style.fontFamily = TY_FONTS[se.value] || '';
      se.addEventListener('change', () => { E.v[k] = se.value; se.style.fontFamily = TY_FONTS[se.value] || ''; on(); });
      return crRow(label, se);
    }
    if (t === 'enum') return crRow(label, h('div', { class: 'cr-chips' }, ...(t === 'font' ? TY_FONT_KEYS : a).map(x => h('button', { class: 'shop-chip' + (E.v[k] === x ? ' on' : ''), type: 'button', text: x[0].toUpperCase() + x.slice(1),
      style: t === 'font' && TY_FONTS[x] ? 'font-family:' + TY_FONTS[x] : null,
      onclick: (ev) => { E.v[k] = x; ev.currentTarget.parentNode.querySelectorAll('.shop-chip').forEach(c => c.classList.toggle('on', c === ev.currentTarget)); on(); } }))));
    if (t === 'range2') {   // pb152: een schuif die je eerst aanzet (uit = standaard)
      const cb = h('input', { type: 'checkbox', 'aria-label': _t('{0} aan', label) }); cb.checked = E.v[k] !== '';
      const out = h('output', { class: 'cr-val' }), inp = h('input', { type: 'range', class: 'vol-range', min: a, max: b, step, value: E.v[k] === '' ? def : E.v[k], 'aria-label': label });
      const show = () => { out.textContent = cb.checked ? inp.value + unit : _t('standaard'); inp.style.setProperty('--p', ((inp.value - a) / (b - a) * 100) + '%'); inp.classList.toggle('off', !cb.checked); };
      inp.addEventListener('input', () => { cb.checked = true; E.v[k] = +inp.value; show(); on(); });
      cb.addEventListener('change', () => { E.v[k] = cb.checked ? +inp.value : ''; show(); on(); }); show();
      return crRow(label, h('span', { class: 'cr-opt rg' }, cb, inp), out);
    }
    if (t === 'bool') {
      const cb = h('input', { type: 'checkbox' }); cb.checked = !!E.v[k];
      cb.addEventListener('change', () => { E.v[k] = cb.checked; on(); });
      return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: label }), h('small', { text: a || '' })), cb, h('i'));
    }
    if (t === 'el') return null;   // pb279: Onderdelen hebben een eigen tabblad
    if (t === 'ring') {
      const list = h('div', { class: 'cr-ring' });
      const draw = () => list.replaceChildren(...E.v.kleuren.map((c, i) => h('span', { class: 'cr-ring-it' }, colorIn(c, (x) => { E.v.kleuren[i] = x; on(); }, _t('Kleur {0}', (i + 1))),
        E.v.kleuren.length > 1 ? h('button', { class: 'icon-btn sm', type: 'button', html: I.x, title: _t('Kleur weghalen'), 'aria-label': _t('Kleur weghalen'), onclick: () => { E.v.kleuren.splice(i, 1); draw(); on(); } }) : null)),
        E.v.kleuren.length < 6 ? h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Kleur</span>', I.plus), onclick: () => { E.v.kleuren.push(crRand()); draw(); on(); } }) : null);
      draw();
      return crRow(label, list, h('small', { class: 'cr-hint', text: _t('1 tot 6 kleuren. Vanaf 3 loopt het verloop rond je avatar.') }));
    }
    return null;
  };
  const box = h('div', { class: 'cr-ctrls' });
  // pb303: wat nu niets doet, staat er niet (richting zonder verloop, effectkleur zonder effect, snelheid zonder animatie, randkleur zonder rand)
  const NEED = { hoek: v => v.achtergrond2 || v.kleur2, effectkleur: v => v.teksteffect && v.teksteffect !== 'geen', patroonkleur: v => ['noorderlicht', 'sneeuw', 'twinkel'].includes(v.patroon),
    snelheid: v => (v.animatie || v.type) !== 'geen', randkleur: v => v.randdikte !== '' && v.randdikte !== undefined, banner2: v => v.banner };
  let nd = [];
  const need = () => { for (const [f, n] of nd) n.hidden = !f(E.v); };
  const on0 = on; on = () => { need(); on0(); };
  const draw = () => { rows = []; nd = []; box.replaceChildren(...ED_SCHEMA[E.cat].map(x => { const n = ctrl(x); if (n && NEED[x[0]]) nd.push([NEED[x[0]], n]); return n; }).filter(Boolean)); need(); };
  draw();
  return { box, draw };
}
// een kleurvakje dat de kiezer opent; btn.set(kleur) zet het van buitenaf
function crColor(val, onInput, o = {}) {
  let v = val || '#7c5cff';
  const btn = h('button', { class: 'crc-btn' + (o.sm ? ' sm' : ''), type: 'button', title: o.label || _t('Kleur'), 'aria-label': (o.label || _t('Kleur')) + ': ' + v });
  const show = () => { btn.style.setProperty('--c', v); btn.dataset.v = v; btn.setAttribute('aria-label', (o.label || _t('Kleur')) + ': ' + v); };
  show();
  btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (A.CRC_POP && A.CRC_POP.anchor === btn) return crcClose(); crcOpen(btn, v, (c, done) => { v = c; show(); onInput(c, done); }, o); if (A.CRC_POP) A.CRC_POP.anchor = btn; });
  btn.set = (c) => { if (c) { v = c; show(); } };
  return btn;
}

// het paneel met tabbladen: tabs = [[id, naam, icoon (svg), () => inhoud]]; op een telefoon schuift het als paneel omhoog uit de balk onderin
function crPanel() {
  const bar = h('div', { class: 'crp-tabs', role: 'tablist' }), body = h('div', { class: 'crp-body', role: 'tabpanel' });
  // pb303: op een telefoon is het paneel eerst laag (je ontwerp blijft zichtbaar); aan de greep trek je het hoger, lager of dicht
  const PH = { low: .3, hi: .62 };
  const grip = h('button', { class: 'crp-grip', type: 'button', 'aria-label': _t('Paneel hoger of lager maken (slepen of tikken)') });
  const setH = (v) => el.style.setProperty('--ph', Math.round(v) + 'px');
  let gd = null;
  grip.addEventListener('pointerdown', (e) => { e.preventDefault(); grip.setPointerCapture?.(e.pointerId); gd = { y: e.clientY, h: el.classList.contains('fold') ? 0 : body.offsetHeight, moved: false }; });
  grip.addEventListener('pointermove', (e) => { if (!gd) return; const d = gd.y - e.clientY; if (Math.abs(d) > 4) gd.moved = true; if (!gd.moved) return;
    const v = Math.max(0, Math.min(innerHeight * PH.hi, gd.h + d)); el.classList.toggle('fold', v < 40); if (v >= 40) setH(v); });
  const gend = (e) => { if (!gd) return; const g = gd; gd = null; if (g.moved || e.type !== 'pointerup') return; cyc(); };
  grip.addEventListener('pointerup', gend); grip.addEventListener('pointercancel', gend);
  const cyc = () => { if (el.classList.contains('fold')) { setH(innerHeight * PH.low); api.fold(false); } else if (body.offsetHeight < innerHeight * .45) setH(innerHeight * PH.hi); else { setH(innerHeight * PH.low); api.fold(true); } };
  grip.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cyc(); } });
  const el = h('div', { class: 'crp' }, bar, grip, body);
  let tabs = [], cur = '', badges = {};
  const draw = () => bar.replaceChildren(...tabs.map(([id, t, ic]) => h('button', { class: 'crp-tab' + (id === cur ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(id === cur), 'data-tab': id,
    html: _t('{0}<span>{1}</span>{2}', (ic || ''), t, (badges[id] ? _t('<i class="crp-badge">{0}</i>', badges[id]) : '')),
    onclick: () => { if (id === cur && !el.classList.contains('fold')) { if (matchMedia('(max-width: 760px)').matches) api.fold(true); return; } api.show(id); } })));
  const api = {
    el,
    set(list, want) { tabs = list; const id = tabs.some(t => t[0] === want) ? want : tabs.some(t => t[0] === cur) ? cur : tabs[0]?.[0]; cur = ''; api.show(id, true); },
    show(id, quiet) {
      const t = tabs.find(x => x[0] === id); if (!t) return;
      const same = cur === id; cur = id; el.dataset.tab = id;
      if (!quiet) el.classList.remove('fold');
      body.replaceChildren(...[t[3]()].flat(Infinity).filter(Boolean));
      if (!same) body.scrollTop = 0;
      draw(); api.onShow?.(id);
    },
    refresh(id) { if (!id || id === cur) api.show(cur, true); },
    cur: () => cur,
    fold(v) { el.classList.toggle('fold', v); },
    badge(id, n) { if ((badges[id] || 0) === (n || 0)) return; badges[id] = n || 0; draw(); }
  };
  return api;
}
const CRP_IC = {
  ontwerp: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.1-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="7.5" cy="11" r="1.4" fill="currentColor"/><circle cx="10.5" cy="7" r="1.4" fill="currentColor"/><circle cx="15.5" cy="8" r="1.4" fill="currentColor"/></svg>',
  onderdeel: '<svg viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 13h7v7h-7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 7.5h7M16.5 4v7M4 16.5h7" stroke="currentColor" stroke-width="2"/></svg>',
  lagen: '<svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m3 13 9 5 9-5M3 17.5l9 5 9-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  gesch: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 3v5h5M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  teken: '<svg viewBox="0 0 24 24"><path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L9 17.8 5 19l1.2-4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 22h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  toevoeg: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
};

/* pb279: de geschiedenis van het ontwerp (de waarden in E.v, zonder de tekeningen: die hebben hun eigen geschiedenis in de studio) en een
   leesbare naam voor een wijziging ("Naam: kleur", "Achtergrond", "3 onderdelen verplaatst"). */
function crSnap(cat, v) {
  const o = JSON.parse(JSON.stringify(v || {}));
  for (const [k] of crSlots(cat)) delete o[k];
  return o;
}
const CR_KEY_T = _ta({ achtergrond: 'Achtergrond', achtergrond2: 'Tweede kleur', hoek: 'Richting verloop', tekst: 'Tekstkleur', accent: 'Accent', accent2: 'Tweede accent', patroon: 'Patroon', patroonkleur: 'Patroonkleur',
  banner: 'Banner', banner2: 'Tweede bannerkleur', modus: 'Modus', paneel: 'Panelen', kleuren: 'Kleuren', dikte: 'Dikte', gloed: 'Gloed', animatie: 'Animatie', snelheid: 'Snelheid', kleur: 'Kleur',
  kleur2: 'Tweede kleur', rand: 'Rand', equalizer: 'Equalizer', type: 'Effect', glans: 'Glans', lettertype: 'Lettertype', teksteffect: 'Tekst-effect', effectkleur: 'Effectkleur', hoeken: 'Ronde hoeken',
  randdikte: 'Rand', randkleur: 'Randkleur', plek: 'Plek', deeltjes: 'Deeltjes', foto: 'Foto', verloop: 'Verloop' }, 'achtergrond', 'achtergrond2', 'hoek', 'tekst', 'accent', 'accent2', 'patroon', 'patroonkleur', 'banner', 'banner2', 'modus', 'paneel', 'kleuren', 'dikte', 'gloed', 'animatie', 'snelheid', 'kleur', 'kleur2', 'rand', 'equalizer', 'glans', 'lettertype', 'teksteffect', 'effectkleur', 'hoeken', 'randdikte', 'randkleur', 'plek', 'deeltjes', 'foto', 'verloop');
function crDiffLabel(cat, a, b) {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => k !== 'el' && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const ea = a.el || {}, eb = b.el || {}, ids = [...new Set([...Object.keys(ea), ...Object.keys(eb)])].filter(id => JSON.stringify(ea[id]) !== JSON.stringify(eb[id]));
  const nm = (id) => (EL_DEF[cat].find(d => d[0] === id) || [, id])[1];
  if (ids.length > 1 && !keys.length) {
    const moved = ids.every(id => { const x = ea[id] || {}, y = eb[id] || {}; return Object.keys({ ...x, ...y }).every(k => k === 'x' || k === 'y' || x[k] === y[k]); });
    return ids.length + ' onderdelen ' + (moved ? 'verplaatst' : 'aangepast');
  }
  if (ids.length === 1 && !keys.length) {
    const x = ea[ids[0]] || {}, y = eb[ids[0]] || {}, ks = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k]));
    if (!Object.keys(y).length) return nm(ids[0]) + ' hersteld';
    if (ks.every(k => k === 'x' || k === 'y')) return nm(ids[0]) + ' verplaatst';
    return nm(ids[0]) + ': ' + ks.map(k => (EL_P[k]?.[1] || k).toLowerCase().replace(/ \(.*\)$/, '')).slice(0, 2).join(', ');
  }
  if (keys.length > 3 || (keys.length && ids.length)) return _t('Stijl veranderd');
  return keys.map(k => CR_KEY_T[k] || k).join(', ') || _t('Wijziging');
}

// pb279: de belangrijkste eigenschappen per soort onderdeel (eerst te zien); de rest staat onder Meer instellingen
const EL_MAIN = { txt: ['kl', 'lt', 'fx', 'ta', 'gr'], box: ['bg', 'kl', 'hk', 'fx', 'gr'], both: ['bg', 'kl', 'lt', 'hk', 'fx'], root: ['bg', 'hk', 'fx', 'an', 'pt'], rtxt: ['kl', 'lt', 'fx', 'ta'], bar: ['kl', 'ho', 'fx'] };
// alle kleuren van een ontwerp (voor "Jouw ontwerp" in de kleurkiezer en het ontwerp-palet)
function crPalOf(v) {
  const out = [], add = (c) => { if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) out.push(c.toLowerCase()); };
  for (const [k, x] of Object.entries(v || {})) {
    if (k === 'el') { for (const s of Object.values(x || {})) for (const [kk, y] of Object.entries(s || {})) if (EL_P[kk]?.[0] === 'color') add(y); }
    else if (k === 'kleuren' && Array.isArray(x)) x.forEach(add);
    else if (k === 'verloop' && Array.isArray(x)) x.forEach(s => add(s?.c));
    else if (k === 'deeltjes' && x) { add(x.k); add(x.k2); }
    else add(x);
  }
  const n = {}; for (const c of out) n[c] = (n[c] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a]);
}
// een kleur overal in het ontwerp vervangen (het ontwerp-palet)
function crPalSwap(v, from, to) {
  from = from.toLowerCase();
  const sw = (c) => typeof c === 'string' && c.toLowerCase() === from ? to : c;
  for (const [k, x] of Object.entries(v)) {
    if (k === 'el') { for (const s of Object.values(x || {})) for (const kk of Object.keys(s)) if (EL_P[kk]?.[0] === 'color') s[kk] = sw(s[kk]); }
    else if (k === 'kleuren' && Array.isArray(x)) v[k] = x.map(sw);
    else if (k === 'verloop' && Array.isArray(x)) x.forEach(s => { if (s) s.c = sw(s.c); });
    else if (k === 'deeltjes' && x) { x.k = sw(x.k); if (x.k2) x.k2 = sw(x.k2); }
    else if (typeof x === 'string') v[k] = sw(x);
  }
}
/* pb153 + pb279: het paneel Onderdeel: het gekozen onderdeel (of meerdere) opmaken. Eerst de belangrijkste dingen, de rest onder Meer instellingen;
   een ↺ zet een eigenschap terug op wat het ontwerp al doet. o = { pick(id), act(naam, id), align(soort), ai(id, vraag) } (van de editor). */
// pb303: een instelling staat er pas als hij iets doet (bijv. de kleur van het effect pas als er een effect is)
const EL_NEED = { kl2: s => s.kl && !s.bg && !s.vl, bg: s => !s.vl, bg2: s => s.bg && !s.vl, fc: s => s.fx || s.hv === 'oplichten', fs: s => s.fx, rk: s => s.rd > 0, as: s => s.an, pk: s => s.pt, pg: s => s.pt };
// en een onderdeel staat er pas als het te zien is: de equalizer als hij aan staat; de avatar bij een profielrand (daar doet geen enkele instelling iets) alleen als een oud ontwerp hem gebruikt
const elShown = (E, id) => !!E.v.el?.[id] || !(E.cat === 'profile_border' && id === 'foto' || E.cat === 'music_skin' && !E.v.equalizer && (id === 'equalizer' || EL_SUBOF.music_skin?.[id]));
const EL_START = { fs: 100, la: 0, hk: 12, rd: 2, op: 100, gr: 100, x: 0, y: 0, dr: 0, as: 3, br: 2.5, ho: 100, zi: 0 };
// pb289: wat de AI niet aanpast (zelfde lijst als NO_AI op de server): je profielfoto kies je zelf, je muziekstatus en profielrand zijn eigen ontwerpen
const EL_NOAI = { profile_theme: ['banner', 'avatar', 'muziek', 'vakmuziek', 'kopmuziek'], profile_border: ['foto'], sidebar_anim: ['avatar'] };
function crEl(E, on, o = {}) {
  const defs = EL_DEF[E.cat]; if (!defs) return null;
  if (!E.v.el || typeof E.v.el !== 'object') E.v.el = {};
  const sel = (E.sel || []).filter(id => defs.some(d => d[0] === id));
  if (E.elSel === '' && !sel.length) {   // pb280l: niets gekozen (klik naast het ontwerp): eerst een onderdeel kiezen
    const ps = h('select', { class: 'inp sm cr-el-pick', 'aria-label': _t('Onderdeel kiezen') }, h('option', { value: '', text: _t('Kies een onderdeel…') }),
      ...defs.filter(d => !EL_SUBOF[E.cat]?.[d[0]] && elShown(E, d[0])).map(([id, t]) => h('option', { value: id, text: t + (E.v.el[id] ? ' •' : '') })));
    ps.addEventListener('change', () => { if (ps.value) o.pick?.(ps.value); });
    return h('div', { class: 'cr-el' }, h('div', { class: 'cr-el-head' }, ps), h('p', { class: 'hint', text: _t('Klik een onderdeel aan in je ontwerp om het op te maken, of kies er hierboven een.') }));
  }
  if (!defs.some(d => d[0] === E.elSel)) E.elSel = defs[0][0];
  const ids = sel.length > 1 ? sel : [E.elSel];
  const def = (id) => defs.find(d => d[0] === id);
  const st = (id) => E.v.el[id] || {};
  const nm = (id) => def(id)[1];
  const setAll = (k, v) => {
    for (const id of ids) {
      if (!EL_KIND[def(id)[2]].includes(k)) continue;
      const s = { ...st(id) };
      if (v === undefined) delete s[k]; else s[k] = v;
      if (Object.keys(s).length) E.v.el[id] = s; else delete E.v.el[id];
    }
    need(); on();
  };
  const needs = []; let moreEl = null;   // [eigenschap, rij]
  const need = () => { for (const [k, n] of needs) n.hidden = !ids.some(id => EL_NEED[k](st(id))); if (moreEl) moreEl.hidden = [...moreEl.lastElementChild.children].every(n => n.hidden); };
  const first = st(ids[0]), can = (k) => ids.every(id => EL_KIND[def(id)[2]].includes(k));
  const pal = () => crPalOf(E.v);
  const reset = (k, has) => h('button', { class: 'icon-btn sm cr-rs', type: 'button', title: _t('Terug naar standaard'), 'aria-label': _t('Terug naar standaard'), disabled: !has, html: '↺',
    onclick: (e) => { e.preventDefault(); setAll(k, undefined); o.redraw?.(); } });
  const row = (label, ...kids) => h('div', { class: 'cr-f cr-ep' }, h('span', { class: 'cr-l', text: label }), ...kids);
  const prop = (k) => { const n = prop0(k); if (n && EL_NEED[k]) needs.push([k, n]); return n; };
  const prop0 = (k) => {
    const [t, label, a, b, step, unit] = EL_P[k], v = first[k], has = v !== undefined && v !== false;
    if (t === 'bool') return null;   // (dik en schuin staan als knopjes bij het lettertype)
    if (t === 'grad') return row(label, crGrad(v, (val) => { setAll(k, val); if (val === undefined) o.redraw?.(); }, { c1: first.bg || CR.elLook?.(ids[0], 'bg'), c2: first.bg2 || crMix(first.bg || CR.elLook?.(ids[0], 'bg') || '#7c5cff', '#000000', .4), palette: pal }));
    if (t === 'color') {
      // pb280f: bij "standaard" de kleur die het onderdeel nu echt heeft (gemeten in de weergave)
      const dflt = k === 'fc' ? (first.kl || '#ffffff') : CR.elLook?.(ids[0], k) || (k === 'bg' ? (E.v.accent || E.v.kleur || '#7c5cff') : k === 'kl' ? (E.v.tekst || '#ffffff') : (E.v.accent || E.v.kleur || '#7c5cff'));
      const sw = crColor(v || dflt, (c) => { setAll(k, c); rs.disabled = false; auto.hidden = true; }, { label, palette: pal, sm: true });
      const auto = h('small', { class: 'cr-auto', text: _t('standaard') }); auto.hidden = has;
      const rs = reset(k, has);
      return row(label, h('span', { class: 'cr-ev' }, auto, sw, rs));
    }
    if (t === 'num') {
      const out = h('output', { class: 'cr-val' }), inp = h('input', { type: 'range', class: 'vol-range', min: a, max: b, step, value: has ? v : EL_START[k] ?? a, 'aria-label': label });
      const rs = reset(k, has);
      const show = (on2) => { out.textContent = on2 ? String(+inp.value).replace('.', ',') + unit : _t('standaard'); inp.style.setProperty('--p', ((inp.value - a) / (b - a) * 100) + '%'); inp.classList.toggle('off', !on2); };
      inp.addEventListener('input', () => { show(true); rs.disabled = false; setAll(k, +inp.value); }); show(has);
      return row(label, h('span', { class: 'cr-ev rg' }, inp, out, rs));
    }
    const list = t === 'font' ? TY_FONT_KEYS : a, none = t === 'font' ? 'standaard' : 'geen', now = v || none;
    if (t === 'font' || list.length > 5) {
      const se = h('select', { class: 'inp sm', 'aria-label': label }, ...list.map(x => h('option', { value: x, text: x === 'geen' ? _t('Geen') : x[0].toUpperCase() + x.slice(1), style: t === 'font' && TY_FONTS[x] ? 'font-family:' + TY_FONTS[x] : null })));
      se.value = now;
      se.addEventListener('change', () => setAll(k, se.value === none ? undefined : se.value));
      if (t === 'font') { se.style.fontFamily = TY_FONTS[now] || ''; se.addEventListener('change', () => { se.style.fontFamily = TY_FONTS[se.value] || ''; }); }
      const bi = t === 'font' && can('dk') ? h('span', { class: 'cr-bi' }, ...['dk', 'sc'].map(x => h('button', { class: 'shop-chip cr-b-' + x + (first[x] ? ' on' : ''), type: 'button', text: x === 'dk' ? 'B' : 'I', title: x === 'dk' ? _t('Dik') : _t('Schuin'), 'aria-pressed': String(!!first[x]),
        onclick: (e) => { const on2 = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', on2); e.currentTarget.setAttribute('aria-pressed', String(on2)); setAll(x, on2 || undefined); } }))) : null;
      return row(label, h('span', { class: 'cr-ev' }, se, bi));
    }
    return row(label, h('div', { class: 'cr-chips' }, ...list.map(x => h('button', { class: 'shop-chip' + (now === x ? ' on' : ''), type: 'button', text: x[0].toUpperCase() + x.slice(1),
      onclick: (ev) => { ev.currentTarget.parentNode.querySelectorAll('.shop-chip').forEach(c => c.classList.toggle('on', c === ev.currentTarget)); setAll(k, x === none ? undefined : x); } }))));
  };
  // de keuzelijst met alle onderdelen (om er een te kiezen zonder te klikken op het ontwerp)
  const pickSel = h('select', { class: 'inp sm cr-el-pick', 'aria-label': _t('Onderdeel kiezen') }, ...defs.filter(d => (!EL_SUBOF[E.cat]?.[d[0]] && elShown(E, d[0])) || ids.includes(d[0])).map(([id, t]) =>
    h('option', { value: id, text: t + (E.v.el[id] ? ' •' : '') })));
  pickSel.value = ids.length > 1 ? '' : E.elSel;
  if (ids.length > 1) pickSel.prepend(h('option', { value: '', text: _t('{0} onderdelen gekozen', ids.length) })), pickSel.value = '';
  pickSel.addEventListener('change', () => { if (pickSel.value) o.pick?.(pickSel.value); });
  const k1 = def(ids[0])[2], hid = ids.every(id => st(id).uit), lock = ids.every(id => E.lock?.[id]);
  const tb = (ic, t, fn, on2) => h('button', { class: 'icon-btn sm' + (on2 ? ' on' : ''), type: 'button', title: t, 'aria-label': t, 'aria-pressed': on2 === undefined ? null : String(!!on2), html: ic, onclick: fn });
  const head = h('div', { class: 'cr-el-head' }, pickSel,
    can('uit') ? tb(hid ? CR_IC.eyeOff : CR_IC.eye, hid ? _t('Tonen') : _t('Verbergen'), () => { setAll('uit', hid ? undefined : true); o.redraw?.(); }, hid) : null,
    can('x') ? tb(lock ? CR_IC.lock : CR_IC.unlock, lock ? _t('Vastgezet: klik om los te maken') : _t('Vastzetten (niet per ongeluk verslepen)'), () => o.act?.('lock'), lock) : null,
    tb(CR_IC.reset, ids.length > 1 ? _t('Deze onderdelen herstellen') : nm(ids[0]) + ' herstellen', () => o.act?.('reset')),
    ids.length === 1 && (EL_ART[E.cat]?.[ids[0]] || k1 === 'root' || ids[0] === 'banner') ? tb(CR_IC.brush, _t('Tekenen op {0}', nm(ids[0]).toLowerCase()), () => o.act?.('draw')) : null);
  const kids = [head];
  if (hid) { kids.push(h('p', { class: 'hint cr-el-off', text: _t('{0} verborgen. Klik op het oogje om {1} weer te tonen.', (ids.length > 1 ? _t('Deze onderdelen zijn') : _t('{0} is', nm(ids[0]))), (ids.length > 1 ? _t('ze') : _t('het'))) })); }
  else {
    if (ids.length > 1) {
      const al = (k, t, ic) => h('button', { class: 'icon-btn sm', type: 'button', title: t, 'aria-label': t, html: ic, onclick: () => o.align?.(k) });
      kids.push(h('div', { class: 'cr-el-multi' },
        h('div', { class: 'cr-chips' }, ...ids.map(id => h('button', { class: 'shop-chip', type: 'button', text: nm(id), title: _t('Alleen {0} kiezen', nm(id).toLowerCase()), onclick: () => o.pick?.(id) }))),
        can('x') ? h('div', { class: 'cr-align', role: 'group', 'aria-label': _t('Uitlijnen') }, h('small', { text: _t('Uitlijnen') }),
          al('l', _t('Links uitlijnen'), CR_IC.al), al('c', _t('Midden (horizontaal)'), CR_IC.ac), al('r', _t('Rechts uitlijnen'), CR_IC.ar),
          al('t', _t('Boven uitlijnen'), CR_IC.at), al('m', _t('Midden (verticaal)'), CR_IC.am), al('b', _t('Onder uitlijnen'), CR_IC.ab),
          ids.length > 2 ? al('dh', _t('Gelijk verdelen (naast elkaar)'), CR_IC.dh) : null, ids.length > 2 ? al('dv', _t('Gelijk verdelen (onder elkaar)'), CR_IC.dv) : null) : null));
    }
    const kinds = ids.map(id => def(id)[2]);
    const noFx = ids.some(id => elNoFx(E.cat, id));
    const all = EL_KIND[kinds[0]].filter(k => k !== 'uit' && kinds.every(x => EL_KIND[x].includes(k)) && !(noFx && EL_FXK.includes(k)));
    const main = (EL_MAIN[kinds[0]] || []).filter(k => all.includes(k));
    // pb280g: met een effect (gloed, schaduw, omlijning) staat de kleur van dat effect er meteen onder
    if (all.includes('fc') && main.includes('fx')) main.splice(main.indexOf('fx') + 1, 0, 'fc', 'fs');   // pb280h: + hoe heftig
    const more = all.filter(k => !main.includes(k) && EL_P[k][0] !== 'bool');
    const noFxRow = noFx ? row(_t('Effect en ronde hoeken'), h('small', { class: 'hint cr-nofx', text: _t('Dit kan hier niet. {0}', [...new Set(ids.filter(id => elNoFx(E.cat, id)).map(id => EL_NOFX_WHY[id]))].join(' ')) })) : null;
    kids.push(h('div', { class: 'cr-el-props' }, ...main.map(prop), noFxRow));
    if (more.length) {
      const det = h('details', { class: 'cr-more' }, h('summary', { text: _t('Meer instellingen') }), h('div', { class: 'cr-el-props' }, ...more.map(prop)));
      det.open = A.CR_EL_MORE; det.addEventListener('toggle', () => { A.CR_EL_MORE = det.open; });
      kids.push(det); moreEl = det;
    }
    need();
    if (o.ai && ids.length === 1 && !(EL_NOAI[E.cat] || []).includes(ids[0])) {   // pb279: AI per onderdeel
      const q = h('input', { class: 'inp sm', maxlength: 160, placeholder: _t('Bijv. maak het neon en laat het zweven'), 'aria-label': _t('Wat moet de AI met {0} doen?', nm(ids[0]).toLowerCase()) });
      const go = h('button', { class: 'ghost sm', type: 'button', text: _t('✦ Doe maar') });
      const run = async () => { const t = q.value.trim(); if (Array.from(t).length < 3) return q.focus(); go.disabled = true; go.textContent = _t('Bezig…'); try { await o.ai(ids[0], t); } finally { go.disabled = false; go.textContent = _t('✦ Doe maar'); } };
      go.onclick = run; q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
      kids.push(h('div', { class: 'cr-el-ai' }, h('small', { text: _t('✦ AI voor {0}', nm(ids[0]).toLowerCase()) }), h('div', { class: 'cr-el-ai-r' }, q, go), aiLog().klein()));
    }
  }
  return h('div', { class: 'cr-el' }, ...kids);
}
const CR_IC = {
  eye: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="4" y="11" width="16" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="4" y="11" width="16" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V7a4 4 0 0 1 7.7-1.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  reset: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 3v5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  brush: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L9 17.8 5 19l1.2-4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  al: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 3v18" stroke="currentColor" stroke-width="2"/><rect x="7" y="6" width="12" height="4" rx="1" fill="currentColor"/><rect x="7" y="14" width="7" height="4" rx="1" fill="currentColor"/></svg>',
  ac: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 3v18" stroke="currentColor" stroke-width="2"/><rect x="5" y="6" width="14" height="4" rx="1" fill="currentColor"/><rect x="8" y="14" width="8" height="4" rx="1" fill="currentColor"/></svg>',
  ar: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M20 3v18" stroke="currentColor" stroke-width="2"/><rect x="5" y="6" width="12" height="4" rx="1" fill="currentColor"/><rect x="10" y="14" width="7" height="4" rx="1" fill="currentColor"/></svg>',
  at: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 4h18" stroke="currentColor" stroke-width="2"/><rect x="6" y="7" width="4" height="12" rx="1" fill="currentColor"/><rect x="14" y="7" width="4" height="7" rx="1" fill="currentColor"/></svg>',
  am: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 12h18" stroke="currentColor" stroke-width="2"/><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="8" width="4" height="8" rx="1" fill="currentColor"/></svg>',
  ab: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 20h18" stroke="currentColor" stroke-width="2"/><rect x="6" y="5" width="4" height="12" rx="1" fill="currentColor"/><rect x="14" y="10" width="4" height="7" rx="1" fill="currentColor"/></svg>',
  dh: '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="3" y="7" width="4" height="10" rx="1" fill="currentColor"/><rect x="10" y="7" width="4" height="10" rx="1" fill="currentColor"/><rect x="17" y="7" width="4" height="10" rx="1" fill="currentColor"/></svg>',
  dv: '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="7" y="3" width="10" height="4" rx="1" fill="currentColor"/><rect x="7" y="10" width="10" height="4" rx="1" fill="currentColor"/><rect x="7" y="17" width="10" height="4" rx="1" fill="currentColor"/></svg>'
};
function crMenuClose() { if (!A.CRM) return; const m = A.CRM; A.CRM = null; m.off(); m.el.remove(); }
// items: [label, fn, sneltoets, uit, aan, icoon] of null (= streepje)
function crMenu(x, y, items, host) {
  crMenuClose();
  const list = items.filter((it, i, l) => it || (i && l[i - 1] && i < l.length - 1));
  const el = h('div', { class: 'crm', role: 'menu' }, ...list.map(it => it ? h('button', { class: 'crm-i' + (it[4] ? ' on' : ''), type: 'button', role: 'menuitem', disabled: !!it[3],
    onclick: () => { crMenuClose(); it[1](); } }, it[5] ? h('i', { class: 'crm-ic', html: it[5], 'aria-hidden': 'true' }) : null, h('span', { text: it[0] }), it[2] ? h('kbd', { text: it[2] }) : null) : h('hr')));
  (host || document.body).append(el);
  const r = el.getBoundingClientRect();
  el.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px';
  el.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px';
  const btns = () => [...el.querySelectorAll('.crm-i:not(:disabled)')];
  const down = (e) => { if (!el.contains(e.target)) crMenuClose(); };
  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); crMenuClose(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); const l = btns(), i = l.indexOf(document.activeElement); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus(); }
  };
  setTimeout(() => document.addEventListener('pointerdown', down, true), 0);
  document.addEventListener('keydown', key, true);
  A.CRM = { el, off: () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key, true); } };
  btns()[0]?.focus({ preventScroll: true });
}
// verloop-bewerker: "hoek,#kleur plek,#kleur plek,…" (2 tot 6 kleuren); slepen = plek, klikken op de balk = kleur erbij, dubbelklik = kleur weg
function crGrad(val, onInput, o = {}) {
  const parse = (v) => { if (!v || !EL_VL_RE.test(v)) return null; const [a, ...st] = v.split(','); return { a: +a, s: st.map(x => { const [c, p] = x.split(' '); return [c, +p]; }) }; };
  let g = parse(val) || { a: 135, s: [[o.c1 || '#7c5cff', 0], [o.c2 || '#ff5fa2', 100]] }, sel = 0;
  const str = () => g.a + ',' + [...g.s].sort((x, y) => x[1] - y[1]).map(([c, p]) => c + ' ' + p).join(',');
  const bar = h('div', { class: 'crg-bar', title: _t('Klik om een kleur toe te voegen; sleep de bolletjes; dubbelklik om er een weg te halen') });
  const knobs = h('div', { class: 'crg-knobs' });
  const ang = h('input', { type: 'range', class: 'vol-range', min: 0, max: 355, step: 5, value: g.a, 'aria-label': _t('Richting van het verloop') });
  const angOut = h('output', { class: 'cr-val' });
  const dial = h('span', { class: 'crg-dial', 'aria-hidden': 'true' }, h('i'));
  const sw = h('span', { class: 'crg-c' });
  const off = h('button', { class: 'ghost sm', type: 'button', text: _t('Geen verloop'), onclick: () => { onInput(undefined, true); o.onOff?.(); } });
  const emit = (done) => { draw(); onInput(str(), done); };
  function draw() {
    bar.style.background = `linear-gradient(90deg, ${[...g.s].sort((x, y) => x[1] - y[1]).map(([c, p]) => c + ' ' + p + '%').join(', ')})`;
    knobs.replaceChildren(...g.s.map(([c, p], i) => {
      const k = h('button', { class: 'crg-k' + (i === sel ? ' on' : ''), type: 'button', style: `left:${p}%;--c:${c}`, 'aria-label': _t('Kleur {0} op {1}%', (i + 1), p) });
      k.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation(); sel = i; draw(); k.setPointerCapture?.(e.pointerId);
        const b = bar.getBoundingClientRect();
        const mv = (ev) => { g.s[i][1] = Math.max(0, Math.min(100, Math.round((ev.clientX - b.left) / b.width * 100))); emit(false); };
        const up = () => { k.removeEventListener('pointermove', mv); k.removeEventListener('pointerup', up); emit(true); };
        k.addEventListener('pointermove', mv); k.addEventListener('pointerup', up);
      });
      k.addEventListener('dblclick', () => { if (g.s.length > 2) { g.s.splice(i, 1); sel = 0; emit(true); } });
      k.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); g.s[i][1] = Math.max(0, Math.min(100, g.s[i][1] + d * 5)); emit(true); } if ((e.key === 'Delete' || e.key === 'Backspace') && g.s.length > 2) { g.s.splice(i, 1); sel = 0; emit(true); } });
      return k;
    }));
    ang.value = g.a; angOut.textContent = g.a + '°'; dial.style.setProperty('--a', g.a + 'deg'); ang.style.setProperty('--p', g.a / 355 * 100 + '%');
    sw.replaceChildren(crColor(g.s[sel][0], (c, done) => { g.s[sel][0] = c; emit(done); }, { label: _t('Kleur {0}', (sel + 1)), sm: true, palette: o.palette }));
  }
  bar.addEventListener('pointerdown', (e) => {
    if (g.s.length >= 6) return toast(_t('Een verloop heeft hoogstens 6 kleuren.'));
    const b = bar.getBoundingClientRect(), p = Math.round((e.clientX - b.left) / b.width * 100);
    const srt = [...g.s].sort((x, y) => x[1] - y[1]), nb = srt.find(x => x[1] >= p) || srt[srt.length - 1];
    g.s.push([nb[0], p]); sel = g.s.length - 1; emit(true);
  });
  ang.addEventListener('input', () => { g.a = +ang.value; emit(false); });
  ang.addEventListener('change', () => emit(true));
  draw();
  const presets = [[_t('Zonsondergang'), '#ff7e5f', '#feb47b'], [_t('Oceaan'), '#00c6ff', '#0072ff'], [_t('Neon'), '#f72585', '#4cc9f0'], [_t('Bos'), '#134e5e', '#71b280'], [_t('Regenboog'), '#ff5f6d', '#ffc371', '#47e891', '#3ec7ff', '#a66bff']];
  const pre = h('div', { class: 'crg-pre' }, ...presets.map(([t, ...cs]) => h('button', { class: 'crg-p', type: 'button', title: t, 'aria-label': _t('Verloop {0}', t), style: `background:linear-gradient(90deg, ${cs.join(', ')})`,
    onclick: () => { g = { a: g.a, s: cs.map((c, i) => [c, Math.round(i / (cs.length - 1) * 100)]) }; sel = 0; emit(true); } })));
  return h('div', { class: 'crg' }, h('div', { class: 'crg-track' }, bar, knobs), h('div', { class: 'crg-row' }, sw, dial, ang, angOut), pre, val ? off : null);
}
// pb279: Effecten in het tabblad Ontwerp: deeltjes en verloop op het hele item (het onderdeel "root")
function crExtras(E, on, note) {
  const root = (EL_DEF[E.cat] || []).find(d => d[2] === 'root'); if (!root) return [];
  const id = root[0], s = () => E.v.el?.[id] || {};
  const set = (k, v) => { E.v.el = E.v.el || {}; const o = { ...s() }; if (v === undefined) delete o[k]; else o[k] = v; if (Object.keys(o).length) E.v.el[id] = o; else delete E.v.el[id]; };
  const out = [h('h4', { class: 'cr-sec', text: _t('Effecten') })];
  if (E.cat !== 'site_theme') {
    const box = h('div', { class: 'cr-pt' });
    const drawPt = () => box.replaceChildren(...EL_PT.map(t => {
      const svg = t === 'geen' ? '' : `<svg viewBox="0 0 70 70" width="26" height="26" fill="currentColor" stroke="currentColor">${EL_PT_SVG[t]}</svg>`;
      return h('button', { class: 'shop-chip cr-pt-b' + ((s().pt || 'geen') === t ? ' on' : ''), type: 'button', 'aria-pressed': String((s().pt || 'geen') === t), title: t === 'geen' ? _t('Geen deeltjes') : _t('Deeltjes: {0}', t),
        html: _t('{0}<span>{1}</span>', svg, (t === 'geen' ? _t('Geen') : t[0].toUpperCase() + t.slice(1))), onclick: () => { set('pt', t === 'geen' ? undefined : t); drawPt(); drawMore(); note(_t('Deeltjes: {0}', t)); on(); } });
    }));
    const more = h('div', { class: 'cr-pt-more' });
    const drawMore = () => {
      more.hidden = !s().pt; if (more.hidden) return more.replaceChildren();
      const sz = h('input', { type: 'range', class: 'vol-range', min: 50, max: 200, step: 10, value: s().pg || 100, 'aria-label': _t('Grootte van de deeltjes') });
      sz.addEventListener('input', () => { set('pg', +sz.value === 100 ? undefined : +sz.value); on(); });
      sz.addEventListener('change', () => note(_t('Grootte van de deeltjes')));
      more.replaceChildren(h('div', { class: 'cr-f cr-ep' }, h('span', { class: 'cr-l', text: _t('Kleur') }), crColor(s().pk || E.v.accent || E.v.kleur || '#ffffff', (c, done) => { set('pk', c); on(); if (done) note(_t('Kleur van de deeltjes')); }, { label: _t('Kleur van de deeltjes'), sm: true, palette: () => crPalOf(E.v) })),
        h('div', { class: 'cr-f cr-ep' }, h('span', { class: 'cr-l', text: _t('Grootte') }), sz));
    };
    drawPt(); drawMore();
    out.push(h('div', { class: 'cr-f' }, h('span', { class: 'cr-l', text: _t('Deeltjes') }), box, more,
      h('small', { class: 'hint', text: _t('Zweven over je hele item. Wie liever geen bewegende effecten ziet, kan ze uitzetten in de instellingen.') })));
  }
  const gbox = h('div', { class: 'cr-f' });
  const drawG = () => gbox.replaceChildren(h('span', { class: 'cr-l', text: _t('Verloop met meer kleuren') }),
    s().vl ? crGrad(s().vl, (v, done) => { set('vl', v); on(); if (done) { note(v ? _t('Verloop') : _t('Verloop weg')); if (!v) drawG(); } }, { palette: () => crPalOf(E.v) })
      : h('button', { class: 'ghost sm', type: 'button', text: _t('+ Verloop maken'), title: _t('Een achtergrond met 2 tot 6 kleuren, in elke richting'), onclick: () => {
        set('vl', '135,' + (E.v.achtergrond || E.v.kleur || '#7c5cff') + ' 0,' + (E.v.achtergrond2 || E.v.accent || E.v.kleur2 || '#ff5fa2') + ' 100'); note(_t('Verloop')); on(); drawG(); } }));
  drawG();
  out.push(gbox);
  return out;
}
// pb279: de belangrijkste kleuren uit een foto (klein maken, kleuren in bakjes, de grootste die genoeg verschillen)
async function crPhotoColors(f) {
  const bmp = await createImageBitmap(f);
  const c = document.createElement('canvas'), n = 64; c.width = n; c.height = Math.max(1, Math.round(n * bmp.height / bmp.width));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const d = x.getImageData(0, 0, c.width, c.height).data, bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4, b = bins.get(k) || [0, 0, 0, 0];
    b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++; bins.set(k, b);
  }
  const all = [...bins.values()].sort((a, b) => b[3] - a[3]).map(b => [b[0] / b[3], b[1] / b[3], b[2] / b[3]]), out = [];
  for (const q of all) { if (out.every(o => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) > 48)) out.push(q); if (out.length >= 6) break; }
  return out.map(q => '#' + q.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''));
}
async function crEmojiPick(anchor, cb) {
  if (!A.CR_EMO) { A.CR_EMO = createEmojiPicker({ touch: IS_MOBILE, label: _t('Kies een sticker'), onPick: (ch) => { const f = A.CR_EMO.cb; A.CR_EMO.close(); f?.(ch); } }); A.CR_EMO.el.classList.add('rx-pop', 'cr-emo'); }
  A.CR_EMO.cb = cb;
  (document.querySelector('.crs') || document.body).append(A.CR_EMO.el);
  const r = anchor.getBoundingClientRect(), w = Math.min(360, innerWidth - 20);
  const place = () => { A.CR_EMO.el.style.width = w + 'px'; A.CR_EMO.el.style.left = Math.max(10, Math.min(r.left, innerWidth - w - 10)) + 'px'; const hh = A.CR_EMO.el.getBoundingClientRect().height || 400; A.CR_EMO.el.style.top = Math.max(10, Math.min(r.bottom + 6, innerHeight - hh - 10)) + 'px'; };
  const p = A.CR_EMO.open(); place(); await p; if (A.CR_EMO.isOpen()) place();
}
const CR_STK_KEY = 'crStickers';
const crStickers = () => { try { const l = JSON.parse(localStorage.getItem(CR_STK_KEY) || '[]'); return Array.isArray(l) ? l.filter(s => s && s.o && typeof s.o.t === 'string') : []; } catch { return []; } };
function crStickerSave(o, n) {
  const l = crStickers(); l.unshift({ o, n: n || _t('Sticker') });
  try { localStorage.setItem(CR_STK_KEY, JSON.stringify(l.slice(0, 40))); toast(_t('Bewaard bij Toevoegen > Mijn stickers.')); } catch { toast(_t('Bewaren lukte niet (te weinig ruimte in je browser).')); }
}
function crStickerDel(i) { const l = crStickers(); l.splice(i, 1); try { localStorage.setItem(CR_STK_KEY, JSON.stringify(l)); } catch {} }
// pb279: waarschuwingen: slecht leesbaar (met Maak leesbaar), buiten het vak, lijkt op iets uit de shop
function crWarnCalc(E) {
  const out = [], v = E.v, pair = (a, b) => typeof a === 'string' && typeof b === 'string' && /^#[0-9a-f]{6}$/i.test(a) && /^#[0-9a-f]{6}$/i.test(b);
  const best = (bg) => fxContrast('#ffffff', bg) >= fxContrast('#111111', bg) ? '#ffffff' : '#111111';
  if (pair(v.tekst, v.achtergrond) && fxContrast(v.tekst, v.achtergrond) < 3)
    out.push({ t: 'read', msg: _t('De tekst is slecht te lezen op de achtergrond.'), fix: () => { v.tekst = best(v.achtergrond); } });
  for (const [id, t, kind] of EL_DEF[E.cat] || []) {
    const s = v.el?.[id]; if (!s || s.uit) continue;
    if ((kind === 'both' || kind === 'box') && pair(s.kl, s.bg) && fxContrast(s.kl, s.bg) < 3) out.push({ t: 'read', msg: _t('{0}: de tekst is slecht te lezen op de achtergrond.', t), fix: () => { s.kl = best(s.bg); delete s.kl2; } });
    if (s.op !== undefined && s.op < 30) out.push({ t: 'read', msg: _t('{0} is bijna doorzichtig ({1}%).', t, s.op), fix: () => { s.op = 60; } });
    if (Math.abs(s.x || 0) > 400 || Math.abs(s.y || 0) > 300) out.push({ t: 'out', msg: _t('{0} staat ver weg; misschien valt het buiten het vak.', t), fix: () => { delete s.x; delete s.y; } });
  }
  return out;
}
async function crWarnList(E, box, o = {}) {
  const ws = crWarnCalc(E);
  const row = (w) => h('div', { class: 'cr-warn ' + w.t }, h('span', { text: w.msg }), w.fix ? h('button', { class: 'ghost sm', type: 'button', text: w.t === 'out' ? _t('Terugzetten') : _t('Maak leesbaar'), onclick: () => { w.fix(); o.fix?.(); } }) : null);
  box.replaceChildren(...ws.map(row));
  if (o.vak) box.append(h('div', { class: 'cr-warn out' }, h('span', { text: _t('Er steekt iets buiten het vak van je tekening ({0} keer). Dat is niet erg: het steekt straks ook uit.', o.vak) })));
  if (!o.similar) return;
  try {
    const r = await pbCall('/api/shop-create', { action: 'similar', category: E.cat, data: crData(E.cat, E.v) });
    if (box.isConnected && r?.items?.length) box.append(h('div', { class: 'cr-warn same' }, h('span', { text: _t('Dit lijkt erg op {0} uit de shop. Moderators keuren te gelijke ontwerpen vaak af.', r.items.slice(0, 3).map(x => '"' + x.name + '"').join(', ')) }),
      o.goDesign ? h('button', { class: 'ghost sm', type: 'button', text: _t('Aanpassen'), onclick: () => o.goDesign() }) : null));
  } catch {}
}
// pb279: groot voorbeeld in de editor: op verschillende plekken, als telefoon of computer, en echt uitproberen
const CRV_PLACES = { profile_theme: [_ta(['pf', 'Profiel'], 1)], profile_border: [_ta(['pf', 'Profiel'], 1)], music_skin: [_ta(['pf', 'Profiel'], 1)], game_skin: [_ta(['pf', 'Profiel'], 1)], sparks_badge: [_ta(['pf', 'Profiel'], 1)],
  chat_bubble: [_ta(['chat', 'Chat'], 1)], sidebar_anim: [_ta(['side', 'Chatlijst'], 1)], site_theme: [_ta(['app', 'Hele app'], 1)] };
function crPreview(host, cat, data, name, realFn) {
  host.querySelector(':scope > .crv')?.remove();
  let place = 'scene', dev = matchMedia('(max-width: 760px)').matches ? 'tel' : 'pc';
  const stage = h('div', { class: 'crv-stage' });
  // pb285: profielthema: het voorbeeldprofiel omzetten (2 rijen badges, geen links, ...), en een meeschuivende tekening zoals in het echt
  const pt = cat === 'profile_theme', demo = {}, demoBar = pt ? h('div', { class: 'crv-demo', role: 'group', 'aria-label': _t('Voorbeeldprofiel') }) : null;
  if (pt && data?.art?.m === 'mee' && !data.art.b) crFlowB(cat, { ...data }).then(d => { if (d.art?.b && wrap.isConnected) { data = d; draw(); } });
  const tabs = h('div', { class: 'crv-tabs', role: 'tablist' }), devs = h('div', { class: 'crv-devs', role: 'group', 'aria-label': _t('Scherm') });
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key, true); };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  function draw() {
    const pl = [...(CRV_PLACES[cat] || []), ['card', _t('Shopkaart')]];
    if (place === 'scene') place = pl[0][0];
    tabs.replaceChildren(...pl.map(([k, t]) => h('button', { class: 'shop-chip' + (k === place ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(k === place), text: t, onclick: () => { place = k; draw(); } })));
    devs.replaceChildren(...[['tel', _t('Telefoon')], ['pc', _t('Computer')]].map(([k, t]) => h('button', { class: 'shop-chip' + (k === dev ? ' on' : ''), type: 'button', text: t, disabled: place === 'card', onclick: () => { dev = k; draw(); } })));
    if (place === 'card') {
      stage.replaceChildren(h('div', { class: 'crv-cards' }, ...[false, true].map(big => h('div', { class: 'panel shop-card crv-card' }, crArt(cat, data, big), h('b', { text: name }), h('small', { class: 'hint', text: crCat(cat).t })))));
      return;
    }
    const tel = dev === 'tel', frame = h('div', { class: 'crv-dev ' + dev });
    if (demoBar) demoBar.replaceChildren(h('span', { class: 'hint', text: _t('Voorbeeldprofiel:') }), ...CR_DEMO_V.map(([k, t]) => h('button', { class: 'shop-chip' + (demo[k] ? ' on' : ''), type: 'button', text: t, 'aria-pressed': String(!!demo[k]),
      onclick: () => { demo[k] = !demo[k]; draw(); } })));
    const sc = crScene(cat, { demo: pt ? { ...demo } : undefined, flow: pt, w: tel ? 390 : null, h: tel ? 760 : null, fit: (W, H) => { const b = stage.getBoundingClientRect(); return Math.max(.2, Math.min(tel ? 1 : 1.4, (b.width - 64) / W, (b.height - 64) / H)); } });
    frame.append(sc.el); stage.replaceChildren(frame);
    sc.render(data);
  }
  const wrap = h('div', { class: 'crv', role: 'dialog', 'aria-modal': 'true', 'aria-label': _t('Voorbeeld') },
    h('div', { class: 'crv-top' }, h('b', { text: _t('Voorbeeld: {0}', name) }), tabs, devs,
      realFn ? h('button', { class: 'ghost sm', type: 'button', text: _t('Echt uitproberen'), title: _t('Draag het even echt in de app (alleen jij ziet het)'), onclick: () => { close(); realFn(); } }) : null,
      h('button', { class: 'glow sm', type: 'button', text: _t('Sluiten'), onclick: close })), demoBar, stage);
  host.append(wrap); draw();
  document.addEventListener('keydown', key, true);
  wrap.querySelector('.crv-top .glow')?.focus();
}
// pb279: korte rondleiding (één keer), sneltoetsen en hulp
const CR_TOUR_KEY = 'crTour1';
function crTourEnd() { A.CRT?.remove(); A.CRT = null; }
function crTour(host, force) {
  if (!force) { try { if (localStorage.getItem(CR_TOUR_KEY)) return; } catch {} }
  try { localStorage.setItem(CR_TOUR_KEY, '1'); } catch {}
  const steps = [['.crs-modes', _t('Bovenaan kies je wat je doet: Opmaken (het hele item: aanklikken, slepen, aan de hoekjes trekken) of Tekenen op de achtergrond of een onderdeel.')],
    ['.crp-tabs', _t('Hier vind je alles van wat je aangeklikt hebt: Ontwerp (kleuren, stijlen, effecten), Onderdeel, Lagen en Geschiedenis.')],
    ['.crs-ur', _t('Alles kun je ongedaan maken: met deze knoppen, Ctrl+Z, of op een telefoon met twee vingers tikken.')],
    ['.crs-try', _t('Bekijk je ontwerp groot, op verschillende plekken, als telefoon of als computer.')],
    ['.crs-help', _t('Hier staan alle sneltoetsen en kun je deze rondleiding opnieuw doen. Veel plezier!')]];
  let i = 0;
  const show = () => {
    crTourEnd();
    const [q, t] = steps[i], n = host.querySelector(q);
    if (!n || !n.getClientRects().length) { if (++i < steps.length) return show(); return; }
    const r = n.getBoundingClientRect();
    const tip = h('div', { class: 'crt', role: 'dialog', 'aria-label': _t('Rondleiding') }, h('p', { text: t }),
      h('div', { class: 'crt-a' }, h('small', { text: (i + 1) + ' / ' + steps.length }), h('button', { class: 'ghost sm', type: 'button', text: _t('Overslaan'), onclick: crTourEnd }),
        h('button', { class: 'glow sm', type: 'button', text: i < steps.length - 1 ? _t('Volgende') : _t('Klaar'), onclick: () => { if (++i < steps.length) show(); else crTourEnd(); } })));
    host.append(tip); A.CRT = tip;
    const tr = tip.getBoundingClientRect(), below = r.bottom + tr.height + 12 < innerHeight;
    tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - tr.width / 2, innerWidth - tr.width - 8)) + 'px';
    tip.style.top = (below ? r.bottom + 10 : Math.max(8, r.top - tr.height - 10)) + 'px';
    tip.classList.toggle('up', !below);
    n.classList.add('crt-hl'); setTimeout(() => n.classList.remove('crt-hl'), 1800);
    tip.querySelector('.glow')?.focus({ preventScroll: true });
  };
  setTimeout(() => { if (host.isConnected) show(); }, 700);
}
function crHelp(host, draw) {
  host.querySelector(':scope > .crh')?.remove();
  const keys = [[_t('Klik'), _t('Onderdeel kiezen')], [_t('Shift + klik of slepen over leeg vlak'), _t('Meer onderdelen tegelijk kiezen')],
    ['Pijltjes (Shift = 10 px)', _t('Gekozen onderdelen verschuiven')], [_t('Hoekjes slepen'), _t('Groter of kleiner')], [_t('Bolletje erboven slepen'), _t('Draaien (Shift = per 15°)')], [_t('Ctrl + scrollen'), _t('Groter of kleiner')],
    [_t('Dubbelklik'), _t('Tekenen op dat onderdeel')], [_t('Rechtsklik'), _t('Menu: stijl kopiëren, verbergen, voor/achter…')], [_t('Ctrl + C / Ctrl + V'), _t('Stijl kopiëren / plakken')], [_t('Ctrl + A'), _t('Alles kiezen')],
    [_t('H of Delete'), _t('Verbergen / tonen')], ['L', _t('Vastzetten / losmaken')], [_t('[ en ]'), _t('Naar achteren / naar voren')], [_t('Esc'), _t('Niets meer kiezen')]];
  const alg = [[_t('Ctrl + Z'), _t('Ongedaan maken')], [_t('Ctrl + Y of Ctrl + Shift + Z'), _t('Opnieuw')], ['?', _t('Deze hulp')]];
  const touch = [[_t('Knijpen'), _t('Inzoomen (op een onderdeel bij Opmaken: groter/kleiner en draaien)')], [_t('Twee vingers tikken'), _t('Ongedaan maken')], [_t('Lang drukken'), _t('Menu')], [_t('Dubbeltikken'), _t('Opmaken: tekenen op dat onderdeel. Tekenen: tekst aanpassen')]];
  // pb304: alle toetsen van de tekenstudio
  const dTools = [['A', _t('Kiezen en verslepen')], ['B', _t('Penseel')], ['E', _t('Gum')], ['S', _t('Spuitbus')], ['G', _t('Emmer (vullen)')], ['I', _t('Pipet (kleur pakken)')], ['L', _t('Lijn')], ['R', _t('Rechthoek')], ['O', _t('Ovaal')], ['U', _t('Verloop')], ['T', _t('Tekst')],
    ['K', _t('Vormen en stickers')], ['M', _t('Selecteren')], ['V', _t('Laag verplaatsen')]];
  const dKeys = [[_t('Klik'), _t('Tekst, vorm of foto kiezen')], [_t('Shift + klik of slepen over leeg vlak'), _t('Meer tegelijk kiezen')], [_t('Dubbelklik op tekst'), _t('Tekst aanpassen')], [_t('Rechtsklik'), _t('Menu: kopiëren, voor/achter, vastzetten…')],
    [_t('Ctrl + C / X / V'), _t('Kopiëren, knippen en plakken')], [_t('Ctrl + D'), _t('Dupliceren')], [_t('Ctrl + A'), _t('Alles kiezen')], [_t('Pijltjes (Shift = 10)'), _t('Verschuiven')], [_t('Delete'), _t('Verwijderen')], [_t('Alt + slepen'), _t('Niet vastklikken aan andere onderdelen')],
    ['X', _t('Eerste en tweede kleur wisselen')], [_t('[ en ]'), _t('Dunner / dikker')], [_t('+ en - (of Ctrl + scrollen)'), _t('In- en uitzoomen')], ['0', _t('Passend in beeld')], [_t('Spatie + slepen'), _t('Beeld verschuiven')], [_t('Esc'), _t('Niets meer kiezen')]];
  const close = () => { d.remove(); document.removeEventListener('keydown', key, true); };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const tbl = (l) => h('dl', { class: 'crh-l' }, ...l.flatMap(([k, t]) => [h('dt', {}, h('kbd', { text: k })), h('dd', { text: t })]));
  const d = h('div', { class: 'crh', role: 'dialog', 'aria-modal': 'true', 'aria-label': _t('Hulp en sneltoetsen') },
    h('div', { class: 'panel crh-box' }, h('div', { class: 'crs-pop-h' }, h('b', { text: _t('Hulp en sneltoetsen') }), h('button', { class: 'ghost sm', type: 'button', text: _t('Sluiten'), onclick: close })),
      h('h4', { class: 'cr-sec', text: _t('Overal') }), tbl(alg),
      ...(draw ? (l) => [...l.slice(4), ...l.slice(0, 4)] : (l) => l)([h('h4', { class: 'cr-sec', text: _t('Bij Opmaken') }), tbl(keys), h('h4', { class: 'cr-sec', text: _t('Telefoon en tablet') }), tbl(touch),
        h('h4', { class: 'cr-sec', text: _t('Bij tekenen') }), tbl(dKeys), h('h4', { class: 'cr-sec', text: _t('Bij tekenen: gereedschap') }), h('div', { class: 'crh-t' }, ...dTools.map(([k, t]) => h('span', {}, h('kbd', { text: k }), t)))]),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Rondleiding opnieuw'), onclick: () => { close(); crTour(host, true); } }))));
  d.addEventListener('pointerdown', (e) => { if (e.target === d) close(); });
  host.append(d); document.addEventListener('keydown', key, true);
  d.querySelector('button')?.focus();
}
function crStudio(E0, paint, opt) {
  CR.close?.();
  // pb279: twee stappen: Ontwerpen en Klaar maken (naam, prijs en insturen samen)
  const STEPS = [[1, _t('Ontwerpen')], [2, _t('Klaar maken')]];
  let E = null, step = 1, cur = '', stus = {}, keepOld = new Set(), saveT = 0, popOpen = false, ended = false;
  const body = h('div', { class: 'crs-body' });
  const page = h('div', { class: 'crs-page' }); page.hidden = true;
  const panel = crPanel();
  const refreshPanel = (id) => panel.refresh(id);
  const catBtn = h('button', { class: 'ghost sm crs-cat', type: 'button', onclick: () => openPop() });
  const stepsEl = h('nav', { class: 'crs-steps', 'aria-label': _t('Stappen') });
  const slotsEl = h('div', { class: 'crs-slots', role: 'group', 'aria-label': _t('Wat doe je') });
  const modeHint = h('small', { class: 'crs-mode-hint' });
  const prevBtn = h('button', { class: 'ghost sm', type: 'button', text: _t('Vorige'), onclick: () => go(step - 1) });
  const nextBtn = h('button', { class: 'glow sm', type: 'button', text: _t('Volgende'), onclick: () => go(step + 1) });
  const undoBtn = h('button', { class: 'icon-btn crs-undo', type: 'button', title: _t('Ongedaan maken (Ctrl+Z)'), 'aria-label': _t('Ongedaan maken'), html: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 14 4 9l5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', onclick: () => undo() });
  const redoBtn = h('button', { class: 'icon-btn crs-redo', type: 'button', title: _t('Opnieuw (Ctrl+Y)'), 'aria-label': _t('Opnieuw'), html: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="m15 14 5-5-5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', onclick: () => redo() });
  // pb279: Preview opent een venster in de editor (op verschillende plekken, telefoon of computer)
  const tryBtn = h('button', { class: 'ghost sm crs-try', type: 'button', title: _t('Bekijk je ontwerp groot, op verschillende plekken in Infinitum'), 'aria-label': _t('Preview'), onclick: () => openPreview() },
    h('span', { class: 'crs-ph', html: I.eye }), h('span', { class: 'crs-lb', text: _t('Preview') }));   // pb280f: op de telefoon alleen het oogje
  const helpBtn = h('button', { class: 'icon-btn crs-help', type: 'button', title: _t('Hulp en sneltoetsen (?)'), 'aria-label': _t('Hulp en sneltoetsen'), text: '?', onclick: () => openHelp() });
  const samBtn = h('button', { class: 'ghost sm crs-sam', type: 'button', onclick: () => samOpen() }); samBtn.hidden = true;   // v2.2.307: samen ontwerpen
  // pb279: waarschuwingen (slecht leesbaar, buiten het vak): een knopje bovenaan met een menu en "Maak leesbaar"
  const warnBtn = h('button', { class: 'ghost sm crs-warnb', type: 'button', title: _t('Dingen die je misschien wilt verbeteren') }); warnBtn.hidden = true;
  let warnT = 0;
  function crWarnSoon() {
    clearTimeout(warnT);
    warnT = setTimeout(() => {
      if (!E || ended) return;
      const ws = crWarnCalc(E);
      warnBtn.hidden = !ws.length || step !== 1; warnBtn.textContent = '⚠ ' + ws.length;
      warnBtn.onclick = () => { const r = warnBtn.getBoundingClientRect(); crMenu(r.left, r.bottom + 4, crWarnCalc(E).map(w => [w.msg + (w.fix ? (w.t === 'out' ? _t('  → terugzetten') : _t('  → maak leesbaar')) : ''), () => { w.fix?.(); hNote(w.t === 'out' ? _t('Teruggezet') : _t('Leesbaar gemaakt')); refreshPanel(); fxChanged(); }, '', !w.fix]), host); };
    }, 600);
  }
  const top = h('div', { class: 'crs-top' },
    h('button', { class: 'ghost sm crs-x', type: 'button', title: _t('Je ontwerp blijft bewaard bij Concepten'), 'aria-label': _t('Sluiten'), onclick: () => finish() }, h('span', { class: 'crs-ph', text: '✕' }), h('span', { class: 'crs-lb', text: _t('Sluiten') })),
    catBtn, h('span', { class: 'crs-ur' }, undoBtn, redoBtn), stepsEl, h('div', { class: 'crs-nav' }, warnBtn, samBtn, helpBtn, tryBtn, prevBtn, nextBtn), h('div', { class: 'crs-modes' }, slotsEl, modeHint));
  const pop = h('div', { class: 'crs-pop' }); pop.hidden = true;
  // Alles (Opmaken): het echte item groot; aanklikken kiest een onderdeel, slepen verplaatst, grepen maken groter en draaien, dubbelklikken = erop tekenen
  const allStage = h('div', { class: 'crs-all-stage' }), allSide = h('div', { class: 'crs-all-side' });
  // pb303: bij een klein item (rand, badge, muziekkaartje) begin je ingezoomd; met de knop zie je het hele profiel
  const ZOOM_IN = { profile_border: 2.1, sparks_badge: 2, music_skin: 1.18, game_skin: 1.18 };
  let allIn = true, allInR = null;
  const inBtn = h('button', { class: 'ghost sm crs-in', type: 'button', onclick: () => { allIn = !allIn; allInR = null; drawIn(); allSc?.fit(); allMark(); } });
  const drawIn = () => { inBtn.hidden = !E || !ZOOM_IN[E.cat]; inBtn.textContent = allIn ? _t('Heel profiel') : _t('Inzoomen'); inBtn.setAttribute('aria-pressed', String(!allIn)); };
  function allView(W, H) {
    const k = E && allIn && ZOOM_IN[E.cat], b = zrect(allStage); if (!k || !b.width) return null;
    const st = getComputedStyle(allStage), w = b.width - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight), hh = b.height - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom);
    if (!allInR) { const q = allSc?.root()?.getBoundingClientRect(); if (!q?.width || w < 60 || hh < 60) return null; allInR = { x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width, h: q.height }; }   // (blijft staan tijdens het aanpassen, zodat het beeld niet verspringt)
    const s = Math.min(w / (allInR.w * k), hh / (allInR.h * k), 4.5), at = (v, c, full) => full * s <= v ? (v - full * s) / 2 : Math.min(0, Math.max(v - full * s, v / 2 - c * s));
    return { s, x: at(w, allInR.x, W), y: at(hh, allInR.y, H), w, h: hh };
  }
  const all = h('div', { class: 'crs-all' }, h('div', { class: 'crs-all-main' }, allStage, inBtn), allSide);
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (cur === '*' && allSc) { allSc.fit(); allZoom = allSc.scale(); allMark(); } }).observe(allStage);
  all.hidden = true;
  const host = h('div', { class: 'crs', role: 'dialog', 'aria-modal': 'true', 'aria-label': _t('Sparks-editor') }, top, h('div', { class: 'crs-main' }, body, all, page, pop));

  /* ---------- pb279: geschiedenis (ongedaan maken van alles) ----------
     Een stap is een wijziging van het ontwerp (t 'v': de waarden ervoor en erna, zonder tekeningen), een stap in een tekening (t 'd': die zit in de
     studio van tekenvlak k) of een groep (t 'g', bijv. een stijl die kleuren én onderdelen in tekeningen verandert). */
  const H_MAX = 150;
  let hist = [], fut = [], snap = null, hT = 0, hLabel = '';
  const hWeg = (l) => l.forEach(e => { for (const s of [e.a, e.b]) if (e.t === 'p' && s.api && s.api !== stus[e.k]) { s.api.destroy(); s.api = null; } });   // pb345: een bewaarde studio opruimen
  const hReset = () => { hWeg(hist); hWeg(fut); hist = []; fut = []; snap = E ? crSnap(E.cat, E.v) : null; clearTimeout(hT); hLabel = ''; drawUR(); };
  function hNote(label) { if (label) hLabel = label; clearTimeout(hT); hT = setTimeout(hCommit, 400); }
  function hCommit() {
    clearTimeout(hT);
    if (!E || !snap) return;
    const now = crSnap(E.cat, E.v);
    if (JSON.stringify(now) === JSON.stringify(snap)) { hLabel = ''; return; }
    hAdd({ t: 'v', a: snap, b: now, label: hLabel || crDiffLabel(E.cat, snap, now) });
    snap = now; hLabel = '';
  }
  function hAdd(e) { e.at = Date.now(); hist.push(e); if (hist.length > H_MAX) hWeg([hist.shift()]); hWeg(fut); fut = []; drawUR(); }
  const hDraw = (k, label) => { hCommit(); hAdd({ t: 'd', k, label: label || _t('Tekenen') }); };
  function hMerge(i0, label) { hCommit(); const l = hist.splice(i0); if (l.length > 1) hAdd({ t: 'g', list: l, label }); else if (l.length) { l[0].label = label; hist.push(l[0]); drawUR(); } }
  function vSet(o) {   // waarden terugzetten; de tekeningen blijven zoals ze in hun studio staan
    const keep = {};
    for (const [k] of crSlots(E.cat)) if (E.v[k]) keep[k] = E.v[k];
    E.v = { ...JSON.parse(JSON.stringify(o)), ...keep };
    if (!E.v.el) E.v.el = {};
    snap = crSnap(E.cat, E.v);
  }
  /* v2.2.307: samen: alleen terugzetten wat jij in die stap veranderde; wat een ander intussen aanpaste blijft staan */
  function vStap(van, naar) {
    if (!E.samen) return vSet(naar);
    const leg = (doel, a, b) => { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== 'el' && JSON.stringify(a[k]) !== JSON.stringify(b[k])) { if (b[k] === undefined) delete doel[k]; else doel[k] = JSON.parse(JSON.stringify(b[k])); } };
    leg(E.v, van, naar); E.v.el = E.v.el || {}; leg(E.v.el, van.el || {}, naar.el || {});
    snap = crSnap(E.cat, E.v);
  }
  async function hApply(e, back) {
    if (e.t === 'v') vStap(back ? e.b : e.a, back ? e.a : e.b);
    else if (e.t === 'd') { const api = stus[e.k]; if (api) { back ? api.undo() : api.redo(); if (e.k !== cur) await syncArt(e.k); } }
    else if (e.t === 'p') await pSet(e, back);
    else for (const x of back ? [...e.list].reverse() : e.list) await hApply(x, back);
  }
  /* pb345: de AI paste het ontwerp aan: de waarden en de hoofdtekening in één keer wisselen (t 'p', k = het tekenvak, a en b = ervoor en erna).
     De studio van ervoor blijft op pauze klaarstaan, zodat je na ongedaan maken ook de stappen dáárvoor nog terug kunt. */
  async function pSet(e, back) {
    const k = e.k, naar = back ? e.a : e.b, van = back ? e.b : e.a, open = cur === k;
    if (stus[k]) { await syncArt(k); stus[k].pause(); }
    Object.assign(van, { api: stus[k] || null, live: lives[k], ctx: ctx[k], box: elBoxes[k], oud: keepOld.has(k), P: E.proj[k] || null, art: E.v[k] || null, ai: E.ai || null });
    for (const o of [stus, lives, ctx, elBoxes, E.proj]) delete o[k]; keepOld.delete(k); delete E.v[k];
    vStap(van.v, naar.v);
    if (naar.art) E.v[k] = naar.art; if (naar.P) E.proj[k] = naar.P; if (naar.oud) keepOld.add(k); if (naar.live) lives[k] = naar.live; if (naar.ctx) ctx[k] = naar.ctx; if (naar.box) elBoxes[k] = naar.box; if (naar.ai) E.ai = naar.ai; else delete E.ai;
    if (naar.api) stus[k] = naar.api; naar.api = null; E.touched = true;
    if (open) { cur = ''; await openSlot(k); } else drawAll(true);
  }
  // een nieuwe stand (uit js/aiverder.js) in de editor zetten, als één stap die je ongedaan kunt maken
  async function pZet(st, label) {
    if (hBusy) return; hCommit(); hBusy = true;
    try {
      let art = null; if (st.P) try { art = await studio().artFrom(st.P); } catch {}
      const e = { t: 'p', k: st.k, label, a: { v: crSnap(E.cat, E.v) }, b: { v: crSnap(E.cat, st.v), P: st.P, art, ai: st.ai } };
      await pSet(e, false); hAdd(e);
    } finally { hBusy = false; }
    fxChanged(true); refreshPanel(); if (cur === '*') { mountPanel('*'); allMark(); } draftSoon();
  }
  let hBusy = false;
  async function undo() {
    if (!E || hBusy || step !== 1) return;
    hCommit();
    const e = hist.pop(); if (!e) return;
    hBusy = true; try { await hApply(e, true); } finally { hBusy = false; }
    fut.push(e); afterH(e.label, _t('Ongedaan: '));
  }
  async function redo() {
    if (!E || hBusy || step !== 1) return;
    const e = fut.pop(); if (!e) return;
    hBusy = true; try { await hApply(e, false); } finally { hBusy = false; }
    hist.push(e); afterH(e.label, _t('Opnieuw: '));
  }
  // naar een punt in de geschiedenis (n = aantal stappen dat gedaan blijft)
  async function hGoto(n) { hCommit(); while (hist.length > n && !hBusy) await undo(); while (hist.length < n && fut.length && !hBusy) await redo(); }
  function afterH(label, pre) {
    fxChanged(true); refreshPanel(); drawUR();
    if (cur === '*') allMark();
    crToastSoft(pre + label);
  }
  function drawUR() {
    undoBtn.disabled = !hist.length; redoBtn.disabled = !fut.length;
    undoBtn.title = hist.length ? _t('Ongedaan maken: {0} (Ctrl+Z)', hist[hist.length - 1].label) : _t('Ongedaan maken (Ctrl+Z)');
    redoBtn.title = fut.length ? _t('Opnieuw: {0} (Ctrl+Y)', fut[fut.length - 1].label) : _t('Opnieuw (Ctrl+Y)');
    panel.badge('gesch', 0);
    if (panel.cur() === 'gesch') refreshPanel('gesch');
  }
  function histList() {
    const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'net' : s < 3600 ? Math.round(s / 60) + _t(' min') : Math.round(s / 3600) + _t(' u'); };
    const row = (label, t, n, state) => h('button', { class: 'crs-h-row ' + state, type: 'button', onclick: () => hGoto(n), title: state === 'fut' ? _t('Opnieuw doen tot hier') : _t('Terug naar hier') },
      h('span', { text: label }), t ? h('small', { text: ago(t) }) : null);
    const rows = [row(_t('Begin'), 0, 0, hist.length ? 'done' : 'now'), ...hist.map((e, i) => row(e.label, e.at, i + 1, i === hist.length - 1 ? 'now' : 'done')),
      ...[...fut].reverse().map((e, i) => row(e.label, e.at, hist.length + i + 1, 'fut'))];
    const list = h('div', { class: 'crs-h-list', role: 'list' }, ...rows);
    requestAnimationFrame(() => list.querySelector('.now')?.scrollIntoView({ block: 'nearest' }));
    return [h('h4', { class: 'cr-sec', text: _t('Geschiedenis') }),
      h('p', { class: 'hint', text: _t('Alles wat je doet: kleuren, onderdelen, slepen en tekenen. Klik op een stap om terug te gaan; grijze stappen kun je opnieuw doen.') }),
      h('div', { class: 'crs-h-acts' }, h('button', { class: 'ghost sm', type: 'button', text: _t('↶ Ongedaan'), disabled: !hist.length, onclick: () => undo() }),
        h('button', { class: 'ghost sm', type: 'button', text: _t('↷ Opnieuw'), disabled: !fut.length, onclick: () => redo() })), list, versBox()];
  }
  // pb279: versies in je account (bewaren met een naam, of een oude terugzetten)
  let vers = null, versBusy = false;
  async function versLoad() {
    if (!E?.cloud) { vers = []; return; }
    try { const r = await pbCall('/api/shop-create', { action: 'draftGet', id: E.cloud }); vers = r.draft.versions; } catch { vers = []; }
  }
  function versBox() {
    if (!spaPb() || !E || E.samen) return null;
    if (vers === null) { vers = false; versLoad().then(() => { if (panel.cur() === 'gesch') refreshPanel('gesch'); }); }
    const save = h('button', { class: 'glow sm', type: 'button', text: _t('☁ Bewaar versie'), disabled: versBusy, onclick: async () => {
      const label = (await A.vulIn(_t('Naam van deze versie (mag leeg)')));
      if (label === null) return;
      versBusy = true; refreshPanel('gesch');
      if (stus[cur]) await syncArt(cur);
      const ok = await draftCloud(E, label.trim() || _t('Bewaard'));
      versBusy = false; if (ok) { crToastSoft(_t('Versie bewaard in je account')); await versLoad(); }
      refreshPanel('gesch');
    } });
    const when = (t) => new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const back = async (v) => {
      if (!await zeker(_t('Teruggaan naar de versie van {0}? Wat je nu hebt, wordt eerst als versie bewaard.', when(v.at)))) return;
      versBusy = true; refreshPanel('gesch');
      try {
        if (E.touched) { if (stus[cur]) await syncArt(cur); await draftCloud(E, _t('Voor het terugzetten'), true); }
        const r = await pbCall('/api/shop-create', { action: 'draftGet', id: E.cloud, at: v.at });
        const E2 = await draftOpen(await draftFromCloud(r.rec, E.cloud));
        CR.edit = null; crStudio(E2, paint); crToastSoft(_t('Versie teruggezet'));
      } catch (er) { toast(er?.message || _t('Terugzetten lukte niet.')); versBusy = false; refreshPanel('gesch'); }
    };
    return h('div', { class: 'crs-vers' },
      h('h4', { class: 'cr-sec', text: _t('Versies in je account') }),
      h('p', { class: 'hint', text: _t('Een versie blijft bewaard, ook op je andere apparaten. Als je de editor sluit, gaat er ook vanzelf een versie heen.{0}', (CR.cloud?.limits ? _t(' Je mag er {0} per concept hebben; de oudste valt eraf.', CR.cloud.limits.versions) : '')) }),
      save,
      vers === false ? h('small', { class: 'hint', text: _t('Laden…') })
        : vers.length ? h('div', { class: 'crs-h-list crs-vers-list', role: 'list' }, ...vers.map((v, i) => h('button', { class: 'crs-h-row' + (i ? ' done' : ' now'), type: 'button', disabled: versBusy || !i, title: i ? _t('Terug naar deze versie') : _t('Dit is de nieuwste versie'),
          onclick: () => back(v) }, h('span', { text: v.label || _t('Automatisch') }), h('small', { text: when(v.at) }))))
        : h('small', { class: 'hint', text: _t('Nog geen versies in je account.') }));
  }

  /* ---------- Alles (Opmaken) ---------- */
  let allZoom = 1, allRaf = 0, allFx = 0, allSc = null, allNew = false, allSeen = '';
  let act = null;   // wat de muis of vinger nu doet: { t: 'drag' | 'marq' | 'scale' | 'rot' | 'pinch', ... }
  const allLayer = h('div', { class: 'crs-all-hit', 'aria-hidden': 'true' });
  function drawAll() {
    if (cur !== '*' || !E) return;
    if (!allSc || allSc.cat !== E.cat || !allSc.el.isConnected) {
      if (!allSc || allSc.cat !== E.cat) allSc = crScene(E.cat, { fit: (W, H) => { const b = zrect(allStage); return !b.width ? 1 : Math.max(.15, Math.min(2.5, (b.width - 40) / W, (b.height - 40) / H)); }, view: allView, onPaint: () => requestAnimationFrame(() => {
        allMark(); crWarnSoon();
        if (allNew) { allNew = false; }
      }) }), allNew = true, allIn = true, allInR = null, drawIn();
      allStage.replaceChildren(allSc.el, allLayer);
    }
    allSc.render(crData(E.cat, E.v)).then(() => { allZoom = allSc.scale(); });
  }
  const selIds = () => { const l = (E.sel || []).filter(id => EL_DEF[E.cat].some(d => d[0] === id)); return l.length ? l : E.elSel ? [E.elSel] : []; };
  // pb280f: bij tekst telt alleen de tekst zelf (niet de lege ruimte ernaast); x, y = het punt op het scherm
  const isTxt = (id) => ['txt', 'stxt'].includes(elKind(id));
  function txtRect(n) { const rg = n.ownerDocument.createRange(); rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); return q.width || q.height ? rg : null; }
  function allHit(t, x, y, pick) {
    if (!t || !allSc) return null;
    let best = null;
    if (pick) allSc.focusOn(t);
    for (const [id, n] of allSc.targets(true)) {
      if (!n.contains(t) || EL_SUBOF[E.cat]?.[id]) continue;   // pb181c: streepjes horen bij de equalizer (één blokje)
      if (x !== undefined && isTxt(id)) { const rg = txtRect(n), q = rg && allSc.rect(rg), m = 6; if (q && (x < q.left - m || x > q.left + q.width + m || y < q.top - m || y > q.top + q.height + m)) continue; }
      const r = n.getBoundingClientRect(), a = r.width * r.height;
      if (!best || a <= best[2]) best = [id, n, a];   // pb166: even groot (kopjes / Kopje Badges): het onderdeel dat later in de lijst staat, het preciezere
    }
    return best;
  }
  // de rechthoek van een onderdeel op het scherm (alle stukjes samen; bijv. Kopjes zijn er meer)
  function idRect(id) {
    let r = null;
    for (const [i, n] of allSc.targets()) {
      if (i !== id) continue;
      const tr = isTxt(id) && txtRect(n), q = allSc.rect(tr || n); if (!q.width && !q.height) continue;
      r = r ? { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.left + q.width), bottom: Math.max(r.bottom, q.top + q.height) } : { left: q.left, top: q.top, right: q.left + q.width, bottom: q.top + q.height };
    }
    return r && { ...r, width: r.right - r.left, height: r.bottom - r.top, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2 };
  }
  /* pb280: het kader zoals het onderdeel er echt uitziet: de maat zonder verschuiven/schalen/draaien, en die drie daarna op het kader zelf.
     Zo draait en schaalt het kader mee (een rechte rechthoek eromheen klopte niet na draaien). Geeft null als er niets te zien is. */
  // local = in de punten van de scène zelf (voor de kaders die in de scène getekend worden), anders op het scherm
  function idBox(id, local) {
    const ns = allSc.targets().filter(([i]) => i === id).map(([, n]) => n);
    if (!ns.length) return null;
    const win = ns[0].ownerDocument.defaultView, cs = win.getComputedStyle(ns[0]), sc = local ? 1 : allSc.ss();
    const rectOf = local ? (n) => { const q = n.getBoundingClientRect(); return { left: q.left + win.scrollX, top: q.top + win.scrollY, width: q.width, height: q.height }; } : (n) => allSc.rect(n);
    const num = (v, d) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; };
    const tr = cs.translate && cs.translate !== 'none' ? cs.translate.split(' ') : [], scl = cs.scale && cs.scale !== 'none' ? cs.scale.split(' ') : [];
    const rot = cs.rotate && cs.rotate !== 'none' ? num(cs.rotate.split(' ').pop(), 0) : 0;
    let og = cs.transformOrigin.split(' ').map(v => num(v, 0));
    const keep = ns.map(n => ['translate', 'scale', 'rotate', 'transition'].map(k => [k, n.style.getPropertyValue(k), n.style.getPropertyPriority(k)]));
    for (const n of ns) for (const k of ['transition', 'translate', 'scale', 'rotate']) n.style.setProperty(k, 'none', 'important');
    let r = null, first = null;
    const txt = isTxt(id);
    for (const n of ns) {
      const tr = txt && txtRect(n), q = rectOf(tr || n); if (!q.width && !q.height) continue;   // pb280f: bij tekst het kader om de tekst zelf
      if (!first) first = tr ? rectOf(n) : q;   // (het draaipunt hoort bij het element)
      r = r ? { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.left + q.width), bottom: Math.max(r.bottom, q.top + q.height) } : { left: q.left, top: q.top, right: q.left + q.width, bottom: q.top + q.height };
    }
    ns.forEach((n, i) => { for (const [k, v, pr] of keep[i]) if (k !== 'transition') { if (v) n.style.setProperty(k, v, pr); else n.style.removeProperty(k); } });
    void ns[0].offsetWidth;   // eerst de oude stand terug, dan pas de overgang (anders animeert hij van 'none' terug)
    ns.forEach((n, i) => { const [k, v, pr] = keep[i][3]; if (v) n.style.setProperty(k, v, pr); else n.style.removeProperty(k); });
    if (!r) return null;
    if (txt) {   // pb280f: tekst draait en schaalt om --txo (de kant waar de tekst begint); zonder schaal of draaiing maakt het draaipunt niet uit
      const v = (cs.getPropertyValue('--txo').trim() || '0 50%').split(/\s+/), pc = (x) => /%$/.test(x) ? num(x, 0) / 100 : num(x, 0) / 100;
      og = [pc(v[0]) * first.width / sc, pc(v[1] ?? '50%') * first.height / sc];
    }
    const w = r.right - r.left, hh = r.bottom - r.top;
    const b = { left: r.left, top: r.top, width: w, height: hh, tx: num(tr[0], 0) * sc, ty: num(tr[1], 0) * sc, sx: num(scl[0], 1), sy: num(scl[1] ?? scl[0], 1), rot,
      ox: first.left - r.left + og[0] * sc, oy: first.top - r.top + og[1] * sc };
    // een punt (fx, fy in 0..1 van het kader) op het scherm, met alle omzettingen
    b.pt = (fx, fy) => {
      const a = b.rot * Math.PI / 180, x = (fx * w - b.ox) * b.sx, y = (fy * hh - b.oy) * b.sy;
      return [b.left + b.ox + b.tx + x * Math.cos(a) - y * Math.sin(a), b.top + b.oy + b.ty + x * Math.sin(a) + y * Math.cos(a)];
    };
    b.tf = `translate(${b.tx}px, ${b.ty}px) rotate(${b.rot}deg) scale(${b.sx}, ${b.sy})`;
    return b;
  }
  // pb280b: waar staat (0,0) van het vlak echt? Even meten met een onzichtbaar puntje, zodat kaders en grepen kloppen wat de browser ook doet (schuiven, uitlijnen, randen)
  function stageO() {   // -> [x0, y0, f]: een plek op het scherm (sx, sy) staat in het vlak op left = (sx - x0) / f (f = de GUI-schaal)
    const pr = (l) => { const n = h('i', { class: 'crs-all-box crs-probe', 'aria-hidden': 'true', style: `left:${l}px;top:${l}px;width:0;height:0;visibility:hidden` }); allStage.append(n); const r = n.getBoundingClientRect(); n.remove(); return r; };
    const a = pr(0), b = pr(1000);
    return [a.left, a.top, ((b.left - a.left) / 1000) || 1];
  }
  // pb280f: groter/kleiner aan een hoek: het punt aan de overkant (in punten van de scène, vanaf het draaipunt, zonder schaal) blijft staan
  function scaleAct(id, c, e) {
    const b = idBox(id); if (!b || !c) return null;
    // tekst: horizontaal blijft de kant waar de tekst begint staan (daar ligt het draaipunt, --txo), dan klopt het ook bij een langere of kortere naam
    const k = allSc.ss() || 1, fx = isTxt(id) ? b.ox / (b.width || 1) : c[1] === 'w' ? 1 : 0, fy = c[0] === 'n' ? 1 : 0, [ax, ay] = b.pt(fx, fy);
    // u = het ankerpunt t.o.v. het draaipunt, in de eigen richting van het onderdeel en zonder schaal (scène-punten)
    const u = [(fx * b.width - b.ox) / k, (fy * b.height - b.oy) / k];
    const st = E.v.el?.[id] || {};
    return { t: 'scale', id, cx: ax, cy: ay, d0: Math.hypot(e.clientX - ax, e.clientY - ay) || 1, gr0: st.gr ?? 100, u, rot: b.rot || 0, x0: st.x || 0, y0: st.y || 0 };
  }
  // welke greep (s = groter/kleiner, r = draaien) ligt onder dit punt op het scherm, of ''
  function hdlAt(x, y) {
    if (!hdlPts.length || !allSc) return '';
    const fr = allSc.fr(), sc = allSc.ss() || 1, px = (x - fr.left) / sc, py = (y - fr.top) / sc;
    let best = '', bd = Infinity;
    for (const p of hdlPts) { const d = Math.hypot(px - p.x, py - p.y); if (d <= p.rad && d < bd) { bd = d; best = p.h; hdlLast = p.c; } }
    return best;
  }
  const canK = (id, k) => EL_KIND[elKind(id)]?.includes(k);
  // kaders om de gekozen onderdelen (met grepen als je er één kiest) en om waar de muis is
  /* pb280b: de kaders en grepen worden in de scène zelf getekend (een laagje bovenop), in dezelfde punten als het onderdeel. Zo zitten ze er altijd precies
     omheen, hoe de browser de scène ook schaalt of verschuift. De grepen pak je met de muis via hdlPts (ook in punten van de scène). */
  let hdlPts = [], markHov = '', markRaf = 0, hdlLast = '';
  // pb280c: bewegen er onderdelen (animatie zoals Puls, Zweven of Wiebelen, op het onderdeel of op de kaart eromheen), dan elke frame opnieuw meten,
  // zodat het kader meebeweegt in plaats van op de plek te blijven waar het onderdeel was toen je het aanklikte
  const MOVE_AN = /^ty-(an-(puls|zweven|draaien|wiebelen|stuiteren)|ta-(golf|glitch)|hv-schud)$/;
  function markMoving() {
    const doc = allSc?.doc(); if (!doc?.getAnimations) return false;
    return doc.getAnimations().some(a => a.playState === 'running' && MOVE_AN.test(a.animationName || '') && !a.effect?.pseudoElement);
  }
  function markLoop() {
    if (markRaf) return;
    const tick = () => {
      markRaf = 0;
      if (ended || !allSc || cur !== '*' || act || (!selIds().length && !markHov) || !markMoving()) return;
      allMark(markHov, true);
    };
    markRaf = requestAnimationFrame(tick);
  }
  function allMark(hover, loop, own) {
    if (!allSc || cur !== '*') return;
    markHov = hover || '';
    const b = allStage.getBoundingClientRect(), doc = allSc.doc();
    hdlPts = [];
    if (!doc?.body) return;
    let ov = doc.getElementById('crsOv');
    if (!ov) { ov = doc.createElement('div'); ov.id = 'crsOv'; ov.setAttribute('aria-hidden', 'true'); }
    if (ov.parentNode !== doc.body || ov !== doc.body.lastElementChild) doc.body.append(ov);
    ov.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;z-index:2147483000;pointer-events:none;visibility:visible';
    const k = 1 / (allSc.ss() || 1), mk = (cls, css) => { const n = doc.createElement('i'); n.className = cls; n.style.cssText = css; ov.append(n); return n; };
    ov.replaceChildren();
    const box = (r, cls) => { const sx = Math.abs(r.sx || 1), sy = Math.abs(r.sy || 1), px = 3 * k / sx, py = 3 * k / sy;   // (de rand blijft even dik op het scherm)
      return mk('crs-all-box ' + cls, `position:absolute;visibility:visible;left:${r.left - px}px;top:${r.top - py}px;width:${r.width + 2 * px}px;height:${r.height + 2 * py}px;border-radius:${6 * k}px;`
        + `border-width:${2 * k / sy}px ${2 * k / sx}px;transform:${r.tf};transform-origin:${r.ox + px}px ${r.oy + py}px`); };
    const ids = selIds();
    for (const id of ids) { const r = idBox(id, true); if (r) box(r, 'sel' + (E.lock?.[id] ? ' lock' : '')); }
    if (own) box(own, 'hov');
    if (hover && !ids.includes(hover)) { const r = idBox(hover, true); if (r) box(r, 'hov'); }
    if (ids.length === 1 && !act && !E.lock?.[ids[0]] && !E.v.el?.[ids[0]]?.uit) {   // grepen: hoeken = groter/kleiner, bolletje bovenaan = draaien
      const id = ids[0], r = idBox(id, true), coarse = matchMedia('(pointer: coarse)').matches, sz = (coarse ? 22 : 12) * k;
      const hd = (cls, x, y, rot) => { hdlPts.push({ h: cls[0], c: cls.split(' ')[1] || '', x, y, rad: sz * .9 + 4 * k }); mk('crs-hdl ' + cls, `position:absolute;visibility:visible;left:${x}px;top:${y}px;width:${sz}px;height:${sz}px;margin:${-sz / 2}px 0 0 ${-sz / 2}px;border-width:${2 * k}px` + (rot ? `;rotate:${rot}deg` : '')); };
      if (r && canK(id, 'gr')) for (const [c, fx, fy] of [['nw', 0, 0], ['ne', 1, 0], ['sw', 0, 1], ['se', 1, 1]]) { const [x, y] = r.pt(fx, fy); hd('s ' + c, x, y); }
      if (r && canK(id, 'dr')) {   // het bolletje staat boven het midden van de bovenkant, in de richting waarin het onderdeel gedraaid is
        const [x, y] = r.pt(.5, 0), a = r.rot * Math.PI / 180, d = 26 * k;
        hd('r', x + d * Math.sin(a), y - d * Math.cos(a), r.rot);
      }
    }
    for (const x of sam?.d.who || []) {   // v2.2.307: wat een ander nu gekozen heeft
      const id = String(x.at || '').startsWith('*:') && x.at.slice(2), r = id && EL_DEF[E.cat].some(d => d[0] === id && d[2] !== 'root') && idBox(id, true); if (!r) continue;
      const kl = A.SAM.kleur(sam.d, x.uid), n = box(r, 'mee'), [tx, ty] = r.pt(0, 0); n.style.borderColor = kl;
      mk('crs-mee', `position:absolute;visibility:visible;left:${tx}px;top:${ty - 20 * k}px;font-size:${11 * k}px;padding:${2 * k}px ${6 * k}px;border-radius:${6 * k}px;background:${kl}`).textContent = A.SAM.wieIs(sam.d, x.uid).name;
    }
    markLoop();
    if (ids[0] && allSeen !== ids.join()) { allSeen = ids.join(); const r = idRect(ids[0]); if (r && (r.top < b.top || r.bottom > b.bottom)) allStage.scrollTop += r.top - b.top - Math.max(8, (b.height - r.height) / 2); }
  }
  const elKind = (id) => (EL_DEF[E.cat].find(d => d[0] === id) || [])[2];
  // pb280f: welke kleur heeft onderdeel id nu echt (voor het vakje bij "standaard"); k = bg (achtergrond), rk (rand) of een tekstkleur
  CR.elLook = (id, k) => {
    const n = allSc?.targets().find(([i]) => i === id)?.[1]; if (!n) return '';
    const win = n.ownerDocument.defaultView, rgb = (c) => { const m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+)(%?))?/.exec(c || ''); if (!m) return ''; const a = m[4] === undefined ? 1 : +m[4] / (m[5] ? 100 : 1); return a < .05 ? '' : '#' + [m[1], m[2], m[3]].map(x => Math.round(+x).toString(16).padStart(2, '0')).join(''); };
    if (k === 'bg') {
      const of = (cs) => rgb(cs.backgroundColor) || rgb((/rgba?\([^)]*\)/.exec(cs.backgroundImage) || [''])[0]);
      for (let x = n; x && x.nodeType === 1; x = x.parentElement) { const c = of(win.getComputedStyle(x)) || (x === n ? of(win.getComputedStyle(x, '::before')) || of(win.getComputedStyle(x, '::after')) : ''); if (c) return c; }
      return '';
    }
    const cs = win.getComputedStyle(n);
    return k === 'rk' ? rgb(cs.borderTopColor) || rgb(cs.color) : rgb(cs.color);
  };
  function allPick(id, add) {
    let l = selIds();
    if (add) l = l.includes(id) ? l.filter(x => x !== id) : [...l, id];
    else l = [id];
    if (!l.length) l = [id];
    E.sel = l; E.elSel = l[l.length - 1];
    allMark(); refreshPanel('onderdeel');
    if (panel.cur() !== 'onderdeel' && panel.cur() !== 'lagen') panel.show('onderdeel'); else panel.fold(false);
  }
  const allSet = (id, k, v) => { E.v.el = E.v.el || {}; const s = { ...(E.v.el[id] || {}) }; if (v === undefined) delete s[k]; else s[k] = v; if (Object.keys(s).length) E.v.el[id] = s; else delete E.v.el[id]; };
  const allSoon = () => { cancelAnimationFrame(allRaf); allRaf = requestAnimationFrame(() => drawAll()); clearTimeout(allFx); allFx = setTimeout(() => { fxChanged(); }, 400); };
  const clampXY = (v) => Math.max(-1000, Math.min(1000, Math.round(v)));
  const movable = (ids) => ids.filter(id => canK(id, 'x') && !E.lock?.[id]);
  const pts = new Map();
  let lastTap = { id: '', t: 0 }, longT = 0, twoTap = null;
  /* pb304: je eigen tekst, vormen en foto's (uit een tekening) aanklikken in Opmaken: dan ga je naar die tekening, met dat ding gekozen.
     Alleen als je het daar ook ziet: niet achter een dicht vlak (knop, banner), niet als er tekst van het profiel op ligt, en niet als het (bijna) alles vult. */
  function ownAt(x, y, hit) {
    if (!allSc) return null;
    const doc = allSc.doc(), fr = allSc.fr(), k = allSc.ss(), px = (x - fr.left) / k, py = (y - fr.top) / k; if (!doc) return null;
    const win = doc.defaultView, dicht = (n, tot) => { for (; n && n !== tot && n.nodeType === 1; n = n.parentElement) { const c = win.getComputedStyle(n), m = /rgba?\([^)]*?(?:[,/]\s*([\d.]+)(%?))?\)$/.exec(c.backgroundColor) || [], a = /^rgba|\//.test(c.backgroundColor) ? +m[1] / (m[2] ? 100 : 1) : 1; if (c.backgroundImage !== 'none' && !/rgba\([^)]*, 0?\.\d+\)/.test(c.backgroundImage) || a > .6) return true; } return false; };
    for (const el of [...doc.querySelectorAll('.fx-art[data-slot]')].reverse()) {
      if (el.classList.contains('flow')) continue;
      const s = slots().find(q => q[1] === el.dataset.slot || ART_SLOT[q[1]]?.el && '@' + ART_SLOT[q[1]].el === '@' + el.dataset.slot); if (!s) continue;
      const P = stus[s[0]]?.P || E.proj[s[0]], id = ART_SLOT[s[1]]?.el; if (!P || id && E.v.el?.[id]?.dr) continue;
      const r = el.querySelector('.fx-fr')?.getBoundingClientRect(); if (!r?.width || px < r.left || px > r.right || py < r.top || py > r.bottom) continue;
      const f = P.w / r.width, X = (px - r.left) * f, Y = (py - r.top) * (P.h / r.height);
      for (let i = P.layers.length - 1; i >= 0; i--) {
        const l = P.layers[i], o = l.obj; if (!o || !l.visible || l.locked || o.t === 'vak') continue;
        const a = -(o.r || 0) * Math.PI / 180, dx = X - o.x - o.w / 2, dy = Y - o.y - o.h / 2;
        if (Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) > o.w / 2 || Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) > o.h / 2) continue;
        if (o.w * o.h > P.w * P.h * .4) continue;
        if (hit && el.parentElement !== hit[1] && !hit[1].contains(el)) { if (/txt/.test(elKind(hit[0])) || hit[1].getBoundingClientRect().width * hit[1].getBoundingClientRect().height < o.w * o.h / f / f * .8 || dicht(doc.elementFromPoint(px, py), el.parentElement)) continue; }
        return { k: s[0], id: l.id, r: { left: r.left + o.x / f, top: r.top + o.y / f, width: o.w / f, height: o.h / f, ox: o.w / f / 2, oy: o.h / f / 2, tf: _t('rotate({0}deg)', o.r || 0), sx: 1, sy: 1 } };
      }
    }
    return null;
  }
  async function openOwn(w) {
    await openSlot(w.k);
    if (cur !== w.k || !stus[w.k]) return;
    stus[w.k].pick(w.id);
    if (panel.cur() !== 'toevoeg') panel.show('toevoeg', true);
    if (!E.ownTip) { E.ownTip = true; crToastSoft(_t('Dit staat in je tekening: hier pas je het aan. Klik op Opmaken om terug te gaan.')); }
  }
  allStage.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    clearTimeout(longT);
    if (pts.size === 2) {   // twee vingers: knijpen (groter/kleiner en draaien) of tikken (= ongedaan maken)
      const [a, b] = [...pts.values()], id = selIds()[0];
      twoTap = { t: e.timeStamp, moved: false };
      act = id && !E.lock?.[id] && canK(id, 'gr') ? { t: 'pinch', id, d0: Math.hypot(b.x - a.x, b.y - a.y), a0: Math.atan2(b.y - a.y, b.x - a.x), gr0: E.v.el?.[id]?.gr ?? 100, dr0: E.v.el?.[id]?.dr ?? 0 } : null;
      e.preventDefault(); return;
    }
    const hdl = hdlAt(e.clientX, e.clientY);
    if (hdl) {
      const id = selIds()[0], r = idRect(id); if (!r) return;
      e.preventDefault(); allStage.setPointerCapture(e.pointerId);
      act = hdl === 's' ? scaleAct(id, hdlLast, e) || { t: 'scale', id, cx: r.cx, cy: r.cy, d0: Math.hypot(e.clientX - r.cx, e.clientY - r.cy) || 1, gr0: E.v.el?.[id]?.gr ?? 100 }
        : { t: 'rot', id, cx: r.cx, cy: r.cy, a0: Math.atan2(e.clientY - r.cy, e.clientX - r.cx), dr0: E.v.el?.[id]?.dr ?? 0 };
      return;
    }
    const x = allHit(allSc?.at(e.clientX, e.clientY), e.clientX, e.clientY, true);
    const touch = e.pointerType === 'touch';
    const own = !e.shiftKey && !e.ctrlKey && !e.metaKey && ownAt(e.clientX, e.clientY, x);
    if (own) { if (!touch) e.preventDefault(); lastTap = { id: '', t: 0 }; act = { t: 'own', own, x0: e.clientX, y0: e.clientY }; return; }
    if (!x) {
      if (touch) { act = { t: 'tap0', x0: e.clientX, y0: e.clientY }; return; }   // (op een telefoon: gewoon schuiven; een tik zonder schuiven = niets meer gekozen)
      e.preventDefault();
      if (!e.shiftKey && !e.ctrlKey && !e.metaKey) allNone();   // pb280l: klik naast het ontwerp = niets meer gekozen
      const b = allStage.getBoundingClientRect();
      act = { t: 'marq', x0: e.clientX, y0: e.clientY, base: e.shiftKey ? selIds() : [], el: h('i', { class: 'crs-marq' }), b };
      allStage.append(act.el); allStage.setPointerCapture(e.pointerId);
      return;
    }
    e.preventDefault();
    if (lastTap.id === x[0] && e.timeStamp - lastTap.t < 400) { lastTap = { id: '', t: 0 }; act = null; allOpen(x[0]); return; }   // dubbelklik (of dubbeltik)
    lastTap = { id: x[0], t: e.timeStamp };
    const add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (add) { allPick(x[0], true); return; }
    if (!selIds().includes(x[0])) allPick(x[0]);
    if (touch) longT = setTimeout(() => { if (act && !act.moved) { act = null; allMenu(e.clientX, e.clientY, x[0]); } }, 550);   // lang drukken = menu
    const ids = movable(selIds());
    if (!ids.length) { act = null; return; }
    act = { t: 'drag', ids, sx: e.clientX, sy: e.clientY, start: Object.fromEntries(ids.map(id => [id, [E.v.el?.[id]?.x || 0, E.v.el?.[id]?.y || 0]])), moved: false };
    allStage.setPointerCapture(e.pointerId);
  });
  allStage.addEventListener('pointermove', (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!act) { const hh = hdlAt(e.clientX, e.clientY); allStage.style.cursor = hh === 's' ? 'nwse-resize' : hh === 'r' ? 'grab' : ''; if (hh) return; const x = allHit(allSc?.at(e.clientX, e.clientY), e.clientX, e.clientY), own = ownAt(e.clientX, e.clientY, x); if (own) allStage.style.cursor = 'pointer'; allMark(own ? '' : x?.[0], false, own?.r); return; }
    if (act.t === 'pinch') {
      if (pts.size < 2) return;
      const [a, b] = [...pts.values()], d = Math.hypot(b.x - a.x, b.y - a.y), an = Math.atan2(b.y - a.y, b.x - a.x);
      if (Math.abs(d - act.d0) > 8 || Math.abs(an - act.a0) > .08) twoTap = null;
      allSet(act.id, 'gr', Math.max(40, Math.min(250, Math.round(act.gr0 * d / act.d0 / 5) * 5)));
      if (canK(act.id, 'dr')) { let r = act.dr0 + (an - act.a0) * 180 / Math.PI; r = ((r + 540) % 360) - 180; allSet(act.id, 'dr', Math.round(r)); }
      allSoon(); return;
    }
    if (act.t === 'drag') {
      const dx = e.clientX - act.sx, dy = e.clientY - act.sy;
      if (!act.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      act.moved = true; clearTimeout(longT);
      for (const id of act.ids) { const [x0, y0] = act.start[id]; allSet(id, 'x', clampXY(x0 + dx / allSc.ss()) || undefined); allSet(id, 'y', clampXY(y0 + dy / allSc.ss()) || undefined); }
      allSoon(); return;
    }
    if (act.t === 'scale') {
      const d = Math.hypot(e.clientX - act.cx, e.clientY - act.cy), g = Math.max(40, Math.min(250, Math.round(act.gr0 * d / act.d0 / 5) * 5));
      allSet(act.id, 'gr', g);
      if (act.u) {   // pb280f: de hoek aan de overkant blijft staan (bij tekst: de kant waar de tekst begint, zodat het ook klopt bij een langere of kortere naam)
        const f = act.gr0 / 100 - g / 100, a = act.rot * Math.PI / 180, wx = (act.u[0] * Math.cos(a) - act.u[1] * Math.sin(a)) * f, wy = (act.u[0] * Math.sin(a) + act.u[1] * Math.cos(a)) * f;
        allSet(act.id, 'x', clampXY(act.x0 + wx) || undefined); allSet(act.id, 'y', clampXY(act.y0 + wy) || undefined);
      }
      allSoon(); return;
    }
    if (act.t === 'rot') {
      let r = act.dr0 + (Math.atan2(e.clientY - act.cy, e.clientX - act.cx) - act.a0) * 180 / Math.PI;
      r = ((r + 540) % 360) - 180; if (e.shiftKey) r = Math.round(r / 15) * 15; else if (Math.abs(r - Math.round(r / 45) * 45) < 4) r = Math.round(r / 45) * 45;
      allSet(act.id, 'dr', Math.round(r) || undefined); allSoon(); return;
    }
    if (act.t === 'marq') {
      const l = Math.min(act.x0, e.clientX), t = Math.min(act.y0, e.clientY), w = Math.abs(e.clientX - act.x0), hh = Math.abs(e.clientY - act.y0), b = allStage.getBoundingClientRect();
      const [mx, my, mf] = stageO(); Object.assign(act.el.style, { left: (l - mx) / mf + 'px', top: (t - my) / mf + 'px', width: w / mf + 'px', height: hh / mf + 'px' });
      if (w + hh < 6) return;
      const hit = [];
      for (const [id] of EL_DEF[E.cat]) { if (EL_SUBOF[E.cat]?.[id] || elKind(id) === 'root') continue; const r = idRect(id); if (r && r.left < l + w && r.right > l && r.top < t + hh && r.bottom > t) hit.push(id); }
      const l2 = [...new Set([...act.base, ...hit])];
      E.sel = l2; E.elSel = l2[l2.length - 1] || ''; allMark();
    }
  });
  // pb280l: niets meer gekozen (klik naast het ontwerp, of Esc)
  function allNone() { if (!selIds().length) return; E.sel = []; E.elSel = ''; allMark(); refreshPanel('onderdeel'); }
  function allUp(e) {
    pts.delete(e.pointerId); clearTimeout(longT);
    if (twoTap && pts.size === 0) { const quick = e.timeStamp - twoTap.t < 280; twoTap = null; if (quick) { act = null; undo(); return; } }
    if (!act || pts.size) return;
    const a = act; act = null;
    if (a.t === 'tap0') { if (Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 10 && e.type === 'pointerup') allNone(); return; }
    if (a.t === 'own') { if (Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 8 && e.type === 'pointerup') openOwn(a.own); return; }
    if (a.t === 'marq') { a.el.remove(); if (selIds().length) refreshPanel('onderdeel'); allMark(); return; }
    if (a.t === 'drag' && !a.moved) { allMark(); return; }
    clearTimeout(allFx); fxChanged(); refreshPanel('onderdeel'); allMark();
  }
  allStage.addEventListener('pointerup', allUp); allStage.addEventListener('pointercancel', allUp);
  allStage.addEventListener('wheel', (e) => {   // Ctrl + scrollen op een onderdeel = groter of kleiner (gewoon scrollen schuift de pagina)
    if (!e.ctrlKey && !e.metaKey) return;
    const x = allHit(allSc?.at(e.clientX, e.clientY), e.clientX, e.clientY); if (!x || !canK(x[0], 'gr') || E.lock?.[x[0]]) return;
    e.preventDefault();
    if (!selIds().includes(x[0])) allPick(x[0]);
    const g = E.v.el?.[x[0]]?.gr ?? 100;
    allSet(x[0], 'gr', Math.max(40, Math.min(250, g + (e.deltaY < 0 ? 5 : -5)))); allSoon();
  }, { passive: false });
  allStage.addEventListener('contextmenu', (e) => {
    const x = allHit(allSc?.at(e.clientX, e.clientY), e.clientX, e.clientY); if (!x) return;
    e.preventDefault();
    if (!selIds().includes(x[0])) allPick(x[0]);
    allMenu(e.clientX, e.clientY, x[0]);
  });
  allStage.addEventListener('scroll', () => allMark(), { passive: true });
  function allOpen(id) {
    if (EL_ART[E.cat]?.[id]) openSlot('@' + id);
    else if (E.cat === 'profile_theme' && id === 'banner') openSlot('art2');
    else if (elKind(id) === 'root' || E.cat === 'profile_border') openSlot(slots()[0][0]);
    else toast(_t('Op dit onderdeel kun je niet tekenen; je kunt het wel opmaken bij Onderdeel.'));
  }
  // acties op de gekozen onderdelen (menu, knoppen bij Onderdeel en sneltoetsen)
  function elAct(kind, ids = selIds()) {
    if (!E || !ids.length) return;
    const nm = (id) => (EL_DEF[E.cat].find(d => d[0] === id) || [, id])[1];
    const label = ids.length > 1 ? ids.length + ' onderdelen' : nm(ids[0]);
    if (kind === 'copy') { const s = { ...(E.v.el?.[ids[0]] || {}) }; for (const k of ['x', 'y', 'zi', 'uit', 'art']) delete s[k]; CR.clip = s; toast(_t('Stijl van {0} gekopieerd.', nm(ids[0]).toLowerCase())); return; }
    if (kind === 'paste') {
      if (!CR.clip) return toast(_t('Kopieer eerst de stijl van een onderdeel (rechtsklik of Ctrl+C).'));
      for (const id of ids) for (const [k, v] of Object.entries(CR.clip)) if (canK(id, k)) allSet(id, k, v);
      hNote(_t('Stijl geplakt op {0}', label.toLowerCase()));
    } else if (kind === 'hide') { const on = !ids.every(id => E.v.el?.[id]?.uit); for (const id of ids) if (canK(id, 'uit')) allSet(id, 'uit', on || undefined); hNote(label + (on ? ' verborgen' : ' getoond')); }
    else if (kind === 'lock') { const on = !ids.every(id => E.lock?.[id]); E.lock = E.lock || {}; for (const id of ids) { if (on) E.lock[id] = true; else delete E.lock[id]; } E.touched = true; draftSoon(); refreshPanel(); allMark(); return toast(on ? _t('{0} vastgezet: dit kun je niet meer per ongeluk verslepen.', label) : label + ' losgemaakt.'); }
    else if (kind === 'reset') { for (const id of ids) delete E.v.el?.[id]; hNote(label + ' hersteld'); }
    else if (kind === 'draw') return allOpen(ids[0]);
    else if (kind === 'front' || kind === 'back' || kind === 'top' || kind === 'bottom') {
      for (const id of ids) { if (!canK(id, 'zi')) continue; const z = E.v.el?.[id]?.zi || 0; const n = kind === 'front' ? z + 1 : kind === 'back' ? z - 1 : kind === 'top' ? 10 : -10; allSet(id, 'zi', Math.max(-10, Math.min(10, n)) || undefined); }
      hNote(label + ({ front: _t(' naar voren'), back: _t(' naar achteren'), top: _t(' helemaal naar voren'), bottom: _t(' helemaal naar achteren') })[kind]);
    } else if (kind === 'all') { E.sel = EL_DEF[E.cat].filter(d => d[2] !== 'root' && !EL_SUBOF[E.cat]?.[d[0]]).map(d => d[0]); E.elSel = E.sel[0]; allMark(); refreshPanel(); return; }
    fxChanged(); refreshPanel(); allMark();
  }
  // uitlijnen en gelijk verdelen (meerdere onderdelen)
  function elAlign(k) {
    const ids = movable(selIds()); if (ids.length < 2 || !allSc) return toast(_t('Kies eerst minstens twee onderdelen die je kunt verplaatsen (Shift + klik).'));
    const rs = ids.map(id => [id, idRect(id)]).filter(x => x[1]);
    const L = Math.min(...rs.map(x => x[1].left)), R = Math.max(...rs.map(x => x[1].right)), T = Math.min(...rs.map(x => x[1].top)), B = Math.max(...rs.map(x => x[1].bottom));
    const mv = (id, dx, dy) => { const s = E.v.el?.[id] || {}; if (dx) allSet(id, 'x', clampXY((s.x || 0) + dx / allSc.ss()) || undefined); if (dy) allSet(id, 'y', clampXY((s.y || 0) + dy / allSc.ss()) || undefined); };
    if (k === 'dh' || k === 'dv') {
      const hz = k === 'dh', srt = [...rs].sort((a, b) => hz ? a[1].cx - b[1].cx : a[1].cy - b[1].cy), a0 = hz ? srt[0][1].cx : srt[0][1].cy, a1 = hz ? srt[srt.length - 1][1].cx : srt[srt.length - 1][1].cy;
      srt.forEach(([id, r], i) => { const want = a0 + (a1 - a0) * i / (srt.length - 1); if (hz) mv(id, want - r.cx, 0); else mv(id, 0, want - r.cy); });
    } else for (const [id, r] of rs) {
      if (k === 'l') mv(id, L - r.left, 0); else if (k === 'r') mv(id, R - r.right, 0); else if (k === 'c') mv(id, (L + R) / 2 - r.cx, 0);
      else if (k === 't') mv(id, 0, T - r.top); else if (k === 'b') mv(id, 0, B - r.bottom); else if (k === 'm') mv(id, 0, (T + B) / 2 - r.cy);
    }
    hNote({ l: _t('Links uitgelijnd'), r: _t('Rechts uitgelijnd'), c: 'Midden uitgelijnd', t: _t('Boven uitgelijnd'), b: _t('Onder uitgelijnd'), m: _t('Midden uitgelijnd'), dh: _t('Gelijk verdeeld'), dv: _t('Gelijk verdeeld') }[k]);
    fxChanged(); allMark();
  }
  // het menu bij rechtsklik of lang drukken
  function allMenu(x, y, id) {
    const ids = selIds(), one = ids.length === 1, hid = ids.every(i => E.v.el?.[i]?.uit), lock = ids.every(i => E.lock?.[i]);
    const z = ids.some(i => canK(i, 'zi'));
    crMenu(x, y, [
      [_t('Stijl kopiëren'), () => elAct('copy'), 'Ctrl+C', !one],
      [_t('Stijl plakken'), () => elAct('paste'), 'Ctrl+V', !CR.clip],
      null,
      [hid ? _t('Tonen') : _t('Verbergen'), () => elAct('hide'), 'H'],
      [lock ? _t('Losmaken') : _t('Vastzetten'), () => elAct('lock'), 'L', !ids.some(i => canK(i, 'x'))],
      [_t('Herstellen'), () => elAct('reset'), ''],
      one ? [_t('Tekenen op dit onderdeel'), () => elAct('draw'), _t('Dubbelklik')] : null,
      z ? null : undefined,
      z ? [_t('Naar voren'), () => elAct('front'), ']'] : null,
      z ? [_t('Naar achteren'), () => elAct('back'), '['] : null,
      z ? [_t('Helemaal naar voren'), () => elAct('top'), ''] : null,
      z ? [_t('Helemaal naar achteren'), () => elAct('bottom'), ''] : null,
      null,
      [_t('Alles kiezen'), () => elAct('all'), 'Ctrl+A']
    ].filter(x => x !== undefined), host);
  }
  // pb279: AI per onderdeel
  async function elAi(id, q) {
    try {
      if (!await aiLog().mag()) return;   // pb336: eerst akkoord met de AI-voorwaarden
      const r = await pbCall('/api/shop-ai', { action: 'element', category: E.cat, el: id, prompt: q, cur: E.v.el?.[id] || {} });
      if (!r?.el || typeof r.el !== 'object') throw new Error(_t('De AI gaf geen bruikbare opmaak terug.'));
      const c = elClean(E.cat, { [id]: r.el })?.[id] || {};
      const keep = E.v.el?.[id] || {};
      E.v.el[id] = { ...(keep.x !== undefined ? { x: keep.x } : {}), ...(keep.y !== undefined ? { y: keep.y } : {}), ...c };
      hNote('AI: ' + (EL_DEF[E.cat].find(d => d[0] === id) || [, id])[1]);
      fxChanged(); refreshPanel(); allMark();
      toast(r.paid ? _t('Klaar! Dat kostte {0}. Ctrl+Z maakt het ongedaan.', spaSparks(r.paid)) : _t('Klaar! Ctrl+Z maakt het ongedaan.'));
    } catch (e) { toast(e?.status === 404 ? _t('De AI voor onderdelen staat nog niet op de server (server-update nodig).') : (e?.message || _t('Dat lukte niet.'))); }
  }
  const elOpts = () => ({ pick: (id) => allPick(id), act: (k) => elAct(k), align: (k) => elAlign(k), ai: (id, q) => elAi(id, q), redraw: () => refreshPanel('onderdeel') });
  const onEl = () => { fxChanged(); if (cur === '*') allMark(); };
  let lives = {}, elBoxes = {};
  // pb181b: wat in de balk staat (in deze volgorde, alleen wat het soort onderdeel kan); de rest staat rechts bij Onderdelen
  const LIVE_KEYS = ['lt', 'kl', 'bg', 'dk', 'sc', 'br', 'ho', 'fx', 'gr'];
  function liveMount(k) {
    const api = stus[k], S2 = elBoxes[k] || ART_SLOT[slots().find(x => x[0] === k)?.[1]];
    if (!api?.stage || !S2?.el) return;
    const id = S2.el, def = EL_DEF[E.cat].find(d => d[0] === id), b = S2.box;
    const holder = h('div', { class: 'stu-live', tabindex: '0', role: 'button', 'aria-label': _t('{0}: klik om op te maken', def[1]), title: def[1] + (EL_SUB[E.cat]?.[id] ? _t(': klik (met het gereedschap Onderdelen) op een streepje om het los aan te passen of te slepen, of ernaast voor het geheel') : _t(': klik (met het gereedschap Onderdelen) om lettertype, kleur en grootte te kiezen')),
      style: `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px` });
    const bar = h('div', { class: 'stu-livebar', role: 'toolbar', 'aria-label': _t('Opmaak van {0}', def[1].toLowerCase()) }); bar.hidden = true;
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'dblclick']) bar.addEventListener(t, (e) => e.stopPropagation());
    api.stage.append(holder); api.wrap.append(bar);
    let on = false;
    // pb181c: tid = wat je hier aan het opmaken bent: het onderdeel zelf, of een stukje erin (een streepje van de equalizer)
    const subs = EL_SUB[E.cat]?.[id] || [];
    let tid = id;
    const tdef = () => EL_DEF[E.cat].find(d => d[0] === tid);
    const mark = h('i', { class: 'stu-live-mark', 'aria-hidden': 'true' }); mark.hidden = true;
    const cur = () => E.v.el?.[tid] || {};
    const setEl = (key, v, more) => {
      E.v.el = E.v.el || {};
      const s0 = { ...cur(), ...(more || {}) };
      if (v === undefined) delete s0[key]; else s0[key] = v;
      if (Object.keys(s0).length) E.v.el[tid] = s0; else delete E.v.el[tid];
      E.elSel = tid; E.sel = [tid]; refreshPanel('onderdeel'); fxChanged();
    };
    // pb156: het onderdeel komt uit de echte weergave (scène met alleen dat onderdeel zichtbaar), verschoven en vergroot tot het precies in het vak valt
    const sc = crScene(E.cat, { only: true, onPaint: () => placeIn() });
    sc.el.classList.add('stu-live-sc');
    holder.append(sc.el, mark);
    function placeIn() {
      const t = sc.targets().find(([i]) => i === id)?.[1];
      const hid = !!E.v.el?.[id]?.uit;
      holder.classList.toggle('uit', hid);   // pb181b: verborgen: geen (reuzen)weergave, alleen een melding in het vak
      if (!t || hid) { sc.el.style.visibility = 'hidden'; mark.hidden = true; return drawBar(); }
      t.classList.add('stu-live-on'); glUit(t);
      const ts = t.style;
      for (const x of ['translate', 'scale', 'rotate', 'border-image', 'animation']) ts.setProperty(x, 'none', 'important');   // (plek en grootte gelden voor het hele onderdeel met tekening)
      if (getComputedStyle(t).backgroundClip !== 'text') ts.setProperty('background', 'transparent', 'important');   // de achtergrond ligt al onder het tekenvlak
      const r = t.getBoundingClientRect(), tw = r.width || 1, th = r.height || 1, f = Math.min(b.w / tw, b.h / th);
      sc.fit(1);
      sc.el.style.visibility = '';
      sc.el.style.transform = `translate(${b.w / 2 - (r.left + tw / 2) * f}px, ${b.h / 2 - (r.top + th / 2) * f}px) scale(${f})`;
      drawMark(); drawBar();
    }
    // pb181c: de stukjes (streepjes) op het scherm, en een kader om het gekozen stukje
    function subRects() {
      const fr = sc.frame.getBoundingClientRect(), z = fr.width / (sc.frame.offsetWidth || 1);
      return sc.targets().filter(([i]) => subs.includes(i)).map(([i, n]) => { const r = n.getBoundingClientRect(), p = n.parentElement.getBoundingClientRect(), dy = parseFloat(getComputedStyle(n).translate.split(' ')[1]) || 0;   // (hoogte van de hele kolom: het streepje zelf springt op en neer)
        return [i, { l: fr.left + r.left * z, t: fr.top + (p.top + dy) * z, w: r.width * z, h: p.height * z }, z]; });
    }
    function subAt(x, y) {
      let best = null;
      for (const [i, r, z] of subRects()) {
        const dx = Math.max(r.l - x, 0, x - r.l - r.w), dy = Math.max(r.t - y, 0, y - r.t - r.h), d = Math.hypot(dx, dy);
        if (d <= 6 && (!best || d < best[1])) best = [i, d, z];   // (een paar pixels speling: de streepjes zijn smal)
      }
      return best;
    }
    function drawMark() {
      const r = tid !== id && on && subRects().find(([i]) => i === tid)?.[1];
      mark.hidden = !r; if (!r) return;
      const hr = holder.getBoundingClientRect(), k = hr.width / b.w || 1;
      Object.assign(mark.style, { left: (r.l - hr.left) / k + 'px', top: (r.t - hr.top) / k + 'px', width: r.w / k + 'px', height: r.h / k + 'px' });
    }
    function draw() { sc.render(crData(E.cat, E.v)); }
    // pb181b: een eenvoudige balk met alleen de belangrijkste dingen van dit soort onderdeel (zelfde waarden als Onderdelen rechts; Meer… = de rest daar).
    // De balk wordt één keer gebouwd en daarna alleen bijgewerkt: zo blijft de kleurenkiezer open terwijl je sleept.
    let barSync = null;
    function drawBar() {
      if (!on) { bar.hidden = true; return; }
      if (!barSync) barSync = buildBar(LIVE_KEYS.filter(k => EL_KIND[tdef()[2]].includes(k) && !(elNoFx(E.cat, tdef()[0]) && EL_FXK.includes(k))));
      barSync(); bar.hidden = false; place();
    }
    function buildBar(keys) {
      const syncs = [], idle = (n) => document.activeElement !== n;
      const def = tdef(), kids = [h('b', { class: 'stu-lb-t', text: def[1] })];
      for (const key of keys) {
        const [t, label, a, b, step, unit] = EL_P[key];
        if (t === 'bool') {
          const chip = h('button', { class: 'shop-chip stu-lb-' + key, type: 'button', text: key === 'dk' ? 'B' : 'I', title: label, onclick: () => setEl(key, cur()[key] ? undefined : true) });
          syncs.push(() => { const v = !!cur()[key]; chip.classList.toggle('on', v); chip.setAttribute('aria-pressed', String(v)); });
          kids.push(chip);
        } else if (t === 'color') {
          const txt = def[2] === 'txt' || def[2] === 'stxt' || def[2] === 'rtxt' || def[2] === 'both', name = key === 'bg' ? _t('Achtergrond') : txt ? _t('Tekstkleur') : _t('Kleur');
          const dflt = () => key === 'bg' ? (E.v.accent || E.v.kleur || '#7c5cff') : txt ? (E.v.tekst || '#ffffff') : (E.v.accent || E.v.kleur || '#7c5cff');
          const ci = crColor(dflt(), (c) => setEl(key, c), { label: name, sm: true, palette: () => crPalOf(E.v) });   // pb279: eigen kleurkiezer
          syncs.push(() => { ci.set(cur()[key] || dflt()); });
          kids.push(h('label', { class: 'stu-lb-c' }, h('span', { text: name }), ci));
        } else if (t === 'num') {
          const name = { gr: _t('Grootte'), br: _t('Breedte'), ho: _t('Hoogte'), hk: _t('Hoeken') }[key] || label, d = key === 'br' ? 0.5 : key === 'hk' ? 2 : 10;
          const out = h('output'), val = () => cur()[key] ?? EL_START[key];
          const go = (sgn) => { const v = Math.max(a, Math.min(b, Math.round((val() + sgn * d) / step) * step)); setEl(key, v === EL_START[key] && key !== 'hk' ? undefined : v); };
          const minus = h('button', { class: 'ghost sm', type: 'button', text: '−', 'aria-label': _t('{0} kleiner', name), onclick: () => go(-1) });
          const plus = h('button', { class: 'ghost sm', type: 'button', text: '+', 'aria-label': _t('{0} groter', name), onclick: () => go(1) });
          syncs.push(() => { const v = val(); out.textContent = String(v).replace('.', ',') + unit.trim(); minus.disabled = v <= a; plus.disabled = v >= b; });
          kids.push(h('span', { class: 'stu-lb-gr', role: 'group', 'aria-label': name, title: name }, h('small', { text: name }), minus, out, plus));
        } else {
          const list = t === 'font' ? TY_FONT_KEYS : a, none = t === 'font' ? 'standaard' : 'geen';
          const se = h('select', { class: 'inp sm', 'aria-label': label, title: label }, ...list.map(v => h('option', { value: v, text: v === 'geen' ? _t('Geen {0}', label.toLowerCase()) : v[0].toUpperCase() + v.slice(1),
            style: t === 'font' && TY_FONTS[v] ? 'font-family:' + TY_FONTS[v] : null })));
          se.addEventListener('change', () => setEl(key, se.value === none ? undefined : se.value));
          syncs.push(() => { if (idle(se)) se.value = cur()[key] || none; });
          kids.push(se);
        }
      }
      kids.push(h('button', { class: 'ghost sm', type: 'button', text: _t('Meer…'), title: _t('Alle instellingen van dit onderdeel (rechts bij Onderdelen)'),
        onclick: () => { E.elSel = tid; E.sel = [tid]; panel.show('onderdeel'); } }));
      bar.replaceChildren(...kids);
      return () => syncs.forEach(f => f());
    }
    function place() {
      if (bar.hidden) return;
      bar.classList.remove('dock');
      const hr = holder.getBoundingClientRect(), wr = api.wrap.getBoundingClientRect(), bw = bar.offsetWidth, bh = bar.offsetHeight;
      let top = hr.top - wr.top - bh - 10;
      if (top < 6) top = hr.bottom - wr.top + 10;
      if (top + bh > wr.height - 6) { bar.classList.add('dock'); bar.style.left = bar.style.top = ''; return; }   // (geen plek, zoals op een telefoon: één rij bovenin om door te schuiven)
      bar.style.left = Math.max(6, Math.min(wr.width - bw - 6, hr.left - wr.left + hr.width / 2 - bw / 2)) + 'px';
      bar.style.top = Math.max(6, top) + 'px';
    }
    function sel(v) {
      if (on === v) return;
      on = v; holder.classList.toggle('on', v);
      if (v && E.elSel !== tid) { E.elSel = tid; E.sel = [tid]; refreshPanel('onderdeel'); }   // pb181: rechts bij Onderdelen staat dan hetzelfde onderdeel als in de balk
      drawMark(); drawBar();
    }
    function pick(t) { if (t === tid) return; tid = t; barSync = null; if (on) { E.elSel = tid; E.sel = [tid]; refreshPanel('onderdeel'); } drawMark(); drawBar(); }
    // pb181c: klik op een streepje = dat streepje (slepen verplaatst het); ergens anders in het vak = het hele onderdeel
    let drag = null, dragRaf = 0;
    holder.addEventListener('pointerdown', (e) => {
      if (api.tool() !== 'obj') return;
      e.stopPropagation(); e.preventDefault();
      const hit = subs.length ? subAt(e.clientX, e.clientY) : null;
      pick(hit ? hit[0] : id); sel(true);
      if (!hit) return;
      const s0 = cur();
      drag = { sx: e.clientX, sy: e.clientY, x0: s0.x || 0, y0: s0.y || 0, z: hit[2], moved: false };
      holder.setPointerCapture(e.pointerId);
    });
    holder.addEventListener('pointermove', (e) => {
      if (!drag) return;
      e.stopPropagation();
      const c = (v) => Math.max(-1000, Math.min(1000, Math.round(v)));
      const x = c(drag.x0 + (e.clientX - drag.sx) / drag.z), y = c(drag.y0 + (e.clientY - drag.sy) / drag.z);
      if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 3) return;
      drag.moved = true; drag.x = x; drag.y = y;
      cancelAnimationFrame(dragRaf); dragRaf = requestAnimationFrame(() => setEl('x', drag?.x || undefined, { y: drag?.y }));
    });
    const dragEnd = () => { drag = null; };
    holder.addEventListener('pointerup', dragEnd); holder.addEventListener('pointercancel', dragEnd);
    holder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel(!on); } });
    api.wrap.addEventListener('pointerdown', (e) => { if (!holder.contains(e.target)) sel(false); });
    lives[k] = { draw, place, tool: (t) => { if (t !== 'obj') sel(false); } };
    draw();
  }
  const slots = () => (E && crSlots(E.cat)) || [];
  const draftSoon = () => { if (!E) return; E.touched = true; clearTimeout(saveT); const me = E; saveT = setTimeout(() => { if (CR.edit === me) draftSave(me); }, 1500); };
  // pb279: de knoppen bovenaan: Opmaken (het hele item), tekenen op het item zelf, en "Tekenen op ▾" voor de onderdelen (een lijstje)
  const SLOT_IC = '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L9 17.8 5 19l1.2-4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const ALL_IC = '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M5 9 2 12l3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function drawTop() {
    catBtn.replaceChildren(...(E ? [h('span', { text: crCat(E.cat).t }), h('span', { class: 'crs-caret', text: '▾' })] : [h('span', { text: _t('Kies wat je maakt') })]));
    catBtn.disabled = step !== 1;
    stepsEl.replaceChildren(...STEPS.map(([n, t]) => h('button', { class: 'crs-step' + (n === step ? ' on' : '') + (n < step ? ' did' : ''), type: 'button', disabled: !E,
      'aria-current': n === step ? 'step' : null, onclick: () => go(n) }, h('i', { text: String(n) }), h('span', { text: t }))));
    const sl = slots(), chip = (k, t, tip, ic) => h('button', { class: 'shop-chip crs-mode' + (k === cur ? ' on' : '') + (E?.v[k] ? ' crs-drawn' : ''), type: 'button', 'aria-pressed': String(k === cur),
      html: _t('{0}<span>{1}</span>', (ic || ''), t), title: tip, onclick: () => openSlot(k) });
    slotsEl.hidden = modeHint.hidden = step !== 1 || !E;
    // pb280e: alleen het eerste vlak (de achtergrond) als knop; de banner en de onderdelen staan onder "Tekenen op…"
    const main = sl.filter(([k]) => k[0] !== '@'), els = [...main.slice(1), ...sl.filter(([k]) => k[0] === '@')], on = els.find(([k]) => k === cur) || null;
    const elBtn = els.length ? h('button', { class: 'shop-chip crs-mode crs-elmode' + (on ? ' on' : '') + (els.some(([k]) => E?.v[k]) ? ' crs-drawn' : ''), type: 'button', 'aria-haspopup': 'menu',
      html: _t('{0}<span>{1}</span><span class="crs-caret">▾</span>', SLOT_IC, (on ? _t('Tekenen op: {0}', ART_SLOT[on[1]].t) : _t('Tekenen op…'))), title: _t('Kies een onderdeel om op te tekenen (je tekening komt achter de tekst)'),
      onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); crMenu(r.left, r.bottom + 4, els.map(([k, slot]) => [ART_SLOT[slot].t + (E.v[k] ? '  •' : ''), () => openSlot(k), '', false, k === cur]), host); } }) : null;
    slotsEl.replaceChildren(chip('*', _t('Opmaken'), _t('Het hele item: klik een onderdeel aan om het op te maken, sleep het, of trek aan de hoekjes'), ALL_IC),
      h('span', { class: 'crs-slots-sep' }),
      ...main.slice(0, 1).map(([k, slot]) => chip(k, CR_SLOT_T[slot] || ART_SLOT[slot].t, _t('Tekenen: {0}', ART_SLOT[slot].t), SLOT_IC)), ...[elBtn].filter(Boolean));
    modeHint.textContent = !E ? '' : cur === '*' ? _t('Klik een onderdeel aan om het op te maken. Sleep om te verplaatsen, trek aan de hoekjes, rechtsklik voor meer. Shift + klik kiest er meer tegelijk.')
      : cur[0] === '@' || slots().find(x => x[0] === cur)?.[1] === 'ban' ? _t('Je tekent op {0}; wat buiten het vak komt, steekt straks uit. De rest van het ontwerp zie je zoals het echt staat.', (ART_SLOT[slots().find(x => x[0] === cur)?.[1]]?.t || '').toLowerCase())
      : ART_SLOT[slots().find(x => x[0] === cur)?.[1]]?.vk ? _t('Je tekent de achtergrond voor profielen met {0}. Alleen de strook bij dat onderdeel wordt gebruikt, de rest komt uit je gewone achtergrond.{1}', PT_VAR[ART_SLOT[slots().find(x => x[0] === cur)?.[1]].vk][1].toLowerCase(), (E.v.art?.m === 'mee' ? '' : _t(' Let op: dit werkt alleen als je gewone achtergrond op Schuift mee staat.')))   // pb286
      : slots().find(x => x[0] === cur)?.[1] === 'sch' ? _t('Let op: de zijbalk, de chat en de bovenbalk liggen over de achtergrond heen. Je ziet hier precies wat er straks zichtbaar is.')   // pb280f
      : _t('Je tekent op {0}{1}', (ART_SLOT[slots().find(x => x[0] === cur)?.[1]]?.t || '').toLowerCase(), (['bd', 'sb'].includes(slots().find(x => x[0] === cur)?.[1]) ? _t('. Rechts zie je meteen hoe het staat.') : _t('. Je ziet precies wat straks zichtbaar is: wat voor je tekening ligt, ligt er hier ook voor.')));
    prevBtn.hidden = step === 1; nextBtn.hidden = step === 2 || !E; tryBtn.hidden = !E;
    undoBtn.parentElement.hidden = step !== 1 || !E;
  }
  // de tekening van een slot (k) uit de studio halen voor het voorbeeld, het concept en het insturen
  async function syncArt(k, base) {
    const api = stus[k]; if (!api || !E) return;
    const me = E;
    E.proj[k] = api.P;
    if (keepOld.has(k) && studio().isEmpty(api.P)) return;   // je oude tekening kon niet geopend worden en je hebt niets nieuws getekend: de oude blijft
    let a = null; try { a = await studio().artFrom(api.P); } catch {}
    if (me !== E || stus[k] !== api) { if (a) URL.revokeObjectURL(a.u); return; }   // (pb345: of intussen gewisseld)
    const old = E.v[k]?.u;
    if (a) E.v[k] = a; else delete E.v[k];
    if (old?.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(old), 3000);
    // bedekt de tekening (bijna) de hele achtergrond, dan de basiskleur gelijk maken aan de tekening: zo kiest de app een leesbare tekstkleur
    const slot = (CR_SLOTS[E.cat] || []).find(x => x[0] === k)?.[1], b = CR_BASE[slot];
    if (base && a && b) {
      const m = studio().avgColor(api.P);
      if (m.hex && m.cover > .5 && E.v[b[0]] !== m.hex) { E.v[b[0]] = m.hex; E.v[b[1]] = ''; hNote(_t('Achtergrond past bij je tekening')); refreshPanel(); fxChanged(); toast(_t('De achtergrondkleur past nu bij je tekening, zodat tekst erop leesbaar blijft.')); }
    }
  }
  function fxChanged(noHist) {
    if (!E) return;
    for (const [k, slot] of slots()) stus[k]?.setUnder(crUnder(slot, E.v));
    stus[cur]?.refresh(); draftSoon();
    lives[cur]?.draw();   // pb155
    ctx[cur]?.draw();   // pb303
    if (cur === '*' && !act) drawAll();   // pb153b
    if (!noHist) hNote();
    crWarnSoon();
  }
  /* ---------- het paneel rechts (op een telefoon: onderin) ---------- */
  // Ontwerp: stijlen, Verras me, AI, kleuren uit een foto, de kleuren van je ontwerp en alle instellingen van het item
  function tabOntwerp() {
    const fx = crCtrls(E, () => { fxChanged(); });
    const palRow = h('div', { class: 'cr-pal' });
    const drawPal = () => palRow.replaceChildren(...crPalOf(E.v).slice(0, 10).map(c => { let from = c; return crColor(c, (to, done) => { crPalSwap(E.v, from, to); E.proj && slots().forEach(([k]) => { if (stus[k]) stus[k].recolor(from, to, done); }); from = to; fxChanged(); if (done) { hNote(_t('Kleur overal vervangen')); refreshPanel(); } }, { label: _t('Deze kleur overal vervangen'), sm: true, palette: () => crPalOf(E.v) }); }));
    drawPal();
    const fotoIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
    fotoIn.addEventListener('change', async () => { const f = fotoIn.files?.[0]; fotoIn.value = ''; if (f) await fromPhoto(f); });
    return [h('div', { class: 'crs-fx-h' }, h('h4', { text: _t('Stijl') }),
      h('span', { class: 'crs-fx-acts' }, h('button', { class: 'ghost sm', type: 'button', text: _t('Verras me'), title: _t('Een nieuw kleurenpalet dat bij elkaar past, met lettertype en effect'), onclick: () => surprise() }),
        h('button', { class: 'ghost sm cr-ai-btn', type: 'button', text: _t('✦ AI'), title: _t('Laat de AI je ontwerp aanpassen'), onclick: () => openAI(E.cat, true) }))),
      h('div', { class: 'cr-styles', role: 'group', 'aria-label': _t('Stijlen') }, ...CR_STYLES.map(p => h('button', { class: 'shop-chip cr-style', type: 'button', title: _t('Stijl {0}: kleuren, lettertype en effect', p.t),
        onclick: () => applyLook(p) }, h('i', { style: `background:linear-gradient(135deg, ${p.bg1} 0 45%, ${p.c1} 45% 72%, ${p.c2} 72%)` }), h('span', { text: p.t })))),
      h('button', { class: 'ghost sm cr-photo-pal', type: 'button', html: _t('<span>Kleuren uit een foto…</span>'), title: _t('Kies een foto; de editor maakt er een kleurenpalet van'), onclick: () => fotoIn.click() }), fotoIn,
      h('div', { class: 'cr-pal-box' }, h('small', { class: 'cr-l', text: _t('Kleuren van je ontwerp') }), palRow, h('small', { class: 'hint', text: _t('Verander een kleur hier, dan verandert hij overal in je ontwerp mee.') })),
      h('h4', { class: 'cr-sec', text: _t('Kleuren en effecten') }),
      h('small', { class: 'stu-hint', text: E.cat === 'profile_border' ? _t('De kleurenring zit om je avatar; wat je tekent komt eroverheen.') : _t('Deze kleuren liggen onder je tekening en gelden voor de tekst en waar je niets tekent.') }),
      fx.box, ...crExtras(E, () => { fxChanged(); }, (l) => hNote(l))];
  }
  // Lagen (Opmaken): alle onderdelen in één lijst: tonen/verbergen, vastzetten, voor/achter (slepen of pijltjes) en de tekeningen
  function tabLagen() {
    const defs = EL_DEF[E.cat].filter(d => !EL_SUBOF[E.cat]?.[d[0]] && elShown(E, d[0]));
    const z = (id) => E.v.el?.[id]?.zi || 0;
    const order = [...defs].map((d, i) => [d, i]).sort((a, b) => (z(b[0][0]) - z(a[0][0])) || (b[1] - a[1])).map(x => x[0]);
    let dragId = '';
    const nest = EL_NEST[E.cat] || {}, open = E.nestOpen = E.nestOpen || {}, kidsOf = (id) => order.filter(d => nest[d[0]] === id);
    const mk = ([id, t]) => {
      const s = E.v.el?.[id] || {}, hid = !!s.uit, lock = !!E.lock?.[id], sel = selIds().includes(id), drawn = !!E.v['@' + id];
      const kids = kidsOf(id), isOpen = kids.length && (open[id] || kids.some(d => selIds().includes(d[0])));
      const row = h('div', { class: 'crs-l-row' + (sel ? ' on' : '') + (hid ? ' off' : '') + (nest[id] ? ' sub' : ''), role: 'listitem', draggable: canK(id, 'zi') ? 'true' : null, 'data-id': id },
        h('button', { class: 'icon-btn sm', type: 'button', html: hid ? CR_IC.eyeOff : CR_IC.eye, disabled: !canK(id, 'uit'), title: hid ? _t('Tonen') : _t('Verbergen'), 'aria-label': (hid ? _t('Toon ') : _t('Verberg ')) + t, onclick: () => elAct('hide', [id]) }),
        h('button', { class: 'icon-btn sm', type: 'button', html: lock ? CR_IC.lock : CR_IC.unlock, disabled: !canK(id, 'x'), title: lock ? _t('Losmaken') : _t('Vastzetten'), 'aria-label': (lock ? _t('Maak los: ') : _t('Zet vast: ')) + t, onclick: () => elAct('lock', [id]) }),
        h('button', { class: 'crs-l-name', type: 'button', onclick: (e) => { allPick(id, e.shiftKey || e.ctrlKey || e.metaKey); if (cur !== '*') openSlot('*'); } },
          h('span', { text: t }), Object.keys(s).length ? h('i', { class: 'crs-l-dot', title: _t('Aangepast') }) : null, drawn ? h('small', { text: '✎', title: _t('Heeft een tekening') }) : null),
        kids.length ? h('button', { class: 'crs-l-more', type: 'button', 'aria-expanded': String(!!isOpen), title: isOpen ? _t('Inklappen') : _t('Losse stukjes laten zien'), 'aria-label': (isOpen ? _t('Klap in: ') : _t('Losse stukjes van ')) + t, onclick: () => { open[id] = !isOpen; if (isOpen && kids.some(d => selIds().includes(d[0]))) allPick(id); refreshPanel('lagen'); } }, h('i', { text: kids.length + (kids.some(d => E.v.el?.[d[0]]) ? ' •' : '') }), isOpen ? '▾' : '▸') : null,
        canK(id, 'zi') ? h('span', { class: 'crs-l-z' }, h('button', { class: 'icon-btn sm', type: 'button', text: '↑', title: _t('Naar voren'), 'aria-label': _t('{0} naar voren', t), onclick: () => elAct('front', [id]) }),
          h('button', { class: 'icon-btn sm', type: 'button', text: '↓', title: _t('Naar achteren'), 'aria-label': _t('{0} naar achteren', t), onclick: () => elAct('back', [id]) })) : null);
      row.addEventListener('dragstart', (e) => { dragId = id; e.dataTransfer.effectAllowed = 'move'; row.classList.add('drag'); });
      row.addEventListener('dragend', () => row.classList.remove('drag'));
      row.addEventListener('dragover', (e) => { if (dragId && canK(id, 'zi') && nest[dragId] === nest[id]) { e.preventDefault(); row.classList.add('over'); } });
      row.addEventListener('dragleave', () => row.classList.remove('over'));
      row.addEventListener('drop', (e) => {   // de volgorde in de lijst wordt voor/achter (bovenaan = voorste)
        e.preventDefault(); row.classList.remove('over'); if (!dragId || dragId === id || nest[dragId] !== nest[id]) return;
        const l = order.map(d => d[0]).filter(x => canK(x, 'zi') && x !== dragId && nest[x] === nest[id]), at = l.indexOf(id);
        l.splice(at, 0, dragId);
        l.forEach((x, i) => allSet(x, 'zi', Math.max(-10, Math.min(10, Math.round((l.length / 2 - i)))) || undefined));
        hNote(_t('Volgorde veranderd')); fxChanged(); refreshPanel('lagen');
      });
      return isOpen ? [row, ...kids.map(mk)] : row;
    };
    const rows = order.filter(d => !nest[d[0]] || !order.some(q => q[0] === nest[d[0]])).map(mk).flat(2);
    const drawn = ([k]) => E.v[k] || k === cur, dOf = (l) => l.map(([k, slot]) => h('button', { class: 'crs-l-row crs-l-art' + (k === cur ? ' on' : ''), type: 'button', onclick: () => openSlot(k) },
      h('span', { html: SLOT_IC }), h('span', { class: 'crs-l-name', text: ART_SLOT[slot].t }), h('small', { text: E.v[k] ? _t('getekend') : _t('leeg') })));
    const has = slots().filter(drawn), leeg = slots().filter(q => !drawn(q));
    return [h('h4', { class: 'cr-sec', text: _t('Onderdelen') }), h('p', { class: 'hint', text: _t('Bovenaan staat wat vooraan ligt. Sleep om de volgorde te veranderen.') }),
      h('div', { class: 'crs-l-list', role: 'list' }, ...rows),
      h('h4', { class: 'cr-sec', text: _t('Tekeningen') }), has.length ? h('div', { class: 'crs-l-list' }, ...dOf(has)) : h('p', { class: 'hint', text: _t('Je hebt nog niets getekend.') }),
      leeg.length ? h('details', { class: 'cr-more', open: !!E.leegOpen, ontoggle: (e) => { E.leegOpen = e.target.open; } }, h('summary', { text: _t('Ergens anders op tekenen ({0})', leeg.length) }), h('div', { class: 'crs-l-list' }, ...dOf(leeg))) : null];
  }
  const tabsAll = () => [['ontwerp', _t('Ontwerp'), CRP_IC.ontwerp, tabOntwerp], ['onderdeel', _t('Onderdeel'), CRP_IC.onderdeel, () => crEl(E, onEl, elOpts())],
    ['lagen', _t('Lagen'), CRP_IC.lagen, tabLagen], ['gesch', _t('Geschiedenis'), CRP_IC.gesch, histList]];
  function tabsStudio(k) {
    const s = stus[k].secs, el = k[0] === '@' ? k.slice(1) : '';
    return [['teken', _t('Tekenen'), CRP_IC.teken, () => [s.col, s.tpl, s.anim]], ['toevoeg', _t('Toevoegen'), CRP_IC.toevoeg, () => [s.obj, s.add]], ['lagen', _t('Lagen'), CRP_IC.lagen, () => [s.lay]],
      ['ontwerp', _t('Ontwerp'), CRP_IC.ontwerp, tabOntwerp],
      el ? ['onderdeel', _t('Onderdeel'), CRP_IC.onderdeel, () => { E.elSel = el; E.sel = [el]; return crEl(E, onEl, elOpts()); }] : null,
      ['gesch', _t('Geschiedenis'), CRP_IC.gesch, histList]].filter(Boolean);
  }
  function mountPanel(k) {
    if (k === '*') { allSide.replaceChildren(panel.el); panel.set(tabsAll(), panel.cur() === 'teken' || panel.cur() === 'toevoeg' ? 'onderdeel' : panel.cur()); return; }
    const api = stus[k]; if (!api) return;
    api.side.replaceChildren(api.secs.pv, panel.el);
    if (matchMedia('(max-width: 760px)').matches) panel.fold(true);   // telefoon: eerst het tekenvlak
    panel.set(tabsStudio(k), panel.cur() === 'gesch' ? 'gesch' : k[0] === '@' && panel.cur() === 'onderdeel' ? 'onderdeel' : 'teken');
  }
  // pb152b: een stijl (of Verras me) op het hele ontwerp: de kleuren en opmaak, en alle onderdelen in alle tekeningen (één stap ongedaan maken)
  async function applyLook(p, scene, label) {
    if (!E) return;
    const me = E, fn = crRestyler(E.v, p), i0 = (hCommit(), hist.length);
    if (scene && stus[cur] && studio().isEmpty(stus[cur].P) && !stus[cur].P.layers.some(l => l.obj)) stus[cur].addMany(scene);
    crApplyPal(E.cat, E.v, p);
    refreshPanel(); fxChanged(true); hCommit2(label || _t('Stijl {0}', (p.t || '')));
    for (const [k, slot] of slots()) {
      if (stus[k]) { stus[k].restyle(fn(slot)); if (k !== cur) syncArt(k); continue; }
      if (!E.proj[k]) continue;
      studio().restyleProject(E.proj[k], fn(slot));
      let a = null; try { a = await studio().artFrom(E.proj[k]); } catch {}
      if (me !== E || stus[k]) { if (a) URL.revokeObjectURL(a.u); return; }
      const old = E.v[k]?.u;
      if (a) E.v[k] = a; else delete E.v[k];
      if (old?.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(old), 3000);
    }
    if (me === E) hMerge(i0, label || _t('Stijl {0}', (p.t || '')));
    stus[cur]?.refresh();
  }
  function hCommit2(label) { hLabel = label; hCommit(); }
  // pb303: elke keer echt anders (andere tint, om en om licht en donker) en altijd leesbaar (kleuren met genoeg verschil, gewone lettertypen)
  let surH = -999, surD = null, surF = '';
  function surprise() {
    const pick = (l) => l[Math.floor(Math.random() * l.length)], S = studio();
    const hue = (c) => crcHsv(c)[0], far = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
    let p = null, best = -1;
    for (let i = 0; i < 60; i++) {
      const q = S.smartPalette(), bg2 = q.bg2 || q.bg1;
      const rd = Math.min(S.contrast(q.text, q.bg1), S.contrast(q.text, bg2)), ac = Math.min(S.contrast(q.accent, q.bg1), S.contrast(q.accent, bg2));
      const sc = Math.min(rd, 7) + 1.5 * Math.min(ac, 3) + (surH < 0 || far(hue(q.bg1), surH) > 70 ? 6 : 0) + (surD === null || q.dark !== surD ? 2 : 0) + Math.random();
      if (sc > best) { best = sc; p = q; }
    }
    const font = pick(['sans', 'serif', 'rond', 'zacht', 'bubbel', 'chic', 'scifi', 'funky', 'lobster', 'sport'].filter(x => x !== surF));
    surH = hue(p.bg1); surD = p.dark; surF = font;
    p = { ...p, font, tfx: p.dark ? pick(['geen', 'geen', 'gloed', 'schaduw']) : 'geen', r: Math.round(Math.random() * 24) };
    const slot = slots().find(x => x[0] === cur)?.[1], sc = slot && slot !== 'bd' && slot !== 'sb' ? pick(S.SCENES) : null;
    const empty = sc && stus[cur] && S.isEmpty(stus[cur].P) && !stus[cur].P.layers.some(l => l.obj);
    applyLook(p, empty ? sc[1] : null, _t('Verras me'));
    crToastSoft(_t('Nieuwe kleuren{0}. Klik nog eens voor iets anders.', (empty ? _t(' en de scène {0}', sc[0]) : '')));
  }
  // pb279: kleuren uit een foto (de meest voorkomende, verschillende kleuren) als stijl
  async function fromPhoto(f) {
    try {
      const l = await crPhotoColors(f);
      if (l.length < 2) return toast(_t('In deze foto vond ik te weinig verschillende kleuren.'));
      const byL = [...l].sort((a, b) => fxLum(a) - fxLum(b)), dark = fxLum(byL[0]) < .25;
      const bg1 = dark ? byL[0] : byL[byL.length - 1], bg2 = dark ? byL[1] : byL[byL.length - 2];
      const rest = l.filter(c => c !== bg1 && c !== bg2), text = fxLum(bg1) > .45 ? '#111827' : '#ffffff';
      applyLook({ t: _t('uit foto'), dark: fxLum(bg1) < .45, bg1, bg2, c1: rest[0] || l[0], c2: rest[1] || l[1], accent: rest[0] || l[0], text, fx: rest[2] || rest[0] || l[0] }, null, _t('Kleuren uit foto'));
      toast(_t('Kleuren uit je foto gebruikt. Niet mooi? Ctrl+Z.'));
    } catch { toast(_t('Deze foto kon ik niet lezen.')); }
  }
  async function openSlot(k) {
    if (!E || k === cur && (stus[k] || k === '*')) return;
    const me = E, prev = cur;
    cur = k; drawTop(); crcClose(); crMenuClose();
    if (prev && stus[prev]) { stus[prev].pause(); syncArt(prev).then(() => { stus[cur]?.refresh(); drawTop(); if (cur === '*') drawAll(); }); }
    all.hidden = k !== '*' || step !== 1; body.hidden = k === '*' || step !== 1;   // pb153b
    if (k === '*') { mountPanel('*'); drawAll(true); return; }
    if (stus[k]) { mountPanel(k); stus[k].resume(); return; }
    const slot = slots().find(x => x[0] === k)[1], c0 = E.v[k];
    let S2 = ART_SLOT[slot], project = E.proj[k] || null;
    if (S2.el) {   // pb156: het tekenvlak van een onderdeel heeft de echte maat van dat onderdeel (gemeten in de echte weergave), met ruimte eromheen
      const m = await crMeasure(E.cat, crData(E.cat, E.v), S2.el);
      if (me !== E || cur !== k || ended) return;
      S2 = { ...S2, ...elCanvas(E.cat, S2.el, m) };
      if (project) {   // een eerder begonnen tekening houdt haar maat; het vak volgt de echte verhouding
        const p = EL_PAD(E.cat, S2.el), [cw, ch] = m || EL_ART[E.cat][S2.el], kx = project.w / (cw + 2 * p), ky = project.h / (ch + 2 * p);
        S2 = { ...S2, w: project.w, h: project.h, box: { x: Math.round(p * kx), y: Math.round(p * ky), w: Math.round(cw * kx), h: Math.round(ch * ky) } };
      }
      elBoxes[k] = S2;
    } else if (slot === 'bd') {
      // pb280f: het randvlak is groter dan de avatar (768, de avatar 512 in het midden), zodat je óm de avatar kunt tekenen; een oude rand houdt haar maat
      const d = project ? [project.w, project.h] : c0?.u ? await artDims(c0.u, c0.f) : null;
      if (me !== E || cur !== k || ended) return;
      if (!d || d[0] >= BD_WIDE) { const W0 = d ? d[0] : 768, a = Math.round(W0 / 1.5); S2 = { ...S2, w: W0, h: W0, box: { x: Math.round((W0 - a) / 2), y: Math.round((W0 - a) / 2), w: a, h: a } }; }
      else S2 = { ...S2, w: d[0], h: d[1] };
      elBoxes[k] = S2;
    } else if (S2.host !== undefined && !project) {
      // pb280f: het tekenvlak krijgt de vorm van het echte onderdeel; een oude tekening houdt haar eigen maat
      const d = c0?.u ? await artDims(c0.u, c0.f) : null, m = d ? null : await crMeasure(E.cat, crData(E.cat, E.v), S2.host, S2.demo);
      if (me !== E || cur !== k || ended) return;
      if (d) S2 = { ...S2, w: d[0], h: d[1] };
      else if (m) S2 = { ...S2, h: Math.max(48, Math.min(S2.w * 2, Math.round(S2.w * m[1] / m[0]))) };
      elBoxes[k] = S2;
    }
    if (S2.vk && !project && !c0?.u && E.v.art?.u) {   // pb286: een nieuwe variant begint met je gewone tekening, uitgerekt naar dat soort profiel
      try { project = await crWarpVar(E.cat, E.v, S2); } catch {}
      if (me !== E || cur !== k || ended) return;
    }
    if (!project && c0?.u) {
      try { project = await studio().fromImage(c0.u, S2.w, S2.h, c0.f, { fps: c0.fps, a: c0.a, s: c0.s, m: c0.m, r: c0.r, px: S2.px }); }
      catch { keepOld.add(k); toast(_t('Je eerdere tekening kon ik niet openen om verder te tekenen. Je begint met een leeg vlak; teken je niets, dan blijft de oude staan.')); }
    }
    if (me !== E || cur !== k || ended) return;
    let pvSc = null;
    stus[k] = studio().open({ mount: body, tool: 'obj', title: S2.t, w: S2.w, h: S2.h, px: S2.px, project, maxFrames: Math.min(24, Math.floor(12288 / S2.w)),
      box: S2.box, boxLabel: S2.box ? _t('{0} (teken er gerust omheen: dat steekt straks uit)', S2.t) : '',   // pb155
      onPlace: () => { lives[k]?.place(); ctx[k]?.place(); }, onTool: (t) => lives[k]?.tool(t),
      kind: slot === 'bd' ? 'border' : slot === 'sb' ? 'icon' : 'bg',
      guide: slot === 'bd' ? 'avatar' : '', under: crUnder(slot, E.v),
      avatar: null,   // pb280f: onder de rand het voorbeeld-avatar (under), niet je eigen foto
      onEscape: () => { if (popOpen) closePop(); },
      onAutosave: async () => { me.touched = true; await syncArt(k); if (CR.edit === me) draftSave(me); },
      // pb279: alles in één geschiedenis: elke stap in de tekening meldt zich hier; Ctrl+Z en de knoppen gaan via de editor
      emojiPick: crEmojiPick, myStickers: crStickers, saveSticker: crStickerSave, delSticker: crStickerDel,   // pb279
      hostUndo: true, onPush: (label) => { if (me === E) { hDraw(k, label); ctx[k]?.behind(); } }, onUndo: () => undo(),
      menu: (x, y, items) => crMenu(x, y, items, host),   // pb304: rechtsklik, lang drukken en Meer gereedschap
      onObjEdit: () => { if (panel.cur() !== 'toevoeg') panel.show('toevoeg'); else panel.fold(false); },
      onObjSel: (on) => { if (on && me === E && cur === k && !['toevoeg', 'lagen'].includes(panel.cur())) panel.show('toevoeg', true); },
      preview: (art) => { pvSc = pvSc || crSceneFit(me.cat, Math.round(Math.min(460, innerHeight * .26)), S2.demo); const d = crData(me.cat, { ...me.v, [k]: art }); if (S2.vk) d.art = art || undefined; pvSc.render(d); return pvSc.el; },   // pb286: een variant op zijn eigen voorbeeldprofiel   // pb156: de echte weergave
      flow: slot === 'pt' && !S2.box, onFlow: async () => { me.touched = true; await syncArt(k); if (CR.edit === me) draftSave(me); fxChanged(); },   // pb284: vast of meeschuiven
      noAnim: !!S2.el,   // pb153b: op een onderdeel geen "animatie van alles" (het onderdeel zelf beweeg je bij Onderdeel)
      // pb152b: de kleuren van je ontwerp (voor Past erbij) en wat onder dit vlak ligt (voor de leesbaarheid van tekst)
      palette: () => crPalOf(me.v),
      bg: () => { if (S2.el) { const s = me.v.el?.[S2.el]; return s?.bg ? [s.bg, s.bg2].filter(Boolean) : []; } const u = CR_UNDER[slot]; return u ? [me.v[u[0]], me.v[u[1]]].filter(Boolean) : []; } });
    E.proj[k] = stus[k].P;
    if (slot === 'sch' && !E.schNote) { E.schNote = true; toast(_t('Let op: de panelen van de app liggen over deze achtergrond. Je tekening zie je straks alleen tussen en om de panelen.')); }   // pb280f
    mountPanel(k);
    liveMount(k);   // pb155
    ctxMount(k);   // pb279: de rest van het ontwerp om het tekenvlak heen
    if (step !== 1) stus[k].pause();
  }
  // pb279: tekenen in de echte weergave: om het tekenvlak heen (en er vaag overheen bij een achtergrond) staat de rest van je ontwerp
  let ctx = {};
  function ctxMount(k) {
    const api = stus[k], slot = slots().find(x => x[0] === k)?.[1], S2 = elBoxes[k] || ART_SLOT[slot];
    if (!api?.stage || !S2 || slot === 'bd' || slot === 'sb') return;
    /* pb303: je ziet precies wat er straks te zien is.
       - Achtergrond en banner: het echte ontwerp ligt over je tekening heen, zonder zijn eigen achtergrond (daar zit jouw tekening). Wat achter de banner,
         knoppen of andere vlakken valt, zie je dus niet.
       - Een onderdeel (naam, badge, …): de rest van het ontwerp ligt onder je tekening. Is het onderdeel verplaatst, gedraaid of vergroot, dan draait de rest
         tegengesteld mee: je tekent altijd op het onderdeel zelf, en je ziet waar het echt staat. */
    const id = S2.el || (slot === 'ban' ? 'banner' : ''), onTop = !S2.el;
    const sc = crScene(E.cat, { cls: 'stu-ctx-sc', demo: S2.demo, glass: onTop });   // pb286: een variant: het voorbeeldprofiel met die variant
    const lay = h('div', { class: 'stu-ctx' + (onTop ? ' top' : ''), 'aria-hidden': 'true' }, sc.el);
    const tog = h('label', { class: 'stu-chk stu-ctx-tog' }, h('input', { type: 'checkbox', checked: true }), h('span', { text: onTop ? _t('Ontwerp eroverheen') : _t('Ontwerp eromheen') }));
    tog.querySelector('input').addEventListener('change', (e) => { lay.hidden = !e.target.checked; api.stage.classList.toggle('noctx', lay.hidden); });
    if (onTop) api.stage.append(lay); else api.stage.prepend(lay);
    api.addOpt?.(tog);
    let busy = false, again = false, banner = null;
    const imp = (n, o) => { for (const [x, v] of Object.entries(o)) n.style.setProperty(x, v, 'important'); };
    // de stand van een onderdeel (verschoven, gedraaid, geschaald) als matrix, in punten van de scène
    function stand(n) {
      if (n._st) return n._st;
      const cs = n.ownerDocument.defaultView.getComputedStyle(n), num = (v, d) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; };
      const t = cs.translate && cs.translate !== 'none' ? cs.translate.split(' ') : [], z = cs.scale && cs.scale !== 'none' ? cs.scale.split(' ') : [], a = cs.rotate && cs.rotate !== 'none' ? num(cs.rotate.split(' ').pop(), 0) : 0;
      const og = cs.transformOrigin.split(' ').map(v => num(v, 0));
      imp(n, { translate: 'none', scale: 'none', rotate: 'none', animation: 'none' });
      const r = n.getBoundingClientRect(), ox = r.left + og[0], oy = r.top + og[1], sx = num(z[0], 1) || 1, sy = num(z[1] ?? z[0], 1) || 1;
      return (n._st = { r, m: new DOMMatrix().translate(ox + num(t[0], 0), oy + num(t[1], 0)).rotate(a).scale(sx, sy).translate(-ox, -oy), plain: !t.length && !z.length && !a });
    }
    function glass(root, t) {   // de achtergrond van het item (en van alles erachter) weg: daar komt jouw tekening
      if (E.cat === 'site_theme') return;
      const kill = { background: 'none', 'background-color': 'transparent', 'backdrop-filter': 'none', '-webkit-backdrop-filter': 'none' };
      if (id !== 'banner') { for (let n = root; n && n.nodeType === 1; n = n.parentElement) imp(n, n === root ? kill : { ...kill, 'box-shadow': 'none', 'border-color': 'transparent' }); root.querySelectorAll(':scope > .fx-art[data-slot]').forEach(n => imp(n, { visibility: 'hidden' })); return; }
      // de banner: alleen een gat op de plek van de banner; de kaart eromheen blijft zoals hij is
      const q = stand(t), rr = root.getBoundingClientRect(), doc = root.ownerDocument, r = q.r, R = q.plain ? Math.min(parseFloat(doc.defaultView.getComputedStyle(t).borderTopLeftRadius) || 0, r.height / 2) : 0;
      const pt = (x, y) => { const c = q.m.transformPoint(new DOMPoint(x, y)); return (c.x - rr.left).toFixed(2) + ' ' + (c.y - rr.top).toFixed(2); };
      const hole = R ? `M${pt(r.left + R, r.top)}H${(r.right - R - rr.left).toFixed(2)}A${R} ${R} 0 0 1 ${pt(r.right, r.top + R)}V${(r.bottom - R - rr.top).toFixed(2)}A${R} ${R} 0 0 1 ${pt(r.right - R, r.bottom)}H${(r.left + R - rr.left).toFixed(2)}A${R} ${R} 0 0 1 ${pt(r.left, r.bottom - R)}V${(r.top + R - rr.top).toFixed(2)}A${R} ${R} 0 0 1 ${pt(r.left + R, r.top)}Z`
        : `M${pt(r.left, r.top)}L${pt(r.right, r.top)}L${pt(r.right, r.bottom)}L${pt(r.left, r.bottom)}Z`;
      const clip = _t('path(evenodd, "M0 0H{0}V{1}H0Z{2}")', rr.width, rr.height, hole);
      if (!root._gl) {
        const cs = doc.defaultView.getComputedStyle(root), bg = doc.createElement('i'); root._gl = bg;
        bg.style.cssText = 'position:absolute;inset:0;z-index:-2;border-radius:inherit;pointer-events:none'; bg.style.background = cs.background; root.prepend(bg);
        const st = doc.createElement('style'); root._gs = st; doc.head.append(st);
        imp(root, kill); for (let n = root.parentElement; n; n = n.parentElement) imp(n, { ...kill, 'box-shadow': 'none' });
        imp(t, kill); imp(t, { visibility: 'hidden' });
      }
      imp(root._gl, { 'clip-path': clip }); root._gs.textContent = `.dlg-in::before, .dlg-in > .fx-art { clip-path: ${clip} !important; }`;
    }
    function place() {
      const root = sc.root(), t = id ? sc.targets().find(([i]) => i === id)?.[1] : root;
      if (!t || !root) { lay.style.visibility = 'hidden'; return; }
      if (id) glUit(t);
      const b = S2.box || { x: 0, y: 0, w: api.P.w, h: api.P.h };
      sc.fit(1);
      if (onTop) glass(root, t); else imp(t, { visibility: 'hidden' });   // (het onderdeel zelf staat al op het tekenvlak)
      const q = id ? stand(t) : { r: t.getBoundingClientRect(), m: null }, r = q.r;
      const top = ART_SLOT[slot]?.top && !S2.box;   // pb280m: profielkaart: de tekening ligt vast aan de bovenkant, zo breed als de kaart
      const f = top ? b.w / (r.width || 1) : Math.min(b.w / (r.width || 1), b.h / (r.height || 1));
      const cx = b.x + (b.w - r.width * f) / 2, cy = top ? b.y : b.y + (b.h - r.height * f) / 2;
      let m = new DOMMatrix().translate(cx, cy).scale(f).translate(-r.left, -r.top);
      if (q.m) m = m.multiply(q.m.inverse());
      sc.el.style.transform = m.toString();
      lay.style.visibility = '';
      // zelfde ronde hoeken als het item, als het vlak er precies op past
      const rad = !S2.el && !S2.box && E.cat !== 'site_theme' && Math.abs(r.height * f - b.h) < 6 ? t.ownerDocument.defaultView.getComputedStyle(t) : null;   // (een chatwolkje heeft niet overal dezelfde hoek)
      api.stage.style.setProperty('--cr', rad ? ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(c => (parseFloat(rad['border' + c + 'Radius']) || 0) * f + 'px').join(' ') : '0px');
      const bn = slot === 'pt' && sc.targets().find(([i]) => i === 'banner')?.[1], br = bn ? bn.getBoundingClientRect() : null;
      banner = br?.width ? { x: cx + (br.left - r.left) * f, y: cy + (br.top - r.top) * f, w: br.width * f, h: br.height * f } : null;
    }
    // melding als wat je net maakte (bijna) helemaal achter de banner valt; één keer per laag
    const told = new Set();
    function behind() {
      const w = banner && !lay.hidden && api.where?.(); if (!w || told.has(w.id)) return;
      const ix = Math.max(0, Math.min(w.x + w.w, banner.x + banner.w) - Math.max(w.x, banner.x)), iy = Math.max(0, Math.min(w.y + w.h, banner.y + banner.h) - Math.max(w.y, banner.y));
      if (ix * iy < w.w * w.h * .6) return;
      told.add(w.id);
      toast(_t('Dit ligt achter de banner en is straks niet te zien. Sleep het lager, of teken op de banner zelf: Tekenen op… > Banner.'));
    }
    const dat = () => { const d = crData(E.cat, E.v); if (S2.vk) { if (E.v[k]) d.art = { ...E.v[k] }; else delete d.art; } if (onTop && !S2.vk) { delete d[k]; } return d; };   // pb286: bij een variant die tekening
    const draw = () => { if (busy) { again = true; return; } busy = true; sc.render(dat()).then(() => { busy = false; requestAnimationFrame(place); if (again) { again = false; draw(); } }); };
    sc.el.addEventListener('load', place, true);
    ctx[k] = { draw, place, behind: () => setTimeout(behind, 60) };
    draw();
  }
  /* ---------- v2.2.307: samen ontwerpen ----------
     sam = de sessie (js/samen.js): die stuurt op wat hier verandert en zet neer wat een ander verandert. */
  let sam = null, samStus = null, samPop = null, samV = null, samP = 0, samPan = false;
  const typt = (el) => { const a = document.activeElement; return !!a && el.contains(a) && (/^(TEXTAREA|SELECT)$/.test(a.tagName) || a.tagName === 'INPUT' && !/^(checkbox|radio|range|button|color)$/.test(a.type)); };
  const samNeer = () => { samP = 1; }, samOp = () => { samP = 0; };
  host.addEventListener('pointerdown', samNeer, true); for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, samOp, true);
  host.addEventListener('focusout', () => setTimeout(() => { if (samPan && !ended && E && !typt(panel.el)) { samPan = false; refreshPanel(); } }, 0));
  const samKnop = (fout) => { samBtn.hidden = !E || !A.SAM || !CR.samen || !!CR.samen.off && !E.samen; if (!samBtn.hidden) A.SAM.knop(samBtn, E.samen ? sam?.d || E.samenD : null, fout); };
  function samBegin() {
    const me = E;
    sam = A.SAM.sessie({ E: me, stus: () => ended || E !== me ? samStus || {} : stus, bezig: () => !!act || !!samP || hBusy || !!stus[cur]?.bezig(), voor: () => hCommit(),
      kunst: async () => { if (!ended && E === me && stus[cur]) await syncArt(cur); }, plek: () => cur === '*' ? '*' + (selIds()[0] ? ':' + selIds()[0] : '') : cur, na: samNa, eruit: samEruit,
      wie: (d, fout) => { if (ended || E !== me) return; samKnop(fout); samV?.zet(d); if (cur === '*' && !act) allMark(markHov); } });
    samKnop();
  }
  // stoppen met bijhouden (het laatste gaat nog mee); geeft een belofte: gelukt of niet
  function samUit() { if (!sam) return Promise.resolve(true); const s = sam; sam = null; samStus = stus; samDicht(); CR.samen = null; return s.stop(); }
  async function samNa(uit) {
    const raakt = (e, k) => e.t === 'g' ? e.list.some(x => raakt(x, k)) : (e.t === 'd' || e.t === 'p') && e.k === k;
    const stappenWeg = (k) => { hWeg([...hist, ...fut].filter(e => e.t === 'p' && e.k === k)); hist = hist.filter(e => !raakt(e, k)); fut = fut.filter(e => !raakt(e, k)); drawUR(); };
    if (uit.v) snap = crSnap(E.cat, E.v);
    for (const [k, P] of uit.nieuw) {   // de hele tekening is nieuw (of weg)
      stappenWeg(k); stus[k]?.destroy(); for (const o of [stus, lives, ctx, elBoxes, E.proj]) delete o[k]; keepOld.delete(k);
      if (P) E.proj[k] = P; else delete E.v[k];
      if (cur === k) { cur = ''; await openSlot(k); }
    }
    for (const k of uit.slots) {
      if (stus[k] && !uit.nieuw.has(k)) { if (uit.leeg.has(k)) stappenWeg(k); stus[k].bij(uit.leeg.has(k)); }
      if (stus[k]) await syncArt(k);
      else if (E.proj[k]) { let a = null; try { a = await studio().artFrom(E.proj[k]); } catch {} const old = E.v[k]?.u; if (a) E.v[k] = a; else delete E.v[k]; if (old?.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(old), 3000); }
    }
    if (ended) return;
    if (uit.v || uit.slots.size) { fxChanged(true); drawTop(); }
    if (uit.v) { if (typt(panel.el)) samPan = true; else refreshPanel(); }
    if (step === 2 && !typt(page)) showPage();
  }
  function samEruit(tekst) { if (ended) return; sam = null; CR.samen = null; CR.edit = null; teardown(); paint(); toast(tekst); }
  function samDicht() { samPop?.remove(); samPop = samV = null; }
  function samOpen() {
    if (!E || samPop) return; const me = E;
    samV = A.SAM.venster({ d: E.samen ? sam?.d || E.samenD : null, waar: (at) => samWaar(me.cat, at), na: (d) => { E.samenD = d; if (sam) sam.d = d; samKnop(); if (step === 2 && !typt(page)) showPage(); },
      maak: async () => {
        hCommit(); if (stus[cur]) await syncArt(cur); clearTimeout(saveT); const did = E.did, cl = E.cloud;
        await A.SAM.delen(E, stus); if (me !== E || ended) return null;
        if (did) await draftDel(did); if (cl) pbCall('/api/shop-create', { action: 'draftDel', id: cl }).catch(() => {}); E.did = E.cloud = ''; CR.drafts = null; CR.cloud = null; A.SAM.laad().then(() => samKnop()); samBegin(); return E.samenD;
      },
      stop: async () => {
        const d = sam?.d || E.samenD;
        try { if (stus[cur]) await syncArt(cur); await A.SAM.weg(d); } catch (e) { return toast(e?.message || _t('Dat lukte niet.')); }
        sam?.weg(); sam = null; samDicht();
        if (!d.mine) { CR.edit = null; teardown(); paint(); return; }
        me.samen = ''; me.samenD = null; me.touched = true; await draftSave(me); samKnop(); if (step === 2) showPage(); toast(_t('Je werkt weer alleen aan dit ontwerp. Het staat bij je concepten.'));
      } });
    samPop = h('div', { class: 'crs-pop sam-pop', onclick: (e) => { if (e.target === samPop) samDicht(); } }, h('div', { class: 'panel crs-pop-box', role: 'dialog', 'aria-label': _t('Samen ontwerpen') },
      h('div', { class: 'crs-pop-h' }, h('b', { text: _t('Samen ontwerpen') }), h('button', { class: 'ghost sm', type: 'button', text: _t('Sluiten'), onclick: samDicht })), samV.el));
    host.append(samPop); samPop.querySelector('button')?.focus();
  }
  function destroyStudios() { hWeg(hist); hWeg(fut); for (const api of Object.values(stus)) api.destroy(); stus = {}; lives = {}; ctx = {}; elBoxes = {}; cur = ''; keepOld = new Set(); }
  function start(E1) {
    samUit(); destroyStudios();
    E = E1; CR.edit = E; E.proj = E.proj || {}; E.v.el = E.v.el || {}; step = 1;
    E.sel = []; E.lock = E.lock || {};
    CR.openEl = (k) => openSlot(k);   // pb153b: Tekenen op een onderdeel (vanuit het paneel Onderdeel)
    if (!CR.data.rarities.includes(E.rarity)) E.rarity = CR.data.rarities[0] || 'common';
    if (!tierFits(CR.data.settings.tiers, E.tier, E.rarity)) E.tier = tierForRar(CR.data.settings.tiers, E.rarity);   // pb176
    if (E.remix === undefined) E.remix = true;
    hReset(); showPage();
    if (matchMedia('(max-width: 760px)').matches) panel.fold(true);   // telefoon: eerst het hele ontwerp, het paneel is dicht
    openSlot('*');   // pb279: je begint met het hele item (Opmaken)
    samKnop(); if (E.samen) samBegin(); else A.SAM?.laad().then(() => { if (!ended) { samKnop(); if (opt?.samen && !samBtn.hidden) samOpen(); opt = null; } });   // v2.2.307
    crTour(host);
  }
  // naar stap n; bij het verlaten van stap 1 de tekening ophalen (en de basiskleur laten volgen)
  async function go(n) {
    if (!E || n < 1 || n > 2 || n === step) return;
    crcClose(); crMenuClose();
    if (step === 1) { hCommit(); stus[cur]?.pause(); await syncArt(cur, true); }
    step = n;
    if (step === 1) { if (stus[cur]) { mountPanel(cur); stus[cur].resume(); } else if (cur === '*') { mountPanel('*'); drawAll(true); } else openSlot(cur || '*'); }
    showPage();
  }
  function showPage() {
    drawTop();
    page.hidden = step === 1; body.hidden = step !== 1 || cur === '*'; all.hidden = step !== 1 || cur !== '*';
    if (step === 2) page.replaceChildren(pageReady());
    else page.replaceChildren();
  }
  // pb279: Klaar maken: naam, omschrijving, voor wie, zeldzaamheid, prijs, controle en insturen in één scherm
  function pageReady() {
    const st = CR.data.settings, full = CR.data.subs.filter(s => s.status === 'pending').length >= CR.data.pendingMax;
    let range = crRange(st, E.cat, E.rarity);
    const name = h('input', { class: 'inp', maxlength: 40, placeholder: _t('Bijv. Zonsondergang'), autocomplete: 'off', 'aria-label': _t('Naam'), 'aria-describedby': 'crNameWhy' }); name.value = E.name || '';
    const nameWhy = h('small', { class: 'cr-why cr-name-why', id: 'crNameWhy' });
    const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 3, placeholder: _t('Omschrijving (mag leeg)'), 'aria-label': _t('Omschrijving') }); desc.value = E.description || '';
    desc.addEventListener('input', () => { E.description = desc.value; draftSoon(); });
    const tp = tierPicker(st.tiers, E.tier, E.rarity, (t, r) => { E.tier = t; E.rarity = r; setRange(); showP(true); }, CR.data.rarities);
    E.tier = tp.tier(); E.rarity = tp.rar();
    const tierHint = h('small', { class: 'hint', text: _t('Gratis: iedereen kan het kopen. Infinitum+ of Prime: alleen leden met dat abonnement (Prime kan ook Plus-items kopen). Hoe hoger het abonnement, hoe zeldzamer.') });
    const price = h('input', { type: 'range', class: 'vol-range', step: 1, 'aria-label': _t('Prijs') });
    const pLabel = h('span', { class: 'cr-l' }), pOut = h('output', { class: 'cr-val' }), earn = h('small', { class: 'hint' });
    const setRange = () => { range = crRange(st, E.cat, E.rarity); price.min = range[0]; price.max = range[1]; price.value = Math.min(range[1], Math.max(range[0], E.price || range[0])); pLabel.textContent = _t('Prijs ({0} tot {1})', shopPrice(range[0]), shopPrice(range[1])); };
    const showP = (user) => {
      const p = +price.value; E.price = p; pOut.textContent = shopPrice(p);
      price.style.setProperty('--p', (range[1] > range[0] ? (p - range[0]) / (range[1] - range[0]) * 100 : 0) + '%');
      if (user) draftSoon();
      if (E.samen && A.SAM.mee(E.samenD).length > 1) earn.textContent = _t('Per verkoop krijgen jullie samen {0} ({1}%){2}.', spaSparks(Math.floor(p * st.royalty / 100)), st.royalty, (E.remixOf ? _t(', min het deel voor de maker van het origineel') : ''));
      else earn.textContent = _t('Per verkoop krijg jij {0} ({1}%){2}. Zelf betaal je {3}.', spaSparks(Math.floor(p * st.royalty / 100)), st.royalty, (E.remixOf ? _t(', min het deel voor de maker van het origineel') : ''), shopPrice(Math.round(p * (100 - st.discount) / 100)));
    };
    price.addEventListener('input', () => showP(true)); setRange(); showP(false);
    const remix = h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Anderen mogen dit remixen') }), h('small', { text: _t('Dan kunnen anderen jouw ontwerp als begin gebruiken. Verkopen ze een remix, dan krijg jij {0}% van de prijs.', (st.remixShare ?? 10)) })),
      h('input', { type: 'checkbox', checked: E.remix !== false }), h('i'));
    remix.querySelector('input').addEventListener('change', (e) => { E.remix = e.target.checked; draftSoon(); });
    const drawn = slots().filter(([k]) => E.v[k]).map(([, slot]) => ART_SLOT[slot].t);
    const vak = slots().reduce((n, [k]) => n + (stus[k] ? stus[k].vakken() : E.proj[k] ? studio().countVak(E.proj[k]) : 0), 0);   // pb152b
    const warnBox = h('div', { class: 'cr-warns' });
    const send = h('button', { class: 'glow', type: 'button', text: _t('Insturen') });
    let asked = false;   // pb303: de melding over de naam pas als je probeert in te sturen
    const check = () => {
      const bad = asked && (E.name || '').trim().length < 2;
      nameWhy.textContent = bad ? _t('Geef je ontwerp een naam (minstens 2 tekens).') : '';
      name.classList.toggle('bad', bad);
      send.disabled = CR.busy || full;
    };
    name.addEventListener('input', () => { E.name = name.value; draftSoon(); check(); });
    check();
    crWarnList(E, warnBox, { vak, goDesign: () => go(1), fix: () => { hNote(_t('Leesbaar gemaakt')); refreshPanel(); fxChanged(); go(1); }, similar: true });
    send.onclick = async () => {
      const n = (E.name || '').trim(); if (n.length < 2) { asked = true; name.focus(); return check(); }
      const [lo, hi] = crRange(st, E.cat, E.rarity), p = Math.min(hi, Math.max(lo, E.price || lo));
      send.disabled = true;
      let data;
      try { send.textContent = _t('Uploaden…'); data = await crUpload(E.cat, E.v); }
      catch (e) { toast(e?.message || _t('Uploaden van je tekening mislukte.')); send.disabled = false; send.textContent = _t('Insturen'); return; }
      send.textContent = _t('Insturen…');
      const me = E;
      const ok = await crAct({ action: 'submit', name: n, description: (E.description || '').trim(), category: E.cat, rarity: E.rarity, tier: E.tier, price: p, data, remix: E.remix !== false, ...(E.remixOf ? { remixOf: E.remixOf } : {}), ...(E.samen ? { samen: E.samen } : {}) },
        _t('Ingestuurd! Moderators gaan ernaar kijken; je krijgt een melding als er een besluit is.'), () => {});
      if (!ok) { send.disabled = false; send.textContent = _t('Insturen'); return; }
      clearTimeout(saveT); CR.edit = null; if (sam) { sam.weg(); sam = null; CR.samen = null; }
      if (me.did) await draftDel(me.did);
      if (me.cloud) { pbCall('/api/shop-create', { action: 'draftDel', id: me.cloud }).catch(() => {}); CR.cloud = null; }
      CR.drafts = null; teardown(); paint();
    };
    setTimeout(() => { if (name.isConnected && !name.value) name.focus(); }, 0);
    const line = (k, v) => h('div', { class: 'crs-sum-r' }, h('span', { text: k }), h('b', { text: v }));
    return h('div', { class: 'crs-pg' }, preview(),
      h('div', { class: 'panel cr-pane' }, h('b', { text: _t('Klaar maken') }),
        crRow(_t('Naam'), name), nameWhy, crRow(_t('Omschrijving'), desc), crRow(_t('Voor wie'), tp.ts), crRow(_t('Zeldzaamheid'), tp.rs), tierHint,
        h('label', { class: 'cr-f' }, pLabel, price, pOut), earn, remix,
        E.remixOf ? h('p', { class: 'hint', text: _t('Dit is een remix van "{0}"{1}.', (E.remixName || _t('een ontwerp')), (E.remixMaker ? _t(' van {0}', E.remixMaker) : '')) }) : null,
        h('div', { class: 'crs-sum' }, E.samen ? line(_t('Samen met'), A.SAM.mee(E.samenD).filter(m => m.uid !== S.me.uid).map(m => m.name).join(', ') || '–') : null, line(_t('Soort'), crCat(E.cat).t), line(_t('Tekening'), drawn.length ? drawn.join(', ') : _t('Geen, alleen kleuren'))),
        warnBox,
        full ? h('p', { class: 'cr-why', text: _t('Je hebt al {0} ontwerpen in behandeling. Wacht tot die beoordeeld zijn; je ontwerp blijft bewaard bij Concepten.', CR.data.pendingMax) }) : null,
        E.samen ? h('p', { class: 'hint' }, E.samenD.mine ? _t('Twee moderators kijken ernaar. Intussen kan niemand het ontwerp aanpassen. Komt het in de shop, dan verdelen jullie wat het oplevert.') : _t('Alleen {0} kan het insturen naar de shop.', A.SAM.wieIs(E.samenD, E.samenD.owner).name), ' ', h('button', { class: 'sam-lk', type: 'button', text: _t('Wie krijgt wat?'), onclick: () => samOpen() }))
          : h('p', { class: 'hint', text: _t('Twee moderators kijken ernaar. Keuren ze het goed, dan komt het in de shop en verdien je Sparks als iemand het koopt. Je ontwerp wordt intussen bewaard bij Concepten.') }),
        h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Terug naar ontwerpen'), onclick: () => go(1) }), E.samen && !E.samenD.mine ? null : send)));
  }
  const preview = () => { const sc = crSceneFit(E.cat, 560); sc.render(crData(E.cat, E.v));   // pb156: de echte weergave
    return h('div', { class: 'panel cr-pv' }, h('b', { text: _t('Voorbeeld') }), h('div', { class: 'cr-pv-art' }, sc.el), h('p', { class: 'hint', text: FX_WHAT[E.cat] || '' }),
      h('button', { class: 'ghost sm', type: 'button', text: _t('Groot bekijken op andere plekken'), onclick: () => openPreview() })); };
  // pb279: Preview: groot, in de editor, op verschillende plekken en als telefoon of computer
  async function openPreview() {
    if (!E) return;
    const me = E;
    if (step === 1 && stus[cur]) await syncArt(cur);
    if (me !== E) return;
    crPreview(host, E.cat, crData(E.cat, E.v), (E.name || '').trim() || _t('je ontwerp'), async () => fxTry(E.cat, await crFlowB(E.cat, crData(E.cat, E.v)), (E.name || '').trim() || _t('je ontwerp'), () => {}));   // pb284: met de stroken
  }
  const openHelp = () => crHelp(host, cur !== '*');
  function openPop() {
    if (step !== 1) return;
    popOpen = true; pop.hidden = false;
    const st = CR.data.settings;
    pop.replaceChildren(h('div', { class: 'panel crs-pop-box', role: 'dialog', 'aria-label': _t('Wat wil je maken?') },
      h('div', { class: 'crs-pop-h' }, h('b', { text: _t('Wat wil je maken?') }), h('button', { class: 'ghost sm', type: 'button', text: E ? _t('Annuleren') : _t('Sluiten'), onclick: () => E ? closePop() : finish() })),
      E ? h('p', { class: 'hint', text: _t('Kies je iets anders, dan begin je een nieuw ontwerp. Wat je nu hebt, blijft bewaard bij Concepten.') }) : null,
      h('div', { class: 'cr-cats' }, ...SHOP_CATS.map(c => h('button', { class: 'panel cr-cat' + (E?.cat === c.id ? ' on' : ''), type: 'button', onclick: () => pick(c.id) },
        crArt(c.id, FX_TEMPLATES[c.id] || {}), h('b', { text: c.t }),
        h('small', { text: (() => { const rs = CR.data.rarities.map(r => crRange(st, c.id, r)); return rs.length ? shopPrice(Math.min(...rs.map(x => x[0]))) + _t(' tot ') + shopPrice(Math.max(...rs.map(x => x[1]))) : ''; })() }))))));
    pop.querySelector('.cr-cat')?.focus();
  }
  function closePop() { popOpen = false; pop.hidden = true; pop.replaceChildren(); tplWipe(); }
  async function pick(cat) {
    if (E && E.cat === cat) return closePop();
    openTpl(cat);
  }
  // pb152: tweede vraag in de pop-up: met welk sjabloon begin je (of leeg)
  const tplSeen = new Map();   // geschilderde voorbeelden van de soort die je nu bekijkt: id -> effect-data
  let tplCat = '', tplUrls = [];
  const tplWipe = () => { for (const u of tplUrls.splice(0)) URL.revokeObjectURL(u); tplSeen.clear(); };
  function openTpl(cat) {
    if (tplCat !== cat) { tplWipe(); tplCat = cat; }
    let all = [], tag = '', failed = false, busy = false;
    const live = () => grid.isConnected && !busy;
    // de voorbeelden worden een voor een geschilderd, en alleen wat je (bijna) ziet: zo blijft een telefoon vlot
    const queue = []; let run = false;
    const next = async () => {
      if (run) return; run = true;
      while (queue.length && live()) {
        const [tpl, pv] = queue.shift(); if (!pv.isConnected || tplSeen.has(tpl.p)) { if (tplSeen.has(tpl.p)) show(tpl, pv); continue; }
        const m = await crTplMini(cat, tpl.p); if (tplCat !== cat) { if (m?.art) URL.revokeObjectURL(m.art.u); break; }
        if (m) { if (m.art) tplUrls.push(m.art.u); tplSeen.set(tpl.p, m); if (pv.isConnected) show(tpl, pv); continue; }
        try { const [d, urls] = await aiArt(cat, await crTplPaint(cat, tpl, CR_TPL_THUMB[cat])); if (tplCat !== cat) { urls.forEach(u => URL.revokeObjectURL(u)); break; } tplUrls.push(...urls); tplSeen.set(tpl.p, d); } catch { tplSeen.set(tpl.p, null); }
        if (pv.isConnected) show(tpl, pv);
        await new Promise(r => setTimeout(r, 12));
      }
      run = false;
    };
    const show = (tpl, pv) => { const d = tplSeen.get(tpl.p); pv.classList.remove('wait'); if (d) pv.replaceChildren(crArt(cat, d)); };
    const eye = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { eye.unobserve(e.target); queue.push([e.target._tpl, e.target]); } next(); }, { rootMargin: '240px' });
    const card = (tpl) => {
      const pv = h('div', { class: 'crs-tpl-pv' });
      if (tpl?.p) {
        if (tplSeen.get(tpl.p)) show(tpl, pv);
        else { pv.classList.add('wait'); const w = h('div', { class: 'crs-tpl-wait' }); w.style.background = `linear-gradient(160deg, ${tpl.k[0]}, ${tpl.k[1]})`; pv.append(w); pv._tpl = tpl; eye.observe(pv); }
      } else pv.append(tpl ? crArt(cat, crTplData(cat, tpl)) : h('div', { class: 'crs-tpl-nul' }, h('i', { text: '+' })));
      const b = h('button', { class: 'panel cr-cat crs-tpl' + (tpl ? '' : ' leeg'), type: 'button', onclick: () => choose(tpl, b) }, pv, h('b', { text: tpl ? tpl.t : _t('Leeg beginnen') }), tpl ? null : h('small', { text: _t('Helemaal zelf ontwerpen') }));
      return b;
    };
    const choose = async (tpl, b) => {
      if (busy) return; busy = true;
      if (!tpl?.p) return useTpl(cat, tpl);
      b.classList.add('bezig'); b.setAttribute('aria-busy', 'true'); pop.querySelectorAll('button, input').forEach(x => { x.disabled = true; });
      let full = null;
      try { full = await crTplPaint(cat, tpl, (await aiCtx(cat).catch(() => null))?.size); } catch {}
      if (!b.isConnected) return;   // intussen gesloten
      if (full) return useTpl(cat, full);
      busy = false; b.classList.remove('bezig'); b.removeAttribute('aria-busy'); pop.querySelectorAll('button, input').forEach(x => { x.disabled = false; });
      toast(_t('Dit sjabloon kon niet laden. Probeer het nog eens.'));
    };
    // pb279: zoeken en labels
    const q = h('input', { class: 'inp sm', type: 'search', placeholder: _t('Zoek een sjabloon (bijv. kerst, neon, zee)'), 'aria-label': _t('Zoek een sjabloon') });
    const tagRow = h('div', { class: 'cr-chips' });
    const grid = h('div', { class: 'cr-cats crs-tpls', 'data-cat': cat });
    const drawTags = () => tagRow.replaceChildren(...CR_TPL_TAGS.filter(([k]) => !k || all.some(t => t.tags.includes(k))).map(([k, t]) => h('button', { class: 'shop-chip' + (k === tag ? ' on' : ''), type: 'button', text: t, 'aria-pressed': String(k === tag), onclick: () => { tag = k; drawTags(); drawGrid(); } })));
    // altijd eerst Leeg beginnen, dan de AI-ontwerper, dan de sjablonen
    const drawGrid = () => {
      const s = q.value.trim().toLowerCase();
      const l = all.filter(t => (!tag || t.tags.includes(tag)) && (!s || (t.t + ' ' + t.tags).toLowerCase().includes(s)));
      eye.disconnect(); queue.length = 0;
      grid.replaceChildren(leeg, ai, ...l.map(card));
      if (failed) grid.append(h('p', { class: 'hint crs-tpl-geen', text: _t('De sjablonen konden niet laden. Kijk of je internet hebt en open dit nog eens.') }));
      else if (all.length && !l.length) grid.append(h('p', { class: 'hint crs-tpl-geen', text: _t('Geen sjabloon gevonden. Probeer een ander woord, of laat de AI er een maken.') }));
    };
    const leeg = card(null), ai = h('button', { class: 'panel cr-cat crs-tpl ai', type: 'button', onclick: () => openAI(cat) }, crAiCard(cat), h('b', { text: _t('AI-ontwerper') }), h('small', { text: _t('Beschrijf wat je wilt') }));
    q.addEventListener('input', drawGrid);
    pop.replaceChildren(h('div', { class: 'panel crs-pop-box', role: 'dialog', 'aria-label': _t('Kies een sjabloon') },
      h('div', { class: 'crs-pop-h' }, h('button', { class: 'ghost sm', type: 'button', text: _t('← Andere soort'), onclick: () => openPop() }), h('b', { text: _t('{0}: kies een sjabloon', crCat(cat).t) }),
        h('button', { class: 'ghost sm', type: 'button', text: E ? _t('Annuleren') : _t('Sluiten'), onclick: () => E ? closePop() : finish() })),
      h('p', { class: 'hint', text: _t('Een sjabloon is een begin: alles (kleuren, opmaak en onderdelen) kun je daarna aanpassen, verslepen of weghalen.') }),
      h('div', { class: 'crs-tpl-find' }, q, tagRow), grid));
    drawGrid();
    leeg.focus();
    crTplList(cat).then(l => { all = l; }, () => { failed = true; all = (CR_TPL[cat] || []).map(t => ({ ...t, tags: '' })); }).then(() => { if (grid.isConnected) { drawTags(); drawGrid(); } });
  }
  // een nieuw ontwerp beginnen vanuit een sjabloon (of leeg, of wat de AI maakte)
  async function useTpl(cat, tpl, name, ai) {
    pop.querySelectorAll('button, textarea').forEach(b => { b.disabled = true; });
    if (E) await saveNow();
    if (ended) return;
    const E1 = crFromTpl(cat, tpl);
    if (name) { E1.name = name; E1.touched = true; }
    if (ai) E1.ai = ai;   // pb345: zodat de AI er later mee verder kan
    closePop(); start(E1);
    // de tekeningen die nog niet in de studio open staan (zoals de banner) alvast maken, voor het voorbeeld en het insturen
    for (const [k, P] of Object.entries(E1.proj)) {
      if (stus[k]) continue;
      let a = null; try { a = await studio().artFrom(P); } catch {}
      if (a && E === E1 && !stus[k] && !E1.v[k]) E1.v[k] = a; else if (a) URL.revokeObjectURL(a.u);
    }
    if (E === E1 && step === 1 && cur === '*') drawAll(true);   // pb287b: de tekening(en) staan nu klaar: het hele ontwerp opnieuw tekenen (anders zag je ze pas later)
  }
  /* pb152b: de AI-ontwerper. Je beschrijft wat je wilt; de server vraagt Google Gemini om een ontwerp in dezelfde vorm als een sjabloon
     (kleuren, opmaak en onderdelen), controleert het en rekent pas af als er een bruikbaar ontwerp is. Daarna kun je alles nog aanpassen. */
  const aiPause = {};   // pb288: stand -> tot wanneer hij even niet kan (na een mislukte poging); blijft staan als je het venster opnieuw opent
  /* pb345: hier = geopend vanuit de editor: dan gaat de AI verder met wat er staat (js/aiverder.js) en ga je niet terug naar de sjablonen. Is het ontwerp nog leeg, dan maakt hij
     iets nieuws, maar ook dat komt gewoon in dit ontwerp (en je kunt het ongedaan maken) */
  function openAI(cat, hier) {
    let V = null; const wacht = {};   // V: js/aiverder.js; wacht: job -> aanpassingen over
    popOpen = true; pop.hidden = false;
    const ver = h('small', { class: 'hint cr-ai-ver' });
    let info = null, busy = false, last = '', ctxP = null;
    const ta = h('textarea', { class: 'inp', maxlength: 300, rows: 3, placeholder: _t('Bijv. een rustige oceaan bij nacht met zwevende kwallen en zachte blauwe kleuren'), 'aria-label': _t('Wat wil je?') });
    const cost = h('p', { class: 'hint cr-ai-cost', text: _t('Even kijken wat het kost…') });
    const make = h('button', { class: 'glow', type: 'button', text: _t('Ontwerp maken'), disabled: true });
    const res = h('div', { class: 'cr-ai-res' });
    // pb287: hoe slim de AI is (1 Snel, 2 Slim, 3 Slimst); slimmer = mooier en meer (ook lettertypes, effecten en deeltjes op de onderdelen), maar duurder
    const LVL_TXT = { 1: _t('Snel: een geschilderde scène in een eigen stijl, met je naam en knoppen in bijpassende kleuren. Het snelst en goedkoopst.'),
      2: _t('Slim: een rijkere scène met meer lagen, en alle onderdelen in stijl, met effecten en beweging.'),
      3: _t('Slimst: het slimste model en de meeste lagen. Bekijkt zijn eigen ontwerp op je profiel en verbetert het daarna. Duurt het langst.') };
    let lvl = Math.min(3, Math.max(1, Number(localStorage.getItem('crAiLvl')) || 1));
    const slider = aiSlider([_t('Snel'), _t('Slim'), _t('Slimst')], lvl, (n) => { lvl = n; try { localStorage.setItem('crAiLvl', String(lvl)); } catch {} showInfo(); drawLog?.(); });
    const lvlName = h('b', { class: 'cr-ai-lvl-name' }), lvlCostB = h('span', { class: 'cr-ai-lvl-cost' }), lvlHints = [1, 2, 3].map((n) => h('small', { class: 'hint', text: LVL_TXT[n] }));   // alle drie op dezelfde plek: dan verspringt het venster niet
    const lvlBox = h('div', { class: 'cr-ai-lvl', hidden: true }, h('div', { class: 'cr-ai-lvl-top' }, h('span', { text: _t('Hoe slim') }), lvlName, lvlCostB),
      slider.el, h('div', { class: 'cr-ai-lvl-hints' }, ...lvlHints));
    // pb287c: "Wat gebeurt er?": een logboek van wat de server doet (welk model, hoe lang, wat er misging), live tijdens het wachten
    // Één regel per model (in plaats van een regel per gebeurtenis); alleen de tijden lopen elke seconde door, de rest wordt pas opnieuw getekend als er iets verandert
    let logOpen = localStorage.getItem('crAiLog') === '1', prog = null, job = '', pollT = 0, tickT = 0;
    let runT0 = 0, runT1 = 0, outcome = '', outMsg = '', aiFail = false, looking = false, logSig = '', logSeen = new Set();
    const LI = { spark: '<path d="M12 3l1.9 5.6a2.5 2.5 0 0 0 1.5 1.5L21 12l-5.6 1.9a2.5 2.5 0 0 0-1.5 1.5L12 21l-1.9-5.6a2.5 2.5 0 0 0-1.5-1.5L3 12l5.6-1.9a2.5 2.5 0 0 0 1.5-1.5z"/>',
      ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', bad: '<path d="M7 7l10 10M17 7L7 17"/>', skip: '<path d="M7 12h10"/>', more: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>' };
    const li = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + LI[k] + '</svg>';
    const lgOrb = h('span', { class: 'cr-lg-orb' }), lgT = h('b'), lgS = h('small'), lgTime = h('span', { class: 'cr-lg-time', 'aria-hidden': 'true' }), lgList = h('ol', { class: 'cr-lg-list' });
    const logBox = h('div', { class: 'cr-lg' },
      h('div', { class: 'cr-lg-head' }, lgOrb, h('div', { class: 'cr-lg-tt', role: 'status' }, lgT, lgS), lgTime), lgList,
      h('details', { class: 'cr-lg-how' }, h('summary', { text: _t('Hoe werkt dit?') }),
        h('p', { text: _t('De AI kiest kleuren en opmaak en tekent zelf, in lagen. Elke laag kun je daarna verplaatsen, aanpassen of weghalen. Bij Slimst kijkt hij zijn ontwerp terug op een schermafbeelding van het voorbeeldprofiel en verbetert het één keer.{0}', (cat === 'profile_theme' ? _t(' Je profielfoto, je muziekstatus, de banner en de rand om de kaart laat de AI met rust.') : '')) }),
        h('p', { text: _t('Zolang een model goed bezig is, mag het doorwerken. Heeft het te druk of loopt het vast, dan gaat je vraag vanzelf naar het volgende. Dat kost niets extra.') })));
    const logBtn = h('button', { class: 'ghost sm', type: 'button', onclick: () => { logOpen = !logOpen; try { localStorage.setItem('crAiLog', logOpen ? '1' : '0'); } catch {} drawLog(); } });
    const clock = (ms) => { const n = Math.max(0, Math.round(ms / 1000)); return n < 60 ? n + ' s' : Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
    const mName = (m) => { const l = /-latest$/.test(m); return String(m || '').replace(/-latest$/, '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') + (l ? ' (nieuwste)' : ''); };
    const why = (c) => c === 503 || c === 500 ? _t('Te druk') : c === 404 ? _t('Niet beschikbaar') : c === 429 ? _t('Limiet bereikt') : c === 0 ? _t('Te traag') : c === -3 ? _t('Vastgelopen') : c === -4 ? _t('Te lang bezig') : c === -1 ? _t('Onleesbaar antwoord') : c === -2 ? _t('Geweigerd') : _t('Fout {0}', c);
    // de klok van de server kan anders lopen dan die van jou: reken met het verschil bij de start
    const tickLog = () => {
      lgTime.textContent = runT0 ? clock((busy ? Date.now() : runT1) - runT0) : '';
      const a = lgList.querySelector('[data-at]'); if (a) a.textContent = clock(Date.now() - (runT0 - (prog?.start || 0)) - Number(a.dataset.at));
    };
    function drawLog() {
      logBtn.textContent = logOpen ? _t('Verberg wat er gebeurt') : _t('Wat gebeurt er?');
      logBtn.setAttribute('aria-expanded', String(logOpen));
      logBox.hidden = !logOpen;
      if (!logOpen) return;
      const st = prog?.steps || [], chg = st[0]?.what === 'aanpassen', last = st[st.length - 1], sig = [job, st.length, busy, outcome, looking].join('|');
      if (sig === logSig) return tickLog();
      logSig = sig;
      const models = st.find(x => x.t === 'start')?.models || [], lookI = st.findIndex(x => x.t === 'look'), tries = st.filter((x, i) => x.t === 'try' && (lookI < 0 || i < lookI)), okS = st.find(x => x.t === 'ok'), doneS = st.find(x => x.t === 'done');
      const state = busy ? 'busy' : outcome || 'idle';
      const [t, sub] = state === 'idle' ? [_t('Klaar om te beginnen'), _t('Klik op Ontwerp maken, dan zie je hier welk model bezig is.')]
        : state === 'ok' ? [chg ? _t('Je aanpassing is klaar') : _t('Je ontwerp is klaar'), (okS ? (chg ? _t('Aangepast door ') : _t('Gemaakt door ')) + mName(okS.m) : _t('Gelukt')) + (doneS ? (doneS.paid ? _t(' voor ') + spaSparks(doneS.paid) : _t(', gratis')) : '')]
        : state === 'err' ? [_t('Het is niet gelukt'), aiFail && tries.length > 1 ? _t('Geen van de {0} modellen kreeg het ontwerp af.', tries.length) : outMsg]
        : ['draw', 'dtry', 'dfail'].includes(last?.t) ? [_t('De AI tekent {0}', (st.filter(x => x.t === 'draw').pop()?.naam || 'iets nieuws')), _t('Dit bestond nog niet, dus hij tekent het zelf.')]
        : last?.t === 'look' ? [_t('Eigen ontwerp bekijken'), _t('De AI ziet nu hoe het er echt uitziet.')]
        : st.some(x => x.t === 'look') && last?.t === 'try' ? [mName(last.m) + ' verbetert', _t('Hij haalt fouten eruit en werkt de tekening bij.')]
        : looking ? [_t('Schermafbeelding maken'), _t('Daarmee bekijkt de AI zijn eigen ontwerp.')]
        : last?.t === 'check' || last?.t === 'ok' || last?.t === 'done' ? [_t('Ontwerp controleren'), _t('Wat niet mag of niet klopt, gaat eraf.')]
        : tries.length ? [mName(tries[tries.length - 1].m) + (chg ? _t(' past je ontwerp aan') : ' ontwerpt'), tries.length > 1 ? _t('Poging {0} van {1}, de vorige lukte niet.', tries.length, (models.length || tries[0].of)) : _t('Dit kan even duren.')]
        : [_t('Model kiezen'), _t('Je vraag gaat naar de server.')];
      logBox.dataset.state = state;
      lgOrb.innerHTML = li(state === 'ok' ? 'ok' : state === 'err' ? 'bad' : 'spark');
      lgT.textContent = t; lgS.textContent = sub;
      const row = (key, cls, icon, name, right) => {
        const el = h('li', { class: cls + (logSeen.has(key) ? '' : ' new') }, h('i', { class: 'cr-lg-dot', html: icon ? li(icon) : '' }), h('span', { class: 'cr-lg-n', text: name }), ...right);
        logSeen.add(key); return el;
      };
      const rows = tries.map((x) => {
        const end = st.slice(st.indexOf(x) + 1).find(y => (y.t === 'ok' || y.t === 'fail') && y.m === x.m);
        const key = x.m + (end ? end.t : '');
        if (!end) return busy ? row(key, 'now', '', mName(x.m), [h('em', { text: _t('Denkt na') }), h('time', { 'data-at': x.at })]) : row(key, 'fail', 'skip', mName(x.m), [h('em', { text: _t('Gestopt') })]);
        if (end.t === 'ok' && state === 'err' && aiFail) return row(key + '-bad', 'fail', 'skip', mName(x.m), [h('em', { text: _t('Onbruikbaar ontwerp') }), h('time', { text: clock(end.s * 1000) })]);   // wel antwoord, maar geen goed ontwerp
        return end.t === 'ok' ? row(key, 'ok', 'ok', mName(x.m), [h('em', { text: chg ? _t('Aangepast') : _t('Ontwerp gemaakt') }), h('time', { text: clock(end.s * 1000) })])
          : row(key, 'fail', 'skip', mName(x.m), [h('em', { text: why(end.code), title: end.code > 0 ? _t('Foutcode {0}', end.code) : '' }), h('time', { text: clock(end.s * 1000) })]);
      });
      for (const x of st.filter(x => x.t === 'draw')) { const end = st.slice(st.indexOf(x) + 1).find(y => ['drawn', 'nodraw'].includes(y.t) && y.naam === x.naam), k = 'dr' + x.naam + (end?.t || ''), n = _t('Zelf tekenen: {0}', x.naam);   // pb308: wat de bibliotheek niet heeft
        rows.push(!end ? (busy ? row(k, 'now', '', n, [h('em', { text: _t('Tekent') }), h('time', { 'data-at': x.at })]) : row(k, 'fail', 'skip', n, [h('em', { text: _t('Gestopt') })])) : end.t === 'drawn' ? row(k, 'ok', 'ok', n, [h('em', { text: _t('Getekend') }), h('time', { text: clock(end.at - x.at) })]) : row(k, 'fail', 'skip', n, [h('em', { text: _t('Lukte niet') })])); }
      const left = models.length - tries.length;
      if (okS && state !== 'err') rows.push(state === 'busy' ? row('check', 'now', '', _t('Controleren'), []) : row('checked', 'ok', 'ok', _t('Controleren'), [h('em', { text: _t('In orde') })]));
      else if (!okS && busy && left > 0) rows.push(row('more', 'more', 'more', left === 1 ? _t('Nog 1 model achter de hand') : _t('Nog {0} modellen achter de hand', left), []));
      if (lookI >= 0) for (const x of st.slice(lookI).filter(y => y.t === 'try')) {   // pb290: de tweede ronde
        const end = st.slice(st.indexOf(x) + 1).find(y => (y.t === 'ok' || y.t === 'fail') && y.m === x.m), nm = _t('Verbeteren met {0}', mName(x.m)), key = 'look' + x.m + (end ? end.t : '');
        rows.push(!end ? (busy ? row(key, 'now', '', nm, [h('em', { text: _t('Bekijkt en verbetert') }), h('time', { 'data-at': x.at })]) : row(key, 'fail', 'skip', nm, [h('em', { text: _t('Gestopt') })]))
          : end.t === 'ok' && !st.some(y => y.t === 'keep') ? row(key, 'ok', 'ok', nm, [h('em', { text: _t('Verbeterd') }), h('time', { text: clock(end.s * 1000) })])
          : row(key, 'fail', 'skip', nm, [h('em', { text: end.t === 'ok' ? _t('Eerste ontwerp was beter') : why(end.code) }), h('time', { text: clock(end.s * 1000) })]));
      }
      else if (looking) rows.push(row('shot', 'now', '', _t('Eigen ontwerp bekijken'), []));
      lgList.hidden = !rows.length;
      lgList.replaceChildren(...rows);
      tickLog();
    }
    const stopPoll = () => { clearTimeout(pollT); clearInterval(tickT); pollT = tickT = 0; };
    const poll = async (id) => {
      try { const r = await pbCall('/api/shop-ai', { action: 'progress', job: id, sv: kijk?.sv() }); if (id === job && r?.progress) prog = r.progress; } catch {}
      if (id !== job) return;
      drawLog(); if (busy) kijk?.update(prog);
      if (busy) pollT = setTimeout(() => poll(id), 1200);
    };
    /* pb338: kleine vraagjes en meekijken (js/aimaak.js). kijk = wat er nu op het scherm meekijkt: { update(voortgang), sv() } */
    let kijk = null, keuzes = null, maakM = null; const vragen = h('div', { class: 'aik-vak', hidden: true });
    const vraagjes = async () => {
      if (!(info?.ver >= 338) || keuzes) return;
      try { maakM = await aiMaakLoad(); keuzes = maakM.maakKeuzes({ h, std: info.ver >= 344, fonts: TY_FONTS, art: aiArtLoad, naam: S.me?.displayName || S.me?.username }, cat); keuzes.slot(busy); vragen.replaceChildren(keuzes.el); vragen.hidden = false; } catch { /* geen internet: dan zonder */ }
    };
    const laagNaam = (id, k) => (['ding', 'figuur', 'bij'].includes(id) && k ? k[0].toUpperCase() + k.slice(1) : AI_DECOR[id]);
    // het ontwerp tot nu toe, op het voorbeeldprofiel
    const kijkScene = (size) => { const sc = crSceneZoom(cat, 300); return { el: sc.el, render: async (d, toon) => { const tpl = d.o && d.t ? d : await aiPrep(cat, aiTpl(cat, d, size)), [x, urls] = await aiArt(cat, tpl); tplUrls.push(...urls); toon?.(); await sc.render(x); } }; };
    /* een vraag aan de AI kan minuten duren. Valt de verbinding intussen weg, dan werkt de server gewoon door en halen we het antwoord later op */
    const aiVraag = async (body) => {
      const nieuw = info?.ver >= 338;
      try { return await pbCall('/api/shop-ai', nieuw ? { ...body, ophalen: 1 } : body); }
      catch (e) {
        if (!nieuw || !(!e?.status || e.status === 408 || e.status >= 502)) throw e;
        for (let i = 0, mis = 0; i < 200 && pop.isConnected; i++) {
          await new Promise(r => setTimeout(r, i ? 3000 : 1500)); let r = null; try { r = await pbCall('/api/shop-ai', { action: 'result', of: body.action, job: body.run || body.job }); } catch { continue; }
          if (r?.uit) return r.uit; if (r?.fout) throw new Error(_x(r.fout)); if (!r?.bezig && ++mis > 1) throw e;
        }
        throw e;
      }
    };
    const lvlCost = () => (info?.levels || []).find(l => l.n === lvl)?.cost ?? info?.cost;
    const paused = (n) => (aiPause[n] || 0) > Date.now();
    const costOf = (n) => (info?.levels || []).find(l => l.n === n)?.cost ?? info?.cost ?? 0;
    const lvlT = (n) => (info?.levels || []).find(l => l.n === n)?.t || ['', _t('Snel'), _t('Slim'), _t('Slimst')][n];
    const can = () => info && info.on && info.left !== 0 && info.balance >= lvlCost() && !paused(lvl);
    const showInfo = () => {
      make.disabled = busy || !can() || Array.from(ta.value.trim()).length < 2; keuzes?.slot(busy); standNu?.ready();
      if (!info) return;
      const multi = Array.isArray(info.levels) && info.levels.length > 1;
      lvlBox.hidden = !multi || !info.on; slider.lock(busy);
      if (multi) { const L = info.levels.find(l => l.n === lvl); lvlBox.dataset.lvl = lvl; lvlName.textContent = L?.t || ''; lvlCostB.textContent = L?.cost ? spaSparks(L.cost) : _t('Gratis'); lvlHints.forEach((x, i) => x.classList.toggle('on', i === lvl - 1)); }
      if (paused(lvl) && !busy) { cost.textContent = _t('{0} lukte net niet en heeft pauze tot {1}. Een lagere stand kan nu al.', lvlT(lvl), new Date(aiPause[lvl]).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })); return; }
      if (multi && lvl > 1) {
        const c = lvlCost();
        cost.textContent = !info.on ? _t('De AI-ontwerper staat nu uit.') : info.left === 0 ? _t('Je hebt de AI-ontwerper vandaag al vaak genoeg gebruikt. Morgen kan het weer.')
          : (c ? _t('Een ontwerp op deze stand kost {0}. Je hebt er {1}.{2}', spaSparks(c), nlNum(info.balance), (info.balance < c ? _t(' Dat is te weinig.') : '')) : _t('Deze stand is nu gratis voor jou.'))
            + (info.left > 0 ? _t(' Vandaag kun je nog {0} keer.', info.left) : '') + _t(' Je betaalt alleen als er een ontwerp uit komt.');
        return;
      }
      const t = !info.on ? _t('De AI-ontwerper staat nu uit.')
        : info.left === 0 ? _t('Je hebt de AI-ontwerper vandaag al vaak genoeg gebruikt. Morgen kan het weer.')
        : (info.cost === 0 ? _t('Gratis: je hebt nog {0} gratis {1} (Prime, per 24 uur).', info.free, (info.free === 1 ? 'ontwerp' : 'ontwerpen'))
          : _t('Een ontwerp kost {0}. Je hebt er {1}.{2}{3}', spaSparks(info.cost), nlNum(info.balance), (info.balance < info.cost ? _t(' Dat is te weinig.') : ''), (info.tier === 'free' ? _t(' Met Plus is het goedkoper, met Prime heb je er elke dag een paar gratis.') : '')))
          + (info.left > 0 ? _t(' Vandaag kun je nog {0} keer.', info.left) : '') + _t(' Je betaalt alleen als er een ontwerp uit komt.');
      cost.textContent = t;
    };
    ta.addEventListener('input', showInfo);
    // pb290: het ontwerp zoals het er echt uitziet (het voorbeeldprofiel, een chat, …), niet het kleine kaartje uit de shop: dat sneed de tekening af
    // pb345: een versie is een ontwerp van de AI (tpl) of een stand uit de editor (st, met jouw eigen lagen erbij)
    const beeld = async (x) => {
      if (!x.st) return aiArt(cat, x.tpl);
      const { v, k, P } = x.st, d = { ...v }, urls = []; delete d[k];
      if (P) try { const a = await studio().artFrom({ ...P, layers: P.layers.map(l => ({ ...l, anim: 'geen' })) }); if (a) { urls.push(a.u); d[k] = a; } } catch {}
      return [crData(cat, d), urls];
    };
    let pvAll = false;   // pb304: bij een klein item: false = ingezoomd op het item, true = het hele profiel
    const preview = (x, old, dir) => {   // old, dir: wisselen van versie: het vak houdt zijn maat en het nieuwe ontwerp schuift erin zodra het getekend is
      const sc = crSceneZoom(cat, 460), pv = h('div', { class: 'cr-ai-pv' + (old ? ' load' : '') }, sc.el);
      if (sc.zoom) { sc.zoom(!pvAll); pv._zoom = sc.zoom; }
      if (old) { pv.style.minWidth = old.offsetWidth + 'px'; pv.style.minHeight = old.offsetHeight + 'px'; pv.style.setProperty('--dir', dir || 1); }
      const show = () => { pv.classList.remove('load'); pv.style.minWidth = pv.style.minHeight = ''; };
      beeld(x).then(([d, urls]) => { tplUrls.push(...urls); return sc.render(d); }).then(show, show);
      return pv;
    };
    // pb309: eerlijk zeggen wat er mist: een oude server, lagen die niet geschilderd konden worden, of iets wat de AI niet getekend kreeg
    const gaps = (r, tpl) => {
      const L = r?.mislukt || [], namen = L.length > 1 ? L.slice(0, -1).join(', ') + _t(' en ') + L[L.length - 1] : L[0];
      return [info?.cfg && !(info.ver >= 311) ? _t('Je server draait nog een oude versie van de AI-ontwerper (pb311 staat er niet op). Daardoor kan de tekening ontbreken.') : '',
        !tpl.stuk && !tpl.st && !(tpl.o?.[CR_SLOTS[cat][0][0]] || []).length && cat !== 'profile_border' ? _t('De server stuurde alleen kleuren, zonder tekening.') : '',   // pb311
        tpl.stuk ? _t('Niet alles kon worden geladen, dus er missen onderdelen in de tekening. Ververs de app en probeer het opnieuw.') : '',
        L.length ? _t('Tekenen lukte nu niet: {0}. Probeer het zo nog eens.', namen) : '',
        r?.onbekend?.length ? _t('Dit kent de AI nog niet: {0}. Hij maakte iets in dezelfde sfeer. We zien dat het gevraagd is en kunnen het toevoegen.', r.onbekend.join(', ')) : ''].filter(Boolean);   // pb336
    };
    // pb336: een klein plaatje van het resultaat naar de server, voor het overzicht in Admin. Op de achtergrond
    const bewaar = async (jb, v, x) => { if (!info?.terms) return; try { const [d, urls] = await beeld(x), b = await aiShot(cat, d); urls.forEach(u => URL.revokeObjectURL(u)); await aiLog().shot(jb, v, b); } catch {} };
    // pb291: het ontwerp dat er nu staat: O = { job, size, left (aanpassingen over: -1 = geen maximum, undefined = oude server), vs: [{ v (nummer op de server), tpl, ask }], i (welke je ziet), notes }
    function showOut(O) {
      const { tpl, ask, st } = O.vs[O.i], n = O.vs.length, jb = O.vs[O.i].job ?? O.job, nr = O.vs[O.i].v, betaalt = !!st && !wacht[jb], left = st ? wacht[jb] || 0 : O.left, mag = left || betaalt;   // betaalt (pb345): niets gratis meer over, of niet door de AI gemaakt
      const ico = (d, c) => { const e = h('span', { class: c || 'aio-i', 'aria-hidden': 'true' }); e.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; return e; };
      const q = h('textarea', { rows: 2, maxlength: 200, placeholder: _t('Bijv. maak de maan kleiner'), 'aria-label': _t('Wat moet er anders?') });
      const go = h('button', { class: 'aio-send', type: 'button', 'aria-label': _t('Laat de AI dit aanpassen'), title: _t('Aanpassen'), disabled: true }, ico('<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>')), msg = h('small', { role: 'status' });
      const ready = () => { go.disabled = busy || (betaalt && !can()) || Array.from(q.value.trim()).length < 3; };
      if (st) { lvlBox.classList.toggle('uit', !betaalt); standNu = { ready: () => { ready(); if (!busy && betaalt && !msg.classList.contains('cr-ai-err')) msg.textContent = leftT(); } }; }
      const leftT = () => betaalt ? betaalT(st) : left < 0 ? _t('Zo vaak je wilt (moderator).') : _t('Nog {0} keer voor dit ontwerp. Kost geen Sparks.', left);
      // tikken vult alleen het vak: je kunt er nog iets bij typen, want je hebt maar een paar keer
      const tips = [[_t('Donkerder'), _t('maak het donkerder')], [_t('Lichter'), _t('maak het lichter')], [_t('Rustiger'), _t('maak het rustiger')], [_t('Meer details'), 'voeg meer details toe'], [_t('Andere kleuren'), 'gebruik andere kleuren'], [_t('Ander lettertype'), _t('gebruik een ander lettertype')]];
      const box = left === undefined && !st ? null : h('section', { class: 'aio-chg' }, h('b', { text: st && n === 1 ? _t('Wat moet er anders?') : _t('Nog iets veranderen?') }),
        mag ? h('div', { class: 'aio-field' }, q, go) : null,
        mag ? h('div', { class: 'aio-tips' }, ...tips.map(([t, v]) => h('button', { type: 'button', text: t, onclick: () => { const o = q.value.trim(); if (!o.toLowerCase().includes(v)) q.value = (o ? o + ', ' + v : v.charAt(0).toUpperCase() + v.slice(1)).slice(0, 200); ready(); q.focus(); } }))) : null, msg);
      msg.textContent = mag ? leftT() : n > 1 ? _t('Je aanpassingen voor dit ontwerp zijn op.{0}', (info?.tier === 'plus' ? _t(' Met Prime kan het 3 keer.') : '')) : _t('Met Plus kun je de AI elk ontwerp 1 keer laten aanpassen, met Prime 3 keer.');
      const to = (i) => { if (!busy && i !== O.i) showOut({ ...O, i, from: O.i, draft: q.value }); };   // from: daar begint het bolletje
      if (O.draft) { q.value = O.draft; }
      const vers = n > 1 ? h('div', { class: 'aio-vs', role: 'group', 'aria-label': _t('Versies') }, h('small', { text: _t('Versie') }), h('i', { class: 'aio-vb', 'aria-hidden': 'true' }),
        ...O.vs.map((x, i) => h('button', { type: 'button', text: String(i + 1), class: (i === O.i ? 'on' : '') + (O.fresh && i === O.i ? ' new' : ''), 'aria-pressed': String(i === O.i), 'aria-label': _t('Versie {0}{1}', (i + 1), (x.ask ? ': ' + x.ask : '')), title: x.ask || (x.st ? _t('Zoals het nu in de editor staat') : _t('Eerste versie')), onclick: () => to(i) }))) : null;
      const nuT = st && !ask ? _t('Zo staat het nu in de editor') : '', [paidT, ...more] = nuT ? [nuT, ...hints(st)] : O.vs[O.i].notes || O.notes, gratis = /gratis/.test(paidT || '');
      const out = h('div', { class: 'cr-ai-out' + (O.seen ? '' : ' in') + (['music_skin', 'game_skin', 'chat_bubble'].includes(cat) ? ' breed' : '') },
        h('div', { class: 'aio-stage' }, h('div', { class: 'aio-pv' }, preview(O.vs[O.i], O.from === undefined ? null : res.querySelector('.cr-ai-pv'), O.i - O.from), h('div', { class: 'aio-busy', 'aria-hidden': 'true' }, h('span', { text: _t('Aan het aanpassen…') }))), SCENE_ZOOM[cat] ? h('button', { class: 'ghost sm', type: 'button', text: pvAll ? _t('Inzoomen') : _t('Heel profiel'), onclick: (e) => { pvAll = !pvAll; e.currentTarget.textContent = pvAll ? _t('Inzoomen') : _t('Heel profiel'); const pv = res.querySelector('.cr-ai-pv'); pv.style.minWidth = pv.style.minHeight = ''; pv._zoom?.(!pvAll); } }) : null, vers),
        h('div', { class: 'aio-side' },
          h('header', { class: 'aio-head' }, h('span', { class: 'aio-chip' + (gratis ? ' ok' : '') }, ico(gratis || nuT ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>'), h('span', { text: gratis ? (st ? _t('Gratis aangepast') : _t('Gratis gemaakt')) : String(paidT || _t('Klaar')).replace(/\.$/, '') })), h('h3', { text: st ? E?.name || st.ai?.name || shopCat(cat).t : tpl.t }),
            ...(ask ? [_t('Aangepast: {0}', ask), ...(O.vs[O.i].gaps || [])] : O.i ? [] : more).filter(Boolean).map(x => h('small', x.warn ? { class: 'aio-warn', text: x.warn } : { text: x }))),
          box, aiLog().duimen(jb, nr),
          h('div', { class: 'aio-act' }, st && !ask ? h('button', { class: 'glow', type: 'button', text: _t('Terug naar de editor'), onclick: () => closePop() })
            : h('button', { class: 'glow', type: 'button', text: _t('Gebruiken'), onclick: () => gebruik(O, tpl, st, jb, nr) }),
            st ? null : h('button', { class: 'ghost', type: 'button', title: _t('Met dezelfde omschrijving opnieuw beginnen'), onclick: () => { ta.value = last; run(); } }, ico('<path d="M20 11a8 8 0 1 0-2.3 6.3M20 4.5V11h-6.5"/>'), h('span', { text: _t('Nieuw ontwerp') })),
            h('small', { text: st ? (ask ? _t('Na Gebruiken staat dit in de editor. Met ↶ ga je terug naar hoe het was.') : _t('Er verandert pas iets als je op Gebruiken klikt.')) : _t('Na Gebruiken kun je alles zelf nog aanpassen.') }))));
      O.seen = true; const ac = (st ? st.v : tpl.d)?.accent || (st ? st.v : tpl.d)?.kleur; if (/^#[0-9a-f]{6}$/i.test(ac || '')) out.style.setProperty('--ac', ac);
      const change = async () => {
        const text = q.value.trim();
        if (busy) return;
        if (Array.from(text).length < 3 || (betaalt && !can())) return q.focus();
        busy = true; showInfo(); const lock = [...out.querySelectorAll('button, textarea')].filter(b => !b.disabled); lock.forEach(b => { b.disabled = true; });
        out.classList.add('busy'); msg.classList.remove('cr-ai-err'); msg.textContent = _t('De AI past je ontwerp aan. Dit kan even duren.');
        startLog(); kijk = { update: (P) => { const L = P?.live, l = P?.steps?.[P.steps.length - 1]; if (maakM && L) msg.textContent = maakM.STAP(L.stap, L.teken) + '…' + (L.kop && !['schrijft', 'tekent'].includes(L.stap) ? ' ' + L.kop : ''); }, sv: () => 0 };
        try {
          let image = '';
          try { const [d, urls] = await beeld(O.vs[O.i]); image = await aiShot(cat, d) || ''; urls.forEach(u => URL.revokeObjectURL(u)); } catch {}   // zonder plaatje kan het ook
          if (st) {   // pb345: verder met wat er in de editor staat
            const me = E, N = V.nu(st), ctx = await ctxVan(), size = st.P ? [st.P.w, st.P.h] : ctx.size;
            const r = await aiVraag({ action: 'change', category: cat, job: jb || '', run: job, text, ctx: { ...ctx, size }, nu: N, prompt: st.ai?.prompt || '', ...(betaalt ? { betaal: 1, level: lvl } : {}), ...(image ? { image } : {}) });
            if (!r?.design) throw new Error(_t('Onverwacht antwoord van de server.'));
            const s2 = await V.meng(st, N, r, size, text), x = { v: r.v, job: r.job, st: s2, ask: text, notes: [r.paid ? _t('Betaald: {0}.', spaSparks(r.paid)) : _t('Dit was gratis.')], gaps: [...gaps(r, { ...s2.tpl, st: 1 }).map(warn => ({ warn })), ...(s2.zelfde ? [{ warn: _t('De AI veranderde niets. Omschrijf het anders, dan probeert hij het opnieuw.') }] : [])] };
            const vs = [...O.vs, x]; if (vs.length > 8) vs.splice(1, 1); if (r.info) info = r.info; wacht[r.job] = r.changes; if (E && E === me) E.aiVs = vs.slice(1);
            outcome = 'ok'; busy = false; setTimeout(bewaar, 1200, r.job, r.v, x);
            if (pop.isConnected && !pop.hidden && out.isConnected) showOut({ ...O, vs, i: vs.length - 1, from: O.i, fresh: true, draft: '' });
            endLog(); return;
          }
          const r = await aiVraag({ action: 'change', job: O.job, run: job, text, v: O.vs[O.i].v, ...(image ? { image } : {}) });
          if (!r?.design) throw new Error(_t('Onverwacht antwoord van de server.'));
          const t2 = await aiPrep(cat, aiTpl(cat, r.design, O.size)), vs = [...O.vs, { v: r.v, tpl: t2, ask: text, gaps: gaps(r, t2).map(warn => ({ warn })) }].slice(-8);   // de server bewaart er ook 8
          outcome = 'ok'; busy = false; setTimeout(bewaar, 1200, O.job, r.v, { tpl: t2 });
          if (pop.isConnected && !pop.hidden && out.isConnected) showOut({ ...O, vs, i: vs.length - 1, left: r.changes, from: O.i, fresh: true, draft: '' });
        } catch (e) {
          outcome = 'err'; outMsg = e?.message || _t('Dat lukte niet.'); busy = false;
          lock.forEach(b => { b.disabled = false; }); out.classList.remove('busy');
          msg.classList.add('cr-ai-err'); msg.textContent = outMsg + ' ' + leftT(); q.focus();
        }
        endLog();
      };
      go.onclick = change; q.addEventListener('input', ready); q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); change(); } });
      const foc = !!document.activeElement?.closest?.('.aio-vs') && res.contains(document.activeElement);
      res.replaceChildren(out); ready();
      if (!vers) return;
      // het witte bolletje glijdt naar de gekozen versie: eerst rekt het uit tot daar, dan trekt de achterkant bij
      const bs = [...vers.querySelectorAll('button')], ball = vers.querySelector('.aio-vb'), b = bs[O.i], a = bs[O.from ?? O.i] || b, box2 = (l, r) => ({ left: l + 'px', width: (r - l) + 'px' });
      const place = () => { ball.style.left = b.offsetLeft + 'px'; ball.style.top = b.offsetTop + 'px'; ball.style.width = b.offsetWidth + 'px'; ball.style.height = b.offsetHeight + 'px'; };
      place(); new ResizeObserver(place).observe(vers);
      if (foc) b.focus({ preventScroll: true });
      if (a === b || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const l0 = a.offsetLeft, r0 = l0 + a.offsetWidth, l1 = b.offsetLeft, r1 = l1 + b.offsetWidth, y0 = a.offsetTop + 'px', y1 = b.offsetTop + 'px', k = l1 > l0 ? 1 : -1, sq = k > 0 ? box2(l1 + 5, r1) : box2(l1, r1 - 5);
      ball.animate(y0 !== y1 ? [{ ...box2(l0, r0), top: y0 }, { ...box2(l1, r1), top: y1 }]
        : [{ ...box2(l0, r0), easing: 'cubic-bezier(.4,0,.6,1)' }, { ...box2(Math.min(l0, l1), Math.max(r0, r1)), offset: .4, easing: 'cubic-bezier(.3,0,.2,1)' }, { ...sq, offset: .72, easing: 'ease-out' }, box2(l1, r1)], { duration: 460 + Math.min(160, Math.abs(O.i - O.from) * 40) });
      b.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)', offset: .45 }, { transform: 'scale(1.18)', offset: .75 }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
    }
    // pb345: wat er in de editor staat, als eerste versie; daarna wat de AI er deze keer al van maakte
    let standNu = null;
    const hints = (st) => { const L = V.nu(st), k = L.o[st.k].length; return [k && L.los ? _t('Je eigen lagen blijven bovenop liggen; de AI verandert alleen zijn eigen lagen en de kleuren.') : L.los ? _t('Deze lagen maakte je zelf (of ze zijn van vóór deze versie). Die kan de AI niet veranderen; hij kan er wel iets bij maken en de kleuren aanpassen.') : _t('Vertel wat er anders moet. Wat je niet noemt, blijft staan.')]; };
    const betaalT = (st) => { const c = lvlCost(); return !info?.on ? _t('De AI-ontwerper staat nu uit.') : info.left === 0 ? _t('Je hebt de AI-ontwerper vandaag al vaak genoeg gebruikt. Morgen kan het weer.')
      : (c && st.ai?.job ? _t('Je gratis aanpassingen voor dit ontwerp zijn op.') + ' ' : '') + (c ? _t('Aanpassen kost {0}. Je hebt er {1}.', spaSparks(c), nlNum(info.balance)) + (info.balance < c ? _t(' Dat is te weinig.') : '') : _t('Aanpassen is nu gratis voor jou.')) + (info.changes > 0 ? ' ' + (info.changes === 1 ? _t('Daarna kan het nog 1 keer gratis.') : _t('Daarna kan het nog {0} keer gratis.', info.changes)) : ''); };
    async function verder() {
      V = await aiVerderLoad(); const k = V.vakVan(cat), a = E.v[k];
      if (stus[k]) await syncArt(k); let P = stus[k]?.P || E.proj[k] || null;
      if (!P && a?.u) { const [w, hh] = await artDims(a.u, a.f || 1); P = await studio().fromImage(a.u, w, hh, a.f, { fps: a.fps, a: a.a, s: a.s, m: a.m, r: a.r, px: ART_SLOT[CR_SLOTS[cat][0][1]].px }); }
      const st = { cat, k, v: { ...JSON.parse(JSON.stringify(E.v)) }, P: P && studio().mix(P, P.layers.map(l => [l, P])), ai: E.ai || null };
      if (V.leeg(st, FX_BLANK[cat])) return false;
      wacht[st.ai?.job || ''] = info.over || 0;
      showOut({ vs: [{ v: st.ai?.v, job: st.ai?.job || '', st }, ...(E.aiVs || [])], i: 0, notes: [], job: '' }); return true;
    }
    // Gebruiken: in de editor zetten (als één stap in de geschiedenis), of een nieuw ontwerp beginnen
    async function gebruik(O, tpl, st, jb, nr) {
      aiLog().used(jb, nr); const ai = st ? null : { job: jb, v: nr, lvl: O.lvl || 1, prompt: O.vraag || '', name: tpl.t, d0: JSON.parse(JSON.stringify(tpl.d0 || {})) };
      if (!hier || !E) { if (ai) ai.v0 = JSON.parse(JSON.stringify(crData(cat, crFrom(cat, crTplData(cat, tpl))))); return useTpl(cat, tpl, tpl.t, ai); }
      pop.querySelectorAll('button, textarea').forEach(b => { b.disabled = true; });
      if (!st) { const k = CR_SLOTS[cat][0][0], v = crFrom(cat, crTplData(cat, tpl)); ai.v0 = JSON.parse(JSON.stringify(crData(cat, v))); st = { cat, k, v, P: crTplProj(cat, tpl)[k] || null, ai }; if (!E.name) E.name = tpl.t; }
      const me = E; E.aiVs = null; await pZet(st, O.vs[O.i].ask ? _t('AI: {0}', O.vs[O.i].ask) : _t('Ontwerp van de AI')); if (me === E) closePop();
    }
    const ctxVan = async () => (await (ctxP ||= aiCtx(cat, hier && E ? crData(cat, E.v) : null).then(c => ({ size: [ART_SLOT[CR_SLOTS[cat][0][1]].w, ART_SLOT[CR_SLOTS[cat][0][1]].h], ...(c || {}), decor: 1, lib: 2, ding: 1, set: 2, typ: 1, fig: 1, vrm: 1, glas: 1, gear: 1, kr: 1, dj2: 1, zee: 1, kerst: 1, brand: 1, vlak: 1, vorm: 2, vormen: 8, mis: 1 }))));   // (decor en lib: hoe groot de bibliotheek van deze app is; decor: deze app kent de beeldbibliotheek)   // de maten van het echte onderdeel, zodat de AI weet waar banner, naam en knoppen staan
    const startLog = () => {
      stopPoll(); job = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); prog = null; runT0 = Date.now(); runT1 = 0; outcome = outMsg = ''; aiFail = false; logSeen = new Set(); drawLog();
      pollT = setTimeout(() => poll(job), 800); tickT = setInterval(() => { if (logOpen) tickLog(); }, 1000);
    };
    const endLog = () => { showInfo(); runT1 = Date.now(); stopPoll(); if (pop.isConnected && !pop.hidden) poll(job); };   // nog één keer ophalen, zodat het logboek de laatste stap laat zien
    const run = async () => {
      const q = ta.value.trim();
      if (busy || !can() || Array.from(q).length < 2) return;
      busy = true; last = q; make.textContent = _t('Bezig met ontwerpen…'); showInfo();
if (info?.ver >= 338) await vraagjes(); kijk = null; let size0;
      const kk = maakM ? maakM.maakKijk({ h, laag: laagNaam, model: mName, why, taal: lang(), scene: () => kijkScene(size0) }, lvl) : null;
      if (kk) { kijk = kk; res.replaceChildren(kk.el); body.classList.add('werkt'); } else res.replaceChildren(h('div', { class: 'aio-wait', role: 'status' }, h('i', { 'aria-hidden': 'true' }), h('b', { text: _t('Je ontwerp wordt gemaakt') }), h('small', { text: lvl > 1 ? _t('De AI denkt goed na. Dit kan een paar minuten duren; bij "Wat gebeurt er?" zie je hoe ver hij is.') : _t('De AI denkt na. Dit duurt meestal een paar seconden.') })));
      startLog();
      try {
        aiArtLoad().catch(() => {});
        const ctx = await ctxVan(), me = job, size = ctx?.size, keus = keuzes?.get(); size0 = size;
        const r = await aiVraag({ action: 'make', category: cat, prompt: q, job, ...(lvl > 1 && info?.levels ? { level: lvl } : {}), ...(ctx ? { ctx } : {}), ...(keus ? { keuzes: keus } : {}), look: lvl === 3 });
        if (!r?.design) throw new Error(_t('Onverwacht antwoord van de server.'));
        if (r.info) info = r.info;
        let tpl = await aiPrep(cat, aiTpl(cat, r.design, size)), better = false, v0 = 1;
        if (r.look && pop.isConnected && !pop.hidden) {   // pb290 (Slimst): de AI bekijkt zijn eigen ontwerp en verbetert het één keer; lukt dat niet, dan houd je het eerste
          looking = true; drawLog(); kk?.klaar(tpl);
          try {
            const [d, urls] = await aiArt(cat, tpl), image = await aiShot(cat, d); urls.forEach(u => URL.revokeObjectURL(u));
            const r2 = image ? await aiVraag({ action: 'improve', job: me, image }) : null;
            if (r2?.design) { tpl = await aiPrep(cat, aiTpl(cat, r2.design, size)); better = true; v0 = r2.v || 1; }
          } catch {}
          looking = false;
        }
        outcome = 'ok'; setTimeout(bewaar, 1200, me, v0, { tpl });
        if (!pop.isConnected || pop.hidden) { busy = false; stopPoll(); return; }   // venster dicht: ook stoppen met de voortgang opvragen
        showOut({ job: me, lvl, vraag: q, size, left: r.changes, vs: [{ v: v0, tpl }], i: 0, notes: [r.paid ? _t('Betaald: {0}.', spaSparks(r.paid)) : _t('Dit was gratis.'), ...gaps(r, tpl).map(warn => ({ warn })),
          r.backup ? _t('Het eerste model had het druk, dus een ander model heeft dit gemaakt (met dezelfde mogelijkheden).') : '', better ? _t('De AI heeft zijn eerste versie teruggekeken en verbeterd.') : ''] });
      } catch (e) {   // pb152c: de fout ook in het venster zelf, zodat je hem niet mist
        looking = false; outcome = 'err'; outMsg = e?.message || _t('Dat lukte niet.');
        try { const g = await pbCall('/api/shop-ai', { action: 'progress', job }); if (g?.progress) prog = g.progress; } catch {}
        // lag het aan de modellen (en niet aan bijvoorbeeld te weinig Sparks)? Dan deze stand even niet, en een lagere aanbieden
        const st = prog?.steps || [], er = st.find(x => x.t === 'error');
        aiFail = st.some(x => x.t === 'try') && er?.ai !== false;
        const lower = aiFail && info?.levels ? [2, 1].filter(n => n < lvl && !paused(n)) : [];
        if (lower.length) { aiPause[lvl] = Date.now() + 120000; setTimeout(() => { if (cost.isConnected) showInfo(); }, 120500); }
        const pick = (n) => { slider.set(n); ta.value = last; run(); };
        res.replaceChildren(lower.length
          ? h('div', { class: 'cr-ai-fail', role: 'alert' }, h('b', { text: _t('{0} lukte nu niet', lvlT(lvl)) }), h('small', { text: _t('Het heeft niets gekost. Een lagere stand vraagt minder van de AI en is sneller klaar.') }),
            h('div', { class: 'cr-ai-fail-b' }, ...lower.map((n) => h('button', { class: 'ghost', type: 'button', disabled: info.balance < costOf(n), onclick: () => pick(n) },
              h('span', { text: _t('Probeer met {0}', lvlT(n)) }), h('small', { text: costOf(n) ? spaSparks(costOf(n)) : _t('gratis') })))))
          : h('p', { class: 'cr-why cr-ai-err', role: 'alert', text: outMsg }));
      }
      kijk = null; kk?.stop(); if (body.classList.contains('werkt')) { body.classList.remove('werkt'); res.scrollIntoView({ block: 'start' }); } busy = false; make.textContent = _t('Ontwerp maken'); endLog();
    };
    make.onclick = run;
    // pb336: eerst akkoord met de voorwaarden (één keer), daarna staan ze in kleine letters onderaan
    const klein = h('div', {}, aiLog().klein()), gate = h('div', { hidden: true }), body = h('div', { class: 'cr-ai-body' }, ta, vragen, lvlBox, cost, h('div', { class: 'dlg-actions' }, logBtn, make), res, logBox, klein), kop = h('p', { class: 'hint' }), acties = make.parentElement;
    const poort = () => {
      const n = aiLog().nodig(); gate.hidden = !n; body.hidden = n; klein.replaceChildren(aiLog().klein());
      if (n) gate.replaceChildren(aiLog().vraag(() => { poort(); if (ta.isConnected) ta.focus(); }, () => hier ? closePop() : openTpl(cat))); else gate.replaceChildren();
    };
    pop.replaceChildren(h('div', { class: 'panel crs-pop-box cr-ai', role: 'dialog', 'aria-label': _t('AI-ontwerper') },
      h('div', { class: 'crs-pop-h' }, hier ? null : h('button', { class: 'ghost sm', type: 'button', text: _t('← Sjablonen'), onclick: () => openTpl(cat) }), h('b', { text: _t('✦ AI-ontwerper') }),
        h('button', { class: 'ghost sm', type: 'button', text: E && !hier ? _t('Annuleren') : _t('Sluiten'), onclick: () => E ? closePop() : finish() })),
      kop, gate, body, ver));
    const nieuwT = () => { kop.textContent = _t('Beschrijf wat je wilt: kleuren, sfeer, dingen die erop moeten. De AI maakt een ontwerp met kleuren, opmaak en onderdelen, dat je daarna zelf nog kunt aanpassen.{0}', (E && !hier ? _t(' Gebruik je het, dan begin je een nieuw ontwerp; wat je nu hebt, blijft bewaard bij Concepten.') : '')); };
    // pb345: in de editor eerst kijken of er al iets staat. Zo ja: verder daarmee, zonder het vak en de vragen voor een nieuw ontwerp
    const maakVak = [ta, vragen, cost, make], klaarV = async () => {
      if (!hier) return; let ok = false;
      if (info?.ver >= 345) { body.classList.add('hier'); try { ok = await verder(); } catch (e) { console.warn('AI-ontwerper: verder', e); res.replaceChildren(h('p', { class: 'cr-why cr-ai-err', role: 'alert', text: _t('Je ontwerp kon niet worden geopend voor de AI. Sluit dit venster en probeer het opnieuw.') })); acties.hidden = lvlBox.hidden = true; return; } }
      else if (Object.keys(E.proj || {}).length || E.v[CR_SLOTS[cat][0][0]]) { hier = false; }   // de server kan dit nog niet: dan zoals het was
      if (ok) { kop.textContent = _t('De AI gaat verder met wat er in de editor staat. Vertel wat er anders moet; de rest blijft staan.'); acties.append(logBtn); res.after(lvlBox, acties); res.querySelector('textarea')?.focus({ preventScroll: true }); return; }
      body.classList.remove('hier'); maakVak.forEach(x => x.classList.remove('uit')); nieuwT(); showInfo(); ta.focus();
    };
    if (hier) { maakVak.forEach(x => x.classList.add('uit')); lvlBox.classList.add('uit'); kop.textContent = _t('Even kijken wat er al staat…'); } else nieuwT();
    drawLog();
    if (!hier) ta.focus();
    pbCall('/api/shop-ai', { action: 'info', ...(hier ? { job: E?.ai?.job || '' } : {}) }).then(async (r) => { info = r; aiLog().st(r.terms); poort(); await klaarV(); if (!body.classList.contains('hier')) vraagjes(); if (r.cfg) ver.textContent = _t('App {0} · server pb{1}', (new URL(import.meta.url).searchParams.get('v') || '?'), (r.ver || _t('ouder dan 309'))); showInfo(); })   // pb311: alleen voor moderators
      .catch(e => { const t = e?.message || _t('De AI-ontwerper is nu niet bereikbaar.'); cost.textContent = t; if (hier) kop.textContent = t; });
  }
  // het concept nu bewaren (als je iets hebt gedaan)
  async function saveNow() {
    clearTimeout(saveT);
    if (!E) return;
    if (Object.values(stus).some(a => a.dirty())) E.touched = true;
    if (stus[cur]) await syncArt(cur);
    if ((E.touched || E.did) && CR.edit === E) await draftSave(E);
  }
  function teardown() {
    if (ended) return;
    samUit(); window.removeEventListener('pointerup', samOp, true); window.removeEventListener('pointercancel', samOp, true);
    ended = true; clearTimeout(saveT); clearTimeout(hT); destroyStudios(); crcClose(); crMenuClose(); crTourEnd();
    document.removeEventListener('keydown', key, true);
    host.remove(); document.documentElement.classList.remove('stu-open');
    if (CR.close === teardown) CR.close = null;
  }
  async function finish() {
    await saveNow();
    if (sam) {   // v2.2.307: eerst het laatste versturen; lukt dat niet, dan een kopie bij je concepten
      const me = E; crToastSoft(_t('Laatste wijzigingen versturen…'));
      if (!await samUit()) { Object.assign(me, { samen: '', did: '', cloud: '' }); await draftSave(me); toast(_t('Je laatste wijzigingen konden niet worden verstuurd. Er staat een kopie bij je concepten.')); }
    }
    if (E?.touched && CR.edit === E) draftCloud(E, '', true).then(ok => { if (ok) { CR.drafts = null; paint(); } });   // pb279: ook in je account (op de achtergrond)
    CR.edit = null; CR.drafts = null; teardown(); paint();
  }
  // pb279: sneltoetsen (niet terwijl je typt)
  const key = (e) => {
    if (ended || e.defaultPrevented) return;
    if (e.key === 'Escape') {
      if (document.querySelector('.crc-pop, .crm, .crv, .crh')) return;   // eerst het open venstertje of menu (die sluiten zelf)
      if (samPop) { e.preventDefault(); samDicht(); return; }
      if (popOpen) { e.preventDefault(); E ? closePop() : finish(); return; }
      if (cur === '*' && selIds().length) { e.preventDefault(); allNone(); }
      return;
    }
    const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !/^(checkbox|radio|range|button|color)$/.test(t.type));
    if (typing || popOpen || samPop || !E || step !== 1 || document.querySelector('.crv, .crh')) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.stopPropagation(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); e.stopPropagation(); redo(); return; }
    if (e.key === '?' && !mod) { e.preventDefault(); openHelp(); return; }
    if (cur !== '*') return;   // de rest hoort bij Opmaken; in de tekenstudio gelden haar eigen toetsen
    const ids = selIds();
    if (mod && k === 'a') { e.preventDefault(); elAct('all'); return; }
    if (!ids.length) return;
    if (mod && k === 'c') { e.preventDefault(); elAct('copy'); return; }
    if (mod && k === 'v') { e.preventDefault(); elAct('paste'); return; }
    if (mod) return;
    if (e.key === 'Delete' || e.key === 'Backspace' || k === 'h') { e.preventDefault(); elAct('hide'); return; }
    if (k === 'l') { e.preventDefault(); elAct('lock'); return; }
    if (e.key === ']') { e.preventDefault(); elAct('front'); return; }
    if (e.key === '[') { e.preventDefault(); elAct('back'); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) {
      e.preventDefault();
      const m = movable(ids); if (!m.length) return;
      const n = e.shiftKey ? 10 : 1;
      for (const id of m) { const s = E.v.el?.[id] || {}; allSet(id, 'x', clampXY((s.x || 0) + d[0] * n) || undefined); allSet(id, 'y', clampXY((s.y || 0) + d[1] * n) || undefined); }
      hNote(m.length > 1 ? _t('{0} onderdelen verplaatst', m.length) : (EL_DEF[E.cat].find(x => x[0] === m[0]) || [, ''])[1] + ' verplaatst');
      allSoon(); clearTimeout(arT); arT = setTimeout(() => refreshPanel('onderdeel'), 500);
    }
  };
  let arT = 0;
  document.addEventListener('keydown', key, true);
  CR.close = teardown;
  document.body.append(host); document.documentElement.classList.add('stu-open');
  if (E0) start(E0); else { drawTop(); openPop(); }
}

  return { crStudio };
}
