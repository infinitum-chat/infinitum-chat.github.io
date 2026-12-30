/* Vegen op de Feed (telefoon en tablet). Hoort bij js/feed.js, dat alles geeft wat hier nodig is (C).
   - bovenaan omlaag trekken = vernieuwen: C.verver() geeft een Promise, of is null als dat hier niet kan
   - opzij vegen = het kopje ernaast (Voor jou, Volgend, Video's): C.naast(d) geeft een functie, of null als er niets naast zit
   - de plusknop: wordt klein zodra je scrolt. Eerst tikken = weer groot, dan pas doet hij het. */
import { zp } from './zoom.js?v=1.2.21';
const VER = 64, MAX = 96, kalm = () => document.documentElement.dataset.perf === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const smal = () => matchMedia('(max-width: 800px)').matches;

export function createVeeg(C) {
  const { h } = C; let klein = false, bij = '', komt = 0;   // komt = van welke kant de volgende bladzijde binnenschuift
  const vak = (pane) => pane.querySelector(':scope > .fd-vb, :scope > .fd-w');
  // iets dat zelf opzij schuift (foto's, verhalen, rijtjes), een schuif of een tekstvak: daar blijven we af
  const eigen = (e, pane) => { for (let x = e; x && x !== pane; x = x.parentElement) { if (x.matches('input, textarea, select, .fd-ho, .leaflet-container, canvas')) return true; if (x.scrollWidth > x.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(x).overflowX)) return true; } return false; };

  function vast(pane, blad) {
    if (bij !== blad) { bij = blad; klein = false; }
    const v = vak(pane), rol = blad === 'video' ? v : pane; if (!v) return;
    if (komt) { const d = komt; komt = 0; pane.classList.add('fd-schuif'); v.animate([{ transform: `translateX(${d * 100}%)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, .8, .3, 1)' }).finished.catch(() => {}).then(() => pane.classList.remove('fd-schuif')); }
    let s = null, bezig = false, ring = null;
    const zetRing = (y) => { ring ||= pane.appendChild(h('div', { class: 'fd-trek', 'aria-hidden': 'true' }, h('i'))); ring.style.setProperty('--y', zp(y) + 'px'); ring.style.setProperty('--k', Math.min(1, y / VER)); };
    const wegRing = () => { const r = ring; ring = null; if (!r) return; r.classList.add('weg'); setTimeout(() => r.remove(), 200); };
    const los = () => { v.style.transform = ''; setTimeout(() => { if (!s) { v.style.transition = ''; pane.classList.remove('fd-schuif'); } }, 180); v.style.transition = kalm() ? '' : 'transform .17s ease-out'; };
    pane.addEventListener('touchstart', (e) => {
      if (s) { stop(false); return; } if (e.touches.length !== 1 || bezig || document.querySelector('dialog[open], .ctx') || !pane.contains(e.target) || e.target.closest('.fd-gp')) return;
      const t = e.touches[0]; s = { x: t.clientX, y: t.clientY, t: Date.now(), wat: '', d: 0, top: rol.scrollTop <= 0 && !(e.target.closest('.fd-vt')?.scrollTop > 0), eigen: eigen(e.target, pane) };
    }, { passive: true });
    pane.addEventListener('touchmove', (e) => {
      if (!s) return; const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
      if (!s.wat) {
        if (e.target.closest?.('.fd-vd.snel')) { if (e.cancelable) e.preventDefault(); return; }   // vinger vast op een video: die speelt nu sneller
        if (s.top && dy > 0 && dy > Math.abs(dx) && C.verver()) { if (rol.scrollTop > 0) { s = null; return; } if (e.cancelable) e.preventDefault(); if (dy < 10) return; s.wat = 'trek'; s.y += 10; }
        else if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { s = null; return; }
        else if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (s.eigen || !smal()) { s = null; return; } s.kant = dx < 0 ? 1 : -1; s.naar = C.naast(s.kant); s.wat = 'zij'; s.x += dx < 0 ? -14 : 14; pane.classList.add('fd-schuif'); v.style.transition = ''; }
        else return;
      }
      if (e.cancelable) e.preventDefault();
      if (s.wat === 'trek') { s.d = Math.min(MAX, Math.max(0, t.clientY - s.y) * .5); zetRing(s.d); ring.classList.toggle('ver', s.d >= VER); if (s.d >= VER && !s.tril) { s.tril = true; navigator.vibrate?.(8); } else if (s.d < VER) s.tril = false; return; }
      const d = t.clientX - s.x; s.d = s.naar && Math.sign(d) === -s.kant ? d : d * .18; v.style.transform = `translateX(${zp(s.d)}px)`;
    }, { passive: false });
    async function stop(goed) {
      if (!s) return; const q = s; s = null; if (!q.wat) return;
      if (q.wat === 'trek') {
        const f = goed && q.d >= VER ? C.verver() : null; if (!f) { wegRing(); return; }
        bezig = true; zetRing(VER); ring.classList.add('draait'); try { await f(); } finally { bezig = false; wegRing(); } return;
      }
      const ver = Math.abs(q.d), snel = ver > 40 && ver / Math.max(1, Date.now() - q.t) > .45;
      if (!goed || !q.naar || Math.sign(q.d) !== -q.kant || !(ver > pane.clientWidth * .28 || snel)) { los(); return; }
      if (kalm()) { q.naar(); return; }
      bezig = true; const a = v.animate([{ transform: `translateX(${zp(q.d)}px)` }, { transform: `translateX(${-q.kant * 100}%)` }], { duration: 130, easing: 'ease-in', fill: 'forwards' }); await a.finished.catch(() => {}); bezig = false;
      if (!pane.isConnected) return; komt = q.kant; q.naar(); komt = 0; if (pane.isConnected) { a.cancel(); los(); }
    }
    pane.addEventListener('touchend', () => stop(true), { passive: true }); pane.addEventListener('touchcancel', () => stop(false), { passive: true });

    const fab = pane.querySelector(':scope > .fd-fab'); if (!fab) return; fab.classList.toggle('klein', klein && smal());
    let hand = false, y0 = null; const raak = () => { hand = true; }; pane.addEventListener('touchmove', raak, { passive: true }); pane.addEventListener('wheel', raak, { passive: true });
    rol.addEventListener('scroll', () => { const y = rol.scrollTop; y0 ??= y; if (!hand) { y0 = y; return; } if (Math.abs(y - y0) < 24) return; y0 = y; if (!klein && smal() && !fab.classList.contains('mk-op')) { klein = true; fab.classList.add('klein'); } }, { passive: true });
    pane.addEventListener('click', (e) => { if (!e.target.closest?.('.fd-fab.klein')) return; e.stopImmediatePropagation(); e.preventDefault(); klein = false; hand = false; y0 = null; fab.classList.remove('klein'); }, true);
  }
  return { vast };
}
