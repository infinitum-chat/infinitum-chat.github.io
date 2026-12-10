// 1.1.22: is deze computer een laptop of een vaste computer? De website toont dan een laptop- of computer-icoontje in plaats van een bolletje.
// Mac: modelnaam (MacBook...) of een interne batterij. Windows: de behuizing (ChassisTypes) of een batterij. Linux: /sys.
// Antwoord: 'laptop', 'desktop' of '' (weet het niet). Eén keer uitzoeken, daarna onthouden.
const { execFile } = require('child_process');
const fs = require('fs');

const run = (cmd, args) => new Promise((res) => {
  try { execFile(cmd, args, { timeout: 6000, windowsHide: true }, (err, out) => res(err ? '' : String(out || ''))); }
  catch (e) { res(''); }
});
// SMBIOS-behuizingen: draagbaar (laptop, notebook, sub-notebook, convertible, detachable, tablet...) tegenover vaste computers
const LAPTOP_CHASSIS = [8, 9, 10, 11, 12, 14, 30, 31, 32];
const DESKTOP_CHASSIS = [3, 4, 5, 6, 7, 13, 15, 16, 17, 23, 24, 35, 36];
const fromChassis = (nums) => {
  if (nums.some((n) => LAPTOP_CHASSIS.includes(n))) return 'laptop';
  if (nums.some((n) => DESKTOP_CHASSIS.includes(n))) return 'desktop';
  return '';
};

async function mac() {
  const model = (await run('/usr/sbin/sysctl', ['-n', 'hw.model'])).trim();
  if (/^MacBook/i.test(model)) return 'laptop';
  // nieuwere Macs heten "Mac14,2" e.d.: dan zegt de batterij het (MacBooks hebben er een, iMac/Mac mini/Mac Studio/Mac Pro niet)
  const batt = await run('/usr/bin/pmset', ['-g', 'batt']);
  if (/InternalBattery/i.test(batt)) return 'laptop';
  return model ? 'desktop' : '';
}
async function win() {
  const ps = 'powershell.exe';
  const out = await run(ps, ['-NoProfile', '-NonInteractive', '-Command',
    "$c=(Get-CimInstance Win32_SystemEnclosure).ChassisTypes -join ',';$b=@(Get-CimInstance Win32_Battery).Count;Write-Output \"$c;$b\""]);
  const [c, b] = out.trim().split(';');
  const k = fromChassis(String(c || '').split(',').map((x) => parseInt(x, 10)).filter((n) => n > 0));
  if (k) return k;
  if (parseInt(b, 10) > 0) return 'laptop';
  return out.trim() ? 'desktop' : '';
}
async function linux() {
  try { if (fs.readdirSync('/sys/class/power_supply').some((n) => /^BAT/i.test(n))) return 'laptop'; } catch (e) {}
  try { return fromChassis([parseInt(fs.readFileSync('/sys/class/dmi/id/chassis_type', 'utf8'), 10)]) || 'desktop'; } catch (e) {}
  return '';
}

let cached = null;
function detect() {
  if (!cached) {
    const f = process.platform === 'darwin' ? mac : process.platform === 'win32' ? win : linux;
    cached = f().catch(() => '').then((k) => (k === 'laptop' || k === 'desktop' ? k : ''));
  }
  return cached;
}
module.exports = { detect, fromChassis };
