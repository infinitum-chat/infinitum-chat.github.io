/* pb405: Admin -> Sparks -> AI-tekeningen: alles wat de AI-ontwerper kan gebruiken, met plaatjes. Alleen Nederlands.
   De lijsten komen uit de tekenbestanden zelf (js/aiart.js, aiplek, aivorm, aivlak, aitpl en de rest), dus wat erbij komt staat er vanzelf tussen.
   Een plaatje wordt pas getekend als het in beeld komt, en weer weggehaald als je er ver voorbij bent. */
import { drawDecor, ready, applyStyle, DECOR_IDS, STYLES } from './aiart.js?v=1.19.3';

// [lucht, verte, grond, donkerst, accent], net als op de server (lib/plekken340.js)
const TIJD = { dag: ['#8fc4ec', '#eef2e4', '#cfdcc4', '#2c4a4c', '#ffcf5c'], avond: ['#5c3480', '#fc9c84', '#342454', '#180f30', '#ffd068'], nacht: ['#0a0e2c', '#3c4c94', '#0e1228', '#060814', '#ffc858'] };
const NACHT = 'vuurwerk dalvuur kade vuurstad vuurbrug concert kerkhof spook kelder ruimte grot druip toverbos toverstraat eetzaal drankles haard tech eq middernacht perron'.split(' '), AVOND = 'savanne woestijn feestzaal gala circus kermis podium gordijn snoep casino olympus vulkaan spoorbrug dorp oase'.split(' ');
const G = ['#ffd890', '#7a4a8c'], LUCHT = 'lucht vloeiend zijde kristal nevel marmer inkt papier waaiers printplaat'.split(' ');   // LUCHT: vult zelf het hele vlak
const KL = { lucht: ['#1c2a6c', '#f4a07c'], vloeiend: ['#3a2a8c', '#f07aa8'], zijde: ['#5a1c4a', '#f0a8b8'], kristal: ['#1c4a7a', '#a8e0f4'], nevel: ['#3a1c6c', '#f07ab8'], marmer: ['#16141c', '#d9ad4a'], inkt: ['#1c3a5a', '#e8eef2'], papier: ['#efe4d0', '#c8b48c'], waaiers: ['#0b2032', '#d9b25c'], printplaat: ['#03140c', '#2fd07a'],
  sterren: ['#ffffff', '#dfe6ff'], meteoren: ['#ffffff', '#ffd9b0'], sneeuw: ['#ffffff', '#e6eef6'], regen: ['#cfdbe6', '#cfdbe6'], confetti: ['#ffc858', '#f07a8c'], ballonnen: ['#e0604c', '#f3e2c4'], lampionnen: ['#ffd890', '#d9822e'], vlinders: ['#e8904a', '#3a2430'], vissen: ['#f08a4a', '#f6ead8'], eiland: ['#5a7a4a', '#7a6656'], vuurwerk: ['#ffd890', '#ff6a8a'], vogels: ['#101428', '#101428'], ijsbergen: ['#7fa9c0', '#f2f8fb'],
  maan: ['#fbf3dc', '#c9bd9a'], zon: ['#ffe08a', '#ff8a3c'], planeet: ['#e8a45c', '#7a3a8c'], kwal: ['#ffb3da', '#8fe9ff'], bliksem: ['#ffffff', '#ffd23c'], harten: ['#ff8fb0', '#c21f4e'], vlammen: ['#ff6a2a', '#ffd86a'], vonken: ['#ffb45c', '#ff6a2a'], bloem: ['#ff8fb4', '#ffe08a'], boom: ['#3a2a30', '#7cc45a'], kasteel: ['#1c1a34', '#ffe08a'], paddenstoelen: ['#f0604a', '#ffe8c8'], tak: ['#ff9ec0', '#4a2c30'], bloesem: ['#ffb3cd', '#ff8fb4'], bloemenveld: ['#f08fb0', '#4a8c5a'], gras: ['#1c4a2c', '#5fbf6a'], palmen: ['#140f24', '#5c3a6c'], bos: ['#10241f', '#4a7a6c'], bergen: ['#1c2c4c', '#b8c8e0'], heuvels: ['#24463c', '#8cc48c'], stad: ['#0c1024', '#ffd48a'], zee: ['#123a5c', '#8cd0e4'], golven: ['#1c4a7a', '#8cc8f0'], noorderlicht: ['#4dffb0', '#8a6bff'], wolken: ['#ffffff', '#8c9cc8'], mist: ['#c8d4e8', '#8c9cc8'], raster: ['#5ef2ff', '#12082e'], lijnen: ['#8ab4ff', '#f07ab8'], bubbels: ['#c8f0ff', '#7ac8e8'], bokeh: ['#ffd890', '#ff8ab0'], vuurvliegjes: ['#ffe88a', '#b6ff6a'], halftoon: ['#ff8a6c', '#ff8a6c'], stralen: ['#ffe8b0', '#ffc858'], gloed: ['#ffc858', '#f07a8c'], equalizer: ['#29d3ff', '#ff4f9a'], tribune: ['#0a0f24', '#ffc858'], cactussen: ['#2c4a34', '#8cb46c'], rotsen: ['#2c2c44', '#8c8ca8'], rif: ['#f0745c', '#5cc8c0'], vulkaan: ['#241420', '#ff6a2a'], regenboog: ['#ffffff', '#ffffff'], stelsel: ['#ffc8f0', '#7a8cff'], verduistering: ['#ffd890', '#ff7a3c'], zeilschip: ['#1c1a34', '#f4e8d0'], kerstslinger: ['#2c5a3c', '#ffd070'], kerstgrond: ['#e8f0fa', '#8cb0d8'], waterdruppels: ['#d8f0ff', '#8cc8e8'], korrel: ['#ffffff', '#ffffff'], zeegang: ['#0f3450', '#8cd0e4'], zeevis: ['#1c3a5a', '#a8e0f0'], djpaneel: ['#0d1119', '#29d3ff'], vormen: ['#8ab4ff', '#f07ab8'], dier: ['#0c1024', '#c8d4f0'], krans: ['#ff9ec0', '#7a3a5a'] };
