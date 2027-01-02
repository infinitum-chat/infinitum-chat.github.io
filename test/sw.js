/* Infinitum service worker: offline-start, cache en pushmeldingen (werkt ook als de app dicht is) */
const VERSION = 'infinitum-test-v2.2.502';   // testversie (/test): eigen cachenaam
// alleen wat je nodig hebt om te starten; de rest (editor, beheer, talen, achtergronden, grapjes) komt erbij zodra je het gebruikt
const SHELL = [
  'js/eendgeluid.js?v=1.0.1', 'web.html', 'styles.css?v=2.2.381t', 'js/app.js?v=2.2.486t', 'js/melding.js?v=1.0.65', 'js/zeker.js?v=1.0.62', 'js/tekstmaat.js?v=1.0.0', 'js/feed.js?v=1.0.90',
  'js/maydaykaart.js?v=1.0.1', 'js/speltab.js?v=1.0.60', 'js/spellen.js?v=1.0.47', 'js/feedvid.js?v=1.0.80', 'js/feedveeg.js?v=1.0.0', 'js/wachtrij.js?v=1.0.0', 'js/feedplus.js?v=1.0.78', 'js/feedzoek.js?v=1.0.67',
  'js/feedsamen.js?v=1.0.78', 'js/feedpop.js?v=1.0.58', 'js/feedhype.js?v=1.0.49', 'js/feedcijfers.js?v=1.0.42', 'js/feedleeg.js?v=1.0.38', 'js/video.js?v=1.0.71', 'js/jam.js?v=1.0.83', 'js/shoppg.js?v=1.0.97',
  'js/lbpg.js?v=1.0.96', 'js/invpg.js?v=1.0.96', 'js/ailog.js?v=1.0.95', 'js/quests.js?v=1.0.100', 'js/ideeen.js?v=1.0.62', 'js/giveaways.js?v=1.0.99', 'js/firebase.js?v=1.0.20', 'js/db.js?v=1.0.33',
  'js/pb.js?v=2.2.14', 'js/i18n.js?v=1.0.134', 'js/langui.js?v=1.0.119', 'js/spraak.js?v=1.0.107', 'js/status.js?v=1.0.33', 'js/flits.js?v=1.0.0', 'js/legal.js?v=1.2.122', 'js/admin-tools.js?v=2.0.95',
  'js/maakscherm.js?v=1.0.89', 'js/verhaal.js?v=1.0.94', 'js/streakr.js?v=2.3.148', 'js/lastfm.js?v=2.4.167', 'js/games.js?v=1.0.132', 'js/musicprofile.js?v=1.3.126', 'js/player.js?v=1.0.133', 'js/call.js?v=2.4.131',
  'js/camera.js?v=2.4.122', 'js/sfx.js?v=2.4.4', 'js/arrow-menu.js?v=2.4.3', 'js/pip.js?v=2.4.122', 'js/herlaad.js?v=1.0.32', 'js/dock.js?v=2.0.129', 'js/fs-idle.js?v=2.4.2', 'js/fs.js?v=2.4.2',
  'js/share-quality.js?v=2.4.119', 'js/voice.js?v=2.4.131', 'js/tickets.js?v=1.2.129', 'js/forum.js?v=1.3.127', 'js/polls.js?v=1.2.139', 'js/sched.js?v=1.2.136', 'js/gif.js?v=1.2.138', 'js/embed.js?v=2.4.125',
  'js/zoom.js?v=1.2.21', 'js/volume.js?v=1.3.123', 'js/echo-guard.js?v=1.3.123', 'js/macgeluid.js?v=1.0.35', 'js/audio-fx.js?v=1.3.123', 'js/audio-settings.js?v=1.3.123', 'js/dj.js?v=2.0.122', 'js/emoji.js?v=1.2.136',
  'manifest.webmanifest', 'manifest-xm.webmanifest', 'js/pwa-icon.js?v=1.0.0', 'assets/favicon.svg', 'assets/favicon-plus.svg', 'assets/favicon-prime.svg', 'assets/streakr-flame.svg', 'assets/infinitum-logo.svg',
  'assets/infinitum-logo-plus.svg', 'assets/infinitum-logo-prime.svg', 'assets/logo-dark.svg', 'assets/hero-background.svg', 'assets/icons/icon-192.png',
];
// games, de Feed-pagina, de homepage en losse schermen: pas bewaren als je ze een keer opent. Had je ze al, dan gaan ze bij een update mee
const LATER = [
  './', 'site/landing.css?v=15', 'site/landing.js?v=42', 'site/demo.js?v=4', 'site/lang.js?v=1', 'index.html', 'upgrade.html', 'js/gifav.js?v=1.0.0',
  'games/wobbly/', 'games/wobbly/wobbly.css?v=1.0.4', 'js/wobblystart.js?v=1.0.4', 'js/wobbly.js?v=1.0.4', 'js/wobblyspel.js?v=1.0.4', 'js/wobblydoek.js?v=1.0.0', 'js/wobblywereld.js?v=1.0.4', 'js/wobblyding.js?v=1.0.4', 'js/wobblygrond.js?v=1.0.4', 'js/wobblypop.js?v=1.0.4', 'js/wobblybots.js?v=1.0.4', 'js/wobblyklank.js?v=1.0.3', 'js/wobblyloop.js?v=1.0.1', 'js/wobblylijf.js?v=1.0.0', 'js/wobblymaak.js?v=1.0.2', 'js/wobblymuis.js?v=1.0.0', 'js/wobblyvolk.js?v=1.0.3', 'js/wobblynet.js?v=1.0.3', 'js/wobblyhuis.js?v=1.0.1', 'js/wobblymeubel.js?v=1.0.1', 'js/wobblywonen.js?v=1.0.1', 'js/wobblybouw.js?v=1.0.1', 'js/wobblybinnen.js?v=1.0.0', 'js/wobblybuit.js?v=1.0.0', 'js/wobblypraat.js?v=1.0.0', 'js/wobblyspul.js?v=1.0.0', 'js/wobblydoen.js?v=1.0.0', 'js/wobblygesprek.js?v=1.0.0', 'js/wobblytas.js?v=1.0.0', 'js/wobblytel.js?v=1.0.0', 'js/wobblymic.js?v=1.0.0', 'js/wobblykiek.js?v=1.0.0', 'js/wobblyintro.js?v=1.0.0', 'js/speltel.js?v=1.0.0',
  'games/mayday/', 'games/mayday/mayday.css?v=1.0.11', 'js/maydaystart.js?v=1.0.17', 'js/mayday.js?v=1.0.26', 'js/maydayreis.js?v=1.0.1', 'js/maydayplattegrond.js?v=1.0.9', 'js/maydayregels.js?v=1.0.4', 'js/maydayvlucht.js?v=1.0.5',
  'js/maydayteken.js?v=1.0.15', 'js/maydaycabine.js?v=1.0.12', 'js/maydaymaat.js?v=1.0.5', 'js/maydayprent.js?v=1.0.5', 'js/maydayinkt.js?v=1.0.0', 'js/maydaytoestel.js?v=1.0.7', 'js/maydaywereld.js?v=1.0.6', 'assets/fonts/londrina-solid.woff2',
  'assets/fonts/overpass.woff2', 'js/maydaytekst.js?v=1.0.21', 'js/maydayklus.js?v=1.0.22', 'js/maydayklank.js?v=1.0.21', 'js/maydaymuziek.js?v=1.0.18', 'js/maydayspeel.js?v=1.0.24', 'games/tag/', 'games/tag/tag.css?v=1.0.5',
  'games/tag/pop1.svg?v=1', 'games/tag/pop2.svg?v=1', 'games/tag/pop3.svg?v=1', 'js/tag.js?v=1.0.42', 'js/tagnet.js?v=1.0.38', 'js/tagspeel.js?v=1.0.40', 'js/tagspel.js?v=1.0.3', 'js/tagbaan.js?v=1.0.3',
  'js/tagbot.js?v=1.0.3', 'js/tagachter.js?v=1.0.31', 'js/tagteken.js?v=1.0.38', 'js/tagpop.js?v=1.0.37', 'js/tagklank.js?v=1.0.38', 'feed/', 'feed/feed.css?v=1.0.1', 'js/feedgast.js?v=1.0.27',
  'games/quiz/', 'games/quiz/quiz.css?v=1.0.12', 'js/quiz.js?v=1.0.56', 'js/quizui.js?v=1.0.53', 'js/quiznet.js?v=1.0.54', 'js/quizmaak.js?v=1.0.55', 'js/quizfoto.js?v=1.0.25', 'js/quizspel.js?v=1.0.56',
  'js/quizpop.js?v=1.0.54', 'js/quizsamen.js?v=1.0.52', 'js/quizsnel.js?v=1.0.53', 'js/quizklank.js?v=1.0.52', 'js/quizvolume.js?v=1.0.45', 'js/quizgeluid.js?v=1.0.53', 'js/quizqr.js?v=1.0.0', 'js/aitek.js?v=1.0.0',
];

