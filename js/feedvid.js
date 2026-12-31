import { _t } from './i18n.js?v=1.0.121';
import { klok } from './video.js?v=1.0.58';
/* Video's kijken op de Feed (pb366). Hoort bij js/feed.js, dat alles geeft wat hier nodig is (C).
   - film(p, f, los)  een video in een post: speelt met geluid zodra hij goed in beeld is, één tegelijk. Niet tijdens een gesprek of een jam (C.bezig), en niet als je het geluid bij zo'n video uitzette (dat onthoudt dit apparaat). Tik = verder in het kopje Video's.
   - Waar je in een video was, blijft even bewaard (PLEK): van de lijst naar Video's, naar een ander tabblad en terug.
   - Vinger vasthouden op een video: aan de zijkant 2x zo snel zolang je vasthoudt, in het midden het menu.
   - eind(aan)  er is niets meer: de laatste bladzijde zegt dat (js/feed.js vult hem)
   - bouw(pane) / plak(l)  het kopje Video's: één video per keer, vegen, scrollen of pijltjes voor de volgende. De video in beeld laadt eerst; pas als die genoeg heeft de volgende, en daarna alvast het begin van die erna.
   Of video's vanzelf spelen, onthoudt dit apparaat (Instellingen -> Weergave). Bij databesparing of minder beweging doen ze dat niet. */
const svg = (p, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const NOOT = '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>', IC = { noot: svg(NOOT), nootUit: svg(NOOT + '<path d="M3.500 3.500l17 17"/>'), speel: svg('<path d="M8 5.500l11 6.500-11 6.500z"/>', 'currentColor'), geluid: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'), stil: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'), op: svg('<path d="M5 15l7-7 7 7"/>'), neer: svg('<path d="M5 9l7 7 7-7"/>'), terug: svg('<path d="M15 5l-7 7 7 7"/>'), meer: svg('<circle cx="5" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="19" cy="12" r="1.600"/>', 'currentColor') };
const K = 'inf-video-zelf', KS = 'inf-video-stil';
export const VID_IC = svg('<rect x="3" y="5.500" width="13" height="13" rx="3"/><path d="M16 10.500l5-2.700v8.400l-5-2.700z"/>');
export const zelf = () => { let v = null; try { v = localStorage.getItem(K); } catch { /* geen opslag */ } return v ? v === '1' : !(navigator.connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches); };
export const zetZelf = (aan) => { try { localStorage.setItem(K, aan ? '1' : '0'); } catch { /* geen opslag */ } };

