// infinitum-tap.exe (Windows 10 2004+): het Windows-broertje van native/infinitum-tap/main.swift (desktopapp 1.1.18).
// Vangt het geluid van één programma op (rekordbox of Serato DJ) via WASAPI, zonder BlackHole, VB-Cable of Stereomix.
//
//   infinitum-tap.exe list                                  -> JSON op stdout: programma's die geluid (kunnen) maken
//   infinitum-tap.exe tap [--bundle serato] [--channels 1,2]
//       stdout: Float32 stereo (L R L R ...), stderr: JSON-regels ({"ok":true,...} / {"level":..} / {"warn":..} / {"error":..})
//
// Hoe het geluid wordt opgevangen:
//   - speelt het programma af op een apparaat met 4+ kanalen (een DJ-controller: MASTER = 1-2, koptelefoon = 3-4), dan vangen we dat
//     apparaat op ("loopback") en nemen we alleen kanaal 1-2: wat je cuet, hoort niemand. (mode "stream")
//   - anders (gewone speakers/koptelefoon, bijv. zonder controller) alleen het geluid van dat programma zelf ("process loopback"). (mode "process")
//   - Gebruikt het programma een ASIO-driver, dan gaat het geluid buiten Windows om en is er niets op te vangen: dan "no-session".
// Stoppen: stdin dicht (de app is weg) of het proces wordt beëindigd.

#ifndef UNICODE
#define UNICODE
#endif
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#define _CRT_SECURE_NO_WARNINGS
#include <windows.h>
#include <objbase.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <audiopolicy.h>
#include <tlhelp32.h>
#include <string>
#include <vector>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cstdint>
#include <cwchar>
#include <algorithm>

#ifdef _MSC_VER
#pragma comment(lib, "ole32.lib")
#pragma comment(lib, "user32.lib")
#endif

// ---- eigen definities (niet elke compiler heeft audioclientactivationparams.h) ----
struct InfLoopbackParams { DWORD TargetProcessId; DWORD ProcessLoopbackMode; };          // 0 = INCLUDE_TARGET_PROCESS_TREE
struct InfActivationParams { DWORD ActivationType; InfLoopbackParams ProcessLoopbackParams; };   // 1 = PROCESS_LOOPBACK
static const wchar_t *VAD_PROCESS_LOOPBACK = L"VAD\\Process_Loopback";
static const GUID IID_InfAgile = { 0x94ea2b94, 0xe9cc, 0x49e0, { 0xc0, 0xff, 0xee, 0x64, 0xca, 0x8f, 0x5b, 0x90 } };
static const GUID SUB_FLOAT = { 0x00000003, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };
static const GUID SUB_PCM = { 0x00000001, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };
static const PROPERTYKEY KEY_FriendlyName = { { 0xa45c254e, 0xdf1c, 0x4efd, { 0x80, 0x20, 0x67, 0xd1, 0x46, 0xa8, 0x50, 0xe0 } }, 14 };
typedef HRESULT (WINAPI *ActivateFn)(LPCWSTR, REFIID, PROPVARIANT *, IActivateAudioInterfaceCompletionHandler *, IActivateAudioInterfaceAsyncOperation **);

template <class T> static void rel(T *&p) { if (p) { p->Release(); p = nullptr; } }

// ---------- uitvoer ----------
static HANDLE hOut = INVALID_HANDLE_VALUE, hErr = INVALID_HANDLE_VALUE;
static CRITICAL_SECTION sayLock;

