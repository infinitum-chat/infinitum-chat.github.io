/* Taal van de app. Nederlands is de basis: de Nederlandse tekst in de code is meteen de sleutel, dus in het Nederlands verandert er niets.
   _t('Nog {0} dagen', n)  vertaalt een vaste tekst; staat hij niet in het woordenboek (js/lang/en.js), dan blijft het Nederlands (bèta).
   _ta(lijst, 't', 'd')    hetzelfde voor lijsten die één keer gemaakt worden: vertaalt pas bij het lezen, zodat wisselen zonder herladen werkt.
   _x(tekst)               voor tekst van de server (foutmeldingen): alleen als hij precies bekend is.
   Wat mensen zelf typen (berichten, namen, bio's) komt hier nooit langs. De keuze staat in localStorage en in je account (POST /api/lang, pb318). */
const G = globalThis, KEY = 'infinitum-lang', CKEY = 'infinitum-clock', V = '1.0.0';
const I = G.__inf18 || (G.__inf18 = { lang: 'nl', clock: '', out: new Map(), pat: null });
const store = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
export const LANGS = [['nl', 'Nederlands'], ['en', 'English']];
const dict = () => (I.lang === 'en' ? G.__INF_EN : null);
if (!I.on) { I.on = true; I.clock = store(CKEY); I.lang = store(KEY) === 'en' && G.__INF_EN ? 'en' : 'nl'; }
G.__infX = (s) => _x(s);   // pb.js: foutmeldingen van de server
export const lang = () => I.lang, clock = () => I.clock || '24';

const find = (k) => { const D = dict(); if (!D) return k; const v = D[k]; if (v !== undefined) return v; const s = k.trim(); if (s !== k && D[s] !== undefined) return k.slice(0, k.indexOf(s)) + D[s] + k.slice(k.indexOf(s) + s.length); return k; };
// in het Engels wordt een Nederlandse meervoudsuitgang die direct achter een woord staat een -s ("message{1}" met 'en')
const MEERV = new Set(['en', 's', 'n', 'e', 'len', 'ën', "'s", '’s', 'and']);
const vul = (s, a, en = I.lang === 'en') => (a.length ? s.replace(/\{(\d+)\}/g, (m, i, p) => { if (i >= a.length) return m; const v = String(a[i]); return en && p && /[a-z]/i.test(s[p - 1]) && MEERV.has(v) ? 's' : v; }) : s);
// onthouden wat er op het scherm kwam, zodat we het bij wisselen terugvinden
const note = (s, k, a) => { if (I.out.size > 12000) I.out.delete(I.out.keys().next().value); const t = s.trim(); if (t && !I.out.has(t)) I.out.set(t, [k.trim(), a]); if (s.includes('<')) tags(k); return s; };
// tekst met html erin ('{0}<span>Meldingen</span>'): op het scherm staat alleen het stukje tussen de tags, dus dat onthouden we ook
const TAG = /<[^>]*>|\{\d+\}/, tags = (k) => find(k).split(TAG).forEach((d, i) => { const t = d.trim(); if (t && !I.out.has(t)) I.out.set(t, [k, [], 2, i]); });
const weer = (r) => (r[2] === 2 ? find(r[0]).split(TAG)[r[3]] || '' : r[2] ? vert(r[0]) : vul(find(r[0]), r[1].map(terug))).trim();
export function _t(k, ...a) { if (typeof k !== 'string') return k; return note(vul(find(k), a), k, a); }
export function _ta(o, ...keys) { for (const p of keys) { let v = o[p]; Object.defineProperty(o, p, { enumerable: true, configurable: true, get: () => (typeof v === 'string' ? _t(v) : v), set: (n) => { v = n; } }); } return o; }
export function _x(s) { if (typeof s !== 'string' || !s) return s; const r = vert(s); if (!I.out.has(r.trim())) { note(r, s, []); I.out.get(r.trim())?.push(1); } return r; }
function vert(s, diep = 0) {
  const D = dict(); if (!D) return s; const v = D[s.trim()]; if (v !== undefined && !/\{\d\}/.test(v)) return v;
  if (!I.pat) I.pat = (G.__INF_EN_PAT || []).map(([k, e]) => { const n = []; return [new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d+)\}/g, (_, i) => { n.push(+i); return '([^]+?)'; }) + '$'), e, n]; });
  for (const [re, e, n] of I.pat) { const m = re.exec(s.trim()); if (m) { const a = []; n.forEach((i, j) => { a[i] = diep < 2 ? vert(m[j + 1], diep + 1) : m[j + 1]; }); return vul(e, a); } }
  if (s.includes('\n')) return s.split('\n').map((l) => (l ? vert(l, diep) : l)).join('\n');
  if (diep && s.includes(', ')) return s.split(', ').map((l) => vert(l, 2)).join(', ');
  return s;
}

