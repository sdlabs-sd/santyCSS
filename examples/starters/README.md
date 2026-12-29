# SantyCSS starters

Small projects to copy. Each one shows the same page and writes only the CSS it
uses. `node test/starters.js` installs the packed npm package into every one,
builds it, and checks the result in a browser; CI runs it on each change.

| Folder | Setup |
|---|---|
| [`html`](html) | One HTML file and the CDN. `npm run build` writes a small `styles.css` |
| [`react-vite`](react-vite) | React with the Vite plugin |
| [`nextjs`](nextjs) | Next.js App Router with the PostCSS plugin |
| [`vue-vite`](vue-vite) | Vue with the Vite plugin |
| [`nuxt`](nuxt) | Nuxt with the Vite plugin |
| [`sveltekit`](sveltekit) | SvelteKit with the Vite plugin |
| [`astro`](astro) | Astro with the Vite plugin |
| [`wordpress`](wordpress) | A classic WordPress theme. Tested for PHP syntax and CSS, not inside WordPress |

Copy one without the rest of the repository:

```bash
npx degit sdlabs-sd/santyCSS/examples/starters/react-vite my-app
cd my-app
npm install
npm run dev
```

The html and wordpress folders have no dev server: open the file, or put the
folder in `wp-content/themes`. The others need Node 22.24 or newer.
