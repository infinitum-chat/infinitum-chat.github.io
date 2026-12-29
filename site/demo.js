/* De nagebouwde app bovenaan de homepage: tabbladen, chats, een melding waar je op kunt antwoorden, en de knopjes bij "Nieuw" en "Kies je achtergrond".
   Alles gebeurt alleen op deze pagina: er wordt niets verstuurd of bewaard. */
const ENG = document.documentElement.lang === 'en', T = (nl, en) => (ENG ? en : nl), $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const JIJ = T('jij', 'you'), ap = $('ap'), kaart = $('apKaart'), toast = $('apToast'), lijst = $('apList'), msgs = $('apMsgs'), typ = $('apTyp'), kop = $('apKop'), teller = $('apTel');
const nu = () => new Date().toLocaleTimeString(ENG ? 'en-US' : 'nl-NL', { hour: '2-digit', minute: '2-digit', hour12: false });
const GESPREK = {
  Milan: null,   // staat al in de pagina
  Sanne: [['Sanne', T('Heb je de kaartjes al?', 'Did you get the tickets?'), '18:40'], [JIJ, T('Ja, rij 6 🎉', 'Yes, row 6 🎉'), '18:41'], ['Sanne', T('Kom je zo ook online?', 'Are you getting on soon?'), T('nu', 'now')]],
  Lotte: [['Lotte', T('Ik heb de brug af', 'I finished the bridge'), '17:20'], [JIJ, T('Zet hem in #algemeen, dan ziet iedereen hem', 'Post it in #general so everyone can see'), '17:22'], ['Lotte', T('Doe ik zo!', 'Will do!'), '17:22']],
  Bram: [[JIJ, T('Morgen trainen?', 'Practice tomorrow?'), T('gisteren', 'yesterday')], ['Bram', T('Tot morgen!', 'See you tomorrow!'), T('gisteren', 'yesterday')]]
};

/* ---------- tabbladen ---------- */
const tabs = [...ap.querySelectorAll('[role="tab"]')];
function tab(k, focus) {
  toast.hidden = true;
  for (const t of tabs) { const aan = t.dataset.k === k; t.setAttribute('aria-selected', String(aan)); t.tabIndex = aan ? 0 : -1; $('ap-' + t.dataset.k).hidden = !aan; if (aan && focus) t.focus(); }
}
tabs.forEach((t, i) => {
  t.tabIndex = i ? -1 : 0; t.addEventListener('click', () => tab(t.dataset.k));
  t.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); tab(tabs[(i + d + tabs.length) % tabs.length].dataset.k, true); } });
});

/* ---------- chats ---------- */
let met = 'Milan', vorig = 'Milan'; const half = {};
const bub = (wie, tekst, tijd, net) => { const b = el('div', 'bub' + (wie === JIJ ? ' mijn' : '') + (net ? ' net' : '')), s = el('small', '', wie + ' '); s.append(el('time', '', tijd)); b.append(s, el('p', '', tekst)); return b; };
const rij = (n) => lijst.querySelector(`[data-n="${n}"]`), voorbeeld = (n, t) => { rij(n).querySelector('small').textContent = t; };
const gelezen = (n) => { const u = rij(n).querySelector('u'); if (u) { u.remove(); teller.remove(); } };
GESPREK.Milan = [...msgs.children].map((b) => [b.classList.contains('mijn') ? JIJ : 'Milan', b.querySelector('p').textContent, b.querySelector('time').textContent]);
function open(n) {
  met = n; for (const r of lijst.children) r.classList.toggle('on', r.dataset.n === n);
  kop.firstElementChild.replaceWith(rij(n).querySelector('.ring').cloneNode(true)); kop.querySelector('b').textContent = n;
  const inp = typ.querySelector('input'); if (n !== vorig) { half[vorig] = inp.value; vorig = n; }   // half getypt? Dat blijft staan, net als in de app
  inp.placeholder = T('Bericht aan ', 'Message ') + n; inp.value = half[n] || '';
  msgs.replaceChildren(...GESPREK[n].map((m) => bub(...m))); msgs.scrollTop = msgs.scrollHeight; gelezen(n);
}
function stuur(n, tekst) {
  GESPREK[n].push([JIJ, tekst, nu()]); voorbeeld(n, T('Jij: ', 'You: ') + tekst);
  if (met === n) { msgs.append(bub(JIJ, tekst, nu(), true)); msgs.scrollTop = msgs.scrollHeight; }
}
lijst.addEventListener('click', (e) => { const r = e.target.closest('.it'); if (!r) return; if (r.dataset.n === 'Sanne') weg(); open(r.dataset.n); });
typ.addEventListener('submit', (e) => { e.preventDefault(); const i = typ.querySelector('input'), t = i.value.trim(); if (!t) return; i.value = ''; stuur(met, t); });

