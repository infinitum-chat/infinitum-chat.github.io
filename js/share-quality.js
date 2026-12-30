import { _t, _ta } from './i18n.js?v=1.0.114';
import { kanMacGeluid, wilMacGeluid, zetMacGeluid } from './macgeluid.js?v=1.0.15';
/* =====================  Kwaliteit bij scherm delen (v0.32)  =====================
   Voor je deelt kies je: "Scherp" (minder beelden per seconde, tekst blijft goed leesbaar; dat was het tot nu toe) of
   "Vloeiend" (meer beelden per seconde, wat minder scherp; beter voor games en video). De keuze wordt op dit toestel onthouden.
   Gedeeld door spraakkanalen (voice.js) en bellen (call.js). */
const KEY = 'inf.shareMode';
export const getMode = () => { try { return localStorage.getItem(KEY) === 'smooth' ? 'smooth' : 'sharp'; } catch { return 'sharp'; } };
export const setMode = (m) => { try { localStorage.setItem(KEY, m); } catch {} };

export const PROFILES = {
  sharp:  _ta({ fps: { ideal: 15, max: 30 }, hint: 'detail', pref: 'maintain-resolution', maxRate: 2500000, total: 5000000 }, 'hint'),
  smooth: _ta({ fps: { ideal: 60, max: 60 }, hint: 'motion', pref: 'maintain-framerate',  maxRate: 4000000, total: 8000000 }, 'hint')
};
export const profile = (mode) => PROFILES[mode] || PROFILES.sharp;
/** bitrate per verbinding (mesh: je stuurt het naar elke kijker) */
export const rateFor = (mode, viewers) => { const p = profile(mode); return Math.max(400000, Math.min(p.maxRate, Math.floor(p.total / Math.max(1, viewers)))); };
/** stelt de verzender in op deze modus (bitrate en wat de browser opoffert als het te zwaar wordt) */
export async function tuneSender(sender, mode, viewers) {
  if (!sender) return;
  try {
    const pr = sender.getParameters(); pr.encodings = pr.encodings && pr.encodings.length ? pr.encodings : [{}];
    pr.encodings[0].maxBitrate = rateFor(mode, viewers);
    pr.degradationPreference = profile(mode).pref;
    await sender.setParameters(pr);
  } catch {
    try { const pr = sender.getParameters(); pr.encodings = pr.encodings && pr.encodings.length ? pr.encodings : [{}]; pr.encodings[0].maxBitrate = rateFor(mode, viewers); await sender.setParameters(pr); } catch {}
  }
}

/** v0.32: past de kwaliteit van een LOPENDE stream aan. De track en de verzenders blijven dezelfde (geen nieuwe onderhandeling,
    geen replaceTrack), dus kijkers houden hun verbinding en hun beeld loopt gewoon door. Alleen framerate, bitrate en hint veranderen. */
export async function retuneLive(track, senders, mode, viewers) {
  const p = profile(mode);
  try { track.contentHint = p.hint; } catch {}
  try { await track.applyConstraints({ frameRate: p.fps }); } catch {}   // lukt niet overal; de bitrate hieronder werkt altijd
  for (const s of senders) await tuneSender(s, mode, viewers);
}

/** v0.32: wat wordt er nu gedeeld? Een browser laat een pagina geen lijst van vensters of schermen opvragen; dat overzicht is het
    keuzevenster van de browser zelf (zie captureScreen). Wel kan de pagina achteraf zien welke bron gekozen is. */
export function describeSource(track) {
  let ds = '', label = '';
  try { ds = (track.getSettings && track.getSettings().displaySurface) || ''; } catch {}
  try { label = (track.label || '').trim(); } catch {}
  const kind = ds === 'monitor' ? _t('Heel scherm') : ds === 'window' ? _t('Venster') : ds === 'browser' ? _t('Browsertabblad') : _t('Scherm');
  // sommige browsers geven alleen een algemene naam ("screen:0:0", "Screen 1"); dan tonen we alleen het soort
  const generic = !label || /^(screen|window|web-contents-media-stream|monitor)\b/i.test(label) || /^screen:\d/i.test(label);
  return { kind, name: generic ? '' : label, text: generic ? kind : kind + ': ' + label };
}

