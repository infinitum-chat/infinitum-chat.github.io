/* v2.2.296 pb345: de AI verder laten werken aan het ontwerp dat in de editor staat (in plaats van een nieuw ontwerp).
   Een "stand" is hoe een ontwerp er op een moment uitziet: { cat, v (waarden, zonder tekening), k (het tekenvak), P (studio-project of null), ai }.
   ai = { job, v, lvl, prompt (de eerste wens), d0 (de kleuren zoals de AI ze gaf), v0 (wat er toen in de editor kwam) }; null = niet door de AI gemaakt.
   Elke laag die van de AI (of een sjabloon) komt, weet hoe hij gemaakt is: l.ai = { id, i: [soort, eigenschappen], g: [x, y, b, h] }. Zo weet de AI wat er staat,
   en ziet de app na een aanpassing precies welke lagen anders zijn. Wat jij zelf maakte of veranderde, blijft staan zolang de AI dat niet moest aanpassen. */
export function createVerder({ studio, CR_SLOTS, crSlots, crData, crFrom, crTplProj, aiTpl, aiPrep }) {
  const J = JSON.stringify, gelijk = (a, b) => J(a) === J(b), kopie = (o) => (o === undefined ? undefined : JSON.parse(J(o)));
  const vakVan = (cat) => CR_SLOTS[cat][0][0];
  // de waarden als effect-data, zonder de tekeningen
  function kaal(cat, v) {
    const q = { ...v }; for (const [k] of crSlots(cat)) delete q[k];
    return kopie(crData(cat, q));
  }
  // hoe heeft de gebruiker een laag van de AI verplaatst of vergroot? [schaal x, schuif x, schaal y, schuif y] of null
  function schuif(l) {
    const g = l.ai.g, o = l.obj; if (!g || !o) return null;
    if (Math.abs(o.x - g[0]) < .6 && Math.abs(o.y - g[1]) < .6 && Math.abs(o.w - g[2]) < .6 && Math.abs(o.h - g[3]) < .6) return null;
    const a = o.w / (g[2] || 1), b = o.h / (g[3] || 1); return [a, o.x - g[0] * a, b, o.y - g[1] * b];
  }
  const breed = (l, P) => l.ai.g && l.ai.g[2] >= P.w * .9;   // vult de hele breedte: dat is geen los ding op een plek
  // bedekt deze laag van jou het grootste deel van het vlak?
  function vult(l, P) {
    if (l.obj) return Math.abs(l.obj.w * l.obj.h) > P.w * P.h * .6 && l.obj.t !== 'tekst';
    const c = P.frames[0]?.cells.get(l.id); if (!c) return false;
    try { const q = document.createElement('canvas'); q.width = q.height = 16; const x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 150) n++; return n > 140; } catch { return true; }
  }
  const losse = (t, p) => t !== 'decor' && t !== 'tekening' && t !== 'sjabloon' && !p.svg;   // tekst, vorm, sticker
  const anders = (l) => (l.ai.o ? Object.entries(l.ai.o).some(([k, x]) => (typeof x === 'number' ? Math.abs((l.obj[k] ?? 0) - x) > .6 : l.obj[k] !== x)) : false);
  // de lagen van de AI, met wat erover gestuurd wordt; de rest is van jou
  function lagen(P) {
    const groep = new Map(), eigen = [];
    for (const l of P?.layers || []) {
      const a = l.ai; if (!a || l.visible === false || (a.i[0] !== 'sjabloon' && !l.obj) || (losse(...a.i) && anders(l))) { if (!a?.waas) eigen.push(l); continue; }
      if (a.waas) continue;
      const g = groep.get(a.id); if (g) { g.ls.push(l); continue; }
      const p = kopie(a.i[1]), s = schuif(l), vast = breed(l, P);
      if (s && !vast && a.i[0] === 'decor') { for (const [f, q, w] of [['x', s[0], s[1]], ['y', s[2], s[3]], ['y0', s[2], s[3]]]) if (typeof p[f] === 'number') p[f] = Math.round(p[f] * q + w); if (typeof p.size === 'number') p.size = Math.round(p.size * Math.sqrt(Math.abs(s[0] * s[2]))); }
      if (Math.abs((l.opacity ?? 1) - (p.op ?? 1)) > .01) p.op = l.opacity;
      groep.set(a.id, { ls: [l], i: [a.i[0], p], s: vast ? s : null });
    }
    return { ai: [...groep.values()], eigen };
  }
  // wat er zelf veranderd is sinds de AI het maakte, over zijn eigen antwoord heen
  function samen(nu, d0, v0) {
    const o = {}, had = d0 || {}, was = v0 || {};
    for (const k of new Set([...Object.keys(nu), ...Object.keys(had)])) {
      if (k === 'el') { const el = {}; for (const id of new Set([...Object.keys(nu.el || {}), ...Object.keys(had.el || {})])) { const e = samen(nu.el?.[id] || {}, had.el?.[id], was.el?.[id]); if (Object.keys(e).length) el[id] = e; } if (Object.keys(el).length) o.el = el; continue; }
      const x = gelijk(nu[k], was[k]) ? (k in had ? had[k] : v0 ? undefined : nu[k]) : nu[k]; if (x !== undefined) o[k] = kopie(x);
    }
    return o;
  }
  /* wat er naar de server gaat */
  function nu(st) {
    const L = lagen(st.P);
    return { name: st.ai?.name || '', d: samen(kaal(st.cat, st.v), st.ai?.d0, st.ai?.v0), o: { [st.k]: L.ai.map((g) => g.i) }, los: L.eigen.filter((l) => l.obj || st.P.frames.some((f) => f.cells.has(l.id))).length };
  }
  const sleutel = ([t, p]) => J([t, p.id, p.kind, p.name, p.txt, p.emoji, p.vorm]);
  const WEG = /\bweg\b|weghalen|\bhaal\b|verwijder|zonder|\bgeen\b|\bleeg|\bminder|rustig|simpel|remove|without|\bno\b|\bless\b|calm|simple/i;
  /* het antwoord (design) en wat de server las (was) naast wat er staat: alleen wat echt anders is, verandert. Geeft een nieuwe stand; .zelfde = er veranderde niets */
  async function meng(st, N, r, size, tekst) {
    const { cat, k } = st, L = lagen(st.P), A = (r.was?.o?.[k] || []), B = (r.design.o?.[k] || []), weg = WEG.test(tekst || '');
    // elke laag bij zijn regel in 'was'
    const vrij = A.map((x, i) => i), bij = new Map();
    for (const zaad of [true, false]) for (const g of L.ai) {
      if (g.a !== undefined) continue; const i = vrij.findIndex((n) => n !== null && sleutel(A[n]) === sleutel(g.i) && (!zaad || A[n][1].seed === g.i[1].seed));
      if (i >= 0) { g.a = i; vrij[i] = null; bij.set(i, g); }
    }
    // elke nieuwe regel bij zijn oude: eerst precies gelijk, dan hetzelfde ding met andere waarden
    const over = new Set(A.map((x, i) => i)), paar = B.map((x) => { for (const i of over) if (gelijk(A[i], x)) { over.delete(i); return [i, true]; } return null; });
    B.forEach((x, n) => { if (paar[n]) return; for (const i of over) if (sleutel(A[i]) === sleutel(x)) { over.delete(i); paar[n] = [i, false]; return; } });
    const scene = over.size > 0 || paar.some((p) => !p || !p[1]);
    // de kleuren en opmaak
    const heb = kaal(cat, st.v), v0 = st.ai?.v0 || {}, was = r.was?.d || {}, wil = r.design.d || {}, na = new Set(), d = {};
    const drie = (mijn, a, b, uit, pad, half) => { for (const f of new Set([...Object.keys(mijn), ...Object.keys(a), ...Object.keys(b)])) {
      if (f === 'el' && !pad) continue; const x = !gelijk(a[f], b[f]) && (b[f] !== undefined || half); if (x) na.add(pad + f); const w = x ? b[f] : mijn[f]; if (w !== undefined) uit[f] = kopie(w); } };
    drie(N.d, was, wil, d, '', false);
    const el = {}; for (const id of new Set([...Object.keys(N.d.el || {}), ...Object.keys(wil.el || {})])) { const e = {}, b = wil.el?.[id], a = was.el?.[id] || {}; if (!b && a && Object.keys(a).length && !weg) Object.assign(e, kopie(N.d.el?.[id] || {})); else drie(N.d.el?.[id] || {}, a, b || {}, e, id + '.', true); if (Object.keys(e).length) el[id] = e; }
    if (Object.keys(el).length) d.el = el;
    // schilderen
    const tpl = aiTpl(cat, { name: r.design.name, d, o: { [k]: kopie(B) } }, size); tpl.hier = true; await aiPrep(cat, tpl);
    const Q = crTplProj(cat, tpl)[k] || null, nieuw = new Map(); for (const l of Q?.layers || []) { const id = l.ai?.waas ? 'waas' : l.ai?.id; if (id) nieuw.set(id, [...(nieuw.get(id) || []), l]); }
    const rij = [], plek = new Map();   // plek: oude laag -> waar hij nu ligt
    tpl.o[k].forEach((it, n) => {
      const ls = nieuw.get(it[1]._id) || [], p = paar[n], g = p && bij.get(p[0]); if (it[1].waas) return;
      if (g && p[1]) { for (const l of g.ls) { plek.set(l, rij.length); rij.push([l, st.P]); } return; }   // niets veranderd: jouw laag, met alles wat je ermee deed
      if (p && p[1] && !g) return;   // dit zette de server er zelf bij, de AI vroeg er niet om
      for (const l of ls) {
        const o = g?.ls[0]; if (o?.obj && l.obj) {   // hetzelfde ding, maar anders: wat jij ermee deed, doen we weer
          if (o.obj.r) l.obj.r = o.obj.r; if (o.obj.fh) l.obj.fh = true; if (o.obj.fv) l.obj.fv = true; if (g.s) { const [a, x, b, y] = g.s; Object.assign(l.obj, { x: l.obj.x * a + x, y: l.obj.y * b + y, w: l.obj.w * a, h: l.obj.h * b }); }
          if (o.anim && o.anim !== 'geen' && (!l.anim || l.anim === 'geen')) { l.anim = o.anim; l.as = o.as; }
        }
        if (o && !plek.has(o)) plek.set(o, rij.length); rij.push([l, Q]);
      }
    });
    // jouw eigen lagen: boven de laag waar ze boven lagen (weg? dan bovenop); lag er niets onder, dan blijven ze achteraan
    const oud = st.P?.layers || []; let boven = -1; const erbij = [];
    for (const l of oud) { if (plek.has(l)) { boven = plek.get(l); continue; } if (L.eigen.includes(l) || L.ai.some((g) => g.a === undefined && g.ls.includes(l))) erbij.push([boven, l]); }
    const laatste = oud.reduce((m, l, i) => (l.ai && !l.ai.waas && !L.eigen.includes(l) ? i : m), -1); for (const e of erbij) if (laatste >= 0 && oud.indexOf(e[1]) > laatste) e[0] = rij.length - 1;   // lag het overal bovenop, dan ook boven wat er nu bij komt
    // stond er nog niets van de AI? Dan gaat het nieuwe boven je achtergrond, en onder je losse dingen (tekst, stickers, tekeningetjes)
    const eersteAi = oud.findIndex((l) => l.ai && !l.ai.waas), grens = eersteAi >= 0 ? eersteAi : oud.reduce((m, l, i) => (vult(l, st.P) ? i + 1 : m), 0); if (eersteAi < 0 && rij.length) for (const e of erbij) if (oud.indexOf(e[1]) >= grens) e[0] = rij.length - 1; const uit = [];
    for (const [b, l] of erbij) if (b < 0 && oud.indexOf(l) < grens) uit.push([l, st.P]);
    const waas = (scene ? nieuw.get('waas') || [] : oud.filter((l) => l.ai?.waas)).map((l) => [l, scene ? Q : st.P]);
    rij.forEach((x, n) => { uit.push(x); if (n === rij.length - 1) uit.push(...waas); for (const [b, l] of erbij) if (b === n) uit.push([l, st.P]); });
    if (!rij.length) uit.push(...waas); for (const [b, l] of erbij) if (b < 0 && !oud.indexOf(l) < grens) uit.push([l, st.P]);
    const P = uit.length ? studio().mix(st.P || Q, uit) : null;
    // wat jij zelf koos, blijft; behalve als de AI het moest veranderen, of als je tekst op het nieuwe plaatje niet meer te lezen is
    const eind = {}, kies = (t, h, z, uitk, pad) => { for (const f of new Set([...Object.keys(t), ...Object.keys(h)])) { if (f === 'el' && !pad) continue; const zelf = !gelijk(h[f], z[f]), w = na.has(pad + f) ? t[f] : !scene || (zelf && f !== 'tekst' && f !== 'accent') ? h[f] : t[f]; if (w !== undefined) uitk[f] = kopie(w); } };
    kies(tpl.d, heb, v0, eind, ''); { const e2 = {}; for (const id of new Set([...Object.keys(tpl.d.el || {}), ...Object.keys(heb.el || {})])) { const e = {}; kies(tpl.d.el?.[id] || {}, heb.el?.[id] || {}, v0.el?.[id] || {}, e, id + '.'); if (Object.keys(e).length) e2[id] = e; } if (Object.keys(e2).length) eind.el = e2; }
    if ((na.has('kleur') || na.has('kleur2')) && !na.has('kleuren')) delete eind.kleuren;   // een rand met meer kleuren: de nieuwe kleur gaat voor
    const v = crFrom(cat, eind), nuD = kaal(cat, v), n0 = kopie(nuD);
    // wat van jou bleef, telt de volgende keer ook als van jou
    for (const f of Object.keys(heb)) if (f !== 'el' && !na.has(f) && !gelijk(heb[f], v0[f]) && gelijk(nuD[f], heb[f])) { if (v0[f] === undefined) delete n0[f]; else n0[f] = kopie(v0[f]); }
    for (const [id, e] of Object.entries(heb.el || {})) for (const f of Object.keys(e)) if (!na.has(id + '.' + f) && !gelijk(e[f], v0.el?.[id]?.[f]) && gelijk(nuD.el?.[id]?.[f], e[f]) && n0.el?.[id]) { if (v0.el?.[id]?.[f] === undefined) delete n0.el[id][f]; else n0.el[id][f] = kopie(v0.el[id][f]); }
    return { cat, k, v, P, zelfde: !scene && !na.size, stuk: tpl.stuk, tpl, ai: { job: r.job, v: r.v, lvl: r.lvl, prompt: st.ai?.prompt || tekst, name: r.design.name || st.ai?.name || '', d0: d, v0: n0 } };
  }
  // is er nog niets gemaakt?
  const leeg = (st, blanco) => !st.P?.layers.some((l) => l.obj || st.P.frames.some((f) => f.cells.has(l.id))) && gelijk(kaal(st.cat, st.v), kaal(st.cat, crFrom(st.cat, blanco)));
  return { nu, meng, leeg, kaal, vakVan };
}
