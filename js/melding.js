/* Meldingen terwijl je in de app bent.
   kaart(o)  een melding van iemand anders: rechtsboven (telefoon: onder de bovenbalk, dus nooit over de terugknop). Je kunt er meteen op antwoorden,
             hij is weg te klikken of te vegen, en hij blijft staan zolang je er met je muis op bent of zit te typen.
             o = { sleutel, kop, plek, tekst, uid, naam, icoon, open(), openT, antwoord(tekst), na(), knoppen: [{ t, run, hoofd }] }
   toast(t)  korte info van de app zelf ("Opgeslagen."): een klein balkje onderaan, boven het typvak. Met ga() erbij kun je erop tikken. */
import { _t, _nl } from './i18n.js?v=1.0.107';
const MAX = 3, PC = 12000, TEL = 8000, OUD = 120000;
export function createMeldingen(X) {
  const { h, I } = X, L = [], tel = () => matchMedia('(max-width: 800px)').matches, laag = h('div', { class: 'mld-kaarten', role: 'region', 'aria-label': _t('Meldingen'), 'aria-live': 'polite' }); let klok = 0, laatst = 0;
  laag.popover = 'manual'; for (const w of ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown', 'keyup', 'keypress', 'paste']) laag.addEventListener(w, (e) => e.stopPropagation(), { passive: true });

  /* ---------- plek op het scherm ---------- */
  const gast = () => { const d = [...document.querySelectorAll('dialog:modal')]; return d[d.length - 1] || document.fullscreenElement || document.body; };   // alles buiten een open venster is niet aan te klikken, dus dan gaan de kaarten erin
  const zicht = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? r : null; };
  function plaats() {
    const g = gast(), typt = laag.contains(document.activeElement) ? document.activeElement : null; let nieuw = false;
    if (laag.parentNode !== g) { g.append(laag); nieuw = true; } if (!laag.matches(':popover-open')) { try { laag.showPopover(); } catch { /* zonder popover: gewoon vast op het scherm */ } nieuw = true; } if (nieuw && typt) typt.focus({ preventScroll: true });
    let top = tel() ? 56 : 12; for (const e of document.querySelectorAll('.topbar, .top-actions, .chat-head' + (tel() ? ', #main > .pane > .set-head' : ''))) { const r = zicht(e); if (r && r.top < 130 && r.bottom < 220) top = Math.max(top, r.bottom); }
    if (g !== document.body) {   // in een venster of volledig scherm: niet over de sluitknoppen bovenaan
      if (!tel()) top = 12; const x0 = tel() ? 0 : innerWidth - 400;
      for (const e of g.querySelectorAll(`[aria-label="${CSS.escape(_t('Sluiten'))}"], .fd-x`)) { const r = laag.contains(e) ? null : zicht(e); if (r && r.top < 110 && r.bottom < 200 && r.right > x0) top = Math.max(top, r.bottom); }
    } laag.style.setProperty('--mld-top', Math.round(top + 8) + 'px');
  }

  /* ---------- een kaart ---------- */
  function weg(k, snel) { const i = L.indexOf(k); if (i < 0) return; L.splice(i, 1); k.el.inert = true; if (snel) k.el.remove(); else { k.el.classList.add('weg'); setTimeout(() => k.el.remove(), 200); } if (!L.length) { clearInterval(klok); klok = 0; setTimeout(() => { if (!L.length) { try { laag.hidePopover(); } catch { /* was al dicht */ } laag.remove(); } }, 220); } }
  const druk = (k) => !!k.veld && (k.veld === document.activeElement || !!k.veld.value.trim() || k.bezig);
  function tik() {
    const nu = Date.now(), d = Math.min(1000, nu - laatst); laatst = nu;
    for (const k of [...L]) { if (nu - k.bij > OUD && !druk(k)) weg(k, true); else klein(k); } if (!L.length) return; plaats();   // na slapen of een ander tabblad: geen kaarten van toen meer
    if (document.hidden || (matchMedia('(hover: hover)').matches && laag.querySelector('.mld-kaart:hover'))) return;
    for (const k of [...L]) { if (druk(k)) { k.over = k.duur; k.lijn.style.scale = '1 1'; continue; } k.over -= d; k.lijn.style.scale = Math.max(0, k.over / k.duur).toFixed(3) + ' 1'; if (k.over <= 0) weg(k); }
  }
  function kaart(o) {
    const oud = o.sleutel && L.find((k) => k.o.sleutel === o.sleutel); if (oud) { oud.n++; oud.regels = [...oud.regels, { t: o.tekst, wie: o.naam || '' }].slice(-2); Object.assign(oud.o, { ...o, na: o.na || oud.o.na }); oud.bij = Date.now(); oud.over = oud.duur; verf(oud); plaats(); return oud; }
    const k = { o: { ...o }, n: 1, regels: [{ t: o.tekst, wie: o.naam || '' }], duur: tel() ? TEL : PC, at: Date.now(), bij: Date.now() }; k.over = k.duur; maak(k); L.unshift(k); laag.prepend(k.el);
    // te veel tegelijk: de oudste gaat weg, maar nooit een kaart waarin je zit te typen
    for (const x of [...L].reverse()) if (L.length > (tel() ? 1 : MAX) && x !== k && !druk(x)) weg(x, true);
    plaats(); if (!klok) { laatst = Date.now(); klok = setInterval(tik, 200); } return k;
  }
  const foto = (o) => (o.uid ? X.avatar(o.uid, o.naam || '', 42) : h('span', { class: 'mld-ic', html: o.icoon || I.bell }));
  function maak(k) {
    k.van = k.o.uid;
    k.lijn = h('i', { class: 'mld-lijn', 'aria-hidden': 'true' }); k.kop = h('b'); k.klein = h('small'); k.tekst = h('p'); k.onder = h('div', { class: 'mld-onder' });
    const { o } = k, doe = (f) => { weg(k); f?.(); };
    k.el = h('div', { class: 'mld-kaart' }, h('div', { class: 'mld-boven' }, k.av = foto(o), h('div', { class: 'mld-wat' }, h('div', {}, k.kop, k.klein), k.tekst), h('button', { class: 'icon-btn mld-x', type: 'button', html: I.x, 'aria-label': _t('Melding sluiten'), onclick: () => weg(k) })), k.onder, k.lijn);
    k.el.querySelector('.mld-boven').addEventListener('click', (e) => { if (e.target.closest('button') || k.veeg || Date.now() - k.at < 400) return; doe(k.o.open); });   // net binnen: dan tikte je waarschijnlijk op iets wat eronder zat
    knoppen(k, doe); veeg(k); verf(k);
  }
  const wanneer = (k) => { const nu = X.nu ? X.nu() : Date.now(), t = k.o.t || nu - (Date.now() - k.bij); return nu - t < 60000 ? _t('nu') : X.tijd(t); };   // 'nu' alleen als het echt net was
  function klein(k) { const w = wanneer(k), t = [k.o.plek, k.n > 1 ? _t('{0} berichten', k.n) : '', k.n > 1 && w === _t('nu') ? '' : w].filter(Boolean).join(' · '); if (k.klein.textContent !== t) k.klein.textContent = t; }
  function verf(k) {   // berichten van verschillende mensen in één kaart: de naam staat voor elk bericht, en de foto is van de laatste
    const { o } = k, r = k.regels.filter((x) => x.t), meer = new Set(r.map((x) => x.wie)).size > 1; if (k.van !== o.uid) { k.van = o.uid; const n = foto(o); k.av.replaceWith(n); k.av = n; }
    k.kop.textContent = meer && o.groep ? o.groep : o.kop; klein(k); k.tekst.replaceChildren(...r.map((x) => h('span', {}, meer && x.wie ? h('strong', { text: x.wie + ': ' }) : null, x.t))); k.tekst.hidden = !r.length;
  }
  function knoppen(k, doe) {
    const { o } = k, kn = (t, run, hoofd) => h('button', { class: (hoofd ? 'glow' : 'ghost') + ' sm', type: 'button', text: t, onclick: run });
    k.veld = null; k.onder.replaceChildren(...(o.knoppen || []).map((b) => kn(b.t, () => doe(b.run), b.hoofd)), ...(o.antwoord ? [kn(_t('Reageren'), () => typen(k, doe), true)] : []), ...(o.open ? [kn(o.openT || _t('Openen'), () => doe(k.o.open))] : [])); k.onder.hidden = !k.onder.childNodes.length;
  }
  function typen(k, doe) {
    const { antwoord, naam, kop } = k.o;   // je antwoord blijft bij het bericht waar je op reageerde, ook als er intussen iemand anders iets stuurt
    const t = k.veld = h('textarea', { class: 'inp', rows: 1, maxlength: 2000, enterkeyhint: 'send', placeholder: _t('Bericht aan {0}', k.o.naam || k.o.kop), 'aria-label': _t('Je antwoord') }), go = h('button', { class: 'glow mld-go', type: 'button', html: I.send, 'aria-label': _t('Versturen') });
    const stuur = async () => { const s = t.value.trim(); if (!s || k.bezig) return; k.bezig = true; t.readOnly = go.disabled = true; try { await antwoord(s); k.bezig = false; weg(k); toast(_t('Verstuurd naar {0}.', naam || kop)); } catch (e) { k.bezig = false; t.readOnly = go.disabled = false; toast(X.fout(e)); t.focus(); } };
    t.addEventListener('input', () => { t.style.height = 'auto'; t.style.height = Math.min(110, t.scrollHeight + 2) + 'px'; }); go.onclick = stuur; go.onpointerdown = (e) => e.preventDefault();   // het toetsenbord blijft open als je op versturen tikt
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); stuur(); } else if (e.key === 'Escape') { e.preventDefault(); t.value = ''; knoppen(k, doe); } });
    k.onder.replaceChildren(t, go); t.focus({ preventScroll: true });
  }
  function veeg(k) {   // wegvegen: opzij of omhoog
    let x = 0, y = 0, id = null; const el = k.el, los = () => { id = null; el.style.translate = ''; el.style.opacity = ''; el.classList.remove('sleep'); setTimeout(() => { k.veeg = false; }, 50); };
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || e.target.closest('textarea, button')) return; id = e.pointerId; x = e.clientX; y = e.clientY; });
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const dx = e.clientX - x, dy = Math.min(0, e.clientY - y); if (!k.veeg && Math.hypot(dx, dy) < 8) return; if (!k.veeg) { k.veeg = true; el.classList.add('sleep'); try { el.setPointerCapture(id); } catch { /* al los */ } } const op = Math.abs(dy) > Math.abs(dx); el.style.translate = op ? `0 ${dy}px` : dx + 'px 0'; el.style.opacity = Math.max(.2, 1 - Math.hypot(op ? dy : dx, 0) / 260); });
    el.addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; const dx = Math.abs(e.clientX - x), dy = y - e.clientY; if (k.veeg && (dx > 70 || dy > 36)) { id = null; weg(k); } else los(); }); el.addEventListener('pointercancel', los);
  }

  /* ---------- het balkje onderaan ---------- */
  const goed = /(opgeslagen|verstuurd|gekopieerd|toegevoegd|verwijderd|gewist|aangepast|bijgewerkt|gemaakt|geplaatst|bewaard|verstuurd naar .{1,40}|doorgestuurd naar .{1,40})[.!]?$/i, fout = /\b(niet|mislukt\w*|geen|fout|kon|kan)\b/i;
  function onderkant() {   // boven het typvak, of op je telefoon boven de knoppenbalk
    const hoog = innerHeight, vv = window.visualViewport, dicht = vv ? Math.max(0, hoog - vv.height - vv.offsetTop) : 0; let b = Math.max(18, dicht > 80 ? dicht + 12 : 0);
    for (const e of document.querySelectorAll('#main .composer, .topbar .tabs')) { const r = zicht(e); if (r && r.top > hoog / 2 && r.bottom > hoog - Math.max(130, dicht + 130)) b = Math.max(b, hoog - r.top + 10); } return Math.round(Math.min(b, hoog * .7));
  }
  function toast(text, ga) {
    text = String(text ?? ''); const fe = document.fullscreenElement || document.querySelector('.pfs'), tb = document.getElementById('toasts'), nl = _nl(text), plek = fe || tb; if (!plek) return;
    for (const x of plek.querySelectorAll('.toast')) if (x._t === text) x.remove();   // dezelfde tekst nog een keer: niet stapelen
    const t = h(ga ? 'button' : 'div', { class: 'toast' + (ga ? ' ga' : ''), ...(ga ? { type: 'button' } : {}) }, goed.test(nl) && !fout.test(nl) ? h('i', { html: I.check, 'aria-hidden': 'true' }) : null, h('span', { text }), ga ? h('em', { text: _t('Bekijken') }) : null); t._t = text; t.onclick = () => { t.remove(); ga?.(); };
    if (fe) { t.classList.add('in-fs'); fe.append(t); } else { tb.style.setProperty('--tb', onderkant() + 'px'); tb.append(t); const l = tb.querySelectorAll('.toast'); if (l.length > 3) l[0].remove(); X.boven(tb); }
    setTimeout(() => t.remove(), Math.min(10000, (ga ? 7000 : 3600) + text.length * 35));
  }
  return { kaart, toast, wegBij: (s) => { for (const k of [...L]) if (k.o.sleutel === s && !druk(k)) weg(k); }, leeg: () => { for (const k of [...L]) weg(k, true); }, open: () => L.length };
}
