import { _t } from './i18n.js?v=1.0.100';
/* =====================  Pop-out venster (v0.23, v1.2.3, v1.2.3)  =====================
   Zet het gesprek (bellen: call.js, spraakkanalen: voice.js) in een los venster, in de grote weergave (zoals op de pagina).
   v1.2.3: alleen nog een gewoon venster (window.open), in de browser en in de desktopapp. Sleep je naar je 2e scherm,
   maximaliseren kan; het blijft niet vanzelf bovenaan. (Het "altijd bovenaan"-venster is weg.)
   Het venster hoort bij dezelfde pagina (zelfde herkomst): de app bouwt de inhoud gewoon zelf en zet die in het venster.
   De achtergrond van de app (afbeelding + wazig glas) komt mee. */
import { watchDoc } from './fs-idle.js?v=2.4.1';
export const BIG = { w: 960, h: 640 };

const coarseOnly = () => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch { return false; } };

export function createPip() {
  let win = null, poll = 0;
  // een los venster heeft alleen zin op een computer (telefoon/tablet: geen vensters naast elkaar)
  const canWin = () => typeof window.open === 'function' && !coarseOnly() && innerWidth > 800;
  const supported = canWin;
  const active = () => !!(win && !win.closed);
  const host = () => (active() ? win.document.body : document.body);

  function copyStyles(w, title) {
    let d = w.document;
    // een leeg venster van window.open staat in de "quirks"-modus (oude regels voor breedte/hoogte): eerst een echte pagina maken
    if (d.compatMode === 'BackCompat') {
      // met <base>, zodat de achtergrondafbeeldingen uit de stijlen (url(assets/...)) ook in het venster gevonden worden
      const base = new URL('./', location.href).href.replace(/"/g, '%22');
      d.open(); d.write(_t('<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><base href="{0}"><title></title></head><body></body></html>', base)); d.close();
      d = w.document;
    }
    d.head.querySelectorAll('style[data-inf], link[data-inf]').forEach(n => n.remove());
    for (const sh of document.styleSheets) {
      try { const st = d.createElement('style'); st.dataset.inf = '1'; st.textContent = [...sh.cssRules].map(r => r.cssText).join('\n'); d.head.append(st); }
      catch { if (sh.href) { const l = d.createElement('link'); l.dataset.inf = '1'; l.rel = 'stylesheet'; l.href = sh.href; d.head.append(l); } }
    }
    for (const a of ['data-theme', 'data-perf', 'data-bg']) { const v = document.documentElement.getAttribute(a); if (v) d.documentElement.setAttribute(a, v); }
    d.documentElement.classList.add('pop-doc');
    d.title = title || _t('Infinitum');
    d.body.replaceChildren();
    // geen vaste kleur over de achtergrond heen: de stijlen van de app zetten de afbeelding (body::after) zelf neer
    const cs = getComputedStyle(document.body);
    Object.assign(d.body.style, { margin: '0', color: cs.color, fontFamily: cs.fontFamily, overflow: 'hidden' });
    return d;
  }

  // opent het venster (alleen aanroepen vanuit een klik); onClosed wordt aangeroepen als het venster weer dicht is (ook door de gebruiker)
  async function open(onClosed, title) {
    if (active() || !canWin()) return false;
    const left = Math.round((screen.availLeft || 0) + Math.max(0, (screen.availWidth - BIG.w) / 2)), top = Math.round((screen.availTop || 0) + Math.max(0, (screen.availHeight - BIG.h) / 2));
    const w = window.open('about:blank', 'infinitum-win', _t('popup=yes,width={0},height={1},left={2},top={3}', BIG.w, BIG.h, left, top));
    if (!w) { const e = new Error(_t('Het venster kon niet geopend worden.')); e.name = _t('Blocked'); throw e; }
    win = w;
    const d = copyStyles(w, title);
    watchDoc(d);   // volledig scherm in het venster: na 3 s verdwijnen de knopjes
    // de desktopapp maakt van het nep-volledig-scherm in het venster een echt volledig scherm (zie desktop/main.js)
    if (window.infinitumDesktop?.pipFullscreen) {
      try {
        let was = false;
        new MutationObserver(() => { const on = w.document.documentElement.classList.contains('has-pfs'); if (on !== was) { was = on; window.infinitumDesktop.pipFullscreen(on); } })
          .observe(w.document.documentElement, { attributes: true, attributeFilter: ['class'] });
      } catch {}
    }
    const gone = () => { if (win !== w) return; win = null; clearInterval(poll); onClosed?.(); };
    w.addEventListener('pagehide', gone);
    clearInterval(poll); poll = setInterval(() => { if (w.closed) gone(); }, 700);   // een gewoon venster meldt sluiten niet altijd
    return true;
  }
  function close() { const w = win; win = null; clearInterval(poll); try { w?.close(); } catch {} }
  // de pagina gaat dicht of herladen: het losse venster ook (anders blijft er een leeg venster staan)
  window.addEventListener('pagehide', () => { if (active()) close(); });
  function focus() { try { win?.focus(); } catch {} }

  return { supported, canWin, active, host, open, close, focus, doc: () => (active() ? win.document : null) };
}
