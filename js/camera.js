import { _t, _ta } from './i18n.js?v=1.0.106';
/* =====================  Camera in gesprekken en spraakkanalen (v2.3.1)  =====================
   Je camera gaat over een eigen (tweede) videoverbinding, naast die van scherm delen: zo kun je tegelijk je camera aan hebben en je scherm delen.
   Net als bij scherm delen bestaat die verbinding vanaf het begin (leeg), en wordt de camera er later alleen ingezet (replaceTrack),
   dus zonder opnieuw te onderhandelen. Hier staat wat bellen (call.js) en spraakkanalen (voice.js) allebei gebruiken.
   v2.3.2: instellingen (welke camera, kwaliteit, spiegelen), groot maken, volledig scherm en een klein beeld in de hoek (wisselen + slepen). */

import { zp } from './zoom.js?v=1.2.21';

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
export const CAM_IC = {
  cam: svg('<path d="M15 10l5-3v10l-5-3"/><rect x="2" y="6" width="13" height="12" rx="2"/>'),
  camOff: svg('<path d="M15 10l5-3v10l-5-3"/><rect x="2" y="6" width="13" height="12" rx="2"/><path d="M3 3l18 18"/>')
};

export const canCam = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

/* ---------- v2.3.2: instellingen (alleen op dit toestel: elke camera heeft op elk toestel een eigen naam) ---------- */
const KEY = 'infinitum-cam';
export const CAM_Q = {
  low: _ta({ w: 640, h: 360, br: 500000, t: 'Laag', s: '360p, voor langzaam internet' }, 't', 's'),
  mid: _ta({ w: 1280, h: 720, br: 1500000, t: 'Normaal', s: '720p (aanbevolen)' }, 't', 's'),
  high: _ta({ w: 1920, h: 1080, br: 3000000, t: 'Hoog', s: '1080p, vraagt sneller internet' }, 't', 's')
};
export function camPrefs() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
  return { id: typeof p.id === 'string' ? p.id : '', q: CAM_Q[p.q] ? p.q : 'mid', mirror: p.mirror !== false };
}
// opslaan en laten weten (gesprekken en spraakkanalen passen een camera die aan staat meteen aan)
export function setCamPrefs(patch) {
  const p = { ...camPrefs(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
  try { window.dispatchEvent(new CustomEvent('inf-cam-prefs', { detail: patch })); } catch {}
  return p;
}
export async function listCams() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || _t('Camera {0}', (i + 1)) })); }
  catch { return []; }
}

// v2.4.0: de regels voor het pijltje naast de cameraknop (zie arrow-menu.js): welke camera, kwaliteit en spiegelen
export async function camMenuRows() {
  const pr = camPrefs(), cams = await listCams();
  const cur = pr.id && cams.some(c => c.id === pr.id) ? pr.id : '';
  return [
    { head: _t('Camera') },
    ...(cams.length ? cams.map((c, i) => ({ label: c.label, checked: cur ? c.id === cur : i === 0, run: () => { if (c.id !== camPrefs().id) setCamPrefs({ id: c.id }); } }))
      : [{ note: _t('Geen camera gevonden.') }]),
    { sep: true }, { head: _t('Kwaliteit') },
    ...Object.entries(CAM_Q).map(([k, q]) => ({ label: q.t, sub: q.s, checked: pr.q === k, run: () => { if (camPrefs().q !== k) setCamPrefs({ q: k }); } })),
    { sep: true },
    { label: _t('Jezelf gespiegeld zien'), checked: pr.mirror, run: () => setCamPrefs({ mirror: !camPrefs().mirror }) }
  ];
}

