# Critique log (jaded creative developer + non-technical viewer, each time)
Judged from full-size frames, not by watching live motion or listening. Tools: tools/critique.mjs, act.mjs, prog.mjs, soak.mjs.

1. **Rain** looked like glass test tubes. Fixed: drops dissolve into tapered streaks with speed.
2. **Four flaws**: hard-edged skylight reflection on the floor (looked like a bug); pill-shaped drops during the release; speckled water
   at low angles; captions lingering while scrubbing. Fixed: rough reflection, earlier streaking, filtered caustics (mip chain plus
   per-pixel footprint through the refracting surface), captions cleared by scrubbing.
3. **Short streaks** had blunt ends. Took two attempts: elliptical falloff.
4. **Clean (A).** Dev build, whole timeline at retina. Developer: light, water and rain hold up at 1:1. Newcomer: rain, slow-down,
   face, a sentence that explains it, an invitation to interfere. Nothing found that would noticeably improve the experience.
5. **Clean (B).** Production build: every interaction, the later pictures, face from mock camera, fallback film, phone portrait,
   2-minute run at 60 fps. Nothing found that would noticeably improve the experience.

Accepted, not flaws: faces are a little mask-like (about 96 half-waves across the pool is all the detail rain can carry);
a late touch leaves a scar on purpose.
