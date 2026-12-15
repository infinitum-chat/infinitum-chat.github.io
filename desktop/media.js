/* Infinitum desktop: leest wat er in Spotify of Apple Music speelt (pb61).
   Spotify en Apple Music komen van het systeem zelf. YouTube komt alleen van de Infinitum-extensie in Chrome/Edge (pb67): die stuurt het
   naar een poortje dat alleen op deze computer (127.0.0.1) luistert, zodat de website niet open hoeft te staan. Geen andere spelers of websites.
   - Windows: de mediabediening van het systeem (SMTC). Een klein PowerShell-script vraagt elke 1,5 s de sessies op en kijkt
     alleen naar sessies van Spotify, Apple Music of iTunes. Andere programma's worden niet eens uitgelezen.
   - Mac: AppleScript (osascript) naar de apps Spotify en Muziek, maar alleen als die al draaien. macOS vraagt de eerste keer om toestemming.
   Wat eruit komt: { app, title, artist, playing, pos (ms), dur (ms), ts (tijdstip van meting), art }.
   1.1.19: DJ-apps (Serato DJ Lite/Pro en rekordbox) via dj-now.js: app 'serato' of 'rekordbox', plus next { title, artist } en mixing.
   Draait er iets in een DJ-app, dan gaat dat voor (je bent aan het draaien).
   De site (js/lastfm.js) zet dat in het profiel. Hier wordt niets opgeslagen of verstuurd, behalve de hoes: die zoeken we met titel en
   artiest op bij Apple (iTunes Search), want Spotify en Apple Music geven geen hoesadres door aan het systeem. */
'use strict';
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const EXT_PORT = 47654;        // pb67: poortje voor de extensie, alleen op 127.0.0.1
const EXT_STALE_MS = 45000;    // geen bericht van de extensie in 45 s = de YouTube-status is weg
const YT_URL = /^https:\/\/(?:www|music)\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/;
const YT_ART = /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/mqdefault\.jpg$/;
const POLL_WIN_MS = 1500;
const POLL_MAC_MS = 2000;
const OS_GRACE_MS = 12000;     // 1.1.13: meldt het systeem even niets (Apple Music op Windows doet dat soms midden in een nummer), dan het laatste nummer zolang vasthouden
const SEEK_MS = 2500;          // zoveel afwijking van de verwachte positie = er is gesprongen
const ART_OK = /^https:\/\/is\d-ssl\.mzstatic\.com\/[^\s"'()<>]{1,260}$/;
const WIN_APP = /spotify|applemusic|itunes/i;   // SourceAppUserModelId van Spotify, Apple Music (Windows-app) en iTunes

/* ---------- Windows: PowerShell-script ---------- */
const PS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  'try {',
  '  Add-Type -AssemblyName System.Runtime.WindowsRuntime',
  '  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]',
  '  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]',
  "  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*' })[0]",
  '  function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $null = $t.Wait(3000); if ($t.IsCompleted) { $t.Result } else { $null } }',
  '  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])',
  '  if ($null -eq $mgr) { throw "geen sessiebeheer" }',
  '} catch {',
  '  Write-Output (\'{"err":"init","msg":\' + (ConvertTo-Json -InputObject ([string]$_.Exception.Message) -Compress) + \'}\')',
  '  exit 2',
  '}',
  '$cache = @{}',
  'while ($true) {',
  '  $out = @()',
  '  $list = @()',
  '  try { $list = @($mgr.GetSessions()) } catch { }',
  // 1.1.13: elke sessie apart (een fout bij de ene laat de andere staan); titel en artiest onthouden per sessie, want Apple Music
  // geeft ze soms even niet (leeg of te laat), ook als hij gewoon speelt. De tijdlijn is optioneel.
  '  foreach ($s in $list) {',
  '    try {',
  '      $id = [string]$s.SourceAppUserModelId',
  "      if ($id -notmatch '(?i)spotify|applemusic|itunes') { continue }",
  '      $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])',
  "      $title = ''; $artist = ''; $album = ''",
  '      if ($null -ne $p) { $title = [string]$p.Title; $artist = [string]$p.Artist; $album = [string]$p.AlbumTitle }',   // 1.1.26: album (voor de hoes)
  '      if ($title) { $cache[$id] = @($title, $artist, $album) } elseif ($cache.ContainsKey($id)) { $title = $cache[$id][0]; $artist = $cache[$id][1]; $album = $cache[$id][2] }',
  '      if (-not $title) { continue }',
  // 1.1.23: de afspeelstatus apart: lukt die even niet (Apple Music), dan gaat de sessie toch mee (status leeg) i.p.v. helemaal weg
  "      $st = ''; try { $st = [string]$s.GetPlaybackInfo().PlaybackStatus } catch { }",
  '      $pos = 0; $dur = 0; $age = 0; $tl = $null',
  '      try { $tl = $s.GetTimelineProperties(); $pos = [int64]$tl.Position.TotalMilliseconds; $dur = [int64]($tl.EndTime - $tl.StartTime).TotalMilliseconds } catch { }',
  '      if ($null -ne $tl) { try { $age = [int64]([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalMilliseconds } catch { } }',
  '      $out += [pscustomobject]@{ app = $id; title = $title; artist = $artist; album = $album; status = $st; pos = $pos; dur = $dur; age = $age }',
  '    } catch { }',
  '  }',
  "  Write-Output ('{\"sessions\":' + (ConvertTo-Json -InputObject @($out) -Compress) + '}')",
  '  Start-Sleep -Milliseconds 1500',
  '}',
  ''
].join('\r\n');

