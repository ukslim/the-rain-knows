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
