# SantyCSS quality audit (v2.12.0)

**Question:** what is broken, unsafe or untrue in v2.12.0, and what to fix first?

> **Status:** every bug, security and accessibility finding below is fixed in **v2.13.0**, each with a test (see [CHANGELOG.md](CHANGELOG.md#2130--2026-12-21)). Two P2 items were handled differently from the suggested fix: `santy.css` keeps its classic theme (adding Persimmon would restyle existing sites), so the README now describes it accurately; and the `has-*` families stay in `santy-next.css` (the generator drops what a page doesn't use). The WordPress builder's widgets still use pre-v2.10 class names, which keep working until v3. **Still open (structural, not bugs):** the 29 CSS/JS files duplicated between the repo root and `dist/`, and the package size (icons and the classmap could move to separate packages). Both need a layout change that is better done in a major version.

**Method:** I ran `npm test` (273/273 pass) and `test/e2e-package.js` (passes). I installed the `npm pack` tarball into scratch Vite 6 and PostCSS 8 projects and ran every documented CLI command. I drove `santy.js`, the JIT and the web components in Playwright/Chromium, and ran the Prettier plugin under Prettier 2.8 and 3.8. I parsed every `dist/` CSS file with lightningcss and csstree, checked 1,836 numeric class names against their CSS, and computed WCAG contrast for the Persimmon theme. I also read the WordPress builder's PHP. "Verified" means the finding was reproduced by running it. The rest come from reading the code and are marked "read".

The test suite is green, but it tests what ships, not whether it behaves. Most of the findings below are things a user hits in a browser or a build, and none of them is covered by a test.

---

## Verdict

The core utility CSS is in good shape. Spacing, sizing, fractions, negatives, breakpoints and palette values are all correct, and the README's file sizes are accurate. The problems sit around that core:

1. **The build step loses styles.** The generator and purger drop single-word classes (`card`, `button`, `badge`) used in JS, drop the dark theme when it's switched with `data-theme="dark"`, and put responsive variants in the wrong order.
2. **`santy.js` gets overlays wrong for keyboard and screen-reader users.** Focus never returns to the trigger when a modal closes, nested overlays lock up, and unmounting an open modal in React or Vue freezes the page.
3. **The JIT accepts class names that can blank the page.** User HTML that is allowed to set `class` can disable all JIT styling or hide `<body>`.
4. **`santy-next.css`, the recommended file, is missing about 1,300 utilities** that the README says it has.
5. **The WordPress builder has stored XSS** reachable by a Contributor, and its contact form throws submissions away.

None of these needs a redesign. Most are one- to ten-line fixes. Each fix should land with a test, because the current suite would not have caught any of them.

---

## P0: fix before the next release

| # | Area | Problem | Evidence | Fix |
|---|---|---|---|---|
| 1 | Generator | **Single-word classes used in JS are purged.** `card`, `button`, `badge`, `alert`, `shell`, `dark` inside `className={\`…\`}`, `cn()`, `clsx()` or a ternary are dropped. This affects `generate`, `purge`, and the Vite and PostCSS plugins. | Verified with the CLI and a Vite 6 build: `cn("button", open && "button-primary")` produced no `.button` rule. Cause: `lib/purge-core.js:49,67` require a `-`, and `:57` needs 2+ tokens. | Inside class contexts (`className`, `:class`, `cn/clsx/cx/cva`, template literals), keep every token. Elsewhere, keep any undashed token that is a known class. |
| 2 | Generator | **Dark theme is purged when it's switched with `data-theme="dark"` or from JS.** | Verified: `<html data-theme="dark">` + `generate` → no dark token block. `selectorUsed` (`lib/purge-core.js:127`) judges `[data-theme="dark"], .dark` as one unit. This undoes ADOPTION-AUDIT P0 #3 for anyone with a build step. | Judge each selector in a list separately. Always keep `.dark`, `.light` and `[data-theme]` roots. |
| 3 | Generator | **Responsive variants are in the wrong order, so the wrong breakpoint wins.** | Verified at 1200px: `md:padding-137 lg:padding-99` → 137px. Cause: `lib/generate.js:231` sorts alphabetically (`lg` < `md` < `sm` < `xl`) and appends after the bundle. | Sort generated rules by breakpoint, then by state, and place each next to the bundle's rules for the same breakpoint. |
| 4 | santy.js | **Focus is never returned to the trigger when a modal, drawer or sheet closes.** | Verified (Esc and close button): focus lands on `<body>`. `santy.js:355-356` restores focus while the background is still `inert`. | Call `releaseBackgroundInert()` before `focusTrap.deactivate(el)`. |
| 5 | santy.js | **Nested overlays: the inner one is inert and can't be used.** Closing it also releases the outer one's inert background. | Verified: drawer → modal; clicking in the modal timed out. `setBackgroundInert` (`santy.js:194-205`) returns early when inert is already applied. | Keep a stack of inert sets, one per overlay. |
| 6 | santy.js, React, Vue | **Removing an open overlay from the DOM freezes the page.** Scroll stays locked, the background stays inert, and Tab is swallowed. This happens on a route change or `{show && <Modal isOpen/>}`. | Verified with DOM removal. The React and Vue wrappers have no unmount cleanup (read). | Add `Santy.modal.destroy(el)`. Drop trap entries whose element is gone. Call destroy from `useEffect` cleanup and `onUnmounted`. |
| 7 | santy.js, elements, React, Vue | **A child component's `santy:hidden` closes the parent modal.** Collapsing an accordion or closing a dropdown inside `<santy-modal>` or React/Vue `<Modal>` closes the modal. | Verified in `<santy-modal>`. Events bubble (`santy.js:69`), and listeners don't check `e.target` (`santy-elements.js:71,165`, `packages/react/index.js:86,256`, `packages/vue/index.js:68,234`). | `if (e.target !== el) return;` in every listener. |
| 8 | JIT | **One class name can disable JIT styling or hide the page.** `width-[1px/*]` opens a comment that swallows every later rule. `[&,_body]:make-hidden` emits `…, body{display:none}`. `mask-image-[url(…)]` makes outbound requests. DOMPurify keeps `class` by default, so user content can do this. | Verified in Chromium. `arbValue` (`santy-jit.js:346`) rejects only `;{}`. Arbitrary selector variants allow top-level commas. | Reject `/*`, `*/`, `\`, `<`, newlines, unbalanced quotes and parentheses, and `url(`. Wrap selector variants in `:is()` or reject commas. Insert with `insertRule` in try/catch. |
| 9 | Prettier plugin | **Corrupts template literals.** `` `make-flex ${cls}` `` → `` `make-flex${cls}` ``. `` `padding-8 text-${size}` `` → `` `text- padding-8${size}` ``. | Verified with Prettier 2.8 and 3.8. `packages/prettier/index.js:103-111` sorts and trims each static chunk. | Sort only template literals with no `${}`, or keep the edge tokens and whitespace of chunks that touch an interpolation. |
| 10 | CSS | **The modal never opens on Safari 15.4–16.x or Firefox 98–124.** `.modal[open], .modal:target, .modal:popover-open` is a single selector list. Browsers without `:popover-open` drop the whole rule. | `lib/ui/components.css:337`. The docs list both browsers as supported. | `.modal:is([open], :target, :popover-open)`. Do the same for `.field-input:user-invalid` (`lib/components-extended.css:370`). |
| 11 | CSS | **13 `on-hover:animate-*` rules are invalid and every browser drops them.** | lightningcss: 13 warnings in `santy.css` and `santy.min.css`. `lib/animations.js:607-619`: in a plain template literal, `\:` becomes `:`. | Use `String.raw` or `\\:`. Add a CI step that parses every dist file and fails on any warning. |
| 12 | WordPress builder | **Stored XSS reachable by a Contributor.** Unescaped settings are written into HTML: `$size`/`$align` (`pro/class-widget-animated-headline.php:30`), `$heading` and `$type` (`pro/class-widget-contact-form.php:28,37`), and `$align` (`pro/class-widget-call-to-action.php:33`). `json_encode($words)` inside `<script>` (`:35`) can be broken out of with `</script>`. Script runs when an editor or admin previews the post. | Read. Users with `edit_post` can save the meta (`includes/class-builder.php:64,80`), and builder data is stored without sanitising. | `esc_attr`/`esc_html` every value. Use `wp_json_encode(…, JSON_HEX_TAG\|JSON_HEX_AMP)` in scripts. Allowlist `size`, `align` and `type`. |
| 13 | WordPress builder | **The contact form discards every submission but shows "Thank you".** It posts `action=scb_form_submit`, which has no handler anywhere in the plugin. | Read: `grep scb_form_submit` finds only the `append` call. | Add a `wp_ajax_nopriv_` handler with a nonce, sanitising and `wp_mail`, or remove the widget. |

---

## P1: wrong behaviour and broken promises

### Bundles versus the README

- **`santy-next.css` is missing about 1,300 current utility names.** It ships 2,943 of the 5,201 current base names. Missing examples include `text-weight-600` (the README's own naming example), `z-index-modal`, `size-*`, `padding-inline-*`, `height-dvh`, `grid-auto-fit-*`, tints and shades, `background-black/50`, and 222 `animation-*` classes. Cause: those blocks are written after the components marker in `build.js` (about 3349–3645 and 3888–4732), and `coreCSS = fullCSS.slice(0, compSplit)` (`build.js:4778`) cuts them off. Move them before the marker. Then add a test that every current name in the classmap exists in `santy-next.css`.
- **`santy.css` / `santy.min.css` are described as "Everything, every name"**, but they contain no Persimmon theme and no v2.10 components (`.button`, `.badge-primary`: 0 matches). `build.js:5765` leaves out `UI_CSS`. Add it or correct the README.
- **santy-start's header promises responsive variants**, but `startBreakpoints` is empty (`build.js:1100`), so there are none.
- **"20 colour families"**: there are 18. emerald, sky, fuchsia and neutral are missing, but the Tailwind migrator outputs them, and the README shows `background-neutral-800`. That class only works through the generator.
- **santy-next variant coverage is thin.** Each breakpoint has 169 classes (no `md:width-1-of-2`, `md:margin-x-auto`), and there are no group, peer, ARIA or focus-visible variants in the CDN file. Say so in the README, and point people to `generate` for the rest.
- **The PostCSS plugin defaults to `base: 'full'`** (`postcss/index.js:61`), the classic look. The README says the default is `next`, which Vite and the CLI use.

### Dark mode and accessibility (CSS)

- **The default dark mode mixes themes.** With OS dark mode and no `data-theme`, `dark:` utilities switch on, but Persimmon tokens flip only for `[data-theme="auto"]`. The page keeps a light background with dark utilities on top: `dark:color-white` in a `.card` is white on white. Flip the tokens under `:root:not(.light,[data-theme])` inside the media query.
- **In `data-theme="auto"`, `.button-danger` and `.button-success` keep white text on their dark-mode colours** (2.26:1 and 1.83:1). `lib/ui/components.css:74` covers only `.dark` and `[data-theme="dark"]`.
- **The classic bundles have three separate dark switches** (`.dark .card` rules that ignore `[data-theme]`, a `.dark-auto` class, and the tokens). Generate all three from one `:where(.dark,[data-theme="dark"])` selector plus an auto variant.
- **Persimmon contrast failures:**

  | Pair | Light | Dark | Needs |
  |---|---:|---:|---:|
  | Focus ring on `.button` / `.input` | 1.64 | 2.28 | 3:1 |
  | Input border (`--santy-border-strong`) | 1.74 | 1.67 | 3:1 |
  | `.navbar-primary` links | 3.56 | 5.00 | 4.5:1 |
  | `.pricing-primary` muted text / plan name | 3.07 / 3.83 | | 4.5:1 |
  | `.color-primary` on paper | 4.43 | | 4.5:1 |
  | Placeholder | 3.70 | 4.46 | 4.5:1 |

  `.button` and `.input` also set `outline:none`, so focus is invisible in Windows High Contrast. Use `outline: 2px solid transparent` plus an opaque ring. Buttons, badges, alerts and muted text pass, and every animation bundle respects `prefers-reduced-motion`.
- **`color-mix()` without a fallback** (`--navbar-bg` and 14 more) needs Safari 16.2. On Safari 15.4–16.1, which the docs list as supported, the navbar background is transparent. Declare a solid value first.

### santy.js and the wrappers

- **Overlays that aren't direct children of `<body>` get no inert background** (`santy.js:198`). In React and Vue, where everything lives in `#root`, screen readers can still browse the page behind a modal. The comment at `packages/react/index.js:242` that "a portal buys nothing" is wrong. Walk up to `<body>`, inerting siblings at each level, or portal the modal to `<body>`. (Verified.)
- **Clicking a toggle inside an open dropdown leaves the dropdown open** behind the modal it opens (`santy.js:1475`: click-outside runs after early returns). (Verified.)
- **Esc never closes a combobox.** The Escape branch in `comboKeydown` is dead code (`santy.js:1483`). (Verified.)
- **The combobox filter overwrites labels with `data-value`** ("United States" becomes "us") and matches against the wrong text (`santy.js:1116-1125`). Highlighting breaks `&` and `<` into visible entities. This is not injectable. (Verified.)
- **Dragging a text selection out of a modal closes it** (`santy.js:1480`). Require both `pointerdown` and the click to land on the backdrop. (Verified.)
- **Dropdowns jump to `bottom-start` on scroll or resize**, ignoring `.dropdown-menu-right` (`santy.js:1594`). (Verified.)
- **`theme.init()` overwrites a server-rendered `data-theme`** with the OS preference (`santy.js:913`). (Verified.)
- **The tooltip deletes the anchor's existing `aria-describedby`** (`santy.js:599,607`). (Verified.)
- **JIT responsive order is wrong**: `md:padding-8 padding-24` gives 24px at 1024px because rules follow DOM order (`santy-jit.js:1330`). **JIT cost is quadratic** (`textContent +=`): 2,000 classes take 2.1 s and 4,000 take 10 s. Use ordered buckets and `insertRule`. (Verified.)
- **`cn()` in `santycss/merge` drops classes that don't conflict**: `cn('justify-center','justify-items-center')` loses `justify-center`. It also keeps real conflicts (`z-10` + `z-index-20`, `padding-24` + `padding-[13px]`). (Verified.)
- **Prettier plugin, HTML and Vue**: on Prettier 3 it doesn't sort `class=""` at all (it checks `node.type`, not `node.kind`). On Prettier 2 it corrupts `:class` expressions (`packages/prettier/index.js:50`). (Verified.)
- **`santy-elements` `define(prefix)` always throws** "constructor already used" (`santy-elements.js:255`). **The `<santy-tabs>.value` setter** throws on values containing `"` (`:144`). (Verified.)
- **`import SantyCSS from 'santycss/vue'; app.use(SantyCSS)` fails** because `install` is undefined. The `default` is nested under `module.exports` (`packages/vue/index.js:294`). (Verified.)
- **Carousel autoplay keeps running after the element is removed** (`santy.js:749`). It also has no pause control (WCAG 2.2.2). (Verified.)

### CLI and migrators

- **`santycss --version`, or any unknown `--flag`, runs the purger and overwrites `santy.min.css`** in the current directory (`cli.js:139`). Run in the repo root, it would clobber the committed file. (Verified: 1.76 MB → 83 KB.)
- **`generate` with a mistyped path exits 0 and writes CSS with no utilities** (`lib/generate.js:209` treats the path as markup). A CI build ships it. Error out when patterns match zero files. (Verified.)
- **The PostCSS plugin prepends the framework to every CSS file it processes**, so you get one copy per CSS module. `content: ['./src/**/*']` matches nothing, because the code checks for `..html` (`postcss/index.js:37,43`). (Verified.)
- **Tailwind v4 `rounded-sm` becomes `radius-2`, not `radius-4`.** A legacy `STATIC_MAP` entry (`migrate.js:119`) shadows the version-aware map, so the CHANGELOG 2.12 claim is false. `shadow-sm`, `blur-sm` and `backdrop-blur-sm` also keep v3 values. (Verified.)
- **The migrator skips real Tailwind files as "already SantyCSS"** when a `<style>` block contains `margin-top` and similar properties (`migrate.js:799`). (Verified.)
- **`@apply` output loses declarations.** Arbitrary values, `size-*` and variants become classes that `@apply` can't expand, and they come out as warnings only (`migrate.js:742`, `lib/apply.js:112`). (Verified.)
- **Both migrators write through symlinks to files outside the target folder.** A bare `npx santycss migrate` still rewrites `.` in place, because the "dry-run by default, `--write` to apply" part of ADOPTION-AUDIT #4 never landed (`scripts/migrate.js:261`). (Verified.)
- **`npx santycss purge` looks for `santy.css` in the current directory** (`purge.js:28`), so from an installed package it always fails with "Run node build.js first". (Verified.)

---

## P2: lower-impact issues and cleanup

- **Invalid declarations:** `.min-width-none{min-width:none}` (`build.js:426`) and `.container-type-block{container-type:block-size}` (`build.js:1685`).
- **The same class means different things in different bundles:** `order-first/last` is ±9999 in next but -1/13 in start; `backdrop-blur` is 8px vs 4px; `animate-zoom-in` and `animate-slide-up` have two keyframe definitions. `.make-skeleton` doesn't animate in santy-start, and `animate-exit-flip-out` points at a keyframe that doesn't exist.
- **Transform utilities overwrite each other:** `rotate-45 on-hover:scale-105` loses the rotation. Use the individual `rotate`, `scale` and `translate` properties.
- **`view-transition-*` classes can never match** (`build.js:3593`), and the regex minifier changes their meaning.
- **Cascade order in santy-next:** the theme is appended after the utilities, so `.eyebrow` beats `color-*` and `text-size-*`, and `:focus-visible` beats `outline-none`. santy-start and santy.css still carry an unused `@layer santy-base, …` scaffold and `.layer-base{all:revert}`.
- **`on-mobile` uses `max-width: 639px`** while `sm` starts at 640px, so neither applies at fractional widths. santy-next already uses `639.98px`.
- **The minifier is regex-based.** It removes the MIT banner and is only 9% smaller gzipped, near what lightningcss achieves. The size is content. In santy-next, the 12 `has-*` families are 37% of raw bytes and 21 of 72 KB gzipped, so they are good candidates for generate-only. santy-next has no `.min.css`. lightningcss would save 7 KB gzipped.
- **A `prefix` build breaks santy.js and dark mode:** state classes are prefixed (`.sty-open`), but the JS toggles `open` (`build.js:122`).
- **Missing types:** under strict `nodenext`, `santycss/js`, `/react`, `/vue`, `/elements`, `/sort`, `/prettier` and `/jit` give TS7016. `window.Santy` is undeclared. `ToastOptions.variant` lacks `'danger'`.
- **Smaller a11y gaps (read):** toasts pause on hover but not on keyboard focus; off-screen carousel slides are `aria-hidden` but still focusable; the speed dial closes on `mouseleave` with focus inside; `Santy.collapse.*` doesn't update `aria-expanded`.
- **Script hazards:** `scripts/build-site.js:18` does `rm -rf` on whatever path it's given (`.` deletes the checkout). `cli.js:114` writes a predictable `/tmp` file and never removes it. The migrators' regexes are quadratic on huge attributes (5.8 s on 300 KB), but only on your own files.
- **Stale files:** the root `postcss-santycss.js` is unused and would replace a user's whole stylesheet. Delete it.
- **WordPress builder:** it still uses pre-v2.10 names (`make-flex`, `add-padding-*`) and vendors its own `santy.min.css`. The shortcode widget lets any `edit_post` user run any shortcode, as core already allows.

## Repo, CI and release

- **`.claude/settings.local.json` and `.claude/settings.json.bak` are committed.** They contain a local Windows user path and a domain allowlist. The shared `.claude/settings.json` pre-approves `git push`, `npm publish` and `git rm` for anyone using Claude Code in this repo, plus dozens of stale one-off `sed` rules from v1.x. Untrack the local files, add them to `.gitignore`, and trim the shared file to read-only commands.
- **The publish workflow is weaker than CI.** `publish.yml` publishes on any push to main without the tsc, e2e and dist-drift checks. It has no `permissions:` block and no `--provenance`, and its actions are pinned to tags, not SHAs. Make publish depend on the CI job (`needs:` or `workflow_run`), add `permissions: contents: read, id-token: write`, and publish with `--provenance`.
- **29 files are duplicated byte-for-byte between the root and `dist/`** (10 MB), and the repo is 14 MB. This was ADOPTION-AUDIT P2 and is still open. The package unpacks to 11 MB (icons, classmap, `build.js`).
- **`dist/sitemap.xml`** is a site file in the package folder (excluded from `files`, but built there).
- **`site/docs.html:365`** still links `santycss@2.10`.

## Status of the v2.10 adoption audit

| Item | Status |
|---|---|
| P0 #1–5 (Vite path, Vite matching, `dark:` toggle, migrator path, `init`) | Fixed and verified. **But** #3 is undone by the purger behind a build step (P0 #2 above). The "dry-run default / `--write`" part of #4 never landed. |
| #6 Migrator coverage | Template literals, variants, arbitrary values, `space-y` fixed. New gaps: v4 radius, `@apply`, skip heuristic. |
| #7 Build-time generator | Shipped. Ordering and scanning bugs (P0 #1–3 above). |
| #8 Cascade layers | Shipped as `layer: true` and the `layer(santy)` recipe, and the e2e test checks it. |
| #9 One entry point | The README now leads with `santy-next.css` (11 of 26 file mentions). But that file is missing 1,300 names, which pushes people back to `santy-start`. |
| #10 Stability promise | Shipped (`STABILITY.md`), and CI enforces it with the class baseline. |
| P2 Repo hygiene | The site moved to `site/`. Root/`dist` duplication, package size and the plugins in this repo are still open. |

## Suggested order

1. **One afternoon:** P0 #4, #7, #10 and #11, plus the two invalid declarations. These are one-line fixes to rules browsers ignore or that break components. Add a lightningcss "zero warnings" step to CI.
2. **Generator correctness (P0 #1–3)**, with e2e tests that build a page using `cn()`, `data-theme="dark"` and `md:`/`lg:` overrides, and check computed styles in Chromium.
3. **Overlay lifecycle (P0 #5, #6, nested/portal inert)**, with Playwright tests for focus return, nested overlays and unmounting.
4. **Security:** JIT value and selector sanitising (P0 #8), and the WordPress builder escaping and contact form (P0 #12–13).
5. **Bundle contents versus README:** move the cut-off utilities into `santy-next.css`, add a "every current name is in santy-next" test, and fix the README table.
6. **Dark mode and contrast**, then the P1 tooling items, then P2.

The common gap is **behavioural tests**. The suite checks that names exist and that files are in sync. It doesn't load a page. A small Playwright suite (overlay focus, dark switching, breakpoint order) and a CSS-parse step would have caught most of the P0 list.
