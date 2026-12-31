/* pb338: het maken met de AI (server: lib/aikeus338.js en lib/aikijk338.js). Twee dingen in het venster van de AI-ontwerper (openAI in app.js):
   - maakKeuzes: de kleine vraagjes (lettertype, stijl, kleur, licht of donker, drukte, hoeken). Wat je niet kiest, kiest de AI;
   - maakKijk: tijdens het wachten zie je wat de AI echt doet: waar hij mee bezig is, wat hij denkt, de kleuren en lagen die hij koos en het ontwerp dat ontstaat.
   Laadt pas als je de AI-ontwerper opent. */
import { _t } from './i18n.js?v=1.0.124';

/* ---------- de kleine vraagjes ---------- */
const HARD = ['sierlijk', 'gotisch', 'neonbuis', 'horror', 'graffiti', 'pixel', 'retro'];   // te druk voor de hele app of een chatbericht (zelfde lijst als de server)
const MAG = { site_theme: 'lettertype stijl kleur licht druk hoeken', profile_theme: 'lettertype stijl kleur licht druk hoeken', chat_bubble: 'lettertype stijl kleur licht druk hoeken', music_skin: 'lettertype stijl kleur licht druk hoeken',
  game_skin: 'lettertype stijl kleur licht druk hoeken', sidebar_anim: 'lettertype stijl kleur druk', sparks_badge: 'lettertype kleur hoeken', profile_border: 'stijl kleur druk' };
const KLEUREN = () => [['#c23b3b', _t('Rood')], ['#d9772e', _t('Oranje')], ['#e0b83c', _t('Geel')], ['#2e8b57', _t('Groen')], ['#1f8f8f', _t('Turquoise')], ['#2f63c8', _t('Blauw')], ['#6b4bc4', _t('Paars')], ['#d65a94', _t('Roze')], ['#7a4a2a', _t('Bruin')], ['#e9ecf2', _t('Wit')], ['#6f7785', _t('Grijs')], ['#0c0e14', _t('Zwart')]];
const STIJL = () => [['geschilderd', _t('Geschilderd')], ['papier', _t('Papierknipsel')], ['zeefdruk', _t('Poster')], ['duotoon', _t('Twee kleuren')], ['aquarel', _t('Waterverf')], ['pixel', _t('Pixels')]];
const pijl = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>';
const onthoud = {};   // per soort item, zolang de app open is

// hetzelfde landschapje in elke stijl, echt geschilderd met de tekenaar van de AI-ontwerper
async function stijlPlaatjes(laadArt, vakken) {
  const A = await laadArt(), lagen = (k) => [{ id: 'lucht', c1: '#33507e', c2: '#f2b98a', y: 104 * k }, { id: 'zon', x: 176 * k, y: 88 * k, size: 46 * k, c1: '#fff0c4', c2: '#f6a45c' }, { id: 'bergen', y: 118 * k, size: 62 * k, c1: '#3d4a72', c2: '#c79aa0', kind: 'kaal', seed: 4 }, { id: 'bos', y: 128 * k, size: 40 * k, c1: '#16282c', c2: '#54707a', seed: 7 }];
  for (const [st, vak] of vakken) {
    if (!vak.isConnected) return; const c = document.createElement('canvas'), x = c.getContext('2d'), k = { pixel: .3, aquarel: .45, papier: .6 }[st] || 1, W = c.width = Math.round(264 * k), H = c.height = Math.round(168 * k);   // klein tekenen: dan zie je de stijl ook op een klein plaatje
    if (st === 'pixel') c.className = 'blok';
    for (const q of lagen(k)) { await A.ready(q); let l = A.drawDecor(W, H, q); if (l && st !== 'geschilderd') l = A.applyStyle(l, st, '#1d2b4a', '#f4c79a', q.id !== 'lucht', 3); if (l) x.drawImage(l, 0, 0); await new Promise((r) => setTimeout(r)); }
    vak.replaceChildren(c);
  }
}

