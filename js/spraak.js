/* Spraakberichten (v2.2.272, server: pb327, lib/files170.js punt 5). Opnemen kan met Prime; luisteren mag iedereen die het bericht ziet.
   - opnemen: staat de typbalk leeg, dan is de verstuurknop een microfoon (styles.css, .sp-mic). Tijdens de opname komt er een balk op de plek van de typbalk:
     weggooien, stoppen en terugluisteren, of meteen versturen. Hooguit 5 minuten
   - ga je weg uit de chat of begint er een gesprek, dan stopt de opname en blijft hij klaarstaan tot je terug bent
   - het bericht is een gewoon bestand (POST /api/chat-file) met daarbij de lengte en het golfje. Een oudere app ziet het als geluidsbestand */
import { _t, _x } from './i18n.js?v=1.0.121';
import { ZM } from './zoom.js?v=1.2.21';
import { openMic } from './audio-fx.js?v=1.3.110';

const MAX = 300000, KORT = 600, STREEP = 48, TEKENS = '0123456789abcdefghijklmnopqrstuv', SNEL = [1, 1.5, 2], SK = 'inf.spraakSnel';
/* mp4 eerst: dat speelt elk toestel af, ook een oudere iPhone. Firefox en sommige computers kunnen dat niet maken; die nemen webm of ogg */
const SOORT = [['audio/mp4;codecs=mp4a.40.2', 'm4a'], ['audio/webm;codecs=opus', 'webm'], ['audio/ogg;codecs=opus', 'ogg'], ['audio/mp4', 'm4a'], ['audio/webm', 'webm']];
const snelheid = () => { try { const v = +localStorage.getItem(SK); return SNEL.includes(v) ? v : 1; } catch { return 1; } };
const klok = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* metingen [tijd, 0-1] -> 48 streepjes als tekst. De hardste is altijd vol, zodat zacht praten ook te zien is */
export function golf(l, dur) {
  const vak = Array(STREEP).fill(0); for (const [t, v] of l) { const i = Math.min(STREEP - 1, Math.floor(t / Math.max(1, dur) * STREEP)); if (v > vak[i]) vak[i] = v; }
  for (let i = 1; i < STREEP; i++) if (!vak[i] && !l.some(([t]) => Math.floor(t / Math.max(1, dur) * STREEP) === i)) vak[i] = vak[i - 1];   // heel kort: een vak zonder meting neemt zijn buur over
  const top = Math.max(.12, ...vak); return vak.map((v) => TEKENS[Math.round(Math.min(1, v / top) * 31)]).join('');
}
const streepjes = (w) => { const l = [...(/^[0-9a-v]{8,64}$/.test(w || '') ? w : '8'.repeat(STREEP))].map((c) => TEKENS.indexOf(c) / 31); return `<svg viewBox="0 0 ${l.length * 4} 32" preserveAspectRatio="none" aria-hidden="true"><path d="${l.map((v, i) => { const x = i * 4 + 2, y = 1.5 + v * 12.5; return `M${x} ${(16 - y).toFixed(1)}V${(16 + y).toFixed(1)}`; }).join('')}"/></svg>`; };

