import { _t } from './i18n.js?v=1.0.109';
/* =====================  Sparks -> Giveaways (v2.2.280): het grote toneel  =====================
   Eén giveaway staat groot op het toneel: een getekend cadeau dat openspringt, met de prijzen die eruit zweven. Is de prijs nog geheim, dan blijft de doos dicht en schudt hij.
   Lopen er meer, dan staan ze eronder als kleine cadeaus; klik er een aan en die komt op het toneel. Afgelopen giveaways worden een muur met winnaars.
   Het toneel blijft bij het verversen staan (anders springt het cadeau steeds opnieuw open); alleen de klok, de lootjes en de knop veranderen.
   De gegevens en acties staan in app.js (GVA, gvaAct); alles komt van POST /api/giveaways. */

const kl = (p, w) => `color-mix(in srgb,var(--q) ${p}%,${w})`;
const stip = [[34, 58], [62, 96], [30, 112], [176, 50], [196, 88], [166, 112], [78, 46], [148, 78]].map(([x, y], i) => i % 2 ? `<circle cx="${x}" cy="${y}" r="5"/>` : `<path d="m${x} ${y - 8} 2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z"/>`).join('');
const svg = (vb, s) => `<svg viewBox="${vb}" aria-hidden="true">${s}</svg>`;
const DOOS = svg('0 0 220 130', `<path d="M4 20h212l-8 96q-1 12-13 12H25q-12 0-13-12z" style="fill:${kl(86, '#fff')}"/><path d="M150 20h66l-8 96q-1 12-13 12h-60z" style="fill:${kl(82, '#1b0630')}" opacity=".45"/><g fill="#fff" opacity=".45">${stip}</g><path d="M92 20h36v108H92z" fill="#ffc83d"/><path d="M92 20h9v108h-9z" fill="#ffe59a"/><path d="M4 20h212l-1 12H5z" fill="#1b0630" opacity=".18"/>`);
const ACHTER = svg('0 0 220 130', `<path d="M4 8h212v14H4z" style="fill:${kl(45, '#12041f')}"/>`);
const DEKSEL = svg('0 -56 244 106', `<rect x="2" y="2" width="240" height="38" rx="11" style="fill:${kl(72, '#fff')}"/><path d="M160 2h71q11 0 11 11v16q0 11-11 11h-71z" style="fill:${kl(84, '#1b0630')}" opacity=".35"/><rect x="102" y="2" width="40" height="38" fill="#ffc83d"/><rect x="102" y="2" width="10" height="38" fill="#ffe59a"/><path d="M14 10h70" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/><g stroke="#d98c14" stroke-width="4" stroke-linejoin="round" fill="#ffc83d"><path d="M118 0C78 14 44 2 48-24s42-30 70 24z"/><path d="M126 0c40 14 74 2 70-24s-42-30-70 24z"/></g><path d="M108-6C86 0 68-6 70-18s20-12 38 12zM136-6c22 6 40 0 38-12s-20-12-38 12z" fill="#e59a1c"/><rect x="106" y="-14" width="32" height="26" rx="10" fill="#ffe59a" stroke="#d98c14" stroke-width="4"/>`);
export const CADEAU = { DOOS, DEKSEL };
const GROND = '<svg class="gw-grond" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 38C160 2 300 20 470 22s330-28 530 12v66H0z" fill="#fff" opacity=".3"/><path d="M0 60C200 22 340 42 520 40s300-14 480 10v50H0z" fill="#f2f5ff"/></svg>';
const kroon = (a, b, c) => svg('0 0 120 110', `<path d="M14 34 38 56 60 14l22 42 24-22-9 58H23z" fill="${a}" stroke="${b}" stroke-width="5" stroke-linejoin="round"/><path d="M23 80h74l-2 12H25z" fill="${c}"/><circle cx="14" cy="32" r="8" fill="#ff6fae"/><circle cx="60" cy="13" r="9" fill="#6fd6ff"/><circle cx="106" cy="32" r="8" fill="#ff6fae"/><path d="m36 60 10 8" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><circle cx="60" cy="68" r="7" fill="#ff5a7a"/>`);
const TEK = {
  prime: kroon('#ffc93f', '#c9801a', '#ff9f2e'),
  plus: svg('0 0 110 110', '<path d="m55 6 15 31 34 5-25 24 6 34-30-16-30 16 6-34L6 42l34-5z" fill="#6db8ff" stroke="#2566c9" stroke-width="5" stroke-linejoin="round"/><path d="M55 40v32M39 56h32" stroke="#fff" stroke-width="9" stroke-linecap="round"/>'),
  sparks: svg('0 0 110 110', '<path d="M55 5c5 32 18 45 50 50-32 5-45 18-50 50-5-32-18-45-50-50 32-5 45-18 50-50z" fill="#ffd95e" stroke="#e08a1d" stroke-width="5" stroke-linejoin="round"/><path d="M55 27c3 17 10 25 28 28-18 3-25 10-28 28-3-18-10-25-28-28 18-3 25-11 28-28z" fill="#fff6d2"/>')
};
// waar de prijzen zweven: [breedte, x, y, draai, diepte]; de eerste is de hoofdprijs
const PLEK = [[132, 0, -14, 0, 16], [100, -112, 12, -9, 30], [100, 116, -6, 9, 30], [78, -98, -88, -13, 40], [78, 104, -96, 12, 40]];
const beker = svg('0 0 24 24', '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 15v5M8 20h8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');

