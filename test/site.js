#!/usr/bin/env node
/**
 * The website in a real browser — node test/site.js
 *
 * Builds the site into a temp folder, serves it and checks class search, the
 * CSS tab, copied code, the playground sandbox, the generator, version labels
 * and accessibility. santycss@… on jsDelivr is answered from this checkout and
 * every other outside request is blocked, so the run needs no network.
 *
 * Needs Playwright with Chromium; axe-core adds the accessibility scan. Both
 * are skipped when missing, or a failure with SANTY_REQUIRE_TOOLS=1.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const assert = require('assert');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const { version } = require('../package.json');
const tools = require('../lib/tools');
const optional = name => { try { return require(name); } catch (e) { if (process.env.SANTY_REQUIRE_TOOLS) throw e; return null; } };

const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-site-'));
process.on('exit', () => fs.rmSync(OUT, { recursive: true, force: true }));
const built = spawnSync(process.execPath, [path.join(ROOT, 'scripts/build-site.js'), OUT], { encoding: 'utf8' });
assert.strictEqual(built.status, 0, built.stderr);
const PAGES = fs.readdirSync(path.join(ROOT, 'site')).filter(f => f.endsWith('.html'));
const MAIN = ['index', 'classes', 'components', 'animations', 'icons', 'docs', 'changelog', 'webflow', 'playground', 'snippets', 'templates', 'demo', 'jit-demo', 'reference'].map(p => p + '.html');
const GUIDES = fs.readdirSync(path.join(OUT, 'guides')).map(f => `guides/${f}`);
const read = f => fs.readFileSync(path.join(OUT, f), 'utf8');

let passed = 0, failed = 0;
const plain = [], browser = [];

// ─── Files ───────────────────────────────────────────────────────────────────
plain.push(['the site has llms.txt, llms-full.txt, the registry and a sitemap that resolves', () => {
  for (const f of ['llms.txt', 'llms-full.txt', 'santycss.context.md', 'dist/santy-registry.json', 'dist/santy-tools.js']) assert.ok(fs.existsSync(path.join(OUT, f)), f);
  for (const f of ['llms.txt', 'sitemap.xml']) {
    const urls = read(f).match(/https:\/\/santycss\.com\/[^\s<)]*/g);
    assert.ok(urls.length > 5);
    for (const u of urls) assert.ok(fs.existsSync(path.join(OUT, new URL(u).pathname, new URL(u).pathname.endsWith('/') ? 'index.html' : '')), `${f}: ${u}`);
  }
}]);
plain.push(['main pages have a description, a canonical URL, a share image and the current version', () => {
  for (const p of MAIN) {
    const html = read(p);
    assert.match(html, /<meta name="description"\s+content="[^"]{40,}"/, p);
    assert.ok(html.includes(`<link rel="canonical" href="https://santycss.com/${p === 'index.html' ? '' : p}"`), `${p} canonical`);
    assert.match(html, /og:image"\s+content="https:\/\/santycss\.com\/assest\/og\.png"/, p);
    const v = [...html.matchAll(/data-stat="version">([^<]*)</g)].map(m => m[1]);
    assert.ok(v.length && v.every(x => x === version), `${p}: ${v}`);
  }
}]);
plain.push(['documentation pages load their own small stylesheet', () => {
  for (const p of [...MAIN, ...GUIDES]) {
    if (p === 'jit-demo.html') continue; // shows the runtime without a stylesheet
    const head = read(p).split('</head>')[0];
    assert.ok(!/santycss@[\d.]+\/dist\/santy\.css"/.test(head), `${p} loads all of santy.css`);
    const [, href] = head.match(/<link rel="stylesheet" href="([^"?]*css\/[\w-]+\.css)\?v=\w{8}">/) || [];
    assert.ok(href, `${p} has no generated stylesheet`);
    const css = fs.readFileSync(path.join(OUT, path.dirname(p), href));
    assert.ok(css.length > 5000 && require('zlib').gzipSync(css).length < 25 * 1024, `${p}: ${css.length} bytes`);
  }
}]);
plain.push(['every page is either a documentation page or marked noindex', () => {
  const walk = d => fs.readdirSync(path.join(OUT, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []));
  const bad = walk('').filter(f => /rel="canonical"/.test(read(f)) === /<meta name="robots" content="noindex/.test(read(f).split('</head>')[0]));
  assert.deepStrictEqual(bad, []);
}]);
plain.push(['main pages have one h1, and no page links to the old GitHub organisation', () => {
  for (const p of MAIN) {
    const html = read(p).replace(/<(script|textarea|template)[\s\S]*?<\/\1>/g, '');
    assert.strictEqual((html.match(/<h1[\s>]/g) || []).length, 1, p);
    assert.ok(!/Santy-Labs/i.test(read(p)), p);
  }
}]);
plain.push(['each changelog release links to its own files', () => {
  const entries = read('changelog.html').split('<div class="timeline-entry">').slice(1);
  let links = 0;
  for (const e of entries) {
    const v = (e.match(/<h2[^>]*>v([\d.]+)/) || [])[1];
    for (const m of e.matchAll(/href="https:\/\/cdn\.jsdelivr\.net\/npm\/santycss@([\d.]+)\//g)) { links++; assert.strictEqual(m[1], v); }
  }
  assert.ok(links > 3);
  assert.ok(entries[0].includes(`v${version}`) && entries[0].includes('Latest'), 'the newest entry is this release');
}]);
plain.push(['pages use no unknown class, and no old name outside a migration example', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'cli.js'), 'validate', path.join(ROOT, 'site'), '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  // The site's own chrome uses the classic button. docs.html shows a "before".
  const classic = /^(make-button|make-card)$/;
  const bad = JSON.parse(r.stdout).problems.filter(p => !classic.test(p.class) && !(/docs\.html$/.test(p.file) && /^(make-flex|add-padding-24|round-corners-12|add-shadow-md)$/.test(p.class)));
  assert.deepStrictEqual(bad.map(p => `${p.file}:${p.line} ${p.class}`), []);
}]);
plain.push(['guides: metadata, links and class names are right', () => {
  assert.ok(GUIDES.length > 15);
  const ids = {};
  const idsOf = f => ids[f] || (ids[f] = new Set([...read(f).matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
  const broken = [];
  for (const p of [...GUIDES, 'index.html', 'reference.html']) {
    const html = read(p);
    if (p.startsWith('guides/')) {
      assert.match(html, /<meta name="description" content="[^"]{40,}"/, p);
      assert.ok(html.includes(`<link rel="canonical" href="https://santycss.com/${p}"`), p);
      assert.strictEqual((html.match(/<h1/g) || []).length, 1, p);
    }
    for (const [, href] of html.replace(/<(pre|script|textarea)[\s\S]*?<\/\1>/g, '').matchAll(/href="([^"]+)"/g)) {
      if (/^(https?:|mailto:|#$)/.test(href)) continue;
      const [file, hash] = href.replace(/\?[^#]*/, '').split('#');
      const target = file ? path.join(path.dirname(p), file) : p;
      if (!fs.existsSync(path.join(OUT, target)) || (hash && !idsOf(target).has(hash))) broken.push(`${p}: ${href}`);
    }
  }
  assert.deepStrictEqual(broken, []);
  // A valid name isn't enough: the guides load santy-next.css, so the class (without
  // its variant, which the build adds) must be in that file or be a generated value.
  const usable = c => { const r = tools.validate(c); const b = tools.validate(c.split(':').pop()).bundles || []; return r.status === 'valid' && (!b.length || b.includes('next')); };
  // Class names inside the code samples. The Tailwind side of the comparison is not ours.
  const bad = require('../scripts/guides').load().flatMap(g => [...g.body.replace(/<!-- Tailwind -->[\s\S]*?<!-- SantyCSS -->/g, '').matchAll(/\sclass(?:Name)?="([^"{]*)"/g)]
    .flatMap(m => m[1].split(/\s+/)).filter(c => c && !usable(c)).map(c => `${g.name}: ${c}`));
  assert.deepStrictEqual([...new Set(bad)], []);
}]);
plain.push(['every page has the shared menu', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/site-nav.js'), '--check'], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
}]);
plain.push(['playground presets and class picker use only santy-next.css classes', () => {
  const html = read('playground.html');
  const lit = name => { const i = html.indexOf(`const ${name} = {`); return Function(`return ${html.slice(html.indexOf('{', i), html.indexOf('\n};', i) + 2)}`)(); };
  const names = [...Object.values(lit('CATS')).flat(), ...Object.values(lit('PRESETS')).flatMap(h => [...h.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)))].filter(Boolean);
  assert.ok(names.length > 300);
  assert.deepStrictEqual([...new Set(names)].filter(c => { const r = tools.validate(c); return r.status !== 'valid' || !r.bundles.includes('next'); }), []);
}]);

// ─── Browser ─────────────────────────────────────────────────────────────────
const b = (name, fn) => browser.push([name, fn]);

b('no page throws', async ({ open }) => {
  const errors = [];
  await Promise.all([...MAIN, ...GUIDES].map(async p => { const page = await open(p); errors.push(...page.errors.map(e => `${p}: ${e}`)); await page.close(); }));
  assert.deepStrictEqual(errors, []);
});

b('class reference: finds concrete names, old names, variants and CSS', async ({ open }) => {
  const page = await open('classes.html');
  const search = async q => {
    await page.fill('#class-search', q);
    await page.waitForFunction(() => document.querySelector('#lookup-results').textContent.trim().length > 0);
    await page.waitForTimeout(250);
    return page.innerText('#lookup-results');
  };
  assert.match(await search('padding-24'), /padding-24[\s\S]*24px/);
  assert.match(await search('add-padding-24'), /padding-24/);
  assert.match(await search('on-hover:shadow-lg'), /on-hover:shadow-lg[\s\S]*box-shadow/);
  assert.match(await search('font-size: 18px'), /text-size-18/);
  await page.fill('#class-search', 'zzzqqq');
  await page.waitForTimeout(400);
  assert.match(await page.innerText('#result-count'), /^(0|no)\b/i);
});

b('homepage: the CSS tab shows real rules, flags unknown classes, and copies valid CSS', async ({ open }) => {
  const page = await open('index.html');
  await page.fill('#pg-html, #html-editor, textarea >> nth=0', '<p class="padding-24 on-hover:shadow-lg paddng-24">x</p>');
  await page.getByRole('button', { name: 'CSS output' }).or(page.getByRole('tab', { name: 'CSS output' })).first().click();
  await page.waitForFunction(() => /padding: ?24px/.test(document.body.innerText));
  const text = await page.innerText('body');
  assert.ok(text.includes('.on-hover\\:shadow-lg:hover'), 'escaped selector');
  assert.ok(text.includes('paddng-24'), 'unknown class named');
  await page.getByRole('button', { name: /^copy/i }).first().click();
  const css = await page.evaluate(() => navigator.clipboard.readText());
  const rules = await page.evaluate(t => { const s = new CSSStyleSheet(); s.replaceSync(t); return [...s.cssRules].map(r => r.cssText); }, css);
  assert.ok(rules.some(r => /^\.padding-24 { padding: 24px; }/.test(r)), css.slice(0, 300));
});

b('homepage: the generator gives valid classes and names what it left out', async ({ open }) => {
  const page = await open('index.html');
  const input = page.locator('#ai-generator textarea, #ai-generator input[type=text]').first();
  await input.fill('blue card with 24px padding and a kitten video');
  await page.locator('#ai-generator button', { hasText: /generate/i }).first().click();
  await page.waitForFunction(() => /padding-24/.test(document.querySelector('#ai-generator').innerText));
  assert.match(await page.innerText('#ai-generator'), /kitten/);
});

b('homepage: quick start tabs work by keyboard, and old section links still lead somewhere', async ({ open }) => {
  const page = await open('index.html');
  await page.focus('#start-cdn-tab');
  await page.keyboard.press('ArrowRight');
  assert.strictEqual(await page.isVisible('#start-npm'), true);
  assert.strictEqual(await page.isVisible('#start-cdn'), false);
  await page.click('#start-npm .start-copy');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^npm install santycss\nnpx santycss generate/);
  const old = await open('index.html#roadmap');
  await old.waitForURL(/guides\/roadmap\.html$/);
});

b('phone width: no page scrolls sideways, and the menu opens', async ({ open }) => {
  const bad = [];
  await Promise.all(['index.html', 'reference.html', 'guides/index.html', 'guides/react.html', 'guides/ai-benchmark.html', 'examples/tutorial-dashboard.html'].map(async p => {
    const page = await open(p);
    await page.setViewportSize({ width: 375, height: 740 });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 1) bad.push(`${p}: ${wide}px`);
    if (await page.locator('.nav-hamburger').count()) {
      await page.click('.nav-hamburger');
      if (!(await page.isVisible('#main-nav a[href$="docs.html"]'))) bad.push(`${p}: menu`);
    }
    await page.close();
  }));
  assert.deepStrictEqual(bad, []);
});

b('phone width: no text on a main page runs past the screen edge', async ({ open }) => {
  const bad = [];
  // Text inside a box that scrolls is reachable, and .sr-only text and the
  // shortened CDN link on the homepage (it has a Copy button) are cut on purpose.
  const past = () => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) {
      const el = n.parentElement;
      if (!n.data.trim() || el.closest('script, style, svg, textarea, .sr-only, #cdn-code') || !el.checkVisibility({ checkVisibilityCSS: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const box = range.getBoundingClientRect();
      if (!box.width || box.right <= innerWidth + 1) continue;
      let a = el;
      while (a && !(/auto|scroll/.test(getComputedStyle(a).overflowX) && a !== document.body && a.getBoundingClientRect().right <= innerWidth + 1)) a = a.parentElement;
      if (!a) out.push(`${n.data.trim().slice(0, 40)} (${Math.round(box.right)}px)`);
    }
    return out;
  };
  await Promise.all([...MAIN, 'guides/react.html'].map(async p => {
    const page = await open(p);
    await page.setViewportSize({ width: 375, height: 740 });
    await page.waitForTimeout(200);
    bad.push(...(await page.evaluate(past)).map(x => `${p}: ${x}`));
    if (await page.evaluate(() => getComputedStyle(document.body).marginLeft) !== '0px') bad.push(`${p}: body margin`);
    await page.close();
  }));
  assert.deepStrictEqual(bad, []);
});

b('components: code samples keep their line breaks', async ({ open }) => {
  const page = await open('components.html');
  assert.ok(await page.locator('#buttons .code-block > code').evaluate(n => n.getBoundingClientRect().height) > 60);
  assert.strictEqual(await page.locator('#buttons .code-block > code').evaluate(n => getComputedStyle(n).whiteSpace), 'pre');
});

b('templates: Copy Code leaves out the noindex line', async ({ open }) => {
  const page = await open('templates.html');
  await page.click('#copy-btn-brewery');
  await page.waitForFunction(() => navigator.clipboard.readText().then(t => t.includes('Built with SantyCSS')));
  const html = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(html.includes('IRONFORGE') && !html.includes('noindex'), html.slice(0, 400));
});

b('dashboard tutorial: the page from the guide works from the CDN files', async ({ open }) => {
  const page = await open('examples/tutorial-dashboard.html');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('li')).gridTemplateColumns.startsWith('48px'));
  const cols = () => page.evaluate(() => getComputedStyle(document.querySelector('[aria-label="Key figures"]')).gridTemplateColumns.split(' ').length);
  assert.strictEqual(await cols(), 3);
  await page.setViewportSize({ width: 375, height: 740 });
  assert.strictEqual(await cols(), 1);
});

b('playground: preview code is cut off from the page, its storage and its cookies', async ({ open }) => {
  const evil = `<script>
    const out = {};
    const attempt = (k, f) => { try { f(); out[k] = 'reached'; } catch (e) { out[k] = 'blocked'; } };
    attempt('dom', () => parent.document.body);
    attempt('storage', () => localStorage.length);
    attempt('session', () => sessionStorage.length);
    attempt('parentStorage', () => parent.localStorage.length);
    attempt('cookie', () => document.cookie);
    attempt('navigate', () => { top.location.href = 'about:blank'; });
    out.popup = window.open('about:blank') ? 'reached' : 'blocked';
    parent.postMessage({ t: 'inspect', tag: '<img src=x onerror=window.pwned=1>', classes: ['"><img src=x onerror=window.pwned=1>', JSON.stringify(out)] }, '*');
  </script>`;
  const page = await open('playground.html#code=' + encodeURIComponent(Buffer.from(evil).toString('base64')));
  await page.evaluate(() => localStorage.setItem('secret', 'x'));
  await page.waitForFunction(() => document.querySelectorAll('.inspector-chip').length === 2);
  const out = JSON.parse(await page.locator('.inspector-chip').nth(1).innerText());
  assert.deepStrictEqual([...new Set(Object.values(out))], ['blocked'], JSON.stringify(out));
  assert.strictEqual(await page.evaluate(() => window.pwned), undefined, 'markup from the preview ran in the page');
  assert.strictEqual(await page.locator('#inspectorBar img').count(), 0);
  assert.strictEqual(await page.getAttribute('#previewFrame', 'sandbox'), 'allow-scripts');
});

b('playground: messages from anywhere else are ignored', async ({ open }) => {
  const page = await open('playground.html');
  const before = await page.innerText('#inspectorBar');
  await page.evaluate(() => window.postMessage({ t: 'inspect', tag: 'x', classes: ['fake'] }, '*'));
  await page.waitForTimeout(100);
  assert.strictEqual(await page.innerText('#inspectorBar'), before);
});

b('playground: preview updates, inspector works, unknown classes are counted, links round-trip', async ({ open }) => {
  const page = await open('playground.html');
  await page.fill('#codeEditor', '<p class="padding-24 paddng-24">Grüße ✓</p>');
  const p = page.frameLocator('#previewFrame').locator('p');
  await p.waitFor();
  for (let i = 0; i < 20 && await p.evaluate(n => getComputedStyle(n).paddingTop) !== '24px'; i++) await page.waitForTimeout(100);
  assert.strictEqual(await p.evaluate(n => getComputedStyle(n).paddingTop), '24px');
  await page.waitForFunction(() => /1 unknown/.test(document.getElementById('classCount').textContent));
  await p.click();
  await page.waitForFunction(() => document.querySelectorAll('.inspector-chip').length === 2);
  await page.getByRole('button', { name: 'Share' }).click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  const other = await open(url.split('/').pop());
  assert.strictEqual(await other.inputValue('#codeEditor'), '<p class="padding-24 paddng-24">Grüße ✓</p>');
});

b('playground: the keyboard can leave the editor', async ({ open }) => {
  const page = await open('playground.html');
  await page.focus('#codeEditor');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  assert.notStrictEqual(await page.evaluate(() => document.activeElement.id), 'codeEditor');
});

b('homepage: Open full playground carries the code', async ({ open }) => {
  const page = await open('index.html');
  const code = await page.inputValue('#hero-textarea');
  await Promise.all([page.waitForURL(/playground\.html#code=/), page.getByRole('button', { name: /Open full playground/ }).click()]);
  assert.strictEqual(await page.inputValue('#codeEditor'), code);
});

b('accessibility: names, labels, frame titles and contrast (axe)', async ({ open, axe }) => {
  if (!axe) return 'axe-core is not installed';
  const bad = [];
  // The swatches and the classic components show the framework's own frozen
  // 2.x colours; template thumbnails are miniature pictures of other pages.
  const SKIP = ['section#components .shadow-sm', '.tpl-card', '.tpl-thumb'];
  // icons.html draws 2,000+ copies of one card. A few stand for all of them.
  const REPEATED = ['.icon-card:nth-child(n+6)'];
  await Promise.all([...MAIN.map(p => p.replace('.html', '')), 'guides/index', 'guides/react', 'guides/ai-benchmark', 'examples/tutorial-dashboard'].map(p => p + '.html').map(async p => {
    const page = await open(p);
    await page.addScriptTag({ content: axe.source });
    await page.evaluate(repeated => repeated.forEach(x => document.querySelectorAll(x).forEach(n => n.remove())), REPEATED);
    const v = await page.evaluate(skip => window.axe.run({ exclude: skip.map(x => [x]) }, {
      iframes: false, resultTypes: ['violations'],
      runOnly: ['button-name', 'link-name', 'label', 'select-name', 'frame-title', 'image-alt', 'color-contrast', 'aria-input-field-name', 'aria-valid-attr-value', 'aria-required-children', 'duplicate-id-aria', 'scrollable-region-focusable', 'html-has-lang', 'document-title'],
    }).then(r => r.violations.flatMap(x => x.nodes.map(n => `${x.id} ${n.target.join(' ')} ${(n.any[0] || {}).message || ''}`))), SKIP);
    bad.push(...v.map(x => `${p}: ${x}`));
  }));
  assert.deepStrictEqual(bad, []);
});

b('accessibility: homepage contrast in dark mode, which follows the visitor\'s setting', async ({ open, axe }) => {
  if (!axe) return 'axe-core is not installed';
  const page = await open('index.html');
  const check = async () => {
    await page.evaluate(() => { document.documentElement.classList.add('dark-mode'); });
    await page.waitForTimeout(400);
    return page.evaluate(() => window.axe.run(document, { iframes: false, resultTypes: ['violations'], runOnly: ['color-contrast'] })
      .then(r => r.violations.flatMap(x => x.nodes.map(n => `${n.target.join(' ')} ${n.any[0].message}`))));
  };
  await page.addScriptTag({ content: axe.source });
  assert.deepStrictEqual(await check(), []);
  await page.click('#tab-css');
  await page.click('#start-npm-tab');
  assert.deepStrictEqual(await check(), []);
});

(async () => {
  const run = async (list, ctx) => {
    for (const [name, fn] of list) {
      try { const skip = await fn(ctx); if (skip) console.log(`  - skipped: ${name} (${skip})`); else passed++; } catch (e) { failed++; console.error(`  ✗ ${name}\n    ${String(e.message).split('\n').slice(0, +process.env.LINES || 20).join('\n    ')}`); }
    }
  };
  await run(plain);
  const pw = optional('playwright');
  if (!pw) console.log('  - browser checks skipped: playwright is not installed');
  else {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
    const server = http.createServer((req, res) => {
      let f = path.join(OUT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (f.endsWith(path.sep)) f += 'index.html';
      if (!f.startsWith(OUT) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', types[path.extname(f)] || 'text/plain; charset=utf-8');
      fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = `http://localhost:${server.address().port}/`;
    const chromium = await pw.chromium.launch();
    const context = await chromium.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], reducedMotion: 'reduce' });
    await context.route(/^https?:\/\/(?!localhost)/, route => {
      const m = route.request().url().match(/santycss@[^/]+\/([^?#]+)/);
      const f = m && path.join(ROOT, m[1]);
      return f && fs.existsSync(f) ? route.fulfill({ path: f, headers: { 'access-control-allow-origin': '*' } }) : route.abort();
    });
    const open = async url => {
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      page.errors = [];
      page.on('pageerror', e => page.errors.push(e.message));
      await page.goto(base + url);
      await page.waitForTimeout(300);
      return page;
    };
    await run(browser, { open, axe: optional('axe-core') });
    await chromium.close();
    server.close();
  }
  console.log(`\nSite: ${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
})();
