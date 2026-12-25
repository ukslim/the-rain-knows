import { RainSynth } from './rainsynth';
declare const sampleRate: number; declare function registerProcessor(n: string, c: unknown): void;
declare class AudioWorkletProcessor { port: MessagePort }
class P extends AudioWorkletProcessor {
  s = new RainSynth(sampleRate);
  constructor() { super(); this.port.onmessage = e => { const d = e.data; if (d.gap) this.s.frame(d.k, d.loop, d.gap); else if (d.splash) this.s.splash(d.splash, d.pan); else Object.assign(this.s.goal, d); }; }
  process(_: Float32Array[][], out: Float32Array[][]) { this.s.render(out[0][0], out[0][1], out[1][0], out[1][1]); return true; }
}
registerProcessor('rain', P);