export function maakSpraak(X) {
  const { h, I, toast } = X; let R = null;   // R: de opname die nu loopt of klaarstaat

  /* ---------- afspelen ---------- */
  function speler(src, dur, wave) {
    const au = h('audio', { preload: 'none', src }), sec = Math.max(.1, (+dur || 0) / 1000); let raf = 0, wil = null;
    const knop = h('button', { class: 'fa-play', type: 'button' }), tijd = h('small', { class: 'sp-tijd' }), snel = h('button', { class: 'sp-snel', type: 'button', title: _t('Snelheid') });
    const balk = h('div', { class: 'sp-golf', role: 'slider', tabindex: 0, 'aria-label': _t('Positie'), 'aria-valuemin': 0, 'aria-valuemax': 100, html: streepjes(wave) + streepjes(wave) }), over = balk.lastElementChild;
    const nu = () => (wil ?? au.currentTime) || 0;
    const verf = () => { const p = Math.min(1, nu() / sec); over.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`; balk.setAttribute('aria-valuenow', Math.round(p * 100)); tijd.textContent = klok((nu() > 0 || !au.paused ? Math.min(sec, nu()) : sec) * 1000); };
    const loop = () => { verf(); if (!au.paused) raf = requestAnimationFrame(loop); };
    const stand = (aan) => { const t = aan ? _t('Pauzeren') : _t('Afspelen'); knop.innerHTML = aan ? X.pauze : X.speel; knop.title = t; knop.setAttribute('aria-label', t + ': ' + _t('Spraakbericht')); el.classList.toggle('on', aan); cancelAnimationFrame(raf); if (aan) loop(); else verf(); };
    const tempo = () => { const v = snelheid(); au.defaultPlaybackRate = v; au.playbackRate = v; snel.textContent = String(v).replace('.', X.komma()) + '×'; snel.setAttribute('aria-label', _t('Snelheid') + ': ' + v + '×'); };
    const naar = (t) => { t = Math.min(sec - .05, Math.max(0, t)); if (au.readyState < 1) wil = t; else { try { au.currentTime = t; } catch { wil = t; } } verf(); };
    knop.onclick = (e) => { e.stopPropagation(); if (!au.paused) { au.pause(); return; } X.solo(au); tempo(); au.play().catch((f) => { if (f?.name !== 'AbortError') stuk(); }); };
    snel.onclick = (e) => { e.stopPropagation(); const v = SNEL[(SNEL.indexOf(snelheid()) + 1) % SNEL.length]; try { localStorage.setItem(SK, String(v)); } catch { /* privé */ } document.querySelectorAll('.spraak').forEach((x) => x._tempo?.()); tempo(); };
    const stuk = () => { if (el.classList.contains('bad')) return; el.classList.add('bad'); stand(false); tijd.textContent = _t('Kan niet afspelen'); };
    const wijs = (e) => { const r = balk.getBoundingClientRect(); if (r.width) naar((e.clientX - r.left) / r.width * sec); };
    balk.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button) return; wijs(e); try { balk.setPointerCapture(e.pointerId); } catch { /* al los */ } const uit = () => { for (const n of ['pointerup', 'pointercancel']) balk.removeEventListener(n, uit); balk.removeEventListener('pointermove', wijs); }; balk.addEventListener('pointermove', wijs); for (const n of ['pointerup', 'pointercancel']) balk.addEventListener(n, uit); });
    balk.addEventListener('keydown', (e) => { const d = { ArrowRight: 3, ArrowUp: 3, ArrowLeft: -3, ArrowDown: -3 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); naar(nu() + d); } });
    au.addEventListener('loadedmetadata', () => { if (wil !== null) { const t = wil; wil = null; au.currentTime = t; } }); au.addEventListener('play', () => stand(true)); au.addEventListener('pause', () => stand(false)); au.addEventListener('seeked', verf);
    au.addEventListener('ended', () => { au.currentTime = 0; stand(false); }); au.addEventListener('error', stuk);
    const el = h('div', { class: 'spraak fc-media', onclick: (e) => e.stopPropagation() }, au, knop, h('div', { class: 'sp-mid' }, balk, h('div', { class: 'sp-rij' }, tijd, h('span', { class: 'sp-gat' }), snel, X.volume(au)))); el._tempo = tempo; el._stop = () => au.pause();
    tempo(); stand(false); return el;
  }
  /* het kaartje in de chat; X.bewaar houdt dezelfde speler vast, want de chat tekent de berichten steeds opnieuw */
  function kaart(f, u, weg, over) {
    if (!u) return h('div', { class: 'file-card spraak-kaart gone' }, h('span', { class: 'fc-ic', html: I.mic }), h('div', { class: 'fc-txt' }, h('b', { text: _t('Spraakbericht') }), h('small', { text: weg })));
    return h('div', { class: 'file-card spraak-kaart', title: over.tekst }, X.bewaar('s:' + u, () => speler(u, f.dur, f.wave)), over.kort ? h('small', { class: 'sp-over', text: over.tekst }) : null);
  }

  /* ---------- opnemen ---------- */
  const sleutel = (c) => c && [X.ik(), c.type, c.id, c.cid || ''].join(':'), knopje = (cls, icoon, t, doe) => h('button', { class: cls, type: 'button', title: t, 'aria-label': t, html: icoon, onclick: doe });
  function start() {
    const c = X.chat(); if (!c) return; if (!X.mag()) { X.upgrade(); return; } if (R && sleutel(R.c) === sleutel(c)) return;
    if (document.querySelector('#msgInput')?.disabled) { toast(_t('Je mag hier geen berichten sturen.')); return; } if (c.editing) { toast(_t('Je bewerkt een bericht. Rond dat eerst af.')); return; }
    if (X.bezet()) { toast(_t('Je zit in een gesprek. Hang eerst op om een spraakbericht op te nemen.')); return; }
    if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) { toast(_t('Deze browser kan geen spraakberichten opnemen.')); return; }
    weg(); X.solo(null); R = { c, st: 'start', l: [], dur: 0 }; toon(); neem(R);
  }
  async function neem(r) {
    try { r.mic = await openMic(); } catch (e) { if (R === r) { weg(); toast(e?.message || _t('De microfoon kon niet worden gestart.')); } return; }
    if (R !== r) { r.mic.stop(); return; }
    for (const [t, ext] of SOORT) { if (!MediaRecorder.isTypeSupported?.(t)) continue; try { const m = new MediaRecorder(r.mic.stream, { mimeType: t, audioBitsPerSecond: 48000 }); m.start(); r.rec = m; r.ext = ext; r.type = t.split(';')[0]; break; } catch { /* volgende soort */ } }
    if (!r.rec) { weg(); toast(_t('Deze browser kan geen spraakberichten opnemen.')); return; }
    const delen = []; r.rec.ondataavailable = (e) => { if (e.data?.size) delen.push(e.data); }; r.van = performance.now();
    r.af = new Promise((klaar) => { r.rec.onstop = () => { if (!r.dur) r.dur = performance.now() - r.van; los(r); if (R === r) { r.blob = new Blob(delen, { type: r.type }); r.wave = golf(r.l, r.dur); if (r.st === 'op') { r.st = 'klaar'; toon(); } } klaar(); }; });
    try { r.ac = new (window.AudioContext || window.webkitAudioContext)(); r.an = r.ac.createAnalyser(); r.an.fftSize = 1024; r.bron = r.ac.createMediaStreamSource(r.mic.stream); r.bron.connect(r.an); r.buf = new Float32Array(1024); r.ac.resume().catch(() => {}); } catch { r.an = null; }
    r.st = 'op'; toon(); r.iv = setInterval(() => tik(r), 50);
  }
  function tik(r) {
    if (R !== r || r.st !== 'op') return; const t = performance.now() - r.van; let v = 0;
    if (r.an && r.ac?.state === 'running') { r.an.getFloatTimeDomainData(r.buf); let s = 0; for (const x of r.buf) s += x * x; s = Math.sqrt(s / r.buf.length); if (s > 0) r.leeft = true; v = Math.min(1, Math.max(0, (20 * Math.log10(s || 1e-9) + 52) / 40)); }
    r.l.push([t, v]); if (r.tijd) r.tijd.textContent = klok(t); teken(r);
    if (t > 3000 && !r.leeft && r.ac?.state === 'running' && !r.stilte) { r.stilte = true; toast(_t('Er komt geen geluid uit je microfoon. Kijk of hij aanstaat.')); }
    if (t >= MAX) { stop(r); toast(_t('Een spraakbericht mag hooguit 5 minuten duren.')); return; }
    if (X.bezet()) { stop(r); toast(_t('Je opname is gestopt omdat je nu belt. Hij staat klaar in de chat.')); return; }
    if (r.balk?.getClientRects().length) r.uit = 0; else if ((r.uit = r.uit || t) < t - 400) { stop(r); toast(_t('Je opname is gestopt. Ga terug naar de chat om hem te versturen.')); }
  }
  function teken(r) {   // de laatste paar seconden als streepjes, nieuwste rechts
    const c = r.doek; if (!c?.isConnected) return; const d = Math.min(3, (devicePixelRatio || 1) * (ZM.z || 1)), b = c.clientWidth, hg = c.clientHeight; if (!b) return; if (c.width !== Math.round(b * d) || c.height !== Math.round(hg * d)) { c.width = Math.round(b * d); c.height = Math.round(hg * d); r.kleur = getComputedStyle(c).color; }
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, b, hg); g.strokeStyle = r.kleur; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath();
    for (let x = b - 2, i = r.l.length - 1; x > 1; x -= 4.5, i--) { const v = i >= 0 ? r.l[i][1] : 0, y = Math.max(.6, v * (hg / 2 - 2)); g.moveTo(x, hg / 2 - y); g.lineTo(x, hg / 2 + y); } g.stroke();
  }
  function los(r) { clearInterval(r.iv); try { r.bron?.disconnect(); } catch { /* al los */ } r.ac?.close().catch(() => {}); r.ac = r.an = null; try { r.mic?.stop(); } catch { /* al uit */ } r.mic = null; }
  function stop(r = R) { if (!r || r.st !== 'op') return r?.af; if (!r.dur) r.dur = Math.min(MAX, performance.now() - r.van); clearInterval(r.iv); if (r.rec.state !== 'inactive') r.rec.stop(); return r.af; }
  function weg() { const r = R; if (!r) return; R = null; r.speler?._stop(); r.up?.abort(); if (r.rec && r.rec.state !== 'inactive') { try { r.rec.stop(); } catch { /* al uit */ } } los(r); if (r.url) URL.revokeObjectURL(r.url); dicht(r); }
  function dicht(r) { const c = r.balk?.parentElement; r.balk?.remove(); r.balk = null; c?.classList.remove('neemt-op'); }
  async function stuur() {
    const r = R; if (!r || r.st === 'start' || r.st === 'stuurt') return; const was = r.st; if (was === 'op') { r.st = 'stop'; if (!r.dur) r.dur = Math.min(MAX, performance.now() - r.van); clearInterval(r.iv); if (r.rec.state !== 'inactive') r.rec.stop(); await r.af; if (R !== r) return; } if (was === 'stop') return;
    if (r.dur < KORT || !r.blob?.size) { weg(); toast(_t('Dat was te kort. Neem je spraakbericht opnieuw op.')); return; }
    r.st = 'stuurt'; r.p = 0; toon();
    try {
      r.up = X.upload(r.c, r.blob, 'spraak.' + r.ext, { voice: '1', dur: String(Math.round(r.dur)), wave: r.wave }, (p) => { r.p = p; if (r.voort) r.voort.style.transform = `scaleX(${p})`; });
      const j = await r.up.promise; r.up = null; if (R !== r) return; await X.stuur(r.c, j); if (R === r) weg();
    } catch (e) { r.up = null; if (R !== r || e?.aborted) return; r.st = 'klaar'; toon(); toast(_x(e?.message) || _t('Dat lukte niet.')); }
  }
  /* de balk op de plek van de typbalk (alleen in de chat waar je opneemt) */
  function toon() {
    const r = R, c = document.querySelector('#main > .composer'); if (!r || !c || sleutel(X.chat()) !== sleutel(r.c)) return;
    r.speler?._stop(); r.speler = r.tijd = r.doek = r.voort = null; dicht(r); let mid, extra = null; const op = r.st === 'op' || r.st === 'stop';
    if (r.st === 'start') mid = [h('span', { class: 'sp-wacht', text: _t('Microfoon starten…') })];
    else if (op) { r.tijd = h('b', { class: 'sp-tijd', role: 'timer', text: klok(performance.now() - r.van) }); r.doek = h('canvas', { class: 'sp-live', 'aria-hidden': 'true' }); mid = [h('i', { class: 'sp-stip', 'aria-hidden': 'true' }), r.tijd, r.doek]; extra = knopje('icon-btn attach sp-stop', X.stop, _t('Stoppen en terugluisteren'), () => stop()); }
    else if (r.st === 'klaar') { r.url = r.url || URL.createObjectURL(r.blob); r.speler = speler(r.url, r.dur, r.wave); mid = [r.speler]; }
    else { r.voort = h('i', { class: 'sp-voort' }); mid = [r.voort, h('span', { class: 'sp-wacht', text: _t('Versturen…') })]; }
    const zend = knopje('glow send', I.send, _t('Spraakbericht versturen'), stuur); zend.disabled = r.st === 'start' || r.st === 'stuurt';
    r.balk = h('div', { class: 'spraak-balk ' + r.st, role: 'group', 'aria-label': _t('Spraakbericht') }, knopje('icon-btn attach sp-weg', I.trash, _t('Weggooien'), weg), h('div', { class: 'box sp-box' }, mid), extra, zend); c.append(r.balk); c.classList.add('neemt-op');
    if (r.st === 'op' || r.st === 'klaar') { try { zend.focus({ preventScroll: true }); } catch { /* niet erg */ } }
  }
  const knop = () => knopje('glow send sp-mic', I.mic, _t('Spraakbericht opnemen'), start);
  /* een chat is (opnieuw) geopend: stond hier nog een opname klaar, laat hem dan weer zien */
  function open(c) { if (R && sleutel(R.c) === sleutel(c)) { R.c = c; toon(); } }
  return { knop, start, open, weg, kaart, test: () => R };
}
