import { _t, _df } from './i18n.js?v=1.0.125';
/* De Feed: weergaven, cijfers voor de maker, een profiel op soort en geplande posts (pb391, st.v >= 15; server: lib/feedkijk391.js). Hoort bij js/feed.js, dat alles geeft wat hier nodig is (C).
   - video(p, v, pc)   js/feedvid.js telt: v = weer een keer bekeken, pc = zoveel procent gezien. Alles gaat om de paar tellen in één keer naar de server.
   - volg(el, p)       een post met tekst of foto's telt zodra hij een tel goed in beeld is. Blijft hij staan of kom je er meteen weer langs, dan telt dat niet nog eens.
   - oog(p), regel(p)  het oogje met het aantal: op de tegel, en in een geopende post (de maker kan daar door naar de cijfers)
   - open(p)           de cijfers van het profiel dat je gebruikt, of van één post
   - balk(), plannen() op een profiel: kiezen wat je ziet, en wat er klaarstaat */
const P = (d, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const CIJFER_IC = { oog: P('<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), staaf: P('<path d="M5 20v-7M12 20V4M19 20v-11"/>'), rang: P('<path d="M4 6h9M4 12h6.500M4 18h4M17 5v13.500M13.500 15l3.500 3.500 3.500-3.500"/>'), plan: P('<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4M12 13v3l2 1"/>') };
const NOG = 30000, STUUR = 7000;
export function createCijfers(X, C) {
  const { h, I, toast } = X, { api, st, nr, fout, knop, url } = C, kan = () => st().v > 14, mijn = (p) => p.uid === C.me() || C.P7().ikOp(p), zelf = (p) => mijn(p) || p.uid === C.ik() || !!C.mijnPag(p.uid);
  const kort = (n) => { n = Number(n) || 0; const d = (x) => nr(Math.floor(x * 10) / 10); return n < 10000 ? nr(n) : n < 1e6 ? d(n / 1000) + 'K' : d(n / 1e6) + 'M'; };

  /* ---------- tellen ---------- */
  const rij = new Map(), laatst = new Map(), kijk = new WeakMap(); let klok = 0;
  function stuur() { clearTimeout(klok); klok = 0; if (!rij.size) return; const l = [...rij].slice(0, 40).map(([id, o]) => ({ id, ...o })); for (const x of l) rij.delete(x.id); if (rij.size) klok = setTimeout(stuur, 500); api('bekeken', { l }).catch(() => { /* telt dan niet */ }); }
  function noteer(p, v, pc) { if (!kan() || zelf(p) || p.hid) return; const o = rij.get(p.id) || { v: 0 }; o.v += v; if (pc != null) o.p = Math.max(o.p || 0, Math.round(pc)); rij.set(p.id, o); klok ||= setTimeout(stuur, STUUR); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stuur(); }); addEventListener('pagehide', stuur);
  const los = (el) => { const d = [...document.querySelectorAll('dialog[open]')].pop(); return !d || d.contains(el); };   // geen venster eroverheen
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => {
    for (const e of l) {
      const k = kijk.get(e.target); if (!k) continue; const z = e.isIntersecting && (e.intersectionRatio >= .5 || e.intersectionRect.height >= (e.rootBounds?.height || innerHeight) * .45); if (z === k.z) continue; k.z = z; clearTimeout(k.t);
      if (z) k.t = setTimeout(() => { if (document.hidden || !e.target.isConnected || !los(e.target)) return; k.ja = true; const n = Date.now(), t = laatst.get(k.p.id) || 0; laatst.set(k.p.id, n); if (n - t > NOG) noteer(k.p, 1); }, 1000); else if (k.ja) { k.ja = false; laatst.set(k.p.id, Date.now()); }
    }
  }, { threshold: [0, .25, .5, .75, 1] }) : null;
  const volg = (el, p) => { if (!io || !kan() || p.foto.some((f) => f.v) || zelf(p)) return; kijk.set(el, { p, z: false }); io.observe(el); };

  /* ---------- het oogje ---------- */
  const woord = (n) => (n === 1 ? _t('{0} weergave', 1) : _t('{0} weergaven', nr(n))), heeft = (p) => kan() && p.kw != null;
  const oog = (p) => (heeft(p) ? h('span', { class: 'fd-tk', title: woord(p.kw), 'aria-label': woord(p.kw) }, h('i', { html: CIJFER_IC.oog }), h('span', { text: kort(p.kw) })) : null);
  const regel = (p) => { if (!heeft(p)) return null; const l = [h('i', { html: CIJFER_IC.oog }), h('span', { text: woord(p.kw) })]; return mijn(p) ? h('button', { class: 'fd-kw', type: 'button', onclick: () => open(p) }, l, h('b', { text: _t('Cijfers') })) : h('p', { class: 'fd-kw' }, l); };

  /* ---------- cijfers ---------- */
  const dag = (d, lang) => _df(lang ? { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
  const rond = (n) => { if (n <= 4) return 4; const m = 10 ** Math.floor(Math.log10(n)); for (const k of [1, 2, 4, 5, 10]) if (n <= k * m) return k * m; return n; };
  // staven per dag. Wijs er een aan (of tik erop) voor het precieze aantal
  function grafiek(l) {
    const top = rond(Math.max(...l.map((x) => x.n))), tip = h('div', { class: 'fc-tip', hidden: true }), vak = h('div', { class: 'fc-vak', role: 'list', 'aria-label': _t('Weergaven per dag') }); let nu = null;
    const weg = () => { nu?.classList.remove('aan'); nu = null; tip.hidden = true; }, toon = (b, x) => { if (nu === b) return; weg(); nu = b; b.classList.add('aan'); tip.replaceChildren(h('b', { text: nr(x.n) }), h('span', { text: dag(x.d, true) })); tip.hidden = false; const w = vak.clientWidth, m = b.offsetLeft + b.offsetWidth / 2, t = tip.offsetWidth / 2; tip.style.left = Math.min(w - t, Math.max(t, m)) + 'px'; tip.style.bottom = `calc(${x.n / top * 100}% + 7px)`; };
    for (const x of l) { const b = h('span', { role: 'listitem', tabindex: '0', 'aria-label': dag(x.d, true) + ': ' + woord(x.n) }, h('i', { style: `height:${x.n ? Math.max(1.5, x.n / top * 100) : 0}%` })); for (const e of ['pointerenter', 'focus', 'click']) b.addEventListener(e, () => toon(b, x)); vak.append(b); }
    vak.addEventListener('pointerleave', weg); vak.addEventListener('focusout', weg);
    return h('div', { class: 'fc-gr' + (l.length > 14 ? ' veel' : '') }, h('div', { class: 'fc-as', 'aria-hidden': 'true' }, h('span', { text: kort(top) }), h('span', { text: kort(top / 2) }), h('span', { text: '0' })), h('div', { class: 'fc-in' }, vak, tip), h('div', { class: 'fc-dg', 'aria-hidden': 'true' }, h('span', { text: dag(l[0].d) }), h('span', { text: _t('Vandaag') })));
  }
  const vat = (n, t, s) => h('div', { class: 'fc-v' }, h('b', { text: n }), h('span', { text: t }), s ? h('small', { text: s }) : null);
  function venster(titel, terug) {
    const lijf = h('div', { class: 'fc' }, h('div', { class: 'fd-voet' }, h('span', { class: 'fd-draai' }))); X.openDialog(h('div', { class: 'fc-kop' }, terug ? h('button', { class: 'icon-btn', type: 'button', html: C.IC.links, 'aria-label': _t('Terug'), onclick: terug }) : null, h('h3', { text: titel }), h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': _t('Sluiten'), onclick: X.closeDialog })), lijf); X.dlgKlas('fc-dlg'); return lijf;
  }
  const mis = (lijf, e, f) => lijf.replaceChildren(h('div', { class: 'fd-voet' }, h('p', { text: fout(e) }), knop('ghost', _t('Opnieuw proberen'), f)));
  const mini = (p) => { const f = p.foto[0]; return h('span', { class: 'fc-pl' }, f ? h('img', { src: url(f.p, true), alt: '', loading: 'lazy', onerror: (e) => { if (e.target.src !== url(f.p)) e.target.src = url(f.p); } }) : h('i', { html: C.IC.praat })); }, korteT = (p) => p.text || p.vraag?.t || (p.kaart && C.P7().woord(p.kaart)) || (p.foto[0]?.v ? _t('Video') : p.foto.length ? _t('Foto') : _t('Post'));
  const uitleg = () => h('p', { class: 'hint', text: _t('Alleen jij ziet deze cijfers. Elke keer kijken telt, tot 20 keer per persoon per dag. Jij telt zelf niet mee.') });
  function open(p, terug) { return p ? post(p, terug) : profiel(7); }
  async function profiel(dagen) {
    const lijf = venster(_t('Cijfers')), prv = C.kant(), van = st(); let q = 0;
    const laad = async (d) => {
      const z = ++q; lijf.classList.add('laadt'); let r; try { r = await api('cijfers', { dagen: d, prv }); } catch (e) { if (z === q) { lijf.classList.remove('laadt'); mis(lijf, e, () => laad(d)); } return; } if (z !== q || !lijf.isConnected || st() !== van) return; lijf.classList.remove('laadt'); const top = C.zet(r.top.map(({ kn, ...x }) => x)), nk = r.top.map((x) => x.kn), v = r.toen.w, w = r.nu.w, pr = v ? Math.round(Math.abs(w - v) / v * 100) : 0, verschil = (k) => { const n = r.nu[k] - r.toen[k]; return n && r.toen[k] ? (n > 0 ? '+' : '−') + nr(Math.abs(n)) : ''; };
      lijf.replaceChildren(h('div', { class: 'seg fc-seg', role: 'tablist' }, [7, 28].map((n) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(n === d), class: n === d ? 'active' : '', text: _t('{0} dagen', n), onclick: () => { if (n !== d) laad(n); } }))),
        h('div', { class: 'fc-gt' }, h('b', { text: nr(w) }), h('span', { text: w === 1 ? _t('weergave') : _t('weergaven') }), v ? h('small', { text: !pr ? _t('Evenveel als de {0} dagen ervoor', d) : w > v ? _t('{0}% meer dan de {1} dagen ervoor', nr(pr), d) : _t('{0}% minder dan de {1} dagen ervoor', nr(pr), d) }) : null),
        w ? grafiek(r.dagen) : h('p', { class: 'fc-leeg', text: _t('Nog geen weergaven in deze dagen.') }), h('div', { class: 'fc-vs' }, vat(nr(r.nu.h), r.nu.h === 1 ? _t('hartje') : _t('hartjes'), verschil('h')), vat(nr(r.nu.r), r.nu.r === 1 ? _t('reactie') : _t('reacties'), verschil('r')), vat(nr(r.nu.v), r.nu.v === 1 ? _t('nieuwe volger') : _t('nieuwe volgers'), verschil('v'))),
        top.length ? h('section', { class: 'fc-top' }, h('h4', { text: _t('Meest bekeken') }), top.map((p, i) => h('button', { type: 'button', onclick: () => post(p, () => profiel(d)) }, mini(p), h('span', { class: 'item-text' }, h('b', { text: korteT(p), 'data-user-text': '' }), h('small', { text: C.ago(p.at) })), h('span', { class: 'fd-tk' }, h('i', { html: CIJFER_IC.oog }), h('span', { text: kort(nk[i]) }))))) : '', uitleg());
    }; laad(dagen);
  }
  async function post(p, terug) {
    const lijf = venster(_t('Cijfers van deze post'), terug), van = st(); let r; try { r = await api('cijfers', { id: p.id }); } catch (e) { mis(lijf, e, () => post(p, terug)); return; } if (!lijf.isConnected || st() !== van) return; p.kw = r.w;
    const rg = (ic, t, n) => h('li', {}, h('i', { html: ic }), h('span', { text: t }), h('b', { text: n }));
    lijf.replaceChildren(h('div', { class: 'fc-p' }, mini(p), h('span', { class: 'item-text' }, h('b', { text: korteT(p), 'data-user-text': '' }), h('small', { text: C.ago(r.at) }))), h('div', { class: 'fc-gt' }, h('b', { text: nr(r.w) }), h('span', { text: r.w === 1 ? _t('weergave') : _t('weergaven') }), r.u ? h('small', { text: r.u === 1 ? _t('door 1 persoon') : _t('door {0} mensen', nr(r.u)) }) : null),
      r.dagen.some((x) => x.n) ? grafiek(r.dagen) : h('p', { class: 'fc-leeg', text: r.w ? _t('Nog geen weergaven in deze dagen.') : _t('Nog niemand heeft deze post bekeken.') }), h('ul', { class: 'fc-l' }, r.pc != null ? rg(C.IC.video, _t('Gemiddeld bekeken'), r.pc + '%') : null, rg(C.IC.hart, r.hp ? _t('Hartjes ({0}% van de kijkers)', r.hp) : _t('Hartjes'), nr(r.h)), rg(C.IC.praat, _t('Reacties'), nr(r.r)), rg(C.IC.her, _t('Herplaatst'), nr(r.her)), rg(C.PLUS_IC.bewaar, _t('Bewaard'), nr(r.bw))), uitleg());
  }

  /* ---------- een profiel op soort ---------- */
  const SOORT = () => [['', _t('Alles')], ['video', _t('Video’s')], ['foto', _t('Foto’s')], ['tekst', _t('Tekst')]];
  function balk(nu, o, own, zet) {
    const n = own ? o.plan?.length || 0 : 0; if (!kan() || !((o.n || 0) > 1 || n)) return null;
    return h('div', { class: 'fd-fb' }, h('div', { class: 'fd-fc', role: 'tablist', 'aria-label': _t('Welke posts') }, SOORT().map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(nu.s === k), class: nu.s === k ? 'aan' : '', text: t, onclick: () => { if (nu.s !== k) zet({ s: k, top: nu.top }); } }))),
      n ? h('button', { class: 'fd-fs2 fd-gp2' + (nu.s === 'plan' ? ' aan' : ''), type: 'button', 'aria-pressed': String(nu.s === 'plan'), title: _t('Geplande posts'), 'aria-label': _t('Geplande posts') + ': ' + n, onclick: () => zet({ s: nu.s === 'plan' ? '' : 'plan', top: false }) }, h('i', { html: CIJFER_IC.plan }), h('span', { text: _t('Gepland') }), h('b', { text: String(n) })) : null,
      nu.s === 'plan' ? null : h('button', { class: 'fd-fs2' + (nu.top ? ' aan' : ''), type: 'button', 'aria-pressed': String(!!nu.top), title: _t('Meest bekeken eerst'), 'aria-label': _t('Meest bekeken eerst'), onclick: () => zet({ s: nu.s, top: !nu.top }) }, h('i', { html: CIJFER_IC.rang }), h('span', { text: _t('Meest bekeken') })));
  }

  /* ---------- geplande posts ---------- */
  const wanneer = (t) => { const d = new Date(t), n = new Date(), e = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5), u = _df({ hour: '2-digit', minute: '2-digit' }).format(d); return e === 0 ? _t('vandaag om {0}', u) : e === 1 ? _t('morgen om {0}', u) : _t('{0} om {1}', _df({ weekday: 'short', day: 'numeric', month: 'long' }).format(d), u); };
  const inp = (t) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
  // de keuze in het maakscherm. nu = al gepland; geeft { el, k (de knop), op() = wanneer, 0 = meteen, NaN = klopt niet }
  function kies(nu, anders, breed) {   // breed = een knop met tekst (het camerascherm)
    const start = () => { const d = new Date(); d.setHours(18, 0, 0, 0); if (d - Date.now() < 36e5) d.setDate(d.getDate() + 1); return d.getTime(); }, i = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': _t('Wanneer moet je post erop komen?'), min: inp(Date.now()), max: inp(Date.now() + 90 * 864e5), oninput: () => anders() }); let aan = !!nu;
    if (nu) i.value = inp(nu); const el = h('div', { class: 'fd-wn' }, h('i', { html: CIJFER_IC.plan }), h('b', { text: _t('Komt erop') }), i, nu ? null : h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': _t('Toch meteen plaatsen'), title: _t('Toch meteen plaatsen'), onclick: () => zet(false) })), k = nu ? null : h('button', { class: breed ? 'mk-bij' : 'icon-btn fd-wk2', type: 'button', title: _t('Later plaatsen'), 'aria-label': _t('Later plaatsen'), onclick: () => { zet(true); i.focus(); } }, h('span', { html: CIJFER_IC.plan, style: 'display:grid' }), breed ? _t('Later plaatsen') : null);
    const zet = (a) => { aan = a; if (a && !i.value) i.value = inp(start()); el.hidden = !a; if (k) k.hidden = a; anders(); }; el.hidden = !aan; if (breed) el.classList.add('mk-wn'); return { el, k, op: () => (aan ? new Date(i.value).getTime() : 0), goed: () => !aan || new Date(i.value).getTime() > Date.now() + 6e4 };
  }
  async function doe(p, wat) { try { const r = await api('plandoe', { id: p.id, doe: wat }); C.versProf(); toast(wat === 'weg' ? _t('De geplande post is weg.') : C.erop(C.zet([r.post])[0], !!p.prv)); } catch (e) { toast(fout(e)); } }
  const plannen = (l) => h('div', { class: 'fp-l' }, l.map((p) => h('div', { class: 'fp' + (p.pf ? ' mis' : '') }, h('button', { class: 'fp-k', type: 'button', onclick: () => C.maker(p) }, mini(p), h('span', { class: 'item-text' }, h('b', { text: korteT(p), 'data-user-text': '' }), p.pf ? h('small', { class: 'err', text: _t('Niet geplaatst: {0}', fout({ message: p.pf })) }) : h('small', { text: wanneer(p.plan) }))), h('button', { class: 'icon-btn', type: 'button', html: I.more, 'aria-label': _t('Meer opties'), 'aria-haspopup': 'menu', onclick: (e) => { e.stopPropagation(); X.openCtx(0, 0, [{ icon: I.pencil, label: _t('Aanpassen'), run: () => C.maker(p) }, { icon: C.IC.stuur, label: _t('Nu plaatsen'), run: () => doe(p, 'nu') }, { icon: I.trash, label: _t('Weggooien'), danger: true, run: () => C.vraag(_t('Geplande post weggooien?'), _t('Hij komt dan niet op de Feed.'), _t('Weggooien'), () => doe(p, 'weg')) }], { el: e.currentTarget, kant: 'onder' }); } }))));
  return { kan, mijn, noteer, volg, oog, regel, open, balk, kies, plannen, wanneer, stop: () => { rij.clear(); laatst.clear(); clearTimeout(klok); klok = 0; } };
}
