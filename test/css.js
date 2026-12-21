#!/usr/bin/env node
/**
 * CSS output checks (v2.13). Standalone: `node build.js && node test/css.js`.
 * Exits 1 on any failure and prints "N passed, M failed".
 *
 * Parse check: if `lightningcss` can be required (CI: `npm i -D lightningcss`),
 * every dist/*.css is parsed and any warning fails the run (a warning means a
 * browser drops that rule or declaration). Without it the parse check is
 * skipped with a message; everything else still runs.
 *
 * "Current utility" (the santy-next completeness check) is defined as:
 *   every class selector in dist/santy-core.css or dist/santy-animations.css
 *   (the two utility bundles), that has no variant prefix (no ":" in the name)
 *   and is not a key of dist/santy-classmap.json "deprecated" (a pre-2.10
 *   alias). Components (classic, Persimmon, extended), the Bootstrap grid,
 *   themes and email classes are not utilities. Each current utility must be a
 *   class in dist/santy-next.css.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { selectorClasses } = require('../lib/aliases');
const { minifyCSS } = require('../lib/minify-css');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = f => fs.readFileSync(path.join(DIST, f), 'utf8');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n      ${e.message}`); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }

const cssFiles = fs.readdirSync(DIST).filter(f => f.endsWith('.css')).sort();

// ── 1. Every bundle parses without warnings ──────────────────────────────────
let lightning = null;
try { lightning = require('lightningcss'); } catch (e) { /* optional */ }
if (!lightning) {
  console.log('  - skipped parse check: lightningcss is not installed (npm i -D lightningcss)');
} else {
  for (const f of cssFiles) {
    test(`${f} parses with zero lightningcss warnings`, () => {
      const r = lightning.transform({
        filename: f, code: fs.readFileSync(path.join(DIST, f)), minify: false, errorRecovery: true,
        targets: { chrome: 100 << 16, firefox: 98 << 16, safari: (15 << 16) | (4 << 8) },
      });
      const w = r.warnings;
      assert(w.length === 0, `${w.length} warning(s), e.g. line ${w[0] && w[0].loc.line}: ${w[0] && w[0].message}`);
    });
  }
}

// ── 2. Structural checks on every bundle ─────────────────────────────────────
function splitTop(sel) {
  const out = []; let d = 0, cur = '';
  for (const ch of sel) {
    if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--;
    if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(s => s.trim());
}
// Rough rule walker: yields [selector, body] for leaf rules.
function* rules(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
  const re = /([^{};]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(body))) yield [m[1].trim(), m[2]];
}
// Bundles meant to work on their own; the others are add-ons to santy-core.
const STANDALONE = new Set(['santy.css', 'santy.min.css', 'santy-start.css', 'santy-next.css', 'santy-next.min.css',
  'santy-core.css', 'santy-components.css', 'santy-animations.css', 'santy-ui.css']);
const RISKY = /:(?:popover-open|user-invalid|user-valid|state\(|has\()/;

for (const f of cssFiles.filter(f => f !== 'santy-icons.css')) {
  const css = read(f);
  test(`${f}: no selector list mixes in a pseudo-class older browsers drop`, () => {
    const bad = [];
    for (const [sel] of rules(css)) {
      if (sel.startsWith('@') || /^(from|to|\d)/.test(sel)) continue;
      const parts = splitTop(sel);
      // Only a MIX matters: if every selector in the list needs the same new
      // pseudo-class, an old browser loses nothing it could have matched.
      const risky = parts.map(p => RISKY.test(p.replace(/:(?:is|where)\((?:[^()]|\([^()]*\))*\)/g, '')));
      if (risky.some(Boolean) && !risky.every(Boolean)) bad.push(sel);
    }
    assert(bad.length === 0, `${bad.length}: ${bad.slice(0, 3).join(' | ')}`);
  });
  test(`${f}: each @keyframes defined once${STANDALONE.has(f) ? ' and every animation name defined' : ''}`, () => {
    const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]);
    const dup = names.filter((n, i) => names.indexOf(n) !== i);
    assert(dup.length === 0, `duplicate keyframes: ${[...new Set(dup)].join(', ')}`);
    if (!STANDALONE.has(f)) return; // add-on modules borrow the core's keyframes
    const defined = new Set(names);
    const missing = new Set();
    for (const m of css.matchAll(/animation(?:-name)?\s*:\s*([^;}]+)/g)) {
      for (const tok of m[1].split(/[\s,]+/)) {
        if (/^santy-[\w-]+$/.test(tok) && !defined.has(tok)) missing.add(tok);
      }
    }
    assert(missing.size === 0, `undefined keyframes: ${[...missing].join(', ')}`);
  });
  test(`${f}: no invalid declarations (min-width:none, container-type:block-size)`, () => {
    assert(!/min-width:\s*none/.test(css), 'min-width: none');
    assert(!/container-type:\s*block-size/.test(css), 'container-type: block-size');
  });
}

