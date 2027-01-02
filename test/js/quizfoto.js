/* Quiz: een foto zoeken op internet. fotoZoek({ begin, kies }) opent het venster; kies({ d, w }) krijgt de foto (verkleind, als data-adres) en het zoekwoord.
   Zonder sleutel en rechtstreeks vanuit de browser: Wikipedia (kent Nederlandse woorden: één duidelijke foto per onderwerp, en de Engelse naam) en daarna Wikimedia Commons (veel foto's, zoekt het best op die Engelse naam).
   Openverse kan niet: dat staat zonder sleutel maar 10 zoekopdrachten per dag toe. Alleen vrije foto's; vraagt de licentie om een naam, dan komt die klein onderin de foto. NIET houdt 18+ tegen (woord, titel en categorieën). */
import { _t, lang } from './i18n.js?v=1.0.129';
import { h, IC, toast, venster } from './quizui.js?v=1.0.48';
import { klein } from './quiznet.js?v=1.0.49';
const haal = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout?.(12000), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw Object.assign(new Error('http ' + r.status), { status: r.status }); return r.json(); };
const kaal = (s) => { const e = new DOMParser().parseFromString(String(s || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim(); return e.length > 48 ? e.slice(0, 47) + '…' : e; };
const WM = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\//, API = (host, o) => haal(`https://${host}/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', ...o }));
const NIET = /\b(nud(e|es|ity|ism|ists?)|naakt\w*|naked|topless|sex(e|y|ual\w*|toys?)?|seks\w*|porn\w*|porno\w*|erotic\w*|erotisch\w*|penis\w*|vagina\w*|vulva\w*|genital\w*|geslachtsde\w*|breasts?|borsten|nipples?|tepels?|buttocks|anus|bdsm|fetish\w*|masturbat\w*|hentai|orgasm\w*|ejaculat\w*|erections?|condoms?|lingerie|strip(per|pers|tease)|playboy|corpses?|gore|autopsy|executions?|mutilat\w*|suicid\w*)\b/i;
const lijst = (j) => (j.query?.pages || []).sort((a, b) => a.index - b.index);
async function wiki(w, taal) {   // geeft ook de Engelse naam van het onderwerp, voor Commons
  const l = lijst(await API(taal + '.wikipedia.org', { generator: 'search', gsrsearch: w, gsrlimit: 12, prop: 'pageimages|langlinks', lllang: 'en', lllimit: 50, piprop: 'thumbnail|name', pithumbsize: 500, pilimit: 12, pilicense: 'free' })), deel = w.toLowerCase().split(/\s+/).map((x) => x.slice(0, 5)), over = (p) => deel.every((d) => p.title.toLowerCase().includes(d)), k = l.find(over);   // Wikipedia zoekt ook in de tekst: alleen wat echt zo heet
  return { l: l.filter((p) => p.thumbnail && over(p) && !/distribution|_map\b|locat/i.test(p.pageimage) && WM.test(p.thumbnail.source) && !NIET.test(p.title + ' ' + p.pageimage.replace(/_/g, ' '))).map((p) => ({ id: p.pageimage.replace(/_/g, ' '), t: p.title, mini: p.thumbnail.source, host: taal + '.wikipedia.org' })), en: String(k?.langlinks?.[0]?.title || '').replace(/ \(.*\)$/, '') };
}
async function commons(w, vanaf) {
  const j = await API('commons.wikimedia.org', { generator: 'search', gsrnamespace: 6, gsrlimit: 30, gsroffset: vanaf, gsrsearch: w + (/\b(\w*vlag|flag|logo|kaart|map|wapen|coat of arms|icon)\b/i.test(w) ? ' filetype:bitmap|drawing' : ' filetype:bitmap'), prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 500, iiextmetadatafilter: 'Categories' });
  return { l: lijst(j).filter((p) => { const i = p.imageinfo?.[0]; return i && WM.test(i.thumburl || '') && !NIET.test(p.title + ' ' + (i.extmetadata?.Categories?.value || '')); }).map((p) => ({ id: p.title.replace(/^[^:]*:/, ''), t: p.title.replace(/^[^:]*:|\.\w+$/g, ''), mini: p.imageinfo[0].thumburl, host: 'commons.wikimedia.org' })), verder: j.continue?.gsroffset || 0 };
}
/* de grotere versie, en van wie de foto is */
async function wikiGroot(x) {
  const i = (await API(x.host, { titles: 'File:' + x.id, prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 1280, iiextmetadatafilter: 'Artist|LicenseShortName' })).query?.pages?.[0]?.imageinfo?.[0], m = i?.extmetadata || {}, lic = kaal(m.LicenseShortName?.value);
  return { groot: i && WM.test(i.thumburl || '') ? i.thumburl : x.mini, van: !lic || /^(cc0|public domain|pd\b)/i.test(lic) ? '' : [kaal(m.Artist?.value), lic].filter(Boolean).join(' · ') };
}
const blob = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout?.(20000), referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error('http ' + r.status); const b = await r.blob(); if (!/^image\//.test(b.type)) throw new Error('geen foto'); return b; };
async function maak(x) {
  const o = await wikiGroot(x);
  let b; try { b = await blob(o.groot); } catch { b = await blob(x.mini); }
  if (!o.van) return klein(b);
  const m = await createImageBitmap(b), s = Math.min(1, 1280 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * s); c.height = Math.round(m.height * s);
  const k = c.getContext('2d'), z = Math.max(10, Math.round(Math.min(c.width, c.height) / 45)); k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); k.drawImage(m, 0, 0, c.width, c.height);
  k.font = z + 'px sans-serif'; k.textBaseline = 'middle'; const br = Math.min(c.width, k.measureText(o.van).width + z), hg = Math.round(z * 1.7); k.fillStyle = 'rgba(0,0,0,.55)'; k.fillRect(c.width - br, c.height - hg, br, hg); k.fillStyle = '#fff'; k.fillText(o.van, c.width - br + z / 2, c.height - hg / 2, br - z);
  return klein(await new Promise((ok, mis) => c.toBlob((y) => (y ? ok(y) : mis(new Error('leeg'))), 'image/png')));
}
export function fotoZoek({ begin = '', kies }) {
  let beurt = 0, vanaf = 0, en = '', bezig = false, w = '', t = 0; const gezien = new Set();
  const uit = h('div', { class: 'fz-uit' }), stand = h('p', { class: 'hint', role: 'status', text: _t('Typ wat je zoekt, bijvoorbeeld een dier, gebouw of land.') }), meer = h('button', { type: 'button', class: 'kn stil', hidden: true, text: _t('Meer laden'), onclick: () => laad(false) });
  const veld = h('input', { class: 'inp', type: 'search', maxLength: 80, value: begin, autocomplete: 'off', enterKeyHint: 'search', placeholder: _t('Zoek een foto'), 'aria-label': _t('Zoek een foto'), oninput: () => { clearTimeout(t); t = setTimeout(zoek, 600); }, onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); v.dicht(); } if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); zoek(); } } });
  const zoek = () => { const n = veld.value.trim(); if (n === w) return; w = n; beurt++; uit.replaceChildren(); gezien.clear(); meer.hidden = true; if (w.length < 2) { w = ''; stand.textContent = ''; return; } laad(true); };
  const zet = (l) => { for (const x of l) { if (gezien.has(x.id)) continue; gezien.add(x.id); const i = h('img', { alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', src: x.mini }), b = h('button', { type: 'button', class: 'fz-f', title: x.t, 'aria-label': x.t || _t('Foto'), onclick: () => pak(x, b) }, i); i.onerror = () => b.remove(); uit.append(b); } };
  async function laad(nieuw) {
    const ik = beurt, oud = () => ik !== beurt || !v.el.isConnected; meer.disabled = true; let fout = 0;
    if (nieuw) { stand.textContent = _t('Zoeken…'); vanaf = 0; en = ''; if (NIET.test(w)) { stand.textContent = _t('Niets gevonden.'); return; } const r = await wiki(w, lang() === 'en' ? 'en' : 'nl').catch(() => { fout++; return null; }); if (oud()) return; if (r) { zet(r.l); en = r.en; } }
    const c = await commons(en || w, vanaf).catch(() => { fout++; return null; }); if (oud()) return; if (c) { zet(c.l); vanaf = c.verder; }
    meer.hidden = !vanaf; meer.disabled = false; stand.textContent = !nieuw && fout ? _t('Zoeken lukt nu niet. Probeer het straks nog eens.') : uit.children.length ? '' : fout ? _t('Zoeken lukt nu niet. Probeer het straks nog eens.') : _t('Niets gevonden.');
  }
  async function pak(x, b) { if (bezig) return; bezig = true; b.classList.add('laadt'); try { const d = await maak(x); if (!v.el.isConnected) return; await kies({ d, w }); v.dicht(); } catch (e) { toast(/^http|geen foto|leeg|fetch|abort|time/i.test(e.message + e.name) ? _t('Deze foto kan niet worden geladen. Kies een andere.') : e.message); } finally { bezig = false; b.classList.remove('laadt'); } }
  const v = venster(_t('Foto zoeken'), h('div', { class: 'fz' }, veld, stand, uit, meer), [], { breed: true, dicht: () => { clearTimeout(t); beurt++; } }); veld.focus(); if (begin) zoek();
}
