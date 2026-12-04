/* =====================  Pop-out venster (v0.23, v1.2.3)  =====================
   Zet het gesprek (bellen: call.js, spraakkanalen: voice.js) in een los venster, in de grote weergave (zoals op de pagina).
   Twee soorten (v1.2.3):
   - 'win': een gewoon venster (window.open). Sleep je naar je 2e scherm, maximaliseren kan; blijft niet vanzelf bovenaan.
   - 'pip': altijd bovenaan (Document Picture-in-Picture, Chrome/Edge op de computer; in de desktopapp maakt shim.js er een
            altijd-bovenaan venster van).
   Beide vensters horen bij dezelfde pagina (zelfde herkomst): de app bouwt de inhoud gewoon zelf en zet die in het venster. */
export const BIG = { w: 960, h: 640 };

const coarseOnly = () => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch { return false; } };

export function createPip() {
  let win = null, kind = '', poll = 0;
  const canPip = () => !!(window.documentPictureInPicture && window.documentPictureInPicture.requestWindow);
  // een los venster heeft alleen zin op een computer (telefoon/tablet: geen vensters naast elkaar)
  const canWin = () => typeof window.open === 'function' && !coarseOnly() && innerWidth > 800;
  const supported = () => canPip() || canWin();
  const active = () => !!(win && !win.closed);
  const host = () => (active() ? win.document.body : document.body);

  function copyStyles(w, title) {
    let d = w.document;
    // een leeg venster van window.open staat in de "quirks"-modus (oude regels voor breedte/hoogte): eerst een echte pagina maken
    if (d.compatMode === 'BackCompat') {
      d.open(); d.write('<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title></title></head><body></body></html>'); d.close();
      d = w.document;
    }
    d.head.querySelectorAll('style[data-inf], link[data-inf]').forEach(n => n.remove());
    for (const sh of document.styleSheets) {
      try { const st = d.createElement('style'); st.dataset.inf = '1'; st.textContent = [...sh.cssRules].map(r => r.cssText).join('\n'); d.head.append(st); }
      catch { if (sh.href) { const l = d.createElement('link'); l.dataset.inf = '1'; l.rel = 'stylesheet'; l.href = sh.href; d.head.append(l); } }
    }
    for (const a of ['data-theme', 'data-perf', 'data-bg']) { const v = document.documentElement.getAttribute(a); if (v) d.documentElement.setAttribute(a, v); }
    d.documentElement.classList.add('pop-doc');
    d.title = title || 'Infinitum';
    d.body.replaceChildren();
    const cs = getComputedStyle(document.body);
    Object.assign(d.body.style, { margin: '0', background: cs.backgroundColor, color: cs.color, fontFamily: cs.fontFamily, overflow: 'hidden' });
    return d;
  }

  // opent het venster (alleen aanroepen vanuit een klik); onClosed wordt aangeroepen als het venster weer dicht is (ook door de gebruiker)
  async function open(type, onClosed, title) {
    if (active()) return false;
    let w = null;
    if (type === 'pip') {
      if (!canPip()) return false;
      w = await window.documentPictureInPicture.requestWindow({ width: BIG.w, height: BIG.h });
    } else {
      const left = Math.round((screen.availLeft || 0) + Math.max(0, (screen.availWidth - BIG.w) / 2)), top = Math.round((screen.availTop || 0) + Math.max(0, (screen.availHeight - BIG.h) / 2));
      w = window.open('about:blank', 'infinitum-win', `popup=yes,width=${BIG.w},height=${BIG.h},left=${left},top=${top}`);
      if (!w) { const e = new Error('Het venster kon niet geopend worden.'); e.name = 'Blocked'; throw e; }
    }
    win = w; kind = type === 'pip' ? 'pip' : 'win';
    copyStyles(w, title);
    // de desktopapp maakt van het nep-volledig-scherm in een altijd-bovenaan venster een echt volledig scherm (zie desktop/shim.js);
    // omdat we de pagina in het venster net opnieuw hebben gemaakt, kijken we hier zelf mee
    if (window.infinitumDesktop?.pipFullscreen) {
      try {
        let was = false;
        new MutationObserver(() => { const on = w.document.documentElement.classList.contains('has-pfs'); if (on !== was) { was = on; window.infinitumDesktop.pipFullscreen(on); } })
          .observe(w.document.documentElement, { attributes: true, attributeFilter: ['class'] });
      } catch {}
    }
    const gone = () => { if (win !== w) return; win = null; kind = ''; clearInterval(poll); onClosed?.(); };
    w.addEventListener('pagehide', gone);
    clearInterval(poll); poll = setInterval(() => { if (w.closed) gone(); }, 700);   // een gewoon venster meldt sluiten niet altijd
    return true;
  }
  function close() { const w = win; win = null; kind = ''; clearInterval(poll); try { w?.close(); } catch {} }
  // de pagina gaat dicht of herladen: het losse venster ook (anders blijft er een leeg venster staan)
  window.addEventListener('pagehide', () => { if (active()) close(); });
  function focus() { try { win?.focus(); } catch {} }

  return { supported, canPip, canWin, active, host, open, close, focus, kind: () => (active() ? kind : ''), doc: () => (active() ? win.document : null) };
}
