/* Quiz (/games/quiz): kleine bouwstenen voor de pagina, los van de app zodat hij ook zonder account snel laadt. */
import { _t } from './i18n.js?v=1.0.105';
export function h(t, p, ...k) {
  const e = document.createElement(t); for (const [a, v] of Object.entries(p || {})) { if (v === null || v === undefined || v === false) { if (a in e && typeof e[a] === 'boolean') e[a] = false; continue; } if (a === 'text') e.textContent = v; else if (a === 'html') e.innerHTML = v; else if (a === 'class') e.className = v; else if (a.startsWith('on')) e.addEventListener(a.slice(2), v); else if (a in e && a !== 'list' && a !== 'style' && !a.includes('-')) e[a] = v; else e.setAttribute(a, v); }
  e.append(...k.flat(3).filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
export const $ = (q, e = document) => e.querySelector(q);
const s = (d, x = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${x}>${d}</svg>`;
export const IC = {
  terug: s('<path d="M15 5l-7 7 7 7"/>'), plus: s('<path d="M12 5v14M5 12h14"/>'), x: s('<path d="M6 6l12 12M18 6L6 18"/>'), meer: s('<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>'),
  ok: s('<path d="M5 12.5l4.5 4.5L19 7.5"/>', ' class="vink"'), foto: s('<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4"/>'), muziek: s('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
  speel: s('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'), pauze: s('<path d="M8 5v14M16 5v14"/>'), stop: s('<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>'), instel: s('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  mensen: s('<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19c.6-3.5 2.8-5 6-5s5.4 1.5 6 5"/><path d="M15.5 5.600a3.2 3.2 0 010 5.900M17.5 14.300c2 .6 3.2 2.1 3.5 4.7"/>'), mens: s('<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-4 3.5-5.8 7-5.800s6.2 1.8 7 5.8"/>'), greep: s('<path d="M5 9h14M5 15h14"/>'), zoek: s('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'), geluid: s('<path d="M5 10v4h3l4 3.5v-11L8 10z"/><path d="M16 9.5a4 4 0 010 5"/>'), stil: s('<path d="M5 10v4h3l4 3.5v-11L8 10z"/><path d="M16 10l4 4M20 10l-4 4"/>'), pijl: s('<path d="M9 5l7 7-7 7"/>'), groot: s('<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>'), klein: s('<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>')
};
let tt = 0; export function toast(t) { let e = $('.q-toast'); if (!e) document.body.append(e = h('div', { class: 'q-toast', role: 'status' })); const d = $('dialog[open]:last-of-type'); (d || document.body).append(e); e.textContent = t; e.classList.add('aan'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('aan'), 3600); }
/* Een venster. knoppen: [[tekst, wat (geeft false = open laten), soort]] ; geeft { el, dicht } */
export function venster(titel, inhoud, knoppen = [], o = {}) {
  const d = h('dialog', { class: 'q-ven' + (o.breed ? ' breed' : ''), 'aria-label': titel }), dicht = () => { if (d.isConnected) { d.close(); d.remove(); o.dicht?.(); } };
  const kn = knoppen.map(([t, f, c]) => h('button', { type: 'button', class: 'kn ' + (c || ''), text: t, onclick: async (e) => { const b = e.currentTarget; b.disabled = true; let r; try { r = await f?.(); } catch (x) { toast(x.message); r = false; } b.disabled = false; if (r !== false) dicht(); } }));
  d.append(h('div', { class: 'q-vk' }, h('h2', { text: titel }), h('button', { type: 'button', class: 'ic', html: IC.x, 'aria-label': _t('Sluiten'), onclick: dicht })), h('div', { class: 'q-vi' }, inhoud), kn.length ? h('div', { class: 'q-vb' }, kn) : null);
  d.addEventListener('cancel', (e) => { e.preventDefault(); dicht(); }); d.addEventListener('pointerdown', (e) => { if (e.target === d) dicht(); }); document.body.append(d); d.showModal(); return { el: d, dicht, kn };
}
export const vraag = (titel, tekst, ja, soort = 'rood') => new Promise((ok) => { let r = false; venster(titel, h('p', { text: tekst }), [[_t('Annuleren')], [ja, () => { r = true; }, soort]], { dicht: () => ok(r) }); });
export function menu(anker, items) {
  $('.q-menu')?.remove(); const w = $('dialog[open]:last-of-type') || document.body, m = h('div', { class: 'q-menu', role: 'menu' }), weg = () => { m.remove(); removeEventListener('pointerdown', buiten, true); removeEventListener('keydown', toets, true); }, buiten = (e) => { if (!m.contains(e.target)) weg(); }, toets = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); weg(); anker.focus(); } };
  m.append(...items.filter(Boolean).map(([t, f, c, d]) => h('button', { type: 'button', role: 'menuitem', class: c || '', onclick: () => { weg(); f(); } }, d ? [h('b', { text: t }), h('small', { text: d })] : t))); w.append(m);
  const r = anker.getBoundingClientRect(), b = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, r.right - b.width)) + 'px'; m.style.top = (r.bottom + b.height + 12 > innerHeight ? Math.max(8, r.top - b.height - 6) : r.bottom + 6) + 'px'; setTimeout(() => { addEventListener('pointerdown', buiten, true); addEventListener('keydown', toets, true); }); m.firstChild?.focus();
}
export const seg = (opties, nu, kies, label) => { const e = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label || '' }), t = (v) => { for (const b of e.children) { const a = b._v === v; b.classList.toggle('aan', a); b.setAttribute('aria-checked', a); } }; for (const [v, x] of opties) { const b = h('button', { type: 'button', role: 'radio', text: x, onclick: () => { t(v); kies(v); } }); b._v = v; e.append(b); } t(nu); return e; };
export const schuif = (tekst, aan, kies, uitleg) => { const i = h('input', { type: 'checkbox', checked: !!aan, onchange: () => kies(i.checked) }); return h('label', { class: 'tog' }, h('span', {}, h('b', { text: tekst }), uitleg ? h('small', { text: uitleg }) : null), i, h('i')); };
export const kies = (opties, nu, f, label) => { const e = h('select', { class: 'inp', 'aria-label': label || '', onchange: () => f(opties[e.selectedIndex][0]) }, opties.map(([v, t]) => h('option', { text: t, selected: v === nu }))); return e; };
export const veld = (label, el, uitleg) => h('div', { class: 'veld' }, h('span', {}, h('b', { text: label }), uitleg ? h('small', { text: uitleg }) : null), el);
/* Slepen om te ordenen: pak de greep (.greep) en schuif. klaar(van, naar) */
export function sorteer(lijst, klaar, q = ':scope > .sorteer') {
  lijst.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('.greep'), it = g && g.closest('.sorteer'); if (!it || it.parentElement !== lijst || e.button) return; e.preventDefault(); const rij = [...lijst.querySelectorAll(q)], van = rij.indexOf(it), y0 = e.clientY, H = rij.map((x) => x.getBoundingClientRect()), stap = H.length > 1 ? Math.abs(H[1].top - H[0].top) : H[0].height; let naar = van; g.setPointerCapture(e.pointerId); it.classList.add('sleep');
    const mv = (v) => { const dy = v.clientY - y0, mid = H[van].top + H[van].height / 2 + dy; it.style.transform = `translateY(${dy}px)`; naar = H.reduce((n, r, i) => (i !== van && (i < van ? mid < r.top + r.height / 2 : mid > r.top + r.height / 2) ? (i < van ? Math.min(n, i) : Math.max(n, i)) : n), van); rij.forEach((x, i) => { if (i !== van) x.style.transform = i > van && i <= naar ? `translateY(${-stap}px)` : i < van && i >= naar ? `translateY(${stap}px)` : ''; }); };
    const op = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', op); g.removeEventListener('pointercancel', op); it.classList.remove('sleep'); rij.forEach((x) => { x.style.transform = ''; }); if (naar !== van) klaar(van, naar); }; g.addEventListener('pointermove', mv); g.addEventListener('pointerup', op); g.addEventListener('pointercancel', op);
  });
}
export const nr = (n) => Number(n || 0).toLocaleString('nl-NL');
export const klok = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');

/* ---------- bewaren in deze browser (IndexedDB; in een privévenster alleen zolang de pagina open is) ---------- */
const mem = { quiz: new Map(), foto: new Map() }; let dbp = null; export const winkel = { ok: true };
const db = () => dbp || (dbp = new Promise((ok) => { try { const r = indexedDB.open('infinitum-quiz', 1); r.onupgradeneeded = () => { for (const n of ['quiz', 'foto']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => { winkel.ok = false; ok(null); }; } catch { winkel.ok = false; ok(null); } }));
const doe = async (s_, f, mode = 'readonly') => { const d = await db(); if (!d) return undefined; return new Promise((ok, nee) => { const t = d.transaction(s_, mode), r = f(t.objectStore(s_)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => nee(new Error(_t('Deze browser heeft geen ruimte meer om je quiz te bewaren.'))); }); };
export const hier = {
  zet: async (s_, k, v) => { mem[s_].set(k, v); await doe(s_, (o) => o.put(v, k), 'readwrite'); if (s_ === 'quiz') navigator.storage?.persist?.().catch?.(() => {}); },
  haal: async (s_, k) => mem[s_].get(k) ?? (await doe(s_, (o) => o.get(k)).catch(() => undefined)), weg: async (s_, k) => { mem[s_].delete(k); await doe(s_, (o) => o.delete(k), 'readwrite'); },
  alle: async (s_) => { const l = await doe(s_, (o) => o.getAll()).catch(() => null); return l || [...mem[s_].values()]; }
};
export const id = (n = 20) => { const a = 'abcdefghijklmnopqrstuvwxyz0123456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => a[x % 36]).join(''); };
export const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privévenster */ } } };

/* geluidjes uit? (de geluiden zelf: js/quizklank.js) */
export const stil = () => ls.get('infinitum-quiz-stil', false);
/* hoe hard staat wat op dit apparaat: achter (wachtkamer), geluid (geluidjes) en muziek (bij de vragen), van 0 tot 100. Instellen: js/quizvolume.js */
const VOL = 'infinitum-quiz-volume', volL = new Set(); export const volume = (k) => { const n = Number(ls.get(VOL, {})?.[k] ?? 60); return n >= 0 && n <= 100 ? n : 60; }, zetVolume = (k, n) => { ls.set(VOL, { ...ls.get(VOL, {}), [k]: n }); for (const f of volL) f(); }, bijVolume = (f) => { volL.add(f); return () => volL.delete(f); };
/* rustig aan, als iemand weinig beweging wil */
export const kalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* een getal laten oplopen; stap(deel) voor een geluidje onderweg */
export function telOp(e, van, naar, ms = 800, stap, vorm = nr) { if (!e) return; if (kalm() || van === naar || document.hidden) { e.textContent = vorm(naar); return; } const t0 = performance.now(); let l = 0; const f = (t) => { const d = Math.min(1, Math.max(0, (t - t0) / ms)), z = 1 - (1 - d) ** 3; e.textContent = vorm(Math.round(van + (naar - van) * z)); if (stap && d < 1 && t - l > 65) { l = t; stap(d); } if (d < 1 && e.isConnected) requestAnimationFrame(f); else e.textContent = vorm(naar); }; e.textContent = vorm(van); requestAnimationFrame(f); }
/* confetti over het hele scherm; ruimt zichzelf op */
export function confetti(n = 120, o = {}) {
  if (kalm() || document.hidden) return; const c = h('canvas', { class: 'q-conf', 'aria-hidden': 'true' }), r = Math.min(2, devicePixelRatio || 1), B = innerWidth, H = innerHeight, x = c.getContext('2d'), kl = ['#ff5a5f', '#ffc629', '#2fbf71', '#38a5ff', '#a184ff', '#ff85c8', '#fff']; c.width = B * r; c.height = H * r; document.body.append(c); x.scale(r, r);
  const l = Array.from({ length: n }, (_, i) => { const z = i % 2; return { x: o.midden ? B / 2 : z ? B + 10 : -10, y: o.midden ? H * .45 : H * .72, vx: (o.midden ? (Math.random() - .5) * 15 : (z ? -1 : 1) * (3 + Math.random() * Math.min(13, B / 75))), vy: -(o.midden ? 5 : 9) - Math.random() * 9, w: 6 + Math.random() * 7, h: 5 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - .5) * .35, k: kl[i % kl.length], s: Math.random() * 6 }; }); const t0 = performance.now(); let was = t0;
  const f = (t) => { const d = Math.min(3, (t - was) / 16.7); was = t; x.clearRect(0, 0, B, H); let nog = false; for (const p of l) { p.vy += .3 * d; p.vx *= .985 ** d; if (p.vy > 4) p.vy = 4; p.x += (p.vx + Math.sin(t / 260 + p.s) * .8) * d; p.y += p.vy * d; p.a += p.va * d; if (p.y > H + 20) continue; nog = true; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(t / 170 + p.s)); x.fillStyle = p.k; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); } if (nog && t - t0 < 7000 && c.isConnected) requestAnimationFrame(f); else c.remove(); }; requestAnimationFrame(f);
}
