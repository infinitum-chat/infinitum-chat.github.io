import { _t, _ta } from './i18n.js?v=1.0.103';
/* =====================  DJ-set in een spraakkanaal (v1.3.4)  =====================
   Eén persoon draait muziek, de rest luistert mee ("publiek"). Het geluid gaat als tweede audiospoor naar iedereen (hetzelfde spoor als het
   geluid van een gedeeld scherm), in stereo en hoge kwaliteit (Opus tot 256 kbit/s), zonder echo-onderdrukking of ruisfilter.

   v1.3.4: alleen in de Mac-desktopapp (1.1.14+, macOS 14.2+) en alleen als rekordbox open staat: dan verschijnt de DJ-knop.
   Het geluid komt rechtstreeks uit rekordbox (Core Audio), alleen de MASTER-kanalen (1-2) van de controller: wat je cuet (PHONES, 3-4)
   hoort het publiek niet. Geen BlackHole of Loopback nodig. Desgewenst gaat het rekordbox-venster mee als beeld, en hoor je de anderen
   tijdens je set in de koptelefoon van je controller.
   pb146: staat rekordbox niet open maar Serato DJ (Lite/Pro) wel, dan werkt alles precies zo met Serato.
   pb147: ook in de Windows-desktopapp (1.1.18+, Windows 10 versie 2004+), via WASAPI. Gebruikt het DJ-programma een ASIO-driver,
   dan komt het geluid niet langs Windows en lukt het niet (melding 'no-session'). */
const TAP = () => window.infinitumDesktop?.djTap || null;
const WIN = /Windows/i.test(navigator.userAgent || '');
const PC = WIN ? 'computer' : _t('Mac');
export const djSupport = () => ({ tap: !!TAP() });
const ARM = () => typeof TAP()?.armWindow === 'function';   // desktopapp 1.1.15+: het rekordbox-venster automatisch kiezen

/* pb146: de DJ-programma's die we herkennen, in volgorde van voorkeur: rekordbox, anders Serato DJ (Lite/Pro) */
const DJ_APPS = [
  { re: /rekordbox/i, name: () => 'rekordbox', bundle: 'rekordbox' },
  { re: /serato/i, name: (a) => /lite/i.test(a.name + ' ' + a.bundle) ? _t('Serato DJ Lite') : /pro/i.test(a.name + ' ' + a.bundle) ? _t('Serato DJ Pro') : _t('Serato DJ'), bundle: 'serato' }
];
const names = new Map();   // bundle -> naam van het programma (voor de teksten)
/** de naam van het DJ-programma bij een bundle (bijv. "rekordbox" of "Serato DJ Lite") */
export const djAppName = (bundle) => names.get(bundle) || (/serato/i.test(bundle || '') ? _t('Serato DJ') : 'rekordbox');

/** staat rekordbox (of anders Serato DJ) open? de bundle, false, of null als dat hier niet te zien is (geen desktopapp).
    keep = de bundle waarmee je al draait: zolang die open staat, blijft het die (ook als het andere programma erbij komt) */
export async function rekordboxOpen(keep) {
  const tap = TAP(); if (!tap) return null;
  try {
    const r = await tap.list(); if (!r || !r.ok) return null;
    const apps = (r.apps || []).map(x => ({ bundle: String(x.bundle || ''), name: String(x.name || '') }));
    if (keep && apps.some(x => x.bundle === keep)) return keep;
    for (const d of DJ_APPS) {
      const a = apps.find(x => d.re.test(x.bundle) || d.re.test(x.name)); if (!a) continue;
      const b = a.bundle || d.bundle; names.set(b, d.name(a)); return b;
    }
    return false;
  }
  catch { return null; }
}

/* ---- jouw keuzes voor een DJ-set (per toestel): venster laten zien, en waar je de anderen hoort ---- */
const PREF = 'inf.djPrefs';
export function djPrefs() {
  try { const o = JSON.parse(localStorage.getItem(PREF) || 'null'); if (o && typeof o === 'object') return { share: !!o.share, out: String(o.out || '').slice(0, 300), outLabel: String(o.outLabel || '').slice(0, 120), pair: o.pair === 1 ? 1 : 2, set: !!o.set }; } catch {}
  return { share: false, out: '', outLabel: '', pair: 2, set: false };
}
const savePrefs = (p) => { try { localStorage.setItem(PREF, JSON.stringify({ ...p, set: true })); } catch {} };
export const looksLikeDj = (label) => /\b(DDJ|XDJ|FLX\d|DJM|Traktor|Kontrol S\d|Mixtrack|Party ?Mix|DJControl|Inpulse|Prime ?Go)\b/i.test(String(label || ''));
async function outputs() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications').map(d => ({ id: d.deviceId, label: d.label || _t('Afspeelapparaat') })); }
  catch { return []; }
}
const canPick = () => { const AC = window.AudioContext || window.webkitAudioContext; return !!(AC && 'setSinkId' in AC.prototype); };