/** v0.33: welke modus staat er NU echt aan? Gelezen uit de werkelijke instellingen van de verzender(s) (degradationPreference) en,
    waar de browser dat niet laat zien, uit de contentHint van de track; niet uit wat we "bedoelden" in te stellen.
    Geeft 'sharp', 'smooth' of '' (onbekend/niet beschikbaar: dan tonen we niets). */
export function readActiveMode(track, senders) {
  for (const s of senders || []) {
    try {
      const dp = s && s.getParameters && s.getParameters().degradationPreference;
      if (dp === 'maintain-framerate') return 'smooth';
      if (dp === 'maintain-resolution') return 'sharp';
    } catch {}
  }
  try { if (track && track.contentHint === 'motion') return 'smooth'; if (track && track.contentHint === 'detail') return 'sharp'; } catch {}
  return '';
}
export const MODE_TEXT = _ta({ sharp: 'Scherp', smooth: 'Vloeiend' }, 'sharp', 'smooth');
// v2.4.0: korte uitleg voor het pijltje naast de deelknop (zie arrow-menu.js)
export const MODE_SUB = _ta({ sharp: 'Tekst blijft goed leesbaar', smooth: 'Tot 60 beelden per seconde' }, 'sharp', 'smooth');
const MODE_HINT = _ta({ sharp: 'De streamer gebruikt Scherp: minder beelden per seconde, tekst blijft leesbaar', smooth: 'De streamer gebruikt Vloeiend: meer beelden per seconde, wat minder scherp' }, 'sharp', 'smooth');
/** zet het kleine label "Scherp"/"Vloeiend" op een streamvlak (of haalt het weg als de modus onbekend is); werkt ter plekke, zonder iets
    opnieuw te tekenen en dus zonder het beeld te onderbreken. Ook voor elementen in het pop-outvenster. */
export function applyModeBadge(host, mode) {
  if (!host) return;
  let b = null; for (const k of host.children) if (k.classList.contains('vr-mode')) { b = k; break; }
  const nudge = () => { const m = host.querySelector(':scope > .cm'); if (m) { const bb = host.querySelector(':scope > .vr-mode'); m.style.setProperty('--cm-x', bb ? (bb.offsetWidth + 6) + 'px' : '0px'); } };   // v0.36: het muzieknootje staat naast dit label
  if (mode !== 'sharp' && mode !== 'smooth') { b?.remove(); nudge(); return; }
  if (!b) { b = host.ownerDocument.createElement('span'); b.className = 'vr-mode'; host.append(b); }
  if (b.dataset.mode === mode) return;
  b.dataset.mode = mode; b.textContent = MODE_TEXT[mode]; b.title = MODE_HINT[mode];
  nudge();
}

/** opent het keuzevenster van de browser (overzicht van schermen, vensters en tabbladen) en geeft de nieuwe stream terug;
    gooit NotAllowedError/AbortError als de gebruiker annuleert */
export async function captureScreen(mode) {
  const vid = { frameRate: profile(mode).fps };
  try {
    return await navigator.mediaDevices.getDisplayMedia({ video: vid, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false, restrictOwnAudio: true }, systemAudio: 'include' });
  } catch (e1) {
    if (e1 && (e1.name === 'NotAllowedError' || e1.name === 'AbortError')) throw e1;
    return await navigator.mediaDevices.getDisplayMedia({ video: vid, audio: false });   // deze browser kent geen geluid bij scherm delen
  }
}

