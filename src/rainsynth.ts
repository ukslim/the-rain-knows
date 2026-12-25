/**
 * Every plink is a bubble: an impact traps a pocket of air that rings at its Minnaert frequency and chirps upward as it nears the surface.
 * `rate` is the speed of time. Slow it and drops stretch and sink in pitch; stop it and the drops still in the air hang as a chord.
 * `converge` pulls the random pitches of the rain onto that chord as the moment approaches: you hear accident become intention.
 */
interface Voice { on: boolean; ph: number; f: number; chirp: number; age: number; dec: number; g: number; l: number; r: number; back: boolean; life: number; wet: number }
const CHORD = [110, 164.81, 220, 277.18, 329.63, 415.3, 493.88, 554.37, 659.26, 830.61, 987.77, 1108.7, 1318.5, 1661.2, 1975.5, 2217.5, 2637, 3322.4];
const PADF = [55, 110, 164.81, 220, 277.18, 329.63, 493.88, 830.61], PADG = [0.05, .055, .055, .055, .05, .045, .032, .02];
export class RainSynth {
  goal = { rate: 1, density: 200, converge: 0, hold: 0 }; p = { ...this.goal };
  v: Voice[] = Array.from({ length: 96 }, () => ({ on: false, ph: 0, f: 0, chirp: 0, age: 0, dec: 0, g: 0, l: 0, r: 0, back: false, life: 0, wet: .5 }));
  private n1 = [0, 0]; private n2 = [0, 0]; private n3 = [0, 0]; private next = 0; private pad = new Float64Array(8); private t = 0; private i = 0;
  constructor(private sr: number, private rnd: () => number = Math.random) {}
  private snap(f: number, k: number) { let b = CHORD[0]; for (const c of CHORD) if (Math.abs(Math.log(c / f)) < Math.abs(Math.log(b / f))) b = c; return f * (b / f) ** k; }
  private spawn(f: number, g: number, dec: number, chirp: number, pan: number, wet: number) {
    const v = this.v[this.i = (this.i + 1) % this.v.length], a = (Math.max(-1, Math.min(1, pan)) * 0.5 + 0.5) * Math.PI / 2;
    Object.assign(v, { on: true, ph: 0, f, g, dec, chirp, age: 0, l: Math.cos(a), r: Math.sin(a), back: this.p.rate < -0.02, life: dec * 6, wet });
  }
  splash(size: number, pan: number) {
    const s = Math.min(1.5, size), r = this.rnd;
    this.spawn(230 + 120 * r(), 0.34 * s, 0.11, 2.2, pan, .6); this.spawn(520 + 300 * r(), 0.2 * s, 0.06, 3, pan, .6);
    for (let i = 0; i < 4; i++) this.spawn(1400 + 2600 * r(), 0.05 * s, 0.03, 1, pan + (r() - .5) * .4, .8);
  }
  /** A hoof coming down in shallow water: a thud you feel, a slap, and a little spray. */
  hoof(size: number, pan: number) {
    const r = this.rnd; this.spawn(74 + 14 * r(), .42 * size, .055, -.35, pan * .6, .35); this.spawn(150 + 40 * r(), .2 * size, .035, -.3, pan, .4);
    for (let i = 0; i < 5; i++) this.spawn(900 + 2400 * r(), .03 * size, .016 + .02 * r(), 1.4, pan + (r() - .5) * .5, .7);
  }
  render(l: Float32Array, r: Float32Array, wl: Float32Array, wr: Float32Array) {
    const { sr, p, goal: q } = this, n = l.length, k = 1 - Math.exp(-n / sr / 0.05); for (const x of ['rate', 'density', 'converge', 'hold'] as const) p[x] += (q[x] - p[x]) * (x === 'hold' ? k * .12 : k);
    l.fill(0); r.fill(0); wl.fill(0); wr.fill(0);
    const sp = Math.abs(p.rate), stretch = Math.min(1.6, Math.max(sp, 0.035)), pitch = stretch ** 0.42;
    // individual drops: the audible tip of a much denser storm
    const per = Math.min(130, p.density * 0.12) * Math.min(1, sp * 1.1) + p.converge * 9 * Math.min(1, sp * 12); this.next -= n / sr * per;
    while (this.next < 0) {
      this.next += -Math.log(1 - this.rnd() * 0.999); const u = this.rnd(), big = this.rnd() ** 5, f0 = 900 * (7.5 ** u) * (1 - .55 * big), c = Math.min(1, p.converge * 1.15) * (0.75 + .25 * this.rnd());
      this.spawn(this.snap(Math.max(120, f0 * pitch * (1 - .45 * c)), c), (0.012 + 0.05 * big) * (0.5 + this.rnd()) * (1 + 1.1 * c), (0.012 + 0.03 * big + .11 * c) / stretch ** 0.6, 0.35 * (1 - c), this.rnd() * 2 - 1, 0.35 + .5 * c);
    }
    const w = 2 * Math.PI / sr;
    for (const v of this.v) if (v.on) for (let i = 0; i < n; i++) {
      v.age += 1 / sr; if (v.age > v.life) { v.on = false; break; } const t = v.back ? v.life - v.age : v.age;
      const e = Math.exp(-t / v.dec) * Math.min(1, t * 1400) * Math.min(1, (v.life - v.age) * 200); v.ph += v.f * (1 + v.chirp * Math.min(1, t / v.dec * .4)) * w;
      const s = Math.sin(v.ph) * e * v.g; l[i] += s * v.l; r[i] += s * v.r; wl[i] += s * v.l * v.wet; wr[i] += s * v.r * v.wet;
    }
    // the bed: thousands of drops too small to pick out. Its brightness and level fall with the speed of time.
    const lvl = Math.sqrt(p.density / 1000) * 0.085 * Math.min(1, sp ** 0.55) * (1 - .5 * p.converge), cut = Math.min(0.85, 0.03 + 0.55 * sp ** 0.8);
    for (let c = 0; c < 2; c++) { const o = c ? r : l, wo = c ? wr : wl; for (let i = 0; i < n; i++) { const x = this.rnd() * 2 - 1; this.n1[c] += (x - this.n1[c]) * cut; this.n2[c] += (this.n1[c] - this.n2[c]) * 0.045; this.n3[c] += (this.n2[c] - this.n3[c]) * 0.02; const s = (this.n1[c] - this.n2[c] + this.n3[c] * 5) * lvl; o[i] += s; wo[i] += s * .22; } }
    // the hang: drops that never land become a held chord, slowly beating
    const swell = Math.max(p.hold * p.hold * (3 - 2 * p.hold), p.converge ** 4 * 0.35);
    if (swell > 1e-3) for (let i = 0; i < n; i++) {
      const T = this.t + i / sr; let a = 0, b = 0;
      for (let j = 0; j < 8; j++) { this.pad[j] = (this.pad[j] + PADF[j] * (1 + .0012 * Math.sin(T * 1.1 + j * 2)) / sr) % 1; const ph = this.pad[j] * 6.28318, s = (Math.sin(ph) + .16 * Math.sin(2 * ph) + .05 * Math.sin(3 * ph)) * PADG[j] * swell * (1 + .28 * Math.sin(T * (0.5 + j * .23) * 2 + j)); if (j % 2) { a += s; b += s * .5; } else { a += s * .5; b += s; } }
      l[i] += a * .7; r[i] += b * .7; wl[i] += a * .5; wr[i] += b * .5;
    }
    this.t += n / sr;
  }
}
