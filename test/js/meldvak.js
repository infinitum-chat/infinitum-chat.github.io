/* Rechts op de pagina Meldingen (alleen op een breed scherm): de melding die je aanklikt met alles erbij, zodat je daar meteen kunt reageren.
   Heb je niets aangeklikt, dan staat er wat op je wacht: vriendschapsverzoeken, berichten, de Feed en beloningen. */
import { _t } from './i18n.js?v=1.0.134';
export function createMeldVak(X) {
  const { h, I, FEED } = X; let nu = null, vorige = null;
  const kn = (t, run, soort = 'ghost') => h('button', { class: soort + ' sm', type: 'button', text: t, onclick: run });
  function teken(el, n) {
    const sleutel = n ? n.id : 'wacht:' + JSON.stringify([X.incoming().map((f) => f.id), X.chats(), FEED.uitn(), FEED.volgV(), X.prijzen()]);
    if (nu === sleutel && vorige === el && el.firstChild) return; nu = sleutel; vorige = el; if (n) melding(el, n); else wacht(el);
  }
  function melding(el, n) {
    const wie = X.mens(n), t = X.tekst(n), ga = X.knop(n), vraag = X.kaartVraag(n), id = n.id, plek = h('div', { class: 'nv-in' });
    if (wie) X.loadProfiles([wie.uid]);
    const acts = h('div', { class: 'dlg-actions nv-act' }, ga ? kn(n.type === 'feed' ? _t('Hele post bekijken') : _t('Bekijken'), ga) : null);
    el.replaceChildren(h('header', {}, wie ? X.avatar(wie.uid, wie.name, 46) : h('span', { class: 'nt-ic t-' + n.type, html: X.icoon(n) }), h('div', {}, h('b', { text: X.titel(n) }), h('small', { text: X.van(n) + ' · ' + X.tijd(n) })), h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': _t('Sluiten'), onclick: X.dicht })), plek, ...(vraag ? [vraag] : []), acts);
    const tekst = () => (t ? h('p', { class: 'nv-t', text: t }) : null); plek.replaceChildren(...[tekst()].filter(Boolean)); el.scrollTop = 0;
    if (n.type !== 'feed') return; acts.hidden = !ga;
    FEED.vak(n.open).then((v) => { if (nu !== id || !plek.isConnected) return; if (v) plek.replaceChildren(v); else if (ga) acts.firstChild.textContent = _t('Bekijken'); }, () => { if (nu === id && plek.isConnected) { plek.append(h('p', { class: 'hint', text: _t('Deze post is er niet meer.') })); acts.hidden = true; } });
  }
  function wacht(el) {
    const vr = X.incoming(), ch = X.chats(), rij = (links, kop, klein, ...acts) => h('div', { class: 'nv-r' }, links, h('span', { class: 'item-text' }, h('b', { text: kop }), klein ? h('small', { text: klein }) : null), h('div', { class: 'nv-k' }, acts)), ic = (s) => h('span', { class: 'nt-ic', html: s }), blok = (t, r) => (r.length ? h('section', {}, h('h4', { class: 'plans-sec', text: t }), r) : null);
    X.loadProfiles([...vr.map(X.otherId), ...ch.map((c) => c.uid)]);
    const b = [
      blok(_t('Vriendschapsverzoeken'), vr.slice(0, 5).map((f) => rij(X.avatar(X.otherId(f), X.otherName(f), 40), X.otherName(f), _t('wil vrienden worden'), kn(_t('Accepteren'), () => X.accept(f), 'glow'), kn(_t('Weigeren'), () => X.weiger(f))))),
      blok(_t('Nieuwe berichten'), ch.slice(0, 5).map((c) => rij(X.avatar(c.uid, c.naam, 40), c.naam, c.tekst, h('span', { class: 'unread', text: c.n > 99 ? '99+' : String(c.n) }), kn(_t('Openen'), () => X.naarChat(c.id))))),
      blok(_t('Feed'), [FEED.volgV() ? rij(ic(I.user), _t('Volgverzoeken'), FEED.volgV() === 1 ? _t('1 persoon wil je volgen') : _t('{0} mensen willen je volgen', FEED.volgV()), kn(_t('Bekijken'), () => FEED.melding('feed:q'))) : null, FEED.uitn() ? rij(ic(I.users), _t('Uitnodigingen'), _t('Iemand wil iets met je delen of samen posten'), kn(_t('Bekijken'), X.naarFeed)) : null].filter(Boolean)),
      blok(_t('Beloningen'), X.prijzen() ? [rij(ic(I.gift), _t('Season'), X.prijzen() === 1 ? _t('Je kunt 1 beloning ophalen') : _t('Je kunt {0} beloningen ophalen', X.prijzen()), kn(_t('Ophalen'), X.naarSeason, 'glow'))] : [])
    ].filter(Boolean);
    el.replaceChildren(h('h3', { text: b.length ? _t('Dit wacht op jou') : _t('Je bent helemaal bij') }), h('p', { class: 'sub', text: b.length ? _t('Klik links op een melding om hem hier te bekijken.') : _t('Er wacht niets op je. Klik links op een melding om hem hier te bekijken.') }), ...b);
  }
  return { teken };
}
