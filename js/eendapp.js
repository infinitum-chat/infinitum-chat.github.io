/* De eenden die bij het uiterlijk van Eends horen. Alleen als de app op Eends staat; de app laadt dit bestand pas dan (en web.html bij het opstarten).
   - laad-eend: bij 'Laden…' zwemt een eendje rondjes in een vijvertje. Duurt het lang, dan zwemt hij steeds harder, tot hij duizelig wordt en sterretjes ziet
   - typ-eend: op de plek van de typpuntjes zit een eendje met zijn snavel op een toetsenbord te hameren, één per typende vriend (hooguit drie)
   Bij 'minder beweging' en in de lichte modus staan ze stil. */
import { _t } from './i18n.js?v=1.0.132';
import { kuikenSvg } from './eendteken.js?v=1.0.1';

const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.perf === '1';
const kl = (v, a, b) => Math.max(a, Math.min(b, v)), maak = (cls, html = '') => { const e = document.createElement('span'); e.className = cls; e.setAttribute('aria-hidden', 'true'); e.innerHTML = html; return e; };
const STER = '<svg viewBox="-10 -10 20 20"><path fill="#ffe14a" stroke="#d99a00" stroke-width="1.500" stroke-linejoin="round" d="M0-8.500 2.500-2.900 8.500-2.300 4-.0 5.300 7.600 0 4.400-5.300 7.600-4 1.700-8.500-2.300-2.500-2.900z"/></svg>';
const OOG = '<svg class="el-oog" viewBox="-40 -56 84 68"><circle cx="17" cy="-31" r="6" fill="#fff"/><path fill="none" stroke="#26203a" stroke-width="1.500" stroke-linecap="round" d="M17-31c1-1 2.400 0 2 1.300-.6 1.800-3.400 1.700-4.200-.2-1-2.500 1.200-4.900 3.700-4.500 3 .5 4.200 3.700 2.900 6.200"/></svg>';

/* een eendje dat rondjes zwemt. om: het element waar hij omheen zwemt (het logo bij het opstarten), anders een vijvertje */
export function duizel(om) {
  const el = maak('eend-laad' + (om ? ' om' : ''), `<i class="el-water"></i><span class="el-eend"><i class="el-kring"></i><span class="el-lijf">${kuikenSvg(false, 'dicht')}${kuikenSvg(true, 'open')}${OOG}</span></span><i class="el-ster">${STER}</i><i class="el-ster">${STER}</i><i class="el-ster">${STER}</i>`);
  if (om) { om.before(el); el.append(om); }
  const eend = el.querySelector('.el-eend'), lijf = el.querySelector('.el-lijf'), sterren = [...el.querySelectorAll('.el-ster')], RX = om ? 84 : 30, RY = om ? 26 : 9, HOOG = om ? 48 : 30;
  let a = om ? .1 : 1.2, t = 0, was = 0;
  const zet = () => {
    const suf = kl((t - 7.5) / .5, 0, 1), dol = kl((t - 3) / 4.5, 0, 1), x = Math.cos(a) * RX, y = Math.sin(a) * RY, dx = -Math.sin(a), k = dx < 0 ? -1 : 1, s = 1 + Math.sin(a) * .14;
    eend.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(3)})`; eend.style.zIndex = Math.sin(a) > 0 ? 2 : 0;
    lijf.style.transform = `scaleX(${(k * Math.max(suf, kl(Math.abs(dx) * 5, .5, 1))).toFixed(2)}) rotate(${(suf ? Math.sin(t * 5) * 13 : Math.sin(t * 6) * (2 + dol * 7) + dol * 9).toFixed(1)}deg)`;
    el.classList.toggle('suf', t > 7.5);
    sterren.forEach((e, i) => { const h = t * 5 + i * 2.094; e.style.opacity = suf; e.style.zIndex = 3; e.style.transform = `translate(${(x + k * HOOG * .3 + Math.cos(h) * HOOG * .52).toFixed(1)}px, ${(y - HOOG * 1.02 + Math.sin(h) * HOOG * .13).toFixed(1)}px) scale(${(.8 + Math.sin(h) * .2).toFixed(2)})`; });
  };
  zet(); if (rustig()) return el;
  const tik = (n) => {
    if (!el.isConnected && was) return; if (!el.offsetParent && was) { if (!om) { was = n; setTimeout(() => requestAnimationFrame(tik), 700); } return; }   // weg: stoppen; niet te zien: af en toe kijken
    const d = was ? Math.min(.05, (n - was) / 1000) : 0; was = n; t += t < 7.5 && t + d >= 7.5 && Math.sin(a) < .8 ? 0 : d; if (t > 10.4) t = 0;   // duizelig wordt hij pas vooraan, waar je hem goed ziet
    a += d * (t > 7.5 ? 1.1 * kl((8.4 - t) / .9, 0, 1) : 1.9 + kl(t / 7.5, 0, 1) ** 2 * 7.5); zet(); requestAnimationFrame(tik);
  };
  requestAnimationFrame(tik); return el;
}

/* 'Laden…' in een lijst of venster krijgt een eendje. Zodra de inhoud er is, vervangt de app het hele stukje en is het eendje ook weg */
const laadt = (p) => { if (p.childNodes.length !== 1 || p.firstChild.nodeType !== 3 || p.closest('[data-user-text], .rich')) return; const t = p.textContent; if (t !== 'Laden…' && t !== _t('Laden…')) return; p.classList.add('eend-laadt'); p.prepend(duizel()); };
const zoek = (n) => { if (n.nodeType !== 1) return; if (n.tagName === 'P') laadt(n); else for (const p of n.getElementsByTagName('p')) laadt(p); };
let kijker = null;
export function eendApp(aan) {
  if (!aan) { kijker?.disconnect(); kijker = null; document.querySelectorAll('.eend-laadt').forEach((p) => { p.classList.remove('eend-laadt'); p.querySelector('.eend-laad')?.remove(); }); return; }
  if (kijker) return; zoek(document.body); kijker = new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) zoek(n); }); kijker.observe(document.body, { childList: true, subtree: true });
}

/* het typende eendje: zijn snavel tikt om de beurt op twee plekken, er springen lettertjes uit, en af en toe denkt hij even na */
const TOETS = Array.from({ length: 10 }, (_, i) => `<rect class="te-t" x="${30 + (i % 5) * 8.4}" y="${i < 5 ? -2.500 : 3}" width="6.400" height="4" rx="1.200"/>`).join('');
const typend = (i) => { const e = maak('typ-eend', `<svg class="te-eend" viewBox="-40 -56 84 68"><g class="te-pik">${kuikenSvg(false).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg><svg class="te-bord" viewBox="-40 -56 124 68"><rect x="26" y="-6" width="48" height="16" rx="4" fill="#5b5f86"/><rect x="26" y="-6" width="48" height="14" rx="4" fill="#8b90bd"/>${TOETS}</svg><b>k</b><b>w</b><b>a</b>`); e.style.setProperty('--i', i); return e; };
export function typEend(n) { const e = maak('typ-eenden'); for (let i = 0; i < Math.min(3, n); i++) e.append(typend(i)); return e; }
