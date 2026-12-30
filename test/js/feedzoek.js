import { _t } from './i18n.js?v=1.0.101';
/* De Feed, deel 6 (pb369, server: lib/feedzoek369.js): zoeken, waar veel over gepraat wordt, mensen om te volgen, en Voor jou op maat.
   - Voor jou en Video's komen op volgorde van de server (lijst met slim: true): de eerste twaalf posts en daarna een rij ids. js/feed.js haalt die per twaalf op.
   - Wat je al zag, zakt de volgende keer. Dat lijstje (gezien) gaat mee als vraag; daar komt bij wat je op een ander apparaat zag (dat weet de server van de weergaven). Ook 'Laatst gezocht' staat alleen hier.
   - 'Minder hiervan' in het menu van een post: minder van die persoon of van een onderwerp, en meteen waarom je de post ziet. Daar haal je het ook weer weg.
   - Kent de server dit niet (st.v < 6), dan ontbreken deze knoppen en werkt de rest als eerst. */
const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ZOEK_IC = { zoek: P('<circle cx="10.800" cy="10.800" r="6.800"/><path d="M20 20l-4.300-4.300"/>'), minder: P('<circle cx="12" cy="12" r="8.500"/><path d="M8 12h8"/>'), klok: P('<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4.500V9h4.500"/><path d="M12 8v4.500l3 1.800"/>') };
const GZ = 400, KORT = 8;

