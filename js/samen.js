import { _t } from './i18n.js?v=1.0.115';
import { zeker } from './zeker.js?v=1.0.43';
/* =====================  Sparks -> Maken: samen ontwerpen (v2.2.307 pb352)  =====================
   Een ontwerp delen met vrienden en er tegelijk aan werken. De server (lib/samen352.js) bewaart het ontwerp in losse stukjes met een sleutel:
     m:naam (gegevens) · v:instelling · e:onderdeel · p:vlak (de tekening) · l:vlak:laag · a:vlak (een plaatje zonder lagen) · x:pv (klein voorbeeld voor de pagina Maken)
   Elke seconde kijkt deze browser welke stukjes hier veranderd zijn (s.base = hoe ze bij de laatste keer waren) en stuurt die op; wat een ander veranderde komt terug en gaat meteen
   in de editor. Veranderen twee mensen hetzelfde stukje, dan telt wie het laatst was. Terwijl je sleept of tekent gebeurt er niets, zodat er niets onder je handen verspringt.
   Alles wat van een ander komt wordt eerst schoongemaakt (schoonV, schoonLaag). De editor zelf zit in app.js (crStudio), de tekenstudio in studio.js. */

const MENS = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.5c.6-3.6 3-5.6 6.2-5.6s5.6 2 6.2 5.6M16 5a3.2 3.2 0 0 1 0 6.1M18.2 14.6c1.7.8 2.7 2.4 3 4.9"/></svg>';
const META = ['name', 'description', 'rarity', 'tier', 'price', 'remix', 'remixOf', 'remixName', 'remixMaker'];
const KLEUR = ['#a78bfa', '#34d399', '#f472b6', '#fbbf24', '#38bdf8', '#fb923c'];
const BEELD = /^data:image\/(png|webp);base64,/, LID = /^[A-Za-z0-9_-]{1,40}$/;

