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
 * Generated base rules are placed where the bundle keeps its own base
 * utilities, before the first variant rule, so `md:padding-24` still wins
 * over a generated `padding-137` on wide screens. Generated variant rules go
 * last.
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
      if (fs.existsSync(pattern)) walkDir(pattern, files);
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
    purge: doPurge = true,
  } = opts;

  const baseFile = opts.css ? null : resolveBase(base);
  const baseCSS = opts.css != null ? opts.css : fs.readFileSync(baseFile, 'utf8');

  // Content entries are files, folders, globs, or raw markup.
  const used = new Set(safelist);
  const files = [];
  for (const item of [].concat(content)) {
    if (typeof item !== 'string') continue;
    if (item.includes('\n') || item.includes('<') || (!fs.existsSync(item) && !/[*?{]/.test(item))) {
      extractClasses(item).forEach(c => used.add(c));
    } else {
      files.push(...expandContent(item));
    }
  }
  for (const f of new Set(files)) {
    try { extractClasses(fs.readFileSync(f, 'utf8')).forEach(c => used.add(c)); } catch (_) { /* unreadable */ }
  }

  const { known, prefixes, simple } = bundleIndex(baseFile, baseCSS);
  const lookup = name => simple.get(name) || fullSimple().get(name) || null;
  // purge: false keeps the whole bundle and only adds generated rules (the
  // Vite plugin's dev mode, where every class must work as soon as it's typed).
  const { css: purged, stats: purgeStats } = doPurge
    ? purge({ css: baseCSS, content: [], safelist: [...used], minifyOutput: false })
    : { css: baseCSS, stats: { rulesKept: null } };

  const baseRules = [];
  const variantRules = [];
  const generated = [];
  const unknown = [];
  for (const cls of [...used].sort()) {
    if (known.has(cls)) continue;
    const rule = arbitrary ? jit().generateRule(cls, { lookup }) : null;
    if (rule) {
      generated.push(cls);
      (cls.includes(':') ? variantRules : baseRules).push(rule);
    } else if (prefixes.has(cls.split(':').pop().split('-')[0]) && /^[a-z0-9:-]+$/.test(cls)) {
      // Looks like a SantyCSS class (its first word is one the bundle uses)
      // but neither the bundle nor the JIT knows it: probably a typo.
      unknown.push(cls);
    }
  }

  let out = purged;
  if (baseRules.length) {
    const at = firstVariantOffset(out);
    out = out.slice(0, at) + '\n/* santycss generate: arbitrary values */\n' + baseRules.join('\n') + '\n' + out.slice(at);
  }
  if (variantRules.length) {
    out += '\n/* santycss generate: arbitrary values with variants */\n' + variantRules.join('\n') + '\n';
  }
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
      rulesKept: purgeStats.rulesKept,
      baseSize: Buffer.byteLength(baseCSS),
      outputSize: Buffer.byteLength(out),
    },
  };
}

module.exports = { generate, wrapLayer, LAYER_ORDER, expandContent, resolveBase, simpleRules, fullSimple, bundleIndex, BASES };
