'use strict';
/**
 * SantyCSS build-time generator (v2.11.0)
 *
 *   const { generate } = require('santycss/generate');
 *   const { css, stats } = generate({ content: ['./index.html', './src/**\/*.jsx'] });
 *
 * Writes only the CSS a project uses:
 *
 *   1. Scans the content files for class names (attributes, template
 *      literals, and quoted strings in cn()/clsx() calls).
 *   2. Keeps every rule from the base bundle (santy-next.css by default) that
 *      a used class needs, byte-for-byte, so components, themes and variants
 *      look exactly as they do from the CDN.
 *   3. Generates the rest with the JIT engine (santy-jit.js): arbitrary values
 *      such as padding-137, text-size-19, width-1-of-7 or md:top-13, with no
 *      runtime JavaScript.
 *
 * Generated rules are sorted by variant rank and placed where they win the
 * way the bundle's own rules do (see placeGenerated): base rules before the
 * bundle's first variant rule, state variants (on-hover:, dark:) before the
 * bundle's breakpoint blocks, max-* breakpoints widest first, and each
 * min-width breakpoint right after the bundle's block for that breakpoint,
 * before any wider one. So `md:padding-137 lg:padding-99` is 99px at 1200px,
 * and a generated `md:padding-137` loses to the bundle's `lg:padding-24`.
 */

const fs = require('fs');
const path = require('path');
const { purge, extractClasses, walkDir, minify, EXTS } = require('./purge-core');
const { selectorClasses } = require('./aliases');

const PKG_DIR = path.join(__dirname, '..');

/** Named bases. Anything else is treated as a path to a CSS file. */
const BASES = {
  next:  'santy-next.css',
  start: 'santy-start.css',
  core:  'santy-core.css',
  full:  'santy.css',
};

function resolveBase(base = 'next') {
  if (BASES[base]) {
    const inDist = path.join(PKG_DIR, 'dist', BASES[base]);
    return fs.existsSync(inDist) ? inDist : path.join(PKG_DIR, BASES[base]);
  }
  return path.resolve(base);
}