// ── 3. Specific audit regressions ────────────────────────────────────────────
const HOVER_ANIMS = ['bounce', 'pulse', 'shake-x', 'rubber-band', 'tada', 'wobble', 'swing', 'heartbeat',
  'spin-once', 'flip-once', 'jello', 'zoom-in', 'fade-in'];
test('the 13 on-hover:animate-* selectors keep their backslash', () => {
  for (const f of ['santy.css', 'santy-animations.css']) {
    const css = read(f);
    for (const a of HOVER_ANIMS) {
      assert(css.includes(`.on-hover\\:animate-${a}:hover`), `${f}: .on-hover\\:animate-${a}:hover missing`);
      assert(!css.includes(`.on-hover:animate-${a}:hover`), `${f}: unescaped .on-hover:animate-${a}`);
    }
  }
  const next = read('santy-next.css');
  // Grammar name where one exists; three keep animate-* because animation-spin-once
  // etc. already mean something else (a rename collision the build reports).
  for (const a of HOVER_ANIMS) {
    assert(next.includes(`.on-hover\\:animation-${a}:hover`) || next.includes(`.on-hover\\:animate-${a}:hover`), `santy-next: on-hover:animation-${a}`);
  }
});

test('modal opens through one forgiving :is() list', () => {
  for (const f of ['santy-ui.css', 'santy-next.css']) {
    const css = read(f);
    assert(css.includes('.modal:is([open], :target, :popover-open)'), `${f}: modal :is() selector missing`);
    assert(!/\.modal\[open\],\s*\.modal:target/.test(css), `${f}: old selector list still present`);
  }
});

test('santy-next ships every current utility name', () => {
  const map = JSON.parse(read('santy-classmap.json'));
  const deprecated = new Set(Object.keys(map.deprecated || {}));
  const next = selectorClasses(read('santy-next.css'));
  const current = new Set();
  for (const f of ['santy-core.css', 'santy-animations.css']) {
    for (const c of selectorClasses(read(f))) if (!c.includes(':') && !deprecated.has(c)) current.add(c);
  }
  const missing = [...current].filter(c => !next.has(c));
  assert(current.size > 3000, `only ${current.size} current utilities found`);
  assert(missing.length === 0, `${missing.length} missing, e.g. ${missing.slice(0, 10).join(' ')}`);
  for (const c of ['text-weight-600', 'z-index-modal', 'size-16', 'padding-inline-16', 'height-dvh',
    'background-blue-tint-20', 'animation-bounce', 'background-neutral-800']) {
    assert(next.has(c), `${c} missing from santy-next`);
  }
});

test('santy-next carries no deprecated alias', () => {
  const map = JSON.parse(read('santy-classmap.json'));
  const next = selectorClasses(read('santy-next.css'));
  const legacy = Object.keys(map.deprecated || {}).filter(c => next.has(c));
  assert(legacy.length === 0, `${legacy.length}: ${legacy.slice(0, 5).join(' ')}`);
});

