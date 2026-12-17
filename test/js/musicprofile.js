/* pb222: muziekprofiel. Klik op iemands muziekkaartje (of Muziek-badge -> Meer) en je ziet:
   - wat die persoon nu luistert, met de songtekst van LRCLIB (lrclib.net): woord voor woord als dat kan, anders per regel, anders gewone tekst;
     instrumentaal of geen tekst staat er gewoon bij. Loopt mee met de positie als de bron die doorgeeft (desktopapp/extensie).
   - statistieken (server: POST /api/music-profile) over 7 dagen, 4 weken, 12 maanden of altijd: luistertijd, nummers, artiesten,
     meest geluisterde artiesten (met procent van alle nummers), nummers, genres (MusicBrainz), luisterklok, recent geluisterd en de smaakmatch met jou.
   Wie de statistieken ziet bepaal je in Instellingen -> Privacy -> Muziekprofiel. Songteksten haalt je eigen browser op bij LRCLIB (alleen titel, artiest, album en duur). */

import { zp, zvw, zvh, zrect } from './zoom.js?v=1.2.18';   // pb241: GUI-schaal (slepen van de venstertjes)

const LRC = 'https://lrclib.net/api/';
const PERIODS = [['7d', '7 dagen'], ['4w', '4 weken'], ['12m', '12 maanden'], ['all', 'Altijd']];
const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const SHOW = 10;

/* ---------- songteksten ---------- */
const LYR = new Map();   // "titel|artiest" -> Promise<{ kind, lines?, text? }>
const tagTime = (m, s, f) => (Number(m) * 60 + Number(s) + (f ? Number('0.' + f) : 0)) * 1000;
/* LRC naar regels. Regels met <mm:ss.xx> erin hebben tijden per woord (enhanced LRC). */
export function parseLrc(txt) {
  const out = []; let words = false;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)];
    if (!tags.length) continue;
    const body = raw.slice(tags[tags.length - 1].index + tags[tags.length - 1][0].length);
    const w = [], re = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>([^<]*)/g; let m;
    while ((m = re.exec(body))) if (m[4] !== '') w.push({ t: tagTime(m[1], m[2], m[3]), w: m[4] });
    const text = body.replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').trim();
    if (w.length) words = true;
    for (const t of tags) out.push({ t: tagTime(t[1], t[2], t[3]), text, words: w.length ? w : null });
  }
  out.sort((a, b) => a.t - b.t);
  return { lines: out, words };
}
/* pb258: LRCLIB zet de tijden per woord nu in 'lyricsfile' (YAML: lines met text/start_ms/end_ms en words met text/start_ms/end_ms).
   We lezen alleen dat stukje, zonder YAML-bibliotheek. Een stilte van een paar seconden tussen twee regels krijgt een lege regel (puntjes / nootje). */
const yStr = (v) => {
  v = String(v || '').trim();
  if (v.length >= 2 && v[0] === "'" && v[v.length - 1] === "'") return v.slice(1, -1).replace(/''/g, "'");
  if (v.length >= 2 && v[0] === '"' && v[v.length - 1] === '"') { try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
  return v;
};
export function parseLyricsFile(txt) {
  const lines = []; let inLines = false, ln = null, w = null;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    if (!inLines) { if (/^lines:\s*$/.test(raw)) inLines = true; continue; }
    if (/^\S/.test(raw) && !/^-/.test(raw)) break;   // volgende sleutel bovenaan (bv. plain:)
    const m = raw.match(/^(\s*)(- )?([a-z_]+):\s?(.*)$/);
    if (!m) continue;
    const ind = m[1].length + (m[2] ? 2 : 0), key = m[3], val = m[4];
    if (m[2] && ind <= 2) { ln = { words: [] }; lines.push(ln); w = null; }
    else if (m[2] && ln) { w = {}; ln.words.push(w); }
    const tgt = ind >= 4 && w ? w : ln;
    if (!tgt) continue;
    if (key === 'text') tgt.text = yStr(val);
    else if (key === 'start_ms' || key === 'end_ms') { const n = Number(val); if (isFinite(n)) tgt[key] = n; }
  }
  const out = [];
  lines.filter((x) => typeof x.start_ms === 'number').sort((x, y) => x.start_ms - y.start_ms).forEach((x, i, all) => {
    const words = x.words.filter((y) => typeof y.start_ms === 'number' && y.text).map((y) => (typeof y.end_ms === 'number' ? { t: y.start_ms, w: y.text, e: y.end_ms } : { t: y.start_ms, w: y.text }));
    out.push({ t: x.start_ms, text: String(x.text || '').trim(), words: words.length ? words : null });
    const next = all[i + 1];
    if (typeof x.end_ms === 'number' && next && next.start_ms - x.end_ms >= 3000) out.push({ t: x.end_ms, text: '', words: null });
  });
  return { lines: out, words: out.some((x) => x.words) };
}
function pick(j) {
  if (!j || typeof j !== 'object') return null;
  if (j.instrumental) return { kind: 'instrumental' };
  if (j.hasWordSync && j.lyricsfile) { const p = parseLyricsFile(j.lyricsfile); if (p.lines.length && p.words) return { kind: 'words', lines: p.lines, text: j.plainLyrics || '' }; }
  if (j.syncedLyrics) { const p = parseLrc(j.syncedLyrics); if (p.lines.length) return { kind: p.words ? 'words' : 'lines', lines: p.lines, text: j.plainLyrics || '' }; }
  if (j.plainLyrics && String(j.plainLyrics).trim()) return { kind: 'plain', text: String(j.plainLyrics) };
  return null;
}
async function getJson(url) { const r = await fetch(url, { headers: { Accept: 'application/json' } }); if (r.status === 404) return null; if (!r.ok) throw new Error('LRCLIB ' + r.status); return r.json(); }
export function lyricsOf(a) {
  const key = (a.t || '') + '|' + (a.a || '');
  if (LYR.has(key)) return LYR.get(key);
  const p = (async () => {
    const q = new URLSearchParams({ track_name: a.t, artist_name: a.a });
    if (Number(a.d) > 0) q.set('duration', String(Math.round(a.d / 1000)));
    let best = null;
    try { best = pick(await getJson(LRC + 'get?' + q)); } catch { /* verder met zoeken */ }
    if (!best) {
      const list = await getJson(LRC + 'search?' + new URLSearchParams({ track_name: a.t, artist_name: a.a })).catch(() => null);
      if (Array.isArray(list)) {
        const d = Number(a.d) > 0 ? a.d / 1000 : 0;
        const near = list.filter((x) => !d || !x.duration || Math.abs(x.duration - d) <= 4);
        const rank = (x) => (x.instrumental ? 0 : (x.hasWordSync && x.lyricsfile) || /<\d/.test(x.syncedLyrics || '') ? 3 : x.syncedLyrics ? 2 : x.plainLyrics ? 1 : 0);
        best = pick(near.sort((x, y) => rank(y) - rank(x))[0]);
      } else if (list === undefined) throw new Error('LRCLIB niet bereikbaar');
    }
    return best || { kind: 'none' };
  })().catch((e) => { LYR.delete(key); return { kind: 'error', err: String(e && e.message || e) }; });
  LYR.set(key, p);
  return p;
}
/* pb224: LRCLIB heeft voor de meeste nummers alleen tijden per regel. Dan verdelen we de woorden zelf over de regel (naar lengte),
   tot de volgende regel begint (hooguit zo lang als zingen ongeveer duurt). Staat er dan "geschat" bij. */
export function estimateWords(L) {
  const lines = L.lines.map((ln, i) => {
    if (!ln.text || ln.words) return ln;
    const next = L.lines.slice(i + 1).find((x) => x.t > ln.t);
    const parts = ln.text.match(/\S+\s*/g) || [];
    const letters = parts.reduce((s, w) => s + w.trim().length + 1, 0);
    const span = Math.max(400, Math.min(next ? next.t - ln.t - 150 : 4000, Math.max(1200, letters * 85)));
    let at = ln.t;
    const words = parts.map((w) => { const x = { t: Math.round(at), w }; at += span * (w.trim().length + 1) / letters; return x; });
    return Object.assign({}, ln, { words });
  });
  return Object.assign({}, L, { kind: 'est', lines });
}
/* pb223: LRCLIB geeft bij /get vaak de gewone versie (per regel), terwijl er via /search ook een versie woord voor woord kan zijn.
   Die zoeken we daarna nog; vinden we hem, dan wisselt de songtekst vanzelf (en de volgende keer meteen). */
