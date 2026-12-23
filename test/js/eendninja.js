/* Twee zeldzamere eenden die zomaar opduiken (js/eendpret.js kiest wie en wanneer; laadt dit bestand pas dan):
   - ninja: sluipt over een berichtje in de open chat en zet één woord op zijn kop. Tik je hem op tijd aan, dan verdwijnt hij in een rookwolk en blijft het woord goed.
     Een omgekeerd woord draait vanzelf terug, of als je erop tikt. Alleen op jouw scherm; het bericht zelf verandert niet
   - goud: heel zeldzaam. Vliegt in drie tellen voorbij; tik je hem aan, dan regent het gouden veren
   Geven een functie terug die alles meteen opruimt, of null als het nu niet kan. */
import { zrect, zvw, zvh } from './zoom.js?v=1.2.19';
import { wek } from './sfx.js?v=2.4.4';
import { kwak, ting, waai, dreun } from './eendgeluid.js?v=1.0.1';
import { KUIKEN, SNAVEL, pad, poot } from './eendteken.js?v=1.0.1';

const maak = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; e.setAttribute('aria-hidden', 'true'); if (tag === 'button') { e.type = 'button'; e.tabIndex = -1; } return e; }, slaap = (ms) => new Promise((r) => setTimeout(r, ms));
const verf = (k) => pad(KUIKEN.map(([c, d]) => [k[c] || c, d]));
const NINJA = `<svg viewBox="-44 -62 88 82"><g class="nj-zwaard"><path fill="#dfe6f5" stroke="#7f8bab" stroke-width=".8" d="M-31-49l3-2 27 33-3 3z"/><path fill="#d9483b" d="M-7-19l7-6 3 3-7 6z"/><path stroke="#22243a" stroke-width="4" stroke-linecap="round" d="M1-16l7 8"/></g>${poot(-8)}${poot(6)}${verf({ '#ffd23c': '#34374f', '#e8a413': '#23253a', '#f2b01e': '#4b4f70', '#ffe888': '#34374f' }).replace(/(<path fill="#26203a")/, '<path fill="#ffd23c" d="M9-36c5-2 13-2 17 0 1 3 1 7 0 9-5 2-12 2-17 0-1-3-1-6 0-9z"/>$1')}<path fill="#d9483b" d="M-2.500-35c8-6 21-7 29-2l-.6-4c-8-5-20-5-28 1z"/><g class="nj-lint"><path fill="#d9483b" d="M-1-37c-6-3-11-1-16 2 5 0 9 1 12 3zM-1-36c-6 1-9 5-11 10 4-3 8-4 12-5z"/></g><g class="dicht">${pad(SNAVEL.dicht)}</g><g class="open">${pad(SNAVEL.open)}</g></svg>`;

/* een woord dat goed in beeld staat, in gewone tekst (geen link, citaat of knop) */
function kiesWoord() {
  const L = document.querySelector('#msgList'), v = L && zrect(L); if (!v || v.width < 200 || !L.offsetParent) return null; const l = [];
  for (const b of L.querySelectorAll('.msg .bubble')) {
    const r = zrect(b); if (r.top < v.top + 64 || r.bottom > v.bottom - 6 || r.width < 60) continue; const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) if (!n.parentElement.closest('a, button, code, pre, small, .quote, .fwd, .mention, .cap, [class*="quote"], [class*="emo"]')) for (const m of n.data.matchAll(/\p{L}{4,13}/gu)) l.push({ L, v, b, n, i: m.index, t: m[0] });
  }
  return l.length ? l[Math.floor(Math.random() * l.length)] : null;
}
function rook(op, x, y) { const e = maak('span', 'nj-rook', Array.from({ length: 9 }, (_, i) => `<i style="--h:${i * 40 + Math.random() * 20}deg;--s:${(.7 + Math.random() * .7).toFixed(2)}"></i>`).join('')); e.style.left = x + 'px'; e.style.top = y + 'px'; op.append(e); setTimeout(() => e.remove(), 900); }

