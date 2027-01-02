/* "Weet je het zeker?" in de stijl van Infinitum, in plaats van het grijze venster van de browser.
   if (!await zeker(_t('Deze post verwijderen? De reacties gaan ook weg.'), _t('Verwijderen'))) return;
   ja = wat er op de knop staat. Staat er niets, dan is het geen rode knop maar gewoon Doorgaan. De vraag wordt vet, wat erachter staat klein. */
import { _t } from './i18n.js?v=1.0.130';
let bezig = null;
const el = (tag, o = {}, ...k) => { const e = Object.assign(document.createElement(tag), o); e.append(...k); return e; };
// zelfde venster met een invulveld; geeft de tekst terug, of null bij Annuleren
export const vulIn = (tekst, start = '', ja = '') => venster(tekst, ja || _t('Opslaan'), Object.assign(document.createElement('input'), { className: 'inp', type: 'text', maxLength: 200, value: start }));
export const zeker = (tekst, ja = '') => venster(tekst, ja);
function venster(tekst, ja, veld) {
  bezig?.(false);
  const t = String(tekst).trim(), m = /^([^?]{1,140}\?)\s*([\s\S]*)$/.exec(t), eind = /^([\s\S]+[.!”")])\s*([^.?!]{2,18}\?)$/.exec(t), [kop, uitleg] = veld && !m ? [t, ''] : eind ? [_t('Weet je het zeker?'), eind[1]] : m ? [m[1], m[2]] : [_t('Weet je het zeker?'), t];
  return new Promise((ok) => {
    const nee = el('button', { className: 'ghost', type: 'button', textContent: _t('Annuleren') }), doe = el('button', { className: ja && !veld ? 'btn-no' : 'glow', type: 'button', textContent: ja || _t('Doorgaan') });
    const d = el('dialog', { className: 'zk' }, el('div', { className: 'zk-in' }, el('h3', { id: 'zkKop', textContent: kop }), uitleg ? el('p', { id: 'zkTekst', textContent: uitleg }) : '', veld || '', el('div', { className: 'zk-k' }, nee, doe))); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-labelledby', 'zkKop'); if (uitleg) d.setAttribute('aria-describedby', 'zkTekst');
    const was = document.activeElement, klaar = (r) => { if (bezig !== klaar) return; bezig = null; removeEventListener('keydown', toets, true); d.close(); d.remove(); try { was?.isConnected && was.focus?.({ preventScroll: true }); } catch { /* maakt niet uit */ } ok(veld ? (r ? veld.value : null) : r); };
    // wat er onder dit venster ligt, mag niets met je toetsen doen (Escape sloot anders ook het venster eronder)
    const toets = (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); klaar(false); } else if (e.key === 'Enter' && e.target === veld && !e.isComposing) { e.preventDefault(); klaar(true); } };
    bezig = klaar; addEventListener('keydown', toets, true); nee.onclick = () => klaar(false); doe.onclick = () => klaar(true);
    d.addEventListener('cancel', (e) => { e.preventDefault(); klaar(false); }); for (const w of ['click', 'pointerdown', 'mousedown', 'touchstart']) d.addEventListener(w, (e) => { e.stopPropagation(); if (w === 'click' && e.target === d) klaar(false); }, { passive: true });
    document.body.append(d); d.showModal(); if (veld) { veld.setAttribute('aria-labelledby', 'zkKop'); veld.focus(); veld.select(); } else (ja ? nee : doe).focus({ preventScroll: true });
  });
}
