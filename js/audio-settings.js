import { _t } from './i18n.js?v=1.0.118';
/* =====================  Instellingen: Spraak & geluid (v0.28)  =====================
   Het paneel bij Instellingen -> Spraak & geluid. Alle keuzes worden direct bewaard (in je account, behalve de gekozen microfoon die per toestel is) en gelden meteen in een lopend gesprek,
   op een paar na (zie `restartNote`). "Microfoon testen" opent je microfoon met precies deze instellingen en toont een meter, zodat je
   de gevoeligheid kunt afstellen voordat je belt. Het testgeluid blijft op je toestel. */
import { loadFx, saveFx, openMic, fxSupport, fxInUse, fxPending, listMics, micHelp, probeMics, probeReport, COMPAT, FX_DEFAULT } from './audio-fx.js?v=1.3.107';

export function buildVoiceSettings(h) {
  const sup = fxSupport();
  let cfg = loadFx(), test = null, stopMeter = null, mics = [], warn = '', probe = null;
  const root = h('div', { class: 'fx' });

  /* ---- kleine bouwstenen ---- */
  const opts = (items, cur, on, disabled = {}) => h('div', { class: 'opts fx-opts' }, items.map(([k, title, sub]) => h('button', {
    class: 'opt fx-opt' + (cur === k ? ' active' : ''), type: 'button', disabled: !!disabled[k], 'aria-pressed': cur === k ? 'true' : 'false',
    onclick: () => on(k)
  }, h('span', { class: 'fx-opt-t' }, h('b', { text: title }), h('small', { text: sub })))));
  const slider = ({ label, min, max, step, value, fmt, on, dbl }) => {
    const out = h('output', { class: 'vol-val fx-val' });
    const inp = h('input', { class: 'vol-range', type: 'range', min, max, step, 'aria-label': label });
    const show = (v) => { out.textContent = fmt(v); inp.style.setProperty('--p', ((v - min) / (max - min) * 100) + '%'); };
    inp.value = value; show(+inp.value);
    inp.addEventListener('input', () => { show(+inp.value); on(+inp.value); });
    if (dbl != null) inp.addEventListener('dblclick', () => { inp.value = dbl; inp.dispatchEvent(new Event('input')); });
    return h('label', { class: 'vol-row fx-slider' }, h('span', { class: 'fx-slider-l', text: label }), inp, out);
  };
  const tog = (key, title, desc) => {
    const cb = h('input', { type: 'checkbox' }); cb.checked = !!cfg[key];
    cb.addEventListener('change', () => set({ [key]: cb.checked }, false));
    return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: title }), h('small', { text: desc })), cb, h('i'));
  };
  const lbl = (t) => h('p', { class: 'set-lbl', text: t });

  const restartNote = h('p', { class: 'perm-note fx-note', hidden: true });
  async function set(patch, repaint = true) {
    cfg = { ...cfg, ...patch };
    const r = await saveFx(patch);
    restartNote.hidden = !(r === 'restart' || fxPending());
    restartNote.textContent = _t('Je microfoon in het huidige gesprek gebruikt nog de oude instelling. Dit wordt actief als je het gesprek of spraakkanaal opnieuw start.');
    if (repaint) paint();
  }

  /* ---- meter + test ---- */
  const fill = h('div', { class: 'fx-fill' }), mark = h('div', { class: 'fx-mark', hidden: true });
  const meter = h('div', { class: 'fx-meter', role: 'img', 'aria-label': _t('Microfoonniveau') }, fill, mark);
  const status = h('p', { class: 'hint fx-status', text: _t('Druk op "Microfoon testen" en zeg iets. Maak ook eens het geluid dat je wilt wegfilteren.') });
  const testBtn = h('button', { class: 'ghost sm', type: 'button', onclick: () => (test ? stopTest() : startTest()) }, _t('Microfoon testen'));
  const loopCb = h('input', { type: 'checkbox' });
  // v1.3.3: monitor() is async (de microfoon gaat even opnieuw open, zonder echo-onderdrukking, anders filtert de browser je eigen stem weg)
  loopCb.addEventListener('change', async () => {
    const t = test, want = loopCb.checked;
    if (!t) { loopCb.checked = false; return; }
    loopCb.disabled = true;
    const ok = await t.monitor(want);
    if (t !== test) return;   // test intussen gestopt
    loopCb.disabled = fxInUse();
    if (!ok) { loopCb.checked = false; status.textContent = _t('Jezelf horen lukt niet op dit toestel.'); }
  });
  const loop = h('label', { class: 'tog fx-loop', hidden: true },
    h('span', { class: 'tog-text' }, h('b', { text: _t('Hoor jezelf') }), h('small', { text: _t('Luister naar hoe de anderen je horen. Gebruik een koptelefoon, anders krijg je een rondzingende toon.') })), loopCb, h('i'));

  function resetMeter() { fill.style.width = '0%'; fill.classList.remove('open'); mark.hidden = true; }
  async function startTest() {
    testBtn.disabled = true;
    try {
      test = await openMic(cfg, { force: true });
      if (!root.isConnected) { stopTest(); return; }
      testBtn.textContent = _t('Test stoppen'); testBtn.classList.add('on');
      loop.hidden = false; loopCb.disabled = fxInUse(); loopCb.checked = false;
      if (test.note) status.textContent = test.note;
      warn = '';
      const t0 = test;
      t0.silent.then((s) => { if (s && test === t0) { warn = micHelp('silent'); status.textContent = warn; } });   // v1.3.4: microfoon geeft niets door
      mics = await listMics(); paint();   // namen zijn nu beschikbaar
      if (!test.pipeline) { status.textContent = _t('De meter werkt niet op dit toestel (geen AudioWorklet). Je microfoon zelf werkt wel.'); return; }
      let last = 0;
      stopMeter = test.meter((m) => {
        if (!root.isConnected) { stopTest(); return; }
        const pct = Math.max(0, Math.min(100, (m.db + 80) / 80 * 100));
        fill.style.width = pct + '%'; fill.classList.toggle('open', !!m.open);
        if (m.thr != null) { mark.hidden = false; mark.style.left = Math.max(0, Math.min(100, (m.thr + 80) / 80 * 100)) + '%'; } else mark.hidden = true;
        const now = Date.now();
        if (now - last > 250) {
          last = now;
          const load = typeof m.load === 'number' ? _t(' · audioverwerking {0}% van de audiodraad', Math.round(m.load * 100)) : '';
          status.textContent = warn || (cfg.gate === 'off' ? (m.db > -60 ? _t('Geluid wordt doorgegeven.') : _t('Stil.')) : (m.open ? _t('Je stem wordt doorgegeven.') : _t('Stil: er gaat niets naar de anderen.'))) + load;
        }
      });
    } catch (e) {
      test = null; status.textContent = (e && e.message) || _t('De microfoon kon niet worden gestart.');
    } finally { testBtn.disabled = false; }
  }
  function stopTest() {
    try { stopMeter?.(); } catch {} stopMeter = null;
    try { test?.stop(); } catch {} test = null;
    testBtn.textContent = _t('Microfoon testen'); testBtn.classList.remove('on'); loop.hidden = true; loopCb.checked = false;
    resetMeter(); status.textContent = _t('Druk op "Microfoon testen" en zeg iets. Maak ook eens het geluid dat je wilt wegfilteren.');
  }
  const guard = setInterval(() => { if (!root.isConnected) { clearInterval(guard); if (test) stopTest(); } }, 1500);   // paneel weg (andere pagina): microfoon loslaten

  /* ---- het paneel zelf ---- */
  function paint() {
    const off = { ai: !sup.ai };
    const gateOn = cfg.gate !== 'off';
    root.replaceChildren(...[
      lbl(_t('Ruisonderdrukking')),
      opts([
        ['off', _t('Uit'), _t('Je microfoon, zoals die is')],
        ['browser', _t('Standaard'), _t('Ingebouwd in je browser. Bijna geen belasting')],
        ['ai', _t('Sterk (AI)'), _t('Zoals Krisp: haalt toetsenbord, ventilator en achtergrondstemmen weg')]
      ], cfg.mode, (k) => set({ mode: k }), off),
      cfg.mode === 'ai' && sup.ai ? h('p', { class: 'hint fx-hint', text: _t('De AI-stand draait op je eigen toestel, vóór het versturen. Dat kost ruwweg 1 tot 3% van één processorkern. Zonder servers, dus de ander hoort meteen het schone geluid en je stem verlaat je toestel nooit onbewerkt.') }) : null,
      !sup.ai ? h('p', { class: 'hint fx-hint', text: sup.reason }) : null,

      lbl(_t('Gevoeligheid')),
      opts([
        ['off', _t('Altijd door'), _t('Geen filter op de stilte')],
        ['auto', _t('Automatisch'), _t('Past zich aan je omgeving aan')],
        ['manual', _t('Handmatig'), _t('Jij stelt de drempel in')]
      ], cfg.gate, (k) => set({ gate: k }), { off: false, auto: !sup.worklet, manual: !sup.worklet }),
      cfg.gate === 'manual' ? slider({ label: _t('Drempel'), min: -80, max: -10, step: 1, value: cfg.open, fmt: (v) => v + ' dB', on: (v) => set({ open: v }, false), dbl: FX_DEFAULT.open }) : null,
      gateOn ? slider({ label: _t('Nablijftijd'), min: 50, max: 1000, step: 50, value: cfg.hold, fmt: (v) => v + ' ms', on: (v) => set({ hold: v }, false), dbl: FX_DEFAULT.hold }) : null,
      cfg.gate === 'auto' && cfg.mode !== 'ai' ? h('p', { class: 'hint fx-hint', text: _t('Tip: automatisch werkt het best samen met "Sterk (AI)". Zonder AI kan de poort ruis van stemmen niet goed onderscheiden.') }) : null,
      gateOn ? h('p', { class: 'hint fx-hint', text: _t('Alleen geluid boven de drempel gaat naar de anderen. Zie je de balk hieronder groen worden terwijl je praat, dan hoort men je.') }) : null,

      h('div', { class: 'fx-test' }, meter, status, h('div', { class: 'fx-test-row' }, testBtn), loop),

      lbl(_t('Microfoon')),
      micSelect(),
      probeBox(),
      slider({ label: _t('Microfoonvolume'), min: 0, max: 200, step: 5, value: cfg.vol, fmt: (v) => v + '%', on: (v) => set({ vol: v }, false), dbl: 100 }),

      lbl(_t('Extra')),
      tog('hp', _t('Lage tonen wegfilteren'), _t('Haalt gebrom, ventilator en bonken op tafel weg (alles onder ca. 90 Hz).')),
      tog('echo', _t('Echo-onderdrukking'), _t('Voorkomt dat de anderen zichzelf horen als je geen koptelefoon draagt.')),
      tog('agc', _t('Automatische volumeregeling'), _t('Houdt je volume gelijk. Zet uit als je het volume zelf wilt bepalen.')),
      restartNote,
      h('p', { class: 'hint fx-hint', text: _t('Deze instellingen staan in je account en gelden op al je apparaten. Alleen de gekozen microfoon geldt per toestel, want elke microfoon heeft op elk toestel een eigen naam. Dubbelklik op een schuif om terug te gaan naar de standaardwaarde.') }),
      h('button', { class: 'ghost sm', type: 'button', onclick: () => set({ ...FX_DEFAULT }) }, _t('Alles terugzetten'))].filter(Boolean));   // replaceChildren zet null om in de tekst "null"
  }
  function micSelect() {
    const def = mics.find(m => m.id === 'default');   // v1.3.4: laat zien welke microfoon Windows/je toestel als standaard gebruikt
    const sel = h('select', { class: 'inp fx-mic', 'aria-label': _t('Microfoon') }, h('option', { value: '', text: def ? _t('Standaard: {0}', def.label) : _t('Standaardmicrofoon') }),
      mics.filter(m => m.id && m.id !== 'default').map(m => h('option', { value: m.id, text: m.label })));
    sel.value = cfg.device && mics.some(m => m.id === cfg.device) ? cfg.device : '';
    sel.addEventListener('change', () => set({ device: sel.value }, false));
    return sel;
  }
  /* v1.3.4: "Zoek mijn microfoon": luistert naar elke microfoon en naar de microfoon zoals in een gesprek (zie probeMics in audio-fx.js) */
  const probeStatus = h('p', { class: 'hint fx-hint' });
  async function runProbe() {
    if (test) stopTest();
    probe = 'busy'; paint();
    probeStatus.textContent = _t('Praat of tik nu een paar seconden op je microfoon…');
    const p = await probeMics(cfg, (name, i, n) => { probeStatus.textContent = _t('Praat of tik op je microfoon… ({0}/{1}) {2}', i, n, name); });
    if (!root.isConnected) return;
    if (p.fix) { await set({ ...(p.fix.device !== undefined ? { device: p.fix.device } : {}), ...(p.fix.compat !== undefined ? { compat: p.fix.compat } : {}) }, false); cfg = loadFx(); }   // gevonden: meteen toepassen
    probe = p; mics = await listMics(); paint();
  }
  function probeBox() {
    const intro = h('p', { class: 'hint fx-hint', text: _t('Werkt je microfoon niet in Infinitum, maar wel in andere apps? Druk op "Zoek mijn microfoon" en blijf praten. Infinitum luistert dan even naar elke microfoon en laat zien welke geluid geeft.') });
    const btn = h('button', { class: 'ghost sm', type: 'button', disabled: probe === 'busy', onclick: runProbe }, probe === 'busy' ? _t('Bezig met luisteren…') : _t('Zoek mijn microfoon'));
    const off = (cfg.compat || '').split(',').filter(k => COMPAT[k]);
    const compatNote = off.length && probe !== 'busy' ? h('p', { class: 'hint fx-hint' }, _t('Voor deze microfoon staat op dit toestel uit: {0}. ', off.map(k => COMPAT[k]).join(', ')),
      h('button', { class: 'fx-link', type: 'button', onclick: () => set({ compat: '' }) }, _t('Weer aanzetten'))) : null;
    if (!probe) return h('div', { class: 'fx-probe' }, intro, compatNote, btn);
    if (probe === 'busy') return h('div', { class: 'fx-probe' }, intro, btn, probeStatus);
    const ok = (r) => !r.err && !r.zero && r.peak != null && r.peak > -70;
    const best = probe.list.filter(ok).sort((a, b) => b.peak - a.peak)[0];
    const say = (r) => r.err ? (r.err === 'NotReadableError' ? _t('bezet door een ander programma of door Windows geblokkeerd') : r.err === 'NotAllowedError' ? _t('geen toestemming') : _t('kon niet open ({0})', r.err))
      : r.zero ? _t('geeft helemaal niets door') : r.peak == null ? _t('niet gemeten') : r.peak <= -70 ? _t('niets gehoord') : _t('geeft geluid');
    const cur = cfg.device || '';
    const rows = probe.list.map((r) => h('div', { class: 'fx-probe-row' + (ok(r) ? ' ok' : '') },
      h('span', { class: 'fx-probe-l' }, h('b', { text: r.label + (r.def ? _t(' (standaard)') : '') }), h('small', { text: say(r) + (r === best ? _t(' · het luidst') : '') })),
      ok(r) && r.id !== cur ? h('button', { class: 'ghost sm', type: 'button', onclick: () => { set({ device: r.id }); } }, _t('Gebruik deze')) : r.id === cur ? h('small', { text: _t('gekozen') }) : null));
    const c = probe.chain, f = probe.fix;
    const chainTxt = !c ? '' : f ? _t('Opgelost: zoals in een gesprek kwam er niets door. Infinitum gebruikt nu "{0}"{1} (alleen op dit toestel). Druk op "Microfoon testen" of bel om het te proberen.', f.label, (f.off.length ? _t(', zonder ') + f.off.join(', ') : ''))
      : c.ok ? _t('Zoals in een gesprek komt je geluid goed door.')
      : _t('Zoals in een gesprek komt er niets door, ook niet met minder geluidsverwerking. Druk op "Gegevens kopiëren" en stuur het verslag door.');
    const copyBtn = h('button', { class: 'ghost sm', type: 'button', onclick: async () => {
      const txt = probeReport(probe);
      try { await navigator.clipboard.writeText(txt); copyBtn.textContent = _t('Gekopieerd'); }
      catch { copyBtn.replaceWith(h('textarea', { class: 'inp fx-probe-txt', readonly: true, rows: 6, text: txt })); }
    } }, _t('Gegevens kopiëren'));
    return h('div', { class: 'fx-probe' },
      probe.err ? h('p', { class: 'hint fx-hint', text: _t('De microfoon kon niet worden geopend ({0}). {1}', probe.err, micHelp('busy')) }) : null,
      !probe.err && !probe.list.length ? h('p', { class: 'hint fx-hint', text: _t('Er is geen microfoon gevonden.') }) : null,
      ...rows,
      compatNote,
      chainTxt ? h('p', { class: 'hint fx-hint' + (f ? ' fx-fixed' : ''), text: chainTxt }) : null,
      !probe.err && probe.list.length && !best ? h('p', { class: 'hint fx-hint', text: micHelp('silent') }) : null,
      h('div', { class: 'fx-test-row' }, btn, copyBtn),
      h('p', { class: 'hint fx-hint', text: _t('Werkt het nog steeds niet? Druk op "Gegevens kopiëren" en stuur het in een chat naar de beheerder. Er staan geen opnames in, alleen de namen van je microfoons en hun niveau.') }));
  }
  listMics().then(m => { mics = m; if (root.isConnected && !test) paint(); });
  paint();
  return root;
}
