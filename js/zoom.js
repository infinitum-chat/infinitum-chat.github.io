/* v1.2.3: GUI-schaal (Instellingen > Weergave) zonder rare bijwerkingen.
   De schaal werkt met CSS `zoom` op <html>. Browsers gaan daar verschillend mee om:
   - schermcoördinaten (muis/vinger: clientX/Y, innerWidth/Height) zijn overal echte schermpixels, terwijl alles wat we zelf
     plaatsen (style.left/top) met de zoom wordt vermenigvuldigd. Een menu op clientX kwam bij 80% dus op 0,8 x de plek;
   - getBoundingClientRect geeft in Chrome schermpixels, maar in Safari (WebKit) CSS-pixels zonder de zoom;
   - de veilige randen (notch/Dynamic Island, home-balk: env(safe-area-inset-*)) en vh/vw-eenheden schalen mee, zodat de app bij
     een kleinere schaal in de Dynamic Island schoof en onderaan niet tot de rand kwam.
   Daarom meten we het hier in de browser zelf en rekenen we alles om naar "app-pixels" (CSS-pixels binnen de zoom):
   - zp(v): een schermmaat (clientX, innerWidth, ...) -> app-pixels;
   - zrect(el): getBoundingClientRect in app-pixels (werkt in Chrome en Safari);
   - CSS-variabelen --sat/--sar/--sab/--sal (echte veilige randen) en --vw1/--vh1 (1% van het scherm), in app-pixels. */

export const ZM = { z: 1, k: 1 };
export const zp = (v) => v / ZM.z;
export const zvw = () => innerWidth / ZM.z;
export const zvh = () => innerHeight / ZM.z;
export function zrect(el) {
  const r = el.getBoundingClientRect(), k = ZM.k;
  if (k === 1) return r;
  return { left: r.left / k, top: r.top / k, right: r.right / k, bottom: r.bottom / k, width: r.width / k, height: r.height / k, x: r.left / k, y: r.top / k };
}
// een plek op het scherm (clientX/Y van een klik) -> app-pixels
export const zpt = (x, y) => [zp(x), zp(y)];

let insetProbe = null, rectProbe = null;
function probe(css) {
  const d = document.createElement('div');
  d.setAttribute('aria-hidden', 'true');
  d.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;contain:strict;' + css;
  document.body.append(d);
  return d;
}
// Even zonder zoom meten. De inhoud past dan anders, en een lijst die ver naar beneden stond wordt door de browser teruggezet:
// daardoor sprong de chat op een telefoon met een grotere schaal bij elke tik omhoog. Daarom daarna alles terug op zijn plek.
function plain(fn) {
  const root = document.documentElement, old = root.style.zoom;
  if (!old) return fn();
  const keep = [];
  for (const e of document.querySelectorAll('*')) if (e.scrollTop || e.scrollLeft) keep.push([e, e.scrollTop, e.scrollLeft]);
  root.style.zoom = '';
  try { return fn(); } finally {
    root.style.zoom = old;
    for (const [e, top, left] of keep) if (Math.abs(e.scrollTop - top) > .5 || Math.abs(e.scrollLeft - left) > .5) e.scrollTo({ top, left, behavior: 'instant' });
  }
}
const pads = (cs) => [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft];
let seen = '';
const zicht = () => { const v = window.visualViewport; return v ? v.height * (v.scale || 1) : 0; };   // wat er nu echt zichtbaar is
export function zmeasure() {
  if (!document.body) return;
  const root = document.documentElement, z = ZM.z;
  insetProbe ||= probe('width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)');
  rectProbe ||= probe('width:100px;height:100px');
  const set = (k, v) => root.style.setProperty(k, v), VARS = ['--sat', '--sar', '--sab', '--sal', '--vw1', '--vh1'];
  // 100%: niets overschrijven, de browser regelt env() en vh/vw zelf (en werkt ze meteen bij)
  if (z === 1) { ZM.k = 1; seen = ''; VARS.forEach((k) => root.style.removeProperty(k)); delete root.dataset.z; return; }
  // hoe deze browser getBoundingClientRect met zoom teruggeeft (Chrome: met zoom, Safari: zonder)
  ZM.k = (rectProbe.getBoundingClientRect().width / 100) || 1;
  // niets veranderd sinds de vorige keer: dan hoeft de zoom er niet af (dit wordt bij bijna elke tik aangeroepen)
  const now = [z, innerWidth, innerHeight, Math.round(zicht()), ZM.k, ...pads(getComputedStyle(insetProbe))].join();
  if (now === seen) return;
  seen = now;
  // echte veilige randen en de volle hoogte in schermpixels: even zonder zoom uitlezen (er wordt tussendoor niets getekend)
  const [ins, full] = plain(() => [pads(getComputedStyle(insetProbe)).map((v) => parseFloat(v) || 0), root.clientHeight]);
  VARS.slice(0, 4).forEach((k, i) => set(k, ins[i] / z + 'px'));
  // innerHeight krimpt op de iPhone mee met het toetsenbord (en blijft soms zo staan); de pagina zelf niet, dus de grootste telt
  set('--vw1', innerWidth / z / 100 + 'px'); set('--vh1', Math.max(innerHeight, full, zicht()) / z / 100 + 'px');
  root.dataset.z = String(Math.round(z * 100));
}
let late = 0;
export function zset(z) {
  ZM.z = z > 0 ? z : 1;
  document.documentElement.style.zoom = ZM.z === 1 ? '' : String(ZM.z);
  document.documentElement.style.setProperty('--ui-z', String(ZM.z));   // voor een vak met een eigen pagina (iframe), zie .gm-fr
  zmeasure();
  // iOS geeft de veilige randen (notch, home-balk) bij het opstarten soms pas iets later door: nog twee keer meten
  if (ZM.z !== 1 && !late) { late = 1; setTimeout(zmeasure, 400); setTimeout(zmeasure, 1500); }
}
// getBoundingClientRect in schermpixels (zoals clientX), in Chrome en Safari
export function zsrect(el) {
  const r = el.getBoundingClientRect(), f = ZM.z / ZM.k;
  if (f === 1) return r;
  return { left: r.left * f, top: r.top * f, right: r.right * f, bottom: r.bottom * f, width: r.width * f, height: r.height * f, x: r.left * f, y: r.top * f };
}
