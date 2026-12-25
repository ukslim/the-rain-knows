// Renders the piece deterministically, frame by frame. node tools/film.mjs out.mp4 secs [w h fps act skip]   act: horse|head, skip: seconds not filmed
import { launch } from './chrome.mjs'; import { spawn } from 'child_process';
const [out, secs = 24, w = 1280, h = 720, fps = 30, act = '', skip = 0] = process.argv.slice(2);
const { browser, page } = await launch(+w, +h); await page.goto(process.env.URL ?? 'http://localhost:5199/'); await page.waitForFunction(() => window.piece); await page.evaluate(() => { piece.paused = true; for (const q of ['#snd','#bar','#how','#made','#sure','#time','#again']) document.querySelector(q).style.display = 'none'; piece.tune = () => {}; const say = piece.ui.say.bind(piece.ui); piece.ui.say = (t, ...r) => /^(Touch|Drag)|Drag time/.test(t) ? undefined : say(t, ...r); /* nobody can touch a recording */ });
if (act) await page.evaluate(async a => { piece.prog = 9; piece.count = 1; piece.request([a === 'horse' ? acts.FILM : await acts.statuePicture()]); }, act);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
for (let i = -Math.round(skip * fps); i < secs * fps; i++) { await page.evaluate(async d => { piece.frame(d); await piece.dev.queue.onSubmittedWorkDone(); }, 1 / fps); if (i >= 0) ff.stdin.write(await page.screenshot({ type: 'jpeg', quality: 93 })); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await browser.close();