// de camera openen (de gekozen camera en kwaliteit; anders de voorkant op een telefoon); gooit een fout met een Nederlandse uitleg
export async function openCam() {
  const pr = camPrefs(), q = CAM_Q[pr.q];
  const want = (id) => ({ audio: false, video: { width: { ideal: q.w }, height: { ideal: q.h }, frameRate: { ideal: 30, max: 30 }, ...(id ? { deviceId: { exact: id } } : { facingMode: 'user' }) } });
  try {
    try { return await navigator.mediaDevices.getUserMedia(want(pr.id)); }
    catch (e) { if (pr.id && (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError')) return await navigator.mediaDevices.getUserMedia(want('')); throw e; }   // gekozen camera niet aangesloten: dan de standaardcamera
  } catch (e) {
    const n = e && e.name;
    throw new Error(n === 'NotAllowedError' || n === 'SecurityError' ? _t('Je hebt geen toestemming gegeven voor je camera. Sta de camera toe in je browser (bij het slotje naast het adres).')
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? _t('Er is geen camera gevonden.')
      : n === 'NotReadableError' ? _t('Je camera wordt al door een ander programma gebruikt.')
      : _t('De camera aanzetten is niet gelukt.'));
  }
}

// hoeveel beeld per verbinding: met meer mensen (spraakkanaal: je stuurt naar iedereen apart) wat minder per persoon
export async function tuneCam(sender, n = 1) {
  if (!sender) return;
  try {
    const p = sender.getParameters();
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    p.encodings[0].maxBitrate = Math.max(250000, Math.round(CAM_Q[camPrefs().q].br / Math.max(1, n)));   // v2.3.2: volgens de gekozen kwaliteit
    p.encodings[0].maxFramerate = 30;
    p.degradationPreference = 'balanced';
    await sender.setParameters(p);
  } catch {}
}

// het beeld van een camera: een <video> die blijft bestaan (zo wordt hij niet steeds even zwart bij opnieuw tekenen)
// self = je eigen beeld: dat wordt gespiegeld als je dat in de instellingen aan hebt (zie showCam)
export function camVideo(h, self = false) {
  const v = h('video', { class: 'cam-v', autoplay: true, playsinline: true, muted: true });
  v._self = self;
  return v;
}
// een camerabeeld op zijn plek zetten (en weer laten spelen: een video die verhuist kan stilvallen)
export function showCam(box, v) {
  if (!box || !v) return;
  if (v.parentNode !== box) box.prepend(v);
  v.classList.toggle('self', !!v._self && camPrefs().mirror);   // v2.3.2: spiegelen staat in de instellingen
  if (v.paused) v.play().catch(() => {});
}

/* ---------- v2.3.2: groot maken en beeld-in-beeld ---------- */
const svg2 = (p) => svg(p);
CAM_IC.expand = svg2('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>');
CAM_IC.swap = svg2('<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>');

// knopje rechtsboven op een camerabeeld: volledig scherm
export function camFsBtn(h, name, on) {
  return h('button', { class: 'cam-fs-b', type: 'button', html: CAM_IC.expand, title: _t('Camera van {0} op volledig scherm', name), 'aria-label': _t('Camera van {0} op volledig scherm', name),
    onclick: (e) => { e.stopPropagation(); on(); } });
}

// het kleine beeld in een hoek van volledig scherm. Klikken = wisselen (groot <-> klein), slepen = naar een andere hoek (wordt onthouden).
const CKEY = 'infinitum-cam-corner';
export function cornerBox(h, onSwap) {
  const el = h('div', { class: 'cam-pip', role: 'button', tabindex: 0, title: _t('Klik om te wisselen, sleep naar een andere hoek'), 'aria-label': _t('Beeld wisselen') });
  let k = 'br'; try { k = localStorage.getItem(CKEY) || 'br'; } catch {}
  el.dataset.corner = /^(tl|tr|bl|br)$/.test(k) ? k : 'br';
  el.append(h('i', { class: 'cam-pip-ic', html: CAM_IC.swap }));
  let st = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    st = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.moved && Math.hypot(dx, dy) < 6) return;
    st.moved = true; el.classList.add('drag');
    el.style.transform = `translate(${zp(dx)}px, ${zp(dy)}px)`;
  });
  const end = (e) => {
    if (!st || e.pointerId !== st.id) return;
    const s0 = st; st = null; el.classList.remove('drag');
    if (!s0.moved) { el.style.transform = ''; if (e.type === 'pointerup') onSwap(); return; }
    // de dichtstbijzijnde hoek van het scherm eromheen
    const r = el.getBoundingClientRect(), pr = (el.parentNode || el).getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const c = (cy < pr.top + pr.height / 2 ? 't' : 'b') + (cx < pr.left + pr.width / 2 ? 'l' : 'r');
    el.style.transform = ''; el.dataset.corner = c;
    try { localStorage.setItem(CKEY, c); } catch {}
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSwap(); } });
  return el;
}
// een video in het hoekje zetten (of het hoekje leeg/weg als er niets is)
export function fillCorner(box, host, v) {
  if (!v) { box.remove(); return; }
  if (v.parentNode !== box) box.prepend(v);
  for (const n of [...box.children]) if (n !== v && n.tagName === 'VIDEO') n.remove();
  if (box.parentNode !== host) host.append(box);
  if (v.paused) v.play().catch(() => {});
}

