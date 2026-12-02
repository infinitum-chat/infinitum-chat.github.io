/* Infinitum desktop: leest wat er in Spotify of Apple Music speelt (pb61).
   Spotify, Apple Music en YouTube (pb66). Andere programma's en andere websites worden niet doorgegeven.
   - Windows: de mediabediening van het systeem (SMTC). Een klein PowerShell-script vraagt elke 1,5 s de sessies op en kijkt
     alleen naar sessies van Spotify, Apple Music of iTunes. Voor YouTube kijkt het ook naar de mediasessie van een browser (Chrome, Edge, Firefox,
     Brave, Opera, Vivaldi), maar die telt alleen mee als in een browservenster een tabblad met " - YouTube" in de titel staat en die titel bij het nummer past
     (dus het tabblad moet het actieve tabblad van zijn venster zijn). Browsersessies van andere sites worden weggegooid, ook hier al.
     Windows geeft geen link door: bij YouTube maken we daarom een zoeklink op titel + kanaal.
   - Mac: AppleScript (osascript) naar de apps Spotify en Muziek, maar alleen als die al draaien. macOS vraagt de eerste keer om toestemming.
   Wat eruit komt: { app, title, artist, playing, pos (ms), dur (ms), ts (tijdstip van meting), art }.
   De site (js/lastfm.js) zet dat in het profiel. Hier wordt niets opgeslagen of verstuurd, behalve de hoes: die zoeken we met titel en
   artiest op bij Apple (iTunes Search), want Spotify en Apple Music geven geen hoesadres door aan het systeem. */
'use strict';
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const POLL_WIN_MS = 1500;
const POLL_MAC_MS = 2000;
const SEEK_MS = 2500;          // zoveel afwijking van de verwachte positie = er is gesprongen
const ART_OK = /^https:\/\/is\d-ssl\.mzstatic\.com\/[^\s"'()<>]{1,260}$/;
const WIN_APP = /spotify|applemusic|itunes/i;
const WIN_BROWSER = /chrome|msedge|firefox|brave|opera|vivaldi/i;   // pb66: alleen voor YouTube, zie hierboven   // SourceAppUserModelId van Spotify, Apple Music (Windows-app) en iTunes

/* ---------- Windows: PowerShell-script ---------- */
const PS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  'try {',
  '  Add-Type -AssemblyName System.Runtime.WindowsRuntime',
  '  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]',
  '  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]',
  "  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*' })[0]",
  '  function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $null = $t.Wait(8000); if ($t.IsCompleted) { $t.Result } else { $null } }',
  '  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])',
  '  if ($null -eq $mgr) { throw "geen sessiebeheer" }',
  '} catch {',
  '  Write-Output (\'{"err":"init","msg":\' + (ConvertTo-Json -InputObject ([string]$_.Exception.Message) -Compress) + \'}\')',
  '  exit 2',
  '}',
  'try {',
  "  Add-Type -TypeDefinition 'using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices; public class InfW { delegate bool EP(IntPtr h, IntPtr l); [DllImport(\"user32.dll\")] static extern bool EnumWindows(EP f, IntPtr l); [DllImport(\"user32.dll\", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); [DllImport(\"user32.dll\")] static extern bool IsWindowVisible(IntPtr h); public static List<string> Yt() { var r = new List<string>(); EnumWindows((h, l) => { if (IsWindowVisible(h)) { var s = new StringBuilder(400); GetWindowText(h, s, 400); var t = s.ToString(); if (t.IndexOf(\" - YouTube\", StringComparison.OrdinalIgnoreCase) >= 0) r.Add(t); } return true; }, IntPtr.Zero); return r; } }'",
  '  $haveW = $true',
  '} catch { $haveW = $false }',
  'while ($true) {',
  '  $out = @(); $yt = @()',
  '  try {',
  '    foreach ($s in $mgr.GetSessions()) {',
  '      $id = [string]$s.SourceAppUserModelId',
  "      if ($id -notmatch '(?i)spotify|applemusic|itunes|chrome|msedge|firefox|brave|opera|vivaldi') { continue }",
  '      $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])',
  '      if ($null -eq $p) { continue }',
  '      $i = $s.GetPlaybackInfo()',
  "      if ($id -match '(?i)chrome|msedge|firefox|brave|opera|vivaldi') { if ($haveW -and $yt.Count -eq 0) { try { $yt = @([InfW]::Yt()) } catch { } } }",
  '      $tl = $s.GetTimelineProperties()',
  '      $age = 0',
  '      try { $age = [int64]([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalMilliseconds } catch { }',
  '      $out += [pscustomobject]@{ app = $id; title = [string]$p.Title; artist = [string]$p.Artist; status = [string]$i.PlaybackStatus; pos = [int64]$tl.Position.TotalMilliseconds; dur = [int64]($tl.EndTime - $tl.StartTime).TotalMilliseconds; age = $age }',
  '    }',
  '  } catch { }',
  "  Write-Output ('{\"sessions\":' + (ConvertTo-Json -InputObject @($out) -Compress) + ',\"yt\":' + (ConvertTo-Json -InputObject @($yt) -Compress) + '}')",
  '  Start-Sleep -Milliseconds 1500',
  '}',
  ''
].join('\r\n');

