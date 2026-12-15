/* Infinitum desktop 1.1.19 (1.1.20: ook de echte map Muziek; 1.1.21: lege sessie -> nummers van de laatste uren, en meer uitleg over het WAL-bestand, bijv. in OneDrive; Serato 3 en 4 allebei lezen; meer uitleg bij Controleren): welk nummer draait er in je DJ-app? (Serato DJ Lite/Pro en rekordbox)
   DJ-apps melden niets aan het systeem (geen mediabediening), maar ze houden wel een geschiedenis bij op je computer. Die lezen we hier, alleen lezen:
   - Serato DJ 4 en nieuwer: de database master.sqlite (gewone SQLite) in de map Serato/Library. Per nummer: deck, of het gespeeld is, en wanneer.
   - Serato DJ 3 en ouder: de sessiebestanden in Muziek/_Serato_/History/Sessions (eigen bestandsformaat met velden per nummer).
   - rekordbox 6 en 7: de geschiedenis (djmdSongHistory) in master.db. Die database is versleuteld (SQLCipher 4) met een sleutel die voor iedereen
     hetzelfde is (dezelfde die bijvoorbeeld pyrekordbox gebruikt). rekordbox zegt niet op welk deck iets staat; een nummer komt in de geschiedenis
     zodra rekordbox het als gespeeld ziet.
   Er is hier een kleine SQLite-lezer ingebouwd (pagina's, B-bomen, het WAL-bestand met nog niet weggeschreven wijzigingen en de ontsleuteling), zodat er
   geen extra programma of gecompileerde module nodig is. Er wordt nooit iets in de bestanden van de DJ-app geschreven.
   "Mixt naar": staan er twee gespeelde nummers op verschillende decks die allebei nog lopen, dan mix je van het oudste naar het nieuwste.
   Staat er op het andere deck alleen een nummer klaar (geladen, nog niet gespeeld), dan is dat het volgende nummer. Dit is een schatting: de DJ-app
   zegt niet waar je crossfader staat. Wat eruit komt: { app: 'serato' | 'rekordbox', title, artist, playing: true, pos: 0, dur: 0, next, mixing }. */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const POLL_MS = 3000;
const MIX_MAX = 150000;        // twee nummers tegelijk langer dan dit = de mix is klaar, het nieuwe nummer speelt
const END_GRACE = 30000;       // na de lengte van een nummer nog zo lang meetellen (tempo, uitloop)
const NOLEN_MAX = 8 * 60000;   // geen lengte bekend: zo lang na de start meetellen
const END_GONE = 45000;        // Serato zet een eindtijd als een nummer stopt of van het deck gaat: zo lang daarna is het weg
const LOAD_MAX = 30 * 60000;   // een klaargezet nummer (nog niet gespeeld) ouder dan dit telt niet als "volgende"
const READ_GAP = 10000;       // 1.1.25: een database hoogstens zo vaak helemaal lezen (rekordbox schrijft tijdens het draaien steeds; elke 3 s alles lezen en ontsleutelen liet de app haperen)
const PROC_MS = 15000;         // Mac: zo vaak kijken of Serato draait (pas dan de map Muziek lezen, anders vraagt macOS om toestemming)

/* ================= kleine SQLite-lezer (alleen lezen) ================= */
const MAGIC = 'SQLite format 3\u0000';
const RB_PASS = '402fd482c38817c35ffa8ffb8c7d93143b749e7d315df7a81732a1ff43608497';   // sleutel van rekordbox 6/7 (master.db)
const CIPHER = { iter: 256000, reserve: 80, pageSize: 4096 };   // SQLCipher 4: PBKDF2-HMAC-SHA512, AES-256-CBC, 16 B IV + 64 B HMAC per pagina
const KEYS = new Map();

// sleutel afleiden (duurt even: 256.000 rondes), daarom bewaard per salt
function cipherKey(pass, salt) {
  const k = crypto.createHash('sha256').update(pass).digest('hex').slice(0, 16) + salt.toString('hex');
  if (KEYS.has(k)) return Promise.resolve(KEYS.get(k));
  return new Promise((res, rej) => crypto.pbkdf2(Buffer.from(pass, 'utf8'), salt, CIPHER.iter, 32, 'sha512', (err, key) => {
    if (err) return rej(err);
    if (KEYS.size > 8) KEYS.clear();
    KEYS.set(k, key); res(key);
  }));
}

