import { _t } from './i18n.js?v=1.0.115';
import { zsrect } from './zoom.js?v=1.2.21';
import { metMacGeluid } from './macgeluid.js?v=1.0.16';
/* Video's voor de Feed (pb366): opnemen, inkorten met een omslag, en kleiner maken. Alles gebeurt in de browser; de server krijgt een kant-en-klare mp4.
     opnemen(X, { max })          -> Promise<File|null>    camera met geluid, stopt vanzelf bij max seconden
     schermOpnemen(X)             -> Promise<File|null>    je scherm (computer), met geluid en als je wilt je microfoon. Mag langer dan een post: daarna kort je hem in
     inkorten(X, file, { max })   -> Promise<res|null>     res = { file, van, tot, geluid, omslag (jpg), src, w, h, d }
     verwerk(res, voortgang)      -> { klaar: Promise<{ blob, w, h }>, stop }   720p, H.264, het begin van het bestand vooraan zodat hij meteen speelt
   Het rekenwerk doet Mediabunny (js/fx/mediabunny.js, MPL-2.0), dat pas geladen wordt als iemand een video kiest. */
const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = { x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), flip: svg('<path d="M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4"/>'), geluid: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'), stil: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'), speel: svg('<path d="M8 5.500l11 6.500-11 6.500z" fill="currentColor"/>') };
const SCHERM = 300, KORT = 720, LANG = 1600, BIT = 2.4e6, MIN = 1;
let mb = null; const lib = () => (mb ||= import('./fx/mediabunny.js?v=1.0.0').catch((e) => { mb = null; throw e; }));
export const klok = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const kanMaken = () => typeof VideoDecoder === 'function' && typeof VideoEncoder === 'function';
export const kanOpnemen = () => kanMaken() && typeof MediaRecorder === 'function' && !!navigator.mediaDevices?.getUserMedia;
export const kanScherm = () => kanMaken() && typeof MediaRecorder === 'function' && !!navigator.mediaDevices?.getDisplayMedia;
export const isVideo = (f) => /^video\//.test(f?.type || '') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f?.name || '');
const NIET = () => _t('Deze video kan je apparaat niet lezen. Kies een andere, of neem hem opnieuw op.');

