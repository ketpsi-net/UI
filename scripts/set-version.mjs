// Gives every published @ketpsi package the same version and points their @ketpsi dependencies at it.
//
//   npm run version:set -- 0.2.0
//   npm run version:set -- 0.2.0-beta.1
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, ownInstall } from './packages.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error('usage: npm run version:set -- <major.minor.patch[-prerelease]>');
  process.exit(1);
}

for (const { dir } of all) {
  const path = join(root, dir, 'package.json');
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  manifest.version = version;
  for (const field of ['dependencies', 'peerDependencies']) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      if (name.startsWith('@ketpsi/')) manifest[field][name] = `^${version}`;
    }
  }
  writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${manifest.name} ${version}`);
}

// Keep package-lock.json in step with the new versions.
execSync('npm install --package-lock-only --ignore-scripts', { cwd: root, stdio: 'inherit' });
for (const { dir } of ownInstall) execSync('npm install --package-lock-only --ignore-scripts', { cwd: join(root, dir), stdio: 'inherit' });
