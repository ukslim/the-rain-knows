import { launch } from './chrome.mjs';
const { browser, page } = await launch(1000, 900);
await page.goto('http://localhost:5199/lab.html'); await page.waitForFunction('window.ready', { timeout: 90000 }).catch(e => console.log(String(e)));
const T = 5.9; const c = await page.$('#c'); let i = 0;
for (const s of [3, T - .3, T - .04, T, T + .04, T]) { await page.evaluate((s, n) => goto(s, n), s, i < 4 ? 40 : 3); await c.screenshot({ path: `shots/tmp/lab${i++}.png` }); }
await browser.close();
