'use strict';
/**
 * SantyCSS — core purge engine (used by CLI, PostCSS plugin, and Vite plugin)
 */

const fs = require('fs');
const path = require('path');
const { splitSelectors, selectorClasses } = require('./aliases');

const EXTS = ['.html','.js','.jsx','.ts','.tsx','.vue','.svelte','.njk','.hbs','.pug','.php','.astro','.mdx','.md'];
const SKIP  = new Set(['build.js','purge.js','postcss.config.js','postcss.config.cjs','vite.config.js','vite.config.ts','webpack.config.js','next.config.js','nuxt.config.js','nuxt.config.ts']);

// ─── File walker ──────────────────────────────────────────────────────────────
function walkDir(dir, files = [], depth = 0) {
  if (!fs.existsSync(dir)) return files;
  const stat = fs.statSync(dir);
  // A symlinked folder below the start could loop back on itself; skip it.
  if (depth > 0 && stat.isDirectory() && fs.lstatSync(dir).isSymbolicLink()) return files;
  if (stat.isFile()) {
    if (!SKIP.has(path.basename(dir))) files.push(dir);
    return files;
  }
  for (const entry of fs.readdirSync(dir)) {
    if (['node_modules','.git','dist','.next','.nuxt','.output','build','__pycache__','.svelte-kit'].includes(entry)) continue;
    walkDir(path.join(dir, entry), files, depth + 1);
  }
  return files;
}