function varint(b, o) {
  let v = 0;
  for (let i = 0; i < 9; i++) {
    const c = b[o + i];
    if (c === undefined) throw new Error('kapotte pagina');
    if (i === 8) return [v * 256 + c, o + 9];
    v = v * 128 + (c & 0x7f);
    if (!(c & 0x80)) return [v, o + i + 1];
  }
  return [v, o + 9];
}

// WAL-checksum (SQLite): per 8 bytes, in de bytevolgorde die de magic aangeeft
function walSum(b, off, len, s0, s1, be) {
  for (let i = off; i < off + len; i += 8) {
    const x0 = be ? b.readUInt32BE(i) : b.readUInt32LE(i), x1 = be ? b.readUInt32BE(i + 4) : b.readUInt32LE(i + 4);
    s0 = (s0 + x0 + s1) >>> 0; s1 = (s1 + x1 + s0) >>> 0;
  }
  return [s0, s1];
}
// Het WAL-bestand: wijzigingen die nog niet in het hoofdbestand staan. Alleen frames tot en met de laatste afgeronde transactie tellen.
// diag (1.1.21): wat er gebeurde, voor "DJ-apps controleren": { size, frames, pages, why }
function readWal(file, pageSize, readFile, diag) {
  const d = diag || {}, no = (why) => { d.why = why; return null; };
  let buf;
  try { buf = readFile(file); } catch (e) { return no(e && e.code === 'ENOENT' ? 'geen' : 'niet te lezen (' + ((e && e.code) || 'fout') + ')'); }
  d.size = buf ? buf.length : 0;
  if (!buf || buf.length < 32) return no('leeg');
  const magic = buf.readUInt32BE(0);
  if (magic !== 0x377f0682 && magic !== 0x377f0683) return no('onbekend formaat');
  const be = magic === 0x377f0683;
  if (buf.readUInt32BE(8) !== pageSize) return no('andere paginagrootte');
  const salt1 = buf.readUInt32BE(16), salt2 = buf.readUInt32BE(20);
  let [s0, s1] = walSum(buf, 0, 24, 0, 0, be);
  if (s0 !== buf.readUInt32BE(24) || s1 !== buf.readUInt32BE(28)) return no('kop klopt niet');
  const map = new Map(); let pending = []; d.frames = 0;
  for (let off = 32; off + 24 + pageSize <= buf.length; off += 24 + pageSize) {
    if (buf.readUInt32BE(off + 8) !== salt1 || buf.readUInt32BE(off + 12) !== salt2) break;   // oud frame van vóór de laatste checkpoint
    [s0, s1] = walSum(buf, off, 8, s0, s1, be);
    [s0, s1] = walSum(buf, off + 24, pageSize, s0, s1, be);
    if (s0 !== buf.readUInt32BE(off + 16) || s1 !== buf.readUInt32BE(off + 20)) break;     // half geschreven
    pending.push([buf.readUInt32BE(off), off + 24]); d.frames++;
    if (buf.readUInt32BE(off + 4) !== 0) { for (const [p, o] of pending) map.set(p, o); pending = []; }   // einde transactie
  }
  d.pages = map.size; d.why = '';
  return { buf, map };
}

// CREATE TABLE ... -> kolomnamen en welke kolom de rowid is (INTEGER PRIMARY KEY)
function parseCols(sql) {
  const s = String(sql || ''), a = s.indexOf('('), z = s.lastIndexOf(')');
  if (a < 0 || z < a) return null;
  const parts = []; let depth = 0, cur = '', q = null;
  for (const ch of s.slice(a + 1, z)) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`' || ch === '[') { q = ch === '[' ? ']' : ch; cur += ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  const cols = []; let rowidCol = -1;
  for (const raw of parts) {
    const p = raw.trim();
    if (!p || /^(constraint|primary\s+key|unique|check|foreign\s+key)\b/i.test(p)) continue;
    const m = /^("(?:[^"]|"")*"|`[^`]*`|\[[^\]]*\]|'[^']*'|[^\s]+)\s*([\s\S]*)$/.exec(p);
    if (!m) continue;
    let name = m[1];
    if (/^["`'[]/.test(name)) name = name.slice(1, -1).replace(/""/g, '"');
    if (/^integer\s+primary\s+key(?!\s+desc)\b/i.test(m[2])) rowidCol = cols.length;
    cols.push(name);
  }
  return { cols, rowidCol, noRowid: /\)\s*without\s+rowid\s*;?\s*$/i.test(s) };
}

