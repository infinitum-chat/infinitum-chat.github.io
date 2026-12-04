/* =====================  DJ-set in een spraakkanaal (v1.3.4)  =====================
   Eén persoon draait muziek, de rest luistert mee ("publiek"). Het geluid gaat als tweede audiospoor naar iedereen (hetzelfde spoor als het
   geluid van een gedeeld scherm), in stereo en hoge kwaliteit (Opus tot 256 kbit/s), zonder echo-onderdrukking of ruisfilter.

   Bronnen:
   - Mac-desktopapp (1.1.14+, macOS 14.2+): het geluid van één programma, standaard rekordbox, rechtstreeks via Core Audio.
     Alleen de MASTER-kanalen (1-2) van de DJ-controller, dus wat je cuet (PHONES, 3-4) hoort het publiek niet. Geen BlackHole of Loopback nodig.
   - Een geluidsingang: een mixer of controller met USB-uitgang, of een virtueel apparaat (Loopback, BlackHole, VB-Cable). Zonder filters. */
const TAP = () => window.infinitumDesktop?.djTap || null;
export const djSupport = () => ({ tap: !!TAP(), input: !!navigator.mediaDevices?.getUserMedia });
const LAST = 'inf.djSrc';
const lastChoice = () => { try { return JSON.parse(localStorage.getItem(LAST) || 'null'); } catch { return null; } };
const remember = (c) => { try { localStorage.setItem(LAST, JSON.stringify(c)); } catch {} };

async function inputs() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications'); }
  catch { return []; }
}

