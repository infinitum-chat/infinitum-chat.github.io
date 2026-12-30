/* Quiz: samen maken (server pb379, lib/quizsamen379.js). Twee manieren:
     samen    iedereen ziet en verandert alles; we sturen alleen wat er veranderde (verschil), zodat niemand het werk van een ander overschrijft
     rondes   iedereen maakt eigen rondes en ziet die van een ander niet
   Hier staan: het samenvoegen, het venster Samen maken, en wie-je-bent voor wie zonder account meemaakt (alleen in deze browser). */
import { _t } from './i18n.js?v=1.0.112';
import { h, IC, toast, menu, venster, vraag as zeker, seg, schuif, veld, kies, ls, id as nieuwId } from './quizui.js?v=1.0.32';
import { api, brug, push, volg, IK, fotoEl } from './quiznet.js?v=1.0.32';

/* ---------- wat veranderde er, en dat ergens op toepassen ---------- */
const h_ = () => nieuwId(8), kaal = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k.startsWith('_') ? undefined : v))), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), META = ['t', 'u', 'stijl'], rk = (r) => { const o = { ...r }; delete o.v; return o; }, alleV = (q) => new Map(q.r.flatMap((r) => r.v.map((v) => [v.id, { r: r.id, v }])));
export function verschil(a, b) {   // van a naar b; null = niets
  a = kaal(a); b = kaal(b); const d = {}; for (const k of META) if ((a[k] || '') !== (b[k] || '')) d[k] = b[k] || ''; const o = {}; for (const k of Object.keys(b.opt)) if (!eq(a.opt?.[k], b.opt[k])) o[k] = b.opt[k]; if (Object.keys(o).length) d.opt = o;
  const ra = new Map(a.r.map((r) => [r.id, r])), rb = new Map(b.r.map((r) => [r.id, r])), va = alleV(a), vb = alleV(b), zet = (k, l) => { if (l.length) d[k] = l; }; zet('rw', a.r.filter((r) => !rb.has(r.id)).map((r) => r.id)); zet('r', b.r.filter((r) => !ra.has(r.id) || !eq(rk(ra.get(r.id)), rk(r))).map(rk)); zet('vw', [...va.keys()].filter((i) => !vb.has(i)));
  zet('v', [...vb].filter(([i, x]) => { const y = va.get(i); return !y || y.r !== x.r || !eq(y.v, x.v); }).map(([, x]) => ({ r: x.r, v: x.v }))); const ids = (l) => l.map((x) => x.id), zelfde = (la, lb) => { const A = la.filter((i) => lb.includes(i)), B = lb.filter((i) => la.includes(i)); return eq(A, B) && lb.slice(0, B.length).every((i) => la.includes(i)); };
  if (!zelfde(ids(a.r), ids(b.r))) d.ro = ids(b.r); const vo = {}; for (const r of b.r) { const x = ra.get(r.id); if (!zelfde(x ? ids(x.v) : [], ids(r.v))) vo[r.id] = ids(r.v); } if (Object.keys(vo).length) d.vo = vo; return Object.keys(d).length ? d : null;
}
const opOrde = (l, ids) => { const p = (x) => { const i = ids.indexOf(x.id); return i < 0 ? 1e6 : i; }; return l.map((x, i) => [x, p(x), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]); };
export function pas(q, d) {   // zelfde regels als pas() op de server
  if (!d) return q; for (const k of META) if (d[k] !== undefined) q[k] = d[k]; if (d.opt) q.opt = { ...q.opt, ...d.opt }; const rw = d.rw || [], vw = d.vw || []; q.r = q.r.filter((r) => !rw.includes(r.id)); for (const r of q.r) r.v = r.v.filter((v) => !vw.includes(v.id));
  for (const n of d.r || []) { const o = q.r.find((r) => r.id === n.id); if (o) Object.assign(o, n); else q.r.push({ ...n, v: [] }); } if (d.ro) q.r = opOrde(q.r, d.ro);
  for (const x of d.v || []) { const doel = q.r.find((r) => r.id === x.r) || q.r.at(-1); if (!doel) continue; const i = doel.v.findIndex((v) => v.id === x.v.id); if (i >= 0) doel.v[i] = x.v; else { for (const r of q.r) r.v = r.v.filter((v) => v.id !== x.v.id); doel.v.push(x.v); } } if (d.vo) for (const r of q.r) if (d.vo[r.id]) r.v = opOrde(r.v, d.vo[r.id]); return q;
}
/* Er kwam een nieuwe stand van de server. q = wat er nu op het scherm staat (met wat nog niet verstuurd is), bL = q zoals we het laatst verstuurden, bS = wat de server toen gaf.
   Wat jij nog niet verstuurd hebt, blijft van jou; wat een ander veranderde, komt erbij. mijn = wat we net verstuurden: de server poetst dat soms iets op (een spatie aan het eind), maar terwijl je typt laten we dat staan. */
