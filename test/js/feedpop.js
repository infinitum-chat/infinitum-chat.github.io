import { _t } from './i18n.js?v=1.0.123';
import { zrect, zvw, zvh } from './zoom.js?v=1.2.21';
import { createEmojiPicker, ICON as EM_IC } from './emoji.js?v=1.2.125';
import { zeker } from './zeker.js?v=1.0.51';

/* Drie kleine dingen voor de Feed (js/feed.js):
   1. popup      het kleine venstertje bij een knop: wie iets herplaatste of leuk vindt, volgers en volgend. Zelfde soort popup als bij het plusje.
   2. createUp   een post die nog aan het uploaden is terwijl je verdergaat, met een balk in de bovenbalk.
   3. emojiK     de emoji-knop in de typbalk bij reacties, met dezelfde kiezer als in een chat. */

/* anker = de knop waar hij uit klapt (zonder knop: midden in beeld). Geeft { lijst, zet(rijen), dicht }.
   De popup zit in het bovenste open venster, want alles daarbuiten kun je dan niet aanklikken. */
export function popup(h, anker, titel) {
  document.querySelector('.fd-plaag')?.dicht(true); const gast = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  const lijst = h('div', { class: 'fd-popl' }, h('span', { class: 'fd-draai' })), tel = h('small'), el = h('div', { class: 'fd-pop', role: 'dialog', 'aria-label': titel, tabindex: -1 }, h('div', { class: 'fd-popk' }, h('b', { text: titel }), tel), lijst), laag = h('div', { class: 'fd-plaag' }, el); let weg = false;
  const boven = () => [...document.querySelectorAll('dialog[open]')].pop(), dicht = laag.dicht = (stil) => { if (weg) return; weg = true; document.removeEventListener('keydown', toets, true); removeEventListener('resize', nu); gast.removeEventListener('close', nu); if (anker?.isConnected) { anker.setAttribute('aria-expanded', 'false'); if (stil !== true) anker.focus({ preventScroll: true }); } laag.classList.add('weg'); setTimeout(() => laag.remove(), 170); }, nu = () => dicht(true);
  const toets = (e) => {
    if (!laag.isConnected) { nu(); return; } const b = boven(); if (b && b !== gast) return;   // er ligt een vraag overheen
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); dicht(); return; }
    if (e.key === 'Tab') { const l = [...el.querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus(); }
  };
  laag.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === laag) dicht(); }); laag.addEventListener('pointerdown', (e) => e.stopPropagation()); laag.addEventListener('wheel', (e) => { if (!lijst.contains(e.target)) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', toets, true); addEventListener('resize', nu); gast.addEventListener('close', nu); gast.append(laag); if (laag.showPopover) { laag.popover = 'manual'; laag.showPopover(); }
  const r = anker?.isConnected ? zrect(anker) : null, a = r?.width ? r : null, vw = zvw(), vh = zvh(), B = el.offsetWidth, onder = a ? vh - a.bottom - 20 : 0, op = !!a && onder < 330 && a.top - 20 > onder;
  const L = Math.max(10, Math.min(vw - B - 10, a ? a.left + a.width / 2 - (a.left + a.width / 2 > vw / 2 ? B - 40 : 40) : (vw - B) / 2)); el.style.left = L + 'px'; el.classList.toggle('op', op);
  if (a) { el.style[op ? 'bottom' : 'top'] = (op ? vh - a.top + 10 : a.bottom + 10) + 'px'; el.style.maxHeight = Math.min(400, op ? a.top - 20 : onder) + 'px'; el.style.transformOrigin = `${a.left + a.width / 2 - L}px ${op ? 'calc(100% + 20px)' : '-20px'}`; } else { el.style.top = '50%'; el.style.translate = '0 -50%'; el.style.maxHeight = Math.min(400, vh - 40) + 'px'; }
  anker?.setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => laag.classList.add('aan')); el.focus({ preventScroll: true });
  return { lijst, dicht, zet: (l, leeg) => { tel.textContent = l.length > 1 ? String(l.length) : ''; l.forEach((e, i) => e.style.setProperty('--i', Math.min(i, 8))); lijst.replaceChildren(...(l.length ? l : [h('p', { class: 'hint', text: leeg })])); } };
}

