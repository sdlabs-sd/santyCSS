# SantyCSS adoption audit (v2.10.0)

**Question:** what stops a Tailwind user from switching, and what would make SantyCSS popular?

> **Status:** P0 #1–5 and the migrator's correctness problems in #6 are fixed on `main` (see the Unreleased section of [CHANGELOG.md](CHANGELOG.md)), along with two bugs found while fixing them: `santycss/postcss` crashed on every run, and the purger never dropped rules whose selectors contained `body`, `html`, `*` or `:root`. They reach npm users with the next version bump. #7–10 and P2 are still open.

**Method:** I installed the packed npm tarball (`npm pack`) into a fresh Vite 6 project, ran the documented CLI commands against it, put a realistic React/Tailwind component through the migrator, and measured the shipped CSS. `npm test` passes (246/246). npm download figures and GitHub stars could not be fetched from this environment, so this audit has no adoption numbers. Add them before you set targets.

---

## Verdict

The idea has a real audience: readable class names with literal pixel values, a finished default look, no build step, and markup that AI tools write correctly. But a developer who tries it today the way a Tailwind user would (npm, Vite, a dark-mode toggle, the migrator) hits a broken step within ten minutes. **Fix the first-run path before you spend effort on promotion.** Launching now spends your one chance at a first impression on bugs.

Don't aim to *replace* Tailwind across the board yet. Win the niches where SantyCSS is already better, then grow out from them (see Positioning).

---

## P0 bugs: the first ten minutes

| # | Problem | Evidence | Fix |
|---|---|---|---|
| 1 | **The Vite plugin doesn't work when installed from npm.** It defaults to `<pkg>/santy.css`, but the package only ships `dist/`. | `[santycss] Cannot find …/node_modules/santycss/santy.css`. The build shipped **436 KB / 60 KB gz** for a page with 6 classes. | Default `cssFile` to `../dist/santy.css`, as `postcss/index.js` already does. Add a CI test that installs the tarball into a Vite project. |
| 2 | **The Vite plugin only intercepts imports ending in `santy.css`.** The README tells people to `import 'santycss/css/next'`, which resolves to `santy-next.css`, so the plugin never purges it. | Same build as #1. With `cssFile` set and `import 'santycss/css'`, the output was **1.64 MB / 195 KB gz**: it purged nothing useful. | Match every `santy*.css` entry, and purge whichever file was imported. |
| 3 | **`dark:` utilities ignore the theme toggle.** They're wrapped only in `@media (prefers-color-scheme: dark)`, while the semantic tokens and components switch on `.dark` / `[data-theme="dark"]`. A site with a light/dark switch gets mixed themes. | `dist/santy-next.css:3546`. The file has no `.dark .dark\:…` selector. | Emit `.dark .dark\:x, [data-theme=dark] .dark\:x` too, with a config option (`darkMode: "media" | "class" | "both"`). |
| 4 | **`migrate --from=tailwind <path>` ignores the path and rewrites the whole current directory.** | `node migrate.js --from=tailwind --dry-run file.jsx` listed **44 unrelated files** (1,888 replacements), including the repo's own SantyCSS pages and PHP. Without `--dry-run` it would have written to all of them. | Accept positional paths as the SantyCSS migrator does. Refuse to run with no path. Require `--write` to change files. Make dry-run the default. |
| 5 | **`npx santycss init` contradicts the README.** The starter page links `santy.css` (1.9 MB, 220 KB gz) rather than `santy-next.css`, uses `btn btn-primary` rather than `button button-primary`, and its body text advertises the deprecated names (`add-padding-24, make-flex, set-text-18`). | `cli.js:26-63` | Generate the README's quick-start page. |

## P1: gaps a Tailwind user notices in week one

**6. Migrator coverage is about 45%, and some of it is wrong.** On one typical card component it converted 17 of ~38 classes:
- It skipped every `` className={`…`} `` template literal. That's how most React code writes conditional classes.
- It left every variant alone: `hover:`, `focus:`, `md:`, `dark:`.
- It didn't map `text-white` (→ `color-white`) or arbitrary values (`w-[137px]` → `width-137`).
- `space-y-1` → `gap-y-4` is **wrong**. `gap` does nothing on a block container.
- Unmapped classes only appear with `--report`, so users think the migration is complete.

The migrator is the bridge from Tailwind, so it needs to reach about 95% on real projects. Build a corpus (a few open-source Tailwind apps and the official Tailwind examples), report coverage in CI, and print unmapped classes by default.

**7. No build-time generator.** Tailwind ships only the CSS you use, by default. SantyCSS ships a 60–200 KB file and expects you to purge it. The JIT engine (`santy-jit.js`) already knows how to generate any class from its name, but it runs in the browser. Turn it into a build-time scanner (a Vite and PostCSS plugin that reads content files and writes only the classes it finds, arbitrary values included). That single change answers "it's too big", "the Vite plugin is a purger", and "no arbitrary values without runtime JS".

