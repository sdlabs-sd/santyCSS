#!/usr/bin/env node
/**
 * Stamps version, file-size and class-count figures from the build output into
 * the site, so the pages can't drift from what npm actually ships.
 *
 *   node scripts/sync-site-stats.js          rewrite in place
 *   node scripts/sync-site-stats.js --check  exit 1 if any page is out of date
 *
 * Pages mark a figure with <span data-stat="KEY">…</span>; only the text inside
 * is replaced. Keys:
 *   version                  package.json version (2.9.5)
 *   classes                  every class name incl. variants (22,600+)
 *   base-classes             class names without a variant prefix (5,100+)
 *   animations               animate-* classes (150+)
 *   size:<file>              raw size of dist/<file> (or root) (430 KB)
 *   gz:<file>                gzipped size of dist/<file>    (54 KB)
 *   br:<file>                Brotli size of dist/<file>     (45 KB)
 *   bench:<setup>            share of valid classes per setup in bench/results.json
 *   built / built-gz / built-br   what `santycss generate` writes for examples/saas-landing.html
 *
 * In classes.html, the CSS column of every row that names one class comes from
 * the class registry. In README.md and santycss.context.md a figure sits between <!--stat:KEY--> and
 * <!--/stat-->.
 *
 * It also server-renders the comparison table (FULL in index.html) into
 * <tbody id="full-table-body"> so crawlers see the rows without running JS.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { generate } = require('../lib/generate');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const check = process.argv.includes('--check');

const { version } = require(path.join(ROOT, 'package.json'));
const classmap = require(path.join(DIST, 'santy-classmap.json'));
const deprecated = classmap.deprecated || {};
const current = classmap.classes.filter((c) => !Object.prototype.hasOwnProperty.call(deprecated, c.slice(c.lastIndexOf(':') + 1)));

const fmt = (bytes) => bytes >= 1024 * 1024
  ? `${(bytes / 1024 / 1024).toFixed(2)} MB`
  : `${Math.round(bytes / 1024)} KB`;
// Round down so "5,100+" stays true as the count grows.
const floorPlus = (n, step) => `${(Math.floor(n / step) * step).toLocaleString('en-US')}+`;

const sizes = {};
const fileSize = (name, kind) => {
  if (!sizes[name]) {
    // dist/ first; santy-jit.js only ships at the package root.
    const file = fs.existsSync(path.join(DIST, name)) ? path.join(DIST, name) : path.join(ROOT, name);
    const buf = fs.readFileSync(file);
    sizes[name] = { raw: buf.length, gz: zlib.gzipSync(buf, { level: 9 }).length, br: zlib.brotliCompressSync(buf).length };
  }
  return fmt(sizes[name][kind]);
};

// What the build step writes for one real page, the SaaS landing example.
let built;
const builtSize = (kind) => {
  if (!built) {
    const { css } = generate({ content: [path.join(ROOT, 'site', 'examples', 'saas-landing.html')], minify: true });
    const buf = Buffer.from(css);
    built = { raw: buf.length, gz: zlib.gzipSync(buf, { level: 9 }).length, br: zlib.brotliCompressSync(buf).length };
  }
  return fmt(built[kind]);
};

const animationCss = fs.readFileSync(path.join(DIST, 'santy-animations.css'), 'utf8');
const STATS = {
  version: () => version,
  // Deprecated pre-2.10 aliases are the same utilities under old names, so
  // they are not counted twice.
  classes: () => floorPlus(current.length, 100),
  'base-classes': () => floorPlus(current.filter((c) => !c.includes(':')).length, 100),
  animations: () => floorPlus(new Set(animationCss.match(/^\.animation-[a-z0-9-]+(?=[^{]*\{ animation:)/gm)).size, 10),
  built: () => builtSize('raw'),
  'built-gz': () => builtSize('gz'),
  'built-br': () => builtSize('br'),
};

function stat(key) {
  if (STATS[key]) return STATS[key]();
  if (key.startsWith('bench:')) {
    const rates = require(path.join(ROOT, 'bench', 'results.json')).runs.filter(r => r.setup === key.slice(6)).map(r => 100 * r.validClassRate);
    const f = n => (Number.isInteger(n) ? String(n) : n.toFixed(rates.some(r => r < 90) ? 0 : 1));
    const [lo, hi] = [f(Math.min(...rates)), f(Math.max(...rates))];
    return lo === hi ? `${lo}%` : `${lo}–${hi}%`;
  }
  const m = key.match(/^(size|gz|br):(.+)$/);
  if (m) return fileSize(m[2], m[1] === 'size' ? 'raw' : m[1]);
  throw new Error(`Unknown data-stat key "${key}"`);
}

// ── Comparison table ─────────────────────────────────────────────────────────
// Mirrors cell()/the row template in index.html so the client re-render is a no-op.
function cell(v) {
  if (v === '✅') return `<td style="text-align:center;color:#15803d;font-size:16px;">✅</td>`;
  if (v === '❌') return `<td style="text-align:center;color:#9ca3af;font-size:16px;">❌</td>`;
  if (v === '⚠️') return `<td style="text-align:center;font-size:13px;color:#b45309;">⚠️</td>`;
  if (v === 'N/A') return `<td style="text-align:center;font-size:11px;color:#d1d5db;">N/A</td>`;
  return `<td style="text-align:center;font-size:12px;color:#374151;">${v}</td>`;
}
function renderTable(html) {
  const data = html.match(/const FULL = (\[[\s\S]*?\n\]);/);
  if (!data || !html.includes('id="full-table-body"')) return html;
  const rows = Function(`return ${data[1]}`)();
  const body = rows.map((row, i) => `<tr style="background:${i % 2 === 0 ? '#f8fafc' : '#fff'}">
      <td style="font-size:13px;font-weight:500;color:#374151;padding:9px 12px;">${row.feature}</td>
      <td style="text-align:center;font-size:${row.s === '✅' ? '16' : '13'}px;color:${row.s === '✅' ? '#15803d' : row.s === '❌' ? '#9ca3af' : '#374151'};font-weight:600;">${row.s}</td>
      ${cell(row.tw)}${cell(row.bs)}${cell(row.mui)}${cell(row.bu)}${cell(row.fo)}
    </tr>`).join('');
  return html.replace(/(<tbody id="full-table-body"[^>]*>)[\s\S]*?(<\/tbody>)/, `$1${body}$2`);
}

// ── Class reference ──────────────────────────────────────────────────────────
const registry = require(path.join(DIST, 'santy-registry.json')).classes;
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function classRows(html) {
  return html.replace(/<th>CSS Output[\s\S]*?<\/table>/g, (table) =>
    table.replace(/(<tr><td>)([a-z][a-z0-9-]*)(<\/td><td>)(.*?)(<\/td>)/g, (m, a, name, b, old, c) => {
      const e = Object.prototype.hasOwnProperty.call(registry, name) && registry[name];
      return e && e.css && e.css.length <= 140 ? a + name + b + escapeHtml(e.css) + c : m;
    }));
}

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === '_site' || e.name === 'site-build') return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(p);
    return e.name.endsWith('.html') ? [p] : [];
  });
}

const stale = [];
for (const file of [...htmlFiles(ROOT), path.join(ROOT, 'README.md'), path.join(ROOT, 'santycss.context.md')]) {
  const src = fs.readFileSync(file, 'utf8');
  let out = src.replace(
    /(<span data-stat="([^"]+)"[^>]*>)[^<]*(<\/span>)/g,
    (m, open, key, close) => `${open}${stat(key)}${close}`
  );
  out = out.replace(/(<!--stat:([^>]+?)-->)[^<]*(<!--\/stat-->)/g, (m, open, key, close) => `${open}${stat(key)}${close}`);
  // Inside <script> blocks a stat can't be a span; mark it /*stat:KEY*/'value'.
  out = out.replace(/\/\*stat:([^*]+)\*\/'[^']*'/g, (m, key) => `/*stat:${key}*/'${stat(key)}'`);
  out = renderTable(out);
  if (path.basename(file) === 'classes.html') out = classRows(out);
  if (out === src) continue;
  stale.push(path.relative(ROOT, file));
  if (!check) fs.writeFileSync(file, out);
}

if (check) {
  if (stale.length) {
    console.error(`Site figures out of date in: ${stale.join(', ')}\nRun: node scripts/sync-site-stats.js`);
    process.exit(1);
  }
  console.log('Site figures match the build.');
} else {
  console.log(stale.length ? `Updated figures in: ${stale.join(', ')}` : 'Site figures already up to date.');
}
