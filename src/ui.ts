import { FILM, statuePicture, type Piece } from './main'; import { compose, strokesPicture, videoPicture } from './pictures';
import { countOnce } from './analytics';
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const wait = (s: number) => new Promise(r => setTimeout(r, s * 1000));
export class Ui {
  private p!: Piece; private sayEl = $('#say'); private bar = $('#bar'); private time = $('#time'); private range = $<HTMLInputElement>('#time input'); private sure = $('#sure'); private snd = $('#snd');
  private sayId = 0; private mode: null | 'write' | 'draw' | 'face' = null; private stream: MediaStream | null = null; private strokes: [number, number][][] = []; private px: [number, number][][] = []; private scrubbing = false; private known = false; private soundTouched = false;
  /** Someone is in the middle of something: don't move on. */
  get busy(): boolean { return this.scrubbing || !$('#why').hidden || this.mode === 'write'; }
  async say(t: string, secs = 5) { const id = ++this.sayId; if (this.sayEl.classList.contains('on')) { this.sayEl.classList.remove('on'); await wait(.7); if (id !== this.sayId) return; } this.sayEl.textContent = t; this.sayEl.classList.add('on'); await wait(secs); if (id === this.sayId) this.sayEl.classList.remove('on'); }
  hush() { this.sayId++; this.sayEl.classList.remove('on'); }
  film(k: number) { $('#again [data-act=film]').hidden = false; if (k === 0) { this.sayId++; void this.say('California, 1878. A horse, photographed eleven times.', 4.2); setTimeout(() => { if (this.p.phase === 'film') void this.say('The rain has learned all eleven.', 4); }, 6200); } if (k === 1) setTimeout(() => { if (this.p.phase === 'film') void this.say('Touch the water. Try to stop her.', 5); }, 2600); if (k === 2) void this.say('She runs straight through it.', 4); }
  hang() { $('#again [data-act=statue]').hidden = false; const id = this.sayId; setTimeout(() => { if (id === this.sayId && this.p.phase === 'hang') void this.say('The next picture, on its way down.', 4.2); }, 2200); setTimeout(() => { if (this.p.phase === 'hang') void this.say('Drag to walk around him.', 3.6); }, 7600); }
  storm(n: number) { if (n === 3) void this.say('Touch the water. Try to stop it.', 5); }
  async arrived(o: { n: number; broken: boolean; touched: boolean; late: boolean; caption?: string; drops: number }) {
    const id = ++this.sayId, first = !this.known; this.known = true; if (first) setTimeout(() => { if (!this.mode) this.bar.classList.add('on'); }, 7500);
    await wait(1.8); if (id !== this.sayId) return;
    if (o.broken) return void this.say('You stopped it. The rain will try again.', 5.5);
    if (o.late) return void this.say('Too late for the rain to make up for it. That scar is yours.', 5.5);
    if (o.touched) return void this.say('You disturbed the water. The drops still falling made up for it.', 5.5);
    if (o.n === 0) { void this.say(`${o.drops.toLocaleString('en')} raindrops. Each one fell in exactly the right place.`, 4.6); await wait(5.4); if (this.p.phase === 'hold') void this.say('For a blink, their ripples became a lens.', 4); return; }
    if (o.caption) void this.say(o.caption, 5);
  }
  certainty(v: number | null) { this.sure.classList.toggle('on', v !== null && this.known && !this.mode); if (v !== null) (this.sure.querySelector('b') as HTMLElement).style.transform = `scaleX(${v.toFixed(3)})`; }
  scrubber(on: boolean, nudged = false) { this.time.hidden = !on || !!this.mode; document.body.classList.toggle('timing', on && !this.mode); $('#nudge').textContent = nudged ? 'put them back' : 'nudge every drop'; }
  scrubPos(u: number) { if (!this.scrubbing) this.range.value = String(u); }
  /** Everything has been turned down and it still isn't enough. */
  struggling() {
    countOnce('too-slow', 'device could not keep up'); const w = $('#weak'); w.hidden = false; $('#carry').onclick = () => { w.hidden = true; };
    $('#watch').onclick = () => { w.hidden = true; this.p.paused = true; void this.p.rain.ctx?.suspend(); this.leave(); $('#fallback p').innerHTML = 'This is a recording. The real thing is worked out live, many times a second, and needs a stronger graphics chip than this one. <a href="making.html">The film about how it was made</a> will play here, or you can <a href="">go back to the live rain</a>.'; this.fallback(false); };
  }
  fallback(missing = true) { if (missing) countOnce('no-webgpu', 'no WebGPU, saw the recording'); const f = $('#fallback'); f.hidden = false; void f.querySelector('video')!.play().catch(() => 0); for (const s of ['#bar', '#again', '#how', '#made', '#snd', '#sure', '#time', '#say']) $(s).hidden = true; }