/* Kaartplaatjes van OpenStreetMap die je al bekeek: bewaren op dit apparaat (de nieuwste 800, ongeveer 15 MB). Is er een ouder dan de dienst zelf aangeeft, dan zie je hem meteen en komt er op de achtergrond een nieuwe.
   Alleen wat je echt bekijkt, nooit vooraf ophalen. De luchtfoto's van Esri bewaren we hier niet: dat staan ze niet toe. */
const KAART = 'infinitum-kaart', KAART_MAX = 800; let kaartN = 0;
async function kaartNieuw(c, req) {
  const res = await fetch(req);
  if (res.ok && res.type === 'cors') {
    const cc = res.headers.get('cache-control') || '', m = /max-age=(\d+)/.exec(cc);
    if (!/no-store/.test(cc)) res.clone().blob().then(async (b) => {
      await c.delete(req.url); await c.put(req.url, new Response(b, { headers: { 'content-type': res.headers.get('content-type') || 'image/png', 'access-control-allow-origin': '*', 'x-tot': String(Date.now() + (m ? Math.min(+m[1], 2592000) : 604800) * 1000) } }));
      if (++kaartN % 40 === 1) { const ks = await c.keys(); await Promise.all(ks.slice(0, Math.max(0, ks.length - KAART_MAX)).map((k) => c.delete(k))); }
    }).catch(() => {});
  }
  return res;
}
async function kaartTegel(e) {
  let c = null, hit = null; try { c = await caches.open(KAART); hit = await c.match(e.request.url); } catch {}
  if (!c) return fetch(e.request);
  if (!hit) return kaartNieuw(c, e.request);
  if (+hit.headers.get('x-tot') < Date.now()) e.waitUntil(kaartNieuw(c, e.request).catch(() => {}));
  return hit;
}

