import { _t } from './i18n.js?v=1.0.121';
/* =====================  Microfoon & ruisonderdrukking (v0.28)  =====================
   Eén plek die de microfoon opent voor bellen (call.js) en spraakkanalen (voice.js), met instellingen zoals Discord/Krisp:

   - Ruisonderdrukking:  'off'     = niets (jouw ruwe microfoon)
                         'browser' = de ingebouwde ruisonderdrukking van je browser/besturingssysteem (native code, bijna geen belasting)
                         'ai'      = RNNoise (AI-model, als Krisp): haalt toetsenbord, ventilator, muisklikken en achtergrondstemmen weg
   - Gevoeligheid (noise gate): 'off' | 'auto' (zoekt zelf het achtergrondniveau) | 'manual' (jij stelt de drempel in)
   - Volume van je microfoon, lage tonen wegfilteren, echo-onderdrukking, automatische volumeregeling en welke microfoon.

   Alles gebeurt op je eigen toestel, vóórdat het geluid wordt verstuurd: de anderen horen direct het schone geluid, en niets gaat naar een server.
   De AI-stand draait als WebAssembly op de audiodraad van de browser (zie js/fx/). Dat is licht, maar niet gratis: reken op
   ruwweg 1-3% van één processorkern. v1.0.19: de instellingen staan in je account (PocketBase: settings/{uid}.voicefx) en gelden dus op al je apparaten.
   Alleen de keuze van de microfoon zelf (`device`) blijft per toestel, want een microfoon-id bestaat alleen op dat toestel. localStorage is een lokale kopie,
   zodat de microfoon meteen goed staat bij het openen, ook voordat het account geladen is.
   Zonder AI, gevoeligheid, volume of filter wordt de microfoon gewoon rechtstreeks gebruikt, precies zoals vóór v0.28. */

const KEY = 'infinitum-voicefx';
export const FX_DEFAULT = Object.freeze({
  mode: 'browser',   // 'off' | 'browser' | 'ai'
  gate: 'off',       // 'off' | 'auto' | 'manual'
  open: -50,         // drempel (dB) bij gate 'manual'
  hold: 250,         // ms na het laatste geluid voordat de poort sluit
  vol: 100,          // microfoonvolume in % (0-200)
  hp: false,         // lage tonen filteren (bonk, ventilator)
  echo: true,        // echo-onderdrukking van de browser
  agc: true,         // automatische volumeregeling van de browser
  device: '',        // gekozen microfoon ('' = standaard)
  compat: ''         // v1.3.4, per toestel: wat de browser bij deze microfoon NIET moet doen, bijv. 'agc,ch' (zie COMPAT en probeMics)
});
/* Sommige microfoons (vooral op Windows) geven met de ingebouwde verwerking van de browser alleen stilte, terwijl ze zonder die verwerking wel
   werken. "Zoek mijn microfoon" zoekt uit welk onderdeel het is en zet alleen dat uit, alleen op dit toestel. */
export const COMPAT = { ch: 'mono', agc: 'automatische volumeregeling', echo: 'echo-onderdrukking', ns: 'ruisonderdrukking van de browser', rate: 'vaste samplefrequentie' };
const compatSet = (c) => new Set(String(c.compat || '').split(',').filter(k => k in COMPAT));
const V = (() => { try { return new URL(import.meta.url).search || ''; } catch { return ''; } })();
const asset = (p) => new URL('./fx/' + p, import.meta.url).href.split('?')[0] + V;