// voor wat naar iemand anders gaat (meldingen): altijd de Nederlandse basistekst bewaren; de lezer ziet hem via _x in zijn eigen taal
export function userText(n) { const e = n && n.nodeType ? n : document.createTextNode(String(n ?? '')); (I.user || (I.user = new WeakSet())).add(e); return e; }
export function _nl(s) { const was = I.lang; if (was === 'nl') return typeof s === 'function' ? s() : s; I.lang = 'nl'; try { if (typeof s === 'function') return s(); const r = I.out.get(String(s).trim()); return r && !r[2] ? vul(r[0], r[1]) : s; } finally { I.lang = was; } }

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
const terug = (x) => { const r = typeof x === 'string' && I.out.get(x.trim()); return r && r[0] !== x && !r[2] ? vul(find(r[0]), r[1]) : typeof x === 'string' ? find(x) : x; };
function relabel(oud) {
  loop(document.body, (n, a, v) => {
    const s = STAT.get(n)?.[a], k = s && s.replace(/\s+/g, ' ').trim(); if (s && (v === s || v.trim() === (oud?.[k] ?? k))) { zet(n, a, I.lang === 'nl' ? s : find1(s, k)); return; }
    const t = v.trim(), r = I.out.get(t); if (r) zet(n, a, v.replace(t, () => weer(r) || t));
  });
  document.documentElement.lang = I.lang;
}
const laad = () => (G.__INF_EN ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/lang/en.js?v=' + V; s.onload = () => ok(); s.onerror = () => { s.remove(); no(new Error('taal')); }; document.head.append(s); }));
const roep = () => G.dispatchEvent(new CustomEvent('inf-lang', { detail: I.lang }));
// draai(fn): hoe het scherm wisselt (de app geeft een animatie mee)
export async function setLang(l, draai = (f) => f()) {
  l = l === 'en' ? 'en' : 'nl'; try { localStorage.setItem(KEY, l); } catch { /* privé */ } if (l === I.lang) return; if (l === 'en') await laad();
  await draai(() => { const oud = dict(); I.lang = l; relabel(oud); roep(); }); voorPush();
}
export async function setClock(c, draai = (f) => f()) { c = c === '12' ? '12' : '24'; try { localStorage.setItem(CKEY, c); } catch { /* privé */ } if (c === clock()) return; await draai(() => { I.clock = c; roep(); }); }
// pushmeldingen: de service worker (sw.js) kan niet bij localStorage; staat de app op Engels, dan ligt het woordenboek voor hem klaar in een eigen cache
async function voorPush() {
  try { const c = await caches.open('infinitum-taal'), oud = await c.match('/taal.json');
    if (I.lang !== 'en') { if (oud) await c.delete('/taal.json'); } else if (!oud || oud.headers.get('x-v') !== V) await c.put('/taal.json', new Response(JSON.stringify({ d: G.__INF_EN, p: G.__INF_EN_PAT }), { headers: { 'content-type': 'application/json', 'x-v': V } })); } catch { /* geen cache: dan blijven pushmeldingen Nederlands */ }
}
if (typeof caches !== 'undefined' && !I.push) { I.push = true; setTimeout(voorPush, 4000); }
export const langChosen = () => !!store(KEY);
if (typeof document !== 'undefined' && !I.scanned && document.body) { I.scanned = true; scan(); document.documentElement.lang = I.lang; }
