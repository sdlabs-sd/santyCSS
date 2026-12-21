'use strict';
/**
 * vite-plugin-santycss
 *
 * Build: writes only the CSS your content uses. Rules for used classes come
 * from the bundle you import; classes the bundle doesn't have (arbitrary
 * values such as padding-137 or md:width-1-of-7) are generated.
 * Dev: serves the whole bundle plus generated classes, so every class works
 * as soon as you type it. A new arbitrary value updates the stylesheet in
 * place, without reloading the page.
 *
 * Usage in vite.config.js:
 *
 *   import santycss from 'santycss/vite';
 *
 *   export default {
 *     plugins: [
 *       santycss({
 *         content: ['./index.html', './src/**\/*.{html,jsx,tsx,vue,svelte}'],
 *         safelist: ['display-none', 'animation-spin'],
 *       })
 *     ]
 *   };
 *
 * Then import any SantyCSS bundle as usual:
 *
 *   import 'santycss/css/next';   // or 'santycss/css', 'santycss/css/start', ...
 *
 * Every santy*.css file inside the santycss package is handled this way.
 * Your own stylesheets are never touched. Options:
 *   cssFile    always use this CSS file as the base, whatever was imported
 *   devMode    'full' (default) | 'purge': purge in dev too
 *   arbitrary  false: only take classes from the bundle, generate nothing
 *   layer      true | 'name': wrap SantyCSS in a cascade layer (see README,
 *              "Running alongside Tailwind")
 */

const path = require('path');
const fs   = require('fs');

const PREFIX  = '\0santycss:';
const PKG_DIR = __dirname;
const SANTY_CSS = /^santy[\w.-]*\.css$/;

function loadGenerator() {
  return require('./lib/generate');
}

/** True for a SantyCSS stylesheet that ships inside this package. */
function isSantyBundle(file) {
  const rel = path.relative(PKG_DIR, file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
  return SANTY_CSS.test(path.basename(file)) && !rel.includes('node_modules');
}

module.exports = function santycssVitePlugin(opts = {}) {
  const {
    content   = [],
    safelist  = [],
    cssFile   = null,   // optional: always use this file as the base
    devMode   = 'full', // 'full' = whole bundle + generated in dev | 'purge' = purge in dev too
    arbitrary = true,
    layer     = false,
  } = opts;
  const contentList = Array.isArray(content) ? content : [content];

  let isBuild = false;
  let logger  = console;
  // virtual id → signature of what was generated, to skip no-op HMR updates
  const loaded = new Map();
  let warnedUnmatched = false;

  function build(id) {
    const source = cssFile || id.slice(PREFIX.length);
    const purge = isBuild || devMode === 'purge';
    const { generate, expandContent } = loadGenerator();
    if (purge && expandContent(contentList).length === 0) {
      logger.warn('[santycss] No content files matched `content`, so nothing was purged. Pass content: [\'./index.html\', \'./src/**/*.{js,jsx,ts,tsx,vue}\'].');
      return { css: fs.readFileSync(source, 'utf8'), signature: '' };
    }
    const { css, stats } = generate({
      base: source, content: contentList, safelist, arbitrary, purge, minify: isBuild, layer,
    });
    if (isBuild) {
      const gen = stats.generated.length ? `, ${stats.generated.length} generated` : '';
      logger.info(`[santycss] ${path.basename(source)}: ${(stats.baseSize / 1024).toFixed(1)} KB → ${(stats.outputSize / 1024).toFixed(1)} KB (${stats.fromBundle} classes from the bundle${gen})`);
    }
    if (stats.unmatched && stats.unmatched.length && !warnedUnmatched) {
      warnedUnmatched = true;
      logger.warn(`[santycss] No files match ${stats.unmatched.map(p => `'${p}'`).join(', ')} in \`content\`. Check the path.`);
    }
    if (stats.unknown.length) {
      logger.warn(`[santycss] Not SantyCSS classes, maybe typos: ${stats.unknown.slice(0, 10).join(', ')}${stats.unknown.length > 10 ? ', …' : ''}`);
    }
    // In full dev mode only generated classes change the CSS; when purging,
    // every used class does.
    const signature = purge ? `${stats.classesFound}:${stats.outputSize}` : stats.generated.join(' ');
    return { css, signature };
  }

  return {
    name: 'vite-plugin-santycss',
    enforce: 'pre',

    configResolved(config) {
      isBuild = config.command === 'build';
      logger  = config.logger || console;
      if (cssFile && !fs.existsSync(cssFile)) {
        logger.warn(`[santycss] cssFile not found: ${cssFile}`);
      }
    },

    async resolveId(id, importer, options) {
      if (id.startsWith(PREFIX)) return id;
      if (!/santy/.test(id)) return null;
      const resolved = await this.resolve(id, importer, { ...options, skipSelf: true });
      if (!resolved || resolved.external) return null;
      const file = resolved.id.split('?')[0];
      if (!isSantyBundle(file)) return null;
      // The id keeps its .css ending so Vite still treats it as a stylesheet.
      return PREFIX + file;
    },

    load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const { css, signature } = build(id);
      loaded.set(id, signature);
      return css;
    },

    // When a content file changes, rebuild the stylesheet and hot-update it
    // (no page reload) if the generated CSS actually changed.
    handleHotUpdate({ file, server, modules }) {
      const { EXTS } = require('./lib/purge-core');
      if (!EXTS.includes(path.extname(file).toLowerCase()) || !loaded.size) return;
      const extra = [];
      for (const [id, previous] of loaded) {
        const { signature } = build(id);
        if (signature === previous) continue;
        const mod = server.moduleGraph.getModuleById(id);
        if (mod) {
          server.moduleGraph.invalidateModule(mod);
          extra.push(mod);
        }
      }
      return extra.length ? [...modules, ...extra] : undefined;
    },
  };
};

module.exports.default = module.exports;
