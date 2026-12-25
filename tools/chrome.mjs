import puppeteer from 'puppeteer-core';
/** Project-only Chrome profile, fake camera/mic. Never touches the real devices. */
export async function launch(w = 1440, h = 900, o = {}) {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: o.headless ?? 'new', userDataDir: o.profile ?? process.env.PROFILE ?? new URL('../.chrome-profile', import.meta.url).pathname,
    args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--no-first-run', `--window-size=${w},${h}`, ...(o.args ?? [])], defaultViewport: { width: w, height: h, deviceScaleFactor: o.dpr ?? 1 } });
  const page = (await browser.pages())[0] ?? await browser.newPage();
  let n = 0; page.on('console', m => { if (n++ < 40) console.log('[page]', m.text().slice(0, 300)); }); page.on('pageerror', e => console.log('[error]', e.message));
  return { browser, page };
}
