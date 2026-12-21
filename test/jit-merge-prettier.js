#!/usr/bin/env node
/**
 * JIT safety and ordering, cn() conflict groups, the sorter and the Prettier
 * plugin (v2.13 fixes for AUDIT-2.12 P0 #8, P0 #9 and the JIT/merge/Prettier
 * findings).
 *
 *   node test/jit-merge-prettier.js
 *
 * Prettier and Playwright are optional: their checks are skipped, with a
 * message, when the package can't be required.
 */
'use strict';

const path = require('path');
const ROOT = path.join(__dirname, '..');

const jit = require(path.join(ROOT, 'santy-jit.js'));
const cn = require(path.join(ROOT, 'packages', 'merge', 'santy-merge.js'));
const { sortClasses } = require(path.join(ROOT, 'packages', 'sort', 'santy-sort.js'));
const plugin = require(path.join(ROOT, 'packages', 'prettier', 'index.js'));

let passed = 0, failed = 0;
const queue = [];
function test(name, fn) { queue.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function eq(got, want, label) {
  assert(got === want, `${label || ''}\n      got:  ${JSON.stringify(got)}\n      want: ${JSON.stringify(want)}`);
}
function optional(id) { try { return require(id); } catch (e) { return null; } }

// ── JIT: injection payloads produce nothing ─────────────────────────────────
test('JIT rejects class names that break out of their rule (P0 #8)', () => {
  const payloads = [
    'width-[1px/*]', 'padding-[1px*/]', 'font-[x\\]', 'content-[\'a]', 'content-["a]',
    'width-[calc(100%-1px]', 'width-[1px)]', 'width-[a]b]', 'width-[1px<style>]',
    '[&,_body]:make-hidden', '[&,_body]:display-none', 'group-[.a,body]:display-none',
    'peer-[.a,body]:display-none', 'has-[*),body,:is(*]:display-none', '[&_{}]:display-none',
    'mask-image-[url(https://x)]', 'mask-image-[URL(https://x)]', 'background-[url(https://x)]',
    'background-size-[url(x)]', 'mask-image-[image-set("https://x"_1x)]', 'width-[expression(alert(1))]',
    'font-[@import_x]', '[color:red;background:blue]', '[background:url(x)]', '[color:red/*]',
    'color-[rgb(0,0,0)/*x)]', 'width-[1px\n]', 'color-[red\\]',
  ];
  for (const p of payloads) eq(jit.generateRule(p), null, p);
});

test('JIT still builds legitimate arbitrary values and selectors', () => {
  const want = {
    'width-[calc(100%-32px)]': 'width:calc(100% - 32px)',
    'width-[min(100%,20px)]': 'width:min(100%,20px)',
    "content-['a']": "content:'a'",
    'grid-cols-[1fr_2fr]': 'grid-template-columns:1fr 2fr',
    'background-[linear-gradient(red,blue)]': 'background-image:linear-gradient(red,blue)',
    'color-[rgb(1,2,3)]': 'color:rgb(1,2,3)',
    '[scrollbar-width:none]': 'scrollbar-width:none',
    '[&>li]:padding-4': '>li{padding:4px}',
    'has-[:checked]:padding-4': ':has(:checked){padding:4px}',
    'has-[.a,.b]:padding-4': ':has(.a,.b){padding:4px}',
    'group-[:is(.a,.b)]:padding-4': '.group:is(.a,.b) ',
    'data-[state=open]:display-block': '[data-state="open"]{display:block}',
  };
  for (const [cls, frag] of Object.entries(want)) {
    const r = jit.generateRule(cls);
    assert(r && r.includes(frag), `${cls} → ${r} (expected to contain ${frag})`);
  }
});

test('JIT: every generated rule is one complete rule (insertRule-safe)', () => {
  const r = jit.generateRules('dark:on-hover:padding-4');
  eq(r.rules.length, 2, 'dark: emits two rules');
  for (const rule of r.rules) {
    let depth = 0;
    for (const c of rule) { if (c === '{') depth++; else if (c === '}') depth--; assert(depth >= 0, rule); }
    eq(depth, 0, rule);
    assert(rule.endsWith('}'), rule);
  }
  eq(jit.generateRule('dark:padding-4'), jit.generateRules('dark:padding-4').rules.join(''), 'generateRule joins generateRules');
});

test('JIT: cascade buckets order base < state < breakpoints ascending', () => {
  const b = c => jit.generateRules(c).bucket;
  const order = ['padding-24', 'on-hover:padding-8', 'sm:padding-1', 'sm:on-hover:padding-1',
    'md:padding-8', 'md:on-hover:padding-8', 'lg:padding-99', 'xl:padding-1', 'xxl:padding-1',
    'max-xl:padding-1', 'max-sm:padding-1', 'print:padding-1'];
  eq(b('dark:padding-8'), b('on-hover:padding-8'), 'dark: sits with the state variants');
  for (let i = 1; i < order.length; i++) {
    assert(b(order[i - 1]) < b(order[i]), `${order[i - 1]} (${b(order[i - 1])}) should sort before ${order[i]} (${b(order[i])})`);
  }
});

// ── cn() ────────────────────────────────────────────────────────────────────
test('cn(): conflict groups', () => {
  const cases = [
    [['justify-center', 'justify-items-center'], 'justify-center justify-items-center'],
    [['justify-between', 'justify-self-end'], 'justify-between justify-self-end'],
    [['justify-center', 'justify-end'], 'justify-end'],
    [['z-10', 'z-index-20'], 'z-index-20'],
    [['layer-1', 'z-index-2', 'z-3'], 'z-3'],
    [['z-index-base', 'z-10'], 'z-10'],
    [['layer-base', 'z-10'], 'layer-base z-10'],
    [['padding-24', 'padding-[13px]'], 'padding-[13px]'],
    [['padding-[13px]', 'padding-24'], 'padding-24'],
    [['md:padding-8', 'md:padding-[3px]'], 'md:padding-[3px]'],
    [['width-[10px]', 'width-full'], 'width-full'],
    [['[scrollbar-width:none]', '[scrollbar-width:thin]'], '[scrollbar-width:thin]'],
    [['add-padding-x-8', 'add-padding-24'], 'add-padding-24'],
    [['padding-x-24', 'padding-8'], 'padding-8'],
    [['padding-8', 'padding-x-24'], 'padding-8 padding-x-24'],
    [['padding-left-4', 'padding-x-8'], 'padding-x-8'],
    [['padding-start-8', 'add-padding-start-4'], 'add-padding-start-4'],
    [['margin-top-4', 'margin-8'], 'margin-8'],
    [['margin-x-4', 'margin-left-2'], 'margin-x-4 margin-left-2'],
    [['border-top-2', 'border-4'], 'border-4'],
    [['radius-top-8', 'radius-4'], 'radius-4'],
    [['top-4', 'inset-0'], 'inset-0'],
    [['gap-x-4', 'gap-8'], 'gap-8'],
    [['overflow-x-auto', 'overflow-hidden'], 'overflow-hidden'],
    [['overflow-hidden', 'overflow-x-auto'], 'overflow-hidden overflow-x-auto'],
    [['shadow', 'shadow-none'], 'shadow-none'],
    [['display-flex', 'display-table'], 'display-table'],
    [['background-red-500', 'background-cover'], 'background-red-500 background-cover'],
    [['background-red-500', 'background-size-[10px]'], 'background-red-500 background-size-[10px]'],
    [['background-red-500', 'background-[#fff]'], 'background-[#fff]'],
    [['align-center', 'align-self-center'], 'align-center align-self-center'],
    [['text-weight-700', 'text-bold'], 'text-bold'],
    [['md:padding-x-4', 'md:padding-2', 'padding-x-1'], 'md:padding-2 padding-x-1'],
    [['__proto__', '__proto__'], '__proto__'],
    [['constructor', 'toString'], 'constructor toString'],
  ];
  for (const [input, want] of cases) eq(cn(...input), want, `cn(${input.join(', ')})`);
});

// ── sortClasses ─────────────────────────────────────────────────────────────
test('sortClasses: arbitrary values and every z spelling sort with their family', () => {
  eq(sortClasses('padding-[13px] make-flex z-index-10 color-red-500'), 'make-flex z-index-10 padding-[13px] color-red-500');
  eq(sortClasses('width-[calc(100%-1px)] display-flex'), 'display-flex width-[calc(100%-1px)]', 'brackets are not code');
  eq(sortClasses('width-[${w}] padding-8 make-flex'), 'width-[${w}] padding-8 make-flex', 'placeholder inside brackets');
  eq(sortClasses('text-${a} padding-8 make-flex'), 'text-${a} padding-8 make-flex');
});

// ── Prettier plugin: template literals (P0 #9) ──────────────────────────────
test('prettier plugin: sortQuasi keeps interpolation edges and whitespace', () => {
  const q = plugin.sortQuasi;
  assert(typeof q === 'function', 'plugin does not export sortQuasi');
  eq(q('make-flex ', false, true), 'make-flex ', '`make-flex ${cls}`');
  eq(q('padding-8 text-', false, true), 'padding-8 text-', '`padding-8 text-${size}`');
  eq(q(' padding-8 make-flex', true, false), ' make-flex padding-8', '`btn ${x} padding-8 make-flex`');
  eq(q('-active padding-8 make-flex ', true, true), '-active make-flex padding-8 ', 'glued first word stays first');
  eq(q('padding-8 make-flex', false, false), 'make-flex padding-8', 'no interpolation');
  eq(q('\n  padding-8\n  make-flex\n', false, false), '\n  make-flex\n  padding-8\n', 'newlines and indentation kept');
  eq(q('padding-8 make-flex\\n', false, false), 'padding-8 make-flex\\n', 'escapes left alone');
});

test('prettier plugin: transform() on a hand-built AST', () => {
  const tl = (raws) => ({ type: 'TemplateLiteral', quasis: raws.map(r => ({ type: 'TemplateElement', value: { raw: r, cooked: r } })), expressions: raws.slice(1).map(() => ({ type: 'Identifier', name: 'x' })) });
  const call = { type: 'CallExpression', callee: { type: 'Identifier', name: 'cn' }, arguments: [tl(['make-flex ', '']), tl(['padding-8 text-', '']), tl(['padding-8 make-flex'])] };
  plugin.transform({ type: 'Program', body: [call] });
  eq(call.arguments.map(a => a.quasis.map(q => q.value.raw).join('${x}')).join(' | '),
    'make-flex ${x} | padding-8 text-${x} | make-flex padding-8');
  // Bound attributes are expressions: never sorted as words.
  const attrs = [
    { kind: 'attribute', name: 'class', value: 'padding-8 make-flex' },
    { type: 'attribute', name: 'class', value: 'padding-8 make-flex' },
    { kind: 'attribute', name: ':class', value: "a ? 'z-10 position-relative' : ''" },
    { type: 'attribute', name: 'v-bind:class', value: "a ? 'z-10 position-relative' : ''" },
    { kind: 'attribute', name: '[ngClass]', value: "a ? 'z-10 position-relative' : ''" },
  ];
  plugin.transform({ type: 'root', children: attrs });
  eq(attrs.map(a => a.value).join(' | '),
    "make-flex padding-8 | make-flex padding-8 | a ? 'z-10 position-relative' : '' | a ? 'z-10 position-relative' : '' | a ? 'z-10 position-relative' : ''");
});

test('prettier plugin: real Prettier run (if installed)', async () => {
  const prettier = optional('prettier');
  if (!prettier) return 'skip: prettier is not installed';
  if (!plugin.parsers.babel || !plugin.parsers.html) return 'skip: plugin could not load Prettier parsers';
  const fmt = (src, parser) => Promise.resolve(prettier.format(src, { parser, plugins: [plugin] })).then(s => s.trim());
  const cases = [
    ['babel', 'const a = <div className={`make-flex ${cls}`} />;', 'const a = <div className={`make-flex ${cls}`} />;'],
    ['babel', 'const a = <div className={`padding-8 text-${size}`} />;', 'const a = <div className={`padding-8 text-${size}`} />;'],
    ['babel', 'const a = cn(`btn ${x} padding-8 make-flex`);', 'const a = cn(`btn ${x} make-flex padding-8`);'],
    ['babel', 'const a = <div className="padding-8 make-flex btn" />;', 'const a = <div className="btn make-flex padding-8" />;'],
    ['html', '<div class="padding-8 make-flex btn"></div>', '<div class="btn make-flex padding-8"></div>'],
  ];
  for (const [parser, src, want] of cases) eq(await fmt(src, parser), want, `${parser} (Prettier ${prettier.version})`);
  const vue = await fmt('<template><div :class="active ? \'z-10 position-relative\' : \'\'" class="padding-8 make-flex"></div></template>', 'vue');
  assert(vue.includes(':class="active ? \'z-10 position-relative\' : \'\'"'), `vue :class changed:\n${vue}`);
  assert(vue.includes('class="make-flex padding-8"'), `vue class not sorted:\n${vue}`);
  return `Prettier ${prettier.version}`;
});

// ── JIT in a browser: ordering, performance, isolation ──────────────────────
test('JIT in Chromium: breakpoint order, 4,000 classes, bad rules isolated (if Playwright)', async () => {
  const pw = optional('playwright');
  if (!pw) return 'skip: playwright is not installed';
  let browser;
  try { browser = await pw.chromium.launch(); } catch (e) { return 'skip: chromium could not launch (' + e.message.split('\n')[0] + ')'; }
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    await page.setContent('<!doctype html><html><head></head><body>' +
      '<div id="a" class="md:padding-8 padding-24"></div>' +
      '<div id="b" class="lg:padding-99 md:padding-137"></div>' +
      '<div id="c" class="on-hover:padding-3 padding-5"></div>' +
      '<div id="d" class="width-[1px/*] [&,_body]:display-none padding-7"></div>' +
      '<div id="e"></div></body></html>');
    await page.addScriptTag({ path: path.join(ROOT, 'santy-jit.js') });
    const pad = id => page.evaluate(i => getComputedStyle(document.getElementById(i)).paddingTop, id);
    eq(await pad('a'), '8px', 'md:padding-8 beats padding-24 at 1200px');
    eq(await pad('b'), '99px', 'lg: beats md: at 1200px');
    eq(await pad('c'), '5px', 'base applies when not hovered');
    eq(await pad('d'), '7px', 'rules after a rejected class still apply');
    eq(await page.evaluate(() => getComputedStyle(document.body).display), 'block', 'body not hidden');
    const r = await page.evaluate(async () => {
      const e = document.getElementById('e');
      const t0 = performance.now();
      let h = '';
      for (let i = 0; i < 4000; i++) h += '<span class="padding-' + (i + 1000) + '"></span>';
      e.innerHTML = h;
      await new Promise(res => setTimeout(res, 0));
      const last = getComputedStyle(e.lastChild).paddingTop;
      return { ms: performance.now() - t0, last };
    });
    eq(r.last, '4999px', 'last generated class applies');
    assert(r.ms < 1000, `4,000 classes took ${Math.round(r.ms)} ms`);
    // Added later in the page: md: must still win over a base class added after it.
    await page.evaluate(() => { const d = document.createElement('div'); d.id = 'f'; d.className = 'md:padding-11'; document.body.appendChild(d); });
    await page.waitForTimeout(20);
    await page.evaluate(() => { document.getElementById('f').classList.add('padding-13'); });
    await page.waitForTimeout(20);
    eq(await pad('f'), '11px', 'base class injected after md: still loses');
    return `4,000 classes in ${Math.round(r.ms)} ms`;
  } finally {
    await browser.close();
  }
});

(async () => {
  for (const [name, fn] of queue) {
    try {
      const note = await fn();
      if (typeof note === 'string' && note.startsWith('skip:')) { console.log(`  - ${name} (${note})`); continue; }
      passed++;
      console.log(`  ✓ ${name}${note ? ` (${note})` : ''}`);
    } catch (e) {
      failed++;
      console.log(`  ✗ ${name}\n      ${e.message}`);
    }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
