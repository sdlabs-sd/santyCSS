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
const OUT = path.resolve(process.argv[2] || path.join(ROOT, '_site'));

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