// ─── Content patterns ─────────────────────────────────────────────────────────
// Files, directories and simple globs: `./index.html`, `src`, `src/**/*.jsx`,
// `src/**/*.{html,vue}`. No dependencies, so no full glob syntax.
function expandContent(patterns) {
  const files = [];
  for (const pattern of [].concat(patterns || [])) {
    if (typeof pattern !== 'string' || !pattern) continue;
    if (!/[*?{]/.test(pattern)) {
      if (!fs.existsSync(pattern)) continue;
      // A file named outright is scanned whatever its extension; a folder
      // contributes only source files (not images or fonts).
      if (fs.statSync(pattern).isFile()) files.push(pattern);
      else walkDir(pattern, []).filter(f => EXTS.includes(path.extname(f).toLowerCase())).forEach(f => files.push(f));
      continue;
    }
    const parts = pattern.split(/[/\\]/);
    const star = parts.findIndex(p => /[*?{]/.test(p));
    const baseDir = parts.slice(0, star).join('/') || '.';
    const ext = pattern.match(/\.\{?([\w,]+)\}?$/);
    const exts = ext ? ext[1].split(',').map(e => '.' + e.toLowerCase()) : EXTS;
    const found = [];
    walkDir(baseDir, found);
    found.filter(f => exts.includes(path.extname(f).toLowerCase())).forEach(f => files.push(f));
  }
  return [...new Set(files)];
}

// ─── JIT engine (shared with the browser runtime) ────────────────────────────
let engine = null;
function jit() {
  if (!engine) engine = require(path.join(PKG_DIR, 'santy-jit.js'));
  return engine;
}

// The bundle's class index is the slow part; cache it per file and mtime.
const indexCache = new Map();
function bundleIndex(file, css) {
  const key = file ? `${file}:${fs.statSync(file).mtimeMs}` : null;
  if (key && indexCache.has(key)) return indexCache.get(key);
  const entry = { known: selectorClasses(css), prefixes: null, simple: simpleRules(css) };
  entry.prefixes = new Set([...entry.known].map(c => c.split(':').pop().split('-')[0]));
  if (key) indexCache.set(key, entry);
  return entry;
}

/**
 * Declarations of every top-level rule whose selector is one plain class
 * (`.shadow-md{…}`, `.display-flex, .make-flex{…}`), keyed by class name.
 * The JIT uses these to put any variant on a bundle class it doesn't know
 * itself: dark:on-hover:shadow-md, md:before:inset-0.
 */
function simpleRules(css) {
  const map = new Map();
  let depth = 0, start = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') { i = css.indexOf('*/', i + 2); if (i < 0) break; i++; continue; }
    if (c === '{') {
      if (depth === 0) {
        const prelude = css.slice(start, i).replace(/\/\*[\s\S]*?\*\//g, '').trim();
        const end = css.indexOf('}', i);
        const body = css.slice(i + 1, end);
        if (prelude[0] !== '@' && !body.includes('{')) {
          for (const sel of prelude.split(',')) {
            const m = sel.trim().match(/^\.((?:\\.|[\w-])+)$/);
            if (m) {
              const cls = m[1].replace(/\\(.)/g, '$1');
              if (!map.has(cls)) map.set(cls, body.trim().replace(/;\s*$/, ''));
            }
          }
        }
      }
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) start = i + 1;
    }
  }
  return map;
}

// Every plain utility of the full bundle (santy.css), so a lean base such as
// santy-next.css can still generate any of them: font-smoothing, touch-none.
let fullSimpleCache = null;
function fullSimple() {
  if (!fullSimpleCache) {
    try { fullSimpleCache = simpleRules(fs.readFileSync(resolveBase('full'), 'utf8')); }
    catch (e) { fullSimpleCache = new Map(); }
  }
  return fullSimpleCache;
}

/** Offset of the first top-level block whose selector uses a variant class (`.md\:x`). */
function firstVariantOffset(css) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') { i = css.indexOf('*/', i + 2); if (i < 0) break; i++; continue; }
    if (c === '{') {
      if (depth === 0) {
        // The prelude of a top-level block, or for @media the first rule inside it.
        const end = css.indexOf('}', i);
        const head = css.slice(start, end < 0 ? css.length : end);
        if (/\.[\w-]+\\:[\w-]/.test(head.replace(/\{[^{}]*$/, m => m.split('{')[0]))) return start;
      }
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) start = i + 1;
    }
  }
  return css.length;
}

/** Raw markup rather than a path: it has a newline or a tag. */
const isMarkup = item => item.includes('\n') || item.includes('<');

// ─── Variant order ────────────────────────────────────────────────────────────
// Ranks, lowest first: base, state (on-hover:, dark:, print:, @container …),
// max-width breakpoints (widest first, so the narrower one wins), then
// min-width breakpoints (narrowest first, so the wider one wins).
const RANK_BASE = 0, RANK_STATE = 1, RANK_MAX = 2, RANK_MIN = 3;

/** { rank, px } of a generated rule, read from the rule text itself. */
function ruleRank(rule) {
  let m = rule.match(/^@media\s*\(\s*min-width\s*:\s*([\d.]+)px\s*\)\s*\{/);
  if (m) return { rank: RANK_MIN, px: +m[1] };
  m = rule.match(/^@media\s*\(\s*max-width\s*:\s*([\d.]+)px\s*\)\s*\{/);
  if (m) return { rank: RANK_MAX, px: +m[1] };
  if (rule[0] === '@') return { rank: RANK_STATE, px: 0 };
  // A plain rule: base unless its selector carries a variant (`.dark\:x`, `:hover`).
  const sel = rule.slice(0, rule.indexOf('{'));
  return { rank: /\\:/.test(sel) ? RANK_STATE : RANK_BASE, px: 0 };
}

function compareRank(a, b) {
  if (a.rank !== b.rank) return a.rank - b.rank;
  if (a.rank === RANK_MAX) return b.px - a.px;
  return a.px - b.px;
}

/** [start, end, prelude] of every top-level block. */
function topBlocks(css) {
  const blocks = [];
  let depth = 0, start = 0, open = -1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const e = css.indexOf('*/', i + 2);
      if (e < 0) break;
      if (depth === 0) start = e + 2;
      i = e + 1;
      continue;
    }
    if (c === '"' || c === "'") { // strings in content: "{"
      let j = i + 1;
      while (j < css.length && css[j] !== c) j += css[j] === '\\' ? 2 : 1;
      i = j;
      continue;
    }
    if (c === '{') { if (depth === 0) open = i; depth++; }
    else if (c === '}') {
      depth--;
      if (depth === 0) { blocks.push([start, i + 1, css.slice(start, open).trim()]); start = i + 1; }
    } else if (c === ';' && depth === 0) start = i + 1;
  }
  return blocks;
}