/* Opent een database om te lezen. opts.pass = wachtwoord (SQLCipher 4). Geeft { rows(tabel, fn), close() }.
   fn(rij) mag true teruggeven om te stoppen. */
async function openDb(file, opts) {
  const o = opts || {}, F = o.fs || fs;
  const fd = F.openSync(file, 'r');
  try {
    const head = Buffer.alloc(100);
    if (F.readSync(fd, head, 0, 100, 0) < 100) throw new Error('te kort');
    let key = null, pageSize, reserve;
    const plain = head.toString('latin1', 0, 16) === MAGIC;
    if (o.pass && !plain) { key = await cipherKey(o.pass, head.subarray(0, 16)); pageSize = CIPHER.pageSize; reserve = CIPHER.reserve; }
    else if (plain) { pageSize = head.readUInt16BE(16); if (pageSize === 1) pageSize = 65536; reserve = head[20]; }
    else throw new Error('geen SQLite-database');
    const walDiag = {}, wal = readWal(file + '-wal', pageSize, (f) => F.readFileSync(f), walDiag);
    const cache = new Map();
    function decrypt(b, n) {
      const off = n === 1 ? 16 : 0, end = pageSize - CIPHER.reserve;
      const d = crypto.createDecipheriv('aes-256-cbc', key, b.subarray(end, end + 16));
      d.setAutoPadding(false);
      const out = Buffer.alloc(pageSize);
      Buffer.concat([d.update(b.subarray(off, end)), d.final()]).copy(out, off);
      if (n === 1) out.write(MAGIC, 0, 'latin1');
      return out;
    }
    function page(n) {
      if (!(n >= 1)) throw new Error('ongeldige pagina');
      let p = cache.get(n);
      if (p) return p;
      const w = wal ? wal.map.get(n) : undefined;
      let raw;
      if (w !== undefined) raw = wal.buf.subarray(w, w + pageSize);
      else { raw = Buffer.alloc(pageSize); if (F.readSync(fd, raw, 0, pageSize, (n - 1) * pageSize) < pageSize) throw new Error('pagina ' + n + ' ontbreekt'); }
      p = key ? decrypt(raw, n) : raw;
      if (cache.size > 4000) cache.clear();
      cache.set(n, p);
      return p;
    }
    const p1 = page(1);
    if (key) {   // klopt de sleutel? Dan staan op vaste plekken vaste waarden in de kop
      if (p1.readUInt16BE(16) !== pageSize || p1[21] !== 64 || p1[22] !== 32 || p1[23] !== 32) throw Object.assign(new Error('sleutel past niet'), { code: 'key' });
      reserve = p1[20];
    }
    const enc = p1.readUInt32BE(56) || 1, U = pageSize - reserve;
    const text = (b) => (enc === 1 ? b.toString('utf8') : enc === 2 ? b.toString('utf16le') : Buffer.from(b).swap16().toString('utf16le'));
    function payloadOf(p, at, P) {
      const X = U - 35;
      if (P <= X) return p.subarray(at, at + P);
      const M = Math.floor((U - 12) * 32 / 255) - 23, K = M + ((P - M) % (U - 4)), local = K <= X ? K : M;
      const parts = [p.subarray(at, at + local)];
      let got = local, next = p.readUInt32BE(at + local), hops = 0;
      while (got < P && next && hops++ < 100000) {
        const op = page(next), take = Math.min(U - 4, P - got);
        parts.push(op.subarray(4, 4 + take)); got += take; next = op.readUInt32BE(0);
      }
      return Buffer.concat(parts);
    }
    function record(b) {
      let [hs, o2] = varint(b, 0); const types = [];
      while (o2 < hs) { const r = varint(b, o2); types.push(r[0]); o2 = r[1]; }
      let d = hs; const vals = [];
      for (const t of types) {
        let v = null, n = 0;
        if (t === 1) { v = b.readInt8(d); n = 1; } else if (t === 2) { v = b.readInt16BE(d); n = 2; } else if (t === 3) { v = b.readIntBE(d, 3); n = 3; }
        else if (t === 4) { v = b.readInt32BE(d); n = 4; } else if (t === 5) { v = b.readIntBE(d, 6); n = 6; } else if (t === 6) { v = Number(b.readBigInt64BE(d)); n = 8; }
        else if (t === 7) { v = b.readDoubleBE(d); n = 8; } else if (t === 8) v = 0; else if (t === 9) v = 1;
        else if (t >= 12) { n = (t - (t % 2 ? 13 : 12)) / 2; const s = b.subarray(d, d + n); v = t % 2 ? text(s) : Buffer.from(s); }
        vals.push(v); d += n;
      }
      return vals;
    }
    // alle rijen van een tabel-B-boom; stopt als fn true teruggeeft
    function walk(root, fn) {
      const seen = new Set(); let stop = false;
      const go = (n) => {
        if (stop || seen.has(n) || seen.size > 2000000) return;
        seen.add(n);
        const p = page(n), h = n === 1 ? 100 : 0, type = p[h], cnt = p.readUInt16BE(h + 3);
        if (type === 0x0d) {
          for (let i = 0; i < cnt && !stop; i++) {
            const at = p.readUInt16BE(h + 8 + 2 * i);
            const [P, a1] = varint(p, at), [rowid, a2] = varint(p, a1);
            if (fn(rowid, record(payloadOf(p, a2, P))) === true) stop = true;
          }
        } else if (type === 0x05) {
          for (let i = 0; i < cnt && !stop; i++) go(p.readUInt32BE(p.readUInt16BE(h + 12 + 2 * i)));
          go(p.readUInt32BE(h + 8));
        } else throw new Error('onbekend paginatype ' + type);
      };
      go(root);
    }
    const tables = new Map();
    walk(1, (_r, v) => { if (v[0] === 'table' && typeof v[1] === 'string') { const c = parseCols(v[4]); if (c) tables.set(v[1].toLowerCase(), Object.assign(c, { root: v[3] })); } });
    return {
      has: (name) => tables.has(String(name).toLowerCase()),
      wal: walDiag,
      rows(name, fn) {
        const t = tables.get(String(name).toLowerCase());
        if (!t) throw Object.assign(new Error('tabel ' + name + ' ontbreekt'), { code: 'notable' });
        if (t.noRowid) throw new Error('tabel ' + name + ' wordt niet ondersteund');
        walk(t.root, (rowid, v) => {
          const r = {};
          t.cols.forEach((c, i) => { r[c] = i === t.rowidCol ? rowid : v[i] === undefined ? null : v[i]; });
          return fn(r);
        });
      },
      close() { try { F.closeSync(fd); } catch { /* al dicht */ } }
    };
  } catch (e) { try { F.closeSync(fd); } catch { /* al dicht */ } throw e; }
}

