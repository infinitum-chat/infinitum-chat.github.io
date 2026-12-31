/* Eenden die zomaar opduiken, om de beurt (js/eendpret.js kiest wie en wanneer; laadt dit bestand pas dan):
   - moeder: een moedereend zwemt voorbij met zes kuikens. De laatste raakt kwijt en die breng jij terug: slepen, of erop tikken. Doe je niets, dan vindt hij na een halve minuut zelf de weg
   - agent: scrol je veel te hard, dan schrijft Agent Eend je een bekeuring. De boete is één kwak; betaal je niet, dan blijft het bij een waarschuwing
   Alleen op jouw scherm. Geven een functie terug die alles meteen opruimt. */
import { _t } from './i18n.js?v=1.0.123';
import { zrect, zp, zvw, zvh, ZM } from './zoom.js?v=1.2.21';
import { wek } from './sfx.js?v=2.4.4';
import { kwak, kuiken, plons, ting } from './eendgeluid.js?v=1.0.1';
import { KUIKEN, SNAVEL, kuikenSvg, pad, poot } from './eendteken.js?v=1.0.1';
import { hoogte } from './eend.js?v=1.0.110';

const kl = (v, a, b) => Math.max(a, Math.min(b, v)), maak = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; if (tag === 'button') { e.type = 'button'; e.tabIndex = -1; e.setAttribute('aria-hidden', 'true'); } return e; };
const GOLF = '<svg class="mo-golf" viewBox="0 0 90 14"><path d="M2 8c7-6 14-6 21 0s14 6 21 0 14-6 21 0 14 6 21 0" fill="none" stroke="#7ec4ff" stroke-width="3" stroke-linecap="round"/></svg>';
const LOPER = (extra = '') => `<svg viewBox="-40 -56 84 76">${poot(-8)}${poot(6)}${pad(KUIKEN)}<g class="dicht">${pad(SNAVEL.dicht)}</g><g class="open">${pad(SNAVEL.open)}</g>${extra}</svg>`;

