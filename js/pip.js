import { _t } from './i18n.js?v=1.0.124';
/* =====================  Pop-out venster (v0.23, v1.2.3, v1.2.3)  =====================
   Zet het gesprek (bellen: call.js, spraakkanalen: voice.js) in een los venster, in de grote weergave (zoals op de pagina).
   v1.2.3: alleen nog een gewoon venster (window.open), in de browser en in de desktopapp. Sleep je naar je 2e scherm,
   maximaliseren kan; het blijft niet vanzelf bovenaan. (Het "altijd bovenaan"-venster is weg.)
   Het venster hoort bij dezelfde pagina (zelfde herkomst): de app bouwt de inhoud gewoon zelf en zet die in het venster.
   De achtergrond van de app (afbeelding + wazig glas) komt mee. */
import { NAAM } from './herlaad.js?v=1.0.22';
import { watchDoc } from './fs-idle.js?v=2.4.2';
export const BIG = { w: 960, h: 640 };

const coarseOnly = () => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch { return false; } };

/* Draait in het losse gespreksvenster zelf, dus los van de pagina. Herlaad je de pagina, dan blijft het venster staan waar het stond (2e scherm,
   gemaximaliseerd, volledig scherm) en neemt de nieuwe pagina het over. Ging de pagina echt dicht, of komt er niemand terug, dan gaat het venster
   vanzelf dicht. Wordt als tekst in het venster gezet: hier dus niets van de pagina gebruiken. */
function wachter() {
  const van = (() => { try { return window.opener.location.pathname; } catch { return ''; } })();
  let t = 0, los = 0;
  const dicht = () => { try { window.close(); } catch { /* al dicht */ } };
  const kijk = () => {
    const o = window.opener;
    if (!o || o.closed) return dicht();   // de pagina is gesloten
    if (!t) return;
    try { if (o.location.pathname !== van && o.location.href !== 'about:blank') { if (++los > 2) dicht(); } else los = 0; } catch { dicht(); }   // naar een andere pagina gegaan
  };
  setInterval(kijk, 300);
  /** de pagina gaat weg: even wachten op de nieuwe */
  window.__infWacht = (tekst) => {
    clearTimeout(t); t = setTimeout(dicht, 25000);
    if (document.querySelector('.pop-wacht')) return;
    const b = document.createElement('div'), s = document.createElement('span'); b.className = 'pop-wacht'; s.textContent = tekst; b.append(s); document.body.append(b);
  };
  /** de nieuwe pagina is er, maar het gesprek nog niet: iets langer wachten */
  window.__infNog = () => { if (t) { clearTimeout(t); t = setTimeout(dicht, 40000); } };
  /** overgenomen */
  window.__infKlaar = () => { clearTimeout(t); t = 0; los = 0; };
}

/** de wachter in een los venster zetten (één keer per venster) */
export function zetWachter(w) {
  const d = w.document; if (w.__infWacht || d.querySelector('script[data-wacht]')) return;
  const s = d.createElement('script'); s.dataset.wacht = '1'; s.textContent = '(' + wachter + ')()'; d.head.append(s);
}