/* ---------- Mac: AppleScript per app (alleen aanroepen als de app draait, anders vraagt macOS "Waar is Spotify?") ---------- */
const MAC_APPS = [
  { name: 'Spotify', app: 'spotify', script: [
    'tell application "Spotify"', 'try',
    'set xPlayState to (player state as text)', 'if xPlayState is "stopped" then return ""',
    'set xUrl to ""', 'try', 'set xUrl to (spotify url of current track)', 'end try',
    'return xPlayState & tab & (name of current track) & tab & (artist of current track) & tab & ((round ((player position) * 1000)) as text) & tab & ((duration of current track) as text) & tab & xUrl',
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

// pb66: een browsersessie telt alleen als een YouTube-venstertitel de titel van de sessie bevat. Anders (Netflix, een andere site...) weg.
function browserYt(s, yt) {
  const status = String(s.status || ''), playing = status === 'Playing', paused = status === 'Paused';
  if (!playing && !paused) return null;
  const title = clean(s.title, 120); if (!title || isAd(title)) return null;
  const nt = norm(title); if (nt.length < 2) return null;
  const hit = yt.find((w) => norm(w).includes(nt)); if (!hit) return null;
  const music = /youtube\s*music/i.test(hit);
  const artist = clean(String(s.artist || '').replace(/ - Topic$/i, ''), 120) || 'YouTube';
  const dur = Math.max(0, Math.floor(Number(s.dur) || 0));
  let pos = Math.max(0, Math.floor(Number(s.pos) || 0));
  const age = Number(s.age);
  if (playing && Number.isFinite(age) && age > 0 && age < 6 * 3600000) pos += age;
  if (dur > 0) pos = clamp(pos, 0, dur);
  const q = encodeURIComponent((artist === 'YouTube' || norm(title).includes(norm(artist)) ? '' : artist + ' ') + title).slice(0, 200);
  const url = 'https://' + (music ? 'music' : 'www') + '.youtube.com/results?search_query=' + q;
  return { app: music ? 'youtube-music' : 'youtube', title, artist, playing, pos: Math.floor(pos), dur, url };
}

// Windows: antwoord van het script (een JSON-regel) -> lijst met kandidaten
function parseWinLine(line) {
  let j; try { j = JSON.parse(line); } catch { return { error: null, list: null }; }
  if (!j || typeof j !== 'object') return { error: null, list: null };
  if (j.err) return { error: { code: j.err, msg: clean(j.msg, 200) }, list: null };
  const arr = Array.isArray(j.sessions) ? j.sessions : (j.sessions && typeof j.sessions === 'object' ? [j.sessions] : []);
  const list = [];
  const yt = (Array.isArray(j.yt) ? j.yt : []).map((x) => String(x || '')).filter((x) => /youtube/i.test(x));
  for (const s of arr) {
    if (s && WIN_BROWSER.test(String(s.app || '')) && !WIN_APP.test(String(s.app || ''))) { const b = browserYt(s, yt); if (b) list.push(b); continue; }
    if (!s || !WIN_APP.test(String(s.app || ''))) continue;
    const status = String(s.status || '');
    const playing = status === 'Playing', paused = status === 'Paused';
    if (!playing && !paused) continue;
    const title = clean(s.title, 120), artist = clean(s.artist, 120);
    if (!title || !artist || isAd(title)) continue;
    const dur = Math.max(0, Math.floor(Number(s.dur) || 0));
    let pos = Math.max(0, Math.floor(Number(s.pos) || 0));
    const age = Number(s.age);
    // de positie is een momentopname van LastUpdatedTime: bij spelen tellen we de tijd sindsdien erbij
    if (playing && Number.isFinite(age) && age > 0 && age < 6 * 3600000) pos += age;
    if (dur > 0) pos = clamp(pos, 0, dur);
    list.push({ app: appKind(s.app), title, artist, playing, pos: Math.floor(pos), dur });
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
  const m = /^spotify:(track|episode):([A-Za-z0-9]{10,40})$/.exec(String(f[5] || '').trim());   // pb66: Spotify geeft de link door
  const out = { app, title, artist, playing, pos, dur };
  if (m) out.url = 'https://open.spotify.com/' + m[1] + '/' + m[2];
  return out;
}

// meerdere spelers tegelijk: wie speelt wint (eerste in de lijst), anders de eerste die op pauze staat
function pickBest(list) {
  if (!Array.isArray(list) || !list.length) return null;
  return list.find((x) => x.playing) || list[0];
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// hoes zoeken via iTunes Search; alleen een resultaat dat echt op titel en artiest lijkt
function pickArt(results, title, artist) {
  const t = norm(title), a = norm(String(artist).split(/,|;|&| feat\.? | ft\.? | x /i)[0]);
  if (!t || !a || !Array.isArray(results)) return '';
  for (const r of results) {
    if (!r || typeof r.artworkUrl100 !== 'string') continue;
    const rt = norm(r.trackName), ra = norm(r.artistName);
    const tOk = rt === t || (rt && (rt.includes(t) || t.includes(rt)) && Math.min(rt.length, t.length) >= 4);
    const aOk = ra === a || (ra && (ra.includes(a) || a.includes(ra)) && Math.min(ra.length, a.length) >= 3);
    if (!tOk || !aOk) continue;
    const u = r.artworkUrl100.replace(/\/100x100bb\./, '/300x300bb.');
    if (ART_OK.test(u)) return u;
  }
  return '';
}
async function lookupArt(title, artist, fetchImpl) {
  const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!f) return '';
  try {
    const url = 'https://itunes.apple.com/search?media=music&entity=song&limit=8&term=' + encodeURIComponent(artist + ' ' + title);
    const r = await f(url, { signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined });
    if (!r || !r.ok) return '';
    const j = await r.json();
    return pickArt(j && j.results, title, artist);
  } catch { return ''; }
}

// Alleen doorgeven bij een echte verandering (ander nummer, spelen/pauze, gesprongen in het nummer, ander nummer-lengte).
// Zo gaat er niet elke seconde een bericht naar de site.
function createEmitter(send, opts) {
  const o = opts || {}, now = o.now || Date.now, art = o.lookupArt || lookupArt;
  let last = null, inited = false; const cache = new Map();
  const keyOf = (s) => s.app + '|' + s.title + '|' + s.artist + '|' + (s.url || '');
  function feed(s) {
    if (!s) { if (last || !inited) { last = null; inited = true; send({ type: 'state', media: null }); } return; }
    inited = true;
    const key = keyOf(s), t = now();
    const expected = last && last.key === key ? (last.playing ? last.pos + (t - last.ts) : last.pos) : 0;
    const changed = !last || last.key !== key || last.playing !== s.playing || last.dur !== s.dur || Math.abs(s.pos - expected) > SEEK_MS;
    if (!changed) return;
    const noArt = s.app === 'youtube' || s.app === 'youtube-music';   // YouTube heeft geen iTunes-hoes
    const cached = noArt ? '' : cache.get(s.title + '|' + s.artist);
    last = { key, playing: s.playing, pos: s.pos, ts: t, dur: s.dur };
    const m = { app: s.app, title: s.title, artist: s.artist, playing: s.playing, pos: s.pos, dur: s.dur, ts: t, art: cached || '' };
    if (s.url) m.url = s.url;
    send({ type: 'state', media: m });
    if (cached === undefined && !noArt) {
      cache.set(s.title + '|' + s.artist, '');
      Promise.resolve(art(s.title, s.artist)).then((u) => {
        if (cache.size > 200) cache.clear();
        cache.set(s.title + '|' + s.artist, u || '');
        if (u && last && last.key === key) send({ type: 'state', media: Object.assign({}, m, { playing: last.playing, pos: last.pos, ts: last.ts, art: u }) });
      }).catch(() => {});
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
  const em = createEmitter((m) => send(m), { lookupArt: opts.lookupArt });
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
    child = p; let buf = '', gotAny = false;
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        const r = parseWinLine(line);
        if (r.error) { fail('init', 'Windows gaf geen toegang tot de mediabediening (' + r.error.msg + ').'); continue; }
        if (!r.list) continue;
        gotAny = true; good();
        em.feed(pickBest(r.list));
      }
    });
    const gone = () => {
      if (child !== p) return;
      child = null;
      if (!on) return;
      em.feed(null);
      if (!gotAny && ++restarts >= 3) { fail('init', 'Het uitlezen van Spotify en Apple Music start niet op deze pc.'); return; }
      timer = setTimeout(() => { timer = null; if (on && !child) startWin(); }, restarts ? 5000 : 2000);
    };
    p.on('exit', gone); p.on('error', () => { fail('init', 'PowerShell kon niet gestart worden.'); gone(); });
  }

  // logbestand (alleen Mac): <gebruikersmap van de app>/media-log.txt, blijft klein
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
      if (on) em.feed(pickBest(found));
    } finally { macBusy = false; }
  }

  return {
    supported,
    start() {
      if (!supported) { fail('unsupported', 'Dit besturingssysteem wordt niet ondersteund (alleen Windows en Mac).'); return; }
      em.reset(); errSent = '';
      if (on) { if (platform === 'darwin') macTick(); return; }   // al actief (pagina is vernieuwd): meteen opnieuw doorgeven
      on = true; restarts = 0;
      if (platform === 'win32') startWin();
      else { macTick(); timer = setInterval(macTick, POLL_MAC_MS); }
    },
    stop() {
      on = false; clearTimeout(timer); clearInterval(timer); timer = null;
      if (child) { try { child.kill(); } catch { /* al weg */ } child = null; }
      em.reset();
    }
  };
}

module.exports = { create, createEmitter, parseWinLine, parseMacOut, pickBest, pickArt, lookupArt, PS_SCRIPT, MAC_APPS, POLL_WIN_MS, SEEK_MS };
