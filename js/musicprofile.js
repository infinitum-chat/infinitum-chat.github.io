import { _t, _ta, _df } from './i18n.js?v=1.0.120';
/* pb222: muziekprofiel (v1.1.0: grote zijbalk, elk onderdeel een eigen pagina, overzicht met klikbare blokken). Klik op iemands muziekkaartje (of Muziek-badge -> Meer) en je ziet:
   - wat die persoon nu luistert, met de songtekst van LRCLIB (lrclib.net): woord voor woord als dat kan, anders per regel, anders gewone tekst;
     instrumentaal of geen tekst staat er gewoon bij. Loopt mee met de positie als de bron die doorgeeft (desktopapp/extensie).
   - statistieken (server: POST /api/music-profile) over 7 dagen, 4 weken, 12 maanden of altijd: luistertijd, nummers, artiesten,
     meest geluisterde artiesten (met procent van alle nummers), nummers, genres (MusicBrainz), luisterklok, recent geluisterd en de smaakmatch met jou.
   Wie de statistieken ziet bepaal je in Instellingen -> Privacy -> Muziekprofiel. Songteksten haalt je eigen browser op bij LRCLIB (alleen titel, artiest, album en duur). */

import { zp, zvw, zvh, zrect } from './zoom.js?v=1.2.21';
import { zetWachter } from './pip.js?v=2.4.108';
import { zeker } from './zeker.js?v=1.0.48';   // pb241: GUI-schaal (slepen van de venstertjes)