/* ================= de DJ-apps ================= */
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 120);
const ms = (t) => { const v = Number(t) || 0; return v > 1e12 ? v : v * 1000; };   // seconden of milliseconden sinds 1970
function durMs(v) {   // Serato 3: "05:32.12" of "1:02:03"; anders seconden
  if (typeof v === 'number') return v > 0 ? v * 1000 : 0;
  const p = String(v || '').trim().split(':').map(Number);
  if (!p.length || p.some((x) => !isFinite(x))) return 0;
  return Math.round(p.reduce((a, x) => a * 60 + x, 0) * 1000);
}

// geen artiest (bestand zonder tags)? Dan staat het vaak als "Artiest - Titel" in de titel
function split(t, a) {
  if (a || !t) return [t, a];
  const m = /^(.+?)\s+[-\u2013]\s+(.+)$/.exec(t);
  return m ? [m[2], m[1]] : [t, a];
}
// welke nummers lopen er nu, en waar mix je naartoe? entries: { t, a, deck, start (ms), played, len (ms), end (ms, 0 = loopt nog) }
function pick(entries, now) {
  let list = (entries || []).filter((e) => e && e.t && e.a && e.start > 0);
  if (!list.length) return null;
  if (list.some((e) => e.deck != null && e.deck !== '')) {   // per deck alleen het laatst geladen nummer
    const by = new Map();
    for (const e of list) { const k = String(e.deck); const o = by.get(k); if (!o || e.start > o.start) by.set(k, e); }
    list = [...by.values()];
  } else list = list.slice().sort((x, y) => y.start - x.start).slice(0, 2);   // rekordbox: geen decks, de laatste twee
  const live = (e) => e.played && e.start - now < 60000 && !(e.end > e.start && now - e.end > END_GONE)
    && (e.len > 0 ? now < e.start + e.len + END_GRACE : now - e.start < NOLEN_MAX);
  let run = list.filter(live).sort((x, y) => x.start - y.start);
  run = run.filter((e) => !run.some((o) => o.start > e.start && now - o.start > MIX_MAX));   // de mix is al klaar: het oude nummer telt niet meer
  if (!run.length) return null;
  const cur = run[0];
  let nx = run[run.length - 1] !== cur ? run[run.length - 1] : null;
  const mixing = !!nx;
  if (!nx) {   // niets in de mix: staat er op een ander deck iets klaar?
    nx = list.filter((e) => !e.played && !(e.end > e.start && now - e.end > END_GONE) && e.deck != null && String(e.deck) !== String(cur.deck) && e.start >= cur.start && now - e.start < LOAD_MAX)
      .sort((x, y) => y.start - x.start)[0] || null;
  }
  const out = { title: cur.t, artist: cur.a, playing: true, pos: 0, dur: 0, start: cur.start, next: null, mixing: false };
  if (nx && !(nx.t === cur.t && nx.a === cur.a)) { out.next = { title: nx.t, artist: nx.a }; out.mixing = mixing; }
  return out;
}

