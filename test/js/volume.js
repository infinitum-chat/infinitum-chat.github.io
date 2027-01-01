import { _t } from './i18n.js?v=1.0.126';
/* =====================  Volume per persoon (v0.22)  =====================
   Zet iemand harder of zachter in een gesprek of spraakkanaal (0 t/m 200%). De keuze wordt per persoon op dit toestel bewaard,
   en werkt alleen voor jou: de ander merkt er niets van. Boven 100% gaat het geluid via een WebAudio-versterker (GainNode);
   kan dat niet, dan werkt de schuif tot 100% via het volume van het audio-element zelf. Er wordt niets naar de server gestuurd. */
const KEY = 'inf.vols';
const MAX = 200;
let ac = null, cache = null;

const load = () => { if (cache) return cache; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); cache = o && typeof o === 'object' ? o : {}; } catch { cache = {}; } return cache; };
const save = () => { try { const o = load(), ks = Object.keys(o); if (ks.length > 300) for (const k of ks.slice(0, ks.length - 300)) delete o[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch {} };
const clamp = (n) => Math.max(0, Math.min(MAX, Math.round(+n)));

export const savedVolume = (uid) => { const v = load()[uid]; return isFinite(v) ? clamp(v) : 100; };
function rememberVolume(uid, pct) { const o = load(); if (pct === 100) delete o[uid]; else o[uid] = pct; save(); }

let bus = null;   // v1.3.0: alles wat Infinitum afspeelt komt samen op deze bus (en gaat dan naar de speakers)
function context() {
  if (!ac) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ac = new AC(); bus = ac.createGain();
        try { bus.channelCount = 2; bus.channelCountMode = 'explicit'; bus.channelInterpretation = 'speakers'; } catch {}   // mono stemmen worden L+R
        bus.connect(ac.destination);
        if (out.id || out.pair === 2) applyOutput();
      }
    } catch {}
  }
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

/* v1.3.4: waar Infinitum het geluid afspeelt (stemmen en streams). Alleen tijdens je eigen DJ-set (zie dj.js / voice.js), daarna weer standaard.
   { id: apparaat-id ('' = standaard), pair: 1 (kanaal 1-2) of 2 (kanaal 3-4) }. Kanaal 3-4 is de koptelefoon van een DJ-controller zoals de DDJ-FLX4.
   Kiezen van een apparaat kan in Chrome, Edge en de desktopapp (AudioContext.setSinkId). */
try { localStorage.removeItem('inf.audioOut'); } catch {}   // v1.3.4 bewaarde dit als vaste instelling; dat is er niet meer
let out = { id: '', pair: 1 };
export const canPickOutput = () => { const AC = window.AudioContext || window.webkitAudioContext; return !!(AC && 'setSinkId' in AC.prototype); };
let router = null, outBusy = Promise.resolve();
function applyOutput() {
  const run = async () => {
    const ctx = ac; if (!ctx || !bus) return { ok: true };
    const o = out; let note = '';
    if (typeof ctx.setSinkId === 'function') {
      try { if ((ctx.sinkId || '') !== o.id) await ctx.setSinkId(o.id); }
      catch { note = _t('Dit apparaat kon niet worden gekozen; je hoort de anderen op je gewone geluid.'); try { await ctx.setSinkId(''); } catch {} }
    } else if (o.id) note = _t('Deze browser kan geen ander afspeelapparaat kiezen.');
    try { bus.disconnect(); } catch {}
    try { router?.split.disconnect(); router?.merge.disconnect(); } catch {}
    router = null;
    const d = ctx.destination, max = d.maxChannelCount || 2;
    if (o.pair === 2 && max >= 4) {
      try {
        d.channelCount = 4; d.channelCountMode = 'explicit'; d.channelInterpretation = 'discrete';
        const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(4);
        bus.connect(split); split.connect(merge, 0, 2); split.connect(merge, 1, 3); merge.connect(d);
        router = { split, merge };
        return { ok: true, note, channels: max };
      } catch { try { bus.disconnect(); } catch {} }
    }
    if (o.pair === 2 && o.id) note = note || _t('Dit apparaat heeft geen kanaal 3-4 (gevonden: {0} kanalen). Je hoort de anderen op kanaal 1-2.', max);
    try { d.channelCount = Math.min(2, max); d.channelCountMode = 'explicit'; d.channelInterpretation = 'speakers'; } catch {}
    bus.connect(d);
    return { ok: !note, note, channels: max };
  };
  return (outBusy = outBusy.then(run, run));
}
/** speel het geluid van Infinitum af op dit apparaat/kanaalpaar; null = terug naar standaard. Geeft { ok, note, channels } terug. */
export function useOutput(o) {
  out = o && o.id ? { id: String(o.id), pair: o.pair === 2 ? 2 : 1 } : { id: '', pair: 1 };
  const had = !!ac;
  if (!context()) return Promise.resolve({ ok: true, note: '' });
  return (had ? applyOutput() : outBusy).then((r) => r || { ok: true, note: '' });   // nieuwe AudioContext: context() past de keuze al toe
}
/* v1.3.0: precies wat Infinitum afspeelt (alle stemmen en streams, na de volumeschuiven). echo-guard.js gebruikt dit om dat geluid
   uit je gedeelde schermgeluid te halen, zodat de anderen zichzelf niet terughoren. */
