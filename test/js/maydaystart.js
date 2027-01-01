/* Mayday Madness openen. Op een telefoon is het spel altijd liggend: houd je hem rechtop (of staat automatisch draaien uit), dan tekenen we alles een kwartslag gedraaid.
   Daarvoor staat het spel in een vak dat altijd breder is dan hoog; binnenin merkt niemand iets van het draaien. Op een tablet of computer start het spel gewoon meteen. */
const ouder = (() => { try { return parent !== window && parent.document ? parent : null; } catch { return null; } })(), binnen = !!ouder?.__mmSchil;
const telefoon = Math.min(screen.width, screen.height) < 600 && (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches);
if (telefoon && !binnen) schil(); else import('./mayday.js?v=1.0.17');
function schil() {
  const app = ouder?.__infQuiz?.mayday ? ouder : null, q = new URLSearchParams(location.search), doos = document.getElementById('mayday'), root = document.documentElement; q.delete('in'); let om = null, bij = '';
  if (app) { globalThis.__infQuiz = app.__infQuiz; app.__infQuiz.vol?.(true); }
  const adres = (s) => { try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); } catch { /* bestand geopend */ } }; adres(q.toString());
  /* hoeveel ruimte de camera en de streep onderin nodig hebben */
  const top = app?.document || document, meter = top.createElement('div'); meter.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; top.body.append(meter); addEventListener('pagehide', () => meter.remove());
  const zoeken = new URLSearchParams(q); zoeken.set('in', '1'); const vak = document.createElement('iframe'); vak.title = document.title; vak.allow = 'autoplay; encrypted-media; clipboard-write; screen-wake-lock; web-share; gamepad; fullscreen';
  const typt = () => { try { return /^(INPUT|TEXTAREA)$/.test(vak.contentDocument.activeElement?.tagName) && vak.contentDocument.activeElement.type !== 'range'; } catch { return false; } };
  const maat = () => {
    const b = innerWidth, hh = innerHeight; if (!b || !hh || (om !== null && b === maat.b && typt())) return; maat.b = b; om = hh > b; Object.assign(vak.style, { width: (om ? hh : b) + 'px', height: (om ? b : hh) + 'px', transform: om ? `translateX(${b}px) rotate(90deg)` : 'none' });
    const c = getComputedStyle(meter), [t, r, o, l] = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft]; bij = om ? [r, o, l, t] : [t, r, o, l]; rand();
  }, rand = () => { try { const s = vak.contentDocument?.documentElement?.style; if (s && bij) ['--sat', '--sar', '--sab', '--sal'].forEach((k, i) => s.setProperty(k, bij[i])); } catch { /* nog niet geladen */ } };
  /* het spel vraagt om het hele scherm: dan mag een Android-telefoon ook echt liggen */
  const vol = (aan) => { if (app) return; const zet = () => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* kan hier niet */ } }; try { if (aan && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !document.fullscreenElement) root.requestFullscreen?.({ navigationUI: 'hide' })?.then(zet, () => {}); else if (aan) zet(); } catch { /* kan hier niet */ } };
  globalThis.__mmSchil = { adres, vol, rand, get om() { return om; } }; root.classList.add('schil'); Object.assign(vak.style, { position: 'fixed', left: 0, top: 0, border: 0, transformOrigin: '0 0', background: '#86b9b6' }); maat(); vak.src = location.pathname + '?' + zoeken; vak.addEventListener('load', () => { rand(); vak.contentWindow.focus(); }); doos.replaceChildren(vak);
  addEventListener('resize', maat); addEventListener('orientationchange', () => setTimeout(maat, 250)); globalThis.visualViewport?.addEventListener('resize', maat); addEventListener('focusout', () => setTimeout(maat, 300));
}
