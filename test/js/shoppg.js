import { _t } from './i18n.js?v=1.0.132';
/* =====  Sparks -> Shop (v2.2.282)  =====
   Rustig: geen kaders om de items, het item zelf moet opvallen. Bovenaan het item van de dag (voor iedereen hetzelfde, elke dag een ander), daaronder per soort een rij die je
   opzij schuift. "Alle ..." opent die soort op een eigen pagina; de verlanglijst is er ook een. Wat je al hebt staat achteraan.
   De verlanglijst staat op de server (POST /api/shop-wish, pb333). Kent de server die nog niet, dan blijft hij op dit apparaat en gaat hij later vanzelf mee.
   Kopen, sets en streak-herstellers staan in app.js; deze module tekent alleen de pagina en de bon. */

const HART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.4 2.8 12 2.8 8.6A4.9 4.9 0 0 1 12 6.4a4.9 4.9 0 0 1 9.2 2.2c0 3.4-2.2 6.8-9.2 11.9Z"/></svg>';
const PIJL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const RIJ = 12;   // zoveel items in een rij; de rest staat achter "Alle"
const GROOT = new Set(['profile_border', 'music_skin', 'game_skin', 'sparks_badge']);   // hiervan is het grote voorbeeld in een rij duidelijker

// een vast getal per dag en item: zo ziet iedereen dezelfde keuze, ook als er items bij komen
const lot = (s) => { let n = 2166136261; for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619); n ^= n >>> 15; n = Math.imul(n, 2246822519); return (n ^ n >>> 13) >>> 0; };
export function vanDeDag(items, dag) {
  const top = (d, niet) => items.filter(x => x.id !== niet).sort((a, b) => lot(d + a.id) - lot(d + b.id) || (a.id < b.id ? -1 : 1))[0] || null;
  if (items.length < 2) return items[0] || null;
  return top(dag, top(dag - 1)?.id);
}

