#!/usr/bin/env node
/**
 * SantyCSS CLI  —  npx santycss <command>
 *
 *   init [dir]      Scaffold a starter index.html wired to the SantyCSS CDN
 *   build           Build custom CSS from santy.config.json (colors, prefix, breakpoints…)
 *   generate [...]  Write only the CSS your content uses (see lib/generate-cli.js)
 *   purge [...]     Strip unused classes (same flags as before — see purge.js)
 *   migrate [...]   Convert Tailwind or Bootstrap classes (see migrate.js)
 *   validate [...]  Check class names in files or a list (see lib/validate-cli.js)
 *   lookup <class>  Show the CSS behind a class, or search the classes
 *   mcp             MCP server over stdio (see lib/mcp-server.js)
 *   classes         Print class count + classmap location
 *   --version, -v   Print the installed version
 *   --help          Show this help
 *
 * Backward compatible: `npx santycss --input=src` still runs the purger, but
 * only for the purger's own flags. Any other unknown flag is an error: before
 * v2.13 `santycss --version` ran the purger and overwrote santy.min.css.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const args = process.argv.slice(2);
const cmd = args[0];

const CDN = 'https://cdn.jsdelivr.net/npm/santycss@2/dist';

// The purger's flags, which still work without the `purge` command.
const PURGE_FLAGS = new Set(['input', 'out', 'css', 'keep', 'safelist', 'verbose', 'stats', 'no-minify', 'force']);
/** True when every argument is one of the purger's own flags (`--input=src --out=x.css`). */
function isLegacyPurge(argv) {
  return argv.length > 0 && argv.every(a => {
    const m = /^--([\w-]+)(?:=.*)?$/.exec(a);
    return m && PURGE_FLAGS.has(m[1]);
  });
}

const STARTER_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My SantyCSS App</title>
  <!-- SantyCSS: Persimmon theme + components + utilities, one file, no build step -->
  <link rel="stylesheet" href="${CDN}/santy-next.css">
</head>
<body>

  <section class="shell display-flex flex-column align-center text-center padding-y-96">
    <span class="badge badge-primary margin-bottom-16">SantyCSS starter</span>
    <h1 class="text-size-36 md:text-size-48 margin-0 margin-bottom-16">
      Plain-English CSS. No build step.
    </h1>
    <p class="text-size-18 color-text-muted margin-0 margin-bottom-32 max-width-512">
      Edit this file and refresh. Class names read like sentences: padding-24 is 24px of padding.
    </p>
    <div class="display-flex flex-wrap justify-center gap-12">
      <a class="button button-primary button-lg" href="https://santycss.com/docs.html">Read the docs</a>
      <a class="button button-outline button-lg" href="https://santycss.com/classes.html">Class reference</a>
    </div>
  </section>

  <section class="shell display-grid gap-24 md:grid-columns-3 padding-bottom-96">
    <article class="card">
      <h3 class="card-title">Utilities</h3>
      <p class="card-text">display-flex, padding-24, radius-12. Every class is property-value, and numbers are pixels.</p>
    </article>
    <article class="card">
      <h3 class="card-title">Components</h3>
      <p class="card-text">Button, card, navbar, input, badge, alert, modal, tabs and pricing. No JavaScript needed.</p>
    </article>
    <article class="card">
      <h3 class="card-title">Dark mode</h3>
      <p class="card-text">Add class="dark" to &lt;html&gt;. The theme and every dark: utility switch with it.</p>
    </article>
  </section>

</body>
</html>
`;

function help() {
  console.log(`
