/* Taal van de app. Nederlands is de basis: de Nederlandse tekst in de code is meteen de sleutel, dus in het Nederlands verandert er niets.
   _t('Nog {0} dagen', n)  vertaalt een vaste tekst; staat hij niet in het woordenboek (js/lang/en.js), dan blijft het Nederlands (bèta).
   _ta(lijst, 't', 'd')    hetzelfde voor lijsten die één keer gemaakt worden: vertaalt pas bij het lezen, zodat wisselen zonder herladen werkt.
   _x(tekst)               voor tekst van de server (foutmeldingen): alleen als hij precies bekend is.
   Eends ('eend', geheim): elke bekende tekst wordt gekwek (js/lang/eends.js). Het Engelse woordenboek is daarbij de lijst met bekende teksten,
   zodat namen en berichten nooit meekwekken. Foutmeldingen en andere belangrijke teksten blijven leesbaar.
   Wat mensen zelf typen (berichten, namen, bio's) komt hier nooit langs. De keuze staat in localStorage en in je account (POST /api/lang, pb318). */
const G = globalThis, KEY = 'infinitum-lang', CKEY = 'infinitum-clock', V = '1.0.129', VE = '1.0.107';
const I = G.__inf18 || (G.__inf18 = { lang: 'nl', clock: '', out: new Map(), pat: null });
const store = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
export const LANGS = [['nl', 'Nederlands'], ['en', 'English'], ['eend', 'Eends']];   // Eends staat pas in de lijst als je hem ontdekt hebt (js/langui.js)
const heeft = (l) => (l === 'en' ? !!G.__INF_EN : l === 'eend' ? !!(G.__INF_EN && G.__INF_KWEK) : true), HTML = () => (I.lang === 'eend' ? 'x-eend' : I.lang);
const EEND = new Proxy({}, { get: (_, k) => (typeof k === 'string' && G.__INF_KWEK && (G.__INF_EN[k] !== undefined || G.__INF_KWEK.zelfde.has(k)) ? G.__INF_KWEK.kwek(k) : undefined) });
const dict = () => (I.lang === 'en' ? G.__INF_EN : I.lang === 'eend' ? EEND : null);
if (!I.on) { I.on = true; I.clock = store(CKEY); const l = store(KEY); I.lang = (l === 'en' || l === 'eend') && heeft(l) ? l : 'nl'; }
G.__infX = (s) => { if (I.lang === 'eend' && typeof s === 'string') { (I.hou || (I.hou = new Set())).add(s.trim()); return s; } return _x(s); };   // pb.js: foutmeldingen van de server (in het Eends blijven die leesbaar)
export const lang = () => I.lang, clock = () => I.clock || '24';

const find = (k) => { const D = dict(); if (!D) return k; const v = D[k]; if (v !== undefined) return v; const s = k.trim(); if (s !== k && D[s] !== undefined) return k.slice(0, k.indexOf(s)) + D[s] + k.slice(k.indexOf(s) + s.length); return k; };
// in het Engels wordt een Nederlandse meervoudsuitgang die direct achter een woord staat een -s ("message{1}" met 'en')
const MEERV = new Set(['en', 's', 'n', 'e', 'len', 'ën', "'s", '’s', 'and']);
const vul = (s, a, en = I.lang === 'en') => (a.length ? s.replace(/\{(\d+)\}/g, (m, i, p) => { if (i >= a.length) return m; const v = String(a[i]); return en && p && /[a-z]/i.test(s[p - 1]) && MEERV.has(v) ? 's' : v; }) : s);
/* Eends: veel teksten worden hetzelfde kwekwoord ("Systeem" en "Apparaten"), dus aan de tekst zelf is niet te zien wat het was. Daarom krijgt elke
   gekwekte tekst een onzichtbaar nummertje achteraan (tekens zonder breedte). Bij terugwisselen zoeken we daarmee de goede tekst op.
   Naar de server gaan ze nooit mee: pb.js haalt ze eruit (__infKaal). */