// Serato 3: sessiebestand -> nummers
function parseSeratoSession(buf) {
  const out = [];
  const chunks = (b, fn) => { let i = 0; while (i + 8 <= b.length) { const tag = b.toString('latin1', i, i + 4), len = b.readUInt32BE(i + 4); fn(tag, b.subarray(i + 8, Math.min(b.length, i + 8 + len))); i += 8 + len; } };
  const u16 = (b) => Buffer.from(b.subarray(0, b.length - (b.length % 2))).swap16().toString('utf16le').replace(/\u0000+$/, '');
  const uint = (b) => (b.length >= 8 ? Number(b.readBigUInt64BE(0)) : b.length >= 4 ? b.readUInt32BE(0) : b.length === 1 ? b[0] : 0);
  chunks(buf, (tag, data) => {
    if (tag !== 'oent') return;
    chunks(data, (t2, ad) => {
      if (t2 !== 'adat') return;
      const f = {};
      let i = 0;
      while (i + 8 <= ad.length) {
        const id = ad.readUInt32BE(i), len = ad.readUInt32BE(i + 4), v = ad.subarray(i + 8, Math.min(ad.length, i + 8 + len));
        if (id === 6) f.t = u16(v); else if (id === 7) f.a = u16(v); else if (id === 10) f.dur = u16(v);
        else if (id === 28) f.start = uint(v); else if (id === 29) f.end = uint(v); else if (id === 31) f.deck = uint(v); else if (id === 50) f.played = v.length ? v[0] !== 0 : false;
        i += 8 + len;
      }
      const [t, a] = split(clean(f.t), clean(f.a));
      out.push({ t, a, deck: f.deck == null ? null : f.deck, start: ms(f.start), end: f.end ? ms(f.end) : 0, played: !!f.played, len: durMs(f.dur) });
    });
  });
  return out;
}

