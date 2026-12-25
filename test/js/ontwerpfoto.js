/* Een echte foto van een voorbeeld (v2.2.317). Een browser kan geen schermafbeelding van een pagina maken, maar wel een svg tekenen waar gewone html in staat (foreignObject).
   Daar zetten we het hele documentje van het voorbeeld in, met dezelfde CSS, lettertypen, iconen en tekeningen. Zo is het plaatje precies wat je in de app ziet.
   Een svg mag niets van buiten laden: alles gaat als data-URL mee. Lukt het niet (oude browser), dan null: aiShot in app.js tekent het dan zelf na. */
const bak = new Map();   // adres -> belofte van de tekst of data-URL (lettertypen en CSS veranderen niet)
const een = (u, f) => { if (!bak.has(u)) bak.set(u, f().catch(() => { bak.delete(u); return ''; })); return bak.get(u); };
const lees = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
const haal = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('niet gevonden'); return r; };
const alsData = (u) => { const f = async () => lees(await (await haal(u)).blob()); return u.startsWith('blob:') ? f().catch(() => '') : een(u, f); };
const adres = (u, van) => { try { return new URL(u, van).href; } catch { return ''; } };
const URLS = /url\(\s*(["']?)((?!data:|#)[^"')]+)\1\s*\)/g;

// alle url(...) in een stuk CSS door data-URL's vervangen
async function binnen(t, van) {
  const l = [...new Set([...t.matchAll(URLS)].map(m => m[2]))], d = new Map(await Promise.all(l.map(async u => [u, await alsData(adres(u, van))])));
  return t.replace(URLS, (m, q, u) => d.get(u) ? `url("${d.get(u)}")` : 'none');
}
async function css(doc) {
  const win = doc.defaultView, soort = new Set(); let tekst = '';
  for (const el of doc.querySelectorAll('body, body *')) { for (const f of win.getComputedStyle(el).fontFamily.split(',')) soort.add(f.trim().replace(/["']/g, '').toLowerCase()); for (const n of el.childNodes) if (n.nodeType === 3) tekst += n.data; }
  const kar = [...new Set(tekst)].map(c => c.codePointAt(0)), uit = [];
  const bereik = (r) => { const m = /unicode-range:([^;}]+)/i.exec(r); if (!m) return true; const l = m[1].split(',').map(x => x.trim().replace(/^u\+/i, '').split('-').map(y => parseInt(y, 16))); return kar.some(c => l.some(([a, b]) => c >= a && c <= (b ?? a))); };
  for (const n of doc.querySelectorAll('link[rel="stylesheet"], style')) {
    const van = n.localName === 'link' ? n.href : doc.baseURI; let t = n.localName === 'link' ? await een(van, async () => (await haal(/fonts\.googleapis/.test(van) ? van.replace('display=swap', 'display=fallback') : van)).text()) : n.textContent;
    // (display=fallback: de service worker bewaart het gewone adres op een manier waarop wij het niet mogen lezen)
    const fonts = [];   // alleen de lettertypen die in beeld zijn
    t = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]+;/g, '').replace(/@font-face\s*\{[^}]*\}/g, (r) => { const f = /font-family:\s*["']?([^;"'}]+)/i.exec(r)?.[1].trim().toLowerCase(); if (soort.has(f) && bereik(r)) fonts.push(r); return ''; });
    // de grote achtergrondplaten van de app: alleen die nu gebruikt worden (zie achtergrond hieronder)
    t = t.replace(URLS, (m, q, u) => /^blob:/.test(u) ? m : 'none');
    uit.push(...await Promise.all(fonts.map(r => binnen(r, van))), await binnen(t, van));
  }
  return uit.join('\n').replace(/:root\b/g, ':is(html, .geen)');   // (in de svg is de svg zelf de :root)
}
// doc = het document van het voorbeeld, R = welk stuk, k = hoeveel keer zo groot. Geeft een canvas of null
export async function ontwerpFoto(doc, R, k) {
  const win = doc.defaultView, W = Math.max(win.innerWidth, 1), H = Math.max(win.innerHeight, 1), r = doc.documentElement.cloneNode(true), echt = [doc.documentElement, ...doc.documentElement.querySelectorAll('*')], kop = [r, ...r.querySelectorAll('*')];
  const stijl = await css(doc), plaat = []; let extra = '';
  const pseudo = (el, i, p) => { const cs = win.getComputedStyle(el, p), b = cs.backgroundImage; if (b.includes('url(') && !b.includes('url("data:') && (!p || cs.content !== 'none')) { kop[i].setAttribute('data-foto', i); plaat.push(binnen(b, doc.baseURI).then(t => { extra += `html [data-foto="${i}"]${p || ''}, html[data-foto="${i}"]${p || ''} { background-image: ${t} !important; }\n`; })); } };
  echt.forEach((el, i) => {
    if (el.closest('head')) return;
    pseudo(el, i); pseudo(el, i, '::before'); pseudo(el, i, '::after');
    const st = kop[i].getAttribute('style'); if (st && /url\(/.test(st)) plaat.push(binnen(st, doc.baseURI).then(t => kop[i].setAttribute('style', t)));
    if (el.localName === 'img') { kop[i].removeAttribute('srcset'); kop[i].removeAttribute('loading'); plaat.push((el.currentSrc || el.src).startsWith('data:') ? null : alsData(el.currentSrc || el.src).then(u => (u ? kop[i].setAttribute('src', u) : kop[i].remove()))); }
    if (el.localName === 'canvas' && el.width && el.height) { try { const im = doc.createElement('img'); im.src = el.toDataURL(); im.className = el.className; im.setAttribute('style', el.getAttribute('style') || ''); kop[i].replaceWith(im); } catch { /* zonder */ } }
  });
  // in een gewone pagina kleurt de achtergrond van html (of body) het hele venster, onder alles wat op z-index -1 ligt; in de svg moeten we dat zelf zo leggen
  const hb = win.getComputedStyle(doc.documentElement), bb = win.getComputedStyle(doc.body), leeg = (c) => c.backgroundImage === 'none' && /^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor), onder = leeg(hb) ? bb : hb;
  plaat.push(binnen(onder.backgroundImage, doc.baseURI).then(t => { const zet = (n, k, v) => n.style.setProperty(k, v, 'important'), b2 = r.querySelector('body');
    for (const [k, v] of [['isolation', 'isolate'], ['position', 'relative'], ['margin', '0'], ['background-color', onder.backgroundColor], ['background-image', t], ['background-size', onder.backgroundSize], ['background-position', onder.backgroundPosition], ['background-repeat', onder.backgroundRepeat]]) zet(r, k, v);
    if (onder === bb) zet(b2, 'background', 'none'); }));
  await Promise.all(plaat);
  r.querySelector('head').replaceChildren(); r.querySelectorAll('script, iframe, video, audio').forEach(n => n.remove());
  const s = doc.createElement('style'); s.textContent = stijl + '\n' + extra + '*, *::before, *::after { animation-play-state: paused !important; transition: none !important; caret-color: transparent !important; }\nhtml { width: ' + W + 'px; height: ' + H + 'px; }'; r.querySelector('head').append(s);
  const x = new XMLSerializer().serializeToString(r).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), w = Math.round(R.width * k), h = Math.round(R.height * k);
  // de svg is zo groot als het venster van het voorbeeld, zodat de regels voor smalle en brede schermen hetzelfde uitpakken; bij het tekenen knippen we het stuk eruit
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${x}</foreignObject></svg>`;
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await Promise.race([im.decode(), new Promise((_, nee) => setTimeout(() => nee(new Error('te traag')), 12000))]);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), teken = () => { g.fillStyle = '#0d0f22'; g.fillRect(0, 0, w, h); g.drawImage(im, -R.left * k, -R.top * k, W * k, H * k); }; teken();
  await new Promise(res => setTimeout(res, 160)); teken();   // de lettertypen in een svg zijn pas na de eerste keer tekenen klaar
  // leeg of eenkleurig: dan kan deze browser het niet
  const d = g.getImageData(0, 0, w, h).data; let anders = 0; for (let i = 0; i < d.length; i += 4 * 97) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 24) anders++;
  return anders > 40 ? c : null;
}