/* ---------- sneller starten ----------
   Een js- of css-bestand met een versienummer verandert nooit: verandert het, dan krijgt het een ander nummer. Zo'n bestand komt dus meteen van dit apparaat.
   Uitzondering is db.js, dat altijd hetzelfde nummer houdt. De pagina zelf komt altijd vers van de server, dus updates komen direct binnen.
   Vlak na een update kan GitHub nog even een oud bestand onder het nieuwe nummer geven. Daarom kijken we alles wat in de eerste 12 minuten bewaard is later
   één keer na (nakijken). In INFO staat wanneer deze versie is klaargezet en of dat al gebeurd is. */
const INFO = '/__inf-info.json', WACHT = 12 * 60000;
const vast = (url) => url.origin === self.location.origin && /\/(js\/.+\.js|styles\.css|\w+\.css)$/.test(url.pathname) && !/\/js\/db\.js$/.test(url.pathname) && /^\?v=\d+\.\d+\.\d+[a-z0-9]*$/.test(url.search);
const infoLees = async (c) => { const r = await c.match(INFO).catch(() => null); return r ? r.json().catch(() => null) : null; };
const infoZet = (c, d) => c.put(INFO, new Response(JSON.stringify(d)));
async function klaarzetten() {
  const c = await caches.open(VERSION), oud = [];   // oud: wat de vorige versie al had én heeft nagekeken
  for (const k of await caches.keys()) if (k !== VERSION && k.startsWith('infinitum-test-v')) { const o = await caches.open(k), d = await infoLees(o); if (d) oud.push({ o, ok: d.ok, paden: new Set((await o.keys()).map((r) => new URL(r.url).pathname)) }); }
  await infoZet(c, { at: Date.now(), ok: false });
  const haal = async (u) => {
    const url = new URL(u, self.location.href);
    if (vast(url)) for (const x of oud) if (x.ok) { const r = await x.o.match(url.href, { ignoreVary: true }); if (r) { await c.put(url.href, r); return; } }
    const r = await fetch(url.href, { cache: 'no-cache' }); if (r.ok) await c.put(url.href, r);
  };
  await Promise.all([...SHELL, ...LATER.filter((u) => { const p = new URL(u, self.location.href).pathname; return oud.some((x) => x.paden.has(p)); })].map((u) => haal(u).catch(() => {})));
}
let kijkt = false;
async function nakijken() {
  if (kijkt) return; kijkt = true;
  try {
    if (!(await caches.has(VERSION))) return;
    const c = await caches.open(VERSION), d = await infoLees(c);
    if (!d) { await infoZet(c, { at: Date.now(), ok: false }); return; }   // de opslag is tussendoor geleegd: opnieuw beginnen met tellen
    if (d.ok || Date.now() - d.at < WACHT) return;
    const l = (await c.keys()).filter((r) => vast(new URL(r.url))); let mis = 0;
    const een = async () => {
      for (let r; (r = l.pop());) try {
        const n = await fetch(r.url, { cache: 'no-cache' }); if (!n.ok) { if (n.status === 404) await c.delete(r.url); else mis++; continue; }
        const o = await c.match(r.url, { ignoreVary: true }), a = o && o.headers.get('etag'), b = n.headers.get('etag'); if (!a || a !== b) await c.put(r.url, n);
      } catch { mis++; }
    };
    await Promise.all([een(), een(), een(), een()]);
    if (!mis) await infoZet(c, { at: d.at, ok: true });
  } catch { /* volgende keer weer */ } finally { kijkt = false; }
}
async function meteen(req) {
  const c = await caches.open(VERSION).catch(() => null), hit = c && await c.match(req.url, { ignoreVary: true }).catch(() => null); if (hit) return hit;
  const res = await fetch(req, { cache: 'no-cache' }).catch(async (e) => (await caches.match(req)) || Promise.reject(e));
  if (c && res.ok) c.put(req.url, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    klaarzetten().catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k.startsWith('infinitum-test-v')).map((k) => caches.delete(k))))
      .then(() => caches.open(PUSHIN))   // zo weet de app dat deze versie bijhoudt of een push aankwam
      .then(() => self.clients.claim())
  );
});

