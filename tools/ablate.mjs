// Who paints the portrait? Take one solved storm, wind it back, silence either the head's drops or all the others, and let it fall again. usage: URL=… node tools/ablate.mjs <out dir>
import { launch } from './chrome.mjs'; const out = process.argv[2], { browser, page } = await launch(1200, 1000); await page.goto(process.env.URL ?? 'http://localhost:5210/'); await page.waitForFunction(() => window.piece);
await page.evaluate(async () => { piece.paused = true; for (const q of ['#snd', '#bar', '#how', '#sure', '#time', '#again', '#say', '#ink']) document.querySelector(q).style.display = 'none'; piece.tune = () => {}; piece.ui.say = async () => {}; piece.prog = 9; piece.count = 2; piece.request([await acts.statuePicture()]); });
let k = 0; while (!await page.evaluate(async () => { for (let i = 0; i < 5; i++) { piece.frame(1 / 30); await piece.dev.queue.onSubmittedWorkDone(); if (piece.phase === 'hold' && piece.statue && piece.since > 1.5) return true; } return false; })) if (++k > 500) throw new Error('never arrived');
for (const what of ['both', 'head', 'rain']) {
  const n = await page.evaluate(async w => { const P = piece.pool, T = piece.T, go = to => { const e = piece.dev.createCommandEncoder(), a = P.s, n = Math.ceil(Math.abs(to - a) / .1) || 1; for (let i = 1; i <= n; i++) P.advance(e, a + (to - a) * i / n); piece.dev.queue.submit([e.finish()]); };
    const step = async to => { const a = P.s, n = Math.ceil(Math.abs(to - a) / .5) || 1; for (let i = 1; i <= n; i++) { go(a + (to - a) * i / n); await piece.dev.queue.onSubmittedWorkDone(); } };
    window.ORIG ??= new Float32Array(await P.read('drops')); await step(T - 3.65); const d = ORIG.slice(); let kept = 0; for (let i = 0; i < d.length; i += 8) { const head = d[i + 7] > 1.05 && d[i + 7] < 1.6, planned = d[i + 7] > .5 && d[i + 7] < 1.6 && d[i + 2] > T - 3.65 && d[i + 2] <= T; if (!planned) continue; if (w === 'head' && !head || w === 'rain' && head) d[i + 3] = 0; else kept++; }
    piece.dev.queue.writeBuffer(P.drops, 0, d); await step(T); piece.s = T; piece.frame(1e-4); await piece.dev.queue.onSubmittedWorkDone(); await step(T - 3.65); piece.dev.queue.writeBuffer(P.drops, 0, ORIG); await step(T); return kept; }, what);
  await page.evaluate(async w => 0, what); await page.screenshot({ path: `${out}/ablate-${what}.png` }); console.log(what, n, 'drops');
}
await browser.close(); process.exit(0);