export function createSamen(D) {
  const { h, I, CR, S, toast, soft, pbCall, studio, avatar, accepted, otherId, otherName, crFrom, crData, crSlots, elClean, ANIM, ART_URL, nlNum } = D;
  const call = (action, x) => pbCall('/api/shop-samen', { action, ...x });
  const kn = (cls, text, onclick, x) => h('button', { class: cls, type: 'button', text, onclick, ...(x || {}) });
  const wieIs = (d, u) => d.members.find(m => m.uid === u) || { uid: u, name: _t('Onbekend') };
  const kleur = (d, u) => KLEUR[Math.max(0, d.members.findIndex(m => m.uid === u)) % KLEUR.length];
  const mee = (d) => d.members.filter(m => m.state !== 'ask');

  /* ---------- de lijst (pagina Maken) ---------- */
  // CR.samen: null = nog niet geladen, { off: true } = de server kan het (nog) niet
  let laadP = null;
  function laad(opnieuw) {
    if (CR.samen && !opnieuw) return Promise.resolve(CR.samen);
    return laadP || (laadP = call('list').then(zet, (e) => { CR.samen = CR.samen || { off: true }; return CR.samen; }).finally(() => { laadP = null; }));
  }
  const kaal = new Map();   // ontwerp -> { at, data, urls }: het voorbeeld op het kaartje
  async function zet(r) {
    if (!Array.isArray(r?.designs)) return (CR.samen = { off: true });
    for (const d of r.designs) {
      const had = kaal.get(d.id); if (had && had.at === d.at + ':' + d.rev) { d.data = had.data; continue; }
      had?.urls.forEach(u => URL.revokeObjectURL(u));
      const v = crFrom(d.cat, {}), urls = [], p = d.small || {}, m = {};
      try { schoonV(d.cat, v, p); for (const f of META) if (p['m:' + f]) m[f] = JSON.parse(p['m:' + f]); } catch { /* dan het gewone voorbeeld */ }
      try { const pv = JSON.parse(p['x:pv'] || '{}'); for (const [k] of crSlots(d.cat)) if (pv[k]) { const a = await plaat(pv[k]); if (a) { v[k] = a; urls.push(a.u); } } } catch { /* zonder tekening */ }
      d.data = crData(d.cat, v); d.meta = m; kaal.set(d.id, { at: d.at + ':' + d.rev, data: d.data, urls });
    }
    for (const [id, x] of kaal) if (!r.designs.some(d => d.id === id)) { x.urls.forEach(u => URL.revokeObjectURL(u)); kaal.delete(id); }
    return (CR.samen = r);
  }

  /* ---------- schoonmaken wat van een ander komt ---------- */
  const lees = (t) => { if (typeof t !== 'string') return null; try { return JSON.parse(t); } catch { return null; } };
  const num = (x, a, b, d) => typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d;
  // instellingen en onderdelen: door dezelfde zeef als een ontwerp uit de shop
  function schoonV(cat, v, parts) {
    const o = { ...v, el: { ...(v.el || {}) } }, ks = [], ids = [], slots = new Set(crSlots(cat).map(x => x[0]));
    for (const [key, t] of Object.entries(parts)) {
      const k = key.slice(2); if (slots.has(k)) continue;
      if (key.startsWith('v:') && k !== 'el') { if (Object.hasOwn(v, k)) { ks.push(k); if (t === null) delete o[k]; else o[k] = lees(t); } }
      else if (key.startsWith('e:')) { ids.push(k); const x = lees(t); if (x && typeof x === 'object') { const { art, ...rest } = x; o.el[k] = rest; } else delete o.el[k]; }
    }
    if (!ks.length && !ids.length) return false;
    const c = { ...o }; for (const k of slots) delete c[k];
    const goed = crFrom(cat, crData(cat, c)), el = elClean(cat, o.el) || {};
    for (const k of ks) v[k] = goed[k];
    v.el = v.el || {}; for (const id of ids) if (el[id]) v.el[id] = el[id]; else delete v.el[id];
    return true;
  }
  async function blob(u) { if (typeof u !== 'string' || !BEELD.test(u)) return null; try { return await (await fetch(u)).blob(); } catch { return null; } }
  async function doek(u, w, hh) {
    const b = await blob(u); if (!b) return null;
    try { const bm = await createImageBitmap(b), c = studio().mkCanvas(w || Math.min(4096, bm.width), hh || Math.min(4096, bm.height)); c.getContext('2d').drawImage(bm, 0, 0, w || bm.width, hh || bm.height); bm.close?.(); return c; } catch { return null; }
  }
  // een plaatje zonder lagen: { u: PNG of een adres van onze opslag, f, fps, a, s }
  async function plaat(a) {
    if (!a || typeof a !== 'object') return null;
    let b = ART_URL.test(a.u) ? null : await blob(a.u); if (b?.type === 'image/webp') { const c = await doek(a.u); b = c && await studio().toBlob(c); } if (!b && !ART_URL.test(a.u)) return null;
    return { u: b ? URL.createObjectURL(b) : a.u, f: Math.round(num(a.f, 1, 24, 1)), fps: Math.round(num(a.fps, 1, 24, 8)), a: ANIM.includes(a.a) ? a.a : 'geen', s: num(a.s, 1, 20, 4), ...(a.m === 'mee' ? { m: 'mee', r: studio().FIT.includes(a.r) ? a.r : 'gat' } : {}) };
  }
  const schoonO = (o) => {
    if (!o || typeof o !== 'object' || !['tekst', 'sticker', 'vorm', 'vak', 'foto'].includes(o.t)) return undefined;
    const r = {};
    for (const [k, x] of Object.entries(o).slice(0, 60)) {
      if (!/^[a-zA-Z][a-zA-Z0-9]{0,11}$/.test(k)) continue;
      if (typeof x === 'boolean') r[k] = x; else if (typeof x === 'number' && Number.isFinite(x)) r[k] = Math.min(20000, Math.max(-20000, x));
      else if (typeof x === 'string' && (k === 'txt' || k === 'emoji' || /^[#\w .,%()"'-]*$/.test(x))) r[k] = x.slice(0, 200);
    }
    return ['x', 'y', 'w', 'h'].every(k => typeof r[k] === 'number') ? r : undefined;
  };
  const schoonL = (l) => { const o = schoonO(l.obj); return { name: String(l.name || '').slice(0, 40), visible: l.visible !== false, opacity: num(l.opacity, 0, 1, 1), anim: ANIM.includes(l.anim) ? l.anim : 'geen', as: num(l.as, .5, 20, 3),
    ...(l.locked === true ? { locked: true } : {}), ...(l.auto === true ? { auto: true } : {}), ...(o ? { obj: o } : {}) }; };
  const schoonP = (p) => { const w = Math.round(num(p?.w, 8, 4096, 0)), hh = Math.round(num(p?.h, 8, 4096, 0)); if (!w || !hh) return null;
    return { w, h: hh, px: p.px === true, grid: Math.round(num(p.grid, 0, 64, 0)), fps: Math.round(num(p.fps, 1, 24, 8)), a: ANIM.includes(p.a) ? p.a : 'geen', s: num(p.s, 1, 20, 4), ...(p.m === 'mee' ? { m: 'mee' } : {}), ...(studio().FIT.includes(p.r) ? { r: p.r } : {}),
      n: Math.round(num(p.n, 1, 24, 1)), order: (Array.isArray(p.order) ? p.order : []).filter(x => typeof x === 'string' && LID.test(x)).slice(0, 200) }; };

  /* ---------- hoe het ontwerp er nu uitziet: sleutel -> kenmerk ---------- */
  const som = new WeakMap();   // canvas -> kenmerk van de pixels ('' = leeg)
  function pixels(c) {
    let t = som.get(c); if (t !== undefined) return t;
    const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let a = 2166136261, vol = 0;
    for (let i = 0; i < d.length; i++) { const q = d[i]; if (q >>> 24) vol = 1; a = Math.imul(a ^ q, 16777619); a ^= a >>> 15; }
    t = vol ? c.width + 'x' + c.height + ':' + (a >>> 0) : ''; som.set(c, t); return t;
  }
  let fotoN = 0; const foto = new WeakMap(), fotoId = (c) => { if (!foto.has(c)) foto.set(c, ++fotoN); return foto.get(c); };
  const lmeta = (l) => ({ name: l.name || '', visible: l.visible !== false, opacity: l.opacity ?? 1, anim: l.anim || 'geen', as: l.as ?? 3, ...(l.locked ? { locked: true } : {}), ...(l.auto ? { auto: true } : {}), ...(l.obj ? { obj: l.obj } : {}) });
  const pmeta = (P) => ({ w: P.w, h: P.h, px: !!P.px, fps: P.fps, a: P.a, s: P.s, ...(P.m === 'mee' ? { m: 'mee' } : {}), ...(P.r ? { r: P.r } : {}), n: P.frames.length, order: P.layers.map(l => l.id) });
  const kopT = (P) => JSON.stringify(pmeta(P));
  function stand(E, stus, base) {
    const uit = new Map(), slots = new Set(crSlots(E.cat).map(x => x[0]));
    for (const f of META) if (E[f] !== undefined && E[f] !== '' && E[f] !== null) uit.set('m:' + f, JSON.stringify(E[f]));
    for (const [k, x] of Object.entries(E.v)) if (k !== 'el' && !slots.has(k) && x !== undefined) uit.set('v:' + k, JSON.stringify(x));
    for (const [id, x] of Object.entries(E.v.el || {})) { const t = JSON.stringify(x); if (x && t !== '{}') uit.set('e:' + id, t); }
    for (const k of slots) {
      const api = stus?.[k], P = api?.P || E.proj?.[k];
      if (!P) { const a = E.v[k]; if (a?.u) uit.set('a:' + k, a.u + JSON.stringify([a.f, a.fps, a.a, a.s, a.m, a.r])); continue; }
      for (const lid of api?.vuil() || []) for (const f of P.frames) { const c = f.cells.get(lid); if (c) som.delete(c); }
      const ls = P.layers.map(l => [l, l.obj ? '' : P.frames.map(f => { const c = f.cells.get(l.id); return c ? pixels(c) : ''; }).join()]);
      if (!base?.has('p:' + k) && ls.every(([l, t]) => !l.obj && !t.replace(/,/g, ''))) continue;   // een leeg vlak waar nog niemand iets mee deed
      uit.set('p:' + k, kopT(P));
      for (const [l, t] of ls) uit.set('l:' + k + ':' + l.id, JSON.stringify(lmeta(l)) + '|' + t + '|' + (l.obj && l._img ? fotoId(l._img) : ''));
    }
    return uit;
  }
  // wat er veranderd is: sleutel -> nieuw kenmerk (undefined = weg)
  function anders(nu, base) {
    const w = new Map(); for (const [k, t] of nu) if (base.get(k) !== t) w.set(k, t);
    for (const k of base.keys()) if (!nu.has(k)) w.set(k, undefined);
    return w;
  }
  const leesB = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  const dataUrl = async (c) => leesB(await studio().toBlob(c));
  /* v2.2.317: de server neemt hoogstens 3 MB per stukje. Een grote foto is als PNG al gauw meer: dan gaat hij als webp, en past hij nog niet (of kan deze browser geen webp maken)
     dan kleiner. max = hoeveel tekens het mag zijn, f = aantal frames naast elkaar (die moeten even breed blijven). */
  const LICHT = 500000, STUK = 2700000, RONDE = 2800000;
  const webp = (c, q) => new Promise((res) => { const t = setTimeout(() => res(null), 4000); try { c.toBlob((b) => { clearTimeout(t); res(b?.type === 'image/webp' ? b : null); }, 'image/webp', q); } catch { clearTimeout(t); res(null); } });
  async function beeld(c, max, f = 1) {
    let u = await dataUrl(c); if (u.length <= Math.min(LICHT, max)) return u;
    for (let k = 1; k > .05; k *= .75) {
      let d = c;
      if (k < 1) { const w = Math.max(1, Math.round(c.width / f * k)) * f, hh = Math.max(1, Math.round(c.height * k)); d = studio().mkCanvas(w, hh); const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, hh); u = await dataUrl(d); }
      const b = await webp(d, .92); if (b) { const t = await leesB(b); if (t.length < u.length) u = t; }
      if (u.length <= max) return u;
    }
    return u;
  }
  // het pakket in porties (lijstjes sleutels), zodat het ook met traag internet aankomt. los = elk zwaar stuk apart: dan houdt een te groot stuk de rest niet tegen
  const zwaar = (put, k) => /^[la]:/.test(k) && !!put[k];
  function porties(put, ks, los) {
    const uit = [ks.filter(k => !zwaar(put, k))]; let n = uit[0].reduce((a, k) => a + (put[k]?.length || 0), 0);
    for (const k of ks) { if (!zwaar(put, k)) continue; if (uit.at(-1).length && (los || n + put[k].length > RONDE)) { uit.push([]); n = 0; } uit.at(-1).push(k); n += put[k].length; }
    return uit;
  }
  // één portie; de volgorde van de lagen noemt alleen lagen die er al zijn (heeft) of nu meegaan, en gaat dus met elke portie lagen mee
  function portie(put, ks, heeft) {
    const o = {}; for (const k of ks) o[k] = put[k];
    for (const k of ks) if (k[0] === 'l') { const q = 'p:' + k.slice(2, k.indexOf(':', 2)); if (put[q]) o[q] = put[q]; }
    for (const k of Object.keys(o)) if (k[0] === 'p' && o[k]) { const q = JSON.parse(o[k]); q.order = q.order.filter(id => { const l = 'l:' + k.slice(2) + ':' + id; return l in o || heeft(l); }); o[k] = JSON.stringify(q); }
    return o;
  }
  // de veranderde stukjes klaarmaken om te versturen (eerst alles vastpakken, dan pas rustig omzetten: intussen mag je doortekenen)
  async function pak(E, stus, w) {
    const put = {}, werk = [];
    for (const [key, t] of w) {
      if (t === undefined) { put[key] = null; continue; }
      const s = key[0], k = key.slice(2);
      if (s === 'm') put[key] = JSON.stringify(E[k]);
      else if (s === 'v') put[key] = JSON.stringify(E.v[k]);
      else if (s === 'e') put[key] = JSON.stringify(E.v.el[k]);
      else if (s === 'p') { const P = stus?.[k]?.P || E.proj[k]; put[key] = JSON.stringify({ ...pmeta(P), grid: P.grid || 0 }); }
      else if (s === 'a') { const a = { ...E.v[k] }; werk.push(async () => { if (a.u.startsWith('blob:')) { const im = await createImageBitmap(await (await fetch(a.u)).blob()), c = studio().mkCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); a.u = await beeld(c, STUK, a.f || 1); } put[key] = JSON.stringify({ u: a.u, f: a.f, fps: a.fps, a: a.a, s: a.s, m: a.m, r: a.r }); }); }
      else if (s === 'l') {
        const i = k.indexOf(':'), P = stus?.[k.slice(0, i)]?.P || E.proj[k.slice(0, i)], l = P.layers.find(q => q.id === k.slice(i + 1)), o = JSON.parse(JSON.stringify(lmeta(l)));
        const img = l.obj && l._img ? studio().clone(l._img) : null, cells = l.obj ? [] : P.frames.map(f => { const c = f.cells.get(l.id); return c && pixels(c) ? studio().clone(c) : null; });
        werk.push(async () => { if (img) o.img = await beeld(img, STUK); if (cells.length) { const max = Math.floor(STUK / Math.max(1, cells.filter(Boolean).length)); o.cells = await Promise.all(cells.map(c => c ? beeld(c, max) : '')); } put[key] = JSON.stringify(o); });
      }
    }
    await Promise.all(werk.map(f => f()));
    return put;
  }
  // een klein voorbeeld van elke tekening (het eerste beeldje) voor de kaartjes
  async function klein(E) {
    const o = {};
    for (const [k] of crSlots(E.cat)) {
      const a = E.v[k]; if (!a?.u || k[0] === '~') continue;
      try { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = a.u; await im.decode(); const w = im.naturalWidth / (a.f || 1), z = Math.min(1, 260 / w, 380 / im.naturalHeight), c = studio().mkCanvas(Math.max(1, Math.round(w * z)), Math.max(1, Math.round(im.naturalHeight * z)));
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, im.naturalHeight, 0, 0, c.width, c.height); o[k] = { u: await dataUrl(c), f: 1, a: a.a, s: a.s }; } catch { /* dan zonder */ }
    }
    let t = JSON.stringify(o); if (t.length > 380000) t = JSON.stringify(Object.fromEntries(Object.entries(o).slice(0, 1))); return t.length > 380000 ? '{}' : t;
  }

  /* ---------- wat een ander veranderde in het ontwerp zetten ---------- */
  // s = de sessie (of null bij het openen). Geeft terug wat er opnieuw getekend moet worden.
  async function verwerk(E, parts, s) {
    const slots = new Set(crSlots(E.cat).map(x => x[0])), lagen = new Map(), kop = new Map(), art = new Map(), stus = () => s?.X.stus() || {};
    const pvan = (k) => stus()[k]?.P || E.proj[k] || null;
    for (const [key, t] of Object.entries(parts)) {
      const s1 = key[0], k = key.slice(2);
      if (s1 === 'p' && slots.has(k)) kop.set(k, t === null ? null : schoonP(lees(t)) || undefined);
      if (s1 === 'a' && slots.has(k)) art.set(k, t === null ? null : await plaat(lees(t)));
    }
    await Promise.all(Object.entries(parts).map(async ([key, t]) => {
      if (key[0] !== 'l') return; const q = key.slice(2), i = q.indexOf(':'), k = q.slice(0, i), id = q.slice(i + 1); if (!slots.has(k) || !LID.test(id)) return;
      const P = kop.get(k) || pvan(k); if (!P) return; if (!lagen.has(k)) lagen.set(k, new Map());
      const l = t === null ? null : lees(t); if (!l || typeof l !== 'object') { lagen.get(k).set(id, null); return; }
      const o = schoonL(l); if (l.img) o._img = await doek(l.img); if (o.obj?.t === 'foto' && !o._img) delete o.obj;
      o.cells = o.obj ? [] : await Promise.all((Array.isArray(l.cells) ? l.cells : []).slice(0, 24).map(u => u ? doek(u, P.w, P.h) : null));
      lagen.get(k).set(id, o);
    }));
    if (s) for (let n = 0; s.X.bezig() && !s.uit; n++) await new Promise(r => setTimeout(r, 120));
    if (s?.uit) return null;
    // wat je intussen zelf veranderde en nog niet verstuurd is, wint
    const nu = s ? stand(E, stus(), s.base) : null, eigen = s ? anders(nu, s.base) : new Map(), mag = (key) => !eigen.has(key);
    const uit = { v: false, m: false, slots: new Set(), leeg: new Set(), nieuw: new Map() };
    if (s) s.X.voor();
    const vs = {}; for (const [k, t] of Object.entries(parts)) if (/^[ve]:/.test(k) && mag(k)) vs[k] = t;
    if (Object.keys(vs).length) uit.v = schoonV(E.cat, E.v, vs);
    for (const f of META) { const key = 'm:' + f; if (!(key in parts) || !mag(key)) continue; const x = lees(parts[key]); uit.m = true;
      if (f === 'price') { if (typeof x === 'number' && x >= 0) E.price = Math.floor(x); } else if (f === 'remix') E.remix = x !== false; else E[f] = typeof x === 'string' ? x.slice(0, f === 'description' ? 240 : 40) : f === 'rarity' || f === 'tier' ? E[f] : ''; }
    for (const [k, a] of art) if (mag('a:' + k) && !pvan(k)) { if (a) E.v[k] = a; else delete E.v[k]; uit.slots.add(k); }
    const st = studio();
    for (const k of new Set([...kop.keys(), ...lagen.keys()])) {
      const q = kop.get(k), ls = lagen.get(k) || new Map(); let P = pvan(k); uit.slots.add(k);
      if (q === null) { if (mag('p:' + k)) { uit.nieuw.set(k, null); continue; } }
      const vers = !P || q && (q.w !== P.w || q.h !== P.h || q.px !== !!P.px), blanco = P && s && !s.base.has('p:' + k);
      if (vers) { if (!q) continue; P = { w: q.w, h: q.h, px: q.px, grid: q.grid, layers: [], frames: [] }; uit.nieuw.set(k, P); }
      if (q && (vers || mag('p:' + k))) { Object.assign(P, { fps: q.fps, a: q.a, s: q.s, m: q.m, r: q.r }); while (P.frames.length < q.n) P.frames.push({ cells: new Map() }); if (P.frames.length > q.n) { P.frames.length = q.n; uit.leeg.add(k); } }
      if (!P.frames.length) P.frames.push({ cells: new Map() });
      const weg = (l) => { P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); uit.leeg.add(k); };
      if (blanco && !vers) for (const l of [...P.layers]) if (!l.obj && P.frames.every(f => { const c = f.cells.get(l.id); return !c || !pixels(c); })) weg(l);   // jouw nog lege vlak: dat van de ander komt ervoor in de plaats
      for (const [id, o] of ls) {
        if (!vers && !mag('l:' + k + ':' + id)) continue;
        let l = P.layers.find(x => x.id === id); if (!o) { if (l) weg(l); continue; }
        const { cells, _img, ...meta } = o; if (!l) { l = { id }; P.layers.push(l); }
        for (const x of ['locked', 'auto', 'obj']) if (!(x in meta)) delete l[x];
        Object.assign(l, meta);
        if (l.obj) { l._img = _img || undefined; try { st.renderObj(l, P.w, P.h); } catch { delete l.obj; l._c = undefined; } }
        if (!l.obj) { l._c = undefined; l._img = undefined; P.frames.forEach((f, i) => { if (cells[i]) f.cells.set(id, cells[i]); else f.cells.delete(id); }); }
      }
      const vol = q?.order || lees(parts['p:' + k])?.order;
      if (vol && (vers || mag('p:' + k))) { const plek = new Map(P.layers.map((l, i) => { const j = vol.indexOf(l.id); return [l, j < 0 ? 1e4 + i : j]; })); P.layers.sort((a, b) => plek.get(a) - plek.get(b)); }
      if (!P.layers.length) P.layers.push(st.newLayer(_t('Laag 1')));
      st.objSync(P);
    }
    if (!s) { for (const [k, P] of uit.nieuw) if (P) E.proj[k] = P; else delete E.proj[k]; for (const k of uit.slots) if (E.proj[k]) { const a = await st.artFrom(E.proj[k]); if (a) E.v[k] = a; else delete E.v[k]; } }
    else {
      await s.X.na(uit);
      const na = stand(E, stus(), new Map([...s.base, ...[...kop].filter(([, q]) => q).map(([k]) => ['p:' + k, ''])]));
      // hetzelfde stukje intussen hier veranderd: jouw versie moet er dan altijd nog heen, ook als je hem terugdraait naar hoe hij was ('?' is nooit gelijk)
      for (const key of Object.keys(parts)) if (!mag(key) && key !== 'x:pv') s.base.set(key, '?');
      for (const [key, t] of Object.entries(parts)) { if (!mag(key)) continue; if (key[0] === 'p' && t !== null) { const q = kop.get(key.slice(2)); if (q) { const { grid, ...x } = q; s.base.set(key, JSON.stringify({ w: x.w, h: x.h, px: x.px, fps: x.fps, a: x.a, s: x.s, ...(x.m ? { m: x.m } : {}), ...(x.r ? { r: x.r } : {}), n: x.n, order: x.order })); } continue; }
        if (na.has(key)) s.base.set(key, na.get(key)); else s.base.delete(key); }
    }
    return uit;
  }

  /* ---------- een sessie: de editor staat open met een gedeeld ontwerp ----------
     X (van crStudio): E, stus(), bezig(), voor() (openstaande stappen vastleggen), na(uit) (opnieuw tekenen), eruit(tekst), plek() (waar je bent), wie(ontwerp) */
  function sessie(X) {
    const E = X.E, s = { X, E, id: E.samen, rev: E.samenRev || 0, d: E.samenD, base: new Map(), uit: false, vlucht: null, laatst: 0, pv: Date.now(), nieuwPv: false, fout: 0, stil: '' };
    s.base = stand(E, X.stus(), null); for (const k of E.samenOpen || []) s.base.delete(k); delete E.samenOpen;   // (wat bij het delen nog niet aankwam)
    const wacht = () => (document.hidden ? 15000 : s.d?.who.length ? 1900 : 5000);
    async function ronde(slot) {
      const w = anders(stand(E, X.stus(), s.base), s.base), sein = [...w.keys()].join();
      const dicht = s.stil && s.stil === sein; if (!dicht) s.stil = '';
      const put = w.size && !dicht ? await pak(E, X.stus(), w) : {};
      if (Object.keys(put).length) s.nieuwPv = true;
      if (s.nieuwPv && (slot || Date.now() - s.pv > 20000)) { if (X.kunst) await X.kunst(); put['x:pv'] = await klein(E); s.nieuwPv = false; s.pv = Date.now(); }
      let r = null, net = null, te = null, rev = s.rev; s.at = X.plek(); const terug = {}, weg = (k) => { const t = w.get(k); if (t === undefined) s.base.delete(k); else s.base.set(k, t); };
      const por = porties(put, Object.keys(put)), open = new Set(Object.keys(put));
      while (por.length) {
        const ks = por.shift(), deel = portie(put, ks, (k) => s.base.has(k));
        try { r = await call('sync', { id: s.id, since: rev, put: deel, at: s.at, ...(slot && !por.length ? { bye: true } : {}) }); }
        catch (e) {
          if (e?.status === 404) { klaar(); if (!slot) X.eruit(_t('Dit ontwerp wordt niet meer met je gedeeld.')); return true; }
          if (e?.status !== 400 || !ks.length) { net = e; break; }
          if (ks.length > 1 && ks.some(k => zwaar(put, k))) por.unshift(...porties(put, ks, true).filter(x => x.length)); else te = e;   // dit stuk wil de server niet: de rest gaat gewoon door
          continue;
        }
        rev = r.rev; Object.assign(terug, r.parts);
        for (const k of Object.keys(deel)) if (k[0] !== 'p' || deel[k] === put[k]) { open.delete(k); if (w.has(k)) weg(k); }
      }
      if (te && !slot) { s.stil = [...w.keys()].filter(k => open.has(k)).join(); s.waarom = _t('Niet alles kon worden gedeeld: {0}', te.message); if (!/ingestuurd/.test(te.message || '')) toast(s.waarom); }
      if (net || te && (slot || !r)) { if (!slot && Object.keys(terug).length) await verwerk(E, terug, s); s.rev = rev; if (net || slot) throw net || te; s.laatst = Date.now(); X.wie(s.d, s.waarom); return false; }
      s.fout = 0; s.laatst = Date.now(); const voor = s.d; s.d = E.samenD = r.design;
      if (!slot && r.design.closed) { klaar(); X.eruit(_t('Dit ontwerp is ingestuurd. Je kunt het weer aanpassen als het wordt afgekeurd of ingetrokken.')); return true; }
      if (!slot && Object.keys(terug).length) await verwerk(E, terug, s);
      s.rev = rev;   // pas nu: ging het verwerken mis, dan halen we het de volgende keer nog eens op
      if (!s.uit) { for (const x of r.design.who) if (!voor?.who.some(y => y.uid === x.uid)) soft(_t('{0} doet nu mee', wieIs(r.design, x.uid).name)); X.wie(r.design, s.stil && s.waarom); }
      return !w.size || !dicht;
    }
    function tik() {
      if (s.uit || s.vlucht || X.bezig() || s.fout && Date.now() - s.laatst < Math.min(20000, 3000 * s.fout)) return;
      if (Date.now() - s.laatst < wacht() && X.plek() === s.at && !anders(stand(E, X.stus(), s.base), s.base).size) return;
      s.vlucht = ronde(false).catch(() => { s.fout++; s.laatst = Date.now(); X.wie(s.d, true); }).finally(() => { s.vlucht = null; });
    }
    const klok = setInterval(tik, 900);
    const klaar = () => { s.uit = true; clearInterval(klok); };
    s.nu = () => { s.laatst = 0; tik(); };
    // stoppen: het laatste stukje nog versturen. false = dat lukte niet
    s.stop = async () => { if (s.uit) return true; klaar(); try { await s.vlucht; } catch {} let t; try { return await Promise.race([ronde(true), new Promise((_, rej) => { t = setTimeout(() => rej(new Error('traag')), 30000); })]); } catch { return false; } finally { clearTimeout(t); } };
    s.weg = klaar; setTimeout(tik, 50);
    return s;
  }

  // een gedeeld ontwerp ophalen voor de editor
  async function openen(d) {
    const r = await call('sync', { id: d.id, since: 0, at: '' }), E = { cat: r.design.cat, v: crFrom(r.design.cat, {}), proj: {}, name: '', description: '', samen: d.id, samenRev: r.rev, samenD: r.design };
    if (r.design.closed) throw new Error(_t('Dit ontwerp is ingestuurd. Je kunt het weer aanpassen als het wordt afgekeurd of ingetrokken.'));
    E.v.el = E.v.el || {}; await verwerk(E, r.parts, null);
    return E;
  }
  // een eigen ontwerp gaan delen (E = wat er in de editor staat)
  async function delen(E, stus) {
    const w = stand(E, stus, null), parts = await pak(E, stus, w); parts['x:pv'] = await klein(E);
    const por = porties(parts, Object.keys(parts)), een = portie(parts, por[0], () => false), r = await call('make', { cat: E.cat, name: E.name || '', parts: een });
    E.samen = r.design.id; E.samenRev = r.design.rev; E.samenD = r.design; CR.samen = null;
    E.samenOpen = Object.keys(parts).filter(k => een[k] !== parts[k]);   // de rest gaat meteen daarna, als de sessie begint
  }

  /* ---------- het venster: wie doet er mee, en wie krijgt wat ---------- */
  // o = { d: ontwerp of null (nog niet gedeeld), maak(): eerst delen, na(d): veranderd, waar(at): waar iemand is, sluit(), stop(): ophouden met delen }
  function venster(o) {
    const box = h('div', { class: 'sam' }); let d = o.d, bezig = false, zelf = null;
    const doe = async (fn) => { if (bezig) return; bezig = true; teken(); try { const r = await fn(); if (r?.design) { d = r.design; o.na(d); } } catch (e) { toast(e?.message || _t('Dat lukte niet.')); } bezig = false; teken(); };
    const ik = S.me.uid, max = () => d?.max ?? CR.samen?.max ?? 1;
    function mensen() {
      if (!d) return null;
      return h('ul', { class: 'sam-l' }, ...d.members.map(m => {
        const nu = m.uid === ik ? { at: '' } : d.who.find(x => x.uid === m.uid);
        return h('li', { class: 'sam-r' + (nu ? ' nu' : ''), style: '--sam:' + kleur(d, m.uid) }, avatar(m.uid, m.name, 36, true, true),
          h('span', { class: 'sam-n' }, h('b', { text: m.uid === ik ? _t('Jij') : m.name }), h('small', { text: m.state === 'ask' ? _t('Gevraagd, nog geen antwoord') : nu && m.uid !== ik ? o.waar?.(nu.at) || _t('Is nu bezig') : m.state === 'owner' ? _t('Begon dit ontwerp') : _t('Doet mee') })),
          d.mine && m.uid !== ik ? kn('icon-btn sm', '', async () => { if (m.state === 'ask' || await zeker(_t('{0} uit dit ontwerp halen? Jullie verdeling wordt dan weer gelijk.', m.name), _t('Weghalen'))) doe(() => call('kick', { id: d.id, uid: m.uid })); }, { html: I.x, title: _t('Eruit halen'), 'aria-label': _t('{0} eruit halen', m.name), disabled: bezig }) : null);
      }));
    }
    function vragen() {
      if (d && !d.mine) return null;
      const vol = d ? d.members.length - 1 : 0, al = new Set((d?.members || []).map(m => m.uid)), l = accepted().map(f => [otherId(f), otherName(f)]).filter(([u]) => !al.has(u)).sort((a, b) => a[1].localeCompare(b[1])), tier = CR.samen?.tier;
      const hoeveel = h('small', { class: 'hint', text: max() === 1 ? _t('Je kunt met 1 vriend aan een ontwerp werken. Met Infinitum+ zijn dat er 3, met Prime 5.') : tier === 'plus' ? _t('Je kunt met 3 vrienden aan een ontwerp werken, met Prime zijn dat er 5.') : _t('Je kunt met {0} vrienden aan een ontwerp werken.', max()) });
      if (vol >= max()) return h('div', { class: 'sam-v' }, hoeveel);
      const zoek = h('input', { class: 'inp', type: 'search', placeholder: _t('Zoek een vriend…'), 'aria-label': _t('Zoek een vriend…') }), rij = h('div', { class: 'sam-f' });
      const lijst = () => { const q = zoek.value.trim().toLowerCase(), g = l.filter(x => !q || x[1].toLowerCase().includes(q)).slice(0, 40);
        rij.replaceChildren(...(g.length ? g.map(([u, n]) => h('button', { class: 'sam-k', type: 'button', disabled: bezig, title: _t('{0} vragen om mee te werken', n), onclick: () => doe(async () => { if (!d) { d = await o.maak(); if (!d) return null; } return call('invite', { id: d.id, uid: u }); }) }, avatar(u, n, 44, true, true), h('span', { text: n })))
          : [h('p', { class: 'hint', text: l.length ? _t('Niets gevonden.') : al.size > 1 ? _t('Al je vrienden doen al mee.') : _t('Je hebt nog geen vrienden om te vragen.') })])); };
      zoek.oninput = lijst; lijst();
      return h('div', { class: 'sam-v' }, h('h4', { text: d && vol ? _t('Nog iemand vragen') : _t('Wie wil je vragen?') }), l.length > 8 ? zoek : null, rij, hoeveel);
    }
    function verdeling() {
      if (!d || mee(d).length < 2) return null;
      const l = mee(d), R = CR.data?.settings?.royalty ?? 0, n = l.length, pct = (u) => (d.split ? d.split[u] + '%' : n === 3 ? _t('een derde') : Math.round(1000 / n) / 10 + '%').replace('.', ',');
      if (zelf) {
        const som1 = h('small', { class: 'sam-som' }), ok = kn('glow sm', _t('Voorstellen'), () => { const x = Object.fromEntries(Object.entries(zelf)); doe(async () => { const r = await call('split', { id: d.id, split: x }); zelf = null; return r; }); });
        const tel = () => { const t = Object.values(zelf).reduce((a, b) => a + b, 0); som1.textContent = t === 100 ? _t('Samen 100%, klopt.') : t < 100 ? _t('Nog {0}% te verdelen.', 100 - t) : _t('{0}% te veel.', t - 100); som1.classList.toggle('fout', t !== 100); ok.disabled = bezig || t !== 100; };
        const rijen = l.map(m => { const uitv = h('b', { text: zelf[m.uid] + '%' }), i = h('input', { type: 'range', class: 'vol-range', min: 0, max: 100, step: 1, 'aria-label': _t('Deel van {0}', m.uid === ik ? _t('jou') : m.name), value: String(zelf[m.uid]) });
          const kl = () => i.style.setProperty('--p', i.value + '%'); i.oninput = () => { zelf[m.uid] = +i.value; if (l.length === 2) { const a = l.find(x => x !== m).uid; zelf[a] = 100 - zelf[m.uid]; for (const f of ander) f(); } uitv.textContent = i.value + '%'; kl(); tel(); }; kl();
          return [h('label', { class: 'sam-p' }, h('span', { text: m.uid === ik ? _t('Jij') : m.name }), i, uitv), () => { i.value = String(zelf[m.uid]); uitv.textContent = i.value + '%'; kl(); }]; }), ander = rijen.map(x => x[1]);
        tel();
        return h('div', { class: 'sam-v' }, h('h4', { text: _t('Zelf verdelen') }), ...rijen.map(x => x[0]), som1, h('small', { class: 'hint', text: _t('De anderen moeten eerst akkoord geven. Tot dan kan het ontwerp niet worden ingestuurd.') }), h('div', { class: 'sam-a' }, kn('ghost sm', _t('Annuleren'), () => { zelf = null; teken(); }), ok));
      }
      const wacht = d.wait.filter(u => u !== ik).map(u => wieIs(d, u).name), moet = d.wait.includes(ik);
      return h('div', { class: 'sam-v' + (moet ? ' let' : '') }, h('h4', { text: _t('Wie krijgt wat?') }), h('p', { class: 'hint', text: _t('Verkoopt dit ontwerp, dan krijgen jullie samen {0}% van de prijs.', R) + ' ' + (d.split ? _t('Dat verdelen jullie zo:') : _t('Iedereen krijgt daarvan evenveel.')) }),
        h('div', { class: 'sam-d' }, ...l.map(m => h('span', { class: 'sam-dp' + (d.wait.includes(m.uid) ? ' wacht' : ''), style: `--sam:${kleur(d, m.uid)};flex:${Math.max(8, d.split ? d.split[m.uid] : 100 / n)} 1 0` }, h('b', { text: pct(m.uid) }), h('small', { text: m.uid === ik ? _t('Jij') : m.name })))),
        wacht.length ? h('small', { class: 'hint', text: _t('Wacht nog op akkoord van {0}.', wacht.join(', ')) }) : null,
        moet ? h('div', { class: 'sam-a' }, kn('glow sm', _t('Akkoord'), () => doe(() => call('agree', { id: d.id, split: d.split })), { disabled: bezig })) : null,
        d.mine ? h('div', { class: 'sam-a' }, d.split ? kn('ghost sm', _t('Weer gelijk verdelen'), () => doe(() => call('split', { id: d.id, split: null })), { disabled: bezig }) : null,
          kn('ghost sm', d.split ? _t('Verdeling aanpassen') : _t('Zelf verdelen'), () => { const g = Math.floor(100 / n); zelf = Object.fromEntries(l.map((m, i) => [m.uid, d.split ? d.split[m.uid] : i ? g : 100 - g * (n - 1)])); teken(); }, { disabled: bezig })) : null);
    }
    function teken() {
      const f = document.activeElement?.closest?.('.sam-f, .sam-v input[type=search]') && box.contains(document.activeElement);
      box.classList.toggle('bezig', bezig);
      box.replaceChildren(...[h('p', { class: 'hint', text: d ? _t('Jullie zien elkaars wijzigingen binnen een paar tellen. Pas je allebei precies hetzelfde aan, dan telt wie het laatst was.') : _t('Vraag een vriend erbij, dan kunnen jullie tegelijk aan dit ontwerp werken. Het staat dan op de server in plaats van alleen bij jou.') }),
        mensen(), vragen(), verdeling(),
        d ? h('p', { class: 'hint', text: d.mine ? _t('Alleen jij kunt het insturen naar de shop.') : _t('Alleen {0} kan het insturen naar de shop.', wieIs(d, d.owner).name) }) : null,
        d ? h('div', { class: 'sam-a eind' }, d.mine ? kn('ghost sm', _t('Stoppen met delen'), async () => { if (await zeker(_t('Stoppen met delen? Het ontwerp blijft bij jouw concepten; de anderen kunnen er niet meer bij.'), _t('Stoppen'))) o.stop(); }, { disabled: bezig })
          : kn('ghost sm', _t('Eruit stappen'), async () => { if (await zeker(_t('Uit dit ontwerp stappen? Je kunt er dan niet meer bij.'), _t('Eruit stappen'))) o.stop(); }, { disabled: bezig })) : null].filter(Boolean));
      if (f) box.querySelector('button:not(:disabled)')?.focus();
    }
    teken();
    return { el: box, zet: (x) => { d = x; if (!bezig && !zelf && !box.contains(document.activeElement)) teken(); } };
  }

  /* ---------- de pagina Maken: uitnodigingen ---------- */
  function vraagKaart(a, paint) {
    const doe = (yes) => async (ev) => { const b = ev.currentTarget; b.disabled = true; try { await zet(await call('answer', { id: a.id, yes })); if (yes) toast(_t('Je doet mee! Het ontwerp staat nu bij jouw ontwerpen.')); paint(); } catch (e) { toast(e?.message || _t('Dat lukte niet.')); b.disabled = false; } };
    return h('div', { class: 'panel sam-vraag' }, avatar(a.by, a.byName, 44, true, true), h('span', { class: 'sam-n' }, h('b', { text: _t('{0} vraagt of je meewerkt', a.byName) }), h('small', { text: (a.name || _t('Naamloos')) + ' · ' + D.crCat(a.cat).t })),
      h('div', { class: 'sam-a' }, kn('ghost sm', _t('Nee'), doe(false)), kn('glow sm', _t('Meedoen'), doe(true))));
  }
  const weg = async (d) => zet(await call(d.mine ? 'del' : 'leave', { id: d.id }));
  // de knop bovenaan in de editor: wie er nu bezig zijn
  function knop(b, d, fout) {
    const w = d ? d.who : [];
    b.classList.toggle('aan', !!d); b.classList.toggle('uit', !!fout);
    b.replaceChildren(...(w.length ? w.slice(0, 3).map(x => { const a = avatar(x.uid, wieIs(d, x.uid).name, 24, true, true); a.style.setProperty('--sam', kleur(d, x.uid)); a.classList.add('sam-av'); return a; }) : [h('span', { class: 'sam-ic', html: MENS })]), h('span', { class: 'crs-lb', text: _t('Samen') }));
    b.title = typeof fout === 'string' && fout ? fout : fout ? _t('Even geen verbinding. Je wijzigingen worden verstuurd zodra het weer lukt.') : w.length ? w.map(x => wieIs(d, x.uid).name + ': ' + D.waar(d.cat, x.at)).join('\n') : d ? _t('Samen aan dit ontwerp werken') : _t('Samen met vrienden aan dit ontwerp werken');
    b.setAttribute('aria-label', b.title);
  }
  return { laad, openen, delen, sessie, venster, vraagKaart, weg, knop, kleur, wieIs, mee };
}
