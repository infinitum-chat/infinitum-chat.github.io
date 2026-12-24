import { _t, _x } from './i18n.js?v=1.0.30';
import { zp } from './zoom.js?v=1.2.19';
/* Verhalen en de Streakr-score (pb347, server: lib/verhaal347.js, POST /api/stories).
   - Een verhaal is een foto (met bijschrift) of een tekst op een kleur, met of zonder muziek. Je vrienden kunnen het 24 uur zien. Plaatsen kan vanaf Infinitum+.
   - Een ring om een profielfoto = er is een verhaal: gekleurd als je het nog niet zag, grijs als je het al bekeek. De ring ligt om de Sparks-rand heen.
     Klik op een foto met een gekleurde ring = het verhaal, anders het profiel. Op het profiel zelf opent de foto met een ring altijd het verhaal.
   - Staat voorlopig alleen op de testsite aan (AAN wordt daar door de kopie van test/ op true gezet). Op de gewone site gebeurt er niets, op één ding na:
     een antwoord op een verhaal staat in een DM, en dat moet je overal kunnen lezen (quote). */
const AAN = false;

const svg = (p, f) => `<svg viewBox="0 0 24 24" fill="${f || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), plus: svg('<path d="M12 5.500v13M5.5 12h13"/>'), left: svg('<path d="M15 5l-7 7 7 7"/>'), right: svg('<path d="M9 5l7 7-7 7"/>'),
  send: svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'), bin: svg('<path d="M4 7h16M9 7V4.500h6V7M6.5 7l1 13h9l1-13M10 11v5.500M14 11v5.5"/>'), flag: svg('<path d="M5 21V4M5 4.500c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), off: svg('<path d="M3 3l18 18M10.6 5.100A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.600C3.9 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/>'),
  music: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'), play: svg('<path d="M8 5.500v13l10.5-6.500z"/>', 'currentColor'), stop: svg('<path d="M8 5.500v13M16 5.500v13"/>'),
  snd: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a7.5 7.5 0 0 1 0 11"/>'), mute: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'), text: svg('<path d="M5 6.500V5h14v1.500M12 5v14M9.5 19h5"/>')
};
/* de volgorde ligt vast: de server bewaart alleen het nummer */
const BG = [['#14162b', '#fff'], ['linear-gradient(165deg,#28518f,#0f2146)', '#fff'], ['linear-gradient(165deg,#6a3a9c,#2b1147)', '#fff'], ['linear-gradient(165deg,#13776d,#07403c)', '#fff'], ['linear-gradient(165deg,#c4623a,#64260f)', '#fff'],
  ['linear-gradient(165deg,#a62a5c,#4a0a26)', '#fff'], ['#f4eee2', '#2a2420'], ['#cfe0d2', '#1d3226'], ['#f3c65c', '#33240a'], ['#34363c', '#fff']];
const FONT = ['700 1em/1.25 var(--font)', '600 1.02em/1.25 "Playfair Display",serif', '700 1.25em/1.08 "Caveat",cursive', '400 1.28em/1.06 "Bebas Neue",sans-serif'];
const EMOJI = ['❤️', '😂', '😮', '😢', '🔥', '👏'], MUTE = 'inf-vh-stil', KEY = 'Verhaal';   // KEY staat in replyTo.text van een antwoord op een verhaal: daaraan herkent de app het
const IMG_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export function createVerhaal(X) {
  const { h, $, S, PROF, toast } = X, on = AAN && X.pb;
  const ST = { by: new Map(), mine: [], can: false, max: 0, left: 0, score: null, hidden: new Set(), ok: false, seq: 0, sig: '', tick: 0, pics: new Map(), sc: new Map() };
  const api = (action, more) => X.pbCall('/api/stories', { action, ...more });
  const me = () => S.me?.uid, live = (l) => (l || []).filter((x) => x.exp > Date.now());
  const items = (uid) => live(uid === me() ? ST.mine : ST.by.get(uid));
  const nameOf = (uid) => { const f = X.accepted().find((x) => X.otherId(x) === uid); return uid === me() ? S.profile?.username || '' : PROF[uid]?.username || (f ? X.otherName(f) : _t('Onbekend')); };
  const nr = (n) => Number(n).toLocaleString('nl-NL');
  const state = (uid) => { const l = items(uid); return !l.length ? '' : uid === me() || l.some((x) => !x.seen) ? 'new' : 'seen'; };
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? _t('zojuist') : m < 60 ? _t('{0} min geleden', m) : _t('{0} uur geleden', Math.round(m / 60)); };
  const fout = (e) => _x(e?.message) || _t('Dat lukte niet.');

  /* ---------- ophalen ---------- */
  async function load() {
    if (!on || !me()) return; const seq = ++ST.seq; let j;
    try { j = await api('feed'); } catch { return; }   // oude server of even geen verbinding: laat staan wat er was
    if (seq !== ST.seq) return;
    const skew = Date.now() - (+j.now || Date.now()), fix = (l) => (l || []).map((x) => ({ ...x, at: x.at + skew, exp: x.exp + skew }));
    ST.mine = fix(j.mine); ST.by = new Map((j.people || []).map((p) => [p.uid, fix(p.items)])); ST.can = !!j.can; ST.max = +j.max || 0; ST.left = +j.left || 0; ST.hidden = new Set(j.hidden || []); ST.ok = true;
    if (j.score) { ST.score = j.score; ST.sc.set(me(), { at: Date.now(), v: j.score }); }
    X.loadProfiles([...ST.by.keys()]); changed();
  }
  function changed() {
    const sig = [...ST.by.keys(), me()].map((u) => u + state(u) + items(u).length).join();
    if (sig !== ST.sig) { ST.sig = sig; X.refreshAvatars(); document.querySelectorAll('.quote[data-vh]').forEach(duim); }
    rij();
  }
  function start() {
    if (!on) return; stop(); load();
    ST.tick = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 120000); document.addEventListener('visibilitychange', onVis);
  }
  let laatst = 0;
  function onVis() { if (document.visibilityState === 'visible' && Date.now() - laatst > 20000) { laatst = Date.now(); load(); } }
  function stop() {
    ST.seq++; clearInterval(ST.tick); document.removeEventListener('visibilitychange', onVis); document.querySelector('.vh-view')?.__end?.(); document.querySelectorAll('.vh-maak').forEach((e) => e.remove());
    Object.assign(ST, { by: new Map(), mine: [], can: false, max: 0, left: 0, score: null, hidden: new Set(), ok: false, sig: '' }); ST.pics.clear(); ST.sc.clear();
  }

  /* ---------- de ring ---------- */
  function ring(el, own) {   // own: ook om je eigen foto (alleen op het profiel en in de rij); elders is je eigen foto gewoon je profiel
    if (!on) return; if (own) el.dataset.vh = own; else own = el.dataset.vh;   // onthouden: de app tekent profielfoto's vaker opnieuw
    const uid = own || el.dataset.uid || '', s = uid && (own || uid !== me()) ? state(uid) : ''; let r = el.querySelector(':scope > .vh-ring');
    if (!s) { if (r) r.remove(); el.classList.remove('vh'); return; }
    el.classList.add('vh'); if (!r) { r = h('i', { class: 'vh-ring' }); el.append(r); } r.className = 'vh-ring ' + s;
  }
  // klik op een profielfoto: is er een nieuw verhaal, dan dat (true); anders doet de app wat hij altijd deed
  function klik(uid) { if (!on || uid === me() || state(uid) !== 'new') return false; open(uid); return true; }
  function profiel(din, uid) {   // het profielvenster: op de foto met een ring opent het verhaal, ook als je het al zag
    const av = on && din?.querySelector('.avatar.big'); if (!av || !state(uid)) return;
    ring(av, uid); av.setAttribute('role', 'button'); av.tabIndex = 0; av.setAttribute('aria-label', uid === me() ? _t('Je verhaal bekijken') : _t('Verhaal van {0} bekijken', nameOf(uid)));
    const go = () => { X.closeDialog(); open(uid, { back: () => X.openProfile(uid) }); };
    av.addEventListener('click', (e) => { e.stopPropagation(); go(); }); av.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  }
  function menu(uid, f) {   // in het ⋮-menu van een vriend: jouw verhalen voor diegene verbergen
    if (!on || !f || !ST.can) return null; const hid = ST.hidden.has(uid);
    return { icon: hid ? IC.eye : IC.off, label: hid ? _t('Mijn verhalen weer tonen') : _t('Mijn verhalen verbergen'), run: () => verberg(uid, !hid) };
  }
  async function verberg(uid, aan) {
    try { await api('hide', { uid, on: aan }); aan ? ST.hidden.add(uid) : ST.hidden.delete(uid); toast(aan ? _t('{0} ziet jouw verhalen niet meer. Diegene merkt daar niets van.', nameOf(uid)) : _t('{0} kan jouw verhalen weer zien.', nameOf(uid))); return true; }
    catch (e) { toast(fout(e)); return false; }
  }

  /* ---------- de rij bovenaan Streakr ---------- */
  function rij() {
    const box = $('#vhRij'); if (!box) return; box.hidden = !on || !ST.ok; box.parentElement.classList.toggle('met-vh', !box.hidden); if (box.hidden) return;
    const mijn = items(me()), lijst = [...ST.by.keys()].filter((u) => items(u).length).sort((a, b) => (state(a) === 'new' ? 0 : 1) - (state(b) === 'new' ? 0 : 1) || items(b).at(-1).at - items(a).at(-1).at);
    const key = JSON.stringify([mijn.length, lijst.map((u) => [u, state(u), nameOf(u)]), ST.can]); if (box.dataset.k === key && box.firstChild) return; box.dataset.k = key;
    const tile = (uid, label, go, aria) => { const a = X.avatar(uid, nameOf(uid), 60, true, true); ring(a, uid); return h('button', { class: 'vh-t', type: 'button', 'aria-label': aria, onclick: go }, a, h('span', { text: label })); };
    const eigen = h('div', { class: 'vh-ik' }, tile(me(), _t('Jouw verhaal'), () => (items(me()).length ? open(me()) : maak()), mijn.length ? _t('Je verhaal bekijken') : _t('Verhaal plaatsen')),
      h('button', { class: 'vh-plus', type: 'button', html: IC.plus, title: _t('Verhaal plaatsen'), 'aria-label': _t('Verhaal plaatsen'), onclick: maak }));
    box.replaceChildren(eigen, ...lijst.map((u) => tile(u, nameOf(u), () => open(u, { queue: lijst.filter((x) => state(x) === state(u)) }), _t('Verhaal van {0} bekijken', nameOf(u)))),
      ...(lijst.length ? [] : [h('p', { class: 'vh-leeg', text: _t('Verhalen van je vrienden komen hier te staan. Ze zijn 24 uur te zien.') })]));
    box.querySelectorAll('.vh-t > span').forEach((s, i) => { if (i) s.setAttribute('data-user-text', ''); });
  }

  /* ---------- de foto van een verhaal ---------- */
  async function pic(x, klein) {
    if (x.src !== 'data') { const u = X.safeMedia(x.img); return u && X.CLD_BASE && u.startsWith(X.CLD_BASE) ? X.CLD_BASE + (klein ? 'c_fill,w_120,h_160,q_auto,f_auto/' : 'c_limit,w_1280,q_auto:good,f_jpg/') + u.slice(X.CLD_BASE.length) : u || ''; }
    if (!ST.pics.has(x.id)) { const p = api('img', { id: x.id }).then((j) => (IMG_RE.test(j.img || '') ? j.img : '')).catch(() => ''); ST.pics.set(x.id, p); p.then((v) => { if (!v) ST.pics.delete(x.id); }); }
    return ST.pics.get(x.id);
  }
  const bg = (x) => BG[x.bg] || BG[0];
  function tekst(x) { const n = x.text.length, el = h('div', { class: 'vh-tx', 'data-user-text': '' }, h('p', { text: x.text })); stijl(el, x, n); return el; }
  function stijl(el, x, n) { const [b, c] = bg(x); el.style.background = b; el.style.color = c; el.style.setProperty('--fs', (n < 25 ? 11 : n < 60 ? 8.6 : n < 120 ? 6.8 : 5.4) + 'cqw'); el.dataset.f = String(x.font); el.style.setProperty('--ft', FONT[x.font] || FONT[0]); }
  const lijn = (m) => h('span', { class: 'vh-mz', 'data-user-text': '' }, h('span', { html: IC.music }), h('span', { text: m.a ? m.t + ' · ' + m.a : m.t }));

  /* ---------- bekijken ---------- */
  function open(uid, o = {}) {
    if (!on || document.querySelector('.vh-view, .stk-cam, .stk-view')) return;
    const queue = (o.queue || [uid]).filter((u) => items(u).length), stil = new Set(); let qi = queue.indexOf(uid), list = [], i = 0, x = null, t = 0, dur = 6000, vorig = 0, raf = 0, klaar = false, beurt = 0, ging = document.activeElement;
    if (qi < 0) { toast(_t('Dit verhaal is niet meer te bekijken.')); return; }
    const snd = new Audio(); snd.volume = .7; snd.preload = 'auto'; let mute = false; try { mute = localStorage.getItem(MUTE) === '1'; } catch { /* privémodus */ } snd.muted = mute;
    const ib = (ic, label, fn, cls = '') => h('button', { class: 'vh-b ' + cls, type: 'button', html: ic, title: label, 'aria-label': label, onclick: (e) => { e.stopPropagation(); fn(e); } });
    const bars = h('div', { class: 'vh-bars' }), who = h('button', { class: 'vh-who', type: 'button', onclick: (e) => { e.stopPropagation(); const u = queue[qi]; o.back = null; end(); X.openProfile(u); } }), blur = h('div', { class: 'vh-blur' }), body = h('div', { class: 'vh-body' }), onder = h('div', { class: 'vh-onder' });
    const muteB = ib(mute ? IC.mute : IC.snd, _t('Geluid'), () => { mute = !mute; snd.muted = mute; muteB.innerHTML = mute ? IC.mute : IC.snd; muteB.setAttribute('aria-pressed', String(!mute)); try { localStorage.setItem(MUTE, mute ? '1' : '0'); } catch { /* privémodus */ } });
    const flag = ib(IC.flag, _t('Melden'), () => { const u = queue[qi], s = x; o.back = null; end(); X.report(u, nameOf(u), s.kind === 'text' ? _t('Verhaal: {0}', s.text.slice(0, 150)) : _t('Verhaal: {0}', s.src === 'cld' ? s.img : _t('een foto'))); });
    const stage = h('div', { class: 'vh-stage' }, blur, body, h('div', { class: 'vh-top' }, bars, h('div', { class: 'vh-kop' }, who, muteB, flag, ib(IC.x, _t('Sluiten'), () => end()))), onder);
    const prevB = ib(IC.left, _t('Vorige'), () => stap(-1), 'vh-pijl l'), nextB = ib(IC.right, _t('Volgende'), () => stap(1), 'vh-pijl r');
    const root = h('div', { class: 'vh-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': _t('Verhaal'), tabindex: '-1' }, prevB, stage, nextB);
    const houd = (k, v) => { v ? stil.add(k) : stil.delete(k); root.classList.toggle('stil', stil.has('vast')); if (stil.size) snd.pause(); else if (x?.music && snd.src) snd.play().catch(() => {}); };

    function persoon(n, eind) {
      const u = queue[n]; list = items(u); if (!list.length) return false; qi = n; const nieuw = list.findIndex((s) => !s.seen);
      i = u === me() ? (o.id ? Math.max(0, list.findIndex((s) => s.id === o.id)) : 0) : o.id ? Math.max(0, list.findIndex((s) => s.id === o.id)) : eind ? list.length - 1 : Math.max(0, nieuw); o.id = '';
      who.replaceChildren(X.avatar(u, nameOf(u), 36, true, true), h('span', {}, h('b', { text: nameOf(u), 'data-user-text': '' }), h('small'))); who.setAttribute('aria-label', _t('Profiel van {0}', nameOf(u)));
      flag.hidden = u === me(); bars.replaceChildren(...list.map(() => h('i', {}, h('u')))); toon(); return true;
    }
    async function toon() {
      const b = ++beurt, s = x = list[i]; t = 0; stil.delete('laden'); stil.add('laden'); snd.pause(); snd.removeAttribute('src'); onder.querySelector('.vh-lijst')?.remove(); stil.delete('lijst');
      [...bars.children].forEach((e, k) => { e.firstChild.style.transform = `scaleX(${k < i ? 1 : 0})`; });
      who.querySelector('small').replaceChildren(ago(s.at), ...(s.music ? [lijn(s.music)] : [])); muteB.hidden = !s.music;
      dur = s.music ? 15000 : s.kind === 'text' ? Math.min(11000, 4500 + s.text.length * 38) : 6000; onderkant(s);
      if (s.kind === 'text') { body.replaceChildren(tekst(s)); blur.style.background = bg(s)[0]; }
      else {
        const u = await pic(s); if (b !== beurt) return; const img = h('img', { class: 'vh-img', alt: _t('Verhaal van {0}', nameOf(queue[qi])), draggable: 'false' });
        const goed = u && await new Promise((r) => { img.onload = () => r(true); img.onerror = () => r(false); img.src = u; setTimeout(() => r(img.naturalWidth > 0), 12000); }); if (b !== beurt) return;
        if (goed) { body.replaceChildren(img); blur.style.background = `center / cover no-repeat url("${u}")`; } else { body.replaceChildren(h('p', { class: 'vh-mis', text: _t('Deze foto kan niet worden geladen.') })); dur = 2500; }
      }
      if (s.music) { snd.src = s.music.pv; snd.currentTime = 0; }
      houd('laden', false); if (list[i + 1]?.kind === 'photo') pic(list[i + 1]).then((u) => { if (u) new Image().src = u; });
      if (queue[qi] !== me() && !s.seen) { s.seen = true; api('seen', { id: s.id }).catch(() => {}); }
      prevB.disabled = !qi && !i;
    }
    function stap(d) {
      if (d > 0) { if (i < list.length - 1) { i++; toon(); } else if (!(qi < queue.length - 1 && persoon(qi + 1))) end(); }
      else if (i > 0) { i--; toon(); } else if (!(qi > 0 && persoon(qi - 1, true))) toon();
    }
    function onderkant(s) {
      const u = queue[qi];
      if (u === me()) {
        const wie = h('button', { class: 'vh-gezien', type: 'button', onclick: (e) => { e.stopPropagation(); gezien(s); } }, h('span', { html: IC.eye }), h('span', { text: s.n === 1 ? _t('1 keer gezien') : s.n ? _t('{0} keer gezien', s.n) : _t('Nog niet gezien') }));
        const weg = ib(IC.bin, _t('Verhaal wissen'), async () => {
          if (!weg.classList.contains('ask')) { weg.classList.add('ask'); weg.append(h('span', { text: _t('Zeker weten?') })); houd('weg', true); setTimeout(() => { if (weg.isConnected && weg.classList.contains('ask')) { weg.classList.remove('ask'); weg.lastChild.remove(); houd('weg', false); } }, 3500); return; }
          weg.disabled = true; try { await api('delete', { id: s.id }); ST.mine = ST.mine.filter((y) => y.id !== s.id); toast(_t('Je verhaal is gewist.')); houd('weg', false); if (!persoon(qi)) end(); changed(); load(); } catch (e) { weg.disabled = false; toast(fout(e)); }
        }, 'vh-weg');
        onder.replaceChildren(h('div', { class: 'vh-eigen' }, wie, weg)); return;
      }
      const f = X.accepted().find((y) => X.otherId(y) === u); if (!f) { onder.replaceChildren(); return; }
      const reply = () => ({ id: s.id, uid: u, name: nameOf(u), text: KEY, snap: true });
      const inp = h('input', { class: 'vh-in', maxlength: 500, placeholder: _t('Antwoord {0}…', nameOf(u)), enterkeyhint: 'send', autocomplete: 'off', 'aria-label': _t('Antwoord sturen') }), go = ib(IC.send, _t('Versturen'), stuur, 'vh-stuur'); go.hidden = true;
      async function stuur() { const v = inp.value.trim(); if (!v || inp.disabled) return; inp.disabled = go.disabled = true; try { await X.sendDm(f.id, v, reply()); inp.value = ''; inp.blur(); toast(_t('Antwoord verstuurd.')); } catch (e) { toast(e?.code ? X.fbErr(e) : fout(e)); } inp.disabled = go.disabled = false; go.hidden = !inp.value.trim(); }
      inp.addEventListener('focus', () => houd('typ', true)); inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) houd('typ', false); }, 60));
      inp.addEventListener('input', () => { go.hidden = !inp.value.trim(); }); inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); stuur(); } else if (e.key === 'Escape') inp.blur(); });
      const em = EMOJI.map((m) => h('button', { class: 'vh-em' + (s.react === m ? ' on' : ''), type: 'button', text: m, 'aria-label': _t('Reageren met {0}', m), 'aria-pressed': String(s.react === m), onclick: async (e) => {
        e.stopPropagation(); if (s.react === m) return; const was = s.react; s.react = m; em.forEach((b) => { const a = b.textContent === m; b.classList.toggle('on', a); b.setAttribute('aria-pressed', String(a)); });
        const groot = h('span', { class: 'vh-pop', text: m, 'aria-hidden': 'true' }); stage.append(groot); setTimeout(() => groot.remove(), 900);
        try { const r = await api('react', { id: s.id, emoji: m }); if (r.first) await X.sendDm(f.id, m, reply()); } catch (err) { s.react = was; em.forEach((b) => b.classList.toggle('on', b.textContent === was)); toast(err?.code ? X.fbErr(err) : fout(err)); }
      } }));
      onder.replaceChildren(h('div', { class: 'vh-ems' }, em), h('div', { class: 'vh-ant' }, inp, go));
    }
    async function gezien(s) {
      if (onder.querySelector('.vh-lijst')) { onder.querySelector('.vh-lijst').remove(); houd('lijst', false); return; }
      const box = h('div', { class: 'vh-lijst', onclick: (e) => e.stopPropagation() }, h('p', { class: 'hint', text: _t('Laden…') })); onder.prepend(box); houd('lijst', true);
      try {
        const l = (await api('viewers', { id: s.id })).items || []; s.n = l.length; X.loadProfiles(l.map((v) => v.uid));
        const row = (uid, naam, sub, re) => { const hid = ST.hidden.has(uid), b = h('button', { class: 'vh-hide', type: 'button', text: hid ? _t('Weer tonen') : _t('Verbergen'), title: hid ? _t('Diegene kan je verhalen weer zien') : _t('Je verhalen voor diegene verbergen'), onclick: async () => { b.disabled = true; if (await verberg(uid, !ST.hidden.has(uid))) teken(); b.disabled = false; } });
          return h('div', { class: 'vh-r' }, X.avatar(uid, naam, 34, true, true), h('span', {}, h('b', { text: naam, 'data-user-text': '' }), h('small', { text: sub })), re ? h('i', { text: re }) : null, b); };
        const teken = () => { const los = [...ST.hidden].filter((u) => !l.some((v) => v.uid === u));
          box.replaceChildren(h('h4', { text: _t('Gezien door') }), ...(l.length ? l.map((v) => row(v.uid, v.name, ST.hidden.has(v.uid) ? _t('Verborgen') : ago(v.at), v.react)) : [h('p', { class: 'hint', text: _t('Nog niemand heeft dit verhaal bekeken.') })]),
            ...(los.length ? [h('h4', { text: _t('Verborgen voor') }), ...los.map((u) => row(u, nameOf(u), _t('Ziet je verhalen niet')))] : [])); };
        teken();
      } catch (e) { box.replaceChildren(h('p', { class: 'hint', text: fout(e) })); }
    }
    const loop = (n) => { if (klaar) return; raf = requestAnimationFrame(loop); const d = Math.min(100, n - (vorig || n)); vorig = n; if (stil.size || !x) return; t += d; const e = bars.children[i]?.firstChild; if (e) e.style.transform = `scaleX(${Math.min(1, t / dur)})`; if (t >= dur) stap(1); };
    const vv = window.visualViewport, fit = () => { const typ = document.activeElement?.classList.contains('vh-in'); root.style.height = vv && typ ? zp(vv.height) + 'px' : ''; root.style.bottom = vv && typ ? 'auto' : ''; };
    const onKey = (e) => { if (e.target.classList?.contains('vh-in')) return; if (e.key === 'Escape') { if (onder.querySelector('.vh-lijst')) gezien(x); else end(); } else if (e.key === 'ArrowRight') stap(1); else if (e.key === 'ArrowLeft') stap(-1); else if (e.key === ' ' && !/^(BUTTON|INPUT)$/.test(e.target.tagName)) houd('vast', !stil.has('vast')); else return; e.preventDefault(); e.stopPropagation(); };
    const hid = () => houd('weg2', document.hidden);
    function end() {
      if (klaar) return; klaar = true; beurt++; cancelAnimationFrame(raf); snd.pause(); snd.removeAttribute('src'); document.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', hid); vv?.removeEventListener('resize', fit);
      root.remove(); changed(); if (o.back) o.back(); else if (ging?.isConnected) ging.focus?.({ preventScroll: true });
    }
    // vasthouden = pauze, tikken = vooruit of (links) terug, vegen = volgende persoon of (omlaag) sluiten
    let p = null; const knop = (e) => e.target.closest('button, input, .vh-lijst, .vh-onder');
    root.addEventListener('pointerdown', (e) => { if (knop(e) || e.button > 0) return; p = { x: e.clientX, y: e.clientY, n: Date.now() }; houd('druk', true); p.k = setTimeout(() => root.classList.add('stil'), 260); });
    const los = (e, af) => { if (!p) return; const q = p; p = null; clearTimeout(q.k); root.classList.remove('stil'); houd('druk', false); if (af) return; const dx = e.clientX - q.x, dy = e.clientY - q.y;
      if (dy > 80 && dy > Math.abs(dx) * 1.3) return end(); if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) { if (!(qi < queue.length - 1 && persoon(qi + 1))) end(); } else if (qi > 0) persoon(qi - 1); return; }
      if (Date.now() - q.n > 260) return; if (document.activeElement?.classList.contains('vh-in')) { document.activeElement.blur(); return; } if (onder.querySelector('.vh-lijst')) { gezien(x); return; }
      const r = stage.getBoundingClientRect(); if (e.clientX < r.left - 90 || e.clientX > r.right + 90) return end(); stap(e.clientX < r.left + r.width * .33 ? -1 : 1); };
    root.addEventListener('pointerup', (e) => los(e)); root.addEventListener('pointercancel', (e) => los(e, true)); root.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
    if (vv) { vv.addEventListener('resize', fit); root.addEventListener('focusin', () => setTimeout(fit, 60)); root.addEventListener('focusout', () => setTimeout(fit, 60)); }
    root.__end = () => { o.back = null; end(); }; document.addEventListener('keydown', onKey, true); document.addEventListener('visibilitychange', hid);
    document.body.append(root); root.focus({ preventScroll: true }); persoon(qi); raf = requestAnimationFrame(loop);
  }

  /* ---------- maken ---------- */
  function mag() {
    const lock = X.modStatus(); if (lock) { toast(X.modLockText(lock)); return false; }
    if (!ST.can) { X.askUpgrade('plus', _t('Een verhaal plaatsen')); return false; }
    if (!ST.left) { toast(_t('Je hebt de afgelopen 24 uur al {0} verhalen geplaatst.', ST.max)); return false; }
    return true;
  }
  function maak() { if (mag()) X.camera(); }
  async function post(body) { await api('post', body); toast(_t('Je verhaal staat erop. Je vrienden kunnen het 24 uur zien.')); await load(); }
  function muziekKnop(root, zet) {   // de knop "Muziek" bij het maken; zet(m) bij elke keuze
    let m = null; const b = h('button', { class: 'vh-mk', type: 'button' }), teken = () => { b.classList.toggle('on', !!m); b.replaceChildren(h('span', { html: IC.music }), h('span', m ? { text: m.a ? m.t + ' · ' + m.a : m.t, 'data-user-text': '' } : { text: _t('Muziek') })); b.title = m ? _t('Andere muziek kiezen') : _t('Muziek erbij zetten'); };
    b.addEventListener('click', () => muziek(root, m, (n) => { m = n; teken(); zet(m); })); teken(); return b;
  }
  function muziek(root, nu, kies) {
    const snd = new Audio(); snd.volume = .7; let speelt = null, seq = 0, klok = 0;
    const uit = () => { snd.pause(); snd.removeAttribute('src'); if (speelt) { speelt.innerHTML = IC.play; speelt.setAttribute('aria-label', _t('Stukje luisteren')); } speelt = null; }, dicht = () => { uit(); clearTimeout(klok); seq++; el.remove(); };
    const inp = h('input', { class: 'vh-in', type: 'search', placeholder: _t('Zoek een nummer of artiest'), 'aria-label': _t('Zoek een nummer of artiest'), autocomplete: 'off', maxlength: 80 }), res = h('div', { class: 'vh-res' }, h('p', { class: 'hint', text: _t('Er speelt een stukje van 15 seconden mee met je verhaal.') }));
    snd.onended = uit;
    const row = (r) => { const p = h('button', { class: 'vh-b', type: 'button', html: IC.play, 'aria-label': _t('Stukje luisteren'), onclick: () => { const was = speelt === p; uit(); if (was) return; speelt = p; p.innerHTML = IC.stop; p.setAttribute('aria-label', _t('Stoppen')); snd.src = r.pv; snd.play().catch(uit); } });
      return h('div', { class: 'vh-nr', 'data-user-text': '' }, r.art ? h('img', { src: r.art, alt: '', referrerpolicy: 'no-referrer' }) : h('span', { class: 'vh-geen', html: IC.music }), h('button', { class: 'vh-kies', type: 'button', onclick: () => { dicht(); kies(r); } }, h('b', { text: r.t }), h('small', { text: r.a })), p); };
    const zoek = async () => { const q = inp.value.trim(), n = ++seq; clearTimeout(klok); if (q.length < 2) return; uit(); res.replaceChildren(h('p', { class: 'hint', text: _t('Zoeken…') }));
      try { const l = await X.zoekMuziek(q); if (n !== seq) return; res.replaceChildren(...(l.length ? l.map(row) : [h('p', { class: 'hint', text: _t('Niets gevonden.') })])); } catch { if (n === seq) res.replaceChildren(h('p', { class: 'hint', text: _t('Zoeken lukt nu even niet. Probeer het zo nog eens.') })); } };
    inp.addEventListener('input', () => { clearTimeout(klok); klok = setTimeout(zoek, 600); }); inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); zoek(); } else if (e.key === 'Escape') dicht(); });
    const el = h('div', { class: 'vh-mu', role: 'dialog', 'aria-label': _t('Muziek kiezen') }, h('div', { class: 'vh-mu-in' }, h('div', { class: 'stk-cam-top' }, h('button', { class: 'stk-cbtn', type: 'button', html: IC.x, 'aria-label': _t('Sluiten'), onclick: dicht }), h('b', { text: _t('Muziek') }), h('span', { class: 'stk-cspace' })), inp,
      nu ? h('button', { class: 'vh-geenm', type: 'button', text: _t('Geen muziek'), onclick: () => { dicht(); kies(null); } }) : null, res));
    root.append(el); inp.focus();
  }
  function maakTekst(terug) {   // een verhaal met alleen tekst
    if (document.querySelector('.vh-view, .vh-maak')) return; const x = { text: '', bg: 1, font: 0 }; let music = null, bezig = false;
    const ta = h('textarea', { class: 'vh-ta', maxlength: 250, rows: 1, placeholder: _t('Typ iets…'), 'aria-label': _t('Tekst van je verhaal') }), vlak = h('div', { class: 'vh-tx maak' }, ta), err = h('p', { class: 'err' }), kleur = h('div', { class: 'vh-kl' });
    const go = h('button', { class: 'glow wide', type: 'button', text: _t('Op je verhaal'), onclick: async () => { x.text = ta.value.trim(); if (!x.text || bezig) return; bezig = true; teken(); err.textContent = ''; try { await post({ kind: 'text', ...x, music }); sluit(); } catch (e) { err.textContent = fout(e); bezig = false; teken(); } } });
    const hoog = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    const teken = () => { stijl(vlak, x, ta.value.length); [...kleur.children].forEach((b, k) => { b.classList.toggle('on', k === x.bg); b.setAttribute('aria-pressed', String(k === x.bg)); }); go.disabled = bezig || !ta.value.trim(); go.textContent = bezig ? _t('Plaatsen…') : _t('Op je verhaal'); hoog(); };
    kleur.append(...BG.map(([b], k) => h('button', { type: 'button', style: 'background:' + b, 'aria-label': _t('Kleur {0}', k + 1), onclick: () => { x.bg = k; teken(); } })));
    const lt = h('button', { class: 'vh-mk', type: 'button', title: _t('Ander lettertype'), onclick: () => { x.font = (x.font + 1) % FONT.length; teken(); document.fonts?.ready.then(hoog); } }, h('span', { html: IC.text }), h('span', { text: _t('Lettertype') }));
    const onKey = (e) => { if (e.key === 'Escape' && !bezig && !root.querySelector('.vh-mu')) sluit(); }, vv = window.visualViewport, fit = () => { const typ = document.activeElement === ta; root.style.height = vv && typ && X.isMobile ? zp(vv.height) + 'px' : ''; root.style.bottom = root.style.height ? 'auto' : ''; hoog(); };
    const sluit = () => { document.removeEventListener('keydown', onKey); vv?.removeEventListener('resize', fit); root.remove(); };
    const root = h('div', { class: 'stk-cam vh-maak', role: 'dialog', 'aria-label': _t('Verhaal maken') },
      h('div', { class: 'stk-cam-top' }, h('button', { class: 'stk-cbtn', type: 'button', html: terug ? IC.left : IC.x, 'aria-label': terug ? _t('Terug') : _t('Sluiten'), onclick: () => { sluit(); terug?.(); } }), h('b', { text: _t('Verhaal') }), h('span', { class: 'stk-cspace' })),
      h('div', { class: 'vh-maakv', onclick: () => ta.focus() }, vlak), h('div', { class: 'vh-tools' }, kleur, h('div', { class: 'vh-rijk' }, lt)), h('div', { class: 'stk-cam-foot' }, err, go));
    root.querySelector('.vh-rijk').append(muziekKnop(root, (m) => { music = m; }));
    ta.addEventListener('input', teken); ta.addEventListener('focus', () => setTimeout(fit, 60)); ta.addEventListener('blur', () => setTimeout(fit, 60)); vv?.addEventListener('resize', fit); document.addEventListener('keydown', onKey);
    document.body.append(root); teken(); ta.focus();
  }

  /* ---------- een antwoord op een verhaal in een DM ---------- */
  const isQuote = (r) => !!r?.snap && r.text === KEY;
  const zoekItem = (id) => { for (const u of [me(), ...ST.by.keys()]) { const x = items(u).find((y) => y.id === id); if (x) return [u, x]; } return null; };
  function quote(r) {
    const b = h('button', { class: 'quote snap vh-q', type: 'button', 'data-vh': String(r.id), title: _t('Verhaal bekijken'), onclick: () => { const z = zoekItem(r.id); if (z) open(z[0], { id: r.id }); else toast(_t('Dit verhaal is niet meer te bekijken.')); } },
      h('span', { class: 'vh-qt' }, h('b', { text: _t('Gereageerd op verhaal') }), h('span', { class: 'quote-t', text: r.uid === me() ? _t('Jouw verhaal') : _t('Verhaal van {0}', String(PROF[r.uid]?.username || r.name || _t('Onbekend'))) })));
    duim(b); return b;
  }
  function duim(b) {   // het kleine plaatje: alleen zolang het verhaal nog te zien is
    b.querySelector('.vh-duim')?.remove(); const z = zoekItem(b.dataset.vh); if (!z) return; const x = z[1], d = h('span', { class: 'vh-duim', 'aria-hidden': 'true' });
    if (x.kind === 'text') { d.style.background = bg(x)[0]; d.style.color = bg(x)[1]; d.textContent = x.text.slice(0, 24); d.setAttribute('data-user-text', ''); } else pic(x, true).then((u) => { if (u) d.style.backgroundImage = `url("${u}")`; });
    b.prepend(d);
  }

  /* ---------- score en badge ---------- */
  async function loadScore(uid) {
    if (!on || !uid) return; const c = ST.sc.get(uid); if (c && Date.now() - c.at < 60000) return;
    const p = api('score', { uid }).then((j) => { ST.sc.set(uid, { at: Date.now(), v: j }); }).catch(() => {}); await Promise.race([p, new Promise((r) => setTimeout(r, 1500))]);
  }
  function badge(uid, top, flame) {   // top = { rank, title } of null; geeft null als er niets te laten zien is
    const v = ST.sc.get(uid)?.v; if (!on || !v || (!v.total && !top)) return null;
    const el = h('button', { class: 'badge stk-badge vh-badge', style: '--c:#ff7a2f', type: 'button', title: _t('Streakr-score {0} (klik voor details)', nr(v.total)), 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, h('span', { class: 'bd-ic' }, h('img', { src: flame, alt: '' })), h('b', { text: _t('Streakr') }), h('small', { text: nr(v.total) + (top ? ' · #' + top.rank : '') }));
    const r = (t, n) => h('div', { class: 'vh-sr' }, h('span', { text: t }), h('b', { text: nr(n) }));
    el.addEventListener('click', (e) => { e.stopPropagation(); X.openPanel(el, () => h('div', { class: 'who cm-menu mus-pop vh-spop', role: 'dialog', popover: 'manual', 'aria-label': _t('Streakr-score') },
      h('div', { class: 'who-h', text: _t('Streakr-score') }), h('div', { class: 'vh-stot' }, h('img', { src: flame, alt: '' }), h('b', { text: nr(v.total) })), r(_t('Verstuurd'), v.sent), r(_t('Ontvangen'), v.got), r(_t('Op verhaal'), v.story),
      top ? h('p', { class: 'vh-top10', text: top.title }) : null, v.est ? h('p', { class: 'cm-why' }, h('span', { text: _t('Streakrs van voor december 2026 zijn geschat uit de langste streaks.') })) : null)); });
    return el;
  }

  return { on, start, stop, load, ring, klik, profiel, menu, open, rij, maak, mag, maakTekst, muziekKnop, post, quote, isQuote, loadScore, badge, ok: () => ST.ok, can: () => ST.can };
}
