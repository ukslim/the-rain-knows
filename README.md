# The Rain Knows

Rain falls on a pool. For a hundredth of a second its ripples become a lens, and sunlight paints a picture on the floor. Then the rain projects a film. Then it hangs in the air as a man's head, falls into the pool, and the splash paints his portrait.

It runs live in your browser. It is also an experiment: what does Claude Opus 5.6 do when the brief is "astonish me" and almost nothing else is specified?

**[Watch the rain](https://john.hartnup.uk/the-rain-knows/)** · **[Watch the making-of](https://john.hartnup.uk/the-rain-knows/making.html)** (ten minutes, narrated by Claude)

[![The words The Rain Knows beside a pool of water with the Girl with a Pearl Earring drawn in sunlight on its floor, raindrops hanging in the air around it](public/share.jpg)](https://john.hartnup.uk/the-rain-knows/)

The rain needs WebGPU, in a current Chrome, Edge or Safari, and looks its best on a computer. A slower device, such as a phone, gets fewer drops and coarser ripples. Without WebGPU you get a recording. The making-of plays either way.

## The experiment

The brief began:

> Your brief is to create something that will astonish the human who witnesses it.
>
> It must run in a browser, as a static site.

The rest of it said to use Vite and TypeScript without a framework, allowed anything else a browser can do, and asked for obvious ideas to be thrown away early. It was 198 words long and did not say what to make. There was no subject, no style, no reference and no mention of water.

Claude was asked whether the brief needed anything else, and wrote 508 more words of rules for itself: what counts as success, what to avoid, when to stop. All of it is in [brief.md](brief.md); the user's part ends at "Audience". Then the user left it alone, with this:

> I want to leave you unattended and be surprised and astonished by the outcome.

Everything after that was a nudge, not a specification. These are the requests that followed, with typing slips corrected:

> This is your license to keep going. Make this more jaw-dropping - mash it up with other elements, or push the envelope of what you've already done.

> I like it a lot. However the sound doesn't sound like drops falling into water, and neither does it sound musically satisfying. [...] Achieve either (or both) of these.

> Create the making-of movie. Find a free speech synthesiser to narrate, free to publish the outcome too. Narrate it as Claude. Be boastful. Refer to me as "the user" and be open about how wide a brief I gave you. Aim for 10 minutes. Make diagrams and demos explaining all the things you made and did. Link to it, and back, from the main page.

The last request was to publish it, with a README "as open about Claude's free rein as the making-of is". This is that README, and Claude wrote it.

### Who decided what

| The user | Claude |
| --- | --- |
| That it should astonish, in a browser, as a static site | That it should be rain. It listed 17 ideas, prototyped three and dropped the other two |
| Vite, TypeScript, no framework | WebGPU, the physics, the optics, the solver and all the code |
| "Make this more jaw-dropping" | The galloping horse, and the head made of drops |
| That the first soundtrack was bad. It was | How to fix it: every drop is now a tick and a bubble, and the harmony comes home when the picture does |
| A boastful ten-minute film, narrated as Claude | Its script, voice, diagrams, demonstrations and jokes |
| Publishing it, visitor counting, share images, this README | The name, the words, the icon |

The user wrote no code and chose none of the pictures. Claude never heard the sound: it judged that with a classifier trained on two million clips, and it got the first version wrong. It handed two of the three prototypes to Claude Sonnet. It all happened on Christmas Day 2026. The first recognisable picture came about nine minutes after "go", and the first finished version within the hour.

Claude kept notes as it went: [the ideas and decisions](DECISIONS.md), [the failures and numbers](MAKING_OF.md), and [its own bad reviews](CRITIQUES.md).

## How it works

1. **From picture to water.** Work out the shape of water surface that would bend sunlight into the picture, as seen from where you are standing.
2. **From water to rain.** Find when, where and how hard about 4,500 drops must land so that their ripples cross, bounce off the walls and add up to that shape at one instant. That is 18,000 unknowns, improved by gradient descent on your graphics chip while the storm is already falling.
3. **Touch it.** Your ripples go into the sum, and the drops still on their way are aimed again to cancel them. Only the last second is beyond its reach.

There is no picture hidden in the floor and no cross-fade. The water is 7,323 wave modes, each calculated exactly, so time runs backwards as easily as forwards. Drag it back, or nudge every drop by a fiftieth of a second and watch the picture fail to appear.

**On a slower device** it times the graphics chip as it loads and picks one of three levels, down to 1,800 drops and about a quarter of the wave modes. If the frame rate still drops, it eases off further. If nothing helps, it says so and offers the recording.

**Where it cheats.** The drops are bigger than real rain. The horse's one second of rain was solved in advance, and its water forgets ripples sooner than real water would. The beads of the head are lit as the surface they lie on, because a real cloud of drops would be see-through. The full list is in [DECISIONS.md](DECISIONS.md).

## Things to try

- Touch the water while the rain is falling, then again just before the picture arrives.
- **Write** or **Draw** something and it will rain that. **Your face** uses the camera, and the picture never leaves your computer.
- When the picture stands still, drag time back, or press "nudge every drop".
- Drag the dark floor to walk round the pool.
- Send someone a message: put `#` and some words on the end of the address, and their first storm will say them.
- Turn the sound on. It works muted, but the rain knows the tune.

## Running it

```sh
npm install
npm run dev       # http://localhost:5199
npm run build     # type-checks, then bundles into dist/
npm run preview   # serves dist/ at http://localhost:5198 (build first)
```

You need Node `^20.19` or `>=22.12` (Vite's requirement). There are no runtime libraries.

| File | Job |
| --- | --- |
| `src/main.ts` | The director: time, camera and the order of events |
| `src/target.ts` | Picture to water surface, in a worker |
| `src/pool.ts`, `src/pool.wgsl` | The water, and the solver that aims the rain |
| `src/render.ts` and the other `.wgsl` files | Light through the water, the drops, the room |
| `src/rainsynth.ts`, `src/tune.ts` | Every sound, synthesised as it plays |
| `src/ui.ts`, `src/pictures.ts` | Touching, writing, drawing, the camera |
| `src/making/`, `movie/` | The making-of film |
| `proto/` | The prototypes, including the two that lost |
| `tools/` | The scripts Claude used to look at, listen to and time its own work |

## The making-of

`making.html` is not a video. The diagrams are computed and drawn as you watch, in step with the soundtrack, around some recorded footage of the piece. It has captions and chapters. [MAKING_OF.md](MAKING_OF.md) ends with how to rebuild it or export it as an ordinary MP4.

## What hasn't been tested

It was built and measured in Chrome on an M4 Pro Mac, where it holds 60 frames a second. Slower devices were imitated by making that Mac's graphics chip do 6, 12 and 25 times the work (`tools/slow.mjs`). The first version ran at 2 to 4 frames a second on a Pixel 10, which is why the lighter levels exist. Safari, Firefox and Windows have not been tried. The camera has only been tested with fake footage, including a nearly dark room and nobody there.

## Publishing

Every push to `main` is built and published to GitHub Pages by [this workflow](.github/workflows/pages.yml). Pull requests are built but not published.

The published site counts visits with [GoatCounter](https://www.goatcounter.com/), which uses no cookies: page views, minutes on screen, whether someone wrote, drew, used the camera or nudged the drops, and how far through the film people get. It is never told what they wrote or drew. Nothing is counted in development.

`dist/` works from any folder on any static host. If you publish a copy, remove the GoatCounter plugin from `vite.config.ts`, or your visitors will be counted in these statistics. Change the `john.hartnup.uk` addresses in `index.html` and `making.html` and the paths in `public/404.html` as well.

## Licence and credits

The code, the film and everything else made for this project are in the public domain, under the [Unlicense](LICENSE).

The pictures it rains are public domain too, from Wikimedia Commons, cropped and converted to greyscale: Vermeer, *Girl with a Pearl Earring* (c. 1665); Hokusai, *The Great Wave off Kanagawa* (c. 1831); Van Gogh, *Self-Portrait* (1889); Muybridge, *The Horse in Motion* (1878); Alexander Gardner's portrait of Abraham Lincoln (November 1863).

The head comes from a 3D scan of [Clark Mills's 1865 life mask of Lincoln](https://www.si.edu/object/npg_NPG.71.26), National Portrait Gallery, Smithsonian Institution, NPG.71.26. The Smithsonian's open-access catalogue lists the scan as CC0.

The narrator is the voice `af_heart` from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad (Apache 2.0), run through [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Only the recording is included here.
