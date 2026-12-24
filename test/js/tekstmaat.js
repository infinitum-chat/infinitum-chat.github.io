/* v2.2.297: tekst op iPad en iPhone laten meeschalen met de GUI-schaal (Instellingen > Weergave).
   Safari op iPad en iPhone past lettergroottes zelf aan (-webkit-text-size-adjust) en rekent daarbij vanaf de opgegeven maat, zonder
   de CSS-zoom. Alles met een eigen lettergrootte bleef daardoor even groot, terwijl de vakjes en knoppen wel kleiner werden.
   We meten één keer wat dit apparaat doet, en zetten alleen dan iets neer (html[data-tm], zie styles.css):
   - 1: percentages tellen gewoon mee: dezelfde schaal nog een keer als percentage geeft precies de goede maat;
   - 2: ook dat wordt genegeerd (iPad met "desktopsite"): de aanpassing gaat uit en elk onderdeel rekent zijn letters opnieuw uit. */
let soort = -1;
function meet() {
  const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true');
  d.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;contain:layout';
  const breed = (zoom, pct) => {
    const w = document.createElement('div'), p = document.createElement('p');
    w.style.cssText = `zoom:${zoom};-webkit-text-size-adjust:${pct}%`;
    p.style.cssText = 'display:inline-block;margin:0;font:400 40px/1 monospace;white-space:nowrap'; p.textContent = 'Infinitum';
    w.append(p); d.append(w); return p;
  };
  const ps = [breed(1, 100), breed(.5, 100), breed(.5, 50)];
  document.body.append(d);
  const [een, half, pct] = ps.map((p) => p.offsetWidth || 1); d.remove();
  const goed = (v) => Math.abs(v / een - 1) < .12;   // offsetWidth is overal zonder de zoom: gaat het goed, dan is alles even breed
  return goed(half) ? 0 : goed(pct) ? 1 : 2;
}
/* Vóór het zetten van de zoom aanroepen (meten kan alleen eerlijk op 100%). z: 1 = 100% */
export function tekstMaat(z) {
  const root = document.documentElement;
  if (soort < 0) { if (!document.body) return; try { soort = meet(); } catch { soort = 0; } }
  if (!soort) return;
  root.dataset.tm = soort;
  if (soort === 1) root.style.setProperty('-webkit-text-size-adjust', z === 1 ? '100%' : z * 100 + '%');
}