/** het keuzevenster; geeft { kind:'tap', bundle, name } | { kind:'input', deviceId, label } | null */
export function askDjSource(doc = document) {
  return new Promise(async (resolve) => {
    const d = doc || document, last = lastChoice(), tap = TAP();
    const el = (tag, cls, txt) => { const e = d.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    const back = el('div', 'shq-back'), box = el('div', 'shq dj-ask');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'DJ-set starten');
    const done = (v) => { d.removeEventListener('keydown', onKey, true); back.remove(); if (v) remember(v); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
    const opt = (choice, title, sub, cur) => {
      const b = el('button', 'shq-opt' + (cur ? ' cur' : '')); b.type = 'button';
      b.append(el('b', '', title), el('small', '', sub));
      b.onclick = () => done(choice);
      return b;
    };
    const list = el('div', 'dj-list'), note = el('small', 'shq-note');
    const cancel = el('button', 'ghost sm shq-x', 'Annuleren'); cancel.type = 'button'; cancel.onclick = () => done(null);
    box.append(el('h3', '', 'DJ-set starten'), el('small', 'dj-sub', 'Iedereen in het kanaal hoort je muziek in stereo. Wie erbij komt, staat eerst met de microfoon uit (publiek).'), list, note, cancel);
    back.append(box); back.addEventListener('click', (e) => { if (e.target === back) done(null); });
    d.addEventListener('keydown', onKey, true);
    d.body.append(back);
    list.append(el('small', 'dj-load', 'Bronnen zoeken…'));

    const items = [];
    let apps = [];
    if (tap) { try { const r = await tap.list(); if (r && r.ok) apps = r.apps || []; else if (r && r.error === 'macos') note.textContent = 'Geluid rechtstreeks uit een programma halen kan vanaf macOS 14.2.'; } catch {} }
    const rb = apps.find(a => /rekordbox/i.test(a.bundle));
    if (tap) {
      items.push(opt({ kind: 'tap', bundle: rb ? rb.bundle : 'rekordbox', name: 'rekordbox' }, 'rekordbox' + (rb ? '' : ' (nog niet geopend)'),
        'Alleen de MASTER-uitgang van je controller (bijv. DDJ-FLX4). Wat je cuet op je koptelefoon hoort het publiek niet.', !last || (last.kind === 'tap' && /rekordbox/i.test(last.bundle))));
      for (const a of apps.filter(a => a !== rb && a.playing && !(a.name === a.bundle && /^com\.apple\./i.test(a.bundle))).slice(0, 6))
        items.push(opt({ kind: 'tap', bundle: a.bundle, name: a.name }, a.name, 'Het geluid van dit programma (speelt nu af).', last && last.kind === 'tap' && last.bundle === a.bundle));
    }
    const ins = await inputs();
    for (const m of ins.slice(0, 8))
      items.push(opt({ kind: 'input', deviceId: m.deviceId, label: m.label }, m.label || 'Geluidsingang', 'Geluidsingang, zonder filters (mixer, controller met USB-uitgang, Loopback of BlackHole).', last && last.kind === 'input' && last.deviceId === m.deviceId));
    if (!back.isConnected) return;
    list.replaceChildren(...items);
    if (!items.length) list.append(el('small', '', 'Geen bronnen gevonden. Sluit je controller of mixer aan, of open Infinitum in de Mac-app (versie 1.1.14 of nieuwer).'));
    if (!tap && !note.textContent) note.textContent = /Mac/i.test(navigator.platform || '') ? 'Tip: in de Infinitum-app voor de Mac (1.1.14+) kies je rekordbox rechtstreeks, zonder BlackHole of Loopback, en hoort het publiek je cue niet.' : 'Kies de ingang waar je muziek binnenkomt.';
    box.querySelector('.cur')?.focus({ preventScroll: true });
  });
}

const ERR = {
  'no-app': 'Dat programma speelt (nog) geen geluid af. Open rekordbox en zet een nummer aan.',
  'no-helper': 'Werk de desktopapp bij naar versie 1.1.14 of nieuwer.',
  macos: 'Geluid rechtstreeks uit een programma halen kan vanaf macOS 14.2.',
  'tap-failed': 'macOS gaf geen toegang tot het geluid. Sta Infinitum toe bij Systeeminstellingen → Privacy en beveiliging → Scherm- en systeemaudio-opname.',
  'aggregate-failed': 'Het geluid van rekordbox ophalen lukte niet.',
  'no-device': 'Geen geluidsapparaat gevonden.'
};

/** start de bron; geeft { stream, track, stop(), info } of gooit een Error met een Nederlandse melding.
    onEvent({ type:'level'|'warn'|'ended'|'info', ... }) voor de knop/status. */
export async function openDjSource(choice, onEvent = () => {}) {
  if (choice.kind === 'input') {
    const ms = await navigator.mediaDevices.getUserMedia({ audio: {
      deviceId: { exact: choice.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false,
      channelCount: { ideal: 2 }, sampleRate: { ideal: 48000 }, latency: { ideal: 0.01 }
    } });
    const track = ms.getAudioTracks()[0];
    try { track.contentHint = 'music'; } catch {}
    return { stream: ms, track, info: { label: choice.label || track.label }, stop: () => ms.getTracks().forEach(t => t.stop()) };
  }
  const tap = TAP(); if (!tap) throw new Error('Dit kan alleen in de Infinitum-app voor de Mac.');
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
    const timer = setTimeout(() => fail('rekordbox (of het gekozen programma) reageert niet. Speelt er een nummer af?'), 20000);
    offPcm = tap.onPcm((u8) => {
      if (stopped || !u8 || !u8.byteLength) return;
      const f = new Float32Array(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength - (u8.byteLength % 4)));
      if (node) node.port.postMessage(f, [f.buffer]); else if (pre.length < 40) pre.push(f);
    });
    offMsg = tap.onMessage(async (m) => {
      if (stopped || !m) return;
      if (m.error) { clearTimeout(timer); fail(ERR[m.error] || ('Er ging iets mis (' + m.error + ').')); return; }
      if (m.ended) { clearTimeout(timer); fail('Het ophalen van het geluid is gestopt.'); return; }
      if (typeof m.level === 'number') { onEvent({ type: 'level', level: m.level }); return; }
      if (m.warn === 'silent') { onEvent({ type: 'warn', message: 'Er komt alleen stilte binnen. Sta Infinitum toe bij Systeeminstellingen → Privacy en beveiliging → Scherm- en systeemaudio-opname, en start de DJ-set opnieuw.' }); return; }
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
          const info = { label: (m.app || 'rekordbox') + (m.mode === 'stream' && m.names && m.names[0] ? ' · ' + m.names.join(' / ') : ''), device: m.device, mode: m.mode, rate };
          if (m.mode === 'mixdown') onEvent({ type: 'warn', message: 'Let op: macOS gaf alleen het totale geluid van het programma. Je cue kan dan meeklinken.' });
          resolve({ stream: dest.stream, track, info, stop });
        } catch (e) { fail('Het geluid kon niet worden verwerkt (' + ((e && e.message) || e) + ').'); }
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