SantyCSS CLI

  npx santycss init [dir]     Scaffold a starter index.html (default: current dir)
  npx santycss build          Build custom CSS from santy.config.json in the current dir
                              (keys: colors, spacing, fontSizes, breakpoints, prefix, output)
  npx santycss generate <content…> --out=<file> [--base=next|start|core|full] [--watch]
                              Write only the CSS your files use, arbitrary values
                              included (padding-137, md:width-1-of-7)
  npx santycss purge --input=src [--out=santy.min.css] [--css=<file>] [--keep=a,b]
                              Remove unused classes (default source: the installed
                              santy-next.css)
  npx santycss migrate <paths…> [--write] [--diff --check --components]
                              Update pre-2.10 SantyCSS names to the current grammar
                              (add-padding-24 → padding-24, make-flex → display-flex).
                              Previews by default; --write applies the changes.
  npx santycss migrate --from=tailwind|bootstrap <paths…> [--write] [--report]
                              Convert another framework's classes to SantyCSS.
                              Previews by default; --write applies the changes.
  npx santycss validate <paths…> [--strict] [--json]
                              Check the class names in your files: old names, unknown
                              variants, typos. Exits 1 on problems, for CI.
                              --class="padding-24 md:display-flex" checks a list instead
  npx santycss lookup <class> Show the CSS behind a class, or search by words
                              (lookup padding-24, lookup "font-size: 18px")
  npx santycss mcp            Start the MCP server for AI coding tools (stdio)
  npx santycss classes        Show class count from the bundled classmap
  npx santycss --version      Print the installed version
  npx santycss --help         This help

Docs: https://santycss.com
`);
}

if (cmd === 'init') {
  const dir = args[1] ? path.resolve(args[1]) : process.cwd();
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, 'index.html');
  if (fs.existsSync(target)) {
    console.error(`❌  ${target} already exists — not overwriting.`);
    process.exit(1);
  }
  fs.writeFileSync(target, STARTER_HTML);
  console.log(`✅  Created ${target}`);
  console.log('   Open it in a browser — no build step needed.');
} else if (cmd === 'build') {
  // Build from ./santy.config.json (or SANTY_CONFIG). Defaults output to ./santy-dist
  // so a custom build never overwrites the files inside node_modules.
  const cfgPath = process.env.SANTY_CONFIG || path.join(process.cwd(), 'santy.config.json');
  let cfg = {};
  if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  if (!cfg.output) {
    cfg.output = './santy-dist';
    // A private temp folder (not a predictable /tmp name), removed on exit.
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-config-'));
    const tmpCfg = path.join(tmpDir, 'santy.config.json');
    fs.writeFileSync(tmpCfg, JSON.stringify(cfg));
    process.on('exit', () => { try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) { /* already gone */ } });
    process.env.SANTY_CONFIG = tmpCfg;
  } else {
    process.env.SANTY_CONFIG = cfgPath;
  }
  require('./build.js');
} else if (cmd === 'generate') {
  process.exitCode = require('./lib/generate-cli').main(args.slice(1));
} else if (cmd === 'classes') {
  const mapPath = path.join(__dirname, 'dist', 'santy-classmap.json');
  if (!fs.existsSync(mapPath)) {
    console.error('❌  classmap not found. Reinstall santycss or run node build.js.');
    process.exit(1);
  }
  const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  console.log(`SantyCSS v${map.version} — ${map.count.toLocaleString()} classes`);
  console.log(`Classmap: ${mapPath}`);
} else if (cmd === 'migrate') {
  // `npx santycss migrate …` — the documented form. `santycss-migrate` still works
  // when the package is installed locally.
  process.argv.splice(2, 1);
  // migrate.js defaults to the SantyCSS legacy-name rename and handles
  // --from=tailwind / --from=bootstrap itself.
  process.exitCode = require('./migrate.js').main(process.argv.slice(2));
} else if (cmd === 'validate' || cmd === 'lookup') {
  process.exitCode = require('./lib/validate-cli')[cmd](args.slice(1));
} else if (cmd === 'mcp') {
  require('./lib/mcp-server').serve();
} else if (cmd === '--version' || cmd === '-v' || cmd === 'version') {
  console.log(require('./package.json').version);
} else if (cmd === 'purge' || isLegacyPurge(args)) {
  // `santycss purge --input=src` or legacy `santycss --input=src`
  if (cmd === 'purge') process.argv.splice(2, 1);
  require('./purge.js');
} else if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
  help();
} else if (cmd.startsWith('-')) {
  console.error(`Unknown option: ${cmd}. Run \`npx santycss --help\` for the commands.`);
  process.exit(1);
} else {
  console.error(`Unknown command: ${cmd}`);
  help();
  process.exit(1);
}
