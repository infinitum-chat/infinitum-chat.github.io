/* Infinitum desktop: welke game speel je? (1.1.32 t/m 1.1.34)
   Pas als de site games.start() aanroept (de instelling "Laten zien wat je speelt" staat aan) kijkt de app elke 15 seconden welke programma's er draaien.
   Een programma is een game als het:
     1. zelf is toegevoegd (Instellingen -> Privacy -> Games), of
     2. in de lijst met bekende games staat (KNOWN), of
     3. in de gamemap van Steam, Epic Games, GOG, EA, Ubisoft, Xbox of itch staat (de naam komt dan van die winkel zelf).
   Op Windows moet het programma ook een venster hebben (geminimaliseerd mag): wat alleen nog in het systeemvak zit, telt niet (1.1.33).
   Op de Mac ook: het rode kruisje sluit daar alleen het venster, het programma zelf blijft in het Dock aan staan (1.1.34). Zie macWins().
   Alleen de NAAM van de game gaat naar de site ({ type: 'now', game: { name, exe } | null }). De lijst met programma's blijft op deze computer;
   die gaat alleen naar de instellingen (running()) als je zelf een programma wilt toevoegen, en wordt nergens bewaard of verstuurd.
   - Windows: een klein PowerShell-script dat blijft draaien en per ronde een regel JSON geeft. Het pad van een nieuw proces vragen we aan Windows (CIM), want
     games met anti-cheat laten zich niet rechtstreeks uitlezen.
   - Mac (en Linux): `ps` met de paden van de programma's. Zit er een game bij, dan vragen we op de Mac ook welke programma's een venster hebben.
   Lukt iets niet, dan gebeurt er gewoon niets: geen game. */
'use strict';
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const EVERY_MS = 15000;
const GONE = 2;               // pas na 2 rondes zonder de game is hij echt gestopt (een game die zichzelf herstart, blijft dan staan)

