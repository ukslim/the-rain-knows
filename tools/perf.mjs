import { launch } from './chrome.mjs';
const { browser, page } = await launch(1000, 900);
await page.goto('http://localhost:5199/lab.html'); await page.waitForFunction('window.ready', { timeout: 90000 });
console.log(await page.evaluate(async () => { const o = {}; const P = pool.pipes, n = 4500, K = Math.ceil((pool.modes.count - pool.modes.pairs) / 64); const off = pool.u(pool.s, pool.s, 0, 0);
  for (const [k, d] of [['tables', Math.ceil(n / 64)], ['predict', K], ['measure', 1], ['descend', n]]) { const t = performance.now(); const e = dev.createCommandEncoder(); const p = e.beginComputePass(); p.setBindGroup(0, pool.poolBG, off); p.setPipeline(P[k]); for (let i = 0; i < 60; i++) p.dispatchWorkgroups(d); p.end(); dev.queue.submit([e.finish()]); await dev.queue.onSubmittedWorkDone(); o[k] = (performance.now() - t) / 60; } return o; }));
await browser.close();
