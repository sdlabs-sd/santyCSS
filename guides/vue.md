---
title: SantyCSS with Vue
short: Vue
description: Set up SantyCSS in a Vue app with the Vite plugin.
group: Frameworks
order: 12
---
## Start from the starter

```bash
npx degit sdlabs-sd/santyCSS/examples/starters/vue-vite my-app
cd my-app
npm install
npm run dev
```

## Or add it to an app you have

```bash
npm install santycss
```

`vite.config.js`:

{{file:examples/starters/vue-vite/vite.config.js}}

`src/main.js`:

{{file:examples/starters/vue-vite/src/main.js}}

## Use the classes

`src/App.vue`:

{{file:examples/starters/vue-vite/src/App.vue}}

In `:class`, write full names, such as `:class="open ? 'display-block' : 'display-none'"`, so the build finds them.

Using Nuxt? See [SantyCSS with Nuxt](nuxt.html).

This starter is built from the packed npm package and opened in a browser by CI on every change, so the code on this page is the code that was tested.
