'use strict';
/**
 * vite-plugin-santycss
 *
 * Vite plugin — purges unused SantyCSS classes at build time.
 * In dev mode it serves the full stylesheet for instant class availability.
 * In build mode it purges and inlines only used classes.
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
 * Every santy*.css file inside the santycss package is purged against
 * `content`. Your own stylesheets are never touched. Pass `cssFile` to
 * purge one specific file instead of the one you imported.
 */

const path = require('path');
const fs   = require('fs');

const PREFIX  = '\0santycss:';
const PKG_DIR = __dirname;
const SANTY_CSS = /^santy[\w.-]*\.css$/;

function loadCore() {
  return require('./lib/purge-core');
}

function expandGlobs(patterns) {
  const { walkDir, EXTS } = loadCore();
  const files = [];
  for (const pattern of patterns) {
    if (fs.existsSync(pattern) && fs.statSync(pattern).isFile()) {
      files.push(pattern);
      continue;
    }
    if (!pattern.includes('*')) {
      if (fs.existsSync(pattern)) walkDir(pattern, files);
      continue;
    }
    const parts   = pattern.split(/[/\\]/);
    const starIdx = parts.findIndex(p => p.includes('*'));
    const baseDir = parts.slice(0, starIdx).join('/') || '.';
    // `*.{html,jsx}` and `*.html` both work.
    const extMatch = pattern.match(/\.\{?([\w,]+)\}?$/);
    const exts = extMatch ? extMatch[1].split(',').map(e => '.' + e) : EXTS;
    const all  = [];
    if (fs.existsSync(baseDir)) walkDir(baseDir, all);
    all.filter(f => exts.includes(path.extname(f).toLowerCase())).forEach(f => files.push(f));
  }
  return [...new Set(files)];
}

/** True for a SantyCSS stylesheet that ships inside this package. */
function isSantyBundle(file) {
  const rel = path.relative(PKG_DIR, file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
  return SANTY_CSS.test(path.basename(file)) && !rel.includes('node_modules');
}

module.exports = function santycssVitePlugin(opts = {}) {
  const {
    content  = [],
    safelist = [],
    cssFile  = null,   // optional: always purge this file instead of the imported one
    devMode  = 'full', // 'full' = serve full CSS in dev | 'purge' = always purge
  } = opts;

  let isBuild = false;
  let logger  = console;
  const loaded = new Set();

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
      const source = cssFile || id.slice(PREFIX.length);
      loaded.add(id);
      const fullCSS = fs.readFileSync(source, 'utf8');

      if (!isBuild && devMode === 'full') {
        return `/* SantyCSS — full (dev) */\n${fullCSS}`;
      }

      const files = expandGlobs(Array.isArray(content) ? content : [content]);
      if (files.length === 0) {
        logger.warn('[santycss] No content files matched `content`, so nothing was purged. Pass content: [\'./index.html\', \'./src/**/*.{js,jsx,ts,tsx,vue}\'].');
        return fullCSS;
      }

      const { css: purgedCSS, stats } = loadCore().purge({
        css: fullCSS,
        content: files,
        safelist,
        minifyOutput: true,
      });

      const pct = (((stats.originalSize - stats.outputSize) / stats.originalSize) * 100).toFixed(1);
      logger.info(`[santycss] ${path.basename(source)}: ${(stats.originalSize/1024).toFixed(1)} KB → ${(stats.outputSize/1024).toFixed(1)} KB (${pct}% smaller)`);

      return `/* SantyCSS — purged */\n${purgedCSS}`;
    },

    // Hot reload: when a source file changes in purge mode, regenerate the CSS.
    handleHotUpdate({ file, server }) {
      if (devMode !== 'purge') return;
      const { EXTS } = loadCore();
      if (!EXTS.includes(path.extname(file))) return;
      for (const id of loaded) {
        const mod = server.moduleGraph.getModuleById(id);
        if (mod) server.moduleGraph.invalidateModule(mod);
      }
      server.ws.send({ type: 'full-reload' });
    },
  };
};

module.exports.default = module.exports;
