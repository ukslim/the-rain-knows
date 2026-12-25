import { defineConfig, type Plugin } from 'vite';

/** Counts visits to the published site. Left out of the dev server. Publishing a copy? Remove this, or your visitors are counted as ours. */
const goatcounter: Plugin = {
  name: 'goatcounter', apply: 'build',
  transformIndexHtml: () => [{ tag: 'script', attrs: { 'data-goatcounter': 'https://ukslim.goatcounter.com/count', async: true, src: 'https://gc.zgo.at/count.js' }, injectTo: 'head' }],
};

export default defineConfig({
  base: './', // works from any folder
  plugins: [goatcounter],
  build: { target: 'esnext', assetsInlineLimit: 0, rollupOptions: { input: ['index.html', 'making.html'] } }, worker: { format: 'es' },
});
