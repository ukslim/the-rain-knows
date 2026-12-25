# The Rain Knows
Rain falls on a pool. For a hundredth of a second its ripples become a lens, and sunlight paints a picture on the floor.

    npm install
    npm run dev       # http://localhost:5199
    npm run build     # static site in dist/, works from any folder on any static host

Needs WebGPU (current Chrome, Edge or Safari). Without it, a short recording plays instead.
Add `#some words` to the address and the first storm will say them.

## Assets
All artworks are in the public domain, from Wikimedia Commons, cropped and converted to greyscale:
Vermeer, *Girl with a Pearl Earring* (c. 1665) | Hokusai, *The Great Wave off Kanagawa* (c. 1831) | Van Gogh, *Self-Portrait* (1889).
Everything else (water, light, rain, room, sound) is computed. No runtime libraries. No network calls beyond the page's own files.