/* ---------- opnemen ---------- */
export function opnemen(X, o) {
  const { h } = X; return new Promise((klaar) => {
    let stream = null, rec = null, kant = X.isMobile ? 'environment' : 'user', t0 = 0, tik = 0, leeft = true, delen = [], weg = false;
    const video = h('video', { class: 'stk-video', autoplay: true, playsinline: true }), msg = h('p', { class: 'stk-cam-msg' }), tijd = h('span', { class: 'vid-tijd', hidden: true }), knop = h('button', { class: 'vid-op', type: 'button', 'aria-label': _t('Opnemen'), disabled: true, html: '<svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="40"/><circle cx="44" cy="44" r="40" pathLength="1"/></svg><i></i>' }), flip = h('button', { class: 'stk-cbtn lg', type: 'button', html: IC.flip, title: _t('Camera wisselen'), 'aria-label': _t('Camera wisselen') }), x = h('button', { class: 'stk-cbtn', type: 'button', html: IC.x, 'aria-label': _t('Sluiten') });
    video.muted = true; if (!X.isMobile) flip.style.visibility = 'hidden';
    const root = h('div', { class: 'stk-cam vid', role: 'dialog', 'aria-label': _t('Video opnemen') }, h('div', { class: 'stk-cam-top' }, x, h('b', { text: _t('Video') }), h('span', { class: 'stk-cspace' })), h('div', { class: 'stk-stage' + (X.isMobile ? '' : ' pc') }, video, tijd), msg, h('div', { class: 'stk-cam-bottom' }, h('span', { class: 'vid-max', text: _t('Tot {0} sec', o.max) }), knop, flip));
    const uit = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; }, dicht = (f) => { if (!leeft) return; leeft = false; clearInterval(tik); if (rec?.state === 'recording') { weg = true; rec.stop(); } uit(); document.removeEventListener('keydown', toets, true); document.removeEventListener('visibilitychange', zicht); root.remove(); klaar(f || null); };
    const toets = (e) => { if (e.key === 'Escape') { e.stopPropagation(); dicht(); } else if (e.key === ' ' && !e.repeat && document.activeElement !== knop && !knop.disabled) { e.preventDefault(); knop.click(); } }, zicht = () => { if (document.hidden && rec?.state === 'recording') rec.stop(); };
    const nee = (t) => { msg.textContent = t; video.hidden = true; knop.disabled = true; flip.disabled = true; };
    async function start() {
      uit(); knop.disabled = true; const beeld = X.isMobile ? { facingMode: { ideal: kant }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
      try { let s; try { s = await navigator.mediaDevices.getUserMedia({ video: beeld, audio: true }); } catch (e) { s = await navigator.mediaDevices.getUserMedia({ video: beeld, audio: false }); X.toast(_t('Ik kan je microfoon niet gebruiken. Je video krijgt dan geen geluid.')); } if (!leeft) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; }
      catch { nee(_t('Geen toegang tot de camera. Geef toestemming in je browser.')); return; }
      video.srcObject = stream; video.classList.toggle('mirror', kant === 'user'); await video.play().catch(() => {}); knop.disabled = false;
    }
    const begin = () => {
      const m = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)); delen = [];
      try { rec = new MediaRecorder(stream, { ...(m ? { mimeType: m } : {}), videoBitsPerSecond: 5e6 }); } catch { nee(_t('Opnemen lukt niet in deze browser. Kies een video van je apparaat.')); return; }
      rec.ondataavailable = (e) => { if (e.data?.size) delen.push(e.data); }; rec.onstop = () => { if (weg || !delen.length) return; const type = (rec.mimeType || m || 'video/mp4').split(';')[0]; dicht(new File(delen, 'opname.' + (type.includes('webm') ? 'webm' : 'mp4'), { type })); };
      rec.start(1000); t0 = performance.now(); root.classList.add('loopt'); flip.disabled = true; knop.setAttribute('aria-label', _t('Stoppen')); tijd.hidden = false; const verf = () => { const s = (performance.now() - t0) / 1000; tijd.textContent = klok(Math.floor(s)); knop.style.setProperty('--v', Math.min(1, s / o.max)); if (s >= o.max && rec.state === 'recording') { clearInterval(tik); rec.stop(); } }; verf(); tik = setInterval(verf, 100);
    };
    knop.onclick = () => { if (rec?.state === 'recording') { if (performance.now() - t0 < 700) return; clearInterval(tik); knop.disabled = true; rec.stop(); } else if (stream) begin(); };
    flip.onclick = () => { kant = kant === 'user' ? 'environment' : 'user'; start(); }; x.onclick = () => dicht(); document.addEventListener('keydown', toets, true); document.addEventListener('visibilitychange', zicht); document.body.append(root); start();
  });
}

