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
 *         safelist: ['animate-spin', 'make-hidden'],
 *       }),
 *     ],
 *   };
 */

const path = require('path');
const fs   = require('fs');
const { EXTS } = require('../lib/purge-core');
const { generate, resolveBase, wrapLayer } = require('../lib/generate');
const { buildIndex, expandApply } = require('../lib/apply');

function expandGlobs(patterns) {
  const files = [];
  for (const pat of patterns) {
    if (!pat.includes('*')) {
      if (fs.existsSync(pat)) files.push(pat);
      continue;
    }
    const parts  = pat.split(/[/\\]/);
    const base   = parts.slice(0, parts.findIndex(p => p.includes('*'))).join('/') || '.';
    const extMatch = pat.match(/\.([\w,{}]+)$/);
    const exts   = extMatch ? extMatch[1].replace(/[{}]/g,'').split(',') : EXTS;
    function walk(dir) {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = dir + '/' + entry.name;
        if (entry.isDirectory()) walk(full);
        else if (exts.some(e => entry.name.endsWith('.' + e))) files.push(full);
      }
    }
    walk(base);
  }
  return [...new Set(files)];
}

/** Lazily read and cache the framework CSS an @apply / purge run resolves against. */
let applyIndexCache = null;
function utilityIndex(sourceCSS) {
  if (!applyIndexCache) applyIndexCache = buildIndex(sourceCSS);
  return applyIndexCache;
}

module.exports = (opts = {}) => {
  // base: 'full' (santy.css, the default for compatibility) | 'next' | 'start' | 'core' | a CSS file.
  // layer: true | 'name' wraps SantyCSS (not your own rules) in a cascade layer.
  const { content = [], safelist = [], sourceFile = null, base = 'full', apply = true, arbitrary = true, layer = false } = opts;
  const baseFile = sourceFile ? path.resolve(sourceFile) : resolveBase(base);

  return {
    postcssPlugin: 'postcss-santycss',
    async Once(root, { result }) {
      const sourceCSS = fs.readFileSync(baseFile, 'utf8');

      /* ── @apply: inline utility declarations into the author's own rules ──
         Runs before purging, so classes only referenced via @apply are
         expanded rather than stripped as unused. */
      if (apply && root.toString().includes('@apply')) {
        const postcss = require('postcss');
        const expanded = expandApply(root.toString(), utilityIndex(sourceCSS));
        for (const warning of expanded.warnings) {
          result.warn(warning, { plugin: 'postcss-santycss' });
        }
        root.removeAll();
        postcss.parse(expanded.css).each(node => root.append(node.clone()));
      }

      const files = expandGlobs(content);
      if (!files.length && !sourceFile) return;

      // Tell watchers (postcss-loader, Vite, Parcel…) to rebuild when markup changes.
      for (const file of files) {
        result.messages.push({ type: 'dependency', plugin: 'postcss-santycss', file: path.resolve(file), parent: result.opts.from });
      }

      // Rules for used classes from the base bundle, plus generated rules for
      // arbitrary values the bundle doesn't have (padding-137, md:top-13).
      const generated = files.length
        ? generate({ base: baseFile, content: files, safelist, arbitrary, minify: false, layer })
        : null;
      const purged = generated ? generated.css : wrapLayer(sourceCSS, layer);
      if (generated && generated.stats.unknown.length) {
        result.warn(`Not SantyCSS classes, maybe typos: ${generated.stats.unknown.slice(0, 10).join(', ')}`, { plugin: 'postcss-santycss' });
      }

      // Keep the author's own rules and re-append them *after* the framework,
      // so their declarations still win. Before v2.9.0 this step dropped them
      // outright, which made @apply (and any hand-written CSS) disappear.
      const authored = root.nodes.map(n => n.clone());
      // @charset, @import and layer-order statements (@layer a, b;) must come
      // before the framework to take effect, so they stay on top.
      const isHead = n => n.type === 'atrule' && (n.name === 'charset' || n.name === 'import' || (n.name === 'layer' && !n.nodes));
      const head = authored.filter(isHead);

      root.removeAll();
      const postcss = require('postcss');
      head.forEach(node => root.append(node));
      postcss.parse(purged).each(node => root.append(node.clone()));
      authored.filter(n => !isHead(n)).forEach(node => root.append(node));

      result.messages.push({
        type: 'santycss',
        plugin: 'postcss-santycss',
        text: `Generated ${(purged.length / 1024).toFixed(1)}KB from ${files.length} files` +
          (generated && generated.stats.generated.length ? ` (${generated.stats.generated.length} arbitrary values)` : ''),
      });
    },
  };
};

module.exports.postcss = true;
