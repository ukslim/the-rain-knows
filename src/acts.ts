/** The two set pieces: a film the rain projects, and a sculpture the rain becomes. */
import { FALL, L } from './phys';
export interface Film { n: number; P: number; frames: number; x: Float32Array; y: Float32Array; t: Float32Array; amp: Float32Array; r: Float32Array }
export interface Statue { n: number; top: number; /** x,y in pool units, height in metres, packed normal, tone */ x: Float32Array; y: Float32Array; h: Float32Array; seed: Float32Array; tone: Float32Array }
const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); const b = await r.arrayBuffer(); return { head: new Float32Array(b, 0, 3), d: new Uint16Array(b, 12), i8: new Int8Array(b, 12) }; };
/** One second or so of looping rain, solved offline (tools and maths in proto/d): it forms every frame of the film in turn. */
export async function loadFilm(u: string): Promise<Film> {
  const { head, d } = await get(u), n = head[0], P = head[1], A = head[2], f = () => new Float32Array(n), o: Film = { n, P, frames: 11, x: f(), y: f(), t: f(), amp: f(), r: f() };
  for (let i = 0; i < n; i++) { const q = d[i * 5 + 3] / 65535; o.x[i] = d[i * 5] / 65535; o.y[i] = d[i * 5 + 1] / 65535; o.t[i] = d[i * 5 + 2] / 65535 * P; o.amp[i] = q * q * A; o.r[i] = d[i * 5 + 4] / 655350; } return o;
}
export async function loadStatue(u: string): Promise<Statue> {
  const { head, d, i8 } = await get(u), n = head[0], f = () => new Float32Array(n), o: Statue = { n, top: head[1], x: f(), y: f(), h: f(), seed: f(), tone: f() };
  for (let i = 0; i < n; i++) {
    o.x[i] = (d[i * 5] / 65535 - .5) * 4 / L + .5; o.h[i] = d[i * 5 + 1] / 65535 * 4; o.y[i] = (d[i * 5 + 2] / 65535 - .5) * 4 / L + .5;
    let a = i8[i * 10 + 6], b = i8[i * 10 + 7], c = i8[i * 10 + 8]; const s = Math.abs(a) + Math.abs(b) + Math.abs(c) || 1; a /= s; b /= s; if (c < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
    o.seed[i] = (Math.round((a * .5 + .5) * 4095) * 4096 + Math.round((b * .5 + .5) * 4095)) / 16777216; o.tone[i] = Math.max(0, i8[i * 10 + 9] / 127); // the surface normal travels in the drop's spare number
  } return o;
}
/** The same sculpture with only `keep` of its drops, picked evenly from all over it. */
export function thin(s: Statue, keep: number): Statue {
  if (keep >= 1) return s; const at: number[] = []; for (let i = 0; i < s.n; i++) if ((i * .6180339887) % 1 < keep) at.push(i); const f = (a: Float32Array) => Float32Array.from(at, i => a[i]);
  return { n: at.length, top: s.top, x: f(s.x), y: f(s.y), h: f(s.h), seed: f(s.seed), tone: f(s.tone) };
}
/** Seconds between the statue hanging complete in the air and the picture it falls into. */
export const statueGap = (s: Statue) => s.top / FALL + .05;
