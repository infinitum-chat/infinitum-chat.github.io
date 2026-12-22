// Een nep-game voor de test: één venster dat luistert naar regels op de invoer (mini, terug, verberg, toon, vol, uitvol, sluit).
import Cocoa
let app = NSApplication.shared
app.setActivationPolicy(.regular)
let win = NSWindow(contentRect: NSRect(x: 100, y: 100, width: 800, height: 600), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
win.isReleasedWhenClosed = false   // het programma bewaart het gesloten venster
win.collectionBehavior = [.fullScreenPrimary]
win.makeKeyAndOrderFront(nil); app.activate(ignoringOtherApps: true)
DispatchQueue.global().async {
  while let l = readLine() {
    DispatchQueue.main.async {
      switch l {
      case "mini": win.miniaturize(nil)
      case "terug": win.deminiaturize(nil); win.makeKeyAndOrderFront(nil)
      case "verberg": app.hide(nil)
      case "toon": app.unhide(nil); app.activate(ignoringOtherApps: true)
      case "vol", "uitvol": win.toggleFullScreen(nil)
      case "sluit": win.performClose(nil)
      default: break
      }
    }
  }
  DispatchQueue.main.async { app.terminate(nil) }
}
app.run()