// D: { h, std: de server kent het standaard lettertype (pb344), fonts: { naam: css }, art: () => Promise(aiart.js), naam: wat er in het lettertype staat }
export function maakKeuzes(D, cat) {
  const { h } = D, mag = (MAG[cat] || '').split(' '), v = onthoud[cat] ||= {}, rijen = {}; let open = '', dicht = false;
  const naam = Array.from(D.naam || 'Infinitum').slice(0, 14).join(''), mooi = (f) => _t(f[0].toUpperCase() + f.slice(1));
  const paneel = h('div', { class: 'aik-paneel', hidden: true }), wis = h('button', { class: 'aik-wis', type: 'button', text: _t('Alles aan de AI laten'), onclick: () => { for (const k of Object.keys(v)) delete v[k]; sluit(); teken(); } });
  const zet = (k, x) => { if (x === undefined || x === '') delete v[k]; else v[k] = x; teken(); };
  const sluit = () => { const k = open; open = ''; paneel.hidden = true; paneel.replaceChildren(); teken(); if (k && paneel.contains(document.activeElement)) rijen[k]?.focus(); };
  const kies = (k, x) => { zet(k, x); const b = rijen[k]; sluit(); b?.focus({ preventScroll: true }); };
  const optie = (k, x, cls, kids, titel) => h('button', { class: 'aik-o ' + cls + ((v[k] ?? '') === (x ?? '') ? ' on' : ''), type: 'button', title: titel, 'aria-label': titel, 'aria-pressed': String((v[k] ?? '') === (x ?? '')), onclick: () => kies(k, x) }, ...kids);
  const vul = {
    lettertype: () => { const l = Object.keys(D.fonts).filter((f) => f !== 'standaard' && !((cat === 'site_theme' || cat === 'chat_bubble') && HARD.includes(f)));
      paneel.replaceChildren(h('div', { class: 'aik-fonts' }, optie('lettertype', undefined, 'aik-f', [h('b', { text: _t('AI kiest') })]), ...(D.std ? [optie('lettertype', 'standaard', 'aik-f', [h('b', { 'data-user-text': '', text: naam }), h('small', { text: _t('Standaard') })], _t('Standaard'))] : []), ...l.map((f) => optie('lettertype', f, 'aik-f', [h('b', { style: 'font-family:' + D.fonts[f], 'data-user-text': '', text: naam }), h('small', { text: mooi(f) })], mooi(f)))),
        ...(cat === 'profile_theme' ? [h('small', { class: 'aik-uitleg', text: _t('Een sierletter komt alleen op je naam, de rest blijft goed leesbaar.') })] : [])); },
    stijl: () => { const vak = STIJL().map(([s]) => [s, h('span', { class: 'aik-pl' })]);
      paneel.replaceChildren(h('div', { class: 'aik-stijlen' }, ...STIJL().map(([s, n], i) => optie('stijl', s, 'aik-s', [vak[i][1], h('small', { text: n })], n)), optie('stijl', undefined, 'aik-s', [h('span', { class: 'aik-pl leeg', text: '?' }), h('small', { text: _t('AI kiest') })])));
      stijlPlaatjes(D.art, vak).catch(() => {}); },
    kleur: () => { const K = KLEUREN(), eigen = v.kleur && !K.some(([c]) => c === v.kleur), inp = h('input', { type: 'color', value: v.kleur || '#3a7bd5', 'aria-label': _t('Eigen kleur'), oninput: (e) => { v.kleur = e.target.value.toLowerCase(); teken(); }, onchange: () => sluit() });
      paneel.replaceChildren(h('div', { class: 'aik-kleuren' }, optie('kleur', undefined, 'aik-kx', [_t('AI kiest')]), ...K.map(([c, n]) => optie('kleur', c, 'aik-k', [h('i', { style: 'background:' + c })], n)), h('label', { class: 'aik-kx' + (eigen ? ' on' : '') }, inp, h('span', { text: _t('Eigen kleur') })))); },
  };
  const knop = (k, label) => { const w = h('span', { class: 'aik-w' }), b = h('button', { class: 'aik-kies', type: 'button', 'aria-expanded': 'false', onclick: () => { if (dicht) return; if (open === k) return sluit(); open = k; paneel.hidden = false; vul[k](); teken(); paneel.scrollIntoView({ block: 'nearest' }); } }, w, h('i', { html: pijl })); b._w = w; rijen[k] = b; b.setAttribute('aria-label', label); return b; };
  const drie = (k, label, opties) => { const g = h('div', { class: 'aik-drie', role: 'group', 'aria-label': label }, ...[['', _t('AI kiest')], ...opties].map(([x, t]) => h('button', { type: 'button', 'data-x': x, text: t, onclick: () => { if (!dicht) zet(k, x); } }))); rijen[k] = g; return g; };
  const VRAAG = { lettertype: [_t('Lettertype'), (l) => knop('lettertype', l)], licht: [_t('Licht of donker'), (l) => drie('licht', l, [['licht', _t('Licht')], ['donker', _t('Donker')]])], stijl: [_t('Stijl'), (l) => knop('stijl', l)], druk: [_t('Hoe vol'), (l) => drie('druk', l, [['rustig', _t('Rustig')], ['vol', _t('Vol')]])], kleur: [_t('Kleur'), (l) => knop('kleur', l)], hoeken: [_t('Hoeken'), (l) => drie('hoeken', l, [['recht', _t('Recht')], ['rond', _t('Rond')]])] };
  const el = h('section', { class: 'aik', 'aria-label': _t('Kleine vraagjes') }, h('div', { class: 'aik-kop' }, h('span', {}, h('b', { text: _t('Kleine vraagjes') }), ' ', h('small', { text: _t('Wat je niet kiest, kiest de AI.') })), wis),
    h('div', { class: 'aik-rijen' }, ...Object.keys(VRAAG).filter((k) => mag.includes(k)).map((k) => h('div', { class: 'aik-rij' }, h('span', { class: 'aik-l', text: VRAAG[k][0] }), VRAAG[k][1](VRAAG[k][0])))), paneel);
  function teken() {
    wis.hidden = !Object.keys(v).length || dicht;
    for (const k of Object.keys(rijen)) { const r = rijen[k];
      if (!r._w) { r.querySelectorAll('button').forEach((b) => { const on = b.dataset.x === (v[k] || ''); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = dicht; }); continue; }
      const x = v[k]; r.classList.toggle('on', !!x); r.classList.toggle('open', open === k); r.setAttribute('aria-expanded', String(open === k)); r.disabled = dicht; r._w.style.fontFamily = k === 'lettertype' && x ? D.fonts[x] : '';
      const t = !x ? _t('AI kiest') : k === 'lettertype' ? mooi(x) : k === 'stijl' ? STIJL().find((s) => s[0] === x)?.[1] || x : KLEUREN().find((c) => c[0] === x)?.[1] || _t('Eigen kleur');
      r._w.replaceChildren(...(k === 'kleur' && x ? [h('i', { style: 'background:' + x })] : []), t); }
  }
  teken();
  return { el, get: () => (Object.keys(v).length ? { ...v } : null), slot: (b) => { if (dicht === !!b) return; dicht = !!b; if (dicht && open) sluit(); el.classList.toggle('dicht', dicht); teken(); } };
}