const SOORT = { sterren: ['', 'melkweg'], maan: ['vol', 'sikkel', 'half'], planeet: ['ring', 'kaal'], tak: ['bloesem', 'bladeren'], bergen: ['sneeuw', 'kaal'], heuvels: ['', 'duinen'], bloesem: ['bloesem', 'bladeren'], bokeh: ['', 'kleur'], vissen: ['koi', 'school'], bloem: ['dahlia', 'lotus'], dier: ['kat', 'wolf', 'hert', 'uil', 'vos'], boom: ['blad', 'kaal'], vormen: ['spiraal', 'krul', 'cirkel', 'stip', 'driehoek', 'vierkant', 'ruit', 'zeshoek', 'golf', 'kruis', 'ster', 'hart'], djpaneel: ['controller', 'cdj', 'mixer', 'draaitafels'], zeegang: ['kalm', 'deining', 'ruig'], kerstslinger: ['ballen', 'lichtjes', 'kleur', 'sneeuw'], kerstgrond: ['bos', 'dorp'] };
const KRANS = ['bloesem', 'bladeren', 'vlammen', 'ijs', 'kerst'], LAND = 'bergen heuvels bos stad zee golven vlammen raster palmen bloemenveld gras vulkaan cactussen rif ijsbergen rotsen tribune equalizer zeegang kerstgrond'.split(' '), LICHTB = 'vogels wolken eiland ballonnen zeilschip boom paddenstoelen vlinders cactussen'.split(' ');   // LICHTB: staat voor een lichte lucht
const STOFK = { hout: ['#5a3a24', '#b48250'], leer: ['#4a2618', '#8c5634'], goud: ['#8a6420', '#f8dc8c'], staal: ['#5a646e', '#dce4ea'], koper: ['#7a3a20', '#f0a070'], fluweel: ['#4a0c24', '#b8304c'], spijkerstof: ['#1c3458', '#6c90c0'], wol: ['#8c3a3c', '#e8c8b0'], linnen: ['#c8b898', '#f0e8d8'], beton: ['#6c6c70', '#b8b8ba'], leisteen: ['#24282e', '#5c666e'], baksteen: ['#7a3424', '#c8785c'], mos: ['#24401c', '#7aa04c'], roest: ['#5c2c18', '#c86c34'], water: ['#1c5a8c', '#a8e0f0'], lavakorst: ['#1c1214', '#ff6a24'], ijsvlak: ['#8cc0dc', '#f0fafe'], zand: ['#c8a064', '#f0dcac'], perkament: ['#c8a870', '#f0e0b8'], krijtbord: ['#1c3428', '#e8f0ea'], carbon: ['#0e1012', '#4c5258'] };
const PATK = [['#8c2434', '#f0dcc0'], ['#1c3a6c', '#a8d0f0'], ['#24503c', '#e0d8a8'], ['#4a2464', '#f0b0d0'], ['#c8643c', '#fbe4c4'], ['#1c5c64', '#a8e8dc']];
const APART = { luipaard: ['#c88c44', '#2a1810'], zebra: ['#f4f0ea', '#17151a'], camouflage: ['#4a5a34', '#a8a070'], bloemetjes: ['#f8d8e0', '#c84a70'], hartjes: ['#f8c8d4', '#d83a60'] };
// namen die uit elkaar moeten of waar je anders niets aan hebt; de rest is gewoon het woord zelf
const NAAMP = { vuurstad: 'Vuurwerk boven de stad', vuurbrug: 'Vuurwerk bij de brug', vuurwerk: 'Vuurwerk', dalvuur: 'Vuurwerk in de bergen', kade: 'Kade met vuurwerk', dal: 'Dal met een meer', eq: 'Equalizer', hal: 'Speelhal', spoor: 'Treinspoor', ring: 'Boksring', zaal: 'Sportzaal', bieb: 'Bibliotheek', erf: 'Boerenerf', wei: 'Weiland', tech: 'Printplaat', speel: 'Speelkaarten', bord: 'Eten op een bord', route: 'Reisroute', dorp: 'Kerstdorp', haard: 'Open haard', middernacht: 'Klok op middernacht', gala: 'Gala', stralen: 'Stralen', drankles: 'Toverdranken', perron: 'Perron', bezemveld: 'Veld met hoepels', rif: 'Koraalrif', oase: 'Oase', wereld: 'Wereld', hemel: 'Boven de wolken' };
const NAAML = { lichtnet: 'Licht door water', stof: 'Stofjes in het licht', lek: 'Lichtlek' };
const NAAM = {
  klok12: 'Klok, twaalf uur', elektrischegitaar: 'Elektrische gitaar', bigben: 'Big Ben', tajmahal: 'Taj Mahal', torenpisa: 'Toren van Pisa', tokyotoren: 'Tokyo-toren', japanskasteel: 'Japans kasteel', chinesemuur: 'Chinese Muur', arcadekast: 'Arcadekast', spaceinvader: 'Space invader', vrbril: 'VR-bril', wcrol: 'Wc-rol', opaoma: 'Opa en oma', bidsprinkhaan: 'Bidsprinkhaan', yinyang: 'Yin en yang', huiskat: 'Kat', mayatempel: 'Mayatempel', horusoog: 'Oog van Horus', koekmannetje: 'Koekmannetje', harten: 'Hartjes', stelsel: 'Sterrenstelsel', verduistering: 'Zonsverduistering', djpaneel: 'DJ-paneel', zeegang: 'Zee met golven', zeevis: 'Zeeleven', kerstslinger: 'Kerstslinger', kerstgrond: 'Kerstlandschap', djset: 'DJ-set', cdj: 'CDJ', dier: 'Dier in het maanlicht', vormen: 'Vormpjes',
  vlaghor: 'Vlag, liggende banen', vlagver: 'Vlag, staande banen', vlagtwee: 'Vlag, twee banen', vlagkruis: 'Vlag met kruis', vlagrond: 'Vlag met cirkel', vlagster: 'Vlag met ster', vlagmaan: 'Vlag met maan', vlagplus: 'Vlag met plus', vlagblad: 'Vlag van Canada', vlagruit: 'Vlag van Brazilië', vlagunie: 'Vlag van Engeland', vlagstreep: 'Vlag van Amerika', vlagvijf: 'Vlag, vijf banen', vlaglaag: 'Vlag met strook', vlagpor: 'Vlag van Portugal' };
