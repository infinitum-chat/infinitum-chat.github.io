/* Support-tickets op de homepage, ook zonder account.
   Op "Ticket openen" krijg je altijd de keuze: met je account (dan open je de app) of zonder account (dan blijft alles hier, in een venster).
   Een ticket zonder account hoort bij een geheime code. Dit apparaat onthoudt hem (localStorage 'inf-ticket'); op een ander apparaat vul je hem in
   of volg je de link in de mail (#ticket=CODE). De server regelt de rest: POST /api/visitor-ticket en /api/ticket-photo. */
const EN = document.documentElement.lang === 'en', T = (nl, en) => (EN ? en : nl);
const PB_URL = 'https://infinitum-db.tail15ab2e.ts.net';   // zelfde adres als in landing.js en js/db.js
const KEY = 'inf-ticket', DEV_KEY = 'inf-ticket-dev', NAME_KEY = 'infinitum-naam';
const KINDS = [['login', T('Inloggen lukt niet', "I can't log in")], ['install', T('Installeren', 'Installing')], ['pay', T('Betalen', 'Payments')], ['account', T('Mijn account', 'My account')], ['bug', T('Iets werkt niet', "Something isn't working")], ['other', T('Iets anders', 'Something else')]];
const SRV_EN = {   // de server antwoordt in het Nederlands
  'Deze code klopt niet.': "This code isn't correct.", 'Dit ticket is al afgehandeld.': 'This ticket has already been closed.', 'Vul je naam in.': 'Enter your name.', 'Geef je ticket een onderwerp.': 'Give your ticket a subject.', 'Schrijf je vraag.': 'Write your question.',
  'Er ging iets mis. Ververs de pagina.': 'Something went wrong. Refresh the page.', 'Dit e-mailadres klopt niet.': "This email address isn't valid.", 'Je kunt nu geen ticket openen zonder account.': "You can't open a ticket without an account right now.",
  'Je hebt al een open ticket. Wacht tot dat is afgehandeld.': 'You already have an open ticket. Wait until it has been closed.', 'Je hebt vandaag al 3 tickets geopend. Probeer het morgen weer, of open een ticket met je account.': 'You have already opened 3 tickets today. Try again tomorrow, or open a ticket with your account.',
  'Het is nu heel druk. Probeer het later nog eens, of open een ticket met je account.': "It's very busy right now. Try again later, or open a ticket with your account.", 'Tickets zonder account kunnen nu niet.': "Tickets without an account aren't available right now.",
  'Rustig aan, wacht even met je volgende bericht.': 'Slow down, wait a moment before your next message.', 'Leeg bericht.': 'Empty message.', 'Dit ticket is vol.': 'This ticket is full.', 'Mailen kan nu niet.': "Email isn't available right now.",
  'Deze foto is te groot (max. 8 MB).': 'This photo is too large (max. 8 MB).', "In dit ticket kunnen geen foto's meer bij (max. 30).": "This ticket can't hold any more photos (max. 30).",
};
const store = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* privévenster */ } } };
const el = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((x) => x != null && x !== false)); return e;
};
const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  x: ic('<path d="M6 6l12 12M18 6 6 18"/>'), back: ic('<path d="m15 5-7 7 7 7"/>'), send: ic('<path d="M5 12h13M12 5l7 7-7 7"/>'), pic: ic('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'),
  user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 20c1.200-4 4.400-6 8-6s6.800 2 8 6"/>'), chat: ic('<path d="M20 12a8 8 0 0 1-11.600 7.100L4 20l1-4A8 8 0 1 1 20 12z"/>'), key: ic('<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3"/>'), more: ic('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  copy: ic('<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'), ok: ic('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
};
const norm = (s) => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 16 ? c : ''; };
const pretty = (c) => c.replace(/(.{4})(?=.)/g, '$1-');
const tf = new Intl.DateTimeFormat(EN ? 'en' : 'nl', { hour: EN ? 'numeric' : '2-digit', minute: '2-digit' }), df = new Intl.DateTimeFormat(EN ? 'en' : 'nl', { weekday: 'short', day: 'numeric', month: 'short' });

