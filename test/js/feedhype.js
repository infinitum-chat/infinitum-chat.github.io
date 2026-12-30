import { _t } from './i18n.js?v=1.0.112';
import { popup } from './feedpop.js?v=1.0.37';
/* De Feed: een video hypen (pb383, server: lib/hype383.js), zodat meer mensen hem zien in Voor jou en Video's.
   - p.y = hoe vaak gehypet (alleen bij een openbare video), p.yk = door jou, p.ye = van jezelf. st.hype = { max, over, weer, vanaf } voor jou als mens, ook als je een extra profiel gebruikt.
   - Video's van het officiële profiel (pb384): gebruikt een moderator het profiel Infinitum, dan hebben ze p.yo = { n, tot } en kan die ze extra hypen. Dat telt alleen voor de volgorde, niet in het aantal of de top 10.
   - Terugdraaien kan niet, daarom komt er eerst een klein venstertje met wat je nog over hebt.
   - Bovenaan Zoeken: de meest gehypete video's van deze week (strook).
   - Wie een video hypete, zie je door op het aantal te tikken (pb392, st.v > 15).
   - Kent de server dit niet (st.v < 13), dan is er geen knop en geen strook. */
const P = (d, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LIJF = '<path d="M8.500 15.500c-.8-6 2.200-10.500 10.500-11.500.2 0 .9.700.9.900-1 8.300-5.400 11.400-11.400 10.600z"/>', VIN = '<path d="M9.200 9.700H6L3.700 13l4.700.6M14.300 14.800V18L11 20.300l-.6-4.700"/><path d="M6.300 16.200c-1.600.7-2.300 2.700-2.300 3.800 1.100 0 3.100-.7 3.800-2.300"/>';
export const HYPE_IC = { uit: P(LIJF + VIN + '<circle cx="14.700" cy="9.300" r="1.500"/>'), aan: P(VIN).replace('</svg>', '<g fill="currentColor">' + LIJF + '</g></svg>') };

export function createHype(X, C) {
  const { h, toast } = X, { api, st, nr, fout } = C, kan = () => st().v >= 13, open = () => st().v > 15, toon = (p) => kan() && p.y != null && !p.hid, loopt = (p) => (p.yo?.tot || 0) > Date.now() - (st().skew || 0), aan = (p) => (p.yo ? loopt(p) : p.yk);
  const dag = (t) => new Intl.DateTimeFormat(document.documentElement.lang || 'nl', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }).format(new Date(t));
  const naamK = (p) => (p.yk ? _t('Je hebt deze video gehypet') : _t('Video hypen')), overT = (n) => (n === 1 ? _t('Je hebt deze week nog 1 hype.') : _t('Je hebt deze week nog {0} hypes.', n));

  function tik(p, el) {
    if (p.ye) { toast(_t('Je eigen video kun je niet hypen.')); return; } if (!p.yo && p.yk) { toast(_t('Je hebt deze video al gehypet.')); return; } if (p.yD) return;
    const pop = popup(h, el, _t('Video hypen')), l = p.yo ? extra(p, pop) : zelf(p, pop); pop.zet([h('div', { class: 'fd-hy' }, l)]); pop.lijst.querySelector('.glow')?.focus({ preventScroll: true });
  }
  function zelf(p, pop) {
    const s = st().hype || { max: 3, over: 0 }; if (s.vanaf > Date.now() - (st().skew || 0)) return h('p', { text: _t('Je account is nog nieuw. Vanaf {0} kun je video’s hypen.', dag(s.vanaf)) }); if (s.over < 1) return h('p', { text: _t('Je hypes zijn op. Op {0} krijg je er weer {1}.', dag(s.weer), s.max) });
    return [h('p', { text: _t('Meer mensen zien deze video dan, twee dagen lang. Terugdraaien kan niet.') + (open() ? ' ' + _t('Iedereen kan zien dat jij hem hypete.') : '') }), h('div', { class: 'fd-hyn', role: 'img', 'aria-label': overT(s.over) }, Array.from({ length: s.max }, (_, i) => h('i', { class: i < s.over ? '' : 'op', html: HYPE_IC.aan }))), h('small', { text: overT(s.over) }), h('button', { class: 'glow', type: 'button', onclick: () => { pop.dicht(); doe(p); } }, h('span', { class: 'fd-i', html: HYPE_IC.uit }), _t('Hypen'))];
  }
  // alleen als je het profiel Infinitum gebruikt, bij de video's daarvan
  function extra(p, pop) {
    const bezig_ = loopt(p), k = (cls, tekst, aan_) => h('button', { class: cls, type: 'button', text: tekst, onclick: () => { pop.dicht(); doeExtra(p, aan_); } });
    return h('div', { class: 'fd-hyx' }, h('b', { text: 'Extra hypen als Infinitum' }), h('p', { text: bezig_ ? 'Loopt tot ' + new Intl.DateTimeFormat('nl', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(p.yo.tot) + ' en wordt langzaam zwakker.' : `Telt als ${p.yo.n} hypes voor de volgorde, twee dagen lang. Niet in het aantal en niet in de top 10.` }), h('div', { class: 'fd-hyk' }, bezig_ ? [k('ghost', 'Stoppen', false), k('btn-ok', 'Opnieuw 2 dagen', true)] : k('btn-ok', 'Extra hypen', true)));
  }
  async function doeExtra(p, aan_) { if (p.yD) return; p.yD = true; try { p.yo = (await api('hypeoff', { id: p.id, aan: aan_ })).yo; C.verf(p, aan_); toast(aan_ ? 'Deze video staat nu twee dagen hoger.' : 'Extra hypen is gestopt.'); } catch (e) { toast(fout(e)); } p.yD = false; }
  async function doe(p) {
    if (p.yD || p.yk) return; p.yD = true; const was = p.y; p.yk = true; p.y = was + 1; C.verf(p, true);
    try { const r = await api('hype', { id: p.id }); st().hype = r.hype; C.ping(r.nids); top = null; if (r.y !== p.y) { p.y = r.y; C.verf(p); } toast(_t('Gehypet!') + ' ' + (r.hype.over ? overT(r.hype.over) : _t('Dat was je laatste van deze week.'))); } catch (e) { p.yk = false; p.y = was; C.verf(p); toast(fout(e)); C.haal(); } p.yD = false;
  }
  const attr = (p) => ({ type: 'button', 'aria-pressed': String(!!p.yk), 'aria-label': naamK(p), title: naamK(p), onclick: (e) => { e.stopPropagation(); tik(p, e.currentTarget); } }), telT = (n) => (n === 1 ? _t('1 keer gehypet') : _t('{0} keer gehypet', nr(n)));
  const wie = (p, el) => C.mensen(_t('Gehypet door'), 'wie', { id: p.id, hype: true }, el);
  // onder een post: de knop met het aantal ernaast
  const rij = (p) => (toon(p) ? [h('button', { class: 'fd-hart fd-hype' + (aan(p) ? ' aan' : ''), html: aan(p) ? HYPE_IC.aan : HYPE_IC.uit, ...attr(p) }), p.y ? (open() ? h('button', { class: 'fd-n', type: 'button', text: nr(p.y), title: telT(p.y), 'aria-label': _t('Gehypet door'), onclick: (e) => { e.stopPropagation(); wie(p, e.currentTarget); } }) : h('span', { class: 'fd-n', text: nr(p.y), title: telT(p.y) })) : null] : []);
  // naast een video: het aantal eronder
  const zij = (p) => (!toon(p) ? null : open() ? C.telK(h('button', { class: 'fd-hype' + (aan(p) ? ' aan' : ''), ...attr(p) }, h('i', { html: aan(p) ? HYPE_IC.aan : HYPE_IC.uit })), p.y, _t('Gehypet door'), (e) => wie(p, e)) : h('button', { class: 'fd-hype' + (aan(p) ? ' aan' : ''), ...attr(p) }, h('i', { html: aan(p) ? HYPE_IC.aan : HYPE_IC.uit }), h('small', { text: p.y ? nr(p.y) : '' })));

  /* ---------- de tien van deze week, bovenaan Zoeken ---------- */
  let top = null, bezig = false;
  function strook() {
    const el = h('section', { class: 'fd-zs fd-hyw', hidden: true }); if (!kan()) return el;
    const verf = () => { const l = (top?.l || []).filter((x) => !X.isBlocked(x.p.uid)); el.hidden = !l.length; if (!l.length) return; const ps = l.map((x) => x.p);
      el.replaceChildren(h('header', {}, h('h3', { text: _t('Meest gehypet deze week') })), h('div', { class: 'fd-hts' }, l.map(({ p, n }, i) => { const f = p.foto.find((x) => x.v); return h('button', { type: 'button', 'aria-label': _t('Nummer {0}: video van {1}', i + 1, C.nm(p.uid)) + '. ' + telT(n), onclick: () => C.film(p, f, ps) }, h('span', { class: 'fd-htv' }, h('img', { src: C.url(f.p), alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }), h('b', { text: String(i + 1) }), h('em', {}, h('i', { html: HYPE_IC.aan }), nr(n))), C.naam(p.uid, 'small')); }))); };
    const van = st().als || ''; if (top && top.van === van) verf(); if ((!top || top.van !== van || Date.now() - top.at > 12e4) && !bezig) {
      bezig = true; api('hypetop').then((r) => { const n = (r.posts || []).map((p) => p.yw), l = C.zet(r.posts || []); C.vanP(l); top = { van, at: Date.now(), l: l.map((p, i) => ({ p, n: n[i] })).filter((x) => x.p.foto.some((f) => f.v)) }; }, () => { top = { van, at: Date.now(), l: top?.van === van ? top.l : [] }; }).finally(() => { bezig = false; if (el.isConnected) verf(); else C.zoekVers(); });
    } return el;
  }
  return { kan, rij, zij, strook, weg: () => { top = null; } };
}
