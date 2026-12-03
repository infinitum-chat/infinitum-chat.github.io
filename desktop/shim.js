// Wordt door main.js in de pagina gezet zodra die geladen is (idempotent). Vult twee dingen aan die Electron niet heeft.
(() => {
  // 1. Pop-outvenster bij bellen: Electron heeft Document Picture-in-Picture niet. We maken een klein altijd-bovenaan venster
  //    (main.js maakt het venster aan voor window.open met de naam "infinitum-pip") en geven het terug zoals Chrome dat doet.
  try {
    if (!window.documentPictureInPicture || !window.documentPictureInPicture.__infinitum) {
      let cur = null;
      const dpip = new EventTarget();
      dpip.__infinitum = true;
      dpip.requestWindow = async (o) => {
        o = o || {};
        const w = window.open('about:blank', 'infinitum-pip', 'popup=yes,width=' + Math.round(o.width || 380) + ',height=' + Math.round(o.height || 160));
        if (!w) throw new DOMException('Het venster kon niet geopend worden.', 'NotAllowedError');
        cur = w;
        try { w.document.title = 'Infinitum'; } catch (e) {}
        // de site zet in het pop-outvenster een "nep" volledig scherm (klasse has-pfs op <html>); in de app maken we daar echt volledig scherm van
        try {
          let was = false;
          const sync = () => { const on = w.document.documentElement.classList.contains('has-pfs'); if (on !== was) { was = on; window.infinitumDesktop.pipFullscreen(on); } };
          new MutationObserver(sync).observe(w.document.documentElement, { attributes: true, attributeFilter: ['class'] });
        } catch (e) {}
        w.addEventListener('pagehide', () => { if (cur === w) cur = null; });
        return w;
      };
      Object.defineProperty(dpip, 'window', { get: () => (cur && !cur.closed ? cur : null) });
      Object.defineProperty(window, 'documentPictureInPicture', { value: dpip, configurable: true });
    }
  } catch (e) { console.warn('Pop-out:', e); }

  // 2. Locatie: gebruikt de locatiedienst van het systeem (main.js zet die aan). Kan het apparaat dat niet (geen locatieservice), dan een duidelijke
  //    "niet beschikbaar"-fout (code 2). Er wordt nooit een gok via het IP-adres gedaan.
  //    1.1.8: macOS meldt "locatie onbekend" (kCLErrorLocationUnknown) vaak meteen, terwijl hij een paar seconden later wel een locatie heeft
  //    (Apple: de dienst "blijft proberen"). Chromium geeft die eerste fout direct door; Safari wacht. Daarom proberen we het binnen de tijd
  //    opnieuw (elke 1,5 s, hooguit 25 s). Alleen "geweigerd" (code 1) geven we meteen door. De echte foutmelding gaat mee, voor de uitleg op de site.
  try {
    const geo = navigator.geolocation;
    if (geo && !geo.__infinitum) {
      const origGet = geo.getCurrentPosition.bind(geo), origWatch = geo.watchPosition.bind(geo);
      const LIMIT = 25000, PAUSE = 1500;
      const fail = (e, tries) => ({ code: 2, message: 'Locatie is niet beschikbaar op dit apparaat.' + (e && e.message ? ' (' + String(e.message).slice(0, 160) + (tries > 1 ? '; ' + tries + ' pogingen' : '') + ')' : ''), PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      geo.getCurrentPosition = (ok, err, opts) => {
        const o = Object.assign({}, opts || {});
        const end = Date.now() + Math.min(o.timeout || LIMIT, LIMIT);
        let tries = 0;
        const attempt = () => {
          tries++;
          origGet((p) => { if (ok) ok(p); }, (e) => {
            if (e && e.code === 1) { if (err) err(e); return; }
            if (end - Date.now() > PAUSE + 1000) { setTimeout(attempt, PAUSE); return; }
            if (err) err(fail(e, tries));
          }, Object.assign({}, o, { timeout: Math.max(1000, end - Date.now()) }));
        };
        attempt();
      };
      geo.watchPosition = (ok, err, opts) => {
        const o2 = Object.assign({}, opts || {}); o2.timeout = Math.min(o2.timeout || 20000, 20000);
        return origWatch(ok, (e) => { if (!err) return; if (e && e.code === 3) err(fail(e, 1)); else err(e); }, o2);
      };
      geo.__infinitum = true;
    }
  } catch (e) { console.warn('Locatie:', e); }
})();
