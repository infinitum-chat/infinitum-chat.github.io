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
  "  try { $null = [Windows.Media.MediaPlaybackAutoRepeatMode, Windows.Media, ContentType = WindowsRuntime] } catch { }",
  '} catch {',
  '  Write-Output (\'{"err":"init","msg":\' + (ConvertTo-Json -InputObject ([string]$_.Exception.Message) -Compress) + \'}\')',
  '  exit 2',
  '}',
  '$cache = @{}',
  // 1.1.27: bediening vanuit Infinitum. De app stuurt per regel een opdracht (JSON) via stdin; we lezen die zonder te wachten (ReadLineAsync).
  '$sr = New-Object System.IO.StreamReader([Console]::OpenStandardInput())',
  '$rd = $sr.ReadLineAsync()',
  'function Run-Cmd($line) {',
  '  $c = $line | ConvertFrom-Json',
  '  $s = @($mgr.GetSessions()) | Where-Object { [string]$_.SourceAppUserModelId -eq [string]$c.id } | Select-Object -First 1',
  '  if ($null -eq $s) { return }',
  '  $ok = $false',
  '  switch ([string]$c.op) {',
  "    'play' { $ok = Await ($s.TryPlayAsync()) ([bool]) }",
  "    'pause' { $ok = Await ($s.TryPauseAsync()) ([bool]) }",
  "    'toggle' { $ok = Await ($s.TryTogglePlayPauseAsync()) ([bool]) }",
  "    'next' { $ok = Await ($s.TrySkipNextAsync()) ([bool]) }",
  "    'prev' { $ok = Await ($s.TrySkipPreviousAsync()) ([bool]) }",
  "    'seek' { $ok = Await ($s.TryChangePlaybackPositionAsync([int64]$c.v * 10000)) ([bool]) }",
  "    'shuffle' { $ok = Await ($s.TryChangeShuffleActiveAsync([bool]$c.v)) ([bool]) }",
  "    'repeat' { $m = [Windows.Media.MediaPlaybackAutoRepeatMode]::None; if ([string]$c.v -eq 'track') { $m = [Windows.Media.MediaPlaybackAutoRepeatMode]::Track } elseif ([string]$c.v -eq 'list') { $m = [Windows.Media.MediaPlaybackAutoRepeatMode]::List }; $ok = Await ($s.TryChangeAutoRepeatModeAsync($m)) ([bool]) }",
  '  }',
  "  Write-Output ('{\"ack\":' + (ConvertTo-Json -InputObject ([string]$c.n) -Compress) + ',\"ok\":' + ([string][bool]$ok).ToLower() + '}')",
  '}',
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
  "      $st = ''; $shuf = $null; $rep = ''; $can = ''",
  '      try { $pi = $s.GetPlaybackInfo(); $st = [string]$pi.PlaybackStatus',
  // 1.1.27: shuffle, herhalen en welke knoppen de app toestaat (volgende, vorige, spoelen, shuffle, herhalen)
  '        try { if ($null -ne $pi.IsShuffleActive) { $shuf = [bool]$pi.IsShuffleActive } } catch { }',
  '        try { if ($null -ne $pi.AutoRepeatMode) { $rep = [string]$pi.AutoRepeatMode } } catch { }',
  '        try { $k = $pi.Controls; $can = \'\' + [int]$k.IsNextEnabled + [int]$k.IsPreviousEnabled + [int]$k.IsPlaybackPositionEnabled + [int]$k.IsShuffleEnabled + [int]$k.IsRepeatEnabled } catch { }',
  '      } catch { }',
  '      $pos = 0; $dur = 0; $age = 0; $tl = $null',
  '      try { $tl = $s.GetTimelineProperties(); $pos = [int64]$tl.Position.TotalMilliseconds; $dur = [int64]($tl.EndTime - $tl.StartTime).TotalMilliseconds } catch { }',
  '      if ($null -ne $tl) { try { $age = [int64]([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalMilliseconds } catch { } }',
  '      $out += [pscustomobject]@{ app = $id; title = $title; artist = $artist; album = $album; status = $st; pos = $pos; dur = $dur; age = $age; shuf = $shuf; rep = $rep; can = $can }',
  '    } catch { }',
  '  }',
  "  Write-Output ('{\"sessions\":' + (ConvertTo-Json -InputObject @($out) -Compress) + '}')",
  // 1.1.27: in stapjes van 100 ms wachten, zodat een opdracht meteen wordt uitgevoerd (en daarna meteen de nieuwe stand)
  '  for ($w = 0; $w -lt 15; $w++) {',
  '    if ($rd.IsCompleted) {',
  '      $line = $null; try { $line = $rd.Result } catch { }',
  '      if ($null -eq $line) { exit 0 }',
  '      try { Run-Cmd $line } catch { }',
  '      $rd = $sr.ReadLineAsync()',
  '      Start-Sleep -Milliseconds 250',
  '      break',
  '    }',
  '    Start-Sleep -Milliseconds 100',
  '  }',
  '}',
  ''
].join('\r\n');

