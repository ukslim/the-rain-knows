/** The sums behind the diagrams. Nothing here is faked: the little pools obey the same dispersion, the same optics and the same solver idea as the big one. */
import { DEPTH, L, REFR } from '../phys'; import { RainSynth, type Mode } from '../rainsynth';
export const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wave = (k: number) => { const w = Math.sqrt((9.81 * k + 7.3e-5 * k ** 3) * Math.tanh(k * DEPTH)); return { w, gam: .25 + 6e-5 * k * k, g: k * Math.tanh(k * DEPTH) / w }; };

/** A slice of pool: `n` heights in metres across 2.4 m. */
export type Slice = Float32Array;
export const NX = 400;
const slope = (h: Slice, i: number) => (h[Math.min(NX - 1, i + 1)] - h[Math.max(0, i - 1)]) / ((Math.min(NX - 1, i + 1) - Math.max(0, i - 1)) * L / NX);
/** Where on the floor (0..1) the sunbeam entering at i lands. A crest gathers light, a trough spreads it. */
export const lands = (h: Slice, i: number) => (i + .5) / NX + REFR * slope(h, i) / L;
/** Brightness along the floor, 1 = undisturbed. */
export function floorLight(h: Slice, bins = 200, soft = 1.2): Float32Array {
  const b = new Float32Array(bins), R = 4; for (let i = 0; i < NX - 1; i++) { const a = lands(h, i), c = lands(h, i + 1); for (let q = 0; q < R; q++) { let x = a + (c - a) * q / R; x = x < 0 ? -x : x > 1 ? 2 - x : x; const f = x * bins - .5, j = Math.floor(f), u = f - j; if (j >= 0 && j < bins) b[j] += 1 - u; if (j + 1 >= 0 && j + 1 < bins) b[j + 1] += u; } }
  const o = new Float32Array(bins), w = Math.ceil(soft * 2); for (let i = 0; i < bins; i++) { let s = 0, n = 0; for (let j = -w; j <= w; j++) { const k = i + j; if (k < 0 || k >= bins) continue; const e = Math.exp(-j * j / (2 * soft * soft)); s += b[k] * e; n += e; } o[i] = s / n * bins / (NX * R); } return o;
}
/** Broad light and shade costs deep water; keep the lines and let the slow changes go, as the piece does. */
export function sharpen(lum: ArrayLike<number>, wide = 8, gain = 1.7): Float32Array { const n = lum.length, T = new Float32Array(n); let mean = 0; for (let i = 0; i < n; i++) { let a = 0, w = 0, b = 0, v = 0; for (let j = -60; j <= 60; j++) { let k = i + j; k = k < 0 ? -k - 1 : k >= n ? 2 * n - 1 - k : k; const e = Math.exp(-j * j / (2 * wide * wide)), f = Math.exp(-j * j / 5); a += lum[k] * e; w += e; b += lum[k] * f; v += f; } T[i] = b / v - a / w; } const s = Math.sqrt(T.reduce((q, x) => q + x * x, 0) / n); for (let i = 0; i < n; i++) { T[i] = Math.min(3.4, Math.max(.3, Math.exp(gain * .42 * T[i] / s))); mean += T[i] / n; } return T.map(x => x / mean); }
/** One dimension of Monge-Ampere: move a level heap of light into the shape `T` without spilling any. Returns the water, and where each grain goes. */
export function transport(T: Float32Array): { h: Slice; to: Float32Array } {
  const n = T.length, cum = new Float32Array(n + 1); for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + T[i]; const to = new Float32Array(NX), h = new Float32Array(NX); let j = 0, sum = 0, mean = 0;
  for (let i = 0; i < NX; i++) { const q = (i + .5) / NX * cum[n]; while (j < n - 1 && cum[j + 1] < q) j++; to[i] = (j + (q - cum[j]) / T[j]) / n; sum += (to[i] - (i + .5) / NX) * L / REFR * L / NX; h[i] = sum; mean += sum / NX; }
  for (let i = 0; i < NX; i++) h[i] -= mean; return { h, to };
}

