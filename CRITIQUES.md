# Critique log (jaded creative developer + non-technical viewer, each time)
Judged from full-size frames, not by watching live motion or listening. Tools: tools/critique.mjs, act.mjs, prog.mjs, soak.mjs.

1. **Rain** looked like glass test tubes. Fixed: drops dissolve into tapered streaks with speed.
2. **Four flaws**: hard-edged skylight reflection on the floor (looked like a bug); pill-shaped drops during the release; speckled water
   at low angles; captions lingering while scrubbing. Fixed: rough reflection, earlier streaking, filtered caustics (mip chain plus
   per-pixel footprint through the refracting surface), captions cleared by scrubbing.
3. **Short streaks** had blunt ends. Took two attempts: elliptical falloff.
4. **Passed, but see 5.** Dev build, whole timeline at retina. Developer: light, water and rain hold up at 1:1. Newcomer: rain, slow-down,
   face, a sentence that explains it, an invitation to interfere. Nothing found that would noticeably improve the experience.
5. **Not clean (first logged as clean, wrongly).** The phone frames had been captured but not opened. Opened, they showed black
   stair-stepped outlines all over the storm water, a dark hairline round the lit picture, and a hard-edged patch of reflected
   skylight. Desktop had them too: pass 4 missed them. Causes: no antialiasing; wave faces turned away from the eye rendered as
   perfect black mirrors; `light()` faded to nothing exactly at the floor's edge. Fixed: `smoothed` pass between scene and drops,
   `facing()`, no fade, softer reflection. Also shortened the bead-to-streak change, which could catch a drop looking like a pill.
   Lesson: a frame nobody opened is not evidence.
6. **Clean (A).** Dev build after those fixes: whole timeline at retina, plus phone portrait. All frames opened.
7. **Clean (B).** Rebuilt production site: touch, late touch, nudge, scrub, write, draw, face (mock camera), later pictures,
   fallback film (re-rendered), phone portrait, 2 minutes at 60 fps (p99 16.8 ms). All frames opened.

Second push (the horse and the head):

8. **Seven flaws.** Horse at full speed 47 fps at retina (invisible lens tracing); captions lost against beads and bright water; Draw opened
   mid-film left the horse running underneath; captions and time slider across the picture on a sideways phone; the light shaft's edge
   read as a seam behind the head; frames dropped while the head gathered and hung; the fallback film invited people to touch it
   and lacked the new acts. All fixed.
9. **Clean (A).** Production build, untouched from load, desktop and phone portrait: girl 10 s, horse 31 s, head 67 s, portrait 84 s.
10. **Clean (B).** Production build: touch, late touch, nudge, scrub, write, draw, face (mock camera); writing and drawing mid-film;
   walking round the head, writing while it hangs, nudging it; phone; fallback film.
Every act measured alone: median 16.7 ms, 95th percentile 17.7 ms, at 2880x1620 and (before the last, lighter tweak) 3840x2160.

Accepted, not flaws: faces are a little mask-like (about 96 half-waves across the pool is all the detail rain can carry);
a late touch leaves a scar on purpose.