export function createZoek(X, C) {
  const { h, I, toast } = X, { api, st, me, ik, nm, naam, av, fout, nr } = C, kan = () => st().v > 5;
  const lees = (k) => { try { const l = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(l) ? l.map(String) : []; } catch { return []; } }, schrijf = (k, l) => { try { localStorage.setItem(k, JSON.stringify(l)); } catch { /* geen opslag */ } };

  /* ---------- gezien ---------- */
  let gz = null, gzVan = '', gzT = 0; const gzK = () => 'inf-feed-gz-' + (me() || ''), laadGz = () => { if (gz && gzVan === gzK()) return gz; gzVan = gzK(); return gz = lees(gzVan); };
  function gezien(id) { const l = laadGz(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); l.push(id); if (l.length > GZ) l.splice(0, l.length - GZ); const k = gzVan; clearTimeout(gzT); gzT = setTimeout(() => schrijf(k, l), 600); }
  const klok = new WeakMap(), kijkt = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => { for (const e of l) { clearTimeout(klok.get(e.target)); if (e.isIntersecting) klok.set(e.target, setTimeout(() => { if (e.target.isConnected) { gezien(e.target.dataset.fp); kijkt.unobserve(e.target); } }, 900)); } }, { threshold: [0, .5], rootMargin: '-15% 0px -25% 0px' }) : null;
  const volgPost = (el) => { if (kan()) kijkt?.observe(el); };

  /* ---------- minder hiervan ---------- */
  const tags = (t) => { const l = []; for (const m of String(t || '').matchAll(/(^|[^\p{L}\p{N}_&#/])#([\p{L}\p{N}_]{2,40})/gu)) { const k = '#' + m[2].toLowerCase(); if (!/^#[0-9_]+$/.test(k) && !l.includes(k)) l.push(k); } return l.slice(0, 4); };
  function waarom(p) {
    const w = p.wm, n = nm(p.uid); if (!w) return ''; if (w.w === 'leuk') C.laadN([w.u]);
    return { volg: () => _t('Je ziet deze post omdat je {0} volgt.', n), vr: () => _t('Je ziet deze post omdat jullie vrienden zijn.'), maker: () => _t('Je ziet deze post omdat je vaker iets van {0} leuk vindt.', n), door: () => _t('Je ziet deze post omdat iemand die je volgt hem herplaatste.'), ondv: () => _t('Je ziet deze post omdat je {0} volgt.', w.k), ond: () => (w.k[0] === '@' ? _t('Je ziet deze post omdat je vaker posts met deze plek leuk vindt.') : _t('Je ziet deze post omdat je vaker posts over {0} leuk vindt.', w.k)), leuk: () => _t('Je ziet deze post omdat {0} hem leuk vindt.', nm(w.u)), veel: () => _t('Je ziet deze post omdat veel mensen hem leuk vinden.'), uitl: () => _t('Je ziet deze video omdat Infinitum hem uitlicht.'), hype: () => _t('Je ziet deze video omdat anderen hem hypen.'), nieuw: () => _t('Je ziet deze post omdat hij nieuw is.') }[w.w]?.() || '';
  }
  const kT = (k) => (k[0] === '#' ? k : nm(k.slice(2)));
  function minder(p) {
    let l = null, iets = false; const rijen = h('div', { class: 'fd-ld' }, h('span', { class: 'fd-draai' })), rest = h('div', { class: 'fd-mz2' }), v = C.venster(_t('Minder hiervan'), '', p.wm ? h('p', { class: 'hint', text: waarom(p) }) : null, rijen, rest), hier = ['u:' + p.uid, ...tags(p.text)];
    const zet = async (k, aan, b) => { b.disabled = true; try { l = (await api('minder', { k, aan })).l; if (aan && hier.includes(k)) iets = true; verf(); } catch (e) { b.disabled = false; toast(fout(e)); } };
    const verf = () => {
      rijen.replaceChildren(...hier.map((k) => { const aan = l.includes(k); return h('button', { class: 'fd-ml', type: 'button', 'aria-pressed': String(aan), onclick: (e) => zet(k, !aan, e.currentTarget) }, k[0] === '#' ? h('i', { class: 'fd-pi', text: '#' }) : av(p.uid, 36), h('span', { class: 'item-text' }, h('b', { text: k[0] === '#' ? _t('Minder over {0}', k) : _t('Minder van {0}', kT(k)) })), aan ? h('i', { class: 'fd-wv', html: C.IC.vink }) : null); }));
      const a = l.filter((k) => !hier.includes(k)).reverse(); C.laadN(a.filter((k) => k[0] === 'u').map((k) => k.slice(2))); rest.replaceChildren(...(a.length ? [h('h4', { text: _t('Zie je al minder') }), h('div', { class: 'fd-kz2' }, a.map((k) => h('button', { class: 'fd-chip', type: 'button', 'aria-label': _t('{0} weghalen', kT(k)), onclick: (e) => zet(k, false, e.currentTarget) }, k[0] === '#' ? h('span', { text: k }) : naam(k.slice(2), 'span'), h('i', { html: I.x }))))] : []));
    };
    v.el.na = () => { if (!iets) return; C.eruit(p); toast(_t('Je ziet hier nu minder van in Voor jou.')); }; api('minders').then((r) => { l = r.l; verf(); }, (e) => { rijen.replaceChildren(h('p', { class: 'hint', text: fout(e) })); });
  }

  /* ---------- een onderwerp volgen ---------- */
  function volgK(k, o) {   // o = de lijst van dit onderwerp, met o.vt = je volgt het
    if (!kan() || k[0] !== '#' || !o?.at) return null; const b = h('button', { type: 'button' }), verf = () => { b.className = (o.vt ? 'ghost' : 'btn-ok') + ' sm fd-vk'; b.textContent = o.vt ? _t('Volgend') : _t('Volgen'); b.setAttribute('aria-pressed', String(!!o.vt)); }; verf();
    b.onclick = async () => { b.disabled = true; try { o.vt = (await api('ondv', { k, aan: !o.vt })).aan; verf(); if (o.vt) toast(_t('Je ziet {0} nu vaker in Voor jou.', k)); } catch (e) { toast(fout(e)); } b.disabled = false; }; return b;
  }

  /* ---------- rechts, en op de zoekpagina ---------- */
  const postsT = (n) => (n === 1 ? _t('1 post') : _t('{0} posts', nr(n))), weekT = (n) => _t('{0} posts deze week', nr(n)), volgersT = (n) => (n === 1 ? _t('1 volger') : _t('{0} volgers', nr(n)));
  // vrienden eerst, maar er blijft plek voor nieuwe mensen
  const wieL = (r) => { const v = r.volgen || [], o = r.ook || []; return [...v.slice(0, Math.max(5, 8 - o.length)), ...o].slice(0, 8); };
  // de regel onder een naam: waarom raden we diegene aan? Namen kunnen later nog laden
  function redenK(m) {
    if (m.srv) return h('small', { text: _t('Van de server {0}', m.srv) }); if (!m.via?.length) return h('small', { text: m.k ? (m.k[0] === '#' ? _t('Plaatst over {0}', m.k) : volgersT(m.nv)) : volgersT(m.nv) }); const n = m.vn, z = n === 1 ? _t('Gevolgd door {0}', '\u0001') : n === 2 ? _t('Gevolgd door {0} en {1}', '\u0001', '\u0002') : _t('Gevolgd door {0} en {1} anderen', '\u0001', n - 1);
    return h('small', {}, z.split(/([\u0001\u0002])/).map((s) => (s === '\u0001' ? naam(m.via[0], 'span') : s === '\u0002' ? naam(m.via[1], 'span') : s)));
  }
  const onderwerpK = (x, sub) => h('button', { class: 'fd-ml', type: 'button', onclick: () => { bewaar(); C.ga('k:' + x.k); } }, x.k[0] === '#' ? h('i', { class: 'fd-pi', text: '#' }) : h('i', { class: 'fd-pi', html: C.PLUS_IC.plek }), h('span', { class: 'item-text' }, h('b', { 'data-user-text': '', text: x.k[0] === '#' ? x.k.slice(1) : C.plekT(x) }), h('small', { text: sub })));
  const trendB = (l) => (l || []).slice(0, 5).map((x) => onderwerpK(x, weekT(x.n)));

  /* ---------- zoeken ---------- */
  const KZ = () => 'inf-feed-zk-' + (ik() || ''); let z = { q: '' }, van = null, t = 0, bezigP = false;
  const begin = () => { if (van !== st()) { van = st(); z = { q: '' }; } }, bewaar = () => { const q = z.q.trim(); if (C.blad() !== 'zoek' || q.length < 2) return; schrijf(KZ(), [q, ...lees(KZ()).filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, KORT)); };
  function pagina(w) {
    begin(); const inp = h('input', { class: 'inp', type: 'search', placeholder: X.isMobile ? _t('Zoek op de Feed') : _t('Zoek mensen, posts en onderwerpen'), 'aria-label': _t('Zoek op de Feed'), maxlength: 60, autocomplete: 'off', enterkeyhint: 'search' }), uit = h('div', { class: 'fd-zu', 'aria-live': 'polite' }), ks = h('div', { class: 'fd-ks' }), vt = h('div', { class: 'fd-voet' });
    inp.value = z.q; z.inp = inp; z.uit = uit; z.ks = ks; z.vt = vt; w.append(h('div', { class: 'fd-mid' }, h('label', { class: 'fd-zb' }, h('i', { html: ZOEK_IC.zoek }), inp), uit, ks, vt));
    inp.addEventListener('input', () => { z.q = inp.value; clearTimeout(t); t = setTimeout(haal, z.q.trim() ? 280 : 0); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); haal(); bewaar(); if (X.isMobile) inp.blur(); } }); verf(); if (z.q.trim() && (!z.r || z.r.q !== z.q.trim())) haal(); inp.addEventListener('focus', () => { z.fo = true; }); inp.addEventListener('blur', () => { setTimeout(() => { if (inp.isConnected) z.fo = false; }, 0); }); if (z.fo || (!X.isMobile && !z.q)) { inp.focus({ preventScroll: true }); inp.setSelectionRange(z.q.length, z.q.length); }
  }
  const zoekNaar = (q) => { z.q = q; if (z.inp) z.inp.value = q; clearTimeout(t); haal(); };
  async function haal() {
    const q = z.q.trim(), s = z.seq = (z.seq || 0) + 1, dit = z; if (!q) { z.r = null; z.fout = ''; z.bezig = false; verf(); return; } z.bezig = true; z.fout = ''; if (z.r) z.uit?.classList.add('druk'); else verf();
    try { const r = await api('zoek', { q }); if (dit !== z || s !== z.seq) return; z.r = { ...r, q, posts: C.zet(r.posts || []) }; C.vanP(z.r.posts); C.laadN((r.mensen || []).map((m) => m.uid)); z.alle = false; } catch (e) { if (dit !== z || s !== z.seq) return; z.fout = fout(e); } z.bezig = false; verf();
  }
  async function meer() { const r = z.r, dit = z; if (!r?.meer || bezigP || z.bezig) return; bezigP = true; try { const n = await api('zoek', { q: r.q, voor: r.tot }); if (dit === z && z.r === r) { const l = C.zet(n.posts || []).filter((p) => !r.posts.includes(p)); C.vanP(l); r.posts.push(...l); r.meer = !!n.meer; r.tot = n.tot || 0; if (z.ks?.isConnected) { postsBij(l); verfV(); } } } catch (e) { r.meer = false; toast(fout(e)); if (z.vt?.isConnected) verfV(); } bezigP = false; }
  const postsBij = (l) => { for (const p of l) if (!X.isBlocked(p.uid)) z.ks.append(C.kaart(p)); };
  const verfV = () => { const r = z.r; z.vt.replaceChildren(...(z.fout ? [h('p', { text: z.fout }), C.knop('ghost', _t('Opnieuw proberen'), () => haal())] : (z.bezig && !r) || r?.meer ? [h('span', { class: 'fd-draai' })] : [])); };
  const blok = (titel, l, ...bij) => (l.length ? h('section', { class: 'fd-zs' }, h('header', {}, h('h3', { text: titel }), ...bij), h('div', { class: 'fd-ld' }, l)) : null);
  function mensK(m, sub, x) { const e = h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', onclick: () => { bewaar(); C.naar(m.uid, !!m.prv); } }, av(m.uid, 42), h('span', { class: 'item-text' }, naam(m.uid), sub)), C.volgKnop(m.uid, m.ik || 'nee', null, { prv: m.prv }), x); return e; }
  function verf() {
    const { uit, ks, r } = z; if (!uit?.isConnected && !ks) return; uit.classList.remove('druk'); ks.replaceChildren();
    if (!z.q.trim()) {   // nog niets getypt: wat je laatst zocht, waar over gepraat wordt en wie je kunt volgen
      const l = lees(KZ()).slice(0, KORT), re = st().re || {}, l2 = wieL(re).map((m) => ({ ...m, sub: m.nv != null ? redenK(m) : h('small', { text: m.uid === C.OFF ? _t('Officieel') : m.hij ? _t('Volgt jou') : _t('Jullie zijn vrienden') }) }));
      uit.replaceChildren(...[C.strook(), blok(_t('Laatst gezocht'), l.map((q) => h('div', { class: 'fd-m' }, h('button', { class: 'fd-ml', type: 'button', onclick: () => zoekNaar(q) }, h('i', { class: 'fd-pi', html: ZOEK_IC.klok }), h('span', { class: 'item-text' }, h('b', { 'data-user-text': '', text: q }))), h('button', { class: 'icon-btn', type: 'button', html: I.x, title: _t('Weghalen'), 'aria-label': _t('{0} weghalen', q), onclick: () => { schrijf(KZ(), lees(KZ()).filter((x) => x !== q)); verf(); } }))), l.length > 1 ? h('button', { class: 'linkish', type: 'button', text: _t('Alles wissen'), onclick: () => { schrijf(KZ(), []); verf(); } }) : null), blok(_t('Veel over gepraat'), trendB(re.trend)), blok(_t('Mensen om te volgen'), l2.map((m) => mensK(m, m.sub)))].filter(Boolean));
      if (![...uit.children].some((e) => !e.classList.contains('fd-hyw'))) uit.append(h('div', { class: 'fd-voet' }, h('p', { text: _t('Zoek op een naam, een woord uit een post, een #onderwerp of een plek.') }))); z.vt.replaceChildren(); return;
    }
    if (!r) { uit.replaceChildren(); verfV(); return; } const ms = (r.mensen || []).filter((m) => !X.isBlocked(m.uid)), ps = r.posts.filter((p) => !X.isBlocked(p.uid)), n = z.alle ? ms.length : 4;
    uit.replaceChildren(...[blok(_t('Mensen'), ms.slice(0, n).map((m) => mensK(m, h('small', { text: volgersT(m.nv) }))), ms.length > n ? h('button', { class: 'linkish', type: 'button', text: _t('Alle {0}', ms.length), onclick: () => { z.alle = true; verf(); } }) : null), blok(_t('Onderwerpen'), (r.onderwerpen || []).map((x) => onderwerpK(x, postsT(x.n)))), blok(_t('Plekken'), (r.plekken || []).map((x) => onderwerpK(x, postsT(x.n)))), ps.length ? h('h3', { class: 'fd-zt', text: _t('Posts') }) : null].filter(Boolean));
    if (!uit.children.length && !r.meer) uit.append(h('div', { class: 'fd-voet' }, h('b', { text: _t('Niets gevonden') }), h('p', { text: _t('Er is niets met “{0}”. Probeer een ander woord.', r.q) }))); postsBij(ps); verfV();
  }
  return { kan, gezien, lijstGz: () => laadGz().slice(), volgPost, minder, volgK, redenK, trendB, wieL, weg: () => { z.fo = false; }, pagina, meer, verf: () => { if (C.blad() === 'zoek' && z.uit?.isConnected && !z.q.trim()) verf(); } };
}
