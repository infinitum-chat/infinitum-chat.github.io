/* Zoeken in één gesprek (dm of kanaal): driepuntjesmenu -> Zoeken in deze chat. De server zoekt en geeft alleen berichten die je al mag lezen.
   Tik je op een resultaat, dan springt de chat naar dat bericht. */
import { _t, _df } from './i18n.js?v=1.0.122';
const PER = 30, q = (v) => '"' + String(v).replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/"/g, '\\"') + '"';
const dag = _df({ day: 'numeric', month: 'short', year: 'numeric' }), uur = _df({ hour: '2-digit', minute: '2-digit' });
export function chatZoek(X, { soort, id, cid, waar }) {
  const { h } = X, col = soort === 'dm' ? 'dmMessages' : 'channelMessages', bij = soort === 'dm' ? 'chat = ' + q(id) : 'chan = ' + q(id + '_' + cid);
  const veld = h('input', { class: 'inp', type: 'search', placeholder: _t('Zoek een woord of zin…'), 'aria-label': _t('Zoeken in berichten'), maxlength: 80, autocomplete: 'off', enterkeyhint: 'search' }), lijst = h('div', { class: 'cz-l', 'aria-live': 'polite' });
  let beurt = 0, klok = 0, wat = '', rijen = [], blz = 0, meer = false;
  const begin = () => lijst.replaceChildren(h('p', { class: 'hint', text: _t('Typ minstens twee letters.') }));
  // het gevonden woord vet, met een stukje tekst eromheen
  const stuk = (t) => { t = t.replace(/\s+/g, ' ').trim(); const i = t.toLowerCase().indexOf(wat.toLowerCase()); if (i < 0) return h('p', { text: t.slice(0, 180) }); const a = Math.max(0, i - 60); return h('p', {}, (a ? '…' : '') + t.slice(a, i), h('mark', { text: t.slice(i, i + wat.length) }), t.slice(i + wat.length, i + wat.length + 120) + (t.length > i + wat.length + 120 ? '…' : '')); };
  const rij = (m) => { const d = new Date(m.createdAt); return h('button', { class: 'cz-r', type: 'button', onclick: () => { X.closeDialog(); X.naar(m); } }, X.avatar(m.uid, m.name || '', 36), h('span', { class: 'cz-t' }, h('span', { class: 'cz-k' }, h('b', { text: X.naam(m) }), h('time', { text: dag.format(d) + ' ' + uur.format(d) })), stuk(String(m.text || '')))); };
  function verf(bezig) {
    lijst.replaceChildren(...(rijen.length ? rijen.map(rij) : bezig ? [] : [h('p', { class: 'hint', text: _t('Niets gevonden voor “{0}”.', wat) })]), ...(bezig ? [h('p', { class: 'hint', text: _t('Zoeken…') })] : meer ? [h('button', { class: 'ghost sm', type: 'button', text: _t('Meer laten zien'), onclick: () => haal() })] : []));
  }
  async function haal() {
    const ik = ++beurt, p = blz + 1; verf(true);
    try {
      const r = await X.api('/api/collections/' + col + '/records?page=' + p + '&perPage=' + PER + '&skipTotal=1&sort=-createdAt&fields=id,uid,name,text,createdAt&filter=' + encodeURIComponent(bij + ' && text ~ ' + q(wat)));
      if (ik !== beurt || !lijst.isConnected) return; const l = (r.items || []).filter((m) => !X.blok(m.uid)); blz = p; meer = (r.items || []).length >= PER; rijen.push(...l); X.profielen([...new Set(l.map((m) => m.uid))]); verf(false);
    } catch (e) { if (ik === beurt) lijst.replaceChildren(h('p', { class: 'hint', text: X.fout(e) })); }
  }
  const zoek = () => { const t = veld.value.trim(); if (t === wat) return; wat = t; rijen = []; blz = 0; meer = false; beurt++; if (t.length < 2) begin(); else haal(); };
  veld.addEventListener('input', () => { clearTimeout(klok); klok = setTimeout(zoek, 300); }); veld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(klok); zoek(); } });
  begin(); X.openDialog(h('div', { class: 'cz-kop' }, h('h3', { text: soort === 'dm' ? _t('Zoeken in deze chat') : _t('Zoeken in dit kanaal') }), h('button', { class: 'icon-btn', type: 'button', html: X.I.x, 'aria-label': _t('Sluiten'), onclick: X.closeDialog })), h('p', { class: 'sub', text: waar }), veld, lijst); X.klas('wide', 'cz'); veld.focus();
}