static std::string utf8(const std::wstring &w) {
  if (w.empty()) return std::string();
  int n = WideCharToMultiByte(CP_UTF8, 0, w.c_str(), (int)w.size(), nullptr, 0, nullptr, nullptr);
  std::string s(n, '\0');
  WideCharToMultiByte(CP_UTF8, 0, w.c_str(), (int)w.size(), &s[0], n, nullptr, nullptr);
  return s;
}
static std::string js(const std::string &s) {   // JSON-tekst met aanhalingstekens
  std::string o = "\"";
  for (unsigned char c : s) {
    if (c == '"' || c == '\\') { o += '\\'; o += (char)c; }
    else if (c < 0x20) { char b[8]; snprintf(b, sizeof b, "\\u%04x", c); o += b; }
    else o += (char)c;
  }
  return o + "\"";
}
static std::string js(const std::wstring &w) { return js(utf8(w)); }
static bool writeAll(HANDLE h, const void *p, DWORD n) {
  const char *c = (const char *)p;
  while (n) { DWORD w = 0; if (!WriteFile(h, c, n, &w, nullptr) || !w) return false; c += w; n -= w; }
  return true;
}
static void say(const std::string &json) {
  std::string l = json + "\n";
  EnterCriticalSection(&sayLock);
  writeAll(hErr, l.data(), (DWORD)l.size());
  LeaveCriticalSection(&sayLock);
}
[[noreturn]] static void fail(const char *code, const std::string &msg = std::string()) {
  say(std::string("{\"error\":") + js(std::string(code)) + (msg.empty() ? "" : ",\"message\":" + js(msg)) + "}");
  ExitProcess(2);
}
static std::string hx(HRESULT hr) { char b[16]; snprintf(b, sizeof b, "0x%08lx", (unsigned long)hr); return b; }

// ---------- processen ----------
static std::wstring lower(std::wstring s) { for (auto &c : s) c = (wchar_t)towlower(c); return s; }
struct Proc { DWORD pid, parent; std::wstring exe; };
static std::vector<Proc> allProcs() {
  std::vector<Proc> v;
  HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  if (s == INVALID_HANDLE_VALUE) return v;
  PROCESSENTRY32W e; e.dwSize = sizeof e;
  if (Process32FirstW(s, &e)) do { v.push_back({ e.th32ProcessID, e.th32ParentProcessID, e.szExeFile }); } while (Process32NextW(s, &e));
  CloseHandle(s);
  return v;
}
static std::wstring exeOf(DWORD pid, const std::vector<Proc> &all) {
  for (auto &p : all) if (p.pid == pid) return p.exe;
  return std::wstring();
}
static std::wstring nameOf(const std::wstring &exe) {   // "Serato DJ Lite.exe" -> "Serato DJ Lite"
  std::wstring n = exe;
  if (n.size() > 4 && lower(n.substr(n.size() - 4)) == L".exe") n.resize(n.size() - 4);
  return n;
}
static bool isOwn(const std::wstring &exe) { return lower(exe).rfind(L"infinitum", 0) == 0; }

// ---------- geluidssessies per afspeelapparaat ----------
struct Sess { DWORD pid; bool active; IMMDevice *dev; };
static IMMDeviceEnumerator *enumr = nullptr;
static std::vector<IMMDevice *> devs;
static void loadDevices() {
  for (auto d : devs) d->Release();
  devs.clear();
  IMMDeviceCollection *col = nullptr;
  if (FAILED(enumr->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, &col))) return;
  UINT n = 0; col->GetCount(&n);
  for (UINT i = 0; i < n; i++) { IMMDevice *d = nullptr; if (SUCCEEDED(col->Item(i, &d))) devs.push_back(d); }
  col->Release();
}
static std::vector<Sess> sessions() {
  std::vector<Sess> v;
  for (auto d : devs) {
    IAudioSessionManager2 *m = nullptr; IAudioSessionEnumerator *en = nullptr;
    if (FAILED(d->Activate(__uuidof(IAudioSessionManager2), CLSCTX_ALL, nullptr, (void **)&m))) continue;
    if (SUCCEEDED(m->GetSessionEnumerator(&en))) {
      int n = 0; en->GetCount(&n);
      for (int i = 0; i < n; i++) {
        IAudioSessionControl *c = nullptr; IAudioSessionControl2 *c2 = nullptr;
        if (FAILED(en->GetSession(i, &c))) continue;
        if (SUCCEEDED(c->QueryInterface(__uuidof(IAudioSessionControl2), (void **)&c2))) {
          DWORD pid = 0; AudioSessionState st = AudioSessionStateInactive;
          if (c2->IsSystemSoundsSession() != S_OK && SUCCEEDED(c2->GetProcessId(&pid)) && pid) {
            c2->GetState(&st);
            v.push_back({ pid, st == AudioSessionStateActive, d });
          }
          c2->Release();
        }
        c->Release();
      }
      en->Release();
    }
    m->Release();
  }
  return v;
}
static std::wstring devName(IMMDevice *d) {
  std::wstring r;
  IPropertyStore *ps = nullptr;
  if (SUCCEEDED(d->OpenPropertyStore(STGM_READ, &ps))) {
    PROPVARIANT v; PropVariantInit(&v);
    if (SUCCEEDED(ps->GetValue(KEY_FriendlyName, &v)) && v.vt == VT_LPWSTR && v.pwszVal) r = v.pwszVal;
    PropVariantClear(&v);
    ps->Release();
  }
  return r;
}

