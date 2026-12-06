/* v2.0.2: ben je verbonden met een spraakkanaal of 1-op-1-gesprek, dan staat er geen schuifkaartje op de pagina (pb144: altijd, niet alleen bij een los venster),
   maar onderin de zijbalk (onder de chats/kanalen) een klein balkje: waarmee je verbonden bent, een dempknopje en een ophangknopje.
   Op een telefoon (smal scherm, de zijbalk is weg zodra je in een chat zit) staat hetzelfde als dun balkje bovenaan, behalve als je al in dat gesprek of kanaal zit.
   Klik op de naam: naar het gesprek of kanaal (of naar het losse venster). call.js en voice.js zetten hun eigen regel met dockSet(key, info) en halen hem weg met dockSet(key, null).
   info = { kind: 'voice' | 'call', title, sub, icon, hangIcon, hangLabel, onOpen, onHang, muted, micIcon, micOffIcon, onMute, here() } */
const items = new Map();
let side = null, top = null;

function mk(tag, cls, attrs = {}) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}
function hosts() {
  if (!side?.isConnected) {
    const aside = document.querySelector('.sidebar');
    if (aside) { side = mk('div', 'side-dock', { 'aria-label': 'Verbonden' }); aside.insertBefore(side, aside.querySelector('.app-ver')); }
  }
  if (!top?.isConnected) {
    const app = document.getElementById('app'), aside = app?.querySelector('.sidebar');
    if (app && aside) { top = mk('div', 'top-dock', { 'aria-label': 'Verbonden' }); app.insertBefore(top, aside); }
  }
}
function row(it) {
  const r = mk('div', 'sd-row sd-' + it.kind);
  const ic = mk('span', 'sd-ic'); ic.innerHTML = it.icon || '';
  const tx = mk('button', 'sd-tx', { type: 'button', title: it.openLabel || 'Naar het gesprek' });
  const t = mk('b'); t.textContent = it.title || '';
  const s = mk('small'); s.textContent = it.sub || '';
  tx.append(t, s);
  tx.onclick = () => it.onOpen?.();
  r.append(ic, tx);
  if (it.onMute) {
    const lbl = it.muted ? 'Microfoon aanzetten' : 'Microfoon dempen';
    const mb = mk('button', 'sd-mute' + (it.muted ? ' on' : ''), { type: 'button', title: lbl, 'aria-label': lbl, 'aria-pressed': String(!!it.muted) });
    mb.innerHTML = (it.muted ? it.micOffIcon : it.micIcon) || '';
    mb.onclick = () => it.onMute();
    r.append(mb);
  }
  const hb = mk('button', 'sd-hang', { type: 'button', title: it.hangLabel || 'Ophangen', 'aria-label': it.hangLabel || 'Ophangen' });
  hb.innerHTML = it.hangIcon || '';
  hb.onclick = () => it.onHang?.();
  r.append(hb);
  return r;
}
function paint() {
  hosts();
  const all = [...items.values()];
  if (side) { side.replaceChildren(...all.map(row)); side.hidden = !all.length; }
  if (top) {
    const away = all.filter((it) => { try { return !it.here?.(); } catch { return true; } });
    top.replaceChildren(...away.map(row)); top.hidden = !away.length;
  }
}
export function dockSet(key, info) {
  if (info) items.set(key, info); else if (!items.delete(key)) return;
  paint();
}
// opnieuw tekenen (bijv. na het wisselen van chat: zit je nu in het gesprek, dan hoeft het telefoonbalkje er niet te staan)
export function dockRefresh() { if (items.size) paint(); }
