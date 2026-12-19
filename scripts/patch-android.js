// Keeps the same debug signing key for every build, so a new APK installs OVER the old one
// (uninstalling would erase the notes saved on the phone). Run after "cap add android".
const fs = require('fs');
const gradle = 'android/app/build.gradle';
let g = fs.readFileSync(gradle, 'utf8');
if (g.includes('gtiSigning')) process.exit(0);
const block = `
    // gtiSigning: fixed debug keystore from the repo root (debug.keystore)
    signingConfigs {
        debug {
            storeFile file('../../debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
`;
g = g.replace(/android\s*\{/, 'android {' + block);
fs.writeFileSync(gradle, g);
console.log('Patched', gradle, g.includes('gtiSigning') ? '(ok)' : '(no match)');
