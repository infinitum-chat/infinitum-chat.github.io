/* Taal kiezen: de lijst met vlaggetjes (Instellingen > Weergave en het inlogscherm), de tijdnotatie, het kaartje "Use Infinitum in English?",
   talen op je profiel en een vertaalfout melden. De keuze staat op het apparaat (js/i18n.js) en in je account via POST /api/lang (pb318).
   Kent de server die route nog niet, dan geldt de keuze alleen op dit apparaat en zijn 'talen op je profiel' en 'fout melden' er niet. */
import { _t, _x, lang, clock, setLang, setClock, langChosen, LANGS } from './i18n.js?v=1.0.0';

const F = (b) => `<svg class="vlag" viewBox="0 0 24 16" aria-hidden="true"><g clip-path="url(#vlagHoek)">${b}</g></svg>`;
const baan = (...c) => F(c.map((k, i) => `<path fill="${k}" d="M0 ${(i * 16 / c.length).toFixed(2)}h24v${(16 / c.length + .1).toFixed(2)}H0z"/>`).join('')), zuil = (...c) => F(c.map((k, i) => `<path fill="${k}" d="M${i * 24 / c.length} 0h${24 / c.length + .1}v16H${i * 24 / c.length}z"/>`).join(''));
const kruis = (a, b, c) => F(`<path fill="${a}" d="M0 0h24v16H0z"/><path fill="${b}" d="M6 0h4v16H6zM0 6h24v4H0z"/>${c ? `<path fill="${c}" d="M7 0h2v16H7zM0 7h24v2H0z"/>` : ''}`);
const VS = F('<path fill="#fff" d="M0 0h24v16H0z"/>' + [0, 1, 2, 3, 4, 5, 6].map(i => `<path fill="#b8283b" d="M0 ${(i * 2.46).toFixed(2)}h24v1.23H0z"/>`).join('') + '<path fill="#2f3b73" d="M0 0h10.6v8.6H0z"/>' + [[1.6, 1.5], [4.1, 1.5], [6.6, 1.5], [9.1, 1.5], [2.9, 2.9], [5.4, 2.9], [7.9, 2.9], [1.6, 4.3], [4.1, 4.3], [6.6, 4.3], [9.1, 4.3], [2.9, 5.7], [5.4, 5.7], [7.9, 5.7], [1.6, 7.1], [4.1, 7.1], [6.6, 7.1], [9.1, 7.1]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".5" fill="#fff"/>`).join(''));
const FLAG = { nl: baan('#c8313e', '#fff', '#2b4b9b'), en: VS };
// talen die je op je profiel kunt zetten: [code, naam in de taal zelf, vlag]
export const SPOKEN = [
  ['nl', 'Nederlands', FLAG.nl], ['en', 'English', VS], ['de', 'Deutsch', baan('#222', '#d3312d', '#f3c53a')], ['fr', 'Français', zuil('#2b4b9b', '#fff', '#d3353f')],
  ['es', 'Español', F('<path fill="#c23436" d="M0 0h24v16H0z"/><path fill="#f3c53a" d="M0 4h24v8H0z"/>')], ['it', 'Italiano', zuil('#2f8f56', '#fff', '#c9343c')],
  ['pt', 'Português', F('<path fill="#2c7a4b" d="M0 0h9.6v16H0z"/><path fill="#cf3339" d="M9.6 0H24v16H9.6z"/><circle cx="9.6" cy="8" r="3" fill="#f3c53a"/><circle cx="9.6" cy="8" r="1.5" fill="#fff"/>')], ['pl', 'Polski', baan('#fff', '#d2344c')],
  ['tr', 'Türkçe', F('<path fill="#d3303a" d="M0 0h24v16H0z"/><circle cx="9" cy="8" r="4" fill="#fff"/><circle cx="10.1" cy="8" r="3.2" fill="#d3303a"/><path fill="#fff" d="m15.8 5.9.6 1.5 1.6.1-1.3 1 .5 1.6-1.4-.9-1.4.9.5-1.6-1.3-1 1.6-.1z"/>')],
  ['ar', 'العربية', F('<path fill="#2b7d4f" d="M0 0h24v16H0z"/><path fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" d="M6 6.5c1.5 1.5 3 1.5 4 0 1 1.5 3 1.5 4 0 1 1.5 2.5 1.5 4 0M6 11h12"/>')],
  ['uk', 'Українська', baan('#3a75c4', '#f5d142')], ['ru', 'Русский', baan('#fff', '#2f55a4', '#cf3a35')], ['ro', 'Română', zuil('#2a4a92', '#f3cf3f', '#c9303d')], ['sv', 'Svenska', kruis('#2a68a5', '#f4cc3c', '#f4cc3c')],
  ['da', 'Dansk', kruis('#c9334a', '#fff', '#fff')], ['no', 'Norsk', kruis('#c23a45', '#fff', '#2b4378')], ['fi', 'Suomi', kruis('#fff', '#2c4d8e', '#2c4d8e')], ['el', 'Ελληνικά', F([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<path fill="${i % 2 ? '#fff' : '#2f6db5'}" d="M0 ${(i * 1.78).toFixed(2)}h24v1.86H0z"/>`).join('') + '<path fill="#2f6db5" d="M0 0h8.9v8.9H0z"/><path fill="#fff" d="M3.6 0h1.78v8.9H3.6zM0 3.6h8.9v1.78H0z"/>')],
  ['id', 'Bahasa Indonesia', baan('#d4363e', '#fff')], ['zh', '中文', F('<path fill="#d5352f" d="M0 0h24v16H0z"/><path fill="#f6d244" d="m5 2.5.9 2.1 2.3.2-1.7 1.5.5 2.2-2-1.2-2 1.2.5-2.2-1.7-1.5 2.3-.2z"/>')],
  ['ja', '日本語', F('<path fill="#fff" d="M0 0h24v16H0z"/><circle cx="12" cy="8" r="4.5" fill="#c5304a"/>')], ['hi', 'हिन्दी', F('<path fill="#f29b43" d="M0 0h24v5.4H0z"/><path fill="#fff" d="M0 5.3h24v5.4H0z"/><path fill="#2f8a4b" d="M0 10.6h24V16H0z"/><circle cx="12" cy="8" r="1.9" fill="none" stroke="#2b3f8a" stroke-width=".7"/>')],
];
const MAXS = 5, NEW_KEY = 'infinitum-lang-new', ASK_KEY = 'infinitum-lang-ask';
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* privé */ } };