const VLAGK = { vlagblad: ['#d52b1e', '#ffffff', '#ffffff'], vlagruit: ['#1c8c3c', '#f8d030', '#1c3a8c'], vlagunie: ['#1c2c6c', '#ffffff', '#c8202c'], vlagstreep: ['#b8232f', '#ffffff', '#1c3a6c'], vlagpor: ['#c8202c', '#f8d030', '#1c6c3c'], vlagrond: ['#ffffff', '#c8202c', '#ffffff'], vlagmaan: ['#d8202e', '#ffffff', '#ffffff'], vlagster: ['#c1272d', '#1c6c3c', '#ffffff'], vlagkruis: ['#0b5ca8', '#f8d030', '#0b5ca8'], vlagplus: ['#d8202e', '#ffffff', '#ffffff'] };
const naam = (k, l = NAAM) => { if (Object.prototype.hasOwnProperty.call(l, k)) return l[k]; const s = String(k).replace(/^(jaar)(\d{4})$/, 'jaartal $2').replace(/^(folie)(\d{4})$/, 'folieballonnen $2'); return s.charAt(0).toUpperCase() + s.slice(1); };
const zaad = (s) => { let k = 7; for (const c of s) k = (k * 31 + c.charCodeAt(0)) % 997; return k + 1; };

