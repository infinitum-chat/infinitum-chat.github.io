// De Mac-app ondertekenen (na het bouwen door electron-builder).
// Zonder Apple-certificaat verandert electron-builder de app (Info.plist) en wordt de handtekening ongeldig: macOS onthoudt dan geen toestemmingen.
//
// 1.1.8: met een VASTE handtekening als die er is. Vroeger kreeg elke versie een "ad-hoc" handtekening, en die is bij elke build anders.
// macOS koppelt toestemmingen (locatie, schermopname, microfoon, camera) aan de handtekening. Na elke update was Infinitum voor macOS dus
// een "andere" app: in Systeeminstellingen stond hij nog aan, maar dat gold voor de oude versie. Met een eigen certificaat (zelf gemaakt, gratis;
// zie LEESMIJ-desktop-1_1_8.md) blijft de handtekening bij elke update hetzelfde, en blijven toestemmingen staan.
// De GitHub-workflow zet het certificaat in een tijdelijke sleutelhanger en geeft MAC_SIGN_ID (de SHA-1 van het certificaat) en MAC_SIGN_KEYCHAIN door.
// Zonder die twee (of als het mislukt) valt dit terug op ad-hoc, zoals voorheen: de app werkt dan, maar toestemmingen vervallen bij een update.
const { execFileSync } = require('child_process');
const path = require('path');
exports.default = async function sign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.app');
  const ent = path.join(__dirname, 'entitlements.mac.plist');
  const id = process.env.MAC_SIGN_ID || '', kc = process.env.MAC_SIGN_KEYCHAIN || '';
  const run = (args) => execFileSync('codesign', args, { stdio: 'inherit' });
  let how = 'ad-hoc';
  if (id) {
    try {
      run(['--force', '--deep', '--timestamp=none', '--sign', id, ...(kc ? ['--keychain', kc] : []), '--entitlements', ent, app]);
      how = 'vast certificaat';
    } catch (e) { console.warn('::warning::Ondertekenen met het certificaat mislukt (' + e.message + '); terug naar ad-hoc. Toestemmingen op de Mac vervallen dan bij een update.'); }
  } else console.warn('::warning::Geen MAC_CERT_P12 ingesteld: de Mac-app wordt ad-hoc ondertekend. Toestemmingen (locatie, schermopname) vervallen dan bij elke update. Zie LEESMIJ-desktop-1_1_8.md.');
  try {
    if (how === 'ad-hoc') run(['--force', '--deep', '--sign', '-', '--entitlements', ent, app]);
    run(['--verify', '--deep', '--strict', app]);
    run(['-d', '-r-', app]);   // laat de vaste identiteit (designated requirement) in de bouwlog zien
    console.log('Ondertekend (' + how + ') en gecontroleerd:', app);
  } catch (e) { console.warn('Ondertekenen mislukt:', e.message); }
};
