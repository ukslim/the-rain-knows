/**
 * Rain, one drop at a time. There is no noise generator for the storm and no samples: everything is impacts and bubbles.
 *
 * A drop meeting water makes three sounds. A tick, as it hits. Then, some milliseconds later, the plink: a pocket of air pulled under rings at the pitch its
 * radius gives it (Minnaert: f = 3 m/s / r), dies away at a known rate, and slides upward as it nears the surface. Then a few smaller bubbles, late and high.
 *
 * And the rain knows the tune. Its larger drops always fall in one scale. As a picture nears they fall on a beat and on chords, so that the harmony resolves
 * at the instant the light does. Put each drop a blink out of step and the music goes the same way as the picture.
 */
import { ARP, CHORDS, HOLDS, LEAD, RIDE, SCALE, STORMS, STEP } from './tune';
export type Mode = 'rain' | 'toward' | 'hold' | 'hang' | 'film' | 'release';
/** rate: speed of time. density: how heavy the rain. eta: real seconds until the moment. cycle: which picture. skew: 0 in tune, 1 nudged. */
export interface Weather { rate: number; density: number; eta: number; mode: Mode; cycle: number; skew: number }
interface Grain { on: boolean; wait: number; ph: number; inc: number; to: number; gk: number; a: number; g: number; dk: number; att: number; tick: boolean; n: number; l: number; r: number; wet: number }
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12), TAU = 2 * Math.PI;
/** How this rain is made up. Chosen with tools/tune_rain.py against recordings of real rain. */
export const K = { n0: 3, n1: .028, lo: 1020, span: 8.6, skewF: 1.43, far: .0148, near: .105, shape: 3.5, tick: 1.42, tickTau: .0008, rise: .24, ring: 1, more: 2.7, fine: 4, fineG: .0115, fineTop: .048, fineLo: 946, fineSpan: 6.5, fineTick: .68, fineRing: .85, wetN: .22, wetF: .37 };
/** And its notes. */
export const N = { late: .014, tick: .5, rise: .57, glide: .0085, tauA: .019, tauB: 1.4, a: .62, b: .14, h: .07, more: 4.9, mg: .13 };
const PENTA = Array.from({ length: 60 }, (_, i) => i + 48).filter(m => SCALE.includes(m % 12));

export class RainSynth {
  goal: Weather = { rate: 1, density: 170, eta: 1e3, mode: 'rain', cycle: 0, skew: 0 };
  private v: Grain[] = Array.from({ length: 512 }, () => ({ on: false, wait: 0, ph: 0, inc: 0, to: 0, gk: 0, a: 0, g: 0, dk: 0, att: 0, tick: false, n: 0, l: 0, r: 0, wet: 0 })); private vi = 0;
  private rate = 1; private density = 170; private eta = 1e3; private mode: Mode = 'rain'; private since = 0; private step = -1e9; private travel = 0; private t = 0; private scrubbed = 0; private step2 = 0;
  private nextDrop = 0; private nextFine = 0; private chord = CHORDS.D; private pad = Array.from({ length: 6 }, () => ({ m: 0, now: 0, lv: 0, ph: 0, ph2: 0 })); private padTo = 0; private padA = 0;
  constructor(private sr: number, private rnd: () => number = Math.random) {}

