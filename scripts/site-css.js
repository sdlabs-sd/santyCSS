'use strict';
/**
 * Gives the documentation pages their own small stylesheet, made by the same
 * generator as `npx santycss generate`, instead of all of santy.css.
 *
 * The sources keep the CDN link, so a page still works when opened from site/.
 * build-site.js calls this on the copy it serves. Demo sites and templates are
 * left alone: visitors copy them, and they show the CDN set-up.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { generate, resolveBase } = require('../lib/generate');

const LINK = /<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net\/npm\/santycss@[\d.]+\/dist\/santy\.css" ?\/?>/;
/** Scripts that add classes to more than one page. */
const SHARED = ['site-nav.js', 'class-lookup.js'];

function cssFor(files) {
  const opts = { content: files, base: 'full' };
  const text = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const css = generate(opts).css;
  // Pages also name the framework's keyframes in their own styles, which the
  // generator can't see. Those pages keep every keyframe.
  const names = new Set([...fs.readFileSync(resolveBase('full'), 'utf8').matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]));
  const missing = [...names].some(n => text.includes(n) && !css.includes(`@keyframes ${n}`) && new RegExp(`animation(-name)?:[^;"}]*\\b${n}\\b`).test(text));
  return missing ? generate({ ...opts, keyframes: 'all' }).css : css;
}

/** Writes css/<page>.css for each page and one css/guides.css. Returns what it wrote. */
function build(out, guides) {
  const shared = SHARED.map(f => path.join(out, f));
  const pages = fs.readdirSync(out).filter(f => f.endsWith('.html') && /rel="canonical"/.test(fs.readFileSync(path.join(out, f), 'utf8')));
  const groups = pages.map(p => [p.replace('.html', ''), [p]]).concat([['guides', guides]]);
  fs.mkdirSync(path.join(out, 'css'), { recursive: true });
  const written = {};
  for (const [name, group] of groups) {
    const files = group.map(p => path.join(out, p)).filter(f => LINK.test(fs.readFileSync(f, 'utf8')));
    if (!files.length) continue;
    const css = cssFor([...files, ...shared]);
    fs.writeFileSync(path.join(out, 'css', `${name}.css`), css);
    const hash = crypto.createHash('sha256').update(css).digest('hex').slice(0, 8);
    for (const f of files) {
      const href = path.posix.join(path.relative(path.dirname(f), out).replace(/\\/g, '/') || '.', `css/${name}.css?v=${hash}`);
      // Only the first link: later ones are inside code samples and scripts.
      fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(LINK, () => `<link rel="stylesheet" href="${href}">`));
    }
    written[name] = css.length;
  }
  return written;
}
module.exports = { build };
