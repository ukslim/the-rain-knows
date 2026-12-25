/** Shared physical constants. Metres, seconds. */
export const L = 2.4;          // pool width
export const DEPTH = 1.2;      // pool depth
export const REFR = DEPTH * 0.25; // small-angle refraction lever: displacement = REFR * slope
export const M = 96;           // cosine modes per axis (quarter-disc truncated)
export const CAP = 16384;       // drop ring capacity
export const FALL = 6.2;       // drop fall speed, m/s
/** How much to ask of the graphics chip. Full, then two lighter versions of the same sums: coarser ripples, fewer drops, a sheet of sunlight with fewer beams. */
export interface Level { band: number; drops: number; step: number; colours: boolean; lead: number }
export const LEVELS: Level[] = [{ band: 96, drops: 4500, step: 1, colours: true, lead: 0 }, { band: 64, drops: 2800, step: 2, colours: true, lead: .6 }, { band: 48, drops: 1800, step: 3, colours: false, lead: 1.2 }];
const G = 9.81, SIGMA = 7.3e-5;

export interface Modes { count: number; pairs: number; m: Uint16Array; n: Uint16Array; k2: Float32Array; w: Float32Array; gam: Float32Array; g: Float32Array; W2: Float32Array }
export function buildModes(): Modes {
  const ms: number[] = [], ns: number[] = [], up: [number, number][] = [];
  // mirror pairs (m,n),(n,m) sit side by side: they share a frequency, so the GPU does the costly trig once for both
  for (let n = 0; n < M; n++) for (let m = n + 1; m < M; m++) if (m * m + n * n < M * M) up.push([m, n]);
  up.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2); for (const [m, n] of up) { ms.push(m, n); ns.push(n, m); } // longest waves first, so a slow machine can stop part-way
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