  private grain(wait: number, f: number, rise: number, glide: number, tau: number, g: number, pan: number, wet: number, tick = false) {
    if (!(f > 0 && f < this.sr * .45 && g > 0 && wait >= 0)) return; let v = this.v[this.vi]; for (let i = 0; i < 24 && v.on; i++) v = this.v[this.vi = (this.vi + 1) % this.v.length]; this.vi = (this.vi + 1) % this.v.length;
    const a = (Math.max(-1, Math.min(1, pan)) * .5 + .5) * Math.PI / 2, k = TAU / this.sr, back = this.rate < -.02, dk = Math.exp(-1 / (tau * this.sr));
    v.on = true; v.wait = wait * this.sr | 0; v.ph = 0; v.to = f * k; v.inc = f * k / (1 + rise); v.gk = 1 / (glide * this.sr); v.g = g; v.tick = tick; v.n = 0; v.l = Math.cos(a); v.r = Math.sin(a); v.wet = wet; v.att = Math.min(.002, .35 / f) * this.sr;
    if (back) { v.a = g * .004; v.dk = 1 / dk; } else { v.a = g; v.dk = dk; }
  }
  /** One drop into deep water. `f` is the pitch of its main bubble, `slow` how far time is stretched. */
  private drop(f: number, g: number, pan: number, slow = 1, wet = .3) {
    const r = this.rnd, R = 3 / f, d = .13 / R + .0072 * R ** -1.5, big = Math.min(1, 900 / f), late = (.004 + .014 * big * (.6 + .8 * r())) / slow;
    this.grain(0, 5200, 0, 1, K.tickTau / slow ** .5, g * K.tick * (1 - .45 * big), pan, wet * .6, true);
    this.grain(late, f, .10 + K.rise * big * r(), 1.4 / d / slow, K.ring / d / slow, g, pan, wet);
    for (let i = 0, n = r() * K.more * big + .3 | 0, t = late; i < n; i++) { t += (.012 + .04 * r()) / slow; this.grain(t, f * (1.5 + 2.2 * r()), .08 + .2 * r(), .01 / slow, .55 / d / slow, g * (.12 + .3 * r()), pan + (r() - .5) * .2, wet); }
  }
  /** A drop that is also a note: the same three sounds, but this bubble goes on ringing long enough to be sung to. */
  private note(m: number, g: number, pan: number, tau = .22, when = 0) {
    const r = this.rnd, sk = this.goal.skew; if (sk) { m += (r() - .5) * 2.2 * sk; when += r() * .16 * sk; } const f = hz(m), s = Math.min(1.3, Math.max(.55, 620 / f)), late = when + N.late * (.7 + .6 * r());
    this.grain(when, 5200, 0, 1, K.tickTau, g * N.tick, pan, .3, true);
    this.grain(late, f, N.rise, N.glide * s, N.tauA * s, g * N.a, pan, .35); this.grain(late, f, N.rise, N.glide * s, tau * N.tauB * s, g * N.b, pan, .5); this.grain(late, f * 2.003, N.rise, N.glide * s, N.tauA * s, g * N.h, pan, .5);
    for (let i = 0, n = N.more * (.4 + .9 * r()) | 0, t = late; i < n; i++) { t += .014 + .045 * r(); this.grain(t, f * [2, 3, 4, 1.5, 5][r() * 5 | 0], .1 + .3 * r(), .008, .006 + .012 * r(), g * N.mg * (.3 + r()), pan + (r() - .5) * .4, .45); }
  }
  /** A visitor's finger, or a very large drop. */
  splash(size: number, pan: number) {
    const s = Math.min(1.5, size), r = this.rnd, ch = this.chord.filter(m => m >= 57 && m < 76); this.note(ch[r() * ch.length | 0] - (s > .7 ? 12 : 0), .30 * s, pan, .14);
    for (let i = 0; i < 9 * s + 2; i++) this.grain(.01 + .16 * r() * r(), 900 * 5 ** r(), .1 + .25 * r(), .01, .004 + .010 * r(), .075 * s * (.4 + r()), pan + (r() - .5) * .5, .4);
    this.grain(0, 5200, 0, 1, .004, .10 * s, pan, .3, true);
  }
  /** One frame of the film, k of 11. Hooves land on 3, 5, 7 and 9; every frame has its own note. */
  frame(k: number, loop: number, gap: number) {
    const r = this.rnd, c = this.chord = CHORDS[RIDE[(loop >> 1) % RIDE.length]], hoof = [3, 5, 7, 9].indexOf(k), top = c.filter(m => m >= 62 && m <= 83), slow = Math.min(1, gap / .5), pan = k / 5 - 1;
    const line = ARP[k], at = line < 0 ? (k * 2 + 1) % top.length : Math.min(top.length - 1, line), m = top[at]; if (gap > .3 || line >= 0) this.note(m, .125 + .13 * slow, pan * .7, .16 + .3 * slow);
    if (gap > .3) for (let i = 1; i < 4; i++) this.note(top[(at + i * 2) % top.length], .08, -pan * .6, .5, i * .085);
    if (k === 0 || gap > .9) { this.note(c[0] + 12, .22, 0, .3); this.setPad(c); }
    if (hoof >= 0) { const s = [.75, .85, .85, 1][hoof]; this.grain(0, 92, -.45, .018, .05, .21 * s, pan * .4, .22); this.grain(0, 190, -.3, .012, .022, .15 * s, pan * .5, .3); this.grain(0, 5200, 0, 1, .003, .045 * s, pan, .3, true); for (let i = 0; i < 3; i++) this.grain(.012 + .05 * r(), 1100 * 3 ** r(), .2, .01, .006, .035 * s, pan, .4); }
  }
  private setPad(c: number[]) { const u = [c[1], c[2], c[3], c[4], c[5], c[c.length - 1]]; this.pad.forEach((p, i) => { p.m = u[i] ?? c[1]; }); }
  private roll(c: number[], g: number, gap: number, tau: number) { const u = c.filter(m => m >= 50); u.forEach((m, i) => this.note(m, g * (.75 + .25 * i / u.length), (i % 2 ? 1 : -1) * (.15 + .5 * i / u.length), tau, i * gap)); }