// ─── Class extractor ──────────────────────────────────────────────────────────
// Two kinds of places hold class names:
//
//  * Class contexts, where every token is a class: class="…", className={…},
//    :class / v-bind:class / [ngClass], class:name (Svelte), cn() / clsx() /
//    cx() / cva() / tv() / twMerge() / classList.add|remove|toggle|replace(),
//    el.className = …, setAttribute('class', …), and template literals. Every
//    string literal inside them counts, ternaries and nested template
//    literals included, so single words such as `card`, `button` or `dark`
//    survive (before v2.13 only dashed names did).
//  * Everything else (quoted strings in theme objects, variant maps, plain
//    JS): a token is kept when it has a dash, or when `known` (the bundle's
//    class names) has it.
//
// Every scanner below walks the source once, so a huge attribute or an
// unbalanced bracket costs linear time.
const CLASS_ATTR  = /\bclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|([\w:/-]+))/g;
const BARE_STRING = /["'`]([\w][\w\-:/]+)["'`]/g;
const QUOTED_LIST = /"([^"\n]{3,2000})"|'([^'\n]{3,2000})'/g;
const LIST_TOKEN  = /^[!-]?[a-z0-9@*[][^\s"'`{}<>;]*$/;
const EXPR_ATTR   = /\bclass(?:Name)?\s*=\s*\{/g;
const BOUND_ATTR  = /(?:\bv-bind:|(?<![\w-]):|\[)(?:class|ngClass|className)\]?\s*=\s*(["'])/g;
const HELPER_CALL = /(?:\b(?:cn|clsx|cx|cva|tv|twMerge|twJoin|classnames|classNames|ctl)|\bclassList\s*\.\s*(?:add|remove|toggle|replace))\s*\(/g;
const DOM_WRITE   = /\.className\s*=\s*(?=["'`])|\.setAttribute\(\s*["']class["']\s*,\s*(?=["'`])/g;
const SVELTE_DIR  = /\bclass:([\w-]+)/g;
// `{ active: on }` keys are classes; `{ size: { … } }` (a cva/tv variant map) is not.
const OBJECT_KEY  = /[{,]\s*([A-Za-z_$][\w$-]*)\s*:(?!\s*[{\[])/g;

/** Body of the quoted string at `i` (up to the closing quote or the end of the line). */
function scanQuoted(src, i, out) {
  const q = src[i];
  let j = i + 1;
  while (j < src.length && src[j] !== q && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
  out.push(src.slice(i + 1, j));
  return j + 1;
}

/** Static parts of the template literal at `i`; strings inside ${…} too. */
function scanTemplate(src, i, out) {
  let j = i + 1;
  let seg = j;
  while (j < src.length && src[j] !== '`') {
    if (src[j] === '\\') { j += 2; continue; }
    if (src[j] === '$' && src[j + 1] === '{') {
      out.push(src.slice(seg, j));
      j = scanCode(src, j + 2, out);
      seg = j;
      continue;
    }
    j++;
  }
  out.push(src.slice(seg, Math.min(j, src.length)));
  return j + 1;
}

/**
 * Walk JS code from `i` (just inside an opening bracket) to the bracket that
 * closes it, collecting every string literal. Returns the index after it.
 */
function scanCode(src, i, out) {
  let depth = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") { i = scanQuoted(src, i, out); continue; }
    if (c === '`') { i = scanTemplate(src, i, out); continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { if (depth === 0) return i + 1; depth--; }
    i++;
  }
  return src.length;
}

const addAll = (found, text) => { for (const t of text.split(/\s+/)) if (t) found.add(t); };

/**
 * Class names used in `content`.
 * @param {string} content
 * @param {Set<string>} [known]  the bundle's classes: undashed words outside
 *                               class contexts count only when listed here
 * @param {{contextsOnly?: boolean}} [opts]  only class attributes, class
 *                               helpers and DOM writes (no template literals
 *                               or loose strings); the migrator uses this
 * @returns {Set<string>}
 */
function extractClasses(content, known, opts = {}) {
  const found = new Set();
  const isKnown = c => !!(known && known.has(c));
  let m;

  // 1. class="…" / className='…' / class=card: every token.
  CLASS_ATTR.lastIndex = 0;
  while ((m = CLASS_ATTR.exec(content)) !== null) addAll(found, m[1] || m[2] || m[3] || '');

  // 2. Class contexts holding code: every token of every string literal in them.
  const strings = [];
  const keys = (from, to) => {
    OBJECT_KEY.lastIndex = 0;
    const span = content.slice(from, to);
    let k;
    while ((k = OBJECT_KEY.exec(span)) !== null) found.add(k[1]);
  };
  for (const re of [EXPR_ATTR, HELPER_CALL]) {
    re.lastIndex = 0;
    while ((m = re.exec(content)) !== null) {
      const start = m.index + m[0].length;
      const end = scanCode(content, start, strings);
      // cva()/tv() take a config object whose keys are option names, not classes.
      if (!/\b(?:cva|tv)\s*\($/.test(m[0])) keys(start, end);
      re.lastIndex = Math.max(end, start);
    }
  }
  // :class="{ active: on, 'button-primary': big }" — the expression sits in an
  // HTML attribute, so its own quote ends it.
  BOUND_ATTR.lastIndex = 0;
  while ((m = BOUND_ATTR.exec(content)) !== null) {
    const start = m.index + m[0].length;
    let end = content.indexOf(m[1], start);
    if (end < 0) end = content.length;
    const inner = content.slice(start, end);
    for (let i = 0; i < inner.length;) {
      const c = inner[i];
      if (c === '`') i = scanTemplate(inner, i, strings);
      else if (c === '"' || c === "'") i = scanQuoted(inner, i, strings);
      else i++;
    }
    keys(start, end);
    BOUND_ATTR.lastIndex = end + 1;
  }
  DOM_WRITE.lastIndex = 0;
  while ((m = DOM_WRITE.exec(content)) !== null) {
    const at = m.index + m[0].length;
    DOM_WRITE.lastIndex = content[at] === '`' ? scanTemplate(content, at, strings) : scanQuoted(content, at, strings);
  }
  SVELTE_DIR.lastIndex = 0;
  while ((m = SVELTE_DIR.exec(content)) !== null) found.add(m[1]);

  if (opts.contextsOnly) {
    for (const s of strings) addAll(found, s);
    return found;
  }

  // 3. Template literals anywhere: `card ${open ? 'card-open' : ''}`.
  for (let i = content.indexOf('`'); i !== -1 && i < content.length;) {
    const next = scanTemplate(content, i, strings);
    i = content.indexOf('`', next);
  }
  for (const s of strings) addAll(found, s);

  // 4. Outside class contexts: a quoted word is kept when it has a dash or is
  //    a class the bundle has ('card', 'dark').
  BARE_STRING.lastIndex = 0;
  while ((m = BARE_STRING.exec(content)) !== null) {
    const c = m[1].trim();
    if (!c.includes(' ') && (c.includes('-') || isKnown(c))) found.add(c);
  }

  // 4b. Class lists in plain strings: theme objects and variant maps
  //     ({ base: 'display-flex gap-8 dark:background-gray-800' }).
  QUOTED_LIST.lastIndex = 0;
  while ((m = QUOTED_LIST.exec(content)) !== null) {
    const tokens = (m[1] || m[2] || '').trim().split(/\s+/);
    if (tokens.length > 1 && tokens.every(t => LIST_TOKEN.test(t)) && tokens.some(t => t.includes('-') || isKnown(t))) {
      tokens.forEach(t => found.add(t));
    }
  }

  return found;
}

// ─── CSS parser ───────────────────────────────────────────────────────────────
function parseCSS(css) {
  const blocks = [];
  let i = 0, len = css.length;

  while (i < len) {
    while (i < len && /\s/.test(css[i])) i++;
    if (i >= len) break;

    if (css[i] === '/' && css[i+1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end === -1) break;
      blocks.push({ type: 'comment', raw: css.slice(i, end + 2) });
      i = end + 2;
      continue;
    }

    if (css[i] === '@') {
      let bs = i;
      while (bs < len && css[bs] !== '{' && css[bs] !== ';') bs++;
      if (bs >= len) break;
      if (css[bs] === ';') { blocks.push({ type: 'at-simple', raw: css.slice(i, bs + 1) }); i = bs + 1; continue; }
      let depth = 0, j = bs;
      while (j < len) {
        if (css[j] === '{') depth++;
        else if (css[j] === '}' && --depth === 0) { j++; break; }
        j++;
      }
      blocks.push({ type: 'at-block', raw: css.slice(i, j) });
      i = j;
      continue;
    }

    let bs = i;
    while (bs < len && css[bs] !== '{') bs++;
    if (bs >= len) break;
    let be = bs;
    while (be < len && css[be] !== '}') be++;
    if (be >= len) break;
    blocks.push({ type: 'rule', selector: css.slice(i, bs).trim(), raw: css.slice(i, be + 1) });
    i = be + 1;
  }
  return blocks;
}

// ─── Selector usage check ─────────────────────────────────────────────────────
// Classes inside :where() / :is() / :not() / :has() are conditions on the
// element (`:where(.dark) .dark\:x`, `:not(.light)`), not what the rule styles,
// so they neither keep nor drop a rule.
const PSEUDO_ARGS = /:(?:where|is|not|has|matches)\((?:[^()]|\([^()]*\))*\)/g;
// A class token: word characters, hyphens and backslash escapes (`md\:x`, `w-1\/2`).
const CLASS_TOKEN = /\.((?:[\w-]|\\.)+)/g;

// Theme roots: the classes that switch a theme on (`.dark`, `.light`). A
// selector made only of these and of elements/attributes (`:root.dark`,
// `html.light`, `[data-theme="dark"]`) is always kept, because the class is
// usually set from JavaScript or on the server, where no scan can see it.
const THEME_ROOTS = new Set(['dark', 'light']);

/** One selector of a list: used if it has no classes besides theme roots, or one of them is used. */
function partUsed(part, usedSet) {
  const outer = part.replace(PSEUDO_ARGS, '');
  const classes = (outer.match(CLASS_TOKEN) || [])
    .map(cm => cm.slice(1).replace(/\\(.)/g, '$1'))
    .filter(c => !THEME_ROOTS.has(c));
  // No classes (`*`, `html`, `:root`, `::before`, `[data-theme="dark"]`) — keep.
  // Before v2.10.1 any selector that merely *contained* "body", "html", "*" or
  // ":root" was kept, so `.card-body`, `.modal-body` etc. were never purged.
  if (!classes.length) return true;
  return classes.some(c => usedSet.has(c));
}

/**
 * A rule is kept when any selector in its list is used. Before v2.13 the list
 * was judged as one unit, so `[data-theme="dark"], .dark { …tokens… }` was
 * dropped whenever the page never wrote `class="dark"` literally.
 */
function selectorUsed(selector, usedSet) {
  return splitSelectors(selector).some(part => partUsed(part, usedSet));
}

// ─── @media / @keyframes filter ──────────────────────────────────────────────
function filterAtBlock(raw, usedSet) {
  const headerMatch = raw.match(/^([^{]+)\{/);
  if (!headerMatch) return raw;
  const atRule = headerMatch[1].trim();

  // Always keep keyframes, font-face
  if (atRule.startsWith('@keyframes') || atRule.startsWith('@font-face')) return raw;

  // For @media — filter inner rules
  const innerStart = raw.indexOf('{') + 1;
  const innerEnd   = raw.lastIndexOf('}');
  const inner      = raw.slice(innerStart, innerEnd);

  const kept = [];
  const ruleRe = /([^{]+)\{([^}]+)\}/g;
  let m;
  while ((m = ruleRe.exec(inner)) !== null) {
    if (selectorUsed(m[1].trim(), usedSet)) {
      kept.push(`  ${m[1].trim()} { ${m[2].trim()} }`);
    }
  }
  return kept.length ? `${atRule} {\n${kept.join('\n')}\n}` : null;
}

// ─── Minifier ─────────────────────────────────────────────────────────────────
function minify(css) {
  // Tokenizer-based: keeps the descendant space in `.a :hover` / `.x ::part()`,
  // strings, url() and escapes, which the old regex minifier collapsed.
  return require('./minify-css.js').minifyCSS(css).trim();
}

// The bundle's class names, cached per stylesheet text.
let knownCache = { css: null, set: null };
function knownClasses(css) {
  if (knownCache.css !== css) knownCache = { css, set: selectorClasses(css) };
  return knownCache.set;
}

// ─── Main purge function ──────────────────────────────────────────────────────
/**
 * @param {object} opts
 * @param {string}   opts.css         Full source CSS string (santy.css contents)
 * @param {string[]} opts.content     Array of file paths OR raw content strings to scan
 * @param {string[]} [opts.safelist]  Class names to always keep
 * @param {boolean}  [opts.minify]    Minify output (default true)
 * @param {boolean}  [opts.keyframes] 'used' (default): drop @keyframes no kept
 *                                    text names; 'all': keep every one
 * @param {string}   [opts.extraText] CSS added after purging (generated rules),
 *                                    whose keyframe names must survive too
 * @returns {{ css: string, stats: object }}
 */
function purge({ css, content = [], safelist = [], minifyOutput = true, keyframes = 'used', extraText = '' }) {
  const usedClasses = new Set(safelist);
  // Undashed words outside class contexts count only when the bundle has them.
  const known = content.length ? knownClasses(css) : null;

  for (const item of content) {
    // item is either a file path or raw content
    let text = item;
    if (typeof item === 'string' && fs.existsSync(item) && !item.includes('\n')) {
      try { text = fs.readFileSync(item, 'utf8'); } catch (_) { text = item; }
    }
    extractClasses(text, known).forEach(c => usedClasses.add(c));
  }

  const blocks = parseCSS(css);
  const kept = [];
  let keptRules = 0, droppedRules = 0;

  for (const block of blocks) {
    if (block.type === 'comment')  { kept.push(block.raw); continue; }
    if (block.type === 'at-simple'){ kept.push(block.raw); continue; }

    if (block.type === 'at-block') {
      // @keyframes are decided after every rule, by name (see below).
      const kf = keyframes !== 'all' && /^@(?:-[a-z]+-)?keyframes\s+([^\s{]+)/.exec(block.raw);
      if (kf) { kept.push({ keyframes: kf[1].replace(/^["']|["']$/g, ''), raw: block.raw }); continue; }
      const filtered = filterAtBlock(block.raw, usedClasses);
      if (filtered) { kept.push(filtered); keptRules++; }
      else droppedRules++;
      continue;
    }

    if (block.type === 'rule') {
      if (selectorUsed(block.selector, usedClasses)) {
        kept.push(block.raw); keptRules++;
      } else droppedRules++;
    }
  }

  // Keep a @keyframes block only when its name appears in the kept CSS (an
  // animation / animation-name value, or a variable that holds it) or in
  // extraText. Before v2.13 every keyframe was kept, so a purged santy-next
  // carried ~24 KB of animations no class used.
  const keptText = kept.filter(k => typeof k === 'string').join('\n') + '\n' + extraText;
  // Only declaration bodies count: a selector list such as
  // `.scroll-opacity-out, [class*="on-scroll:"] { animation: none }` names no keyframe.
  const bodies = (keptText.replace(/\/\*[\s\S]*?\*\//g, ' ').match(/\{[^{}]*\}/g) || []).join(' ');
  const words = new Set(bodies.match(/[\w-]+/g) || []);
  const rawOutput = kept.map(k => {
    if (typeof k === 'string') return k;
    if (words.has(k.keyframes)) { keptRules++; return k.raw; }
    droppedRules++;
    return null;
  }).filter(k => k !== null).join('\n');
  const output    = minifyOutput ? minify(rawOutput) : rawOutput;

  return {
    css: output,
    stats: {
      classesFound: usedClasses.size,
      rulesKept:    keptRules,
      rulesDropped: droppedRules,
      originalSize: Buffer.byteLength(css, 'utf8'),
      outputSize:   Buffer.byteLength(output, 'utf8'),
    }
  };
}

// ─── File-based helper ────────────────────────────────────────────────────────
// Default source: the package's santy-next.css (before v2.13, ./santy.css in
// the current folder, which only exists in a checkout of this repo).
const DEFAULT_CSS = () => [path.join(__dirname, '..', 'dist', 'santy-next.css'), path.join(__dirname, '..', 'santy-next.css')]
  .find(f => fs.existsSync(f)) || path.join(__dirname, '..', 'dist', 'santy-next.css');

function purgeFiles({ cssFile = DEFAULT_CSS(), inputDirs = ['.'], safelist = [], minifyOutput = true } = {}) {
  const css = fs.readFileSync(cssFile, 'utf8');
  const files = [];
  inputDirs.forEach(d => walkDir(d, files));
  const sourceFiles = files.filter(f => EXTS.includes(path.extname(f).toLowerCase()));
  return purge({ css, content: sourceFiles, safelist, minifyOutput });
}

module.exports = { purge, purgeFiles, extractClasses, selectorUsed, knownClasses, walkDir, minify, EXTS };
