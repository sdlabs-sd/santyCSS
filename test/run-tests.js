#!/usr/bin/env node
/**
 * SantyCSS test suite  —  node test/run-tests.js
 * Sanity + regression checks on the generated dist/ output.
 * Run `node build.js` first (or `npm test`, which does both).
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

let passed = 0;
let failed = 0;
const fails = [];
const pending = [];

function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (e) {
    failed++;
    fails.push(`✗ ${name}\n    ${e.message}`);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }

const read = f => fs.readFileSync(path.join(DIST, f), 'utf8');

// ── 1. Files exist and are non-trivial ──────────────────────────────────────
const REQUIRED = {
  'santy.css': 500000, 'santy.min.css': 400000, 'santy-core.css': 100000,
  'santy-variants.css': 100000, 'santy-start.css': 200000, 'santy-components.css': 100000,
  'santy-animations.css': 20000, 'santy-email.css': 5000, 'santy-scroll.js': 500,
  'santy-themes.css': 1000, 'santy-classmap.json': 100000,
  'santy-reset.css': 500, 'santy-layout.css': 10000, 'santy-flex.css': 1000,
  'santy-grid.css': 1000, 'santy-spacing.css': 10000, 'santy-sizing.css': 3000,
  'santy-typography.css': 3000, 'santy-colors.css': 30000, 'santy-borders.css': 5000,
  'santy-effects.css': 5000, 'santy-ui.css': 20000, 'santy-next.css': 200000,
  'santy-renames.json': 20000,
};
for (const [file, minSize] of Object.entries(REQUIRED)) {
  test(`dist/${file} exists and ≥ ${minSize}B`, () => {
    const p = path.join(DIST, file);
    assert(fs.existsSync(p), `${file} missing`);
    const size = fs.statSync(p).size;
    assert(size >= minSize, `${file} is ${size}B, expected ≥ ${minSize}B`);
  });
}

// ── 2. Core utilities present ────────────────────────────────────────────────
const css = read('santy.css');
[
  '.make-flex', '.make-grid', '.add-padding-24', '.add-margin-16',
  '.set-text-16', '.set-width-320', '.round-corners-12', '.add-shadow-md',
  '.background-blue-500', '.color-gray-900', '.border-color-red-500',
  '.grid-cols-12', '.gap-16', '.align-center', '.justify-between',
  '.position-sticky', '.pin-top-0', '.opacity-50', '.transition-all',
].forEach(sel => test(`utility ${sel}`, () => assert(css.includes(sel + ' '), `${sel} not found`)));

// ── 3. Variants ──────────────────────────────────────────────────────────────
[
  'on-hover\\:', 'on-focus\\:', 'dark\\:', 'md\\:', 'lg\\:',
  'on-mobile\\:', 'group-hover\\:', 'peer-checked\\:',
  'has-checked\\:', 'has-focus\\:', 'has-invalid\\:', 'group-has-checked\\:',
  'motion-safe\\:', 'motion-reduce\\:', 'print\\:',
].forEach(v => test(`variant ${v.replace('\\\\', '')}`, () => assert(css.includes('.' + v), `${v} not found`)));

// ── 4. :has() selectors actually valid ───────────────────────────────────────
test(':has() rules use real :has() selectors', () => {
  assert(/\.has-checked\\:[a-z0-9-]+:has\(:checked\)/.test(css), 'has-checked rule malformed');
  assert(/\.group:has\(:focus\)/.test(css), 'group-has rule malformed');
});

// ── 5. New v2.7.0 components ─────────────────────────────────────────────────
const comp = read('santy-components.css');
[
  '.toast', '.toast-container', '.toast-success',
  '.switch', '.switch-slider', '.checkbox', '.radio', '.range',
  '.carousel', '.carousel-item', '.carousel-dot',
  '.dialog', '.dialog::backdrop', '.popover', '.file-drop',
].forEach(sel => test(`component ${sel}`, () => assert(comp.includes(sel), `${sel} not found in components`)));

// ── 6. Semantic theming ──────────────────────────────────────────────────────
test('semantic tokens in :root', () => {
  ['--santy-surface:', '--santy-text:', '--santy-text-muted:', '--santy-border-color:']
    .forEach(t => assert(css.includes(t), `${t} missing from santy.css`));
});
test('semantic utilities', () => {
  ['.background-surface', '.color-text', '.color-text-muted', '.border-color-default']
    .forEach(c => assert(css.includes(c + ' '), `${c} missing`));
});
const themes = read('santy-themes.css');
['ocean', 'sunset', 'forest', 'midnight', 'mono'].forEach(t =>
  test(`theme "${t}"`, () => assert(themes.includes(`[data-theme="${t}"]`), `${t} theme missing`)));

// ── 7. Classmap ──────────────────────────────────────────────────────────────
test('classmap is valid JSON with >15k classes', () => {
  const map = JSON.parse(read('santy-classmap.json'));
  assert(Array.isArray(map.classes), 'classes not an array');
  assert(map.count === map.classes.length, `count ${map.count} !== length ${map.classes.length}`);
  assert(map.count > 15000, `only ${map.count} classes`);
  ['make-flex', 'add-padding-24', 'on-hover:scale-105', 'has-checked:background-blue-500', 'toast', 'switch']
    .forEach(c => assert(map.classes.includes(c), `classmap missing "${c}"`));
});

// ── 8. Minified output is structurally sound ─────────────────────────────────
test('santy.min.css braces balanced, only the license banner kept', () => {
  const min = read('santy.min.css');
  const open = (min.match(/\{/g) || []).length;
  const close = (min.match(/\}/g) || []).length;
  assert(open === close, `braces unbalanced: ${open} open vs ${close} close`);
  assert(!min.replace(/\/\*![\s\S]*?\*\//g, '').includes('/*'), 'comments not stripped');
});
test('santy.css braces balanced', () => {
  const open = (css.match(/\{/g) || []).length;
  const close = (css.match(/\}/g) || []).length;
  assert(open === close, `braces unbalanced: ${open} vs ${close}`);
});

// ── 9. package.json exports resolve to real files ────────────────────────────
test('package.json exports resolve', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  for (const [key, val] of Object.entries(pkg.exports)) {
    const rels = typeof val === 'string' ? [val] : Object.values(val);
    for (const rel of rels) {
      // Subpath patterns: "./dist/*" → check the directory exists.
      if (rel.includes('*')) {
        assert(fs.existsSync(path.join(ROOT, path.dirname(rel))), `export "${key}" → ${rel} missing`);
        continue;
      }
      assert(fs.existsSync(path.join(ROOT, rel)), `export "${key}" → ${rel} missing`);
    }
  }
  for (const [name, rel] of Object.entries(pkg.bin || {})) {
    assert(fs.existsSync(path.join(ROOT, rel)), `bin "${name}" → ${rel} missing`);
  }
});

test('package.json allows documented deep imports', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  // The docs teach @import 'santycss/dist/santy.css'; tooling reads santycss/package.json.
  assert(pkg.exports['./dist/*'] === './dist/*', 'exports["./dist/*"] missing');
  assert(pkg.exports['./package.json'] === './package.json', 'exports["./package.json"] missing');
  assert(pkg.sideEffects && pkg.sideEffects.includes('*.css'), 'CSS must be marked as side effects');
  assert(pkg.engines && pkg.engines.node, 'engines.node missing');
});

// ── 10. CLI init scaffolds ───────────────────────────────────────────────────
test('cli.js init scaffolds a starter', () => {
  const os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-test-'));
  const { execFileSync } = require('child_process');
  execFileSync('node', [path.join(ROOT, 'cli.js'), 'init', tmp]);
  const out = path.join(tmp, 'index.html');
  assert(fs.existsSync(out), 'index.html not created');
  const html = fs.readFileSync(out, 'utf8');
  assert(html.includes('cdn.jsdelivr.net/npm/santycss'), 'CDN link missing');
  fs.rmSync(tmp, { recursive: true, force: true });
});

// ── 11. v2.8.0 variants: ARIA, RTL/LTR, max-width breakpoints ──────────────
[
  'aria-expanded\\:', 'aria-selected\\:', 'aria-checked\\:', 'aria-pressed\\:',
  'aria-disabled\\:', 'aria-current\\:', 'aria-invalid\\:', 'group-aria-expanded\\:',
  'rtl\\:', 'ltr\\:', 'max-sm\\:', 'max-md\\:', 'max-lg\\:', 'max-xl\\:',
].forEach(v => test(`v2.8 variant ${v.replace('\\', '')}`, () => assert(css.includes('.' + v), `${v} not found`)));

test('ARIA variant rules use attribute selectors', () => {
  assert(/\.aria-expanded\\:rotate-180\[aria-expanded="true"\]/.test(css), 'aria-expanded rule malformed');
});
test('rtl: rules keyed off [dir="rtl"]', () => {
  assert(/\[dir="rtl"\] \.rtl\\:[a-z]/.test(css), 'rtl rule malformed');
});
test('max-md: wrapped in max-width media query', () => {
  const i = css.indexOf('.max-md\\:');
  assert(i > -1 && css.lastIndexOf('@media (max-width: 767.98px)', i) > -1, 'max-md media query malformed');
});

// ── 12. santy.config.json customization (colors, breakpoints, prefix) ───────
test('config: custom colors, spacing, breakpoints, prefix, output', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-cfg-'));
  fs.writeFileSync(path.join(tmp, 'santy.config.json'), JSON.stringify({
    colors: { brand: { 500: '#0a5cff' }, solidcolor: '#123456' },
    spacing: [13],
    breakpoints: { 'tablet-up': '(min-width: 900px)' },
    prefix: 'sty-',
    output: './out',
  }));
  execFileSync('node', [path.join(ROOT, 'build.js')], { cwd: tmp, stdio: 'ignore' });
  const out = fs.readFileSync(path.join(tmp, 'out', 'santy.css'), 'utf8');
  assert(out.includes('.sty-make-flex'), 'prefix not applied');
  assert(out.includes('.sty-background-brand-500'), 'custom color shade missing');
  assert(out.includes('.sty-background-solidcolor-500'), 'single-hex color missing');
  assert(out.includes('.sty-add-padding-13'), 'custom spacing missing');
  assert(out.includes('.sty-tablet-up\\:'), 'custom breakpoint missing');
  assert(!fs.existsSync(path.join(tmp, 'dist')), 'custom output should not write ./dist');
  fs.rmSync(tmp, { recursive: true, force: true });
});

// ── Behavior layer (santy.js — v2.9.0) ──────────────────────────────────────
test('santy.js is emitted to dist and mirrors the source file', () => {
  const distJs = read('santy.js');
  const srcJs = fs.readFileSync(path.join(ROOT, 'santy.js'), 'utf8');
  assert(distJs.length > 20000, `dist/santy.js too small (${distJs.length})`);
  assert(distJs === srcJs, 'dist/santy.js does not match source santy.js');
});

test('santy.js loads without a DOM (SSR-safe)', () => {
  // Next.js / Nuxt import this during server render — it must not touch document.
  const modPath = path.join(ROOT, 'santy.js');
  delete require.cache[modPath];
  assert(typeof document === 'undefined', 'test env unexpectedly has a document');
  const Santy = require(modPath);
  assert(Santy && typeof Santy === 'object', 'module did not export an object');
});

test('santy.js exposes the documented public API', () => {
  const modPath = path.join(ROOT, 'santy.js');
  delete require.cache[modPath];
  const Santy = require(modPath);
  const expected = [
    'version', 'init', 'modal', 'drawer', 'offcanvas', 'sheet', 'bottomSheet',
    'dropdown', 'collapse', 'tabs', 'tooltip', 'popover', 'carousel',
    'toast', 'theme', 'scrollspy', 'utils',
  ];
  for (const key of expected) {
    assert(key in Santy, `Santy.${key} missing from public API`);
  }
  for (const m of ['modal', 'drawer', 'sheet']) {
    for (const fn of ['open', 'close', 'toggle', 'isOpen']) {
      assert(typeof Santy[m][fn] === 'function', `Santy.${m}.${fn} is not a function`);
    }
  }
  for (const v of ['success', 'error', 'warning', 'info']) {
    assert(typeof Santy.toast[v] === 'function', `Santy.toast.${v} missing`);
  }
  for (const fn of ['get', 'set', 'toggle', 'system', 'init']) {
    assert(typeof Santy.theme[fn] === 'function', `Santy.theme.${fn} missing`);
  }
  assert(typeof Santy.utils.position === 'function', 'utils.position missing');
  assert(typeof Santy.utils.focusTrap.activate === 'function', 'utils.focusTrap missing');
});

test('santy.js version matches package.json', () => {
  const modPath = path.join(ROOT, 'santy.js');
  delete require.cache[modPath];
  const Santy = require(modPath);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert(Santy.version === pkg.version,
    `santy.js version ${Santy.version} !== package.json ${pkg.version}`);
});

test('behavior-layer CSS ships in every bundle that carries components', () => {
  // The JS toggles these classes; if the CSS is missing the components stay invisible.
  const required = [
    '.modal-overlay.open', '.drawer-overlay.open', '.santy-tip', '.santy-ripple',
    '.toast-action', '.toast-container-bottom-right',
  ];
  for (const file of ['santy.css', 'santy-components.css', 'santy-start.css']) {
    const css = read(file);
    for (const sel of required) {
      assert(css.includes(sel), `${sel} missing from ${file}`);
    }
  }
});

test('ripple animation is disabled under prefers-reduced-motion', () => {
  const css = read('santy-components.css');
  const idx = css.indexOf('@media (prefers-reduced-motion: reduce)', css.indexOf('.santy-ripple'));
  assert(idx > -1, 'no reduced-motion guard after .santy-ripple');
  assert(css.slice(idx, idx + 200).includes('.santy-ripple'),
    'reduced-motion block does not neutralise .santy-ripple');
});

test('package.json exposes the behavior layer', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert(pkg.exports['./js'] === './dist/santy.js', 'exports["./js"] missing');
  assert(pkg.files.includes('dist/'), 'dist/ (with santy.js) not in files[]');
  assert(pkg.sideEffects.includes('./dist/santy.js'), 'santy.js must be marked as a side effect');
});

// ── Extended components (v2.9.0) ────────────────────────────────────────────
const EXTENDED = [
  '.data-table', '.data-table-wrap', '.data-table-pin-first', '.data-table-detail',
  '.combobox', '.combobox-list', '.combobox-option', '.combobox-chip',
  '.field', '.field-outlined', '.field-filled', '.field-standard', '.field-label',
  '.stepper', '.stepper-dot', '.stepper-vertical',
  '.tree', '.tree-node', '.tree-caret',
  '.context-menu', '.context-menu-item', '.menu-sub-list',
  '.segmented', '.segmented-label', '.toggle-group',
  '.pin-input', '.pin-digit',
  '.number-input', '.number-input-btn',
  '.color-picker', '.color-swatch', '.color-input',
  '.time-picker', '.time-option',
  '.calendar', '.calendar-grid', '.calendar-event',
  '.uploader', '.upload-item', '.upload-progress-bar',
  '.skeleton-text', '.skeleton-circle', '.skeleton-rect', '.skeleton-wave',
  '.snackbar', '.snackbar-action',
  '.banner', '.banner-actions',
  '.speed-dial', '.speed-dial-action',
  '.bottom-nav', '.bottom-nav-item', '.nav-rail', '.nav-rail-wide',
  '.virtual-scroll', '.infinite-sentinel',
  '.loading-overlay', '.backdrop',
  '.prose', '.prose-lg', '.prose-full',
];
EXTENDED.forEach(sel => test(`extended component ${sel}`, () => {
  assert(read('santy-components.css').includes(sel + ' ') ||
         read('santy-components.css').includes(sel + ','), `${sel} not found in components`);
}));

test('extended components ship in every bundle that carries components', () => {
  for (const file of ['santy.css', 'santy-components.css', 'santy-start.css']) {
    const c = read(file);
    for (const sel of ['.data-table', '.combobox', '.prose', '.stepper', '.field-outlined']) {
      assert(c.includes(sel), `${sel} missing from ${file}`);
    }
  }
});

test('floating label works without JS (rides on :placeholder-shown)', () => {
  const c = read('santy-components.css');
  assert(c.includes(':not(:placeholder-shown) ~ .field-label'),
    'floating label does not use :placeholder-shown');
});

test('validation styling uses :user-invalid, not :invalid', () => {
  const c = read('santy-components.css');
  assert(c.includes('.field-input:user-invalid'), ':user-invalid not used');
  // :invalid would flag empty required fields before the user typed anything.
  assert(!/\.field-input:invalid[^-]/.test(c), 'bare :invalid would fire too early');
});

test('extended components respect prefers-reduced-motion', () => {
  const c = read('santy-components.css');
  const i = c.indexOf('.skeleton-wave::after { animation: none');
  assert(i > -1, 'skeleton wave not disabled under reduced motion');
});

test('santy.js exposes table and combobox modules', () => {
  const modPath = path.join(ROOT, 'santy.js');
  delete require.cache[modPath];
  const Santy = require(modPath);
  assert(typeof Santy.table.sort === 'function', 'Santy.table.sort missing');
  assert(typeof Santy.table.selectAll === 'function', 'Santy.table.selectAll missing');
  for (const fn of ['open', 'close', 'filter', 'value']) {
    assert(typeof Santy.combobox[fn] === 'function', `Santy.combobox.${fn} missing`);
  }
});

// ── Framework adapters (v2.9.0) ─────────────────────────────────────────────
test('cn() resolves conflicting utilities so the last argument wins', () => {
  const cn = require(path.join(ROOT, 'packages', 'merge', 'santy-merge.js'));
  const cases = [
    [['add-padding-24', 'add-padding-8'], 'add-padding-8'],
    [['background-blue-500', 'background-red-500'], 'background-red-500'],
    [['make-flex', 'make-grid'], 'make-grid'],
    [['text-bold', 'text-light'], 'text-light'],
    [['round-corners-8', 'make-pill'], 'make-pill'],
    [['set-width-320', 'set-width-full'], 'set-width-full'],
    [['add-shadow-sm', 'add-shadow-lg'], 'add-shadow-lg'],
  ];
  for (const [input, expected] of cases) {
    const got = cn(...input);
    assert(got === expected, `cn(${input.join(', ')}) → "${got}", expected "${expected}"`);
  }
});

test('cn() keeps classes that target different properties', () => {
  const cn = require(path.join(ROOT, 'packages', 'merge', 'santy-merge.js'));
  // padding-x and padding are different axes; both must survive.
  assert(cn('add-padding-24', 'add-padding-x-8') === 'add-padding-24 add-padding-x-8',
    'axis-specific padding wrongly dropped');
  assert(cn('color-gray-900', 'background-white') === 'color-gray-900 background-white',
    'text and background colour wrongly collided');
  // Transforms compose rather than conflict.
  assert(cn('scale-105', 'rotate-45') === 'scale-105 rotate-45', 'transforms wrongly collided');
});

test('cn() scopes conflicts to matching variants', () => {
  const cn = require(path.join(ROOT, 'packages', 'merge', 'santy-merge.js'));
  assert(cn('md:add-padding-24', 'add-padding-8') === 'md:add-padding-24 add-padding-8',
    'a breakpoint class must not conflict with the base class');
  assert(cn('md:add-padding-24', 'md:add-padding-8') === 'md:add-padding-8',
    'same-variant classes should still collide');
  assert(cn('on-hover:scale-110', 'scale-100') === 'on-hover:scale-110 scale-100',
    'state variant must not conflict with the base class');
});

test('cn() accepts clsx-style arrays and condition objects', () => {
  const cn = require(path.join(ROOT, 'packages', 'merge', 'santy-merge.js'));
  const out = cn('btn', { 'btn-lg': true, 'btn-sm': false }, ['add-padding-8'], null, undefined, false);
  assert(out === 'btn btn-lg add-padding-8', `got "${out}"`);
});

test('adapters load without React, Vue or a DOM (SSR-safe)', () => {
  assert(typeof document === 'undefined', 'test env unexpectedly has a document');
  const el = require(path.join(ROOT, 'packages', 'elements', 'santy-elements.js'));
  assert(el.defined === false, 'custom elements tried to register without a DOM');
  const r = require(path.join(ROOT, 'packages', 'react', 'index.js'));
  assert(typeof r.useModal === 'function', 'React adapter missing useModal');
  const v = require(path.join(ROOT, 'packages', 'vue', 'index.js'));
  assert(typeof v.useModal === 'function', 'Vue adapter missing useModal');
});

test('React adapter exposes the documented surface', () => {
  const r = require(path.join(ROOT, 'packages', 'react', 'index.js'));
  ['cn', 'useSanty', 'useModal', 'useDrawer', 'useBottomSheet', 'useTheme',
   'useToast', 'useDisclosure', 'Button', 'Card', 'Modal', 'Prose']
    .forEach(k => assert(k in r, `React adapter missing ${k}`));
});

test('Vue adapter exposes composables and an installable plugin', () => {
  const v = require(path.join(ROOT, 'packages', 'vue', 'index.js'));
  ['cn', 'useSanty', 'useModal', 'useTheme', 'useToast', 'SantyButton', 'SantyModal']
    .forEach(k => assert(k in v, `Vue adapter missing ${k}`));
  assert(typeof v.plugin.install === 'function', 'Vue plugin is not installable');
});

test('adapters are mirrored into dist for CDN use', () => {
  for (const f of ['santy-elements.js', 'santy-merge.js']) {
    const p = path.join(DIST, f);
    assert(fs.existsSync(p), `dist/${f} missing`);
    assert(fs.statSync(p).size > 2000, `dist/${f} suspiciously small`);
  }
  const src = fs.readFileSync(path.join(ROOT, 'packages', 'merge', 'santy-merge.js'), 'utf8');
  assert(read('santy-merge.js') === src, 'dist/santy-merge.js drifted from source');
});

test('react and vue are declared as OPTIONAL peer dependencies', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  for (const dep of ['react', 'vue']) {
    assert(pkg.peerDependencies[dep], `${dep} not declared as a peer dependency`);
    assert(pkg.peerDependenciesMeta[dep] && pkg.peerDependenciesMeta[dep].optional,
      `${dep} must be optional — installing santycss should not pull it in`);
  }
});

// ── Grid system (v2.9.0) ────────────────────────────────────────────────────
test('Bootstrap-compatible grid ships in every component bundle', () => {
  for (const file of ['santy.css', 'santy-components.css', 'santy-start.css']) {
    const c = read(file);
    for (const sel of ['.row', '.col-md-6', '.col-lg-4', '.offset-md-3',
                       '.row-cols-md-3', '.order-lg-2', '.g-24', '.container-xxl']) {
      assert(c.includes(sel + ' ') || c.includes(sel + ','), `${sel} missing from ${file}`);
    }
  }
});

test('grid columns use Bootstrap 5 breakpoints and widths', () => {
  const c = read('santy-components.css');
  assert(/\.col-md-6 \{ flex: 0 0 auto; width: 50%; \}/.test(c), 'col-md-6 width wrong');
  assert(/\.col-lg-4 \{ flex: 0 0 auto; width: 33\.3333333%; \}/.test(c), 'col-lg-4 width wrong');
  for (const [infix, px] of [['sm', 576], ['md', 768], ['lg', 992], ['xl', 1200], ['xxl', 1400]]) {
    const i = c.indexOf(`.col-${infix}-1 `);
    assert(i > -1, `col-${infix}-1 missing`);
    assert(c.lastIndexOf(`@media (min-width: ${px}px)`, i) > -1,
      `col-${infix}-* not inside its ${px}px media query`);
  }
});

test('grid does NOT redefine the existing .container', () => {
  // SantyCSS shipped .container long before this grid, with different caps
  // (640/768/1024, 16px padding). Overriding it would reflow existing sites.
  const c = read('santy.css');
  const matches = c.match(/^\.container \{/gm) || [];
  assert(matches.length === 1, `.container defined ${matches.length} times — the grid must not redefine it`);
  assert(c.includes('.container-fluid'), '.container-fluid should still be added');
});

test('grid CSS is brace-balanced', () => {
  const g = require(path.join(ROOT, 'lib', 'grid-system.js')).build();
  const open = (g.match(/\{/g) || []).length;
  const close = (g.match(/\}/g) || []).length;
  assert(open === close, `grid braces unbalanced: ${open} vs ${close}`);
});

// ── Plugin API (v2.9.0) ─────────────────────────────────────────────────────
const { runPlugins } = require(path.join(ROOT, 'lib', 'plugin-api.js'));

test('plugins can add utilities, components and base styles', () => {
  const res = runPlugins([
    ({ addUtilities, addComponents, addBase, theme }) => {
      addBase({ 'body': { margin: '0' } });
      addUtilities({ '.text-brand': { color: theme('colors.blue.500', '#000') } });
      addComponents({ '.btn-brand': { background: 'red', '&:hover': { background: 'darkred' } } });
    },
  ], { theme: { colors: { blue: { 500: '#3b82f6' } } }, require: () => {} });

  assert(res.base.includes('body {'), 'addBase output missing');
  assert(res.utilities.includes('.text-brand'), 'addUtilities output missing');
  assert(res.utilities.includes('#3b82f6'), 'theme() did not resolve');
  assert(res.components.includes('.btn-brand:hover'), 'nested & selector not expanded');
  assert(res.names.includes('text-brand') && res.names.includes('btn-brand'),
    'registered class names not reported for the classmap');
});

test('plugin camelCase properties become kebab-case', () => {
  const res = runPlugins([
    ({ addUtilities }) => addUtilities({ '.g': { gridTemplateColumns: '1fr', backgroundColor: 'red' } }),
  ], { require: () => {} });
  assert(res.utilities.includes('grid-template-columns: 1fr'), 'camelCase not converted');
  assert(res.utilities.includes('background-color: red'), 'camelCase not converted');
});

test('addVariant handles at-rule, ancestor and pseudo templates', () => {
  const res = runPlugins([
    ({ addUtilities, addVariant }) => {
      addUtilities({ '.gd': { display: 'grid' } });
      addVariant('sup', '@supports (display: grid) { & }', ['gd']);
      addVariant('ocean', '[data-theme="ocean"] &', ['gd']);
      addVariant('hov', '&:hover', ['gd']);
    },
  ], { require: () => {} });

  const v = res.variants;
  assert(/@supports \(display: grid\) \{ \.sup\\:gd \{/.test(v), 'at-rule variant malformed');
  assert(v.includes('[data-theme="ocean"] .ocean\\:gd {'), 'ancestor variant malformed');
  assert(v.includes('.hov\\:gd:hover {'), 'pseudo variant malformed');
  const open = (v.match(/\{/g) || []).length;
  const close = (v.match(/\}/g) || []).length;
  assert(open === close, `variant braces unbalanced: ${open} vs ${close}`);
});

test('addVariant rejects a template without &', () => {
  let threw = false;
  try {
    runPlugins([({ addUtilities, addVariant }) => {
      addUtilities({ '.x': { color: 'red' } });
      addVariant('bad', '@media print', ['x']);
    }], { require: () => {} });
  } catch (e) { threw = /must contain/.test(e.message); }
  assert(threw, 'addVariant should reject a template with no &');
});

test('a plugin that exports the wrong shape fails loudly', () => {
  let threw = false;
  try { runPlugins([{ notAFunction: true }], { require: () => {} }); }
  catch (e) { threw = /did not export a function/.test(e.message); }
  assert(threw, 'bad plugin shape should throw');
});

// ── @apply (v2.9.0) ─────────────────────────────────────────────────────────
const { buildIndex, expandApply } = require(path.join(ROOT, 'lib', 'apply.js'));

test('@apply inlines utility declarations', () => {
  const index = buildIndex(read('santy.css'));
  assert(Object.keys(index).length > 1000, `only ${Object.keys(index).length} utilities indexed`);
  const out = expandApply('.promo { @apply add-padding-24 make-flex; border-top: 1px solid red; }', index);
  assert(out.css.includes('padding: 24px'), 'add-padding-24 not inlined');
  assert(out.css.includes('display: flex'), 'make-flex not inlined');
  assert(out.css.includes('border-top: 1px solid red'), 'author declaration lost');
  assert(out.warnings.length === 0, `unexpected warnings: ${out.warnings.join('; ')}`);
});

test('@apply warns instead of silently dropping unknown or variant classes', () => {
  const index = buildIndex(read('santy.css'));
  const out = expandApply('.x { @apply nope-not-real; }', index);
  assert(out.warnings.some(w => /unknown class/.test(w)), 'no warning for unknown class');

  const v = expandApply('.y { @apply on-hover:scale-110; }', index);
  assert(v.warnings.some(w => /cannot be inlined/.test(w)),
    'variant utilities must warn — they need a pseudo-class or media query');
});

test('@apply supports the ! important suffix', () => {
  const index = buildIndex(read('santy.css'));
  const out = expandApply('.x { @apply add-padding-24!; }', index);
  assert(out.css.includes('!important'), '! suffix did not produce !important');
});

test('@apply index only holds unconditional top-level rules', () => {
  // Anything inside @media/@supports is conditional and must not be inlinable.
  const index = buildIndex(`
    .a { color: red; }
    @media (min-width: 700px) { .b { color: blue; } }
    .c:hover { color: green; }
  `);
  assert(index.a === 'color: red', 'plain rule not indexed');
  assert(!('b' in index), 'media-query rule must not be indexed');
  assert(!('c' in index), 'pseudo-class rule must not be indexed');
});

// ── Accessibility & progressive enhancement (v2.9.0) ────────────────────────
test('every bundle that ships animation also ships the reduced-motion guard', () => {
  // Regression: the guard used to live inside the variants block, so
  // stripVariantBlocks removed it from core and start — the CDN drop-in served
  // 41 keyframes a reader had no way to switch off.
  for (const file of ['santy.css', 'santy-core.css', 'santy-start.css',
                      'santy-components.css', 'santy-animations.css', 'santy-variants.css']) {
    const c = read(file);
    const keyframes = (c.match(/@keyframes/g) || []).length;
    const guarded = /animation-duration:\s*\.01ms\s*!important/.test(c);
    assert(guarded, `${file} has ${keyframes} keyframes but no reduced-motion guard`);
  }
  // The minifier collapses whitespace around `:` but keeps it before !important.
  const min = read('santy.min.css');
  assert(/animation-duration:\.01ms\s*!important/.test(min), 'minified bundle lost the guard');
});

test('reduced-motion guard covers pseudo-elements', () => {
  // A bare `*` never matches ::before/::after, so decorative animations on
  // them kept running for readers who asked for reduced motion.
  const c = read('santy.css');
  const i = c.indexOf('@media (prefers-reduced-motion: reduce)', c.indexOf('animation-duration: .01ms') - 400);
  const block = c.slice(c.lastIndexOf('@media (prefers-reduced-motion: reduce)', c.indexOf('animation-duration: .01ms')), c.indexOf('animation-duration: .01ms'));
  assert(block.includes('*::before') && block.includes('*::after'),
    'guard must target *, *::before and *::after');
});

test('dynamic viewport units carry a vh/vw fallback', () => {
  // Without it an unsupporting browser drops the declaration and the element
  // gets no height at all — a layout break, not a cosmetic downgrade.
  const c = read('santy.css');
  const rules = [
    ['.set-height-dvh', 'height: 100vh; height: 100dvh;'],
    ['.set-min-height-svh', 'min-height: 100vh; min-height: 100svh;'],
    ['.set-width-dvw', 'width: 100vw; width: 100dvw;'],
    ['.h-50dvh', 'height: 50vh; height: 50dvh;'],
  ];
  for (const [sel, expected] of rules) {
    // The selector may follow its v2.10 grammar twin (".height-dvh, .set-height-dvh").
    const re = new RegExp('(^|,\\s*)' + sel.replace(/[.\\]/g, '\\$&') + '[\\s,{]');
    const line = c.split('\n').find(l => re.test(l.trim()));
    assert(line && line.includes(expected), `${sel} missing fallback — expected "${expected}"`);
  }
});

test('color-mix utilities carry a precomputed hex fallback', () => {
  const c = read('santy.css');
  const line = c.split('\n').find(l => l.startsWith('.background-blue-tint-30 '));
  assert(line, '.background-blue-tint-30 not found');
  // Plain hex must come first so color-mix overrides it where supported.
  assert(/background-color:\s*#[0-9a-f]{6};\s*background-color:\s*color-mix/.test(line),
    `no hex fallback before color-mix: ${line}`);
});

test('no color-mix percentage is zero or negative', () => {
  // `100 - pct * 10` produced 0%, -100% and -200%: shade-100 rendered pure
  // black and shade-200/-300 were invalid CSS browsers discarded outright.
  const c = read('santy.css');
  const bad = c.match(/color-mix\([^)]*?\s(-\d+|0)%/g) || [];
  assert(bad.length === 0, `invalid color-mix percentages: ${[...new Set(bad)].slice(0, 5).join(', ')}`);
});

test('shade utilities darken progressively', () => {
  const c = read('santy.css');
  const pct = n => {
    const line = c.split('\n').find(l => l.startsWith(`.background-blue-shade-${n} `));
    assert(line, `shade-${n} missing`);
    return parseInt(/color-mix\(in srgb, \S+ (\d+)%/.exec(line)[1], 10);
  };
  const [a, b, d] = [pct(100), pct(200), pct(300)];
  assert(a === 90 && b === 80 && d === 70,
    `expected 90/80/70 base retention, got ${a}/${b}/${d}`);
});

// ── Class sorting (v2.9.0) ──────────────────────────────────────────────────
const { sortClasses, isSorted } = require(path.join(ROOT, 'packages', 'sort', 'santy-sort.js'));

test('sortClasses puts component classes first, then utilities, then variants', () => {
  const out = sortClasses('add-padding-8 make-flex md:grid-cols-3 btn on-hover:scale-105');
  assert(out === 'btn make-flex add-padding-8 md:grid-cols-3 on-hover:scale-105',
    `got "${out}"`);
});

test('sortClasses orders breakpoints ascending', () => {
  const out = sortClasses('lg:set-text-56 sm:set-text-32 md:set-text-40 set-text-24');
  assert(out === 'set-text-24 sm:set-text-32 md:set-text-40 lg:set-text-56', `got "${out}"`);
});

test('sortClasses is idempotent', () => {
  const samples = [
    'dark:background-gray-800 background-white add-shadow-md round-corners-12 card',
    'on-hover:scale-105 transition-all cursor-pointer make-flex align-center gap-16',
    'set-text-20 text-bold color-gray-900 add-margin-bottom-8',
  ];
  for (const s of samples) {
    const once = sortClasses(s);
    assert(sortClasses(once) === once, `not idempotent: "${s}" → "${once}"`);
    assert(isSorted(once), `isSorted() disagrees with sortClasses() for "${once}"`);
  }
});

test('sortClasses never reorders around a dynamic expression', () => {
  // Reordering across an interpolation can change what the strings concatenate to.
  const input = 'add-padding-8 ${cls} make-flex';
  assert(sortClasses(input) === input, `dynamic class list was reordered: ${sortClasses(input)}`);
});

test('sortClasses preserves every class it is given', () => {
  const input = 'btn card add-padding-8 make-flex md:grid-cols-3 dark:color-white unknown-thing';
  const before = input.split(/\s+/).sort();
  const after = sortClasses(input).split(/\s+/).sort();
  assert(JSON.stringify(before) === JSON.stringify(after),
    `class list changed: ${JSON.stringify(after)}`);
});

test('sorter is mirrored into dist and the prettier plugin loads', () => {
  assert(fs.existsSync(path.join(DIST, 'santy-sort.js')), 'dist/santy-sort.js missing');
  const plugin = require(path.join(ROOT, 'packages', 'prettier', 'index.js'));
  assert(typeof plugin.sortClasses === 'function', 'prettier plugin does not export sortClasses');
  assert(plugin.parsers && typeof plugin.parsers === 'object', 'prettier plugin exposes no parsers map');
});

// ── Bootstrap migration (v2.9.0) ────────────────────────────────────────────
const bs = require(path.join(ROOT, 'lib', 'bootstrap-map.js'));

test('Bootstrap utilities map to SantyCSS equivalents', () => {
  const cases = [
    ['mt-3', 'add-margin-top-16'], ['px-lg-4', 'lg:add-padding-x-24'],
    ['my-auto', 'add-margin-y-auto'], ['d-flex', 'make-flex'],
    ['d-md-none', 'md:make-hidden'], ['gap-3', 'gap-16'],
    ['fs-2', 'set-text-32'], ['text-primary', 'color-blue-600'],
    ['rounded-pill', 'make-pill'], ['shadow-lg', 'add-shadow-lg'],
    ['justify-content-between', 'justify-between'], ['align-items-center', 'align-center'],
    ['fw-bold', 'text-bold'], ['visually-hidden', 'screen-reader-only'],
    ['d-print-none', 'print-hidden'], ['w-50', 'set-width-half'],
  ];
  for (const [from, to] of cases) {
    const got = bs.convert(from);
    assert(got === to, `${from} → "${got}", expected "${to}"`);
  }
});

test('Bootstrap grid and shared component classes pass through untouched', () => {
  // SantyCSS ships a compatible grid, so rewriting these would churn markup
  // for no behavioural gain.
  for (const cls of ['row', 'container', 'col-md-6', 'col-12', 'offset-lg-3',
                     'g-3', 'order-md-2', 'row-cols-3', 'container-xxl',
                     'btn', 'btn-primary', 'card', 'card-body', 'navbar', 'modal']) {
    assert(bs.convert(cls) === cls, `${cls} should pass through, got "${bs.convert(cls)}"`);
  }
});

test('Bootstrap negative margins map to subtract-margin-*', () => {
  assert(bs.convert('m-n3') === 'subtract-margin-16', `m-n3 → ${bs.convert('m-n3')}`);
  assert(bs.convert('mt-n5') === 'subtract-margin-top-48', `mt-n5 → ${bs.convert('mt-n5')}`);
  assert(bs.convert('mx-n2') === 'subtract-margin-left-8 subtract-margin-right-8',
    `mx-n2 → ${bs.convert('mx-n2')}`);
  assert(bs.convert('pt-n2') === null, 'negative padding does not exist in Bootstrap');
  assert(bs.convert('mt-md-n1') === null, 'responsive negative margins do not exist in SantyCSS');
});

test('Bootstrap spacer scale matches Bootstrap 5', () => {
  assert(JSON.stringify(bs.SPACER) === JSON.stringify({ 0: 0, 1: 4, 2: 8, 3: 16, 4: 24, 5: 48 }),
    'spacer scale drifted from Bootstrap 5 ($spacer = 16px)');
});

test('migrate --from=bootstrap converts a real file', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-bs-'));
  const file = path.join(tmp, 'page.html');
  fs.writeFileSync(file,
    '<div class="container"><div class="row g-3"><div class="col-md-6 d-flex p-4 fw-bold">x</div></div></div>');
  execFileSync('node', [path.join(ROOT, 'migrate.js'), `--file=${file}`, '--from=bootstrap', '--write'], { stdio: 'ignore' });
  const out = fs.readFileSync(file, 'utf8');
  // Migrators emit v2.10 grammar names.
  assert(out.includes('display-flex'), 'd-flex not converted');
  assert(out.includes('padding-24') && !out.includes('add-padding-24'), 'p-4 not converted');
  assert(out.includes('text-bold'), 'fw-bold not converted');
  assert(out.includes('col-md-6') && out.includes('row') && out.includes('container'),
    'grid classes should survive untouched');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('migrate rejects an unknown --from dialect', () => {
  const { execFileSync } = require('child_process');
  let failed = false;
  try {
    execFileSync('node', [path.join(ROOT, 'migrate.js'), '--from=foundation', '--dry-run'],
      { stdio: 'ignore' });
  } catch (e) { failed = true; }
  assert(failed, 'unknown --from should exit non-zero');
});

test('`npx santycss migrate` runs the migrator and radius classes exist', () => {
  // The docs say `npx santycss migrate`; that resolves to cli.js, which used to
  // reject `migrate` as an unknown command. Tailwind radii also used to map to
  // make-rounded-*, which SantyCSS never shipped.
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-tw-'));
  const file = path.join(tmp, 'page.html');
  fs.writeFileSync(file, '<div class="rounded rounded-lg rounded-t-xl rounded-full hidden"></div>');
  execFileSync('node', [path.join(ROOT, 'cli.js'), 'migrate', '--from=tailwind', `--file=${file}`, '--write'], { stdio: 'ignore' });
  const out = fs.readFileSync(file, 'utf8').match(/class="([^"]+)"/)[1].split(' ');
  fs.rmSync(tmp, { recursive: true, force: true });
  assert(out.join(' ') === 'radius-4 radius-8 radius-top-12 radius-pill display-none',
    `unexpected output: ${out.join(' ')}`);
  const known = new Set(JSON.parse(read('santy-classmap.json')).classes);
  const missing = out.filter(c => !known.has(c));
  assert(missing.length === 0, `migrator emits classes that do not exist: ${missing.join(', ')}`);
});

test('every Tailwind STATIC_MAP output is a class SantyCSS ships', () => {
  // A mapping to a missing class strips the style from migrated markup.
  const known = new Set(JSON.parse(read('santy-classmap.json')).classes);
  const src = fs.readFileSync(path.join(ROOT, 'migrate.js'), 'utf8');
  const block = src.slice(src.indexOf('const STATIC_MAP'), src.indexOf('const DYNAMIC_PATTERNS'));
  const pairs = [...block.matchAll(/'([^']+)':\s*'([^']+)'/g)];
  assert(pairs.length > 150, `only ${pairs.length} static mappings parsed`);
  const bad = pairs.filter(([, , to]) => to.split(' ').some(c => !known.has(c)))
    .map(([, from, to]) => `${from} → ${to}`);
  assert(bad.length === 0, `${bad.length} mappings emit missing classes: ${bad.slice(0, 8).join(', ')}`);
});

test('every Bootstrap output is a class SantyCSS ships', () => {
  const known = new Set(JSON.parse(read('santy-classmap.json')).classes);
  const samples = [...Object.keys(bs.STATIC_MAP),
    'mt-3', 'px-lg-4', 'my-auto', 'm-n3', 'mx-n2', 'mt-md-n1', 'gap-3', 'gap-md-2', 'd-md-none', 'd-lg-flex', 'fs-1', 'fs-6'];
  const bad = samples.map(c => [c, bs.convert(c)])
    .filter(([c, out]) => out && out !== c && out.split(' ').some(x => !known.has(x)))
    .map(([c, out]) => `${c} → ${out}`);
  assert(bad.length === 0, `${bad.length} Bootstrap mappings emit missing classes: ${bad.slice(0, 8).join(', ')}`);
});

test('Tailwind dynamic patterns convert to real classes or stay unmapped', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const known = new Set(JSON.parse(read('santy-classmap.json')).classes);
  const input = {
    'p-4': 'add-padding-16', 'mx-2': 'add-margin-x-8', '-mt-2': 'subtract-margin-top-8',
    '-mx-1': 'subtract-margin-left-4 subtract-margin-right-4', 'gap-6': 'gap-24',
    'w-64': 'set-width-256', 'max-w-lg': 'max-width-512', 'col-span-2': 'span-col-2',
    'row-span-3': 'span-row-3', 'text-blue-500': 'color-blue-500', 'bg-gray-100': 'background-gray-100',
    'rounded-t-lg': 'round-top-8', 'flex-col': 'flex-column', 'w-full': 'set-width-full',
    'mx-auto': 'add-margin-x-auto', 'object-cover': 'object-fit-cover',
    // Not in the prebuilt CSS, but `santycss generate` builds them (v2.12).
    'max-w-7xl': 'max-width-1280', 'duration-300': 'transition-duration-300',
    'basis-full': 'flex-basis-full', 'col-start-2': 'col-start-2',
    // No SantyCSS equivalent: must be left as-is, not rewritten to a missing class.
    'snap-mandatory': 'snap-mandatory', 'hs-open:p-4': 'hs-open:p-4',
  };
  const jit = require(path.join(ROOT, 'santy-jit.js'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-tw-dyn-'));
  const file = path.join(tmp, 'page.html');
  fs.writeFileSync(file, Object.keys(input).map(c => `<i class="${c}"></i>`).join('\n'));
  execFileSync('node', [path.join(ROOT, 'migrate.js'), '--from=tailwind', `--file=${file}`, '--write'], { stdio: 'ignore' });
  const out = [...fs.readFileSync(file, 'utf8').matchAll(/class="([^"]+)"/g)].map(m => m[1]);
  fs.rmSync(tmp, { recursive: true, force: true });
  // The table lists pre-2.10 names; the migrator emits their grammar names.
  const naming = require(path.join(ROOT, 'lib', 'naming.js'));
  Object.entries(input).forEach(([from, legacy], i) => {
    const want = legacy.split(' ').map(c => naming.toNew(c) || c).join(' ');
    assert(out[i] === want, `${from} → "${out[i]}", expected "${want}"`);
    if (want !== from) {
      const missing = want.split(' ').filter(c => !known.has(c) && !jit.generateRule(c));
      assert(missing.length === 0, `${from} expected output uses missing ${missing.join(', ')}`);
    }
  });
});

// ── Icons ship to consumers (v2.9.4) ────────────────────────────────────────
test('santy-icons.css is emitted to dist and mirrors the source', () => {
  // The docs point Webflow and CDN users at
  // cdn.jsdelivr.net/npm/santycss@2/dist/santy-icons.css. Before this the file
  // only existed at the repo root, so that URL 404'd and every npm/CDN user
  // got a page with no icons at all.
  const p = path.join(DIST, 'santy-icons.css');
  assert(fs.existsSync(p), 'dist/santy-icons.css missing');
  const distCSS = read('santy-icons.css');
  const srcCSS = fs.readFileSync(path.join(ROOT, 'santy-icons.css'), 'utf8');
  assert(distCSS === srcCSS, 'dist/santy-icons.css drifted from source');
  assert(distCSS.length > 1000000, `icons CSS too small (${distCSS.length})`);
});

test('package.json publishes the icon stylesheet', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert(pkg.files.includes('dist/'), 'dist/ (with santy-icons.css) not in files[]');
  assert(pkg.exports['./css/icons'] === './dist/santy-icons.css',
    'exports["./css/icons"] missing — npm consumers cannot import the icons');
});

test('icon stylesheet defines the base classes and a full icon set', () => {
  const css = read('santy-icons.css');
  for (const base of ['.brand-icon {', '.icon {']) {
    assert(css.includes(base), `${base} base class missing`);
  }
  const brand = new Set([...css.matchAll(/\.brand-icon-([a-z0-9-]+)\s*\{/g)].map(m => m[1]));
  const plain = new Set([...css.matchAll(/\.icon-([a-z0-9-]+)\s*\{/g)].map(m => m[1]));
  assert(brand.size >= 80, `only ${brand.size} brand icons`);
  assert(plain.size >= 2000, `only ${plain.size} icon-* classes`);
  // Masks are driven by these custom properties; without them icons render blank.
  assert(/--brand-icon-url:\s*url\(/.test(css), 'brand icons set no --brand-icon-url');
  assert(/--icon-url:\s*url\(/.test(css), 'icons set no --icon-url');
});

test('every icon icons.html requests actually exists in the stylesheet', () => {
  const html = fs.readFileSync(path.join(ROOT, 'site', 'icons.html'), 'utf8');
  const css = read('santy-icons.css');
  const brand = new Set([...css.matchAll(/\.brand-icon-([a-z0-9-]+)\s*\{/g)].map(m => m[1]));
  const plain = new Set([...css.matchAll(/\.icon-([a-z0-9-]+)\s*\{/g)].map(m => m[1]));

  // ICONS is a nested object of brand-icon categories; the rest are flat arrays
  // rendered with the plain `icon` prefix.
  const i = html.indexOf('const ICONS = {');
  assert(i > -1, 'ICONS object not found in icons.html');
  let depth = 0, end = -1;
  for (let k = html.indexOf('{', i); k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}') { depth--; if (depth === 0) { end = k; break; } }
  }
  const brandNames = [...html.slice(i, end + 1).matchAll(/name:\s*'([^']+)'/g)].map(m => m[1]);
  assert(brandNames.length > 30, `only ${brandNames.length} brand icons requested`);
  const missingBrand = brandNames.filter(n => !brand.has(n));
  assert(missingBrand.length === 0, `brand icons with no CSS rule: ${missingBrand.slice(0, 8).join(', ')}`);

  for (const varName of ['BUSINESS_ICONS', 'COMMUNICATION_ICONS', 'ESSENTIAL_ICONS']) {
    const s = html.indexOf('const ' + varName);
    assert(s > -1, `${varName} not found`);
    const seg = html.slice(s, html.indexOf('];', s));
    const names = [...seg.matchAll(/name:\s*'([^']+)'/g)].map(m => m[1]);
    assert(names.length > 0, `${varName} is empty`);
    const missing = names.filter(n => !plain.has(n));
    assert(missing.length === 0,
      `${varName}: ${missing.length} icons with no CSS rule (${missing.slice(0, 6).join(', ')})`);
  }
});

test('icons.html is complete and its scripts parse', () => {
  // The deployed v2.6.1 build of this page was truncated mid-comment, which
  // made the whole inline script a syntax error — the grids stayed empty and
  // every icon "went missing". Cheap to assert, so assert it.
  const html = fs.readFileSync(path.join(ROOT, 'site', 'icons.html'), 'utf8');
  assert(/<\/html>\s*$/.test(html), 'icons.html does not end with </html> — file is truncated');
  const opens = (html.match(/\/\*/g) || []).length;
  const closes = (html.match(/\*\//g) || []).length;
  assert(opens === closes, `unbalanced block comments: ${opens} "/*" vs ${closes} "*/"`);

  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(m => !/type\s*=\s*["']application\/ld\+json["']/.test(m[1]));
  assert(scripts.length > 0, 'no inline scripts found');
  for (const [, , body] of scripts) {
    // Throws on a truncated or malformed block, which is exactly the failure
    // mode that shipped to production.
    new Function(body);
  }
});

test('site pages load the framework from the npm CDN at the package version', () => {
  // The site used to serve santy.css from its own host; pages now pull the
  // published npm build from jsDelivr, pinned to package.json's version.
  const { execFileSync } = require('child_process');
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'sync-cdn-version.js'), '--check'], { stdio: 'pipe' });
  } catch (e) {
    assert(false, String(e.stderr || e.message).trim());
  }
});

