import { _t } from './i18n.js?v=1.0.120';
/* v2.0.2: ben je verbonden met een spraakkanaal of 1-op-1-gesprek, dan staat er geen schuifkaartje op de pagina (pb144: altijd, niet alleen bij een los venster),
   maar onderin de zijbalk (onder de chats/kanalen) een klein balkje: waarmee je verbonden bent, een dempknopje en een ophangknopje.
   Op een telefoon (smal scherm, de zijbalk is weg zodra je in een chat zit) staat hetzelfde als dun balkje bovenaan, behalve als je al in dat gesprek of kanaal zit.
   Klik op de naam: naar het gesprek of kanaal (of naar het losse venster). call.js en voice.js zetten hun eigen regel met dockSet(key, info) en halen hem weg met dockSet(key, null).
   info = { kind: 'voice' | 'call' | 'jam' (v2.2.320: samen luisteren, met een pauzeknop via muteLabel + onMute), title, sub, icon, hangIcon, hangLabel, onOpen, onHang, muted, micIcon, micOffIcon, onMute, here() } */
const items = new Map();
let side = null, top = null;
// een klein telefoontje met een laag scherm: daar staat een jam alleen in de zijbalk (een gesprek wel bovenaan, want ophangen moet altijd kunnen). Het hele scherm telt mee, anders zou het balkje bij het typen verspringen.
export const laag = matchMedia('(max-width: 800px) and (max-height: 600px) and (max-device-height: 700px)'); laag.addEventListener?.('change', () => dockRefresh());

function mk(tag, cls, attrs = {}) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}
function hosts() {
  if (!side?.isConnected) {
    const aside = document.querySelector('.sidebar');
    if (aside) { side = mk('div', 'side-dock', { 'aria-label': _t('Verbonden') }); aside.insertBefore(side, aside.querySelector('.app-ver')); }
  }
  if (!top?.isConnected) {
    const app = document.getElementById('app'), aside = app?.querySelector('.sidebar');
    if (app && aside) { top = mk('div', 'top-dock', { 'aria-label': _t('Verbonden') }); app.insertBefore(top, aside); }
  }
}
function row(it, key) {
  const r = mk('div', 'sd-row sd-' + it.kind);
  r.dataset.key = key; r._it = it;
  const cur = () => r._it || it;
  const ic = mk('span', 'sd-ic'); ic.innerHTML = it.icon || '';
  const tx = mk('button', 'sd-tx', { type: 'button', title: it.openLabel || _t('Naar het gesprek') });
  const t = mk('b'); t.textContent = it.title || '';
  const s = mk('small'); s.textContent = it.sub || '';
  tx.append(t, s);
  tx.onclick = () => cur().onOpen?.();
  r.append(ic, tx);
  if (it.onMute) {
    const lbl = it.muteLabel || (it.muted ? _t('Microfoon aanzetten') : _t('Microfoon dempen'));
    const mb = mk('button', 'sd-mute' + (it.muted ? ' on' : ''), { type: 'button', title: lbl, 'aria-label': lbl, ...(it.muteLabel ? {} : { 'aria-pressed': String(!!it.muted) }) });
    mb.innerHTML = (it.muted ? it.micOffIcon : it.micIcon) || '';
    mb.onclick = () => cur().onMute?.();
    r.append(mb);
  }
  const hb = mk('button', 'sd-hang', { type: 'button', title: it.hangLabel || _t('Ophangen'), 'aria-label': it.hangLabel || _t('Ophangen') });
  hb.innerHTML = it.hangIcon || '';
  hb.onclick = () => cur().onHang?.();
  r.append(hb);
  return r;
}
// pb154: alleen opnieuw opbouwen wat echt veranderd is. Eerst werd het balkje bij elke kleine update (elke paar seconden) helemaal vervangen,
// en speelde het verschijn-animatietje telkens opnieuw: dan sprong het steeds op en neer. Nu blijft een regel staan en wordt hij alleen bijgewerkt.
const sigOf = (it) => [it.kind, it.title, it.muted ? 1 : 0, it.openLabel, it.hangLabel, it.icon, it.onMute ? 1 : 0, it.muteLabel].join('\u0001');   // zonder sub: die (bijv. de beltijd) wordt los bijgewerkt
function sync(host, list) {
  const have = new Map([...host.children].map((n) => [n.dataset.key, n]));
  const want = list.map(([key, it]) => {
    let n = have.get(key);
    const sig = sigOf(it);
    if (n && n._sig === sig) {   // niets wezenlijks veranderd: alleen het regeltje eronder bijwerken en de knoppen naar de nieuwste gegevens laten wijzen
      n._it = it;
      const sm = n.querySelector('.sd-tx small'); if (sm && sm.textContent !== (it.sub || '')) sm.textContent = it.sub || '';
      return n;
    }
    const fresh = row(it, key); fresh._sig = sig;
    if (n) fresh.classList.add('sd-same'); n = fresh;   // al zichtbaar: zonder animatie vervangen
    return n;
  });
  const same = want.length === host.children.length && want.every((n, i) => host.children[i] === n);
  if (!same) host.replaceChildren(...want);
  host.hidden = !want.length;
}
function paint() {
  hosts();
  const all = [...items.entries()];
  if (side) sync(side, all);
  if (top) sync(top, all.filter(([, it]) => { if (it.kind === 'jam' && laag.matches) return false; try { return !it.here?.(); } catch { return true; } }));
}
export function dockSet(key, info) {
  if (info) items.set(key, info); else if (!items.delete(key)) return;
  paint();
}
// opnieuw tekenen (bijv. na het wisselen van chat: zit je nu in het gesprek, dan hoeft het telefoonbalkje er niet te staan)
export function dockRefresh() { if (items.size) paint(); }
