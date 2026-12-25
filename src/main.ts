import './style.css';
import { Pool } from './pool'; import { Renderer, type Shot, type V3 } from './render'; import TargetWorker from './target.worker?worker';
import { Rain } from './audio'; import { Ui } from './ui'; import { CAP, LEVELS } from './phys'; import { loadFilm, loadStatue, statueGap, thin, type Film, type Statue } from './acts'; import { clockPicture, imagePicture, lettering, textPicture, type Picture } from './pictures';
import { countMinutes } from './analytics';

/** Where the viewer must stand for the picture. The planner bends light for exactly this eye. */
const HERO: Shot = { eye: [0, 3.5, 1.1], at: [0, -0.62, 0.14], fov: 0.79 };
const SPAN = 3.6, AIR = 0.9;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], damp = (r: number, dt: number) => 1 - Math.exp(-r * dt);
/** Speed of time as the moment nears. Most of the picture arrives in its last ten milliseconds, so that is where we linger. */
const approach = (left: number) => left > .7 ? 1 : left > .03 ? 0.035 + 0.965 * ((left - .03) / .67) ** .8 : 0.003 + 0.032 * left / .03;
/** The statue descends through the skylight and time drains away until it hangs there. */
const settle = (left: number) => left > 1 ? 1 : 0.014 + 0.986 * Math.max(0, left) ** 1.05;
/** Wall-clock seconds between frames as the film gets up to speed: first you see eleven pictures, then you see a horse. */
const SPIN = [3.4, 2.1, 1.5, 1.05, .75, .52, .36, .26, .19, .14, .11], STEP = 1 / 12, PLAY = 15, THICK = 6;
/** Real seconds until simulated time has run down by `left`, if it runs at `speed(left, seconds from now)`. The music has to know. */
const arrival = (left: number, speed: (l: number, t: number) => number) => { let t = 0; for (let i = 0; i < 900 && left > 1e-4; i++) { const v = speed(left, t), h = Math.min(.05, .04 * (left + .004) / v); left -= h * v; t += h; } return t; };
type Phase = 'drizzle' | 'storm' | 'hold' | 'release' | 'replay' | 'film' | 'hang' | 'fall';
export const FILM: Picture = { lum: new Float32Array(0), act: 'film' }, statuePicture = async (): Promise<Picture> => ({ ...await imagePicture('img/lincoln.jpg', 'He is still made of rain. Drag time back.'), act: 'statue' });
const PROGRAMME: (() => Promise<Picture>)[] = [() => imagePicture('img/pearl.jpg'), async () => FILM, statuePicture, async () => clockPicture(), () => imagePicture('img/wave.jpg'), async () => textPicture('YOU\nARE\nHERE'), () => imagePicture('img/vangogh.jpg')];