/* ---------- meekijken ---------- */
export const STAP = (k, x) => ({ start: _t('Leest wat je wilt'), idee: _t('Bedenkt hoe het eruit moet zien'), kleur: _t('Kiest de kleuren'), letters: _t('Kiest de letters'), plek: _t('Zet alles op zijn plek'), lagen: _t('Bedenkt de lagen'), licht: _t('Zoekt de goede sfeer'), check: _t('Kijkt alles nog eens na'),
  denkt: _t('Denkt na'), schrijft: _t('Werkt je ontwerp uit'), tekent: _t('Tekent {0}', x || '') }[k] || _t('Denkt na'));
/* D: { h, laag: (id, soort) => naam, model: (m) => naam, scene: () => { el, render(ontwerp) }, why: (code) => tekst, taal }
   update(P, bezig): P = de voortgang van de server; klaar(ontwerp) = het eerste ontwerp van Slimst terwijl hij het verbetert */
export function maakKijk(D, slim) {
  const { h } = D, pv = h('div', { class: 'aikk-pv' }), beeld = h('div', { class: 'aikk-beeld' }, pv), titel = h('b', { text: _t('Je ontwerp wordt gemaakt') }), stap = h('span', { class: 'aikk-stap', role: 'status', text: _t('Je vraag gaat naar de server.') }), klok = h('time', { 'aria-hidden': 'true' });
  const denk = h('blockquote', { class: 'aikk-denk', hidden: true }), dT = h('b'), dS = h('p'); denk.append(h('small', { text: D.taal === 'en' ? _t('Dit denkt hij') : _t('Dit denkt hij (in het Engels)') }), dT, dS);
  const kl = h('div', { class: 'aikk-kl', hidden: true, 'aria-label': _t('Kleuren') }), lagen = h('ul', { class: 'aikk-lagen', hidden: true }), ander = h('small', { class: 'aikk-ander', hidden: true }), onder = h('small', { class: 'aikk-onder', text: slim > 1 ? _t('Dit kan een paar minuten duren. Zolang de AI goed bezig is, laten we hem doorwerken.') : _t('Dit duurt meestal kort. Zolang de AI goed bezig is, laten we hem doorwerken.') });
  const el = h('div', { class: 'aikk' }, beeld, h('div', { class: 'aikk-t' }, h('div', { class: 'aikk-kop' }, titel, klok), stap, ander, denk, kl, lagen, onder)), t0 = Date.now();
  let sc = null, bezig = false, wacht = null, sv = 0, oudD = '', oudK = '', oudL = '', oudS = '';
  const tik = setInterval(() => { if (!el.isConnected && Date.now() - t0 > 3000) return clearInterval(tik); const n = Math.round((Date.now() - t0) / 1000); klok.textContent = n < 60 ? n + ' s' : Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); }, 1000);
  async function schets(d) {   // één tegelijk; komt er intussen een nieuwe, dan slaan we de tussenliggende over
    if (bezig) { wacht = d; return; } bezig = true;
    try { if (!sc) { sc = D.scene(); pv.append(sc.el); } await sc.render(d, () => el.classList.add('beeldt')); } catch { /* dan maar zonder plaatje */ }
    bezig = false; if (wacht && el.isConnected) { const w = wacht; wacht = null; schets(w); }
  }
  return {
    el, sv: () => sv, klaar: (d) => { el.classList.add('heel'); schets(d); }, stop: () => clearInterval(tik),
    update(P) {
      const st = P?.steps || [], L = P?.live, last = st[st.length - 1], mis = st.filter((x) => x.t === 'fail').pop(), nu = st.filter((x) => x.t === 'try').pop(), kijkt = st.some((x) => x.t === 'look');
      const zin = last?.t === 'check' || last?.t === 'done' ? _t('Controleert het ontwerp') : last?.t === 'look' ? _t('Bekijkt zijn eigen ontwerp') : L ? STAP(L.stap, L.teken) : last?.t === 'draw' ? STAP('tekent', last.naam) : kijkt && last?.t === 'try' ? _t('Verbetert zijn eigen ontwerp') : nu ? STAP('start') : _t('Je vraag gaat naar de server.');
      if (zin !== oudS) { stap.textContent = oudS = zin; stap.classList.remove('nieuw'); void stap.offsetWidth; stap.classList.add('nieuw'); }
      ander.hidden = !(mis && nu && nu.at >= mis.at && last?.t !== 'done'); if (!ander.hidden) ander.textContent = _t('{0}: {1}. Nu is {2} bezig.', D.model(mis.m), D.why(mis.code).toLowerCase(), D.model(nu.m));
      if (kijkt) titel.textContent = _t('De AI bekijkt en verbetert zijn ontwerp');
      if (!L) return;
      const d = (L.kop || '') + '|' + (L.denk || ''); denk.hidden = d === '|' || ['schrijft', 'tekent'].includes(L.stap); if (d !== oudD) { oudD = d; dT.textContent = L.kop || ''; dT.hidden = !L.kop; dS.textContent = L.denk || ''; }
      const k = (L.kl || []).join(); if (k !== oudK && k) { oudK = k; kl.hidden = false; const al = kl.childElementCount; L.kl.forEach((c, i) => { if (kl.children[i]) kl.children[i].style.background = c; else kl.append(h('i', { style: 'background:' + c + ';animation-delay:' + (i - al) * 70 + 'ms' })); }); while (kl.childElementCount > L.kl.length) kl.lastChild.remove(); }
      const n = [...new Set((L.el || []).map(([id, s]) => D.laag(id, s)).filter(Boolean))], l = n.join(); if (l !== oudL && l) { oudL = l; lagen.hidden = false; const al = [...lagen.children].map((x) => x.textContent); lagen.replaceChildren(...n.map((x) => h('li', { class: al.includes(x) ? '' : 'nieuw', text: x }))); }
      if (L.naam && !kijkt) titel.textContent = L.naam;
      if (L.svg) { let im = pv.querySelector('img'); if (!im) { im = h('img', { alt: '' }); pv.replaceChildren(im); sc = null; el.classList.add('beeldt', 'tek'); } im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(L.svg); }   // als plaatje: er kan niets in draaien
      else if (L.sv && L.sv !== sv && L.schets) { sv = L.sv; if (!el.classList.contains('heel')) schets(L.schets); }
    },
  };
}
