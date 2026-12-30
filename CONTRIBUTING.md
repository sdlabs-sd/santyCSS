# Contributing to SantyCSS

Thanks for helping make SantyCSS better!

## How the framework is built

All CSS is **generated** by `build.js` — never edit the `.css` files in the repo root
or `dist/` by hand. Change the generator, rebuild, and commit both together.

```bash
git clone https://github.com/sdlabs-sd/santyCSS.git
cd santyCSS
node build.js          # regenerate every bundle into ./ and ./dist/
node test/run-tests.js # run the regression suite
# or simply:
npm test               # build + test in one step
```

There are no runtime dependencies; Node 18+ is all you need.

## Repository layout

| Path | What it is |
| --- | --- |
| `build.js` | The generator — design tokens, utilities, variants, components |
| `santy-jit.js` | Runtime JIT engine (generates classes on the fly in the browser) |
| `cli.js` | `npx santycss` CLI (`init`, `build`, `generate`, `validate`, `lookup`, `migrate`, `mcp`, `classes`) |
| `postcss/`, `vite-plugin-santycss.js` | Build-tool integrations |
| `lib/purge-core.js`, `purge.js` | Tree-shaking / purge tooling |
| `migrate.js` | Tailwind → SantyCSS migration tool |
| `lib/registry.js` → `dist/santy-registry.json` | Every class with its CSS, variants, files and replacement, read from the built CSS |
| `lib/tools.js`, `lib/validate.js`, `lib/style-generator.js` | Validator, search and style generator on top of the registry. `build.js` bundles them for the browser as `dist/santy-tools.js` |
| `lib/mcp-server.js`, `packages/eslint/`, `lib/llms.js` | MCP server, ESLint rule, and the `llms.txt` files |
| `test/` | `run-tests.js`, `css.js`, `tooling.js`, `browser-runtime.js`, `registry.js` and `site.js`, all run in CI |
| `examples/starters/` | One small project per framework, tested by `node test/starters.js [name]` (needs Node 22.24 or later) |
| `bench/` | The AI benchmark: tasks, answers and `score.js` |
| `dist/` | Files published to npm — generated, do not hand-edit |
| `guides/` | The guides on the website, in Markdown. `{{file:path}}` quotes a tested file |
| `site/` | The website (santycss.com): docs pages, demo sites, images. `node scripts/build-site.js` assembles it with the CSS into `_site/` |

## Making a change

1. Fork and create a branch.
2. Edit `build.js` (or the relevant tool file).
3. Run `npm test` — the suite must stay green.
4. Commit the regenerated CSS along with your source change. CI fails if the
   committed CSS doesn't match what `build.js` produces.
5. If you add user-facing classes or features, update `README.md`, the relevant
   docs page, and `CHANGELOG.md`.
6. Sizes, versions and class counts on the site and in the README are generated: mark
   them with `data-stat` (HTML) or `<!--stat:KEY-->` (Markdown) and run `npm run build`.
7. The site menu lives in `scripts/site-nav.js`. After changing it, run `npm run site`.
8. Open a pull request describing *what* changed and *why*.

## Naming conventions

Class names follow the grammar `property-[modifier]-value`, with the CSS
property first and literal pixel values: `display-flex`, `padding-16`,
`text-size-20`, `md:display-none`. [NAMING.md](NAMING.md) has the full rules.

## Never rename or remove a class in a minor release

See [STABILITY.md](STABILITY.md). `npm test` fails if a class name a v2
release shipped is gone. To rename a class, add the new name and keep the old
one as an alias with the same CSS (map it in `lib/naming.js`; `build.js` then emits both). The
old name goes away in the next major.

## Releasing

1. Move the changelog's `[Unreleased]` section under the new version.
2. Bump `version` in `package.json` and run `npm test`.
3. Run `npm run baseline` so the new release's class names are protected too,
   and commit `test/baseline/`.
4. Push to `main`. The publish workflow tests, publishes to npm, and creates a
   GitHub release from that version's changelog section.

## Reporting bugs

Open a GitHub issue with the class names involved, the expected CSS, and the
generated CSS (grep the bundle or check `santy-classmap.json`).