export function createLangUI(X) {
  const { h, S, toast } = X, ST = { srv: null, spoken: [], show: false }, OF = new Map();
  if (!document.getElementById('vlagHoek')) document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><clipPath id="vlagHoek"><rect width="24" height="16" rx="3"/></clipPath></defs></svg>');
  const api = (action, more) => X.pbCall('/api/lang', { action, ...more });
  // naar je account; zonder account (inlogscherm) onthouden we dat dit apparaat voorgaat bij het inloggen
  const save = () => { put(NEW_KEY, '1'); if (S.me) api('set', { lang: lang(), clock: clock() }).then(() => { put(NEW_KEY, null); ST.srv = true; }).catch(() => {}); };
  async function choose(l) { put(ASK_KEY, '1'); try { await setLang(l, X.storm || X.swap); } catch { toast(_t('De taal laden lukte niet. Controleer je internet en probeer het opnieuw.')); return; } save(); }
  async function chooseClock(c) { await setClock(c, X.swap); save(); }

  /* de lijst: een knop met de taal van nu; klik en de talen klappen open (toetsenbord: pijltjes, Enter, Esc) */
  const flag = (code) => FLAG[code] || SPOKEN.find(x => x[0] === code)?.[2] || '';
  const CHEV = '<svg class="tl-pijl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>', VINK = '<svg class="tl-vink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  function list(cls = '') {
    const box = h('div', { class: 'taal ' + cls }), btn = h('button', { type: 'button', class: 'tl-knop', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' }), pop = h('div', { class: 'tl-lijst', role: 'listbox', hidden: true });
    const paint = () => {
      const now = LANGS.find(x => x[0] === lang()); btn.setAttribute('aria-label', 'Taal / Language: ' + now[1]);
      btn.innerHTML = flag(now[0]) + `<span>${now[1]}</span>` + (now[0] === 'en' ? `<small class="tl-beta">${lang() === 'en' ? 'beta' : 'bèta'}</small>` : '') + CHEV;
      pop.replaceChildren(...LANGS.map(([c, n]) => h('button', { type: 'button', role: 'option', class: 'tl-optie' + (c === lang() ? ' on' : ''), 'aria-selected': String(c === lang()), lang: c, 'data-l': c, html: flag(c) + `<span>${n}</span>` + (c === 'en' ? `<small class="tl-beta">${lang() === 'en' ? 'beta' : 'bèta'}</small>` : '') + VINK, onclick: () => { shut(true); if (c !== lang()) choose(c); } })));
    };
    const out = (e) => { if (!box.contains(e.target)) shut(); };
    const shut = (focus) => { if (pop.hidden) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', out, true); if (focus) btn.focus(); };
    const open = () => { paint(); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', out, true); const r = btn.getBoundingClientRect(); box.classList.toggle('op', innerHeight - r.bottom < 120 && r.top > 120); pop.querySelector('.on')?.focus(); };
    btn.addEventListener('click', () => (pop.hidden ? open() : shut()));
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); e.stopPropagation(); shut(true); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); if (pop.hidden) { open(); return; }
      const all = [...pop.children], i = all.indexOf(document.activeElement); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
    });
    addEventListener('inf-lang', function f() { if (box.isConnected) paint(); else if (box.dataset.was) removeEventListener('inf-lang', f); }); requestAnimationFrame(() => { if (box.isConnected) box.dataset.was = '1'; });
    paint(); box.append(btn, pop); return box;
  }

  /* Instellingen > Weergave */
  function settingsBox() {
    const seg = h('div', { class: 'opts' }, [['24', '14:30', _t('24 uur')], ['12', '2:30 PM', 'AM/PM']].map(([c, ex, t]) => h('button', { type: 'button', class: 'opt tl-tijd' + (clock() === c ? ' active' : ''), 'aria-pressed': String(clock() === c), onclick: () => chooseClock(c) }, h('b', { text: ex }), h('small', { text: t }))));
    return h('div', { class: 'taal-set' },
      h('p', { class: 'set-lbl', text: _t('Taal') }), list(),
      h('p', { class: 'hint', text: lang() === 'en' ? _t('Engels is nog bèta: hier en daar kun je nog Nederlands tegenkomen. Berichten en namen van anderen worden nooit vertaald.') : _t('Berichten en namen van anderen worden nooit vertaald.') }),
      lang() === 'en' && ST.srv ? h('button', { class: 'ghost sm', type: 'button', text: _t('Fout in vertaling melden'), onclick: report }) : null,
      ST.srv && X.isAdmin?.() ? h('button', { class: 'ghost sm', type: 'button', text: _t('Gemelde vertaalfouten'), onclick: reports }) : null,
      h('p', { class: 'set-lbl', text: _t('Tijd') }), seg);
  }
  /* beheerders: wat er gemeld is, en afvinken */
  async function reports() {
    const box = h('div', { class: 'tl-meld', 'data-user-text': '' }, h('p', { class: 'hint', text: _t('Laden…') })), leeg = () => h('p', { class: 'hint', text: _t('Er is niets gemeld.') });
    X.openDialog(h('h3', { text: _t('Gemelde vertaalfouten') }), box, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: X.closeDialog })));
    try {
      const l = (await api('reports')).items || [];
      box.replaceChildren(...(l.length ? l.map(r => { const el = h('div', { class: 'tl-rij' }, h('div', {}, h('b', { text: r.text }), r.better ? h('span', { text: '→ ' + r.better }) : null, h('small', { text: [r.name, r.where, new Date(r.at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ') })),
        h('button', { class: 'ghost sm', type: 'button', text: _t('Klaar'), onclick: async (e) => { e.currentTarget.disabled = true; try { await api('done', { id: r.id }); el.remove(); if (!box.children.length) box.append(leeg()); } catch (err) { toast(_x(err?.message) || _t('Dat lukte niet.')); } } })); return el; }) : [leeg()]));
    } catch (e) { box.replaceChildren(h('p', { class: 'err', text: _x(e?.message) || _t('Dat lukte niet.') })); }
  }
  function report() {
    const a = h('input', { class: 'inp', maxlength: 200, placeholder: _t('Bijv. de tekst op een knop') }), b = h('input', { class: 'inp', maxlength: 200, placeholder: _t('Mag leeg') }), err = h('p', { class: 'err' });
    const go = h('button', { class: 'glow', type: 'button', text: _t('Versturen'), onclick: async () => {
      const t = a.value.trim(); if (t.length < 2) { err.textContent = _t('Vul de tekst in die niet klopt.'); return; } go.disabled = true;
      try { await api('report', { text: t, better: b.value.trim(), where: (S.tab || '').slice(0, 30) }); X.closeDialog(); toast(_t('Bedankt! We kijken ernaar.')); } catch (e) { err.textContent = _x(e?.message) || _t('Dat lukte niet.'); go.disabled = false; }
    } });
    X.openDialog(h('h3', { text: _t('Fout in vertaling melden') }), h('p', { class: 'sub', text: _t('Zie je een rare of verkeerde Engelse tekst, of nog iets in het Nederlands? Laat het weten.') }),
      h('label', { class: 'field' }, h('span', { text: _t('Welke tekst klopt niet?') }), a), h('label', { class: 'field' }, h('span', { text: _t('Wat zou er moeten staan?') }), b), err,
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: X.closeDialog }), go));
  }

  /* talen op je profiel (alleen als je dat zelf aanzet) */
  function spokenBox() {
    if (!ST.srv) return null;
    const cb = h('input', { type: 'checkbox' }), chips = h('div', { class: 'chips tl-kies' }); cb.checked = ST.show;
    const push = () => { const was = { spoken: [...ST.spoken], show: ST.show }; OF.delete(S.me.uid); return api('set', { spoken: ST.spoken, show: ST.show }).catch(e => { Object.assign(ST, was); toast(_x(e?.message) || _t('Dat lukte niet.')); }); };
    const paint = () => {
      chips.hidden = !ST.show;
      chips.replaceChildren(...SPOKEN.map(([c, n, f]) => { const on = ST.spoken.includes(c); return h('button', { type: 'button', class: 'tl-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), lang: c, html: f + `<span>${n}</span>`, onclick: () => {
        if (!on && ST.spoken.length >= MAXS) { toast(_t('Je kunt hooguit {0} talen kiezen.', MAXS)); return; }
        ST.spoken = on ? ST.spoken.filter(x => x !== c) : [...ST.spoken, c]; paint(); push();
      } }); }));
    };
    cb.addEventListener('change', () => { ST.show = cb.checked; if (ST.show && !ST.spoken.length) ST.spoken = [lang()]; paint(); push(); }); paint();
    return h('div', {}, h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Talen op je profiel') }), h('small', { text: _t('Laat op je profiel zien welke talen je spreekt.') })), cb, h('i')), chips);
  }
  function profileBlock(uid) {
    const el = h('div', { class: 'pf-talen', hidden: true });
    if (!ST.srv || !uid) return el;
    const show = (l) => { if (!l.length) return; el.hidden = false; el.setAttribute('role', 'img'); const n = l.map(c => SPOKEN.find(x => x[0] === c)).filter(Boolean); el.setAttribute('aria-label', _t('Spreekt: {0}', n.map(x => x[1]).join(', '))); el.replaceChildren(...n.map(x => h('span', { class: 'pf-taal', html: x[2] + `<span>${x[1]}</span>` }))); };
    const c = OF.get(uid); if (c && Date.now() - c.at < 3e5) { show(c.l); return el; }
    api('of', { uid }).then(r => { const l = Array.isArray(r?.spoken) ? r.spoken : []; OF.set(uid, { at: Date.now(), l }); show(l); }).catch(() => {});
    return el;
  }

  /* één keer vragen als het apparaat niet op Nederlands staat. De app zelf blijft Nederlands tot je kiest */
  function ask() {
    if (get(ASK_KEY) || langChosen() || document.querySelector('.taal-vraag')) return;
    const l = (navigator.languages?.length ? navigator.languages : [navigator.language || 'nl'])[0].toLowerCase(); if (l.startsWith('nl') || l.startsWith('fy')) return;
    const done = () => { put(ASK_KEY, '1'); card.classList.add('weg'); setTimeout(() => card.remove(), 260); };
    const card = h('div', { class: 'taal-vraag panel', role: 'dialog', 'aria-label': 'Language', lang: 'en' }, h('span', { class: 'tv-vlag', html: VS }),
      h('div', { class: 'tv-t' }, h('b', { text: 'Use Infinitum in English?' }), h('small', { text: 'You can change this later in settings.' })),
      h('div', { class: 'tv-k' }, h('button', { class: 'ghost sm', type: 'button', text: 'No, keep Dutch', onclick: () => { done(); setLang('nl'); save(); } }), h('button', { class: 'glow sm', type: 'button', text: 'Yes, English', onclick: () => { done(); choose('en'); } })));
    document.body.append(card);
  }

  /* na het inloggen: de keuze uit je account ophalen (of die van dit apparaat bewaren, als je net op het inlogscherm koos) */
  async function start() {
    const me = S.me?.uid; if (!me) return; let r = null;
    try { r = await api('get'); } catch { ST.srv = false; ask(); return; }
    if (S.me?.uid !== me) return;
    ST.srv = true; ST.spoken = Array.isArray(r.spoken) ? r.spoken : []; ST.show = !!r.show;
    if (get(NEW_KEY) || (!r.lang && langChosen())) save();
    else { if (r.lang) { put(ASK_KEY, '1'); try { await setLang(r.lang, X.swap); } catch { /* later */ } } if (r.clock) await setClock(r.clock, X.swap); }
    if (!r.lang) ask();
    X.ready?.();
  }
  function authButton() { const c = document.querySelector('#auth .auth-card'); if (c && !c.querySelector('.taal')) c.prepend(list('klein')); }
  function stop() { ST.srv = null; ST.spoken = []; ST.show = false; OF.clear(); }
  return { list, settingsBox, spokenBox, profileBlock, start, stop, ask, authButton };
}
