/* v1.3.4: linkvoorbeelden onder een bericht (zoals Discord).
   Stuur je een link en geeft die website een voorbeeld op (Open Graph / Twitter-kaart: titel, beschrijving, plaatje), dan staat er een kaartje onder het bericht.
   - De Worker (POST /embed) haalt de pagina op, niet je browser: zo ziet de website jouw IP-adres niet, en werkt het ook bij sites zonder CORS.
     Plaatjes komen via de Worker (/i/...), ook om je IP-adres af te schermen.
   - Geeft een site geen voorbeeld, dan gebeurt er niets (geen leeg kaartje).
   - Hooguit 3 links per bericht. Een link tussen < en > (<https://...>) krijgt geen voorbeeld, net als bij Discord. Links in code of een spoiler ook niet.
   - YouTube: een kaartje met de miniatuur; klik op het afspeelknopje en de video speelt in het kaartje (youtube-nocookie).
     v2.4.1: de speler zelf "zweeft" boven het kaartje (een eigen laag die meebeweegt). Wordt de chat opnieuw opgebouwd (bijv. als je een
     bericht stuurt), dan blijft de video gewoon doorspelen in plaats van dicht te gaan en opnieuw te beginnen. Met een eigen knop volledig scherm.
   - Een link naar een plaatje (png, jpg, gif, webp) toont dat plaatje.
   Alles wordt als DOM-knopen opgebouwd (nooit als HTML): wat een website als titel opgeeft kan geen script bevatten. */

import { zrect } from './zoom.js?v=1.2.18';
import { toggleFs, isFs } from './fs.js?v=2.4.1';

const MAX_LINKS = 3;
const CACHE = new Map(), CACHE_MAX = 400;
const OK_TTL = 6 * 3600e3, MISS_TTL = 10 * 60e3;
const YT_RE = /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i;
const COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export const youtubeId = (u) => { const m = String(u || '').match(YT_RE); return m ? m[1] : ''; };

