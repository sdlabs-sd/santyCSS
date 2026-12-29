---
title: SantyCSS and Tailwind CSS compared
short: Compared with Tailwind
description: Where each is the better choice, with numbers you can check, and including what Tailwind does better.
group: Project
order: 40
---
Both are utility frameworks: you style with small classes in your HTML. We make SantyCSS, so read this knowing that. The figures were checked in December 2026 with SantyCSS {{version}} and Tailwind CSS 4.3.

## The same card

```html
<!-- Tailwind -->
<article class="rounded-xl bg-white p-6 shadow-md hover:shadow-lg md:col-span-2">

<!-- SantyCSS -->
<article class="radius-12 background-white padding-24 shadow-md on-hover:shadow-lg md:grid-column-span-2">
```

In Tailwind, `p-6` is 1.5rem, which is 24px by default. In SantyCSS, `padding-24` is 24px.

## Side by side

| | SantyCSS | Tailwind CSS |
|---|---|---|
| Class names | Whole words, pixel values | Short, on a spacing scale |
| Without a build | One CSS file for production, {{stat:gz:santy-next.min.css}} gzipped | A browser script, meant for development only |
| With a build | Vite, PostCSS or a command | Vite, PostCSS, a command and more |
| CSS for our 60 benchmark answers | About 5.5 KB gzipped, components included | About 4.2 KB gzipped |
| Components | A themed set is included | None built in; many libraries |
| Sizing unit | Pixels | rem, so spacing follows the visitor's font size |
| AI tools | Need the reference file | Know it from memory |
| Community | Small | Very large |

## Choose Tailwind when

- You want the largest choice of components, plugins, tutorials and people who already know it.
- Your assistant should write it without any setup. In our [benchmark](ai-benchmark.html), models wrote only valid Tailwind classes from memory; SantyCSS needed its reference file.
- Spacing should grow with the visitor's font size setting.

## Choose SantyCSS when

- You want to read the HTML and know the size of things without learning a scale.
- You can't or don't want to run a build, and still want something you can ship.
- You want buttons, cards, tabs and a modal in the same file.

## Cost of the longer names

SantyCSS markup is wordier. Compression removes most of the difference, but the source is longer to type and to scan.

## Try it on your own project

```bash
npx santycss migrate --from=tailwind src/ --diff
```

This changes nothing. It shows what your files would look like. See [migration](migration.html).
