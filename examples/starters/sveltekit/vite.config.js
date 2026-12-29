import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import santycss from 'santycss/vite';

export default defineConfig({
  plugins: [
    sveltekit({ adapter: adapter() }),
    santycss({ content: ['./src/**/*.{html,svelte,js,ts}'] }),
  ],
});