export class Piece {
  phase: Phase = 'drizzle'; s = 0; rate = 1; T = 0; since = 0; wall = 0; count = 0; err = 1; paused = false; drawing = false; nudged = false; hero = 0;
  private queue: Picture[] = []; private solving = false; private solved: { F: Float32Array; p: Picture } | null = null; private current: Picture | null = null; private prog = 0;
  private film: Promise<Film> | null = null; private reel: Film | null = null; private t0 = 0; private poured = 0; private beat = 0; private beatAt = 0; private ending = false; private touchedFilm = 0;
  private statues: Promise<Statue> | null = null; private statue: Statue | null = null; private gap = 0; private look3 = 0; private orbit = 0;
  private pending: number[] = []; private horizon = 0; private wide = false; private storm = 0; private bump = 0; private touches = 0; private lateTouch = false;
  private worker = new TargetWorker(); private jobs = new Map<number, (F: Float32Array) => void>(); private jid = 0;
  private punch = 0; private shown = -1; private quit = 0;
  private scrub = false; private scrubTo = 0; private replayDir = -1; private holdFor = 9;
  private drift = 0.6; private yaw = 0; private pitch = 0; private yawT = 0; private pitchT = 0; private mx = 0; private my = 0; private mxs = 0; private mys = 0; private lastTouch: [number, number] | null = null;
  private scale = 1; private slow = 0; private frames = 0; private spent = 0; private grace = 1; private over = 0; private owed = false; private thinkRate = 170; private thought = 0; private avg = 1 / 60; private asked = 0;
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private dev: GPUDevice, readonly pool: Pool, readonly ren: Renderer, readonly rain: Rain, readonly ui: Ui) {
    this.worker.onmessage = e => { this.jobs.get(e.data.id)?.(e.data.F); this.jobs.delete(e.data.id); }; 
    this.fall(1.4, 260); const e = dev.createCommandEncoder(); for (let i = 1; i <= 10; i++) pool.advance(e, i * .12); dev.queue.submit([e.finish()]); this.s = 1.2; // it was already raining when you arrived
  }
  private solve(p: Picture) { return new Promise<Float32Array>(r => { const id = ++this.jid, lum = p.lum.slice(); this.jobs.set(id, r); this.worker.postMessage({ id, lum, opts: { eye: HERO.eye, band: this.pool.level.band, ...p.opts } }, [lum.buffer]); }); }
  /** Ask the rain for something. Whatever it was planning is called off, except drops already in the air. */
  request(p: Picture[]) {
    this.queue = p.slice(); this.solved = null; if (this.phase === 'hold') this.release(); else if (this.phase === 'film') this.ending = true; else if (this.phase === 'hang') this.letFall();
    else if (this.phase === 'storm' && this.T - this.s > 1.4) { const e = this.dev.createCommandEncoder(); this.pool.cancel(e, AIR); this.dev.queue.submit([e.finish()]); this.wide = true; this.horizon = this.s + AIR; this.pool.plan = null; this.phase = 'drizzle'; this.since = 1; }
  }
  private async prepare() {
    if (this.solving || this.solved) return; this.solving = true; const asked = this.queue[0], p = asked ?? await PROGRAMME[this.prog % PROGRAMME.length](), load = async () => { if (p.act === 'film') { this.reel = await (this.film ??= loadFilm('data/horse.bin')); return new Float32Array(0); } if (p.act === 'statue') this.nextStatue = thin(await (this.statues ??= loadStatue('data/lincoln.bin')), Math.sqrt(this.pool.level.drops / LEVELS[0].drops)); return this.solve(p); }; let F: Float32Array;
    try { F = await load(); } catch (e) { console.warn(e); this.film = this.statues = null; this.solving = false; if (asked) this.queue.shift(); else this.prog++; return; } this.solving = false;
    if (this.queue[0] !== asked) return; // someone asked for something else meanwhile
    if (asked) this.queue.shift(); else this.prog++; this.solved = { F, p };
  }
  private nextStatue: Statue | null = null;
  private begin() {
    if (this.owed) this.lighten(); const { lead, drops } = this.pool.level; this.pool.budget = clamp(this.thinkRate * 2.5, 100, 420); if (lead && this.solved!.p.act !== 'film') this.fall(this.s + 1.2 + lead, 210); // a slow planner gets a head start
    const { F, p } = this.solved!; this.solved = null; this.current = p; this.statue = null; if (p.act === 'film') return this.roll(); if (p.act === 'statue') this.statue = this.nextStatue; const st = this.statue; this.gap = st ? statueGap(st) : 0; const start = Math.max(this.s + AIR, this.horizon), T = start + SPAN, lo = this.pool.head; this.pending = this.pending.filter(t => t > this.s);
    this.asked = st ? st.n + Math.round(2400 * drops / LEVELS[0].drops) : drops; this.pool.conspire(F, start, T, this.asked, st); if (this.wide) this.pool.widen(); else if (this.pending.length) this.pool.includeFrom((lo - this.pending.length + CAP) % CAP);
    Object.assign(this, { T, phase: 'storm', since: 0, horizon: T + 0.01, touches: 0, lateTouch: false, nudged: false, pending: [], err: 1, wide: false }); if (st) this.horizon = T - this.gap + .92; this.fall(T + 1.6, 520); this.ui.storm(this.count);
  }
  private fall(until: number, perSec: number) {
    while (this.horizon < until) { this.horizon = Math.max(this.horizon - Math.log(1 - Math.random() * .999) / perSec, this.s + 0.02); if (this.horizon < this.s + AIR && this.wall > 0) continue;
      this.pool.addDrop(.01 + .98 * Math.random(), .01 + .98 * Math.random(), this.horizon, 0.014 + 0.016 * Math.random() ** 2, 0.25 + 1.1 * Math.random() ** 2); this.pending.push(this.horizon); }
  }
  /** Start the projector. */
  private roll() { if (this.owed) this.lighten(); this.t0 = Math.max(this.s + AIR, this.horizon); this.pool.plan = null; Object.assign(this, { phase: 'film', since: 0, poured: 0, beat: -1, beatAt: 0, ending: false, touchedFilm: 0, pending: [], wide: false, touches: 0, T: this.t0 + this.reel!.P }); this.ui.storm(this.count); }
  /** Someone wants the floor: finish whatever is on it. */
  clear() { if (this.phase === 'film') this.ending = true; this.letFall(); this.release(); }
  letFall() { if (this.phase === 'hang') { this.ui.hush(); this.phase = 'fall'; this.since = 0; } }
  /** Where the film has got to, `dt` of real time later. Returns simulation time. */
  private project(dt: number): number {
    const f = this.reel!, Ta = this.T, slow = this.reduced ? .3 : STEP; this.poured = this.ending ? this.poured : this.pool.pour(f, this.t0, this.poured, this.s + 1); this.pool.drag = this.s >= this.t0 ? THICK : 0;
    if (this.beat < 0) { const to = this.s + dt * approach(Ta - this.s); if (to < Ta - 1e-4) return to; this.beat = 0; this.beatAt = 0; this.since = 0; this.ui.film(0); return Ta; }
    this.beatAt += dt; const dur = (i: number) => Math.max(slow, SPIN[i] ?? slow); while (this.beatAt >= dur(this.beat)) { this.beatAt -= dur(this.beat); this.beat++; if (this.beat === SPIN.length) { this.since = 0; this.ui.film(1); } }
    if (this.beat >= SPIN.length && this.since > PLAY) this.ending = true;
    const d = dur(this.beat), x = this.beatAt / d; let e = x; if (d > .3) { const q = clamp((x - .34) / .62); e = q * q * q * (q * (q * 6 - 15) + 10); } return Ta + (this.beat + e) * STEP;
  }
  release() { if (this.phase !== 'hold') return; this.phase = 'release'; this.since = 0; this.scrub = false; this.ui.scrubber(false); this.pool.plan = null; }
  /** Turn back time, put every drop a blink early or late, and let the same rain fall again. */
  nudge() { if (this.phase !== 'hold') return; this.phase = 'replay'; this.since = 0; this.replayDir = -1; this.scrub = false; this.ui.scrubber(false); this.ui.say(this.nudged ? 'Every drop goes back to its place.' : 'The same storm again, but each drop up to a fiftieth of a second early or late.', 6); }
  touch(nx: number, ny: number, first: boolean) {
    const p = this.ren.pick(nx, ny); if (!p || this.phase === 'hang' || this.phase === 'fall') { this.lastTouch = null; return false; } const L = this.lastTouch;
    if (!first && L && Math.hypot(p[0] - L[0], p[1] - L[1]) < 0.02) return true; if (this.phase === 'replay') return true; if (this.phase === 'hold') this.release();
    this.lastTouch = p; this.pool.addDrop(p[0], p[1], this.s + 0.0004, first ? 0.045 : 0.034, first ? 34 : 15); this.rain.splash((p[0] - .5) * 1.4, first ? 1 : .35); this.bump = 1; if (this.phase === 'film' && ++this.touchedFilm === 3) this.ui.film(2);
    if (this.phase === 'storm') { this.touches++; if (this.T - this.s < 0.8) this.lateTouch = true; } return true;
  }
  look(dx: number, dy: number) { this.yawT = clamp(this.yawT - dx * 2.4, -Math.PI, Math.PI); this.pitchT = clamp(this.pitchT + dy * 1.4, -0.9, 0.5); }
  hover(x: number, y: number) { this.mx = x; this.my = y; }
  /** Drag time. u: 0 = the storm begins, 0.8 = the moment, 1 = just after. Finest control near the moment. */
  scrubAt(u: number) { if (this.phase !== 'hold') return; this.scrub = true; this.scrubTo = this.T + (u < 0.8 ? -(SPAN - .05) * ((0.8 - u) / 0.8) ** 2.6 : 0.8 * ((u - 0.8) / 0.2) ** 1.6); this.since = Math.min(this.since, 3); }
  get scrubU() { const d = this.s - this.T; return d < 0 ? 0.8 - 0.8 * (Math.min(1, -d / (SPAN - .05))) ** (1 / 2.6) : 0.8 + 0.2 * Math.min(1, d / 0.8) ** (1 / 1.6); }

  private camera(dt: number): Shot {
    const S = this.T - this.gap, ahead = this.T - this.s, up = !!this.statue && !this.drawing && (this.phase === 'hang' || (this.phase === 'storm' && S - this.s < 1.25) || (this.phase === 'fall' && ahead > .15) || ((this.phase === 'hold' || this.phase === 'replay') && ahead > .1 && ahead < 1.6));
    this.look3 += ((up ? 1 : 0) - this.look3) * damp(this.phase === 'fall' ? 1.9 : 2.6, dt); if (!this.reduced) this.orbit = this.phase === 'hang' ? this.orbit + dt : this.phase === 'storm' ? 0 : this.orbit;
    const st = this.phase, goal = st === 'film' ? ease(1 - (this.T - this.s - .2) / 1.4) * (this.ending && !this.drawing ? .6 : 1) : this.statue && !this.drawing && (st === 'storm' || st === 'hang' || st === 'fall' || up) ? (st === 'fall' && ahead < .2 ? 1 : 0) : this.drawing || st === 'hold' || st === 'replay' ? 1 : st === 'storm' ? ease(1 - (this.T - this.s - 0.25) / 1.9) : st === 'release' ? 1 - ease((this.since - 1.4) / 4) : 0;
    this.hero += (goal - this.hero) * damp(this.drawing ? 2.5 : 4, dt); if (!this.reduced) this.drift += dt * 0.045 * (1 - this.hero);
    this.yaw += (this.yawT - this.yaw) * damp(6, dt); this.pitch += (this.pitchT - this.pitch) * damp(6, dt); this.mxs += (this.mx - this.mxs) * damp(3, dt); this.mys += (this.my - this.mys) * damp(3, dt);
    if (st !== 'hold' && st !== 'hang' && st !== 'fall') { this.yawT *= Math.exp(-dt * .25); this.pitchT *= Math.exp(-dt * .25); }
    const asp = this.ren.w / this.ren.h || 1, h = ease(this.hero), sway = this.reduced ? 0 : 1, wobble = Math.sin(this.drift) * 0.75 * (1 - h);
    const el0 = 0.17 + 0.05 * Math.sin(this.drift * 1.7), elH = Math.atan2(HERO.eye[1], HERO.eye[2]), a = wobble + this.yaw, el = clamp(lerp(el0, elH, h) + this.pitch * (h > .5 ? Math.min(0, Math.sign(this.pitch)) * -1 || 0 : 1), 0.05, 1.45);
    const r = lerp(3.75, Math.hypot(HERO.eye[1], HERO.eye[2]), h), eye: V3 = [Math.sin(a) * Math.cos(el) * r, lerp(.12, 0, h) + Math.sin(el) * r, Math.cos(a) * Math.cos(el) * r];
    eye[0] += this.mxs * lerp(.16, .05, h) * sway; eye[1] += this.mys * 0.06 * sway * (1 - h);
    const heroFov = asp < 1.05 ? Math.atan(Math.tan(HERO.fov / 2) * Math.min(2.4, 1.05 / asp)) * 2 : HERO.fov, wideFov = 0.86 * (asp < 1 ? 1.25 : 1), push = st === 'hold' ? 1 - 0.045 * ease(this.since / 9) : 1;
    const g = ease(this.look3), sa = (this.reduced ? 0 : .42 * Math.sin(this.orbit * .36 - .95)) + this.yaw + this.mxs * .12 * sway, sr = 3.45 - .25 * ease(this.orbit / 9), se = .07 + .5 * this.pitch, sEye: V3 = [Math.sin(sa) * Math.cos(se) * sr, 1.45 + Math.sin(se) * sr + this.mys * .08 * sway, Math.cos(sa) * Math.cos(se) * sr];
    sEye[1] = clamp(sEye[1], .15, 4.9);
    return { eye: mix3(eye, sEye, g), at: mix3(mix3([0, 0.55, 0], HERO.at, h), [0, 1.50, 0], g), fov: lerp(lerp(wideFov, heroFov, h) * push, .84 * (asp < .8 ? 1.42 : 1), g) };
  }

  frame(dt: number) {
    this.tune(dt); dt = Math.min(dt, 0.05); this.wall += dt; this.since += dt; const enc = this.dev.createCommandEncoder(); let rate = 1, to = this.s, still = false; if (this.phase !== 'film') this.pool.drag = 0;
    switch (this.phase) {
      case 'drizzle': void this.prepare(); this.fall(this.s + 1.2, this.drawing ? 25 : 210); to = this.s + dt; if (this.solved && !this.drawing && this.since > (this.count ? 1 : 0)) this.begin(); break;
      case 'film': {
        to = this.project(dt); rate = (to - this.s) / dt; const shut = this.beat >= 0 && (SPIN[this.beat] ?? 0) < .3; // at speed, a shutter: you only ever see the water at the instants it is a picture
        const kn = Math.floor((to - this.T) / STEP + 1e-6); if (kn > this.shown && this.beat >= 0) this.rain.frame((kn + 10) % 11, Math.floor((kn + 10) / 11), Math.max(STEP, SPIN[this.beat] ?? 0)); // every picture is a note
        if (shut) { still = true; const k = kn, Tk = this.T + k * STEP; if (k > this.shown && Tk >= this.s) { this.pool.advance(enc, Tk); this.pool.render(enc); this.s = Tk; } } this.shown = kn;
        if (this.ending && this.s > this.t0 && (this.quit += dt) > 1) { this.quit = 0; this.pool.drag = 0; this.phase = 'drizzle'; this.since = 0; this.horizon = this.s; this.count++; } break;
      }
      case 'hang': to = this.s; rate = 0; if (this.since > 12 && !this.ui.busy) this.letFall(); break;
      case 'fall': rate = Math.min(.02 + .09 * this.since, .17, approach(this.T - this.s)); to = this.s + dt * rate; if (to >= this.T - 1e-4) { to = this.T; this.arrive(); } break;
      case 'storm': { const left = this.T - this.s; if (this.statue) { const S = this.T - this.gap; rate = settle(S - this.s); to = this.s + dt * rate; if (to >= S - 1e-4) { to = S; this.phase = 'hang'; this.since = 0; this.ui.hang(); } break; } rate = approach(left); to = this.s + dt * rate; if (to >= this.T - 1e-4) { to = this.T; this.arrive(); } break; }
      case 'hold': to = this.scrub ? this.s + (this.scrubTo - this.s) * damp(9, dt) : this.T + 0.0006 * Math.sin(this.since * 1.5) * Math.min(1, this.since / 2) * (this.reduced ? 0 : 1); rate = (to - this.s) / dt; this.ui.scrubPos(this.scrubU); if (this.since > this.holdFor && !this.ui.busy) this.release(); break;
      case 'release': rate = 0.012 + 0.99 * ease(this.since / 3.4) ** 2.6; to = this.s + dt * rate; if (this.since > 3.6) { this.phase = 'drizzle'; this.since = 0; this.count++; } break;
      case 'replay': {
        const back = this.replayDir < 0, end = this.T - SPAN - 0.03, left = back ? this.s - end : this.T - this.s; rate = this.replayDir * (back ? Math.min(2.6, .1 + this.since * 1.6) : Math.min(1.6, 1.6 * approach(left))); to = this.s + rate * dt;
        if (back && to <= end) { this.pool.advance(enc, end); this.s = to = end; this.pool.jitter(enc, this.nudged ? -0.02 : 0.02); this.nudged = !this.nudged; this.replayDir = 1; this.since = 0; }
        else if (!back && to >= this.T) { to = this.T; this.phase = 'hold'; this.since = 0; this.holdFor = 9; this.scrubTo = this.T; this.ui.scrubber(true, this.nudged); this.ui.say(this.nudged ? 'Same drops, a blink out of step. No picture.' : 'Every drop back on its mark.', 6); }
      }
    }
    for (let k = Math.max(1, Math.ceil(Math.abs(to - this.s) / 0.2)), a = this.s, i = 1; i <= k; i++) this.pool.advance(enc, a + (to - a) * i / k);
    this.s = to; this.rate += (rate - this.rate) * damp(18, dt);
    if (this.phase === 'storm' || this.phase === 'hang' || (this.phase === 'fall' && this.T - this.s > .1)) { this.thought = Math.min(10, this.thought + this.thinkRate * Math.min(dt, .034) * (this.phase !== 'storm' ? 1 : this.statue ? .6 : this.since < 1 ? 1.4 : 1)); const its = Math.floor(this.thought); this.thought -= its; if (its) { this.pool.think(enc, its, AIR - 0.02, this.bump); this.bump = 0; } void this.pool.peek(); this.err += (this.pool.err - this.err) * damp(8, dt); }
    const left = this.T - this.s, p = this.phase; this.storm += ((p === 'storm' ? clamp(this.since / 2.2) : p === 'hold' || p === 'replay' || p === 'film' ? 1 : 0) - this.storm) * damp(1.6, dt);
    const S = this.T - this.gap, coming = p === 'storm' || p === 'fall' || (p === 'replay' && this.replayDir > 0), eta = p === 'storm' ? this.statue ? arrival(S - this.s, settle) : arrival(left, approach) : p === 'fall' ? arrival(left, (l, t) => Math.min(.02 + .09 * (this.since + t), .17, approach(l))) : arrival(left, l => Math.min(1.6, 1.6 * approach(l)));
    this.rain.set({ rate: this.rate, density: lerp(170, 1000, this.storm), eta: coming ? eta : 1e3, cycle: this.count, skew: this.nudged ? 1 : p === 'hold' && this.err > .6 ? .8 : 0, mode: coming ? 'toward' : p === 'drizzle' ? 'rain' : p === 'replay' ? 'release' : p as 'film' | 'hang' | 'hold' | 'release' });
    this.ui.certainty(p === 'storm' || p === 'hang' ? clamp(1 - this.err) : null);
    if (!still) this.pool.render(enc); const shot = this.camera(dt), h = ease(this.hero), g = ease(this.look3);
    this.ren.draw(enc, shot, { rate: clamp(Math.abs(this.rate), 0, 1.5), s: this.s, time: this.wall, focus: lerp(lerp(3.6, 4.55, h), 2.75, g), glow: 1, storm: this.storm, punch: this.punch += ((this.phase === 'film' ? 1 : 0) - this.punch) * damp(1.5, dt), exposure: lerp(lerp(2.1, 1.12, h), 1.7, g), fade: ease(this.wall / 1.1), dim: g, vignette: lerp(.55, .42, h), bloom: .13 });
    this.dev.queue.submit([enc.finish()]);
  }
  private arrive() {
    this.phase = 'hold'; this.since = 0; this.scrub = false; this.scrubTo = this.T; this.holdFor = this.count === 0 ? 11 : 8.5; const broken = this.err > 0.6; if (broken && this.current && !this.queue.length) this.queue.unshift(this.current);
    this.ui.arrived({ n: this.count, broken, touched: this.touches > 2, late: this.lateTouch, caption: this.current?.caption, drops: this.asked }); this.ui.scrubber(this.count > 0, false);
  }
  /** Start at a level this GPU can manage, given the milliseconds it needs for one full-size round of planning. */
  suit(ms: number) { this.set(ms < 8 ? 0 : ms < 22 ? 1 : 2); this.thinkRate = clamp((ms < 8 ? 500 : 300) / (ms * this.pool.load), this.leastThought, 170); if (ms > 22) this.scale = .65; this.fit(); }
  private get leastThought() { return this.pool.level === LEVELS[0] ? 90 : 40; }
  private set(i: number) { this.pool.setLevel(LEVELS[i]); lettering.coarse = i > 0; this.grace = 1; }
  private lighten() { this.owed = false; const i = LEVELS.indexOf(this.pool.level); if (i + 1 < LEVELS.length) this.set(i + 1); }
  /** Hold the frame rate: think less, draw fewer pixels, then do coarser sums. If even that is hopeless, say so. */
  private tune(dt: number) {
    if (dt > 2 || document.hidden) { this.slow = this.frames = this.spent = 0; this.grace = 1; return; } // the page was asleep
    this.avg += (dt - this.avg) * (1 - Math.exp(-dt * 3)); const light = this.pool.level !== LEVELS[0]; this.spent += dt; if (dt > (!light ? .0215 : this.scale > .6 ? .030 : .040)) this.slow++;
    if (++this.frames < 45 && this.spent < 1.2) return; const bad = this.slow / this.frames, mean = this.spent / this.frames, much = mean > .06; this.slow = this.frames = this.spent = 0; const thinking = this.phase === 'storm' || this.phase === 'hang' || this.phase === 'fall';
    if (this.grace > 0) { this.grace--; return; } // shaders were still being built
    if (bad > .3) {
      const least = this.leastThought, bottom = this.pool.level === LEVELS[LEVELS.length - 1], still = this.phase === 'hold' || this.phase === 'replay' || (this.phase === 'film' && this.beat >= 0 && this.beat < SPIN.length); let eased = false;
      if (thinking && this.thinkRate > least) { this.thinkRate = Math.max(least, this.thinkRate * (much ? .5 : .8)); eased = true; }
      if ((!eased || much) && this.scale > (bottom ? .45 : .7)) { this.scale = Math.max(bottom ? .45 : .7, this.scale * (much ? .7 : .87)); eased = true; }
      if ((!eased || much) && !bottom) { if (still) this.owed = true; else this.lighten(); eased = true; } // not while a picture is up: it would blur before your eyes
      this.over = mean > .15 && bottom || !eased && mean > .05 ? this.over + 1 : 0; if (this.over === 2) this.ui.struggling();
    } else { this.over = 0; if (bad < .03 && (!light || mean < .02)) { if (this.scale < 1) this.scale = Math.min(1, this.scale * 1.04); else if (thinking) this.thinkRate = Math.min(170, this.thinkRate * 1.1); } } this.fit();
  }
  get stats() { return { fps: 1 / this.avg, scale: this.scale, think: this.thinkRate, w: this.ren.w, h: this.ren.h, err: this.err, level: LEVELS.indexOf(this.pool.level), phase: this.phase, s: this.s, T: this.T }; }
  fit() { const d = Math.min(devicePixelRatio, 2) * this.scale, cap = Math.min(1, Math.sqrt(4.2e6 / (innerWidth * innerHeight * d * d))); this.ren.resize(Math.round(innerWidth * d * cap), Math.round(innerHeight * d * cap)); }
}

async function boot() {
  const ui = new Ui(), fail = (why: string) => { console.warn(why); ui.fallback(); }; countMinutes(); if (!navigator.gpu) return fail('no WebGPU');
  const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null); if (!ad || ad.limits.maxStorageBuffersPerShaderStage < 8) return fail('no suitable GPU');
  const dev = await ad.requestDevice().catch(() => null); if (!dev) return fail('no device');
  dev.onuncapturederror = e => console.error('GPU', e.error.message);
  const pool = new Pool(dev), ms = await pool.gauge(), ren = new Renderer(dev, document.querySelector<HTMLCanvasElement>('#c')!, pool), piece = new Piece(dev, pool, ren, new Rain(), ui); piece.suit(ms); ui.bind(piece); addEventListener('resize', () => piece.fit());
  void dev.lost.then(i => { piece.paused = true; if (i.reason !== 'destroyed') fail('device lost: ' + i.message); });
  let last = performance.now(); const loop = (t: number) => { const dt = (t - last) / 1000; last = t; if (!piece.paused) piece.frame(Math.max(0.001, dt)); requestAnimationFrame(loop); }; requestAnimationFrame(loop); Object.assign(window, { piece, gauged: ms, acts: { FILM, statuePicture } });
}
void boot();
