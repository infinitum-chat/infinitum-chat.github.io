/* De nagebouwde app bovenaan de homepage: tabbladen, chats, een melding waar je op kunt antwoorden, de Feed, en de knopjes bij "Nieuw" en "Kies je achtergrond".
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

/* ---------- de Feed: kiezen wat je ziet, hartjes, een poll ---------- */
const nav = $('fdNav'), rol = $('fdRol'), poll = $('fdPoll');
nav.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  for (const x of nav.querySelectorAll('button')) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }
  for (const a of rol.children) a.hidden = !a.dataset.w.split(' ').includes(b.dataset.w);
  rol.scrollTop = 0;
});
const hartje = (b, aan) => { b.setAttribute('aria-pressed', String(aan)); b.querySelector('b').textContent = +b.dataset.n + (aan ? 1 : 0); };
for (const b of document.querySelectorAll('.fp-h')) b.addEventListener('click', () => hartje(b, b.getAttribute('aria-pressed') !== 'true'));
poll.addEventListener('click', (e) => {
  const k = e.target.closest('button'); if (!k) return; const l = [...poll.children], n = (b) => +b.dataset.n + (b === k ? 1 : 0), som = l.reduce((a, b) => a + n(b), 0);
  for (const b of l) { const p = Math.round(n(b) / som * 100), t = b.querySelector('b'); b.setAttribute('aria-pressed', String(b === k)); b.style.setProperty('--p', p + '%'); t.textContent = p + '%'; t.hidden = false; }
});
const foto = $('fpDemo')?.querySelector('.fp-f');
foto?.addEventListener('dblclick', () => { hartje($('fpDemo').querySelector('.fp-h'), true); foto.classList.remove('pop'); void foto.offsetWidth; foto.classList.add('pop'); });
foto?.addEventListener('keydown', (e) => { if (e.key === 'Enter') foto.dispatchEvent(new Event('dblclick')); });
const hy = $('hyDemo');
hy?.querySelector('button').addEventListener('click', (e) => { const b = e.currentTarget; if (b.getAttribute('aria-pressed') === 'true') return; b.setAttribute('aria-pressed', 'true'); b.querySelector('b').textContent = +hy.dataset.n + 1; $('hyT').textContent = T('Gehypet! Nog 2 deze week', 'Hyped! 2 left this week'); });
const op = $('opDemo');
op?.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const open = b.dataset.k === 'open'; for (const x of op.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
  $('opV').textContent = open ? T('128 volgers', '128 followers') : T('9 volgers', '9 followers');
  $('opT').textContent = open ? T('Iedereen op de Feed kan je volgen en deze posts zien.', 'Everyone on the Feed can follow you and see these posts.') : T('Je keurt elke volger eerst goed. Alleen zij zien deze posts.', 'You approve every follower first. Only they see these posts.');
});

/* ---------- achtergrond ---------- */
const bg = $('bgKies'), MAP = new URL('../assets/', import.meta.url).href;
bg?.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of bg.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); document.body.style.backgroundImage = `${b.dataset.bg === 'hero-background' ? '' : 'linear-gradient(rgba(5,8,22,.6), rgba(5,8,22,.6)), '}url("${MAP}${b.dataset.bg}.svg")`; });
