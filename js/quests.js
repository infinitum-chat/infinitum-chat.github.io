import { _t, _x } from './i18n.js?v=1.0.130';
/* =====================  Sparks -> Quests (v2.2.279)  =====================
   Elke quest is een kaart die volloopt met water. Wat het dichtst bij klaar is, staat vooraan en is breder.
   Klik op een kaart voor de uitleg. Voltooide quests staan ingeklapt onderaan.
   De pagina wordt elke 30 seconden bijgewerkt (app.js questsSync): de kaarten blijven dan staan en alleen het water en de getallen veranderen.
   Net gehaald (`completed` van de server): de kaart loopt vol, er vliegen Sparks naar je saldo, en daarna gaat hij naar Voltooid. */

const VLAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z"/></svg>';
const PLEK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
const FEEST = 4200;   // zo lang blijft een net gehaalde quest nog vol in beeld

export function createQuests(D) {
  const { h, I, S, QST, QST_TYPES, qstAmt, qstUnit, qstLeft, nlNum, inviteLink, inviteCopy, ssnNow, spaPb } = D;
  // kleur en icoon per soort
  const SOORT = {
    call_time: ['#2fc27a', I.callIc], streak: ['#ff8a3d', VLAM], music_time: ['#ff5fb0', I.music], new_artists: ['#d957f0', I.mic], tracks_listened: ['#ff6680', I.music], invites: ['#d9952a', I.userPlus],
    place_arrivals: ['#22b8cf', PLEK], places_created: ['#14b8a6', I.compass], messages_sent: ['#9a6bff', I.comment], streakrs_sent: ['#ff7043', I.image], reactions: ['#d99a1f', I.smile], reaction_emoji: ['#d99a1f', I.smile],
    msg_char: ['#8b7bff', I.hash], game_time: ['#3d8bff', I.game], games_played: ['#2f9df4', I.game], game_together: ['#5b7cff', I.users], game_play: ['#3d8bff', I.game], feed_posts: ['#f0518f', I.image], feed_together: ['#c65bf0', I.users], tag_rounds: ['#ff6a5e', I.game], tag_wins: ['#e8a400', I.game], tag_tags: ['#ff6a5e', I.game], mm_flights: ['#2f9df4', I.game], mm_perfect: ['#e8a400', I.game], mm_fixed: ['#ff9a2e', I.game], quiz_played: ['#7c5cff', I.game], quiz_wins: ['#e8a400', I.game], quiz_right: ['#2fbf71', I.game]
  };
  const soort = (q) => SOORT[q.type] || ['#7c5cff', I.quests];
  const sparks = (n) => '✦ ' + nlNum(n), stil = () => document.documentElement.dataset.perf === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pctOf = (q) => q.done ? 100 : Math.max(0, Math.min(100, Math.floor(q.progress / q.target * 100)));
  const zet = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  let open = false;   // Voltooid uitgeklapt

  function build() {
    const box = h('div', { class: 'qst mk qs' }), cards = new Map(), feest = new Map();   // feest: quest-id -> tot wanneer
    const link = S.me ? inviteLink() : '';
    let el = null, saldo = null, teller = 0;

    const kop = (sub) => h('div', {}, h('div', { class: 'mk-h' }, h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': _t('Terug'), onclick: () => D.setView('list') }), h('h2', { text: _t('Quests') })), sub);
    const frame = () => {
      const c = (cls, lbl) => { const b = h('b'), s = h('small', { text: lbl || '' }), d = h('div', { class: 'qs-c ' + cls }, b, s); return { d, b, s }; };
      const f = { sub: h('p', { class: 'qs-sub' }), bal: c('bal', 'Sparks'), str: c('str'), fin: c('fin'), invS: h('small'), veld: h('input', { class: 'inp qs-link', readonly: true, value: link, 'aria-label': _t('Jouw uitnodigingslink'), hidden: true }) };
      const kopie = h('button', { class: 'glow sm', type: 'button', text: _t('Kopieer link'), onclick: async () => { f.veld.hidden = false; const ok = await inviteCopy(link, f.veld); f.veld.hidden = !!ok; if (ok) kopie.focus(); } });
      f.strip = h('div', { class: 'qs-strip' }); f.grid = h('div', { class: 'qs-grid' }); f.leeg = h('p', { class: 'mk-leeg' }); f.next = h('p', { class: 'hint qs-next' });
      f.klaarN = h('i'); f.klaarL = h('div', { class: 'qs-klaar-l', id: 'qsKlaar', hidden: !open });
      f.klaar = h('button', { class: 'qs-klaar', type: 'button', 'aria-expanded': String(open), 'aria-controls': 'qsKlaar', onclick: () => { open = !open; f.klaar.setAttribute('aria-expanded', String(open)); f.klaarL.hidden = !open; } }, h('span', { class: 'mk-ic', html: I.check }), h('b', { text: _t('Voltooid') }), f.klaarN, h('span', { class: 'mk-ic qs-pijl', html: I.down }));
      box.replaceChildren(h('section', { class: 'panel qs-kop' }, h('div', { class: 'mk-glans', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), kop(f.sub),
        h('div', { class: 'qs-cs' }, f.bal.d, f.str.d, f.fin.d, link ? h('div', { class: 'qs-c qs-inv' }, h('div', {}, h('strong', { text: _t('Nodig vrienden uit') }), f.invS), kopie, f.veld) : null)), f.strip, f.grid, f.leeg, f.next, f.klaar, f.klaarL);
      return f;
    };
    const wacht = (t) => { el = null; cards.clear(); box.replaceChildren(kop(h('p', { class: 'sub', text: _t('Haal quests en verdien Sparks.') })), h('p', { class: 'hint', text: t })); };

    /* ---------- een kaart ---------- */
    function maak(q) {
      const [kleur, ic] = soort(q), k = { chip: h('span', { class: 'qs-chip' }), loon: h('span', { class: 'qs-loon' }), pct: h('span', { class: 'qs-pct' }), tel: h('small', { class: 'qs-tel' }), tit: h('b', { class: 'qs-t' }), uit: h('span', { class: 'qs-uit', hidden: true }), water: h('span', { class: 'qs-water', 'aria-hidden': 'true', style: '--v:0' }, h('i'), h('i'), h('i')) };
      k.el = h('button', { class: 'qs-q', type: 'button', style: '--q:' + kleur, 'aria-expanded': 'false', onclick: () => { const o = k.uit.hidden; k.uit.hidden = !o; k.pct.hidden = o; k.el.classList.toggle('uit', o); k.el.setAttribute('aria-expanded', String(o)); } },
        k.water, h('span', { class: 'qs-top' }, h('span', { class: 'mk-ic qs-ic', html: ic }), k.chip, k.loon), k.pct, k.uit, k.tit, k.tel);
      return k;
    }
    function vul(k, q, now, namen) {
      const p = pctOf(q), t = QST_TYPES[q.type] || { label: q.type }, over = q.ends ? q.ends - now : 0;
      const wat = q.event ? _t('Event') : q.season ? _t('Season') : '', kort = !q.done && over > 0 && (q.event || over < 3 * 864e5) ? _t('nog {0}', qstLeft(over)) : '';
      zet(k.chip, [wat, kort].filter(Boolean).join(' · ')); k.chip.hidden = !k.chip.textContent; k.chip.classList.toggle('ev', !!q.event);
      k.loon.replaceChildren(...[q.baseReward ? h('s', { text: nlNum(q.baseReward) }) : null, sparks(q.reward)].filter(Boolean)); k.loon.title = q.baseReward ? _t('Dubbel door het event (normaal {0})', nlNum(q.baseReward)) : _t('Beloning');
      zet(k.pct, p + '%'); zet(k.tit, _x(q.title)); zet(k.tel, _t('{0} van {1} {2}', qstAmt(q, q.done ? q.target : Math.min(q.progress, q.target)), qstAmt(q, q.target), qstUnit(q)));
      k.uit.replaceChildren(h('span', { text: q.description ? _x(q.description) : t.label }), over > 0 && !q.done ? h('small', { text: (q.event ? namen(q.event) + ' · ' : '') + _t('nog {0}', qstLeft(over)) }) : '', q.door ? h('small', { text: _t('Bedacht door {0}', q.door) }) : '');
      k.water.style.setProperty('--v', p >= 100 ? 112 : p ? 5 + p * .8 : 0);
    }

    /* ---------- season en events: één smalle regel ---------- */
    const regel = (cls, ic, naam, uitleg, tijd, extra, kleur) => h('div', { class: 'qs-regel ' + cls, style: kleur ? '--r:' + kleur : null }, h('span', { class: 'mk-ic', html: ic }), h('div', { class: 'qs-regel-t' }, h('b', { text: naam }), h('small', { text: uitleg })), extra, h('span', { class: 'qs-tijd', text: tijd }));
    const season = (v, now) => {
      const vol = v.level >= v.max, pct = vol ? 100 : Math.max(0, Math.min(100, Math.round(((v.xp || 0) - v.level * (v.xpPerLevel || 1)) / (v.xpPerLevel || 1) * 100)));
      return regel('szn', I.season, v.name, v.soon ? _t('Straks geeft elke quest ook XP voor de season pass.') : v.live ? _t('Niveau {0} van {1}. Elke quest geeft ook XP.', v.level, v.max) : _t('Deze season is afgelopen.'), v.live ? _t('nog {0}', qstLeft(v.end - now)) : v.soon ? _t('begint over {0}', qstLeft(v.start - now)) : '',
        v.soon ? null : h('div', { class: 'qs-ssn' }, h('i', { class: 'qs-balk', style: '--v:' + pct + '%', 'aria-hidden': 'true' }), h('button', { class: (v.ready ? 'glow' : 'ghost') + ' sm', type: 'button', text: v.ready ? (v.ready === 1 ? _t('1 beloning ophalen') : _t('{0} beloningen ophalen', v.ready)) : _t('Naar de pass'), onclick: () => D.go('season') })), v.color);
    };
    const event = (v, now) => {
      const live = v.live || v.start <= now, dub = v.bonus === 'double_sparks';
      return regel('evt' + (live ? ' live' : ''), dub ? I.diamond : I.calendar, v.name, dub ? (live ? _t('Je krijgt nu 2x zoveel Sparks voor quests en uitnodigingen.') : _t('Dan krijg je 2x zoveel Sparks voor quests en uitnodigingen.')) : live ? _t('Er staan extra quests klaar.') : _t('Dan komen er extra quests bij.'), live ? _t('nog {0}', qstLeft(v.end - now)) : _t('begint over {0}', qstLeft(v.start - now)));
    };

    /* ---------- feestje ---------- */
    function telop(naar) {
      const van = saldo; saldo = naar; const nr = ++teller, b = el.bal.b, t0 = performance.now();
      if (van === null || van >= naar || stil()) return zet(b, sparks(naar));
      const stap = (t) => { if (nr !== teller || !b.isConnected) return; const x = Math.min(1, (t - t0) / 1100), y = 1 - Math.pow(1 - x, 3); zet(b, sparks(Math.round(van + (naar - van) * y))); if (x < 1) requestAnimationFrame(stap); };
      requestAnimationFrame(stap); setTimeout(() => { if (nr === teller) zet(b, sparks(naar)); }, 1300);
    }
    function vier(k) {
      k.el.classList.add('vol'); if (stil() || document.hidden || !box.isConnected) return;
      const laag = h('div', { class: 'qs-laag', 'aria-hidden': 'true' }); box.append(laag);
      const o = laag.getBoundingClientRect(), z = o.width / (laag.offsetWidth || 1) || 1, a = k.el.getBoundingClientRect(), b = el.bal.d.getBoundingClientRect();
      const x = (a.left + a.width / 2 - o.left) / z, y = (a.top + a.height / 2 - o.top) / z, nx = (b.left + b.width / 2 - o.left) / z - x, ny = (b.top + b.height / 2 - o.top) / z - y;
      for (let i = 0; i < 14; i++) { const w = i * Math.PI * 2 / 14; laag.append(h('span', { class: 'qs-ster', text: '✦', style: `left:${x}px;top:${y}px;--x:${Math.cos(w) * 150}px;--y:${Math.sin(w) * 105}px` })); }
      for (let i = 0; i < 7; i++) laag.append(h('span', { class: 'qs-ster vlieg', text: '✦', style: `left:${x + (i - 3) * 14}px;top:${y}px;--x:${nx}px;--y:${ny}px;animation-delay:${500 + i * 90}ms` }));
      setTimeout(() => { if (el) el.bal.d.classList.add('tik'); }, 1300); setTimeout(() => { laag.remove(); el?.bal.d.classList.remove('tik'); }, 2600);
    }

    function paint() {
      const d = QST.data;
      if (!spaPb()) return wacht(_t('Quests werken alleen met PocketBase. Open Infinitum zonder ?backend=firestore.'));
      if (!d) return wacht(QST.err || _t('Quests laden…'));
      const now = Date.now() + (d.now && QST.at ? d.now - QST.at : 0);   // klokverschil met de server
      const nieuw = !el; if (nieuw) el = frame();
      const evs = Array.isArray(d.events) ? d.events : [], namen = (id) => (evs.find(v => v.id === id) || {}).name || _t('Event');
      const vers = [];
      if (QST.vers?.length) { const tot = Date.now() + FEEST; for (const id of QST.vers) if (d.quests.some(q => q.id === id && q.done)) { feest.set(id, tot); vers.push(id); } QST.vers = []; setTimeout(() => { if (box.isConnected) paint(); }, FEEST + 60); }
      for (const [id, tot] of feest) if (tot <= Date.now()) feest.delete(id);

      const todo = d.quests.filter(q => !q.done || feest.has(q.id)), fin = d.quests.filter(q => q.done && !feest.has(q.id));
      const score = (q) => q.done ? 101 : q.progress / q.target;
      todo.sort((a, b) => score(b) - score(a) || (a.ends || Infinity) - (b.ends || Infinity) || b.reward - a.reward);
      // de kaarten: bestaande blijven staan (anders springt het water terug)
      const ids = new Set(todo.map(q => q.id)); for (const [id, k] of cards) if (!ids.has(id)) { k.el.remove(); cards.delete(id); }
      const rij = todo.map((q, i) => { let k = cards.get(q.id); const erbij = !k; if (erbij) cards.set(q.id, k = maak(q)); k.el.style.setProperty('--i', Math.min(i, 12)); k.el.classList.toggle('groot', i === 0 && todo.length > 1); if (erbij && !stil()) requestAnimationFrame(() => requestAnimationFrame(() => vul(k, q, now, namen))); vul(k, q, now, namen); if (erbij && !stil()) k.water.style.setProperty('--v', 0); return k.el; });
      if (rij.length !== el.grid.children.length || rij.some((e, i) => el.grid.children[i] !== e)) { const f = document.activeElement; el.grid.replaceChildren(...rij); if (rij.includes(f)) f.focus({ preventScroll: true }); }
      el.grid.hidden = !todo.length;

      const top = todo.find(q => !q.done);
      zet(el.sub, !top ? (d.quests.length ? _t('Je hebt alles gehaald. Knap!') : _t('Haal quests en verdien Sparks.')) : pctOf(top) >= 50 ? _t('Bijna klaar: nog {0} voor {1}.', qstAmt(top, Math.max(1, top.target - top.progress)) + ' ' + qstUnit(top), sparks(top.reward)) : _t('Haal quests en verdien Sparks.'));
      telop(d.balance);
      el.str.d.hidden = !Number.isFinite(d.streak); zet(el.str.b, nlNum(d.streak || 0)); zet(el.str.s, d.streak === 1 ? _t('dag streak') : _t('dagen streak'));
      zet(el.fin.b, nlNum(d.quests_completed)); zet(el.fin.s, d.quests_completed === 1 ? _t('quest voltooid') : _t('quests voltooid'));
      const r = Math.max(0, Math.floor(Number(d.invite_reward) || 0)), n = Number(d.invited);
      zet(el.invS, [r ? _t('{0} per vriend', sparks(r)) : '', Number.isFinite(n) && n > 0 ? _t('{0} uitgenodigd', nlNum(n)) : ''].filter(Boolean).join(' · ') || _t('Deel je persoonlijke link.'));
      const sn = ssnNow(); el.strip.replaceChildren(...[sn ? season(sn, now) : null, ...evs.map(v => event(v, now))].filter(Boolean)); el.strip.hidden = !el.strip.children.length;
      el.leeg.hidden = !!todo.length; zet(el.leeg, d.quests.length ? _t('Alle quests zijn klaar. Kom later terug voor nieuwe.') : _t('Er zijn nu geen quests. Kom later nog eens kijken.'));
      const nx = d.next && d.next.at > now; el.next.hidden = !nx;
      if (nx) zet(el.next, _t('✦ Over {0} {1} bij ({2}).', qstLeft(d.next.at - now), (d.next.n === 1 ? _t('komt er een nieuwe quest') : _t('komen er {0} nieuwe quests', d.next.n)), new Date(d.next.at).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })));
      el.klaar.hidden = !fin.length; el.klaarL.hidden = !open || !fin.length; zet(el.klaarN, String(fin.length));
      el.klaarL.replaceChildren(...fin.map(q => { const [kleur, ic] = soort(q); return h('div', { class: 'qs-k', style: '--q:' + kleur, title: q.description ? _x(q.description) : null }, h('span', { class: 'mk-ic', html: ic }), h('b', { text: _x(q.title) }), h('small', { text: '+' + sparks(q.reward) })); }));
      if (vers.length) setTimeout(() => vers.forEach(id => { const k = cards.get(id); if (k?.el.isConnected) vier(k); }), nieuw ? 1200 : 700);   // eerst het water laten stijgen
    }
    QST.paint = paint; paint();
    return box;
  }
  return { build };
}