/* ---------- Mac: AppleScript per app (alleen aanroepen als de app draait, anders vraagt macOS "Waar is Spotify?") ---------- */
const MAC_APPS = [
  { name: 'Spotify', app: 'spotify', script: [
    'tell application "Spotify"', 'try',
    'set xPlayState to (player state as text)', 'if xPlayState is "stopped" then return ""',
    'return xPlayState & tab & (name of current track) & tab & (artist of current track) & tab & ((round ((player position) * 1000)) as text) & tab & ((duration of current track) as text) & tab & (shuffling as text) & tab & (repeating as text) & tab & (sound volume as text)',
    'on error xErrMsg number xErrNum', 'return "ERR" & tab & (xErrNum as text)', 'end try', 'end tell'] },
  { name: 'Music', app: 'apple-music', script: [
    'tell application "Music"', 'try',
    'set xPlayState to (player state as text)', 'if xPlayState is "stopped" then return ""',
    'return xPlayState & tab & (name of current track) & tab & (artist of current track) & tab & ((round ((player position) * 1000)) as text) & tab & ((round ((duration of current track) * 1000)) as text) & tab & (shuffle enabled as text) & tab & (song repeat as text) & tab & (sound volume as text)',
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
    const c = String(s.can || ''), rp = String(s.rep || '').toLowerCase();
    const ctl = { id: String(s.app).slice(0, 200), shuf: s.shuf === true, rep: rp === 'track' ? 'track' : rp === 'list' ? 'list' : 'off',
      can: { next: c[0] === '1', prev: c[1] === '1', seek: c[2] === '1', shuf: c[3] === '1' && typeof s.shuf === 'boolean', rep: c[4] === '1', vol: false, rep1: true } };   // 1.1.27
    list.push({ app: kind, title, artist, playing, pos: Math.floor(pos), dur, album, ctl });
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
  const r = { app, title, artist, playing, pos, dur };
  // 1.1.27: shuffle, herhalen en volume (op de Mac kan alles: volgende, vorige, spoelen, shuffle, herhalen en volume)
  if (f.length >= 8) {
    const rp = String(f[6]).trim().toLowerCase();
    r.ctl = { shuf: String(f[5]).trim() === 'true', rep: rp === 'one' ? 'track' : (rp === 'all' || rp === 'true') ? 'list' : 'off',
      vol: clamp(Math.round(Number(f[7]) || 0), 0, 100), can: { next: true, prev: true, seek: true, shuf: true, rep: true, vol: true, rep1: app === 'apple-music' } };
  }
  return r;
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

// 1.1.27: wat de site over de bediening te weten krijgt (het id van de Windows-sessie blijft in de app)
function ctlOut(c) {
  if (!c || typeof c !== 'object') return null;
  const can = c.can || {}, o = { shuf: !!c.shuf, rep: ['off', 'list', 'track'].includes(c.rep) ? c.rep : 'off',
    can: { next: !!can.next, prev: !!can.prev, seek: !!can.seek, shuf: !!can.shuf, rep: !!can.rep, vol: !!can.vol, rep1: can.rep1 !== false } };
  if (can.vol) o.vol = clamp(Math.round(Number(c.vol) || 0), 0, 100);
  return o;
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
    const ctl = ctlOut(s.ctl), cs = ctl ? JSON.stringify(ctl) : '';
    const changed = !last || last.key !== key || last.playing !== s.playing || last.dur !== s.dur || Math.abs(s.pos - expected) > SEEK_MS || last.cs !== cs;
    if (!changed) return;
    const noArt = s.app === 'youtube' || s.app === 'youtube-music';   // YouTube heeft zijn eigen hoes
    const cached = noArt ? '' : cache.get(s.title + '|' + s.artist);
    last = { key, playing: s.playing, pos: s.pos, ts: t, dur: s.dur, cs };
    const m = { app: s.app, title: s.title, artist: s.artist, playing: s.playing, pos: s.pos, dur: s.dur, ts: t, art: cached || s.art || '' };
    if (ctl) m.ctl = ctl;   // 1.1.27: wat je vanuit Infinitum kunt bedienen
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
    clearInterval(extTimer);   // poort bezet: start() komt hier vaker langs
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
    try { p = spawnF(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', file], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); }   // 1.1.27: stdin voor de bediening
    catch (e) { fail('init', 'PowerShell kon niet gestart worden.'); return; }
    child = p; let buf = '', gotAny = false; const mem = new Map(); let lastSig = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        if (line.startsWith('{"ack"')) { try { const j = JSON.parse(line), w = acks.get(j.ack); if (w) { acks.delete(j.ack); w(!!j.ok); } } catch { /* */ } continue; }   // 1.1.27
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
  /* ---------- 1.1.27: bediening vanuit Infinitum ----------
     Altijd voor de app die nu als muziekstatus wordt getoond (Spotify of Apple Music, niet een DJ-app of YouTube).
     Windows: via de mediabediening van Windows (het PowerShell-script). Mac: AppleScript naar Spotify of de Muziek-app. */
  const acks = new Map(); let cmdN = 0;
  const OPS = ['play', 'pause', 'toggle', 'next', 'prev', 'seek', 'shuffle', 'repeat', 'volume'];
  const MAC_CMD = {
    spotify: { app: 'Spotify', play: 'play', pause: 'pause', toggle: 'playpause', next: 'next track', prev: 'previous track',
      seek: (v) => 'set player position to ' + (v / 1000).toFixed(2), shuffle: (v) => 'set shuffling to ' + !!v, repeat: (v) => 'set repeating to ' + (v !== 'off'), volume: (v) => 'set sound volume to ' + v },
    'apple-music': { app: 'Music', play: 'play', pause: 'pause', toggle: 'playpause', next: 'next track', prev: 'previous track',
      seek: (v) => 'set player position to ' + (v / 1000).toFixed(2), shuffle: (v) => 'set shuffle enabled to ' + !!v, repeat: (v) => 'set song repeat to ' + (v === 'track' ? 'one' : v === 'list' ? 'all' : 'off'), volume: (v) => 'set sound volume to ' + v }
  };
  async function cmd(c) {
    const op = c && OPS.includes(c.op) ? c.op : '';
    if (!op || !on) return { ok: false, err: 'off' };
    const cur = osBest;
    if (!cur || (cur.app !== 'spotify' && cur.app !== 'apple-music')) return { ok: false, err: 'noapp' };
    let v = c.v;
    if (op === 'seek' || op === 'volume') { v = Math.floor(Number(v)); if (!Number.isFinite(v) || v < 0) return { ok: false, err: 'bad' }; if (op === 'volume') v = Math.min(100, v); else if (cur.dur > 0) v = Math.min(v, cur.dur); }
    if (op === 'shuffle') v = !!v;
    if (op === 'repeat') v = ['off', 'list', 'track'].includes(v) ? v : 'off';
    if (platform === 'win32') {
      if (!child || !child.stdin || !cur.ctl || !cur.ctl.id) return { ok: false, err: 'off' };
      if (op === 'volume') return { ok: false, err: 'novol' };   // Windows kan het volume van één app niet via de mediabediening
      const n = 'c' + (++cmdN);
      const done = new Promise((res) => { acks.set(n, res); setTimeout(() => { if (acks.delete(n)) res(false); }, 5000); });
      try { child.stdin.write(JSON.stringify({ op, v, id: cur.ctl.id, n }) + '\n'); } catch { acks.delete(n); return { ok: false, err: 'off' }; }
      const ok = await done;
      return { ok };
    }
    if (platform === 'darwin') {
      const M = MAC_CMD[cur.app], s = typeof M[op] === 'function' ? M[op](v) : M[op];
      const r = await runScript(['tell application "' + M.app + '"', s, 'end tell']);
      setTimeout(() => { if (on) macTick(); }, 250);
      return { ok: !r.err };
    }
    return { ok: false, err: 'unsupported' };
  }
  /* 1.1.27: Apple Music-afspeellijsten (alleen Mac: op Windows laat de Apple Music-app dat niet toe).
     Alleen lezen en afspelen; namen worden nooit in een script gezet (alleen het persistent ID, gecontroleerd). */
  const PID = /^[0-9A-F]{16}$/;
  const US = String.fromCharCode(31);
  const joinList = (name) => ['set AppleScript\'s text item delimiters to (ASCII character 31)', 'set ' + name + 'T to ' + name + ' as text', 'set AppleScript\'s text item delimiters to ""'];
  async function lib(q) {
    const what = q && typeof q === 'object' ? String(q.what || '') : '';
    if (platform !== 'darwin') return { ok: false, err: 'win' };
    if (!(await pgrep('Music'))) return { ok: false, err: 'closed' };
    if (what === 'playlists') {
      const r = await runScript(['tell application "Music"', 'set ps to (every user playlist whose special kind is none)', 'set out to ""',
        'repeat with p in ps', 'set ft to ""', 'set fa to ""', 'try', 'if (count of tracks of p) > 0 then', 'set ft to name of track 1 of p', 'set fa to artist of track 1 of p', 'end if', 'end try',   // 1.1.28: eerste nummer (voor een hoes)
        'set out to out & (persistent ID of p) & tab & (name of p) & tab & ((count of tracks of p) as text) & tab & ft & tab & fa & linefeed', 'end repeat', 'return out', 'end tell'], 20000);
      if (r.err) return { ok: false, err: /-1743|not authori[sz]ed/i.test(r.errOut) ? 'denied' : 'osa' };
      const items = r.out.split('\n').map((l) => l.split('\t')).filter((f) => f.length >= 3 && PID.test(f[0].trim()))
        .map((f) => ({ id: f[0].trim(), name: clean(f[1], 120), n: Math.max(0, Math.floor(Number(f[2]) || 0)), ft: clean(f[3], 120), fa: clean(f[4], 120) })).slice(0, 500);
      return { ok: true, items };
    }
    if (what === 'tracks') {
      const id = String(q.id || ''); if (!PID.test(id)) return { ok: false, err: 'bad' };
      const off = Math.max(0, Math.min(100000, Math.floor(Number(q.offset) || 0)));
      const r = await runScript(['tell application "Music"', 'set p to (first user playlist whose persistent ID is "' + id + '")', 'set n to count of tracks of p',
        'if n is 0 or n ≤ ' + off + ' then return (n as text)', 'set b to n', 'if b > ' + (off + 200) + ' then set b to ' + (off + 200),
        'set ids to persistent ID of tracks ' + (off + 1) + ' thru b of p', 'set nms to name of tracks ' + (off + 1) + ' thru b of p',
        'set ars to artist of tracks ' + (off + 1) + ' thru b of p', 'set dus to duration of tracks ' + (off + 1) + ' thru b of p',
        // 1.1.30: wanneer toegevoegd, als seconden geleden (los van de taal van de Mac)
        'set nowD to current date', 'set ads to {}', 'repeat with t in (tracks ' + (off + 1) + ' thru b of p)', 'try', 'set end of ads to ((nowD - (date added of t)) as integer)', 'on error', 'set end of ads to -1', 'end try', 'end repeat',
        ...joinList('ids'), ...joinList('nms'), ...joinList('ars'), ...joinList('dus'), ...joinList('ads'),
        'return (n as text) & linefeed & idsT & linefeed & nmsT & linefeed & arsT & linefeed & dusT & linefeed & adsT', 'end tell'], 30000);
      if (r.err) return { ok: false, err: 'osa' };
      const L = r.out.replace(/\n$/, '').split('\n'), total = Math.max(0, Math.floor(Number(L[0]) || 0));
      if (L.length < 5) return { ok: true, total, offset: off, items: [] };
      const ids = L[1].split(US), nms = L[2].split(US), ars = L[3].split(US), dus = L[4].split(US), ads = String(L[5] || '').split(US), now = Date.now();
      const atOf = (v) => { const sec = Math.floor(Number(v)); return sec >= 0 && sec < 2e9 ? now - sec * 1000 : 0; };
      const items = ids.map((x, i) => ({ id: x.trim(), i: off + i + 1, t: clean(nms[i], 120), a: clean(ars[i], 120), d: Math.max(0, Math.round((Number(String(dus[i]).replace(',', '.')) || 0) * 1000)), at: atOf(ads[i]) }))
        .filter((x) => PID.test(x.id) && x.t);
      return { ok: true, total, offset: off, items };
    }
    if (what === 'play') {
      const id = String(q.id || ''); if (!PID.test(id)) return { ok: false, err: 'bad' };
      const i = Math.max(0, Math.min(100000, Math.floor(Number(q.index) || 0)));
      const sh = q.shuffle === true ? 'set shuffle enabled to true' : q.shuffle === false ? 'set shuffle enabled to false' : '';
      const r = await runScript(['tell application "Music"', 'set p to (first user playlist whose persistent ID is "' + id + '")', ...(sh ? [sh] : []),
        i > 0 ? 'play track ' + i + ' of p' : 'play p', 'end tell'], 10000);
      setTimeout(() => { if (on) macTick(); }, 400);
      return { ok: !r.err };
    }
    if (what === 'upnext') {   // wat er hierna komt in de afspeellijst die nu speelt (de echte wachtrij "Volgende" geeft de Muziek-app niet door)
      const r = await runScript(['tell application "Music"', 'set p to current playlist', 'set i to index of current track', 'set n to count of tracks of p',
        'set out to (name of p) & linefeed & (shuffle enabled as text) & linefeed', 'set b to n', 'if b > i + 25 then set b to i + 25',
        'repeat with k from (i + 1) to b', 'set t to track k of p', 'set out to out & (name of t) & tab & (artist of t) & tab & ((round ((duration of t) * 1000)) as text) & tab & (k as text) & linefeed', 'end repeat',   // 1.1.29: plek in de lijst (om erheen te springen)
        'return out', 'end tell'], 15000);
      if (r.err) return { ok: false, err: 'osa' };
      const L = r.out.split('\n');
      return { ok: true, list: clean(L[0], 120), shuffle: String(L[1]).trim() === 'true',
        items: L.slice(2).map((l) => l.split('\t')).filter((f) => f.length >= 3 && f[0]).map((f) => ({ t: clean(f[0], 120), a: clean(f[1], 120), d: Math.max(0, Math.floor(Number(f[2]) || 0)), k: Math.max(0, Math.floor(Number(f[3]) || 0)) })) };
    }
    if (what === 'playsorted') {   // 1.1.30: een afspeellijst in een eigen volgorde afspelen, via de hulplijst "Infinitum (gesorteerd)"
      const id = String(q.id || ''); if (!PID.test(id)) return { ok: false, err: 'bad' };
      const idx = Array.isArray(q.idx) ? q.idx.map((v) => Math.floor(Number(v))) : [];
      if (!idx.length || idx.length > 500 || !idx.every((v) => v >= 1 && v <= 100000)) return { ok: false, err: 'bad' };
      const start = Math.max(1, Math.min(idx.length, Math.floor(Number(q.start) || 1)));
      const sh = q.shuffle === true ? 'set shuffle enabled to true' : 'set shuffle enabled to false';
      const r = await runScript(['tell application "Music"', 'set src to (first user playlist whose persistent ID is "' + id + '")',
        'try', 'set p to (first user playlist whose name is "Infinitum (gesorteerd)")', 'delete every track of p', 'on error',
        'set p to (make new user playlist with properties {name:"Infinitum (gesorteerd)"})', 'end try',
        'repeat with k in {' + idx.join(',') + '}', 'duplicate track (contents of k) of src to p', 'end repeat', sh, 'play track ' + start + ' of p', 'end tell'], 60000);
      setTimeout(() => { if (on) macTick(); }, 400);
      return r.err ? { ok: false, err: /-1743|not authori[sz]ed/i.test(r.errOut) ? 'denied' : 'osa' } : { ok: true };
    }
    /* 1.1.31: albums in je bibliotheek. De Muziek-app kent geen albums als los ding: we lezen album, albumartiest en titel van alle nummers
       en groeperen ze hier. Een album heet naar het persistent ID van zijn eerste nummer; voor de nummers en afspelen zoekt het script de
       andere nummers met hetzelfde album en dezelfde albumartiest (namen komen nooit in het script, alleen het gecontroleerde ID). */
    if (what === 'albums') {
      const r = await runScript(['tell application "Music"', 'set lp to library playlist 1', 'set ids to persistent ID of every track of lp', 'set als to album of every track of lp',
        'set aas to album artist of every track of lp', 'set ars to artist of every track of lp', 'set nms to name of every track of lp',
        ...joinList('ids'), ...joinList('als'), ...joinList('aas'), ...joinList('ars'), ...joinList('nms'),
        'return idsT & linefeed & alsT & linefeed & aasT & linefeed & arsT & linefeed & nmsT', 'end tell'], 60000);
      if (r.err) return { ok: false, err: /-1743|not authori[sz]ed/i.test(r.errOut) ? 'denied' : 'osa' };
      const L = r.out.replace(/\n$/, '').split('\n');
      if (L.length < 5) return { ok: true, items: [] };
      const ids = L[0].split(US), als = L[1].split(US), aas = L[2].split(US), ars = L[3].split(US), nms = L[4].split(US);
      const by = new Map();
      ids.forEach((x, i) => {
        const id = String(x).trim(), al = clean(als[i], 120); if (!PID.test(id) || !al) return;
        const aa = clean(aas[i], 120), ar = clean(ars[i], 120), k = al.toLowerCase() + '|' + aa.toLowerCase();
        let g = by.get(k);
        if (!g) by.set(k, (g = { id, name: al, artist: aa, n: 0, ft: clean(nms[i], 120), fa: ar, arts: new Set() }));
        g.n++; if (ar) g.arts.add(ar);
      });
      const items = [...by.values()].map((g) => ({ id: g.id, name: g.name, artist: g.artist || (g.arts.size === 1 ? [...g.arts][0] : g.arts.size ? 'Verschillende artiesten' : ''), n: g.n, ft: g.ft, fa: g.fa }))
        .filter((g) => g.n >= 2 || g.artist).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 2000);
      return { ok: true, items };
    }
    if (what === 'albumtracks' || what === 'playalbum') {
      const id = String(q.id || ''); if (!PID.test(id)) return { ok: false, err: 'bad' };
      const head = ['tell application "Music"', 'set lp to library playlist 1', 'set t0 to (first track of lp whose persistent ID is "' + id + '")',
        'set ts to (every track of lp whose album is (album of t0) and album artist is (album artist of t0))'];
      if (what === 'albumtracks') {
        const r = await runScript([...head, 'set out to ""', 'repeat with t in ts',
          'set out to out & (persistent ID of t) & tab & (name of t) & tab & (artist of t) & tab & ((round ((duration of t) * 1000)) as text) & tab & ((disc number of t) as text) & tab & ((track number of t) as text) & linefeed',
          'end repeat', 'return out', 'end tell'], 30000);
        if (r.err) return { ok: false, err: 'osa' };
        const items = r.out.split('\n').map((l) => l.split('\t')).filter((f) => f.length >= 6 && PID.test(f[0].trim()))
          .map((f) => ({ id: f[0].trim(), t: clean(f[1], 120), a: clean(f[2], 120), d: Math.max(0, Math.floor(Number(f[3]) || 0)), dn: Math.floor(Number(f[4]) || 0), tn: Math.floor(Number(f[5]) || 0) }))
          .filter((x) => x.t).sort((a, b) => (a.dn || 1) - (b.dn || 1) || (a.tn || 999) - (b.tn || 999)).slice(0, 300);
        items.forEach((x, i) => { x.i = i + 1; });
        return { ok: true, total: items.length, offset: 0, items };
      }
      // afspelen: in albumvolgorde via de hulplijst "Infinitum (album)", vanaf nummer start (1 = het begin)
      const start = Math.max(1, Math.min(300, Math.floor(Number(q.start) || 1)));
      const sh = q.shuffle === true ? 'set shuffle enabled to true' : 'set shuffle enabled to false';
      const r = await runScript([...head, 'try', 'set p to (first user playlist whose name is "Infinitum (album)")', 'delete every track of p', 'on error',
        'set p to (make new user playlist with properties {name:"Infinitum (album)"})', 'end try',
        'set lst to {}', 'repeat with t in ts', 'set end of lst to {((disc number of t) * 1000 + (track number of t)), contents of t}', 'end repeat',
        'repeat with k from 1 to (count of lst)', 'set best to 0', 'set bv to 999999', 'repeat with j from 1 to (count of lst)', 'set v to item 1 of item j of lst',
        'if v < bv then', 'set bv to v', 'set best to j', 'end if', 'end repeat', 'duplicate (item 2 of item best of lst) to p', 'set item 1 of item best of lst to 1000000', 'end repeat',
        sh, 'if (count of tracks of p) < ' + start + ' then return "gone"', 'play track ' + start + ' of p', 'end tell'], 60000);
      setTimeout(() => { if (on) macTick(); }, 400);
      return r.err ? { ok: false, err: /-1743|not authori[sz]ed/i.test(r.errOut) ? 'denied' : 'osa' } : { ok: true };
    }
    if (what === 'jump') {   // 1.1.29: een nummer uit "hierna" afspelen (plek k in de lijst die nu speelt), als het daar nog staat
      const k = Math.floor(Number(q.index) || 0), t = clean(q.t, 120);
      if (k < 1 || k > 100000) return { ok: false, err: 'bad' };
      const r = await runScript(['tell application "Music"', 'set p to current playlist', 'if (count of tracks of p) < ' + k + ' then return "gone"',
        'set t to track ' + k + ' of p', 'if (name of t) is not ' + JSON.stringify(t) + ' then return "gone"', 'play t', 'return "ok"', 'end tell'], 10000);
      setTimeout(() => { if (on) macTick(); }, 400);
      if (r.err) return { ok: false, err: 'osa' };
      return String(r.out).trim() === 'ok' ? { ok: true } : { ok: false, err: 'gone' };
    }
    return { ok: false, err: 'bad' };
  }
  let macBusy = false;
  function pgrep(name) { return new Promise((res) => execF('/usr/bin/pgrep', ['-x', name], { timeout: 3000 }, (err) => res(!err))); }
  function runScript(lines, ms) {
    return new Promise((res) => {
      const args = []; for (const l of lines) args.push('-e', l);
      execF('/usr/bin/osascript', args, { timeout: ms || 6000 }, (err, out, errOut) => res({ err, out: String(out || ''), errOut: String(errOut || '') }));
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
    supported, ingest, cmd, lib,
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
