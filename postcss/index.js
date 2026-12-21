'use strict';
/**
 * postcss-santycss
 *
 * PostCSS plugin: writes only the SantyCSS your content uses, arbitrary values included.
 *
 * Usage in postcss.config.js:
 *
 *   const santycss = require('santycss/postcss');
 *
 *   module.exports = {
 *     plugins: [
 *       santycss({
 *         content: ['./src/**\/*.{html,js,jsx,ts,tsx,vue,svelte}'],
 *         safelist: ['animation-spin', 'display-none'],
 *       }),
 *     ],
 *   };
 *
 * and in your main stylesheet, where SantyCSS should go:
 *
 *   @santycss;
 *
 *   .my-own-rule { … }
 *
 * Where the framework goes (v2.13):
 *   - A file with an `@santycss;` statement gets the framework in its place.
 *     Every other file only has its `@apply` expanded, so CSS modules and
 *     component styles no longer each get a full copy.
 *   - No marker anywhere: the files named by the `entry` option get it (paths
 *     or globs), or, without `entry`, the first file this plugin processes,
 *     with a warning. Your own rules follow the framework, so they win.
 *
 * Options:
 *   content    files, folders and globs to scan for class names
 *   safelist   classes to always include (names built at runtime)
 *   base       'next' (default) | 'start' | 'core' | 'full' | path to a CSS file
 *   sourceFile path to a CSS file (same as a path in `base`)
 *   entry      file(s) that get the framework when they have no marker
 *   apply      expand @apply (default true)
 *   arbitrary  generate classes the bundle lacks (default true)
 *   layer      true | 'name': wrap SantyCSS (not your rules) in a cascade layer
 */

const path = require('path');
const fs   = require('fs');
const { generate, resolveBase, wrapLayer, expandContent } = require('../lib/generate');
const { buildIndex, expandApply } = require('../lib/apply');

const PLUGIN = 'postcss-santycss';
const MARKER = 'santycss';

/** The @apply index for one base file, rebuilt when the file changes. */
const applyIndexCache = new Map();
function utilityIndex(baseFile, sourceCSS) {
  let mtime = 0;
  try { mtime = fs.statSync(baseFile).mtimeMs; } catch (_) { /* in-memory */ }
  const hit = applyIndexCache.get(baseFile);
  if (hit && hit.mtime === mtime) return hit.index;
  const index = buildIndex(sourceCSS);
  applyIndexCache.set(baseFile, { mtime, index });
  return index;
}

