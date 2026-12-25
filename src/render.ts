import { CAP } from './phys'; import type { Pool } from './pool';
import scene from './scene.wgsl?raw'; import view from './view.wgsl?raw'; import dropsSrc from './drops.wgsl?raw'; import post from './post.wgsl?raw';
export type V3 = [number, number, number];
export interface Shot { eye: V3; at: V3; fov: number; roll?: number }
export interface Look { rate: number; s: number; time: number; focus: number; glow: number; storm: number; exposure: number; fade: number; dim: number; punch: number; vignette: number; bloom: number }
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export class Renderer {
  private ctx: GPUCanvasContext; private fmt: GPUTextureFormat; private uni: GPUBuffer; private pu: GPUBuffer; private samp: GPUSampler;
  private viewP: GPURenderPipeline; private dropP: GPURenderPipeline; private downP: GPURenderPipeline; private upP: GPURenderPipeline; private finP: GPURenderPipeline; private aaP: GPURenderPipeline;
  private viewBG!: GPUBindGroup; private dropBG!: GPUBindGroup; private hdr!: GPUTexture; private raw!: GPUTexture; private aaBG!: GPUBindGroup; private mips: GPUTexture[] = []; private downBG: GPUBindGroup[] = []; private upBG: GPUBindGroup[] = []; private finBG!: GPUBindGroup;
  w = 0; h = 0; basis = { eye: [0, 0, 0] as V3, r: [1, 0, 0] as V3, u: [0, 1, 0] as V3, f: [0, 0, -1] as V3, fov: 1, aspect: 1 };
  constructor(private dev: GPUDevice, private canvas: HTMLCanvasElement, private pool: Pool) {
    this.ctx = canvas.getContext('webgpu')!; this.fmt = navigator.gpu.getPreferredCanvasFormat(); this.ctx.configure({ device: dev, format: this.fmt, alphaMode: 'opaque' });
    this.uni = dev.createBuffer({ size: 112, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); this.pu = dev.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.samp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
    const vm = dev.createShaderModule({ label: 'view', code: scene + view }), dm = dev.createShaderModule({ label: 'drops', code: scene + dropsSrc }), pm = dev.createShaderModule({ label: 'post', code: post });
    const one = (m: GPUShaderModule, e: string, format: GPUTextureFormat, blend?: GPUBlendState, topology: GPUPrimitiveTopology = 'triangle-list') => dev.createRenderPipeline({ layout: 'auto', vertex: { module: m }, fragment: { module: m, entryPoint: e, targets: [{ format, blend }] }, primitive: { topology } });
    const over: GPUBlendState = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
    this.viewP = one(vm, 'fs', 'rgba16float'); this.dropP = one(dm, 'fs', 'rgba16float', over, 'triangle-strip');
    this.downP = one(pm, 'down', 'rgba16float'); this.aaP = one(pm, 'smoothed', 'rgba16float'); this.upP = one(pm, 'up', 'rgba16float', { color: { srcFactor: 'constant', dstFactor: 'one-minus-constant' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } }); this.finP = one(pm, 'fin', this.fmt);
  }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h; const d = this.dev;
    this.hdr?.destroy(); this.raw?.destroy(); this.mips.forEach(t => t.destroy()); const tex = (w: number, h: number) => d.createTexture({ size: [Math.max(1, w), Math.max(1, h)], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.hdr = tex(w, h); this.raw = tex(w, h); this.mips = Array.from({ length: 6 }, (_, i) => tex(w >> (i + 1), h >> (i + 1)));
    const base = [{ binding: 0, resource: { buffer: this.uni } }, { binding: 1, resource: this.pool.surf.createView() }, { binding: 2, resource: this.pool.caustic.createView() }, { binding: 3, resource: this.samp }];
    this.viewBG = d.createBindGroup({ layout: this.viewP.getBindGroupLayout(0), entries: base }); this.dropBG = d.createBindGroup({ layout: this.dropP.getBindGroupLayout(0), entries: [...base, { binding: 4, resource: { buffer: this.pool.drops } }] });
    const src = [this.hdr, ...this.mips], bg = (p: GPURenderPipeline, t: GPUTexture) => d.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: t.createView() }, { binding: 2, resource: this.samp }] });
    this.aaBG = bg(this.aaP, this.raw); this.downBG = this.mips.map((_, i) => bg(this.downP, src[i])); this.upBG = this.mips.slice(1).map(t => bg(this.upP, t));
    this.finBG = d.createBindGroup({ layout: this.finP.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.hdr.createView() }, { binding: 1, resource: this.mips[0].createView() }, { binding: 2, resource: this.samp }, { binding: 3, resource: { buffer: this.pu } }] });
  }
  /** Where does the pointer (ndc) meet the water? pool coords 0..1, or null. */
  pick(nx: number, ny: number): [number, number] | null {
    const b = this.basis, d = [0, 1, 2].map(i => b.f[i] + b.fov * (nx * b.aspect * b.r[i] + ny * b.u[i])); if (d[1] >= 0) return null; const t = -b.eye[1] / d[1];
    const x = (b.eye[0] + d[0] * t) / 2.4 + 0.5, y = (b.eye[2] + d[2] * t) / 2.4 + 0.5; return x > 0 && x < 1 && y > 0 && y < 1 ? [x, y] : null;
  }
  /** Which bit of the pool floor does the pointer appear to rest on, through still water? 0..1, may fall outside. */
  pickFloor(nx: number, ny: number): [number, number] | null {
    const b = this.basis, d = norm([0, 1, 2].map(i => b.f[i] + b.fov * (nx * b.aspect * b.r[i] + ny * b.u[i])) as V3); if (d[1] >= 0) return null; const t = -b.eye[1] / d[1], q = 1 / 1.333, k = -Math.sqrt(1 - q * q * (1 - d[1] * d[1]));
    return [(b.eye[0] + d[0] * t + d[0] * q / -k * 1.2) / 2.4 + .5, (b.eye[2] + d[2] * t + d[2] * q / -k * 1.2) / 2.4 + .5];
  }
  draw(enc: GPUCommandEncoder, shot: Shot, k: Look) {
    const f = norm(sub(shot.at, shot.eye)); let r = norm(cross(f, Math.abs(f[1]) > 0.9995 ? [0, 0, -1] : [0, 1, 0])), u = cross(r, f); const fov = Math.tan(shot.fov / 2), aspect = this.w / this.h;
    if (shot.roll) { const c = Math.cos(shot.roll), s = Math.sin(shot.roll), r0 = r; r = r0.map((v, i) => v * c + u[i] * s) as V3; u = u.map((v, i) => v * c - r0[i] * s) as V3; }
    this.basis = { eye: shot.eye, r, u, f, fov, aspect };
    this.dev.queue.writeBuffer(this.uni, 0, new Float32Array([...shot.eye, fov, ...r, aspect, ...u, k.time, ...f, k.rate, this.w, this.h, k.s, k.focus, k.glow, k.storm, k.dim, k.punch]));
    this.dev.queue.writeBuffer(this.pu, 0, new Float32Array([k.exposure, k.bloom, k.vignette, k.time % 10, k.fade, 0, this.w, this.h]));
    const pass = (t: GPUTextureView, p: GPURenderPipeline, bg: GPUBindGroup, load = false, bc?: number) => { const r = enc.beginRenderPass({ colorAttachments: [{ view: t, loadOp: load ? 'load' : 'clear', storeOp: 'store' }] }); r.setPipeline(p); r.setBindGroup(0, bg); if (bc) r.setBlendConstant([bc, bc, bc, bc]); r.draw(3); return r; };
    pass(this.raw.createView(), this.viewP, this.viewBG).end(); const m = pass(this.hdr.createView(), this.aaP, this.aaBG); m.setPipeline(this.dropP); m.setBindGroup(0, this.dropBG); const n = this.pool.inUse(), from = this.pool.head - n; if (from < 0) { m.draw(4, -from * 7, 0, (from + CAP) * 7); m.draw(4, this.pool.head * 7); } else m.draw(4, n * 7, 0, from * 7); m.end();
    this.mips.forEach((t, i) => pass(t.createView(), this.downP, this.downBG[i]).end());
    for (let i = this.mips.length - 2; i >= 0; i--) pass(this.mips[i].createView(), this.upP, this.upBG[i], true, 0.55).end();
    pass(this.ctx.getCurrentTexture().createView(), this.finP, this.finBG).end();
  }
}
