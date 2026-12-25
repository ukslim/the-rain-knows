# Material for the making-of

## Failures worth showing
- `proto/a/out.png`: first run. Net-like chaos for most settings, but one panel (10,000 drops, 64 modes) contained an
  inverted, melted Girl with a Pearl Earring. Waves in that run were 2.6 m high. In a 2.4 m pool.
- `proto/a/t.png`: target solver diverged (light folding over itself); caustic spaghetti. Fixed by solving
  Monge-Ampere in surface coordinates instead of splatting photons.
- `proto/a/r.png`: the moment it worked. Columns: target, T-600 ms, T-150 ms, T-40 ms, T, T+40 ms.
- `notes/first-gpu-light.png`: first picture from the WebGPU engine (T-2.9 s, T-300 ms, T-40 ms, T, T+40 ms, then REWOUND to T).
- Planner speed: 5.8 ms per iteration -> 7.1 (sharing trig between mirror modes made it *worse*) -> 2.2 ms after giving each
  raindrop its own 64-thread workgroup. 4,500 drops x 7,100 wave modes x forward + gradient. A storm costs ~0.65 s of GPU.
- Sign bug: a crest focuses light, a trough spreads it. For a while the rain painted a photographic negative.
- `notes/fail-panda.png`: "The Panda with a Pearl Earring". The picture was mathematically right from infinitely far above, but the
  camera looks at each spot on the floor through a *different* piece of rippled water. Fix: the solver now traces the viewer's
  sight line through the water too (exact Snell, fixed-point inverse). The rain knows where you are standing.
- `notes/hero-v1.png`: first good hero frame.
- Rewind is exact, not recorded: every wave mode is rotated backwards and each drop's ripple subtracted at its moment of impact.
- `notes/first-full-run.png`, `notes/filmstrip.png`: chaos -> webs of light -> face -> dissolve.
- `notes/scar.png`: accident worth keeping. A finger dragged through the water in the last half second is too late for the rain to
  cancel, so it leaves a chain of light across the digits. It got its own caption.
- `notes/face-from-dark-footage.png`: from mock webcam footage that is nearly black and full of noise.
- `notes/sound-spectrogram.png`: the rain's random chirps bend onto the notes of a chord as the moment arrives, hang, then scatter.
- "Nudge every drop": the same storm with each landing shifted by up to 1/50 s. No picture at all. Then it is put back.
- Rain streaks first looked like glass test tubes; a moving drop is a smear, so the lens now dissolves into a streak with speed.

## The film and the head
- `notes/horse-first-light.png`: first attempt, 98 s of solving: a horse and rider in outline, four instants from one storm.
- Water with a good memory is a bad cinema. Every ripple lingers into the next dozen frames. Making it forget faster cut the error by a third.
- `notes/horse-unseen-waves.png`: solved for coarse waves only, so the fine ones the solver couldn't see turned the horse into frogspawn.
- One bake pushed 14 GB into swap. Rewritten with the gradient derived by hand: under 1 GB and faster.
- Two thirds of the drops shrank to nothing. They are now recycled to wherever the pictures most want a push.
- The horse at full speed ran at 47 fps on a retina screen: every blurred streak was still being traced as a glass ball, then painted over. Not doing that: 60.
- `notes/head-stipple.png`: Lincoln in 4,900 dots, before any physics.
- `notes/head-who-paints-it.png`: does the head really paint the portrait, or does the ordinary rain? Relative error with head only 1.07, rain
  only 0.96 (1 = no picture), together 0.50. With only 300 ordinary drops left (right-hand panel) the head does nearly all of it.
- A gift nobody planned: time already ran backwards, so dragging it back lifts his face out of the water.
- `notes/head-hanging.png`, `notes/head-portrait.png`: the beads each refract a tiny upside-down Lincoln.

## The sound, twice
- `notes/sound-before.mp3`, `notes/sound-after.mp3`. I can't hear, so the first version was judged from spectrum plots, and it was bad.
- A classifier trained on two million clips stood in for an ear. Of the old sound: squish, boing, electronic tuner, sheep. Of a real recording of large drops: drip 0.35.
  Of the new light rain: drip 0.80.
- What makes a drop a drop turned out to be the tick before the plink, and leaving space around it. Take the ticks away and the same bubbles are "pouring".
- The held chord used to slide between notes. "Whale vocalization." It cross-fades now.
- One bad note silenced the whole engine for good: a rest in the horse's rhythm was looked up as a note. Found only by rendering the full run.
- `notes/sound-after-spectrogram.png`: rain funnels into single notes as time slows; the gallop; the head's held chord.

## Numbers (M4 Pro, Chrome 159, headless)
- 4,500 drops x 4 unknowns each, 7,323 wave modes, ~170 planning rounds/s alongside rendering
- 60 fps at 2733x1537. 7-minute soak, 19 pictures: median 16.7 ms, 99th percentile 16.8 ms, JS heap flat at ~4-6 MB
  (four ~0.8 s stalls, each right after the test harness took a screenshot)
- First picture about 9.5 s after page load. 27 KB of gzipped JavaScript, no runtime libraries.

## Rebuilding the film
1. `movie/script.mjs` is the narration, chapters, footage and sound cues. Everything is placed by line, so words can change freely.
2. Kokoro: put `kokoro-v1.0.onnx` and `voices-v1.0.bin` (github.com/thewh1teagle/kokoro-onnx, releases) and a virtualenv `v` with `kokoro-onnx soundfile` in one folder, K.
3. Work folder S: `URL=<a running build> node tools/clips.mjs S/clips` films the piece; `node tools/listen.mjs S/clips/<name>.wav S/clips/<name>.json` (GAIN=1.6) renders each clip's sound;
   `node tools/demos.mjs S/snd` makes the tick, bubble and drop. S/snd also needs bed.wav and light.wav (`listen.mjs … rain`), bell.wav (proto/c/cat_centre.wav) and before.wav (4.6 s of notes/sound-before.mp3 from 2.6 s).
4. `sh movie/build.sh K S` speaks, mixes and writes `public/movie/film.json` and `sound.m4a`. Stills: tools/stills.py.
5. Look at it: `node tools/shots.mjs out cue+secs …`. Time it: `node tools/player.mjs 1440 900 2 secs …`. Export: `URL=<a running build> sh movie/export.sh S out.mp4` (also writes subtitles).
Scenes are in `src/making/film.ts`, their sums in `src/making/sims.ts`, the player in `src/making/player.ts`.