/** The whole piece in one dimension: aim a handful of drops so that their ripples add up to `goal`. */
export const M1 = 44, SPAN1 = 3.6;
export interface Plan1 { K: number; its: number; err: number[]; x: Float32Array[]; tau: Float32Array[]; amp: Float32Array[]; goal: Slice }
const W1 = Array.from({ length: M1 }, (_, m) => wave(Math.PI * Math.max(m, .01) / L)), KM = (m: number) => Math.PI * m / L, R1 = .02;
const COS = Array.from({ length: M1 }, (_, m) => Float32Array.from({ length: NX }, (_, i) => Math.cos(Math.PI * m * (i + .5) / NX)));
export const heights = (a: Float32Array): Slice => { const h = new Float32Array(NX); for (let m = 1; m < M1; m++) { const c = COS[m], v = a[m]; for (let i = 0; i < NX; i++) h[i] += v * c[i]; } return h; };
export const modesOf = (h: Slice): Float32Array => { const a = new Float32Array(M1); for (let m = 1; m < M1; m++) { let s = 0; for (let i = 0; i < NX; i++) s += h[i] * COS[m][i]; a[m] = 2 * s / NX * Math.exp(-((m / (M1 * .8)) ** 6)) * (1 - Math.exp(-((m / 6) ** 4))); } return a; };
export function aim(goalH: Slice, K = 140, its = 1600, sp = .9, half = .22): Plan1 {
  const r = rng(11), g = modesOf(goalH), P = 3 * K, p = new Float32Array(P), m1 = new Float32Array(P), v1 = new Float32Array(P), grad = new Float32Array(P), a = new Float32Array(M1), out: Plan1 = { K, its, err: [], x: [], tau: [], amp: [], goal: heights(g) };
  let G = 0; for (let m = 1; m < M1; m++) G += (KM(m) ** 2 * g[m]) ** 2; let U = 0; for (let m = 1; m < M1; m++) U += (KM(m) ** 2 * W1[m].g * Math.exp(-W1[m].gam - .5 * (R1 * KM(m)) ** 2)) ** 2 / 4; const size = Math.sqrt(G / K / U) * 2.6; // an ordinary drop, sized so that all of them together are about strong enough
  for (let i = 0; i < K; i++) { p[i * 3] = r(); p[i * 3 + 1] = Math.sqrt((i + r()) / K); p[i * 3 + 2] = .6 + .5 * r(); } const lr = [.0045, .0035, .02];
  for (let it = 0; it <= its; it++) {
    a.fill(0); for (let i = 0; i < K; i++) { const tau = .06 + (SPAN1 - .06) * p[i * 3 + 1] ** 2, q = p[i * 3 + 2]; for (let m = 1; m < M1; m++) { const w = W1[m]; a[m] += q * q * size * w.g * Math.cos(Math.PI * m * p[i * 3]) * Math.sin(w.w * tau) * Math.exp(-w.gam * tau - .5 * (R1 * KM(m)) ** 2); } }
    let e = 0; const res = new Float32Array(M1); for (let m = 1; m < M1; m++) { const d = a[m] - g[m], k4 = KM(m) ** 4; e += k4 * d * d; res[m] = 2 * k4 * d / G; } out.err.push(Math.sqrt(e / G)); out.x.push(Float32Array.from({ length: K }, (_, i) => p[i * 3])); out.tau.push(Float32Array.from({ length: K }, (_, i) => .06 + (SPAN1 - .06) * p[i * 3 + 1] ** 2)); out.amp.push(Float32Array.from({ length: K }, (_, i) => p[i * 3 + 2] ** 2 * size));
    grad.fill(0); for (let i = 0; i < K; i++) { const u = p[i * 3 + 1], tau = .06 + (SPAN1 - .06) * u * u, q = p[i * 3 + 2], x = p[i * 3]; for (let m = 1; m < M1; m++) { const w = W1[m], E = size * w.g * Math.exp(-w.gam * tau - .5 * (R1 * KM(m)) ** 2) * res[m], c = Math.cos(Math.PI * m * x), s = Math.sin(w.w * tau); grad[i * 3] -= q * q * E * Math.PI * m * Math.sin(Math.PI * m * x) * s; grad[i * 3 + 1] += q * q * E * c * (w.w * Math.cos(w.w * tau) - w.gam * s) * 2 * (SPAN1 - .06) * u; grad[i * 3 + 2] += 2 * q * E * c * s; } }
    const dec = 1 / (1 + it / (its * half)); for (let j = 0; j < P; j++) { m1[j] = .9 * m1[j] + .1 * grad[j]; v1[j] = .99 * v1[j] + .01 * grad[j] ** 2; p[j] -= dec * sp * lr[j % 3] * (m1[j] / (1 - .9 ** (it + 1))) / (Math.sqrt(v1[j] / (1 - .99 ** (it + 1))) + 1e-9); if (j % 3 === 0) p[j] = Math.min(.99, Math.max(.01, p[j])); if (j % 3 === 1) p[j] = Math.min(1, Math.max(.05, p[j])); if (j % 3 === 2) p[j] = Math.min(2.4, Math.max(.05, p[j])); }
  } return out;
}
/** The slice of water `dt` seconds after the moment (negative: before), as made by round `it` of the plan. */
export function slice(P: Plan1, it: number, dt: number): Slice { const a = new Float32Array(M1), x = P.x[it], T = P.tau[it], A = P.amp[it]; for (let i = 0; i < P.K; i++) { const tau = T[i] + dt; if (tau <= 0) continue; for (let m = 1; m < M1; m++) { const w = W1[m]; a[m] += A[i] * w.g * Math.cos(Math.PI * m * x[i]) * Math.sin(w.w * tau) * Math.exp(-w.gam * tau - .5 * (R1 * KM(m)) ** 2); } } return heights(a); }