/* ---------- Mac: AppleScript per app (alleen aanroepen als de app draait, anders vraagt macOS "Waar is Spotify?") ---------- */
const MAC_APPS = [
  { name: 'Spotify', app: 'spotify', script: [
    'tell application "Spotify"', 'try',
    'set xPlayState to (player state as text)', 'if xPlayState is "stopped" then return ""',
    'return xPlayState & tab & (name of current track) & tab & (artist of current track) & tab & ((round ((player position) * 1000)) as text) & tab & ((duration of current track) as text)',
    'on error xErrMsg number xErrNum', 'return "ERR" & tab & (xErrNum as text)', 'end try', 'end tell'] },
  { name: 'Music', app: 'apple-music', script: [
    'tell application "Music"', 'try',
    'set xPlayState to (player state as text)', 'if xPlayState is "stopped" then return ""',
    'return xPlayState & tab & (name of current track) & tab & (artist of current track) & tab & ((round ((player position) * 1000)) as text) & tab & ((round ((duration of current track) * 1000)) as text)',
    'on error xErrMsg number xErrNum', 'return "ERR" & tab & (xErrNum as text)', 'end try', 'end tell'] }
];

/* ---------- zuivere onderdelen (getest in tests/run-tests-desktop-media61.mjs) ---------- */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const isAd = (title) => /^advertisement$/i.test(String(title || '').trim());

function appKind(id) {
  const s = String(id || '').toLowerCase();
  return s.includes('spotify') ? 'spotify' : 'apple-music';
}

