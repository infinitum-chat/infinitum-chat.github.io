/* Quiz: poppetjes, je profiel en stijlen. De server bewaart van een poppetje alleen een code. Alles is zelf getekend; het tekenen zelf en het kiezen gebeurt in js/tagpop.js. */
import { _t } from './i18n.js?v=1.0.118';
import { h, ls, nr, toast, venster } from './quizui.js?v=1.0.37';
import { IK, api } from './quiznet.js?v=1.0.37';
import { D, KL, SOORT, VRIJ, teken, popKies } from './tagpop.js?v=1.0.21';
/* de dertien van de quiz zelf, in de vorm die js/tagpop.js tekent (l = lijf, o = ogen, m en b = mond, h = hoed, z = zonder wangen). Daarna komen die van Tag */
const W = '#fff', voet = '<path d="M34 88v5M66 88v5" stroke-width="9"/>', lijf = '<path d="M50 24c22 0 33 15 33 36 0 20-12 29-33 29S17 80 17 60c0-21 11-36 33-36z"/>', lijn = (d, w = 2.6) => `<path d="${d}" fill="none" stroke-width="${w}"/>`;
const Q = [
  { n: () => _t('Sprietje'), l: '<path d="M50 25V11" fill="none"/><circle cx="50" cy="9" r="6"/>' + voet + lijf, o: [50, 52, 14], m: 64, h: [50, 25, 1] },
  { n: () => _t('Kat'), l: voet + '<path d="M22 44L20 13l21 14zM78 44l2-31-21 14z"/>' + lijf + `<path d="M46.500 60h7L50 64z" fill="${D}"/>` + lijn('M50 64q-5 6-9 1M50 64q5 6 9 1M12 58l11 2M12 67l11-1M88 58l-11 2M88 67l-11-1'), o: [50, 52, 14], m: 0, z: 1, h: [50, 25, .9] },
  { n: () => _t('Beer'), l: voet + '<circle cx="25" cy="29" r="12"/><circle cx="75" cy="29" r="12"/>' + lijf + `<ellipse cx="50" cy="66" rx="16" ry="12" fill="${W}"/><ellipse cx="50" cy="61" rx="5" ry="3.500" fill="${D}"/>`, o: [50, 50, 14], m: 67, b: 5, z: 1, h: [50, 25, .9] },
  { n: () => _t('Konijn'), l: voet + '<path d="M35 34C24 20 24 3 32 3s12 16 11 28zM65 34C76 20 76 3 68 3S56 19 57 31z"/>' + lijf + `<path d="M47 61h6l-3 3.500z" fill="${D}"/><path d="M46 68h8v7h-8z" fill="${W}" stroke-width="2.500"/>`, o: [50, 53, 14], m: 0, h: [50, 26, .85] },
  { n: () => _t('Spook'), l: `<path d="M50 12c22 0 32 16 32 38v40l-10-8-11 8-11-8-11 8-11-8-10 8V50c0-22 10-38 32-38z"/><ellipse cx="50" cy="63" rx="6" ry="7" fill="${D}"/>`, o: [50, 46, 13, 7], m: 0, z: 1, h: [50, 13, .95] },
  { n: () => _t('Robot'), l: '<path d="M50 20V9M38 9h24" fill="none"/>' + voet + `<path d="M12 46v18M88 46v18" stroke-width="7"/><rect x="18" y="21" width="64" height="66" rx="13"/><rect x="26" y="33" width="48" height="27" rx="9" fill="${W}"/>` + lijn('M36 73h28M43 69v8M50 69v8M57 69v8'), o: [50, 46, 12], m: 0, z: 1, h: [50, 20, 1] },
  { n: () => _t('Vos'), l: voet + '<path d="M20 48L17 12l25 16zM80 48l3-36-25 16z"/>' + lijf + `<path d="M18 62c10-6 24-2 32 12 8-14 22-18 32-12-1 18-13 27-32 27S19 80 18 62z" fill="${W}"/><ellipse cx="50" cy="72" rx="5" ry="4" fill="${D}"/>`, o: [50, 50, 14], m: 0, z: 1, h: [50, 25, .9] },
  { n: () => _t('Eenoog'), l: voet + '<path d="M29 32L22 12l17 12zM71 32l7-20-17 12z"/>' + lijf + `<circle cx="50" cy="49" r="15" fill="${W}"/><path d="M36 70q14 11 28 0" fill="${D}"/><path d="M42 73l3 5 3-3.500zM58 73l-3 5-3-3.500z" fill="${W}" stroke="none"/>`, o: [50, 50, 0, 8], m: 0, z: 1, h: [50, 24, .85] },
  { n: () => _t('Ster'), l: '<path d="M50 6l12 25 27 3-20 19 6 28-25-14-25 14 6-28L11 34l27-3z" stroke-linejoin="round" stroke-width="7"/>', o: [50, 45, 10, 5.5], m: 55, b: 6, h: [50, 13, .75] },
  { n: () => _t('Octopus'), l: `<path d="M22 66q-13 9-8 24M36 76q-6 9-3 18M64 76q6 9 3 18M78 66q13 9 8 24" fill="none" stroke="${D}" stroke-width="14"/><path d="M22 66q-13 9-8 24M36 76q-6 9-3 18M64 76q6 9 3 18M78 66q13 9 8 24" fill="none" stroke="currentColor" stroke-width="7"/><path d="M50 10c24 0 34 16 34 35S70 81 50 81 16 64 16 45s10-35 34-35z"/>`, o: [50, 46, 14, 7], m: 59, h: [50, 11, 1] },
  { n: () => _t('Draak'), l: voet + '<path d="M31 27l3-15 11 10 5-15 5 15 11-10 3 15z"/>' + lijf + `<path d="M34 64h32" fill="none"/><path d="M38 64l4 7 4-7M54 64l4 7 4-7" fill="${W}" stroke-width="2.600"/><circle cx="45" cy="58" r="1.600" fill="${D}" stroke="none"/><circle cx="55" cy="58" r="1.600" fill="${D}" stroke="none"/>`, o: [50, 50, 15], m: 0, z: 1, h: [50, 23, 1] },
  { n: () => _t('Uil'), l: voet + '<path d="M19 40L17 13q14 3 24 13zM81 40l2-27q-14 3-24 13z"/>' + lijf + `<circle cx="36" cy="48" r="14" fill="${W}"/><circle cx="64" cy="48" r="14" fill="${W}"/><path d="M44 58h12l-6 11z" fill="#ffb938"/>` + lijn('M35 78q5 5 10 0M45 78q5 5 10 0M55 78q5 5 10 0'), o: [50, 48, 12, 6.5], m: 0, z: 1, h: [50, 25, .9] },
  { n: () => _t('Aap'), l: `<path d="M77 80c17 4 21-13 11-17-7-2-10 6-4 8" fill="none" stroke="${D}" stroke-width="13"/><path d="M77 80c17 4 21-13 11-17-7-2-10 6-4 8" fill="none" stroke="currentColor" stroke-width="6"/>` + voet + `<circle cx="16" cy="48" r="12"/><circle cx="84" cy="48" r="12"/><g fill="${W}" stroke="none"><circle cx="15" cy="48" r="6"/><circle cx="85" cy="48" r="6"/></g><path d="M50 26q-9-5-7-15 5 2 6 7 2-8 9-10-2 6 0 9 4-2 7-1-3 8-15 10z"/>` + lijf + `<path d="M50 42c5-8 23-8 23 7 0 6-3 8-3 11 5 3 6 6 6 9 0 9-12 14-26 14s-26-5-26-14c0-3 1-6 6-9 0-3-3-5-3-11 0-15 18-15 23-7z" fill="${W}"/><path d="M46.500 62v.1M53.500 62v.1" stroke-width="3.600"/>`, o: [50, 51, 11], m: 69, b: 11, z: 1, h: [50, 25, .95] }
];
const VT = '<path d="M38 88v5M63 88v5" stroke-width="9"/>', S4 = [[...Q, ...SOORT[0].map((x) => ({ ...x, a: VT + (x.a || '') }))], KL, SOORT[2], SOORT[3]];
/* wat je moet doen: spel = quizzen gespeeld, goed = vragen goed, wins = gewonnen. Op de server staat dezelfde lijst (QVRIJ in lib/quiz377.js), want die kijkt of je het echt hebt. Wat je bij Tag hebt vrijgespeeld, heb je hier ook */
export const QVRIJ = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ['spel', 1], ['goed', 10], ['spel', 3], ['goed', 25], ['spel', 5], ['wins', 1], ['goed', 50], ['spel', 10], ['wins', 3], ['goed', 100], ['spel', 20], ['wins', 8]],
  [0, 0, 0, 0, 0, 0, 0, 0, ['spel', 2], ['goed', 40]],
  [0, 0, ['spel', 2], ['goed', 15], ['goed', 60], ['spel', 8], ['wins', 2]],
  [0, 0, ['spel', 1], ['spel', 4], ['goed', 30], ['goed', 80], ['wins', 1], ['spel', 12], ['goed', 150], ['wins', 10]]
];
const heeft = (st, s, i) => { const v = QVRIJ[s][i]; if (!v || (st?.[v[0]] || 0) >= v[1]) return true; const e = VRIJ[s][s ? i : i - Q.length] || ['rondes', 1]; return (st?.tag?.[e[0]] || 0) >= e[1]; };
const WAT = { spel: (n) => (n === 1 ? _t('Speel 1 quiz met anderen') : _t('Speel {0} quizzen met anderen', n)), goed: (n) => _t('Heb {0} vragen goed', n), wins: (n) => (n === 1 ? _t('Win 1 quiz') : _t('Win {0} quizzen', n)) }, naam = (s, i) => (s === 1 ? _t('Nieuwe kleur') : S4[s][i].n());
/* code: "<vorm>.<kleur>.<gezicht>.<hoed>". Voor pb401 was het "<vorm>.<kleur>", met de kleuren in een andere volgorde */
const OUD = [1, 2, 0, 6, 3, 5, 4, 7], lees = (p) => { const m = String(p || '').split('.').map(Number); if (m.length === 2) m[1] = OUD[m[1]] ?? 7; return S4.map((l, i) => (Number.isInteger(m[i]) && m[i] >= 0 && m[i] < l.length ? m[i] : 0)); };
export const pop = (p, cls = '') => { const [v, ...r] = lees(p); return h('span', { class: 'pop ' + cls, 'aria-hidden': 'true', html: `<svg viewBox="-4 -14 108 108">${teken(S4[0][v], ...r)}</svg>` }); };
const nieuw = () => IK.v >= 401, SL = 'infinitum-quiz-pop', schoon = (p) => lees(p).map((n, s) => (heeft(IK.st, s, n) ? n : 0)).join('.');
/* een oudere server kent alleen de eerste vormen en kleuren, en geen gezichten en hoeden */
const oudeS = () => [Q.slice(0, IK.v >= 386 ? 13 : 12), KL.slice(0, 8), [0], [0]];
export const mijnPop = () => { let p = (nieuw() && IK.pop) || ls.get(SL, ''); if (!/^\d+\.\d+(\.\d+\.\d+)?$/.test(p)) p = Math.floor(Math.random() * oudeS()[0].length) + '.' + Math.floor(Math.random() * 8) + '.0.0'; p = schoon(p); ls.set(SL, p); if (nieuw()) return p; const [v, k] = lees(p); return Math.min(v, oudeS()[0].length - 1) + '.' + Math.max(0, OUD.indexOf(k)); };
/* het venster waarin je je poppetje aanpast. na(code) bij elke keuze; spel = { game, pid, k } in de wachtkamer */
export function popV(na, spel) {
  let code = mijnPop(), t = 0; const bewaar = async () => { t = 0; if (!nieuw() || !(IK.uid || spel)) return; try { await api('pop', { pop: code, ...spel }); } catch (e) { toast(e.message); } }, zet = (p) => { code = p; IK.pop = p; ls.set(SL, p); na?.(p); clearTimeout(t); t = setTimeout(bewaar, 600); };
  venster(_t('Jouw poppetje'), popKies(code, IK.st, zet, { soort: nieuw() ? S4 : oudeS(), lees, pop, heeft, eis: (st, s, i) => { const v = QVRIJ[s][i]; return v ? { wat: WAT[v[0]](v[1]), nu: st?.[v[0]] || 0 } : null; }, erbij: IK.uid ? '' : _t('Dat telt alleen met een account.') }), [[_t('Klaar'), null, 'hoofd']], { breed: true, dicht: () => { if (t) { clearTimeout(t); bewaar(); } } });
}
/* je poppetje met de knop eronder, bij het meedoen */
export function popKnop() { const z = h('div', { class: 'pk-z' }, pop(mijnPop())); return h('div', { class: 'pk' }, z, h('button', { type: 'button', class: 'kn stil klein', text: _t('Aanpassen'), onclick: () => popV((p) => z.replaceChildren(pop(p, 'wip'))) })); }
/* haalt je cijfers op en geeft terug wat er nieuw is vrijgespeeld: [[naam, poppetje]] */
export async function vrij() {
  if (!nieuw() || !IK.uid) return []; const was = IK.st, r = await api('pop'); IK.st = r.st; if (!was) return []; const p = lees(mijnPop());
  return QVRIJ.flatMap((l, s) => l.map((_, i) => { if (heeft(was, s, i) || !heeft(r.st, s, i)) return null; const q = p.slice(); q[s] = i; return [naam(s, i), q.join('.')]; })).filter(Boolean);
}
/* het profiel bovenaan het begin van de quiz: wie je bent, wat je al deed en wat je bijna hebt */
export function profiel(nm) {
  if (IK.v < 378) return null; const el = h('section', { class: 'q-ik' }), st = () => IK.st || {}, doe = () => popV((p) => { const e = el.querySelector('.pop'); e?.replaceWith(pop(p, 'wip')); });
  const vul = () => {
    const s = st(), acc = nieuw() && IK.uid, l = acc ? QVRIJ.flatMap((r, a) => r.map((v, i) => (v && !heeft(s, a, i) ? [(s[v[0]] || 0) / v[1], a, i, v] : null))).filter(Boolean).sort((x, y) => y[0] - x[0] || x[3][1] - y[3][1]) : [], v = l[0], p = lees(mijnPop()); if (v) p[v[1]] = v[2];
    el.replaceChildren(h('button', { type: 'button', class: 'q-ikp', 'aria-label': _t('Poppetje aanpassen'), title: _t('Poppetje aanpassen'), onclick: doe }, pop(mijnPop())), h('div', { class: 'q-ikt' }, h('b', { text: nm || _t('Jouw poppetje') }), h('small', { text: acc ? [_t('{0} gespeeld', nr(s.spel || 0)), _t('{0} gewonnen', nr(s.wins || 0)), _t('{0} goed', nr(s.goed || 0))].join(' · ') : nieuw() && IK.login ? _t('Met een account speel je nieuwe poppetjes vrij.') : '' })), h('button', { type: 'button', class: 'kn stil klein', text: _t('Aanpassen'), onclick: doe }),
      v ? h('div', { class: 'q-ikv' }, pop(p.join('.')), h('span', {}, h('small', {}, _t('Volgende: {0}', naam(v[1], v[2]))), h('small', { class: 'q-ikw', text: WAT[v[3][0]](v[3][1]) }), h('i', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': v[3][1], 'aria-valuenow': s[v[3][0]] || 0, 'aria-label': naam(v[1], v[2]) }, h('i', { style: `width:${Math.round(v[0] * 100)}%` }))), h('b', { text: _t('{0} van {1}', s[v[3][0]] || 0, v[3][1]) })) : '');
  }; vul(); vrij().then((n) => { if (!el.isConnected) return; vul(); if (n.length) toast(_t('Vrijgespeeld: {0}', n.map((x) => x[0]).join(', '))); }, () => {}); return el;
}
/* na afloop: wat je er net bij hebt gekregen */
export const vrijV = (l) => h('div', { class: 'sp-vrij' }, h('b', { text: _t('Vrijgespeeld') }), h('div', {}, l.map(([n, p]) => h('span', {}, pop(p), h('small', { text: n })))), h('button', { type: 'button', class: 'kn stil klein', text: _t('Poppetje aanpassen'), onclick: () => popV() }));
/* de stijlen waar de maker uit kiest */
export const STIJL = () => [['quiz', _t('Kleurrijk'), _t('Grote gekleurde vlakken')], ['speel', _t('Speelveld'), _t('Vrolijk en licht')], ['show', _t('Showpodium'), _t('Donker, met spots')], ['avond', _t('Quizavond'), _t('Warm, met een gordijn')], ['inf', _t('Infinitum'), _t('Rustig, zoals de app')]];
export const mini = (s) => h('span', { class: 'mini', 'data-mini': s, 'aria-hidden': 'true' }, h('b'), h('i', { class: 'k0' }), h('i', { class: 'k1' }), h('i', { class: 'k2' }), h('i', { class: 'k3' }));
/* pb403: het thema kies je elke keer bij het starten; er staat er dus nog geen een aan */
export const themaK = (kies) => { const l = h('div', { class: 'st-l', role: 'radiogroup', 'aria-label': _t('Thema') }, STIJL().map(([s, n, u]) => h('button', { type: 'button', role: 'radio', title: u, 'aria-checked': 'false', onclick: (e) => { l.classList.remove('mis'); kies(s); for (const b of l.children) { const a = b === e.currentTarget; b.classList.toggle('aan', a); b.setAttribute('aria-checked', String(a)); } } }, mini(s), h('b', { text: n })))); return l; };
export const zetStijl = (s) => { document.body.dataset.stijl = s; };