/* ---------- de melding ---------- */
const TIJD = 14000; let over = TIJD, klok = 0, tk = 0;
const inp = kaart.querySelector('input'), lijn = kaart.querySelector('.kl');
function weg() { clearInterval(klok); klok = -1; kaart.hidden = true; }
function meld(t) { clearTimeout(tk); toast.textContent = t; toast.hidden = false; tk = setTimeout(() => { toast.hidden = true; }, 3200); }
function toon() {
  if (klok) return; kaart.hidden = false;
  klok = setInterval(() => {   // blijft staan zolang je erop bent of typt, net als in de app
    if (document.hidden || kaart.matches(':hover') || kaart.contains(document.activeElement) || inp.value) over = TIJD; else over -= 100;
    lijn.style.transform = `scaleX(${Math.max(0, over / TIJD)})`; if (over <= 0) weg();
  }, 100);
}
kaart.querySelector('.kx').addEventListener('click', weg);
kaart.querySelector('.kq').addEventListener('click', () => { weg(); tab('dms'); open('Sanne'); });
kaart.querySelector('.ka').addEventListener('click', () => { for (const b of kaart.querySelectorAll('.ka, .kq')) b.hidden = true; inp.hidden = kaart.querySelector('.ks').hidden = false; inp.focus({ preventScroll: true }); });
kaart.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; stuur('Sanne', t); gelezen('Sanne'); inp.blur(); weg(); meld(T('Verstuurd naar Sanne.', 'Sent to Sanne.')); });
// pas als het venster in beeld is
if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); setTimeout(toon, 1400); } }, { threshold: .3 }); io.observe(ap); } else toon();

/* ---------- groepje kiezen ---------- */
const jm = $('jmDemo');
if (jm) {   // overslaan: het volgende nummer schuift door, het oude gaat achteraan
  const N = [[T('Nachtfiets', 'Night Ride'), 'Milan'], [T('Dakterras', 'Rooftop'), 'Lotte'], [T('Halte 12', 'Stop 12'), T('jou', 'you')]].map((x, i) => [...x, 'jm-hoes h' + (i + 1)]), rij = [jm.querySelector('.jm-nu'), ...jm.querySelectorAll('li')], balk = jm.querySelector('.jm-balk > i'), noot = jm.querySelector('svg');
  jm.querySelector('button').addEventListener('click', () => {
    N.push(N.shift()); rij.forEach((r, i) => { r.querySelector('b').textContent = N[i][0]; r.querySelector('small').textContent = T('gekozen door ', 'picked by ') + N[i][1]; r.querySelector('.jm-hoes').className = N[i][2]; });
    rij[0].querySelector('.jm-hoes').append(noot); balk.style.animation = 'none'; void balk.offsetWidth; balk.style.animation = '';
  });
}
const sw = $('swKies');
sw?.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of sw.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); $('swT').textContent = b.dataset.u === '0' ? T('Dit wolkje blijft staan tot je het weghaalt', 'This bubble stays until you remove it') : T('Dit wolkje verdwijnt na ', 'This bubble disappears after ') + b.textContent; });
const ik = $('ikDemo');
ik?.querySelector('button').addEventListener('click', (e) => { const b = e.currentTarget, aan = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(aan)); b.querySelector('span').textContent = aan ? T('Gestemd', 'Voted') : T('Stem', 'Vote'); b.querySelector('b').textContent = aan ? '42' : '41'; ik.style.setProperty('--v', aan ? '74%' : '62%'); });

/* ---------- achtergrond ---------- */
const bg = $('bgKies'), MAP = new URL('../assets/', import.meta.url).href;
bg?.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of bg.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); document.body.style.backgroundImage = `${b.dataset.bg === 'hero-background' ? '' : 'linear-gradient(rgba(5,8,22,.6), rgba(5,8,22,.6)), '}url("${MAP}${b.dataset.bg}.svg")`; });