const NUL = '\u2063', CIJF = ['\u2061', '\u2062', '\u2064'], NUM = /\u2063([\u2061\u2062\u2064]+)\u2063/g, ALLES = /[\u2061-\u2064]+/g;
export const kaal = (s) => (typeof s === 'string' && s.includes(NUL) ? s.replace(ALLES, '') : s); G.__infKaal = kaal;
function merk(s, rec) {   // rec = [sleutel, argumenten, soort, stukje], net als in I.out
  if (I.lang !== 'eend' || !s || s.includes('<') || (rec[2] === 1 ? s.trim() === rec[0].trim() : find(rec[0]) === rec[0])) return s;
  const M = I.mk || (I.mk = { id: new Map(), l: [] }), key = rec.slice(2).join() + '\n' + rec[0] + '\n' + rec[1].join('\n'); let id = M.id.get(key);
  if (id === undefined) { if (M.l.length > 60000) return s; id = M.l.length; M.id.set(key, id); M.l.push(null); } const n = s + NUL + [...id.toString(3)].map((c) => CIJF[c]).join('') + NUL; M.l[id] = [n, rec]; return n;
}
const ont = (v) => {   // van achter naar voren: een tekst met andere vertaalde stukjes erin heeft zijn eigen nummer achteraan
  for (const m of [...v.matchAll(NUM)].reverse()) { const x = I.mk?.l[parseInt([...m[1]].map((c) => CIJF.indexOf(c)).join(''), 3)]; if (x && v.includes(x[0])) v = v.replace(x[0], () => weer(x[1])); }
  return I.lang === 'eend' ? v : kaal(v);
};
// onthouden wat er op het scherm kwam, zodat we het bij wisselen terugvinden
const note = (s, k, a) => { if (I.out.size > 12000) I.out.delete(I.out.keys().next().value); const t = s.trim(); if (t && !I.out.has(t)) I.out.set(t, [k.trim(), a]); if (s.includes('<')) tags(k); return merk(s, [k, a]); };
// tekst met html erin ('{0}<span>Meldingen</span>'): op het scherm staat alleen het stukje tussen de tags, dus dat onthouden we ook
const TAG = /<[^>]*>|\{\d+\}/, tags = (k) => find(k).split(TAG).forEach((d, i) => { const t = d.trim(); if (t && !I.out.has(t)) I.out.set(t, [k, [], 2, i]); });
const weer = (r) => { const a = r[2] ? r[1] : r[1].map(terug); return merk((r[2] === 2 ? find(r[0]).split(TAG)[r[3]] || '' : r[2] ? vert(r[0]) : vul(find(r[0]), a)).trim(), [r[0].trim(), a, ...r.slice(2)]); };
export function _t(k, ...a) { if (typeof k !== 'string') return k; return note(vul(find(k), a), k, a); }
export function _ta(o, ...keys) { for (const p of keys) { let v = o[p]; Object.defineProperty(o, p, { enumerable: true, configurable: true, get: () => (typeof v === 'string' ? _t(v) : v), set: (n) => { v = n; } }); } return o; }
export function _x(s) { if (typeof s !== 'string' || !s || (I.lang === 'eend' && I.hou?.has(s.trim()))) return s; const r = vert(s); if (!I.out.has(r.trim())) { note(r, s, []); I.out.get(r.trim())?.push(1); } return merk(r, [s, [], 1]); }
function vert(s, diep = 0) {
  const D = dict(); if (!D) return s; const v = D[s.trim()]; if (v !== undefined && !/\{\d\}/.test(v)) return v;
  if (I.patVan !== I.lang) { I.patVan = I.lang; I.pat = null; }
  if (!I.pat) I.pat = (G.__INF_EN_PAT || []).map(([k, e]) => { const n = []; return [new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d+)\}/g, (_, i) => { n.push(+i); return '([^]+?)'; }) + '$'), I.lang === 'eend' ? G.__INF_KWEK.kwek(k) : e, n]; });
  for (const [re, e, n] of I.pat) { const m = re.exec(s.trim()); if (m) { const a = []; n.forEach((i, j) => { a[i] = diep < 2 ? vert(m[j + 1], diep + 1) : m[j + 1]; }); return vul(e, a); } }
  if (s.includes('\n')) return s.split('\n').map((l) => (l ? vert(l, diep) : l)).join('\n');
  if (diep && s.includes(', ')) return s.split(', ').map((l) => vert(l, 2)).join(', ');
  return s;
}