/* ---------- je scherm opnemen ---------- */
let bezigS = false;
export function schermOpnemen(X) {
  const { h } = X; if (bezigS) return Promise.resolve(null); return new Promise((klaar) => {
    let door = false; const mic = h('input', { type: 'checkbox' }), err = h('p', { class: 'err', role: 'alert' }), go = h('button', { class: 'glow', type: 'button', text: _t('Kies je scherm') }); try { mic.checked = localStorage.getItem('inf-scherm-mic') === '1'; } catch { /* geen opslag */ }
    X.openDialog(h('h3', { text: _t('Scherm opnemen') }), h('div', { class: 'vid-scherm' }, h('p', { class: 'sub', text: _t('Neem een venster, een tabblad of je hele scherm op. Daarna kies je het stuk dat je wilt plaatsen.') }), h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: _t('Mijn stem ook opnemen') }), h('small', { text: _t('Met je microfoon.') })), mic, h('i')), err), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: X.closeDialog, text: _t('Annuleren') }), go)); X.bijSluiten(() => { if (!door) klaar(null); });
    go.onclick = async () => {
      go.disabled = true; err.textContent = ''; let s = null, m = null, ac = null; const vid = { frameRate: { ideal: 30, max: 30 }, width: { max: 1920 }, height: { max: 1080 } }; try { localStorage.setItem('inf-scherm-mic', mic.checked ? '1' : '0'); } catch { /* geen opslag */ }
      try { try { s = await navigator.mediaDevices.getDisplayMedia({ video: vid, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false }, systemAudio: 'include', surfaceSwitching: 'include', selfBrowserSurface: 'include' }); } catch (e) { if (e?.name === 'NotAllowedError' || e?.name === 'AbortError') throw e; s = await navigator.mediaDevices.getDisplayMedia({ video: vid }); } }
      catch (e) { go.disabled = false; if (e?.name !== 'NotAllowedError' && e?.name !== 'AbortError') err.textContent = _t('Je scherm opnemen lukt niet in deze browser.'); return; }
      s = await metMacGeluid(s, X); const uit = () => { for (const x of [s, m]) x?.getTracks().forEach((t) => t.stop()); ac?.close().catch(() => {}); };
      if (!go.isConnected) { uit(); return; } if (mic.checked) try { m = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { X.toast(_t('Ik kan je microfoon niet gebruiken. Je stem komt er niet bij.')); }
      const beeld = s.getVideoTracks()[0], gl = [...s.getAudioTracks(), ...(m?.getAudioTracks() || [])]; let spoor = gl[0] || null;
      if (gl.length > 1) try { ac = new AudioContext(); const d = ac.createMediaStreamDestination(); for (const t of gl) ac.createMediaStreamSource(new MediaStream([t])).connect(d); ac.resume().catch(() => {}); spoor = d.stream.getAudioTracks()[0]; } catch { spoor = gl[0]; }
      const type = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)), delen = []; let rec = null, t0 = 0, tik = 0, over = false;
      try { rec = new MediaRecorder(new MediaStream([beeld, spoor].filter(Boolean)), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 8e6 }); } catch { uit(); go.disabled = false; err.textContent = _t('Je scherm opnemen lukt niet in deze browser.'); return; }
      const stop = () => { if (rec.state === 'recording') rec.stop(); }, tijd = h('time', { text: '0:00' }), pil = h('div', { class: 'vid-pil', role: 'status' }, h('i'), h('span', { text: _t('Je scherm wordt opgenomen') }), tijd, h('button', { type: 'button', text: _t('Stoppen'), onclick: stop }));
      const verf = () => { const n = (performance.now() - t0) / 1000; tijd.textContent = klok(Math.floor(n)); if (n >= SCHERM && !over) { over = true; X.toast(_t('Een opname duurt hooguit {0} minuten. Kies nu het stuk dat je wilt.', SCHERM / 60)); stop(); } };
      // op de achtergrond lopen tellers trager; de stukjes van de opname komen wel gewoon binnen
      rec.ondataavailable = (e) => { if (e.data?.size) delen.push(e.data); if (rec.state === 'recording') verf(); }; beeld.addEventListener('ended', stop);
      rec.onstop = () => { bezigS = false; clearInterval(tik); uit(); pil.remove(); try { window.focus(); } catch { /* mag niet */ } const soort = (rec.mimeType || type || 'video/webm').split(';')[0]; klaar(delen.length ? new File(delen, 'scherm.' + (soort.includes('mp4') ? 'mp4' : 'webm'), { type: soort }) : null); }; rec.onerror = () => { X.toast(_t('De opname is gestopt.')); stop(); };
      door = true; bezigS = true; X.closeDialog(); rec.start(1000); t0 = performance.now(); document.body.append(pil); tik = setInterval(verf, 250);
    };
  });
}