/* ---------- server ---------- */
async function send(path, init, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms); let r, j = null;
  try { r = await fetch(PB_URL + path, { method: 'POST', signal: ctl.signal, ...init }); j = await r.json().catch(() => null); }
  catch { throw Object.assign(new Error(T('Geen verbinding met de server. Probeer het zo nog eens.', "Can't reach the server. Try again in a moment.")), { net: true }); }
  finally { clearTimeout(t); }
  if (!r.ok || !j) { const m = String((j && j.message) || ''); throw Object.assign(new Error(EN ? SRV_EN[m] || 'Something went wrong. Try again.' : r.status < 500 && m ? m : 'Er ging iets mis. Probeer het nog eens.'), { status: r.status, net: r.status >= 500 }); }
  return j;
}
const api = (body) => send('/api/visitor-ticket', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 15000);

/* ---------- toestand ---------- */
const ST = { code: '', seen: 0, data: null, mode: '', timer: 0, wait: 0, busy: false, draft: {}, msg: '', opts: false, end: '' };
try { const x = JSON.parse(store.get(KEY) || 'null'); if (x && norm(x.code)) { ST.code = norm(x.code); ST.seen = +x.seen || 0; } } catch { /* kapotte opslag */ }
const save = () => store.set(KEY, ST.code ? JSON.stringify({ code: ST.code, seen: ST.seen }) : '');
const dev = () => { let d = store.get(DEV_KEY); if (!/^[A-Za-z0-9-]{16,64}$/.test(d)) { d = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); store.set(DEV_KEY, d); } return d; };
const news = () => (ST.data && !ST.data.ticket.lastMine && ST.data.ticket.lastAt > ST.seen ? ST.data.messages.filter((m) => !m.me && m.at > ST.seen).length : 0);

/* ---------- venster ---------- */
let root = null, box = null, before = null;
const fab = el('button', { type: 'button', class: 'tv-fab', hidden: true, onclick: () => show(ST.code ? 'chat' : 'end') });
document.body.append(fab);
function paintFab() {
  const n = news(), klaar = !ST.code && !!ST.end; fab.hidden = (!ST.code && !klaar) || !!ST.mode;   // klaar: afgehandeld terwijl het venster dicht was
    fab.setAttribute('aria-label', klaar ? T('Je ticket is afgehandeld', 'Your ticket has been closed') : n ? T(`Je ticket: ${n} nieuw`, `Your ticket: ${n} new`) : T('Je ticket openen', 'Open your ticket'));
  fab.innerHTML = klaar ? I.ok : I.chat; fab.append(el('span', {}, klaar ? T('Ticket afgehandeld', 'Ticket closed') : n ? T('Antwoord op je ticket', 'Reply to your ticket') : T('Je ticket', 'Your ticket'))); if (n) fab.append(el('i', { class: 'tv-dot' }, String(n)));
}
function close() {
  if (!root) return; const r = root; root = box = null; ST.mode = ''; ST.end = '';
  document.documentElement.classList.remove('tv-lock'); r.classList.add('weg'); setTimeout(() => r.remove(), 180);
  paintFab(); plan(); if (before && before.isConnected) before.focus({ preventScroll: true }); before = null;
}
function show(mode) {
  if (!root) {
    before = document.activeElement;
    box = el('div', { class: 'tv-box', role: 'dialog', tabindex: '-1' });
    root = el('div', { class: 'tv', onpointerdown: (e) => { if (e.target === root && ST.mode !== 'chat') close(); }, onkeydown: keys }, box);
    document.body.append(root);
  }
  ST.mode = mode; const chat = mode === 'chat';
  root.classList.toggle('chat', chat); chat ? box.removeAttribute('aria-modal') : box.setAttribute('aria-modal', 'true');
  document.documentElement.classList.toggle('tv-lock', !chat || matchMedia('(max-width:620px)').matches);
  paint(); paintFab(); plan(true);
}
function keys(e) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
  if (e.key !== 'Tab' || ST.mode === 'chat') return;
  const f = [...box.querySelectorAll('button,a[href],input,textarea')].filter((x) => !x.disabled && x.offsetParent !== null), a = f[0], z = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === a || document.activeElement === box)) { e.preventDefault(); z?.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a?.focus(); }
}
function frame(title, sub, back, ...body) {
  box.setAttribute('aria-label', title);
  box.replaceChildren(el('header', { class: 'tv-h' }, back ? el('button', { type: 'button', class: 'tv-ib', 'aria-label': T('Terug', 'Back'), html: I.back, onclick: back }) : null,
    el('div', { class: 'tv-ht' }, el('h3', {}, title), sub ? el('small', {}, sub) : null), el('button', { type: 'button', class: 'tv-ib', 'aria-label': T('Sluiten', 'Close'), html: I.x, onclick: close })), ...body.filter(Boolean));
}
const paint = () => { if (box) ({ choose: paintChoose, form: paintForm, code: paintCode, chat: paintChat, end: paintEnd })[ST.mode](); };

