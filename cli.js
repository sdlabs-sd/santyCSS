#!/usr/bin/env node
/**
 * SantyCSS CLI  —  npx santycss <command>
 *
 *   init [dir]      Scaffold a starter index.html wired to the SantyCSS CDN
 *   build           Build custom CSS from santy.config.json (colors, prefix, breakpoints…)
 *   generate [...]  Write only the CSS your content uses (see lib/generate-cli.js)
 *   purge [...]     Strip unused classes (same flags as before — see purge.js)
 *   migrate [...]   Convert Tailwind or Bootstrap classes (see migrate.js)
 *   classes         Print class count + classmap location
 *   --help          Show this help
 *
 * Backward compatible: `npx santycss --input=src` still runs the purger.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const args = process.argv.slice(2);
const cmd = args[0];

const CDN = 'https://cdn.jsdelivr.net/npm/santycss@2/dist';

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
      <a class="button button-primary button-lg" href="https://santycss.santy.in/docs.html">Read the docs</a>
      <a class="button button-outline button-lg" href="https://santycss.santy.in/classes.html">Class reference</a>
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
  npx santycss purge [flags]  Remove unused classes  (--input=, --out=, --css=, --keep=, …)
  npx santycss migrate [paths] [--dry-run --diff --check --components]
                              Update pre-2.10 SantyCSS names to the current grammar
                              (add-padding-24 → padding-24, make-flex → display-flex)
  npx santycss migrate --from=tailwind|bootstrap [flags]
                              Convert another framework's classes to SantyCSS
                              (--input=, --file=, --dry-run, --report)
  npx santycss classes        Show class count from the bundled classmap
  npx santycss --help         This help

Docs: https://santycss.santy.in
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
    const tmpCfg = path.join(os.tmpdir(), `santy-config-${process.pid}.json`);
    fs.writeFileSync(tmpCfg, JSON.stringify(cfg));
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
} else if (cmd === 'purge' || (cmd && cmd.startsWith('--') && cmd !== '--help') || (!cmd && false)) {
  // `santycss purge --input=src` or legacy `santycss --input=src`
  if (cmd === 'purge') process.argv.splice(2, 1);
  require('./purge.js');
} else if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
  help();
} else {
  console.error(`Unknown command: ${cmd}`);
  help();
  process.exit(1);
}
