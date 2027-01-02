/* Tag: praten met de server en met elkaar (POST /api/tag, pb394).
   Eén speler is de host; iedereen heeft een lijn met de host. Die loopt rechtstreeks (WebRTC). In een openbare lobby gaat hij via TURN, zodat niemand het internetadres van een ander kan zien.
   Lukt rechtstreeks niet (of is TURN er niet), dan geeft de server de berichten door. Alles begint via de server, dus je hoeft nergens op te wachten. */
import { _t, _x } from './i18n.js?v=1.0.134';
import { ls, id } from './quizui.js?v=1.0.53';
// Mayday Madness en Wobbly Neighbours gebruiken dit bestand ook: data-spel op <html> zegt om welk spel het gaat (pb412)
export const SPEL = document.documentElement.dataset.spel || 'tag'; const PAD = '/api/' + SPEL;
export const PB = 'https://infinitum-db.tail15ab2e.ts.net'; export const WORKER = 'https://infinitum-push.someoeneheilig.workers.dev', STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
export const brug = (() => { try { return window.parent !== window && window.parent.__infQuiz?.[SPEL] ? window.parent.__infQuiz : null; } catch { return null; } })();
export const IK = { uid: '', naam: '', mod: false, mag: false, open: true, st: {}, pop: '' }; let token = '', user = null;
export const DEV = (() => { let d = ls.get('infinitum-tag-dev', ''); if (!d) { d = id(16); ls.set('infinitum-tag-dev', d); } return d; })();
async function post(pad, body, o = {}) {
  let r; try { r = await fetch(PB + pad, { method: 'POST', keepalive: !!o.blijf, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: JSON.stringify(body) }); } catch { throw Object.assign(new Error(_t('Geen verbinding. Kijk of je internet het doet.')), { status: 0 }); }
  if (r.status === 401 && user && !o.weer && pad !== '/api/fb-login') { await aanmeld(true); return post(pad, body, { ...o, weer: true }); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(_x(j.message || '') || _t('Er ging iets mis. Probeer het opnieuw.')), { status: r.status }); return j;
}
const aanmeld = async (vers) => { token = ''; token = (await post('/api/fb-login', { idToken: await user.getIdToken(!!vers) })).token || ''; };
export async function api(action, o = {}) { const b = { action, dev: DEV, ...o }; if (brug) { try { return await brug[SPEL](b); } catch (e) { throw Object.assign(new Error(_x(e?.message || '') || _t('Er ging iets mis. Probeer het opnieuw.')), { status: e?.status || 0 }); } } return post(PAD, b); }
export async function begin() {
  if (!brug) { let was = false; try { was = localStorage.getItem('infinitum-signed-in') === '1'; } catch { /* privévenster */ } if (was) { try { const { auth } = await import('./firebase.js?v=1.0.20'); await auth.authStateReady?.(); user = auth.currentUser; if (user) await aanmeld(false); } catch (e) { console.warn('[tag] niet ingelogd:', e); user = null; token = ''; } } IK.uid = user?.uid && token ? user.uid : ''; } else IK.uid = brug.uid();
  const r = await api('hallo'); Object.assign(IK, { v: r.v || 394, r, naam: r.naam || '', mod: !!r.mod, mag: !!r.mag, open: !!r.open, st: r.st || {}, pop: r.pop || '' }); return r;
}
export async function push(nids) {   // moderators kregen een melding: vraag er pushmeldingen bij aan
  if (!Array.isArray(nids) || !nids.length) return; if (brug) { brug.push?.(nids); return; } if (!user) return;
  try { const t = await user.getIdToken(); for (const nid of nids.slice(0, 20)) fetch(WORKER + '/notify', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ type: 'inbox', nid, backend: 'pocketbase' }) }).catch(() => {}); } catch (e) { console.warn('[tag] pushmelding:', e); }
}
const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
/* Eén plek in een lobby. bij: { lobby(l), chat(m), stats(s), bericht(pid, o), weg(tekst), lijn(pid) } */
export class Lijn {
  constructor(z, bij) { this.z = z; this.bij = bij; this.l = null; this.peers = new Map(); this.es = null; this.cid = ''; this.dicht = false; this.mis = false; this.uit = 0; this.rij = Promise.resolve(); this.ice = null; this.volgnr = 0; this.stroom(); this.tm = setInterval(() => this.ping(), 5000); this.zie = () => this.ping(); document.addEventListener('visibilitychange', this.zie); }
  get host() { return this.l?.host || ''; } get ikHost() { return this.host === this.z.pid; }
  stroom() {
    if (this.dicht) return; this.es?.close(); const es = this.es = new EventSource(PB + '/api/realtime'); es.addEventListener('PB_CONNECT', (e) => { try { this.cid = JSON.parse(e.data).clientId; } catch { return; } this.koppel(); });
    es.addEventListener(SPEL, (e) => { if (this.dicht || es !== this.es) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.w === 'lobby') this.lobby(m.l); else if (m.w === 'chat') this.bij.chat(m); else if (m.w === 'stats') this.bij.stats(m.s); else if (m.w === 'uit') this.stop(_t('De host heeft je uit deze lobby gehaald.')); else if (m.w === 'r') { let d; try { d = JSON.parse(m.d); } catch { return; } this.binnen(m.v, d); } });
    es.onerror = () => { if (es.readyState === 2 && !this.dicht) setTimeout(() => { if (es === this.es) this.stroom(); }, 2500); };
  }
  async koppel(n = 0) { if (!this.cid || this.dicht) return; try { const r = await post(PAD, { action: 'koppel', ...this.z, cid: this.cid }); this.lobby(r.l); } catch (e) { if (e.status === 404) this.stop(e.message, true); else if (n < 5) { await slaap(900 * (n + 1)); return this.koppel(n + 1); } } }
  async ping(rust) { if (this.dicht) return; rust ||= document.hidden ? 1 : undefined; try { const r = await post(PAD, { action: 'ping', ...this.z, ep: this.l?.ep, n: this.l?.ps.length, mis: this.mis || undefined, rust }, { blijf: !!rust }); if (r.l) this.lobby(r.l); if (r.stil) this.koppel(); } catch (e) { if (e.status === 404) this.stop(e.message, true); } }
  lobby(l) { if (this.dicht || !l || (this.l && l.ep < this.l.ep)) return; const was = this.l; this.l = l; if (l.pub) this.ooit = true; if (was && was.host !== l.host) this.mis = false; for (const [pid, p] of this.peers) if (!l.ps.some((x) => x.id === pid) || (!this.ikHost && pid !== l.host)) this.sluit(pid, p); this.bij.lobby(l, was); if (!this.ikHost && l.host) this.verbind(l.host); }
  stop(tekst, kwijt) { if (this.dicht) return; this.dicht = true; clearInterval(this.tm); document.removeEventListener('visibilitychange', this.zie); this.es?.close(); for (const [pid, p] of this.peers) this.sluit(pid, p); if (tekst !== undefined) this.bij.weg(tekst, kwijt); }
  verlaat() { if (this.dicht) return; post(PAD, { action: 'weg', ...this.z }, { blijf: true }).catch(() => {}); this.stop(); }
  /* in de app naar een ander tabblad: je plek in de lobby blijft vijf minuten van jou. Tijdens een potje ben je dan wel weg */
  even() { if (this.l?.st !== 'lobby') { this.verlaat(); return; } this.ping(2); this.stop(); }
  /* ---------- rechtstreeks ---------- */
  async turn() { if (this.ice && Date.now() - this.ice.at < 3600000) return this.ice.l; let l = null; try { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000), r = await fetch(WORKER + '/turn?tag=1', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid: this.z.pid, k: this.z.k }), signal: c.signal }); clearTimeout(t); const j = await r.json(); if (j?.ok && Array.isArray(j.iceServers) && j.iceServers.length) l = j.iceServers; } catch { /* dan zonder TURN */ } this.ice = { l, at: Date.now() }; return l; }
  async maakPc(pid) {
    const l = await this.turn(); const dek = this.l.pub || this.ooit; if (this.dicht || (dek && !l) || typeof RTCPeerConnection === 'undefined') return null;   // (ooit) openbaar zonder TURN: dan blijft alles via de server gaan, zodat adressen geheim blijven
    const pc = new RTCPeerConnection({ iceServers: l || STUN, iceTransportPolicy: dek ? 'relay' : 'all' }), p = { pc, open: false, at: Date.now(), nr: ++this.volgnr }; this.peers.set(pid, p);
    p.r = pc.createDataChannel('r', { negotiated: true, id: 0 }); p.u = pc.createDataChannel('u', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); const zie = () => { const o = p.r.readyState === 'open' && p.u.readyState === 'open'; if (o && !p.open) { p.open = true; this.bij.lijn?.(pid); } }; p.r.onopen = p.u.onopen = zie; p.r.onclose = p.u.onclose = () => { if (this.peers.get(pid) === p) this.sluit(pid, p); };
    p.r.onmessage = p.u.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch { return; } this.binnen(pid, d); }; pc.onconnectionstatechange = () => { if (/failed|closed/.test(pc.connectionState) && this.peers.get(pid) === p) this.sluit(pid, p); }; setTimeout(() => { if (!p.open && this.peers.get(pid) === p) this.sluit(pid, p); }, 15000); return p;
  }
  klaar(pc) { return new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); }
  async verbind(pid) {
    if (this.peers.has(pid) || this.bezig || (this.nietT && Date.now() < this.nietT && this.nietV === pid)) return; this.bezig = true;
    try { const p = await this.maakPc(pid); if (p) { await p.pc.setLocalDescription(await p.pc.createOffer()); await this.klaar(p.pc); this.via([pid], { s: 'o', d: p.pc.localDescription.sdp }, true); } this.nietV = pid; this.nietT = Date.now() + 45000; } catch (e) { console.warn('[tag] rechtstreeks lukt niet:', e); } this.bezig = false;
  }
  async sein(pid, m) {
    try {
      if (m.s === 'o' && this.ikHost) { const oud = this.peers.get(pid); if (oud) this.sluit(pid, oud); const p = await this.maakPc(pid); if (!p) return; await p.pc.setRemoteDescription({ type: 'offer', sdp: m.d }); await p.pc.setLocalDescription(await p.pc.createAnswer()); await this.klaar(p.pc); this.via([pid], { s: 'a', d: p.pc.localDescription.sdp }, true); }
      else if (m.s === 'a') { const p = this.peers.get(pid); if (p?.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: m.d }); }
    } catch (e) { console.warn('[tag] verbinden:', e); }
  }
  sluit(pid, p) { if (this.peers.get(pid) === p) this.peers.delete(pid); p.open = false; try { p.pc.close(); } catch { /* al dicht */ } }
  snel(pid) { return !!this.peers.get(pid)?.open; }
  binnen(pid, d) { if (!d || this.dicht) return; if (d.s) this.sein(pid, d); else this.bij.bericht(pid, d); }
  /* zeker = moet aankomen, en op volgorde */
  stuur(naar, o, zeker) { let t = ''; const via = []; for (const pid of naar) { const p = this.peers.get(pid); if (p?.open) { t ||= JSON.stringify(o); const c = zeker ? p.r : p.u; try { if (zeker || c.bufferedAmount < 60000) c.send(t); continue; } catch { this.sluit(pid, p); } } via.push(pid); } if (via.length) this.via(via, o, zeker); }
  via(naar, o, zeker) {
    if (this.dicht) return; const b = { p: this.z.pid, k: this.z.k, to: naar, d: JSON.stringify(o) }; if (!zeker) { if (this.uit > 4) return; this.uit++; post(PAD + '/r', b).catch(() => {}).finally(() => { this.uit--; }); return; }
    this.rij = this.rij.then(async () => { for (let i = 0; i < 4 && !this.dicht; i++) { try { await post(PAD + '/r', b); return; } catch (e) { if (e.status === 409) await this.koppel(5); await slaap(300 + i * 500); } } });
  }
}
