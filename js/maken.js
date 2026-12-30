import { _t } from './i18n.js?v=1.0.114';
import { zeker } from './zeker.js?v=1.0.42';
/* =====================  Sparks -> Maken (v2.2.278 pb332)  =====================
   De pagina met alles wat je zelf ontworpen hebt. Van boven naar beneden:
   - de banner: Nieuw ontwerp, en je laatste concept om verder te gaan (de kleuren gaan mee met je thema of kleurenschema)
   - de cijfers: verdiend, verkocht, je best verkochte item en een grafiek per week (d.stats, pb332)
   - tabbladen met kaartjes; klik op een kaartje = een groot venster met alles erbij
   Elk ontwerp staat er één keer: is het goedgekeurd, dan zie je het item uit de shop en niet ook nog de inzending. Bestaat dat item niet meer, of heeft een moderator
   het uitgezet, dan staat het bij 'Uit de shop' en nergens anders.
   De editor zelf, de concepten en het praten met de server zitten in app.js (D). */

const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const DOTS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
const CROWN = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 7.5 7.6 11 12 4l4.4 7L21 7.5 19.2 18H4.8z"/></svg>';
const CLOUD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18 11a3.8 3.8 0 0 1-.5 7.5z"/></svg>';
const LENS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
const OKAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v5.5c0 4.3 2.9 7.6 7 9.5 4.1-1.9 7-5.2 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.3 10"/></svg>';
const SPARK = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5c.9 5.6 3.9 8.6 9.5 9.5-5.6.9-8.6 3.9-9.5 9.5-.9-5.6-3.9-8.6-9.5-9.5 5.6-.9 8.6-3.9 9.5-9.5z"/></svg>';