/* telefoon met toetsenbord open: het venster past in wat er nog zichtbaar is (iOS maakt de pagina zelf niet kleiner) */
const vv = window.visualViewport;
function fit() { if (!root) return; const on = vv && matchMedia('(max-width:620px)').matches && innerHeight - vv.height > 90; root.style.top = on ? vv.offsetTop + 'px' : ''; root.style.bottom = on ? 'auto' : ''; root.style.height = on ? vv.height + 'px' : ''; root.classList.toggle('kb', !!on); const l = on && box.querySelector('.tv-log'); if (l) l.scrollTop = l.scrollHeight; }
if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }

/* de keuze */
function paintChoose() {
  const name = store.get('infinitum-signed-in') === '1' ? store.get(NAME_KEY).slice(0, 20) : '';
  const card = (tag, props, icon, t, s) => el(tag, { ...props, class: 'tv-card' }, el('span', { class: 'tv-ci', html: icon }), el('span', { class: 'tv-ct' }, el('b', {}, t), el('small', {}, s)));
  frame(T('Ticket openen', 'Open a ticket'), T('Hoe wil je hulp krijgen?', 'How would you like to get help?'), null, el('div', { class: 'tv-b' },
    ST.code ? card('button', { type: 'button', onclick: () => show('chat') }, I.chat, T('Verder met je ticket', 'Continue your ticket'), ST.data ? ST.data.ticket.subject : T('Je hebt nog een open ticket', 'You still have an open ticket')) : null,
    card('a', { href: '/web#support' }, I.user, T('Met mijn account', 'With my account'), name ? T(`Je bent ingelogd als ${name}. Het gesprek staat in de app.`, `You're logged in as ${name}. The conversation is in the app.`) : T('Je logt in en het gesprek staat in de app.', 'You log in and the conversation is in the app.')),
    ST.code ? null : card('button', { type: 'button', onclick: () => show('form') }, I.chat, T('Zonder account', 'Without an account'), T('Je blijft hier op de site. Inloggen hoeft niet.', 'You stay here on the site. No need to log in.')),
    el('button', { type: 'button', class: 'tv-link', onclick: () => show('code') }, T('Ik heb al een ticketcode', 'I already have a ticket code'))));
  box.querySelector('.tv-card')?.focus({ preventScroll: true });
}

/* foto's: verkleinen en opnieuw opslaan als jpg; daarmee gaat ook de plek waar hij is gemaakt eruit */
async function shrink(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error(T('Dit bestand kunnen we niet als foto openen.', "We can't open this file as a photo.")); }
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k)), c = el('canvas', {});
  c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86)); if (!blob) throw new Error(T('Deze foto lukt niet.', "This photo doesn't work.")); return { blob, w, h };
}
async function sendPhoto(file, text) {
  const p = await shrink(file), f = new FormData(); f.append('code', ST.code); f.append('text', text || ''); f.append('w', p.w); f.append('h', p.h); f.append('file', p.blob, 'foto.jpg');
  take(await send('/api/ticket-photo', { body: f }, 60000));
}
const pickPhoto = (cb) => { const i = el('input', { type: 'file', accept: 'image/*' }); i.addEventListener('change', () => { if (i.files[0]) cb(i.files[0]); }); i.click(); };

