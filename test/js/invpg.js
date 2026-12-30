import { _t } from './i18n.js?v=1.0.112';
/* =====  Sparks -> Inventory (v2.2.284)  =====
   Bovenaan je eigen profielkaart met alles wat je aan hebt. Twee weergaven, met een knop om te wisselen (onthouden op dit apparaat):
   'lijst' (standaard): per soort een rij, een tik doet iets aan of uit; 'draai': per soort een band waar je doorheen draait, wat in het midden staat heb je aan.
   Wat je kiest zie je meteen; opslaan gaat daarna (WIL: per soort wat het moet worden, '' = niets). Eén item per soort.
   Favorieten en outfits komen van POST /api/inventory (pb335); op een oudere server staan ze er niet. */

const STIJL = 'infinitum-inv-stijl';
const STER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8Z"/></svg>', PIJL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const IC = { draai: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8l-3.5 4L6 16M18 8l3.5 4-3.5 4M9.5 6h5v12h-5Z"/></svg>', lijst: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h6v6H4ZM14 5h6v6h-6ZM4 15h6v5H4ZM14 15h6v5h-6Z"/></svg>' };
const GROOT = new Set(['profile_border', 'music_skin', 'game_skin', 'sparks_badge']);

export function createInventory(D) {
  const { h, I, S, SHOP, SHOP_CATS, PROF, nlNum, spaPb, pbCall, toast, shopArt, shopLoad, shopSet, shopPaint, shopAct, rarName, rarRank, shT, dayLabel, openDialog, closeDialog, pfNodes, pfShort, pfVast, ptOf, applyProfileTheme, sbClean, sbStyle, naarShop } = D;
  const V = { stijl: 'lijst' }, X = { uid: '', d: null, kan: true, at: 0 };
  try { if (localStorage.getItem(STIJL) === 'draai') V.stijl = 'draai'; } catch { /* geen opslag */ }
  let box = null, bouw = '', kleed = '', orde = {}, WIL = {}, timer = 0, bezig = false;

  /* ---------- wat je aan hebt ---------- */
  const eigen = () => SHOP.data?.owned || [];
  const van = (cat) => eigen().filter(x => x.category === cat);
  const aanId = (cat) => cat in WIL ? WIL[cat] : van(cat).find(x => x.equipped)?.id || '';
  const aanNu = () => SHOP_CATS.map(c => aanId(c.id)).filter(Boolean);
  const item = (id) => eigen().find(x => x.id === id);
  const fav = (id) => !!X.d?.favs.includes(id);
  function kies(cat, id, wacht = 0) { WIL[cat] = id; bij(); clearTimeout(timer); timer = setTimeout(sla, wacht); }
  async function sla() {
    if (bezig) return; bezig = true; const uid = S.me?.uid;
    try {
      for (let cat; (cat = Object.keys(WIL)[0]) !== undefined && uid === S.me?.uid;) {
        if (SHOP.busy) { await new Promise(r => setTimeout(r, 150)); continue; }
        const id = WIL[cat], nu = van(cat).find(x => x.equipped)?.id || '';
        if (id !== nu && !await shopAct(id ? 'equip' : 'unequip', id || nu)) { WIL = {}; break; }   // mislukt (de melding staat er al): terug naar hoe het echt is
        if (WIL[cat] === id) delete WIL[cat];
      }
    } finally { bezig = false; if (uid !== S.me?.uid) WIL = {}; bij(); }
  }
  // een hele combinatie in één keer: precies deze items, de rest gaat af
  async function draag(ids) {
    clearTimeout(timer); for (const c of SHOP_CATS) if (van(c.id).length) WIL[c.id] = ids.find(id => item(id)?.category === c.id) || '';
    bij(); if (!X.d || SHOP.busy || bezig) return sla();
    bezig = SHOP.busy = true; const stuur = JSON.stringify(WIL);
    try { const r = await pbCall('/api/inventory', { action: 'wear', items: ids }); shopSet(r.shop); zet(r); if (JSON.stringify(WIL) === stuur) WIL = {}; }
    catch (e) { WIL = {}; toast(e?.message || _t('Dat lukte niet.')); }
    bezig = SHOP.busy = false; shopPaint(); if (Object.keys(WIL).length) sla();
  }
  function verras() {   // je kleurenschema blijft staan: dat verandert de hele app
    const ids = []; for (const c of SHOP_CATS) { const l = van(c.id), nu = aanId(c.id); if (c.id === 'site_theme') { if (nu) ids.push(nu); continue; } const k = l.length > 1 ? l.filter(x => x.id !== nu) : l; if (k.length) ids.push(k[Math.floor(Math.random() * k.length)].id); }
    draag(ids);
  }

  /* ---------- favorieten en outfits ---------- */
  const zet = (r) => { X.d = { favs: r.favs || [], outfits: r.outfits || [] }; };
  async function laadExtra() {
    if (!S.me || !spaPb()) return;
    if (X.uid !== S.me.uid) Object.assign(X, { uid: S.me.uid, d: null, at: 0 });
    if (Date.now() - X.at < 60000) return; X.at = Date.now(); const uid = X.uid;
    try { const r = await pbCall('/api/inventory', { action: 'get' }); if (uid !== X.uid) return; const eerst = !X.d; zet(r); if (eerst) orde = {}; } catch (e) { if (uid === X.uid && e?.status !== 404) X.at = 0; return; }
    teken();
  }
  async function extra(body) { try { zet(await pbCall('/api/inventory', body)); teken(); return true; } catch (e) { toast(e?.message || _t('Dat lukte niet.')); teken(); return false; } }
  const ster = (it) => { const b = h('button', { class: 'wk-hart iv-ster', type: 'button', html: STER, 'data-ster': it.id });
    b.onclick = (e) => { e.stopPropagation(); const id = b.dataset.ster, on = !fav(id); if (!X.d || !id) return; X.d.favs = on ? [id, ...X.d.favs] : X.d.favs.filter(x => x !== id); b.classList.toggle('plop', on); bij(); extra({ action: 'fav', item: id, on }); };
    return b; };
  const zelfde = (o) => { const a = aanNu(); return a.length === o.items.length && a.every(x => o.items.includes(x)); };
  function bewaar() {
    const n = h('input', { class: 'inp', type: 'text', maxlength: '24', 'aria-label': _t('Naam van je outfit'), value: _t('Outfit {0}', X.d.outfits.length + 1) }), ok = h('button', { class: 'glow', type: 'button', text: _t('Opslaan') });
    ok.onclick = async () => { ok.disabled = true; while (bezig) await new Promise(r => setTimeout(r, 100)); if (await extra({ action: 'save', name: n.value })) { closeDialog(); toast(_t('Outfit bewaard.')); } else ok.disabled = false; };
    n.onkeydown = (e) => { if (e.key === 'Enter' && !ok.disabled) { e.preventDefault(); ok.click(); } };
    openDialog(h('h3', { text: _t('Outfit bewaren') }), h('p', { class: 'sub', text: _t('Alles wat je nu aan hebt, bewaar je onder één naam. Daarna doe je het met één tik weer aan.') }), n, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }), ok));
    n.focus(); n.select();
  }
  function bewerk() {
    const lijst = h('div', { class: 'iv-bew' }, ...X.d.outfits.map(o => { const r = h('div', { 'data-id': o.id }, h('input', { class: 'inp', type: 'text', maxlength: '24', value: o.name, 'aria-label': _t('Naam van je outfit') }), h('button', { class: 'ghost', type: 'button', text: _t('Verwijderen'), onclick: () => { r.remove(); } })); return r; }));
    const ok = h('button', { class: 'glow', type: 'button', text: _t('Opslaan') });
    ok.onclick = async () => { ok.disabled = true; if (await extra({ action: 'edit', outfits: [...lijst.children].map(r => ({ id: r.dataset.id, name: r.querySelector('input').value })) })) closeDialog(); else ok.disabled = false; };
    openDialog(h('h3', { text: _t('Outfits bewerken') }), h('p', { class: 'sub', text: _t('Je items zelf blijven altijd in je inventory.') }), lijst, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }), ok));
  }
  function outfits() {
    const l = X.d.outfits;
    return [h('span', { text: _t('Outfits') }), ...l.map(o => h('button', { type: 'button', 'aria-pressed': String(zelfde(o)), text: o.name, onclick: () => draag(o.items) })),
      aanNu().length && !l.some(zelfde) && l.length < 12 ? h('button', { class: 'iv-klein', type: 'button', text: _t('+ Bewaar wat ik aan heb'), onclick: bewaar }) : null, l.length ? h('button', { class: 'iv-klein iv-bk', type: 'button', text: _t('Bewerken'), onclick: bewerk }) : null].filter(Boolean);
  }

  /* ---------- je profielkaart ---------- */
  function profiel() {
    const me = S.me.uid, had = Object.prototype.hasOwnProperty.call(PROF, me), oud = PROF[me], cos = {}, op = (c) => item(aanId(c)); let din, pt = null;
    for (const c of SHOP_CATS) { const it = op(c.id); if (it) cos[c.id] = { data: it.data }; }
    const d = { ...(oud || S.profile || {}), cosmetics: cos }; d.username ||= S.profile?.username || '';
    if (cos.music_skin && !d.activity?.t) d.activity = { k: 'music', t: _t('Titel van het nummer'), a: _t('Artiest'), at: Date.now() - 84000, d: 221000, p: 0, pl: true };
    PROF[me] = d;   // even je profiel met wat je aan hebt; alles gebeurt in één keer, dus verder ziet niemand het
    try { din = h('div', { class: 'dlg-in' }, ...pfNodes(me, d, { mine: true, demo: !cos.game_skin, game: !!cos.game_skin }).filter(Boolean)); pt = ptOf(d); } finally { if (had) PROF[me] = oud; else delete PROF[me]; }
    din.querySelectorAll('.dlg-actions, .pf-tools, .pf-hint, .pf-edit').forEach(n => n.remove());
    din.querySelector('.sb-badge')?.remove(); const b = cos.sparks_badge && sbClean(cos.sparks_badge.data);
    if (b) { const el = h('span', { class: 'badge sb-badge' }, h('span', { class: 'bd-ic', text: '✦' }), h('b', { text: _t('Sparks') }), h('small', { text: nlNum(SHOP.data?.balance || 0) })), ch = din.querySelector('.pf-badges .chips'); sbStyle(el, b); if (ch) ch.append(el); else din.append(h('div', { class: 'pf-sec pf-badges' }, h('h4', { text: _t('Badges') }), h('div', { class: 'chips' }, el))); }
    const onder = ['chat_bubble', 'sidebar_anim'].map(op).filter(Boolean).map(art);
    const el = h('div', { class: 'iv-pf', inert: true, 'aria-hidden': 'true' }, h('dialog', { class: 'wide iv-dlg' }, din), onder.length ? h('div', { class: 'iv-onder' }, ...onder) : null);   // bewust zonder open: het is geen venster
    if (pt) applyProfileTheme(din, pt);
    requestAnimationFrame(() => { if (din.isConnected && !pfVast(pt)) { pfShort(din, d); if (pt) applyProfileTheme(din, pt); } });
    return el;
  }

  /* ---------- items ---------- */
  const art = (it) => h('div', { class: 'wk-a wk-' + it.category, 'aria-hidden': 'true', inert: true }, shopArt(it, GROOT.has(it.category)));
  const maker = (it) => it.creator ? _t('door {0}', [it.creator === S.me?.uid ? _t('jou') : it.creatorName || _t('een gebruiker'), ...(it.withNames || [])].join(' & ')) : '';
  const teltekst = (cat) => { const l = van(cat), n = new Set([...l, ...SHOP.data.items.filter(x => x.category === cat)].map(x => x.id)).size; return _t('{0} van {1}', l.length, n); };
  // vaste volgorde zolang de pagina open is: aan, favorieten, dan zeldzaam; zo springt er niets weg onder je vinger
  function rijtje(cat) {
    const l = van(cat), o = orde[cat] ||= [...l].sort((a, b) => (b.id === aanId(cat)) - (a.id === aanId(cat)) || fav(b.id) - fav(a.id) || rarRank(b.rarity) - rarRank(a.rarity) || (b.boughtAt || 0) - (a.boughtAt || 0)).map(x => x.id);
    for (const x of l) if (!o.includes(x.id)) o.unshift(x.id);
    return o.map(id => l.find(x => x.id === id)).filter(Boolean);
  }
  function tegel(it) {
    const door = maker(it);
    return h('div', { class: 'wk-t wk-k-' + it.category + ' rar-' + it.rarity, 'data-it': it.id }, art(it),
      h('div', { class: 'wk-o' }, h('button', { class: 'wk-n', type: 'button', text: shT(it), title: it.boughtAt ? _t('Gekocht {0}', dayLabel(new Date(it.boughtAt)).toLowerCase()) : null, onclick: () => kies(it.category, aanId(it.category) === it.id ? '' : it.id) }), h('small', { class: 'wk-r', text: rarName(it.rarity) }), door ? h('small', { class: 'wk-door', text: door }) : null),
      X.d ? ster(it) : null, h('span', { class: 'iv-aan', html: I.check }, _t('Aan')));
  }
  function sectie(c) {
    const r = h('div', { class: 'wk-rij', 'data-rij': c.id }, ...rijtje(c.id).map(tegel)), rust = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const [a, b] = [-1, 1].map(d => h('button', { type: 'button', 'aria-label': d < 0 ? _t('Terug in de rij') : _t('Verder in de rij'), html: PIJL, onclick: () => r.scrollBy({ left: d * r.clientWidth * .8, behavior: rust ? 'auto' : 'smooth' }) })), pl = h('span', { class: 'wk-pijl' }, a, b);
    const kijk = () => { pl.hidden = r.scrollWidth <= r.clientWidth + 4; a.disabled = r.scrollLeft < 4; b.disabled = r.scrollLeft > r.scrollWidth - r.clientWidth - 4; }; r.addEventListener('scroll', kijk, { passive: true }); new ResizeObserver(kijk).observe(r);
    return h('section', { class: 'wk-s', id: 'iv-' + c.id }, h('header', {}, h('h3', { text: c.t }), h('span', { class: 'iv-tel', text: teltekst(c.id) }), pl), r);
  }
  function band(c, i) {
    const l = [null, ...rijtje(c.id)], ga = (k, w = 450) => kies(c.id, l[(k + l.length) % l.length]?.id || '', w), k = () => Math.max(0, l.findIndex(x => x && x.id === aanId(c.id)));
    const cel = (it, j) => h('div', { class: 'iv-cel' + (it ? '' : ' niets'), onclick: () => ga(j) }, it ? art(it) : h('span', { text: _t('Niets') })), raam = h('div', { class: 'iv-raam' }, h('div', { class: 'iv-band', style: `--w:${i * 60}ms` }, ...l.map(cel)));
    let x0 = null, y0 = 0; raam.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    raam.addEventListener('touchend', e => { if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0; x0 = null; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(t.clientY - y0) * 1.4) { e.preventDefault(); ga(k() + (dx < 0 ? 1 : -1)); } });
    const pijl = (d) => h('button', { class: 'iv-p' + (d < 0 ? ' l' : ''), type: 'button', 'aria-label': (d < 0 ? _t('Vorige') : _t('Volgende')) + ': ' + c.t, html: PIJL, onclick: () => ga(k() + d) });
    const el = h('div', { class: 'iv-rol iv-r-' + c.id, 'data-rol': c.id }, h('div', { class: 'iv-rk' }, h('small', { text: c.t }), h('b', { 'aria-live': 'polite' }), h('small', { text: teltekst(c.id) }), X.d ? ster({ id: '' }) : null), pijl(-1), raam, pijl(1)); el.zet = () => {
      const n = k(), it = l[n]; el.querySelector('.iv-band').style.setProperty('--k', n); [...el.querySelectorAll('.iv-cel')].forEach((e, j) => e.classList.toggle('mid', j === n));
      const b = el.querySelector('.iv-rk b'); b.textContent = it ? shT(it) : _t('Niets'); b.className = it ? '' : 'niets'; const s = el.querySelector('.iv-ster'); if (s) { s.dataset.ster = it?.id || ''; s.hidden = !it; } }; return el;
  }

  /* ---------- de pagina ---------- */
  function wissel() {
    const naar = V.stijl === 'lijst' ? 'draai' : 'lijst', t = naar === 'draai' ? _t('Draaien') : _t('Alles naast elkaar');
    return h('button', { class: 'iv-wissel', type: 'button', title: t, 'aria-label': t, onclick: () => { V.stijl = naar; try { localStorage.setItem(STIJL, naar); } catch { /* geen opslag */ } orde = {}; teken(); box.querySelector('.iv-wissel')?.focus({ preventScroll: true }); } }, h('span', { html: IC[naar] }), h('span', { class: 'iv-wt', text: t }));
  }
  function teken() {
    if (!box) return;
    const d = SHOP.data, n = eigen().length, terug = h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') });
    const kop = () => h('div', { class: 'wk-kop' }, terug, h('h2', { text: _t('Inventory') }), d ? h('span', { class: 'wk-saldo' }, h('b', { text: nlNum(n) }), ' ', n === 1 ? _t('item') : _t('items')) : null, n ? wissel() : null);
    if (!spaPb()) return box.replaceChildren(kop(), h('p', { class: 'hint', text: _t('Je inventory werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.') }));
    if (!d) return box.replaceChildren(kop(), h('p', { class: 'hint', text: SHOP.err || _t('Inventory laden…') }));
    const nu = JSON.stringify([V.stijl, eigen().map(x => [x.id, x.name, x.data]), d.items.map(x => x.id), !!X.d, document.documentElement.lang]);
    if (nu === bouw && box.childElementCount) return bij();
    bouw = nu; kleed = ''; box.className = 'wk iv iv-s-' + V.stijl;
    if (!n) return box.replaceChildren(kop(), h('div', { class: 'wk-leeg' }, h('p', { text: _t('Je hebt nog geen items.') }), h('p', { class: 'hint', text: _t('In de shop koop je ze met je Sparks.') }), h('button', { class: 'wk-koop', type: 'button', text: _t('Naar de shop'), onclick: naarShop })));
    const met = SHOP_CATS.filter(c => van(c.id).length), zonder = SHOP_CATS.filter(c => !van(c.id).length && d.items.some(x => x.category === c.id)), knop = h('button', { class: 'wk-koop', type: 'button', text: _t('Verras me'), title: _t('Kies een willekeurige combinatie uit je eigen spullen'), onclick: verras }), uit = X.d ? h('div', { class: 'iv-out' }) : null, plek = h('div', { class: 'iv-pf' });
    const mis = zonder.length ? h('p', { class: 'iv-mis' }, _t('Nog niets van: {0}.', zonder.map(c => c.t).join(', ')), ' ', h('button', { type: 'button', text: _t('Naar de shop'), onclick: naarShop })) : null;
    const kol = [0, 1, 2, 3, 2, 3, 3, 4, 4][met.length] || 4;   // zo veel naast elkaar dat de rijen mooi vol zijn
    const lijst = () => [h('div', { class: 'iv-top' }, h('div', { class: 'iv-l' }, h('div', { class: 'iv-lijst', style: `--n:${kol};--kol:${kol}` }, ...met.map(c => h('button', { type: 'button', 'data-aan': c.id, onclick: () => box.querySelector('#iv-' + c.id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, h('span', { class: 'iv-pl' }), h('small', { text: c.t }), h('b', {})))), uit, h('div', { class: 'iv-kn' }, knop)), plek), ...met.map(sectie), mis];
    const draai = () => [h('div', { class: 'iv-twee' }, h('div', { class: 'iv-links' }, plek, knop), h('div', { class: 'iv-rollen' }, ...met.map(band))), uit, mis];
    const p = box.closest('.pane'), top = p?.scrollTop || 0; box.replaceChildren(...[kop(), ...(V.stijl === 'draai' ? draai() : lijst())].filter(Boolean)); if (p && top) p.scrollTop = top;
    bij();
  }
  // alleen bijwerken wat je aan hebt, je favorieten en je outfits
  function bij() {
    if (!box || !SHOP.data || !eigen().length) return;
    box.querySelectorAll('[data-it]').forEach(e => { const it = item(e.dataset.it), on = !!it && aanId(it.category) === it.id; e.classList.toggle('aan', on); e.querySelector('.wk-n').setAttribute('aria-pressed', String(on)); });
    box.querySelectorAll('[data-aan]').forEach(e => { const it = item(aanId(e.dataset.aan)), b = e.querySelector('b'); b.textContent = it ? shT(it) : _t('Niets'); b.className = it ? '' : 'niets'; const pl = e.querySelector('.iv-pl'), k = JSON.stringify(it ? [it.id, aanId('profile_border')] : 0); if (pl.dataset.k !== k) { pl.dataset.k = k; pl.replaceChildren(...(it ? [art(it)] : [])); } });
    box.querySelectorAll('[data-rol]').forEach(e => e.zet());
    box.querySelectorAll('.iv-ster').forEach(b => { const on = fav(b.dataset.ster), t = on ? _t('Uit je favorieten halen') : _t('Bij je favorieten zetten'); b.setAttribute('aria-pressed', String(on)); b.title = t; b.setAttribute('aria-label', t); });
    if (X.d) box.querySelector('.iv-out')?.replaceChildren(...outfits());
    const nu = JSON.stringify([aanNu(), PROF[S.me?.uid]?.username, SHOP.data.balance]); if (nu !== kleed) { kleed = nu; box.querySelector('.iv-pf')?.replaceWith(profiel()); }
  }
  function build() {
    box = h('div', { class: 'wk iv' }); bouw = ''; orde = {}; if (!bezig) WIL = {};
    SHOP.paints.add(teken); teken(); shopLoad(); laadExtra(); return box;
  }
  return { build };
}