/* Bekende games buiten Steam en Epic (of met een vreemde naam). Links de naam van het programma (kleine letters, zonder .exe / .app), rechts de naam van de game. */
const KNOWN = {
  'fortniteclient-win64-shipping': 'Fortnite', 'fortniteclient-win64-shipping_eac_eos': 'Fortnite', 'valorant-win64-shipping': 'VALORANT', 'league of legends': 'League of Legends', 'leagueoflegends': 'League of Legends',
  'lor': 'Legends of Runeterra', '2xko-win64-shipping': '2XKO', 'robloxplayerbeta': 'Roblox', 'robloxplayer': 'Roblox', 'roblox': 'Roblox', 'minecraft.windows': 'Minecraft', 'minecraftdungeons': 'Minecraft Dungeons', 'dungeons-win64-shipping': 'Minecraft Dungeons',
  'minecraftlegends.windows': 'Minecraft Legends', 'cs2': 'Counter-Strike 2', 'csgo': 'Counter-Strike: Global Offensive', 'dota2': 'Dota 2', 'gta5': 'Grand Theft Auto V', 'gta5_enhanced': 'Grand Theft Auto V', 'gtasa': 'Grand Theft Auto: San Andreas', 'gta_sa': 'Grand Theft Auto: San Andreas',
  'fivem': 'FiveM', 'fivem_gtaprocess': 'FiveM', 'rdr2': 'Red Dead Redemption 2', 'redm': 'RedM', 'rocketleague': 'Rocket League', 'overwatch': 'Overwatch 2', 'wow': 'World of Warcraft', 'wowclassic': 'World of Warcraft Classic', 'hearthstone': 'Hearthstone',
  'diablo iv': 'Diablo IV', 'diablo iii64': 'Diablo III', 'diablo immortal': 'Diablo Immortal', 'sc2_x64': 'StarCraft II', 'sc2': 'StarCraft II', 'heroesofthestorm_x64': 'Heroes of the Storm', 'cod': 'Call of Duty', 'codhq': 'Call of Duty', 'modernwarfare': 'Call of Duty: Modern Warfare',
  'blackopscoldwar': 'Call of Duty: Black Ops Cold War', 'r5apex': 'Apex Legends', 'r5apex_dx12': 'Apex Legends', 'ts4_x64': 'De Sims 4', 'ts4': 'De Sims 4', 'the sims 4': 'De Sims 4', 'bf2042': 'Battlefield 2042', 'bf6': 'Battlefield 6', 'bfv': 'Battlefield V', 'bf1': 'Battlefield 1',
  'fc24': 'EA SPORTS FC 24', 'fc25': 'EA SPORTS FC 25', 'fc26': 'EA SPORTS FC 26', 'fc27': 'EA SPORTS FC 27', 'fifa23': 'FIFA 23', 'fifa22': 'FIFA 22', 'nfsheat': 'Need for Speed Heat', 'needforspeedunbound': 'Need for Speed Unbound', 'skate': 'skate.',
  'rainbowsix': 'Rainbow Six Siege', 'rainbowsix_vulkan': 'Rainbow Six Siege', 'rainbowsix_be': 'Rainbow Six Siege', 'genshinimpact': 'Genshin Impact', 'yuanshen': 'Genshin Impact', 'starrail': 'Honkai: Star Rail', 'zenlesszonezero': 'Zenless Zone Zero', 'client-win64-shipping': 'Wuthering Waves',
  'escapefromtarkov': 'Escape from Tarkov', 'worldoftanks': 'World of Tanks', 'worldofwarships': 'World of Warships', 'worldofwarships64': 'World of Warships', 'aces': 'War Thunder', 'starcitizen': 'Star Citizen', 'osu!': 'osu!', 'osu': 'osu!', 'geometrydash': 'Geometry Dash',
  'among us': 'Among Us', 'tslgame': 'PUBG: BATTLEGROUNDS', 'rustclient': 'Rust', 'destiny2': 'Destiny 2', 'forzahorizon5': 'Forza Horizon 5', 'forzahorizon4': 'Forza Horizon 4', 'forzahorizon6': 'Forza Horizon 6', 'forzamotorsport': 'Forza Motorsport', 'haloinfinite': 'Halo Infinite',
  'flightsimulator': 'Microsoft Flight Simulator', 'flightsimulator2024': 'Microsoft Flight Simulator 2024', 'x-plane': 'X-Plane', 'sea of thieves': 'Sea of Thieves', 'sotgame': 'Sea of Thieves', 'eurotrucks2': 'Euro Truck Simulator 2', 'amtrucks': 'American Truck Simulator',
  'farmingsimulator2022game': 'Farming Simulator 22', 'farmingsimulator2025game': 'Farming Simulator 25', 'stardew valley': 'Stardew Valley', 'terraria': 'Terraria', 'factorio': 'Factorio', 'lunar client': 'Minecraft', 'badlion client': 'Minecraft', 'trackmania': 'Trackmania',
  'dolphin': 'Dolphin (GameCube/Wii)', 'pcsx2-qt': 'PCSX2 (PlayStation 2)', 'rpcs3': 'RPCS3 (PlayStation 3)', 'retroarch': 'RetroArch', 'ppssppwindows64': 'PPSSPP (PSP)', 'brawlhalla': 'Brawlhalla', 'warframe.x64': 'Warframe', 'pathofexile': 'Path of Exile', 'pathofexile2': 'Path of Exile 2', 'marvelrivals': 'Marvel Rivals', 'marvel-win64-shipping': 'Marvel Rivals',
};
// 'dolphin' is ook een bestandsbeheerder op Linux: daar niet meetellen
if (process.platform === 'linux') delete KNOWN.dolphin;