/** A square of pool, summed from its modes on the processor. coefficient(m,n) in metres. */
export class Square {
  h: Float32Array; private C: Float32Array[]; private t: Float32Array;
  constructor(readonly M: number, readonly N: number) { this.h = new Float32Array(N * N); this.t = new Float32Array(M * N); this.C = Array.from({ length: M }, (_, m) => Float32Array.from({ length: N }, (_, i) => Math.cos(Math.PI * m * (i + .5) / N))); }
  fill(f: (m: number, n: number) => number) {
    const { M, N, C, t, h } = this; t.fill(0); h.fill(0); for (let n = 0; n < M; n++) for (let m = 0; m < M; m++) { if (m * m + n * n >= M * M || m + n === 0) continue; const v = f(m, n); if (!v) continue; const c = C[m]; for (let x = 0, o = n * N; x < N; x++) t[o + x] += v * c[x]; }
    for (let y = 0; y < N; y++) for (let n = 0; n < M; n++) { const c = C[n][y]; for (let x = 0, o = n * N, q = y * N; x < N; x++) h[q + x] += c * t[o + x]; } return h;
  }
}
const cache = new Map<number, ReturnType<typeof wave>>(), wv = (q: number) => { let v = cache.get(q); if (!v) cache.set(q, v = wave(Math.PI * Math.sqrt(q) / L)); return v; };
/** Mode (m,n) of the ring made by one drop at (x,y), `t` seconds after it lands. */
export const ring = (x: number, y: number, t: number, r = .03) => (m: number, n: number) => { const q = m * m + n * n, w = wv(q), k2 = q * (Math.PI / L) ** 2; return t <= 0 ? 0 : (m ? 2 : 1) * (n ? 2 : 1) * w.g * Math.cos(Math.PI * m * x) * Math.cos(Math.PI * n * y) * Math.sin(w.w * t) * Math.exp(-w.gam * t - .5 * r * r * k2); };
/** Restless water: every mode turning over at its own natural speed. */
export const restless = (t: number, seed = 5) => { const r = rng(seed), ph = Array.from({ length: 4096 }, () => r() * 6.28318), sz = Array.from({ length: 4096 }, () => r()); return (m: number, n: number) => { const q = m * m + n * n, i = (m * 64 + n) & 4095; return q > 1000 || q < 40 ? 0 : (sz[i] - .5) * 2.6e-2 / (q ** .82) * Math.cos(wv(q).w * t * .6 + ph[i]); }; };
/** Sunlight through a square of water, as an image: `n` beams a side. */
export function caustic(h: Float32Array, N: number, out: Float32Array, n: number, O: number, lever = REFR) {
  out.fill(0); const dx = L / N, at = (x: number, y: number) => h[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))], sx = new Float32Array(N * N), sy = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { sx[y * N + x] = (at(x + 1, y) - at(x - 1, y)) / (2 * dx) * lever / L; sy[y * N + x] = (at(x, y + 1) - at(x, y - 1)) / (2 * dx) * lever / L; }
  const e = O * O / (n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + .5) / n, v = (j + .5) / n, fx = Math.min(N - 1.001, Math.max(0, u * N - .5)), fy = Math.min(N - 1.001, Math.max(0, v * N - .5)), a = fx | 0, b = fy | 0, p = fx - a, q = fy - b, k = b * N + a, l = (s: Float32Array) => (s[k] * (1 - p) + s[k + 1] * p) * (1 - q) + (s[k + N] * (1 - p) + s[k + N + 1] * p) * q;
    let X = u + l(sx), Y = v + l(sy); X = (X < 0 ? -X : X > 1 ? 2 - X : X) * O - .5; Y = (Y < 0 ? -Y : Y > 1 ? 2 - Y : Y) * O - .5; const c = Math.floor(X), d = Math.floor(Y), f = X - c, g = Y - d; if (c < 0 || d < 0 || c >= O - 1 || d >= O - 1) continue; const o = d * O + c; out[o] += e * (1 - f) * (1 - g); out[o + 1] += e * f * (1 - g); out[o + O] += e * (1 - f) * g; out[o + O + 1] += e * f * g; }
}