/**
 * Put generated rules into the purged bundle, each where it wins correctly:
 *   base   → before the bundle's first variant rule (so md:padding-24 beats padding-137)
 *   state  → before the bundle's first utility breakpoint block
 *   max-*  → same place, widest first
 *   min N  → after the bundle's last breakpoint block of N px or less, and
 *            before its blocks for wider breakpoints
 * Only the bundle's pure `@media (min-width: Npx)` blocks that hold variant
 * classes count as its breakpoint blocks.
 */
function placeGenerated(css, rules) {
  if (!rules.length) return css;
  const ranked = rules.map(rule => ({ rule, ...ruleRank(rule) })).sort(compareRank);
  const variantAt = firstVariantOffset(css);
  const bps = topBlocks(css)
    .filter(([s, , pre]) => s >= variantAt)
    .map(([s, e, pre]) => {
      const m = pre.match(/^@media\s*\(\s*min-width\s*:\s*([\d.]+)px\s*\)$/);
      return m && /\.[\w-]+\\:/.test(css.slice(s, e)) ? { s, e, px: +m[1] } : null;
    })
    .filter(Boolean);
  const statePos = bps.length ? bps[0].s : css.length;

  const minPos = px => {
    let pos = -1;
    for (const b of bps) if (b.px <= px) pos = Math.max(pos, b.e);
    if (pos < 0) { const wider = bps.find(b => b.px > px); pos = wider ? wider.s : css.length; }
    return Math.max(pos, statePos);
  };

  // [offset, order, text]: order keeps rank order among inserts at one offset.
  const inserts = [];
  let lastMin = statePos;
  ranked.forEach((r, order) => {
    let at;
    if (r.rank === RANK_BASE) at = variantAt;
    else if (r.rank === RANK_MIN) { at = Math.max(minPos(r.px), lastMin); lastMin = at; }
    else at = statePos;
    inserts.push([at, order, r.rule]);
  });
  inserts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  let out = '';
  let last = 0;
  for (let i = 0; i < inserts.length;) {
    const at = inserts[i][0];
    const group = [];
    while (i < inserts.length && inserts[i][0] === at) group.push(inserts[i++][2]);
    out += css.slice(last, at) + '\n/* santycss generate */\n' + group.join('\n') + '\n';
    last = at;
  }
  return out + css.slice(last);
}

// ─── Cascade layers ───────────────────────────────────────────────────────────
// Tailwind v4's layer names with SantyCSS between base and components: Tailwind's
// preflight stays under SantyCSS's components, and Tailwind's utilities still
// win where an element carries classes from both, during a gradual switch.
const LAYER_ORDER = 'theme, base, santy, components, utilities';

/**
 * Wrap CSS in `@layer <name> { … }`. `layer: true` uses the name "santy" and
 * declares the order above first; a string is used as the name, with no order
 * statement (yours decides). @charset and @import stay outside the block.
 */
function wrapLayer(css, layer) {
  if (!layer) return css;
  const name = layer === true ? 'santy' : String(layer);
  if (!/^[A-Za-z_][\w-]*(\.[A-Za-z_][\w-]*)*$/.test(name)) throw new Error(`Invalid layer name: ${name}`);
  const head = [];
  const body = css.replace(/^\s*@(?:charset|import)\b[^;]*;\s*/gm, m => { head.push(m.trim()); return ''; });
  const order = layer === true ? `@layer ${LAYER_ORDER};\n` : '';
  return (head.length ? head.join('\n') + '\n' : '') + order + `@layer ${name}{\n${body.trim()}\n}\n`;
}

