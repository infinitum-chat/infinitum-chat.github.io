/* Het beheerpaneel (Admin).
   Dit hoort bij js/app.js en wordt pas geladen als je het nodig hebt. A = wat het van app.js gebruikt (zie BEHEER_A daar): heeft een stuk hier iets
   nieuws uit app.js nodig, zet het dan op beide plekken erbij. Wat in app.js met let staat en verandert, lees je hier als A.naam. */
export default function (A) {
  const {
    _t, _ta, _x, _nl, db, BACKEND, pbCall, collection, doc, getDoc, getDocs, setDoc, deleteDoc, query, orderBy, limit, onSnapshot, serverTimestamp, writeBatch, deleteField, 
    ADM_IC, VIC, ZM, zsrect, wek, zeker, IS_IPAD, MY_OS, PB_ADMIN, $, h, svg, I, PROF, safeImg, avatar, refreshAvatars, tf, dayLabel, toast, fbErr, TIERS, tierKey, S, 
    FEATURES, PIN, setView, renderSidebar, showMain, isMediaText, safeMedia, thumbUrl, prepareImage, uploadMedia, FILE_ICON, FILE_WARN, fmtBytes, fileUrl, fileLeft, 
    downloadChatFile, AUDIO_EXT, VIDEO_EXT, audioPlayer, videoPlayer, PLAYERS, jumpTo, openCtx, dlg, openDialog, closeDialog, OFFICIAL, GENERAL, chanMsgCol, chIcon, srvAvatar, 
    srvApi, srvErr, spaSrv, SLA, slaSetCount, IDD, setIdd, iddShow, GRAP, GRAPJES, setGrap, grapStart, LUI, pushPing, applyOpen, BADGES, TIER_ORDER, SUBS, syncSubsWatch, 
    featureRows, NAV, modStatus, modWhen, isModUid, MODV, SPAM_MIN, SPAM_RULES, pageHead, MAP, mapAgo, MAP_MIN_EVERY, MAPA, mapCfgLim, mapHours, mapMins, SPK, QST, QST_TYPES, 
    qstUnit, nlNum, spaWhen, spaPb, spaSparks, RARITY, rarName, SHOP_TIERS, tierTag, tierPicker, SHOP_CATS, catsFrom, shopCat, SHOP, shopArt, rarTag, shopPrice, fxTry, SRH, 
    LB, SSN, ssnReward, ssnIcon, ssnPart, ssnShut, ssnDay, GVA_KIND, gvaReward, PLN_P, plnDate, SIA_ICON, SIA, siaLoad, siaOpen, FX_TEMPLATES, FX_WHAT, FX_PREVIEW, CR, RV, 
    crCat, crRange, crArt, aiLog, RPT_TAKEOVER_MS, RPT, rptNotes, stopRptPanel, ADM_TABLE, ADM_SECS, fmtWhen, pinLockedNow, introUrlOk, openIntro, ADMT, VOICE, CALLS, FEED, SPEL, 
    STK, IDEE
  } = A;
// v1.0 pb51: de knop in Admin -> Mensen opent alleen nog Firebase Authentication (inlogaccounts); de rest van de data staat in PocketBase
const FIREBASE_OVERVIEW = 'https://console.firebase.google.com/u/0/project/chat-a5794/authentication/users';
const PB_LOGO = () => PB_ADMIN() + '/_/images/logo_white.svg';
const firestoreUserUrl = (uid) => PB_ADMIN() ? `${PB_ADMIN()}/_/#/collections?collection=users&recordId=${encodeURIComponent(uid)}` : `https://console.firebase.google.com/u/0/project/chat-a5794/firestore/databases/-default-/data/~2Fusers~2F${encodeURIComponent(uid)}`;
function buildListingAdmin() {
  const box = h('div', { class: 'adm-card sla' });
  const load = async (action, sid, reason) => {
    SLA.busy = true; paint();
    try { const r = await srvApi('srv-listing-admin', action === 'list' ? { action } : { action, sid, reason }); SLA.items = r.items || []; SLA.err = ''; slaSetCount(SLA.items.filter(x => x.status === 'pending').length); }
    catch (e) { SLA.err = srvErr(e); if (!SLA.items) SLA.items = []; }
    SLA.busy = false; paint();
  };
  const ask = async (it, action) => {
    const reason = await A.vulIn(action === 'reject' ? `Waarom wordt “${it.name}” niet goedgekeurd? (de eigenaar ziet dit)` : `Waarom wordt “${it.name}” verborgen? (de eigenaar ziet dit)`, '', 'Versturen');
    if (reason === null) return;
    load(action, it.sid, reason.trim());
  };
  const tabs = [['pending', 'Wachtend'], ['approved', 'Goedgekeurd'], ['rejected', 'Afgewezen'], ['hidden', 'Verborgen']];
  const paint = () => {
    const list = (SLA.items || []).filter(x => x.status === SLA.filter);
    const n = (k) => (SLA.items || []).filter(x => x.status === k).length;
    box.classList.toggle('busy', SLA.busy);
    box.replaceChildren(
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: I.compass }), h('span', { class: 'item-text' }, h('b', { text: 'Servers zoeken: advertenties' }), h('small', { text: 'Keur goed welke servers bij Servers zoeken staan. De eigenaar krijgt een melding.' }))),
      h('div', { class: 'sla-tabs' }, tabs.map(([k, t]) => h('button', { class: 'disc-tag' + (SLA.filter === k ? ' on' : ''), type: 'button', text: t + (SLA.items ? ' (' + n(k) + ')' : ''), onclick: () => { SLA.filter = k; paint(); } }))),
      SLA.err ? h('p', { class: 'err', text: SLA.err }) : null,
      h('div', { class: 'fla-list' }, SLA.items === null ? h('p', { class: 'hint', text: 'Laden…' }) : list.length ? list.map(it => h('div', { class: 'fla-row sla-row' },
        srvAvatar({ name: it.name, icon: it.icon }, 40),
        h('div', { class: 'fla-main' }, h('b', { text: it.name }),
          h('small', { text: `van @${it.ownerName} · ${it.members} ${it.members === 1 ? 'lid' : 'leden'} · ${it.joinMode === 'request' ? 'op aanvraag' : 'direct lid worden'}` + (it.reason ? ' · reden: ' + it.reason : '') }),
          h('p', { class: 'sla-desc', text: it.desc }),
          it.tags.length ? h('div', { class: 'disc-ctags' }, it.tags.map(tg => h('span', { class: 'disc-tag', text: tg }))) : null),
        h('div', { class: 'fla-acts' },
          it.status !== 'approved' ? h('button', { class: 'glow sm', type: 'button', disabled: SLA.busy, text: 'Goedkeuren', onclick: () => load('approve', it.sid) }) : null,
          it.status === 'pending' ? h('button', { class: 'ghost sm', type: 'button', disabled: SLA.busy, text: 'Afwijzen', onclick: () => ask(it, 'reject') }) : null,
          it.status === 'approved' ? h('button', { class: 'ghost sm danger', type: 'button', disabled: SLA.busy, text: 'Verbergen', onclick: () => ask(it, 'hide') }) : null)))
        : h('p', { class: 'hint', text: SLA.filter === 'pending' ? 'Er wacht niets op goedkeuring.' : 'Niets in deze lijst.' })));
  };
  paint(); load('list');
  return box;
}

// admin: het abonnement van iemand direct wijzigen of stopzetten (tier = 'free'), met een optioneel bericht
async function adminSetTier(u, tier, note, btns) {
  btns.forEach(b => { b.disabled = true; });
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'subscriptions', u.uid), {
      username: String(u.username || _t('Onbekend')).slice(0, 20), tier, status: 'approved',
      decidedBy: S.me.uid, decidedAt: serverTimestamp(), note: String(note || '').trim().slice(0, 200)
    });
    batch.update(doc(db, 'users', u.uid), { tier });
    const msg = String(note || '').trim().slice(0, 200);
    const nref = doc(collection(db, 'notifications'));
    batch.set(nref, notifDoc(u.uid, 'sub_changed',
      tier === 'free' ? 'Je abonnement is stopgezet' : 'Je hebt nu ' + TIERS[tier].name,
      msg || (tier === 'free' ? 'Een moderator heeft je abonnement stopgezet.' : 'Een moderator heeft je abonnement gewijzigd.')));
    await batch.commit();
    pushPing({ type: 'inbox', nid: nref.id });
    toast(tier === 'free' ? _t('Abonnement van {0} is stopgezet.', u.username || _t('gebruiker')) : _t('{0} heeft nu {1}.', u.username || _t('Gebruiker'), TIERS[tier].name));
    return true;
  } catch (e) { toast(fbErr(e)); btns.forEach(b => { b.disabled = false; }); return false; }
}

// admin: de tabel "welke functie zit in welk abonnement" aanpassen (Firestore -> features)
function buildFeatureEditor(onDone) {
  const seeded = !FEATURES.length;   // nog niets in Firestore: dan slaan we alle standaardrijen op
  const rows = featureRows().map(f => ({ id: f.id, orig: f, name: String(f.name), free: f.free, plus: f.plus, prime: f.prime }));
  const gone = [];
  const list = h('div', { class: 'fe-list' });
  const err = h('p', { class: 'err' });
  const mode = (v) => v === true ? 'yes' : (typeof v === 'string' && v.trim() ? 'txt' : 'no');
  const norm = (v) => v === true ? true : (typeof v === 'string' && v.trim() ? v.trim().slice(0, 30) : false);

  const cell = (r, t) => {
    const sel = h('select', { class: 'inp fe-sel', 'aria-label': TIERS[t].name },
      h('option', { value: 'yes', text: 'Ja' }), h('option', { value: 'no', text: 'Nee' }), h('option', { value: 'txt', text: 'Tekst' }));
    const txt = h('input', { class: 'inp fe-txt', maxlength: 30, placeholder: 'bijv. 10 MB', autocomplete: 'off' });
    sel.value = mode(r[t]); txt.value = typeof r[t] === 'string' ? r[t] : '';
    const box = h('div', { class: 'fe-cell' }, h('small', { class: 'fe-lab', text: TIERS[t].name }), sel, txt);
    const sync = () => { txt.hidden = sel.value !== 'txt'; r[t] = sel.value === 'yes' ? true : sel.value === 'no' ? false : txt.value; box.dataset.v = sel.value; };   // pb158: kleur per keuze
    sel.addEventListener('change', sync); txt.addEventListener('input', sync); sync();
    return box;
  };

  const paint = () => {
    list.replaceChildren(...rows.map((r, i) => {
      const nm = h('input', { class: 'inp fe-name', maxlength: 60, autocomplete: 'off', placeholder: 'Naam van de functie' });
      nm.value = r.name; nm.addEventListener('input', () => { r.name = nm.value; });
      const move = (d) => () => { const j = i + d; if (j < 0 || j >= rows.length) return; [rows[i], rows[j]] = [rows[j], rows[i]]; paint(); };
      // pb158: één regel per functie, met de versies als kolommen (op een telefoon weer onder elkaar)
      return h('div', { class: 'fe-row', role: 'row' },
        h('span', { class: 'fe-nr', text: String(i + 1) }), nm,
        ...TIER_ORDER.map(t => cell(r, t)),
        h('div', { class: 'fe-acts' },
          h('button', { class: 'ghost sm', type: 'button', html: I.up, title: 'Omhoog', 'aria-label': 'Omhoog', disabled: i === 0, onclick: move(-1) }),
          h('button', { class: 'ghost sm', type: 'button', html: I.down, title: 'Omlaag', 'aria-label': 'Omlaag', disabled: i === rows.length - 1, onclick: move(1) }),
          h('button', { class: 'btn-no', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': 'Functie verwijderen',
            onclick: () => { const [x] = rows.splice(i, 1); if (x.id) gone.push(x.id); paint(); } })));
    }));
    count.textContent = rows.length === 1 ? '1 functie' : rows.length + ' functies';
  };
  const count = h('small', { class: 'fe-count' });
  const head = h('div', { class: 'fe-head', role: 'row', 'aria-hidden': 'true' }, h('span', { text: '#' }), h('span', { text: 'Functie' }), ...TIER_ORDER.map(t => h('span', { text: TIERS[t].name })), h('span'));

  const close = () => onDone?.();
  const add = h('button', { class: 'ghost sm', type: 'button', text: '+ Functie toevoegen', onclick: () => {
    rows.push({ id: null, orig: null, name: '', free: false, plus: false, prime: false }); paint();
    list.lastElementChild?.querySelector('.fe-name')?.focus();
  } });
  const cancel = h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: close });
  const save = h('button', { class: 'glow', type: 'button', text: 'Tabel opslaan' });
  save.onclick = async () => {
    err.textContent = '';
    if (rows.some(r => !r.name.trim())) { err.textContent = 'Elke functie heeft een naam nodig.'; return; }
    save.disabled = true;
    try {
      const ops = [];
      rows.forEach((r, i) => {
        const data = { name: r.name.trim().slice(0, 60), order: i + 1, free: norm(r.free), plus: norm(r.plus), prime: norm(r.prime) };
        const o = r.orig;
        const same = !seeded && o && o.name === data.name && +o.order === data.order && norm(o.free) === data.free && norm(o.plus) === data.plus && norm(o.prime) === data.prime;
        if (same) return;
        ops.push(setDoc(doc(db, 'features', r.id || doc(collection(db, 'features')).id), data));
      });
      for (const id of gone) ops.push(deleteDoc(doc(db, 'features', id)));
      await Promise.all(ops);
      toast('Tabel opgeslagen.');
      close();
    } catch (e) { err.textContent = fbErr(e); }
    finally { save.disabled = false; }
  };

  paint();
  return h('div', { class: 'fe' },
    h('div', { class: 'adm-card-h fe-h' }, h('span', { class: 'set-ic', html: ADM_TABLE }), h('span', { class: 'item-text' }, h('b', { text: 'Tabel bewerken' }),
      h('small', { text: 'Kies per versie of de functie erbij zit (Ja), niet erbij zit (Nee) of een eigen tekst heeft, zoals "10 MB". Met de pijltjes verander je de volgorde.' })), count),
    h('div', { class: 'fe-table', role: 'table', 'aria-label': 'Functies per versie' }, head, list),
    h('div', { class: 'fe-foot' }, add, err, h('div', { class: 'dlg-actions' }, cancel, save)));
}

// admin: abonnement van één gebruiker wijzigen (v1.0 pb48: staat nu in het ⋮-menu van Mensen, niet meer in de rij zelf)
function openTierDialog(u) {
  const cur = tierKey(u), shown = u.username || 'gebruiker';
  const sel = h('select', { class: 'inp', 'aria-label': 'Abonnement van ' + shown },
    TIER_ORDER.map(t => h('option', { value: t, text: t === 'free' ? 'Gratis (stopzetten)' : TIERS[t].name })));
  sel.value = cur;
  const note = h('textarea', { class: 'inp', rows: 2, maxlength: 200, placeholder: 'Bericht aan de gebruiker (optioneel), bijvoorbeeld waarom je het abonnement wijzigt' });
  const err = h('p', { class: 'err' });
  const go = h('button', { class: 'btn-ok', type: 'button', text: 'Toepassen' });
  go.onclick = async () => {
    err.textContent = '';
    if (sel.value === cur) { err.textContent = 'Kies eerst een ander abonnement.'; return; }
    if (await adminSetTier(u, sel.value, note.value, [go])) closeDialog();
  };
  openDialog(h('h3', { text: `Abonnement van ${shown}` }),
    h('p', { class: 'sub', text: `Nu: ${TIERS[cur].name}. De gebruiker krijgt een melding met jouw bericht.` }),
    h('label', { class: 'lbl', text: 'Nieuw abonnement' }), sel,
    h('label', { class: 'lbl', text: 'Bericht (optioneel)' }), note, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}

// admin: één abonnee in de lijst; alle acties zitten in het ⋮-menu
function subscriberRow(u) {
  const cur = tierKey(u);
  const copy = h('button', { class: 'uid-copy', type: 'button', html: I.copy, title: 'User-ID kopiëren', 'aria-label': 'User-ID van ' + (u.username || 'gebruiker') + ' kopiëren',
    onclick: async () => { try { await navigator.clipboard.writeText(u.uid); toast('User-ID gekopieerd.'); } catch { toast('User-ID: ' + u.uid); } } });
  // ⋮-menu: abonnement wijzigen, profiel resetten, moderatie, account verwijderen
  const moreBtn = h('button', { class: 'icon-btn more-btn', type: 'button', html: I.more, title: 'Meer opties', 'aria-label': 'Meer opties voor ' + (u.username || 'gebruiker'),
    onclick: e => {
      e.stopPropagation();
      const r = zsrect(moreBtn);
      const items = [{ icon: I.star, label: 'Abonnement wijzigen…', run: () => openTierDialog(u) },
        { icon: I.user, label: 'Profiel resetten', run: () => openResetDialog(u) }];
      if (PB_ADMIN()) items.push({ icon: `<img class="pb-ic" src="${PB_LOGO()}" alt="" width="18" height="18">`, label: 'Openen in PocketBase', run: () => window.open(firestoreUserUrl(u.uid), '_blank', 'noopener,noreferrer') });
      if (!(u.uid === S.me.uid || isModUid(u.uid))) {
        items.push({ icon: I.shield, label: 'Moderatie', run: () => openModDialog(u) });
        items.push({ icon: I.trash, label: 'Account verwijderen…', danger: true, run: () => ADMT.openDeleteUser(u) });
      }
      openCtx(r.right - 200 * ZM.z, r.bottom + 4, items);
    } });
  // v1.0 pb49: compacte kaart, zodat er meerdere naast elkaar passen (zie .pp-grid in styles.css)
  const isMod = BADGES.some(b => b.id === 'moderator' && Array.isArray(b.users) && b.users.includes(u.uid));
  return h('div', { class: 'pp-card' },
    avatar(u.uid, u.username, 40, true),
    h('div', { class: 'pp-main' },
      h('div', { class: 'pp-top' }, h('b', { text: u.username || 'Onbekend' }), cur !== 'free' ? h('span', { class: 'pp-tier ' + cur, text: TIERS[cur].name }) : null, isMod ? h('span', { class: 'pp-tier mod', text: 'moderator' }) : null),
      h('div', { class: 'pp-id' }, h('code', { class: 'uid', text: u.uid }), copy)),
    moreBtn);
}

const notifDoc = (uid, type, title, text) => ({
  uid, type, title: String(title).slice(0, 80), text: String(text || '').slice(0, 400),
  by: S.me.uid, byName: String(S.profile?.username || _t('Moderator')).slice(0, 20), createdAt: serverTimestamp(), read: false
});
const MOD_REASONS = _ta(['Spam of reclame', 'Beledigen, pesten of intimideren', 'Haat of discriminatie', 'Ongepaste of schokkende inhoud',
  'Oplichting of verdacht gedrag', 'Doen alsof je iemand anders bent', 'Persoonlijke gegevens van anderen delen', 'Andere huisregels overtreden'], 0, 1, 2, 3, 4, 5, 6, 7);
const MOD_HOURS = [_ta([1, '1 uur'], 1), _ta([6, '6 uur'], 1), _ta([24, '24 uur'], 1), _ta([72, '3 dagen'], 1), _ta([168, '7 dagen'], 1)];

// de anonieme melding: afzender is altijd "Moderatie", nooit de moderator zelf
const modNotifDoc = (uid, type, title, text) => ({
  uid, type, title: String(title).slice(0, 80), text: String(text || '').slice(0, 400),
  by: 'moderation', byName: _t('Moderator'), createdAt: serverTimestamp(), read: false
});
const modBody = (reasons, note) => [reasons.length ? `Reden: ${reasons.join(', ')}.` : '', note ? (reasons.length ? 'Toelichting: ' : 'Reden: ') + note : ''].filter(Boolean).join('\n');

async function applyModAction(u, kind, { reasons, note, hours }) {
  const ref = doc(db, 'moderation', u.uid);
  const prevSnap = await getDoc(ref), prev = prevSnap.exists() ? prevSnap.data() : {};
  const warns = prev.warns || 0, tos = prev.timeouts || 0;
  const data = { warns: warns + (kind === 'warn' ? 1 : 0), timeouts: tos + (kind === 'timeout' ? 1 : 0), banned: kind === 'ban', updatedAt: serverTimestamp(),
    last: { kind, reasons, note, at: serverTimestamp() } };
  if (kind === 'timeout') { data.timeoutAt = serverTimestamp(); data.timeoutHours = hours; }
  else {
    if (prev.timeoutAt) data.timeoutAt = prev.timeoutAt;
    data.timeoutHours = kind === 'lift' ? 0 : (prev.timeoutHours || 0);
    if (!prev.timeoutAt && !data.timeoutHours) delete data.timeoutHours;
  }
  const name = String(u.username || 'Onbekend').slice(0, 20);
  const body = modBody(reasons, note), label = (MOD_HOURS.find(x => x[0] === hours) || [0, ''])[1];
  const n = {
    warn: ['mod_warning', 'Waarschuwing van de moderators', `Dit is een waarschuwing. Gaat het nog een keer mis, dan kan een time-out of ban volgen.\n\n${body}`],
    timeout: ['mod_timeout', `Je hebt een time-out van ${label}`, `Je kunt tot ${modWhen(Date.now() + hours * 36e5)} geen berichten sturen. Gaat het daarna weer mis, dan kan een ban volgen.\n\n${body}`],
    ban: ['mod_ban', 'Je account is geblokkeerd', `Je kunt Infinitum niet meer gebruiken.\n\n${body}`],
    lift: ['mod_lifted', 'Je beperking is opgeheven', 'Een moderator heeft je time-out of ban opgeheven. Houd je aan de huisregels.']
  }[kind];
  const batch = writeBatch(db), nref = doc(collection(db, 'notifications'));
  batch.set(ref, data);
  batch.set(doc(collection(db, 'modLog')), { uid: u.uid, name, kind, reasons, note, hours: kind === 'timeout' ? hours : 0,
    by: S.me.uid, byName: String(S.profile?.username || 'Moderator').slice(0, 20), at: serverTimestamp() });
  batch.set(nref, modNotifDoc(u.uid, n[0], n[1], n[2]));
  await batch.commit();
  pushPing({ type: 'inbox', nid: nref.id });
  toast({ warn: `${name} is anoniem gewaarschuwd.`, timeout: `${name} heeft een time-out van ${label}.`, ban: `${name} is geband.`, lift: `De beperking van ${name} is opgeheven.` }[kind]);
}

// de stand van één persoon ophalen (zoals vroeger in openModDialog)
async function loadModState(uid) {
  // v1.0 pb47: de moderatielijst (/api/mod-admin) is de bron van de waarheid: dezelfde lijst als in Admin -> Moderatie, die wel de echte stand toont.
  // Een rechtstreeks getDoc geeft een moderator bij PocketBase niets (of een leeg record) terug, waardoor alles op 0 stond en Opheffen uit stond.
  let st = null;
  try { const all = await getDocs(collection(db, 'moderation')); const m = all.docs.find(d => d.id === uid || d.data()?.uid === uid); st = m ? m.data() : null; } catch (_) {}
  if (!st) { const sn = await getDoc(doc(db, 'moderation', uid)); st = sn.exists() ? sn.data() : null; }
  return st;
}
const modStandText = (st) => {
  const warns = st?.warns || 0, tos = st?.timeouts || 0, cur = modStatus(st);
  return _t('{0} · {1} waarschuwing{2} · {3} time-out{4}', st?.banned ? _t('Geband') : cur ? _t('Time-out tot {0}', modWhen(cur.until)) : _t('Geen beperking'), warns, warns === 1 ? '' : _t('en'), tos, tos === 1 ? '' : 's');
};
const MOD_KIND_GO = { warn: 'Anoniem waarschuwen', timeout: 'Time-out geven', ban: 'Ban geven', lift: 'Opheffen', sparks: 'Sparks afhalen', none: 'Verder zonder straf' };
// pb159: wat er gedaan is, in één zin (voor stap 3 van een melding en de reactie aan de andere moderators)
function modSumText(s) {
  if (!s) return '';
  const what = { warn: _t('Anoniem gewaarschuwd'), timeout: _t('Time-out van {0} gegeven', (MOD_HOURS.find(x => x[0] === s.hours) || [0, s.hours + _t(' uur')])[1]), ban: _t('Geband'),
    lift: _t('Beperking opgeheven'), sparks: _t('{0} Sparks afgehaald', nlNum(s.taken || 0)), none: _t('Geen (extra) straf gegeven') }[s.kind] || s.kind;
  return [what + (s.deleted ? _t(' en het bericht verwijderd') : '') + '.', s.reasons?.length ? _t('Reden: {0}.', s.reasons.join(', ')) : '', s.note ? _t('Toelichting: {0}', s.note) : ''].filter(Boolean).join(' ');
}

/* pb159: het formulier van Modereren, los gebouwd zodat het zowel in de dialoog als in stap 2 van een melding werkt.
   Wat je invult blijft in deze elementen staan, ook als je tussen stappen heen en weer gaat. */
function buildModForm(u, st, { pre, none } = {}) {
  const warns = st?.warns || 0, tos = st?.timeouts || 0, cur = modStatus(st);
  const kinds = [
    ...(none ? [{ id: 'none', t: 'Geen straf', d: 'Je straft deze persoon niet, bijvoorbeeld omdat er geen overtreding is.', ok: true }] : []),
    { id: 'warn', t: 'Waarschuwing', d: 'Anonieme waarschuwing in het meldingencentrum van de gebruiker.', ok: !st?.banned, why: 'Deze gebruiker is al geband.' },
    { id: 'timeout', t: 'Tijdelijke time-out', d: 'De gebruiker kan een tijd geen berichten sturen.', ok: !st?.banned, why: 'Deze gebruiker is al geband.' },
    { id: 'ban', t: 'Ban', d: 'Het account wordt geblokkeerd.', ok: !st?.banned, why: 'Deze gebruiker is al geband.' },
    { id: 'lift', t: 'Opheffen', d: 'Beëindig de huidige time-out of ban.', ok: !!cur, why: 'Er is niets om op te heffen.' },
    { id: 'sparks', t: 'Sparks afhalen', d: 'Straf met een reden; het saldo komt nooit onder 0.', ok: spaPb(), why: 'Dit werkt alleen met PocketBase.' }
  ];
  let kind = kinds.find(k => k.id === pre && k.ok)?.id || (st?.banned ? 'lift' : tos >= 1 ? 'ban' : warns >= 1 ? 'timeout' : 'warn');
  const f = { onChange: null };
  const radios = kinds.map(k => {
    const r = h('input', { type: 'radio', name: 'modkind', value: k.id, disabled: !k.ok });
    r.checked = k.id === kind;
    r.addEventListener('change', () => { kind = k.id; sync(); });
    return h('label', { class: 'up-check rs-opt' + (k.ok ? '' : ' off'), title: k.ok ? '' : k.why }, r,
      h('span', { class: 'item-text' }, h('b', { text: k.t }), h('small', { text: k.ok ? k.d : k.why })));
  });
  const boxes = MOD_REASONS.map(t => { const cb = h('input', { type: 'checkbox', value: t }); return h('label', { class: 'up-check' }, cb, h('span', { text: t })); });
  const hoursSel = h('select', { class: 'inp', 'aria-label': 'Duur van de time-out' }, MOD_HOURS.map(([v, l]) => h('option', { value: String(v), text: l })));
  hoursSel.value = '24';
  const note = h('textarea', { class: 'inp', rows: 2, maxlength: 200, placeholder: 'Extra toelichting aan de gebruiker (optioneel als je een reden aanvinkt)' });
  const reasonBox = h('div', {}, h('label', { class: 'lbl', text: 'Reden (vink aan wat past)' }), h('div', { class: 'mod-reasons' }, boxes), h('label', { class: 'lbl', text: 'Toelichting' }), note);
  const hoursBox = h('div', {}, h('label', { class: 'lbl', text: 'Duur van de time-out' }), hoursSel);
  // Sparks stap 8: hoeveel Sparks eraf; het huidige saldo wordt opgehaald zodra je deze optie kiest
  const amount = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', placeholder: 'Bijv. 50', 'aria-label': 'Aantal Sparks om af te halen' });
  const balHint = h('small', { class: 'hint mod-spk-bal' });
  let bal = null, balAsked = false;
  const sparksBox = h('div', {}, h('label', { class: 'lbl', text: 'Aantal Sparks' }), amount, balHint);
  const paintBal = () => { balHint.textContent = bal == null ? 'Saldo ophalen…' : 'Huidig saldo: ' + spaSparks(bal) + '.' + (bal ? ' Vul je meer in, dan gaat het saldo naar 0.' : ' Er is niets af te halen.'); };
  const loadBal = async () => {
    if (balAsked) return; balAsked = true; paintBal();
    try { bal = (await pbCall('/api/sparks-penalty', { action: 'balance', uid: u.uid })).balance; paintBal(); }
    catch (e) { balHint.textContent = e?.message || 'Saldo ophalen mislukt.'; }
  };
  const sync = () => {
    reasonBox.hidden = kind === 'lift' || kind === 'none'; hoursBox.hidden = kind !== 'timeout'; sparksBox.hidden = kind !== 'sparks';
    if (kind === 'sparks') loadBal();
    f.onChange?.();
  };
  f.nodes = [...radios, sparksBox, reasonBox, hoursBox];
  f.kind = () => kind;
  f.label = () => MOD_KIND_GO[kind];
  f.cls = () => kind === 'ban' || kind === 'sparks' ? 'btn-no' : 'btn-ok';
  // uitvoeren; geeft een samenvatting terug, null als je annuleert, en gooit een Error met een nette tekst
  f.run = async () => {
    const reasons = boxes.map(l => l.firstChild).filter(c => c.checked).map(c => _nl(c.value)), txt = note.value.trim().slice(0, 200);
    if (kind === 'none') return { kind };
    if (kind !== 'lift' && !reasons.length && txt.length < 5) throw new Error('Vink minstens één reden aan of schrijf een toelichting (minimaal 5 tekens).');
    if (kind === 'ban' && !await zeker(`${u.username || 'Deze gebruiker'} echt bannen? Het account is daarna geblokkeerd.`, 'Bannen')) return null;
    if (kind === 'sparks') {
      const n = Number(amount.value);
      if (amount.value === '' || !Number.isInteger(n) || n < 1) throw new Error('Vul een geheel aantal Sparks in (minimaal 1).');
      if (bal === 0) throw new Error('Deze gebruiker heeft geen Sparks.');
      let r;
      try { r = await pbCall('/api/sparks-penalty', { action: 'take', uid: u.uid, amount: n, reasons, note: txt }); }
      catch (e) { throw new Error(e?.message || 'Sparks afhalen mislukt.'); }
      toast(`${u.username || 'Gebruiker'}: ${spaSparks(r.taken).replace('✦ ', '−✦ ')} afgehaald. Saldo nu ${spaSparks(r.balance)}.`);
      return { kind, reasons, note: txt, taken: r.taken };
    }
    const s = { kind, reasons: kind === 'lift' ? [] : reasons, note: kind === 'lift' ? '' : txt, hours: +hoursSel.value };
    try { await applyModAction(u, kind, s); } catch (e) { throw new Error(fbErr(e)); }
    return s;
  };
  sync();
  return f;
}

async function openModDialog(u, pre) {
  if (u.uid === S.me.uid || isModUid(u.uid)) { toast(_t('Je kunt jezelf of een andere moderator niet modereren.')); return; }
  let st = null;
  try { st = await loadModState(u.uid); } catch (e) { toast(fbErr(e)); return; }
  const f = buildModForm(u, st, { pre });
  const err = h('p', { class: 'err' });
  const go = h('button', { class: 'btn-ok', type: 'button' });
  f.onChange = () => { go.textContent = f.label(); go.className = f.cls(); };
  f.onChange();
  go.onclick = async () => {
    err.textContent = ''; go.disabled = true;
    try { if (await f.run()) { closeDialog(); return; } } catch (e) { err.textContent = e.message; }
    go.disabled = false;
  };
  openDialog(
    h('h3', { text: _t('{0} modereren', u.username || _t('Gebruiker')) }),
    h('p', { class: 'sub', text: _t('{0}. De gebruiker ziet de reden in zijn meldingen, maar nooit welke moderator het deed.', modStandText(st)) }),
    ...f.nodes, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: _t('Annuleren') }), go));
}

// hoe lang een straf nog duurt
function modLeft(until) {
  const m = Math.max(1, Math.ceil((until - Date.now()) / 60000));
  if (m < 60) return _t('nog {0} min', m);
  const hrs = Math.floor(m / 60);
  if (hrs < 48) return _t('nog {0} u{1}', hrs, m % 60 ? ' ' + (m % 60) + _t(' min') : '');
  return _t('nog {0} dagen', Math.round(hrs / 24));
}
const MOD_IC = { log: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), find: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>') };
const MOD_TABS = [_ta(['reports', 'Rapporten', I.flag], 1), _ta(['people', 'Mensen', I.user], 1), _ta(['log', 'Logboek', MOD_IC.log], 1), _ta(['spam', 'Spam', I.megaphone], 1)];
function buildModPanel() {
  const find = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek een gebruiker op naam of user-ID…', autocomplete: 'off', 'aria-label': 'Zoek een gebruiker' });
  const hits = h('div', { class: 'mod-hits' }), statsEl = h('div', { class: 'mod-stats' }), activeEl = h('div'), listEl = h('div'), logEl = h('div');
  const nameOf = (uid) => SUBS.list.find(u => u.uid === uid)?.username || PROF[uid]?.username || 'Onbekend';
  const KIND = { warn: 'waarschuwing', timeout: 'time-out', ban: 'ban', lift: 'opgeheven', sparks: 'Sparks afgehaald' };
  // Sparks stap 8: hoeveel er echt af ging (en wat er gevraagd werd, als het saldo lager was)
  const spk = (l) => l.kind !== 'sparks' ? '' : ` (${spaSparks(Number(l.sparks) || 0).replace('✦ ', '−✦ ')}${Number(l.asked) > Number(l.sparks) ? ', gevraagd ' + nlNum(Number(l.asked)) : ''})`;
  const btn = (text, cls, onclick) => h('button', { class: cls + ' sm', type: 'button', text, onclick });
  const row = (u, sub, ...acts) => h('div', { class: 'row plan-req sub-row' }, avatar(u.uid, u.username, 36, true),
    h('span', { class: 'item-text' }, h('b', { text: u.username || 'Onbekend' }), h('small', { text: sub })),
    h('div', { class: 'row-actions' }, ...(acts.length ? acts : [btn('Modereren', 'ghost', () => openModDialog(u))])));
  const spamLive = () => Object.entries(SPAMV.locks || {}).map(([uid, k]) => ({ uid, k, until: (k?.at?.toMillis?.() || 0) + (k?.minutes || SPAM_MIN) * 60000 })).filter(x => x.until > Date.now());
  const lift = (u) => async (e) => {
    if (!await zeker(`De beperking van ${u.username || 'deze gebruiker'} opheffen? De gebruiker krijgt hiervan een melding.`, 'Opheffen')) return;
    const b = e.currentTarget; b.disabled = true;
    try { await applyModAction(u, 'lift', { reasons: [], note: '', hours: 0 }); } catch (er) { toast(fbErr(er)); b.disabled = false; }
  };
  const liftSpam = (x) => async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { await deleteDoc(doc(db, 'spamLocks', x.uid)); toast(`Spam-time-out van ${x.k?.name || nameOf(x.uid)} opgeheven.`); } catch (er) { toast(fbErr(er)); b.disabled = false; }
  };
  const tabBar = h('div', { class: 'spa-tabs mod-tabs', role: 'tablist', 'aria-label': 'Onderdelen van Moderatie' });
  const parts = {};
  const tabText = (id, title) => id === 'reports' && RPT.open.length ? `${title} (${RPT.open.length})` : title;
  const show = (id) => {
    MODV.tab = id;
    MOD_TABS.forEach(([tid, title], i) => { parts[tid].hidden = tid !== id; const t = tabBar.children[i]; t.classList.toggle('on', tid === id); t.setAttribute('aria-selected', String(tid === id)); t.lastChild.textContent = tabText(tid, title); });
  };
  const goTab = (id) => { show(id); tabBar.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const paintTop = () => {
    const now = new Date(), today = (t) => { const d = t?.toDate?.(); return d && d.toDateString() === now.toDateString(); };
    const tos = MODV.list.filter(m => !m.banned && modStatus(m)?.kind === 'timeout'), bans = MODV.list.filter(m => m.banned), sp = spamLive();
    const review = RPT.open.filter(r => r.status === 'review').length;
    const stat = (n, t, d, tone, tab) => h('button', { class: 'ov-tile mod-stat ' + (n ? tone : 'ok'), type: 'button', onclick: () => goTab(tab) },
      h('b', { text: String(n) }), h('span', { text: t }), h('small', { text: d }));
    statsEl.replaceChildren(
      stat(RPT.open.length, 'Open rapporten', review ? `${review} in behandeling` : RPT.open.length ? 'nog niemand mee bezig' : 'niets open', 'warn', 'reports'),
      stat(tos.length + sp.length, 'Actieve time-outs', sp.length ? `${sp.length} wegens spam` : 'nu geldig', 'warn', 'people'),
      stat(bans.length, 'Bans', 'accounts geblokkeerd', 'bad', 'people'),
      stat(SPAMV.log.filter(l => today(l.at)).length, 'Spam vandaag', 'automatisch gedetecteerd', 'warn', 'spam'));
    // wie nu een straf heeft: eerst wat het eerst afloopt, bans onderaan
    const act = [
      ...tos.map(m => ({ u: { uid: m.uid, username: nameOf(m.uid) }, until: modStatus(m).until, why: m.last, kind: 'timeout' })),
      ...sp.map(x => ({ u: { uid: x.uid, username: x.k?.name || nameOf(x.uid) }, until: x.until, why: { note: x.k?.reason }, kind: 'spam', x })),
      ...bans.map(m => ({ u: { uid: m.uid, username: nameOf(m.uid) }, until: Infinity, why: m.last, kind: 'ban' }))
    ].sort((a, b) => a.until - b.until);
    const whyText = (w) => [Array.isArray(w?.reasons) ? w.reasons.join(', ') : '', w?.note || ''].filter(Boolean).join(' — ');
    activeEl.replaceChildren(h('h4', { class: 'plans-sec', text: `Actieve straffen — ${act.length}` }),
      ...(!act.length ? [h('p', { class: 'hint', text: 'Niemand heeft nu een time-out of ban.' })] : act.map(a => {
        const head = a.kind === 'ban' ? 'Ban · blijft tot je hem opheft' : `${a.kind === 'spam' ? 'Spam-time-out' : 'Time-out'} · ${modLeft(a.until)} (tot ${modWhen(a.until)})`;
        const why = whyText(a.why);
        return h('div', { class: 'row plan-req sub-row mod-active ' + a.kind }, avatar(a.u.uid, a.u.username, 36, true),
          h('span', { class: 'item-text' }, h('b', { text: a.u.username || 'Onbekend' }), h('small', { text: head + (why ? ' · ' + why : '') })),
          h('div', { class: 'row-actions' }, btn('Opheffen', 'ghost', a.kind === 'spam' ? liftSpam(a.x) : lift(a.u))));
      })));
    MOD_TABS.forEach(([tid, title], i) => { const t = tabBar.children[i]; if (t) t.lastChild.textContent = tabText(tid, title); });
  };
  MODV.top = paintTop;
  const paintHits = () => {
    const q = find.value.trim().toLowerCase();
    const found = q.length < 2 ? [] : SUBS.list.filter(u => u.uid !== S.me.uid && !isModUid(u.uid) && (String(u.username || '').toLowerCase().includes(q) || String(u.uid).toLowerCase().includes(q))).slice(0, 8);
    hits.replaceChildren(...found.map(u => {
      const m = MODV.list.find(x => x.uid === u.uid);
      return row(u, m ? modStandText(m) : TIERS[tierKey(u)].name,
        btn('Waarschuwen', 'ghost', () => openModDialog(u, 'warn')), btn('Time-out', 'ghost', () => openModDialog(u, 'timeout')),
        btn('Ban', 'btn-no', () => openModDialog(u, 'ban')), btn('Meer…', 'ghost', () => openModDialog(u)));
    }), ...(q.length >= 2 && !found.length ? [h('p', { class: 'hint', text: SUBS.ready ? 'Niemand gevonden.' : 'Laden…' })] : []));
  };
  const paint = () => {
    paintHits(); paintTop();
    const lst = [...MODV.list].sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
    listEl.replaceChildren(h('p', { class: 'hint', text: 'Iedereen die ooit een waarschuwing, time-out of ban kreeg, met de huidige stand. Nieuwste bovenaan.' }),
      ...(!lst.length ? [h('p', { class: 'hint', text: 'Nog niemand gewaarschuwd.' })] : lst.map(m => row({ uid: m.uid, username: nameOf(m.uid) }, modStandText(m)))));
    logEl.replaceChildren(h('p', { class: 'hint', text: 'Elke actie van een moderator: wie, wat, bij wie en waarom. Alleen moderators zien dit.' }),
      ...(!MODV.ready ? [h('p', { class: 'hint', text: 'Laden…' })] : !MODV.log.length ? [h('p', { class: 'hint', text: 'Nog geen acties.' })]
        : MODV.log.map(l => h('div', { class: 'row upg-done mod-log ' + (l.kind || '') },
          h('span', { class: 'mod-kind', text: KIND[l.kind] || l.kind }),
          h('span', { class: 'item-text' },
            h('b', { text: `${l.name || 'Onbekend'}${l.kind === 'timeout' ? ` · ${(MOD_HOURS.find(x => x[0] === l.hours) || [0, l.hours + ' uur'])[1]}` : ''}${spk(l)}` }),
            h('small', { text: `door ${l.byName || 'moderator'} · ${fmtWhen(l.at)}${l.reasons?.length ? ' · ' + l.reasons.join(', ') : ''}${l.note ? ' · ' + l.note : ''}` }))))));
  };
  find.addEventListener('input', paintHits);
  MODV.paint = paint;
  S.unsub.modp?.(); S.unsub.modlog?.(); MODV.ready = false;
  S.unsub.modp = onSnapshot(collection(db, 'moderation'), snap => { MODV.list = snap.docs.map(d => ({ uid: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); paint(); }, e => toast(fbErr(e)));
  S.unsub.modlog = onSnapshot(query(collection(db, 'modLog'), orderBy('at', 'desc'), limit(40)), snap => {
    MODV.log = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); MODV.ready = true; paint();
  }, e => toast(fbErr(e)));
  parts.reports = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Rapporten' }, buildReportsPanel());
  parts.people = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Mensen' }, listEl);
  parts.log = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Logboek' }, logEl);
  parts.spam = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Spam' }, buildSpamPanel());
  tabBar.append(...MOD_TABS.map(([id, title, ic]) => h('button', { class: 'spa-tab', type: 'button', role: 'tab', onclick: () => show(id) }, h('span', { html: ic }), h('span', { text: title }))));
  // de resterende tijd van time-outs bijwerken zolang deze pagina openstaat
  clearInterval(MODV.tick); MODV.tick = setInterval(() => { if (MODV.top === paintTop && document.contains(statsEl)) { paintTop(); RPT.paint?.(); } else clearInterval(MODV.tick); }, 30000);
  paint();
  show(MOD_TABS.some(t => t[0] === MODV.tab) ? MODV.tab : 'reports');
  return h('div', { class: 'mod-page' },
    statsEl,
    h('div', { class: 'adm-card mod-quick' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: MOD_IC.find }), h('span', { class: 'item-text' }, h('b', { text: 'Iemand modereren' }), h('small', { text: 'Zoek een gebruiker en waarschuw, geef een time-out of ban direct. De gebruiker ziet nooit welke moderator het deed.' }))),
      find, hits),
    h('div', { class: 'adm-card mod-act' }, activeEl),
    tabBar, ...MOD_TABS.map(([id]) => parts[id]));
}

// Admin -> Moderatie: spam-logboek (wie, wat, wanneer + de exacte berichten) en actieve time-outs
const SPAMV = { log: [], locks: {}, ready: false, paint: null };
function buildSpamPanel() {
  const box = h('div');
  const paint = () => {
    const live = (l) => { const k = SPAMV.locks[l.uid], a = k?.at?.toMillis?.(), b = l.at?.toMillis?.(); return !!(k && a && a === b && a + (k.minutes || SPAM_MIN) * 60000 > Date.now()); };
    box.replaceChildren(
      h('p', { class: 'hint', text: _t('Wie meer dan een paar berichten te snel, steeds hetzelfde of vooral links stuurt, krijgt automatisch {0} minuten time-out. Hier staat wie, wat, wanneer en welke berichten precies.', SPAM_MIN) }),
      ...(!SPAMV.ready ? [h('p', { class: 'hint', text: _t('Laden…') })] : !SPAMV.log.length ? [h('p', { class: 'hint', text: _t('Nog geen spam gedetecteerd.') })]
        : SPAMV.log.map(l => {
          const msgs = Array.isArray(l.msgs) ? l.msgs : [];
          const lift = live(l) ? h('button', { class: 'ghost sm', type: 'button', text: _t('Time-out opheffen'), onclick: async (e) => {
            e.currentTarget.disabled = true;
            try { await deleteDoc(doc(db, 'spamLocks', l.uid)); toast(_t('Spam-time-out van {0} opgeheven.', l.name || _t('gebruiker'))); } catch (er) { toast(fbErr(er)); e.currentTarget.disabled = false; }
          } }) : null;
          return h('div', { class: 'row upg-done spam-row' },
            h('span', { class: 'item-text' },
              h('b', { text: _t('{0} — spam, {1} min time-out{2}', l.name || _t('Onbekend'), l.minutes || SPAM_MIN, live(l) ? _t(' (loopt nog)') : '') }),
              h('small', { text: _t('{0} · {1} · {2} · user-ID {3}', fmtWhen(l.at), (SPAM_RULES[l.rule] || {}).name || l.rule, l.reason || '', l.uid) }),
              h('details', { class: 'spam-msgs' },
                h('summary', { text: _t('{0} bericht{1} bekijken', msgs.length, msgs.length === 1 ? '' : _t('en')) }),
                ...msgs.map(m => h('div', { class: 'spam-msg' },
                  h('small', { text: `${modWhen(+m.at || 0)} · ${m.where || ''}${m.sent === false ? _t(' · NIET verstuurd (geblokkeerd)') : ''}` }),
                  h('p', { text: String(m.text || '') }))))),
            lift ? h('div', { class: 'row-actions' }, lift) : null);
        })));
    MODV.top?.();   // pb159: tellers en actieve straffen bovenaan bijwerken
  };
  SPAMV.paint = paint; SPAMV.ready = false;
  S.unsub.spamlog?.(); S.unsub.spamlocks?.();
  S.unsub.spamlog = onSnapshot(query(collection(db, 'spamLog'), orderBy('at', 'desc'), limit(40)), snap => {
    SPAMV.log = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); SPAMV.ready = true; paint();
  }, e => toast(fbErr(e)));
  S.unsub.spamlocks = onSnapshot(collection(db, 'spamLocks'), snap => {
    SPAMV.locks = Object.fromEntries(snap.docs.map(d => [d.id, d.data({ serverTimestamps: 'estimate' })])); paint();
  }, () => {});
  paint();
  return box;
}

// Admin -> Kaart zonder PocketBase (pb183: de schakelaar "Kaart tonen aan iedereen" is weg; Kaart staat altijd aan voor iedereen)
function buildMapSwitch() {
  return h('div', { class: 'panel' }, h('p', { class: 'hint', text: _t('Kaart werkt alleen met PocketBase.') }));
}

/* Stap 10: Admin -> Kaart. Naast de schakelaar: limieten (bewaartijd en minimale verversing), gebruiksinzicht (alleen aantallen) en "Wis alle posities".
   Alles via POST /api/map-admin (alleen moderators); de server controleert de waarden zelf ook. */
const MAP_TTL_H = [1, 2, 3, 4, 6, 8, 12, 24];
/* pb165: Admin -> Kaart opnieuw: status met cijfers, "Mensen" (wie Kaart gebruikt en hoe, nooit waar), limieten en de gevarenzone.
   Mensen komt van POST /api/map-admin { action: "people" }; "Delen stoppen" bij één persoon is { action: "person-pause", uid }. */
const MAPA_IC = {
  pin: svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.6.2 4.4 1.9 5 5.4"/>'),
  sliders: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  warn: svg('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/>'),
  find: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')
};
const MAPA_MODE = _ta({ everyone: 'Alle vrienden', people: 'Bepaalde mensen', list: 'Lijsten', nobody: 'Niemand (spookmodus)' }, 'everyone', 'people', 'list', 'nobody');
const MAPA_PREC = _ta({ exact: 'Exact', approx: 'Ongeveer (~1 km)', city: 'Alleen de stad' }, 'exact', 'approx', 'city');
const MAPA_EXTRA = _ta({ battery: 'batterij', moving: 'onderweg', still: 'stil sinds' }, 'still');
function buildMapAdmin() {
  if (BACKEND !== 'pocketbase') return buildMapSwitch();
  const box = h('div', { class: 'adm-cards mapa2' });
  const statusCard = h('div', { class: 'adm-card' }), peopleCard = h('div', { class: 'adm-card' }), limCard = h('div', { class: 'adm-card' }), wipeCard = h('div', { class: 'adm-card mapa-danger' });
  const errEl = h('p', { class: 'map-err', role: 'alert' });
  let saving = false;
  const call = async (body) => {
    MAPA.busy = true; MAPA.err = ''; paint();
    let r = null;
    try { r = await pbCall('/api/map-admin', body); if (r && r.stats) MAPA.stats = r.stats; else if (r && body.action === 'stats') MAPA.stats = r; if (r && Array.isArray(r.people)) { MAPA.people = r.people; MAPA.total = r.total || r.people.length; MAPA.pErr = ''; } }
    catch (e) { MAPA.err = e?.message || 'Dat lukte niet.'; if (body.action === 'people') MAPA.pErr = /Onbekende actie/.test(MAPA.err) ? 'De server kent dit nog niet. Werk eerst PocketBase bij.' : MAPA.err; }
    MAPA.busy = false; paint();
    return r;
  };
  const refresh = () => Promise.all([call({ action: 'stats' }), call({ action: 'people' })]);
  const head = (ic, t, d, ...extra) => h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d })), ...extra);

  // 1. status: schakelaar en cijfers
  const paintStatus = () => {
    const st = MAPA.stats, n = (x) => nlNum(x || 0);
    const tile = (v, t, d, tone) => h('div', { class: 'ov-tile ' + (tone || '') }, h('b', { text: v }), h('span', { text: t }), h('small', { text: d }));
    const kids = [
      head(MAPA_IC.pin, 'Kaart', 'Locatie delen met vrienden. Staat aan voor iedereen.',   // pb183: geen schakelaar meer
        h('span', { class: 'intro-pill on', text: 'Voor iedereen' }))
    ];
    if (st) {
      kids.push(h('div', { class: 'ov-tiles' },
        tile(n(st.users_on), 'Kaart aan', 'gaven toestemming', 'ok'),
        tile(n(st.sharing_now), 'Delen nu', 'een positie die nog staat', st.sharing_now ? 'warn' : ''),
        tile(n(st.shared_last_hour), 'Afgelopen uur', 'deelden hun positie'),
        tile(n(st.auto_users), 'Automatisch verversen', n(st.auto_devices) + (st.auto_devices === 1 ? ' apparaat' : ' apparaten'))));
      const m = st.modes || {}, tot = ['everyone', 'people', 'list', 'nobody'].reduce((a, k) => a + (m[k] || 0), 0);
      if (tot) kids.push(h('div', { class: 'mapa-mix' }, h('small', { text: 'Met wie delen ze' }),
        h('div', { class: 'mapa-bar' }, ...['everyone', 'people', 'list', 'nobody'].filter(k => m[k]).map(k => h('i', { class: 'mm-' + k, style: `flex:${m[k]}`, title: MAPA_MODE[k] + ': ' + m[k] }))),
        h('div', { class: 'mapa-leg' }, ...['everyone', 'people', 'list', 'nobody'].map(k => h('span', {}, h('i', { class: 'mm-' + k }), MAPA_MODE[k] + ' ', h('b', { text: n(m[k]) }))))));
      kids.push(h('div', { class: 'mapa-small' },
        ...[['Plaatsen', st.places], ['Deellijsten', st.lists], ['Toegestane vrienden', st.allowed], ['Aankomstmeldingen', st.watches_active], ['Gevraagd', st.watches_pending]]
          .map(([k, v]) => h('span', {}, k + ' ', h('b', { text: n(v) })))));
    } else kids.push(h('p', { class: 'hint', text: MAPA.busy ? 'Cijfers laden…' : 'Geen cijfers.' }));
    kids.push(h('div', { class: 'mapa-foot' }, h('small', { class: 'hint', text: st ? 'Bijgewerkt om ' + tf.format(new Date(st.at || Date.now())) + '.' : '' }),
      h('button', { class: 'ghost sm', type: 'button', text: MAPA.busy ? 'Bezig…' : 'Vernieuwen', disabled: MAPA.busy, onclick: refresh })));
    statusCard.replaceChildren(...kids);
  };

  // 2. mensen
  const list = h('div', { class: 'mapa-list' }), countEl = h('small', { class: 'mapa-count' });
  const search = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op naam…', autocomplete: 'off', 'aria-label': 'Zoek een persoon', value: MAPA.q });
  search.addEventListener('input', () => { MAPA.q = search.value; paintList(); });
  const segBox = h('div', { class: 'mod-seg', role: 'group', 'aria-label': 'Welke mensen' });
  const FILTERS = [['all', 'Iedereen', () => true], ['sharing', 'Delen nu', p => p.sharing], ['on', 'Kaart aan', p => p.on], ['off', 'Kaart uit', p => !p.on]];
  const pause = async (p) => {
    if (!await zeker(`Het delen van ${p.name} stoppen?\n\nZijn of haar positie wordt gewist, automatisch verversen gaat uit en ${p.name} komt op spookmodus (niemand ziet hem of haar). Toestemming, lijsten en plaatsen blijven. ${p.name} krijgt hier een melding over, zonder jouw naam.`, 'Stoppen')) return;
    MAPA.pausing = p.uid; paintList();
    const r = await call({ action: 'person-pause', uid: p.uid });
    MAPA.pausing = '';
    if (r?.ok) { toast(`Delen van ${p.name} is gestopt.`); if (r.nid) pushPing({ type: 'inbox', nid: r.nid }); }
    paint();
  };
  const row = (p) => {
    const status = p.sharing ? ['Deelt nu', 'on', p.last_ts ? mapAgo(p.last_ts) : ''] : p.on ? ['Aan', 'idle', 'deelt nu niets'] : ['Uit', 'off', p.consented_at ? 'zette Kaart uit' : 'nooit aangezet'];
    const chips = [];
    if (p.on) {
      chips.push(['Delen met', MAPA_MODE[p.mode] + (p.mode === 'people' ? ` (${p.allowed})` : p.mode === 'list' ? ` (${p.lists})` : '')]);
      chips.push(['Nauwkeurig', MAPA_PREC[p.prec] || p.prec]);
      if (p.auto) chips.push(['Verversen', `automatisch op ${p.auto} ${p.auto === 1 ? 'apparaat' : 'apparaten'}`]);
      if (p.extras?.length) chips.push(['Extra', p.extras.map(x => MAPA_EXTRA[x] || x).join(', ')]);
      if (p.places) chips.push(['Plaatsen', String(p.places)]);
      if (p.following || p.followers) chips.push(['Meldingen', `volgt ${p.following} · gevolgd door ${p.followers}`]);
    }
    if (!p.open) chips.push(['Let op', 'Kaart staat voor deze persoon dicht']);
    const canPause = p.on && (p.sharing || p.auto > 0);   // alleen als er echt iets gedeeld wordt of automatisch ververst
    return h('div', { class: 'mapa-row' + (p.sharing ? ' live' : '') },
      avatar(p.uid, p.name, 40, true),
      h('div', { class: 'mapa-main' },
        h('div', { class: 'mapa-name' }, h('b', { text: p.name }), p.mod ? h('span', { class: 'mapa-mod', text: 'Moderator' }) : null,
          h('span', { class: 'mapa-st ' + status[1], text: status[0] }), status[2] ? h('small', { text: status[2] }) : null),
        chips.length ? h('div', { class: 'mapa-chips' }, ...chips.map(([k, v]) => h('span', { class: 'mapa-chip' }, h('small', { text: k }), v))) : null),
      canPause ? h('button', { class: 'ghost sm mapa-stop', type: 'button', disabled: MAPA.busy || MAPA.pausing === p.uid, text: MAPA.pausing === p.uid ? 'Bezig…' : 'Delen stoppen', onclick: () => pause(p) }) : null);
  };
  const paintList = () => {
    const all = MAPA.people || [];
    segBox.replaceChildren(...FILTERS.map(([id, t, fn]) => h('button', { class: 'mod-seg-b' + (MAPA.filter === id ? ' on' : ''), type: 'button', text: `${t} — ${all.filter(fn).length}`, onclick: () => { MAPA.filter = id; paintList(); } })));
    const q = MAPA.q.trim().toLowerCase(), fn = (FILTERS.find(f => f[0] === MAPA.filter) || FILTERS[0])[2];
    const rows = all.filter(fn).filter(p => !q || p.name.toLowerCase().includes(q));
    countEl.textContent = MAPA.people ? `${rows.length} van ${MAPA.total}${MAPA.total > all.length ? ' (de eerste ' + all.length + ')' : ''}` : '';
    list.replaceChildren(...(MAPA.pErr ? [h('p', { class: 'map-err', role: 'alert', text: MAPA.pErr })]
      : !MAPA.people ? [h('p', { class: 'hint', text: 'Laden…' })]
      : rows.length ? rows.map(row) : [h('p', { class: 'mapa-empty', text: all.length ? 'Niemand gevonden.' : 'Nog niemand heeft Kaart gebruikt.' })]));
  };
  const paintPeople = () => {
    peopleCard.replaceChildren(
      head(MAPA_IC.people, 'Mensen', 'Wie Kaart gebruikt en hoe. Je ziet nooit wáár iemand is: geen locatie en geen namen van plaatsen.'),
      h('div', { class: 'mapa-tools' }, h('div', { class: 'mapa-search' }, h('span', { html: MAPA_IC.find }), search), segBox),
      countEl, list);
    paintList();
  };

  // 3. limieten
  const paintLimits = () => {
    const cur = mapCfgLim();
    const ttl = h('select', { class: 'inp', 'aria-label': 'Bewaartijd', disabled: MAPA.busy }, ...MAP_TTL_H.map(n => h('option', { value: String(n), text: mapHours(n) + (n === 2 ? ' (standaard)' : '') })));
    if (!MAP_TTL_H.includes(cur.ttlH)) ttl.append(h('option', { value: String(cur.ttlH), text: mapHours(cur.ttlH) }));
    ttl.value = String(cur.ttlH);
    const ev = h('select', { class: 'inp', 'aria-label': 'Minimale verversing', disabled: MAPA.busy }, ...MAP_MIN_EVERY.map(n => h('option', { value: String(n), text: n === 1 ? 'Geen extra grens (eens per minuut, standaard)' : 'Hooguit elke ' + mapMins(n) })));
    ev.value = String(cur.minEvery);
    const save = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan', disabled: true, onclick: async () => {
      const ttlH = Number(ttl.value), minEvery = Number(ev.value);
      if (ttlH < cur.ttlH && !await zeker('Bewaartijd korter maken naar ' + mapHours(ttlH) + '? Posities die al langer staan, verdwijnen dan meteen.')) return;
      const r = await call({ action: 'limits', ttlH, minEvery });
      if (r && r.data) { MAP.cfg = Object.assign({}, MAP.cfg, r.data); toast('Limieten opgeslagen.' + (r.purged ? ' ' + r.purged + (r.purged === 1 ? ' positie is' : ' posities zijn') + ' meteen verlopen.' : '')); paint(); call({ action: 'people' }); }
    } });
    const dirty = () => { save.disabled = MAPA.busy || (Number(ttl.value) === cur.ttlH && Number(ev.value) === cur.minEvery); };
    ttl.addEventListener('change', dirty); ev.addEventListener('change', dirty);
    limCard.replaceChildren(
      head(MAPA_IC.sliders, 'Limieten', `Nu: posities blijven ${mapHours(cur.ttlH)} staan, automatisch verversen ${cur.minEvery === 1 ? 'hooguit eens per minuut' : 'hooguit elke ' + mapMins(cur.minEvery)}.`),
      h('div', { class: 'mapa-grid' },
        h('label', { class: 'intro-lbl' }, h('small', { text: 'Bewaartijd: hoe lang een gedeelde positie blijft staan' }), ttl),
        h('label', { class: 'intro-lbl' }, h('small', { text: 'Minimale verversing: hoe vaak automatisch verversen hooguit mag' }), ev)),
      h('p', { class: 'hint', text: 'Gebruikers zien snellere keuzes dan niet meer, en de server slaat te snelle automatische posities over. Handmatig delen blijft gewoon werken. Een kortere bewaartijd geldt meteen, ook voor posities die er al staan.' }),
      h('div', { class: 'map-acts' }, save));
  };

  // 4. gevarenzone
  const paintWipe = () => {
    wipeCard.replaceChildren(
      head(MAPA_IC.warn, 'Alle posities wissen', 'Wist de positie van iedereen (ook van moderators) en zet automatisch verversen overal uit, zodat posities niet meteen terugkomen. Toestemming, deellijsten, plaatsen en meldingen blijven staan. Handig bij een probleem.'),
      h('div', { class: 'map-acts' }, h('button', { class: 'glow sm danger', type: 'button', text: 'Wis alle posities', disabled: MAPA.busy, onclick: async () => {
        if (!await zeker('Echt de positie van iedereen wissen? Dit kan niet ongedaan worden gemaakt.', 'Wissen')) return;
        const r = await call({ action: 'wipe-positions' });
        if (r) { toast((r.wiped === 1 ? '1 positie' : nlNum(r.wiped || 0) + ' posities') + ' gewist' + (r.auto_off ? '; automatisch verversen staat bij ' + nlNum(r.auto_off) + (r.auto_off === 1 ? ' persoon' : ' mensen') + ' uit.' : '.')); call({ action: 'people' }); }
      } })));
  };
  const paint = () => {
    if (!box.isConnected && box.dataset.on) { MAP.subs.delete(paint); return; }   // pagina weg: niet meer bijwerken
    paintStatus(); paintPeople(); paintLimits(); paintWipe(); errEl.textContent = MAPA.err; errEl.hidden = !MAPA.err;
  };
  MAP.subs.add(paint);
  paint();
  box.append(errEl, statusCard, peopleCard, limCard, wipeCard);
  requestAnimationFrame(() => { box.dataset.on = '1'; });
  if (!MAPA.busy) refresh();
  return box;
}

// Admin -> Sparks: knopje om Sparks voor alle gebruikers te tonen of alleen voor moderators
/* v2.4.1 pb202: Alles resetten (Sparks-saldo, items, quests en eventueel de season-voortgang van iedereen). Kiezen wat, dan een venster met hoeveel er
   weggaat en RESET typen. De server doet het in één keer (POST /api/sparks-reset, lib/sparksreset202.js). */
function sparksResetBox() {
  const opt = (k, t, d, on) => { const cb = h('input', { type: 'checkbox', 'data-k': k }); cb.checked = on; return h('label', { class: 'up-check rs-opt' }, cb, h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d }))); };
  const opts = [
    opt('sparks', 'Sparks van iedereen naar 0', 'Het saldo gaat naar 0. Dit staat ook in het logboek.', true),
    opt('items', 'Items: niemand heeft meer iets', 'Alle gekochte en verdiende items gaan uit ieders inventory en worden afgelegd. De items blijven gewoon in de shop.', true),
    opt('quests', 'Quests voltooid naar 0', 'Iedereen begint weer bij 0: ook de voortgang van quests die nog bezig zijn begint opnieuw.', true),
    opt('seasons', 'Season-voortgang', 'XP en opgehaalde beloningen in de seasons. Season-badges blijven.', false)];
  const pick = () => Object.fromEntries(opts.map(l => { const cb = l.querySelector('input'); return [cb.dataset.k, cb.checked]; }));
  const go = h('button', { class: 'glow danger sm', type: 'button', text: 'Resetten…', onclick: async () => {
    const o = pick();
    if (!Object.values(o).some(Boolean)) { toast('Kies wat je wilt resetten.'); return; }
    go.disabled = true;
    let c; try { c = await pbCall('/api/sparks-reset', { action: 'count' }); } catch (e) { toast(e?.status === 404 ? 'De server kent dit nog niet: zet eerst de server-update pb202 op PocketBase.' : (e?.message || 'Laden mislukt.')); go.disabled = false; return; }
    go.disabled = false;
    const lines = [o.sparks && `${nlNum(c.sparks)} ${c.sparks === 1 ? 'persoon' : 'mensen'} met samen ✦ ${nlNum(c.total)} Sparks gaan naar 0`,
      o.items && `${nlNum(c.items)} ${c.items === 1 ? 'item' : 'items'} gaan uit de inventory`,
      o.quests && `${nlNum(c.quests)} voltooide ${c.quests === 1 ? 'quest gaat' : 'quests gaan'} weg`,
      o.seasons && `${nlNum(c.seasons)} season-${c.seasons === 1 ? 'voortgang gaat' : 'voortgangen gaan'} weg`].filter(Boolean);
    const inp = h('input', { class: 'inp', placeholder: 'Typ RESET', autocomplete: 'off', 'aria-label': 'Typ RESET om te bevestigen' });
    const yes = h('button', { class: 'glow danger', type: 'button', text: 'Alles resetten', disabled: true, onclick: async () => {
      yes.disabled = true;
      try {
        const r = await pbCall('/api/sparks-reset', { action: 'reset', ...o, confirm: 'RESET' });
        closeDialog(); QST.data = null; QST.vers = []; SHOP.data = null; SSN.data = null; LB.data = null;
        toast('Gereset: ' + [o.sparks && '✦ ' + nlNum(r.done.total) + ' Sparks weg', o.items && nlNum(r.done.items) + ' items', o.quests && nlNum(r.done.quests) + ' quests', o.seasons && nlNum(r.done.seasons) + ' season-voortgangen'].filter(Boolean).join(', ') + '.');
      } catch (e) { toast(e?.message || 'Resetten mislukt.'); yes.disabled = inp.value.trim() !== 'RESET'; }
    } });
    inp.addEventListener('input', () => { yes.disabled = inp.value.trim() !== 'RESET'; });
    openDialog(h('h3', { text: 'Weet je het zeker?' }),
      h('p', { class: 'cl-d', text: 'Dit geldt voor iedereen en kan niet ongedaan worden gemaakt:' }),
      h('ul', { class: 'rs-list' }, ...lines.map(t => h('li', { text: t }))),
      spaField('Typ RESET om te bevestigen', inp),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), yes));
    setTimeout(() => inp.focus(), 50);
  } });
  return h('div', { class: 'panel spa-reset' },
    h('b', { text: 'Alles resetten' }),
    h('small', { class: 'hint', text: 'Voor een nieuwe start: kies wat er voor iedereen terug naar 0 gaat. Je ziet eerst hoeveel er weggaat en moet het bevestigen.' }),
    ...opts, h('div', { class: 'spa-acts' }, go));
}
function buildSparksAdmin() {
  const box = h('div', { class: 'spa-gen' });
  const resetBox = spaPb() ? sparksResetBox() : null;   // pb202: één keer bouwen, zodat de vinkjes blijven staan
  let saving = false;
  // config/sparks wordt in zijn geheel geschreven: beide schakelaars gaan altijd samen mee
  const save = async (patch, msg) => {
    if (saving) return;
    saving = true; paint();
    try {
      if ('seasonBadges' in patch || 'create' in patch) {   // pb191: rechtstreeks naar de server (die bewaart de andere schakelaars zoals ze waren)
        const r = await pbCall('/api/sparks-config', patch);
        if ('seasonBadges' in patch) SPK.seasonBadges = r?.data ? r.data.seasonBadges !== false : patch.seasonBadges;
        if ('create' in patch) SPK.create = r?.data ? r.data.create !== false : patch.create;   // pb203
        SPK.subs.forEach(f => f());
      } else await setDoc(doc(db, 'config', 'sparks'), { modOnly: SPK.modOnly !== false, badge: SPK.badge !== false, ...patch, updatedAt: serverTimestamp(), by: S.me.uid });
      toast(msg);
    } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
    saving = false; paint();
  };
  const paint = () => {
    const everyone = SPK.modOnly === false, badge = SPK.badge !== false;
    const cb = h('input', { type: 'checkbox' });
    cb.checked = everyone; cb.disabled = saving;
    cb.addEventListener('change', () => save({ modOnly: !cb.checked }, cb.checked ? 'Sparks is nu zichtbaar voor iedereen.' : 'Sparks is nu alleen nog zichtbaar voor moderators.'));
    const cb2 = h('input', { type: 'checkbox' });   // Sparks stap 16
    cb2.checked = badge; cb2.disabled = saving;
    cb2.addEventListener('change', () => save({ badge: cb2.checked }, cb2.checked ? 'De Sparks-badge staat weer op profielen.' : 'De Sparks-badge is nu verborgen.'));
    const cb3 = h('input', { type: 'checkbox' });   // pb191
    cb3.checked = SPK.seasonBadges !== false; cb3.disabled = saving;
    const cb4 = h('input', { type: 'checkbox' });   // pb203
    cb4.checked = SPK.create !== false; cb4.disabled = saving;
    cb4.addEventListener('change', () => save({ create: cb4.checked }, cb4.checked ? 'Iedereen ziet het tabblad Maken weer.' : 'Het tabblad Maken is nu alleen nog zichtbaar voor moderators.'));
    cb3.addEventListener('change', () => save({ seasonBadges: cb3.checked }, cb3.checked ? 'Season-badges staan weer op profielen.' : 'Season-badges zijn nu bij iedereen verborgen.'));
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Sparks is nog in aanbouw. Standaard zien alleen moderators het tabblad. Zet dit aan om het voor alle gebruikers te tonen.' }),
      h('label', { class: 'tog' },
        h('span', { class: 'tog-text' },
          h('b', { text: 'Sparks tonen aan iedereen' }),
          h('small', { text: everyone ? 'Aan: alle gebruikers zien het Sparks-tabblad.' : 'Uit: alleen moderators zien het Sparks-tabblad.' })), cb, h('i')),
      h('label', { class: 'tog' },
        h('span', { class: 'tog-text' },
          h('b', { text: 'Sparks-badge op profielen tonen' }),
          h('small', { text: badge ? 'Aan: wie een Sparks-badge draagt, toont zijn saldo en plek in de top 20 (alleen aan wie Sparks ziet' + (everyone ? ').' : ', nu dus alleen moderators).') : 'Uit: niemand ziet Sparks-badges; wie er een heeft, houdt hem in zijn inventory.' })), cb2, h('i')),
      spaPb() ? h('label', { class: 'tog' },
        h('span', { class: 'tog-text' },
          h('b', { text: 'Maken tonen aan iedereen' }),
          h('small', { text: SPK.create !== false ? 'Aan: iedereen die Sparks ziet, ziet ook het tabblad Maken.' : 'Uit: alleen moderators zien het tabblad Maken. De rest van Sparks blijft gewoon zichtbaar.' })), cb4, h('i')) : '',
      h('label', { class: 'tog' },
        h('span', { class: 'tog-text' },
          h('b', { text: 'Season-badges op profielen tonen' }),
          h('small', { text: SPK.seasonBadges !== false ? 'Aan: wie een season-badge haalde, ziet die op zijn profiel (tenzij hij hem zelf verbergt).' : 'Uit: season-badges staan bij niemand op het profiel; iedereen houdt ze wel en ze komen terug als je dit weer aanzet.' })), cb3, h('i')), resetBox || '');
  };
  SPK.subs.add(paint);
  paint();
  return box;
}

/* =====================  Admin -> Sparks > Quests en Sparks > Events (v1.0.36, Sparks stap 3)  =====================
   Moderators maken hier quests en events aan, bewerken ze, zetten ze aan of uit en verwijderen ze. Alles gaat via de server (POST /api/sparks-admin, alleen moderators),
   dus alleen in PocketBase-modus. Elk antwoord van de server is de volledige lijst { quests, events }; het scherm tekent zich daaruit opnieuw.
   Events bestaan alleen als je ze hier maakt (er zit er niets standaard in). Een event heeft een naam, start, einde en een bonus: dubbele Sparks of eigen extra quests.
   Extra quests horen bij één event en staan in dat event; de gewone lijst bij Sparks > Quests toont alleen quests zonder event. */
const SPA = { data: null, err: '', busy: false, loading: false, paint: null, paints: [], edit: null, evEdit: null, pEdit: null, qView: 'all', qMonth: '', newMonth: '' };
// v1.0.42: alle Sparks-onderdelen staan op één adminpagina; elk onderdeel meldt zijn tekenfunctie aan, en nieuwe gegevens tekenen ze allemaal opnieuw
const spaReg = (paint) => { SPA.paints.push(paint); SPA.paint = () => SPA.paints.forEach(f => f()); };
const SPA_UNITS = _ta({ call_time: 'minuten', streak: 'dagen', music_time: 'minuten', new_artists: 'aantal', tracks_listened: 'aantal', invites: 'aantal', place_arrivals: 'aantal', places_created: 'aantal',
  messages_sent: 'aantal', streakrs_sent: 'aantal', reactions: 'aantal', reaction_emoji: 'aantal', msg_char: 'aantal', game_time: 'minuten', games_played: 'aantal', game_together: 'minuten', game_play: 'minuten', feed_posts: 'aantal', feed_together: 'aantal', tag_rounds: 'aantal', tag_wins: 'aantal', tag_tags: 'aantal', mm_flights: 'aantal', mm_perfect: 'aantal', mm_fixed: 'aantal', quiz_played: 'aantal', quiz_wins: 'aantal', quiz_right: 'aantal' }, 'feed_posts', 'feed_together', 'tag_rounds', 'tag_wins', 'tag_tags', 'mm_flights', 'mm_perfect', 'mm_fixed', 'quiz_played', 'quiz_wins', 'quiz_right', 'call_time', 'streak', 'music_time', 'new_artists', 'tracks_listened', 'invites', 'place_arrivals', 'places_created', 'messages_sent', 'streakrs_sent', 'reactions', 'reaction_emoji', 'msg_char', 'game_time', 'games_played', 'game_together', 'game_play');   // pb208, pb306
/* pb208: het veld voor de emoji (reaction_emoji) of het teken (msg_char); alleen zichtbaar bij die twee typen. Geeft { el, get, sync }. */
function spaParamField(type, value) {
  const dl = h('datalist', { id: 'spa-games-' + Math.random().toString(36).slice(2, 8) }, [...new Set(['Minecraft', 'Fortnite', 'Roblox', 'VALORANT', 'Rocket League', 'League of Legends', 'Counter-Strike 2', 'Grand Theft Auto V', ...(SPA.data?.games || [])])].map(n => h('option', { value: n })));   // pb306
  const inp = h('input', { class: 'inp', maxlength: 16, autocomplete: 'off', 'aria-label': 'Emoji of teken' }); inp.value = value || '';
  const lbl = h('small'), hint = h('small', { class: 'hint' });
  const el = h('label', { class: 'intro-lbl spa-param' }, lbl, inp, hint, dl);
  const sync = () => {
    const t = QST_TYPES[type.value] || {};
    el.hidden = !t.param;
    lbl.textContent = t.param || '';
    const gm = type.value === 'game_play'; inp.maxLength = gm ? 60 : 16; if (gm) inp.setAttribute('list', dl.id); else inp.removeAttribute('list');
    if (gm) { inp.placeholder = 'Bijv. Minecraft'; hint.textContent = 'De naam zoals hij op een profiel staat. Alleen speeltijd van deze game telt.'; return; }
    inp.placeholder = type.value === 'reaction_emoji' ? 'Bijv. 🔥' : 'Bijv. ! of ?';
    hint.textContent = type.value === 'reaction_emoji' ? 'Eén emoji. Alleen reacties met deze emoji tellen.' : 'Een teken of stukje tekst (1 tot 10 tekens). Berichten waar dit in staat tellen; hoofdletters maken niet uit.';
  };
  type.addEventListener('change', sync); sync();
  return { el, get: () => (QST_TYPES[type.value] || {}).param ? inp.value.trim() : '', check: () => { const t = QST_TYPES[type.value] || {}; if (t.param && !inp.value.trim()) { toast(type.value === 'game_play' ? 'Vul de naam van een game in.' : type.value === 'reaction_emoji' ? 'Kies een emoji.' : 'Vul een teken in, bijv. ! of ?'); return false; } return true; } };
}
const SPA_BONUS = _ta({ double_sparks: 'Dubbele Sparks', extra_quests: 'Eigen extra quests' }, 'double_sparks', 'extra_quests');
const spaLocal = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };

async function spaLoad() {
  if (!spaPb() || SPA.busy || SPA.loading) return;
  SPA.loading = true;
  try { SPA.data = await pbCall('/api/sparks-admin', { action: 'list' }); SPA.err = ''; }
  catch (e) { if (!SPA.data) SPA.err = e?.message || _t('Laden mislukt.'); }
  SPA.loading = false;
  SPA.paint?.();
}
// Eén wijziging naar de server. Bij succes: `after` (formulier sluiten) en het scherm opnieuw tekenen. Bij een fout blijft alles staan zoals het was, zodat niets wat je typte verloren gaat.
async function spaSave(body, msg, after) {
  if (SPA.busy) return false;
  SPA.busy = true;
  try {
    SPA.data = await pbCall('/api/sparks-admin', body); SPA.err = '';
    SPA.busy = false; after?.(); SPA.paint?.(); if (msg) toast(msg);
    return true;
  } catch (e) { SPA.busy = false; toast(e?.message || _t('Opslaan mislukt.')); return false; }
}
const spaField = (label, input) => h('label', { class: 'intro-lbl' }, h('small', { text: label }), input);
const spaNote = (err) => h('p', { class: 'hint', text: spaPb() ? (err || _t('Laden…')) : _t('Dit werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.') });
// pb185: maanden ("JJJJ-MM"), een eigen bevestigingsvenster (confirm() werkt niet overal) en wanneer een quest meedoet
const spaMonthName = (m) => { const [y, mo] = String(m).split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }); };
const spaMonthAdd = (m, n) => { const [y, mo] = String(m).split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const spaThisMonth = () => SPA.data?.month || new Date().toISOString().slice(0, 7);
// pb189: weken in de maand (week 1 vanaf de 1e, 2 vanaf de 8e, 3 vanaf de 15e, 4 vanaf de 22e); 0 = de hele maand
const SPA_WEEK_DAY = [1, 1, 8, 15, 22];
const spaWeekName = (w) => w ? _t('Week {0} (vanaf de {1}e)', w, SPA_WEEK_DAY[w]) : _t('Hele maand');
const spaWhenQ = (q) => { if (q.season) return _t('Season-quest: {0}', ((SSA.data?.seasons || []).find(x => x.id === q.season)?.name || 'alleen tijdens de season')); const b = q.event ? '' : q.monthly ? (q.month ? _t('Elke maand vanaf {0}', spaMonthName(q.month)) : _t('Elke maand opnieuw')) : q.month ? _t('Alleen {0}', spaMonthName(q.month)) : ''; return b && q.week ? b + ' · ' + spaWeekName(q.week).toLowerCase() : b; };
const spaInMonth = (q, m) => !q.event && (q.monthly ? (!q.month || q.month <= m) : q.month === m);
// pb186: één knop met drie puntjes in plaats van een rij knoppen op een kaartje
const cardMenu = (label, items) => h('button', { class: 'icon-btn card-more', type: 'button', html: I.more, title: _t('Meer opties'), 'aria-label': _t('Meer opties voor {0}', label),
  onclick: (ev) => { ev.stopPropagation(); const r = zsrect(ev.currentTarget); openCtx(r.right - 210 * ZM.z, r.bottom + 6, items.filter(Boolean)); } });
function spaConfirm(title, text, yes, onYes) {
  openDialog(h('h3', { text: title }), h('p', { class: 'cl-d', text }),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: _t('Annuleren') }),
      h('button', { class: 'glow danger', type: 'button', onclick: () => { closeDialog(); onYes(); }, text: yes })));
}
// maand + elke maand: dezelfde twee velden in het questformulier, het presetvenster en de maandplanner
function spaWhenFields(month, monthly, week) {
  const m = h('input', { class: 'inp', type: 'month', 'aria-label': _t('Maand (leeg = altijd)') }); m.value = month || '';
  const ev = h('input', { type: 'checkbox' }); ev.checked = !!monthly;
  const wk = h('select', { class: 'inp', 'aria-label': _t('Week') }, ...[0, 1, 2, 3, 4].map(w => h('option', { value: String(w), text: spaWeekName(w) }))); wk.value = String(week || 0);   // pb189
  const sync = () => { wk.disabled = !ev.checked && !/^\d{4}-\d{2}$/.test(m.value); };
  m.addEventListener('input', sync); ev.addEventListener('change', sync); sync();
  const el = h('div', { class: 'spa-when' },
    h('div', { class: 'spa-row' }, spaField(_t('Maand (leeg = altijd)'), m), spaField(_t('Komt erbij in'), wk)),
    h('label', { class: 'up-check rs-opt' }, ev, h('span', { class: 'item-text' }, h('b', { text: _t('Elke maand opnieuw') }), h('small', { text: _t('Iedereen kan hem elke maand weer halen. Met een maand erbij: vanaf die maand.') }))),
    h('small', { class: 'hint', text: _t('Met een week komt de quest pas vanaf die week in de maand erbij en loopt hij tot het eind van de maand. Alleen met een maand of elke maand.') }));
  return { el, get: () => { const month = /^\d{4}-\d{2}$/.test(m.value) ? m.value : '', monthly = ev.checked; return { month, monthly, week: month || monthly ? Number(wk.value) : 0 }; } };
}

// formulier voor een nieuwe (q = null) of bestaande quest; evId = het event waar een nieuwe extra quest bij hoort ('' = gewone quest)
function spaQuestForm(q, evId) {
  const van = !q && !evId ? SPA.vanIdee : null, v = q || van;   // pb374: van een idee een quest maken
  const title = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Zeven dagen op rij', autocomplete: 'off', 'aria-label': 'Titel' }); title.value = v?.title || '';
  const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 2, placeholder: 'Omschrijving (mag leeg)', 'aria-label': 'Omschrijving' }); desc.value = v?.description || '';
  const type = h('select', { class: 'inp', 'aria-label': 'Type' }, ...Object.keys(QST_TYPES).map(k => h('option', { value: k, text: QST_TYPES[k].label })));
  type.value = v?.type || 'streak';
  const target = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'Doel' }); target.value = v?.target ? String(v.target) : '';
  const reward = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Beloning in Sparks' }); reward.value = v ? String(v.reward) : '';
  const tl = h('small'), onType = () => { tl.textContent = 'Doel (in ' + SPA_UNITS[type.value] + ')'; };
  type.addEventListener('change', onType); onType();
  const prm = spaParamField(type, v?.param);   // pb208
  const on = h('input', { type: 'checkbox' }); on.checked = q ? !!q.active : !!SPA.newMonth;
  const when = (q?.event || evId) ? null : spaWhenFields(q ? q.month : SPA.newMonth, q?.monthly, q ? q.week : SPA.newWeek);   // pb185 (extra quests van een event lopen met het event mee)
  const go = h('button', { class: 'glow sm', type: 'button', text: q ? 'Opslaan' : 'Quest aanmaken' });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { SPA.vanIdee = null; SPA.edit = null; SPA.newMonth = ''; SPA.newWeek = 0; SPA.paint?.(); } });
  go.onclick = async () => {
    const t = title.value.trim(), n = Number(target.value), r = Number(reward.value);
    if (!t) { toast('Geef de quest een titel.'); return; }
    if (target.value === '' || !Number.isInteger(n) || n < 1) { toast('Het doel is een geheel getal vanaf 1.'); return; }
    if (reward.value === '' || !Number.isInteger(r) || r < 0) { toast('De beloning is een geheel getal vanaf 0.'); return; }
    if (!prm.check()) return;
    go.disabled = cancel.disabled = true;
    const ok = await spaSave({ action: 'quest-save', id: q?.id, title: t, description: desc.value.trim(), type: type.value, param: prm.get(), target: n, reward: r, active: on.checked, idee: van?.idee, event: q ? undefined : (evId || undefined), ...(when ? when.get() : {}) },
      q ? 'Quest opgeslagen.' : 'Quest aangemaakt.', () => { SPA.edit = null; SPA.newMonth = ''; SPA.newWeek = 0; SPA.vanIdee = null; if (van) ideeKlaar(van); });
    if (!ok) go.disabled = cancel.disabled = false;
  };
  return h('div', { class: 'panel spa-form' },
    van ? h('p', { class: 'hint', text: 'Van het idee van ' + van.wie + '. Hun naam komt bij de quest te staan.' }) : null,
    spaField('Titel', title), spaField('Omschrijving', desc),
    h('div', { class: 'spa-row' }, spaField('Type', type), h('label', { class: 'intro-lbl' }, tl, target), spaField('Beloning (Sparks)', reward)),
    prm.el,
    when?.el,
    h('label', { class: 'up-check rs-opt' }, on, h('span', { class: 'item-text' }, h('b', { text: 'Aan' }), h('small', { text: 'Uit: de quest bestaat wel, maar niemand ziet hem.' }))),
    h('div', { class: 'intro-acts' }, go, cancel));
}

// pb189: kiezen in welke week van de maand een quest erbij komt
function spaWeekPick(q) {
  openDialog(h('h3', { text: _t('“{0}” verplaatsen', q.title) }),
    h('p', { class: 'cl-d', text: _t('In welke week van de maand komt deze quest erbij? Hij loopt daarna tot het eind van de maand.{0}', (q.type === 'streak' && q.target > 7 ? _t(' Let op: een streak van {0} dagen is in een latere week misschien niet meer te halen.', q.target) : '')) }),
    h('div', { class: 'spa-weeks' }, ...[0, 1, 2, 3, 4].map(w => h('button', { class: (w === (q.week || 0) ? 'glow' : 'ghost') + ' sm', type: 'button', text: spaWeekName(w),
      onclick: async () => { closeDialog(); if (w !== (q.week || 0)) await spaSave({ action: 'quest-week', id: q.id, week: w }, _t('Staat nu in: {0}.', spaWeekName(w).toLowerCase())); } }))),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: _t('Annuleren') })));
}
function spaQuestCard(q) {
  if (SPA.edit === q.id) return spaQuestForm(q, q.event);
  const t = QST_TYPES[q.type] || { label: q.type, unit: '' };
  const menu = cardMenu(q.title, [
    { icon: q.active ? I.x : I.check, label: q.active ? 'Zet uit' : 'Zet aan', run: () => spaSave({ action: 'quest-active', id: q.id, active: !q.active }, q.active ? 'Quest staat uit.' : 'Quest staat aan.') },
    { icon: I.pencil, label: 'Bewerken', run: () => { SPA.edit = q.id; SPA.paint?.(); } },
    !q.event && (q.month || q.monthly) ? { icon: I.calendar, label: 'Andere week', run: () => spaWeekPick(q) } : null,   // pb189
    { icon: I.trash, label: 'Verwijderen', danger: true, run: () =>
      spaConfirm('Quest verwijderen?', `“${q.title}” gaat weg. Al verdiende Sparks blijven bij de gebruikers staan.`, 'Verwijderen', () => spaSave({ action: 'quest-delete', id: q.id }, 'Quest verwijderd.')) }]);
  const when = spaWhenQ(q);
  return h('div', { class: 'panel spa-card' + (q.active ? '' : ' off') },
    h('div', { class: 'qst-top' }, h('span', { class: 'qst-tag', text: t.label }), h('span', { class: 'card-top-r' }, h('span', { class: 'lg-chip' + (q.active ? ' ok' : ''), text: q.active ? 'Aan' : 'Uit' }), menu)),
    h('b', { class: 'qst-t', text: q.title }),
    when ? h('small', { class: 'qst-when', text: when }) : null,
    q.description ? h('p', { class: 'cl-d', text: q.description }) : null,
    h('div', { class: 'qst-foot' }, h('small', { text: nlNum(q.target) + ' ' + qstUnit(q) }), h('span', { class: 'qst-rw', title: 'Beloning', text: spaSparks(q.reward) })));
}

/* pb185: kant-en-klare quests (op de server, collectie questPresets): gebruiken (altijd, in een maand of elke maand), bewerken, verwijderen, nieuwe maken */
function spaPresetForm(p) {
  const title = h('input', { class: 'inp', maxlength: 60, autocomplete: 'off', 'aria-label': _t('Titel') }); title.value = p?.title || '';
  const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 2, placeholder: _t('Omschrijving (mag leeg)'), 'aria-label': _t('Omschrijving') }); desc.value = p?.description || '';
  const type = h('select', { class: 'inp', 'aria-label': _t('Type') }, ...Object.keys(QST_TYPES).map(k => h('option', { value: k, text: QST_TYPES[k].label }))); type.value = p?.type || 'call_time';
  const target = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': _t('Doel') }); target.value = p ? String(p.target) : '';
  const reward = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': _t('Beloning in Sparks') }); reward.value = p ? String(p.reward) : '';
  const tl = h('small'), onType = () => { tl.textContent = _t('Doel (in {0})', SPA_UNITS[type.value]); }; type.addEventListener('change', onType); onType();
  const prm = spaParamField(type, p?.param);   // pb208
  const mon = h('input', { type: 'checkbox' }); mon.checked = !!p?.monthly;
  const go = h('button', { class: 'glow sm', type: 'button', text: p ? _t('Opslaan') : _t('Toevoegen') });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: _t('Annuleren'), onclick: () => { SPA.pEdit = null; SPA.paint?.(); } });
  go.onclick = async () => {
    const t = title.value.trim(), n = Number(target.value), r = Number(reward.value);
    if (!t) { toast(_t('Geef de quest een titel.')); return; }
    if (!Number.isInteger(n) || n < 1) { toast(_t('Het doel is een geheel getal vanaf 1.')); return; }
    if (reward.value === '' || !Number.isInteger(r) || r < 0) { toast(_t('De beloning is een geheel getal vanaf 0.')); return; }
    if (!prm.check()) return;
    go.disabled = true;
    if (!await spaSave({ action: 'preset-save', id: p?.id, title: t, description: desc.value.trim(), type: type.value, param: prm.get(), target: n, reward: r, monthly: mon.checked }, p ? _t('Opgeslagen.') : _t('Kant-en-klare quest toegevoegd.'), () => { SPA.pEdit = null; })) go.disabled = false;
  };
  return h('div', { class: 'panel spa-form' }, spaField(_t('Titel'), title), spaField(_t('Omschrijving'), desc),
    h('div', { class: 'spa-row' }, spaField(_t('Type'), type), h('label', { class: 'intro-lbl' }, tl, target), spaField(_t('Beloning (Sparks)'), reward)),
    prm.el,
    h('label', { class: 'up-check rs-opt' }, mon, h('span', { class: 'item-text' }, h('b', { text: _t('Hoort bij het maandpakket') }), h('small', { text: _t('Gaat mee met “Maandpakket inplannen” en komt dan elke maand terug.') }))),
    h('div', { class: 'intro-acts' }, go, cancel));
}
/* pb186: hoe de Sparks rondgaan. Het maandpakket (presets met "maandpakket") komt elke maand terug; zo verdient iemand die gewoon actief is
   genoeg om Plus te betalen of items te kopen. Plus 600 en Prime 1500 per maand zijn de standaardprijzen (Admin -> Sparks > Plus & Prime). */
function spaEconomy(presets, quests) {
  const pack = presets.filter(p => p.monthly), sum = pack.reduce((a, p) => a + p.reward, 0);
  const live = quests.filter(q => q.monthly && q.active && !q.event).reduce((a, q) => a + q.reward, 0);
  const row = (a, b) => h('div', { class: 'spa-eco-r' }, h('span', { text: a }), h('b', { text: b }));
  return h('div', { class: 'panel spa-eco' },
    h('b', { class: 'qst-t', text: 'Hoe de Sparks rondgaan' }),
    h('p', { class: 'cl-d', text: 'Het maandpakket komt elke maand terug. Wie gewoon actief is, haalt zo genoeg om Plus te betalen of items te kopen; wie (bijna) alles haalt, kan Prime betalen. Voor de duurste items moet je sparen.' }),
    h('div', { class: 'spa-eco-g' },
      h('div', {}, h('small', { class: 'spa-eco-h', text: 'Verdienen per maand' }),
        row('Af en toe (makkelijke quests)', '≈ ✦ 240'), row('Gewoon actief (+ normale quests)', '≈ ✦ 640'), row('Fanatiek (alles)', '≈ ✦ ' + nlNum(sum || 1200)),
        row('Uitgenodigde vriend', 'per vriend (Uitnodigen)'), row('Event met dubbele Sparks', '2x zoveel')),
      h('div', {}, h('small', { class: 'spa-eco-h', text: 'Uitgeven (standaardprijzen)' }),
        row('Infinitum+ per maand', '✦ 600 (jaar: ~432/mnd)'), row('Prime per maand', '✦ 1.000 (jaar: ~720/mnd)'),
        row('Common / Uncommon', '✦ 25–80 · een paar dagen'), row('Rare / Epic', '✦ 120–250 · 1–2 weken'), row('Mythic / Legendary', '✦ 450–800 · 1 maand'), row('Sparkling', '✦ 1.500 · 2–3 maanden'))),
    h('p', { class: 'hint', text: 'Maandpakket: ' + pack.length + ' quests, samen ✦ ' + nlNum(sum) + ' per maand. Nu aan als maandquest: ✦ ' + nlNum(live) + '. Tip: zet de streak-hersteller (Shop) op ongeveer ✦ 150–200, dan kan ook iemand die af en toe online is er een kopen.' }));
}
// venster: een kant-en-klare quest inplannen (month = de maand die al gekozen is in de maandplanner)
function spaPresetUse(p, month) {
  const w = spaWhenFields(month || '', !month && !!p.monthly);   // pb186: presets uit het maandpakket staan standaard op elke maand
  const go = h('button', { class: 'glow', type: 'button', text: _t('Inplannen'), onclick: async () => {
    go.disabled = true; const v = w.get();
    if (await spaSave({ action: 'preset-use', id: p.id, ...v }, v.monthly ? _t('Quest komt nu elke maand terug.') : v.month ? _t('Quest ingepland in {0}.', spaMonthName(v.month)) : _t('Quest staat nu aan.'))) closeDialog(); else go.disabled = false;
  } });
  openDialog(h('h3', { text: _t('“{0}” inplannen', p.title) }),
    h('p', { class: 'cl-d', text: (p.description ? p.description + ' ' : '') + nlNum(p.target) + ' ' + qstUnit(p) + ' · ' + spaSparks(p.reward) }),
    w.el, h('p', { class: 'hint', text: _t('Laat de maand leeg om hem altijd aan te zetten. De quest komt in je lijst en staat meteen aan.') }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: _t('Annuleren') }), go));
}
function spaPresetCard(p, month) {
  if (SPA.pEdit === p.id) return spaPresetForm(p);
  const t = QST_TYPES[p.type] || { label: p.type, unit: '' };
  return h('div', { class: 'panel spa-card' },
    h('div', { class: 'qst-top' }, h('span', { class: 'qst-tag', text: t.label }), h('span', { class: 'card-top-r' }, p.monthly ? h('span', { class: 'lg-chip', title: _t('Hoort bij het maandpakket'), text: _t('Maand') }) : null,
      month ? null : cardMenu(p.title, [
        { icon: I.pencil, label: _t('Bewerken'), run: () => { SPA.pEdit = p.id; SPA.paint?.(); } },
        { icon: I.trash, label: _t('Verwijderen'), danger: true, run: () =>
          spaConfirm(_t('Kant-en-klare quest verwijderen?'), _t('“{0}” gaat uit de lijst. Quests die je er al mee maakte blijven bestaan.', p.title), _t('Verwijderen'), () => spaSave({ action: 'preset-delete', id: p.id }, _t('Verwijderd.'))) }]))),
    h('b', { class: 'qst-t', text: p.title }),
    p.description ? h('p', { class: 'cl-d', text: p.description }) : null,
    h('div', { class: 'qst-foot' }, h('small', { text: nlNum(p.target) + ' ' + qstUnit(p) }), h('span', { class: 'qst-rw', text: spaSparks(p.reward) })),
    h('div', { class: 'cl-act' },
      h('button', { class: 'glow sm', type: 'button', text: month ? _t('In {0}', spaMonthName(month).split(' ')[0]) : _t('Inplannen'), onclick: () => spaPresetUse(p, month) })));
}

function buildSparksQuestsAdmin() {
  const box = h('div', { class: 'spa' });
  SPA.edit = null; SPA.evEdit = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    const qs = d.quests.filter(q => !q.event), presets = d.presets || [];
    const view = SPA.qView || 'all', month = SPA.qMonth || spaThisMonth();
    const seg = h('div', { class: 'mod-seg spa-qseg', role: 'tablist' }, ...[['all', 'Alle quests'], ['plan', 'Maandplanner'], ['presets', 'Kant-en-klaar (' + presets.length + ')']].map(([id, lbl]) =>
      h('button', { class: 'mod-seg-b' + (view === id ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(view === id), text: lbl, onclick: () => { SPA.qView = id; SPA.edit = null; SPA.pEdit = null; paint(); } })));
    let body;
    if (view === 'plan') {
      const inM = qs.filter(q => spaInMonth(q, month)), always = qs.filter(q => !q.month && !q.monthly && q.active).length;
      const nav = h('div', { class: 'spa-month' },
        h('button', { class: 'ghost sm', type: 'button', text: '‹', 'aria-label': 'Vorige maand', onclick: () => { SPA.qMonth = spaMonthAdd(month, -1); paint(); } }),
        h('b', { text: spaMonthName(month) + (month === spaThisMonth() ? ' (nu)' : '') }),
        h('button', { class: 'ghost sm', type: 'button', text: '›', 'aria-label': 'Volgende maand', onclick: () => { SPA.qMonth = spaMonthAdd(month, 1); paint(); } }),
        month !== spaThisMonth() ? h('button', { class: 'ghost sm', type: 'button', text: 'Deze maand', onclick: () => { SPA.qMonth = ''; paint(); } }) : null);
      body = [nav,
        h('p', { class: 'hint', text: 'Quests die in ' + spaMonthName(month) + ' meedoen: die alleen in deze maand staan, en die elke maand terugkomen. Daarnaast ' + (always === 1 ? 'staat er 1 quest' : 'staan er ' + always + ' quests') + ' altijd aan (zie Alle quests).' }),
        SPA.edit === 'new' ? spaQuestForm(null, '') : h('div', { class: 'spa-acts' },
          h('button', { class: 'glow sm', type: 'button', text: 'Nieuwe quest in ' + spaMonthName(month).split(' ')[0], onclick: () => { SPA.edit = 'new'; SPA.newMonth = month; SPA.newWeek = 0; paint(); } }),
          qs.some(q => q.monthly) ? h('button', { class: 'ghost sm', type: 'button', text: 'Verdeel over de weken', title: 'Verdeel alle quests die elke maand terugkomen over de 4 weken',
            onclick: () => spaConfirm('Verdelen over de weken?', 'Alle quests die elke maand terugkomen, worden eerlijk verdeeld over week 1 tot 4 (elke week ongeveer evenveel Sparks). Lange streaks blijven vooraan. Daarna kun je per quest nog een andere week kiezen.', 'Verdelen', () => spaSave({ action: 'spread' }, 'Verdeeld over de weken.')) }) : null),
        // pb189: per week: wat de hele maand meedoet, en wat er in week 1 tot 4 bijkomt
        ...(inM.length ? [0, 1, 2, 3, 4].flatMap(w => { const l = inM.filter(q => (q.week || 0) === w); if (!l.length) return [];
          const sum = l.filter(q => q.active).reduce((a, q) => a + q.reward, 0);
          return [h('h4', { class: 'qst-h spa-wk-h' }, h('span', { text: spaWeekName(w) }), h('small', { text: (l.length === 1 ? '1 quest' : l.length + ' quests') + ' · ' + spaSparks(sum) })), h('div', { class: 'qst-list' }, ...l.map(spaQuestCard))]; })
          : [h('p', { class: 'hint', text: 'Er staat nog niets ingepland in deze maand.' })]),
        presets.length ? h('h4', { class: 'qst-h', text: 'Kant-en-klaar inplannen in ' + spaMonthName(month).split(' ')[0] }) : null,
        presets.length ? h('div', { class: 'qst-list' }, ...presets.map(p => spaPresetCard(p, month))) : null];
    } else if (view === 'presets') {
      const packN = presets.filter(p => p.monthly && !qs.some(q => q.monthly && q.title === p.title)).length;
      body = [h('p', { class: 'hint', text: 'Klaar gemaakte quests. Met Inplannen maak je er een echte quest van: altijd, in één maand of elke maand opnieuw. Deze lijst staat op de server; je kunt hem aanpassen.' }),
        spaEconomy(presets, qs),
        SPA.pEdit === 'new' ? spaPresetForm(null) : h('div', { class: 'spa-acts' },
          h('button', { class: 'glow sm', type: 'button', text: packN ? 'Maandpakket inplannen (' + packN + ')' : 'Maandpakket staat al aan', disabled: !packN, title: 'Zet alle quests van het maandpakket aan; ze komen elke maand terug',
            onclick: () => spaConfirm('Maandpakket inplannen?', packN + (packN === 1 ? ' quest komt' : ' quests komen') + ' erbij en komen elke maand terug. Ze komen in stukjes: verdeeld over de 4 weken van de maand (de 1e, 8e, 15e en 22e komen er nieuwe bij). In de Maandplanner kun je per quest een andere week kiezen.', 'Inplannen', () => spaSave({ action: 'preset-pack' }, '', () => { const d = SPA.data || {}, f = d.failed || [];   // pb188: zeggen wat er wel en niet lukte
              toast(f.length ? (d.made ? d.made + (d.made === 1 ? ' quest staat' : ' quests staan') + ' aan. ' : '') + 'Niet gelukt: ' + f.join(', ') + '.' : 'Maandpakket staat aan.'); })) }),
          h('button', { class: 'ghost sm', type: 'button', text: 'Nieuwe kant-en-klare quest', onclick: () => { SPA.pEdit = 'new'; paint(); } })),
        presets.length ? h('div', { class: 'qst-list' }, ...presets.map(p => spaPresetCard(p, ''))) : h('p', { class: 'hint', text: 'Er zijn geen kant-en-klare quests.' })];
    } else {
      body = [h('p', { class: 'hint', text: 'Quests zijn voor iedereen hetzelfde. Een nieuwe quest staat standaard uit: zet hem aan als hij klaar is. Verwijder je een quest, dan blijven al verdiende Sparks bij de gebruikers staan.' }),
        SPA.edit === 'new' ? spaQuestForm(null, '') : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuwe quest', onclick: () => { SPA.edit = 'new'; SPA.newMonth = ''; paint(); } })),
        qs.length ? h('div', { class: 'qst-list' }, ...qs.map(spaQuestCard)) : h('p', { class: 'hint', text: 'Er zijn nog geen quests.' })];
    }
    box.replaceChildren(...[seg, ...body].filter(Boolean));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}

function spaEventForm(ev) {
  const name = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Winterfeest', autocomplete: 'off', 'aria-label': 'Naam van het event' }); name.value = ev?.name || '';
  const t0 = new Date(); t0.setMinutes(0, 0, 0); t0.setHours(t0.getHours() + 1);
  const start = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Start' }); start.value = spaLocal(ev ? ev.start : t0.getTime());
  const end = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Einde' }); end.value = spaLocal(ev ? ev.end : t0.getTime() + 7 * 864e5);
  const bonus = h('select', { class: 'inp', 'aria-label': 'Bonus' }, ...Object.keys(SPA_BONUS).map(k => h('option', { value: k, text: SPA_BONUS[k] })));
  bonus.value = ev?.bonus || 'double_sparks';
  const go = h('button', { class: 'glow sm', type: 'button', text: ev ? 'Opslaan' : 'Event aanmaken' });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { SPA.evEdit = null; SPA.paint?.(); } });
  go.onclick = async () => {
    const n = name.value.trim(), a = new Date(start.value).getTime(), b = new Date(end.value).getTime();
    if (!n) { toast('Geef het event een naam.'); return; }
    if (!isFinite(a) || !isFinite(b)) { toast('Vul een start en een einde in.'); return; }
    if (b <= a) { toast('Het einde moet na de start liggen.'); return; }
    go.disabled = cancel.disabled = true;
    const ok = await spaSave({ action: 'event-save', id: ev?.id, name: n, start: a, end: b, bonus: bonus.value }, ev ? 'Event opgeslagen.' : 'Event aangemaakt.', () => { SPA.evEdit = null; });
    if (!ok) go.disabled = cancel.disabled = false;
  };
  return h('div', { class: 'panel spa-form' },
    spaField('Naam', name),
    h('div', { class: 'spa-row' }, spaField('Start', start), spaField('Einde', end), spaField('Bonus', bonus)),
    h('div', { class: 'intro-acts' }, go, cancel));
}

function spaEventCard(ev, quests) {
  if (SPA.evEdit === ev.id) return spaEventForm(ev);
  const now = Date.now(), st = now < ev.start ? ['Gepland', 'warn'] : now < ev.end ? ['Bezig', 'ok'] : ['Afgelopen', ''];
  const extra = ev.bonus === 'extra_quests';
  const menu = cardMenu(ev.name, [
    { icon: I.pencil, label: 'Bewerken', run: () => { SPA.evEdit = ev.id; SPA.paint?.(); } },
    { icon: I.trash, label: 'Verwijderen', danger: true, run: () =>
      spaConfirm('Event verwijderen?', `“${ev.name}” gaat weg.` + (quests.length ? ` De ${quests.length === 1 ? 'extra quest' : quests.length + ' extra quests'} van dit event gaan ook weg.` : '') + ' Al verdiende Sparks blijven bij de gebruikers staan.', 'Verwijderen', () => spaSave({ action: 'event-delete', id: ev.id }, 'Event verwijderd.')) }]);
  return h('div', { class: 'panel spa-ev' },
    h('div', { class: 'qst-top' }, h('b', { class: 'qst-t', text: ev.name }), h('span', { class: 'card-top-r' }, h('span', { class: 'lg-chip ' + st[1], text: st[0] }), menu)),
    h('p', { class: 'cl-d', text: spaWhen(ev.start) + ' tot ' + spaWhen(ev.end) }),
    h('div', {}, h('span', { class: 'qst-tag', text: SPA_BONUS[ev.bonus] || ev.bonus })),
    extra ? h('div', { class: 'spa-evq' },
      h('h4', { class: 'qst-h', text: 'Extra quests' }),
      quests.length ? h('div', { class: 'qst-list' }, ...quests.map(spaQuestCard)) : h('p', { class: 'hint', text: 'Dit event heeft nog geen extra quests.' }),
      SPA.edit === 'new:' + ev.id ? spaQuestForm(null, ev.id)
        : h('div', { class: 'spa-acts' }, h('button', { class: 'ghost sm', type: 'button', text: 'Extra quest toevoegen', onclick: () => { SPA.edit = 'new:' + ev.id; SPA.paint?.(); } }))) : null);
}

function buildSparksEventsAdmin() {
  const box = h('div', { class: 'spa' });
  SPA.edit = null; SPA.evEdit = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    box.replaceChildren(...[
      h('p', { class: 'hint', text: 'Een event is tijdelijk: het heeft een start, een einde en een bonus. Zolang het loopt, ziet iedereen het bovenaan bij Sparks > Quests (de komende 14 dagen staat het er al als "Binnenkort"). Dubbele Sparks: quests en uitgenodigde vrienden leveren 2x zoveel op. Eigen extra quests: die doen alleen mee zolang het event loopt.' }),
      SPA.evEdit === 'new' ? spaEventForm(null) : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuw event', onclick: () => { SPA.evEdit = 'new'; paint(); } })),
      d.events.length ? h('div', { class: 'spa-evs' }, ...d.events.map(ev => spaEventCard(ev, d.quests.filter(q => q.event === ev.id)))) : h('p', { class: 'hint', text: 'Er zijn nog geen events.' })].filter(Boolean));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}

/* v2.2.1 pb190: Admin -> Sparks > Seasons. Seasons inplannen (start, einde, XP per niveau, beloningen per niveau in de gratis en de Premium-rij).
   Bij elke season rekent de server uit of er genoeg quests zijn om de hele pass te halen; zo niet: een waarschuwing en "Automatisch aanvullen"
   (season-quests uit de kant-en-klare lijst). Alles via POST /api/seasons-admin (lib/seasons190.js). */
const SSA = { data: null, err: '', busy: false, edit: null, items: null, paints: [] };
const ssaPaint = () => SSA.paints.forEach(f => f());
async function ssaLoad() {
  if (!spaPb()) return;
  try { SSA.data = await pbCall('/api/seasons-admin', { action: 'list' }); SSA.err = ''; }
  catch (e) { SSA.err = e?.status === 404 ? _t('De server kent seasons nog niet: zet eerst de server-update pb190 op PocketBase.') : (e?.message || _t('Laden mislukt.')); }
  if (!SSA.items) { try { SSA.items = (await pbCall('/api/shop-admin', { action: 'list' }))?.items || []; } catch { SSA.items = []; } }
  ssaPaint();
}
async function ssaAct(body, msg) {
  if (SSA.busy) return null;
  SSA.busy = true;
  try { const r = await pbCall('/api/seasons-admin', body); SSA.data = r; SSA.busy = false; ssaPaint(); if (msg) toast(typeof msg === 'function' ? msg(r) : msg); return r; }
  catch (e) { SSA.busy = false; toast(e?.message || _t('Opslaan mislukt.')); return null; }
}
const ssaCheckText = (c) => c.ok ? _t('Genoeg quests: er is {0} XP te halen, de hele pass kost {1} XP.', nlNum(c.max), nlNum(c.need))
  : _t('Te weinig quests: er is maar {0} XP te halen, de hele pass kost {1} XP ({2} tekort).', nlNum(c.max), nlNum(c.need), nlNum(c.short));
const ssaFillMsg = (r) => { const f = r.filled || { made: 0, short: 0 }; return (f.made ? f.made + (f.made === 1 ? _t(' season-quest') : _t(' season-quests')) + ' toegevoegd. ' : _t('Geen quests meer om toe te voegen. ')) + (f.short ? _t('Nog {0} XP tekort: maak de pass korter of voeg zelf quests toe.', nlNum(f.short)) : _t('Er zijn nu genoeg quests.')); };
const ssaDefLevels = (n) => Array.from({ length: n }, (x, i) => ({ free: i === n - 1 ? { kind: 'badge' } : { kind: 'sparks', amount: 25 + 5 * i }, premium: (i + 1) % 5 === 0 ? { kind: 'plus', days: 3 } : { kind: 'sparks', amount: 50 + 10 * i } }));
// één beloning kiezen: soort + bedrag/dagen/item
function ssaRewardPick(r, label) {
  const kind = h('select', { class: 'inp', 'aria-label': label + ': soort' }, h('option', { value: '', text: 'Niets' }), ...Object.keys(SSN_KIND).map(k => h('option', { value: k, text: SSN_KIND[k] })));
  const num = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': label + ': aantal' });
  const item = h('select', { class: 'inp', 'aria-label': label + ': item' }, ...(SSA.items || []).map(it => h('option', { value: it.id, text: it.name + ' · ' + shopCat(it.category).t + (!it.active ? ' (uit de shop)' : it.shopFrom > Date.now() ? ' (shop vanaf ' + new Date(it.shopFrom).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) + ')' : '') })));
  // pb201: wat er met het item in de shop gebeurt (wordt bij opslaan toegepast)
  const shop = h('select', { class: 'inp', 'aria-label': label + ': shop', title: 'Wat er met dit item in de shop gebeurt' },
    h('option', { value: '', text: 'Shop: niet aanraken' }), h('option', { value: 'after', text: 'Na de season in de shop' }), h('option', { value: 'excl', text: 'Exclusief (nooit in de shop)' }));
  kind.value = r?.kind || ''; num.value = r?.amount || r?.days || '';
  if (r?.kind === 'item') { item.value = r.item; shop.value = r.shop || ''; }
  const sync = () => { num.hidden = !['sparks', 'plus', 'prime'].includes(kind.value); item.hidden = shop.hidden = kind.value !== 'item'; num.placeholder = kind.value === 'sparks' ? 'Sparks' : 'Dagen'; };
  kind.addEventListener('change', sync); sync();
  return { el: h('div', { class: 'ssa-pick' }, kind, num, item, shop), get: () => {
    const k = kind.value, n = Number(num.value);
    if (!k) return null;
    if (k === 'sparks') return { kind: k, amount: n };
    if (k === 'plus' || k === 'prime') return { kind: k, days: n };
    if (k === 'item') return shop.value ? { kind: k, item: item.value, shop: shop.value } : { kind: k, item: item.value };
    return { kind: k };
  } };
}
function ssaForm(s) {
  const name = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Winterseason', autocomplete: 'off', 'aria-label': 'Naam' }); name.value = s?.name || '';
  const desc = h('textarea', { class: 'inp', maxlength: 300, rows: 2, placeholder: 'Omschrijving (mag leeg)', 'aria-label': 'Omschrijving' }); desc.value = s?.description || '';
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); t0.setDate(t0.getDate() + 1);
  const start = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Start' }); start.value = spaLocal(s ? s.start : t0.getTime());
  const end = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Einde' }); end.value = spaLocal(s ? s.end : t0.getTime() + 21 * 864e5);
  const color = h('input', { class: 'inp ssa-color', type: 'color', 'aria-label': 'Kleur' }); color.value = s?.color || '#a78bfa';
  const xpl = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'XP per niveau' }); xpl.value = String(s?.xpPerLevel || 100);
  const count = h('input', { class: 'inp', type: 'number', min: 1, max: 100, step: 1, inputmode: 'numeric', 'aria-label': 'Aantal niveaus' });
  let levels = s ? s.levels.map(l => ({ ...l })) : ssaDefLevels(10), picks = [];
  count.value = String(levels.length);
  const lvBox = h('div', { class: 'ssa-levels' }), res = h('p', { class: 'hint ssa-check' });
  // pb201: delen met een slot, en na hoeveel dagen de niet-exclusieve items in de shop komen
  const shopAfter = h('input', { class: 'inp', type: 'number', min: 0, max: 90, step: 1, inputmode: 'numeric', 'aria-label': 'Dagen na de season tot de shop' }); shopAfter.value = String(s?.shopAfter ?? 2);
  let partRows = [];
  const ptBox = h('div', { class: 'ssa-parts' });
  const partRow = (p) => {
    const nm = h('input', { class: 'inp', maxlength: 40, placeholder: 'Bijv. Oud en Nieuw', 'aria-label': 'Naam van het deel' }); nm.value = p?.name || '';
    const from = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'Vanaf niveau' }); from.value = String(p?.from || 1);
    const opens = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Open vanaf' }); opens.value = p?.opens ? spaLocal(p.opens) : '';
    const closes = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Sluit op' }); closes.value = p?.closes ? spaLocal(p.closes) : '';
    const row = { get: () => ({ name: nm.value.trim(), from: Math.floor(Number(from.value) || 0), opens: opens.value ? new Date(opens.value).getTime() : 0, closes: closes.value ? new Date(closes.value).getTime() : 0 }) };
    row.el = h('div', { class: 'ssa-part' }, spaField('Naam', nm), spaField('Vanaf niveau', from), spaField('Op slot tot (leeg = meteen open)', opens), spaField('Ophalen kan tot (leeg = tot het einde)', closes),
      h('button', { class: 'icon-btn', type: 'button', html: I.trash, title: 'Deel weghalen', 'aria-label': 'Deel weghalen', onclick: () => { partRows = partRows.filter(x => x !== row); paintParts(); } }));
    return row;
  };
  const paintParts = () => ptBox.replaceChildren(...partRows.map(r => r.el),
    h('button', { class: 'ghost sm', type: 'button', text: 'Deel toevoegen', onclick: () => { const last = partRows[partRows.length - 1]?.get(); partRows.push(partRow({ from: last ? last.from + 1 : 1 })); paintParts(); } }));
  partRows = (s?.parts || []).map(partRow); paintParts();
  const read = () => picks.map(p => ({ free: p.free.get(), premium: p.premium.get() }));
  const paintLv = () => {
    picks = levels.map((l, i) => ({ free: ssaRewardPick(l.free, 'Niveau ' + (i + 1) + ' gratis'), premium: ssaRewardPick(l.premium, 'Niveau ' + (i + 1) + ' Premium') }));
    lvBox.replaceChildren(h('div', { class: 'ssa-lv ssa-lv-h' }, h('span', { text: '#' }), h('small', { text: 'Gratis' }), h('small', { text: 'Premium (Plus/Prime)' })),
      ...picks.map((p, i) => h('div', { class: 'ssa-lv' }, h('b', { text: String(i + 1) }), p.free.el, p.premium.el)));
  };
  count.addEventListener('change', () => {
    const n = Math.max(1, Math.min(100, Math.floor(Number(count.value) || 1))); count.value = String(n);
    levels = read(); const def = ssaDefLevels(n);
    levels = n <= levels.length ? levels.slice(0, n) : levels.concat(def.slice(levels.length));
    paintLv(); check();
  });
  paintLv();
  const body = () => ({ id: s?.id, name: name.value.trim(), description: desc.value.trim(), color: color.value, start: new Date(start.value).getTime(), end: new Date(end.value).getTime(), xpPerLevel: Number(xpl.value), levels: read(),
    parts: partRows.map(r => r.get()), shopAfter: Math.floor(Number(shopAfter.value) || 0) });
  const valid = (b) => {
    if (!b.name) return 'Geef de season een naam.';
    if (!isFinite(b.start) || !isFinite(b.end)) return 'Vul een start en een einde in.';
    if (b.end <= b.start) return 'Het einde moet na de start liggen.';
    if (!Number.isInteger(b.xpPerLevel) || b.xpPerLevel < 1) return 'XP per niveau is een geheel getal vanaf 1.';
    const bad = b.levels.findIndex(l => [l.free, l.premium].some(r => r && ((r.kind === 'sparks' && !(r.amount >= 1)) || ((r.kind === 'plus' || r.kind === 'prime') && !(r.days >= 1)) || (r.kind === 'item' && !r.item))));
    if (bad >= 0) return 'Niveau ' + (bad + 1) + ': vul het aantal of het item in.';
    const pb = b.parts.findIndex((p, i) => !p.name || p.from < 1 || p.from > b.levels.length || (i && p.from <= b.parts[i - 1].from) || (p.opens && p.closes && p.closes <= p.opens));
    if (pb >= 0) return 'Deel ' + (pb + 1) + ': geef een naam, een niveau dat bestaat (hoger dan het deel ervoor) en laat het na de opening sluiten.';
    return !(b.shopAfter >= 0 && b.shopAfter <= 90) ? 'Dagen tot de shop: 0 tot 90.' : '';
  };
  let lastShort = 0;
  const showRes = (c) => { lastShort = c.ok ? 0 : c.short; res.className = 'hint ssa-check ' + (c.ok ? 'ok' : 'warn'); res.textContent = (c.ok ? '✓ ' : '⚠ ') + ssaCheckText(c); fillBtn.hidden = c.ok; };
  let ct = 0;
  const check = () => { clearTimeout(ct); ct = setTimeout(async () => {
    const b = body(); if (valid(b)) return;
    try { const r = await pbCall('/api/seasons-admin', { ...b, action: 'check' }); showRes(r.checked); } catch (e) { res.className = 'hint ssa-check warn'; res.textContent = e?.message || 'Controleren lukte niet.'; }
  }, 400); };
  [start, end, xpl].forEach(x => x.addEventListener('change', check)); name.addEventListener('input', check);
  lvBox.addEventListener('change', check);
  const save = async (fill) => {
    const b = body(), err = valid(b); if (err) { toast(err); return; }
    go.disabled = fillBtn.disabled = true;
    const r = await ssaAct({ ...b, action: 'save', fill: !!fill }, (r) => r.filled ? 'Season opgeslagen. ' + ssaFillMsg(r) : r.checked && !r.checked.ok ? 'Season opgeslagen, maar: ' + ssaCheckText(r.checked) : 'Season opgeslagen.');
    if (r) { SSA.edit = null; ssaPaint(); } else go.disabled = fillBtn.disabled = false;
  };
  const go = h('button', { class: 'glow sm', type: 'button', text: s ? 'Opslaan' : 'Season inplannen', onclick: () => save(false) });
  const fillBtn = h('button', { class: 'ghost sm', type: 'button', text: 'Opslaan en automatisch aanvullen', hidden: true, title: 'Maakt season-quests uit de kant-en-klare lijst tot er genoeg XP te halen is', onclick: () => save(true) });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { SSA.edit = null; ssaPaint(); } });
  check();
  return h('div', { class: 'panel spa-form ssa-form' },
    h('div', { class: 'spa-row' }, spaField('Naam', name), spaField('Kleur', color)), spaField('Omschrijving', desc),
    h('div', { class: 'spa-row' }, spaField('Start', start), spaField('Einde', end)),
    h('div', { class: 'spa-row' }, spaField('XP per niveau', xpl), spaField('Aantal niveaus', count)),
    h('small', { class: 'hint', text: 'XP: elke quest die iemand tijdens de season haalt, geeft evenveel XP als hij Sparks oplevert. Premium-beloningen zijn voor wie Plus of Prime heeft.' }),
    lvBox, res,
    h('b', { class: 'ssa-sub', text: 'Delen met een slot' }),
    h('small', { class: 'hint', text: 'Een deel begint bij een niveau en loopt tot het volgende deel. XP telt altijd door, maar de beloningen van een deel kun je pas ophalen als het open is (en niet meer na de sluitdatum). Geen delen = alles meteen open.' }),
    ptBox,
    h('b', { class: 'ssa-sub', text: 'Shop' }),
    h('div', { class: 'spa-row' }, spaField('Niet-exclusieve items in de shop: dagen na het einde', shopAfter)),
    h('small', { class: 'hint', text: 'Kies bij elk item in de pass: "Na de season in de shop" (eerst alleen in de pass, daarna te koop), "Exclusief" (nooit in de shop) of "niet aanraken". Dit wordt toegepast als je opslaat.' }),
    h('div', { class: 'intro-acts' }, go, fillBtn, cancel));
}
function ssaCard(s) {
  if (SSA.edit === s.id) return ssaForm(s);
  const st = s.status === 'planned' ? ['Gepland', 'warn'] : s.status === 'live' ? ['Loopt', 'ok'] : ['Afgelopen', ''];
  const c = s.check;
  const menu = cardMenu(s.name, [
    { icon: I.eye, label: 'Inhoud bekijken', run: () => ssaView(s) },   // pb210
    { icon: I.pencil, label: 'Bewerken', run: () => { SSA.edit = s.id; ssaPaint(); } },
    !c.ok && s.status !== 'ended' ? { icon: I.quests, label: 'Automatisch aanvullen', run: () => ssaAct({ action: 'fill', id: s.id }, ssaFillMsg) } : null,
    { icon: I.trash, label: 'Verwijderen', danger: true, run: () =>
      spaConfirm('Season verwijderen?', `“${s.name}” gaat weg.` + (s.players ? ` ${s.players === 1 ? '1 persoon heeft' : s.players + ' mensen hebben'} al XP: die voortgang gaat ook weg (opgehaalde beloningen blijven).` : '') + ' Season-quests gaan uit.', 'Verwijderen',
        () => ssaAct({ action: 'delete', id: s.id, force: s.players > 0 }, 'Season verwijderd.')) }]);
  return h('div', { class: 'panel spa-ev ssa-card', style: s.color ? '--ssn:' + s.color : '' },
    h('div', { class: 'qst-top' }, h('b', { class: 'qst-t', text: s.name }), h('span', { class: 'card-top-r' }, h('span', { class: 'lg-chip ' + st[1], text: st[0] }), menu)),
    h('p', { class: 'cl-d', text: spaWhen(s.start) + ' tot ' + spaWhen(s.end) + ' · ' + s.levels.length + ' niveaus · ' + nlNum(s.xpPerLevel) + ' XP per niveau' + (s.players ? ' · ' + s.players + (s.players === 1 ? ' speler' : ' spelers') : '') }),
    (s.parts || []).length ? h('p', { class: 'cl-d', text: 'Delen: ' + s.parts.map((p, i) => { const to = (s.parts[i + 1]?.from || s.levels.length + 1) - 1;
      return p.name + ' (niveau ' + p.from + (to > p.from ? '–' + to : '') + (p.opens ? ', op slot tot ' + spaWhen(p.opens) : '') + (p.closes ? ', ophalen tot ' + spaWhen(p.closes) : '') + ')'; }).join(' · ') }) : null,
    (() => { const n = s.levels.reduce((a, l) => a + [l.free, l.premium].filter(r => r?.kind === 'item' && r.shop).length, 0);
      return n ? h('p', { class: 'cl-d', text: 'Shop: niet-exclusieve items ' + (s.shopAfter ? s.shopAfter + (s.shopAfter === 1 ? ' dag' : ' dagen') + ' na het einde' : 'meteen na het einde') + ' in de shop (' + spaWhen(s.end + (s.shopAfter || 0) * 864e5) + ').' }) : null; })(),
    h('p', { class: 'hint ssa-check ' + (c.ok ? 'ok' : 'warn'), text: (c.ok ? '✓ ' : '⚠ ') + ssaCheckText(c) + (c.seasonQuests ? ' (' + c.seasonQuests + ' season-quests)' : '') }),
    ssaThumbs(s),
    h('div', { class: 'spa-acts' },
      h('button', { class: 'ghost sm', type: 'button', html: I.eye + '<span>Inhoud bekijken</span>', onclick: () => ssaView(s) }),   // pb210
      !c.ok && s.status !== 'ended' ? h('button', { class: 'glow sm', type: 'button', text: 'Automatisch aanvullen', onclick: () => ssaAct({ action: 'fill', id: s.id }, ssaFillMsg) }) : null));
}
/* pb210: wat er in een season zit, al vóór hij begint. Een venster met de pass zoals spelers hem zien (per niveau gratis en Premium, met de delen)
   en een lijst met alle items. Klik op een item voor het grote voorbeeld en "Preview in de app"; met Terug kom je weer hier. */
const ssaItem = (r) => r?.kind === 'item' ? (SSA.items || []).find(x => x.id === r.item) || null : null;
const ssaShopText = (r) => r?.shop === 'excl' ? _t('Exclusief') : r?.shop === 'after' ? _t('Na de season in de shop') : '';
// alle items in de pass: [{ it, r, level, row }]
const ssaItems = (s) => s.levels.flatMap((l, i) => ['free', 'premium'].map(row => ({ r: l[row], level: i + 1, row })).filter(x => x.r?.kind === 'item').map(x => ({ ...x, it: ssaItem(x.r) })));
// een rijtje knopjes met de items op het kaartje (soort-icoon + naam, in de kleur van de zeldzaamheid)
function ssaThumbs(s) {
  const list = ssaItems(s).filter(x => x.it);
  if (!list.length) return null;
  const more = list.length - 8;
  return h('div', { class: 'ssa-thumbs', title: list.map(x => x.it.name).join(', ') },
    ...list.slice(0, 8).map(x => h('button', { class: 'ssa-thumb rar-' + x.it.rarity, type: 'button', title: _t('{0} · {1} · niveau {2}{3}', x.it.name, rarName(x.it.rarity), x.level, (x.row === 'premium' ? _t(' (Premium)') : '')), onclick: () => shpaPreview(x.it, () => ssaView(s, 'items')) },
      h('span', { class: 'ssa-thumb-ic', html: shopCat(x.it.category).ic }), h('span', { class: 'ssa-thumb-t', text: x.it.name }))),
    more > 0 ? h('button', { class: 'ssa-thumb more', type: 'button', text: _t('+{0} meer', more), 'aria-label': _t('Alle items bekijken'), onclick: () => ssaView(s, 'items') }) : null);
}
function ssaView(s, tab) {
  tab = tab || 'pass';
  const back = () => ssaView(s, tab);
  const items = ssaItems(s), max = s.levels.length, now = Date.now();
  const sum = (row, k) => s.levels.reduce((n, l) => n + (l[row]?.kind === k ? Number(k === 'sparks' ? l[row].amount : l[row].days) || 0 : 0), 0);
  const stat = (v, t) => h('div', { class: 'ssn-stat' }, h('b', { text: v }), h('small', { text: t }));
  const st = s.status === 'planned' ? ['Gepland', 'warn'] : s.status === 'live' ? ['Loopt', 'ok'] : ['Afgelopen', ''];
  const open = (x) => { if (x.it) shpaPreview(x.it, back); else toast('Dit item bestaat niet meer in de shop.'); };
  const cell = (l, row) => {
    const r = s.levels[l - 1][row];
    if (!r) return h('div', { class: 'ssn-cell empty' }, h('small', { text: '—' }));
    const it = ssaItem(r), lbl = r.kind === 'item' ? (it ? it.name : 'Onbekend item') : ssnReward(r);
    const shut = ssnShut(s, l, now);
    return h(r.kind === 'item' ? 'button' : 'div', { class: 'ssn-cell ssa-cell k-' + r.kind + (row === 'premium' ? ' prem' : '') + (l === max ? ' final' : '') + (shut ? ' shut' : '') + (it ? ' rar-' + it.rarity : ''),
      type: r.kind === 'item' ? 'button' : null, title: lbl + (it ? ' · ' + shopCat(it.category).t + ' · klik voor het voorbeeld' : ''),
      onclick: r.kind === 'item' ? () => open({ it }) : null },
      l === max ? h('span', { class: 'ssn-tag', text: 'Eindbeloning' }) : r.shop === 'excl' ? h('span', { class: 'ssn-tag excl', text: 'Exclusief' }) : null,
      it ? shopArt(it) : h('span', { class: 'ssn-ic', html: ssnIcon(r) }),
      h('b', { class: 'ssn-rw', text: lbl }),
      it ? h('small', { class: 'ssa-cell-sub', text: rarName(it.rarity) + ' · ' + shopCat(it.category).t }) : null);
  };
  const cols = s.levels.map((x, i) => { const pt = ssnPart(s, i + 1), first = pt && pt.from === i + 1, shut = ssnShut(s, i + 1, now);
    return h('div', { class: 'ssn-col' + (i + 1 === max ? ' last' : '') + (first && i ? ' part-start' : '') },
      h('div', { class: 'ssn-lvw' }, first ? h('span', { class: 'ssn-part' + (shut ? ' shut' : ''), title: pt.name, html: shut ? I.lock : '' }, pt.name) : null, h('b', { class: 'ssn-lv', text: String(i + 1) })), cell(i + 1, 'free'), cell(i + 1, 'premium')); });
  const pass = h('div', { class: 'ssn-track ssa-track' }, h('div', { class: 'ssn-rows' }, h('span', { text: 'Niveau' }), h('span', {}, h('i', { html: I.star }), 'Gratis'), h('span', { class: 'prem' }, h('i', { html: I.crown }), 'Premium')), ...cols);
  const list = items.length ? h('div', { class: 'shop-grid ssa-grid' }, ...items.map(x => {
    const it = x.it, tag = ssaShopText(x.r);
    return h('button', { class: 'panel shop-card ssa-icard' + (it ? ' rar-' + it.rarity : ' off'), type: 'button', onclick: () => open(x), 'aria-label': (it ? it.name : 'Onbekend item') + ', niveau ' + x.level },
      it ? shopArt(it) : h('div', { class: 'shop-art' }, h('span', { class: 'shop-art-ic', html: I.inventory })),
      h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, it ? rarTag(it.rarity) : null, it ? h('span', { class: 'shop-cat', text: shopCat(it.category).t }) : null)),
      h('b', { class: 'qst-t', text: it ? it.name : 'Onbekend item (weg uit de shop)' }),
      h('div', { class: 'ssa-imeta' }, h('span', { class: 'lg-chip' + (x.row === 'premium' ? ' warn' : ''), text: 'Niveau ' + x.level + ' · ' + (x.row === 'premium' ? 'Premium' : 'Gratis') }),
        tag ? h('span', { class: 'lg-chip' + (x.r.shop === 'excl' ? ' excl' : ''), text: tag }) : null));
  })) : h('p', { class: 'hint', text: 'Er zitten geen items in deze pass, alleen Sparks, dagen Plus/Prime of de season-badge.' });
  const seg = h('div', { class: 'mod-seg', role: 'tablist' }, ...[['pass', 'Pass'], ['items', 'Items (' + items.length + ')']].map(([id, lbl]) =>
    h('button', { class: 'mod-seg-b' + (tab === id ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(tab === id), text: lbl, onclick: () => ssaView(s, id) })));
  const excl = items.filter(x => x.r.shop === 'excl').length;
  openDialog(
    h('div', { class: 'ssa-view', style: s.color ? '--ssn:' + s.color : '' },
      h('div', { class: 'qst-top' }, h('h3', { text: s.name }), h('span', { class: 'lg-chip ' + st[1], text: st[0] })),
      h('p', { class: 'sub', text: spaWhen(s.start) + ' tot ' + spaWhen(s.end) + ' · ' + max + ' niveaus · ' + nlNum(s.xpPerLevel) + ' XP per niveau' }),
      s.description ? h('p', { class: 'cl-d', text: s.description }) : null,
      h('div', { class: 'ssn-stats ssa-stats' },
        stat(String(items.length), items.length === 1 ? 'item' : 'items' + (excl ? ' (' + excl + ' exclusief)' : '')),
        stat('✦ ' + nlNum(sum('free', 'sparks')), 'Sparks gratis'),
        stat('✦ ' + nlNum(sum('premium', 'sparks')), 'Sparks Premium'),
        stat(String(sum('free', 'plus') + sum('premium', 'plus') + sum('free', 'prime') + sum('premium', 'prime')), 'dagen Plus/Prime')),
      (s.parts || []).length ? h('div', { class: 'ssn-parts' }, ...s.parts.map((p, i) => { const to = (s.parts[i + 1]?.from || max + 1) - 1, shut = p.opens && now < p.opens;
        return h('div', { class: 'ssn-pt' + (shut ? ' shut' : ' open') }, h('span', { class: 'ssn-pt-ic', html: shut ? I.lock : I.check }),
          h('span', { class: 'ssn-pt-t' }, h('b', { text: p.name }), h('small', { text: 'Niveau ' + p.from + (to > p.from ? '–' + to : '') + (p.opens ? ' · op slot tot ' + ssnDay(p.opens) : '') + (p.closes ? ' · ophalen t/m ' + ssnDay(p.closes - 1) : '') }))); })) : null,
      seg,
      tab === 'items' ? list : pass,
      h('p', { class: 'hint', text: tab === 'items' ? 'Klik op een item voor het grote voorbeeld en "Preview in de app".' : 'Zo zien spelers de pass. Klik op een item voor het grote voorbeeld.' })),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' }),
      h('button', { class: 'glow', type: 'button', text: 'Bewerken', onclick: () => { closeDialog(); SSA.edit = s.id; ssaPaint(); } })));
  dlg.classList.add('admin');
}
function buildSeasonsAdmin() {
  const box = h('div', { class: 'spa' });
  SSA.edit = null;
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(spaNote(''));
    const d = SSA.data;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: SSA.err || 'Laden…' }));
    const list = d.seasons || [];
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Een season is een periode met een eigen pass. Er hoeft er niet altijd een te lopen, en ze mogen niet overlappen. Bij het inplannen kijkt de server of er genoeg quests zijn om de hele pass te halen.' }),
      SSA.edit === 'new' ? ssaForm(null) : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuwe season', onclick: () => { SSA.edit = 'new'; paint(); } })),
      list.length ? h('div', { class: 'spa-evs' }, ...list.slice().reverse().map(ssaCard)) : h('p', { class: 'hint', text: 'Er zijn nog geen seasons.' }));
  };
  SSA.paints.push(() => { if (box.isConnected || !SSA.data) paint(); });
  paint();
  ssaLoad();
  return box;
}

// v1.0.42: Admin -> Sparks: alles op één pagina (zichtbaarheid, quests, events, uitnodigen; v1.3.4: inactiviteit en shop)
/* pb271: Admin -> Sparks > Giveaways. Een giveaway maken: prijzen (items, ook die uit de shop of exclusief, Sparks, Plus- of Prime-dagen), loting of
   iedereen wint, wanneer je ziet wat het is (meteen, pas bij de uitslag, of op een moment) met hints, wie mee mag doen, extra lootjes, meldingen,
   hoeveel dagen een winnaar heeft om online te komen en of de uitslag openbaar is. Deelnemers bekijken, opnieuw loten, nu beëindigen en verwijderen.
   Alles via POST /api/giveaways-admin (lib/giveaways271.js). */
const GWA = { data: null, err: '', busy: false, edit: null, items: null, paints: [] };
const gwaPaint = () => GWA.paints.forEach(f => f());
async function gwaLoad() {
  if (!spaPb()) return;
  try { GWA.data = await pbCall('/api/giveaways-admin', { action: 'list' }); GWA.err = ''; }
  catch (e) { GWA.err = e?.status === 404 ? 'De server kent giveaways nog niet: zet eerst de server-update pb271 op PocketBase.' : (e?.message || 'Laden mislukt.'); }
  if (!GWA.items) { try { GWA.items = (await pbCall('/api/shop-admin', { action: 'list' }))?.items || []; } catch { GWA.items = []; } }
  gwaPaint();
}
async function gwaAct(body, msg) {
  if (GWA.busy) return null;
  GWA.busy = true;
  try { const r = await pbCall('/api/giveaways-admin', body); if (r.giveaways) GWA.data = r; GWA.busy = false; gwaPaint(); const m = r.note || (typeof msg === 'function' ? msg(r) : msg); if (m) toast(m); return r; }
  catch (e) { GWA.busy = false; toast(e?.message || 'Opslaan mislukt.'); return null; }
}
const gwaNum = (v, max, label) => { const n = h('input', { class: 'inp', type: 'number', min: 0, max, step: 1, inputmode: 'numeric', 'aria-label': label }); n.value = v ? String(v) : ''; n.placeholder = '0'; return n; };
const gwaInt = (el) => Math.max(0, Math.floor(Number(el.value) || 0));
const gwaBox = (label, checked) => { const cb = h('input', { type: 'checkbox' }); cb.checked = !!checked; return { cb, el: h('label', { class: 'gwa-cb' }, cb, h('span', { text: label })) }; };
function gwaPrizeRow(p, onDel) {
  const r = p?.reward || { kind: 'item' };
  const kind = h('select', { class: 'inp', 'aria-label': 'Soort prijs' }, ...Object.keys(GVA_KIND).map(k => h('option', { value: k, text: k === 'plus' ? 'Infinitum+-dagen' : k === 'prime' ? 'Prime-dagen' : GVA_KIND[k] })));
  const num = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'Aantal' });
  const item = h('select', { class: 'inp', 'aria-label': 'Item' }, ...(GWA.items || []).map(it => h('option', { value: it.id, text: it.name + ' · ' + shopCat(it.category).t + ' · ' + rarName(it.rarity) + (!it.active ? ' (uit de shop)' : '') })));
  const count = h('input', { class: 'inp gwa-count', type: 'number', min: 1, max: 500, step: 1, inputmode: 'numeric', 'aria-label': 'Aantal winnaars', title: 'Zoveel winnaars krijgen deze prijs' });
  kind.value = r.kind; num.value = r.amount || r.days || ''; count.value = String(p?.count || 1);
  if (r.kind === 'item' && r.item) item.value = r.item;
  const sync = () => { num.hidden = kind.value === 'item'; item.hidden = kind.value !== 'item'; num.placeholder = kind.value === 'sparks' ? 'Sparks' : 'Dagen'; };
  kind.addEventListener('change', sync); sync();
  const row = { count, get: () => {
    const k = kind.value, n = Math.floor(Number(num.value) || 0), c = Math.floor(Number(count.value) || 0);
    const reward = k === 'item' ? { kind: k, item: item.value } : k === 'sparks' ? { kind: k, amount: n } : { kind: k, days: n };
    return { reward, count: c };
  } };
  row.el = h('div', { class: 'gwa-prize' }, h('b', { class: 'gwa-pn' }), kind, num, item, h('label', { class: 'gwa-cnt-l' }, h('small', { text: 'winnaars' }), count),
    h('button', { class: 'icon-btn', type: 'button', html: I.trash, title: 'Prijs weghalen', 'aria-label': 'Prijs weghalen', onclick: () => onDel(row) }));
  return row;
}
function gwaForm(g) {
  const c = g?.cfg || {}, done = !!g?.state?.drawn;
  const name = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Wintergiveaway', autocomplete: 'off', 'aria-label': 'Naam' }); name.value = g?.name || '';
  const desc = h('textarea', { class: 'inp', maxlength: 400, rows: 2, placeholder: 'Omschrijving (mag leeg)', 'aria-label': 'Omschrijving' }); desc.value = g?.description || '';
  const color = h('input', { class: 'inp ssa-color', type: 'color', 'aria-label': 'Kleur' }); color.value = g?.color || '#f472b6';
  const t0 = new Date(); t0.setSeconds(0, 0);
  const start = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Start' }); start.value = spaLocal(g ? g.start : t0.getTime());
  const end = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Einde' }); end.value = spaLocal(g ? g.end : t0.getTime() + 3 * 864e5);
  // winnen
  const mode = h('select', { class: 'inp', 'aria-label': 'Wie wint' }, h('option', { value: 'draw', text: 'Loting: een aantal winnaars' }), h('option', { value: 'all', text: 'Iedereen die meedoet wint' }));
  mode.value = c.mode || 'draw';
  let rows = [];
  const pzBox = h('div', { class: 'gwa-prizes' });
  const del = (row) => { if (rows.length < 2) return toast('Er moet minstens één prijs zijn.'); rows = rows.filter(x => x !== row); paintPz(); };
  const paintPz = () => {
    const all = mode.value === 'all';
    rows.forEach((r, i) => { r.el.querySelector('.gwa-pn').textContent = all ? '•' : (i + 1) + 'e'; r.el.querySelector('.gwa-cnt-l').hidden = all; });
    pzBox.replaceChildren(...rows.map(r => r.el), rows.length < 10 ? h('button', { class: 'ghost sm', type: 'button', text: 'Prijs toevoegen', onclick: () => { rows.push(gwaPrizeRow({ reward: { kind: 'sparks', amount: 100 }, count: 1 }, del)); paintPz(); } }) : null);
  };
  rows = (c.prizes?.length ? c.prizes : [{ reward: { kind: 'item', item: GWA.items?.[0]?.id }, count: 1 }]).map(p => gwaPrizeRow(p, del));
  mode.addEventListener('change', () => { paintPz(); syncAll(); });
  paintPz();
  // onthulling
  const reveal = h('select', { class: 'inp', 'aria-label': 'Wanneer zie je de prijs' }, h('option', { value: 'open', text: 'Meteen zichtbaar' }), h('option', { value: 'end', text: 'Mysterie tot de uitslag' }), h('option', { value: 'at', text: 'Onthullen op een moment' }));
  reveal.value = c.reveal || 'open';
  const revealAt = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Onthullen op' }); revealAt.value = c.revealAt ? spaLocal(c.revealAt) : '';
  const half = h('button', { class: 'ghost sm', type: 'button', text: 'Halverwege', title: 'Precies tussen de start en het einde', onclick: () => { const a = new Date(start.value).getTime(), b = new Date(end.value).getTime(); if (isFinite(a) && isFinite(b)) revealAt.value = spaLocal(a + Math.round((b - a) / 2)); } });
  const hCat = gwaBox('Soort en categorie (bijv. "Item · Profielthema")', c.hints?.category), hRar = gwaBox('Zeldzaamheid', c.hints?.rarity);
  const hText = h('input', { class: 'inp', maxlength: 200, placeholder: 'Eigen hint (mag leeg), bijv. "Iets met sneeuw…"', 'aria-label': 'Eigen hint' }); hText.value = c.hints?.text || '';
  const atRow = h('div', { class: 'spa-row' }, spaField('Onthullen op', revealAt), h('div', { class: 'gwa-half' }, half));
  const hintBox = h('div', { class: 'gwa-sub-box' }, h('small', { class: 'hint', text: 'Hints: wat iedereen al vóór de onthulling ziet.' }), h('div', { class: 'gwa-cbs' }, hCat.el, hRar.el), hText);
  // wie mag meedoen
  const tiers = c.who?.tiers?.length ? c.who.tiers : ['free', 'plus', 'prime'];
  const tb = { free: gwaBox('Gratis', tiers.includes('free')), plus: gwaBox('Infinitum+', tiers.includes('plus')), prime: gwaBox('Prime', tiers.includes('prime')) };
  const minStreak = gwaNum(c.who?.minStreak, 3650, 'Minimale streak'), minDays = gwaNum(c.who?.minDays, 3650, 'Minimale leeftijd van het account');
  const owned = h('select', { class: 'inp', 'aria-label': 'Als je het item al hebt' }, h('option', { value: 'block', text: 'Kan niet meedoen' }), h('option', { value: 'sparks', text: 'Mag meedoen; bij winst Sparks' }));
  owned.value = c.owned || 'block';
  const ownedSparks = gwaNum(c.ownedSparks, 1000000, 'Sparks als je het item al hebt'); ownedSparks.placeholder = 'prijs van het item';
  const ownedRow = spaField('Sparks bij winst (leeg = de prijs van het item)', ownedSparks);
  // extra lootjes
  const bo = c.bonus || {};
  const bPlus = gwaNum(bo.plus, 100, 'Extra lootjes Infinitum+'), bPrime = gwaNum(bo.prime, 100, 'Extra lootjes Prime');
  const bSd = gwaNum(bo.streakDays, 3650, 'Streak vanaf dagen'), bS = gwaNum(bo.streak, 100, 'Extra lootjes streak');
  const bInv = gwaNum(bo.invite, 100, 'Extra lootjes per vriend'), bInvM = gwaNum(bo.inviteMax, 1000, 'Maximaal voor vrienden');
  const bDay = gwaNum(bo.daily, 100, 'Extra lootjes per dag inchecken'), bDayM = gwaNum(bo.dailyMax, 1000, 'Maximaal voor inchecken');
  const bonusBox = h('div', { class: 'gwa-sub-box' },
    h('small', { class: 'hint', text: 'Iedereen heeft 1 lootje. Hoe meer lootjes, hoe groter de kans. Leeg of 0 = uit. Bij "iedereen wint" doen lootjes niets.' }),
    h('div', { class: 'spa-row' }, spaField('Infinitum+: extra', bPlus), spaField('Prime: extra', bPrime)),
    h('div', { class: 'spa-row' }, spaField('Streak van minstens (dagen)', bSd), spaField('… geeft extra', bS)),
    h('div', { class: 'spa-row' }, spaField('Per uitgenodigde vriend die ook meedoet', bInv), spaField('Maximaal (leeg = geen max)', bInvM)),
    h('div', { class: 'spa-row' }, spaField('Per dag inchecken in het tabje', bDay), spaField('Maximaal (leeg = geen max)', bDayM)));
  // meldingen, ophalen, uitslag
  const nStart = gwaBox('Melding als de giveaway begint (voor iedereen die mee mag doen)', c.notify?.start ?? true);
  const nSoon = gwaBox('Herinnering als hij bijna voorbij is (voor wie nog niet meedoet)', c.notify?.soon);
  const soonH = gwaNum(c.notify?.soonHours || 24, 720, 'Uren voor het einde');
  const soonRow = spaField('Herinnering: zoveel uur voor het einde', soonH);
  const claim = h('input', { class: 'inp', type: 'number', min: 1, max: 60, step: 1, inputmode: 'numeric', 'aria-label': 'Dagen om online te komen' }); claim.value = String(c.claimDays || 3);
  const pub = gwaBox('Uitslag openbaar (iedereen ziet wie er won)', c.public !== false);
  const syncAll = () => {
    const r = reveal.value;
    atRow.hidden = r !== 'at'; hintBox.hidden = r === 'open';
    ownedRow.hidden = owned.value !== 'sparks';
    soonRow.hidden = !nSoon.cb.checked;
    bonusBox.querySelectorAll('input').forEach(x => { x.disabled = mode.value === 'all'; });
  };
  reveal.addEventListener('change', syncAll); owned.addEventListener('change', syncAll); nSoon.cb.addEventListener('change', syncAll); syncAll();
  const body = () => ({ id: g?.id, name: name.value.trim(), description: desc.value.trim(), color: color.value, start: new Date(start.value).getTime(), end: new Date(end.value).getTime(),
    cfg: { mode: mode.value, prizes: rows.map(r => r.get()), reveal: reveal.value, revealAt: reveal.value === 'at' ? new Date(revealAt.value).getTime() : 0,
      hints: { category: hCat.cb.checked, rarity: hRar.cb.checked, text: hText.value.trim() },
      who: { tiers: Object.keys(tb).filter(k => tb[k].cb.checked), minStreak: gwaInt(minStreak), minDays: gwaInt(minDays) },
      owned: owned.value, ownedSparks: gwaInt(ownedSparks),
      bonus: { plus: gwaInt(bPlus), prime: gwaInt(bPrime), streakDays: gwaInt(bSd), streak: gwaInt(bS), invite: gwaInt(bInv), inviteMax: gwaInt(bInvM), daily: gwaInt(bDay), dailyMax: gwaInt(bDayM) },
      notify: { start: nStart.cb.checked, soon: nSoon.cb.checked, soonHours: gwaInt(soonH) || 24 },
      claimDays: Math.floor(Number(claim.value) || 0), public: pub.cb.checked } });
  const valid = (b) => {
    if (!b.name) return 'Geef de giveaway een naam.';
    if (!isFinite(b.start) || !isFinite(b.end)) return 'Vul een start en een einde in.';
    if (b.end <= b.start) return 'Het einde moet na de start liggen.';
    const bad = b.cfg.prizes.findIndex(p => (p.reward.kind === 'item' && !p.reward.item) || (p.reward.kind === 'sparks' && !(p.reward.amount >= 1)) || ((p.reward.kind === 'plus' || p.reward.kind === 'prime') && !(p.reward.days >= 1)) || (b.cfg.mode === 'draw' && !(p.count >= 1)));
    if (bad >= 0) return 'Prijs ' + (bad + 1) + ': vul het item, het aantal of het aantal winnaars in.';
    if (b.cfg.reveal === 'at' && !(b.cfg.revealAt > b.start && b.cfg.revealAt < b.end)) return 'Onthullen: kies een moment tussen de start en het einde.';
    if (!b.cfg.who.tiers.length) return 'Kies minstens één abonnement dat mee mag doen.';
    if (b.cfg.bonus.streak && !b.cfg.bonus.streakDays) return 'Extra lootjes voor de streak: vul ook in vanaf hoeveel dagen.';
    if (!(b.cfg.claimDays >= 1 && b.cfg.claimDays <= 60)) return 'Dagen om online te komen: 1 tot 60.';
    return '';
  };
  const go = h('button', { class: 'glow sm', type: 'button', text: g ? 'Opslaan' : 'Giveaway inplannen', onclick: async () => {
    const b = body(), err = done ? (b.name ? '' : 'Geef de giveaway een naam.') : valid(b); if (err) { toast(err); return; }
    go.disabled = true;
    const r = await gwaAct({ ...b, action: 'save' }, g ? 'Giveaway opgeslagen.' : 'Giveaway ingepland.');
    if (r) { GWA.edit = null; gwaPaint(); } else go.disabled = false;
  } });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { GWA.edit = null; gwaPaint(); } });
  const sub = (t) => h('b', { class: 'ssa-sub', text: t });
  const form = h('div', { class: 'panel spa-form ssa-form gwa-form' },
    done ? h('p', { class: 'hint ssa-check warn', text: 'De loting is al geweest: alleen de naam, de omschrijving, de kleur en de openbare uitslag kun je nog veranderen.' }) : null,
    h('div', { class: 'spa-row' }, spaField('Naam', name), spaField('Kleur', color)), spaField('Omschrijving', desc),
    h('div', { class: 'spa-row' }, spaField('Start', start), spaField('Einde (dan wordt er geloot)', end)),
    sub('Prijzen'),
    spaField('Wie wint', mode),
    h('small', { class: 'hint', text: 'Bij een loting gaat de 1e prijs naar de eerst getrokken winnaar(s), de 2e naar de volgende, enzovoort. Items mogen ook uit de shop of exclusief zijn.' }),
    pzBox,
    sub('Onthulling'),
    spaField('Wanneer zie je wat het is', reveal), atRow, hintBox,
    h('small', { class: 'hint', text: 'De onthulling en de uitslag krijgen altijd een melding.' }),
    sub('Wie mag meedoen'),
    h('div', { class: 'gwa-cbs' }, tb.free.el, tb.plus.el, tb.prime.el),
    h('div', { class: 'spa-row' }, spaField('Streak van minstens (dagen, leeg = maakt niet uit)', minStreak), spaField('Account minstens (dagen oud)', minDays)),
    h('div', { class: 'spa-row' }, spaField('Heeft het item al', owned), ownedRow),
    sub('Extra kansen'), bonusBox,
    sub('Meldingen en ophalen'),
    h('div', { class: 'gwa-cbs col' }, nStart.el, nSoon.el), soonRow,
    h('div', { class: 'spa-row' }, spaField('Dagen om online te komen', claim)),
    h('small', { class: 'hint', text: 'Een winnaar krijgt de prijs pas als hij de app opent. Lukt dat niet binnen deze dagen, dan gaat de prijs naar een andere deelnemer.' }),
    h('div', { class: 'gwa-cbs' }, pub.el),
    h('div', { class: 'intro-acts' }, go, cancel));
  if (done) form.querySelectorAll('input, select, textarea, .gwa-prizes button').forEach(x => { if (![name, desc, color, pub.cb].includes(x)) x.disabled = true; });
  return form;
}
// deelnemers (met lootjes en wie wat won); opnieuw loten
async function gwaEntries(g) {
  let d = null;
  const body = h('div', { class: 'gwa-ents' }, h('p', { class: 'hint', text: 'Laden…' }));
  const paint = () => {
    if (!d) return;
    const prizeName = (i) => gvaReward(g.prizeInfo?.[i]?.reward) || 'Prijs ' + (i + 1);
    body.replaceChildren(!d.entries.length ? h('p', { class: 'hint', text: 'Er doet nog niemand mee.' }) : h('div', { class: 'gwa-ent-list' }, ...d.entries.map(e => h('div', { class: 'gwa-ent' + (e.prize >= 0 && !e.lost ? ' won' : '') },
      h('span', { class: 'item-text' }, h('b', { text: e.name }),
        h('small', { text: 'Meegedaan ' + spaWhen(e.at) + ' · ' + e.tickets + (e.tickets === 1 ? ' lootje' : ' lootjes') + (e.checkins ? ' · ' + e.checkins + 'x ingecheckt' : '') })),
      e.prize >= 0 ? h('span', { class: 'gwa-ent-r' },
        h('span', { class: 'lg-chip ' + (e.lost ? 'bad' : e.claimedAt ? 'ok' : 'warn'), text: e.rerolled ? 'Opnieuw geloot' : e.lost ? 'Te laat' : e.claimedAt ? 'Opgehaald' : 'Wacht tot ' + spaWhen(e.deadline) }),
        h('small', { text: g.cfg.mode === 'all' ? 'Alle prijzen' : prizeName(e.prize) }),
        !e.lost && g.cfg.mode !== 'all' ? h('button', { class: 'ghost sm', type: 'button', text: 'Opnieuw loten', title: 'Geef deze prijs aan een andere deelnemer (een prijs die al is opgehaald, blijft bij deze persoon)',
          onclick: () => spaConfirm('Opnieuw loten?', `${e.name} verliest de prijs ${e.claimedAt ? '(die al is opgehaald: die houdt hij)' : ''} en er wordt een nieuwe winnaar getrokken uit de deelnemers die nog niets wonnen.`, 'Opnieuw loten',
            async () => { const r = await gwaAct({ action: 'reroll', id: g.id, entry: e.id }); if (r?.entries) { d.entries = r.entries; gwaEntries(g); } }) }) : null) : null))));
  };
  openDialog(h('h3', { text: 'Deelnemers: ' + g.name }), body, h('div', { class: 'dlg-actions' }, h('button', { class: 'glow', type: 'button', text: 'Sluiten', onclick: closeDialog })));
  try { d = await pbCall('/api/giveaways-admin', { action: 'entries', id: g.id }); paint(); }
  catch (e) { body.replaceChildren(h('p', { class: 'hint', text: e?.message || 'Laden mislukt.' })); }
}
function gwaCard(g) {
  if (GWA.edit === g.id) return gwaForm(g);
  const st = { planned: ['Gepland', 'warn'], live: ['Loopt', 'ok'], drawing: ['Wordt geloot', 'warn'], ended: ['Afgelopen', ''] }[g.status] || ['', ''];
  const c = g.cfg;
  const menu = cardMenu(g.name, [
    { icon: I.users, label: 'Deelnemers', run: () => gwaEntries(g) },
    { icon: I.pencil, label: 'Bewerken', run: () => { GWA.edit = g.id; gwaPaint(); } },
    g.status === 'live' ? { icon: I.clock, label: 'Nu beëindigen en loten', run: () => spaConfirm('Nu beëindigen?', `“${g.name}” stopt nu en de winnaars worden meteen getrokken.`, 'Beëindigen', () => gwaAct({ action: 'end', id: g.id }, 'Giveaway beëindigd: de winnaars zijn getrokken.')) } : null,
    { icon: I.trash, label: 'Verwijderen', danger: true, run: () =>
      spaConfirm('Giveaway verwijderen?', `“${g.name}” gaat weg.` + (g.entrants ? ` ${g.entrants === 1 ? '1 persoon doet' : g.entrants + ' mensen doen'} mee; die deelnames gaan ook weg.` : '') + (g.claimed ? ` Al opgehaalde prijzen blijven.` : ''), 'Verwijderen',
        () => gwaAct({ action: 'delete', id: g.id, force: g.entrants > 0 }, 'Giveaway verwijderd.')) }].filter(Boolean));
  const REV = { open: 'Meteen zichtbaar', end: 'Mysterie tot de uitslag', at: 'Onthulling op ' + (c.revealAt ? spaWhen(c.revealAt) : '?') };
  return h('div', { class: 'panel spa-ev ssa-card gwa-card', style: g.color ? '--ssn:' + g.color : '' },
    h('div', { class: 'qst-top' }, h('b', { class: 'qst-t', text: g.name }), h('span', { class: 'card-top-r' }, h('span', { class: 'lg-chip ' + st[1], text: st[0] }), menu)),
    h('p', { class: 'cl-d', text: spaWhen(g.start) + ' tot ' + spaWhen(g.end) + ' · ' + (c.mode === 'all' ? 'iedereen wint' : g.winners + (g.winners === 1 ? ' winnaar' : ' winnaars')) + ' · ' + REV[c.reveal] }),
    h('div', { class: 'gwa-pz' }, ...(g.prizeInfo || []).map((p, i) => h('span', { class: 'lg-chip' }, (c.mode === 'all' ? '' : (i + 1) + 'e: ') + (gvaReward(p.reward) || 'verwijderd item') + (c.mode !== 'all' && p.count > 1 ? ' (' + p.count + 'x)' : '')))),
    h('p', { class: 'cl-d', text: nlNum(g.entrants) + (g.entrants === 1 ? ' deelnemer' : ' deelnemers') + (g.status === 'ended' ? ' · ' + g.won + ' gewonnen · ' + g.claimed + ' opgehaald' : '') + ' · ' + c.claimDays + (c.claimDays === 1 ? ' dag' : ' dagen') + ' om online te komen' }),
    h('div', { class: 'spa-acts' },
      h('button', { class: 'ghost sm', type: 'button', html: I.users + '<span>Deelnemers</span>', onclick: () => gwaEntries(g) }),
      g.status === 'live' ? h('button', { class: 'ghost sm', type: 'button', text: 'Nu beëindigen', onclick: () => spaConfirm('Nu beëindigen?', `“${g.name}” stopt nu en de winnaars worden meteen getrokken.`, 'Beëindigen', () => gwaAct({ action: 'end', id: g.id }, 'Giveaway beëindigd: de winnaars zijn getrokken.')) }) : null));
}
function buildGiveawaysAdmin() {
  const box = h('div', { class: 'spa' });
  GWA.edit = null;
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(spaNote(''));
    const d = GWA.data;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: GWA.err || 'Laden…' }));
    const list = d.giveaways || [];
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Bij een giveaway doen mensen zelf mee (Sparks → Giveaways). Bij het einde trekt de server de winnaars. Een winnaar krijgt de prijs pas als hij de app opent; komt hij niet op tijd, dan gaat de prijs naar iemand anders.' }),
      GWA.edit === 'new' ? gwaForm(null) : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuwe giveaway', onclick: () => { GWA.edit = 'new'; paint(); } })),
      list.length ? h('div', { class: 'spa-evs' }, ...list.map(gwaCard)) : h('p', { class: 'hint', text: 'Er zijn nog geen giveaways.' }));
  };
  GWA.paints.push(() => { if (box.isConnected || !GWA.data) paint(); });
  paint();
  gwaLoad();
  return box;
}

/* pb374: Sparks -> Ideeën beheren (POST /api/ideas, lib/ideeen374.js) */
const IDA = { d: null, err: '', f: 'open' };
async function idaDoe(body, ok) { try { IDA.d = await pbCall('/api/ideas', body); IDA.err = ''; if (ok) toast(ok); IDA.paint?.(); IDEE.laad(); return true; } catch (e) { if (body.action === 'mod') { IDA.err = e?.status === 404 ? 'Ideeën staan nog niet op de server (pb374).' : e?.message || 'Laden mislukt.'; IDA.paint?.(); } else toast(e?.message || 'Dat lukte niet.'); return false; } }
const idaWie = (x) => x.wie.map((w) => w.naam || 'verwijderd account').join(' & ');
// een status geven; bij "Zit erin" ook de Sparks
function idaStatus(x, naar) {
  const st = h('select', { class: 'inp', 'aria-label': 'Status' }, ...[['', 'Open'], ['bezig', 'Mee bezig'], ['klaar', 'Zit erin'], ['nee', 'Doen we niet']].map(([v, t]) => h('option', { value: v, text: t }))); st.value = naar ?? x.status;
  const antw = h('textarea', { class: 'inp', rows: 3, maxlength: 400, 'aria-label': 'Antwoord van het team' }); antw.value = x.antw || '';
  const sp = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Sparks voor de maker' }); sp.value = String(IDA.d?.cfg.sparks ?? 100); const spV = spaField(x.wie.length > 1 ? 'Sparks (elke maker krijgt dit)' : 'Sparks voor de maker', sp), al = h('p', { class: 'hint', text: 'De Sparks voor dit idee zijn al gegeven.' }), lbl = h('small'), zie = () => { const kl = st.value === 'klaar'; spV.hidden = !kl || !!x.klaarAt; al.hidden = !kl || !x.klaarAt; lbl.textContent = st.value === 'nee' ? 'Waarom niet? (alleen de maker ziet dit)' : 'Antwoord van het team (iedereen ziet dit, mag leeg)'; }; st.onchange = zie; zie();
  const go = h('button', { class: 'glow', type: 'button', text: 'Opslaan', onclick: async () => { if (st.value === 'nee' && !antw.value.trim()) { toast('Zet erbij waarom het niet doorgaat.'); return; } go.disabled = true; if (await idaDoe({ action: 'status', id: x.id, status: st.value, antw: antw.value.trim(), ...(st.value === 'klaar' && !x.klaarAt ? { sparks: Number(sp.value) || 0 } : {}) }, 'Opgeslagen.')) closeDialog(); else go.disabled = false; } });
  openDialog(h('h3', { text: x.titel }), h('p', { class: 'cl-d', text: 'Van ' + idaWie(x) + '. De maker krijgt een melding als de status verandert.' }), spaField('Status', st), h('label', { class: 'intro-lbl' }, lbl, antw), spV, al, h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: closeDialog }), go));
}
// de quest van een idee staat klaar: meteen "Zit erin" voorstellen
function ideeKlaar(van) { const x = IDA.d?.ideas.find((y) => y.id === van.idee); if (x && x.status !== 'klaar') idaStatus(x, 'klaar'); }
function idaQuest(x) {
  const d = x.d || {}; SPA.vanIdee = { idee: x.id, wie: idaWie(x), title: x.titel.slice(0, 60), description: (IDEE.zin(d) || x.text || '').slice(0, 240), type: d.type, target: d.target, param: d.param, reward: { 1: 40, 2: 80, 3: 150 }[d.mo] || 80 };
  SPA.qView = 'all'; SPA.edit = 'new'; SPA.newMonth = ''; SPA.paints.forEach((f) => f()); SPA.show?.('quests'); requestAnimationFrame(() => document.querySelector('#spa-quests .spa-form')?.scrollIntoView({ block: 'center' }));
}
function idaSamen(x) {
  const l = IDA.d.ideas.filter((y) => y.id !== x.id && y.soort === x.soort && !['klaar', 'nee'].includes(y.status)).sort((a, b) => b.n - a.n), kies = h('select', { class: 'inp', 'aria-label': 'Samenvoegen met' }, ...l.map((y) => h('option', { value: y.id, text: y.titel + ' (' + idaWie(y) + ', ' + y.n + ')' })));
  if (!l.length) { toast('Er is geen ander open idee van deze soort.'); return; }
  openDialog(h('h3', { text: 'Samenvoegen' }), h('p', { class: 'cl-d', text: '“' + x.titel + '” gaat op in het idee dat je kiest. De stemmen tellen op, niemand telt dubbel, en beide makers staan erbij.' }), spaField('Dit idee blijft', kies), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: closeDialog }), h('button', { class: 'glow', type: 'button', text: 'Samenvoegen', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; if (await idaDoe({ action: 'samen', id: x.id, naar: kies.value }, 'Samengevoegd.')) closeDialog(); else b.disabled = false; } })));
}
function idaDicht(x) {
  const dg = h('select', { class: 'inp', 'aria-label': 'Hoe lang' }, ...[[1, '1 dag'], [7, '1 week'], [30, '1 maand'], [365, '1 jaar']].map(([v, t]) => h('option', { value: v, text: t }))); dg.value = '7'; const wie = h('select', { class: 'inp', 'aria-label': 'Wie' }, ...x.wie.map((w) => h('option', { value: w.uid, text: w.naam || 'verwijderd account' })));
  openDialog(h('h3', { text: 'Insturen blokkeren' }), h('p', { class: 'cl-d', text: 'Deze persoon kan dan even geen ideeën insturen of aanpassen. Stemmen kan nog wel.' }), x.wie.length > 1 ? spaField('Wie', wie) : null, spaField('Hoe lang', dg), h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: closeDialog }), h('button', { class: 'btn-no', type: 'button', text: 'Blokkeren', onclick: async () => { if (await idaDoe({ action: 'dicht', uid: wie.value, dagen: Number(dg.value) }, 'Geblokkeerd.')) closeDialog(); } })));
}
function idaKaart(x) {
  const S2 = { '': x.vol ? ['Vol', 'ok'] : ['Open', ''], bezig: ['Mee bezig', ''], klaar: ['Zit erin', 'ok'], nee: ['Doen we niet', ''] }[x.status], u = x.img && safeMedia(x.img.url), d = x.d || {}, regel = [IDEE.SOORT[x.soort]?.t, x.soort === 'shop' ? shopCat(d.cat).t : IDEE.zin(d) || d.wat, d.mo ? IDEE.MO[d.mo] : ''].filter(Boolean).join(' · ');
  const menu = cardMenu(x.titel, [!['klaar', 'nee'].includes(x.status) ? { icon: I.users, label: 'Samenvoegen met een ander idee', run: () => idaSamen(x) } : null, { icon: I.lock, label: 'Insturen blokkeren', run: () => idaDicht(x) }, { icon: I.trash, label: 'Weghalen', danger: true, run: () => spaConfirm('Idee weghalen?', '“' + x.titel + '” verdwijnt helemaal, ook de stemmen.', 'Weghalen', () => idaDoe({ action: 'modweg', id: x.id }, 'Weggehaald.')) }].filter(Boolean));
  return h('div', { class: 'panel spa-ev id-adm', style: '--c:' + (x.kleur?.a || '#6d4be0') }, h('div', { class: 'qst-top' }, h('b', { class: 'qst-t', text: x.titel }), h('span', { class: 'card-top-r' }, x.rap ? h('span', { class: 'lg-chip bad', text: x.rap === 1 ? '1 melding' : x.rap + ' meldingen' }) : null, h('span', { class: 'lg-chip ' + S2[1], text: S2[0] }), menu)),
    h('p', { class: 'cl-d', text: regel }), x.text ? h('p', { class: 'id-adm-t', text: x.text }) : null, u ? h('img', { class: 'id-adm-i', src: thumbUrl(u), alt: 'Plaatje bij het idee', loading: 'lazy' }) : null, x.antw ? h('p', { class: 'hint', text: 'Antwoord: ' + x.antw }) : null, h('p', { class: 'cl-d', text: x.n + (x.n === 1 ? ' stem' : ' stemmen') + ' · ' + idaWie(x) + ' · ' + spaWhen(x.at) + (x.loon ? ' · ✦ ' + nlNum(x.loon) + ' gegeven' : '') }),
    h('div', { class: 'spa-acts' }, h('button', { class: 'ghost sm', type: 'button', text: 'Status en antwoord', onclick: () => idaStatus(x) }), x.soort === 'quest' && !['klaar', 'nee'].includes(x.status) ? h('button', { class: 'glow sm', type: 'button', text: 'Meteen een quest maken', onclick: () => idaQuest(x) }) : null, x.rap ? h('button', { class: 'ghost sm', type: 'button', text: 'Melding klopt niet', onclick: () => idaDoe({ action: 'oke', id: x.id }, 'De meldingen zijn weg.') }) : null));
}
function buildIdeeenAdmin() {
  const box = h('div', { class: 'spa' });
  const paint = IDA.paint = () => {
    const d = IDA.d; if (!d) return box.replaceChildren(h('p', { class: 'hint', text: IDA.err || 'Laden…' }));
    const F = { open: ['Open', (x) => !x.status || x.status === 'bezig'], vol: ['Vol', (x) => x.vol && !x.status], rap: ['Gemeld', (x) => x.rap], klaar: ['Zit erin', (x) => x.status === 'klaar'], nee: ['Doen we niet', (x) => x.status === 'nee'] }, l = d.ideas.filter(F[IDA.f][1]).sort((a, b) => b.rap - a.rap || b.n - a.n || b.at - a.at);
    const vk = Object.fromEntries(Object.keys(IDEE.SOORT).map((s) => { const i = h('input', { type: 'checkbox' }); i.checked = d.cfg.soorten.includes(s); return [s, i]; })), num = (v, naam) => { const i = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': naam }); i.value = String(v); return i; }, vol = num(d.cfg.vol, 'Vol bij zoveel stemmen'), dag = num(d.cfg.perDag, 'Ideeën per persoon per dag'), sp = num(d.cfg.sparks, 'Sparks voor de maker');
    const inst = h('details', { class: 'panel id-adm-inst', open: !!IDA.inst, ontoggle: (e) => { IDA.inst = e.target.open; } }, h('summary', { text: 'Instellingen' }), h('div', { class: 'spa-row' }, spaField('Vol bij (stemmen)', vol), spaField('Per persoon per dag', dag), spaField('Sparks als het erin zit', sp)), h('p', { class: 'hint', text: 'Hiervoor kunnen mensen iets insturen. Zet je iets uit, dan blijven de ideeën die er al zijn gewoon staan.' }), h('div', { class: 'id-adm-s' }, ...Object.entries(vk).map(([s, i]) => h('label', { class: 'up-check rs-opt' }, i, h('span', { class: 'item-text' }, h('b', { text: IDEE.SOORT[s].m }))))),
      h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Opslaan', onclick: () => idaDoe({ action: 'config', soorten: Object.keys(vk).filter((s) => vk[s].checked), vol: Number(vol.value), perDag: Number(dag.value), sparks: Number(sp.value) }, 'Instellingen opgeslagen.') })));
    box.replaceChildren(...[inst, d.dicht.length ? h('div', { class: 'panel id-adm-d' }, h('b', { text: 'Kunnen nu niets insturen' }), ...d.dicht.map((m) => h('div', { class: 'spa-acts' }, h('span', { text: m.naam + ', tot ' + spaWhen(m.tot) }), h('button', { class: 'ghost sm', type: 'button', text: 'Weer toestaan', onclick: () => idaDoe({ action: 'dicht', uid: m.uid, dagen: 0 }, 'Mag weer insturen.') })))) : null,
      h('div', { class: 'mod-seg spa-qseg', role: 'tablist' }, ...Object.entries(F).map(([k, [t, f]]) => { const n = d.ideas.filter(f).length; return h('button', { class: 'mod-seg-b' + (IDA.f === k ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(IDA.f === k), text: t + (n ? ' (' + n + ')' : ''), onclick: () => { IDA.f = k; paint(); } }); })), l.length ? h('div', { class: 'spa-evs' }, ...l.map(idaKaart)) : h('p', { class: 'hint', text: 'Hier staat niets.' })].filter(Boolean));
  };
  paint(); idaDoe({ action: 'mod' }); return box;
}

function buildSparksAllAdmin() {
  SPA.paints = []; SPA.paint = null; SHPA.paints = []; SHPA.paint = null; SSA.paints = []; GWA.paints = [];
  // pb157: overzichtelijker: één onderdeel tegelijk, met tabbladen bovenaan (alles wordt wel meteen gebouwd, zodat het blijft laden en bijwerken)
  const PARTS = [
    ['algemeen', 'Algemeen', I.gear, 'Wie het Sparks-tabblad ziet en of de Sparks- en season-badges op profielen staan.', buildSparksAdmin],
    ['quests', 'Quests', I.quests, 'Opdrachten waarmee iedereen Sparks verdient.', buildSparksQuestsAdmin],
    ['events', 'Events', I.calendar, 'Tijdelijke acties met een start, een einde en een bonus.', buildSparksEventsAdmin],
    ['seasons', 'Seasons', I.season, 'De season pass: periodes met niveaus en beloningen, en of er genoeg quests zijn.', buildSeasonsAdmin],   // pb190
    ['giveaways', 'Giveaways', I.gift, 'Giveaways met cosmetics, Sparks of Plus en Prime: wie mee mag doen, wanneer je ziet wat het is en wie er wint.', buildGiveawaysAdmin],   // pb271
    ['ideeen', 'Ideeën', I.bulb, 'Wat mensen insturen: status geven, beantwoorden, samenvoegen, weghalen en de getallen instellen.', buildIdeeenAdmin],   // pb374
    ['uitnodigen', 'Uitnodigen', I.user, 'Hoeveel Sparks je krijgt voor een uitgenodigde vriend.', buildSparksInviteAdmin],
    ['inactiviteit', 'Inactiviteit', I.moon, 'Wat er afgaat als iemand een week niet online komt.', buildSparksDecayAdmin],
    ['shop', 'Shop', I.shop, 'De items die nu in de shop staan, de streak-hersteller en de prijzen.', buildSparksShopAdmin],
    ['alleitems', 'Alle items', I.inventory, 'Alle items, ook die uit staan: bekijken met Preview en verwijderen.', buildSparksAllItemsAdmin],   // pb185
    ['editor', 'Editor', I.palette, 'Ontwerpen van gebruikers beoordelen, instellingen en de AI-ontwerper.', buildCreatorAdmin],
    ['ai', 'AI-ontwerpen', I.search, 'Wat mensen aan de AI vroegen en wat eruit kwam. Alles gaat na 30 dagen vanzelf weg.', () => aiLog().admin()],   // pb336
    ['aitek', 'AI-tekeningen', I.palette, 'Alles wat de AI kan gebruiken voor een ontwerp: sjablonen, plekken, figuren en de rest.', () => aiLog().tekeningen()]];   // pb405
  if (!PARTS.some(p => p[0] === SPA.part)) SPA.part = 'algemeen';
  const bar = h('div', { class: 'spa-tabs', role: 'tablist', 'aria-label': 'Onderdelen van Sparks' });
  const secs = PARTS.map(([id, title, ic, d, build]) => h('section', { class: 'spa-part panel', id: 'spa-' + id, role: 'tabpanel', 'aria-label': title },
    h('div', { class: 'spa-part-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: title }), h('small', { text: d }))), build()));
  const show = (id) => {
    SPA.part = id;
    PARTS.forEach(([pid], i) => { secs[i].hidden = pid !== id; const t = bar.children[i]; t.classList.toggle('on', pid === id); t.setAttribute('aria-selected', String(pid === id)); });
    requestAnimationFrame(() => { const t = bar.querySelector('.on'); if (t) bar.scrollLeft = t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2; });   // telefoon: het gekozen tabblad in beeld
  };
  bar.append(...PARTS.map(([id, title, ic]) => h('button', { class: 'spa-tab', type: 'button', role: 'tab', 'data-part': id, onclick: () => { show(id); bar.closest('.panel, main')?.scrollTo?.({ top: 0 }); } }, h('span', { html: ic }), title)));
  SPA.show = show; show(SPA.part);
  return h('div', { class: 'spa-all' }, bar, ...secs);
}

// Sparks stap 6: Admin -> Sparks > Uitnodigen: het aantal Sparks per uitgenodigde vriend (0 = geen Sparks, de uitnodiging telt dan wel mee)
function buildSparksInviteAdmin() {
  const box = h('div', { class: 'spa' });
  SPA.edit = null; SPA.evEdit = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    const amount = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Beloning per uitgenodigde vriend in Sparks' }); amount.value = String(Math.max(0, Math.floor(Number(d.inviteReward) || 0)));
    const go = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan' });
    go.onclick = async () => {
      const n = Number(amount.value);
      if (amount.value === '' || !Number.isInteger(n) || n < 0) { toast('De beloning is een geheel getal vanaf 0.'); return; }
      go.disabled = true;
      const ok = await spaSave({ action: 'invite-reward', reward: n }, 'Beloning opgeslagen.');
      if (!ok) go.disabled = false;
    };
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Iedereen heeft een persoonlijke uitnodigingslink (te vinden op Sparks -> Quests). Maakt een nieuw account via die link zijn account af, dan krijgt de uitnodiger dit aantal Sparks. Een nieuw account levert maar één keer iets op, nooit voor jezelf en alleen voor echt nieuwe accounts. Staat het op 0, dan krijgt niemand Sparks, maar de uitnodiging telt wel mee voor het aantal vrienden en voor quests van het type Uitnodigen.' }),
      h('div', { class: 'panel spa-form' }, spaField('Beloning per uitgenodigde vriend (Sparks)', amount), h('div', { class: 'intro-acts' }, go)));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}

// Sparks stap 7 (v1.3.4): Admin -> Sparks > Inactiviteit. Wie een week niet online komt verliest Sparks, elke extra week meer (oplopend); het saldo komt nooit onder 0.
// De server rekent het uit (pb_hooks/lib/sparks38.js, elk uur) en logt alles; hier staan de bedragen en de laatste afschrijvingen en meldingen.
function buildSparksDecayAdmin() {
  const box = h('div', { class: 'spa' });
  let draft = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    if (!d.decay) return box.replaceChildren(h('p', { class: 'hint', text: 'De server kent dit onderdeel nog niet: zet eerst de server-update van Sparks stap 7 (pb103) op PocketBase.' }));
    const c = draft || (draft = { ...d.decay.config });
    const pct = c.mode !== 'fixed';
    const num = (key, label) => {
      const el = h('input', { class: 'inp', type: 'number', min: 0, max: pct ? 100 : 1000000, step: 1, inputmode: 'numeric', 'aria-label': label });
      el.value = String(c[key]);
      el.oninput = () => { c[key] = el.value === '' ? '' : Number(el.value); preview.textContent = previewText(); };
      return spaField(label + (pct ? ' (%)' : ' (Sparks)'), el);
    };
    const on = h('input', { type: 'checkbox' }); on.checked = !!c.on;
    on.onchange = () => { c.on = on.checked; paint(); };
    const mode = h('select', { class: 'inp', 'aria-label': 'Hoe er Sparks afgaan' },
      h('option', { value: 'percent', text: 'Een percentage van het saldo' }), h('option', { value: 'fixed', text: 'Een vast aantal Sparks' }));
    mode.value = pct ? 'percent' : 'fixed';
    mode.onchange = () => { c.mode = mode.value; if (c.mode === 'percent') for (const k of ['first', 'step', 'max']) c[k] = Math.min(100, Number(c[k]) || 0); paint(); };
    const warn = h('select', { class: 'inp', 'aria-label': 'Melding na hoeveel dagen' }, ...[1, 2, 3, 4, 5, 6].map(n => h('option', { value: String(n), text: n + (n === 1 ? ' dag' : ' dagen') + ' zonder online' })));
    warn.value = String(c.warn_days || 6);
    warn.onchange = () => { c.warn_days = Number(warn.value); };
    const previewText = () => {
      const f = Number(c.first) || 0, st = Number(c.step) || 0, mx = Math.max(f, Number(c.max) || 0), u = pct ? '%' : ' Sparks';
      const wk = []; for (let k = 1; k <= 4; k++) wk.push('week ' + k + ': ' + nlNum(Math.min(mx, f + (k - 1) * st)) + u);
      return 'Per week zonder online: ' + wk.join(' · ') + (f + 4 * st > mx ? '' : ' · …') + '; nooit meer dan ' + nlNum(mx) + u + ' per week.';
    };
    const preview = h('p', { class: 'hint spa-dec-prev', text: previewText() });
    const go = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan' });
    go.onclick = async () => {
      const body = { action: 'decay-save', on: !!c.on, mode: pct ? 'percent' : 'fixed', first: Number(c.first), step: Number(c.step), max: Number(c.max), warn_days: Number(c.warn_days) };
      for (const k of ['first', 'step', 'max']) if (c[k] === '' || !Number.isInteger(body[k]) || body[k] < 0 || (pct && body[k] > 100)) { toast(pct ? 'Vul gehele percentages van 0 tot 100 in.' : 'Vul gehele aantallen vanaf 0 in.'); return; }
      if (body.max < body.first) { toast('Maximaal per week moet minstens zo hoog zijn als de eerste week.'); return; }
      go.disabled = true;
      const ok = await spaSave(body, 'Inactiviteit opgeslagen.', () => { draft = null; });
      if (!ok) go.disabled = false;
    };
    const log = d.decay.log || [];
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Komt iemand minstens één keer per week online, dan gebeurt er niets. Is iemand bijna een week niet online geweest, dan krijgt hij een pushmelding: "Binnenkort gaan er Sparks af, kom online om ze te behouden." Na een volle week zonder online gaan er Sparks af, en elke extra week meer. Het saldo komt nooit onder 0. Er telt alleen tijd vanaf het moment dat je dit aanzet: wie al lang weg was, verliest niets met terugwerkende kracht.' }),
      h('div', { class: 'panel spa-form' },
        h('label', { class: 'up-check rs-opt' }, on, h('span', { class: 'item-text' }, h('b', { text: 'Sparks laten afgaan bij inactiviteit' }), h('small', { text: c.on ? 'Aan: de server controleert dit elk uur.' : 'Uit: niemand verliest Sparks.' }))),
        spaField('Hoe er Sparks afgaan', mode),
        h('div', { class: 'spa-row' }, num('first', 'Eerste week'), num('step', 'Elke week erbij'), num('max', 'Maximaal per week')),
        spaField('Melding sturen na', warn),
        preview,
        h('div', { class: 'intro-acts' }, go)),
      h('h4', { class: 'spa-dec-h', text: 'Laatste afschrijvingen en meldingen' }),
      log.length ? h('div', { class: 'spa-dec-log' }, ...log.map(x => h('div', { class: 'spa-dec-it' + (x.reason === 'warn' ? ' warn' : '') },
        h('b', { text: x.name || x.uid }),
        h('span', { text: x.reason === 'warn' ? 'melding gestuurd (week ' + x.week + ' komt eraan)' : spaSparks(Math.abs(x.delta)).replace('✦ ', '−✦ ') + ' (week ' + x.week + ') · saldo ' + nlNum(x.balance) }),
        h('time', { text: spaWhen(x.at) }))))
        : h('p', { class: 'hint', text: 'Nog niets: er is nog niemand een week weggebleven.' }));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}
// Admin -> Sparks > Shop: de prijs van een streak-hersteller
function srhAdmin() {
  const box = h('div', { class: 'panel spa-form srh-admin' });
  const inp = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': _t('Prijs van een streak-hersteller in Sparks') });
  const go = h('button', { class: 'glow sm', type: 'button', text: _t('Opslaan'), disabled: true });
  go.onclick = async () => {
    const n = Number(inp.value);
    if (inp.value === '' || !Number.isInteger(n) || n < 1) { toast(_t('De prijs is een geheel getal vanaf 1.')); return; }
    go.disabled = true;
    try { await pbCall('/api/streak-restorers', { action: 'price', price: n }); toast(_t('Prijs opgeslagen.')); if (SRH.d) SRH.d.price = n; }
    catch (e) { toast(e?.message || _t('Opslaan mislukt.')); }
    go.disabled = false;
  };
  box.append(h('h4', { class: 'spa-dec-h', text: _t('Streak-hersteller') }),
    h('p', { class: 'hint', text: _t('Iedereen kan streak-herstellers kopen in de shop, zolang hij er (gratis met Prime + gekocht) minder dan 5 heeft. Standaard kost er een 500 Sparks.') }),
    spaField(_t('Prijs van een streak-hersteller (Sparks)'), inp), h('div', { class: 'intro-acts' }, go));
  pbCall('/api/streak-restorers', { action: 'info' }).then(d => { inp.value = String(d.price); go.disabled = false; })
    .catch(() => { box.replaceChildren(h('p', { class: 'hint', text: _t('Streak-herstellers kopen: zet eerst de server-update pb136 op PocketBase.') })); });
  return box;
}
const SSN_KIND = _ta({ sparks: 'Sparks', item: 'Item', plus: 'Plus-dagen', prime: 'Prime-dagen', badge: 'Season-badge' }, 'sparks', 'item', 'plus', 'prime', 'badge');

/* Admin -> Abonnementen (pb169): prijzen, korting per duur, tijdelijke actie, proefperiode, codes en lotingen. POST /api/plans-admin (moderators). */
const PLNA = { d: null, err: '', busy: false, paint: null };
async function plnaCall(body, msg) {
  if (PLNA.busy) return false;
  PLNA.busy = true; PLNA.paint?.();
  let ok = false;
  try { PLNA.d = await pbCall('/api/plans-admin', body); PLNA.err = ''; ok = true; if (msg) toast(msg); } catch (e) { toast(e?.message || _t('Dat lukte niet.')); }
  PLNA.busy = false; PLNA.paint?.();
  return ok;
}
const plnaLocal = (ms) => { const d = new Date(ms - new Date().getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
const plnaMs = (v) => { const t = new Date(v).getTime(); return Number.isFinite(t) ? t : 0; };
/* =====================  v2.1.0 pb174: Admin -> Bestanden  =====================
   Alle geüploade bestanden (POST /api/files-admin): tellers, zoeken en filteren, gevaarlijke bestanden apart,
   bekijken/afspelen, naar het bericht, langer bewaren en verwijderen. DM-bestanden: alleen naam, grootte, wie en wanneer (privacy). */
const FLA = { d: null, err: '', busy: false, paint: null, f: { q: '', user: '', kind: 'all', where: 'all', risky: false, sort: 'new', page: 1 } };
async function flaCall(body, msg) {
  if (FLA.busy) return false;
  FLA.busy = true; FLA.paint?.();
  let ok = false;
  try { const d = await pbCall('/api/files-admin', { ...FLA.f, ...body }); FLA.d = d; FLA.f.page = d.page || 1; FLA.err = ''; ok = true; if (msg || d.done) toast(msg || d.done); }
  catch (e) { FLA.err = e?.message || _t('Laden lukte niet.'); if (FLA.d) toast(FLA.err); }
  FLA.busy = false; FLA.paint?.();
  return ok;
}
const FLA_KINDS = [_ta(['all', 'Alle soorten'], 1), _ta(['audio', 'Muziek en geluid'], 1), _ta(['video', 'Video'], 1), _ta(['image', 'Afbeeldingen'], 1), _ta(['doc', 'Documenten'], 1), _ta(['archive', 'Archieven (zip)'], 1), _ta(['other', 'Overig'], 1)];
const flaAgo = (ts) => { const m = Math.max(0, Math.floor((Date.now() - ts) / 60000)); return m < 1 ? _t('zojuist') : m < 60 ? _t('{0} min geleden', m) : m < 1440 ? _t('{0} uur geleden', Math.floor(m / 60)) : _t('{0} dagen geleden', Math.floor(m / 1440)); };
function flaGoMsg(it) {
  if (!it.sid) return;
  applyOpen(_t('server:{0}:{1}', it.sid, it.cid || GENERAL));
  if (!it.mid) return;
  let n = 0;
  const t = setInterval(() => { const el = document.querySelector(`#msgList .msg[data-mid="${CSS.escape(it.mid)}"]`); if (el || ++n > 20) { clearInterval(t); if (el) jumpTo(it.mid); else toast(_t('Het bericht staat te ver terug om te tonen.')); } }, 250);
}
function flaDelete(it) {
  openDialog(h('h3', { text: _t('Bestand verwijderen?') }),
    h('p', { class: 'sub', text: _t('“{0}” ({1}, van @{2}) wordt meteen verwijderd. In de chat staat dan “Verwijderd door een moderator”. Dit kun je niet ongedaan maken.', it.name, fmtBytes(it.size), it.uname) }),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: _t('Annuleren') }),
      h('button', { class: 'glow danger', type: 'button', onclick: () => { closeDialog(); flaCall({ action: 'delete', id: it.id }); }, text: _t('Verwijderen') })));
}
function buildFilesAdmin() {
  const box = h('div', { class: 'adm-cards fla' });
  const sel = (val, opts, label, fn) => { const s = h('select', { class: 'inp fla-sel', 'aria-label': label }, ...opts.map(([v, t]) => h('option', { value: v, text: t }))); s.value = val; s.addEventListener('change', () => fn(s.value)); return s; };
  let qT = 0;
  const reload = () => { FLA.f.page = 1; flaCall({ action: 'list' }); };
  const qIn = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op bestandsnaam…', value: FLA.f.q, 'aria-label': 'Zoek op bestandsnaam' });
  const uIn = h('input', { class: 'inp', type: 'search', placeholder: '@gebruiker', value: FLA.f.user, 'aria-label': 'Zoek op gebruiker' });
  const typed = () => { clearTimeout(qT); qT = setTimeout(() => { FLA.f.q = qIn.value.trim(); FLA.f.user = uIn.value.trim(); reload(); }, 350); };
  qIn.addEventListener('input', typed); uIn.addEventListener('input', typed);
  const filters = h('div', { class: 'fla-filters' }, qIn, uIn,
    sel(FLA.f.kind, FLA_KINDS, 'Soort', (v) => { FLA.f.kind = v; reload(); }),
    sel(FLA.f.where, [['all', 'DM’s en servers'], ['chan', 'Alleen servers'], ['dm', 'Alleen DM’s']], 'Waar', (v) => { FLA.f.where = v; reload(); }),
    sel(FLA.f.sort, [['new', 'Nieuwste eerst'], ['big', 'Grootste eerst'], ['exp', 'Verloopt het eerst']], 'Sorteren', (v) => { FLA.f.sort = v; reload(); }));
  const riskTabs = h('div', { class: 'fla-tabs' }), listBox = h('div', { class: 'fla-list' }), pager = h('div', { class: 'fla-pager' });
  const row = (it) => {
    const icon = it.risky ? FILE_WARN : FILE_ICON, ext = (it.name.match(/\.([A-Za-z0-9]{1,6})$/) || [])[1] || '';
    const left = it.forever ? 'voor altijd bewaard' : it.kept ? 'langer bewaard · ' + fileLeft(it) : fileLeft(it);
    const f = { id: it.id, name: it.name, size: it.size, risky: it.risky, exp: it.exp, path: it.path };
    let player = null;
    if (it.path && !it.risky) player = AUDIO_EXT.test(it.name) ? (PLAYERS.get('a:' + fileUrl(f)) || (() => { const p = audioPlayer(fileUrl(f), it.name); PLAYERS.set('a:' + fileUrl(f), p); return p; })())
      : VIDEO_EXT.test(it.name) ? (PLAYERS.get('v:' + fileUrl(f)) || (() => { const p = videoPlayer(fileUrl(f)); PLAYERS.set('v:' + fileUrl(f), p); return p; })()) : null;
    const keepBtn = h('button', { class: 'ghost sm', type: 'button', disabled: FLA.busy, text: 'Bewaren ▾', onclick: (e) => {
      e.stopPropagation(); const r = zsrect(e.currentTarget);
      openCtx(r.left, r.bottom + 4, [
        { icon: I.star, label: '7 dagen (vanaf nu)', run: () => flaCall({ action: 'keep', id: it.id, days: 7 }) },
        { icon: I.star, label: '30 dagen (vanaf nu)', run: () => flaCall({ action: 'keep', id: it.id, days: 30 }) },
        { icon: I.star, label: 'Voor altijd', run: () => flaCall({ action: 'keep', id: it.id, days: 0 }) },
        ...(it.kept ? [{ icon: I.x, label: 'Normaal (' + (it.dur ? 30 : 3) + ' dagen na uploaden)', run: () => flaCall({ action: 'keep', id: it.id, days: -1 }) }] : [])]);
    } });
    return h('div', { class: 'fla-row' + (it.risky ? ' risky' : '') },
      h('span', { class: 'fla-ic', html: icon }, ext ? h('small', { text: ext.toUpperCase() }) : null),
      h('div', { class: 'fla-main' },
        h('b', { text: it.name, title: it.name }),
        h('small', { text: fmtBytes(it.size) + ' · @' + it.uname + ' · ' + flaAgo(it.at) + ' · ' + left }),
        h('small', { class: 'fla-where' }, it.scope === 'dm' ? h('span', { class: 'fla-lock', text: '🔒 ' + it.where + ' — privé, niet te openen' }) : h('span', { text: it.where }),
          it.risky ? h('span', { class: 'fla-warn', text: ' · kan gevaarlijk zijn' }) : null, it.used ? null : h('span', { class: 'fla-warn', text: ' · (nog) niet in een bericht' })),
        player),
      h('div', { class: 'fla-acts' },
        it.path ? h('button', { class: 'ghost sm', type: 'button', text: 'Downloaden', onclick: () => downloadChatFile(f) }) : null,
        it.sid ? h('button', { class: 'ghost sm', type: 'button', text: 'Naar bericht', onclick: () => flaGoMsg(it) }) : null,
        keepBtn,
        h('button', { class: 'ghost sm danger', type: 'button', disabled: FLA.busy, text: 'Verwijderen', onclick: () => flaDelete(it) })));
  };
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Werkt alleen met PocketBase.' }));
    const d = FLA.d;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: FLA.err || 'Laden…' }));
    const st = d.stats;
    riskTabs.replaceChildren(
      h('button', { class: 'fla-tab' + (FLA.f.risky ? '' : ' on'), type: 'button', text: 'Alle bestanden', onclick: () => { FLA.f.risky = false; reload(); } }),
      h('button', { class: 'fla-tab warn' + (FLA.f.risky ? ' on' : ''), type: 'button', text: 'Gevaarlijke bestanden' + (st.risky ? ' (' + st.risky + ')' : ''), onclick: () => { FLA.f.risky = true; reload(); } }));
    listBox.replaceChildren(...(d.items.length ? d.items.map(row) : [h('p', { class: 'hint', text: FLA.f.q || FLA.f.user || FLA.f.kind !== 'all' || FLA.f.where !== 'all' || FLA.f.risky ? 'Geen bestanden gevonden met deze filters.' : 'Er staan nog geen bestanden op de server.' })]));
    pager.replaceChildren(...(d.pages > 1 ? [
      h('button', { class: 'ghost sm', type: 'button', disabled: d.page <= 1 || FLA.busy, text: '← Vorige', onclick: () => { FLA.f.page = d.page - 1; flaCall({ action: 'list' }); } }),
      h('small', { text: 'Pagina ' + d.page + ' van ' + d.pages + ' · ' + nlNum(d.total) + ' bestanden' }),
      h('button', { class: 'ghost sm', type: 'button', disabled: d.page >= d.pages || FLA.busy, text: 'Volgende →', onclick: () => { FLA.f.page = d.page + 1; flaCall({ action: 'list' }); } })] : [h('small', { text: nlNum(d.total) + ' bestand' + (d.total === 1 ? '' : 'en') })]));
    if (!box.childNodes.length || box.firstChild?.classList?.contains('hint')) box.replaceChildren(
      ADMT.verwijs('Hoeveel ruimte bestanden innemen, staat bij Opslag.', 'bestanden'),
      h('div', { class: 'adm-card' }, h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: I.search || FILE_ICON }), h('span', { class: 'item-text' }, h('b', { text: 'Bestanden' }), h('small', { text: 'Bestanden verlopen na 3 dagen en spraakberichten na 30, tenzij een moderator ze langer bewaart.' }))), riskTabs, filters, listBox, pager));
    box.classList.toggle('busy', FLA.busy);
  };
  FLA.paint = paint;
  paint();
  flaCall({ action: 'list' });
  return box;
}
// Admin -> Opslag: hoeveel ruimte de bestanden uit de chat innemen
function buildFilesOpslag() {
  const box = h('div', { class: 'panel stg-card' }, h('p', { class: 'hint', text: 'Laden…' }));
  const g = (l, s) => h('div', { class: 'gauge' }, h('div', { class: 'gauge-h' }, h('span', { text: l }), h('b', { text: fmtBytes(s.bytes) })), h('small', { text: s.count === 1 ? '1 bestand' : nlNum(s.count) + ' bestanden' }));
  const open = (user) => { Object.assign(FLA.f, { q: '', user, kind: 'all', where: 'all', risky: false, sort: user ? 'big' : 'new', page: 1 }); FLA.d = null; NAV.admin = 'files'; renderSidebar(); showMain('main'); };
  box.laad = async () => {
    try {
      const st = (await pbCall('/api/files-admin', { action: 'list', q: '', user: '', kind: 'all', where: 'all', risky: false, sort: 'new', page: 1 })).stats;
      box.replaceChildren(h('div', { class: 'gauges' }, g('Samen', st), g('In servers', st.chan), g('In DM’s', st.dm)),
        ...(st.top.length ? [h('div', { class: 'fla-top' }, h('b', { text: 'Gebruikt de meeste opslag' }),
          ...st.top.map((u, i) => h('button', { class: 'fla-top-u', type: 'button', title: 'Alleen bestanden van @' + u.uname, onclick: () => open(u.uname) }, h('span', { text: (i + 1) + '. @' + u.uname }), h('small', { text: u.count + ' · ' + fmtBytes(u.bytes) }))))] : []),
        h('button', { class: 'ghost sm', type: 'button', text: 'Alle bestanden', onclick: () => open('') }));
    } catch (e) { box.replaceChildren(h('p', { class: 'hint', text: e?.message || 'Laden lukte niet.' })); }
  };
  box.laad(); return box;
}
const siaLeft = (until) => { const m = Math.max(0, Math.ceil((until - Date.now()) / 60000)); return m + ' min'; };
const siaWhen = (ms) => { const d = new Date(ms); return `${dayLabel(d)} ${tf.format(d)}`; };
// pb180: meeluisteren in een spraakkanaal
function siaListen(d, ch) {
  const go = async () => {
    closeDialog();
    if (CALLS.inCall()) { toast('Beëindig eerst je gesprek.'); return; }
    try {
      const r = await pbCall('/api/inspect-listen', { sid: SIA.sid, cid: d.cid });
      await VOICE.join(SIA.sid, d.cid, { listen: true, until: r.until, name: ch?.name || 'spraak', sname: d.server?.name || '' });
    } catch (e) { toast(e?.message || 'Meeluisteren lukte niet.'); }
    SIA.paint?.();
  };
  openDialog(h('h3', { text: 'Meeluisteren?' }),
    h('p', { class: 'sub', text: `Je luistert mee in “${ch?.name || 'spraakkanaal'}”: je hoort iedereen en ziet gedeelde schermen. Je microfoon blijft uit.` }),
    h('div', { class: 'ins-rule' },
      h('p', { text: 'Iedereen in het kanaal ziet een balk “Er luistert nu een moderator mee” en krijgt een melding. In de lijst sta je als “Moderator”, zonder je naam of profielfoto.' }),
      h('p', { text: 'Het meeluisteren stopt vanzelf na 15 minuten (of eerder als de inspectie afloopt).' })),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow', type: 'button', onclick: go, text: 'Meeluisteren' })));
}
function siaStart(s) {
  const go = async () => {
    closeDialog(); SIA.busy = true; SIA.paint?.();
    try { await pbCall('/api/inspect-start', { sid: s.id }); SIA.busy = false; await siaOpen(s.id, ''); }
    catch (e) { SIA.busy = false; toast(e?.message || 'Inspecteren lukte niet.'); siaLoad(); }
  };
  if (s.live) { go(); return; }   // loopt nog: gewoon verder kijken
  openDialog(h('h3', { text: 'Server inspecteren?' }),
    h('p', { class: 'sub', text: `Je bekijkt “${s.name}” van @${s.ownerName} 1 uur lang: alle kanalen (ook verborgen kanalen) en berichten. Je kunt berichten verwijderen die de regels breken.` }),
    h('div', { class: 'ins-rule' },
      h('p', { text: 'De maker krijgt een melding dat een moderator in de server heeft gekeken (jouw naam staat er niet bij).' }),
      h('p', { text: 'Je kunt deze server daarna pas over een week weer inspecteren. Andere servers kan je gewoon inspecteren.' })),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow', type: 'button', onclick: go, text: 'Inspecteren' })));
}
// pb179: ook posts, reacties, tickets en ticketberichten (m.coll); een post of ticket neemt alles eronder mee
const SIA_WHAT = { forumPosts: ['Post', 'De post van @{n} en alle reacties eronder worden voor iedereen verwijderd.', 'Post verwijderd.'], forumComments: ['Reactie', 'De reactie van @{n} wordt voor iedereen verwijderd.', 'Reactie verwijderd.'],
  tickets: ['Ticket', 'Het ticket van @{n} en alle berichten erin worden verwijderd.', 'Ticket verwijderd.'], ticketMessages: ['Bericht', 'Het bericht van @{n} in dit ticket wordt verwijderd.', 'Bericht verwijderd.'] };
function siaDelete(m) {
  const w = SIA_WHAT[m.coll] || ['Bericht', 'Het bericht van @{n} wordt voor iedereen verwijderd.', 'Bericht verwijderd.'];
  const quote = m.title ? m.title + (m.text ? ' — ' + m.text : '') : m.text;
  openDialog(h('h3', { text: w[0] + ' verwijderen?' }),
    h('p', { class: 'sub', text: w[1].replace('{n}', m.name || 'onbekend') + ' Dit kun je niet ongedaan maken.' }),
    quote ? h('p', { class: 'ins-quote', text: quote.length > 300 ? quote.slice(0, 300) + '…' : quote }) : null,
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow danger', type: 'button', text: 'Verwijderen', onclick: async () => {
        closeDialog();
        try {
          await pbCall('/api/inspect-delete', { sid: SIA.sid, mid: m.id, coll: m.coll || 'channelMessages' });
          toast(w[2]);
          if (SIA.d?.thread?.id === m.id) { await siaOpen(SIA.sid, SIA.cid); return; }   // de open post/het open ticket is weg: terug naar de lijst
          if (SIA.d) { SIA.d.messages = SIA.d.messages.filter(x => x.id !== m.id); if (SIA.d.items) SIA.d.items = SIA.d.items.filter(x => x.id !== m.id); }
          SIA.paint?.();
        }
        catch (e) { toast(e?.message || 'Verwijderen lukte niet.'); }
      } })));
}
function buildServersAdmin() {
  const box = h('div', { class: 'adm-cards sia' });
  const lsa = spaSrv() ? buildListingAdmin() : null;   // pb211: advertenties voor Servers zoeken keuren
  let qT = 0;
  const qIn = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op servernaam of maker…', value: SIA.q, 'aria-label': 'Zoek servers' });
  qIn.addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { SIA.q = qIn.value.trim(); siaLoad(); }, 350); });
  const card = (ic, title, sub, ...kids) => h('div', { class: 'adm-card' },
    h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: title }), sub ? h('small', { text: sub }) : null)), ...kids);
  const srvRow = (s) => {
    const state = s.live ? h('span', { class: 'sia-st live', text: 'Inspectie loopt · nog ' + siaLeft(s.live) })
      : s.nextAt ? h('span', { class: 'sia-st wait', text: 'Weer mogelijk ' + siaWhen(s.nextAt) }) : null;
    return h('div', { class: 'fla-row sia-row' },
      srvAvatar(s, 40),
      h('div', { class: 'fla-main' },
        h('b', { text: s.name || 'Server', title: s.name }),
        h('small', { text: `van @${s.ownerName} · ${s.members} ${s.members === 1 ? 'lid' : 'leden'}` + (s.member ? ' · jij bent lid' : '') + (s.official ? ' · officieel' : '') + (s.lastAt ? ' · laatst door jou: ' + siaWhen(s.lastAt) : '') }),
        state),
      h('div', { class: 'fla-acts' },
        h('button', { class: s.live ? 'glow sm' : 'ghost sm', type: 'button', disabled: SIA.busy || (!!s.nextAt && !s.live), text: s.live ? 'Verder kijken' : s.nextAt ? 'Deze week gedaan' : 'Inspecteren', onclick: () => siaStart(s) })));
  };
  const msgRow = (m) => {
    const when = m.createdAt ? siaWhen(m.createdAt) : '';
    const imgs = [m.image, ...(Array.isArray(m.image?.meer) ? m.image.meer : [])].map(f => (f?.url ? safeImg(f.url) : '')).filter(Boolean);
    return h('div', { class: 'sia-msg' },
      avatar(m.uid, m.name, 34, true),
      h('div', { class: 'sia-mb' },
        h('div', { class: 'sia-mh' }, h('b', { text: m.name || 'Onbekend' }), h('small', { text: when + (m.editedAt ? ' · bewerkt' : '') })),
        m.replyTo?.name ? h('small', { class: 'sia-reply', text: '↪ antwoord op @' + m.replyTo.name + (m.replyTo.text ? ': ' + String(m.replyTo.text).slice(0, 80) : '') }) : null,
        m.text ? h('p', { class: 'sia-txt', text: m.text }) : null,
        ...imgs.map(img => h('a', { href: img, target: '_blank', rel: 'noopener noreferrer' }, h('img', { class: 'sia-img', src: img, alt: 'Afbeelding', loading: 'lazy' }))),
        m.file?.name ? h('small', { class: 'sia-file' }, h('span', { html: FILE_ICON }), ' ' + m.file.name + (m.file.removed ? ' (verwijderd)' : '')) : null),
      h('button', { class: 'icon-btn sia-del', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': 'Bericht verwijderen', onclick: () => siaDelete(m) }));
  };
  const paintInspect = () => {
    const d = SIA.d, sv = d.server;
    const back = h('button', { class: 'ghost sm', type: 'button', onclick: () => { SIA.d = null; SIA.sid = ''; siaLoad(); }, html: I.back + 'Alle servers' });
    const chans = h('div', { class: 'sia-chans', role: 'list' }, ...d.channels.map(c => h('button', {
      class: 'sia-ch' + (c.cid === d.cid ? ' on' : '') + (sv.member && c.hidden ? ' hid' : ''), type: 'button', role: 'listitem', disabled: SIA.busy,
      title: sv.member && c.hidden ? 'Verborgen voor jou: dit kanaal zie je normaal niet' : c.name, onclick: () => siaOpen(SIA.sid, c.cid) },
      h('span', { class: 'sia-ci', html: chIcon(c) }), h('span', { class: 'sia-cn', text: c.name }),
      sv.member && c.hidden ? h('span', { class: 'sia-hid', html: VIC.eyeOff, title: 'Verborgen voor jou' }) : null)));
    const cur = d.channels.find(c => c.cid === d.cid);
    const fo = cur?.type === 'forum', tix = cur?.type === 'tickets';
    // pb179: ideeën- en ticketkanalen: eerst de lijst met posts/tickets, klik = openen met reacties/berichten
    const itemRow = (it) => h('div', { class: 'sia-item' },
      h('button', { class: 'sia-it-main', type: 'button', disabled: SIA.busy, onclick: () => siaOpen(SIA.sid, d.cid, false, fo ? { post: it.id } : { ticket: it.id }) },
        h('b', { text: it.title }),
        it.text ? h('small', { class: 'sia-it-txt', text: it.text }) : null,
        h('small', { text: `@${it.name || 'onbekend'} · ${it.createdAt ? siaWhen(it.createdAt) : ''} · ${it.count} ${fo ? (it.count === 1 ? 'reactie' : 'reacties') : (it.count === 1 ? 'bericht' : 'berichten')}` + (it.status ? ' · ' + it.status : '') })),
      h('button', { class: 'icon-btn sia-del', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': (fo ? 'Post' : 'Ticket') + ' verwijderen', onclick: () => siaDelete(it) }));
    let msgs;
    if (d.kind === 'posts' || d.kind === 'tickets') {
      msgs = h('div', { class: 'sia-msgs sia-items' }, ...(d.items?.length ? d.items.map(itemRow) : [h('p', { class: 'hint', text: fo ? 'Nog geen posts in dit kanaal.' : 'Nog geen tickets in dit kanaal.' })]));
    } else if (d.kind === 'voice') {
      // pb180: spraakkanaal: wie zit erin, en meeluisteren (max. 15 minuten, de anderen zien een balk en krijgen een melding)
      const lis = VOICE.listening(), here = !!lis && lis.sid === SIA.sid && lis.cid === d.cid;
      if (here) msgs = h('div', { class: 'sia-msgs sia-voice' }, VOICE.room({ id: SIA.sid, name: sv.name, members: [] }, { id: d.cid, name: cur?.name || 'spraak' }, { canJoin: false, canMod: false, canActOn: () => false }));
      else {
        const ppl = d.items || [];
        msgs = h('div', { class: 'sia-msgs sia-voice' },
          ppl.length ? h('div', { class: 'sia-vlist' }, ...ppl.map(p => h('div', { class: 'sia-vp' },
            p.mod ? h('span', { class: 'avatar vmod-av', style: '--s:34px', html: I.shield }) : avatar(p.uid, p.name, 34, true),
            h('b', { text: p.name + (p.me ? ' (jij)' : '') }),
            h('small', { text: [p.mod ? 'luistert mee' : '', p.muted ? 'gedempt' : '', p.deaf ? 'geluid uit' : '', p.sharing ? 'deelt scherm' : ''].filter(Boolean).join(' · ') }))))
            : h('p', { class: 'hint', text: 'Er zit nu niemand in dit spraakkanaal.' }),
          h('div', { class: 'sia-vacts' },
            h('button', { class: 'glow', type: 'button', disabled: SIA.busy || !ppl.some(p => !p.me && !p.mod), html: VIC.speaker + '<span>Meeluisteren</span>', onclick: () => siaListen(d, cur) }),
            h('button', { class: 'ghost sm', type: 'button', disabled: SIA.busy, text: 'Vernieuwen', onclick: () => siaOpen(SIA.sid, d.cid) })),
          h('small', { class: 'hint', text: lis ? 'Je luistert nu al mee in een ander kanaal; dat stopt dan.' : 'Hooguit 15 minuten, zonder microfoon. Je hoort het geluid en ziet gedeelde schermen. Iedereen in het kanaal ziet een balk “Er luistert nu een moderator mee” en krijgt een melding; jouw naam zien ze niet.' }));
      }
    } else if (d.kind === 'thread' && d.thread) {
      const t = d.thread;
      msgs = h('div', { class: 'sia-msgs' },
        h('button', { class: 'ghost sm sia-tback', type: 'button', html: I.back + (fo ? 'Alle posts' : 'Alle tickets'), onclick: () => siaOpen(SIA.sid, d.cid) }),
        h('div', { class: 'sia-thread' },
          h('div', { class: 'sia-mh' }, h('b', { text: t.title }), h('small', { text: `@${t.name || 'onbekend'} · ${t.createdAt ? siaWhen(t.createdAt) : ''}` + (t.status ? ' · ' + t.status : '') }),
            h('button', { class: 'icon-btn sia-del', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': (fo ? 'Post' : 'Ticket') + ' verwijderen', onclick: () => siaDelete(t) })),
          t.text ? h('p', { class: 'sia-txt', text: t.text }) : null,
          ...(t.images || []).map(u => safeImg(u)).filter(Boolean).map(u => h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, h('img', { class: 'sia-img', src: u, alt: 'Afbeelding', loading: 'lazy' })))),
        ...(d.messages.length ? d.messages.map(msgRow) : [h('p', { class: 'hint', text: fo ? 'Nog geen reacties.' : 'Nog geen berichten in dit ticket.' })]));
    } else {
      msgs = h('div', { class: 'sia-msgs' },
        d.more ? h('button', { class: 'ghost sm sia-more', type: 'button', disabled: SIA.busy, text: 'Oudere berichten laden', onclick: () => siaOpen(SIA.sid, d.cid, true) }) : null,
        ...(d.messages.length ? d.messages.map(msgRow) : [h('p', { class: 'hint', text: cur ? 'Geen berichten in dit kanaal.' : 'Deze server heeft nog geen kanalen.' })]));
    }
    box.replaceChildren(card(I.shield, 'Inspectie: ' + sv.name, `van @${sv.ownerName} · ${sv.members} ${sv.members === 1 ? 'lid' : 'leden'}` + (sv.member ? ' · jij bent lid: verborgen kanalen hebben een oogje' : ''),
      h('div', { class: 'sia-bar' }, back, h('span', { class: 'sia-st live', text: 'Nog ' + siaLeft(d.until) + ' om te kijken' })),
      h('div', { class: 'sia-view' }, chans,
        h('div', { class: 'sia-pane' },
          cur ? h('div', { class: 'sia-ph' }, h('span', { html: chIcon(cur) }), h('b', { text: cur.name }), sv.member && cur.hidden ? h('small', { class: 'sia-hidtag', text: 'verborgen voor jou' }) : null) : null,
          msgs))));
    if (!SIA.busy) { const el = box.querySelector('.sia-msgs'); if (el) el.scrollTop = SIA.older || (d.kind && d.kind !== 'msgs') ? 0 : el.scrollHeight; }   // na 'oudere berichten' bovenaan blijven
  };
  const paint = () => {
    if (!box.isConnected && box.childNodes.length) { clearInterval(SIA.tick); return; }
    box.classList.toggle('busy', SIA.busy);
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Werkt alleen met PocketBase.' }));
    if (SIA.d) return paintInspect();
    const list = SIA.list;
    const rows = !list ? [h('p', { class: 'hint', text: SIA.err || 'Laden…' })]
      : list.length ? list.map(srvRow) : [h('p', { class: 'hint', text: SIA.q ? 'Geen servers gevonden.' : 'Er zijn nog geen servers.' })];
    box.replaceChildren(lsa || '', card(SIA_ICON, 'Alle servers' + (list ? ' — ' + list.length : ''), 'Inspecteer een server om te controleren of de veiligheidsregels worden nageleefd.',
      qIn, h('div', { class: 'fla-list' }, ...rows)));
  };
  SIA.paint = () => { const f = document.activeElement === qIn; paint(); if (f) qIn.focus(); };
  clearInterval(SIA.tick);
  SIA.tick = setInterval(() => { if (!box.isConnected) { clearInterval(SIA.tick); return; } if (SIA.d && Date.now() > SIA.d.until) { toast('Je inspectie is afgelopen.'); SIA.d = null; SIA.sid = ''; siaLoad(); return; } if (!SIA.busy) { const t = box.querySelector('.sia-bar .sia-st'); if (t && SIA.d) t.textContent = 'Nog ' + siaLeft(SIA.d.until) + ' om te kijken'; } }, 30000);
  paint();
  if (SIA.d && SIA.sid) siaOpen(SIA.sid, SIA.cid); else siaLoad();
  return box;
}

function buildPlansAdmin() {
  const box = h('div', { class: 'adm-cards plna' });
  const card = (ic, title, sub, ...kids) => h('div', { class: 'adm-card' },
    h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: title }), sub ? h('small', { text: sub }) : null)), ...kids);
  const numIn = (v, min, max, label, w) => h('input', { class: 'inp plna-num', type: 'number', min, max, step: 1, value: String(v), 'aria-label': label, style: w ? 'width:' + w : null });
  const tog = (label, sub, on, fn) => { const cb = h('input', { type: 'checkbox' }); cb.checked = !!on; cb.disabled = PLNA.busy; cb.addEventListener('change', () => fn(cb.checked)); return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: label }), sub ? h('small', { text: sub }) : null), cb, h('i')); };
  const paint = () => {
    if (!box.isConnected && box.childNodes.length) return;
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Werkt alleen met PocketBase.' }));
    const d = PLNA.d;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: PLNA.err || 'Laden…' }));
    const st = d.settings, busy = PLNA.busy, now = Date.now();
    const tile = (n, t, s, tone) => h('div', { class: 'ov-tile ' + (tone || '') }, h('b', { text: nlNum(n) }), h('span', { text: t }), h('small', { text: s }));
    const saleLive = st.sale.pct > 0 && st.sale.until > now;

    // 1. overzicht
    const pill = h('span', { class: 'intro-pill ' + (st.on ? 'on' : 'off'), text: st.on ? 'Aan' : 'Uit' });
    const ov = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: I.star }), h('span', { class: 'item-text' }, h('b', { text: 'Plus en Prime met Sparks' }), h('small', { text: st.on ? 'Iedereen met Sparks kan Plus en Prime kopen.' : 'Kopen staat uit. Lopende abonnementen lopen gewoon door.' })), pill),
      h('div', { class: 'ov-tiles' }, tile(d.stats.plus, 'Plus gekocht', 'loopt nu', 'ok'), tile(d.stats.prime, 'Prime gekocht', 'loopt nu', 'ok'), tile(d.stats.trial, 'In proefperiode', 'nog niet betaald', ''),
        tile(d.stats.spent30, 'Sparks uitgegeven', 'laatste 30 dagen', '')),
      h('div', { class: 'intro-acts' }, h('button', { class: st.on ? 'ghost' : 'glow', type: 'button', disabled: busy, text: st.on ? 'Kopen uitzetten' : 'Kopen aanzetten',
        onclick: () => plnaCall({ action: 'settings', on: !st.on }, st.on ? 'Kopen staat uit.' : 'Kopen staat aan.') })));

    // 2. prijzen
    const base = { plus: numIn(st.plus, 1, 1000000, 'Maandprijs Plus'), prime: numIn(st.prime, 1, 1000000, 'Maandprijs Prime') };
    const disc = {}, off = {};
    const prev = h('div', { class: 'plna-prev' });
    const calc = () => {
      const nice = (n) => n >= 100 ? Math.round(n / 5) * 5 : Math.round(n);
      const M = { w1: 0.25, m1: 1, m3: 3, m6: 6, y1: 12 };
      prev.replaceChildren(h('div', { class: 'plna-prow head' }, h('span'), ...['plus', 'prime'].map(t => h('b', { text: TIERS[t].name }))),
        ...d.periods.map(p => h('div', { class: 'plna-prow' + (off[p].checked ? '' : ' off') }, h('span', { text: PLN_P[p] }),
          ...['plus', 'prime'].map(t => h('span', { text: off[p].checked ? '✦ ' + nlNum(Math.max(1, nice((+base[t].value || 0) * M[p] * (1 - (+disc[p].value || 0) / 100)))) : 'uit' })))));
    };
    const rows = d.periods.map(p => {
      disc[p] = numIn(st.disc[p], -100, 90, 'Korting ' + PLN_P[p], '80px'); off[p] = h('input', { type: 'checkbox' }); off[p].checked = !st.off[p];
      disc[p].addEventListener('input', calc); off[p].addEventListener('change', calc);
      return h('div', { class: 'plna-per' }, h('label', { class: 'up-check' }, off[p], h('b', { text: PLN_P[p] })), h('span', { class: 'plna-pct', title: 'Korting in procent (negatief = duurder)' }, disc[p], h('small', { text: '% korting' })));
    });
    base.plus.addEventListener('input', calc); base.prime.addEventListener('input', calc); calc();
    const savePrices = h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Prijzen opslaan', onclick: () => {
      const o = {}, ds = {}; for (const p of d.periods) { o[p] = !off[p].checked; ds[p] = Math.round(+disc[p].value); }
      plnaCall({ action: 'settings', plus: Math.round(+base.plus.value), prime: Math.round(+base.prime.value), disc: ds, off: o }, 'Prijzen opgeslagen.');
    } });
    const prices = card(I.diamond || I.star, 'Prijzen', 'Een maandprijs per abonnement, en per duur een korting. Een negatieve korting maakt het duurder (zo kost een week naar verhouding meer).',
      h('div', { class: 'plna-base' }, h('label', {}, h('small', { text: 'Plus per maand' }), base.plus), h('label', {}, h('small', { text: 'Prime per maand' }), base.prime)),
      h('div', { class: 'plna-pers' }, ...rows), prev, h('div', { class: 'intro-acts' }, savePrices));

    // 3. actie
    const pct = numIn(saleLive ? st.sale.pct : 20, 1, 90, 'Actie-korting', '90px');
    const until = h('input', { class: 'inp', type: 'datetime-local', value: plnaLocal(saleLive ? st.sale.until : now + 7 * 864e5), 'aria-label': 'Actie tot' });
    const sp = h('input', { type: 'checkbox' }); sp.checked = saleLive ? st.sale.plus : true;
    const sP = h('input', { type: 'checkbox' }); sP.checked = saleLive ? st.sale.prime : true;
    const sale = card(I.flag || I.star, 'Actie', saleLive ? `Nu ${st.sale.pct}% korting tot ${plnDate(st.sale.until)}.` : 'Er loopt nu geen actie. Een actie geeft tijdelijk korting bovenop de gewone prijzen.',
      h('div', { class: 'plna-base' }, h('label', {}, h('small', { text: 'Korting (%)' }), pct), h('label', {}, h('small', { text: 'Tot en met' }), until)),
      h('div', { class: 'plna-checks' }, h('label', { class: 'up-check' }, sp, h('b', { text: 'Plus' })), h('label', { class: 'up-check' }, sP, h('b', { text: 'Prime' }))),
      h('div', { class: 'intro-acts' },
        h('button', { class: 'glow', type: 'button', disabled: busy, text: saleLive ? 'Actie aanpassen' : 'Actie starten', onclick: () => plnaCall({ action: 'settings', sale: { pct: Math.round(+pct.value), until: plnaMs(until.value), plus: sp.checked, prime: sP.checked } }, 'Actie opgeslagen.') }),
        saleLive ? h('button', { class: 'ghost', type: 'button', disabled: busy, text: 'Actie stoppen', onclick: () => plnaCall({ action: 'settings', sale: { pct: 0 } }, 'Actie gestopt.') }) : null));

    // 4. proefperiode
    const tdays = numIn(st.trial.days, 1, 31, 'Dagen proefperiode', '80px');
    const tp = h('input', { type: 'checkbox' }); tp.checked = st.trial.plus;
    const tP = h('input', { type: 'checkbox' }); tP.checked = st.trial.prime;
    const trial = card(I.check, 'Proefperiode', 'Eén keer per account (minstens 7 dagen oud). Bij het kopen kiezen mensen "eerste week gratis" en betalen ze pas daarna.',
      tog('Proefperiode aan', '', st.trial.on, (v) => plnaCall({ action: 'settings', trial: { on: v } }, v ? 'Proefperiode aan.' : 'Proefperiode uit.')),
      h('div', { class: 'plna-base' }, h('label', {}, h('small', { text: 'Dagen' }), tdays)),
      h('div', { class: 'plna-checks' }, h('label', { class: 'up-check' }, tp, h('b', { text: 'Plus' })), h('label', { class: 'up-check' }, tP, h('b', { text: 'Prime' }))),
      h('div', { class: 'intro-acts' }, h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Opslaan', onclick: () => plnaCall({ action: 'settings', trial: { days: Math.round(+tdays.value), plus: tp.checked, prime: tP.checked } }, 'Proefperiode opgeslagen.') })));

    // 5. codes
    const cCode = h('input', { class: 'inp', maxlength: 24, placeholder: 'KERST25', autocomplete: 'off', 'aria-label': 'Code' });
    const cTier = h('select', { class: 'inp', 'aria-label': 'Abonnement' }, h('option', { value: 'plus', text: 'Plus' }), h('option', { value: 'prime', text: 'Prime' }));
    const cDays = numIn(7, 1, 366, 'Dagen', '80px'), cMax = numIn(100, 0, 100000, 'Hoe vaak (0 = onbeperkt)', '90px');
    const cUntil = h('input', { class: 'inp', type: 'datetime-local', value: plnaLocal(now + 14 * 864e5), 'aria-label': 'Geldig tot' });
    const cNote = h('input', { class: 'inp', maxlength: 120, placeholder: 'Waarvoor (alleen voor admins)', autocomplete: 'off', 'aria-label': 'Notitie' });
    const codeRow = (c) => {
      const dead = (c.until && c.until <= now) || (c.maxUses && c.uses >= c.maxUses);
      return h('div', { class: 'plna-item' + (c.active && !dead ? '' : ' off') },
        h('code', { text: c.code }),
        h('span', { class: 'item-text' }, h('b', { text: `${c.days} dagen ${TIERS[c.tier].name}` }),
          h('small', { text: `${c.uses}${c.maxUses ? ' / ' + c.maxUses : ''} keer gebruikt` + (c.until ? ' · tot ' + plnDate(c.until) : '') + (dead ? ' · voorbij' : '') + (c.note ? ' · ' + c.note : '') })),
        h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Kopiëren', onclick: () => navigator.clipboard?.writeText(c.code).then(() => toast('Code gekopieerd.')) }),
        h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: c.active ? 'Uitzetten' : 'Aanzetten', onclick: () => plnaCall({ action: 'code-active', id: c.id, active: !c.active }) }),
        c.uses ? null : h('button', { class: 'icon-btn', type: 'button', html: I.trash, title: 'Weghalen', 'aria-label': 'Code weghalen', disabled: busy, onclick: async () => { if (await zeker('Code ' + c.code + ' weghalen?', 'Weghalen')) plnaCall({ action: 'code-delete', id: c.id }, 'Code weggehaald.'); } }));
    };
    const codes = card(I.key || ADM_IC.key, 'Codes', 'Maak een code die mensen kunnen inwisselen bij Sparks → Plus & Prime. Iedereen kan een code één keer gebruiken.',
      h('div', { class: 'plna-form' },
        h('label', {}, h('small', { text: 'Code' }), cCode), h('label', {}, h('small', { text: 'Abonnement' }), cTier), h('label', {}, h('small', { text: 'Dagen' }), cDays),
        h('label', {}, h('small', { text: 'Hoe vaak (0 = onbeperkt)' }), cMax), h('label', {}, h('small', { text: 'Geldig tot' }), cUntil), h('label', { class: 'wide' }, h('small', { text: 'Notitie' }), cNote)),
      h('div', { class: 'intro-acts' }, h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Code maken', onclick: async () => {
        if (await plnaCall({ action: 'code-save', code: cCode.value.trim(), tier: cTier.value, days: Math.round(+cDays.value), maxUses: Math.round(+cMax.value), until: plnaMs(cUntil.value), note: cNote.value.trim() }, 'Code gemaakt.')) cCode.value = '';
      } })),
      ...(d.codes.length ? [h('div', { class: 'plna-list' }, ...d.codes.map(codeRow))] : [h('p', { class: 'hint', text: 'Nog geen codes.' })]));

    // 6. lotingen
    const gTitle = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Kerstloting', autocomplete: 'off', 'aria-label': 'Naam' });
    const gText = h('input', { class: 'inp', maxlength: 300, placeholder: 'Korte uitleg voor iedereen (mag leeg)', autocomplete: 'off', 'aria-label': 'Uitleg' });
    const gTier = h('select', { class: 'inp', 'aria-label': 'Abonnement' }, h('option', { value: 'plus', text: 'Plus' }), h('option', { value: 'prime', text: 'Prime' }));
    const gDays = numIn(30, 1, 366, 'Dagen', '80px'), gWin = numIn(3, 1, 1000, 'Winnaars', '80px');
    const gEnd = h('input', { class: 'inp', type: 'datetime-local', value: plnaLocal(now + 7 * 864e5), 'aria-label': 'Trekking' });
    const gaRow = (g) => h('div', { class: 'plna-item' + (g.status === 'open' ? '' : ' off') },
      h('img', { class: 'plna-gic', src: TIERS[g.tier].icon, alt: '' }),
      h('span', { class: 'item-text' }, h('b', { text: g.title }),
        h('small', { text: `${g.winners} × ${g.days} dagen ${TIERS[g.tier].name} · ${g.entries} ${g.entries === 1 ? 'deelnemer' : 'deelnemers'} · ` + (g.status === 'open' ? 'trekking ' + plnDate(g.endsAt) : g.status === 'drawn' ? 'getrokken' : 'gestopt') }),
        g.won?.length ? h('small', { class: 'plna-won', text: 'Winnaars: ' + g.won.map(w => w.name).join(', ') }) : null),
      g.status === 'open' ? h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Nu trekken', onclick: async () => { if (await zeker('Nu de winnaars trekken? Dit kan niet terug.')) plnaCall({ action: 'ga-draw', id: g.id }, 'Getrokken.'); } }) : null,
      g.status === 'open' ? h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Stoppen', onclick: async () => { if (await zeker('Deze loting stoppen? Deelnemers krijgen een melding.', 'Stoppen')) plnaCall({ action: 'ga-cancel', id: g.id }, 'Loting gestopt.'); } }) : null);
    const gas = card(I.bell, 'Lotingen', 'Iedereen kan meedoen met één knop. Op de einddatum kiest de server willekeurig de winnaars; zij krijgen een melding.',
      h('div', { class: 'plna-form' },
        h('label', { class: 'wide' }, h('small', { text: 'Naam' }), gTitle), h('label', { class: 'wide' }, h('small', { text: 'Uitleg' }), gText),
        h('label', {}, h('small', { text: 'Abonnement' }), gTier), h('label', {}, h('small', { text: 'Dagen' }), gDays), h('label', {}, h('small', { text: 'Winnaars' }), gWin), h('label', {}, h('small', { text: 'Trekking' }), gEnd)),
      h('div', { class: 'intro-acts' }, h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Loting starten', onclick: async () => {
        if (await plnaCall({ action: 'ga-save', title: gTitle.value.trim(), text: gText.value.trim(), tier: gTier.value, days: Math.round(+gDays.value), winners: Math.round(+gWin.value), endsAt: plnaMs(gEnd.value) }, 'Loting gestart.')) { gTitle.value = ''; gText.value = ''; }
      } })),
      ...(d.giveaways.length ? [h('div', { class: 'plna-list' }, ...d.giveaways.map(gaRow))] : [h('p', { class: 'hint', text: 'Nog geen lotingen.' })]));

    box.replaceChildren(ov, prices, sale, trial, codes, gas);
  };
  PLNA.paint = () => { if (box.isConnected) paint(); };
  paint();
  if (spaPb()) plnaCall({ action: 'get' });
  return box;
}

/* Admin -> Sparks > Shop: items maken, bewerken, aan/uit zetten en verwijderen (POST /api/shop-admin, alleen moderators).
   Een item verwijderen kan alleen zolang niemand het heeft; anders zet je het uit (wie het kocht houdt het). */
const SHPA = { data: null, err: '', busy: false, loading: false, edit: null, paint: null, paints: [], all: { f: 'all', cat: '', q: '' } };
// pb185: de tabbladen Shop en Alle items gebruiken dezelfde gegevens; elk meldt zijn tekenfunctie aan
const shpaReg = (paint) => { SHPA.paints.push(paint); SHPA.paint = () => SHPA.paints.forEach(f => f()); };
async function shpaLoad() {
  if (!spaPb() || SHPA.loading || SHPA.busy) return;
  SHPA.loading = true;
  try { const r = await pbCall('/api/shop-admin', { action: 'list' }); if (!Array.isArray(r?.items)) throw new Error('De server kent de shop nog niet: zet eerst de server-update van Sparks stap 9 (pb105) op PocketBase.'); SHPA.data = catsFrom(r); SHPA.err = ''; }
  catch (e) { if (!SHPA.data) SHPA.err = e?.status === 404 ? 'De server kent de shop nog niet: zet eerst de server-update van Sparks stap 9 (pb105) op PocketBase.' : (e?.message || 'Laden mislukt.'); }
  SHPA.loading = false;
  SHPA.paint?.();
}
async function shpaSave(body, msg, after) {
  if (SHPA.busy) return false;
  SHPA.busy = true;
  try { const r = await pbCall('/api/shop-admin', body); if (!Array.isArray(r?.items)) throw new Error('Onverwacht antwoord van de server.'); SHPA.data = catsFrom(r); SHPA.busy = false; after?.(); SHPA.paint?.(); if (msg) toast(msg); SHOP.data = null; return true; }   // de shop zelf laadt opnieuw als je hem opent
  catch (e) { SHPA.busy = false; toast(e?.message || 'Opslaan mislukt.'); return false; }
}
function shpaForm(it) {
  const name = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Gouden rand', autocomplete: 'off', 'aria-label': 'Naam' }); name.value = it?.name || '';
  const cat = h('select', { class: 'inp', 'aria-label': 'Categorie' }, ...SHOP_CATS.map(c => h('option', { value: c.id, text: c.t }))); cat.value = it?.category || SHOP_CATS[0].id;
  const tp = tierPicker(SHPA.data?.tiers, it?.tier, it?.rarity || 'common', () => paintPrev()), rar = tp.rs;   // pb176: eerst het abonnement, dan een zeldzaamheid die daarbij past
  const price = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Prijs in Sparks' }); price.value = it ? String(it.price) : '';
  const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 2, placeholder: 'Omschrijving (mag leeg)', 'aria-label': 'Omschrijving' }); desc.value = it?.description || '';
  const data = h('textarea', { class: 'inp mono shpa-data', rows: 4, spellcheck: 'false', placeholder: '{ }', 'aria-label': 'Effect-data (JSON)' });
  data.value = it && it.data && Object.keys(it.data).length ? JSON.stringify(it.data, null, 2) : '';
  const on = h('input', { type: 'checkbox' }); on.checked = it ? !!it.active : false;
  // afbeelding/preview: uploaden zoals een foto in de chat (Cloudinary); het adres gaat naar de server
  let image = it?.image || '';
  const prev = h('div', { class: 'shpa-prev' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const up = h('button', { class: 'ghost sm', type: 'button', text: 'Afbeelding kiezen', onclick: () => file.click() });
  const rm = h('button', { class: 'ghost sm', type: 'button', text: 'Weghalen', onclick: () => { image = ''; paintPrev(); } });
  // stap 10+: per categorie uitleg over de effect-data, een sjabloon, en een live voorbeeld van het effect
  const help = h('small', { class: 'hint shpa-help' });
  const tpl = h('button', { class: 'ghost sm', type: 'button', text: 'Sjabloon invullen', onclick: async () => {
    const t = FX_TEMPLATES[cat.value]; if (!t) return;
    if (data.value.trim() && !await zeker('De effect-data vervangen door het sjabloon?')) return;
    data.value = JSON.stringify(t, null, 2); paintPrev();
  } });
  const dataNow = () => { try { const v = JSON.parse(data.value || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return null; } };
  const paintPrev = () => {
    prev.className = 'shpa-prev rar-' + rar.value;
    const d = dataNow();
    prev.replaceChildren(shopArt({ image, category: cat.value, data: d || {} }));
    rm.hidden = !image; up.textContent = image ? 'Andere afbeelding' : 'Afbeelding kiezen';
    const fx = !!FX_PREVIEW[cat.value];
    up.hidden = fx; rm.hidden = fx || !image;   // met een effect is het voorbeeld het effect zelf
    tpl.hidden = !FX_TEMPLATES[cat.value];
    help.textContent = (FX_HELP[cat.value] ? 'Effect-data: ' + FX_HELP[cat.value] : 'Voor deze categorie doet de effect-data nog niets; dat komt in een volgende stap.') + (d === null ? ' (Nu geen geldige JSON.)' : '');
  };
  cat.onchange = paintPrev; data.addEventListener('input', paintPrev);
  file.onchange = async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type || '')) { toast('Kies een afbeelding (jpg, png, webp of gif).'); return; }
    up.disabled = true; up.textContent = 'Uploaden…';
    try { const p = await prepareImage(f); image = await uploadMedia(p.blob, p.type); }
    catch (e) { toast(e?.message || 'Uploaden mislukt.'); }
    up.disabled = false; paintPrev();
  };
  paintPrev();
  const go = h('button', { class: 'glow sm', type: 'button', text: it ? 'Opslaan' : 'Item aanmaken' });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { SHPA.edit = null; SHPA.paint?.(); } });
  go.onclick = async () => {
    const n = name.value.trim(), pr = Number(price.value);
    if (!n) { toast('Geef het item een naam.'); return; }
    if (price.value === '' || !Number.isInteger(pr) || pr < 0) { toast('De prijs is een geheel getal vanaf 0.'); return; }
    let eff = {};
    if (data.value.trim()) {
      try { eff = JSON.parse(data.value); } catch { toast('Effect-data is geen geldige JSON.'); return; }
      if (!eff || typeof eff !== 'object' || Array.isArray(eff)) { toast('Effect-data moet een JSON-object zijn, bijv. { "kleur": "#ff00aa" }.'); return; }
    }
    go.disabled = cancel.disabled = true;
    const ok = await shpaSave({ action: 'save', id: it?.id, name: n, category: cat.value, price: pr, rarity: rar.value, tier: tp.tier(), image, description: desc.value.trim(), data: eff, active: on.checked },
      it ? 'Item opgeslagen.' : 'Item aangemaakt.', () => { SHPA.edit = null; });
    if (!ok) go.disabled = cancel.disabled = false;
  };
  return h('div', { class: 'panel spa-form shpa-form' },
    h('div', { class: 'shpa-top' }, h('div', { class: 'shpa-img' }, prev, h('div', { class: 'spa-acts' }, up, rm), file),
      h('div', { class: 'shpa-main' }, spaField('Naam', name), h('div', { class: 'spa-row' }, spaField('Categorie', cat), spaField('Abonnement', tp.ts), spaField('Zeldzaamheid', rar), spaField('Prijs (Sparks)', price)))),
    spaField('Omschrijving', desc),
    spaField('Effect-data (JSON; mag leeg)', data), h('div', { class: 'shpa-fx' }, help, tpl),
    h('label', { class: 'up-check rs-opt' }, on, h('span', { class: 'item-text' }, h('b', { text: 'In de shop' }), h('small', { text: 'Uit: het item bestaat wel, maar staat niet in de shop. Wie het al heeft, houdt het.' }))),
    h('div', { class: 'intro-acts' }, go, cancel));
}
// pb201: aan, uit, of aan maar pas later in de shop (shopFrom, bijv. na een season)
const shpaLater = (it) => it.active && it.shopFrom > Date.now();
const shpaChip = (it) => shpaLater(it) ? h('span', { class: 'lg-chip warn', title: 'Staat aan, maar komt pas op ' + new Date(it.shopFrom).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' in de shop', text: 'Vanaf ' + new Date(it.shopFrom).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) })
  : h('span', { class: 'lg-chip' + (it.active ? ' ok' : ''), text: it.active ? 'In de shop' : 'Uit' });
function shpaCard(it, all) {
  if (SHPA.edit === it.id) return shpaForm(it);
  // pb185: verwijderen en Preview alleen bij Alle items; pb186: alles in het menu met de drie puntjes
  const menu = cardMenu(it.name, [
    all ? { icon: I.eye, label: 'Preview', run: () => shpaPreview(it) } : null,
    { icon: it.active ? I.x : I.check, label: it.active ? 'Uit de shop halen' : 'In de shop zetten', run: () => shpaSave({ action: 'active', id: it.id, active: !it.active }, it.active ? 'Item staat niet meer in de shop.' : 'Item staat in de shop.') },
    shpaLater(it) ? { icon: I.check, label: 'Meteen in de shop zetten', run: () => shpaSave({ action: 'save', id: it.id, name: it.name, category: it.category, price: it.price, rarity: it.rarity, image: it.image || '', description: it.description || '', data: it.data || {}, active: true, shopFrom: 0 }, 'Item staat nu in de shop.') } : null,
    { icon: I.pencil, label: 'Bewerken', run: () => { SHPA.edit = it.id; SHPA.paint?.(); } },
    { icon: I.diamond, label: it.sale ? 'Korting aanpassen' : 'Korting geven', run: () => { SHPA.sale = SHPA.sale === it.id ? null : it.id; SHPA.paint?.(); } },
    all ? { icon: I.trash, label: 'Verwijderen', danger: true, run: () => shpaDelete(it) } : null]);
  return h('div', { class: 'panel shop-card spa-card rar-' + it.rarity + (it.active ? '' : ' off') },
    shopArt(it),
    h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, rarTag(it.rarity), tierTag(it.tier)), h('span', { class: 'card-top-r' }, shpaChip(it), menu)),
    h('b', { class: 'qst-t', text: it.name }),
    it.creator ? h('small', { class: 'shop-by', text: 'Ontwerp van ' + [it.creatorName || 'een gebruiker', ...(it.withNames || [])].join(' & ') + ' · maker verdiende ' + spaSparks(it.earned || 0) }) : null,
    it.sale ? h('small', { class: 'shop-by', text: '−' + it.sale.pct + '% tot ' + new Date(it.sale.until).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : null,
    h('div', { class: 'qst-foot' }, h('small', { text: it.owners === 1 ? '1 eigenaar' : nlNum(it.owners) + ' eigenaren' }), h('span', { class: 'qst-rw', text: shopPrice(it.price) })),
    SHPA.sale === it.id ? shpaSaleForm(it) : null,
    all ? h('div', { class: 'cl-act' }, h('button', { class: 'ghost sm', type: 'button', text: 'Preview', onclick: () => shpaPreview(it) })) : null);
}
/* pb185: Alle items: even naar een item kijken (groot voorbeeld + Preview in de echte app) en verwijderen.
   Heeft iemand het item al, dan vraagt het venster of je het zeker weet en of de kopers hun Sparks terugkrijgen. */
function shpaPreview(it, back) {   // back: terug naar het venster waar je vandaan kwam (pb210: season-inhoud)
  openDialog(
    h('div', { class: 'shop-pv rar-' + it.rarity },
      shopArt(it, true),
      h('div', { class: 'shop-pv-top' }, rarTag(it.rarity), tierTag(it.tier), h('span', { class: 'shop-cat', text: shopCat(it.category).t }), shpaChip(it)),
      h('h3', { text: it.name }),
      it.description ? h('p', { class: 'sub', text: it.description }) : null,
      h('p', { class: 'shop-pv-price' }, h('b', { text: shopPrice(it.price) }), h('small', { text: ' · ' + (it.owners === 1 ? '1 eigenaar' : nlNum(it.owners || 0) + ' eigenaren') })),
      h('p', { class: 'hint', text: FX_WHAT[it.category] || '' })),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: back || closeDialog, text: back ? 'Terug' : 'Sluiten' }),
      FX_PREVIEW[it.category] ? h('button', { class: 'glow shop-try', type: 'button', text: 'Preview in de app', title: 'Bekijk hoe het er echt uitziet in Infinitum (alleen voor jou)',
        onclick: () => fxTry(it.category, it.data, it.name, () => shpaPreview(it, back)) }) : null));
}
function shpaDelete(it) {
  const n = it.owners || 0;
  const yes = h('input', { type: 'radio', name: 'shpa-refund', checked: true }), no = h('input', { type: 'radio', name: 'shpa-refund' });
  const go = h('button', { class: 'glow danger', type: 'button', text: n ? 'Toch verwijderen' : 'Verwijderen', onclick: async () => {
    go.disabled = true;
    const refund = n > 0 && yes.checked;
    const ok = await shpaSave({ action: 'delete', id: it.id, force: n > 0, refund }, n ? (refund ? 'Item verwijderd. De kopers kregen hun Sparks terug.' : 'Item verwijderd, zonder terugbetalen.') : 'Item verwijderd.');
    if (ok) closeDialog(); else go.disabled = false;
  } });
  openDialog(h('h3', { text: n ? 'Weet je zeker dat je dit wilt verwijderen?' : 'Item verwijderen?' }),
    h('div', { class: 'shpa-del-it' }, shopArt(it), h('b', { text: it.name })),
    h('p', { class: 'cl-d', text: n
      ? (n === 1 ? 'Iemand heeft' : nlNum(n) + ' mensen hebben') + ' dit item gekocht. Het verdwijnt ook uit hun inventory (en van hun profiel als ze het uitgerust hebben). Ze krijgen een melding.'
      : '“' + it.name + '” gaat definitief weg. Nog niemand heeft het gekocht.' }),
    n ? h('div', { class: 'shpa-del-opts', role: 'radiogroup', 'aria-label': 'Sparks terug?' },
      h('label', { class: 'up-check rs-opt' }, yes, h('span', { class: 'item-text' }, h('b', { text: 'Ja, ze krijgen hun Sparks terug' }), h('small', { text: 'Iedereen krijgt terug wat die er zelf voor betaalde.' }))),
      h('label', { class: 'up-check rs-opt' }, no, h('span', { class: 'item-text' }, h('b', { text: 'Nee, ze krijgen niets terug' }), h('small', { text: 'Het item is gewoon weg.' })))) : null,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}
function buildSparksAllItemsAdmin() {
  const box = h('div', { class: 'spa' });
  const F = SHPA.all;
  const search = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op naam', autocomplete: 'off', 'aria-label': 'Zoek een item' });
  search.addEventListener('input', () => { F.q = search.value.trim().toLowerCase(); paint(); });
  const ctl = h('div', { class: 'shpa-all-h' }), head = h('div', { class: 'shpa-all-h' }, ctl, search);   // (het zoekveld blijft staan, zodat je de focus houdt)
  const grid = h('div');
  const paint = () => {
    const d = SHPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SHPA.err));
    const items = d.items, off = items.filter(x => !x.active).length;
    const chip = (id, lbl, n) => h('button', { class: 'mod-seg-b' + (F.f === id ? ' on' : ''), type: 'button', text: lbl + ' (' + n + ')', onclick: () => { F.f = id; paint(); } });
    const cat = h('select', { class: 'inp', 'aria-label': 'Categorie' }, h('option', { value: '', text: 'Alle categorieën' }), ...SHOP_CATS.map(c => h('option', { value: c.id, text: c.t }))); cat.value = F.cat;
    cat.onchange = () => { F.cat = cat.value; paint(); };
    ctl.replaceChildren(h('div', { class: 'mod-seg' }, chip('all', 'Alles', items.length), chip('on', 'In de shop', items.length - off), chip('off', 'Uit', off)), cat);
    const list = items.filter(x => (F.f === 'all' || (F.f === 'on') === !!x.active) && (!F.cat || x.category === F.cat) && (!F.q || x.name.toLowerCase().includes(F.q)));
    grid.replaceChildren(...(list.length ? SHOP_CATS.map(c => { const l = list.filter(x => x.category === c.id); return l.length ? h('div', { class: 'shpa-cat' }, h('h4', { class: 'spa-dec-h', text: c.t + ' — ' + l.length }), h('div', { class: 'shop-grid' }, ...l.map(x => shpaCard(x, true)))) : null; }).filter(Boolean)
      : [h('p', { class: 'hint', text: 'Geen items gevonden.' })]));
    if (!box.contains(head)) box.replaceChildren(h('p', { class: 'hint', text: 'Alle items, ook die uit staan. Bekijk een item met Preview, of verwijder het. Heeft iemand het al gekocht, dan kies je of die de Sparks terugkrijgt.' }), head, grid);
  };
  shpaReg(paint);
  paint(); shpaLoad();
  return box;
}
// editor: korting voor iedereen op één item, een aantal dagen (of uren) lang; 0% haalt de korting eraf
function shpaSaleForm(it) {
  const pct = h('input', { class: 'inp', type: 'number', min: 5, max: 90, step: 1, inputmode: 'numeric', 'aria-label': 'Korting in procent' }); pct.value = String(it.sale?.pct || 25);
  const days = h('input', { class: 'inp', type: 'number', min: 1, max: 2160, step: 1, inputmode: 'numeric', 'aria-label': 'Hoe lang, in uren' }); days.value = '72';
  const go = h('button', { class: 'glow sm', type: 'button', text: 'Korting zetten', onclick: () => {
    const p = Number(pct.value), hrs = Number(days.value);
    if (!Number.isInteger(p) || p < 5 || p > 90) { toast('Korting: 5 tot 90 procent.'); return; }
    if (!Number.isInteger(hrs) || hrs < 1 || hrs > 2160) { toast('Duur: 1 tot 2160 uur (90 dagen).'); return; }
    shpaSave({ action: 'sale', id: it.id, pct: p, until: Date.now() + hrs * 36e5 }, 'Korting staat aan: −' + p + '% voor ' + hrs + ' uur.', () => { SHPA.sale = null; });
  } });
  return h('div', { class: 'cr-sale' }, spaField('Korting (%)', pct), spaField('Hoe lang (uren)', days),
    h('div', { class: 'cl-act' }, go, it.sale ? h('button', { class: 'ghost sm', type: 'button', text: 'Korting eraf', onclick: () => shpaSave({ action: 'sale', id: it.id, pct: 0 }, 'Korting weggehaald.', () => { SHPA.sale = null; }) }) : null));
}
function buildSparksShopAdmin() {
  const box = h('div', { class: 'spa' });
  SHPA.edit = null; SHPA.srh = null;
  const paint = () => {
    const d = SHPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SHPA.err));
    box.replaceChildren(...[
      h('p', { class: 'hint', text: 'De items die nu in de shop staan. Alles is cosmetisch. Een nieuw item staat standaard uit: zet het aan bij Alle items als het klaar is. Uitgezette items, Preview en verwijderen vind je bij Alle items. De zeldzaamheid loopt van Common (laag) via Uncommon, Rare, Epic, Mythic en Legendary tot Sparkling (hoogst).' }),
      d.items.some(x => !x.active) ? h('p', { class: 'hint' }, (n => n === 1 ? '1 item staat uit. ' : n + ' items staan uit. ')(d.items.filter(x => !x.active).length),
        h('button', { class: 'linkish', type: 'button', text: 'Naar Alle items', onclick: () => document.querySelector('.spa-tab[data-part="alleitems"]')?.click() })) : null,
      SHPA.srh || (SHPA.srh = srhAdmin()),   // pb136: prijs van een streak-hersteller
      SHPA.edit === 'new' ? shpaForm(null) : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuw item', onclick: () => { SHPA.edit = 'new'; paint(); } }),
        d.items.some(x => x.data?._test === true) ? h('button', { class: 'ghost sm danger', type: 'button', text: 'Testitems weghalen', onclick: () => {
          const n = d.items.filter(x => x.data?._test === true).length;
          spaConfirm('Testitems weghalen?', `${n === 1 ? 'Het testitem' : 'Alle ' + n + ' testitems'} (met "_test": true in de effect-data) gaan weg. Wie er een kocht, krijgt de Sparks terug.`, 'Weghalen', () => shpaSave({ action: 'remove-tests' }, 'Testitems weggehaald.'));
        } }) : null),
      !d.items.length ? h('p', { class: 'hint', text: 'Er zijn nog geen items.' }) : null,
      ...SHOP_CATS.map(c => { const list = d.items.filter(x => x.category === c.id && (x.active || SHPA.edit === x.id)); return list.length ? h('div', { class: 'shpa-cat' }, h('h4', { class: 'spa-dec-h', text: c.t + ' — ' + list.length }), h('div', { class: 'shop-grid' }, ...list.map(x => shpaCard(x, false)))) : null; })].filter(Boolean));
  };
  shpaReg(paint);
  paint(); shpaLoad();
  return box;
}
const FX_HELP = _ta({
  profile_theme: 'achtergrond en achtergrond2 (verloop; laat achtergrond2 weg voor één kleur), hoek (0–360), accent, tekst, patroon (geen, stippen, strepen, ruit, sterren, golven, of bewegend: noorderlicht, sneeuw of twinkel), patroonkleur (tweede kleur van noorderlicht en twinkel, of de kleur van de sneeuw; mag weg), banner en banner2 (alleen als iemand geen eigen banner heeft). Kleuren als #rrggbb. Is de tekst niet goed leesbaar, dan kiest de app zelf wit of donker.',
  site_theme: 'modus (donker of licht), achtergrond en achtergrond2 (verloop achter de app; laat achtergrond2 weg voor één kleur), hoek (0–360), paneel (kleur van zijbalk, menu’s en vensters; mag weg), tekst, accent (knoppen, je eigen berichten) en accent2 (meldingen, het verloop). Kleuren als #rrggbb. De app houdt tekst en accenten altijd leesbaar: te weinig contrast wordt vanzelf bijgesteld.',
  profile_border: 'kleur en kleur2 (verloop; laat kleur2 weg voor één kleur), of kleuren: een lijst van 2 tot 6 kleuren rondom (bijv. ["#ff0000", "#00ff00", "#0000ff"]); dikte (1–6, bij een avatar van 40 px; kleine avatars krijgen naar verhouding een dunnere rand), gloed (0–12), animatie (geen, puls, draai, vuurwerk: vonken in de kleuren die rond de avatar uit elkaar spatten, of kaars: een warme gloed die flakkert) en snelheid (2–20 seconden per rondje of per knal). Kleuren als #rrggbb. Animatie en gloed zie je alleen bij grotere avatars, niet in de prestatiemodus en niet bij "minder beweging".',
  chat_bubble: 'kleur en kleur2 (verloop; laat kleur2 weg voor één kleur) en hoek (0–360). Kleuren als #rrggbb. De tekstkleur kiest de app zelf (wit of donker), zodat het altijd leesbaar is. Iedereen ziet jouw wolkjes in deze kleur.',
  music_skin: 'achtergrond en achtergrond2 (verloop; laat achtergrond2 weg voor één kleur), hoek (0–360), tekst, accent (voortgangsbalk, hoesje zonder plaatje, equalizer), rand en equalizer (true of false: bewegende balkjes terwijl er iets speelt). Kleuren als #rrggbb. Titel en artiest blijven altijd leesbaar: is de tekst te zwak, dan kiest de app zelf wit of donker. De equalizer staat stil bij pauze, in de prestatiemodus en bij "minder beweging".',
  game_skin: 'achtergrond en achtergrond2 (verloop; laat achtergrond2 weg voor één kleur), hoek (0–360), tekst, accent (controller en de kleur van het effect), rand en effect (geen, scanlijnen, puls, glans of pixels). Kleuren als #rrggbb. De naam van de game blijft altijd leesbaar: is de tekst te zwak, dan kiest de app zelf wit of donker. Het effect staat stil in de prestatiemodus en bij "minder beweging".',
  sidebar_anim: 'type (gloed, glinster, verloop, golf, sneeuw of noorderlicht), kleur, kleur2 (tweede kleur voor verloop en golf, de glans van glinster, of de tint onder de sneeuw (kleur = de vlokjes); mag weg) en snelheid (1–10 seconden). Kleuren als #rrggbb. Het kleurt de achtergrond van jouw chat in de chatlijst van anderen, en je eigen kaart linksboven. De kleur ligt er doorzichtig over, zodat naam en laatste bericht leesbaar blijven. Bewegen doet het alleen even als de chat verschijnt en terwijl iemand er met de muis op staat; bij "minder beweging" en in de prestatiemodus blijft het stil.',
  sparks_badge: 'kleur en kleur2 (verloop; laat kleur2 weg voor één kleur) en glans (true of false: een glans die over de badge schuift als je er met de muis op staat). Kleuren als #rrggbb. Saldo en plek komen van de server; in de top 20 staat je plek erbij, daarbuiten alleen je saldo.'
}, 'profile_theme', 'site_theme', 'chat_bubble', 'music_skin', 'game_skin', 'sidebar_anim', 'sparks_badge');

/* ---------- Admin -> Sparks > Editor: ontwerpen beoordelen en de instellingen ---------- */
async function rvLoad() {
  if (!spaPb() || RV.loading) return;
  RV.loading = true;
  try { const r = await pbCall('/api/shop-review', { action: 'list' }); if (!Array.isArray(r?.pending)) throw new Error(_t('Onverwacht antwoord van de server.')); RV.data = catsFrom(r); RV.err = ''; }
  catch (e) { RV.err = e?.status === 404 ? _t('De editor staat nog niet op de server: zet eerst de server-update op PocketBase.') : (e?.message || _t('Laden mislukt.')); }
  RV.loading = false; RV.paint?.();
}
async function rvSave(body, msg) {
  if (RV.busy) return false;
  RV.busy = true; RV.paint?.();
  let ok = false;
  try { const r = await pbCall('/api/shop-review', body); if (!Array.isArray(r?.pending)) throw new Error(_t('Onverwacht antwoord van de server.')); RV.data = catsFrom(r); ok = true; if (msg) toast(msg); SHOP.data = null; CR.data = null; }
  catch (e) { toast(e?.message || _t('Dat lukte niet.')); }
  RV.busy = false; RV.paint?.();
  return ok;
}
/* pb152b: Admin -> Sparks > Editor: de AI-ontwerper (aan/uit, prijzen per abonnement, gratis beurten voor Prime, maximum per dag) */
function crAiAdmin() {
  const box = h('div', { class: 'panel spa-form cr-set cr-ai-set' });
  let cfg = null, busy = false, err = '';
  const num = (v, label) => { const i = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': label }); i.value = String(v); return i; };
  const paint = () => {
    if (!cfg) return box.replaceChildren(h('small', { class: 'hint', text: err || 'AI-instellingen laden…' }));
    const on = h('input', { type: 'checkbox', 'aria-label': 'AI-ontwerper aan' }); on.checked = cfg.on;
    const f = { costFree: num(cfg.costFree, 'Prijs gratis account'), costPlus: num(cfg.costPlus, 'Prijs Plus'), primeFree: num(cfg.primeFree, 'Gratis per 24 uur voor Prime'),
      costPrime: num(cfg.costPrime, 'Prijs Prime daarna'), dailyMax: num(cfg.dailyMax, 'Maximum per 24 uur'),
      ...(cfg.lvl2x !== undefined ? { lvl2x: num(cfg.lvl2x, 'Slim: keer de prijs'), lvl3x: num(cfg.lvl3x, 'Slimst: keer de prijs') } : {}) };
    const save = h('button', { class: 'glow sm', type: 'button', text: 'AI-instellingen opslaan', disabled: busy, onclick: async () => {
      const body = { action: 'settings', on: on.checked, ...Object.fromEntries(Object.entries(f).map(([k, i]) => [k, Number(i.value)])) };
      if (Object.values(body).some(v => typeof v === 'number' && (!Number.isInteger(v) || v < 0))) { toast('Vul overal een heel getal in (0 of meer).'); return; }
      busy = true; paint();
      try { const r = await pbCall('/api/shop-ai', body); if (r?.cfg) cfg = r.cfg; toast('AI-instellingen opgeslagen.'); } catch (e) { toast(e?.message || 'Dat lukte niet.'); }
      busy = false; paint();
    } });
    box.replaceChildren(
      h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'AI-ontwerper aan' }), h('small', { text: 'Gebruikers kunnen in de editor een ontwerp laten maken door Google Gemini.' })), on, h('i')),
      h('small', { class: 'hint', text: cfg.key ? 'Sleutel staat op de server. Model: ' + cfg.model + '.' : 'Er staat nog geen GEMINI_API_KEY op de server: zolang die er niet is, staat de AI-ontwerper voor iedereen uit.' }),
      spaField('Prijs voor een gratis account (Sparks)', f.costFree), spaField('Prijs voor Plus (Sparks)', f.costPlus),
      spaField('Prime: gratis ontwerpen per 24 uur', f.primeFree), spaField('Prime: prijs daarna (Sparks)', f.costPrime),
      spaField('Maximum per persoon per 24 uur (0 = geen maximum)', f.dailyMax),
      ...(f.lvl2x ? [spaField('Stand Slim: keer de prijs', f.lvl2x), spaField('Stand Slimst: keer de prijs', f.lvl3x),
        h('small', { class: 'hint', text: 'De prijs hierboven geldt voor de stand Snel. Slim en Slimst kosten dat maal dit getal (gratis Prime-beurten gelden alleen voor Snel).'
          + (Array.isArray(cfg.models) ? ' Modellen: Snel ' + cfg.models[0] + ' · Slim ' + cfg.models[1] + ' · Slimst ' + cfg.models[2] + '.' : '') })] : []),
      h('small', { class: 'hint', text: 'Er wordt alleen betaald als er een bruikbaar ontwerp uit komt. Mislukte pogingen tellen niet mee.' }),
      h('div', { class: 'intro-acts' }, save));
  };
  pbCall('/api/shop-ai', { action: 'info' }).then(r => { cfg = r?.cfg || null; err = cfg ? '' : 'Alleen moderators zien deze instellingen.'; paint(); })
    .catch(e => { err = (e?.message || 'Laden mislukte.') + ' (Staat de server-update van de AI-ontwerper erop?)'; paint(); });
  paint();
  return box;
}
function buildCreatorAdmin() {
  const box = h('div', { class: 'spa' });
  const aiBox = crAiAdmin();
  const paint = () => {
    const d = RV.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(RV.err));
    const me = S.me.uid;
    const card = (s) => {
      const mine = s.uid === me || s.makers?.[me] !== undefined, note = h('input', { class: 'inp', maxlength: 200, placeholder: 'Reden (verplicht bij afkeuren)', 'aria-label': 'Reden' }); note.value = RV.notes[s.id] || '';
      note.addEventListener('input', () => { RV.notes[s.id] = note.value; });
      const vote = async (v) => {
        const t = note.value.trim();
        if (v === 'reject' && t.length < 5) { toast('Schrijf bij afkeuren een korte reden voor de maker (minstens 5 tekens).'); note.focus(); return; }
        if (await rvSave({ action: 'vote', id: s.id, v, note: t }, v === 'approve' ? 'Goedgekeurd.' : 'Afgekeurd.')) delete RV.notes[s.id];
      };
      return h('div', { class: 'panel cr-rv rar-' + s.rarity },
        h('div', { class: 'cr-rv-art' }, crArt(s.category, s.data, true)),
        h('div', { class: 'cr-rv-main' },
          h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, rarTag(s.rarity), tierTag(s.tier)), h('span', { class: 'qst-rw', text: shopPrice(s.price) })),
          h('b', { class: 'qst-t', text: s.name }),
          h('small', { class: 'shop-cat', text: crCat(s.category).t + ' · door ' + s.makerName + ' · ' + dayLabel(new Date(s.at)).toLowerCase() }),
          s.description ? h('p', { class: 'cr-why', text: s.description }) : null,
          (() => {   // pb126: zeldzaamheid en prijs aanpassen (de maker krijgt een melding)
            const tp = tierPicker(d.settings.tiers, s.tier, s.rarity, () => show()), sel = tp.rs;   // pb176: abonnement + zeldzaamheid
            tp.ts.classList.add('sm'); sel.classList.add('sm');
            const pi = h('input', { class: 'inp sm', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Prijs' }); pi.value = String(s.price);
            const hint = h('small', { class: 'hint' });
            const show = () => { const r = crRange(d.settings, s.category, sel.value); hint.textContent = 'Normaal bij deze zeldzaamheid: ' + shopPrice(r[0]) + ' tot ' + shopPrice(r[1]) + '.'; };
            show();
            return h('div', { class: 'cr-rv-edit' }, tp.ts, sel, pi, h('button', { class: 'ghost sm', type: 'button', text: 'Aanpassen', disabled: RV.busy,
              onclick: () => { const v = Number(pi.value); if (!Number.isInteger(v) || v < 0) { toast('Vul een prijs in (een heel getal).'); pi.focus(); return; } rvSave({ action: 'edit', id: s.id, rarity: sel.value, tier: tp.tier(), price: v }, 'Aangepast. De maker krijgt een melding.'); } }), hint);
          })(),
          h('div', { class: 'cr-votes' }, ...(s.votes.length ? s.votes.map(v => h('span', { class: 'lg-chip' + (v.v === 'approve' ? ' ok' : ' bad'), title: v.note || '', text: (v.by === me ? 'Jij' : v.byName) + ': ' + (v.v === 'approve' ? 'voor' : 'tegen') + (v.v === 'reject' && v.note ? ' (' + v.note + ')' : '') })) : [h('small', { text: 'Nog geen stemmen.' })])),
          mine ? h('small', { class: 'hint', text: 'Jouw eigen ontwerp: telt als jouw goedkeuring. De volgende moderator beslist (bij 1-1 de derde).' })
            : s.mine ? h('small', { class: 'hint', text: 'Je hebt al gestemd. ' + (s.yes === 1 && s.no === 1 ? 'Het is 1-1: een derde moderator beslist.' : 'Er is nog een stem nodig.') })
            : h('div', { class: 'cr-rv-act' }, note, h('button', { class: 'glow sm', type: 'button', text: 'Goedkeuren', disabled: RV.busy, onclick: () => vote('approve') }),
              h('button', { class: 'ghost sm danger', type: 'button', text: 'Afkeuren', disabled: RV.busy, onclick: () => vote('reject') }))));
    };
    // instellingen
    const st = d.settings;
    const num = (v, label) => { const i = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': label }); i.value = String(v); return i; };
    const roy = num(st.royalty, 'Aandeel van de maker in procent'), disc = num(st.discount, 'Korting voor de maker in procent');
    const rmx = num(st.remixShare ?? 10, 'Deel voor de maker van het origineel bij een remix in procent'); rmx.max = 50;   // pb279
    const pr = Object.fromEntries(SHOP_CATS.map(c => [c.id, [num(st.prices[c.id][0], 'Minimumprijs ' + c.t), num(st.prices[c.id][1], 'Maximumprijs ' + c.t)]]));
    // pb126: per zeldzaamheid: mogen makers hem kiezen, en voor welke prijs
    const rr = Object.fromEntries(RARITY.map(r => { const x = st.rarities?.[r.id] || { on: r.id !== 'sparkling', min: 0, max: 100000 }; const cb = h('input', { type: 'checkbox', 'aria-label': r.t + ' mag gekozen worden' }); cb.checked = x.on; return [r.id, [cb, num(x.min, 'Minimumprijs ' + r.t), num(x.max, 'Maximumprijs ' + r.t)]]; }));
    // pb176: per abonnement de laagste en hoogste zeldzaamheid (een oudere server stuurt `tiers` niet mee: dan staat dit er niet)
    const rarSel = (v, label) => { const x = h('select', { class: 'inp', 'aria-label': label }, ...RARITY.map((r, i) => h('option', { value: String(i), text: r.t }))); x.value = String(v); return x; };
    const tr = st.tiers ? Object.fromEntries(SHOP_TIERS.map(t => [t.id, [rarSel(st.tiers[t.id][0], 'Laagste zeldzaamheid ' + t.t), rarSel(st.tiers[t.id][1], 'Hoogste zeldzaamheid ' + t.t)]])) : null;
    if (tr) tr.free[0].disabled = true;   // Gratis begint altijd bij Common
    const saveSt = h('button', { class: 'glow sm', type: 'button', text: 'Instellingen opslaan', disabled: RV.busy, onclick: () => {
      const prices = Object.fromEntries(SHOP_CATS.map(c => [c.id, pr[c.id].map(i => Number(i.value))]));
      const rarities = Object.fromEntries(RARITY.map(r => [r.id, { on: rr[r.id][0].checked, min: Number(rr[r.id][1].value), max: Number(rr[r.id][2].value) }]));
      const tiers = tr ? Object.fromEntries(SHOP_TIERS.map(t => [t.id, tr[t.id].map(x => Number(x.value))])) : null;
      rvSave({ action: 'settings', royalty: Number(roy.value), discount: Number(disc.value), prices, ...(st.remixShare !== undefined ? { remixShare: Number(rmx.value) } : {}), ...(st.rarities ? { rarities } : {}), ...(tiers ? { tiers } : {}) }, 'Instellingen van de editor opgeslagen.');
    } });
    box.replaceChildren(...[
      h('p', { class: 'hint', text: 'Gebruikers kunnen bij Sparks -> Maken zelf items ontwerpen. Een ontwerp komt pas in de shop als twee moderators het goedkeuren; zijn ze het oneens, dan beslist een derde. Een moderator die zelf iets instuurt, keurt het daarmee al goed: de volgende moderator beslist (bij afkeuren de derde). Bij afkeuren krijgt de maker de reden in zijn meldingen.' }),
      h('h4', { class: 'spa-dec-h', text: 'Te beoordelen — ' + d.pending.length }),
      d.pending.length ? h('div', { class: 'cr-rv-list' }, ...d.pending.map(card)) : h('p', { class: 'hint', text: 'Er wacht niets op een beoordeling.' }),
      h('h4', { class: 'spa-dec-h', text: 'Instellingen' }),
      h('div', { class: 'panel spa-form cr-set' },
        spaField('Aandeel van de maker per verkoop (%)', roy), spaField('Korting voor de maker op zijn eigen items (%)', disc),
        st.remixShare !== undefined ? spaField('Deel voor de maker van het origineel bij een remix (%, max. 50)', rmx) : null,
        h('small', { class: 'hint', text: 'De rest van de prijs verdwijnt gewoon. De maker kiest zijn prijs tussen het minimum en maximum van de categorie:' }),
        h('div', { class: 'cr-set-grid' }, h('b', { text: 'Categorie' }), h('b', { text: 'Min' }), h('b', { text: 'Max' }),
          ...SHOP_CATS.flatMap(c => [h('span', { text: c.t }), pr[c.id][0], pr[c.id][1]])),
        st.rarities ? h('small', { class: 'hint', text: 'Zeldzaamheden die makers mogen kiezen (iedereen, niet alleen moderators), met de prijs per zeldzaamheid. Een maker kiest zijn prijs waar de grenzen van de categorie en de zeldzaamheid overlappen; overlappen ze niet, dan gelden die van de zeldzaamheid.' }) : null,
        st.rarities ? h('div', { class: 'cr-set-grid rar' }, h('b', { text: 'Zeldzaamheid' }), h('b', { text: 'Min' }), h('b', { text: 'Max' }),
          ...RARITY.flatMap(r => [h('label', { class: 'cr-set-rar' }, rr[r.id][0], rarTag(r.id)), rr[r.id][1], rr[r.id][2]])) : null,
        tr ? h('small', { class: 'hint', text: 'Abonnementen: elk item in de shop (ook die van moderators) is voor Gratis, Infinitum+ of Prime. Kies per abonnement de laagste en hoogste zeldzaamheid. Kopen kan alleen met dat abonnement of hoger, en zonder abonnement kan niemand iets boven het maximum van Gratis kopen. Wat iemand al heeft, houdt hij.' }) : null,
        tr ? h('div', { class: 'cr-set-grid' }, h('b', { text: 'Abonnement' }), h('b', { text: 'Laagste' }), h('b', { text: 'Hoogste' }),
          ...SHOP_TIERS.flatMap(t => [h('span', { text: t.t }), tr[t.id][0], tr[t.id][1]])) : null,
        h('div', { class: 'intro-acts' }, saveSt)),
      h('h4', { class: 'spa-dec-h', text: 'AI-ontwerper' }), aiBox,
      d.decided.length ? h('h4', { class: 'spa-dec-h', text: 'Laatst beslist' }) : null,
      d.decided.length ? h('div', { class: 'cr-done' }, ...d.decided.map(s => h('div', { class: 'cr-done-it' },
        h('span', { class: 'lg-chip' + (s.status === 'approved' ? ' ok' : ' bad'), text: s.status === 'approved' ? 'In de shop' : 'Afgekeurd' }),
        h('b', { text: s.name }), h('small', { text: crCat(s.category).t + ' · door ' + s.makerName + (s.status === 'rejected' && s.note ? ' · ' + s.note : '') })))) : null].filter(Boolean));
  };
  RV.paint = paint;
  paint(); rvLoad();
  return box;
}
const RPT_PLANS = _ta({ investigate: 'Ik ga dit onderzoeken', watch: 'In de gaten houden', delete: 'Bericht verwijderen', warn: 'De persoon waarschuwen',
  timeout: 'Time-out geven', ban: 'Ban geven', none: 'Geen actie nodig' }, 'investigate', 'watch', 'delete', 'warn', 'timeout', 'ban', 'none');
const RPT_OUTCOMES = _ta({ action: 'Er is actie ondernomen', none: 'Geen overtreding gevonden', evidence: 'Onvoldoende bewijs', dup: 'Al eerder afgehandeld' }, 'none', 'evidence', 'dup');
const RPT_STATUS = _ta({ open: 'Open', review: 'In behandeling', done: 'Afgehandeld' }, 'open', 'review', 'done');

async function rptUpdate(r, upd, note) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', r.id), { ...upd, updatedAt: serverTimestamp() });
  if (note) batch.set(doc(collection(db, 'reports', r.id, 'notes')), { by: S.me.uid, byName: String(S.profile?.username || 'Moderator').slice(0, 20), text: note.text, plan: note.plan || '', createdAt: serverTimestamp() });
  await batch.commit();
}
const myName = () => String(S.profile?.username || _t('Moderator')).slice(0, 20);
async function rptReact(r, plan, text) {
  const upd = { noteCount: (r.noteCount || 0) + 1 };
  if (rptLockedForMe(r)) plan = '';   // pb160: een ander heeft de melding: alleen reageren, geen plan
  if (plan) { upd.plan = plan; upd.planBy = myName(); }
  if (r.status === 'open') { upd.status = 'review'; upd.reviewBy = myName(); }
  await rptUpdate(r, upd, { text, plan });
}
/* pb159: een melding afhandelen in 3 stappen, in één venster: 1 Oppakken -> 2 Modereren -> 3 Afronden.
   Wat je in een stap invult of doet blijft bovenaan zichtbaar in de volgende stap. Stap 2 zet ook een reactie bij de melding,
   zodat andere moderators (en jij later) zien wat er gedaan is. */
const RPT_STEPS = _ta(['Oppakken', 'Modereren', 'Afronden'], 0, 1, 2);
const rptStep = (r) => r.status === 'done' ? 4 : r.status === 'open' ? 1 : RPT.acted[r.id] ? 3 : 2;
function rptStepper(cur) {
  return h('ol', { class: 'rpt-steps', 'aria-label': 'Stappen' }, RPT_STEPS.map((t, i) => {
    const n = i + 1, st = n < cur ? 'done' : n === cur ? 'now' : 'todo';
    return h('li', { class: 'rpt-step ' + st, 'aria-current': st === 'now' ? 'step' : null }, h('span', { class: 'rpt-step-n', html: st === 'done' ? I.check : String(n) }), h('span', { text: t }));
  }));
}
function rptEvidence(r, compact) {
  const c = r.ctx || {};
  if (r.type !== 'message') return null;
  const where = c.kind === 'dm' ? 'Direct bericht' : c.kind === 'server' ? `Server ${c.sname || ''} · #${c.cname || 'algemeen'}` : '';
  // pb160: standaard de 3 berichten ervoor; Meer bekijken toont alles wat is meegestuurd (tot 20 ervoor en 10 erna)
  const before = Array.isArray(c.before) ? c.before : [], after = Array.isArray(c.after) ? c.after : [];
  const line = (b, cls) => h('p', { class: cls }, h('b', { text: String(b.n || '?') + ': ' }), String(b.t || ''));
  const box = h('div', { class: 'rpt-ev' });
  const paint = () => {
    const open = RPT.ctxOpen.has(r.id), shown = open ? before : before.slice(-3);
    const hidden = before.length - shown.length + (open ? 0 : after.length);
    box.replaceChildren(
      h('small', { text: `${where}${c.at ? ' · ' + modWhen(+c.at) : ''}` }),
      ...(open && before.length > 3 ? [h('small', { class: 'rpt-sep', text: `${before.length} berichten ervoor` })] : []),
      ...shown.map(b => line(b, 'rpt-before')),
      h('p', { class: 'rpt-hit' }, h('b', { text: (r.targetName || '?') + ': ' }), c.img && isMediaText(c.text) ? c.text : String(c.text || '')),
      ...[c.img, ...(Array.isArray(c.imgs) ? c.imgs : [])].map(u => safeMedia(u)).filter(Boolean).map(u => h('img', { class: 'rpt-img', src: thumbUrl(u), alt: 'Gemelde foto', loading: 'lazy' })),
      ...(open && after.length ? [h('small', { class: 'rpt-sep', text: 'Daarna' }), ...after.map(b => line(b, 'rpt-before rpt-after'))] : []),
      ...(before.length > 3 || after.length ? [h('button', { class: 'linkish rpt-more', type: 'button', text: open ? 'Minder bekijken' : `Meer bekijken (${hidden} bericht${hidden === 1 ? '' : 'en'})`,
        onclick: () => { if (open) RPT.ctxOpen.delete(r.id); else RPT.ctxOpen.add(r.id); paint(); } })] : []),
      ...(c.kind === 'dm' && !compact ? [h('small', { class: 'hint', text: 'Dit is een privégesprek: het bewijs is door de melder meegestuurd en kan niet door jullie worden gecontroleerd.' })] : []));
  };
  paint();
  return box;
}

/* pb160: één moderator tegelijk. Wie een melding oppakt heeft hem (reviewUid); anderen kunnen alleen reageren of vragen om hem over te nemen.
   Gebeurt er 30 minuten na die vraag niets, dan mag de vrager hem zonder toestemming overnemen (de server controleert dit ook). */
const rptMs = (v) => v?.toMillis?.() ?? (v ? Date.parse(String(v).replace(' ', 'T')) || 0 : 0);
const rptHolder = (r) => r.status === 'review' ? String(r.reviewUid || '') : '';
const rptLockedForMe = (r) => !!rptHolder(r) && rptHolder(r) !== S.me.uid;
async function rptTakeover(r, action, btn) {
  if (action === 'force' && !await zeker(`Deze melding overnemen van ${r.reviewBy || 'de andere moderator'}? Die krijgt daar een melding van.`)) return;
  if (btn) btn.disabled = true;
  try {
    const res = await pbCall('/api/report-takeover', { id: r.id, action });
    if (res?.nid) pushPing({ type: 'inbox', nid: res.nid });
    const now = { toMillis: () => Date.now() }, loc = RPT.open.find(x => x.id === r.id) || r, none = { takeoverUid: '', takeoverName: '', takeoverAt: null };
    if (action === 'ask') Object.assign(loc, { takeoverUid: S.me.uid, takeoverName: myName(), takeoverAt: now });
    else if (action === 'refuse') Object.assign(loc, none, { reviewAt: now });
    else Object.assign(loc, { reviewUid: loc.takeoverUid, reviewBy: loc.takeoverName, reviewAt: now }, none);
    toast({ ask: `Gevraagd. ${r.reviewBy || 'De moderator'} krijgt een melding.`, refuse: 'Je gaat zelf verder met deze melding.', accept: 'De melding is overgedragen.', force: 'Je hebt de melding overgenomen.' }[action]);
    RPT.paint?.(true); MODV.top?.();
  } catch (e) { toast(fbErr(e)); if (btn) btn.disabled = false; }
}
function rptLockBox(r) {
  const holder = rptHolder(r);
  if (!holder || !spaPb()) return null;
  const btn = (text, cls, action) => { const b = h('button', { class: cls + ' sm', type: 'button', text }); b.onclick = () => rptTakeover(r, action, b); return b; };
  if (holder === S.me.uid) {
    if (!r.takeoverUid) return null;
    return h('div', { class: 'rpt-lock ask' }, h('span', { class: 'rpt-lock-ic', html: I.user }),
      h('span', { class: 'item-text' }, h('b', { text: `${r.takeoverName || 'Een moderator'} wil deze melding overnemen` }),
        h('small', { text: 'Geef hem vrij, of ga zelf verder. Doe je 30 minuten niets, dan mag die moderator hem overnemen.' })),
      h('div', { class: 'rpt-lock-acts' }, btn(`Geef aan ${r.takeoverName || 'moderator'}`, 'btn-ok', 'accept'), btn('Ik ga zelf verder', 'ghost', 'refuse')));
  }
  const at = rptMs(r.takeoverAt), left = at + RPT_TAKEOVER_MS - Date.now(), quiet = rptMs(r.reviewAt) <= at;
  let sub, act = null;
  if (r.takeoverUid === S.me.uid) {
    if (left > 0) sub = `Je vroeg om hem over te nemen. Gebeurt er niets, dan kun je hem over ${Math.max(1, Math.ceil(left / 60000))} min zelf overnemen.`;
    else if (quiet) { sub = 'Er is 30 minuten na je vraag niets met de melding gebeurd. Je mag hem nu overnemen.'; act = btn('Nu overnemen', 'btn-ok', 'force'); }
    else { sub = `${r.reviewBy || 'De moderator'} is na je vraag nog met de melding bezig geweest.`; act = btn('Opnieuw vragen', 'ghost', 'ask'); }
  } else if (r.takeoverUid) sub = `${r.takeoverName || 'Een andere moderator'} heeft al gevraagd om hem over te nemen.`;
  else { sub = 'Je kunt reageren, maar niet afhandelen. Wil je hem zelf doen? Vraag om hem over te nemen.'; act = btn('Vragen om over te nemen', 'ghost', 'ask'); }
  return h('div', { class: 'rpt-lock' }, h('span', { class: 'rpt-lock-ic', html: I.lock }),
    h('span', { class: 'item-text' }, h('b', { text: `In behandeling bij ${r.reviewBy || 'een andere moderator'}` }), h('small', { text: sub })),
    act ? h('div', { class: 'rpt-lock-acts' }, act) : null);
}

async function openRptFlow(r) {
  const c = r.ctx || {}, target = { uid: r.targetUid, username: r.targetName };
  const canDel = r.type === 'message' && c.kind === 'server' && c.sid === OFFICIAL;
  const isMine = target.uid === S.me.uid || isModUid(target.uid);
  let step = Math.min(rptStep(r), 3), took = r.status !== 'open' ? { by: r.reviewBy || _t('een moderator'), plan: r.plan } : null;
  const err = h('p', { class: 'err' });
  const stepEl = h('div'), recap = h('div', { class: 'rpt-recap' });
  const go = h('button', { class: 'btn-ok', type: 'button' });

  // stap 1: oppakken (met een optioneel plan en een reactie voor de andere moderators)
  const planSel = h('select', { class: 'inp', 'aria-label': _t('Wat ga je doen?') }, h('option', { value: '', text: _t('Nog geen plan') }), ...Object.entries(RPT_PLANS).map(([k, t]) => h('option', { value: k, text: t })));
  const planNote = h('textarea', { class: 'inp', rows: 2, maxlength: 500, placeholder: _t('Reactie voor de andere moderators (optioneel)') });
  const p1 = h('div', { class: 'rpt-pane' },
    h('div', { class: 'chips' }, (r.reasons || []).map(x => h('span', { class: 'upg-chip', text: String(x) }))),
    r.note ? h('div', { class: 'upg-f' }, h('small', { text: _t('Toelichting van de melder') }), h('p', { text: r.note })) : null,
    rptEvidence(r),
    r.status === 'open'
      ? h('div', {}, h('p', { class: 'hint', text: _t('Neem de melding in behandeling. Andere moderators zien dan dat jij ermee bezig bent.') }),
        h('label', { class: 'lbl', text: _t('Plan (optioneel)') }), planSel, h('label', { class: 'lbl', text: _t('Reactie (optioneel)') }), planNote)
      : h('p', { class: 'hint', text: _t('Deze melding is al in behandeling bij {0}.', r.reviewBy || _t('een moderator')) }));

  // in stap 2 en 3 kun je de melding zelf nog openklappen
  const peek = h('details', { class: 'rpt-peek' }, h('summary', { text: _t('Melding bekijken') }),
    h('div', { class: 'chips' }, (r.reasons || []).map(x => h('span', { class: 'upg-chip', text: String(x) }))),
    r.note ? h('div', { class: 'upg-f' }, h('small', { text: _t('Toelichting van de melder') }), h('p', { text: r.note })) : null, rptEvidence(r, true));

  // stap 2: modereren (het formulier wordt pas gebouwd als je hier komt, want dan halen we de stand op)
  const p2 = h('div', { class: 'rpt-pane' }, h('p', { class: 'hint', text: _t('Stand ophalen…') }));
  let form = null, delCb = null, formAsked = false;
  const buildP2 = async () => {
    if (formAsked) return; formAsked = true;
    if (isMine) { p2.replaceChildren(h('p', { class: 'hint', text: _t('Je kunt jezelf of een andere moderator niet modereren. Ga verder zonder straf.') })); paint(); return; }
    let st = null;
    try { st = await loadModState(target.uid); } catch (e) { p2.replaceChildren(h('p', { class: 'err', text: fbErr(e) })); formAsked = false; return; }
    form = buildModForm(target, st, { none: true, pre: ['warn', 'timeout', 'ban', 'none'].includes(r.plan) ? r.plan : undefined });
    form.onChange = paint;
    delCb = canDel ? h('input', { type: 'checkbox' }) : null;
    if (delCb) delCb.checked = r.plan === 'delete';
    p2.replaceChildren(
      h('p', { class: 'sub', text: `${r.targetName || _t('Gebruiker')}: ${modStandText(st)}.` }),
      h('label', { class: 'lbl', text: _t('Wat doe je met deze persoon?') }), ...form.nodes,
      ...(delCb ? [h('label', { class: 'up-check rpt-del' }, delCb, h('span', { text: _t('Ook het gemelde bericht uit de officiële server verwijderen') }))] : []));
    paint();
  };

  // stap 3: afronden; de uitkomst staat al goed op basis van stap 2
  const radios = Object.entries(RPT_OUTCOMES).map(([k, t]) => { const rd = h('input', { type: 'radio', name: 'rptout', value: k }); return h('label', { class: 'up-check rs-opt' }, rd, h('span', { class: 'item-text' }, h('b', { text: t }))); });
  const outcome = () => radios.map(l => l.firstChild).find(x => x.checked)?.value || 'action';
  const setOutcome = (k) => radios.forEach(l => { l.firstChild.checked = l.firstChild.value === k; });
  const msg = h('textarea', { class: 'inp', rows: 3, maxlength: 200, placeholder: _t('Bericht aan de melder (optioneel)') });
  const notify = h('input', { type: 'checkbox' }); notify.checked = true;
  const p3 = h('div', { class: 'rpt-pane' },
    h('label', { class: 'lbl', text: _t('Uitkomst') }), ...radios, h('label', { class: 'lbl', text: _t('Bericht aan de melder') }), msg,
    h('label', { class: 'up-check' }, notify, h('span', { text: _t('Stuur de melder een melding (anoniem, zonder jouw naam)') })));
  const acted0 = RPT.acted[r.id];
  setOutcome(acted0 && acted0.kind === 'none' && !acted0.deleted ? 'none' : 'action');

  // bovenaan: wat er in de vorige stappen is gedaan, zodat je het niet hoeft te onthouden
  const paintRecap = () => {
    const acted = RPT.acted[r.id], lines = [];
    if (step > 1) lines.push(['1', took ? _t('Opgepakt door {0}{1}.', took.by, took.plan ? _t(' · plan: ') + (RPT_PLANS[took.plan] || took.plan) : '') : _t('Opgepakt.')]);
    if (step > 2) lines.push(['2', acted ? modSumText(acted) : _t('Al eerder gedaan; zie de reacties van moderators bij de melding.')]);
    recap.hidden = !lines.length;
    recap.replaceChildren(h('small', { text: _t('Wat je al hebt gedaan') }), ...lines.map(([n, t]) => h('p', {}, h('b', { text: _t('Stap {0}: ', n) }), t)));
  };
  const paint = () => {
    stepEl.replaceChildren(rptStepper(step));
    p1.hidden = step !== 1; p2.hidden = step !== 2; p3.hidden = step !== 3; peek.hidden = step === 1;
    paintRecap();
    if (step === 1) { go.textContent = r.status === 'open' ? _t('In behandeling nemen') : _t('Verder'); go.className = 'btn-ok'; }
    else if (step === 2) { go.textContent = form ? form.label() : _t('Verder zonder straf'); go.className = form ? form.cls() : 'btn-ok'; go.disabled = !form && !isMine; if (!form) buildP2(); }
    else { go.textContent = _t('Afronden'); go.className = 'btn-ok'; go.disabled = false; }
  };
  go.onclick = async () => {
    err.textContent = ''; go.disabled = true;
    try {
      if (step === 1) {
        if (r.status === 'open') {
          const text = planNote.value.trim().slice(0, 500), plan = planSel.value;
          if (text) await rptReact(r, plan, text);
          else await rptUpdate(r, { status: 'review', reviewBy: myName(), ...(plan ? { plan, planBy: myName() } : {}) });
          r.status = 'review'; r.reviewUid = S.me.uid; took = { by: 'jou', plan };
        }
        step = 2;
      } else if (step === 2) {
        const s = form ? await form.run() : { kind: 'none' };
        if (!s) { go.disabled = false; return; }   // geannuleerd (bijv. de ban niet bevestigd)
        if (delCb?.checked) {
          try { await deleteDoc(doc(chanMsgCol(c.sid, c.cid), c.mid)); s.deleted = true; } catch (e) { toast(_t('Bericht verwijderen mislukt: {0}', fbErr(e))); }
        }
        RPT.acted[r.id] = s;
        const plan = { warn: 'warn', timeout: 'timeout', ban: 'ban', none: s.deleted ? 'delete' : 'none' }[s.kind] || (s.deleted ? 'delete' : '');
        try { await rptReact(r, plan, modSumText(s).slice(0, 500)); } catch (e) { console.warn('Reactie bij melding niet opgeslagen:', e); }
        setOutcome(s.kind === 'none' && !s.deleted ? 'none' : 'action');
        step = 3;
      } else {
        const text = msg.value.trim().slice(0, 200), out = outcome();
        const batch = writeBatch(db);
        batch.update(doc(db, 'reports', r.id), { status: 'done', outcome: out, outcomeNote: text, handledBy: S.me.uid, handledByName: myName(), handledAt: serverTimestamp(), updatedAt: serverTimestamp() });
        let nref = null;
        if (notify.checked && r.reporterUid) {
          nref = doc(collection(db, 'notifications'));
          batch.set(nref, modNotifDoc(r.reporterUid, 'report_result', 'Je melding is behandeld',
            `Bedankt voor je melding over ${r.targetName || 'een gebruiker'}. ${_nl(RPT_OUTCOMES[out])}.${text ? '\n\n' + text : ''}`));
        }
        await batch.commit();
        if (nref) pushPing({ type: 'inbox', nid: nref.id });
        delete RPT.acted[r.id];
        closeDialog(); toast(_t('Melding afgerond.'));
        return;
      }
    } catch (e) { err.textContent = e?.message && !e?.code ? e.message : fbErr(e); }
    go.disabled = false;
    paint();
  };
  openDialog(h('h3', { text: _t('Melding afhandelen') }),
    h('p', { class: 'sub', text: _t('{0} {1} · gemeld door {2} · {3}', r.type === 'message' ? _t('Bericht van') : _t('Gebruiker'), r.targetName || _t('onbekend'), r.reporterName || _t('onbekend'), fmtWhen(r.createdAt)) }),
    stepEl, recap, peek, p1, p2, p3, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: _t('Sluiten') }), go));
  dlg.classList.add('wide');
  paint();
}

function rptCard(r) {
  const open = RPT.expanded.has(r.id), notes = RPT.notes[r.id] || [];
  const done = r.status === 'done', step = rptStep(r);
  const ta = h('textarea', { class: 'inp', rows: 2, maxlength: 500, placeholder: 'Reageer voor de andere moderators…' });
  const sel = h('select', { class: 'inp', 'aria-label': 'Wat ga je doen?' }, h('option', { value: '', text: 'Alleen reageren (geen plan)' }), ...Object.entries(RPT_PLANS).map(([k, t]) => h('option', { value: k, text: 'Plan: ' + t })));
  const send = h('button', { class: 'ghost sm', type: 'button', text: 'Reageren' });
  send.onclick = async () => {
    const text = ta.value.trim();
    if (text.length < 3) { toast('Schrijf een korte reactie (minimaal 3 tekens).'); return; }
    send.disabled = true;
    try { await rptReact(r, sel.value, text); ta.value = ''; } catch (e) { toast(fbErr(e)); }
    send.disabled = false;
  };
  const locked = !done && rptLockedForMe(r);
  if (locked) sel.hidden = true;
  const acts = done
    ? [h('button', { class: 'ghost sm', type: 'button', text: 'Heropenen', onclick: () => rptUpdate(r, { status: 'open', handledAt: deleteField(), handledBy: deleteField(), handledByName: deleteField(), outcome: deleteField(), outcomeNote: deleteField() }).catch(e => toast(fbErr(e))) })]
    : locked ? [] : [h('button', { class: 'btn-ok sm', type: 'button', text: `Stap ${step}: ${RPT_STEPS[step - 1]}`, onclick: () => openRptFlow(r) })];
  return h('div', { class: 'upg-card rpt-card' + (done ? ' is-done' : '') },
    h('div', { class: 'upg-top' },
      avatar(r.targetUid, r.targetName, 44, true),
      h('span', { class: 'item-text' },
        h('b', { text: (r.type === 'message' ? 'Bericht van ' : 'Gebruiker ') + (r.targetName || 'Onbekend') }),
        h('small', { text: `Gemeld door ${r.reporterName || 'onbekend'} · ${fmtWhen(r.createdAt)} · user-ID ${r.targetUid}` })),
      h('span', { class: 'rpt-st ' + r.status, text: RPT_STATUS[r.status] || r.status })),
    rptStepper(step),
    done ? null : rptLockBox(r),
    h('div', { class: 'chips' }, (r.reasons || []).map(x => h('span', { class: 'upg-chip', text: String(x) }))),
    r.note ? h('div', { class: 'upg-f' }, h('small', { text: 'Toelichting van de melder' }), h('p', { text: r.note })) : null,
    rptEvidence(r, true),
    r.plan || (r.reviewBy && !locked) || done ? h('p', { class: 'rpt-plan' },
      done ? `Afgehandeld door ${r.handledByName || 'moderator'}: ${RPT_OUTCOMES[r.outcome] || ''}${r.outcomeNote ? ' — ' + r.outcomeNote : ''}`
        : [r.reviewBy && !locked ? `In behandeling bij ${r.reviewBy}. ` : '', r.plan ? `Plan (${r.planBy || 'moderator'}): ${RPT_PLANS[r.plan] || r.plan}` : ''].join('')) : null,
    h('div', { class: 'rpt-acts' }, ...acts,
      h('button', { class: 'linkish', type: 'button', text: open ? 'Reacties verbergen' : `Reacties van moderators${r.noteCount ? ` (${r.noteCount})` : ''}`,
        onclick: () => { if (open) { RPT.expanded.delete(r.id); rptNotes(r.id, false); } else { RPT.expanded.add(r.id); rptNotes(r.id, true); } RPT.paint?.(true); } })),
    open ? h('div', { class: 'rpt-notes' },
      ...(!notes.length ? [h('p', { class: 'hint', text: r.noteCount ? 'Laden…' : 'Nog geen reacties.' })] : notes.map(n => h('div', { class: 'rpt-note' },
        h('b', { text: n.byName || 'Moderator' }), h('small', { text: ` · ${fmtWhen(n.createdAt)}` }), n.plan ? h('span', { class: 'upg-chip', text: 'Plan: ' + (RPT_PLANS[n.plan] || n.plan) }) : null, h('p', { text: n.text })))),
      done ? null : h('div', { class: 'rpt-reply' }, ta, sel, send)) : null);
}

function buildReportsPanel() {
  const box = h('div');
  const inField = () => box.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const paint = (force) => {
    if (!force && inField()) { RPT.dirty = true; return; }   // niet opnieuw tekenen terwijl een moderator typt
    RPT.dirty = false;
    const open = [...RPT.open].sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
    const done = [...RPT.done].sort((a, b) => (b.handledAt?.toMillis?.() || 0) - (a.handledAt?.toMillis?.() || 0));
    const seg = (id, t) => h('button', { class: 'mod-seg-b' + (RPT.view === id ? ' on' : ''), type: 'button', text: t, onclick: () => { RPT.view = id; paint(true); } });
    box.replaceChildren(
      h('div', { class: 'mod-seg', role: 'group', 'aria-label': _t('Welke rapporten') }, seg('open', _t('Open — {0}', open.length)), seg('done', _t('Afgehandeld{0}', RPT.doneReady ? ' — ' + done.length : ''))),
      ...(RPT.view === 'done'
        ? (!RPT.doneReady ? [h('p', { class: 'hint', text: _t('Laden…') })] : !done.length ? [h('p', { class: 'hint', text: _t('Nog niets afgehandeld.') })] : done.map(rptCard))
        : [h('p', { class: 'hint', text: _t('Werk een melding af in 3 stappen: 1 oppakken, 2 de persoon modereren (of niet), 3 afronden met een bericht aan de melder. Wat je invult blijft in het venster zichtbaar. De oudste melding staat bovenaan.') }),
          ...(open.length ? open.map(rptCard) : [h('p', { class: 'hint', text: _t('Er zijn geen openstaande meldingen.') })])]));
    refreshAvatars();
    MODV.top?.();
  };
  box.addEventListener('focusout', () => setTimeout(() => { if (RPT.dirty && !inField()) paint(); }, 0));
  RPT.paint = paint;
  for (const id of RPT.expanded) rptNotes(id, true);
  S.unsub.rptdone?.();
  S.unsub.rptdone = onSnapshot(query(collection(db, 'reports'), orderBy('handledAt', 'desc'), limit(30)), snap => {
    RPT.done = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).filter(r => r.status === 'done'); RPT.doneReady = true; paint();
  }, e => toast(fbErr(e)));
  paint();
  return box;
}

// profiel en/of gebruikersnaam van iemand resetten, met een verplichte reactie die de gebruiker als melding krijgt
function openResetDialog(u) {
  const label = (cb, t, d) => h('label', { class: 'up-check rs-opt' }, cb, h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d })));
  const cbName = h('input', { type: 'checkbox' }), cbProf = h('input', { type: 'checkbox' });
  const msg = h('textarea', { class: 'inp', rows: 3, maxlength: 200, placeholder: _t('Reactie aan de gebruiker, bijv. waarom je dit doet (verplicht)') });
  const err = h('p', { class: 'err' });
  const go = h('button', { class: 'btn-ok', type: 'button', text: _t('Resetten') });
  go.onclick = async () => {
    err.textContent = '';
    const text = msg.value.trim();
    if (!cbName.checked && !cbProf.checked) { err.textContent = _t('Kies wat je wilt resetten.'); return; }
    if (text.length < 5) { err.textContent = _t('Schrijf een korte reactie voor de gebruiker (minimaal 5 tekens).'); return; }
    go.disabled = true;
    try { await resetProfile(u, { name: cbName.checked, prof: cbProf.checked, text }); closeDialog(); }
    catch (e) { err.textContent = fbErr(e); go.disabled = false; }
  };
  openDialog(
    h('h3', { text: _t('{0} resetten', u.username || _t('Gebruiker')) }),
    h('p', { class: 'sub', text: _t('De gebruiker krijgt hiervan een melding met jouw reactie.') }),
    label(cbName, _t('Gebruikersnaam'), _t('Wordt vervangen door een automatische naam (gebruiker1234). De gebruiker kan zelf later weer een naam kiezen.')),
    label(cbProf, _t('Profiel'), _t('Wist profielfoto, banner, bio, links en status.')),
    h('label', { class: 'lbl', text: _t('Reactie') }), msg, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: _t('Annuleren') }), go));
}

async function resetProfile(u, { name, prof, text }) {
  if (BACKEND === 'pocketbase') {   // PocketBase: de server doet het (zonder de schrijfregels van gewone gebruikers in de weg)
    const r = await pbCall('/api/profile-reset', { uid: u.uid, name: !!name, prof: !!prof, text });
    if (r && r.nid) pushPing({ type: 'inbox', nid: r.nid });
    toast(_t('{0} is gereset.', u.username || _t('Gebruiker')));
    return;
  }
  const batch = writeBatch(db), upd = {}, did = [];
  if (prof) {
    Object.assign(upd, { avatar: '', banner: '', bio: '', links: [], status: '' });
    did.push('je profielfoto, banner, bio, links en status zijn gewist');
  }
  if (name) {
    let nn = '';
    for (let i = 0; i < 8 && !nn; i++) {
      const cand = 'gebruiker' + (1000 + Math.floor(Math.random() * 9000));
      if (!(await getDoc(doc(db, 'usernames', cand))).exists()) nn = cand;
    }
    if (!nn) throw new Error(_t('Kon geen vrije gebruikersnaam vinden. Probeer het nog eens.'));
    const old = u.usernameLower || String(u.username || '').toLowerCase();
    if (old) batch.delete(doc(db, 'usernames', old));
    batch.set(doc(db, 'usernames', nn), { uid: u.uid });
    Object.assign(upd, { username: nn, usernameLower: nn });
    did.push('je gebruikersnaam is nu ' + nn);
  }
  batch.update(doc(db, 'users', u.uid), upd);
  const nref = doc(collection(db, 'notifications'));
  batch.set(nref, notifDoc(u.uid, 'profile_reset', 'Je profiel is aangepast door een moderator',
    `${text}\n\nWat er is aangepast: ${did.join('; ')}.`));
  await batch.commit();
  pushPing({ type: 'inbox', nid: nref.id });
  toast(_t('{0} is gereset.', u.username || _t('Gebruiker')));
}

/* Een pincodeveld dat Chrome niet als wachtwoord ziet (dus geen "wachtwoord opslaan?" en geen invullen): gewoon een tekstveld
   waarvan CSS de tekens als bolletjes toont. */
const pinField = (label, extra) => h('input', Object.assign({ class: 'inp pin-hide', type: 'text', name: 'x' + Math.random().toString(36).slice(2, 8), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: 64, inputmode: 'text', 'aria-label': label, 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-form-type': 'other' }, extra || {}));

/* ---------- vingerafdruk / gezicht (WebAuthn), per apparaat en per browser ----------
   Aanzetten: de browser maakt een sleutel in Touch ID / Face ID / Windows Hello / vingerafdruk (met verplichte controle van jou), en dit apparaat
   krijgt een eigen geheim. Op de server staat alleen een hash van dat geheim (modPins.devices); in de browser (localStorage, dus alleen dit apparaat
   en deze browser) staan het geheim en de sleutel-id. Ontgrendelen: eerst vraagt de browser om je vingerafdruk/gezicht, daarna stuurt de app het geheim naar de server. */
const BIO_IC = svg('<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>');
const bioKey = () => 'infinitum.modbio.' + (S.me?.uid || '');
function bioGet() { try { const j = JSON.parse(localStorage.getItem(bioKey()) || 'null'); return j && j.id && j.token && j.cred ? j : null; } catch (_) { return null; } }
function bioSet(v) { try { if (v) localStorage.setItem(bioKey(), JSON.stringify(v)); else localStorage.removeItem(bioKey()); } catch (_) { /* opslag geblokkeerd: dan werkt het alleen niet */ } }
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function bioSupported() {
  if (A.bioAvail !== null) return A.bioAvail;
  try { A.bioAvail = !!(window.isSecureContext && window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }
  catch (_) { A.bioAvail = false; }
  return A.bioAvail;
}
function deviceLabel() {
  const ua = navigator.userAgent || '';
  const os = IS_IPAD ? 'iPadOS' : /iPhone/.test(ua) ? 'iOS' : MY_OS === 'android' ? _t('Android') : /Mac OS X/.test(ua) ? _t('Mac') : /Windows/.test(ua) ? _t('Windows') : /CrOS/.test(ua) ? _t('ChromeOS') : /Linux/.test(ua) ? _t('Linux') : 'apparaat';
  const br = /Edg\//.test(ua) ? _t('Edge') : /OPR\//.test(ua) ? _t('Opera') : /Firefox\//.test(ua) ? _t('Firefox') : /Chrome\//.test(ua) ? _t('Chrome') : /Safari\//.test(ua) ? _t('Safari') : _t('Browser');
  return br + _t(' op ') + os;
}
const bioCancelled = (e) => e && (e.name === 'NotAllowedError' || e.name === 'AbortError');
async function bioEnable(pin) {
  const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: _t('Infinitum') },
    user: { id: new TextEncoder().encode(S.me.uid).slice(0, 64), name: String(S.profile?.username || 'moderator'), displayName: String(S.profile?.username || _t('Moderator')) },
    challenge: rnd(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000, attestation: 'none' } });
  if (!cred) throw new Error(_t('Er is geen vingerafdruk of gezicht ingesteld op dit apparaat.'));
  const token = b64u(rnd(32));
  const r = await pbCall('/api/mod-pin', { action: 'device-add', pin, token, name: deviceLabel() });
  bioSet({ id: r.id, token, cred: b64u(cred.rawId) });
}
async function bioUnlock() {
  const b = bioGet(); if (!b) throw new Error(_t('Vingerafdruk of gezicht staat niet aan op dit apparaat.'));
  await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64u(b.cred), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
  try { return await pbCall('/api/mod-pin', { action: 'device', id: b.id, token: b.token }); }
  catch (e) { if (/niet meer geregistreerd/.test(String(e?.nl || e?.message))) bioSet(null); throw e; }
}

function renderPinGate() {
  stopRptPanel();
  $('#app').setAttribute('data-lock', ''); setView('main');   // pb162: de hele pagina is het pincodescherm, de zijbalk met onderdelen is weg
  A.adminView = null; syncSubsWatch();
  const inp = pinField(_t('Pincode'), { class: 'inp pin-hide pin-inp', placeholder: _t('Pincode') });
  const err = h('p', { class: 'err pin-err', role: 'alert' });
  const go = h('button', { class: 'glow wide', type: 'button' }, h('span', { html: I.lock }), _t('Ontgrendelen'));
  const bioBtn = h('button', { class: 'glow wide pin-bio', type: 'button', hidden: true }, h('span', { html: BIO_IC }), _t('Vingerafdruk of gezicht'));
  const or = h('p', { class: 'pin-or', hidden: true, text: _t('of met je pincode') });
  const card = h('div', { class: 'pin-card panel' },
    h('span', { class: 'pin-ic', html: I.lock }),
    h('h3', { text: _t('Admin is vergrendeld') }),
    h('p', { class: 'sub', text: _t('Vul je pincode in om verder te gaan.') }),
    bioBtn, or, inp, err, go);
  let busy = false;
  const finish = (r) => {
    PIN.ok = true; PIN.isDefault = !!r.isDefault;
    if (PIN.isDefault) { NAV.admin = 'pin'; toast(_t('Je gebruikt nog de standaardpincode 123456. Kies hier een eigen pincode.')); }
    renderSidebar(); renderAdmin();
    const viaNote = SLA.go; SLA.go = false;   // pb213: via een melding gekomen -> meteen dat onderdeel
    setView(PIN.isDefault || viaNote ? 'main' : 'list');   // pb162: na het ontgrendelen op de telefoon eerst de lijst met onderdelen (op de computer staat alles naast elkaar)
  };
  const fail = (e) => {
    busy = false; go.disabled = bioBtn.disabled = false;
    err.textContent = fbErr(e);
    if (!bioGet()) { bioBtn.hidden = true; or.hidden = true; }
    inp.value = ''; inp.focus();
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  };
  const submit = async () => {
    if (busy) return;
    const pin = inp.value;
    if (!pin) { inp.focus(); return; }
    busy = true; go.disabled = bioBtn.disabled = true; err.textContent = '';
    try { finish(await pbCall('/api/mod-pin', { action: 'check', pin })); } catch (e) { fail(e); }
  };
  const tryBio = async (quiet) => {
    if (busy) return;
    busy = true; go.disabled = bioBtn.disabled = true; err.textContent = '';
    try { finish(await bioUnlock()); }
    catch (e) {
      if (bioCancelled(e)) { busy = false; go.disabled = bioBtn.disabled = false; if (!quiet) err.textContent = _t('Geannuleerd. Probeer het opnieuw of gebruik je pincode.'); inp.focus(); return; }
      fail(e);
    }
  };
  go.addEventListener('click', submit);
  bioBtn.addEventListener('click', () => tryBio(false));
  inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') submit(); });
  $('#main').replaceChildren(h('div', { class: 'pane adminpg pin-page' }, h('div', { class: 'pin-wrap' }, card)));
  if (bioGet()) {   // dit apparaat heeft vingerafdruk/gezicht aan: meteen vragen, en de pincode blijft eronder staan
    bioSupported().then((yes) => {
      if (!yes || !bioGet() || !card.isConnected) return;
      bioBtn.hidden = or.hidden = false;
      tryBio(true);
    });
  }
  setTimeout(() => { if (!bioGet()) inp.focus(); }, 60);
}

function buildPinPanel() {
  const o = pinField(_t('Oude pincode')), n1 = pinField(_t('Nieuwe pincode')), n2 = pinField(_t('Nieuwe pincode nogmaals'));
  const err = h('p', { class: 'err', role: 'alert' });
  const go = h('button', { class: 'glow', type: 'button', text: _t('Pincode wijzigen') });
  const save = async () => {
    err.textContent = '';
    if (!o.value) { err.textContent = _t('Vul je oude pincode in.'); o.focus(); return; }
    if (n1.value.length < 6) { err.textContent = _t('Een nieuwe pincode heeft minimaal 6 tekens.'); n1.focus(); return; }
    if (n1.value !== n2.value) { err.textContent = _t('De twee nieuwe pincodes komen niet overeen.'); n2.focus(); return; }
    go.disabled = true;
    try {
      await pbCall('/api/mod-pin', { action: 'change', old: o.value, new1: n1.value, new2: n2.value });
      PIN.isDefault = false; o.value = n1.value = n2.value = '';
      const hadBio = !!bioGet(); bioSet(null);   // de server zet alle apparaten uit bij een nieuwe pincode
      toast(hadBio ? _t('Je pincode is gewijzigd. Vingerafdruk of gezicht staat nu uit: zet het opnieuw aan.') : _t('Je pincode is gewijzigd.'));
      renderAdmin();
    } catch (e) { err.textContent = fbErr(e); }
    go.disabled = false;
  };
  go.addEventListener('click', save);
  for (const el of [o, n1, n2]) el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') save(); });

  // vingerafdruk / gezicht: alleen tonen als dit apparaat het kan
  const bioBox = h('div', { class: 'pin-bio-box' });
  const paintBio = async () => {
    const yes = await bioSupported();
    let devices = [];
    try { devices = (await pbCall('/api/mod-pin', { action: 'device-list' })).devices || []; } catch (_) { devices = null; }
    const mine = bioGet();
    if (mine && devices && !devices.some(d => d.id === mine.id)) { bioSet(null); }   // staat niet meer op de server
    const on = !!bioGet();
    if (!bioBox.isConnected && !bioBox.parentNode) return;
    const err2 = h('p', { class: 'err', role: 'alert' });
    const rows = [h('h4', { class: 'plans-sec', text: _t('Vingerafdruk of gezicht') })];
    if (!yes) {
      rows.push(h('p', { class: 'hint', text: on ? _t('Staat aan, maar dit apparaat of deze browser ondersteunt het nu niet. Gebruik je pincode.') : _t('Dit apparaat of deze browser ondersteunt geen vingerafdruk of gezicht (Touch ID, Face ID, Windows Hello). Je pincode blijft werken.') }));
    } else if (!on) {
      const pin = pinField(_t('Je pincode'), { placeholder: _t('Je pincode') });
      const en = h('button', { class: 'glow', type: 'button' }, h('span', { html: BIO_IC }), _t('Aanzetten op dit apparaat'));
      const doEnable = async () => {
        err2.textContent = '';
        if (!pin.value) { err2.textContent = _t('Vul eerst je pincode in.'); pin.focus(); return; }
        en.disabled = true;
        try { await bioEnable(pin.value); toast(_t('Vingerafdruk of gezicht staat aan op dit apparaat.')); paintBio(); }
        catch (e) { err2.textContent = bioCancelled(e) ? _t('Geannuleerd: er is niets aangezet.') : fbErr(e); en.disabled = false; }
      };
      en.addEventListener('click', doEnable);
      pin.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') doEnable(); });
      rows.push(h('p', { class: 'hint', text: _t('Open Admin dan met je vingerafdruk of gezicht in plaats van je pincode. Dit geldt alleen voor dit apparaat en deze browser; je pincode blijft altijd werken.') }), pin, err2, en);
    } else {
      const off = h('button', { class: 'ghost', type: 'button', text: _t('Uitzetten op dit apparaat') });
      off.addEventListener('click', async () => {
        off.disabled = true;
        try { await pbCall('/api/mod-pin', { action: 'device-remove', id: bioGet().id }); bioSet(null); toast(_t('Vingerafdruk of gezicht staat uit op dit apparaat.')); paintBio(); }
        catch (e) { err2.textContent = fbErr(e); off.disabled = false; }
      });
      rows.push(h('p', { class: 'pin-on', text: _t('Staat aan op dit apparaat.') }), err2, off);
    }
    if (devices && devices.length) {
      rows.push(h('h4', { class: 'plans-sec', text: _t('Apparaten met vingerafdruk of gezicht') }),
        ...devices.map(d => h('div', { class: 'row pin-dev' },
          h('span', { class: 'item-text' }, h('b', { text: _x(d.name) + (bioGet()?.id === d.id ? _t(' (dit apparaat)') : '') }), h('small', { text: _t('Aangezet op {0}', new Date(d.at).toLocaleDateString('nl-NL')) })),
          h('button', { class: 'ghost sm', type: 'button', text: _t('Uitzetten'), onclick: async (ev) => {
            ev.currentTarget.disabled = true;
            try { await pbCall('/api/mod-pin', { action: 'device-remove', id: d.id }); if (bioGet()?.id === d.id) bioSet(null); paintBio(); }
            catch (e) { toast(fbErr(e)); ev.currentTarget.disabled = false; }
          } }))));
    }
    bioBox.replaceChildren(...rows);
  };
  setTimeout(paintBio, 0);

  return h('div', { class: 'pin-form' },
    PIN.isDefault ? h('div', { class: 'pin-warn' }, h('b', { text: _t('Je gebruikt nog de standaardpincode.') }), h('small', { text: _t('Iedereen kent 123456. Kies hieronder een eigen pincode van minimaal 6 tekens (cijfers, letters of tekens).') })) : null,
    h('label', { class: 'lbl', text: _t('Oude pincode') }), o,
    h('label', { class: 'lbl', text: _t('Nieuwe pincode (minimaal 6 tekens)') }), n1,
    h('label', { class: 'lbl', text: _t('Nieuwe pincode nogmaals') }), n2,
    err, go,
    h('p', { class: 'hint', text: _t('Na 5 foute pogingen is je pincode 5 minuten geblokkeerd. Admin vergrendelt zichzelf zodra je het verlaat, uitlogt of de pagina ververst: je vult je pincode (of vingerafdruk) elke keer opnieuw in. Een nieuwe pincode zet vingerafdruk en gezicht op alle apparaten weer uit.') }),
    bioBox);
}

function renderAdmin() {
  if (pinLockedNow()) { renderPinGate(); return; }
  $('#app').removeAttribute('data-lock');
  const sec = ADM_SECS.find(x => x.id === NAV.admin) || ADM_SECS[0];
  const body = h('div', { class: 'adm-pane' });
  const search = h('input', { class: 'inp', type: 'search', placeholder: _t('Zoek op gebruikersnaam of user-ID…'), autocomplete: 'off', 'aria-label': _t('Zoek een gebruiker') });
  const fbBar = h('div', { class: 'fb-bar' },
    h('a', { class: 'glow sm fb-link', href: FIREBASE_OVERVIEW, target: '_blank', rel: 'noopener noreferrer', text: _t('Firebase-inlogaccounts ↗') }),
    h('small', { text: _t('Hier beheer je de inlogaccounts. De gegevens zelf staan in PocketBase.') }));
  const count = h('h4', { class: 'plans-sec' });
  const list = h('div', { class: 'pp-grid' });
  let dirty = false;

  const paintPeople = () => {
    const q = search.value.trim().toLowerCase();
    const rows = SUBS.list.filter(u => !q || String(u.username || '').toLowerCase().includes(q) || String(u.uid).toLowerCase().includes(q))
      .sort((a, b) => TIER_ORDER.indexOf(tierKey(b)) - TIER_ORDER.indexOf(tierKey(a)) || String(a.username).localeCompare(String(b.username)));
    count.textContent = _t('Mensen — {0}{1}', rows.length, q ? _t(' gevonden') : '');
    if (!SUBS.ready) list.replaceChildren(h('p', { class: 'hint', text: _t('Laden…') }));
    else if (!rows.length) list.replaceChildren(h('p', { class: 'hint', text: _t('Niemand gevonden.') }));
    else list.replaceChildren(...rows.slice(0, 100).map(subscriberRow),
      ...(rows.length > 100 ? [h('p', { class: 'hint', text: _t('De eerste 100 worden getoond. Gebruik het zoekveld om iemand te vinden.') })] : []));
  };
  search.addEventListener('input', paintPeople);

  const inField = () => body.contains(document.activeElement) && document.activeElement !== search && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const render = () => {
    if (sec.id === 'table' || sec.id === 'legal' || sec.id === 'streakr' || sec.id === 'sparks' || sec.id === 'intro' || sec.id === 'site' || sec.id === 'idd' || sec.id === 'lang' || sec.id === 'pin' || sec.id === 'plans' || sec.id === 'files' || sec.id === 'servers') return;
    if (sec.id === 'map' || sec.id === 'feed') return;
    if (sec.id === 'storage') { if (SUBS.ready) ADMT.paintStorage?.(); return; }
    if (sec.id === 'overview') { ADMT.paintOverview(); return; }
    if (sec.id === 'mod') { MODV.paint?.(); RPT.paint?.(); return; }
    if (inField()) { dirty = true; return; }   // niet opnieuw tekenen terwijl een moderator typt
    dirty = false;
    paintPeople();
  };
  body.addEventListener('focusout', () => setTimeout(() => { if (dirty && !inField()) render(); }, 0));

  if (sec.id === 'people') body.append(fbBar, search, count, list);
  else if (sec.id === 'legal') body.append(ADMT.buildLegalEditor());
  else if (sec.id === 'overview') body.append(ADMT.buildOverview((id) => { if (id === 'reports') { MODV.tab = 'reports'; id = 'mod'; } NAV.admin = id; renderSidebar(); showMain('main'); }));
  else if (sec.id === 'storage') body.append(ADMT.buildStorage({ bestanden: buildFilesOpslag }));
  else if (sec.id === 'mod') body.append(buildModPanel());
  else if (sec.id === 'streakr') body.append(STK.buildAdmin());
  else if (sec.id === 'sparks') body.append(buildSparksAllAdmin());
  else if (sec.id === 'map') body.append(buildMapAdmin());
  else if (sec.id === 'feed') body.append(FEED.buildAdmin());
  else if (sec.id === 'games') body.append(SPEL.buildAdmin());
  else if (sec.id === 'intro') body.append(buildIntroAdmin());
  else if (sec.id === 'plans') body.append(buildPlansAdmin());
  else if (sec.id === 'files') body.append(buildFilesAdmin());   // v2.1.0 pb174
  else if (sec.id === 'servers') body.append(buildServersAdmin());   // v2.2.0 pb178
  else if (sec.id === 'site') body.append(buildSiteAdmin());
  else if (sec.id === 'idd') body.append(buildIddAdmin(), ...Object.keys(GRAPJES).map(buildGrapAdmin));
  else if (sec.id === 'lang') body.append(LUI.reports());
  else if (sec.id === 'pin') body.append(buildPinPanel());
  else body.append(buildFeatureEditor(() => renderAdmin()));

  if (sec.id !== 'mod') { stopRptPanel(); clearInterval(MODV.tick); MODV.top = null; }
  A.adminView = { render };
  $('#main').replaceChildren(h('div', { class: 'pane adminpg' }, pageHead(sec.title, sec.sub), body));
  syncSubsWatch();
  render();
}

/* Admin -> Video (pb161): status, cijfers (wie hem zag), instellen en opnieuw tonen. */
const INTRO_IC = { play: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>'),
  set: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  redo: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>') };
function buildIntroAdmin() {
  const box = h('div', { class: 'adm-cards intro-adm2' });
  let cur = { enabled: false, url: '', rev: 0 }, saving = false, loaded = false, stats = null, statsErr = false;
  const loadStats = async () => {
    if (!spaPb()) return;
    try { stats = await pbCall('/api/intro', { action: 'stats' }); statsErr = false; } catch { statsErr = true; }
    paint();
  };
  const save = async (next, msg) => {
    if (saving) return; saving = true; paint();
    try {
      await setDoc(doc(db, 'config', 'intro'), { enabled: next.enabled, url: next.url, rev: next.rev, updatedAt: serverTimestamp(), by: S.me.uid });
      cur = next; toast(msg);
    } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
    saving = false; paint(); loadStats();
  };
  const ago = (ms) => fmtWhen({ toDate: () => new Date(ms) });
  const paint = () => {
    const live = cur.enabled && introUrlOk(cur.url);
    const state = !loaded ? ['Laden…', ''] : live ? ['Aan', 'on'] : cur.url ? ['Uit', 'off'] : ['Geen video', 'off'];
    const pill = h('span', { class: 'intro-pill ' + state[1], text: state[0] });

    // 1. status en cijfers
    const tiles = [];
    if (spaPb() && stats && !statsErr) {
      const pct = stats.accounts ? Math.round(stats.seen / stats.accounts * 100) : 0;
      const tile = (n, t, d, tone) => h('div', { class: 'ov-tile ' + tone }, h('b', { text: String(n) }), h('span', { text: t }), h('small', { text: d }));
      tiles.push(h('div', { class: 'ov-tiles intro-tiles' },
        tile(stats.seen, 'Hebben hem gezien', stats.accounts ? `${pct}% van ${stats.accounts} accounts` : 'deze video', 'ok'),
        tile(Math.max(0, stats.accounts - stats.seen), 'Nog niet gezien', live ? 'krijgen hem bij hun volgende bezoek' : 'video staat uit', live ? 'warn' : ''),
        tile(stats.ever, 'Ooit een video gezien', 'ook een eerdere link of versie', '')));
      tiles.push(h('div', { class: 'intro-bar', role: 'img', 'aria-label': `${pct}% heeft de video gezien` }, h('i', { style: `width:${pct}%` })));
      if (stats.recent?.length) tiles.push(h('div', { class: 'intro-recent' }, h('small', { text: 'Laatst bekeken door' }),
        h('div', { class: 'intro-ppl' }, ...stats.recent.map(p => h('span', { class: 'intro-p' }, avatar(p.uid, p.name, 22, true), h('b', { text: p.name }), h('small', { text: ago(p.at) }))))));
    } else if (spaPb() && statsErr) tiles.push(h('p', { class: 'hint', text: 'De cijfers konden niet geladen worden. Staat de nieuwste serverversie erop?' }));
    else if (spaPb() && loaded) tiles.push(h('p', { class: 'hint', text: 'Cijfers laden…' }));
    const statusCard = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: INTRO_IC.play }),
        h('span', { class: 'item-text' }, h('b', { text: 'Welkomstvideo' }), h('small', { text: live ? 'Wie hem nog niet zag, krijgt hem één keer te zien.' : 'Niemand krijgt nu een video te zien.' })), pill),
      ...(cur.url ? [h('div', { class: 'intro-cur' }, h('small', { text: 'Huidige link' }), h('a', { href: cur.url, target: '_blank', rel: 'noopener noreferrer', text: cur.url }),
        h('small', { class: 'intro-ver', text: `versie ${cur.rev + 1}` }))] : []),
      ...tiles);

    // 2. instellen
    const cb = h('input', { type: 'checkbox' }); cb.checked = cur.enabled; cb.disabled = saving || !loaded;
    const url = h('input', { class: 'inp', type: 'url', maxlength: 290, placeholder: 'https://… (leeg laten = geen video)', autocomplete: 'off', 'aria-label': 'Link naar de video' }); url.value = cur.url; url.disabled = saving || !loaded;
    const sub = h('small');
    const go = h('button', { class: 'glow', type: 'button', text: saving ? 'Opslaan…' : 'Opslaan', disabled: saving || !loaded });
    const subText = () => {
      const u = url.value.trim();
      sub.textContent = !u ? 'Geen link ingevuld: niemand krijgt een video te zien.' : cb.checked ? 'Aan: iedereen die hem nog niet zag, krijgt hem te zien.' : 'Uit: niemand krijgt de video te zien.';
      go.disabled = saving || !loaded || (cb.checked === cur.enabled && u === cur.url);
    };
    cb.addEventListener('change', subText); url.addEventListener('input', subText); subText();
    const bad = (u) => u !== '' && !introUrlOk(u);
    go.onclick = () => {
      const u = url.value.trim();
      if (bad(u)) { toast('De link moet met https:// beginnen.'); return; }
      // Geen link = geen video: dan staat hij ook uit, en niemand krijgt iets te zien.
      const on = cb.checked && u !== '';
      save({ enabled: on, url: u, rev: cur.rev }, !u ? 'Opgeslagen. Geen link: niemand krijgt een video.' : u !== cur.url && on ? 'Opgeslagen. Nieuwe link: iedereen ziet de video opnieuw.' : 'Opgeslagen.');
    };
    const prev = h('button', { class: 'ghost', type: 'button', text: 'Voorbeeld bekijken', onclick: () => { const u = url.value.trim(); if (!introUrlOk(u)) { toast('Vul eerst een geldige https-link in.'); return; } openIntro(u, true); } });
    const setCard = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: INTRO_IC.set }),
        h('span', { class: 'item-text' }, h('b', { text: 'Instellen' }), h('small', { text: 'Verander je de link, dan zien ook mensen die de vorige al zagen de nieuwe.' }))),
      h('label', { class: 'up-check rs-opt' }, cb, h('span', { class: 'item-text' }, h('b', { text: 'Video tonen aan wie hem nog niet zag' }), sub)),
      h('label', { class: 'intro-lbl' }, h('small', { text: 'Link naar de video' }), url),
      h('div', { class: 'intro-acts' }, go, prev));

    // 3. opnieuw tonen
    const again = h('button', { class: 'ghost', type: 'button', text: 'Opnieuw tonen aan iedereen', disabled: saving || !loaded || !live,
      onclick: async () => { if (!await zeker('Iedereen, ook wie de video al zag, krijgt hem bij het volgende bezoek nog een keer te zien. Doorgaan?')) return; save({ ...cur, rev: cur.rev + 1 }, 'Klaar: iedereen ziet de video opnieuw.'); } });
    const againCard = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: INTRO_IC.redo }),
        h('span', { class: 'item-text' }, h('b', { text: 'Opnieuw tonen' }), h('small', { text: 'Video aangepast maar de link is hetzelfde gebleven? Laat hem dan iedereen nog een keer zien.' }))),
      h('div', { class: 'intro-acts' }, again),
      h('p', { class: 'hint intro-note', text: 'Wat iemand zag, wordt per account op de server onthouden: ook op een ander apparaat of na het wissen van de browser ziet hij hem niet nog eens. Bezoekers die nog niet ingelogd zijn: per browser, en bij het inloggen gaat dat mee naar hun account.' }));
    box.replaceChildren(statusCard, setCard, againCard);
  };
  paint();
  getDoc(doc(db, 'config', 'intro')).then(s => { if (s.exists()) { const d = s.data(); cur = { enabled: d.enabled === true, url: String(d.url || ''), rev: Math.max(0, Math.floor(Number(d.rev) || 0)) }; } loaded = true; paint(); })
    .catch(() => { loaded = true; paint(); });
  loadStats();
  return box;
}

/* v1.0 pb59: Admin -> Downloads. Links die de homepage (index.html) voor de knoppen Windows en macOS gebruikt. Opslag: config/site { windowsUrl, macUrl, version } */
function buildSiteAdmin() {
  const box = h('div', { class: 'panel intro-adm' });
  let cur = { windowsUrl: '', macUrl: '', version: '' }, saving = false, loaded = false;
  const urlOk = (u) => u === '' || /^https:\/\/[^\s"'<>]{4,390}$/.test(u);
  const save = async (next) => {
    if (saving) return; saving = true; paint();
    try {
      await setDoc(doc(db, 'config', 'site'), { windowsUrl: next.windowsUrl, macUrl: next.macUrl, version: next.version, updatedAt: serverTimestamp(), by: S.me.uid });
      cur = next; toast('Opgeslagen. De homepage gebruikt de nieuwe links meteen (of binnen een minuut).');
    } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
    saving = false; paint();
  };
  const paint = () => {
    const mk = (label, key, ph) => {
      const inp = h('input', { class: 'inp', type: 'url', maxlength: 400, placeholder: ph, autocomplete: 'off', 'aria-label': label }); inp.value = cur[key]; inp.disabled = saving || !loaded;
      return { inp, row: h('label', { class: 'intro-lbl' }, h('small', { text: label }), inp) };
    };
    const win = mk('Link voor Windows', 'windowsUrl', 'https://… (leeg = Binnenkort beschikbaar)');
    const mac = mk('Link voor macOS', 'macUrl', 'https://… (leeg = Binnenkort beschikbaar)');
    const ver = h('input', { class: 'inp', type: 'text', maxlength: 40, placeholder: 'bijv. 1.0.0 (mag leeg)', autocomplete: 'off', 'aria-label': 'Versie van de desktopapp' }); ver.value = cur.version; ver.disabled = saving || !loaded;
    const go = h('button', { class: 'glow', type: 'button', text: 'Opslaan', disabled: saving || !loaded });
    go.onclick = () => {
      const w = win.inp.value.trim(), m = mac.inp.value.trim();
      if (!urlOk(w) || !urlOk(m)) { toast('Een link moet met https:// beginnen.'); return; }
      save({ windowsUrl: w, macUrl: m, version: ver.value.trim().slice(0, 40) });
    };
    const open = h('a', { class: 'ghost', href: './', target: '_blank', rel: 'noopener', text: 'Homepage bekijken' });
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Dit zijn de downloadknoppen op de homepage. Een gewone link naar het bestand werkt het best (bijv. de “Releases”-pagina van je GitHub-repo of een direct .exe/.dmg-bestand).' }),
      win.row, mac.row,
      h('label', { class: 'intro-lbl' }, h('small', { text: 'Versie (staat onder de knoppen)' }), ver),
      h('div', { class: 'intro-acts' }, go, open),
      h('p', { class: 'hint', text: 'Telefoon, tablet en Chromebook gebruiken de webversie (/web); daar is geen link voor nodig.' }));
  };
  paint();
  getDoc(doc(db, 'config', 'site')).then(s => { if (s.exists()) { const d = s.data(); cur = { windowsUrl: String(d.windowsUrl || ''), macUrl: String(d.macUrl || ''), version: String(d.version || '') }; } loaded = true; paint(); })
    .catch(() => { loaded = true; paint(); });
  return box;
}

/* pb322: Admin -> Grapjes. Opslag: config/idd { mode: off | mods | all, user, word }; de server bepaalt wie en welk woord */
function buildIddAdmin() {
  const box = h('div', { class: 'adm-card idd-adm' }); let saving = false;
  const KEUS = [['off', 'Uit', 'Niemand ziet het.'], ['mods', 'Alleen moderators', 'Alleen moderators zien het ventje.'], ['all', 'Iedereen', 'Iedereen die het gesprek open heeft ziet het ventje.']];
  const save = async (mode) => {
    if (saving || mode === IDD.mode) return; saving = true; paint();
    try { const r = await pbCall('/api/idd-config', { mode }); setIdd(r?.data || { ...IDD, mode }); toast('Opgeslagen.'); } catch (e) { toast(e?.status === 404 ? 'Zet eerst server-update pb322 op de server.' : e?.message || 'Opslaan mislukt.'); }
    saving = false; paint();
  };
  const paint = () => {
    const wat = IDD.user ? `Typt ${IDD.user} het woord “${IDD.word}” in een gesprek dat open staat, dan springt er een getekend ventje in beeld dat met zijn vinger “niet doen” zwaait, met grappige geluidjes.` : 'Zet eerst server-update pb322 op de server.';
    box.replaceChildren(h('h3', { text: 'Niet doen!' }), h('p', { class: 'hint', text: wat }),
      h('div', { class: 'seg seg3', role: 'radiogroup', 'aria-label': 'Wie ziet het ventje?' }, KEUS.map(([k, t]) => h('button', { type: 'button', role: 'radio', class: IDD.mode === k ? 'active' : '', 'aria-checked': String(IDD.mode === k), disabled: saving || !IDD.user, text: t, onclick: () => save(k) }))),
      h('p', { class: 'hint', text: KEUS.find(([k]) => k === IDD.mode)[2] }),
      h('div', { class: 'intro-acts' }, h('button', { class: 'ghost', type: 'button', text: 'Voorbeeld bekijken', onclick: iddShow })));
  };
  IDD.subs.clear(); GRAP.subs.clear(); IDD.subs.add(() => { if (box.isConnected) paint(); }); paint(); return box;
}
function buildGrapAdmin(k) {   // pb323: per grapje dezelfde keuze
  const box = h('div', { class: 'adm-card idd-adm', 'data-grap': k }), g = GRAPJES[k]; let saving = false;
  const save = async (mode) => {
    if (saving || mode === GRAP.mode[k]) return; saving = true; paint();
    try { const r = await pbCall('/api/grap-config', { key: k, mode }); setGrap(r?.data || { ...GRAP.mode, [k]: mode }); toast('Opgeslagen.'); } catch (e) { toast(e?.status === 404 ? `Zet eerst server-update pb${g.pb || 323} op de server.` : e?.message || 'Opslaan mislukt.'); }
    saving = false; paint();
  };
  const paint = () => box.replaceChildren(h('h3', { text: g.titel }), h('p', { class: 'hint', text: g.uitleg }),
    h('div', { class: 'seg seg3', role: 'radiogroup', 'aria-label': 'Voor wie werkt dit grapje?' }, [['off', 'Uit'], ['mods', 'Alleen moderators'], ['all', 'Iedereen']].map(([m, t]) => h('button', { type: 'button', role: 'radio', class: GRAP.mode[k] === m ? 'active' : '', 'aria-checked': String(GRAP.mode[k] === m), disabled: saving || !GRAP.heeft?.has(k), text: t, onclick: () => save(m) }))),
    ...(GRAP.heeft?.has(k) ? [] : [h('p', { class: 'hint', text: `Zet eerst server-update pb${g.pb || 323} op de server.` })]),
    h('div', { class: 'intro-acts' }, h('button', { class: 'ghost', type: 'button', text: 'Voorbeeld bekijken', onclick: () => { wek(); grapStart(k, true); } })));
  GRAP.subs.add(() => { if (box.isConnected) paint(); }); paint(); return box;
}

  return { renderAdmin };
}
