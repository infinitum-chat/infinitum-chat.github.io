/* pb402: een bericht waar je naartoe springt even omranden. Een losse laag over de msg heen, dus een Sparks-thema van het bericht (rand, schaduw, tekening)
   kan er niets aan veranderen. Geel tussen twee donkere lijnen: dat valt op bij elke kleur, licht of donker. */
let vorige = null;
export function flits(el) {
  if (!el) return; vorige?.(); const doel = [el.querySelector('.bubble'), el.querySelector('.bwrap'), el].find((x) => x?.offsetWidth), i = document.createElement('i'); i.className = 'flits'; i.setAttribute('aria-hidden', 'true');
  const zet = () => { const a = el.getBoundingClientRect(), b = doel.getBoundingClientRect(), s = a.width / (el.offsetWidth || 1) || 1; i.style.cssText = `left:${(b.left - a.left) / s - el.clientLeft}px;top:${(b.top - a.top) / s - el.clientTop}px;width:${b.width / s}px;height:${b.height / s}px;border-radius:${getComputedStyle(doel).borderRadius}`; };
  const ro = new ResizeObserver(zet); el.append(i); zet(); ro.observe(doel); ro.observe(el); const t = setTimeout(() => weg(), 3000), weg = vorige = () => { clearTimeout(t); ro.disconnect(); i.remove(); if (vorige === weg) vorige = null; };
}
