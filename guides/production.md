---
title: Build only the CSS you use
short: Production build
description: Turn the full file into a few KB with one command, the Vite plugin or the PostCSS plugin.
group: Start
order: 2
---
The full file is {{stat:gz:santy-next.min.css}} gzipped. Each of these reads your files and writes only the classes in them, and also generates values the full file doesn't have, such as `margin-top-37` or `grid-columns-[200px_1fr]`.

## Any project: the command

```bash
npm install --save-dev santycss
npx santycss generate src --out=public/santy.css
```

Add `--watch` while you work. If no files match, the command stops with an error and writes nothing.

## Vite, Nuxt, SvelteKit and Astro: the plugin

{{file:examples/starters/react-vite/vite.config.js}}

Then import the framework once:

```js
import 'santycss/css/next';
```

In development you get every class. The production build keeps only the ones in `content`.

## Next.js and other PostCSS setups

{{file:examples/starters/nextjs/postcss.config.js}}

Put `@santycss;` in your main stylesheet, where the framework should go:

{{file:examples/starters/nextjs/app/globals.css}}

## Class names made at runtime

The build finds class names by reading your files as text, so write them out in full:

```js
// Found: both names are in the file.
const tone = failed ? 'badge-danger' : 'badge-success';

// Not found: the name never appears.
const broken = `badge-${status}`;
```

If the names come from a database or a CMS, list them:

```js
santycss({ content: ['./src/**/*.jsx'], safelist: ['badge-danger', 'badge-success'] })
```

## Before you deploy

1. Run the production build and open it. Development has every class, so a missing one only shows up here.
2. Check the pages at phone width.
3. From the release after 2.13.1, `npx santycss validate src` lists class names that don't exist, and exits with an error in CI.