// voor wat naar iemand anders gaat (meldingen): altijd de Nederlandse basistekst bewaren; de lezer ziet hem via _x in zijn eigen taal
export function userText(n) { const e = n && n.nodeType ? n : document.createTextNode(String(n ?? '')); (I.user || (I.user = new WeakSet())).add(e); return e; }
export function _nl(s) { const was = I.lang; if (was === 'nl') return typeof s === 'function' ? s() : s; I.lang = 'nl'; try { if (typeof s === 'function') return s(); if (String(s).includes(NUL)) return ont(String(s)); const r = I.out.get(String(s).trim()); return r && !r[2] ? vul(r[0], r[1]) : s; } finally { I.lang = was; } }

/* datum en tijd: overal in de app staat 'nl-NL'. Bij Engels of AM/PM kiezen we hier de goede vorm */
const uur = (o) => { if (!o || (!o.hour && !o.timeStyle)) return o; const r = { ...o }; delete r.hour12; r.hourCycle = I.clock === '12' ? 'h12' : 'h23'; if (I.clock === '12' && r.hour === '2-digit') r.hour = 'numeric'; return r; };
const loc = () => (I.lang === 'en' ? (I.clock === '12' ? 'en-US' : 'en-GB') : 'nl-NL'), anders = () => I.lang !== 'nl' || I.clock === '12';
if (!I.dates) {
  I.dates = true;
  for (const [f, d] of [['toLocaleString', { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }], ['toLocaleDateString', null], ['toLocaleTimeString', { hour: 'numeric', minute: '2-digit', second: '2-digit' }]]) { const was = Date.prototype[f]; Object.defineProperty(Date.prototype, f, { configurable: true, writable: true, value: function (l, o) { return l === 'nl-NL' && anders() ? was.call(this, loc(), uur(o || d || undefined)) : was.call(this, l, o); } }); }
  const nf = Number.prototype.toLocaleString; Object.defineProperty(Number.prototype, 'toLocaleString', { configurable: true, writable: true, value: function (l, o) { return nf.call(this, l === 'nl-NL' && I.lang === 'en' ? 'en-US' : l, o); } });
}
// vaste datumvorm (vervangt new Intl.DateTimeFormat('nl-NL', ...)): kijkt bij elke keer opnieuw naar de taal
export function _df(o) { const m = {}; return { format: (d) => { const k = loc() + I.clock; return (m[k] || (m[k] = new Intl.DateTimeFormat(loc(), anders() ? uur(o) : o))).format(d); } }; }

