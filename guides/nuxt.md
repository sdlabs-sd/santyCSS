---
title: SantyCSS with Nuxt
short: Nuxt
description: Set up SantyCSS in Nuxt with one entry in the config file.
group: Frameworks
order: 13
---
## Start from the starter

```bash
npx degit sdlabs-sd/santyCSS/examples/starters/nuxt my-app
cd my-app
npm install
npm run dev
```

## Or add it to an app you have

```bash
npm install santycss
```

`nuxt.config.ts`:

{{file:examples/starters/nuxt/nuxt.config.ts}}

The `content` path matches the `app/` folder of Nuxt 4. If your pages and components are elsewhere, list those folders.

## Use the classes

`app/app.vue`:

{{file:examples/starters/nuxt/app/app.vue}}

This starter is built from the packed npm package and opened in a browser by CI on every change, so the code on this page is the code that was tested.