  private conduct(dt: number) {
    const q = this.goal, r = this.rnd; if (q.mode !== this.mode) {
      const was = this.mode; this.mode = q.mode; this.since = 0; this.step = q.mode === 'toward' ? Math.floor(-q.eta / STEP) : -1; this.eta = q.eta; this.scrubbed = 0;
      if (q.mode === 'hold' && was !== 'film') { const [a] = HOLDS[q.cycle % HOLDS.length].chords; this.chord = CHORDS[a]; this.setPad(this.chord); this.padTo = q.skew ? .5 : 1; this.note(this.chord[0] + (this.chord[0] < 40 ? 12 : 0), .34, 0, .7); this.note(this.chord[0] + 24, .2, 0, .6); this.roll(this.chord, .20, .045, .5); }
      if (q.mode === 'hang') { this.chord = CHORDS.As; this.setPad(this.chord); this.padTo = 1; this.roll(this.chord, .17, .07, .6); }
      if (q.mode === 'release') { this.padTo = 0; const u = this.chord.filter(m => m >= 62).reverse(); u.forEach((m, i) => this.note(m, .13, r() - .5, .25, .15 + .16 * i + .02 * i * i)); }
      if (q.mode === 'rain') { this.padTo = 0; this.chord = CHORDS.D; }
      if (q.mode === 'film') this.padTo = .55;
    }
    this.since += dt; this.eta = Math.abs(q.eta - this.eta) > .25 ? q.eta : this.eta - dt + (q.eta - this.eta) * .02;
    if (this.mode === 'toward' && this.rate > 0) {
      const s = Math.floor(-this.eta / STEP + 1e-6); if (s > this.step && s < 0) { this.step = s; const bar = Math.min(3, Math.floor((-s - 1) / 8)), k = ((s % 8) + 8) % 8, near = 1 - Math.min(1, this.eta / (32 * STEP)); // bars counted back from the moment
        this.chord = CHORDS[STORMS[q.cycle % STORMS.length][3 - bar]]; const u = this.chord.filter(m => m >= 57 && m <= 81);
        if (k === 0) { this.setPad(this.chord); this.padTo = .22 + .4 * near; this.note(this.chord[0] + (this.chord[0] < 40 ? 12 : 0), .15 + .09 * near, 0, .4); }
        const lead = bar === 0 ? LEAD[k] : 0; if (lead) this.note(lead, .24, .1, .3); else if (bar > 0 && (k % 2 === 0 || r() < .4 + .4 * near)) this.note(u[(k * 2 + (k > 3 ? 1 : 0) + bar) % u.length] + (k === 6 ? 12 : 0), .10 + .11 * near * (.7 + .5 * r()), (k % 4) / 2 - .75, .2); }
    }
    if (this.mode === 'hold') {
      const h = HOLDS[q.cycle % HOLDS.length], s = Math.floor(this.since / STEP); if (s > this.step) { this.step = s; if (s === 16) { this.chord = CHORDS[h.chords[1]]; this.setPad(this.chord); if (!this.scrubbed) { this.note(this.chord[0] + 12, .17, 0, .6); this.roll(this.chord, .10, .09, .45); } } const n = h.tune.find(n => n[0] === s); if (n && !this.scrubbed) { this.note(n[1], .27, ((s * 7) % 5) / 5 - .4, .42); if (s % 4 === 0) this.note(n[1] - 12, .09, -.3, .4, .02); } }
    }
    if (this.mode === 'hang' && this.since > 1.2) { const s = Math.floor(this.since / STEP / 1.5); if (s > this.step) { this.step = s; const u = this.chord.filter(m => m >= 62); if (r() < .72) this.note(u[(s * 3) % u.length] + 12, .075 + .04 * r(), r() * 1.4 - .7, .5); } }
    // dragging time by hand plays the chord, forwards or backwards, a note for each few hundredths of a second
    if (this.mode === 'hold' || this.mode === 'release') { this.travel += this.rate * dt; if (this.mode === 'hold' ? Math.abs(this.rate) > .03 && this.since > .5 : this.rate < -.03) this.scrubbed = 1; const w = .035; if (this.scrubbed && Math.abs(this.travel) > w) { const d = Math.sign(this.travel); this.travel = 0; this.step2 += d; const u = this.chord.filter(m => m >= 57); this.note(u[((this.step2 * 2) % u.length + u.length) % u.length] + (((this.step2 >> 2) % 2) ? 12 : 0), .15, r() - .5, .2); } }
  }