/* Eén geluidsknop voor de hele Feed: muziek bij posts, video's in posts en het kopje Video's. Onthouden op dit apparaat. Op een iPhone of iPad mag een site het volume niet regelen: daar alleen aan en uit. */
const GK = 'infinitum-feed-geluid', volKan = (() => { if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return false; const a = document.createElement('video'); a.volume = .5; return a.volume === .5; })();
export const GEL = (() => {
  let aan = true, v = 1, mz = !navigator.connection?.saveData; const l = new Set(); try { const o = JSON.parse(localStorage.getItem(GK) || 'null'), m = localStorage.getItem('infinitum-feed-muziek'); if (o) { aan = !!o.aan; v = Math.min(1, Math.max(.05, +o.v || 1)); if (o.mz !== undefined) mz = !!o.mz; } else if (m) mz = m !== '0'; } catch { /* geen opslag */ }
  const bewaar = (zelf_) => { try { localStorage.setItem(GK, JSON.stringify({ aan, v, mz })); } catch { /* geen opslag */ } for (const f of l) f(!!zelf_); };
  // mz = muziek bij posts aan (los van de video's)
  return { get aan() { return aan; }, get v() { return v; }, get mz() { return mz; }, bij: (f) => l.add(f), zet(a, n, zelf_) { aan = !!a; if (n) v = Math.min(1, Math.max(.05, n)); bewaar(zelf_); }, zetMz(a) { mz = !!a; if (mz) aan = true; bewaar(); } };
})();
const PLEK = new Map(), plekZet = (f, t) => { if (t > .3) PLEK.set(f.v, [t, Date.now()]); else PLEK.delete(f.v); };
function plekHaal(v, f) { const q = PLEK.get(f.v); PLEK.delete(f.v); if (!q || Date.now() - q[1] > 6e5 || (f.d && q[0] > f.d - .5)) return; const zet = () => { try { v.currentTime = q[0]; } catch { /* dan vanaf het begin */ } }; if (v.readyState) zet(); else v.addEventListener('loadedmetadata', zet, { once: true }); }
const verfGel = () => { for (const el of document.querySelectorAll('.fd-gl, .fd-gt, .fd-gz')) el.verf?.(); }; GEL.bij(verfGel);
// een muzieknootje: muziek bij posts uit of weer aan, de video's houden hun geluid
export function muziekKnop(h) {
  const b = h('button', { class: 'fd-gz', type: 'button', onclick: () => GEL.zetMz(!(GEL.mz && GEL.aan)) }); b.verf = () => { const aan = GEL.mz && GEL.aan; b.classList.toggle('uit', !aan); b.innerHTML = aan ? IC.noot : IC.nootUit; b.title = aan ? _t('Muziek uitzetten') : _t('Muziek aanzetten'); b.setAttribute('aria-label', b.title); }; b.verf(); return b;
}
// luidspreker met een schuif ernaast
export function geluidVak(h) {
  const k = h('button', { type: 'button', onclick: () => GEL.zet(!GEL.aan, 0, true) }), s = volKan ? h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': _t('Volume'), oninput: () => GEL.zet(+s.value > 0, +s.value / 100, +s.value > 0 && !GEL.aan) }) : null, t = s ? null : h('span'), el = h('div', { class: 'fd-gl' }, k, s || t);
  el.verf = () => { const n = GEL.aan ? Math.round(GEL.v * 100) : 0; k.innerHTML = GEL.aan ? IC.geluid : IC.stil; k.title = GEL.aan ? _t('Geluid uitzetten') : _t('Geluid aanzetten'); k.setAttribute('aria-label', k.title); el.classList.toggle('uit', !GEL.aan); if (s) { if (document.activeElement !== s || !GEL.aan || +s.value !== n) s.value = n; s.style.setProperty('--v', n + '%'); } else t.textContent = GEL.aan ? _t('Geluid aan') : _t('Geluid uit'); }; el.verf(); return el;
}
// op een telefoon: een knopje bij de kopjes, met de schuif eronder
export function geluidKnop(h) {
  let pop = null; const dicht = () => { pop?.remove(); pop = null; b.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', buiten, true); }, buiten = (e) => { if (!b.isConnected || (!pop.contains(e.target) && !b.contains(e.target))) dicht(); };
  const b = h('button', { class: 'fd-gt', type: 'button', onclick: () => { if (pop) { dicht(); return; } const m = muziekKnop(h), rij = h('div', { class: 'fd-gl fd-gmz', onclick: (e) => { if (!m.contains(e.target)) m.click(); } }, m, h('span', { text: _t('Muziek bij posts') })); pop = h('div', { class: 'fd-gp' }, geluidVak(h), rij); b.after(pop); b.setAttribute('aria-expanded', 'true'); addEventListener('pointerdown', buiten, true); } });
  b.verf = () => { b.innerHTML = GEL.aan ? IC.geluid : IC.stil; b.setAttribute('aria-label', _t('Geluid')); }; b.verf(); return b;
}

export function createKijk(C) {
  const { h } = C; let luid = true, zelfL = false, druk = false, luidV = true, luidW = false; try { luid = localStorage.getItem(KS) !== '1'; } catch { /* geen opslag */ }   // luidW: het geluid stond aan, maar de browser wil eerst een tik
  const knopG = (b, aan) => { b.innerHTML = aan ? IC.geluid : IC.stil; b.title = aan ? _t('Geluid uitzetten') : _t('Geluid aanzetten'); b.setAttribute('aria-label', b.title); };
  // geluid bij een video in een post. zelfL = tijdens een gesprek zelf aangezet
  const zetL = (aan) => { luid = aan; zelfL = aan && !!C.bezig?.(); luidW = false; try { if (aan) localStorage.removeItem(KS); else localStorage.setItem(KS, '1'); } catch { /* geen opslag */ } }, mag = () => luid && (zelfL || !C.bezig?.());
  // spelen met geluid mag niet altijd meteen van de browser; dan maar zonder
  // x.solo: bij deze video hoort alleen de muziek, het eigen geluid blijft dan altijd uit (pb382)
  const demp = (v, l) => { v.muted = !!v.solo || !(l && GEL.aan); };
  const speel = (v, met, stil) => { if (!zicht(v)) { if (v.isConnected && V?.nu?.v === v) { v.weg = true; bewaak(v); } return; } v.weg = false; demp(v, met); v.volume = GEL.v; bewaak(v); return v.play().catch((e) => { if (e?.name === 'NotAllowedError' && !v.muted && zicht(v)) { v.muted = true; stil?.(); return v.play().catch(() => {}); } }).then(() => { if (!zicht(v)) v.pause(); }); };
  // een video die je niet kunt zien (ander tabblad, scherm verborgen) hoor je ook nooit: zolang er iets speelt kijkt de bewaker mee
  const zicht = (v) => v.isConnected && v.getClientRects().length > 0, loopt = new Set(); let wacht = 0;
  const bewaak = (v) => {
    loopt.add(v); wacht ||= setInterval(() => {
      for (const x of loopt) {
        const z = zicht(x), kop = V?.nu?.v === x;
        if (!z && !x.paused) { x.pause(); x.weg = kop; } else if (z && kop && x.weg) { x.weg = false; if (V.nu.wil && !V.eind && !document.hidden) V.nu.start(); }   // het kopje Video's is weer in beeld: verder waar hij was
        if (x.paused && !(kop && x.weg)) loopt.delete(x);
      }
      if (!loopt.size) { clearInterval(wacht); wacht = 0; }
    }, 300);
  };

  /* ---------- in een post ---------- */
  const deel = new Map(); let nu = null, tik = 0;   // element -> hoeveel ervan te zien is
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => { for (const e of l) { if (e.isIntersecting) deel.set(e.target, e.intersectionRatio); else deel.delete(e.target); } kies(); }, { threshold: [0, .3, .6, .9] }) : null;
  function kies() {
    const d = document.querySelector('dialog[open]'); let best = null, n = .55; for (const [e, r] of deel) { if (!e.isConnected) { deel.delete(e); io.unobserve(e); continue; } if (r > n && (!d || d.contains(e)) && !e.uit) { best = e; n = r; } } if (nu && deel.get(nu) >= .6 && nu.isConnected && !nu.uit && (!d || d.contains(nu))) best = nu; if (document.hidden) best = null;
    const dr = !!C.bezig?.(); if (dr !== druk) { druk = dr; zelfL = false; nu?.geluid?.(); }   // een gesprek begint of is klaar
    if (best !== nu) { nu?.stop(); nu = best; if (best && (zelf() || best.tik)) best.start(); } if (deel.size && !tik) tik = setInterval(kies, 700); else if (!deel.size && tik) { clearInterval(tik); tik = 0; }   // de teller merkt ook dat er een venster over de lijst heen openging
  }
  document.addEventListener('visibilitychange', () => { if (deel.size) kies(); if (V) { if (document.hidden) V.nu?.v.pause(); else if (V.nu?.wil) V.nu.start(); } });
  /* Na drie tellen (of het grootste deel van een korte video) telt het als bekeken, bij elke ronde opnieuw. C.gekeken(p, 1) = weer een keer, C.gekeken(p, 0, pc) = zoveel procent gezien.
     kop = in het kopje Video's: daar zegt snel doorvegen ook iets, dus dan gaat het percentage altijd mee. Vooruitspoelen telt niet als kijken. */
  const telt = (v, p, f, kop) => {
    const d = f.d || 3, min = Math.min(3, d * .6); let t = 0, s = 0, best = 0, raak = false;
    v.addEventListener('timeupdate', () => { const n = v.currentTime, e = n - t; if (e < 0 && (v.paused || t > d - 1.6 || n < .4)) { s = n < 1.6 ? n : 0; raak = false; } else if (e > 0 && e < 1.6) s += e; t = n; best = Math.max(best, s); if (!raak && s > min) { raak = true; C.gekeken?.(p, 1); } });
    v.addEventListener('pause', () => { if (best > .25 && (raak || kop)) C.gekeken?.(p, 0, Math.min(100, best / d * 100)); });
  };
  function film(p, f, los) {
    const v = h('video', { poster: C.url(f.p), playsinline: true, loop: true, preload: 'none' }), duur = h('em', { class: 'fd-vk-d', text: klok(f.d) }), g = h('button', { class: 'fd-vg', type: 'button', hidden: true }), pl = h('span', { class: 'fd-vpl', html: IC.speel }), el = h('div', { class: 'fd-vs' }, v, pl, duur, g); v.muted = true;
    v.solo = p.mz?.solo; const verfG = () => knopG(g, !v.muted); verfG(); el.start = () => { if (!v.src) { v.src = C.url(f.v); plekHaal(v, f); } speel(v, mag(), () => { luidW = true; verfG(); }); verfG(); }; el.stop = () => v.pause(); v.addEventListener('pause', () => plekZet(f, v.currentTime)); v.addEventListener('playing', () => { el.classList.add('loopt'); g.hidden = !!v.solo; verfG(); }); v.addEventListener('pause', () => el.classList.remove('loopt')); v.addEventListener('timeupdate', () => { if (v.currentTime) duur.textContent = klok(Math.max(0, f.d - v.currentTime)); });
    g.onclick = (e) => { e.stopPropagation(); zetL(v.muted); if (luid && !GEL.aan) GEL.zet(true); demp(v, luid); verfG(); }; el.geluid = () => { const liep = !v.paused; v.volume = GEL.v; demp(v, mag()); verfG(); if (liep && v.paused) el.start(); }; let t = 0;   // geluid(): sommige browsers zetten hem stil als er geluid bij komt zonder tik
    el.onclick = () => { if (t) { clearTimeout(t); t = 0; C.dubbel(p, el); return; } t = setTimeout(() => { t = 0; if (los) { el.uit = !v.paused; el.tik = v.paused; if (v.paused) { nu = el; el.start(); } else v.pause(); } else { plekZet(f, v.currentTime); C.kijk(p, f); } }, 260); };
    telt(v, p, f, false); io?.observe(el); return el;
  }

  /* ---------- het kopje Video's ---------- */
  let V = null;
  GEL.bij((zelf_) => { if (zelf_ && GEL.aan) { zetL(true); luidV = true; } nu?.geluid?.(); if (V) { if (V.nu) { V.nu.v.volume = GEL.v; demp(V.nu.v, luidV); } V.l.forEach((y) => knopG(y.g, luidV && GEL.aan)); } });
  function bouw(pane, o) {
    const vb = h('div', { class: 'fd-vb', tabindex: '-1' }), op = h('button', { type: 'button', html: IC.op, title: _t('Vorige video'), 'aria-label': _t('Vorige video'), onclick: () => stap(-1) }), neer = h('button', { type: 'button', html: IC.neer, title: _t('Volgende video'), 'aria-label': _t('Volgende video'), onclick: () => stap(1) });
    const terug = o.terug ? h('button', { class: 'fd-vterug', type: 'button', html: IC.terug, 'aria-label': _t('Terug'), onclick: o.terug }) : null; pane.append(vb, h('div', { class: 'fd-vpij' }, op, neer), terug || '', terug ? h('div', { class: 'fd-vgel' }, geluidKnop(h)) : ''); pane.toggleAttribute('data-terug', !!terug);   // zonder kopjes: het geluid rechtsboven
    V = { pane, vb, l: [], nu: null, op, neer, o, voet: h('div', { class: 'fd-voet' }) }; vb.append(V.voet); V.io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting && e.intersectionRatio > .5) { if (e.target.x) actief(e.target.x); else if (V?.klaar) opEind(true); } }, { root: vb, threshold: [.51] });
    // een laag scherm (kleine telefoon): de knoppen naast de video verdelen de hoogte die er is; op een heel laag scherm staan sturen en bewaren in het menu
    const maat = () => { const n = vb.clientHeight; if (!n) return; pane.toggleAttribute('data-kort', n < 570); pane.toggleAttribute('data-krap', n < 345); }; maat();
    new ResizeObserver(() => { maat(); const i = V?.l.indexOf(V.nu); if (V?.vb === vb && i > 0 && !V.eind && vb.clientHeight && Math.abs(vb.scrollTop - V.nu.el.offsetTop) > 4 && Date.now() - (V.rol || 0) > 400) vb.scrollTop = V.nu.el.offsetTop; }).observe(vb); vb.addEventListener('scroll', () => { V && (V.rol = Date.now()); }, { passive: true });
  }
  // de bladzijde na de laatste video: daar staat alles stil
  function opEind(aan) { if (!V || V.eind === aan) return; V.eind = aan; if (aan) { if (V.nu) { V.nu.v.pause(); V.nu.wil = false; } } else if (V.nu) { V.nu.wil = true; V.nu.start(); } pijl(); }
  function eind(aan) { if (!V) return; V.klaar = aan; if (aan) V.io.observe(V.voet); else { V.io.unobserve(V.voet); V.eind = false; } pijl(); }
  function plak(l, bij) { if (!V) return; for (const p of l) { const f = p.foto.find((x) => x === bij) || p.foto.find((x) => x.v); if (!f || V.l.some((x) => x.p === p)) continue; const x = dia(p, f); V.l.push(x); V.voet.before(x.el); V.io.observe(x.el); } if (!V.nu && V.l[0]) { const x = V.l[Math.min(V.o.begin || 0, V.l.length - 1)]; if (x !== V.l[0]) V.vb.scrollTop = x.el.offsetTop; actief(x); } else rond(); pijl(); }
  const pijl = () => { if (!V) return; V.l = V.l.filter((x) => x.el.isConnected); const i = V.l.indexOf(V.nu); V.op.disabled = i < 1 && !V.eind; V.neer.disabled = V.eind || (i >= V.l.length - 1 && !V.klaar); };
  function stap(d) { if (!V) return; pijl(); const i = V.l.indexOf(V.nu) + (V.eind && d < 0 ? 0 : d), x = V.eind && d > 0 ? null : V.l[i], el = x?.el || (d > 0 && V.klaar && !V.eind && i === V.l.length ? V.voet : null); if (el) V.vb.scrollTo({ top: el.offsetTop, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  // alleen de video in beeld en die ernaast laden
  /* Niet alles tegelijk van de server vragen: de video in beeld gaat voor. Heeft die genoeg (of duurt het langer dan 2,5 tel), dan de volgende, en daarna alleen het begin van die erna. Bij databesparing of traag internet blijft het bij één. */
  const zuinig = () => { const c = navigator.connection; return !!c?.saveData || /(^|-)2g$|^3g$/.test(c?.effectiveType || ''); };
  const rond = () => {
    if (!V) return; const i = V.l.indexOf(V.nu), n1 = V.l[i]?.vol, n2 = n1 && V.l[i + 1]?.vol && !zuinig();
    V.l.forEach((y, j) => {
      const d = j - i, wil = d === 0 || (d === 1 && n1) ? 'auto' : d === -1 || (d === 2 && n2) ? 'metadata' : '', houd = d >= -1 && d <= 2;
      if (wil) { if (y.v.preload !== wil && (wil === 'auto' || !y.v.src)) y.v.preload = wil; if (!y.v.src) y.v.src = C.url(y.f.v); } else if (!houd && y.v.src) { y.v.removeAttribute('src'); y.v.load(); y.vol = false; }
    });
  };
  function actief(x) {
    if (!V) return; if (V.nu === x) { opEind(false); return; } V.eind = false; const oud = V.nu; V.nu = x; oud?.los(); if (!oud) plekHaal(x.v, x.f); setTimeout(() => { if (V?.nu === x && !x.vol) { x.vol = true; rond(); } }, 2500); if (oud) { oud.v.pause(); oud.wil = false; } pijl(); const i = V.l.indexOf(x);
    rond(); if (oud && oud.v.src) oud.v.currentTime = 0;
    x.wil = true; x.start(); V.o.bij?.(i, V.l.length, x.p);
  }
  const naam = (p) => h('button', { class: 'fd-vn', type: 'button', onclick: () => C.naar(p) }, C.namen(p));
  // mocht een video van de browser nog geen geluid maken, dan komt dat er bij de eerste tik vanzelf bij
  for (const w of ['click', 'touchend', 'keydown']) document.addEventListener(w, (e) => { if (luidW && GEL.aan && !e.target.closest?.('.fd-vg, .fd-gl, .fd-gt, .fd-gz')) { if (navigator.userActivation && !navigator.userActivation.isActive) return; luidW = false; nu?.geluid?.(); } if (luidV || !GEL.aan || !V?.nu || e.target.closest?.('.fd-gl, .fd-gt, .fd-gz') || e.key === 'm') return; luidV = true; const { v } = V.nu; v.volume = GEL.v; demp(v, true); if (v.paused && V.nu.wil) V.nu.start(); }, { capture: true, passive: true });
  function dia(p, f) {
    const r = Math.min(2.4, Math.max(.4, f.w && f.h ? f.w / f.h : .5625)), v = h('video', { poster: C.url(f.p), playsinline: true, loop: true, preload: 'none', class: r < .72 ? 'vol' : '' }), pl = h('span', { class: 'fd-vpl', html: IC.speel }), g = h('button', { type: 'button' }), balk = h('input', { class: 'fd-vl', type: 'range', min: 0, max: 1000, value: 0, step: 1, 'aria-label': _t('Plek in de video') });
    const t = p.text ? h('p', { class: 'fd-vt kort', onclick: () => t.classList.toggle('kort') }, C.rijk(p.text)) : null, act = h('div', { class: 'fd-va' }), vlak = h('div', { class: 'fd-vd' }, v, pl), x = { p, f, v, g, wil: false };
    const onder = h('div', { class: 'fd-vo' }, C.door(p), h('div', { class: 'fd-vw' }, C.gezicht(p, 38), h('span', { class: 'item-text' }, naam(p), h('small', { text: C.ago(p.at) })), C.volg(p)), t, ...(C.bij?.(p) || []).filter(Boolean)); vlak.append(onder, balk);
    const verf = () => { act.replaceChildren(...C.acties(p), h('button', { type: 'button', class: 'fd-vm', html: IC.meer, 'aria-label': _t('Meer opties'), 'aria-haspopup': 'menu', onclick: (e) => C.menu(e, p) })); knopG(g, luidV && GEL.aan); };
    x.el = h('section', { class: 'fd-v', 'data-fp': p.id, style: `--r:${r.toFixed(4)}` }, vlak, act); x.el.x = x; x.el.verf = verf; verf(); v.solo = p.mz?.solo;
    x.start = () => { vlak.classList.remove('stil'); speel(v, luidV, () => { luidV = false; V?.l.forEach((y) => knopG(y.g, false)); }); }; g.onclick = () => { const uit = !(luidV && GEL.aan); if (uit) luidV = true; GEL.zet(uit); };
    x.los = () => { clearTimeout(ht); ht = 0; if (snel) { snel.remove(); snel = null; v.playbackRate = 1; vlak.classList.remove('snel'); } };
    /* vinger (geen muis) vasthouden: zijkant = sneller, midden = menu. Het loslaten telt dan niet als tik. */
    let ht = 0, snel = null, hx = 0, hy = 0, na = false; vlak.addEventListener('pointerdown', (e) => {
      na = false; x.los(); if (e.pointerType === 'mouse' || !e.isPrimary || e.target.closest('.fd-vo, .fd-vl')) return; hx = e.clientX; hy = e.clientY;
      ht = setTimeout(() => {
        ht = 0; if (V?.nu !== x) return; na = true; try { navigator.vibrate?.(12); } catch { /* mag niet */ } const r = vlak.getBoundingClientRect(), k = (hx - r.left) / r.width;
        if (k > .3 && k < .7) { const el = act.querySelector('.fd-vm'); C.menu({ stopPropagation() {}, currentTarget: el }, p); return; }
        if (v.paused) { x.wil = true; x.start(); } v.playbackRate = 2; snel = h('span', { class: 'fd-2x' }, '2×'); vlak.append(snel); vlak.classList.add('snel');
      }, 380);
    });
    vlak.addEventListener('pointermove', (e) => { if (ht && Math.hypot(e.clientX - hx, e.clientY - hy) > 10) x.los(); }); for (const w of ['pointerup', 'pointercancel', 'pointerleave']) vlak.addEventListener(w, () => x.los());
    vlak.addEventListener('contextmenu', (e) => { if (na || ht) e.preventDefault(); }); vlak.addEventListener('click', (e) => { if (!na) return; na = false; e.stopImmediatePropagation(); e.stopPropagation(); }, true);   // het menu blijft staan na het loslaten
    v.addEventListener('canplaythrough', () => { if (!x.vol) { x.vol = true; rond(); } });
    x.wissel = () => { if (v.paused) { x.wil = true; x.start(); } else { x.wil = false; v.pause(); vlak.classList.add('stil'); } }; let tk = 0; vlak.addEventListener('click', (e) => { if (e.target.closest('.fd-vo, .fd-vl')) return; if (tk) { clearTimeout(tk); tk = 0; C.dubbel(p, vlak, e); return; } tk = setTimeout(() => { tk = 0; x.wissel(); }, 240); });
    let sl = false; v.addEventListener('timeupdate', () => { if (!sl) { balk.value = v.duration ? v.currentTime / v.duration * 1000 : 0; balk.style.setProperty('--v', balk.value / 10 + '%'); } }); balk.addEventListener('input', () => { sl = true; balk.style.setProperty('--v', balk.value / 10 + '%'); if (v.duration) v.currentTime = balk.value / 1000 * v.duration; }); balk.addEventListener('change', () => { sl = false; });
    telt(v, p, f, true); v.addEventListener('waiting', () => vlak.classList.add('laadt')); v.addEventListener('playing', () => vlak.classList.remove('laadt')); v.addEventListener('error', () => { if (v.src && V?.nu === x) { vlak.classList.remove('laadt'); vlak.classList.add('stil'); C.toast(_t('Deze video wil niet afspelen.')); } }); return x;
  }
  document.addEventListener('keydown', (e) => {
    if (!V?.pane.isConnected || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open], .stk-cam, .mk-laag, .fd-plaag, .em-pop:not([hidden])') || (e.target.closest?.('input, textarea, select, [contenteditable="true"]') && !e.target.matches('.fd-vl'))) return; const k = e.key;
    if (k === 'ArrowDown' || k === 'PageDown') stap(1); else if (k === 'ArrowUp' || k === 'PageUp') stap(-1); else if (k === ' ' && !e.target.closest?.('button')) V.nu?.wissel(); else if (k === 'm' || k === 'M') V.nu?.g.click(); else return; e.preventDefault();
  }, true);
  return { film, bouw, plak, eind, boven: () => V?.vb.scrollTo({ top: 0, behavior: V.l.length > 6 ? 'auto' : 'smooth' }), weg: () => { if (!V) return; V.io.disconnect(); if (V.nu) { V.nu.los(); plekZet(V.nu.f, V.nu.v.currentTime); } for (const x of V.l) { x.wil = false; x.v.pause(); if (x.v.src) { x.v.removeAttribute('src'); x.v.load(); } } V = null; }, open: () => !!V?.pane.isConnected };
}
