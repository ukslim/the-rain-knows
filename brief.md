Your brief is to create something that will astonish the human who witnesses it.

It must run in a browser, as a static site.

The base dev environment is vite + typescript with no JS framework. You are encouraged to use advanced browser features - wasm, webgl, sophisticated CSS, and perhaps things I haven't heard of.

You may launch a Chrome instance with a project-specific user-dir to test, debug and experiment.

Later we will also create a "making of" in-browser "movie" bragging about the lengths you went to and the sophistication
of what you've created. This will have animations and demonstrations So keep notes.

Don't be afraid to build anything you need along the way. Physics modelling, sound engines, everything is in scope.

We want to fully use the token allowance available, so when in doubt, keep going and improving. That said, to get the most out of tokens, delegate tasks to Sonnet or even Haiku if those models can achieve the task.

Early on, shortlist ideas and discard the most obvious and cliched. An idea will impress the audience if it is new to them, or if it truly extends an existing idea in an innovative way.

## Audience
- Anyone, from experienced programmers to non-technical people, and including me.
- Non-technical viewers should be astonished without any explanation. Programmers should be more astonished the more they
  think about how it works.

## Success criteria
- Within 10 seconds, with no instructions, a viewer should want to show someone else.
- It should prompt "how is that possible in a browser?" and still reward 5 minutes of exploration.
- One idea executed deeply beats several features. Spend surplus effort on polish, not scope.

## Choosing the idea
- Generate at least 15 ideas and prototype the riskiest part of the best 3. Choose the winner yourself and record why.
- If the winner turns out not to astonish, go back to the shortlist rather than polishing it.
- Not allowed as the main idea: particle galaxies, fluid sims, boids, audio visualisers, raymarched fractals,
  Game of Life, procedural terrain flyovers, black holes, generic shader art.

## Constraints
- Target: current desktop Chrome on my Mac, 60fps. Fail gracefully elsewhere.
- Must work on a plain static host with no custom headers, backend, API keys or runtime network calls.
- Small libraries are fine, but the core of the piece must be our own work. Record asset licences.
- Sound starts only after a user gesture, and the piece must still work muted.
- Camera and microphone are allowed, but only if the idea truly needs them. Ask for permission at a moment when the
  reason is obvious, keep all processing on the device, and still be impressive if permission is denied.
- During development, mock the camera and microphone with Chrome's fake media devices and varied test footage and audio
  (poor light, noise, no face, silence). Never use my real camera or microphone. List anything only tested with mocks.

## Working method
- Work unattended. Don't stop to ask questions: make a sensible choice, record it in DECISIONS.md and carry on.
- Stay inside this project folder and its own Chrome profile. Don't deploy, publish or push anything.
- Use git, and commit at every working milestone. The main branch must always build and run.
- Keep PLAN.md (current state, next steps), DECISIONS.md (choices and rejected ideas) and MAKING_OF.md (failures,
  numbers, screenshots, early versions). Reread this brief and PLAN.md when resuming.
- Verify in real Chrome: screenshots over time, console errors, frame times. Check audio by analysing rendered output.
- At each milestone, critique it twice, as a jaded creative developer and as a non-technical person seeing it cold.
  Fix the weakest thing first.
- Delegate well-specified, testable work to Sonnet or Haiku. Keep concept, art direction, architecture and final review
  in the main session.

## Finishing
- Finish when two consecutive critiques find nothing that would noticeably improve the experience.
- The "making of" is a separate later phase. For now, just collect good material for it.
- Don't spoil the surprise: progress updates and the final message must not reveal what the piece is. Tell me how to run
  it, whether I need sound, camera or microphone, and any known problems. Put everything else in the notes files.