// Serato 4: master.sqlite (huidige sessie: end_time = -1)
async function readSerato4(file, open) {
  const db = await open(file, {});
  try {
    // de lopende sessie heeft eindtijd -1; 1.1.20: anders de nieuwste sessie zonder eindtijd (leeg of 0) die vandaag begon
    let sess = null, any = null, n = 0;
    db.rows('history_session', (r) => {
      n++;
      const st = Number(r.start_time) || 0, en = r.end_time == null || r.end_time === '' ? 0 : Number(r.end_time);
      if (en === -1 && (!sess || st > Number(sess.start_time))) sess = r;
      if (!any || st > Number(any.start_time)) any = r;
    });
    if (!sess && any && !(Number(any.end_time) > 0) && Date.now() - ms(any.start_time) < 12 * 3600000) sess = any;
    if (!db.has('history_entry')) throw new Error('tabel history_entry ontbreekt');
    const out = [], recent = [], now = Date.now();
    out.info = { sessions: n, open: !!sess, entries: 0, total: 0, last: null, wal: db.wal };
    const row = (r) => { const [t, a] = split(clean(r.name), clean(r.artist)), end = Number(r.end_time) > 0 ? ms(r.end_time) : 0;
      return { t, a, deck: r.deck == null ? null : String(r.deck), start: ms(r.start_time), end, played: Number(r.played) === 1, len: (Number(r.length_sec) || 0) * 1000 }; };
    db.rows('history_entry', (r) => {
      out.info.total++;
      const st = ms(r.start_time);
      if (!out.info.last || st > out.info.last.start) out.info.last = { start: st, same: !!sess && String(r.session_id) === String(sess.id), played: Number(r.played) === 1, artist: !!clean(r.artist) };
      if (sess && String(r.session_id) === String(sess.id)) { out.info.entries++; out.push(row(r)); }
      else if (now - st < 3 * 3600000) recent.push(row(r));   // 1.1.21: van de laatste uren, maar bij een andere sessie
    });
    if (!out.length && recent.length) { out.push(...recent); out.info.other = recent.length; }   // de sessie is leeg: dan de nummers van de laatste uren
    if (out.info.last) out.info.last.ago = Math.round((now - out.info.last.start) / 1000);
    return out;
  } finally { db.close(); }
}

// rekordbox: '2024-05-01 21:13:05.123 +00:00' -> ms
function rbTime(s) {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)\s*(Z|[+-]\d{2}:?\d{2})?/.exec(String(s || ''));
  if (!m) return 0;
  const tz = m[3] ? (m[3] === 'Z' ? 'Z' : m[3].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2')) : '';
  const t = Date.parse(m[1] + 'T' + m[2].slice(0, 12) + tz);
  return isFinite(t) ? t : 0;
}
// rekordbox: de laatste nummers uit de geschiedenis, met titel, artiest en lengte uit de bibliotheek
async function readRekordbox(file, open, cache) {
  const db = await open(file, { pass: RB_PASS });
  try {
    const hist = [];
    db.rows('djmdSongHistory', (r) => {
      if (Number(r.rb_local_deleted) === 1 || r.ContentID == null) return;
      const at = rbTime(r.created_at); if (!at) return;
      hist.push({ cid: String(r.ContentID), start: at });
      if (hist.length > 200) { hist.sort((x, y) => y.start - x.start); hist.length = 20; }
    });
    hist.sort((x, y) => y.start - x.start);
    const top = hist.slice(0, 3);
    const need = new Set(top.filter((h) => !cache.content.has(h.cid)).map((h) => h.cid));
    if (need.size) {
      db.rows('djmdContent', (r) => {
        const id = String(r.ID);
        if (!need.has(id)) return false;
        cache.content.set(id, { t: clean(r.Title), aid: r.ArtistID == null ? '' : String(r.ArtistID), len: (Number(r.Length) || 0) * 1000 });
        need.delete(id);
        return need.size === 0;
      });
      const aNeed = new Set(top.map((h) => cache.content.get(h.cid)).filter((c) => c && c.aid && !cache.artist.has(c.aid)).map((c) => c.aid));
      if (aNeed.size && db.has('djmdArtist')) {
        db.rows('djmdArtist', (r) => { const id = String(r.ID); if (!aNeed.has(id)) return false; cache.artist.set(id, clean(r.Name)); aNeed.delete(id); return aNeed.size === 0; });
      }
      if (cache.content.size > 500) cache.content.clear();
      if (cache.artist.size > 500) cache.artist.clear();
    }
    return top.map((h) => { const c = cache.content.get(h.cid) || {}; const [t, a] = split(c.t || '', (c.aid && cache.artist.get(c.aid)) || ''); return { t, a, deck: null, start: h.start, played: true, len: c.len || 0 }; });
  } finally { db.close(); }
}

