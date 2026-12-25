import { solveTarget } from './target';
self.onmessage = (e: MessageEvent) => { const t0 = performance.now(); const r = solveTarget(e.data.lum, e.data.opts); (self as unknown as Worker).postMessage({ id: e.data.id, ...r, ms: performance.now() - t0 }, [r.F.buffer, r.T.buffer]); };