/** 90 ms of one drop from the piece's own synthesiser: only its tick, only its bubble, or both. */
export function dropWave(kind: 'tick' | 'bubble' | 'drop'): Float32Array {
  const sr = 48000, y = new RainSynth(sr, rng(7)) as unknown as { goal: { rate: number; mode: Mode }; rate: number; mode: Mode; grain: (...a: unknown[]) => void; drop: (f: number, g: number, pan: number, slow: number, wet: number) => void; render: (...q: Float32Array[]) => void }, B = 128, n = Math.ceil(.09 * sr / B), o = new Float32Array(n * B), q = [0, 1, 2, 3].map(() => new Float32Array(B)), real = y.grain.bind(y);
  y.goal.rate = y.rate = 0; y.goal.mode = y.mode = 'hang'; y.grain = (...a) => { const tick = !!a[8]; if (kind === 'drop' || (kind === 'tick') === tick) real(...a); }; for (let i = 0; i < n; i++) { if (i === 1) y.drop(900, .5, 0, 1, .3); y.render(...q); o.set(q[0], i * B); } return o;
}
/** Bend a line of sight through a sloping surface: 2D Snell. Returns the new direction (x, downwards). */
export function bend(dx: number, dy: number, s: number): [number, number] { const l = Math.hypot(dx, dy); dx /= l; dy /= l; const n = Math.hypot(1, s), nx = s / n, ny = -1 / n, eta = 1 / 1.333, ci = -(dx * nx + dy * ny), k = eta * ci - Math.sqrt(1 - eta * eta * (1 - ci * ci)); return [eta * dx + k * nx, eta * dy + k * ny]; }
