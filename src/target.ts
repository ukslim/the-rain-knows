/**
 * Picture -> the exact water surface whose refracted sunlight paints that picture on the pool floor.
 * Solves det(I - c Hess h)(x) * T(x - c grad h) = 1 (Monge-Ampere) by a homotopy fixed point in cosine space.
 */
import { DEPTH, L, M, REFR } from './phys';
const N = 192;
const C = new Float32Array(M * N), S = new Float32Array(M * N), K2 = new Float32Array(M * M);
for (let m = 0; m < M; m++) for (let i = 0; i < N; i++) { const o = Math.PI * m * (i + 0.5) / N; C[m * N + i] = Math.cos(o); S[m * N + i] = Math.sin(o); }
for (let n = 0; n < M; n++) for (let m = 0; m < M; m++) K2[n * M + m] = (Math.PI / L) ** 2 * (m * m + n * n) || 1;

/** coefficients [n*M+m] of image [y*N+x] */
export function dct(img: Float32Array): Float32Array {
  const t = new Float32Array(N * M), out = new Float32Array(M * M);
  for (let y = 0; y < N; y++) for (let m = 0; m < M; m++) { let s = 0; const o = m * N, r = y * N; for (let x = 0; x < N; x++) s += img[r + x] * C[o + x]; t[y * M + m] = s; }
  for (let n = 0; n < M; n++) for (let y = 0; y < N; y++) { const c = C[n * N + y] * (n ? 2 : 1) / (N * N); for (let m = 0; m < M; m++) out[n * M + m] += c * t[y * M + m]; }
  for (let n = 0; n < M; n++) for (let m = 1; m < M; m++) out[n * M + m] *= 2;
  return out;
}
/** sum F[n,m] A[m,x] B[n,y] */
function synth(F: Float32Array, A: Float32Array, B: Float32Array, out: Float32Array) {
  const t = new Float32Array(M * N);
  for (let n = 0; n < M; n++) for (let m = 0; m < M; m++) { const f = F[n * M + m]; if (f === 0) continue; const a = m * N, o = n * N; for (let x = 0; x < N; x++) t[o + x] += f * A[a + x]; }
  out.fill(0);
  for (let y = 0; y < N; y++) for (let n = 0; n < M; n++) { const b = B[n * N + y], o = n * N, r = y * N; for (let x = 0; x < N; x++) out[r + x] += b * t[o + x]; }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where on the floor (metres) does an eye at `e` see, looking through surface point (x,y) with slope (gx,gy)? Exact Snell. */
const V = [0, 0];
function seeThrough(e: number[], x: number, y: number, gx: number, gy: number) {
  let dx = x - e[0], dy = -e[1], dz = y - e[2]; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
  const nl = 1 / Math.sqrt(1 + gx * gx + gy * gy), nx = -gx * nl, ny = nl, nz = -gy * nl, eta = 1 / 1.333, ci = -(dx * nx + dy * ny + dz * nz);
  const k = eta * ci - Math.sqrt(1 - eta * eta * (1 - ci * ci)), ry = eta * dy + k * ny; const s = DEPTH / -ry;
  V[0] = x + (eta * dx + k * nx) * s; V[1] = y + (eta * dz + k * nz) * s;
}
export interface TargetOpts { hp?: number; gain?: number; floor?: number; ceil?: number; its?: number; band?: number; eye?: [number, number, number] }
/** lum: N*N luminance 0..1. Returns M*M height coefficients plus the picture we are aiming for. */
export function solveTarget(lum: Float32Array, o: TargetOpts = {}): { F: Float32Array; T: Float32Array; err: number } {
  const { hp = 6.5, gain = 2.3, floor = 0.26, ceil = 3.2, its = 48, band = M, eye = [0, 3.5, 1.1] } = o;
  let F = dct(lum);
  for (let n = 0; n < M; n++) for (let m = 0; m < M; m++) { const r = Math.hypot(m, n); F[n * M + m] *= r < band ? (1 - Math.exp(-((r / hp) ** 2) / 2)) * Math.exp(-((r / (band * 0.72)) ** 4)) : 0; }
  F[0] = 0;
  const T = new Float32Array(N * N); synth(F, C, C, T);
  const s = Float32Array.from(T, Math.abs).sort(), q = s[Math.floor(s.length * 0.97)] || 1;
  let mean = 0;
  for (let i = 0; i < T.length; i++) { const v = T[i] / q; T[i] = Math.min(ceil, Math.max(floor, v > 0 ? 1 + gain * v * 0.75 : Math.exp(gain * v * 0.75))); mean += T[i]; }
  mean /= T.length; for (let i = 0; i < T.length; i++) T[i] /= mean;
  // homotopy: raise the picture's contrast slowly so the sheet of light never folds
  const H = new Float32Array(M * M), a = Math.PI / L, c = REFR;
  const Fx = new Float32Array(M * M), Fy = Fx.slice(), Fxx = Fx.slice(), Fyy = Fx.slice(), Fxy = Fx.slice();
  const hx = new Float32Array(N * N), hy = hx.slice(), hxx = hx.slice(), hyy = hx.slice(), hxy = hx.slice(), rhs = hx.slice(), ti = hx.slice();
  let err = 0, lastMean = 1;
  const lt = Float32Array.from(T, Math.log);
  for (let it = 0; it < its; it++) {
    const p = smooth(0, its * 0.6, it + 1), om = 0.62;
    for (let n = 0; n < M; n++) for (let m = 0; m < M; m++) { const j = n * M + m, f = H[j]; Fx[j] = -a * m * f; Fy[j] = -a * n * f; Fxx[j] = -a * a * m * m * f; Fyy[j] = -a * a * n * n * f; Fxy[j] = a * a * m * n * f; }
    synth(Fx, S, C, hx); synth(Fy, C, S, hy); synth(Fxx, C, C, hxx); synth(Fyy, C, C, hyy); synth(Fxy, S, S, hxy);
    err = 0; let mr = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      // This beam lands at (X,Y). Which bit of water will the viewer see that spot through? Aim for the picture *they* expect there.
      // (H is a depression map, so true slopes are -hx,-hy.)
      const X = (x + 0.5) / N * L - L / 2 - c * hx[i], Y = (y + 0.5) / N * L - L / 2 - c * hy[i]; let sx = X, sy = Y;
      for (let q = 0; q < 5; q++) {
        const gu = Math.min(N - 1, Math.max(0, Math.round((sx / L + 0.5) * N - 0.5))), gv = Math.min(N - 1, Math.max(0, Math.round((sy / L + 0.5) * N - 0.5))), g = gv * N + gu;
        seeThrough(eye, sx, sy, -hx[g], -hy[g]); if (q < 4) { sx += (X - V[0]) * 0.8; sy += (Y - V[1]) * 0.8; }
      }
      seeThrough(eye, sx, sy, 0, 0);
      let u = Math.abs((V[0] / L + 0.5) * N - 0.5), v = Math.abs((V[1] / L + 0.5) * N - 0.5);
      u = Math.min(u, 2 * (N - 1) - u); v = Math.min(v, 2 * (N - 1) - v); u = Math.min(N - 1.001, Math.max(0, u)); v = Math.min(N - 1.001, Math.max(0, v));
      const iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv, b = iv * N + iu;
      const t = Math.exp(p * ((lt[b] * (1 - fu) + lt[b + 1] * fu) * (1 - fv) + (lt[b + N] * (1 - fu) + lt[b + N + 1] * fu) * fv));
      let d2 = c * c * (hxx[i] * hyy[i] - hxy[i] * hxy[i]); d2 = Math.max(-1.5, Math.min(1.5, d2));
      const det = 1 - c * (hxx[i] + hyy[i]) + d2; err += (det * t * lastMean - 1) ** 2;
      rhs[i] = d2; ti[i] = 1 / t; mr += ti[i];
    }
    err = Math.sqrt(err / (N * N)); mr /= N * N; lastMean = mr; // light is conserved: areas must still tile the floor
    for (let i = 0; i < rhs.length; i++) rhs[i] += 1 - ti[i] / mr;
    const R = dct(rhs);
    for (let n = 0; n < M; n++) for (let m = 0; m < M; m++) { const j = n * M + m; if (m * m + n * n >= band * band || j === 0) { H[j] = 0; continue; } H[j] += om * (-R[j] / (c * K2[j]) - H[j]); }
  }
  return { F: H, T, err };
}
export const TARGET_N = N;