/* wisselen zonder herladen: de vaste teksten in de pagina omzetten. Berichten, invoervelden en wat mensen zelf schreven slaan we over */
const ATTR = ['title', 'placeholder', 'aria-label', 'alt', 'data-tip'], STAT = I.stat || (I.stat = new WeakMap());
const NOOIT = 'script,style,textarea,[contenteditable="true"],[data-user-text],.rich,.quote-t,.pf-bio,.who-n,svg';
function loop(root, fn) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (I.user?.has(n) || (n.nodeType === 1 && n.matches(NOOIT)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = w.currentNode; n; n = w.nextNode()) { if (n.nodeType === 3) { if (/\p{L}{2}/u.test(n.data)) fn(n, 'data', n.data); } else if (n.attributes) for (const a of ATTR) { const v = n.getAttribute(a); if (v) fn(n, a, v); } }
}
const zet = (n, a, v) => { if (a === 'data') { if (n.data !== v) n.data = v; } else if (n.getAttribute(a) !== v) n.setAttribute(a, v); };
// de vaste tekst uit web.html: één keer bij het starten, als er nog niets van iemand zelf in staat
export function scan(root = document.body) { loop(root, (n, a, v) => { const k = v.replace(/\s+/g, ' ').trim(); if (!k) return; const s = STAT.get(n) || {}; s[a] = v; STAT.set(n, s); if (I.lang !== 'nl') zet(n, a, find1(v, k)); }); }
const find1 = (v, k) => { const e = find(k); return e === k ? v : (/^\s/.test(v) ? ' ' : '') + e + (/\s$/.test(v) ? ' ' : ''); };
const terug = (x) => { if (typeof x === 'string' && x.includes(NUL)) return ont(x); const r = typeof x === 'string' && I.out.get(x.trim()); return r && r[0] !== x && !r[2] ? vul(find(r[0]), r[1]) : typeof x === 'string' ? find(x) : x; };
function relabel(oud) {
  loop(document.body, (n, a, v) => {
    if (v.includes(NUL)) { zet(n, a, ont(v)); return; }
    const s = STAT.get(n)?.[a], k = s && s.replace(/\s+/g, ' ').trim(); if (s && (v === s || v.trim() === (oud?.[k] ?? k))) { zet(n, a, I.lang === 'nl' ? s : find1(s, k)); return; }
    const t = v.trim(), r = I.out.get(t); if (r) zet(n, a, v.replace(t, () => weer(r) || t));
  });
  document.documentElement.lang = HTML();
}
const haal = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => { s.remove(); no(new Error('taal')); }; document.head.append(s); });
const laad = (l) => Promise.all([G.__INF_EN ? 0 : haal('js/lang/en.js?v=' + V), l !== 'eend' || G.__INF_KWEK ? 0 : haal('js/lang/eends.js?v=' + VE)]);
const roep = () => G.dispatchEvent(new CustomEvent('inf-lang', { detail: I.lang }));
// draai(fn, taal): hoe het scherm wisselt (de app geeft een animatie mee)
export async function setLang(l, draai = (f) => f()) {
  l = l === 'en' || l === 'eend' ? l : 'nl'; if (l !== 'nl') await laad(l); try { localStorage.setItem(KEY, l); } catch { /* privé */ } if (l === I.lang) return;
  await draai(() => { const oud = dict(); I.lang = l; relabel(oud); roep(); }, l); voorPush();
}
export async function setClock(c, draai = (f) => f()) { c = c === '12' ? '12' : '24'; try { localStorage.setItem(CKEY, c); } catch { /* privé */ } if (c === clock()) return; await draai(() => { I.clock = c; roep(); }); }
// pushmeldingen: de service worker (sw.js) kan niet bij localStorage; staat de app niet op Nederlands, dan ligt het woordenboek voor hem klaar in een eigen cache
async function voorPush() {
  try { const c = await caches.open('infinitum-taal'), oud = await c.match('/taal.json');
    const v = I.lang === 'en' ? V : V + '-' + I.lang;
    if (I.lang === 'nl') { if (oud && !['en', 'eend'].includes(store(KEY))) await c.delete('/taal.json'); } else if (!oud || oud.headers.get('x-v') !== v) await c.put('/taal.json', new Response(JSON.stringify({ l: I.lang, d: G.__INF_EN, p: G.__INF_EN_PAT }), { headers: { 'content-type': 'application/json', 'x-v': v } })); } catch { /* geen cache: dan blijven pushmeldingen Nederlands */ }
}
if (typeof caches !== 'undefined' && !I.push) { I.push = true; setTimeout(voorPush, 4000); }
export const langChosen = () => !!store(KEY);
if (typeof document !== 'undefined' && !I.scanned && document.body) { I.scanned = true; scan(); document.documentElement.lang = HTML(); }
