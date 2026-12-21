#!/usr/bin/env node
/**
 * End-to-end check of the published package — node test/e2e-package.js
 *
 * Packs santycss exactly as npm would, installs the tarball into a fresh
 * project with Vite and PostCSS, and builds a page the way the README says.
 * The v2.10.0 Vite plugin looked for a file the package doesn't ship and the
 * PostCSS plugin crashed; the unit tests ran against the repo checkout, so
 * neither showed up until someone installed from npm. Needs network access.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const fail = msg => { console.error(`✗ ${msg}`); process.exit(1); };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-e2e-'));
try {
  const tarball = path.join(tmp, run('npm', ['pack', '--silent', '--pack-destination', tmp], ROOT).trim().split('\n').pop());
  const app = path.join(tmp, 'app');
  fs.mkdirSync(path.join(app, 'src'), { recursive: true });
  fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'e2e', private: true, type: 'module' }));
  run('npm', ['install', '--silent', '--no-audit', '--no-fund', 'vite@6', 'postcss@8', tarball], app);

  fs.writeFileSync(path.join(app, 'index.html'),
    '<!doctype html><html><head></head><body>' +
    '<div class="display-flex padding-24 md:display-grid dark:background-gray-900 padding-137 md:width-1-of-7">' +
    '<button class="button button-primary">Hi</button></div>' +
    '<script type="module" src="/src/main.js"></script></body></html>');
  fs.writeFileSync(path.join(app, 'src', 'main.js'), "import 'santycss/css/next';\n");
  fs.writeFileSync(path.join(app, 'vite.config.js'),
    "import santycss from 'santycss/vite';\n" +
    "export default { plugins: [santycss({ content: ['./index.html', './src/**/*.js'] })] };\n");

  // ── Vite ──
  const log = run('npx', ['vite', 'build'], app);
  if (/Cannot find|No content files/.test(log)) fail(`vite plugin warning:\n${log}`);
  const assets = path.join(app, 'dist', 'assets');
  const cssFile = fs.readdirSync(assets).find(f => f.endsWith('.css'));
  if (!cssFile) fail('vite build produced no CSS');
  const css = fs.readFileSync(path.join(assets, cssFile), 'utf8');
  for (const cls of ['.display-flex', '.padding-24', '.md\\:display-grid', '.dark\\:background-gray-900', '.button-primary', '.padding-137{padding:137px}', '.md\\:width-1-of-7']) {
    if (!css.includes(cls)) fail(`vite output is missing ${cls}`);
  }
  if (css.length > 30000) fail(`vite output was not purged: ${css.length} bytes`);
  console.log(`✓ vite: santycss/css/next generated ${(css.length / 1024).toFixed(1)} KB, arbitrary values included`);

  // ── PostCSS ──
  fs.writeFileSync(path.join(app, 'postcss-check.cjs'),
    "const postcss = require('postcss');\n" +
    "const santy = require('santycss/postcss');\n" +
    "postcss([santy({ content: ['./index.html'] })]).process('.mine{color:red}', { from: undefined })\n" +
    "  .then(r => { process.stdout.write(JSON.stringify({ len: r.css.length, mine: r.css.endsWith('.mine{color:red}'), flex: r.css.includes('.display-flex'), arb: r.css.includes('padding:137px') })); })\n" +
    "  .catch(e => { console.error(e.stack); process.exit(1); });\n");
  const pc = JSON.parse(run('node', ['postcss-check.cjs'], app));
  if (!pc.flex) fail('postcss output is missing .display-flex');
  if (!pc.arb) fail('postcss output is missing the generated padding-137');
  if (!pc.mine) fail('postcss dropped or reordered the author\'s own rules');
  console.log(`✓ postcss: purged to ${(pc.len / 1024).toFixed(1)} KB, author rules kept last`);

  // layer: SantyCSS goes in @layer santy; the author's own layer order and
  // rules stay outside it (order statement first, rules last).
  fs.writeFileSync(path.join(app, 'postcss-layer.cjs'),
    "const postcss = require('postcss');\n" +
    "const santy = require('santycss/postcss');\n" +
    "postcss([santy({ content: ['./index.html'], base: 'next', layer: true })]).process('@layer theme, base, santy, components, utilities;\\n.mine{color:red}', { from: undefined })\n" +
    "  .then(r => { process.stdout.write(JSON.stringify({ first: r.css.split('\\n')[0], wrapped: /@layer santy\\s*\\{[\\s\\S]*\\.display-flex/.test(r.css), mine: /\\}\\s*\\.mine\\s*\\{color:red\\}$/.test(r.css) })); })\n" +
    "  .catch(e => { console.error(e.stack); process.exit(1); });\n");
  const pl = JSON.parse(run('node', ['postcss-layer.cjs'], app));
  if (!pl.first.startsWith('@layer theme, base, santy, components, utilities;')) fail(`postcss layer: order statement not first: ${pl.first}`);
  if (!pl.wrapped) fail('postcss layer: SantyCSS is not inside @layer santy');
  if (!pl.mine) fail('postcss layer: the author\'s rules should stay last, outside the layer');
  console.log('✓ postcss: layer: true wraps SantyCSS only, author layer order kept on top');

  // @santycss marker: the framework goes into the stylesheet that asks for
  // it, once; a CSS module processed by the same plugin only gets @apply.
  fs.writeFileSync(path.join(app, 'postcss-marker.cjs'),
    "const postcss = require('postcss');\n" +
    "const santy = require('santycss/postcss');\n" +
    "const plugin = santy({ content: ['./src/**/*', './index.html'] });\n" +
    "(async () => {\n" +
    "  const main = await postcss([plugin]).process('.a{}\\n@santycss;\\n.b{}', { from: 'src/main.css' });\n" +
    "  const mod = await postcss([plugin]).process('.m{@apply padding-24;}', { from: 'src/m.module.css' });\n" +
    "  process.stdout.write(JSON.stringify({ once: main.css.split('.padding-137{').length === 2, placed: main.css.indexOf('.a{') < main.css.indexOf('.padding-137{') && main.css.indexOf('.padding-137{') < main.css.indexOf('.b{'), modClean: !mod.css.includes('.display-flex') && mod.css.includes('padding: 24px') }));\n" +
    "})().catch(e => { console.error(e.stack); process.exit(1); });\n");
  const pm = JSON.parse(run('node', ['postcss-marker.cjs'], app));
  if (!pm.once || !pm.placed) fail(`postcss marker: framework not injected once at @santycss (${JSON.stringify(pm)})`);
  if (!pm.modClean) fail('postcss marker: a CSS module got the framework or lost its @apply');
  console.log('✓ postcss: @santycss marker injects once; CSS modules only get @apply');

  // ── CLI from the installed package ──
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  if (run('npx', ['santycss', '--version'], app).trim() !== version) fail('santycss --version');
  run('npx', ['santycss', 'purge', '--input=index.html', '--out=purged.css'], app);
  if (!fs.readFileSync(path.join(app, 'purged.css'), 'utf8').includes('.button-primary')) fail('santycss purge should default to the installed santy-next.css');
  let typo = false;
  try { run('npx', ['santycss', 'generate', 'indx.html', '--out=gen/typo.css'], app); } catch (e) { typo = e.status === 1; }
  if (!typo || fs.existsSync(path.join(app, 'gen', 'typo.css'))) fail('santycss generate with a missing path should exit 1 and write nothing');
  console.log('✓ cli: --version, purge from the package, generate fails on a missing path');
  run('npx', ['santycss', 'init', path.join(app, 'starter')], app);
  if (!fs.readFileSync(path.join(app, 'starter', 'index.html'), 'utf8').includes('santy-next.css')) fail('init starter should load santy-next.css');
  console.log('✓ cli: init works from the installed package');
  run('npx', ['santycss', 'generate', 'index.html', '--out=gen/santy.css'], app);
  const gen = fs.readFileSync(path.join(app, 'gen', 'santy.css'), 'utf8');
  if (!gen.includes('.padding-137{padding:137px}') || !gen.includes('.button-primary')) fail('santycss generate output is incomplete');
  console.log(`✓ cli: generate wrote ${(gen.length / 1024).toFixed(1)} KB`);
} catch (e) {
  fail(`${e.message}\n${e.stdout || ''}${e.stderr || ''}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log('✅ Package end-to-end checks passed');
