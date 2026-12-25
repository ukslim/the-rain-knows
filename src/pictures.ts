/** Everything the rain can be asked for becomes an N x N luminance map. */
import { TARGET_N as N, type TargetOpts } from './target';
export interface Picture { lum: Float32Array; opts?: TargetOpts; caption?: string; act?: 'film' | 'statue' }
const canvas = () => new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true })!;
function grab(c: OffscreenCanvasRenderingContext2D) { const d = c.getImageData(0, 0, N, N).data, l = new Float32Array(N * N); for (let i = 0; i < l.length; i++) l[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; return l; }
export async function imagePicture(src: string, caption?: string): Promise<Picture> { const b = await createImageBitmap(await (await fetch(src)).blob()), c = canvas(); c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, N, N); return { lum: grab(c), caption }; }
export function videoPicture(v: HTMLVideoElement): Picture {
  const c = canvas(), s = Math.min(v.videoWidth, v.videoHeight) * .74; c.imageSmoothingQuality = 'high'; c.translate(N, 0); c.scale(-1, 1); c.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, N, N);
  const l = grab(c); equalise(l);
  // let the room behind you fall away into plain light
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot((x - N / 2) / (N * .40), (y - N * .5) / (N * .5)), k = Math.min(1, Math.max(0, (r - .78) / .34)); l[y * N + x] += (.42 - l[y * N + x]) * k * k * (3 - 2 * k); }
  return { lum: l, opts: { hp: 6, gain: 1.9, floor: .36 } };
}
/** Contrast-limited local equalisation, so a face in a dim room still has a face's worth of light in it. */
function equalise(l: Float32Array, G = 6, clip = 2.1) {
  const B = 64, maps: Float32Array[] = [], cs = N / G, m = cs * .5;
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    const h = new Float32Array(B); let n = 0;
    for (let y = Math.max(0, Math.floor(gy * cs - m)); y < Math.min(N, (gy + 1) * cs + m); y++) for (let x = Math.max(0, Math.floor(gx * cs - m)); x < Math.min(N, (gx + 1) * cs + m); x++) { h[Math.min(B - 1, l[y * N + x] * B | 0)]++; n++; }
    let ex = 0, c = 0; const lim = clip * n / B; for (let i = 0; i < B; i++) if (h[i] > lim) { ex += h[i] - lim; h[i] = lim; } for (let i = 0; i < B; i++) { c += (h[i] + ex / B) / n; h[i] = c; } maps.push(h);
  }
  const src = l.slice();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = Math.min(G - 1, Math.max(0, x / cs - .5)), v = Math.min(G - 1, Math.max(0, y / cs - .5)), i = Math.min(G - 2, u | 0), j = Math.min(G - 2, v | 0), f = u - i, g = v - j, b = Math.min(B - 1, src[y * N + x] * B | 0);
    const e = (maps[j * G + i][b] * (1 - f) + maps[j * G + i + 1][b] * f) * (1 - g) + (maps[(j + 1) * G + i][b] * (1 - f) + maps[(j + 1) * G + i + 1][b] * f) * g; l[y * N + x] = src[y * N + x] * .42 + e * .58;
  }
}
/** Coarse water cannot draw the small gaps in heavy letters. Then: capitals, thinner, spaced out and as tall as will fit. */
export const lettering = { coarse: false };
const FACE = (px: number) => `${lettering.coarse ? 700 : 900} ${px}px "Avenir Next", Futura, "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
export function textPicture(text: string, caption?: string): Picture {
  const c = canvas(), tall = lettering.coarse, lines = (tall ? text.toLocaleUpperCase() : text).split('\n'); c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = FACE(100); if (tall) c.letterSpacing = '7px';
  const w = Math.max(...lines.map(l => c.measureText(l).width), 1), size = Math.min(N * .84 / w, N * .84 / (lines.length * 88), 1.05) * 100, lh = size * .92, up = tall ? Math.min(1.9, Math.max(1, N * .86 / (lines.length * lh))) : 1, y0 = N / 2 - (lines.length - 1) * lh / 2 + size * .355;
  c.font = FACE(size); if (tall) { c.letterSpacing = `${size * .07}px`; c.translate(0, N / 2 * (1 - up)); c.scale(1, up); } lines.forEach((l, i) => c.fillText(l, N / 2, y0 + i * lh)); return { lum: grab(c), caption, opts: { hp: 5, gain: 2.1, floor: .34 } };
}
export function clockPicture(): Picture { const t = new Date(Date.now() + 9000), z = (x: number) => String(x).padStart(2, '0'); return textPicture(`${z(t.getHours())}\n${z(t.getMinutes())}`, 'It can say anything. Just now, it told you the time.'); }
/** Break a sentence into a few pictures of at most three short lines each. */
export function compose(s: string): Picture[] {
  const words = s.trim().replace(/\s+/g, ' ').split(' ').flatMap(w => w.length > 10 ? w.match(/.{1,10}/gu)! : [w]), lines: string[] = [], longest = Math.max(...words.map(w => w.length), 6);
  for (const w of words) { const l = lines[lines.length - 1]; if (l !== undefined && (l + ' ' + w).length <= longest) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); }
  const out: Picture[] = [], per = lines.length === 4 ? 2 : 3; for (let i = 0; i < lines.length; i += per) out.push(textPicture(lines.slice(i, i + per).join('\n'))); return out.slice(0, 5);
}
export function strokesPicture(strokes: [number, number][][]): Picture {
  const c = canvas(); c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = N * .042; c.lineCap = c.lineJoin = 'round';
  for (const s of strokes) { c.beginPath(); if (s.length === 1) { c.arc(s[0][0] * N, s[0][1] * N, N * .02, 0, 7); c.fill(); } else { s.forEach(([x, y], i) => i ? c.lineTo(x * N, y * N) : c.moveTo(x * N, y * N)); c.stroke(); } }
  return { lum: grab(c), opts: { hp: 5, gain: 2.1, floor: .34 } };
}
