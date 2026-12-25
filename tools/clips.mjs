// Film the piece for the making-of, frame by frame, and write down what it told its sound engine and when. usage: URL=… node tools/clips.mjs <out dir> [name…]
// Everything runs on film time, so picture and sound match exactly however slowly this renders.
import { launch } from './chrome.mjs'; import { spawn } from 'child_process'; import { writeFileSync, mkdirSync } from 'fs';
const FPS = 30, [dir, ...only] = process.argv.slice(2), base = process.env.URL ?? 'http://localhost:5210/'; mkdirSync(dir, { recursive: true });
/** secs filmed; setup runs in the page first; each(p, t, S) runs before every frame (S is a scratch object); skip(p) true = run but don't film yet. */
const CLIPS = {
  pearl: { secs: 24 },
  touch: { secs: 21, setup: () => { piece.prog = 4; piece.count = 1; }, skip: () => !(piece.phase === 'storm' && piece.since > .3), each: (t, S) => {
    const strokes = [[1.6, 2.5, -.32, -.30, .30, -.38], [3.0, 3.8, .28, -.22, -.10, -.42]]; for (const [a, b, x0, y0, x1, y1] of strokes) if (t >= a && t <= b) { const u = (t - a) / (b - a); piece.touch(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, S.on !== a); S.on = a; } } },
  nudge: { secs: 34, setup: () => { piece.count = 1; }, skip: () => !(piece.phase === 'hold' && piece.since > .2), each: (t, S) => { if (t > 2 && !S.a) { S.a = 1; piece.nudge(); } if (S.a && !S.b && piece.phase === 'hold' && piece.nudged && piece.since > 4.6) { S.b = 1; piece.nudge(); } } },
  horse: { secs: 25, setup: () => { piece.prog = 9; piece.count = 1; piece.request([acts.FILM]); }, skip: () => !(piece.phase === 'film' && piece.beat >= 0) },
  head: { secs: 32, setup: async () => { piece.prog = 9; piece.count = 2; piece.request([await acts.statuePicture()]); }, skip: () => !(piece.phase === 'storm' && piece.since > .5) },
  turn: { secs: 20, hash: '#YOUR%20TURN' },
};
for (const name of only.length ? only : Object.keys(CLIPS)) {
  const c = CLIPS[name], { browser, page } = await launch(1920, 1080); await page.goto('about:blank'); await page.goto(base + (c.hash ?? '')); await page.waitForFunction(() => window.piece);
  await page.evaluate(() => { piece.paused = true; for (const q of ['#snd', '#bar', '#how', '#made', '#sure', '#time', '#again', '#say', '#ink']) document.querySelector(q).style.display = 'none'; piece.tune = () => {}; piece.ui.say = async () => {}; window.T = 0; window.LOG = []; window.PH = []; let ph = '';
    for (const k of ['set', 'frame', 'splash']) piece.rain[k] = (...a) => LOG.push([+T.toFixed(4), k, ...a.map(x => typeof x === 'object' ? { ...x, rate: +x.rate.toFixed(5), eta: +x.eta.toFixed(4) } : x)]);
    window.mark = () => { const p = piece.phase + (piece.phase === 'replay' ? (piece.replayDir < 0 ? '<' : '>') : '') + (piece.nudged ? '*' : ''); if (p !== ph) PH.push([+T.toFixed(2), ph = p]); }; });
  if (c.setup) await page.evaluate(`(${c.setup})()`); await page.evaluate(`window.SKIP = ${c.skip ?? (() => false)}; window.EACH = ${c.each ?? (() => {})}; window.SS = {}`);
  const step = () => page.evaluate(async d => { mark(); piece.frame(d); await piece.dev.queue.onSubmittedWorkDone(); T += d; await new Promise(r => setTimeout(r)); }, 1 / FPS);
  let pre = 0; while (await page.evaluate(() => SKIP())) { await step(); if (++pre > 1500) throw new Error(name + ' never began'); }
  const t0 = await page.evaluate(() => { const z = T; T = 0; const last = LOG.filter(e => e[1] === 'set').at(-1); LOG.length = 0; PH.length = 0; if (last) LOG.push([0, ...last.slice(1)]); return z; });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', '-pix_fmt', 'yuv420p', `${dir}/${name}.mp4`]);
  for (let i = 0; i < c.secs * FPS; i++) { await page.evaluate(() => EACH(T, SS)); await step(); if (!ff.stdin.write(await page.screenshot({ type: 'jpeg', quality: 95 }))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); const [L, P] = await page.evaluate(() => [LOG, PH]); writeFileSync(`${dir}/${name}.json`, JSON.stringify(L)); writeFileSync(`${dir}/${name}.phases.json`, JSON.stringify(P)); console.log(name, 'began after', t0.toFixed(1), 's;', JSON.stringify(P)); await browser.close();
}
process.exit(0);
