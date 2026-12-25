import { launch } from './chrome.mjs'; import fs from 'fs';
const { browser, page } = await launch(1000, 1000);
await page.goto('http://localhost:5199/look.html'); await page.waitForFunction('window.ready', { timeout: 90000 });
const out = await page.evaluate(async () => {
  const { solveTarget, TARGET_N: N } = await import('/src/target.ts'); const M = 96, L = 2.4, c = .3;
  const img = await createImageBitmap(await (await fetch('/img/pearl.jpg')).blob()); const oc = new OffscreenCanvas(N, N).getContext('2d'); oc.drawImage(img, 0, 0, N, N); const d = oc.getImageData(0, 0, N, N).data; const lum = new Float32Array(N * N).map((_, i) => d[i * 4] / 255);
  const res = [];
  for (const o of [{ seen: 1, its: 48 }, { seen: .5, its: 48 }, { seen: 0, its: 48 }, { seen: 0, its: 120, gain: 1.6, floor: .35 }]) {
    const r = solveTarget(lum.slice(), o); const F = r.F; const im = [...r.T];
    const seen = new Array(N * N).fill(0); const cs = (m, x) => Math.cos(Math.PI * m * (x + .5) / N), sn = (m, x) => Math.sin(Math.PI * m * (x + .5) / N);
    const syn = (A, B, w) => { const t = new Float64Array(M * N), o = new Float64Array(N * N); for (let n = 0; n < M; n++) for (let m = 0; m < M; m++) { const f = F[n * M + m] * w(m, n); if (f) for (let x = 0; x < N; x++) t[n * N + x] += f * A(m, x); } for (let y = 0; y < N; y++) for (let n = 0; n < M; n++) { const b = B(n, y); for (let x = 0; x < N; x++) o[y * N + x] += b * t[n * N + x]; } return o; };
    const a = Math.PI / L, xx = syn(cs, cs, (m) => -a * a * m * m), yy = syn(cs, cs, (m, n) => -a * a * n * n), xy = syn(sn, sn, (m, n) => a * a * m * n);
    let neg = 0; for (let i = 0; i < N * N; i++) { const det = (1 - c * xx[i]) * (1 - c * yy[i]) - c * c * xy[i] ** 2; if (det < 0) neg++; seen[i] = 1 / Math.max(.05, Math.abs(det)); }
    res.push({ o, err: r.err, neg: neg / N / N, max: Math.max(...F.map(Math.abs)), im, seen });
  } return { res, N };
});
for (const r of out.res) console.log(JSON.stringify(r.o), r.err.toFixed(3), 'folded', r.neg.toFixed(4), r.max.toFixed(4));
const N = out.N, W = N * 4, buf = Buffer.alloc(W * N * 2); out.res.forEach((r, k) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { buf[y * W + k * N + x] = Math.min(255, 255 * Math.pow(r.im[y * N + x] / 3, .45)); buf[(y + N) * W + k * N + x] = Math.min(255, 255 * Math.pow(r.seen[y * N + x] / 3, .45)); } });
fs.writeFileSync('shots/tmp/tgt.pgm', Buffer.concat([Buffer.from(`P5 ${W} ${2 * N} 255\n`), buf])); await browser.close();
