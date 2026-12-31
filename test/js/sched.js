import { _t } from './i18n.js?v=1.0.121';
/* v1.2.2 pb101: berichten inplannen (plusje links van de typbalk -> "Bericht inplannen").
   Je typt een bericht en kiest wanneer het verstuurd wordt (bijv. morgen 08:00). De server verstuurt het op dat moment, ook als je dan
   niet online bent (cron in pb_hooks/sched37.pb.js), met dezelfde controles als bij gewoon versturen. De ontvanger krijgt een gewone
   pushmelding (de Worker). Werkt in DM's en in tekstkanalen van servers.

   Lezen: collectie scheduledMessages (alleen je eigen). Schrijven: POST /api/schedule { action: create | update | delete }.
   Boven de typbalk staat een balkje als er in dit gesprek iets ingepland staat; daar kun je bewerken, meteen versturen of weghalen. */

const MIN_AHEAD = 60 * 1000, MAX_AHEAD = 30 * 24 * 3600 * 1000;
const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

export function createSched(D) {
  const { h, S, toast, fbErr, pbCall, db, collection, query, where, orderBy, limit, onSnapshot } = D;
  const me = () => S.me?.uid || '';
  const SC = { list: [], unsub: null, uid: '', status: new Map() };
  const enabled = () => (D.enabled ? !!D.enabled() : true);
  const pad = (n) => String(n).padStart(2, '0');

  /* ---------- tijden ---------- */
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  function whenLabel(ms) {
    const d = new Date(ms), now = new Date(), days = Math.round((dayStart(d) - dayStart(now)) / 864e5);
    const t = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (days === 0) return _t('vandaag om {0}', t);
    if (days === 1) return _t('morgen om {0}', t);
    if (days === 2) return _t('overmorgen om {0}', t);
    const opt = { weekday: 'short', day: 'numeric', month: 'short' };
    if (d.getFullYear() !== now.getFullYear()) opt.year = 'numeric';
    return d.toLocaleDateString('nl-NL', opt).replace('.', '') + _t(' om ') + t;
  }
  const dateVal = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const timeVal = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  function at(daysAhead, hh, mm = 0) { const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(hh, mm, 0, 0); return d; }
  function quick() {
    const now = new Date(), out = [];
    const inHour = new Date(Math.ceil((Date.now() + 3600e3) / 300e3) * 300e3);
    out.push([_t('Over 1 uur'), inHour]);
    if (now.getHours() < 19) out.push([_t('Vanavond 20:00'), at(0, 20)]);
    out.push([_t('Morgen 08:00'), at(1, 8)], [_t('Morgen 12:00'), at(1, 12)]);
    return out;
  }

  /* ---------- je ingeplande berichten (live) ---------- */
  function watch() {
    if (!enabled() || !me() || (SC.unsub && SC.uid === me())) return;
    SC.unsub?.(); SC.uid = me(); SC.list = []; SC.status.clear();
    let first = true;
    SC.unsub = onSnapshot(query(collection(db, 'scheduledMessages'), where('uid', '==', me()), orderBy('sendAt', 'asc'), limit(100)), snap => {
      SC.list = snap.docs.map(d => {
        const x = d.data() || {};
        return { id: d.id, kind: x.kind === 'dm' ? 'dm' : 'chan', chat: String(x.chat || ''), chan: String(x.chan || ''), text: String(x.text || ''), sendAt: +x.sendAt || 0,
          status: String(x.status || 'wait'), error: String(x.error || '') };
      });
      for (const it of SC.list) {
        const was = SC.status.get(it.id);
        if (!first && was === 'wait' && it.status === 'sent') toast(_t('Je ingeplande bericht is verstuurd{0}.', (D.targetName ? _t(' naar {0}', D.targetName(it)) : '')));
        if (!first && was === 'wait' && it.status === 'failed') toast(_t('Een ingepland bericht kon niet verstuurd worden: {0}', it.error));
        SC.status.set(it.id, it.status);
      }
      first = false;
      paintBar(); D.onChange?.();
    }, () => {});
  }
  function stop() { SC.unsub?.(); SC.unsub = null; SC.uid = ''; SC.list = []; SC.status.clear(); }

  // een gesprek: { kind: 'dm', chat } of { kind: 'chan', chan: '<sid>_<cid>' }
  const keyOf = (t) => (t.kind === 'dm' ? 'dm:' + t.chat : 'chan:' + t.chan);
  const forTarget = (t) => SC.list.filter(it => keyOf(it) === keyOf(t) && it.status !== 'sent');

  async function call(body) { return pbCall('/api/schedule', body); }

  /* ---------- het balkje boven de typbalk ---------- */
  function paintBar() {
    const bar = document.getElementById('schedBar'), t = D.current();
    if (!bar) return;
    const list = t ? forTarget(t) : [];
    if (!list.length) { bar.hidden = true; bar.replaceChildren(); return; }
    const wait = list.filter(x => x.status === 'wait'), bad = list.filter(x => x.status === 'failed');
    const parts = [];
    if (wait.length) parts.push((wait.length === 1 ? _t('1 bericht ingepland') : _t('{0} berichten ingepland', wait.length)) + ' · ' + whenLabel(wait[0].sendAt));
    if (bad.length) parts.push(bad.length === 1 ? _t('1 niet verstuurd') : _t('{0} niet verstuurd', bad.length));
    bar.hidden = false;
    bar.classList.toggle('bad', !!bad.length);
    bar.replaceChildren(h('button', { type: 'button', class: 'sched-chip', onclick: () => openList(t) },
      h('span', { class: 'sched-ic', html: CLOCK }), h('span', { text: parts.join(' · ') }), h('span', { class: 'sched-more', text: _t('Bekijken') })));
  }

  /* ---------- nieuw (of bewerken) ---------- */
  // t: het gesprek ({ kind, chat | chan, sid, name }); text: wat al in de typbalk stond; item: bestaand ingepland bericht (bewerken)
  function openNew(t, { text = '', item = null, onDone = null, back = null } = {}) {
    const ta = h('textarea', { class: 'inp sched-ta', rows: 4, maxlength: 2000, placeholder: _t('Typ je bericht…'), 'aria-label': _t('Bericht') });
    ta.value = item ? item.text : text;
    const start = item ? new Date(item.sendAt) : at(1, 8);
    const dIn = h('input', { class: 'inp', type: 'date', 'aria-label': _t('Datum'), min: dateVal(new Date()), max: dateVal(new Date(Date.now() + MAX_AHEAD)) });
    const tIn = h('input', { class: 'inp', type: 'time', 'aria-label': _t('Tijd'), step: 60 });
    dIn.value = dateVal(start); tIn.value = timeVal(start);
    const sum = h('p', { class: 'sched-sum' }), err = h('p', { class: 'err' });
    const chips = h('div', { class: 'chips sched-q' });
    const pick = () => { const [y, mo, d] = dIn.value.split('-').map(Number), [hh, mm] = (tIn.value || '').split(':').map(Number); if (!y || !mo || !d || !(hh >= 0) || !(mm >= 0)) return NaN; return new Date(y, mo - 1, d, hh, mm, 0, 0).getTime(); };
    const check = () => {
      const ms = pick();
      for (const c of chips.children) c.classList.toggle('on', +c.dataset.ms === ms);
      if (!isFinite(ms)) { sum.textContent = _t('Kies een datum en tijd.'); return null; }
      if (ms < Date.now() + MIN_AHEAD - 5000) { sum.textContent = _t('Kies een tijd minstens een minuut in de toekomst.'); sum.classList.add('bad'); return null; }
      if (ms > Date.now() + MAX_AHEAD) { sum.textContent = _t('Je kunt hooguit 30 dagen vooruit inplannen.'); sum.classList.add('bad'); return null; }
      sum.classList.remove('bad'); sum.textContent = _t('Wordt verstuurd {0}.', whenLabel(ms));
      return ms;
    };
    for (const [label, d] of quick()) chips.append(h('button', { type: 'button', class: 'chip-b', text: label, 'data-ms': String(d.getTime()), onclick: () => { dIn.value = dateVal(d); tIn.value = timeVal(d); check(); } }));
    dIn.addEventListener('input', check); tIn.addEventListener('input', check);
    const go = h('button', { class: 'glow', type: 'button', text: item ? _t('Opslaan') : _t('Inplannen') });
    go.onclick = async () => {
      err.textContent = '';
      let body = ta.value.trim();
      const ms = check();
      if (!body) { err.textContent = _t('Typ eerst een bericht.'); ta.focus(); return; }
      if (ms == null) return;
      go.disabled = true;
      try {
        body = await D.prepText(body);
        if (item) await call({ action: 'update', id: item.id, text: body, sendAt: ms });
        else {
          const req = { action: 'create', kind: t.kind, text: body, sendAt: ms };
          if (t.kind === 'dm') req.chat = t.chat;
          else { req.chan = t.chan; const mn = await D.mentions(t, body); if (mn) req.mentions = mn; }
          await call(req);
        }
        D.closeDialog();
        toast(_t('{0}Wordt verstuurd {1}.', (item ? _t('Opgeslagen. ') : _t('Ingepland. ')), whenLabel(ms)));
        onDone?.();
      } catch (e) { err.textContent = e?.message || fbErr(e); go.disabled = false; }
    };
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go.click(); } });
    D.openDialog(
      h('h3', { text: item ? _t('Ingepland bericht bewerken') : _t('Bericht inplannen') }),
      h('p', { class: 'sub', text: _t('Naar {0}', t.name) }),
      ta,
      h('label', { class: 'poll-lbl', text: _t('Wanneer versturen?') }),
      chips,
      h('div', { class: 'sched-when' }, dIn, tIn),
      sum, err,
      h('p', { class: 'hint', text: _t('Het bericht wordt op dat moment verstuurd, ook als je dan niet online bent. Hooguit 30 dagen vooruit.') }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: back ? _t('Terug') : _t('Annuleren'), onclick: () => (back ? back() : D.closeDialog()) }), go));
    check();
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
  }

  /* ---------- de lijst van één gesprek ---------- */
  function openList(t) {
    const box = h('div', { class: 'sched-list' });
    const paint = () => {
      const list = forTarget(t);
      if (!list.length) { box.replaceChildren(h('p', { class: 'hint', text: _t('Er staat in dit gesprek niets meer ingepland.') })); return; }
      box.replaceChildren(...list.map(it => {
        const bad = it.status === 'failed';
        const btn = (label, cls, run) => h('button', { type: 'button', class: cls, text: label, onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { await run(); } finally { if (b.isConnected) b.disabled = false; } } });
        const acts = bad
          ? [btn(_t('Opnieuw inplannen'), 'ghost sm', () => openNew(t, { text: it.text, onDone: () => call({ action: 'delete', id: it.id }).catch(() => {}), back: () => openList(t) })),
             btn(_t('Verwijderen'), 'ghost sm danger', () => remove(it, paint))]
          : [btn(_t('Bewerken'), 'ghost sm', () => openNew(t, { item: it, back: () => openList(t) })),
             btn(_t('Nu versturen'), 'ghost sm', () => sendNow(it, t)),
             btn(_t('Verwijderen'), 'ghost sm danger', () => remove(it, paint))];
        return h('div', { class: 'sched-it' + (bad ? ' bad' : '') },
          h('div', { class: 'sched-when-l' }, h('span', { class: 'sched-ic', html: CLOCK }), h('b', { text: bad ? _t('Niet verstuurd') : whenLabel(it.sendAt) })),
          h('p', { class: 'sched-txt', text: it.text }),
          bad ? h('p', { class: 'err', text: it.error || _t('Onbekende fout.') }) : null,
          h('div', { class: 'sched-acts' }, ...acts));
      }));
    };
    paint();
    D.openDialog(h('h3', { text: _t('Ingeplande berichten') }), h('p', { class: 'sub', text: (t.kind === 'dm' ? _t('Met ') : _t('In ')) + t.name }), box,
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: () => D.closeDialog() }),
        h('button', { class: 'glow', type: 'button', text: _t('Nieuw bericht inplannen'), onclick: () => openNew(t, { back: () => openList(t) }) })));
  }
  async function remove(it, after) {
    try { await call({ action: 'delete', id: it.id }); SC.list = SC.list.filter(x => x.id !== it.id); paintBar(); after?.(); toast(_t('Ingepland bericht verwijderd.')); }
    catch (e) { toast(e?.message || fbErr(e)); }
  }
  // eerst bij de server weghalen (dan kan de server het niet ook nog versturen), dan zelf versturen. Mislukt dat: weer inplannen.
  async function sendNow(it, t) {
    try { await call({ action: 'delete', id: it.id }); }
    catch (e) { toast(e?.message || fbErr(e)); return; }
    SC.list = SC.list.filter(x => x.id !== it.id); paintBar();
    try { await D.sendNow(t, it.text); D.closeDialog(); toast(_t('Verstuurd.')); }
    catch (e) {
      toast(e?.message || fbErr(e));
      const req = { action: 'create', kind: t.kind, text: it.text, sendAt: Math.max(it.sendAt, Date.now() + 2 * MIN_AHEAD) };
      if (t.kind === 'dm') req.chat = t.chat; else req.chan = t.chan;
      call(req).catch(() => {});
    }
  }

  return { watch, stop, openNew, openList, paintBar, whenLabel, ICON: CLOCK };
}
