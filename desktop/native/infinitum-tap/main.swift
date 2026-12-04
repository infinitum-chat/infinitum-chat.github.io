// infinitum-tap: het geluid van één programma (standaard rekordbox) op de Mac opvangen, zonder BlackHole of Loopback.
// Gebruikt de "process taps" van Core Audio (macOS 14.2 en nieuwer).
//
// Waarom zo: rekordbox stuurt naar de DDJ-FLX4 vier kanalen: MASTER L/R (1-2, wat de zaal hoort) en PHONES L/R (3-4, je cue).
// We tappen alleen de uitgang van rekordbox naar dat apparaat, per kanaal (geen stereomix), en nemen alleen MASTER L/R mee.
// Wat je cuet komt dus niet bij het publiek.
//
// Gebruik (de desktopapp start dit zelf):
//   infinitum-tap list                               -> JSON op stdout: programma's die geluid maken
//   infinitum-tap tap [--bundle rekordbox] [--channels 1,2]
//       stdout: ruwe Float32 stereo (L,R,L,R,...) op de samplerate uit het eerste statusbericht
//       stderr: één JSON-bericht per regel ({"ok":true,...}, {"level":0.4}, {"warn":"silent"}, {"error":"..."})
//   Stopt als stdin dichtgaat (de app is weg) of bij SIGTERM.
import Foundation
import CoreAudio
import AudioToolbox
import AppKit

signal(SIGPIPE, SIG_IGN)

// Altijd met write(2): FileHandle.write gooit een uitzondering (en crasht) als de lezer de pijp al dicht heeft.
func rawWrite(_ fd: Int32, _ data: Data) -> Bool {
  data.withUnsafeBytes { (b: UnsafeRawBufferPointer) -> Bool in
    guard let base = b.baseAddress else { return true }
    var off = 0
    while off < b.count {
      let w = Darwin.write(fd, base + off, b.count - off)
      if w < 0 { if errno == EINTR { continue }; return false }
      if w == 0 { return false }
      off += w
    }
    return true
  }
}
func say(_ o: [String: Any]) {
  guard var d = try? JSONSerialization.data(withJSONObject: o) else { return }
  d.append(0x0A)
  _ = rawWrite(2, d)
}
func fail(_ code: String, _ msg: String = "") -> Never { say(["error": code, "message": msg]); exit(2) }

let systemObject = AudioObjectID(kAudioObjectSystemObject)
let scopeGlobal = kAudioObjectPropertyScopeGlobal
let scopeOutput = kAudioObjectPropertyScopeOutput

func addr(_ sel: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal,
          _ el: AudioObjectPropertyElement = kAudioObjectPropertyElementMain) -> AudioObjectPropertyAddress {
  AudioObjectPropertyAddress(mSelector: sel, mScope: scope, mElement: el)
}

