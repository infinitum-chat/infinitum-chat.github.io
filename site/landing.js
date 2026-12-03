/* Infinitum homepage: downloadlinks (uit Admin -> Downloads), OS-herkenning, installatiestappen, changelog. */
import { CHANGELOG } from './changelog.js?v=5';

document.documentElement.classList.add('js');
const $ = (id) => document.getElementById(id);
const PB_URL = 'https://infinitum-db.tail15ab2e.ts.net';   // zelfde adres als PB_URL in js/db.js
const CACHE_KEY = 'infinitum-site-cfg';
const urlOk = (u) => typeof u === 'string' && /^https:\/\/[^\s"'<>]{4,400}$/.test(u);

/* ---------- apparaat ---------- */
const ua = navigator.userAgent || '';
const OS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios'
  : /Android/.test(ua) ? 'android' : /CrOS/.test(ua) ? 'chromeos' : /Windows/.test(ua) ? 'windows' : /Mac/.test(ua) ? 'mac' : 'other';

/* ---------- downloadlinks ---------- */
const clean = (c) => ({ windowsUrl: urlOk(c && c.windowsUrl) ? c.windowsUrl : '', macUrl: urlOk(c && c.macUrl) ? c.macUrl : '', version: String((c && c.version) || '').slice(0, 40) });
async function loadConfig() {
  const get = async (url, ms) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal, cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return clean(await r.json()); }
    finally { clearTimeout(t); }
  };
  let c = null;
  try { c = await get(PB_URL + '/api/site-info', 4500); try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch {} } catch {}
  if (!c) { try { const x = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (x) c = clean(x); } catch {} }
  // v1.1.10: site/site.json is de reserve, per link. Geeft de server (nog) geen link voor Windows of macOS, of is hij niet bereikbaar,
  // dan gebruiken we die uit site.json (de vaste GitHub-links naar de nieuwste release). Een link uit Admin -> Downloads gaat altijd voor.
  let fb = clean({});
  if (!c || !c.windowsUrl || !c.macUrl) { try { fb = await get('site/site.json', 4000); } catch {} }
  c = c || clean({});
  return { windowsUrl: c.windowsUrl || fb.windowsUrl, macUrl: c.macUrl || fb.macUrl, version: c.version || fb.version };
}

const LABEL = { windows: 'Download voor Windows', mac: 'Download voor macOS' };
function setBtn(a, url, label) {
  if (url) { a.href = url; a.removeAttribute('aria-disabled'); a.textContent = label; a.setAttribute('rel', 'noopener'); }
  else { a.setAttribute('href', '#download'); a.setAttribute('aria-disabled', 'true'); a.textContent = 'Binnenkort beschikbaar'; }
}
function applyConfig(c) {
  setBtn($('dlWin'), c.windowsUrl, LABEL.windows);
  setBtn($('dlMac'), c.macUrl, LABEL.mac);
  const ver = $('dlVer');
  if (c.version && (c.windowsUrl || c.macUrl)) { ver.textContent = 'Desktopapp versie ' + c.version; ver.hidden = false; }
  // hoofdknop bovenaan: de download voor dit apparaat, anders de webapp
  const p = $('heroPrimary'), pt = $('heroPrimaryT'), note = $('heroNote');
  p.querySelector('svg').style.display = (OS === 'windows' ? c.windowsUrl : OS === 'mac' ? c.macUrl : '') ? '' : 'none';
  const mine = OS === 'windows' ? c.windowsUrl : OS === 'mac' ? c.macUrl : '';
  if (mine) { p.href = mine; pt.textContent = LABEL[OS]; note.textContent = 'Of gebruik Infinitum in je browser, op je telefoon of op een Chromebook.'; }
  else if (OS === 'windows' || OS === 'mac') { p.href = '/web'; pt.textContent = 'Open Infinitum'; note.textContent = 'De desktopapp komt binnenkort. Tot dan kun je Infinitum gewoon in je browser gebruiken.'; }
  else { p.href = '/web'; pt.textContent = 'Open Infinitum'; note.textContent = 'Werkt direct in je browser. Zet hem op je beginscherm voor het app-gevoel.'; }
  const mark = { windows: 'windows', mac: 'mac' }[OS] || 'web';
  document.querySelector('.dl-card[data-os="' + mark + '"]')?.classList.add('hl');
}
applyConfig(clean({}));
loadConfig().then(applyConfig);

