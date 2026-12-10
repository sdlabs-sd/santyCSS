#!/usr/bin/env node
/**
 * Class-name stability check (see STABILITY.md).
 *
 *   node scripts/class-baseline.js --check    fail if a released class name is gone
 *   node scripts/class-baseline.js --update   record the names this build ships
 *
 * test/baseline/classes-v<major>.json.gz holds, for every CSS file in dist/,
 * each class name a released version has shipped in it. --check fails when
 * any of them is missing from the current build. --update only adds names:
 * it keeps names that are missing, so a removal can't be recorded by accident.
 * Names may be dropped only by starting the next major's baseline, which
 * --update does by itself once package.json's major version goes up.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { selectorClasses } = require('../lib/aliases');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const major = require('../package.json').version.split('.')[0];
const FILE = path.join(ROOT, 'test', 'baseline', `classes-v${major}.json.gz`);

function current() {
  const out = {};
  for (const f of fs.readdirSync(DIST).filter(f => f.endsWith('.css')).sort()) {
    out[f] = [...selectorClasses(fs.readFileSync(path.join(DIST, f), 'utf8'))].sort();
  }
  return out;
}

function load() {
  if (!fs.existsSync(FILE)) return null;
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE)).toString());
}

/** Released names missing from the current build: { file: [names] }. */
function missing(baseline = load(), now = current()) {
  const gone = {};
  if (!baseline) return gone;
  for (const [file, names] of Object.entries(baseline.files)) {
    const have = new Set(now[file] || []);
    const lost = names.filter(n => !have.has(n));
    if (lost.length) gone[file] = lost;
  }
  return gone;
}

function update() {
  const old = load();
  const now = current();
  const files = {};
  for (const f of new Set([...Object.keys(now), ...Object.keys(old ? old.files : {})])) {
    files[f] = [...new Set([...(old && old.files[f] || []), ...(now[f] || [])])].sort();
  }
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const json = JSON.stringify({ major: Number(major), files }, null, 0);
  fs.writeFileSync(FILE, zlib.gzipSync(json, { level: 9 }));
  const total = Object.values(files).reduce((n, a) => n + a.length, 0);
  console.log(`Baseline ${path.relative(ROOT, FILE)}: ${Object.keys(files).length} files, ${total} names.`);
}

if (require.main === module) {
  if (process.argv.includes('--update')) update();
  else {
    if (!load()) { console.error(`No baseline at ${path.relative(ROOT, FILE)}. Run with --update.`); process.exit(1); }
    const gone = missing();
    const n = Object.values(gone).reduce((a, l) => a + l.length, 0);
    if (n) {
      console.error(`${n} released class name(s) are missing. Renames and removals wait for v${Number(major) + 1} (STABILITY.md).`);
      for (const [f, l] of Object.entries(gone)) console.error(`  ${f}: ${l.slice(0, 20).join(' ')}${l.length > 20 ? ` … +${l.length - 20}` : ''}`);
      process.exit(1);
    }
    console.log('Every released class name is still shipped.');
  }
}

module.exports = { current, load, missing, FILE };
