'use strict';
/**
 * npx santycss validate <paths…> [--strict] [--json] [--ext=.svelte]
 * npx santycss validate --class="padding-24 hover:shadow-lg"
 * npx santycss lookup <class | search words> [--json]
 *
 * In files, a class SantyCSS doesn't know is usually your own CSS, so it is
 * reported only when it is one letter off a real SantyCSS name, is a Tailwind
 * class, or --strict is set. Classes defined in the files' <style> blocks are
 * never reported. Deprecated names and unknown variants are always reported.
 * Exit codes: 0 all fine, 1 problems found, 2 wrong usage.
 */
const fs = require('fs');
const path = require('path');

const parse = argv => {
  const o = { _: [], flags: new Set() };
  for (const a of argv) {
    const m = /^--([\w-]+)=([\s\S]*)$/.exec(a);
    if (m) o[m[1]] = m[2];
    else if (a.startsWith('--')) o.flags.add(a.slice(2));
    else o._.push(a);
  }
  return o;
};
function unknownFlag(o, flags, values) {
  const bad = [...o.flags].find(f => !flags.includes(f)) || Object.keys(o).find(k => k !== '_' && k !== 'flags' && !values.includes(k));
  if (bad) console.error(`Unknown option: --${bad}`);
  return !!bad;
}

function validate(argv) {
  const o = parse(argv);
  if (unknownFlag(o, ['strict', 'json'], ['class', 'ext'])) return 2;
  const tools = require('./tools');
  const json = o.flags.has('json');

  if (o.class !== undefined) {
    const res = tools.validateAll(o.class);
    if (json) console.log(JSON.stringify(res, null, 2));
    else for (const r of res.results) console.log(`  ${r.status === 'valid' ? '✔' : '✖'} ${r.class}  ${r.status}${r.message ? ' — ' + r.message : ''}`);
    return res.valid ? 0 : 1;
  }
  if (!o._.length) {
    console.error('Name the files or folders to check, or pass --class="…", e.g.\n  npx santycss validate src/\n  npx santycss validate --class="display-flex padding-24"');
    return 2;
  }

  const { classTokens, walk, DEFAULT_EXTS } = require('../scripts/migrate.js');
  const exts = DEFAULT_EXTS.concat((o.ext || '').split(',').filter(Boolean).map(e => (e.startsWith('.') ? e : '.' + e)));
  const files = [];
  for (const p of o._) {
    if (!fs.existsSync(p)) { console.error(`  ✖ not found: ${p}`); return 2; }
    walk(path.resolve(p), exts, files);
  }
  if (!files.length) { console.error('  ✖ no HTML, JSX, TSX or Vue files found there'); return 2; }

  // Classes defined in the scanned files' own CSS are yours, not typos.
  const own = new Set();
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style/gi)) {
      for (const c of m[1].matchAll(/\.([a-zA-Z_][\w-]*)/g)) own.add(c[1]);
    }
  }

  const cache = new Map();
  const problems = [];
  let checked = 0;
  for (const file of files) {
    for (const { line, class: cls } of classTokens(fs.readFileSync(file, 'utf8'))) {
      if (/^-|[-:]$|[{}$<>"'`=]/.test(cls)) continue; // part of a name built at runtime
      checked++;
      if (!cache.has(cls)) cache.set(cls, tools.validate(cls));
      const r = cache.get(cls);
      if (r.status === 'valid') continue;
      if (r.status === 'unknown' && own.has(cls)) continue;
      if (r.status === 'unknown' && !o.flags.has('strict') && !r.likelyTypo) continue;
      problems.push({ file: path.relative(process.cwd(), file) || file, line, class: cls, status: r.status, message: r.message, replacement: r.replacement, suggestions: r.suggestions });
    }
  }
  if (json) {
    console.log(JSON.stringify({ version: tools.version, files: files.length, checked, problems }, null, 2));
  } else {
    for (const p of problems) console.log(`  ${p.file}:${p.line}  ${p.status}  ${p.message}`);
    console.log(`\n  ${files.length} file(s), ${checked} class use(s) checked against SantyCSS v${tools.version}: ${problems.length || 'no'} problem(s).`);
    if (problems.some(p => p.status === 'deprecated')) console.log('  Update old names: npx santycss migrate <paths> --write');
  }
  return problems.length ? 1 : 0;
}

function lookup(argv) {
  const o = parse(argv);
  if (unknownFlag(o, ['json'], ['limit'])) return 2;
  const q = o._.join(' ');
  if (!q) { console.error('Name a class or words to search for, e.g.\n  npx santycss lookup padding-24\n  npx santycss lookup "font-size: 18px"'); return 2; }
  const res = require('./tools').search(q, +o.limit || 10);
  if (o.flags.has('json')) { console.log(JSON.stringify(res, null, 2)); return res.results.length ? 0 : 1; }
  if (!res.results.length) {
    console.log(`  No class matches "${q}".${res.suggestions.length ? ` Did you mean ${res.suggestions.join(', ')}?` : ''}`);
    return 1;
  }
  for (const r of res.results) {
    console.log(`\n  ${r.class}${r.replacement ? `  (deprecated → ${r.replacement})` : ''}`);
    (r.css || '').split('\n').slice(0, 6).forEach(l => console.log(`    ${l}`));
    if (r.status === 'valid' && r.message) console.log(`    ${r.message}`);
  }
  if (res.total > res.results.length) console.log(`\n  ${res.total - res.results.length} more. Use --limit=50 to see more.`);
  return 0;
}

module.exports = { validate, lookup };