export function ninja({ geluid }) {
  if (document.querySelector('.ninja-baan')) return null; const q = kiesWoord(); if (!q) return null; const { L, v, b } = q, snd = (f) => { if (geluid() && !document.hidden) f(); };
  const deel = q.n.splitText(q.i); deel.splitText(q.t.length); const w = document.createElement('span'); w.className = 'nj-woord'; deel.replaceWith(w); w.append(deel);
  const r = zrect(b), z = zrect(w), kant = b.closest('.msg.mine') ? 1 : -1, px = (x) => x - v.left - 28, py = (y) => y - v.top - 50;
  const baan = maak('div', 'ninja-baan'), d = maak('button', 'ninja', `<span class="nj-in">${NINJA}</span><b class="mo-zeg"></b>`); Object.assign(baan.style, { left: v.left + 'px', top: v.top + 'px', width: v.width + 'px', height: v.height + 'px' }); baan.append(d); document.body.append(baan);
  let x = kant > 0 ? v.right + 50 : v.left - 50, y = r.top - 40, weg = false, om = false, terugKlok = 0;
  const heel = () => { clearTimeout(terugKlok); if (w.isConnected) { const p = w.parentNode; w.replaceWith(document.createTextNode(w.textContent)); p.normalize(); } }, terug = () => { if (!om) return; om = false; w.classList.remove('om'); w.onclick = null; setTimeout(heel, 380); };
  const eind = () => { L.removeEventListener('scroll', schrik); document.removeEventListener('input', schrik, true); setTimeout(() => baan.remove(), 950); };
  const poef = (tik) => { if (weg) return; weg = true; const m = new DOMMatrix(getComputedStyle(d).transform); d.remove(); rook(baan, m.m41 + 28, m.m42 + 28); snd(() => { waai(.38, 1500, 260, .25, .34); dreun(.16); if (tik) kwak({ v: .26, p: 1.9, l: .11, schor: .25, at: .07, buig: [[0, .8], [1, 1.4]] }); }); if (!om) heel(); eind(); };
  const schrik = () => { poef(false); terug(); }, gaat = async (p) => { await p; if (weg || !w.isConnected) { if (!weg) poef(false); throw 0; } };
  const naar = (nx, ny, ms, boog = 0, stappen = 0) => { d.classList.toggle('om', nx < x); const n = 14, van = [x, y]; x = nx; y = ny; return d.animate(Array.from({ length: n + 1 }, (_, i) => { const f = i / n; return { transform: `translate(${px(van[0] + (nx - van[0]) * f).toFixed(1)}px, ${(py(van[1] + (ny - van[1]) * f) - Math.sin(f * Math.PI) * boog - Math.abs(Math.sin(f * Math.PI * stappen)) * 4).toFixed(1)}px)` }; }), { duration: ms, fill: 'forwards' }).finished.catch(() => {}); };
  const zeg = (t) => { const e = d.querySelector('.mo-zeg'); e.textContent = t; e.classList.toggle('aan', !!t); };
  d.addEventListener('pointerdown', (e) => { e.preventDefault(); wek(); poef(true); }); L.addEventListener('scroll', schrik, { passive: true }); document.addEventListener('input', schrik, true);
  (async () => {
    const hoek = kant > 0 ? r.right - 26 : r.left + 26, mid = z.left + z.width / 2; snd(() => waai(.25, 900, 2400, .12, .1)); await gaat(naar(hoek, r.top + 2, 460, 46)); d.classList.add('laag'); d.classList.toggle('om', kant > 0); await gaat(slaap(950));
    // op zijn tenen naar het woord
    const ver = Math.abs(mid - hoek), n = Math.max(2, Math.round(ver / 34)); snd(() => { for (let i = 0; i < Math.min(8, n); i++) ting(i * .2, 2600 + i % 2 * 300, .03); }); await gaat(naar(mid, z.top + 3, 700 + ver * 3.4, 0, n)); d.classList.remove('laag'); d.classList.add('klaar'); await gaat(slaap(750));
    d.classList.replace('klaar', 'hak'); snd(() => { waai(.2, 1800, 5200, .3, .3); ting(.09, 3520, .16); }); await gaat(slaap(130)); om = true; w.classList.add('om'); terugKlok = setTimeout(terug, 14000); w.onclick = (e) => { e.stopPropagation(); terug(); };
    await gaat(slaap(420)); d.classList.remove('hak'); d.classList.add('open'); zeg('hihi'); snd(() => { for (let i = 0; i < 3; i++) kwak({ v: .15, p: 1.7 + i * .12, l: .08, schor: .1, at: i * .13 }); }); await gaat(slaap(1300)); poef(false);
  })().catch(() => {});
  return () => { weg = true; om = false; heel(); L.removeEventListener('scroll', schrik); document.removeEventListener('input', schrik, true); baan.remove(); };
}