test('emerald, sky, fuchsia and neutral families exist', () => {
  const all = selectorClasses(read('santy.css'));
  const next = selectorClasses(read('santy-next.css'));
  for (const fam of ['emerald', 'sky', 'fuchsia', 'neutral']) {
    for (const shade of [50, 500, 900]) {
      for (const p of ['color', 'background', 'border-color']) {
        assert(all.has(`${p}-${fam}-${shade}`), `santy.css: ${p}-${fam}-${shade}`);
        assert(next.has(`${p}-${fam}-${shade}`), `santy-next: ${p}-${fam}-${shade}`);
      }
    }
  }
  assert(/\.background-neutral-800\s*\{\s*background-color:\s*#262626/.test(read('santy-next.css')), 'neutral-800 value');
});

test('view-transition classes sit on :root', () => {
  for (const f of ['santy.css', 'santy-start.css', 'santy-next.css']) {
    const css = read(f);
    assert(css.includes(':root.view-transition-fade::view-transition-old(root)'), `${f}: :root form missing`);
    assert(!/\.view-transition-\w+\s+::view-transition/.test(css), `${f}: descendant form still present`);
  }
});

test('transform utilities compose (rotate keeps on hover:scale)', () => {
  const css = read('santy-next.css');
  assert(/\.rotate-45\s*\{[^}]*--santy-rotate:\s*45deg[^}]*transform:\s*var\(--santy-transform\)/.test(css), 'rotate-45');
  assert(/\.on-hover\\:scale-105:hover\s*\{[^}]*--santy-scale-x:\s*1\.05[^}]*transform:\s*var\(--santy-transform\)/.test(css), 'on-hover:scale-105');
  assert(/--santy-transform:\s*translate\(var\(--santy-translate-x/.test(css), 'base --santy-transform');
});

test('santy-next cascade: theme base, components, utilities, then tokens', () => {
  const css = read('santy-next.css');
  const focus = css.indexOf(':focus-visible { outline:');
  const eyebrow = css.indexOf('.eyebrow {');
  const button = css.indexOf('.button {');
  const outlineNone = css.indexOf('.outline-none');
  const colorUtil = css.indexOf('.color-red-500');
  const tokens = css.lastIndexOf('--santy-primary:            #cc4520');
  assert(focus > -1 && focus < outlineNone, ':focus-visible must come before outline-none');
  assert(eyebrow > -1 && eyebrow < colorUtil, '.eyebrow must come before colour utilities');
  assert(button < colorUtil, 'components before utilities');
  assert(tokens > colorUtil, 'tokens last');
  assert(!/@layer santy-base/.test(css + read('santy-start.css') + read('santy.css')), 'dead @layer scaffold still shipped');
});

test('dark mode: OS default flips Persimmon tokens and dark-only overrides', () => {
  const ui = read('santy-ui.css');
  assert(/\[data-theme="auto"\], :root:where\(:not\(\.light\):not\(\[data-theme\]\)\)/.test(ui), 'OS-default token flip');
  assert(/\[data-theme="auto"\] \.button-danger/.test(ui), 'auto .button-danger text');
  const start = read('santy-start.css');
  assert(start.includes(':is(.dark, [data-theme="dark"]) .card'), 'classic dark rules answer data-theme');
  assert(start.includes(':is(.dark-auto, [data-theme="auto"]) .card'), 'classic auto variant');
  assert(start.includes(':is(.dark, [data-theme="dark"]) {'), 'classic dark tokens');
});

test('forced-colors blocks ship with the components', () => {
  for (const f of ['santy-ui.css', 'santy-next.css', 'santy-start.css', 'santy.css']) {
    assert(read(f).includes('@media (forced-colors: active)'), `${f}: no forced-colors block`);
  }
});

test('on-mobile ends at 639.98px', () => {
  assert(read('santy.css').includes('@media (max-width: 639.98px)'), 'on-mobile query');
});

test('one meaning per class: order-first/last and backdrop-blur', () => {
  const all = read('santy.css') + read('santy-components.css');
  for (const m of all.matchAll(/\.order(?:-\w+)?-first\s*\{\s*order:\s*([-\d]+)/g)) assert(m[1] === '-9999', `order-first = ${m[1]}`);
  for (const m of all.matchAll(/\.order(?:-\w+)?-last\s*\{\s*order:\s*([-\d]+)/g)) assert(m[1] === '9999', `order-last = ${m[1]}`);
  for (const m of all.matchAll(/\.backdrop-blur\s*\{([^}]*)\}/g)) assert(/blur\(8px\)/.test(m[1]), `backdrop-blur: ${m[1]}`);
});

// ── 4. Minifier ──────────────────────────────────────────────────────────────
test('minifier keeps banners, descendant combinators, strings and escapes', () => {
  const out = minifyCSS('/*! keep me */\n/* drop */ .a  ::b , .c :hover { content: "x  ;  y"; width: calc(1px + 2px) ; }\n.md\\:x > .y { a : b !important }\n.e { }');
  assert(out.startsWith('/*! keep me */'), out);
  assert(out.includes('.a ::b,.c :hover{'), out);
  assert(out.includes('content:"x  ;  y"'), out);
  assert(out.includes('calc(1px + 2px)'), out);
  assert(out.includes('.md\\:x>.y{a:b!important}'), out);
  assert(out.includes('.e{}'), out);
  assert(!out.includes('drop'), out);
  const nextMin = read('santy-next.min.css');
  assert(nextMin.startsWith('/*! SantyCSS Next'), 'santy-next.min.css lost its banner');
  assert(nextMin.includes(':root.view-transition-fade::view-transition-old(root)'), 'view-transition selector changed by minifier');
});

// ── 5. WCAG contrast of the Persimmon tokens ─────────────────────────────────
function tokens(block) {
  const t = {};
  for (const m of block.matchAll(/--santy-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) t[m[1]] = m[2];
  return t;
}
function lum(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
{
  const theme = fs.readFileSync(path.join(ROOT, 'lib', 'ui', 'theme.css'), 'utf8');
  const light = tokens(theme.slice(theme.indexOf(':root {'), theme.indexOf('[data-theme="dark"], .dark {')));
  const dark = { ...light, ...tokens(theme.slice(theme.indexOf('[data-theme="dark"], .dark {'), theme.indexOf('@media (prefers-color-scheme: dark)'))) };
  const PAIRS = [
    ['focus ring (primary) / surface', 'primary', 'surface', 3],
    ['input border-strong / surface-raised', 'border-strong', 'surface-raised', 3],
    ['input border-strong / surface', 'border-strong', 'surface', 3],
    ['input border-strong / surface-alt', 'border-strong', 'surface-alt', 3],
    ['navbar-primary links / primary', 'primary-contrast', 'primary', 4.5],
    ['pricing-primary muted + name / primary', 'primary-contrast', 'primary', 4.5],
    ['.color-primary (primary-text) / surface', 'primary-text', 'surface', 4.5],
    ['placeholder (text-muted) / surface-raised', 'text-muted', 'surface-raised', 4.5],
    ['text-muted / surface', 'text-muted', 'surface', 4.5],
  ];
  for (const [mode, t] of [['light', light], ['dark', dark]]) {
    for (const [name, fg, bg, need] of PAIRS) {
      test(`contrast ${mode}: ${name} ≥ ${need}`, () => {
        assert(t[fg] && t[bg], `token missing: ${fg} or ${bg}`);
        const r = ratio(t[fg], t[bg]);
        assert(r >= need, `${r.toFixed(2)} < ${need}`);
      });
    }
  }
  for (const s of ['danger', 'success']) {
    test(`contrast dark: .button-${s} text (surface) / ${s} ≥ 4.5`, () => {
      const r = ratio(dark.surface, dark[s]);
      assert(r >= 4.5, `${r.toFixed(2)}`);
    });
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