/* het formulier */
let mailOn = false;
function paintForm() {
  const d = ST.draft, err = el('p', { class: 'tv-err', role: 'alert' });
  const inp = (k, o) => { const e = el(o.area ? 'textarea' : 'input', { class: 'tv-in', id: 'tv-' + k, ...o, area: null, oninput: () => { d[k] = e.value; } }); e.value = d[k] || ''; return e; };
  const name = inp('name', { maxlength: 30, autocomplete: 'given-name', placeholder: T('Hoe mogen we je noemen?', 'What should we call you?') }), subj = inp('subject', { maxlength: 80, placeholder: T('Bijv. ik krijg geen mail', "E.g. I'm not getting an email") }),
    text = inp('text', { area: true, rows: 5, maxlength: 2000, placeholder: T('Vertel zo duidelijk mogelijk wat er aan de hand is.', "Tell us as clearly as you can what's going on.") }), mail = inp('email', { type: 'email', maxlength: 200, autocomplete: 'email', placeholder: T('jij@voorbeeld.nl', 'you@example.com') });
  const chips = el('div', { class: 'tv-chips', role: 'radiogroup', 'aria-label': T('Waar gaat het over?', 'What is it about?') }, KINDS.map(([k, t]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(d.kind === k), onclick: (e) => { d.kind = k; for (const b of chips.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); } }, t)));
  const pic = el('div', { class: 'tv-pic' }), drawPic = () => { pic.replaceChildren(d.photo ? el('span', { class: 'tv-picn' }, el('span', { html: I.pic }), el('span', {}, d.photo.name || 'foto'), el('button', { type: 'button', class: 'tv-ib', 'aria-label': T('Foto weghalen', 'Remove photo'), html: I.x, onclick: () => { d.photo = null; drawPic(); } })) : el('button', { type: 'button', class: 'ghost sm', onclick: () => pickPhoto((f) => { d.photo = f; drawPic(); }) }, el('span', { class: 'tv-i', html: I.pic }), T('Foto toevoegen', 'Add a photo'))); };
  drawPic();
  const go = el('button', { type: 'submit', class: 'glow wide' }, T('Ticket openen', 'Open ticket')), fld = (id, t, e, hint) => el('div', { class: 'tv-f' }, el('label', { for: 'tv-' + id }, t), e, hint ? el('small', {}, hint) : null);
  const form = el('form', { class: 'tv-b', novalidate: true, onpaste: (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); d.photo = f; drawPic(); } }, onsubmit: async (e) => {
    e.preventDefault(); err.textContent = '';
    for (const [x, m] of [[name, T('Vul je naam in.', 'Enter your name.')], [subj, T('Geef je ticket een onderwerp.', 'Give your ticket a subject.')], [text, T('Schrijf je vraag.', 'Write your question.')]]) if (!x.value.trim()) { err.textContent = m; x.focus(); return; }
    go.disabled = true; go.textContent = T('Even wachten…', 'One moment…');
    try {
      const r = await api({ action: 'open', name: name.value, kind: d.kind || 'other', subject: subj.value, text: text.value, email: mailOn ? mail.value.trim() : '', lang: EN ? 'en' : 'nl', dev: dev() }), photo = d.photo;
      ST.code = r.code; ST.draft = {}; ST.opts = true; take(r);
      if (photo) { try { await sendPhoto(photo, ''); } catch (x) { ST.msg = T('Je ticket is geopend, maar de foto lukte niet. ', 'Your ticket is open, but the photo failed. ') + x.message; } }
      if (ST.mode === 'form') show('chat');
    } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = T('Ticket openen', 'Open ticket'); }
  } }, fld('name', T('Je naam', 'Your name'), name), el('div', { class: 'tv-f' }, el('span', { class: 'tv-l' }, T('Waar gaat het over?', 'What is it about?')), chips), fld('subject', T('Onderwerp', 'Subject'), subj), fld('text', T('Je vraag', 'Your question'), text), pic,
  mailOn ? fld('email', T('E-mail (hoeft niet)', 'Email (optional)'), mail, T('Je krijgt dan een mail als er een antwoord is.', "You'll get an email when there's a reply.")) : null,
  err, go, el('p', { class: 'tv-note' }, T('Alleen ons team leest dit. Is je vraag opgelost, dan wissen we het hele gesprek.', 'Only our team can read this. Once your question is solved, we delete the entire conversation.')));
  frame(T('Ticket zonder account', 'Ticket without an account'), '', () => show('choose'), form);
  if (matchMedia('(pointer:fine)').matches) name.focus({ preventScroll: true });
}