// ── v2.10 naming grammar ─────────────────────────────────────────────────────
const naming = require(path.join(ROOT, 'lib', 'naming.js'));
const aliases = require(path.join(ROOT, 'lib', 'aliases.js'));
const renames = JSON.parse(read('santy-renames.json')).renames;

test('rename table covers the legacy families (≥ 1,600 names)', () => {
  const n = Object.keys(renames).length;
  assert(n >= 1600, `only ${n} renames`);
  for (const [o, want] of [['make-flex', 'display-flex'], ['add-padding-24', 'padding-24'],
    ['round-corners-12', 'radius-12'], ['set-text-18', 'text-size-18'], ['z-10', 'z-index-10'],
    ['subtract-margin-top-16', 'margin-top-minus-16'], ['line-height-1-5', 'line-height-150'],
    ['aspect-ratio-16-9', 'aspect-16-by-9'], ['span-col-2', 'grid-column-span-2'], ['layer-10', 'z-index-10']]) {
    assert(renames[o] === want, `${o} → ${renames[o]}, expected ${want}`);
  }
});

test('every old name still works with byte-identical CSS to its new name', () => {
  // The core backward-compatibility promise: for each rename, every rule the
  // old class appears in also lists the new class, with the same body.
  const idx = aliases.indexClasses(css);
  const bad = [];
  for (const [o, n] of Object.entries(renames)) {
    const a = idx.get(o), b = idx.get(n);
    if (!a) { bad.push(`${o} missing`); continue; }
    if (!b) { bad.push(`${n} missing`); continue; }
    for (const sig of a) if (!b.has(sig)) { bad.push(`${o}/${n}: ${sig.slice(0, 80)}`); break; }
  }
  assert(bad.length === 0, `${bad.length} problems: ${bad.slice(0, 5).join(' | ')}`);
});

