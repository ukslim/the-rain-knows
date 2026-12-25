/** Shared physical constants. Metres, seconds. */
export const L = 2.4;          // pool width
export const DEPTH = 1.2;      // pool depth
export const REFR = DEPTH * 0.25; // small-angle refraction lever: displacement = REFR * slope
export const M = 96;           // cosine modes per axis (quarter-disc truncated)
export const CAP = 16384;       // drop ring capacity
export const FALL = 6.2;       // drop fall speed, m/s
const G = 9.81, SIGMA = 7.3e-5;

export interface Modes { count: number; pairs: number; m: Uint16Array; n: Uint16Array; k2: Float32Array; w: Float32Array; gam: Float32Array; g: Float32Array; W2: Float32Array }
export function buildModes(): Modes {
  const ms: number[] = [], ns: number[] = [];
  // mirror pairs (m,n),(n,m) sit side by side: they share a frequency, so the GPU does the costly trig once for both
  for (let n = 0; n < M; n++) for (let m = n + 1; m < M; m++) if (m * m + n * n < M * M) { ms.push(m, n); ns.push(n, m); }
  const pairs = ms.length / 2;
  for (let n = 1; 2 * n * n < M * M; n++) { ms.push(n); ns.push(n); }
  const c = ms.length, f = () => new Float32Array(c);
  const r: Modes = { count: c, pairs, m: Uint16Array.from(ms), n: Uint16Array.from(ns), k2: f(), w: f(), gam: f(), g: f(), W2: f() };
  for (let j = 0; j < c; j++) {
    const m = ms[j], n = ns[j], k = Math.PI * Math.hypot(m, n) / L, th = Math.tanh(k * DEPTH);
    r.k2[j] = k * k;
    r.w[j] = Math.sqrt((G * k + SIGMA * k ** 3) * th);      // gravity-capillary dispersion
    r.gam[j] = 0.25 + 6e-5 * k * k;                          // damping
    const eps = (m ? 2 : 1) * (n ? 2 : 1);
    r.g[j] = eps / (L * L) * k * th / r.w[j];                // response to a downward pressure impulse
    r.W2[j] = (m ? 0.5 : 1) * (n ? 0.5 : 1);                 // squared norm of the cosine mode
  }
  return r;
}