const num = (v, lo, hi, d) => { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d; };
export function sanitizeFx(r) {
  r = r && typeof r === 'object' ? r : {};
  const D = FX_DEFAULT;
  return {
    mode: ['off', 'browser', 'ai'].includes(r.mode) ? r.mode : D.mode,
    gate: ['off', 'auto', 'manual'].includes(r.gate) ? r.gate : D.gate,
    open: num(r.open, -80, -10, D.open), hold: num(r.hold, 50, 1500, D.hold), vol: num(r.vol, 0, 200, D.vol),
    hp: typeof r.hp === 'boolean' ? r.hp : D.hp, echo: typeof r.echo === 'boolean' ? r.echo : D.echo, agc: typeof r.agc === 'boolean' ? r.agc : D.agc,
    device: typeof r.device === 'string' ? r.device.slice(0, 300) : '',
    compat: typeof r.compat === 'string' ? r.compat.split(',').filter(k => k in COMPAT).join(',') : ''
  };
}
let cache = null;
export function loadFx() {
  if (cache) return { ...cache };
  try { cache = sanitizeFx(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { cache = sanitizeFx({}); }
  return { ...cache };
}

/* ---------- account-opslag (v1.0.19) ----------
   syncFx(): de velden die naar je account gaan (alles behalve `device`). applyRemoteFx(): instellingen uit je account overnemen (andere
   apparaat, of eerste keer laden): lokale kopie + open microfoons bijwerken, zonder opnieuw naar het account te schrijven. */
export const syncFx = (r) => { const { device, compat, ...rest } = sanitizeFx(r); return rest; };   // device en compat blijven per toestel
export const fxIsDefault = (r) => JSON.stringify(syncFx(r)) === JSON.stringify(syncFx({}));
export function fxHasLocal() { try { return localStorage.getItem(KEY) !== null; } catch { return false; } }
export async function applyRemoteFx(remote) {
  const next = sanitizeFx({ ...remote, device: loadFx().device, compat: loadFx().compat });   // eigen microfoon (en wat die nodig heeft) blijft
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  await Promise.all([...live].map(s => s.update(next).catch(() => 'restart')));
}

/* ---------- wat kan dit toestel? ---------- */
export function fxSupport() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const worklet = !!(AC && window.AudioWorkletNode && AC.prototype && 'audioWorklet' in AC.prototype && window.WebAssembly && !ios);
  let reason = '';
  if (ios) reason = _t('Op iPhone en iPad staat de AI-stand uit: de geluidsverwerking kan stoppen zodra de app op de achtergrond komt. De ingebouwde ruisonderdrukking blijft werken.');
  else if (!worklet) reason = _t('Deze browser kan de AI-stand niet draaien (AudioWorklet of WebAssembly ontbreekt). De ingebouwde ruisonderdrukking blijft werken.');
  return { worklet, ai: worklet, ios, reason };
}
const needsPipeline = (c) => c.mode === 'ai' || c.gate !== 'off' || c.vol !== 100 || c.hp;

/* ---------- hulp bij een microfoon die niets doet (v1.3.4) ----------
   Op Windows komt "de microfoon werkt niet" bijna altijd door de privacy-instelling van Windows (desktop-apps mogen de microfoon niet gebruiken),
   door een ander programma dat de microfoon voor zich alleen houdt, of doordat Windows een verkeerde (of virtuele) microfoon als standaard heeft. */
const IS_WIN = (() => { try { return window.infinitumDesktop?.platform === 'win32' || /Windows/i.test(navigator.userAgent); } catch { return false; } })();
const PICK = 'Ga naar Instellingen → Spraak & geluid en druk bij Microfoon op "Zoek mijn microfoon": dan zie je welke microfoon echt geluid geeft.';
export const micHelp = (kind) => kind === 'busy'
  ? (IS_WIN ? _t('Windows of een ander programma houdt je microfoon bezet of blokkeert hem. Sluit programma\'s die de microfoon gebruiken, en kijk bij Windows-instellingen → Privacy en beveiliging → Microfoon of "Toegang tot microfoon" en "Desktop-apps toegang geven tot je microfoon" aan staan. {0}', _t(PICK))
    : _t('Een ander programma houdt je microfoon bezet, of je toestel blokkeert hem. Sluit programma\'s die de microfoon gebruiken en probeer het opnieuw. {0}', _t(PICK)))
  : (IS_WIN ? _t('Je microfoon geeft geen enkel geluid door. Kijk bij Windows-instellingen → Privacy en beveiliging → Microfoon of "Toegang tot microfoon" en "Desktop-apps toegang geven tot je microfoon" aan staan, en of de microfoon niet gedempt is. {0}', _t(PICK))
    : _t('Je microfoon geeft geen enkel geluid door. Kijk of hij niet gedempt is. {0}', _t(PICK)));
// microfoonnamen netjes: Chrome/Electron zet op Windows de USB-code van het apparaat erachter, bijv. "Headset (USB Audio) (046d:0a8f)"
export const micName = (l) => String(l || '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/gi, '').replace(/^(default|standaard|communications|communicatie)\s*-\s*/i, '').trim();
/* Komt er de eerste seconden helemaal niets uit de microfoon (alleen nullen, dus ook geen ruis), dan is hij geblokkeerd, gedempt of de verkeerde.
   Een gewone stille kamer geeft altijd een beetje ruis, dus dat telt niet als stil. -> Promise<boolean> */
function watchSilence(S) {
  return new Promise((done) => {
    const AC = window.AudioContext || window.webkitAudioContext, tr = S.raw.getAudioTracks()[0];
    if (!AC || !tr) return done(false);
    if (tr.readyState === 'ended') return done(true);
    let ac = null, iv = 0, heard = false, runMs = 0;
    const end = (v) => { clearInterval(iv); try { ac?.close(); } catch {} done(v); };
    try {
      ac = new AC();
      const src = ac.createMediaStreamSource(new MediaStream([tr])), an = ac.createAnalyser();
      an.fftSize = 2048; src.connect(an);
      const buf = new Float32Array(an.fftSize);
      ac.resume().catch(() => {});
      iv = setInterval(() => {
        if (S.stopped || tr.readyState === 'ended') return end(!S.stopped);
        if (ac.state !== 'running') return;   // (een audio-context die nog niet loopt geeft ook nullen: niet meetellen)
        an.getFloatTimeDomainData(buf);
        for (let i = 0; i < buf.length; i++) if (buf[i] !== 0) { heard = true; break; }
        if (heard) return end(false);
        if ((runMs += 250) >= 4000) end(true);
      }, 250);
    } catch { end(false); }
  });
}

/* ---------- microfoon openen ---------- */
async function getMic(c) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error(_t('Deze browser kan niet bellen (geen microfoon-ondersteuning).'));
  const audio = natOpts(c);
  if (!compatSet(c).has('ch')) audio.channelCount = { ideal: 1 };
  // v1.3.4: 'exact' (was 'ideal'): met 'ideal' kan de browser stilletjes een andere microfoon kiezen. Is de gekozen microfoon weg, dan
  // geeft dat een OverconstrainedError en pakken we hieronder gewoon de standaard.
  if (c.device) audio.deviceId = { exact: c.device };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio, video: false });
  } catch (e) {
    const n = e && e.name;
    if (n === 'OverconstrainedError' || n === 'ConstraintNotSatisfiedError') {
      const { deviceId, ...rest } = audio;   // gekozen microfoon is weg: de standaard, met dezelfde instellingen
      try { return await navigator.mediaDevices.getUserMedia({ audio: rest, video: false }); } catch (e2) { e = e2; }
    }
    const nm = e && e.name;
    throw new Error(nm === 'NotAllowedError' || nm === 'SecurityError' ? (IS_WIN && window.infinitumDesktop ? _t('Geen toegang tot je microfoon. {0}', micHelp('busy')) : _t('Geen toegang tot je microfoon. Sta de microfoon toe in je browser- of telefooninstellingen.'))
      : nm === 'NotFoundError' ? _t('Er is geen microfoon gevonden. Sluit er een aan, of kijk of Windows/je toestel hem ziet.')
      : nm === 'NotReadableError' || nm === 'AbortError' ? _t('De microfoon kon niet worden gestart. {0}', micHelp('busy'))
      : _t('De microfoon kon niet worden gestart ({0}). {1}', (nm || 'onbekende fout'), _t(PICK)));
  }
}
const track = (s) => s.getAudioTracks()[0];
function natOpts(c) { const f = compatSet(c); return { echoCancellation: c.echo && !f.has('echo'), noiseSuppression: c.mode === 'browser' && !f.has('ns'), autoGainControl: c.agc && !f.has('agc') }; }
const applyNative = (raw, c) => track(raw)?.applyConstraints(natOpts(c)).catch(() => {});

