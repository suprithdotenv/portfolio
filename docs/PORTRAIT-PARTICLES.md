# Hero portrait: particle dissolve and reassembly

Source photograph: a 1672x941 picture of Suprith.
The person was cut out of that image (GrabCut, text/polaroid/card areas forced to background) into
`src/assets/photos/portrait-cutout.png`; `portrait.jpg` (About figure, contact chip) is a head-and-shoulders crop of the same cutout.
The face is not retouched. Resolution limit: the person is about 1000 px wide in the source.

## Engine (`src/scripts/portrait.ts`, raw WebGL2, no libraries)
1. **Simulate**: transform feedback, ~119k particles desktop / ~50k coarse pointers. Curl-noise flow field, a per-layer vortex
   around the pointer (three depth layers circulate in different directions), pointer velocity, a click shockwave ring,
   and a damped spring home with per-particle stiffness (stiff outside the field, soft inside: the disturbance stays local).
2. **Mask**: displaced particles add into a 256 px texture, so it holds the local *fraction* displaced.
3. **Trail**: displaced particles are drawn into a half-resolution buffer that fades each frame (streaks and glow).
4. **Photo**: the real photograph erodes where the mask crosses a fine noise field, with a thin warm rim. Fast grains pick up a little warm light.
5. **Particles**: trail, then crisp particles (varied size, depth-dependent size/alpha, pointer parallax).

Exactness: at rest the shader outputs the texture untouched (`uRest`). Particles snap home when settled, the last frame is the
photograph, then the loop stops. Measured: 0 differing pixels between the settled frame before and after a touch interaction.
`figure.dataset.pstate` is `active` or `rest` (used by tests).

Adaptive quality: particles are shuffled, so drawing a prefix thins uniformly; if frames run long the drawn count falls to 40%.

## Interaction
Mouse: proximity dissolve, swirl, scatter; press-and-hold strengthens the field and fires a shockwave. Touch: touch-and-hold / drag, `touch-action: pan-y` so vertical scrolling still works.
Reduced motion, no JS, no WebGL2: the plain `<img>` is shown, no canvas, no intro.

## Measured (Intel Raptor Lake-P iGPU, headed Chrome, vsync off, 1440x900, 119,228 particles)
| phase | median | p95 | p99 | max |
|---|---|---|---|---|
| cursor sweep | 3.6 ms | 7.6 | 11.3 | 17.7 |
| press and drag | 2.6 ms | 5.4 | 7.5 | 22.2 |
| reassembly | 0.6 ms | 2.8 | 3.9 | 8.5 |

Software GL (headless) figures are not representative and were ignored.