export function createGiveaways(D) {
  const { h, I, S, GVA, GVA_KIND, TIERS, nlNum, spaPb, spaWhen, qstLeft, gvaReward, gvaAct, gvaLoad, gvaPing, gvaCelebrate, shopArt, shopCat, rarName, avatar, dlgOpen } = D;
  const stil = () => document.documentElement.dataset.perf === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const p2 = (n) => String(n).padStart(2, '0'), dgn = (n) => n + (n === 1 ? _t(' dag') : _t(' dagen'));
  const lootjes = (n) => n === 1 ? _t('1 lootje') : _t('{0} lootjes', nlNum(n));
  // een heel lichte kleur maken we donkerder, anders is de witte tekst op het toneel niet te lezen
  const kleur = (c) => { if (!/^#[0-9a-f]{6}$/i.test(c || '')) return '#e8418f'; const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), l = (v[0] * .299 + v[1] * .587 + v[2] * .114) / 255; return l <= .58 ? c : `rgb(${v.map(x => Math.round(x * .58 / l)).join(' ')})`; };
  const lab = (ic, t, x, klik) => h(klik ? 'button' : 'span', { class: 'gw-lab' + (x || ''), type: klik ? 'button' : null, title: klik ? _t('Bekijk {0}', t) : t, onclick: klik || null }, h('span', { class: 'mk-ic', html: ic }), h('span', { text: t }));
  let kies = '', alles = false;

  /* ---------- het cadeau ---------- */
  const prijsArt = (r) => r?.kind === 'item' && r.info ? h('span', { class: 'gw-item rar-' + r.info.rarity }, shopArt(r.info)) : h('span', { class: 'gw-tek', html: TEK[r?.kind] || TEK.sparks });
  function prijs(p, i, g) {
    const [w, x, y, r, d] = PLEK[i], t = gvaReward(p.reward);
    return h('button', { class: 'gw-prijs', type: 'button', title: _t('Bekijk {0}', t), 'aria-label': _t('Bekijk {0}', t), onclick: () => groot(p, g), style: `--w:${w}px;--x:${x}px;--y:${y}px;--r:${r}deg;--d:${d};--i:${i};--dl:-${(i * 1.3).toFixed(1)}s` }, h('span', { class: 'gw-zw' }, prijsArt(p.reward)));
  }
  // klik op een prijs: eerst groot bekijken; vandaar kun je naar de preview (Terug brengt je weer hier)
  function groot(p, g) {
    const r = p.reward, it = r?.kind === 'item' ? r.info : null, art = it ? shopArt(it, true) : h('div', { class: 'gw-grootart', style: '--q:' + kleur(g.color), html: TEK[r?.kind] || TEK.sparks }), pv = it && D.preview(it, () => groot(p, g));
    D.openDialog(h('div', { class: 'shop-pv gw-groot' + (it ? ' rar-' + it.rarity : '') }, art,
      it ? h('div', { class: 'shop-pv-top' }, D.rarTag(it.rarity), h('span', { class: 'shop-cat', text: shopCat(it.category).t })) : null,
      h('h3', { text: it ? D.shT(it) : gvaReward(r) }), it?.description ? h('p', { class: 'sub', text: D.shT(it, 'description') }) : null,
      h('p', { class: 'hint', text: g.name + ' · ' + (g.mode === 'all' ? _t('Iedereen die meedoet wint') : _t('{0}x te winnen', p.count)) })),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: _t('Sluiten'), onclick: D.closeDialog }), pv ? h('button', { class: 'glow', type: 'button', text: _t('Preview'), title: _t('Bekijk hoe het er echt uitziet in Infinitum (alleen voor jou)'), onclick: pv }) : null));
  }
  function toneel(g) {
    const dicht = !g || !g.revealed, el = h('div', { class: 'gw-mid nw' + (dicht ? ' dicht' : '') });
    const conf = dicht ? null : h('span', { class: 'gw-knal', 'aria-hidden': 'true' }, ...Array.from({ length: 20 }, (_, i) => h('i', { style: `--k:${['#ffc83d', '#ff7ad1', '#6fd6ff', '#fff'][i % 4]};--x:${Math.round(Math.cos(i * .33 + 3.1) * (110 + i * 9 % 70))}px;--y:${-90 - (i * 47) % 130}px;--r:${i * 70}deg` })));
    const opnieuw = () => { el.classList.remove('nw'); void el.offsetWidth; el.classList.add('nw'); };
    el.append(...[h('div', { class: 'gw-gloed' }), h('div', { class: 'gw-grondv', html: GROND }),
      h('div', { class: 'gw-cad' }, h('div', { class: 'gw-kan' }, h('span', { class: 'gw-achter', html: ACHTER }),
        ...(dicht ? [] : g.prizes.slice(0, PLEK.length).map((p, i) => prijs(p, i, g)).reverse()), conf,
        h('button', { class: 'gw-voor', type: 'button', html: DOOS, 'aria-label': dicht ? _t('Schud het cadeau') : _t('Open het cadeau nog een keer'), onclick: opnieuw }), h('span', { class: 'gw-deksel', html: DEKSEL })))].filter(Boolean));
    return el;
  }
  const lucht = (dicht) => [dicht ? null : h('div', { class: 'gw-stralen', 'aria-hidden': 'true' }), h('div', { class: 'gw-sneeuw', 'aria-hidden': 'true' }, ...Array.from({ length: 30 }, (_, i) => h('i', { style: `--l:${(i * 37.3) % 100}%;--m:${3 + (i * 7) % 6}px;--o:${(.35 + (i % 5) * .12).toFixed(2)};--t:${10 + (i * 5) % 9}s;--d:-${((i * 3.7) % 18).toFixed(1)}s` })))].filter(Boolean);
  const muis = (el) => {
    const zet = (x, y) => { el.style.setProperty('--mx', x); el.style.setProperty('--my', y); };
    el.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || stil()) return; const r = el.getBoundingClientRect(); zet(((e.clientX - r.left) / r.width * 2 - 1).toFixed(3), ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3)); });
    el.addEventListener('pointerleave', () => zet(0, 0));
  };

  /* ---------- teksten ---------- */
  const naam = (g) => g.revealed ? gvaReward(g.prizes[0]?.reward) || g.name : g.prizes.length > 1 ? _t('Geheime prijzen') : _t('Geheime prijs');
  const onder = (g) => (g.revealed && g.prizes.length > 1 ? (g.prizes.length === 2 ? _t('en nog 1 prijs') : _t('en nog {0} prijzen', g.prizes.length - 1)) + ' · ' : '') + g.name;
  function labels(g, now) {
    const b = g.bonus || {}, w = g.who || {}, out = [];
    out.push(lab(beker, g.mode === 'all' ? _t('Iedereen die meedoet wint') : g.winners === 1 ? _t('1 winnaar') : _t('{0} winnaars', g.winners)), lab(I.users, g.entrants === 1 ? _t('1 doet mee') : _t('{0} doen mee', nlNum(g.entrants))));
    if (g.revealed && (g.prizes.length > 1 || (g.mode !== 'all' && g.prizes[0]?.count > 1))) for (const p of g.prizes) out.push(lab(I.gift, (g.mode !== 'all' ? p.count + 'x ' : '') + gvaReward(p.reward), ' prijs', () => groot(p, g)));
    if (!g.revealed) {
      if (g.reveal === 'at' && g.revealAt > now) out.push(lab(I.clock, _t('Onthulling: {0}', spaWhen(g.revealAt))));
      const gez = new Set(); for (const p of g.prizes) { const t = [p.kind === 'item' || !p.kind ? (p.category ? shopCat(p.category).t : p.kind ? _t('Item') : '') : GVA_KIND[p.kind], p.rarity ? rarName(p.rarity) : ''].filter(Boolean).join(' · '); if (t && !gez.has(t)) { gez.add(t); out.push(lab(I.gift, t, ' prijs')); } }
      if (g.hint) out.push(lab(I.bulb, _t('Tip: {0}', g.hint)));
    }
    if (g.mode !== 'all') {
      if (b.plus) out.push(lab(I.star, 'Plus +' + b.plus)); if (b.prime) out.push(lab(I.crown, 'Prime +' + b.prime));
      if (b.streak && b.streakDays) out.push(lab(I.ticket, _t('Streak {0}+ dagen +{1}', b.streakDays, b.streak)));
      if (b.invite) out.push(lab(I.userPlus, _t('Vriend uitnodigen +{0}', b.invite) + (b.inviteMax ? _t(' (max {0})', b.inviteMax) : '')));
      if (b.daily) out.push(lab(I.calendar, _t('Inchecken +{0}', b.daily) + (b.dailyMax ? _t(' (max {0})', b.dailyMax) : '')));
    }
    if (w.tiers?.length) out.push(lab(I.lock, _t('alleen {0}', w.tiers.map(t => TIERS[t]?.name || t).join(_t(' en ')))));
    if (w.minStreak) out.push(lab(I.lock, _t('streak van minstens {0}{1}', w.minStreak, (w.minStreak === 1 ? _t(' dag') : _t(' dagen')))));
    if (w.minDays) out.push(lab(I.lock, _t('account minstens {0}{1} oud', w.minDays, (w.minDays === 1 ? _t(' dag') : _t(' dagen')))));
    if (g.claimDays) out.push(lab(I.clock, _t('Gewonnen? Kom binnen {0} online', dgn(g.claimDays))));
    return out;
  }
  const lot = (k, x) => h('span', { class: 'gw-lot' + (x || ''), style: `--r:${[-7, 4, -2, 6, -5, 3][k % 6]}deg`, 'aria-hidden': 'true', text: '№' + (k + 1) });
  function doe(g, nieuw) {
    if (g.status === 'soon') return [h('b', { class: 'gw-ok', text: _t('Meedoen kan zodra hij begint') })];
    if (g.status === 'drawing') return [h('b', { class: 'gw-ok', text: _t('De winnaars worden nu getrokken…') })];
    if (!g.joined) return g.block ? [h('p', { class: 'gw-blok' }, h('span', { class: 'mk-ic', html: I.lock }), g.block)]
      : [h('button', { class: 'gw-knop', type: 'button', disabled: GVA.busy, text: _t('Doe gratis mee'), onclick: (e) => mee(e.currentTarget, { action: 'join', id: g.id }, _t('Je doet mee! Succes.')) })];
    const b = g.bonus || {}, n = g.tickets || 1, zien = Math.min(5, n), uit = [];
    uit.push(g.mode === 'all' ? h('b', { class: 'gw-ok' }, h('span', { class: 'mk-ic', html: I.check }), _t('Je doet mee')) : h('div', { class: 'gw-loten', title: _t('Hoe meer lootjes, hoe groter je kans') }, ...Array.from({ length: zien }, (_, k) => lot(n - zien + k, nieuw && k === zien - 1 ? ' nieuw' : '')), h('b', { text: lootjes(n) })));
    if (b.daily && g.mode !== 'all') { const vol = b.dailyMax && g.checkins * b.daily >= b.dailyMax; uit.push(h('button', { class: 'gw-knop', type: 'button', disabled: GVA.busy || g.checkedToday || vol, text: g.checkedToday ? _t('Vandaag ingecheckt') : vol ? _t('Maximum bereikt') : b.daily === 1 ? _t('Inchecken: +1 lootje') : _t('Inchecken: +{0} lootjes', b.daily), onclick: (e) => mee(e.currentTarget, { action: 'checkin', id: g.id }, b.daily === 1 ? _t('Ingecheckt: +1 lootje.') : _t('Ingecheckt: +{0} lootjes.', b.daily)) })); }
    else if (g.mode !== 'all') uit.push(h('b', { class: 'gw-ok' }, h('span', { class: 'mk-ic', html: I.check }), _t('Je doet mee')));
    return uit;
  }

  /* ---------- meedoen: er vliegt een lootje de doos in ---------- */
  let el = null, vers = '';
  async function mee(knop, body, tekst) {
    const kaart = knop.closest('.gw-kaart'), van = plek(knop, kaart), n = (GVA.data.giveaways.find(x => x.id === body.id)?.tickets || 0);
    vers = body.id; const r = await gvaAct(body, tekst); vers = '';
    if (!r || stil() || !kaart.isConnected) return;
    const doos = kaart.querySelector('.gw-voor'); if (!doos) return;
    const naar = plek(doos, kaart), x = naar.x, y = naar.y - naar.h / 2, v = lot(n, ' vlieg');
    v.style.cssText = `left:${van.x - 39}px;top:${van.y - 22}px;--r:0deg;--x:${x - van.x}px;--y:${y - van.y}px`; kaart.append(v);
    setTimeout(() => { v.remove(); const st = Array.from({ length: 14 }, (_, i) => h('span', { class: 'gw-ster', text: '✦', 'aria-hidden': 'true', style: `left:${x}px;top:${y}px;--x:${Math.cos(i * .45) * 130}px;--y:${Math.sin(i * .45) * 100}px` })); kaart.append(...st); setTimeout(() => st.forEach(s => s.remove()), 1000); }, 880);
  }
  // plek in de kaart, ook als de app is ingezoomd
  function plek(e, k) { const o = k.getBoundingClientRect(), z = o.width / (k.offsetWidth || 1) || 1, r = e.getBoundingClientRect(); return { x: (r.left + r.width / 2 - o.left) / z, y: (r.top + r.height / 2 - o.top) / z, h: r.height / z }; }

  /* ---------- klok ---------- */
  const klok = (at) => h('div', { class: 'gw-klok', 'data-at': String(at), role: 'timer' }, ...[_t('dagen'), _t('uur'), _t('min'), _t('sec')].map(t => h('span', {}, h('b'), h('small', { text: t }))));
  const tikKlok = (k) => { const s = Math.max(0, Math.floor((Number(k.dataset.at) - Date.now()) / 1000)); [Math.floor(s / 86400), p2(Math.floor(s % 86400 / 3600)), p2(Math.floor(s % 3600 / 60)), p2(s % 60)].forEach((v, i) => { const b = k.children[i].firstChild, t = String(v); if (b.textContent !== t) b.textContent = t; }); };

  /* ---------- winnaars ---------- */
  function winnaars(oud) {
    const uit = [], pech = [];
    const kaart = (o) => h(o.klik ? 'button' : 'div', { class: 'gw-w' + (o.ik ? ' ik' : ''), type: o.klik ? 'button' : null, onclick: o.klik || null, title: o.g.name + ' · ' + spaWhen(o.g.end) }, h('span', { class: 'gw-foto' }, o.foto, o.r ? h('span', { class: 'gw-pin' + (o.r.kind === 'item' ? ' it' : ''), html: o.r.kind === 'item' ? shopCat(o.r.info?.category).ic || I.gift : TEK[o.r.kind] || '' }) : null), h('b', { text: o.naam }), h('span', { text: o.prijs }), h('small', { text: o.g.name }));
    const ik = (g) => { const m = g.mine; return kaart({ g, ik: true, foto: avatar(S.me.uid, D.mijnNaam(), 64, true), r: g.prizes[g.mode === 'all' ? 0 : m.prize]?.reward, naam: _t('Jij!'), prijs: m.claimed ? m.got || '' : _t('Open de app opnieuw om je prijs te krijgen'), klik: m.claimed ? () => gvaCelebrate(g) : null }); };
    for (const g of oud) {
      const m = g.mine, won = m?.won && !m.lost;
      if (won) uit.push(ik(g));
      if (m?.lost) pech.push(_t('{0}: je kwam niet op tijd online, dus je prijs ging naar iemand anders.', g.name)); else if (m && !m.won) pech.push(_t('{0}: deze keer niet gewonnen. Volgende keer beter!', g.name));
      const res = g.results; if (!res) { if (!m) pech.push(_t('{0} is afgelopen.', g.name)); continue; }
      if (res.all != null) { const n = res.all - (won ? 1 : 0); if (n > 0) uit.push(kaart({ g, foto: h('span', { class: 'gw-groep', html: I.users }), r: g.prizes[0]?.reward, naam: n === 1 ? _t('1 winnaar') : _t('{0} winnaars', nlNum(n)), prijs: g.prizes.map(p => gvaReward(p.reward)).join(', ') })); else if (!won) pech.push(_t('{0}: er deed niemand mee.', g.name)); continue; }
      if (!res.winners.length) pech.push(_t('{0}: er deed niemand mee.', g.name));
      for (const w of res.winners) if (w.uid !== S.me?.uid || !won) uit.push(kaart({ g, foto: avatar(w.uid, w.name, 64, true), r: g.prizes[w.prize]?.reward, naam: w.name, prijs: gvaReward(g.prizes[w.prize]?.reward) }));
    }
    return { uit, pech };
  }

  function build() {
    const box = h('div', { class: 'qst mk qs gw' }); let shown = '', tel = 0; el = null;
    const kop = (sub) => h('div', {}, h('div', { class: 'mk-h' }, h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') }), h('h2', { text: _t('Giveaways') })), h('p', { class: 'qs-sub', text: sub }));
    const wacht = (t) => { el = null; box.replaceChildren(h('section', { class: 'panel qs-kop' }, kop(_t('Doe gratis mee en maak kans op iets moois.'))), h('p', { class: 'hint', text: t })); };
    const cijfer = (lbl) => { const b = h('b'), s = h('small', { text: lbl }), d = h('div', { class: 'qs-c' }, b, s); return { d, b, s }; };
    function frame() {
      const f = { nu: cijfer(''), lot: cijfer(''), trek: cijfer(_t('tot de trekking')), pod: h('div'), plank: h('div', { class: 'gw-plank' }), win: h('section', { class: 'gw-win' }), key: '' };
      box.replaceChildren(h('section', { class: 'panel qs-kop' }, h('div', { class: 'mk-glans', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), kop(_t('Doe gratis mee en maak kans op iets moois.')), h('div', { class: 'qs-cs' }, f.nu.d, f.lot.d, f.trek.d)), f.pod, f.plank, f.win);
      return f;
    }
    function podium(g, now) {
      const key = g ? [g.id, g.revealed, g.status, g.end, g.name].join('|') : 'leeg';
      if (key !== el.key) {
        el.key = key; el.lab = h('div', { class: 'gw-labs' }); el.doe = h('div', { class: 'gw-doe' });
        const dicht = !g || !g.revealed, at = g ? (g.status === 'soon' ? g.start : g.end) : 0;
        const k = h('article', { class: 'gw-kaart', style: '--q:' + kleur(g?.color) }, ...lucht(dicht),
          h('div', { class: 'gw-top' }, h('div', { class: 'gw-titel' }, h('h3', { text: g ? naam(g) : _t('Er loopt nu geen giveaway') }), h('p', { text: g ? onder(g) : _t('Bij een giveaway kun je gratis cosmetics, Sparks, Plus of Prime winnen. Kom later nog eens kijken.') })),
            g && g.status !== 'drawing' ? h('div', { class: 'gw-tijd' }, h('small', { text: g.status === 'soon' ? _t('Begint over') : _t('Trekking over') }), klok(at)) : null),
          toneel(g), h('div', { class: 'gw-voet' }, g ? h('div', { class: 'gw-balk' }, g.description ? h('p', { class: 'gw-desc', text: g.description }) : null, el.lab, el.doe) : null));
        muis(k); el.pod.replaceChildren(k);
      }
      if (!g) return;
      const lf = [...el.lab.children].indexOf(document.activeElement); el.lab.replaceChildren(...labels(g, now)); if (lf >= 0) el.lab.children[lf]?.focus?.({ preventScroll: true });
      const f = el.doe.contains(document.activeElement); el.doe.replaceChildren(...doe(g, vers === g.id && !GVA.busy)); if (f) el.doe.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      const kk = el.pod.querySelector('.gw-klok'); if (kk) tikKlok(kk);
    }
    function paint() {
      if (!spaPb()) return wacht(_t('Giveaways werken alleen met PocketBase.'));
      const d = GVA.data; if (!d) return wacht(GVA.err || _t('Laden…'));
      if (!el || !el.pod.isConnected && box.isConnected) el = frame();
      const now = Date.now(), list = d.giveaways || [], open = list.filter(g => g.status !== 'ended'), live = open.filter(g => g.status === 'live');
      const g = open.find(x => x.id === kies) || open[0] || null;   // de server zet de eerste die afloopt vooraan
      const lo = live.reduce((n, x) => n + (x.joined && x.mode !== 'all' ? x.tickets || 1 : 0), 0);
      el.nu.b.textContent = String(live.length); el.nu.s.textContent = live.length === 1 ? _t('loopt er nu') : _t('lopen er nu'); el.lot.b.textContent = nlNum(lo); el.lot.s.textContent = lo === 1 ? _t('lootje van jou') : _t('lootjes van jou');
      el.trek.d.hidden = !live.length; if (live.length) el.trek.b.textContent = qstLeft(Math.min(...live.map(x => x.end)) - now);
      podium(g, now);
      el.plank.hidden = open.length < 2;
      if (open.length > 1) { const act = el.plank.contains(document.activeElement) ? [...el.plank.children].indexOf(document.activeElement) : -1;
        el.plank.replaceChildren(...open.map(x => h('button', { type: 'button', class: 'gw-mini', style: '--q:' + kleur(x.color), 'aria-pressed': String(x === g), onclick: () => { kies = x.id; paint(); if (el.pod.getBoundingClientRect().top < 0) el.pod.scrollIntoView({ block: 'start', behavior: stil() ? 'auto' : 'smooth' }); } }, h('span', { class: 'gw-minic', 'aria-hidden': 'true' }, h('span', { html: DOOS }), h('span', { html: DEKSEL })), h('span', { class: 'gw-minit' }, h('b', { text: naam(x) }), h('small', { text: x.status === 'soon' ? _t('begint over {0}', qstLeft(x.start - now)) : x.status === 'drawing' ? _t('Wordt geloot') : _t('nog {0}', qstLeft(x.end - now)) }), x.joined ? h('small', { class: 'gw-mee' }, h('span', { class: 'mk-ic', html: I.check }), _t('Je doet mee')) : null))));
        if (act >= 0) el.plank.children[act]?.focus({ preventScroll: true }); }
      const w = winnaars(list.filter(x => x.status === 'ended')), max = 8, toon = alles ? w.uit : w.uit.slice(0, max);
      el.win.hidden = !w.uit.length && !w.pech.length;
      el.win.replaceChildren(...[h('h3', { class: 'gw-h', text: w.uit.length ? _t('Winnaars') : _t('Afgelopen') }), w.uit.length ? h('div', { class: 'gw-muur' }, ...toon) : null,
        w.uit.length > max ? h('button', { class: 'ghost sm gw-meer', type: 'button', text: alles ? _t('Toon minder') : _t('Toon alle {0} winnaars', w.uit.length), onclick: () => { alles = !alles; paint(); } }) : null, ...w.pech.map(t => h('p', { class: 'gw-pech', text: t }))].filter(Boolean));
      // een nieuwe prijs: meteen de onthulling (één keer per keer dat je de pagina opent)
      const fresh = list.find(x => x.mine?.claimed && !x.mine.seen);
      if (fresh && shown !== fresh.id) { shown = fresh.id; setTimeout(() => { if (box.isConnected && !dlgOpen()) gvaCelebrate(fresh); else shown = ''; }, 300); }
    }
    GVA.paint = paint; paint();
    if (!GVA.data || Date.now() - GVA.at > 15000) gvaLoad();
    gvaPing();
    // de klok loopt elke seconde; staat hij op 0, dan opnieuw laden
    const tik = setInterval(() => {
      if (!box.isConnected) return clearInterval(tik);
      box.querySelectorAll('.gw-klok').forEach(tikKlok);
      const nu = Date.now(), gs = GVA.data?.giveaways || [];
      const om = gs.some(g => (g.status === 'live' && g.end <= nu) || (g.status === 'soon' && g.start <= nu) || (g.status === 'drawing' && nu - GVA.at > 15000) || (!g.revealed && g.revealAt && g.revealAt <= nu));
      if (om && nu - GVA.at > 5000) gvaLoad(); else if (++tel % 60 === 0) paint();   // "nog 5 uur" en de cijfers
    }, 1000);
    return box;
  }
  return { build };
}
