// images (raw f32 192x192) -> water surfaces, using the site's own solver. usage: node targets.mjs out.f32 topdown|eye hp gain floor in1.f32 ...
import { readFileSync, writeFileSync } from 'fs'; import { rolldown } from 'rolldown';
const b = await rolldown({ input: new URL('../../src/target.ts', import.meta.url).pathname }); const { output } = await b.generate({ format: 'esm' }); const { solveTarget } = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
const [out, view, hp, gain, floor, ...ins] = process.argv.slice(2), Fs = [];
for (const f of ins) { const a = readFileSync(f), l = new Float32Array(a.buffer.slice(a.byteOffset, a.byteOffset + a.length)); const r = solveTarget(l, { hp: +hp, gain: +gain, floor: +floor, eye: view === 'eye' ? [0, 3.5, 1.1] : [0, 400, 0] }); console.log(f, r.err.toFixed(3)); Fs.push(r.F); }
writeFileSync(out, Buffer.concat(Fs.map(F => Buffer.from(F.buffer))));