  bind(p: Piece) {
    this.p = p; const c = $<HTMLCanvasElement>('#c'), nd = (e: PointerEvent): [number, number] => [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; let act: null | 'touch' | 'look' | 'draw' = null, lx = 0, ly = 0;
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY; if (!this.soundTouched) this.sound(true); if (this.mode === 'face') return;
      if (this.mode === 'draw') { const f = p.ren.pickFloor(...nd(e)); act = 'draw'; this.strokes.push([]); this.px.push([]); if (f) this.ink(f, e); return; }
      act = e.button === 0 && p.touch(...nd(e), true) ? 'touch' : 'look';
    });
    c.addEventListener('pointermove', e => {
      const q = nd(e); if (e.pointerType === 'mouse') p.hover(...q); if (!act) { c.style.cursor = this.mode === 'draw' ? 'crosshair' : p.ren.pick(...q) ? 'pointer' : 'grab'; return; }
      if (act === 'draw') for (const v of e.getCoalescedEvents?.() ?? [e]) { const f = p.ren.pickFloor(...nd(v)); if (f) this.ink(f, v); }
      if (act === 'touch') p.touch(...q, false); if (act === 'look') { p.look((e.clientX - lx) / innerWidth, (e.clientY - ly) / innerHeight); lx = e.clientX; ly = e.clientY; }
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { act = null; });
    c.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (p.phase === 'hold') { e.preventDefault(); this.hush(); p.scrubAt(Math.min(1, Math.max(0, p.scrubU + (e.deltaX - e.deltaY) * -0.0006))); } }, { passive: false });
    this.range.addEventListener('pointerdown', () => { this.scrubbing = true; }); addEventListener('pointerup', () => { this.scrubbing = false; });
    this.range.addEventListener('input', () => { this.hush(); p.scrubAt(+this.range.value); });
    $('#nudge').addEventListener('click', () => { p.nudge(); countOnce('nudged', 'nudged every drop'); });
    this.snd.addEventListener('click', () => this.sound(this.snd.getAttribute('aria-pressed') !== 'true'));
    this.bar.addEventListener('click', e => { const d = (e.target as HTMLElement).dataset.do; if (!d) return; if (!this.soundTouched) this.sound(true); if (d === 'write') this.enter('write'); if (d === 'draw') this.enter('draw'); if (d === 'face') void this.face(); });
    $('#again').addEventListener('click', e => { const a = (e.target as HTMLElement).dataset.act; if (!a) return; if (!this.soundTouched) this.sound(true); if (a === 'film') { if (p.phase === 'film') return; p.request([FILM]); } else void statuePicture().then(s => p.request([s])); this.hush(); void this.say('On its way.', 2.5); });
    $('#write').addEventListener('submit', e => { e.preventDefault(); const i = $<HTMLInputElement>('#write input'), v = i.value.trim(); i.blur(); this.leave(); if (v) { countOnce('wrote', 'wrote something'); p.request(compose(v)); i.value = ''; this.ordered(); this.offer(v); } });
    $('#cancel').addEventListener('click', () => this.leave());
    $('#go').addEventListener('click', () => { if (this.mode === 'draw') { const s = this.strokes.filter(s => s.length); this.leave(); if (s.length) { countOnce('drew', 'drew something'); p.request([strokesPicture(s)]); this.ordered(); } } else if (this.mode === 'face') { const v = $<HTMLVideoElement>('#mirror video'); if (!v.videoWidth) return; const pic = videoPicture(v); this.leave(); countOnce('face', 'asked for their face'); p.request([pic]); this.ordered(); } });
    addEventListener('keydown', e => { if (e.key === 'Escape') this.leave(); if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.key === 'm') this.sound(this.snd.getAttribute('aria-pressed') !== 'true'); if (e.key.startsWith('Arrow') && p.phase === 'hold') this.hush(); if (e.key === 'ArrowLeft') p.scrubAt(p.scrubU - .02); if (e.key === 'ArrowRight') p.scrubAt(p.scrubU + .02); });
    document.addEventListener('visibilitychange', () => { const a = p.rain.ctx; if (a) void (document.hidden ? a.suspend() : a.resume()); });
    addEventListener('resize', () => this.paint());
    const how = $('#how'), why = $<HTMLElement>('#why'), tell = (on: boolean) => { why.hidden = !on; how.setAttribute('aria-expanded', String(on)); how.textContent = on ? 'Close' : 'How?'; }; how.addEventListener('click', () => tell(!!why.hidden)); c.addEventListener('pointerdown', () => tell(false)); addEventListener('keydown', e => { if (e.key === 'Escape') tell(false); });
    let sent = ''; try { sent = decodeURIComponent(location.hash.slice(1)).slice(0, 60).trim(); } catch { /* not ours */ } if (sent && sent !== 'toggle-goatcounter') { countOnce('sent-words', 'opened a link with words in it'); p.request(compose(sent)); }
  }
  /** A message in the rain can be sent to someone: the link carries the words, and their machine works out the storm. */
  private offer(v: string) { const b = $('#share'); b.hidden = false; b.textContent = 'Copy link'; const url = location.href.split('#')[0] + '#' + encodeURIComponent(v); b.onclick = async () => { try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { location.hash = encodeURIComponent(v); b.textContent = 'Link is in the address bar'; } setTimeout(() => { b.textContent = 'Copy link'; }, 3000); }; }
  private ordered() { void this.say('The rain is working it out.', 3); }
  private sound(on: boolean) { this.soundTouched = true; if (on) void this.p.rain.start().catch(() => this.sound(false)); this.p.rain.mute(!on); this.snd.setAttribute('aria-pressed', String(on)); this.snd.textContent = on ? 'Sound: on' : 'Sound: off'; }
  private enter(m: 'write' | 'draw' | 'face') {
    this.leave(); this.mode = m; this.bar.classList.remove('on'); this.scrubber(false); $('#write').hidden = m !== 'write'; $('#act').hidden = m === 'write'; if (m === 'write') { $('#write input').focus(); return; }
    this.p.clear(); this.p.drawing = true; void this.say(m === 'draw' ? 'Draw on the floor of the pool.' : 'Look into the water.', 4);
  }
  private leave() {
    if (!this.mode) return; this.mode = null; this.p.drawing = false; $('#write').hidden = $('#act').hidden = $('#mirror').hidden = true; this.bar.classList.add('on'); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.strokes = []; this.px = []; this.paint(); this.hush();
  }
  private async face() {
    this.enter('face'); const v = $<HTMLVideoElement>('#mirror video');
    try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false }); if (this.mode !== 'face') { s.getTracks().forEach(t => t.stop()); return; } this.stream = s; v.srcObject = s; await v.play(); $('#mirror').hidden = false; }
    catch { if (this.mode === 'face') { this.leave(); void this.say('No camera, no matter. Write or draw something instead.', 5); } }
  }
  private ink(f: [number, number], e: PointerEvent) { if (f[0] < .01 || f[0] > .99 || f[1] < .01 || f[1] > .99) return; this.strokes[this.strokes.length - 1].push(f); this.px[this.px.length - 1].push([e.clientX, e.clientY]); this.paint(); }
  private paint() {
    const c = $<HTMLCanvasElement>('#ink'), d = Math.min(devicePixelRatio, 2); if (c.width !== innerWidth * d || c.height !== innerHeight * d) { c.width = innerWidth * d; c.height = innerHeight * d; } const x = c.getContext('2d')!; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff3d6'; x.shadowColor = '#ffd890'; x.shadowBlur = 18; x.lineWidth = Math.min(innerWidth, innerHeight) * .024; for (const s of this.px) { if (!s.length) continue; x.beginPath(); x.moveTo(...s[0]); for (const q of s) x.lineTo(...q); if (s.length === 1) x.lineTo(s[0][0] + .1, s[0][1]); x.stroke(); }
  }
}