// ---------- list ----------
static int doList() {
  auto all = allProcs();
  struct App { std::wstring exe; bool playing; };
  std::vector<App> apps;
  auto add = [&](const std::wstring &exe, bool playing) {
    if (exe.empty() || isOwn(exe)) return;
    for (auto &a : apps) if (lower(a.exe) == lower(exe)) { a.playing = a.playing || playing; return; }
    apps.push_back({ exe, playing });
  };
  for (auto &s : sessions()) add(exeOf(s.pid, all), s.active);
  // DJ-programma's met een ASIO-driver hebben geen Windows-sessie: toch tonen (de tap geeft dan een duidelijke melding)
  for (auto &p : all) { auto l = lower(p.exe); if (l.find(L"rekordbox") != std::wstring::npos || l.find(L"serato") != std::wstring::npos) add(p.exe, false); }
  std::string o = "{\"apps\":[";
  for (size_t i = 0; i < apps.size(); i++) {
    if (i) o += ",";
    o += "{\"bundle\":" + js(apps[i].exe) + ",\"name\":" + js(nameOf(apps[i].exe)) + ",\"playing\":" + (apps[i].playing ? "true" : "false") + "}";
  }
  o += "]}\n";
  writeAll(hOut, o.data(), (DWORD)o.size());
  return 0;
}

// ---------- process loopback (alleen het geluid van één programma, met zijn subprocessen) ----------
class Done : public IActivateAudioInterfaceCompletionHandler {
 public:
  HANDLE ev = CreateEventW(nullptr, TRUE, FALSE, nullptr);
  HRESULT hr = E_FAIL;
  IAudioClient *client = nullptr;
  std::atomic<ULONG> refs{ 1 };
  virtual ~Done() { if (ev) CloseHandle(ev); }
  STDMETHODIMP QueryInterface(REFIID riid, void **pp) override {
    if (riid == __uuidof(IUnknown) || riid == __uuidof(IActivateAudioInterfaceCompletionHandler) || riid == IID_InfAgile) { *pp = this; AddRef(); return S_OK; }
    *pp = nullptr; return E_NOINTERFACE;
  }
  STDMETHODIMP_(ULONG) AddRef() override { return ++refs; }
  STDMETHODIMP_(ULONG) Release() override { ULONG r = --refs; if (!r) delete this; return r; }
  STDMETHODIMP ActivateCompleted(IActivateAudioInterfaceAsyncOperation *op) override {
    IUnknown *u = nullptr; HRESULT h2 = E_FAIL;
    hr = op->GetActivateResult(&h2, &u);
    if (SUCCEEDED(hr)) hr = h2;
    if (SUCCEEDED(hr) && u) hr = u->QueryInterface(__uuidof(IAudioClient), (void **)&client);
    if (u) u->Release();
    SetEvent(ev);
    return S_OK;
  }
};
static IAudioClient *processClient(DWORD pid, HRESULT &why) {
  HMODULE mm = LoadLibraryW(L"Mmdevapi.dll");
  ActivateFn act = mm ? (ActivateFn)(void *)GetProcAddress(mm, "ActivateAudioInterfaceAsync") : nullptr;
  if (!act) { why = E_NOTIMPL; return nullptr; }
  InfActivationParams ap = {};
  ap.ActivationType = 1;
  ap.ProcessLoopbackParams.TargetProcessId = pid;
  ap.ProcessLoopbackParams.ProcessLoopbackMode = 0;
  PROPVARIANT pv; PropVariantInit(&pv);
  pv.vt = VT_BLOB; pv.blob.cbSize = sizeof ap; pv.blob.pBlobData = (BYTE *)&ap;
  Done *h = new Done();
  IActivateAudioInterfaceAsyncOperation *op = nullptr;
  why = act(VAD_PROCESS_LOOPBACK, __uuidof(IAudioClient), &pv, h, &op);
  IAudioClient *c = nullptr;
  if (SUCCEEDED(why)) {
    if (WaitForSingleObject(h->ev, 10000) == WAIT_OBJECT_0) { why = h->hr; c = h->client; h->client = nullptr; }
    else why = HRESULT_FROM_WIN32(ERROR_TIMEOUT);
  }
  if (op) op->Release();
  h->Release();
  return c;
}

