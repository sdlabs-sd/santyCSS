# Changelog

All notable changes to SantyCSS are documented here.
The full illustrated changelog lives at [santycss.com/changelog.html](https://santycss.com/changelog.html).

## [Unreleased]

## [2.14.0] — 2026-12-30

Class names, sizes and versions on the website and in the docs now come from the CSS itself, and new tools check yours. No class name changed. Some classic component colours are darker, see Changed.

### Added
- **Starters** for HTML, React, Next.js, Vue, Nuxt, SvelteKit, Astro and WordPress in [`examples/starters`](examples/starters). CI builds each one from the packed package and checks the page in a browser.
- **An AI benchmark** in [`bench`](bench): 60 tasks, three models, SantyCSS and Tailwind under the same checks. Models need the reference file: valid class names rose from 64–74% to about 99% with it, and to 100% after one round of validator messages. Tailwind scored 100% without help.
- `santycss.context.md` covers the names the models got wrong, and the validator suggests the right class for names written as raw CSS (`flex-1`, `white-space-nowrap`, `font-size-18`).
- **Class registry.** `dist/santy-registry.json` (`santycss/registry`) lists every class with its CSS, variants, files and replacement. The build reads it from the CSS it just wrote.
- **`npx santycss validate`** reports unknown classes, old names and wrong variants with file and line, and exits 1. **`npx santycss lookup`** finds a class by name, old name or CSS.
- **`santycss/eslint`**, an ESLint rule for `className`, Vue templates and `cn()` / `clsx()` / `cva()` strings. `--fix` renames old names that have the same CSS.
- **`npx santycss mcp`**, a read-only MCP server: `search_classes`, `get_css_rule`, `validate_classes`, `generate_styles`, `convert_tailwind`, `get_component`, `get_theme_tokens`.
- **`santycss/tools`** and `dist/santy-tools.js` (browser): `validate`, `search`, `css`, `generateStyles`.
- `require('santycss').next`, the path of `santy-next.css`.

### Changed
- **Classic component colours now meet the 4.5:1 contrast minimum.** White text on `make-button style-success` was 2.27:1. The success, danger and warning colours of `make-button` and `btn`, and `make-button style-info`, are darker. So are breadcrumb links, step labels, input add-ons, the active navbar item and notification descriptions. The primary blue and the Persimmon components are unchanged.

### Fixed
- **Modals in Safari:** after dragging selected text inside a modal, the first click on the backdrop did nothing.
- **`santycss.context.md`** gave AI tools wrong breakpoints for `on-mobile:` and `on-tablet:`, gradient names that don't exist, and examples that didn't work with the CDN file it recommends.
- **NAMING.md and the homepage** showed `npx santycss migrate` commands without `--write`, which has been needed since 2.13.0.

### Website
- Phones: the docs, changelog, components, Webflow, reference, icons, templates and playground pages no longer run past the screen edge.
- Each documentation page loads its own stylesheet, written by `santycss generate`, instead of all of `santy.css`: about 5 KB gzipped for the homepage instead of 236 KB.
- The logo is a 13 KB image instead of 545 KB, and the 8px gap around the pages is gone.
- Demo sites and templates carry `noindex`. The Copy Code button leaves it out.
- Scrolling code blocks can be reached with the keyboard, and the contrast check covers every main page.
- The sitemap has dates, the Webflow page has a share image, and links point to the current GitHub organisation.
- [Guides](https://santycss.com/guides/index.html): a page per framework, production builds, migration, a dashboard tutorial, accessibility, AI tools, a comparison with Tailwind and the roadmap. Their code comes from the tested starters.
- The homepage is shorter. The utility sections moved to [a reference page](https://santycss.com/reference.html), and old links to them still work.
- Every page has the same menu.
- The claim that AI tools need no lookup table is gone, because the benchmark showed they do.
- Class search finds every class, including concrete numbers, variants, old names and CSS. About 70 rows of the reference named classes that don't exist.
- The homepage CSS tab shows the real rules and flags unknown classes. The generator uses the registry and says what it left out.
- The playground preview is cut off from the page, its storage and its cookies. Before, markup in it could run code in the page. Snippets in share links stay after the `#`, out of server logs.
- One recommended file, `santy-next.css`; everything else is labelled classic or optional. Sizes are generated from the build, with Brotli.
- Old releases in the changelog link to their own files again. The CDN sync script had been moving them to the current version.
- Labels, frame titles, focus rings and text contrast on the main pages, checked with axe in CI.
- `llms.txt`, `llms-full.txt` and the sitemap are generated on each deploy.

## [2.13.1] — 2026-12-21

### Changed
- **The website moved to [santycss.com](https://santycss.com).** The package homepage, the CLI starter page, the VS Code extension, the AI context file and the banners in every CSS and JS file now link there. `santycss.santy.in` redirects to it.
- **The repository is [sdlabs-sd/santyCSS](https://github.com/sdlabs-sd/santyCSS).** `package.json` `repository` and `bugs` point there.
- **Releases are published with npm provenance**, so npm shows which commit and workflow built each version.

No CSS, class name or behaviour changed.

## [2.13.0] — 2026-12-21

The reliability release. Every finding of the v2.12 audit ([AUDIT-2.12.md](AUDIT-2.12.md)) is fixed, and each fix has a test: `npm test` now also runs `test/css.js` (every dist file parses with zero warnings), `test/tooling.js`, `test/jit-merge-prettier.js` and `test/browser-runtime.js` (Playwright). No class was renamed or removed. See [Upgrading to 2.13](README.md#upgrading-to-213) for the five behaviour changes.

### Security
- **JIT:** arbitrary values are refused when they contain `/*`, `*/`, `\`, `<`, `@`, control characters, unbalanced quotes or brackets, or `url(` / `image-set(` / `expression(` and similar. Arbitrary selector variants (`[&…]:`, `group-[…]:`, `peer-[…]:`) can't contain a top-level comma, so `[&,_body]:make-hidden` can no longer hide the page, and `width-[1px/*]` can no longer switch off every later rule. Each rule is inserted on its own, so one bad rule can't break the rest.
- **WordPress builder 1.0.1:** every widget setting is validated against its control before render (selects must be one of their options, colours must be colours, numbers are numbers, URLs are sanitised), which closes stored XSS a Contributor could reach through the animated headline, contact form and CTA widgets. JSON inside `<script>` is encoded with `JSON_HEX_TAG`.
- **CI:** npm releases run only after the full CI workflow passes, are published with provenance, and use actions pinned to commit SHAs with read-only default permissions. Local Claude settings are no longer committed.

### Fixed: build step (generate, purge, Vite, PostCSS)
- One-word classes (`card`, `button`, `badge`, `dark`) used in `className={…}`, `cn()` / `clsx()` / `cva()` / `tv()` / `twMerge()`, `classList` calls, `:class`, template literals and ternaries are no longer purged.
- The dark theme is no longer purged when it is switched with `data-theme="dark"` or from JavaScript: each selector in a list is judged on its own, and theme roots are always kept.
- Generated responsive rules win in the right order. `md:padding-137 lg:padding-99` is 99px at 1200px, not 137px.
- Rules that start with `:root` are purged like any other rule, and `@keyframes` no kept rule names are dropped (`keyframes: 'all'` keeps them). Purged output uses a minifier that keeps the space in `.a :hover`.
- PostCSS writes the framework once, where `@santycss;` is, instead of into every CSS file (CSS modules included). `content: ['./src/**/*']` now matches files, an empty match warns, and the default `base` is `'next'`, as documented.
- `santycss --version` prints the version instead of running the purger and overwriting `santy.min.css`. Unknown flags exit 1.
- `generate` and `purge` exit 1 when no content files match, instead of writing a stylesheet with no utilities. `npx santycss purge` defaults to the installed `santy-next.css`.

### Fixed: migrators
- Tailwind v4: `rounded-sm` → `radius-4`, `shadow-sm` → `shadow`, `shadow-xs` → `shadow-sm`, `blur-sm` / `backdrop-blur-sm` one step down to match SantyCSS's values.
- Real Tailwind files are no longer skipped as "already SantyCSS" because a `<style>` block contains `margin-top`.
- `@apply` lines get only classes `@apply` can expand; `@apply` falls back to the JIT for plain classes and arbitrary values it lacks, and keeps what it can't inline instead of dropping it.
- Symbolic links inside the target are skipped, so nothing outside the folder is written. Huge or broken input is processed in linear time.

### Fixed: santy.js, custom elements, React and Vue
- Focus returns to the opener when a modal, drawer or bottom sheet closes.
- Nested overlays work: a modal opened from a drawer can be used, and closing it keeps the drawer's background inert.
- The background is inert even when the overlay isn't a direct child of `<body>` (React's and Vue's `#root`).
- Removing an open overlay (route change, `{show && <Modal isOpen/>}`, `v-if`) no longer leaves the page scroll-locked, inert and with Tab swallowed.
- Closing an accordion or dropdown inside `<santy-modal>`, React `<Modal>` or Vue `<SantyModal>` no longer closes the modal.
- Menus close when one of their items opens a dialog. Dropdowns keep their side on scroll and resize.
- Esc closes an open combobox. Combobox filtering matches the visible label, no longer replaces it with `data-value`, and shows `&` and `<` correctly.
- Dragging a text selection out of a modal no longer closes it.
- `Santy.theme.init()` keeps a `data-theme` or `.dark` the server rendered.
- Tooltips add to an existing `aria-describedby` instead of replacing it, and disappear when their anchor is removed.
- Carousels stop when removed, off-screen slides are `inert`, toasts pause on keyboard focus, the speed dial stays open while focused, `Santy.collapse.*` updates `aria-expanded`, and the number stepper fires real `input` / `change` events.
- `define(prefix)` in santy-elements no longer throws; `<santy-tabs>.value` accepts quotes; `<santy-modal open>` opens on load; `app.use(SantyCSS)` works with the default Vue import; `ripple` works on Vue `<SantyButton>`.
- `santy-scroll.js` picks up elements added later and shows everything when IntersectionObserver is missing.

### Fixed: JIT, cn() and Prettier
- JIT rules follow the cascade order, whatever order the page uses them in: `md:padding-8 padding-24` is 8px at 1024px. 4,000 classes take about 40 ms instead of 10 s.
- `cn()`: `justify-content`, `justify-items` and `justify-self` no longer cancel each other; `z-`, `z-index-` and `layer-` conflict; arbitrary values conflict with their family; an all-sides class replaces earlier side or axis classes.
- Prettier plugin: template literals are no longer corrupted (`` `make-flex ${cls}` `` stays as it is); `class` is sorted in HTML and Vue on Prettier 3; bound `:class` / `[ngClass]` expressions are left alone.

### Fixed: CSS
- Modals open in Safari 15.4–16 and Firefox 98–124 (`.modal:is([open], :target, :popover-open)`).
- The 13 `on-hover:animate-*` rules were invalid and dropped by every browser.
- `santy-next.css` was missing about 1,300 current utilities (`text-weight-600`, `size-*`, `z-index-modal`, logical properties, `height-dvh`, tints and shades, the animation library). It now ships every current utility.
- Dark mode: with the OS in dark mode and no theme set, the Persimmon tokens follow it along with `dark:` utilities; `button-danger` / `button-success` are readable under `data-theme="auto"`; the classic bundles use one dark switch.
- Contrast: the focus ring, input borders, navbar and pricing muted text, `.color-primary` and placeholders now meet WCAG, in light and dark. `forced-colors` styles added.
- `color-mix()` has solid fallbacks for Safari 15.4–16.1.
- `min-width-none` and `container-type-block` had invalid values; `view-transition-*` classes matched nothing.
- `order-first` / `order-last`, `backdrop-blur`, `animate-zoom-in`, `animate-slide-up`, `.checkbox`, `.range`, `.stat-card` mean the same in every bundle. `.make-skeleton` animates, `animate-exit-flip-out` has its keyframe.
- `on-mobile`, `on-tablet` and `max-*` end at `.98px`, so no fractional width falls between two breakpoints.
- Prefixed builds no longer prefix the state classes `santy.js` toggles (`open`, `active`, `dark`, …).

### Added
- `santy-next.min.css` (`santycss/css/next/min`), and a license banner in both minified files.
- Colour families emerald, sky, fuchsia and neutral (22 in all).
- `Santy.modal.destroy(el)` (and on drawer, sheet, bottom sheet), `Santy.carousel.destroy(el)`, and a carousel pause button (`data-santy-carousel-toggle`).
- `--santy-primary-text`, the primary colour for text ([THEME.md](THEME.md)).
- TypeScript declarations for `santycss/js`, `/behavior`, `/elements`, `/scroll`, `/react` and `/vue`; `window.Santy` is typed.
- PostCSS `entry` option; `generate({ keyframes })`; `stats.unmatched`.
- WordPress builder: the contact form sends mail (it used to discard every submission), with a nonce, a signed recipient, a honeypot and a rate limit.

### Changed
- **Migrators preview by default**; pass `--write` to change files. The legacy-name migrator requires a path.
- **Transforms compose** through `--santy-transform`, so `rotate-45 on-hover:scale-105` keeps the rotation.
- **santy-next order:** theme base and components come before utilities, so utilities (`color-*` on `.eyebrow`, `outline-none` on focus) win.
- **JIT** generated rules live in the CSSOM; use `SantyJIT.getCSS()`.
- `santy-next.css` is larger (107 KB gzipped, 94 KB minified), because it now carries every utility. Built output is unaffected.
- The `@layer santy-base, …` scaffold and `.layer-base { all: revert }` are gone from the classic bundles; the `.layer-*` names remain as empty rules.
- `npm run purge` is removed from the repo scripts: it would have overwritten the committed `santy.min.css`.
- Removed the unused root `postcss-santycss.js`.

## [2.12.0] — 2026-12-10

### Added
- **The Tailwind migrator converts a real project, not just class
  attributes.** Measured on 1,604 files from eight public Tailwind projects
  and component libraries (create-next-app, create-t3-app, Flowbite, Flowbite
  React, Preline, Tremor, Material Tailwind), it rewrites **97.7%** of
  Tailwind class occurrences in place, up from 19.1%. It never rewrote a token
  that isn't a Tailwind class. 89.7% of converted classes render identically to
  Tailwind v4 in a browser. Most of the rest are known differences: Tailwind
  v4's wider oklch palette versus the v3 hex values, and the line height of
  `text-xs`…`text-lg`, which SantyCSS leaves to the base 1.5. What's new:
  - **Variants chain**: `dark:hover:bg-neutral-800` →
    `dark:on-hover:background-neutral-800`, `peer-focus:after:…`, `md:before:…`.
  - **Important, opacity and arbitrary values**: `!flex` / `flex!` →
    `important:display-flex`, `bg-white/10` → `background-white/10`,
    `w-[calc(100%-32px)]` → `width-[calc(100%-32px)]`, `text-[13px]` →
    `text-size-13`, `[scrollbar-width:none]` kept as is.
  - **Arbitrary variants**: `[&>li]:`, `[&::-webkit-scrollbar]:`,
    `data-[state=open]:`, `aria-[current=page]:`, `group-[.open]:`,
    `peer-[:not(:placeholder-shown)]:`, `has-[:checked]:`, `*:`.
  - **Most of Tailwind's vocabulary**: the 4px spacing scale with halves
    (`px-2.5` → `padding-x-10`), fractions and negatives (`-translate-y-1/2`),
    logical sides (`ms-`, `pe-`, `start-`), `size-`, `inset-x/y-`,
    `space-x/y-`, `divide-`, `ring-` with any colour, gradients with `via-`,
    `duration-` / `delay-` / `ease-`, `line-clamp-`, `basis-`, `grow` /
    `shrink`, `col-start-`, `place-*`, the neutral / emerald / sky / fuchsia
    palettes and every 950 shade.
  - **Classes outside class attributes**: in JS, TS, Vue, Svelte and Astro
    files it converts class lists in any string literal (theme objects,
    `cva` variant maps, `classList.add(…)`, markup inside template strings),
    and in CSS files it converts `@apply` lines. A string is only converted
    when it reads as a class list, so `display: 'inline-block'`,
    `position: 'top-right'` and prose are left alone. `--strict` turns this
    off.
  - **Tailwind v3 or v4**, read from your `package.json` (or `--tw=3|4`), for
    the names whose meaning changed (`rounded-sm`, bare `ring`).
  - Converted classes that only the generator can build are listed at the
    end, with the `santycss generate` command to build them. Every Tailwind
    conversion is checked against `santy-next.css` and the generator.
- **Cascade layers, to run SantyCSS next to Tailwind during a switch.**
  `layer: true` in the Vite and PostCSS plugins and `generate()`, or
  `npx santycss generate … --layer`, wraps SantyCSS in `@layer santy` and
  declares `@layer theme, base, santy, components, utilities;`. Checked in a
  browser against Tailwind v4: Tailwind's preflight no longer undoes SantyCSS
  components, and SantyCSS's reset no longer undoes Tailwind utilities.
  Without a layer, `svg { height: auto }` made an icon with `size-4` 4px tall.
  Where an element carries classes from both, Tailwind's class wins.
  `layer: 'name'` uses your own layer name and order. The PostCSS plugin
  wraps only SantyCSS, and keeps your `@layer` order statement and `@import`s
  on top. From the CDN:
  `@import url(…/santy-next.css) layer(santy);`. With Tailwind v3, whose CSS
  isn't layered, load SantyCSS first and don't layer it. The README says so.
- **The generator puts any variant on any bundle class**, using the bundle's
  own declarations: `dark:on-hover:shadow-md`, `md:before:inset-0` and
  `on-disabled:pointer-events-none` are generated with the same values as
  `shadow-md`, `inset-0` and `pointer-events-none`. Every plain utility of the
  full bundle can be generated on top of `santy-next.css`.
- The JIT engine (`santy-jit.js`, also used by the generator) learned the same
  grammar: chained variants, `important:`, `[…]` arbitrary values and
  properties, `/alpha` colours, `space-*` / `divide-*` child utilities,
  `translate-x/y-*`, `transition-duration-*`, `ring-color-*`,
  `radius-top-left-*` and more.

- **A stability promise, checked in CI** ([STABILITY.md](STABILITY.md)).
  Class names are renamed or removed only in a major version. Renamed names
  stay as deprecated aliases until then. `test/baseline/classes-v2.json.gz`
  records every class name each `dist/` CSS file has shipped in v2.
  `npm test` fails if one disappears; it was seeded from 2.11.0 and this
  build. `npm run baseline` adds a release's names and never drops any.

### Changed
- **One documented starting file.** The README, docs, homepage and AI prompt
  now start every project from `santy-next.css`, by CDN or through the
  generator. `santy-start.css`, `santy-core.css`, `santy.min.css` and the
  split builds are listed under "Other files" for sites that already use
  them. Nothing was removed.
- **The website and demo sites moved into `site/`.** That covers the docs
  pages, the real-estate, ecommerce, saloon, eye-vision, brewery and school
  demos, the examples and the images. `node scripts/build-site.js`
  assembles them with the CSS, the way Amplify serves them. Every public URL
  stays the same: the served file set was compared against the old build.
  Nothing in the npm package changed.
- `ring-0` … `ring-8` take their colour from `--santy-ring-color` (set by
  `ring-color-*`), falling back to the primary colour as before.
- `gradient-to-*` reads `--grad-stops` when a `via-*` class sets it, so
  three-stop gradients work. Added `gradient-to-top-left` and
  `gradient-to-bottom-left`.

### Fixed
- The homepage's "Download santycss.context.md" links returned 404 on the
  website, and the school demo linked to a gallery page that doesn't exist.
- `generate`, the Vite plugin and the PostCSS plugin found classes in
  multi-word JS strings (`{ base: 'display-flex gap-8' }`) only when they were
  in a `class=` attribute or template literal, so theme objects lost their
  styles.
- Class names such as `constructor` or `toString` in scanned files could
  crash the migrator or the JIT.

## [2.11.0] — 2026-12-10

### Added
- **Build-time generator: ship only the CSS you use, arbitrary values
  included.** `npx santycss generate <content…> --out=<file>` scans your
  files and writes the rules your classes need: from the bundle (`santy-next.css`
  by default, or `--base=start|core|full|<file>`) exactly as the CDN serves
  them, plus generated rules for numbers the bundle doesn't ship
  (`padding-137`, `text-size-19`, `width-1-of-7`, `md:top-13`,
  `on-hover:margin-top-6`), with no runtime JavaScript. A typical page is
  about 3 KB gzipped. `--watch` regenerates on change. Names that look like
  SantyCSS but match nothing are reported as likely typos.
- The **Vite plugin** uses the generator: builds include arbitrary values,
  and in dev a new arbitrary value hot-updates the stylesheet without a page
  reload.
- The **PostCSS plugin** uses the generator, takes a `base` option, and
  registers content files as dependencies so watchers rebuild when markup
  changes.
- `require('santycss').generate()` and `require('santycss/generate')`, with
  TypeScript types.
- `santy-jit.js` can be required from Node (it exports `generateRule`), so
  the browser runtime and the generator share one engine.

## [2.10.1] — 2026-12-10

Bug fixes from the adoption audit ([ADOPTION-AUDIT.md](ADOPTION-AUDIT.md)).

### Fixed
- **The Vite plugin works when installed from npm.** It looked for
  `santy.css` in the package root, which the package doesn't ship, and only
  intercepted imports ending in `santy.css`, so `import 'santycss/css/next'`
  was never purged. It now purges whichever SantyCSS bundle you import (a
  small page went from 436 KB to 9 KB) and leaves your own stylesheets alone.
  In dev it no longer forces a full page reload on every source edit.
- **`santycss/postcss` no longer crashes.** It called `purge()` with
  positional arguments, so every run with `content` threw.
- **`dark:` utilities follow the theme switch.** They only followed the OS, so
  a page with `class="dark"` or `data-theme="light"` got mixed themes. They
  now apply under `.dark` / `[data-theme="dark"]`, and an explicit theme wins
  over the OS. New `santy.config.json` option `darkMode`: `"both"` (default),
  `"class"` (follow the theme tokens exactly) or `"media"` (OS only, the old
  behaviour). Specificity is unchanged, so `on-hover:` still wins. The JIT
  matches. The extra rules add about 5 KB gzipped to the unpurged bundles
  (`santy-next.css` 66 → 71 KB); purging removes the ones you don't use.
- **The purger drops what you don't use.** Any selector that merely
  *contained* `body`, `html`, `*` or `:root` was always kept, so `.card-body`,
  `.modal-body` and similar rules survived every purge. Classes inside
  `:where()`, `:is()`, `:not()` and `:has()` are now treated as conditions.
- **`migrate --from=tailwind` no longer rewrites files you didn't name.** A
  path given without `--file=` / `--input=` was ignored and the whole current
  directory was converted. Positional paths now work, a path is required,
  `--check` and `--diff` work, and files that already use SantyCSS names are
  skipped (Tailwind's `gap-4` is 16px; SantyCSS's is 4px) unless `--force`.
- **The Tailwind migrator converts much more, correctly.** Variants
  (`hover:`, `focus:`, `md:`, `dark:`, `group-hover:`, …), ``className={`…`}``
  template literals, Vue `:class`, and strings in `cn()`, `clsx()`, `cva()`
  and similar. `text-white` / `bg-black` and friends are mapped. `space-y-N`
  now maps to SantyCSS's own `space-y-*`; it used to become `gap-y-*`, which
  does nothing on a block container. Unmapped classes are listed by default.
- **`npx santycss init`** loads `santy-next.css` and uses current class names.
  It linked the 1.9 MB `santy.css` and advertised deprecated names.
- `require('santycss/migrate')` no longer runs the CLI.
- The docs' purge API example used the wrong call signature.

### Added
- `test/e2e-package.js` (`npm run test:e2e`, run in CI) installs the packed
  tarball into a Vite + PostCSS project and builds it.

## [2.10.0] — 2026-11-13

One naming grammar, and a look of its own. Fully backward compatible: every
pre-2.10 class name still works, with byte-identical CSS.

### Changed — naming grammar
- **Every utility now reads `property-[modifier]-value`, with no verbs.** 1,632
  classes have a new name: `make-flex` → `display-flex`, `add-padding-24` →
  `padding-24`, `set-text-18` → `text-size-18`, `round-corners-12` →
  `radius-12`, `add-shadow-md` → `shadow-md`, `pin-top-0` → `top-0`, `z-10` /
  `layer-10` → `z-index-10`, `span-col-2` → `grid-column-span-2`,
  `animate-fade-in` → `animation-fade-in`. The rules, the scoring of the
  alternatives and 15 before/after examples are in [NAMING.md](NAMING.md). The
  audit that led to them is in [AUDIT.md](AUDIT.md).
- **One number format.** Lengths are whole pixels and unitless ratios are
  percentages (`line-height-1-5` → `line-height-150`). Negatives use `minus-N`
  (`subtract-margin-top-16` → `margin-top-minus-16`), fractions `N-of-M`, and
  aspect ratios `N-by-M` (`aspect-ratio-16-9`, `ratio-16-9` and `aspect-16-9`
  all become `aspect-16-by-9`).
- **Duplicates collapse.** `fit-*` / `object-fit-*`, `h-*` / `set-height-*`,
  `ps-*` / `add-padding-start-*`, `truncate` / `text-truncate`, `no-shadow` /
  `add-shadow-none`, `center-margin` / `add-margin-x-auto` and `layer-*` /
  `z-*` each now have a single grammar name.

### Deprecated
- The old names are aliases. Each selector lists the new name first and the old
  one second (`.padding-24, .add-padding-24 { … }`). They ship in every classic
  bundle until v3. The full map is in `dist/santy-renames.json`
  (`santycss/renames`) and under `deprecated` in `santy-classmap.json`.
- The classic component starters (`make-button style-primary size-large`) are
  deprecated in favour of the new component layer.

### Added
- **Persimmon theme** (`santy-ui.css`): warm paper, ink type, serif display
  headlines, a persimmon accent, tactile bevelled buttons and squared badge
  tags. Light and dark (`data-theme="dark"` / `"auto"` / `.dark`). Every value
  is a `--santy-*` variable. See [THEME.md](THEME.md).
- **Component layer**: button, card, navbar, input, badge, alert, modal, tabs,
  pricing table and shell. Each has `primary` / `secondary` / `outline` /
  `ghost` variants and `sm` / `md` / `lg` sizes. No JavaScript: the modal opens
  through `popover`, `<dialog open>` or `:target`, tabs switch through radio
  inputs, and the mobile navbar toggles with a checkbox.
- **`santy-next.css`**: one file for new projects. It holds the components, the
  grammar-only utilities with `sm:` `md:` `lg:` `xl:` breakpoints, and the
  theme, with no legacy aliases (65 KB gzipped).
- **`npx santycss migrate`** (`scripts/migrate.js`) now updates SantyCSS's own
  pre-2.10 names by default. Converting another framework needs
  `--from=tailwind` or `--from=bootstrap` (Tailwind used to be the default). It rewrites old
  names in HTML, JSX, TSX and Vue: attributes, `className={…}`, `:class`,
  `cn()` / `clsx()`, `classList.*()` and `el.className`. `--dry-run`,
  `--diff`, `--check` (for CI), `--exclude=` and `--components` (moves the
  classic components to the new layer).
- `"legacyNames": false` in `santy.config.json` builds grammar names only.
- Example pages: [SaaS landing](site/examples/saas-landing.html),
  [dashboard](site/examples/dashboard.html) and
  [component gallery](site/examples/components.html), built with nothing but
  `santy-next.css`.
- The JIT, `santycss/merge` and `santycss/sort` understand both spellings, so
  `cn('add-padding-24', 'padding-8')` → `'padding-8'`. The JIT also gained
  `z-index-*`.
- Theme-aware colour utilities: `color-primary-contrast`,
  `color-secondary-contrast`, `color-primary-dark`, `background-primary-light`.

### Site and tooling
- **Every site page uses the 2.10 names**: the homepage, docs, class reference,
  snippets, playground, components, animations, templates and demo sites
  (about 7,300 class names). Each page was checked before and after against
  the same build and renders identically. Spots that teach the migration still
  show the old names on purpose.
- **Homepage** presents SantyCSS on its own terms. A "A look of its own"
  showcase of the Persimmon examples and a "What's in the box" section replace
  the framework-comparison matrix, and the upgrade section walks through
  `npx santycss migrate`.
- **VS Code extension 1.1.0** suggests the 2.10 names and the new components
  first. Old names stay, tagged deprecated with a pointer to the replacement.
  It also fixes packaging: `.vscodeignore` excluded `src/`, which the
  extension needs in order to load.

### Fixed
- `santy-classmap.json` listed JavaScript identifiers and URL fragments
  (`forEach`, `getElementById`, `w3`, `org`, …) as classes. It now scans
  selectors only.
- `santycss.context.md` advertised six animation classes that never existed
  (`animate-jello`, `animate-shake`, `animate-slide-left`, …). It now lists
  real ones and teaches the v2.10 grammar.
- The Tailwind and Bootstrap migrators emit grammar names.

### Unchanged
- `santy.css`, `santy-start.css` and every module look exactly as before. The
  new theme only applies through `santy-ui.css` / `santy-next.css`. The
  Bootstrap grid (`row`, `col-md-6`, `g-3`) keeps its Bootstrap names.
- `santy.css` grows from 1.62 MB to 1.83 MB raw because of the alias selectors
  (`legacyNames: false` removes them).

## [2.9.6] — 2026-10-14

### Fixed
- **`@import 'santycss/dist/santy.css'` works.** The docs taught it, but the
  `exports` map didn't expose `dist/`, so Node, Vite and webpack threw
  `ERR_PACKAGE_PATH_NOT_EXPORTED`. `santycss/dist/*` and
  `santycss/package.json` are now exported.
- **`scale-102` ships.** The docs' hover example used it, but it was never built.
- **Site examples use current names.** `background-surface` and
  `color-text-muted` replace the deprecated `bg-surface` / `text-muted`.
- **Site claims match the package.** The homepage no longer says every px from
  0–200 is pre-generated (any value works through `santy-jit.js`), and the
  version, file sizes, class counts and purged size are now stamped from the
  build by `scripts/sync-site-stats.js` instead of hand-typed.

### Added
- Plain-English aliases for logical properties: `add-padding-start-{n}`,
  `add-padding-end-{n}`, `add-margin-start-auto`, `add-margin-end-auto`
  (same as `ps-`, `pe-`, `ms-auto`, `me-auto`).
- `sideEffects` and `engines` in `package.json`, so bundlers keep CSS imports.

### Changed
- **Smaller install (10.1 MB → 8.6 MB).** The tarball no longer carries root
  duplicates of `santy.js` and `santy-icons.css` or `dist/sitemap.xml`.
- `santy-start.css` is now the recommended CDN file; the full `santy.min.css`
  is 1.4 MB.
- Repository links point to `Santy-Labs/santyCSS`, and the VS Code link to
  `SantyCSS.santycss-intellisense`.

## [2.9.5] — 2026-10-07

### Fixed
- **`npx santycss migrate` now works.** It was the documented command, but it
  resolves to `cli.js`, which rejected `migrate` as an unknown command. The CLI
  now forwards it to the migrator; `santycss-migrate` still works locally.
- **Tailwind radii migrate to classes that exist.** `rounded-*` used to map to
  `make-rounded-*`, which SantyCSS never shipped. They now map to
  `round-corners-{px}`, `round-{side}-{px}` and `make-pill`.
- **The migrators no longer emit classes that don't exist.** About 75 of the 230
  Tailwind mappings, and 13 Bootstrap ones, produced classes SantyCSS never
  shipped, which silently stripped styles from migrated markup. Examples:
  `flex-col` → `flex-col`, `w-full` → `width-full`, `mx-auto` → `margin-auto`,
  `col-span-2` → `col-span-2`, `flex-fill` → `flex-1`. They now map to the real
  names (`flex-column`, `set-width-full`, `add-margin-x-auto`, `span-col-2`,
  `flex-equal`, …). Utilities with no SantyCSS equivalent (`duration-*`,
  `ease-*`, `float-*`, `clear-*`, `basis-*`, `col-start-*`, `table-row`) are
  left in place and listed by `--report`. Every output is now also checked
  against `santy-classmap.json` at runtime, and tests cover both maps.
- **Negative margins migrate.** SantyCSS has had `subtract-margin-{side}-{n}`
  all along; the v2.9.3 notes said otherwise. Tailwind `-mt-2` and Bootstrap
  `m-n3` / `mx-n2` now convert instead of being reported as unmapped.

### Changed
- **README rewritten for first-time visitors.** It covers the pitch, quick start,
  side-by-side comparison, sizes, trade-offs and deprecated names, and is now
  under 10,000 characters (it was ~70,000). The old "What's New" sections moved
  to the release notes archive at the end of this file. Browser support moved to
  the [docs](https://santycss.com/docs.html#browser-support).
- **One count everywhere.** Icons are given as 2,100+, and classes as 5,100+ base
  classes (~22,600 with variants), across the README, site pages, context file
  and VS Code extension.
- **Deprecated-names table** added to the README and docs.
- **Third-party notices.** LICENSE now credits Bootstrap Icons (MIT) and
  Font Awesome Free (CC BY 4.0), and adds a brand-icon trademark notice.
- `santycss.context.md` ships in the npm package, so it is served from
  `cdn.jsdelivr.net/npm/santycss@2/santycss.context.md`.
- More package keywords: `bootstrap-alternative`, `components`, `ui-components`,
  `react`, `vue`, `web-components`, `icons`, `llm`, `css-framework`.

## [2.9.4] — 2026-09-07

### Changed
- **Site pages load SantyCSS from the npm CDN.** Every page on the docs site
  now pulls its CSS/JS from `cdn.jsdelivr.net/npm/santycss@<version>` instead
  of the site host, pinned to `package.json`'s version by
  `scripts/sync-cdn-version.js` (runs on `npm version`; enforced by a test).
- **npm publishing is automatic.** The publish workflow now runs on every push
  to `main` and publishes when npm doesn't have the current version yet —
  npm had been stuck at 2.6.1, so `santycss@2` on jsDelivr/unpkg served a
  build missing everything since.

### Fixed
- **The icon stylesheet was never published.** `santy-icons.css` existed only at
  the repo root — it was not generated by `build.js`, not mirrored into `dist/`,
  not listed in `package.json` `files[]`, and had no export. So
  `npm install santycss` shipped no icons at all, and the CDN URL the docs give
  Webflow users —
  `https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-icons.css` — returned
  **404**. Every npm and CDN consumer got a page with no icons.
  The file is now emitted to `dist/`, published in `files[]`, and exported as
  `santycss/css/icons`.
  - It is deliberately **not** run through the `prefix` transform: the file is
    1.3MB of `url("data:image/svg+xml,…")` values and the prefixer only shields
    `url(...)` up to the first `)`, so a prefixed build could corrupt the
    embedded SVGs. Icon class names are published verbatim in the docs anyway.

### Added
- Regression tests covering the failure modes above: `dist/santy-icons.css`
  exists and matches source, the package actually publishes it, the base
  classes and `--icon-url` / `--brand-icon-url` custom properties are present,
  and **every icon `icons.html` renders resolves to a real CSS rule** (2,191
  checked).
- A completeness guard on `icons.html` — it must end with `</html>`, have
  balanced block comments, and every inline script must parse. The build
  deployed to production was truncated mid-comment, which made the whole inline
  script a syntax error, left the grids empty and caused all 2,191 icons to
  disappear. This test fails on that exact file.

## [2.9.3] — 2026-09-06

### Added
- **Class sorting** (`santycss/sort`) — a pure, dependency-free `sortClasses()`
  plus `isSorted()`. Order: unrecognised/component classes first (in their
  original relative order), then utilities grouped by what they affect, then
  variants, breakpoints ascending. Idempotent, and class lists containing
  `${…}` are left untouched because reordering could change what the strings
  concatenate to.
- **Prettier plugin** (`santycss/prettier`) — sorts `class` / `className` /
  `:class` / `ngClass` on format, including `cn()` / `clsx()` argument lists,
  ternaries, template literals and `{ 'class': cond }` keys. Wraps Prettier's
  own parsers rather than replacing them; supports Prettier 2 and 3, and only
  binds the parsers actually installed.
- **Bootstrap 5 migrator** — `npx santycss-migrate --from=bootstrap`. Covers
  Bootstrap's utility API: spacing (with the `$spacer` scale and responsive
  infixes), display, flex, position, typography, theme colours, borders, radius,
  shadows, sizing, overflow and print utilities.
  - The grid (`.row`, `.col-md-6`, `.container`, `.g-*`, `.offset-*`) and
    components sharing a name (`.btn`, `.card`, `.navbar`, …) pass through
    untouched — SantyCSS supports them as-is — and are excluded from the
    unmapped report rather than flagged as outstanding work.
  - Negative margins (`m-n3`) are reported rather than translated: SantyCSS has
    no negative-margin utility, so emitting one would produce a class that does
    not exist.
- New exports: `santycss/sort`, `santycss/prettier`, `santycss/bootstrap-map`,
  and `dist/santy-sort.js` for CDN use.

### Notes
- The VSCode extension already provided classmap-backed completion and CSS-on-hover;
  no changes were needed there.

## [2.9.2] — 2026-09-06


### Fixed — accessibility
- **`prefers-reduced-motion` was missing from most bundles.** The global guard
  lived inside the variants block, so `stripVariantBlocks` removed it from
  `santy-core.css` and `santy-start.css`. In practice that meant the CDN
  drop-in shipped 41 keyframes with no way for a reader to switch them off, and
  `santy-animations.css` shipped 155. Animation that ignores this preference
  can trigger vestibular symptoms (WCAG 2.3.3). The guard now travels with
  every bundle that carries animation.
- **The guard never matched pseudo-elements.** It targeted `*`, which does not
  select `::before` / `::after`, so decorative animations on them kept running.
  Now `*, *::before, *::after`.

### Fixed — progressive enhancement
- **Dynamic viewport units had no fallback.** `.set-height-dvh` emitted only
  `height: 100dvh`, so a browser without `dvh` support dropped the declaration
  and the element ended up with no height — a layout break, not a cosmetic
  downgrade. Every `dvh`/`svh`/`lvh`/`dvw`/`svw`/`lvw` utility now states the
  classic unit first.
- **`color-mix()` had no fallback.** 417 tint/shade utilities resolved to
  nothing on browsers without support, so text could render invisible rather
  than merely off-shade. Each rule now states a precomputed hex first and lets
  `color-mix` override it where available.

### Fixed — correctness
- **Shade utilities generated invalid CSS.** The retention percentage was
  computed as `100 - pct * 10`, producing `0%`, `-100%` and `-200%`:
  `.background-*-shade-100` rendered pure black, and `-200` / `-300` were
  invalid declarations browsers discarded outright. The sibling
  `.border-*-shade-10` rule has always used `90%`, confirming the intended
  formula is `100 - pct`. Shades now darken progressively (90% / 80% / 70%).

## [2.9.1] — 2026-09-06

### Added
- **Plugin API** (`santy.config.json` → `plugins: []`) — `addUtilities`,
  `addComponents`, `addBase`, `addVariant`, `theme()`, `e()`. Nested `&`
  selectors and at-rule keys are supported, camelCase property names are
  converted to kebab-case, and plugin classes are added to
  `santy-classmap.json` so editor IntelliSense picks them up.
  `addVariant` accepts three template shapes: an at-rule wrapper
  (`'@media print { & }'`), an ancestor selector (`'[data-theme="ocean"] &'`)
  and a pseudo-class (`'&:hover'`).
- **`@apply`** — compose utilities into a semantic class via the PostCSS
  plugin. Only unconditional top-level utilities can be inlined, so
  `@apply on-hover:scale-110` emits a warning explaining why rather than
  silently producing nothing. Supports the `!` important suffix.
- **Bootstrap-compatible 12-column grid** — `.row`, `.col-{1-12}`,
  `.col-{sm,md,lg,xl,xxl}-{1-12}`, `.col-auto`, `.offset-*`, `.order-*`
  (incl. `-first` / `-last`), `.row-cols-*`, gutters (`.g-*` / `.gx-*` / `.gy-*`
  via CSS variables, Bootstrap 5 style) and `.container-{fluid,sm,md,lg,xl,xxl}`.
  Breakpoints match Bootstrap 5 (576/768/992/1200/1400).

### Fixed
- The PostCSS plugin discarded the author's own rules: it called
  `root.removeAll()` and replaced the file with purged framework CSS. Authored
  CSS is now re-appended *after* the framework, so it still wins the cascade —
  without this, `@apply` output would have been thrown away.

### Notes
- The grid deliberately does **not** redefine `.container`. SantyCSS has shipped
  its own since well before this release (640/768/1024 caps, 16px padding), and
  overriding it would silently reflow existing sites. Only the additive
  breakpoint-specific containers are introduced.
- The grid's breakpoints are Bootstrap's. SantyCSS utility variants (`md:`,
  `lg:`) keep their own scale and are unchanged.

## [2.9.0] — 2026-09-06

### Added — framework adapters
- **Custom elements** (`santycss/elements`, `dist/santy-elements.js`) —
  `<santy-modal>`, `<santy-drawer>`, `<santy-bottom-sheet>`, `<santy-tabs>`,
  `<santy-dropdown>`, `<santy-theme-toggle>`, `<santy-tooltip>`. One build
  covers React 19+, Vue, Svelte, Angular, Astro and plain HTML. They render
  into the light DOM deliberately: a shadow root would cut SantyCSS utility
  classes off from the content inside.
- **React adapter** (`santycss/react`) — `useModal`, `useDrawer`,
  `useBottomSheet`, `useTheme`, `useToast`, `useDisclosure`, `useSanty`, plus
  `Button`, `Card`, `Modal`, `Alert`, `Badge`, `Prose` and friends. Authored
  with `createElement`, so the package ships as plain JS with no build step.
- **Vue 3 adapter** (`santycss/vue`) — the same composables, `h()`-based
  components, `v-model` support on `<SantyModal>`, and an installable plugin.
- **`cn()`** (`santycss/merge`) — conflict-aware class merging. Composed class
  strings are otherwise resolved by CSS source order rather than argument
  order, so a caller's override silently loses. `cn()` drops the earlier class
  whenever a later one targets the same property, scopes conflicts per variant
  (`md:add-padding-4` never collides with `add-padding-8`), lets transform
  utilities compose, accepts clsx-style arguments, and is extensible via
  `cn.extend()`. Ships with TypeScript declarations.
- React and Vue are declared as **optional** peer dependencies — installing
  `santycss` does not pull either into the tree.

### Added — extended components (MUI / Quasar parity)
- **Data table** — `.data-table` with sticky header, sortable columns
  (`data-sort-type="number|date|text"`, stable sort, blanks always sink),
  pinned first column, row selection with an indeterminate header checkbox,
  expandable detail rows that travel with their parent when sorted, three
  density modes, toolbar/footer, empty and loading states.
- **Combobox / autocomplete / multiselect** — `.combobox` with substring
  filtering and `<mark>` highlighting, removable chips, option groups that hide
  when empty, full keyboard support (Arrow/Enter/Esc, Backspace removes the last
  chip), `aria-activedescendant` roving, and a hidden input so plain form posts work.
- **Text field variants** — `.field-outlined` / `.field-filled` / `.field-standard`
  (MUI TextField parity) with floating labels that ride on `:placeholder-shown`
  (no JS), prefix/suffix adornments, helper text, character counter, and
  validation keyed off `:user-invalid` so fields do not turn red before anyone types.
- **Stepper** — horizontal and vertical, with active/complete/error/disabled
  states and connectors that stop at the dots.
- **Tree view** — built on `<details>`/`<summary>`, so expansion needs no JS.
- **Context menu + cascading submenus** — submenus open on hover *or*
  `:focus-within`, so they are keyboard reachable.
- **Segmented control / toggle button group** — real radio inputs, so keyboard
  and form semantics come free.
- **Pin/OTP input** — auto-advance, Backspace retreat, arrow keys, and a pasted
  code spreads across the boxes; emits `santy:complete`.
- **Number input** with stepper buttons that respect `min`/`max`/`step` and
  re-round to the step's precision.
- **Also**: color picker, time picker, calendar/scheduler, uploader with
  progress and drag-and-drop, skeleton variants (text/circle/rect + wave
  shimmer), snackbar, banner, speed dial, bottom navigation, nav rail,
  virtual-scroll and infinite-scroll scaffolding, loading overlay, backdrop.
- **`.prose`** — long-form typography for CMS/Markdown HTML (the Tailwind
  Typography gap), with `-sm`/`-lg`/`-xl`/`-full` sizes.
- All of the above are token-driven (`--santy-*`), dark-mode aware, and honour
  `prefers-reduced-motion`.
- **`Santy.table`** and **`Santy.combobox`** modules, plus init-time wiring for
  pin inputs, number inputs, uploaders, speed dials and infinite-scroll sentinels.

### Added
- **`santy.js` — the behavior layer.** Zero-dependency, ~50KB, no build step.
  Drives the state classes the CSS already shipped (`.open` / `.active` / `.show`),
  so no existing markup or stylesheet needs to change.
  - Components: modal, drawer/offcanvas, bottom sheet, dropdown, collapse,
    accordion, tabs, tooltip, popover, carousel, toast, theme, scrollspy, ripple.
  - Declarative API via `data-santy-toggle` / `data-santy-target` /
    `data-santy-dismiss`, plus a programmatic `Santy.*` façade.
  - Overlay machinery: focus trap with a nesting stack, focus restore,
    background `inert`, scroll lock with scrollbar-width compensation,
    Esc handling, and backdrop dismissal (`data-santy-backdrop="static"` to opt out).
  - Flip-and-shift positioning engine for dropdowns, popovers and tooltips —
    keeps them on screen and outside `overflow: hidden` ancestors.
  - WAI-ARIA patterns: tabs with roving tabindex + arrow keys, dropdown
    Arrow/Home/End, accordion `aria-expanded`/`aria-controls`, toasts as
    `status` (`alert` for errors), dialog labelling.
  - Cancelable lifecycle events: `santy:show` → `santy:shown` → `santy:hide` → `santy:hidden`.
  - `Santy.theme` persists to localStorage and follows `prefers-color-scheme`
    until the user chooses explicitly.
  - Honours `prefers-reduced-motion` throughout.
  - SSR-safe: importing it without a DOM is a no-op.
- **Behavior-layer CSS** — `.modal-overlay.open`, `.drawer-overlay.open`,
  `.santy-tip`, `.santy-ripple`, toast structure (`.toast-body`, `.toast-title`,
  `.toast-message`, `.toast-action`) and six `.toast-container-*` positions.
  The CSS-only `:target` paths still work untouched.
- **TypeScript declarations** for the runtime (`santy.SantyRuntime`), and
  `require('santycss').js` → path to `dist/santy.js`.
- **New exports** — `santycss/js` and `santycss/behavior`.

### Fixed
- `santy.css` did not include the behavior-layer block, because CSS appended past
  the component marker reached `santy-components.css` but never the full bundle.

### Changed
- CI TypeScript check now runs with `--lib es2015,dom`; the runtime types
  reference `Element`, `HTMLElement` and `IntersectionObserver`.

### Known issues
- `santy.css` is still missing the portfolio/CV/itsme template blocks that
  `santy-components.css` and `santy-start.css` carry — same root cause as the
  fix above, tracked separately to avoid changing the flagship bundle's
  contents in a behavior-layer release.

---

## Release notes archive

These are the illustrated "What's New" notes that used to sit at the top of
the README, kept verbatim (headings demoted one level) so nothing is lost.
Class names in older entries reflect what each release documented at the
time — see [Deprecated names](README.md#deprecated-names) for the current
spelling.

### What's New in v2.9.4

#### 🐛 Icons now actually ship

`santy-icons.css` lived only at the repo root. It was never copied into
`dist/`, never listed in `package.json` `files[]`, and had no export — so
`npm install santycss` shipped **no icons at all**, and the CDN URL the docs
hand to Webflow users returned a 404:

```
https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-icons.css   ← was 404
```

It's now emitted to `dist/`, published, and exported:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-icons.css">
```

```js
import 'santycss/css/icons';   // 2,151 icons
```

Backed by tests that check every one of the 2,191 icons the icons page renders
resolves to a real CSS rule, plus a completeness guard on `icons.html` itself.

---

### What's New in v2.9.3

#### 🎯 Automatic class sorting (Prettier plugin)

Tailwind's real moat is tooling, and automatic class sorting is the piece
developers feel daily: without it class attributes drift into per-developer
orderings and diffs churn on reordering alone.

```jsonc
// .prettierrc
{ "plugins": ["santycss/prettier"] }
```

```html
<!-- before -->
<div class="add-padding-8 make-flex md:grid-cols-3 btn on-hover:scale-105">

<!-- after formatting -->
<div class="btn make-flex add-padding-8 md:grid-cols-3 on-hover:scale-105">
```

The order is: your own component classes first (they're the element's
identity), then utilities grouped by what they affect — layout → box → spacing
→ sizing → typography → colour → border → effects → motion → interaction — then
variants last, breakpoints ascending. Class lists containing `${…}` are left
untouched, since reordering could change what the strings concatenate to.

The sorter is a plain function too, for editor commands, lint rules or codemods:

```js
const { sortClasses, isSorted } = require('santycss/sort');
```

#### 🅱️ Migrate from Bootstrap in one command

The Tailwind migrator has shipped since v2.4.0; Bootstrap had none, which left
"replaces Bootstrap" a claim with no on-ramp behind it.

```bash
npx santycss-migrate --input=src/ --from=bootstrap --report
```

```html
<!-- before -->
<div class="card shadow-lg rounded-3">
  <div class="card-body d-flex align-items-center justify-content-between p-4">
    <h5 class="fw-bold fs-4 text-primary mb-2">Title</h5>
  </div>
</div>

<!-- after -->
<div class="card add-shadow-lg round-corners-12">
  <div class="card-body make-flex align-center justify-between add-padding-24">
    <h5 class="text-bold set-text-24 color-blue-600 add-margin-bottom-8">Title</h5>
  </div>
</div>
```

Two things it deliberately leaves alone: the **grid** (`.row`, `.col-md-6`,
`.container`, `.g-*`, `.offset-*`) and **components that exist under the same
name** (`.btn`, `.card`, `.navbar`, …). SantyCSS supports both as-is, so
rewriting them would churn markup for no behavioural gain — and they're
excluded from the unmapped report rather than flagged as work you still have to do.

Bootstrap's negative margins (`m-n3`) are reported rather than translated:
SantyCSS has no negative-margin utility, and emitting one that doesn't exist
would be worse than telling you.

---

### What's New in v2.9.1

#### 🔌 Plugin API

The extension point the framework was missing. Tailwind's ecosystem exists
because third parties can add utilities without forking the generator — this is
the equivalent.

```json
{ "plugins": ["./plugins/brand.js"] }
```

```js
module.exports = function ({ addUtilities, addComponents, addVariant, theme }) {
  addUtilities({
    '.text-brand': { color: theme('colors.blue.500') },
    '.grid-dashboard': { display: 'grid', gridTemplateColumns: '240px 1fr' },
  });

  addComponents({
    '.btn-brand': {
      background: theme('colors.blue.500'),
      color: '#fff',
      '&:hover': { background: theme('colors.blue.600') },   // nested & works
    },
  });

  addVariant('supports-grid', '@supports (display: grid) { & }', ['grid-dashboard']);
};
```

`addVariant` takes three template shapes — an at-rule wrapper
(`'@media print { & }'`), an ancestor selector (`'[data-theme="ocean"] &'`), or
a pseudo-class (`'&:hover'`). Plugin classes land in `santy-classmap.json`, so
editor IntelliSense picks them up automatically.

#### 🧩 `@apply` — compose utilities into a semantic class

```css
.card-promo {
  @apply add-padding-24 round-corners-12 add-shadow-md background-white;
  border-top: 3px solid var(--santy-primary);
}
```

Runs through the PostCSS plugin. Utilities that only exist inside a media query
or with a pseudo-class can't be flattened into a plain rule, so `@apply on-hover:scale-110`
**warns** rather than silently emitting nothing.

#### 📐 Bootstrap-compatible 12-column grid

Bootstrap's grid is the most familiar layout API in the ecosystem, and SantyCSS
had no equivalent — migrants had nothing to land on.

```html
<div class="container">
  <div class="row g-24">
    <div class="col-12 col-md-6 col-lg-4">…</div>
    <div class="col-12 col-md-6 col-lg-8">…</div>
  </div>
</div>
```

Full set: `.col-{1-12}`, `.col-{sm,md,lg,xl,xxl}-{1-12}`, `.col-auto`,
`.offset-*-{0-11}`, `.order-*-{0-12}` plus `.order-first` / `.order-last`,
`.row-cols-*-{1-6}`, gutters `.g-*` / `.gx-*` / `.gy-*`, and
`.container-{fluid,sm,md,lg,xl,xxl}`. Breakpoints match Bootstrap 5
(576/768/992/1200/1400).

> **Note:** the grid deliberately does *not* redefine `.container`. SantyCSS has
> shipped its own since long before this (640/768/1024 caps, 16px padding), and
> overriding it would silently reflow every existing site. The
> breakpoint-specific `.container-md` etc. are additive and safe.
>
> These are the *grid* breakpoints. SantyCSS utility variants (`md:`, `lg:`)
> keep their own scale and are unaffected.

---

### What's New in v2.9.0

#### ⚡ `santy.js` — the behavior layer

Components used to be CSS shells: the styles for `.open` / `.active` / `.show` shipped,
but you had to write the JavaScript that toggled them. `santy.js` closes that gap —
one 50KB file, **zero dependencies**, no build step.

```html
<script src="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy.js" defer></script>
```

Declarative — nothing to call:

```html
<button data-santy-toggle="modal" data-santy-target="#confirm">Delete account</button>

<div class="modal-overlay" id="confirm">
  <div class="modal-box">
    <h3 class="modal-title">Are you sure?</h3>
    <div class="modal-footer">
      <button class="btn btn-ghost" data-santy-dismiss>Cancel</button>
      <button class="btn btn-danger">Delete</button>
    </div>
  </div>
</div>
```

That single attribute gives you a focus trap, focus restore on close, `inert`
background, scroll lock with scrollbar compensation, Esc to dismiss, backdrop
click, and the right ARIA wiring.

**Covered:** modal · drawer/offcanvas · bottom sheet · dropdown · collapse ·
accordion · tabs · tooltip · popover · carousel · toast · theme · scrollspy · ripple

```js
Santy.modal.open('#confirm');
Santy.toast.success('Saved', { action: { label: 'Undo', onClick: revert } });
Santy.theme.toggle();
```

| Attribute | Does |
|---|---|
| `data-santy-toggle="modal\|drawer\|bottom-sheet\|dropdown\|collapse\|accordion\|tab\|popover"` | Toggles the target |
| `data-santy-target="#id"` | What to toggle |
| `data-santy-dismiss` | Closes the nearest overlay (or `="#id"` for a specific one) |
| `data-santy-theme-toggle` | Light/dark toggle, persisted, with OS sync |
| `data-santy-tooltip="text"` | Collision-aware tooltip |
| `data-santy-ripple` | Material-style press feedback |
| `data-santy-scrollspy` | Highlights nav links for the section in view |
| `data-santy-backdrop="static"` | Backdrop click will not close |

**Accessibility is the point, not a footnote.** Tabs implement the WAI-ARIA tabs
pattern with roving tabindex and arrow keys; dropdowns support Arrow/Home/End;
accordions get `aria-expanded` + `aria-controls`; toasts announce as `status`
(or `alert` for errors); dialogs stack, so a modal opened from a drawer restores
focus correctly on the way out. Everything honours `prefers-reduced-motion`.

Dropdowns, popovers and tooltips are positioned with a flip-and-shift engine, so
they stay on screen near viewport edges and escape `overflow: hidden` ancestors.

Every component emits cancelable lifecycle events:

```js
document.querySelector('#confirm').addEventListener('santy:show', (e) => {
  if (unsaved) e.preventDefault();   // veto the open
});
// santy:show → santy:shown → santy:hide → santy:hidden
```

Importing `santycss` on a server is safe — the module no-ops without a DOM.

Full API and types: [`index.d.ts`](index.d.ts) (`SantyRuntime`).

#### 🧩 The components MUI and Quasar had and we didn't

**Data table** — sortable, selectable, expandable, with a sticky header and pinned first column:

```html
<div class="data-table-wrap data-table-wrap-md">
  <table class="data-table data-table-striped data-table-pin-first">
    <thead>
      <tr>
        <th class="data-table-select"><input type="checkbox"></th>
        <th data-sort-type="text">Name</th>
        <th data-sort-type="number" class="numeric">Revenue</th>
        <th data-sort-type="date">Signed</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="data-table-select"><input type="checkbox"></td>
        <td>Acme Corp</td>
        <td class="numeric" data-sort-value="128400">₹1,28,400</td>
        <td data-sort-value="2026-03-14">14 Mar 2026</td>
      </tr>
    </tbody>
  </table>
</div>
```

Sorting is stable, blanks always sink, and `data-sort-value` keeps display
formatting independent of sort order. The header checkbox goes indeterminate on
a partial selection. Detail rows stay attached to their parent when the table re-sorts.

**Combobox / multiselect** — filtering, chips, and full keyboard support:

```html
<div class="combobox" data-santy-multiple="true">
  <div class="combobox-control">
    <input class="combobox-input" placeholder="Search frameworks…">
    <button class="combobox-toggle" aria-label="Open"></button>
  </div>
  <ul class="combobox-list">
    <li class="combobox-option"><span class="combobox-option-label">SantyCSS</span></li>
    <li class="combobox-option"><span class="combobox-option-label">Bootstrap</span></li>
    <li class="combobox-empty" hidden>No matches</li>
  </ul>
</div>
```

**Text fields with floating labels** — MUI's three variants, and the label
animation is pure CSS (`:placeholder-shown`), so it works with JS disabled:

```html
<div class="field field-outlined field-has-prefix">
  <div class="field-box">
    <span class="field-prefix">₹</span>
    <input class="field-input" id="amt" placeholder=" " required>
    <label class="field-label" for="amt">Amount</label>
  </div>
  <div class="field-help"><span>Excluding GST</span><span class="field-counter">0/10</span></div>
</div>
```

Validation uses `:user-invalid`, so a required field doesn't turn red before
the user has typed anything.

**Also new:** stepper (horizontal + vertical) · tree view (on `<details>`, no JS) ·
context menu with cascading submenus · segmented control · toggle button group ·
pin/OTP input (auto-advance, paste-to-fill) · number input · color picker ·
time picker · calendar · uploader with progress · skeleton variants
(text/circle/rect/wave) · snackbar · banner · speed dial · bottom navigation ·
nav rail · virtual + infinite scroll · loading overlay · backdrop.

**`.prose`** closes the Tailwind Typography gap — drop raw CMS or Markdown HTML
inside and every element is styled:

```html
<article class="prose prose-lg">
  <!-- unstyled HTML from your CMS -->
</article>
```

Everything above is token-driven (`--santy-*`), dark-mode aware, and honours
`prefers-reduced-motion`.

#### ⚛️ Framework adapters

MUI *is* React. Quasar *is* Vue. A class-only library can never replace them for
those users, so v2.9.0 ships adapters — none of which require a build step.

**Custom elements** — one file, every framework (React 19+, Vue, Svelte, Angular, Astro, plain HTML):

```html
<script src="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy.js" defer></script>
<script src="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-elements.js" defer></script>

<santy-modal id="confirm"><div class="modal-box add-padding-24">…</div></santy-modal>
<santy-theme-toggle class="btn btn-ghost">🌙</santy-theme-toggle>
```

```js
document.querySelector('#confirm').open = true;
```

These render into the **light DOM** on purpose — a shadow root would cut every
SantyCSS utility class off from the content inside it.

**React** — hooks and components, authored with `createElement` so the package
ships as plain JavaScript:

```jsx
import { useModal, useTheme, useToast, Modal, ModalBox, Button, cn } from 'santycss/react';

function DeleteButton() {
  const modal = useModal();
  const toast = useToast();
  const { isDark, toggle } = useTheme();

  return (
    <>
      <Button variant="danger" ripple onClick={modal.open}>Delete</Button>
      <div ref={modal.ref} className="modal-overlay">
        <ModalBox className="add-padding-24">
          <p>This cannot be undone.</p>
          <Button variant="ghost" onClick={modal.close}>Cancel</Button>
          <Button variant="danger" onClick={() => toast.success('Deleted')}>Confirm</Button>
        </ModalBox>
      </div>
    </>
  );
}
```

**Vue 3** — composables, components, and an installable plugin:

```vue
<script setup>
import { useModal, useToast, SantyButton, SantyModal } from 'santycss/vue';
const modal = useModal();
const toast = useToast();
</script>

<template>
  <SantyButton variant="danger" @click="modal.open">Delete</SantyButton>
  <SantyModal v-model="modal.isOpen.value">…</SantyModal>
</template>
```

React and Vue are **optional** peer dependencies — installing `santycss` does
not pull either into your tree.

**`cn()` — conflict-aware class merging.** The problem it solves: composed class
strings are resolved by CSS source order, not argument order, so a caller's
override silently loses.

```js
import { cn } from 'santycss/merge';

cn('add-padding-24', 'add-padding-8')           // → 'add-padding-8'      (last wins)
cn('background-blue-500', 'background-red-500') // → 'background-red-500'
cn('add-padding-24', 'add-padding-x-8')         // → both — different axes
cn('md:add-padding-24', 'add-padding-8')        // → both — different breakpoints
cn('btn', { 'btn-lg': isLarge }, className)     // clsx-style arguments
```

Variants are scoped, so `md:add-padding-4` never collides with `add-padding-8`.
Transform utilities compose rather than conflict. Extend it with your own
conflict groups via `cn.extend()`.

---

### What's New in v2.8.0

#### 🔧 Configuration System — `santy.config.json`

Customize the framework without forking. Drop a `santy.config.json` in your project and run one command:

```json
{
  "colors": { "brand": { "500": "#0a5cff" }, "accent": "#7c3aed" },
  "spacing": [13, 26],
  "fontSizes": [15, 22],
  "breakpoints": { "tablet-up": "(min-width: 900px)" },
  "prefix": "sty-",
  "output": "./santy-dist"
}
```

```bash
npx santycss build   # generates your customized bundles into ./santy-dist
```

| Key | What it does |
|---|---|
| `colors` | Add brand colors — a single hex applies to all shades, or pass a `{ 50…900 }` shade map. Generates `background-brand-500`, `color-brand-500`, etc. |
| `spacing` | Extra px values for padding/margin/gap scales |
| `fontSizes` | Extra px values for `set-text-{n}` |
| `breakpoints` | Custom responsive prefixes — `tablet-up:make-flex` |
| `prefix` | Prefix every class (`sty-make-flex`) to avoid collisions in legacy codebases |
| `output` | Output directory for the custom build |

#### ♿ ARIA State Variants

Style straight from accessibility attributes — the state and the styling can never drift apart:

```html
<button aria-expanded="false" class="make-flex align-center gap-8">
  Menu <span class="aria-expanded:rotate-180 transition-all">▾</span>
</button>
```

`aria-expanded:` `aria-selected:` `aria-checked:` `aria-pressed:` `aria-disabled:` `aria-current:` `aria-hidden:` `aria-busy:` `aria-invalid:` — plus `group-aria-*:` to style children from a `.group` ancestor's ARIA state.

#### 🌐 RTL / LTR Variants

```html
<div class="add-padding-left-24 rtl:add-padding-left-0 rtl:add-padding-right-24">…</div>
```

`rtl:` and `ltr:` prefixes activate based on `<html dir="rtl|ltr">` — alongside the existing logical-property utilities (`add-padding-inline-{n}`, `text-start`, `ms-auto`).

#### 📐 Max-Width Breakpoints

```html
<div class="grid-cols-3 max-md:grid-cols-1">…</div>
```

`max-sm:` `max-md:` `max-lg:` `max-xl:` `max-xxl:` apply **below** the breakpoint — handy for desktop-first layouts.

#### 🛠 DX & Project Health

- **TypeScript declarations** (`index.d.ts`) for the package entry and the `santy.config.json` shape
- **CI on every PR** — build, 83-check test suite, type-check, and generated-CSS drift check; npm publishes now run tests first
- `LICENSE` (MIT), `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md` added
- Docs and the CLI starter now pin the CDN to the current major (`santycss@2`)

---

### What's New in v2.7.0

#### 🪄 `:has()` Parent Variants — style parents from children, zero JS

```html
<!-- Card highlights itself when its checkbox is ticked -->
<label class="card add-padding-20 add-border-2 border-color-gray-200
              has-checked:border-color-blue-500 has-checked:background-blue-50 transition-all">
  <input type="checkbox" class="checkbox"> Pro plan — $12/mo
</label>
```

10 parent variants: `has-checked:` `has-focus:` `has-focus-within:` `has-hover:` `has-invalid:` `has-valid:` `has-disabled:` `has-required:` `has-open:` `has-placeholder-shown:` — plus `group-has-*:` for styling children when an ancestor `.group` contains a match.

#### 🧩 9 New Components

`​.toast` stacked notifications · `.switch` (with `-sm/-lg`, success/danger) · custom `.checkbox` / `.radio` · `.range` slider · pure-CSS `.carousel` (scroll-snap + dots) · native `.dialog` (`<dialog>` + styled `::backdrop`) · native `.popover` (Popover API, zero JS) · `.file-drop` upload zone. All with dark-mode styles.

#### 🎨 Semantic Theming + 5 Prebuilt Themes

```html
<html data-theme="ocean">  <!-- or sunset · forest · midnight · mono -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy.css">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-themes.css">
  <body class="background-surface color-text">
```

New semantic utilities — `background-surface`, `background-surface-alt`, `background-primary`, `color-text`, `color-text-muted`, `border-color-default` — consume design tokens and flip automatically with `data-theme` or `.dark`.

#### 🛠 Tooling

- **`npx santycss init`** — scaffold a CDN-wired starter page in one command
- **`santy-classmap.json`** — all 21,000+ class names as JSON (`santycss/classmap`) for IntelliSense, linters, and AI tools
- **`npm test`** — new 83-check regression suite over the build output

#### 🐛 Fixes

- `transition-all` was documented but never generated — now emitted (plus `transition-shadow`)
- Templates page **Copy Code** now rewrites local CSS paths to CDN URLs, so pasted templates work anywhere (was: broken styles outside the site), with clipboard fallback

---

### What's New in v2.6.1

#### 🎨 4 New Industry Templates

Four production-ready, full-page HTML templates built entirely with SantyCSS — copy, paste, done.

- **MERIDIAN Academy** — Full 7-page school website: Home (live ticker, hero, events, notifications preview), About (timeline, facilities), Academics (tabbed grade levels, board result bars), Admissions (fee table, application form, FAQ), Faculty (department filter, hover cards), Events (type-filtered calendar), and a **grade-filtered Notifications hub** — All / Grade 1–2 / 3–5 / 6–8 / 9–10 / 11–12 / Staff — with search, sidebar, and 16 real notices
- **AURUM Studio** — Luxury dark salon: gold accent, serif typography, animated gold marquee strip, 6 service cards, stylist team with hover overlays, photo gallery, testimonials, booking CTA
- **OPTIXA Vision Center** — Sci-fi eye clinic: animated SVG iris ring, CSS scanline body overlay, cyan glow, concentric tech animation section, doctor cards, testimonials
- **IRONFORGE Brewing Co.** — Dark industrial craft brewery: amber/copper palette, ember marquee strip, 6-tap beer list with ABV/IBU stats, 6-step brewing process grid, events list, newsletter CTA

All templates use SantyCSS utility classes + Unsplash images. Zero external UI dependencies.

→ **[Browse all 13 templates](https://santycss.com/templates.html)**

---

### What's New in v2.6.0

#### ⚡ Granular Module Imports

Import only the CSS you need — reduces bundle size significantly.

```js
import 'santycss/css/flex';
import 'santycss/css/spacing';
import 'santycss/css/typography';
```

- **10 module files** in `dist/`: reset, layout, flex, grid, spacing, sizing, typography, colors, borders, effects
- **Package exports map** — all 10 modules as `./css/<name>` subpaths for bundlers & Vite
- **`index.js` path helpers** — `santy.flex`, `santy.spacing`, `santy.typography`, etc.

---

### What's New in v2.5.1

#### ⚡ Code Snippets Page

New interactive snippets library at `snippets.html` — browse and copy SantyCSS component code.

- **8 categories** in dark sidebar — Flex, Grid, Buttons, Badges, Cards, Typography, Forms, Nav
- **40+ ready-to-use snippets** built entirely with SantyCSS utility classes (no custom CSS)
- **Card variants**: Stat, Sponsor, Pricing, Cookie Notice, Image Hover, Blog Post, Feature, Dark Pricing, Free vs Pro, Profile, Ribbon, About Me, Dark Profile, Article+Author, Horizontal
- **Live preview + code modal** — click any card to open a new tab with full preview and syntax-highlighted code
- **Copy button** — one-click clipboard copy in the preview tab

---

### What's New in v2.5.0

#### 🎨 Three Portfolio Templates + Framework Fixes

Three production-ready portfolio templates built entirely with SantyCSS — no custom CSS.

**New Template 3: `itsme.html` — It's Me Creative Portfolio**
- **5 sections** — Home (hero + profile ring), Resume (bio, services, timeline, skills, testimonials), Works (filterable grid), Blog, Contact
- **Sticky horizontal nav** — active highlight on scroll, hamburger mobile menu
- **Orange accent** (`#f97316`) on clean white background
- **6 service cards** with hover lift, 2 dual timelines (education + experience), 5+5 animated skill bars
- **Portfolio filter** — All / Web / Graphic / Motion with instant show/hide
- **6 blog cards** with category tags (web/graphic/motion), hover scale
- **Contact form** — 5 fields + success feedback without page reload

**New Template 1: `portfolio.html` — Snap-Scroll**
- **6 sections** — About (with profile image & typewriter), Experience (timeline), Skills (animated progress bars), Projects (card grid), Hobbies, Blogs
- **Right-side dot navigation** (desktop) — hoverable labels, amber active state
- **Hamburger + full-screen overlay** (mobile) — closes on Esc, backdrop blur
- **Full-viewport snap scroll** — each section is exactly 100vh, no full-page scroll
- **SantyCSS animations** — `animate-fade-in-from-left`, `animate-zoom-in`, `animate-bounce-in`, `animate-slide-in-from-left` with staggered `animation-delay-*`

**New Template 2: `portfolio-cv.html` — Dark Sidebar**
- **Fixed left sidebar** — profile initials badge, availability indicator, cyan accent nav
- **6 sections** — About, Resume (dual timeline: experience + education), Portfolio (filterable grid), Blog, Contact, Extra
- **Extras** — services grid, fun facts counter (IntersectionObserver), competency tags, testimonials, contact form
- **Cyan accent** (`#0099e5`) on near-black backgrounds (`#0f0f0f` / `#1c1c1e`)
- **Responsive** — hamburger toggles sidebar on mobile with overlay

**New CSS Classes added to `santy-components.css`:**

| Class | Description |
|---|---|
| `.portfolio-snap` | Full-page scroll-snap container (hides scrollbar) |
| `.snap-section` | 100vh section with snap alignment |
| `.snap-section-scrollable` | 100vh section with internal scroll (styled scrollbar) |
| `.portfolio-right-nav` | Fixed right-side dot navigation (auto-hides on mobile) |
| `.nav-dot` / `.nav-dot-active` | Navigation dots with tooltip labels |
| `.glass-card` / `.glass-card-light` | Glassmorphism cards with backdrop blur |
| `.avatar-ring-lg` | Large avatar with spinning conic-gradient ring |
| `.skill-bar-track` / `.skill-bar-fill` | Animated skill bar + colour variants |
| `.cv-sidebar` / `.cv-main` | Fixed left sidebar + offset main content |
| `.cv-nav-link` / `.cv-nav-active` | Sidebar navigation link states |
| `.cv-section` / `.cv-section-alt` | Alternating section backgrounds |
| `.timeline-dark` / `.timeline-dot-cyan` | Dark timeline with cyan dot variant |
| `.skill-bar-dark` / `.skill-bar-dark-fill` | Dark-mode skill bar components |
| `.fun-fact-card` | Fun facts counter card |
| `.project-card-dark` / `.blog-card-dark` | Dark project and blog cards |
| `.service-card-dark` / `.what-i-do-card` | Service and skill-highlight cards |
| `.testimonial-card-dark` | Dark testimonial card |
| `.input-dark` / `.textarea-dark` | Dark form input and textarea |
| `.btn-cyan` / `.btn-cyan-outline` | Cyan action buttons |
| `.pf-filter-btn` / `.pf-active` | Portfolio filter buttons |
| `.tag-dark` | Dark tag/pill component |
| `.color-brand-cyan` / `.background-brand-cyan` | Cyan brand color utilities |
| `.icon` + `.icon-16` → `.icon-48` | Base class for essential UI icons + pixel size helpers |
| `.background-zinc-950` | Near-black `#09090b` background |

```html
<!-- Snap-scroll quick start -->
<main class="portfolio-snap">
  <section class="snap-section" id="about">...</section>
  <section class="snap-section-scrollable" id="experience">...</section>
</main>
<nav class="portfolio-right-nav">
  <a class="nav-dot nav-dot-active" data-label="About" data-target="about" href="#about"></a>
</nav>

<!-- Sidebar CV quick start -->
<aside class="cv-sidebar" id="cv-sidebar">
  <a href="#about" class="cv-nav-link cv-nav-active">About Me</a>
</aside>
<main class="cv-main">
  <section id="about" class="cv-section">...</section>
</main>
```

---

### What's New in v2.4.8

#### 🚀 Homepage UX Improvements

Six homepage enhancements for better discoverability and developer experience:

1. **Class search widget** — Live search with descriptions for 8,500+ classes. Type any class name and see what it does instantly.
2. **"What's new" announcement banner** — Highlighted strip below the hero showing the latest release highlights.
3. **npm weekly downloads badge** — Social proof badge next to the CDN snippet.
4. **Dark mode playground toggle** — 🌙 Dark / ☀️ Light button in the live preview to demo dark mode variants.
5. **Dismissible VS Code banner** — ✕ button to close the extension promo banner (persists per session).
6. **Navbar & Table presets** — Two new playground tabs showing a Navbar and a data Table built with SantyCSS.

---

### What's New in v2.4.7

#### 🎨 2078 Essential UI Icons (+78 new — final batch)

78 final icons completing the Essential UI library — USB drives, volume controls, wallet, webcam, wifi, windows, wrench, x/close variants, and zoom.

```html
<span class="icon icon-volume-up-fill icon-size-xl" style="color:#3b82f6;"></span>
<span class="icon icon-wifi icon-size-xl" style="color:#10b981;"></span>
<span class="icon icon-wrench-adjustable-circle-fill icon-size-xl" style="color:#6366f1;"></span>
<span class="icon icon-zoom-in icon-size-xl" style="color:#f59e0b;"></span>
```

**New icons (78):**

| Group | Icons |
|---|---|
| USB | `usb-drive` `usb-drive-fill` `usb-fill` `usb-micro` `usb-micro-fill` `usb-mini` `usb-mini-fill` `usb-plug` `usb-plug-fill` `usb-symbol` |
| Misc | `valentine` `valentine2` `vector-pen` `view-list` `view-stacked` `vignette` `vimeo` `vinyl` `vinyl-fill` `virus` `virus2` `voicemail` `vr` |
| Volume | `volume-down` `volume-down-fill` `volume-mute` `volume-mute-fill` `volume-off` `volume-off-fill` `volume-up` `volume-up-fill` |
| Wallet & Watch | `wallet` `wallet-fill` `wallet2` `watch` `water` |
| Camera & Comms | `webcam` `webcam-fill` `wechat` `whatsapp` |
| Wifi | `wifi` `wifi-1` `wifi-2` `wifi-off` |
| Misc | `wikipedia` `wind` `windows` `wordpress` `xbox` `yelp` `yin-yang` `youtube` |
| Window | `window` `window-dash` `window-desktop` `window-dock` `window-fullscreen` `window-plus` `window-sidebar` `window-split` `window-stack` `window-x` |
| Wrench | `wrench` `wrench-adjustable` `wrench-adjustable-circle` `wrench-adjustable-circle-fill` |
| Close / X | `x` `x-circle` `x-circle-fill` `x-diamond` `x-diamond-fill` `x-lg` `x-octagon` `x-octagon-fill` `x-square` `x-square-fill` |
| Zoom | `zoom-in` `zoom-out` |

---

### What's New in v2.4.6

#### 🎨 2000 Essential UI Icons (1000 new in this release)

1000 new icons covering file types, folders, filters, gears, globes, hearts, houses, journals, media controls, people, phones, shields, signs, terminals, trash, and much more.

```html
<span class="icon icon-heart-pulse-fill icon-size-xl" style="color:#ef4444;"></span>
<span class="icon icon-person-fill-check icon-size-xl" style="color:#10b981;"></span>
<span class="icon icon-shield-fill-check icon-size-xl" style="color:#3b82f6;"></span>
<span class="icon icon-rocket-takeoff-fill icon-size-xl" style="color:#8b5cf6;"></span>
```

**New icons include:** file-ruled, file-slides, file-spreadsheet, file-text, file-word, file-x, file-zip, files, files-alt, filetype-aac, filetype-ai, filetype-bmp, filetype-cs, filetype-css, filetype-csv, filetype-doc, filetype-docx, filetype-exe, filetype-gif, filetype-heic, filetype-html, filetype-java, filetype-jpg, filetype-js, filetype-json, filetype-jsx, filetype-key, filetype-m4p, filetype-md, filetype-mdx, filetype-mov, filetype-mp3, filetype-mp4, filetype-otf, filetype-pdf, filetype-php, filetype-png, filetype-ppt, filetype-pptx, filetype-psd, filetype-py, filetype-raw, filetype-rb, filetype-sass, filetype-scss, filetype-sh, filetype-sql, filetype-svg, filetype-tiff, filetype-tsx, filetype-ttf, filetype-txt, filetype-wav, filetype-woff, filetype-xls, filetype-xlsx, filetype-xml, filetype-yml, film, filter, fingerprint, fire, flag, flask, flask-florence, floppy, floppy2, flower1, flower2, flower3, folder, folder-check, folder-fill, folder-minus, folder-plus, folder-symlink, folder-x, folder2, folder2-open, fonts, fork-knife, forward, fuel-pump, fullscreen, funnel, gear, gear-fill, gear-wide, gear-wide-connected, gem, gender-ambiguous, gender-female, gender-male, gender-neuter, gender-trans, geo, geo-alt, gift, git, github, gitlab, globe, globe-americas, globe-asia-australia, globe-central-south-asia, globe-europe-africa, globe2, google, google-play, gpu-card, graph-down, graph-up, grid, grip-horizontal, grip-vertical, h-circle, h-square, hammer, hand-index, hand-index-thumb, hand-thumbs-down, hand-thumbs-up, handbag, hash, hdd, hdd-network, hdd-rack, hdd-stack, hdmi, headphones, headset, headset-vr, heart, heart-arrow, heart-pulse, heartbreak, hearts, heptagon, hexagon, highlighter, highlights, hospital, hourglass, house (all variants), houses, hr, hurricane, hypnotize, image, images, inbox, inboxes, incognito, indent, infinity, info, input-cursor, instagram, javascript, journal (all variants), joystick, justify, kanban, key, keyboard, ladder, lamp, laptop, layer-backward, layer-forward, layers, layout-sidebar, layout-split, layout-text-sidebar, layout-text-window, layout-three-columns, layout-wtf, leaf, life-preserver, lightbulb, lightning, link, linkedin, list (all variants), lock, luggage, lungs, magic, magnet, mailbox, map, markdown, mask, mastodon, megaphone, memory, menu-app, menu-button, mic, microsoft, microsoft-teams, modem, moon, mortarboard, motherboard, mouse (all variants), music-note, newspaper, nintendo-switch, node-minus, node-plus, nut, nvidia, nvme, octagon, openai, palette, paperclip, pass, passport, patch-check, patch-exclamation, patch-minus, patch-plus, patch-question, pause, paypal, pc, pci-card, peace, pen, pencil, pentagon, people, person (all 50+ variants), phone, pie-chart, piggy-bank, pin, pip, play, plug, plus, postage, postcard, power, printer, projector, puzzle, qr-code, question, quote, r-circle, radar, radioactive, rainbow, receipt, reception (0-4), record, recycle, reddit, repeat, reply, rewind, robot, rocket, router, rss, rulers, safe, save, scissors, search, send (all variants), server, share, shield (all variants), sign (all road signs), sim, skip-backward, skip-end, skip-forward, skip-start, skype, slack, slash, sliders, smartwatch, snapchat, snow, sort-alpha, sort-down, sort-numeric, sort-up, soundwave, speaker, speedometer, spotify, square, star, stickies, sticky, stop, stopwatch, strava, stripe, suit (club/diamond/heart/spade), suitcase, sun, sunrise, sunset, table, tablet, tag, taxi-front, telegram, telephone (all variants), terminal, text-center, text-indent, textarea, thermometer, threads, three-dots, thunderbolt, ticket, tiktok, toggle, tools, tornado, train-freight-front, train-front, train-lightrail-front, translate, transparency, trash (all variants), tree, trello, triangle, trophy, truck, tv, twitch, twitter, twitter-x, type (all heading variants), typescript, ubuntu, ui-checks, ui-radios, umbrella, union, unity, universal-access, unlock, upc, upload, usb, usb-c, and 50+ more fill variants.

---

### What's New in v2.4.5

#### 🎨 1000 Essential UI Icons + Scrollable Grid + Sub-filters

600 new icons added — calendars (all variants), camera & media, chat & messaging, cloud & weather, clipboard, checks & chevrons, database & devices, emoji, envelopes, files & documents, and more.

The icon browser now features:
- **Scrollable Essential UI grid** — browse 1000 icons in a fixed-height scrollable area
- **Sub-filters** — filter by category: Numbers, Arrows, Calendar, Camera, Chat, Cloud, Database, Emoji, Files, Shapes, Shopping

```html
<span class="icon icon-chat-left-text-fill icon-size-xl" style="color:#6366f1;"></span>
<span class="icon icon-cloud-lightning-rain-fill icon-size-xl" style="color:#0ea5e9;"></span>
<span class="icon icon-file-earmark-pdf-fill icon-size-xl" style="color:#ef4444;"></span>
<span class="icon icon-emoji-laughing-fill icon-size-xl" style="color:#f59e0b;"></span>
```

**New icons (600):**

| Group | Icons |
|---|---|
| Calendar variants | `calendar2-fill` `calendar2-heart` `calendar2-minus` `calendar2-month` `calendar2-plus` `calendar2-range` `calendar2-week` `calendar2-x` `calendar3` `calendar3-event` `calendar3-fill` `calendar3-range` `calendar3-week` `calendar4` `calendar4-event` `calendar4-range` `calendar4-week` (+ fill variants) |
| Camera & Media | `camera` `camera-fill` `camera-reels` `camera-video` `camera-video-off` `camera2` `cassette` `cast` |
| Cart & Shopping | `cart` `cart-check` `cart-dash` `cart-fill` `cart-plus` `cart-x` `cart2` `cart3` `cart4` |
| Chat & Messaging | `chat` `chat-dots` `chat-fill` `chat-heart` `chat-left` `chat-left-dots` `chat-left-fill` `chat-left-heart` `chat-left-quote` `chat-left-text` `chat-quote` `chat-right` `chat-right-dots` `chat-right-fill` `chat-right-heart` `chat-right-quote` `chat-right-text` `chat-square` `chat-square-dots` `chat-square-fill` `chat-square-heart` `chat-square-quote` `chat-square-text` `chat-text` (+ fill variants) |
| Check & Shapes | `check` `check-all` `check-circle` `check-lg` `check-square` `check2` `check2-all` `check2-circle` `check2-square` |
| Chevrons | `chevron-bar-contract` `chevron-bar-down` `chevron-bar-expand` `chevron-bar-left` `chevron-bar-right` `chevron-bar-up` `chevron-compact-down` `chevron-compact-left` `chevron-compact-right` `chevron-compact-up` `chevron-contract` `chevron-double-down` `chevron-double-left` `chevron-double-right` `chevron-double-up` `chevron-down` `chevron-expand` `chevron-left` `chevron-right` `chevron-up` |
| Clipboard | `clipboard` `clipboard-check` `clipboard-data` `clipboard-fill` `clipboard-heart` `clipboard-minus` `clipboard-plus` `clipboard-pulse` `clipboard-x` `clipboard2` (+ all clipboard2 variants, + fill variants) |
| Clock | `clock` `clock-fill` `clock-history` |
| Cloud & Weather | `cloud` `cloud-arrow-down` `cloud-arrow-up` `cloud-check` `cloud-download` `cloud-drizzle` `cloud-fill` `cloud-fog` `cloud-fog2` `cloud-hail` `cloud-haze` `cloud-haze2` `cloud-lightning` `cloud-lightning-rain` `cloud-minus` `cloud-moon` `cloud-plus` `cloud-rain` `cloud-rain-heavy` `cloud-slash` `cloud-sleet` `cloud-snow` `cloud-sun` `cloud-upload` `clouds` `cloudy` (+ fill variants) |
| Currency | `currency-bitcoin` `currency-dollar` `currency-euro` `currency-exchange` `currency-pound` `currency-rupee` `currency-yen` |
| Database & Device | `database` `database-add` `database-check` `database-dash` `database-down` `database-exclamation` `database-fill` (+ all database-fill-* variants) `device-hdd` `device-ssd` |
| Emoji | `emoji-angry` `emoji-astonished` `emoji-dizzy` `emoji-expressionless` `emoji-frown` `emoji-grimace` `emoji-grin` `emoji-heart-eyes` `emoji-kiss` `emoji-laughing` `emoji-neutral` `emoji-smile` `emoji-smile-upside-down` `emoji-sunglasses` `emoji-surprise` `emoji-tear` `emoji-wink` (+ fill variants) |
| Envelope | `envelope` `envelope-arrow-down` `envelope-arrow-up` `envelope-at` `envelope-check` `envelope-dash` `envelope-exclamation` `envelope-fill` `envelope-heart` `envelope-open` `envelope-open-heart` `envelope-paper` `envelope-paper-heart` `envelope-plus` `envelope-slash` `envelope-x` (+ fill variants) |
| File docs | `file` `file-arrow-down` `file-arrow-up` `file-bar-graph` `file-binary` `file-break` `file-check` `file-code` `file-diff` `file-earmark` (+ all earmark variants) `file-easel` `file-excel` `file-fill` `file-font` `file-image` `file-lock` `file-lock2` `file-medical` `file-minus` `file-music` `file-pdf` `file-person` `file-play` `file-plus` `file-post` `file-ppt` `file-richtext` (+ fill variants) |

---

### What's New in v2.4.4

#### 🎯 400 Essential UI Icons (+100 new)

100 more icons — boxes, buildings, browsers, calendars, brightness controls and more.

```html
<span class="icon icon-building-fill icon-size-2x" style="color:#6366f1;"></span>
<span class="icon icon-calendar-heart-fill icon-size-xl" style="color:#ec4899;"></span>
<span class="icon icon-briefcase-fill icon-size-xl" style="color:#3b82f6;"></span>
<span class="icon icon-brightness-high-fill icon-size-xl" style="color:#f59e0b;"></span>
<span class="icon icon-bug-fill icon-size-xl" style="color:#ef4444;"></span>
```

**New icons (100):**

| Group | Icons |
|---|---|
| Boxes | `box2-fill` `box2-heart` `box2-heart-fill` `boxes` |
| Dev | `braces` `braces-asterisk` `bricks` `bug` `bug-fill` |
| Work | `briefcase` `briefcase-fill` `bullseye` |
| Display | `brightness-alt-high` `brightness-alt-high-fill` `brightness-alt-low` `brightness-alt-low-fill` `brightness-high` `brightness-high-fill` `brightness-low` `brightness-low-fill` `brilliance` |
| Media | `broadcast` `broadcast-pin` |
| Browsers | `browser-chrome` `browser-edge` `browser-firefox` `browser-safari` |
| Design | `brush` `brush-fill` `bucket` `bucket-fill` |
| Buildings | `building` `building-add` `building-check` `building-dash` `building-down` `building-exclamation` `building-fill` `building-fill-add` `building-fill-check` `building-fill-dash` `building-fill-down` `building-fill-exclamation` `building-fill-gear` `building-fill-lock` `building-fill-slash` `building-fill-up` `building-fill-x` `building-gear` `building-lock` `building-slash` `building-up` `building-x` `buildings` `buildings-fill` |
| Transport | `bus-front` `bus-front-fill` |
| Legal | `c-circle` `c-circle-fill` `c-square` `c-square-fill` |
| Food | `cake` `cake-fill` `cake2` `cake2-fill` |
| Tools | `calculator` `calculator-fill` |
| Calendars | `calendar` `calendar-check` `calendar-check-fill` `calendar-date` `calendar-date-fill` `calendar-day` `calendar-day-fill` `calendar-event` `calendar-event-fill` `calendar-fill` `calendar-heart` `calendar-heart-fill` `calendar-minus` `calendar-minus-fill` `calendar-month` `calendar-month-fill` `calendar-plus` `calendar-plus-fill` `calendar-range` `calendar-range-fill` `calendar-week` `calendar-week-fill` `calendar-x` `calendar-x-fill` `calendar2` `calendar2-check` `calendar2-check-fill` `calendar2-date` `calendar2-date-fill` `calendar2-day` `calendar2-day-fill` `calendar2-event` `calendar2-event-fill` |

---

### What's New in v2.4.3

#### 🎯 300 Essential UI Icons (+100 new)

100 more icons added — ban/block, charts, baskets, battery, books, bookmarks, boxes, borders and more.

```html
<span class="icon icon-ban-fill icon-size-xl" style="color:#ef4444;"></span>
<span class="icon icon-bar-chart-fill icon-size-2x" style="color:#3b82f6;"></span>
<span class="icon icon-bookmark-heart-fill icon-size-xl" style="color:#ec4899;"></span>
<span class="icon icon-box-arrow-up-right icon-size-lg"></span>
<span class="icon icon-battery-full icon-size-xl" style="color:#22c55e;"></span>
```

**New icons (100):**

| Group | Icons |
|---|---|
| Block / Medical | `ban` `ban-fill` `bandaid` `bandaid-fill` |
| Finance | `bank` `bank2` `bar-chart` `bar-chart-fill` `bar-chart-line` `bar-chart-line-fill` `bar-chart-steps` |
| Shopping | `basket` `basket-fill` `basket2` `basket2-fill` `basket3` `basket3-fill` |
| Device | `battery` `battery-charging` `battery-full` `battery-half` `battery-low` |
| Science / Social | `beaker` `beaker-fill` `behance` `bing` `bluesky` `bluetooth` |
| Notifications | `bell` `bell-fill` `bell-slash` `bell-slash-fill` |
| Design | `bezier` `bezier2` `binoculars` `binoculars-fill` `bounding-box` `bounding-box-circles` |
| Transport | `bicycle` |
| Text | `blockquote-left` `blockquote-right` `body-text` |
| Books | `book` `book-fill` `book-half` `bookmarks` `bookmarks-fill` `bookshelf` |
| Bookmarks | `bookmark` `bookmark-check` `bookmark-check-fill` `bookmark-dash` `bookmark-dash-fill` `bookmark-fill` `bookmark-heart` `bookmark-heart-fill` `bookmark-plus` `bookmark-plus-fill` `bookmark-star` `bookmark-star-fill` `bookmark-x` `bookmark-x-fill` |
| Media | `boombox` `boombox-fill` |
| Framework | `bootstrap` `bootstrap-fill` `bootstrap-reboot` |
| Border | `border` `border-all` `border-bottom` `border-center` `border-inner` `border-left` `border-middle` `border-outer` `border-right` `border-style` `border-top` `border-width` |
| Boxes | `box` `box-arrow-down` `box-arrow-down-left` `box-arrow-down-right` `box-arrow-in-down` `box-arrow-in-down-left` `box-arrow-in-down-right` `box-arrow-in-left` `box-arrow-in-right` `box-arrow-in-up` `box-arrow-in-up-left` `box-arrow-in-up-right` `box-arrow-left` `box-arrow-right` `box-arrow-up` `box-arrow-up-left` `box-arrow-up-right` `box-fill` `box-seam` `box-seam-fill` `box2` |

---

### What's New in v2.4.2

#### 🎯 200 Essential UI Icons (+100 new)

Another 100 icons added to the **Essential UI** category — arrows (all directions, variants), aspect ratio, badges, bags, balloons, backpacks and more.

```html
<span class="icon icon-arrow-repeat icon-size-xl" style="color:#3b82f6;"></span>
<span class="icon icon-arrows-fullscreen icon-size-lg"></span>
<span class="icon icon-bag-heart-fill icon-size-2x" style="color:#ef4444;"></span>
<span class="icon icon-award-fill icon-size-2x" style="color:#f59e0b;"></span>
<span class="icon icon-balloon-heart icon-size-xl" style="color:#ec4899;"></span>
```

**New icons (100):**

| Group | Icons |
|---|---|
| Arrows (more) | `arrow-left-right` `arrow-left-short` `arrow-left-square` `arrow-left-square-fill` `arrow-repeat` `arrow-return-left` `arrow-return-right` `arrow-right` `arrow-right-circle` `arrow-right-circle-fill` `arrow-right-short` `arrow-right-square` `arrow-right-square-fill` `arrow-through-heart` `arrow-through-heart-fill` `arrow-up` `arrow-up-circle` `arrow-up-circle-fill` `arrow-up-left` `arrow-up-left-circle` `arrow-up-left-circle-fill` `arrow-up-left-square` `arrow-up-left-square-fill` `arrow-up-right` `arrow-up-right-circle` `arrow-up-right-circle-fill` `arrow-up-right-square` `arrow-up-right-square-fill` `arrow-up-short` `arrow-up-square` `arrow-up-square-fill` |
| Arrows (set) | `arrows` `arrows-angle-contract` `arrows-angle-expand` `arrows-collapse` `arrows-collapse-vertical` `arrows-expand` `arrows-expand-vertical` `arrows-fullscreen` `arrows-move` `arrows-vertical` |
| UI | `aspect-ratio` `aspect-ratio-fill` `asterisk` `at` `award` `award-fill` `back` `backspace` `backspace-fill` `backspace-reverse` `backspace-reverse-fill` |
| Bags & Packs | `backpack` `backpack-fill` `backpack2` `backpack2-fill` `backpack3` `backpack3-fill` `backpack4` `backpack4-fill` `bag` `bag-check` `bag-check-fill` `bag-dash` `bag-dash-fill` `bag-fill` `bag-heart` `bag-heart-fill` `bag-plus` `bag-plus-fill` `bag-x` `bag-x-fill` |
| Badges | `badge-3d` `badge-3d-fill` `badge-4k` `badge-4k-fill` `badge-8k` `badge-8k-fill` `badge-ad` `badge-ad-fill` `badge-ar` `badge-ar-fill` `badge-cc` `badge-cc-fill` `badge-hd` `badge-hd-fill` `badge-sd` `badge-sd-fill` `badge-tm` `badge-tm-fill` `badge-vo` `badge-vo-fill` `badge-vr` `badge-vr-fill` `badge-wc` `badge-wc-fill` |
| Fun | `balloon` `balloon-fill` `balloon-heart` `balloon-heart-fill` |

---

### What's New in v2.4.1

#### 🎯 100 Essential UI Icons

New category — **Essential UI** — adds 100 carefully selected icons to `santy-icons.css`. Use them with the same `.icon` system.

```html
<link rel="stylesheet" href="santy-icons.css">

<!-- Number badges -->
<span class="icon icon-0-circle"></span>
<span class="icon icon-5-circle-fill icon-size-lg" style="color:#3b82f6;"></span>

<!-- Arrows -->
<span class="icon icon-arrow-down"></span>
<span class="icon icon-arrow-clockwise icon-size-xl" style="color:#22c55e;"></span>

<!-- UI chrome -->
<span class="icon icon-activity"></span>
<span class="icon icon-alarm icon-size-2x" style="color:#ef4444;"></span>
<span class="icon icon-archive-fill"></span>
```

**Full icon list (100):**

| Group | Icons |
|---|---|
| Numbers | `0-circle` `0-circle-fill` `0-square` `0-square-fill` `1-circle` `1-circle-fill` `1-square` `1-square-fill` `123` `2-circle` `2-circle-fill` `2-square` `2-square-fill` `3-circle` `3-circle-fill` `3-square` `3-square-fill` `4-circle` `4-circle-fill` `4-square` `4-square-fill` `5-circle` `5-circle-fill` `5-square` `5-square-fill` `6-circle` `6-circle-fill` `6-square` `6-square-fill` `7-circle` `7-circle-fill` `7-square` `7-square-fill` `8-circle` `8-circle-fill` `8-square` `8-square-fill` `9-circle` `9-circle-fill` `9-square` `9-square-fill` |
| Activity & Travel | `activity` `airplane` `airplane-engines` `airplane-engines-fill` `airplane-fill` `alarm` `alarm-fill` |
| Brands | `alexa` `alipay` `amazon` `amd` `android` `android2` `anthropic` `apple` `apple-music` `app` `app-indicator` |
| Alignment | `align-bottom` `align-center` `align-end` `align-middle` `align-start` `align-top` |
| Text | `alphabet` `alphabet-uppercase` `alt` |
| Files | `archive` `archive-fill` |
| Arrows | `arrow-90deg-down` `arrow-90deg-left` `arrow-90deg-right` `arrow-90deg-up` `arrow-bar-down` `arrow-bar-left` `arrow-bar-right` `arrow-bar-up` `arrow-clockwise` `arrow-counterclockwise` `arrow-down` `arrow-down-circle` `arrow-down-circle-fill` `arrow-down-left` `arrow-down-left-circle` `arrow-down-left-circle-fill` `arrow-down-left-square` `arrow-down-left-square-fill` `arrow-down-right` `arrow-down-right-circle` `arrow-down-right-circle-fill` `arrow-down-right-square` `arrow-down-right-square-fill` `arrow-down-short` `arrow-down-square` `arrow-down-square-fill` `arrow-down-up` `arrow-left` `arrow-left-circle` `arrow-left-circle-fill` |

> 🎨 **[Icon Browser](https://santycss.com/icons.html)** — filter by "Essential UI" to browse all 100

---

### What's New in v2.4.0

#### ⚡ Migrate from Tailwind in One Command

Already using Tailwind CSS? Switch your entire project — HTML, JSX, TSX, Vue, Svelte — without rewriting a single file:

```bash
npx santycss migrate --input=src/
```

**Options:**
```bash
npx santycss migrate --input=src/     # convert all files in src/
npx santycss migrate --file=index.html # single file
npx santycss migrate --dry-run        # preview only, no writes
npx santycss migrate --dry-run --report  # also list unmapped classes
```

**What gets converted:**

| Tailwind | SantyCSS |
|---|---|
| `flex items-center gap-4` | `make-flex align-center gap-16` |
| `p-6 mt-4 mb-8` | `add-padding-24 add-margin-top-16 add-margin-bottom-32` |
| `text-lg font-semibold` | `set-text-18 text-semibold` |
| `bg-blue-500 text-white rounded-lg shadow-md` | `background-blue-500 color-white make-rounded-lg add-shadow-md` |
| `hidden md:block` | `make-hidden tablet:make-block` |
| `grid grid-cols-3 gap-6` | `make-grid grid-cols-3 gap-24` |

Covers 150+ Tailwind class names across flex/grid, spacing, typography, colors, borders, shadows, overflow, position, z-index, transitions, and more.

---

#### 🌙 Dark Mode Semantic Token System

New CSS-variable token layer — add `data-theme="dark"` to any element and every utility class adapts automatically. No duplicate classes, no `dark:` prefixes for common patterns:

```html
<!-- Dark theme -->
<html data-theme="dark">

<!-- Follow OS preference -->
<html class="theme-auto">

<!-- Semantic utility classes — adapt in both themes -->
<div class="bg-surface text-base">
  <p class="text-muted">Subtitle</p>
  <span class="text-accent">Highlight</span>
  <hr class="border-base">
</div>
```

**New semantic token classes:**

| Class | Light | Dark |
|---|---|---|
| `bg-base` | `#ffffff` | `#0f172a` |
| `bg-subtle` | `#f9fafb` | `#1e293b` |
| `bg-surface` | `#ffffff` | `#1e293b` |
| `bg-elevated` | `#ffffff` | `#334155` |
| `text-base` | `#111827` | `#f1f5f9` |
| `text-muted` | `#6b7280` | `#94a3b8` |
| `text-subtle` | `#9ca3af` | `#64748b` |
| `text-accent` | `#3b82f6` | `#60a5fa` |
| `bg-accent` | `#3b82f6` | `#60a5fa` |
| `bg-accent-light` | `rgba(59,130,246,.12)` | `rgba(96,165,250,.15)` |
| `border-base` | `#e5e7eb` | `#334155` |
| `border-strong` | `#d1d5db` | `#475569` |

**Override tokens in your own CSS:**
```css
:root {
  --santy-accent: #7c3aed;        /* brand purple */
  --santy-accent-light: rgba(124,58,237,.12);
}
[data-theme="dark"] {
  --santy-accent: #a78bfa;
}
```

---

#### 🤖 AI-First — Why SantyCSS is Better for AI

SantyCSS class names **are** the documentation. `add-bg-blue make-rounded` tells an LLM exactly what it's doing. `bg-blue-500 rounded-lg` requires a lookup table.

```
Tailwind:   bg-blue-500 rounded-lg shadow-md p-6 text-white font-semibold
SantyCSS:   background-blue-500 make-rounded-lg add-shadow-md add-padding-24 color-white text-semibold
```

The SantyCSS version is self-documenting — any developer (or AI) reading it knows exactly what CSS is applied. No docs needed.

**Use the context file** — paste `santycss.context.md` into Claude, GPT-4, or Cursor's system prompt:
```
Paste santycss.context.md → AI writes SantyCSS instead of Tailwind, every time
```

---

### What's New in v2.0

#### 🦇 Creature Animations — Premium Free

10 hand-crafted creature animations included free in v2.0. No extra import, no paywall — just add the class.

| Class | Creature | Description |
|---|---|---|
| `animate-bat-fly` | 🦇 Bat | Flies across screen with arcing path |
| `animate-bat-wings` | 🦇 Bat wings | Wing flap loop (combine with `animate-bat-fly`) |
| `animate-butterfly` | 🦋 Butterfly | Wing flap using scaleX |
| `animate-butterfly-drift` | 🦋 Butterfly drift | Drifts through the air while flapping |
| `animate-firefly` | 🌟 Firefly | Erratic glowing float |
| `animate-firefly-glow` | ✨ Firefly glow | Pulsing yellow glow effect |
| `animate-spider-drop` | 🕷️ Spider | Descends on thread and ascends |
| `animate-spider-swing` | 🕷️ Spider swing | Pendulum swing on thread |
| `animate-fish-swim` | 🐟 Fish | Swims with tail-wave body motion |
| `animate-jellyfish` | 🎐 Jellyfish | Pulsing bell contraction + float |
| `animate-jellyfish-tendrils` | 🎐 Tendrils | Trailing tendril sway |
| `animate-bird-flock` | 🐦 Bird | Soaring arc with rotation |
| `animate-bird-flock-2` / `animate-bird-flock-3` | 🐦🐦 Flock | Staggered offsets for formation effect |
| `animate-bee-hover` | 🐝 Bee | Hovering with natural drift |
| `animate-bee-buzz` | 🐝 Buzz | Rapid wing-buzz shake |
| `animate-snake-slither` | 🐍 Snake | Sinusoidal slithering path |
| `animate-dragon-fire` | 🔥 Dragon fire | Fire burst expanding and fading |
| `animate-fire-flicker` | 🔥 Flicker | Rapid flame flicker |

```html
<!-- Bat flying across -->
<span class="animate-bat-fly animate-bat-wings">🦇</span>

<!-- Butterfly flapping and drifting -->
<span class="animate-butterfly animate-butterfly-drift">🦋</span>

<!-- Firefly with glow -->
<span class="animate-firefly animate-firefly-glow">✨</span>

<!-- Bird flock formation (3 birds) -->
<span class="animate-bird-flock">🐦</span>
<span class="animate-bird-flock-2">🐦</span>
<span class="animate-bird-flock-3">🐦</span>

<!-- Dragon fire breath -->
<span class="animate-dragon-fire animate-fire-flicker">🔥</span>
```

> 🎬 **[See all creature animations live →](https://santycss.com/animations.html#creature-animations)**

---

### What's New in v1.9

#### 🌊 Scroll & Scrollbar Utilities

| Class | Description |
|---|---|
| `scroll-smooth` | `scroll-behavior: smooth` |
| `scroll-auto` | `scroll-behavior: auto` |
| `scrollbar-thin` | Narrow scrollbar (webkit + standard) |
| `scrollbar-dark` | Dark-themed scrollbar |
| `scrollbar-hidden` | Hide scrollbar, keep scroll functionality |

#### 🪟 Glass Morphism

| Class | Description |
|---|---|
| `glass` | Frosted glass effect (blur + semi-transparent white) |
| `glass-dark` | Dark frosted glass |
| `glass-light` | Light frosted glass |

#### 🌈 Radial Gradients

```html
<div class="gradient-radial-blue-purple">...</div>
<div class="gradient-radial-pink-orange">...</div>
```

All `gradient-radial-*` utilities use CSS `radial-gradient()` matching the existing linear gradient palette.

#### 🎬 New Animation Utilities

| Class | Description |
|---|---|
| `animate-spin-slow` | Slow clockwise rotation |
| `animate-spin-fast` | Fast clockwise rotation |
| `animate-spin-cw` | Explicit clockwise spin |
| `animate-spin-ccw` | Counter-clockwise spin |
| `animate-spin-xslow` | Very slow rotation |
| `animate-pulse-dot` | Pulsing dot indicator |
| `skill-bar-animated` | Animated skill/progress bar fill |

```html
<!-- Pulsing status indicator -->
<span class="animate-pulse-dot background-green-500"></span>

<!-- Animated skill bar -->
<div class="skill-bar-animated" style="--skill-width: 80%"></div>

<!-- Counter-clockwise spinner -->
<div class="animate-spin-ccw">↺</div>
```

---

### What's New in v1.8

#### 🎨 SantyCSS Inspector — Figma Plugin

Inspect any Figma layer and get the exact SantyCSS classes in one click.

**Download / Install:**

> 🌐 **[Download from santycss.com/docs.html](https://santycss.com/docs.html#figma-plugin)** — full setup guide and one-click download

**Local development install:**
1. Clone this repo — the plugin lives in `figma-plugin-santycss/`
2. Open **Figma Desktop** → Plugins → Development → **Import plugin from manifest**
3. Select `figma-plugin-santycss/manifest.json`
4. Select any frame/text layer → run **SantyCSS Inspector**

**What it detects:**

| Figma property | SantyCSS output |
|---|---|
| Auto-layout (horizontal) | `make-flex flex-row` |
| Auto-layout (vertical) | `make-flex flex-column` |
| Alignment | `justify-center`, `align-center`, `justify-between` |
| Gap | `gap-16`, `gap-24` |
| Padding | `add-padding-24`, `add-padding-x-16 add-padding-y-8` |
| Width / Height | `set-width-320`, `set-width-full`, `set-height-fit` |
| Corner radius | `round-corners-8`, `make-pill` |
| Stroke | `add-border-1`, `border-color-blue-500` |
| Fill / background | `background-blue-500` (nearest of 200 palette colors) |
| Text color | `color-gray-900` |
| Font size | `set-text-16` |
| Font weight | `text-bold`, `text-semibold` |
| Text align | `text-center`, `text-right` |
| Drop shadow | `add-shadow-sm` / `add-shadow-lg` |
| Opacity | `opacity-50` |
| Clips content | `overflow-hidden` |

**Plugin UI:**
- Grouped classes (Layout / Spacing / Size / Typography / Color / Border / Effects)
- Click any chip to copy that class
- **Copy All** button — copies all classes as one string
- Dark mode — follows Figma's theme automatically

---

### What's New in v1.7

#### ♿ Accessibility Utilities

| Class | What it does |
|---|---|
| `.skip-to-content` | Skip-nav link — visible on focus, hidden otherwise |
| `.focus-trap` | Container for modal/drawer focus trapping |
| `.aria-live-polite` / `.aria-live-assertive` | Visually hidden ARIA live regions |
| `.screen-reader-only` | Visually hide but keep accessible |
| `.focus-ring` / `.focus-ring-white` | Consistent focus outline utilities |
| `.focus-visible-ring` | Focus ring only on keyboard navigation |
| `.motion-safe-animate` | Disables animation when OS reduces motion |
| `.high-contrast-border/bg/outline` | `forced-colors` media query support |

#### 🌐 Internationalisation (i18n)

| Class | What it does |
|---|---|
| `.add-padding-block-{n}` / `.add-padding-inline-{n}` | Logical padding (direction-aware) |
| `.add-margin-block-{n}` / `.add-margin-inline-{n}` | Logical margin |
| `.pin-block-start-0` / `.pin-inline-start-0` | Logical positioning |
| `.border-block-start` / `.border-inline-start` | Logical borders |
| `.make-text-vertical` | `writing-mode: vertical-rl` — for CJK/Japanese |
| `.make-text-vertical-up` | `writing-mode: vertical-lr` |
| `.text-orientation-mixed` / `.text-orientation-upright` | Text orientation control |
| `.text-direction-ltr` / `.text-direction-rtl` | Explicit `direction` control |

#### 📱 Mobile-First Components

| Class | What it does |
|---|---|
| `.bottom-sheet` + `.open` | Slide-up panel from bottom (with safe-area support) |
| `.bottom-sheet-handle` / `.bottom-sheet-body` / `.bottom-sheet-footer` | Bottom sheet parts |
| `.bottom-sheet-overlay` + `.visible` | Semi-transparent backdrop |
| `.swipe-carousel` + `.swipe-carousel-item` | Touch-friendly horizontal scroll carousel |
| `.swipe-carousel-full` / `.peek` / `.multi` | Carousel layout variants |
| `.swipe-carousel-dot` + `.active` | Progress dots |
| `.pull-to-refresh` + `.pulling` / `.refreshing` | Pull-to-refresh indicator |
| `.padding-safe-top/bottom/left/right/all` | `env(safe-area-inset-*)` padding |

#### 🗓 New Components

| Class | What it does |
|---|---|
| `.command-palette-wrap` + `.open` | VS Code-style Ctrl+K command palette overlay |
| `.command-palette-input` / `.command-palette-item` | Command palette parts |
| `.date-picker` / `.date-picker-grid` / `.date-picker-day` | Full calendar date picker |
| `.date-picker-day.today` / `.selected` / `.in-range` | Day state modifiers |

#### 🎨 Figma Plugin

The **SantyCSS Figma Plugin** is live — inspect Figma designs and get the exact SantyCSS classes that match. See [What's New in v1.8](#-santycss-inspector--figma-plugin) above for full details and the download link.

---

### What's New in v1.4

#### 🧩 VS Code IntelliSense Extension

**SantyCSS IntelliSense** is now available as a VS Code extension — similar to Tailwind CSS IntelliSense.

- **Autocomplete** — type inside `class=""` or `className=""` and get instant suggestions for all 8,500+ SantyCSS classes
- **Hover docs** — hover any class to see the CSS it generates
- **Works in** HTML, JSX, TSX, Vue, Svelte, PHP, ERB
- **Toggle command** — `SantyCSS: Toggle IntelliSense` in the Command Palette

Install: search **SantyCSS IntelliSense** in the Extensions panel.

---

### What's New in v1.3

#### 🎨 70+ SVG Icons (new: Business & Finance)

SantyCSS now ships **two icon systems** in `santy-icons.css`:

**Brand Icons** (35) — `.brand-icon` + `.brand-icon-{name}`
Social media, developer tools, platforms & payment services.

**Business & Finance Icons** (35) — `.icon` + `.icon-{name}`
35 utility icons sourced from Font Awesome 6 Free (CC BY 4.0):

| Category | Icons |
|---|---|
| Charts | `chart-bar` · `chart-column` · `chart-line` · `chart-pie` · `chart-area` · `chart-simple` |
| Money | `dollar-sign` · `euro-sign` · `coins` · `money-bill` · `money-bill-wave` · `sack-dollar` · `percent` |
| Business | `briefcase` · `handshake` · `building` · `building-columns` · `landmark` · `store` · `hotel` |
| Documents | `file-invoice` · `file-invoice-dollar` · `receipt` · `credit-card` · `wallet` |
| Commerce | `tag` · `tags` · `cash-register` · `calculator` · `piggy-bank` · `scale-balanced` |
| Trends | `arrow-trend-up` · `arrow-trend-down` · `hand-holding-dollar` · `house` |

```html
<!-- Include the icon stylesheet -->
<link rel="stylesheet" href="santy-icons.css">

<!-- Brand icon (social/dev) -->
<span class="brand-icon brand-icon-github"></span>
<span class="brand-icon brand-icon-react brand-icon-color-react brand-icon-xl"></span>

<!-- Business & Finance icon -->
<span class="icon icon-briefcase"></span>
<span class="icon icon-dollar-sign icon-xl" style="color:#16a34a;"></span>
<span class="icon icon-chart-line icon-32"></span>
```

**Size modifiers** (same for both systems):
```
.icon-xs  .icon-sm  .icon-md  .icon-lg  .icon-xl
.icon-2x  .icon-3x  .icon-4x  .icon-5x  .icon-6x
.icon-16  .icon-24  .icon-32  .icon-48  .icon-64
```

**Animations:**
```html
<span class="icon icon-coins icon-spin icon-xl" style="color:#f59e0b;"></span>
```

> 🎨 **[Icon Browser](https://santycss.com/icons.html)** — search, filter, and copy-click any icon

---

### What's New in v1.2

#### 🎬 120+ Animations (was 70+)

**Scroll-Triggered** — elements animate when they enter the viewport:
```html
<div class="animate-on-scroll-slide-up scroll-reveal-delay-200">Reveals on scroll</div>
<!-- Add IntersectionObserver once in your JS -->
```

**Hover-Triggered** — full animations on mouse-over, not just transforms:
```html
<button class="make-button style-primary on-hover:animate-rubber-band">Hover me</button>
<div class="animate-text-gradient-flow set-text-32 text-bold">Gradient Flow</div>
```

**Text Animations:**
```html
<h1 class="animate-typewriter">Hello, World!</h1>
<h2 class="animate-text-glitch">Glitch</h2>
<p class="animate-text-neon-pulse color-blue-400">Neon Pulse</p>
```

**Staggered Entrances** — children animate in sequence:
```html
<ul class="animate-stagger-slide-up animate-stagger-children-100">
  <li>Item 1</li>  <!-- 0ms delay   -->
  <li>Item 2</li>  <!-- 100ms delay -->
  <li>Item 3</li>  <!-- 200ms delay -->
</ul>
```

**3D Animations:**
```html
<div class="animate-flip-3d-y">Card flip</div>
<div class="animate-morph-blob" style="width:80px;height:80px;background:#6366f1;"></div>
<div class="animate-border-spin">Spinning border</div>
```

**UI Feedback Animations** — paired with components:
```html
<div class="animate-toast-in">Toast notification</div>
<div class="animate-modal-in">Modal dialog</div>
<div class="animate-error-shake">Form error</div>
```

**New helper classes:**
```
animation-ease-bounce     animation-ease-elastic    animation-ease-spring
animation-direction-reverse  animation-direction-alternate
animation-pause-on-hover  animation-delay-750       animation-delay-1500
animation-delay-2500      animation-speed-ultra-fast
```

---

#### 🧩 Component Variant System (`make-*`)

Replaces the old `btn btn-primary` pattern with a composable modifier system:

```html
<!-- Old way -->
<button class="btn btn-success btn-lg">Old</button>

<!-- New way -->
<button class="make-button style-success size-large shape-pill">New</button>
<button class="make-button style-danger size-small shape-rounded">Delete</button>
<div class="make-card style-elevated">
  <div class="card-body">...</div>
</div>
<span class="make-badge style-success">Active</span>
<div class="make-alert style-warning">Watch out</div>
```

**All components:** `make-button` · `make-card` · `make-badge` · `make-alert` · `make-input` · `make-avatar` · `make-spinner` · `make-skeleton` · `make-progress` · `make-navbar` · `make-tooltip` · `make-modal` · `make-drawer` · `make-accordion` · `make-dropdown`

**Style modifiers:** `style-primary` · `style-secondary` · `style-success` · `style-danger` · `style-warning` · `style-info` · `style-outline` · `style-ghost` · `style-dark` · `style-flat` · `style-elevated` · `style-bordered`

**Size modifiers:** `size-small` · `size-large` · `size-xl` · `size-full`

**Shape modifiers:** `shape-pill` · `shape-rounded` · `shape-square`

---

#### 🌐 20 Modern CSS Utility Groups

| Group | Classes |
|---|---|
| Container Queries | `container-query`, `cq-sm:make-flex`, `cq-md:grid-cols-3` |
| Scroll & Snap | `scroll-smooth`, `scroll-snap-x`, `scroll-snap-center`, `overscroll-contain` |
| Logical Properties | `add-padding-inline-{n}`, `ps-{n}`, `pe-{n}`, `ms-auto`, `text-start`, `text-end` |
| Fluid Typography | `text-fluid-sm` through `text-fluid-hero` (CSS `clamp()`) |
| Clip Path | `clip-circle`, `clip-hexagon`, `clip-diamond`, `clip-star`, `clip-arrow-right` |
| Gradients | `gradient-radial-from-center`, `gradient-conic`, `text-gradient-blue-to-purple` |
| Advanced Grid | `grid-auto-fit-min-200`, `masonry-cols-3`, `grid-area-header/sidebar/main/footer` |
| Advanced Typography | `text-balance`, `text-pretty`, `text-clamp-1/2/3`, `drop-cap`, `font-tabular-nums` |
| Cursor Utilities | 30 cursor types including `cursor-cell`, `cursor-copy`, `cursor-resize-ns` |
| Dynamic Viewport | `set-height-dvh`, `set-height-svh`, `set-height-lvh`, `set-min-height-dvh` |
| Color Mix / Opacity | `background-blue-500/50`, `background-white/75`, `background-mix-blue-red-50` |
| Semantic Z-index | `z-modal: 400`, `z-tooltip: 600`, `z-toast: 700`, `isolate` |
| View Transitions | `view-transition-fade`, `view-transition-slide` (View Transitions API) |
| Size Utilities | `set-size-16` through `set-size-200`, `set-size-full/screen/fit` |
| Print Utilities | `print-hidden`, `print-only`, `print-break-before`, `print-show-links` |
| Subgrid | `grid-cols-subgrid`, `span-col-subgrid-3` |
| Math / Calc | `set-width-calc-100-minus-64`, `set-height-calc-screen-minus-80`, `set-max-width-readable` |
| Pointer / Touch | `touch-none`, `touch-pan-x`, `touch-manipulation`, `will-change-transform` |
| @layer | `@layer santy-base, santy-utilities, santy-components, santy-overrides` |
| 3D Transform | `perspective-*`, `rotate-3d`, `transform-origin-*` (extended) |

---

#### 🤖 Built for the AI Era

SantyCSS ships a **context file** (`santycss.context.md`) — paste it into Claude, GPT-4, or Cursor's system prompt and the AI generates SantyCSS instead of Tailwind, every time:

```
Paste santycss.context.md → AI writes SantyCSS instead of Tailwind
```

The **built-in AI Generator** converts plain English → SantyCSS classes in the browser (no API key):

> "a centered flex container with green background and white text and gap"
> → `make-flex align-center justify-center background-green-500 color-white gap-16`
