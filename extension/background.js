/* Infinitum-extensie: achtergrondtaak. Onthoudt per tabblad wat er speelt, kiest wat het beste is (spelend gaat voor pauze, daarna het nieuwste)
   en stuurt dat naar de geopende Infinitum-tabbladen. Zoekt de hoes (en voor Apple Music de link) op bij Apple (iTunes Search), zoals de desktopapp. YouTube levert hoes en link zelf. */
'use strict';
const SITE = 'https://infinitum-chat.github.io/*';
const STALE_MS = 45000;
const ART_OK = /^https:\/\/is\d-ssl\.mzstatic\.com\/[^\s"'()<>]{1,260}$/;
const YT_ART = /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/mqdefault\.jpg$/;
const LINK_OK = /^https:\/\/(?:open\.spotify\.com\/(?:track|episode)\/[A-Za-z0-9]{10,40}|music\.apple\.com\/[^\s()<>]{1,250}|(?:www|music)\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11})$/;
const artCache = new Map();

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function pickArt(results, title, artist) {
  const t = norm(title), a = norm(String(artist).split(/,|;|&| feat\.? | ft\.? | x /i)[0]);
  if (!t || !a || !Array.isArray(results)) return { art: '', url: '' };
  for (const r of results) {
    if (!r || typeof r.artworkUrl100 !== 'string') continue;
    const rt = norm(r.trackName), ra = norm(r.artistName);
    const tOk = rt === t || (rt && (rt.includes(t) || t.includes(rt)) && Math.min(rt.length, t.length) >= 4);
    const aOk = ra === a || (ra && (ra.includes(a) || a.includes(ra)) && Math.min(ra.length, a.length) >= 3);
    if (!tOk || !aOk) continue;
    const u = r.artworkUrl100.replace(/\/100x100bb\./, '/300x300bb.');
    if (ART_OK.test(u)) { let link = ''; try { const x = new URL(String(r.trackViewUrl || '')); x.search = x.search.replace(/[?&]uo=\d+/, '').replace(/^&/, '?'); link = x.hostname === 'music.apple.com' ? x.href : ''; } catch (e) { link = ''; } return { art: u, url: LINK_OK.test(link) ? link : '' }; }
  }
  return { art: '', url: '' };
}
async function lookupArt(title, artist) {
  try {
    const r = await fetch('https://itunes.apple.com/search?media=music&entity=song&limit=8&term=' + encodeURIComponent(artist + ' ' + title), { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return { art: '', url: '' };
    return pickArt((await r.json()).results, title, artist);
  } catch (e) { return { art: '', url: '' }; }
}

function sane(m) {
  if (!m || typeof m !== 'object') return null;
  const title = clean(m.title, 120), artist = clean(m.artist, 120);
  if (!title || !artist) return null;
  const app = ['spotify', 'youtube', 'youtube-music'].includes(m.app) ? m.app : 'apple-music';
  const dur = Math.max(0, Math.min(Math.floor(Number(m.dur) || 0), 86400000));
  let pos = Math.max(0, Math.floor(Number(m.pos) || 0)); if (dur > 0) pos = Math.min(pos, dur);
  const url = typeof m.url === 'string' && LINK_OK.test(m.url) ? m.url : '', yArt = typeof m.art === 'string' && YT_ART.test(m.art) ? m.art : '';
  return { app, title, artist, playing: m.playing !== false, pos, dur, ts: Date.now(), art: app.startsWith('youtube') ? yArt : '', url };
}
const loadSt = async () => { try { return (await chrome.storage.session.get('st')).st || {}; } catch (e) { return {}; } };
const saveSt = async (st) => { try { await chrome.storage.session.set({ st }); } catch (e) { /* geen sessieopslag */ } };

function best(st) {
  const now = Date.now();
  const list = Object.values(st).filter((x) => x && x.media && now - x.at < STALE_MS);
  if (!list.length) return null;
  list.sort((a, b) => (Number(b.media.playing) - Number(a.media.playing)) || (b.at - a.at));
  return list[0].media;
}
async function broadcast(st) {
  const media = best(st || await loadSt());
  let tabs = []; try { tabs = await chrome.tabs.query({ url: SITE }); } catch (e) { return; }
  for (const t of tabs) { try { chrome.tabs.sendMessage(t.id, { infinitumExt: 'state', media }, () => void chrome.runtime.lastError); } catch (e) { /* tab weg */ } }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;
  if (msg.cmd === 'get') { loadSt().then((st) => sendResponse({ media: best(st) })); return true; }
  if (msg.cmd === 'media' && sender.tab && typeof sender.tab.id === 'number') {
    const tabId = String(sender.tab.id);
    (async () => {
      const st = await loadSt();
      const m = sane(msg.media);
      if (!m) delete st[tabId];
      else {
        const key = m.title + '|' + m.artist, cached = artCache.get(key);
        if (m.app.startsWith('youtube')) { /* hoes en link komen al van YouTube zelf */ }
        else {
          if (cached) { m.art = cached.art; if (!m.url && m.app === 'apple-music') m.url = cached.url; }
          if (cached === undefined) {
            artCache.set(key, { art: '', url: '' });
            lookupArt(m.title, m.artist).then(async (f) => {
              if (artCache.size > 200) artCache.clear();
              artCache.set(key, f);
              if (!f.art && !f.url) return;
              const s2 = await loadSt(), e = s2[tabId];
              if (e && e.media && e.media.title + '|' + e.media.artist === key) { if (f.art) e.media.art = f.art; if (!e.media.url && m.app === 'apple-music') e.media.url = f.url; await saveSt(s2); broadcast(s2); }
            });
          }
        }
        st[tabId] = { media: m, at: Date.now() };
      }
      await saveSt(st); broadcast(st);
    })();
  }
  return false;
});
chrome.tabs.onRemoved.addListener(async (tabId) => { const st = await loadSt(); if (st[String(tabId)]) { delete st[String(tabId)]; await saveSt(st); broadcast(st); } });
chrome.alarms.create('stale', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(async (a) => { if (a.name === 'stale') broadcast(); });
