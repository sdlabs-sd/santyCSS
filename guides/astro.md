---
title: SantyCSS with Astro
short: Astro
description: Set up SantyCSS in Astro with the Vite plugin.
group: Frameworks
order: 15
---
## Start from the starter

```bash
npx degit sdlabs-sd/santyCSS/examples/starters/astro my-app
cd my-app
npm install
npm run dev
```

## Or add it to a site you have

```bash
npm install santycss
```

`astro.config.mjs`:

{{file:examples/starters/astro/astro.config.mjs}}

## Use the classes

`src/pages/index.astro`:

{{file:examples/starters/astro/src/pages/index.astro}}

With several pages, put the import in a shared layout.

This starter is built from the packed npm package and opened in a browser by CI on every change, so the code on this page is the code that was tested.
