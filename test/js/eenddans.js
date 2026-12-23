/* De dansende eend op je muziekspeler (js/player.js). Alleen als de app op Eends staat. Hij draagt een koptelefoon en danst op het tempo van je nummer, met steeds een ander pasje.
   Het tempo meten we zelf, één keer per nummer, uit het gratis fragment van 30 seconden dat de app al kent (js/lastfm.js). Lukt dat niet, dan danst hij op een gewoon popritme.
   Pauze = hij doet een dutje. Bij 'minder beweging' en in de lichte modus staat hij stil. */
import { KUIKEN, SNAVEL } from './eendteken.js?v=1.0.0';

const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.perf === '1', kl = (v, a, b) => Math.max(a, Math.min(b, v)), GEWOON = 112;
const pad = (l) => l.map(([k, d]) => `<path fill="${k}" d="${d}"/>`).join(''), POOT = (x) => `<g class="ed-poot"><path fill="none" stroke="#e06a12" stroke-width="3" stroke-linecap="round" d="M${x} 6v9"/><path fill="#f57c1f" d="M${x - 3} 13.500h9c3 0 4 4 1 4h-10c-3 0-3-4 0-4z"/></g>`;
const EEND = `<svg viewBox="-44 -62 88 82" aria-hidden="true">${POOT(-8)}${POOT(6)}<g class="ed-lijf">${pad(KUIKEN.slice(0, 2))}<path class="ed-vleugel" fill="#f2b01e" d="${KUIKEN[2][1]}"/><g class="ed-kop">${pad(KUIKEN.slice(3))}<path class="ed-oog" fill="none" stroke="#26203a" stroke-width="1.800" stroke-linecap="round" d="M14-31c1.500 2 5 2 6.500 0"/><g class="ed-dicht">${pad(SNAVEL.dicht)}</g><g class="ed-open">${pad(SNAVEL.open)}</g>
<path fill="none" stroke="#ff4f8b" stroke-width="3.400" stroke-linecap="round" d="M6-28C3-41 6-47 13-47"/><rect x="0" y="-36" width="11" height="15" rx="5" fill="#ff4f8b"/><rect x="2.500" y="-33" width="6" height="9" rx="3" fill="#ffa3c4"/></g></g></svg>`;