// staat wel in een gamemap, maar is geen game (of alleen een hulpprogramma ervan)
const NOT_GAME = /^(steamworks|steam linux|steamvr|proton\b|wallpaper engine|soundpad|blender|obs studio|voicemod|fps monitor|3dmark|cpu-z|crosshair x|lossless scaling|borderless gaming|rivatuner|msi afterburner|displayfusion|krita|aseprite|godot|gamemaker|rpg maker|source filmmaker|unreal engine|ue_\d|directxredist|launcher|epic games launcher|epic online services|quixel|ea app|ubisoft connect|ovr |oculus|virtual desktop|desktopplus|vtube studio|controller companion|ds4windows|resonite sdk)/i;
const HELPER = /(crash(report|handler|pad|sender|dump|monitor)|(bug|error|crash)report|reporter|helper|installer|^install|setup$|uninst|updater?$|patcher|\bpatch\b|launcher|redist|prereq|anticheat|battleye|beservice|_be$|^vc_|vcredist|dxsetup|dotnet|cefprocess|cefsharp|subprocess|webview|overlay|tools?$|server$|bootstrap|service$|touchup|activation|config(uration|urator|tool)?$|settings$|benchmark$|editor$|sdk$)/i;

const norm = (p) => String(p || '').replace(/\\/g, '/');
/* Het programma zelf: "C:/x/Game.exe" -> "game"; "/Applications/Foo.app/Contents/MacOS/bar" -> "foo". */
function exeOf(p) {
  p = norm(p); const i = p.search(/\.app\/Contents\//i);
  const b = i >= 0 ? p.slice(0, i).split('/').pop() : p.split('/').pop();
  return b.replace(/\.(exe|app|x86_64|x86)$/i, '').toLowerCase();
}
const nice = (s) => String(s || '').replace(/[™®©]/g, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/* ---------- winkels ---------- */
/* Steam: .../steamapps/common/<map>/...; de echte naam staat in steamapps/appmanifest_<nr>.acf */
function createSteam(io) {
  const seen = new Map();   // steamapps-map -> { at, by: Map(map -> naam) }
  const parse = (t) => { const g = (k) => (new RegExp('"' + k + '"\\s*"([^"]*)"', 'i').exec(t) || [])[1] || ''; return { dir: g('installdir').toLowerCase(), name: g('name') }; };
  return (p) => {
    const m = /^(.*\/steamapps)\/common\/([^/]+)\//i.exec(norm(p)); if (!m) return null;
    const key = m[1].toLowerCase(), dir = m[2].toLowerCase(); let s = seen.get(key);
    if (!s || (!s.by.has(dir) && io.now() - s.at > 60000)) {
      s = { at: io.now(), by: new Map() };
      try { for (const f of io.readdir(m[1])) if (/^appmanifest_\d+\.acf$/i.test(f)) { try { const a = parse(io.read(m[1] + '/' + f)); if (a.dir && a.name) s.by.set(a.dir, a.name); } catch (e) { /* half geschreven bestand */ } } } catch (e) { /* map niet te lezen: de mapnaam */ }
      seen.set(key, s);
    }
    return nice(s.by.get(dir) || m[2]);
  };
}
/* Epic: een manifest per game met de naam en de map. */
function createEpic(io, dir) {
  let at = 0, list = [];
  const load = () => {
    if (io.now() - at < 60000 && at) return; at = io.now(); const out = [];
    try { for (const f of io.readdir(dir)) if (/\.item$/i.test(f)) { try { const j = JSON.parse(io.read(dir + '/' + f)); const cat = Array.isArray(j.AppCategories) ? j.AppCategories : []; if (j.DisplayName && j.InstallLocation && (!cat.length || cat.includes('games')) && !cat.includes('engines') && !cat.includes('plugins')) out.push([norm(j.InstallLocation).replace(/\/+$/, '').toLowerCase() + '/', nice(j.DisplayName)]); } catch (e) { /* kapot manifest */ } } } catch (e) { /* geen Epic */ }
    list = out;
  };
  return (p) => { if (!dir) return null; load(); const q = norm(p).toLowerCase(); const x = list.find(([d]) => q.startsWith(d)); return x ? x[1] : null; };
}
/* Andere winkels: de naam van de map. */
const SHOPS = [/\/XboxGames\/([^/]+)\/Content\//i, /\/GOG Galaxy\/Games\/([^/]+)\//i, /\/GOG Games\/([^/]+)\//i, /\/EA Games\/([^/]+)\//i, /\/Origin Games\/([^/]+)\//i, /\/Ubisoft Game Launcher\/games\/([^/]+)\//i, /\/itch\/apps\/([^/]+)\//i, /\/Epic Games\/([^/]+)\//i];
const byShop = (p) => { const q = norm(p); for (const r of SHOPS) { const m = r.exec(q); if (m) return nice(m[1]); } return null; };

/* Minecraft (Java) draait in java(w): te zien aan de map van Minecraft zelf, een bekende launcher, of de titel van het venster. */
const MC_PATH = /\/(\.?minecraft|Microsoft\.4297127D64EC6[^/]*|PrismLauncher|MultiMC|ATLauncher|ModrinthApp|com\.modrinth\.theseus|curseforge\/minecraft|\.lunarclient|\.tlauncher|GDLauncher[^/]*)\//i;
const isMinecraft = (name, p, title) => /^javaw?$/.test(name) && (/^Minecraft\b/i.test(title || '') || MC_PATH.test(norm(p)));

/* Van een lijst processen [{ n (naam), p (pad), t (titel), w (heeft een venster) }] naar de games erin [{ name, exe }]. */
function findGames(procs, cfg, look) {
  const own = new Map((cfg.own || []).map((o) => [String(o.x || '').toLowerCase(), nice(o.n)])), out = [], had = new Set();
  const add = (name, exe, w) => { if (!name || had.has(name)) return; had.add(name); out.push({ name, exe, w }); };
  for (const x of procs) {
    const exe = x.p ? exeOf(x.p) : String(x.n || '').replace(/\.exe$/i, '').toLowerCase(); if (!exe) continue;
    if (look.needWindow && !x.w) continue;   // 1.1.33 (Windows, vanaf 1.1.34 ook Mac): geen venster = gesloten, of nog in het systeemvak
    if (own.has(exe)) { add(own.get(exe) || exe, exe, 1); continue; }
    if (isMinecraft(exe, x.p, x.t)) { add('Minecraft', exe, 1); continue; }
    if (x.p && !HELPER.test(exe)) {   // hulpprogramma's (crash-melder, anti-cheat) in de map van een game zijn niet de game
      const name = look.steam(x.p) || look.epic(x.p) || byShop(x.p);   // de winkel weet de naam het best
      if (name) { if (!NOT_GAME.test(name)) add(KNOWN[exe] && exe !== 'client-win64-shipping' ? KNOWN[exe] : name, exe, x.w); continue; }
    }
    if (KNOWN[exe]) add(KNOWN[exe], exe, x.w);
  }
  return out;
}

/* ---------- processen ophalen ---------- */
/* 1.1.33: welke processen hebben echt een venster? Een programma dat je hebt gesloten maar dat nog in het systeemvak zit (het pijltje in de taakbalk), draait door zonder zichtbaar venster
   en telt dus niet meer. Een geminimaliseerd venster is voor Windows nog wel "zichtbaar". Onzichtbare hulpvensters (heel klein, verborgen door de app zelf, of een los paletje) tellen niet.
   Apps uit de Microsoft Store staan in een venster van ApplicationFrameHost: daar kijken we van wie de inhoud is. (C# 5: dat is wat Windows PowerShell 5.1 kent.) */
const CS = `using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class InfWin {
  delegate bool Cb(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] struct R { public int L, T, Ri, B; }
  [DllImport("user32.dll")] static extern bool EnumWindows(Cb c, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h, Cb c, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  public static int[] Pids() {
    HashSet<int> o = new HashSet<int>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h)) return true;
      if ((GetWindowLong(h, -20) & 0x80) != 0) return true;
      if (!IsIconic(h)) { R r; if (!GetWindowRect(h, out r) || r.Ri - r.L < 200 || r.B - r.T < 150) return true; }
      int c = 0; try { if (DwmGetWindowAttribute(h, 14, out c, 4) != 0) c = 0; } catch (Exception) { c = 0; }
      if ((c & 1) != 0) return true;
      uint me = Pid(h); StringBuilder s = new StringBuilder(64); GetClassName(h, s, 64);
      if (s.ToString() == "ApplicationFrameWindow") { EnumChildWindows(h, delegate(IntPtr k, IntPtr m) { uint q = Pid(k); if (q != me) o.Add((int)q); return true; }, IntPtr.Zero); }
      else o.Add((int)me);
      return true;
    }, IntPtr.Zero);
    int[] a = new int[o.Count]; o.CopyTo(a); return a;
  }
}`;
// Get-Process: alles wat draait, met de titel van het venster. Het pad per nieuw proces één keer via CIM (werkt ook bij anti-cheat en programma's van de beheerder).
// Mag Add-Type niet (streng beveiligde computer), dan het hoofdvenster dat Windows zelf opgeeft.
const PS = [
  "$ErrorActionPreference='SilentlyContinue'", '[Console]::OutputEncoding=[System.Text.Encoding]::UTF8', '$c=@{}',
  "$cs=@'\n" + CS + "\n'@", '$api=$false; try { Add-Type -TypeDefinition $cs -ErrorAction Stop; $null=[InfWin]::Pids(); $api=$true } catch { $api=$false }',
  'while($true){',
  '  $ps=@(Get-Process | Where-Object { $_.Id -gt 4 -and $_.SessionId -ne 0 })',
  '  $win=@{}; $ok=$false; if($api){ try { foreach($i in [InfWin]::Pids()){ $win[[int]$i]=1 }; $ok=($win.Count -gt 0) } catch { $ok=$false } }',
  '  if(-not $ok){ foreach($p in $ps){ if($p.MainWindowHandle -ne 0){ $win[[int]$p.Id]=1 } } }',
  '  $new=@($ps | Where-Object { -not $c.ContainsKey([string]$_.Id + $_.ProcessName) })',
  '  if($new.Count -gt 0){ $by=@{}; Get-CimInstance Win32_Process -Property ProcessId,ExecutablePath | ForEach-Object { $by[[string]$_.ProcessId]=[string]$_.ExecutablePath }',
  '    foreach($p in $new){ $c[[string]$p.Id + $p.ProcessName]=[string]$by[[string]$p.Id] } }',
  "  $o=@($ps | Where-Object { $win.ContainsKey([int]$_.Id) -or $c[[string]$_.Id + $_.ProcessName] -notmatch '\\\\Windows\\\\' } | ForEach-Object { @{ n=$_.ProcessName; p=[string]$c[[string]$_.Id + $_.ProcessName]; t=$(if($_.MainWindowHandle -ne 0){[string]$_.MainWindowTitle}else{''}); w=[int]$win.ContainsKey([int]$_.Id) } })",
  "  Write-Output ('@' + (ConvertTo-Json -InputObject $o -Compress))", '  [Console]::Out.Flush()',
  '  if($c.Count -gt 4000){ $c=@{} }',
  '  Start-Sleep -Milliseconds ' + EVERY_MS,
  '}'
].join('\n');

function winSource(onList) {
  let proc = null, on = true, buf = '', fails = 0, timer = 0;
  const run = () => {
    if (!on) return;
    try { proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(PS, 'utf16le').toString('base64')], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); }
    catch (e) { return; }
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (d) => { buf += d; if (buf.length > 4e6) buf = ''; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l[0] !== '@') continue; try { const j = JSON.parse(l.slice(1)); fails = 0; onList(Array.isArray(j) ? j : [j]); } catch (e) { /* halve regel */ } } });
    proc.on('error', () => {});
    proc.on('exit', () => { proc = null; if (on && ++fails < 5) timer = setTimeout(run, 20000 * fails); });
  };
  run();
  return { stop: () => { on = false; clearTimeout(timer); try { proc && proc.kill(); } catch (e) {} } };
}
/* 1.1.34 (Mac): welke processen hebben een open venster? CGWindowList geeft alle vensters; daarvoor is geen toestemming nodig (we vragen geen titels).
   Een venster telt als het gewoon formaat heeft en op het scherm staat, of op een ander bureaublad staat, schermvullend of geminimaliseerd is. Een gesloten venster dat het programma
   zelf nog bewaart, hoort bij geen enkel bureaublad en telt niet (CGSCopySpacesForWindows). Lukt dat laatste niet, dan telt het venster mee.
   Geeft null als het niet lukt: dan telt een draaiend programma gewoon, zoals voorheen. */
