import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import santycss from 'santycss/vite';

export default defineConfig({
  plugins: [react(), santycss({ content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'] })],
});
