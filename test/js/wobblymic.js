/* Wobbly Neighbours: met je stem praten met wie dichtbij staat (allebei Prime). De gameserver zegt met wie je verbonden hoort te zijn en geeft het begin van de verbinding door.
   Het geluid zelf gaat altijd via TURN, zodat niemand het internetadres van een ander kan zien. Verder weg klinkt zachter. */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), klem = (v, a, b) => Math.max(a, Math.min(b, v));
export function maakMic({ spel, zeg, klank, worker, meld, stand, _t }) {
  const lijnen = new Map(); let stroom = null, meter = null, buf = null, ice = null, iceT = 0, vraagt = null, wil = new Map(), bezig = false, aan = false, klok = 0;
  const mij = () => spel.ep0id, ver = (id) => { const m = spel.mensen.find((q) => q.id === id); return m ? Math.hypot(m.x - spel.P.x, m.y - spel.P.y) : 9; };
  /* een bewijs van de gameserver, waarmee de Worker ons TURN laat gebruiken */
  function turn() { if (ice && Date.now() - iceT < 3000e3) return Promise.resolve(ice); if (vraagt) return vraagt.p; const v = vraagt = {}; v.p = new Promise((ok) => { v.ok = ok; }); v.tm = setTimeout(() => klaar(null), 7000); zeg({ t: 'turn' }); return v.p; }
  function klaar(l) { const v = vraagt; vraagt = null; if (l) { ice = l; iceT = Date.now(); } if (v) { clearTimeout(v.tm); v.ok(l); } }
  async function metBewijs(m) { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 5500), r = await fetch(worker + '/turn?tag=1', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid: m.pid, k: m.k }), signal: c.signal }); clearTimeout(t); const j = await r.json(); klaar(j?.ok && Array.isArray(j.iceServers) && j.iceServers.length ? j.iceServers : null); } catch { klaar(null); } }
  async function lijn(id) {
    const q = { id, pc: null, wacht: [], el: null, gain: null, op: Date.now() }; lijnen.set(id, q); const l = await turn(); if (lijnen.get(id) !== q) return null; if (!l || typeof RTCPeerConnection === 'undefined') { lijnen.delete(id); return null; }
    const pc = q.pc = new RTCPeerConnection({ iceServers: l, iceTransportPolicy: 'relay' }); pc.onicecandidate = (e) => { if (e.candidate && lijnen.get(id) === q) zeg({ t: 'sein', id, d: { c: e.candidate.toJSON() } }); };
    pc.ontrack = (e) => { q.track = e.receiver; const s = new MediaStream([e.track]), a = q.el = new Audio(); a.autoplay = true; a.setAttribute('playsinline', ''); a.srcObject = s; if (IOS && klank.A) { a.muted = true; q.gain = klank.A.createGain(); q.gain.gain.value = 0; q.bron = klank.A.createMediaStreamSource(s); q.bron.connect(q.gain).connect(klank.A.destination); } else a.volume = 0; a.play().catch(() => {}); }; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && lijnen.get(id) === q) { dicht(id); setTimeout(() => bij(), 1500); } }; return q;
  }
  const spoor = () => stroom?.getAudioTracks()[0] || null;
  /* wie het laagste nummer heeft, begint */
  async function bel(id) { const q = await lijn(id); if (!q) return; try { q.zend = q.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; if (spoor()) await q.zend.replaceTrack(spoor()); await q.pc.setLocalDescription(await q.pc.createOffer()); zeg({ t: 'sein', id, d: { o: q.pc.localDescription.sdp } }); } catch (e) { console.warn('[wobbly] stem:', e); dicht(id); } }
  async function sein(m) {
    const d = m.d || {}, id = m.id; let q = lijnen.get(id); try {
      if (d.o) { if (q) dicht(id); q = await lijn(id); if (!q) return; await q.pc.setRemoteDescription({ type: 'offer', sdp: d.o }); const t = q.pc.getTransceivers()[0]; if (t) { t.direction = 'sendrecv'; q.zend = t.sender; if (spoor()) await q.zend.replaceTrack(spoor()); } await q.pc.setLocalDescription(await q.pc.createAnswer()); zeg({ t: 'sein', id, d: { a: q.pc.localDescription.sdp } }); q.ok = 1; await leeg(q); }
      else if (d.a && q?.pc?.signalingState === 'have-local-offer') { await q.pc.setRemoteDescription({ type: 'answer', sdp: d.a }); q.ok = 1; await leeg(q); } else if (d.c) { if (!q) { q = null; los.push([id, d.c, Date.now()]); if (los.length > 60) los.shift(); } else if (q.ok) await q.pc.addIceCandidate(d.c); else q.wacht.push(d.c); }
    } catch (e) { console.warn('[wobbly] stem:', e); }
  }
  let los = []; async function leeg(q) { const l = [...los.filter((e) => e[0] === q.id && Date.now() - e[2] < 15e3).map((e) => e[1]), ...q.wacht]; los = los.filter((e) => e[0] !== q.id); q.wacht = []; for (const c of l) await q.pc.addIceCandidate(c).catch(() => {}); }
  function dicht(id) { const q = lijnen.get(id); if (!q) return; lijnen.delete(id); try { q.pc?.close(); } catch { /* al dicht */ } try { q.bron?.disconnect(); q.gain?.disconnect(); } catch { /* al los */ } if (q.el) { q.el.pause(); q.el.srcObject = null; } }
  function bij() { for (const id of [...lijnen.keys()]) if (!wil.has(id)) dicht(id); for (const id of wil.keys()) if (!lijnen.has(id) && mij() < id) bel(id); if (wil.size && !klok) klok = setInterval(volume, 120); else if (!wil.size && klok) { clearInterval(klok); klok = 0; } }
  function volume() { for (const [id, q] of lijnen) { const a = ver(id), v = klem(1 - (a - 2.5) / 10.5, 0, 1) ** 1.35; if (q.gain) q.gain.gain.setTargetAtTime(v, klank.A.currentTime, .08); else if (q.el) q.el.volume = v; } }
  async function zet(v) {
    if (bezig || v === aan) return; bezig = true; if (v) { try { klank.wek(); stroom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { bezig = false; stroom = null; meld(e?.name === 'NotAllowedError' ? _t('Je microfoon mag niet gebruikt worden. Zet hem aan in de instellingen van je browser of telefoon.') : _t('Er is geen microfoon gevonden.'), 8); return; } klank.mic(true); klank.wek(); if (klank.A) { const b = klank.A.createMediaStreamSource(stroom); meter = klank.A.createAnalyser(); meter.fftSize = 256; buf = new Uint8Array(128); b.connect(meter); } spoor().addEventListener('ended', () => zet(false)); } else stop();
    aan = v; zeg({ t: 'mic', aan: v ? 1 : 0 }); for (const q of lijnen.values()) q.zend?.replaceTrack(spoor()).catch(() => {}); bezig = false; stand(aan); if (v) turn().then((l) => { if (!l && aan) meld(_t('Stemmen werken nu even niet. Typen kan wel.'), 7); });
  }
  function stop() { stroom?.getTracks().forEach((t) => t.stop()); stroom = null; meter = null; klank.mic(false); }
  return {
    zet, get aan() { return aan; }, lijnen, bericht(m) { if (m.t === 'stem') { wil = new Map(m.l); bij(); } else if (m.t === 'sein') sein(m); else if (m.t === 'turn') metBewijs(m); else if (m.t === 'mic' && !m.aan && aan) { stop(); aan = false; stand(false); if (m.nee) meld(_t('Praten met je microfoon kan alleen met Prime.'), 6); } else if (m.t === 'hoi') { wil = new Map(); bij(); if (aan) zeg({ t: 'mic', aan: 1 }); } },
    /* hoe hard iemand nu praat, van 0 tot 1. 0 = jijzelf */ hard(id) { if (!id) { if (!meter) return 0; meter.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); return m / 128; } const s = lijnen.get(id)?.track?.getSynchronizationSources?.()[0]; return s?.audioLevel || 0; }, weg() { if (aan) { stop(); aan = false; stand(false); } wil = new Map(); bij(); }
  };
}