const JXA = `ObjC.import('CoreGraphics'); ObjC.import('Foundation');
function run(argv) {
  var want = {}; argv[0].split(',').forEach(function (p) { want[p] = 1; });
  var ref = $.CGWindowListCopyWindowInfo(0, 0), l = ObjC.deepUnwrap(ObjC.castRefToObject(ref)) || [], cid = 0, out = [], dbg = [];
  try { ObjC.bindFunction('CGSMainConnectionID', ['int', []]); ObjC.bindFunction('CGSCopySpacesForWindows', ['id', ['int', 'int', 'id']]); cid = $.CGSMainConnectionID(); } catch (e) { cid = 0; }
  l.forEach(function (w) {
    var p = w.kCGWindowOwnerPID, b = w.kCGWindowBounds || {}; if (!want[p]) return;
    var on = !!w.kCGWindowIsOnscreen, sp = -1;
    if (!on && cid) { try { var a = $.CGSCopySpacesForWindows(cid, 7, $([w.kCGWindowNumber])); sp = Number(a.count); } catch (e) { sp = -1; } }
    dbg.push([p, w.kCGWindowLayer, b.Width, b.Height, on ? 1 : 0, sp, w.kCGWindowAlpha]);
    if (b.Width < 200 || b.Height < 150 || w.kCGWindowAlpha === 0) return;
    if (on || sp !== 0) out.push(p);
  });
  return JSON.stringify({ n: l.length, w: out, d: dbg });
}`;
function macWins(pids, cb) {
  if (!pids.length) return cb([]);
  execFile('/usr/bin/osascript', ['-l', 'JavaScript', '-e', JXA, pids.join(',')], { timeout: 6000, maxBuffer: 4e6 }, (err, out) => {
    let j = null; if (!err) { try { j = JSON.parse(String(out)); } catch (e) { j = null; } }
    cb(j && j.n > 0 && Array.isArray(j.w) ? j.w : null, j || err);
  });
}
// een game kan uit meer programma's bestaan (een starter en de game zelf): dezelfde .app of dezelfde map van Steam hoort bij elkaar
const groupOf = (p) => { const q = norm(p), m = /^.*?\.app\//i.exec(q) || /^.*\/steamapps\/common\/[^/]+\//i.exec(q); return m ? m[0].toLowerCase() : q; };
function markWins(procs, pids) {
  const has = new Set(pids.map(Number)), g = new Set(procs.filter((x) => has.has(x.id)).map((x) => groupOf(x.p)));
  const l = procs.map((x) => Object.assign({}, x, { w: has.has(x.id) || g.has(groupOf(x.p)) ? 1 : 0, app: x.w })); l.win = true; return l;
}
function psSource(onList, maybe) {
  let on = true, timer = 0;
  const run = () => {
    if (!on) return;
    execFile('/bin/ps', ['-axww', '-o', 'pid=,comm='], { timeout: 8000, maxBuffer: 4e6 }, (err, out) => {
      if (!on) return;
      const next = (l) => { if (!on) return; if (l) onList(l); timer = setTimeout(run, EVERY_MS); };
      if (err) return next(null);
      const list = String(out).split('\n').map((l) => /^\s*(\d+)\s+(.*)$/.exec(l)).filter((m) => m && m[2][0] === '/' && !/^\/(System|usr|sbin|bin)\//.test(m[2])).map((m) => [Number(m[1]), m[2].trim()]).map(([id, p]) => ({ id, n: p.split('/').pop(), p, t: '', w: /\.app\/Contents\/MacOS\/[^/]+$/.test(p) ? 1 : 0 }));
      if (process.platform !== 'darwin' || !maybe || !maybe(list)) return next(list);   // geen game: dan hoeven we ook niet naar vensters te kijken
      macWins(list.map((x) => x.id), (w) => next(w ? markWins(list, w) : list));
    });
  };
  run();
  return { stop: () => { on = false; clearTimeout(timer); } };
}

// voor "zelf toevoegen": programma's met een venster, zonder systeemdingen en gewone apps die nooit een game zijn
const NO_PICK = /^(explorer|applicationframehost|textinputhost|systemsettings|taskmgr|searchhost|startmenuexperiencehost|shellexperiencehost|lockapp|infinitum|electron|finder|dock|powershell|cmd|conhost|windowsterminal|terminal|msedgewebview2|nvidia .*|nvcontainer|rtkuwp|widgets)$/i;
function pickList(procs) {
  const by = new Map();
  for (const x of procs) { if (!(x.app === undefined ? x.w : x.app)) continue; const exe = x.p ? exeOf(x.p) : String(x.n || '').toLowerCase(); if (!exe || NO_PICK.test(exe) || HELPER.test(exe) || by.has(exe)) continue;
    by.set(exe, { x: exe, n: nice(/\.app\//.test(x.p || '') ? norm(x.p).replace(/\.app\/.*$/, '').split('/').pop() : x.t && x.t.length <= 40 ? x.t : x.n) }); }
  return [...by.values()].sort((a, b) => a.n.localeCompare(b.n)).slice(0, 60);
}

function create({ send, platform = process.platform, source, io: io0 }) {
  const io = io0 || { now: () => Date.now(), readdir: (d) => fs.readdirSync(d), read: (f) => fs.readFileSync(f, 'utf8') };
  const epicDir = platform === 'win32' ? norm(path.join(process.env.ProgramData || 'C:/ProgramData', 'Epic/EpicGamesLauncher/Data/Manifests')) : platform === 'darwin' ? os.homedir() + '/Library/Application Support/Epic/EpicGamesLauncher/Data/Manifests' : '';
  const look = { steam: createSteam(io), epic: createEpic(io, epicDir), needWindow: platform === 'win32' };
  let src = null, cfg = { own: [], hide: [] }, last = [], cur = null, miss = 0, sent;
  const tell = (g) => { const k = g ? g.name : ''; if (k === sent) return; sent = k; send({ type: 'now', game: g ? { name: g.name, exe: g.exe } : null }); };
  function tick(procs) {
    last = procs;
    const hide = new Set((cfg.hide || []).map((s) => String(s).toLowerCase())), l = findGames(procs, cfg, procs.win ? Object.assign({}, look, { needWindow: true }) : look).filter((g) => !hide.has(g.name.toLowerCase()));
    const same = cur && l.find((g) => g.name === cur.name);
    if (same) { miss = 0; return tell(cur); }                       // de game die al liep, blijft staan (ook als er een tweede bij komt)
    if (cur && !l.length && ++miss < GONE && !hide.has(cur.name.toLowerCase())) return;
    miss = 0; cur = l.find((g) => g.w) || l[0] || null; tell(cur);
  }
  const clean = (c) => ({ own: (Array.isArray(c && c.own) ? c.own : []).filter((o) => o && typeof o.x === 'string' && typeof o.n === 'string').slice(0, 100).map((o) => ({ x: o.x.slice(0, 120), n: o.n.slice(0, 60) })), hide: (Array.isArray(c && c.hide) ? c.hide : []).filter((s) => typeof s === 'string').slice(0, 200) });
  return {
    start(c) { cfg = clean(c); if (!src) { sent = undefined; cur = null; miss = 0; src = (source || (platform === 'win32' ? winSource : psSource))(tick, (l) => findGames(l, cfg, look).length > 0); } else { if (last.length) tick(last); } },
    stop() { if (src) src.stop(); src = null; cur = null; last = []; sent = undefined; },
    running: () => pickList(last),
    resend() { const g = cur; sent = undefined; if (src) tell(g); },
    tick
  };
}
module.exports = { create, findGames, exeOf, createSteam, createEpic, byShop, pickList, KNOWN, PS, macWins, markWins };
