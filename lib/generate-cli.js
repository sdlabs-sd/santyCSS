'use strict';
/**
 * npx santycss generate <content...> --out=<file> [flags]
 *
 *   npx santycss generate index.html "src/**\/*.{jsx,tsx}" --out=public/santy.css
 *   npx santycss generate src --out=dist/app.css --base=start --watch
 *
 * Flags:
 *   --out=<file>        where to write the CSS (required)
 *   --base=<name|file>  next (default) | start | core | full | path to a CSS file
 *   --safelist=a,b      classes to always include (for names built at runtime)
 *   --input=<a,b>       content, as an alternative to positional arguments
 *   --watch             regenerate when content files change
 *   --no-minify         readable output
 *   --no-arbitrary      only take classes from the bundle; don't generate new ones
 *   --layer[=name]      wrap the output in a cascade layer (default name: santy),
 *                       e.g. to run alongside Tailwind during a gradual switch
 *
 * Every content argument is a file, folder or glob, and each must match at
 * least one file, or generate exits 1 without writing (v2.13). Raw markup is
 * only accepted through the Node API.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { generate, expandContent } = require('./generate');

function parse(argv) {
  const val = k => { const a = argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
  const list = v => (v || '').split(',').map(s => s.trim()).filter(Boolean);
  const content = argv.filter(a => !a.startsWith('--')).concat(list(val('input')));
  return {
    content,
    out: val('out'),
    base: val('base') || 'next',
    safelist: list(val('safelist')),
    watch: argv.includes('--watch'),
    minify: !argv.includes('--no-minify'),
    arbitrary: !argv.includes('--no-arbitrary'),
    layer: val('layer') || argv.includes('--layer') || false,
  };
}

const kb = n => (n / 1024).toFixed(1) + ' KB';
const sample = (list, n = 6) => list.slice(0, n).join(', ') + (list.length > n ? `, … (+${list.length - n})` : '');

function runOnce(o) {
  const t = Date.now();
  const { css, stats } = generate(o);
  // A mistyped path used to be scanned as markup: exit 0, CSS with no
  // utilities, and a CI build that shipped it. Fail before writing anything.
  if (stats.unmatched.length) {
    throw new Error(`No files match ${stats.unmatched.map(p => `"${p}"`).join(', ')}. ` +
      'Check the path (quote globs so your shell does not expand them), e.g. "src/**/*.{html,jsx}".');
  }
  fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
  fs.writeFileSync(o.out, css);
  const gz = zlib.gzipSync(css).length;
  console.log(`✅  ${o.out}  ${kb(stats.outputSize)} (${kb(gz)} gzipped) in ${Date.now() - t} ms`);
  console.log(`    ${stats.files} files · ${stats.fromBundle} classes from ${o.base === 'next' || /^(start|core|full)$/.test(o.base) ? `santy-${o.base}.css`.replace('santy-full', 'santy') : path.basename(o.base)}` +
    (stats.generated.length ? ` · ${stats.generated.length} generated (${sample(stats.generated)})` : ''));
  if (stats.unknown.length) {
    console.log(`⚠️   Not SantyCSS classes, maybe typos (${stats.unknown.length}): ${sample(stats.unknown, 10)}`);
  }
  return stats;
}

function main(argv) {
  const o = parse(argv);
  if (!o.content.length || !o.out) {
    console.error('Usage: npx santycss generate <files|folders|globs…> --out=<file> [--base=next|start|core|full] [--watch]\n' +
      '  e.g. npx santycss generate index.html "src/**/*.{jsx,tsx}" --out=public/santy.css');
    return 2;
  }
  try {
    runOnce(o);
  } catch (e) {
    console.error(`❌  ${e.message}`);
    return 1;
  }
  if (!o.watch) return 0;

  // Poll modification times: works on every platform and Node version, and
  // picks up new files because the content is re-expanded each time.
  const outAbs = path.resolve(o.out);
  const snapshot = () => {
    const files = o.content.flatMap(c => expandContent(c)).filter(f => path.resolve(f) !== outAbs);
    return files.map(f => { try { return f + ':' + fs.statSync(f).mtimeMs; } catch (_) { return f; } }).sort().join('|');
  };
  let last = snapshot();
  console.log('👀  Watching for changes (Ctrl+C to stop)…');
  setInterval(() => {
    const now = snapshot();
    if (now === last) return;
    last = now;
    try { runOnce(o); } catch (e) { console.error(`❌  ${e.message}`); }
  }, 400);
  return 0;
}

module.exports = { main, parse };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
