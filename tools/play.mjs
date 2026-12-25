// node tools/play.mjs name "t1,t2,..." [w h dpr]  : screenshots at wall times (s) + stats
import { launch } from './chrome.mjs';
const [name = 'play', times = '2,5,7,8,9,10,11,13,16,19', w = 1440, h = 810, dpr = 1] = process.argv.slice(2);
const { browser, page } = await launch(+w, +h, { dpr: +dpr }); await page.goto(process.env.URL ?? 'http://localhost:5199/'); const t0 = Date.now();
let i = 0; for (const t of times.split(',').map(Number)) { await new Promise(r => setTimeout(r, Math.max(0, t * 1000 - (Date.now() - t0)))); await page.screenshot({ path: `shots/tmp/${name}${String(i++).padStart(2, '0')}.png` }); const s = await page.evaluate(() => piece.stats); console.log(((Date.now() - t0) / 1000).toFixed(1), s.phase, 'fps', s.fps.toFixed(0), 'think', s.think | 0, 'scale', s.scale.toFixed(2), s.w + 'x' + s.h, 'err', s.err.toFixed(3), 'left', (s.T - s.s).toFixed(3)); }
await browser.close();
