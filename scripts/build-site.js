#!/usr/bin/env node
/**
 * Assemble the website into _site/ (what Amplify serves).
 *
 * site/ holds the pages, demo sites and images. The build adds the framework
 * files beside them, so every public URL stays where it was before the move:
 * /docs.html, /school/, /santy.css, /santy-jit.js, /dist/santy-next.css.
 *
 *   node scripts/build-site.js [outDir]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

/**
 * Why `out` must not be emptied, or null. The build starts with `rm -rf out`,
 * so `node scripts/build-site.js .` used to delete the whole checkout.
 * Refused: the repo root, site/ or anything inside it (the sources), and any
 * folder that contains either (/, the home folder, the repo's parent…).
 */
function unsafeOutDir(out, root = ROOT) {
  const real = p => { try { return fs.realpathSync(p); } catch (_) { return path.resolve(p); } };
  const o = real(out);
  const r = real(root);
  const site = real(path.join(root, 'site'));
  const within = (child, parent) => {
    const rel = path.relative(parent, child);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  };
  if (o === r) return 'it is the repository root';
  if (within(o, site)) return 'it is site/ or inside it (the website sources)';
  if (within(r, o)) return 'it contains the repository';
  return null;
}

module.exports = { unsafeOutDir };
if (require.main !== module) return;

const OUT = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
const why = unsafeOutDir(OUT);
if (why) {
  console.error(`Refusing to use ${OUT} as the output folder: ${why}. Pick a new folder such as _site.`);
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'site'), OUT, { recursive: true });
for (const f of fs.readdirSync(ROOT)) {
  if (/\.(css|js)$/.test(f) && fs.statSync(path.join(ROOT, f)).isFile()) {
    fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
  }
}
// The AI prompt file, which the homepage offers as a download.
fs.copyFileSync(path.join(ROOT, 'santycss.context.md'), path.join(OUT, 'santycss.context.md'));
fs.cpSync(path.join(ROOT, 'dist'), path.join(OUT, 'dist'), { recursive: true });
console.log(`Site assembled in ${path.relative(process.cwd(), OUT) || '.'}`);