/**
 * @param {object}   opts
 * @param {string[]} [opts.content]   files, folders, globs or raw markup strings
 * @param {string}   [opts.base]      'next' | 'start' | 'core' | 'full' | path to a CSS file
 * @param {string}   [opts.css]       base CSS text (instead of opts.base)
 * @param {string[]} [opts.safelist]  class names to always include
 * @param {boolean}  [opts.minify]    default true
 * @param {boolean}  [opts.arbitrary] generate classes the bundle lacks (default true)
 * @param {boolean}  [opts.purge]     drop bundle rules no class uses (default true)
 * @param {boolean|string} [opts.layer] wrap the output in a cascade layer (true → "santy")
 */
function generate(opts = {}) {
  const {
    content = [],
    base = 'next',
    safelist = [],
    minify: doMinify = true,
    arbitrary = true,
    keyframes = 'used',
    purge: doPurge = true,
  } = opts;

  const baseFile = opts.css ? null : resolveBase(base);
  const baseCSS = opts.css != null ? opts.css : fs.readFileSync(baseFile, 'utf8');

  const { known, prefixes, simple } = bundleIndex(baseFile, baseCSS);

  // Content entries are raw markup (anything with a newline or a `<`) or
  // files, folders and globs. Before v2.13 a path that didn't exist was
  // scanned as markup, so a typo silently produced CSS with no utilities;
  // now it is reported in stats.unmatched (the CLI fails on it).
  const used = new Set(safelist);
  const files = [];
  const unmatched = [];
  for (const item of [].concat(content)) {
    if (typeof item !== 'string' || !item) continue;
    if (isMarkup(item)) {
      extractClasses(item, known).forEach(c => used.add(c));
    } else {
      const found = expandContent(item);
      if (!found.length) unmatched.push(item);
      files.push(...found);
    }
  }
  for (const f of new Set(files)) {
    try { extractClasses(fs.readFileSync(f, 'utf8'), known).forEach(c => used.add(c)); } catch (_) { /* unreadable */ }
  }

  const lookup = name => simple.get(name) || fullSimple().get(name) || null;
  // purge: false keeps the whole bundle and only adds generated rules (the
  // Vite plugin's dev mode, where every class must work as soon as it's typed).
  const rules = [];
  const generated = [];
  const unknown = [];
  for (const cls of [...used].sort()) {
    if (known.has(cls)) continue;
    const rule = arbitrary ? jit().generateRule(cls, { lookup }) : null;
    if (rule) {
      generated.push(cls);
      rules.push(rule);
    } else if (prefixes.has(cls.split(':').pop().split('-')[0]) && /^[a-z0-9:-]+$/.test(cls)) {
      // Looks like a SantyCSS class (its first word is one the bundle uses)
      // but neither the bundle nor the JIT knows it: probably a typo.
      unknown.push(cls);
    }
  }

  // Generated rules can name the bundle's keyframes (dark:animation-spin), so
  // the purge keeps keyframes they mention too.
  const { css: purged, stats: purgeStats } = doPurge
    ? purge({ css: baseCSS, content: [], safelist: [...used], minifyOutput: false, keyframes, extraText: rules.join('\n') })
    : { css: baseCSS, stats: { rulesKept: null } };

  let out = placeGenerated(purged, rules);
  if (doMinify) out = minify(out);
  out = wrapLayer(out, opts.layer);

  return {
    css: out,
    stats: {
      files: new Set(files).size,
      classesFound: used.size,
      fromBundle: [...used].filter(c => known.has(c)).length,
      generated,
      unknown,
      unmatched,
      rulesKept: purgeStats.rulesKept,
      baseSize: Buffer.byteLength(baseCSS),
      outputSize: Buffer.byteLength(out),
    },
  };
}

module.exports = { generate, wrapLayer, LAYER_ORDER, expandContent, resolveBase, simpleRules, fullSimple, bundleIndex, placeGenerated, ruleRank, BASES };