/* een code invullen */
function paintCode() {
  const err = el('p', { class: 'tv-err', role: 'alert' }), inp = el('input', { class: 'tv-in tv-code', id: 'tv-code', maxlength: 24, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCD-EFGH-JKLM-NPQR' }), go = el('button', { type: 'submit', class: 'glow wide' }, T('Ticket openen', 'Open ticket'));
  frame(T('Ticketcode invullen', 'Enter your ticket code'), '', () => show('choose'), el('form', { class: 'tv-b', novalidate: true, onsubmit: async (e) => {
    e.preventDefault(); const c = norm(inp.value); if (!c) { err.textContent = T('Een code heeft 16 letters en cijfers.', 'A code has 16 letters and digits.'); return; }
    go.disabled = true; err.textContent = ''; try { await useCode(c); } catch (x) { err.textContent = x.message; go.disabled = false; }
  } }, el('div', { class: 'tv-f' }, el('label', { for: 'tv-code' }, T('Je kreeg deze code toen je het ticket opende.', 'You got this code when you opened the ticket.')), inp), err, go));
  inp.focus({ preventScroll: true });
}
async function useCode(c) {
  const r = await api({ action: 'get', code: c });
  if (r.status !== 'open') { if (ST.code === c) forget(); ST.end = r.status; show('end'); return; }
  if (ST.code !== c) { ST.code = c; ST.seen = 0; ST.data = null; } take(r); show('chat');
}

/* klaar */
function paintEnd() {
  const st = ST.end, linked = st === 'linked';
  frame(linked ? T('Gekoppeld aan je account', 'Linked to your account') : st === 'blocked' ? T('Ticket gesloten', 'Ticket closed') : T('Ticket afgehandeld', 'Ticket closed'), '', null, el('div', { class: 'tv-b tv-end' }, el('span', { class: 'tv-ok', html: linked ? I.user : I.ok }),
    el('p', {}, linked ? T('Je ticket staat nu in de app. Daar krijg je ook een melding bij een antwoord.', "Your ticket is now in the app. You'll also be notified there when there's a reply.") : st === 'blocked' ? T('Ons team heeft dit ticket gesloten. Het gesprek is gewist.', 'Our team closed this ticket. The conversation has been deleted.') : T('Je ticket is afgehandeld en het gesprek is gewist. Heb je nog een vraag, open dan gerust een nieuw ticket.', 'Your ticket has been handled and the conversation has been deleted. Got another question? Feel free to open a new ticket.')),
    linked ? el('a', { class: 'glow', href: '/web' }, 'Open Infinitum') : el('button', { type: 'button', class: 'glow', onclick: close }, T('Sluiten', 'Close'))));
  box.focus({ preventScroll: true });
}
function forget() { ST.code = ''; ST.data = null; ST.seen = 0; ST.msg = ''; ST.opts = false; save(); paintFab(); }

/* ---------- het gesprek ---------- */
function rich(text) {   // links aanklikbaar, verder platte tekst
  const f = document.createDocumentFragment(); let i = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"']{3,400}/g)) { const u = m[0].replace(/[.,!?;:)\]]+$/, ''); f.append(text.slice(i, m.index), el('a', { href: u, target: '_blank', rel: 'noopener noreferrer nofollow' }, u)); i = m.index + u.length; }
  f.append(text.slice(i)); return f;
}
const photoUrl = (p) => (p && /^\/api\/files\/ticketPhotos\/[A-Za-z0-9]{5,40}\/[A-Za-z0-9_.-]{1,250}$/.test(p.path) ? PB_URL + p.path : '');
function viewPhoto(u) {
  const prev = document.activeElement, v = el('div', { class: 'tv-view', role: 'dialog', 'aria-label': T('Foto', 'Photo'), tabindex: '-1', onclick: () => weg(), onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); weg(); } } }, el('img', { src: u, alt: T('Foto', 'Photo') }), el('button', { type: 'button', class: 'tv-ib', 'aria-label': T('Sluiten', 'Close'), html: I.x }));
  const weg = () => { v.remove(); prev?.focus?.({ preventScroll: true }); }; document.body.append(v); v.focus();
}
function messages() {
  const out = []; let pd = '', prev = null;
  for (const m of ST.data.messages) {
    const d = new Date(m.at), day = d.toDateString(), first = day !== pd || !prev || prev.me !== m.me || prev.name !== m.name || m.at - prev.at > 3e5, u = photoUrl(m.photo);
    if (day !== pd) out.push(el('div', { class: 'tv-day' }, day === new Date().toDateString() ? T('Vandaag', 'Today') : df.format(d)));
    out.push(el('div', { class: 'tv-m' + (m.me ? ' me' : '') + (first ? '' : ' on') }, first ? el('small', {}, m.me ? '' : el('b', {}, m.name), m.me ? null : el('span', { class: 'tv-team' }, 'team'), tf.format(d)) : null,
      u ? el('button', { type: 'button', class: 'tv-ph', 'aria-label': T('Foto bekijken', 'View photo'), onclick: () => viewPhoto(u), style: `aspect-ratio:${Math.max(.4, Math.min(3, m.photo.w / m.photo.h || 1))}` }, el('img', { src: u, alt: '', loading: 'lazy' })) : null, m.text ? el('div', { class: 'tv-w' }, rich(m.text)) : null));
    pd = day; prev = m;
  }
  if (ST.data.messages.every((m) => m.me)) out.push(el('p', { class: 'tv-note' }, T('Ons team heeft je vraag gekregen. Je kunt deze pagina gerust sluiten: het antwoord staat hier als je terugkomt.', "Our team has received your question. You can close this page: the answer will be here when you come back.")));
  return out;
}
function options() {
  const d = ST.data, err = el('p', { class: 'tv-err', role: 'alert' }), copied = (b, t) => { const old = b.lastChild.textContent; navigator.clipboard?.writeText(t).then(() => { b.lastChild.textContent = T('Gekopieerd', 'Copied'); setTimeout(() => { b.lastChild.textContent = old; }, 1600); }).catch(() => {}); };
  const mail = el('input', { class: 'tv-in', type: 'email', maxlength: 200, autocomplete: 'email', 'aria-label': 'E-mail', placeholder: T('jij@voorbeeld.nl', 'you@example.com') });
  const setMail = async (m) => { err.textContent = ''; try { take(await api({ action: 'email', code: ST.code, email: m, lang: EN ? 'en' : 'nl' })); paintChat(); } catch (x) { err.textContent = x.message; } };
  return el('div', { class: 'tv-opt', id: 'tv-opt' }, el('div', { class: 'tv-row' }, el('div', {}, el('b', {}, T('Je ticketcode', 'Your ticket code')), el('code', {}, pretty(ST.code)), el('small', {}, T('Hiermee open je dit ticket op een ander apparaat. Deel hem met niemand.', "Use it to open this ticket on another device. Don't share it with anyone."))),
    el('button', { type: 'button', class: 'ghost sm', onclick: (e) => copied(e.currentTarget, pretty(ST.code)) }, el('span', { class: 'tv-i', html: I.copy }), el('span', {}, T('Kopiëren', 'Copy')))),
  d.mail ? el('div', { class: 'tv-row' }, d.email ? [el('div', {}, el('b', {}, T('Mail bij een antwoord', 'Email when there is a reply')), el('small', {}, d.email)), el('button', { type: 'button', class: 'ghost sm', onclick: () => setMail('') }, T('Uitzetten', 'Turn off'))]
    : el('form', { class: 'tv-mail', novalidate: true, onsubmit: (e) => { e.preventDefault(); if (mail.value.trim()) setMail(mail.value.trim()); } }, el('b', {}, T('Mail krijgen bij een antwoord?', 'Get an email when there is a reply?')), el('div', {}, mail, el('button', { type: 'submit', class: 'ghost sm' }, T('Aanzetten', 'Turn on'))))) : null, err,
  el('div', { class: 'tv-acts' }, el('a', { class: 'ghost sm', href: '/web#ticket=' + ST.code }, el('span', { class: 'tv-i', html: I.user }), T('Koppel aan mijn account', 'Link to my account')),
    el('button', { type: 'button', class: 'ghost sm', onclick: async (e) => { const b = e.currentTarget; if (!confirm(T('Is je vraag opgelost? Het hele gesprek wordt dan gewist.', 'Is your question solved? The entire conversation will be deleted.'))) return; b.disabled = true; try { await api({ action: 'close', code: ST.code }); forget(); ST.end = 'done'; show('end'); } catch (x) { err.textContent = x.message; b.disabled = false; } } }, el('span', { class: 'tv-i', html: I.ok }), T('Mijn vraag is opgelost', 'My question is solved'))));
}
function paintChat() {
  if (!ST.data) { frame(T('Je ticket', 'Your ticket'), '', null, el('div', { class: 'tv-b tv-end' }, el('p', {}, ST.msg || T('Laden…', 'Loading…')))); box.focus({ preventScroll: true }); return; }
  const d = ST.data, sub = () => (ST.data.ticket.helper ? T(`${ST.data.ticket.helper} helpt je`, `${ST.data.ticket.helper} is helping you`) : ST.data.ticket.lastMine ? T('Wacht op antwoord', 'Waiting for a reply') : T('Beantwoord', 'Answered'));
  const log = el('div', { class: 'tv-log', role: 'log', 'aria-live': 'polite' }, messages()), err = el('p', { class: 'tv-err', role: 'alert' }, ST.msg); ST.msg = '';
  const ta = el('textarea', { rows: 1, maxlength: 2000, 'aria-label': T('Je bericht', 'Your message'), placeholder: T('Schrijf een bericht…', 'Write a message…') }); ta.value = ST.draft.chat || '';
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 130) + 'px'; };
  let busy = false; const run = async (f) => { if (busy) return; busy = true; go.disabled = pic.disabled = true; err.textContent = ''; try { await f(); } catch (x) { err.textContent = x.message; if (x.status === 400) poll(); } busy = false; go.disabled = pic.disabled = false; };
  const text = () => run(async () => { const t = ta.value.trim(); if (!t) return; ta.value = ''; ST.draft.chat = ''; grow(); try { take(await api({ action: 'send', code: ST.code, text: t })); } catch (x) { ta.value = ST.draft.chat = t; grow(); throw x; } });
  const photo = (f) => run(async () => { err.textContent = T('Foto versturen…', 'Sending photo…'); await sendPhoto(f, ''); err.textContent = ''; });
  const go = el('button', { type: 'submit', class: 'tv-ib tv-go', 'aria-label': T('Versturen', 'Send'), html: I.send }), pic = el('button', { type: 'button', class: 'tv-ib', 'aria-label': T('Foto sturen', 'Send a photo'), html: I.pic, onclick: () => pickPhoto(photo) });
  ta.addEventListener('input', () => { ST.draft.chat = ta.value; grow(); }); ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); text(); } });
  ta.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); photo(f); } });
  frame(d.ticket.subject, sub(), null, ST.opts ? options() : null, log, err, el('form', { class: 'tv-c', onsubmit: (e) => { e.preventDefault(); text(); if (!matchMedia('(pointer:fine)').matches) ta.focus(); } }, pic, ta, go));
  box.querySelector('.tv-h').lastChild.before(el('button', { type: 'button', class: 'tv-ib', 'aria-label': T('Code en opties', 'Code and options'), title: T('Code en opties', 'Code and options'), 'aria-expanded': String(ST.opts), html: I.more, onclick: () => { ST.opts = !ST.opts; paintChat(); box.querySelector('.tv-h [aria-expanded]')?.focus(); } }));
  ST.fresh = () => { const end = log.scrollHeight - log.scrollTop - log.clientHeight < 90; log.replaceChildren(...messages()); const s = box.querySelector('.tv-ht small'); if (s) s.textContent = sub(); if (end) log.scrollTop = log.scrollHeight; };
  log.scrollTop = log.scrollHeight; grow(); (matchMedia('(pointer:fine)').matches ? ta : box).focus({ preventScroll: true }); seen();
}
const looking = () => ST.mode === 'chat' && !document.hidden;
function seen() { if (looking() && ST.data && ST.data.ticket.lastAt > ST.seen) { ST.seen = ST.data.ticket.lastAt; save(); } }
/* een antwoord van de server verwerken */
function take(r) {
  if (!r || r.same) return;
  if (r.status !== 'open') { const open = ST.mode === 'chat', was = !!ST.code; forget(); if (open) { ST.end = r.status; show('end'); } else if (was) { ST.end = r.status; paintFab(); } return; }
  const same = ST.data && ST.data.ver === r.ver, had = !!ST.data; ST.data = r;
  if (ST.mode === 'chat') { if (!had) paintChat(); else if (!same && ST.fresh) ST.fresh(); }
  seen(); save(); paintFab();
}

