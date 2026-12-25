import { launch } from './chrome.mjs';
const { browser, page } = await launch(1440, 810);
await page.goto('http://localhost:5199/look.html'); await page.waitForFunction('window.ready', { timeout: 90000 });
const S = [['low', 'T-1.2', { eye: [0.4, 0.62, 3.6], at: [0, 0.45, 0], fov: 0.75 }, { focus: 3.4 }], ['mid', 'T-0.2', { eye: [1.6, 1.9, 3.0], at: [0, 0, 0], fov: 0.75 }, { focus: 3.6, rate: .4 }],
  ['top', 'T', { eye: [0, 3.5, 1.1], at: [0, -0.62, -0.02], fov: 0.7 }, { rate: 0.0, focus: 4.6 }], ['close', 'T', { eye: [0.7, 0.75, 1.7], at: [0, 0.05, 0.1], fov: 0.7 }, { rate: 0, focus: 1.1 }]];
S.push(['ortho', 'T', { eye: [0, 40, 0.01], at: [0, 0, 0], fov: 0.075 }, { rate: 0, focus: 40 }]);
const only = process.argv[2]?.split(',');
for (const [n, t, sh, k] of S) { if (only && !only.includes(n)) continue; await page.evaluate((t, sh, k) => shot(eval(t), sh, k), t, sh, k); await page.screenshot({ path: `shots/tmp/look-${n}.png` }); }
await browser.close();