let rnWasm = null;
async function loadWasm() {
  if (rnWasm) return rnWasm;
  const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  const r = await fetch(asset(simd ? 'rnnoise_simd.wasm' : 'rnnoise.wasm'));
  if (!r.ok) throw new Error(_t('RNNoise niet gevonden'));
  return (rnWasm = await r.arrayBuffer());
}

const live = new Set();   // alle open microfoons (gesprek, spraakkanaal, test), zodat een gewijzigde instelling meteen overal doorkomt

/* openMic(cfg?, { force }) -> sessie:
   { stream, raw, pipeline, note, cfg, update(cfg), meter(cb), monitor(bool), stop() }
   stream = wat je aan de verbinding hangt; raw = de echte microfoon. Stop altijd met sessie.stop() (stopt beide en sluit de audio-context).
   force: bouw altijd de filterketen (voor de test met meter). */
export async function openMic(cfg0, opts = {}) {
  let cfg = sanitizeFx(cfg0 || loadFx());
  const sup = fxSupport();
  let note = '';
  const eff = (c) => (c.mode === 'ai' && !sup.ai ? { ...c, mode: 'browser' } : c);
  if (cfg.mode === 'ai' && !sup.ai) note = sup.reason;
  const raw = await getMic(eff(cfg));
  const S = { raw, stream: raw, pipeline: false, note, cfg, test: !!opts.force, pending: false, ac: null };
  const want = sup.worklet && (opts.force || needsPipeline(eff(cfg)));
  let g = null;   // knooppunten
  if (want) {
    try { g = await build(S, eff(cfg)); }
    catch (e) {
      console.warn('Filterketen starten mislukt, gewone microfoon gebruikt:', e);
      destroyGraph(S, S.g); S.g = null; S.stream = raw; S.pipeline = false;
      S.note = _t('De geluidsfilters konden niet starten; je microfoon werkt gewoon, met de ingebouwde ruisonderdrukking.');
      applyNative(raw, { ...cfg, mode: cfg.mode === 'off' ? 'off' : 'browser' }); g = null;
    }
  }
  S.g = g;

  // v1.3.3: tijdens "Hoor jezelf" staat de echo-onderdrukking van de browser uit op de testmicrofoon. Die zou je eigen stem anders als echo
  // zien (je hoort jezelf via dezelfde browser terug) en wegpoetsen, waardoor je niets of alleen flarden hoort.
  const nat = (c) => (S.mon ? { ...eff(c), echo: false } : eff(c));
  S.update = async (next) => {
    next = sanitizeFx(next);
    const prev = S.cfg; S.cfg = next;
    const e = nat(next);
    if (!S.pipeline) {
      applyNative(S.raw, e);
      if (sup.worklet && needsPipeline(e) && !S.pipelineFailed) { S.pending = true; return 'restart'; }
      if (next.device !== prev.device || next.compat !== prev.compat) { S.pending = true; return 'restart'; }
      S.pending = false; return 'ok';
    }
    const gr = S.g;
    gr.gate.port.postMessage({ mode: next.gate, open: next.open, hold: next.hold, gain: next.vol / 100 });
    gr.hp.frequency.value = next.hp ? 90 : 10;
    applyNative(S.raw, e);
    try {
      if (e.mode === 'ai') await ensureAi(S, gr);
      route(gr, e.mode === 'ai' && !!gr.rn);
      if (next.compat !== prev.compat && compatSet(next).has('rate') !== compatSet(prev).has('rate')) { S.pending = true; return 'restart'; }
      if (next.device !== prev.device || next.compat !== prev.compat) {
        const nr = await getMic(e), old = S.raw; S.raw = nr;
        gr.src.disconnect(); gr.src = gr.ac.createMediaStreamSource(nr); route(gr, e.mode === 'ai' && !!gr.rn);
        old.getTracks().forEach(t => t.stop());
      }
    } catch (err) { console.warn('Instelling toepassen mislukt:', err); S.pending = true; return 'restart'; }
    S.pending = false; return 'ok';
  };
  S.meter = (cb) => {   // cb({ db, open, thr, load })
    if (!S.pipeline) return () => {};
    S.g.gate.port.postMessage({ report: true });
    S.g.onMeter = (m) => cb({ ...m, load: S.load });
    try {
      const rc = S.g.ac.renderCapacity;
      if (rc) { rc.addEventListener('update', S.g.onLoad = (ev) => { S.load = ev.averageLoad; }); rc.start({ updateInterval: 1 }); }
    } catch {}
    return () => { try { S.g?.gate.port.postMessage({ report: false }); S.g.onMeter = null; S.g.ac.renderCapacity?.stop?.(); } catch {} };
  };
  /* monitor(on) -> Promise<bool>: "Hoor jezelf". Speelt af wat de anderen krijgen (na alle filters) op je eigen luidspreker/koptelefoon.
     v1.3.3: werkte niet, omdat de echo-onderdrukking van de browser het teruggespeelde geluid als echo zag en je stem wegfilterde.
     Nu wordt de microfoon zolang zonder echo-onderdrukking geopend (applyConstraints alleen is in Chrome niet genoeg: dat wordt
     genegeerd). Zonder filterketen (iPhone/iPad, geen AudioWorklet) gaat de microfoon rechtstreeks naar de luidspreker. */
  let monBusy = Promise.resolve();
  S.monitor = (on) => (monBusy = monBusy.then(() => setMonitor(!!on)).catch((err) => { console.warn('Hoor jezelf mislukt:', err); return false; }));
  async function setMonitor(on) {
    if (S.stopped) return false;
    if (!!S.mon === on) return true;
    if (!on) monOut(false);
    S.mon = on;
    if (eff(S.cfg).echo) {   // met (aan) of zonder (uit) echo-onderdrukking
      try { await reopen(); }
      catch (err) { if (on) S.mon = false; await reopen().catch(() => {}); throw err; }   // mislukt: microfoon terug zoals hij was
    }
    if (S.stopped) return false;
    if (on) await monOut(true);
    return true;
  }
  async function reopen() {
    const old = S.raw;
    try { old.getTracks().forEach(t => t.stop()); } catch {}   // eerst los: Chrome geeft een tweede spoor van dezelfde microfoon anders dezelfde instellingen
    const nr = await getMic(nat(S.cfg));
    if (S.stopped) { nr.getTracks().forEach(t => t.stop()); return; }
    S.raw = nr;
    if (S.pipeline) { const gr = S.g; try { gr.src.disconnect(); } catch {} gr.src = gr.ac.createMediaStreamSource(nr); route(gr, nat(S.cfg).mode === 'ai' && !!gr.rn); }
    else if (S.stream === old) S.stream = nr;
    if (S.monAc) { try { S.monSrc?.disconnect(); } catch {} S.monSrc = S.monAc.createMediaStreamSource(nr); S.monSrc.connect(S.monAc.destination); }
  }
  async function monOut(on) {
    if (S.pipeline) {
      const gr = S.g;
      if (on) { await gr.ac.resume().catch(() => {}); gr.gate.connect(gr.ac.destination); }
      else { try { gr.gate.disconnect(gr.ac.destination); } catch {} }
      return;
    }
    if (on) {   // geen filterketen: rechtstreeks
      const AC = window.AudioContext || window.webkitAudioContext;
      S.monAc = new AC({ latencyHint: 'interactive' });
      S.monSrc = S.monAc.createMediaStreamSource(S.raw);
      S.monSrc.connect(S.monAc.destination);
      await S.monAc.resume().catch(() => {});
    } else if (S.monAc) {
      try { S.monSrc?.disconnect(); S.monAc.close(); } catch {}
      S.monAc = S.monSrc = null;
    }
  }
  S.stop = () => {
    if (S.stopped) return; S.stopped = true; live.delete(S);
    if (S.monAc) { try { S.monAc.close(); } catch {} S.monAc = S.monSrc = null; }
    destroyGraph(S, S.g);
    try { S.raw.getTracks().forEach(t => t.stop()); } catch {}
    try { S.stream.getTracks().forEach(t => t.stop()); } catch {}
  };
  S.pipelineFailed = want && !S.pipeline;
  S.silent = watchSilence(S);   // v1.3.4: true = er komt helemaal niets uit de microfoon (zie micHelp)
  live.add(S);
  return S;
}

