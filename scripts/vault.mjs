// Encrypts every themed picture, tip and text into public/vault/ (the only copy that goes to GitHub).
// Usage: VAULT_CODE=<parents' 3-digit code> npm run vault   (add --remove <topic/file> to delete a file)
// New files go in src/illustrations/<topic>/ (moved to private/, which git ignores). Files already in public/vault/ are kept.
import { createCipheriv, createDecipheriv, createHash, pbkdf2Sync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, cpSync } from 'node:fs';
import { join } from 'node:path';

const code = process.env.VAULT_CODE ?? '';
if (!/^\d{3}$/.test(code)) { console.error('Set VAULT_CODE to the 3-digit code'); process.exit(1); }
const key = pbkdf2Sync(code, 'naghashak-vault', 100000, 32, 'sha256');
const seal = data => {
  const iv = createHash('sha256').update(key).update(data).digest().subarray(0, 12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([Buffer.from('NQV1'), iv, c.update(data), c.final(), c.getAuthTag()]);
};

const open = data => {
  const d = createDecipheriv('aes-256-gcm', key, data.subarray(4, 16));
  d.setAuthTag(data.subarray(data.length - 16));
  return Buffer.concat([d.update(data.subarray(16, data.length - 16)), d.final()]);
};

// 0) what is already encrypted stays (a fresh clone has no private/ folder); a wrong code stops here
const kept = new Map();
if (existsSync('public/vault/manifest.bin')) {
  let old;
  try { old = JSON.parse(open(readFileSync('public/vault/manifest.bin')).toString()).files; }
  catch { console.error('Wrong code for the existing public/vault/ (nothing changed)'); process.exit(1); }
  for (const [rel, name] of Object.entries(old)) kept.set(rel, open(readFileSync(join('public/vault', name))));
}

// 1) themed folders (every subfolder of src/illustrations) move out of the source tree
mkdirSync('private/illustrations', { recursive: true });
for (const d of readdirSync('src/illustrations', { withFileTypes: true })) {
  if (!d.isDirectory() || d.name.endsWith('.audio')) continue;
  const to = join('private/illustrations', d.name);
  if (existsSync(to)) { cpSync(join('src/illustrations', d.name), to, { recursive: true }); rmSync(join('src/illustrations', d.name), { recursive: true }); }
  else renameSync(join('src/illustrations', d.name), to);
}

// 2) encrypt every file under a random-looking name; the real names live only inside the encrypted manifest
const walk = (dir, base = '') => readdirSync(dir).flatMap(n => statSync(join(dir, n)).isDirectory() ? walk(join(dir, n), `${base}${n}/`) : [`${base}${n}`]);
rmSync('public/vault', { recursive: true, force: true });
mkdirSync('public/vault', { recursive: true });
for (const rel of walk('private/illustrations')) kept.set(rel, readFileSync(join('private/illustrations', rel)));   // new or changed files win
if (process.argv[2] === '--remove') for (const rel of process.argv.slice(3)) kept.delete(rel);                    // e.g. --remove guards/05-x.svg
const files = {};
for (const [rel, plain] of kept) {
  const sealed = seal(plain);
  const name = createHash('sha256').update(key).update(rel).update(sealed).digest('hex').slice(0, 24) + '.bin';
  writeFileSync(join('public/vault', name), sealed);
  files[rel] = name;
}
writeFileSync('public/vault/manifest.bin', seal(Buffer.from(JSON.stringify({ files }))));
console.log(`${Object.keys(files).length} files encrypted into public/vault/`);
