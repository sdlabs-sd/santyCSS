---
title: Use SantyCSS without a build step
short: No build step
description: One link tag gives you every class, the theme and the components. Add a build later if you want a smaller file.
group: Start
order: 1
---
## Add one line

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@{{version}}/dist/santy-next.min.css">
```

The version is fixed, so the page looks the same tomorrow. To receive fixes on their own, write `santycss@2` in place of the full version. Class names stay the same for all of version 2.

## A complete page

Save this as `index.html` and open it. There's nothing to install.

{{file:examples/starters/html/index.html}}

## How a class is read

- `padding-24` is 24px of padding. The number is always the pixel value.
- `md:grid-columns-3` is three columns from 768px up.
- `on-hover:shadow-lg` adds a shadow on hover.
- `button button-primary` is a component and its option.

[Search every class](../classes.html), or type part of the CSS, such as `font-size: 18px`.

## What you give up without a build

- **Size.** The file is {{stat:gz:santy-next.min.css}} gzipped because it holds every class. A built page needs only a few KB.
- **Values the file doesn't hold.** `margin-top-37` isn't in it. A build step generates it, and so does [`santy-jit.js`](../jit-demo.html) in the browser.

When either matters, [build only what you use](production.html).
