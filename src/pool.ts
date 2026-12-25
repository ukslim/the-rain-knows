/** The living pool: spectral water, the drop ring, and the planner that conspires with the rain. */
import { CAP, FALL, L, LEVELS, M, REFR, buildModes, type Level, type Modes } from './phys'; import { statueGap, type Film, type Statue } from './acts';
import poolSrc from './pool.wgsl?raw';
import synthSrc from './synth.wgsl?raw';
import causticSrc from './caustic.wgsl?raw';

export interface Plan { gap: number; T: number; lo: number; count: number; start: number }
const DS = 8; // floats per drop
export class Pool {
  modes: Modes = buildModes();
  drops: GPUBuffer; state: GPUBuffer; surf: GPUTexture; caustic: GPUTexture;
  s = 0;                       // simulation time held in `state`
  head = 0;                    // next free ring slot
  plan: Plan | null = null;
  budget = 300;
  drag = 0;                    // extra damping, 1/s: thick water forgets quickly, which is what lets it show a film
  err = 1; iters = 0; private reading = false;
  private bufs: Record<string, GPUBuffer> = {};
  private pipes: Record<string, GPUComputePipeline> = {};
  private uni: GPUBuffer; private ustage = 0; private poolBG: GPUBindGroup; private synBG: GPUBindGroup;
  private mPipe: GPURenderPipeline; private mBG: GPUBindGroup[] = []; private zero = new Uint32Array(1);
  private typical = 0.0052;
  static readonly CAUSTIC = 1024;
  level: Level = LEVELS[0]; private levels = new Map<Level, { scatter: GPUComputePipeline; rows: GPUComputePipeline; cols: GPUComputePipeline; sun: GPURenderPipeline; bg: GPUBindGroup }>(); private make!: (l: Level) => { scatter: GPUComputePipeline; rows: GPUComputePipeline; cols: GPUComputePipeline; sun: GPURenderPipeline; bg: GPUBindGroup };
  private nPair = 0; private nDiag = 0; private when = new Float64Array(CAP).fill(-1e9); // when each drop in the ring lands, near enough to know which can be seen