// Windows: antwoord van het script (een JSON-regel) -> lijst met kandidaten.
// 1.1.23: `mem` (per app wat we de vorige keer zagen) en `now` maken het robuust voor Apple Music op Windows:
//  - die meldt tijdens het spelen soms geen "Playing" maar "Changing", "Opened", "Stopped" of niets. Is het hetzelfde nummer en loopt
//    de positie door (of speelde hij net nog), dan speelt hij gewoon (anders verdween je muziek na een paar seconden tot je op pauze drukte);
//  - die werkt de positie wel bij, maar niet de tijd van die positie (LastUpdatedTime). Dan telden we de tijd dubbel en liep het nummer
//    veel te snel. Loopt de positie zelf al mee, dan tellen we niets meer op.
const LIVE_TOL_MS = 1200;      // zoveel mag de eigen positie afwijken van de verstreken tijd om als "loopt mee" te tellen
const KEEP_MS = 20000;         // zo lang na de laatste keer "Playing"/bewegende positie geldt een onduidelijke status nog als spelen
function parseWinLine(line, mem, now) {
  const t = typeof now === 'number' ? now : Date.now();
  let j; try { j = JSON.parse(line); } catch { return { error: null, list: null }; }
  if (!j || typeof j !== 'object') return { error: null, list: null };
  if (j.err) return { error: { code: j.err, msg: clean(j.msg, 200) }, list: null };
  const arr = Array.isArray(j.sessions) ? j.sessions : (j.sessions && typeof j.sessions === 'object' ? [j.sessions] : []);
  const list = [];
  for (const s of arr) {
    if (!s || !WIN_APP.test(String(s.app || ''))) continue;
    const status = String(s.status || '');
    let playing = status === 'Playing', paused = status === 'Paused';
    const title = clean(s.title, 120), kind = appKind(s.app);
    let artist = clean(s.artist, 120), album = clean(s.album, 120);
    // 1.1.13: Apple Music op Windows geeft "Artiest \u2014 Album" door als artiest. Alleen de artiest houden (1.1.26: en het album onthouden).
    if (kind === 'apple-music' && artist.includes(' \u2014 ')) { const parts = artist.split(' \u2014 '); artist = parts[0].trim() || artist; if (!album) album = parts.slice(1).join(' \u2014 ').trim(); }
    if (!title || !artist || isAd(title)) continue;
    const dur = Math.max(0, Math.floor(Number(s.dur) || 0));
    const raw = Math.max(0, Math.floor(Number(s.pos) || 0));
    let pos = raw;
    const key = String(s.app), prev = mem ? mem.get(key) : null;
    const same = !!prev && prev.title === title && prev.artist === artist;
    const step = same ? raw - prev.raw : 0, dt = same ? t - prev.t : 0;
    const moving = same && step > 300 && dt > 0;                                  // de positie zelf loopt door
    const live = moving && Math.abs(step - dt) < LIVE_TOL_MS;                     // ... en precies zo snel als de tijd: hij loopt mee
    if (!playing && !paused) {
      // onduidelijke status: hetzelfde nummer dat net nog speelde (of waarvan de positie doorloopt) speelt nog
      if (same && (moving || (prev.playing && t - prev.playAt < KEEP_MS))) playing = true;
      else if (same && prev.paused) paused = true;
      else continue;
    }
    if (mem) mem.set(key, { title, artist, raw, t, playing, paused, playAt: playing && (status === 'Playing' || moving) ? t : (same ? prev.playAt : 0) });
    const age = Number(s.age);
    // de positie is een momentopname van LastUpdatedTime: bij spelen tellen we de tijd sindsdien erbij,
    // behalve als de positie zelf al meeloopt (Apple Music) of de tijd onzin is (ouder dan het hele nummer)
    if (playing && !live && Number.isFinite(age) && age > 0 && age < 6 * 3600000 && !(dur > 0 && age > dur)) pos += age;
    if (dur > 0) pos = clamp(pos, 0, dur);
    list.push({ app: kind, title, artist, playing, pos: Math.floor(pos), dur, album });
  }
  return { error: null, list };
}

// Mac: uitvoer van een script (tabs) -> kandidaat of null
function parseMacOut(text, app) {
  const f = String(text || '').replace(/[\r\n]+$/, '').split('\t');
  if (f.length < 5) return null;
  const st = f[0].trim().toLowerCase();
  const playing = st === 'playing' || st === 'fast forwarding' || st === 'rewinding', paused = st === 'paused';
  if (!playing && !paused) return null;
  const title = clean(f[1], 120), artist = clean(f[2], 120);
  if (!title || !artist || isAd(title)) return null;
  const dur = Math.max(0, Math.floor(Number(f[4]) || 0));
  let pos = Math.max(0, Math.floor(Number(f[3]) || 0));
  if (dur > 0) pos = clamp(pos, 0, dur);
  return { app, title, artist, playing, pos, dur };
}

