/* Infinitum homepage: downloadlinks (uit Admin -> Downloads), OS-herkenning, installatiestappen, changelog. */
import { CHANGELOG } from './changelog.js?v=62';

const ENG = document.documentElement.lang === 'en', T = (nl, en) => (ENG ? en : nl);   // /en/ gebruikt hetzelfde script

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
const clean = (c) => ({ windowsUrl: urlOk(c && c.windowsUrl) ? c.windowsUrl : '', macUrl: urlOk(c && c.macUrl) ? c.macUrl : '', version: String((c && c.version) || '').slice(0, 40), games: Array.isArray(c && c.games) ? c.games.filter((g) => typeof g === 'string' && /^[a-z0-9]{1,20}$/.test(g)) : [], feed: !!(c && c.feed === true), inst: { mayday: { beeld: c && c.inst && c.inst.mayday && c.inst.mayday.beeld === 'zee' ? 'zee' : 'polder' } } });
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
  if (!c || !c.windowsUrl || !c.macUrl) { try { fb = await get(new URL('site.json', import.meta.url).href, 4000); } catch {} }
  c = c || clean({});
  return { windowsUrl: c.windowsUrl || fb.windowsUrl, macUrl: c.macUrl || fb.macUrl, version: c.version || fb.version, games: c.games, feed: c.feed, inst: c.inst };
}

const LABEL = { windows: T('Download voor Windows', 'Download for Windows'), mac: T('Download voor macOS', 'Download for macOS') };
const OPEN_LABEL = T('Openen', 'Open');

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
    showMsg(msgAfter, T('Infinitum lijkt niet geïnstalleerd op deze computer. Download de app hierboven, of gebruik de webapp.', "Infinitum doesn't seem to be installed on this computer. Download the app above, or use the web app."));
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
  else { a.setAttribute('href', '#download'); a.setAttribute('aria-disabled', 'true'); a.textContent = T('Binnenkort beschikbaar', 'Coming soon'); }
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
    alt.textContent = T('Opnieuw downloaden', 'Download again'); alt.hidden = false;
    alt.onclick = () => { location.href = url; };
  } else {
    a.onclick = () => { if (OS === os) rememberApp(os); };
    if (OS === os) { alt.textContent = T('Al geïnstalleerd? Openen', 'Already installed? Open'); alt.hidden = false; alt.onclick = () => openApp(os, alt); }
  }
}
function applyConfig(c) {
  CFG = c; if ($('navFeed')) $('navFeed').hidden = !c.feed;   // Admin -> Feed: iedereen, ook zonder account
  const ng = $('navGames'); if (ng) { ng.hidden = !c.games.length; for (const a of ng.querySelectorAll('[data-game]')) a.hidden = !c.games.includes(a.dataset.game); const mb = $('maydayBeeld'), zee = c.inst.mayday.beeld === 'zee'; if (mb) { mb.closest('a').classList.toggle('zee', zee); if (zee) mb.src = mb.src.replace('polder', 'zee'); } }   // Admin -> Games -> op de homepage
  setDesk('windows', $('dlWin'), $('altWin'), c.windowsUrl);
  setDesk('mac', $('dlMac'), $('altMac'), c.macUrl);
  const ver = $('dlVer');
  if (c.version && (c.windowsUrl || c.macUrl)) { ver.textContent = T('Desktopapp versie ', 'Desktop app version ') + c.version; ver.hidden = false; }
  // hoofdknop bovenaan: de desktopapp openen als die er staat, anders de download voor dit apparaat, anders de webapp
  const p = $('heroPrimary'), pt = $('heroPrimaryT'), note = $('heroNote');
  const mine = OS === 'windows' ? c.windowsUrl : OS === 'mac' ? c.macUrl : '';
  p.onclick = null;
  p.querySelector('svg').style.display = mine && appOs() !== OS ? '' : 'none';
  if (mine && appOs() === OS) {
    p.href = 'infinitum://open'; pt.textContent = 'Open Infinitum';
    p.onclick = (e) => { e.preventDefault(); openApp(OS, note); };
    note.textContent = T('Je hebt de desktopapp. Of gebruik Infinitum in je browser.', 'You have the desktop app. Or use Infinitum in your browser.');
  }
  else if (mine) { p.href = mine; pt.textContent = LABEL[OS]; p.onclick = () => rememberApp(OS); note.textContent = T('Of gebruik Infinitum in je browser, op je telefoon of op een Chromebook.', 'Or use Infinitum in your browser, on your phone or on a Chromebook.'); }
  else if (OS === 'windows' || OS === 'mac') { p.href = '/web'; pt.textContent = 'Open Infinitum'; note.textContent = T('De desktopapp komt binnenkort. Tot dan kun je Infinitum gewoon in je browser gebruiken.', 'The desktop app is coming soon. Until then, you can use Infinitum in your browser.'); }
  else { p.href = '/web'; pt.textContent = 'Open Infinitum'; note.textContent = T('Werkt direct in je browser. Zet hem op je beginscherm voor het app-gevoel.', 'Works right in your browser. Add it to your home screen to use it like an app.'); }
  // gaat de grote knop al naar de webapp, dan wijst de tweede naar de downloads
  const twee = p.nextElementSibling, web = p.getAttribute('href') === '/web'; twee.href = web ? '#download' : '/web'; twee.textContent = web ? T('Alle downloads', 'All downloads') : T('Open in je browser', 'Open in your browser');
  const mark = { windows: 'windows', mac: 'mac' }[OS] || 'web';
  document.querySelector('.dl-card[data-os="' + mark + '"]')?.classList.add('hl');
}
// in een ander tabblad gedownload of ingelogd: meteen bijwerken
window.addEventListener('storage', (e) => { if (e.key === APP_KEY) applyConfig(CFG); });
applyConfig(clean({}));
loadConfig().then(applyConfig);