  constructor(private dev: GPUDevice) {
    const K = this.modes.count, S = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
    const buf = (n: string, size: number, usage = S) => (this.bufs[n] = dev.createBuffer({ label: n, size, usage }));
    const modes = buf('modes', K * 32); const a = new ArrayBuffer(K * 32), f = new Float32Array(a), i = new Uint32Array(a), q = this.modes;
    for (let j = 0; j < K; j++) { i[j * 8] = q.m[j]; i[j * 8 + 1] = q.n[j]; f.set([q.w[j], q.gam[j], q.g[j], q.k2[j], q.W2[j], 0], j * 8 + 2); }
    dev.queue.writeBuffer(modes, 0, a);
    this.drops = buf('drops', CAP * DS * 4); this.state = buf('state', K * 8);
    buf('goal', K * 8); buf('resid', K * 4); buf('tab', M * CAP * 16); buf('adam', CAP * 48); buf('ctl', 32 + 16384);
    this.uni = dev.createBuffer({ size: 256 * 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const names = ['modes', 'drops', 'state', 'goal', 'resid', 'tab', 'adam', 'ctl'];
    const bgl = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: 4, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 64 } },
      ...names.map((n, k) => ({ binding: k + 1, visibility: 4, buffer: { type: (n === 'modes' ? 'read-only-storage' : 'storage') as GPUBufferBindingType } }))] });
    this.poolBG = dev.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: { buffer: this.uni, size: 64 } }, ...names.map((n, k) => ({ binding: k + 1, resource: { buffer: this.bufs[n] } }))] });
    const mod = dev.createShaderModule({ code: poolSrc }), lay = dev.createPipelineLayout({ bindGroupLayouts: [bgl] });
    for (const e of ['findHits', 'evolve', 'tables', 'predict', 'measure', 'descend', 'jitter', 'cancel']) this.pipes[e] = dev.createComputePipeline({ layout: lay, compute: { module: mod, entryPoint: e } });
    // synthesis
    this.surf = dev.createTexture({ size: [512, 512], format: 'rgba16float', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
    buf('grid', M * M * 4); buf('tmp', 512 * M * 8); buf('cs', 512 * M * 8);
    const sb = ['modes', 'state', 'grid', 'tmp', 'cs'];
    const sl = dev.createBindGroupLayout({ entries: [...sb.map((_, k) => ({ binding: k, visibility: 4, buffer: { type: (k < 2 ? 'read-only-storage' : 'storage') as GPUBufferBindingType } })), { binding: 5, visibility: 4, storageTexture: { format: 'rgba16float' as GPUTextureFormat } }] });
    this.synBG = dev.createBindGroup({ layout: sl, entries: [...sb.map((n, k) => ({ binding: k, resource: { buffer: this.bufs[n] } })), { binding: 5, resource: this.surf.createView() }] });
    const sm = dev.createShaderModule({ code: synthSrc }), sp = dev.createPipelineLayout({ bindGroupLayouts: [sl] });
    this.pipes.init = dev.createComputePipeline({ layout: sp, compute: { module: sm, entryPoint: 'init' } });
    const enc = dev.createCommandEncoder(), p = enc.beginComputePass(); p.setBindGroup(0, this.synBG); p.setPipeline(this.pipes.init); p.dispatchWorkgroups(512 * M / 64); p.end(); dev.queue.submit([enc.finish()]);
    // caustic
    const C = Pool.CAUSTIC;
    this.caustic = dev.createTexture({ size: [C, C], mipLevelCount: 6, format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
    const cm = dev.createShaderModule({ code: causticSrc }), add = { srcFactor: 'one', dstFactor: 'one', operation: 'add' } as GPUBlendComponent;
    const sun = (l: Level) => dev.createRenderPipeline({ layout: 'auto', vertex: { module: cm, entryPoint: 'vs', constants: { STEP: l.step, COLOURS: l.colours ? 1 : 0 } }, fragment: { module: cm, entryPoint: 'fs', targets: [{ format: 'rgba16float', blend: { color: add, alpha: add } }] }, primitive: { topology: 'triangle-list' } });
    this.mPipe = dev.createRenderPipeline({ layout: 'auto', vertex: { module: cm, entryPoint: 'full' }, fragment: { module: cm, entryPoint: 'half', targets: [{ format: 'rgba16float' }] } }); const ms = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    for (let i = 1; i < 6; i++) this.mBG.push(dev.createBindGroup({ layout: this.mPipe.getBindGroupLayout(0), entries: [{ binding: 1, resource: this.caustic.createView({ baseMipLevel: i - 1, mipLevelCount: 1 }) }, { binding: 2, resource: ms }] }));
    this.make = l => { const wave = (e: string) => dev.createComputePipeline({ layout: sp, compute: { module: sm, entryPoint: e, constants: { BAND: l.band } } }), s = sun(l); return { scatter: wave('scatter'), rows: wave('rows'), cols: wave('cols'), sun: s, bg: dev.createBindGroup({ layout: s.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.surf.createView() }] }) }; };
    this.setLevel(LEVELS[0]);
  }
  /** Change how fine the water is. Waves are independent of each other, so the short ones can simply stop, at any moment. */
  setLevel(l: Level) {
    const q = this.modes, b = l.band ** 2, all = q.pairs * 2, inside = (j: number) => q.m[j] ** 2 + q.n[j] ** 2 < b; this.level = l; if (!this.levels.has(l)) this.levels.set(l, this.make(l));
    let p = 0, d = 0; while (p < q.pairs && inside(p * 2)) p++; while (all + d < q.count && inside(all + d)) d++; this.nPair = p; this.nDiag = d;
    const hush = (from: number, to: number) => { if (to > from) this.dev.queue.writeBuffer(this.state, from * 8, new Float32Array((to - from) * 2)); }; hush(p * 2, all); hush(all + d, q.count);
  }
  /** Work in one round of planning now, compared with the full version. */
  get load() { return (this.nPair * 2 + this.nDiag) / this.modes.count * this.level.drops / LEVELS[0].drops; }
  /** Is wave j part of the water at this level? */
  private live(j: number) { const all = this.modes.pairs * 2; return j < all ? j < this.nPair * 2 : j < all + this.nDiag; }
  /** Milliseconds this GPU needs for one round of planning at full size, measured on a small storm that never falls. */
  async gauge(): Promise<number> {
    const n = 1024, a = new Float32Array(n * DS), done = () => this.dev.queue.onSubmittedWorkDone(), plan = this.plan; for (let i = 0; i < n; i++) a.set([Math.random(), Math.random(), 2 + Math.random(), .3, .02, .001, 0, 1], i * DS);
    this.dev.queue.writeBuffer(this.drops, 0, a); this.plan = { gap: 0, T: 4, lo: 0, count: n, start: 1 }; const go = async (its: number) => { const t = performance.now(), e = this.dev.createCommandEncoder(); this.think(e, its, 0); this.dev.queue.submit([e.finish()]); await done(); return performance.now() - t; };
    await go(1); let best = 1e9; for (let i = 0, t0 = performance.now(); i < 4 && performance.now() - t0 < 700; i++) best = Math.min(best, await go(2) / 2);
    this.dev.queue.writeBuffer(this.drops, 0, new Float32Array(n * DS)); this.plan = plan; this.iters = 0; return best * 4500 / n;
  }
  /** How many of the newest slots in the ring hold a drop that is still in the air or splashing. */
  inUse() { let k = CAP; while (k && this.when[(this.head - k + CAP) % CAP] < this.s - .5) k--; return k; }

  /** strength of one drop's ripples, measured as the picture contrast it can cause */
  private norm(tau: number, r: number) {
    const q = this.modes; let s = 0;
    for (let j = 0; j < q.count; j += 3) { const v = REFR * q.k2[j] * q.g[j] * Math.sin(q.w[j] * tau) * Math.exp(-q.gam[j] * tau - 0.5 * r * r * q.k2[j]); s += v * v * q.W2[j] * q.W2[j]; }
    return Math.sqrt(s * 3);
  }
  private refNorm = 0; private table: { band: number; span: number; rms: Float32Array; nt: Float32Array; mean: number } | null = null;
  private write(slot: number, d: number[]) { this.dev.queue.writeBuffer(this.drops, (slot % CAP) * DS * 4, new Float32Array(d)); }
  /** One free drop. x,y in 0..1, strength 1 = an ordinary raindrop. Returns its slot. */
  addDrop(x: number, y: number, t: number, r = 0.02, strength = 1) {
    this.refNorm ||= this.norm(0.12, 0.02);
    const slot = this.head; this.head = (this.head + 1) % CAP;
    this.write(slot, [x, y, t, 1, r, this.typical * 1.7 * strength / this.refNorm, Math.random(), 2]); this.when[slot] = t;
    if (this.plan && t < this.plan.T) this.plan.count = Math.max(this.plan.count, ((slot - this.plan.lo + CAP) % CAP) + 1);
    return slot;
  }
  /** Conspire: choose `n` drops landing in (start, T) whose ripples add up to surface F at time T. */
  conspire(F: Float32Array, start: number, T: number, n = 4500, statue: Statue | null = null, rnd: () => number = Math.random) {
    const q = this.modes, K = q.count, span = Math.round((T - start) * 1e4) / 1e4, tb = 48, rb = 6, R0 = 0.014, R1 = 0.035;
    const goal = new Float32Array(K * 2), tauOf = (u: number) => 0.05 + (span - 0.05) * u ** 1.5;
    let bn = 0; for (let j = 0; j < K; j++) { if (!this.live(j)) continue; const h = -F[q.n[j] * M + q.m[j]]; goal[j * 2] = h; bn += (REFR * q.k2[j] * h) ** 2 * q.W2[j]; }
    if (this.table?.span !== span || this.table.band !== this.level.band) { // how loudly each kind of drop speaks to each wave; same for every storm of this length
      const rms = new Float32Array(K), nt = new Float32Array(tb * rb), col = new Float32Array(K); let mean = 0;
      for (let a = 0; a < tb; a++) for (let b = 0; b < rb; b++) {
        const tau = tauOf((a + 0.5) / tb), r = R0 * (R1 / R0) ** ((b + 0.5) / rb); let s = 0;
        for (let j = 0; j < K; j++) { if (!this.live(j)) continue; const v = REFR * q.k2[j] * q.g[j] * Math.sin(q.w[j] * tau) * Math.exp(-q.gam[j] * tau - 0.5 * r * r * q.k2[j]); col[j] = v * v * q.W2[j] * q.W2[j]; s += col[j]; }
        nt[a * rb + b] = Math.sqrt(s); for (let j = 0; j < K; j++) rms[j] += col[j] / s;
      }
      for (let j = 0; j < K; j++) { rms[j] = Math.sqrt(rms[j]); mean += rms[j] / (this.nPair * 2 + this.nDiag); } this.table = { band: this.level.band, span, rms, nt, mean };
    }
    const { rms, nt, mean } = this.table!;
    let W = 0; for (let j = 0; j < K; j++) { if (!this.live(j)) continue; const w = Math.min(mean / rms[j], 1e3) * q.W2[j] * q.k2[j] ** 2; goal[j * 2 + 1] = w; W += w * goal[j * 2] ** 2; }
    for (let j = 0; j < K; j++) goal[j * 2 + 1] /= W;
    const sc = Math.sqrt(bn / n) * 3; this.typical = this.typical * 0.5 + sc / 3 * 0.5;
    const ns = statue?.n ?? 0, gap = statue ? statueGap(statue) : 0, home = new Float32Array(CAP * 4), arr = new Float32Array(n * DS), lo = this.head;
    for (let i = 0; i < ns; i++) { // the sculpture: every drop starts exactly on its surface, and may stray 3 mm
      const s = statue!, t = T - gap + s.h[i] / FALL, u = ((T - t - 0.05) / (span - 0.05)) ** (1 / 1.5), ur = rnd(), a = Math.min(tb - 1, u * tb | 0), b = Math.min(rb - 1, ur * rb | 0), slot = (lo + i) % CAP;
      arr.set([s.x[i], s.y[i], t, 0.55, R0 * (R1 / R0) ** ur, sc / nt[a * rb + b], s.seed[i], 1.1 + .3 * s.tone[i]], i * DS); home.set([s.x[i], s.y[i], t, .003], slot * 4);
    }
    const u0 = Math.max(0, (gap - .05) / (span - .05)) ** (1 / 1.5);
    for (let i = ns; i < n; i++) {
      const ut = u0 + (1 - u0) * (i - ns + rnd()) / (n - ns), ur = rnd(), a = Math.min(tb - 1, ut * tb | 0), b = Math.min(rb - 1, ur * rb | 0);
      arr.set([0.01 + 0.98 * rnd(), 0.01 + 0.98 * rnd(), T - tauOf(ut), 0.3, R0 * (R1 / R0) ** ur, sc / nt[a * rb + b], rnd(), 1], i * DS);
    }
    for (let i = 0; i < n; i++) this.when[(lo + i) % CAP] = T;
    const first = Math.min(n, CAP - lo);
    this.dev.queue.writeBuffer(this.drops, lo * DS * 4, arr, 0, first * DS); if (first < n) this.dev.queue.writeBuffer(this.drops, 0, arr, first * DS);
    this.head = (lo + n) % CAP;
    this.dev.queue.writeBuffer(this.bufs.goal, 0, goal); this.dev.queue.writeBuffer(this.bufs.adam, 0, new Float32Array(CAP * 8)); this.dev.queue.writeBuffer(this.bufs.adam, CAP * 32, home);
    this.dev.queue.writeBuffer(this.bufs.ctl, 0, new Float32Array([0, 1, 1, 1, 0, 0, 0, 0]));
    this.plan = { gap, T, lo, count: n, start }; this.err = 1; this.iters = 0; return this.plan;
  }
  /** Queue the drops of a looping film that land before `until`; returns how many loops-and-drops have been queued so far. */
  pour(f: Film, t0: number, from: number, until: number) {
    const out: number[] = []; let i = from; for (;; i++) { const t = t0 + Math.floor(i / f.n) * f.P + f.t[i % f.n]; if (t >= until || out.length >= 4096 * DS) break; const k = i % f.n; out.push(f.x[k], f.y[k], t, 1, f.r[k], f.amp[k], (i * .61803) % 1, 1.8); }
    const m = out.length / DS; if (!m) return i; const a = new Float32Array(out), first = Math.min(m, CAP - this.head); this.dev.queue.writeBuffer(this.drops, this.head * DS * 4, a, 0, first * DS); if (first < m) this.dev.queue.writeBuffer(this.drops, 0, a, first * DS); for (let k = 0; k < m; k++) this.when[(this.head + k) % CAP] = out[k * DS + 2]; this.head = (this.head + m) % CAP; return i;
  }
  /** Tell free drops that are still pending they belong to the plan's bookkeeping too. */
  includeFrom(slot: number) { if (this.plan) { this.plan.count += (this.plan.lo - slot + CAP) % CAP; this.plan.lo = slot; } }

  private u(s0: number, s1: number, lead: number, bump = 0) {
    const a = new ArrayBuffer(64), f = new Float32Array(a), i = new Uint32Array(a), p = this.plan;
    f.set([s0, s1, p?.T ?? 0, lead]); i[4] = p?.lo ?? 0; i[5] = p?.count ?? 0; i[6] = this.nPair * 2 + this.nDiag; f[7] = s1 >= s0 ? 1 : -1; f[8] = this.budget; f[9] = bump; f[10] = 1e-4; i[11] = this.nPair; i[14] = this.modes.pairs * 2; f[12] = this.drag; f[13] = p?.gap ?? 0;
    const o = (this.ustage = (this.ustage + 1) % 64) * 256; this.dev.queue.writeBuffer(this.uni, o, a); return [o];
  }
  /** Advance (or rewind) the water to time s1. */
  advance(enc: GPUCommandEncoder, s1: number) {
    if (s1 !== this.s) {
      const o = this.u(this.s, s1, 0), K = Math.ceil((this.nPair * 2 + this.nDiag) / 64);
      enc.clearBuffer(this.bufs.ctl, 16, 4);
      const p = enc.beginComputePass(); p.setBindGroup(0, this.poolBG, o);
      p.setPipeline(this.pipes.findHits); p.dispatchWorkgroups(CAP / 64); p.setPipeline(this.pipes.evolve); p.dispatchWorkgroups(K); p.end(); this.s = s1;
    }
  }
  /** A few steps of planning against the water as it is right now, including anything the visitor did to it. */
  think(enc: GPUCommandEncoder, its: number, lead: number, bump = 0) {
    if (!this.plan) return; const o = this.u(this.s, this.s, lead, bump), K = Math.ceil((this.nPair + this.nDiag) / 64), n = this.plan.count;
    const p = enc.beginComputePass(); p.setBindGroup(0, this.poolBG, o);
    for (let i = 0; i < its; i++) {
      p.setPipeline(this.pipes.tables); p.dispatchWorkgroups(Math.ceil(n / 64)); p.setPipeline(this.pipes.predict); p.dispatchWorkgroups(K);
      p.setPipeline(this.pipes.measure); p.dispatchWorkgroups(1); p.setPipeline(this.pipes.descend); p.dispatchWorkgroups(n);
    }
    p.end(); this.iters += its;
  }
  cancel(enc: GPUCommandEncoder, lead: number) { const o = this.u(this.s, this.s, lead), p = enc.beginComputePass(); p.setBindGroup(0, this.poolBG, o); p.setPipeline(this.pipes.cancel); p.dispatchWorkgroups(CAP / 64); p.end(); }
  /** Plan around everything in the ring, whatever it belongs to. */
  widen() { if (this.plan) { this.plan.count = CAP; } }
  /** Knock every planned drop up to `amount` seconds off its mark (repeatable: the opposite sign restores it). */
  jitter(enc: GPUCommandEncoder, amount: number) {
    const o = this.u(this.s, this.s, 0, amount), p = enc.beginComputePass(); p.setBindGroup(0, this.poolBG, o); p.setPipeline(this.pipes.jitter); p.dispatchWorkgroups(CAP / 64); p.end();
  }
  render(enc: GPUCommandEncoder) {
    const l = this.levels.get(this.level)!, cells = Math.floor(510 / this.level.step) + 1, p = enc.beginComputePass(); p.setBindGroup(0, this.synBG); p.setPipeline(l.scatter); p.dispatchWorkgroups(Math.ceil(this.modes.count / 64));
    p.setPipeline(l.rows); p.dispatchWorkgroups(64, Math.ceil(this.level.band / 8)); p.setPipeline(l.cols); p.dispatchWorkgroups(64, 64); p.end();
    const r = enc.beginRenderPass({ colorAttachments: [{ view: this.caustic.createView({ baseMipLevel: 0, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
    r.setPipeline(l.sun); r.setBindGroup(0, l.bg); r.draw(cells * cells * 6, this.level.colours ? 3 : 1); r.end();
    this.mBG.forEach((bg, i) => { const m = enc.beginRenderPass({ colorAttachments: [{ view: this.caustic.createView({ baseMipLevel: i + 1, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store' }] }); m.setPipeline(this.mPipe); m.setBindGroup(0, bg); m.draw(3); m.end(); });
  }
  /** Asynchronously refresh `err`, the picture's current predicted relative error. */
  async peek() {
    if (this.reading) return; this.reading = true;
    try { const v = new Float32Array(await this.read('ctl')); this.err = v[2]; } catch { /* device lost */ } finally { this.reading = false; }
  }
  async read(name: string): Promise<ArrayBuffer> {
    const b = this.bufs[name], r = this.dev.createBuffer({ size: b.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const e = this.dev.createCommandEncoder(); e.copyBufferToBuffer(b, 0, r, 0, b.size); this.dev.queue.submit([e.finish()]);
    await r.mapAsync(GPUMapMode.READ); const o = r.getMappedRange().slice(0); r.destroy(); return o;
  }
}
