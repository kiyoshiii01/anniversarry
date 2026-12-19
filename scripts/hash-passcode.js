// Usage: node scripts/hash-passcode.js 123456
// Prints the SHA-256 hash to paste into www/js/content.js (PASSCODE_HASH).
const crypto = require('crypto');
const code = process.argv[2] || '';
if (!/^[0-9]{6}$/.test(code)) { console.error('Give a 6-digit code, e.g.  node scripts/hash-passcode.js 123019'); process.exit(1); }
console.log(crypto.createHash('sha256').update('7yrs:' + code).digest('hex'));