/* ---------- v2.3.2: het blok "Camera" bij Instellingen > Spraak & geluid ---------- */
export function buildCamSettings(h) {
  let cams = [], test = null, busy = false, err = '';
  const root = h('div', { class: 'fx cam-set' });
  const pv = h('video', { class: 'cam-v cam-prev', autoplay: true, playsinline: true, muted: true });
  pv._self = true;
  const lbl = (t) => h('p', { class: 'set-lbl', text: t });
  async function startTest() {
    if (busy) return;
    busy = true; err = ''; paint();
    try { const ms = await openCam(); if (!root.isConnected) { ms.getTracks().forEach(t => t.stop()); return; } stopTracks(); test = ms; pv.srcObject = ms; cams = await listCams(); }
    catch (e) { err = e.message; }
    busy = false; paint();
  }
  const stopTracks = () => { try { test?.getTracks().forEach(t => t.stop()); } catch {} test = null; pv.srcObject = null; };
  function stopTest() { stopTracks(); paint(); }
  function set(patch) { setCamPrefs(patch); if (test && (patch.id !== undefined || patch.q)) startTest(); else paint(); }
  const guard = setInterval(() => { if (!root.isConnected) { clearInterval(guard); stopTracks(); } }, 1500);   // paneel weg (andere pagina): camera loslaten
  function paint() {
    const pr = camPrefs();
    const sel = h('select', { class: 'inp fx-mic', 'aria-label': _t('Camera') }, h('option', { value: '', text: _t('Standaardcamera') }),
      cams.filter(c => c.id && c.id !== 'default').map(c => h('option', { value: c.id, text: c.label })));
    sel.value = pr.id && cams.some(c => c.id === pr.id) ? pr.id : '';
    sel.addEventListener('change', () => set({ id: sel.value }));
    const box = h('div', { class: 'cam-prev-box' + (test ? ' on' : '') }, test ? null : h('span', { class: 'cam-prev-off', html: CAM_IC.camOff }));
    if (test) showCam(box, pv);
    const btn = h('button', { class: 'ghost sm' + (test ? ' on' : ''), type: 'button', disabled: busy, onclick: () => (test ? stopTest() : startTest()) }, busy ? _t('Camera starten…') : test ? _t('Test stoppen') : _t('Camera testen'));
    const cb = h('input', { type: 'checkbox' }); cb.checked = pr.mirror;
    cb.addEventListener('change', () => set({ mirror: cb.checked }));
    // v2.4.1: links het voorbeeld, rechts de instellingen (op een smal scherm onder elkaar)
    root.replaceChildren(h('div', { class: 'cam-set-l' }, ...[
      box,
      h('div', { class: 'fx-test-row' }, btn),
      err ? h('p', { class: 'perm-note', text: err }) : null].filter(Boolean)), h('div', { class: 'cam-set-r' }, ...[
      lbl(_t('Welke camera')),
      sel,
      !cams.some(c => c.label && !/^Camera \d+$/.test(c.label)) ? h('p', { class: 'hint fx-hint', text: _t('Zie je de namen van je camera\'s niet? Druk eerst op "Camera testen" en geef toestemming.') }) : null,
      lbl(_t('Kwaliteit')),
      h('div', { class: 'opts fx-opts' }, Object.entries(CAM_Q).map(([k, q]) => h('button', { class: 'opt fx-opt' + (pr.q === k ? ' active' : ''), type: 'button', 'aria-pressed': pr.q === k ? 'true' : 'false', onclick: () => set({ q: k }) },
        h('span', { class: 'fx-opt-t' }, h('b', { text: q.t }), h('small', { text: q.s }))))),
      h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Jezelf gespiegeld zien') }), h('small', { text: _t('Zo zie je jezelf zoals in een spiegel. De anderen zien je altijd gewoon, niet gespiegeld.') })), cb, h('i')),
      h('p', { class: 'hint fx-hint', text: _t('Deze instellingen gelden op dit toestel. Staat je camera aan in een gesprek of spraakkanaal, dan past hij zich meteen aan.') })].filter(Boolean)));
  }
  listCams().then(l => { cams = l; paint(); });
  paint();
  return root;
}