test('old names keep their variants (md:, on-hover:, dark:)', () => {
  for (const sel of ['.md\\:add-padding-24', '.md\\:padding-24', '.on-hover\\:add-shadow-lg', '.on-hover\\:shadow-lg',
    '.dark\\:background-gray-900', '.on-hover\\:scale-105']) {
    assert(css.includes(sel), `${sel} missing`);
  }
  assert(/\.md\\:padding-24, \.md\\:add-padding-24/.test(css), 'md: twin not adjacent to its alias');
});

test('legacy aliases ship in every legacy bundle', () => {
  for (const f of ['santy-start.css', 'santy-core.css', 'santy-spacing.css', 'santy.min.css']) {
    const c = read(f);
    assert(c.includes('.add-padding-24') && c.includes('.padding-24'), `${f} lacks old or new name`);
  }
});

test('classmap lists grammar names, deprecated map, and no JS identifiers', () => {
  const map = JSON.parse(read('santy-classmap.json'));
  const set = new Set(map.classes);
  for (const c of ['padding-24', 'add-padding-24', 'md:display-flex', 'button-primary', 'pricing-featured']) assert(set.has(c), `${c} missing`);
  for (const junk of ['forEach', 'getElementById', 'querySelectorAll', 'classList', 'w3', 'org']) assert(!set.has(junk), `junk "${junk}" in classmap`);
  assert(map.deprecated['make-flex'] === 'display-flex', 'deprecated map missing make-flex');
  assert(Object.keys(map.deprecated).length === Object.keys(renames).length, 'deprecated map out of sync with santy-renames.json');
});

