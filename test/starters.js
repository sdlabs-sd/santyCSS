#!/usr/bin/env node
/**
 * Every starter in examples/starters, built from the packed package.
 *
 *   node test/starters.js [name…]
 *
 * Packs santycss as npm would, installs the tarball into a copy of each
 * starter, runs its build, and opens the result in Chromium: the utilities,
 * the responsive variant, the arbitrary value, the component and the hover
 * state must all apply, and the CSS must be purged. Needs network access.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const assert = require('assert');
const { promisify } = require('util');
const run = promisify(require('child_process').execFile);

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'examples', 'starters');
const OUT = { html: '.', 'react-vite': 'dist', nextjs: 'out', 'vue-vite': 'dist', nuxt: '.output/public', sveltekit: 'build', astro: 'dist', wordpress: '.' };
const MAX_CSS = 40 * 1024;
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(OUT);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };

async function build(name, tmp, tarball) {
  const app = path.join(tmp, name);
  fs.cpSync(path.join(SRC, name), app, { recursive: true, filter: f => !/[\\/](node_modules|\.next|\.nuxt|\.output|\.svelte-kit)$/.test(f) });
  const opts = { cwd: app, maxBuffer: 1 << 26, env: { ...process.env, CI: '1', NEXT_TELEMETRY_DISABLED: '1', NUXT_TELEMETRY_DISABLED: '1', ASTRO_TELEMETRY_DISABLED: '1' } };
  await run('npm', ['install', '--no-audit', '--no-fund', tarball], opts);
  await run('npm', ['run', 'build'], opts);
  if (name === 'html') {
    const f = path.join(app, 'index.html');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/https:\/\/cdn[^"]+/, 'styles.css'));
  }
  return path.join(app, OUT[name]);
}

function cssOf(dir) {
  const files = walk(dir);
  return files.filter(f => f.endsWith('.css')).map(f => fs.readFileSync(f, 'utf8')).join('\n') +
    files.filter(f => f.endsWith('.html')).flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1])).join('\n');
}

async function look(browser, dir) {
  const server = http.createServer((req, res) => {
    let f = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
    if (f.endsWith(path.sep)) f += 'index.html';
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForSelector('article');
    const read = () => page.evaluate(() => {
      const s = q => getComputedStyle(document.querySelector(q));
      return { left: document.querySelector('h1').getBoundingClientRect().left, cards: document.querySelectorAll('article').length, padding: s('article').padding, columns: s('article:first-child').display && getComputedStyle(document.querySelector('article').parentElement).gridTemplateColumns.split(' ').length, title: s('h1').fontSize, arbitrary: s('button').marginTop, button: s('button').backgroundColor, shadow: s('article').boxShadow };
    });
    const wide = await read();
    await page.hover('article');
    await page.waitForTimeout(500);
    const hover = await read();
    await page.setViewportSize({ width: 375, height: 700 });
    const narrow = await read();
    assert.deepStrictEqual(errors, []);
    assert.strictEqual(wide.cards, 3);
    assert.ok(narrow.left >= 12, `the content keeps clear of the screen edge (${narrow.left}px)`);
    assert.strictEqual(wide.padding, '24px');
    assert.strictEqual(wide.title, '32px');
    assert.strictEqual(wide.arbitrary, '37px', 'the arbitrary value margin-top-37 is generated');
    assert.notStrictEqual(wide.button, 'rgba(0, 0, 0, 0)', 'button-primary is styled');
    assert.notStrictEqual(hover.shadow, wide.shadow, 'on-hover:shadow-lg applies');
    assert.deepStrictEqual([wide.columns, narrow.columns], [3, 1], 'three columns wide, one narrow');
  } finally { await page.close(); server.close(); }
}

async function checkPhp(dir) {
  const files = walk(dir).filter(f => f.endsWith('.php'));
  try { await run('php', ['-v']); } catch (_) {
    if (process.env.SANTY_REQUIRE_TOOLS) throw new Error('php is required');
    return ' (php not installed, syntax not checked)';
  }
  for (const f of files) await run('php', ['-l', f]);
  return '';
}

/** Starters load santy-next.css, so each class must be in it or be a generated value. */
function unusable(name) {
  const tools = require('../lib/tools');
  return walk(path.join(SRC, name)).flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/\sclass(?:Name)?="([^"{<]*)"/g)].flatMap(m => m[1].split(/\s+/)))
    .filter(c => c && (tools.validate(c).status !== 'valid' || !['next', undefined].some(b => { const l = tools.validate(c.split(':').pop()).bundles; return b ? l.includes(b) : !l.length; })));
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-starters-'));
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  let failed = 0;
  try {
    const { stdout } = await run('npm', ['pack', '--silent', '--pack-destination', tmp], { cwd: ROOT });
    const tarball = path.join(tmp, stdout.trim().split('\n').pop());
    const queue = names.slice();
    // Two at a time: framework builds are heavy.
    await Promise.all([0, 1].map(async () => {
      for (let name; (name = queue.shift());) {
        const t = Date.now();
        try {
          if (!OUT[name]) throw new Error(`no starter called ${name}`);
          assert.deepStrictEqual(unusable(name), [], 'classes santy-next.css lacks');
          const dir = await build(name, tmp, tarball);
          const css = cssOf(dir);
          for (const c of ['.padding-24', '.md\\:grid-columns-3', '.on-hover\\:shadow-lg', 'margin-top:37px']) assert.ok(css.replace(/: /g, ':').includes(c), `the CSS has ${c}`);
          assert.ok(css.length < MAX_CSS, `the CSS is purged (${css.length} bytes)`);
          const note = name === 'wordpress' ? await checkPhp(dir) : (await look(browser, dir), '');
          console.log(`  ✓ ${name}: ${(css.length / 1024).toFixed(1)} KB of CSS, ${Math.round((Date.now() - t) / 1000)}s${note}`);
        } catch (e) {
          failed++;
          console.log(`  ✗ ${name}\n${String(e.stderr || '').slice(-1500)}\n${String(e.stdout || '').slice(-800)}\n${e.message.slice(0, 600)}`);
        }
      }
    }));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(`\nStarters: ${names.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
