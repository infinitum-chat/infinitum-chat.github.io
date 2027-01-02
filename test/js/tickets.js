import { _t } from './i18n.js?v=1.0.130';
import { zeker } from './zeker.js?v=1.0.58';
/* =====================  Support-tickets (v1.2)  =====================
   Een server kan een kanaal van de soort "tickets" hebben. Daarin opent een lid een ticket: een privé gesprek met het team van de server.
   - Het team: de eigenaar (bij de officiële server: de moderators) en iedereen met het recht Beheerder of Berichten beheren.
   - Alleen de opener en het team zien een ticket. Dat controleert de server (PocketBase: tickets.access), niet de app.
   - Afgehandeld = het ticket en al zijn berichten worden gewist (door de opener of het team).
   Lezen: collectie `tickets` en `tickets/<id>/messages` (realtime). Schrijven: POST /api/ticket (pb_hooks/lib/tickets22.js).
   De app volgt alle tickets die je mag zien met één luisteraar; daaruit komen de lijst, de tellers in de zijbalk en de meldingen. */

export function createTickets(D) {
  const { h, S, I, toast, fbErr, avatar, pbCall, db, collection, query, orderBy, onSnapshot, notify } = D;
  const TK = {
    all: new Map(), unsub: null, primed: false,   // alle tickets die je mag zien (id -> ticket)
    view: null,                                   // { sid, cid, el, sel, msgs, unsubMsgs, draft }
    staff: {},                                    // sid -> true/false (antwoord van de server bij sync)
    synced: new Set(),
  };
  const seenKey = () => 'inf-tk-seen-' + (S.me?.uid || '');
  let SEEN = {};
  const loadSeen = () => { try { SEEN = JSON.parse(localStorage.getItem(seenKey()) || '{}') || {}; } catch { SEEN = {}; } };
  const saveSeen = () => {
    for (const id of Object.keys(SEEN)) if (!TK.all.has(id) && TK.primed) delete SEEN[id];   // afgehandelde tickets vergeten
    try { localStorage.setItem(seenKey(), JSON.stringify(SEEN)); } catch {}
  };
  const me = () => S.me?.uid || '';
  const isStaff = (s) => !!s && D.hasPerm(s, 'manageMessages');
  const unreadT = (t) => !!t && t.lastUid !== me() && (t.lastAt || 0) > Math.max(SEEN[t.id] || 0, D.gezienOp?.(t.id) || 0);
  const gezien = (id, t) => { SEEN[id] = t; saveSeen(); D.gezien?.(id, t); };
  const telt = (t) => unreadT(t) && (!D.kanOpen || D.kanOpen(t.server, t.panel));
  const viewing = (id) => !!TK.view && TK.view.sel === id && D.isVisible() && document.hasFocus();
  /* pb321: tickets van bezoekers zonder account (vanaf de homepage). De naam vulden ze zelf in, dus er staat altijd bij dat het een bezoeker is. */
  const isVis = (uid) => /^visitor_/.test(uid || '');
  const KIND = { login: _t('Inloggen lukt niet'), install: _t('Installeren'), pay: _t('Betalen'), account: _t('Account'), bug: _t('Iets werkt niet'), other: _t('Iets anders') };
  const face = (uid, name, size) => (isVis(uid) ? h('span', { class: 'tk-vis-av', style: `width:${size}px;height:${size}px`, 'aria-hidden': 'true', html: I.user }) : avatar(uid, name || '?', size, true));
  const visTag = () => h('span', { class: 'tk-vis', text: _t('bezoeker') });
  const photoOf = (m) => { let p = m.photo; if (typeof p === 'string') { try { p = JSON.parse(p || 'null'); } catch { p = null; } } return p && D.photoUrl(p.path) ? { url: D.photoUrl(p.path), w: +p.w || 1, h: +p.h || 1 } : null; };
  const lastOf = (t) => (t.lastText === '📷 Foto' ? '📷 ' + _t('Foto') : t.lastText || '');
  /* een foto (iedereen in het ticket): eerst kleiner maken, dan naar onze eigen server; hij verdwijnt samen met het ticket */
  async function sendPhoto(id, file) {
    if (!/^image\//.test(file?.type || '')) { toast(_t('Kies een afbeelding (jpg, png, webp of gif).')); return; }
    try {
      const p = await D.shrinkPhoto(file), f = new FormData();
      f.append('id', id); f.append('text', ''); f.append('w', p.w); f.append('h', p.h); f.append('file', p.blob, 'foto.' + (p.type === 'image/gif' ? 'gif' : 'jpg'));
      ping(await D.pbUpload('/api/ticket-photo', f).promise);
    } catch (e) { toast(e?.message || _t('Uploaden mislukt.')); }
  }
  const pickPhoto = (cb) => { const i = h('input', { type: 'file', accept: 'image/*' }); i.onchange = () => { if (i.files[0]) cb(i.files[0]); }; i.click(); };
  const fmt = (ms) => { if (!ms) return ''; const d = new Date(ms); return D.dayLabel(d) + ' ' + D.tf.format(d); };

  /* ---------- de luisteraar op alle tickets ---------- */
  function start() {
    if (TK.unsub || !S.me || !D.enabled()) return;
    loadSeen(); TK.primed = false;
    TK.unsub = onSnapshot(collection(db, 'tickets'), snap => {
      for (const ch of snap.docChanges()) {
        const id = ch.doc.id;
        if (ch.type === 'removed') {
          const old = TK.all.get(id); TK.all.delete(id);
          if (TK.primed && old && TK.view?.sel === id) { if (TK.view.closing !== id) toast(_t('Dit ticket is afgehandeld en verwijderd.')); select(null); }
          continue;
        }
        const t = { id, ...ch.doc.data() }, old = TK.all.get(id);
        TK.all.set(id, t);
        if (!TK.primed || t.lastUid === me() || !(t.lastAt > (old?.lastAt || 0))) continue;
        if (viewing(id)) { gezien(id, t.lastAt); continue; }
        const s = D.serverInfo(t.server), where = s ? s.name : _t('een server');
        if (!old) notify('mention', t.visitor ? _t('Nieuw ticket van bezoeker {0}', t.openerName || _t('iemand')) : _t('Nieuw ticket van {0} in {1}', t.openerName || _t('iemand'), where), t.subject || '', () => D.goTo(t.server, t.panel, id), _t('ticket:{0}:{1}:{2}', t.server, t.panel, id), { ...(t.visitor ? {} : { uid: t.opener, name: t.openerName }), t: t.lastAt });
        else notify('mention', _t('Antwoord op je ticket "{0}"', t.subject || '').slice(0, 90), lastOf(t), () => D.goTo(t.server, t.panel, id), _t('ticket:{0}:{1}:{2}', t.server, t.panel, id), { t: t.lastAt });
      }
      TK.primed = true;
      D.onChange();
      if (TK.view) paint();
    }, () => {});
  }
  function stop() {
    TK.unsub?.(); TK.unsub = null; TK.all.clear(); TK.primed = false; TK.staff = {}; TK.synced.clear();
    closeView();
  }
  function closeView() { TK.view?.unsubMsgs?.(); TK.view = null; }

  // tellers: tickets met iets nieuws dat je nog niet zag
  const unread = (sid, cid) => { let n = 0; for (const t of TK.all.values()) if (t.server === sid && (!cid || t.panel === cid) && telt(t)) n++; return n; };
  const unreadAll = () => { let n = 0; for (const t of TK.all.values()) if (telt(t)) n++; return n; };

  async function call(body) {
    let r;
    try { r = await pbCall('/api/ticket', body); }
    catch (e) { toast(fbErr(e)); throw e; }
    ping(r);
    return r;
  }
  // pushmeldingen (app dicht): de server maakte per ontvanger een melding, de Worker verstuurt de push
  function ping(r) {
    if (Array.isArray(r?.nids)) for (const nid of r.nids.slice(0, 25)) if (typeof nid === 'string' && nid) D.pushPing?.({ type: 'inbox', nid });
  }
  // wie net team werd ziet de bestaande tickets pas nadat de server de toegang opnieuw uitrekent: één keer per server per sessie
  function sync(s) {
    if (TK.synced.has(s.id)) return;
    TK.synced.add(s.id);
    pbCall('/api/ticket', { action: 'sync', server: s.id }).then(r => { TK.staff[s.id] = !!r?.staff; if (TK.view?.sid === s.id) paint(); }).catch(() => { TK.synced.delete(s.id); });
  }

  /* ---------- het scherm van een ticketkanaal ---------- */
  function open(s, ch, opts = {}) {
    const keep = TK.view && TK.view.sid === s.id && TK.view.cid === ch.id ? TK.view : null;
    if (!keep) closeView();
    TK.view = keep || { sid: s.id, cid: ch.id, sel: null, msgs: [], unsubMsgs: null, draft: D.concept?.('tk:' + s.id + ':' + ch.id) || {} };
    if (opts.ticket) select(opts.ticket);
    if (opts.compose) { select(null); TK.view.sel = 'new'; }
    start(); sync(s);
    const el = h('div', { class: 'tk' });
    TK.view.el = el;
    paint();
    return el;
  }
  function select(id) {
    const v = TK.view; if (!v) return;
    v.newShown = false;
    if (v.sel === id && v.unsubMsgs) return;
    v.unsubMsgs?.(); v.unsubMsgs = null; v.msgs = []; v.sel = id;
    if (!id || id === 'new') return;
    const t = TK.all.get(id);
    if (t) { gezien(id, t.lastAt || Date.now()); D.onChange(); }
    v.unsubMsgs = onSnapshot(query(collection(db, 'tickets', id, 'messages'), orderBy('at')), snap => {
      if (TK.view !== v || v.sel !== id) return;
      v.msgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const t2 = TK.all.get(id); if (t2 && viewing(id)) { gezien(id, t2.lastAt || Date.now()); D.onChange(); }
      paintThread(true);
    }, () => {});
  }

  /* v1.2.2: niet uit de typbalk (of het formulier) gehaald worden als het scherm opnieuw tekent: een nieuw bericht, een leesbewijs
     of een ander ticket dat bijgewerkt wordt tekent alles opnieuw. Vóór het tekenen onthouden welk veld focus had en waar de cursor
     stond (data-fk), daarna op het nieuwe veld met dezelfde sleutel terugzetten. */
  function captureFocus(v) {
    const a = document.activeElement;
    if (a && a.dataset?.fk && v.el?.contains(a)) v.fx = { k: a.dataset.fk, s: a.selectionStart, e: a.selectionEnd, at: Date.now() };
  }
  function restoreFocus(v) {
    const f = v.fx; v.fx = null;
    if (!f || Date.now() - f.at > 3000) return false;
    const n = v.el?.querySelector(`[data-fk="${CSS.escape(f.k)}"]`); if (!n) return false;
    n.focus({ preventScroll: true });
    try { const L = n.value.length; n.setSelectionRange(Math.min(f.s ?? L, L), Math.min(f.e ?? L, L)); } catch {}
    return true;
  }

  function paint() {
    const v = TK.view; if (!v?.el) return;
    captureFocus(v);
    const s = D.serverInfo(v.sid), ch = s && D.chanById(s, v.cid);
    if (!s || !ch) return;
    if (v.sel && v.sel !== 'new' && !TK.all.has(v.sel) && TK.primed) { v.unsubMsgs?.(); v.unsubMsgs = null; v.sel = null; }
    const staff = isStaff(s) || TK.staff[s.id];
    const list = [...TK.all.values()].filter(t => t.server === v.sid && t.panel === v.cid).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
    const mine = list.filter(t => t.opener === me()), others = list.filter(t => t.opener !== me());
    const item = (t) => {
      const wait = t.lastUid === t.opener;   // laatste woord van de opener: wacht op het team
      return h('button', {
        type: 'button', class: 'tk-item' + (v.sel === t.id ? ' on' : '') + (unreadT(t) ? ' new' : ''), 'aria-current': v.sel === t.id ? 'true' : null,
        onclick: () => { select(t.id); paint(); }
      },
        h('span', { class: 'tk-item-top' }, h('b', { text: t.subject || _t('Ticket') }), t.visitor ? visTag() : null, unreadT(t) ? h('i', { class: 'tk-dot', 'aria-label': _t('nieuw') }) : null),
        h('small', { text: (t.opener === me() ? '' : (t.openerName || _t('iemand')) + ' · ') + (wait ? (t.opener === me() ? _t('Wacht op antwoord') : _t('Wacht op het team')) : _t('Beantwoord')) + (t.handlerName ? _t(' · {0} helpt', t.handlerName) : '') }),
        t.lastText ? h('span', { class: 'tk-last', text: lastOf(t) }) : null);
    };
    const side = h('div', { class: 'tk-side' },
      h('div', { class: 'tk-intro' },
        h('b', { text: staff ? _t('Tickets van {0}', s.name) : _t('Hulp nodig?') }),
        h('p', { text: staff ? _t('Jij hoort bij het team: je ziet alle tickets in dit kanaal. Handel een ticket af als de vraag is opgelost; het gesprek wordt dan verwijderd.')
          : _t('Open een ticket en stel je vraag. Alleen jij en het team van {0} zien het.', s.name) }),
        h('button', { type: 'button', class: 'btn-ok sm', onclick: () => { select(null); v.sel = 'new'; paint(); } }, h('span', { html: I.plus }), _t(' Nieuw ticket'))),
      mine.length ? h('div', { class: 'tk-group' }, h('small', { class: 'tk-gh', text: _t('Jouw tickets') }), ...mine.map(item)) : null,
      others.length ? h('div', { class: 'tk-group' }, h('small', { class: 'tk-gh', text: _t('Open tickets ({0})', others.length) }), ...others.map(item)) : null,
      !list.length && TK.primed ? h('p', { class: 'tk-none', text: staff ? _t('Geen open tickets. Lekker rustig.') : _t('Je hebt hier nog geen tickets.') }) : null,
      !TK.primed ? h('p', { class: 'tk-none', text: _t('Laden…') }) : null,
      staff && s.official ? h('button', { type: 'button', class: 'ghost sm tk-blk', onclick: () => blockList(s) }, _t('Geblokkeerde bezoekers')) : null);
    const main = h('div', { class: 'tk-main' });
    v.el.replaceChildren(side, main);
    v.el.classList.toggle('has-sel', !!v.sel);
    v.mainEl = main;
    paintThread(false);
  }

  /* pb321: bezoekers die een moderator blokkeerde (30 dagen): bekijken en weer toelaten */
  async function blockList(s) {
    let list; try { list = (await call({ action: 'blocks', server: s.id })).list || []; } catch { return; }
    const box = h('div', { class: 'tk-blks' });
    const draw = () => box.replaceChildren(...(list.length ? list.map(b => h('div', { class: 'tk-blkrow' }, h('div', { class: 'grow' }, h('b', { text: b.name || _t('iemand') }), h('small', { text: _t('Geblokkeerd door {0}, tot {1}', b.byName || _t('iemand'), D.dayLabel(new Date(b.until))) })),
      h('button', { type: 'button', class: 'ghost sm', text: _t('Weer toelaten'), onclick: async (e) => { e.currentTarget.disabled = true; try { list = (await call({ action: 'unblock', server: s.id, block: b.id })).list || []; } catch { /* melding staat er al */ } draw(); } })))
      : [h('p', { class: 'hint', text: _t('Er is niemand geblokkeerd.') })]));
    draw(); D.dialog(_t('Geblokkeerde bezoekers'), box);
  }

  /* ---------- leesbewijzen ----------
     De server bewaart per ticket wie het wanneer las (`reads`, { uid: { at, n } }). Het oogje staat onder je laatste bericht,
     zoals in de gewone chat. Staan leesbewijzen uit (Instellingen -> Privacy, of uit voor iedereen), dan sturen en tonen we niets. */
  const rrOn = () => D.rrOn ? !!D.rrOn() : true;
  const readsOf = (t) => { const r = t?.reads; if (r && typeof r === 'object') return r; try { const j = JSON.parse(r || '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
  function receipt(t, m) {
    if (!rrOn()) return null;
    const r = readsOf(t), who = Object.entries(r).filter(([u, x]) => u !== me() && x && typeof x.at === 'number' && x.at >= (m.at || 0));
    if (!who.length) return null;
    const names = who.sort((a, b) => b[1].at - a[1].at).map(([, x]) => x.n || _t('iemand')).slice(0, 10).join(', ');
    return h('div', { class: 'receipt' }, h('span', {
      class: 'rcpt', title: _t('Gelezen door {0}', names), 'aria-label': who.length > 1 ? _t('Gelezen door {0}: {1}', who.length, names) : _t('Gelezen door {0}', names)
    }, h('span', { class: 'rcpt-ic', html: I.eye }), who.length > 1 ? h('b', { text: String(who.length) }) : null));
  }
  // laten weten dat jij het ticket gelezen hebt: alleen als het open staat, het tabblad zichtbaar is en er iets nieuws van een ander is
  let readBusy = false;
  function markRead() {
    const v = TK.view; if (!rrOn() || readBusy || !v?.el?.isConnected || !v.sel || v.sel === 'new') return;
    if (typeof document !== 'undefined' && (document.hidden || (document.hasFocus && !document.hasFocus()))) return;
    const t = TK.all.get(v.sel); if (!t) return;
    const last = [...(v.msgs || [])].reverse().find(m => m.uid !== me());
    const mine = readsOf(t)[me()]?.at || 0;
    if (!last || (last.at || 0) <= mine) return;
    readBusy = true;
    D.pbCall('/api/ticket', { action: 'read', id: t.id }).catch(() => {}).finally(() => { setTimeout(() => { readBusy = false; }, 1600); });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => markRead());
    document.addEventListener('visibilitychange', () => markRead());
  }

  function paintThread(scroll) {
    const v = TK.view; if (!v?.mainEl) return;
    if (!v.fx) captureFocus(v);
    const s = D.serverInfo(v.sid); if (!s) return;
    const staff = isStaff(s) || TK.staff[s.id];
    const backBtn = h('button', { type: 'button', class: 'icon-btn tk-back', html: I.back, 'aria-label': _t('Terug naar de tickets'), onclick: () => { select(null); paint(); } });
    if (v.sel === 'new') {
      const subj = h('input', { class: 'inp', 'data-fk': 'subj', maxlength: 80, placeholder: _t('Onderwerp, bijv. "Ik kan niet inloggen"'), value: v.draft.subject || '', oninput: () => { v.draft.subject = subj.value; } });
      const txt = h('textarea', { class: 'inp', 'data-fk': 'txt', rows: 6, maxlength: 2000, placeholder: _t('Beschrijf je vraag zo duidelijk mogelijk.'), oninput: () => { v.draft.text = txt.value; } });
      txt.value = v.draft.text || '';
      const go = h('button', { type: 'submit', class: 'btn-ok', text: _t('Ticket openen') });
      const form = h('form', { class: 'tk-new', onsubmit: async (e) => {
        e.preventDefault();
        if (!subj.value.trim()) { subj.focus(); return; }
        if (!txt.value.trim()) { txt.focus(); return; }
        go.disabled = true;
        try {
          const r = await call({ action: 'open', server: v.sid, panel: v.cid, subject: subj.value, text: txt.value });
          delete v.draft.subject; delete v.draft.text; toast(_t('Je ticket is geopend. Het team krijgt een melding.'));
          if (TK.view === v) { select(r.id); paint(); }
        } catch { go.disabled = false; }
      } },
        h('div', { class: 'tk-th' }, backBtn, h('h3', { text: _t('Nieuw ticket') })),
        h('p', { class: 'hint', text: _t('Alleen jij en het team van {0} kunnen dit ticket lezen.', s.name) }),
        h('label', { class: 'set-lbl', text: _t('Onderwerp') }), subj,
        h('label', { class: 'set-lbl', text: _t('Je vraag') }), txt,
        h('div', { class: 'tk-acts' }, go));
      v.mainEl.replaceChildren(form);
      if (!restoreFocus(v) && !v.newShown) setTimeout(() => (subj.value ? txt : subj).focus(), 0);
      v.newShown = true;
      return;
    }
    const t = v.sel && TK.all.get(v.sel);
    if (!t) {
      v.mainEl.replaceChildren(h('div', { class: 'empty tk-empty' }, h('span', { class: 'tk-big', html: I.ticket }), h('h2', { text: _t('Kies een ticket') }),
        h('p', { text: _t('Kies links een ticket, of open een nieuw ticket met je vraag.') })));
      return;
    }
    const mineT = t.opener === me();
    const close = h('button', { type: 'button', class: 'btn-no sm', text: mineT && !staff ? _t('Opgelost, sluiten') : _t('Afhandelen'), title: _t('Het ticket en het hele gesprek worden verwijderd'),
      onclick: async () => {
        if (!await zeker(_t('Ticket "{0}" afhandelen?\nHet gesprek wordt voor iedereen verwijderd.', t.subject), _t('Afhandelen'))) return;
        close.disabled = true; v.closing = t.id;
        try { await call({ action: 'close', id: t.id }); toast(_t('Ticket afgehandeld en verwijderd.')); if (TK.view === v) { select(null); paint(); } } catch { close.disabled = false; }
      } });
    const claim = staff ? h('button', { type: 'button', class: 'ghost sm', text: t.handler === me() ? _t('Loslaten') : t.handler ? _t('Overnemen (nu {0})', t.handlerName) : _t('Ik pak dit op'),
      onclick: () => call({ action: 'claim', id: t.id }).catch(() => {}) }) : null;
    const block = staff && t.visitor ? h('button', { type: 'button', class: 'ghost sm', text: _t('Blokkeren'), title: _t('Deze bezoeker kan 30 dagen geen ticket openen zonder account'),
      onclick: async () => {
        if (!await zeker(_t('{0} blokkeren?\nDeze bezoeker kan 30 dagen geen ticket openen zonder account. Dit ticket wordt gewist.', t.openerName), _t('Blokkeren'))) return;
        block.disabled = true; v.closing = t.id;
        try { await call({ action: 'block', id: t.id }); toast(_t('Bezoeker geblokkeerd, ticket gewist.')); if (TK.view === v) { select(null); paint(); } } catch { block.disabled = false; }
      } }) : null;
    const head = h('div', { class: 'tk-th' }, backBtn,
      h('div', { class: 'grow' }, h('h3', { text: t.subject || _t('Ticket') }),
        h('small', { text: _t('{0} · geopend {1}{2}', (mineT ? _t('Jouw ticket') : _t('Van {0}', (t.openerName || _t('iemand')))), fmt(t.createdAt), (t.handlerName ? _t(' · {0} helpt', t.handlerName) : '')) }),
        t.visitor ? h('div', { class: 'tk-vinfo' }, visTag(), h('span', { class: 'tk-kind', text: KIND[t.vkind] || KIND.other }), h('small', { text: _t('Geen account. De naam is zelf ingevuld.') })) : null),
      h('div', { class: 'tk-th-acts' }, claim, block, close));
    const list = h('div', { class: 'tk-msgs msgs', role: 'log', 'aria-live': 'polite' });
    // dezelfde chatwolken als de gewone chat: eigen berichten rechts in de kleurverloop-wolk, de rest links doorzichtig; groeperen per 5 min
    const dk = (d) => d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    const lastMine = [...v.msgs].reverse().find(m => m.uid === me());
    let pm = null;
    for (const m of v.msgs) {
      const d = new Date(m.at || Date.now()), own = m.uid === me(), team = m.uid !== t.opener, pic = photoOf(m);
      const newDay = !pm || dk(pm.d) !== dk(d), grouped = !newDay && pm.uid === m.uid && d - pm.d < 5 * 60000;
      if (newDay) list.append(h('div', { class: 'day', text: D.dayLabel(d) }));
      list.append(h('div', { class: `msg ${own ? 'mine' : 'theirs'}${grouped ? ' grouped' : ''}`, 'data-tmid': m.id },
        !own && h('div', { class: 'msg-av' }, grouped ? null : face(m.uid, m.name, 34)),
        h('div', { class: 'msg-body' },
          !grouped && h('div', { class: 'meta' }, !own && h('b', { text: m.name || _t('Iemand') }), team ? h('span', { class: 'tk-team', text: _t('team') }) : isVis(m.uid) ? visTag() : null, h('time', { text: D.tf.format(d) })),
          pic ? h('button', { type: 'button', class: 'tk-pic', style: `aspect-ratio:${Math.max(.4, Math.min(3, pic.w / pic.h))}`, 'aria-label': _t('Foto bekijken'), onclick: () => D.openPhoto(pic.url) }, h('img', { src: pic.url, alt: '', loading: 'lazy' })) : null,
          m.text || !pic ? h('div', { class: 'bwrap' }, h('div', { class: 'bubble', text: m.text || '' })) : null,
          own && m === lastMine ? receipt(t, m) : null)));
      pm = { uid: m.uid, d };
    }
    // dezelfde typbalk als in de gewone chat; het concept blijft bewaard als het scherm opnieuw tekent (nieuw bericht binnen)
    const comp = D.miniComposer({
      placeholder: mineT ? _t('Schrijf een bericht aan het team…') : _t('Antwoord aan {0}…', t.openerName || _t('de opener')),
      value: v.draft['m:' + t.id] || '',
      onInput: (val) => { if (val) v.draft['m:' + t.id] = val; else delete v.draft['m:' + t.id]; },
      onSend: (text) => call({ action: 'send', id: t.id, text })
    });
    const form = comp.el; form.classList.add('tk-compose');
    const photo = async (f) => { cam.disabled = true; toast(_t('Foto versturen…')); await sendPhoto(t.id, f); cam.disabled = false; };
    const cam = h('button', { type: 'button', class: 'icon-btn attach', title: _t('Foto sturen'), 'aria-label': _t('Foto sturen'), html: I.image, onclick: () => pickPhoto(photo) });
    form.prepend(cam);
    comp.ta.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find(x => /^image\//.test(x.type)); if (f) { e.preventDefault(); photo(f); } });
    comp.ta.dataset.fk = 'comp:' + t.id;
    const hadFocus = document.activeElement?.closest?.('.tk-compose');
    const prev = v.mainEl.querySelector('.tk-msgs'), atEnd = !prev || prev.scrollHeight - prev.scrollTop - prev.clientHeight < 80;
    v.mainEl.replaceChildren(h('div', { class: 'tk-thread' }, head, list, form));
    if (scroll || atEnd) list.scrollTop = list.scrollHeight;
    if (!restoreFocus(v) && hadFocus) comp.focus();
    markRead();
  }

  /* pb321: "Koppel aan mijn account" op de homepage: het ticket van de bezoeker wordt van dit account */
  async function link(code) {
    const r = await call({ action: 'link', code });
    try { localStorage.removeItem('inf-ticket'); } catch { /* privé */ }
    toast(_t('Je ticket staat nu in je account.')); start();
    for (let i = 0; i < 25 && !TK.all.has(r.id); i++) { if (i === 12) { stop(); start(); } await new Promise(x => setTimeout(x, 200)); }   // de lijst kent hem nog niet
    D.goTo(r.server, r.panel, r.id);
  }

  return {
    link, start, stop, open, unread, unreadAll,
    isOpen: (sid, cid) => !!TK.view && TK.view.sid === sid && TK.view.cid === cid && !!TK.view.el?.isConnected,
    // van buitenaf (melding, homepage): ticket kiezen of het formulier openen in het scherm dat al open staat
    show: (id) => { if (!TK.view) return; if (id === 'new') { select(null); TK.view.sel = 'new'; } else select(id || null); paint(); },
    close: closeView,
    _state: TK
  };
}