async function build(S, c) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC(compatSet(c).has('rate') ? { latencyHint: 'interactive' } : { sampleRate: 48000, latencyHint: 'interactive' });
  const gr = { ac };
  S.g = gr;
  await ac.resume().catch(() => {});
  await ac.audioWorklet.addModule(asset('gate-worklet.js'));
  gr.src = ac.createMediaStreamSource(S.raw);
  gr.hp = ac.createBiquadFilter(); gr.hp.type = 'highpass'; gr.hp.Q.value = 0.7; gr.hp.frequency.value = c.hp ? 90 : 10;
  gr.gate = new AudioWorkletNode(ac, 'infinitum-gate', {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit',
    processorOptions: { mode: c.gate, open: c.open, hold: c.hold, gain: c.vol / 100 }
  });
  gr.gate.port.onmessage = (e) => { if (e.data && 'db' in e.data) gr.onMeter?.(e.data); };
  gr.dest = ac.createMediaStreamDestination();
  gr.gate.connect(gr.dest);
  if (c.mode === 'ai') await ensureAi(S, gr);
  route(gr, c.mode === 'ai' && !!gr.rn);
  const wake = () => { if (ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); };
  ac.onstatechange = wake;
  gr.vis = () => { if (document.visibilityState === 'visible') wake(); };
  document.addEventListener('visibilitychange', gr.vis);
  S.stream = gr.dest.stream; S.pipeline = true; S.ac = ac;
  return gr;
}
async function ensureAi(S, gr) {
  if (gr.rn) return;
  const [bin] = await Promise.all([loadWasm(), gr.ac.audioWorklet.addModule(asset('rnnoise-worklet.js'))]);
  gr.rn = new AudioWorkletNode(gr.ac, '@sapphi-red/web-noise-suppressor/rnnoise', {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit',
    processorOptions: { maxChannels: 1, wasmBinary: bin }
  });
}
// microfoon -> (hoogdoorlaat) -> (RNNoise) -> filter/gevoeligheid -> uitgang
function route(gr, ai) {
  try { gr.src.disconnect(); gr.hp.disconnect(); gr.rn?.disconnect(); } catch {}
  gr.src.connect(gr.hp);
  if (ai && gr.rn) { gr.hp.connect(gr.rn); gr.rn.connect(gr.gate); } else gr.hp.connect(gr.gate);
}
function destroyGraph(S, gr) {
  if (!gr) return;
  try { document.removeEventListener('visibilitychange', gr.vis); } catch {}
  try { gr.rn?.port.postMessage('destroy'); } catch {}
  for (const n of [gr.src, gr.hp, gr.rn, gr.gate, gr.dest]) { try { n?.disconnect(); } catch {} }
  try { gr.ac.onstatechange = null; gr.ac.close(); } catch {}
  S.pipeline = false;
}