func ids(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> [AudioObjectID] {
  var a = addr(sel, scope)
  var size: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(obj, &a, 0, nil, &size) == noErr, size > 0 else { return [] }
  let n = Int(size) / MemoryLayout<AudioObjectID>.size
  var v = [AudioObjectID](repeating: 0, count: n)
  guard AudioObjectGetPropertyData(obj, &a, 0, nil, &size, &v) == noErr else { return [] }
  return Array(v.prefix(Int(size) / MemoryLayout<AudioObjectID>.size))
}

func str(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal,
         _ el: AudioObjectPropertyElement = kAudioObjectPropertyElementMain) -> String? {
  var a = addr(sel, scope, el)
  guard AudioObjectHasProperty(obj, &a) else { return nil }
  var size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
  var v: Unmanaged<CFString>? = nil
  let err = withUnsafeMutablePointer(to: &v) { AudioObjectGetPropertyData(obj, &a, 0, nil, &size, $0) }
  guard err == noErr, let s = v else { return nil }
  return s.takeRetainedValue() as String
}

func u32(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> UInt32? {
  var a = addr(sel, scope)
  var size = UInt32(MemoryLayout<UInt32>.size)
  var v: UInt32 = 0
  return AudioObjectGetPropertyData(obj, &a, 0, nil, &size, &v) == noErr ? v : nil
}

func asbd(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector) -> AudioStreamBasicDescription? {
  var a = addr(sel)
  var size = UInt32(MemoryLayout<AudioStreamBasicDescription>.size)
  var v = AudioStreamBasicDescription()
  return AudioObjectGetPropertyData(obj, &a, 0, nil, &size, &v) == noErr ? v : nil
}

struct Proc { let id: AudioObjectID; let pid: pid_t; let bundle: String; let playing: Bool }

func processes() -> [Proc] {
  ids(systemObject, kAudioHardwarePropertyProcessObjectList).map { o in
    Proc(id: o,
         pid: pid_t(bitPattern: u32(o, kAudioProcessPropertyPID) ?? 0),
         bundle: str(o, kAudioProcessPropertyBundleID) ?? "",
         playing: (u32(o, kAudioProcessPropertyIsRunningOutput) ?? 0) != 0)
  }
}

func appName(_ p: Proc) -> String {
  if p.pid > 0, let n = NSRunningApplication(processIdentifier: p.pid)?.localizedName, !n.isEmpty { return n }
  return p.bundle
}

let args = Array(CommandLine.arguments.dropFirst())
func arg(_ name: String) -> String? {
  guard let i = args.firstIndex(of: name), i + 1 < args.count else { return nil }
  return args[i + 1]
}

// ---------- list ----------
if args.first == "list" {
  var byBundle: [String: [String: Any]] = [:]
  var order: [String] = []
  for p in processes() where !p.bundle.isEmpty && !p.bundle.lowercased().hasPrefix("nl.infinitum") {
    if byBundle[p.bundle] == nil { byBundle[p.bundle] = ["bundle": p.bundle, "name": appName(p), "playing": false]; order.append(p.bundle) }
    if p.playing { byBundle[p.bundle]!["playing"] = true }
  }
  let apps = order.compactMap { byBundle[$0] }
  if var d = try? JSONSerialization.data(withJSONObject: ["apps": apps]) { d.append(0x0A); _ = rawWrite(1, d) }
  exit(0)
}

guard args.first == "tap" else {
  _ = rawWrite(2, Data("gebruik: infinitum-tap list | tap [--bundle rekordbox] [--channels 1,2]\n".utf8))
  exit(64)
}

// ---------- tap ----------
final class State {
  var tap = AudioObjectID(kAudioObjectUnknown)
  var agg = AudioObjectID(kAudioObjectUnknown)
  var procID: AudioDeviceIOProcID? = nil
  var gotData = false
  var peak: Float = 0
  var loudSince: Date? = nil
  var stopping = false
  var out = [Float](repeating: 0, count: 0)
}
let st = State()

func teardownAggregate() {
  if st.agg != kAudioObjectUnknown {
    if let p = st.procID { AudioDeviceStop(st.agg, p); AudioDeviceDestroyIOProcID(st.agg, p) }
    AudioHardwareDestroyAggregateDevice(st.agg)
  }
  st.procID = nil
  st.agg = AudioObjectID(kAudioObjectUnknown)
}
func cleanup() {
  st.stopping = true
  teardownAggregate()
  if st.tap != kAudioObjectUnknown { AudioHardwareDestroyProcessTap(st.tap); st.tap = AudioObjectID(kAudioObjectUnknown) }
}
func quit(_ code: Int32 = 0) -> Never { cleanup(); exit(code) }

let want = (arg("--bundle") ?? "rekordbox").lowercased()
let chArg: [Int] = (arg("--channels") ?? "").split(separator: ",").compactMap { Int($0.trimmingCharacters(in: .whitespaces)) }

func findProcs() -> [Proc] { processes().filter { $0.bundle.lowercased().contains(want) } }
var mine = findProcs()
guard !mine.isEmpty else { fail("no-app", want) }

// Op welk apparaat speelt het programma af? (bv. de DDJ-FLX4, of "rekordbox Aggregate Device")
func outDevice(_ ps: [Proc]) -> AudioObjectID? {
  for p in ps {
    if let d = ids(p.id, kAudioProcessPropertyDevices, scopeOutput).first { return d }
    if let d = ids(p.id, kAudioProcessPropertyDevices, scopeGlobal).first { return d }
  }
  return nil
}
var dev = outDevice(mine)
if dev == nil {
  say(["status": "waiting"])   // het programma speelt nog niets af: even wachten (max 15 s)
  for _ in 0..<30 {
    Thread.sleep(forTimeInterval: 0.5)
    mine = findProcs()
    if let d = outDevice(mine) { dev = d; break }
  }
}
if dev == nil, let d = ids(systemObject, kAudioHardwarePropertyDefaultOutputDevice).first { dev = d }
guard let device = dev, device != kAudioObjectUnknown else { fail("no-device") }
let devUID = str(device, kAudioDevicePropertyDeviceUID) ?? ""
let devName = str(device, kAudioObjectPropertyName) ?? devUID

// Kanalen van het apparaat (uitgang), met hun namen uit Audio-MIDI-configuratie ("DDJ-FLX4 MASTER L" ...)
struct Ch { let stream: Int; let idx: Int; let num: Int; let name: String }
var chans: [Ch] = []
var chNum = 1
for (si, s) in ids(device, kAudioDevicePropertyStreams, scopeOutput).enumerated() {
  let c = Int(asbd(s, kAudioStreamPropertyVirtualFormat)?.mChannelsPerFrame ?? 0)
  for i in 0..<c {
    chans.append(Ch(stream: si, idx: i, num: chNum, name: str(device, kAudioObjectPropertyElementName, scopeOutput, UInt32(chNum)) ?? ""))
    chNum += 1
  }
}
func side(_ name: String) -> String? {
  let u = name.uppercased().trimmingCharacters(in: .whitespaces)
  if u.hasSuffix(" L") || u.hasSuffix("LEFT") || u.hasSuffix("(L)") || u.hasSuffix("-L") || u.hasSuffix("_L") { return "L" }
  if u.hasSuffix(" R") || u.hasSuffix("RIGHT") || u.hasSuffix("(R)") || u.hasSuffix("-R") || u.hasSuffix("_R") { return "R" }
  return nil
}
var pickL: Ch? = nil, pickR: Ch? = nil
if chArg.count >= 2 {
  pickL = chans.first { $0.num == chArg[0] }
  pickR = chans.first { $0.num == chArg[1] }
} else {
  let master = chans.filter { let u = $0.name.uppercased(); return u.contains("MASTER") || u.contains("MAIN") }
  pickL = master.first { side($0.name) == "L" }
  pickR = master.first { side($0.name) == "R" && $0.stream == pickL?.stream }
}
if pickL == nil || pickR == nil || pickL!.stream != pickR!.stream {
  pickL = chans.first
  pickR = chans.count > 1 && chans[1].stream == chans[0].stream ? chans[1] : chans.first
}

// De tap: alleen het geluid van dit programma naar dit apparaat, per kanaal (geen stereomix, dan zat je cue erin).
var mode = "stream"
let procIDs: [AudioObjectID] = mine.map { $0.id }
var tapDesc: CATapDescription
if let l = pickL, !devUID.isEmpty {
  tapDesc = CATapDescription(processes: procIDs, deviceUID: devUID, stream: .init(l.stream))
} else {
  mode = "mixdown"
  tapDesc = CATapDescription(stereoMixdownOfProcesses: procIDs)
}
tapDesc.uuid = UUID()
tapDesc.name = "Infinitum DJ"
tapDesc.muteBehavior = .unmuted
var err = AudioHardwareCreateProcessTap(tapDesc, &st.tap)
if err != noErr && mode == "stream" {
  // lukt de tap per apparaat niet, dan de stereomix (let op: dan zit de cue er wel in)
  mode = "mixdown"
  tapDesc = CATapDescription(stereoMixdownOfProcesses: procIDs)
  tapDesc.uuid = UUID()
  tapDesc.name = "Infinitum DJ"
  tapDesc.muteBehavior = .unmuted
  err = AudioHardwareCreateProcessTap(tapDesc, &st.tap)
}
guard err == noErr else { fail("tap-failed", "AudioHardwareCreateProcessTap \(err)") }

guard let fmt = asbd(st.tap, kAudioTapPropertyFormat) else { quit(3) }
let tapCh = max(1, Int(fmt.mChannelsPerFrame))
guard fmt.mFormatFlags & kAudioFormatFlagIsFloat != 0, fmt.mBitsPerChannel == 32 else {
  say(["error": "format", "message": "geen Float32 (\(fmt.mFormatFlags), \(fmt.mBitsPerChannel) bit)"]); quit(3)
}
let lIdx = mode == "stream" ? min(pickL?.idx ?? 0, tapCh - 1) : 0
let rIdx = mode == "stream" ? min(pickR?.idx ?? 1, tapCh - 1) : min(1, tapCh - 1)

func writeAll(_ p: UnsafeRawPointer, _ n: Int) -> Bool {
  var off = 0
  while off < n {
    let w = Darwin.write(1, p + off, n - off)
    if w < 0 { if errno == EINTR { continue }; return false }
    if w == 0 { return false }
    off += w
  }
  return true
}

let ioQueue = DispatchQueue(label: "infinitum-tap.io", qos: .userInteractive)

// Een privé "aggregate device" met alleen de tap erin; daar lezen we uit.
// Eerst zonder echt apparaat erbij; komt er dan geen geluid, dan met het apparaat als klok (zoals Apple's voorbeeld).
func start(withClock: Bool) -> Bool {
  var desc: [String: Any] = [
    kAudioAggregateDeviceNameKey: "Infinitum DJ",
    kAudioAggregateDeviceUIDKey: "nl.infinitum.tap." + UUID().uuidString,
    kAudioAggregateDeviceIsPrivateKey: true,
    kAudioAggregateDeviceIsStackedKey: false,
    kAudioAggregateDeviceTapAutoStartKey: true,
    kAudioAggregateDeviceTapListKey: [[kAudioSubTapDriftCompensationKey: true, kAudioSubTapUIDKey: tapDesc.uuid.uuidString] as [String: Any]]
  ]
  if withClock && !devUID.isEmpty {
    desc[kAudioAggregateDeviceMainSubDeviceKey] = devUID
    desc[kAudioAggregateDeviceSubDeviceListKey] = [[kAudioSubDeviceUIDKey: devUID] as [String: Any]]
  } else {
    desc[kAudioAggregateDeviceSubDeviceListKey] = [] as [[String: Any]]
  }
  var agg = AudioObjectID(kAudioObjectUnknown)
  guard AudioHardwareCreateAggregateDevice(desc as CFDictionary, &agg) == noErr else { return false }
  st.agg = agg
  var pid: AudioDeviceIOProcID? = nil
  let e1 = AudioDeviceCreateIOProcIDWithBlock(&pid, agg, ioQueue) { _, inData, _, _, _ in
    if st.stopping { return }
    let abl = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: inData))
    // Alle kanalen op een rij (gemengd of per kanaal); de tap zit achteraan, na een eventueel echt apparaat.
    var ptrs: [(p: UnsafeMutablePointer<Float>, stride: Int, frames: Int)] = []
    for b in abl {
      guard let d = b.mData else { continue }
      let nc = max(1, Int(b.mNumberChannels))
      let frames = Int(b.mDataByteSize) / (4 * nc)
      let f = d.assumingMemoryBound(to: Float.self)
      for c in 0..<nc { ptrs.append((f + c, nc, frames)) }
    }
    guard !ptrs.isEmpty else { return }
    let base = max(0, ptrs.count - tapCh)
    let L = ptrs[min(ptrs.count - 1, base + lIdx)], R = ptrs[min(ptrs.count - 1, base + rIdx)]
    let frames = min(L.frames, R.frames)
    guard frames > 0 else { return }
    if st.out.count < frames * 2 { st.out = [Float](repeating: 0, count: frames * 2) }
    var pk: Float = 0
    for i in 0..<frames {
      let l = L.p[i * L.stride], r = R.p[i * R.stride]
      st.out[2 * i] = l; st.out[2 * i + 1] = r
      pk = max(pk, abs(l), abs(r))
    }
    st.gotData = true
    st.peak = max(st.peak, pk)
    let ok = st.out.withUnsafeBytes { writeAll($0.baseAddress!, frames * 8) }
    if !ok { st.stopping = true; DispatchQueue.main.async { quit(0) } }
  }
  guard e1 == noErr, let p = pid else { teardownAggregate(); return false }
  st.procID = p
  guard AudioDeviceStart(agg, p) == noErr else { teardownAggregate(); return false }
  return true
}

