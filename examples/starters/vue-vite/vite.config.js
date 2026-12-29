import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import santycss from 'santycss/vite';

export default defineConfig({
  plugins: [vue(), santycss({ content: ['./index.html', './src/**/*.{js,ts,vue}'] })],
});