/* t = het tekstvak, touch = telefoon. Geeft { knop, dicht() }: dicht() geeft true als de kiezer open stond.
   De kiezer zit naast de knop in de typbalk, maar ligt als popover boven alles: zo knipt geen venster of zijpaneel hem af. Gaat de typbalk weg, dan gaat hij mee. */
export function emojiK(h, t, touch) {
  let k = null, was = '';
  const plek = () => {
    if (!k?.isOpen() || !knop.isConnected) return; const a = zrect(t), r = zrect(knop), key = [a.top, r.right, innerWidth, innerHeight].join();
    if (key !== was) { was = key; const vw = zvw(), top = 10 + (visualViewport?.offsetTop || 0) * vw / innerWidth, B = Math.min(360, vw - 20), H = Math.min(400, Math.max(230, a.top - 8 - top)); Object.assign(k.el.style, { width: B + 'px', height: H + 'px', left: Math.max(10, Math.min(r.right - B, vw - B - 10)) + 'px', top: Math.max(top, a.top - 8 - H) + 'px' }); }
    requestAnimationFrame(plek);   // het toetsenbord gaat dicht of het blad schuift: hij schuift mee
  };
  const knop = h('button', { class: 'icon-btn fd-em', type: 'button', html: EM_IC.emoji, title: _t('Emoji'), 'aria-label': _t('Emoji kiezen'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onmousedown: (e) => e.preventDefault(), onclick: () => {
    if (t.readOnly) return; if (!k) { k = createEmojiPicker({ ta: t, button: knop, touch }); k.el.classList.add('fd-empop'); if (k.el.showPopover) k.el.popover = 'manual'; knop.after(k.el); }
    k.toggle(); if (!k.isOpen()) return; try { k.el.showPopover?.(); } catch { /* staat al open */ } was = ''; plek();
  } });
  return { knop, dicht: () => { if (!k?.isOpen()) return false; k.close(); return true; } };
}

/* Een post waarvan de foto's en video's nog onderweg zijn. start({ fs, plaats, bekijk, weg })
     fs       [{ v: 0..1, d: seconden (video), src, err, klaar: Promise, opnieuw(), stop() }]
     plaats() zet de post erop, geeft de tekst voor de balk terug
     bekijk() opent de post, weg() = toch niet geplaatst */
export function createUp({ h, I, toast }) {
  const l = []; let el = null, tik = 0, foto, kop, sub, balk, knopen;
  const deel = (j) => { let n = 0, t = 0; for (const f of j.fs) { const w = f.d ? 10 : 1; t += w; n += w * (f.v || 0); } return t ? n / t : 1; };
  /* De balk staat in de bovenbalk zelf, dus er schuift niets en hij ligt nergens overheen: op de computer op de lege plek tussen de kopjes en de knoppen,
     op de telefoon op de plek van het logo. Is daar geen ruimte (klein venster), dan hangt hij er vlak onder. */
  const $bar = () => { const b = document.querySelector('.topbar'); return b && getComputedStyle(b).display === 'contents' ? b.querySelector('.top-actions') : b || document.body; };   // op de telefoon zijn de knoppen zelf de bovenbalk
  function plek() {
    const bar = $bar(); const b = zrect(bar), logo = document.getElementById('premiumBtn'), zicht = (s) => [...document.querySelectorAll('.topbar ' + s)].filter((x) => x !== logo && !x.closest('.fd-up')).map(zrect).filter((x) => x.width && x.top < b.bottom && x.bottom > b.top), kn = zicht('.top-actions > *'), lg = logo && zrect(logo), smal = !!lg?.width && kn.every((x) => x.left >= lg.right - 2) && lg.left - b.left < 60;
    const a = smal ? b.left + 5 : Math.max(b.left, ...zicht('.tab').map((x) => x.right)) + 12, z = smal ? Math.min(b.right - 5, ...kn.map((x) => x.left - 9)) : Math.min(b.right, ...kn.map((x) => x.left), lg?.width ? lg.left : 1e9) - 12, past = z - a >= 130, w = past ? Math.min(smal ? 420 : 400, z - a) : Math.min(340, b.width - 16);
    const ouder = past ? bar : document.body; if (el.parentElement !== ouder) ouder.append(el);   // eronder: los van de balk, anders valt hij achter de pagina
    el.classList.toggle('smal', past && w < 290); el.classList.toggle('mini', past && w < 175); el.classList.toggle('los', !past); document.documentElement.classList.toggle('fd-uplogo', smal && past); el.style.width = w + 'px'; el.style.left = (past ? (smal ? a : (a + z - w) / 2) - b.left - bar.clientLeft : b.right - w - 8) + 'px'; el.style.top = past ? '' : b.bottom + 8 + 'px';
  }
  function verf() {
    const j = l.find((x) => x.fase === 'mis') || l[0]; if (!j) { document.documentElement.classList.remove('fd-uplogo'); el?.remove(); el = null; clearInterval(tik); tik = 0; return; }
    if (!el) { foto = h('img', { alt: '' }); kop = h('b'); sub = h('small'); balk = h('i'); knopen = h('span', { class: 'fd-upk' }); el = h('div', { class: 'fd-up', role: 'status' }, foto, h('div', { class: 'fd-upt2' }, h('div', {}, kop, sub), h('div', { class: 'fd-upb' }, balk)), knopen); $bar().append(el); }
    plek();
    if (!tik) tik = setInterval(verf, 300); if (foto.getAttribute('src') !== j.src) foto.src = j.src; const p = j.fase === 'klaar' ? 1 : Math.min(.99, deel(j)), z = Math.round(p * 100), n = l.length - 1;
    const kort = el.classList.contains('smal'); kop.textContent = j.fase === 'mis' ? (kort ? _t('Mislukt') : _t('Uploaden is niet gelukt')) : j.fase === 'klaar' ? (kort ? _t('Geplaatst') : j.tekst) : _t('Uploaden'); sub.textContent = j.fase === 'mis' ? j.fout : j.fase === 'klaar' ? '' : z + '%' + (n ? ' · ' + _t('nog {0} daarna', n) : ''); balk.style.width = z + '%'; el.dataset.f = j.fase; el.title = el.classList.contains('mini') ? [kop.textContent, sub.textContent].filter(Boolean).join(' ') : '';
    if (el.j !== j || el.f !== j.fase) {
      el.j = j; el.f = j.fase; const k = (cls, t, f) => h('button', { class: cls, type: 'button', text: t, onclick: f }), x = (t, f) => h('button', { class: 'icon-btn', type: 'button', html: I.x, title: t, 'aria-label': t, onclick: f });
      knopen.replaceChildren(...(j.fase === 'klaar' ? [k('ghost sm', _t('Bekijken'), () => { eruit(j); j.bekijk(); }), x(_t('Sluiten'), () => eruit(j))] : j.fase === 'mis' ? [k('glow sm', _t('Opnieuw'), () => loop(j)), x(_t('Weggooien'), () => stop(j))] : [x(_t('Stoppen'), () => stop(j))]));
    }
  }
  function eruit(j) { const i = l.indexOf(j); if (i < 0) return; l.splice(i, 1); clearTimeout(j.t); for (const f of j.fs) if (f.src.startsWith('blob:')) URL.revokeObjectURL(f.src); verf(); }
  const af = (j) => { j.weg_ = true; for (const f of j.fs) { f.weg = true; f.stop?.(); } eruit(j); };
  async function stop(j) { if (!await zeker(_t('Deze post weggooien? Hij is nog niet geplaatst.'), _t('Weggooien')) || j.fase === 'klaar' || j.fase === 'plaats' || j.weg_) return; af(j); j.weg(); }
  async function loop(j) {
    j.fase = 'bezig'; j.fout = ''; for (const f of j.fs) if (f.err) f.opnieuw(); verf(); await Promise.all(j.fs.map((f) => f.klaar)); if (j.weg_) return;
    const m = j.fs.find((f) => f.err); try { if (m) throw new Error(m.err); j.fase = 'plaats'; verf(); j.tekst = await j.plaats(); j.fase = 'klaar'; j.t = setTimeout(() => eruit(j), 6000); } catch (e) { j.fase = 'mis'; j.fout = e?.message || ''; if (el?.classList.contains('smal') && j.fout && !j.weg_) toast?.(j.fout); } if (!j.weg_) verf();
  }
  // sluit je het tabblad terwijl er nog iets onderweg is, dan vraagt de browser het eerst (de computer-app kan dat niet netjes vragen)
  if (!window.infinitumDesktop?.isDesktop) addEventListener('beforeunload', (e) => { if (l.some((j) => j.fase !== 'klaar')) { e.preventDefault(); e.returnValue = ''; } });
  return { start: (o) => { const j = { ...o, src: o.fs[0].src }; l.push(j); loop(j); }, stop: () => { for (const j of [...l]) af(j); } };
}
