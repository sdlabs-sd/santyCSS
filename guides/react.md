---
title: SantyCSS with React and Vite
short: React
description: Set up SantyCSS in a React app with the Vite plugin, and ship only the classes you use.
group: Frameworks
order: 10
---
## Start from the starter

```bash
npx degit sdlabs-sd/santyCSS/examples/starters/react-vite my-app
cd my-app
npm install
npm run dev
```

## Or add it to an app you have

```bash
npm install santycss
```

`vite.config.js`:

{{file:examples/starters/react-vite/vite.config.js}}

`src/main.jsx`:

{{file:examples/starters/react-vite/src/main.jsx}}

## Use the classes

`src/App.jsx`:

{{file:examples/starters/react-vite/src/App.jsx}}

## Classes that depend on state

Write each full class name, so the build can see it:

```jsx
<button className={busy ? 'button button-secondary' : 'button button-primary'}>Save</button>
```

To let a caller's classes override a component's own, use the merge helper:

```jsx
import santyMerge from 'santycss/merge';

const Card = ({ className, ...rest }) => <div className={santyMerge('card padding-24', className)} {...rest} />;
```

This starter is built from the packed npm package and opened in a browser by CI on every change, so the code on this page is the code that was tested.
