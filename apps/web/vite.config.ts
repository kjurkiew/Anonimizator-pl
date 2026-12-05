import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { sitePages } from './site/site.ts';

export default defineConfig({
  plugins: [svelte(), sitePages()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    sourcemap: false,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
        przywroc: resolve(import.meta.dirname, 'przywroc/index.html'),
        pobierz: resolve(import.meta.dirname, 'pobierz/index.html'),
        jak: resolve(import.meta.dirname, 'jak-to-dziala/index.html'),
        prywatnosc: resolve(import.meta.dirname, 'prywatnosc/index.html'),
        notfound: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
  worker: { format: 'es' },
  server: { port: 5173 },
  preview: { port: 4173 },
});