test('naming table round-trips for prefix rules', () => {
  for (const o of ['add-padding-x-32', 'set-width-1-of-3', 'pin-top-0', 'animate-fade-in', 'md:add-margin-top-8']) {
    assert(naming.toOldAll(naming.toNew(o)).includes(o), `${o} does not round-trip`);
  }
  assert(naming.toNew('padding-24') === null, 'grammar names must map to null');
  assert(naming.toNew('pin-input') === null && naming.toNew('h-scroll') === null, 'component prefixes must not be renamed');
});

test('standalone scripts carry an identical copy of lib/naming.js', () => {
  const src = fs.readFileSync(path.join(ROOT, 'lib', 'naming.js'), 'utf8');
  const block = t => t.replace(/\r\n/g, '\n').slice(t.replace(/\r\n/g, '\n').indexOf('/* @naming:start */'), t.replace(/\r\n/g, '\n').indexOf('/* @naming:end */'));
  for (const f of ['santy-jit.js', 'packages/merge/santy-merge.js', 'packages/sort/santy-sort.js', 'vscode-santycss/src/naming.js']) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert(block(t) === block(src), `${f} naming block is stale — run node build.js`);
  }
});

test('JIT resolves grammar names, legacy names and arbitrary values', () => {
  const vm = require('vm');
  const sheet = { setAttribute() {}, textContent: '' };
  const ctx = { document: { head: { appendChild() {} }, createElement: () => sheet, body: null, addEventListener() {} }, MutationObserver: function () { this.observe = () => {}; } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'santy-jit.js'), 'utf8'), ctx);
  const gen = c => { const b = sheet.textContent.length; ctx.SantyJIT.inject(c); return sheet.textContent.slice(b); };
  assert(gen('padding-137').includes('padding:137px'), 'padding-137');
  assert(gen('add-padding-139').includes('padding:139px'), 'legacy add-padding-139');
  assert(gen('md:padding-x-20').includes('@media'), 'md:padding-x-20');
  assert(gen('line-height-150').includes('line-height:1.5'), 'line-height-150 must be 1.5');
  assert(gen('z-index-50').includes('z-index:50'), 'z-index-50');
  assert(gen('margin-top-minus-12').includes('margin-top:-12px'), 'margin-top-minus-12');
});

