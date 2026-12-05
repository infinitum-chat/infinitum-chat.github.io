/* v2.0.0 pb125: de tekenstudio voor Sparks -> Maken (een soort Paint, op volledig scherm).
   Elk item in de editor kan een eigen tekening krijgen (zie ART_SLOT in app.js: de maat van het tekenvlak per plek).

   Wat erin zit:
   - gereedschap: penseel, gum, spuitbus, emmer (vullen, met tolerantie), pipet, lijn, rechthoek, ovaal, verloop, tekst en verplaatsen;
     kwastgrootte, dekking, vullen of omlijnen, scherpe pixels, en spiegelen (links-rechts, boven-onder of alle vier) om symmetrisch te tekenen;
   - twee kleuren (wisselen met X), een palet en je laatst gebruikte kleuren;
   - lagen: nieuw, dupliceren, omhoog/omlaag, samenvoegen, verbergen, dekking per laag, hernoemen, leegmaken, spiegelen, een eigen afbeelding als laag;
   - animatie: frames (nieuw, dupliceren, verplaatsen, verwijderen), frames per seconde, afspelen, uienschil (het vorige frame doorschijnend),
     "Frames maken" (draaien, pulseren, schuiven, vervagen, kleuren of stuiteren: 8 frames uit het huidige frame), en de standaardanimaties
     van de app (puls, zweven, draaien, ...) die over de hele tekening lopen zonder dat je frames tekent;
   - ongedaan maken en opnieuw (Ctrl/Cmd+Z, Ctrl+Y), zoomen (Ctrl+scroll, knijpen, + en -), schuiven (spatie of middelste muisknop, twee vingers);
   - rechts een live voorbeeld van het item zelf (zoals iedereen het straks ziet).
   Sneltoetsen: B penseel, E gum, S spuitbus, G emmer, I pipet, L lijn, R rechthoek, O ovaal, U verloop, T tekst, V verplaatsen, X kleuren wisselen,
   [ en ] kwastgrootte, 0 passend maken.

   De studio werkt op een kopie van het project: Annuleren laat alles zoals het was, Klaar geeft het project terug met een voorbeeld-plaatje
   (een blob:-adres; pas bij Insturen wordt het geüpload, zie app.js crUpload). Een project is { w, h, px, layers, frames, fps, a, s }. */

