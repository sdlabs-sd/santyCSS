import { defineConfig } from 'astro/config';
import santycss from 'santycss/vite';

export default defineConfig({
  vite: { plugins: [santycss({ content: ['./src/**/*.{astro,html,js,jsx,ts,tsx,md,mdx}'] })] },
});