/* ---------- installatiestappen ---------- */
const HOW_NL = [
  { id: 'windows', t: 'Windows', steps: ['Klik hierboven op <b>Download voor Windows</b> en open het gedownloade bestand.', 'Volg de stappen van het installatieprogramma. Toont Windows een waarschuwing, kies dan <b>Meer informatie</b> en daarna <b>Toch uitvoeren</b>.', 'Open Infinitum via het startmenu en log in of maak een account.'], tip: 'Liever niets installeren? Gebruik de <a href="/web">webapp</a> in je browser.' },
  { id: 'mac', t: 'macOS', steps: ['Klik hierboven op <b>Download voor macOS</b> en open het gedownloade bestand.', 'Sleep Infinitum naar de map <b>Programma’s</b>.', 'Open Infinitum. Staat er een waarschuwing, klik dan met de rechtermuisknop op de app en kies <b>Open</b>.', 'Log in of maak een account.'], tip: 'Liever niets installeren? Gebruik de <a href="/web">webapp</a> in je browser.' },
  { id: 'ios', t: 'iPhone en iPad', steps: ['Open <b>Safari</b> en ga naar <a href="/web">deze pagina</a>.', 'Tik op <b>Deel</b> (het vierkantje met de pijl) en kies <b>Zet op beginscherm</b>.', 'Open Infinitum vanaf je beginscherm en log in.'], tip: 'Pushmeldingen werken op iPhone alleen als je Infinitum zo op je beginscherm hebt gezet (iOS 16.4 of nieuwer).' },
  { id: 'android', t: 'Android', steps: ['Open <b>Chrome</b> en ga naar <a href="/web">deze pagina</a>.', 'Log in en ga naar <b>Instellingen</b>, daarna <b>App &amp; pushmeldingen</b> en kies <b>Installeren</b>. Of tik op ⋮ en kies <b>App installeren</b>.', 'Open Infinitum vanaf je beginscherm.'], tip: 'Zet daarna ook de pushmeldingen aan, dan mis je niets.' },
  { id: 'chromeos', t: 'Chromebook en overig', steps: ['Open <b>Chrome</b> (of Edge) en ga naar <a href="/web">deze pagina</a>.', 'Klik rechts in de adresbalk op het <b>installeer-icoon</b>, of open het menu ⋮ en kies <b>Infinitum installeren</b>.', 'Infinitum opent nu in een eigen venster, net als een gewone app.'], tip: 'Je kunt Infinitum ook gewoon in een tabblad laten staan.' }
];
const HOW_EN = [
  { id: 'windows', t: 'Windows', steps: ['Click <b>Download for Windows</b> above and open the downloaded file.', 'Follow the steps in the installer. If Windows shows a warning, choose <b>More info</b> and then <b>Run anyway</b>.', 'Open Infinitum from the Start menu and log in or create an account.'], tip: "Don't want to install anything? Use the <a href=\"/web\">web app</a> in your browser." },
  { id: 'mac', t: 'macOS', steps: ['Click <b>Download for macOS</b> above and open the downloaded file.', 'Drag Infinitum to the <b>Applications</b> folder.', 'Open Infinitum. If you see a warning, right-click the app and choose <b>Open</b>.', 'Log in or create an account.'], tip: "Don't want to install anything? Use the <a href=\"/web\">web app</a> in your browser." },
  { id: 'ios', t: 'iPhone and iPad', steps: ['Open <b>Safari</b> and go to <a href="/web">this page</a>.', 'Tap <b>Share</b> (the square with the arrow) and choose <b>Add to Home Screen</b>.', 'Open Infinitum from your home screen and log in.'], tip: "On iPhone, push notifications only work if you've added Infinitum to your home screen this way (iOS 16.4 or later)." },
  { id: 'android', t: 'Android', steps: ['Open <b>Chrome</b> and go to <a href="/web">this page</a>.', 'Tap ⋮ and choose <b>Install app</b>. You can also do this in Infinitum itself, in <b>Settings</b>.', 'Open Infinitum from your home screen.'], tip: "Turn on push notifications too, so you don't miss anything." },
  { id: 'chromeos', t: 'Chromebook and others', steps: ['Open <b>Chrome</b> (or Edge) and go to <a href="/web">this page</a>.', 'Click the <b>install icon</b> on the right of the address bar, or open the ⋮ menu and choose <b>Install Infinitum</b>.', 'Infinitum now opens in its own window, just like a regular app.'], tip: 'You can also just keep Infinitum open in a tab.' }
];
const HOW = T(HOW_NL, HOW_EN);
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
const clog = $('clog'), CL_SHOW = 2, TAG = { nieuw: 'new', verbeterd: 'improved', fix: 'fix' };
CHANGELOG.forEach((r, i) => {
  const li = document.createElement('li'); li.className = 'panel';
  const h = document.createElement('h3'); const v = document.createElement('span'); v.className = 'ver'; v.textContent = r.v; h.append(v, r.title);
  const oud = ENG && !r.items.every((it) => it.en); if (oud) { li.lang = 'nl'; const s = document.createElement('span'); s.className = 'oud'; s.lang = 'en'; s.textContent = 'In Dutch'; h.append(s); }
  const ul = document.createElement('ul');
  for (const it of r.items) {
    const l = document.createElement('li'); const t = document.createElement('span'); t.className = 'tag ' + it.tag; t.textContent = ENG && !oud ? TAG[it.tag] || it.tag : it.tag;
    l.append(t, document.createTextNode(ENG && it.en ? it.en : it.t)); ul.append(l);
  }
  li.append(h, ul); clog.append(li);
  if (i >= CL_SHOW) li.hidden = true;   // oudere versies pas na "Meer bekijken"
});
// alleen de nieuwste 2 versies; "Meer bekijken" toont de rest (en "Minder tonen" klapt weer in)
const clMore = $('clMore'), clOld = CHANGELOG.length - CL_SHOW;
if (clOld > 0) {
  let open = false;
  const label = () => { clMore.textContent = open ? T('Minder tonen', 'Show less') : T(`Meer bekijken (${clOld} oudere ${clOld === 1 ? 'versie' : 'versies'})`, `Show more (${clOld} older ${clOld === 1 ? 'version' : 'versions'})`); clMore.setAttribute('aria-expanded', String(open)); };
  clMore.hidden = false; label();
  clMore.addEventListener('click', () => {
    open = !open;
    [...clog.children].forEach((li, i) => { if (i >= CL_SHOW) li.hidden = !open; });
    label();
    if (!open) $('changelog').scrollIntoView({ behavior: 'smooth' });
  });
}

