/* Taal van de website: de vlaggetjeslijst in de balk en één keer het kaartje "View in English?".
   Elke pagina bestaat twee keer (Nederlands op /, Engels op /en/); <link rel="alternate"> wijst naar de andere.
   De keuze staat in dezelfde localStorage als in de app (js/i18n.js en js/langui.js), dus het inlogscherm staat meteen in jouw taal. */
const F = (b) => `<svg class="vlag" viewBox="0 0 24 16" aria-hidden="true">${b}</svg>`;
const NL = F('<path fill="#c8313e" d="M0 0h24v5.4H0z"/><path fill="#fff" d="M0 5.3h24v5.4H0z"/><path fill="#2b4b9b" d="M0 10.6h24V16H0z"/>');
const EN = F('<path fill="#fff" d="M0 0h24v16H0z"/>' + [0, 1, 2, 3, 4, 5, 6].map((i) => `<path fill="#b8283b" d="M0 ${(i * 2.46).toFixed(2)}h24v1.23H0z"/>`).join('') + '<path fill="#2f3b73" d="M0 0h10.600v8.600H0z"/>'
  + [[1.6, 1.5], [4.1, 1.5], [6.6, 1.5], [9.1, 1.5], [2.9, 2.9], [5.4, 2.9], [7.9, 2.9], [1.6, 4.3], [4.1, 4.3], [6.6, 4.3], [9.1, 4.3], [2.9, 5.7], [5.4, 5.7], [7.9, 5.7], [1.6, 7.1], [4.1, 7.1], [6.6, 7.1], [9.1, 7.1]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".45" fill="#fff"/>`).join(''));
const TALEN = [['nl', 'Nederlands', NL], ['en', 'English', EN]], NU = document.documentElement.lang === 'en' ? 'en' : 'nl';
const KEY = 'infinitum-lang', NEW_KEY = 'infinitum-lang-new', ASK_KEY = 'infinitum-lang-ask';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* privé */ } };
const el = (tag, props, ...kids) => { const e = document.createElement(tag); for (const k in props) k === 'html' ? (e.innerHTML = props[k]) : k === 'class' ? (e.className = props[k]) : e.setAttribute(k, props[k]); e.append(...kids); return e; };

function kies(l) {
  put(KEY, l); put(NEW_KEY, '1'); put(ASK_KEY, '1');
  if (l === NU) return;
  const a = document.querySelector(`link[rel="alternate"][hreflang="${l}"]`), pad = a ? new URL(a.href).pathname : l === 'en' ? '/en/' : '/';
  location.assign(pad + location.hash);
}

/* de lijst */
const nu = TALEN.find((t) => t[0] === NU), box = el('div', { class: 'taal' });
const knop = el('button', { type: 'button', class: 'tl-knop', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': 'Taal / Language: ' + nu[1], html: nu[2] + `<span>${nu[1]}</span><svg class="tl-pijl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>` });
const lijst = el('div', { class: 'tl-lijst', role: 'listbox', 'aria-label': 'Taal / Language', hidden: '' });
for (const [c, n, f] of TALEN) {
  const o = el('button', { type: 'button', role: 'option', class: 'tl-optie' + (c === NU ? ' on' : ''), 'aria-selected': String(c === NU), lang: c, html: f + `<span>${n}</span>` });
  o.addEventListener('click', () => { dicht(true); kies(c); }); lijst.append(o);
}
const buiten = (e) => { if (!box.contains(e.target)) dicht(); };
function dicht(focus) { lijst.hidden = true; knop.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', buiten, true); if (focus) knop.focus(); }
function open() { lijst.hidden = false; knop.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', buiten, true); lijst.querySelector('.on').focus(); }
knop.addEventListener('click', () => (lijst.hidden ? open() : dicht()));
box.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !lijst.hidden) { e.preventDefault(); dicht(true); return; }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); if (lijst.hidden) { open(); return; }
  const all = [...lijst.children], i = all.indexOf(document.activeElement); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
});
box.append(knop, lijst);
const balk = document.querySelector('.nav-in'), cta = balk && balk.querySelector('.glow'); if (cta) { cta.before(box); if (cta.style.marginLeft) { box.style.marginLeft = 'auto'; cta.style.marginLeft = ''; } }

/* van een Engelse pagina naar de app: dan staat die ook in het Engels, tenzij je al eens koos */
if (NU === 'en') document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="/web"]'); if (a && !get(KEY)) { put(KEY, 'en'); put(ASK_KEY, '1'); } }, true);

/* één keer vragen als de browser niet op Nederlands (of Fries) staat */
const eerste = ((navigator.languages && navigator.languages[0]) || navigator.language || 'nl').toLowerCase();
if (NU === 'nl' && !get(KEY) && !get(ASK_KEY) && !/^(nl|fy)\b/.test(eerste)) {
  const weg = () => { put(ASK_KEY, '1'); kaart.classList.add('weg'); setTimeout(() => kaart.remove(), 260); };
  const nee = el('button', { type: 'button', class: 'ghost sm' }, 'No, keep Dutch'), ja = el('button', { type: 'button', class: 'glow sm' }, 'Yes, English');
  const kaart = el('div', { class: 'taal-vraag', role: 'dialog', 'aria-label': 'Language', lang: 'en' }, el('span', { class: 'tv-vlag', html: EN }), el('div', { class: 'tv-t' }, el('b', {}, 'View in English?'), el('small', {}, 'You can change this at the top of the page.')), el('div', { class: 'tv-k' }, nee, ja));
  nee.addEventListener('click', () => { weg(); kies('nl'); }); ja.addEventListener('click', () => { weg(); kies('en'); });
  document.body.append(kaart);
}