/** laat de keuze zien (in het venster waar je klikte, ook het pop-outvenster); geeft 'sharp', 'smooth' of null (geannuleerd) terug */
export function askShareMode(doc = document, live = null) {
  return new Promise((resolve) => {
    const d = doc || document, cur = getMode();
    const el = (tag, cls, txt) => { const e = d.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    // v0.33: tijdens volledig scherm (echt of nep) hoort het venster IN het fullscreen-element: wat daarbuiten in <body> staat,
    // ligt achter de stream. Daar tonen we het als compact paneel zonder donkere achtergrond, zodat de stream zichtbaar blijft doorlopen.
    const fsEl = d.fullscreenElement || d.querySelector('.pfs'), inFs = !!fsEl && fsEl !== d.body;
    const back = el('div', 'shq-back' + (inFs ? ' in-fs' : '')), box = el('div', 'shq');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', _t('Kwaliteit van je scherm'));
    const done = (v) => { d.removeEventListener('keydown', onKey, true); back.remove(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
    const opt = (mode, title, sub) => {
      const b = el('button', 'shq-opt' + (cur === mode ? ' cur' : '')); b.type = 'button';
      b.append(el('b', '', title), el('small', '', sub));
      b.onclick = () => { setMode(mode); done(mode); };
      return b;
    };
    const cancel = el('button', 'ghost sm shq-x', live ? _t('Sluiten') : _t('Annuleren')); cancel.type = 'button'; cancel.onclick = () => done(null);
    const now = live && live.getSettings ? describeSource(live) : null;
    const srcBox = now ? el('div', 'shq-src') : null;
    if (srcBox) {
      const sw = el('button', 'ghost sm shq-sw', _t('Andere bron kiezen…')); sw.type = 'button'; sw.onclick = () => done('source');
      srcBox.append(el('small', '', _t('Je deelt nu')), el('b', '', now.text), sw);
    }
    // desktopapp op de Mac: het keuzevenster van macOS heeft geen vinkje voor geluid, dus kies je het hier
    const mac = !live && kanMacGeluid(), macRij = el('label', 'tog'); if (mac) { const c = el('input'), t = el('span', 'tog-text'); c.type = 'checkbox'; c.checked = wilMacGeluid(); c.onchange = () => zetMacGeluid(c.checked); t.append(el('b', '', _t('Geluid van je Mac meesturen')), el('small', '', _t('De anderen horen dan alles wat je Mac afspeelt, behalve Infinitum zelf. macOS vraagt de eerste keer of dat mag.'))); macRij.append(t, c, el('i')); }
    box.append(el('h3', '', live ? _t('Je stream beheren') : _t('Hoe wil je je scherm delen?')), ...(srcBox ? [srcBox] : []), ...(mac ? [macRij] : []),
      opt('sharp', _t('Scherp'), _t('Minder beelden per seconde, maar tekst en details blijven goed leesbaar. Goed voor presentaties, websites en werk.')),
      opt('smooth', _t('Vloeiend'), _t('Meer beelden per seconde (tot 60), wat minder scherp. Goed voor games en video.')),
      ...(mac ? [] : [el('small', 'shq-note', live ? _t('Je stream blijft gewoon doorlopen: kijkers houden hun verbinding en zien geen zwart of laadscherm. De browser toont zelf het overzicht van beschikbare schermen, vensters en tabbladen.') : _t('Het geluid van je scherm (of tabblad) wordt met iedereen in het gesprek gedeeld als je het aanvinkt in het venster van je browser.'))]), cancel);
    back.append(box); back.addEventListener('click', (e) => { if (e.target === back) done(null); });
    d.addEventListener('keydown', onKey, true);
    (inFs ? fsEl : d.body).append(back);
    // het paneel blijft niet hangen als het fullscreen-element verdwijnt (bijv. Escape in echt volledig scherm)
    const watch = () => { if (!back.isConnected) return; if (inFs && !fsEl.isConnected) done(null); };
    d.addEventListener('fullscreenchange', watch, { once: true });
    box.querySelector('.cur')?.focus({ preventScroll: true });
  });
}

// v1.2.3: melding als je scherm gedeeld wordt zonder geluid (browser, desktopapp op Windows of op de Mac)
export function noAudioNote() {
  const D = window.infinitumDesktop;
  const mac = /Mac/i.test(navigator.platform || '') || D?.platform === 'darwin';
  if (D && D.platform === 'darwin') {
    if (kanMacGeluid()) return wilMacGeluid() ? _t('Het geluid van je Mac meesturen lukt nu niet. Je beeld wordt wel gedeeld.') : _t('Je deelt zonder geluid.');
    return _t('Je deelt zonder geluid. Het geluid van je Mac kan mee vanaf versie 1.1.37 van de desktopapp (en macOS 14.2 of nieuwer).');
  }
  if (D) return _t('Je deelt zonder geluid. Wil je geluid meesturen, zet dan "Geluid van je computer delen" aan in het keuzevenster.');
  if (mac) return _t('Je deelt zonder geluid. Vink in het keuzevenster "geluid delen" aan. Lukt dat niet bij een venster of je hele scherm, kies dan een tabblad of gebruik de desktopapp.');
  return _t('Je deelt zonder geluid. Kies een tabblad (of heel scherm) en vink "geluid delen" aan om ook het geluid te delen.');
}
