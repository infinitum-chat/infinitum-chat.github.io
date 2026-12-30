/* Berichten die nog niet bij de server zijn (tekst en GIF's).
   Je bericht staat meteen in de chat. Lukt versturen niet omdat er geen verbinding is, dan blijft het doorzichtig met een klokje staan en gaat het vanzelf alsnog weg,
   ook als je de app intussen sluit (het wacht op dit apparaat, per account). Weigert de server het later echt, dan staat er "Niet verstuurd".
   - stuur(item)     -> Promise<'klaar' | 'wacht'>; een weigering bij de allereerste poging komt terug als fout, dan gaat de tekst terug naar de typbalk
   - bij(chat, l)    de berichten van de server met de wachtende erachter
   C = { breng(item, er), er(item), teken(item), uitleg(fout), Timestamp }. er() zegt of het bericht toch al op de server staat (antwoord kwijt), breng() verstuurt (en slaat dan het bericht zelf over). */
const KEY = 'infinitum-wacht:', MAX = 200, STIL = 700, LANG = 20000, POGING = [2000, 4000, 8000, 15000, 30000];
// geen verbinding, of de server is even weg of heeft het te druk: later nog eens
export const later = (e) => { const s = e?.status; return s === 0 || s === 401 || s === 408 || s === 425 || s === 429 || s >= 500 || /unavailable|network-request-failed|deadline-exceeded/.test(e?.code || '') || (s === undefined && (!navigator.onLine || e?.name === 'TypeError' && /fetch|network|load failed/i.test(e?.message || ''))); };

export function createWachtrij(C) {
  let mem = [], uid = '', bezig = false, weer = false, t = 0, n = 0, weg = false, beurt = 0;   // weg = de laatste poging vond geen verbinding
  const klaar = new Map(), wachters = new Map();
  const lees = () => { try { const l = JSON.parse(localStorage.getItem(KEY + uid) || '[]'); return Array.isArray(l) ? l : []; } catch { return mem; } };
  const schrijf = (l) => { mem = l; try { if (l.length) localStorage.setItem(KEY + uid, JSON.stringify(l)); else localStorage.removeItem(KEY + uid); } catch { /* vol of uit: dan alleen zolang de app open is */ } };
  const pas = (id, f) => { const l = lees(), i = l.findIndex((x) => x.id === id); if (i < 0) return; if (f) f(l[i]); else l.splice(i, 1); schrijf(l); };
  const zelfde = (c, x) => c.type === x.soort && c.id === x.chat && (c.type === 'dm' || (c.cid || 'general') === (x.cid || 'general'));
  const meld = (id, r, fout) => { const w = wachters.get(id); wachters.delete(id); if (w) { if (fout) w[1](fout); else w[0](r); } };
  const af = (x) => { klaar.set(x.id, { ...x, op: Date.now() }); pas(x.id); meld(x.id, 'klaar'); };
  const slot = (f) => (navigator.locks?.request ? navigator.locks.request('infinitum-wacht-' + uid, f) : f());   // twee tabbladen versturen nooit hetzelfde bericht tegelijk

  async function weg_() {
    if (!uid) return; if (bezig) { weer = true; return; } bezig = true; clearTimeout(t); t = 0; const wie = uid, mijn = ++beurt;
    try {
      await slot(async () => {
        for (;;) {
          if (uid !== wie) return; const x = lees().find((y) => !y.fout); if (!x) { n = 0; weg = false; break; }
          const eerder = !!x.p || !wachters.has(x.id); let u = 0;
          try {
            await Promise.race([(async () => { const er = eerder && await C.er(x); await C.breng(x, er); })(), new Promise((_, nee) => { u = setTimeout(() => nee(Object.assign(new Error('te lang'), { status: 0 })), LANG); })]);
            if (uid !== wie) return; n = 0; weg = false; af(x); C.teken(x);
          } catch (e) {
            if (uid !== wie) return;
            if (later(e) && !(e.status === 500 && x.p > 8)) { const nieuw = !weg || !x.p; weg = true; pas(x.id, (y) => { y.p = (y.p || 0) + 1; }); for (const y of lees()) meld(y.id, 'wacht'); if (nieuw) C.teken(); t = setTimeout(weg_, POGING[Math.min(n++, POGING.length - 1)]); return; }
            if (!eerder && wachters.has(x.id)) { pas(x.id); meld(x.id, '', e); C.teken(); } else { pas(x.id, (y) => { y.fout = String(C.uitleg(e) || '').slice(0, 200) || '-'; }); C.teken(); }
          } finally { clearTimeout(u); }
        }
      });
    } catch { /* geen slot gekregen: straks opnieuw */ t ||= setTimeout(weg_, 4000); }
    if (mijn !== beurt) return; bezig = false; if (uid === wie && weer) { weer = false; if (!t) weg_(); } else weer = false;
  }
  const nu = () => { if (uid && lees().some((x) => !x.fout)) { n = 0; if (!bezig) weg_(); } };
  addEventListener('online', nu); document.addEventListener('visibilitychange', () => { if (!document.hidden) nu(); }); addEventListener('storage', (e) => { if (uid && e.key === KEY + uid) C.teken(); });

  return {
    start(u) { uid = u; n = 0; weg = false; if (lees().length) { C.teken(); weg_(); } },
    wis() { if (uid) schrijf([]); },
    stop() { uid = ''; beurt++; clearTimeout(t); t = 0; bezig = weer = false; klaar.clear(); for (const id of [...wachters.keys()]) meld(id, 'wacht'); },
    vol: () => lees().length >= MAX,
    stuur(x) {
      const l = lees(); x.t = Date.now(); l.push(x); schrijf(l); const p = new Promise((ja, nee) => wachters.set(x.id, [ja, nee])); C.teken();
      if (weg) meld(x.id, 'wacht'); else setTimeout(() => { if (lees().some((y) => y.id === x.id)) C.teken(); }, STIL + 20);   // gaat het snel, dan zie je geen klokje
      if (bezig) weer = true; else weg_(); return p;
    },
    bij(c, msgs) {
      const l = msgs.filter((m) => !m.lokaal); if (!uid || !c) return l; const er = new Set(l.map((m) => m.id)), hier = lees().filter((x) => zelfde(c, x)); if (!hier.length && !klaar.size) return l;
      for (const [id, x] of klaar) if (er.has(id) || Date.now() - x.op > 60000) klaar.delete(id);
      let ms = l[l.length - 1]?.createdAt?.toMillis?.() || 0; const maak = (x, op) => { ms = Math.max(ms, x.t); return { ...x.data, id: x.id, createdAt: C.Timestamp.fromMillis(ms), lokaal: true, fout: x.fout || '', wacht: !op && !x.fout && (weg || !!x.p || !navigator.onLine || Date.now() - x.t > STIL) }; };
      return [...l, ...[...klaar.values()].filter((x) => zelfde(c, x)).map((x) => maak(x, true)), ...hier.filter((x) => !er.has(x.id) && !klaar.has(x.id)).map((x) => maak(x))];
    },
    opnieuw(id) { pas(id, (x) => { x.fout = ''; x.p = 1; }); C.teken(); n = 0; if (!bezig) weg_(); },
    weg(id) { pas(id); meld(id, 'wacht'); C.teken(); }
  };
}
