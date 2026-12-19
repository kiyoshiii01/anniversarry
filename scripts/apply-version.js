// Reads APP_VERSION from www/js/version.js and writes it into the Android project.
const fs = require('fs');
const src = fs.readFileSync('www/js/version.js', 'utf8');
const m = src.match(/APP_VERSION\s*=\s*["']([\d.]+)["']/);
if (!m) { console.error('APP_VERSION not found'); process.exit(1); }
const v = m[1];
const [a = 0, b = 0, c = 0] = v.split('.').map(n => parseInt(n, 10) || 0);
const code = a * 10000 + b * 100 + c;
const gradle = 'android/app/build.gradle';
let g = fs.readFileSync(gradle, 'utf8');
g = g.replace(/versionCode\s+\d+/, 'versionCode ' + code).replace(/versionName\s+"[^"]*"/, 'versionName "' + v + '"');
fs.writeFileSync(gradle, g);
if (process.env.GITHUB_ENV) fs.appendFileSync(process.env.GITHUB_ENV, 'APP_VERSION=' + v + '\n');
console.log('Version set to', v, '(code ' + code + ')');