export function createTekeningen({ h, openDialog, closeDialog, pbCall, TPL }) {
  let nat = {}, L = null;
  const doek = (W, H, kl) => { const c = document.createElement('canvas'); c.width = W; c.height = H; if (kl) { const x = c.getContext('2d'); x.fillStyle = kl; x.fillRect(0, 0, W, H); } return c; };
  const op = async (c, p) => { await ready(p); const k = drawDecor(c.width, c.height, p); if (k) c.getContext('2d').drawImage(k, 0, 0); return c; };
  const tijdVan = (k) => (NACHT.includes(k) ? 'nacht' : AVOND.includes(k) ? 'avond' : 'dag');

  /* ---------- tekenen, elk op W x H ---------- */
  const plek = (kind) => (W, H, tijd) => { const q = TIJD[tijd || tijdVan(kind)]; return op(doek(W, H, q[0]), { id: 'plek', kind, x: W * .6, y: H * .74, size: H * .42, n: 0, vx: W * .3, vy: H * .25, kl: q[0], c2: q[1], kl2: q[2], c1: q[3], wat: q[4], seed: zaad(kind) }); };
  const figuur = (kind, id) => async (W, H) => {   // het blokje is licht: dan zijn alle kleuren goed te zien
    const b = /^vlag/.test(kind) ? VLAGK[kind] || ['#b8232f', '#ffffff', '#1c3a8c'] : /^(jaar|folie)/.test(kind) ? ['#e8b84c', '#fff4d8', '#a87820'] : nat[kind], kk = b ? [b[0], b[1], b[2], '#d99a6c'] : null, m = Math.min(W, H);
    return op(doek(W, H, '#eceaf2'), { id, kind, x: W / 2, y: id === 'bij' ? H * .92 : H / 2, size: m * .84, c1: '#2a2a44', c2: id === 'bij' ? '#e8c07a' : '#fff4e0', kl: kk && id !== 'bij' ? kk[0] : undefined, ...(id === 'bij' ? { vol: 1, staan: 1, ...(kk ? { kk } : {}) } : { bare: 1 }), seed: zaad(kind) });
  };
  const decor = (id, kind) => async (W, H) => {
    const [c1, c2] = KL[id] || G, licht = LICHTB.includes(id) || (id === 'boom' && kind === 'kaal'), c = doek(W, H, '#0c1130');
    if (!LUCHT.includes(id) && id !== 'djpaneel') await op(c, { id: 'lucht', c1: licht ? '#7ab4e4' : '#0b1030', c2: licht ? '#f4efe2' : '#3c4a8c', y: H * .8, seed: 3 });
    return op(c, { id, kind, c1, c2, x: W / 2, y: LAND.includes(id) ? H * .72 : LUCHT.includes(id) || ['sterren', 'noorderlicht', 'meteoren', 'wolken'].includes(id) ? H * .9 : H * .5, size: ['wolken', 'noorderlicht'].includes(id) ? H * .5 : id === 'krans' ? H * .7 : H * .52, n: .6, seed: zaad(id) });
  };
  const krans = (kind) => (W, H) => { const m = Math.min(W, H), v = doek(W, H, '#1a1f3c'), [c1, c2] = { bladeren: ['#7cc45a', '#2f6b46'], vlammen: ['#ff6a2a', '#ffd86a'], ijs: ['#d8f4ff', '#6cb8dc'], kerst: ['#2c6a44', '#e0403c'] }[kind] || KL.krans; const k = doek(m, m); return op(k, { id: 'krans', kind, c1, c2, n: .6, seed: 5 }).then(() => { v.getContext('2d').drawImage(k, (W - m) / 2, (H - m) / 2); return v; }); };
  const vlak = (id, kind, i) => (W, H) => { const [c1, c2] = (id === 'stof' ? STOFK[kind] : APART[kind]) || (id === 'stof' ? [] : PATK[i % PATK.length]); return op(doek(W, H, '#1a1f3c'), { id, kind, ...(c1 ? { c1, c2 } : {}), x: W / 2, y: id === 'licht' ? H * .4 : 0, size: H * .5, n: .6, seed: zaad(kind) }); };
  const stijl = (st) => async (W, H) => { const c = await plek('berg')(W, H, 'avond'); return applyStyle(c, st, '#241440', '#ffd0a0', false, 5) || c; };

  async function lijsten() {   // [id, titel, uitleg, breed (1 = liggend), [[naam, zoekwoorden, tekenaar of plaatje, extra]]]
    const [P, V, F, K, Z, PL, D, T, W] = await Promise.all([import('./aiplek.js?v=1.4.3'), import('./aivorm.js?v=1.4.2'), import('./aifig.js?v=1.0.0'), import('./aikerst.js?v=1.0.1'), import('./aizee.js?v=1.0.0'), import('./aiplanes.js?v=1.0.0'), import('./aidj.js?v=1.1.0'), import('./aitpl.js?v=1.0.1'), import('./aivlak.js?v=1.0.0'),
      pbCall('/api/ai-log', { action: 'kleuren' }).then((r) => { nat = r.nat || {}; }).catch(() => {})]);   // zonder de server-update: twee kleuren in plaats van echte kleuren
    const uniek = [...new Set(V.VORMEN)], had = new Set(uniek), jr = new Date().getFullYear() + 1, los = [...Object.keys(PL.TYPES).map((k) => [k, 'vliegtuig', /^a\d/.test(k) ? 'Airbus ' + k.toUpperCase().replace('NEO', 'neo') : /^b\d/.test(k) ? 'Boeing ' + k.slice(1).replace('7478', '747-8').replace('max', ' MAX') : /^(e190|md80|crj|atr)$/.test(k) ? k.toUpperCase() : '']), ...D.GEAR.map((k) => [k, 'muziek dj']), ...Z.SCHEPEN.map((k) => [k, 'schip boot zee']), ...Z.DIEREN.map((k) => [k, 'dier zee']), ...K.KERST.map((k) => [k, 'kerst'])].filter(([k]) => !had.has(k) && had.add(k));
    const oud = Object.keys(F.default).filter((k) => !had.has(k) && had.add(k)), nietLos = ['stof', 'patroon', 'licht', 'sier', 'plek', 'bij', 'ding', 'figuur', 'krans'];
    return [
      ['sjablonen', 'Sjablonen', 'Kant-en-klare ontwerpen. Elk sjabloon is er voor alle soorten items.', 1, T.THEMES.map((t) => [t.t, t.tags, TPL + 'site_theme-' + t.id + '.webp', { tpl: t.id }])],
      ['plekken', 'Plekken', 'De achtergronden waar de figuren in staan. Elke plek kan overdag, in de avond en in de nacht.', 1, P.PLEKKEN.map((k) => [naam(k, NAAMP), 'plek plek:' + k, plek(k), { plek: k }])],
      ['figuren', 'Figuren', 'Alles wat los in een ontwerp kan staan. Andere jaartallen kunnen ook, en de AI kan er een andere kleur aan geven.', 0, [['jaar' + jr, 'oud en nieuw'], ['folie' + jr, 'oud en nieuw ballonnen'], ...uniek.map((k) => [k, ''])].map(([k, t]) => [naam(k), t + ' ' + k, figuur(k, 'bij')]).concat([...los, ...oud.map((k) => [k, ''])].map(([k, t, n]) => [n || naam(k), t + ' ' + k, figuur(k, 'ding')]))],
      ['natuur', 'Lucht en natuur', 'Losse lagen waarmee de AI zelf een achtergrond opbouwt.', 1, DECOR_IDS.filter((k) => !nietLos.includes(k)).flatMap((k) => (SOORT[k] || ['']).map((s) => [naam(k) + (s ? ', ' + s : ''), '', decor(k, s)]))],
      ['stoffen', 'Stoffen en patronen', 'Materialen en patronen voor een heel vlak. De kleuren kiest de AI zelf.', 1, W.STOF.map((k, i) => [naam(k), 'stof materiaal', vlak('stof', k, i)]).concat(W.PATROON.map((k, i) => [naam(k), 'patroon', vlak('patroon', k, i)]))],
      ['licht', 'Licht en randen', 'Licht dat over een ontwerp valt, sierlijke randen en kransen om een profielfoto.', 1, W.LICHT.map((k, i) => [naam(k, NAAML), 'licht', vlak('licht', k, i)]).concat(W.SIER.map((k, i) => ['Rand, ' + k, 'sier', vlak('sier', k, i)]), KRANS.map((k) => ['Krans, ' + k, 'foto', krans(k)]))],
      ['stijlen', 'Tekenstijlen', 'Zo kan een hele tekening eruitzien. Dit is steeds dezelfde plek.', 1, [['Gewoon', '', (W, H) => plek('berg')(W, H, 'avond')], ...STYLES.map((s) => [naam(s), 'stijl', stijl(s)])]]
    ];
  }

  /* ---------- groot bekijken ---------- */
  function groot([n, , wat, x = {}], breed) {
    const vak = h('div', { class: 'aitk-groot' }), kop = h('h3', { text: n }), sluit = h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Sluiten', onclick: closeDialog }));
    if (x.tpl) { vak.classList.add('tpl'); vak.append(...[['site_theme', 'Kleurenschema'], ['profile_theme', 'Profiel'], ['music_skin', 'Muziek'], ['chat_bubble', 'Chatwolk'], ['sidebar_anim', 'Zijbalk'], ['sparks_badge', 'Badge'], ['profile_border', 'Rand']].map(([c, t]) => { const f = h('figure', { class: 't-' + c }, h('img', { src: TPL + c + '-' + x.tpl + '.webp', alt: '', onerror: () => f.remove() }), h('figcaption', { text: t })); return f; })); return openDialog(kop, vak, sluit); }
    let nr = 0; const teken = async (t) => { const m = ++nr, c = await wat(breed ? 1200 : 900, breed ? 750 : 900, t).catch(() => null); if (m === nr && c) vak.replaceChildren(c); };
    let seg = null; if (x.plek) { const nu = tijdVan(x.plek); seg = h('div', { class: 'mod-seg', role: 'group', 'aria-label': 'Moment van de dag' }, ...Object.keys(TIJD).map((t) => h('button', { type: 'button', class: 'mod-seg-b' + (t === nu ? ' on' : ''), 'aria-pressed': String(t === nu), text: naam(t), onclick: (e) => { [...seg.children].forEach((b) => { const aan = b === e.currentTarget; b.classList.toggle('on', aan); b.setAttribute('aria-pressed', String(aan)); }); teken(t); } }))); }
    openDialog(...[kop, vak, seg, sluit].filter(Boolean)); teken();
  }

  /* ---------- de pagina ---------- */
  return function pagina() {
    let deel = 'sjablonen', zoek = '', toon = 0, rij = [], bezig = false;
    const box = h('div', { class: 'aitk' }), tabs = h('div', { class: 'aitk-tabs', role: 'tablist', 'aria-label': 'Soort' }), uit = h('p', { class: 'hint' }), net = h('div', { class: 'aitk-net' }), eind = h('div', { class: 'aitk-eind' });
    const veld = h('input', { class: 'inp', type: 'search', placeholder: 'Zoeken, bijvoorbeeld vuurwerk', 'aria-label': 'Zoeken in alle tekeningen', oninput: () => { zoek = veld.value.trim().toLowerCase(); verf(); } });
    const volgende = async () => {   // een voor een, zodat de pagina soepel blijft
      if (bezig) return; bezig = true;
      while (rij.length) { const t = rij.shift(); if (!t.isConnected || !t._in || t.firstChild) continue; const [W, H] = t._b ? [360, 225] : [220, 220]; try { const c = await t._w(W, H); if (t._in && c) t.replaceChildren(c); } catch { t.classList.add('leeg'); } await new Promise((r) => setTimeout(r)); }
      bezig = false;
    };
    // de marge telt alleen vanaf het vak dat zelf scrolt, dus dat zoeken we op zodra de pagina er staat
    let oog, onder; const kijkers = () => { let root = box.parentElement; while (root && !/auto|scroll/.test(getComputedStyle(root).overflowY)) root = root.parentElement; if (root === document.body || root === document.documentElement) root = null;
    oog = new IntersectionObserver((l) => { for (const e of l) { const t = e.target; t._in = e.isIntersecting; if (t._in) { if (!t.firstChild) rij.push(t); } else t.replaceChildren(); } volgende(); }, { root, rootMargin: '300px' });
    onder = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting) && toon < alles.length) meer(); }, { root, rootMargin: '600px' }); };
    const tegel = (it, breed) => {
      const pl = h('span', { class: 'aitk-pl' }); if (typeof it[2] === 'string') pl.append(h('img', { src: it[2], alt: '', loading: 'lazy' })); else { pl._w = it[2]; pl._b = breed; oog.observe(pl); }
      return h('button', { type: 'button', class: 'aitk-t' + (breed ? '' : ' vk'), onclick: () => groot(it, breed) }, pl, h('span', { class: 'aitk-n', text: it[0] }));
    };
    const past = (it) => zoek.split(/\s+/).every((w) => (it[0] + ' ' + it[1]).toLowerCase().includes(w));
    let alles = []; const meer = () => { const n = alles.slice(toon, toon + 48); toon += n.length; net.append(...n.map(([it, b]) => tegel(it, b))); eind.hidden = toon >= alles.length; onder.unobserve(eind); if (!eind.hidden) onder.observe(eind); };   // opnieuw kijken: staat het eind dan nog in beeld, dan komt er vanzelf meer
    function verf() {
      const g = L.find((x) => x[0] === deel);
      tabs.replaceChildren(...L.map((x) => { const n = zoek ? x[4].filter(past).length : x[4].length; return h('button', { type: 'button', role: 'tab', class: 'mod-seg-b' + (x[0] === deel ? ' on' : ''), 'data-k': x[0], 'aria-selected': String(x[0] === deel), onclick: () => { deel = x[0]; verf(); tabs.querySelector('.on')?.focus({ preventScroll: true }); } }, x[1], h('i', { text: String(n) })); }));
      const o = tabs.querySelector('.on'); if (o) tabs.scrollLeft = o.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - o.offsetWidth) / 2;   // telefoon: het gekozen deel in beeld
      if (zoek && !g[4].some(past)) { const an = L.find((x) => x[4].some(past)); if (an && veld === document.activeElement) { deel = an[0]; return verf(); } }   // niets in dit deel: ga naar het deel waar het wel staat
      oog.disconnect(); rij = []; net.replaceChildren(); net.classList.toggle('vk', !g[3]); toon = 0; alles = g[4].filter(past).map((it) => [it, g[3]]);
      uit.textContent = alles.length ? g[2] : 'Niets gevonden. De AI kan het dan nog niet uit de eigen tekeningen halen.'; meer();
    }
    const start = new IntersectionObserver(async (l) => {
      if (!l.some((e) => e.isIntersecting)) return; start.disconnect(); uit.textContent = 'Laden…';
      try { L ||= await lijsten(); if (!oog) kijkers(); verf(); } catch { uit.textContent = 'Laden mislukte.'; box.append(h('button', { class: 'ghost sm', type: 'button', text: 'Opnieuw', onclick: (e) => { e.currentTarget.remove(); start.observe(box); } })); }
    }); start.observe(box);
    box.append(veld, tabs, uit, net, eind); return box;
  };
}