/** Does `file` match one of the entry paths or globs? */
function matchesEntry(file, entries) {
  if (!file || !entries.length) return false;
  const abs = path.resolve(file);
  return entries.some(e => {
    if (!/[*?{]/.test(e)) return path.resolve(e) === abs;
    return expandContent(e).some(f => path.resolve(f) === abs);
  });
}

module.exports = (opts = {}) => {
  // base: 'next' (the default since v2.13, as the README says; it was 'full')
  const {
    content = [], safelist = [], sourceFile = null, base = 'next',
    apply = true, arbitrary = true, layer = false,
  } = opts;
  const entries = [].concat(opts.entry || []).filter(Boolean);
  const baseFile = sourceFile ? path.resolve(sourceFile) : resolveBase(base);
  const contentList = [].concat(content);
  // Without a marker or `entry`, the first file processed is the entry. Its
  // name is kept, so it gets the framework again when it is rebuilt.
  let fallbackEntry = null;
  let warnedFallback = false;
  let warnedEmpty = false;
  let sawMarker = false;

  return {
    postcssPlugin: PLUGIN,
    async Once(root, { result }) {
      const postcss = require('postcss');
      const from = result.opts.from ? path.resolve(result.opts.from) : '<input css>';
      let sourceCSS = null;
      const source = () => (sourceCSS == null ? (sourceCSS = fs.readFileSync(baseFile, 'utf8')) : sourceCSS);

      /* ── @apply: inline utility declarations into the author's own rules ──
         Runs in every file, before the framework goes in, so classes only
         referenced through @apply are expanded rather than purged. */
      if (apply && root.toString().includes('@apply')) {
        const expanded = expandApply(root.toString(), utilityIndex(baseFile, source()));
        for (const warning of expanded.warnings) result.warn(warning, { plugin: PLUGIN });
        root.removeAll();
        postcss.parse(expanded.css).each(node => root.append(node.clone()));
      }

      // Where does the framework go?
      const markers = [];
      root.walkAtRules(MARKER, node => { markers.push(node); });
      if (markers.length) sawMarker = true;
      let inject = markers.length > 0;
      if (!inject && !sawMarker) {
        if (entries.length) inject = matchesEntry(result.opts.from, entries);
        else {
          if (!fallbackEntry) fallbackEntry = from;
          inject = fallbackEntry === from;
          if (inject && !warnedFallback) {
            warnedFallback = true;
            result.warn(`No \`@santycss;\` marker found, so SantyCSS went into the first stylesheet processed (${path.basename(from)}) only. ` +
              'Add `@santycss;` to your main stylesheet, or pass entry: \'./src/main.css\'.', { plugin: PLUGIN });
          }
        }
      }
      if (!inject) return;

      const files = expandContent(contentList);
      if (!files.length && !warnedEmpty) {
        warnedEmpty = true;
        result.warn(contentList.length
          ? `No content files match ${contentList.map(c => `"${c}"`).join(', ')}, so nothing was purged: the whole bundle was included.`
          : 'No `content` option, so nothing was purged: the whole bundle was included. Pass content: [\'./src/**/*.{html,js,jsx,ts,tsx,vue}\'].',
        { plugin: PLUGIN });
      }

      // Tell watchers (postcss-loader, Vite, Parcel…) to rebuild when markup changes.
      for (const file of files) {
        result.messages.push({ type: 'dependency', plugin: PLUGIN, file: path.resolve(file), parent: result.opts.from });
      }

      // Rules for used classes from the base bundle, plus generated rules for
      // arbitrary values the bundle doesn't have (padding-137, md:top-13).
      const generated = files.length
        ? generate({ base: baseFile, content: files, safelist, arbitrary, minify: false, layer })
        : null;
      const framework = generated ? generated.css : wrapLayer(source(), layer);
      if (generated && generated.stats.unknown.length) {
        result.warn(`Not SantyCSS classes, maybe typos: ${generated.stats.unknown.slice(0, 10).join(', ')}`, { plugin: PLUGIN });
      }
      const frameworkNodes = () => postcss.parse(framework).nodes.map(n => n.clone());

      if (markers.length) {
        // The first marker gets the framework; any others are removed.
        const [first, ...rest] = markers;
        first.replaceWith(frameworkNodes());
        rest.forEach(m => m.remove());
      } else {
        // Keep the author's own rules and re-append them *after* the
        // framework, so their declarations still win. @charset, @import and
        // layer-order statements (@layer a, b;) must come first to take
        // effect, so they stay on top.
        const authored = root.nodes.map(n => n.clone());
        const isHead = n => n.type === 'atrule' && (n.name === 'charset' || n.name === 'import' || (n.name === 'layer' && !n.nodes));
        root.removeAll();
        authored.filter(isHead).forEach(node => root.append(node));
        frameworkNodes().forEach(node => root.append(node));
        authored.filter(n => !isHead(n)).forEach(node => root.append(node));
      }

      result.messages.push({
        type: 'santycss',
        plugin: PLUGIN,
        text: `Generated ${(framework.length / 1024).toFixed(1)}KB from ${files.length} files` +
          (generated && generated.stats.generated.length ? ` (${generated.stats.generated.length} arbitrary values)` : ''),
      });
    },
  };
};

module.exports.postcss = true;
