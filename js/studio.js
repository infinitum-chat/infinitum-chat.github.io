import { _t, _ta } from './i18n.js?v=1.0.118';
import { zeker, vulIn } from './zeker.js?v=1.0.46';
/* v2.0.0 pb125/pb126: de tekenstudio voor Sparks -> Maken (een soort Paint, op volledig scherm).
   Elk item in de editor kan een eigen tekening krijgen (zie ART_SLOT in app.js: de maat van het tekenvlak per plek).

   Wat erin zit:
   - gereedschap: penseel, gum, spuitbus, emmer (vullen, met tolerantie), pipet, lijn, rechthoek, ovaal, verloop, tekst, vormen en stickers
     (ster, hart, bliksem, ... en emoji), selecteren (rechthoek, lasso, toverstaf) en verplaatsen;
     dikte, dekking, gevuld of omlijnd, scherpe pixels, en spiegelen (links-rechts, boven-onder of alle vier) om symmetrisch te tekenen;
   - pb126: het pixelraster: je tekent in blokjes; de grootte van de blokjes kies je zelf (welke kunnen, hangt af van het tekenvlak);
   - twee kleuren (wisselen met X), een palet en je laatst gebruikte kleuren;
   - lagen: nieuw, dupliceren, omhoog/omlaag, samenvoegen, verbergen, dekking per laag, hernoemen, leegmaken, spiegelen, een eigen afbeelding als laag;
     pb126: elke laag kan een eigen animatie krijgen (puls, zweven, draaien, ...): alleen die laag beweegt. Een selectie maak je met
     "Animatie geven" in één keer tot een eigen bewegende laag;
   - selectie bewerken: kopiëren, knippen, plakken, wissen, draaien, spiegelen, groter en kleiner, naar een eigen laag. Tekenen blijft binnen de selectie;
   - sjablonen om mee te beginnen (met je twee kleuren);
   - animatie: frames (nieuw, dupliceren, verplaatsen, verwijderen), frames per seconde, afspelen, uienschil, "Frames maken"
     (8 frames uit het huidige frame), en de standaardanimatie van de app over de hele tekening;
   - ongedaan maken en opnieuw (Ctrl/Cmd+Z, Ctrl+Y), zoomen (Ctrl+scroll, knijpen, + en -), schuiven (spatie of middelste muisknop, twee vingers);
   - rechts een live voorbeeld van het item zelf (zoals iedereen het straks ziet).
   Sneltoetsen: B penseel, E gum, S spuitbus, G emmer, I pipet, L lijn, R rechthoek, O ovaal, U verloop, T tekst, K vormen, M selecteren, V verplaatsen,
   X kleuren wisselen, [ en ] dikte, 0 passend maken; Ctrl+A/D/C/X/V en Delete voor de selectie.

   Bij het insturen worden de animaties van de lagen "gebakken" tot frames (bake): alle frames staan naast elkaar in één plaatje, zodat het item in
   de app zonder JavaScript beweegt. De studio werkt op een kopie van het project: Annuleren laat alles zoals het was, Klaar geeft het project terug
   met een voorbeeld-plaatje (een blob:-adres; pas bij Insturen wordt het geüpload, zie app.js crUpload).
   Een project is { w, h, px, grid, layers: [{ id, name, visible, opacity, anim, as }], frames: [{ cells: Map(laag-id -> canvas) }], fps, a, s }. */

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
    oval: ic(_t('<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>')),
    grad: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M11 4v16" opacity=".6"/><path d="M15 4v16" opacity=".3"/>'),
    text: ic('<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>'),
    stamp: ic('<path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/>'),
    sel: ic('<path d="M4 7V5a1 1 0 0 1 1-1h2M11 4h2M17 4h2a1 1 0 0 1 1 1v2M20 11v2M20 17v2a1 1 0 0 1-1 1h-2M13 20h-2M7 20H5a1 1 0 0 1-1-1v-2M4 13v-2"/>'),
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
    cut: ic('<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8 16L19 3M16 16L5 3"/>'),
    paste: ic('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>'),
    trash: ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    merge: ic('<path d="M7 4v5a5 5 0 0 0 5 5 5 5 0 0 1 5 5v1"/><path d="M17 4v5a5 5 0 0 1-2 4"/><path d="M14 17l3 3 3-3"/>'),
    img: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
    flipH: ic('<path d="M12 3v18"/><path d="M8 7L3 12l5 5V7zM16 7l5 5-5 5V7z"/>'),
    flipV: ic('<path d="M3 12h18"/><path d="M7 8l5-5 5 5H7zM7 16l5 5 5-5H7z"/>'),
    rot: ic('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
    bigger: ic('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
    smaller: ic('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
    layer: ic('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
    anim: ic('<path d="M5 12a7 7 0 0 1 12-5l2 2"/><path d="M19 4v5h-5"/><path d="M19 12a7 7 0 0 1-12 5l-2-2"/><path d="M5 20v-5h5"/>'),
    desel: ic('<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M9 9l6 6M15 9l-6 6"/>'),
    all: ic('<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/><path d="M9 12l2 2 4-4"/>'),
    play: ic('<path d="M7 4l13 8-13 8z"/>'),
    pause: ic('<path d="M7 4v16M17 4v16"/>'),
    swap: ic('<path d="M7 4L3 8l4 4"/><path d="M3 8h12a4 4 0 0 1 4 4"/><path d="M17 20l4-4-4-4"/><path d="M21 16H9a4 4 0 0 1-4-4"/>'),
    clear: ic('<path d="M5 5l14 14"/><rect x="3" y="3" width="18" height="18" rx="2"/>'),
    obj: ic('<path d="M5 3l13 7.5-5.6 1.6L9.6 18z"/><path d="M13 13l5 5"/>'),
    center: ic('<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><rect x="8" y="8" width="8" height="8" rx="1"/>'),
    sticker: ic('<path d="M20 12a8 8 0 1 1-8-8h3l5 5z"/><path d="M15 4v5h5"/><path d="M9 14s1 1.5 3 1.5 3-1.5 3-1.5M9.5 10h.01M14.5 10h.01"/>'),
    lock: ic('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    unlock: ic('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>'),
    grip: ic('<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>'),
    dots: ic('<path d="M5 12h.01M12 12h.01M19 12h.01"/>'),
    brush: ic('<path d="M9.5 14.5L19 5a2.1 2.1 0 0 1 3 3l-9.5 9.5"/><path d="M7 15c-2 0-3 1.5-3 3.5 0 .8-.5 1.5-1 2 3 0 7-1 7-4.5a2 2 0 0 0-3-1z"/>')
  };
  const TOOLS = [
    _ta(['obj', 'Onderdelen kiezen, verslepen, groter maken en draaien', 'A'], 1), _ta(['pen', 'Penseel', 'B'], 1), _ta(['eraser', 'Gum', 'E'], 1), _ta(['spray', 'Spuitbus', 'S'], 1), _ta(['fill', 'Emmer (vullen)', 'G'], 1), _ta(['pick', 'Pipet (kleur pakken)', 'I'], 1),
    _ta(['line', 'Lijn', 'L'], 1), _ta(['rect', 'Rechthoek', 'R'], 1), _ta(['oval', 'Ovaal', 'O'], 1), _ta(['grad', 'Verloop', 'U'], 1), _ta(['text', 'Tekst', 'T'], 1), _ta(['stamp', 'Vormen en stickers', 'K'], 1),
    _ta(['sel', 'Selecteren', 'M'], 1), _ta(['move', 'Verplaatsen', 'V'], 1)
  ];
  const PALETTE = ['#000000', '#ffffff', '#7f7f7f', '#c3c3c3', '#ff004d', '#ff7a00', '#ffd400', '#3ee06b', '#00b3a4', '#29adff', '#2f5bff', '#7c5cff',
    '#c04cff', '#ff6ad5', '#8b4513', '#ffccaa', '#1d2b53', '#0b0f2a', '#83769c', '#ffe9b0'];
  const FONTS = [_ta(['Sans', 'system-ui, -apple-system, "Segoe UI", sans-serif'], 0, 1), _ta(['Serif', 'Georgia, "Times New Roman", serif'], 0, 1), _ta(['Mono', 'ui-monospace, Menlo, Consolas, monospace'], 0, 1),
    _ta(['Rond', '"Arial Rounded MT Bold", "Nunito", system-ui, sans-serif'], 0, 1), _ta(['Handschrift', '"Comic Sans MS", "Chalkboard SE", "Segoe Print", cursive'], 0, 1), _ta(['Dik', 'Impact, "Arial Black", sans-serif'], 0, 1),
    // pb279: de lettertypen die met de app meekomen (assets/fonts)
    _ta(['Pixel', '"Press Start 2P", monospace'], 0, 1), _ta(['Retro', '"Silkscreen", monospace'], 0, 1), _ta(['Terminal', '"VT323", monospace'], 0, 1), _ta(['Graffiti', '"Permanent Marker", cursive'], 0, 1), _ta(['Sierlijk', '"Great Vibes", cursive'], 0, 1),
    _ta(['Gotisch', '"UnifrakturMaguntia", serif'], 0, 1), _ta(['Strip', '"Bangers", cursive'], 0, 1), _ta(['Surf', '"Pacifico", cursive'], 0, 1), _ta(['Lobster', '"Lobster", cursive'], 0, 1), _ta(['Sci-fi', '"Orbitron", sans-serif'], 0, 1),
    _ta(['Poster', '"Bebas Neue", sans-serif'], 0, 1), _ta(['Krijt', '"Caveat", cursive'], 0, 1), _ta(['Zacht', '"Comfortaa", sans-serif'], 0, 1), _ta(['Arcade', '"Audiowide", sans-serif'], 0, 1), _ta(['Funky', '"Righteous", sans-serif'], 0, 1),
    _ta(['Horror', '"Creepster", cursive'], 0, 1), _ta(['Bubbel', '"Fredoka", sans-serif'], 0, 1), _ta(['Chic', '"Playfair Display", serif'], 0, 1), _ta(['Sport', '"Russo One", sans-serif'], 0, 1), _ta(['Neonbuis', '"Monoton", cursive'], 0, 1)];
  // een lettertype eerst laden (anders tekent het canvas met een ander lettertype), dan fn()
  const withFont = (f, fn) => { fn(); try { document.fonts.load('700 40px ' + f).then(() => fn(), () => {}); } catch {} };
  const GENS = [_ta(['draaien', 'Draaien'], 1), _ta(['pulseren', 'Pulseren'], 1), _ta(['schuiven', 'Schuiven'], 1), _ta(['vervagen', 'In- en uitfaden'], 1), _ta(['kleuren', 'Kleuren wisselen'], 1), _ta(['stuiteren', 'Stuiteren'], 1), _ta(['wiebelen', 'Wiebelen'], 1)];
  // vormen (in een vlak van 24 x 24, net als de iconen)
  const SHAPES = [
    _ta(['ster', 'Ster', 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z'], 1),
    _ta(['hart', 'Hart', 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z'], 1),
    _ta(['bliksem', 'Bliksem', 'M13 2L4 14h7l-1 8 9-12h-7z'], 1),
    _ta(['vlam', 'Vlam', 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 0 2 1 3 2 3-1-3 0-6 1-9z'], 1),
    _ta(['wolk', 'Wolkje', 'M7 18a5 5 0 0 1-.9-9.9A6 6 0 0 1 17.6 7 4.5 4.5 0 0 1 18 18z'], 1),
    _ta(['maan', 'Maan', 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z'], 1),
    _ta(['druppel', 'Druppel', 'M12 2s7 7.5 7 12.5a7 7 0 0 1-14 0C5 9.5 12 2 12 2z'], 1),
    _ta(['diamant', 'Diamant', 'M6 3h12l4 6-10 12L2 9z'], 1),
    _ta(['kroon', 'Kroon', 'M3 19L2 6l5 5 5-7 5 7 5-5-1 13z'], 1),
    _ta(['pijl', 'Pijl', 'M3 9h11V4l8 8-8 8v-5H3z'], 1),
    _ta(['driehoek', 'Driehoek', 'M12 3l10 18H2z'], 1),
    _ta(['cirkel', 'Cirkel', 'M12 2a10 10 0 1 0 .01 0z'], 1),
    _ta(['vonk', 'Vonk', 'M12 2c.8 5.5 4.5 9.2 10 10-5.5.8-9.2 4.5-10 10-.8-5.5-4.5-9.2-10-10 5.5-.8 9.2-4.5 10-10z'], 1),
    _ta(['zeshoek', 'Zeshoek', 'M7 3h10l5 9-5 9H7l-5-9z'], 1),   // pb279: meer vormen
    _ta(['vierster', 'Vierpuntster', 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'], 1),
    _ta(['bloem', 'Bloem', 'M12 8a3.2 3.2 0 1 1 0-.01M12 2a3 3 0 0 1 3 4.2 3 3 0 1 1 1.8 5.6 3 3 0 1 1-2 5.6A3 3 0 0 1 12 22a3 3 0 0 1-2.8-4.6 3 3 0 1 1-2-5.6 3 3 0 1 1 1.8-5.6A3 3 0 0 1 12 2z'], 1),
    _ta(['ballon', 'Tekstballon', 'M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'], 1),
    _ta(['schild', 'Schild', 'M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z'], 1),
    _ta(['zon', 'Zon', 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM11 0h2v5h-2zM11 19h2v5h-2zM0 11h5v2H0zM19 11h5v2h-5zM3.5 5l1.4-1.4 3.5 3.5L7 8.5zM15.6 16.9l1.4-1.4 3.5 3.5-1.4 1.4zM3.5 19l3.5-3.5 1.4 1.4L4.9 20.4zM15.6 7.1L19 3.6l1.4 1.4-3.5 3.5z'], 1),
    _ta(['muzieknoot', 'Muzieknoot', 'M9 17.5a3.5 3.5 0 1 1-2-3.2V3l12-2v13.5a3.5 3.5 0 1 1-2-3.2V5.4L9 6.8z'], 1),
    _ta(['ruit', 'Ruit', 'M12 1l10 11-10 11L2 12z'], 1),
    _ta(['halvemaan', 'Sikkel', 'M15 2a10 10 0 1 0 7 17A8 8 0 0 1 15 2z'], 1),
    _ta(['pootje', 'Pootje', 'M12 12c3 0 6 3.5 6 6.5S15 22 12 20.5 6 21.5 6 18.5 9 12 12 12zM5 7.5a2 2.5 0 1 1 0 5 2 2.5 0 0 1 0-5zM19 7.5a2 2.5 0 1 1 0 5 2 2.5 0 0 1 0-5zM9 2.5a2 2.5 0 1 1 0 5 2 2.5 0 0 1 0-5zM15 2.5a2 2.5 0 1 1 0 5 2 2.5 0 0 1 0-5z'], 1),
    _ta(['emoji', 'Emoji', ''], 1)
  ];
  const PATHS = {};
  const shapePath = (id) => PATHS[id] || (PATHS[id] = new Path2D((SHAPES.find(s => s[0] === id) || SHAPES[0])[2]));
  const HIST_MAX = 160e6;   // bytes aan ongedaan-maken (pixeldata) die we bewaren
  const RECENT_KEY = 'inf-studio-recent';
  let nextId = 1;
  let CLIP = null;   // het klembord: { c (canvas), w, h } (blijft bewaard tussen het openen van de studio)
  const uid = () => 'l' + (nextId++) + Math.random().toString(36).slice(2, 6);
  const mkCanvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
  const clone = (c) => { const n = mkCanvas(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };
  const maxFrames = (P) => Math.max(1, Math.min(24, Math.floor(12288 / P.w)));   // pb153: de strook mag 12288 px breed (onder de grens van Safari)
  const frac = (x) => x - Math.floor(x);
  const hasFilter = (() => { try { return 'filter' in mkCanvas(1, 1).getContext('2d'); } catch { return false; } })();
  // de blokgroottes van het pixelraster die op dit tekenvlak passen (8 tot 160 blokjes breed)
  const gridSizes = (w, hh) => [2, 3, 4, 5, 6, 8, 10, 12, 15, 16, 20, 24, 30, 32, 40].filter(g => w % g === 0 && hh % g === 0 && w / g >= 8 && w / g <= 160 && hh / g >= 4);

  /* ---------- projecten ---------- */
  const newLayer = (name) => ({ id: uid(), name, visible: true, opacity: 1, anim: 'geen', as: 3 });
  const FIT = ['rek', 'gat', 'rand'];   // pb285: hoe stroken van een meeschuivende profielachtergrond zich aanpassen
  function newProject(w, hh, px) {
    return { w, h: hh, px: !!px, grid: 0, layers: [newLayer(_t('Laag 1'))], frames: [{ cells: new Map() }], fps: 8, a: 'geen', s: 4 };
  }
  function copyProject(P) {
    const Q = { w: P.w, h: P.h, px: P.px, grid: P.grid || 0, fps: P.fps, a: P.a, s: P.s, m: P.m, r: P.r, layers: P.layers.map(l => ({ anim: 'geen', as: 3, ...l, obj: l.obj ? { ...l.obj } : undefined, _c: undefined })),
      frames: P.frames.map(f => ({ cells: new Map([...f.cells].map(([k, c]) => [k, clone(c)])) })) };
    objSync(Q);
    return Q;
  }
  // een bestaand plaatje (een strook met f frames) als project: één laag, elk frame een stuk van de strook
  async function fromImage(url, w, hh, f, extra) {
    const img = await loadImg(url);
    const P = newProject(w, hh, extra.px);
    Object.assign(P, { fps: extra.fps || 8, a: extra.a || 'geen', s: extra.s || 4, m: extra.m === 'mee' ? 'mee' : undefined, r: FIT.includes(extra.r) ? extra.r : undefined });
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
    return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error(_t('Dit plaatje kon ik niet laden.'))); i.src = src; });
  }
  const blank = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return false; return true; };
  // v2.2.307: Chrome zet een plaatje pas om als de browser even niets te doen heeft; is die druk (animaties), dan doen we het na een halve seconde meteen
  const toBlob = (c) => new Promise((res, rej) => { let af = false; const klaar = (b) => { if (af) return; af = true; clearTimeout(t); if (b) res(b); else rej(new Error(_t('Het plaatje maken lukte niet.'))); };
    const t = setTimeout(() => { if (af) return; try { const q = atob(c.toDataURL('image/png').split(',')[1]), u = new Uint8Array(q.length); for (let i = 0; i < q.length; i++) u[i] = q.charCodeAt(i); klaar(new Blob([u], { type: 'image/png' })); } catch { /* dan wachten op de browser */ } }, 500);
    c.toBlob(klaar, 'image/png'); });
  // pb126: een project bewaren (concepten, IndexedDB) en terugzetten; lege vlakken worden niet bewaard
  async function serialize(P) {
    const frames = [], objs = new Set(P.layers.filter(l => l.obj).map(l => l.id)), imgs = {};
    for (const f of P.frames) { const cells = {}; for (const [k, c] of f.cells) if (!objs.has(k) && !blank(c)) cells[k] = await toBlob(c); frames.push(cells); }
    for (const l of P.layers) if (l.obj && l._img) imgs[l.id] = await toBlob(l._img);   // pb152: de foto van een onderdeel
    return { w: P.w, h: P.h, px: P.px, grid: P.grid || 0, fps: P.fps, a: P.a, s: P.s, m: P.m, r: P.r, layers: P.layers.map(({ _c, _img, ...l }) => ({ ...l, obj: l.obj ? { ...l.obj } : undefined })), frames, imgs };
  }
  async function deserialize(o) {
    const P = { w: o.w, h: o.h, px: !!o.px, grid: o.grid || 0, fps: o.fps || 8, a: o.a || 'geen', s: o.s || 4, m: o.m === 'mee' ? 'mee' : undefined, r: FIT.includes(o.r) ? o.r : undefined, layers: (o.layers || []).map(l => ({ anim: 'geen', as: 3, ...l })), frames: [] };
    if (!P.layers.length) P.layers = [newLayer(_t('Laag 1'))];
    for (const cells of o.frames || [{}]) {
      const m = new Map();
      for (const [k, b] of Object.entries(cells || {})) {
        try { const bmp = await createImageBitmap(b); const c = mkCanvas(P.w, P.h); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close?.(); m.set(k, c); } catch { /* kapot stukje: overslaan */ }
      }
      P.frames.push({ cells: m });
    }
    if (!P.frames.length) P.frames = [{ cells: new Map() }];
    for (const l of P.layers) {
      if (!l.obj) continue;
      const b = o.imgs?.[l.id];
      if (b) { try { const bmp = await createImageBitmap(b); const c = mkCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close?.(); l._img = c; } catch {} }
      if (l.obj.t === 'foto' && !l._img) { delete l.obj; continue; }   // de foto is kwijt: dan een gewone (lege) laag
    }
    objSync(P);
    return P;
  }

  /* ---------- animatie per laag ("bakken") ----------
     plan: hoeveel frames het plaatje krijgt en hoe snel. Zonder laag-animaties: de getekende frames. Met: genoeg frames voor een vloeiende lus
     (zo'n 12 per seconde, maximaal maxFrames), en elke laag maakt een heel aantal rondjes in die lus, zodat hij naadloos doorloopt. */
  function plan(P) {
    const F = P.frames.length, anims = P.layers.filter(l => l.visible && l.anim && l.anim !== 'geen');
    if (!anims.length) return { N: F, fps: P.fps, F, baked: false };
    const T = Math.max(...anims.map(l => l.as || 3), F > 1 ? F / P.fps : 0);
    const N = Math.max(Math.min(maxFrames(P), 2), Math.min(maxFrames(P), Math.max(F, Math.round(T * 12))));
    const fps = Math.max(1, Math.min(24, Math.round(N / T)));
    return { N, fps, F, baked: true, T: N / fps };
  }
  function boxOf(c, cache) {
    if (cache?.has(c)) return cache.get(c);
    const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const b = x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    cache?.set(c, b);
    return b;
  }
  // één laag tekenen met zijn animatie op moment t (0-1)
  function drawAnimated(x, c, kind, t, x0, alpha, cache, pixel) {
    const b = boxOf(c, cache);
    if (!b) return;
    const cx = x0 + b.x + b.w / 2, cy = b.y + b.h / 2, TAU = Math.PI * 2;
    x.save();
    x.globalAlpha = alpha;
    x.imageSmoothingEnabled = !pixel;
    let tx = 0, ty = 0, rot = 0, sc = 1;
    if (kind === 'puls') sc = 1 + .12 * Math.sin(t * TAU);
    else if (kind === 'zweven') ty = -Math.sin(t * TAU) * Math.max(2, b.h * .1);
    else if (kind === 'draaien') rot = t * TAU;
    else if (kind === 'schudden') rot = Math.sin(t * TAU * 2) * .14;
    else if (kind === 'stuiteren') ty = -Math.abs(Math.sin(t * Math.PI)) * Math.max(3, b.h * .3);
    else if (kind === 'knipperen') x.globalAlpha = alpha * (.2 + .8 * (.5 + .5 * Math.cos(t * TAU)));
    else if (kind === 'regenboog' && hasFilter) x.filter = _t('hue-rotate({0}deg)', Math.round(t * 360));
    if (pixel) { tx = Math.round(tx); ty = Math.round(ty); }
    x.translate(cx + tx, cy + ty); if (rot) x.rotate(rot); if (sc !== 1) x.scale(sc, sc); x.translate(-cx, -cy);
    if (kind === 'glans') {   // een lichtstreep die over de laag schuift (alleen over wat getekend is)
      const tmp = mkCanvas(c.width, c.height), y = tmp.getContext('2d');
      y.drawImage(c, 0, 0);
      y.globalCompositeOperation = 'source-atop';
      const p = b.x - b.w * .6 + t * b.w * 2.2, g = y.createLinearGradient(p, 0, p + b.w * .5, b.h * .3);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      y.fillStyle = g; y.fillRect(0, 0, c.width, c.height);
      x.drawImage(tmp, x0, 0);
    } else x.drawImage(c, x0, 0);
    x.restore();
  }
  // frame i (van pl.N) van het hele project in `into` op x0
  function compositeAt(P, pl, i, into, x0 = 0, cache) {
    const x = into.getContext('2d');
    const fu = !pl.baked ? i : Math.floor(frac(i / pl.N * Math.max(1, Math.round(pl.T * P.fps / pl.F))) * pl.F) % pl.F;
    const f = P.frames[fu] || P.frames[0];
    for (const l of P.layers) {
      if (!l.visible) continue;
      const c = f.cells.get(l.id);
      if (!c) continue;
      if (pl.baked && l.anim && l.anim !== 'geen') drawAnimated(x, c, l.anim, frac(i / pl.N * Math.max(1, Math.round(pl.T / (l.as || 3)))), x0, l.opacity, cache, P.px || !!P.grid);
      else { x.globalAlpha = l.opacity; x.drawImage(c, x0, 0); x.globalAlpha = 1; }
    }
    x.globalAlpha = 1;
  }
  // een getekend frame (zonder laag-animaties), voor het tekenvlak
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
  // alle frames naast elkaar in één plaatje (zo staat het in de shop)
  function strip(P) {
    const pl = plan(P), c = mkCanvas(P.w * pl.N, P.h), cache = new Map();
    for (let i = 0; i < pl.N; i++) compositeAt(P, pl, i, c, i * P.w, cache);
    return c;
  }
  const isEmpty = (P) => P.frames.every(f => [...f.cells.values()].every(blank));
  // de gemiddelde kleur van het eerste frame (gewogen naar dekking) en hoeveel van het vlak bedekt is (0-1)
  function avgColor(P) {
    const c = mkCanvas(P.w, P.h); composite(P, 0, c);
    const s = mkCanvas(32, 32), x = s.getContext('2d'); x.drawImage(c, 0, 0, 32, 32);
    const d = x.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0, a = 0;
    for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] / 255; r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; a += k; }
    if (!a) return { hex: '', cover: 0 };
    return { hex: '#' + [r, g, b].map(v => Math.round(v / a).toString(16).padStart(2, '0')).join(''), cover: a / (32 * 32) };
  }

  /* ---------- sjablonen (met je eigen twee kleuren) ---------- */
  const rnd = (seed) => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
  const mixHex = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); const ch = (n, s) => (n >> s) & 255; return '#' + [16, 8, 0].map(s => Math.round(ch(p, s) + (ch(q, s) - ch(p, s)) * t).toString(16).padStart(2, '0')).join(''); };
  const roundRect = (x, a, b, w, hh, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + hh, r); x.arcTo(a + w, b + hh, a, b + hh, r); x.arcTo(a, b + hh, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const TPL_BG = [
    _ta(['sterren', 'Sterrenhemel', (x, W, H, c1, c2) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mixHex(c2, '#000000', .8)); g.addColorStop(1, mixHex(c2, '#000000', .35)); x.fillStyle = g; x.fillRect(0, 0, W, H); },
      'knipperen', (x, W, H, c1) => { const r = rnd(7); for (let i = 0; i < W * H / 900; i++) { x.globalAlpha = .4 + r() * .6; x.fillStyle = r() < .2 ? c1 : '#ffffff'; const s = r() < .1 ? 2.2 : 1.1; x.beginPath(); x.arc(r() * W, r() * H, s * Math.max(1, W / 400), 0, 7); x.fill(); } x.globalAlpha = 1; }], 1),
    _ta(['zonsondergang', 'Zonsondergang', (x, W, H, c1, c2) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b1055'); g.addColorStop(.55, c2); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,240,200,.85)'; x.beginPath(); x.arc(W / 2, H * .78, Math.min(W, H) * .22, 0, 7); x.fill(); }], 1),
    _ta(['golven', 'Golven', (x, W, H, c1, c2) => { x.fillStyle = c1; x.fillRect(0, 0, W, H); for (let k = 0; k < 4; k++) { x.fillStyle = mixHex(c2, c1, k * .2); x.globalAlpha = .55; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 4) x.lineTo(i, H * (.35 + k * .16) + Math.sin(i / W * Math.PI * 4 + k) * H * .06); x.lineTo(W, H); x.fill(); } x.globalAlpha = 1; }], 1),
    _ta(['bubbels', 'Bubbels', (x, W, H, c1, c2) => { x.fillStyle = mixHex(c2, '#000000', .55); x.fillRect(0, 0, W, H); },
      'zweven', (x, W, H, c1, c2) => { const r = rnd(11); for (let i = 0; i < 26; i++) { x.globalAlpha = .2 + r() * .4; x.fillStyle = i % 3 ? c2 : c1; x.beginPath(); x.arc(W * .08 + r() * W * .84, H * .1 + r() * H * .8, (4 + r() * 26) * Math.max(1, W / 360), 0, 7); x.fill(); } x.globalAlpha = 1; }], 1),
    _ta(['confetti', 'Confetti', (x, W, H, c1, c2) => { const r = rnd(5), cols = [c1, c2, '#ffd400', '#ff6ad5', '#29adff', '#3ee06b']; for (let i = 0; i < W * H / 500; i++) { x.save(); x.translate(r() * W, r() * H); x.rotate(r() * 7); x.fillStyle = cols[i % cols.length]; const s = Math.max(2, W / 120); x.fillRect(-s, -s / 2, s * 2, s); x.restore(); } }], 1),
    _ta(['ruit', 'Ruitjes', (x, W, H, c1, c2) => { const s = Math.max(4, Math.round(Math.min(W, H) / 8)); for (let a = 0; a < W; a += s) for (let b = 0; b < H; b += s) { x.fillStyle = ((a + b) / s) % 2 ? c1 : c2; x.fillRect(a, b, s, s); } }], 1),
    _ta(['streep', 'Strepen', (x, W, H, c1, c2) => { x.fillStyle = c1; x.fillRect(0, 0, W, H); x.fillStyle = c2; const s = Math.max(6, Math.round(Math.min(W, H) / 10)); x.save(); x.rotate(-Math.PI / 4); for (let i = -H * 2; i < W * 2; i += s * 2) x.fillRect(i, -W * 2, s, W * 4 + H * 4); x.restore(); }], 1)
  ];
  const TPL_BD = [
    _ta(['neon', 'Neonrand', (x, W, H, c1, c2) => { const w = W * .07; x.shadowColor = c1; x.shadowBlur = W * .06; x.lineWidth = w; const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, c1); g.addColorStop(1, c2); x.strokeStyle = g; roundRect(x, w / 2 + 2, w / 2 + 2, W - w - 4, H - w - 4, W * .28); x.stroke(); x.shadowBlur = 0; }, 'puls'], 1),
    _ta(['dubbel', 'Dubbele rand', (x, W, H, c1, c2) => { x.lineWidth = W * .045; x.strokeStyle = c1; roundRect(x, W * .03, W * .03, W * .94, H * .94, W * .28); x.stroke(); x.strokeStyle = c2; roundRect(x, W * .1, W * .1, W * .8, H * .8, W * .22); x.stroke(); }], 1),
    _ta(['sterkrans', 'Sterrenkrans', (x, W, H, c1, c2) => { const n = 12, R = W * .44; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; x.save(); x.translate(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R); x.rotate(a); const s = W * .055; x.scale(s / 12, s / 12); x.translate(-12, -12); x.fillStyle = i % 2 ? c2 : c1; x.fill(shapePath('ster')); x.restore(); } }, 'draaien'], 1),
    _ta(['stippel', 'Stippelrand', (x, W, H, c1, c2) => { const n = 28, R = W * .45; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; x.fillStyle = i % 2 ? c2 : c1; x.beginPath(); x.arc(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R, W * .028, 0, 7); x.fill(); } }], 1),
    _ta(['hoeken', 'Hoekjes', (x, W, H, c1, c2) => { x.lineWidth = W * .06; x.lineCap = 'round'; x.strokeStyle = c1; const a = W * .06, L = W * .28; for (const [px, py, dx, dy] of [[a, a, 1, 1], [W - a, a, -1, 1], [a, H - a, 1, -1], [W - a, H - a, -1, -1]]) { x.beginPath(); x.moveTo(px, py + dy * L); x.lineTo(px, py); x.lineTo(px + dx * L, py); x.stroke(); } x.fillStyle = c2; for (const [px, py] of [[a, a], [W - a, a], [a, H - a], [W - a, H - a]]) { x.beginPath(); x.arc(px, py, W * .035, 0, 7); x.fill(); } }], 1),
    _ta(['vlammen', 'Vlammen', (x, W, H, c1, c2) => { const n = 16, R = W * .43; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; x.save(); x.translate(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R); x.rotate(a + Math.PI / 2); const s = W * .09; x.scale(s / 12, s / 12); x.translate(-12, -14); const g = x.createLinearGradient(0, 2, 0, 22); g.addColorStop(0, c2); g.addColorStop(1, c1); x.fillStyle = g; x.fill(shapePath('vlam')); x.restore(); } }, 'schudden'], 1)
  ];
  const TPL_ICON = ['ster', 'hart', 'bliksem', 'kroon', 'diamant', 'vlam', 'vonk', 'maan'].map(id => [id, (SHAPES.find(s => s[0] === id) || [])[1], (x, W, H, c1, c2) => {
    const m = W * .1; x.save(); x.translate(m, m); x.scale((W - 2 * m) / 24, (H - 2 * m) / 24);
    const g = x.createLinearGradient(0, 0, 24, 24); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fill(shapePath(id));
    x.lineWidth = 1.6 * 24 / (W - 2 * m) * Math.max(1, W / 32); x.strokeStyle = mixHex(c2, '#000000', .45); x.stroke(shapePath(id)); x.restore();
  }, 'glans']);

  /* ---------- pb152: onderdelen (zoals in Canva) ----------
     Een laag kan een onderdeel zijn in plaats van een tekening: een vorm, tekst, sticker (emoji) of foto, met een plek, maat en draaiing (obj).
     Je kunt het steeds blijven aanpassen (kleur, verloop, rand, lettertype, effect, draaien); de laag wordt dan opnieuw getekend en staat in elk frame
     hetzelfde. De animatie van de laag laat het onderdeel bewegen. obj = { t: 'vorm'|'tekst'|'sticker'|'foto', x, y, w, h, r (graden), fh, fv (spiegelen),
     f1, f2 (verloop, '' = geen), fa (richting), sc, sw (rand), rad (hoeken, %), fx ('geen'|'schaduw'|'gloed'|'omlijning'), fxc, vorm, txt, font, bold, ital, al, emoji }.
     Een foto zit (als canvas) in laag._img; het getekende onderdeel in laag._c. */
  const OBJ_SHAPES = [_ta(['rect', 'Rechthoek', 'M2 4h20v16H2z'], 1), _ta(['oval', 'Ovaal', 'M12 4a10 8 0 1 0 .01 0z'], 1), ...SHAPES.filter(x => x[0] !== 'emoji' && x[0] !== 'cirkel')];
  const OBJ_FX = [_ta(['geen', 'Geen'], 1), _ta(['schaduw', 'Schaduw'], 1), _ta(['gloed', 'Gloed'], 1), _ta(['omlijning', 'Omlijning'], 1)];
  const OBJ_T = _ta({ vorm: 'Vorm', tekst: 'Tekst', sticker: 'Sticker', foto: 'Foto', vak: 'Vak' }, 'vorm', 'tekst', 'sticker', 'foto', 'vak');
  /* pb152b: basisvakken. Een vak (t: 'vak', soort: 'tekst' | 'beeld', txt = wat erin hoort) zie je alleen in de studio, als stippellijn met uitleg;
     je vult het met één klik (tekst, sticker, vorm of foto) en dan wordt het dat onderdeel, op dezelfde plek en maat. Een leeg vak komt niet in het item. */
  const VAK_T = _ta({ tekst: 'Tekst hier', beeld: 'Sticker, vorm of foto hier' }, 'tekst', 'beeld');
  /* pb152b: scènes: groepjes onderdelen die al mooi samen staan. x/y = deel van het vlak, s = maat als deel van de kortste kant (ar = hoogte/breedte),
     op = dekking, anim/as = beweging van dat onderdeel */
  const SCENES = [
    _ta(['Sterrenhemel', [['vorm', { vorm: 'maan', x: .7, y: .08, s: .26, f1: '#fde68a', fx: 'gloed', fxc: '#fde68a', anim: 'zweven', as: 6 }], ['vorm', { vorm: 'vonk', x: .1, y: .14, s: .1, f1: '#ffffff', anim: 'knipperen', as: 2 }],
      ['vorm', { vorm: 'vonk', x: .42, y: .34, s: .06, f1: '#c4b5fd', anim: 'knipperen', as: 3 }], ['vorm', { vorm: 'ster', x: .84, y: .66, s: .07, f1: '#ffffff', anim: 'knipperen', as: 2.5 }], ['vorm', { vorm: 'vonk', x: .2, y: .72, s: .08, f1: '#fde68a', anim: 'knipperen', as: 3.5 }]]], 0),
    _ta(['Zonsondergang', [['vorm', { vorm: 'oval', x: .32, y: .5, s: .55, f1: '#fde047', f2: '#fb923c', fa: 180, fx: 'gloed', fxc: '#fb923c', anim: 'puls', as: 5 }], ['vorm', { vorm: 'rect', x: 0, y: .8, w: 1, h: .2, rel2: true, f1: '#7c3aed', f2: '#1e1b4b', fa: 180 }]]], 0),
    _ta(['Regenboog', [['sticker', { emoji: '🌈', x: .3, y: .12, s: .5, anim: 'zweven', as: 5 }], ['vorm', { vorm: 'wolk', x: .14, y: .5, s: .28, ar: .7, f1: '#ffffff', op: .9 }], ['vorm', { vorm: 'wolk', x: .62, y: .54, s: .24, ar: .7, f1: '#ffffff', op: .9 }]]], 0),
    _ta(['Vuurwerk', [['vorm', { vorm: 'vonk', x: .14, y: .16, s: .22, f1: '#f472b6', fx: 'gloed', fxc: '#f472b6', anim: 'puls', as: 2 }], ['vorm', { vorm: 'vonk', x: .58, y: .1, s: .28, f1: '#facc15', fx: 'gloed', fxc: '#facc15', anim: 'puls', as: 2.5 }],
      ['vorm', { vorm: 'vonk', x: .4, y: .5, s: .18, f1: '#38bdf8', fx: 'gloed', fxc: '#38bdf8', anim: 'puls', as: 1.8 }], ['vorm', { vorm: 'ster', x: .8, y: .6, s: .1, f1: '#ffffff', anim: 'knipperen', as: 1.5 }]]], 0),
    _ta(['Wolkjes', [['vorm', { vorm: 'wolk', x: .06, y: .14, s: .34, ar: .7, f1: '#ffffff', op: .85, anim: 'zweven', as: 7 }], ['vorm', { vorm: 'wolk', x: .56, y: .3, s: .26, ar: .7, f1: '#ffffff', op: .7, anim: 'zweven', as: 9 }], ['vorm', { vorm: 'wolk', x: .3, y: .64, s: .2, ar: .7, f1: '#ffffff', op: .6, anim: 'zweven', as: 6 }]]], 0),
    _ta(['Hartjes', [['vorm', { vorm: 'hart', x: .12, y: .2, s: .2, f1: '#f472b6', f2: '#be185d', anim: 'puls', as: 2 }], ['vorm', { vorm: 'hart', x: .66, y: .1, s: .14, f1: '#fb7185', anim: 'zweven', as: 4 }],
      ['vorm', { vorm: 'hart', x: .78, y: .58, s: .18, f1: '#f9a8d4', anim: 'zweven', as: 5 }], ['vorm', { vorm: 'hart', x: .36, y: .66, s: .1, f1: '#fda4af', anim: 'puls', as: 3 }]]], 0),
    _ta(['Bubbels', [['vorm', { vorm: 'oval', x: .1, y: .6, s: .2, f1: '#bae6fd', sc: '#ffffff', sw: 2, op: .5, anim: 'zweven', as: 5 }], ['vorm', { vorm: 'oval', x: .4, y: .3, s: .12, f1: '#a5f3fc', sc: '#ffffff', sw: 2, op: .45, anim: 'zweven', as: 4 }],
      ['vorm', { vorm: 'oval', x: .72, y: .5, s: .24, f1: '#c7d2fe', sc: '#ffffff', sw: 2, op: .4, anim: 'zweven', as: 6 }], ['vorm', { vorm: 'oval', x: .82, y: .12, s: .09, f1: '#bae6fd', sc: '#ffffff', sw: 2, op: .5, anim: 'zweven', as: 3 }]]], 0),
    _ta(['Bliksem', [['vorm', { vorm: 'bliksem', x: .14, y: .1, s: .4, ar: 1.3, f1: '#facc15', fx: 'gloed', fxc: '#facc15', anim: 'knipperen', as: 1.5 }], ['vorm', { vorm: 'bliksem', x: .66, y: .3, s: .28, ar: 1.3, f1: '#38bdf8', fx: 'gloed', fxc: '#38bdf8', anim: 'knipperen', as: 2 }]]], 0),
  ];
  // pb152b: indelingen (basisvakken), voor brede vlakken (banner, wolkje, kaartje) en voor hoge of vierkante
  const LAYOUTS_WIDE = [
    _ta(['Tekst in het midden', [['vak', { soort: 'tekst', x: .2, y: .28, w: .6, h: .44 }]]], 0),
    _ta(['Beeld links, tekst rechts', [['vak', { soort: 'beeld', x: .05, y: .15, s: .7 }], ['vak', { soort: 'tekst', x: .34, y: .3, w: .58, h: .4 }]]], 0),
    _ta(['Tekst links, beeld rechts', [['vak', { soort: 'tekst', x: .06, y: .3, w: .58, h: .4 }], ['vak', { soort: 'beeld', x: .76, y: .15, s: .7 }]]], 0),
    _ta(['Beelden aan de zijkanten', [['vak', { soort: 'beeld', x: .03, y: .2, s: .6 }], ['vak', { soort: 'beeld', x: .84, y: .2, s: .6 }]]], 0),
  ];
  const LAYOUTS_TALL = [
    _ta(['Beeld boven, tekst onder', [['vak', { soort: 'beeld', x: .25, y: .1, s: .5 }], ['vak', { soort: 'tekst', x: .12, y: .68, w: .76, h: .12 }]]], 0),
    _ta(['Groot beeld in het midden', [['vak', { soort: 'beeld', x: .15, y: .2, s: .7 }]]], 0),
    _ta(['Titel bovenaan', [['vak', { soort: 'tekst', x: .1, y: .06, w: .8, h: .12 }]]], 0),
    _ta(['Vier hoeken', [['vak', { soort: 'beeld', x: .04, y: .04, s: .2 }], ['vak', { soort: 'beeld', x: .76, y: .04, s: .2 }], ['vak', { soort: 'beeld', x: .04, y: .8, s: .2 }], ['vak', { soort: 'beeld', x: .76, y: .8, s: .2 }]]], 0),
  ];
  // pb152b: kleuren die passen (harmonieën) en leesbaarheid
  const hexRgb = (hx) => { const n = parseInt(String(hx).slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  function hexHsl(hx) {
    let [r, g, b] = hexRgb(hx).map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    const hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [hh * 60, s, l];
  }
  function hslHex(hh, s, l) {
    hh = ((hh % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
    return rgbHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }
  // kleuren die bij `hx` passen: complementair, twee buren en lichter/donkerder
  function harmony(hx) {
    const [hh, s, l] = hexHsl(hx), s2 = Math.max(.35, s);
    return [hslHex(hh + 180, s2, l), hslHex(hh + 30, s2, l), hslHex(hh - 30, s2, l), hslHex(hh, s2, Math.min(.9, l + .22)), hslHex(hh, s2, Math.max(.12, l - .22))];
  }
  const lumOf = (hx) => { const [r, g, b] = hexRgb(hx).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  // een mooi kleurenpalet om mee te beginnen (Verras me): achtergrond, tweede achtergrond, twee kleuren, accent, tekst en effect
  function smartPalette(rnd) {
    rnd = rnd || Math.random;
    const hh = rnd() * 360, dark = rnd() < .7, kind = ['analoog', 'complementair', 'triade', 'split'][Math.floor(rnd() * 4)];
    const off = kind === 'analoog' ? [0, 28, -28] : kind === 'complementair' ? [0, 180, 20] : kind === 'triade' ? [0, 120, 240] : [0, 150, 210];
    const sat = .55 + rnd() * .35;
    const bg1 = dark ? hslHex(hh + off[0], sat * .7, .1 + rnd() * .06) : hslHex(hh + off[0], sat * .6, .9 + rnd() * .05);
    const bg2 = dark ? hslHex(hh + off[1] * .3, sat * .75, .2 + rnd() * .08) : hslHex(hh + off[1] * .3, sat * .6, .8 + rnd() * .06);
    const c1 = hslHex(hh + off[1], sat, dark ? .62 : .5), c2 = hslHex(hh + off[2], sat, dark ? .66 : .46), accent = hslHex(hh + off[1] + 15, Math.min(1, sat + .1), dark ? .7 : .42);
    const text = contrast('#ffffff', bg1) > contrast('#111827', bg1) ? '#ffffff' : '#111827';
    return { dark, kind, bg1, bg2, c1, c2, accent, text, fx: dark ? c1 : hslHex(hh + off[1], sat, .3) };
  }
  const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  const STICKERS = ['⭐', '✨', '💖', '🔥', '🌙', '☀️', '🌈', '⚡', '🎵', '👑', '💎', '🌸', '🍀', '🦋', '🐱', '🎮', '👾', '🚀', '🍕', '😎'];
  function objName(o) {
    if (o.t === 'tekst') return _t('Tekst: {0}', ((o.txt || '').split('\n')[0].slice(0, 18) || '…'));
    if (o.t === 'vorm') return _t('Vorm: {0}', ((OBJ_SHAPES.find(x => x[0] === o.vorm) || [])[1] || o.vorm));
    if (o.t === 'sticker') return _t('Sticker {0}', (o.emoji || ''));
    if (o.t === 'vak') return _t('Vak: {0}', (o.soort === 'tekst' ? 'tekst' : 'beeld'));
    return _t('Foto');
  }
  // een nieuw onderdeel; d = eigen waarden (bij rel: plek en maat als deel van het vlak, 0-1)
  function objNew(t, W, H, d) {
    const m = Math.min(W, H);
    const o = { t, x: 0, y: 0, w: m * .4, h: m * .4, r: 0, fh: false, fv: false, f1: '#7c5cff', f2: '', fa: 135, sc: '#ffffff', sw: 0, rad: 0, fx: 'geen', fxc: '#000000',
      vorm: 'rect', txt: _t('Jouw tekst'), font: FONTS[0][1], bold: true, ital: false, al: 'center', emoji: '⭐' };
    if (t === 'tekst') { o.w = W * .7; o.h = Math.min(H * .22, o.w * .28); o.f1 = '#ffffff'; }
    if (t === 'sticker') { o.w = o.h = m * .32; }
    if (t === 'vorm') { o.w = m * .5; o.h = m * .36; }
    if (t === 'vak') { o.soort = 'beeld'; o.txt = ''; }
    const e = { ...(d || {}) };
    if (e.rel) { for (const [k, s] of [['x', W], ['y', H], ['w', W], ['h', H]]) if (typeof e[k] === 'number') e[k] *= s; delete e.rel; }
    if (typeof e.s === 'number') { e.w = e.s * m; e.h = e.w * (e.ar || 1); }   // pb152b: maat als deel van de kortste kant
    delete e.s; delete e.ar; delete e.op; delete e.rel2;
    if (e.sq) { e.h = e.w * (e.sq === true ? 1 : e.sq); delete e.sq; }   // vierkant (of met deze verhouding), gerekend vanaf de breedte
    delete e.anim; delete e.as; delete e.name;
    Object.assign(o, e);
    if (t === 'tekst' && !d?.keepW) { fitText(o); if (o.w > W * .92) { const k = W * .92 / o.w; o.w *= k; o.h *= k; } }
    delete o.keepW;
    if (d?.x === undefined) o.x = (W - o.w) / 2;
    if (d?.y === undefined) o.y = (H - o.h) / 2;
    return o;
  }
  // tekst: het vak even breed maken als de tekst (de hoogte bepaalt de lettergrootte); het midden blijft staan
  const measureX = mkCanvas(1, 1).getContext('2d');
  function fitText(o) {
    const lines = String(o.txt || '').split('\n'), n = Math.max(1, lines.length), fs = Math.max(4, o.h / (n * 1.18));
    measureX.font = `${o.ital ? 'italic ' : ''}${o.bold ? 700 : 400} ${fs}px ${o.font || FONTS[0][1]}`;
    const nw = Math.max(fs, Math.max(1, ...lines.map(t => measureX.measureText(t).width)) * 1.04), cx = o.x + o.w / 2;
    o.w = nw; o.x = cx - nw / 2;
  }
  function objFill(x, o, w, hh) {
    if (!o.f2) return o.f1;
    const a = (o.fa ?? 135) * Math.PI / 180, dx = Math.sin(a) * w / 2, dy = -Math.cos(a) * hh / 2;
    const g = x.createLinearGradient(-dx, -dy, dx, dy); g.addColorStop(0, o.f1); g.addColorStop(1, o.f2); return g;
  }
  const rrPath = (w, hh, rad) => { const p = new Path2D(), r = Math.max(0, Math.min(w, hh) / 2 * (rad || 0) / 100), a = -w / 2, b = -hh / 2;
    if (!r) { p.rect(a, b, w, hh); return p; }
    p.moveTo(a + r, b); p.arcTo(a + w, b, a + w, b + hh, r); p.arcTo(a + w, b + hh, a, b + hh, r); p.arcTo(a, b + hh, a, b, r); p.arcTo(a, b, a + w, b, r); p.closePath(); return p; };
  function objPath(o, w, hh) {
    if (o.vorm === 'rect') return rrPath(w, hh, o.rad);
    if (o.vorm === 'oval') { const p = new Path2D(); p.ellipse(0, 0, w / 2, hh / 2, 0, 0, Math.PI * 2); return p; }
    const p = new Path2D(); p.addPath(shapePath(o.vorm), new DOMMatrix().translate(-w / 2, -hh / 2).scale(w / 24, hh / 24)); return p;
  }
  // het onderdeel van laag l (opnieuw) tekenen in l._c
  function renderObj(l, W, H) {
    const o = l.obj;
    if (!l._c || l._c.width !== W || l._c.height !== H) l._c = mkCanvas(W, H);
    const x = l._c.getContext('2d'), w = Math.max(1, o.w), hh = Math.max(1, o.h), m = Math.min(w, hh);
    x.clearRect(0, 0, W, H);
    x.save();
    x.translate(o.x + w / 2, o.y + hh / 2); x.rotate((o.r || 0) * Math.PI / 180); x.scale(o.fh ? -1 : 1, o.fv ? -1 : 1);
    const glow = () => { if (o.fx === 'schaduw') { x.shadowColor = o.fxc; x.shadowBlur = Math.max(2, m * .08); x.shadowOffsetX = x.shadowOffsetY = Math.max(1, m * .04); } else if (o.fx === 'gloed') { x.shadowColor = o.fxc; x.shadowBlur = Math.max(4, m * .2); } };
    const noGlow = () => { x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetX = x.shadowOffsetY = 0; };
    x.lineJoin = 'round'; x.lineCap = 'round';
    if (o.t === 'vak') { /* een vak zie je alleen in de studio (als stippellijn), niet in het item */ }
    else if (o.t === 'tekst') {
      const lines = String(o.txt || '').split('\n'), n = Math.max(1, lines.length), fam = o.font || FONTS[0][1];
      const fnt = (s) => `${o.ital ? 'italic ' : ''}${o.bold ? 700 : 400} ${s}px ${fam}`;
      x.font = fnt(100);
      const wide = Math.max(1, ...lines.map(t => x.measureText(t).width));
      const fs = Math.max(4, Math.min(hh / (n * 1.18), 100 * w / wide * .98));
      x.font = fnt(fs); x.textBaseline = 'middle'; x.textAlign = o.al === 'left' ? 'left' : o.al === 'right' ? 'right' : 'center';
      const tx = o.al === 'left' ? -w / 2 : o.al === 'right' ? w / 2 : 0, y0 = -n * fs * 1.18 / 2 + fs * 1.18 / 2;
      if (o.fx === 'omlijning') { x.strokeStyle = o.fxc; x.lineWidth = Math.max(1.5, fs * .16); lines.forEach((t, i) => x.strokeText(t, tx, y0 + i * fs * 1.18)); }
      glow(); x.fillStyle = objFill(x, o, w, hh);
      lines.forEach((t, i) => x.fillText(t, tx, y0 + i * fs * 1.18));
      if (o.fx === 'gloed') lines.forEach((t, i) => x.fillText(t, tx, y0 + i * fs * 1.18));
    } else if (o.t === 'sticker') {
      x.font = `100px ${EMOJI_FONT}`;
      const mw = Math.max(1, x.measureText(o.emoji || '⭐').width), fs = Math.min(hh * .86, 100 * w * .96 / mw);
      x.font = `${fs}px ${EMOJI_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      if (o.fx === 'omlijning') { x.strokeStyle = o.fxc; x.lineWidth = Math.max(2, fs * .1); x.strokeText(o.emoji || '⭐', 0, fs * .04); }
      glow(); x.fillText(o.emoji || '⭐', 0, fs * .04);
    } else if (o.t === 'foto' && l._img) {
      const p = rrPath(w, hh, o.rad);
      if (o.fx === 'omlijning') { x.strokeStyle = o.fxc; x.lineWidth = Math.max(2, m * .08); x.stroke(p); }
      if (o.fx !== 'geen' && o.fx !== 'omlijning') { glow(); x.fillStyle = '#000'; x.fill(p); noGlow(); }
      x.save(); x.clip(p); x.drawImage(l._img, -w / 2, -hh / 2, w, hh); x.restore();
      if (o.sw > 0) { x.strokeStyle = o.sc; x.lineWidth = o.sw; x.stroke(p); }
    } else {
      const p = objPath(o, w, hh);
      if (o.fx === 'omlijning') { x.strokeStyle = o.fxc; x.lineWidth = Math.max(2, m * .1) + (o.sw || 0); x.stroke(p); }
      if (o.leeg) { x.strokeStyle = o.sc; x.lineWidth = Math.max(1, o.sw || 0); glow(); x.stroke(p); noGlow(); }   // pb303: alleen de rand (niet gevuld)
      else {
        glow(); x.fillStyle = objFill(x, o, w, hh); x.fill(p);
        if (o.fx === 'gloed') x.fill(p);
      }
      noGlow();
      if (o.sw > 0) { x.strokeStyle = o.sc; x.lineWidth = o.sw; x.stroke(p); }
    }
    x.restore();
    return l._c;
  }
  // de onderdelen van een project in elk frame zetten (en tekenen als dat nog niet gebeurd is)
  function objSync(P, force) {
    for (const l of P.layers) {
      if (!l.obj) continue;
      if (force || !l._c) renderObj(l, P.w, P.h);
      for (const f of P.frames) if (f.cells.get(l.id) !== l._c) f.cells.set(l.id, l._c);
    }
  }
  // pb152: een onderdeel aan een project toevoegen (voor de sjablonen in de editor); d zoals bij objNew, plus anim, as, name
  function addObj(P, t, d, img) {
    const l = newLayer('');
    l.obj = objNew(t, P.w, P.h, d);
    if (img) l._img = img;
    if (d?.anim) { l.anim = d.anim; l.as = d.as || 3; }
    if (typeof d?.op === 'number') l.opacity = Math.max(.05, Math.min(1, d.op));
    l.name = d?.name || objName(l.obj); l.auto = !d?.name;
    P.layers.push(l);
    const L0 = P.layers[0];
    if (P.layers.length === 2 && !L0.obj && L0.name === 'Laag 1' && P.frames.every(f => { const c = f.cells.get(L0.id); return !c || blank(c); })) {
      P.layers.shift(); P.frames.forEach(f => f.cells.delete(L0.id));   // de lege eerste laag van een nieuw project is niet nodig
    }
    objSync(P);
    return l;
  }
  // pb287b: een sjabloon (geschilderde achtergrond of rand in twee kleuren) als tekenlaag achteraan; voor de AI-ontwerper (stand Slimst)
  function addPaint(P, id, c1, c2) {
    const t = TPL_BG.concat(TPL_BD).find(x => x[0] === id);
    if (!t) return false;
    const L0 = P.layers[0];
    if (L0 && !L0.obj && L0.name === 'Laag 1' && P.frames.every(f => { const c = f.cells.get(L0.id); return !c || blank(c); })) { P.layers.shift(); P.frames.forEach(f => f.cells.delete(L0.id)); }
    const one = (name, draw, anim, at) => {
      const l = newLayer(name), c = mkCanvas(P.w, P.h);
      draw(c.getContext('2d'), P.w, P.h, c1, c2);
      P.frames.forEach((f, i) => f.cells.set(l.id, i ? clone(c) : c));
      if (anim) { l.anim = anim; l.as = 3; }
      P.layers.splice(at, 0, l);
    };
    if (t[4]) { one(t[1], t[2], '', 0); one(t[1] + ' (beweegt)', t[4], t[3], 1); } else one(t[1], t[2], t[3], 0);
    objSync(P);
    return true;
  }
  // pb152b: alle onderdelen van een project anders opmaken (stijl-knoppen); fn(obj, laag, nummer) past obj aan
  function restyleProject(P, fn) {
    let i = 0;
    for (const l of P.layers) if (l.obj && l.obj.t !== 'vak') { fn(l.obj, l, i++); if (l.obj.t === 'tekst') fitText(l.obj); }
    objSync(P, true);
  }
  const countVak = (P) => P.layers.filter(l => l.obj?.t === 'vak').length;

  /* ---------- de studio ---------- */
  // o = { title, slot, w, h, px, project, maxFrames, under (CSS-achtergrond onder het tekenvlak, bijv. je avatar), guide ('avatar' | ''), kind ('bg' | 'border' | 'icon'),
  //       preview(art) -> Element, onDone(project, art), onAutosave(project),
  //       mount (pb151: de studio zit in een ander scherm, zoals de Sparks-editor: geen Annuleren/Klaar, Escape sluit niet), extra (Element bovenaan rechts) }
  function open(o) {
    const hosted = !!o.mount;
    const opt = o;   // pb152b: (binnen drawObj is `o` het onderdeel)
    const P = o.project ? copyProject(o.project) : newProject(o.w, o.h, o.px);
    if (o.flow && !o.project) { P.m = 'mee'; P.r = 'rek'; }   // pb285: en rekt standaard mee   // pb284b: een nieuwe profielachtergrond schuift standaard mee met de onderdelen (een bestaande houdt haar keuze)
    const W = P.w, H = P.h, maxF = Math.min(o.maxFrames || 24, maxFrames(P));
    const sizes = gridSizes(W, H);
    if (P.grid && !sizes.includes(P.grid)) P.grid = 0;
    const st = { tool: 'pen', c1: '#ffffff', c2: '#7c5cff', size: Math.max(1, Math.round(Math.min(W, H) / (P.px ? 32 : 40))), alpha: 1, filled: true, tol: 24, sym: 'uit',
      font: FONTS[0][1], bold: true, shape: 'ster', emoji: '⭐', selMode: 'rect', fi: 0, li: P.layers[0].id, zoom: 1, px: 0, py: 0, onion: false, playing: false, dirty: false,
      bsize: 1, lastGrid: sizes[Math.floor(sizes.length / 2)] || 0, osel: false };
    let recent = []; try { recent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(c => /^#[0-9a-f]{6}$/.test(c)).slice(0, 8); } catch {}
    const hist = [], fut = []; let histBytes = 0;
    const G = () => P.grid || (P.px ? 1 : 0);   // blokgrootte; 0 = gewoon (zacht) tekenen
    const sizeNow = () => P.grid ? st.bsize : st.size;

    const view = mkCanvas(W, H), vx = view.getContext('2d');
    view.className = 'stu-cv' + (P.px ? ' px' : '');
    const stroke = mkCanvas(W, H), sx = stroke.getContext('2d');
    const tmp = mkCanvas(W, H), tx = tmp.getContext('2d');
    const SS = Math.max(1, Math.min(4, Math.floor(2048 / Math.max(W, H))));   // de selectie-rand op een fijner raster, zodat hij dun blijft als je inzoomt
    const selCv = mkCanvas(W * SS, H * SS), selX = selCv.getContext('2d'); selCv.className = 'stu-selcv';
    let strokeAt = '';   // pb303: '' = in de laag zelf, 'na' = op een nieuwe laag boven deze (die komt er pas als er iets getekend is), 'top' = een los onderdeel bovenop
    let strokeOn = false, strokeMode = 'pen';   // pen = erbij tekenen, erase = weghalen, replace = de laag vervangen (verplaatsen)
    let sel = null;   // de selectie: { m: canvas met het masker }

    const cell = (fi, lid) => {
      const f = P.frames[fi]; let c = f.cells.get(lid);
      if (!c) { c = mkCanvas(W, H); f.cells.set(lid, c); }
      return c;
    };
    const layer = () => P.layers.find(l => l.id === st.li) || P.layers[0];

    /* --- tekenen op het scherm --- */
    let raf = 0, playI = 0, playPl = null, playCache = null;
    const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
    const maskStroke = () => { if (sel && strokeOn && strokeMode !== 'replace') { sx.globalCompositeOperation = 'destination-in'; sx.drawImage(sel.m, 0, 0); sx.globalCompositeOperation = 'source-over'; } };
    function render() {
      vx.clearRect(0, 0, W, H);
      if (st.playing && playPl) { compositeAt(P, playPl, playI, view, 0, playCache); return; }
      if (st.onion && st.fi > 0) {
        tx.clearRect(0, 0, W, H); composite(P, st.fi - 1, tmp);
        vx.globalAlpha = .28; vx.drawImage(tmp, 0, 0); vx.globalAlpha = 1;
      }
      maskStroke();
      const f = P.frames[st.fi], loose = () => { vx.globalAlpha = st.alpha; vx.drawImage(stroke, 0, 0); };
      for (const l of P.layers) {
        if (!l.visible) continue;
        const c = f.cells.get(l.id);
        if (l.id === st.li && strokeOn && !strokeAt) {
          tx.clearRect(0, 0, W, H);
          if (strokeMode !== 'replace' && c) tx.drawImage(c, 0, 0);
          tx.globalCompositeOperation = strokeMode === 'erase' ? 'destination-out' : 'source-over';
          tx.globalAlpha = strokeMode === 'replace' ? 1 : st.alpha;
          tx.drawImage(stroke, 0, 0);
          tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over';
          vx.globalAlpha = l.opacity; vx.drawImage(tmp, 0, 0);
        } else if (c) { vx.globalAlpha = l.opacity; vx.drawImage(c, 0, 0); }
        if (l.id === st.li && strokeOn && strokeAt === 'na') loose();
      }
      if (strokeOn && strokeAt === 'top') loose();
      vx.globalAlpha = 1;
    }
    // een streek vastleggen in de laag (met ongedaan maken)
    function commitStroke() {
      if (!strokeOn) return;
      maskStroke();
      const mode = strokeMode, at = strokeAt; strokeAt = '';
      if (at) {   // pb303: de nieuwe laag komt er pas nu, met de streek erin: samen één stap, en geen stap als je naast het vlak tekende
        if (boxOf(stroke)) { addLayer(_t('Tekening'), (l) => { const x = cell(st.fi, l.id).getContext('2d'); x.globalAlpha = st.alpha; x.drawImage(stroke, 0, 0); x.globalAlpha = 1; }, false, toolName()); st.osel = false; drawObj(); }
        strokeOn = false; sx.clearRect(0, 0, W, H); paint(); return;
      }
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
    const vuil = new Set();   // v2.2.307: lagen waarvan het plaatje op zijn plek is veranderd (samen maken, js/samen.js: alleen die hoeven opnieuw bekeken te worden)
    function push(e, label) {
      if (e.lid) vuil.add(e.lid);
      hist.push(e); histBytes += e.bytes || 0; fut.length = 0;
      while (hist.length > 1 && histBytes > HIST_MAX) histBytes -= hist.shift().bytes || 0;
      changed();
      o.onPush?.(label || toolName());   // pb279: de Sparks-editor houdt één geschiedenis bij
    }
    const toolName = () => ({ pen: _t('Penseel'), eraser: _t('Gegumd'), fill: 'Gevuld', move: _t('Verplaatst'), sel: 'Selectie aangepast', obj: _t('Aangepast') })[st.tool] || (TOOLS.find(t => t[0] === st.tool)?.[1] || 'Tekenen').split(',')[0];
    const VAST_T = _t('Deze laag staat vast. Maak hem eerst los met het slotje bij Lagen.');   // pb304
    function pixelOp(fi, lid, fn, label) {
      if (P.layers.find(l => l.id === lid)?.obj) { toast(_t('Dit is een onderdeel ({0}). Pas het rechts aan bij Onderdeel, of zet het daar om naar een tekening.', objName(P.layers.find(l => l.id === lid).obj))); return; }
      if (P.layers.find(l => l.id === lid)?.locked) { toast(VAST_T); return; }
      const c = cell(fi, lid), x = c.getContext('2d');
      const before = x.getImageData(0, 0, W, H);
      fn(x, c);
      const after = x.getImageData(0, 0, W, H);
      { const a = new Uint32Array(before.data.buffer), b = new Uint32Array(after.data.buffer); let i = 0; while (i < a.length && a[i] === b[i]) i++; if (i === a.length) return; }   // pb303: niets veranderd = geen stap
      const put = (d) => { const cc = P.frames[fi]?.cells.get(lid); if (cc) cc.getContext('2d').putImageData(d, 0, 0); };
      push({ lid, bytes: before.data.length * 2, undo: () => { put(before); goto(fi, lid); }, redo: () => { put(after); goto(fi, lid); } }, label);
    }
    const goto = (fi, lid) => { if (P.frames[fi]) st.fi = fi; if (lid && P.layers.some(l => l.id === lid)) st.li = lid; };
    const undo = () => { const e = hist.pop(); if (!e) return; histBytes -= e.bytes || 0; e.undo(); if (e.lid) vuil.add(e.lid); fut.push(e); changed(); drawObj(); };
    const redo = () => { const e = fut.pop(); if (!e) return; e.redo(); if (e.lid) vuil.add(e.lid); hist.push(e); histBytes += e.bytes || 0; changed(); drawObj(); };
    let autoT = 0;
    function changed() {
      st.dirty = true;
      objSync(P);
      paint(); drawLayers(); drawFrames(); drawTop(); schedulePreview();
      if (o.onAutosave) { clearTimeout(autoT); autoT = setTimeout(() => { autoT = 0; o.onAutosave(P); }, 4000); }   // pb126: concept bewaren (na 4 s rust)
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
    // een blokje (of een vierkant van n blokjes) op het raster, met spiegelen
    function block(x, y, n) {
      const g = G(), s = n * g, bx = Math.floor(x / g) * g - Math.floor((n - 1) / 2) * g, by = Math.floor(y / g) * g - Math.floor((n - 1) / 2) * g;
      sx.fillRect(bx, by, s, s);
      if (st.sym === 'lr' || st.sym === 'alle') sx.fillRect(W - bx - s, by, s, s);
      if (st.sym === 'bo' || st.sym === 'alle') sx.fillRect(bx, H - by - s, s, s);
      if (st.sym === 'alle') sx.fillRect(W - bx - s, H - by - s, s, s);
    }
    function dab(x, y) {   // één stip van het penseel (of de gum) in de streek
      sx.fillStyle = strokeMode === 'erase' ? '#000' : st.c1;
      if (G()) { block(x, y, sizeNow()); return; }
      for (const [a, b] of symPts(x, y)) { sx.beginPath(); sx.arc(a, b, st.size / 2, 0, Math.PI * 2); sx.fill(); }
    }
    function seg(x0, y0, x1, y1) {   // een stuk streek: stipjes op kleine afstand, zodat er geen gaten vallen
      const g = G(), d = Math.hypot(x1 - x0, y1 - y0), step = g ? Math.max(.5, g / 2) : Math.max(.5, st.size / 6), n = Math.max(1, Math.ceil(d / step));
      for (let i = 1; i <= n; i++) dab(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
    }
    function spray(x, y) {
      sx.fillStyle = st.c1;
      const g = G(), r = Math.max(2, (g ? st.bsize * g * 2 : st.size * 1.5)), dots = g ? Math.max(1, Math.ceil(st.bsize * 1.5)) : Math.ceil(r * 1.2), s = P.px ? 1 : Math.max(1, st.size / 8);
      for (const [a, b] of symPts(x, y)) for (let i = 0; i < dots; i++) {
        const t = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
        if (g) { const bx = Math.floor((a + Math.cos(t) * rr) / g) * g, by = Math.floor((b + Math.sin(t) * rr) / g) * g; sx.fillRect(bx, by, g, g); }
        else sx.fillRect(Math.floor(a + Math.cos(t) * rr), Math.floor(b + Math.sin(t) * rr), s, s);
      }
    }
    // pb126: wat in de streek staat omzetten naar blokjes (het midden van elk blokje bepaalt de kleur)
    function pixelate(g) {
      if (!g || g === 1) return;
      const img = sx.getImageData(0, 0, W, H), d = img.data, o2 = Math.floor(g / 2);
      for (let by = 0; by < H; by += g) for (let bx = 0; bx < W; bx += g) {
        const ci = ((Math.min(H - 1, by + o2)) * W + Math.min(W - 1, bx + o2)) * 4, on = d[ci + 3] > 100;
        const r = d[ci], gg = d[ci + 1], b = d[ci + 2];
        for (let y = by; y < by + g && y < H; y++) for (let x = bx; x < bx + g && x < W; x++) { const i = (y * W + x) * 4; if (on) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; } else d[i + 3] = 0; }
      }
      sx.putImageData(img, 0, 0);
    }
    const snap = (v) => { const g = G(); return g ? Math.round(v / g) * g : v; };
    function shape(kind, x0, y0, x1, y1, shift) {
      sx.clearRect(0, 0, W, H);
      if (shift || kind === 'stamp') {
        if (kind === 'line') { const a = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * (Math.PI / 4), d = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(a) * d; y1 = y0 + Math.sin(a) * d; }
        else if (shift || st.shape !== 'emoji') { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0 || 1) * d; y1 = y0 + Math.sign(y1 - y0 || 1) * d; }
      }
      const g = G();
      if (g && kind !== 'stamp') { x0 = snap(x0); y0 = snap(y0); x1 = snap(x1); y1 = snap(y1); }
      const lw = g ? sizeNow() * g : st.size;
      sx.strokeStyle = sx.fillStyle = st.c1; sx.lineWidth = lw; sx.lineCap = sx.lineJoin = g ? 'square' : 'round';
      const draw = (a, b, c, d) => {
        if (kind === 'line') {
          if (g) { const ga = Math.floor(a / g), gb = Math.floor(b / g), gc = Math.floor(c / g), gd = Math.floor(d / g), n = Math.max(Math.abs(gc - ga), Math.abs(gd - gb)) || 1; for (let i = 0; i <= n; i++) block((ga + (gc - ga) * i / n) * g + g / 2, (gb + (gd - gb) * i / n) * g + g / 2, sizeNow()); }
          else { sx.beginPath(); sx.moveTo(a, b); sx.lineTo(c, d); sx.stroke(); }
          return;
        }
        const x = Math.min(a, c), y = Math.min(b, d), w = Math.abs(c - a), hh = Math.abs(d - b);
        if (kind === 'rect') { if (st.filled) sx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)); else sx.strokeRect(x + lw / 2, y + lw / 2, Math.max(0, w - lw), Math.max(0, hh - lw)); }
        else if (kind === 'oval') { sx.beginPath(); sx.ellipse(x + w / 2, y + hh / 2, Math.max(.5, w / 2 - (st.filled ? 0 : lw / 2)), Math.max(.5, hh / 2 - (st.filled ? 0 : lw / 2)), 0, 0, Math.PI * 2); if (st.filled) sx.fill(); else sx.stroke(); }
        else if (kind === 'stamp') {
          if (w < 2 || hh < 2) return;
          sx.save();
          if (st.shape === 'emoji') { sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.font = `${Math.round(hh * .9)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; sx.fillText(st.emoji || '⭐', x + w / 2, y + hh / 2 + hh * .04, w); }
          else { sx.translate(x, y); sx.scale(w / 24, hh / 24); if (st.filled) sx.fill(shapePath(st.shape)); else { sx.lineWidth = lw * 24 / Math.max(w, 1); sx.stroke(shapePath(st.shape)); } }
          sx.restore();
        }
      };
      draw(x0, y0, x1, y1);
      if (kind !== 'line' || !g) {   // (lijnen in blokjes spiegelen al via block)
        if (st.sym === 'lr' || st.sym === 'alle') draw(W - x0, y0, W - x1, y1);
        if (st.sym === 'bo' || st.sym === 'alle') draw(x0, H - y0, x1, H - y1);
        if (st.sym === 'alle') draw(W - x0, H - y0, W - x1, H - y1);
      }
      if (g > 1 && kind !== 'line' && kind !== 'rect') pixelate(g);
    }
    function gradient(x0, y0, x1, y1) {
      sx.clearRect(0, 0, W, H);
      const gr = sx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, st.c1); gr.addColorStop(1, st.c2);
      sx.fillStyle = gr; sx.fillRect(0, 0, W, H);
      if (G() > 1) pixelate(G());
    }
    function floodFill(x0, y0) {
      x0 = Math.floor(x0); y0 = Math.floor(y0);
      if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
      const sm = sel ? sel.m.getContext('2d').getImageData(0, 0, W, H).data : null;
      if (sm && !sm[(y0 * W + x0) * 4 + 3]) return;
      pixelOp(st.fi, st.li, (x) => {
        const img = x.getImageData(0, 0, W, H), d = img.data, i0 = (y0 * W + x0) * 4;
        const t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]], [r, g, b] = rgba(st.c1), a = Math.round(st.alpha * 255), tol = st.tol * 4.4;
        const same = (i) => (!sm || sm[i + 3] > 0) && Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) + Math.abs(d[i + 3] - t[3]) <= tol;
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

    /* --- selectie --- */
    function selBox() {
      if (!sel) return null;
      if (sel.box === undefined) sel.box = boxOf(sel.m);
      return sel.box;
    }
    function setSel(m) {   // m = masker-canvas (of null)
      sel = m ? { m } : null;
      if (sel && !selBox()) sel = null;
      drawSel(); drawOpts();
    }
    function drawSel() {
      selX.clearRect(0, 0, selCv.width, selCv.height);
      selCv.hidden = !sel;
      if (!sel) return;
      // buiten de selectie wat donkerder, en een lichte rand eromheen
      selX.fillStyle = 'rgba(5,8,22,.38)'; selX.fillRect(0, 0, selCv.width, selCv.height);
      selX.imageSmoothingEnabled = false;
      selX.globalCompositeOperation = 'destination-out'; selX.drawImage(sel.m, 0, 0, selCv.width, selCv.height); selX.globalCompositeOperation = 'source-over';
      const d = sel.m.getContext('2d').getImageData(0, 0, W, H).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 127;
      selX.fillStyle = '#22d3ee';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!on(x, y)) continue;
        const X = x * SS, Y = y * SS;
        if (!on(x - 1, y)) selX.fillRect(X, Y, 1, SS); if (!on(x + 1, y)) selX.fillRect(X + SS - 1, Y, 1, SS);
        if (!on(x, y - 1)) selX.fillRect(X, Y, SS, 1); if (!on(x, y + 1)) selX.fillRect(X, Y + SS - 1, SS, 1);
      }
    }
    function selRect(x0, y0, x1, y1, add) {
      const m = mkCanvas(W, H), x = m.getContext('2d');
      if (add && sel) x.drawImage(sel.m, 0, 0);
      const g = G() || 1, a = Math.floor(Math.min(x0, x1) / g) * g, b = Math.floor(Math.min(y0, y1) / g) * g, c = Math.ceil(Math.max(x0, x1) / g) * g, d = Math.ceil(Math.max(y0, y1) / g) * g;
      x.fillStyle = '#000'; x.fillRect(a, b, Math.max(g, c - a), Math.max(g, d - b));
      return m;
    }
    function selLasso(pts, add) {
      const m = mkCanvas(W, H), x = m.getContext('2d');
      if (add && sel) x.drawImage(sel.m, 0, 0);
      x.fillStyle = '#000'; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill();
      return m;
    }
    function selWand(x0, y0, add) {   // toverstaf: alles wat aan elkaar zit en ongeveer dezelfde kleur heeft (op de huidige laag)
      x0 = Math.floor(x0); y0 = Math.floor(y0);
      if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return null;
      const d = cell(st.fi, st.li).getContext('2d').getImageData(0, 0, W, H).data, i0 = (y0 * W + x0) * 4, tol = st.tol * 4.4;
      const t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
      const m = mkCanvas(W, H), mx = m.getContext('2d');
      if (add && sel) mx.drawImage(sel.m, 0, 0);
      const out = mx.getImageData(0, 0, W, H), o2 = out.data, seen = new Uint8Array(W * H), stack = [y0 * W + x0];
      const same = (p) => { const i = p * 4; return Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) + Math.abs(d[i + 3] - t[3]) <= tol; };
      while (stack.length) {
        const p = stack.pop();
        if (seen[p] || !same(p)) continue;
        seen[p] = 1; o2[p * 4 + 3] = 255;
        const x = p % W;
        if (x > 0) stack.push(p - 1); if (x < W - 1) stack.push(p + 1); if (p >= W) stack.push(p - W); if (p < W * (H - 1)) stack.push(p + W);
      }
      mx.putImageData(out, 0, 0);
      return m;
    }
    const masked = (c) => { const p = clone(c), x = p.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(sel.m, 0, 0); return p; };
    const clearSel = (x) => { x.globalCompositeOperation = 'destination-out'; x.drawImage(sel.m, 0, 0); x.globalCompositeOperation = 'source-over'; };
    function selCopy(cut) {
      if (!sel || objFirst()) { objCopy(cut); return; }
      if (cut && layer().locked) { toast(VAST_T); return; }
      const c = cell(st.fi, st.li), p = masked(c);
      CLIP = { c: p, w: W, h: H };
      if (cut) pixelOp(st.fi, st.li, clearSel, _t('Geknipt'));
      toast(cut ? _t('Geknipt. Plak het met Ctrl+V (op een nieuwe laag).') : _t('Gekopieerd. Plak het met Ctrl+V (op een nieuwe laag).'));
      drawOpts();
    }
    function selPaste() {
      if (!CLIP) { toast(_t('Er staat nog niets op het klembord. Kies een onderdeel of selecteer een stuk, en kopieer het eerst.')); return; }
      if (CLIP.objs) { objPaste(); return; }
      addLayer(_t('Geplakt'), (l) => { const x = cell(st.fi, l.id).getContext('2d'); x.drawImage(CLIP.c, Math.round((W - CLIP.w) / 2), Math.round((H - CLIP.h) / 2)); });
      setTool('move');
      toast(_t('Geplakt op een nieuwe laag. Sleep het met Verplaatsen naar de goede plek.'));
    }
    function selDelete() { if (sel) pixelOp(st.fi, st.li, clearSel, _t('Selectie gewist')); }
    // het geselecteerde stuk draaien, spiegelen of groter/kleiner maken (rond het midden van de selectie); het masker gaat mee
    function selTransform(kind) {
      const b = selBox(); if (!b) return;
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2, pixel = P.px || !!P.grid;
      const apply = (x, src) => {
        x.save(); x.imageSmoothingEnabled = !pixel; x.translate(cx, cy);
        if (kind === 'rot') x.rotate(Math.PI / 2); else if (kind === 'h') x.scale(-1, 1); else if (kind === 'v') x.scale(1, -1);
        else if (kind === 'big') x.scale(1.25, 1.25); else if (kind === 'small') x.scale(.8, .8);
        x.translate(-cx, -cy); x.drawImage(src, 0, 0); x.restore();
      };
      pixelOp(st.fi, st.li, (x, c) => { const piece = masked(c); clearSel(x); apply(x, piece); }, { rot: _t('Selectie gedraaid'), big: _t('Selectie groter'), small: _t('Selectie kleiner') }[kind] || _t('Selectie gespiegeld'));
      const m = mkCanvas(W, H); apply(m.getContext('2d'), sel.m); setSel(m); paint();
    }
    // het geselecteerde stuk (in alle frames) naar een eigen laag erboven; met een animatie als `anim` is meegegeven
    function selToLayer(anim) {
      if (!sel) return;
      if (layer().obj) { toast(_t('Dit is een onderdeel: geef het een animatie bij Onderdeel.')); return; }
      const src = layer(), mask = sel.m;
      const before = P.frames.map(f => { const c = f.cells.get(src.id); return c ? clone(c) : null; });
      const l = newLayer(anim ? _t('Bewegend: {0}', (ANIM_T[anim] || anim)) : _t('Uit selectie'));
      if (anim) { l.anim = anim; l.as = 3; }
      const at = P.layers.indexOf(src) + 1;
      P.layers.splice(at, 0, l);
      P.frames.forEach((f) => {
        const c = f.cells.get(src.id); if (!c) return;
        const p = clone(c), px = p.getContext('2d'); px.globalCompositeOperation = 'destination-in'; px.drawImage(mask, 0, 0);
        f.cells.set(l.id, p);
        const x = c.getContext('2d'); x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, 0, 0); x.globalCompositeOperation = 'source-over';
      });
      const after = P.frames.map(f => { const c = f.cells.get(src.id); return c ? clone(c) : null; }), moved = P.frames.map(f => f.cells.get(l.id));
      const setSrc = (arr) => P.frames.forEach((f, i) => { if (arr[i]) f.cells.set(src.id, clone(arr[i])); });
      st.li = l.id;
      push({ bytes: W * H * 4 * P.frames.length * 2,
        undo: () => { setSrc(before); P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); st.li = src.id; },
        redo: () => { setSrc(after); P.layers.splice(at, 0, l); P.frames.forEach((f, i) => { if (moved[i]) f.cells.set(l.id, moved[i]); }); st.li = l.id; } }, _t('Naar een eigen laag'));
      vuil.add(src.id); setSel(null);
      if (anim) { toast(_t('Dit stuk heeft nu een eigen laag die beweegt. Kies hieronder bij Lagen hoe en hoe snel.')); layBox.scrollIntoView?.({ block: 'nearest' }); }
    }

    /* --- tekst --- */
    let textBox = null;
    function startText(x, y) {
      endText(true);
      const inp = h('textarea', { class: 'stu-txt-in', rows: 1, placeholder: _t('Typ je tekst'), 'aria-label': _t('Tekst') });
      const box = h('div', { class: 'stu-txt' }, inp, h('div', { class: 'stu-txt-acts' },
        h('button', { class: 'ghost sm', type: 'button', text: _t('Annuleren'), onclick: () => endText(false) }),
        h('button', { class: 'glow sm', type: 'button', text: _t('Plaatsen'), onclick: () => endText(true) })));
      const size = () => Math.max(6, (P.grid ? st.bsize * P.grid * 3 : st.size * (P.px ? 1.6 : 3)));
      textBox = { box, inp, x, y, size };
      const live = () => {
        sx.clearRect(0, 0, W, H);
        sx.fillStyle = st.c1; sx.textBaseline = 'top'; sx.font = `${st.bold ? 700 : 400} ${size()}px ${st.font}`;
        inp.value.split('\n').forEach((ln, i) => sx.fillText(ln, x, y + i * size() * 1.15));
        if (G() > 1) pixelate(G());
        strokeOn = true; strokeMode = 'pen'; strokeAt = looseNow() ? 'top' : layer().obj ? 'na' : ''; paint();
      };
      inp.addEventListener('input', live);
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') endText(false); else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); endText(true); } });
      textBox.live = live;
      wrap.append(box);
      const r = view.getBoundingClientRect(), wr = wrap.getBoundingClientRect(), k = gz();
      box.style.left = Math.min(wr.width / k - 230, Math.max(8, (r.left - wr.left) / k + x * st.zoom)) + 'px';
      box.style.top = Math.min(wr.height / k - 90, Math.max(8, (r.top - wr.top) / k + y * st.zoom + size() * st.zoom + 6)) + 'px';
      inp.focus();
    }
    function endText(keep) {
      if (!textBox) return;
      const t = textBox; textBox = null;
      t.box.remove();
      if (keep && t.inp.value.trim() && looseNow()) {   // pb303: tekst blijft een los onderdeel (aanklikken, slepen, kleur en lettertype veranderen)
        const txt = t.inp.value.trim().slice(0, 120), n = txt.split('\n').length, q = objNew('tekst', W, H, { keepW: true, txt, f1: st.c1, font: st.font, bold: st.bold, al: 'left', h: n * t.size() * 1.18, w: 10 });
        fitText(q); q.x = t.x; q.y = t.y;
        strokeOn = false; strokeAt = ''; sx.clearRect(0, 0, W, H);
        addLoose([['tekst', q]]);
      } else if (keep && t.inp.value.trim()) commitStroke(); else { strokeOn = false; strokeAt = ''; sx.clearRect(0, 0, W, H); paint(); }
    }

    // pb303: tekst en vormen van het gereedschap links blijven losse onderdelen. In het pixelraster en binnen een selectie zijn het gewone pixels.
    const LOOSE = ['line', 'rect', 'oval', 'stamp', 'text'];
    const looseNow = () => !G() && !sel;
    function addLoose(list, label) {   // [[soort, onderdeel, naam], ...] erbij, samen één stap; daarna is het gekozen
      const ls = list.map(([t, q, name]) => { const l = newLayer(''); l.obj = q.t ? q : objNew(t, W, H, q); l.opacity = st.alpha; l.name = name || objName(l.obj); l.auto = !name; renderObj(l, W, H); return l; });
      const add = () => { for (const l of ls) { P.layers.push(l); P.frames.forEach(f => f.cells.set(l.id, l._c)); } st.li = ls[0].id; }, prev = st.li;
      add();
      push({ bytes: 0, undo: () => { for (const l of ls) { P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); } st.li = prev; }, redo: add }, label || ls[0].name + ' toegevoegd');
      setTool('obj'); objSelect(ls[0]);
    }
    // de vorm die je net sleepte als los onderdeel (met Spiegelen: ook de kopieën)
    function looseShape(kind, x0, y0, x1, y1, shift) {
      const lw = st.size;
      if (kind === 'line') {
        if (shift) { const a = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * (Math.PI / 4), d = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(a) * d; y1 = y0 + Math.sin(a) * d; }
      } else if (shift || (kind === 'stamp' && st.shape !== 'emoji')) { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0 || 1) * d; y1 = y0 + Math.sign(y1 - y0 || 1) * d; }
      const one = (a, b, c, d) => {
        if (kind === 'line') { const len = Math.hypot(c - a, d - b) + lw, ang = Math.atan2(d - b, c - a) * 180 / Math.PI; return ['vorm', { vorm: 'rect', rad: 100, w: len, h: lw, x: (a + c) / 2 - len / 2, y: (b + d) / 2 - lw / 2, r: ((Math.round(ang * 10) / 10) + 360) % 360, f1: st.c1 }, _t('Lijn')]; }
        const x = Math.min(a, c), y = Math.min(b, d), w = Math.max(2, Math.abs(c - a)), hh = Math.max(2, Math.abs(d - b));
        if (kind === 'stamp' && st.shape === 'emoji') return ['sticker', { emoji: st.emoji || '⭐', x, y, w, h: hh }];
        const vorm = kind === 'stamp' ? (st.shape === 'cirkel' ? 'oval' : st.shape) : kind;
        if (st.filled) return ['vorm', { vorm, x, y, w, h: hh, f1: st.c1 }];
        const l2 = Math.min(lw, w - 1, hh - 1);
        return ['vorm', { vorm, x: x + l2 / 2, y: y + l2 / 2, w: w - l2, h: hh - l2, f1: st.c1, sc: st.c1, sw: l2, leeg: true }];
      };
      const list = [one(x0, y0, x1, y1)];
      if (st.sym === 'lr' || st.sym === 'alle') list.push(one(W - x0, y0, W - x1, y1));
      if (st.sym === 'bo' || st.sym === 'alle') list.push(one(x0, H - y0, x1, H - y1));
      if (st.sym === 'alle') list.push(one(W - x0, H - y0, W - x1, H - y1));
      const inside = list.filter(([, q]) => q.x < W && q.y < H && q.x + q.w > 0 && q.y + q.h > 0);
      if (inside.length) addLoose(inside, (inside[0][2] || objName({ t: inside[0][0], ...inside[0][1] })) + ' getekend');
    }

    /* --- verplaatsen --- */
    let moveSnap = null, moveBase = null;

    /* --- aanwijzen op het tekenvlak --- */
    const ptrs = new Map();
    let drag = null, pinch = null, spaceDown = false, sprayT = 0, longP = [0, 0];
    /* schermpixels per CSS-pixel: met de schaal van de app (zoom op <html>) zijn muis-coordinaten en
       getBoundingClientRect in schermpixels, maar left/top/translate in CSS-pixels */
    const gz = () => { const w = wrap.offsetWidth, bw = wrap.getBoundingClientRect().width; return w && bw ? bw / w : 1; };
    const toCanvas = (e) => { const r = view.getBoundingClientRect(), k = st.zoom * gz(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
    function down(e) {
      if (e.target.closest('.stu-txt')) return;
      wrap.setPointerCapture?.(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) {   // twee vingers: zoomen en schuiven, en de streek die net begon vervalt
        clearTimeout(longT); longT = 0; marq.hidden = true;
        if (drag && drag.kind !== 'pan') { strokeOn = false; strokeAt = ''; sx.clearRect(0, 0, W, H); moveSnap = moveBase = null; drawSel(); paint(); }
        clearInterval(sprayT); drag = null;
        const [a, b] = [...ptrs.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: st.zoom, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, px: st.px, py: st.py, t: e.timeStamp, moved: false };
        return;
      }
      if (ptrs.size > 2) return;
      if (e.button === 1 || spaceDown || e.button === 2) { drag = { kind: 'pan', right: e.button === 2, x: e.clientX, y: e.clientY, px: st.px, py: st.py }; wrap.classList.add('panning'); e.preventDefault(); return; }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (st.playing) togglePlay(false);
      const hd = e.target.closest?.('.stu-oh');
      if (st.tool === 'obj' || hd) {
        objDown(e, hd?.dataset.h); e.preventDefault();
        if (e.pointerType === 'touch' && !hd) { longP = [e.clientX, e.clientY]; clearTimeout(longT); longT = setTimeout(() => { longT = 0; if (drag && !drag.moved && !pinch) { if (drag.kind === 'obj') { objPut(drag.l, drag.before); objRender(drag.l); } drag = null; marq.hidden = true; showGuides(null, null); objMenu(e); } }, 550); }   // lang drukken = menu
        return;
      }
      if (layer().obj && st.tool === 'move') { objDown(e, 'move'); e.preventDefault(); return; }
      const [x, y] = toCanvas(e), loose = LOOSE.includes(st.tool) && looseNow(), inside = x >= 0 && y >= 0 && x < W && y < H;
      strokeAt = loose ? 'top' : '';
      if (st.tool === 'text') {   // pb303: tekst: alleen op het vlak zelf; een klik op een tekst die er al staat, past die aan
        e.preventDefault();
        if (textBox) { endText(true); return; }
        const hit = objAt(x, y);
        if (hit?.obj.t === 'tekst') { setTool('obj'); objSelect(hit); setTimeout(() => { const ta = objBox.querySelector('textarea'); ta?.focus(); ta?.select(); }, 0); return; }
        if (!inside) { toast(_t('Klik op het vlak om daar tekst te zetten.')); return; }
        startText(Math.round(x), Math.round(y)); return;
      }
      if (st.tool === 'fill' && inside) {   // pb303: Vullen op een los onderdeel geeft dat onderdeel de kleur
        const hit = objAt(x, y);
        if (hit && (hit.obj.t === 'vorm' || hit.obj.t === 'tekst')) { objPaint(hit, st.c1, false); e.preventDefault(); return; }
      }
      if (layer().obj && !loose && !['pick', 'sel'].includes(st.tool)) {
        if (st.tool === 'eraser') {   // pb303: gummen gaat over je tekening: de bovenste laag waar op deze plek iets getekend is
          const has = (l) => { const c = P.frames[st.fi].cells.get(l.id); return !!c && !!boxOf(c); }, hit = (l) => { const X = Math.floor(x), Y = Math.floor(y); return X >= 0 && Y >= 0 && X < W && Y < H && P.frames[st.fi].cells.get(l.id)?.getContext('2d').getImageData(X, Y, 1, 1).data[3] > 0; };
          const ds = P.layers.filter(l => !l.obj && l.visible && !l.locked && has(l)).reverse(), d = ds.find(hit) || ds[0];
          if (!d) { toast(_t('Dit is een los onderdeel: gummen kan niet. Haal het weg met Delete, of kies rechts "Omzetten naar tekening".')); e.preventDefault(); return; }
          st.li = d.id; st.osel = false; drawLayers(); drawObj();
        } else
        if (st.tool === 'fill' || st.tool === 'grad') {   // een vlak vullen hoort achter de losse onderdelen
          const at = P.layers.indexOf(layer()), under = P.layers.slice(0, at).reverse().find(l => !l.obj && l.visible && !l.locked);
          if (under) st.li = under.id;
          else addLayer(_t('Tekening'), null, 0);
          st.osel = false; drawObj();
        } else strokeAt = 'na';   // penseel en spuitbus: op een nieuwe laag erboven
      }
      const lay = layer();
      if (lay.locked && !strokeAt && !['pick', 'sel'].includes(st.tool)) { toast(VAST_T); return; }
      if (!lay.visible && !strokeAt && !['pick', 'sel'].includes(st.tool)) { toast(_t('Deze laag is verborgen. Zet hem eerst weer aan (het oogje).')); return; }
      drag = { kind: st.tool, x0: x, y0: y, x, y, add: e.shiftKey, pts: [[x, y]] };
      if (st.tool === 'pen' || st.tool === 'eraser') { strokeOn = true; strokeMode = st.tool === 'eraser' ? 'erase' : 'pen'; sx.clearRect(0, 0, W, H); dab(x, y); paint(); }
      else if (st.tool === 'spray') { strokeOn = true; strokeMode = 'pen'; sx.clearRect(0, 0, W, H); spray(x, y); paint(); sprayT = setInterval(() => { if (drag) { spray(drag.x, drag.y); paint(); } }, 35); }
      else if (['line', 'rect', 'oval', 'stamp'].includes(st.tool)) { strokeOn = true; strokeMode = 'pen'; shape(st.tool, x, y, x, y, e.shiftKey); paint(); }
      else if (st.tool === 'grad') { strokeOn = true; strokeMode = 'pen'; gradient(x, y, x + 1, y); paint(); }
      else if (st.tool === 'fill') { floodFill(x, y); drag = null; }
      else if (st.tool === 'pick') { pickColor(x, y); drag = null; }
      else if (st.tool === 'sel') { if (st.selMode === 'wand') { setSel(selWand(x, y, e.shiftKey)); drag = null; } }
      else if (st.tool === 'move') {
        const c = cell(st.fi, st.li);
        if (sel) { moveSnap = masked(c); moveBase = clone(c); clearSel(moveBase.getContext('2d')); }   // alleen het geselecteerde stuk
        else { moveSnap = clone(c); moveBase = null; }
        strokeOn = true; strokeMode = 'replace'; sx.clearRect(0, 0, W, H); if (moveBase) sx.drawImage(moveBase, 0, 0); sx.drawImage(moveSnap, 0, 0); paint();
      }
      e.preventDefault();
    }
    function move(e) {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      showCursor(e);
      if (pinch && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        if (Math.abs(d - pinch.d) > 10 || Math.hypot(cx - pinch.cx, cy - pinch.cy) > 10) pinch.moved = true;
        const z = clampZ(pinch.z * d / pinch.d), wr = wrap.getBoundingClientRect(), k = gz();
        const ox = (pinch.cx - wr.left) / k, oy = (pinch.cy - wr.top) / k;
        st.px = ox - (ox - pinch.px) * z / pinch.z + (cx - pinch.cx) / k; st.py = oy - (oy - pinch.py) * z / pinch.z + (cy - pinch.cy) / k; st.zoom = z; st.manual = true;
        place(); return;
      }
      if (!drag) return;
      if (drag.kind === 'pan') { const k = gz(); st.manual = true; st.px = drag.px + (e.clientX - drag.x) / k; st.py = drag.py + (e.clientY - drag.y) / k; place(); return; }
      const [x, y] = toCanvas(e);
      if (longT && Math.hypot(e.clientX - longP[0], e.clientY - longP[1]) > 8) { clearTimeout(longT); longT = 0; }
      if (drag.kind === 'objs') { objsDrag(drag, x, y, e.altKey); return; }
      if (drag.kind === 'marq') { drag.x = x; drag.y = y; marq.hidden = false; Object.assign(marq.style, { left: Math.min(x, drag.x0) + 'px', top: Math.min(y, drag.y0) + 'px', width: Math.abs(x - drag.x0) + 'px', height: Math.abs(y - drag.y0) + 'px' }); return; }
      if (drag.kind === 'obj') { drag.alt = e.altKey; objDrag(drag, x, y, e.shiftKey); return; }
      const px = drag.x, py = drag.y; drag.x = x; drag.y = y;
      if (drag.kind === 'pen' || drag.kind === 'eraser') { const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (evs.length > 1) { let lx = px, ly = py; for (const ce of evs) { const [cx2, cy2] = toCanvas(ce); seg(lx, ly, cx2, cy2); lx = cx2; ly = cy2; } } else seg(px, py, x, y); paint(); }
      else if (drag.kind === 'spray') { spray(x, y); paint(); }
      else if (['line', 'rect', 'oval', 'stamp'].includes(drag.kind)) { shape(drag.kind, drag.x0, drag.y0, x, y, e.shiftKey); paint(); }
      else if (drag.kind === 'grad') { gradient(drag.x0, drag.y0, x, y); paint(); }
      else if (drag.kind === 'sel') {
        if (st.selMode === 'lasso') { drag.pts.push([x, y]); const m = selLasso(drag.pts, drag.add); sel = { m }; drawSel(); }
        else { sel = { m: selRect(drag.x0, drag.y0, x, y, drag.add) }; drawSel(); }
      }
      else if (drag.kind === 'move') {
        const g = G() || 1, dx = Math.round((x - drag.x0) / g) * g, dy = Math.round((y - drag.y0) / g) * g;
        drag.dx = dx; drag.dy = dy;
        sx.clearRect(0, 0, W, H); if (moveBase) sx.drawImage(moveBase, 0, 0); sx.drawImage(moveSnap, dx, dy); paint();
        if (sel) { selCv.style.transform = `translate(${dx}px, ${dy}px)`; }
      }
    }
    function up(e) {
      ptrs.delete(e.pointerId);
      if (pinch) {   // pb279: twee vingers kort tikken = ongedaan maken
        if (ptrs.size < 2) { const p = pinch; pinch = null; if (!p.moved && e.timeStamp - p.t < 300) { p.moved = true; o.hostUndo ? o.onUndo?.() : undo(); } }
        return;
      }
      clearInterval(sprayT);
      const d = drag; drag = null; wrap.classList.remove('panning');
      clearTimeout(longT); longT = 0; marq.hidden = true;
      if (d?.kind === 'pan' && d.right && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5 && e.type === 'pointerup') { objMenu(e); return; }
      if (!d || d.kind === 'pan') return;
      if (d.kind === 'marq') { if (Math.hypot(d.x - d.x0, d.y - d.y0) * st.zoom > 5) objPicks(marqHit(d)); return; }
      if (d.kind === 'objs') { objsUp(d); return; }
      if (d.kind === 'obj') { objUp(d); return; }
      if (d.kind === 'sel') {
        if (st.selMode === 'wand') return;
        const tiny = Math.hypot(d.x - d.x0, d.y - d.y0) < 2 && d.pts.length < 3;
        if (tiny && !d.add) setSel(null);
        else setSel(st.selMode === 'lasso' ? selLasso(d.pts, d.add) : selRect(d.x0, d.y0, d.x, d.y, d.add));
        return;
      }
      if (d.kind === 'move') {
        if (sel && (d.dx || d.dy)) { const m = mkCanvas(W, H); m.getContext('2d').drawImage(sel.m, d.dx, d.dy); sel = { m }; }
        selCv.style.transform = ''; moveSnap = moveBase = null;
        if (strokeOn) commitStroke();
        drawSel(); return;
      }
      // pb280f: kort klikken met vormen en stickers zet er een in een standaardmaat neer; met lijn, rechthoek of ovaal gebeurt dan niets (en geen lege stap in Ongedaan)
      if (['line', 'rect', 'oval', 'stamp'].includes(d.kind) && Math.hypot(d.x - d.x0, d.y - d.y0) < 3 / st.zoom + 1) {
        if (d.kind === 'stamp' && strokeAt === 'top') { const r = Math.round(Math.min(W, H) * .1); strokeOn = false; strokeAt = ''; sx.clearRect(0, 0, W, H); if (d.x0 >= 0 && d.y0 >= 0 && d.x0 < W && d.y0 < H) looseShape('stamp', d.x0 - r, d.y0 - r, d.x0 + r, d.y0 + r, false); paint(); return; }
        if (d.kind === 'stamp') { const r = Math.round(Math.min(W, H) * .1); shape('stamp', d.x0 - r, d.y0 - r, d.x0 + r, d.y0 + r, false); paint(); }
        else { strokeOn = false; strokeAt = ''; sx.clearRect(0, 0, W, H); paint(); return; }
      }
      if (strokeOn && strokeAt === 'top') { strokeOn = false; strokeAt = ''; sx.clearRect(0, 0, W, H); looseShape(d.kind, d.x0, d.y0, d.x, d.y, e.shiftKey); paint(); return; }
      if (strokeOn) commitStroke();
    }
    // het rondje (of blokje) van de kwast onder de muis
    const cursor = h('i', { class: 'stu-cur', 'aria-hidden': 'true' });
    function showCursor(e) {
      const brush = ['pen', 'eraser', 'spray'].includes(st.tool) && e.pointerType === 'mouse' && !drag?.kind?.startsWith('pan');
      cursor.hidden = !brush;
      if (!brush) return;
      const wr = wrap.getBoundingClientRect(), g = G(), k = gz();
      if (g && st.tool !== 'spray') {   // het blokje waar je tekent
        const r = view.getBoundingClientRect(), [x, y] = toCanvas(e), n = sizeNow(), s = n * g;
        const bx = Math.floor(x / g) * g - Math.floor((n - 1) / 2) * g, by = Math.floor(y / g) * g - Math.floor((n - 1) / 2) * g;
        cursor.style.width = cursor.style.height = s * st.zoom + 'px'; cursor.style.borderRadius = '0';
        cursor.style.transform = `translate(${(r.left - wr.left) / k + bx * st.zoom}px, ${(r.top - wr.top) / k + by * st.zoom}px)`;
        return;
      }
      const d = Math.max(4, (g ? sizeNow() * g * 4 : st.size * (st.tool === 'spray' ? 3 : 1)) * st.zoom);
      cursor.style.width = cursor.style.height = d + 'px';
      cursor.style.transform = `translate(${(e.clientX - wr.left) / k - d / 2}px, ${(e.clientY - wr.top) / k - d / 2}px)`;
      cursor.style.borderRadius = '50%';
    }

    /* --- pb152: onderdelen kiezen, verslepen, groter maken en draaien --- */
    const objAt = (x, y, ook) => {   // ook = ook vastgezette onderdelen (pb304: daar klik je anders doorheen)
      const pad = 6 / st.zoom;
      for (let i = P.layers.length - 1; i >= 0; i--) {
        const l = P.layers[i], o = l.obj;
        if (!o || !l.visible || l.locked && !ook) continue;
        const a = -(o.r || 0) * Math.PI / 180, dx = x - (o.x + o.w / 2), dy = y - (o.y + o.h / 2);
        const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
        if (Math.abs(lx) <= o.w / 2 + pad && Math.abs(ly) <= o.h / 2 + pad) return l;
      }
      return null;
    };
    // pb303: een eerdere stand helemaal terugzetten (ook wat er toen nog niet was, verdwijnt)
    const objPut = (l, json) => { const q = JSON.parse(json); for (const k of Object.keys(l.obj)) if (!(k in q)) delete l.obj[k]; Object.assign(l.obj, q); };
    function objRender(l) { renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); if (l.auto) l.name = objName(l.obj); paint(); drawOBox(); schedulePreview(); }
    function objSelect(l) { more2.clear(); if (l) { st.li = l.id; st.osel = true; } else st.osel = false; drawLayers(); drawObj(); }
    /* pb304: meer onderdelen tegelijk. De huidige laag (st.li) is de hoofdkeuze; more2 = de andere gekozen onderdelen. */
    const more2 = new Set();
    const picks = () => st.osel && layer().obj ? P.layers.filter(l => l.obj && (l.id === st.li || more2.has(l.id))) : [];
    const objFirst = () => st.tool === 'obj' && picks().length > 0;   // een gekozen onderdeel gaat voor een oud selectievak
    const manyOn = () => picks().length > 1;
    const canEdit = (l) => !!l?.obj && !l.locked;
    function objPicks(ls) {
      more2.clear();
      if (!ls.length) { objSelect(null); return; }
      if (st.tool !== 'obj') setTool('obj');
      st.li = ls[ls.length - 1].id; st.osel = true; for (const l of ls) if (l.id !== st.li) more2.add(l.id);
      drawLayers(); drawObj();
    }
    const objToggle = (l) => { const ls = picks(); objPicks(ls.includes(l) ? ls.filter(x => x !== l) : [...ls, l]); };
    // de rij lagen in één keer veranderen (erbij, eraf of andere volgorde) als één stap; wat eraf gaat, onthoudt zijn plaatjes
    const stash = new WeakMap();
    function layPut(ls, li) {
      for (const l of P.layers) if (!ls.includes(l)) { stash.set(l, P.frames.map(f => f.cells.get(l.id))); P.frames.forEach(f => f.cells.delete(l.id)); }
      for (const l of ls) if (!P.layers.includes(l)) { const cs = stash.get(l) || []; P.frames.forEach((f, i) => { const c = l.obj ? l._c : cs[i]; if (c) f.cells.set(l.id, c); }); }
      P.layers.splice(0, P.layers.length, ...ls);
      st.li = ls.some(l => l.id === li) ? li : ls[ls.length - 1].id;
    }
    function layStep(ls, li, label) {
      const a = [...P.layers], la = st.li, b = [...ls];
      if (a.length === b.length && a.every((l, i) => l === b[i])) return;
      layPut(b, li);
      const mee = (x) => [...x, ...P.layers.filter(l => !a.includes(l) && !b.includes(l))];   // v2.2.307: een laag die een ander er intussen bij zette, blijft
      push({ bytes: 0, undo: () => layPut(mee(a), la), redo: () => layPut(mee(b), li) }, label);
    }
    const nOnd = (ls) => ls.length > 1 ? ls.length + ' onderdelen' : objName(ls[0].obj);
    function objClone(q, dx, dy, k = 1) {
      const l = newLayer(q.name); Object.assign(l, { opacity: q.opacity, anim: q.anim, as: q.as, auto: q.auto, _img: q._img, obj: { ...q.obj } });
      const o = l.obj; o.x = o.x * k + dx; o.y = o.y * k + dy; o.w *= k; o.h *= k; if (o.sw) o.sw *= k;
      renderObj(l, W, H); return l;
    }
    function objCopy(cut) {
      const ls = picks(); if (!ls.length) { toast(_t('Kies eerst een onderdeel, of selecteer een stuk van je tekening.')); return; }
      CLIP = { objs: ls.map(l => ({ name: l.name, opacity: l.opacity, anim: l.anim, as: l.as, auto: l.auto, _img: l._img, obj: { ...l.obj } })), w: W, h: H, P, n: cut ? -1 : 0 };
      if (cut) objDelete('geknipt');
      toast(nOnd(ls) + (cut ? ' geknipt.' : ' gekopieerd.') + _t(' Plakken: Ctrl+V of rechtsklik. Dat kan ook op een andere tekening.'));
      drawOpts();
    }
    function objPaste(x, y) {   // x, y: op die plek (rechtsklik); anders net naast het origineel
      const q = CLIP.objs, other = CLIP.P !== P && (CLIP.w !== W || CLIP.h !== H), uit = (a, b) => Math.max(...q.map(l => l.obj[a] + l.obj[b])) - Math.min(...q.map(l => l.obj[a])),
        k = other ? Math.min(W / CLIP.w, W * .8 / uit('x', 'w'), H * .8 / uit('y', 'h')) : 1;   // even groot ten opzichte van de breedte, maar het moet er wel op passen
      const L = Math.min(...q.map(l => l.obj.x)) * k, T = Math.min(...q.map(l => l.obj.y)) * k, R = Math.max(...q.map(l => l.obj.x + l.obj.w)) * k, B = Math.max(...q.map(l => l.obj.y + l.obj.h)) * k;
      let dx, dy;
      if (x !== undefined) { dx = x - (L + R) / 2; dy = y - (T + B) / 2; }
      else if (other) { dx = (W - L - R) / 2; dy = (H - T - B) / 2; }
      else { const g = Math.max(4, Math.round(Math.min(W, H) * .04)) * ++CLIP.n; dx = dy = g; }
      const ls = q.map(l => objClone(l, dx, dy, k));
      layStep([...P.layers, ...ls], ls[ls.length - 1].id, nOnd(ls) + ' geplakt');
      objPicks(ls);
    }
    function objDup() {
      const src = picks(); if (!src.length) return;
      const g = Math.max(4, Math.round(Math.min(W, H) * .04)), ls = src.map(l => objClone(l, g, g));
      layStep([...P.layers, ...ls], ls[ls.length - 1].id, nOnd(ls) + ' gedupliceerd');
      objPicks(ls);
    }
    function objDelete(how) {
      const ls = picks().filter(canEdit); if (!ls.length) { if (picks().length) toast(VAST_T); return; }
      let rest = P.layers.filter(l => !ls.includes(l)); if (!rest.length) rest = [newLayer(_t('Laag 1'))];
      const at = P.layers.indexOf(ls[0]), t = nOnd(ls);
      st.osel = false; more2.clear();
      layStep(rest, (rest[at] || rest[rest.length - 1]).id, t + ' ' + (how || 'verwijderd'));
      drawObj();
    }
    // naar voren (1), naar achteren (-1), helemaal naar voren (9) of achteren (-9)
    function objOrder(dir) {
      const ls = picks(), n = [...P.layers]; if (!ls.length) return;
      if (dir === 9 || dir === -9) { const rest = n.filter(l => !ls.includes(l)); layStep(dir > 0 ? [...rest, ...ls] : [...ls, ...rest], st.li, dir > 0 ? _t('Helemaal naar voren') : _t('Helemaal naar achteren')); return; }
      const idx = n.map((_, i) => i); if (dir > 0) idx.reverse();
      for (const i of idx) { const j = i + dir; if (ls.includes(n[i]) && n[j] && !ls.includes(n[j])) [n[i], n[j]] = [n[j], n[i]]; }
      layStep(n, st.li, dir > 0 ? _t('Naar voren') : _t('Naar achteren'));
    }
    function layLock(ls, on) {
      const was = ls.map(l => !!l.locked), put = (f) => ls.forEach((l, i) => { if (f(i)) l.locked = true; else delete l.locked; });
      put(() => on); push({ bytes: 0, undo: () => put(i => was[i]), redo: () => put(() => on) }, (ls.length > 1 ? ls.length + ' lagen' : ls[0].name) + (on ? ' vastgezet' : ' losgemaakt'));
      drawObj();
    }
    function objHide(ls) { const put = (v) => ls.forEach(l => { l.visible = v; }); st.osel = false; more2.clear(); put(false); push({ bytes: 0, undo: () => put(true), redo: () => put(false) }, nOnd(ls) + ' verborgen'); drawObj(); }
    // één eigenschap van meer onderdelen tegelijk aanpassen (snel achter elkaar = één stap)
    let lastMany = null;
    function objsEdit(ls, key, fn, what) {
      ls = ls.filter(canEdit); if (!ls.length) return;
      const ids = ls.map(l => l.id).join(), before = ls.map(l => JSON.stringify(l.obj));
      ls.forEach(l => fn(l.obj)); const after = ls.map(l => JSON.stringify(l.obj));
      if (before.every((b, i) => b === after[i])) return;
      ls.forEach(l => { renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); });
      const now = Date.now();
      if (lastMany && lastMany.key === key && lastMany.ids === ids && now - lastMany.t < 1500 && hist[hist.length - 1] === lastMany.e) { lastMany.e.after = after; lastMany.t = now; changed(); drawOBox(); return; }
      const e = { bytes: 0, before, after }, put = (w) => ls.forEach((l, i) => { objPut(l, w[i]); renderObj(l, W, H); });
      e.undo = () => put(e.before); e.redo = () => put(e.after);
      lastMany = { ids, key, t: now, e };
      push(e, ls.length + ' onderdelen ' + what); drawOBox();
    }
    const dblText = (l) => { objSelect(l); opt.onObjEdit?.(); setTimeout(() => { const ta = objBox.querySelector('textarea'); ta?.focus(); ta?.select(); }, 0); };
    // het menu (rechtsklik of lang drukken)
    function objMenu(e) {
      if (!opt.menu) return;
      endText(true);
      const [x, y] = toCanvas(e), hit = objAt(x, y), vast = hit ? null : P.layers.filter(l => l.locked && l.obj).reverse().find(l => l === objAt(x, y, true));
      if (hit && !(st.tool === 'obj' && picks().includes(hit))) { if (st.tool !== 'obj') setTool('obj'); objSelect(hit); }
      const inside = x >= 0 && y >= 0 && x < W && y < H, plak = [_t('Plakken'), () => CLIP?.objs ? objPaste(...(inside ? [x, y] : [])) : selPaste(), 'Ctrl+V', !CLIP], alles = [_t('Alles kiezen'), objAll, 'Ctrl+A', !P.layers.some(l => canEdit(l) && l.visible)];
      const ls = picks(), one = ls.length === 1;
      opt.menu(e.clientX, e.clientY, hit ? [
        one && hit.obj.t === 'tekst' ? [_t('Tekst aanpassen'), () => dblText(hit), _t('Dubbelklik')] : undefined,
        one && hit.obj.t === 'tekst' ? null : undefined,
        [_t('Kopiëren'), () => objCopy(false), 'Ctrl+C'], [_t('Knippen'), () => objCopy(true), 'Ctrl+X'], plak, [_t('Dupliceren'), objDup, 'Ctrl+D'], null,
        [_t('Naar voren'), () => objOrder(1), ''], [_t('Naar achteren'), () => objOrder(-1), ''], [_t('Helemaal naar voren'), () => objOrder(9), ''], [_t('Helemaal naar achteren'), () => objOrder(-9), ''], null,
        [_t('Vastzetten'), () => { layLock(ls, true); objSelect(null); }, ''], [_t('Verbergen'), () => objHide(ls), ''], [_t('Verwijderen'), () => objDelete(), _t('Delete')], null, alles
      ].filter(i => i !== undefined) : [vast ? [_t('Losmaken: {0}', vast.name), () => { layLock([vast], false); objPicks([vast]); }, ''] : undefined, plak, alles].filter(Boolean));
    }
    const objAll = () => { const ls = P.layers.filter(l => canEdit(l) && l.visible); if (ls.length) objPicks(ls); else toast(_t('Er zijn nog geen losse onderdelen om te kiezen.')); };
    // vastklikken aan de randen en het midden van het vlak en van de andere onderdelen
    function snapTo(nx, ny, w, hh, skip) {
      const sn = 7 / st.zoom, xs = [0, W / 2, W], ys = [0, H / 2, H]; let gx = null, gy = null;
      for (const L of P.layers) if (!skip.includes(L) && L.obj && L.visible) { const q = L.obj; xs.push(q.x, q.x + q.w / 2, q.x + q.w); ys.push(q.y, q.y + q.h / 2, q.y + q.h); }
      const best = (pos, size, list) => { let b = null; for (const off of [0, size / 2, size]) for (const v of list) { const dl = v - (pos + off); if (Math.abs(dl) < sn && (!b || Math.abs(dl) < Math.abs(b.d))) b = { d: dl, v }; } return b; };
      const bx = best(nx, w, xs), by = best(ny, hh, ys);
      if (bx) { nx += bx.d; gx = bx.v; }
      if (by) { ny += by.d; gy = by.v; }
      return [nx, ny, gx, gy];
    }
    const marq = h('i', { class: 'stu-marq', 'aria-hidden': 'true' }); marq.hidden = true;
    let lastClk = { id: '', t: 0 }, longT = 0;
    function objDown(e, hnd) {
      const [x, y] = toCanvas(e);
      let l = layer();
      if (!hnd || !l.obj) {
        const hit = objAt(x, y), add = e.shiftKey || e.ctrlKey || e.metaKey;
        if (!hit) {   // leeg vlak: slepen = een kader om meer onderdelen te kiezen
          const base = add ? picks() : []; if (st.osel && !add) objSelect(null);
          drag = { kind: 'marq', x0: x, y0: y, x, y, base }; return;
        }
        if (add) { objToggle(hit); return; }
        // (e.detail is bij pointerdown altijd 0, dus zelf de tijd tussen twee klikken meten)
        const dbl = lastClk.id === hit.id && e.timeStamp - lastClk.t < 400; lastClk = { id: dbl ? '' : hit.id, t: e.timeStamp };
        if (!dbl && manyOn() && picks().includes(hit)) {   // de hele groep slepen; een klik zonder slepen kiest alleen deze
          const ls = picks().filter(canEdit), b = ls.map(q => q.obj), L = Math.min(...b.map(o => o.x)), T = Math.min(...b.map(o => o.y));
          drag = { kind: 'objs', hit, ls, x0: x, y0: y, o0: ls.map(q => [q.obj.x, q.obj.y]), before: ls.map(q => JSON.stringify(q.obj)), L, T, w: Math.max(...b.map(o => o.x + o.w)) - L, h: Math.max(...b.map(o => o.y + o.h)) - T };
          return;
        }
        if (hit.id !== st.li || !st.osel || manyOn()) objSelect(hit);
        l = hit; hnd = 'move';
        if (dbl && l.obj.t === 'tekst') { dblText(l); return; }
        if (dbl && l.obj.t === 'vak' && l.obj.soort === 'tekst') { fillVak(l, 'tekst', { f1: '#ffffff', txt: _t('Jouw tekst') }); return; }
      }
      if (l.locked) return;
      drag = { kind: 'obj', h: hnd, l, x0: x, y0: y, o0: { ...l.obj }, before: JSON.stringify(l.obj) };
    }
    function objDrag(d, x, y, shift) {
      const o = d.l.obj, o0 = d.o0, r = (o0.r || 0) * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
      const cx0 = o0.x + o0.w / 2, cy0 = o0.y + o0.h / 2;
      if (d.h === 'move') {
        let nx = o0.x + x - d.x0, ny = o0.y + y - d.y0, gx = null, gy = null;
        // pb152b: uitlijnhulp: vastklikken aan de randen en het midden van het vlak en van de andere onderdelen (Alt = niet vastklikken)
        if (!d.alt) {
          [nx, ny, gx, gy] = snapTo(nx, ny, o0.w, o0.h, [d.l]);
        }
        const g = G(); if (g > 1) { if (gx === null) nx = Math.round(nx / g) * g; if (gy === null) ny = Math.round(ny / g) * g; }
        o.x = nx; o.y = ny;
        showGuides(gx, gy);
      } else if (d.h === 'rot') {
        let a = o0.r + (Math.atan2(y - cy0, x - cx0) - Math.atan2(d.y0 - cy0, d.x0 - cx0)) * 180 / Math.PI;
        a = ((a % 360) + 360) % 360;
        const s15 = Math.round(a / 15) * 15;
        if (shift || Math.abs(a - Math.round(a / 45) * 45) < 4) a = shift ? s15 : Math.round(a / 45) * 45;
        o.r = Math.round(a) % 360;
      } else {
        const sx = d.h.includes('e') ? 1 : d.h.includes('w') ? -1 : 0, sy = d.h.includes('s') ? 1 : d.h.includes('n') ? -1 : 0;
        // het punt tegenover de handgreep blijft staan
        const ax = cx0 + (-sx * o0.w / 2) * cos - (-sy * o0.h / 2) * sin, ay = cy0 + (-sx * o0.w / 2) * sin + (-sy * o0.h / 2) * cos;
        const vx = x - ax, vy = y - ay, lx = vx * cos + vy * sin, ly = -vx * sin + vy * cos;
        let nw = sx ? Math.max(4, lx * sx) : o0.w, nh = sy ? Math.max(4, ly * sy) : o0.h;
        const keep = (sx && sy) && (shift ? o0.t === 'vorm' : o0.t !== 'vorm');   // hoeken: tekst, stickers en foto's houden hun verhouding (Shift = andersom)
        if (keep) { const k = Math.max(nw / o0.w, nh / o0.h); nw = o0.w * k; nh = o0.h * k; }
        const hx = sx ? sx * nw / 2 : 0, hy = sy ? sy * nh / 2 : 0;
        // nieuw midden: vanaf het vaste punt (of de vaste zijde) een halve nieuwe maat verder
        const ox = (sx ? -sx * o0.w / 2 : 0), oy = (sy ? -sy * o0.h / 2 : 0);   // het vaste punt, in de assen van het onderdeel
        const ncx = cx0 + (ox + hx) * cos - (oy + hy) * sin, ncy = cy0 + (ox + hx) * sin + (oy + hy) * cos;
        o.w = nw; o.h = nh; o.x = ncx - nw / 2; o.y = ncy - nh / 2;
      }
      objRender(d.l); drawObjNums();
    }
    function objsDrag(d, x, y, free) {
      if (!d.moved && Math.hypot(x - d.x0, y - d.y0) * st.zoom < 3) return;
      d.moved = true;
      let nx = d.L + x - d.x0, ny = d.T + y - d.y0, gx = null, gy = null;
      if (!free) [nx, ny, gx, gy] = snapTo(nx, ny, d.w, d.h, d.ls);
      const g = G(); if (g > 1) { if (gx === null) nx = Math.round(nx / g) * g; if (gy === null) ny = Math.round(ny / g) * g; }
      d.ls.forEach((l, i) => { l.obj.x = d.o0[i][0] + nx - d.L; l.obj.y = d.o0[i][1] + ny - d.T; renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); });
      showGuides(gx, gy); paint(); drawOBox(); schedulePreview();
    }
    function objsUp(d) {
      showGuides(null, null);
      if (!d.moved) { objSelect(d.hit); return; }
      const after = d.ls.map(l => JSON.stringify(l.obj)); if (after.every((a, i) => a === d.before[i])) return;
      const put = (w) => d.ls.forEach((l, i) => { objPut(l, w[i]); renderObj(l, W, H); });
      push({ bytes: 0, undo: () => put(d.before), redo: () => put(after) }, _t('{0} onderdelen verplaatst', d.ls.length));
    }
    const marqHit = (d) => { const l = Math.min(d.x0, d.x), t = Math.min(d.y0, d.y), rr = Math.max(d.x0, d.x), b = Math.max(d.y0, d.y); return P.layers.filter(q => canEdit(q) && q.visible && (d.base.includes(q) || q.obj.x < rr && q.obj.x + q.obj.w > l && q.obj.y < b && q.obj.y + q.obj.h > t)); };
    function objUp(d) {
      showGuides(null, null);
      const after = JSON.stringify(d.l.obj);
      if (after === d.before) return;
      const l = d.l, before = d.before;
      push({ bytes: 0, undo: () => { objPut(l, before); renderObj(l, W, H); st.li = l.id; }, redo: () => { objPut(l, after); renderObj(l, W, H); st.li = l.id; } }, objName(l.obj) + ({ move: ' verplaatst', rot: ' gedraaid' }[d.h] || _t(' groter of kleiner')));
      drawObj();
    }
    // een eigenschap aanpassen (met ongedaan maken; snel na elkaar hetzelfde veld = één stap)
    let lastEdit = null;
    function objEdit(l, key, fn) {
      const before = JSON.stringify(l.obj); fn(l.obj);
      if (l.obj.t === 'tekst' && ['txt', 'font', 'bold', 'ital'].includes(key)) fitText(l.obj);
      const after = JSON.stringify(l.obj);
      if (before === after) return;
      objRender(l);
      const now = Date.now(), top = hist[hist.length - 1];
      if (lastEdit && lastEdit.l === l && lastEdit.key === key && now - lastEdit.t < 1500 && top === lastEdit.e) { lastEdit.e.after = after; lastEdit.t = now; changed(); return; }
      const e = { bytes: 0, before, after };
      e.undo = () => { objPut(l, e.before); renderObj(l, W, H); st.li = l.id; };
      e.redo = () => { objPut(l, e.after); renderObj(l, W, H); st.li = l.id; };
      lastEdit = { l, key, t: now, e };
      push(e, objName(l.obj) + ({ nudge: ' verplaatst', center: _t(' in het midden'), r: ' gedraaid', flip: ' gespiegeld', f1: _t(': kleur'), f2: _t(': kleur'), f2on: _t(': verloop'), fx: _t(': effect'), font: ': lettertype' }[key] || ' aangepast'));
    }
    function objAdd(t, d, img) {
      const l = addLayer('', (L) => { L.obj = objNew(t, W, H, d); if (d?.x === undefined) { const g = Math.max(4, Math.round(Math.min(W, H) * .06)); for (let i = 0; i < 12 && P.layers.some(q => q !== L && q.obj && Math.abs(q.obj.x + q.obj.w / 2 - L.obj.x - L.obj.w / 2) < 3 && Math.abs(q.obj.y + q.obj.h / 2 - L.obj.y - L.obj.h / 2) < 3); i++) { L.obj.x += g; L.obj.y += g; } } if (img) L._img = img; L.name = objName(L.obj); L.auto = true; renderObj(L, W, H); P.frames.forEach(f => f.cells.set(L.id, L._c)); }, true);
      setTool('obj'); objSelect(l);
      return l;
    }
    // pb152b: meerdere onderdelen tegelijk (een scène of indeling): één stap ongedaan maken
    function objAddMany(list, label) {
      const ls = list.map(([t, d]) => {
        const l = newLayer(''); l.obj = objNew(t, W, H, { rel: true, ...d });
        if (d.anim) { l.anim = d.anim; l.as = d.as || 3; }
        if (typeof d.op === 'number') l.opacity = d.op;
        l.name = objName(l.obj); l.auto = true; renderObj(l, W, H); return l;
      });
      const add = () => { for (const l of ls) { P.layers.push(l); P.frames.forEach(f => f.cells.set(l.id, l._c)); } st.li = ls[ls.length - 1].id; };
      const prev = st.li;
      add();
      push({ bytes: 0, undo: () => { for (const l of ls) { P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); } st.li = prev; }, redo: add }, label || _t('{0} onderdelen toegevoegd', ls.length));
      setTool('obj'); objSelect(ls[ls.length - 1]);
      return ls;
    }
    // pb152b: een vak vullen: het wordt een tekst, sticker, vorm of foto op dezelfde plek (passend in het vak)
    function fillVak(l, t, d, img) {
      const v = l.obj, before = JSON.stringify(v), bImg = l._img, bAnim = [l.anim, l.as];
      const n = objNew(t, W, H, { ...(d || {}), ...(t === 'tekst' ? { h: v.h * .8 } : {}) });
      if (t === 'foto' && img) { n.w = img.width; n.h = img.height; }
      if (t === 'vorm' && n.vorm === 'rect') { n.w = v.w; n.h = v.h; }
      else { const k = Math.min(v.w / n.w, v.h / n.h); n.w *= k; n.h *= k; }
      n.x = v.x + (v.w - n.w) / 2; n.y = v.y + (v.h - n.h) / 2; n.r = v.r || 0;
      let after = JSON.stringify(n);
      const set = (json, im) => { l.obj = JSON.parse(json); l._img = im; l.name = objName(l.obj); l.auto = true; renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); st.li = l.id; };
      set(after, img);
      if (t === 'tekst') {   // meteen een leesbare kleur op wat eronder ligt
        const r = readability(l), score = (c) => Math.min(...r.bgs.map(bg => contrast(c, bg)));
        if (r.min < 4.5) { n.f1 = score('#ffffff') >= score('#111111') ? '#ffffff' : '#111111'; after = JSON.stringify(n); set(after, img); }
      }
      push({ bytes: 0, undo: () => { set(before, bImg); [l.anim, l.as] = bAnim; }, redo: () => set(after, img) }, _t('Vak gevuld'));
      st.osel = true; drawObj();
      if (t === 'tekst') setTimeout(() => { const ta = objBox.querySelector('textarea'); ta?.focus(); ta?.select(); }, 0);
    }
    const photoIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
    let photoFor = null;   // een andere foto in een bestaand onderdeel
    photoIn.addEventListener('change', async () => {
      const into = photoFor; photoFor = null;
      const f = photoIn.files?.[0]; photoIn.value = '';
      if (!f || !/^image\//.test(f.type)) { if (f) toast(_t('Kies een afbeelding (png, jpg, webp of gif).')); return; }
      let bmp; try { bmp = await createImageBitmap(f); } catch { toast(_t('Dit bestand kan ik niet als afbeelding lezen.')); return; }
      const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = mkCanvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
      const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
      if (into?.obj?.t === 'vak') { fillVak(into, 'foto', {}, c); return; }   // pb152b: een vak vullen met een foto
      if (into?.obj) {   // de nieuwe foto in hetzelfde vak (de breedte blijft, de hoogte volgt de foto)
        const old = into._img, ob = JSON.stringify(into.obj);
        into._img = c; objEdit(into, 'foto', oo => { const cy = oo.y + oo.h / 2; oo.h = oo.w * c.height / c.width; oo.y = cy - oo.h / 2; });
        const top = hist[hist.length - 1];
        if (top && JSON.stringify(into.obj) !== ob) { const u = top.undo, r = top.redo; top.undo = () => { u(); into._img = old; renderObj(into, W, H); }; top.redo = () => { into._img = c; r(); }; }
        return;
      }
      const s2 = Math.min(W * .7 / c.width, H * .7 / c.height);
      objAdd('foto', { w: c.width * s2, h: c.height * s2 }, c);
    });
    function objToDrawing() {
      const l = layer(); if (!l.obj) return;
      const o = l.obj, img = l._img, c0 = l._c, nm = l.name;
      const cells = P.frames.map(() => clone(c0));
      const set = (on) => { if (on) { l.obj = o; l._img = img; l._c = c0; l.name = nm; P.frames.forEach(f => f.cells.set(l.id, c0)); } else { delete l.obj; l._c = undefined; l.name = _t('Tekening ({0})', nm); P.frames.forEach((f, i) => f.cells.set(l.id, cells[i])); } };
      set(false); st.osel = false;
      push({ bytes: W * H * 4 * P.frames.length, undo: () => set(true), redo: () => set(false) }, _t('Omgezet naar tekening'));
      drawObj(); toast(_t('Het onderdeel is nu een gewone tekening: je kunt erop tekenen en gummen.'));
    }
    // de rand met handgrepen om het gekozen onderdeel
    const oBox = h('div', { class: 'stu-obox', 'aria-hidden': 'true' }, ...['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w', 'rot'].map(k => h('i', { class: 'stu-oh ' + k, 'data-h': k })));
    oBox.hidden = true;
    // pb152b: hulplijnen bij het uitlijnen en de vakken (stippellijnen met uitleg)
    const guideX = h('i', { class: 'stu-guide x' }), guideY = h('i', { class: 'stu-guide y' });
    guideX.hidden = guideY.hidden = true;
    function showGuides(gx, gy) {
      guideX.hidden = gx === null; guideY.hidden = gy === null;
      if (gx !== null) guideX.style.left = gx + 'px';
      if (gy !== null) guideY.style.top = gy + 'px';
    }
    const vakBox = h('div', { class: 'stu-vakken' }), manyBox = h('div', { class: 'stu-many', 'aria-hidden': 'true' });
    function drawVakken() {
      vakBox.replaceChildren(...P.layers.filter(l => l.obj?.t === 'vak' && l.visible).map(l => {
        const v = l.obj, el = h('div', { class: 'stu-vak' + (l.id === st.li && st.osel ? ' on' : '') + (v.soort === 'tekst' ? ' t' : '') },
          h('span', { text: v.txt || VAK_T[v.soort] || VAK_T.beeld }));
        el.style.left = v.x + 'px'; el.style.top = v.y + 'px'; el.style.width = v.w + 'px'; el.style.height = v.h + 'px';
        el.style.transform = `rotate(${v.r || 0}deg)`;
        return el;
      }));
    }
    const oKlein = () => { const q = layer()?.obj; if (q) { oBox.classList.toggle('smal', q.w * st.zoom < 48); oBox.classList.toggle('laag', q.h * st.zoom < 48); } };   // klein: alleen de hoeken, anders zie je het ding zelf niet
    function drawOBox() {
      drawVakken();
      const l = layer(), many = manyOn() && st.tool === 'obj', on = !!(l.obj && st.osel && st.tool === 'obj' && l.visible) && !many;
      manyBox.replaceChildren(...(many ? picks().filter(q => q.visible) : []).map(q => { const b = h('i', { class: 'stu-obox' + (q.locked ? ' vast' : '') }), o = q.obj; b.style.cssText = `left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;transform:rotate(${o.r || 0}deg)`; return b; }));
      oBox.classList.toggle('vast', !!l.locked);
      if (on) oKlein();
      oBox.hidden = !on;
      if (!on) return;
      const o = l.obj;
      oBox.style.left = o.x + 'px'; oBox.style.top = o.y + 'px'; oBox.style.width = o.w + 'px'; oBox.style.height = o.h + 'px';
      oBox.style.transform = `rotate(${o.r || 0}deg)`;
      oBox.classList.toggle('keep', o.t !== 'vorm');
    }

    /* --- zoomen en schuiven --- */
    const clampZ = (z) => Math.min(48, Math.max(.1, z));
    function place() {
      stage.style.transform = `translate(${st.px}px, ${st.py}px) scale(${st.zoom})`;
      stage.style.setProperty('--z', st.zoom);
      oKlein();
      view.classList.toggle('px', P.px || !!P.grid || st.zoom >= 4);
      zoomOut.textContent = Math.round(st.zoom * 100) + '%';
      gridEl.hidden = !P.grid || P.grid * st.zoom < 5;
      gridEl.style.setProperty('--gl', (1 / st.zoom) + 'px');   // de lijntjes blijven 1 schermpixel dik, hoe ver je ook inzoomt
      opt.onPlace?.();   // pb155
    }
    function fit() {
      const r = { width: wrap.clientWidth, height: wrap.clientHeight }; if (!r.width) return;
      const m = r.width < 600 ? 14 : 40;
      let z = Math.min((r.width - m) / W, (r.height - m) / H);
      if ((P.px || P.grid) && z > 1) z = Math.floor(z);
      st.manual = false; st.zoom = clampZ(z); st.px = (r.width - W * st.zoom) / 2; st.py = (r.height - H * st.zoom) / 2; place();
    }
    function zoomBy(f, cx, cy) {
      const r = { width: wrap.clientWidth, height: wrap.clientHeight };
      const ox = cx ?? r.width / 2, oy = cy ?? r.height / 2, z = clampZ(st.zoom * f);
      st.manual = true; st.px = ox - (ox - st.px) * z / st.zoom; st.py = oy - (oy - st.py) * z / st.zoom; st.zoom = z; place();
    }

    /* --- lagen --- */
    function addLayer(name, fill, atTop, label) {
      const l = newLayer(name || _t('Laag {0}', (P.layers.length + 1)));
      const at = typeof atTop === 'number' ? atTop : atTop ? P.layers.length : P.layers.indexOf(layer()) + 1;
      P.layers.splice(at, 0, l);
      if (fill) fill(l);
      const prev = st.li; st.li = l.id;
      const cells = P.frames.map(f => f.cells.get(l.id));
      push({ bytes: 0, undo: () => { P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); st.li = prev; },
        redo: () => { P.layers.splice(at, 0, l); P.frames.forEach((f, i) => { if (cells[i]) f.cells.set(l.id, cells[i]); }); st.li = l.id; } }, label || (l.obj ? objName(l.obj) + ' toegevoegd' : _t('Laag toegevoegd')));
      return l;
    }
    function delLayer() {
      if (layer().locked) { toast(VAST_T); return; }
      if (P.layers.length < 2 && layer().obj) { const keep = layer(); addLayer(_t('Laag 1')); st.li = keep.id; }   // de laatste laag is een onderdeel: er komt een lege laag voor in de plaats
      if (P.layers.length < 2) { pixelOp(st.fi, st.li, x => x.clearRect(0, 0, W, H), _t('Laag leeggemaakt')); toast(_t('De laatste laag is leeggemaakt.')); return; }
      const l = layer(), at = P.layers.indexOf(l), cells = P.frames.map(f => f.cells.get(l.id));
      P.layers.splice(at, 1); P.frames.forEach(f => f.cells.delete(l.id));
      st.li = (P.layers[at] || P.layers[at - 1]).id;
      push({ bytes: 0, undo: () => { P.layers.splice(at, 0, l); P.frames.forEach((f, i) => { if (cells[i]) f.cells.set(l.id, cells[i]); }); st.li = l.id; },
        redo: () => { P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); st.li = (P.layers[at] || P.layers[at - 1]).id; } }, (l.obj ? objName(l.obj) : l.name) + ' verwijderd');
    }
    function dupLayer() {
      const src = layer();
      const l = addLayer(src.name + ' (kopie)', (l) => {
        l.opacity = src.opacity; l.anim = src.anim; l.as = src.as;
        if (src.obj) { const g = Math.max(4, Math.round(Math.min(W, H) * .04)); l.obj = { ...src.obj, x: src.obj.x + g, y: src.obj.y + g }; l._img = src._img; l.auto = src.auto; if (l.auto) l.name = objName(l.obj); renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); return; }
        P.frames.forEach(f => { const c = f.cells.get(src.id); if (c) f.cells.set(l.id, clone(c)); });
      });
      if (l.obj) objSelect(l);
    }
    function moveLayer(dir) {   // +1 = omhoog (boven de andere), -1 = omlaag
      const l = layer(), i = P.layers.indexOf(l), j = i + dir;
      if (j < 0 || j >= P.layers.length) return;
      const sw = () => { [P.layers[i], P.layers[j]] = [P.layers[j], P.layers[i]]; };
      sw();
      push({ bytes: 0, undo: sw, redo: sw }, dir > 0 ? _t('Naar voren') : _t('Naar achteren'));
    }
    async function mergeDown() {
      const l = layer(), i = P.layers.indexOf(l);
      if (i === 0) { toast(_t('Er ligt geen laag onder deze laag.')); return; }
      const below = P.layers[i - 1];
      if (below.locked || l.locked) { toast(VAST_T); return; }
      if (below.obj) { toast(_t('De laag eronder is een onderdeel. Zet die eerst om naar een tekening (bij Onderdeel).')); return; }
      if (l.anim && l.anim !== 'geen' && !await zeker(_t('Deze laag beweegt ({0}). Na samenvoegen beweegt hij niet meer apart. Doorgaan?', (ANIM_T[l.anim] || l.anim)))) return;
      const before = P.frames.map(f => { const c = f.cells.get(below.id); return c ? clone(c) : null; }), cells = P.frames.map(f => f.cells.get(l.id));
      P.frames.forEach((f, fi) => { const c = f.cells.get(l.id); if (c && l.visible) { const x = cell(fi, below.id).getContext('2d'); x.globalAlpha = l.opacity; x.drawImage(c, 0, 0); x.globalAlpha = 1; } f.cells.delete(l.id); });
      const after = P.frames.map(f => { const c = f.cells.get(below.id); return c ? clone(c) : null; });
      P.layers.splice(i, 1); st.li = below.id; vuil.add(below.id);
      const setB = (arr) => P.frames.forEach((f, fi) => { if (arr[fi]) f.cells.set(below.id, clone(arr[fi])); else f.cells.delete(below.id); });
      push({ bytes: W * H * 4 * P.frames.length * 2, undo: () => { setB(before); P.layers.splice(i, 0, l); P.frames.forEach((f, fi) => { if (cells[fi]) f.cells.set(l.id, cells[fi]); }); st.li = l.id; },
        redo: () => { setB(after); P.layers.splice(P.layers.indexOf(l), 1); P.frames.forEach(f => f.cells.delete(l.id)); st.li = below.id; } }, _t('Lagen samengevoegd'));
    }
    function flip(dir) {
      const lo = layer(); if (lo.locked) { toast(VAST_T); return; } if (lo.obj) { objEdit(lo, 'flip', o => { if (dir === 'h') o.fh = !o.fh; else o.fv = !o.fv; }); return; }
      pixelOp(st.fi, st.li, (x, c) => { const s = clone(c); x.clearRect(0, 0, W, H); x.save(); if (dir === 'h') { x.translate(W, 0); x.scale(-1, 1); } else { x.translate(0, H); x.scale(1, -1); } x.drawImage(s, 0, 0); x.restore(); }, _t('Gespiegeld'));
    }
    async function importImage(file) {
      if (!file || !/^image\//.test(file.type)) { toast(_t('Kies een afbeelding (png, jpg, webp of gif).')); return; }
      let bmp; try { bmp = await createImageBitmap(file); } catch { toast(_t('Dit bestand kan ik niet als afbeelding lezen.')); return; }
      const k = Math.min(W / bmp.width, H / bmp.height), w = bmp.width * k, hh = bmp.height * k;
      addLayer(file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 24) || _t('Afbeelding'), (l) => {
        const c = cell(st.fi, l.id), x = c.getContext('2d'); x.imageSmoothingEnabled = !P.px; x.imageSmoothingQuality = 'high';
        x.drawImage(bmp, (W - w) / 2, (H - hh) / 2, w, hh);
        if (P.grid > 1) { sx.clearRect(0, 0, W, H); sx.drawImage(c, 0, 0); pixelate(P.grid); x.clearRect(0, 0, W, H); x.drawImage(stroke, 0, 0); sx.clearRect(0, 0, W, H); }   // in het pixelraster: meteen in blokjes
      });
      bmp.close?.();
      toast(_t('De afbeelding staat op een nieuwe laag. Met Verplaatsen (V) schuif je hem op zijn plek.'));
    }
    // t = [id, naam, tekenen, animatie, bewegend deel]: met een bewegend deel komen er twee lagen (de achtergrond blijft stil, het deel erboven beweegt)
    function useTemplate(t) {
      const one = (name, draw, anim) => addLayer(name, (l) => {
        const c = cell(st.fi, l.id), x = c.getContext('2d');
        // pb280f: een rand met ruimte eromheen (o.box = de avatar): het sjabloon net om de avatar heen, niet tegen de rand van het vlak
        if (o.kind === 'border' && o.box) { const b = o.box, m = Math.round(b.w * .12); x.save(); x.translate(b.x - m, b.y - m); draw(x, b.w + 2 * m, b.h + 2 * m, st.c1, st.c2); x.restore(); }
        else draw(x, W, H, st.c1, st.c2);
        if (G() > 1) { sx.clearRect(0, 0, W, H); sx.drawImage(c, 0, 0); pixelate(G()); x.clearRect(0, 0, W, H); x.drawImage(stroke, 0, 0); sx.clearRect(0, 0, W, H); }
        if (anim) { l.anim = anim; l.as = 3; }
      });
      if (t[4]) { one(t[1], t[2], ''); one(t[1] + ' (beweegt)', t[4], t[3]); }
      else one(t[1], t[2], t[3]);
      toast(_t('Sjabloon "{0}" staat op {1}{2}', t[1], (t[4] ? _t('twee nieuwe lagen') : _t('een nieuwe laag')), (t[3] ? _t('. Het beweegt ({0}); aanpassen of uitzetten kan bij Lagen.', (ANIM_T[t[3]] || t[3])) : '.')));
    }

    /* --- frames --- */
    function addFrame(copy) {
      if (P.frames.length >= maxF) { toast(_t('Hier passen maximaal {0} frames.', maxF)); return; }
      const at = st.fi + 1, f = { cells: new Map(copy ? [...P.frames[st.fi].cells].map(([k, c]) => [k, clone(c)]) : []) };
      P.frames.splice(at, 0, f); const prev = st.fi; st.fi = at;
      push({ bytes: 0, undo: () => { P.frames.splice(P.frames.indexOf(f), 1); st.fi = Math.min(prev, P.frames.length - 1); }, redo: () => { P.frames.splice(at, 0, f); st.fi = at; } }, _t('Frame toegevoegd'));
    }
    function delFrame() {
      if (P.frames.length < 2) { toast(_t('Er moet minstens één frame blijven.')); return; }
      const at = st.fi, f = P.frames[at];
      P.frames.splice(at, 1); st.fi = Math.min(at, P.frames.length - 1);
      push({ bytes: 0, undo: () => { P.frames.splice(at, 0, f); st.fi = at; }, redo: () => { P.frames.splice(P.frames.indexOf(f), 1); st.fi = Math.min(at, P.frames.length - 1); } }, _t('Frame verwijderd'));
    }
    function moveFrame(dir) {
      const i = st.fi, j = i + dir;
      if (j < 0 || j >= P.frames.length) return;
      const sw = (a, b) => { [P.frames[a], P.frames[b]] = [P.frames[b], P.frames[a]]; };
      sw(i, j); st.fi = j;
      push({ bytes: 0, undo: () => { sw(i, j); st.fi = i; }, redo: () => { sw(i, j); st.fi = j; } }, _t('Frame verplaatst'));
    }
    // standaard-frames: 8 frames uit het huidige frame (elke laag apart, zodat je daarna nog per laag kunt bijwerken)
    function generate(kind) {
      const n = 8, room = maxF - P.frames.length + 1;
      if (room < 2) { toast(_t('Er is geen plek meer voor extra frames (maximaal {0}).', maxF)); return; }
      const cnt = Math.min(n, room), base = P.frames[st.fi], old = P.frames.slice(), oldFi = st.fi;
      const made = [];
      for (let k = 0; k < cnt; k++) {
        const t = k / cnt, f = { cells: new Map() };
        for (const [lid, src] of base.cells) {
          const c = mkCanvas(W, H), x = c.getContext('2d');
          x.imageSmoothingEnabled = !P.px && !P.grid;
          x.save();
          if (kind === 'draaien') { x.translate(W / 2, H / 2); x.rotate(t * Math.PI * 2); x.translate(-W / 2, -H / 2); x.drawImage(src, 0, 0); }
          else if (kind === 'pulseren') { const s = 1 + .12 * Math.sin(t * Math.PI * 2); x.translate(W / 2, H / 2); x.scale(s, s); x.translate(-W / 2, -H / 2); x.drawImage(src, 0, 0); }
          else if (kind === 'schuiven') { const g = G() || 1, dx = Math.round(t * W / g) * g; x.drawImage(src, dx, 0); x.drawImage(src, dx - W, 0); }
          else if (kind === 'vervagen') { x.globalAlpha = .15 + .85 * (.5 + .5 * Math.cos(t * Math.PI * 2)); x.drawImage(src, 0, 0); }
          else if (kind === 'kleuren') { if (hasFilter) x.filter = _t('hue-rotate({0}deg)', Math.round(t * 360)); x.drawImage(src, 0, 0); }
          else if (kind === 'stuiteren') { const g = G() || 1, dy = Math.round(-Math.abs(Math.sin(t * Math.PI)) * H * .12 / g) * g; x.drawImage(src, 0, dy); }
          else if (kind === 'wiebelen') { x.translate(W / 2, H / 2); x.rotate(Math.sin(t * Math.PI * 2) * .12); x.translate(-W / 2, -H / 2); x.drawImage(src, 0, 0); }
          x.restore();
          f.cells.set(lid, c);
        }
        made.push(f);
      }
      P.frames.splice(st.fi, 1, ...made);
      const now = P.frames.slice();
      push({ bytes: W * H * 4 * cnt, undo: () => { P.frames.splice(0, P.frames.length, ...old); st.fi = oldFi; }, redo: () => { P.frames.splice(0, P.frames.length, ...now); st.fi = oldFi; } }, _t('Frames gemaakt'));
      toast(_t('{0} frames gemaakt. Druk op afspelen om het te zien.', cnt));
    }
    let playT = 0;
    function togglePlay(on) {
      st.playing = on ?? !st.playing;
      clearInterval(playT);
      if (st.playing) {   // afspelen zoals het straks in de app beweegt (met de animaties van de lagen)
        endText(true);
        playPl = plan(P); playCache = new Map(); playI = 0;
        playT = setInterval(() => { playI = (playI + 1) % playPl.N; paint(); }, 1000 / playPl.fps);
      } else { playPl = playCache = null; }
      playBtn.innerHTML = st.playing ? IC.pause : IC.play; playBtn.title = st.playing ? _t('Stoppen') : _t('Afspelen'); playBtn.setAttribute('aria-label', playBtn.title);
      paint(); drawFrames();
    }

    /* --- kleuren --- */
    // pb303: een kleur geven aan een onderdeel (bij een holle vorm: de rand)
    function objPaint(l, c, second) {
      const t = l.obj.t; if (t !== 'vorm' && t !== 'tekst') return false;
      if (second && !l.obj.f2 || l.locked) return false;
      objEdit(l, second ? 'f2' : 'f1', q => { if (second) q.f2 = c; else if (q.leeg) q.sc = c; else q.f1 = c; });
      return true;
    }
    const paintSel = (c, second) => manyOn() ? (objsEdit(picks().filter(l => l.obj.t === 'vorm' || l.obj.t === 'tekst'), second ? 'f2' : 'f1', q => { if (second) { if (q.f2) q.f2 = c; } else if (q.leeg) q.sc = c; else q.f1 = c; }, 'gekleurd'), true) : st.osel && st.tool === 'obj' && layer().obj && objPaint(layer(), c, second);
    function setColor(c, second) {
      st.ownCol = true;
      if (paintSel(c, second)) drawObj();
      if (second) st.c2 = c; else { st.c1 = c; recent = [c, ...recent.filter(x => x !== c)].slice(0, 8); try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch {} }
      drawColors();
    }

    /* ---------- opbouw ---------- */
    const gridEl = h('div', { class: 'stu-grid', 'aria-hidden': 'true' });
    const under = h('div', { class: 'stu-under' + (o.guide === 'avatar' ? ' round' : ''), style: o.under ? 'background:' + o.under : '' });
    const stage = h('div', { class: 'stu-stage' + (o.box ? ' boxed' : '') }, under, view, gridEl, selCv,
      o.guide === 'avatar' ? h('div', { class: 'stu-avg' + (o.avatar ? ' pic' : ''), 'aria-hidden': 'true', style: o.avatar ? `background-image:url("${String(o.avatar).replace(/"/g, '%22')}")` : null }, h('span', { text: _t('je avatar') })) : null);
    // pb155: tekenvlak van een onderdeel: het onderdeel zelf is een vak in het midden (box), met ruimte eromheen om buiten het onderdeel te tekenen
    if (o.box) {
      const b = o.box;
      for (const [k, v] of [['--bx', b.x], ['--by', b.y], ['--bw', b.w], ['--bh', b.h]]) stage.style.setProperty(k, v + 'px');
      stage.append(h('div', { class: 'stu-box', 'aria-hidden': 'true' }, h('span', { text: o.boxLabel || _t('het onderdeel') })));
    }
    selCv.hidden = true;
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
      const r = wrap.getBoundingClientRect(), k = gz();
      if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-e.deltaY * .0025), (e.clientX - r.left) / k, (e.clientY - r.top) / k);
      else { st.manual = true; st.px -= e.deltaX / gz(); st.py -= e.deltaY / gz(); place(); }
    }, { passive: false });

    const toolBtns = new Map(), MAIN_T = ['obj', 'pen', 'eraser', 'fill', 'pick', 'text', 'stamp'];
    const tools = h('div', { class: 'stu-tools', role: 'toolbar', 'aria-label': _t('Gereedschap') }, ...TOOLS.map(([id, t, key]) => {
      const b = h('button', { class: 'stu-tool', type: 'button', html: IC[id], title: t + ' (' + key + ')', 'aria-label': t, 'aria-pressed': 'false', onclick: () => setTool(id) });
      if (!MAIN_T.includes(id)) b.classList.add('xtra');   // pb304: op een telefoon staan deze achter Meer
      toolBtns.set(id, b); return b;
    }));
    const moreB = h('button', { class: 'stu-tool stu-tmore', type: 'button', html: IC.dots, title: _t('Meer gereedschap'), 'aria-label': _t('Meer gereedschap'), 'aria-haspopup': 'menu', onclick: () => {
      const b = moreB.getBoundingClientRect(); opt.menu?.(b.right - 220, b.bottom + 6, TOOLS.filter(t => !MAIN_T.includes(t[0])).map(([id, t]) => [t.split(' (')[0], () => setTool(id), '', false, st.tool === id, IC[id]])); } });
    if (opt.menu) tools.append(moreB); else tools.classList.add('alles');
    const opts = h('div', { class: 'stu-opts' });
    // pb303: één vaste rij die je opzij schuift (dan verspringt het tekenvlak niet); een schaduw aan de kant waar nog meer staat
    const more = (el) => { const f = () => { el.classList.toggle('more-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 4); el.classList.toggle('more-l', el.scrollLeft > 4); };
      el.addEventListener('scroll', f, { passive: true }); el.addEventListener('wheel', (e) => { if (!e.deltaX && el.scrollWidth > el.clientWidth) { e.preventDefault(); el.scrollLeft += e.deltaY; } }, { passive: false });
      moreFs.push(f); return el; };
    const moreFs = [], moreAll = () => moreFs.forEach(f => f());
    more(opts); more(tools);
    function setTool(id) {
      endText(true);
      st.tool = id;
      for (const [k, b] of toolBtns) { b.classList.toggle('on', k === id); b.setAttribute('aria-pressed', String(k === id)); }
      moreB.innerHTML = MAIN_T.includes(id) ? IC.dots : IC[id]; moreB.classList.toggle('on', !MAIN_T.includes(id));
      wrap.dataset.tool = id; opt.onTool?.(id);
      drawOpts(); if (typeof drawOBox === 'function') drawOBox();
    }
    const range = (label, min, max, step, val, on, fmt) => {
      const out = h('output', { class: 'stu-val' }), inp = h('input', { type: 'range', class: 'vol-range', min, max, step, value: val, 'aria-label': label });
      const show = () => { out.textContent = fmt ? fmt(+inp.value) : inp.value; inp.style.setProperty('--p', ((inp.value - min) / (max - min) * 100) + '%'); };
      inp.addEventListener('input', () => { on(+inp.value); show(); }); show();
      return h('label', { class: 'stu-o' }, h('span', { text: label }), inp, out);
    };
    const toggle = (label, val, on) => { const cb = h('input', { type: 'checkbox' }); cb.checked = val; cb.addEventListener('change', () => on(cb.checked)); return h('label', { class: 'stu-chk' }, cb, h('span', { text: label })); };
    const select = (label, list, val, on) => { const s = h('select', { class: 'inp sm', 'aria-label': label }, ...list.map(([v, t]) => h('option', { value: v, text: t }))); s.value = val; s.addEventListener('change', () => on(s.value)); return h('label', { class: 'stu-o' }, h('span', { text: label }), s); };
    const ib = (icon, label, fn, dis) => h('button', { class: 'icon-btn sm', type: 'button', html: IC[icon], title: label, 'aria-label': label, disabled: !!dis, onclick: fn });
    function drawOpts() {
      const t = st.tool, kids = [];
      if (['pen', 'eraser', 'spray', 'line', 'rect', 'oval', 'text', 'stamp'].includes(t)) {
        if (P.grid) kids.push(range(t === 'text' ? _t('Grootte') : _t('Dikte'), 1, 8, 1, st.bsize, v => { st.bsize = v; textBox?.live(); }, v => v + (v === 1 ? ' blokje' : ' blokjes')));
        else kids.push(range(t === 'text' ? _t('Grootte') : _t('Dikte'), 1, P.px ? 16 : Math.max(32, Math.round(Math.min(W, H) / 3)), 1, st.size, v => { st.size = v; textBox?.live(); }, v => v + ' px'));
      }
      if (['pen', 'spray', 'fill', 'line', 'rect', 'oval', 'text', 'stamp', 'grad'].includes(t)) kids.push(topCols);   // pb181: de kleur ook hier
      if (t === 'obj') kids.push(h('small', { class: 'stu-hint', text: _t('Klik iets aan om het te verslepen of aan te passen. Shift + klik: meer tegelijk. Rechtsklik of lang drukken: menu.') }));
      if (!['obj', 'pick', 'move', 'sel'].includes(t)) kids.push(range(_t('Dekking'), 5, 100, 5, Math.round(st.alpha * 100), v => { st.alpha = v / 100; }, v => v + '%'));
      if (t === 'rect' || t === 'oval' || t === 'stamp') kids.push(toggle('Gevuld', st.filled, v => { st.filled = v; }));
      if (t === 'stamp') {
        kids.push(h('div', { class: 'stu-shapes', role: 'group', 'aria-label': _t('Vorm') }, ...SHAPES.map(([id, name, d]) => h('button', { class: 'stu-shape' + (st.shape === id ? ' on' : ''), type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(st.shape === id),
          html: id === 'emoji' ? _t('<span>😀</span>') : `<svg viewBox="0 0 24 24"><path d="${d}" fill="currentColor"/></svg>`, onclick: () => { st.shape = id; drawOpts(); } }))));
        if (st.shape === 'emoji') { const e = h('input', { class: 'inp sm stu-emoji', maxlength: 8, 'aria-label': _t('Emoji'), value: st.emoji }); e.addEventListener('input', () => { st.emoji = e.value.trim() || '⭐'; }); kids.push(h('label', { class: 'stu-o' }, h('span', { text: _t('Emoji') }), e)); }
        kids.push(h('small', { class: 'stu-hint', text: _t('Klik of sleep om de vorm te plaatsen; daarna kun je hem nog verslepen en veranderen.') }));
      }
      if (t === 'fill') kids.push(range(_t('Tolerantie'), 0, 100, 1, st.tol, v => { st.tol = v; }, v => v + '%'));
      if (t === 'text') { kids.push(select(_t('Lettertype'), FONTS.map(([n, f]) => [f, n]), st.font, v => withFont(v, () => { st.font = v; textBox?.live(); }))); kids.push(toggle('Vet', st.bold, v => { st.bold = v; textBox?.live(); })); }
      if (['pen', 'eraser', 'spray', 'line', 'rect', 'oval', 'stamp'].includes(t)) kids.push(select(_t('Spiegelen'), [['uit', _t('Uit')], ['lr', _t('Links-rechts')], ['bo', _t('Boven-onder')], ['alle', _t('Alle vier')]], st.sym, v => { st.sym = v; guideSym(); }));
      if (t === 'grad') kids.push(h('small', { class: 'stu-hint', text: _t('Sleep over het vlak: van de eerste naar de tweede kleur. Het verloop vult de laag (of je selectie).') }));
      if (t === 'move') kids.push(h('small', { class: 'stu-hint', text: sel ? _t('Sleep om het geselecteerde stuk te verplaatsen.') : _t('Sleep om de hele laag te verplaatsen.') }));
      if (t === 'pick') kids.push(h('small', { class: 'stu-hint', text: _t('Klik op een kleur in je tekening.') }));
      if (t === 'sel') {
        kids.push(h('div', { class: 'stu-seg', role: 'group', 'aria-label': _t('Soort selectie') }, ...[['rect', _t('Rechthoek')], ['lasso', _t('Lasso')], ['wand', _t('Toverstaf')]].map(([v, n]) =>
          h('button', { class: 'shop-chip' + (st.selMode === v ? ' on' : ''), type: 'button', text: n, onclick: () => { st.selMode = v; drawOpts(); } }))));
        if (st.selMode === 'wand') kids.push(range(_t('Tolerantie'), 0, 100, 1, st.tol, v => { st.tol = v; }, v => v + '%'));
        if (!sel) kids.push(h('small', { class: 'stu-hint', text: st.selMode === 'wand' ? _t('Klik op een kleur: alles wat eraan vast zit en erop lijkt, wordt geselecteerd. Shift = erbij.') : _t('Sleep om te selecteren. Shift = erbij.') }));
      }
      // selectie-acties
      if (sel || (t === 'sel' && CLIP)) {
        kids.push(h('span', { class: 'stu-sep' }));
        kids.push(h('div', { class: 'stu-selacts', role: 'group', 'aria-label': _t('Selectie') },
          sel ? ib('copy', _t('Kopiëren (Ctrl+C)'), () => selCopy(false)) : null, sel ? ib('cut', _t('Knippen (Ctrl+X)'), () => selCopy(true)) : null,
          ib('paste', _t('Plakken op een nieuwe laag (Ctrl+V)'), selPaste, !CLIP),
          sel ? ib('trash', _t('Wissen (Delete)'), selDelete) : null,
          sel ? ib('rot', _t('Draaien (90°)'), () => selTransform('rot')) : null, sel ? ib('flipH', _t('Spiegelen links-rechts'), () => selTransform('h')) : null,
          sel ? ib('flipV', _t('Spiegelen boven-onder'), () => selTransform('v')) : null, sel ? ib('bigger', _t('Groter'), () => selTransform('big')) : null,
          sel ? ib('smaller', _t('Kleiner'), () => selTransform('small')) : null,
          sel ? ib('layer', _t('Naar een eigen laag'), () => selToLayer('')) : null,
          sel ? h('button', { class: 'ghost sm stu-animsel', type: 'button', html: _t('{0}<span>Animatie geven</span>', IC.anim), title: _t('Dit stuk een eigen animatie geven'), onclick: () => selToLayer('zweven') }) : null,
          sel ? ib('desel', _t('Deselecteren (Ctrl+D)'), () => setSel(null)) : null));
      }
      opts.replaceChildren(...kids); opts.scrollLeft = 0; moreAll();
    }
    const symLines = h('div', { class: 'stu-sym', 'aria-hidden': 'true' }, h('i', { class: 'v' }), h('i', { class: 'h' }));
    stage.append(symLines, vakBox, guideX, guideY, manyBox, marq, oBox);
    const guideSym = () => { symLines.dataset.sym = st.sym; };

    // bovenbalk
    const undoBtn = h('button', { class: 'icon-btn', type: 'button', html: IC.undo, title: _t('Ongedaan maken (Ctrl+Z)'), 'aria-label': _t('Ongedaan maken'), onclick: undo });
    const redoBtn = h('button', { class: 'icon-btn', type: 'button', html: IC.redo, title: _t('Opnieuw (Ctrl+Y)'), 'aria-label': _t('Opnieuw'), onclick: redo });
    const zoomOut = h('span', { class: 'stu-zoom', text: '100%' });
    const pxBox = toggle('Scherpe pixels', P.px, v => { P.px = v; place(); drawOpts(); schedulePreview(); });
    // pb126: het pixelraster: aan/uit en de grootte van de blokjes
    const gridSel = h('select', { class: 'inp sm', 'aria-label': _t('Grootte van de blokjes') }, ...sizes.map(g => h('option', { value: String(g), text: g + ' px (' + W / g + '×' + H / g + ')' })));
    gridSel.value = String(P.grid || st.lastGrid);
    const gridBox = toggle('Pixelraster', !!P.grid, v => setGrid(v ? +gridSel.value : 0));
    gridSel.addEventListener('change', () => { st.lastGrid = +gridSel.value; if (P.grid) setGrid(+gridSel.value); });
    function setGrid(g) {
      if (g && P.grid !== g && !isEmpty(P) && P.grid) toast(_t('De blokjes zijn nu {0}', g) + _t(' px. Wat je al getekend had, blijft zoals het is.'));
      P.grid = g; if (g) st.lastGrid = g;
      gridEl.style.backgroundSize = g ? `${g}px ${g}px` : '';
      gridBox.querySelector('input').checked = !!g; gridSel.disabled = !g && !sizes.length;
      gridSel.closest('.stu-gridset')?.classList.toggle('on', !!g);
      place(); drawOpts(); schedulePreview();
    }
    function drawTop() { undoBtn.disabled = !hist.length; redoBtn.disabled = !fut.length; animBtn.classList.toggle('on', !timeline.hidden); animBtn.setAttribute('aria-pressed', String(!timeline.hidden)); }
    // pb279: pixelraster en scherpe pixels in een ⚙-menu; de framebalk pas na Animeren (of als er al frames of bewegende lagen zijn)
    const gear = h('details', { class: 'stu-gear' }, h('summary', { class: 'icon-btn', title: _t('Instellingen van het tekenvlak'), 'aria-label': _t('Instellingen van het tekenvlak'), html: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' }),
      h('div', { class: 'stu-gear-box' }, sizes.length ? h('span', { class: 'stu-gridset' + (P.grid ? ' on' : '') }, gridBox, gridSel) : null, pxBox,
        h('small', { class: 'stu-hint', text: _t('Pixelraster: tekenen in blokjes. Scherpe pixels: niet vervagen bij inzoomen.') })));
    document.addEventListener('pointerdown', (e) => { if (gear.open && !gear.contains(e.target)) gear.open = false; }, true);
    const optSlot = h('span', { class: 'stu-optslot' });
    const animBtn = h('button', { class: 'ghost sm stu-animbtn', type: 'button', text: _t('Animeren'), title: _t('Frames maken: je tekening laten bewegen'), onclick: () => { timeline.hidden = !timeline.hidden; if (!timeline.hidden) drawFrames(); drawTop(); requestAnimationFrame(fit); } });
    const done = h('button', { class: 'glow sm', type: 'button', text: _t('Klaar') });
    const top = h('div', { class: 'stu-top' },
      h('div', { class: 'stu-title' }, h('b', { text: _t('Tekenstudio') }), h('small', { text: (o.title || '') + ' · ' + W + ' × ' + H })),
      h('div', { class: 'stu-top-mid' }, o.hostUndo ? null : undoBtn, o.hostUndo ? null : redoBtn, o.hostUndo ? null : h('span', { class: 'stu-sep' }),
        h('button', { class: 'icon-btn', type: 'button', html: IC.minus, title: _t('Uitzoomen (-)'), 'aria-label': _t('Uitzoomen'), onclick: () => zoomBy(1 / 1.25) }), zoomOut,
        h('button', { class: 'icon-btn', type: 'button', html: IC.plus, title: _t('Inzoomen (+)'), 'aria-label': _t('Inzoomen'), onclick: () => zoomBy(1.25) }),
        h('button', { class: 'icon-btn', type: 'button', html: IC.fit, title: _t('Passend (0)'), 'aria-label': _t('Passend maken'), onclick: fit }), h('span', { class: 'stu-sep' }),
        animBtn, gear, optSlot),
      hosted ? null : h('div', { class: 'stu-top-end' }, h('button', { class: 'ghost sm', type: 'button', text: _t('Annuleren'), onclick: () => close(false) }), done));

    // kleuren
    const colBox = h('div', { class: 'stu-sec' });
    // pb181: de kleurvakjes worden één keer gemaakt en daarna alleen bijgewerkt (een vakje vervangen sluit de kleurenkiezer, ook tijdens het slepen).
    // Dezelfde twee kleuren staan rechts bij Kleur én in de balk bovenaan (bij het tekengereedschap).
    const swIns = [];
    const swIn = (second, cls) => {
      const i = h('input', { type: 'color', class: 'stu-sw' + (second ? ' two' : '') + (cls ? ' ' + cls : ''), value: second ? st.c2 : st.c1, title: second ? _t('Tweede kleur (verloop)') : _t('Kleur'), 'aria-label': second ? _t('Tweede kleur') : _t('Kleur') });
      i.addEventListener('input', () => { if (second) st.c2 = i.value; else st.c1 = i.value; paintSel(i.value, second); syncCols(); });
      i.addEventListener('change', () => setColor(i.value, second));
      swIns.push([i, second]); return i;
    };
    function syncCols() { for (const [i, second] of swIns) { const v = second ? st.c2 : st.c1; if (document.activeElement !== i && i.value !== v) i.value = v; } }
    const topCols = h('span', { class: 'stu-o stu-topcols', role: 'group', 'aria-label': _t('Kleur') }, h('span', { text: _t('Kleur') }), swIn(false, 'sm'),
      h('button', { class: 'icon-btn sm', type: 'button', html: IC.swap, title: _t('Kleuren wisselen (X)'), 'aria-label': _t('Kleuren wisselen'), onclick: () => { [st.c1, st.c2] = [st.c2, st.c1]; drawColors(); } }), swIn(true, 'sm'));
    const palBox = h('div', { class: 'stu-pal' }), recBox = h('div', { class: 'stu-pal recent' });
    colBox.append(h('h4', { text: _t('Kleur') }),
      h('div', { class: 'stu-cols' }, swIn(false), h('button', { class: 'icon-btn sm', type: 'button', html: IC.swap, title: _t('Kleuren wisselen (X)'), 'aria-label': _t('Kleuren wisselen'), onclick: () => { [st.c1, st.c2] = [st.c2, st.c1]; drawColors(); } }), swIn(true)),
      palBox, recBox, h('small', { class: 'stu-hint', text: _t('Rechtsklik op een kleurtje zet hem als tweede kleur.') }));
    function drawColors() {
      const chip = (c) => h('button', { class: 'stu-chip', type: 'button', style: 'background:' + c, title: c, 'aria-label': _t('Kleur {0}', c), onclick: () => setColor(c), oncontextmenu: (e) => { e.preventDefault(); setColor(c, true); } });
      syncCols();
      if (!palBox.firstChild) palBox.replaceChildren(...PALETTE.map(chip));
      recBox.hidden = !recent.length;
      recBox.replaceChildren(...(recent.length ? [h('small', { text: _t('Laatst gebruikt') }), ...recent.map(chip)] : []));
    }

    // sjablonen
    const tplList = o.kind === 'border' ? TPL_BD : o.kind === 'icon' ? TPL_ICON : TPL_BG;
    const tplBox = h('details', { class: 'stu-sec stu-tpl' }, h('summary', {}, h('h4', { text: _t('Sjablonen') })),
      h('p', { class: 'stu-hint', text: _t('Een begin om zelf verder te tekenen. Ze gebruiken je twee kleuren (hierboven) en komen op een nieuwe laag.') }),
      h('div', { class: 'stu-tpls' }, ...tplList.map(t => h('button', { class: 'shop-chip', type: 'button', text: t[1] + (t[3] ? ' ✦' : ''), title: t[3] ? _t('Beweegt: {0}', (ANIM_T[t[3]] || t[3])) : t[1], onclick: () => useTemplate(t) }))));
    if (isEmpty(P)) tplBox.open = true;

    // lagen
    const layBox = h('div', { class: 'stu-sec' });
    const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
    fileIn.addEventListener('change', () => { const f = fileIn.files?.[0]; fileIn.value = ''; if (f) importImage(f); });
    function thumb(fi, lid) {
      const c = mkCanvas(40, Math.max(8, Math.round(40 * H / W))), x = c.getContext('2d');
      x.imageSmoothingEnabled = !P.px && !P.grid;
      if (lid) { const s = P.frames[fi].cells.get(lid); if (s) x.drawImage(s, 0, 0, c.width, c.height); }
      else { tx.clearRect(0, 0, W, H); composite(P, fi, tmp); x.drawImage(tmp, 0, 0, c.width, c.height); }
      return c;
    }
    // pb304: een laag verslepen in de lijst (muis: de hele rij, telefoon: aan het greepje)
    function layDrag(e, l) {
      layDrag.done = false;
      const grip = e.target.closest('.stu-lay-g');
      if (e.button || P.layers.length < 2 || (!grip && (e.pointerType !== 'mouse' || e.target.closest('button')))) return;
      const y0 = e.clientY, box = e.currentTarget.parentElement, rows = [...box.children], row = e.currentTarget, list = [...P.layers].reverse(); let to = -1, on = false;
      const mv = (ev) => {
        if (!on && Math.abs(ev.clientY - y0) < 5) return;
        on = true; ev.preventDefault(); row.classList.add('drag');
        to = rows.findIndex(q => { const b = q.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; }); if (to < 0) to = rows.length;
        rows.forEach((q, i) => { q.classList.toggle('over', i === to); q.classList.toggle('over-b', to === rows.length && i === to - 1); });
      };
      const end = (ev) => {
        document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', end);
        rows.forEach(q => q.classList.remove('drag', 'over', 'over-b'));
        if (!on) return;
        layDrag.done = true; setTimeout(() => { layDrag.done = false; }, 0);
        if (ev.type !== 'pointerup') return;
        const from = list.indexOf(l), n = list.filter(q => q !== l); n.splice(to > from ? to - 1 : to, 0, l);
        layStep(n.reverse(), l.id, _t('Volgorde van lagen'));
      };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    }
    function drawLayers() {
      const l0 = layer();
      const rows = [...P.layers].reverse().map(l => h('div', { class: 'stu-lay' + (l.id === l0.id || more2.has(l.id) && st.osel ? ' on' : '') + (l.visible ? '' : ' off'), role: 'button', tabindex: '0', 'aria-pressed': String(l.id === l0.id),
        onclick: (e) => { if (layDrag.done) { layDrag.done = false; return; } if ((e.shiftKey || e.ctrlKey || e.metaKey) && l.obj) { objToggle(l); return; } more2.clear(); st.li = l.id; st.osel = !!l.obj; if (l.obj && st.tool !== 'obj') setTool('obj'); drawLayers(); drawObj(); }, onpointerdown: (e) => layDrag(e, l), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); st.li = l.id; st.osel = !!l.obj; drawLayers(); drawObj(); } } },
        h('button', { class: 'icon-btn sm', type: 'button', html: l.visible ? IC.eye : IC.eyeOff, title: l.visible ? _t('Verbergen') : _t('Tonen'), 'aria-label': (l.visible ? _t('Verberg ') : _t('Toon ')) + l.name,
          onclick: (e) => { e.stopPropagation(); l.visible = !l.visible; push({ bytes: 0, undo: () => { l.visible = !l.visible; }, redo: () => { l.visible = !l.visible; } }, l.visible ? _t('Laag getoond') : _t('Laag verborgen')); } }),
        h('button', { class: 'icon-btn sm stu-lay-v' + (l.locked ? ' aan' : ''), type: 'button', html: l.locked ? IC.lock : IC.unlock, title: l.locked ? _t('Losmaken') : _t('Vastzetten'), 'aria-label': (l.locked ? _t('Maak los: ') : _t('Zet vast: ')) + l.name, 'aria-pressed': String(!!l.locked),
          onclick: (e) => { e.stopPropagation(); layLock([l], !l.locked); } }),
        thumb(st.fi, l.id),
        h('span', { class: 'stu-lay-n', text: l.name, title: _t('Dubbelklik om te hernoemen'), ondblclick: async (e) => { e.stopPropagation(); const n = await vulIn(_t('Naam van de laag'), l.name); if (n && n.trim()) { l.name = n.trim().slice(0, 30); l.auto = false; drawLayers(); } } }),
        l.obj ? h('span', { class: 'stu-lay-t', text: OBJ_T[l.obj.t] }) : null,
        l.anim && l.anim !== 'geen' ? h('span', { class: 'stu-lay-a', title: _t('Beweegt: {0}', (ANIM_T[l.anim] || l.anim)), html: IC.anim }) : null,
        P.layers.length > 1 ? h('i', { class: 'stu-lay-g', html: IC.grip, title: _t('Slepen om de volgorde te veranderen'), 'aria-hidden': 'true' }) : null));
      const setAnim = (a) => { const prev = [l0.anim, l0.as]; l0.anim = a; push({ bytes: 0, undo: () => { [l0.anim, l0.as] = prev; }, redo: () => { l0.anim = a; } }, _t('Animatie: {0}', (ANIM_T[a] || a))); };
      layBox.replaceChildren(h('h4', { text: _t('Lagen') }), ...(P.layers.length > 1 ? [h('small', { class: 'stu-hint', text: _t('Bovenaan ligt vooraan. Sleep een laag om de volgorde te veranderen.') })] : []), h('div', { class: 'stu-lays stu-layl' }, ...rows),
        range(_t('Dekking van de laag'), 0, 100, 5, Math.round(l0.opacity * 100), v => { l0.opacity = v / 100; paint(); schedulePreview(); }, v => v + '%'),
        h('div', { class: 'stu-acts' },
          ib('plus', _t('Nieuwe laag'), () => addLayer()), ib('copy', _t('Laag dupliceren'), dupLayer),
          ib('up', _t('Laag omhoog'), () => moveLayer(1)), ib('down', _t('Laag omlaag'), () => moveLayer(-1)),
          ib('merge', _t('Samenvoegen met de laag eronder'), mergeDown), ib('flipH', _t('Laag spiegelen links-rechts'), () => flip('h')),
          ib('flipV', _t('Laag spiegelen boven-onder'), () => flip('v')), ib('clear', _t('Laag leegmaken (dit frame)'), () => pixelOp(st.fi, st.li, x => x.clearRect(0, 0, W, H), _t('Laag leeggemaakt'))),
          ib('trash', _t('Laag verwijderen'), delLayer)),
        // pb126: animatie van deze laag (alleen deze laag beweegt)
        h('div', { class: 'stu-layanim' }, h('small', { text: _t('Animatie van deze laag') }),
          h('div', { class: 'stu-anims' }, ...ANIM.map(a => h('button', { class: 'shop-chip' + ((l0.anim || 'geen') === a ? ' on' : ''), type: 'button', text: ANIM_T[a] || a, 'aria-pressed': String((l0.anim || 'geen') === a),
            onclick: () => setAnim(a) }))),
          l0.anim && l0.anim !== 'geen' ? range(_t('Duur'), 1, 10, .5, l0.as || 3, v => { l0.as = v; schedulePreview(); }, v => String(v).replace('.', ',') + ' s') : null),
        h('button', { class: 'ghost sm stu-up', type: 'button', html: _t('{0}<span>Eigen afbeelding als laag</span>', IC.img), onclick: () => fileIn.click() }), fileIn);
    }

    // pb152: onderdelen toevoegen, en het gekozen onderdeel aanpassen
    const addBox = h('div', { class: 'stu-sec stu-add' });
    function drawAdd() {
      const quick = ['rect', 'oval', 'ster', 'hart', 'driehoek', 'wolk', 'bliksem', 'diamant'];
      addBox.replaceChildren(h('h4', { text: _t('Toevoegen') }),
        h('div', { class: 'stu-addrow' },
          h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Tekst</span>', IC.text), onclick: () => objAdd('tekst', { f1: st.c1 }) }),
          h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Foto</span>', IC.img), onclick: () => photoIn.click() }),
          h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Tekening</span>', IC.brush), title: _t('Een nieuwe laag om op te tekenen'), onclick: () => { addLayer(_t('Tekening'), null, true); st.osel = false; setTool('pen'); drawObj(); } })),
        h('small', { class: 'stu-hint', text: _t('Indelingen (vakken die je daarna vult)') }),
        h('div', { class: 'stu-anims stu-lays' }, ...(W / H >= 2 ? LAYOUTS_WIDE : LAYOUTS_TALL).map(([t, list]) => h('button', { class: 'shop-chip', type: 'button', text: t, onclick: () => objAddMany(list) }))),
        h('small', { class: 'stu-hint', text: _t('Scènes') }),
        h('div', { class: 'stu-anims stu-scenes' }, ...SCENES.map(([t, list]) => h('button', { class: 'shop-chip', type: 'button', text: t, onclick: () => objAddMany(list) }))),
        h('small', { class: 'stu-hint', text: _t('Vormen') }),
        h('div', { class: 'stu-shapes' }, ...quick.map(id => { const sh = OBJ_SHAPES.find(x => x[0] === id); return h('button', { class: 'stu-shape', type: 'button', title: sh[1], 'aria-label': _t('Vorm toevoegen: {0}', sh[1]),
          html: `<svg viewBox="0 0 24 24"><path d="${sh[2]}" fill="currentColor"/></svg>`, onclick: () => objAdd('vorm', { vorm: id, f1: st.ownCol ? st.c1 : st.c2, ...(id === 'rect' || id === 'oval' ? {} : { w: Math.min(W, H) * .4, h: Math.min(W, H) * .4 }) }) }); })),
        h('small', { class: 'stu-hint', text: _t('Stickers') }),
        h('div', { class: 'stu-shapes' }, ...STICKERS.slice(0, 12).map(em => h('button', { class: 'stu-shape', type: 'button', title: _t('Sticker {0}', em), 'aria-label': _t('Sticker toevoegen: {0}', em), html: _t('<span>{0}</span>', em), onclick: () => objAdd('sticker', { emoji: em }) })),
          opt.emojiPick ? h('button', { class: 'stu-shape stu-more', type: 'button', title: _t('Alle emoji (met zoeken)'), 'aria-label': _t('Alle emoji'), html: _t('<span>…</span>'), onclick: (e) => opt.emojiPick(e.currentTarget, (em) => objAdd('sticker', { emoji: em })) }) : null),
        // pb279: je eigen stickers (bewaard op dit apparaat): een onderdeel dat je eerder bewaarde
        ...(() => { const mine = opt.myStickers?.() || []; return mine.length ? [h('small', { class: 'stu-hint', text: _t('Mijn stickers') }),
          h('div', { class: 'stu-shapes stu-mine' }, ...mine.map((s, i) => h('button', { class: 'stu-shape', type: 'button', title: _t('{0} (rechtsklik = weghalen)', s.n), 'aria-label': _t('Mijn sticker toevoegen: {0}', s.n),
            html: s.o.t === 'sticker' ? _t('<span>{0}</span>', s.o.emoji) : s.o.t === 'tekst' ? _t('<span style="font-size:11px">Aa</span>') : `<svg viewBox="0 0 24 24"><path d="${(OBJ_SHAPES.find(x => x[0] === s.o.vorm) || OBJ_SHAPES[0])[2]}" fill="${s.o.f1 || _t('currentColor')}"/></svg>`,
            onclick: () => objAdd(s.o.t, JSON.parse(JSON.stringify(s.o))), oncontextmenu: (e) => { e.preventDefault(); opt.delSticker?.(i); drawAdd(); } })))] : []; })(),
        photoIn);
    }
    // pb152b: hoe goed is tekst leesbaar op wat eronder ligt (de lagen eronder in dit frame + de kleuren onder het tekenvlak)
    function readability(l) {
      const ob = l.obj, i0 = P.layers.indexOf(l);
      const bw = Math.max(1, Math.min(256, Math.round(ob.w))), bh = Math.max(1, Math.min(256, Math.round(ob.h))), kx = bw / Math.max(1, ob.w), ky = bh / Math.max(1, ob.h);
      const c = mkCanvas(bw, bh), x = c.getContext('2d');
      x.setTransform(kx, 0, 0, ky, -ob.x * kx, -ob.y * ky);
      for (let i = 0; i < i0; i++) { const L = P.layers[i], cc = P.frames[st.fi]?.cells.get(L.id); if (L.visible && cc && L.obj?.t !== 'vak') { x.globalAlpha = L.opacity; x.drawImage(cc, 0, 0); } }
      let r = 0, g = 0, b = 0, a = 0; const d = x.getImageData(0, 0, bw, bh).data;
      for (let j = 0; j < d.length; j += 4) { const al = d[j + 3] / 255; r += d[j] * al; g += d[j + 1] * al; b += d[j + 2] * al; a += al; }
      const n = d.length / 4, cover = a / n, avg = a ? rgbHex(r / a, g / a, b / a) : '#000000';
      const under = (o.bg?.() || []).filter(v => /^#[0-9a-f]{6}$/i.test(v));
      const bgs = (under.length ? under : ['#1b1f3b']).map(u => cover ? mixHex(u.toLowerCase(), avg, cover) : u.toLowerCase());
      const cols = [ob.f1, ...(ob.f2 ? [ob.f2] : [])];
      const min = Math.min(...cols.flatMap(t => bgs.map(bg => contrast(t, bg))));
      return { min, bgs };
    }
    function makeReadable(l, r) {
      const score = (t) => Math.min(...r.bgs.map(bg => contrast(t, bg)));
      const best = score('#ffffff') >= score('#111111') ? '#ffffff' : '#111111';
      objEdit(l, 'leesbaar', oo => { oo.f1 = best; oo.f2 = ''; if (score(best) < 4.5) { oo.fx = 'omlijning'; oo.fxc = best === '#ffffff' ? '#000000' : '#ffffff'; } });
    }
    const objBox = h('div', { class: 'stu-sec stu-objp' });
    let lastObjHidden = true;
    let numsFn = null;
    const drawObjNums = () => numsFn?.();
    function drawObj() {
      drawOBox();
      const l = layer(), o = l.obj;
      objBox.hidden = !(o && st.osel);
      if (objBox.hidden !== lastObjHidden) { lastObjHidden = objBox.hidden; opt.onObjSel?.(!objBox.hidden); }   // pb279
      numsFn = null;
      if (objBox.hidden) { objBox.replaceChildren(); return; }
      if (manyOn()) {   // pb304
        const ls = picks(), kl = ls.some(q => q.obj.t === 'vorm' || q.obj.t === 'tekst'), c = h('input', { type: 'color', class: 'stu-sw sm', value: ls.find(q => q.obj.f1)?.obj.f1 || '#ffffff', 'aria-label': _t('Kleur van alle gekozen onderdelen') });
        c.addEventListener('input', () => paintSel(c.value, false));
        objBox.replaceChildren(h('div', { class: 'stu-objh' }, h('h4', { text: _t('{0} onderdelen gekozen', ls.length) }),
          h('div', { class: 'stu-acts' }, ib('copy', _t('Dupliceren (Ctrl+D)'), objDup), ib('up', _t('Naar voren'), () => objOrder(1)), ib('down', _t('Naar achteren'), () => objOrder(-1)), ib('lock', _t('Vastzetten'), () => { layLock(ls, true); objSelect(null); }), ib('trash', _t('Verwijderen (Delete)'), () => objDelete()))),
          kl ? h('div', { class: 'stu-orow' }, h('span', { text: _t('Kleur') }), c) : '', h('p', { class: 'stu-hint', text: _t('Sleep er één en ze gaan allemaal mee. Shift + klik: eentje erbij of eraf.') }));
        return;
      }
      if (l.locked) { objBox.replaceChildren(h('h4', { text: _t('Onderdeel: {0}', OBJ_T[o.t]) }), h('p', { class: 'stu-hint', text: _t('Dit onderdeel staat vast: je kunt het niet per ongeluk verslepen of aanpassen.') }), h('button', { class: 'ghost sm stu-up', type: 'button', html: _t('{0}<span>Losmaken</span>', IC.unlock), onclick: () => layLock([l], false) })); return; }
      const ed = (key, fn) => objEdit(l, key, fn);
      const col = (label, key, val, on) => { const i = h('input', { type: 'color', class: 'stu-sw sm', value: val || '#ffffff', 'aria-label': label, title: label }); i.addEventListener('input', () => ed(key, oo => on(oo, i.value))); return i; };
      const row = (label, ...kids) => h('div', { class: 'stu-orow' }, h('span', { text: label }), ...kids);
      const chips = (list, val, on, cls) => h('div', { class: 'stu-anims' + (cls ? ' ' + cls : '') }, ...list.map(([v, t]) => h('button', { class: 'shop-chip' + (val === v ? ' on' : ''), type: 'button', text: t, 'aria-pressed': String(val === v), onclick: () => { on(v); drawObj(); } })));
      const kids = [h('div', { class: 'stu-objh' }, h('h4', { text: _t('Onderdeel: {0}', OBJ_T[o.t]) }),
        h('div', { class: 'stu-acts' }, ib('copy', _t('Dupliceren'), dupLayer), ib('up', _t('Naar voren'), () => moveLayer(1)), ib('down', _t('Naar achteren'), () => moveLayer(-1)),
          ib('center', _t('In het midden zetten'), () => { ed('center', oo => { oo.x = (W - oo.w) / 2; oo.y = (H - oo.h) / 2; }); }),
          ib('flipH', _t('Spiegelen'), () => flip('h')), ib('trash', _t('Verwijderen (Delete)'), () => { delLayer(); st.osel = false; drawObj(); })))];
      if (o.t === 'vak') {   // pb152b: een vak vullen
        const lab = h('input', { class: 'inp sm', maxlength: 40, 'aria-label': _t('Wat hoort in dit vak'), placeholder: VAK_T[o.soort] || VAK_T.beeld, value: o.txt || '' });
        lab.addEventListener('input', () => ed('txt', oo => { oo.txt = lab.value.slice(0, 40); }));
        lab.addEventListener('keydown', (e) => e.stopPropagation());
        const quick = ['rect', 'oval', 'ster', 'hart', 'wolk', 'bliksem', 'diamant', 'kroon'];
        kids.push(h('p', { class: 'stu-hint', text: _t('Dit vak zie je alleen hier. Vul het met één klik; een leeg vak komt niet in je ontwerp.') }),
          h('div', { class: 'stu-addrow' },
            h('button', { class: 'glow sm', type: 'button', html: _t('{0}<span>Tekst</span>', IC.text), onclick: () => fillVak(l, 'tekst', { f1: '#ffffff', txt: _t('Jouw tekst') }) }),
            h('button', { class: 'ghost sm', type: 'button', html: _t('{0}<span>Foto</span>', IC.img), onclick: () => { photoFor = l; photoIn.click(); } })),
          h('small', { class: 'stu-hint', text: _t('Sticker') }),
          h('div', { class: 'stu-shapes' }, ...STICKERS.slice(0, 12).map(em => h('button', { class: 'stu-shape', type: 'button', 'aria-label': _t('Vak vullen met {0}', em), html: _t('<span>{0}</span>', em), onclick: () => fillVak(l, 'sticker', { emoji: em }) }))),
          h('small', { class: 'stu-hint', text: _t('Vorm') }),
          h('div', { class: 'stu-shapes' }, ...quick.map(id => { const sh = OBJ_SHAPES.find(x => x[0] === id); return h('button', { class: 'stu-shape', type: 'button', 'aria-label': _t('Vak vullen met {0}', sh[1]),
            html: `<svg viewBox="0 0 24 24"><path d="${sh[2]}" fill="currentColor"/></svg>`, onclick: () => fillVak(l, 'vorm', { vorm: id, f1: (opt.palette?.() || [])[1] || st.c2 }) }); })),
          row(_t('Soort'), chips([['tekst', _t('Tekst')], ['beeld', _t('Beeld')]], o.soort, v => ed('soort', oo => { oo.soort = v; }), 'seg')),
          h('label', { class: 'stu-orow' }, h('span', { text: _t('Uitleg') }), lab));
        objBox.replaceChildren(...kids);
        return;
      }
      if (o.t === 'tekst') {
        const ta = h('textarea', { class: 'stu-txt-in', rows: 2, 'aria-label': _t('Tekst') }); ta.value = o.txt;
        ta.addEventListener('input', () => ed('txt', oo => { oo.txt = ta.value.slice(0, 120); }));
        ta.addEventListener('keydown', (e) => e.stopPropagation());
        kids.push(ta, select(_t('Lettertype'), FONTS.map(([n, f]) => [f, n]), o.font, v => withFont(v, () => ed('font', oo => { oo.font = v; }))),
          h('div', { class: 'stu-orow' }, toggle('Vet', o.bold, v => ed('bold', oo => { oo.bold = v; })), toggle('Schuin', o.ital, v => ed('ital', oo => { oo.ital = v; })),
            chips([['left', _t('Links')], ['center', _t('Midden')], ['right', _t('Rechts')]], o.al, v => ed('al', oo => { oo.al = v; }), 'seg')));
      }
      if (o.t === 'sticker') {
        const e = h('input', { class: 'inp sm stu-emoji', maxlength: 8, 'aria-label': _t('Emoji'), value: o.emoji });
        e.addEventListener('input', () => { const v = e.value.trim(); if (v) ed('emoji', oo => { oo.emoji = v; }); });
        e.addEventListener('keydown', (ev) => ev.stopPropagation());
        kids.push(row(_t('Emoji'), e), h('div', { class: 'stu-shapes' }, ...STICKERS.map(em => h('button', { class: 'stu-shape' + (o.emoji === em ? ' on' : ''), type: 'button', html: _t('<span>{0}</span>', em), 'aria-label': em, onclick: () => { ed('emoji', oo => { oo.emoji = em; }); drawObj(); } }))));
      }
      if (o.t === 'vorm') {
        kids.push(h('div', { class: 'stu-shapes' }, ...OBJ_SHAPES.map(([id, name, d]) => h('button', { class: 'stu-shape' + (o.vorm === id ? ' on' : ''), type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(o.vorm === id),
          html: `<svg viewBox="0 0 24 24"><path d="${d}" fill="currentColor"/></svg>`, onclick: () => { ed('vorm', oo => { oo.vorm = id; }); drawObj(); } }))));
      }
      if (o.t === 'vorm' && o.vorm === 'rect' || o.t === 'foto') kids.push(range(_t('Ronde hoeken'), 0, 100, 1, o.rad || 0, v => ed('rad', oo => { oo.rad = v; }), v => v + '%'));
      if (o.t === 'foto') kids.push(h('button', { class: 'ghost sm stu-up', type: 'button', html: _t('{0}<span>Andere foto</span>', IC.img), onclick: () => { photoFor = l; photoIn.click(); } }));
      if (o.t !== 'sticker' && o.t !== 'foto') {
        const c2 = col(_t('Tweede kleur'), 'f2', o.f2 || mixHex(o.f1, '#000000', .4), (oo, v) => { oo.f2 = v; });
        if (o.t === 'vorm') kids.push(h('div', { class: 'stu-orow' }, toggle('Gevuld', !o.leeg, v => { ed('leeg', oo => { if (v) { delete oo.leeg; oo.f1 = oo.sc; } else { oo.leeg = true; oo.sc = oo.f1; if (!oo.sw) oo.sw = Math.max(2, Math.round(Math.min(oo.w, oo.h) * .06)); } }); drawObj(); })));
        if (!o.leeg) kids.push(row(_t('Kleur'), col(_t('Kleur'), 'f1', o.f1, (oo, v) => { oo.f1 = v; }), toggle('Verloop', !!o.f2, v => { ed('f2on', oo => { oo.f2 = v ? c2.value : ''; }); drawObj(); }), o.f2 ? c2 : null));
        // pb152b: kleuren die passen: die van je ontwerp en harmonieën van deze kleur
        const sug = [...new Set([...(opt.palette?.() || []), ...harmony(o.f1)].map(c => String(c).toLowerCase()).filter(c => /^#[0-9a-f]{6}$/.test(c) && c !== o.f1))].slice(0, 9);
        kids.push(h('div', { class: 'stu-sug', role: 'group', 'aria-label': _t('Kleuren die passen') }, h('small', { text: _t('Past erbij') }),
          ...sug.map(c => h('button', { class: 'stu-sugc', type: 'button', style: 'background:' + c, title: c, 'aria-label': _t('Kleur {0}', c), onclick: () => { objPaint(l, c, false); drawObj(); } }))));
        if (o.t === 'tekst') {   // pb152b: leesbaarheid bewaken
          const r = readability(l);
          if (r && r.min < 3) kids.push(h('div', { class: 'stu-warn' }, h('span', { text: _t('Deze tekst is slecht leesbaar op wat eronder ligt (contrast {0}).', r.min.toFixed(1).replace('.', ',')) }),
            h('button', { class: 'ghost sm', type: 'button', text: _t('Maak leesbaar'), onclick: () => { makeReadable(l, r); drawObj(); } })));
        }
        if (o.f2) kids.push(range(_t('Richting'), 0, 360, 5, o.fa ?? 135, v => ed('fa', oo => { oo.fa = v; }), v => v + '°'));
      }
      if (o.t === 'vorm' || o.t === 'foto') kids.push(row(_t('Rand'), col(_t('Randkleur'), 'sc', o.sc, (oo, v) => { oo.sc = v; }), range('', o.leeg ? 1 : 0, Math.max(8, Math.round(Math.min(W, H) / 12), Math.ceil(o.sw || 0)), 1, Math.round(o.sw || 0), v => ed('sw', oo => { oo.sw = v; }), v => v + ' px')));
      kids.push(h('small', { class: 'stu-hint', text: _t('Effect') }), h('div', { class: 'stu-orow' }, chips(OBJ_FX, o.fx, v => ed('fx', oo => { oo.fx = v; })), o.fx !== 'geen' ? col(_t('Kleur van het effect'), 'fxc', o.fxc, (oo, v) => { oo.fxc = v; }) : null));
      const rot = range(_t('Draaien'), 0, 359, 1, Math.round(o.r || 0), v => ed('r', oo => { oo.r = v; }), v => v + '°');
      kids.push(rot);
      numsFn = () => { const i = rot.querySelector('input'); if (i && +i.value !== Math.round(l.obj.r || 0)) { i.value = Math.round(l.obj.r || 0); i.dispatchEvent(new Event('sync')); rot.querySelector('output').textContent = i.value + '°'; i.style.setProperty('--p', (i.value / 359 * 100) + '%'); } };
      // beweging van dit onderdeel (de animatie van de laag)
      const setAnim = (a) => { const prev = [l.anim, l.as]; l.anim = a; push({ bytes: 0, undo: () => { [l.anim, l.as] = prev; }, redo: () => { l.anim = a; } }, _t('Animatie: {0}', (ANIM_T[a] || a))); drawObj(); };
      kids.push(h('small', { class: 'stu-hint', text: _t('Beweging') }), chips(ANIM.map(a => [a, ANIM_T[a] || a]), l.anim || 'geen', setAnim),
        l.anim && l.anim !== 'geen' ? range(_t('Duur'), 1, 10, .5, l.as || 3, v => { l.as = v; schedulePreview(); }, v => String(v).replace('.', ',') + ' s') : null,
        range(_t('Dekking'), 0, 100, 5, Math.round(l.opacity * 100), v => { l.opacity = v / 100; paint(); schedulePreview(); }, v => v + '%'),
        opt.saveSticker && o.t !== 'foto' && o.t !== 'vak' ? h('button', { class: 'linkish stu-conv', type: 'button', text: _t('Bewaren als mijn sticker'), title: _t('Dan staat dit onderdeel bij Toevoegen > Mijn stickers, ook in je volgende ontwerpen'),
          onclick: () => { const { x, y, ...rest } = o; opt.saveSticker(JSON.parse(JSON.stringify(rest)), objName(o)); drawAdd(); } }) : null,
        h('button', { class: 'linkish stu-conv', type: 'button', text: _t('Omzetten naar tekening'), title: _t('Daarna kun je erop tekenen en gummen, maar niet meer van kleur of tekst veranderen'), onclick: objToDrawing }));
      objBox.replaceChildren(...kids.filter(Boolean));
    }

    // animatie: frames onderaan, standaardanimaties rechts
    const playBtn = h('button', { class: 'icon-btn', type: 'button', html: IC.play, title: _t('Afspelen'), 'aria-label': _t('Afspelen'), onclick: () => togglePlay() });
    const frameList = h('div', { class: 'stu-frames', role: 'listbox', 'aria-label': _t('Frames') });
    function drawFrames() {
      frameList.replaceChildren(...P.frames.map((_, i) => h('button', { class: 'stu-fr' + (i === st.fi ? ' on' : ''), type: 'button', role: 'option', 'aria-selected': String(i === st.fi), title: _t('Frame {0}', (i + 1)),
        onclick: () => { if (st.playing) togglePlay(false); st.fi = i; paint(); drawFrames(); drawLayers(); } }, thumb(i), h('small', { text: String(i + 1) }))));
      frameList.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    const genSel = h('select', { class: 'inp sm', 'aria-label': _t('Frames maken') }, h('option', { value: '', text: _t('Frames maken…') }), ...GENS.map(([v, t]) => h('option', { value: v, text: t })));
    genSel.addEventListener('change', () => { const v = genSel.value; genSel.value = ''; if (v) generate(v); });
    const fpsBox = range(_t('Snelheid'), 1, 24, 1, P.fps, v => { P.fps = v; if (st.playing) togglePlay(true); schedulePreview(); }, v => v + ' fps');
    const timeline = h('div', { class: 'stu-time' },
      h('div', { class: 'stu-time-acts' }, playBtn,
        ib('plus', _t('Nieuw leeg frame'), () => addFrame(false)), ib('copy', _t('Frame dupliceren'), () => addFrame(true)),
        ib('left', _t('Frame naar links'), () => moveFrame(-1)), ib('right', _t('Frame naar rechts'), () => moveFrame(1)), ib('trash', _t('Frame verwijderen'), delFrame),
        toggle('Uienschil', st.onion, v => { st.onion = v; paint(); }), genSel, fpsBox),
      frameList);
    timeline.hidden = !o.forceTime && P.frames.length <= 1 && !P.layers.some(l => l.anim && l.anim !== 'geen');

    // voorbeeld + standaardanimaties
    const pvBox = h('div', { class: 'stu-pv-art' });
    const animBox = h('div', { class: 'stu-sec' });
    animBox.hidden = !!o.noAnim;   // pb153b: tekenvlak van een onderdeel: geen animatie van alles
    function drawAnim() {
      animBox.replaceChildren(h('h4', { text: _t('Animatie van alles') }),
        h('p', { class: 'stu-hint', text: _t('Beweegt je hele tekening. Wil je dat maar één stuk beweegt? Selecteer het en kies "Animatie geven", of geef een laag een animatie bij Lagen.') }),
        h('div', { class: 'stu-anims' }, ...ANIM.map(a => h('button', { class: 'shop-chip' + (P.a === a ? ' on' : ''), type: 'button', text: ANIM_T[a] || a,
          onclick: () => { P.a = a; drawAnim(); schedulePreview(); } }))),
        ...(P.a !== 'geen' ? [range(_t('Duur'), 1, 20, .5, P.s, v => { P.s = v; schedulePreview(); }, v => String(v).replace('.', ',') + ' s')] : []),
        // pb284: profielachtergrond: vast als behang, of in stroken die meeschuiven met de onderdelen van iemands profiel
        ...(o.flow ? [h('h4', { text: _t('Plek van je tekening') }),
          h('div', { class: 'stu-anims', role: 'group', 'aria-label': _t('Plek van je tekening') }, ...[['', _t('Vast (behang)')], ['mee', _t('Schuift mee')]].map(([v, t]) =>
            h('button', { class: 'shop-chip' + ((P.m || '') === v ? ' on' : ''), type: 'button', text: t, 'aria-pressed': String((P.m || '') === v), onclick: () => { P.m = v || undefined; drawAnim(); schedulePreview(); o.onFlow?.(); } }))),
          h('p', { class: 'stu-hint', text: P.m === 'mee'
            ? _t('Je tekening wordt in stroken geknipt, één per onderdeel (naam, status, apparaat, bio, muziek, badges, links, knoppen). Elke strook schuift mee met zijn onderdeel. Heeft iemand een onderdeel niet (bijvoorbeeld geen links), dan valt die strook weg.')
            : _t('Je tekening ligt vast op de kaart, zoals behang. Staat er bij iemand meer of minder op het profiel, dan schuiven de onderdelen eroverheen. Fijn voor patronen en sfeer.') }),
          // pb285: is een onderdeel bij iemand hoger of lager (2 rijen badges, lange bio)?
          ...(P.m === 'mee' ? [h('h4', { text: _t('Is een onderdeel hoger of lager?') }),
            h('div', { class: 'stu-anims', role: 'group', 'aria-label': _t('Is een onderdeel hoger of lager?') }, ...[['rek', _t('Meerekken')], ['gat', _t('Gaten laten')], ['rand', _t('Rand doortrekken')]].map(([v, t]) =>
              h('button', { class: 'shop-chip' + ((P.r || 'gat') === v ? ' on' : ''), type: 'button', text: t, 'aria-pressed': String((P.r || 'gat') === v), onclick: () => { P.r = v; drawAnim(); schedulePreview(); o.onFlow?.(); } }))),
            h('p', { class: 'stu-hint', text: { rek: _t('De strook rekt of krimpt tot hij past. Je tekening blijft één geheel, maar kan daar iets uitrekken (een cirkel wordt dan een beetje ovaal).'),
              gat: _t('De strook blijft op ware grootte bij zijn onderdeel. Is het onderdeel hoger, dan komt er een gat in je tekening.'),
              rand: _t('De strook blijft op ware grootte; de onderste lijn ervan wordt doorgetrokken tot de volgende strook. Lijnen lopen door zonder te vervormen.') }[P.r || 'gat'] }),
            h('p', { class: 'stu-hint', text: _t('Hoe het er bij verschillende profielen uitziet, zie je bij Preview: daar kun je het voorbeeldprofiel omzetten (2 rijen badges, geen links, enzovoort).') })] : [])] : []));
    }
    let pvT = 0, pvUrl = '';
    function schedulePreview() { clearTimeout(pvT); pvT = setTimeout(makePreview, 350); }
    async function makePreview() {
      if (!o.preview) return;
      try {
        const blob = await toBlob(strip(P));
        const url = URL.createObjectURL(blob);
        const old = pvUrl; pvUrl = url;
        const pv = o.preview(artOf(url));
        if (pvBox.firstChild !== pv || pvBox.childNodes.length !== 1) pvBox.replaceChildren(pv);   // pb156: dezelfde weergave blijft staan (een iframe laadt anders opnieuw)
        if (old) setTimeout(() => URL.revokeObjectURL(old), 3000);
      } catch { /* het voorbeeld is niet belangrijk genoeg voor een melding */ }
    }
    const artOf = (u) => { const pl = plan(P); return { u, f: pl.N, fps: pl.fps, a: P.a, s: P.s }; };

    const extraSlot = h('div', { class: 'stu-extra' }, o.extra || null);
    const pvSec = h('div', { class: 'stu-sec stu-pv' }, h('h4', { text: _t('Voorbeeld') }), pvBox, h('small', { class: 'stu-hint', text: _t('Zo ziet iedereen het straks.') }));
    const side = h('div', { class: 'stu-side' },
      pvSec, colBox, addBox, objBox, extraSlot, tplBox, layBox, animBox);   // pb167: Kleur bovenaan (stond onder de lange lijst met opmaak, daardoor leek kleur kiezen niet te kunnen)
    const root = h('div', { class: 'stu' + (hosted ? ' stu-in' : ''), role: hosted ? 'region' : 'dialog', 'aria-modal': hosted ? null : 'true', 'aria-label': _t('Tekenstudio: {0}', (o.title || '')) },
      top, h('div', { class: 'stu-body' }, tools, h('div', { class: 'stu-center' }, opts, wrap), side), timeline);

    /* --- toetsenbord --- */
    const keyMap = Object.fromEntries(TOOLS.map(([id, , k]) => [k.toLowerCase(), id]));
    function key(e) {
      if (textBox) return;
      const typing = e.target.closest?.('input:not([type=range]):not([type=checkbox]):not([type=color]), textarea, select');
      if (e.key === 'Escape') {
        e.preventDefault();
        if (drag) { strokeOn = false; strokeAt = ''; sx.clearRect(0, 0, W, H); drag = null; paint(); }
        else if (sel) setSel(null);
        else if (st.osel && layer().obj) objSelect(null);
        else if (hosted) o.onEscape?.();
        else close(false);
        return;
      }
      if (typing) return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if ((mod && k === 'z' || mod && k === 'y') && o.hostUndo) return;   // pb279: dat doet de Sparks-editor (één geschiedenis)
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); redo(); return; }
      if (mod && k === 'a' && st.tool === 'obj') { e.preventDefault(); objAll(); return; }
      if (mod && k === 'a') { e.preventDefault(); const m = mkCanvas(W, H); m.getContext('2d').fillRect(0, 0, W, H); setSel(m); return; }
      if (mod && k === 'd') { e.preventDefault(); if (objFirst()) objDup(); else setSel(null); return; }
      if (mod && k === 'c') { if (sel || st.tool === 'obj') { e.preventDefault(); selCopy(false); } return; }
      if (mod && k === 'x') { if (sel || st.tool === 'obj') { e.preventDefault(); selCopy(true); } return; }
      if (mod && k === 'v') { e.preventDefault(); selPaste(); return; }
      if (mod) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); selDelete(); return; }
      if (st.osel && layer().obj && !sel) {   // pb152: het gekozen onderdeel
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); objDelete(); return; }
        const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (mv) { e.preventDefault(); const n = e.shiftKey ? 10 : 1, f = oo => { oo.x += mv[0] * n; oo.y += mv[1] * n; }; if (manyOn()) objsEdit(picks(), 'nudge', f, 'verplaatst'); else if (canEdit(layer())) objEdit(layer(), 'nudge', f); return; }
      }
      if (e.key === ' ') { spaceDown = true; wrap.classList.add('pan'); e.preventDefault(); return; }
      if (e.key === '[') { if (P.grid) st.bsize = Math.max(1, st.bsize - 1); else st.size = Math.max(1, st.size - 1); drawOpts(); return; }
      if (e.key === ']') { if (P.grid) st.bsize = Math.min(8, st.bsize + 1); else st.size = Math.min(200, st.size + 1); drawOpts(); return; }
      if (e.key === '+' || e.key === '=') { zoomBy(1.25); return; }
      if (e.key === '-') { zoomBy(1 / 1.25); return; }
      if (e.key === '0') { fit(); return; }
      if (k === 'x') { [st.c1, st.c2] = [st.c2, st.c1]; drawColors(); return; }
      const t = keyMap[k];
      if (t) setTool(t);
    }
    const keyUp = (e) => { if (e.key === ' ') { spaceDown = false; wrap.classList.remove('pan'); } };

    /* --- openen en sluiten --- */
    let closed = false;
    const prevFocus = document.activeElement;
    async function close(keep) {
      if (closed) return;
      if (!keep && !hosted && st.dirty && !await zeker(_t('Je wijzigingen in de tekenstudio weggooien?'), _t('Weggooien'))) return;
      if (keep) {
        done.disabled = true; done.textContent = _t('Even…');
        let art = null;
        try { art = isEmpty(P) ? null : artOf(URL.createObjectURL(await toBlob(strip(P)))); }
        catch (e) { toast(e.message || _t('Het plaatje maken lukte niet.')); done.disabled = false; done.textContent = _t('Klaar'); return; }
        o.onDone?.(art ? P : null, art);
      } else o.onCancel?.();
      destroy();
    }
    function destroy() {
      if (closed) return;
      closed = true;
      clearInterval(playT); clearTimeout(pvT); clearTimeout(autoT); ro.disconnect();
      document.removeEventListener('keydown', key, true); document.removeEventListener('keyup', keyUp, true);
      root.remove(); if (!hosted) document.documentElement.classList.remove('stu-open');
      if (pvUrl) setTimeout(() => URL.revokeObjectURL(pvUrl), 3000);
      prevFocus?.focus?.();
    }
    done.onclick = () => close(true);
    document.addEventListener('keydown', key, true); document.addEventListener('keyup', keyUp, true);
    if (hosted) o.mount.append(root); else { document.body.append(root); document.documentElement.classList.add('stu-open'); }
    const ro = new ResizeObserver(() => { if (!st.manual) fit(); moreAll(); });   // passend houden tot je zelf zoomt of schuift
    ro.observe(wrap);
    setGrid(P.grid || 0);
    guideSym(); setTool(o.tool || 'pen'); drawAdd(); drawObj(); drawColors(); drawLayers(); drawAnim(); drawFrames(); drawTop(); render(); makePreview();
    requestAnimationFrame(fit);
    toolBtns.get(o.tool || 'pen').focus({ preventScroll: true });
    // pb151: voor een ander scherm dat de studio bevat (de Sparks-editor): verbergen en weer tonen (de tekening, lagen en ongedaan maken blijven),
    // de achtergrond onder het tekenvlak en het voorbeeld bijwerken, en het project zelf
    let hidden = false;
    function pause() {
      if (closed || hidden) return;
      hidden = true;
      if (st.playing) togglePlay(false);
      if (autoT) { clearTimeout(autoT); autoT = 0; o.onAutosave?.(P); }   // een concept dat nog bewaard moest worden, nu bewaren
      document.removeEventListener('keydown', key, true); document.removeEventListener('keyup', keyUp, true);
      root.hidden = true;
    }
    function resume() {
      if (closed || !hidden) return;
      hidden = false; root.hidden = false;
      document.addEventListener('keydown', key, true); document.addEventListener('keyup', keyUp, true);
      requestAnimationFrame(() => { if (!st.manual) fit(); });
      makePreview();
    }
    const setUnder = (css) => { under.setAttribute('style', css ? 'background:' + css : ''); };
    // pb279: een kleur in alle onderdelen vervangen (het ontwerp-palet); bij done één stap in de geschiedenis
    let rcBefore = null;
    function recolor(from, to, done) {
      const ls = P.layers.filter(l => l.obj), lo = (x) => String(x).toLowerCase();
      if (!ls.length) return;
      if (!rcBefore) rcBefore = ls.map(l => JSON.stringify(l.obj));
      let any = false;
      for (const l of ls) { for (const [k, v] of Object.entries(l.obj)) if (typeof v === 'string' && lo(v) === lo(from)) { l.obj[k] = to; any = true; } if (any) { renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); } }
      if (any) { paint(); schedulePreview(); }
      if (!done) return;
      const before = rcBefore, after = ls.map(l => JSON.stringify(l.obj)); rcBefore = null;
      if (before.join() === after.join()) return;
      const set = (arr) => { ls.forEach((l, i) => { l.obj = JSON.parse(arr[i]); renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); }); };
      push({ bytes: 0, undo: () => set(before), redo: () => set(after) }, _t('Kleur vervangen'));
      drawObj();
    }
    // pb152b: alle onderdelen anders opmaken (stijl-knoppen, Verras me): één stap ongedaan maken
    function restyle(fn) {
      const ls = P.layers.filter(l => l.obj && l.obj.t !== 'vak');
      if (!ls.length) return;
      const before = ls.map(l => JSON.stringify(l.obj));
      restyleProject(P, fn);
      const after = ls.map(l => JSON.stringify(l.obj));
      const set = (arr) => { ls.forEach((l, i) => { l.obj = JSON.parse(arr[i]); renderObj(l, W, H); P.frames.forEach(f => f.cells.set(l.id, l._c)); }); };
      push({ bytes: 0, undo: () => set(before), redo: () => set(after) }, _t('Stijl'));
      drawObj();
    }
    // v2.2.307: samen maken (js/samen.js zet wat een ander veranderde rechtstreeks in P): alles opnieuw tonen, zonder stap in de geschiedenis. leeg = de stappen kloppen niet meer
    function bij(leeg) {
      if (closed) return;
      if (leeg) { hist.length = fut.length = 0; histBytes = 0; }
      if (!P.layers.some(l => l.id === st.li)) { st.li = P.layers[P.layers.length - 1].id; st.osel = false; }
      for (const id of [...more2]) if (!P.layers.some(l => l.id === id)) more2.delete(id);
      st.fi = Math.min(st.fi, P.frames.length - 1);
      objSync(P); paint(); drawLayers(); drawFrames(); drawAnim(); drawTop(); schedulePreview();
      const a = document.activeElement; if (a && objBox.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) drawOBox(); else drawObj();
    }
    return { vuil: () => { const l = [...vuil]; vuil.clear(); return l; }, bij, bezig: () => strokeOn, close, destroy, pause, resume, setUnder, refresh: schedulePreview, dirty: () => st.dirty, P, side, extra: (el) => extraSlot.replaceChildren(el),
      restyle, addMany: (list) => objAddMany(list), vakken: () => countVak(P),
      // pb303: waar staat wat je net maakte (de huidige laag); null als die leeg is
      where: () => { const l = layer(), o = l.obj; if (o) return { id: l.id, x: o.x, y: o.y, w: o.w, h: o.h }; const c = P.frames[st.fi]?.cells.get(l.id), b = c && boxOf(c); return b ? { id: l.id, ...b } : null; },
      pick: (id) => { const l = P.layers.find(q => q.id === id); if (l?.obj) { setTool('obj'); objSelect(l); } },   // pb304: vanuit Opmaken
      at: (x, y) => objAt(x, y),
      stage, wrap, tool: () => st.tool, setTool: (t) => setTool(t), zoom: () => st.zoom,
      // pb279: voor de Sparks-editor: ongedaan maken van buitenaf, de vakken van het paneel, een kleur overal vervangen en een knop in de balk
      undo, redo, secs: { pv: pvSec, col: colBox, tpl: tplBox, anim: animBox, obj: objBox, add: addBox, lay: layBox }, recolor, addOpt: (el) => optSlot.append(el) };   // pb155: voor het echte onderdeel op het tekenvlak
  }

  // pb126: het plaatje (een blob:-adres) en de animatie-gegevens van een project, zoals Klaar ze geeft; null als het leeg is
  async function artFrom(P) {
    if (isEmpty(P)) return null;
    const pl = plan(P);
    return { u: URL.createObjectURL(await toBlob(strip(P))), f: pl.N, fps: pl.fps, a: P.a, s: P.s, ...(P.m === 'mee' ? { m: 'mee', r: P.r || 'gat' } : {}) };   // pb284: m = schuift mee met de onderdelen (profielthema)
  }

  // pb345: een project uit lagen van een of meer andere (even groot): lijst = [[laag, project waar hij uit komt]]. Alles wordt gekopieerd
  function mix(P, lijst) {
    const Q = { w: P.w, h: P.h, px: P.px, grid: P.grid || 0, fps: P.fps, a: P.a, s: P.s, m: P.m, r: P.r, layers: lijst.map(([l]) => ({ ...l, obj: l.obj ? { ...l.obj } : undefined, _c: undefined })),
      frames: P.frames.map((f, i) => ({ cells: new Map(lijst.filter(([l]) => !l.obj).map(([l, van]) => [l.id, van.frames[Math.min(i, van.frames.length - 1)].cells.get(l.id)]).filter((x) => x[1]).map(([k, c]) => [k, clone(c)])) })) };
    if (!Q.layers.length) Q.layers = [newLayer(_t('Laag 1'))];
    objSync(Q);
    return Q;
  }

  return { mkCanvas, newLayer, clone, renderObj, objSync, FIT,   // v2.2.307: voor js/samen.js
    open, fromImage, newProject, mix, isEmpty, strip, toBlob, avgColor, serialize, deserialize, gridSizes, artFrom, addObj, addPaint, FONTS,
    restyleProject, countVak, harmony, smartPalette, contrast, SCENES };
}
