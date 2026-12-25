# Three-shadow sculpture: feasibility (throwaway)

Run: `.venv/bin/python proto/b/shadow.py` (96^3, seed 1). PNG per triple plus `*_oblique.png`.

Method: hull = AND of three extrusions; "repair" adds the few pixels to other views needed to
make unreachable pixels reachable (crude stand-in for Mitra & Pauly warping); greedy random
chunk set cover with a 1-voxel gap between chunks.

| triple | raw missing % (front/side/top) | ink added % after repair | time | fragments (median voxels) | cube fill |
|---|---|---|---|---|---|
| A B C | 0 / 3.4 / 0 | 0.3 / 0 / 0.7 | 5 s | 956 (5) | 2.3% |
| heart star cat | 13.3 / 0.2 / 1.1 | 0.1 / 0.6 / 0.6 | 4 s | 571 (4) | 1.8% |
| RAIN face tree | 0 / 0 / 10.7 | 0.4 / 0.3 / 0 | 5 s | 1098 (3) | 2.4% |

After repair every target pixel is covered and nothing falls outside the repaired targets.

## Verdict
- Feasible: yes, easily. Arbitrary silhouettes work; inconsistency is fixed with <1% edits.
- Look: a known trick (Shadow Art 2009; the Goedel-Escher-Bach cover), not astonishing as is.
  The three reveals are crisp and satisfying, the object itself less so.
- "Random rubble": only partly. ABC and RAIN read as a porous block or cloud whose outline
  and flat cut faces hint at the hull. Heart/star/cat shows obvious extruded walls and a
  recognisable star from oblique angles: not rubble.
- Fine detail weakens with solid targets: the cat keeps its eyes, but face and tree are
  mostly blobs as silhouettes, a limit of silhouettes rather than of the solver.
- Caveats: exact only under orthographic projection (not a point lamp); fragments are mostly
  crumbs and float, so a physical version needs rods/resin and bigger pieces.
- Ideas, untested: perspective lamps, depth-jittered fewer larger irregular shards, targets
  with matched row widths to avoid walls, animate the rotation so the reveal is the payoff.