**8. No cascade layers.** `santy-next.css` has no `@layer`, so mixing it with other CSS (including Tailwind, during a gradual migration) comes down to specificity and file order. Wrap reset, components and utilities in `@layer santy.base, santy.components, santy.utilities`.

**9. Too many ways in.** The README offers `santy-next`, `santy-start`, `santy-core`, `santy.min`, `santy.css` and 10 modular files, plus old and new names, three button systems in the classic bundles, and 31,913 names in the classmap. A newcomer can't tell which to choose. Tailwind has one entry point. Make `santy-next.css` the only documented default, and move the rest to an "Advanced / legacy" page.

**10. Trust.** v2.10 renamed 1,632 classes in a *minor* release. The aliases soften that, but teams choosing a framework read it as instability, and that worry costs more adoption than the rename gains. Publish a stability policy: semver, no renames outside majors, a v3 date, and a deprecation window.

## P2: repo and package hygiene (first impressions on GitHub)

- The repo root has **19 marketing HTML pages, six demo sites** (brewery, school, saloon…), a **WordPress page builder**, a Figma plugin, and **22 CSS files duplicated byte-for-byte** between the root and `dist/`. The pack is 12 MB. A visitor sees a website, not a library. Move the site to `site/` (or a separate repo), demos to `examples/`, the WordPress and Figma plugins to their own repos, and build the root CSS only into `dist/`.
- The npm package unpacks to **10.5 MB**, mostly icons, the classmap and `build.js` (368 KB). Publish icons as `@santycss/icons`, and consider moving the React, Vue and merge adapters to scoped packages too.
- Class markup is **about 1.4× longer** than the same Tailwind (404 vs 288 characters on the card above). That's the honest trade-off, and the README already says so. Keep saying it, and show the gzipped HTML difference, which is small.

---

## Positioning: where SantyCSS can win

Tailwind's moat is its ecosystem (shadcn/ui, Tailwind Plus, IntelliSense, every starter template), not its class names. Attacking it head-on fails. Pick wedges where SantyCSS is already ahead:

1. **AI-written UI.** Whole-word class names that predict themselves are a genuine advantage for LLMs and for the people reviewing their output. Prove it: publish a benchmark of N prompts × M models that compares the rate of valid class names, the rendered result, and how fast a human can edit it, against Tailwind. Then ship `llms.txt`, an MCP server that validates and autocompletes against `santy-classmap.json`, and list SantyCSS in the AI app builders' "CSS framework" options. **This is the headline story.**
2. **No-build and CDN sites:** WordPress, Webflow, static HTML, Django and Rails templates, email. Here Tailwind needs a build step and SantyCSS doesn't.
3. **Beginners and teaching.** `padding-24` reads without a lookup. Courses and bootcamps are a distribution channel.
4. **Developers who want a finished look** (the Bootstrap/Pico crowd who find Tailwind sites all look alike). Persimmon is a differentiator, so show it off.

## Growth plan

**Phase 1: make it work (2–3 weeks)**
- Fix P0 #1–5. Add an end-to-end CI job that installs the tarball into Vite, Next.js and Astro projects and checks the output size.
- Add the `darkMode` config option, cascade layers, and one documented entry point.

**Phase 2: make switching cheap (1–2 months)**
- A build-time generator (from the JIT), so production CSS is 5–15 KB with zero config.
- A migrator at 95% coverage on a published corpus, with variants, template literals, `cn()`/`clsx()` calls and arbitrary values. A "paste your Tailwind" converter on the playground.
- `npm create santycss@latest` with Vite, Next, Astro and plain-HTML templates.
- Publish the VS Code extension on the Marketplace **and** Open VSX (Cursor and Windsurf use Open VSX), and the Prettier plugin on npm.
- A copy-paste component gallery in HTML, React and Vue: the shadcn model, without the Tailwind dependency.

**Phase 3: tell people (after Phases 1–2 ship)**
- Lead with the AI benchmark: a blog post, Show HN, r/webdev (credit the Reddit thread whose feedback drove the v2.10 renames), dev.to, Product Hunt.
- A "Tailwind → SantyCSS in 10 minutes" video that runs the migrator on a real open-source app.
- A showcase page, GitHub Discussions or Discord, and "good first issue" labels.
- Track weekly npm downloads, jsDelivr hits, stars, migrator runs (opt-in), and how many visitors open the playground.

## What not to do yet

- No more component families, animations or icon sets. Breadth isn't the bottleneck; reliability and focus are.
- Don't claim "Tailwind replacement" in headlines until the build plugin and migrator are solid. A credible "Tailwind alternative for AI-written and no-build sites" beats an overclaim that HN commenters can disprove in five minutes.