var clock = false
if !start(withClock: false) {
  clock = true
  if !start(withClock: true) { say(["error": "aggregate-failed"]); quit(3) }
}

say(["ok": true, "rate": fmt.mSampleRate, "device": devName, "app": mine.first.map(appName) ?? want, "mode": mode,
     "channels": [pickL?.num ?? 1, pickR?.num ?? 2], "names": [pickL?.name ?? "", pickR?.name ?? ""], "tapChannels": tapCh])

// stdin dicht = de app is weg: stoppen
Thread.detachNewThread {
  var buf = [UInt8](repeating: 0, count: 64)
  while true {
    let r = read(0, &buf, 64)
    if r <= 0 { DispatchQueue.main.async { quit(0) }; return }
  }
}
var sigSources: [DispatchSourceSignal] = []
for s in [SIGTERM, SIGINT, SIGHUP] {
  signal(s, SIG_IGN)
  let src = DispatchSource.makeSignalSource(signal: s, queue: .main)
  src.setEventHandler { quit(0) }
  src.resume()
  sigSources.append(src)
}

// Elke halve seconde: niveau doorgeven, en kijken of er wel geluid komt.
var ticks = 0
let timer = DispatchSource.makeTimerSource(queue: .main)
timer.schedule(deadline: .now() + 0.5, repeating: 0.5)
timer.setEventHandler {
  ticks += 1
  if !st.gotData && ticks == 6 && !clock {
    // na 3 s nog niets binnen: opnieuw, nu met het apparaat als klok
    teardownAggregate()
    clock = true
    if !start(withClock: true) { say(["error": "aggregate-failed"]); quit(3) }
    say(["status": "clock"])
  }
  let pk = st.peak
  st.peak = 0
  say(["level": Double(pk)])
  if pk > 0.0001 { st.loudSince = Date() }
  // speelt het programma wel af, maar komt er al 6 s alleen stilte binnen? Dan ontbreekt waarschijnlijk de toestemming.
  if ticks % 12 == 0 {
    let playing = findProcs().contains { $0.playing }
    let quietFor = Date().timeIntervalSince(st.loudSince ?? Date.distantPast)
    if playing && quietFor > 6 { say(["warn": "silent"]) }
  }
}
timer.resume()
dispatchMain()
