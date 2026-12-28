#!/usr/bin/env node
/**
 * Class registry and the tools built on it — node test/registry.js
 *
 * Registry against the shipped CSS, validator, search, style generator, the
 * validate / lookup / migrate commands, MCP server, ESLint rule, llms files,
 * and the class names our own docs and prompts teach. Run `node build.js` first.
 *
 * The ESLint checks need `eslint` (skipped when it can't be required, or a
 * failure with SANTY_REQUIRE_TOOLS=1).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'cli.js');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const tools = require('../lib/tools');
const { selectorClasses } = require('../lib/aliases');
const reg = tools.registry;
const inNext = c => { const r = tools.validate(c); return r.status === 'valid' && r.bundles.includes('next'); };
const classesIn = html => [...html.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)).filter(Boolean);

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-registry-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let n = 0;
function project(files) {
  const dir = path.join(TMP, `p${++n}`);
  fs.mkdirSync(dir);
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  return dir;
}
const cli = (args, opts) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', ...opts });

let passed = 0, failed = 0, skipped = 0;
const queue = [];
const test = (name, fn) => queue.push([name, fn]);

// ─── Registry ────────────────────────────────────────────────────────────────
test('every class in santy-next.css is in the registry, and none is invented', () => {
  const css = new Set([...selectorClasses(read('dist/santy-next.css'))].filter(c => !c.includes(':') && !/^\d/.test(c)));
  const listed = Object.entries(reg.classes).filter(([, e]) => e.bundles.split(' ').includes('next')).map(([c]) => c);
  // Empty rules in the CSS: they do nothing, so the registry doesn't offer them.
  const empty = ['layer-base', 'layer-utilities', 'layer-components', 'layer-overrides', 'on-hover'];
  assert.deepStrictEqual([...css].filter(c => !reg.classes[c] && !reg.deprecated[c] && !empty.includes(c)), []);
  for (const c of ['group', 'peer', 'dark']) assert.strictEqual(tools.validate(c).status, 'valid', c);
  assert.deepStrictEqual(listed.filter(c => !css.has(c)), []);
});
test('the registry carries the package version', () => assert.strictEqual(reg.version, require('../package.json').version));
test('every deprecated name points at a current class', () => {
  const bad = Object.entries(reg.deprecated).filter(([, to]) => to.split(' ').some(c => tools.validate(c).status !== 'valid'));
  assert.deepStrictEqual(bad, []);
});

// ─── Validator and CSS ───────────────────────────────────────────────────────
test('validate: current, variant, deprecated, classic component, wrong variant, unknown', () => {
  assert.strictEqual(tools.validate('padding-24').status, 'valid');
  assert.strictEqual(tools.validate('md:grid-columns-3').status, 'valid');
  assert.strictEqual(tools.validate('add-padding-24').replacement, 'padding-24');
  assert.strictEqual(tools.validate('md:make-flex').replacement, 'md:display-flex');
  assert.strictEqual(tools.validate('make-button').looksDifferent, true);
  assert.notStrictEqual(tools.validate('hover:shadow-lg').status, 'valid');
  assert.strictEqual(tools.validate('paddng-24').status, 'unknown');
});
test('css: the selector is escaped and the declaration is the shipped one', () => {
  assert.match(tools.css('padding-24'), /\.padding-24\s*{\s*padding:\s*24px/);
  const hover = tools.css('on-hover:shadow-lg');
  assert.ok(hover.includes('.on-hover\\:shadow-lg:hover'), hover);
  assert.match(tools.css('md:display-flex'), /@media \(min-width:\s*768px\)/);
});

// ─── Search ──────────────────────────────────────────────────────────────────
test('search: concrete names, patterns, old names, variants, CSS and typos', () => {
  const first = q => tools.search(q, 20).results[0];
  assert.strictEqual(first('padding-24').class, 'padding-24');
  assert.ok(first('padding-24').css.includes('24px'));
  assert.ok(tools.search('padding-{n}', 20).results.some(r => /^padding-\d/.test(r.class)));
  assert.strictEqual(first('make-flex').replacement, 'display-flex');
  assert.strictEqual(first('on-hover:shadow-lg').class, 'on-hover:shadow-lg');
  assert.ok(tools.search('font-size: 18px', 20).results.some(r => r.class === 'text-size-18'));
  const none = tools.search('paddng-24', 20);
  assert.ok(none.results.length || none.suggestions.length, 'a typo gets a suggestion');
});

// ─── Style generator ─────────────────────────────────────────────────────────
test('generator: the same prompt gives the same valid classes', () => {
  for (const p of ['blue card with 24px padding and rounded corners', 'three column grid with 16px gap', 'large bold centered heading', 'primary button']) {
    const a = tools.generateStyles(p);
    assert.deepStrictEqual(a, tools.generateStyles(p));
    assert.ok(a.classes, `nothing for "${p}"`);
    for (const c of a.classes.split(' ')) assert.strictEqual(tools.validate(c).status, 'valid', `${c} for "${p}"`);
  }
  assert.ok(tools.generateStyles('blue card with 24px padding').classes.split(' ').includes('padding-24'));
});
test('generator: says what it could not do', () => {
  const out = tools.generateStyles('card with 24px padding and a kitten video');
  assert.ok(out.unsupported.length, JSON.stringify(out));
});

// ─── Commands ────────────────────────────────────────────────────────────────
test('validate command: exit codes, file:line, and your own classes left alone', () => {
  const dir = project({ 'ok.html': '<p class="padding-24 my-own-thing"></p>', 'bad.html': '<p>\n<i class="add-padding-24 paddng-8"></i></p>' });
  assert.strictEqual(cli(['validate', path.join(dir, 'ok.html')]).status, 0);
  const r = cli(['validate', dir]);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /bad\.html:2/);
  assert.match(r.stdout, /padding-24/);
  assert.ok(!r.stdout.includes('my-own-thing'));
  assert.ok(Array.isArray(JSON.parse(cli(['validate', dir, '--json']).stdout).problems));
});
test('lookup command prints the CSS', () => assert.match(cli(['lookup', 'padding-24']).stdout, /padding: ?24px/));
test('migrate previews, --write applies, --check guards (as the docs say)', () => {
  const src = '<div class="make-flex add-padding-24">x</div>';
  const dir = project({ 'a.html': src });
  const file = path.join(dir, 'a.html');
  for (const args of [[], ['--diff']]) {
    assert.strictEqual(cli(['migrate', dir, ...args]).status, 0);
    assert.strictEqual(fs.readFileSync(file, 'utf8'), src, `migrate ${args} wrote to the file`);
  }
  assert.strictEqual(cli(['migrate', dir, '--check']).status, 1);
  assert.strictEqual(cli(['migrate', dir, '--write']).status, 0);
  assert.strictEqual(fs.readFileSync(file, 'utf8'), '<div class="display-flex padding-24">x</div>');
  assert.strictEqual(cli(['migrate', dir, '--check']).status, 0);
});
test('every documented migrate command that says it rewrites has --write', () => {
  const bad = [];
  for (const f of ['README.md', 'NAMING.md', 'santycss.context.md', 'site/index.html', 'site/docs.html']) {
    read(f).split('\n').forEach((l, i) => {
      const t = l.replace(/<[^>]+>/g, '');
      const m = t.match(/santycss migrate ([^#`]*)#\s*(.*)/);
      if (m && /\b(rewrite|write|apply|update)/i.test(m[2]) && !/nothing is written|preview/i.test(m[2]) && !m[1].includes('--write')) bad.push(`${f}:${i + 1} ${t.trim()}`);
    });
  }
  assert.deepStrictEqual(bad, []);
});

// ─── MCP server ──────────────────────────────────────────────────────────────
test('mcp: initialize, list and call every tool over stdio', () => {
  const calls = {
    search_classes: { query: 'padding-24' }, get_css_rule: { class: 'md:display-flex' },
    validate_classes: { classes: 'padding-24 add-margin-8 nope-1' }, generate_styles: { description: 'blue card' },
    convert_tailwind: { classes: 'flex p-6' }, get_component: { name: 'button' }, get_theme_tokens: {},
  };
  const { TOOLS } = require('../lib/mcp-server');
  assert.deepStrictEqual(Object.keys(calls).sort(), Object.keys(TOOLS).sort());
  for (const [name, t] of Object.entries(TOOLS)) for (const k of t.required || []) if (!(k in calls[name])) calls[name] = { ...Object.fromEntries((t.required || []).map(r => [r, Object.values(calls[name])[0]])) };
  const send = [
    { jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    ...Object.entries(calls).map(([name, args]) => ({ jsonrpc: '2.0', id: name, method: 'tools/call', params: { name, arguments: args } })),
    { jsonrpc: '2.0', id: 'x', method: 'nope' },
  ];
  const r = cli(['mcp'], { input: send.map(m => JSON.stringify(m)).join('\n') + '\n{bad\n' });
  const out = r.stdout.trim().split('\n').map(l => JSON.parse(l));
  const by = id => out.find(m => m.id === id);
  assert.strictEqual(by(0).result.serverInfo.version, reg.version);
  assert.strictEqual(by(1).result.tools.length, Object.keys(TOOLS).length);
  for (const name of Object.keys(calls)) assert.ok(by(name).result && !by(name).result.isError, `${name}: ${JSON.stringify(by(name))}`);
  assert.strictEqual(by('x').error.code, -32601);
  assert.ok(out.some(m => m.error && m.error.code === -32700), 'a broken line gets a parse error');
  assert.match(by('convert_tailwind').result.content[0].text, /display-flex padding-24/);
});
test('mcp component markup uses only santy-next.css classes', () => {
  const { COMPONENTS } = require('../lib/mcp-server');
  for (const [name, html] of Object.entries(COMPONENTS)) assert.deepStrictEqual(classesIn(html).filter(c => !inNext(c)), [], name);
});

// ─── What we teach ───────────────────────────────────────────────────────────
test('the prompt file teaches only names that exist, and current examples work from the CDN file', () => {
  const md = read('santycss.context.md');
  const classic = md.slice(md.indexOf('## Classic components'), md.indexOf('## Semantic theme utilities'));
  assert.ok(classic.length > 100);
  const current = md.replace(classic, '');
  assert.deepStrictEqual(classesIn(current).filter(c => !inNext(c)), []);
  assert.deepStrictEqual(classesIn(classic).filter(c => tools.validate(c).status !== 'valid'), []);
  const refs = current.slice(current.indexOf('\n## Layout'), current.indexOf('## CSS Design Tokens'));
  const bad = [];
  for (const [, block] of refs.matchAll(/```\n([\s\S]*?)```/g)) {
    const text = block.replace(/\/\*.*?\*\//g, '').replace(/\(.*?\)/g, '').replace(/{(?:color|name)}-{shade}/g, 'blue-500').replace(/{class}/g, 'color-blue-500').replace(/{n}/g, '8');
    for (const c of text.split(/\s+/)) if (/^[a-z][a-z0-9:-]*-[a-z0-9:-]+$/.test(c) && tools.validate(c).status !== 'valid') bad.push(c);
  }
  assert.deepStrictEqual(bad, []);
});
test('llms.txt and llms-full.txt come from this registry', () => {
  const { llmsTxt, llmsFullTxt } = require('../lib/llms');
  const short = llmsTxt(reg);
  assert.match(short, /^# SantyCSS\n\n> /);
  assert.ok(short.includes(reg.version));
  const full = llmsFullTxt(reg, read('santycss.context.md'));
  // Unfold the class list and compare it with the registry.
  const part = full.slice(full.indexOf('## Every class'), full.indexOf('## Variants in'));
  const names = new Set();
  for (const [, block] of part.matchAll(/```\n([\s\S]*?)\n```/g)) for (const line of block.split('\n')) {
    const m = line.match(/^(.*)\{(.*)\}$/);
    if (!m) { line.split(' ').forEach(c => names.add(c)); continue; }
    for (const r of m[2].split(', ')) { const [a, b = a] = r.split('-').map(Number); for (let i = a; i <= b; i++) names.add(m[1] + i); }
  }
  const want = Object.entries(reg.classes).filter(([, e]) => e.bundles.split(' ').includes('next')).map(([c]) => c);
  assert.deepStrictEqual(want.filter(c => !names.has(c)), []);
  assert.deepStrictEqual([...names].filter(c => !reg.classes[c]), []);
});

// ─── ESLint ──────────────────────────────────────────────────────────────────
test('eslint rule: reports and fixes old names, leaves your classes and helpers alone', () => {
  let Linter;
  try { ({ Linter } = require('eslint')); } catch (e) {
    if (process.env.SANTY_REQUIRE_TOOLS) throw e;
    const s = new Error('eslint is not installed'); s.skip = true; throw s;
  }
  const plugin = require('../packages/eslint');
  const linter = new Linter({ configType: 'flat' });
  const config = [plugin.configs.recommended, { files: ['**/*.jsx'], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } }];
  const run = code => linter.verify(code, config, 'a.jsx');
  const count = (code, k) => { const m = run(code); assert.strictEqual(m.length, k, `${code}\n${JSON.stringify(m.map(x => x.message))}`); };
  count('const a = <p className="padding-24 my-card sidebar-left md:display-flex" />;', 0);
  count('const a = <p className="add-padding-24 paddng-24" />;', 2);
  count('const a = <p className={on ? "make-flex" : "display-grid"} />;', 1);
  count('const a = cn("add-padding-8", { "make-hidden": off }, x && "display-flex");', 2);
  count('const a = <p className={`padding-${n} make-flex`} />;', 1);
  count('const a = fetch("add-padding-24");', 0);
  const fixed = linter.verifyAndFix('const a = <p className="make-flex my-card add-padding-24 make-button" />;', config, 'a.jsx');
  assert.strictEqual(fixed.output, 'const a = <p className="display-flex my-card padding-24 make-button" />;');
});

(async () => {
  for (const [name, fn] of queue) {
    try { await fn(); passed++; } catch (e) {
      if (e.skip) { skipped++; console.log(`  - skipped: ${name} (${e.message})`); } else { failed++; console.error(`  ✗ ${name}\n    ${String(e.message).split('\n').slice(0, 14).join('\n    ')}`); }
    }
  }
  console.log(`\nRegistry: ${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}`);
  process.exitCode = failed ? 1 : 0;
})();
