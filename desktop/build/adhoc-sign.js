// Zonder Apple-certificaat verandert electron-builder de app (Info.plist) en wordt de handtekening ongeldig.
// macOS onthoudt dan geen toestemmingen (microfoon/camera): hij blijft opnieuw vragen. Daarom tekenen we de app hier
// lokaal ("ad-hoc") opnieuw, zodat de handtekening klopt.
const { execFileSync } = require('child_process');
const path = require('path');
exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.app');
  try {
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', '--entitlements', path.join(__dirname, 'entitlements.mac.plist'), app], { stdio: 'inherit' });
    execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' });
    console.log('Ad-hoc handtekening gezet en gecontroleerd:', app);
  } catch (e) { console.warn('Ad-hoc ondertekenen mislukt:', e.message); }
};
