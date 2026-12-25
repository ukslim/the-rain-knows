/** Rain you can bend. All sound is synthesised in the worklet; nothing is sampled. */
import url from './rain.worklet.ts?worker&url'; import type { Weather } from './rainsynth';
export class Rain {
  static GAIN = 2.2; static WET = .9; ctx: AudioContext | null = null; private node: AudioWorkletNode | null = null; private master: GainNode | null = null; muted = false; private starting = false;
  async start() {
    if (this.ctx) { await this.ctx.resume(); return; } if (this.starting) return; this.starting = true;
    const c = new AudioContext({ latencyHint: 'interactive' }); await c.audioWorklet.addModule(url);
    const n = this.node = new AudioWorkletNode(c, 'rain', { numberOfInputs: 0, outputChannelCount: [2, 2], numberOfOutputs: 2 });
    this.master = c.createGain(); this.master.gain.value = 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    const rev = c.createConvolver(); rev.buffer = Rain.chamber(c); const wet = c.createGain(); wet.gain.value = Rain.WET;
    n.connect(this.master, 0); n.connect(rev, 1); rev.connect(wet).connect(this.master); this.master.connect(comp).connect(c.destination);
    this.master.gain.setTargetAtTime(this.muted ? 0 : Rain.GAIN, c.currentTime, 0.8); this.ctx = c; await c.resume();
  }
  /** Impulse response of a concrete room, about 9 m across: a few hard early reflections, then a dark 3.5 s tail. */
  static chamber(c: BaseAudioContext) {
    const len = Math.floor(c.sampleRate * 4), b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / c.sampleRate, a = Math.min(0.95, 0.04 + t * 0.3); lp += (Math.random() * 2 - 1 - lp) * (1 - a); d[i] = lp * Math.exp(-t * 1.75) * Math.min(1, t * 60) * 0.35; }
      for (const [ms, g] of [[13, .5], [21, .4], [27, .36], [34, .3], [47, .22]]) { const k = Math.floor((ms + ch * 2.3) / 1000 * c.sampleRate); d[k] += g * 0.6; d[k + 1] -= g * 0.25; }
    }
    return b;
  }
  set(p: Weather) { this.node?.port.postMessage(p); }
  splash(pan: number, size: number) { this.node?.port.postMessage({ splash: size, pan }); }
  /** The film shows picture k of 11, for `gap` seconds. */
  frame(k: number, loop: number, gap: number) { this.node?.port.postMessage({ k, loop, gap }); }
  mute(m: boolean) { this.muted = m; if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : Rain.GAIN, this.ctx.currentTime, 0.15); }
}
