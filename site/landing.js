/* Infinitum homepage: downloadlinks (uit Admin -> Downloads), OS-herkenning, installatiestappen, changelog. */
import { CHANGELOG } from './changelog.js?v=40';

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
const OPEN_LABEL = 'Openen';

/* ---------- desktopapp al geïnstalleerd? ----------
   Een website kan niet zien welke apps er op je computer staan. Daarom onthoudt deze browser het (localStorage 'inf-desktop-app'):
   - als je hier de desktopapp downloadt;
   - als je in de desktopapp met Google inlogt (dat gebeurt in je gewone browser, via desktop-login.html);
   - als "Openen" lukte.
   Openen gaat via de link infinitum://open, die de desktopapp (ook versie 1.1.10) bij installatie aanmeldt. Gebeurt er na 2 s niets
   (het venster blijft actief), dan staat de app er waarschijnlijk niet op: dan vergeten we het en komt "Installeren" terug. */
const APP_KEY = 'inf-desktop-app';
const appOs = () => { try { const x = JSON.parse(localStorage.getItem(APP_KEY) || 'null'); return x && (x.os === 'windows' || x.os === 'mac') ? x.os : ''; } catch { return ''; } };
const rememberApp = (os) => { try { localStorage.setItem(APP_KEY, JSON.stringify({ os, at: Date.now() })); } catch {} };
const forgetApp = () => { try { localStorage.removeItem(APP_KEY); } catch {} };
let CFG = clean({});

function openApp(os, msgAfter) {
  let left = false;
  const gone = () => { left = true; };
  window.addEventListener('blur', gone, { once: true });
  document.addEventListener('visibilitychange', gone, { once: true });
  location.href = 'infinitum://open';
  setTimeout(() => {
    window.removeEventListener('blur', gone); document.removeEventListener('visibilitychange', gone);
    if (left) { rememberApp(os); applyConfig(CFG); return; }
    forgetApp(); applyConfig(CFG);
    showMsg(msgAfter, 'Infinitum lijkt niet geïnstalleerd op deze computer. Download de app hierboven, of gebruik de webapp.');
  }, 2000);
}
function showMsg(after, text) {
  if (!after) return;
  let m = after.parentElement.querySelector('.dl-msg');
  if (!m) { m = document.createElement('p'); m.className = 'dl-msg'; m.setAttribute('role', 'status'); after.after(m); }
  m.textContent = text;
  setTimeout(() => m.remove(), 9000);
}

function setBtn(a, url, label) {
  a.onclick = null;
  if (url) { a.href = url; a.removeAttribute('aria-disabled'); a.textContent = label; a.setAttribute('rel', 'noopener'); }
  else { a.setAttribute('href', '#download'); a.setAttribute('aria-disabled', 'true'); a.textContent = 'Binnenkort beschikbaar'; }
}
// de knop van een desktop-kaart: "Openen" als de app er (waarschijnlijk) staat, anders downloaden; het linkje eronder is het andere
function setDesk(os, a, alt, url) {
  const have = appOs() === os && OS === os;
  setBtn(a, url, LABEL[os]);
  alt.hidden = true; alt.onclick = null;
  if (!url) return;
  if (have) {
    a.textContent = OPEN_LABEL; a.href = 'infinitum://open'; a.removeAttribute('rel');
    a.onclick = (e) => { e.preventDefault(); openApp(os, alt); };
    alt.textContent = 'Opnieuw downloaden'; alt.hidden = false;
    alt.onclick = () => { location.href = url; };
  } else {
    a.onclick = () => { if (OS === os) rememberApp(os); };
    if (OS === os) { alt.textContent = 'Al geïnstalleerd? Openen'; alt.hidden = false; alt.onclick = () => openApp(os, alt); }
  }
}
function applyConfig(c) {
  CFG = c;
  setDesk('windows', $('dlWin'), $('altWin'), c.windowsUrl);
  setDesk('mac', $('dlMac'), $('altMac'), c.macUrl);
  const ver = $('dlVer');
  if (c.version && (c.windowsUrl || c.macUrl)) { ver.textContent = 'Desktopapp versie ' + c.version; ver.hidden = false; }
  // hoofdknop bovenaan: de desktopapp openen als die er staat, anders de download voor dit apparaat, anders de webapp
  const p = $('heroPrimary'), pt = $('heroPrimaryT'), note = $('heroNote');
  const mine = OS === 'windows' ? c.windowsUrl : OS === 'mac' ? c.macUrl : '';
  p.onclick = null;
  p.querySelector('svg').style.display = mine && appOs() !== OS ? '' : 'none';
  if (mine && appOs() === OS) {
    p.href = 'infinitum://open'; pt.textContent = 'Open Infinitum';
    p.onclick = (e) => { e.preventDefault(); openApp(OS, note); };
    note.textContent = 'Je hebt de desktopapp. Of gebruik Infinitum in je browser.';
  }
  else if (mine) { p.href = mine; pt.textContent = LABEL[OS]; p.onclick = () => rememberApp(OS); note.textContent = 'Of gebruik Infinitum in je browser, op je telefoon of op een Chromebook.'; }
  else if (OS === 'windows' || OS === 'mac') { p.href = '/web'; pt.textContent = 'Open Infinitum'; note.textContent = 'De desktopapp komt binnenkort. Tot dan kun je Infinitum gewoon in je browser gebruiken.'; }
  else { p.href = '/web'; pt.textContent = 'Open Infinitum'; note.textContent = 'Werkt direct in je browser. Zet hem op je beginscherm voor het app-gevoel.'; }
  const mark = { windows: 'windows', mac: 'mac' }[OS] || 'web';
  document.querySelector('.dl-card[data-os="' + mark + '"]')?.classList.add('hl');
}
// in een ander tabblad gedownload of ingelogd: meteen bijwerken
window.addEventListener('storage', (e) => { if (e.key === APP_KEY) applyConfig(CFG); });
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
const clog = $('clog'), CL_SHOW = 3;
CHANGELOG.forEach((r, i) => {
  const li = document.createElement('li'); li.className = 'panel reveal';
  const h = document.createElement('h3'); const v = document.createElement('span'); v.className = 'ver'; v.textContent = r.v; h.append(v, r.title);
  const ul = document.createElement('ul');
  for (const it of r.items) {
    const l = document.createElement('li'); const t = document.createElement('span'); t.className = 'tag ' + it.tag; t.textContent = it.tag;
    l.append(t, document.createTextNode(it.t)); ul.append(l);
  }
  li.append(h, ul); clog.append(li);
  if (i >= CL_SHOW) li.hidden = true;   // oudere versies pas na "Meer bekijken"
});
// alleen de nieuwste 3 versies; "Meer bekijken" toont de rest (en "Minder tonen" klapt weer in)
const clMore = $('clMore'), clOld = CHANGELOG.length - CL_SHOW;
if (clOld > 0) {
  let open = false;
  const label = () => { clMore.textContent = open ? 'Minder tonen' : `Meer bekijken (${clOld} oudere ${clOld === 1 ? 'versie' : 'versies'})`; clMore.setAttribute('aria-expanded', String(open)); };
  clMore.hidden = false; label();
  clMore.addEventListener('click', () => {
    open = !open;
    [...clog.children].forEach((li, i) => { if (i >= CL_SHOW) li.hidden = !open; });
    label();
    if (!open) $('changelog').scrollIntoView({ behavior: 'smooth' });
  });
}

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
