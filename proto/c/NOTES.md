# Proto C: drawn outline -> struck free plate

Run: `../../.venv/bin/python plate.py` (~2.5 s, all shapes). 1.5 mm steel, 20 cm box.

## Speed (M4 Pro, SciPy shift-invert, 60 modes)
- Solve: 0.01-0.05 s (288-3236 nodes). Synthesis of one 3 s strike: 0.07-0.14 s.
- Browser port (no SciPy) not measured.

## Accuracy
- Circle, 64 grid: (2,0) 191.3 Hz vs 191.5 theory. Ratios 1.694 / 2.299 / 3.852
  vs 1.73 / 2.33 / 3.91: error -2.0 / -1.2 / -1.4 %.
- Does not converge to zero: -2.4 % on the first ratio at 128 (staircase edge / FD bias).
- Bar: 1, 2.76, -, 5.42, 8.97 vs beam 1, 2.76, 5.40, 8.93 (4.56 is presumably torsion).
- 48 vs 64 grid, first 12 freqs: median 0.4-2.2 %, max 3.6 % (star).
- Exactly 3 rigid-body zero modes on all four shapes (no mechanisms).

## Differences (cosine distance of 1/12-octave spectra, 0 = same, 1 = disjoint)
- Between shapes, off-centre strike: 0.47 (circle-cat) to 0.92 (circle-bar).
- Strike position: centre vs edge/off 0.19-0.66; edge vs off only 0.14-0.23.
- Fundamentals: cat 163, circle 191, bar 195, star 263 Hz.
- This metric is harsh on small pitch shifts; it overstates perceived difference.

## Verdict (by analysis and the PNG only; nobody has listened to the WAVs)
- Feasible: yes, with a large time margin.
- Astonishing in 10 s from sound alone: probably not. Expect "a metal clang / a bell".
  Bar vs the rest should be obvious; circle vs star vs cat audible side by side,
  but nobody would name the shape from the sound.
- Better bet: draw, tap, hear at once, with nodal lines/ringing animated where you tap.
  The hook is that *your* drawing rings; that needs a user test.
- Realism is limited by guessed damping, a crude mallet, no radiation model,
  no nonlinearity. Listen to tour_circle_star_cat_bar.wav first.

## Not tested
- Hand-drawn outlines: self-intersections, thin necks, open strokes. The raster step
  drops 1-pixel slivers and keeps only the largest piece.