export function moeder({ geluid }) {
  if (document.querySelector('.moeder')) return null;
  const W = zvw(), H = zvh(), grond = H - Math.max(0, hoogte() - 3), r = Math.random() < .5 ? -1 : 1, STAP = W < 500 ? 30 : 35, EERST = 58, V = 60 + W * .035, snd = (f) => { if (geluid() && !document.hidden) f(); };
  const doos = maak('div', 'moeder'); doos.setAttribute('aria-hidden', 'true');
  const ma = { e: maak('button', 'mo mo-m', `<span class="mo-in">${LOPER('<path fill="none" stroke="#ff7fa8" stroke-width="3" stroke-linecap="round" d="M2-19c5 4 14 5 21 1"/><path fill="#ff7fa8" d="M-1-19c-5-5-9-3-8 1s4 4 8 1zm0 1c-3 6-1 9 2 8s2-5 0-8z"/>')}</span>${GOLF}<b class="mo-zeg"></b>`), x: r > 0 ? -60 : W + 60, k: r };
  const kids = Array.from({ length: 6 }, (_, i) => ({ e: maak('button', 'mo mo-k', `<span class="mo-in">${LOPER()}</span>${GOLF}<b class="mo-zeg"></b>`), x: 0, y: grond, k: r, i })), weg = kids[5];
  doos.append(...kids.map((k) => k.e).reverse(), ma.e); document.body.append(doos);
  const rij = (i) => ma.x - r * (EERST + i * STAP), staart = EERST + 5 * STAP + 24, stopX = r > 0 ? Math.max(W * .66, Math.min(W - 44, staart)) : Math.min(W * .34, Math.max(44, W - staart));
  let fase = 'in', t = 0, sinds = 0, was = 0, klaar = false, raf = 0, sleep = null, roep = 0, tocht = null, tips = 0; const klok = new Set(), na = (ms, f) => { const k = setTimeout(() => { klok.delete(k); f(); }, ms); klok.add(k); };
  const zeg = (o, tekst, ms = 1300) => { const b = o.e.querySelector('.mo-zeg'); b.textContent = tekst; o.b = b.offsetWidth / 2 + 6; b.classList.add('aan'); clearTimeout(o.z); o.z = setTimeout(() => b.classList.remove('aan'), ms); }, bek = (o, ms = 260) => { o.e.classList.add('open'); na(ms, () => o.e.classList.remove('open')); };
  // de plek waar het kuiken verdwaalt: achter mama, liefst niet bovenop een knop
  const doel = (() => { let q = null; for (let i = 0; i < 24; i++) { const f = .1 + Math.random() * .4; q = { x: r > 0 ? W * f : W * (1 - f), y: H * .32 + Math.random() * Math.max(0, grond - 130 - H * .32) }; q.x = kl(q.x, 30, W - 30); const el = document.elementFromPoint(q.x * ZM.z, (q.y - 16) * ZM.z); if (el && !el.closest('button, a, input, textarea, .msg-av, img')) break; } return q; })();
  const hup = (naar, n, ms, dan) => { tocht = { van: { x: weg.x, y: weg.y }, naar, n, ms, t: 0, dan }; weg.e.classList.add('los'); };
  const slot = () => ({ x: rij(5), y: grond }), dichtbij = () => { const s = [ma.x, ...kids.slice(0, 5).map((k) => k.x)]; return Math.min(...s.map((x) => Math.hypot(x - weg.x, grond - weg.y))) < 78 || Math.hypot(rij(5) - weg.x, grond - weg.y) < 78; };
  const stap = (f) => { fase = f; sinds = t; };
  function thuis(zelf) { if (fase !== 'wacht') return; sleep = null; weg.e.classList.remove('pak'); weg.e.lastChild.classList.remove('aan'); stap('thuis'); const d = Math.hypot(rij(5) - weg.x, grond - weg.y); hup(slot, zelf ? 5 : 1, zelf ? 1900 : kl(d * 2.2, 260, 520), () => { weg.e.classList.remove('los'); weg.k = r; snd(() => plons(.2)); feest(); }); }
  function feest() {
    stap('blij'); bek(ma, 700); zeg(ma, 'KWAK!', 1500); snd(() => { kwak({ v: .45, p: .95, l: .3, schor: .25 }); kids.forEach((k, i) => kuiken(i, .3 + i * .11, .26)); });
    for (let i = 0; i < 7; i++) { const h = maak('i', 'mo-hart', '♥'); h.style.left = (ma.x - r * i * 38) + 'px'; h.style.top = (grond - 46) + 'px'; h.style.setProperty('--d', i * .09 + 's'); doos.append(h); }
  }
  const p = weg.e; p.addEventListener('pointerdown', (e) => { if (fase !== 'wacht') return; e.preventDefault(); wek(); tocht = null; sleep = { dx: weg.x - zp(e.clientX), dy: weg.y - zp(e.clientY), x: zp(e.clientX), y: zp(e.clientY), ver: 0 }; try { p.setPointerCapture(e.pointerId); } catch { /* al los */ } weg.e.classList.add('pak'); bek(weg, 200); snd(() => kuiken(2, 0, .3)); });
  p.addEventListener('pointermove', (e) => { if (!sleep) return; const x = zp(e.clientX), y = zp(e.clientY); sleep.ver = Math.max(sleep.ver, Math.hypot(x - sleep.x, y - sleep.y)); if (Math.abs(x + sleep.dx - weg.x) > 1) weg.k = x + sleep.dx > weg.x ? 1 : -1; weg.x = kl(x + sleep.dx, 16, W - 16); weg.y = kl(y + sleep.dy, 40, grond); });
  const los = () => { if (!sleep) return; const s = sleep; sleep = null; weg.e.classList.remove('pak'); sinds = Math.max(sinds, t - 14); if (dichtbij()) { thuis(false); return; } if (s.ver < 8) { const z = slot(); weg.k = z.x > weg.x ? 1 : -1; hup({ x: weg.x + (z.x - weg.x) * .5, y: weg.y + (z.y - weg.y) * .5 }, 2, 620, () => { if (dichtbij()) thuis(false); }); } };   // tikken: hij huppelt zelf een stuk naar mama toe
  p.addEventListener('pointerup', los); p.addEventListener('pointercancel', los);
  ma.e.addEventListener('click', () => { wek(); bek(ma); zeg(ma, 'kwak!'); snd(() => kwak({ v: .4, p: .95 })); });
  function zet(o, i) {
    const y = o.y ?? grond, dein = o === weg && o.e.classList.contains('los') ? 0 : Math.sin(t * 3.4 - i * .8) * 1.6, blij = fase === 'blij' ? -Math.abs(Math.sin((t - sinds) * 9 - i * .5)) * 11 * kl(1.5 - (t - sinds), 0, 1) : 0;
    o.e.style.transform = `translate(${o.x.toFixed(1)}px, ${(y + dein + blij).toFixed(1)}px)`; o.e.classList.toggle('om', o.k < 0);
    if (o.b) o.e.lastChild.style.marginLeft = (kl(o.x, Math.min(o.b, W / 2), Math.max(W - o.b, W / 2)) - o.x).toFixed(1) + 'px';   // het wolkje blijft in beeld
  }
  function tik(nu) {
    if (klaar) return; if (document.hidden) { stop(); return; } const d = was ? Math.min(.05, (nu - was) / 1000) : 0; was = nu; t += d;
    if (fase === 'in') { ma.x += r * V * d; if (r * (stopX - ma.x) <= 0) { ma.x = stopX; stap('wacht'); na(700, () => { ma.k = -r; zeg(ma, '?', 1500); bek(ma, 350); snd(() => kwak({ v: .32, p: .95, l: .3, schor: .2, buig: [[0, .9], [1, 1.35]] })); }); }
      if (!tips && r * (stopX - ma.x) < 90) { tips = 1; weg.k = doel.x > weg.x ? 1 : -1; hup(doel, 4, 1700, () => { zeg(weg, _t('Breng me naar mama!'), 6500); }); snd(() => { for (let i = 0; i < 4; i++) kuiken(i, i * .42, .16); }); } }
    else if (fase === 'wacht') {
      if (!sleep) roep += d; if (roep > 3) { roep = 0; tips++; if (tips % 2) { bek(ma, 350); if (tips > 3) zeg(ma, 'kwak?'); snd(() => kwak({ v: .22, p: .95, l: .26, schor: .2 })); } else { bek(weg, 220); weg.e.firstChild.animate([0, -9, 8, -5, 0].map((x) => ({ transform: `rotate(${x}deg)` })), 480); if (tips > 3) zeg(weg, 'piep!', 1200); snd(() => { kuiken(4, 0, .24); kuiken(2, .16, .2); }); } }
      ma.k = weg.x > ma.x ? 1 : -1; if (t - sinds < .7) ma.k = r; if (!sleep && !tocht && t - sinds > 28) thuis(true);
    } else if (fase === 'blij') { if (t - sinds > 1.9) { ma.k = r; stap('uit'); } }
    else if (fase === 'uit') { ma.x += r * V * 1.35 * d; if (r > 0 ? ma.x > W + staart + 30 : ma.x < -staart - 30) { stop(); return; } }
    if (tocht) { const q = tocht; q.t = Math.min(1, q.t + d * 1000 / q.ms); const n = typeof q.naar === 'function' ? q.naar() : q.naar; weg.x = q.van.x + (n.x - q.van.x) * q.t; weg.y = q.van.y + (n.y - q.van.y) * q.t - Math.abs(Math.sin(q.t * Math.PI * q.n)) * (q.n === 1 ? 46 : 24); if (Math.abs(n.x - weg.x) > 3) weg.k = n.x > weg.x ? 1 : -1; if (q.t >= 1) { tocht = null; q.dan?.(); } }
    for (const k of kids) if (k !== weg || !k.e.classList.contains('los')) { k.x = rij(k.i); k.y = grond; if (k !== weg) k.k = fase === 'wacht' && t - sinds > 1 + k.i * .12 ? (weg.x > k.x ? 1 : -1) : r; }
    zet(ma, 0); kids.forEach((k) => zet(k, k.i + 1)); doos.classList.toggle('raak', !!sleep && dichtbij()); raf = requestAnimationFrame(tik);
  }
  function stop() { if (klaar) return; klaar = true; cancelAnimationFrame(raf); klok.forEach(clearTimeout); [ma, ...kids].forEach((o) => clearTimeout(o.z)); removeEventListener('resize', stop); doos.remove(); }
  addEventListener('resize', stop); raf = requestAnimationFrame(tik); return stop;
}

