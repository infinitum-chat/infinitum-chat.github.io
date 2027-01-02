import { flits } from './flits.js?v=1.0.0';
import { _t, _ta } from './i18n.js?v=1.0.130';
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
import { zsrect } from './zoom.js?v=1.2.21';
import { zeker } from './zeker.js?v=1.0.58';   // v1.2.3: GUI-schaal (menu's krijgen schermcoördinaten)

export function createForum(D) {
  const { h, S, I, toast, fbErr, avatar, pbCall, db, collection, query, limit, onSnapshot } = D;
  const me = () => S.me?.uid || '';
  const FO = { view: null, notes: [] };
  const STATUS = [_ta(['', 'Geen status'], 1), _ta(['gepland', 'Gepland'], 1), _ta(['bezig', 'Mee bezig'], 1), _ta(['klaar', 'Klaar'], 1), _ta(['afgewezen', 'Afgewezen'], 1)];
  const statusName = (st) => (STATUS.find(x => x[0] === st) || ['', ''])[1];
  const SORTS = [_ta(['new', 'Nieuw'], 1), _ta(['active', 'Actief'], 1), _ta(['top', 'Populair'], 1)];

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

  /* ---------- v1.2.2: foto's in een post ---------- */
  const MAX_IMG = 4;
  const imagesOf = (p) => { const a = Array.isArray(p?.images) ? p.images : (() => { try { const j = JSON.parse(p?.images || '[]'); return Array.isArray(j) ? j : []; } catch { return []; } })();
    return a.filter(x => x && typeof x.url === 'string' && (!D.safeMedia || D.safeMedia(x.url))).slice(0, MAX_IMG); };
  function gallery(imgs, cls) {
    if (!imgs.length) return null;
    return h('div', { class: 'fo-imgs n' + imgs.length + (cls ? ' ' + cls : '') }, ...imgs.map((im, i) => h('button', {
      type: 'button', class: 'fo-img', 'aria-label': _t('Foto {0} van {1} bekijken', i + 1, imgs.length),
      onclick: (e) => { e.stopPropagation(); D.openLightbox?.(im.url); }
    }, h('img', { src: D.thumbUrl ? D.thumbUrl(im.url) : im.url, alt: '', loading: 'lazy', width: im.w || null, height: im.h || null }))));
  }

  /* ---------- v1.2.2: leesbewijzen ----------
     De server bewaart per post wie hem wanneer las (`reads`, { uid: { at, n } }). Bovenaan de post zie je "Gezien door N";
     onder je laatste eigen reactie staat het oogje (wie las na jouw reactie), zoals in de gewone chat.
     Staan leesbewijzen uit (Instellingen -> Privacy, of uit voor iedereen), dan sturen en tonen we niets. */
  const rrOn = () => (D.rrOn ? !!D.rrOn() : true);
  const readsOf = (p) => { const r = p?.reads; if (r && typeof r === 'object') return r; try { const j = JSON.parse(r || '{}'); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } };
  const readers = (p, after, skip) => Object.entries(readsOf(p)).filter(([u, x]) => u !== skip && x && typeof x.at === 'number' && x.at >= after).sort((a, b) => b[1].at - a[1].at);
  function seenChip(p) {
    if (!rrOn()) return null;
    const who = readers(p, 0, p.uid);
    if (!who.length) return null;
    const names = who.map(([, x]) => x.n || _t('iemand'));
    // v1.3.3: klikken (of erover bewegen) opent hetzelfde lijstje als in de gewone chat: wie, met profielfoto
    const b = h('button', { type: 'button', class: 'fo-seen', 'aria-label': _t('Gezien door {0} {1}: {2}', who.length, who.length === 1 ? _t('persoon') : _t('mensen'), names.slice(0, 30).join(', ')),
      onclick: D.bindWho ? null : (e) => { e.stopPropagation(); toast(_t('Gezien door {0}{1}.', names.slice(0, 15).join(', '), (names.length > 15 ? _t(' en {0} anderen', names.length - 15) : ''))); } },
      h('span', { class: 'rcpt-ic', html: I.eye }), h('span', { text: _t('Gezien door ') }), h('b', { text: String(who.length) }));
    if (D.bindWho) D.bindWho(b, 'fo:' + p.id, () => ({ title: _t('Gezien door {0}', who.length), ids: who.map(([u]) => u) }));
    else b.title = _t('Gezien door {0}{1}', names.slice(0, 30).join(', '), (names.length > 30 ? _t(' en meer') : ''));
    return b;
  }
  function receipt(p, m) {
    if (!rrOn()) return null;
    const who = readers(p, m.at || 0, me());
    if (!who.length) return null;
    const names = who.map(([, x]) => x.n || _t('iemand')).slice(0, 10).join(', ');
    const rc = h('span', { class: 'rcpt', title: D.bindWho ? null : _t('Gelezen door {0}', names), 'aria-label': who.length > 1 ? _t('Gelezen door {0}: {1}', who.length, names) : _t('Gelezen door {0}', names) },
      h('span', { class: 'rcpt-ic', html: I.eye }), who.length > 1 ? h('b', { text: String(who.length) }) : null);
    if (D.bindWho) D.bindWho(rc, _t('fr:{0}:{1}', p.id, (m.id || m.at || '')), () => ({ title: _t('Gelezen door {0}', who.length), ids: who.map(([u]) => u) }));   // v1.3.3
    return h('div', { class: 'receipt' }, rc);
  }
  let readBusy = false;
  function markRead() {
    const v = FO.view; if (!rrOn() || readBusy || !v?.el?.isConnected || !v.sel || v.sel === 'new') return;
    if (typeof document !== 'undefined' && (document.hidden || (document.hasFocus && !document.hasFocus()))) return;
    const p = v.posts.get(v.sel); if (!p) return;
    const lastOther = Math.max(p.uid !== me() ? (p.createdAt || 0) : 0, ...v.comments.filter(m => m.uid !== me()).map(m => m.at || 0));
    const mine = readsOf(p)[me()]?.at || 0;
    if (!lastOther || lastOther <= mine) return;
    readBusy = true;
    pbCall('/api/forum', { action: 'read', id: p.id }).catch(() => {}).finally(() => { setTimeout(() => { readBusy = false; }, 4500); });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => markRead());
    document.addEventListener('visibilitychange', () => markRead());
  }

  /* ---------- hulpjes ---------- */
  const votesOf = (p) => { const r = p?.votes; if (r && typeof r === 'object') return r; try { const j = JSON.parse(r || '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
  const ago = (ms) => {
    if (!ms) return '';
    const m = Math.max(0, Math.floor((Date.now() - ms) / 60000));
    if (m < 1) return _t('zojuist'); if (m < 60) return _t('{0} min geleden', m);
    const u = Math.floor(m / 60); if (u < 24) return _t('{0} uur geleden', u);
    const d = Math.floor(u / 24); if (d < 7) return d === 1 ? _t('gisteren') : _t('{0} dagen geleden', d);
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
  const telt = (n) => !D.kanOpen || D.kanOpen(n.sid, n.cid);   // een kanaal dat weg is of waar je niet meer in mag: niet meetellen
  /* meldingen over posts die niet meer bestaan kun je nooit openen: weg ermee */
  function clearGone(v) { const ids = notesOf(v.sid, v.cid).filter((n) => !v.posts.has(n.pid)).map((n) => n.id); if (!ids.length) return; FO.notes = FO.notes.filter((n) => !ids.includes(n.id)); D.clearNotes?.(ids); D.onChange?.(); }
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
      const items = MENUS.get(t)?.(e.clientX, e.clientY);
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
      timer = setTimeout(() => { const items = MENUS.get(t)?.(start.x, start.y); if (items?.length) { D.openCtx?.(start.x, start.y, items); fired = Date.now(); navigator.vibrate?.(15); } }, 450);
    }, { passive: true });
    el.addEventListener('touchmove', (e) => { const p = e.touches[0]; if (start && (Math.abs(p.clientX - start.x) > 10 || Math.abs(p.clientY - start.y) > 10)) cancel(); }, { passive: true });
    el.addEventListener('touchend', (e) => { cancel(); if (Date.now() - fired < 800 && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('touchcancel', cancel, { passive: true });
  }
  /* v1.2.2: het ideeënkanaal werkt als de gewone chat: emoji-reacties (ook op de post), antwoorden met citaat, je reactie
     bewerken, doorsturen, melden en blokkeren; zelfde rechtermuisknopmenu en dezelfde knopjes als je over een bericht gaat. */
  const obj = (x) => { if (x && typeof x === 'object' && !Array.isArray(x)) return x; try { const j = JSON.parse(x || 'null'); return j && typeof j === 'object' && !Array.isArray(j) ? j : null; } catch { return null; } };
  const saveReact = (p, m) => (next) => call({ action: 'react', id: p.id, comment: m ? m.id : undefined, reactions: next }).catch(() => {});
  const react = (p, m, x, y) => D.openReact?.(m || p, x, y, saveReact(p, m));
  const snip = (t, n = 100) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
  function startReply(v, p, m) {
    v.edit = null; v.reply = { pid: p.id, id: m.id, name: m.name || _t('Iemand'), text: snip(m.text) };
    paint(); setTimeout(() => v.el.querySelector('.fo-post .composer textarea')?.focus(), 0);
  }
  function startEdit(v, p, m) {
    if (m.uid !== me()) return;
    v.reply = null; v.edit = { pid: p.id, id: m.id, keep: v.draft['c:' + p.id] || '' };
    v.draft['c:' + p.id] = m.text || '';
    paint();
    setTimeout(() => { const ta = v.el.querySelector('.fo-post .composer textarea'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 0);
  }
  function cancelCompose(v, p) {
    if (v.edit) v.draft['c:' + p.id] = v.edit.keep || '';
    v.edit = null; v.reply = null; paint();
  }
  // melden: zelfde melding als bij een chatbericht (soort "server"), met de reacties ervoor als context
  function report(v, p, m) {
    const list = m ? v.comments : [], i = m ? list.findIndex(x => x.id === m.id) : -1;
    const before = (m ? list.slice(Math.max(0, i - 3), Math.max(0, i)) : []).map(x => ({ n: String(x.name || _t('Iemand')).slice(0, 20), t: snip(x.text, 200) }));
    const t = m ? m : { id: p.id, uid: p.uid, name: p.name, text: p.title + '\n\n' + (p.text || ''), at: p.createdAt };
    D.report?.({ uid: t.uid, name: t.name, ctx: { kind: 'server', mid: String(t.id), text: String(t.text || '').slice(0, 500), img: '', at: t.at || Date.now(), before,
      sid: v.sid, sname: String(D.serverName?.(v.sid) || '').slice(0, 40), cid: v.cid, cname: String(v.ch?.name || '').slice(0, 40) } });
  }
  function jumpTo(v, id) {
    const el = v.el.querySelector(`.fo-thread .msg[data-fcid="${CSS.escape(String(id))}"]`);
    if (!el) { toast(_t('Dat bericht bestaat niet meer.')); return; }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    flits(el);
  }
  const copy = (t) => { if (D.copyText) D.copyText(t); else navigator.clipboard?.writeText(String(t || '')); toast(_t('Gekopieerd.')); };
  async function delPost(v, p) {
    if (!await zeker(_t('Post "{0}" verwijderen?\nDe reacties verdwijnen ook.', p.title), _t('Verwijderen'))) return;
    v.deleting = p.id;
    try { await call({ action: 'delete', id: p.id }); toast(_t('Post verwijderd.')); if (FO.view === v && v.sel === p.id) { select(null); paint(); } } catch { v.deleting = ''; }
  }
  function postMenu(v, p, inList) {
    const mod = canMod(v), mine = p.uid === me(), items = [];
    if (inList) items.push({ icon: I.comment, label: _t('Openen'), run: () => { select(p.id); paint(); } });
    if (!inList) items.push({ icon: I.smile, label: _t('Emoji reageren'), run: () => { const r = (() => { const e = v.el.querySelector('.fo-op'); return e && zsrect(e); })(); react(p, null, r ? r.left + 16 : 40, r ? r.bottom - 8 : 120); } });
    items.push({ icon: I.copy, label: _t('Tekst kopiëren'), run: () => copy(p.title + '\n\n' + (p.text || '')) });
    items.push({ icon: I.fwd, label: _t('Doorsturen'), run: () => D.forward?.(p.title + (p.text ? '\n\n' + p.text : '')) });
    if (mod) items.push({ icon: I.tack, label: p.pinned ? _t('Losmaken') : _t('Vastzetten'), run: () => call({ action: 'pin', id: p.id }).catch(() => {}) });
    if (mine || mod) items.push({ icon: I.trash, label: _t('Post verwijderen'), danger: true, run: () => delPost(v, p) });
    if (!mine) items.push(...otherItems(v, p, null, p.uid, p.name));
    return items;
  }
  function otherItems(v, p, m, uid, name) {
    const out = [{ icon: I.flag, label: m ? _t('Bericht melden') : _t('Post melden'), danger: true, run: () => report(v, p, m) }];
    if (D.isBlocked) out.push({ icon: I.ban, label: D.isBlocked(uid) ? _t('Deblokkeren') : _t('Gebruiker blokkeren'), danger: !D.isBlocked(uid), run: () => D.block?.(uid, name) });
    return out;
  }
  // zelfde menu als een chatbericht: Reageren, Emoji reageren, Kopiëren, Doorsturen, Bewerken, Verwijderen, Melden, Blokkeren
  function commentMenu(v, p, m, x, y) {
    const mod = canMod(v), mine = m.uid === me(), items = [];
    if (canPost(v)) items.push({ icon: I.reply, label: _t('Reageren'), run: () => startReply(v, p, m) });
    items.push({ icon: I.smile, label: _t('Emoji reageren'), run: () => { const r = (() => { const e = v.el.querySelector(`.msg[data-fcid="${CSS.escape(m.id)}"] .bubble`); return e && zsrect(e); })(); react(p, m, x ?? r?.left ?? 40, y ?? (r ? r.bottom + 6 : 120)); } });
    items.push({ icon: I.copy, label: _t('Bericht kopiëren'), run: () => copy(m.text) });
    items.push({ icon: I.fwd, label: _t('Doorsturen'), run: () => D.forward?.(m.text || '') });
    if (mine && canPost(v)) items.push({ icon: I.pencil, label: _t('Bewerken'), run: () => startEdit(v, p, m) });
    if (mine || mod) items.push({ icon: I.trash, label: _t('Verwijderen'), danger: true, run: async () => { if (await zeker(_t('Deze reactie verwijderen?'), _t('Verwijderen'))) call({ action: 'uncomment', id: p.id, comment: m.id }).catch(() => {}); } });
    if (!mine) items.push(...otherItems(v, p, m, m.uid, m.name));
    return items;
  }

  /* ---------- openen en sluiten ---------- */
  function close() {
    const v = FO.view; if (!v) return;
    if (v.edit) v.draft['c:' + v.edit.pid] = v.edit.keep || '';   // een half bewerkte reactie is geen concept
    v.unsub?.(); v.unsubC?.(); FO.view = null;
  }
  function open(s, ch, opts = {}) {
    close();
    const el = h('div', { class: 'fo' });
    bindMenus(el);
    let sort = 'new'; try { sort = localStorage.getItem('inf-fo-sort') || 'new'; } catch {}
    const v = FO.view = { sid: s.id, cid: ch.id, s, ch, el, posts: new Map(), primed: false, err: '', sel: null, sort, q: '', draft: D.concept?.('fo:' + s.id + ':' + ch.id) || {}, comments: [], cPrimed: false };
    v.unsub = onSnapshot(query(collection(db, 'servers', s.id, 'channels', ch.id, 'posts'), limit(300)), snap => {
      if (FO.view !== v) return;
      for (const c of snap.docChanges()) {
        if (c.type === 'removed') v.posts.delete(c.doc.id);
        else { const d = c.doc.data(); v.posts.set(c.doc.id, { id: c.doc.id, ...d, reactions: obj(d.reactions) || {} }); }
      }
      v.primed = true; v.err = ''; if (v.posts.size < 300) setTimeout(() => { if (FO.view === v) clearGone(v); }, 1500);   // even wachten: een gloednieuwe post kan nog onderweg zijn
      if (v.sel && v.sel !== 'new' && !v.posts.has(v.sel)) { if (v.deleting !== v.sel) toast(_t('Deze post is verwijderd.')); select(null); }
      paint();
    }, (e) => { if (FO.view !== v) return; v.primed = true; v.err = fbErr(e); paint(); });
    if (opts.post === 'new') v.sel = 'new'; else if (opts.post) select(opts.post);
    paint();
    return el;
  }
  function select(id) {
    const v = FO.view; if (!v) return;
    v.unsubC?.(); v.unsubC = null; v.comments = []; v.cPrimed = false; v.sel = id || null; v.reply = null; v.edit = null;
    if (!id || id === 'new') return;
    v.unsubC = onSnapshot(query(collection(db, 'servers', v.sid, 'channels', v.cid, 'posts', id, 'comments'), limit(1000)), snap => {
      if (FO.view !== v || v.sel !== id) return;
      v.comments = snap.docs.map(d => { const x = d.data(); return { id: d.id, ...x, reactions: obj(x.reactions) || {}, replyTo: obj(x.replyTo) }; }).sort((a, b) => (a.at || 0) - (b.at || 0));
      v.cPrimed = true;
      paint();
    }, () => {});
  }

  /* ---------- tekenen ---------- */
  function paint() {
    const v = FO.view; if (!v?.el) return;
    if (v.sel === 'new') { if (v.el.querySelector('.fo-new')) return; return paintNew(v); }   // v1.2.2: formulier niet opnieuw tekenen (je blijft in het veld)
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
      title: mine === want ? _t('Je stem weghalen') : lbl, 'aria-label': `${lbl} (${n})`, onclick: (e) => vote(want, e)
    }, h('span', { class: 'fo-vic', html: ic }), h('b', { text: String(n || 0) }));
    return h('div', { class: 'fo-votes' + (big ? ' big' : '') }, btn(1, I.thumbUp, p.up, _t('Duim omhoog')), btn(-1, I.thumbDown, p.down, _t('Duim omlaag')));
  }
  const statusChip = (p) => p.status ? h('span', { class: 'fo-st st-' + p.status, text: statusName(p.status) }) : null;

  function sorted(v) {
    const q = v.q.trim().toLowerCase();
    const list = [...v.posts.values()].filter(p => !q || (p.title || '').toLowerCase().includes(q) || (p.text || '').toLowerCase().includes(q) || (p.name || '').toLowerCase().includes(q));
    const score = (p) => (p.up || 0) - (p.down || 0);
    const by = v.sort === 'top' ? (a, b) => score(b) - score(a) || (b.createdAt || 0) - (a.createdAt || 0)
      : v.sort === 'active' ? (a, b) => (b.lastAt || 0) - (a.lastAt || 0) : (a, b) => (b.createdAt || 0) - (a.createdAt || 0);
    // v1.2.3: vastgezet bovenaan; posts die klaar of afgewezen zijn onderaan (daarbinnen dezelfde sortering)
    return list.sort((a, b) => (b.pinned === true) - (a.pinned === true) || done(a) - done(b) || by(a, b));
  }
  const done = (p) => (!p.pinned && (p.status === 'klaar' || p.status === 'afgewezen') ? 1 : 0);

  function paintList(v) {
    const search = h('input', { class: 'inp fo-search', type: 'search', placeholder: _t('Zoek in posts…'), 'aria-label': _t('Zoek in posts'), value: v.q,
      oninput: () => { v.q = search.value; const at = search.selectionStart; paintList(v); const n = v.el.querySelector('.fo-search'); if (n) { n.focus(); n.setSelectionRange(at, at); } } });
    const sorts = h('div', { class: 'fo-sorts', role: 'group', 'aria-label': _t('Sorteren') }, ...SORTS.map(([id, t]) => h('button', {
      type: 'button', class: 'fo-sort' + (v.sort === id ? ' on' : ''), 'aria-pressed': String(v.sort === id), text: t,
      onclick: () => { v.sort = id; try { localStorage.setItem('inf-fo-sort', id); } catch {} paintList(v); } })));
    const newBtn = canPost(v) ? h('button', { type: 'button', class: 'btn-ok sm fo-newbtn', onclick: () => { select('new'); paint(); } }, h('span', { html: I.plus }), _t(' Nieuwe post')) : null;
    const bar = h('div', { class: 'fo-bar' }, search, sorts, newBtn);
    const list = sorted(v);
    const firstDone = list.findIndex(done);
    const cards = list.flatMap((p, i) => [i === firstDone && i > 0 ? h('div', { class: 'fo-sep', role: 'separator' }, h('span', { text: _t('Klaar en afgewezen') })) : null, card(p)]).filter(Boolean);
    function card(p) {
      const fresh = isNew(v, p) && p.uid !== me(), nn = notesOf(v.sid, v.cid, p.id).length;
      const go = () => { select(p.id); paint(); };
      const ex = String(p.text || '').replace(/\s+/g, ' ').slice(0, 220);
      return menuFor(h('article', { class: 'fo-card' + (p.pinned ? ' pinned' : '') + (fresh ? ' new' : '') + (done(p) ? ' done' : ''), tabindex: 0, role: 'link', 'aria-label': p.title,
        onclick: go, onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); go(); } } },
        h('div', { class: 'fo-card-main' },
          h('div', { class: 'fo-card-top' },
            p.pinned ? h('span', { class: 'fo-pin', html: I.tack, title: _t('Vastgezet'), 'aria-label': _t('Vastgezet') }) : null,
            statusChip(p),
            h('h3', { text: p.title || _t('Post') }),
            nn ? h('span', { class: 'fo-badge', text: String(nn), title: _t('{0} nieuwe {1}', nn, nn === 1 ? _t('reactie') : _t('reacties')), 'aria-label': _t('{0} nieuwe {1}', nn, nn === 1 ? _t('reactie') : _t('reacties')) })
              : fresh ? h('i', { class: 'fo-dot', 'aria-label': _t('nieuw') }) : null),
          ex ? h('p', { class: 'fo-ex', text: ex }) : null,
          (() => { const im = imagesOf(p); return im.length ? h('div', { class: 'fo-card-imgs' }, ...im.slice(0, 3).map(x => h('img', { src: D.thumbUrl ? D.thumbUrl(x.url) : x.url, alt: '', loading: 'lazy' })), im.length > 3 ? h('span', { text: '+' + (im.length - 3) }) : null) : null; })(),
          h('div', { class: 'fo-meta' }, avatar(p.uid, p.name || '?', 20, true), h('b', { text: p.name || _t('Iemand') }), h('span', { text: '· ' + ago(p.createdAt) }))),
        h('div', { class: 'fo-card-acts' }, voteBar(v, p),
          h('span', { class: 'fo-cm', title: _t('{0} reacties', p.comments || 0), 'aria-label': _t('{0} reacties', p.comments || 0) }, h('span', { class: 'fo-vic', html: I.comment }), h('b', { text: String(p.comments || 0) })))), () => postMenu(v, p, true));
    }
    const empty = !v.primed ? h('p', { class: 'fo-none', text: _t('Laden…') })
      : v.err ? h('div', { class: 'empty fo-empty' }, h('span', { class: 'fo-big', html: I.bulb }), h('h2', { text: _t('Dit kanaal kon niet laden') }), h('p', { text: v.err }))
      : !v.posts.size ? h('div', { class: 'empty fo-empty' }, h('span', { class: 'fo-big', html: I.bulb }), h('h2', { text: _t('Nog geen posts') }),
        h('p', { text: canPost(v) ? _t('Heb je een idee? Plaats de eerste post. Anderen kunnen erop stemmen en reageren.') : _t('Hier komen de posts van dit kanaal.') }),
        newBtn ? h('button', { type: 'button', class: 'btn-ok', onclick: () => { select('new'); paint(); } }, h('span', { html: I.plus }), _t(' Nieuwe post')) : null)
      : !list.length ? h('p', { class: 'fo-none', text: _t('Geen posts gevonden.') }) : null;
    const prev = v.el.querySelector('.fo-list'), top = prev ? prev.scrollTop : 0;
    const box = h('div', { class: 'fo-list' }, ...cards, empty);
    v.el.replaceChildren(bar, box);
    box.scrollTop = top;
  }

  function paintNew(v) {
    const back = h('button', { type: 'button', class: 'icon-btn', html: I.back, 'aria-label': _t('Terug naar de posts'), onclick: () => { select(null); paint(); } });
    const title = h('input', { class: 'inp', maxlength: 100, placeholder: _t('Bijv. "Donkere modus voor de kaart"'), value: v.draft.title || '', oninput: () => { v.draft.title = title.value; } });
    const text = h('textarea', { class: 'inp', rows: 8, maxlength: 4000, placeholder: _t('Leg je idee uit. Wat wil je, en waarom?'), oninput: () => { v.draft.text = text.value; } });
    text.value = v.draft.text || '';
    const go = h('button', { type: 'submit', class: 'btn-ok', text: _t('Plaatsen') });
    // v1.2.2: foto's bijvoegen (max. 4) om je idee verder uit te leggen; ze worden pas bij Plaatsen geüpload
    const files = v.draft.files || (v.draft.files = []);
    const thumbs = h('div', { class: 'fo-new-imgs' });
    const fileInp = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
    const addImg = h('button', { type: 'button', class: 'ghost sm fo-add-img' }, h('span', { html: I.image || '' }), _t(' Foto toevoegen'));
    const paintThumbs = () => {
      for (const u of thumbs.querySelectorAll('img')) URL.revokeObjectURL(u.src);
      thumbs.replaceChildren(...files.map((f, i) => h('div', { class: 'fo-new-img' },
        h('img', { src: URL.createObjectURL(f), alt: '' }),
        h('button', { type: 'button', class: 'fo-new-x', html: I.x || '×', 'aria-label': _t('Foto weghalen'), onclick: () => { files.splice(i, 1); paintThumbs(); } }))));
      addImg.hidden = files.length >= MAX_IMG;
    };
    addImg.onclick = () => fileInp.click();
    fileInp.onchange = () => {
      const pick = [...fileInp.files].filter(f => /^image\//.test(f.type || ''));
      if (pick.length < fileInp.files.length) toast(_t('Alleen afbeeldingen (jpg, png, webp of gif).'));
      for (const f of pick) if (files.length < MAX_IMG) files.push(f);
      if (pick.length && files.length >= MAX_IMG && pick.length > MAX_IMG) toast(_t('Maximaal {0} foto\'s per post.', MAX_IMG));
      fileInp.value = ''; paintThumbs();
    };
    paintThumbs();
    const form = h('form', { class: 'fo-new', onsubmit: async (e) => {
      e.preventDefault();
      if (!title.value.trim()) { title.focus(); return; }
      if (!text.value.trim() && !files.length) { text.focus(); return; }
      go.disabled = true;
      let images = [];
      try {
        for (let i = 0; i < files.length; i++) {
          go.textContent = files.length > 1 ? _t('Foto {0} van {1} uploaden…', i + 1, files.length) : _t('Foto uploaden…');
          const pr = await D.prepareImage(files[i]);
          images.push({ url: await D.uploadMedia(pr.blob, pr.type), w: pr.w, h: pr.h });
        }
      } catch (err) { toast(err?.message || _t('Uploaden mislukt.')); go.disabled = false; go.textContent = _t('Plaatsen'); return; }
      go.textContent = _t('Plaatsen…');
      try {
        const r = await call({ action: 'post', server: v.sid, panel: v.cid, title: title.value, text: text.value, images });
        delete v.draft.title; delete v.draft.text; delete v.draft.files; toast(_t('Je post staat erin.'));
        if (FO.view === v && r?.id) { select(r.id); paint(); }
      } catch { go.disabled = false; go.textContent = _t('Plaatsen'); }
    } },
      h('div', { class: 'fo-th' }, back, h('h3', { text: _t('Nieuwe post') })),
      h('p', { class: 'hint', text: _t('Iedereen die #{0} ziet, ziet je post en kan erop stemmen en reageren.', v.ch.name) }),
      h('label', { class: 'set-lbl', text: _t('Titel') }), title,
      h('label', { class: 'set-lbl', text: _t('Tekst') }), text,
      h('label', { class: 'set-lbl', text: _t("Foto's (optioneel)") }), h('div', { class: 'fo-new-media' }, thumbs, addImg, fileInp),
      h('div', { class: 'fo-acts' }, h('button', { type: 'button', class: 'ghost', text: _t('Annuleren'), onclick: () => { select(null); paint(); } }), go));
    v.el.replaceChildren(form);
    setTimeout(() => (title.value ? text : title).focus(), 0);
  }

  function paintPost(v) {
    const p = v.posts.get(v.sel);
    if (!p) {
      v.el.replaceChildren(h('div', { class: 'empty fo-empty' }, h('h2', { text: v.primed ? _t('Deze post bestaat niet meer') : _t('Laden…') }),
        v.primed ? h('button', { type: 'button', class: 'ghost', text: _t('Terug naar de posts'), onclick: () => { select(null); paint(); } }) : null));
      return;
    }
    markSeen(v, p); clearSeenNotes();
    const mod = canMod(v), mine = p.uid === me();
    const back = h('button', { type: 'button', class: 'icon-btn', html: I.back, 'aria-label': _t('Terug naar de posts'), onclick: () => { select(null); paint(); } });
    const st = mod ? h('select', { class: 'inp fo-stsel', 'aria-label': _t('Status'), title: _t('Status (alleen het team)'),
      onchange: (e) => call({ action: 'status', id: p.id, status: e.target.value }).catch(() => { e.target.value = p.status || ''; }) },
      ...STATUS.map(([id, t]) => h('option', { value: id, text: t, selected: (p.status || '') === id }))) : null;
    const head = h('div', { class: 'fo-th' }, back, h('div', { class: 'grow' }, h('h3', { text: p.title || _t('Post') })), h('div', { class: 'fo-th-acts' }, st));

    // de post zelf, met duimpjes; daaronder de reacties in dezelfde chatwolken als de gewone chat
    const body = menuFor(h('div', { class: 'fo-op' },
      h('div', { class: 'fo-op-who' }, avatar(p.uid, p.name || '?', 38, true),
        h('div', {}, h('b', { text: p.name || _t('Iemand') }), h('small', { text: ago(p.createdAt) + (p.pinned ? _t(' · vastgezet') : '') })), statusChip(p)),
      p.text ? h('div', { class: 'fo-op-text' }, ...rich(p.text)) : null,
      gallery(imagesOf(p)),
      D.reactionsEl?.(p, saveReact(p, null)),
      h('div', { class: 'fo-op-foot' }, voteBar(v, p, true),
        h('button', { type: 'button', class: 'fo-vote fo-emo', html: I.smile, title: _t('Emoji reageren'), 'aria-label': _t('Emoji reageren op de post'),
          onclick: (e) => { e.stopPropagation(); const r = zsrect(e.currentTarget); react(p, null, r.left, r.bottom + 6); } }), h('span', { class: 'fo-cm', text: `${p.comments || 0} ${p.comments === 1 ? _t('reactie') : _t('reacties')}` }), h('span', { class: 'grow' }), seenChip(p))), () => postMenu(v, p, false));
    const lastMineC = [...v.comments].reverse().find(m => m.uid === me());
    const list = h('div', { class: 'fo-thread msgs', role: 'log', 'aria-live': 'polite' }, body);
    if (!v.cPrimed) list.append(h('p', { class: 'fo-none', text: _t('Reacties laden…') }));
    else if (!v.comments.length) list.append(h('p', { class: 'fo-none', text: mine ? _t('Nog geen reacties op je post.') : _t('Nog geen reacties. Stel een vraag aan {0} of laat weten wat je ervan vindt.', p.name || _t('de maker')) }));
    const dk = (d) => d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    let pm = null;
    for (const m of v.comments) {
      const d = new Date(m.at || Date.now()), own = m.uid === me(), op = m.uid === p.uid;
      const newDay = !pm || dk(pm.d) !== dk(d), grouped = !newDay && pm.uid === m.uid && d - pm.d < 5 * 60000;
      if (newDay) list.append(h('div', { class: 'day', text: D.dayLabel(d) }));
      list.append(menuFor(h('div', { class: `msg ${own ? 'mine' : 'theirs'}${grouped ? ' grouped' : ''}`, 'data-fcid': m.id },
        !own && h('div', { class: 'msg-av' }, grouped ? null : avatar(m.uid, m.name || '?', 34, true)),
        h('div', { class: 'msg-body' },
          !grouped && h('div', { class: 'meta' }, !own && h('b', { text: m.name || _t('Iemand') }), op ? h('span', { class: 'fo-op-tag', text: _t('maker') }) : null, h('time', { text: D.tf.format(d) })),
          h('div', { class: 'bwrap' },
            ((b) => { b.dataset.bub = m.uid; D.paintBubble?.(b); return b; })(h('div', { class: 'bubble' },   // pb271: de chatwolk van de schrijver
              m.replyTo ? h('button', { class: 'quote', type: 'button', title: _t('Naar het originele bericht'), onclick: (e) => { e.stopPropagation(); jumpTo(v, m.replyTo.id); } },
                h('b', { text: String(m.replyTo.name || _t('Iemand')) }), h('span', { class: 'quote-t', text: String(m.replyTo.text || '') })) : null,
              ...rich(m.text), m.editedAt ? h('small', { class: 'edited', text: _t(' (bewerkt)') }) : null)),
            h('button', { class: 'icon-btn emo-btn', type: 'button', title: _t('Emoji reageren'), 'aria-label': _t('Emoji reageren'), html: I.smile,
              onclick: (e) => { e.stopPropagation(); const r = zsrect(e.currentTarget); react(p, m, r.left, r.bottom + 6); } }),
            !own && canPost(v) ? h('button', { class: 'icon-btn react-btn', type: 'button', title: _t('Reageren'), 'aria-label': _t('Reageren op dit bericht'), html: I.reply, onclick: () => startReply(v, p, m) }) : null,
            D.reactionsEl?.(m, saveReact(p, m))),
          own && m === lastMineC ? receipt(p, m) : null)), (x, y) => commentMenu(v, p, m, x, y)));
      pm = { uid: m.uid, d };
    }
    let comp = null;
    if (canPost(v)) {
      comp = D.miniComposer({
        placeholder: mine ? _t('Reageer op je post…') : _t('Reageer of stel een vraag aan {0}…', p.name || _t('de maker')),
        value: v.draft['c:' + p.id] || '',
        onInput: (val) => { if (val) v.draft['c:' + p.id] = val; else delete v.draft['c:' + p.id]; },
        onSend: (text) => {
          if (v.edit?.pid === p.id) { const id = v.edit.id, keep = v.edit.keep || ''; return call({ action: 'edit', id: p.id, comment: id, text }).then(() => { v.edit = null; v.draft['c:' + p.id] = keep; paint(); }); }
          const rt = v.reply?.pid === p.id ? v.reply.id : undefined;
          return call({ action: 'comment', id: p.id, text, replyTo: rt }).then(() => { v.reply = null; v.toEnd = true; paint(); });
        }
      });
      comp.ta.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (v.edit || v.reply)) { e.preventDefault(); e.stopPropagation(); cancelCompose(v, p); } });
    }
    // zelfde balk boven de typbalk als in de gewone chat
    const cx = h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': _t('Annuleren'), onclick: () => cancelCompose(v, p) });
    const cbar = comp && v.edit?.pid === p.id ? h('div', { class: 'cbar' }, h('span', { class: 'cbar-ic', html: I.pencil }),
        h('span', { class: 'cbar-t' }, h('b', { text: _t('Reactie bewerken') }), h('small', { text: _t('Enter = opslaan · Esc = annuleren') })), cx)
      : comp && v.reply?.pid === p.id ? h('div', { class: 'cbar' }, h('span', { class: 'cbar-ic', html: I.reply }),
        h('span', { class: 'cbar-t' }, h('b', { text: _t('Reageren op {0}', v.reply.name) }), h('small', { text: v.reply.text })), cx) : null;
    const ae = document.activeElement, hadFocus = ae?.closest?.('.fo .composer') ? { s: ae.selectionStart, e: ae.selectionEnd } : null;
    const prev = v.el.querySelector('.fo-thread');
    const keep = prev && prev.dataset.pid === p.id ? { top: prev.scrollTop, atEnd: prev.scrollHeight - prev.scrollTop - prev.clientHeight < 80 } : null;
    list.dataset.pid = p.id;
    v.el.replaceChildren(h('div', { class: 'fo-post' }, head, list, cbar,
      comp ? comp.el : h('p', { class: 'fo-ro', text: _t('Je mag in dit kanaal niet schrijven. Stemmen kan wel.') })));
    if (v.toEnd || (keep && keep.atEnd && keep.top > 0)) { list.scrollTop = list.scrollHeight; v.toEnd = false; }
    else if (keep) list.scrollTop = keep.top;
    if (hadFocus && comp) {
      comp.ta.focus({ preventScroll: true });
      const L = comp.ta.value.length; try { comp.ta.setSelectionRange(Math.min(hadFocus.s ?? L, L), Math.min(hadFocus.e ?? L, L)); } catch {}
    }
    markRead();
  }

  return {
    open, close, setNotes,
    unread: (sid, cid) => notesOf(sid, cid).filter(telt).length,
    unreadAll: () => FO.notes.filter(telt).length,
    // v1.2.2: alle meldingen van één server weg (Alles als gelezen markeren)
    clearServer: (sid) => { const ids = notesOf(sid).map(n => n.id); if (!ids.length) return; FO.notes = FO.notes.filter(n => !ids.includes(n.id)); D.clearNotes?.(ids); D.onChange?.(); },
    viewing,
    isOpen: (sid, cid) => !!FO.view && FO.view.sid === sid && FO.view.cid === cid && !!FO.view.el?.isConnected,
    // van buitenaf (melding): een post openen in het scherm dat al open staat
    show: (id) => { if (!FO.view) return; select(id && id !== 'new' ? id : null); if (id === 'new') FO.view.sel = 'new'; paint(); },
    _state: FO
  };
}