/* ---------- het tempo ---------- */
/* d = geluid (één kanaal), sr = metingen per seconde. We kijken hoe de klappen in de lage en de hoge tonen zich herhalen; geeft slagen per minuut, of 0 als er geen maat in zit */
export function meetTempo(d, sr) {
  const HOP = Math.round(sr / 100), fps = sr / HOP, n = Math.floor(d.length / HOP); if (n < 400) return 0;
  const e = new Float32Array(n), a = Math.exp(-2 * Math.PI * 160 / sr); let lp = 0, vl = -20, vh = -20;
  for (let i = 0; i < n; i++) {
    let l = 0, h = 0; for (let j = i * HOP, k = j + HOP; j < k; j++) { lp = lp * a + d[j] * (1 - a); l += lp * lp; const q = d[j] - lp; h += q * q; }
    const x = Math.log(l / HOP + 1e-6), y = Math.log(h / HOP + 1e-6); e[i] = Math.max(0, x - vl) * 1.5 + Math.max(0, y - vh); vl = x; vh = y;
  }
  let g = 0; for (const v of e) g += v / n; let nul = 0; for (let i = 0; i < n; i++) { e[i] -= g; nul += e[i] * e[i]; } if (nul / n < 1e-4) return 0;
  const max = Math.min(n - 1, Math.ceil(fps * 60 / 60 * 4) + 2), ac = new Float32Array(max + 1); for (let L = 1; L <= max; L++) { let s = 0; for (let i = L; i < n; i++) s += e[i] * e[i - L]; ac[L] = s / nul * n / (n - L); }
  const op = (L) => { const i = Math.floor(L), f = L - i; return i + 1 > max ? 0 : ac[i] * (1 - f) + ac[i + 1] * f; };
  let best = 0, bpm = 0; for (let b = 66; b <= 180; b += .25) { const L = fps * 60 / b, s = (op(L) + op(L * 2) * .8 + op(L * 3) * .4 + op(L * 4) * .7) * Math.exp(-.5 * (Math.log2(b / 116) / .75) ** 2); if (s > best) { best = s; bpm = b; } }
  return best > .12 ? Math.round(bpm * 4) / 4 : 0;
}
const BEWAAR = 'infinitum-maat', MAAT = new Map(), sl = (c) => (c.a + '|' + c.t).toLowerCase().slice(0, 160);
const lees = () => { try { const o = JSON.parse(localStorage.getItem(BEWAAR) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
function tempo(c, url) {   // geeft meteen iets terug; het echte tempo komt er een paar tellen later bij
  const k = sl(c); if (MAAT.has(k)) return MAAT.get(k) || GEWOON; const oud = Number(lees()[k]); if (oud >= 60 && oud <= 200) { MAAT.set(k, oud); return oud; }
  MAAT.set(k, 0); (async () => {
    const u = await url(c.t, c.a), AC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!u || !AC) return; const r = await fetch(u, { referrerPolicy: 'no-referrer' }); if (!r.ok) return;
    const b = await new AC(1, 1, 22050).decodeAudioData(await r.arrayBuffer()), t = meetTempo(b.getChannelData(0), b.sampleRate); if (!t) return;
    MAAT.set(k, t); const o = lees(); delete o[k]; o[k] = t; const s = Object.keys(o); for (const x of s.slice(0, Math.max(0, s.length - 120))) delete o[x]; try { localStorage.setItem(BEWAAR, JSON.stringify(o)); } catch { /* vol */ }
  })().catch(() => {}); return GEWOON;
}

/* ---------- de pasjes ---------- */
/* b = hoeveel tellen het nummer al bezig is; op elke hele tel komt hij neer. Elke acht tellen een ander pasje */
const SIN = Math.sin, PI = Math.PI, glad = (x) => x * x * (3 - 2 * x);
export function pas(b) {
  const n = Math.floor(b), f = b - n, pasje = Math.floor(n / 8) % 5, om = n % 2 ? 1 : -1, hup = SIN(f * PI), klap = Math.exp(-f * 7), o = { x: 0, y: 0, r: 0, k: 1, s: klap * .1, kop: klap * 11, v: 0, bek: false, p: [0, 0] };
  if (pasje === 0) { o.r = om * 5 * SIN(f * PI / 2) - om * 2.5; o.p[n % 2] = -hup * 3; o.y = -hup * 1.5; }                                                          // meeknikken en met een pootje tikken
  else if (pasje === 1) { const v = Math.floor(n / 2) % 2 ? 1 : -1, w = ((n % 2) + glad(f)) / 2; o.x = v * (-7 + 14 * w); o.k = v; o.y = -hup * 6; o.r = v * hup * -7; o.p = n % 2 ? [-hup * 4, 0] : [0, -hup * 4]; }   // heen en weer stappen
  else if (pasje === 2) { o.v = -(28 + 62 * Math.abs(SIN(b * PI))); o.y = -hup * 4; o.bek = f < .45; o.r = om * 4; }                                                 // met zijn vleugels klappen en meezingen
  else if (pasje === 3) { const q = (b / 8 % 1) * 8, d = q < 2 || (q >= 4 && q < 6); o.y = -hup * (d ? 9 : 3); o.k = d ? Math.cos((q % 4) * PI) : 1; o.v = d ? -40 : 0; }     // een pirouette
  else { const w = (b % 8) / 8; o.x = 9 - 18 * Math.abs(w * 2 - 1); o.k = w < .5 ? -1 : 1; o.r = o.k * -7; o.p = [SIN(b * PI) * 3 - 3, -SIN(b * PI) * 3 - 3]; o.kop = SIN(b * PI) * 7; }   // de moonwalk: achteruit glijden
  if (Math.abs(o.k) < .12) o.k = .12; return o;
}
const DANS = new WeakMap();
/* el = de speler, c = wat er speelt (null = weg ermee), url(titel, artiest) geeft het fragment. De speler roept dit elke halve tel aan */
export function dans(el, c, { fs = false, url } = {}) {
  let D = DANS.get(el); if (!c) { if (D) { D.e.remove(); DANS.delete(el); el.classList.remove('met-eend'); } return; }
  if (!D) {
    const e = el.ownerDocument.createElement('span'); e.className = 'ed'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = EEND; const q = (s) => e.querySelector(s); D = { e, lijf: q('.ed-lijf'), kop: q('.ed-kop'), vl: q('.ed-vleugel'), poot: [...e.querySelectorAll('.ed-poot')], t0: 0, bpm: GEWOON, noot: 0, loopt: false };
    DANS.set(el, D); el.classList.add('met-eend'); (fs ? el.querySelector('.ply-row') : el.querySelector('.ply-head') || el).append(e);
  }
  if (fs) { const r = D.e.parentElement, l = [...r.querySelectorAll('.ply-b')].filter((x) => x.offsetWidth).pop(), vrij = l ? Math.min(60, r.offsetWidth - l.offsetLeft - l.offsetWidth - 2) : 60; D.e.style.setProperty('--ed', vrij + 'px'); D.e.hidden = vrij < 26; }   // precies in de ruimte naast de knoppen
  const nu = performance.now(), aan = c.playing && !rustig(); D.e.classList.toggle('slaapt', !c.playing); if (!c.playing) { stand(D, null); D.aan = false; return; }
  const bpm = tempo(c, url), t0 = nu - (c.p || 0); if (bpm !== D.bpm || Math.abs(t0 - D.t0) > 400) { D.bpm = bpm; D.t0 = t0; D.noot = 0; }   // alleen bijstellen bij een ander nummer of als je spoelt: anders hapert hij
  D.aan = aan; if (!aan) { stand(D, null); return; } if (D.loopt) return; D.loopt = true;
  const raf = (f) => (el.ownerDocument.defaultView || window).requestAnimationFrame(f), tik = () => { if (!D.aan || !D.e.isConnected || !D.e.getClientRects().length) { D.loopt = false; return; } const b = Math.max(0, performance.now() - D.t0) / 60000 * D.bpm; stand(D, pas(b)); noot(D, Math.floor(b / 2)); raf(tik); }; raf(tik);
}
function stand(D, o) {
  const z = (e, t) => { e.style.transform = t; }; if (!o) { for (const e of [D.e.firstChild, D.lijf, D.kop, D.vl, ...D.poot]) z(e, ''); D.e.classList.remove('zingt'); return; }
  z(D.e.firstChild, `translate(${o.x.toFixed(1)}%, ${(o.y * 1.4).toFixed(1)}%) scale(${o.k.toFixed(2)}, 1)`); z(D.lijf, `rotate(${o.r.toFixed(1)}deg) scale(${(1 + o.s * .7).toFixed(3)}, ${(1 - o.s).toFixed(3)})`); z(D.kop, `rotate(${o.kop.toFixed(1)}deg)`); z(D.vl, `rotate(${o.v.toFixed(0)}deg)`);
  D.poot.forEach((p, i) => z(p, `translateY(${o.p[i].toFixed(1)}px)`)); D.e.classList.toggle('zingt', o.bek);
}
function noot(D, n) {   // om de twee tellen een muzieknootje
  if (D.noot === n) return; const eerst = !D.noot; D.noot = n; if (eerst) return; const i = D.e.ownerDocument.createElement('i'), v = n % 2 ? 1 : -1; i.textContent = n % 3 ? '♪' : '♫'; i.style.setProperty('--k', ['#ffd23c', '#ff8fb8', '#7fd6ff', '#a6f08a'][n % 4]); D.e.append(i);
  const a = i.animate([{ transform: 'translate(0, 0) scale(.4)', opacity: 0 }, { transform: `translate(${v * 5}px, -8px) scale(1)`, opacity: 1, offset: .25 }, { transform: `translate(${v * 13}px, -26px) scale(.9) rotate(${v * 18}deg)`, opacity: 0 }], { duration: kl(120000 / D.bpm, 700, 1500), easing: 'ease-out' }); a.onfinish = a.oncancel = () => i.remove();
}
