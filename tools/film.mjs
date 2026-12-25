// Renders the piece deterministically, frame by frame. node tools/film.mjs out.mp4 secs [w h fps]
import { launch } from './chrome.mjs'; import { spawn } from 'child_process';
const [out, secs = 24, w = 1280, h = 720, fps = 30] = process.argv.slice(2);
const { browser, page } = await launch(+w, +h); await page.goto(process.env.URL ?? 'http://localhost:5199/'); await page.waitForFunction(() => window.piece); await page.evaluate(() => { piece.paused = true; for (const q of ['#snd','#bar','#how','#sure']) document.querySelector(q).style.display = 'none'; piece.tune = () => {}; });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
for (let i = 0; i < secs * fps; i++) { await page.evaluate(async d => { piece.frame(d); await piece.dev.queue.onSubmittedWorkDone(); }, 1 / fps); ff.stdin.write(await page.screenshot({ type: 'jpeg', quality: 93 })); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await browser.close();
