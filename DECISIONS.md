# Decisions

## 1. The shortlist (2026-12-25)

| # | Idea | Verdict |
|---|------|---------|
| 1 | **Conspiring rain.** Rain falls on a pool. Every drop's place, time and size has been solved for, so that for a tenth of a second the ripples act as one lens and sunlight on the pool floor becomes a picture: yours. Then it dissolves. | **Prototype A** |
| 2 | **Shadow sculpture.** Floating rubble whose shadows from three directions are three pictures you choose. | **Prototype B** |
| 3 | **Draw a bell.** Draw any outline; its true vibration modes are solved and you can strike it. | **Prototype C** |
| 4 | Magic window: rippled glass focusing light into an image (static). | Subsumed by 1, which adds time, causality and touch |
| 5 | Quine world: a scene drawn with its own editable source. | Programmers only |
| 6 | Head-tracked window into the screen. | Known since 2007; dead if the camera is denied |
| 7 | Marbles that settle into a portrait. | Viral cliche, and it cheats (colours assigned afterwards) |
| 8 | Moire cinema: sliding bars animate a still. | Known toy |
| 9 | One-pixel camera reconstructing you from flicker. | Needs explaining |
| 10 | Time-reversed room: your voice re-gathers from its echoes. | Audio only |
| 11 | Portal between two browser windows. | Went viral already |
| 12 | Sand that remembers footsteps and replays them. | Pretty, not impossible-looking |
| 13 | Origami: a flat sheet that folds into your drawing. | General crease solving looks unconvincing |
| 14 | String art of your face. | Done a lot |
| 15 | A pendulum forest that resynchronises into writing. | Same trick as 1, weaker setting |
| 16 | A typeface where each letter is a working machine. | Charming, not astonishing |
| 17 | A clock whose shadows tell the story of the day. | Slow burn, fails the 10-second test |

Why these three: each is an *inverse* problem. The viewer sees the accident first and the intention second.
What each must prove:
- A: can a plausible number of ordinary, downward-hitting drops encode a recognisable picture, and be solved in seconds?
- B: do three arbitrary silhouettes stay legible, and does the rubble still look like rubble?
- C: does an arbitrary outline sound like a real object, solved in about a second?

## 2. Winner: conspiring rain
- B (shadow sculpture) works in ~4 s but is a known art form (Mitra & Pauly 2009) and the rubble looks contrived. See proto/b.
- C (draw a bell) solves in 0.05 s and is accurate to 2%, but a lay listener hears "a clang". See proto/c.
- A: 3,000-7,000 strictly downward drops reproduce a painting on the pool floor. 40 ms before and after, the same
  water is indistinguishable from random rain. Nobody on the team (me) expected it to look that good. See proto/a.

## 3. Physics model
- Square cistern 2.4 m wide, 1.2 m deep, reflecting walls -> cosine modes. Real gravity-capillary dispersion.
- Every mode evolves analytically, so there is no time-step error and time can run backwards.
- Each drop is a downward pressure impulse only (amplitude >= 0). No hidden forces, no cross-fade, no image texture in the floor.
- Target surface from a Monge-Ampere fixed point (refraction caustic = image); drops from gradient descent on place, time and size.
- Images are high-passed (below ~8 half-waves): rain cannot move light across the whole pool.

## 4. Later choices
- The picture is solved for the viewer's eye position, not for the floor (see the panda in MAKING_OF.md).
- Planning runs continuously against the real water, so touching it changes the remaining rain. The final 0.9 s is fixed because
  those drops are already falling in view.
- Honest simplifications: drops are larger than real rain; waves are linear and band-limited (96 modes per axis); splash droplets are
  decorative and do not make ripples; damping is stronger than real water; the picture's brightness gets a mild contrast curve.
- Audio individual plinks are statistical, not matched one-to-one with visible drops (there are ~1,000 a second). Touches are matched.
- Camera is only opened by the "Your face" button. No microphone: the idea does not need it.
## 5. Not tested on real devices
Real camera (mock footage only), Safari/Firefox/Windows/phones, and the sound by a human ear (see 7 for what was used instead).

## 6. Second push: a film and a sculpture (John: "make this more jaw-dropping", 2026-12-25)
- Chosen because both deepen the one idea (rain with foresight) instead of adding another. Both could have been impossible, so both were
  prototyped first (proto/d).
- **Film.** One looping second of rain forms Muybridge's 11 frames. Solved offline (minutes of GPU time) and shipped as a small file; the water,
  light and touches are live. Honest simplifications: during the film the water is given extra damping (6/s) so it forgets old
  frames sooner, and at full speed a "shutter" shows the water only at the 12 instants a second when it is a picture.
- **Sculpture.** Drops hanging in the air are a stipple of Lincoln's life mask. Height is landing time, so the shape fixes when each lands. Each may
  stray 3 mm. Solved live, like the still pictures. Shading is a cheat: each bead is lit as the surface it lies on would be, and
  beads on the far side are dimmed. A real cloud of drops would be see-through.
