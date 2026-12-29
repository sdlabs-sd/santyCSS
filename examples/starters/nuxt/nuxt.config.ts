import santycss from 'santycss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  css: ['santycss/css/next'],
  vite: {
    plugins: [santycss({ content: ['./app/**/*.{vue,js,ts}'] })],
  },
});