// meerdere spelers tegelijk: wie speelt wint (eerste in de lijst), anders de eerste die op pauze staat
function pickBest(list) {
  if (!Array.isArray(list) || !list.length) return null;
  return list.find((x) => x.playing) || list[0];
}

// pb67: wat de extensie meldt, streng gecontroleerd. Alleen YouTube, alleen een echt kijkadres en een echte hoes.
function parseExt(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const app = b.app === 'youtube-music' ? 'youtube-music' : b.app === 'youtube' ? 'youtube' : null;
  if (!app) return null;
  const title = clean(b.title, 120), artist = clean(b.artist, 120);
  if (!title || !artist || isAd(title)) return null;
  if (typeof b.url !== 'string' || !YT_URL.test(b.url)) return null;
  const dur = clamp(Math.floor(Number(b.dur) || 0), 0, 86400000);
  let pos = Math.max(0, Math.floor(Number(b.pos) || 0)); if (dur > 0) pos = clamp(pos, 0, dur);
  const m = { app, title, artist, playing: b.playing !== false, pos, dur, url: b.url };
  if (typeof b.art === 'string' && YT_ART.test(b.art)) m.art = b.art;
  return m;
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// 1.1.26: zonder toevoegingen als "(feat. X)", "[Remastered 2011]", "- Single", "- Radio Edit" (Apple Music en iTunes schrijven die soms anders)
const bare = (s) => norm(String(s || '').replace(/\s*[([][^)\]]*[)\]]/g, ' ').replace(/\s+-\s+(single|ep|radio edit|remaster(ed)?( \d{4})?|\d{4} remaster(ed)?).*$/i, ''));
const artistsOf = (s) => String(s || '').split(/,|;|&| feat\.? | ft\.? | x | and | en | with /i).map(norm).filter(Boolean);
const near = (x, y, min) => !!x && !!y && (x === y || ((x.includes(y) || y.includes(x)) && Math.min(x.length, y.length) >= min));
function artistOk(want, got) {
  const w = artistsOf(want), g = artistsOf(got), gAll = norm(got);
  return w.some((a) => g.some((b) => near(a, b, 3)) || near(a, gAll, 3));
}
const big = (u) => String(u || '').replace(/\/100x100bb\./, '/300x300bb.');
// hoes zoeken via iTunes Search; alleen een resultaat dat echt op titel en artiest lijkt
function pickArt(results, title, artist) {
  const t = norm(title), tb = bare(title);
  if (!t || !artistsOf(artist).length || !Array.isArray(results)) return '';
  for (const r of results) {
    if (!r || typeof r.artworkUrl100 !== 'string') continue;
    const rt = norm(r.trackName), rb = bare(r.trackName);
    const tOk = near(rt, t, 4) || (tb && rb && near(rb, tb, 3));
    if (!tOk || !artistOk(artist, r.artistName)) continue;
    const u = big(r.artworkUrl100);
    if (ART_OK.test(u)) return u;
  }
  return '';
}
// 1.1.26: zelfde album = zelfde hoes
function pickAlbumArt(results, album, artist) {
  const al = bare(album) || norm(album);
  if (!al || !Array.isArray(results)) return '';
  for (const r of results) {
    if (!r || typeof r.artworkUrl100 !== 'string') continue;
    const rb = bare(r.collectionName) || norm(r.collectionName);
    if (!near(rb, al, 3) || !artistOk(artist, r.artistName)) continue;
    const u = big(r.artworkUrl100);
    if (ART_OK.test(u)) return u;
  }
  return '';
}
/* 1.1.26: het nummer werd soms niet gevonden (alleen de eerste 8 treffers, alleen de Amerikaanse winkel, "(feat. ...)" anders geschreven),
   en een mislukte poging (geen internet) werd onthouden: dan kwam er voor dat nummer nooit meer een hoes. Nu een paar pogingen na elkaar:
   artiest + titel, ook in de winkel van je eigen land, dan het album, dan alleen de titel. Geeft '' als er echt niets is en null bij een fout
   (dan wordt het later opnieuw geprobeerd). */
