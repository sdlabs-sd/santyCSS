#!/usr/bin/env node
/**
 * Node tooling checks — node test/tooling.js
 *
 * Behaviour tests for the generator, purger, CLI, PostCSS plugin and the
 * migrators (v2.13 fixes from AUDIT-2.12.md). Each test drives the real code
 * on real files in a temp folder. Run `node build.js` first.
 *
 * Optional: the PostCSS checks need `postcss` (skipped when it can't be
 * required), the browser check needs Playwright with Chromium (skipped when
 * unavailable).
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'cli.js');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-tooling-'));

let passed = 0, failed = 0, skipped = 0;
const queue = [];
const test = (name, fn) => queue.push({ name, fn });
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function skip(msg) { const e = new Error(msg); e.skip = true; throw e; }

let dirN = 0;
/** A fresh folder with the given files: { 'a.html': '…' }. */
function project(files = {}) {
  const dir = path.join(TMP, `p${++dirN}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
  return dir;
}
const node = (args, cwd) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });

const { extractClasses, purge, knownClasses } = require(path.join(ROOT, 'lib', 'purge-core.js'));
const { generate, expandContent } = require(path.join(ROOT, 'lib', 'generate.js'));
const NEXT = fs.readFileSync(path.join(ROOT, 'dist', 'santy-next.css'), 'utf8');
const esc = c => c.replace(/[^\w-]/g, ch => '\\' + ch);

// ── P0 #1: single-word classes in class contexts ────────────────────────────
test('extract: cn()/clsx()/className ternaries and template literals keep single words', () => {
  const src = [
    "import { cn } from './cn';",
    'export const A = ({ open, big }) => <b className={cn("button", open && "button-primary")} />;',
    'export const B = ({ x }) => <i className={x ? "card" : `badge ${x ? "alert" : "shell"}`} />;',
    "const c = clsx('dark', { active: on, 'button-lg': big });",
    "el.classList.toggle('open'); el.className = 'navbar';",
    '<div :class="{ selected: on, \'tabs\': t }"></div>',
  ].join('\n');
  const found = extractClasses(src, knownClasses(NEXT));
  for (const c of ['button', 'button-primary', 'card', 'badge', 'alert', 'shell', 'dark', 'active', 'button-lg', 'open', 'navbar', 'selected', 'tabs']) {
    assert(found.has(c), `${c} not found: ${[...found].join(' ')}`);
  }
});

test('extract: outside class contexts, undashed words count only when the bundle has them', () => {
  const found = extractClasses('const kind = "card"; const greeting = "hello";', knownClasses(NEXT));
  assert(found.has('card'), 'a known class in a plain string should be kept');
  assert(!found.has('hello'), 'an unknown word should not be kept');
});

test('generate: cn("button", open && "button-primary") ships .button and .button-primary', () => {
  const dir = project({ 'App.jsx': 'export default () => <b className={cn("button", open && "button-primary")}>x</b>;\n' });
  const { css } = generate({ content: [path.join(dir, 'App.jsx')], minify: false });
  assert(/(^|[\s,}])\.button\s*\{/m.test(css), 'no .button rule');
  assert(css.includes('.button-primary'), 'no .button-primary rule');
});

// ── P0 #2: dark theme survives purging ──────────────────────────────────────
test('generate: <html data-theme="dark"> keeps the dark token block', () => {
  const { css } = generate({ content: ['<html data-theme="dark"><body><div class="card padding-24"></div></body></html>'], minify: false });
  assert(/\[data-theme="dark"\]/.test(css), 'no [data-theme="dark"] rule');
  assert(/--santy-surface:\s*#0f172a/.test(css) || /\.dark\b[^{]*\{[^}]*--santy-/.test(css), 'dark tokens missing');
});

test('purge: each selector in a list is judged on its own; theme roots are kept', () => {
  const css = '.dark, [data-theme="dark"] { --x: 1; }\n.unused-a, .unused-b { color: red; }\n.used, .unused-c { color: blue; }\nhtml.light { --y: 2; }\n.dark .card-z { color: green; }';
  const out = purge({ css, content: ['<b class="used">'], minifyOutput: false }).css;
  assert(out.includes('--x: 1'), 'dark token rule dropped');
  assert(out.includes('--y: 2'), 'html.light dropped');
  assert(out.includes('color: blue'), 'rule with one used selector dropped');
  assert(!out.includes('color: red'), 'rule with no used selector kept');
  assert(!out.includes('color: green'), '.dark .card-z should depend on card-z');
});

test('purge/generate: only @keyframes that kept or generated rules name survive', () => {
  const out = purge({ css: '.a{animation:x 1s}@keyframes x{to{opacity:0}}@keyframes y{to{opacity:1}}.b{--anim:z}@keyframes z{to{opacity:1}}', content: ['<i class="a b">'] }).css;
  assert(out.includes('@keyframes x') && out.includes('@keyframes z') && !out.includes('@keyframes y'), out);
  const plain = generate({ content: ['<div class="padding-24">'] }).css;
  // Keyframes a kept global rule names (::view-transition-*(root)) stay; ones no
  // kept rule names (spin, bounce, zoom-in, skeleton, scroll-*) are dropped.
  const names = [...plain.matchAll(/@keyframes\s+([^\s{]+)/g)].map(m => m[1]);
  const body = plain.replace(/@keyframes[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
  const orphans = names.filter(n => !body.includes(n));
  assert(orphans.length === 0 && !names.some(n => /spin|bounce|zoom-in|skeleton|^scroll-/.test(n)), 'unused keyframes shipped: ' + names.join(' '));
  const anim = generate({ content: ['<div class="animate-spin dark:animate-ping">'] }).css;
  assert(/@keyframes santy-spin/.test(anim) && /@keyframes santy-ping/.test(anim), 'keyframes of used or generated classes dropped');
});

// ── P0 #3: generated variant order ──────────────────────────────────────────
test('generate: generated rules are ordered base < state < max-* < sm < md < lg < xl', () => {
  const { css } = generate({ content: ['<div class="xl:padding-11 lg:padding-99 md:padding-137 sm:padding-3 padding-137 on-hover:padding-7 max-md:padding-5 max-lg:padding-6">'] });
  const at = c => { const i = css.search(new RegExp('\\.' + esc(c).replace(/\\/g, '\\\\') + '[{:]')); assert(i > -1, `${c} missing`); return i; };
  const order = ['padding-137', 'on-hover:padding-7', 'max-lg:padding-6', 'max-md:padding-5', 'sm:padding-3', 'md:padding-137', 'lg:padding-99', 'xl:padding-11'];
  for (let i = 1; i < order.length; i++) assert(at(order[i - 1]) < at(order[i]), `${order[i - 1]} should come before ${order[i]}`);
  // A generated md rule sits before the bundle's lg block, so lg:padding-4 (bundle) still wins.
  const { css: mixed } = generate({ content: ['<div class="md:padding-137 lg:padding-4">'] });
  assert(mixed.indexOf('.md\\:padding-137{') < mixed.indexOf('.lg\\:padding-4{'), 'generated md must come before the bundle lg rule');
});

test('generate: the right breakpoint wins in Chromium', async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (_) { skip('playwright not installed'); }
  let browser;
  try { browser = await chromium.launch(); } catch (e) { skip(`chromium unavailable: ${e.message.split('\n')[0]}`); }
  try {
    const cases = [
      ['md:padding-137 lg:padding-99', 1200, '99px'],
      ['md:padding-137 lg:padding-4', 1200, '4px'],
      ['md:padding-4 lg:padding-99', 1200, '99px'],
      ['padding-137 md:padding-4', 900, '4px'],
      ['max-lg:padding-6 max-md:padding-5', 500, '5px'],
    ];
    for (const [cls, width, want] of cases) {
      const { css } = generate({ content: [`<div class="${cls}">`] });
      const page = await browser.newPage({ viewport: { width, height: 400 } });
      await page.setContent(`<style>${css}</style><div id="x" class="${cls}">x</div>`);
      const got = await page.$eval('#x', e => getComputedStyle(e).paddingTop);
      await page.close();
      assert(got === want, `${cls} at ${width}px: padding ${got}, expected ${want}`);
    }
  } finally { await browser.close(); }
});

// ── CLI ─────────────────────────────────────────────────────────────────────
test('cli: --version and -v print the version', () => {
  const { version } = require(path.join(ROOT, 'package.json'));
  for (const flag of ['--version', '-v']) {
    const r = node([CLI, flag], TMP);
    assert(r.status === 0 && r.stdout.trim() === version, `${flag}: ${r.status} ${r.stdout}${r.stderr}`);
  }
});

test('cli: an unknown flag exits 1 and writes nothing', () => {
  const dir = project({ 'a.html': '<b class="padding-24">' });
  const r = node([CLI, '--bogus'], dir);
  assert(r.status === 1, `exit ${r.status}`);
  assert(!fs.existsSync(path.join(dir, 'santy.min.css')), 'the purger ran');
});

test('cli: legacy purge flags still run the purger, from the installed santy-next.css', () => {
  const dir = project({ 'a.html': '<b class="card padding-24">' });
  const r = node([CLI, '--input=.', '--out=out.css'], dir);
  assert(r.status === 0, r.stderr);
  const out = fs.readFileSync(path.join(dir, 'out.css'), 'utf8');
  assert(out.includes('.padding-24') && out.includes('.card'), 'purged output incomplete');
});

test('cli: purge with no matching content files exits 1', () => {
  const dir = project({});
  const r = node([CLI, 'purge', '--input=nothing-here', '--out=out.css'], dir);
  assert(r.status === 1, `exit ${r.status}`);
  assert(!fs.existsSync(path.join(dir, 'out.css')), 'wrote output anyway');
});

test('cli: generate with a missing path exits 1 and writes nothing', () => {
  const dir = project({ 'index.html': '<b class="padding-137">' });
  const r = node([CLI, 'generate', 'index.html', 'src/typo.html', '--out=out.css'], dir);
  assert(r.status === 1, `exit ${r.status}: ${r.stdout}${r.stderr}`);
  assert(/src\/typo\.html/.test(r.stderr), r.stderr);
  assert(!fs.existsSync(path.join(dir, 'out.css')), 'wrote output anyway');
  const ok = node([CLI, 'generate', 'index.html', '--out=out.css'], dir);
  assert(ok.status === 0 && fs.readFileSync(path.join(dir, 'out.css'), 'utf8').includes('.padding-137{padding:137px}'), ok.stderr);
});

test('generate: "./src/**/*" matches every source file below src', () => {
  const dir = project({ 'src/a.html': '<b class="padding-137">', 'src/deep/b.jsx': '<i className="margin-77" />', 'src/logo.png': 'x' });
  const prev = process.cwd();
  process.chdir(dir);
  try {
    const files = expandContent('./src/**/*').map(f => path.basename(f)).sort();
    assert(files.join() === 'a.html,b.jsx', files.join());
  } finally { process.chdir(prev); }
});

// ── PostCSS ─────────────────────────────────────────────────────────────────
function loadPostcss() {
  try { return require('postcss'); } catch (_) { skip('postcss not installed'); }
}

test('postcss: the framework goes in once, at the @santycss marker', async () => {
  const postcss = loadPostcss();
  const santy = require(path.join(ROOT, 'postcss'));
  const dir = project({ 'src/index.html': '<div class="card padding-137 display-flex"></div>' });
  const plugin = santy({ content: [path.join(dir, 'src/**/*')] });
  const main = await postcss([plugin]).process('.before{a:b}\n@santycss;\n.after{c:d}', { from: path.join(dir, 'main.css') });
  const mod = await postcss([plugin]).process('.module{e:f}\n.x{@apply padding-24;}', { from: path.join(dir, 'Button.module.css') });
  const count = (css, s) => css.split(s).length - 1;
  assert(count(main.css, '.padding-137') === 1, 'main.css should hold the framework once');
  assert(main.css.indexOf('.before') < main.css.indexOf('.padding-137') && main.css.indexOf('.padding-137') < main.css.indexOf('.after'), 'framework not at the marker');
  assert(!main.css.includes('@santycss'), 'marker left in the output');
  assert(!mod.css.includes('.padding-137') && !mod.css.includes('.display-flex'), 'a CSS module got a copy of the framework');
  assert(mod.css.includes('padding: 24px'), '@apply not expanded in the module');
});

test('postcss: no marker → only the first file gets the framework, with a warning', async () => {
  const postcss = loadPostcss();
  const santy = require(path.join(ROOT, 'postcss'));
  const dir = project({ 'index.html': '<b class="padding-137">' });
  const plugin = santy({ content: [path.join(dir, 'index.html')] });
  const a = await postcss([plugin]).process('.a{}', { from: path.join(dir, 'a.css') });
  const b = await postcss([plugin]).process('.b{}', { from: path.join(dir, 'b.css') });
  const a2 = await postcss([plugin]).process('.a{}', { from: path.join(dir, 'a.css') });
  assert(a.css.includes('.padding-137') && a2.css.includes('.padding-137'), 'the entry file lost the framework');
  assert(!b.css.includes('.padding-137'), 'a second file got another copy');
  assert(a.warnings().some(w => /@santycss/.test(w.text)), 'no warning about the missing marker');
});

test('postcss: "./src/**/*" content matches, base defaults to next, empty content warns', async () => {
  const postcss = loadPostcss();
  const santy = require(path.join(ROOT, 'postcss'));
  const dir = project({ 'src/page.html': '<b class="button padding-137">' });
  const prev = process.cwd();
  process.chdir(dir);
  try {
    const r = await postcss([santy({ content: ['./src/**/*'] })]).process('@santycss;', { from: path.join(dir, 'a.css') });
    assert(r.css.includes('.padding-137{') || r.css.includes('.padding-137 {'), 'glob matched nothing');
    assert(r.css.includes('SantyCSS Next'), 'default base should be santy-next.css');
    const none = await postcss([santy({ content: ['./nope/**/*'] })]).process('@santycss;', { from: path.join(dir, 'b.css') });
    assert(none.warnings().some(w => /No content files match/.test(w.text)), 'no warning for content that matches nothing');
  } finally { process.chdir(prev); }
});

// ── @apply ──────────────────────────────────────────────────────────────────
test('@apply: plain and arbitrary classes come from the JIT; variants stay with a warning', () => {
  const { buildIndex, expandApply } = require(path.join(ROOT, 'lib', 'apply.js'));
  const out = expandApply('.x{@apply padding-13 width-[calc(100%-2rem)] md:padding-4;}', buildIndex(NEXT));
  assert(out.css.includes('padding:13px') && out.css.includes('width:calc(100% - 2rem)'), out.css);
  assert(out.css.includes('@apply md:padding-4;'), `variant not left in place: ${out.css}`);
  assert(out.warnings.some(w => /md:padding-4/.test(w) && /cannot be inlined/.test(w)), out.warnings.join('\n'));
});

// ── Migrators ───────────────────────────────────────────────────────────────
const migrate = require(path.join(ROOT, 'migrate.js'));
const legacy = require(path.join(ROOT, 'scripts', 'migrate.js'));

test('migrate tailwind v4: rounded-sm → radius-4 (v3: radius-2); shadow/blur follow the v4 rename', () => {
  migrate.setSource('tailwind');
  migrate.setTailwindVersion(4);
  const v4 = ['rounded-sm', 'rounded-xs', 'shadow-sm', 'shadow-xs', 'blur-sm', 'blur-xs', 'backdrop-blur-sm'].map(c => migrate.convertToken(c));
  assert(v4.join() === 'radius-4,radius-2,shadow,shadow-sm,blur,blur-sm,backdrop-blur', v4.join());
  migrate.setTailwindVersion(3);
  const v3 = ['rounded-sm', 'shadow-sm', 'blur-sm'].map(c => migrate.convertToken(c));
  assert(v3.join() === 'radius-2,shadow-sm,blur-sm', v3.join());
});

test('migrate tailwind: v4 detected from package.json converts rounded-sm to radius-4', () => {
  const dir = project({ 'package.json': JSON.stringify({ devDependencies: { tailwindcss: '^4.0.0' } }), 'a.html': '<i class="rounded-sm p-4"></i>' });
  const r = node([CLI, 'migrate', '--from=tailwind', dir, '--write'], dir);
  assert(r.status === 0, r.stderr);
  assert(fs.readFileSync(path.join(dir, 'a.html'), 'utf8').includes('class="radius-4 padding-16"'), fs.readFileSync(path.join(dir, 'a.html'), 'utf8'));
});

test('migrate tailwind: CSS in a <style> block does not mark a Tailwind file as SantyCSS', () => {
  const page = '<style>.x { margin-top: 8px; padding-left: 4px; background-color: red; max-width: 10px; }</style>\n<div class="flex p-4">x</div>';
  const dir = project({ 'a.html': page, 'b.html': '<div class="display-flex padding-24 margin-top-8 background-white">' });
  const r = node([CLI, 'migrate', '--from=tailwind', dir, '--write'], dir);
  assert(r.status === 0, r.stderr);
  assert(fs.readFileSync(path.join(dir, 'a.html'), 'utf8').includes('class="display-flex padding-16"'), 'Tailwind page was skipped');
  assert(fs.readFileSync(path.join(dir, 'b.html'), 'utf8').includes('background-white'), 'SantyCSS page was converted');
  assert(/Skipped 1 file/.test(r.stdout), r.stdout);
});

test('migrate tailwind: @apply only gets classes @apply can expand', () => {
  migrate.setSource('tailwind');
  migrate.setTailwindVersion(3);
  const { result, applyLeft } = migrate.convertContent('.a { @apply p-4 hover:bg-white space-y-4 !flex; }');
  assert(result.includes('@apply padding-16 hover:bg-white space-y-4 display-flex!;'), result);
  assert(applyLeft.length === 2, applyLeft.join('; '));
});

test('migrate tailwind: ring-inset stays unmapped, ring-offset-2 is reported as approximate', () => {
  migrate.setSource('tailwind');
  const { result, unmapped, approx } = migrate.convertContent('<a class="ring-2 ring-inset focus:ring-offset-2">');
  assert(result.includes('ring-inset') && unmapped.includes('ring-inset'), `ring-inset: ${result} / ${unmapped}`);
  assert(approx.some(a => a.startsWith('focus:ring-offset-2')), approx.join('; '));
});

for (const [label, args, file, before] of [
  ['tailwind', ['--from=tailwind'], 'a.html', '<i class="flex p-4"></i>'],
  ['legacy', [], 'a.html', '<i class="make-flex add-padding-16"></i>'],
]) {
  test(`migrate ${label}: a preview unless --write`, () => {
    const dir = project({ [file]: before });
    const r = node([CLI, 'migrate', ...args, dir], dir);
    assert(r.status === 0, r.stderr);
    assert(fs.readFileSync(path.join(dir, file), 'utf8') === before, 'a run without --write changed the file');
    assert(/--write/.test(r.stdout), 'no hint about --write');
    assert(node([CLI, 'migrate', ...args, dir, '--write'], dir).status === 0, 'write failed');
    assert(fs.readFileSync(path.join(dir, file), 'utf8').includes('display-flex padding-16'), 'not written with --write');
  });

  test(`migrate ${label}: no path → exit 2, nothing written`, () => {
    const dir = project({ [file]: before });
    const r = node([CLI, 'migrate', ...args, '--write'], dir);
    assert(r.status === 2, `exit ${r.status}`);
    assert(fs.readFileSync(path.join(dir, file), 'utf8') === before, 'file changed');
  });

  test(`migrate ${label}: symlinks inside the folder are not followed`, () => {
    const outside = project({ [file]: before });
    const dir = project({ 'own.html': '<i></i>' });
    try {
      fs.symlinkSync(path.join(outside, file), path.join(dir, 'link.html'));
      fs.symlinkSync(outside, path.join(dir, 'linked-dir'));
    } catch (e) { skip(`cannot create symlinks: ${e.code}`); }
    const r = node([CLI, 'migrate', ...args, dir, '--write'], dir);
    assert(r.status === 0, r.stderr);
    assert(fs.readFileSync(path.join(outside, file), 'utf8') === before, 'wrote through a symlink to a file outside the folder');
  });
}

test('migrators: a 300 KB class attribute converts in well under a second', () => {
  const toks = ['flex', 'p-4', 'mt-2', '{{', 'hover:bg-gray-100', 'md:p-8', 'rounded-lg', '<?php', 'className={'];
  let attr = '';
  for (let i = 0; attr.length < 300000; i++) attr += toks[i % toks.length] + ' ';
  migrate.setSource('tailwind');
  for (const src of [`<div class="${attr}"></div>`, `<div className={\`${attr}\`}></div>`]) {
    let t = Date.now();
    migrate.convertContent(src, { loose: true });
    const tw = Date.now() - t;
    t = Date.now();
    legacy.migrateSource(src.replace(/p-4/g, 'add-padding-4'));
    const lg = Date.now() - t;
    t = Date.now();
    extractClasses(src, knownClasses(NEXT));
    const ex = Date.now() - t;
    assert(tw < 1000 && lg < 1000 && ex < 1000, `tailwind ${tw} ms, legacy ${lg} ms, extract ${ex} ms`);
  }
});

// ── Site build guard ────────────────────────────────────────────────────────
test('build-site: refuses the repo root, site/ and their parents', () => {
  const { unsafeOutDir } = require(path.join(ROOT, 'scripts', 'build-site.js'));
  for (const p of [ROOT, path.join(ROOT, 'site'), path.join(ROOT, 'site', 'x'), path.dirname(ROOT), path.parse(ROOT).root]) {
    assert(unsafeOutDir(p), `${p} should be refused`);
  }
  assert(unsafeOutDir(path.join(ROOT, '_site')) === null, '_site should be allowed');
  assert(unsafeOutDir(path.join(TMP, 'site-out')) === null, 'a temp folder should be allowed');
});

// ── Run ─────────────────────────────────────────────────────────────────────
(async () => {
  for (const { name, fn } of queue) {
    try {
      await fn();
      passed++;
      console.log(`  ✓ ${name}`);
    } catch (e) {
      if (e.skip) { skipped++; console.log(`  - ${name} (skipped: ${e.message})`); continue; }
      failed++;
      console.log(`  ✗ ${name}\n      ${String(e.message).split('\n').join('\n      ')}`);
    }
  }
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`\n${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}`);
  process.exit(failed ? 1 : 0);
})();
