---
title: Accessible pages with SantyCSS
short: Accessibility
description: What the framework does for keyboard and screen reader users, and what you still need to do.
group: Build
order: 21
---
CSS can't make a page accessible on its own. It can avoid getting in the way, and it can make the right thing easy.

## What you get

- **Contrast.** The Persimmon theme's text colours are chosen for a contrast of at least 4.5:1. If you change `--santy-primary`, set `--santy-primary-text` too, since that is the colour used for text.
- **Real elements.** Tabs are radio inputs and the modal uses the browser's `popover`, so arrow keys and Escape work without JavaScript.
- **Reduced motion.** `motion-reduce:` applies a class only for visitors who ask for less motion.

## Skip link

The first thing a keyboard user reaches should let them jump past the menu:

```html
<body>
  <a class="skip-to-content" href="#main">Skip to content</a>
  <nav class="navbar">…</nav>
  <main id="main">…</main>
</body>
```

## Labels

Give every field a visible label. If the design has no room for one, hide it from sight but keep it for screen readers:

```html
<label class="input-label" for="email">Email</label>
<input class="input" id="email" type="email">

<label class="sr-only" for="q">Search</label>
<input class="input" id="q" type="search" placeholder="Search">
```

A button with only an icon needs a name:

```html
<button class="button button-icon" type="button" aria-label="Close">✕</button>
```

## Visible focus

Don't remove the focus outline without adding another. `on-focus-visible:` shows it for keyboard use only:

```html
<a class="on-focus-visible:outline-2 radius-4" href="/pricing">Pricing</a>
```

## Motion

```html
<div class="animation-fade-in motion-reduce:animation-none">Saved</div>
```

## Classic overlays

The modals, drawers and dropdowns of the classic files need `santy.js` for keyboard use. It keeps focus inside, closes on Escape and returns focus to the button that opened them.

## What is left to you

- The order of headings, and landmarks such as `main` and `nav`.
- Useful link text, alt text and error messages.
- Contrast of any colours you choose yourself. Some buttons and badges in the classic files are below 4.5:1, and their look is frozen until version 3. For a new project, use `santy-next.css`.
- Trying the page with a keyboard, and with a screen reader. Tools such as axe find only part of the problems.