export function createPip() {
  let win = null, poll = 0, gewoon = null, weg = null;   // gewoon = de plek toen het venster niet op volledig scherm stond
    // weg = waar het venster stond toen de pagina verdween (wordt daarna nog bewaard)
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
    // het venster let zelf op of de pagina er nog is (wachter): bij herladen blijft het staan en neemt de nieuwe pagina het over
    zetWachter(w);
    d.body.replaceChildren();
    // geen vaste kleur over de achtergrond heen: de stijlen van de app zetten de afbeelding (body::after) zelf neer
    const cs = getComputedStyle(document.body);
    Object.assign(d.body.style, { margin: '0', color: cs.color, fontFamily: cs.fontFamily, overflow: 'hidden' });
    return d;
  }

  // opent het venster (alleen aanroepen vanuit een klik); onClosed wordt aangeroepen als het venster weer dicht is (ook door de gebruiker)
  // plek (na herladen): het venster dat bleef staan overnemen, of anders een nieuw venster op dezelfde plek
  async function open(onClosed, title, plek) {
    if (active() || !canWin()) return false;
    const num = (v, a, b, z) => (Number.isFinite(+v) ? Math.round(Math.max(a, Math.min(b, +v))) : z), W = plek ? num(plek.w, 300, 9000, BIG.w) : BIG.w, H = plek ? num(plek.h, 200, 9000, BIG.h) : BIG.h;
    const left = plek ? num(plek.x, -20000, 20000, 0) : Math.round((screen.availLeft || 0) + Math.max(0, (screen.availWidth - BIG.w) / 2)), top = plek ? num(plek.y, -20000, 20000, 0) : Math.round((screen.availTop || 0) + Math.max(0, (screen.availHeight - BIG.h) / 2));
    const w = (plek && !plek.nieuw && neem()) || window.open('about:blank', NAAM, _t('popup=yes,width={0},height={1},left={2},top={3}', W, H, left, top));
    if (!w) { const e = new Error(_t('Het venster kon niet geopend worden.')); e.name = _t('Blocked'); throw e; }
    win = w;
    try { w.__infKlaar?.(); } catch { /* een nieuw venster */ }
    weg = null; gewoon = plek ? { x: left, y: top, w: W, h: H } : null;
    if (plek?.nieuw) setTimeout(() => {   // dat scherm is er niet meer (losgekoppeld): dan op een scherm dat er wel is
      try { const s = w.screen, x = s.availLeft || 0, y = s.availTop || 0; if (win === w && (w.screenX > x + s.availWidth - 60 || w.screenX + w.outerWidth < x + 60 || w.screenY > y + s.availHeight - 60 || w.screenY < y - 60)) w.moveTo(x + 40, y + 40); } catch { /* laten staan */ }
    }, 600);
    const d = copyStyles(w, title);
    if (plek) setTimeout(() => { if (win === w && !w.closed && !d.querySelector('.pfs')) d.documentElement.classList.remove('has-pfs'); }, 9000);   // de stream kwam niet terug: niet op een leeg volledig scherm blijven hangen
    watchDoc(d);   // volledig scherm in het venster: na 3 s verdwijnen de knopjes
    // de desktopapp maakt van het nep-volledig-scherm in het venster een echt volledig scherm (zie desktop/main.js)
    if (window.infinitumDesktop?.pipFullscreen) {
      try {
        let was = d.documentElement.classList.contains('has-pfs');   // na herladen kan het al op volledig scherm staan
        new MutationObserver(() => { const on = w.document.documentElement.classList.contains('has-pfs'); if (on !== was) { was = on; window.infinitumDesktop.pipFullscreen(on); } })
          .observe(w.document.documentElement, { attributes: true, attributeFilter: ['class'] });
      } catch {}
    }
    const gone = () => { if (win !== w) return; win = null; clearInterval(poll); onClosed?.(); };
    w.addEventListener('pagehide', gone);
    clearInterval(poll); poll = setInterval(() => { if (w.closed) return gone(); gewoon = plekNu() || gewoon; }, 700);   // een gewoon venster meldt sluiten niet altijd
    return true;
  }
  /** het venster van voor het herladen, of null */
  function neem() { try { const v = window.open('', NAAM); return v && v !== window && !v.closed ? v : null; } catch { return null; } }
  let volTot = 0;
  const plekNu = () => { try { if (win.document.documentElement.classList.contains('has-pfs')) { volTot = Date.now() + 1500; return null; } return Date.now() < volTot ? null : { x: win.screenX, y: win.screenY, w: win.innerWidth, h: win.innerHeight }; } catch { return null; } };   // net van volledig scherm af: even wachten tot het venster weer klein is
  const plek = () => { try { return active() ? plekNu() || gewoon || { x: win.screenX, y: win.screenY, w: win.innerWidth, h: win.innerHeight } : weg; } catch { return null; } };
  function close() { const w = win; win = null; clearInterval(poll); try { w?.close(); } catch {} }
  // de pagina gaat weg: het losse venster wacht even op de nieuwe pagina (herladen) en gaat anders zelf dicht (zie wachter)
  window.addEventListener('pagehide', () => { if (!active()) return; weg = plek(); try { if (win.__infWacht) { win.__infWacht(_t('Even opnieuw verbinden…')); win = null; clearInterval(poll); return; } } catch { /* dan sluiten */ } close(); });
  function focus() { try { win?.focus(); } catch {} }

  return { supported, canWin, active, host, open, close, focus, plek, doc: () => (active() ? win.document : null) };
}
