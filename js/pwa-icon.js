/* Het app-icoon op Xiaomi, Redmi en POCO. Chrome legt achter een "maskable" icoon altijd een witte plaat (vast in Chrome, ic_launcher.xml van de WebAPK).
   Andere telefoons snijden die weg, maar het startscherm van Xiaomi laat een groter stuk van het icoon zien: dan zie je een witte rand.
   Deze telefoons krijgen daarom een manifest met een gewoon, vierkant icoon tot aan de rand; het startscherm rondt de hoeken zelf af. */
(function () {
  var KEY = 'infinitum-xm-icon', link = document.querySelector('link[rel="manifest"]');
  if (!link || !/Android/.test(navigator.userAgent)) return;
  var set = function (on) { var f = on ? 'manifest-xm.webmanifest' : 'manifest.webmanifest'; if (link.getAttribute('href') !== f) link.setAttribute('href', f); };
  // modelnummers van Xiaomi beginnen met jaar en maand (2201117TY = Redmi Note 11, 23021RAA2Y); oudere heten M2101K6G, Mi 9T, Redmi of POCO
  var xm = function (m) { return /^(2\d(0[1-9]|1[0-2])[0-9A-Z]{3,}|M\d{4}[A-Z0-9]+|Mi[ -]|MIX|Redmi|POCO|Xiaomi)/i.test(m); };
  var ua = navigator.userAgent, m = /Android [\d.]+; ([^;)]+)/.exec(ua), old = null;
  try { old = localStorage.getItem(KEY); } catch (e) {}
  if (old === '1' || (m && xm(m[1].trim())) || /MiuiBrowser/.test(ua)) { set(true); return; }
  if (old === '0' || !navigator.userAgentData || !navigator.userAgentData.getHighEntropyValues) return;   // Chrome verbergt het model in de gewone tekst ("K"): apart vragen
  navigator.userAgentData.getHighEntropyValues(['model']).then(function (v) {
    if (!v.model) return;
    var on = xm(v.model); try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
    set(on);
  }).catch(function () {});
})();