/* ---------- lezen ---------- */
async function open(file) {
  const L = await lib(), input = new L.Input({ source: new L.BlobSource(file), formats: [L.MP4, L.QTFF, L.WEBM, L.MATROSKA] }), v = await input.getPrimaryVideoTrack(); if (!v || !(await v.canDecode())) { input.dispose?.(); throw new Error(NIET()); }
  const a = await input.getPrimaryAudioTrack().catch(() => null); return { L, input, v, a, w: v.displayWidth, h: v.displayHeight, d: await input.computeDuration() };
}

/* ---------- inkorten en een omslag kiezen ---------- */
export function inkorten(X, file, o) {
  const { h } = X; return new Promise((klaar) => {
    let q = null, d = 0, van = 0, tot = 0, oms = 0, zelf = false, geluid = true, modus = 'kort', sleep = null, leeft = true, wil = null, buiten = false; const src = URL.createObjectURL(file);
    const video = h('video', { class: 'vid-beeld', playsinline: true, src, preload: 'auto' }), speel = h('button', { class: 'vid-speel', type: 'button', html: IC.speel, 'aria-label': _t('Afspelen'), hidden: true }), wacht = h('span', { class: 'fd-draai' }), err = h('p', { class: 'err', role: 'alert' }), verder = h('button', { class: 'glow', type: 'button', text: _t('Verder'), disabled: true }), uitleg = h('p', { class: 'vid-uit' });
    const film = h('canvas'), greep = (cls, l) => h('button', { class: 'vid-gr ' + cls, type: 'button', role: 'slider', 'aria-label': l }), gv = greep('l', _t('Begin')), gt = greep('r', _t('Einde')), go = greep('o', _t('Omslag')), nu = h('i', { class: 'vid-nu' }), raam = h('div', { class: 'vid-raam' }, gv, gt), strook = h('div', { class: 'vid-strook' }, film, h('i', { class: 'vid-dof l' }), h('i', { class: 'vid-dof r' }), raam, nu, go);
    const seg = h('div', { class: 'mk-seg vid-seg', role: 'tablist' }), gl = h('button', { class: 'stk-cbtn', type: 'button' }), x = h('button', { class: 'stk-cbtn', type: 'button', html: IC.x, 'aria-label': _t('Sluiten') });
    const el = h('dialog', { class: 'stk-cam vid vid-kort', 'aria-label': _t('Video inkorten') }, h('div', { class: 'stk-cam-top' }, x, h('b', { text: _t('Video') }), gl), h('div', { class: 'vid-stage' }, video, speel, wacht), h('div', { class: 'vid-ond' }, seg, strook, uitleg, err, h('div', { class: 'vid-knop' }, verder)));
    const dicht = (r) => { if (!leeft) return; leeft = false; clearInterval(tik); ro.disconnect(); video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(src); q?.input.dispose?.(); el.remove(); klaar(r || null); };
    const pct = (t) => (d ? t / d * 100 : 0) + '%', zoek = (t) => { wil = Math.min(d - .05, Math.max(0, t)); if (!video.seeking) { video.currentTime = wil; wil = null; } }; video.addEventListener('seeked', () => { if (wil !== null) { video.currentTime = wil; wil = null; } });
    const loop = () => { if (modus !== 'kort' || !d) return; if (!buiten && (video.currentTime < van - .1 || video.currentTime >= tot)) video.currentTime = van; video.play().catch(() => { speel.hidden = false; }); };
    // tikken op de balk: meteen naar dat stukje. Naast het gekozen stuk kan ook, dan kijk je daar even zonder dat je keuze verandert (buiten)
    const spring = (t) => { t = Math.min(d - .05, Math.max(0, t)); buiten = t < van || t >= tot - .04; zoek(t); loop(); };
    const verf = () => {
      strook.style.setProperty('--va', pct(van)); strook.style.setProperty('--vb', pct(tot)); strook.style.setProperty('--vo', pct(oms)); strook.classList.toggle('om', modus === 'omslag'); strook.classList.toggle('heel', tot - van >= d - .2); uitleg.textContent = !d ? '' : modus === 'omslag' ? _t('Sleep naar het beeld dat mensen eerst zien.') : d > o.max + .5 ? _t('{0} van hooguit {1}. Sleep om het stuk te kiezen.', klok(tot - van), klok(o.max)) : klok(tot - van);
      for (const [g, t] of [[gv, van], [gt, tot], [go, oms]]) { g.setAttribute('aria-valuemin', 0); g.setAttribute('aria-valuemax', Math.round(d)); g.setAttribute('aria-valuenow', Math.round(t)); g.setAttribute('aria-valuetext', klok(t)); }
      seg.replaceChildren(...[['kort', _t('Inkorten')], ['omslag', _t('Omslag')]].map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(modus === k), class: modus === k ? 'aan' : '', text: t, onclick: () => { if (modus === k) return; modus = k; buiten = false; verf(); if (k === 'omslag') { video.pause(); speel.hidden = true; zoek(oms); } else loop(); } })));
      gl.innerHTML = geluid ? IC.geluid : IC.stil; gl.title = geluid ? _t('Geluid uitzetten') : _t('Geluid aanzetten'); gl.setAttribute('aria-label', gl.title); gl.hidden = !q?.a; video.muted = !geluid;
    };
    // een greep verzetten; past het stuk niet meer, dan schuift de andere kant mee
    const zet = (g, t) => {
      buiten = false; t = Math.min(d, Math.max(0, t)); const m = Math.min(o.max, d), kl = Math.min(MIN, d);
      if (g === 'l') { van = Math.min(t, d - kl); if (tot - van > m) tot = van + m; if (tot - van < kl) tot = van + kl; } else if (g === 'r') { tot = Math.max(t, kl); if (tot - van > m) van = tot - m; if (tot - van < kl) van = tot - kl; } else if (g === 'mid') { const n = tot - van; van = Math.min(d - n, t); tot = van + n; } else { oms = Math.min(tot - .05, Math.max(van, t)); zelf = true; }
      if (!zelf) oms = van + Math.min(1, (tot - van) * .1); else oms = Math.min(tot - .05, Math.max(van, oms)); verf(); zoek(g === 'o' ? oms : g === 'r' ? tot - .05 : van);
    };
    strook.addEventListener('pointerdown', (e) => {
      if (!d) return; const r = zsrect(strook), t = (e.clientX - r.left) / r.width * d, px = (s) => Math.abs(s - t) / d * r.width; video.pause(); let g = 'o';
      if (modus === 'kort') { const l = px(van), rr = px(tot); g = Math.min(l, rr) < Math.min(30, (tot - van) / d * r.width / 3) || t < van || t > tot ? (l < rr ? 'l' : 'r') : tot - van >= d - .2 ? 'zoek' : 'mid'; } sleep = { id: e.pointerId, g, x: e.clientX, tik: modus === 'kort' && !(t < van && px(van) < 18) && !(t > tot && px(tot) < 18) ? t : null, af: g === 'mid' ? t - van : 0, r }; strook.setPointerCapture?.(e.pointerId); e.preventDefault(); (g === 'l' ? gv : g === 'r' ? gt : g === 'o' ? go : strook).focus?.({ preventScroll: true }); if (g === 'o') zet('o', t);
    });
    strook.addEventListener('pointermove', (e) => { if (sleep?.id !== e.pointerId) return; if (sleep.g !== 'o' && !sleep.ver) { if (Math.abs(e.clientX - sleep.x) < 5) return; sleep.ver = true; } const t = (e.clientX - sleep.r.left) / sleep.r.width * d; if (sleep.g === 'zoek') zoek(t); else zet(sleep.g, t - sleep.af); }); const los = (e) => { if (sleep?.id !== e.pointerId) return; const { g, tik: t, ver } = sleep; sleep = null; if (g === 'zoek' && ver) loop(); else if (!ver && t !== null && e.type === 'pointerup') spring(t); else if (g !== 'o') { buiten = false; video.currentTime = g === 'r' ? Math.max(van, tot - 1.5) : van; loop(); } }; strook.addEventListener('pointerup', los); strook.addEventListener('pointercancel', los);
    for (const [g, k] of [[gv, 'l'], [gt, 'r'], [go, 'o']]) g.addEventListener('keydown', (e) => { const s = { ArrowLeft: -.5, ArrowDown: -.5, ArrowRight: .5, ArrowUp: .5 }[e.key]; if (!s || !d) return; e.preventDefault(); video.pause(); zet(k, (k === 'l' ? van : k === 'r' ? tot : oms) + s); });
    const tik = setInterval(() => { const t = wil ?? video.currentTime; if (buiten && !video.seeking && t >= van && t < tot - .04) buiten = false; if (modus === 'kort' && !sleep && d && !video.paused && !video.seeking && t >= (buiten ? d : tot) - .04) { buiten = false; video.currentTime = van; video.play().catch(() => {}); } nu.style.left = pct(t); nu.hidden = modus !== 'kort' || (!!sleep?.ver && sleep.g !== 'zoek'); }, 60); video.addEventListener('ended', () => { if (modus !== 'kort' || !d || sleep) return; buiten = false; video.currentTime = van; loop(); });
    video.addEventListener('click', () => { if (modus !== 'kort') return; if (video.paused) loop(); else { video.pause(); speel.hidden = false; } }); video.addEventListener('playing', () => { speel.hidden = true; }); speel.onclick = () => { speel.hidden = true; loop(); };
    gl.onclick = () => { geluid = !geluid; verf(); }; x.onclick = () => dicht(); el.addEventListener('cancel', (e) => { e.preventDefault(); dicht(); }); el.addEventListener('close', () => dicht());
    const stukjes = async () => { const r = strook.getBoundingClientRect(), W = Math.max(200, Math.round(r.width * 1.5)), H = 84, n = Math.min(16, Math.max(5, Math.ceil(W / Math.max(48, H * Math.min(1.6, q.w / q.h))))), w = W / n; film.width = W; film.height = H; const g = film.getContext('2d'), sink = new q.L.CanvasSink(q.v, { width: Math.ceil(w), height: H, fit: 'cover', poolSize: 2 }); let i = 0; for await (const c of sink.canvasesAtTimestamps(Array.from({ length: n }, (_, k) => Math.min(d - .05, (k + .5) * d / n)))) { if (!leeft) return; if (c) g.drawImage(c.canvas, i * w, 0, w, H); i++; } };
    verder.onclick = async () => {
      verder.disabled = true; verder.textContent = _t('Bezig…'); err.textContent = ''; video.pause();
      try { const m = maten(q.w, q.h), sink = new q.L.CanvasSink(q.v, { width: m.w, height: m.h, fit: 'fill' }), c = (await sink.getCanvas(oms)) || (await sink.getCanvas(van)); if (!c) throw new Error(NIET()); const k = document.createElement('canvas'); k.width = m.w; k.height = m.h; k.getContext('2d').drawImage(c.canvas, 0, 0, m.w, m.h); const omslag = await new Promise((r) => k.toBlob(r, 'image/jpeg', .86)); dicht({ file, van, tot, geluid: geluid && !!q.a, omslag, src: URL.createObjectURL(omslag), ...m, d: tot - van }); }
      catch (e) { err.textContent = e?.message || NIET(); verder.disabled = false; verder.textContent = _t('Verder'); }
    };
    const ro = new ResizeObserver(() => {}); document.body.append(el); el.showModal(); verf(); verder.focus({ preventScroll: true });
    video.addEventListener('loadedmetadata', () => { if (!isFinite(video.duration)) { const t = () => { video.removeEventListener('durationchange', t); video.currentTime = 0; }; video.addEventListener('durationchange', t); video.currentTime = 1e9; } }, { once: true });
    (async () => {
      try { q = await open(file); } catch (e) { wacht.remove(); err.textContent = kanMaken() ? NIET() : _t('Je browser kan geen video’s maken. Werk hem bij, of gebruik een andere browser.'); return; }
      if (!leeft) { q.input.dispose?.(); return; } if (!(q.d > .3)) { wacht.remove(); err.textContent = NIET(); return; } d = q.d; tot = Math.min(d, o.max); oms = van + Math.min(1, (tot - van) * .1); wacht.remove(); verder.disabled = false; verf(); loop(); stukjes().catch(() => {});
    })();
  });
}
// kortste kant 720, langste hooguit 1600, altijd even getallen (dat wil H.264)
function maten(w, h) { const k = Math.min(1, KORT / Math.min(w, h), LANG / Math.max(w, h)), e = (x) => Math.max(2, Math.round(x * k / 2) * 2); return { w: e(w), h: e(h) }; }