export function createStudio(D) {
  const { h, toast, ANIM, ANIM_T } = D;
  const ic = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const IC = {
    pen: ic('<path d="M3 21l3.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11z"/><path d="M13.5 6.5l3 3"/>'),
    eraser: ic('<path d="M7 21h13"/><path d="M5.5 15.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L13 18H8.5z"/><path d="M10 10.5l5 5"/>'),
    spray: ic('<rect x="7" y="9" width="8" height="12" rx="2"/><path d="M9 9V6h4v3"/><path d="M17 4h.01M20 6h.01M18 8h.01M20 3h.01"/>'),
    fill: ic('<path d="M4 11l7-7 8 8-7 7a2 2 0 0 1-2.8 0L4 13.8a2 2 0 0 1 0-2.8z"/><path d="M4 11h15"/><path d="M20 16s1.5 1.8 1.5 3a1.5 1.5 0 0 1-3 0c0-1.2 1.5-3 1.5-3z"/>'),
    pick: ic('<path d="M19 5a2.1 2.1 0 0 0-3-3l-3 3-1-1-2 2 1 1-7 7v4h4l7-7 1 1 2-2-1-1z"/>'),
    line: ic('<path d="M5 19L19 5"/>'),
    rect: ic('<rect x="4" y="5" width="16" height="14" rx="1"/>'),
    oval: ic('<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>'),
    grad: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M11 4v16" opacity=".6"/><path d="M15 4v16" opacity=".3"/>'),
    text: ic('<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>'),
    move: ic('<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),
    undo: ic('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    redo: ic('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    minus: ic('<path d="M5 12h14"/>'),
    fit: ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    eye: ic('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: ic('<path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>'),
    up: ic('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    down: ic('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    left: ic('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    right: ic('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    copy: ic('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
    trash: ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    merge: ic('<path d="M7 4v5a5 5 0 0 0 5 5 5 5 0 0 1 5 5v1"/><path d="M17 4v5a5 5 0 0 1-2 4"/><path d="M14 17l3 3 3-3"/>'),
    img: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
    flipH: ic('<path d="M12 3v18"/><path d="M8 7L3 12l5 5V7zM16 7l5 5-5 5V7z"/>'),
    flipV: ic('<path d="M3 12h18"/><path d="M7 8l5-5 5 5H7zM7 16l5 5 5-5H7z"/>'),
    play: ic('<path d="M7 4l13 8-13 8z"/>'),
    pause: ic('<path d="M7 4v16M17 4v16"/>'),
    swap: ic('<path d="M7 4L3 8l4 4"/><path d="M3 8h12a4 4 0 0 1 4 4"/><path d="M17 20l4-4-4-4"/><path d="M21 16H9a4 4 0 0 1-4-4"/>'),
    x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
    clear: ic('<path d="M5 5l14 14"/><rect x="3" y="3" width="18" height="18" rx="2"/>'),
    wand: ic('<path d="M15 4V2M15 10V8M11 6H9M21 6h-2M18.5 3.5l-1.4 1.4M18.5 8.5l-1.4-1.4"/><path d="M3 21l11-11 2 2-11 11z"/>')
  };
  const TOOLS = [
    ['pen', 'Penseel', 'B'], ['eraser', 'Gum', 'E'], ['spray', 'Spuitbus', 'S'], ['fill', 'Emmer (vullen)', 'G'], ['pick', 'Pipet (kleur pakken)', 'I'],
    ['line', 'Lijn', 'L'], ['rect', 'Rechthoek', 'R'], ['oval', 'Ovaal', 'O'], ['grad', 'Verloop', 'U'], ['text', 'Tekst', 'T'], ['move', 'Verplaatsen', 'V']
  ];
  const PALETTE = ['#000000', '#ffffff', '#7f7f7f', '#c3c3c3', '#ff004d', '#ff7a00', '#ffd400', '#3ee06b', '#00b3a4', '#29adff', '#2f5bff', '#7c5cff',
    '#c04cff', '#ff6ad5', '#8b4513', '#ffccaa', '#1d2b53', '#0b0f2a', '#83769c', '#ffe9b0'];
  const FONTS = [['Sans', 'system-ui, -apple-system, "Segoe UI", sans-serif'], ['Serif', 'Georgia, "Times New Roman", serif'], ['Mono', 'ui-monospace, Menlo, Consolas, monospace'],
    ['Rond', '"Arial Rounded MT Bold", "Nunito", system-ui, sans-serif'], ['Handschrift', '"Comic Sans MS", "Chalkboard SE", "Segoe Print", cursive'], ['Dik', 'Impact, "Arial Black", sans-serif']];
  const GENS = [['draaien', 'Draaien'], ['pulseren', 'Pulseren'], ['schuiven', 'Schuiven'], ['vervagen', 'In- en uitfaden'], ['kleuren', 'Kleuren wisselen'], ['stuiteren', 'Stuiteren'], ['wiebelen', 'Wiebelen']];
  const HIST_MAX = 160e6;   // bytes aan ongedaan-maken (pixeldata) die we bewaren
  const RECENT_KEY = 'inf-studio-recent';
  let nextId = 1;
  const uid = () => 'l' + (nextId++) + Math.random().toString(36).slice(2, 6);
  const mkCanvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
  const clone = (c) => { const n = mkCanvas(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };

  /* ---------- projecten ---------- */
  function newProject(w, hh, px) {
    const l = { id: uid(), name: 'Laag 1', visible: true, opacity: 1 };
    return { w, h: hh, px: !!px, layers: [l], frames: [{ cells: new Map() }], fps: 8, a: 'geen', s: 4 };
  }
  function copyProject(P) {
    return { w: P.w, h: P.h, px: P.px, fps: P.fps, a: P.a, s: P.s, layers: P.layers.map(l => ({ ...l })),
      frames: P.frames.map(f => ({ cells: new Map([...f.cells].map(([k, c]) => [k, clone(c)])) })) };
  }
  // een bestaand plaatje (een strook met f frames) als project: één laag, elk frame een stuk van de strook
  async function fromImage(url, w, hh, f, extra) {
    const img = await loadImg(url);
    const P = newProject(w, hh, extra.px);
    Object.assign(P, { fps: extra.fps || 8, a: extra.a || 'geen', s: extra.s || 4 });
    const n = Math.max(1, Math.min(24, f || 1)), fw = img.naturalWidth / n;
    P.frames = [];
    for (let i = 0; i < n; i++) {
      const c = mkCanvas(w, hh), x = c.getContext('2d');
      x.imageSmoothingEnabled = !extra.px;
      x.drawImage(img, i * fw, 0, fw, img.naturalHeight, 0, 0, w, hh);
      P.frames.push({ cells: new Map([[P.layers[0].id, c]]) });
    }
    return P;
  }
  function loadImg(src) {
    return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('Dit plaatje kon ik niet laden.')); i.src = src; });
  }
  // alle frames naast elkaar in één plaatje (zo staat het in de shop)
  function composite(P, fi, into, x0 = 0) {
    const x = into.getContext('2d');
    for (const l of P.layers) {
      if (!l.visible) continue;
      const c = P.frames[fi].cells.get(l.id);
      if (!c) continue;
      x.globalAlpha = l.opacity; x.drawImage(c, x0, 0);
    }
    x.globalAlpha = 1;
  }
  function strip(P) {
    const c = mkCanvas(P.w * P.frames.length, P.h);
    P.frames.forEach((_, i) => composite(P, i, c, i * P.w));
    return c;
  }
  const toBlob = (c) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Het plaatje maken lukte niet.')), 'image/png'));
  const isEmpty = (P) => P.frames.every(f => [...f.cells.values()].every(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return false; return true; }));

  /* ---------- de studio ---------- */
  // o = { title, slot, w, h, px, project, maxFrames, under (CSS-achtergrond onder het tekenvlak, bijv. je avatar), guide ('avatar' | ''), preview(art) -> Element, onDone(project, art) }
  function open(o) {
    const P = o.project ? copyProject(o.project) : newProject(o.w, o.h, o.px);
    const W = P.w, H = P.h, maxF = o.maxFrames || 24;
    const st = { tool: 'pen', c1: '#ffffff', c2: '#7c5cff', size: Math.max(1, Math.round(Math.min(W, H) / (P.px ? 32 : 40))), alpha: 1, filled: true, tol: 24, sym: 'uit',
      font: FONTS[0][1], bold: true, fi: 0, li: P.layers[0].id, zoom: 1, px: 0, py: 0, onion: false, playing: false, dirty: false };
    let recent = []; try { recent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(c => /^#[0-9a-f]{6}$/.test(c)).slice(0, 8); } catch {}
    const hist = [], fut = []; let histBytes = 0;

    const view = mkCanvas(W, H), vx = view.getContext('2d');
    view.className = 'stu-cv' + (P.px ? ' px' : '');
    const stroke = mkCanvas(W, H), sx = stroke.getContext('2d');
    const tmp = mkCanvas(W, H), tx = tmp.getContext('2d');
    let strokeOn = false, strokeMode = 'pen';   // pen = erbij tekenen, erase = weghalen, replace = de laag vervangen (verplaatsen)

    const cell = (fi, lid) => {
      const f = P.frames[fi]; let c = f.cells.get(lid);
      if (!c) { c = mkCanvas(W, H); f.cells.set(lid, c); }
      return c;
    };
    const layer = () => P.layers.find(l => l.id === st.li) || P.layers[0];

    /* --- tekenen op het scherm --- */
    let raf = 0;
    const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
    function render() {
      vx.clearRect(0, 0, W, H);
      if (st.onion && !st.playing && st.fi > 0) {
        tx.clearRect(0, 0, W, H); composite(P, st.fi - 1, tmp);
        vx.globalAlpha = .28; vx.drawImage(tmp, 0, 0); vx.globalAlpha = 1;
      }
      const f = P.frames[st.fi];
      for (const l of P.layers) {
        if (!l.visible) continue;
        const c = f.cells.get(l.id);
        if (l.id === st.li && strokeOn) {
          tx.clearRect(0, 0, W, H);
          if (strokeMode !== 'replace' && c) tx.drawImage(c, 0, 0);
          tx.globalCompositeOperation = strokeMode === 'erase' ? 'destination-out' : 'source-over';
          tx.globalAlpha = strokeMode === 'replace' ? 1 : st.alpha;
          tx.drawImage(stroke, 0, 0);
          tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over';
          vx.globalAlpha = l.opacity; vx.drawImage(tmp, 0, 0);
        } else if (c) { vx.globalAlpha = l.opacity; vx.drawImage(c, 0, 0); }
      }
      vx.globalAlpha = 1;
    }
    // een streek vastleggen in de laag (met ongedaan maken)
    function commitStroke() {
      if (!strokeOn) return;
      const mode = strokeMode;
      pixelOp(st.fi, st.li, (x) => {
        if (mode === 'replace') x.clearRect(0, 0, W, H);
        x.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
        x.globalAlpha = mode === 'replace' ? 1 : st.alpha;
        x.drawImage(stroke, 0, 0);
        x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
      });
      strokeOn = false; sx.clearRect(0, 0, W, H);
      paint();
    }

    /* --- ongedaan maken --- */
    function push(e) {
      hist.push(e); histBytes += e.bytes || 0; fut.length = 0;
      while (hist.length > 1 && histBytes > HIST_MAX) histBytes -= hist.shift().bytes || 0;
      changed();
    }
    function pixelOp(fi, lid, fn) {
      const c = cell(fi, lid), x = c.getContext('2d');
      const before = x.getImageData(0, 0, W, H);
      fn(x, c);
      const after = x.getImageData(0, 0, W, H);
      const put = (d) => { const cc = P.frames[fi]?.cells.get(lid); if (cc) cc.getContext('2d').putImageData(d, 0, 0); };
      push({ bytes: before.data.length * 2, undo: () => { put(before); goto(fi, lid); }, redo: () => { put(after); goto(fi, lid); } });
    }
    const goto = (fi, lid) => { if (P.frames[fi]) st.fi = fi; if (lid && P.layers.some(l => l.id === lid)) st.li = lid; };
    const undo = () => { const e = hist.pop(); if (!e) return; histBytes -= e.bytes || 0; e.undo(); fut.push(e); changed(); };
    const redo = () => { const e = fut.pop(); if (!e) return; e.redo(); hist.push(e); histBytes += e.bytes || 0; changed(); };
    function changed() {
      st.dirty = true;
      paint(); drawLayers(); drawFrames(); drawTop(); schedulePreview();
    }

    /* --- gereedschap --- */
    const rgba = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    const symPts = (x, y) => {   // spiegelen: de punten waar ook getekend wordt
      const pts = [[x, y]];
      if (st.sym === 'lr' || st.sym === 'alle') pts.push([W - x, y]);
      if (st.sym === 'bo' || st.sym === 'alle') pts.push([x, H - y]);
      if (st.sym === 'alle') pts.push([W - x, H - y]);
      return pts;
    };
    function dab(x, y) {   // één stip van het penseel (of de gum) in de streek
      sx.fillStyle = strokeMode === 'erase' ? '#000' : st.c1;
      for (const [a, b] of symPts(x, y)) {
        if (P.px) { const s = st.size, o = Math.floor(s / 2); sx.fillRect(Math.floor(a) - o, Math.floor(b) - o, s, s); }
        else { sx.beginPath(); sx.arc(a, b, st.size / 2, 0, Math.PI * 2); sx.fill(); }
      }
    }
    function seg(x0, y0, x1, y1) {   // een stuk streek: stipjes op kleine afstand (pixels: elke pixel), zodat er geen gaten vallen
      const d = Math.hypot(x1 - x0, y1 - y0), step = P.px ? 1 : Math.max(.5, st.size / 6), n = Math.max(1, Math.ceil(d / step));
      for (let i = 1; i <= n; i++) dab(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
    }
    function spray(x, y) {
      sx.fillStyle = st.c1;
      const r = Math.max(2, st.size * 1.5), dots = Math.ceil(r * 1.2), s = P.px ? 1 : Math.max(1, st.size / 8);
      for (const [a, b] of symPts(x, y)) for (let i = 0; i < dots; i++) {
        const t = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
        sx.fillRect(Math.floor(a + Math.cos(t) * rr), Math.floor(b + Math.sin(t) * rr), s, s);
      }
    }
    function shape(kind, x0, y0, x1, y1, shift) {
      sx.clearRect(0, 0, W, H);
      if (shift) {
        if (kind === 'line') { const a = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * (Math.PI / 4), d = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(a) * d; y1 = y0 + Math.sin(a) * d; }
        else { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0 || 1) * d; y1 = y0 + Math.sign(y1 - y0 || 1) * d; }
      }
      sx.strokeStyle = sx.fillStyle = st.c1; sx.lineWidth = st.size; sx.lineCap = sx.lineJoin = P.px ? 'square' : 'round';
      const draw = (a, b, c, d) => {
        if (kind === 'line') {
          if (P.px) { const n = Math.max(Math.abs(c - a), Math.abs(d - b)) || 1; for (let i = 0; i <= n; i++) { const s = st.size, o = Math.floor(s / 2); sx.fillRect(Math.round(a + (c - a) * i / n) - o, Math.round(b + (d - b) * i / n) - o, s, s); } }
          else { sx.beginPath(); sx.moveTo(a, b); sx.lineTo(c, d); sx.stroke(); }
          return;
        }
        const x = Math.min(a, c), y = Math.min(b, d), w = Math.abs(c - a), hh = Math.abs(d - b);
        if (kind === 'rect') { if (st.filled) sx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)); else sx.strokeRect(x + st.size / 2, y + st.size / 2, Math.max(0, w - st.size), Math.max(0, hh - st.size)); }
        else { sx.beginPath(); sx.ellipse(x + w / 2, y + hh / 2, Math.max(.5, w / 2 - (st.filled ? 0 : st.size / 2)), Math.max(.5, hh / 2 - (st.filled ? 0 : st.size / 2)), 0, 0, Math.PI * 2); if (st.filled) sx.fill(); else sx.stroke(); }
      };
      draw(x0, y0, x1, y1);
      if (st.sym === 'lr' || st.sym === 'alle') draw(W - x0, y0, W - x1, y1);
      if (st.sym === 'bo' || st.sym === 'alle') draw(x0, H - y0, x1, H - y1);
      if (st.sym === 'alle') draw(W - x0, H - y0, W - x1, H - y1);
    }
    function gradient(x0, y0, x1, y1) {
      sx.clearRect(0, 0, W, H);
      const g = sx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, st.c1); g.addColorStop(1, st.c2);
      sx.fillStyle = g; sx.fillRect(0, 0, W, H);
    }
    function floodFill(x0, y0) {
      x0 = Math.floor(x0); y0 = Math.floor(y0);
      if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
      pixelOp(st.fi, st.li, (x) => {
        const img = x.getImageData(0, 0, W, H), d = img.data, i0 = (y0 * W + x0) * 4;
        const t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]], [r, g, b] = rgba(st.c1), a = Math.round(st.alpha * 255), tol = st.tol * 4.4;
        const same = (i) => Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) + Math.abs(d[i + 3] - t[3]) <= tol;
        if (Math.abs(r - t[0]) + Math.abs(g - t[1]) + Math.abs(b - t[2]) + Math.abs(a - t[3]) === 0) return;
        const seen = new Uint8Array(W * H), stack = [x0, y0];
        while (stack.length) {
          const y = stack.pop(); let xx = stack.pop();
          while (xx >= 0 && !seen[y * W + xx] && same((y * W + xx) * 4)) xx--;
          xx++;
          let up = false, dn = false;
          while (xx < W && !seen[y * W + xx] && same((y * W + xx) * 4)) {
            const p = y * W + xx, i = p * 4;
            seen[p] = 1;
            // de kleur er "overheen" zetten (bij minder dekking schijnt wat er was erdoorheen)
            const k = a / 255, da = d[i + 3] / 255, oa = k + da * (1 - k);
            if (oa > 0) { d[i] = Math.round((r * k + d[i] * da * (1 - k)) / oa); d[i + 1] = Math.round((g * k + d[i + 1] * da * (1 - k)) / oa); d[i + 2] = Math.round((b * k + d[i + 2] * da * (1 - k)) / oa); }
            d[i + 3] = Math.round(oa * 255);
            if (y > 0) { const q = p - W; if (!seen[q] && same(q * 4)) { if (!up) { stack.push(xx, y - 1); up = true; } } else up = false; }
            if (y < H - 1) { const q = p + W; if (!seen[q] && same(q * 4)) { if (!dn) { stack.push(xx, y + 1); dn = true; } } else dn = false; }
            xx++;
          }
        }
        x.putImageData(img, 0, 0);
      });
      paint();
    }
    function pickColor(x, y) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      tx.clearRect(0, 0, W, H); composite(P, st.fi, tmp);
      const d = tx.getImageData(x, y, 1, 1).data;
      if (!d[3]) return;
      setColor('#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join(''));
    }

    /* --- tekst --- */
    let textBox = null;
    function startText(x, y) {
      endText(true);
      const inp = h('textarea', { class: 'stu-txt-in', rows: 1, placeholder: 'Typ je tekst', 'aria-label': 'Tekst' });
      const box = h('div', { class: 'stu-txt' }, inp, h('div', { class: 'stu-txt-acts' },
        h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => endText(false) }),
        h('button', { class: 'glow sm', type: 'button', text: 'Plaatsen', onclick: () => endText(true) })));
      textBox = { box, inp, x, y };
      const size = () => Math.max(6, st.size * (P.px ? 1.6 : 3));
      const live = () => {
        sx.clearRect(0, 0, W, H);
        sx.fillStyle = st.c1; sx.textBaseline = 'top'; sx.font = `${st.bold ? 700 : 400} ${size()}px ${st.font}`;
        inp.value.split('\n').forEach((ln, i) => sx.fillText(ln, x, y + i * size() * 1.15));
        strokeOn = true; strokeMode = 'pen'; paint();
      };
      inp.addEventListener('input', live);
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') endText(false); else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); endText(true); } });
      textBox.live = live;
      wrap.append(box);
      const r = view.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      box.style.left = Math.min(wr.width - 230, Math.max(8, r.left - wr.left + x * st.zoom)) + 'px';
      box.style.top = Math.min(wr.height - 90, Math.max(8, r.top - wr.top + y * st.zoom + size() * st.zoom + 6)) + 'px';
      inp.focus();
    }
    function endText(keep) {
      if (!textBox) return;
      const t = textBox; textBox = null;
      t.box.remove();
      if (keep && t.inp.value.trim()) commitStroke(); else { strokeOn = false; sx.clearRect(0, 0, W, H); paint(); }
    }

    /* --- verplaatsen --- */
    let moveSnap = null;

    /* --- aanwijzen op het tekenvlak --- */
    const ptrs = new Map();
    let drag = null, pinch = null, spaceDown = false, sprayT = 0;
    const toCanvas = (e) => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / st.zoom, (e.clientY - r.top) / st.zoom]; };
    function down(e) {
      if (e.target.closest('.stu-txt')) return;
      wrap.setPointerCapture?.(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) {   // twee vingers: zoomen en schuiven, en de streek die net begon vervalt
        if (drag && drag.kind !== 'pan') { strokeOn = false; sx.clearRect(0, 0, W, H); if (moveSnap) { cancelMove(); } paint(); }
        clearInterval(sprayT); drag = null;
        const [a, b] = [...ptrs.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: st.zoom, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, px: st.px, py: st.py };
        return;
      }
      if (ptrs.size > 2) return;
      if (e.button === 1 || spaceDown || e.button === 2) { drag = { kind: 'pan', x: e.clientX, y: e.clientY, px: st.px, py: st.py }; wrap.classList.add('panning'); e.preventDefault(); return; }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (st.playing) togglePlay(false);
      const lay = layer();
      if (!lay.visible && st.tool !== 'pick') { toast('Deze laag is verborgen. Zet hem eerst weer aan (het oogje).'); return; }
      const [x, y] = toCanvas(e);
      drag = { kind: st.tool, x0: x, y0: y, x, y };
      if (st.tool === 'pen' || st.tool === 'eraser') { strokeOn = true; strokeMode = st.tool === 'eraser' ? 'erase' : 'pen'; sx.clearRect(0, 0, W, H); dab(x, y); paint(); }
      else if (st.tool === 'spray') { strokeOn = true; strokeMode = 'pen'; sx.clearRect(0, 0, W, H); spray(x, y); paint(); sprayT = setInterval(() => { if (drag) { spray(drag.x, drag.y); paint(); } }, 35); }
      else if (st.tool === 'line' || st.tool === 'rect' || st.tool === 'oval') { strokeOn = true; strokeMode = 'pen'; shape(st.tool, x, y, x, y, e.shiftKey); paint(); }
      else if (st.tool === 'grad') { strokeOn = true; strokeMode = 'pen'; gradient(x, y, x + 1, y); paint(); }
      else if (st.tool === 'fill') { floodFill(x, y); drag = null; }
      else if (st.tool === 'pick') { pickColor(x, y); drag = null; }
      else if (st.tool === 'text') { drag = null; startText(Math.round(x), Math.round(y)); }
      else if (st.tool === 'move') { moveSnap = clone(cell(st.fi, st.li)); strokeOn = true; strokeMode = 'replace'; sx.clearRect(0, 0, W, H); sx.drawImage(moveSnap, 0, 0); paint(); }
      e.preventDefault();
    }
    function move(e) {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      showCursor(e);
      if (pinch && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        const z = clampZ(pinch.z * d / pinch.d), wr = wrap.getBoundingClientRect();
        const ox = pinch.cx - wr.left, oy = pinch.cy - wr.top;
        st.px = ox - (ox - pinch.px) * z / pinch.z + (cx - pinch.cx); st.py = oy - (oy - pinch.py) * z / pinch.z + (cy - pinch.cy); st.zoom = z;
        place(); return;
      }
      if (!drag) return;
      if (drag.kind === 'pan') { st.px = drag.px + e.clientX - drag.x; st.py = drag.py + e.clientY - drag.y; place(); return; }
      const [x, y] = toCanvas(e);
      const px = drag.x, py = drag.y; drag.x = x; drag.y = y;
      if (drag.kind === 'pen' || drag.kind === 'eraser') { const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (evs.length > 1) { let lx = px, ly = py; for (const ce of evs) { const [cx2, cy2] = toCanvas(ce); seg(lx, ly, cx2, cy2); lx = cx2; ly = cy2; } } else seg(px, py, x, y); paint(); }
      else if (drag.kind === 'spray') { spray(x, y); paint(); }
      else if (drag.kind === 'line' || drag.kind === 'rect' || drag.kind === 'oval') { shape(drag.kind, drag.x0, drag.y0, x, y, e.shiftKey); paint(); }
      else if (drag.kind === 'grad') { gradient(drag.x0, drag.y0, x, y); paint(); }
      else if (drag.kind === 'move') { sx.clearRect(0, 0, W, H); sx.drawImage(moveSnap, Math.round(x - drag.x0), Math.round(y - drag.y0)); paint(); }
    }
    function up(e) {
      ptrs.delete(e.pointerId);
      if (pinch) { if (ptrs.size < 2) pinch = null; return; }
      clearInterval(sprayT);
      const d = drag; drag = null; wrap.classList.remove('panning');
      if (!d || d.kind === 'pan') return;
      if (d.kind === 'move') moveSnap = null;
      if (strokeOn) commitStroke();
    }
    function cancelMove() { moveSnap = null; strokeOn = false; sx.clearRect(0, 0, W, H); }
    // het rondje van de kwast onder de muis
    const cursor = h('i', { class: 'stu-cur', 'aria-hidden': 'true' });
    function showCursor(e) {
      const brush = ['pen', 'eraser', 'spray'].includes(st.tool) && e.pointerType === 'mouse' && !drag?.kind?.startsWith('pan');
      cursor.hidden = !brush;
      if (!brush) return;
      const wr = wrap.getBoundingClientRect(), d = Math.max(4, st.size * st.zoom * (st.tool === 'spray' ? 3 : 1));
      cursor.style.width = cursor.style.height = d + 'px';
      cursor.style.transform = `translate(${e.clientX - wr.left - d / 2}px, ${e.clientY - wr.top - d / 2}px)`;
      cursor.style.borderRadius = P.px && st.tool !== 'spray' ? '0' : '50%';
    }

    /* --- zoomen en schuiven --- */
    const clampZ = (z) => Math.min(48, Math.max(.1, z));
    function place() {
      stage.style.transform = `translate(${st.px}px, ${st.py}px) scale(${st.zoom})`;
      view.classList.toggle('px', P.px || st.zoom >= 4);
      zoomOut.textContent = Math.round(st.zoom * 100) + '%';
    }
    function fit() {
      const r = wrap.getBoundingClientRect(); if (!r.width) return;
      let z = Math.min((r.width - 40) / W, (r.height - 40) / H);
      if (P.px && z > 1) z = Math.floor(z);
      st.zoom = clampZ(z); st.px = (r.width - W * st.zoom) / 2; st.py = (r.height - H * st.zoom) / 2; place();
    }
    function zoomBy(f, cx, cy) {
      const r = wrap.getBoundingClientRect();
      const ox = cx ?? r.width / 2, oy = cy ?? r.height / 2, z = clampZ(st.zoom * f);
      st.px = ox - (ox - st.px) * z / st.zoom; st.py = oy - (oy - st.py) * z / st.zoom; st.zoom = z; place();
    }

    /* --- lagen --- */
    function addLayer(name, fill) {
      const l = { id: uid(), name: name || 'Laag ' + (P.layers.length + 1), visible: true, opacity: 1 };
      const at = P.layers.indexOf(layer()) + 1;
      P.layers.splice(at, 0, l);
      if (fill) fill(l);
      const prev = st.li; st.li = l.id;
      const cells = P.frames.map(f => f.cells.get(l.id));
      push({ bytes: 0, undo: () => { P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); st.li = prev; },
        redo: () => { P.layers.splice(at, 0, l); P.frames.forEach((f, i) => { if (cells[i]) f.cells.set(l.id, cells[i]); }); st.li = l.id; } });
      return l;
    }
    function delLayer() {
      if (P.layers.length < 2) { pixelOp(st.fi, st.li, x => x.clearRect(0, 0, W, H)); toast('De laatste laag is leeggemaakt.'); return; }
      const l = layer(), at = P.layers.indexOf(l), cells = P.frames.map(f => f.cells.get(l.id));
      P.layers.splice(at, 1); P.frames.forEach(f => f.cells.delete(l.id));
      st.li = (P.layers[at] || P.layers[at - 1]).id;
      push({ bytes: 0, undo: () => { P.layers.splice(at, 0, l); P.frames.forEach((f, i) => { if (cells[i]) f.cells.set(l.id, cells[i]); }); st.li = l.id; },
        redo: () => { P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); st.li = (P.layers[at] || P.layers[at - 1]).id; } });
    }
    function dupLayer() {
      const src = layer();
      addLayer(src.name + ' (kopie)', (l) => { l.opacity = src.opacity; P.frames.forEach(f => { const c = f.cells.get(src.id); if (c) f.cells.set(l.id, clone(c)); }); });
    }
    function moveLayer(dir) {   // +1 = omhoog (boven de andere), -1 = omlaag
      const l = layer(), i = P.layers.indexOf(l), j = i + dir;
      if (j < 0 || j >= P.layers.length) return;
      const sw = () => { [P.layers[i], P.layers[j]] = [P.layers[j], P.layers[i]]; };
      sw();
      push({ bytes: 0, undo: sw, redo: sw });
    }
    function mergeDown() {
      const l = layer(), i = P.layers.indexOf(l);
      if (i === 0) { toast('Er ligt geen laag onder deze laag.'); return; }
      const below = P.layers[i - 1];
      const before = P.frames.map(f => { const c = f.cells.get(below.id); return c ? clone(c) : null; }), cells = P.frames.map(f => f.cells.get(l.id));
      P.frames.forEach((f, fi) => { const c = f.cells.get(l.id); if (c && l.visible) { const x = cell(fi, below.id).getContext('2d'); x.globalAlpha = l.opacity; x.drawImage(c, 0, 0); x.globalAlpha = 1; } f.cells.delete(l.id); });
      const after = P.frames.map(f => { const c = f.cells.get(below.id); return c ? clone(c) : null; });
      P.layers.splice(i, 1); st.li = below.id;
      const setB = (arr) => P.frames.forEach((f, fi) => { if (arr[fi]) f.cells.set(below.id, clone(arr[fi])); else f.cells.delete(below.id); });
      push({ bytes: W * H * 4 * P.frames.length * 2, undo: () => { setB(before); P.layers.splice(i, 0, l); P.frames.forEach((f, fi) => { if (cells[fi]) f.cells.set(l.id, cells[fi]); }); st.li = l.id; },
        redo: () => { setB(after); P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); st.li = below.id; } });
    }
    function flip(dir) {
      pixelOp(st.fi, st.li, (x, c) => { const s = clone(c); x.clearRect(0, 0, W, H); x.save(); if (dir === 'h') { x.translate(W, 0); x.scale(-1, 1); } else { x.translate(0, H); x.scale(1, -1); } x.drawImage(s, 0, 0); x.restore(); });
    }
    async function importImage(file) {
      if (!file || !/^image\//.test(file.type)) { toast('Kies een afbeelding (png, jpg, webp of gif).'); return; }
      let bmp; try { bmp = await createImageBitmap(file); } catch { toast('Dit bestand kan ik niet als afbeelding lezen.'); return; }
      const k = Math.min(W / bmp.width, H / bmp.height), w = bmp.width * k, hh = bmp.height * k;
      addLayer(file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 24) || 'Afbeelding', (l) => {
        const c = cell(st.fi, l.id), x = c.getContext('2d'); x.imageSmoothingEnabled = !P.px; x.imageSmoothingQuality = 'high';
        x.drawImage(bmp, (W - w) / 2, (H - hh) / 2, w, hh);
      });
      bmp.close?.();
      toast('De afbeelding staat op een nieuwe laag. Met Verplaatsen (V) schuif je hem op zijn plek.');
    }

    /* --- frames --- */
    function addFrame(copy) {
      if (P.frames.length >= maxF) { toast('Hier passen maximaal ' + maxF + ' frames.'); return; }
      const at = st.fi + 1, f = { cells: new Map(copy ? [...P.frames[st.fi].cells].map(([k, c]) => [k, clone(c)]) : []) };
      P.frames.splice(at, 0, f); const prev = st.fi; st.fi = at;
      push({ bytes: 0, undo: () => { P.frames.splice(P.frames.indexOf(f), 1); st.fi = Math.min(prev, P.frames.length - 1); }, redo: () => { P.frames.splice(at, 0, f); st.fi = at; } });
    }
    function delFrame() {
      if (P.frames.length < 2) { toast('Er moet minstens één frame blijven.'); return; }
      const at = st.fi, f = P.frames[at];
      P.frames.splice(at, 1); st.fi = Math.min(at, P.frames.length - 1);
      push({ bytes: 0, undo: () => { P.frames.splice(at, 0, f); st.fi = at; }, redo: () => { P.frames.splice(P.frames.indexOf(f), 1); st.fi = Math.min(at, P.frames.length - 1); } });
    }
    function moveFrame(dir) {
      const i = st.fi, j = i + dir;
      if (j < 0 || j >= P.frames.length) return;
      const sw = (a, b) => { [P.frames[a], P.frames[b]] = [P.frames[b], P.frames[a]]; };
      sw(i, j); st.fi = j;
      push({ bytes: 0, undo: () => { sw(i, j); st.fi = i; }, redo: () => { sw(i, j); st.fi = j; } });
    }
    // standaard-frames: 8 frames uit het huidige frame (elke laag apart, zodat je daarna nog per laag kunt bijwerken)
    function generate(kind) {
      const n = 8, room = maxF - P.frames.length + 1;
      if (room < 2) { toast('Er is geen plek meer voor extra frames (maximaal ' + maxF + ').'); return; }
      const cnt = Math.min(n, room), base = P.frames[st.fi], old = P.frames.slice(), oldFi = st.fi;
      const made = [];
      for (let k = 0; k < cnt; k++) {
        const t = k / cnt, f = { cells: new Map() };
        for (const [lid, src] of base.cells) {
          const c = mkCanvas(W, H), x = c.getContext('2d');
          x.imageSmoothingEnabled = !P.px;
          x.save();
          if (kind === 'draaien') { x.translate(W / 2, H / 2); x.rotate(t * Math.PI * 2); x.translate(-W / 2, -H / 2); x.drawImage(src, 0, 0); }
          else if (kind === 'pulseren') { const s = 1 + .12 * Math.sin(t * Math.PI * 2); x.translate(W / 2, H / 2); x.scale(s, s); x.translate(-W / 2, -H / 2); x.drawImage(src, 0, 0); }
          else if (kind === 'schuiven') { const dx = Math.round(t * W); x.drawImage(src, dx, 0); x.drawImage(src, dx - W, 0); }
          else if (kind === 'vervagen') { x.globalAlpha = .15 + .85 * (.5 + .5 * Math.cos(t * Math.PI * 2)); x.drawImage(src, 0, 0); }
          else if (kind === 'kleuren') { x.filter = `hue-rotate(${Math.round(t * 360)}deg)`; x.drawImage(src, 0, 0); }
          else if (kind === 'stuiteren') { const dy = -Math.abs(Math.sin(t * Math.PI)) * H * .12; x.drawImage(src, 0, Math.round(dy)); }
          else if (kind === 'wiebelen') { x.translate(W / 2, H / 2); x.rotate(Math.sin(t * Math.PI * 2) * .12); x.translate(-W / 2, -H / 2); x.drawImage(src, 0, 0); }
          x.restore();
          f.cells.set(lid, c);
        }
        made.push(f);
      }
      P.frames.splice(st.fi, 1, ...made);
      const now = P.frames.slice();
      push({ bytes: W * H * 4 * cnt, undo: () => { P.frames.splice(0, P.frames.length, ...old); st.fi = oldFi; }, redo: () => { P.frames.splice(0, P.frames.length, ...now); st.fi = oldFi; } });
      toast(cnt + ' frames gemaakt. Druk op afspelen om het te zien.');
    }
    let playT = 0;
    function togglePlay(on) {
      st.playing = on ?? !st.playing;
      clearInterval(playT);
      if (st.playing) playT = setInterval(() => { st.fi = (st.fi + 1) % P.frames.length; paint(); drawFrames(true); }, 1000 / P.fps);
      playBtn.innerHTML = st.playing ? IC.pause : IC.play; playBtn.title = st.playing ? 'Stoppen' : 'Afspelen'; playBtn.setAttribute('aria-label', playBtn.title);
      paint(); drawFrames();
    }

    /* --- kleuren --- */
    function setColor(c, second) {
      if (second) st.c2 = c; else { st.c1 = c; recent = [c, ...recent.filter(x => x !== c)].slice(0, 8); try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch {} }
      drawColors();
    }

    /* ---------- opbouw ---------- */
    const stage = h('div', { class: 'stu-stage' }, h('div', { class: 'stu-under', style: o.under ? 'background:' + o.under : '' }), view,
      o.guide === 'avatar' ? h('div', { class: 'stu-guide', 'aria-hidden': 'true' }, h('span', { text: 'je avatar' })) : null);
    const wrap = h('div', { class: 'stu-wrap', tabindex: '-1' }, stage, cursor);
    cursor.hidden = true;
    wrap.addEventListener('pointerdown', down);
    wrap.addEventListener('pointermove', move);
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
    wrap.addEventListener('pointerleave', () => { cursor.hidden = true; });
    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
    wrap.addEventListener('wheel', (e) => {
      if (e.target.closest('.stu-txt')) return;
      e.preventDefault();
      const r = wrap.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-e.deltaY * .0025), e.clientX - r.left, e.clientY - r.top);
      else { st.px -= e.deltaX; st.py -= e.deltaY; place(); }
    }, { passive: false });

    const toolBtns = new Map();
    const tools = h('div', { class: 'stu-tools', role: 'toolbar', 'aria-label': 'Gereedschap' }, ...TOOLS.map(([id, t, key]) => {
      const b = h('button', { class: 'stu-tool', type: 'button', html: IC[id], title: t + ' (' + key + ')', 'aria-label': t, 'aria-pressed': 'false', onclick: () => setTool(id) });
      toolBtns.set(id, b); return b;
    }));
    const opts = h('div', { class: 'stu-opts' });
    function setTool(id) {
      endText(true);
      st.tool = id;
      for (const [k, b] of toolBtns) { b.classList.toggle('on', k === id); b.setAttribute('aria-pressed', String(k === id)); }
      wrap.dataset.tool = id;
      drawOpts();
    }
    const range = (label, min, max, step, val, on, fmt) => {
      const out = h('output', { class: 'stu-val' }), inp = h('input', { type: 'range', class: 'vol-range', min, max, step, value: val, 'aria-label': label });
      const show = () => { out.textContent = fmt ? fmt(+inp.value) : inp.value; inp.style.setProperty('--p', ((inp.value - min) / (max - min) * 100) + '%'); };
      inp.addEventListener('input', () => { on(+inp.value); show(); }); show();
      return h('label', { class: 'stu-o' }, h('span', { text: label }), inp, out);
    };
    const toggle = (label, val, on) => { const cb = h('input', { type: 'checkbox' }); cb.checked = val; cb.addEventListener('change', () => on(cb.checked)); return h('label', { class: 'stu-chk' }, cb, h('span', { text: label })); };
    const select = (label, list, val, on) => { const s = h('select', { class: 'inp sm', 'aria-label': label }, ...list.map(([v, t]) => h('option', { value: v, text: t }))); s.value = val; s.addEventListener('change', () => on(s.value)); return h('label', { class: 'stu-o' }, h('span', { text: label }), s); };
    function drawOpts() {
      const t = st.tool, kids = [];
      if (['pen', 'eraser', 'spray', 'line', 'rect', 'oval', 'text'].includes(t)) kids.push(range(t === 'text' ? 'Grootte' : 'Dikte', 1, P.px ? 16 : Math.max(32, Math.round(Math.min(W, H) / 3)), 1, st.size, v => { st.size = v; }, v => v + ' px'));
      if (t !== 'pick' && t !== 'move') kids.push(range('Dekking', 5, 100, 5, Math.round(st.alpha * 100), v => { st.alpha = v / 100; }, v => v + '%'));
      if (t === 'rect' || t === 'oval') kids.push(toggle('Gevuld', st.filled, v => { st.filled = v; }));
      if (t === 'fill') kids.push(range('Tolerantie', 0, 100, 1, st.tol, v => { st.tol = v; }, v => v + '%'));
      if (t === 'text') { kids.push(select('Lettertype', FONTS.map(([n, f]) => [f, n]), st.font, v => { st.font = v; textBox?.live(); })); kids.push(toggle('Vet', st.bold, v => { st.bold = v; textBox?.live(); })); }
      if (['pen', 'eraser', 'spray', 'line', 'rect', 'oval'].includes(t)) kids.push(select('Spiegelen', [['uit', 'Uit'], ['lr', 'Links-rechts'], ['bo', 'Boven-onder'], ['alle', 'Alle vier']], st.sym, v => { st.sym = v; guideSym(); }));
      if (t === 'grad') kids.push(h('small', { class: 'stu-hint', text: 'Sleep over het vlak: van de eerste naar de tweede kleur. Het verloop vult de hele laag.' }));
      if (t === 'move') kids.push(h('small', { class: 'stu-hint', text: 'Sleep om de hele laag te verplaatsen.' }));
      if (t === 'pick') kids.push(h('small', { class: 'stu-hint', text: 'Klik op een kleur in je tekening.' }));
      opts.replaceChildren(...kids);
    }
    const symLines = h('div', { class: 'stu-sym', 'aria-hidden': 'true' }, h('i', { class: 'v' }), h('i', { class: 'h' }));
    stage.append(symLines);
    const guideSym = () => { symLines.dataset.sym = st.sym; };

    // bovenbalk
    const undoBtn = h('button', { class: 'icon-btn', type: 'button', html: IC.undo, title: 'Ongedaan maken (Ctrl+Z)', 'aria-label': 'Ongedaan maken', onclick: undo });
    const redoBtn = h('button', { class: 'icon-btn', type: 'button', html: IC.redo, title: 'Opnieuw (Ctrl+Y)', 'aria-label': 'Opnieuw', onclick: redo });
    const zoomOut = h('span', { class: 'stu-zoom', text: '100%' });
    const pxBox = toggle('Scherpe pixels', P.px, v => { P.px = v; view.classList.toggle('px', v || st.zoom >= 4); drawOpts(); schedulePreview(); });
    function drawTop() { undoBtn.disabled = !hist.length; redoBtn.disabled = !fut.length; }
    const done = h('button', { class: 'glow sm', type: 'button', text: 'Klaar' });
    const top = h('div', { class: 'stu-top' },
      h('div', { class: 'stu-title' }, h('b', { text: 'Tekenstudio' }), h('small', { text: (o.title || '') + ' · ' + W + ' × ' + H })),
      h('div', { class: 'stu-top-mid' }, undoBtn, redoBtn, h('span', { class: 'stu-sep' }),
        h('button', { class: 'icon-btn', type: 'button', html: IC.minus, title: 'Uitzoomen (-)', 'aria-label': 'Uitzoomen', onclick: () => zoomBy(1 / 1.25) }), zoomOut,
        h('button', { class: 'icon-btn', type: 'button', html: IC.plus, title: 'Inzoomen (+)', 'aria-label': 'Inzoomen', onclick: () => zoomBy(1.25) }),
        h('button', { class: 'icon-btn', type: 'button', html: IC.fit, title: 'Passend (0)', 'aria-label': 'Passend maken', onclick: fit }), h('span', { class: 'stu-sep' }), pxBox),
      h('div', { class: 'stu-top-end' }, h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => close(false) }), done));

    // kleuren
    const colBox = h('div', { class: 'stu-sec' });
    function drawColors() {
      const sw = (c, second) => { const i = h('input', { type: 'color', class: 'stu-sw' + (second ? ' two' : ''), value: c, title: second ? 'Tweede kleur (verloop)' : 'Kleur', 'aria-label': second ? 'Tweede kleur' : 'Kleur' }); i.addEventListener('input', () => { if (second) st.c2 = i.value; else st.c1 = i.value; }); i.addEventListener('change', () => setColor(i.value, second)); return i; };
      const chip = (c) => h('button', { class: 'stu-chip', type: 'button', style: 'background:' + c, title: c, 'aria-label': 'Kleur ' + c, onclick: () => setColor(c), oncontextmenu: (e) => { e.preventDefault(); setColor(c, true); } });
      colBox.replaceChildren(h('h4', { text: 'Kleur' }),
        h('div', { class: 'stu-cols' }, sw(st.c1), h('button', { class: 'icon-btn sm', type: 'button', html: IC.swap, title: 'Kleuren wisselen (X)', 'aria-label': 'Kleuren wisselen', onclick: () => { [st.c1, st.c2] = [st.c2, st.c1]; drawColors(); } }), sw(st.c2, true)),
        h('div', { class: 'stu-pal' }, ...PALETTE.map(chip)),
        recent.length ? h('div', { class: 'stu-pal recent' }, h('small', { text: 'Laatst gebruikt' }), ...recent.map(chip)) : null,
        h('small', { class: 'stu-hint', text: 'Rechtsklik op een kleurtje zet hem als tweede kleur.' }));
    }

    // lagen
    const layBox = h('div', { class: 'stu-sec' });
    const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
    fileIn.addEventListener('change', () => { const f = fileIn.files?.[0]; fileIn.value = ''; if (f) importImage(f); });
    function thumb(fi, lid) {
      const c = mkCanvas(40, Math.max(8, Math.round(40 * H / W))), x = c.getContext('2d');
      x.imageSmoothingEnabled = !P.px;
      if (lid) { const s = P.frames[fi].cells.get(lid); if (s) x.drawImage(s, 0, 0, c.width, c.height); }
      else { tx.clearRect(0, 0, W, H); composite(P, fi, tmp); x.drawImage(tmp, 0, 0, c.width, c.height); }
      return c;
    }
    function drawLayers() {
      const l0 = layer();
      const rows = [...P.layers].reverse().map(l => h('div', { class: 'stu-lay' + (l.id === l0.id ? ' on' : '') + (l.visible ? '' : ' off'), role: 'button', tabindex: '0', 'aria-pressed': String(l.id === l0.id),
        onclick: () => { st.li = l.id; drawLayers(); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); st.li = l.id; drawLayers(); } } },
        h('button', { class: 'icon-btn sm', type: 'button', html: l.visible ? IC.eye : IC.eyeOff, title: l.visible ? 'Verbergen' : 'Tonen', 'aria-label': (l.visible ? 'Verberg ' : 'Toon ') + l.name,
          onclick: (e) => { e.stopPropagation(); l.visible = !l.visible; push({ bytes: 0, undo: () => { l.visible = !l.visible; }, redo: () => { l.visible = !l.visible; } }); } }),
        thumb(st.fi, l.id),
        h('span', { class: 'stu-lay-n', text: l.name, title: 'Dubbelklik om te hernoemen', ondblclick: (e) => { e.stopPropagation(); const n = prompt('Naam van de laag', l.name); if (n && n.trim()) { l.name = n.trim().slice(0, 30); drawLayers(); } } })));
      layBox.replaceChildren(h('h4', { text: 'Lagen' }), h('div', { class: 'stu-lays' }, ...rows),
        range('Dekking van de laag', 0, 100, 5, Math.round(l0.opacity * 100), v => { l0.opacity = v / 100; paint(); schedulePreview(); }, v => v + '%'),
        h('div', { class: 'stu-acts' },
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.plus, title: 'Nieuwe laag', 'aria-label': 'Nieuwe laag', onclick: () => addLayer() }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.copy, title: 'Laag dupliceren', 'aria-label': 'Laag dupliceren', onclick: dupLayer }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.up, title: 'Omhoog', 'aria-label': 'Laag omhoog', onclick: () => moveLayer(1) }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.down, title: 'Omlaag', 'aria-label': 'Laag omlaag', onclick: () => moveLayer(-1) }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.merge, title: 'Samenvoegen met de laag eronder', 'aria-label': 'Samenvoegen met de laag eronder', onclick: mergeDown }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.flipH, title: 'Spiegelen (links-rechts)', 'aria-label': 'Laag spiegelen links-rechts', onclick: () => flip('h') }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.flipV, title: 'Spiegelen (boven-onder)', 'aria-label': 'Laag spiegelen boven-onder', onclick: () => flip('v') }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.clear, title: 'Laag leegmaken (dit frame)', 'aria-label': 'Laag leegmaken', onclick: () => pixelOp(st.fi, st.li, x => x.clearRect(0, 0, W, H)) }),
          h('button', { class: 'icon-btn sm', type: 'button', html: IC.trash, title: 'Laag verwijderen', 'aria-label': 'Laag verwijderen', onclick: delLayer })),
        h('button', { class: 'ghost sm stu-up', type: 'button', html: IC.img + '<span>Eigen afbeelding als laag</span>', onclick: () => fileIn.click() }), fileIn);
    }

    // animatie: frames onderaan, standaardanimaties rechts
    const playBtn = h('button', { class: 'icon-btn', type: 'button', html: IC.play, title: 'Afspelen', 'aria-label': 'Afspelen', onclick: () => togglePlay() });
    const frameList = h('div', { class: 'stu-frames', role: 'listbox', 'aria-label': 'Frames' });
    function drawFrames(light) {
      if (light) { frameList.querySelectorAll('.stu-fr').forEach((b, i) => b.classList.toggle('on', i === st.fi)); return; }
      frameList.replaceChildren(...P.frames.map((_, i) => h('button', { class: 'stu-fr' + (i === st.fi ? ' on' : ''), type: 'button', role: 'option', 'aria-selected': String(i === st.fi), title: 'Frame ' + (i + 1),
        onclick: () => { if (st.playing) togglePlay(false); st.fi = i; paint(); drawFrames(); drawLayers(); } }, thumb(i), h('small', { text: String(i + 1) }))));
      frameList.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    const genSel = h('select', { class: 'inp sm', 'aria-label': 'Frames maken' }, h('option', { value: '', text: 'Frames maken…' }), ...GENS.map(([v, t]) => h('option', { value: v, text: t })));
    genSel.addEventListener('change', () => { const v = genSel.value; genSel.value = ''; if (v) generate(v); });
    const fpsBox = range('Snelheid', 1, 24, 1, P.fps, v => { P.fps = v; if (st.playing) togglePlay(true); schedulePreview(); }, v => v + ' fps');
    const timeline = h('div', { class: 'stu-time' },
      h('div', { class: 'stu-time-acts' }, playBtn,
        h('button', { class: 'icon-btn sm', type: 'button', html: IC.plus, title: 'Nieuw leeg frame', 'aria-label': 'Nieuw leeg frame', onclick: () => addFrame(false) }),
        h('button', { class: 'icon-btn sm', type: 'button', html: IC.copy, title: 'Frame dupliceren', 'aria-label': 'Frame dupliceren', onclick: () => addFrame(true) }),
        h('button', { class: 'icon-btn sm', type: 'button', html: IC.left, title: 'Frame naar links', 'aria-label': 'Frame naar links', onclick: () => moveFrame(-1) }),
        h('button', { class: 'icon-btn sm', type: 'button', html: IC.right, title: 'Frame naar rechts', 'aria-label': 'Frame naar rechts', onclick: () => moveFrame(1) }),
        h('button', { class: 'icon-btn sm', type: 'button', html: IC.trash, title: 'Frame verwijderen', 'aria-label': 'Frame verwijderen', onclick: delFrame }),
        toggle('Uienschil', st.onion, v => { st.onion = v; paint(); }), genSel, fpsBox),
      frameList);

    // voorbeeld + standaardanimaties
    const pvBox = h('div', { class: 'stu-pv-art' });
    const animBox = h('div', { class: 'stu-sec' });
    function drawAnim() {
      animBox.replaceChildren(h('h4', { text: 'Standaardanimatie' }),
        h('p', { class: 'stu-hint', text: 'Beweegt je hele tekening, zonder dat je frames hoeft te tekenen. Werkt ook samen met je eigen frames.' }),
        h('div', { class: 'stu-anims' }, ...ANIM.map(a => h('button', { class: 'shop-chip' + (P.a === a ? ' on' : ''), type: 'button', text: ANIM_T[a] || a,
          onclick: () => { P.a = a; drawAnim(); schedulePreview(); } }))),
        P.a !== 'geen' ? range('Duur', 1, 20, .5, P.s, v => { P.s = v; schedulePreview(); }, v => String(v).replace('.', ',') + ' s') : null);
    }
    let pvT = 0, pvUrl = '';
    function schedulePreview() { clearTimeout(pvT); pvT = setTimeout(makePreview, 350); }
    async function makePreview() {
      if (!o.preview) return;
      try {
        const blob = await toBlob(strip(P));
        const url = URL.createObjectURL(blob);
        const old = pvUrl; pvUrl = url;
        pvBox.replaceChildren(o.preview(artOf(url)));
        if (old) setTimeout(() => URL.revokeObjectURL(old), 3000);
      } catch { /* het voorbeeld is niet belangrijk genoeg voor een melding */ }
    }
    const artOf = (u) => ({ u, f: P.frames.length, fps: P.fps, a: P.a, s: P.s });

    const side = h('div', { class: 'stu-side' },
      h('div', { class: 'stu-sec stu-pv' }, h('h4', { text: 'Voorbeeld' }), pvBox, h('small', { class: 'stu-hint', text: 'Zo ziet iedereen het straks.' })),
      colBox, layBox, animBox);
    const root = h('div', { class: 'stu', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tekenstudio: ' + (o.title || '') },
      top, h('div', { class: 'stu-body' }, tools, h('div', { class: 'stu-center' }, opts, wrap), side), timeline);

    /* --- toetsenbord --- */
    const keyMap = Object.fromEntries(TOOLS.map(([id, , k]) => [k.toLowerCase(), id]));
    function key(e) {
      if (textBox) return;
      const typing = e.target.closest?.('input:not([type=range]):not([type=checkbox]):not([type=color]), textarea, select');
      if (e.key === 'Escape') { e.preventDefault(); if (drag) { strokeOn = false; sx.clearRect(0, 0, W, H); drag = null; paint(); } else close(false); return; }
      if (typing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (mod) return;
      if (e.key === ' ') { spaceDown = true; wrap.classList.add('pan'); e.preventDefault(); return; }
      if (e.key === '[') { st.size = Math.max(1, st.size - 1); drawOpts(); return; }
      if (e.key === ']') { st.size = Math.min(200, st.size + 1); drawOpts(); return; }
      if (e.key === '+' || e.key === '=') { zoomBy(1.25); return; }
      if (e.key === '-') { zoomBy(1 / 1.25); return; }
      if (e.key === '0') { fit(); return; }
      if (e.key.toLowerCase() === 'x') { [st.c1, st.c2] = [st.c2, st.c1]; drawColors(); return; }
      const t = keyMap[e.key.toLowerCase()];
      if (t) setTool(t);
    }
    const keyUp = (e) => { if (e.key === ' ') { spaceDown = false; wrap.classList.remove('pan'); } };

    /* --- openen en sluiten --- */
    let closed = false;
    const prevFocus = document.activeElement;
    async function close(keep) {
      if (closed) return;
      if (!keep && st.dirty && !confirm('Je wijzigingen in de tekenstudio weggooien?')) return;
      if (keep) {
        done.disabled = true; done.textContent = 'Even…';
        let art = null;
        try { art = isEmpty(P) ? null : artOf(URL.createObjectURL(await toBlob(strip(P)))); }
        catch (e) { toast(e.message || 'Het plaatje maken lukte niet.'); done.disabled = false; done.textContent = 'Klaar'; return; }
        o.onDone?.(art ? P : null, art);
      }
      closed = true;
      clearInterval(playT); clearTimeout(pvT); ro.disconnect();
      document.removeEventListener('keydown', key, true); document.removeEventListener('keyup', keyUp, true);
      root.remove(); document.documentElement.classList.remove('stu-open');
      if (pvUrl) setTimeout(() => URL.revokeObjectURL(pvUrl), 3000);
      prevFocus?.focus?.();
    }
    done.onclick = () => close(true);
    document.addEventListener('keydown', key, true); document.addEventListener('keyup', keyUp, true);
    document.body.append(root); document.documentElement.classList.add('stu-open');
    const ro = new ResizeObserver(() => { if (!st.fitted) { st.fitted = true; fit(); } });
    ro.observe(wrap);
    guideSym(); setTool('pen'); drawColors(); drawLayers(); drawAnim(); drawFrames(); drawTop(); render(); makePreview();
    requestAnimationFrame(fit);
    toolBtns.get('pen').focus();
    return { close };
  }

  // de gemiddelde kleur van het eerste frame (gewogen naar dekking) en hoeveel van het vlak bedekt is (0-1)
  function avgColor(P) {
    const c = mkCanvas(P.w, P.h); composite(P, 0, c);
    const s = mkCanvas(32, 32), x = s.getContext('2d'); x.drawImage(c, 0, 0, 32, 32);
    const d = x.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0, a = 0;
    for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] / 255; r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; a += k; }
    if (!a) return { hex: '', cover: 0 };
    return { hex: '#' + [r, g, b].map(v => Math.round(v / a).toString(16).padStart(2, '0')).join(''), cover: a / (32 * 32) };
  }
  return { open, fromImage, newProject, isEmpty, strip, toBlob, avgColor };
}