test('cn() and sortClasses() treat old and new spellings as one group', () => {
  const { cn } = require(path.join(ROOT, 'packages', 'merge', 'santy-merge.js'));
  const { sortClasses } = require(path.join(ROOT, 'packages', 'sort', 'santy-sort.js'));
  assert(cn('add-padding-24', 'padding-8') === 'padding-8', cn('add-padding-24', 'padding-8'));
  assert(cn('display-flex', 'make-grid') === 'make-grid', 'display group');
  assert(cn('align-center', 'align-self-start') === 'align-center align-self-start', 'align-self is not align-items');
  assert(sortClasses('padding-8 display-flex') === 'display-flex padding-8', sortClasses('padding-8 display-flex'));
});

test('scripts/migrate.js rewrites HTML, JSX, TSX and Vue', () => {
  const { migrateSource } = require(path.join(ROOT, 'scripts', 'migrate.js'));
  const html = migrateSource('<div class="make-flex md:add-padding-x-32 my-own">x</div><p class="{{ a }} round-corners-8">');
  assert(html.text === '<div class="display-flex md:padding-x-32 my-own">x</div><p class="{{ a }} radius-8">', html.text);
  const jsx = migrateSource("<b className={cn('make-flex', on && 'set-width-full', { 'make-hidden': x })} />\nconst t = `round-corners-8 add-padding-${n} ${on ? 'add-margin-top-4' : ''}`;\n<i className={`round-corners-8 add-padding-${n}`}/>");
  assert(jsx.text.includes("cn('display-flex', on && 'width-full', { 'display-none': x })"), jsx.text);
  assert(jsx.text.includes('`radius-8 add-padding-${n}`'), 'template literal static part');
  assert(jsx.text.includes('const t = `round-corners-8'), 'plain JS strings outside class contexts must not change');
  assert(jsx.dynamic.includes('add-padding-${…}'), 'runtime-built names are reported');
  const vue = migrateSource(`<div class="make-grid" :class="{ 'add-shadow-md': up }" v-bind:class="[a ? 'set-text-24' : 'set-text-16']"></div>`);
  assert(vue.text === `<div class="display-grid" :class="{ 'shadow-md': up }" v-bind:class="[a ? 'text-size-24' : 'text-size-16']"></div>`, vue.text);
  const dom = migrateSource(`<script>el.classList.add('make-hidden'); el.className = "pin-top-0"; const s = "add-padding-24";</script>`);
  assert(dom.text.includes("add('display-none')") && dom.text.includes('"top-0"') && dom.text.includes('"add-padding-24"'), dom.text);
  const comp = migrateSource('<a class="make-button style-primary size-large shape-pill">', { components: true });
  assert(comp.text === '<a class="button button-primary button-lg button-pill">', comp.text);
  const ex = migrateSource('<i class="z-10 truncate">', { exclude: ['z-10'] });
  assert(ex.text === '<i class="z-10 text-truncate">', ex.text);
});

