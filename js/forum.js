/* v1.2 pb87: ideeënkanaal (kanaalsoort "forum"), zoals een forumkanaal in Discord.
   Leden plaatsen een post (titel + tekst): een idee, of waar het kanaal voor bedoeld is. Iedereen die het kanaal ziet kan duimpje omhoog of
   omlaag geven en eronder reageren (bijv. een vraag aan de maker). Het team (Berichten beheren of kanaalrecht "beheren") kan een status
   zetten (gepland, mee bezig, klaar, afgewezen), vastzetten en verwijderen; de maker kan zijn eigen post en reacties verwijderen.

   Lezen: servers/<sid>/channels/<cid>/posts (+ /<post>/comments) via pb.js (collecties forumPosts en forumComments, zelfde leesregel als
   kanaalberichten). Schrijven: alleen POST /api/forum (pb_hooks/lib/forum23.js op de server).
   Wat "nieuw" is onthoudt dit apparaat (localStorage inf-fo-seen-<uid>): per kanaal sinds wanneer je kijkt, en per post tot wanneer je hem las.
   v1.2.1: reacties op een post die je maakte of waarop je reageerde komen als melding (notifications, type forum). Die tellen mee bij Servers
   (setNotes/unread, zoals @vermeldingen) en verdwijnen zodra je de post open hebt. Verwijderen, vastzetten e.d. zitten in het
   rechtermuisknopmenu (ook dubbelklikken en lang drukken), net als in de gewone chat. */

