/* pb336: rond de AI-ontwerper (server: lib/ailog336.js, POST /api/ai-log):
   - de voorwaarden: één keer akkoord, daarna steeds in kleine letters onder het AI-venster;
   - een duimpje bij elk ontwerp, en een klein plaatje van het resultaat naar de server;
   - Admin -> Sparks -> AI-ontwerpen: wat mensen vroegen, wat eruit kwam en wat de AI nog niet kent (alleen Nederlands). */
import { _t } from './i18n.js?v=1.0.123';

const DUIM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10.5v9H4.2a.7.7 0 0 1-.7-.7v-7.6a.7.7 0 0 1 .7-.7zM7 10.5l4-7a2.3 2.3 0 0 1 2.6 2.7L13 9.500h5.500a2 2 0 0 1 2 2.400l-1.300 6a2 2 0 0 1-2 1.600H7"/></svg>';
const STAND = ['', 'Snel', 'Slim', 'Slimst'];

export function createAiLog(D) {
  const { h, toast, pbCall, openDialog, closeDialog, dayLabel, shopCat } = D;
  let terms = null, wie = '';   // terms: { ver, ok } van de server; null = oude server of nog niet gevraagd
  const st = (t) => { terms = t && typeof t === 'object' ? t : null; wie = D.uid(); return terms; };
  const nodig = () => !!terms && !terms.ok;

  /* ---------- voorwaarden ---------- */
  const REGELS = () => [
    [_t('Wat gaat naar Google'), _t('Wat je typt gaat naar Google Gemini. Bij Slimst en bij het aanpassen gaat er ook een plaatje van je ontwerp mee, op een voorbeeldprofiel. Typ geen persoonlijke gegevens, ook niet van anderen.')],
    [_t('Wat wij bewaren'), _t('We bewaren 30 dagen wat je vroeg, wat je liet aanpassen, een plaatje van het resultaat, je duimpje, wat je daar zelf bij typt en of je het ontwerp gebruikte. Zo maken we de AI beter. Een stukje van je vraag blijft ook in je eigen Sparks-overzicht staan.')],
    [_t('Wie het kan zien'), _t('Moderators kunnen dit bekijken. Je naam staat er niet bij, maar een moderator kan die opvragen, bijvoorbeeld bij misbruik. Vragen, plaatjes en opmerkingen gebruiken we zonder naam ook om met andere AI-hulpmiddelen nieuwe tekeningen te maken.')],
    [_t('Wat niet mag'), _t('De huisregels gelden ook hier: geen haat, seks, geweld of echte personen.')],
    [_t('De AI kan fouten maken'), _t('Kijk zelf of je ontwerp klopt voordat je het gebruikt of instuurt.')]];
  const regels = () => h('dl', { class: 'ail-regels' }, ...REGELS().flatMap(([a, b]) => [h('dt', { text: a }), h('dd', { text: b })]));
  // het vak om akkoord te gaan; klaar() als het gelukt is, niet() bij weigeren
  function vraag(klaar, niet) {
    const vink = h('input', { type: 'checkbox' }), ja = h('button', { class: 'glow', type: 'button', text: _t('Akkoord'), disabled: true });
    vink.onchange = () => { ja.disabled = !vink.checked; };
    ja.onclick = async () => {
      ja.disabled = true;
      try { st((await pbCall('/api/ai-log', { action: 'accept', ver: terms.ver }))?.terms); klaar(); } catch (e) { ja.disabled = false; toast(e?.message || _t('Dat lukte niet.')); }
    };
    return h('div', { class: 'ail-vraag' }, h('h3', { text: _t('Voorwaarden van de AI-ontwerper') }), regels(), h('label', { class: 'ail-vink' }, vink, h('span', { text: _t('Ik heb dit gelezen en ga akkoord.') })),
      h('small', { class: 'hint', text: _t('Ga je niet akkoord, dan werkt de editor gewoon, alleen zonder AI.') }), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Niet akkoord'), onclick: niet }), ja));
  }
  const lees = () => openDialog(h('h3', { text: _t('Voorwaarden van de AI-ontwerper') }), regels(), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: closeDialog })));
  // in kleine letters onderaan, elke keer
  const klein = () => h('small', { class: 'hint ail-klein' }, h('span', { text: terms ? _t('Door de AI te gebruiken ga je akkoord met de voorwaarden: je vraag gaat naar Google Gemini en we bewaren vraag en resultaat 30 dagen. Typ geen persoonlijke gegevens.') : _t('Je vraag gaat naar Google Gemini. Typ geen persoonlijke gegevens.') }), terms ? ' ' : null, terms ? h('button', { type: 'button', class: 'ail-link', text: _t('AI-voorwaarden'), onclick: lees }) : null);
  // voor de AI per onderdeel: true zodra het mag
  async function mag() {
    if (!terms || wie !== D.uid()) st((await pbCall('/api/shop-ai', { action: 'info' }))?.terms);
    if (!nodig()) return true;
    return new Promise((ok) => {
      const dlg = openDialog(vraag(() => { klaar = true; closeDialog(); }, closeDialog)) || document.querySelector('#dlg'); let klaar = false;
      dlg.addEventListener('close', () => ok(klaar), { once: true });
    });
  }

  /* ---------- wat er met een ontwerp gebeurt ---------- */
  const stuur = (b) => (terms ? pbCall('/api/ai-log', b) : Promise.reject(new Error('oud')));
  const used = (job, v) => { stuur({ action: 'used', job, v }).catch(() => {}); };
  async function shot(job, v, b64) {   // verkleinen: het is alleen om te bekijken
    if (!terms || !b64) return;
    try {
      const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); const c = document.createElement('canvas');   // v2.2.317: groot genoeg om de tekst te lezen
      for (const [m, q] of [[960, .82], [960, .68], [760, .72], [520, .7], [520, .4]]) { const k = Math.min(1, m / Math.max(i.width, i.height * .8)); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', q).split(',')[1]; if (d.length < 145000) { await stuur({ action: 'shot', job, v, image: d }); return; } }
    } catch { /* zonder plaatje kan het ook */ }
  }
  const REDEN = () => [['lelijk', _t('Lelijk')], ['klopt niet', _t('Klopt niet')], ['verkeerde kleur', _t('Verkeerde kleur')], ['onleesbaar', _t('Onleesbaar')], ...(terms?.anders ? [['anders', _t('Anders')]] : [])];   // anders: zelf typen (server vanaf pb358)
  const oordeel = new Map();   // job/v -> [duim, reden, eigen tekst]
  function duimen(job, v) {
    if (!terms || !job) return null;
    const box = h('div', { class: 'ail-duim' }), k = job + '/' + v;
    let typ = null;   // het tekstvak bij Anders: open zolang je typt
    const zet = async (rate, why = '', note = '') => {
      const oud = oordeel.get(k); typ = null; oordeel.set(k, [rate, why, note]); teken();
      try { await stuur({ action: 'rate', job, v, rate, why, ...(note ? { note } : {}) }); if (note) toast(_t('Bedankt, je uitleg is verstuurd.')); } catch (e) { if (oud) oordeel.set(k, oud); else oordeel.delete(k); if (note) typ = note; teken(); toast(e?.message || _t('Dat lukte niet.')); }
    };
    const teken = () => {
      const [r, w, eigen] = oordeel.get(k) || [0, '', ''], f = box.contains(document.activeElement) ? document.activeElement.dataset.k : '';
      const knop = (n, t) => h('button', { type: 'button', class: 'ail-d' + (n < 0 ? ' om' : '') + (r === n ? ' on' : ''), 'data-k': 'd' + n, 'aria-pressed': String(r === n), 'aria-label': t, title: t, html: DUIM, onclick: () => zet(r === n ? 0 : n) });
      box.replaceChildren(...[h('div', { class: 'ail-dr' }, h('small', { text: r ? _t('Bedankt, zo wordt de AI beter.') : _t('Is dit goed gelukt?') }), knop(1, _t('Goed gelukt')), knop(-1, _t('Niet goed'))),
        r < 0 ? h('div', { class: 'aio-tips' }, ...REDEN().map(([id, t]) => h('button', { type: 'button', class: (id === 'anders' && typ !== null) || (typ === null && w === id) ? 'on' : '', 'data-k': id, 'aria-pressed': String(w === id), text: t, onclick: () => { if (id !== 'anders') return zet(-1, w === id ? '' : id); typ = typ === null ? eigen || '' : null; teken(); box.querySelector('textarea')?.focus(); } }))) : null,
        r < 0 && typ !== null ? uitleg() : r < 0 && eigen ? h('small', { class: 'ail-eigen', 'data-user-text': '', text: '“' + eigen + '”' }) : null].filter(Boolean));
      if (f) box.querySelector(`[data-k="${f}"]`)?.focus();
    };
    function uitleg() {
      const a = h('textarea', { class: 'inp', rows: 3, maxlength: 300, placeholder: _t('Bijvoorbeeld: de draak staat ondersteboven'), 'aria-label': _t('Wat is er niet goed?') }), ok = h('button', { class: 'glow sm', type: 'button', text: _t('Versturen'), onclick: () => { const n = a.value.trim(); if (n) zet(-1, 'anders', n); } });
      a.value = typ; ok.disabled = !typ.trim(); a.addEventListener('input', () => { typ = a.value; ok.disabled = !typ.trim(); }); a.addEventListener('keydown', (e) => { e.stopPropagation(); });
      return h('div', { class: 'ail-uitleg' }, a, h('div', { class: 'ail-dr' }, h('small', { text: _t('Moderators kunnen dit lezen. Typ geen persoonlijke gegevens.') }), ok));
    }
    teken(); return box;
  }

  /* ---------- Admin -> Sparks -> AI-ontwerpen ---------- */
  const FIL = [['alles', 'Alles'], ['nieuw', 'Nog niet gekopieerd'], ['slecht', 'Niet goed'], ['mist', 'Kende hij niet'], ['gebruikt', 'Gebruikt'], ['mislukt', 'Mislukt']];
  const naamCat = (c) => (c === 'game_skin' ? 'Gamestatus-skin' : shopCat(c).t);
  const mistN = (l, s) => l.filter((x) => x.startsWith(s + ':')).map((x) => x.slice(s.length + 1));
  const oordeelT = (x) => (x.rate > 0 ? 'goed' : x.rate < 0 ? 'niet goed' + (x.note ? ': “' + x.note + '”' : x.why ? ' (' + x.why + ')' : '') : '');
  const plNr = (i, j) => (i + 1) + (j ? '.' + (j + 1) : '');   // nummer van een plaatje: 2 = vraag 2, 2.2 = na de eerste aanpassing
  function tekst(items, mist) {
    const een = (x, p, nr) => [x.shot && p + 'Plaatje: ' + nr, oordeelT(x) && p + 'Oordeel van de maker: ' + oordeelT(x), x.err && p + 'Mislukt: ' + x.err, x.wat && p + 'Op het ontwerp: ' + x.wat, mistN(x.mist, 'onbekend').length && p + 'Kende de AI niet: ' + mistN(x.mist, 'onbekend').join(', '), mistN(x.mist, 'getekend').length && p + 'Tekende de AI zelf: ' + mistN(x.mist, 'getekend').join(', '), mistN(x.mist, 'mislukt').length && p + 'Tekenen lukte niet: ' + mistN(x.mist, 'mislukt').join(', ')].filter(Boolean);
    return ['AI-ontwerper van Infinitum. Dit vroegen mensen en dit kwam eruit. Maak hiermee nieuwe of betere tekeningen voor de AI.', ''].concat(items.flatMap((x, i) => [(i + 1) + '. ' + naamCat(x.cat) + ', stand ' + (STAND[x.lvl] || 'Snel') + (x.kind === 'element' ? ', alleen onderdeel ' + x.el : '') + ': "' + x.prompt + '"', ...een(x, '   ', plNr(i, 0)), ...x.wijz.flatMap((w, j) => ['   Daarna aangepast: "' + w.prompt + '"', ...een(w, '      ', plNr(i, j + 1))]), ''])).concat(mist?.length ? ['Wat de AI nog niet kent (30 dagen): ' + mist.map((m) => m.naam + ' ' + m.n + 'x').join(', ')] : []).join('\n').trim();
  }
  async function kopieer(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch { const a = h('textarea', { class: 'inp', rows: 10, readonly: true }); a.value = t; openDialog(h('h3', { text: 'Kopieer deze tekst' }), a, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Sluiten', onclick: closeDialog }))); a.focus(); a.select(); return true; }
  }
  /* de plaatjes van wat je koos op één blad (er past maar één plaatje op het klembord), met dezelfde nummers als in de tekst */
  const PERBLAD = 6;
  async function blad(l) {   // l: [{ nr, x, b64 }] -> png
    const im = await Promise.all(l.map(async (o) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + o.b64; await i.decode(); return i; }));
    const kol = l.length < 3 ? 1 : 2, W = 960, G = 20, KOP = 84, c = document.createElement('canvas'), g = c.getContext('2d'), rijen = [];
    for (let i = 0; i < l.length; i += kol) rijen.push(Math.max(...im.slice(i, i + kol).map((m) => m.height * Math.min(1.4, W / m.width, 1000 / m.height))));
    c.width = kol * (W + G) + G; c.height = Math.ceil(rijen.reduce((a, r) => a + r + KOP + G, G)); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    const past = (t, b) => { if (g.measureText(t).width <= b) return t; while (t && g.measureText(t + '…').width > b) t = t.slice(0, -1); return t.trimEnd() + '…'; };
    let y = G; l.forEach((o, i) => {
      if (i && i % kol === 0) y += rijen[i / kol - 1] + KOP + G; const x = G + (i % kol) * (W + G), k = Math.min(1.4, W / im[i].width, 1000 / im[i].height);
      g.fillStyle = '#111'; g.font = '700 38px system-ui, sans-serif'; g.fillText(o.nr, x, y + 38); const n = g.measureText(o.nr).width + 14;
      g.font = '600 22px system-ui, sans-serif'; g.fillText(past(o.x.prompt, W - n), x + n, y + 34); g.fillStyle = '#b3261e'; g.font = '500 20px system-ui, sans-serif'; g.fillText(past(oordeelT(o.x), W), x, y + 68); g.drawImage(im[i], x, y + KOP, im[i].width * k, im[i].height * k);
    });
    return new Promise((ok, nee) => c.toBlob((b) => (b ? ok(b) : nee(new Error('Het plaatje maken lukte niet.'))), 'image/png'));
  }
  async function kopieerPlaat(maak) {   // maak: belofte van de png. Meteen in de klik doorgeven, anders weigert Safari
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': maak })]); return true; } catch {
      const u = URL.createObjectURL(await maak);
      openDialog(h('h3', { text: 'Plaatjes' }), h('p', { class: 'hint', text: 'Kopiëren mag hier niet vanzelf. Klik met rechts op het plaatje (of houd het ingedrukt) om het te kopiëren, of bewaar het.' }), h('img', { class: 'ail-groot', src: u, alt: 'De gekozen plaatjes' }), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Sluiten', onclick: closeDialog }), h('a', { class: 'glow', href: u, download: 'ai-ontwerpen.png', text: 'Bewaren' }))); setTimeout(() => URL.revokeObjectURL(u), 6e5); return false;
    }
  }
  function admin() {
    const box = h('div', { class: 'ail-adm' }), kies = new Map(), img = {};
    let soort = 'alles', items = [], kop = null, meer = 0, bezig = false, err = '', nr = 0, bl = 0, blVan = '';   // bl: welk blad met plaatjes nu aan de beurt is
    const lijst = h('div', { class: 'ail-lijst' }), balk = h('div', { class: 'ail-balk' }), boven = h('div', { class: 'ail-kop' }), fil = h('div', { class: 'ail-fil', role: 'group', 'aria-label': 'Filter' });
    const laad = async (verder) => {
      const n = ++nr; bezig = true; if (!verder) { items = []; meer = 0; } teken();
      try {
        const r = await pbCall('/api/ai-log', { action: 'list', soort, ...(verder ? { voor: meer } : {}) }); if (n !== nr) return;
        const had = new Set(items.map((x) => x.id)); items = items.concat(r.items.filter((x) => !had.has(x.id))); meer = r.meer; if (r.tel) kop = r; err = ''; haal(r.items);
      } catch (e) { if (n !== nr) return; err = e?.status === 404 ? 'Dit overzicht werkt zodra de server-update pb336 erop staat.' : e?.message || 'Laden mislukte.'; }
      bezig = false; teken();
    };
    const haal = async (l) => {   // de plaatjes komen los, 8 tegelijk
      const id = l.flatMap((x) => [x, ...x.wijz]).filter((x) => x.shot && !img[x.id]).map((x) => x.id);
      for (let i = 0; i < id.length; i += 8) { try { Object.assign(img, (await pbCall('/api/ai-log', { action: 'img', ids: id.slice(i, i + 8) })).img); lijst.querySelectorAll('[data-img]').forEach((e) => { const u = img[e.dataset.img]; if (u && !e.firstChild) vul(e, u); }); } catch { return; } }
    };
    const vul = (e, u) => { e.replaceChildren(h('img', { src: 'data:image/jpeg;base64,' + u, alt: 'Resultaat', loading: 'lazy' })); };
    const plaat = (x, kl) => {
      if (!x.shot) return h('span', { class: 'ail-img leeg' + (kl ? ' kl' : ''), text: x.ok ? 'Geen plaatje' : 'Mislukt' });
      const e = h('button', { class: 'ail-img' + (kl ? ' kl' : ''), type: 'button', 'data-img': x.id, 'aria-label': 'Plaatje groot bekijken', onclick: () => { if (img[x.id]) openDialog(h('h3', { text: '“' + x.prompt + '”' }), h('img', { class: 'ail-groot', src: 'data:image/jpeg;base64,' + img[x.id], alt: 'Resultaat' }), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Sluiten', onclick: closeDialog }))); } });
      if (img[x.id]) vul(e, img[x.id]); return e;
    };
    const chips = (x) => [x.rate ? h('span', { class: 'lg-chip ' + (x.rate > 0 ? 'ok' : 'bad'), text: oordeelT(x) }) : null, x.used ? h('span', { class: 'lg-chip ok', text: 'gebruikt' }) : null, !x.ok ? h('span', { class: 'lg-chip bad', text: 'mislukt' }) : null, ...mistN(x.mist, 'onbekend').map((n) => h('span', { class: 'lg-chip warn', text: 'kende niet: ' + n })), ...mistN(x.mist, 'mislukt').map((n) => h('span', { class: 'lg-chip bad', text: 'tekenen mislukt: ' + n })), ...mistN(x.mist, 'getekend').map((n) => h('span', { class: 'lg-chip', text: 'zelf getekend: ' + n })), x.kopie ? h('span', { class: 'lg-chip', text: 'gekopieerd' }) : null].filter(Boolean);
    const info = (x) => (x.err ? h('small', { text: x.err }) : x.wat ? h('small', { text: 'Op het ontwerp: ' + x.wat }) : null);
    const rij = (x) => {
      const c = h('input', { type: 'checkbox', 'aria-label': 'Kies: ' + x.prompt }); c.checked = kies.has(x.id); c.onchange = () => { if (c.checked) kies.set(x.id, x); else kies.delete(x.id); el.classList.toggle('on', c.checked); tekenBalk(); };
      const nm = h('span', { class: 'ail-naam' }, h('button', { class: 'ail-link', type: 'button', text: 'Naam tonen', onclick: async (e) => { e.target.disabled = true; try { const r = await pbCall('/api/ai-log', { action: 'who', id: x.id }); nm.textContent = 'Van ' + r.name + '. Opgevraagd door ' + r.wie.join(', ') + '.'; } catch (f) { e.target.disabled = false; toast(f?.message || 'Dat lukte niet.'); } } }));
      const el = h('article', { class: 'ail-rij' + (kies.has(x.id) ? ' on' : '') }, c, plaat(x), h('div', { class: 'ail-t' }, h('b', { text: '“' + x.prompt + '”' }), h('small', { text: [naamCat(x.cat), x.kind === 'element' ? 'onderdeel ' + x.el : 'stand ' + (STAND[x.lvl] || 'Snel'), dayLabel(new Date(x.at)).toLowerCase() + ' ' + new Date(x.at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })].join(' · ') }), h('div', { class: 'ail-ch' }, ...chips(x)), info(x),
        ...x.wijz.map((w) => h('div', { class: 'ail-w' }, plaat(w, true), h('div', { class: 'ail-t' }, h('span', { text: 'Daarna: “' + w.prompt + '”' }), h('div', { class: 'ail-ch' }, ...chips(w)), info(w)))), nm));
      return el;
    };
    const mist = (l, t, d) => (l.length ? h('section', { class: 'ail-mist' }, h('b', { text: t }), h('small', { text: d }), h('p', {}, ...l.slice(0, 30).map((m) => h('span', {}, m.naam, h('i', { text: m.n + '×' }))))) : null);
    const platen = () => [...kies.values()].flatMap((x, i) => [x, ...x.wijz].map((w, j) => ({ nr: plNr(i, j), x: w }))).filter((o) => o.x.shot);
    const plaatjes = async (e) => {
      const al = platen(), n = Math.ceil(al.length / PERBLAD), dit = al.slice(bl * PERBLAD, (bl + 1) * PERBLAD), b = e.currentTarget; b.disabled = true;
      const maak = (async () => { const mis = dit.map((o) => o.x.id).filter((id) => !img[id]); if (mis.length) Object.assign(img, (await pbCall('/api/ai-log', { action: 'img', ids: mis })).img); const l = dit.filter((o) => img[o.x.id]).map((o) => ({ ...o, b64: img[o.x.id] })); if (!l.length) throw new Error('Deze plaatjes staan niet meer op de server.'); return blad(l); })();
      try { if (await kopieerPlaat(maak)) toast(n > 1 ? 'Blad ' + (bl + 1) + ' van ' + n + ' gekopieerd. Plak het, en klik dan voor het volgende.' : 'Plaatjes gekopieerd. Plak ze bij de tekst.'); bl = (bl + 1) % n; } catch (f) { toast(f?.message || 'Dat lukte niet.'); }
      tekenBalk();
    };
    const tekenBalk = () => {
      const n = kies.size, pl = platen(), sig = pl.map((o) => o.x.id).join(), bn = Math.ceil(pl.length / PERBLAD); if (sig !== blVan) { blVan = sig; bl = 0; } balk.hidden = !items.length;
      balk.replaceChildren(h('span', { text: n ? n + ' gekozen' : 'Vink aan wat je doorgeeft' }), h('button', { class: 'ghost sm', type: 'button', text: n ? 'Niets kiezen' : 'Alles kiezen', onclick: () => { if (n) kies.clear(); else items.forEach((x) => kies.set(x.id, x)); teken(); } }),
        h('button', { class: 'glow sm', type: 'button', text: 'Kopiëren', disabled: !n, onclick: async () => {
          const l = [...kies.values()]; await kopieer(tekst(l, kop?.mist.filter((m) => m.soort === 'onbekend').slice(0, 40))); toast('Gekopieerd, zonder namen. Plak het in je gesprek met Claude.' + (platen().length ? ' Daarna kun je de plaatjes kopiëren.' : ''));
          try { for (let i = 0; i < l.length; i += 50) await pbCall('/api/ai-log', { action: 'copied', ids: l.slice(i, i + 50).map((x) => x.id) }); l.forEach((x) => { x.kopie = true; }); teken(); } catch { /* het staat al op het klembord */ }
        } }), pl.length ? h('button', { class: 'ghost sm', type: 'button', text: bn > 1 ? 'Plaatjes kopiëren (' + (bl + 1) + ' van ' + bn + ')' : 'Plaatjes kopiëren', onclick: plaatjes }) : '');
    };
    const teken = () => {
      const t = kop?.tel, M = kop?.mist || [], onb = M.filter((m) => m.soort === 'onbekend'), zelf = M.filter((m) => m.soort !== 'onbekend');
      boven.replaceChildren(...[t ? h('p', { class: 'ail-tel', text: t.ontwerpen + ' vragen in 30 dagen: ' + t.gebruikt + ' gebruikt, ' + t.goed + ' goed, ' + t.slecht + ' niet goed en ' + t.mislukt + ' mislukt.' }) : null, mist(onb, 'Kent de AI nog niet', 'De maker kreeg iets in dezelfde sfeer, met een melding erbij.'), mist(zelf, 'Tekent de AI nu zelf', 'Hiervoor is nog geen geschilderde tekening.')].filter(Boolean));
      fil.replaceChildren(...FIL.map(([id, n]) => h('button', { type: 'button', class: 'shop-chip' + (id === soort ? ' on' : ''), 'aria-pressed': String(id === soort), text: n, onclick: () => { if (id !== soort) { soort = id; kies.clear(); laad(); } } })));
      lijst.replaceChildren(...[...items.map(rij), err ? h('p', { class: 'hint', text: err }) : bezig ? h('p', { class: 'hint', text: 'Laden…' }) : !items.length ? h('p', { class: 'hint', text: soort === 'alles' ? 'Er is nog niets aan de AI gevraagd.' : 'Hier staat nu niets.' }) : null, meer && !bezig ? h('button', { class: 'ghost sm', type: 'button', text: 'Meer laden', onclick: () => laad(true) }) : null].filter(Boolean));
      tekenBalk();
    };
    box.append(boven, fil, lijst, balk);
    // pas laden als het tabblad echt te zien is
    const kijk = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { kijk.disconnect(); laad(); } }); kijk.observe(box); teken(); if (!items.length) lijst.replaceChildren(h('p', { class: 'hint', text: 'Laden…' }));
    return box;
  }
  // pb405: alles wat de AI kan gebruiken (js/aitek.js, pas geladen als je het tabblad opent)
  function tekeningen() {
    const box = h('div', {}, h('p', { class: 'hint', text: 'Laden…' }));
    const kijk = new IntersectionObserver(async (l) => {
      if (!l.some((x) => x.isIntersecting)) return; kijk.disconnect();
      try { const m = await import('./aitek.js?v=1.0.0'); box.replaceChildren(m.createTekeningen({ h, openDialog, closeDialog, pbCall, TPL: new URL('/assets/tpl/', location.origin).href })()); } catch { box.replaceChildren(h('p', { class: 'hint', text: 'Laden mislukte. Open dit tabblad opnieuw.' })); kijk.observe(box); }
    }); kijk.observe(box); return box;
  }
  return { st, nodig, vraag, klein, mag, used, shot, duimen, admin, tekeningen };
}
