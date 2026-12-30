import { _t } from './i18n.js?v=1.0.115';
/* De Feed: je openbare of privéprofiel uitzetten en dan kiezen wat er met de posts gebeurt (pb393, st.v >= 17; server: lib/feedleeg393.js). Hoort bij js/feed.js, dat alles geeft wat hier nodig is (C).
   - telt(prv)          wat er op dat profiel staat: { n, nh, np, vast }
   - vraag(prv, q, v)   het venster met de keuzes. v = zo worden je profielen bij het bevestigen, zonder v staat het profiel al uit en ruim je op wat er nog staat
   Het profiel gaat eerst uit, daarna pas verhuizen of verdwijnen de posts. Stopt het halverwege, dan blijft de rest verborgen bewaard. */
export function createLeeg(X, C) {
  const { h, toast } = X, { api, st, nr, fout, IC, me } = C, kan = () => st().v > 16, telt = (prv) => api('leeglijst', { prv }), iets = (q) => q.n + q.nh + q.np > 0;
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, KIES_IC = P('<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M8 12.300l2.800 2.800L16 9.500"/>');
  const posts = (n) => (n === 1 ? _t('1 post') : _t('{0} posts', nr(n))), wat = (q) => [q.n ? posts(q.n) : '', q.nh ? _t('{0} herplaatst', nr(q.nh)) : '', q.np ? _t('{0} gepland', nr(q.np)) : ''].filter(Boolean).join(', ');
  const samen = (n) => (n === 1 ? _t('1 post maakte je samen met iemand. Die kan niet mee en blijft verborgen bewaard.') : _t('{0} posts maakte je samen met iemand. Die kunnen niet mee en blijven verborgen bewaard.', nr(n)));
  const klaar = () => { C.vers(); if (C.hier()) C.teken(); }, weg = (ids) => ids.forEach((id) => { const p = st().p.get(id); if (p) C.vergeet(p); });

  function vraag(prv, q, v) {
    let k = '', bezig = false; const naar = prv ? _t('Iedereen op de Feed kan ze dan zien. De hartjes en reacties beginnen opnieuw.') : _t('Alleen de volgers die je goedkeurde, zien ze dan nog.');
    const S = [['verplaats', IC.her, prv ? _t('Allemaal naar je openbare profiel') : _t('Allemaal naar je privéprofiel'), naar + (q.vast ? ' ' + samen(q.vast) : '')], q.n ? ['kies', KIES_IC, _t('Alleen bepaalde posts'), _t('Kies zelf welke je verplaatst of verwijdert.')] : null, ['weg', X.I.trash, _t('Allemaal verwijderen'), _t('Ze gaan voorgoed weg, met alles wat erbij hoort.')], v ? ['bewaar', IC.oog, _t('Verborgen bewaren'), _t('Niemand ziet ze. Zet je het profiel weer aan, dan staan ze er weer.')] : null].filter(Boolean);
    const lijst = h('div', { class: 'fd-lk', role: 'radiogroup', 'aria-label': _t('Wat wil je met de posts?') }), ja = h('button', { class: 'glow', type: 'button', disabled: true, text: v ? _t('Uitzetten') : _t('Doorgaan') }), uit = h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Annuleren') });
    const kiesS = (x, focus) => { if (bezig) return; k = x; ja.disabled = false; ja.className = x === 'weg' ? 'fd-rood' : 'glow'; ja.textContent = x === 'weg' ? _t('Allemaal verwijderen') : x === 'verplaats' ? _t('Verplaatsen') : x === 'kies' ? _t('Posts kiezen') : _t('Uitzetten'); [...lijst.children].forEach((e, i) => { const aan = S[i][0] === x; e.setAttribute('aria-checked', String(aan)); e.tabIndex = aan ? 0 : -1; if (aan && focus) e.focus(); }); };
    lijst.append(...S.map(([id, ic, t, d], i) => h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: i ? -1 : 0, onclick: () => kiesS(id), onkeydown: (e) => { const s = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); kiesS(S[(i + s + S.length) % S.length][0], true); } } }, h('i', { html: ic }), h('span', {}, h('b', { text: t }), h('small', { text: d })))));
    ja.onclick = async () => {
      if (bezig || !k) return; bezig = true; ja.disabled = true; uit.disabled = true; lijst.classList.add('vast');
      try {
        if (v) { await C.zetProf(v); v = null; }
        if (k === 'kies') { if (lijst.isConnected) await kiezen(prv); return; } if (k === 'bewaar') { toast(_t('Je posts blijven verborgen bewaard.')); X.closeDialog(); return; }
        let over = 0, n = 0, r; do { r = await api('leeg', { prv, doe: k, over }); over = r.over; n += r.n; if (r.nog) ja.textContent = _t('Bezig: {0} van {1}', nr(n + over), nr(q.n)); } while (r.nog);
        weg([...st().p.values()].filter((p) => p.uid === me() && !!p.prv === prv && !p.mk && !p.mw).map((p) => p.id)); klaar(); if (lijst.isConnected) X.closeDialog();
        toast(k === 'weg' ? _t('Alles van dat profiel is verwijderd.') : prv ? _t('Alles staat nu op je openbare profiel.') : _t('Alles staat nu op je privéprofiel.'));
      } catch (e) { toast(fout(e)); klaar(); bezig = false; ja.disabled = false; uit.disabled = false; lijst.classList.remove('vast'); kiesS(k); }
    };
    X.openDialog(h('h3', { text: _t('Wat wil je met de posts?') }), h('p', { class: 'sub' }, v ? (prv ? _t('Je zet je privéprofiel uit. Daar staat nog op: {0}.', wat(q)) : _t('Je zet je openbare profiel uit. Daar staat nog op: {0}.', wat(q))) : prv ? _t('Je privéprofiel staat uit. Verborgen bewaard: {0}.', wat(q)) : _t('Je openbare profiel staat uit. Verborgen bewaard: {0}.', wat(q))), lijst, h('div', { class: 'dlg-actions' }, uit, ja)); X.dlgKlas('fd-mkd');
  }

  /* zelf kiezen: tik posts aan en verplaats of verwijder ze. Wat je laat staan, blijft verborgen bewaard */
  async function kiezen(prv) {
    const eerst = await api('leeglijst', { prv, posts: true }), kies = new Set(), over = new Set(); let l = C.zet(eerst.posts), meer = eerst.meer, laadt = false, bezig = false, zeker = 0;
    const rs = h('div', { class: 'fd-rs' }), vak = h('div', { class: 'fd-lv' }, rs), wk = h('button', { class: 'fd-rood', type: 'button' }), vk = h('button', { class: 'glow', type: 'button' }), dk = h('button', { class: 'ghost', type: 'button', text: _t('Klaar'), onclick: X.closeDialog }), tip = h('p', { class: 'hint fd-kt' });
    const knoppen = () => { clearTimeout(zeker); zeker = 0; const n = kies.size; wk.disabled = vk.disabled = !n || bezig; wk.textContent = n ? _t('Verwijderen ({0})', nr(n)) : _t('Verwijderen'); vk.textContent = n ? _t('Verplaatsen ({0})', nr(n)) : _t('Verplaatsen'); };
    const tegel = (p) => { const e = C.tegel(p); e.setAttribute('aria-pressed', 'false'); e.append(h('i', { class: 'fd-vink', html: IC.vink })); return e; };
    rs.addEventListener('click', (e) => { const t = e.target.closest('.fd-tg'); if (!t) return; e.preventDefault(); e.stopPropagation(); if (bezig) return; const id = t.dataset.fp, aan = !kies.has(id); if (aan) kies.add(id); else kies.delete(id); t.setAttribute('aria-pressed', String(aan)); knoppen(); }, true);   // vóór de tegel zelf: die zou de post openen
    const verder = async () => { if (!meer || laadt || !vak.isConnected) return; laadt = true; try { const r = await api('leeglijst', { prv, posts: true, voor: l.length ? l[l.length - 1].at : 0 }), n = C.zet(r.posts); l.push(...n); meer = r.meer; rs.append(...n.map(tegel)); } catch (e) { toast(fout(e)); } laadt = false; };
    vak.addEventListener('scroll', () => { if (vak.scrollTop + vak.clientHeight > vak.scrollHeight - 400) verder(); }, { passive: true });
    const doe = async (wat) => {
      if (bezig || !kies.size) return; bezig = true; knoppen(); let ids = [...kies], n = 0;
      try {
        while (ids.length) {
          const r = await api('leeg', { prv, doe: wat, ids: ids.slice(0, 100) }); n += r.n; const af = new Set([...r.klaar, ...r.bleef]); if (!af.size) throw new Error(_t('Dat lukte niet. Probeer het opnieuw.')); ids = ids.filter((id) => !af.has(id));
          for (const id of af) kies.delete(id); for (const id of r.bleef) { over.add(id); rs.querySelector(`[data-fp="${CSS.escape(id)}"]`)?.setAttribute('aria-pressed', 'false'); }
          const w = new Set(r.klaar); l = l.filter((p) => !w.has(p.id)); weg(r.klaar);
        }
        if (n) toast(wat === 'weg' ? (n === 1 ? _t('Post verwijderd.') : _t('{0} posts verwijderd.', nr(n))) : prv ? (n === 1 ? _t('De post staat nu op je openbare profiel.') : _t('{0} posts staan nu op je openbare profiel.', nr(n))) : n === 1 ? _t('De post staat nu op je privéprofiel.') : _t('{0} posts staan nu op je privéprofiel.', nr(n)));
      } catch (e) { toast(fout(e)); }
      bezig = false; knoppen(); klaar(); if (over.size) tip.textContent = samen(over.size); if (!vak.isConnected) return; if (vak.scrollHeight < vak.clientHeight + 400) await verder(); if (!l.length && !meer && vak.isConnected) X.closeDialog();
    };
    vk.onclick = () => doe('verplaats'); wk.onclick = () => { if (zeker) { doe('weg'); return; } knoppen(); wk.textContent = _t('Echt verwijderen?'); zeker = setTimeout(knoppen, 4000); };
    tip.textContent = prv ? _t('Verplaats je ze, dan kan iedereen op de Feed ze zien. De hartjes en reacties beginnen opnieuw.') : _t('Verplaats je ze, dan zien alleen de volgers die je goedkeurde ze nog.'); rs.append(...l.map(tegel)); knoppen();
    X.openDialog(h('h3', { text: prv ? _t('Posts van je privéprofiel') : _t('Posts van je openbare profiel') }), h('p', { class: 'sub', text: _t('Tik posts aan om ze te verplaatsen of te verwijderen. Wat je laat staan, blijft verborgen bewaard.') }), vak, tip, h('div', { class: 'dlg-actions fd-la' }, dk, wk, vk)); X.dlgKlas('fd-mkd');
  }
  return { kan, telt, iets, vraag, wat };
}