export function createShop(D) {
  const { h, I, S, SHOP, SRH, SHOP_CATS, nlNum, spaPb, spaSparks, pbCall, toast, shopArt, shopCat, shopPay, shopOwned, shopLoad, srhLoad, srhFlits, srhAsk, rarName, rarRank, shT, openItem, openSet, openDialog, closeDialog, shopAct } = D;
  const V = { cat: '', sort: 'std', dag: '', dagIt: '' };

  /* ---------- verlanglijst ---------- */
  const W = { uid: '', ids: [], lokaal: false, at: 0 };
  const sleutel = () => 'infinitum-wens:' + W.uid;
  const bewaard = () => { try { const l = JSON.parse(localStorage.getItem(sleutel()) || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string').slice(0, 60) : []; } catch { return []; } };
  const bewaar = () => { try { W.lokaal && W.ids.length ? localStorage.setItem(sleutel(), JSON.stringify(W.ids)) : localStorage.removeItem(sleutel()); } catch { /* geen opslag */ } };
  const zelfde = () => W.uid && W.uid === S.me?.uid;
  async function wensLaad() {
    if (!S.me || !spaPb()) return;
    if (!zelfde()) { Object.assign(W, { uid: S.me.uid, lokaal: false, at: 0 }); W.ids = bewaard(); }
    if (Date.now() - W.at < 60000) return;
    W.at = Date.now(); const uid = W.uid;
    try {
      const mee = bewaard(), r = await pbCall('/api/shop-wish', mee.length ? { action: 'add', items: mee } : { action: 'list' });
      if (uid !== W.uid) return; W.ids = r.items; W.lokaal = false; bewaar();
    } catch (e) { if (uid !== W.uid) return; if (e?.status === 404) W.lokaal = true; else W.at = 0; }
    teken();
  }
  const wens = (id) => W.ids.includes(id);
  const wensen = () => W.ids.map(id => SHOP.data?.items.find(x => x.id === id)).filter(x => x && !shopOwned(x.id));
  async function wensZet(id, aan) {
    if (!zelfde()) return;
    const uid = W.uid, voor = W.ids; W.ids = aan ? [id, ...voor.filter(x => x !== id)] : voor.filter(x => x !== id); harten();
    if (W.lokaal) { bewaar(); return; }
    try { const r = await pbCall('/api/shop-wish', aan ? { action: 'add', items: [id] } : { action: 'del', item: id }); if (uid === W.uid && bezig < 2) W.ids = r.items; }
    catch (e) { if (uid !== W.uid) return; if (e?.status === 404) { W.lokaal = true; bewaar(); } else { W.ids = aan ? W.ids.filter(x => x !== id) : [id, ...W.ids.filter(x => x !== id)]; toast(e?.message || _t('Dat lukte niet.')); } }
    harten();
  }
  let bezig = 0;
  const hart = (it, cls) => { const b = h('button', { class: 'wk-hart' + (cls ? ' ' + cls : ''), type: 'button', html: HART, 'data-wens': it.id });
    b.onclick = async (e) => { e.stopPropagation(); const aan = !wens(it.id); bezig++; b.classList.toggle('plop', aan); try { await wensZet(it.id, aan); } finally { bezig--; } };
    hartZet(b); return b; };
  const hartZet = (b) => { const aan = wens(b.dataset.wens), t = aan ? _t('Van je verlanglijst halen') : _t('Op je verlanglijst zetten'); b.setAttribute('aria-pressed', String(aan)); b.title = t; b.setAttribute('aria-label', t); };
  function harten() { document.querySelectorAll('.wk-hart').forEach(hartZet); const n = box?.querySelector('.wk-wens b'); if (n) n.textContent = wensen().length || ''; }

  /* ---------- bouwstenen ---------- */
  const prijs = (it) => h('span', { class: 'wk-pr' }, it.off ? h('s', { text: nlNum(it.price) }) : null, shopPay(it) === 0 ? h('b', { text: _t('Gratis') }) : h('b', { text: nlNum(shopPay(it)) }), shopPay(it) === 0 ? null : h('i', { text: '✦', 'aria-label': _t('Sparks') }));
  const soort = (it) => [rarName(it.rarity), it.tier && it.tier !== 'free' ? { plus: 'Plus', prime: 'Prime' }[it.tier] : ''].filter(Boolean).join(' · ');
  const maker = (it) => it.creator ? _t('door {0}', [it.creator === S.me?.uid ? _t('jou') : it.creatorName || _t('een gebruiker'), ...(it.withNames || [])].join(' & ')) : '';
  const art = (it) => h('div', { class: 'wk-a wk-' + it.category, 'aria-hidden': 'true', inert: true }, shopArt(it, GROOT.has(it.category)));
  function tegel(it, extra) {
    const own = shopOwned(it.id), door = maker(it);
    return h('div', { class: 'wk-t wk-k-' + it.category + ' rar-' + it.rarity + (own ? ' eigen' : '') }, art(it),
      h('div', { class: 'wk-o' }, h('button', { class: 'wk-n', type: 'button', text: shT(it), onclick: () => openItem(it) }), h('small', { class: 'wk-r', text: soort(it) }), door ? h('small', { class: 'wk-door', text: door }) : null),
      own ? null : hart(it), own ? h('span', { class: 'wk-own', html: I.check }, _t('In bezit')) : prijs(it), extra || null);
  }
  function setTegel(st) {
    const l = st.items.map(id => SHOP.data.items.find(x => x.id === id)).filter(Boolean), klaar = !st.todo;
    return h('div', { class: 'wk-t wk-set' + (klaar ? ' eigen' : '') }, h('div', { class: 'wk-a n' + Math.min(3, l.length), 'aria-hidden': 'true', inert: true }, ...l.slice(0, 3).map(art)),
      h('div', { class: 'wk-o' }, h('button', { class: 'wk-n', type: 'button', text: st.name, onclick: () => openSet(st) }), h('small', { class: 'wk-door', text: _t('{0} items samen', l.length) + (st.creator ? ' · ' + maker(st) : '') })),
      klaar ? h('span', { class: 'wk-own', html: I.check }, _t('In bezit')) : h('span', { class: 'wk-pr' }, st.full !== st.pay ? h('s', { text: nlNum(st.full) }) : null, h('b', { text: nlNum(st.pay) }), h('i', { text: '✦', 'aria-label': _t('Sparks') })));
  }
  const achteraan = (l) => [...l].sort((a, b) => !!shopOwned(a.id) - !!shopOwned(b.id));
  function rij(id, titel, n, kids) {
    const r = h('div', { class: 'wk-rij', 'data-rij': id }, ...kids), kort = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ga = (d) => r.scrollBy({ left: d * r.clientWidth * .8, behavior: kort ? 'auto' : 'smooth' });
    const [a, b] = [-1, 1].map(d => h('button', { type: 'button', 'aria-label': d < 0 ? _t('Terug in de rij') : _t('Verder in de rij'), html: PIJL, onclick: () => ga(d) })), pl = h('span', { class: 'wk-pijl' }, a, b);
    const kijk = () => { pl.hidden = r.scrollWidth <= r.clientWidth + 4; a.disabled = r.scrollLeft < 4; b.disabled = r.scrollLeft > r.scrollWidth - r.clientWidth - 4; };
    r.addEventListener('scroll', kijk, { passive: true }); new ResizeObserver(kijk).observe(r);
    return h('section', { class: 'wk-s', id: 'wk-' + id }, h('header', {}, h('h3', { text: titel }), n ? h('button', { class: 'wk-alles', type: 'button', text: _t('Alle {0}', n), 'aria-label': _t('Alle {0}', n) + ' ' + titel, onclick: () => open(id) }) : null, pl), r);
  }

  /* ---------- de pagina's ---------- */
  let box = null, laatst = '';
  const pane = () => box?.closest('.pane');
  function open(cat) { V.cat = cat; V.sort = 'std'; laatst = ''; teken(); const p = pane(); if (p) p.scrollTop = 0; box.querySelector('.wk-terug')?.focus({ preventScroll: true }); }
  function kop() {
    const d = SHOP.data, sub = !!V.cat, titel = V.cat === 'wens' ? _t('Verlanglijst') : sub ? shopCat(V.cat).t : _t('Shop');
    return h('div', { class: 'wk-kop' }, sub ? h('button', { class: 'wk-terug', type: 'button', onclick: () => open('') }, h('span', { html: PIJL }), _t('Shop')) : h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') }),
      h('h2', { text: titel }), h('span', { class: 'wk-saldo' }, _t('Je hebt '), h('b', { text: nlNum(d?.balance || 0) }), ' Sparks'),
      V.cat === 'wens' ? null : h('button', { class: 'wk-wens', type: 'button', onclick: () => open('wens') }, h('span', { html: HART }), _t('Verlanglijst'), ' ', h('b', { text: wensen().length || '' })));
  }
  function dagItem() {
    const d = SHOP.data, nu = new Date(), dag = Math.floor(Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate()) / 864e5), it = vanDeDag(d.items, dag); if (!it) return null;
    const own = shopOwned(it.id), oms = shT(it, 'description');
    return h('div', { class: 'wk-dag rar-' + it.rarity }, h('div', { class: 'wk-dt' }, h('p', { class: 'wk-lab', text: _t('Item van de dag') }), h('h3', { text: shT(it) }), oms ? h('p', { class: 'wk-oms', text: oms }) : null,
      h('p', { class: 'wk-r', text: [shopCat(it.category).t, soort(it), maker(it)].filter(Boolean).join(' · ') }),
      h('div', { class: 'wk-dk' }, h('button', { class: 'wk-koop', type: 'button', text: _t('Bekijken'), onclick: () => openItem(it) }), own ? h('span', { class: 'wk-own', html: I.check }, _t('In bezit')) : prijs(it), own ? null : hart(it))),
    h('div', { class: 'wk-da wk-a wk-' + it.category, onclick: () => openItem(it) }, h('div', { inert: true, 'aria-hidden': 'true' }, shopArt(it, true))));
  }
  function hersteller() {
    const d = SRH.d; if (!d) return null;
    const heb = d.prime ? _t('Je hebt er nu {0}: {1} gratis met Prime en {2} gekocht.', d.left, d.free, d.bought) : _t('Je hebt er nu {0}.', d.left);
    return h('section', { class: 'wk-her', id: 'shopRestorers' }, h('img', { src: 'assets/streakr-flame.svg', alt: '' }),
      h('div', {}, h('b', { text: _t('Streak-hersteller') }), h('small', { text: _t('Haalt een streak terug die korter dan 3 dagen voorbij is.') + ' ' + heb }), d.why ? h('small', { class: 'wk-why', text: d.why }) : null),
      h('span', { class: 'wk-pr' }, h('b', { text: nlNum(d.price) }), h('i', { text: '✦', 'aria-label': _t('Sparks') })), h('button', { class: 'wk-koop', type: 'button', text: _t('Kopen'), 'aria-label': _t('Streak-hersteller kopen?'), disabled: SRH.busy, onclick: srhAsk }));
  }
  function thuis() {
    const d = SHOP.data; if (!d.items.length) return [h('p', { class: 'hint', text: _t('De shop is nog leeg. Binnenkort komen hier de eerste items.') }), hersteller()];
    const per = SHOP_CATS.map(c => [c, d.items.filter(x => x.category === c.id)]).filter(x => x[1].length), sets = Array.isArray(d.sets) ? d.sets : [];
    const spring = (id) => { box.querySelector('#wk-' + id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    return [dagItem(), h('nav', { class: 'wk-nav', 'aria-label': _t('Categorie') }, ...per.map(([c]) => h('button', { type: 'button', text: c.t, onclick: () => spring(c.id) })), sets.length ? h('button', { type: 'button', text: _t('Sets'), onclick: () => spring('sets') }) : null),
      ...per.map(([c, l]) => rij(c.id, c.t, l.length, [...achteraan(l).slice(0, RIJ).map(x => tegel(x)), l.length > RIJ ? h('button', { class: 'wk-meer', type: 'button', text: _t('Alle {0} bekijken', l.length), onclick: () => open(c.id) }) : null].filter(Boolean))),
      sets.length ? rij('sets', _t('Sets'), 0, [...sets].sort((a, b) => !a.todo - !b.todo).map(setTegel)) : null, hersteller()];
  }
  const SORT = () => [['std', _t('Standaard')], ['laag', _t('Goedkoopste eerst')], ['hoog', _t('Duurste eerst')], ['rar', _t('Zeldzaamste eerst')]];
  function gesorteerd(l) {
    const f = { laag: (a, b) => shopPay(a) - shopPay(b), hoog: (a, b) => shopPay(b) - shopPay(a), rar: (a, b) => rarRank(b.rarity) - rarRank(a.rarity) }[V.sort];
    return achteraan(f ? [...l].sort(f) : l);
  }
  function alles() {
    const l = SHOP.data.items.filter(x => x.category === V.cat), s = h('select', { class: 'inp', 'aria-label': _t('Sorteren') }, ...SORT().map(([v, t]) => h('option', { value: v, text: t }))); s.value = V.sort;
    s.onchange = () => { V.sort = s.value; laatst = ''; teken(); box.querySelector('select')?.focus({ preventScroll: true }); };
    return [h('div', { class: 'wk-balk' }, h('span', { text: l.length === 1 ? _t('1 item') : _t('{0} items', l.length) }), s), l.length ? h('div', { class: 'wk-veld soort wk-k-' + V.cat }, ...gesorteerd(l).map(x => tegel(x))) : h('p', { class: 'hint', text: _t('In deze categorie zijn nog geen items. Kom later nog eens kijken.') })];
  }
  function lijst() {
    const l = wensen(), bal = SHOP.data.balance || 0;
    if (!l.length) return [h('div', { class: 'wk-leeg' }, h('span', { html: HART }), h('p', { text: _t('Je verlanglijst is leeg.') }), h('p', { class: 'hint', text: _t('Tik op het hartje bij een item om het hier te bewaren.') }), h('button', { class: 'wk-koop', type: 'button', text: _t('Naar de shop'), onclick: () => open('') }))];
    return [h('div', { class: 'wk-veld' }, ...l.map(x => { const kort = shopPay(x) - bal; return tegel(x, h('small', { class: 'wk-mis' + (kort > 0 ? '' : ' ok'), text: kort > 0 ? _t('Nog {0} nodig', spaSparks(kort)) : _t('Je hebt genoeg Sparks') })); }))];
  }
  // alleen opnieuw tekenen als er echt iets veranderde; de rijen blijven staan waar je ze liet
  function teken() {
    if (!box) return;
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: _t('De shop werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.') }));
    const d = SHOP.data; if (!d) return box.replaceChildren(kop(), h('p', { class: 'hint', text: SHOP.err || _t('Shop laden…') }));
    if (V.cat && V.cat !== 'wens' && !SHOP_CATS.some(c => c.id === V.cat)) V.cat = '';
    const nu = JSON.stringify([V.cat, V.sort, d.items, d.owned.map(x => x.id), d.sets, d.balance, SRH.d, SRH.busy, V.cat === 'wens' ? W.ids : 0, new Date().toDateString(), document.documentElement.lang, S.profile?.tier]);
    if (nu === laatst && box.childElementCount) { harten(); return; }
    laatst = nu; const plek = {}, p = pane(), top = p?.scrollTop || 0; box.querySelectorAll('[data-rij]').forEach(r => { plek[r.dataset.rij] = r.scrollLeft; });
    box.replaceChildren(...[kop(), ...(V.cat === 'wens' ? lijst() : V.cat ? alles() : thuis())].filter(Boolean));
    box.querySelectorAll('[data-rij]').forEach(r => { if (plek[r.dataset.rij]) r.scrollLeft = plek[r.dataset.rij]; }); if (p && top) p.scrollTop = top;
    if (SRH.focus) srhFlits();
  }

  /* ---------- de bon na het kopen ---------- */
  function bon({ regels, betaald, saldo, item }) {
    const rg = ([t, p]) => h('div', {}, h('span', { text: t }), h('span', { text: nlNum(p) })), aan = item ? h('button', { class: 'glow', type: 'button', text: _t('Meteen uitrusten') }) : null;
    if (aan) aan.onclick = async () => { aan.disabled = true; const r = await shopAct('equip', item.id); if (r) { closeDialog(); toast(_t('{0} uitgerust.', shT(item))); } else aan.disabled = false; };
    const som = regels.reduce((s, r) => s + r[1], 0);
    openDialog(h('div', { class: 'wk-bonv' }, h('div', { class: 'wk-bon' }, h('h3', { text: _t('Gekocht') }), h('small', { text: 'Infinitum Shop · ' + new Date().toLocaleString(document.documentElement.lang || 'nl', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }), h('hr'), ...regels.map(rg),
      som > betaald ? h('div', {}, h('span', { text: _t('Korting') }), h('span', { text: '−' + nlNum(som - betaald) })) : null, h('hr'), h('div', { class: 'tot' }, h('span', { text: _t('Betaald') }), h('span', { text: spaSparks(betaald) })), h('div', {}, h('span', { text: _t('Nieuw saldo') }), h('span', { text: spaSparks(saldo) })))),
    h('div', { class: 'dlg-actions' }, h('button', { class: aan ? 'ghost' : 'glow', type: 'button', text: _t('Klaar'), onclick: closeDialog }), aan));
  }

  function build() {
    const houd = SHOP.houd; SHOP.houd = null; if (!houd || SRH.focus) { V.cat = ''; V.sort = 'std'; }
    box = h('div', { class: 'wk' }); laatst = ''; SHOP.paints.add(teken); teken();
    if (houd) requestAnimationFrame(() => { const p = pane(); if (p) p.scrollTop = houd.top; });
    shopLoad(); srhLoad(); wensLaad(); return box;
  }
  return { build, bon, hart, gekocht: (ids) => ids.forEach(id => { if (wens(id)) wensZet(id, false); }), plek: () => ({ top: pane()?.scrollTop || 0 }) };
}