/* ---------- waar staan de bestanden? ---------- */
// 1.1.20: de map Muziek kan ergens anders staan (OneDrive, verplaatst): de echte (music, van Electron) en de bekende plekken
function musicDirs(platform, env, home, music) {
  const E = env || {}, l = [music, path.join(home, 'Music')];
  if (platform === 'win32') for (const od of [E.OneDrive, E.OneDriveConsumer, E.OneDriveCommercial]) if (od) l.push(path.join(od, 'Music'), path.join(od, 'Muziek'));
  return [...new Set(l.filter(Boolean))];
}
function places(platform, env, home, music) {
  const H = home, E = env || {}, M = musicDirs(platform, E, H, music);
  const serato4 = [...new Set((platform === 'darwin'
    ? [path.join(H, 'Library', 'Application Support', 'Serato', 'Library', 'master.sqlite')]
    : [E.LOCALAPPDATA && path.join(E.LOCALAPPDATA, 'Serato', 'Library', 'master.sqlite'), E.APPDATA && path.join(E.APPDATA, 'Serato', 'Library', 'master.sqlite')]).filter(Boolean)
    .concat(M.map((m) => path.join(m, 'Serato', 'Library', 'master.sqlite'))))];
  const serato3 = M.map((m) => path.join(m, '_Serato_', 'History', 'Sessions'));
  const rbRoot = platform === 'darwin' ? path.join(H, 'Library', 'Pioneer') : path.join(E.APPDATA || path.join(H, 'AppData', 'Roaming'), 'Pioneer');
  const rbOptions = platform === 'darwin' ? path.join(H, 'Library', 'Application Support', 'Pioneer', 'rekordboxAgent', 'storage', 'options.json') : path.join(rbRoot, 'rekordboxAgent', 'storage', 'options.json');
  return { serato4, serato3, rekordbox: path.join(rbRoot, 'rekordbox', 'master.db'), rbOptions };
}
const winPath = (p) => (process.platform === 'win32' ? path.win32 : path);

