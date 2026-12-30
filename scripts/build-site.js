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

// For AI tools: written from the class registry on every deploy.
const { llmsTxt, llmsFullTxt } = require('../lib/llms');
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist', 'santy-registry.json'), 'utf8'));
fs.writeFileSync(path.join(OUT, 'llms.txt'), llmsTxt(registry));
fs.writeFileSync(path.join(OUT, 'llms-full.txt'), llmsFullTxt(registry, fs.readFileSync(path.join(ROOT, 'santycss.context.md'), 'utf8')));

// The guides, from guides/*.md.
const guides = require('./guides').build(OUT);

// Each documentation page gets only the CSS it uses.
require('./site-css').build(OUT, guides);

/**
 * The day a page's source last changed, or null when git can't say. A shallow
 * clone dates every file to its newest commit, and a wrong date is worse than none.
 */
const { spawnSync } = require('child_process');
const git = (...args) => { const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; };
const hasHistory = git('rev-parse', '--is-shallow-repository') === 'false';
const lastmod = f => (hasHistory && git('log', '-1', '--format=%cs', '--',
  f === 'guides/index.html' ? 'guides' : f.startsWith('guides/') ? f.replace(/html$/, 'md') : `site/${f}`)) || null;

// Every page with a canonical URL, so a new page can't be forgotten.
const urls = fs.readdirSync(OUT).filter(f => f.endsWith('.html')).concat(guides).map(f => {
  const [, loc] = fs.readFileSync(path.join(OUT, f), 'utf8').match(/<link rel="canonical" href="([^"]+)"/) || [];
  return loc && { loc, date: lastmod(f) };
}).filter(Boolean).sort((a, b) => (a.loc < b.loc ? -1 : 1));
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u.loc}</loc>${u.date ? `<lastmod>${u.date}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);
console.log(`Site assembled in ${path.relative(process.cwd(), OUT) || '.'}`);