const GOUD = `<svg viewBox="-44 -62 88 76"><defs><linearGradient id="ggoud" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff6bf"/><stop offset=".45" stop-color="#ffc928"/><stop offset="1" stop-color="#c47a00"/></linearGradient></defs>${verf({ '#ffd23c': 'url(#ggoud)', '#e8a413': '#c47a00', '#f2b01e': 'none', '#ffe888': '#fffbe0' })}<path class="ge-vleugel" fill="#ffdf6b" stroke="#c47a00" stroke-width="1" d="M-12-10c-2-14-8-24-22-30 0 8 1 13 4 17-4-1-7-2-10-5 1 8 5 13 10 16-3 1-6 1-9 0 5 7 13 10 21 9 5 0 7-3 6-7z"/><g class="dicht">${pad(SNAVEL.dicht)}</g><g class="open">${pad(SNAVEL.open)}</g></svg>`;
const VEER = '<svg viewBox="0 0 20 44"><path fill="#ffcf3a" d="M10 1C17 8 19 20 15 30l-5 5-5-5C1 20 3 8 10 1z"/><path fill="#fff0a6" d="M10 3C5 10 4 20 7 29l3 4z"/><path stroke="#b87300" stroke-width="1.200" stroke-linecap="round" d="M10 6v36"/></svg>';
export function goud({ geluid }) {
  if (document.querySelector('.goud-eend')) return null; const W = zvw(), H = zvh(), r = Math.random() < .5 ? -1 : 1, y = H * (.2 + Math.random() * .3), snd = (f) => { if (geluid() && !document.hidden) f(); }, e = maak('button', 'goud-eend' + (r < 0 ? ' om' : ''), `<span class="ge-in">${GOUD}</span>`), lucht = maak('div', 'goud-lucht');
  document.body.append(lucht, e); let klaar = false, raak = false; const plek = () => { const m = new DOMMatrix(getComputedStyle(e).transform); return [m.m41 + 46, m.m42 + 40]; };
  const a = e.animate(Array.from({ length: 25 }, (_, i) => { const f = i / 24, x = r > 0 ? -100 + (W + 200) * f : W + 100 - (W + 200) * f; return { transform: `translate(${(x - 46).toFixed(1)}px, ${(y - 40 + Math.sin(f * 7) * 26 - f * 40).toFixed(1)}px)` }; }), { duration: 3200, fill: 'both' });
  const stop = () => { if (klaar) return; klaar = true; clearInterval(spoor); e.remove(); lucht.remove(); }; a.onfinish = () => { if (!raak) { e.remove(); clearInterval(spoor); setTimeout(stop, 900); } };
  const spoor = setInterval(() => { if (raak || !e.isConnected) return; const [x, yy] = plek(), s = maak('i', 'ge-glim'); s.style.left = x - r * 26 + (Math.random() - .5) * 22 + 'px'; s.style.top = yy + (Math.random() - .5) * 34 + 'px'; lucht.append(s); setTimeout(() => s.remove(), 850); }, 55);
  snd(() => { for (let i = 0; i < 9; i++) ting(i * .16, 2093 * 2 ** ([0, 4, 7, 12, 7, 4, 0, 4, 7][i] / 12), .07, r * (i / 4.5 - 1) * .7); });
  e.addEventListener('pointerdown', (ev) => {
    ev.preventDefault(); if (raak) return; raak = true; wek(); a.pause(); e.classList.add('raak', 'open');
    snd(() => { kwak({ v: .5, p: 1.25, l: .22, schor: .1 }); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => ting(.12 + i * .085, 1047 * 2 ** (n / 12), .15)); for (let i = 0; i < 8; i++) ting(1 + i * .23, 2093 * 2 ** ([12, 7, 9, 4, 7, 2, 4, 0][i] / 12), .05, Math.random() * 1.4 - .7); });
    const n = W < 600 ? 34 : 60; for (let i = 0; i < n; i++) { const f = maak('span', 'ge-veer', VEER), s = .6 + Math.random() * .75, x = Math.random() * W, t = 2300 + Math.random() * 2000, dx = (Math.random() - .5) * 120; f.style.cssText = `width:${(17 * s).toFixed(1)}px;--w:${(.9 + Math.random() * .8).toFixed(2)}s;--h:${(Math.random() * 60 - 30).toFixed(0)}deg`; lucht.append(f); f.animate([{ transform: `translate(${x}px, -60px)` }, { transform: `translate(${x + dx}px, ${H + 60}px)` }], { duration: t, delay: Math.random() * 1500, fill: 'both', easing: 'cubic-bezier(.3, .3, .7, 1)' }); }
    setTimeout(() => { if (klaar) return; const [x, yy] = plek(); a.cancel(); e.classList.remove('open'); e.animate([{ transform: `translate(${x - 46}px, ${yy - 40}px)` }, { transform: `translate(${x - 46 + r * W * .5}px, ${-140}px)` }], { duration: 1100, easing: 'cubic-bezier(.6, 0, .9, .5)', fill: 'forwards' }).onfinish = () => e.remove(); }, 1300); setTimeout(stop, 6000);
  });
  return stop;
}
