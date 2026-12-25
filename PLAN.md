# Plan / state
Piece: **The Rain Knows**. See DECISIONS.md (why), MAKING_OF.md (story), brief.md (rules).
- `src/main.ts` director (time, camera, phases) | `src/pool.*` GPU water + planner | `src/target.ts` picture -> water surface (worker)
- `src/scene|drops|view|post.wgsl`, `src/render.ts` picture | `src/rainsynth.ts` sound | `src/ui.ts`, `src/pictures.ts` interaction
- `npm run dev` (5199). `node tools/play.mjs name t1,t2,...` screenshots + stats. `lab.html`, `look.html` are dev pages.
## Next
1. Legible captions, calmer hold, bluer shadows, pre-rolled ripples
2. Test: touch/adapt, late touch, nudge/replay, scrub, write, draw, face (mock), portrait, DPR 2
3. Audio analysis offline
4. Fallback film, build check on static host, 10 min soak