/* ---------- opslaan (en meteen doorgeven aan alle open microfoons) ---------- */
const subs = new Set();
export const onFx = (cb) => { subs.add(cb); return () => subs.delete(cb); };
export async function saveFx(patch) {
  const next = sanitizeFx({ ...loadFx(), ...patch });
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  const res = await Promise.all([...live].map(s => s.update(next).catch(() => 'restart')));
  for (const cb of subs) { try { cb(next); } catch {} }
  return res.includes('restart') ? 'restart' : 'ok';
}
export const fxPending = () => [...live].some(s => s.pending && !s.test);
export const fxInUse = () => [...live].some(s => !s.test);

/* ---------- "Zoek mijn microfoon" (v1.3.4) ----------
   Luistert kort naar elke microfoon (zonder filters) en daarna naar je microfoon zoals in een gesprek (met jouw instellingen en filters),
   zodat je ziet welke microfoon echt geluid geeft en waar het misgaat. Niets wordt verstuurd; het verslag kun je zelf kopiëren.
   -> { list: [{ id, label, def, peak (dB of null), zero, err, rate, ch }], chain: { peak, zero, err, pipeline, rate }, info } */
const pause = (ms) => new Promise(r => setTimeout(r, ms));
async function listen(ac, stream, ms) {   // hoogste niveau in dB (null = niets gemeten), en of er alleen nullen kwamen
  const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser();
  an.fftSize = 2048; src.connect(an);
  const buf = new Float32Array(an.fftSize);
  let pk = 0, n = 0;
  for (const t0 = performance.now(); performance.now() - t0 < ms;) {
    await pause(60);
    if (ac.state !== 'running') { ac.resume().catch(() => {}); continue; }
    an.getFloatTimeDomainData(buf); n++;
    for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > pk) pk = v; }
  }
  try { src.disconnect(); } catch {}
  return { peak: pk ? Math.round(20 * Math.log10(pk)) : null, zero: n > 0 && pk === 0, measured: n > 0 };
}
export async function probeMics(cfg0, onStep, ms = 1800) {
  const md = navigator.mediaDevices, AC = window.AudioContext || window.webkitAudioContext;
  const info = { desktop: !!window.infinitumDesktop, platform: window.infinitumDesktop?.platform || navigator.platform, ua: (navigator.userAgent.match(/(Chrome|Firefox|Version)\/[\d.]+/) || [''])[0] };
  try { info.perm = (await navigator.permissions.query({ name: 'microphone' })).state; } catch {}
  if (!md?.getUserMedia || !AC) return { list: [], info, err: _t('Deze browser kan de microfoon niet gebruiken.') };
  try { (await md.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); }   // namen zijn pas zichtbaar na toestemming
  catch (e) { return { list: [], info, err: e?.name || _t('Error') }; }
  const all = (await md.enumerateDevices().catch(() => [])).filter(d => d.kind === 'audioinput');
  const dflt = all.find(d => d.deviceId === 'default'), comm = all.find(d => d.deviceId === 'communications');
  const same = (a, b) => !!(a && b) && micName(a.label) === micName(b.label);
  const devs = all.filter(d => d.deviceId !== 'default' && d.deviceId !== 'communications');
  const ac = new AC(); await ac.resume().catch(() => {});
  const list = [];
  try {
    for (const d of devs) {
      const r = { id: d.deviceId, label: micName(d.label) || _t('Microfoon {0}', (list.length + 1)), def: same(d, dflt) || devs.length === 1, comm: same(d, comm), peak: null, zero: false, err: '' };
      onStep?.(r.label, list.length + 1, devs.length + 1);
      let s = null;
      try {
        s = await md.getUserMedia({ audio: { deviceId: { exact: d.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const st = s.getAudioTracks()[0]?.getSettings?.() || {};
        r.rate = st.sampleRate; r.ch = st.channelCount;
        Object.assign(r, await listen(ac, s, ms));
        if (s.getAudioTracks()[0]?.readyState === 'ended') r.err = 'gestopt';
      } catch (e) { r.err = e?.name || _t('Error'); }
      finally { s?.getTracks().forEach(t => t.stop()); }
      list.push(r);
    }
    // en dan zoals in een gesprek (met jouw instellingen en filters). Komt er dan niets door, terwijl de microfoon zonder verwerking wel geluid
    // geeft, dan zetten we één voor één onderdelen van de verwerking uit tot het werkt (fix = wat er per toestel uit moet).
    const cfg = sanitizeFx(cfg0 || loadFx());
    const good = (r) => !r.err && !r.zero && r.peak != null && r.peak > -70;
    const target = list.find(m => m.id === cfg.device && good(m)) || (cfg.device ? null : list.find(m => m.def && good(m))) || list.filter(good).sort((a, b) => b.peak - a.peak)[0];
    const lbl = (id) => id ? (list.find(m => m.id === id)?.label || 'weg') : 'standaard';
    const tries = [];
    const attempt = async (c, name) => {
      onStep?.(name, devs.length + 1, devs.length + 1);
      const t = { name, device: lbl(c.device), compat: c.compat };
      let S = null;
      try {
        S = await openMic(c, { force: true });   // altijd met filterketen: zo werkt ook "Microfoon testen"; in een gesprek zit die er alleen bij extra filters tussen
        const st = S.raw.getAudioTracks()[0]?.getSettings?.() || {};
        t.rate = st.sampleRate; t.pipeline = S.pipeline; t.ctx = S.ac?.sampleRate;
        const [a, b] = await Promise.all([listen(ac, S.raw, ms), S.pipeline ? listen(ac, S.stream, ms) : null]);
        Object.assign(t, a); if (b) t.out = b;   // a = microfoon met verwerking van de browser, b = na de filterketen
      } catch (e) { t.err = e?.message || e?.name || _t('Error'); }
      finally { S?.stop(); }
      t.ok = good(t) && (!t.out || good(t.out));
      tries.push(t); return t;
    };
    const chain = { mode: cfg.mode, gate: cfg.gate, vol: cfg.vol, echo: cfg.echo, agc: cfg.agc };
    let fix = null;
    const first = await attempt(cfg, _t('Zoals in een gesprek'));
    if (!first.ok && target) {
      const base = { ...cfg, device: target.id };
      const on = (k) => [...new Set(String(cfg.compat || '').split(',').filter(Boolean).concat(k))].join(',');
      // eerst dezelfde instellingen op de microfoon die geluid geeft, dan per onderdeel iets minder, tot slot alles uit
      for (const [k, name] of [[null, _t('Zelfde instellingen, {0}', target.label)], ['ch', _t('Zonder mono')], ['agc', _t('Zonder automatische volumeregeling')], ['echo', _t('Zonder echo-onderdrukking')], ['ns', _t('Zonder ruisonderdrukking van de browser')], ['rate', _t('Zonder vaste samplefrequentie')], ['ch,agc,echo,ns', _t('Zonder verwerking')], ['ch,agc,echo,ns,rate', _t('Zonder verwerking en vaste samplefrequentie')]]) {
        const c = { ...base, compat: k ? on(k) : cfg.compat };
        if (k === null && c.device === cfg.device) continue;   // was de eerste poging al
        const t = await attempt(c, name);
        if (t.ok) { fix = { device: c.device === cfg.device ? undefined : c.device, compat: c.compat === cfg.compat ? undefined : c.compat, label: target.label, off: (c.compat || '').split(',').filter(Boolean).map(x => COMPAT[x]) }; break; }
      }
    }
    Object.assign(chain, tries[tries.length - 1] || {}, { ok: first.ok || !!fix });
    return { list, chain, tries, fix, info };
  } finally { try { ac.close(); } catch {} }
}
// verslag als tekst, om te kopiëren en door te sturen
export function probeReport(p) {
  const db = (r) => r.err ? 'fout: ' + r.err : r.zero ? _t('alleen stilte (nullen)') : r.peak == null ? 'niet gemeten' : r.peak + ' dB';
  const L = [_t('Infinitum microfoon-diagnose'), 'app: ' + (p.info?.desktop ? 'desktop ' : 'browser ') + (p.info?.platform || '') + ' ' + (p.info?.ua || '') + (p.info?.perm ? _t(' · toestemming: ') + p.info.perm : '')];
  if (p.err) L.push('fout: ' + p.err);
  for (const r of p.list || []) L.push('- ' + r.label + (r.def ? ' [standaard]' : '') + (r.comm ? ' [communicatie]' : '') + ': ' + db(r) + (r.rate ? _t(' · {0} Hz', r.rate) : '') + (r.ch ? ' · ' + r.ch + ' kan.' : ''));
  const c = p.chain;
  if (c) L.push(_t('instellingen: ruis {0} · gevoeligheid {1} · volume {2}% · echo {3} · agc {4}', c.mode, c.gate, c.vol, (c.echo ? 'aan' : 'uit'), (c.agc ? 'aan' : 'uit')));
  for (const t of p.tries || []) L.push('> ' + t.name + ' (' + t.device + (t.compat ? _t(', uit: ') + t.compat : '') + '): ' + db(t) + (t.out ? _t(' · na filters {0}', db(t.out)) : '') + (t.rate ? _t(' · {0} Hz', t.rate) : '') + (t.ctx ? _t('/{0} Hz', t.ctx) : '') + (t.ok ? ' · OK' : ''));
  if (p.fix) L.push('oplossing: ' + p.fix.label + (p.fix.off.length ? ' zonder ' + p.fix.off.join(', ') : ''));
  return L.join('\n');
}

/* lijst met microfoons (namen zijn pas zichtbaar nadat de microfoon een keer is toegestaan) */
export async function listMics() {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter(d => d.kind === 'audioinput' && d.deviceId !== 'communications').map((d, i) => ({ id: d.deviceId, label: micName(d.label) || (_t('Microfoon {0}', (i + 1))) }));   // v1.3.4: zonder USB-codes
  } catch { return []; }
}
