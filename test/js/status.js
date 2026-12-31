/* pb402: je status als een wolkje bij je foto.
   users.status = de tekst (hooguit 128 tekens), users.statusEnd = wanneer hij vervalt (ms, 0 of leeg = nooit; de server haalt hem dan weg).
   Op een profiel: het grote wolkje (wolk). Overal elders: het kleine wolkje (mini). Bewerken: venster, vanaf het wolkje op je eigen profiel, of velden(false) als onderdeel van Jouw profiel (bewerken). */
import { _t } from './i18n.js?v=1.0.122';

const UUR = 36e5, DAG = 864e5, KEY = 'infinitum-status-duur';
export function createStatus({ h, $, now, I, S, touch, picker, suggest, short, openDialog, closeDialog, bewaar, profiel, foto, toast, fout }) {
  const nieuw = () => S.profile?.statusEnd !== undefined;   // kent de server de nieuwe status al? Anders zoals voorheen: 40 tekens en geen eindtijd
  const van = (d) => (d?.statusEnd > 0 && d.statusEnd <= now() ? '' : String(d?.status || '').trim());
  /* op een profiel. mijn = je eigen: altijd te zien, en een tik opent het venster */
  function wolk(d, mijn) {
    const t = van(d); if (!t && !mijn) return null;
    const tx = h('span', { text: t || _t('Waar denk je aan?') });
    const b = h('button', { class: 'pf-wolk' + (t ? '' : ' leeg') + (mijn ? ' mijn' : ''), type: 'button', title: mijn ? _t('Status aanpassen') : null, 'aria-label': mijn ? (t ? _t('Je status: {0}. Aanpassen', t) : _t('Status zetten')) : null,
      onclick: () => { if (mijn) venster(); else b.classList.toggle('open'); } }, tx);
    return b;
  }
  const mini = (t) => h('span', { class: 'wolkje', title: t }, h('span', { text: t }));
  const totWanneer = (ms) => { const d = new Date(ms), nu = new Date(now()), t = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === nu.toDateString() ? _t('Tot {0}', t) : _t('Tot {0}', d.toLocaleDateString('nl-NL', { weekday: 'short' }) + ' ' + t); };
  /* het invulstuk zelf: tekstvak met emoji, teller en hoelang hij blijft. los = in het eigen venster (met je foto), anders tussen de andere velden.
     klaar(): wat er bewaard moet worden, of null als er niets veranderd is */
  function velden(los, enter) {
    const p = S.profile || {}, was = van(p), eind = was && p.statusEnd > now() ? p.statusEnd : 0, kan = nieuw(), max = kan ? 128 : 40;
    const DUUR = [...(eind ? [['zo', totWanneer(eind)]] : []), ['1', _t('1 uur')], ['8', _t('8 uur')], ['24', _t('24 uur')], ['168', _t('1 week')], ['0', _t('Nooit')]];
    let laatst = ''; try { laatst = localStorage.getItem(KEY) || ''; } catch { /* mag niet: dan de gewone keuze */ }
    let duur = eind ? 'zo' : was ? '0' : DUUR.some((x) => x[0] === laatst) ? laatst : '24';
    const ta = h('textarea', { rows: 2, maxlength: max, autocomplete: 'off', 'data-form-type': 'other', 'data-lpignore': 'true', 'data-1p-ignore': 'true', placeholder: _t('Waar denk je aan?'), 'aria-label': _t('Je status') }); ta.value = was;
    const tel = h('small', { class: 'st-tel' }), sug = suggest(ta);
    const eb = h('button', { class: 'icon-btn attach emoji-btn', type: 'button', title: _t('Emoji'), 'aria-label': _t('Emoji kiezen'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false', html: I.emoji, onmousedown: (e) => e.preventDefault(), onclick: () => ep.toggle() }), ep = picker({ ta, button: eb, touch });
    const groei = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 150) + 'px'; tel.textContent = `${ta.value.length}/${max}`; if (duurV && !los) duurV.hidden = !ta.value.trim(); };
    const chips = h('div', { class: 'st-duur', role: 'radiogroup', 'aria-label': _t('Wanneer vervalt je status?') }), teken = () => chips.replaceChildren(...DUUR.map(([id, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(duur === id), class: 'st-d' + (duur === id ? ' aan' : ''), text: t, onclick: () => { duur = id; teken(); } })));
    const duurV = kan ? h('div', { class: 'st-v' }, h('b', { text: _t('Vervalt na') }), chips) : null, begin = duur;
    const klaar = async (tekst = ta.value) => {
      const t = (await short(tekst)).replace(/\s+/g, ' ').trim().slice(0, max), u = { status: t };
      if (!los && t === was && (!t || duur === begin)) return null;
      // blijft de tijd hetzelfde bij een andere tekst, dan een tel later: zo ziet de server dat de tijd bewust is meegestuurd
      if (kan) u.statusEnd = !t || duur === '0' ? 0 : duur === 'zo' ? eind + (t === was ? 0 : 1) : now() + Number(duur) * UUR;
      return u;
    };
    const onthoud = (t) => { if (t && duur !== 'zo') try { localStorage.setItem(KEY, duur); } catch { /* dan de volgende keer opnieuw kiezen */ } };
    ta.addEventListener('input', groei); ta.addEventListener('keydown', (e) => { if (sug.key(e)) return; if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enter?.(); } });
    const el = h('div', { class: 'st-vorm' + (los ? '' : ' in') }, h('div', { class: 'st-vak' }, los ? foto() : null, h('div', { class: 'st-wolk composer mini' }, eb, h('div', { class: 'box' }, ta, sug.el))), ep.el, tel, duurV);
    teken(); groei();
    return { el, ta, was, klaar, onthoud, meet: groei, stand: () => ta.value + '|' + duur };
  }
  function venster() {
    const V = velden(true, () => op.click()), { ta, was } = V, err = h('p', { class: 'error', role: 'alert' });
    const terug = () => { closeDialog(); profiel(); };
    const zet = async (tekst) => {
      err.textContent = ''; op.disabled = true; wis.disabled = true;
      try {
        const u = await V.klaar(tekst), t = u.status; await bewaar(u); V.onthoud(t);
        S.profile = { ...S.profile, ...u }; toast(t ? _t('Je status staat erop.') : _t('Je status is weg.')); terug();
      } catch (e) { err.textContent = fout(e); op.disabled = false; wis.disabled = false; }
    };
    const op = h('button', { class: 'glow', type: 'button', text: _t('Opslaan'), onclick: () => zet(ta.value) }), wis = h('button', { class: 'ghost st-wis', type: 'button', text: _t('Status wissen'), hidden: !was, onclick: () => zet('') });
    openDialog(h('h3', { text: _t('Je status') }), V.el, err, h('div', { class: 'dlg-actions' }, wis, h('button', { class: 'ghost', type: 'button', text: _t('Annuleren'), onclick: terug }), op));
    $('#dlg').classList.add('st-dlg'); V.meet(); if (!touch) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }
  return { van, wolk, mini, venster, velden };
}