const LRC = 'https://lrclib.net/api/';
const PERIODS = [_ta(['7d', '7 dagen'], 1), _ta(['4w', '4 weken'], 1), _ta(['12m', '12 maanden'], 1), _ta(['all', 'Altijd'], 1)];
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
      } else if (list === undefined) throw new Error(_t('LRCLIB niet bereikbaar'));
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
  const fmtTime = (ms) => { const min = Math.floor(Math.max(0, ms || 0) / 60000); if (min < 60) return min + _t(' min'); const hr = min / 60; return (hr >= 100 ? Math.floor(hr) : hr).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + _t(' uur'); };
  const fmtPct = (p) => Number(p || 0).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + '%';
  const ago = (ms) => { const s = Math.max(0, (Date.now() - ms) / 1000); return s < 60 ? _t('zojuist') : s < 3600 ? _t('{0} min geleden', Math.floor(s / 60)) : s < 86400 ? _t('{0} uur geleden', Math.floor(s / 3600)) : Math.floor(s / 86400) + (s < 172800 ? _t(' dag') : _t(' dagen')) + _t(' geleden'); };
  const dayText = (d) => d ? new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const nameOf = (uid) => PROF[uid]?.username || _t('Iemand');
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
    const lypBtn = opt.pip ? null : h('button', { class: 'mp-fsbtn mp-lypbtn', type: 'button', title: _t("Songtekst in een klein venstertje op de pagina dat je kunt verslepen (blijft staan op andere pagina's)"), html: _t('{0}<span>Los venster</span>', LYP_IC), onclick: () => { if (isFs()) fsOff(); lypOpen(uid); } });   // pb241
    const pipBtn = !opt.pip && pipOk() ? h('button', { class: 'mp-fsbtn mp-pipbtn', type: 'button', title: _t('Songtekst in een klein venster dat boven al je andere vensters blijft staan'), html: _t('{0}<span>Zwevend venster</span>', PIP_IC), onclick: () => { if (isFs()) fsOff(); openPip(uid); } }) : null;   // pb227: naast Volledig scherm
    const paintFs = () => { requestAnimationFrame(() => { fitTitle(); paintProg(); }); if (!isFs()) box.classList.remove('q', 'l'); /* pb249: wachtrij (pb251: en afspeellijsten) alleen op volledig scherm */ if (!fsBtn) return; const on = isFs(); fsBtn.innerHTML = _t('{0}<span>{1}</span>', (on ? FSX_IC : FS_IC), (on ? _t('Sluiten') : _t('Volledig scherm'))); fsBtn.title = on ? _t('Volledig scherm sluiten (Esc)') : _t('Songtekst op volledig scherm'); };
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
        if (pfsBtn) { const on = pw.document.documentElement.classList.contains('has-pfs'); pfsBtn.innerHTML = _t('{0}<span>{1}</span>', (on ? FSX_IC : FS_IC), (on ? _t('Sluiten') : _t('Volledig scherm'))); pfsBtn.title = on ? _t('Volledig scherm sluiten') : _t('Volledig scherm'); }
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
    const prog = h('div', { class: 'mp-lt-prog', role: 'progressbar', 'aria-label': _t('Positie in het nummer') }, h('div', { class: 'mp-lt-bar' }, pFill), h('div', { class: 'mp-lt-times' }, pT1, pT2));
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
      const src = h('small', { class: 'mp-src' }, _t('Songtekst via '), h('a', { href: 'https://lrclib.net', target: '_blank', rel: 'noopener', text: _t('LRCLIB') }));
      const note = (t) => { kind.textContent = ''; body.replaceChildren(h('p', { class: 'mp-lyr-note', text: t })); };
      if (L.kind === 'instrumental') return note(_t('♪ Instrumentaal nummer: geen songtekst.'));
      if (L.kind === 'none') return note(_t('Geen songtekst beschikbaar voor dit nummer.'));
      if (L.kind === 'error') return note(_t('Songtekst ophalen lukte niet (LRCLIB is niet bereikbaar). Probeer het later nog eens.'));
      if (L.kind === 'plain') { kind.textContent = _t('Songtekst (loopt niet mee)'); body.replaceChildren(h('div', { class: 'mp-plain', text: L.text }), src); return; }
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
            ? h('span', { class: 'mp-gap', 'aria-label': _t('muziek zonder tekst') }, h('span', { class: 'mp-gapn' }, h('i', { text: '♪' })))   // pb233: pulserend nootje, seconden klein in het hoekje
            : h('span', { class: 'mp-dots', 'aria-label': _t('muziek') }, h('i'), h('i'), h('i'))));
      // pb258: je eigen songtekst: klik op een zin en je muziek springt naar het begin van die zin
      const seeker = live && uid === S.me?.uid && X.player ? X.player() : null;
      const wrap = h('div', { class: 'mp-lines' + (live ? ' live' : '') + (seeker ? ' seek' : '') }, rows);
      let jump = null;
      if (seeker) rows.forEach((r, i) => {
        r.title = _t('Spring naar deze zin');
        r.addEventListener('click', (e) => {
          if (e.button || (doc().getSelection && String(doc().getSelection()).length)) return;
          const c = seeker.cur();
          if (!c || !c.can || !c.can.seek) { X.toast && X.toast(_t('Je muziekapp laat niet toe dat je naar een plek in het nummer springt.')); return; }
          const t = Math.max(0, LN[i].t);
          jump = { p: t, at: Date.now() }; userAt = 0; wrap.classList.remove('free');
          seeker.run('seek', t);
        });
      });
      if (L0.kind === 'lines') wordsOf(a).then((U) => { if (U && wrap.isConnected && x === a) show(U, x); });   // pb223: liever woord voor woord, als LRCLIB die ook heeft
      let userAt = 0;   // zelf gescrold: even niet automatisch meescrollen (en dan alles scherp)
      const mark = () => { userAt = Date.now(); wrap.classList.add('free'); clearTimeout(wrap.freeT); wrap.freeT = setTimeout(() => wrap.classList.remove('free'), 4000); };
      wrap.addEventListener('wheel', mark, { passive: true }); wrap.addEventListener('touchmove', mark, { passive: true });
      kind.textContent = live ? (L.kind === 'words' ? _t('Loopt woord voor woord mee') : _t('Loopt per regel mee')) : _t('Geen afspeelpositie bekend, dus hij loopt niet mee');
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
      if (vid) { kind.textContent = uid === S.me?.uid ? _t('Jouw video op YouTube') : _t('{0} kijkt op YouTube', nameOf(uid)); body.replaceChildren(ytLive(x, uid, vid)); return; }
      kind.textContent = ''; body.replaceChildren(h('p', { class: 'mp-lyr-note', text: _t('Songtekst zoeken…') }));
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
    if (!a) return h('section', { class: 'mp-sec mp-now mp-none', 'data-uid': uid, 'data-nav': 'nu' }, h('h4', { text: _t('Nu') }), h('p', { class: 'hint', text: _t('{0} luistert nu niets (of laat het niet zien).', nameOf(uid)) }));
    return h('section', { class: 'mp-sec mp-now', 'data-uid': uid, 'data-nav': 'nu' },
      h('div', { class: 'mp-now-h' }, h('h4', { text: a.pl === false ? _t('Gepauzeerd') : _t('Luistert nu naar') })),
      X.trackCard(a, uid), lyricsBox(a));
  }

  /* ---------- pb224: songtekst in een zwevend venster (altijd bovenaan) ----------
     Chrome en Edge: Document Picture-in-Picture. De desktopapp maakt daar zelf een altijd-bovenaan venster van (desktop/shim.js).
     Het venster volgt de persoon: ander nummer = nieuwe songtekst. Het loopt op de klok van het venster zelf, dus ook als Infinitum op de achtergrond staat. */
  const PIP_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor"/></svg>';
  const pipOk = () => { try { return !!window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function' && !(matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches); } catch { return false; } };
  const PIP = { win: null, uid: '', key: '', seen: 0, timer: 0, terug: null };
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
    w.document.title = a ? a.t + ' – ' + a.a : _t('Songtekst · {0}', nameOf(PIP.uid));
    const body = h('div', { class: 'mp-pipv mp-now', 'data-uid': PIP.uid },
      a ? lyricsBox(a, PIP.uid, (f) => w.requestAnimationFrame(f), { pip: true, win: w }) : h('p', { class: 'hint mp-pip-none', text: _t('{0} luistert nu niets (of laat het niet zien).', nameOf(PIP.uid)) }));
    w.document.body.replaceChildren(body);
  }
  async function openPip(uid) {
    try {
      if (PIP.win && !PIP.win.closed && PIP.uid === uid) { PIP.win.focus?.(); return; }
      const w = (PIP.win && !PIP.win.closed) ? PIP.win : await window.documentPictureInPicture.requestWindow({ width: 420, height: 560 });
      PIP.terug = null; pipNeem(w, uid);
    } catch (e) { toast(_t('Het zwevende venster kon niet open: {0}', (e?.message || e))); }
  }
  function pipNeem(w, uid) {
    PIP.win = w; PIP.uid = uid;
    pipStyles(w.document);
    pipPaint();
    w.clearInterval(w.__infTik);
    PIP.timer = w.__infTik = w.setInterval(() => {   // klok van het venster zelf: loopt door als Infinitum op de achtergrond staat
      const a = X.activityOf(PIP.uid), k = a ? actKey(a) : '';
      if (a) PIP.seen = Date.now();
      else if (PIP.key && Date.now() - PIP.seen < 45000) return;
      if (k !== PIP.key) pipPaint();
    }, 2000);
    w.addEventListener('pagehide', () => { if (PIP.win === w) PIP.win = null; });
    if (window.infinitumDesktop) try { zetWachter(w); w.__infKlaar?.(); } catch { /* dan blijft het na herladen niet staan */ }
  }
  /* In de desktopapp blijft het zwevende venster staan als je de app herlaadt, maar de oude pagina die het liet lopen is dan weg.
     Daarom onthouden we van wie de songtekst was en neemt de nieuwe pagina hetzelfde venster over (een browser sluit het venster zelf). */
  const PIP_KEY = 'infinitum-songtekst';
  if (window.infinitumDesktop) addEventListener('pagehide', () => {
    try {
      const w = PIP.win, open = w && !w.closed, me = S.me?.uid;
      if (open && me) sessionStorage.setItem(PIP_KEY, JSON.stringify({ uid: PIP.uid, me, at: Date.now() }));
      else if (PIP.terug) sessionStorage.setItem(PIP_KEY, JSON.stringify({ ...PIP.terug, at: Date.now() }));   // herladen terwijl we het nog aan het overnemen waren
      if (open) { if (w.__infWacht) w.__infWacht(_t('Even opnieuw verbinden…')); else w.close(); }
    } catch { /* geen opslag of het venster is al weg */ }
  });
  /** aanroepen zodra je ingelogd bent: het venster van voor het herladen weer laten lopen */
  async function pipTerug() {
    let z = null; try { z = JSON.parse(sessionStorage.getItem(PIP_KEY) || 'null'); sessionStorage.removeItem(PIP_KEY); } catch { /* geen opslag */ }
    if (!z || !z.uid || !window.infinitumDesktop || Date.now() - z.at > 120000) return;
    let w = null; try { w = window.open('', 'infinitum-pip'); } catch { /* geen venster */ }
    if (!w || w === window) return;
    if (!w.__infNog || z.me !== S.me?.uid) { try { w.close(); } catch { /* al dicht */ } return; }   // net gesloten (dit is dan een nieuw, leeg venster), of een ander account
    PIP.terug = z; w.__infNog();
    if (z.uid !== z.me && !(X.friendIds?.() || []).includes(z.uid)) X.watchUid?.(z.uid);
    for (const t0 = Date.now(); !X.activityOf(z.uid) && Date.now() - t0 < 12000;) await new Promise((r) => setTimeout(r, 150));   // eerst weten wat er speelt; tot dan blijft de oude tekst staan
    if (PIP.terug !== z) return; PIP.terug = null;
    if (w.closed) return;
    if (z.me !== S.me?.uid) { w.close(); return; }
    pipNeem(w, z.uid);
  }

  /* ---------- statistieken ---------- */
  const bar = (pct) => h('span', { class: 'mp-bar' }, h('i', { style: 'width:' + Math.max(1.5, Math.min(100, pct)).toFixed(1) + '%' }));
  /* v1.1.0: luisterklok als eigen pagina: groot, met uitleg als je met de muis (of je vinger) op een staafje gaat */
  const hh = (i) => String(((i % 24) + 24) % 24).padStart(2, '0') + ':00';
  const DAYS_L = _ta(['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'], 0, 1, 2, 3, 4, 5, 6);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const nowHour = () => { try { return Number(_df({ hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Amsterdam' }).format(new Date())) % 24; } catch (e) { return new Date().getHours(); } };   // de server telt de uren in Nederlandse tijd
  const DAYPARTS = [_ta(['Nacht', 0, 6, 'Nachtbraker'], 0, 3), _ta(['Ochtend', 6, 12, 'Ochtendmens'], 0, 3), _ta(['Middag', 12, 18, 'Middagluisteraar'], 0, 3), _ta(['Avond', 18, 24, 'Avondmens'], 0, 3)];
  const sumOf = (l) => l.reduce((s, v) => s + (v || 0), 0);
  function clockInfo(c) {
    const sum = sumOf(c.hours), wsum = sumOf(c.week);
    const peak = c.hours.indexOf(Math.max(...c.hours)), wpeak = c.week.indexOf(Math.max(...c.week)), wlow = c.week.indexOf(Math.min(...c.week));
    const parts = DAYPARTS.map(([n, a, b, type]) => ({ n, a, b, type, v: sumOf(c.hours.slice(a, b)) }));
    const best = parts.reduce((x, y) => (y.v > x.v ? y : x));
    return { sum, wsum, peak, wpeak, wlow, parts, best };
  }
  const tile = (b, s, cls) => h('div', { class: 'mp-tile' + (cls ? ' ' + cls : '') }, h('b', { text: b }), h('small', { text: s }));
  // uitleg-wolkje bij [data-tip] (regels gescheiden door \n; de eerste vet)
  function withTips(el) {
    const tip = h('div', { class: 'mp-tip', role: 'tooltip' }); tip.hidden = true;
    el.append(tip); el.classList.add('mp-tipbox');
    let cur = null;
    const show = (t) => {
      if (cur === t && !tip.hidden) return;
      el.querySelectorAll('[data-tip].hov').forEach((x) => x.classList.remove('hov'));
      cur = t; t.classList.add('hov');
      tip.replaceChildren(...t.dataset.tip.split('\n').map((l, i) => h(i ? 'small' : 'b', { text: l })));
      tip.hidden = false;
      const r = zrect(t), c = zrect(el), w = tip.offsetWidth;
      const x = Math.max(w / 2 + 4, Math.min(c.width - w / 2 - 4, r.left - c.left + r.width / 2));
      tip.style.left = x + 'px'; tip.style.top = (r.top - c.top - 8) + 'px';
    };
    const hide = () => { tip.hidden = true; cur = null; el.querySelectorAll('[data-tip].hov').forEach((x) => x.classList.remove('hov')); };
    el.addEventListener('pointerover', (e) => { const t = e.target.closest('[data-tip]'); if (t && el.contains(t)) show(t); else hide(); });
    el.addEventListener('pointerdown', (e) => { const t = e.target.closest('[data-tip]'); if (t && el.contains(t)) show(t); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    el.addEventListener('focusin', (e) => { const t = e.target.closest('[data-tip]'); if (t) show(t); });
    el.addEventListener('focusout', hide);
    return el;
  }
  function clockPage(c, own) {
    const I = clockInfo(c);
    if (!I.sum) return [h('p', { class: 'hint', text: _t('In deze periode is er nog niets geluisterd.') })];
    const now = nowHour(), hmax = Math.max(...c.hours), wmax = Math.max(1, ...c.week);
    const pctT = (v, s) => _t('{0} van alle luistertijd', fmtPct(s ? v / s * 100 : 0));
    const who = own ? _t('Je') : nameOf(MP.uid);
    const hours = withTips(h('div', { class: 'mp-hc-wrap' },
      h('div', { class: 'mp-hc', role: 'img', 'aria-label': _t('Luistertijd per uur van de dag. Het meest rond {0}', hh(I.peak)) },
        c.hours.map((v, i) => h('div', { class: 'mp-hc-b' + (i === I.peak ? ' top' : '') + (i === now ? ' now' : '') + (v ? '' : ' zero'), tabindex: '0',
          'data-tip': hh(i) + ' – ' + hh(i + 1) + (i === I.peak ? _t(' · piekuur') : '') + (i === now ? _t(' · nu') : '') + '\n' + fmtTime(v) + ' geluisterd\n' + pctT(v, I.sum) + '\n' + (v === hmax ? _t('Het drukste uur') : _t('{0}% van het drukste uur', Math.round(v / hmax * 100))) },
          h('i', { style: 'height:' + (v ? Math.max(3, Math.round(v / hmax * 100)) : 0) + '%' })))),
      h('div', { class: 'mp-hc-x' }, c.hours.map((_, i) => h('small', { class: i === now ? 'now' : '', text: i === now || (i % 3 === 0 && Math.abs(i - now) > 1) ? String(i).padStart(2, '0') : '' })))));
    const week = withTips(h('div', { class: 'mp-wc-wrap' }, h('div', { class: 'mp-wc', role: 'img', 'aria-label': _t('Luistertijd per dag van de week') },
      c.week.map((v, i) => h('div', { class: 'mp-wc-d' + (i === I.wpeak ? ' top' : ''), tabindex: '0', 'data-tip': cap(DAYS_L[i]) + (i === I.wpeak ? _t(' · drukste dag') : i === I.wlow ? _t(' · rustigste dag') : '') + '\n' + fmtTime(v) + ' geluisterd\n' + pctT(v, I.wsum) },
        h('small', { class: 'mp-wc-v', text: fmtTime(v) }), h('span', { class: 'mp-wc-bar' }, h('i', { style: 'height:' + (v ? Math.max(3, Math.round(v / wmax * 100)) : 0) + '%' })), h('small', { class: 'mp-wc-l', text: DAYS[i] }))))));
    const parts = h('div', { class: 'mp-dparts' }, I.parts.map((p) => h('div', { class: 'mp-dpart' + (p === I.best ? ' top' : '') },
      h('div', { class: 'mp-dp-t' }, h('b', { text: p.n }), h('small', { text: hh(p.a) + ' – ' + hh(p.b) })), bar(I.sum ? p.v / I.sum * 100 : 0),
      h('div', { class: 'mp-dp-v' }, h('b', { text: fmtPct(I.sum ? p.v / I.sum * 100 : 0) }), h('small', { text: fmtTime(p.v) })))));
    return [
      h('div', { class: 'mp-tiles mp-tiles4' }, tile(hh(I.peak), 'piekuur'), tile(cap(DAYS_L[I.wpeak]), _t('drukste dag')), tile(I.best.type, 'luistertype'), tile(cap(DAYS_L[I.wlow]), _t('rustigste dag'))),
      h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Per uur van de dag') }),
        h('p', { class: 'hint', text: _t('{0} luistert het meest rond {1}. Ga met je muis op een staafje (of tik erop) voor meer.{2}', who, hh(I.peak), _t(' Groen is het uur van nu.')) }), hours),
      h('div', { class: 'mp-cols2' },
        h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Per dag van de week') }), week),
        h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Dagdelen') }), parts,
          h('p', { class: 'hint', text: _t('Vooral {0}: {1} van alle luistertijd valt tussen {2} en {3}.', I.best.n.toLowerCase(), fmtPct(I.best.v / I.sum * 100), hh(I.best.a), hh(I.best.b)) })))];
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
    if (li.dataset.mpt != null) return li;   // v1.2.0: klik = de pagina van het nummer (het knopje speelt het fragment)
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
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ic[1] + _t('</svg>') });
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
      const t = on ? _t('Video-preview sluiten') : _t('Op YouTube bekijken'); b.title = t; b.setAttribute('aria-label', t);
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
    X.ownVideo({ id: YTP.vid || YTP.id, title: (same ? YTP.v?.title : YTP.vt) || _t('YouTube-video'), artist: (same ? YTP.v?.artist : YTP.va) || _t('YouTube'),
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
    const el = h('div', { class: 'ytp lyp', role: 'dialog', 'aria-label': _t('Songtekst') },
      h('div', { class: 'ytp-h' },
        h('span', { class: 'ytp-t' }, h('b', { text: _t('Songtekst') }), h('small', { text: nameOf(uid) })),
        h('button', { class: 'icon-btn ytp-x', type: 'button', 'aria-label': _t('Sluiten'), title: _t('Sluiten'), html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>', onclick: lypClose })),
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
    const link = h('a', { class: 'mp-ylv-v mp-ylv-card', href: url(null), target: '_blank', rel: 'noopener', title: _t('Op YouTube openen, op ongeveer hetzelfde tijdstip') },
      h('img', { src: ytThumb(vid).replace('mqdefault', 'hqdefault'), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
      h('span', { class: 'mp-ylv-go', html: _t('{0}<span>Bekijk op YouTube</span>', YT_PLAY) }), time);
    const wrap = h('div', { class: 'mp-ylv' }, link);
    const upd = () => {
      const { cur, p } = at(), paused = cur.pl === false;
      link.href = url(p);
      time.textContent = p === null ? '' : (paused ? _t('Gepauzeerd · ') : '') + mmss(p) + (Number(cur.d) > 0 ? ' / ' + mmss(Number(cur.d)) : '');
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
      toast(refresh ? _t('Afspeellijst opnieuw opgehaald.') : r.playlist ? _t('Afspeellijst gekoppeld: {0}', r.playlist.title) : _t('Afspeellijst weggehaald.'));
    } catch (e) { toast(e?.status === 404 ? _t('Afspeellijsten werken pas na de server-update pb239 (PocketBase).') : (e?.message || _t('Dat lukte niet.'))); }
    finally { MP.plBusy = false; paint(); }
  }
  function plForm(pl) {
    const inp = h('input', { class: 'inp mp-pl-in', type: 'url', placeholder: 'https://www.youtube.com/playlist?list=…', 'aria-label': _t('Link naar je YouTube-afspeellijst'), value: '' });
    const go = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } plSet(v); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    return h('div', { class: 'mp-pl-form' },
      h('div', { class: 'mp-pl-row' }, inp, h('button', { class: 'glow sm', type: 'button', text: MP.plBusy ? _t('Ophalen…') : _t('Koppelen'), disabled: !!MP.plBusy, onclick: go }),
        pl ? h('button', { class: 'ghost sm', type: 'button', text: _t('Annuleren'), onclick: () => { MP.plEdit = false; paint(); } }) : null),
      h('p', { class: 'hint', text: _t('Op YouTube: open je afspeellijst → Delen → Link kopiëren, en plak hem hier. De afspeellijst moet Openbaar of Verborgen zijn (niet Privé). Een automatische mix of Later bekijken kan niet.') }));
  }
  function plSec(d) {
    const pl = d.playlist, me = !!d.me;
    if (!pl && !me) return null;
    const head = h('h4', { class: 'mp-yth' }, h('span', { class: 'mp-ytlogo', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#f00"/><path d="M10 8.8l5.6 3.2-5.6 3.2z" fill="#fff"/></svg>' }), me ? _t('Mijn YouTube-afspeellijst') : _t('YouTube-afspeellijst'));
    if (!pl || MP.plEdit) return h('section', { class: 'mp-sec mp-pl', 'data-nav': 'playlist' }, head,
      pl ? null : h('p', { class: 'hint', text: _t('Zet je eigen YouTube-afspeellijst op je muziekprofiel. Jij en iedereen die je muziekprofiel mag zien, kunnen hem hier bekijken.') }), plForm(pl));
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
        h('div', { class: 'mp-rt' }, h('b', { text: pl.title }), h('small', { text: (pl.channel ? pl.channel + ' · ' : '') + fmtN(pl.count || items.length) + _t(' video’s') }),
          h('div', { class: 'mp-pl-acts' },
            items.length ? h('button', { class: 'glow sm', type: 'button', html: _t('{0}<span>Afspelen</span>', YT_PLAY), onclick: () => play(items[0]) }) : null,
            items.length > 1 ? h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Willekeurig</span>', SHUF_IC), onclick: () => play(items[Math.floor(Math.random() * items.length)], true) }) : null,
            h('a', { class: 'ghost sm mp-pl-yt', href: 'https://www.youtube.com/playlist?list=' + encodeURIComponent(pl.list), target: '_blank', rel: 'noopener', text: _t('Op YouTube') })))),
      items.length ? h('ol', { class: 'mp-list' }, list.map(row)) : h('p', { class: 'hint', text: _t('Er staan (nog) geen openbare video’s in deze afspeellijst.') }),
      items.length > PL_SHOW ? h('button', { class: 'ghost sm', type: 'button', text: all ? _t('Minder tonen') : _t('Alles tonen ({0})', items.length), onclick: () => { MP.more.pl = !all; paint(); } }) : null,
      me ? h('div', { class: 'mp-pl-own' },
        h('button', { class: 'ghost sm', type: 'button', text: MP.plBusy ? _t('Bezig…') : _t('Opnieuw ophalen'), disabled: !!MP.plBusy, title: _t('Nieuwe video’s in je afspeellijst ophalen (gebeurt ook vanzelf, twee keer per dag)'), onclick: () => plSet('', true) }),
        h('button', { class: 'ghost sm', type: 'button', text: _t('Andere afspeellijst'), onclick: () => { MP.plEdit = true; paint(); } }),
        h('button', { class: 'ghost sm danger', type: 'button', text: _t('Weghalen'), disabled: !!MP.plBusy, onclick: async () => { if (await zeker(_t('Je afspeellijst van je muziekprofiel halen?'), _t('Weghalen'))) plSet(''); } })) : null);
  }

  function ytSec(d) {
    const a = X.activityOf(MP.uid), nowId = ytIdOf(a), vids = [...(d.videos || [])].sort((x, y) => y.ms - x.ms), rec = d.videos_recent || [];   // v2.2.297: alleen hoelang; hoe vaak is niet te tellen
    if (!nowId && !vids.length && !rec.length) return null;
    const row = (v, meta) => pvRow(h('li', { class: 'mp-row mp-yrow' }, ytThumbEl(v), h('span', { class: 'mp-rt' }, h('b', { text: v.title }), h('small', { text: v.artist })), h('span', { class: 'mp-rn', text: meta })));
    return h('section', { class: 'mp-sec mp-yt', 'data-nav': 'youtube' },
      h('h4', { class: 'mp-yth' }, h('span', { class: 'mp-ytlogo', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#f00"/><path d="M10 8.8l5.6 3.2-5.6 3.2z" fill="#fff"/></svg>' }), _t('YouTube-muziekvideo’s')),
      nowId ? h('div', { class: 'mp-ynow' }, ytThumbEl({ id: nowId, title: a.t, artist: a.a }, a.d, true),
        h('div', { class: 'mp-rt' }, h('small', { class: 'mp-ylive', text: a.pl === false ? _t('Gepauzeerd') : _t('Kijkt nu') }), h('b', { text: a.t }), h('small', { text: a.a }))) : null,
      vids.length ? h('h5', { class: 'mp-ysub', text: _t('Meest bekeken') }) : null,
      vids.length ? h('ol', { class: 'mp-list' }, vids.slice(0, MP.more.yt ? 99 : SHOW).map((v) => row(v, fmtTime(v.ms)))) : null,
      vids.length > SHOW ? h('button', { class: 'ghost sm', type: 'button', text: MP.more.yt ? _t('Minder tonen') : _t('Toon meer ({0})', vids.length), onclick: () => { MP.more.yt = !MP.more.yt; paint(); } }) : null,
      rec.length ? h('h5', { class: 'mp-ysub', text: _t('Recent bekeken') }) : null,
      rec.length ? h('ol', { class: 'mp-list' }, rec.map((v) => row(v, ago(v.at)))) : null,
      h('p', { class: 'hint', text: _t('Muziekvideo’s die via de Infinitum-extensie op YouTube of YouTube Music bekeken zijn. De afspeelknop laat een stukje uit het midden zien.') }));
  }

  /* ---------- pb268: als DJ gedraaid (Serato DJ, rekordbox via de desktopapp) ----------
     Apart: telt wel mee in de luistertijd, het aantal nummers en de luisterklok, niet bij artiesten, nummers, genres, recent en de smaakmatch. */
  const DJN = _ta({ serato: 'Serato DJ', rekordbox: 'rekordbox' }, 'serato');
  function djSec(d) {
    const a = X.activityOf(MP.uid), live = a && DJN[a.dj] ? a : null, top = d.dj || [], rec = d.dj_recent || [];
    if (!live && !top.length && !rec.length) return null;
    const row = (x, meta) => pvRow(h('li', { class: 'mp-row' }, h('span', { class: 'mp-artw' }, artFor(x.title, x.artist, x.art), pvB(x.title, x.artist)),
      h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist })), h('span', { class: 'mp-rn', text: meta })));
    return h('section', { class: 'mp-sec mp-dj', 'data-nav': 'dj' },
      h('h4', { class: 'mp-yth' }, h('span', { class: 'mp-djlogo', 'aria-hidden': 'true', text: '\u{1F3A7}' }), _t('Gedraaid als DJ')),
      live ? h('div', { class: 'mp-djnow' }, h('small', { class: 'mp-ylive', text: _t('Draait nu in {0}', DJN[live.dj]) }), h('b', { text: live.t }), h('small', { text: live.a })) : null,
      top.length ? h('h5', { class: 'mp-ysub', text: _t('Meest gedraaid') }) : null,
      top.length ? h('ol', { class: 'mp-list' }, top.slice(0, MP.more.dj ? 99 : SHOW).map((x) => row(x, fmtN(x.n) + '× · ' + fmtTime(x.ms)))) : null,
      top.length > SHOW ? h('button', { class: 'ghost sm', type: 'button', text: MP.more.dj ? _t('Minder tonen') : _t('Toon meer ({0})', top.length), onclick: () => { MP.more.dj = !MP.more.dj; paint(); } }) : null,
      rec.length ? h('h5', { class: 'mp-ysub', text: _t('Recent gedraaid') }) : null,
      rec.length ? h('ol', { class: 'mp-list' }, rec.map((x) => row(x, ago(x.at) + (DJN[x.app] ? ' · ' + DJN[x.app] : '')))) : null,
      h('p', { class: 'hint', text: _t('Nummers die in Serato DJ of rekordbox gedraaid zijn (met de desktopapp). Ze tellen mee in de luistertijd, het aantal nummers en de luisterklok, maar niet bij artiesten, nummers, genres, recent en de smaakmatch.') }));
  }

  /* ---------- pb238: smaakmatch op artiesten, genres en nummers; luistermoment apart ---------- */
  const CLOCK_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  function matchSec(m) {
    if (!m.parts) return h('section', { class: 'mp-sec mp-match', 'data-nav': 'match' }, h('h4', { text: _t('Smaakmatch met jou') }),   // oude server
      h('div', { class: 'mp-mt' }, h('b', { class: 'mp-mpct', text: m.pct + '%' }), bar(m.pct)),
      h('p', { class: 'hint', text: m.shared_count ? _t('Jullie luisteren allebei naar {0}{1}.', m.shared_count, (m.shared_count === 1 ? _t(' artiest') : _t(' artiesten'))) : _t('Nog geen gedeelde artiesten.') }),
      m.shared.length ? h('div', { class: 'mp-chips' }, m.shared.map((n) => h('button', { class: 'mp-chip mp-click', type: 'button', text: n, title: _t('Meer over {0}', n), onclick: () => openArtist(n) }))) : null);
    const part = (lab, v) => h('div', { class: 'mp-mp' + (v == null ? ' none' : '') }, h('small', { text: lab }), v == null ? h('span', { class: 'mp-mpn', text: _t('nog onbekend') }) : bar(v), h('b', { text: v == null ? '' : v + '%' }));
    const gs = m.genres_shared || [], ts = m.tracks_shared || [], mo = m.moment;
    return h('section', { class: 'mp-sec mp-match', 'data-nav': 'match' }, h('h4', { text: _t('Smaakmatch met jou') }),
      h('div', { class: 'mp-match-hero mp-card' }, ring(m.pct, 'smaakmatch'), h('div', { class: 'mp-mparts' }, part(_t('Artiesten'), m.parts.artists), part(_t('Genres'), m.parts.genres), part(_t('Nummers'), m.parts.tracks))),
      m.shared.length ? h('div', { class: 'mp-msub' }, h('small', { text: _t('Allebei: {0}{1}', m.shared_count, (m.shared_count === 1 ? _t(' artiest') : _t(' artiesten'))) }), h('div', { class: 'mp-chips' }, m.shared.map((n) => h('button', { class: 'mp-chip mp-click', type: 'button', text: n, title: _t('Meer over {0}', n), onclick: () => openArtist(n) })))) : null,
      gs.length ? h('div', { class: 'mp-msub' }, h('small', { text: _t('Genres die jullie delen') }), h('div', { class: 'mp-chips' }, gs.map((n) => h('button', { class: 'mp-chip mp-gchip', type: 'button', 'data-genre': n, title: _t('Meer over {0}', n) }, genreIcon(n), n)))) : null,
      ts.length ? h('div', { class: 'mp-msub' }, h('small', { text: _t('Nummers die jullie allebei luisteren') }), h('ol', { class: 'mp-list' }, ts.map((x) => pvRow(h('li', { class: 'mp-row', 'data-mpt': x.title, 'data-mpa': x.artist },
        h('span', { class: 'mp-artw' }, artFor(x.title, x.artist), pvB(x.title, x.artist)), h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist }))))))) : null,
      !m.shared.length && !gs.length && !ts.length ? h('p', { class: 'hint', text: _t('Nog niets gedeeld.') }) : null,
      h('p', { class: 'hint', text: _t('Artiesten tellen het zwaarst, dan genres, dan dezelfde nummers.') }),
      mo ? h('div', { class: 'mp-moment' }, h('span', { class: 'mp-mo-ic', html: CLOCK_IC }),
        h('div', {}, h('b', { text: _t('Luistermoment: {0}%', mo.pct) }),
          h('small', { text: (mo.pct >= 50 ? _t('Jullie luisteren vaak op dezelfde momenten') : mo.pct >= 25 ? _t('Jullie luisteren soms op dezelfde momenten') : _t('Jullie luisteren meestal op andere momenten')) + (mo.when ? _t(', allebei het meest {0}', mo.when) : '') + _t('. Telt niet mee voor de smaakmatch.') }))) : null);
  }
  const all257 = (id, l) => (MP.more[id] || l.length <= 25 ? l : l.slice(0, 20));   // pb257: lange lijst: eerst 20 (minder om te tekenen)

  /* ---------- v1.1.0: elk onderdeel een eigen pagina, met een grote zijbalk zoals bij Instellingen ----------
     Overzicht = van alles een stukje; klik op een blok en je gaat naar de pagina met alles. "Luistert nu" (met songtekst) heeft een eigen pagina. */
  const PIC = {
    overzicht: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    nu: '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
    match: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
    genres: '<path d="M21 12.5A9 9 0 1 1 11.5 3v9.5z"/><path d="M15 3.3A9 9 0 0 1 20.7 9H15z"/>',
    artists: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v4M8.5 21h7"/>',
    tracks: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    recent: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5M12 7.5V12l3 2"/>',
    clock: '<path d="M4 20V11M9 20V5M14 20v-9M19 20v-5"/>',
    mylists: '<path d="M4 6h12M4 12h12M4 18h7"/><path d="M18 14v7M14.5 17.5h7"/>',
    dj: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="2.5" y="14" width="5" height="7" rx="2"/><rect x="16.5" y="14" width="5" height="7" rx="2"/>',
    youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>',
    playlist: '<path d="M3 6h13M3 11h13M3 16h7"/><path d="M14.5 14.5l6.5 3.5-6.5 3.5z"/>',
    compare: '<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2.5 20a4.5 4.5 0 0 1 9 0M12.5 20a4.5 4.5 0 0 1 9 0"/>',
    records: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
    wrapped: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M10 13.5l2-1v5"/>',
    hub: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M17 4.5v9"/><circle cx="15.5" cy="14" r="1.8"/><path d="M17 4.5l3 1"/>',
  };
  const pic = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PIC[k] || PIC.overzicht) + '</svg>';
  const PERIOD_T = _ta({ '7d': 'de afgelopen 7 dagen', '4w': 'de afgelopen 4 weken', '12m': 'de afgelopen 12 maanden', all: 'altijd' }, '7d', '4w', '12m');
  const NO_PERIOD = { nu: 1, mylists: 1, playlist: 1, records: 1, wrapped: 1 };
  const MORE = 25;   // langere lijsten: eerst zoveel
  const isMe = () => MP.uid === S.me?.uid;
  const statsOk = () => !!(MP.data && !MP.data.hidden && MP.data.total);
  const listsOf = (d) => { const P = X.player ? X.player() : null; if (!P) return false; if (d.me) return true; return !!((Array.isArray(d.sp_playlists) && d.sp_playlists.length) || (d.am_playlists && Array.isArray(d.am_playlists.items) && d.am_playlists.items.length)); };
  function pageList() {
    const d = statsOk() ? MP.data : null, a = X.activityOf(MP.uid);
    const L = [{ id: 'overzicht', t: _t('Overzicht'), d: d ? fmtTime(d.total.ms) + ' · ' + fmtN(d.total.n) + (d.total.n === 1 ? _t(' nummer') : _t(' nummers')) : _t('Alles in één oogopslag') },
      { id: 'nu', t: a && ytIdOf(a) ? _t('Kijkt nu') : _t('Luistert nu'), d: a ? a.t + ' · ' + a.a : (isMe() ? _t('Je luistert nu niets') : _t('Luistert nu niets')) }];
    if (!d) return L;
    if (d.match) L.push({ id: 'match', t: _t('Smaakmatch'), d: _t('{0}% met jou', d.match.pct) });
    L.push({ id: 'genres', t: _t('Genres'), d: d.genres[0] ? _t('Vooral {0}', d.genres[0].name) : _t('Nog geen genres') });
    L.push({ id: 'artists', t: _t('Artiesten'), d: d.artists[0] ? '#1 ' + d.artists[0].name : _t('Nog geen artiesten') });
    L.push({ id: 'tracks', t: _t('Nummers'), d: d.tracks[0] ? '#1 ' + d.tracks[0].title : _t('Nog geen nummers') });
    L.push({ id: 'recent', t: _t('Recent'), d: d.recent[0] ? d.recent[0].title + ' · ' + ago(d.recent[0].at) : _t('Nog niets') });
    if (d.clock && d.clock.hours.some(Boolean)) { const ci = clockInfo(d.clock); L.push({ id: 'clock', t: _t('Luisterklok'), d: _t('Piek rond {0} · {1}', hh(ci.peak), ci.best.type.toLowerCase()) }); }
    if (d.match) L.push({ id: 'compare', t: _t('Vergelijken'), d: _t('Jij en {0} naast elkaar', nameOf(MP.uid)) });   // v1.2.0
    L.push({ id: 'records', t: _t('Records'), d: _t('Reeksen en ontdekkingen') });
    L.push({ id: 'wrapped', t: _t('Maandoverzicht'), d: monthName(MP.month || thisMonth()) });
    if (listsOf(d)) L.push({ id: 'mylists', t: _t('Afspeellijsten'), d: d.me ? _t('Spotify en Apple Music') : _t('Gedeeld uit Spotify en Apple Music') });
    if ((d.dj && d.dj.length) || (d.dj_recent && d.dj_recent.length) || (a && DJN[a.dj])) L.push({ id: 'dj', t: 'DJ', d: a && DJN[a.dj] ? _t('Draait nu in {0}', DJN[a.dj]) : fmtN((d.dj || []).length) + ((d.dj || []).length === 1 ? _t(' nummer') : _t(' nummers')) + ' gedraaid' });
    if ((d.videos && d.videos.length) || (d.videos_recent && d.videos_recent.length) || ytIdOf(a)) L.push({ id: 'youtube', t: _t('YouTube'), d: ytIdOf(a) ? _t('Kijkt nu') : 'Muziekvideo’s' });
    if (d.playlist || d.me) L.push({ id: 'playlist', t: _t('YouTube-afspeellijst'), d: d.playlist ? d.playlist.title : _t('Nog geen afspeellijst') });
    return L;
  }
  function pageSub(id) {
    const per = _t('Over {0}', PERIOD_T[MP.period]);
    const a = X.activityOf(MP.uid);
    return ({
      nu: a ? (a.pl === false ? _t('Gepauzeerd') : ytIdOf(a) ? _t('Kijkt nu naar een muziekvideo') : _t('Luistert nu, met de songtekst')) : _t('Wat er nu speelt, met de songtekst'),
      match: _t('Hoeveel jullie muzieksmaak op elkaar lijkt · {0}', PERIOD_T[MP.period]),
      genres: _t('Verdeeld naar luistertijd · {0}', PERIOD_T[MP.period]),
      artists: _t('Meest geluisterd · {0}', PERIOD_T[MP.period]),
      artist: _t('Artiest · {0}', PERIOD_T[MP.period]),
      genre: _t('Genre · {0}', PERIOD_T[MP.period]),
      track: (MP.track && MP.track.a ? MP.track.a + ' · ' : '') + 'nummer',
      compare: _t('Jij en {0} naast elkaar · {1}', nameOf(MP.uid), PERIOD_T[MP.period]),
      records: _t('Reeksen, je beste dag en nieuwe ontdekkingen · altijd'),
      wrapped: _t('Je maand in muziek, om te delen'),
      tracks: _t('Meest geluisterd · {0}', PERIOD_T[MP.period]),
      recent: _t('De laatst geluisterde nummers'),
      clock: _t('Wanneer er geluisterd wordt · {0}', PERIOD_T[MP.period]),
      mylists: _t('Spotify en Apple Music'),
      dj: _t('Serato DJ en rekordbox · {0}', PERIOD_T[MP.period]),
      youtube: _t('Muziekvideo’s via de Infinitum-extensie · {0}', PERIOD_T[MP.period]),
      playlist: _t('Een eigen afspeellijst van YouTube'),
    })[id] || per;
  }

  /* --- kleine bouwstenen --- */
  const gHue = (name) => { const ic = GENRE_IC[String(name || '').trim().toLowerCase()]; return ic ? ic[0] : hueOf(String(name || ''), 3); };
  function donut(list, cls, center) {
    let at = 0;
    const stops = list.filter((g) => g.pct > 0).map((g) => { const a = at; at = Math.min(100, at + g.pct); return _t('hsl({0} 72% 60%) {1}% {2}%', gHue(g.name), a.toFixed(2), at.toFixed(2)); });
    if (at < 100) stops.push('rgba(255,255,255,.08) ' + at.toFixed(2) + '% 100%');
    return h('div', { class: 'mp-donut ' + (cls || ''), style: 'background:conic-gradient(' + stops.join(',') + ')' }, h('div', { class: 'mp-donut-c' }, ...(center || [])));
  }
  const ring = (pct, label) => h('div', { class: 'mp-ring', style: '--p:' + Math.max(0, Math.min(100, pct)) }, h('div', { class: 'mp-ring-c' }, h('b', { text: pct + '%' }), label ? h('small', { text: label }) : null));
  const initial = (n) => (String(n || '').trim().match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase();
  /* v1.1.1 (pb276): foto's van artiesten (Deezer, via de server: /api/music-phone artist_pics). Pas opzoeken als het rondje (bijna) in beeld komt;
     per keer hooguit 10 namen en 1 keer per seconde. Onthouden op dit apparaat (niet gevonden: 3 dagen). Geen foto: de beginletter blijft staan. */
  const ARTIST_RE = /^https:\/\/(?:e-)?cdns?-images\.dzcdn\.net\/images\/artist\/[0-9a-f]{32}\/[0-9]{2,4}x[0-9]{2,4}-[^\s"'()<>\\]{1,80}$/;
  const AP_KEY = 'infinitum-artpics', AP_MISS = 3 * 864e5, AP_HIT = 30 * 864e5;
  const apKey = (n) => String(n || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const AP = { mem: new Map(), q: [], busy: false, t: 0, off: 0, store: null };
  const apStore = () => { if (AP.store) return AP.store; try { AP.store = JSON.parse(localStorage.getItem(AP_KEY) || '{}') || {}; } catch { AP.store = {}; } return AP.store; };
  const apSave = () => { try { const s = apStore(), ks = Object.keys(s); if (ks.length > 800) ks.sort((a, b) => s[a].at - s[b].at).slice(0, ks.length - 800).forEach((k) => delete s[k]); localStorage.setItem(AP_KEY, JSON.stringify(s)); } catch {} };
  function artistPic(name) {
    const k = apKey(name); if (!k) return Promise.resolve('');
    if (AP.mem.has(k)) return AP.mem.get(k);
    const c = apStore()[k];
    if (c && (c.u ? ARTIST_RE.test(c.u) && Date.now() - c.at < AP_HIT : Date.now() - c.at < AP_MISS)) { const p = Promise.resolve(c.u || ''); AP.mem.set(k, p); return p; }
    if (!pbCall || Date.now() - AP.off < 600000) return Promise.resolve('');   // server zonder pb276 (of net een fout): even niet
    const p = new Promise((ok) => { AP.q.push({ k, name: String(name).slice(0, 120), ok }); apKick(); });
    AP.mem.set(k, p);
    return p;
  }
  function apKick() { if (!AP.busy && !AP.t && AP.q.length) AP.t = setTimeout(apRun, 150); }
  function apRun() {
    AP.t = 0;
    if (AP.busy || !AP.q.length) return;
    const jobs = AP.q.splice(0, 10); AP.busy = true;
    let wait = 1100;
    pbCall('/api/music-phone', { action: 'artist_pics', names: jobs.map((j) => j.name) }).then((r) => {
      if (r && r.busy) { AP.q.unshift(...jobs); return; }
      const pics = r && Array.isArray(r.pics) ? r.pics : [];
      jobs.forEach((j, i) => {
        const u = pics[i];
        if (u === null || u === undefined) { AP.mem.delete(j.k); j.ok(''); return; }   // fout bij Deezer: een volgende keer opnieuw
        const ok = typeof u === 'string' && ARTIST_RE.test(u) ? u : '';
        apStore()[j.k] = { u: ok, at: Date.now() }; j.ok(ok);
      });
      apSave();
    }).catch(() => { AP.off = Date.now(); jobs.forEach((j) => { AP.mem.delete(j.k); j.ok(''); }); AP.q.splice(0).forEach((j) => { AP.mem.delete(j.k); j.ok(''); }); wait = 0; })
      .finally(() => { AP.busy = false; if (AP.q.length) AP.t = setTimeout(apRun, wait); });
  }
  function artAv(name, cls) {
    const el = h('span', { class: 'mp-aav ' + (cls || ''), style: '--gh:' + hueOf(String(name || ''), 1), 'aria-hidden': 'true', text: initial(name) });
    const look = () => artistPic(name).then((u) => {
      if (!u || !el.isConnected) return;
      const img = h('img', { src: /big/.test(cls || '') ? u.replace(/\/250x250-/, '/500x500-') : u, alt: '', decoding: 'async', referrerpolicy: 'no-referrer' });
      img.addEventListener('load', () => el.classList.add('pic'), { once: true });
      img.addEventListener('error', () => img.remove(), { once: true });
      el.append(img);
    });
    if (ART_SEEN) { el.mpLook = look; setTimeout(() => { if (el.isConnected && el.mpLook) ART_SEEN.observe(el); }, 0); } else look();
    return el;
  }
  /* v1.1.2 (pb277): klik op een artiest = een eigen pagina met een grote foto, genres, cijfers, de nummers, populair op Deezer en wie erop lijkt */
  function artClick(el, name) {
    if (!name) return el;
    el.classList.add('mp-click'); el.setAttribute('role', 'button'); el.tabIndex = 0; el.title = _t('Meer over {0}', name);
    el.addEventListener('click', (e) => { if (e.target.closest('a, .pv-btn')) return; e.stopPropagation(); openArtist(name); });
    el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); e.stopPropagation(); openArtist(name); } });
    return el;
  }
  function openArtist(name) { openSub('artist', String(name)); }
  /* v1.2.0: subpagina's (artiest, genre, nummer) horen bij een onderdeel van de zijbalk; terug = waar je vandaan kwam */
  const SUBP = { artist: 'artists', genre: 'genres', track: 'tracks' };
  function openSub(kind, val) {
    MP.stack = MP.stack || [];
    if (MP.page) MP.stack.push({ page: MP.page, artist: MP.artist, genre: MP.genre, track: MP.track });
    if (MP.stack.length > 30) MP.stack.shift();
    if (kind === 'artist') MP.artist = val; else if (kind === 'genre') MP.genre = val; else MP.track = val;
    MP.page = ''; go(kind, true);
  }
  function subBack() {
    const p = (MP.stack || []).pop();
    if (!p) { go(SUBP[MP.page] || 'overzicht'); return; }
    Object.assign(MP, { artist: p.artist, genre: p.genre, track: p.track });
    MP.page = ''; go(SUBP[p.page] || pageList().some((x) => x.id === p.page) ? p.page : 'overzicht', true);
  }
  const subOk = () => (MP.page === 'artist' ? !!MP.artist : MP.page === 'genre' ? !!MP.genre : MP.page === 'track' ? !!(MP.track && MP.track.t) : false);
  const openTrack = (t, a) => openSub('track', { t: String(t || ''), a: String(a || '') });
  const AI = new Map();   // uid|artiest -> { srv, dz } (undefined = nog bezig, null = niets)
  function artistData(name) {
    const k = MP.uid + '|' + apKey(name);
    let x = AI.get(k);
    if (x && Date.now() - x.at < 600000) return x;
    x = { srv: undefined, dz: undefined, at: Date.now() };
    AI.set(k, x);
    const done = () => { if (MP.page === 'artist' && apKey(MP.artist) === apKey(name)) paint(); };
    if (!pbCall) { x.srv = null; x.dz = null; return x; }
    pbCall('/api/music-profile', { uid: MP.uid, action: 'artist', name }).then((r) => { x.srv = r && r.ok ? r : null; }).catch(() => { x.srv = null; }).finally(done);
    const dz = (n) => pbCall('/api/music-phone', { action: 'artist_info', name }).then((r) => {
      if (r && r.busy && n < 5) return new Promise((ok) => setTimeout(ok, 1100)).then(() => dz(n + 1));
      x.dz = r && r.ok && r.found ? r : null;
    }).catch(() => { x.dz = null; });
    dz(0).finally(done);
    return x;
  }
  function photoEl(name, url, cls) {
    const el = h('span', { class: 'mp-aav ' + (cls || ''), style: '--gh:' + hueOf(String(name || ''), 1), 'aria-hidden': 'true', text: initial(name) });
    const put = (u) => {
      if (!u || !ARTIST_RE.test(u) || el.mpDone) return;
      el.mpDone = true;
      const img = h('img', { src: u, alt: '', decoding: 'async', loading: 'lazy', referrerpolicy: 'no-referrer' });
      img.addEventListener('load', () => el.classList.add('pic'), { once: true });
      img.addEventListener('error', () => img.remove(), { once: true });
      el.append(img);
    };
    el.mpPut = put;
    if (url) put(url);
    return el;
  }
  const fmtFans = (n) => (n >= 1e6 ? (n / 1e6).toLocaleString('nl-NL', { maximumFractionDigits: n >= 1e7 ? 0 : 1 }) + ' mln' : fmtN(n));
  const dayShort = (d) => (d ? new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const titleKey = (v) => apKey(String(v || '').replace(/\(.*?\)|\[.*?\]|\s-\s.*$/g, ''));
  const byArtist = (a, k) => apKey(a) === k || String(a || '').split(/\s*(?:,|&|\bx\b|\bfeat\.?|\bft\.?|\bwith\b)\s*/i).some((y) => apKey(y) === k);
  function artistPage(d) {
    const name = MP.artist, k = apKey(name), who = isMe() ? 'jou' : nameOf(MP.uid);
    const L = d.artists || [], i = L.findIndex((x) => apKey(x.name) === k), me = i >= 0 ? L[i] : null;
    const x = artistData(name), s = x.srv, z = x.dz, loading = s === undefined || z === undefined;
    const genres = (s && s.genres && s.genres.length ? s.genres : me && me.g) || [];
    const tags = (s && s.tags ? s.tags : []).filter((t) => !genres.some((g) => g.toLowerCase() === t.toLowerCase()));
    const photo = photoEl(name, '', 'xl');
    const hero = h('div', { class: 'mp-ar-hero mp-card', style: '--gh:' + hueOf(name, 1) }, h('div', { class: 'mp-ar-bg', 'aria-hidden': 'true' }), photo,
      h('div', { class: 'mp-ar-t' },
        h('small', { class: 'mp-kicker', text: me ? _t('#{0} bij {1} · {2}', (i + 1), who, PERIOD_T[MP.period]) : _t('Artiest') }),
        h('h2', { class: 'mp-ar-n', text: (s && s.n && s.name) || (z && z.name) || name }),
        genres.length ? h('div', { class: 'mp-chips mp-ar-chips' }, genres.map((g) => h('button', { class: 'mp-chip mp-gchip', type: 'button', style: '--gh:' + gHue(g), 'data-genre': g, title: _t('Meer over {0}', g) }, genreIcon(g), g))) : loading ? null : h('small', { class: 'mp-ar-none', text: _t('Genres nog niet bekend') }),
        tags.length ? h('p', { class: 'mp-ar-tags', text: tags.slice(0, 6).join(' · ') }) : null,
        z && (z.fans || z.albums) ? h('p', { class: 'mp-ar-meta', text: [z.fans ? _t('{0} fans op Deezer', fmtFans(z.fans)) : '', z.albums ? fmtN(z.albums) + (z.albums === 1 ? _t(' album') : _t(' albums')) : ''].filter(Boolean).join(' · ') }) : null));
    const big = (u) => String(u || '').replace(/\/[0-9]{2,4}x[0-9]{2,4}-/, '/500x500-');
    const setBg = (u) => { if (u && ARTIST_RE.test(u)) hero.style.setProperty('--ar-bg', 'url("' + u + '")'); };
    if (z && z.pic) { photo.mpPut(big(z.pic)); setBg(big(z.pic)); } else artistPic(name).then((u) => { if (u) { photo.mpPut(big(u)); setBg(big(u)); } });
    const tiles = [];
    if (me) tiles.push(tile('#' + (i + 1), _t('in de top')), tile(fmtPct(me.pct), _t('van alle nummers')), tile(fmtN(me.n) + '×', 'geluisterd'), tile(fmtTime(me.ms), 'luistertijd'));
    if (s && s.n) tiles.push(tile(fmtN(s.n) + '×', _t('altijd · {0}', fmtTime(s.ms))));
    if (s && s.days) tiles.push(tile(fmtN(s.days), s.days === 1 ? _t('dag geluisterd') : _t('dagen geluisterd')));
    if (s && s.first) tiles.push(tile(dayShort(s.first), _t('voor het eerst')));
    if (s && s.last) tiles.push(tile(ago(s.last), _t('laatst geluisterd')));
    const out = [hero];
    if (!me && !loading && !(s && s.n)) out.push(h('p', { class: 'hint', text: _t('{0} nog niet naar {1} geluisterd via Infinitum.', (isMe() ? _t('Je hebt') : _t('{0} heeft', nameOf(MP.uid))), name) }));
    else if (!me) out.push(h('p', { class: 'hint', text: _t('Niet in de top van {0}.', PERIOD_T[MP.period]) }));
    if (tiles.length) out.push(h('div', { class: 'mp-tiles mp-tiles4 mp-ar-tiles' }, tiles));
    if (s && Array.isArray(s.weeks) && s.weeks.some((w) => w.n)) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Per week') }), weekChart(s.weeks, _t('Hoe vaak per week, de afgelopen 26 weken'))));   // v1.2.0 (pb278)
    if (s && s.viewer && s.n) {
      const v = s.viewer, mx = Math.max(s.n, v.n, 1);
      out.push(h('section', { class: 'mp-sec mp-card mp-ar-cmp' }, h('h4', { text: _t('Jij en {0}', nameOf(MP.uid)) }),
        h('div', { class: 'mp-ar-cmpr' }, h('small', { text: nameOf(MP.uid) }), bar(s.n / mx * 100), h('b', { text: fmtN(s.n) + '×' })),
        h('div', { class: 'mp-ar-cmpr mp-ar-you' }, h('small', { text: _t('Jij') }), bar(v.n / mx * 100), h('b', { text: fmtN(v.n) + '×' })),
        h('p', { class: 'hint', text: v.n ? _t('{0} Alles sinds het begin.', (v.n > s.n ? _t('Jij luisterde vaker naar {0}.', name) : v.n === s.n ? _t('Precies even vaak.') : _t('{0} luisterde vaker naar {1}.', nameOf(MP.uid), name))) : _t('Jij hebt nog niet naar {0} geluisterd via Infinitum.', name) })));
    }
    const tr = s && s.tracks && s.tracks.length ? s.tracks : (d.tracks || []).filter((t) => byArtist(t.artist, k));
    if (tr.length) {
      const tmax = tr[0].n || 1;
      out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Meest geluisterde nummers{0}', (s && s.tracks && s.tracks.length ? _t(' (altijd)') : '')) }),
        h('ol', { class: 'mp-list mp-biglist' }, tr.map((t, j) => pvRow(h('li', { class: 'mp-row', 'data-mpt': t.title, 'data-mpa': t.artist },
          h('span', { class: 'mp-rk' }, h('span', { class: 'mp-rkn', text: String(j + 1) }), pvB(t.title, t.artist)), artFor(t.title, t.artist),
          h('span', { class: 'mp-rt' }, h('b', { text: t.title }), h('small', { text: (apKey(t.artist) === k ? '' : t.artist + ' · ') + fmtTime(t.ms) })),
          h('span', { class: 'mp-rp' }, h('b', { text: fmtN(t.n) + '×' }), bar(t.n / tmax * 100)))))),
        s && s.track_count > tr.length ? h('p', { class: 'hint', text: _t('{0} verschillende nummers in totaal.', fmtN(s.track_count)) }) : null));
    }
    if (z && z.top && z.top.length) {
      const heard = new Map(tr.map((t) => [titleKey(t.title), t.n]));
      out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Populair op Deezer') }),
        h('ol', { class: 'mp-list mp-biglist' }, z.top.map((t) => { const n = heard.get(titleKey(t.t)); return pvRow(h('li', { class: 'mp-row', 'data-mpt': t.t, 'data-mpa': name },
          h('span', { class: 'mp-artw' }, artFor(t.t, name, t.art), pvB(t.t, name)), h('span', { class: 'mp-rt' }, h('b', { text: t.t }), h('small', { text: t.al || name })),
          n ? h('span', { class: 'mp-ar-heard', text: _t('{0}× geluisterd', fmtN(n)) }) : null)); }))));
    }
    const rec = (d.recent || []).filter((r) => byArtist(r.artist, k)).slice(0, 5);
    if (rec.length) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Recent geluisterd') }),
      h('ol', { class: 'mp-list mp-biglist' }, rec.map((r) => pvRow(h('li', { class: 'mp-row', 'data-mpt': r.title, 'data-mpa': r.artist },
        h('span', { class: 'mp-artw' }, artFor(r.title, r.artist, r.art), pvB(r.title, r.artist)), h('span', { class: 'mp-rt' }, h('b', { text: r.title }), h('small', { text: r.artist })), h('span', { class: 'mp-rn', text: ago(r.at) })))))));
    if (z && z.related && z.related.length) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Lijkt op') }),
      h('div', { class: 'mp-ar-rel' }, z.related.map((r) => { const j = L.findIndex((y) => apKey(y.name) === apKey(r.name));
        return artClick(h('div', { class: 'mp-ar-ri' }, photoEl(r.name, r.pic, 'big'), h('b', { text: r.name }), j >= 0 ? h('small', { class: 'mp-ar-in', text: _t('#{0} bij {1}', (j + 1), who) }) : null), r.name); }))));
    if (loading) out.push(h('p', { class: 'hint', text: _t('Meer over {0} laden…', name) }));
    out.push(h('p', { class: 'hint', text: _t('Foto, fans, populaire nummers en artiesten die erop lijken komen van Deezer; genres van Apple Music en MusicBrainz.') }));
    return out;
  }
  /* ---------- v1.2.0 (pb278): zoeken, genre- en nummerpagina's, vergelijken, records, maandoverzicht en de hoofdpagina ---------- */
  function searchBox(id, ph) {
    const inp = h('input', { class: 'inp mp-search', type: 'search', placeholder: ph, autocomplete: 'off', spellcheck: 'false', 'aria-label': ph, value: (MP.q && MP.q[id]) || '' });
    const none = h('p', { class: 'hint mp-search-none', hidden: true });
    const run = () => {
      const q = inp.value.trim().toLowerCase(); (MP.q = MP.q || {})[id] = inp.value;
      const page = inp.closest('.mp-pg-b'); if (!page) return;
      page.classList.toggle('mp-q', !!q);
      let n = 0;
      page.querySelectorAll('[data-q]').forEach((el) => { const hit = !q || el.dataset.q.includes(q); el.hidden = !hit; if (hit) n++; });
      page.querySelectorAll('.mp-podium, .mp-tcards').forEach((el) => { el.classList.toggle('mp-flat', !!q); });
      none.hidden = !q || n > 0; none.textContent = _t('Niets gevonden met "{0}".', inp.value.trim());
    };
    inp.addEventListener('input', run);
    setTimeout(() => { if (inp.isConnected && inp.value) run(); }, 0);
    return h('div', { class: 'mp-searchw' }, h('span', { class: 'mp-search-ic', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>' }), inp, none);
  }
  // gegevens van de server die bij een pagina horen: één keer ophalen (5 minuten onthouden), daarna opnieuw tekenen
  const XC = new Map();
  function remote(key, call, ok) {
    let x = XC.get(key);
    if (x && (x.v === undefined || x.busy || Date.now() - x.at < 300000)) return x;
    if (x && x.v) {   // v1.2.2: verouderd maar er staat iets: dat blijven tonen en stil verversen (geen "Laden…")
      x.busy = true;
      call().then((r) => { if (ok(r)) x.v = r; }, () => {}).finally(() => { x.busy = false; x.at = Date.now(); if (root && root.isConnected) softPaint(); });
      return x;
    }
    x = { v: undefined, at: Date.now() }; XC.set(key, x);
    if (!pbCall) { x.v = null; return x; }
    call().then((r) => { x.v = ok(r) ? r : null; }, () => { x.v = null; }).finally(() => { x.at = Date.now(); if (root && root.isConnected) paint(); else if (hubRoot && hubRoot.isConnected) paintHub(); });
    return x;
  }
  const thisMonth = () => { const d = new Date(); return d.getFullYear() * 100 + d.getMonth() + 1; };
  const monthName = (m) => new Date(Math.floor(m / 100), m % 100 - 1, 1).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  const monthShort = (m) => new Date(Math.floor(m / 100), m % 100 - 1, 1).toLocaleDateString('nl-NL', { month: 'short' });
  const who3 = () => (isMe() ? 'jou' : nameOf(MP.uid));
  const loadingP = (t) => h('p', { class: 'hint mp-loading', text: t || _t('Laden…') });
  const needSrv = () => h('p', { class: 'hint', text: _t('Dit werkt pas na de server-update pb278 (PocketBase).') });
  // tijdlijn per week (26 weken), met uitleg per staafje
  function weekChart(weeks, label) {
    const max = Math.max(1, ...weeks.map((w) => w.n));
    let lastM = 0;
    return withTips(h('div', { class: 'mp-wk-wrap' },
      h('div', { class: 'mp-wk', role: 'img', 'aria-label': label || _t('Per week, de afgelopen 26 weken') }, weeks.map((w) => h('div', { class: 'mp-wk-b' + (w.n ? '' : ' zero'), tabindex: '0',
        'data-tip': _t('Week van {0}\n{1}', dayShort(w.w), (w.n ? _t('{0}× geluisterd · {1}', fmtN(w.n), fmtTime(w.ms)) : _t('Niet geluisterd'))) }, h('i', { style: 'height:' + (w.n ? Math.max(4, Math.round(w.n / max * 100)) : 0) + '%' })))),
      h('div', { class: 'mp-wk-x' }, weeks.map((w) => { const m = Math.floor(w.w / 100); const show = m !== lastM; lastM = m; return h('small', { text: show ? monthShort(m) : '' }); }))));
  }
  function wdChart(vals, fmt) {
    const max = Math.max(1, ...vals), top = vals.indexOf(Math.max(...vals));
    return withTips(h('div', { class: 'mp-wc-wrap' }, h('div', { class: 'mp-wc', role: 'img', 'aria-label': _t('Per dag van de week') },
      vals.map((v, i) => h('div', { class: 'mp-wc-d' + (i === top && v ? ' top' : ''), tabindex: '0', 'data-tip': cap(DAYS_L[i]) + '\n' + fmt(v) },
        h('small', { class: 'mp-wc-v', text: v ? fmt(v) : '' }), h('span', { class: 'mp-wc-bar' }, h('i', { style: 'height:' + (v ? Math.max(3, Math.round(v / max * 100)) : 0) + '%' })), h('small', { class: 'mp-wc-l', text: DAYS[i] }))))));
  }
  const artGrid = (list, sub) => h('div', { class: 'mp-ar-rel' }, list.map((x) => artClick(h('div', { class: 'mp-ar-ri' }, x.pic ? photoEl(x.name, x.pic, 'big') : artAv(x.name, 'big'), h('b', { text: x.name }), sub ? h('small', { class: 'mp-ar-in', text: sub(x) }) : null), x.name)));
  const trackList = (list, meta) => h('ol', { class: 'mp-list mp-biglist' }, list.map((t, j) => pvRow(h('li', { class: 'mp-row', 'data-mpt': t.title, 'data-mpa': t.artist },
    h('span', { class: 'mp-rk' }, h('span', { class: 'mp-rkn', text: String(j + 1) }), pvB(t.title, t.artist)), artFor(t.title, t.artist),
    h('span', { class: 'mp-rt' }, h('b', { text: t.title }), h('small', { text: t.artist })), meta ? meta(t) : h('span', { class: 'mp-rn', text: fmtN(t.n) + '×' })))));

  /* --- genre --- */
  function genrePage(d) {
    const g = MP.genre, gl = g.toLowerCase(), i = d.genres.findIndex((x) => x.name.toLowerCase() === gl), info = i >= 0 ? d.genres[i] : null;
    const arts = d.artists.filter((x) => Array.isArray(x.g) && x.g.some((y) => y.toLowerCase() === gl));
    const keys = arts.map((x) => apKey(x.name));
    const trs = d.tracks.filter((t) => keys.some((k) => byArtist(t.artist, k)));
    const out = [h('div', { class: 'mp-g-hero mp-card mp-gn-hero', style: '--gh:' + gHue(g) }, h('div', { class: 'mp-gn-ic' }, genreIcon(g)),
      h('div', { class: 'mp-g-hero-t' }, h('small', { class: 'mp-kicker', text: info ? _t('#{0} genre bij {1} · {2}', (i + 1), who3(), PERIOD_T[MP.period]) : _t('Genre') }), h('h3', { text: g }),
        h('p', { text: info ? _t('{0} van alle luistertijd, ongeveer {1}.', fmtPct(info.pct), fmtTime(d.total.ms * info.pct / 100)) : _t('Niet bij de genres van {0}.', PERIOD_T[MP.period]) }),
        arts.length ? h('p', { class: 'mp-ar-meta', text: fmtN(arts.length) + (arts.length === 1 ? _t(' artiest') : _t(' artiesten')) + _t(' uit de top · ') + fmtN(trs.length) + (trs.length === 1 ? _t(' nummer') : _t(' nummers')) }) : null))];
    if (!d.artists.some((x) => Array.isArray(x.g))) out.push(h('p', { class: 'hint', text: _t('Welke artiesten bij een genre horen, werkt pas na de server-update pb277 (PocketBase).') }));
    if (arts.length) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Artiesten in {0}', g) }), artGrid(arts, (x) => '#' + (d.artists.indexOf(x) + 1) + ' · ' + fmtPct(x.pct))));
    else if (d.artists.some((x) => Array.isArray(x.g))) out.push(h('p', { class: 'hint', text: _t('Geen artiesten uit de top in dit genre (de genres van sommige artiesten worden nog opgezocht).') }));
    if (trs.length) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Nummers in {0}', g) }), trackList(trs)));
    const others = d.genres.filter((x) => x.name.toLowerCase() !== gl).slice(0, 10);
    if (others.length) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Andere genres') }), h('div', { class: 'mp-chips' }, others.map((x) => h('button', { class: 'mp-chip mp-gchip', type: 'button', style: '--gh:' + gHue(x.name), 'data-genre': x.name }, genreIcon(x.name), x.name + ' · ' + fmtPct(x.pct))))));
    return out;
  }

  /* --- één nummer --- */
  function trackPage(d) {
    const t = MP.track, k = titleKey(t.t), ak = apKey(t.a);
    const i = d.tracks.findIndex((x) => titleKey(x.title) === k && apKey(x.artist) === ak), me = i >= 0 ? d.tracks[i] : null;
    const x = remote(_t('track|{0}|{1}|{2}', MP.uid, t.t, t.a), () => pbCall('/api/music-profile', { uid: MP.uid, action: 'track', title: t.t, artist: t.a }), (r) => r && r.ok), s = x.v;
    const firstArt = String(t.a || '').split(/\s*(?:,|&|\bfeat\.?|\bft\.?)\s*/i)[0] || t.a;
    const rec = (d.recent || []).find((r) => r.art && titleKey(r.title) === k);
    const out = [h('div', { class: 'mp-ar-hero mp-card mp-tr-hero', style: '--gh:' + hueOf(t.t + t.a, 2) }, h('div', { class: 'mp-ar-bg', 'aria-hidden': 'true' }),
      h('span', { class: 'mp-tr-art' }, artFor(t.t, t.a, rec ? rec.art : ''), pvB(t.t, t.a)),
      h('div', { class: 'mp-ar-t' }, h('small', { class: 'mp-kicker', text: me ? _t('#{0} nummer bij {1} · {2}', (i + 1), who3(), PERIOD_T[MP.period]) : _t('Nummer') }),
        h('h2', { class: 'mp-ar-n', text: (s && s.title) || t.t }),
        artClick(h('span', { class: 'mp-tr-by' }, artAv(firstArt, 'sm'), h('span', { text: t.a })), firstArt)))];
    const tiles = [];
    if (me) tiles.push(tile('#' + (i + 1), _t('in de top')), tile(fmtN(me.n) + '×', 'geluisterd'), tile(fmtTime(me.ms), 'luistertijd'));
    if (s && s.n) tiles.push(tile(fmtN(s.n) + '×', _t('altijd · {0}', fmtTime(s.ms))), tile(fmtN(s.days), s.days === 1 ? _t('dag geluisterd') : _t('dagen geluisterd')));
    if (s && s.first) tiles.push(tile(dayShort(s.first), _t('voor het eerst')));
    if (s && s.last) tiles.push(tile(ago(s.last), _t('laatst geluisterd')));
    if (s && s.best) tiles.push(tile(fmtN(s.best.n) + '×', _t('op één dag ({0})', dayShort(s.best.day))));
    if (tiles.length) out.push(h('div', { class: 'mp-tiles mp-tiles4 mp-ar-tiles' }, tiles));
    if (s === undefined) out.push(loadingP());
    else if (s === null) out.push(needSrv());
    else {
      if (!s.n) out.push(h('p', { class: 'hint', text: _t('{0} dit nummer nog niet geluisterd via Infinitum.', (isMe() ? _t('Je hebt') : _t('{0} heeft', nameOf(MP.uid)))) }));
      if (s.weeks && s.weeks.some((w) => w.n)) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Per week') }), weekChart(s.weeks, _t('Hoe vaak per week, de afgelopen 26 weken'))));
      if (s.weekday && s.weekday.some(Boolean)) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Per dag van de week') }), wdChart(s.weekday, (v) => fmtN(v) + '×')));
      const fr = (s.friends || []).filter((f) => !f.me || !isMe());
      out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Wie luistert dit nog meer?') }),
        fr.length ? h('div', { class: 'mp-tr-fr' }, fr.map((f) => h('button', { class: 'mp-tr-f', type: 'button', title: f.me ? _t('Jouw muziekprofiel') : _t('Muziekprofiel van {0}', f.name), onclick: () => goFriend(f.uid, { track: t }) },
          avatar(f.uid, f.name, 40, true, true), h('b', { text: f.me ? _t('Jij') : f.name }), h('small', { text: _t('{0}× geluisterd', fmtN(f.n)) }))))
          : h('p', { class: 'hint', text: _t('Nog niemand van je vrienden (die hun muziekprofiel met jou delen).') })));
    }
    return out;
  }
  // naar het profiel van een vriend (op dezelfde artiest of hetzelfde nummer), en met Terug weer hierheen
  function goFriend(uid, at) {
    const cur = MP.uid, back = MP.back, here = MP.page === 'track' ? { track: MP.track } : MP.page === 'artist' ? { artist: MP.artist } : MP.page;
    const b = () => open(cur, back, here); if (back && back.mpHub) b.mpHub = true;
    open(uid, b, at);
  }

  /* --- vergelijken --- */
  function comparePage(d) {
    const x = remote('mine|' + MP.period, () => pbCall('/api/music-profile', { uid: S.me.uid, period: MP.period }), (r) => r && !r.hidden && r.total), m = x.v;
    if (m === undefined) return [loadingP(_t('Jouw cijfers laden…'))];
    if (!m) return [h('p', { class: 'hint', text: _t('Je eigen cijfers konden niet geladen worden.') })];
    const him = nameOf(MP.uid), me = S.me.uid;
    const side = (uid, name, D) => h('div', { class: 'mp-cmp-p' }, avatar(uid, nameOf(uid), 56, true, true), h('b', { text: name }),
      h('small', { text: fmtTime(D.total.ms) + ' · ' + fmtN(D.total.n) + (D.total.n === 1 ? _t(' nummer') : _t(' nummers')) }), D.genres[0] ? h('span', { class: 'mp-chip mp-gchip', style: '--gh:' + gHue(D.genres[0].name) }, genreIcon(D.genres[0].name), D.genres[0].name) : null);
    const duel = (label, a, b, fmt) => { const mx = Math.max(a, b, 1); return h('div', { class: 'mp-duel' }, h('b', { class: 'mp-duel-a' + (a > b ? ' win' : ''), text: fmt(a) }),
      h('div', { class: 'mp-duel-m' }, h('small', { text: label }), h('div', { class: 'mp-duel-bars' }, h('span', { class: 'mp-duel-l' }, h('i', { style: 'width:' + (a / mx * 100).toFixed(1) + '%' })), h('span', { class: 'mp-duel-r' }, h('i', { style: 'width:' + (b / mx * 100).toFixed(1) + '%' })))),
      h('b', { class: 'mp-duel-b' + (b > a ? ' win' : ''), text: fmt(b) })); };
    const days = daysIn(d) || 1, ciA = clockInfo(m.clock || { hours: new Array(24).fill(0), week: new Array(7).fill(0) }), ciB = clockInfo(d.clock || { hours: new Array(24).fill(0), week: new Array(7).fill(0) });
    const out = [h('div', { class: 'mp-cmp-head mp-card' }, side(me, _t('Jij'), m), d.match ? ring(d.match.pct, 'smaakmatch') : h('span', { class: 'mp-cmp-vs', text: _t('vs') }), side(MP.uid, him, d)),
      h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('In cijfers') }),
        h('div', { class: 'mp-duel-h' }, h('small', { text: _t('Jij') }), h('small', { text: him })),
        duel(_t('Luistertijd'), m.total.ms, d.total.ms, fmtTime), duel(_t('Nummers'), m.total.n, d.total.n, fmtN), duel(_t('Artiesten'), m.artist_count, d.artist_count, fmtN),
        duel(_t('Per dag'), m.total.ms / days, d.total.ms / days, fmtTime),
        ciA.sum && ciB.sum ? h('p', { class: 'hint', text: _t('Jij bent vooral een {0}, {1} een {2}.', ciA.best.type.toLowerCase(), him, ciB.best.type.toLowerCase()) }) : null)];
    const rankIn = (L, name) => L.findIndex((y) => apKey(y.name) === apKey(name));
    const both = m.artists.filter((a) => rankIn(d.artists, a.name) >= 0).slice(0, 12);
    out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Allebei in jullie top') }), both.length
      ? h('ol', { class: 'mp-list mp-biglist' }, both.map((a) => artClick(h('li', { class: 'mp-row' }, artAv(a.name), h('span', { class: 'mp-rt' }, h('b', { text: a.name }), h('small', { text: _t('#{0} bij jou · #{1} bij {2}', (rankIn(m.artists, a.name) + 1), (rankIn(d.artists, a.name) + 1), him) })),
        h('span', { class: 'mp-rn', text: fmtN(a.n) + '× · ' + fmtN(d.artists[rankIn(d.artists, a.name)].n) + '×' })), a.name)))
      : h('p', { class: 'hint', text: _t('Nog geen artiesten die allebei in de top staan.') })));
    const tipsMe = d.artists.filter((a) => rankIn(m.artists, a.name) < 0).slice(0, 8), tipsHim = m.artists.filter((a) => rankIn(d.artists, a.name) < 0).slice(0, 8);
    if (tipsMe.length || tipsHim.length) out.push(h('div', { class: 'mp-cols2' },
      tipsMe.length ? h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Tips voor jou') }), h('p', { class: 'hint', text: _t('In de top van {0}, maar niet in de jouwe.', him) }), artGrid(tipsMe, (a) => '#' + (rankIn(d.artists, a.name) + 1) + _t(' bij ') + him)) : null,
      tipsHim.length ? h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Tips voor {0}', him) }), h('p', { class: 'hint', text: _t('In jouw top, maar niet in die van {0}.', him) }),
        h('div', { class: 'mp-ar-rel' }, tipsHim.map((a) => h('div', { class: 'mp-ar-ri' }, artAv(a.name, 'big'), h('b', { text: a.name }), h('small', { class: 'mp-ar-in', text: _t('#{0} bij jou', (rankIn(m.artists, a.name) + 1)) }))))) : null));
    const gn = []; for (const g of [...m.genres, ...d.genres]) if (!gn.includes(g.name)) gn.push(g.name);
    if (gn.length) {
      const pc = (L, n) => (L.find((x) => x.name === n) || { pct: 0 }).pct, gmax = Math.max(1, ...gn.map((n) => Math.max(pc(m.genres, n), pc(d.genres, n))));
      out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Genres naast elkaar') }), h('div', { class: 'mp-duel-h' }, h('small', { text: _t('Jij') }), h('small', { text: him })),
        gn.sort((a, b) => (pc(m.genres, b) + pc(d.genres, b)) - (pc(m.genres, a) + pc(d.genres, a))).slice(0, 8).map((n) => { const a = pc(m.genres, n), b = pc(d.genres, n);
          return h('div', { class: 'mp-duel mp-duel-g', 'data-genre': n, title: _t('Meer over {0}', n) }, h('b', { class: 'mp-duel-a' + (a > b ? ' win' : ''), text: fmtPct(a) }),
            h('div', { class: 'mp-duel-m' }, h('small', {}, genreIcon(n), n), h('div', { class: 'mp-duel-bars' }, h('span', { class: 'mp-duel-l' }, h('i', { style: 'width:' + (a / gmax * 100).toFixed(1) + '%' })), h('span', { class: 'mp-duel-r' }, h('i', { style: 'width:' + (b / gmax * 100).toFixed(1) + '%' })))),
            h('b', { class: 'mp-duel-b' + (b > a ? ' win' : ''), text: fmtPct(b) })); })));
    }
    if (ciA.sum && ciB.sum) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Wanneer jullie luisteren') }), h('div', { class: 'mp-duel-h' }, h('small', { text: _t('Jij') }), h('small', { text: him })),
      ciA.parts.map((p, j) => duel(p.n + ' (' + hh(p.a) + ' – ' + hh(p.b) + ')', p.v / ciA.sum * 100, ciB.parts[j].v / ciB.sum * 100, fmtPct))));
    return out;
  }

  /* --- records --- */
  function recordsPage() {
    const x = remote('rec|' + MP.uid, () => pbCall('/api/music-profile', { uid: MP.uid, action: 'records' }), (r) => r && r.ok), r = x.v;
    if (r === undefined) return [loadingP()];
    if (r === null) return [needSrv()];
    if (!r.days) return [h('p', { class: 'hint', text: _t('Nog geen records: er is nog niets geluisterd.') })];
    const st = r.streak || {}, L = st.longest;
    const big = (ic, v, l, sub, cls) => h('div', { class: 'mp-rec mp-card' + (cls ? ' ' + cls : '') }, h('span', { class: 'mp-rec-ic', text: ic }), h('b', { text: v }), h('span', { text: l }), sub ? h('small', { text: sub }) : null);
    const out = [h('div', { class: 'mp-recs' },
      big('🔥', fmtN(st.current || 0) + (st.current === 1 ? _t(' dag') : _t(' dagen')), _t('reeks van nu'), st.current ? _t('Elke dag muziek, tot en met vandaag of gisteren') : _t('Luister vandaag om een nieuwe reeks te beginnen'), st.current ? 'hot' : ''),
      L ? big('🏆', fmtN(L.len) + (L.len === 1 ? _t(' dag') : _t(' dagen')), 'langste reeks', dayShort(L.from) + ' – ' + dayShort(L.to)) : null,
      r.best_day ? big('⚡', fmtTime(r.best_day.ms), 'langste luisterdag', dayShort(r.best_day.day) + ' · ' + fmtN(r.best_day.n) + _t(' nummers')) : null,
      r.best_month ? big('📅', fmtTime(r.best_month.ms), _t('beste maand'), cap(monthName(r.best_month.month))) : null),
      h('div', { class: 'mp-tiles mp-tiles4 mp-ar-tiles' }, tile(fmtN(r.days), r.days === 1 ? _t('dag met muziek') : _t('dagen met muziek')), tile(fmtTime(r.avg_day), _t('gemiddeld per dag')),
        tile(fmtN(r.artists_total), 'artiesten ooit'), tile(fmtPct(r.night_pct), _t('tussen 0:00 en 6:00')))];
    const cards = [];
    if (r.loyal) cards.push(artClick(h('div', { class: 'mp-rec-a mp-card' }, artAv(r.loyal.name, 'big'), h('div', { class: 'mp-rt' }, h('small', { class: 'mp-kicker', text: _t('Trouwste artiest') }), h('b', { text: r.loyal.name }), h('small', { text: _t('Op {0} verschillende dagen geluisterd', fmtN(r.loyal.days)) }))), r.loyal.name));
    if (r.one_day) cards.push(h('div', { class: 'mp-rec-a mp-card', 'data-mpt': r.one_day.title, 'data-mpa': r.one_day.artist }, h('span', { class: 'mp-artw' }, artFor(r.one_day.title, r.one_day.artist), pvB(r.one_day.title, r.one_day.artist)),
      h('div', { class: 'mp-rt' }, h('small', { class: 'mp-kicker', text: _t('Vaakst op één dag') }), h('b', { text: r.one_day.title }), h('small', { text: _t('{0} · {1}× op {2}', r.one_day.artist, fmtN(r.one_day.n), dayShort(r.one_day.day)) }))));
    if (cards.length) out.push(h('div', { class: 'mp-cols2' }, cards));
    out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Nieuw ontdekt (afgelopen 4 weken)') }),
      r.new_artists.length ? artGrid(r.new_artists, (a) => fmtN(a.n) + _t('× · sinds ') + dayShort(a.first)) : h('p', { class: 'hint', text: _t('Geen nieuwe artiesten in de afgelopen 4 weken.') }),
      r.new_count > r.new_artists.length ? h('p', { class: 'hint', text: _t('{0} nieuwe artiesten in totaal.', fmtN(r.new_count)) }) : null));
    if (r.weekday && r.weekday.some(Boolean)) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Per dag van de week (altijd)') }), wdChart(r.weekday, fmtTime)));
    out.push(h('p', { class: 'hint', text: _t('Records tellen alles sinds {0}.', dayText(r.first)) }));
    return out;
  }

  /* --- maandoverzicht ("Wrapped") --- */
  function wrapCardEl(w, name, uid) {
    const a0 = w.artists && w.artists[0];
    return h('div', { class: 'mp-wr', style: '--gh:' + hueOf(String(w.month) + (a0 ? a0.name : ''), 4) },
      h('div', { class: 'mp-wr-top' }, h('span', { class: 'mp-wr-brand', text: _t('Infinitum · Muziek') }), h('span', { class: 'mp-wr-m', text: cap(monthName(w.month)) })),
      h('h3', { class: 'mp-wr-t', text: _t('{0} maand in muziek', (uid === S.me?.uid ? _t('Jouw') : name + '’s')) }),
      h('div', { class: 'mp-wr-big' }, h('b', { text: fmtTime(w.ms) }), h('span', { text: _t('muziek geluisterd') })),
      h('div', { class: 'mp-wr-stats' }, [[fmtN(w.n), w.n === 1 ? _t('nummer') : _t('nummers')], [fmtN(w.days), w.days === 1 ? _t('dag') : _t('dagen')], [fmtN(w.artist_count), 'artiesten'], [fmtN(w.new_artists), _t('nieuw ontdekt')]].map(([b, l]) => h('span', {}, h('b', { text: b }), h('small', { text: l })))),
      a0 ? h('div', { class: 'mp-wr-hero' }, artAv(a0.name, 'big'), h('div', {}, h('small', { text: _t('Artiest van de maand') }), h('b', { text: a0.name }), h('small', { text: fmtN(a0.n) + '× · ' + fmtTime(a0.ms) }))) : null,
      h('div', { class: 'mp-wr-cols' },
        w.artists && w.artists.length ? h('div', {}, h('small', { class: 'mp-wr-h', text: _t('Top artiesten') }), h('ol', {}, w.artists.map((a) => h('li', { text: a.name })))) : null,
        w.tracks && w.tracks.length ? h('div', {}, h('small', { class: 'mp-wr-h', text: _t('Top nummers') }), h('ol', {}, w.tracks.map((t) => h('li', {}, h('span', { text: t.title }), h('small', { text: t.artist }))))) : null),
      w.genres && w.genres.length ? h('div', { class: 'mp-wr-g' }, w.genres.map((g) => h('span', { class: 'mp-chip mp-gchip', style: '--gh:' + gHue(g.name) }, genreIcon(g.name), g.name + ' ' + fmtPct(g.pct)))) : null,
      h('div', { class: 'mp-wr-foot' }, w.best_day ? h('span', { text: _t('Beste dag: {0} ({1})', dayShort(w.best_day.day), fmtTime(w.best_day.ms)) }) : null, w.peak >= 0 ? h('span', { text: _t('Piekuur: {0}', hh(w.peak)) }) : null));
  }
  function wrappedPage() {
    const m = MP.month || thisMonth();
    const x = remote(_t('wrap|{0}|{1}', MP.uid, m), () => pbCall('/api/music-profile', { uid: MP.uid, action: 'wrapped', month: m }), (r) => r && r.ok), w = x.v;
    if (w === undefined) return [loadingP()];
    if (w === null) return [needSrv()];
    const months = (w.months && w.months.length ? w.months : [m]).slice().reverse();
    const pick = h('div', { class: 'mp-wr-months', role: 'tablist', 'aria-label': _t('Maand') }, months.map((mm) => h('button', { class: 'mp-tab' + (mm === w.month ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(mm === w.month), text: cap(monthName(mm)), onclick: () => { MP.month = mm; paint(); } })));
    const out = [pick];
    if (!w.ms && !w.n) { out.push(h('p', { class: 'hint', text: _t('In {0} is er nog niets geluisterd.', monthName(w.month)) })); return out; }
    const uid = MP.uid, play = () => playMonth(w, uid);
    out.push(h('button', { class: 'wst-start', type: 'button', onclick: play },   // v1.3.0: het filmpje
      h('span', { class: 'wst-start-ic', html: WST_PLAY }), h('span', { class: 'mp-rt' }, h('b', { text: _t('Bekijk {0} maand als filmpje', (isMe() ? _t('je') : nameOf(uid) + '’s')) }), h('small', { text: _t('Met animaties en de fragmenten van {0} top nummers', (isMe() ? _t('je') : _t('de'))) }))));
    const card = wrapCardEl(w, nameOf(uid), uid);
    card.classList.add('mp-wr-play'); card.title = _t('Filmpje afspelen'); card.addEventListener('click', (e) => { if (!e.target.closest('button, a')) play(); });
    out.push(card);
    if (isMe()) out.push(h('div', { class: 'mp-wr-act' }, h('button', { class: 'glow', type: 'button', text: _t('Delen in een chat'), onclick: (e) => shareWrap(w.month, e.currentTarget) }),
      h('p', { class: 'hint', text: _t('Je vriend krijgt een kaartje in jullie chat en kan je filmpje daar afspelen. Deel je dezelfde maand later nog eens, dan wordt het bijgewerkt.') })));
    if (w.month === thisMonth()) out.push(h('p', { class: 'hint', text: _t('Deze maand is nog niet voorbij: de cijfers lopen nog op.') }));
    return out;
  }
  async function shareWrap(month, btn) {
    if (btn) btn.disabled = true;
    try {
      const r = await pbCall('/api/music-profile', { action: 'wrap_share', month });
      if (!r || !r.ok) throw new Error(_t('Delen lukte niet.'));
      if (X.shareWrap) X.shareWrap({ id: r.id, month: r.month, name: cap(monthName(r.month)) });
    } catch (e) { toast(e?.message || _t('Delen lukte niet.')); }
    if (btn) btn.disabled = false;
  }
  /* ---------- v1.3.0: het maandoverzicht als filmpje (zoals Wrapped of Replay) ----------
     Dia's op volledig scherm met animaties. Bij de nummers en artiesten speelt het fragment van 30 seconden (Apple of Deezer, via lastfm.js).
     Tik rechts = verder, links = terug, vasthouden = even stil. Aan het eind staat het hele overzicht (de kaart) met opnieuw kijken en delen. */
  const WST_MUTE = 'inf-wst-mute', WST_HINT = 'inf-wst-hint', WST_VOL = 0.75;
  const WST_HUES = [275, 325, 205, 160, 18, 300, 250, 340, 190, 40, 265, 285];
  const dayLong = (d) => new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  const WST_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z" fill="currentColor"/></svg>';
  const WST_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>';
  const WST_SND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  const WST_MUTED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor"/><path d="M22 9l-6 6M16 9l6 6"/></svg>';
  const WST_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  const dayType = (p) => (p < 5 ? 'nachtbraker' : p < 12 ? 'ochtendmens' : p < 18 ? 'middagmens' : 'avondmens');
  // een element dat met de dia binnenkomt (d = vertraging in seconden)
  const wa = (d, el, kind) => { el.classList.add('wst-a'); if (kind) el.classList.add('wst-' + kind); el.style.setProperty('--d', d + 's'); return el; };
  // getal dat optelt als de dia begint
  const wcnt = (to, fmt, cls) => { const el = h('span', { class: 'wst-cnt ' + (cls || ''), text: fmt(0) }); el.wTo = Number(to) || 0; el.wFmt = fmt; return el; };
  function wstSlides(w, o) {
    const you = !!o.mine, nm = o.name || _t('Iemand');
    const Jij = you ? _t('Je') : nm, Jouw = you ? _t('Jouw') : nm + '’s', jouw = you ? _t('jouw') : nm + '’s';
    const A = (w.artists || []).filter((a) => a && a.name), T = (w.tracks || []).filter((t) => t && t.title && t.artist), G = (w.genres || []).filter((g) => g && g.name);
    const song = (t) => (t ? { t: t.title, a: t.artist } : null);
    const topOf = (name) => T.find((t) => byArtist(t.artist, apKey(name)));
    const mon = new Date(Math.floor(w.month / 100), w.month % 100 - 1, 1).toLocaleDateString('nl-NL', { month: 'long' });
    const busy = w.month === thisMonth();
    // hoesjes en foto's alvast opzoeken
    const arts = T.map((t) => (X.trackArt ? X.trackArt(t.title, t.artist).catch(() => '') : Promise.resolve('')));
    A.slice(0, 5).forEach((a) => artistPic(a.name).catch(() => ''));
    const L = [];
    const add = (d, song1, el) => L.push({ d, song: song1, el });
    // 1. begin
    add(5200, song(T[Math.min(4, T.length - 1)]), () => h('div', { class: 'wst-intro' },
      h('div', { class: 'wst-discs', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      wa(0.2, h('small', { class: 'wst-k', text: _t('Infinitum · Muziek') })),
      wa(0.5, h('h2', { class: 'wst-xl', text: you ? _t('Hé {0}!', nameOf(S.me?.uid)) : nm }), 'pop'),
      wa(1.1, h('p', { class: 'wst-l', text: cap(mon) + (busy ? _t(' tot nu toe.') : _t(' zit erop.')) })),
      wa(1.8, h('p', { class: 'wst-m', text: _t('Tijd om terug te kijken op {0} maand in muziek.', jouw) }))));
    // 2. luistertijd
    const perDay = w.days ? w.ms / w.days : 0;
    add(6500, song(T[Math.min(3, T.length - 1)]), () => h('div', { class: 'wst-time' },
      wa(0.1, h('p', { class: 'wst-l', text: _t('{0} luisterde', Jij) })),
      wa(0.4, h('div', { class: 'wst-huge' }, wcnt(w.ms, fmtTime)), 'pop'),
      wa(0.9, h('p', { class: 'wst-m', text: _t('muziek. Dat is {0} minuten.', fmtN(Math.round(w.ms / 60000))) })),
      perDay ? wa(2.2, h('p', { class: 'wst-chip', text: _t('Gemiddeld {0} op een dag dat er muziek aan stond', fmtTime(perDay)) })) : null,
      h('div', { class: 'wst-eq', 'aria-hidden': 'true' }, Array.from({ length: 28 }, (_, k) => h('i', { style: '--k:' + k })))));
    // 3. nummers en artiesten
    add(6500, null, () => h('div', { class: 'wst-count' },
      h('div', { class: 'wst-bub', 'aria-hidden': 'true' }, A.concat(A).slice(0, 8).map((a, k) => h('span', { style: '--k:' + k, text: a.name }))),
      wa(0.1, h('p', { class: 'wst-l', text: _t('Dat waren') })),
      wa(0.3, h('div', { class: 'wst-huge' }, wcnt(w.n, fmtN)), 'pop'),
      wa(0.7, h('p', { class: 'wst-l', text: w.n === 1 ? _t('nummer') : _t('nummers') })),
      wa(1.6, h('p', { class: 'wst-m' }, _t('van '), h('b', { text: fmtN(w.artist_count) }), w.artist_count === 1 ? _t(' artiest') : _t(' verschillende artiesten,'))),
      wa(2.3, h('p', { class: 'wst-m' }, _t('op '), h('b', { text: fmtN(w.days) }), w.days === 1 ? _t(' dag.') : _t(' dagen.'))),
      w.new_artists ? wa(3.2, h('p', { class: 'wst-chip', text: fmtN(w.new_artists) + (w.new_artists === 1 ? _t(' artiest was nieuw') : _t(' artiesten waren nieuw')) + _t(' voor ') + (you ? _t('jou') : nm) + '.' })) : null));
    // 4. genres
    if (G.length) {
      const max = Math.max(...G.map((g) => Number(g.pct) || 0), 1);
      add(6500, null, () => h('div', { class: 'wst-gen' },
        wa(0.1, h('p', { class: 'wst-l', text: _t('{0} geluid', Jouw) })),
        wa(0.4, h('h2', { class: 'wst-xl', style: '--gh:' + gHue(G[0].name), text: G[0].name }), 'pop'),
        h('div', { class: 'wst-bars' }, G.slice(0, 5).map((g, k) => wa(1 + k * 0.25, h('div', { class: 'wst-gbar', style: '--gh:' + gHue(g.name) + ';--w:' + ((Number(g.pct) || 0) / max * 100).toFixed(1) + '%' },
          h('span', { class: 'wst-gn' }, genreIcon(g.name), h('b', { text: g.name })), h('span', { class: 'wst-gt' }, h('i')), h('small', { text: fmtPct(g.pct) })), 'left')))));
    }
    // 5. top artiesten (#5 tot #2)
    if (A.length > 1) {
      const rest = A.slice(1, 5).map((a, k) => ({ a, r: k + 2 })).reverse();
      add(7000, song(topOf(A[1].name)), () => h('div', { class: 'wst-list' },
        wa(0.1, h('p', { class: 'wst-l', text: _t('{0} top artiesten', Jouw) })),
        h('ol', {}, rest.map((x, k) => wa(0.5 + k * 0.6, h('li', {}, h('b', { class: 'wst-rk', text: '#' + x.r }), artAv(x.a.name, 'wst-av'), h('span', { class: 'wst-rt' }, h('b', { text: x.a.name }), h('small', { text: fmtN(x.a.n) + '× · ' + fmtTime(x.a.ms) }))), 'left'))),
        wa(0.5 + rest.length * 0.6 + 0.6, h('p', { class: 'wst-m wst-tease', text: _t('En op nummer 1…') }))));
    }
    // 6. artiest van de maand
    if (A.length) {
      const a = A[0], t = topOf(a.name);
      add(8000, song(t), () => h('div', { class: 'wst-star' },
        wa(0.1, h('p', { class: 'wst-k', text: _t('Artiest van de maand') })),
        wa(0.4, h('div', { class: 'wst-phw' }, h('i', { class: 'wst-ring' }), h('i', { class: 'wst-ring r2' }), artAv(a.name, 'big wst-ph')), 'zoom'),
        wa(1.2, h('h2', { class: 'wst-xl', text: a.name }), 'pop'),
        wa(1.8, h('p', { class: 'wst-m' }, h('b', { text: fmtN(a.n) + '×' }), _t(' gedraaid · '), h('b', { text: fmtTime(a.ms) }))),
        w.ms && a.ms ? wa(2.5, h('p', { class: 'wst-chip', text: _t('{0} van {1} luistertijd', fmtPct(a.ms / w.ms * 100), jouw) })) : null,
        t ? wa(3.1, h('p', { class: 'wst-sm', text: '♪ ' + t.title })) : null));
    }
    // 7-9. top nummers: #3, #2 en dan #1
    [2, 1, 0].forEach((k) => {
      const t = T[k];
      if (!t) return;
      add(k ? 6000 : 8000, song(t), () => {
        const cov = h('div', { class: 'wst-cov' }, h('span', { class: 'wst-note', text: '♪' }));
        const disc = h('div', { class: 'wst-disc' }, h('i'));
        arts[k].then((u) => { if (!artOk(u)) return; const img = h('img', { src: u.replace(/\/(100x100|200x200)bb\./, '/600x600bb.'), alt: '', referrerpolicy: 'no-referrer', decoding: 'async' }); img.addEventListener('load', () => cov.classList.add('pic'), { once: true }); img.addEventListener('error', () => img.remove(), { once: true }); cov.append(img); disc.style.setProperty('--art', 'url("' + u.replace(/"/g, '') + '")'); });
        return h('div', { class: 'wst-trk' + (k ? '' : ' top') },
          h('b', { class: 'wst-bign', 'aria-hidden': 'true', text: String(k + 1) }),
          wa(0.1, h('p', { class: 'wst-k', text: k ? _t('Nummer {0} van de maand', (k + 1)) : _t('{0} nummer van de maand', Jouw) })),
          wa(0.3, h('div', { class: 'wst-rec' }, disc, cov), 'zoom'),
          wa(1, h('h2', { class: 'wst-xl', text: t.title }), 'pop'),
          wa(1.4, h('p', { class: 'wst-l', text: t.artist })),
          wa(2, h('p', { class: 'wst-chip', text: _t('{0}× geluisterd{1}', fmtN(t.n), (t.ms ? ' · ' + fmtTime(t.ms) : '')) })),
          k ? null : h('div', { class: 'wst-conf', 'aria-hidden': 'true' }, Array.from({ length: 24 }, (_, j) => h('i', { style: '--k:' + j }))));
      });
    });
    // 10. beste dag en piekuur
    if (w.best_day || w.peak >= 0) {
      add(6500, null, () => h('div', { class: 'wst-day' },
        w.best_day ? wa(0.1, h('p', { class: 'wst-l', text: _t('{0} beste dag', Jouw) })) : null,
        w.best_day ? wa(0.4, h('h2', { class: 'wst-xl', text: cap(dayLong(w.best_day.day)) }), 'pop') : null,
        w.best_day ? wa(0.9, h('p', { class: 'wst-m' }, h('b', { text: fmtTime(w.best_day.ms) }), _t(' muziek op één dag'))) : null,
        w.peak >= 0 ? wa(1.8, h('div', { class: 'wst-clock', style: '--p:' + w.peak }, Array.from({ length: 24 }, (_, j) => h('i', { class: j === w.peak ? 'pk' : '', style: '--k:' + j })),
          h('span', { class: 'wst-ck' }, h('b', { text: hh(w.peak) }), h('small', { text: _t('piekuur') }))), 'zoom') : null,
        w.peak >= 0 ? wa(2.6, h('p', { class: 'wst-chip', text: _t('{0} een {1}.', (you ? _t('Jij bent') : _t('{0} is', nm)), dayType(w.peak)) })) : null));
    }
    // 11. het hele overzicht
    add(0, null, () => h('div', { class: 'wst-fin' },
      wa(0.1, h('p', { class: 'wst-l', text: _t('Dat was {0}.', mon) })),
      wa(0.3, wrapCardEl(w, nm, o.uid), 'up'),
      wa(0.7, h('div', { class: 'wst-acts' },
        h('button', { class: 'glow wst-again', type: 'button', html: _t('{0}<span>Opnieuw kijken</span>', WST_PLAY), onclick: () => WST && WST.restart() }),
        o.share ? h('button', { class: 'ghost wst-share', type: 'button', text: _t('Delen in een chat'), onclick: (e) => { const b = e.currentTarget; WST && WST.close(); o.share(b); } }) : null,
        o.profile ? h('button', { class: 'ghost wst-prof', type: 'button', text: you ? _t('Mijn muziekprofiel') : _t('Muziekprofiel van {0}', nm), onclick: () => { WST && WST.close(); o.profile(); } }) : null,
        h('button', { class: 'ghost wst-close2', type: 'button', text: _t('Sluiten'), onclick: () => WST && WST.close() })))));
    return L.map((s, k) => Object.assign(s, { hue: WST_HUES[k % WST_HUES.length] }));
  }
  let WST = null;
  function playWrap(w, o) {
    if (WST) WST.close();
    try { X.pvStop?.(); } catch {}
    const slides = wstSlides(w, o || {});
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = -1, el = 0, last = 0, paused = false, held = false, raf = 0, cur = null, songK = '', fadeT = 0, closed = false, hasSong = false;
    // geluid: de speler meteen in de klik 'ontgrendelen' (telefoons), daarna mogen de fragmenten zonder klik spelen
    const au = new Audio(); au.preload = 'auto'; au.volume = 0;
    au.muted = localStorage.getItem(WST_MUTE) === '1';
    try { if (X.pvSilent) { au.src = X.pvSilent; au.play().catch(() => {}); } } catch {}
    const urls = new Map();
    const urlOf = (s) => { const k = s.t + '|' + s.a; if (!urls.has(k)) urls.set(k, X.pvUrl ? Promise.resolve(X.pvUrl(s.t, s.a)).catch(() => '') : Promise.resolve('')); return urls.get(k); };
    slides.reduce((p, s) => (s.song ? p.then(() => urlOf(s.song)) : p), Promise.resolve());   // na elkaar opzoeken (Apple telt elke vraag)
    function fadeTo(v, ms, then) {
      clearInterval(fadeT);
      const from = au.volume, t0 = performance.now();
      fadeT = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / ms); try { au.volume = Math.max(0, Math.min(1, from + (v - from) * p)); } catch {} if (p >= 1) { clearInterval(fadeT); if (then) then(); } }, 30);
    }
    function playSong(sg) {
      const k = sg.t + '|' + sg.a;
      if (k === songK) return;
      songK = k;
      urlOf(sg).then((u) => {
        if (closed || songK !== k || !u) return;   // geen fragment: wat er speelt, speelt door
        fadeTo(0, hasSong ? 300 : 1, () => {
          if (closed || songK !== k) return;
          au.src = u; hasSong = true; frame.dataset.song = k;
          const go = () => { if (closed || songK !== k) return; try { const d = Number(au.duration) || 30; au.currentTime = d > 20 ? 4 : 0; } catch {} if (!paused && !document.hidden) au.play().then(() => fadeTo(WST_VOL, 900)).catch(() => {}); };
          au.addEventListener('loadedmetadata', go, { once: true });
          try { au.load(); } catch {}
        });
      });
    }
    const segs = slides.map(() => h('span', { class: 'wst-seg' }, h('i')));
    const stage = h('div', { class: 'wst-stage' }, h('div', { class: 'wst-z wst-zl', 'aria-hidden': 'true' }), h('div', { class: 'wst-z wst-zr', 'aria-hidden': 'true' }));
    const pauseB = h('button', { class: 'wst-btn wst-pause', type: 'button', 'aria-label': _t('Pauze'), title: _t('Pauze (spatie)'), html: WST_PAUSE, onclick: () => setPause(!paused) });
    const muteB = h('button', { class: 'wst-btn wst-mute', type: 'button', onclick: () => { au.muted = !au.muted; try { localStorage.setItem(WST_MUTE, au.muted ? '1' : '0'); } catch {} paintMute(); if (!au.muted && hasSong && !paused) au.play().catch(() => {}); } });
    const paintMute = () => { muteB.innerHTML = au.muted ? WST_MUTED : WST_SND; const t = au.muted ? _t('Geluid aan') : _t('Geluid uit'); muteB.title = t; muteB.setAttribute('aria-label', t); };
    paintMute();
    const closeB = h('button', { class: 'wst-btn wst-x', type: 'button', 'aria-label': _t('Sluiten'), title: _t('Sluiten'), html: WST_X, onclick: () => api.close() });
    let hint = null;
    try { if (!localStorage.getItem(WST_HINT)) { hint = h('div', { class: 'wst-hint', text: _t('Tik rechts voor verder, links voor terug. Vasthouden = even stil.') }); localStorage.setItem(WST_HINT, '1'); } } catch {}
    const a0 = (w.artists || [])[0];
    const frame = h('div', { class: 'wst' + (calm ? ' calm' : '') },
      h('div', { class: 'wst-bg', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('b')),
      h('div', { class: 'wst-top' }, h('div', { class: 'wst-segs' }, segs),
        h('div', { class: 'wst-bar' }, h('span', { class: 'wst-who' }, avatar(o.uid, o.name || '', 28, true, true), h('span', {}, h('b', { text: _t('{0} maand', (o.mine ? _t('Jouw') : (o.name || _t('Iemand')) + '’s')) }), h('small', { text: cap(monthName(w.month)) + (a0 ? ' · ' + a0.name : '') }))), pauseB, muteB, closeB)),
      stage, hint);
    frame.wstAudio = au;
    const dl = h('dialog', { class: 'wst-dlg', 'aria-label': _t('Maandoverzicht als filmpje') }, frame);
    document.body.append(dl);
    // v1.3.2: het scherm blijft aan zolang het filmpje loopt (ook gepauzeerd); bij het eind of dicht mag de telefoon weer slapen
    let wl = null, wlBusy = false, wlWant = false;
    async function wake(on) {
      wlWant = on && !closed;
      if (wlBusy) return;
      wlBusy = true;
      const want = wlWant;
      try {
        if (wlWant && !wl && navigator.wakeLock && !document.hidden) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
        if (!wlWant && wl) { const x = wl; wl = null; await x.release(); }
      } catch {}
      wlBusy = false;
      if (wlWant !== want) wake(wlWant);   // intussen veranderd (bv. meteen dicht)
    }
    function count(c) {
      if (calm) { c.textContent = c.wFmt(c.wTo); return; }
      const t0 = performance.now(), D = 1700, run = (ts) => { if (!c.isConnected) return; const p = Math.min(1, (ts - t0) / D), e = 1 - Math.pow(1 - p, 3); c.textContent = c.wFmt(c.wTo * e); if (p < 1) requestAnimationFrame(run); };
      requestAnimationFrame(run);
    }
    function show(n, back) {
      n = Math.max(0, Math.min(slides.length - 1, n));
      i = n; el = 0;
      const s = slides[n], node = s.el();
      node.classList.add('wst-s');
      const old = cur; cur = node;
      stage.append(node);
      requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('on')));
      if (old) { old.classList.remove('on'); old.classList.add(back ? 'out-r' : 'out'); setTimeout(() => old.remove(), 500); }
      frame.style.setProperty('--h', s.hue);
      frame.dataset.slide = String(n);
      frame.classList.toggle('end', !s.d);
      wake(!!s.d);
      segs.forEach((g, k) => { g.firstChild.style.width = k < n || (k === n && !s.d) ? '100%' : '0%'; });
      node.querySelectorAll('.wst-cnt').forEach(count);
      if (s.song) playSong(s.song);
      if (!s.d && hasSong) fadeTo(WST_VOL * 0.45, 1200);   // aan het eind zachter verder
      else if (s.d && hasSong && !paused && songK) fadeTo(WST_VOL, 600);
      if (n === slides.length - 1) { const b = node.querySelector('.wst-again'); if (b) setTimeout(() => { if (!closed && (document.activeElement === document.body || dl.contains(document.activeElement))) b.focus({ preventScroll: true }); }, 900); }
    }
    const next = () => { if (i < slides.length - 1) show(i + 1); };
    const prev = () => show(i - (el < 1200 && i > 0 ? 1 : 0), true);
    function setPause(v) {
      paused = v; frame.classList.toggle('paused', v);
      pauseB.innerHTML = v ? WST_PLAY : WST_PAUSE; pauseB.setAttribute('aria-label', v ? _t('Verder') : _t('Pauze')); pauseB.title = v ? _t('Verder (spatie)') : _t('Pauze (spatie)');
      if (v) au.pause(); else if (hasSong) au.play().catch(() => {});
    }
    function tick(ts) {
      if (closed) return;
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(100, ts - last) : 0; last = ts;
      const s = slides[i];
      if (!s || !s.d) return;
      if (!paused && !held && !document.hidden) el += dt;
      segs[i].firstChild.style.width = Math.min(100, el / s.d * 100).toFixed(2) + '%';
      if (el >= s.d) next();
    }
    // tikken en vasthouden
    let downAt = 0, downX = 0, downY = 0, holdT = 0;
    frame.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || e.target.closest('button, a, input, .wst-top, .mp-wr, .wst-acts')) { downAt = 0; return; }
      downAt = Date.now(); downX = e.clientX; downY = e.clientY;
      clearTimeout(holdT); holdT = setTimeout(() => { held = true; frame.classList.add('held'); }, 220);
    });
    const up = (e, cancel) => {
      clearTimeout(holdT);
      const wasHeld = held; held = false; frame.classList.remove('held');
      if (!downAt || cancel) { downAt = 0; return; }
      downAt = 0;
      if (wasHeld || Math.abs(e.clientX - downX) > 30 || Math.abs(e.clientY - downY) > 30) {
        if (!wasHeld && e.clientY - downY > 90 && Math.abs(e.clientX - downX) < 60) api.close();   // naar beneden vegen = dicht
        else if (!wasHeld && Math.abs(e.clientX - downX) > 50) (e.clientX < downX ? next : prev)();   // opzij vegen
        return;
      }
      if (hint) { hint.remove(); hint = null; }
      if (e.target.closest && e.target.closest('.wst-zl')) prev(); else next();   // v1.3.1: tikvlakken (getBoundingClientRect klopt in Safari niet met de GUI-schaal)
    };
    frame.addEventListener('pointerup', (e) => up(e));
    frame.addEventListener('pointercancel', (e) => up(e, true));
    const onKey = (e) => {
      if (!dl.open) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === ' ' && !(e.target.closest && e.target.closest('button, a, input'))) { e.preventDefault(); setPause(!paused); }
    };
    document.addEventListener('keydown', onKey, true);   // ook als de focus na een tik op de dia buiten de knoppen staat
    const onVis = () => { if (closed) return; if (document.hidden) au.pause(); else { if (!paused && hasSong) au.play().catch(() => {}); wake(!!(slides[i] && slides[i].d)); } };   // terug in beeld: de browser liet het scherm-aan los
    document.addEventListener('visibilitychange', onVis);
    const stopPv = () => setPause(true);   // een ander fragment start (bv. in de kaart): het filmpje even stil
    window.addEventListener('inf-pv', stopPv);
    const api = {
      close() {
        if (closed) return;
        closed = true; wake(false); cancelAnimationFrame(raf); clearInterval(fadeT); clearTimeout(holdT);
        try { au.pause(); au.removeAttribute('src'); au.load(); } catch {}
        document.removeEventListener('visibilitychange', onVis); document.removeEventListener('keydown', onKey, true); window.removeEventListener('inf-pv', stopPv);
        try { if (dl.open) dl.close(); } catch {}
        dl.remove();
        if (WST === api) WST = null;
      },
      restart() { setPause(false); show(0, true); },
      get i() { return i; }, get paused() { return paused; }, audio: au, slides: slides.length,
    };
    dl.addEventListener('close', () => api.close());
    WST = api;
    dl.showModal();
    show(0);
    raf = requestAnimationFrame(tick);
    return api;
  }
  // het filmpje van een maand van iemand (in het muziekprofiel)
  function playMonth(w, uid) {
    const mine = uid === S.me?.uid;
    playWrap(w, { uid, name: nameOf(uid), mine, share: mine ? (b) => shareWrap(w.month, b) : null });
  }
  // kaartje in een chat (bericht met …web.html#mw=ID)
  const WR = new Map();
  const wrapGet = (id) => { let p = WR.get(id); if (!p) { p = pbCall('/api/music-profile', { action: 'wrap_get', id }).catch(() => null); WR.set(id, p); } return p; };
  function wrapCard(id) {
    const el = h('div', { class: 'mp-wrc', role: 'button', tabindex: '0', title: _t('Maandoverzicht bekijken') }, h('span', { class: 'mp-wrc-ic', html: pic('wrapped') }), h('div', { class: 'mp-rt' }, h('b', { text: _t('Maandoverzicht') }), h('small', { text: _t('Laden…') })));
    const go1 = () => openWrap(id);
    el.addEventListener('click', go1); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go1(); } });
    wrapGet(id).then((r) => {
      if (!r || !r.ok) { el.replaceChildren(h('span', { class: 'mp-wrc-ic', html: pic('wrapped') }), h('div', { class: 'mp-rt' }, h('b', { text: _t('Maandoverzicht') }), h('small', { text: _t('Dit maandoverzicht is weggehaald.') }))); el.classList.add('gone'); return; }
      const w = r.wrap || {}, a0 = w.artists && w.artists[0];
      el.style.setProperty('--gh', hueOf(String(w.month) + (a0 ? a0.name : ''), 4));
      el.replaceChildren(h('div', { class: 'mp-wrc-top' }, h('span', { class: 'mp-wrc-ic', html: pic('wrapped') }), h('div', { class: 'mp-rt' }, h('small', { text: _t('Maandoverzicht · {0}', cap(monthName(w.month || thisMonth()))) }), h('b', { text: _t('{0} maand in muziek', (r.mine ? _t('Jouw') : r.ownerName + '’s')) }))),
        h('div', { class: 'mp-wrc-s' }, h('span', {}, h('b', { text: fmtTime(w.ms) }), h('small', { text: _t('geluisterd') })), h('span', {}, h('b', { text: fmtN(w.n) }), h('small', { text: _t('nummers') })),
          a0 ? h('span', { class: 'mp-wrc-a' }, artAv(a0.name, 'sm'), h('span', {}, h('b', { text: a0.name }), h('small', { text: _t('top artiest') }))) : null),
        h('span', { class: 'mp-wrc-go', html: _t('{0}<span>Filmpje afspelen</span>', WST_PLAY) }));
    });
    return el;
  }
  // v1.3.0: een gedeeld maandoverzicht = meteen het filmpje (met aan het eind de kaart)
  function openWrap(id) {
    const fresh = !WR.has(id);
    let au = null;
    if (fresh && X.pvSilent) { try { au = new Audio(X.pvSilent); au.play().catch(() => {}); } catch {} }   // in de klik: geluid mag straks
    wrapGet(id).then((r) => {
      if (au) { try { au.pause(); } catch {} }
      if (!r || !r.ok) { WR.delete(id); toast(_t('Dit maandoverzicht is weggehaald.')); return; }
      const name = r.ownerName || nameOf(r.owner);
      playWrap(r.wrap || {}, { uid: r.owner, name, mine: !!r.mine, share: r.mine ? (b) => shareWrap((r.wrap || {}).month, b) : null, profile: () => open(r.owner, null, 'wrapped') });
    });
  }

  /* --- hoofdpagina: muziek van iedereen (jij en je vrienden) --- */
  const HUB = { v: undefined, at: 0, busy: false };
  let hubRoot = null, hubBody = null, hubTimer = 0, hubKey = '';
  function hubLoad(force) {
    if (HUB.busy || (!force && HUB.v && Date.now() - HUB.at < 60000)) return;
    HUB.busy = true;
    pbCall('/api/music-profile', { action: 'hub' }).then((r) => { HUB.v = r && r.ok ? r : null; }, () => { HUB.v = HUB.v || null; })
      .finally(() => { HUB.busy = false; HUB.at = Date.now(); paintHub(); });
  }
  function openHub() {
    const back = () => openHub(); back.mpHub = true;
    hubBody = h('div', { class: 'mp-hub-b' });
    hubRoot = h('div', { class: 'mp mp2 mp-hub' },
      h('div', { class: 'mp-head' }, h('span', { class: 'set-ic mp-hub-ic', html: pic('hub') }),
        h('div', { class: 'mp-ht' }, h('h3', { text: _t('Muziek van iedereen') }), h('small', { text: _t('Jij en je vrienden die hun muziekprofiel met je delen') })),
        h('button', { class: 'icon-btn mp-close', type: 'button', 'aria-label': _t('Sluiten'), title: _t('Sluiten'), html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>', onclick: () => dlg.close() })),
      hubBody);
    hubRoot.mpBack = back;
    openDialog(hubRoot);
    dlg.classList.add('mprof');
    paintHub(); hubLoad();
    clearInterval(hubTimer);
    hubTimer = setInterval(() => { if (!hubRoot || !hubRoot.isConnected) { clearInterval(hubTimer); return; } const k = hubNowKey(); if (k !== hubKey) paintHub(); }, 3000);
  }
  const hubIds = () => { const me = S.me?.uid, l = me ? [me] : []; for (const u of (X.friendIds ? X.friendIds() : [])) if (u && !l.includes(u)) l.push(u); for (const p of (HUB.v && HUB.v.people) || []) if (!l.includes(p.uid)) l.push(p.uid); return l; };
  const hubNowKey = () => hubIds().map((u) => { const a = X.activityOf(u); return a ? u + ':' + actKey(a) + ':' + (a.pl === false ? 0 : 1) : ''; }).join('|');
  function paintHub() {
    if (!hubRoot || !hubRoot.isConnected) return;
    hubKey = hubNowKey();
    const back = hubRoot.mpBack, v = HUB.v, me = S.me?.uid;
    const toProfile = (uid, at) => open(uid, back, at);
    const out = [];
    // nu aan het luisteren
    const live = hubIds().map((u) => ({ u, a: X.activityOf(u) })).filter((x) => x.a);
    out.push(h('section', { class: 'mp-sec mp-card mp-hub-now' }, h('h4', {}, _t('Nu aan het luisteren'), live.length ? h('span', { class: 'mp-hub-n', text: String(live.length) }) : null),
      live.length ? h('div', { class: 'mp-hub-live' }, live.map(({ u, a }) => { const yt = ytIdOf(a), nm = u === me ? _t('Jij') : nameOf(u);
        return h('button', { class: 'mp-hub-l', type: 'button', title: _t('Muziekprofiel van {0}', nm), onclick: () => toProfile(u, 'nu') },
          h('span', { class: 'mp-hub-art' }, yt ? h('img', { class: 'mp-art', src: ytThumb(yt), alt: '', referrerpolicy: 'no-referrer' }) : artFor(a.t, a.a, artOk(a.i) ? a.i : ''), h('span', { class: 'mp-hub-av' }, avatar(u, nameOf(u), 26, true, true))),
          h('span', { class: 'mp-rt' }, h('small', { class: 'mp-ylive', text: (a.pl === false ? _t('Gepauzeerd · ') : '') + nm }), h('b', { text: a.t }), h('small', { text: a.a }))); }))
        : h('p', { class: 'hint', text: _t('Niemand luistert nu iets.') })));
    if (v === undefined) out.push(loadingP());
    else if (v === null) out.push(needSrv());
    else {
      const ppl = v.people.filter((p) => !p.hidden), hidden = v.people.filter((p) => p.hidden);
      const rank = ppl.filter((p) => p.ms7 > 0).sort((a, b) => b.ms7 - a.ms7), top = rank[0] ? rank[0].ms7 : 1;
      out.push(h('div', { class: 'mp-cols2' },
        h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Ranglijst · deze week') }),
          rank.length ? h('ol', { class: 'mp-list mp-biglist mp-hub-rank' }, rank.slice(0, 10).map((p, i) => h('li', { class: 'mp-row mp-click' + (p.me ? ' mp-hub-me' : ''), onclick: () => toProfile(p.uid) },
            h('span', { class: 'mp-rk', text: i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1) }), avatar(p.uid, p.name, 34, true, true),
            h('span', { class: 'mp-rt' }, h('b', { text: p.me ? _t('Jij') : p.name }), h('small', { text: fmtN(p.n7) + (p.n7 === 1 ? _t(' nummer') : _t(' nummers')) + (p.artist ? _t(' · vooral {0}', p.artist.name) : '') })),
            h('span', { class: 'mp-rp' }, h('b', { text: fmtTime(p.ms7) }), bar(p.ms7 / top * 100)))))
            : h('p', { class: 'hint', text: _t('Deze week heeft nog niemand geluisterd.') })),
        h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Populair bij jullie · deze week') }),
          v.trend.length ? h('div', { class: 'mp-ar-rel mp-hub-trend' }, v.trend.slice(0, 8).map((x) => h('div', { class: 'mp-ar-ri mp-click', role: 'button', tabindex: '0', title: _t('Meer over {0}', x.name), onclick: () => toProfile(me, { artist: x.name }), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toProfile(me, { artist: x.name }); } } },
            artAv(x.name, 'big'), h('b', { text: x.name }),
            h('span', { class: 'mp-hub-who' }, x.who.slice(0, 4).map((u) => avatar(u, nameOf(u), 20, true, true)), h('small', { class: 'mp-ar-in', text: x.people === 1 ? _t('1 persoon') : _t('{0} mensen', x.people) })))))
            : h('p', { class: 'hint', text: _t('Nog niets.') }))));
      if (v.tracks.length) out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Populaire nummers · deze week') }),
        h('ol', { class: 'mp-list mp-biglist' }, v.tracks.map((t, i) => pvRow(h('li', { class: 'mp-row mp-click', onclick: (e) => { if (!e.target.closest('button')) toProfile(me, { track: { t: t.title, a: t.artist } }); } },
          h('span', { class: 'mp-rk' }, h('span', { class: 'mp-rkn', text: String(i + 1) }), pvB(t.title, t.artist)), artFor(t.title, t.artist),
          h('span', { class: 'mp-rt' }, h('b', { text: t.title }), h('small', { text: t.artist })),
          h('span', { class: 'mp-hub-who' }, t.who.slice(0, 4).map((u) => avatar(u, nameOf(u), 22, true, true)), h('small', { text: fmtN(t.n) + '×' }))))))));
      out.push(h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('Iedereen') }),
        h('div', { class: 'mp-hub-ppl' }, ppl.sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0) || b.ms28 - a.ms28).map((p) => h('button', { class: 'mp-hub-p' + (p.me ? ' me' : ''), type: 'button', onclick: () => toProfile(p.uid) },
          h('div', { class: 'mp-hub-ph' }, avatar(p.uid, p.name, 48, true, true), h('div', { class: 'mp-rt' }, h('b', { text: p.me ? _t('Jij') : p.name }), h('small', { text: _t('{0} · 4 weken', fmtTime(p.ms28)) }))),
          p.artist ? h('div', { class: 'mp-hub-pa' }, artAv(p.artist.name, 'sm'), h('span', { class: 'mp-rt' }, h('small', { text: _t('Top artiest') }), h('b', { text: p.artist.name }))) : h('small', { class: 'mp-hub-pe', text: _t('Nog niets geluisterd') }),
          p.genre ? h('span', { class: 'mp-chip mp-gchip', style: '--gh:' + gHue(p.genre) }, genreIcon(p.genre), p.genre) : null,
          h('small', { class: 'mp-hub-pd', text: _t('{0} van de 28 dagen muziek', fmtN(p.days28)) }))),
          hidden.map((p) => h('button', { class: 'mp-hub-p off', type: 'button', onclick: () => toProfile(p.uid) }, h('div', { class: 'mp-hub-ph' }, avatar(p.uid, p.name, 48, true, true), h('div', { class: 'mp-rt' }, h('b', { text: p.name }), h('small', { text: _t('Deelt de statistieken niet') }))))))));
      out.push(h('p', { class: 'hint', text: _t('Bijgewerkt {0}. Klik op iemand voor het muziekprofiel.', ago(v.at)) }));
    }
    hubBody.replaceChildren(...out.filter(Boolean));
  }
  const moreBtn = (id, n, shown) => (n > shown || MP.more[id] ? h('button', { class: 'ghost sm mp-morebtn', type: 'button', 'data-more': id, text: MP.more[id] ? _t('Minder tonen') : _t('Alles tonen ({0})', n), onclick: () => { MP.more[id] = !MP.more[id]; paint(); } }) : null);
  const daysIn = (d) => { if (d.period === '7d') return 7; if (d.period === '4w') return 28; if (d.period === '12m') return 365; if (!d.since) return 0; const s = new Date(Math.floor(d.since / 10000), Math.floor(d.since / 100) % 100 - 1, d.since % 100); return Math.max(1, Math.round((Date.now() - s) / 864e5)); };
  function sinceNote(d) {
    return d.since ? h('p', { class: 'hint mp-since', text: _t('Per artiest, nummer en genre geteld sinds {0}.{1}', dayText(d.since), (d.period === 'all' ? _t(' Luistertijd en nummers tellen ook alles van daarvoor.') : '')) })
      : h('p', { class: 'hint mp-since', text: _t('Per artiest, nummer en genre wordt vanaf nu geteld. Kom later terug voor de lijstjes.') });
  }

  /* --- overzicht --- */
  function ovCard(to, title, more, ...kids) {
    const c = h('div', { class: 'mp-ov-card mp-card', 'data-to': to, role: 'link', tabindex: '0', title: _t('Meer bij {0}', title) },
      h('div', { class: 'mp-ov-h' }, h('span', { class: 'mp-ov-ic', html: pic(to) }), h('b', { text: title }), h('span', { class: 'mp-ov-more', text: more + ' ›' })), ...kids);
    c.addEventListener('click', (e) => { if (e.target.closest('button, a, [data-mpt], [data-genre], .mp-click')) return; go(to); });
    c.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); go(to); } });
    return c;
  }
  function ovNow() {
    const a = X.activityOf(MP.uid);
    if (!a) return null;
    const yt = ytIdOf(a), d = Number(a.d) || 0, p = X.posOf ? X.posOf(MP.uid, a) : null;
    return ovCard('nu', yt ? _t('Kijkt nu') : _t('Luistert nu'), yt ? _t('Video') : _t('Songtekst'),
      h('div', { class: 'mp-ov-now' },
        yt ? h('img', { class: 'mp-art mp-ov-art', src: ytThumb(yt), alt: '', referrerpolicy: 'no-referrer' }) : h('span', { class: 'mp-ov-artw' }, artFor(a.t, a.a, artOk(a.i) ? a.i : '')),
        h('div', { class: 'mp-rt' }, h('small', { class: 'mp-ylive', text: a.pl === false ? _t('Gepauzeerd') : DJN[a.dj] ? _t('Draait nu in {0}', DJN[a.dj]) : yt ? _t('Kijkt nu') : _t('Nu aan het luisteren') }), h('b', { text: a.t }), h('small', { text: a.a + (a.al ? ' · ' + a.al : '') }),
          d > 0 && p !== null ? h('span', { class: 'mp-bar mp-ov-prog' }, h('i', { style: 'width:' + (Math.min(1, p / d) * 100).toFixed(1) + '%' })) : null)));
  }
  /* v2.2.297: Vandaag. Los van de gekozen periode (server pb346: d.today; bij een oudere server is er geen blokje). */
  function ovToday(d) {
    const t = d.today;
    if (!t || !Array.isArray(t.hours)) return null;
    const dag = new Date(Math.floor(t.day / 10000), Math.floor(t.day / 100) % 100 - 1, t.day % 100).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
    const gist = t.yesterday_ms >= 60000 ? _t('Gisteren: {0}', fmtTime(t.yesterday_ms)) : _t('Gisteren niets geluisterd');
    const leeg = !t.ms && !t.n && !t.last.length, mx = Math.max(1, ...t.hours);
    const links = h('div', { class: 'mp-td-l' }, h('small', { class: 'mp-kicker', text: dag }),
      leeg ? h('p', { class: 'mp-td-none', text: _t('Vandaag nog niets geluisterd.') }) : h('b', { class: 'mp-td-ms', text: fmtTime(t.ms) }),
      leeg ? null : h('span', { class: 'mp-td-s', text: fmtN(t.n) + (t.n === 1 ? _t(' nummer') : _t(' nummers')) + ' · ' + fmtN(t.artist_count) + (t.artist_count === 1 ? _t(' artiest') : _t(' artiesten')) }),
      t.video_ms >= 60000 ? h('span', { class: 'mp-td-s', text: _t('{0} aan YouTube-video’s', fmtTime(t.video_ms)) }) : null,
      t.dj_ms >= 60000 ? h('span', { class: 'mp-td-s', text: _t('{0} gedraaid als DJ', fmtTime(t.dj_ms)) }) : null,
      h('span', { class: 'mp-td-g', text: gist }),
      leeg ? null : h('div', { class: 'mp-clock mp-td-clock', 'aria-hidden': 'true' }, t.hours.map((v, i) => h('span', { class: 'mp-cb' + (i === t.hour ? ' now' : '') + (i > t.hour ? ' later' : '') }, h('i', { style: 'height:' + Math.round(v / mx * 100) + '%' })))),
      leeg ? null : h('div', { class: 'mp-clock-x' }, ['0', '6', '12', '18', '23'].map((x) => h('small', { text: x }))));
    const lijst = (kop, rijen) => (rijen.length ? h('div', { class: 'mp-td-c' }, h('small', { class: 'mp-kicker', text: kop }), h('ol', { class: 'mp-list mp-ov-list' }, rijen)) : null);
    const c = ovCard('recent', _t('Vandaag'), _t('Alles'), h('div', { class: 'mp-td' }, links,
      lijst(_t('Nummers'), t.tracks.slice(0, 4).map((x) => h('li', { class: 'mp-row', 'data-mpt': x.title, 'data-mpa': x.artist }, artFor(x.title, x.artist), h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist })), h('span', { class: 'mp-rn', text: fmtTime(x.ms) })))),
      lijst(_t('Artiesten'), t.artists.slice(0, 4).map((x) => artClick(h('li', { class: 'mp-row' }, artAv(x.name, 'sm'), h('span', { class: 'mp-rt' }, h('b', { text: x.name }), h('small', { text: fmtN(x.n) + (x.n === 1 ? _t(' nummer') : _t(' nummers')) })), h('span', { class: 'mp-rn', text: fmtTime(x.ms) })), x.name)))));
    c.classList.add('mp-td-card'); return c;
  }
  function overview(d) {
    const out = [];
    const nowC = ovNow();
    const days = daysIn(d), tdC = ovToday(d);
    if (tdC) out.push(tdC);
    out.push(h('div', { class: 'mp-ov-top' + (nowC ? '' : ' solo') }, nowC,
      h('div', { class: 'mp-tiles mp-tiles4' }, tile(fmtTime(d.total.ms), 'luistertijd'), tile(fmtN(d.total.n), d.total.n === 1 ? _t('nummer') : _t('nummers')), tile(fmtN(d.artist_count), d.artist_count === 1 ? _t('artiest') : _t('artiesten')),
        days ? tile(fmtTime(d.total.ms / days), _t('per dag gemiddeld')) : tile(d.genres[0] ? d.genres[0].name : '–', 'top-genre'))));
    out.push(sinceNote(d));
    const grid = [];
    if (d.artists.length) {
      const top = d.artists[0].pct || 1;
      grid.push(ovCard('artists', _t('Top artiesten'), _t('Alle {0}', fmtN(d.artist_count)), h('ol', { class: 'mp-list mp-ov-list' }, d.artists.slice(0, 5).map((x, i) => artClick(h('li', { class: 'mp-row' },
        h('span', { class: 'mp-rk', text: String(i + 1) }), artAv(x.name, 'sm'), h('span', { class: 'mp-rt' }, h('b', { text: x.name }), h('small', { text: fmtN(x.n) + (x.n === 1 ? _t(' nummer') : _t(' nummers')) })),
        h('span', { class: 'mp-rp' }, h('b', { text: fmtPct(x.pct) }), bar(x.pct / top * 100))), x.name)))));
    }
    if (d.tracks.length) grid.push(ovCard('tracks', _t('Top nummers'), _t('Alle nummers'), h('ol', { class: 'mp-list mp-ov-list' }, d.tracks.slice(0, 5).map((x, i) => h('li', { class: 'mp-row', 'data-mpt': x.title, 'data-mpa': x.artist },
      h('span', { class: 'mp-rk', text: String(i + 1) }), artFor(x.title, x.artist), h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist })), h('span', { class: 'mp-rn', text: fmtN(x.n) + '×' }))))));
    if (d.genres.length) grid.push(ovCard('genres', _t('Genres'), fmtN(d.genres.length) + ' genres', h('div', { class: 'mp-ov-genres' },
      donut(d.genres, 'sm', [h('b', { text: fmtPct(d.genres[0].pct) }), h('small', { text: d.genres[0].name })]),
      h('ul', { class: 'mp-legend' }, d.genres.slice(0, 5).map((g) => h('li', { style: '--gh:' + gHue(g.name), 'data-genre': g.name, title: _t('Meer over {0}', g.name) }, h('i'), h('span', { text: g.name }), h('b', { text: fmtPct(g.pct) })))))));
    if (d.clock && d.clock.hours.some(Boolean)) {
      const ci = clockInfo(d.clock), hmax = Math.max(...d.clock.hours), now = nowHour();
      grid.push(ovCard('clock', _t('Luisterklok'), _t('Meer info'), h('div', { class: 'mp-clock mp-ov-clock', 'aria-hidden': 'true' }, d.clock.hours.map((v, i) => h('span', { class: 'mp-cb' + (i === ci.peak ? ' top' : '') + (i === now ? ' now' : '') }, h('i', { style: 'height:' + Math.round(v / hmax * 100) + '%' })))),
        h('div', { class: 'mp-clock-x' }, ['0', '6', '12', '18', '23'].map((t) => h('small', { text: t }))),
        h('p', { class: 'mp-ov-line', text: _t('Piek rond {0} · vooral op {1} · {2}', hh(ci.peak), DAYS_L[ci.wpeak], ci.best.type.toLowerCase()) })));
    }
    if (d.recent.length) grid.push(ovCard('recent', _t('Recent geluisterd'), _t('Alles'), h('ol', { class: 'mp-list mp-ov-list' }, d.recent.slice(0, 4).map((r) => h('li', { class: 'mp-row', 'data-mpt': r.title, 'data-mpa': r.artist },
      artFor(r.title, r.artist, r.art), h('span', { class: 'mp-rt' }, h('b', { text: r.title }), h('small', { text: r.artist })), h('span', { class: 'mp-rn', text: ago(r.at) }))))));
    if (d.match) {
      const m = d.match;
      grid.push(ovCard('match', _t('Smaakmatch met jou'), _t('Bekijk'), h('div', { class: 'mp-ov-match' }, ring(m.pct),
        h('div', { class: 'mp-rt' }, h('b', { text: m.pct >= 60 ? _t('Jullie smaak lijkt veel op elkaar') : m.pct >= 30 ? _t('Jullie delen best wat muziek') : _t('Jullie smaak is heel anders') }),
          h('small', { text: m.shared_count ? _t('Allebei {0}{1}{2}', m.shared_count, (m.shared_count === 1 ? _t(' artiest') : _t(' artiesten')), (m.shared[0] ? _t(', zoals {0}', m.shared.slice(0, 2).join(' en ')) : '')) : _t('Nog geen gedeelde artiesten') })))));
    }
    const a = X.activityOf(MP.uid);
    if ((d.dj && d.dj.length) || (a && DJN[a.dj])) grid.push(ovCard('dj', _t('Gedraaid als DJ'), _t('Bekijk'), h('p', { class: 'mp-ov-line', text: a && DJN[a.dj] ? _t('Draait nu {0} in {1}', a.t, DJN[a.dj]) : (d.dj[0] ? _t('Meest gedraaid: {0} ({1}×)', d.dj[0].title, fmtN(d.dj[0].n)) : '') })));
    if ((d.videos && d.videos.length) || ytIdOf(a)) grid.push(ovCard('youtube', 'YouTube-muziekvideo’s', _t('Bekijk'), h('p', { class: 'mp-ov-line', text: d.videos && d.videos[0] ? ((v) => _t('Meest bekeken: {0} ({1})', v.title, fmtTime(v.ms)))([...d.videos].sort((x, y) => y.ms - x.ms)[0]) : _t('Kijkt nu een video') })));
    if (d.playlist) grid.push(ovCard('playlist', _t('YouTube-afspeellijst'), _t('Openen'), h('div', { class: 'mp-ov-now' }, d.playlist.items && d.playlist.items[0] ? h('img', { class: 'mp-art mp-ov-art', src: ytThumb(d.playlist.items[0].id), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null,
      h('div', { class: 'mp-rt' }, h('b', { text: d.playlist.title }), h('small', { text: _t('{0} video’s', fmtN(d.playlist.count || (d.playlist.items || []).length)) })))));
    out.push(h('div', { class: 'mp-ov-grid' }, grid));
    if (d.me) out.push(h('section', { class: 'mp-sec mp-own' },
      h('p', { class: 'hint', text: _t('Wie dit van je ziet, kies je in Instellingen → Privacy → Muziekprofiel.') }),
      h('button', { class: 'ghost sm danger', type: 'button', text: _t('Mijn statistieken wissen'), onclick: clearMine })));
    return out;
  }

  /* --- genres --- */
  function genresPage(d) {
    const note = h('p', { class: 'hint', text: _t('{0}Genres komen van Apple Music en MusicBrainz, samengevoegd tot hoofdgenres en verdeeld naar luistertijd. De tijd per genre is een schatting.', (d.genres_pending ? _t('Van {0}{1} worden de genres nog opgezocht. ', d.genres_pending, (d.genres_pending === 1 ? _t(' artiest') : _t(' artiesten'))) : '')) });
    if (!d.genres.length) return [h('p', { class: 'hint', text: _t('Nog geen genres bekend.') }), note];
    const g0 = d.genres[0], top = g0.pct || 1;
    return [
      h('div', { class: 'mp-g-hero mp-card' },
        donut(d.genres, 'big', [genreIcon(g0.name), h('b', { text: g0.name }), h('small', { text: fmtPct(g0.pct) })]),
        h('div', { class: 'mp-g-hero-t' }, h('small', { class: 'mp-kicker', text: _t('Favoriete genre') }), h('h3', { text: g0.name }),
          h('p', { text: _t('{0} van alle luistertijd, ongeveer {1}.{2}', fmtPct(g0.pct), fmtTime(d.total.ms * g0.pct / 100), (d.genres[1] ? _t(' Daarna {0}{1}.', d.genres[1].name, (d.genres[2] ? _t(' en {0}', d.genres[2].name) : '')) : '')) }),
          h('ul', { class: 'mp-legend' }, d.genres.slice(0, 6).map((g) => h('li', { style: '--gh:' + gHue(g.name), 'data-genre': g.name, title: _t('Meer over {0}', g.name) }, h('i'), h('span', { text: g.name }), h('b', { text: fmtPct(g.pct) })))))),
      h('div', { class: 'mp-g-grid' }, d.genres.map((g, i) => h('div', { class: 'mp-gcard', style: '--gh:' + gHue(g.name), 'data-genre': g.name, role: 'button', tabindex: '0', title: _t('Meer over {0}', g.name) },
        h('div', { class: 'mp-gcard-h' }, genreIcon(g.name), h('span', { class: 'mp-gcard-rk', text: '#' + (i + 1) })),
        h('b', { class: 'mp-gcard-n', text: g.name }),
        h('div', { class: 'mp-gcard-v' }, h('b', { text: fmtPct(g.pct) }), h('small', { text: '± ' + fmtTime(d.total.ms * g.pct / 100) })),
        h('span', { class: 'mp-bar' }, h('i', { style: 'width:' + Math.max(2, g.pct / top * 100).toFixed(1) + '%' }))))),
      note];
  }

  /* --- artiesten --- */
  function artistsPage(d) {
    const L = d.artists;
    if (!L.length) return [h('p', { class: 'hint', text: _t('Nog geen artiesten in deze periode.') })];
    const top = L[0].pct || 1;
    const gOf = (x) => (Array.isArray(x.g) && x.g.length ? x.g : []);
    const pod = h('div', { class: 'mp-podium' }, L.slice(0, 3).map((x, i) => artClick(h('div', { class: 'mp-pod mp-pod' + (i + 1), style: '--gh:' + hueOf(x.name, 1) },
      h('span', { class: 'mp-pod-rk', text: String(i + 1) }), artAv(x.name, 'big'),
      h('b', { class: 'mp-pod-n', text: x.name }),
      gOf(x).length ? h('span', { class: 'mp-pod-g', text: gOf(x).slice(0, 2).join(' · ') }) : null,
      h('span', { class: 'mp-pod-pct', text: fmtPct(x.pct) }), h('small', { text: _t('van alle nummers') }),
      h('div', { class: 'mp-pod-s' }, h('span', {}, h('b', { text: fmtN(x.n) }), h('small', { text: x.n === 1 ? _t('nummer') : _t('nummers') })), h('span', {}, h('b', { text: fmtTime(x.ms) }), h('small', { text: _t('luistertijd') })))), x.name)));
    const rest = L.slice(3), shown = rest;
    pod.querySelectorAll('.mp-pod').forEach((el, i) => { el.dataset.q = L[i].name.toLowerCase(); });
    return [searchBox('artists', _t('Zoek een artiest…')), pod,
      rest.length ? h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('De rest van de lijst') }), h('ol', { class: 'mp-list mp-biglist', start: '4' }, shown.map((x, i) => artClick(h('li', { class: 'mp-row' + (i >= MORE && !MP.more.artists ? ' mp-more-h' : ''), 'data-q': x.name.toLowerCase() },
        h('span', { class: 'mp-rk', text: String(i + 4) }), artAv(x.name), h('span', { class: 'mp-rt' }, h('b', { text: x.name }), h('small', { text: fmtN(x.n) + (x.n === 1 ? _t(' nummer') : _t(' nummers')) + ' · ' + fmtTime(x.ms) + (gOf(x)[0] ? ' · ' + gOf(x)[0] : '') })),
        h('span', { class: 'mp-rp' }, h('b', { text: fmtPct(x.pct) }), bar(x.pct / top * 100))), x.name))), moreBtn('artists', rest.length, MORE)) : null,
      h('p', { class: 'hint', text: _t('Klik op een artiest voor meer. Het percentage is het deel van alle geluisterde nummers. {0}{1} in totaal.', fmtN(d.artist_count), (d.artist_count === 1 ? _t(' artiest') : _t(' artiesten'))) })];
  }

  /* --- nummers --- */
  function tracksPage(d) {
    const L = d.tracks;
    if (!L.length) return [h('p', { class: 'hint', text: _t('Nog geen nummers in deze periode.') })];
    const top = L[0].n || 1;
    const big = h('div', { class: 'mp-tcards' }, L.slice(0, 3).map((x, i) => pvRow(h('div', { class: 'mp-tcard', 'data-mpt': x.title, 'data-mpa': x.artist, 'data-q': (x.title + ' ' + x.artist).toLowerCase() },
      h('span', { class: 'mp-tcard-art' }, artFor(x.title, x.artist), pvB(x.title, x.artist), h('span', { class: 'mp-tcard-rk', text: String(i + 1) })),
      h('div', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist })),
      h('div', { class: 'mp-tcard-s' }, h('span', {}, h('b', { text: fmtN(x.n) + '×' }), h('small', { text: _t('geluisterd') })), h('span', {}, h('b', { text: fmtTime(x.ms) }), h('small', { text: _t('luistertijd') })))))));
    const rest = L.slice(3), shown = rest;
    return [searchBox('tracks', _t('Zoek een nummer of artiest…')), big,
      rest.length ? h('section', { class: 'mp-sec mp-card' }, h('h4', { text: _t('De rest van de lijst') }), h('ol', { class: 'mp-list mp-biglist' }, shown.map((x, i) => pvRow(h('li', { class: 'mp-row' + (i >= MORE && !MP.more.tracks ? ' mp-more-h' : ''), 'data-q': (x.title + ' ' + x.artist).toLowerCase(), 'data-mpt': x.title, 'data-mpa': x.artist },
        h('span', { class: 'mp-rk' }, h('span', { class: 'mp-rkn', text: String(i + 4) }), pvB(x.title, x.artist)), artFor(x.title, x.artist),
        h('span', { class: 'mp-rt' }, h('b', { text: x.title }), h('small', { text: x.artist })),
        h('span', { class: 'mp-rp' }, h('b', { text: fmtN(x.n) + '× · ' + fmtTime(x.ms) }), bar(x.n / top * 100)))))), moreBtn('tracks', rest.length, MORE)) : null,
      h('p', { class: 'hint', text: _t('Klik op een nummer voor meer, of op het afspeelknopje voor 30 seconden.') })];
  }

  /* --- recent: per dag --- */
  function dayHead(ms) {
    const d = new Date(ms), t = new Date(); t.setHours(0, 0, 0, 0);
    const diff = Math.round((t - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    return diff <= 0 ? _t('Vandaag') : diff === 1 ? _t('Gisteren') : cap(d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }));
  }
  function recentPage(d) {
    if (!d.recent.length) return [h('p', { class: 'hint', text: _t('Nog niets geluisterd.') })];
    const list = MP.more.recent ? d.recent : d.recent.slice(0, MORE), groups = [];
    for (const r of list) { const k = dayHead(r.at); if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, items: [] }); groups[groups.length - 1].items.push(r); }
    return [...groups.map((g) => h('section', { class: 'mp-sec mp-card mp-rday' }, h('h4', {}, g.k, h('small', { text: ' · ' + g.items.length + (g.items.length === 1 ? _t(' nummer') : _t(' nummers')) })),
      h('ol', { class: 'mp-list mp-recent mp-biglist' }, g.items.map((r) => pvRow(h('li', { class: 'mp-row', 'data-mpt': r.title, 'data-mpa': r.artist },
        h('span', { class: 'mp-rtime', text: new Date(r.at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) }),
        h('span', { class: 'mp-artw' }, artFor(r.title, r.artist, r.art), pvB(r.title, r.artist)),
        h('span', { class: 'mp-rt' }, h('b', { text: r.title }), h('small', { text: r.artist })), h('span', { class: 'mp-rn', text: ago(r.at) }))))))),
    moreBtn('recent', d.recent.length, MORE)];
  }

  function pageBody(id) {
    const d = MP.data;
    if (id === 'nu') return [nowEl];
    if (MP.loading && !d) return [h('p', { class: 'hint', text: _t('Laden…') })];
    if (MP.err) return [h('p', { class: 'map-err', role: 'alert', text: MP.err })];
    if (!d) return [];
    if (d.hidden) return [ovNow(), h('p', { class: 'hint mp-hidden', text: _t('{0} deelt de muziekstatistieken niet met jou.', nameOf(MP.uid)) })];
    switch (id) {
      case 'match': return d.match ? [matchSec(d.match)] : [];
      case 'genres': return genresPage(d);
      case 'artists': return artistsPage(d);
      case 'artist': return MP.artist ? artistPage(d) : artistsPage(d);
      case 'genre': return MP.genre ? genrePage(d) : genresPage(d);
      case 'track': return MP.track ? trackPage(d) : tracksPage(d);
      case 'compare': return comparePage(d);
      case 'records': return recordsPage(d);
      case 'wrapped': return wrappedPage(d);
      case 'tracks': return tracksPage(d);
      case 'recent': return recentPage(d);
      case 'clock': return clockPage(d.clock, !!d.me);
      case 'mylists': { const P = X.player ? X.player() : null; return [P ? (d.me ? P.libSec() : P.sharedSec(d, nameOf(MP.uid), MP.uid)) : null]; }
      case 'dj': return [djSec(d)];
      case 'youtube': return [ytSec(d)];
      case 'playlist': return [plSec(d)];
      default: return overview(d);
    }
  }
  async function clearMine() {
    if (!await zeker(_t('Al je muziekstatistieken per artiest, nummer en genre wissen, en je recent geluisterde nummers? Je totale luistertijd en aantal nummers (de Muziek-badge) blijven staan.'), _t('Wissen'))) return;
    try { await pbCall('/api/music-profile', { action: 'clear' }); toast(_t('Je muziekstatistieken zijn gewist.')); load(); } catch (e) { toast(e?.message || _t('Wissen lukte niet.')); }
  }
  async function load() {
    const uid = MP.uid, period = MP.period;
    MP.loading = true; MP.err = ''; paint();
    try { const r = await pbCall('/api/music-profile', { uid, period }); if (uid === MP.uid && period === MP.period) MP.data = r; }
    catch (e) { if (uid === MP.uid) MP.err = e?.status === 404 ? _t('De statistieken werken pas na de server-update pb222 (PocketBase).') : (e?.message || _t('Laden lukte niet.')); }
    finally { if (uid === MP.uid) { MP.loading = false; paint(); } }
  }

  /* ---------- venster ---------- */
  let root = null, nowEl = null, tabsEl = null, navEl = null, pageEl = null, headEl = null, bodyEl = null;
  const scroller = () => (twoCols() ? pageEl : root && root.closest('.dlg-in'));
  const twoCols = () => matchMedia('(min-width: 901px)').matches;   // zelfde grens als in styles.css: zijbalk naast de pagina
  function paintNav() {
    if (!navEl) return;
    const L = pageList();
    navEl.replaceChildren(...L.map((p) => {
      const on = p.id === MP.page || SUBP[MP.page] === p.id;
      const b = h('button', { class: 'item set-nav mp-pn' + (on ? ' active on' : ''), type: 'button', 'data-go': p.id, onclick: () => go(p.id) },
        h('span', { class: 'set-ic', html: pic(p.id) }), h('span', { class: 'item-text' }, h('b', { text: p.t }), h('small', { text: p.d })));
      if (on) b.setAttribute('aria-current', 'page');
      return b;
    }));
  }
  function go(id, keep) {
    if (!keep) MP.stack = [];   // via de zijbalk: opnieuw beginnen
    if (MP.page === id) { const sc = scroller(); if (sc) sc.scrollTop = 0; return; }
    MP.page = id; paint();
    const sc = scroller(); if (sc) sc.scrollTop = 0;
    if (!twoCols()) navEl?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function paint() {
    if (!root || !root.isConnected) return;
    // pagina bestaat (nog) niet? Terug naar het overzicht, behalve als de gegevens nog komen
    if (SUBP[MP.page] && !(subOk() && statsOk())) MP.page = MP.loading ? MP.page : SUBP[MP.page];   // v1.2.0: subpagina (geen menu-onderdeel)
    if (!MP.loading && !SUBP[MP.page] && !pageList().some((p) => p.id === MP.page)) MP.page = 'overzicht';
    paintNav();
    const id = MP.page, info = id === 'artist' ? { t: MP.artist } : id === 'genre' ? { t: MP.genre } : id === 'track' ? { t: MP.track.t } : pageList().find((p) => p.id === id) || { t: id === 'mylists' ? _t('Afspeellijsten') : _t('Overzicht') };
    tabsEl.querySelectorAll('button').forEach((b) => { const on = b.dataset.p === MP.period; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    headEl.replaceChildren(...[SUBP[id] ? h('button', { class: 'icon-btn mp-pg-back', type: 'button', 'aria-label': _t('Terug'), title: _t('Terug'), html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>', onclick: subBack }) : h('span', { class: 'set-ic mp-pg-ic', html: pic(id) }), h('div', { class: 'mp-pg-t' }, h('h3', { text: info.t }), h('small', { text: pageSub(id) })), NO_PERIOD[id] ? null : tabsEl].filter(Boolean));
    if (id === 'nu' && (!nowEl || !nowEl.isConnected || nowEl.dataset.uid !== MP.uid)) nowEl = nowSec(MP.uid);
    const sc = scroller(), keep = sc ? sc.scrollTop : 0;
    pageEl.dataset.page = id;
    pageEl.classList.toggle('busy', MP.loading && !!MP.data);
    bodyEl.replaceChildren(...pageBody(id).filter(Boolean));
    if (sc) sc.scrollTop = keep;
    if (MP.go && MP.go !== 'fs' && pageList().some((p) => p.id === MP.go)) { const g = MP.go; MP.go = ''; go(g); }   // pb249: meteen naar een onderdeel (bijv. 'mylists')
    if (MP.go === 'fs') {   // pb256: vanuit het muzieknootje meteen de songtekst op volledig scherm (zodra die er staat)
      MP.go = ''; if (MP.page !== 'nu') { MP.page = 'nu'; paint(); }
      let n = 0;
      const tryFs = () => { const b = root && root.isConnected ? root.querySelector('.mp-lyr.am .mp-fs') : null; if (b) { b.click(); return; } if (++n < 30) setTimeout(tryFs, 100); };
      requestAnimationFrame(tryFs);
    }
  }
  function watchNow() {
    clearInterval(MP.timer); let uur = nowHour();
    MP.timer = setInterval(() => {
      if (!root || !root.isConnected || !dlg.open) { clearInterval(MP.timer); clearTimeout(MP.quietT); X.watchUid?.(''); return; }   // v1.2.2: dicht = stoppen (het venster blijft in de pagina staan)
      { const u = nowHour(); if (u !== uur) { uur = u; softPaint(); } }   // nieuw uur: de groene balk in de luisterklok schuift mee
      X.watchUid?.(MP.uid);   // v1.2.2: ook iemand die geen vriend is live volgen zolang zijn profiel open staat
      const a = X.activityOf(MP.uid), k = a ? actKey(a) : '';
      if (a) MP.seen = Date.now();
      else if (MP.key && Date.now() - (MP.seen || 0) < 45000) return;   // pb223: even geen verversing is nog geen "luistert niets" (anders viel de muziek steeds weg)
      if (MP.page === 'nu' && nowEl && nowEl.isConnected) {
        const fsBox = nowEl.querySelector('.mp-lyr.fs') || (document.fullscreenElement && nowEl.contains(document.fullscreenElement) ? document.fullscreenElement : null);
        if (fsBox) { if (a && fsBox.mpKey !== k) fsBox.mpSet(a); return; }   // pb226: op volledig scherm blijven, alleen de songtekst wisselt
        if (k !== MP.key) { const n = nowSec(MP.uid); nowEl.replaceWith(n); nowEl = n; paintNav(); headEl.querySelector('.mp-pg-t small').textContent = pageSub('nu'); quietSoon(); }
        return;
      }
      if (k !== MP.key) { MP.key = k; softPaint(); quietSoon(); }   // ander nummer: zijbalk, overzicht, DJ en YouTube bijwerken
    }, 2000);
  }
  /* v1.2.2: ander nummer = de cijfers en lijsten (recent, top, aantallen) stil opnieuw ophalen, zonder "Laden…" of verspringen.
     Even wachten: de server telt het nummer pas mee als het een tijdje speelt. */
  function quietSoon() {
    clearTimeout(MP.quietT);
    MP.quietT = setTimeout(quietLoad, 6000);
  }
  async function quietLoad() {
    if (!root || !root.isConnected || !dlg.open || MP.loading) return;
    const uid = MP.uid, period = MP.period;
    let r;
    try { r = await pbCall('/api/music-profile', { uid, period }); } catch { return; }
    if (!r || uid !== MP.uid || period !== MP.period || MP.loading || !root || !root.isConnected || !dlg.open) return;
    MP.data = r;
    for (const [k, x] of XC) if (k.includes(uid) && x.v !== undefined) x.at = 0;   // nummer-, artiest- en maandpagina's ook vers (op de achtergrond, zie remote)
    softPaint();
  }
  function softPaint() {
    if (!root || !root.isConnected) return;
    const ae = document.activeElement;
    if (MP.page === 'nu' || (ae && bodyEl.contains(ae) && ae.matches('input, textarea'))) { paintNav(); return; }   // songtekst of zoekvak niet onderbreken
    paint();
  }
  /* v1.1.1: zolang het muziekprofiel open is (het vult het hele scherm), slaat de browser de app erachter over: niet tekenen
     (content-visibility), geen achtergrond, en herhalende animaties buiten het profiel staan stil. Dicht = alles loopt weer. */
  const HELD = new Set();
  function bgPause(on) {
    const html = document.documentElement;
    if (on === html.classList.contains('mp-open')) return;
    html.classList.toggle('mp-open', on);
    if (on) { try { document.getAnimations().forEach((a) => { const t = a.effect && a.effect.target; if (a.playState === 'running' && t && !dlg.contains(t) && a.effect.getTiming().iterations === Infinity) { a.pause(); HELD.add(a); } }); } catch {} }
    else { for (const a of HELD) { try { if (a.playState === 'paused') a.play(); } catch {} } HELD.clear(); }
  }
  if (typeof MutationObserver === 'function') new MutationObserver(() => bgPause(dlg.open && dlg.classList.contains('mprof'))).observe(dlg, { attributes: true, attributeFilter: ['open', 'class'] });
  function open(uid, back, go0) {
    if (!uid) return;
    if (MP.uid !== uid) Object.assign(MP, { uid, data: null, err: '', more: {}, plEdit: false, artist: '', genre: '', track: null, month: 0 });
    MP.stack = [];
    MP.back = back || null; MP.fromHub = !!(back && back.mpHub);
    MP.go = typeof go0 === 'string' ? go0 : '';   // pb249: meteen naar een onderdeel (bijv. 'mylists' vanuit het muziekmenu)
    MP.page = go0 && typeof go0 === 'object' ? (go0.artist ? 'artist' : go0.genre ? 'genre' : go0.track ? 'track' : 'overzicht') : go0 && go0 !== 'fs' ? go0 : go0 === 'fs' ? 'nu' : 'overzicht';
    if (go0 && typeof go0 === 'object') { MP.go = ''; if (go0.artist) MP.artist = go0.artist; if (go0.genre) MP.genre = go0.genre; if (go0.track) MP.track = go0.track; }   // v1.2.0: meteen naar een artiest, genre of nummer
    const a0 = X.activityOf(uid); MP.key = a0 ? actKey(a0) : ''; if (a0) MP.seen = Date.now();
    tabsEl = h('div', { class: 'mp-tabs', role: 'tablist', 'aria-label': _t('Periode') }, PERIODS.map(([id, t]) =>
      h('button', { class: 'mp-tab', type: 'button', role: 'tab', 'data-p': id, text: t, onclick: () => { if (MP.period !== id) { MP.period = id; MP.data = null; load(); } } })));
    nowEl = null;
    navEl = h('nav', { class: 'mp-pnav', 'aria-label': _t('Onderdelen van het muziekprofiel') });
    headEl = h('div', { class: 'mp-pg-h' });
    bodyEl = h('div', { class: 'mp-pg-b' });
    bodyEl.addEventListener('click', (e) => {   // v1.2.0: een nummer of genre aanklikken
      if (e.target.closest('a, .pv-btn, .yt-pv, input')) return;
      const g = e.target.closest('[data-genre]'), t = e.target.closest('[data-mpt]');
      if (g && bodyEl.contains(g)) { e.stopPropagation(); openSub('genre', g.dataset.genre); return; }
      if (t && bodyEl.contains(t) && !e.target.closest('button')) { e.stopPropagation(); openTrack(t.dataset.mpt, t.dataset.mpa); }
    });
    bodyEl.addEventListener('keydown', (e) => { const g = e.target.closest && e.target.closest('[data-genre][tabindex]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openSub('genre', g.dataset.genre); } });
    pageEl = h('div', { class: 'mp-page' }, headEl, bodyEl);
    root = h('div', { class: 'mp mp2', 'data-mpu': uid },   // v1.2.2: data-mpu = lastfm.js vraagt zolang het open is steeds het nummer na
      h('div', { class: 'mp-head' },
        MP.back ? h('button', { class: 'icon-btn mp-back', type: 'button', 'aria-label': _t('Terug naar het profiel'), title: _t('Terug'), html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>', onclick: () => MP.back() }) : null,
        avatar(uid, nameOf(uid), 44, true, true),
        h('div', { class: 'mp-ht' }, h('h3', { text: uid === S.me?.uid ? _t('Jouw muziekprofiel') : _t('Muziekprofiel van {0}', nameOf(uid)) }), h('small', { text: _t('Wat er geluisterd wordt via Infinitum') })),
        MP.fromHub ? null : h('button', { class: 'icon-btn mp-hubbtn', type: 'button', 'aria-label': _t('Muziek van iedereen'), title: _t('Muziek van iedereen'), html: pic('hub'), onclick: () => openHub() }),
        h('button', { class: 'icon-btn mp-close', type: 'button', 'aria-label': _t('Sluiten'), title: _t('Sluiten'), html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>', onclick: () => dlg.close() })),
      h('div', { class: 'mp-wrap' }, h('div', { class: 'mp-pside' }, navEl), pageEl));
    { const hd = root.querySelector('.mp-head'), put = () => root.style.setProperty('--mp-hh', hd.offsetHeight + 'px');   // pb257: hoogte van de kop (telefoon: de zoekbalk van de afspeellijsten blijft eronder staan)
      if (typeof ResizeObserver === 'function') new ResizeObserver(put).observe(hd); }
    openDialog(root);
    dlg.classList.add('mprof');
    if (!MP.data) MP.loading = true;   // v1.2.0: meteen naar een subpagina: niet terugvallen voordat de gegevens er zijn
    paint(); load(); watchNow();
  }
  /* ---------- pb239: songtekst of video van iemand in een gesprek (lastfm.js kiest de plek: zwarte balken van een stream of een lege plek) ---------- */
  function stage(uid, opt) {
    opt = opt || {};
    const el = h('div', { class: 'mp-stage', 'data-uid': uid });
    const x = h('button', { class: 'mp-stage-x', type: 'button', title: _t('Niet meer tonen'), 'aria-label': _t('Niet meer tonen'), html: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>', onclick: (e) => { e.stopPropagation(); opt.onClose?.(); } });
    // pb242: in een gesprek: verslepen aan het greepje, groter/kleiner aan het hoekje (lastfm.js doet de plek; dubbelklik = weer automatisch)
    const grip = opt.onGrab ? h('button', { class: 'mp-stage-grip', type: 'button', title: _t('Slepen om te verplaatsen (dubbelklik: weer op de automatische plek)'), 'aria-label': _t('Verplaatsen'),
      html: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>' }) : null;
    const size = opt.onGrab ? h('span', { class: 'mp-stage-rs', title: _t('Slepen om groter of kleiner te maken'), 'aria-hidden': 'true' }) : null;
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
      el.replaceChildren(box || h('p', { class: 'hint mp-pip-none', text: _t('{0} luistert nu niets.', nameOf(uid)) }), x, grip || '', size || '');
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
  return { open, stage, pipTerug, pipWin: () => (PIP.win && !PIP.win.closed ? PIP.win : null), hub: () => openHub(), wrapCard, openWrap };
}