export function createForum(D) {
  const { h, S, I, toast, fbErr, avatar, pbCall, db, collection, query, limit, onSnapshot } = D;
  const me = () => S.me?.uid || '';
  const FO = { view: null, notes: [] };
  const STATUS = [['', 'Geen status'], ['gepland', 'Gepland'], ['bezig', 'Mee bezig'], ['klaar', 'Klaar'], ['afgewezen', 'Afgewezen']];
  const statusName = (st) => (STATUS.find(x => x[0] === st) || ['', ''])[1];
  const SORTS = [['new', 'Nieuw'], ['active', 'Actief'], ['top', 'Populair']];

  /* ---------- gelezen (per apparaat) ---------- */
  const seenKey = () => 'inf-fo-seen-' + me();
  const seenAll = () => { try { const j = JSON.parse(localStorage.getItem(seenKey()) || '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
  const seenSave = (all) => { try { localStorage.setItem(seenKey(), JSON.stringify(all)); } catch {} };
  function seenOf(v) {
    const all = seenAll(), k = v.sid + '_' + v.cid;
    if (!all[k]) { all[k] = { at: Date.now(), p: {} }; seenSave(all); }   // eerste keer in dit kanaal: wat er al stond is niet "nieuw"
    return all[k];
  }
  function markSeen(v, p) {
    if (!p) return;
    const all = seenAll(), k = v.sid + '_' + v.cid, c = all[k] || (all[k] = { at: Date.now(), p: {} });
    const at = Math.max(p.lastAt || 0, p.createdAt || 0);
    if ((c.p[p.id] || 0) >= at) return;
    c.p[p.id] = at;
    const ids = Object.keys(c.p); if (ids.length > 400) for (const id of ids.slice(0, ids.length - 400)) delete c.p[id];   // niet eindeloos groeien
    seenSave(all);
  }
  const isNew = (v, p) => { const c = seenOf(v); return Math.max(p.lastAt || 0, p.createdAt || 0) > Math.max(c.at || 0, c.p[p.id] || 0); };

  /* ---------- hulpjes ---------- */
  const votesOf = (p) => { const r = p?.votes; if (r && typeof r === 'object') return r; try { const j = JSON.parse(r || '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
  const ago = (ms) => {
    if (!ms) return '';
    const m = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (m < 1) return 'zojuist'; if (m < 60) return m + ' min geleden';
    const u = Math.floor(m / 60); if (u < 24) return u + ' uur geleden';
    const d = Math.floor(u / 24); if (d < 7) return d === 1 ? 'gisteren' : d + ' dagen geleden';
    return new Date(ms).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  };
  const rich = (t) => (D.rich ? D.rich(t) : [String(t || '')]);
  const canPost = (v) => (D.canSend ? !!D.canSend(v.s, v.ch) : true);
  const canMod = (v) => (D.canMod ? !!D.canMod(v.s, v.ch) : false);
  async function call(body) {
    let r;
    try { r = await pbCall('/api/forum', body); }
    catch (e) { toast(fbErr(e)); throw e; }
    // pushmelding voor de maker van de post (app dicht): de server maakte een melding, de Worker verstuurt de push
    if (Array.isArray(r?.nids)) for (const nid of r.nids.slice(0, 25)) if (typeof nid === 'string' && nid) D.pushPing?.({ type: 'inbox', nid });
    return r;
  }

  /* ---------- meldingen (reacties op posts die je volgt) ---------- */
  // notes = [{ id, sid, cid, pid }] uit notifications (type forum); de app geeft ze door met setNotes
  const notesOf = (sid, cid, pid) => FO.notes.filter(n => (!sid || n.sid === sid) && (!cid || n.cid === cid) && (!pid || n.pid === pid));
  const viewing = (sid, cid, pid) => { const v = FO.view; return !!v && v.sid === sid && v.cid === cid && v.sel === pid && !!v.el?.isConnected && (D.isVisible ? D.isVisible() : true); };
  function clearSeenNotes() {
    const v = FO.view; if (!v || !v.sel || v.sel === 'new' || !(D.isVisible ? D.isVisible() : true)) return;
    const ids = notesOf(v.sid, v.cid, v.sel).map(n => n.id);
    if (!ids.length) return;
    FO.notes = FO.notes.filter(n => !ids.includes(n.id));
    D.clearNotes?.(ids); D.onChange?.();
  }
  function setNotes(list) {
    FO.notes = (list || []).filter(n => n && n.sid && n.cid && n.pid);
    clearSeenNotes();
    if (FO.view && !FO.view.sel) paint();
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => clearSeenNotes());

  /* ---------- rechtermuisknopmenu (ook dubbelklikken via app.js en lang drukken op de telefoon) ---------- */
  const MENUS = new WeakMap();
  function menuFor(el, fn) { MENUS.set(el, fn); el.dataset.foMenu = '1'; return el; }
  function bindMenus(el) {
    el.addEventListener('contextmenu', (e) => {
      const t = e.target.closest?.('[data-fo-menu]');
      if (!t || !el.contains(t) || e.target.closest('input, textarea, select')) return;
      const items = MENUS.get(t)?.();
      if (!items?.length) return;
      e.preventDefault(); e.stopPropagation();
      D.openCtx?.(e.clientX, e.clientY, items);
    });
    let timer = 0, start = null, fired = 0;
    const cancel = () => { clearTimeout(timer); timer = 0; };
    el.addEventListener('touchstart', (e) => {
      const t = e.target.closest?.('[data-fo-menu]');
      if (!t || e.touches.length !== 1 || e.target.closest('button, a, input, textarea, select')) return;
      const p = e.touches[0]; start = { x: p.clientX, y: p.clientY }; cancel();
      timer = setTimeout(() => { const items = MENUS.get(t)?.(); if (items?.length) { D.openCtx?.(start.x, start.y, items); fired = Date.now(); navigator.vibrate?.(15); } }, 450);
    }, { passive: true });
    el.addEventListener('touchmove', (e) => { const p = e.touches[0]; if (start && (Math.abs(p.clientX - start.x) > 10 || Math.abs(p.clientY - start.y) > 10)) cancel(); }, { passive: true });
    el.addEventListener('touchend', (e) => { cancel(); if (Date.now() - fired < 800 && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('touchcancel', cancel, { passive: true });
  }
  const copy = (t) => { if (D.copyText) D.copyText(t); else navigator.clipboard?.writeText(String(t || '')); toast('Gekopieerd.'); };
  async function delPost(v, p) {
    if (!confirm(`Post "${p.title}" verwijderen?\nDe reacties verdwijnen ook.`)) return;
    v.deleting = p.id;
    try { await call({ action: 'delete', id: p.id }); toast('Post verwijderd.'); if (FO.view === v && v.sel === p.id) { select(null); paint(); } } catch { v.deleting = ''; }
  }
  function postMenu(v, p, inList) {
    const mod = canMod(v), mine = p.uid === me(), items = [];
    if (inList) items.push({ icon: I.comment, label: 'Openen', run: () => { select(p.id); paint(); } });
    items.push({ icon: I.copy, label: 'Tekst kopiëren', run: () => copy(p.title + '\n\n' + (p.text || '')) });
    if (mod) items.push({ icon: I.tack, label: p.pinned ? 'Losmaken' : 'Vastzetten', run: () => call({ action: 'pin', id: p.id }).catch(() => {}) });
    if (mine || mod) items.push({ icon: I.trash, label: 'Post verwijderen', danger: true, run: () => delPost(v, p) });
    return items;
  }
  function commentMenu(v, p, m) {
    const mod = canMod(v), items = [];
    if (canPost(v) && m.uid !== me()) items.push({ icon: I.reply, label: 'Antwoorden', run: () => {
      const ta = v.el.querySelector('.composer textarea'); if (!ta) return;
      const tag = '@' + (m.name || 'iemand') + ' ';
      if (!ta.value.startsWith(tag)) ta.value = tag + ta.value;
      ta.dispatchEvent(new Event('input')); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    } });
    items.push({ icon: I.copy, label: 'Bericht kopiëren', run: () => copy(m.text) });
    if (m.uid === me() || mod) items.push({ icon: I.trash, label: 'Verwijderen', danger: true, run: () => { if (confirm('Deze reactie verwijderen?')) call({ action: 'uncomment', id: p.id, comment: m.id }).catch(() => {}); } });
    return items;
  }

  /* ---------- openen en sluiten ---------- */
  function close() {
    const v = FO.view; if (!v) return;
    v.unsub?.(); v.unsubC?.(); FO.view = null;
  }
  function open(s, ch, opts = {}) {
    close();
    const el = h('div', { class: 'fo' });
    bindMenus(el);
    let sort = 'new'; try { sort = localStorage.getItem('inf-fo-sort') || 'new'; } catch {}
    const v = FO.view = { sid: s.id, cid: ch.id, s, ch, el, posts: new Map(), primed: false, err: '', sel: null, sort, q: '', draft: {}, comments: [], cPrimed: false };
    v.unsub = onSnapshot(query(collection(db, 'servers', s.id, 'channels', ch.id, 'posts'), limit(300)), snap => {
      if (FO.view !== v) return;
      for (const c of snap.docChanges()) {
        if (c.type === 'removed') v.posts.delete(c.doc.id);
        else v.posts.set(c.doc.id, { id: c.doc.id, ...c.doc.data() });
      }
      v.primed = true; v.err = '';
      if (v.sel && v.sel !== 'new' && !v.posts.has(v.sel)) { if (v.deleting !== v.sel) toast('Deze post is verwijderd.'); select(null); }
      paint();
    }, (e) => { if (FO.view !== v) return; v.primed = true; v.err = fbErr(e); paint(); });
    if (opts.post === 'new') v.sel = 'new'; else if (opts.post) select(opts.post);
    paint();
    return el;
  }
  function select(id) {
    const v = FO.view; if (!v) return;
    v.unsubC?.(); v.unsubC = null; v.comments = []; v.cPrimed = false; v.sel = id || null;
    if (!id || id === 'new') return;
    v.unsubC = onSnapshot(query(collection(db, 'servers', v.sid, 'channels', v.cid, 'posts', id, 'comments'), limit(1000)), snap => {
      if (FO.view !== v || v.sel !== id) return;
      v.comments = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.at || 0) - (b.at || 0));
      v.cPrimed = true;
      paint();
    }, () => {});
  }

  /* ---------- tekenen ---------- */
  function paint() {
    const v = FO.view; if (!v?.el) return;
    if (v.sel === 'new') return paintNew(v);
    if (v.sel) return paintPost(v);
    paintList(v);
  }

  function voteBar(v, p, big) {
    const mine = votesOf(p)[me()] || 0;
    const vote = async (want, e) => {
      e?.stopPropagation();
      const val = mine === want ? 0 : want;
      // meteen tonen; het antwoord van de server (en de realtime-update) zet het daarna recht
      const votes = { ...votesOf(p) }; if (val) votes[me()] = val; else delete votes[me()];
      const was = { votes: p.votes, up: p.up, down: p.down };
      p.votes = votes; p.up = Object.values(votes).filter(x => x === 1).length; p.down = Object.values(votes).filter(x => x === -1).length;
      paint();
      try { const r = await call({ action: 'vote', id: p.id, v: val }); if (r) { p.up = r.up; p.down = r.down; } }
      catch { Object.assign(p, was); }
      paint();
    };
    const btn = (want, ic, n, lbl) => h('button', {
      type: 'button', class: 'fo-vote' + (want === 1 ? ' up' : ' down') + (mine === want ? ' on' : ''), 'aria-pressed': String(mine === want),
      title: mine === want ? 'Je stem weghalen' : lbl, 'aria-label': `${lbl} (${n})`, onclick: (e) => vote(want, e)
    }, h('span', { class: 'fo-vic', html: ic }), h('b', { text: String(n || 0) }));
    return h('div', { class: 'fo-votes' + (big ? ' big' : '') }, btn(1, I.thumbUp, p.up, 'Duim omhoog'), btn(-1, I.thumbDown, p.down, 'Duim omlaag'));
  }
  const statusChip = (p) => p.status ? h('span', { class: 'fo-st st-' + p.status, text: statusName(p.status) }) : null;

  function sorted(v) {
    const q = v.q.trim().toLowerCase();
    const list = [...v.posts.values()].filter(p => !q || (p.title || '').toLowerCase().includes(q) || (p.text || '').toLowerCase().includes(q) || (p.name || '').toLowerCase().includes(q));
    const score = (p) => (p.up || 0) - (p.down || 0);
    const by = v.sort === 'top' ? (a, b) => score(b) - score(a) || (b.createdAt || 0) - (a.createdAt || 0)
      : v.sort === 'active' ? (a, b) => (b.lastAt || 0) - (a.lastAt || 0) : (a, b) => (b.createdAt || 0) - (a.createdAt || 0);
    return list.sort((a, b) => (b.pinned === true) - (a.pinned === true) || by(a, b));
  }

  function paintList(v) {
    const search = h('input', { class: 'inp fo-search', type: 'search', placeholder: 'Zoek in posts…', 'aria-label': 'Zoek in posts', value: v.q,
      oninput: () => { v.q = search.value; const at = search.selectionStart; paintList(v); const n = v.el.querySelector('.fo-search'); if (n) { n.focus(); n.setSelectionRange(at, at); } } });
    const sorts = h('div', { class: 'fo-sorts', role: 'group', 'aria-label': 'Sorteren' }, ...SORTS.map(([id, t]) => h('button', {
      type: 'button', class: 'fo-sort' + (v.sort === id ? ' on' : ''), 'aria-pressed': String(v.sort === id), text: t,
      onclick: () => { v.sort = id; try { localStorage.setItem('inf-fo-sort', id); } catch {} paintList(v); } })));
    const newBtn = canPost(v) ? h('button', { type: 'button', class: 'btn-ok sm fo-newbtn', onclick: () => { select('new'); paint(); } }, h('span', { html: I.plus }), ' Nieuwe post') : null;
    const bar = h('div', { class: 'fo-bar' }, search, sorts, newBtn);
    const list = sorted(v);
    const cards = list.map(p => {
      const fresh = isNew(v, p) && p.uid !== me(), nn = notesOf(v.sid, v.cid, p.id).length;
      const go = () => { select(p.id); paint(); };
      const ex = String(p.text || '').replace(/\s+/g, ' ').slice(0, 220);
      return menuFor(h('article', { class: 'fo-card' + (p.pinned ? ' pinned' : '') + (fresh ? ' new' : ''), tabindex: 0, role: 'link', 'aria-label': p.title,
        onclick: go, onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); go(); } } },
        h('div', { class: 'fo-card-main' },
          h('div', { class: 'fo-card-top' },
            p.pinned ? h('span', { class: 'fo-pin', html: I.tack, title: 'Vastgezet', 'aria-label': 'Vastgezet' }) : null,
            statusChip(p),
            h('h3', { text: p.title || 'Post' }),
            nn ? h('span', { class: 'fo-badge', text: String(nn), title: `${nn} nieuwe ${nn === 1 ? 'reactie' : 'reacties'}`, 'aria-label': `${nn} nieuwe ${nn === 1 ? 'reactie' : 'reacties'}` })
              : fresh ? h('i', { class: 'fo-dot', 'aria-label': 'nieuw' }) : null),
          ex ? h('p', { class: 'fo-ex', text: ex }) : null,
          h('div', { class: 'fo-meta' }, avatar(p.uid, p.name || '?', 20, true), h('b', { text: p.name || 'Iemand' }), h('span', { text: '· ' + ago(p.createdAt) }))),
        h('div', { class: 'fo-card-acts' }, voteBar(v, p),
          h('span', { class: 'fo-cm', title: `${p.comments || 0} reacties`, 'aria-label': `${p.comments || 0} reacties` }, h('span', { class: 'fo-vic', html: I.comment }), h('b', { text: String(p.comments || 0) })))), () => postMenu(v, p, true));
    });
    const empty = !v.primed ? h('p', { class: 'fo-none', text: 'Laden…' })
      : v.err ? h('div', { class: 'empty fo-empty' }, h('span', { class: 'fo-big', html: I.bulb }), h('h2', { text: 'Dit kanaal kon niet laden' }), h('p', { text: v.err }))
      : !v.posts.size ? h('div', { class: 'empty fo-empty' }, h('span', { class: 'fo-big', html: I.bulb }), h('h2', { text: 'Nog geen posts' }),
        h('p', { text: canPost(v) ? 'Heb je een idee? Plaats de eerste post. Anderen kunnen erop stemmen en reageren.' : 'Hier komen de posts van dit kanaal.' }),
        newBtn ? h('button', { type: 'button', class: 'btn-ok', onclick: () => { select('new'); paint(); } }, h('span', { html: I.plus }), ' Nieuwe post') : null)
      : !list.length ? h('p', { class: 'fo-none', text: 'Geen posts gevonden.' }) : null;
    const prev = v.el.querySelector('.fo-list'), top = prev ? prev.scrollTop : 0;
    const box = h('div', { class: 'fo-list' }, ...cards, empty);
    v.el.replaceChildren(bar, box);
    box.scrollTop = top;
  }

  function paintNew(v) {
    const back = h('button', { type: 'button', class: 'icon-btn', html: I.back, 'aria-label': 'Terug naar de posts', onclick: () => { select(null); paint(); } });
    const title = h('input', { class: 'inp', maxlength: 100, placeholder: 'Bijv. "Donkere modus voor de kaart"', value: v.draft.title || '', oninput: () => { v.draft.title = title.value; } });
    const text = h('textarea', { class: 'inp', rows: 8, maxlength: 4000, placeholder: 'Leg je idee uit. Wat wil je, en waarom?', oninput: () => { v.draft.text = text.value; } });
    text.value = v.draft.text || '';
    const go = h('button', { type: 'submit', class: 'btn-ok', text: 'Plaatsen' });
    const form = h('form', { class: 'fo-new', onsubmit: async (e) => {
      e.preventDefault();
      if (!title.value.trim()) { title.focus(); return; }
      if (!text.value.trim()) { text.focus(); return; }
      go.disabled = true;
      try {
        const r = await call({ action: 'post', server: v.sid, panel: v.cid, title: title.value, text: text.value });
        v.draft = {}; toast('Je post staat erin.');
        if (FO.view === v && r?.id) { select(r.id); paint(); }
      } catch { go.disabled = false; }
    } },
      h('div', { class: 'fo-th' }, back, h('h3', { text: 'Nieuwe post' })),
      h('p', { class: 'hint', text: `Iedereen die #${v.ch.name} ziet, ziet je post en kan erop stemmen en reageren.` }),
      h('label', { class: 'set-lbl', text: 'Titel' }), title,
      h('label', { class: 'set-lbl', text: 'Tekst' }), text,
      h('div', { class: 'fo-acts' }, h('button', { type: 'button', class: 'ghost', text: 'Annuleren', onclick: () => { select(null); paint(); } }), go));
    v.el.replaceChildren(form);
    setTimeout(() => (title.value ? text : title).focus(), 0);
  }

  function paintPost(v) {
    const p = v.posts.get(v.sel);
    if (!p) {
      v.el.replaceChildren(h('div', { class: 'empty fo-empty' }, h('h2', { text: v.primed ? 'Deze post bestaat niet meer' : 'Laden…' }),
        v.primed ? h('button', { type: 'button', class: 'ghost', text: 'Terug naar de posts', onclick: () => { select(null); paint(); } }) : null));
      return;
    }
    markSeen(v, p); clearSeenNotes();
    const mod = canMod(v), mine = p.uid === me();
    const back = h('button', { type: 'button', class: 'icon-btn', html: I.back, 'aria-label': 'Terug naar de posts', onclick: () => { select(null); paint(); } });
    const st = mod ? h('select', { class: 'inp fo-stsel', 'aria-label': 'Status', title: 'Status (alleen het team)',
      onchange: (e) => call({ action: 'status', id: p.id, status: e.target.value }).catch(() => { e.target.value = p.status || ''; }) },
      ...STATUS.map(([id, t]) => h('option', { value: id, text: t, selected: (p.status || '') === id }))) : null;
    const head = h('div', { class: 'fo-th' }, back, h('div', { class: 'grow' }, h('h3', { text: p.title || 'Post' })), h('div', { class: 'fo-th-acts' }, st));

    // de post zelf, met duimpjes; daaronder de reacties in dezelfde chatwolken als de gewone chat
    const body = menuFor(h('div', { class: 'fo-op' },
      h('div', { class: 'fo-op-who' }, avatar(p.uid, p.name || '?', 38, true),
        h('div', {}, h('b', { text: p.name || 'Iemand' }), h('small', { text: ago(p.createdAt) + (p.pinned ? ' · vastgezet' : '') })), statusChip(p)),
      h('div', { class: 'fo-op-text' }, ...rich(p.text)),
      h('div', { class: 'fo-op-foot' }, voteBar(v, p, true), h('span', { class: 'fo-cm', text: `${p.comments || 0} ${p.comments === 1 ? 'reactie' : 'reacties'}` }))), () => postMenu(v, p, false));
    const list = h('div', { class: 'fo-thread msgs', role: 'log', 'aria-live': 'polite' }, body);
    if (!v.cPrimed) list.append(h('p', { class: 'fo-none', text: 'Reacties laden…' }));
    else if (!v.comments.length) list.append(h('p', { class: 'fo-none', text: mine ? 'Nog geen reacties op je post.' : `Nog geen reacties. Stel een vraag aan ${p.name || 'de maker'} of laat weten wat je ervan vindt.` }));
    const dk = (d) => d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    let pm = null;
    for (const m of v.comments) {
      const d = new Date(m.at || Date.now()), own = m.uid === me(), op = m.uid === p.uid;
      const newDay = !pm || dk(pm.d) !== dk(d), grouped = !newDay && pm.uid === m.uid && d - pm.d < 5 * 60000;
      if (newDay) list.append(h('div', { class: 'day', text: D.dayLabel(d) }));
      list.append(menuFor(h('div', { class: `msg ${own ? 'mine' : 'theirs'}${grouped ? ' grouped' : ''}`, 'data-fcid': m.id },
        !own && h('div', { class: 'msg-av' }, grouped ? null : avatar(m.uid, m.name || '?', 34, true)),
        h('div', { class: 'msg-body' },
          !grouped && h('div', { class: 'meta' }, !own && h('b', { text: m.name || 'Iemand' }), op ? h('span', { class: 'fo-op-tag', text: 'maker' }) : null, h('time', { text: D.tf.format(d) })),
          h('div', { class: 'bwrap' }, h('div', { class: 'bubble' }, ...rich(m.text))))), () => commentMenu(v, p, m)));
      pm = { uid: m.uid, d };
    }
    let comp = null;
    if (canPost(v)) {
      comp = D.miniComposer({
        placeholder: mine ? 'Reageer op je post…' : `Reageer of stel een vraag aan ${p.name || 'de maker'}…`,
        value: v.draft['c:' + p.id] || '',
        onInput: (val) => { if (val) v.draft['c:' + p.id] = val; else delete v.draft['c:' + p.id]; },
        onSend: (text) => call({ action: 'comment', id: p.id, text }).then(() => { v.toEnd = true; })
      });
    }
    const hadFocus = document.activeElement?.closest?.('.fo .composer');
    const prev = v.el.querySelector('.fo-thread');
    const keep = prev && prev.dataset.pid === p.id ? { top: prev.scrollTop, atEnd: prev.scrollHeight - prev.scrollTop - prev.clientHeight < 80 } : null;
    list.dataset.pid = p.id;
    v.el.replaceChildren(h('div', { class: 'fo-post' }, head, list,
      comp ? comp.el : h('p', { class: 'fo-ro', text: 'Je mag in dit kanaal niet schrijven. Stemmen kan wel.' })));
    if (v.toEnd || (keep && keep.atEnd && keep.top > 0)) { list.scrollTop = list.scrollHeight; v.toEnd = false; }
    else if (keep) list.scrollTop = keep.top;
    if (hadFocus && comp) comp.focus();
  }

  return {
    open, close, setNotes,
    unread: (sid, cid) => notesOf(sid, cid).length,
    unreadAll: () => FO.notes.length,
    // v1.2.2: alle meldingen van één server weg (Alles als gelezen markeren)
    clearServer: (sid) => { const ids = notesOf(sid).map(n => n.id); if (!ids.length) return; FO.notes = FO.notes.filter(n => !ids.includes(n.id)); D.clearNotes?.(ids); D.onChange?.(); },
    viewing,
    isOpen: (sid, cid) => !!FO.view && FO.view.sid === sid && FO.view.cid === cid && !!FO.view.el?.isConnected,
    // van buitenaf (melding): een post openen in het scherm dat al open staat
    show: (id) => { if (!FO.view) return; select(id && id !== 'new' ? id : null); if (id === 'new') FO.view.sel = 'new'; paint(); },
    _state: FO
  };
}
