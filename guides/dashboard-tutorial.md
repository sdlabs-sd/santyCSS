---
title: Tutorial: build a dashboard
short: Dashboard tutorial
description: Build a responsive dashboard with a navbar, figures, bars and a table, one step at a time.
group: Build
order: 20
---
You need a text editor and a browser. [Open the finished page](../examples/tutorial-dashboard.html) to see where this goes.

## 1. Start the page

```html
<!doctype html>
<html lang="en" data-theme="auto">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Orders</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@{{version}}/dist/santy-next.min.css">
  <script src="https://cdn.jsdelivr.net/npm/santycss@{{version}}/santy-jit.js" defer></script>
</head>
<body class="background-surface-alt color-text">
</body>
</html>
```

`data-theme="auto"` follows the visitor's light or dark setting. Colours such as `background-surface-alt` and `color-text` change with it. The script is for one class in step 4 that the CDN file doesn't have; with a [build step](production.html) you don't need it.

## 2. Add the header

Inside `body`:

{{file:site/examples/tutorial-dashboard.html#header}}

`navbar-sticky` keeps it at the top while the page scrolls.

## 3. Add the key figures

Below the header, open the main area:

```html
<main class="shell padding-y-32 display-grid gap-24">
  <h1 class="text-size-28 text-bold margin-0">This week</h1>
</main>
```

`shell` centres the content and keeps space at the sides. After the heading:

{{file:site/examples/tutorial-dashboard.html#tiles}}

`grid-columns-1 md:grid-columns-3` is one column on a phone and three from 768px. Resize the window to see it.

## 4. Add the bars

{{file:site/examples/tutorial-dashboard.html#bars}}

Each row is a grid of 48px, the remaining space, and 48px. The square brackets hold plain CSS, with `_` for a space. The bar is a coloured box with a width as a fraction: `width-3-of-4` is 75%.

## 5. Add the table

{{file:site/examples/tutorial-dashboard.html#table}}

The box around the table scrolls sideways on a phone, so the page itself doesn't. `tabindex="0"` lets keyboard users scroll it too.

## Next steps

- [Build only the CSS you use](production.html) before you publish.
- [Make it accessible](accessibility.html): what the components do for you, and what is left to you.
- Compare it with the [larger dashboard example](../examples/dashboard.html).