/* ---------- de bewaker ---------- */
function create(opts) {
  const o = opts || {}, F = o.fs || fs, now = o.now || Date.now, platform = o.platform || process.platform;
  let music = o.musicDir;
  if (music === undefined) { try { music = require('electron').app.getPath('music'); } catch { music = ''; } }   // de echte map Muziek (Windows: ook als die in OneDrive staat)
  const P = places(platform, o.env || process.env, o.home || os.homedir(), music);
  const onChange = o.onChange || (() => {});
  const open = (file, op) => openDb(file, Object.assign({ fs: F }, op));
  const supported = platform === 'win32' || platform === 'darwin';
  const src = { serato4: { sig: '', list: [], err: '', file: '', info: null }, serato3: { sig: '', list: [], err: '', file: '', info: null }, rekordbox: { sig: '', list: [], err: '', file: '', info: null } };
  const rbCache = { content: new Map(), artist: new Map() };
  let timer = null, busy = false, last = '', seratoUp = platform !== 'darwin', procAt = 0;
  const statSig = (f) => { try { const s = F.statSync(f); return s.size + ':' + s.mtimeMs; } catch { return ''; } };
  const mtime = (f) => { try { return F.statSync(f).mtimeMs; } catch { return 0; } };
  const newest = (list) => list.map((f) => [f, Math.max(mtime(f), mtime(f + '-wal'))]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || '';   // 1.1.20: meerdere gevonden? de laatst gebruikte

  function rbFile() {   // rekordbox kan de database op een andere plek bewaren (options.json, db-path)
    try {
      const j = JSON.parse(F.readFileSync(P.rbOptions, 'utf8'));
      const kv = Array.isArray(j && j.options) ? j.options.find((x) => Array.isArray(x) && x[0] === 'db-path') : null;
      if (kv && typeof kv[1] === 'string' && /master\.db$/i.test(kv[1])) return kv[1];
    } catch { /* standaardplek */ }
    return P.rekordbox;
  }
  function seratoProc() {   // Mac: de map Muziek is beschermd; alleen lezen als Serato draait (dan heeft het zin en verwacht je de vraag)
    if (platform !== 'darwin' || now() - procAt < PROC_MS) return;
    procAt = now();
    const ex = o.execFile || require('child_process').execFile;
    ex('/usr/bin/pgrep', ['-if', 'Serato DJ'], { timeout: 3000 }, (err) => { seratoUp = !err; });
  }
  async function readSrc(name, file, reader) {
    const s = src[name];
    if (!file) { s.sig = ''; s.list = []; s.file = ''; return; }
    const sig = file + '|' + statSig(file) + '|' + statSig(file + '-wal');
    if (sig === s.sig) return;
    if (s.readAt && now() - s.readAt < READ_GAP && s.file === file) return;   // 1.1.25: later nog eens (de handtekening blijft anders, dus dat gebeurt vanzelf)
    s.sig = sig; s.file = file; s.readAt = now();
    try { s.list = await reader(file); s.err = ''; s.info = s.list.info || null; }
    catch (e) { s.list = []; s.info = null; s.err = e && e.code === 'key' ? 'key' : String((e && e.message) || e).slice(0, 160); s.sig = ''; }   // volgende keer opnieuw proberen
  }
  function seratoSessionFile() {   // de nieuwste sessie in alle mappen die er zijn
    const all = [];
    for (const dir of P.serato3) {
      let names = [];
      try { names = F.readdirSync(dir).filter((n) => /^\d+\.session$/.test(n)); } catch { continue; }
      for (const n of names) all.push([path.join(dir, n), mtime(path.join(dir, n))]);
    }
    all.sort((a, b) => b[1] - a[1]);
    return all.length ? all[0][0] : '';
  }
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      seratoProc();
      await readSrc('serato4', newest(P.serato4), (f) => readSerato4(f, open));
      await readSrc('serato3', seratoUp ? seratoSessionFile() : '', async (f) => parseSeratoSession(F.readFileSync(f)));   // 1.1.20: ook als er een Serato 4-database is (Lite 3 naast een oude 4)
      const rb = rbFile();
      await readSrc('rekordbox', statSig(rb) ? rb : '', (f) => readRekordbox(f, open, rbCache));
      const t = now();
      const cands = [['serato', src.serato4.list], ['serato', src.serato3.list], ['rekordbox', src.rekordbox.list]]
        .map(([app, l]) => { const p = pick(l, t); return p ? Object.assign(p, { app }) : null; }).filter(Boolean)
        .sort((a, b) => b.start - a.start);   // twee DJ-apps tegelijk: de laatst gestarte
      const best = cands[0] || null;
      if (best) delete best.start;
      const key = best ? JSON.stringify(best) : '';
      if (key !== last) { last = key; onChange(best); }
    } catch (e) { /* volgende keer opnieuw */ }
    finally { busy = false; }
  }
  return {
    supported,
    start() { if (!supported || timer) return; tick(); timer = setInterval(tick, o.pollMs || POLL_MS); },
    stop() { clearInterval(timer); timer = null; last = ''; },   // geen melding: media.js ruimt zelf op (en bij opnieuw starten komt alles opnieuw door)
    tick,
    // voor de knop "DJ-apps controleren" in de instellingen: wat is er gevonden?
    async probe() {
      seratoUp = true; procAt = now();   // de gebruiker vraagt er zelf om: dan mag de map Muziek gelezen worden
      for (const s of Object.values(src)) { s.sig = ''; s.readAt = 0; }
      await tick();
      const t = now(), fmt = (l) => l.slice().sort((x, y) => y.start - x.start).slice(0, 4).map((e) => ({ title: e.t, artist: e.a, deck: e.deck, played: e.played, ago: Math.round((t - e.start) / 1000), len: Math.round(e.len / 1000) }));
      const rep = (name, label, s, looked) => ({ app: label, found: !!s.file, file: s.file ? winPath(s.file).basename(s.file) : '', path: s.file || '', info: s.info || null,
        changed: s.file ? Math.round((t - Math.max(mtime(s.file), mtime(s.file + '-wal'))) / 1000) : null, looked: s.file ? [] : looked, err: s.err, tracks: fmt(s.list) });
      return { ok: true, now: last ? JSON.parse(last) : null, apps: [rep('serato4', 'Serato DJ (4 en nieuwer)', src.serato4, P.serato4), rep('serato3', 'Serato DJ (3 en ouder)', src.serato3, P.serato3), rep('rekordbox', 'rekordbox', src.rekordbox, [rbFile()])] };
    }
  };
}

module.exports = { create, openDb, parseCols, readWal, pick, parseSeratoSession, readSerato4, readRekordbox, rbTime, durMs, places, musicDirs, RB_PASS, MIX_MAX };
