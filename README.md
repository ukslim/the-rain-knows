# The Rain Knows
Rain falls on a pool. For a hundredth of a second its ripples become a lens, and sunlight paints a picture on the floor.
Then the rain projects a film. Then it becomes a head, falls into the pool, and the splash paints his portrait.

    npm install
    npm run dev       # http://localhost:5199
    npm run build     # static site in dist/, works from any folder on any static host

Needs WebGPU (current Chrome, Edge or Safari). Without it, a short recording plays instead.
Add `#some words` to the address and the first storm will say them.

## The making-of film
`making.html`, linked from the piece ("Making of", top right) and back. Ten and a half minutes, narrated, with captions and chapters. It is not a
video: apart from 43 MB of footage of the piece, every diagram is computed and drawn live in the page, in step with the sound.
It needs sound (or captions), but not WebGPU. Rebuilding it, and exporting it as an ordinary mp4: see the end of MAKING_OF.md.

## Assets
All artworks are in the public domain, from Wikimedia Commons, cropped and converted to greyscale:
Vermeer, *Girl with a Pearl Earring* (c. 1665) | Hokusai, *The Great Wave off Kanagawa* (c. 1831) | Van Gogh, *Self-Portrait* (1889) |
Muybridge, *The Horse in Motion* (1878) | Alexander Gardner, portrait of Abraham Lincoln (November 1863).
The head is a 3D scan of Clark Mills's 1865 life mask of Lincoln, National Portrait Gallery, Smithsonian Institution (NPG.71.26).
Licence of the scan: described as CC0 by PyVista's documentation, which quotes the Smithsonian's dedication. The metadata inside the
download says "usage conditions apply" and the museum's page refuses automated visits, so **check
https://www.si.edu/object/npg_NPG.71.26 by eye before publishing this site.**

The narration of the making-of film was made with **Kokoro-82M** (voice `af_heart`), by hexgrad: weights under Apache 2.0, which puts no
restriction on publishing what it says. It ran on this computer through kokoro-onnx (MIT). Neither is shipped with the site, only the recording.

Everything else (water, light, rain, room, sound) is computed. No runtime libraries. No network calls beyond the page's own files.