/** het venster bij de DJ-knop. live = je draait al (dan alleen "Anderen horen via").
    Geeft { share, out: { id, pair } } terug, of null (annuleren). */
export function askDjStart(doc = document, { live = false, app = 'rekordbox' } = {}) {
  return new Promise(async (resolve) => {
    const d = doc || document, pr = djPrefs();
    const el = (tag, cls, txt) => { const e = d.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    const back = el('div', 'shq-back'), box = el('div', 'shq dj-ask');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', live ? _t('Instellingen van je DJ-set') : _t('DJ-set starten'));
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
    const done = (v) => { d.removeEventListener('keydown', onKey, true); back.remove(); resolve(v); };
    const outs = canPick() ? await outputs() : [];
    // standaard: de koptelefoon van je controller (kanaal 3-4), als die er is en je nog niets anders koos
    const gear = outs.find(o => looksLikeDj(o.label));
    let outId = pr.set ? (outs.some(o => o.id === pr.out) ? pr.out : (outs.find(o => pr.outLabel && o.label === pr.outLabel)?.id || (pr.out ? (gear?.id || '') : ''))) : (gear?.id || '');
    let pair = pr.set ? pr.pair : 2;

    const tog = el('label', 'tog dj-share');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = pr.share;
    const tt = el('span', 'tog-text'); tt.append(el('b', '', _t('Laat ook je {0}-scherm zien', app)), el('small', '', _t('Dan zien de anderen hoe je draait. Alleen het venster van {0}, verder niets.', app)));
    tog.append(tt, cb, el('i'));

    const sel = el('select', 'inp dj-out'); sel.setAttribute('aria-label', _t('Anderen horen via'));
    const o0 = el('option', '', _t('Je gewone geluid (zoals je {0} is ingesteld)', PC)); o0.value = ''; sel.append(o0);
    for (const o of outs) { const x = el('option', '', o.label); x.value = o.id; sel.append(x); }
    sel.value = outId;
    const ps = el('select', 'inp dj-pair'); ps.setAttribute('aria-label', _t('Kanalen'));
    for (const [v, t] of [['2', _t('Koptelefoon (kanaal 3-4)')], ['1', _t('Kanaal 1-2')]]) { const x = el('option', '', t); x.value = v; ps.append(x); }
    ps.value = String(pair);
    const hint = el('small', 'dj-hint');
    const sync = () => {
      outId = sel.value; ps.hidden = !outId;
      const lab = outs.find(o => o.id === outId)?.label || '';
      hint.textContent = !outId ? _t('Je hoort de anderen waar je {0} zijn geluid nu afspeelt.', PC)
        : +ps.value === 2 ? _t('Je hoort de anderen in de koptelefoon van je {0}, niet op de speakers. Alleen tijdens je DJ-set.', (lab || _t('controller')))
        : _t('Je hoort de anderen op {0} (kanaal 1-2). Alleen tijdens je DJ-set.', (lab || _t('dit apparaat')));
    };
    sel.addEventListener('change', () => { const lab = outs.find(o => o.id === sel.value)?.label; if (sel.value && looksLikeDj(lab)) ps.value = '2'; sync(); });
    ps.addEventListener('change', sync);
    sync();

    const go = el('button', 'glow sm', live ? _t('Opslaan') : _t('Starten')); go.type = 'button';
    go.onclick = () => {
      const res = { share: cb.checked, out: { id: sel.value, pair: sel.value ? +ps.value : 1 } };
      savePrefs({ share: res.share, out: res.out.id, outLabel: outs.find(o => o.id === res.out.id)?.label || '', pair: +ps.value === 1 ? 1 : 2 });
      done(res);
    };
    const cancel = el('button', 'ghost sm', _t('Annuleren')); cancel.type = 'button'; cancel.onclick = () => done(null);
    const row = el('div', 'dj-btns'); row.append(cancel, go);
    const src = el('div', 'dj-src'); src.append(el('b', '', app), el('small', '', _t('Alleen de MASTER-uitgang van je controller. Wat je cuet, hoort niemand.')));
    box.append(el('h3', '', live ? _t('Je DJ-set') : _t('DJ-set starten')));
    if (!live) box.append(src, tog);
    if (canPick()) box.append(el('p', 'set-lbl', _t('Anderen horen via')), sel, ps, hint);
    box.append(row);
    back.append(box); back.addEventListener('click', (e) => { if (e.target === back) done(null); });
    d.addEventListener('keydown', onKey, true);
    d.body.append(back);
    go.focus({ preventScroll: true });
  });
}

/** het venster van het DJ-programma als beeld (zonder geluid: dat komt al uit de tap). In de app 1.1.15+ wordt het venster vanzelf gekozen
    (rekordbox; vanaf app 1.1.18 ook Serato DJ, via de bundle). */
export async function captureDjWindow(bundle) {
  try { if (ARM()) TAP().armWindow(bundle || ''); } catch {}
  const ms = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 } }, audio: false });
  ms.getAudioTracks().forEach(t => { t.stop(); ms.removeTrack(t); });
  const tr = ms.getVideoTracks()[0];
  try { tr.contentHint = 'motion'; } catch {}
  return ms;
}