const CDN = /^https:\/\/(www\.gstatic\.com\/firebasejs|fonts\.(googleapis|gstatic)\.com)\//;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (url.hostname === 'tile.openstreetmap.org' && req.mode === 'cors') { e.respondWith(kaartTegel(e)); return; }
  if (!same && !CDN.test(req.url)) return;          // Firestore/Auth e.d. gaan nooit via de cache

  // eigen bestanden (pagina's, js, css): eerst netwerk, zodat updates direct binnenkomen; offline val je terug op de cache
  if (same && vast(url)) { e.respondWith(meteen(req)); return; }
  if (req.mode === 'navigate') setTimeout(nakijken, 8000);   // pas als de app gestart is; zonder waitUntil, anders moet een update hierop wachten
  if (same) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => { if (res.ok) { const c = res.clone(); caches.open(VERSION).then((ch) => ch.put(req, c)); } return res; })   // v1.0.45: 'no-cache' = altijd bij de server nagaan of er iets nieuws is, dus ook op een telefoon (zonder Ctrl+Shift+R) nooit een oude versie uit de HTTP-cache van de browser
        .catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match(/\/games\/quiz\/?$/.test(url.pathname) ? 'games/quiz/' : /\/games\/tag\/?$/.test(url.pathname) ? 'games/tag/' : /\/games\/mayday\/?$/.test(url.pathname) ? 'games/mayday/' : /\/games\/wobbly\/?$/.test(url.pathname) ? 'games/wobbly/' : /^\/feed\/?$/.test(url.pathname) ? 'feed/' : /\/web(\.html)?$/.test(url.pathname) ? 'web.html' : 'index.html') : undefined)))
    );
    return;
  }
  // externe bibliotheken en lettertypen: uit de cache en op de achtergrond verversen
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(VERSION).then((ch) => ch.put(req, c)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});

