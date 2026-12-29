# SantyCSS

**Utility-first CSS with plain-English class names. No build step required.**

[![npm version](https://img.shields.io/npm/v/santycss.svg?style=flat-square)](https://www.npmjs.com/package/santycss)
[![weekly downloads](https://img.shields.io/npm/dw/santycss.svg?style=flat-square)](https://www.npmjs.com/package/santycss)
[![size](https://img.shields.io/badge/santy--next-94KB_gzipped,_a_few_KB_built-blue?style=flat-square)](#sizes)
[![CI](https://img.shields.io/github/actions/workflow/status/Santy-Labs/santyCSS/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/Santy-Labs/santyCSS/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/santycss.svg?style=flat-square)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/Santy-Labs/santyCSS?style=flat-square)](https://github.com/Santy-Labs/santyCSS)

**Why SantyCSS:** for people who want to read their markup without a cheat sheet and get a finished design without building one. Every class is whole words and literal pixels (`padding-24` is 24px), and it ships with its own look, Persimmon, plus components that work in plain HTML.

Class names follow one grammar, `property-[modifier]-value`: `padding-24`, `radius-12`, `display-flex`. You can read the markup without a cheat sheet, and so can AI tools.

📖 [Docs](https://santycss.com/docs.html) · 🔎 [Class reference](https://santycss.com/classes.html) · 🎮 [Playground](https://santycss.com/playground.html) · 🧩 [Templates](https://santycss.com/templates.html) · 📝 [Changelog](CHANGELOG.md) · 🤝 [Contributing](CONTRIBUTING.md)

> **New in v2.13: the reliability release**
> - **Fixes from a full audit ([AUDIT-2.12.md](AUDIT-2.12.md))**: about 60 bugs in the build step, `santy.js`, the JIT, the Prettier plugin, the CSS and the WordPress builder, each with a test.
> - **`santy-next.css` now ships every current utility**, plus emerald, sky, fuchsia and neutral, and a minified `santy-next.min.css`.
> - **Accessible by default**: focus returns to the opener when a modal closes, nested overlays work, and the Persimmon focus ring, borders and muted text meet WCAG contrast.
> - **Safer tools**: migrators preview unless you pass `--write`, the JIT rejects class names that could inject CSS, and PostCSS injects the framework once, at `@santycss;`.
>
> [Full changelog →](CHANGELOG.md) · Upgrading from 2.12? See [Upgrading to 2.13](#upgrading-to-213).
>
> **v2.12**: the Tailwind migrator converts about 97% of real projects, `layer: true` runs SantyCSS next to Tailwind, one starting file, and a [stability promise](STABILITY.md).

---

## Quick start

**One file.** Every new project starts with `santy-next.css`: the Persimmon theme, the components and every utility under its current name.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-next.min.css">
```

(`santy-next.css` is the same file, unminified.) Or with npm:

```bash
npm i santycss
```

```js
import 'santycss/css/next';
```

**Use it:**

```html
<article class="card">
  <span class="badge badge-primary">Most popular</span>
  <h3 class="card-title">Pro plan</h3>
  <p class="card-text">Unlimited projects and priority support.</p>
  <button class="button button-primary button-lg">Upgrade</button>
</article>

<div class="display-flex align-center gap-16 padding-24 background-white radius-12 shadow-md">
  <h3 class="text-size-20 text-bold color-gray-900">Built from utilities</h3>
</div>
```

That's it. `npx santycss init` scaffolds a starter page. When the site is ready to ship, add a build step ([below](#ship-only-what-you-use)) and the same file shrinks to what your pages use, a few KB gzipped. Every other file in the package is either optional (icons, `santy.js`) or for sites that already use an older bundle ([Other files](#other-files)).

For full pages, see the [SaaS landing](https://santycss.com/examples/saas-landing.html) and [dashboard](https://santycss.com/examples/dashboard.html) examples, which are built with nothing but `santy-next.css`.

![SaaS landing page built with SantyCSS in the Persimmon theme](https://raw.githubusercontent.com/Santy-Labs/santyCSS/main/site/assest/example-saas-landing.jpg)

*A [SaaS landing page](https://santycss.com/examples/saas-landing.html) built with nothing but `santy-next.css`. See also the [dashboard](https://santycss.com/examples/dashboard.html), [every component](https://santycss.com/examples/components.html) and the [template gallery](https://santycss.com/templates.html).*

---

## Read it like a sentence

```html
<div class="display-flex align-center gap-16 padding-24 background-white radius-12 shadow-md on-hover:scale-105">
```

| Class | Says |
|---|---|
| `display-flex` | display: flex |
| `align-center` | align items to the centre |
| `gap-16` | 16px gap |
| `padding-24` | 24px padding |
| `background-white` | white background |
| `radius-12` | 12px corner radius |
| `shadow-md` | medium shadow |
| `on-hover:scale-105` | grow to 105% on hover |

The number in a class is the pixel value, so there's no scale to memorise and no cheat sheet to keep open.

---

## What's included

- **Utilities.** Layout, spacing, typography, 22 colour families, borders, shadows, transforms. Responsive, state, `dark:`, `:has()`, ARIA and RTL variants.
- **Components.** Button, card, navbar, input, badge, alert, modal, tabs and pricing, each with `primary` / `secondary` / `outline` / `ghost` and `sm` / `md` / `lg`: `button button-primary button-lg`. They work in plain HTML with no JS. (Sites on the classic build keep its drawers, toasts and data tables in `santy-start.css`.)
- **santy.js.** A dependency-free behaviour layer. `data-santy-toggle="modal"` gives you focus trapping, Esc to close, scroll lock, an inert background and ARIA wiring. Focus returns to the opener on close, overlays nest, and `Santy.modal.destroy(el)` releases everything if you remove an open modal (the React, Vue and custom-element wrappers call it on unmount).
- **Framework adapters.** Custom elements (`<santy-modal>`), React hooks (`santycss/react`), Vue composables (`santycss/vue`).
- **Icons.** 2,100+ SVG icons as CSS classes: `<span class="icon icon-house"></span>`. [Browse them →](https://santycss.com/icons.html)
- **Animations.** 120+, including scroll-triggered effects and creature animations (`animation-butterfly`). [See them →](https://santycss.com/animations.html)
- **Themes.** Persimmon by default (warm paper, ink, serif headlines), with light and dark modes. Every value is a `--santy-*` variable, and there are 5 prebuilt presets.
- **Dark mode.** `<html class="dark">` or `data-theme="dark"` switches the theme and every `dark:` utility together. With no theme set, the theme and `dark:` both follow the OS; `class="light"` or `data-theme="light"` pins light mode. Set `"darkMode": "class"` in `santy.config.json` to make `dark:` follow only the theme. `santy.js` keeps a `data-theme` your server rendered.
- **Config and plugins.** `santy.config.json` for colours, spacing, breakpoints, `darkMode` and a prefix; a plugin API; `@apply` via `santycss/postcss`.
- **Migrator.** `npx santycss migrate --from=tailwind src/ --write` converts a Tailwind project (about 97% of classes on real projects, [details](#moving-from-tailwind)). `--from=bootstrap` works the same way, and `npx santycss migrate src/ --write` updates pre-2.10 SantyCSS names. Without `--write` it only previews.
- **Tooling.** Prettier class sorting (`santycss/prettier`: sorts `class` and `className`, leaves `${…}` and bound `:class` expressions alone), `cn()` class merging (`santycss/merge`), TypeScript types for every export, a [VS Code extension](vscode-santycss/) and a Figma plugin.

---

## At a glance

| | SantyCSS |
|---|---|
| Build step | None needed. The CDN file works in production; a build is only for customising |
| Class names | Whole words, `property-modifier-value`, literal pixels |
| Look | Its own theme (Persimmon), light and dark, all CSS variables |
| Components | Button, card, navbar, input, badge, alert, modal, tabs, pricing, plus the classic set |
| JS behaviour | Optional `santy.js` for focus traps, Esc-to-close and ARIA. The new components need no JS |
| Icons | 2,100+ included |
| AI tools | Give them [`santycss.context.md`](santycss.context.md): in our [benchmark](https://santycss.com/guides/ai-benchmark.html), valid class names rose from 64–74% to about 99% |
| CSS shipped | <!--stat:gz:santy-next.min.css-->93 KB<!--/stat--> gz for `santy-next.min.css` from the CDN, a few KB gz built for a real page |

### Trade-offs

- **Longer class names mean larger HTML.** Gzip removes most of the difference, but the source is wordier.
- **The CDN file is large** (<!--stat:gz:santy-next.min.css-->93 KB<!--/stat--> gzipped minified, because it carries every utility and the animation library). Add a build step for production and it drops to what you use.
- **Arbitrary values need a build step or `santy-jit.js`.** From the plain CDN file, only the values the bundle ships work; `npx santycss generate` or the Vite/PostCSS plugin generate any other number.
- **Not the best fit** if your design system needs a Sass pipeline.

---

## Install options

`santy-next.css` is the starting file for everything below: the CDN link, `import 'santycss/css/next'`, and the default base of the generator and both plugins.

Optional extras, on top of it:

```html
<!-- Icons: <span class="icon icon-house"></span> -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-icons.css">
<!-- Behaviour for the classic components: focus traps, Esc to close, ARIA -->
<script src="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy.js" defer></script>
```

PostCSS, Vite and every module import are in the [docs](https://santycss.com/docs.html).

### Ship only what you use

With a build step, SantyCSS writes only the CSS your files use: the [SaaS landing example](https://santycss.com/examples/saas-landing.html) comes to <!--stat:built-gz-->7 KB<!--/stat--> gzipped. Classes come from `santy-next.css` exactly as the CDN serves them. Anything the file doesn't ship is generated on the spot: other numbers (`padding-137`, `text-size-19`, `width-1-of-7`), any variant on any class (`dark:on-hover:shadow-md`, `md:before:inset-0`), and `[…]` values (`width-[calc(100%-32px)]`, `color-[#2e026d]`). No runtime JavaScript is involved.

**Vite:**

```js
// vite.config.js
import santycss from 'santycss/vite';
export default { plugins: [santycss({ content: ['./index.html', './src/**/*.{js,jsx,ts,tsx,vue}'] })] };
```

Then `import 'santycss/css/next'` as usual. In dev every class works as soon as you type it, and a new arbitrary value updates the page without a reload.

**Any other setup (CLI):**

```bash
npx santycss generate index.html "src/**/*.{jsx,tsx}" --out=public/santy.css --watch
```

Names that look like SantyCSS but match nothing (`padding-abc`) are reported as likely typos, and a path that matches no files is an error (exit 1), so a typo can't ship an empty stylesheet. Node (`require('santycss').generate`) works the same way.

Class names are found in `class` / `className` attributes, `:class` / `[ngClass]` / `class:name`, `cn()` / `clsx()` / `cx()` / `cva()` / `tv()` / `twMerge()`, `classList` calls, `className =` and template literals, including one-word classes such as `card` and `button`. Rules for `data-theme="dark"` and `.dark` are always kept, so a theme switched from JavaScript survives the build. Unused `@keyframes` are dropped.

**PostCSS:**

```js
// postcss.config.js
module.exports = { plugins: [require('santycss/postcss')({ content: ['./src/**/*.{html,js,jsx,ts,tsx,vue}'] })] };
```
```css
/* src/main.css: SantyCSS is written here, once */
@santycss;
.my-rule { @apply padding-16 radius-8; }
```

The framework goes where `@santycss;` is. Every other CSS file (CSS modules included) only gets its `@apply` lines expanded. Without a marker it goes into the files named by `entry`, or the first file processed, with a warning. Options: `content`, `safelist`, `base` (default `'next'`), `entry`, `apply`, `arbitrary`, `layer`.

### Moving from Tailwind

**1. Convert the class names.**

```bash
npx santycss migrate --from=tailwind src/ --diff    # preview (the default)
npx santycss migrate --from=tailwind src/ --write   # write
```

It converts class attributes, `className` expressions, `cn()` / `clsx()` / `cva()` calls, `classList` calls and `@apply` lines. In JS, TS, Vue, Svelte and Astro files it also converts class lists kept in plain strings (theme objects, variant maps). Variants chain (`dark:hover:bg-neutral-800` → `dark:on-hover:background-neutral-800`). `!important`, `/opacity`, `[arbitrary]` values and arbitrary variants (`[&>li]:`, `data-[state=open]:`) are kept. Tailwind v3 or v4 is read from your `package.json`, or set it with `--tw=3`.

On 1,604 files from eight public Tailwind projects (create-next-app, create-t3-app, Flowbite, Preline, Tremor, Material Tailwind and others), it rewrote 97.7% of Tailwind classes, and never a token that wasn't one. Classes it can't convert, such as plugin variants (`hs-open:`), are left as they were and listed for you. A string is converted only when it reads as a class list, so `display: 'inline-block'` and prose stay as they are. `--strict` limits it to class attributes and class helpers.

Converted classes that aren't in the CDN file are listed at the end. Build your CSS with `generate` or a plugin so they exist.

A path is required, and symbolic links inside it are skipped, so the migrator never writes outside the folder you name. In `@apply` lines it writes only classes `@apply` can expand; variants are left in Tailwind form and listed.

Differences to expect: SantyCSS uses Tailwind v3's colour values (v4's oklch palette is slightly more saturated), and `text-xs` to `text-lg` take the page's line height instead of Tailwind's per-size one. The v4 renames are handled (`rounded-sm` → `radius-4`, `shadow-sm` → `shadow`, `blur-sm` → `blur`), but shadow values are SantyCSS's own. `ring-offset-*` is listed as converted approximately, and `ring-inset` is left unconverted.

**2. Run both while you switch (Tailwind v4).** Put SantyCSS in a cascade layer between Tailwind's base and utilities:

```js
santycss({ content: [...], layer: true })          // Vite or PostCSS
```
```bash
npx santycss generate src --out=public/santy.css --layer
```

or, from the CDN:

```css
@layer theme, base, santy, components, utilities;
@import url("https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-next.css") layer(santy);
@import "tailwindcss";
```

Then Tailwind's preflight can't undo SantyCSS components, SantyCSS's reset can't undo Tailwind utilities (an icon with `size-4` stays 16px), and where an element still carries both, Tailwind's class wins until you convert it. Load SantyCSS before Tailwind, or start your CSS with the `@layer` line above: layer order is set by the first mention.

**With Tailwind v3**, don't use a layer. Tailwind v3's CSS isn't layered, so its preflight would override everything in one. Load SantyCSS first and Tailwind after it.

### Other files

For sites that already use them. New projects don't need any of these.

| File | What it is |
|---|---|
| `santy-start.css` | The classic build: utilities and the classic components under both old (`make-flex`) and new names |
| `santy-core.css` | Classic utilities without components |
| `santy.css` / `santy.min.css` | Every classic utility, component and animation under old and new names. Classic theme only: no Persimmon theme and none of the v2.10 components (`button`, `badge-primary`); use `santy-next.css` for those |
| `santy-variants.css` | Extra variants for the classic builds (`xl:`, `peer-*`, `group-*`, `print:`, RTL). The generator writes any of these on demand |
| `santy-ui.css` | Only the Persimmon theme and components |
| `santy-jit.js` | Arbitrary values in the browser, for CDN pages without a build step |

The classic bundles carry both old and new class names until v3. Set `"legacyNames": false` in `santy.config.json` to build them with new names only. `npx santycss purge --input=src --out=santy.min.css` still trims a bundle without generating anything new (it defaults to the installed `santy-next.css`; pass `--css=` for another).

### Sizes

Generated from the build by `scripts/sync-site-stats.js`; CI fails when they are out of date.

| File | Raw | Gzipped | Brotli |
|---|---|---|---|
| `santy-next.min.css` (the starting file) | <!--stat:size:santy-next.min.css-->740 KB<!--/stat--> | <!--stat:gz:santy-next.min.css-->93 KB<!--/stat--> | <!--stat:br:santy-next.min.css-->55 KB<!--/stat--> |
| `santy-next.css` (unminified) | <!--stat:size:santy-next.css-->870 KB<!--/stat--> | <!--stat:gz:santy-next.css-->107 KB<!--/stat--> | <!--stat:br:santy-next.css-->65 KB<!--/stat--> |
| `santy-ui.css` (theme + components only) | <!--stat:size:santy-ui.css-->49 KB<!--/stat--> | <!--stat:gz:santy-ui.css-->10 KB<!--/stat--> | <!--stat:br:santy-ui.css-->9 KB<!--/stat--> |
| `santy-core.css` | <!--stat:size:santy-core.css-->752 KB<!--/stat--> | <!--stat:gz:santy-core.css-->88 KB<!--/stat--> | <!--stat:br:santy-core.css-->50 KB<!--/stat--> |
| `santy-start.css` | <!--stat:size:santy-start.css-->1017 KB<!--/stat--> | <!--stat:gz:santy-start.css-->133 KB<!--/stat--> | <!--stat:br:santy-start.css-->82 KB<!--/stat--> |
| `santy.min.css` (classic, every name) | <!--stat:size:santy.min.css-->1.81 MB<!--/stat--> | <!--stat:gz:santy.min.css-->211 KB<!--/stat--> | <!--stat:br:santy.min.css-->110 KB<!--/stat--> |
| `santy-icons.css` | <!--stat:size:santy-icons.css-->1.28 MB<!--/stat--> | <!--stat:gz:santy-icons.css-->244 KB<!--/stat--> | <!--stat:br:santy-icons.css-->192 KB<!--/stat--> |
| `santy.js` | <!--stat:size:santy.js-->86 KB<!--/stat--> | <!--stat:gz:santy.js-->23 KB<!--/stat--> | <!--stat:br:santy.js-->19 KB<!--/stat--> |
| Generated, real page ([SaaS landing](https://santycss.com/examples/saas-landing.html)) | <!--stat:built-->30 KB<!--/stat--> | <!--stat:built-gz-->7 KB<!--/stat--> | <!--stat:built-br-->6 KB<!--/stat--> |


---

## Upgrading to 2.13

No class was renamed or removed. Five behaviours changed:

- **Migrators preview by default.** Add `--write` to `npx santycss migrate …` to change files. A bare `npx santycss migrate` now asks for a path instead of rewriting the current folder.
- **PostCSS writes the framework once.** Add `@santycss;` to your main stylesheet (or pass `entry`). The default `base` is now `'next'`, as documented; pass `base: 'full'` for the classic look.
- **CLI errors instead of guessing.** `generate` and `purge` exit 1 when no files match, unknown flags exit 1, and `santycss --version` prints the version.
- **JIT arbitrary values are stricter.** Values containing `url(`, `@`, `\`, comments or unbalanced brackets are refused, and arbitrary selector variants can't contain a top-level comma. Generated rules now live in the CSSOM: read them with `SantyJIT.getCSS()`, not the `<style>` element's text.
- **Transforms compose.** `rotate-*`, `scale-*`, `skew-*` and `flip-*` each set one part of `--santy-transform`, so `rotate-45 on-hover:scale-105` keeps the rotation. CSS that sets `transform` directly still overrides them.

If you re-brand `santy-next.css`, set `--santy-primary-text` next to `--santy-primary`: it is the primary colour for text, kept at 4.5:1 contrast ([THEME.md](THEME.md)).

---

## Naming rules

Every class reads `property-[modifier]-value`. The full rationale and the scoring of the alternatives are in [NAMING.md](NAMING.md).

1. **Property first, then modifier, then value. No verbs.** `padding-top-24`, `border-left-2`, `md:display-flex`.
2. **Properties are whole words**, either the CSS name or one short word (`text`, `radius`, `shadow`, `background`): `radius-12`, `z-index-10`.
3. **Numbers are literal and whole.** Lengths are px, and unitless ratios are %. `gap-16`, `opacity-50`, `line-height-150`, `margin-top-minus-8`, `width-1-of-3`, `aspect-16-by-9`.
4. **A word means one thing.** There is one size scale (`xs sm md lg xl 2xl`). `text-bold` is fine, but numbers keep their modifier: `text-size-18`, `text-weight-600`.
5. **Components are nouns, and their options are suffixes:** `button button-primary button-lg`.

**Class count.** There are 5,500+ base classes, about 32,000 with every responsive, state and dark variant. That count leaves out the deprecated aliases. The [classmap](https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-classmap.json) lists every name and maps each old one to its replacement under `deprecated`.

### Deprecated names

**v2.10 renamed 1,632 classes** to fit the grammar (`make-flex` → `display-flex`, `add-padding-24` → `padding-24`, `round-corners-12` → `radius-12`, and so on). The old names are aliases with identical CSS in every classic bundle and stay until v3. They are left out of `santy-next.css`. `npx santycss migrate src/` rewrites them for you, and the full map is in [`dist/santy-renames.json`](dist/santy-renames.json).

Older docs also used these spellings:

| Old | Current |
|---|---|
| `make-rounded-lg`, `make-rounded-*` | `radius-8`, `radius-{n}` |
| `make-rounded-full` | `radius-pill` |
| `tablet:make-block` | `md:display-block` (768px+) or `on-tablet:display-block` (640–1023px) |
| `bg-surface` | `background-surface` |
| `text-primary` (semantic) | `color-text` |
| `text-muted` | `color-text-muted` |
| `npx santycss-migrate` | `npx santycss migrate` |

`bg-surface`, `text-primary` and `text-muted` still work. The others were documented but never shipped; `npx santycss migrate --from=tailwind` now outputs the current names.

---

## Check class names

> New in the next release (after 2.13.1).

```bash
npx santycss validate src/              # unknown classes, old names, wrong variants (exit 1 if any)
npx santycss lookup "font-size: 18px"   # find a class by name, old name or CSS
```

In ESLint, for JSX, TSX, Vue and `cn()` / `clsx()` / `cva()` strings:

```js
import santycss from 'santycss/eslint';
export default [santycss.configs.recommended];
```

`santycss/tools` gives your own scripts the same `validate()`, `search()`, `css()` and `generateStyles()`, and `santycss/registry` is the data behind them.

---

## AI integration

- **[`santycss.context.md`](https://cdn.jsdelivr.net/npm/santycss@2/santycss.context.md)** is a ready-made system prompt. Paste it into your AI tool and it writes SantyCSS with the current class names.
- **[`santy-classmap.json`](https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-classmap.json)** lists every class name. It's also importable as `santycss/classmap`, for linters, autocomplete and validating AI output.
- **[`llms.txt`](https://santycss.com/llms.txt)** and **[`llms-full.txt`](https://santycss.com/llms-full.txt)** describe the framework and every current class, generated from the CSS on each deploy.
- **MCP server** (next release): `npx santycss mcp` lets an assistant look classes up and check its own markup. It is read-only and works offline.

  ```json
  { "mcpServers": { "santycss": { "command": "npx", "args": ["-y", "santycss", "mcp"] } } }
  ```

AI tools can still get a class wrong. Run `npx santycss validate` on what they write. [Instructions to paste into your project](https://santycss.com/docs.html#ai-tools).

---

## Links

- 📖 [Website](https://santycss.com) · [docs](https://santycss.com/docs.html) · [classes](https://santycss.com/classes.html) · [components](https://santycss.com/components.html) · [icons](https://santycss.com/icons.html) · [browser support](https://santycss.com/docs.html#browser-support)
- 🧭 [Guides](https://santycss.com/guides/index.html): React, Next.js, Vue, Nuxt, SvelteKit, Astro, WordPress · [starters](examples/starters) · [AI benchmark](https://santycss.com/guides/ai-benchmark.html)
- 🎮 [Playground](https://santycss.com/playground.html) · [templates](https://santycss.com/templates.html) · [Webflow guide](https://santycss.com/webflow.html)
- 📝 [Changelog](CHANGELOG.md) · 🤝 [Contributing](CONTRIBUTING.md) · 🐛 [Issues](https://github.com/Santy-Labs/santyCSS/issues) · 💬 [Discussions](https://github.com/Santy-Labs/santyCSS/discussions)

---

## License and credits

MIT © [Santy](https://github.com/ChintuSanty). Made in India 🇮🇳.

Icons are adapted from [Bootstrap Icons](https://icons.getbootstrap.com/) (MIT, © The Bootstrap Authors) and [Font Awesome Free](https://fontawesome.com/) (CC BY 4.0, © Fonticons, Inc.). See [LICENSE](LICENSE) for the third-party notices. Brand icons are trademarks of their owners and are included only to identify those brands. Their inclusion does not imply endorsement.
