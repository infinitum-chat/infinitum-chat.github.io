/* Tag: de poppetjes. Een poppetje is "<vorm>.<kleur>.<gezicht>.<hoed>". Alles is zelf getekend, in dezelfde stijl als de poppetjes van de quiz.
   Wat je nog moet vrijspelen staat in VRIJ; op de server staat dezelfde lijst (lib/tag394.js), want die kijkt of je het echt hebt. */
import { _t } from './i18n.js?v=1.0.123';
import { h, IC } from './quizui.js?v=1.0.42';
export const D = '#1b1f45', KL = ['#7ed957', '#ff6f6f', '#ffb938', '#4facff', '#ff85c8', '#a184ff', '#33c9b5', '#b4bfd6', '#ff8a3d', '#ffd84d']; const Wt = '#fff';
const lijf = '<path d="M50 24c22 0 33 15 33 36 0 20-12 30-33 30S17 80 17 60c0-21 11-36 33-36z"/>', wit = (d) => `<path d="${d}" fill="${Wt}"/>`;
/* a = achter het lijf, l = lijf en wat erop zit, o = [midden, hoogte, afstand] van de ogen, m = hoogte van de mond, h = [x, y, schaal] van de hoed */
const V = [
  { n: () => _t('Kikker'), l: '<circle cx="34" cy="26" r="13"/><circle cx="70" cy="26" r="13"/><path d="M50 27c23 0 35 13 35 33 0 19-13 30-35 30S15 79 15 60c0-20 12-33 35-33z"/>' + wit('M32 72c4-8 36-8 42 0 2 9-8 16-21 16s-23-7-21-16z'), o: [52, 26, 18, 7], m: 54, b: 15, h: [52, 17, .8] },
  { n: () => _t('Hond'), l: lijf + wit('M38 66c0-10 9-14 19-14s19 4 19 14-8 15-19 15-19-5-19-15z') + `<path d="M22 32C8 30 6 46 9 60c2 8 11 7 13-1l5-20z"/><path d="M76 31c14-3 18 12 16 26-1 8-10 8-13 0l-7-18z"/><ellipse cx="57" cy="58" rx="6" ry="4.400" fill="${D}"/>`, o: [56, 46, 13], m: 65, b: 6, h: [50, 25, 1] },
  { n: () => _t('Pinguïn'), a: '<path d="M20 48C8 54 6 68 10 76c6-2 11-8 13-16zM80 48c12 6 14 20 10 28-6-2-11-8-13-16z"/>', l: lijf + wit('M57 38c8-7 21-2 21 11 0 6-3 9-3 14 0 14-8 24-21 24S35 78 35 64c0-5-2-8-2-14 0-13 15-19 24-12z') + '<path d="M49 57h17l-8 10z" fill="#ffb938"/>', o: [56, 50, 11], m: 0, h: [50, 25, 1] },
  { n: () => _t('Cactus'), l: '<path d="M22 66H18c-7 0-10-5-10-12v-7c0-8 12-8 12 0v6h6M78 60h5c7 0 10-5 10-12v-8c0-8-12-8-12 0v7h-6"/><path d="M50 14c18 0 27 11 27 28v36c0 8-6 12-13 12H36c-7 0-13-4-13-12V42c0-17 9-28 27-28z"/>' + `<path d="M34 26v7M66 24v7M31 74v7M44 78v7M69 72v7" fill="none" stroke-width="3" opacity=".55"/>`, o: [54, 45, 12], m: 57, w: 1, h: [50, 15, .95] },
  { n: () => _t('Muis'), a: '<path d="M20 78C2 84 2 66 9 62" fill="none" stroke-width="5"/>', l: '<circle cx="25" cy="27" r="17"/><circle cx="76" cy="27" r="17"/><g fill="#fff" stroke="none"><circle cx="25" cy="27" r="9"/><circle cx="76" cy="27" r="9"/></g>' + lijf + `<circle cx="59" cy="60" r="4.500" fill="#ff85c8"/><path d="M76 60l13-3M76 66l12 3" fill="none" stroke-width="2.600"/>`, o: [57, 50, 13], m: 66, b: 6, h: [51, 25, .9] },
  { n: () => _t('Egel'), a: '<path d="M52 20l-10-9-2 11-13-6 1 12-14-1 5 11-13 5 9 8-11 8 11 5-7 11 12 1-3 12 13-4 3 10 14-8z"/>', l: wit('M56 28c18 0 29 13 29 32s-11 30-29 30-28-12-28-30 10-32 28-32z') + `<ellipse cx="78" cy="60" rx="5" ry="4.400" fill="${D}"/>`, o: [60, 50, 12], m: 65, b: 6, w: 1, h: [55, 28, .9] },
  { n: () => _t('Eend'), a: '<path d="M22 62C10 58 6 48 8 42c8 1 16 6 19 13z"/>', l: '<path d="M44 21q0-10 9-12-2 6 3 11"/>' + lijf + '<path d="M56 56c10-5 27-5 33 1 2 3 0 6-3 7-9 4-22 5-30 1-3-2-3-7 0-9z" fill="#ff8a3d"/><path d="M58 60.500h29" fill="none" stroke-width="2.600"/>', o: [58, 45, 13], m: 0, h: [48, 25, 1] },
  { n: () => _t('Paddenstoel'), l: wit('M29 46h43c3 14 5 24 5 32 0 8-6 12-13 12H37c-7 0-13-4-13-12 0-8 2-18 5-32z') + '<path d="M50 9c26 0 42 17 42 32 0 8-6 11-14 11H22c-8 0-14-3-14-11C8 26 24 9 50 9z"/><g fill="#fff"><circle cx="31" cy="30" r="8"/><circle cx="58" cy="21" r="6"/><circle cx="76" cy="37" r="7"/></g>', o: [54, 64, 11], m: 74, b: 6, w: 1, h: [50, 10, 1] },
  { n: () => _t('Schildpad'), a: '<path d="M14 82L4 87l12 3z"/>', l: '<path d="M46 26c20 0 32 16 34 40 1 14-10 22-33 22S9 82 10 64c1-23 15-38 36-38z"/>' + `<path d="M27 40l14-6 13 8-2 15-15 5-12-9zM54 42l10-8M52 57l9 8M37 62l-2 16M25 53l-11 5M27 40l-6-6" fill="none" stroke-width="3"/>` + wit('M66 38c13 0 22 9 22 23 0 15-8 26-22 26S45 77 45 62c0-15 8-24 21-24z'), o: [67, 57, 10, 5.500], m: 69, b: 6, w: 1, h: [62, 36, .8] },
  { n: () => _t('Donut'), l: '<path d="M50 16c24 0 38 16 38 37S74 90 50 90 12 74 12 53s14-37 38-37z" fill="#e9b872"/><path d="M50 13c25 0 39 16 39 34 0 8-5 14-10 10-6-4-9 8-16 7-6-1-7-8-14-7s-7 9-14 6-6-9-12-7-12-2-12-10c0-18 14-33 39-33z"/><g fill="none" stroke-width="3.600"><path d="M28 27l5 4" stroke="#fff"/><path d="M47 19l6 1" stroke="#ffd84d"/><path d="M68 25l4 5" stroke="#4facff"/><path d="M20 43l1 6" stroke="#7ed957"/><path d="M80 43l-1 6" stroke="#fff"/></g>', o: [55, 43, 13], m: 72, b: 8, h: [50, 14, 1] },
  { n: () => _t('Haai'), a: '<path d="M20 70C6 68 2 56 6 48c7 2 14 8 17 15z"/>', l: '<path d="M38 28C36 14 44 6 54 5c-2 8 1 16 7 22z"/>' + lijf + wit('M80 60c0 18-10 29-27 29-15 0-26-6-31-17 14 2 22-10 34-11 9-1 16 2 24-1z') + `<path d="M44 68c9 7 24 6 33-3" fill="none"/><path d="M50 71l3 7 5-6zM60 72l4 6 4-7z" fill="#fff" stroke-width="2.600"/>`, o: [57, 47, 13], m: 0, h: [44, 27, .9] },
  { n: () => _t('Ruimtewezen'), l: '<path d="M34 28L27 10M66 28l8-18" fill="none"/><circle cx="26" cy="9" r="5.500"/><circle cx="75" cy="9" r="5.500"/><path d="M50 20c26 0 38 14 36 32-2 21-17 38-36 38S16 73 14 52c-2-18 10-32 36-32z"/>', o: [54, 48, 15, 10], m: 70, b: 6, h: [50, 21, .95] }
];
const oog = (x, y, r) => `<g class="o"><circle cx="${x}" cy="${y}" r="${r}" fill="${D}" stroke="none"/><circle cx="${x + r * .3}" cy="${y - r * .35}" r="${r * .34}" fill="${Wt}" stroke="none"/></g>`;
/* gezichten: (midden x, hoogte y, afstand d, straal r, mond m, breedte b) */
const glim = (x, m, b) => (m ? `<path d="M${x - b} ${m}q${b} ${b * 1.1} ${b * 2} 0" fill="none"/>` : ''), streep = (x, y, r) => `<path d="M${x - r} ${y}q${r} ${r * .9} ${r * 2} 0" fill="none"/>`;
const G = [
  { n: () => _t('Blij'), t: (x, y, d, r, m, b) => oog(x - d, y, r) + oog(x + d, y, r) + glim(x, m, b) },
  { n: () => _t('Knipoog'), t: (x, y, d, r, m, b) => oog(x - d, y, r) + `<path d="M${x + d - r} ${y + 1}q${r} ${-r} ${r * 2} 0" fill="none"/>` + glim(x, m, b) },
  { n: () => _t('Slaperig'), t: (x, y, d, r, m, b) => streep(x - d, y, r) + streep(x + d, y, r) + (m ? `<path d="M${x - 4} ${m + 2}h8" fill="none"/>` : '') },
  { n: () => _t('Verrast'), t: (x, y, d, r, m) => [x - d, x + d].map((q) => `<circle cx="${q}" cy="${y}" r="${r * 1.45}" fill="${Wt}" stroke-width="3"/><circle cx="${q}" cy="${y}" r="${r * .6}" fill="${D}" stroke="none"/>`).join('') + (m ? `<ellipse cx="${x}" cy="${m + 4}" rx="4" ry="5" fill="${D}" stroke="none"/>` : '') },
  { n: () => _t('Bril'), t: (x, y, d, r, m, b) => `<path d="M${x - d - r * 1.9} ${y - r * 1.3}h${d * 2 + r * 3.8}" fill="none" stroke-width="5"/>` + [x - d, x + d].map((q) => `<rect x="${q - r * 1.6}" y="${y - r * 1.2}" width="${r * 3.200}" height="${r * 2.500}" rx="${r}" fill="${D}"/><path d="M${q - r * .7} ${y - r * .2}l${r * .8} ${-r * .6}" stroke="${Wt}" stroke-width="2.600" fill="none"/>`).join('') + glim(x, m, b) },
  { n: () => _t('Tong uit'), t: (x, y, d, r, m, b) => oog(x - d, y, r) + oog(x + d, y, r) + (m ? `<path d="M${x - 1} ${m + b * .5}h${b + 1}v4q0 5-${(b + 1) / 2} 5t-${(b + 1) / 2}-5z" fill="#ff6f8f" stroke-width="2.600"/>` : '') + glim(x, m, b + 1) },
  { n: () => _t('Stoer'), t: (x, y, d, r, m, b) => oog(x - d, y, r) + oog(x + d, y, r) + `<path d="M${x - d - r * 1.3} ${y - r * 1.9}l${r * 2.300} ${r * .9}M${x + d + r * 1.3} ${y - r * 1.9}l${-r * 2.300} ${r * .9}" fill="none"/>` + (m ? `<path d="M${x - b} ${m + 3}q${b * 1.2} 3 ${b * 2} -4" fill="none"/>` : '') }
];
/* hoeden: getekend rond (0,0) = het midden van de bovenkant van het hoofd */
const Hd = [
  { n: () => _t('Geen hoed'), t: '' },
  { n: () => _t('Pet'), t: '<path d="M-19 5C-19-9-10-15 0-15S19-9 19 5z" fill="#ff5a5f"/><path d="M8 5h25q4-6-13-8z" fill="#ff5a5f"/><circle cy="-15" r="2.600" fill="#fff"/>' },
  { n: () => _t('Muts'), t: '<path d="M-20 4C-20-14-9-21 0-21S20-14 20 4z" fill="#3f7bff"/><rect x="-23" y="0" width="46" height="9" rx="4.500" fill="#fff"/><circle cy="-23" r="6" fill="#fff"/>' },
  { n: () => _t('Feestmuts'), t: '<path d="M-15 5L2-31 18 5q-16 6-33 0z" fill="#ff85c8"/><path d="M-8-9l16 6M-3-20l9 4" fill="none" stroke="#fff"/><circle cx="2" cy="-31" r="5" fill="#ffd84d"/>' },
  { n: () => _t('Bloem'), t: '<path d="M0 6Q-3-4 0-12" fill="none"/><g fill="#fff"><circle cx="0" cy="-24" r="6"/><circle cx="8" cy="-18" r="6"/><circle cx="5" cy="-9" r="6"/><circle cx="-5" cy="-9" r="6"/><circle cx="-8" cy="-18" r="6"/></g><circle cy="-16" r="5" fill="#ffb938"/>' },
  { n: () => _t('Koptelefoon'), t: '<path d="M-31 24C-36-12-16-16 0-16S36-12 31 24" fill="none" stroke-width="13" stroke="#1b1f45"/><path d="M-31 24C-36-12-16-16 0-16S36-12 31 24" fill="none" stroke-width="6" stroke="#ff5a5f"/><rect x="-39" y="16" width="13" height="22" rx="6" fill="#ff5a5f"/><rect x="26" y="16" width="13" height="22" rx="6" fill="#ff5a5f"/>' },
  { n: () => _t('Hoge hoed'), t: '<path d="M-15 4l-2-30h34l-2 30z" fill="#3a3f78"/><path d="M-16-5h32v7h-32z" fill="#ff5a5f"/><rect x="-26" y="1" width="52" height="7" rx="3.500" fill="#3a3f78"/>' },
  { n: () => _t('Propellerpet'), t: '<path d="M-19 5C-19-9-10-15 0-15S19-9 19 5z" fill="#ffd84d"/><path d="M-7-13Q-8-4-6 5h12Q8-4 7-13z" fill="#4facff"/><path d="M0-15v-7" fill="none"/><path d="M0-23c-8-8-20-6-20 0s12 5 20 0c8 5 20 6 20 0s-12-8-20 0z" fill="#ff5a5f"/>' },
  { n: () => _t('Cowboyhoed'), t: '<path d="M-17 2c0-12 2-25 8-25 4 0 5 4 9 4s5-4 9-4c6 0 8 13 8 25z" fill="#b9743c"/><path d="M-36-4C-24 4-12 1 0 1s24 3 36-5C34 8 18 11 0 11S-34 8-36-4z" fill="#b9743c"/>' },
  { n: () => _t('Kroon'), t: '<path d="M-20 6l-4-26 13 10L0-27l11 17 13-10-4 26z" fill="#ffd84d"/><circle cx="0" cy="-4" r="3.500" fill="#ff5a5f" stroke-width="2"/>' }
];
/* wat je nodig hebt: rondes = gespeeld, tiks = anderen getikt, wins = rondes gewonnen, blok = blokjes gepakt. Niets erachter = meteen van jou. */
export const VRIJ = [
  [0, 0, 0, 0, ['rondes', 3], ['tiks', 10], ['rondes', 10], ['blok', 25], ['wins', 3], ['rondes', 25], ['tiks', 60], ['wins', 12]],
  [0, 0, 0, 0, 0, 0, ['rondes', 5], ['blok', 10], ['tiks', 25], ['wins', 8]],
  [0, 0, ['rondes', 4], ['blok', 5], ['tiks', 15], ['rondes', 15], ['wins', 5]],
  [0, 0, ['rondes', 2], ['rondes', 8], ['blok', 15], ['tiks', 20], ['wins', 4], ['blok', 60], ['tiks', 100], ['wins', 25]]
];
export const SOORT = [V, KL, G, Hd];
export const heeft = (st, s, i) => { const v = VRIJ[s][i]; return !v || (st?.[v[0]] || 0) >= v[1]; };
export const lees = (p) => { const m = String(p || '').split('.').map(Number); return VRIJ.map((l, i) => (Number.isInteger(m[i]) && m[i] >= 0 && m[i] < l.length ? m[i] : 0)); };
/* alles behalve de voeten; kijkt naar rechts */
export const binnen = (code) => { const [v, ...r] = lees(code); return teken(V[v], ...r); };
/* x = een vorm zoals hierboven (de quiz heeft er zelf ook een paar, js/quizpop.js); z = zonder wangen */
export const teken = (x, k, g, hd) => { const [ox, oy, od, or = 6] = x.o, w = x.w ? 5 : 0; return `<g fill="${KL[k]}" color="${KL[k]}" stroke="${D}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${x.a || ''}${x.l}${x.z ? '' : `<g fill="${D}" stroke="none" opacity=".16"><circle cx="${ox - od - 9 + w}" cy="${oy + 12}" r="4.500"/><circle cx="${ox + od + 9 - w}" cy="${oy + 12}" r="4.500"/></g>`}${G[g].t(ox, oy, od, or, x.m, x.b || 7)}${hd ? `<g transform="translate(${x.h[0]} ${x.h[1] + 3}) rotate(-5) scale(${x.h[2]})">${Hd[hd].t}</g>` : ''}</g>`; };
export const svg = (code, voet = true) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -26 112 124" width="224" height="248">${voet ? `<path d="M38 88v5M63 88v5" stroke="${D}" stroke-width="13" stroke-linecap="round"/>` : ''}${binnen(code)}</svg>`;
export const pop = (code, cls = '') => h('span', { class: 'tp ' + cls, 'aria-hidden': 'true', html: svg(code) });
/* als plaatje voor het speelveld */
const pl = new Map(); export function plaatje(code) { let o = pl.get(code); if (!o) { o = new Image(); o.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg(code, false)); pl.set(code, o); } return o.complete && o.naturalWidth ? o : null; }
export const NODIG = () => ({ rondes: (n) => _t('Speel {0} rondes', n), tiks: (n) => _t('Tik {0} keer iemand', n), wins: (n) => _t('Win {0} rondes', n), blok: (n) => _t('Pak {0} blokjes', n) });
/* je poppetje kiezen: vier rijtjes. st = wat je al deed, kies(code) bij elke keuze. W = de spullen van een ander spel (de quiz): zie TAG */
const TAG = { soort: SOORT, lees, pop, heeft, eis: (st, s, i) => { const v = VRIJ[s][i]; return v ? { wat: NODIG()[v[0]](v[1]), nu: st?.[v[0]] || 0 } : null; } };
export function popKies(code, st, kies, W = TAG) {
  const { soort: SOORT, lees, pop, heeft } = W; let p = lees(code), s = 0; const zie = h('div', { class: 'tk-z' }), tabs = h('div', { class: 'seg', role: 'tablist' }), rij = h('div', { class: 'tk-r' }), zin = h('p', { class: 'tk-n' }), TT = [_t('Poppetje'), _t('Kleur'), _t('Gezicht'), _t('Hoed')];
  const teken = (d) => {
    zie.replaceChildren(pop(p.join('.'), d ? 'wip' : '')); tabs.replaceChildren(...TT.map((t, i) => (SOORT[i].length < 2 ? '' : h('button', { type: 'button', role: 'tab', class: i === s ? 'aan' : '', 'aria-selected': String(i === s), text: t, onclick: () => { s = i; zin.textContent = ''; teken(); } }))));
    rij.replaceChildren(...SOORT[s].map((x, i) => { const ok = heeft(st, s, i), q = p.slice(); q[s] = i; const v = ok ? null : W.eis(st, s, i), nm = s === 1 ? _t('Kleur {0}', i + 1) : x.n(), wat = v?.wat || ''; return h('button', { type: 'button', class: 'tk-k' + (p[s] === i ? ' aan' : '') + (ok ? '' : ' slot'), 'aria-pressed': String(p[s] === i), 'aria-label': nm + (ok ? '' : ', ' + wat), title: nm, onclick: () => { if (!ok) { zin.textContent = _t('{0}: {1} om deze te krijgen. Je hebt er nu {2}.', nm, wat, v.nu) + (W.erbij ? ' ' + W.erbij : ''); return; } p = q; zin.textContent = ''; kies(p.join('.')); teken(1); rij.children[i]?.focus({ preventScroll: true }); } }, s === 1 ? h('i', { style: 'background:' + x }) : pop(q.join('.')), ok ? null : h('span', { class: 'tk-s', html: SLOT })); }));
  }; teken(); return h('div', { class: 'tk' }, h('div', { class: 'tk-l' }, zie), h('div', { class: 'tk-v' }, tabs, rij, zin));
}
const SLOT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.500" y="11" width="13" height="9" rx="2.500" fill="currentColor"/><path d="M8.500 11V8a3.500 3.500 0 017 0v3"/></svg>';
export const gratis = () => { const r = (l) => { const o = l.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0); return o[Math.floor(Math.random() * o.length)]; }; return VRIJ.map(r).join('.'); };
export { IC };
