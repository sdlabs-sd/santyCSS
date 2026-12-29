---
title: SantyCSS with SvelteKit
short: SvelteKit
description: Set up SantyCSS in SvelteKit with the Vite plugin.
group: Frameworks
order: 14
---
## Start from the starter

```bash
npx degit sdlabs-sd/santyCSS/examples/starters/sveltekit my-app
cd my-app
npm install
npm run dev
```

## Or add it to an app you have

```bash
npm install santycss
```

`vite.config.js`, in the SvelteKit 3 form where the adapter goes here too:

{{file:examples/starters/sveltekit/vite.config.js}}

On SvelteKit 2, keep `svelte.config.js` as it is and add only the `santycss(…)` line.

`src/routes/+layout.svelte`:

{{file:examples/starters/sveltekit/src/routes/+layout.svelte}}

## Use the classes

`src/routes/+page.svelte`:

{{file:examples/starters/sveltekit/src/routes/+page.svelte}}

This starter is built from the packed npm package and opened in a browser by CI on every change, so the code on this page is the code that was tested.