const ERR = _ta({
  'no-app': 'Dat programma speelt (nog) geen geluid af. Open je DJ-programma (rekordbox of Serato DJ) en zet een nummer aan.',
  'no-helper': 'Werk de desktopapp bij naar versie 1.1.14 of nieuwer.',
  macos: 'Geluid rechtstreeks uit een programma halen kan vanaf macOS 14.2.',
  windows: 'Geluid rechtstreeks uit een programma halen kan vanaf Windows 10 versie 2004. Werk Windows bij.',
  'no-session': 'Windows ziet geen geluid van je DJ-programma. Zet een nummer aan. Gebruikt het een ASIO-driver (bij de audio-instellingen van je DJ-programma), dan gaat het geluid buiten Windows om en kan Infinitum het niet opvangen.',
  'activate-failed': 'Windows gaf geen toegang tot het geluid van je DJ-programma. Werk Windows bij (Windows 10 versie 2004 of nieuwer) en probeer het opnieuw.',
  'tap-failed': WIN ? _t('Windows gaf geen toegang tot het geluid van je DJ-programma.') : _t('macOS gaf geen toegang tot het geluid. Sta Infinitum toe bij Systeeminstellingen → Privacy en beveiliging → Scherm- en systeemaudio-opname.'),
  'aggregate-failed': 'Het geluid van je DJ-programma ophalen lukte niet.',
  'no-device': 'Geen geluidsapparaat gevonden.'
}, 'no-app', 'no-helper', 'macos', 'windows', 'no-session', 'activate-failed', 'aggregate-failed', 'no-device');

/** start de bron; geeft { stream, track, stop(), info } of gooit een Error met een Nederlandse melding.
    onEvent({ type:'level'|'warn'|'ended'|'info', ... }) voor de knop/status. */
