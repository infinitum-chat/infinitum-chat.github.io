import { _t, _ta } from './i18n.js?v=1.0.108';
/* v1.2.2 pb97: polls in serverkanalen.
   Iemand die in een kanaal mag schrijven maakt een poll (knop naast de fotoknop in de typbalk): een vraag met 2 tot 10 opties.
   Iedereen die het kanaal ziet kan stemmen; de uitslag werkt live bij. Per poll kies je:
   - anoniem stemmen (niemand ziet wie op wat stemde, de aantallen wel);
   - stem achteraf aanpassen of weghalen (standaard aan);
   - meerdere keuzes;
   - een looptijd (daarna sluit hij vanzelf).
   De maker en het team kunnen de poll sluiten of verwijderen (rechtermuisknop, of het menuknopje op de poll).

   Lezen: servers/<sid>/channels/<cid>/polls via pb.js (collectie polls, zelfde leesregel als kanaalberichten), en je eigen stemmen
   (collectie pollVotes, alleen je eigen records zijn leesbaar). Schrijven: alleen POST /api/poll (pb_hooks/lib/polls25.js). */
import { zsrect } from './zoom.js?v=1.2.21';
import { zeker } from './zeker.js?v=1.0.37';   // v1.2.3: GUI-schaal (menu's krijgen schermcoördinaten)