async function lookupArt(title, artist, fetchImpl, album, country) {
  const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!f) return null;
  const cc = /^[A-Za-z]{2}$/.test(country || '') && String(country).toUpperCase() !== 'US' ? '&country=' + String(country).toUpperCase() : '';
  const get = async (q) => {
    const r = await f('https://itunes.apple.com/search?media=music&' + q, { signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined });
    if (!r || !r.ok) throw new Error('http ' + (r && r.status));
    const j = await r.json();
    return (j && j.results) || [];
  };
  const tries = [
    ['entity=song&limit=25&term=' + encodeURIComponent(artist + ' ' + title), (l) => pickArt(l, title, artist)],
    cc ? ['entity=song&limit=25' + cc + '&term=' + encodeURIComponent(artist + ' ' + title), (l) => pickArt(l, title, artist)] : null,
    album ? ['entity=album&limit=15&term=' + encodeURIComponent(artist + ' ' + album), (l) => pickAlbumArt(l, album, artist)] : null,
    album && cc ? ['entity=album&limit=15' + cc + '&term=' + encodeURIComponent(artist + ' ' + album), (l) => pickAlbumArt(l, album, artist)] : null,
    ['entity=song&limit=25' + cc + '&term=' + encodeURIComponent(String(title).replace(/\s*[([][^)\]]*[)\]]/g, ' ').trim() || title), (l) => pickArt(l, title, artist)],
  ].filter(Boolean);
  let failed = false;
  for (const [q, pick] of tries) {
    try { const u = pick(await get(q)); if (u) return u; } catch { failed = true; }
  }
  return failed ? null : '';
}

// Alleen doorgeven bij een echte verandering (ander nummer, spelen/pauze, gesprongen in het nummer, ander nummer-lengte).
// Zo gaat er niet elke seconde een bericht naar de site.
function createEmitter(send, opts) {
  const o = opts || {}, now = o.now || Date.now, art = o.lookupArt || ((t, a, al) => lookupArt(t, a, null, al, o.country)), log = o.log || (() => {});
  let last = null, inited = false; const cache = new Map();
  const keyOf = (s) => s.app + '|' + s.title + '|' + s.artist + '|' + (s.url || '') + (s.next ? '|' + s.next.title + '|' + s.next.artist + '|' + (s.mixing ? 1 : 0) : '');
  function feed(s) {
    if (!s) { if (last || !inited) { last = null; inited = true; send({ type: 'state', media: null }); } return; }
    inited = true;
    const key = keyOf(s), t = now();
    const expected = last && last.key === key ? (last.playing ? last.pos + (t - last.ts) : last.pos) : 0;
    const changed = !last || last.key !== key || last.playing !== s.playing || last.dur !== s.dur || Math.abs(s.pos - expected) > SEEK_MS;
    if (!changed) return;
    const noArt = s.app === 'youtube' || s.app === 'youtube-music';   // YouTube heeft zijn eigen hoes
    const cached = noArt ? '' : cache.get(s.title + '|' + s.artist);
    last = { key, playing: s.playing, pos: s.pos, ts: t, dur: s.dur };
    const m = { app: s.app, title: s.title, artist: s.artist, playing: s.playing, pos: s.pos, dur: s.dur, ts: t, art: cached || s.art || '' };
    if (s.url) m.url = s.url;
    if (s.next) { m.next = { title: s.next.title, artist: s.next.artist }; m.mixing = !!s.mixing; }   // 1.1.19: DJ-app
    send({ type: 'state', media: m });
    if (cached === undefined && !noArt) {
      const ck = s.title + '|' + s.artist;
      cache.set(ck, '');
      const look = (tries) => Promise.resolve(art(s.title, s.artist, s.album || '')).then((u) => {
        if (cache.size > 200) cache.clear();
        if (u == null) {   // 1.1.26: een fout (geen internet, Apple even niet bereikbaar) niet onthouden: zo nodig over 30 s opnieuw
          log('hoes: zoeken mislukt (' + s.artist + ' - ' + s.title + ')' + (tries < 3 ? ', over 30 s opnieuw' : ''));
          if (tries < 3) setTimeout(() => { if (last && last.key === key) look(tries + 1); else cache.delete(ck); }, o.retryMs || 30000);
          else cache.delete(ck);
          return;
        }
        cache.set(ck, u || '');
        if (!u) log('hoes: niet gevonden bij Apple voor ' + s.artist + ' - ' + s.title + (s.album ? ' (' + s.album + ')' : ''));
        if (u && last && last.key === key) send({ type: 'state', media: Object.assign({}, m, { playing: last.playing, pos: last.pos, ts: last.ts, art: u }) });
      }).catch(() => { cache.delete(ck); });
      look(1);
    }
  }
  return { feed, reset: () => { last = null; inited = false; }, peek: () => last };
}