test('every migrate output is a class SantyCSS ships', () => {
  const known = new Set(JSON.parse(read('santy-classmap.json')).classes);
  const missing = Object.values(renames).filter(n => !known.has(n));
  assert(missing.length === 0, `renames point at missing classes: ${missing.slice(0, 5).join(', ')}`);
});

test('plain `santycss migrate` updates SantyCSS names (and --check gates CI)', () => {
  const os = require('os');
  const { spawnSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-legacy-'));
  const file = path.join(tmp, 'a.vue');
  fs.writeFileSync(file, '<template><div class="make-flex add-padding-16"></div></template>');
  // No --from: the default mode is SantyCSS's own rename, not Tailwind.
  const run = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'cli.js'), 'migrate', tmp, ...a], { encoding: 'utf8' });
  assert(run('--check').status === 1, '--check should exit 1 with legacy names');
  assert(run('--write').status === 0, 'rewrite failed');
  assert(fs.readFileSync(file, 'utf8').includes('display-flex padding-16'), 'file not rewritten');
  assert(run('--check').status === 0, '--check should pass after rewrite');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('legacyNames:false builds grammar names only', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-nolegacy-'));
  const cfg = path.join(tmp, 'santy.config.json');
  fs.writeFileSync(cfg, JSON.stringify({ legacyNames: false, output: path.join(tmp, 'out') }));
  execFileSync(process.execPath, [path.join(ROOT, 'build.js')], { env: { ...process.env, SANTY_CONFIG: cfg }, stdio: 'ignore', cwd: tmp });
  const out = fs.readFileSync(path.join(tmp, 'out', 'santy.css'), 'utf8');
  fs.rmSync(tmp, { recursive: true, force: true });
  assert(out.includes('.padding-24') && out.includes('.display-flex'), 'grammar names missing');
  assert(!/\.add-padding-24[\s,{]/.test(out) && !/\.make-flex[\s,{]/.test(out), 'legacy names still present');
});

test('the published package can run `santycss build` and `santycss migrate`', () => {
  // Build-time files must ship: a missing one (e.g. a sync target outside
  // "files") crashes `npx santycss build` for every npm user.
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-pack-'));
  try {
    const tgz = execFileSync('npm', ['pack', ROOT, '--silent', '--pack-destination', tmp], { encoding: 'utf8', cwd: tmp }).trim().split('\n').pop();
    execFileSync('tar', ['xzf', path.join(tmp, tgz)], { cwd: tmp });
    const app = path.join(tmp, 'app');
    fs.mkdirSync(app);
    fs.writeFileSync(path.join(app, 'santy.config.json'), JSON.stringify({ legacyNames: false }));
    fs.writeFileSync(path.join(app, 'a.html'), '<i class="make-flex add-padding-8"></i>');
    const cli = path.join(tmp, 'package', 'cli.js');
    execFileSync(process.execPath, [cli, 'build'], { cwd: app, stdio: 'pipe' });
    const built = fs.readFileSync(path.join(app, 'santy-dist', 'santy.css'), 'utf8');
    assert(built.includes('.padding-24') && !built.includes('.add-padding-24'), 'packaged build output wrong');
    assert(fs.existsSync(path.join(app, 'santy-dist', 'santy-next.css')), 'packaged build lacks santy-next.css');
    execFileSync(process.execPath, [cli, 'migrate', app, '--write'], { cwd: app, stdio: 'pipe' });
    assert(fs.readFileSync(path.join(app, 'a.html'), 'utf8').includes('display-flex padding-8'), 'packaged migrate failed');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ── v2.10 theme + component layer ────────────────────────────────────────────
test('santy-ui.css and santy-next.css exist with the full component matrix', () => {
  const ui = read('santy-ui.css');
  const next = read('santy-next.css');
  assert(ui.length > 20000 && next.length > 200000, 'ui/next too small');
  const comps = ['button', 'card', 'navbar', 'input', 'badge', 'alert', 'modal', 'tabs', 'pricing'];
  const missing = [];
  for (const c of comps) {
    for (const v of ['', '-primary', '-secondary', '-outline', '-ghost', '-sm', '-md', '-lg']) {
      const sel = `.${c}${v}`;
      if (!new RegExp(sel.replace('.', '\\.') + '[\\s,{:.>]').test(ui)) missing.push(sel);
      if (!next.includes(sel)) missing.push('next:' + sel);
    }
  }
  assert(missing.length === 0, `missing: ${missing.join(' ')}`);
  for (const t of ['--santy-primary', '--santy-font-display', '--santy-bevel', '--santy-control-md', '[data-theme="dark"]', '[data-theme="auto"]']) {
    assert(ui.includes(t), `${t} missing from theme`);
  }
});

test('santy-next.css: grammar names only, theme after utilities, breakpoints included', () => {
  const next = read('santy-next.css');
  const classes = aliases.selectorClasses(next);
  const legacy = Object.keys(renames).filter(o => classes.has(o));
  assert(legacy.length === 0, `legacy names in santy-next: ${legacy.slice(0, 5).join(', ')}`);
  assert(next.lastIndexOf('--santy-primary:            #cc4520') > next.indexOf('.padding-24'), 'theme tokens must come after core :root');
  assert(next.indexOf('.button {') < next.indexOf('.padding-24'), 'components must come before utilities');
  for (const c of ['md:grid-columns-3', 'lg:grid-column-span-6', 'md:display-flex', 'sm:grid-columns-2']) assert(classes.has(c), `${c} missing`);
});

test('the classic bundles do not change look: santy-start has no Persimmon tokens', () => {
  const start = read('santy-start.css');
  assert(!start.includes('#cc4520') && start.includes('--santy-primary:        #3b82f6'), 'santy-start theme changed');
});

test('example pages use only classes SantyCSS ships', () => {
  const next = aliases.selectorClasses(read('santy-next.css'));
  for (const f of ['saas-landing.html', 'dashboard.html', 'components.html']) {
    const html = fs.readFileSync(path.join(ROOT, 'site', 'examples', f), 'utf8');
    const used = new Set([...html.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)).filter(Boolean));
    const unknown = [...used].filter(c => !next.has(c) && !/^is-/.test(c));
    assert(unknown.length === 0, `${f}: ${unknown.join(' ')}`);
    assert(html.includes('dist/santy-next.css'), `${f} should load santy-next.css`);
  }
});

// ── v2.10.1 regressions ──────────────────────────────────────────────────────
const purgeCore = require(path.join(ROOT, 'lib', 'purge-core.js'));

test('dark: follows .dark / [data-theme="dark"], not only the OS setting', () => {
  for (const f of ['santy-next.css', 'santy-start.css', 'santy.css']) {
    const c = read(f);
    assert(c.includes(':where(.dark, [data-theme="dark"]) .dark\\:background-gray-900'), `${f}: no class-based dark: rule`);
    assert(c.includes(':where(:root:not(.light, [data-theme]:not([data-theme="dark"], [data-theme="auto"]))) .dark\\:background-gray-900'), `${f}: OS dark: rule should step aside for an explicit theme`);
  }
});

test('config darkMode: "class" lets the OS count only under data-theme="auto"', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-dark-'));
  fs.writeFileSync(path.join(tmp, 'santy.config.json'), JSON.stringify({ darkMode: 'class', output: './out' }));
  execFileSync('node', [path.join(ROOT, 'build.js')], { cwd: tmp, stdio: 'ignore' });
  const out = fs.readFileSync(path.join(tmp, 'out', 'santy.css'), 'utf8');
  assert(out.includes(':where(.dark, [data-theme="dark"]) .dark\\:color-white'), 'class rule missing');
  assert(!out.includes(':root:not(.light'), 'no-theme OS rule should be gone with darkMode: "class"');
  assert(out.includes(':where([data-theme="auto"]) .dark\\:color-white'), 'data-theme="auto" rule missing');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('purge: drops unused classes even when their names contain "body"', () => {
  const { css: out } = purgeCore.purge({
    css: '.card-body{a:1}.modal-body{a:1}html{a:1}*{a:1}.x > *{a:1}.used{a:1}',
    content: ['<div class="used x">'], minifyOutput: false,
  });
  assert(!out.includes('.card-body') && !out.includes('.modal-body'), 'unused *-body rules kept');
  assert(out.includes('html{') && out.includes('*{') && out.includes('.x > *') && out.includes('.used'), 'needed rules dropped');
});

test('purge: :where()/:not() conditions neither keep nor drop a dark: rule', () => {
  const css = read('santy-next.css');
  const used = purgeCore.purge({ css, content: ['<b class="dark:background-gray-900">'], minifyOutput: false }).css;
  assert((used.match(/dark\\:background-gray-900/g) || []).length === 2, 'both dark: rules should survive when used');
  assert(!used.includes('dark\\:background-red-500'), 'unused dark: rules survived');
});

// ── Build-time generator (lib/generate.js) ─────────────────────────────────
const gen = require(path.join(ROOT, 'lib', 'generate.js'));

test('JIT engine loads in Node and generates arbitrary values', () => {
  const jit = require(path.join(ROOT, 'santy-jit.js'));
  assert(jit.generateRule('padding-137') === '.padding-137{padding:137px}', jit.generateRule('padding-137'));
  assert(/@media \(min-width:768px\)\{\.md\\:top-13\{top:13px\}\}/.test(jit.generateRule('md:top-13')), 'md:top-13');
  assert(jit.generateRule('not-a-class') === null, 'unknown names must generate nothing');
});

test('generate: bundle classes verbatim, arbitrary values generated, typos reported', () => {
  const html = '<div class="button button-primary padding-24 md:padding-24 padding-137 md:width-1-of-7 padding-abc">';
  const { css, stats } = gen.generate({ content: [html], minify: false });
  assert(css.includes('.button-primary') && css.includes('.padding-24'), 'bundle classes missing');
  assert(css.includes('.padding-137{padding:137px}'), 'padding-137 not generated');
  assert(css.includes('.md\\:width-1-of-7{width:14.285714%}'), 'md:width-1-of-7 not generated');
  assert(stats.generated.join() === 'md:width-1-of-7,padding-137', `generated: ${stats.generated}`);
  assert(stats.unknown.join() === 'padding-abc', `unknown: ${stats.unknown}`);
  assert(!css.includes('.card-title'), 'unused bundle rules kept');
});

test('generate: generated base rules come before the bundle\'s variants', () => {
  const { css } = gen.generate({ content: ['<div class="padding-137 md:padding-24">'], minify: false });
  const base = css.indexOf('.padding-137{'), variant = css.indexOf('.md\\:padding-24');
  assert(base > -1 && variant > -1 && base < variant, 'md:padding-24 must come after a generated padding-137 so it wins on wide screens');
});

test('generate: purge:false keeps the whole bundle and adds generated rules', () => {
  const { css } = gen.generate({ content: ['<b class="padding-137">'], purge: false, minify: false });
  assert(css.includes('.card-title') && css.includes('.padding-137{padding:137px}'), 'full bundle + generated expected');
});

test('generate: content globs and the --base option', () => {
  const os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-gen-'));
  fs.mkdirSync(path.join(tmp, 'src'));
  fs.writeFileSync(path.join(tmp, 'src', 'a.jsx'), 'const A = () => <p className={`margin-top-77 ${x ? "make-flex" : ""}`} />;');
  fs.writeFileSync(path.join(tmp, 'src', 'b.txt'), '<p class="margin-top-99">');
  const { css, stats } = gen.generate({ content: [path.join(tmp, 'src', '**', '*.{jsx,tsx}')], base: 'start', minify: false });
  assert(stats.files === 1, `expected 1 file, got ${stats.files}`);
  assert(css.includes('margin-top-77') && !css.includes('margin-top-99'), 'glob extensions not respected');
  assert(css.includes('make-flex'), 'legacy name from santy-start.css missing');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('cli generate writes a file and requires --out', () => {
  const os = require('os');
  const { execFileSync, spawnSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-gencli-'));
  fs.writeFileSync(path.join(tmp, 'index.html'), '<div class="display-flex padding-137">');
  execFileSync('node', [path.join(ROOT, 'cli.js'), 'generate', 'index.html', '--out=out/s.css'], { cwd: tmp, stdio: 'ignore' });
  const out = fs.readFileSync(path.join(tmp, 'out', 's.css'), 'utf8');
  assert(out.includes('.display-flex') && out.includes('.padding-137{padding:137px}'), 'generate output incomplete');
  assert(spawnSync('node', [path.join(ROOT, 'cli.js'), 'generate', 'index.html'], { cwd: tmp }).status === 2, 'missing --out should exit 2');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('postcss plugin generates from content and registers watch dependencies', () => {
  const src = fs.readFileSync(path.join(ROOT, 'postcss', 'index.js'), 'utf8');
  assert(/generate\(\{\s*base: baseFile/.test(src), 'postcss plugin should use the generator');
  assert(src.includes("type: 'dependency'"), 'content files should be registered as dependencies');
});

{
  const vite = require(path.join(ROOT, 'vite-plugin-santycss.js'));
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'santy-vite-'));
  fs.writeFileSync(path.join(tmp, 'index.html'), '<div class="display-flex button button-primary padding-137"></div>');
  const plugin = vite({ content: [path.join(tmp, 'index.html')] });
  plugin.configResolved({ command: 'build', logger: { info() {}, warn() {} } });
  const next = path.join(DIST, 'santy-next.css');
  const ctx = { resolve: async id => ({ id: id === 'santycss/css/next' ? next : path.join(tmp, 'mine.css') }) };
  pending.push(Promise.all([
    plugin.resolveId.call(ctx, 'santycss/css/next', 'main.js', {}),
    plugin.resolveId.call(ctx, './santy-overrides.css', 'main.js', {}),
  ]).then(([santyId, userId]) => {
    test('vite plugin resolves santycss/css/next to a purged virtual module', () => {
      assert(santyId && santyId.endsWith('santy-next.css'), `not intercepted: ${santyId}`);
      const out = plugin.load(santyId);
      assert(out.includes('.button-primary') && out.includes('.display-flex'), 'used classes missing');
      assert(out.includes('.padding-137{padding:137px}'), 'arbitrary value not generated');
      assert(out.length < 30000, `not purged: ${out.length} bytes`);
    });
    test('vite plugin leaves the user\'s own stylesheets alone', () => assert(userId === null, `intercepted ${userId}`));
    fs.rmSync(tmp, { recursive: true, force: true });
  }));
}

const migrateTw = require(path.join(ROOT, 'migrate.js'));
function twConvert(src) { migrateTw.setSource('tailwind'); return migrateTw.convertContent(src).result; }

test('migrate tailwind: variants, white/black, space-y', () => {
  const out = twConvert('<div class="hover:bg-indigo-700 md:p-8 dark:bg-slate-800 text-white space-y-1">');
  assert(out.includes('on-hover:background-indigo-700'), out);
  assert(out.includes('md:padding-32') && out.includes('dark:background-slate-800'), out);
  assert(out.includes('color-white') && out.includes('space-y-4') && !out.includes('gap-y'), out);
});

test('migrate tailwind: className template literals and cn()/cva() strings', () => {
  const out = twConvert("<div className={`flex p-6 ${on ? 'ring-2 bg-white' : 'hidden'}`} />\nconst v = cva('items-center', { variants: { a: { b: 'px-4' } } });\nconst t = 'Click here to continue';");
  assert(out.includes('`display-flex padding-24 ${on ?'), out);
  assert(out.includes("'ring-2 background-white'") && out.includes("'display-none'"), out);
  assert(out.includes("cva('align-center'") && out.includes("'padding-x-16'"), out);
  assert(out.includes("'Click here to continue'"), 'plain strings must not change');
});

test('migrate tailwind: converts each string once (no gap-16 → gap-64)', () => {
  const out = twConvert('<a className={cn("gap-4", x)} />');
  assert(out.includes('"gap-16"') && !out.includes('gap-64'), out);
});

test('migrate tailwind: refuses to run without a path', () => {
  const err = console.error; console.error = () => {};
  try { assert(migrateTw.main(['--from=tailwind']) === 2, 'should exit 2 with no path'); }
  finally { console.error = err; }
});

test('migrate tailwind: skips files that already use SantyCSS names', () => {
  const os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-mig-'));
  const f = path.join(tmp, 'a.html');
  const src = '<div class="display-flex padding-24 gap-4 background-white">';
  fs.writeFileSync(f, src);
  const log = console.log; console.log = () => {};
  try { migrateTw.main(['--from=tailwind', f, '--write']); } finally { console.log = log; }
  assert(fs.readFileSync(f, 'utf8') === src, 'already-SantyCSS file was rewritten');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('cli init starter loads santy-next.css and uses only classes it ships', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-init-'));
  execFileSync('node', [path.join(ROOT, 'cli.js'), 'init', tmp]);
  const html = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
  assert(html.includes('/dist/santy-next.css'), 'starter should load santy-next.css');
  const next = aliases.selectorClasses(read('santy-next.css'));
  const used = [...html.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)).filter(Boolean);
  const unknown = used.filter(c => !next.has(c));
  assert(unknown.length === 0, `unknown classes: ${unknown.join(' ')}`);
  fs.rmSync(tmp, { recursive: true, force: true });
});

// ── v2.12: the migrator on a whole Tailwind project ─────────────────────────
const jitEngine = require(path.join(ROOT, 'santy-jit.js'));

test('JIT: variants chain (dark + hover, md + before, important, group, peer)', () => {
  const r = c => jitEngine.generateRule(c);
  assert(r('dark:on-hover:background-gray-700').includes('.dark\\:on-hover\\:background-gray-700:hover{background-color:#374151}'), r('dark:on-hover:background-gray-700'));
  assert(r('md:before:width-1-of-2') === "@media (min-width:768px){.md\\:before\\:width-1-of-2::before{content:'';width:50%}}", r('md:before:width-1-of-2'));
  assert(r('important:display-flex').includes('display:flex !important'), r('important:display-flex'));
  assert(r('group-hover:color-white').startsWith('.group:hover .group-hover\\:color-white'), r('group-hover:color-white'));
  assert(r('peer-focus:scale-90').startsWith('.peer:focus ~ .peer-focus\\:scale-90'), r('peer-focus:scale-90'));
  assert(r('dark:dark:padding-4') === null && r('on-nope:padding-4') === null, 'unknown or repeated variants are refused');
});

test('JIT: arbitrary values, arbitrary variants, alpha colours and child utilities', () => {
  const r = c => jitEngine.generateRule(c);
  assert(r('width-[calc(100%-32px)]').includes('width:calc(100% - 32px)'), r('width-[calc(100%-32px)]'));
  assert(r('color-[#2e026d]').includes('color:#2e026d'), r('color-[#2e026d]'));
  assert(r('background-white/10').includes('color-mix(in srgb,#fff 10%,transparent)'), r('background-white/10'));
  assert(r('[&>li]:padding-4').startsWith('.\\[\\&\\>li\\]\\:padding-4>li{'), r('[&>li]:padding-4'));
  assert(r('data-[state=open]:display-block').includes('[data-state="open"]{display:block}'), r('data-[state=open]:display-block'));
  assert(r('space-y-16') === ':where(.space-y-16>:not(:last-child)){margin-block-end:16px}', r('space-y-16'));
  assert(r('background-neutral-950').includes('#0a0a0a'), 'neutral palette and 950 shades');
  assert(r('constructor') === null && r('color-toString') === null, 'object prototype names are not classes');
});

test('generate: any bundle class takes any variant (lookup into the bundle)', () => {
  const { generate } = require(path.join(ROOT, 'lib', 'generate.js'));
  const { css, stats } = generate({ content: ['<div class="dark:on-hover:shadow-md md:before:inset-0 on-disabled:pointer-events-none">'], minify: false });
  ['dark:on-hover:shadow-md', 'md:before:inset-0', 'on-disabled:pointer-events-none'].forEach(c =>
    assert(stats.generated.includes(c), `${c} not generated: ${stats.generated}`));
  assert(css.includes('box-shadow: var(--santy-shadow-md)'), 'bundle declarations reused');
});

test('migrate tailwind: a whole project converts ≥95% and leaves non-classes alone', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const fixture = path.join(ROOT, 'test', 'fixtures', 'tailwind-project');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-twproj-'));
  fs.cpSync(fixture, tmp, { recursive: true });
  // Coverage, measured on the untouched files.
  const files = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (!f.endsWith('.json')) files.push(f); } })(tmp);
  migrateTw.setSource('tailwind'); migrateTw.setTailwindVersion(4);
  let ok = 0, total = 0;
  for (const f of files) {
    const { tokens } = migrateTw.convertContent(fs.readFileSync(f, 'utf8'), { loose: /\.(tsx?|vue)$/.test(f) });
    total += tokens.length; ok += tokens.filter(t => t.ok).length;
  }
  assert(total > 300 && ok / total >= 0.95, `converted ${ok}/${total} (${(100 * ok / total).toFixed(1)}%)`);

  const log = execFileSync('node', [path.join(ROOT, 'migrate.js'), '--from=tailwind', tmp, '--write'], { encoding: 'utf8' });
  const readOut = f => fs.readFileSync(path.join(tmp, f), 'utf8');
  const html = readOut('index.html'), btn = readOut('src/components/Button.tsx'), theme = readOut('src/components/theme.ts');
  // Variants chain, ! and arbitrary values survive, Tailwind v4 scale detected from package.json.
  for (const want of ['dark:on-hover:background-neutral-700', 'peer-focus:translate-y-minus-6', 'width-[calc(100%-2rem)]',
    'md:text-size-48 md:line-height-none', '[&::-webkit-scrollbar-thumb]:background-gray-300', 'aria-[current=page]:color-blue-600',
    'background-white/80', 'gradient-to-top-right from-blue-600 via-purple-500 to-pink-500']) {
    assert(html.includes(want), `index.html lacks ${want}`);
  }
  assert(btn.includes("'display-inline-flex align-center justify-center gap-8") && btn.includes('[&_svg]:size-16'), 'cva base string');
  assert(theme.includes("base: 'position-fixed inset-x-0 top-0 z-index-50"), 'theme object strings');
  assert(theme.includes("el.classList.add('transition-opacity', 'transition-duration-300')"), 'classList calls');
  // Not classes: left exactly as they were.
  assert(btn.includes("{ display: 'inline-block', transition: 'opacity 150ms ease-in-out' }"), 'style object changed');
  assert(btn.includes("// The default button. Don't change the radius here"), 'comment changed');
  assert(btn.includes("import { cva, type VariantProps } from 'class-variance-authority';"), 'import changed');
  assert(theme.includes("align: 'center',") && theme.includes("position: 'top-right',") && theme.includes("display: 'inline-block',"), 'non-class strings changed');
  assert(/Left unchanged/.test(log) === false, `unconverted classes:\n${log}`);

  // The converted project builds: every converted class gets a rule.
  const { generate } = require(path.join(ROOT, 'lib', 'generate.js'));
  const { css, stats } = generate({ content: [tmp], minify: false });
  const converted = [html, btn, theme, readOut('src/components/Card.vue')].join('\n');
  const missing = ['position-fixed', 'dark:on-hover:background-gray-600', 'peer-[:not(:placeholder-shown)]:translate-y-minus-6',
    'space-x-8', 'max-height-[90dvh]', '[filter:blur(64px)]'].filter(c => converted.includes(c) && !css.includes('.' + jitEngine.esc(c)));
  assert(missing.length === 0, `no CSS for ${missing.join(', ')}`);
  const typos = stats.unknown.filter(c => !['opacity', 'top-left', 'top-right'].includes(c));
  assert(typos.length === 0, `generate reports unknown classes: ${typos.join(' ')}`);
  fs.rmSync(tmp, { recursive: true, force: true });
});

// ── v2.12: cascade layers ────────────────────────────────────────────────────
test('generate layer: true wraps in @layer santy after Tailwind-compatible order', () => {
  const { generate, wrapLayer } = require(path.join(ROOT, 'lib', 'generate.js'));
  const { css } = generate({ content: ['<a class="button padding-137">'], layer: true });
  assert(css.startsWith('@layer theme, base, santy, components, utilities;\n@layer santy{'), css.slice(0, 80));
  assert(css.trim().endsWith('}') && css.includes('.padding-137{padding:137px}'), 'content inside the layer');
  const named = generate({ content: ['<a class="button">'], layer: 'vendor.santy' }).css;
  assert(named.startsWith('@layer vendor.santy{'), 'a named layer has no order statement');
  assert(wrapLayer('@charset "utf-8";\n@import url(x.css);\n.a{b:c}', 'x') === '@charset "utf-8";\n@import url(x.css);\n@layer x{\n.a{b:c}\n}\n', 'charset/import stay outside');
  let threw = false; try { wrapLayer('.a{}', 'bad name;'); } catch (e) { threw = true; }
  assert(threw, 'invalid layer names are refused');
  assert(generate({ content: ['<a class="button">'] }).css.indexOf('@layer santy') < 0, 'no layer unless asked');
});

test('cli generate --layer and the Vite plugin layer option', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-layer-'));
  fs.writeFileSync(path.join(tmp, 'index.html'), '<div class="display-flex padding-137"></div>');
  execFileSync('node', [path.join(ROOT, 'cli.js'), 'generate', path.join(tmp, 'index.html'), `--out=${path.join(tmp, 'a.css')}`, '--layer']);
  execFileSync('node', [path.join(ROOT, 'cli.js'), 'generate', path.join(tmp, 'index.html'), `--out=${path.join(tmp, 'b.css')}`, '--layer=legacy']);
  assert(fs.readFileSync(path.join(tmp, 'a.css'), 'utf8').includes('@layer santy{'), '--layer');
  assert(fs.readFileSync(path.join(tmp, 'b.css'), 'utf8').startsWith('@layer legacy{'), '--layer=legacy');
  const vite = require(path.join(ROOT, 'vite-plugin-santycss.js'));
  const plugin = vite({ content: [path.join(tmp, 'index.html')], layer: true });
  plugin.configResolved({ command: 'build', logger: { info() {}, warn() {} } });
  const out = plugin.load('\0santycss:' + path.join(DIST, 'santy-next.css'));
  assert(out && out.includes('@layer santy{'), 'vite output not layered');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('stability: every class name a v2 release shipped is still shipped (STABILITY.md)', () => {
  const baseline = require(path.join(ROOT, 'scripts', 'class-baseline.js'));
  assert(baseline.load(), 'no baseline for this major: run node scripts/class-baseline.js --update');
  const gone = baseline.missing();
  const list = Object.entries(gone).map(([f, l]) => `${f}: ${l.slice(0, 10).join(' ')}`);
  assert(!list.length, 'released names removed or renamed outside a major version:\n    ' + list.join('\n    '));
  const renames = JSON.parse(fs.readFileSync(path.join(DIST, 'santy-renames.json'), 'utf8')).renames;
  const full = new Set(JSON.parse(fs.readFileSync(path.join(DIST, 'santy-classmap.json'), 'utf8')).classes);
  const dead = Object.entries(renames).filter(([o, n]) => !full.has(o) || !full.has(n));
  assert(!dead.length, 'deprecated alias or its new name missing: ' + dead.slice(0, 5).join(' '));
});

test('site build keeps every public URL (site/ + framework files → one tree)', () => {
  const os = require('os');
  const { execFileSync } = require('child_process');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-site-'));
  execFileSync('node', [path.join(ROOT, 'scripts', 'build-site.js'), out], { stdio: 'ignore' });
  for (const f of ['index.html', 'docs.html', 'sitemap.xml', 'robots.txt', 'santy.css', 'santy-jit.js',
    'santycss.context.md', 'dist/santy-next.css', 'school/index.html', 'examples/dashboard.html', 'assest/santy_css.png']) {
    assert(fs.existsSync(path.join(out, f)), 'site build is missing /' + f);
  }
  fs.rmSync(out, { recursive: true, force: true });
});

// ── Report ───────────────────────────────────────────────────────────────────
// Async checks (the Vite plugin's resolveId) push a promise to `pending`.
Promise.all(pending).catch(e => { failed++; fails.push(`✗ async test crashed\n    ${e.stack}`); }).then(() => {
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) {
    console.log('\n' + fails.join('\n'));
    process.exit(1);
  }
  console.log('✅ All tests passed');
});
