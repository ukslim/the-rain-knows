# Material for the making-of

## Failures worth showing
- `proto/a/out.png`: first run. Net-like chaos for most settings, but one panel (10,000 drops, 64 modes) contained an
  inverted, melted Girl with a Pearl Earring. Waves in that run were 2.6 m high. In a 2.4 m pool.
- `proto/a/t.png`: target solver diverged (light folding over itself); caustic spaghetti. Fixed by solving
  Monge-Ampere in surface coordinates instead of splatting photons.
- `proto/a/r.png`: the moment it worked. Columns: target, T-600 ms, T-150 ms, T-40 ms, T, T+40 ms.
