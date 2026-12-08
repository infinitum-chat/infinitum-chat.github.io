/* Volledig scherm (v0.29): na 3 seconden niks doen verdwijnen de zwevende kaart, de balk en de knopjes, zodat de stream zo groot
   mogelijk is. Beweeg je de muis, raak je het scherm aan of druk je op een toets, dan komen ze meteen terug.
   Werkt voor het schermenblok (.vr-multi), het losse gespreksscherm (.call-fsbox) en (v1.2.3) de stream van een 1-op-1-gesprek
   in het losse venster (.call-vid): alleen de klasse 'fs-idle' op het fullscreen-element wordt gezet, de rest regelt de CSS.
   v1.2.3: werkt per document, dus ook in het losse venster (watchDoc, aangeroepen door pip.js). */
const IDLE_MS = 3000;
import { fsElement } from './fs.js?v=1.0.19';

const isTarget = (e) => !!e && (e.classList.contains('vr-multi') || e.classList.contains('call-fsbox') || e.classList.contains('call-vid'));
const watched = new WeakSet();

export function watchDoc(d) {
  if (!d || watched.has(d)) return;
  watched.add(d);
  let el = null, timer = 0, dragging = false, held = false;
  // niet verbergen tijdens slepen, volume schuiven of met het stream-beheerpaneel open (v0.33)
  const hold = () => dragging || !!el?.querySelector('.call-card.drag, .vr-s-vg:focus-within, .vr-s-vol:active, .shq-back');
  const cur = () => (d === document ? fsElement() : (d.fullscreenElement || d.querySelector('.pfs')));
  function wake() {
    if (!el) return;
    if (!el.isConnected) { attach(null); return; }
    el.classList.remove('fs-idle');
    held = false;
    clearTimeout(timer);
    timer = setTimeout(sleep, IDLE_MS);
  }
  function sleep() {
    if (!el) return;
    if (!el.isConnected) { attach(null); return; }
    if (hold()) { held = true; timer = setTimeout(sleep, 500); return; }
    if (held) { held = false; wake(); return; }   // net klaar met het paneel: bediening nog 3 s laten staan, dan pas netjes weg
    el.classList.add('fs-idle');
  }
  function attach(next) {
    if (el === next) return;
    if (el) el.classList.remove('fs-idle');
    clearTimeout(timer);
    el = next;
    if (el) wake();
  }
  d.addEventListener('fullscreenchange', () => { const f = cur(); attach(isTarget(f) ? f : null); });   // echt of nep-volledig-scherm (zie fs.js)
  // een kleine drempel, zodat een trillende muis de knoppen niet de hele tijd terugbrengt
  let lx = -1, ly = -1;
  d.addEventListener('mousemove', (e) => {
    if (!el) return;
    if (Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly) < 3) return;
    lx = e.clientX; ly = e.clientY; wake();
  }, { passive: true });
  d.addEventListener('pointerdown', (e) => { if (el) { dragging = !!e.target.closest?.('.call-card'); wake(); } }, { passive: true, capture: true });
  d.addEventListener('pointerup', () => { dragging = false; if (el) wake(); }, { passive: true, capture: true });
  d.addEventListener('pointercancel', () => { dragging = false; }, { passive: true, capture: true });
  d.addEventListener('touchstart', () => { if (el) wake(); }, { passive: true, capture: true });
  d.addEventListener('keydown', () => { if (el) wake(); }, { capture: true });
  d.addEventListener('wheel', () => { if (el) wake(); }, { passive: true });
  // het element kan al op volledig scherm staan (bijv. na opnieuw tekenen in het losse venster)
  const f = cur(); if (isTarget(f)) attach(f);
}

watchDoc(document);