/* ---------- kleiner maken ---------- */
export function verwerk(r, voortgang) {
  let conv = null, stop = false; const klaar = (async () => {
    const q = await open(r.file); try {
      const { L } = q, begin = r.van < .05, fps = await q.v.computePacketStats(120).then((s) => s.averagePacketRate, () => 30), bps = r.file.size * 8 / Math.max(1, q.d), avc = q.v.codec === 'avc', zelfde = r.w === q.w && r.h === q.h, licht = avc && begin && zelfde && fps < 32 && bps < 3.4e6 && !q.v.rotation;
      const codec = (await L.canEncodeVideo('avc', { width: r.w, height: r.h, bitrate: BIT })) ? 'avc' : (await L.canEncodeVideo('vp9', { width: r.w, height: r.h, bitrate: BIT })) ? 'vp9' : ''; if (!codec && !licht) throw new Error(_t('Je browser kan geen video’s maken. Werk hem bij, of gebruik een andere browser.'));
      const klank = r.geluid && q.a ? ((await L.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })) ? 'aac' : 'opus') : '', target = new L.BufferTarget(), output = new L.Output({ format: new L.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
      conv = await L.Conversion.init({ input: q.input, output, tracks: 'primary', showWarnings: false, trim: { start: r.van, end: r.tot }, tags: {},
        video: licht ? { allowTransformationMetadata: false } : { width: r.w, height: r.h, fit: 'fill', codec, bitrate: Math.round(BIT * Math.max(.35, Math.min(1.25, r.w * r.h / (720 * 1280)))), keyFrameInterval: 2, allowTransformationMetadata: false, forceTranscode: true, ...(fps > 32 ? { frameRate: 30 } : {}) },
        audio: klank ? (q.a.codec === 'aac' ? {} : { codec: klank, bitrate: 128e3 }) : { discard: true } });
      if (stop) throw Object.assign(new Error('stop'), { aborted: true }); if (!conv.isValid || !conv.utilizedTracks?.some((t) => t.type === 'video')) throw new Error(NIET());
      conv.onProgress = (v) => voortgang?.(Math.min(1, v)); await conv.execute(); if (stop || !target.buffer) throw Object.assign(new Error('stop'), { aborted: true }); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), w: r.w, h: r.h, codec, snel: licht };
    } catch (e) { if (stop) throw Object.assign(new Error('stop'), { aborted: true }); throw e?.name && e.name !== 'Error' ? new Error(NIET()) : e; } finally { q.input.dispose?.(); }
  })(); return { klaar, stop: () => { stop = true; conv?.cancel().catch(() => {}); } };
}
