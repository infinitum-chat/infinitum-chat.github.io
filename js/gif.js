import { _t } from './i18n.js?v=1.0.132';
/* v1.2.2 pb101: GIF's in de chat (tabblad "GIF" in de emoji-kiezer).
   Zoeken gaat via de Worker (POST /gif), zodat de GIPHY-sleutel geheim blijft; de Worker bewaart de resultaten een tijdje (de gratis
   GIPHY-sleutel mag maar 100 aanvragen per uur voor iedereen samen). De plaatjes zelf komen rechtstreeks van media.giphy.com.
   Een GIF versturen = een gewoon fotobericht met een GIPHY-adres (image { url, w, h }) en de tekst GIF_TEXT; de server keurt alleen
   adressen van media.giphy.com goed (rules7.js). Favorieten staan bij je account (collectie gifFavs, POST /api/gif-fav), dus op al je apparaten. */

export const GIF_TEXT = '🎞️ GIF';
const RE = /^https:\/\/(?:media[0-4]?|i)\.giphy\.com\/media\/([A-Za-z0-9]{5,40})\/(?:giphy|200|200w|giphy-downsized)\.(?:gif|webp)$/;
export const isGifUrl = (u) => typeof u === 'string' && RE.test(u);
export const gifUrl = (id, size = '200') => `https://media.giphy.com/media/${id}/${size}.webp`;
/** pb274: het GIPHY-id uit het adres van een verstuurde GIF ('' als het geen GIPHY-GIF is) */
export const gifIdOf = (u) => { const m = typeof u === 'string' ? u.match(RE) : null; return m ? m[1] : ''; };
/** pb274: vaste code van een zelf geüploade GIF (zelfde als uploadId in de server, lib/gif37.js) */
export function uploadId(u) {
  let a = 0, b = 0;
  for (let i = 0; i < u.length; i++) { const c = u.charCodeAt(i); a = (a * 31 + c) % 4294967291; b = (b * 131 + c) % 4294967279; }
  return 'u' + a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1.03 6-5.38-2.83-5.38 2.83 1.03-6L3.3 9.6l6-.9z"/></svg>';

export function createGifs(D) {
  const { h, S, toast, pbCall, db, collection, query, where, orderBy, limit, onSnapshot } = D;
  const me = () => S.me?.uid || '';
  const FAV = { list: [], ids: new Set(), unsub: null, uid: '', busy: new Set() };
  const CACHE = new Map();
  const panes = new Set();   // open panelen (om de sterretjes bij te werken)
  // pb274: een zelf geüploade GIF (Cloudinary of de Worker, eindigt op .gif); D.safeMedia keurt het adres goed
  const isUpGif = (u) => typeof u === 'string' && /\.gif$/i.test(u) && !!(D.safeMedia && D.safeMedia(u)) && !RE.test(u);
  const keyOf = (u) => gifIdOf(u) || (isUpGif(u) ? uploadId(u) : '');
  const srcOf = (g, size) => (g.url ? g.url : gifUrl(g.id, size));

  /* ---------- favorieten (live) ---------- */
  function watchFavs() {
    if (!me() || (FAV.unsub && FAV.uid === me())) return;
    FAV.unsub?.(); FAV.uid = me(); FAV.list = []; FAV.ids.clear();
    FAV.unsub = onSnapshot(query(collection(db, 'gifFavs'), where('uid', '==', me()), orderBy('at', 'desc'), limit(200)), snap => {
      FAV.list = snap.docs.map(d => { const x = d.data() || {}; return { id: String(x.gid || ''), w: +x.w || 0, h: +x.h || 0, t: String(x.title || ''), url: String(x.url || '') }; })
        .filter(g => g.url ? isUpGif(g.url) && uploadId(g.url) === g.id : RE.test(gifUrl(g.id)));   // pb274: ook zelf geüploade GIF's
      FAV.ids = new Set(FAV.list.map(g => g.id));
      changed();
    }, () => {});
  }
  // pb274: de sterretjes in het paneel en bij de GIF's in de chat bijwerken
  function changed() {
    for (const p of panes) p.favChanged();
    for (const b of document.querySelectorAll('.gif-fav-btn')) paintMsgStar(b);
  }
  function paintMsgStar(b) {
    const on = FAV.ids.has(b.dataset.gid), t = on ? _t("Uit je favoriete GIF's halen") : _t("Aan je favoriete GIF's toevoegen");
    b.classList.toggle('on', on); b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', String(on));
  }
  /** pb274: sterretje bij een verstuurde GIF in de chat (net als emoji reageren en reageren bij het bericht) */
  function msgStar(img) {
    const id = keyOf(img && img.url); if (!id || !me()) return null;
    const up = !gifIdOf(img.url);   // pb274: zelf geüpload
    watchFavs();
    const b = h('button', { class: 'icon-btn gif-fav-btn', type: 'button', html: STAR });
    b.dataset.gid = id; paintMsgStar(b);
    b.addEventListener('click', (e) => { e.stopPropagation(); toggleFav({ id, w: +img.w || 0, h: +img.h || 0, t: '', ...(up ? { url: img.url } : {}) }); });
    return b;
  }
  const isFav = (u) => { const id = keyOf(u); return !!id && FAV.ids.has(id); };
  const canFav = (u) => !!keyOf(u);   // pb274: GIPHY of zelf geüpload
  function toggleFromUrl(img) { const id = keyOf(img && img.url); if (id) toggleFav({ id, w: +img.w || 0, h: +img.h || 0, t: '', ...(gifIdOf(img.url) ? {} : { url: img.url }) }); }
  function stop() { FAV.unsub?.(); FAV.unsub = null; FAV.uid = ''; FAV.list = []; FAV.ids.clear(); }
  async function toggleFav(g) {
    if (FAV.busy.has(g.id)) return;
    const on = FAV.ids.has(g.id);
    FAV.busy.add(g.id);
    // meteen tonen; de live lijst zet het daarna goed
    if (on) { FAV.ids.delete(g.id); FAV.list = FAV.list.filter(x => x.id !== g.id); } else { FAV.ids.add(g.id); FAV.list = [g, ...FAV.list]; }
    changed();
    try { await pbCall('/api/gif-fav', on ? { action: 'remove', id: g.id } : g.url ? { action: 'add', url: g.url, w: g.w, h: g.h } : { action: 'add', id: g.id, w: g.w, h: g.h, title: g.t || '' }); if (!on) toast(_t('Toegevoegd aan je favoriete GIF\'s.')); }
    catch (e) {
      if (g.url && !on && /Ongeldige GIF/.test(e?.nl || e?.message || '')) e = new Error(_t('Zelf geüploade GIF\'s bewaren kan nog niet: de server moet eerst bijgewerkt worden (pb274).'));
      if (on) { FAV.ids.add(g.id); FAV.list = [g, ...FAV.list]; } else { FAV.ids.delete(g.id); FAV.list = FAV.list.filter(x => x.id !== g.id); }
      changed();
      toast(e?.message || _t('Dat lukte niet.'));
    }
    FAV.busy.delete(g.id);
  }

  /* ---------- zoeken via de Worker ---------- */
  async function search(q, offset = 0) {
    const key = q + '|' + offset, hit = CACHE.get(key);
    if (hit && hit.until > Date.now()) return hit.data;
    const base = D.workerUrl();
    if (!base) throw new Error(_t("GIF's zijn nog niet ingesteld."));
    const r = await fetch(base + '/gif', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await D.token() }, body: JSON.stringify({ q, offset }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.ok === false) throw new Error(j?.reason || _t("GIF's laden mislukt. Probeer het later opnieuw."));
    const data = { list: (j.list || []).filter(g => g && RE.test(gifUrl(g.id)) && g.w > 0 && g.h > 0), next: j.next ?? null };
    if (CACHE.size > 120) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(key, { until: Date.now() + (q ? 30 : 10) * 60000, data });
    return data;
  }

  /* ---------- het paneel in de emoji-kiezer ---------- */
  // onSend(g) verstuurt de GIF; close() sluit de kiezer
  function panel({ onSend, close, touch = false }) {
    const q = h('input', { type: 'search', class: 'em-q', name: 'gif-zoek', placeholder: _t("Zoek GIF's…"), 'aria-label': _t("Zoek GIF's"), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-form-type': 'other' });
    const tabT = h('button', { type: 'button', class: 'gif-tab on', text: _t('Populair') });
    const tabF = h('button', { type: 'button', class: 'gif-tab', html: _t('{0}<span>Favorieten</span>', STAR) });
    const grid = h('div', { class: 'gif-grid' });
    const more = h('div', { class: 'gif-more' });
    const scroll = h('div', { class: 'gif-scroll' }, grid, more);
    const el = h('div', { class: 'gif-pane' },
      h('div', { class: 'em-top' }, h('label', { class: 'em-search' }, h('span', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' }), q)),
      h('div', { class: 'gif-tabs' }, tabT, tabF),
      scroll,
      h('div', { class: 'gif-foot' }, h('span', { text: _t('Powered by GIPHY') })));
    let view = 'trend', term = '', next = 0, loading = false, seq = 0, timer = 0, shown = false;
    const cols = [h('div', { class: 'gif-col' }), h('div', { class: 'gif-col' })], heights = [0, 0];

    const tile = (g) => {
      const fav = FAV.ids.has(g.id);
      const star = h('button', { type: 'button', class: 'gif-star' + (fav ? ' on' : ''), title: fav ? _t('Uit je favorieten halen') : _t('Aan je favorieten toevoegen'), 'aria-label': fav ? _t('Uit favorieten') : _t('Aan favorieten toevoegen'), html: STAR,
        onclick: (e) => { e.stopPropagation(); toggleFav(g); } });
      star.dataset.gid = g.id;
      return h('div', { class: 'gif-t', style: `aspect-ratio:${g.w} / ${g.h}` },
        h('button', { type: 'button', class: 'gif-b', title: g.t || _t('GIF'), 'aria-label': _t('Verstuur GIF{0}', (g.t ? ': ' + g.t : '')), onclick: () => { close(); onSend(g); } },
          h('img', { src: srcOf(g, '200w'), alt: g.t || 'GIF', loading: 'lazy', decoding: 'async' })),
        star);
    };
    const add = (list) => {
      for (const g of list) {
        const i = heights[0] <= heights[1] ? 0 : 1;
        cols[i].append(tile(g)); heights[i] += g.h / g.w;
      }
    };
    const reset = () => { cols[0].replaceChildren(); cols[1].replaceChildren(); heights[0] = heights[1] = 0; grid.replaceChildren(...cols); scroll.scrollTop = 0; };
    const msg = (t) => { grid.replaceChildren(h('p', { class: 'em-empty', text: t })); };

    async function load(first) {
      if (view === 'fav' || loading || next == null) return;
      loading = true; const my = ++seq;
      more.textContent = first ? '' : _t('Laden…');
      if (first) msg(_t("GIF's laden…"));
      try {
        const r = await search(term, next);
        if (my !== seq) return;
        if (first) reset();
        if (first && !r.list.length) msg(term ? _t('Geen GIF\'s gevonden voor “{0}”.', term) : _t("Geen GIF's gevonden."));
        add(r.list); next = r.next;
      } catch (e) { if (my === seq) { if (first) msg(e.message); else toast(e.message); next = null; } }
      finally { if (my === seq) { loading = false; more.textContent = ''; fill(); } }
    }
    // nog niet genoeg om te scrollen: meteen de volgende bladzijde
    const fill = () => { if (view !== 'fav' && next != null && !loading && scroll.scrollHeight <= scroll.clientHeight + 200) load(false); };
    function start() { seq++; loading = false; next = 0; load(true); }
    function showFav() {
      seq++; loading = false; reset();
      if (!FAV.list.length) { msg(_t("Nog geen favorieten. Tik op het sterretje bij een GIF om hem hier te bewaren.")); return; }
      add(FAV.list);
    }
    function setView(v) {
      view = v; tabT.classList.toggle('on', v === 'trend'); tabF.classList.toggle('on', v === 'fav');
      tabT.textContent = term && v !== 'fav' ? _t('Zoekresultaten') : _t('Populair');
      if (v === 'fav') showFav(); else start();
    }
    tabT.onclick = () => setView('trend');
    tabF.onclick = () => setView('fav');
    q.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const t = q.value.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 50);
        if (t.length === 1 || t === term) return;   // 1 letter: nog niet zoeken (scheelt aanvragen)
        term = t; setView('trend');
      }, 450);
    });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); const t = q.value.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 50); if (t !== term) { term = t; setView('trend'); } } });
    scroll.addEventListener('scroll', () => { if (scroll.scrollTop + scroll.clientHeight > scroll.scrollHeight - 300) load(false); }, { passive: true });

    const api = {
      el,
      show() {
        watchFavs(); panes.add(api);
        if (!shown) { shown = true; setView('trend'); }
        if (!touch) q.focus({ preventScroll: true });
      },
      hide() { panes.delete(api); },
      favChanged() {
        for (const s of el.querySelectorAll('.gif-star')) { const on = FAV.ids.has(s.dataset.gid); s.classList.toggle('on', on); s.title = on ? _t('Uit je favorieten halen') : _t('Aan je favorieten toevoegen'); s.setAttribute('aria-label', on ? _t('Uit favorieten') : _t('Aan favorieten toevoegen')); }
        if (view === 'fav') { const st = scroll.scrollTop; showFav(); scroll.scrollTop = st; }
      }
    };
    return api;
  }

  return { panel, stop, watchFavs, msgStar, isFav, canFav, toggleFromUrl, GIF_TEXT, isGifUrl, gifUrl };
}