/* ---------- de bewaker ---------- */
function create(opts) {
  const platform = opts.platform, dir = opts.dir, send = opts.send || (() => {});
  const execF = opts.execFile || execFile, spawnF = opts.spawn || spawn;
  const supported = platform === 'win32' || platform === 'darwin';
  let on = false, child = null, timer = null, restarts = 0, errSent = '';
  const em = createEmitter((m) => send(m), { lookupArt: opts.lookupArt, country: opts.country, log: (l) => log(l) });
  // pb67: twee bronnen: het systeem (Spotify/Apple Music) en de extensie (YouTube). Spelend gaat voor pauze; bij gelijk gaat het systeem voor.
  let osBest = null, ext = null, extTimer = null, srv = null, djBest = null;
  const nowF = opts.now || Date.now;
  // 1.1.19: DJ-apps (Serato, rekordbox). opts.dj = vervanging voor tests; false = uit
  const dj = opts.dj === false ? null : (opts.dj || require('./dj-now.js').create({ platform, onChange: (s) => { djBest = s; refresh(); } }));
  function refresh() {
    const list = [];
    if (djBest) list.push(djBest);
    if (osBest) list.push(osBest);
    if (ext && nowF() - ext.at < EXT_STALE_MS) list.push(ext.m);
    em.feed(pickBest(list));
  }
  let osGrace = null;
  const feedOs = (s) => {
    if (s) { clearTimeout(osGrace); osGrace = null; osBest = s; refresh(); return; }
    if (!osBest) { refresh(); return; }   // er speelde al niets: gewoon doorgeven (de site wacht op een eerste bericht)
    if (osGrace) return;                  // we wachten al
    osGrace = setTimeout(() => { osGrace = null; osBest = null; refresh(); }, OS_GRACE_MS);
  };
  function ingest(body) {   // wat de extensie meldt (of null = niets meer)
    if (body === null) { ext = null; refresh(); return true; }
    const m = parseExt(body); if (!m) return false;
    ext = { m, at: nowF() }; refresh(); return true;
  }
  function startBridge() {
    if (srv || opts.noServer) return;
    const http = opts.http || require('http');
    srv = http.createServer((req, res) => {
      const bad = (c) => { res.statusCode = c; res.end(); };
      const origin = req.headers.origin;
      if (origin && !/^(chrome|moz)-extension:\/\//.test(origin)) return bad(403);   // een gewone website mag dit nooit
      if (req.method !== 'POST' || req.url !== '/media' || req.headers['x-infinitum-ext'] !== '1') return bad(404);
      let n = 0, buf = '';
      req.setEncoding('utf8');
      req.on('data', (d) => { n += d.length; if (n > 4096) { bad(413); req.destroy(); } else buf += d; });
      req.on('end', () => {
        if (res.writableEnded) return;
        let j; try { j = JSON.parse(buf); } catch { return bad(400); }
        if (j && j.media === null) { ingest(null); return bad(204); }
        return bad(ingest(j && j.media) ? 204 : 400);
      });
    });
    srv.on('error', () => { srv = null; });   // poort bezet: dan werkt alleen de koppeling via de website
    srv.listen(EXT_PORT, '127.0.0.1');
    extTimer = setInterval(() => { if (ext && nowF() - ext.at >= EXT_STALE_MS) { ext = null; refresh(); } }, 5000);
  }
  function stopBridge() { if (srv) { try { srv.close(); } catch { /* al dicht */ } srv = null; } clearInterval(extTimer); extTimer = null; ext = null; }
  const fail = (code, reason) => { if (errSent === code) return; errSent = code; send({ type: 'error', code, reason }); };
  const good = () => { errSent = ''; restarts = 0; };

  function startWin() {
    let file;
    try { file = path.join(dir, 'infinitum-media.ps1'); fs.writeFileSync(file, '\ufeff' + PS_SCRIPT, 'utf8'); }
    catch (e) { fail('init', 'Kon het uitleesscript niet klaarzetten.'); return; }
    const exe = (process.env.SystemRoot ? path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : 'powershell.exe');
    let p;
    try { p = spawnF(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', file], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); }
    catch (e) { fail('init', 'PowerShell kon niet gestart worden.'); return; }
    child = p; let buf = '', gotAny = false; const mem = new Map(); let lastSig = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        const r = parseWinLine(line, mem, nowF());
        // 1.1.23: wat Windows meldt (alleen bij een verandering) in media-log.txt, zodat we kunnen zien wat Apple Music/Spotify doorgeven
        if (r.list) { let raw = []; try { raw = [].concat(JSON.parse(line).sessions || []).map((x) => (x && String(x.app).replace(/^.*[\\!]/, '').slice(0, 40) + ':' + (x.status || '-') + ':' + (x.title ? 't' : '-'))); } catch { /* */ }
          const sig = raw.join(' ') + ' => ' + r.list.map((x) => x.app + (x.playing ? ' speelt' : ' pauze')).join(', ');
          if (sig !== lastSig) { lastSig = sig; log('win ' + sig); } }
        if (r.error) { fail('init', 'Windows gaf geen toegang tot de mediabediening (' + r.error.msg + ').'); continue; }
        if (!r.list) continue;
        gotAny = true; good();
        feedOs(pickBest(r.list));
      }
    });
    const gone = () => {
      if (child !== p) return;
      child = null;
      if (!on) return;
      feedOs(null);
      if (!gotAny && ++restarts >= 3) { fail('init', 'Het uitlezen van Spotify en Apple Music start niet op deze pc.'); return; }
      timer = setTimeout(() => { timer = null; if (on && !child) startWin(); }, restarts ? 5000 : 2000);
    };
    p.on('exit', gone); p.on('error', () => { fail('init', 'PowerShell kon niet gestart worden.'); gone(); });
  }

  // logbestand (Mac, en vanaf 1.1.23 ook Windows): <gebruikersmap van de app>/media-log.txt, blijft klein
  const logFile = path.join(dir, 'media-log.txt'); let logN = 0;
  function log(line) {
    try {
      if (logN++ % 200 === 0) { try { if (fs.statSync(logFile).size > 60000) fs.writeFileSync(logFile, ''); } catch { /* nog geen bestand */ } }
      fs.appendFileSync(logFile, new Date().toISOString() + ' ' + line + '\n');
    } catch { /* geen log is geen ramp */ }
  }
  let macBusy = false;
  function pgrep(name) { return new Promise((res) => execF('/usr/bin/pgrep', ['-x', name], { timeout: 3000 }, (err) => res(!err))); }
  function runScript(lines) {
    return new Promise((res) => {
      const args = []; for (const l of lines) args.push('-e', l);
      execF('/usr/bin/osascript', args, { timeout: 6000 }, (err, out, errOut) => res({ err, out: String(out || ''), errOut: String(errOut || '') }));
    });
  }
  async function macTick() {
    if (macBusy || !on) return;
    macBusy = true;
    try {
      const found = [];
      for (const a of MAC_APPS) {
        if (!on) return;
        if (!(await pgrep(a.name))) continue;
        const r = await runScript(a.script);
        log(a.name + ' | err=' + (r.err ? (r.err.code || r.err.message) : '-') + ' | stderr=' + r.errOut.trim().slice(0, 200) + ' | out=' + r.out.trim().slice(0, 200));
        const DENIED = 'macOS heeft geen toestemming gegeven. Zet Infinitum aan bij Systeeminstellingen > Privacy en beveiliging > Automatisering (bij ' + a.name + ').';
        const blob = r.errOut + ' ' + (r.err ? r.err.message || '' : '') + ' ' + r.out;
        if (/-1743|not authori[sz]ed|niet bevoegd/i.test(blob)) { fail('denied', DENIED); continue; }
        if (/-1744|would require user consent/i.test(blob)) { fail('consent', 'macOS wil eerst toestemming vragen maar kon de vraag niet laten zien (fout -1744, bij ' + a.name + '). Sluit Infinitum af, zet Infinitum aan bij Systeeminstellingen > Privacy en beveiliging > Automatisering, of draai in Terminal: tccutil reset AppleEvents nl.infinitum.desktop en start Infinitum opnieuw.'); continue; }
        if (r.err) {
          if (r.err.killed || r.err.signal) { fail('timeout', 'macOS gaf geen antwoord van ' + a.name + ' (wacht mogelijk op een toestemmingsvenster dat niet zichtbaar is).'); continue; }
          fail('osa', 'Uitlezen van ' + a.name + ' mislukt: ' + (r.errOut.trim().slice(0, 160) || String(r.err.message || r.err.code).slice(0, 160)));
          continue;
        }
        const errM = /^ERR\t(-?\d+)/.exec(r.out);
        if (errM) {
          // -1728 / -1700 / -600: er is op dit moment geen nummer geladen of de app sluit net af: geen echte fout
          if (['-1728', '-1700', '-600', '-609'].indexOf(errM[1]) < 0) fail('osa', 'Uitlezen van ' + a.name + ' gaf fout ' + errM[1] + '.');
          continue;
        }
        good();
        const m = parseMacOut(r.out, a.app);
        if (m) found.push(m);
      }
      if (on) feedOs(pickBest(found));
    } finally { macBusy = false; }
  }

  return {
    supported, ingest,
    djProbe: () => (dj ? dj.probe() : Promise.resolve({ ok: false })),
    djFeed: (s) => { djBest = s; refresh(); },   // voor tests
    start() {
      if (!supported) { fail('unsupported', 'Dit besturingssysteem wordt niet ondersteund (alleen Windows en Mac).'); return; }
      em.reset(); errSent = ''; startBridge();
      if (dj) dj.start();
      if (on) { if (platform === 'darwin') macTick(); return; }   // al actief (pagina is vernieuwd): meteen opnieuw doorgeven
      on = true; restarts = 0;
      if (platform === 'win32') startWin();
      else { macTick(); timer = setInterval(macTick, POLL_MAC_MS); }
    },
    stop() {
      on = false; stopBridge(); osBest = null; djBest = null; if (dj) dj.stop(); clearTimeout(osGrace); osGrace = null; clearTimeout(timer); clearInterval(timer); timer = null;
      if (child) { try { child.kill(); } catch { /* al weg */ } child = null; }
      em.reset();
    }
  };
}

module.exports = { create, createEmitter, parseExt, EXT_PORT, parseWinLine, parseMacOut, pickBest, pickArt, pickAlbumArt, lookupArt, PS_SCRIPT, MAC_APPS, POLL_WIN_MS, SEEK_MS, OS_GRACE_MS };