  render(l: Float32Array, r: Float32Array, wl: Float32Array, wr: Float32Array) {
    const { sr, goal: q, rnd } = this, n = l.length, dt = n / sr, k = 1 - Math.exp(-dt / .05); this.rate += (q.rate - this.rate) * k; this.density += (q.density - this.density) * k; l.fill(0); r.fill(0); wl.fill(0); wr.fill(0); this.conduct(dt);
    const sp = Math.min(1.6, Math.abs(this.rate)), slow = Math.max(.12, Math.min(1, sp)) ** .7, low = Math.max(.05, Math.min(1, sp)) ** .4, tuned = this.mode === 'rain' || this.mode === 'film' ? .8 : .95;
    const light = 2.2 - 1.5 * Math.min(1, this.density / 1000);
    // drops near enough to hear one by one
    this.nextDrop -= dt * sp * (K.n0 + this.density * K.n1); while (this.nextDrop < 0) {
      this.nextDrop -= Math.log(1 - rnd() * .999); const near = rnd() ** K.shape; let f = K.lo * K.span ** (rnd() ** K.skewF) * low; const us = this.mode === 'toward' ? this.chord : PENTA;
      if (f < 2600) { const m = 69 + 12 * Math.log2(f / 440); let b = 99; for (const c of us) for (let o = 0; o < 48; o += us === PENTA ? 99 : 12) if (Math.abs(c + o - m) < Math.abs(b)) b = c + o - m; f *= 2 ** (b * tuned / 12); }
      this.drop(f, (K.far + K.near * near) * light, rnd() * 1.8 - .9, slow, K.wetN * (2 - near));
    }
    // and all the rest: thousands of small bubbles, each too brief and too far off to pick out
    this.nextFine -= dt * sp * this.density * K.fine * Math.min(1, this.density / 1000) ** 1.5; while (this.nextFine < 0) {
      this.nextFine -= Math.log(1 - rnd() * .999); const f = K.fineLo * K.fineSpan ** (rnd() ** 1.5) * low, g = (K.fineG + K.fineTop * rnd() ** 4) * Math.min(1, 3200 / f) ** 1.2, p = rnd() * 2 - 1; if (rnd() < K.fineTick) this.grain(0, 5200, 0, 1, .0005, g * .9, p, K.wetF, true); else this.grain(.004 * rnd(), f, .1 * rnd(), .004, K.fineRing * (.001 + 4 / f) / slow, g, p, K.wetF);
    }
    for (const v of this.v) if (v.on) {
      let i = 0; if (v.wait > 0) { i = Math.min(n, v.wait); v.wait -= i; }
      let { ph, inc, a } = v; const { to, gk, dk, att, g, tick } = v, back = dk > 1; let last = tick ? v.ph : 0, m = v.n;
      for (; i < n; i++) {
        let s: number; if (tick) { const x = rnd() * 2 - 1; s = (x - last) * .6; last = x; } else { inc += (to - inc) * gk; ph += inc; s = Math.sin(ph); }
        s *= a * (m < att ? m / att : 1); m++; a *= dk; l[i] += s * v.l; r[i] += s * v.r; wl[i] += s * v.l * v.wet; wr[i] += s * v.r * v.wet; if (back ? a > g : a < 2e-5) { v.on = false; break; }
      }
      v.ph = tick ? last : ph; v.inc = inc; v.a = a; v.n = m;
    }
    // a rim of wet glass, very quietly holding the chord
    this.padA += (this.padTo - this.padA) * (1 - Math.exp(-dt / (this.padTo > this.padA ? .9 : 1.3)));
    if (this.padA > 1e-3) this.pad.forEach((p, j) => { const same = p.now === p.m; p.lv += ((same ? 1 : 0) - p.lv) * (1 - Math.exp(-dt / (same ? .5 : .12))); if (!same && p.lv < .03) p.now = p.m; if (!p.now) return; const f = hz(p.now + this.goal.skew * [.4, -.5, .3, -.35, .55, -.45][j]); const lv = this.padA * p.lv * .0125 * (p.now > 66 ? .6 : 1), d = f * TAU / sr;
      for (let i = 0; i < n; i++) { const T = this.t + i / sr, tr = 1 + .3 * Math.sin(T * (.7 + j * .19) + j * 2); p.ph += d * 1.0009; p.ph2 += d * .9991; const a = Math.sin(p.ph) + .12 * Math.sin(2 * p.ph), b = Math.sin(p.ph2) + .12 * Math.sin(2 * p.ph2), x = a * lv * tr, y = b * lv * tr; l[i] += x; r[i] += y; wl[i] += x * .8; wr[i] += y * .8; } p.ph %= TAU; p.ph2 %= TAU; });
    this.t += dt;
  }
}
