# SantyCSS

**Utility-first CSS with plain-English class names. No build step required.**

[![npm version](https://img.shields.io/npm/v/santycss.svg?style=flat-square)](https://www.npmjs.com/package/santycss)
[![weekly downloads](https://img.shields.io/npm/dw/santycss.svg?style=flat-square)](https://www.npmjs.com/package/santycss)
[![size](https://img.shields.io/badge/santy--next-72KB_gzipped,_~3KB_built-blue?style=flat-square)](#sizes)
[![CI](https://img.shields.io/github/actions/workflow/status/Santy-Labs/santyCSS/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/Santy-Labs/santyCSS/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/santycss.svg?style=flat-square)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/Santy-Labs/santyCSS?style=flat-square)](https://github.com/Santy-Labs/santyCSS)

**Why SantyCSS:** for people who want to read their markup without a cheat sheet and get a finished design without building one. Every class is whole words and literal pixels (`padding-24` is 24px), and it ships with its own look, Persimmon, plus components that work in plain HTML.

Class names follow one grammar, `property-[modifier]-value`: `padding-24`, `radius-12`, `display-flex`. You can read the markup without a cheat sheet, and so can AI tools.

📖 [Docs](https://santycss.santy.in/docs.html) · 🔎 [Class reference](https://santycss.santy.in/classes.html) · 🎮 [Playground](https://santycss.santy.in/playground.html) · 🧩 [Templates](https://santycss.santy.in/templates.html) · 📝 [Changelog](CHANGELOG.md) · 🤝 [Contributing](CONTRIBUTING.md)

> **New in v2.12**
> - **Move a Tailwind project over.** `npx santycss migrate --from=tailwind src/` converts about 97% of the classes in real projects, and `layer: true` runs SantyCSS next to Tailwind while you switch. See [Moving from Tailwind](#moving-from-tailwind).
> - **One starting file**, `santy-next.css`, from the CDN or through the generator, which builds only what your pages use and any value or variant you write.
> - **A [stability promise](STABILITY.md):** class names are only renamed or removed in a major version, and CI checks it.
>
> [Full changelog →](CHANGELOG.md)

---

## Quick start

**One file.** Every new project starts with `santy-next.css`: the Persimmon theme, the components and every utility under its current name.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-next.css">
```

or with npm:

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

That's it. `npx santycss init` scaffolds a starter page. When the site is ready to ship, add a build step ([below](#ship-only-what-you-use)) and the same file shrinks to what your pages use, about 3 KB gzipped. Every other file in the package is either optional (icons, `santy.js`) or for sites that already use an older bundle ([Other files](#other-files)).

For full pages, see the [SaaS landing](https://santycss.santy.in/examples/saas-landing.html) and [dashboard](https://santycss.santy.in/examples/dashboard.html) examples, which are built with nothing but `santy-next.css`.

![SaaS landing page built with SantyCSS in the Persimmon theme](https://raw.githubusercontent.com/Santy-Labs/santyCSS/main/site/assest/example-saas-landing.jpg)

*A [SaaS landing page](https://santycss.santy.in/examples/saas-landing.html) built with nothing but `santy-next.css`. See also the [dashboard](https://santycss.santy.in/examples/dashboard.html), [every component](https://santycss.santy.in/examples/components.html) and the [template gallery](https://santycss.santy.in/templates.html).*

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

- **Utilities.** Layout, spacing, typography, 20 colour families, borders, shadows, transforms. Responsive, state, `dark:`, `:has()`, ARIA and RTL variants.
- **Components.** Button, card, navbar, input, badge, alert, modal, tabs and pricing, each with `primary` / `secondary` / `outline` / `ghost` and `sm` / `md` / `lg`: `button button-primary button-lg`. They work in plain HTML with no JS. (Sites on the classic build keep its drawers, toasts and data tables in `santy-start.css`.)
- **santy.js.** A dependency-free behaviour layer. `data-santy-toggle="modal"` gives you focus trapping, Esc to close, scroll lock and ARIA wiring.
- **Framework adapters.** Custom elements (`<santy-modal>`), React hooks (`santycss/react`), Vue composables (`santycss/vue`).
- **Icons.** 2,100+ SVG icons as CSS classes: `<span class="icon icon-house"></span>`. [Browse them →](https://santycss.santy.in/icons.html)
- **Animations.** 120+, including scroll-triggered effects and creature animations (`animation-butterfly`). [See them →](https://santycss.santy.in/animations.html)
- **Themes.** Persimmon by default (warm paper, ink, serif headlines), with light and dark modes. Every value is a `--santy-*` variable, and there are 5 prebuilt presets.
- **Dark mode.** `<html class="dark">` or `data-theme="dark"` switches the theme and every `dark:` utility together. With no theme set, `dark:` follows the OS; set `"darkMode": "class"` in `santy.config.json` to make it follow only the theme.
- **Config and plugins.** `santy.config.json` for colours, spacing, breakpoints, `darkMode` and a prefix; a plugin API; `@apply` via `santycss/postcss`.
- **Migrator.** `npx santycss migrate --from=tailwind src/` converts a Tailwind project (about 97% of classes on real projects, [details](#moving-from-tailwind)). `--from=bootstrap` works the same way, and `npx santycss migrate src/` updates pre-2.10 SantyCSS names.
- **Tooling.** Prettier class sorting (`santycss/prettier`), a [VS Code extension](vscode-santycss/) and a Figma plugin.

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
| AI tools | Readable without a lookup table; [`santycss.context.md`](santycss.context.md) is a ready-made prompt |
| CSS shipped | 72KB gz for `santy-next.css` from the CDN, a few KB gz built for a real page |

### Trade-offs

- **Longer class names mean larger HTML.** Gzip removes most of the difference, but the source is wordier.
- **The CDN file is large** (72KB gzipped). Add a build step for production and it drops to what you use.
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

PostCSS, Vite and every module import are in the [docs](https://santycss.santy.in/docs.html).

### Ship only what you use

With a build step, SantyCSS writes only the CSS your files use: a typical page is about 3KB gzipped. Classes come from `santy-next.css` exactly as the CDN serves them. Anything the file doesn't ship is generated on the spot: other numbers (`padding-137`, `text-size-19`, `width-1-of-7`), any variant on any class (`dark:on-hover:shadow-md`, `md:before:inset-0`), and `[…]` values (`width-[calc(100%-32px)]`, `color-[#2e026d]`). No runtime JavaScript is involved.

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

Names that look like SantyCSS but match nothing (`padding-abc`) are reported as likely typos. PostCSS (`santycss/postcss`) and Node (`require('santycss').generate`) work the same way.

### Moving from Tailwind

**1. Convert the class names.**

```bash
npx santycss migrate --from=tailwind src/ --dry-run --diff   # preview
npx santycss migrate --from=tailwind src/                    # write
```

It converts class attributes, `className` expressions, `cn()` / `clsx()` / `cva()` calls, `classList` calls and `@apply` lines. In JS, TS, Vue, Svelte and Astro files it also converts class lists kept in plain strings (theme objects, variant maps). Variants chain (`dark:hover:bg-neutral-800` → `dark:on-hover:background-neutral-800`). `!important`, `/opacity`, `[arbitrary]` values and arbitrary variants (`[&>li]:`, `data-[state=open]:`) are kept. Tailwind v3 or v4 is read from your `package.json`, or set it with `--tw=3`.

On 1,604 files from eight public Tailwind projects (create-next-app, create-t3-app, Flowbite, Preline, Tremor, Material Tailwind and others), it rewrote 97.7% of Tailwind classes, and never a token that wasn't one. Classes it can't convert, such as plugin variants (`hs-open:`), are left as they were and listed for you. A string is converted only when it reads as a class list, so `display: 'inline-block'` and prose stay as they are. `--strict` limits it to class attributes and class helpers.

Converted classes that aren't in the CDN file are listed at the end. Build your CSS with `generate` or a plugin so they exist.

Differences to expect: SantyCSS uses Tailwind v3's colour values (v4's oklch palette is slightly more saturated), and `text-xs` to `text-lg` take the page's line height instead of Tailwind's per-size one.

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
| `santy.css` / `santy.min.css` | Everything, every name |
| `santy-variants.css` | Extra variants for the classic builds (`xl:`, `peer-*`, `group-*`, `print:`, RTL). The generator writes any of these on demand |
| `santy-ui.css` | Only the Persimmon theme and components |
| `santy-jit.js` | Arbitrary values in the browser, for CDN pages without a build step |

The classic bundles carry both old and new class names until v3. Set `"legacyNames": false` in `santy.config.json` to build them with new names only. `npx santycss purge` still trims any bundle without generating anything new.

### Sizes

| File | Raw | Gzipped |
|---|---|---|
| `santy-next.css` (the starting file) | 587KB | 72KB |
| `santy-ui.css` (theme + components only) | 45KB | 9KB |
| `santy-core.css` | 538KB | 62KB |
| `santy-start.css` | 898KB | 121KB |
| `santy.min.css` (everything) | 1.7MB | 200KB |
| `santy-icons.css` | 1.3MB | 246KB |
| `santy.js` | 71KB | 18KB |
| Purged, real page ([portfolio template](https://santycss.santy.in/template-portfolio.html)) | 83KB | **11KB** |


---

## Naming rules

Every class reads `property-[modifier]-value`. The full rationale and the scoring of the alternatives are in [NAMING.md](NAMING.md).

1. **Property first, then modifier, then value. No verbs.** `padding-top-24`, `border-left-2`, `md:display-flex`.
2. **Properties are whole words**, either the CSS name or one short word (`text`, `radius`, `shadow`, `background`): `radius-12`, `z-index-10`.
3. **Numbers are literal and whole.** Lengths are px, and unitless ratios are %. `gap-16`, `opacity-50`, `line-height-150`, `margin-top-minus-8`, `width-1-of-3`, `aspect-16-by-9`.
4. **A word means one thing.** There is one size scale (`xs sm md lg xl 2xl`). `text-bold` is fine, but numbers keep their modifier: `text-size-18`, `text-weight-600`.
5. **Components are nouns, and their options are suffixes:** `button button-primary button-lg`.

**Class count.** There are 5,100+ base classes, about 22,700 with every responsive, state and dark variant. That count leaves out the deprecated aliases. The [classmap](https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-classmap.json) lists every name and maps each old one to its replacement under `deprecated`.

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

## AI integration

- **[`santycss.context.md`](https://cdn.jsdelivr.net/npm/santycss@2/santycss.context.md)** is a ready-made system prompt. Paste it into your AI tool and it writes SantyCSS with the current class names.
- **[`santy-classmap.json`](https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-classmap.json)** lists every class name. It's also importable as `santycss/classmap`, for linters, autocomplete and validating AI output.

---

## Links

- 📖 [Website](https://santycss.santy.in) · [docs](https://santycss.santy.in/docs.html) · [classes](https://santycss.santy.in/classes.html) · [components](https://santycss.santy.in/components.html) · [icons](https://santycss.santy.in/icons.html) · [browser support](https://santycss.santy.in/docs.html#browser-support)
- 🎮 [Playground](https://santycss.santy.in/playground.html) · [templates](https://santycss.santy.in/templates.html) · [Webflow guide](https://santycss.santy.in/webflow.html)
- 📝 [Changelog](CHANGELOG.md) · 🤝 [Contributing](CONTRIBUTING.md) · 🐛 [Issues](https://github.com/Santy-Labs/santyCSS/issues) · 💬 [Discussions](https://github.com/Santy-Labs/santyCSS/discussions)

---

## License and credits

MIT © [Santy](https://github.com/ChintuSanty). Made in India 🇮🇳.

Icons are adapted from [Bootstrap Icons](https://icons.getbootstrap.com/) (MIT, © The Bootstrap Authors) and [Font Awesome Free](https://fontawesome.com/) (CC BY 4.0, © Fonticons, Inc.). See [LICENSE](LICENSE) for the third-party notices. Brand icons are trademarks of their owners and are included only to identify those brands. Their inclusion does not imply endorsement.