/* de pet van Agent Eend, met zwaailicht */
const PET = '<g class="ag-pet"><path fill="#1d2a4d" d="M-3-39C-7-53 3-58 13-57c11 0 18 7 15 18-8-4-21-5-31 0z"/><path fill="#fff" d="M-3-39c9-5 22-4 31 0l.6-3.400c-10-4-23-4-32.300 0z"/><path fill="#0d1530" d="M14-41c9-1 17 1 21 6-7 0-14-1-21-2z"/><path fill="#ffd23c" d="M13-55l1.400 3 3.200.3-2.400 2.200.7 3.200-2.900-1.600-2.900 1.600.7-3.200-2.400-2.200 3.200-.3z"/><path class="ag-licht" d="M8-57c0-7 10-7 10 0z"/></g>';
export function agent({ geluid, h }, snelheid = 4000) {
  if (document.querySelector('.agent')) return null; const snd = (f) => { if (geluid() && !document.hidden) f(); }; let klaar = false, wegg = false; const klok = [], na = (ms, f) => klok.push(setTimeout(f, ms));
  const eend = maak('div', 'ag-eend loop', `<span class="ag-in">${LOPER(PET + '<path fill="#ffd23c" stroke="#b88400" stroke-width=".8" d="M8-13l5-1.500 5 1.500c0 5-2 8-5 9-3-1-5-4-5-9z"/>')}<span class="ag-boek"><i></i></span></span><b class="mo-zeg"></b>`), doos = h('div', { class: 'agent' }, eend);
  doos.style.bottom = Math.max(4, hoogte() + 4) + 'px'; document.body.append(doos);
  const zeg = (t, ms) => { const b = eend.querySelector('.mo-zeg'); b.textContent = t; b.classList.add('aan'); if (ms) na(ms, () => b.classList.remove('aan')); }, bek = (ms) => { eend.classList.add('open'); na(ms, () => eend.classList.remove('open')); };
  const stop = () => { if (klaar) return; klaar = true; klok.forEach(clearTimeout); removeEventListener('resize', stop); doos.remove(); };
  const vertrek = () => { if (wegg) return; wegg = true; doos.querySelector('.ag-bon')?.classList.add('weg'); na(260, () => { eend.classList.add('loop', 'terug'); eend.animate([{ transform: 'none' }, { transform: 'translateX(150px)' }], { duration: 850, easing: 'ease-in', fill: 'forwards' }).onfinish = stop; }); };
  // tatu tata, maar dan met kwaken
  eend.animate([{ transform: 'translateX(150px)' }, { transform: 'none' }], { duration: 1000, easing: 'cubic-bezier(.2, .6, .4, 1)' }); snd(() => { for (let i = 0; i < 6; i++) kwak({ v: .16 + i * .03, p: i % 2 ? 1.12 : 1.5, l: .17, schor: .12, buig: [[0, 1], [1, 1]], at: i * .2, pan: .5 }); });
  na(1000, () => { eend.classList.remove('loop'); zeg('STOP!', 1300); bek(500); snd(() => kwak({ v: .6, p: .85, l: .28, schor: .5, pan: .3 })); });
  na(2100, () => { eend.classList.add('schrijf'); snd(() => { for (let i = 0; i < 5; i++) ting(i * .17, 3100 + i % 2 * 400, .035, .3); }); }); na(3200, () => { eend.classList.remove('schrijf'); eend.classList.add('leeg'); bon(); });
  function bon() {
    const km = kl(Math.round(snelheid / 30), 61, 299), betaal = h('button', { class: 'glow sm', type: 'button', text: _t('Betaal met een kwak') }), kaart = h('div', { class: 'ag-bon', role: 'status' }, h('b', { text: _t('Bekeuring') }), h('span', { text: _t('Te hard gescrold') }), h('dl', {}, h('dt', { text: _t('Gemeten') }), h('dd', { text: _t('{0} km/u', km) }), h('dt', { text: _t('Toegestaan') }), h('dd', { text: _t('{0} km/u', 50) }), h('dt', { text: _t('Boete') }), h('dd', { text: _t('1 kwak') })), betaal, h('small', { text: _t('Getekend: Agent Eend') }));
    doos.prepend(kaart); snd(() => { ting(0, 1976, .1, .3); });
    const laat = setTimeout(() => { if (kaart.classList.contains('betaald')) return; betaal.disabled = true; zeg(_t('Voor deze keer een waarschuwing.'), 0); bek(400); snd(() => kwak({ v: .3, p: 1, l: .25, schor: .2, pan: .3 })); na(2300, vertrek); }, 20000); klok.push(laat);
    betaal.onclick = () => { if (betaal.disabled) return; betaal.disabled = true; clearTimeout(laat); wek(); kaart.classList.add('betaald'); kaart.append(h('em', { class: 'ag-stempel', text: _t('Betaald') })); const k = maak('i', 'ag-kwak', 'kwak!'); kaart.append(k); snd(() => { kwak({ v: .5, p: 1.35, l: .18 }); kwak({ v: .32, p: .95, l: .2, schor: .2, at: .75, pan: .3 }); }); na(650, () => { eend.classList.add('groet'); bek(400); zeg('kwak!', 1200); }); na(2100, vertrek); };
  }
  addEventListener('resize', stop); return stop;
}