export async function openDjSource(choice, onEvent = () => {}) {
  const tap = TAP(); if (!tap) throw new Error(_t('Dit kan alleen in de Infinitum-desktopapp (Mac of Windows).'));
  return new Promise((resolve, reject) => {
    let ac = null, node = null, dest = null, pre = [], settled = false, offPcm = null, offMsg = null, stopped = false;
    const stop = () => {
      if (stopped) return; stopped = true;
      try { tap.stop(); } catch {}
      try { offPcm?.(); offMsg?.(); } catch {}
      try { node?.disconnect(); } catch {}
      try { ac?.close(); } catch {}
    };
    const fail = (msg) => { if (settled) { onEvent({ type: 'ended', message: msg }); stop(); return; } settled = true; stop(); reject(new Error(msg)); };
    const timer = setTimeout(() => fail(_t('{0} reageert niet. Speelt er een nummer af?', djAppName(choice.bundle))), 20000);
    offPcm = tap.onPcm((u8) => {
      if (stopped || !u8 || !u8.byteLength) return;
      const f = new Float32Array(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength - (u8.byteLength % 4)));
      if (node) node.port.postMessage(f, [f.buffer]); else if (pre.length < 40) pre.push(f);
    });
    offMsg = tap.onMessage(async (m) => {
      if (stopped || !m) return;
      if (m.error) { clearTimeout(timer); fail(ERR[m.error] || (_t('Er ging iets mis ({0}).', m.error))); return; }
      if (m.ended) { clearTimeout(timer); fail(_t('Het ophalen van het geluid is gestopt.')); return; }
      if (typeof m.level === 'number') { onEvent({ type: 'level', level: m.level }); return; }
      if (m.warn === 'silent') { onEvent({ type: 'warn', message: WIN ? _t('Er komt alleen stilte binnen. Gebruikt je DJ-programma een ASIO-driver? Dan kan Infinitum het geluid niet opvangen; kies bij de audio-instellingen van je DJ-programma een andere uitgang (WASAPI of je gewone geluid).') : _t('Er komt alleen stilte binnen. Sta Infinitum toe bij Systeeminstellingen → Privacy en beveiliging → Scherm- en systeemaudio-opname, en start de DJ-set opnieuw.') }); return; }
      if (m.status) { onEvent({ type: 'info', status: m.status }); return; }
      if (m.ok && !ac) {
        clearTimeout(timer);
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          const rate = Math.max(8000, Math.min(192000, +m.rate || 48000));
          try { ac = new AC({ sampleRate: rate, latencyHint: 'playback' }); } catch { ac = new AC({ latencyHint: 'playback' }); }
          await ac.audioWorklet.addModule(new URL('./fx/pcm-worklet.js?v=1.3.4', import.meta.url));
          if (stopped) return;
          node = new AudioWorkletNode(ac, 'pcm-player', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
          dest = ac.createMediaStreamDestination(); dest.channelCount = 2;
          node.connect(dest);
          for (const f of pre) node.port.postMessage(f, [f.buffer]); pre = [];
          ac.resume?.().catch(() => {});
          const track = dest.stream.getAudioTracks()[0];
          try { track.contentHint = 'music'; } catch {}
          settled = true;
          const info = { label: (m.app || djAppName(choice.bundle)) + (m.mode === 'stream' && m.names && m.names[0] ? ' · ' + m.names.join(' / ') : ''), device: m.device, mode: m.mode, rate };
          if (m.mode === 'mixdown') onEvent({ type: 'warn', message: _t('Let op: {0} gaf alleen het totale geluid van het programma. Je cue kan dan meeklinken.', (WIN ? _t('Windows') : 'macOS')) });
          resolve({ stream: dest.stream, track, info, stop });
        } catch (e) { fail(_t('Het geluid kon niet worden verwerkt ({0}).', ((e && e.message) || e))); }
      }
    });
    tap.start({ bundle: choice.bundle || 'rekordbox' });
  });
}

/* ---- stereo + hoge bitrate voor het tweede audiospoor ----
   Opus stuurt alleen stereo als de ontvanger "stereo=1" in zijn SDP zet. We zetten dat in wat we zelf versturen (aanbod of antwoord),
   alleen voor het tweede audio-m-blok (het spoor van de stream/DJ; de microfoon blijft zoals hij was). */
export function stereoSdp(sdp) {
  try {
    const parts = sdp.split(/\r\n(?=m=)/);
    let audioN = 0;
    for (let i = 1; i < parts.length; i++) {
      if (!parts[i].startsWith('m=audio')) continue;
      if (++audioN !== 2) continue;
      const pt = (parts[i].match(/a=rtpmap:(\d+) opus\/48000\/2/i) || [])[1];
      if (!pt) break;
      const re = new RegExp('a=fmtp:' + pt + ' ([^\\r\\n]*)');
      const add = (p) => { const kv = p.split(';').filter(Boolean).filter(x => !/^(stereo|sprop-stereo|maxaveragebitrate)=/i.test(x.trim())); return kv.concat(['stereo=1', 'sprop-stereo=1', 'maxaveragebitrate=256000']).join(';'); };
      parts[i] = re.test(parts[i]) ? parts[i].replace(re, (_m, p) => 'a=fmtp:' + pt + ' ' + add(p)) : parts[i].replace(new RegExp('(a=rtpmap:' + pt + ' [^\\r\\n]*)'), '$1\r\na=fmtp:' + pt + ' stereo=1;sprop-stereo=1;maxaveragebitrate=256000');
      break;
    }
    return parts.join('\r\n');
  } catch { return sdp; }
}
/** bitrate van het tweede audiospoor: hoog als er een DJ-set loopt, anders de standaard */
export async function tuneDjSender(sender, on) {
  if (!sender) return;
  try {
    const pr = sender.getParameters(); pr.encodings = pr.encodings && pr.encodings.length ? pr.encodings : [{}];
    if (on) { pr.encodings[0].maxBitrate = 256000; pr.encodings[0].priority = 'high'; pr.encodings[0].networkPriority = 'high'; }
    else { delete pr.encodings[0].maxBitrate; }
    await sender.setParameters(pr);
  } catch {}
}
