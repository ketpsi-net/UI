// Adds the files npm shows on a package page to a package folder before `npm pack` / `npm publish`, and removes them
// afterwards: README.md (made from doc/README.md) and LICENSE (from the repository root).
//
//   node scripts/package-files.mjs add [packageDir] [sourceDir]
//   node scripts/package-files.mjs remove [packageDir]
//
// packageDir defaults to the current folder, where npm runs prepack and postpack. sourceDir is the folder holding
// doc/ when it is not packageDir (the Angular build output); doc/ is then copied in too. A README.md or LICENSE the
// package already has is kept. Relative links in doc/README.md are rewritten to work from the package root; links to
// files outside the package become plain text, because those files are not in the tarball.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [command, packageArg = '.', sourceArg] = process.argv.slice(2);
const packageDir = resolve(packageArg);
const sourceDir = resolve(sourceArg ?? packageDir);
// The list of added files lives outside the package, so it can never end up in the tarball (a folder without a
// `files` field, like the Angular build output, would pack it).
const record = join(tmpdir(), 'ketpsi-package-files', `${createHash('sha256').update(packageDir).digest('hex').slice(0, 16)}.txt`);

if (command === 'add') {
  const added = [];
  const readme = join(sourceDir, 'doc', 'README.md');
  if (!existsSync(join(packageDir, 'README.md')) && existsSync(readme)) {
    const text = rewriteLinks(readFileSync(readme, 'utf8'), dirname(readme), sourceDir);
    writeFileSync(join(packageDir, 'README.md'), text);
    added.push('README.md');
  }
  if (!existsSync(join(packageDir, 'LICENSE'))) {
    cpSync(join(root, 'LICENSE'), join(packageDir, 'LICENSE'));
    added.push('LICENSE');
  }
  if (sourceDir !== packageDir && existsSync(join(sourceDir, 'doc'))) {
    cpSync(join(sourceDir, 'doc'), join(packageDir, 'doc'), { recursive: true });
    added.push('doc');
  }
  mkdirSync(dirname(record), { recursive: true });
  writeFileSync(record, added.join('\n'));
} else if (command === 'remove') {
  if (existsSync(record)) {
    for (const file of readFileSync(record, 'utf8').split('\n').filter(Boolean)) {
      rmSync(join(packageDir, file), { recursive: true, force: true });
    }
    rmSync(record);
  }
} else {
  console.error('usage: node scripts/package-files.mjs add|remove [packageDir] [sourceDir]');
  process.exit(1);
}

/** Makes the relative links of a Markdown file in `fromDir` relative to `packageRoot`, or plain text outside it. */
function rewriteLinks(markdown, fromDir, packageRoot) {
  return markdown.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g, (match, bang, text, target) => {
    if (/^([a-z][a-z0-9+.-]*:|#)/i.test(target)) return match;
    const hashAt = target.indexOf('#');
    const path = hashAt < 0 ? target : target.slice(0, hashAt);
    const hash = hashAt < 0 ? '' : target.slice(hashAt);
    const fromRoot = relative(packageRoot, resolve(fromDir, path));
    if (fromRoot.startsWith('..')) return bang ? '' : text;
    return `${bang}[${text}](${fromRoot.split(sep).join('/')}${hash})`;
  });
}