export function samenvoeg(q, bL, bS, S, mijn) {
  const D = verschil(bL, q), N = pas(structuredClone(S), D), vO = alleV(q), vS = alleV(S), vB = alleV(bS), mv = new Set((mijn?.v || []).map((x) => x.v.id)), mr = new Set((mijn?.r || []).map((x) => x.id)), rO = new Map(q.r.map((r) => [r.id, r])), rS = new Map(S.r.map((r) => [r.id, r])), rB = new Map(bS.r.map((r) => [r.id, r])), nL = structuredClone(S), dv = new Set((D?.v || []).map((x) => x.v.id)), dr = new Set((D?.r || []).map((x) => x.id));
  const mijnV = (i) => vO.has(i) && (dv.has(i) || mv.has(i) || eq(vS.get(i)?.v, vB.get(i)?.v)), mijnR = (i) => rO.has(i) && (dr.has(i) || mr.has(i) || eq(rk(rS.get(i) || {}), rk(rB.get(i) || {})));
  const r = N.r.map((n) => { const o = rO.get(n.id), v = n.v.map((x) => (mijnV(x.id) ? vO.get(x.id).v : x)); if (!o) return { ...n, v }; if (!mijnR(n.id)) Object.assign(o, rk(n)); o.v = v; return o; });
  for (const x of nL.r) { if (!dr.has(x.id) && mijnR(x.id)) Object.assign(x, rk(kaal(rO.get(x.id)))); x.v = x.v.map((v) => (!dv.has(v.id) && mijnV(v.id) ? kaal(vO.get(v.id).v) : dv.has(v.id) && alleV(bL).has(v.id) ? alleV(bL).get(v.id).v : v)); }
  for (const k of META) { const m = D?.[k] !== undefined || mijn?.[k] !== undefined || S[k] === bS[k]; if (!m) q[k] = S[k]; if (D?.[k] === undefined) nL[k] = q[k]; } for (const k of Object.keys(S.opt)) if (D?.opt?.[k] === undefined && !eq(S.opt[k], bS.opt?.[k]) && mijn?.opt?.[k] === undefined) q.opt[k] = S.opt[k]; for (const k of Object.keys(q.opt)) if (D?.opt?.[k] === undefined) nL.opt[k] = structuredClone(q.opt[k]); q.r = r; return kaal(nL);
}

/* ---------- wie ben ik, zonder account ---------- */
const SPM = 'infinitum-quiz-maak'; export const plekken = () => { const l = ls.get(SPM, []); return Array.isArray(l) ? l.filter((x) => x?.id && x.mk) : []; }, plek = (id) => plekken().find((x) => x.id === id), onthoudPlek = (x) => ls.set(SPM, [{ ...x, at: Date.now() }, ...plekken().filter((y) => y.id !== x.id)].slice(0, 20)), vergeetPlek = (id) => ls.set(SPM, plekken().filter((x) => x.id !== id));
export const wie = (id) => { const p = plek(id); return p ? { id, mid: p.mid, mk: p.mk } : { id }; }, makerSleutels = () => plekken().map((x) => ({ mid: x.mid, mk: x.mk }));

