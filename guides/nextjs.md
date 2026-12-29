---
title: SantyCSS with Next.js
short: Next.js
description: Set up SantyCSS in the Next.js App Router with the PostCSS plugin.
group: Frameworks
order: 11
---
## Start from the starter

```bash
npx degit sdlabs-sd/santyCSS/examples/starters/nextjs my-app
cd my-app
npm install
npm run dev
```

## Or add it to an app you have

```bash
npm install santycss
```

`postcss.config.js`:

{{file:examples/starters/nextjs/postcss.config.js}}

`app/globals.css`:

{{file:examples/starters/nextjs/app/globals.css}}

`app/layout.jsx`:

{{file:examples/starters/nextjs/app/layout.jsx}}

If your pages are in `src/` or you have a `components` folder, add those to `content`. A class in a folder that isn't listed is left out of the build.

## Use the classes

`app/page.jsx`:

{{file:examples/starters/nextjs/app/page.jsx}}

SantyCSS is only CSS, so it works in server and client components alike.

This starter is built from the packed npm package and opened in a browser by CI on every change, so the code on this page is the code that was tested. The starter exports static files; remove `next.config.js` to run a server.