export function playbackTap() { const ctx = context(); return ctx && bus ? { ctx, bus } : null; }
// sommige browsers starten de AudioContext pas na een tik/klik
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); }, { passive: true });

/* Koppelt het geluid van één persoon aan een volume-regelaar.
   audio: het <audio>-element dat de stream afspeelt, uid: van wie het geluid is, stream: de MediaStream.
   Geeft { set(pct), get(), mute(bool), destroy() } terug. */
export function attachVolume(audio, uid, stream) {
  const hd = { pct: savedVolume(uid), muted: false, src: null, gain: null };
  const ctx = context();
  if (ctx) {
    try {
      hd.src = ctx.createMediaStreamSource(stream);
      hd.gain = ctx.createGain();
      hd.src.connect(hd.gain); hd.gain.connect(bus || ctx.destination);
      audio.muted = true;   // het element blijft de stream "vasthouden" (nodig in Chrome), het geluid komt uit de versterker
    } catch { hd.src = hd.gain = null; }
  }
  const apply = () => {
    const g = hd.muted ? 0 : hd.pct / 100;
    if (hd.gain) hd.gain.gain.value = g;
    else { audio.muted = hd.muted || hd.pct === 0; audio.volume = Math.min(1, g); }
  };
  hd.set = (pct, keep = true) => { hd.pct = clamp(pct); if (keep) rememberVolume(uid, hd.pct); apply(); };
  hd.get = () => hd.pct;
  hd.mute = (on) => { hd.muted = !!on; apply(); };
  hd.destroy = () => { try { hd.src?.disconnect(); hd.gain?.disconnect(); } catch {} hd.src = hd.gain = null; };
  apply();
  return hd;
}

/* De schuif zelf. getHandle() levert de regelaar op het moment dat je schuift (die kan er nog niet zijn als de verbinding
   nog opstart: dan wordt alleen de keuze bewaard en toegepast zodra het geluid binnenkomt). */
export function volumeSlider(h, uid, getHandle, opts = {}) {
  const out = h('output', { class: 'vol-val' });
  const inp = h('input', { class: 'vol-range', type: 'range', min: 0, max: MAX, step: 5, 'aria-label': opts.label || _t('Volume') });
  const show = (v) => { out.textContent = v + '%'; inp.style.setProperty('--p', (v / MAX * 100) + '%'); inp.classList.toggle('boost', v > 100); };
  const v0 = getHandle()?.get() ?? savedVolume(uid);
  inp.value = v0; show(v0);
  inp.addEventListener('input', () => {
    const v = clamp(inp.value); show(v);
    const hd = getHandle();
    if (hd) hd.set(v); else { rememberVolume(uid, v); }
  });
  inp.addEventListener('dblclick', () => { inp.value = 100; inp.dispatchEvent(new Event('input')); });   // dubbelklik = terug naar normaal
  // de kaart is versleepbaar: een schuif mag dat niet starten
  inp.addEventListener('pointerdown', (e) => e.stopPropagation());
  return h('label', { class: 'vol-row' + (opts.cls ? ' ' + opts.cls : ''), title: _t('Dubbelklik om terug te gaan naar 100%') }, opts.icon ? h('i', { class: 'vol-ic', html: opts.icon }) : null, inp, out);
}

/* v1.2.2: op aanraakschermen (geen hover) opent de eerste tik op de geluidsknop van een stream de schuif erboven;
   een tweede tik zet het geluid aan of uit. Tik je ergens anders, dan gaat de schuif weer dicht. */
if (typeof document !== 'undefined' && matchMedia?.('(hover: none)').matches) {
  document.addEventListener('click', (e) => {
    const open = document.querySelectorAll('.vr-s-vg.vol-open');
    const b = e.target.closest?.('.vr-s-vg > .vr-s-b');
    const g = b?.parentElement;
    open.forEach(x => { if (x !== g && !x.contains(e.target)) x.classList.remove('vol-open'); });
    if (b && !g.classList.contains('vol-open')) { e.preventDefault(); e.stopPropagation(); g.classList.add('vol-open'); }
  }, true);
}
