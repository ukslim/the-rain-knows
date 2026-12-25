# Plan / state
Piece: **The Rain Knows**. See DECISIONS.md (why), MAKING_OF.md (story), brief.md (rules).
- `src/main.ts` director (time, camera, phases) | `src/pool.*` GPU water + planner | `src/target.ts` picture -> water surface (worker)
- `src/scene|drops|view|post.wgsl`, `src/render.ts` picture | `src/rainsynth.ts` + `src/tune.ts` sound (hear it without a browser: tools/score.mjs then tools/listen.mjs; judge it: tools/ear.py, tools/mus.py) | `src/ui.ts`, `src/pictures.ts` interaction
- `npm run dev` (5199). `node tools/play.mjs name t1,t2,...` screenshots + stats. `lab.html`, `look.html` are dev pages.
## Status: release candidate, all planned work done
Tests: tools/act.mjs (interactions), play.mjs (timeline), soak.mjs, fallback.mjs, film.mjs (deterministic render).
## The making-of film: done
`making.html`, `src/making/`, `movie/`. How to rebuild: end of MAKING_OF.md. Exported mp4 and subtitles are in `export/` (not in git).
## Slower devices
Levels in src/phys.ts, chosen by `Pool.gauge` and `Piece.suit`, policed by `Piece.tune`. Imitate one: `K=12 node tools/slow.mjs name`; `MS=30 node tools/act.mjs …` forces the lightest level.
## Published
https://john.hartnup.uk/the-rain-knows/ from github.com/ukslim/the-rain-knows, by .github/workflows/pages.yml on every push to main. Icons and share cards: tools/siteart.mjs. Visit counting: src/analytics.ts and vite.config.ts.
