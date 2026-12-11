// v2.4.0: pijltje naast een knop in een gesprek of spraakkanaal (microfoon, camera, stream): klik = een klein menu om te kiezen
// welke microfoon/camera, de kwaliteit of een ander venster. Werkt ook in het losse venster (daar geen GUI-schaal).
import { zvw, zvh, zrect } from './zoom.js?v=1.2.18';

const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
let open = null;   // { el, doc, off }

export function closeArrowMenu() {
  if (!open) return;
  const o = open; open = null;
  o.off(); o.el.remove(); o.btn?.classList.remove('on');
}

/* knop + pijltje in één vakje. load() geeft (eventueel async) de regels van het menu:
   { head: 'Microfoon' } | { label, sub?, checked?, run } | { sep: true } | { note: 'tekst' } */
export function withArrow(h, btn, label, load) {
  const arr = h('button', { class: 'arr-b', type: 'button', html: CHEV, title: label, 'aria-label': label, 'aria-haspopup': 'menu',
    onclick: (e) => { e.stopPropagation(); if (open?.btn === arr) return closeArrowMenu(); showMenu(h, arr, label, load); } });
  return h('span', { class: 'arr-wrap' }, btn, arr);
}

async function showMenu(h, arr, label, load) {
  closeArrowMenu();
  const doc = arr.ownerDocument;
  let rows; try { rows = await load(); } catch { rows = []; }
  if (!arr.isConnected) return;
  closeArrowMenu();
  const items = [];
  for (const r of rows || []) {
    if (!r) continue;
    if (r.sep) { items.push(h('div', { class: 'arr-sep' })); continue; }
    if (r.head) { items.push(h('div', { class: 'arr-head', text: r.head })); continue; }
    if (r.note) { items.push(h('div', { class: 'arr-note', text: r.note })); continue; }
    items.push(h('button', { class: 'ctx-i arr-i' + (r.checked ? ' sel' : ''), type: 'button', role: r.checked == null ? 'menuitem' : 'menuitemradio', 'aria-checked': r.checked == null ? null : String(!!r.checked),
      onclick: (e) => { e.stopPropagation(); closeArrowMenu(); r.run?.(); } },
      h('span', { class: 'ctx-ic arr-ck', html: r.checked ? CHECK : r.icon || '' }),
      h('span', { class: 'arr-t' }, h('span', { text: r.label }), r.sub ? h('small', { text: r.sub }) : null)));
  }
  const el = h('div', { class: 'ctx arr-menu', role: 'menu', 'aria-label': label }, items);
  // tijdens volledig scherm (echt of nep) in het fullscreen-element, anders ligt het menu achter de stream
  const fsEl = doc.fullscreenElement || doc.querySelector('.pfs');
  (fsEl && fsEl !== doc.body ? fsEl : doc.body).append(el);
  // boven de knop (de knoppen staan onderaan); past dat niet, dan eronder
  const main = doc === document, w = doc.defaultView;
  const br = main ? zrect(arr.parentElement) : arr.parentElement.getBoundingClientRect();
  const mr = main ? zrect(el) : el.getBoundingClientRect();
  const vw = main ? zvw() : w.innerWidth, vh = main ? zvh() : w.innerHeight;
  let top = br.top - mr.height - 8; if (top < 8) top = Math.min(br.bottom + 8, vh - mr.height - 8);
  el.style.left = Math.max(8, Math.min(br.left + br.width / 2 - mr.width / 2, vw - mr.width - 8)) + 'px';
  el.style.top = Math.max(8, top) + 'px';
  const down = (e) => { if (!el.contains(e.target) && e.target !== arr && !arr.contains(e.target)) closeArrowMenu(); };
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeArrowMenu(); arr.focus?.({ preventScroll: true }); } };
  const blur = () => closeArrowMenu();
  doc.addEventListener('pointerdown', down, true); doc.addEventListener('keydown', key, true); w.addEventListener('blur', blur); w.addEventListener('resize', blur);
  open = { el, doc, btn: arr, off: () => { doc.removeEventListener('pointerdown', down, true); doc.removeEventListener('keydown', key, true); w.removeEventListener('blur', blur); w.removeEventListener('resize', blur); } };
  arr.classList.add('on');
  (el.querySelector('.arr-i.sel') || el.querySelector('.arr-i'))?.focus({ preventScroll: true });
}