/* ---------- een open quiz volgen ---------- */
export async function openen(id) {
  const w = wie(id); let z = await api('maakhaal', w), stop = null, weg = false, bezig = false, nog = false, bij, t = 0; const L = new Set(), S = {
    get z() { return z; }, wie: w, neem: (n) => { if (weg || !n || n.now < z.now) return; const q = n.q || z.q; z = { ...n, q }; for (const f of L) f(z, !!n.q); }, op: (f) => { L.add(f); return () => L.delete(f); },
    haal: async () => { if (weg) return; if (bezig) { nog = true; return; } bezig = true; try { const n = await api('maakhaal', { ...w, ed: z.ed, ...(bij !== undefined ? { bij } : {}) }); S.neem(n); } catch (e) { if (!weg && (e.status === 404 || e.status === 403)) { S.stop(); for (const f of L) f(null, false, e.message); } } bezig = false; if (nog && !weg) { nog = false; setTimeout(S.haal, 80); } },
    bij: (v) => { if (v === bij) return; bij = v; clearTimeout(t); t = setTimeout(S.haal, 500); }, stop: (dag) => { if (weg) return; weg = true; clearTimeout(t); stop?.(); if (dag) api('maakhaal', { ...w, dag: true }).catch(() => {}); }
  }; stop = volg(z.live, () => S.haal()); return S;
}

/* de maker (js/quizmaak.js) aan de server koppelen: q is wat er op het scherm staat. na(soort) tekent opnieuw */
export function koppel(S, q, na) {
  const rondes = () => S.z.m === 'rondes', heelR = () => { while (rondes() && q.r.length < S.z.rp) q.r.push({ id: h_(), n: '', u: '', f: 1, snel: null, reeks: null, fout: null, v: [] }); }; let bS = structuredClone(S.z.q), bL = structuredClone(S.z.q), druk = false; heelR();
  S.op((z, nieuw, t) => { if (!z) { na(null, t); return; } if (rondes()) { if (!z.baas && z.q) { q.t = z.t; q.opt = { ...q.opt, ...z.q.opt }; q.stijl = z.q.stijl; } heelR(); } else if (nieuw && !druk) { bL = samenvoeg(q, bL, bS, z.q); bS = structuredClone(z.q); } na(z); });
  return { bewaar: async (extra) => {
    const L0 = kaal(q); if (rondes()) { const r = await api('maakzet', { ...S.wie, manier: 'rondes', r: L0.r, ...(S.z.baas ? { meta: { t: L0.t, u: L0.u, stijl: L0.stijl, opt: L0.opt } } : {}), ...extra }); push(r.nids); delete r.q; S.neem(r); return r; }
    const d = verschil(bL, L0); if (!d) return null; druk = true; try { const r = await api('maakzet', { ...S.wie, manier: 'samen', d }); push(r.nids); bL = samenvoeg(q, L0, bS, r.q, d); bS = structuredClone(r.q); S.neem(r); return r; } finally { druk = false; }
  } };
}