export function createEmbeds(D) {
  const { h } = D;
  const inflight = new Map();
  const store = () => { try { return JSON.parse(sessionStorage.getItem('inf.emb2') || '{}') || {}; } catch { return {}; } };
  let saved = store(), saveT = 0;
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { const k = Object.keys(saved); if (k.length > 150) for (const x of k.slice(0, k.length - 150)) delete saved[x]; sessionStorage.setItem('inf.emb2', JSON.stringify(saved)); } catch { /* vol of privé-venster */ } }, 400); };

  const cached = (url) => {
    const hit = CACHE.get(url) || (saved[url] && { ...saved[url] });
    if (!hit) return undefined;
    if (hit.until < Date.now()) { CACHE.delete(url); delete saved[url]; return undefined; }
    if (!CACHE.has(url)) CACHE.set(url, hit);
    return hit.e;
  };
  const put = (url, e) => {
    if (CACHE.size >= CACHE_MAX) CACHE.delete(CACHE.keys().next().value);
    const v = { e, until: Date.now() + (e ? OK_TTL : MISS_TTL) };
    CACHE.set(url, v); saved[url] = v; persist();
  };

  // v2.0.5: één keer per sessie in de console (en voor moderators een melding) waarom er geen voorbeeld komt
  let told = false;
  const problem = (status, why) => {
    if (told) return; told = true;
    console.warn('[linkvoorbeeld] De Worker gaf geen voorbeeld:', status || 'geen verbinding', why || '');
    try { D.onProblem && D.onProblem(status, why); } catch { /* niets */ }
  };

  async function fetchEmbed(url) {
    const have = cached(url);
    if (have !== undefined) return have;
    if (inflight.has(url)) return inflight.get(url);
    const p = (async () => {
      const base = D.workerUrl();
      if (!base) return null;
      try {
        const r = await fetch(base + '/embed', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await D.token() }, body: JSON.stringify({ url }) });
        const j = await r.json().catch(() => null);
        // v2.0.5: alleen een echt antwoord van de Worker onthouden. Een fout (404 = Worker zonder /embed, 401 = inloggen mislukt,
        // 429/5xx = druk of storing) wordt niet onthouden: anders bleef een link 20 minuten zonder voorbeeld, ook als het daarna wel werkt.
        if (!r.ok || !j || j.ok === false) { problem(r.status, j && j.reason); return null; }
        const e = clean(j.e);
        put(url, e);
        return e;
      } catch (err) { problem(0, String(err && err.message || err)); return null; }
      finally { inflight.delete(url); }
    })();
    inflight.set(url, p);
    return p;
  }

  // alleen wat we verwachten, met nette lengtes; plaatjes alleen via onze eigen Worker
  function clean(e) {
    if (!e || typeof e !== 'object') return null;
    const base = D.workerUrl();
    const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, n);
    const img = (v) => (typeof v === 'string' && base && v.startsWith(base + '/i/') && v.length < 4000 ? v : '');
    const out = {
      kind: ['link', 'image', 'video'].includes(e.kind) ? e.kind : 'link',
      url: str(e.url, 2000), site: str(e.site, 80), title: str(e.title, 256), desc: str(e.desc, 350),
      img: img(e.img), big: !!e.big, color: COLOR_RE.test(e.color || '') ? e.color : '',
      w: Math.max(0, Math.min(4000, Math.round(Number(e.w) || 0))), h: Math.max(0, Math.min(4000, Math.round(Number(e.h) || 0))),
      yt: /^[A-Za-z0-9_-]{11}$/.test(e.yt || '') ? e.yt : '', author: str(e.author, 100)
    };
    if (out.kind === 'image' && !out.img) return null;
    if (out.kind !== 'image' && !out.title && !out.desc && !out.yt) return null;
    return out;
  }

  /* De links uit een bericht die een voorbeeld mogen krijgen: de klikbare links (a.lnk) uit de opgemaakte tekst, niet in een spoiler,
     niet tussen < en >, zonder dubbele, hooguit 3. `nodes` = wat richText() gaf. */
  function linksOf(text, nodes) {
    const t = String(text || ''), out = [];
    const walk = (n) => {
      if (!n || out.length >= MAX_LINKS) return;
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.nodeType === 1 && n.classList.contains('spoiler')) return;
      if (n.nodeType === 1 && n.tagName === 'A' && n.classList.contains('lnk')) {
        const href = n.href, raw = n.textContent;
        if (href && !out.includes(href) && !t.includes('<' + raw + '>')) out.push(href);
        return;
      }
      for (const c of n.childNodes) walk(c);
    };
    for (const n of nodes) walk(n);
    return out;
  }

  /* Het blok met voorbeelden onder een bericht. Staat het al in de cache, dan meteen (geen verspringen bij opnieuw tekenen);
     anders verschijnt het zodra de Worker antwoordt. `onSize` wordt dan aangeroepen (de chat blijft onderaan als hij daar al stond). */
  function block(text, nodes, onSize) {
    const links = linksOf(text, nodes);
    if (!links.length) return null;
    const box = h('div', { class: 'embeds' });
    let any = false;
    for (const url of links) {
      const have = cached(url);
      if (have) { box.append(card(have, onSize)); any = true; continue; }
      if (have === null) continue;
      const slot = h('div', { class: 'emb-slot' });
      box.append(slot);
      fetchEmbed(url).then((e) => {
        if (!slot.isConnected && !box.isConnected) { slot.remove(); return; }
        if (e) { slot.replaceWith(card(e, onSize)); box.hidden = false; } else slot.remove();
        if (!box.querySelector('.emb, .emb-slot')) box.hidden = true;
        onSize && onSize();
      });
    }
    if (!any) box.hidden = true;   // pas tonen als er echt iets is
    return box;
  }

  const open = (url) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer nofollow', onclick: (ev) => ev.stopPropagation() });
  function pic(e, cls, onSize) {
    const img = h('img', { class: cls, src: e.img, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer',
      width: e.w || null, height: e.h || null });
    img.addEventListener('load', () => onSize && onSize());
    img.addEventListener('error', () => { img.remove(); onSize && onSize(); });
    return img;
  }

  function card(e, onSize) {
    if (e.kind === 'image') {   // een link naar een plaatje: alleen het plaatje
      const a = open(e.url); a.className = 'emb emb-img'; a.title = e.url;
      a.append(pic(e, 'emb-pic', onSize));
      return a;
    }
    const el = h('div', { class: 'emb' + (e.yt ? ' emb-yt' : e.big ? ' emb-big' : '') });
    if (e.color) el.style.setProperty('--emb-c', e.color);
    const txt = h('div', { class: 'emb-txt' });
    if (e.site) txt.append(h('div', { class: 'emb-site', text: e.site }));
    if (e.author && e.yt) txt.append(h('div', { class: 'emb-author', text: e.author }));
    if (e.title) { const a = open(e.url); a.className = 'emb-title'; a.textContent = e.title; txt.append(a); }
    if (e.desc && !e.yt) txt.append(h('div', { class: 'emb-desc', text: e.desc }));
    el.append(txt);
    if (e.yt) {
      const media = h('div', { class: 'emb-media' });
      if (e.img) media.append(pic(e, 'emb-pic', onSize));
      const play = h('button', { type: 'button', class: 'emb-play', 'aria-label': 'Video afspelen', title: 'Afspelen',
        html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>' });
      media.dataset.yt = e.yt;
      play.onclick = (ev) => { ev.stopPropagation(); startYt(e, media); };
      media.append(play);
      if (live && live.yt === e.yt) media.classList.add('emb-live');   // deze video speelt al (de chat is opnieuw opgebouwd)
      el.append(media);
    } else if (e.img) {
      el.append(e.big ? pic(e, 'emb-pic', onSize) : (() => { const a = open(e.url); a.className = 'emb-thumb'; a.append(pic(e, '', onSize)); return a; })());
    }
    return el;
  }

  /* ---------- v2.4.1: zwevende YouTube-speler ---------- */
  // De iframe staat in een eigen laag in <body> en ligt precies over het kaartje. Een iframe die verplaatst of opnieuw gemaakt wordt,
  // laadt opnieuw (begint vooraan); deze blijft dus staan. Is het kaartje weg (chat opnieuw opgebouwd), dan zoeken we hetzelfde kaartje
  // in hetzelfde bericht terug. Bestaat dat niet meer (ander gesprek geopend, bericht weg), dan stopt de video.
  let live = null;   // { yt, mid, anchor, box, raf }
  const FS_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
  const FS_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/></svg>';
  // verlaat je in de desktop-app zelf volledig scherm (Esc op de Mac, F11), dan ook de video terug in de chat
  try { window.infinitumDesktop?.onFullscreenLeft?.(() => { if (live && isFs(live.box)) toggleFs(live.box); }); } catch { /* niets */ }
  function stopYt() {
    if (!live) return;
    const L = live; live = null;
    cancelAnimationFrame(L.raf);
    if (isFs(L.box)) toggleFs(L.box);
    L.box.remove();
    document.querySelectorAll('.emb-media.emb-live').forEach(m => m.classList.remove('emb-live'));
  }
  function startYt(e, media) {
    stopYt();
    const f = h('iframe', { class: 'emb-frame', src: 'https://www.youtube-nocookie.com/embed/' + e.yt + '?autoplay=1&rel=0&fs=1', title: e.title || 'YouTube-video',
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin' });
    // v2.4.1: in de desktop-app maakt de app het venster zelf volledig scherm en vult de video dat venster (echt volledig scherm van
    // een element werkte daar niet); elders gewoon volledig scherm van de browser
    const desk = window.infinitumDesktop?.isDesktop ? window.infinitumDesktop : null;   // oudere app (zonder setFullscreen): vult alleen het venster
    const fsb = h('button', { type: 'button', class: 'emb-fs', title: 'Volledig scherm', 'aria-label': 'Volledig scherm', html: FS_IC,
      onclick: (ev) => { ev.stopPropagation(); toggleFs(box, desk ? { pseudo: true } : null); } });
    const close = h('button', { type: 'button', class: 'emb-x', title: 'Video sluiten', 'aria-label': 'Video sluiten', text: '×',
      onclick: (ev) => { ev.stopPropagation(); stopYt(); } });
    const box = h('div', { class: 'emb-float' }, f, fsb, close);
    box.addEventListener('fullscreenchange', () => { const on = isFs(box); desk?.setFullscreen?.(on); fsb.innerHTML = on ? FS_OFF : FS_IC; fsb.title = on ? 'Volledig scherm sluiten' : 'Volledig scherm'; fsb.setAttribute('aria-label', fsb.title); place(); });
    document.body.append(box);
    media.classList.add('emb-live');
    live = { yt: e.yt, mid: media.closest('[data-mid]')?.dataset.mid || '', anchor: media, box, raf: 0 };
    const tick = () => { if (!live || live.box !== box) return; place(); if (live && live.box === box) live.raf = requestAnimationFrame(tick); };
    tick();
  }
  function place() {
    const L = live; if (!L) return;
    const box = L.box;
    if (isFs(box)) { box.style.cssText = ''; return; }
    if (!L.anchor.isConnected) {
      const found = L.mid ? document.querySelector('[data-mid="' + CSS.escape(L.mid) + '"] .emb-media[data-yt="' + L.yt + '"]') : null;
      if (!found) return stopYt();
      L.anchor = found; found.classList.add('emb-live');
    }
    if (document.hidden) return;
    const r = zrect(L.anchor), sc = L.anchor.closest('.msgs, .embeds-preview, .modal, .dialog') || null;
    if (!r.width) { box.style.visibility = 'hidden'; return; }
    // alleen het stuk dat in de chat zichtbaar is (niet over de kop of het invoerveld heen)
    let clip = 'none', vis = 'visible';
    if (sc) {
      const c = zrect(sc), t = Math.max(0, c.top - r.top), b = Math.max(0, r.bottom - c.bottom);
      if (t + b >= r.height) vis = 'hidden'; else if (t || b) clip = `inset(${t}px 0 ${b}px 0 round 8px)`;
    }
    box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;clip-path:${clip};visibility:${vis}`;
  }

  return { block, linksOf, fetchEmbed, stopYt };
}