const UPG = new Map();
export function wordsOf(a) {
  const key = (a.t || '') + '|' + (a.a || '');
  if (UPG.has(key)) return UPG.get(key);
  // pb224: twee keer zoeken: op titel + artiest, en vrij (q) met een opgeschoonde titel (zonder "feat.", "Remastered", "- Radio Edit" enz.)
  const clean = String(a.t || '').replace(/\s*[([](?:feat\.?|ft\.?|with|remaster(?:ed)?|\d{4} remaster(?:ed)?|radio edit|explicit|live)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+.*\b(?:remaster(?:ed)?|version|edit|live|mix)\b.*$/i, '').trim() || a.t;
  const ask = (q) => getJson(LRC + 'search?' + q).catch(() => null);
  const p = Promise.all([ask(new URLSearchParams({ track_name: a.t, artist_name: a.a })), ask(new URLSearchParams({ q: clean + ' ' + a.a }))]).then(([l1, l2]) => {
    const list = [].concat(Array.isArray(l1) ? l1 : [], Array.isArray(l2) ? l2 : []);
    if (!list.length) return null;
    const d = Number(a.d) > 0 ? a.d / 1000 : 0;
    const x = list.filter((y) => y && !y.instrumental && ((y.hasWordSync && y.lyricsfile) || (typeof y.syncedLyrics === 'string' && /<\d{1,3}:\d{1,2}/.test(y.syncedLyrics))) && (!d || !y.duration || Math.abs(y.duration - d) <= 4))
      .sort((y, z) => (d ? Math.abs((y.duration || d) - d) - Math.abs((z.duration || d) - d) : 0))[0];
    const L = x ? pick(x) : null;
    if (L && L.kind === 'words') { LYR.set(key, Promise.resolve(L)); return L; }
    return null;
  }).catch(() => null);
  UPG.set(key, p);
  return p;
}

export function createMusicProfile(X) {
  const { h, S, PROF, avatar, toast, openDialog, dlg, pbCall } = X;
  const fmtN = (n) => Number(n || 0).toLocaleString('nl-NL');
  const fmtTime = (ms) => { const min = Math.floor(Math.max(0, ms || 0) / 60000); if (min < 60) return min + ' min'; const hr = min / 60; return (hr >= 100 ? Math.floor(hr) : hr).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + ' uur'; };
  const fmtPct = (p) => Number(p || 0).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + '%';
  const ago = (ms) => { const s = Math.max(0, (Date.now() - ms) / 1000); return s < 60 ? 'zojuist' : s < 3600 ? Math.floor(s / 60) + ' min geleden' : s < 86400 ? Math.floor(s / 3600) + ' uur geleden' : Math.floor(s / 86400) + (s < 172800 ? ' dag' : ' dagen') + ' geleden'; };
  const dayText = (d) => d ? new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const nameOf = (uid) => PROF[uid]?.username || 'Iemand';
  const MP = { uid: '', period: '4w', data: null, err: '', loading: false, more: {}, timer: 0, key: '', back: null, seen: 0 };

  /* ---------- nu: kaartje + songtekst ---------- */
  /* pb226: songtekst zoals bij Apple Music. Achter de tekst een bewegende, wazige achtergrond in de kleuren van de hoes (geen hoes: kleuren die bij het
     nummer horen), grote vette regels, de huidige regel helder en de andere zachter en een beetje wazig (hoe verder weg, hoe meer), woorden die
     vloeiend volkleuren terwijl ze gezongen worden, en pulserende puntjes bij een stuk zonder tekst. Ook in het zwevende venster en op volledig scherm.
     opt.pip = in het zwevende venster (geen volledig-schermknop: dat kan zo'n venster niet). */
  const hueOf = (str, k) => { let x = 2166136261 + k * 7919; for (let i = 0; i < str.length; i++) x = Math.imul(x ^ str.charCodeAt(i), 16777619); return Math.abs(x) % 360; };
  /* pb255: achtergrond van de songtekst. Per vlek: een stukje van de hoes heel klein tekenen en stap voor stap vergroten (dat maakt hem vaag),
     met een zachte ronde rand. Geen CSS-filter op iets dat beweegt. Laadt de hoes niet, dan zachte vlekken in de kleuren van het nummer. */
  const AMB_N = 128, AMB_Q = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]];
  function ambBlob(cv, img, hue, k) {
    const c = cv.getContext && cv.getContext('2d');
    if (!c) return;
    const S = AMB_N;
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, S, S);
    let ok = false;
    if (img) {
      try {
        const mk = (n) => { const t = document.createElement('canvas'); t.width = t.height = n; const x = t.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; return [t, x]; };
        const w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height, q = AMB_Q[k % 4];
        let [src, x] = mk(8), n = 8;
        x.drawImage(img, q[0] * w, q[1] * hh, w * 0.5, hh * 0.5, 0, 0, 8, 8);
        while (n < S) { const m = Math.min(S, n * 2); const [t, y] = mk(m); y.drawImage(src, 0, 0, m, m); src = t; n = m; }
        if ('filter' in c) c.filter = 'saturate(1.8)';
        c.drawImage(src, 0, 0, S, S);
        if ('filter' in c) c.filter = 'none';
        ok = true;
      } catch { ok = false; }
    }
    if (!ok) { const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); g.addColorStop(0, 'hsla(' + hue + ', 80%, 55%, 1)'); g.addColorStop(0.68, 'hsla(' + hue + ', 80%, 55%, 0)'); c.fillStyle = g; c.fillRect(0, 0, S, S); }
    c.globalCompositeOperation = 'destination-in';   // zachte ronde rand
    const m = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.45, 'rgba(0,0,0,.85)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = m; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'source-over';
  }
  function ambPaint(amb, art, hues) {
    const cvs = [...amb.querySelectorAll('canvas')], key = art || hues.join(',');
    if (amb.mpKey === key) return;
    amb.mpKey = key;
    const all = (img) => { if (amb.mpKey === key) cvs.forEach((cv, k) => ambBlob(cv, img, hues[k], k)); };
    all(null);   // eerst de kleuren, de hoes erover zodra hij geladen is
    if (!art) return;
    const img = new Image();
    img.referrerPolicy = 'no-referrer'; img.decoding = 'async';
    img.onload = () => all(img);
    img.src = art;
  }
  const artOk = (u) => typeof u === 'string' && /^https:\/\/[^\s"'()<>\\]{1,300}$/.test(u);
  const LINE_AT = 0.2;    // pb227: de regel die nu gezongen wordt staat op 1/5 van boven
  const GAP_SHOW = 6000;  // pb227: een stuk zonder tekst van minstens zo lang krijgt "nog .. s"
  const FS_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  const FSX_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  function lyricsBox(a, uid, raf, opt) {   // pb224: uid en raf (requestAnimationFrame van het venster waar hij in staat, ook het zwevende venster)
    uid = uid || MP.uid; raf = raf || ((f) => requestAnimationFrame(f)); opt = opt || {};
    const box = h('div', { class: 'mp-lyr am' + (opt.pip ? ' pip' : ''), 'aria-live': 'off' });
    const doc = () => box.ownerDocument || document;
    const isFs = () => box.classList.contains('fs') || doc().fullscreenElement === box;
    const fsBtn = opt.pip ? null : h('button', { class: 'mp-fsbtn mp-fs', type: 'button' });
    const lypBtn = opt.pip ? null : h('button', { class: 'mp-fsbtn mp-lypbtn', type: 'button', title: "Songtekst in een klein venstertje op de pagina dat je kunt verslepen (blijft staan op andere pagina's)", html: LYP_IC + '<span>Los venster</span>', onclick: () => { if (isFs()) fsOff(); lypOpen(uid); } });   // pb241
    const pipBtn = !opt.pip && pipOk() ? h('button', { class: 'mp-fsbtn mp-pipbtn', type: 'button', title: 'Songtekst in een klein venster dat boven al je andere vensters blijft staan', html: PIP_IC + '<span>Zwevend venster</span>', onclick: () => { if (isFs()) fsOff(); openPip(uid); } }) : null;   // pb227: naast Volledig scherm
    const paintFs = () => { requestAnimationFrame(() => { fitTitle(); paintProg(); }); if (!isFs()) box.classList.remove('q', 'l'); /* pb249: wachtrij (pb251: en afspeellijsten) alleen op volledig scherm */ if (!fsBtn) return; const on = isFs(); fsBtn.innerHTML = (on ? FSX_IC : FS_IC) + '<span>' + (on ? 'Sluiten' : 'Volledig scherm') + '</span>'; fsBtn.title = on ? 'Volledig scherm sluiten (Esc)' : 'Songtekst op volledig scherm'; };
    const onKey = (e) => { if (e.key === 'Escape' && box.classList.contains('fs')) { e.preventDefault(); e.stopPropagation(); fsOff(); } };
    function fsOff() {
      if (doc().fullscreenElement === box) doc().exitFullscreen().catch(() => {});
      box.classList.remove('fs', 'q', 'l'); doc().removeEventListener('keydown', onKey, true); paintFs(); box.mpRecenter?.();
    }
    function fsOn() {
      const pseudo = () => { box.classList.add('fs'); doc().addEventListener('keydown', onKey, true); paintFs(); box.mpRecenter?.(); };
      if (box.requestFullscreen && doc().fullscreenEnabled) box.requestFullscreen().then(() => { paintFs(); box.mpRecenter?.(); }, pseudo); else pseudo();   // iPhone: geen echt volledig scherm voor zoiets, dan over het hele venster
    }
    // pb267: het zwevende venster op volledig scherm (knop hieronder in de desktopapp, of de knop van het systeem): dezelfde weergave als Volledig scherm
    const pw = opt.pip && opt.win ? opt.win : null;
    const pfsOk = !!(pw && window.infinitumDesktop && typeof window.infinitumDesktop.pipFullscreen === 'function');   // alleen de desktopapp kan het zwevende venster echt volledig scherm maken
    const pfsBtn = pfsOk ? h('button', { class: 'mp-fsbtn mp-fs', type: 'button', onclick: () => pw.document.documentElement.classList.toggle('has-pfs') }) : null;
    if (pw) {
      const big = () => { try { return !!pw.document.fullscreenElement || pw.document.documentElement.classList.contains('has-pfs') || (pw.innerWidth >= pw.screen.width - 4 && pw.innerHeight >= pw.screen.height - 4); } catch { return false; } };
      const sync = () => {
        if (pfsBtn) { const on = pw.document.documentElement.classList.contains('has-pfs'); pfsBtn.innerHTML = (on ? FSX_IC : FS_IC) + '<span>' + (on ? 'Sluiten' : 'Volledig scherm') + '</span>'; pfsBtn.title = on ? 'Volledig scherm sluiten' : 'Volledig scherm'; }
        const on = big(); if (on === box.classList.contains('fs')) return;
        box.classList.toggle('fs', on); box.classList.toggle('pip', !on); paintFs(); box.mpRecenter?.();
      };
      const pfsKey = (e) => { if (e.key === 'Escape' && pw.document.documentElement.classList.contains('has-pfs')) { e.preventDefault(); pw.document.documentElement.classList.remove('has-pfs'); } };
      const mo = new pw.MutationObserver(sync); mo.observe(pw.document.documentElement, { attributes: true, attributeFilter: ['class'] });
      const onResize = () => sync();
      pw.addEventListener('resize', onResize); pw.document.addEventListener('keydown', pfsKey, true);
      const gone = pw.setInterval(() => { if (box.isConnected) { if (box.classList.contains('fs')) box.querySelector('.ply.fs')?.mpPaint?.(); return; } pw.clearInterval(gone); mo.disconnect(); pw.removeEventListener('resize', onResize); pw.document.removeEventListener('keydown', pfsKey, true); }, 500);   // pb267: ook de knoppen verversen op de klok van het zwevende venster   // ander nummer: nieuw vak, dit opruimen
      pw.requestAnimationFrame(sync);
    }
    if (fsBtn) { fsBtn.addEventListener('click', () => (isFs() ? fsOff() : fsOn())); box.addEventListener('fullscreenchange', () => { paintFs(); setTimeout(() => box.mpRecenter?.(), 60); }); paintFs(); }
    // pb255: de vage vlekken worden één keer getekend (canvas) in plaats van met CSS-blur op draaiende vlakken: dat flikkerde in sommige browsers en gaf lijnen op telefoons
    const amb = h('div', { class: 'mp-amb', 'aria-hidden': 'true' }, ...[0, 1, 2, 3].map(() => h('i', {}, h('canvas', { width: String(AMB_N), height: String(AMB_N) }))));
    const track = h('div', { class: 'mp-lyr-track' });
    // pb232: tijdbalk onder de titel (op volledig scherm), en de titel past: kleiner tot hij op één regel past, pas daarna over twee regels
    const pFill = h('i'), pT1 = h('span', { text: '0:00' }), pT2 = h('span', { text: '0:00' });
    const prog = h('div', { class: 'mp-lt-prog', role: 'progressbar', 'aria-label': 'Positie in het nummer' }, h('div', { class: 'mp-lt-bar' }, pFill), h('div', { class: 'mp-lt-times' }, pT1, pT2));
    const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    function paintProg() {
      const d = Number(a.d) || 0, p = X.posOf ? X.posOf(uid, a) : null;
      prog.hidden = !(d > 0) || p === null;
      if (prog.hidden) return;
      pFill.style.width = (Math.min(1, p / d) * 100).toFixed(2) + '%'; pT1.textContent = clock(p); pT2.textContent = clock(d);
      prog.classList.toggle('paused', a.pl === false);
    }
    function fitTitle() {
      const b = track.querySelector('.mp-lt-t b');
      if (!b) return;
      b.classList.remove('two'); b.style.removeProperty('font-size');
      if (!isFs()) return;
      const max = parseFloat(getComputedStyle(b).fontSize) || 32, min = Math.min(max, 20);
      let size = max;
      while (size > min && b.scrollWidth > b.clientWidth + 1) { size -= 1; b.style.fontSize = size + 'px'; }
      if (b.scrollWidth > b.clientWidth + 1) b.classList.add('two');   // ook op de kleinste maat te lang: twee regels (dan ... aan het eind)
    }
    let progN = 0, progSeen = false;
    const progIv = setInterval(() => {
      if (!box.isConnected) { if (progSeen || ++progN > 40) clearInterval(progIv); return; }
      progSeen = true;
      if (isFs()) paintProg(); else if (box.classList.contains('q') || box.classList.contains('l')) box.classList.remove('q', 'l');   // pb249: volledig scherm op een andere manier gesloten: weer de songtekst
    }, 250);
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => fitTitle()).observe(track);
    const kind = h('p', { class: 'mp-kind' });
    const body = h('div', { class: 'mp-lyr-body' });
    // pb249: je eigen songtekst op volledig scherm: knoppen voor je muziekapp, en de wachtrij in plaats van de songtekst
    const ply = uid === S.me?.uid && X.player ? X.player() : null;   // pb267: ook in het zwevende venster (alleen te zien op volledig scherm, net als Volledig scherm)
    let qEl = null, plyBar = null;
    if (ply) plyBar = ply.bar({ fs: true, queueOn: () => box.classList.contains('q'), onQueue: () => {
      if (!qEl) { qEl = ply.queueEl(); box.append(qEl); }
      box.classList.remove('l'); box.classList.toggle('q'); qEl.mpLoad(); plyBar.mpPaint();
    },
    // pb251: ook je afspeellijsten op volledig scherm (in plaats van de songtekst)
    listsOn: () => box.classList.contains('l'), lists: () => {
      if (!box.querySelector(':scope > .ply-fslib')) box.append(ply.libSec({ fs: true }));
      box.classList.remove('q'); box.classList.toggle('l'); plyBar.mpPaint();
    } });
    // pb251: spatie op volledig scherm = alleen afspelen/pauzeren (niet de knop die met Tab is geselecteerd)
    if (ply) {
      const kd = pw ? pw.document : doc();   // pb267: in het zwevende venster de toetsen van dat venster
      const onSpace = (e) => {
        if (!box.isConnected) { kd.removeEventListener('keydown', onSpace, true); kd.removeEventListener('keyup', onSpace, true); return; }
        if (e.key !== ' ' || !isFs() || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target, tag = t && t.tagName;
        if ((tag === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox') || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown' && !e.repeat) ply.run('toggle');
      };
      kd.addEventListener('keydown', onSpace, true); kd.addEventListener('keyup', onSpace, true);
    }
    box.append(amb, plyBar ? h('div', { class: 'mp-lyr-col' }, track, plyBar) : track, h('div', { class: 'mp-lyr-top' }, kind, h('div', { class: 'mp-lyr-btns' }, lypBtn, pipBtn, fsBtn, pfsBtn)), body);   // pb250: hoes + knoppen samen (op volledig scherm onder elkaar)
    function setLook(x) {
      const key = x.t + '|' + x.a, art = artOk(x.i) ? x.i.replace(/["\\]/g, '') : '';
      [0, 1, 2].forEach((k) => box.style.setProperty('--h' + (k + 1), String(hueOf(key, k))));
      ambPaint(amb, art, [hueOf(key, 0), hueOf(key, 1), hueOf(key, 2), hueOf(key, 0) + 40]);   // pb255; laadt de hoes niet, dan de kleuren van het nummer
      amb.classList.toggle('noart', !art);
      const noArt = () => h('span', { class: 'mp-lt-art mp-noart', text: '♪' });
      track.replaceChildren(art ? h('img', { class: 'mp-lt-art', src: art, alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(noArt()) }) : noArt(),
        h('div', { class: 'mp-lt-t' }, h('b', { text: x.t, title: x.t }), h('small', { text: x.a + (uid === S.me?.uid ? '' : ' · ' + nameOf(uid)) }), prog));
      requestAnimationFrame(fitTitle);      // pb256d: geen hoes in de status (bv. de iPhone-knop, of Apple blokkeerde even)? Dan zelf opzoeken (Apple, anders Deezer), net als in de lijstjes
      if (!art && X.trackArt && x.t && x.a && !ytIdOf(x)) X.trackArt(x.t, x.a).then((u) => { if (artOk(u) && a === x && box.isConnected) setLook(Object.assign({}, x, { i: u })); }).catch(() => {});
    }
    const show = (L0, x) => {
      if (!box.isConnected || x !== a) return;
      const L = L0;   // pb258: alleen tijden per regel: de hele regel licht op (geen geschatte woorden meer)
      const src = h('small', { class: 'mp-src' }, 'Songtekst via ', h('a', { href: 'https://lrclib.net', target: '_blank', rel: 'noopener', text: 'LRCLIB' }));
      const note = (t) => { kind.textContent = ''; body.replaceChildren(h('p', { class: 'mp-lyr-note', text: t })); };
      if (L.kind === 'instrumental') return note('♪ Instrumentaal nummer: geen songtekst.');
      if (L.kind === 'none') return note('Geen songtekst beschikbaar voor dit nummer.');
      if (L.kind === 'error') return note('Songtekst ophalen lukte niet (LRCLIB is niet bereikbaar). Probeer het later nog eens.');
      if (L.kind === 'plain') { kind.textContent = 'Songtekst (loopt niet mee)'; body.replaceChildren(h('div', { class: 'mp-plain', text: L.text }), src); return; }
      const live = Number(a.d) > 0 && X.posOf && X.posOf(uid, a) !== null;
      // tot wanneer duurt elk woord (voor het volkleuren): tot het volgende woord, of het einde van de regel
      const LN = L.lines.length && L.lines[0].t >= 5000 ? [{ t: 0, text: '', words: null }].concat(L.lines) : L.lines;   // pb227: intro zonder tekst
      // pb227: tot wanneer duurt een stuk zonder tekst (voor "nog 12 s"): tot de volgende regel, of het einde van het nummer
      const gapEnd = LN.map((ln, i) => { if (ln.text) return 0; const next = LN.slice(i + 1).find((y) => y.t > ln.t); return next ? next.t : Number(a.d) || 0; });
      const ends = LN.map((ln, i) => {
        if (!ln.words) return null;
        const next = LN.slice(i + 1).find((y) => y.t > ln.t), lineEnd = next ? next.t : ln.words[ln.words.length - 1].t + 1500;
        return ln.words.map((w, k) => (w.e > w.t ? w.e : Math.max(w.t + 120, Math.min(k + 1 < ln.words.length ? ln.words[k + 1].t : lineEnd, w.t + 2500))));   // pb258: eind per woord van LRCLIB als dat er is
      });
      const rows = LN.map((ln, i) => h('p', { class: 'mp-ln' + (ln.text ? '' : ' gap') },
        ln.words ? ln.words.map((w) => h('span', { class: 'mp-w', text: w.w })) : ln.text ? ln.text
          : gapEnd[i] - ln.t >= GAP_SHOW
            ? h('span', { class: 'mp-gap', 'aria-label': 'muziek zonder tekst' }, h('span', { class: 'mp-gapn' }, h('i', { text: '♪' })))   // pb233: pulserend nootje, seconden klein in het hoekje
            : h('span', { class: 'mp-dots', 'aria-label': 'muziek' }, h('i'), h('i'), h('i'))));
      // pb258: je eigen songtekst: klik op een zin en je muziek springt naar het begin van die zin
      const seeker = live && uid === S.me?.uid && X.player ? X.player() : null;
      const wrap = h('div', { class: 'mp-lines' + (live ? ' live' : '') + (seeker ? ' seek' : '') }, rows);
      let jump = null;
      if (seeker) rows.forEach((r, i) => {
        r.title = 'Spring naar deze zin';
        r.addEventListener('click', (e) => {
          if (e.button || (doc().getSelection && String(doc().getSelection()).length)) return;
          const c = seeker.cur();
          if (!c || !c.can || !c.can.seek) { X.toast && X.toast('Je muziekapp laat niet toe dat je naar een plek in het nummer springt.'); return; }
          const t = Math.max(0, LN[i].t);
          jump = { p: t, at: Date.now() }; userAt = 0; wrap.classList.remove('free');
          seeker.run('seek', t);
        });
      });
      if (L0.kind === 'lines') wordsOf(a).then((U) => { if (U && wrap.isConnected && x === a) show(U, x); });   // pb223: liever woord voor woord, als LRCLIB die ook heeft
      let userAt = 0;   // zelf gescrold: even niet automatisch meescrollen (en dan alles scherp)
      const mark = () => { userAt = Date.now(); wrap.classList.add('free'); clearTimeout(wrap.freeT); wrap.freeT = setTimeout(() => wrap.classList.remove('free'), 4000); };
      wrap.addEventListener('wheel', mark, { passive: true }); wrap.addEventListener('touchmove', mark, { passive: true });
      kind.textContent = live ? (L.kind === 'words' ? 'Loopt woord voor woord mee' : 'Loopt per regel mee') : 'Geen afspeelpositie bekend, dus hij loopt niet mee';
      body.replaceChildren(wrap, src);
      if (!live) {   // pb267: positie (nog) niet bekend: blijven kijken. Komt hij alsnog binnen (zoals in Infinitum zelf), dan loopt de songtekst gewoon mee
        const again = () => {
          if (!body.contains(wrap) || x !== a) return;
          const n = X.activityOf ? X.activityOf(uid) : null;
          if (n && actKey(n) === actKey(a) && X.posOf(uid, n) !== null) { a = n; show(L0, a); return; }
          (doc().defaultView || window).setTimeout(again, 1000);   // klok van het venster waar hij in staat (ook het zwevende venster)
        };
        (doc().defaultView || window).setTimeout(again, 1000);
        return;
      }
      let cur = -1;
      const center = (smooth) => {
        if (cur < 0 || Date.now() - userAt <= 4000) return;
        const r = rows[cur].getBoundingClientRect(), w = wrap.getBoundingClientRect();   // pb223: plek gemeten binnen de songtekst zelf
        wrap.scrollTo({ top: Math.max(0, wrap.scrollTop + (r.top - w.top) - wrap.clientHeight * LINE_AT), behavior: smooth ? 'smooth' : 'auto' });   // pb227: bovenaan, niet in het midden
      };
      box.mpRecenter = () => center(false);
      const tick = () => {
        if (!wrap.isConnected) return;
        let p = X.posOf(uid, a);
        if (p === null) return;
        if (jump) {   // pb258: na een klik meteen de nieuwe plek tonen, tot je muziekapp hem ook doorgeeft
          const want = jump.p + (a.pl === false ? 0 : Date.now() - jump.at);
          if (Math.abs(p - want) < 1500 || Date.now() - jump.at > 5000) jump = null; else p = want;
        }
        let i = -1; for (let k = 0; k < LN.length; k++) { if (LN[k].t <= p + 150) i = k; else break; }
        if (i !== cur) {
          rows.forEach((r, k) => { r.classList.toggle('past', k < i); r.classList.toggle('on', k === i); r.style.setProperty('--d', String(Math.min(4, Math.abs(k - Math.max(0, i))))); });
          const was = cur; cur = i; center(was >= 0);
        }
        if (i >= 0 && !LN[i].text && gapEnd[i]) {   // pb227: stuk zonder tekst: hoe lang nog
          const g = rows[i].querySelector('.mp-gapn'); if (g) { const sec = Math.max(0, Math.ceil((gapEnd[i] - p) / 1000)); const t = sec >= 60 ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : String(sec); if (g.dataset.left !== t) g.dataset.left = t; }   // pb233
        }
        if (i >= 0 && LN[i].words) {
          const ws = rows[i].children, en = ends[i];
          LN[i].words.forEach((w, k) => {
            const el = ws[k]; if (!el) return;
            const f = Math.max(0, Math.min(1, (p + 150 - w.t) / Math.max(1, en[k] - w.t)));
            el.style.setProperty('--p', f.toFixed(3)); el.classList.toggle('sung', f > 0);
          });
        }
        raf(tick);
      };
      raf(tick);
    };
    function load(x) {
      const same = box.mpKey && box.mpKey === actKey(x) && ytIdOf(x); a = x; box.mpKey = actKey(x); box.mpRecenter = null;
      setLook(x);
      const vid = ytIdOf(x);   // pb239: een YouTube-video heeft geen songtekst: dan de video zelf (zonder geluid, gelijk met die persoon) en een visualizer
      box.classList.toggle('yt', !!vid);
      if (vid && same && body.querySelector('.mp-ylv')) return;   // pb245: zelfde video (andere titel): de video niet opnieuw laden
      if (vid) { kind.textContent = uid === S.me?.uid ? 'Jouw video op YouTube' : nameOf(uid) + ' kijkt op YouTube'; body.replaceChildren(ytLive(x, uid, vid)); return; }
      kind.textContent = ''; body.replaceChildren(h('p', { class: 'mp-lyr-note', text: 'Songtekst zoeken…' }));
      lyricsOf(x).then((L) => show(L, x));
    }
    box.mpSet = load;   // pb226: ander nummer terwijl de songtekst op volledig scherm staat: in hetzelfde vak wisselen (dan blijft het volledig scherm)
    load(a);
    return box;
  }
  function nowSec(uid) {
    const a = X.activityOf(uid);
    MP.key = a ? actKey(a) : '';
    if (a) MP.seen = Date.now();
    if (!a) return h('section', { class: 'mp-sec mp-now mp-none', 'data-uid': uid, 'data-nav': 'nu' }, h('h4', { text: 'Nu' }), h('p', { class: 'hint', text: nameOf(uid) + ' luistert nu niets (of laat het niet zien).' }));
    return h('section', { class: 'mp-sec mp-now', 'data-uid': uid, 'data-nav': 'nu' },
      h('div', { class: 'mp-now-h' }, h('h4', { text: a.pl === false ? 'Gepauzeerd' : 'Luistert nu naar' })),
      X.trackCard(a, uid), lyricsBox(a));
  }

  /* ---------- pb224: songtekst in een zwevend venster (altijd bovenaan) ----------
     Chrome en Edge: Document Picture-in-Picture. De desktopapp maakt daar zelf een altijd-bovenaan venster van (desktop/shim.js).
     Het venster volgt de persoon: ander nummer = nieuwe songtekst. Het loopt op de klok van het venster zelf, dus ook als Infinitum op de achtergrond staat. */
  const PIP_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor"/></svg>';
  const pipOk = () => { try { return !!window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function' && !(matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches); } catch { return false; } };
  const PIP = { win: null, uid: '', key: '', seen: 0, timer: 0 };
  function pipStyles(d) {
    d.head.querySelectorAll('style[data-inf], link[data-inf]').forEach((n) => n.remove());
    for (const sh of document.styleSheets) {
      try { const st = d.createElement('style'); st.dataset.inf = '1'; st.textContent = [...sh.cssRules].map((r) => r.cssText).join('\n'); d.head.append(st); }
      catch { if (sh.href) { const l = d.createElement('link'); l.dataset.inf = '1'; l.rel = 'stylesheet'; l.href = sh.href; d.head.append(l); } }
    }
    for (const at of ['data-theme', 'data-perf']) { const v = document.documentElement.getAttribute(at); if (v) d.documentElement.setAttribute(at, v); }
    d.documentElement.classList.add('mp-pipdoc');
    const cs = getComputedStyle(document.body);
    Object.assign(d.body.style, { margin: '0', color: cs.color, fontFamily: cs.fontFamily });
  }
  function pipPaint() {
    const w = PIP.win; if (!w || w.closed) return;
    const a = X.activityOf(PIP.uid);
    PIP.key = a ? actKey(a) : '';
    if (a) PIP.seen = Date.now();
    w.document.title = a ? a.t + ' – ' + a.a : 'Songtekst · ' + nameOf(PIP.uid);
    const body = h('div', { class: 'mp-pipv mp-now', 'data-uid': PIP.uid },
      a ? lyricsBox(a, PIP.uid, (f) => w.requestAnimationFrame(f), { pip: true, win: w }) : h('p', { class: 'hint mp-pip-none', text: nameOf(PIP.uid) + ' luistert nu niets (of laat het niet zien).' }));
    w.document.body.replaceChildren(body);
  }
  async function openPip(uid) {
    try {
      if (PIP.win && !PIP.win.closed && PIP.uid === uid) { PIP.win.focus?.(); return; }
      const w = (PIP.win && !PIP.win.closed) ? PIP.win : await window.documentPictureInPicture.requestWindow({ width: 420, height: 560 });
      PIP.win = w; PIP.uid = uid;
      pipStyles(w.document);
      pipPaint();
      w.clearInterval(PIP.timer);
      PIP.timer = w.setInterval(() => {   // klok van het venster zelf: loopt door als Infinitum op de achtergrond staat
        const a = X.activityOf(PIP.uid), k = a ? actKey(a) : '';
        if (a) PIP.seen = Date.now();
        else if (PIP.key && Date.now() - PIP.seen < 45000) return;
        if (k !== PIP.key) pipPaint();
      }, 2000);
      w.addEventListener('pagehide', () => { if (PIP.win === w) PIP.win = null; });
    } catch (e) { toast('Het zwevende venster kon niet open: ' + (e?.message || e)); }
  }

  /* ---------- statistieken ---------- */
  const bar = (pct) => h('span', { class: 'mp-bar' }, h('i', { style: 'width:' + Math.max(1.5, Math.min(100, pct)).toFixed(1) + '%' }));
  function listSec(id, title, items, row, empty) {
    const all = MP.more[id];
    const shown = all ? items : items.slice(0, SHOW);
    return h('section', { class: 'mp-sec', 'data-nav': id }, h('h4', { text: title }),
      items.length ? h('ol', { class: 'mp-list' }, shown.map(row)) : h('p', { class: 'hint', text: empty }),
      items.length > SHOW ? h('button', { class: 'ghost sm', type: 'button', text: all ? 'Minder tonen' : 'Toon meer (' + items.length + ')', onclick: () => { MP.more[id] = !all; paint(); } }) : null);
  }
  function clockSec(c) {
    const hmax = Math.max(1, ...c.hours), wmax = Math.max(1, ...c.week);
    if (!c.hours.some(Boolean)) return null;
    const peak = c.hours.indexOf(Math.max(...c.hours)), wpeak = c.week.indexOf(Math.max(...c.week));
    // het uur waarin we nu zitten, in een eigen kleur. De server telt de uren in Nederlandse tijd, dus hier ook
    let now = -1; try { now = Number(new Intl.DateTimeFormat('nl-NL', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Amsterdam' }).format(new Date())) % 24; } catch (e) { now = new Date().getHours(); }
    return h('section', { class: 'mp-sec', 'data-nav': 'clock' }, h('h4', { text: 'Luisterklok' }),
      h('p', { class: 'hint', text: 'Het meest rond ' + String(peak).padStart(2, '0') + ':00, en op ' + ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'][wpeak] + '. Groen is het uur van nu.' }),
      h('div', { class: 'mp-clock', role: 'img', 'aria-label': 'Luistertijd per uur van de dag' }, c.hours.map((v, i) => h('span', { class: 'mp-cb' + (i === peak ? ' top' : '') + (i === now ? ' now' : ''), title: String(i).padStart(2, '0') + ':00 · ' + fmtTime(v) + (i === now ? ' · nu' : '') }, h('i', { style: 'height:' + Math.round(v / hmax * 100) + '%' })))),
      h('div', { class: 'mp-clock-x' }, ['0', '6', '12', '18', '23'].map((t) => h('small', { text: t }))),
      h('div', { class: 'mp-week', role: 'img', 'aria-label': 'Luistertijd per dag van de week' }, c.week.map((v, i) => h('div', { class: 'mp-wd' + (i === wpeak ? ' top' : '') }, h('small', { text: DAYS[i] }), bar(v / wmax * 100), h('small', { class: 'mp-wv', text: fmtTime(v) })))));
  }
  // pb228: fragment van 30 seconden: afspeelknop op de plek van het nummer of de hoes (muis erboven), en klikken/tikken op de regel speelt het ook
  const pvB = (t, ar) => (X.pvBtn && t && ar ? X.pvBtn({ t, a: ar }, 'pv-list') : null);
  // pb229: hoesje bij een nummer. Bekend (recent geluisterd) of anders opgezocht bij iTunes; tot die er is een muzieknootje
  function artFor(t, ar, known) {
    const ph = h('span', { class: 'mp-art mp-noart', text: '♪' });
    const rec = known || ((MP.data && MP.data.recent) || []).find((r) => r.art && r.title === t && r.artist === ar)?.art || '';
    const apple = () => (X.trackArt && t && ar ? X.trackArt(t, ar).then((u) => put(u, true)).catch(() => {}) : null);
    const put = (u, fromApple) => {
      if (!artOk(u) || !ph.parentNode) return;
      const img = h('img', { class: 'mp-art', src: u, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
      img.addEventListener('error', () => { if (!img.parentNode) return; img.replaceWith(ph); if (!fromApple) apple(); }, { once: true });   // pb231: bekende hoes laadt niet: die van Apple
      ph.replaceWith(img);
    };
    if (rec) Promise.resolve(rec).then((u) => put(u, false));
    else if (ART_SEEN) { ph.mpLook = apple; setTimeout(() => { if (ph.isConnected && ph.mpLook) ART_SEEN.observe(ph); else if (ph.mpLook) { ph.mpLook = null; apple(); } }, 0); }   // pb257: pas opzoeken als hij (bijna) in beeld komt
    else apple();
    return ph;
  }
  const ART_SEEN = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { ART_SEEN.unobserve(e.target); const f = e.target.mpLook; e.target.mpLook = null; if (f) f(); } }, { rootMargin: '300px' }) : null;
  function pvRow(li) {
    const b = li.querySelector('.pv-btn');
    if (!b) return li;
    li.classList.add('pv-row');
    li.addEventListener('click', (e) => { if (!e.target.closest('a, button')) b.click(); });
    return li;
  }
  // pb235: icoontje per hoofdgenre (zelfde namen als de server, lib/musicstats222.js MAIN). [kleurtint, svg-paden]. Geen icoon? Dan een vierkantje met de naam erin.
  const GENRE_IC = {
    'pop': [320, '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>'],
    'k-pop': [290, '<path d="M12 3l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.3 6.8 19l1-5.8L3.6 9.1l5.8-.8z"/>'],
    'rock': [8, '<path d="M20.5 3.5L12.6 11.4M18.8 2.2l3 3"/><path d="M12.6 11.4c-1.4-1.3-3.7-1.2-4.9.3l-.8 1c-.5.6-1.4.8-2.1.5-1.7-.6-3 1.6-1.7 2.9l3.7 3.7c1.3 1.3 3.5 0 2.9-1.7-.3-.7-.1-1.6.5-2.1l1-.8c1.5-1.2 1.6-3.5.4-4.8z"/><circle cx="9" cy="15" r="1"/>'],
    'metal': [0, '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'],
    'hiphop/rap': [40, '<rect x="2" y="8" width="20" height="12" rx="2"/><circle cx="7" cy="14" r="3"/><circle cx="17" cy="14" r="3"/><path d="M10.5 11h3M6 8V4.5h12V8"/>'],
    'r&b/soul': [345, '<path d="M12 20s-7-4.4-9-9a4.5 4.5 0 0 1 9-3 4.5 4.5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>'],
    'dance': [265, '<circle cx="12" cy="13" r="7.5"/><path d="M12 2v3.5M4.5 13h15M12 5.5c-2.6 2-2.6 13 0 15M12 5.5c2.6 2 2.6 13 0 15M6 9h12M6 17h12"/>'],
    'punk': [150, '<path d="M8 16L18.5 5.5a2 2 0 0 1 2.8 2.8L10.5 19"/><path d="M5.5 20.5a2.5 2.5 0 1 1 3-3.9"/>'],
    'elektronisch': [190, '<path d="M2 12h3l2-6 3 12 3-15 3 15 2-6h4"/>'],
    'alternatief': [220, '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 5.5A6.5 6.5 0 0 0 5.5 12"/>'],
    'latin': [25, '<ellipse cx="7.5" cy="7" rx="3.8" ry="4.8" transform="rotate(-20 7.5 7)"/><path d="M9.3 11.6L11.5 21"/><ellipse cx="16.5" cy="7" rx="3.8" ry="4.8" transform="rotate(20 16.5 7)"/><path d="M14.7 11.6L12.5 21"/>'],
    'reggae/afro': [100, '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v11c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4.5 9.5L8 19M19.5 9.5L16 19M12 9v11"/>'],
    'nederlandstalig': [18, '<path d="M12 13c-3.3 0-5-2.5-5-6V4l2.5 2L12 3l2.5 3L17 4v3c0 3.5-1.7 6-5 6zM12 13v8"/><path d="M12 18c-1.5-2-3.5-3-6-3 0 2.5 2.5 4 6 4M12 18c1.5-2 3.5-3 6-3 0 2.5-2.5 4-6 4"/>'],
    'schlager': [48, '<path d="M5 9h10v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M8.5 12.5v5M11.5 12.5v5"/><path d="M5 9a2.5 2.5 0 0 1 2.5-4 3 3 0 0 1 5 0A2.5 2.5 0 0 1 15 9"/>'],
    'jazz': [35, '<path d="M2.5 9.5v5M2.5 12H13l7-5.5v11L13 12"/><path d="M6.5 12V8.5M9.5 12V8.5"/>'],
    'klassiek': [28, '<path d="M12 2v6M10.5 2h3"/><path d="M12 8c-2 0-3.5 1-3.5 3 0 1 .8 1.5.8 2.5S8 15 8 17c0 2.5 2 4 4 4s4-1.5 4-4c0-2-1.3-2.5-1.3-3.5S15.5 12 15.5 11c0-2-1.5-3-3.5-3z"/><path d="M10.5 15.5h3"/>'],
    'country': [30, '<path d="M2 15c2 3.2 18 3.2 20 0"/><path d="M6 15.6c0-4 1-9.1 3.5-9.1 1 0 1.5 1 2.5 1s1.5-1 2.5-1c2.5 0 3.5 5.1 3.5 9.1"/>'],
    'singer-songwriter': [200, '<path d="M4 3.5h10v17H4zM7 8h4M7 11h4M7 14h2.5"/><path d="M18.5 4.5l2 2-6 6h-2v-2z"/>'],
    'folk': [90, '<circle cx="9" cy="15" r="6"/><circle cx="9" cy="15" r="2"/><path d="M13.2 10.8L21 3M19 2l3 3"/>'],
    'blues': [215, '<rect x="2" y="8" width="20" height="8" rx="2"/><path d="M2 12h20M6 12v4M10 12v4M14 12v4M18 12v4"/>'],
    'soundtrack': [250, '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 9l1-4.5 16.5-2L21 7z"/><path d="M8.5 4.2l1.8 4.3M13.8 3.6l1.8 4.3"/>'],
    'christelijk': [45, '<path d="M12 3v18M7 8h10"/>'],
    'kindermuziek': [170, '<path d="M12 15c-3.5 0-6-3-6-6.5S8.7 2 12 2s6 3 6 6.5S15.5 15 12 15z"/><path d="M11 15l1 1.5 1-1.5M12 16.5c0 2 2 2.5 1 5.5"/>'],
    'cabaret': [55, '<path d="M4 5c5 2 11 2 16 0v6a8 8 0 0 1-16 0z"/><path d="M8 10h2M14 10h2M9 14c1.5 1.5 4.5 1.5 6 0"/>'],
  };
  function genreIcon(name) {
    const ic = GENRE_IC[String(name || '').trim().toLowerCase()];
    if (!ic) return h('span', { class: 'mp-gi mp-gi-txt', 'aria-hidden': 'true' }, h('span', { lang: 'nl', text: name }));   // geen icoon: een vierkantje met de naam erin
    return h('span', { class: 'mp-gi', style: '--gh:' + ic[0], 'aria-hidden': 'true',
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ic[1] + '</svg>' });
  }
  /* ---------- pb238: YouTube-muziekvideo's ----------
     Wat iemand via de extensie op youtube.com / YouTube Music kijkt (activity.u = de watch-link) staat in een eigen blok: nu aan het kijken,
     meest bekeken en recent bekeken. De afspeelknop opent een klein venstertje met de video (youtube-nocookie) en springt naar een stukje
     midden in de video (meestal het refrein; YouTube geeft niet door welk stukje het meest bekeken is). Er speelt er altijd maar één, en een
     gewoon fragment van 30 seconden zet de video stil (en andersom). */
  const YT_LINK = /^https:\/\/(?:www|music)\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/;
  const ytIdOf = (a) => { const m = a && typeof a.u === 'string' ? a.u.match(YT_LINK) : null; return m ? m[1] : ''; };
  const actKey = (a) => { const v = ytIdOf(a); return v ? 'yt:' + v : a.t + '|' + a.a; };   // pb245
  const ytThumb = (id) => 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
  const YTP = { items: new Map(), ids: new Set(), ad: 0, el: null, id: '', frame: null, dur: 0, seeked: false, timer: 0, t: -1, at: 0, state: -1, vid: '', vt: '', va: '', told: false, n: 0, wait: 0 };
  const YT_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" fill="currentColor"/></svg>';
  const YT_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>';
  function ytLook() {
    document.querySelectorAll('.yt-pv').forEach((b) => {
      const on = !!YTP.id && b.dataset.yt === YTP.id;
      if (b._on === on) return; b._on = on;
      b.classList.toggle('on', on); b.innerHTML = on ? YT_STOP : YT_PLAY;
      const t = on ? 'Video-preview sluiten' : 'Op YouTube bekijken'; b.title = t; b.setAttribute('aria-label', t);
    });
  }
  function ytClose(keep) {   // keep === true: er komt meteen een andere video (je status niet eerst wissen)
    clearInterval(YTP.timer); YTP.timer = 0;
    if (YTP.el) YTP.el.remove();
    if (YTP.told && keep !== true) X.ownVideo?.(null);   // pb240: je muziekstatus weer weg
    Object.assign(YTP, { el: null, frame: null, id: '', dur: 0, seeked: false, list: '', t: -1, at: 0, state: -1, vid: '', vt: '', va: '', told: false, n: 0, wait: 0 });
    ytLook();
  }
  /* pb242: de speler vertelt pas waar hij is (infoDelivery) na een 'listening'-bericht. Eén keer bij het laden wordt soms gemist (de speler is
     dan nog niet klaar), en dan wisten we nooit waar de video was: blijven sturen tot hij antwoordt. */
  function ytHello(frame, id, heard) {
    let n = 0;
    const go = () => { if (heard() || !frame.isConnected || ++n > 30) return; try { frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id, channel: 'widget' }), '*'); } catch {} setTimeout(go, 400); };
    go();
  }
  const ytCmd = (func, args) => { try { YTP.frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: args || [] }), '*'); } catch {} };
  // een willekeurig stukje midden in de video (30-55%): daar zit meestal het refrein
  const ytStart = (d) => Math.max(0, Math.floor(d * (0.3 + Math.random() * 0.25)));
  const YT_ORIGIN = /^https:\/\/www\.youtube(-nocookie)?\.com$/;
  const ytInfo = (e) => { if (!YT_ORIGIN.test(e.origin)) return null; let j = null; try { j = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return null; } const info = j && j.info; return info && typeof info === 'object' ? info : null; };
  addEventListener('message', (e) => {
    if (!YTP.frame || e.source !== YTP.frame.contentWindow) return;
    const info = ytInfo(e); if (!info) return;
    YTP.heard = true;
    /* pb245: tijdens een advertentie geeft de speler de gegevens van de advertentie door (een andere video, een andere lengte, de tijd in de
       advertentie). Die negeren we: anders wisselde je status steeds tussen advertentie en video, en kreeg de ander telkens een nieuwe video
       (met weer een advertentie, en daarna zwart). Titels komen van je afspeellijst of van de video zelf, niet van de speler. */
    const vd = info.videoData && typeof info.videoData === 'object' ? info.videoData : null;
    const vId = vd && typeof vd.video_id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(vd.video_id) ? vd.video_id : '';
    if (vId && !YTP.ids.has(vId)) { YTP.ad = Date.now(); return; }
    if (vId && vId !== (YTP.vid || YTP.id)) {   // afspeellijst: volgende video
      Object.assign(YTP, { vid: vId, t: 0, dur: 0 });
      const it = YTP.items.get(vId); YTP.vt = it ? it.title : ''; YTP.va = it ? it.channel : '';
      const tb = YTP.el?.querySelector('.ytp-t b'), sm = YTP.el?.querySelector('.ytp-t small');
      if (it && tb) { tb.textContent = it.title || ''; if (sm) sm.textContent = String(it.channel || '').replace(/ - Topic$/, ''); }
    } else if (vId) YTP.vid = vId;
    const d = Number(info.duration);
    if (d > 0) { if (YTP.dur > 0 && d < YTP.dur - 3) { YTP.ad = Date.now(); return; } YTP.dur = Math.max(YTP.dur, d); }   // korter dan de video: advertentie
    if (Number.isFinite(Number(info.currentTime))) { YTP.t = Number(info.currentTime); YTP.at = Date.now(); }   // pb240: voor je muziekstatus
    if (info.playerState !== undefined) { const was = YTP.state; YTP.state = Number(info.playerState); if (was !== YTP.state && (YTP.state === 1 || YTP.state === 2)) ytTell(); if (YTP.state === 1 && was !== 1) ytNoCc(ytCmd); }
    if (!YTP.seeked && YTP.dur > 20 && Date.now() - (YTP.ad || 0) > 2500) { YTP.seeked = true; ytCmd('seekTo', [ytStart(YTP.dur), true]); ytCmd('playVideo'); }
  });
  // pb245: geen ondertiteling (het is muziek)
  const ytNoCc = (cmd) => { cmd('unloadModule', ['captions']); cmd('unloadModule', ['cc']); };
  addEventListener('inf-pv', () => ytClose());   // een gewoon fragment start: video dicht
  /* pb248: geen speler in Infinitum meer (zwaar, advertenties, zwart beeld): YouTube opent in je browser. Een stukje uit een video springt
     ongeveer naar het midden (meestal het refrein); een video uit een afspeellijst opent met de afspeellijst erbij. */
  function ytOpen(v, durMs, opt) {
    opt = opt || {};
    X.pvStop?.();
    const known = !opt.full && Number(durMs) > 20000 ? Math.round(durMs / 1000) : 0;
    const url = 'https://www.youtube.com/watch?v=' + v.id + (opt.list ? '&list=' + encodeURIComponent(opt.list) : '') + (known ? '&t=' + ytStart(known) + 's' : '');
    window.open(url, '_blank', 'noopener');
  }
  /* pb240: waar hoort het venstertje? Bovenop: in het open (modale) venster of in volledig scherm, anders gewoon op de pagina.
     Verplaatsen zonder dat de video opnieuw begint (moveBefore, Chrome/Edge); kan dat niet, dan verder op dezelfde plek in de video. */
  function fwTarget(el) {
    const modal = [...document.querySelectorAll('dialog[open]')].filter((d) => { try { return d.matches(':modal'); } catch { return false; } }).pop();
    const fs = document.fullscreenElement && document.fullscreenElement !== document.body && !el.contains(document.fullscreenElement) ? document.fullscreenElement : null;
    return fs || modal || document.body;
  }
  const fwMove = (el, target) => { if (typeof target.moveBefore === 'function' && el.isConnected) { try { target.moveBefore(el, null); return true; } catch {} } return false; };
  function ytHome() {
    const el = YTP.el; if (!el) return;
    const target = fwTarget(el);
    if (el.parentNode === target || fwMove(el, target)) return;
    const t = YTP.t > 0 ? Math.floor(YTP.t + (YTP.state === 1 ? (Date.now() - YTP.at) / 1000 : 0)) : 0;
    target.append(el);
    if (t > 0 && YTP.frame) { YTP.seeked = true; YTP.frame.src = YTP.base + '&start=' + t; }
  }
  // pb240: wat er speelt doorgeven als je muziekstatus (telt ook mee in je statistieken; zie lastfm.js ownVideo)
  function ytTell() {
    if (!YTP.el || !X.ownVideo || !(YTP.state === 1 || YTP.state === 2 || YTP.state === 3)) return;
    if (!(YTP.dur > 0) && !YTP.told && ++YTP.wait < 8) return;
    if (Date.now() - (YTP.ad || 0) < 3000) return;   // pb245: er loopt een advertentie: je status laten zoals hij was   // pb244: eerst de lengte afwachten (max. een paar tellen), zodat de ander meteen op de goede plek begint
    const playing = YTP.state !== 2, t = YTP.t > 0 ? YTP.t + (YTP.state === 1 ? (Date.now() - YTP.at) / 1000 : 0) : 0;
    const same = !YTP.vid || YTP.vid === YTP.id;
    X.ownVideo({ id: YTP.vid || YTP.id, title: (same ? YTP.v?.title : YTP.vt) || 'YouTube-video', artist: (same ? YTP.v?.artist : YTP.va) || 'YouTube',
      d: YTP.dur > 0 ? YTP.dur * 1000 : 0, p: t * 1000, pl: playing });
    YTP.told = true;
  }
  /* pb240: slepen aan de kop; de plek wordt onthouden.
     pb241: alles in app-pixels (GUI-schaal via CSS zoom, zie js/zoom.js): eerst werd de breedte in schermpixels gezet, waardoor het
     venstertje bij elke sleep kleiner werd (schaal onder 100%) of groter, tot buiten beeld (boven 100%). */
  const YTP_POS = 'inf-ytp-pos', LYP_POS = 'inf-lyp-pos';
  function fwPut(el, x, y) {
    const w = el.offsetWidth, hh = el.offsetHeight;   // zonder de openingsanimatie (scale) en al in app-pixels
    if (!el.style.width) el.style.width = w + 'px';   // telefoon: links+rechts vast in de css; bij een vaste plek houdt hij zijn breedte
    const cx = Math.max(6, Math.min(x, zvw() - w - 6)), cy = Math.max(6, Math.min(y, zvh() - hh - 6));
    Object.assign(el.style, { left: cx + 'px', top: cy + 'px', right: 'auto', bottom: 'auto' });
  }
  function fwPlace(el, key) {
    el.addEventListener('animationend', () => { el.style.animation = 'none'; }, { once: true });   // de openingsanimatie maar één keer (niet opnieuw na slepen of verhuizen)
    let pos = null; try { pos = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
    requestAnimationFrame(() => { if (el.isConnected) fwPut(el, pos.x * zvw(), pos.y * zvh()); });
  }
  addEventListener('resize', () => [YTP.el, LYP.el].forEach((el) => { if (el && el.style.left) { const r = zrect(el); fwPut(el, r.left, r.top); } }));
  let fwZ = 2147482000;
  function fwDrag(el, key) {
    const head = el.querySelector('.ytp-h');
    el.addEventListener('pointerdown', () => { el.style.zIndex = String(++fwZ); }, true);   // aangeraakt venstertje bovenop
    head.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('a, button')) return;
      e.preventDefault();
      const r = zrect(el), dx = zp(e.clientX) - r.left, dy = zp(e.clientY) - r.top;
      el.classList.add('drag');
      try { head.setPointerCapture(e.pointerId); } catch {}
      const move = (ev) => fwPut(el, zp(ev.clientX) - dx, zp(ev.clientY) - dy);
      const up = () => {
        head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); head.removeEventListener('pointercancel', up);
        el.classList.remove('drag');
        const q = zrect(el); try { localStorage.setItem(key, JSON.stringify({ x: q.left / zvw(), y: q.top / zvh() })); } catch {}
      };
      head.addEventListener('pointermove', move); head.addEventListener('pointerup', up); head.addEventListener('pointercancel', up);
    });
  }
  /* pb241: songtekst in een los venstertje op de pagina, net als de YouTube-video: versleepbaar, blijft staan op andere pagina's van
     Infinitum en volgt de persoon (ander nummer = nieuwe songtekst; zie stage). Alleen het kruisje sluit hem. */
  const LYP_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h7"/></svg>';
  const LYP = { el: null, uid: '', timer: 0 };
  function lypClose() {
    clearInterval(LYP.timer); LYP.timer = 0;
    if (LYP.el) LYP.el.remove();
    Object.assign(LYP, { el: null, uid: '' });
  }
  function lypOpen(uid) {
    if (LYP.el && LYP.uid === uid) { lypHome(); return; }
    lypClose();
    const el = h('div', { class: 'ytp lyp', role: 'dialog', 'aria-label': 'Songtekst' },
      h('div', { class: 'ytp-h' },
        h('span', { class: 'ytp-t' }, h('b', { text: 'Songtekst' }), h('small', { text: nameOf(uid) })),
        h('button', { class: 'icon-btn ytp-x', type: 'button', 'aria-label': 'Sluiten', title: 'Sluiten', html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>', onclick: lypClose })),
      h('div', { class: 'lyp-v' }, stage(uid, { onClose: lypClose })));
    Object.assign(LYP, { el, uid });
    lypHome();
    fwPlace(el, LYP_POS); fwDrag(el, LYP_POS);
    LYP.timer = setInterval(lypHome, 1000);
  }
  function lypHome() {
    const el = LYP.el; if (!el) return;
    const target = fwTarget(el);
    if (el.parentNode !== target && !fwMove(el, target)) target.append(el);
  }
  function ytBtn(v, durMs, cls) {
    const b = h('button', { class: 'pv-btn yt-pv' + (cls ? ' ' + cls : ''), type: 'button', 'data-yt': v.id });
    b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); ytOpen(v, durMs); });
    b._on = null; requestAnimationFrame(ytLook);
    return b;
  }
  const ytThumbEl = (v, durMs, big) => h('span', { class: 'mp-artw mp-ytw' + (big ? ' big' : '') },
    h('img', { class: 'mp-yti', src: ytThumb(v.id), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }), ytBtn(v, durMs));
  /* ---------- pb246: wat iemand op YouTube kijkt: alleen het plaatje ----------
     Eerst liep hier de video zelf mee (zonder geluid, gelijk met die persoon). Dat maakte alles zwaar en gaf steeds advertenties en zwart beeld.
     Nu: de miniatuur met het tijdstip; klik je erop, dan gaat YouTube open op ongeveer de plek waar die persoon nu is (daarna loopt het niet meer mee). */
  const mmss = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)), hh = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, '0'); return hh ? hh + ':' + String(m).padStart(2, '0') + ':' + sec : m + ':' + sec; };
  function ytLive(x, uid, vid) {
    const at = () => { const now = X.activityOf(uid), cur = now && ytIdOf(now) === vid ? now : x; return { cur, p: X.posOf ? X.posOf(uid, cur) : null }; };
    const url = (p) => 'https://www.youtube.com/watch?v=' + vid + (p !== null && p >= 3000 ? '&t=' + Math.floor(p / 1000) + 's' : '');
    const time = h('span', { class: 'mp-ylv-t' });
    const link = h('a', { class: 'mp-ylv-v mp-ylv-card', href: url(null), target: '_blank', rel: 'noopener', title: 'Op YouTube openen, op ongeveer hetzelfde tijdstip' },
      h('img', { src: ytThumb(vid).replace('mqdefault', 'hqdefault'), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
      h('span', { class: 'mp-ylv-go', html: YT_PLAY + '<span>Bekijk op YouTube</span>' }), time);
    const wrap = h('div', { class: 'mp-ylv' }, link);
    const upd = () => {
      const { cur, p } = at(), paused = cur.pl === false;
      link.href = url(p);
      time.textContent = p === null ? '' : (paused ? 'Gepauzeerd · ' : '') + mmss(p) + (Number(cur.d) > 0 ? ' / ' + mmss(Number(cur.d)) : '');
      time.hidden = p === null;
      wrap.classList.toggle('paused', paused);
    };
    link.addEventListener('pointerdown', upd);   // het tijdstip van nu, niet van een seconde geleden
    link.addEventListener('click', (e) => { e.stopPropagation(); upd(); });
    wrap._fresh = () => {};   // lastfm.js (Tonen in een gesprek): er is geen video meer die opnieuw moet laden
    upd();
    let seen = false, n = 0;
    const iv = setInterval(() => { if (!wrap.isConnected) { if (seen || ++n > 20) clearInterval(iv); return; } seen = true; upd(); }, 1000);
    return wrap;
  }

  /* ---------- pb239: YouTube-afspeellijst op je muziekprofiel ----------
     Link plakken (openbaar of verborgen); de server haalt de video's op (lib/ytlist239.js). Afspelen gaat in het venstertje rechtsonder,
     met de hele afspeellijst erin (volgende/vorige, of in willekeurige volgorde). Iedereen die je muziekprofiel mag zien, ziet hem ook. */
  const PL_SHOW = 12;
  const SHUF_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>';
  async function plSet(url, refresh) {
    MP.plBusy = true; paint();
    try {
      const r = await pbCall('/api/music-profile', refresh ? { action: 'playlist_refresh' } : { action: 'playlist', url });
      if (MP.data) MP.data.playlist = r.playlist || null;
      MP.plEdit = false;
      toast(refresh ? 'Afspeellijst opnieuw opgehaald.' : r.playlist ? 'Afspeellijst gekoppeld: ' + r.playlist.title : 'Afspeellijst weggehaald.');
    } catch (e) { toast(e?.status === 404 ? 'Afspeellijsten werken pas na de server-update pb239 (PocketBase).' : (e?.message || 'Dat lukte niet.')); }
    finally { MP.plBusy = false; paint(); }
  }
  function plForm(pl) {
    const inp = h('input', { class: 'inp mp-pl-in', type: 'url', placeholder: 'https://www.youtube.com/playlist?list=…', 'aria-label': 'Link naar je YouTube-afspeellijst', value: '' });
    const go = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } plSet(v); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    return h('div', { class: 'mp-pl-form' },
      h('div', { class: 'mp-pl-row' }, inp, h('button', { class: 'glow sm', type: 'button', text: MP.plBusy ? 'Ophalen…' : 'Koppelen', disabled: !!MP.plBusy, onclick: go }),
        pl ? h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { MP.plEdit = false; paint(); } }) : null),
      h('p', { class: 'hint', text: 'Op YouTube: open je afspeellijst → Delen → Link kopiëren, en plak hem hier. De afspeellijst moet Openbaar of Verborgen zijn (niet Privé). Een automatische mix of Later bekijken kan niet.' }));
  }
  function plSec(d) {
    const pl = d.playlist, me = !!d.me;
    if (!pl && !me) return null;
    const head = h('h4', { class: 'mp-yth' }, h('span', { class: 'mp-ytlogo', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#f00"/><path d="M10 8.8l5.6 3.2-5.6 3.2z" fill="#fff"/></svg>' }), me ? 'Mijn YouTube-afspeellijst' : 'YouTube-afspeellijst');
    if (!pl || MP.plEdit) return h('section', { class: 'mp-sec mp-pl', 'data-nav': 'playlist' }, head,
      pl ? null : h('p', { class: 'hint', text: 'Zet je eigen YouTube-afspeellijst op je muziekprofiel. Jij en iedereen die je muziekprofiel mag zien, kunnen hem hier bekijken.' }), plForm(pl));
    const items = pl.items || [], all = MP.more.pl, list = all ? items : items.slice(0, PL_SHOW);
    const play = (v, shuffle) => ytOpen({ id: v.id, title: v.title, artist: v.channel || pl.title }, 0, { full: true, list: pl.list, shuffle, again: true, items: (pl.items || []).map((i) => ({ id: i.id, title: i.title, channel: i.channel || pl.title })) });
    const row = (v, i) => {
      const b = h('button', { class: 'pv-btn yt-pv', type: 'button', 'data-yt': v.id });
      b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); if (YTP.id === v.id) ytClose(); else play(v); });
      b._on = null;
      return pvRow(h('li', { class: 'mp-row mp-yrow mp-plrow' }, h('span', { class: 'mp-rk', text: String(i + 1) }),
        h('span', { class: 'mp-artw mp-ytw' }, h('img', { class: 'mp-yti', src: ytThumb(v.id), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }), b),
        h('span', { class: 'mp-rt' }, h('b', { text: v.title }), h('small', { text: v.channel || '' }))));
    };
    requestAnimationFrame(ytLook);
    return h('section', { class: 'mp-sec mp-pl', 'data-nav': 'playlist' }, head,
      h('div', { class: 'mp-pl-top' },
        h('span', { class: 'mp-artw mp-ytw big' }, items[0] ? h('img', { class: 'mp-yti', src: ytThumb(items[0].id), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null, h('span', { class: 'mp-pl-n', text: fmtN(pl.count || items.length) })),
        h('div', { class: 'mp-rt' }, h('b', { text: pl.title }), h('small', { text: (pl.channel ? pl.channel + ' · ' : '') + fmtN(pl.count || items.length) + ' video’s' }),
          h('div', { class: 'mp-pl-acts' },
            items.length ? h('button', { class: 'glow sm', type: 'button', html: YT_PLAY + '<span>Afspelen</span>', onclick: () => play(items[0]) }) : null,
            items.length > 1 ? h('button', { class: 'ghost sm', type: 'button', html: SHUF_IC + '<span>Willekeurig</span>', onclick: () => play(items[Math.floor(Math.random() * items.length)], true) }) : null,
            h('a', { class: 'ghost sm mp-pl-yt', href: 'https://www.youtube.com/playlist?list=' + encodeURIComponent(pl.list), target: '_blank', rel: 'noopener', text: 'Op YouTube' })))),
      items.length ? h('ol', { class: 'mp-list' }, list.map(row)) : h('p', { class: 'hint', text: 'Er staan (nog) geen openbare video’s in deze afspeellijst.' }),
      items.length > PL_SHOW ? h('button', { class: 'ghost sm', type: 'button', text: all ? 'Minder tonen' : 'Alles tonen (' + items.length + ')', onclick: () => { MP.more.pl = !all; paint(); } }) : null,
      me ? h('div', { class: 'mp-pl-own' },
        h('button', { class: 'ghost sm', type: 'button', text: MP.plBusy ? 'Bezig…' : 'Opnieuw ophalen', disabled: !!MP.plBusy, title: 'Nieuwe video’s in je afspeellijst ophalen (gebeurt ook vanzelf, twee keer per dag)', onclick: () => plSet('', true) }),
        h('button', { class: 'ghost sm', type: 'button', text: 'Andere afspeellijst', onclick: () => { MP.plEdit = true; paint(); } }),
        h('button', { class: 'ghost sm danger', type: 'button', text: 'Weghalen', disabled: !!MP.plBusy, onclick: () => { if (confirm('Je afspeellijst van je muziekprofiel halen?')) plSet(''); } })) : null);
  }

  function ytSec(d) {
    const a = X.activityOf(MP.uid), nowId = ytIdOf(a), vids = d.videos || [], rec = d.videos_recent || [];
    if (!nowId && !vids.length && !rec.length) return null;
    const row = (v, meta) => pvRow(h('li', { class: 'mp-row mp-yrow' }, ytThumbEl(v), h('span', { class: 'mp-rt' }, h('b', { text: v.title }), h('small', { text: v.artist })), h('span', { class: 'mp-rn', text: meta })));
    return h('section', { class: 'mp-sec mp-yt', 'data-nav': 'youtube' },
      h('h4', { class: 'mp-yth' }, h('span', { class: 'mp-ytlogo', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#f00"/><path d="M10 8.8l5.6 3.2-5.6 3.2z" fill="#fff"/></svg>' }), 'YouTube-muziekvideo’s'),
      nowId ? h('div', { class: 'mp-ynow' }, ytThumbEl({ id: nowId, title: a.t, artist: a.a }, a.d, true),
        h('div', { class: 'mp-rt' }, h('small', { class: 'mp-ylive', text: a.pl === false ? 'Gepauzeerd' : 'Kijkt nu' }), h('b', { text: a.t }), h('small', { text: a.a }))) : null,
      vids.length ? h('h5', { class: 'mp-ysub', text: 'Meest bekeken' }) : null,
      vids.length ? h('ol', { class: 'mp-list' }, vids.slice(0, MP.more.yt ? 99 : SHOW).map((v) => row(v, fmtN(v.n) + '× · ' + fmtTime(v.ms)))) : null,
      vids.length > SHOW ? h('button', { class: 'ghost sm', type: 'button', text: MP.more.yt ? 'Minder tonen' : 'Toon meer (' + vids.length + ')', onclick: () => { MP.more.yt = !MP.more.yt; paint(); } }) : null,
      rec.length ? h('h5', { class: 'mp-ysub', text: 'Recent bekeken' }) : null,
      rec.length ? h('ol', { class: 'mp-list' }, rec.map((v) => row(v, ago(v.at)))) : null,
      h('p', { class: 'hint', text: 'Muziekvideo’s die via de Infinitum-extensie op YouTube of YouTube Music bekeken zijn. De afspeelknop laat een stukje uit het midden zien.' }));
  }

  /* ---------- pb268: als DJ gedraaid (Serato DJ, rekordbox via de desktopapp) ----------
     Apart: telt wel mee in de luistertijd, het aantal nummers en de luisterklok, niet bij artiesten, nummers, genres, recent en de smaakmatch. */
  const DJN = { serato: 'Serato DJ', rekordbox: 'rekordbox' };
  function djSec(d) {
    const a = X.activityOf(MP.uid), live = a && DJN[a.dj] ? a : null, top = d.dj || [], rec = d.dj_recent || [];
    if (!live && !top.length && !rec.length) return null;
    const row = (x, meta) => pvRow(h('li', { class: 'mp-row' }, h('span', { class: 'mp-artw' }, artFor(x.title, x.artist, x.art), pvB(x.title, x.artist)),
      h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist })), h('span', { class: 'mp-rn', text: meta })));
    return h('section', { class: 'mp-sec mp-dj', 'data-nav': 'dj' },
      h('h4', { class: 'mp-yth' }, h('span', { class: 'mp-djlogo', 'aria-hidden': 'true', text: '\u{1F3A7}' }), 'Gedraaid als DJ'),
      live ? h('div', { class: 'mp-djnow' }, h('small', { class: 'mp-ylive', text: 'Draait nu in ' + DJN[live.dj] }), h('b', { text: live.t }), h('small', { text: live.a })) : null,
      top.length ? h('h5', { class: 'mp-ysub', text: 'Meest gedraaid' }) : null,
      top.length ? h('ol', { class: 'mp-list' }, top.slice(0, MP.more.dj ? 99 : SHOW).map((x) => row(x, fmtN(x.n) + '× · ' + fmtTime(x.ms)))) : null,
      top.length > SHOW ? h('button', { class: 'ghost sm', type: 'button', text: MP.more.dj ? 'Minder tonen' : 'Toon meer (' + top.length + ')', onclick: () => { MP.more.dj = !MP.more.dj; paint(); } }) : null,
      rec.length ? h('h5', { class: 'mp-ysub', text: 'Recent gedraaid' }) : null,
      rec.length ? h('ol', { class: 'mp-list' }, rec.map((x) => row(x, ago(x.at) + (DJN[x.app] ? ' · ' + DJN[x.app] : '')))) : null,
      h('p', { class: 'hint', text: 'Nummers die in Serato DJ of rekordbox gedraaid zijn (met de desktopapp). Ze tellen mee in de luistertijd, het aantal nummers en de luisterklok, maar niet bij artiesten, nummers, genres, recent en de smaakmatch.' }));
  }

  /* ---------- pb238: smaakmatch op artiesten, genres en nummers; luistermoment apart ---------- */
  const CLOCK_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  function matchSec(m) {
    if (!m.parts) return h('section', { class: 'mp-sec mp-match', 'data-nav': 'match' }, h('h4', { text: 'Smaakmatch met jou' }),   // oude server
      h('div', { class: 'mp-mt' }, h('b', { class: 'mp-mpct', text: m.pct + '%' }), bar(m.pct)),
      h('p', { class: 'hint', text: m.shared_count ? 'Jullie luisteren allebei naar ' + m.shared_count + (m.shared_count === 1 ? ' artiest' : ' artiesten') + '.' : 'Nog geen gedeelde artiesten.' }),
      m.shared.length ? h('div', { class: 'mp-chips' }, m.shared.map((n) => h('span', { class: 'mp-chip', text: n }))) : null);
    const part = (lab, v) => h('div', { class: 'mp-mp' + (v == null ? ' none' : '') }, h('small', { text: lab }), v == null ? h('span', { class: 'mp-mpn', text: 'nog onbekend' }) : bar(v), h('b', { text: v == null ? '' : v + '%' }));
    const gs = m.genres_shared || [], ts = m.tracks_shared || [], mo = m.moment;
    return h('section', { class: 'mp-sec mp-match', 'data-nav': 'match' }, h('h4', { text: 'Smaakmatch met jou' }),
      h('div', { class: 'mp-mt' }, h('b', { class: 'mp-mpct', text: m.pct + '%' }), bar(m.pct)),
      h('div', { class: 'mp-mparts' }, part('Artiesten', m.parts.artists), part('Genres', m.parts.genres), part('Nummers', m.parts.tracks)),
      m.shared.length ? h('div', { class: 'mp-msub' }, h('small', { text: 'Allebei: ' + m.shared_count + (m.shared_count === 1 ? ' artiest' : ' artiesten') }), h('div', { class: 'mp-chips' }, m.shared.map((n) => h('span', { class: 'mp-chip', text: n })))) : null,
      gs.length ? h('div', { class: 'mp-msub' }, h('small', { text: 'Genres die jullie delen' }), h('div', { class: 'mp-chips' }, gs.map((n) => h('span', { class: 'mp-chip mp-gchip' }, genreIcon(n), n)))) : null,
      ts.length ? h('div', { class: 'mp-msub' }, h('small', { text: 'Nummers die jullie allebei luisteren' }), h('ol', { class: 'mp-list' }, ts.map((x) => pvRow(h('li', { class: 'mp-row' },
        h('span', { class: 'mp-artw' }, artFor(x.title, x.artist), pvB(x.title, x.artist)), h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist }))))))) : null,
      !m.shared.length && !gs.length && !ts.length ? h('p', { class: 'hint', text: 'Nog niets gedeeld.' }) : null,
      h('p', { class: 'hint', text: 'Artiesten tellen het zwaarst, dan genres, dan dezelfde nummers.' }),
      mo ? h('div', { class: 'mp-moment' }, h('span', { class: 'mp-mo-ic', html: CLOCK_IC }),
        h('div', {}, h('b', { text: 'Luistermoment: ' + mo.pct + '%' }),
          h('small', { text: (mo.pct >= 50 ? 'Jullie luisteren vaak op dezelfde momenten' : mo.pct >= 25 ? 'Jullie luisteren soms op dezelfde momenten' : 'Jullie luisteren meestal op andere momenten') + (mo.when ? ', allebei het meest ' + mo.when : '') + '. Telt niet mee voor de smaakmatch.' }))) : null);
  }
  const all257 = (id, l) => (MP.more[id] || l.length <= 25 ? l : l.slice(0, 20));   // pb257: lange lijst: eerst 20 (minder om te tekenen)
  function statsBody() {
    const d = MP.data;
    if (MP.loading && !d) return [h('p', { class: 'hint', text: 'Laden…' })];
    if (MP.err) return [h('p', { class: 'map-err', role: 'alert', text: MP.err })];
    if (!d) return [];
    if (d.hidden) return [h('p', { class: 'hint mp-hidden', text: nameOf(MP.uid) + ' deelt de muziekstatistieken niet met jou.' })];
    const tiles = h('div', { class: 'mp-tiles', 'data-nav': 'overzicht' },
      h('div', { class: 'mp-tile' }, h('b', { text: fmtTime(d.total.ms) }), h('small', { text: 'luistertijd' })),
      h('div', { class: 'mp-tile' }, h('b', { text: fmtN(d.total.n) }), h('small', { text: d.total.n === 1 ? 'nummer' : 'nummers' })),
      h('div', { class: 'mp-tile' }, h('b', { text: fmtN(d.artist_count) }), h('small', { text: d.artist_count === 1 ? 'artiest' : 'artiesten' })));
    const out = [tiles];
    if (d.since) out.push(h('p', { class: 'hint mp-since', text: 'Per artiest, nummer en genre geteld sinds ' + dayText(d.since) + '.' + (d.period === 'all' ? ' Luistertijd en nummers tellen ook alles van daarvoor.' : '') }));
    else out.push(h('p', { class: 'hint mp-since', text: 'Per artiest, nummer en genre wordt vanaf nu geteld. Kom later terug voor de lijstjes.' }));
    const genresSec = (h('section', { class: 'mp-sec', 'data-nav': 'genres' }, h('h4', { text: 'Genres' }),
      d.genres.length ? h('ol', { class: 'mp-list' }, d.genres.map((g) => h('li', { class: 'mp-row mp-g' }, genreIcon(g.name), h('span', { class: 'mp-rt' }, h('b', { text: g.name })), h('span', { class: 'mp-rp' }, h('b', { text: fmtPct(g.pct) }), bar(g.pct))))) : null,
      h('p', { class: 'hint', text: (d.genres_pending ? 'Van ' + d.genres_pending + (d.genres_pending === 1 ? ' artiest' : ' artiesten') + ' worden de genres nog opgezocht. ' : d.genres.length ? '' : 'Nog geen genres bekend. ') + 'Genres komen van Apple Music en MusicBrainz, samengevoegd tot hoofdgenres en verdeeld naar luistertijd.' })));
    if (d.match) out.push(matchSec(d.match));   // pb238
    out.push(genresSec);   // pb257b: genres onder de smaakmatch
    out.push(listSec('artists', 'Meest geluisterde artiesten', d.artists, (x, i) => h('li', { class: 'mp-row' },
      h('span', { class: 'mp-rk', text: String(i + 1) }), h('span', { class: 'mp-rt' }, h('b', { text: x.name }), h('small', { text: fmtN(x.n) + (x.n === 1 ? ' nummer' : ' nummers') + ' · ' + fmtTime(x.ms) })),
      h('span', { class: 'mp-rp' }, h('b', { text: fmtPct(x.pct) }), bar(x.pct))), 'Nog geen artiesten in deze periode.'));
    out.push(listSec('tracks', 'Meest geluisterde nummers', d.tracks, (x, i) => pvRow(h('li', { class: 'mp-row' },
      h('span', { class: 'mp-rk' }, h('span', { class: 'mp-rkn', text: String(i + 1) }), pvB(x.title, x.artist)), artFor(x.title, x.artist), h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist })),
      h('span', { class: 'mp-rn', text: fmtN(x.n) + '× · ' + fmtTime(x.ms) }))), 'Nog geen nummers in deze periode.'));
    // pb257: eerst de gewone muziek (nummers, recent, genres, klok, afspeellijsten), YouTube helemaal onderaan
    const recent = all257('recent', d.recent);
    out.push(h('section', { class: 'mp-sec', 'data-nav': 'recent' }, h('h4', { text: 'Recent geluisterd' }),
      d.recent.length ? h('ol', { class: 'mp-list mp-recent' }, recent.map((r) => pvRow(h('li', { class: 'mp-row' },
        h('span', { class: 'mp-artw' }, artFor(r.title, r.artist, r.art), pvB(r.title, r.artist)),
        h('span', { class: 'mp-rt' }, h('b', { text: r.title }), h('small', { text: r.artist })), h('span', { class: 'mp-rn', text: ago(r.at) }))))) : h('p', { class: 'hint', text: 'Nog niets.' }),
      d.recent.length > recent.length || MP.more.recent ? h('button', { class: 'ghost sm', type: 'button', text: MP.more.recent ? 'Minder tonen' : 'Toon meer (' + d.recent.length + ')', onclick: () => { MP.more.recent = !MP.more.recent; paint(); } }) : null));
    const ck = clockSec(d.clock); if (ck) out.push(ck);
    { const P = X.player ? X.player() : null, sl = P ? (d.me ? P.libSec() : P.sharedSec(d, nameOf(MP.uid), MP.uid)) : null; if (sl) out.push(sl); }   // pb249: Spotify/Apple Music-afspeellijsten
    const dj = djSec(d); if (dj) out.push(dj);   // pb268
    const ys = ytSec(d); if (ys) out.push(ys);   // pb238
    const ps = plSec(d); if (ps) out.push(ps);   // pb239
    if (d.me) out.push(h('section', { class: 'mp-sec mp-own' },
      h('p', { class: 'hint', text: 'Wie dit van je ziet, kies je in Instellingen → Privacy → Muziekprofiel. Wat je nu luistert zie je gewoon bij je muziekstatus.' }),
      h('button', { class: 'ghost sm danger', type: 'button', text: 'Mijn statistieken wissen', onclick: clearMine })));
    return out;
  }
  async function clearMine() {
    if (!confirm('Al je muziekstatistieken per artiest, nummer en genre wissen, en je recent geluisterde nummers? Je totale luistertijd en aantal nummers (de Muziek-badge) blijven staan.')) return;
    try { await pbCall('/api/music-profile', { action: 'clear' }); toast('Je muziekstatistieken zijn gewist.'); load(); } catch (e) { toast(e?.message || 'Wissen lukte niet.'); }
  }
  async function load() {
    const uid = MP.uid, period = MP.period;
    MP.loading = true; MP.err = ''; paint();
    try { const r = await pbCall('/api/music-profile', { uid, period }); if (uid === MP.uid && period === MP.period) MP.data = r; }
    catch (e) { if (uid === MP.uid) MP.err = e?.status === 404 ? 'De statistieken werken pas na de server-update pb222 (PocketBase).' : (e?.message || 'Laden lukte niet.'); }
    finally { if (uid === MP.uid) { MP.loading = false; paint(); } }
  }

  /* ---------- pb229: kopjes om snel naartoe te springen ----------
     Breed scherm: een zijbalk met alle kopjes. Smaller (telefoon): een hamburgermenu rechtsboven. Klikken = de pagina schuift naar dat stuk;
     het kopje van het stuk waar je nu bent licht op. "Nu & songtekst" alleen als die niet al naast de statistieken staat. */
  const NAV = [['nu', 'Nu & songtekst'], ['overzicht', 'Overzicht'], ['match', 'Smaakmatch'], ['genres', 'Genres'], ['artists', 'Artiesten'], ['tracks', 'Nummers'], ['recent', 'Recent'], ['clock', 'Luisterklok'], ['mylists', 'Spotify / Apple Music'], ['dj', 'DJ'], ['youtube', 'YouTube'], ['playlist', 'YouTube-afspeellijst']];   // pb257: zelfde volgorde als de pagina
  const NAV_IC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const twoCols = () => matchMedia('(min-width: 901px)').matches;   // zelfde grens als in styles.css: nu en statistieken naast elkaar
  let navPop = null, navBtn = null, spyRaf = 0;
  const navTarget = (id) => root && root.querySelector('[data-nav="' + id + '"]');
  function navList(onGo) {
    return h('div', { class: 'mp-nav' }, NAV.map(([id, t]) => h('button', { class: 'mp-navi', type: 'button', 'data-go': id, text: t, onclick: () => { onGo?.(); goTo(id); } })));
  }
  function setNavOn(id) { root?.querySelectorAll('.mp-navi').forEach((b) => { const on = b.dataset.go === id; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
  function goTo(id) {
    const el = navTarget(id);
    if (!el) return;
    MP.navAt = Date.now(); setNavOn(id);
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  function spy() {
    spyRaf = 0;
    if (!root || !root.isConnected || Date.now() - (MP.navAt || 0) < 800) return;   // net geklikt: dat kopje blijft aan tot het schuiven klaar is
    const line = root.querySelector('.mp-head').getBoundingClientRect().bottom + 110, wide = twoCols();
    let cur = '', first = '';
    for (const [id] of NAV) {
      const el = navTarget(id);
      if (!el || ((wide || root.classList.contains('idle')) && id === 'nu')) continue;
      first = first || id;
      if (el.getBoundingClientRect().top <= line) cur = id;
    }
    setNavOn(cur || first);
  }
  // pb231: luistert er niets? Dan geen lege "nu"-kolom: alles in het midden
  function setIdle() { if (root && nowEl) root.classList.toggle('idle', nowEl.classList.contains('mp-none')); }
  function paintNav() {
    if (!root) return;
    const wide = twoCols(), idle = root.classList.contains('idle');
    root.querySelectorAll('.mp-navi').forEach((b) => { b.hidden = !navTarget(b.dataset.go) || ((wide || idle) && b.dataset.go === 'nu'); });
    spy();
  }
  function navToggle(open) {
    if (!navPop) return;
    open = open === undefined ? navPop.hidden : open;
    navPop.hidden = !open; navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) paintNav();
  }

  /* ---------- venster ---------- */
  let root = null, statsEl = null, nowEl = null, tabsEl = null;
  function paint() {
    if (!root || !root.isConnected) return;
    tabsEl.querySelectorAll('button').forEach((b) => { const on = b.dataset.p === MP.period; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    statsEl.classList.toggle('busy', MP.loading && !!MP.data);
    statsEl.replaceChildren(...statsBody());
    paintNav();
    if (MP.go && navTarget(MP.go)) { const g = MP.go; MP.go = ''; requestAnimationFrame(() => goTo(g)); }   // pb249
    if (MP.go === 'fs') {   // pb256: vanuit het muzieknootje meteen de songtekst op volledig scherm (zodra die er staat)
      MP.go = ''; let n = 0;
      const tryFs = () => { const b = root && root.isConnected ? root.querySelector('.mp-lyr.am .mp-fs') : null; if (b) { b.click(); return; } if (++n < 30) setTimeout(tryFs, 100); };
      requestAnimationFrame(tryFs);
    }
  }
  function watchNow() {
    clearInterval(MP.timer);
    MP.timer = setInterval(() => {
      if (!root || !root.isConnected) { clearInterval(MP.timer); return; }
      const a = X.activityOf(MP.uid), k = a ? actKey(a) : '';
      if (a) MP.seen = Date.now();
      else if (MP.key && Date.now() - (MP.seen || 0) < 45000) return;   // pb223: even geen verversing is nog geen "luistert niets" (anders viel de muziek steeds weg)
      const fsBox = nowEl.querySelector('.mp-lyr.fs') || (document.fullscreenElement && nowEl.contains(document.fullscreenElement) ? document.fullscreenElement : null);
      if (fsBox) { if (a && fsBox.mpKey !== k) fsBox.mpSet(a); return; }   // pb226: op volledig scherm blijven, alleen de songtekst wisselt
      if (k !== MP.key) { const n = nowSec(MP.uid); nowEl.replaceWith(n); nowEl = n; setIdle(); if (MP.data && (ytIdOf(a) || statsEl.querySelector('.mp-ynow'))) paint(); else paintNav(); }   // pb238: ook "Kijkt nu" bij YouTube
    }, 2000);
  }
  function open(uid, back, go) {
    if (!uid) return;
    if (MP.uid !== uid) Object.assign(MP, { uid, data: null, err: '', more: {}, plEdit: false });
    MP.back = back || null;
    MP.go = go || '';   // pb249: meteen naar een onderdeel (bijv. 'mylists' vanuit het muziekmenu)
    tabsEl = h('div', { class: 'mp-tabs', role: 'tablist', 'aria-label': 'Periode' }, PERIODS.map(([id, t]) =>
      h('button', { class: 'mp-tab', type: 'button', role: 'tab', 'data-p': id, text: t, onclick: () => { if (MP.period !== id) { MP.period = id; MP.data = null; load(); } } })));
    statsEl = h('div', { class: 'mp-stats' });
    nowEl = nowSec(uid);
    navBtn = h('button', { class: 'icon-btn mp-navbtn', type: 'button', 'aria-label': 'Naar een onderdeel', title: 'Naar een onderdeel', 'aria-expanded': 'false', 'aria-haspopup': 'true', html: NAV_IC, onclick: (e) => { e.stopPropagation(); navToggle(); } });
    navPop = h('div', { class: 'mp-navpop', hidden: true }, navList(() => navToggle(false)));
    root = h('div', { class: 'mp' },
      h('div', { class: 'mp-head' },
        MP.back ? h('button', { class: 'icon-btn mp-back', type: 'button', 'aria-label': 'Terug naar het profiel', title: 'Terug', html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>', onclick: () => MP.back() }) : null,
        avatar(uid, nameOf(uid), 44, true, true),
        h('div', { class: 'mp-ht' }, h('h3', { text: uid === S.me?.uid ? 'Jouw muziekprofiel' : 'Muziekprofiel van ' + nameOf(uid) }), h('small', { text: 'Wat er geluisterd wordt via Infinitum' })),
        navBtn,
        h('button', { class: 'icon-btn mp-close', type: 'button', 'aria-label': 'Sluiten', title: 'Sluiten', html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>', onclick: () => dlg.close() }),
        navPop),
      h('div', { class: 'mp-body' },   // pb223: volledig scherm; op een breed scherm links nu + songtekst, rechts de statistieken
        h('nav', { class: 'mp-side', 'aria-label': 'Onderdelen' }, h('small', { class: 'mp-side-h', text: 'Ga naar' }), navList()),   // pb229
        h('div', { class: 'mp-l' }, nowEl),
        h('div', { class: 'mp-r' }, h('div', { class: 'mp-stats-h' }, h('h4', { text: 'Statistieken' }), tabsEl), statsEl)));
    root.addEventListener('scroll', () => { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }, true);   // pb229: zowel de statistieken-kolom als het hele venster
    root.addEventListener('pointerdown', (e) => { if (navPop && !navPop.hidden && !navPop.contains(e.target) && !navBtn.contains(e.target)) navToggle(false); });
    setIdle();
    { const hd = root.querySelector('.mp-head'), put = () => root.style.setProperty('--mp-hh', hd.offsetHeight + 'px');   // pb257: hoogte van de kop (telefoon: de zoekbalk van de afspeellijsten blijft eronder staan)
      if (typeof ResizeObserver === 'function') new ResizeObserver(put).observe(hd); }
    openDialog(root);
    dlg.classList.add('mprof');
    paint(); load(); watchNow();
  }
  /* ---------- pb239: songtekst of video van iemand in een gesprek (lastfm.js kiest de plek: zwarte balken van een stream of een lege plek) ---------- */
  function stage(uid, opt) {
    opt = opt || {};
    const el = h('div', { class: 'mp-stage', 'data-uid': uid });
    const x = h('button', { class: 'mp-stage-x', type: 'button', title: 'Niet meer tonen', 'aria-label': 'Niet meer tonen', html: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>', onclick: (e) => { e.stopPropagation(); opt.onClose?.(); } });
    // pb242: in een gesprek: verslepen aan het greepje, groter/kleiner aan het hoekje (lastfm.js doet de plek; dubbelklik = weer automatisch)
    const grip = opt.onGrab ? h('button', { class: 'mp-stage-grip', type: 'button', title: 'Slepen om te verplaatsen (dubbelklik: weer op de automatische plek)', 'aria-label': 'Verplaatsen',
      html: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>' }) : null;
    const size = opt.onGrab ? h('span', { class: 'mp-stage-rs', title: 'Slepen om groter of kleiner te maken', 'aria-hidden': 'true' }) : null;
    if (grip) {
      grip.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button === 0) opt.onGrab(e, 'move'); });
      grip.addEventListener('dblclick', (e) => { e.stopPropagation(); opt.onGrab(e, 'reset'); });
      size.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button === 0) opt.onGrab(e, 'size'); });
    }
    let key = '', seen = 0, box = null;
    const paint = () => {
      const a = X.activityOf(uid), win = el.ownerDocument.defaultView || window;
      key = a ? actKey(a) : ''; if (a) seen = Date.now();
      box = a ? lyricsBox(a, uid, (f) => win.requestAnimationFrame(f), { pip: true }) : null;
      el.replaceChildren(box || h('p', { class: 'hint mp-pip-none', text: nameOf(uid) + ' luistert nu niets.' }), x, grip || '', size || '');
    };
    el.mpRepaint = paint;   // naar een ander venster verplaatst (los gespreksvenster): opnieuw, met de klok van dat venster
    ['click', 'dblclick', 'pointerdown'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation()));
    paint();
    let n = 0, was = false;
    const iv = setInterval(() => {
      if (!el.isConnected) { if (was ? ++n > 30 : ++n > 60) clearInterval(iv); return; }   // even weg (opnieuw getekend) mag; lang weg = klaar
      was = true; n = 0;
      const a = X.activityOf(uid), k = a ? actKey(a) : '';
      if (a) seen = Date.now(); else if (key && Date.now() - seen < 45000) return;
      if (k === key) return;
      if (a && box && box.mpSet && !!ytIdOf(a) === box.classList.contains('yt')) { key = k; box.mpSet(a); } else paint();
    }, 2000);
    return el;
  }
  return { open, stage };
}