/* ---------- het venster ---------- */
const NAMEN = (m) => (m.ik ? _t('{0} (jij)', m.n) : m.n), link = (z) => location.origin + location.pathname.replace(/\/?(index\.html)?$/, '/') + '?m=' + z.uit;
/* wat zegt de knop bovenin de maker? */
export const kort = (z) => (z.m === 'rondes' ? _t('{0} van {1} klaar', z.makers.filter((m) => (m.baas ? m.af >= z.n * z.rp : m.kl)).length, z.makers.length) : z.makers.length === 1 ? _t('Samen maken') : _t('{0} makers', z.makers.length));
function stand(z, m) { const tot = z.n * z.rp; if (z.m === 'samen') return m.nu && !m.ik ? _t('Is nu bezig') : ''; return [m.kl || (m.baas && m.af >= tot) ? _t('Klaar') : _t('{0} van {1} vragen', m.af, tot), m.nu && !m.ik ? _t('Is nu bezig') : ''].filter(Boolean).join(' · '); }
export function regelsV(z, zet) {   // hoe willen jullie samen maken? zet(o) bewaart; z = null als het nog uit staat
  let m = z?.m || 'samen', n = z?.n || 5, rp = z?.rp || 1, mee = !!z?.mee; const uitleg = h('p', { class: 'hint' }), blok = h('div', { class: 'mk-blok' }), teken = () => {
    uitleg.textContent = m === 'samen' ? _t('Iedereen ziet alle vragen en kan alles aanpassen.') : _t('Iedereen maakt een eigen ronde. Je ziet die van een ander niet, dus je kunt de quiz daarna ook samen spelen.'); blok.hidden = m !== 'rondes';
    blok.replaceChildren(veld(_t('Vragen per ronde'), kies(Array.from({ length: 20 }, (_, i) => [i + 1, String(i + 1)]), n, (v) => { n = v; }), _t('Elke ronde heeft er precies zoveel, zodat de punten eerlijk zijn.')), veld(_t('Rondes per persoon'), kies([1, 2, 3, 4, 5].map((x) => [x, String(x)]), rp, (v) => { rp = v; })), schuif(_t('Meespelen in je eigen ronde'), mee, (v) => { mee = v; }, _t('Uit: wie de ronde maakte, geeft in die ronde geen antwoord.'))); };
  teken(); venster(_t('Samen maken'), [seg([['samen', _t('Alles samen')], ['rondes', _t('Eigen rondes')]], m, (v) => { m = v; teken(); }, _t('Hoe maken jullie de quiz?')), uitleg, blok], [[_t('Annuleren')], [z ? _t('Opslaan') : _t('Verder'), async () => {
    if (z?.m === 'rondes' && m === 'samen' && !(await zeker(_t('Alles samen maken?'), _t('Alle rondes komen in één quiz. Iedereen kan dan elkaars vragen zien.'), _t('Alles samen'), 'hoofd'))) return false; await zet({ m, n, rp, mee }); }, 'hoofd']], { breed: true });
}
export function mensenV(S, o) {   // o: { opnieuw, uit, weg }
  const el = h('div', { class: 'sm-w' }); let v = null, af = null; const doe = async (m, wat) => { const r = await api('makerdoe', { ...S.wie, wie: m.id, doe: wat, ed: S.z.ed }); S.neem(r); return r; };
  const kn = (m) => (S.z.baas && !m.baas ? h('button', { type: 'button', class: 'ic', html: IC.meer, 'aria-label': _t('Meer'), onclick: (e) => menu(e.currentTarget, [S.z.m === 'rondes' && !m.kl && !m.gast && [_t('Herinnering sturen'), async () => { try { const r = await doe(m, 'herinner'); push(r.nids); toast(_t('{0} krijgt een melding.', m.n)); } catch (x) { toast(x.message); } }], S.z.m === 'rondes' && m.af > 0 && [_t('Toch bekijken'), () => bekijk(m)],
    [_t('Eruit halen'), async () => { if (!(await zeker(_t('{0} eruit halen?', m.n), S.z.m === 'rondes' ? _t('De vragen van {0} gaan dan ook weg. De uitnodigingslink wordt een nieuwe.', m.n) : _t('De vragen blijven staan. De uitnodigingslink wordt een nieuwe.'), _t('Eruit halen')))) return; try { await doe(m, 'eruit'); } catch (x) { toast(x.message); } }, 'rood']]) }) : null);
  async function bekijk(m) { if (!m.gz && !(await zeker(_t('Toch bekijken?'), _t('Deze vragen zijn nog geheim voor jou. Bekijk je ze, dan ziet iedereen dat.'), _t('Bekijken'), 'hoofd'))) return; try { const r = await doe(m, 'bekijk'); venster(m.n, r.r.flatMap((x, i) => [h('h3', { text: x.n || _t('Ronde {0}', i + 1) }), ...x.v.map((q) => h('div', { class: 'sm-v' }, h('b', { text: q.v || _t('Nieuwe vraag') }), q.foto ? fotoEl(q.foto) : null, h('small', { text: antw(q) })))]), [[_t('Klaar'), null, 'hoofd']], { breed: true }); } catch (x) { toast(x.message); } }
  const antw = (q) => (q.s === 'meer' ? q.o.filter((x) => x.g).map((x) => x.t).join(', ') : q.s === 'waar' ? (q.g ? _t('Waar') : _t('Niet waar')) : q.s === 'getal' ? `${q.g ?? ''}${q.vt ? ' – ' + (q.tot ?? '') : ''} ${q.e || ''}`.trim() : q.s === 'volg' ? q.o.join(', ') : [...(q.g || []).slice(0, 1), ...(q.g2 || []).slice(0, 1)].join(' · '));
  const teken = () => {
    const z = S.z, i = z.uit ? h('input', { class: 'inp', readOnly: true, value: link(z), 'aria-label': _t('Uitnodigingslink'), onfocus: (e) => e.target.select() }) : null, tekst = _t('Maak mee aan mijn quiz: {0}', z.t);
    el.replaceChildren(...[z.uit ? h('div', { class: 'sm-u' }, h('p', { text: _t('Iedereen met deze link kan meemaken, ook zonder account.') }), i, h('div', { class: 'sm-k' }, brug ? h('button', { type: 'button', class: 'kn hoofd', text: _t('Vrienden uitnodigen'), onclick: () => brug.deel({ text: tekst + '\n' + link(z) }) }) : navigator.share && matchMedia('(pointer: coarse)').matches ? h('button', { type: 'button', class: 'kn hoofd', text: _t('Delen'), onclick: () => navigator.share({ title: z.t, text: tekst, url: link(z) }).catch(() => {}) }) : null, h('button', { type: 'button', class: 'kn stil', text: _t('Link kopiëren'), onclick: async () => { try { await navigator.clipboard.writeText(link(z)); } catch { i.select(); document.execCommand('copy'); } toast(_t('Link gekopieerd.')); } }))) : null,
      h('div', { class: 'sm-l' }, z.makers.map((m) => h('div', { class: 'sm-m' }, h('span', {}, h('b', { text: NAMEN(m) }), h('small', { text: [m.baas ? _t('Eigenaar') : m.gast ? _t('Zonder account') : '', stand(z, m)].filter(Boolean).join(' · ') }), m.gz ? h('small', { class: 'let', text: _t('De eigenaar heeft deze vragen bekeken') }) : null), (m.kl || (m.baas && z.m === 'rondes' && m.af >= z.n * z.rp)) ? h('i', { class: 'sm-ok', html: IC.ok, 'aria-hidden': 'true' }) : null, kn(m)))),
      z.m === 'rondes' ? h('p', { class: 'hint', text: [z.n === 1 ? _t('Elke ronde heeft 1 vraag.') : _t('Elke ronde heeft {0} vragen.', z.n), z.mee ? _t('Wie een ronde maakt, speelt die zelf ook mee.') : _t('Wie een ronde maakt, geeft in die ronde geen antwoord.')].join(' ') }) : null].filter(Boolean));
  }; teken(); af = S.op((z) => { if (z) teken(); else v?.dicht(); });
  v = venster(_t('Samen maken'), el, S.z.baas ? [[_t('Stoppen met samen maken'), async () => { if (!(await zeker(_t('Stoppen met samen maken?'), S.z.m === 'rondes' ? _t('Alle rondes komen in jouw quiz, en je kunt alles zien. De anderen kunnen er niet meer bij.') : _t('De quiz is dan weer alleen van jou. De vragen blijven staan.'), _t('Stoppen')))) return false; await o.uit(); }, 'stil'], [_t('Manier aanpassen'), () => { v.dicht(); regelsV(S.z, o.opnieuw); return false; }]] : [[_t('Niet meer meemaken'), async () => { if (!(await zeker(_t('Niet meer meemaken?'), S.z.m === 'rondes' ? _t('Je eigen vragen gaan dan ook weg.') : _t('De vragen die je maakte, blijven staan.'), _t('Stoppen')))) return false; await o.weg(); }, 'stil']], { breed: true, dicht: () => af?.() });
}