- Mist in the light shaft thins towards its sides. A uniform column is the simpler truth, but edge-on it looked like a rendering fault.
- Fallback film re-recorded with the new acts: 68 s, 7.9 MB, loaded only when WebGPU is missing. Prompts to touch or drag are left out of it.
- Order: Pearl, horse, head, then the rest. The strongest three come first.
- Rejected: a 3D galloping horse in the air (no free animated model I trusted), a viewer's own head in 3D (needs a face-depth library).

## 7. Sound, rewritten (John: "doesn't sound like drops falling into water, and neither does it sound musically satisfying", 2026-12-25)
- John was right on both counts. The old rain was filtered noise plus 12 ms beeps. An AudioSet classifier heard "squish", "boing", "electronic tuner" and,
  for one stretch, "sheep".
- **Water.** No noise bed any more. Each drop is a tick, a late rising bubble (Minnaert pitch, published damping law) and a few stragglers. Settings came from a search
  judged by that classifier (PANNs Cnn14) against recordings of real rain, within physically sensible ranges.
- **Music.** D major throughout. Four bars lead to each picture, timed backwards from the moment so the cadence and the light arrive together. A tune while it
  stands. Every frame of the horse is a note. The head hangs on an unresolved chord until it lands. A nudge puts the music out as well as the picture.
- I did both, not one: the notes are themselves drops, so neither had to give way.
- A classifier is not a listener. It can say "drip"; it cannot say "beautiful". That still needs a person.

## 8. The making-of film (2026-12-25)
- **A page, not a video.** The brief asked for an in-browser movie with animations and demonstrations. Every scene is a function of the position on the
  soundtrack, so it scrubs, pauses and exports exactly. Diagrams do real sums: the same dispersion, optics and solver as the piece, in one or two dimensions.
- **Footage is recorded** (720p, no sound of its own), because the film must also play where WebGPU doesn't, and must match the narration to the frame.
- **Voice: Kokoro-82M, `af_heart`.** Apache 2.0 weights, runs offline, output free to publish. Of its voices this has the best published grade. I can't hear it:
  a speech recogniser transcribed the narration, and again after mixing. "Muybridge" and "Kokoro" needed their phonemes corrected by hand.
- **Boastful, but nothing untrue.** Times, counts and quotations come from the session log. The user's typing slips are corrected in quotations. The
  "unopened frames" sheet uses other failures and says so on screen.
- **A claim that didn't survive.** The script (and the piece's own "How?" panel) said that without the head's drops, or without the rest, there is no picture.
  Rerunning one storm with each half silenced (tools/ablate.mjs) showed a portrait with a shattered face, and a broken mask. Both texts now say that.
- Hosts that can't serve part of a file (python's http.server, for one) break seeking, so there the page fetches everything first.
- Not tested: Safari, Firefox, real phones, and the voice by a human ear.

## 9. Publishing (2026-12-25)
- At the user's request, so the brief's "don't publish" and "no runtime network calls" no longer hold: the published pages load GoatCounter. If it is blocked, nothing else changes.
- Conventions follow the user's other sites: same GoatCounter account, workflow, Unlicense, head tags and 404 page.
- **GoatCounter is told that somebody wrote or drew, never what.** Words in a link sit after the `#`, which its script doesn't send.
- **Commit addresses.** The history was rewritten before the first push to use GitHub's no-reply address instead of a private one.
- **Unused pictures removed**, from the history as well: a hare, the Mona Lisa and a photograph of the Moon, whose licence I couldn't establish.
- **The Lincoln scan is CC0**, according to the Smithsonian's own open-access API (record NPG.71.26, both the images and the 3D model). That settles the doubt raised by the file's metadata.
- Icons and share cards are drawn by tools/siteart.mjs from frames of the piece.

## 10. Slower devices (2026-12-25, after the user's Pixel 10 ran it at 2 to 4 fps)
- **Cause.** The frame-rate governor ignored any frame longer than 250 ms, taking it for a sleeping tab, so the slowest devices got no help at all. Slow frames
  also got more planning, not less. The horse ran well because it is solved in advance.
- **Dial back first, tell the user second.** Three levels (LEVELS in src/phys.ts): 4,500 drops and 96 waves across; 2,800 and 64; 1,800 and 48. A round of planning costs
  drops x waves, so the lightest is about a tenth of the work. Waves are independent, so the short ones can stop at any moment without upsetting the rest.
- The level is chosen by timing the planner at load, not by guessing from the device's name. It only ever goes down, and not while a picture is up.
- If it is still under 20 fps with everything turned down, a notice says so and offers the recording. Carrying on is allowed.
- Drawing skipped nothing before: 16,384 drop slots every frame, most of them long gone. Now only drops still in the air or splashing are drawn, at every level.
- Coarse water filled in heavy letters ("marry me" read as "mimy mo"), so lighter levels set words in tall, thinner capitals.
- **Not measured on a real phone.** tools/slow.mjs imitates one by burning GPU time on this Mac. At 12 times slower, roughly where the old version would give 2 to 4 fps: 33 to 60 fps.
