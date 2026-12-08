// One-time: read a downloaded Google OAuth client_secret_*.json,
// apply client_id/client_secret to .env, then DELETE the JSON file.
// Prints only masked values — never the secrets themselves.
import { readdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const candidates = readdirSync(root).filter(
  (f) => /^client_secret_.*\.json$/i.test(f),
);

if (candidates.length !== 1) {
  console.error(`Expected exactly 1 client_secret_*.json, found ${candidates.length}`);
  process.exit(1);
}

const file = join(root, candidates[0]);
const raw = readFileSync(file, 'utf8');
let json;
try {
  json = JSON.parse(raw);
} catch (err) {
  console.error(`Not valid JSON: ${err.message}`);
  process.exit(1);
}

const block = json.web || json.installed || json;
const clientId = block.client_id;
const clientSecret = block.client_secret;

if (!clientId || !clientSecret) {
  console.error('client_id / client_secret missing in the JSON.');
  process.exit(1);
}
if (!/\.apps\.googleusercontent\.com$/.test(clientId)) {
  console.error('client_id does not look like a Google OAuth client id.');
  process.exit(1);
}
if (clientSecret.length < 20) {
  console.error('client_secret looks too short.');
  process.exit(1);
}

// ── Update .env (replace or append the two lines) ────────────────────
const envPath = join(root, '.env');
const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);

function setVar(name, value) {
  const idx = lines.findIndex((l) => l.startsWith(name + '='));
  if (idx === -1) lines.push(`${name}=${value}`);
  else lines[idx] = `${name}=${value}`;
}

setVar('GOOGLE_CLIENT_ID', clientId.trim());
setVar('GOOGLE_CLIENT_SECRET', clientSecret.trim());

// Callback default if somehow blank
const cbIdx = lines.findIndex((l) => l.startsWith('GOOGLE_CALLBACK_URL='));
if (cbIdx === -1 || lines[cbIdx].length <= 'GOOGLE_CALLBACK_URL='.length) {
  setVar('GOOGLE_CALLBACK_URL', 'http://localhost:3000/api/auth/google/callback');
}

writeFileSync(envPath, lines.join('\n'));

// ── Verify .env actually holds them ─────────────────────────────────
const check = readFileSync(envPath, 'utf8');
const idOk = check.includes(clientId.trim());
const secOk = check.includes(clientSecret.trim());
if (!idOk || !secOk) {
  console.error('Verification failed — .env does not contain the new values.');
  process.exit(1);
}

// ── Delete the credentials file (security) ──────────────────────────
unlinkSync(file);

console.log('Applied to .env:');
console.log('  GOOGLE_CLIENT_ID     = ' + clientId.slice(0, 18) + '… (len ' + clientId.length + ')');
console.log('  GOOGLE_CLIENT_SECRET = GOCSPX-… (len ' + clientSecret.length + ', masked)');
console.log('  Deleted credentials file: ' + candidates[0]);
console.log('Verify: .env contains both values. No secret printed.');