/* ---------- menu en navbalk ---------- */
const burger = $('burger'), links = $('navLinks');
burger.addEventListener('click', () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', String(o)); });
/* Games: klapt uit onder de knop, je blijft op de pagina */
const gB = $('gamesBtn'), gV = $('navGames'), gZet = (o) => { gV.classList.toggle('open', o); gB.setAttribute('aria-expanded', String(o)); $('gamesVak').inert = !o; };
if (gB) { gZet(false); gB.addEventListener('click', () => gZet(!gV.classList.contains('open'))); document.addEventListener('pointerdown', (e) => { if (!gV.contains(e.target) && getComputedStyle($('gamesVak')).position === 'absolute') gZet(false); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && gV.classList.contains('open')) { gZet(false); gB.focus(); } }); }
links.addEventListener('click', (e) => { if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });
$('yr').textContent = new Date().getFullYear();

// de bewegende lijn in de bovenbalk staat onder het stuk waar je bent
const stuk = [...links.querySelectorAll('a[href^="#"]')].map((a) => [a, document.querySelector(a.getAttribute('href'))]).filter((x) => x[1]);
const waar = () => { const y = innerHeight * .4; let nu = null; for (const [a, s] of stuk) if (s.getBoundingClientRect().top <= y) nu = a; for (const [a] of stuk) a.classList.toggle('on', a === nu); };
addEventListener('scroll', waar, { passive: true }); addEventListener('resize', waar); waar();
