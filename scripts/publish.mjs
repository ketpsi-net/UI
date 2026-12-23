// Builds, tests and publishes every @ketpsi package to npm, in dependency order.
//
//   npm run release                  publish the current versions
//   npm run release -- --dry-run     build, test and show each tarball; publish nothing
//   npm run release -- --tag next    publish under a dist-tag other than "latest" (use it for prereleases)
//
// A package whose version is already on the registry is skipped, so a release that stopped halfway can be run again.
// Needs `npm login` (or a token in .npmrc) with publish rights on the @ketpsi scope.
// Every package's publishConfig.registry is the public npm registry, so a machine whose npm points at a mirror still
// publishes there; sign in with `npm login --registry=https://registry.npmjs.org/`.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, angular, ownInstall } from './packages.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const tagAt = args.indexOf('--tag');
const tag = tagAt >= 0 ? args[tagAt + 1] : undefined;
if (tagAt >= 0 && !tag) {
  console.error('--tag needs a name, for example --tag next');
  process.exit(1);
}

const run = (command, cwd = root) => execSync(command, { cwd, stdio: 'inherit' });
const versionOf = dir => JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')).version;
const isPublished = (name, version) => {
  try {
    const found = execSync(`npm view ${name}@${version} version --registry=https://registry.npmjs.org/`, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return found.trim() === version;
  } catch {
    return false; // not on the registry (npm view fails for an unknown package)
  }
};

const versions = new Set(all.map(({ dir }) => versionOf(dir)));
if (versions.size !== 1) {
  console.error(`The packages have different versions (${[...versions].join(', ')}). Run npm run version:set -- <version> first.`);
  process.exit(1);
}
const [version] = versions;
if (version.includes('-') && !tag) {
  console.error(`${version} is a prerelease; publish it with a tag (npm run release -- --tag next) so "latest" stays on a release.`);
  process.exit(1);
}

for (const { dir } of ownInstall) run(`npm --prefix ${dir} ci`);
run('npm run build');
for (const { dir } of ownInstall) run(`npm --prefix ${dir} run build`);
run('npm test');
run('npm run build:angular');

const flags = [dryRun && '--dry-run', tag && `--tag ${tag}`].filter(Boolean).join(' ');
for (const { name, dir } of all) {
  if (!dryRun && isPublished(name, version)) {
    console.log(`${name}@${version} is already on the registry; skipping.`);
    continue;
  }
  if (name === angular.name) {
    // ng-packagr writes the publishable package to its output folder, without our prepack scripts.
    run(`node scripts/package-files.mjs add "${angular.output}" "${angular.dir}"`);
    try {
      run(`npm publish ${flags}`, join(root, angular.output));
    } finally {
      run(`node scripts/package-files.mjs remove "${angular.output}"`);
    }
  } else if (ownInstall.some(own => own.name === name)) {
    run(`npm publish ${flags}`, join(root, dir));
  } else {
    run(`npm publish -w ${name} ${flags}`);
  }
}
console.log(dryRun ? `Dry run of ${version} done; nothing was published.` : `Published ${version}.`);
