/* De telefoon in Wobbly Neighbours: je chats en servers, klein. Dit stuk draait in de app zelf (die is al ingelogd); het spel vraagt er via __infQuiz.tel om en tekent het (js/wobblytel.js).
   Alleen lezen en typen. Bellen, foto's sturen en al het andere doe je in de gewone app. */
import { _t } from './i18n.js?v=1.0.134';
export function createSpelTel(X) {
  const { S, db, collection, query, orderBy, limit, onSnapshot } = X; let luister = null, vorig = -1, open = null, stop = null;
  const ms = (t) => t?.toMillis?.() || 0, foto = (o) => { const u = o && (o.avatar || o.photo || o.icon); return typeof u === 'string' && /^(https:|data:image\/)/.test(u) ? u : ''; }, kanSturen = (s, c) => !X.modStatus() && X.canSend(s, c), slotOp = (id) => X.opSlot(id);
  /* een chat met een pincode gaat hier niet open */
  const dms = () => X.accepted().map((f) => { const m = S.meta[f.id], u = X.otherId(f), dicht = slotOp(f.id); return { id: f.id, n: X.otherName(f), foto: foto(X.PROF[u]), dicht, t: dicht ? _t('Vergrendelde chat') : m?.lastText ? (m.lastUid === S.me?.uid ? _t('Jij: ') : '') + X.stdText(m.lastText) : '', om: ms(m?.lastAt), o: X.unreadOf(f.id) }; }).sort((a, b) => b.om - a.om || a.n.localeCompare(b.n)).slice(0, 60);
  const servers = () => S.servers.map((s) => ({ id: s.id, n: s.name, foto: foto(s), ...X.srvUnreadInfo(s.id) })).sort((a, b) => a.n.localeCompare(b.n));
  const kanalen = (sid) => { const s = X.serverInfo(sid); return s ? X.kanalen(s).filter((c) => (!c.type || c.type === 'text' || c.type === 'announce') && X.canView(s, c)).map((c) => ({ id: c.id, n: c.name, o: X.chanUnread(sid, c.id), g: X.chanMentions(sid, c.id), nieuws: c.type === 'announce' })) : []; };
  const tekst = (m) => (X.stdText(m.text || '') || (m.call ? _t('Gesprek') : m.image ? X.stdText('📷 Foto') : m.gift ? '🎁' : m.jam ? 'Jam' : ''));
  function kijk(o, cb) {
    dicht(); const srv = o.sid ? X.serverInfo(o.sid) : null, kan = srv && X.kanalen(srv).find((c) => c.id === o.cid); if (o.sid ? !kan || !X.canView(srv, kan) : !X.accepted().some((f) => f.id === o.dm) || slotOp(o.dm)) { cb(null); return; }
    const col = o.sid ? X.chanMsgCol(o.sid, o.cid) : collection(db, 'chats', o.dm, 'messages'), dit = open = { o, col, type: o.sid ? 'server' : 'dm', id: o.sid || o.dm, cid: o.sid ? o.cid : null }, gezien = () => { if (document.hidden) return; o.sid ? X.markSeenChan(o.sid, o.cid) : X.markSeen(o.dm); };
    stop = onSnapshot(query(col, orderBy('createdAt', 'desc'), limit(40)), (snap) => { if (open !== dit) return; const l = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).reverse(); X.loadProfiles(l.map((m) => m.uid)); gezien(); setTimeout(gezien, 900); cb({ kan: srv ? kanSturen(srv, kan) : !X.modStatus(), l: l.filter((m) => !X.isBlocked(m.uid)).map((m) => ({ id: m.id, ik: m.uid === S.me.uid, n: X.PROF[m.uid]?.username || m.name || _t('Onbekend'), t: tekst(m), media: !!(m.image || m.file || m.voice || m.snap), om: ms(m.createdAt) })) }); }, () => cb(null));
  }
  function dicht() { stop?.(); stop = null; open = null; }
  async function stuur(t) { t = String(t || '').trim().slice(0, 2000); if (!t || !open) return ''; try { await X.sendMessage(await X.metEmoji(t), null, false, { type: open.type, id: open.id, cid: open.cid, col: open.col }, null, false, true); return ''; } catch (e) { return e?.message && !e.code ? e.message : X.fbErr(e); } }
  const tel = () => X.accepted().reduce((n, f) => n + X.unreadOf(f.id), 0) + X.totalMentions();
  /* er veranderde iets aan wat je nog niet gelezen hebt */
  function tik() { if (!luister) return; const n = tel(); if (n === vorig) return; const meer = n > vorig && vorig >= 0; vorig = n; try { luister(n, meer); } catch { luister = null; } }
  return { dms, servers, kanalen, kijk, dicht, stuur, tel, tik, luister(f) { luister = f || null; vorig = -1; if (f) tik(); else dicht(); }, /* in het spel trilt je telefoon; dan hoeft er geen melding overheen */ stil: (soort) => !!luister && ['dm', 'server', 'channel', 'mention'].includes(soort) && document.body.classList.contains('gm-heel') };
}