export function createPolls(D) {
  const { h, S, I, toast, fbErr, avatar, pbCall, db, collection, query, where, orderBy, limit, onSnapshot } = D;
  const me = () => S.me?.uid || '';
  const PV = { unsub: null, mine: new Map(), docs: new Map(), uid: '' };   // jouw stemmen: poll-id -> [optie-id]
  const HOURS = [_ta([0, 'Geen (blijft open)'], 1), _ta([1, '1 uur'], 1), _ta([4, '4 uur'], 1), _ta([8, '8 uur'], 1), _ta([24, '1 dag'], 1), _ta([72, '3 dagen'], 1), _ta([168, '1 week'], 1)];
  const MAX_OPTS = 10;
  const jp = (v, d) => { if (v && typeof v === 'object') return v; try { const j = JSON.parse(v || ''); return j == null ? d : j; } catch { return d; } };
  const enabled = () => (D.enabled ? !!D.enabled() : true);

  async function call(body) {
    try { return await pbCall('/api/poll', body); }
    catch (e) { toast(fbErr(e)); throw e; }
  }

  /* ---------- jouw eigen stemmen (live, zodat je keuze klopt op al je apparaten) ---------- */
  function watchMine() {
    if (!enabled() || !me() || (PV.unsub && PV.uid === me())) return;
    PV.unsub?.(); PV.mine.clear(); PV.docs.clear(); PV.uid = me();
    PV.unsub = onSnapshot(query(collection(db, 'pollVotes'), where('uid', '==', me()), orderBy('at', 'desc'), limit(300)), snap => {
      for (const ch of snap.docChanges()) {
        // bij 'removed' geeft de snapshot geen data meer: onthoud daarom welk stem-record bij welke poll hoort
        const d = ch.doc.data() || {}, pid = d.poll || PV.docs.get(ch.doc.id);
        if (!pid) continue;
        if (ch.type === 'removed') { PV.mine.delete(pid); PV.docs.delete(ch.doc.id); }
        else { PV.mine.set(pid, jp(d.choice, [])); PV.docs.set(ch.doc.id, pid); }
      }
      D.onChange?.();
    }, () => {});
  }
  function stop() { PV.unsub?.(); PV.unsub = null; PV.mine.clear(); PV.docs.clear(); PV.uid = ''; }

  /* ---------- de polls van één kanaal ---------- */
  function watchChannel(sid, cid, onPolls) {
    if (!enabled()) return () => {};
    watchMine();
    const polls = new Map();
    return onSnapshot(query(collection(db, 'servers', sid, 'channels', cid || 'general', 'polls'), orderBy('createdAt', 'desc'), limit(40)), snap => {
      for (const ch of snap.docChanges()) {
        if (ch.type === 'removed') polls.delete(ch.doc.id);
        else polls.set(ch.doc.id, norm(ch.doc.id, ch.doc.data()));
      }
      onPolls(polls);
    }, () => {});
  }
  function norm(id, d) {
    return { id, uid: d.uid, name: d.name, question: d.question || '', options: jp(d.options, []), counts: jp(d.counts, {}), voters: jp(d.voters, {}),
      total: +d.total || 0, anon: !!d.anon, change: !!d.change, multi: !!d.multi, closed: !!d.closed, endsAt: +d.endsAt || 0, createdAt: +d.createdAt || 0 };
  }
  const isOpen = (p) => !p.closed && !(p.endsAt && Date.now() >= p.endsAt);
  const left = (ms) => {
    const m = Math.ceil(ms / 60000);
    if (m < 60) return m + _t(' min');
    const u = Math.round(m / 60); if (u < 48) return u + _t(' uur');
    return Math.round(u / 24) + _t(' dagen');
  };

  /* ---------- de kaart in de chat ---------- */
  // ctx = { s, ch, canMod: bool } ; geeft een element terug (de app zet het tussen de berichten op tijd van aanmaken)
  function card(p, ctx) {
    const mine = PV.mine.get(p.id) || [], voted = mine.length > 0, open = isOpen(p);
    const canVote = open && (!voted || p.change);
    const own = p.uid === me(), manage = own || !!ctx?.canMod;
    const max = Math.max(0, ...p.options.map(o => +p.counts[o.id] || 0));
    const sel = new Set(mine);   // bij meerdere keuzes: wat je nu aangevinkt hebt (nog niet verstuurd)
    let busy = false;
    const el = h('div', { class: 'poll' + (open ? '' : ' closed'), 'data-poll': p.id });
    const send = async (choice) => {
      if (busy) return; busy = true; el.classList.add('busy');
      try { const r = await call({ action: 'vote', id: p.id, choice }); PV.mine.set(p.id, r?.mine || choice); if (!choice.length) PV.mine.delete(p.id); D.onChange?.(); }
      catch { /* melding staat al in beeld */ }
      busy = false; el.classList.remove('busy');
    };
    const multiBtn = p.multi && canVote ? h('button', { type: 'button', class: 'btn-ok sm poll-go', text: voted ? _t('Stem aanpassen') : _t('Stemmen'), disabled: true,
      onclick: () => send([...sel]) }) : null;
    const sameAsMine = () => sel.size === mine.length && mine.every(x => sel.has(x));
    const rows = p.options.map(o => {
      const n = +p.counts[o.id] || 0, pct = p.total ? Math.round(n / p.total * 100) : 0, chosen = sel.has(o.id), win = !open && n > 0 && n === max;
      const who = !p.anon && Array.isArray(p.voters[o.id]) ? p.voters[o.id] : [];
      const row = h('button', {
        type: 'button', class: 'poll-opt' + (chosen ? ' on' : '') + (win ? ' win' : ''), role: p.multi ? 'checkbox' : 'radio', 'aria-checked': String(chosen),
        disabled: !canVote, style: `--w:${p.total ? Math.max(n ? 3 : 0, n / p.total * 100) : 0}%`,
        title: canVote ? (p.multi ? _t('Aan- of uitvinken') : _t('Stem op deze optie')) : open ? _t('Je hebt gestemd') : _t('Deze poll is gesloten'),
        onclick: () => {
          if (!canVote) return;
          if (p.multi) { chosen ? sel.delete(o.id) : sel.add(o.id); row.classList.toggle('on', sel.has(o.id)); row.setAttribute('aria-checked', String(sel.has(o.id))); if (multiBtn) multiBtn.disabled = !sel.size || sameAsMine(); return; }
          if (mine.length === 1 && mine[0] === o.id) return;
          send([o.id]);
        }
      },
        h('span', { class: 'poll-bar', 'aria-hidden': 'true' }),
        h('span', { class: 'poll-mark', 'aria-hidden': 'true', html: chosen ? I.check : '' }),
        h('span', { class: 'poll-t', text: o.t }),
        who.length ? h('span', { class: 'poll-who', title: who.map(u => D.nameOf(u)).join(', ') }, ...who.slice(0, 3).map(u => avatar(u, D.nameOf(u), 18, true))) : null,
        h('span', { class: 'poll-n' }, h('b', { text: pct + '%' }), h('small', { text: String(n) })));
      return row;
    });
    const meta = [p.total === 1 ? _t('1 stem') : p.total + _t(' stemmen')];
    if (p.anon) meta.push('anoniem');
    if (p.multi) meta.push('meerdere keuzes');
    if (!open) meta.push(p.closed ? 'gesloten' : 'afgelopen');
    else if (p.endsAt) meta.push(_t('sluit over {0}', left(p.endsAt - Date.now())));
    if (open && voted && !p.change) meta.push(_t('je stem staat vast'));
    const undo = open && voted && p.change ? h('button', { type: 'button', class: 'linkish', text: _t('Stem weghalen'), onclick: () => send([]) }) : null;
    const more = manage ? h('button', { type: 'button', class: 'icon-btn poll-more', html: I.more, title: _t('Meer'), 'aria-label': _t('Meer opties voor deze poll'),
      onclick: (e) => { e.stopPropagation(); const r = zsrect(e.currentTarget); menu(r.left, r.bottom + 4); } }) : null;
    const menu = (x, y) => D.openCtx(x, y, [
      open ? { icon: I.lock, label: _t('Poll sluiten'), run: () => call({ action: 'close', id: p.id }).then(() => toast(_t('De poll is gesloten.'))).catch(() => {}) } : null,
      { icon: I.trash, label: _t('Poll verwijderen'), danger: true, run: async () => { if (await zeker(_t('Deze poll verwijderen? De stemmen gaan ook weg.'), _t('Verwijderen'))) call({ action: 'delete', id: p.id }).catch(() => {}); } },
    ].filter(Boolean));
    if (manage) el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY); });
    el.append(
      h('div', { class: 'poll-head' },
        h('span', { class: 'poll-ic', html: ICON }),
        h('span', { class: 'poll-by' }, h('b', { text: _t('Poll') }), h('small', { text: _t('van {0} · {1}', (p.name || _t('iemand')), D.tf.format(new Date(p.createdAt || Date.now()))) })),
        more),
      h('h4', { class: 'poll-q', text: p.question }),
      h('div', { class: 'poll-opts', role: p.multi ? 'group' : 'radiogroup', 'aria-label': p.question }, ...rows),
      h('div', { class: 'poll-foot' }, h('small', { text: meta.join(' · ') }), h('span', { class: 'grow' }), undo, multiBtn));
    return el;
  }
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';

  /* ---------- nieuwe poll ---------- */
  function openCreate(sid, cid, chName) {
    const q = h('input', { class: 'inp', maxlength: 300, placeholder: _t('Stel je vraag, bijv. "Wanneer spreken we af?"') });
    const list = h('div', { class: 'poll-new-opts' });
    const err = h('p', { class: 'err' });
    const addBtn = h('button', { type: 'button', class: 'ghost sm', text: _t('+ Optie toevoegen') });
    const opt = (val = '') => {
      const inp = h('input', { class: 'inp', maxlength: 80, placeholder: _t('Optie'), value: val });
      const row = h('div', { class: 'poll-new-row' }, h('span', { class: 'poll-new-dot', 'aria-hidden': 'true' }), inp,
        h('button', { type: 'button', class: 'icon-btn sm', html: I.x, title: _t('Optie weghalen'), 'aria-label': _t('Optie weghalen'), onclick: () => { if (list.children.length > 2) { row.remove(); paint(); } } }));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const rows = [...list.children]; const i = rows.indexOf(row); if (i === rows.length - 1 && rows.length < MAX_OPTS) { list.append(opt()); paint(); } rows[i + 1]?.querySelector('input')?.focus() || list.lastElementChild?.querySelector('input')?.focus(); } });
      return row;
    };
    const paint = () => {
      const n = list.children.length;
      addBtn.hidden = n >= MAX_OPTS;
      list.querySelectorAll('.poll-new-row').forEach((r, i) => { r.querySelector('input').placeholder = _t('Optie {0}', (i + 1)); r.querySelector('button').disabled = n <= 2; });
    };
    list.append(opt(), opt());
    addBtn.onclick = () => { if (list.children.length < MAX_OPTS) { list.append(opt()); paint(); list.lastElementChild.querySelector('input').focus(); } };
    paint();
    const st = { anon: false, change: true, multi: false };
    const hours = h('select', { class: 'inp poll-hours', 'aria-label': _t('Looptijd') }, ...HOURS.map(([v, t]) => h('option', { value: String(v), text: t, selected: v === 24 })));
    const go = h('button', { type: 'button', class: 'glow', text: _t('Poll plaatsen') });
    go.onclick = async () => {
      err.textContent = '';
      const options = [...list.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
      if (!q.value.trim()) { err.textContent = _t('Stel eerst een vraag.'); q.focus(); return; }
      if (new Set(options.map(o => o.toLowerCase())).size < 2) { err.textContent = _t('Geef minstens twee verschillende opties.'); return; }
      go.disabled = true; go.textContent = _t('Plaatsen…');
      try {
        await pbCall('/api/poll', { action: 'create', server: sid, panel: cid || 'general', question: q.value, options, anon: st.anon, change: st.change, multi: st.multi, hours: +hours.value });
        D.closeDialog(); toast(_t('Je poll staat in #{0}.', (chName || _t('het kanaal'))));
      } catch (e) { err.textContent = fbErr(e); go.disabled = false; go.textContent = _t('Poll plaatsen'); }
    };
    D.openDialog(
      h('h3', {}, h('span', { class: 'poll-ic big', html: ICON }), _t(' Nieuwe poll')),
      h('p', { class: 'sub', text: _t('Iedereen die #{0} ziet kan stemmen. De uitslag werkt live bij.', chName || _t('dit kanaal')) }),
      h('label', { class: 'set-lbl poll-lbl', text: _t('Vraag') }), q,
      h('label', { class: 'set-lbl poll-lbl', text: _t('Opties') }), list, addBtn,
      h('label', { class: 'set-lbl poll-lbl', text: _t('Instellingen') }),
      h('div', { class: 'poll-new-set' },
        D.tgl(_t('Anoniem stemmen'), _t('Niemand ziet wie op wat stemde, alleen de aantallen.'), st.anon, v => { st.anon = v; }),
        D.tgl(_t('Stem aanpassen'), _t('Leden mogen hun stem achteraf veranderen of weghalen.'), st.change, v => { st.change = v; }),
        D.tgl(_t('Meerdere keuzes'), _t('Leden mogen meer dan één optie kiezen.'), st.multi, v => { st.multi = v; }),
        h('label', { class: 'poll-new-h' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Looptijd') }), h('small', { text: _t('Daarna sluit de poll vanzelf.') })), hours)),
      err,
      h('div', { class: 'dlg-actions' }, h('button', { type: 'button', class: 'ghost', text: _t('Annuleren'), onclick: D.closeDialog }), go));
    setTimeout(() => q.focus(), 30);
  }

  return { watchChannel, watchMine, stop, card, openCreate, isOpen, ICON, _state: PV };
}