// ---------- tap ----------
static std::atomic<bool> stopping{ false };
static DWORD WINAPI stdinWatch(LPVOID) {
  HANDLE in = GetStdHandle(STD_INPUT_HANDLE);
  char b[64]; DWORD r = 0;
  while (ReadFile(in, b, sizeof b, &r, nullptr) && r) {}
  stopping = true;
  return 0;
}
static BOOL WINAPI onCtrl(DWORD) { stopping = true; return TRUE; }

enum Kind { K_FLOAT, K_I16, K_I24, K_I32 };

static int doTap(int argc, wchar_t **argv) {
  std::wstring want = L"rekordbox";
  int chA = 0, chB = 0;
  for (int i = 2; i + 1 < argc; i++) {
    if (!wcscmp(argv[i], L"--bundle")) want = lower(argv[++i]);
    else if (!wcscmp(argv[i], L"--channels")) { swscanf(argv[++i], L"%d,%d", &chA, &chB); }
  }
  // de processen van het programma
  auto findPids = [&](std::vector<Proc> &all) {
    std::vector<DWORD> v;
    for (auto &p : all) if (!isOwn(p.exe) && lower(p.exe).find(want) != std::wstring::npos) v.push_back(p.pid);
    return v;
  };
  auto all = allProcs();
  auto pids = findPids(all);
  if (pids.empty()) fail("no-app", utf8(want));
  // het hoofdproces: waarvan de ouder niet ook bij het programma hoort
  DWORD root = pids[0];
  for (DWORD p : pids) { DWORD par = 0; for (auto &q : all) if (q.pid == p) par = q.parent; if (std::find(pids.begin(), pids.end(), par) == pids.end()) { root = p; break; } }
  std::wstring app = nameOf(exeOf(root, all));
  auto mine = [&](DWORD pid) { return std::find(pids.begin(), pids.end(), pid) != pids.end(); };

  // op welk apparaat speelt het af? (een actieve sessie gaat voor; nog niets: even wachten, max 15 s)
  IMMDevice *dev = nullptr; bool waited = false;
  for (int t = 0; t < 31 && !dev; t++) {
    if (t) { if (!waited) { say("{\"status\":\"waiting\"}"); waited = true; } Sleep(500); loadDevices(); all = allProcs(); pids = findPids(all); }
    IMMDevice *any = nullptr;
    for (auto &s : sessions()) if (mine(s.pid)) { if (s.active) { dev = s.dev; break; } if (!any) any = s.dev; }
    if (!dev && any && t >= 6) dev = any;   // wel een sessie, maar (nog) stil: na 3 s gewoon dat apparaat
  }
  if (!dev) fail("no-session", utf8(app));   // waarschijnlijk een ASIO-driver: dan komt het geluid niet langs Windows
  dev->AddRef();
  std::wstring dname = devName(dev);

  // kanalen van dat apparaat
  IAudioClient *client = nullptr;
  WAVEFORMATEX *mix = nullptr;
  int devCh = 2;
  {
    IAudioClient *probe = nullptr;
    if (SUCCEEDED(dev->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr, (void **)&probe)) && SUCCEEDED(probe->GetMixFormat(&mix))) devCh = mix->nChannels;
    rel(probe);
  }
  std::string mode;
  int lIdx = 0, rIdx = 1;
  HANDLE ev = CreateEventW(nullptr, FALSE, FALSE, nullptr);
  // 1) DJ-controller (4+ kanalen): het apparaat opvangen, alleen MASTER (1-2) of de gekozen kanalen
  if ((devCh >= 4 || (chA > 0 && chB > 0)) && mix) {
    if (SUCCEEDED(dev->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr, (void **)&client)) &&
        SUCCEEDED(client->Initialize(AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK, 2000000, 0, mix, nullptr))) {
      mode = "stream";
      if (chA > 0 && chB > 0) { lIdx = std::min(chA, devCh) - 1; rIdx = std::min(chB, devCh) - 1; }
    } else rel(client);
  }
  // 2) anders: alleen het geluid van het programma zelf
  WAVEFORMATEX pf = {};
  if (!client) {
    HRESULT why = S_OK;
    client = processClient(root, why);
    if (!client) fail("activate-failed", hx(why));
    pf.wFormatTag = 3; pf.nChannels = 2; pf.nSamplesPerSec = 48000; pf.wBitsPerSample = 32; pf.nBlockAlign = 8; pf.nAvgBytesPerSec = 48000 * 8;
    DWORD fl = AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM;
    HRESULT hr = client->Initialize(AUDCLNT_SHAREMODE_SHARED, fl, 2000000, 0, &pf, nullptr);
    if (FAILED(hr)) {   // geen Float32: dan 16-bit
      rel(client);
      client = processClient(root, why);
      if (!client) fail("activate-failed", hx(why));
      pf.wFormatTag = 1; pf.wBitsPerSample = 16; pf.nBlockAlign = 4; pf.nAvgBytesPerSec = 48000 * 4;
      hr = client->Initialize(AUDCLNT_SHAREMODE_SHARED, fl, 2000000, 0, &pf, nullptr);
      if (FAILED(hr)) fail("tap-failed", "Initialize " + hx(hr));
    }
    client->SetEventHandle(ev);
    mode = devCh >= 4 ? "mixdown" : "process";   // mixdown: een controller, maar het apparaat opvangen lukte niet (cue kan meeklinken)
  }
  const WAVEFORMATEX *fmt = mode == "stream" ? mix : &pf;
  int ch = fmt->nChannels, bytes = fmt->wBitsPerSample / 8;
  Kind kind = K_FLOAT;
  if (fmt->wFormatTag == WAVE_FORMAT_EXTENSIBLE && fmt->cbSize >= 22) {
    const WAVEFORMATEXTENSIBLE *x = (const WAVEFORMATEXTENSIBLE *)fmt;
    if (IsEqualGUID(x->SubFormat, SUB_PCM)) kind = bytes == 2 ? K_I16 : bytes == 3 ? K_I24 : K_I32;
    else if (!IsEqualGUID(x->SubFormat, SUB_FLOAT)) fail("format", "onbekend formaat");
  } else if (fmt->wFormatTag == 1) kind = bytes == 2 ? K_I16 : bytes == 3 ? K_I24 : K_I32;
  else if (fmt->wFormatTag != 3) fail("format", "onbekend formaat");
  if (kind == K_FLOAT && bytes != 4) fail("format", "geen Float32");
  if (ch < 1) fail("format", "geen kanalen");
  lIdx = std::min(lIdx, ch - 1); rIdx = std::min(rIdx, ch - 1);
  if (ch == 1) rIdx = 0;
  double rate = fmt->nSamplesPerSec;

  IAudioCaptureClient *cap = nullptr;
  HRESULT hr = client->GetService(__uuidof(IAudioCaptureClient), (void **)&cap);
  if (FAILED(hr)) fail("tap-failed", "GetService " + hx(hr));
  hr = client->Start();
  if (FAILED(hr)) fail("tap-failed", "Start " + hx(hr));
  SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_TIME_CRITICAL);

  char nb[2][24];
  snprintf(nb[0], 24, "kanaal %d", lIdx + 1); snprintf(nb[1], 24, "kanaal %d", rIdx + 1);
  say("{\"ok\":true,\"rate\":" + std::to_string((int)rate) + ",\"device\":" + js(dname) + ",\"app\":" + js(app) + ",\"mode\":" + js(mode) +
      ",\"channels\":[" + std::to_string(lIdx + 1) + "," + std::to_string(rIdx + 1) + "],\"names\":" +
      (mode == "stream" ? "[" + js(std::string(nb[0])) + "," + js(std::string(nb[1])) + "]" : std::string("[]")) +
      ",\"tapChannels\":" + std::to_string(ch) + ",\"os\":\"windows\"}");

  CreateThread(nullptr, 0, stdinWatch, nullptr, 0, nullptr);
  SetConsoleCtrlHandler(onCtrl, TRUE);

  std::vector<float> out;
  float peak = 0;
  ULONGLONG lastTick = GetTickCount64(), loudSince = 0, startT = lastTick;
  int ticks = 0;
  auto sample = [&](const BYTE *f, int c) -> float {
    const BYTE *p = f + c * bytes;
    switch (kind) {
      case K_FLOAT: { float v; memcpy(&v, p, 4); return v; }
      case K_I16: { int16_t v; memcpy(&v, p, 2); return v / 32768.0f; }
      case K_I24: { int32_t v = (int32_t)((uint32_t)p[0] << 8 | (uint32_t)p[1] << 16 | (uint32_t)p[2] << 24); return (v >> 8) / 8388608.0f; }
      default: { int32_t v; memcpy(&v, p, 4); return v / 2147483648.0f; }
    }
  };
  while (!stopping) {
    WaitForSingleObject(ev, 10);
    UINT32 next = 0;
    while (!stopping && SUCCEEDED(hr = cap->GetNextPacketSize(&next)) && next) {
      BYTE *data = nullptr; UINT32 frames = 0; DWORD flags = 0;
      if (FAILED(hr = cap->GetBuffer(&data, &frames, &flags, nullptr, nullptr))) break;
      if (out.size() < frames * 2) out.resize(frames * 2);
      bool silent = (flags & AUDCLNT_BUFFERFLAGS_SILENT) || !data;
      for (UINT32 i = 0; i < frames; i++) {
        float l = 0, r = 0;
        if (!silent) { const BYTE *f = data + (size_t)i * fmt->nBlockAlign; l = sample(f, lIdx); r = sample(f, rIdx); }
        if (!std::isfinite(l)) l = 0;
        if (!std::isfinite(r)) r = 0;
        out[2 * i] = l; out[2 * i + 1] = r;
        peak = std::max(peak, std::max(std::fabs(l), std::fabs(r)));
      }
      cap->ReleaseBuffer(frames);
      if (frames && !writeAll(hOut, out.data(), frames * 8)) { stopping = true; break; }
    }
    if (FAILED(hr)) {   // apparaat weg (controller losgekoppeld) of de sessie is gestopt
      say("{\"ended\":true,\"reason\":" + js(hx(hr)) + "}");
      break;
    }
    ULONGLONG now = GetTickCount64();
    if (now - lastTick >= 500) {
      lastTick = now; ticks++;
      char b[64]; snprintf(b, sizeof b, "{\"level\":%.5f}", peak);
      say(b);
      if (peak > 0.0001f) loudSince = now;
      peak = 0;
      // speelt het programma wel af, maar komt er al 6 s alleen stilte binnen?
      if (ticks % 12 == 0 && now - (loudSince ? loudSince : startT) > 6000) {
        bool playing = false;
        for (auto &s : sessions()) if (mine(s.pid) && s.active) playing = true;
        if (playing) say("{\"warn\":\"silent\"}");
      }
    }
  }
  client->Stop();
  rel(cap); rel(client);
  if (mix) CoTaskMemFree(mix);
  dev->Release();
  return 0;
}

int wmain(int argc, wchar_t **argv) {
  InitializeCriticalSection(&sayLock);
  hOut = GetStdHandle(STD_OUTPUT_HANDLE);
  hErr = GetStdHandle(STD_ERROR_HANDLE);
  if (FAILED(CoInitializeEx(nullptr, COINIT_MULTITHREADED))) fail("com");
  if (FAILED(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, __uuidof(IMMDeviceEnumerator), (void **)&enumr))) fail("no-device");
  loadDevices();
  if (argc >= 2 && !wcscmp(argv[1], L"list")) return doList();
  if (argc >= 2 && !wcscmp(argv[1], L"tap")) return doTap(argc, argv);
  const char *u = "gebruik: infinitum-tap.exe list | tap [--bundle rekordbox] [--channels 1,2]\n";
  writeAll(hErr, u, (DWORD)strlen(u));
  return 64;
}