export function createMaken(D) {
  const { h, I, CR, toast, pbCall, openDialog, closeDialog, crCat, crArt, crData, crFrom, crStudio, crAct, shopPrice, spaSparks, nlNum, rarTag, tierTag } = D;
  const F = { tab: 'all', q: '', cat: '', sort: 'new' };
  const art = new Map();      // concept -> { data, urls } (de plaatjes van een concept zijn blobs: die adressen ruimen we op als het concept weg of veranderd is)
  let keep = {};              // banner en cijfers blijven staan als er niets aan veranderde (dan begint de beweging niet steeds opnieuw)

  const when = (t) => new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const day = (t) => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
  const ic = (svg, cls) => h('span', { class: cls || 'mk-ic', 'aria-hidden': 'true', html: svg });
  const btn = (cls, text, onclick, x) => h('button', { class: cls, type: 'button', text, onclick, ...(x || {}) });

  const STATUS = {
    draft: ['', () => _t('Concept')], samen: [' ok', () => _t('Samen')], pending: [' warn', () => _t('In behandeling')], shop: [' ok', () => _t('In de shop')], soon: ['', () => _t('Komt nog in de shop')],
    rejected: [' bad', () => _t('Afgekeurd')], withdrawn: ['', () => _t('Ingetrokken')], off: ['', () => _t('Uit de shop gehaald')], gone: ['', () => _t('Verwijderd uit de shop')]
  };
  const TABS = [
    ['all', () => _t('Alles'), (e) => e.st !== 'off' && e.st !== 'gone', () => _t('Niets gevonden.')],
    ['draft', () => _t('Concepten'), (e) => e.st === 'draft', () => _t('Je hebt geen concepten. Alles wat je nog niet hebt ingestuurd, komt hier.')],
    ['samen', () => _t('Samen'), (e) => e.st === 'samen' || e.o.withNames, () => _t('Niets gevonden.')],
    ['pending', () => _t('In behandeling'), (e) => e.st === 'pending', () => _t('Er wacht nu geen ontwerp op de moderators.')],
    ['shop', () => _t('In de shop'), (e) => e.st === 'shop' || e.st === 'soon', () => _t('Je hebt nog niets in de shop staan.')],
    ['rejected', () => _t('Afgekeurd'), (e) => e.st === 'rejected' || e.st === 'withdrawn', () => _t('Niets afgekeurd. Mooi zo!')],
    ['out', () => _t('Uit de shop'), (e) => e.st === 'off' || e.st === 'gone', () => _t('Niets gevonden.')]
  ];

  function draftData(dr) {
    const k = dr.id + ':' + dr.at; let a = art.get(k);
    if (!a) {
      a = { data: crData(dr.cat, dr.v), urls: [] };
      for (const [n, x] of Object.entries(dr.arts || {})) { const u = typeof x.u === 'string' ? x.u : URL.createObjectURL(x.u); if (u !== x.u) a.urls.push(u); a.data[n] = { ...x, u }; }
      art.set(k, a);
    }
    return a.data;
  }
  const tidy = (drafts) => { const nu = new Set(drafts.map(d => d.id + ':' + d.at)); for (const [k, a] of art) if (!nu.has(k)) { a.urls.forEach(u => URL.revokeObjectURL(u)); art.delete(k); } };

  // alles in één lijst, elk ontwerp één keer
  function entries(d, drafts, cloud) {
    const items = new Map(d.items.map(i => [i.id, i])), now = Date.now(), out = [];
    for (const dr of drafts) out.push({ k: 'draft', st: 'draft', id: dr.id, name: dr.name || _t('Naamloos'), cat: dr.cat, rarity: dr.rarity || 'common', tier: dr.tier, price: dr.price, at: dr.at, cloud: !!dr.cloud, description: dr.description, get data() { return draftData(dr); }, o: dr });
    for (const c of cloud) out.push({ k: 'cloud', st: 'draft', id: c.id, name: c.name || _t('Naamloos'), cat: c.cat, rarity: 'common', at: c.at, cloud: true, data: null, o: c });
    for (const g of CR.samen?.designs || []) out.push({ k: 'samen', st: g.closed ? 'pending' : 'samen', id: g.id, name: g.name || _t('Naamloos'), cat: g.cat, rarity: g.meta?.rarity || 'common', at: g.at, data: g.data, description: g.meta?.description, o: g });   // v2.2.307: samen met vrienden
    for (const s of d.subs) {
      if (s.status === 'pending' && (CR.samen?.designs || []).some(g => g.closed && g.mine && g.name === s.name && g.cat === s.category)) out.splice(out.findIndex(e => e.k === 'samen' && e.o.closed && e.o.mine && e.name === s.name), 1);   // (die staat er al als inzending)
      if (s.status === 'approved' && items.has(s.item)) continue;
      out.push({ k: 'sub', st: s.status === 'approved' ? 'gone' : s.status, id: s.id, name: s.name, cat: s.category, rarity: s.rarity, tier: s.tier, price: s.price, at: s.at, data: s.data, description: s.description, o: s });
    }
    for (const i of d.items) {
      const s = d.subs.find(x => x.item === i.id);
      out.push({ k: 'item', st: !i.active ? 'off' : i.from > now ? 'soon' : 'shop', id: i.id, name: i.name, cat: i.category, rarity: i.rarity, tier: i.tier, price: i.price, at: i.at || s?.decidedAt || 0, data: i.data, description: i.description || s?.description, sold: i.sold, earned: i.earned, o: i });
    }
    // items waar je aan meewerkte (die staan op naam van een ander)
    for (const i of d.shared || []) out.push({ k: 'mede', st: !i.active ? 'off' : i.from > now ? 'soon' : 'shop', id: i.id, name: i.name, cat: i.category, rarity: i.rarity, tier: i.tier, price: i.price, at: i.at, data: i.data, description: i.description, sold: i.sold, earned: i.earned, o: i });
    return out.sort((a, b) => b.at - a.at);
  }

  function build(box, paint) {
    const d = CR.data, drafts = CR.drafts || [], cloud = (CR.cloud?.drafts || []).filter(c => !drafts.some(dr => dr.cloud === c.id));
    tidy(drafts);
    const all = entries(d, drafts, cloud), full = d.subs.filter(s => s.status === 'pending').length >= d.pendingMax, canDel = d.stats !== undefined;
    const best = all.filter(e => e.sold > 0 && e.st === 'shop').sort((a, b) => b.sold - a.sold)[0];
    const fresh = (e) => all.find(x => x.id === e.id && x.k === e.k);

    /* ---------- wat je met een ontwerp kunt doen ---------- */
    const busyBtn = (fn) => async (ev) => { const b = ev.currentTarget; b.disabled = true; try { await fn(); } catch (er) { toast(er?.message || _t('Dat lukte niet.')); } b.disabled = false; };
    const cloudRec = async (e) => { const r = await pbCall('/api/shop-create', { action: 'draftGet', id: e.id }); return D.draftFromCloud(r.rec, e.id); };
    const openDraft = async (e) => { const E = await D.draftOpen(e.k === 'cloud' ? await cloudRec(e) : e.o); closeDialog(); crStudio(E, paint); };
    const copyDraft = async (e) => {
      if (drafts.length >= D.DRAFT_MAX) return toast(_t('Je hebt al {0} concepten in deze browser. Verwijder er eerst een.', D.DRAFT_MAX));
      await D.draftCopy(e.k === 'cloud' ? await cloudRec(e) : e.o, _t('{0} (kopie)', Array.from(e.o.name || _t('Naamloos')).slice(0, 31).join('')));
      closeDialog(); toast(_t('Kopie gemaakt.')); paint();
    };
    const delDraft = async (e) => {
      if (!await zeker(e.k === 'cloud' ? _t('Dit concept uit je account verwijderen?') : _t('Dit concept verwijderen?'), _t('Verwijderen'))) return;
      const id = e.k === 'cloud' ? e.id : e.o.cloud;
      if (e.k === 'draft') { await D.draftDel(e.id); CR.drafts = null; }
      if (id) { try { CR.cloud = await pbCall('/api/shop-create', { action: 'draftDel', id }); } catch (er) { if (e.k === 'cloud') throw er; } }
      closeDialog(); paint();
    };
    const again = (e) => { closeDialog(); crStudio({ cat: e.cat, v: crFrom(e.cat, e.data), proj: {}, name: e.name, description: e.description || '', rarity: e.rarity, tier: e.tier, price: e.price }, paint); };
    // v2.2.307: samen
    const samen = () => (CR.samen && !CR.samen.off ? D.samen?.() : null);
    const openSamen = async (e) => { const E = await samen().openen(e.o); closeDialog(); crStudio(E, paint); };
    const metWie = (e) => e.k === 'samen' ? samen().mee(e.o).filter(m => m.uid !== D.S.me.uid).map(m => m.name) : e.o.withNames || [];
    const wegSamen = async (e) => { if (!await zeker(e.o.mine ? _t('“{0}” voor iedereen verwijderen?', e.name) : _t('Uit dit ontwerp stappen? Je kunt er dan niet meer bij.'), e.o.mine ? _t('Verwijderen') : _t('Eruit stappen'))) return; await samen().weg(e.o); closeDialog(); paint(); };
    const act = async (body, msg, ask) => { if (ask && !await zeker(ask)) return; if (await crAct(body, msg, paint)) closeDialog(); };
    // de knoppen; de eerste is de belangrijkste
    function acts(e, big) {
      const sm = big ? '' : ' sm', o = [];
      if (e.st === 'draft') o.push(btn('glow' + sm, _t('Verder'), busyBtn(() => openDraft(e))), btn('ghost' + sm, _t('Kopiëren'), busyBtn(() => copyDraft(e))), btn('ghost' + sm, _t('Verwijderen'), busyBtn(() => delDraft(e))));
      if (e.st === 'draft' && big && samen()) o.push(btn('ghost', _t('Samen maken'), busyBtn(async () => { const E = await D.draftOpen(e.k === 'cloud' ? await cloudRec(e) : e.o); closeDialog(); crStudio(E, paint, { samen: true }); }), { title: _t('Samen met vrienden aan dit ontwerp werken') }));
      if (e.st === 'samen') o.push(btn('glow' + sm, _t('Verder'), busyBtn(() => openSamen(e))), btn('ghost' + sm, e.o.mine ? _t('Verwijderen') : _t('Eruit stappen'), busyBtn(() => wegSamen(e))));
      if (e.st === 'pending' && e.k !== 'samen') o.push(btn('ghost' + sm, _t('Intrekken'), () => act({ action: 'withdraw', id: e.id }, _t('Ontwerp ingetrokken.')), { disabled: CR.busy }));
      if (e.k === 'sub' && e.st !== 'pending') {
        o.push(btn('ghost' + sm, _t('Opnieuw bewerken'), () => again(e), { disabled: full }));
        if (canDel) o.push(btn('ghost' + sm, _t('Verwijderen'), () => act({ action: 'subDel', id: e.id }, _t('Ontwerp verwijderd.'), _t('“{0}” uit je lijst verwijderen?', e.name)), { disabled: CR.busy }));
      }
      if (big && e.data && D.FX_PREVIEW[e.cat]) o.push(btn('ghost', _t('Preview'), () => D.fxTry(e.cat, e.data, e.name, () => { const x = fresh(e); if (x) detail(x); }), { title: _t('Bekijk hoe het er echt uitziet in Infinitum (alleen voor jou)') }));
      return o;
    }

    /* ---------- voortgang van de beoordeling ---------- */
    const progress = (s) => {
      const txt = s.no && s.yes ? _t('1 voor en 1 tegen: een derde moderator beslist') : s.no ? _t('Eén moderator is tegen, de volgende beslist mee') : s.yes ? _t('{0} van 2 moderators akkoord', Math.min(2, s.yes)) : _t('Wacht op de eerste moderator');
      const step = 1 + Math.min(1, s.yes + s.no);
      return h('div', { class: 'mk-prog' }, h('div', { class: 'mk-prog-b', 'aria-hidden': 'true' }, ...[1, 2, 3].map(n => h('i', { class: n <= step ? 'on' : n === step + 1 ? 'nu' : '' }))), h('small', { text: txt }));
    };
    const steps = (s) => h('ol', { class: 'mk-steps' }, ...[[_t('Ingestuurd'), when(s.at), 1], [_t('Eerste moderator'), s.yes + s.no ? _t('Bekeken') : _t('Nog niet bekeken'), s.yes + s.no > 0],
      [_t('Tweede moderator'), s.yes && s.no ? _t('Een derde moderator beslist') : _t('Nog niet bekeken'), 0], [_t('In de shop'), _t('Zodra twee moderators akkoord zijn'), 0]].map(([t, x, on]) => h('li', { class: on ? 'on' : '' }, h('b', { text: t }), h('small', { text: x }))));

    /* ---------- kaartje en groot venster ---------- */
    const chip = (e) => h('span', { class: 'lg-chip mk-st' + STATUS[e.st][0], text: STATUS[e.st][1]() });
    const pic = (e, big) => e.data ? crArt(e.cat, e.data, big) : h('div', { class: 'shop-art mk-noart' }, ic(CLOUD, 'shop-art-ic'));
    const meta = (e) => e.k === 'samen' ? (metWie(e).length ? _t('Samen met {0}', metWie(e).join(', ')) : _t('Nog niemand doet mee')) + (e.o.who.length ? ' · ' + _t('{0} is nu bezig', e.o.who.map(x => samen().wieIs(e.o, x.uid).name).join(', ')) : '')
      : e.st === 'draft' ? _t('Bewaard {0}', when(e.at)) + (e.k === 'cloud' ? ' · ' + e.o.n + (e.o.n === 1 ? _t(' versie') : _t(' versies')) : '') : e.sold !== undefined ? _t('{0} verkocht · {1} verdiend', nlNum(e.sold), spaSparks(e.earned)) : '';
    function card(e, i) {
      const a = acts(e);
      return h('article', { class: 'mk-card rar-' + e.rarity + ' st-' + e.st, style: `--i:${Math.min(i, 14)}` },
        h('div', { class: 'mk-pic' }, pic(e), e === best ? h('span', { class: 'mk-crown', title: _t('Je best verkochte item') }, ic(CROWN)) : null,
          a.length ? h('div', { class: 'mk-acts' }, ...a) : null),
        h('div', { class: 'mk-in' },
          h('div', { class: 'mk-tags' }, chip(e), e.st === 'draft' || e.k === 'samen' ? null : rarTag(e.rarity), tierTag(e.tier)),
          h('div', { class: 'mk-row' }, btn('mk-name', e.name, () => detail(e)), e.price !== undefined && e.st !== 'draft' && e.k !== 'samen' ? h('span', { class: 'qst-rw', text: shopPrice(e.price) }) : e.cloud ? h('span', { class: 'mk-cloud', title: _t('Staat ook in je account') }, ic(CLOUD)) : null),
          h('small', { class: 'mk-cat' }, ic(crCat(e.cat).ic), h('span', { text: crCat(e.cat).t })),
          e.st === 'pending' && e.k !== 'samen' ? progress(e.o) : meta(e) ? h('small', { class: 'mk-meta', text: meta(e) }) : null,
          e.st === 'rejected' && e.o.note ? h('p', { class: 'mk-why', text: _t('Reden: {0}', e.o.note) }) : null,
          h('button', { class: 'icon-btn mk-more', type: 'button', html: DOTS, 'aria-label': _t('Meer over {0}', e.name), onclick: () => detail(e) })));
    }
    function detail(e) {
      const st = d.settings, note = { gone: _t('Een moderator heeft dit item helemaal verwijderd. Het staat niet meer in de shop en niemand heeft het nog.'), off: _t('Een moderator heeft dit item uit de shop gehaald. Wie het al had, houdt het gewoon.'),
        soon: e.st === 'soon' ? _t('Te koop vanaf {0}.', when(e.o.from)) : '', withdrawn: _t('Je hebt dit ontwerp zelf ingetrokken.') }[e.st];
      const cell = (t, v) => h('div', {}, h('small', { text: t }), h('b', { text: v }));
      openDialog(h('div', { class: 'mk-dt rar-' + e.rarity },
        h('div', { class: 'mk-dt-pic' }, pic(e, true)),
        h('div', { class: 'mk-dt-top' }, chip(e), e.st === 'draft' || e.k === 'samen' ? null : rarTag(e.rarity), tierTag(e.tier), h('span', { class: 'mk-cat' }, ic(crCat(e.cat).ic), h('span', { text: crCat(e.cat).t }))),
        h('h3', { text: e.name }), e.description ? h('p', { class: 'sub', text: e.description }) : null, note ? h('p', { class: 'mk-note', text: note }) : null,
        e.st === 'rejected' && e.o.note ? h('p', { class: 'mk-note bad', text: _t('Reden: {0}', e.o.note) }) : null,
        metWie(e).length ? h('p', { class: 'mk-note', text: _t('Samen met {0}', metWie(e).join(', ')) + (e.o.share !== undefined ? _t('. Jij krijgt {0}% van wat het voor jullie oplevert.', e.o.share) : '') }) : null,
        e.st === 'pending' && e.k !== 'samen' ? steps(e.o) : null,
        h('div', { class: 'mk-cells' }, e.price !== undefined ? cell(_t('Prijs'), shopPrice(e.price)) : null, e.sold !== undefined ? cell(_t('Verkocht'), nlNum(e.sold)) : null, e.earned !== undefined ? cell(_t('Verdiend'), spaSparks(e.earned)) : null,
          e.at ? cell(e.st === 'draft' || e.k === 'samen' ? _t('Bewaard') : e.k === 'item' ? _t('In de shop sinds') : _t('Ingestuurd'), day(e.at)) : null),
        e.k === 'item' && e.o.remix !== undefined && e.st !== 'off' ? h('label', { class: 'tog mk-remix' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Anderen mogen remixen') }), h('small', { text: _t('Anderen beginnen dan met jouw item. Jij krijgt {0}% van elke verkoop van een remix.', st.remixShare ?? 10) })),
          h('input', { type: 'checkbox', checked: !!e.o.remix, onchange: async (ev) => { const c = ev.target, on = c.checked; c.disabled = true; if (!await crAct({ action: 'itemRemix', id: e.id, on }, on ? _t('Remixen staat aan.') : _t('Remixen staat uit.'), paint)) c.checked = !on; c.disabled = false; } }), h('i')) : null),
        h('div', { class: 'dlg-actions' }, btn('ghost', _t('Sluiten'), closeDialog), ...acts(e, true).reverse()));
    }

    /* ---------- banner ---------- */
    const last = all.find(e => e.k === 'draft' || e.st === 'samen'), show = [...all.filter(e => e.st === 'shop' && e.data), ...all.filter(e => e.data && e.st !== 'shop' && e.st !== 'gone' && e.st !== 'off')].filter(e => e !== last).slice(0, last ? 3 : 4);
    const once = (n, key, make) => { const k = JSON.stringify(key); if (keep[n]?.k !== k || keep[n].paint !== paint) keep[n] = { k, paint, el: make() }; return keep[n].el; };
    const hero = () => {
      const more = h('p', { class: 'mk-uitleg', id: 'mkUitleg', hidden: true, text: _t('Je kunt een profielthema, kleurenschema, rand, chatwolk, muziekskin, gameskin, sidebar-animatie of Sparks-badge maken. Teken het helemaal zelf (met lagen, je eigen afbeeldingen en animaties), of kies kleuren en effecten. Je bepaalt zelf de prijs. Twee moderators kijken ernaar; keuren ze het goed, dan komt het in de shop. Zelf betaal je {0}% minder voor je eigen items.', d.settings.discount) });
      const info = h('button', { class: 'mk-i', type: 'button', text: 'i', 'aria-label': _t('Hoe werkt het?'), title: _t('Hoe werkt het?'), 'aria-expanded': 'false', 'aria-controls': 'mkUitleg', onclick: () => { more.hidden = !more.hidden; info.setAttribute('aria-expanded', String(!more.hidden)); } });
      const float = show.length ? show.map((e, i) => h('div', { class: 'mk-fl f' + i }, pic(e))) : last ? [] : D.SHOP_CATS.slice(0, 4).map((c, i) => h('div', { class: 'mk-fl leeg f' + i }, ic(c.ic)));
      return h('section', { class: 'panel mk-hero' + (last ? ' met' : '') },
        h('div', { class: 'mk-glans', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
        h('div', { class: 'mk-hero-t' },
          h('div', { class: 'mk-h' }, h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') }), h('h2', { text: _t('Maken') })),
          h('p', {}, _t('Ontwerp je eigen items voor de shop. Jij krijgt '), h('b', { text: d.settings.royalty + '%' }), _t(' van elke verkoop.')),
          h('div', { class: 'mk-go' }, h('button', { class: 'glow mk-new', type: 'button', disabled: full, onclick: () => crStudio(null, paint) }, ic(PLUS), h('span', { text: _t('Nieuw ontwerp') })), info),
          full ? h('small', { class: 'hint', text: _t('Je hebt al {0} ontwerpen in behandeling. Wacht tot die beoordeeld zijn.', d.pendingMax) }) : null, more),
        h('div', { class: 'mk-stage' }, h('div', { class: 'mk-fls', 'aria-hidden': 'true', inert: true }, ...float),
          last ? h('div', { class: 'mk-last' }, h('div', { class: 'mk-last-p', 'aria-hidden': 'true', inert: true }, pic(last)), h('div', { class: 'mk-last-t' }, h('span', {}, h('small', { text: _t('Verder waar je was') }), h('b', { text: last.name })), btn('glow sm', _t('Verder'), busyBtn(() => last.k === 'samen' ? openSamen(last) : openDraft(last))))) : null));
    };

    /* ---------- cijfers ---------- */
    const earned = d.stats ? d.stats.earned : d.items.reduce((n, i) => n + i.earned, 0), sold = d.items.reduce((n, i) => n + i.sold, 0);
    const chart = (w) => {
      const max = Math.max(...w.map(x => x.n), 0), tip = h('div', { class: 'mk-tip', hidden: true });
      const lbl = (x) => _t('Week van {0}', day(x.at));
      if (max <= 0) return h('p', { class: 'mk-nul', text: _t('Nog niets verdiend in de laatste 12 weken. Zodra iemand iets van jou koopt, zie je het hier.') });
      const zien = (i) => { const x = w[i]; tip.replaceChildren(h('b', { text: spaSparks(x.n) }), h('small', { text: lbl(x) })); tip.hidden = false; tip.style.left = Math.min(86, Math.max(14, (i + .5) / w.length * 100)) + '%'; };
      return h('div', { class: 'mk-ch' }, h('div', { class: 'mk-bars', 'aria-hidden': 'true', onpointerleave: () => { tip.hidden = true; } }, ...w.map((x, i) => h('span', { class: 'mk-bar' + (x.n === max ? ' top' : ''), style: `--v:${Math.max(0, x.n) / max};--i:${i}`, onpointerenter: () => zien(i), onpointerdown: () => zien(i) }, x.n > 0 ? h('i') : null)), tip),
        h('div', { class: 'mk-as', 'aria-hidden': 'true' }, h('span', { text: day(w[0].at) }), h('span', { text: _t('Hoogste week: {0}', spaSparks(max)) }), h('span', { text: _t('Nu') })),
        h('table', { class: 'mk-sr' }, h('caption', { text: _t('Verdiend per week') }), h('tbody', {}, ...w.map(x => h('tr', {}, h('th', { scope: 'row', text: lbl(x) }), h('td', { text: spaSparks(x.n) }))))));
    };
    const stats = () => h('section', { class: 'mk-stats' + (d.stats ? '' : ' oud') },
      h('div', { class: 'panel mk-stat' }, ic(SPARK, 'mk-stat-i'), h('small', { text: _t('Verdiend') }), h('b', { text: nlNum(earned) }), h('span', { text: _t('Sparks in totaal') })),
      h('div', { class: 'panel mk-stat' }, ic(I.shop, 'mk-stat-i'), h('small', { text: _t('Verkocht') }), h('b', { text: nlNum(sold) }), h('span', { text: d.items.length === 1 ? _t('van 1 item') : _t('van {0} items', d.items.length) })),
      h('div', { class: 'panel mk-stat mk-best' }, h('small', { text: _t('Best verkocht') }), best ? h('div', { class: 'mk-best-p' }, h('span', { inert: true, 'aria-hidden': 'true' }, pic(best)), ic(CROWN, 'mk-crown')) : null,
        best ? btn('mk-best-n', best.name, () => { const x = fresh(best); if (x) detail(x); }) : h('b', { class: 'geen', text: '–' }), h('span', { text: best ? _t('{0} keer verkocht', nlNum(best.sold)) : _t('Nog niets verkocht') })),
      d.stats ? h('div', { class: 'panel mk-stat mk-week' }, h('small', { text: _t('Verdiend per week') }), chart(d.stats.weeks)) : null);

    /* ---------- sets ---------- */
    const sets = Array.isArray(d.sets) ? d.sets : null, withSets = sets && (d.items.length >= 2 || sets.length);
    const setCard = (x, i) => {
      const its = x.items.map(id => d.items.find(k => k.id === id)), ok = its.every(k => k && k.active);
      return h('article', { class: 'mk-card mk-set' + (x.active && ok ? '' : ' off'), style: `--i:${i}` },
        h('div', { class: 'mk-pic mk-set-p n' + Math.min(4, its.filter(Boolean).length) }, ...its.filter(Boolean).slice(0, 4).map(k => crArt(k.category, k.data))),
        h('div', { class: 'mk-in' }, h('div', { class: 'mk-tags' }, h('span', { class: 'lg-chip' + (x.active && ok ? ' ok' : ''), text: x.active && ok ? _t('In de shop') : _t('Niet te koop') })), h('div', { class: 'mk-row' }, btn('mk-name', x.name, () => setEdit(x)), h('span', { class: 'lg-chip', text: '−' + x.discount + '%' })),
          h('small', { class: 'mk-meta', text: _t('{0} items · {1} keer verkocht', x.items.length, nlNum(x.sold)) }),
          ok ? null : h('p', { class: 'mk-why', text: _t('Een item uit deze set staat niet meer in de shop. Kies andere items om de set weer te verkopen.') }),
          h('div', { class: 'cl-act' }, btn('ghost sm', _t('Bewerken'), () => setEdit(x)), btn('ghost sm', _t('Verwijderen'), () => act({ action: 'setDel', id: x.id }, _t('Set verwijderd.'), _t('Set "{0}" verwijderen? De items blijven gewoon in de shop.', x.name)), { disabled: CR.busy }))));
    };
    const setEdit = (x) => {
      const own = d.items.filter(i => i.active);
      if (own.length < 2) return toast(_t('Voor een set heb je minstens 2 eigen items in de shop nodig.'));
      const pick = new Set((x?.items || []).filter(id => own.some(i => i.id === id)));
      const name = h('input', { class: 'inp', maxlength: 40, placeholder: _t('Bijv. Zomer-set'), value: x?.name || '' });
      const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 2, placeholder: _t('Wat zit erin? (mag leeg)') }); desc.value = x?.description || '';
      const disc = h('input', { type: 'range', min: 0, max: 30, step: 1, value: String(x?.discount ?? 10) }), dOut = h('b');
      const on = h('input', { type: 'checkbox', checked: x ? x.active : true });
      const sum = h('small', { class: 'hint' });
      const upd = () => { dOut.textContent = disc.value + '%'; const tot = own.filter(i => pick.has(i.id)).reduce((n, i) => n + i.price, 0); sum.textContent = _t('{0} gekozen (2 tot 8){1}', pick.size, (pick.size ? _t(' · los {0}, als set ongeveer {1}', spaSparks(tot), spaSparks(Math.floor(tot * (100 - disc.value) / 100))) : '')); };
      disc.oninput = upd;
      const grid = h('div', { class: 'cr-set-pick' }, ...own.map(i => { const b = h('button', { class: 'cr-set-it' + (pick.has(i.id) ? ' on' : ''), type: 'button', 'aria-pressed': String(pick.has(i.id)), title: i.name,
        onclick: () => { if (pick.has(i.id)) pick.delete(i.id); else if (pick.size < 8) pick.add(i.id); b.classList.toggle('on', pick.has(i.id)); b.setAttribute('aria-pressed', String(pick.has(i.id))); upd(); } }, crArt(i.category, i.data), h('small', { text: i.name })); return b; }));
      upd();
      const save = h('button', { class: 'glow', type: 'button', text: _t('Opslaan'), onclick: async () => {
        save.disabled = true;
        const ok = await crAct({ action: 'setSave', ...(x ? { id: x.id } : {}), name: name.value.trim(), description: desc.value.trim(), items: [...pick], discount: Number(disc.value), active: on.checked }, _t('Set opgeslagen.'), paint);
        if (ok) closeDialog(); else save.disabled = false;
      } });
      openDialog(h('h3', { text: x ? _t('Set bewerken') : _t('Nieuwe set') }),
        h('p', { class: 'sub', text: _t('Zet een paar van je items samen. Wie de set koopt, krijgt de items die hij nog niet heeft met jouw korting.') }),
        h('label', { class: 'cr-f' }, h('span', { text: _t('Naam') }), name), h('label', { class: 'cr-f' }, h('span', { text: _t('Omschrijving') }), desc),
        h('span', { class: 'cr-f' }, h('span', { text: _t('Items') }), grid), sum,
        h('label', { class: 'cr-f' }, h('span', {}, _t('Korting '), dOut), disc),
        h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('In de shop') })), on, h('i')),
        h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: closeDialog }), save));
    };

    /* ---------- nog niets gemaakt ---------- */
    const start = () => h('section', { class: 'mk-start' }, h('h3', { text: _t('Zo werkt het') }), h('ol', {}, ...[[I.palette, _t('Ontwerp'), _t('Kies kleuren en effecten of teken alles zelf. Je ziet meteen hoe het eruitziet.')],
      [OKAY, _t('Laat het keuren'), _t('Stuur je ontwerp in. Twee moderators kijken of het in de shop mag.')], [SPARK, _t('Verdien Sparks'), _t('Koopt iemand jouw item, dan krijg jij {0}% van de prijs.', d.settings.royalty)]]
      .map(([i, t, x], n) => h('li', { class: 'panel', style: `--i:${n}` }, ic(i, 'mk-start-i'), h('b', { text: (n + 1) + '. ' + t }), h('p', { text: x })))),
      h('button', { class: 'glow', type: 'button', text: _t('Maak je eerste ontwerp'), disabled: full, onclick: () => crStudio(null, paint) }));

    /* ---------- tabbladen en de lijst ---------- */
    const tabs = TABS.filter(t => t[0] !== 'out' && t[0] !== 'samen' || all.some(t[2])).map(t => [t[0], t[1](), all.filter(t[2]).length]);
    if (withSets) tabs.push(['sets', _t('Sets'), sets.length]);
    if (!tabs.some(t => t[0] === F.tab)) F.tab = 'all';
    const grid = h('div', { class: 'mk-list' }), tools = h('div', { class: 'mk-tools' }), nav = h('div', { class: 'mk-tabs', role: 'group', 'aria-label': _t('Wat wil je zien?') });
    const list = (anim) => {
      grid.classList.toggle('in', !!anim); tools.hidden = F.tab === 'sets';
      if (F.tab === 'sets') return grid.replaceChildren(h('p', { class: 'hint', text: _t('Verkoop een paar items samen met korting (0 tot 30%).') }), h('div', { class: 'mk-grid' }, ...sets.map(setCard),
        h('button', { class: 'mk-card mk-plus', type: 'button', style: `--i:${sets.length}`, onclick: () => setEdit(null) }, ic(PLUS), h('span', { text: _t('Nieuwe set') }))));
      const T = TABS.find(t => t[0] === F.tab), q = F.q.trim().toLowerCase();
      const l = all.filter(e => T[2](e) && (!F.cat || e.cat === F.cat) && (!q || e.name.toLowerCase().includes(q)));
      if (F.sort === 'price') l.sort((a, b) => (b.price || 0) - (a.price || 0)); else if (F.sort === 'sold') l.sort((a, b) => (b.sold || 0) - (a.sold || 0)); else if (F.sort === 'name') l.sort((a, b) => a.name.localeCompare(b.name));
      const uit = F.tab === 'draft' && l.length ? _t('Concepten staan in deze browser{0}', (CR.cloud && !CR.cloud.off && CR.cloud.limits ? _t('. Met een wolkje staan ze ook in je account, dan open je ze op elk apparaat (hoogstens {0}, met elk {1} versies).', CR.cloud.limits.drafts, CR.cloud.limits.versions) : '.'))
        : F.tab === 'out' ? _t('Deze items kan niemand meer kopen.') : '';
      grid.replaceChildren(...[uit ? h('p', { class: 'hint', text: uit }) : null, l.length ? h('div', { class: 'mk-grid' }, ...l.map(card)) : h('p', { class: 'mk-leeg', text: q || F.cat ? _t('Niets gevonden.') : T[3]() })].filter(Boolean));
    };
    const paintNav = () => nav.replaceChildren(...tabs.map(([id, t, n]) => h('button', { class: 'mk-tab' + (F.tab === id ? ' on' : ''), type: 'button', 'aria-pressed': String(F.tab === id), onclick: (ev) => { F.tab = id; paintNav(); list(true); nav.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); if (ev.detail === 0) nav.querySelector('.on')?.focus(); } }, h('span', { text: t }), h('i', { text: String(n) }))));
    const cats = [...new Set(all.map(e => e.cat))]; if (F.cat && !cats.includes(F.cat)) F.cat = '';
    const sel = (label, val, opts, set) => { const s = h('select', { class: 'inp', 'aria-label': label, onchange: () => { set(s.value); list(true); } }, ...opts.map(([v, t]) => h('option', { value: v, text: t }))); s.value = val; return s; };
    tools.append(h('label', { class: 'mk-zoek' }, ic(LENS), h('input', { class: 'inp', type: 'search', placeholder: _t('Zoek op naam…'), 'aria-label': _t('Zoek op naam…'), value: F.q, oninput: (ev) => { F.q = ev.target.value; list(); } })),
      ...(cats.length > 1 ? [sel(_t('Soort'), F.cat, [['', _t('Alle soorten')], ...cats.map(c => [c, crCat(c).t])], (v) => { F.cat = v; })] : []),
      sel(_t('Sorteren'), F.sort, [['new', _t('Nieuwste eerst')], ['sold', _t('Best verkocht')], ['price', _t('Duurste eerst')], ['name', _t('Op naam')]], (v) => { F.sort = v; }));
    paintNav();
    const had = document.activeElement?.closest?.('.mk-zoek') && box.contains(document.activeElement) ? document.activeElement.selectionStart : -1;
    const eerst = !box.querySelector('.mk-list'); list(eerst);
    const vraag = samen() ? (CR.samen.asks || []).map(a => samen().vraagKaart(a, paint)) : [];
    box.replaceChildren(...[...vraag, once('hero', [last && [last.id, last.at, last.k, last.o.rev], show.map(e => [e.id, e.at]), full, d.settings], hero),
      d.items.length || earned ? once('stats', [earned, d.items.map(i => [i.id, i.sold, i.active, i.name]), d.stats], stats) : null,
      all.length ? h('section', { class: 'mk-all' }, h('div', { class: 'mk-bar-t' }, nav, tools), grid) : CR.drafts ? start() : null].filter(Boolean));
    if (had >= 0) { const i = box.querySelector('.mk-zoek input'); i?.focus(); try { i?.setSelectionRange(had, had); } catch {} }
  }
  return { build };
}
