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
  //    1.1.7: hooguit 20 s wachten (was 8 s). Een Mac vraagt de eerste keer om toestemming, en de eerste meting via wifi kan even duren;
  //    met 8 s kwam de fout soms al terwijl de toestemmingsvraag nog open stond.
  try {
    const geo = navigator.geolocation;
    if (geo && !geo.__infinitum) {
      const origGet = geo.getCurrentPosition.bind(geo), origWatch = geo.watchPosition.bind(geo);
      const wrap = (orig) => (ok, err, opts) => {
        const o2 = Object.assign({}, opts || {}); o2.timeout = Math.min(o2.timeout || 20000, 20000);
        return orig(ok, (e) => {
          if (!err) return;
          if (e && e.code === 3) err({ code: 2, message: 'Locatie is niet beschikbaar op dit apparaat.', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
          else err(e);
        }, o2);
      };
      geo.getCurrentPosition = wrap(origGet);
      geo.watchPosition = wrap(origWatch);
      geo.__infinitum = true;
    }
  } catch (e) { console.warn('Locatie:', e); }
})();
