/* Wobbly Neighbours openen. Op een telefoon is het spel altijd liggend, net als Mayday Madness: houd je hem rechtop, dan staat alles een kwartslag gedraaid in een eigen vak. Op een tablet of computer start het meteen. */
const ouder = (() => { try { return parent !== window && parent.document ? parent : null; } catch { return null; } })(), binnen = !!ouder?.__wnSchil;
const telefoon = Math.min(screen.width, screen.height) < 600 && (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches);
if (telefoon && !binnen) schil(); else import('./wobbly.js?v=1.0.3');
function schil() {
  const app = ouder?.__infQuiz ? ouder : null, doos = document.getElementById('wobbly'), root = document.documentElement; let om = null, bij = ''; if (app) { globalThis.__infQuiz = app.__infQuiz; app.__infQuiz.vol?.(true); }
  /* hoeveel ruimte de camera en de streep onderin nodig hebben */
  const top = app?.document || document, meter = top.createElement('div'); meter.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; top.body.append(meter); addEventListener('pagehide', () => meter.remove());
  const vak = document.createElement('iframe'); vak.title = document.title; vak.allow = 'autoplay; screen-wake-lock; gamepad; fullscreen';
  const maat = () => { const b = innerWidth, h = innerHeight; if (!b || !h) return; om = h > b; Object.assign(vak.style, { width: (om ? h : b) + 'px', height: (om ? b : h) + 'px', transform: om ? `translateX(${b}px) rotate(90deg)` : 'none' }); const c = getComputedStyle(meter), [t, r, o, l] = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft]; bij = om ? [r, o, l, t] : [t, r, o, l]; rand(); };
  const rand = () => { try { const s = vak.contentDocument?.documentElement?.style; if (s && bij) ['--sat', '--sar', '--sab', '--sal'].forEach((k, i) => s.setProperty(k, bij[i])); } catch { /* nog niet geladen */ } };
  /* het spel vraagt om het hele scherm: dan mag een Android-telefoon ook echt liggen */
  const vol = () => { if (app) return; const zet = () => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* kan hier niet */ } }; try { if (!matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !document.fullscreenElement) root.requestFullscreen?.({ navigationUI: 'hide' })?.then(zet, () => {}); else zet(); } catch { /* kan hier niet */ } };
  globalThis.__wnSchil = { vol }; root.classList.add('schil'); Object.assign(vak.style, { position: 'fixed', left: 0, top: 0, border: 0, transformOrigin: '0 0', background: '#8ecb62' }); maat(); vak.src = location.pathname + '?in=1' + location.search.replace('?', '&'); vak.addEventListener('load', () => { rand(); vak.contentWindow.focus(); }); doos.replaceChildren(vak);
  addEventListener('resize', maat); addEventListener('orientationchange', () => setTimeout(maat, 250)); globalThis.visualViewport?.addEventListener('resize', maat);
}
