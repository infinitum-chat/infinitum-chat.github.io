/* v2.0.2 pb143: staat een spraakkanaal of 1-op-1-gesprek in een los venster, dan staat er geen schuifkaartje op de pagina,
   maar onderin de zijbalk (onder de chats/kanalen) een klein balkje: waarmee je verbonden bent, en een klein ophangknopje.
   Klik op de naam: naar het losse venster. call.js en voice.js zetten hun eigen regel met dockSet(key, info) en halen hem weg met dockSet(key, null).
   info = { kind: 'voice' | 'call', title, sub, icon, hangIcon, hangLabel, onOpen, onHang } */
const items = new Map();
let el = null;

function host() {
  if (el?.isConnected) return el;
  const side = document.querySelector('.sidebar');
  if (!side) return null;
  el = document.createElement('div');
  el.className = 'side-dock';
  el.setAttribute('aria-label', 'Verbonden');
  side.insertBefore(el, side.querySelector('.app-ver'));
  return el;
}
function mk(tag, cls, attrs = {}) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}
function paint() {
  const box = host();
  if (!box) return;
  box.replaceChildren(...[...items.values()].map((it) => {
    const row = mk('div', 'sd-row sd-' + it.kind);
    const ic = mk('span', 'sd-ic'); ic.innerHTML = it.icon || '';
    const tx = mk('button', 'sd-tx', { type: 'button', title: 'Naar het losse venster' });
    const t = mk('b'); t.textContent = it.title || '';
    const s = mk('small'); s.textContent = it.sub || '';
    tx.append(t, s);
    tx.onclick = () => it.onOpen?.();
    const hb = mk('button', 'sd-hang', { type: 'button', title: it.hangLabel || 'Ophangen', 'aria-label': it.hangLabel || 'Ophangen' });
    hb.innerHTML = it.hangIcon || '';
    hb.onclick = () => it.onHang?.();
    row.append(ic, tx, hb);
    return row;
  }));
  box.hidden = !items.size;
}
export function dockSet(key, info) {
  if (info) items.set(key, info); else if (!items.delete(key)) return;
  paint();
}
