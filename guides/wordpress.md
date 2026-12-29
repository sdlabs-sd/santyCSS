---
title: SantyCSS in a WordPress theme
short: WordPress
description: Load SantyCSS in a classic theme, and build a small file from your PHP templates.
group: Frameworks
order: 16
---
## Start from the starter theme

```bash
cd wp-content/themes
npx degit sdlabs-sd/santyCSS/examples/starters/wordpress santycss-starter
```

Activate it under Appearance, Themes. It works straight away from the CDN.

## Or add it to your theme

In `functions.php`:

{{file:examples/starters/wordpress/functions.php}}

This loads your own `santycss.css` once you have built one, and the CDN file until then.

## Use the classes in templates

`index.php`:

{{file:examples/starters/wordpress/index.php}}

## Build a small file

```bash
npm install
npm run build
```

It reads the theme's PHP files and writes `santycss.css`. Run it again after you change a template.

## Classes typed in the editor

The build can't see classes added in a block's "Additional CSS class" box, because those are in the database. Stay on the CDN file, or list them:

```bash
npx santycss generate "./**/*.php" --out=santycss.css --safelist=radius-12,shadow-lg
```

The starter's PHP syntax and generated CSS are tested on every change. It hasn't been tested inside a running WordPress site, so try it on a staging copy first.
