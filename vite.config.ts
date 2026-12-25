import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works from any folder, e.g. GitHub Pages' /toi-simulator/
  build: { target: 'es2023' },
});
