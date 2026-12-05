// 1.1.17: staat het venster echt in beeld op de Mac?
// Zet je Infinitum in volledig scherm (een eigen bureaublad) en veeg je naar een ander bureaublad, dan blijft Infinitum voor macOS
// de actieve app: het venster houdt de focus en Electron meldt niets. De site dacht daardoor dat je meekeek en gaf geen melding
// voor de chat die openstond. Hier vragen we het aan macOS zelf, via koffi (net als mac-location.js), zonder eigen native code:
//   [[view window] isOnActiveSpace]  -> staat het venster op het bureaublad dat je nu ziet?
//   [[view window] occlusionState]   -> is er iets van te zien (niet helemaal bedekt)? (NSWindowOcclusionStateVisible = 1 << 1)
// Lukt het laden niet, dan zegt dit altijd "in beeld" (het oude gedrag).

let api = null, loadFailed = false;

function load() {
  if (api || loadFailed) return api;
  try {
    const koffi = require('koffi');
    const objc = koffi.load('/usr/lib/libobjc.A.dylib');
    const sel = objc.func('void *sel_registerName(const char *name)');
    api = {
      koffi,
      sendPtr: objc.func('void *objc_msgSend(void *self, void *op)'),
      sendBool: objc.func('bool objc_msgSend(void *self, void *op)'),
      sendU64: objc.func('uint64_t objc_msgSend(void *self, void *op)'),
      S: { window: sel('window'), onSpace: sel('isOnActiveSpace'), occlusion: sel('occlusionState') }
    };
  } catch (e) {
    loadFailed = true;
    console.warn('Venster (Mac): laden lukte niet:', e && e.message);
  }
  return api;
}

// win = BrowserWindow; true = het venster staat op het huidige bureaublad en is (een deel) te zien
function inView(win) {
  if (process.platform !== 'darwin' || !win || win.isDestroyed()) return true;
  const a = load();
  if (!a) return true;
  try {
    const view = a.koffi.decode(win.getNativeWindowHandle(), 'void *');   // de NSView van het venster
    const nsWin = view && a.sendPtr(view, a.S.window);
    if (!nsWin) return true;
    if (!a.sendBool(nsWin, a.S.onSpace)) return false;
    return (Number(a.sendU64(nsWin, a.S.occlusion)) & 2) !== 0;
  } catch (e) {
    loadFailed = true; api = null;
    console.warn('Venster (Mac): uitlezen lukte niet:', e && e.message);
    return true;
  }
}

module.exports = { inView };
