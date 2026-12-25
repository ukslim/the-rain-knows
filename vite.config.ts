import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'esnext', assetsInlineLimit: 0, rollupOptions: { input: ['index.html', 'making.html'] } }, worker: { format: 'es' } });