/* ---------- installatiestappen ---------- */
const HOW = [
  { id: 'windows', t: 'Windows', steps: ['Klik hierboven op <b>Download voor Windows</b> en open het gedownloade bestand.', 'Volg de stappen van het installatieprogramma. Toont Windows een waarschuwing, kies dan <b>Meer informatie</b> en daarna <b>Toch uitvoeren</b>.', 'Open Infinitum via het startmenu en log in of maak een account.'], tip: 'Liever niets installeren? Gebruik de <a href="/web">webapp</a> in je browser.' },
  { id: 'mac', t: 'macOS', steps: ['Klik hierboven op <b>Download voor macOS</b> en open het gedownloade bestand.', 'Sleep Infinitum naar de map <b>Programma’s</b>.', 'Open Infinitum. Staat er een waarschuwing, klik dan met de rechtermuisknop op de app en kies <b>Open</b>.', 'Log in of maak een account.'], tip: 'Liever niets installeren? Gebruik de <a href="/web">webapp</a> in je browser.' },
  { id: 'ios', t: 'iPhone en iPad', steps: ['Open <b>Safari</b> en ga naar <a href="/web">deze pagina</a>.', 'Tik op <b>Deel</b> (het vierkantje met de pijl) en kies <b>Zet op beginscherm</b>.', 'Open Infinitum vanaf je beginscherm en log in.'], tip: 'Pushmeldingen werken op iPhone alleen als je Infinitum zo op je beginscherm hebt gezet (iOS 16.4 of nieuwer).' },
  { id: 'android', t: 'Android', steps: ['Open <b>Chrome</b> en ga naar <a href="/web">deze pagina</a>.', 'Log in en ga naar <b>Instellingen</b>, daarna <b>App &amp; pushmeldingen</b> en kies <b>Installeren</b>. Of tik op ⋮ en kies <b>App installeren</b>.', 'Open Infinitum vanaf je beginscherm.'], tip: 'Zet daarna ook de pushmeldingen aan, dan mis je niets.' },
  { id: 'chromeos', t: 'Chromebook en overig', steps: ['Open <b>Chrome</b> (of Edge) en ga naar <a href="/web">deze pagina</a>.', 'Klik rechts in de adresbalk op het <b>installeer-icoon</b>, of open het menu ⋮ en kies <b>Infinitum installeren</b>.', 'Infinitum opent nu in een eigen venster, net als een gewone app.'], tip: 'Je kunt Infinitum ook gewoon in een tabblad laten staan.' }
];
const tabs = $('howTabs'), body = $('howBody');
function showHow(id) {
  const x = HOW.find((h) => h.id === id) || HOW[0];
  tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === x.id)));
  // alleen eigen, vaste teksten (geen invoer van gebruikers), dus innerHTML is hier veilig
  body.innerHTML = '<ol>' + x.steps.map((s) => '<li>' + s + '</li>').join('') + '</ol><p class="tip">' + x.tip + '</p>';
}
for (const x of HOW) {
  const b = document.createElement('button'); b.type = 'button'; b.role = 'tab'; b.dataset.id = x.id; b.textContent = x.t;
  b.addEventListener('click', () => showHow(x.id)); tabs.append(b);
}
showHow(OS === 'other' ? 'windows' : OS);

/* ---------- changelog ---------- */
const clog = $('clog');
CHANGELOG.forEach((r, i) => {
  const li = document.createElement('li'); li.className = 'panel reveal';
  const h = document.createElement('h3'); const v = document.createElement('span'); v.className = 'ver'; v.textContent = r.v; h.append(v, r.title);
  const ul = document.createElement('ul');
  for (const it of r.items) {
    const l = document.createElement('li'); const t = document.createElement('span'); t.className = 'tag ' + it.tag; t.textContent = it.tag;
    l.append(t, document.createTextNode(it.t)); ul.append(l);
  }
  li.append(h, ul); clog.append(li);
});

/* ---------- menu, navbalk, onthullen ---------- */
const nav = $('nav'), burger = $('burger'), links = $('navLinks');
const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
burger.addEventListener('click', () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', String(o)); });
links.addEventListener('click', (e) => { if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });
$('yr').textContent = new Date().getFullYear();

const els = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  els.forEach((e) => io.observe(e));
} else els.forEach((e) => e.classList.add('in'));