/* ---------- pushmeldingen ---------- */
// Staat de app op Engels of Eends, dan heeft js/i18n.js het woordenboek in de cache 'infinitum-taal' gezet. Namen en berichten van mensen vertalen we nooit.
const VAST = {   // teksten die alleen in een pushmelding voorkomen
  'Tik om op te nemen': 'Tap to answer', 'Nieuw bericht': 'New message', 'Nieuw verzoek': 'New request', 'wil vrienden worden': 'wants to be friends', 'heeft een streakr gestuurd': 'sent a streakr', 'Quest behaald': 'Quest completed',
  'Infinitum testpush': 'Infinitum test push', 'Werkt! Zo komen echte meldingen binnen.': 'It works! This is what real notifications look like.', 'Je hebt nog 1 ongelezen bericht open staan.': 'You still have 1 unread message.',
  'vraagt Infinitum Prime aan': 'is requesting Infinitum Prime', 'vraagt Infinitum+ aan': 'is requesting Infinitum+'
};
try { importScripts('js/lang/eends.js?v=1.0.112'); } catch { /* dan blijven meldingen in het Eends gewoon Nederlands */ }
async function vertaal(p) {
  const hit = await caches.open('infinitum-taal').then((c) => c.match('/taal.json')); if (!hit) return;
  const eig = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined), W = await hit.json(), D = W.d || {}, tag = String(p.tag || ''), K = W.l === 'eend' ? self.__INF_KWEK && self.__INF_KWEK.kwek : null; if (W.l === 'eend' && !K) return;
  const vast = (s) => (eig(VAST, s) ? (K ? K(s) : VAST[s]) : s), stuk = (nl, en) => (K ? K(nl) : en);   // stuk: het vaste deel van een zin met een naam erin
  const heel = (s, diep) => {
    const v = eig(VAST, s) || eig(D, s); if (v && !/\{\d\}/.test(v)) return K ? K(s) : v;
    for (const [k, e] of W.p || []) {
      const n = [], m = new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d+)\}/g, (_, i) => { n.push(+i); return '([^]+?)'; }) + '$').exec(s);
      if (m) return (K ? K(k) : e).replace(/\{(\d+)\}/g, (_, i) => { const x = m[n.indexOf(+i) + 1] || ''; return diep ? x : heel(x, 1); });
    }
    return s;
  };
  const t = String(p.title || ''), b = String(p.body || '');
  if (/^infinitum-(dm|channel|server|mention)$/.test(tag)) {   // een bericht: alleen de zin eromheen, of een foto zonder tekst
    p.title = tag === 'infinitum-dm' ? vast(t) : tag === 'infinitum-mention' ? t.replace(' noemde je in ', ' ' + stuk('noemde je in', 'mentioned you in') + ' ') : t;
    p.body = vast(b) !== b ? vast(b) : /^📷 /.test(b) && eig(D, b) ? stuk(b, D[b]) : b;
  } else if (tag === 'infinitum-call') { p.title = t.replace(/ belt je$/, ' ' + stuk('belt je', 'is calling you')); p.body = vast(b); }
  else if (vast(b) !== b) { p.body = vast(b); p.title = vast(t); }   // de titel is hier een naam
  else if (tag === 'infinitum-digest') p.body = b.replace(/^Je hebt nog (\d+) ongelezen berichten open staan\.$/, K ? K('Je hebt nog') + ' $1 ' + K('ongelezen berichten open staan.') : 'You still have $1 unread messages.');
  else { p.title = heel(t); p.body = heel(b); }
}
/* Onthoudt wanneer er voor het laatst een push op dit toestel aankwam. De testpush in Instellingen kijkt hiernaar: komt er niets binnen, dan koppelt de app het toestel opnieuw. */
const PUSHIN = 'infinitum-push';
const pushIn = (p, ok) => caches.open(PUSHIN).then((c) => c.put('/push-in.json', new Response(JSON.stringify({ at: Date.now(), tag: String(p.tag || ''), ok })))).catch(() => {});
// De Cloud Function stuurt "data-only" berichten: { title, body, tag, open } waarna wij de melding zelf tonen.
self.addEventListener('push', (e) => {
  let p = {};
  try { const j = e.data ? e.data.json() : {}; p = j.data || j; } catch { p = { body: e.data ? e.data.text() : '' }; }

  e.waitUntil((async () => {
    // Staat de app open en in beeld? Dan toont de app zelf al een melding; dubbel is irritant.
    // Uitzondering: iOS (Apple) trekt pushrechten in als een push geen zichtbare melding oplevert, dus daar tonen we altijd.
    const sub = await self.registration.pushManager.getSubscription().catch(() => null);
    const apple = /push\.apple\.com/.test((sub && sub.endpoint) || '');
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!apple && !p.force && list.some((c) => c.visibilityState === 'visible' && c.focused)) { await pushIn(p, true); return; }
    await vertaal(p).catch(() => {});
    const title = p.title || 'Infinitum';
    const call = p.tag === 'infinitum-call';   // v0.19: inkomende oproep: blijft staan, met trilling
    try { await self.registration.showNotification(title, {
      body: p.body || '',
      icon: 'assets/icons/icon-192.png',
      badge: 'assets/icons/badge-96.png',
      data: { open: p.open || '' },
      ...(call ? { tag: 'infinitum-call', renotify: true, requireInteraction: true, vibrate: [300, 150, 300, 150, 300] } : {})
    }); } catch (err) { await pushIn(p, false); throw err; }
    await pushIn(p, true);
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const open = (e.notification.data && e.notification.data.open) || '';
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if ('focus' in c) {
        await c.focus();
        c.postMessage({ type: 'open', open });
        return;
      }
    }
    await self.clients.openWindow('web' + (open ? '?open=' + encodeURIComponent(open) : ''));
  })());
});
