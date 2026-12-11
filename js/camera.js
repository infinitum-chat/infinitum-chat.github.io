/* =====================  Camera in gesprekken en spraakkanalen (v2.3.1)  =====================
   Je camera gaat over een eigen (tweede) videoverbinding, naast die van scherm delen: zo kun je tegelijk je camera aan hebben en je scherm delen.
   Net als bij scherm delen bestaat die verbinding vanaf het begin (leeg), en wordt de camera er later alleen ingezet (replaceTrack),
   dus zonder opnieuw te onderhandelen. Hier staat wat bellen (call.js) en spraakkanalen (voice.js) allebei gebruiken. */

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
export const CAM_IC = {
  cam: svg('<path d="M15 10l5-3v10l-5-3"/><rect x="2" y="6" width="13" height="12" rx="2"/>'),
  camOff: svg('<path d="M15 10l5-3v10l-5-3"/><rect x="2" y="6" width="13" height="12" rx="2"/><path d="M3 3l18 18"/>')
};

export const canCam = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

// de camera openen (voorkant op een telefoon); gooit een fout met een Nederlandse uitleg
export async function openCam() {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 }, facingMode: 'user' } });
  } catch (e) {
    const n = e && e.name;
    throw new Error(n === 'NotAllowedError' || n === 'SecurityError' ? 'Je hebt geen toestemming gegeven voor je camera. Sta de camera toe in je browser (bij het slotje naast het adres).'
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'Er is geen camera gevonden.'
      : n === 'NotReadableError' ? 'Je camera wordt al door een ander programma gebruikt.'
      : 'De camera aanzetten is niet gelukt.');
  }
}

// hoeveel beeld per verbinding: met meer mensen (spraakkanaal: je stuurt naar iedereen apart) wat minder per persoon
export async function tuneCam(sender, n = 1) {
  if (!sender) return;
  try {
    const p = sender.getParameters();
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    p.encodings[0].maxBitrate = Math.max(250000, Math.round(1500000 / Math.max(1, n)));
    p.encodings[0].maxFramerate = 30;
    p.degradationPreference = 'balanced';
    await sender.setParameters(p);
  } catch {}
}

// het beeld van een camera: een <video> die blijft bestaan (zo wordt hij niet steeds even zwart bij opnieuw tekenen)
export function camVideo(h, self = false) {
  return h('video', { class: 'cam-v' + (self ? ' self' : ''), autoplay: true, playsinline: true, muted: true });
}
// een camerabeeld op zijn plek zetten (en weer laten spelen: een video die verhuist kan stilvallen)
export function showCam(box, v) {
  if (!box || !v) return;
  if (v.parentNode !== box) box.prepend(v);
  if (v.paused) v.play().catch(() => {});
}