/* ---------- kijken of er iets nieuws is: vaak als je meekijkt, af en toe als het venster dicht is ---------- */
function plan(now) { clearTimeout(ST.timer); if (!ST.code || document.hidden) return; ST.timer = setTimeout(poll, now ? 50 : ST.wait || (looking() ? 4000 : 30000)); }
async function poll() {
  clearTimeout(ST.timer); if (!ST.code || ST.busy) return; ST.busy = true; const code = ST.code;
  try { const r = await api({ action: 'get', code, ver: ST.data ? ST.data.ver : '', seen: looking() }); ST.wait = 0; if (ST.code === code) take(r); }
  catch (x) {
    if (x.status === 400 && ST.code === code) { const open = ST.mode === 'chat'; forget(); ST.end = 'done'; if (open) show('end'); else paintFab(); }   // de code bestaat niet meer
    else { ST.wait = Math.min(120000, (ST.wait || 5000) * 2); if (ST.mode === 'chat' && !ST.data) { ST.msg = x.message; paintChat(); } }
  }
  ST.busy = false; plan();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { ST.wait = 0; poll(); seen(); paintFab(); } else clearTimeout(ST.timer); });
window.addEventListener('storage', (e) => { if (e.key === KEY && !ST.mode) { try { const x = JSON.parse(e.newValue || 'null'); ST.code = x ? norm(x.code) : ''; ST.seen = x ? +x.seen || 0 : 0; ST.data = null; } catch { /* laat maar */ } paintFab(); plan(true); } });

/* ---------- begin ---------- */
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href="/web#support"]'); if (!a || a.closest('.tv') || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault(); show('choose');
  api({ action: 'info' }).then((r) => { const m = r.mail === true; if (m !== mailOn) { mailOn = m; if (ST.mode === 'form') paintForm(); } }).catch(() => {});
});
function fromHash() {   // de link uit de mail
  const m = /^#ticket=([A-Za-z0-9-]{16,24})$/.exec(location.hash), c = m && norm(m[1]); if (!c) return;
  history.replaceState(null, '', location.pathname + location.search);
  ST.code = c; ST.seen = 0; ST.data = null; save(); show('chat');
}
window.addEventListener('hashchange', fromHash); fromHash(); paintFab(); plan(true);
